<?php

namespace Tests\Feature;

use App\Jobs\SendRegistrationNotification;
use App\Models\User;
use App\Services\AccountAccess;
use App\Services\AccountRegistration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class AccountRegistrationTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    private const PASSWORD = 'ContohPass123!';

    private const APPLICANT_CHAT = '120010001';

    private const ADMIN_CHAT = '120010002';

    private const SECRET = 'registration_test_12345678901234567890';

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        config([
            'account_registration.enabled' => true,
            'telegram.token' => 'test-token', 'telegram.username' => 'test_area_bot',
            'telegram.webhook_secret' => self::SECRET, 'telegram_otp.mode' => 'off',
        ]);
        Http::preventStrayRequests();
        Http::fake(['https://api.telegram.org/*' => Http::response(['ok' => true])]);
    }

    private function message(string $chat, string $text, string $type = 'private', string $secret = self::SECRET)
    {
        return $this->postJson('/api/telegram/webhook', ['message' => [
            'chat' => ['id' => $chat, 'type' => $type],
            'from' => ['id' => $chat, 'is_bot' => false, 'first_name' => 'Akun Uji', 'username' => 'akun_uji'],
            'text' => $text,
        ]], ['X-Telegram-Bot-Api-Secret-Token' => $secret]);
    }

    private function lastTelegramText(): string
    {
        return Http::recorded()->last()[0]['text'];
    }

    private function submit(?array $requestedAccess = null): array
    {
        $this->post('/daftar', [
            'name' => 'Pemohon Uji', 'email' => 'Pemohon@work.example', 'username' => 'Pemohon',
            'nik' => 'DEMO-1234', 'jabatan' => 'Petugas', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ] + ($requestedAccess ?? $this->placement()))->assertRedirect('/daftar');

        $submission = session()->get(AccountRegistration::SESSION);
        if ($requestedAccess === null) {
            // Exercise previously submitted requests that have no requested access.
            $row = DB::table('account_registrations')->where('id', $submission['id']);
            $applicant = app(AccountRegistration::class)->applicant($row->first(['applicant']));
            unset($applicant['requested_access']);
            $row->update(['applicant' => Crypt::encryptString(json_encode($applicant, JSON_THROW_ON_ERROR))]);
        }

        return $submission;
    }

    private function pendingRegistration(?array $requestedAccess = null): string
    {
        $draft = $this->submit($requestedAccess);
        $this->verifyApplicantTelegram();

        return $draft['id'];
    }

    private function verifyApplicantTelegram(): void
    {
        $this->post('/daftar/tautan-baru')->assertRedirect('/daftar');
        $draft = session()->get(AccountRegistration::SESSION);
        $this->get('/daftar')->assertOk()->assertSee('Buka Bot Telegram');
        $this->message(self::APPLICANT_CHAT, '/start reg_'.$draft['token'], 'private', 'wrong')->assertForbidden();
        $this->message(self::APPLICANT_CHAT, '/start reg_'.$draft['token'], 'group')->assertOk();
        Http::assertNothingSent();
        $this->message(self::APPLICANT_CHAT, '/start reg_'.$draft['token'])->assertOk();
        $this->message(self::APPLICANT_CHAT, '/start reg_'.$draft['token'])->assertOk();
        Http::assertSentCount(1);
        $this->assertMatchesRegularExpression('/registrasi IT’S: [0-9]{6}/', $this->lastTelegramText());
        preg_match('/[0-9]{6}/', $this->lastTelegramText(), $digits);
        $this->post('/daftar/konfirmasi', ['registration_code' => $digits[0]])->assertRedirect('/daftar');
        $this->get('/daftar')->assertOk()->assertSee('menunggu persetujuan Superadmin');
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
    }

    private function placement(): array
    {
        return ['decision' => 'approve', 'role' => 'FINANCE', 'scope' => 'BRANCH',
            'branch_id' => DB::table('branches')->whereNotNull('region_id')->value('id_branch'), 'unit' => 'OPERATION'];
    }

    public function test_web_approval_provisions_link_and_access_then_first_login_receives_otp(): void
    {
        $this->asRole();
        Auth::logout();
        $this->get('/login')->assertOk()->assertSee('Daftar akun');
        $id = $this->pendingRegistration();
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])->assertRedirect('/login')->assertSessionHas('registration_pending');
        $this->assertGuest();
        $this->asRole('Finance');
        $this->get('/akun/pengajuan')->assertForbidden();
        $admin = $this->asRole();
        $this->get('/akun/pengajuan')->assertOk()->assertSee('Pemohon Uji');
        $this->get('/akun/pengajuan/'.$id)->assertOk()->assertSee('DEMO-1234')->assertDontSee(self::PASSWORD);
        $this->post('/akun/pengajuan/'.$id, array_replace($this->placement(), ['role' => 'SUPERADMIN']))->assertSessionHasErrors('role');
        $placement = $this->placement();
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->post('/akun/pengajuan/'.$id, $placement)->assertRedirect('/akun/pengajuan');
        $approvalQueries = DB::getQueryLog();
        DB::disableQueryLog();
        $this->assertLessThanOrEqual(19, count($approvalQueries));
        $this->assertCount(1, array_filter($approvalQueries, fn ($entry) => str_starts_with($entry['query'], 'insert into "user_assignments"')));
        fwrite(STDOUT, "\nRegistration approval HTTP: ".count($approvalQueries)." SQL queries.\n");
        $this->post('/akun/pengajuan/'.$id, $this->placement())->assertStatus(409);
        $user = User::where('username', 'pemohon')->firstOrFail();
        $this->assertTrue(Hash::check(self::PASSWORD, $user->password));
        $this->assertTrue($user->registration_otp_required);
        $this->assertSame('FINANCE', app(AccountAccess::class)->context($user)['code']);
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'approved', 'decided_by' => $admin->getKey(), 'decision_channel' => 'web', 'applicant' => null]);
        $this->assertDatabaseHas('user_telegram_accounts', ['user_id' => $user->getKey(), 'telegram_username' => 'akun_uji']);

        Auth::logout();
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])->assertRedirect('/login/telegram');
        $this->assertGuest();
        $this->get('/dashboard')->assertRedirect('/login');
        Http::assertSent(fn ($request) => $request['chat_id'] === self::APPLICANT_CHAT && str_contains($request['text'], '<code>'));
        preg_match('/<code>([0-9 ]+)<\/code>/', $this->lastTelegramText(), $otp);
        $this->post('/login/telegram/verify', ['otp_code' => str_replace(' ', '', $otp[1])])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_telegram_approval_confirms_current_superadmin_binding_and_is_single_use(): void
    {
        $id = $this->pendingRegistration();
        $admin = $this->asRole();
        $url = $this->postJson('/api/telegram/profile', ['action' => 'link', 'request_id' => (string) Str::uuid()])->assertOk()->json('url');
        parse_str(parse_url($url, PHP_URL_QUERY), $param);
        $this->message(self::ADMIN_CHAT, '/start '.$param['start'])->assertOk();
        $binding = DB::table('user_telegram_accounts')->where('user_id', $admin->getKey())->value('binding_version');
        $this->postJson('/api/telegram/profile', ['action' => 'confirm', 'binding_version' => $binding, 'request_id' => (string) Str::uuid()])->assertOk();
        Auth::logout();

        $command = '/setujui_reg '.$id.' FINANCE BRANCH '.$this->placement()['branch_id'].' OPERATION';
        $this->message(self::APPLICANT_CHAT, $command)->assertOk();
        Http::assertSentCount(1);
        $this->message(self::ADMIN_CHAT, '/registrasi')->assertOk();
        $this->assertStringContainsString('Pilih pengajuan', $this->lastTelegramText());
        $this->assertSame('Pemohon Uji', Http::recorded()->last()[0]['reply_markup']['inline_keyboard'][0][0]['text']);
        $this->message(self::ADMIN_CHAT, $command)->assertOk();
        $this->assertMatchesRegularExpression('/\/konfirmasi_reg [A-Za-z0-9]{40}/', $this->lastTelegramText());
        preg_match('/\/konfirmasi_reg [A-Za-z0-9]{40}/', $this->lastTelegramText(), $confirm);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
        $this->message(self::APPLICANT_CHAT, $confirm[0])->assertOk();
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
        DB::table('user_telegram_accounts')->where('user_id', $admin->getKey())->update(['blocked' => true]);
        $this->message(self::ADMIN_CHAT, $confirm[0])->assertOk();
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
        DB::table('user_telegram_accounts')->where('user_id', $admin->getKey())->update(['blocked' => false]);
        $this->message(self::ADMIN_CHAT, $confirm[0])->assertOk();
        $this->assertStringContainsString('Akun aktif', $this->lastTelegramText());
        $this->message(self::ADMIN_CHAT, $confirm[0])->assertOk();
        $this->assertSame(1, User::where('username', 'pemohon')->count());
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'approved', 'decision_channel' => 'telegram']);
    }

    public function test_registration_code_expires_and_disabled_registration_keeps_login_available(): void
    {
        $this->freezeTime();
        $draft = $this->submit();
        $this->post('/daftar/tautan-baru')->assertRedirect('/daftar');
        $draft = session()->get(AccountRegistration::SESSION);
        $this->message(self::APPLICANT_CHAT, '/start reg_'.$draft['token'])->assertOk();
        preg_match('/[0-9]{6}/', $this->lastTelegramText(), $digits);
        $this->travel(10)->minutes();
        $this->post('/daftar/konfirmasi', ['registration_code' => $digits[0]])->assertSessionHasErrors('registration_code')
            ->assertSessionMissing('_old_input.registration_code');
        $this->assertDatabaseHas('account_registrations', ['id' => $draft['id'], 'status' => 'linking']);
        $this->travel(7)->days();
        $this->artisan('area3:registration-prune')->assertSuccessful();
        $this->assertDatabaseMissing('account_registrations', ['id' => $draft['id']]);
        config(['account_registration.enabled' => false]);
        $this->get('/daftar')->assertNotFound();
        $this->get('/login')->assertOk()->assertDontSee('Daftar akun');
    }

    public function test_registration_requires_a_bot_but_existing_users_keep_the_current_global_otp_policy(): void
    {
        config(['telegram.token' => null, 'telegram.username' => null, 'telegram.webhook_secret' => null]);
        $admin = $this->asRole();
        Auth::logout();
        $this->get('/daftar')->assertOk()->assertSee('Registrasi belum tersedia.')->assertDontSee('Lanjut ke verifikasi Telegram');
        $this->post('/daftar', [])->assertServiceUnavailable();
        $this->assertDatabaseCount('account_registrations', 0);
        $this->post('/login', ['username' => $admin->username, 'password' => 'password'])->assertRedirect('/dashboard');
        Http::assertNothingSent();
    }

    public function test_unverified_registration_stays_out_of_the_approval_queue(): void
    {
        $id = $this->submit($this->placement())['id'];
        $this->get('/daftar/status')->assertOk()->assertSee('Verifikasi Telegram untuk mengirim pengajuan.');
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])
            ->assertRedirect('/login')->assertSessionHas('registration_linking', true);
        $this->get('/login')->assertOk()->assertSee('Verifikasi Telegram belum selesai.');
        $this->asRole();
        $this->get('/akun/pengajuan')->assertOk()->assertDontSee('Pemohon Uji');
        $this->post('/akun/pengajuan/'.$id, ['decision' => 'approve'])->assertConflict();
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'linking']);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
    }

    public function test_registration_rejects_used_usernames_and_accepts_eight_character_passwords_with_letters_and_numbers(): void
    {
        User::factory()->create(['username' => 'sudah_ada', 'active' => false]);
        $input = [
            'name' => 'Pemohon Uji', 'email' => 'pemohon@work.example', 'username' => 'pemohon',
            'nik' => 'DEMO-1234', 'password' => 'Huruf123', 'password_confirmation' => 'Huruf123',
        ] + $this->placement();

        $this->post('/daftar', array_replace($input, ['username' => 'SUDAH_ADA']))
            ->assertSessionHasErrors(['username' => 'Tidak bisa daftar karena username sudah terpakai.']);
        foreach (['Huruf12', 'HurufSaja', '12345678'] as $password) {
            $this->post('/daftar', array_replace($input, ['password' => $password, 'password_confirmation' => $password]))
                ->assertSessionHasErrors('password');
        }
        $this->assertDatabaseCount('account_registrations', 0);

        $this->post('/daftar', $input)->assertRedirect('/daftar')->assertSessionDoesntHaveErrors();
        $this->assertDatabaseCount('account_registrations', 1);
    }

    public function test_registration_rejects_invalid_requested_access(): void
    {
        $input = ['name' => 'Pemohon Uji', 'email' => 'pemohon@work.example', 'username' => 'pemohon',
            'nik' => 'DEMO-1234', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ] + $this->placement();
        $this->post('/daftar', array_replace($input, ['role' => 'SUPERADMIN']))->assertSessionHasErrors('role');
        $this->post('/daftar', array_replace($input, ['role' => 'MGR_SS']))->assertSessionHasErrors('access');
        $this->assertDatabaseCount('account_registrations', 0);
    }

    public function test_registration_rejects_nik_and_username_conflicts_in_one_indexed_read(): void
    {
        User::factory()->create(['username' => 'sudah_ada', 'nik' => '000123', 'active' => false]);
        $input = [
            'name' => 'Pemohon Uji', 'email' => 'pemohon@work.example', 'username' => 'SUDAH_ADA',
            'nik' => '000123', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
        ] + $this->placement();
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->post('/daftar', $input)->assertSessionHasErrors([
            'username' => 'Tidak bisa daftar karena username sudah terpakai.',
            'nik' => 'Tidak bisa daftar karena NIK sudah terdaftar.',
        ]);
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        $identityReads = array_values(array_filter($queries, fn ($query) => str_contains($query['query'], 'from "users"')));
        $this->assertCount(1, $identityReads);
        $plan = collect(DB::select('EXPLAIN QUERY PLAN '.$identityReads[0]['query'], $identityReads[0]['bindings']))->pluck('detail')->implode(' ');
        $this->assertStringContainsString('users_username_unique', $plan);
        $this->assertStringContainsString('users_nik_unique', $plan);
        $this->assertDatabaseCount('account_registrations', 0);

        $this->post('/daftar', array_replace($input, ['username' => 'pemohon', 'nik' => '123']))
            ->assertRedirect('/daftar')->assertSessionDoesntHaveErrors();
        $this->assertDatabaseCount('account_registrations', 1);
    }

    public function test_account_assignment_batches_branches_and_keeps_previous_assignments_inactive(): void
    {
        $user = $this->asRole();
        $branches = DB::table('branches')->where('is_active', true)->whereNull('deleted_at')->orderBy('id_branch')->pluck('id_branch')->all();
        $this->assertGreaterThan(5, count($branches));
        $retained = array_slice($branches, 0, -1);
        DB::flushQueryLog();
        DB::enableQueryLog();
        app(AccountAccess::class)->assign($user, 'FINANCE', $retained);
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        $this->assertLessThanOrEqual(4, count($queries));
        $this->assertCount(1, array_filter($queries, fn ($entry) => str_starts_with($entry['query'], 'insert into "user_assignments"')));
        $this->assertEqualsCanonicalizing($retained, app(AccountAccess::class)->context($user)['branchIds']);
        $this->assertDatabaseHas('user_assignments', ['user_id' => $user->getKey(), 'branch_id' => end($branches), 'active' => false]);
    }

    public function test_web_approval_displays_business_rule_errors_and_keeps_the_selected_values(): void
    {
        $this->asRole();
        Auth::logout();
        $id = $this->pendingRegistration();
        $this->asRole();
        $review = '/akun/pengajuan/'.$id;
        $input = array_replace($this->placement(), ['role' => 'ADMIN_KONSTRUKSI', 'unit' => 'OPERATION']);
        $this->post($review, $input)->assertRedirect($review)
            ->assertSessionHasErrors(['approval' => 'Peran dan unit kerja tidak sesuai.'])
            ->assertSessionHasInput('role', 'ADMIN_KONSTRUKSI')->assertSessionHasInput('unit', 'OPERATION');
        $this->get($review)->assertOk()->assertSee('Peran dan unit kerja tidak sesuai.')
            ->assertSee('data-units="KONSTRUKSI" data-scopes="BRANCH"', false);

        $this->post($review, array_replace($input, ['role' => 'MGR_SS']))
            ->assertRedirect($review)->assertSessionHasErrors(['approval' => 'Cakupan penugasan tidak sesuai dengan peran.']);
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'pending']);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);

        $this->post($review, array_replace($input, ['unit' => 'KONSTRUKSI']))->assertRedirect('/akun/pengajuan');
        $this->assertDatabaseHas('users', ['username' => 'pemohon', 'role' => 'ADMIN_KONSTRUKSI', 'active' => true]);
    }

    public function test_applicant_can_check_registration_status_after_proving_credentials_in_another_session(): void
    {
        $admin = $this->asRole();
        Auth::logout();
        $id = $this->pendingRegistration();
        $this->get('/daftar/status')->assertOk()->assertSee('Pengajuan menunggu persetujuan Superadmin.');
        session()->forget(AccountRegistration::SESSION);

        $this->get('/daftar')->assertOk()->assertSee('Cek status pendaftaran');
        $this->get('/daftar/status?id='.$id)->assertOk()->assertDontSee('Pengajuan menunggu persetujuan Superadmin.');
        $this->post('/login', ['username' => 'pemohon', 'password' => 'kata-sandi-salah'])
            ->assertSessionHasErrors('username')->assertSessionMissing('registration_pending');
        $this->get('/daftar/status')->assertOk()->assertDontSee('Pengajuan menunggu persetujuan Superadmin.');
        $this->assertGuest();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->post('/login', ['username' => 'PEMOHON', 'password' => self::PASSWORD, 'remember' => true])
            ->assertRedirect('/login')->assertSessionHas('registration_pending')
            ->assertSessionHas(AccountRegistration::SESSION.'.id', $id)
            ->assertSessionHas(AccountRegistration::SESSION.'.status_only', true)->assertSessionMissing('_old_input.password')
            ->assertCookieMissing(Auth::getRecallerName());
        $queries = DB::getQueryLog();
        DB::disableQueryLog();
        $lookups = array_values(array_filter($queries, fn ($query) => str_contains($query['query'], '"username_lookup" =')));
        $this->assertCount(1, $lookups);
        $plan = collect(DB::select('EXPLAIN QUERY PLAN '.$lookups[0]['query'], $lookups[0]['bindings']))->pluck('detail')->implode(' ');
        $this->assertStringContainsString('registration_username_expiry_idx', $plan);
        $this->assertGuest();
        $this->get('/login')->assertOk()
            ->assertSee('Akun belum disetujui.')
            ->assertSee('Pengajuan Anda masih menunggu persetujuan admin.')
            ->assertSee('Jika Urgent bisa hubungi')
            ->assertSee('href="https://t.me/hndrisyhptra" target="_blank" rel="noopener noreferrer">@hndrisyhptra</a>', false)
            ->assertSee('href="https://t.me/aufardp" target="_blank" rel="noopener noreferrer">@aufardp</a>', false)
            ->assertSee('href="'.route('register.status').'">Cek status pendaftaran</a>', false)
            ->assertSee('Hubungi administrator untuk akun, penugasan Branch, atau approval akun.');
        $this->get('/daftar/status')->assertOk()->assertSee('Pengajuan menunggu persetujuan Superadmin.');
        $this->post('/daftar/konfirmasi', ['registration_code' => '000000'])->assertForbidden();
        $this->post('/daftar/tautan-baru')->assertForbidden();
        $this->get('/dashboard')->assertRedirect('/login');
        Http::assertSentCount(1);

        app(AccountRegistration::class)->decide($id, (int) $admin->getKey(), true, $this->placement());
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'approved', 'username_lookup' => null]);
        $this->get('/daftar/status')->assertOk()->assertSee('Akun disetujui.');
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])->assertRedirect('/login/telegram');
    }

    public function test_registration_queues_private_notification_for_linked_superadmin_only(): void
    {
        config(['telegram.app_url' => 'https://its.example.test']);
        $admin = $this->asRole();
        $finance = $this->asRole('Finance');
        $binding = (string) Str::uuid();
        foreach ([[$admin, self::ADMIN_CHAT, $binding], [$finance, '120010003', (string) Str::uuid()]] as [$user, $chat, $version]) {
            DB::table('user_telegram_accounts')->insert([
                'id_user_telegram' => (string) Str::uuid(), 'user_id' => $user->getKey(),
                'chat_hash' => hash_hmac('sha256', $chat, (string) config('app.key')),
                'chat_cipher' => Crypt::encryptString($chat), 'telegram_name' => 'Pengguna Uji',
                'binding_version' => $version, 'confirmed_at' => now(), 'blocked' => false,
            ]);
        }
        Auth::logout();
        $id = $this->submit()['id'];
        $this->assertSame(0, DB::table('jobs')->where('queue', 'area3-notifications')->count());
        $this->verifyApplicantTelegram();
        $this->assertSame(1, DB::table('jobs')->where('queue', 'area3-notifications')->count());
        Http::assertSentCount(1);

        app()->call([new SendRegistrationNotification($id, (int) $admin->getKey(), (string) Str::uuid()), 'handle']);
        Http::assertSentCount(1);
        $job = new SendRegistrationNotification($id, (int) $admin->getKey(), $binding);
        $this->artisan('area3:work-notifications', ['--once' => true])->assertSuccessful();
        $this->assertSame(0, DB::table('jobs')->where('queue', 'area3-notifications')->count());
        Http::assertSentCount(2);
        Http::assertSent(fn ($request) => $request['chat_id'] === self::ADMIN_CHAT && ! ($request['protect_content'] ?? false)
            && str_contains($request['text'], $id) && ! str_contains($request['text'], 'DEMO-1234')
            && $request['reply_markup']['inline_keyboard'][0][0]['url'] === 'https://its.example.test/akun/pengajuan/'.$id
            && $request['reply_markup']['inline_keyboard'][0][1]['callback_data'] === 'reg_open:'.$id
            && ! str_contains($request->body(), '"copy_text"'));
        $this->assertDatabaseHas('telegram_notification_logs', ['user_id' => $admin->getKey(), 'event' => 'registration_notice', 'status' => 'sent']);

        app(AccountRegistration::class)->decide($id, (int) $admin->getKey(), true, $this->placement());
        app()->call([$job, 'handle']);
        Http::assertSentCount(2);
    }

    private function callbackButton(string $label): string
    {
        $message = Http::recorded()->last()[0];
        foreach ($message['reply_markup']['inline_keyboard'] as $row) {
            foreach ($row as $button) {
                if ($button['text'] === $label) {
                    return $button['callback_data'];
                }
            }
        }

        $this->fail('Tombol tidak ditemukan: '.$label);
    }

    private function tap(string $callback, string $chat = self::ADMIN_CHAT, string $type = 'private'): void
    {
        $this->postJson('/api/telegram/webhook', ['callback_query' => [
            'id' => (string) Str::uuid(), 'data' => $callback,
            'from' => ['id' => $chat, 'is_bot' => false],
            'message' => ['chat' => ['type' => $type, 'id' => $chat], 'message_id' => 12],
        ]], ['X-Telegram-Bot-Api-Secret-Token' => self::SECRET])->assertOk();
    }

    public function test_registration_telegram_buttons_select_branch_and_require_current_confirmation(): void
    {
        $id = $this->pendingRegistration();
        [$admin, $binding] = $this->menuAdmin();
        $this->message(self::ADMIN_CHAT, '/setujui_reg')->assertOk();
        $this->assertSame('Pilih pengajuan yang akan disetujui.', $this->lastTelegramText());
        $select = $this->callbackButton('Pemohon Uji');
        $this->tap($select, self::APPLICANT_CHAT);
        $this->assertStringContainsString('hanya tersedia untuk Superadmin', $this->lastTelegramText());
        $this->tap($select);
        $this->tap($this->callbackButton('Admin Konstruksi'));
        $this->tap($this->callbackButton('Konstruksi'));
        $this->tap($this->callbackButton('Branch'));
        $region = DB::table('regions')->where('is_active', true)->orderBy('name')->first();
        $this->tap($this->callbackButton($region->name));
        $branch = DB::table('branches')->where('is_active', true)->where('region_id', $region->id_region)->orderBy('name')->first();
        $this->tap($this->callbackButton($branch->name));
        $this->assertStringContainsString($branch->name, $this->lastTelegramText());
        $this->assertStringNotContainsString('"copy_text"', Http::recorded()->last()[0]->body());
        $approve = $this->callbackButton('Setujui akun');
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);

        DB::table('user_telegram_accounts')->where('user_id', $admin->getKey())->update(['binding_version' => (string) Str::uuid()]);
        $this->tap($approve);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
        DB::table('user_telegram_accounts')->where('user_id', $admin->getKey())->update(['binding_version' => $binding]);
        $this->tap($approve);
        $this->assertDatabaseHas('users', ['username' => 'pemohon', 'access_scope' => 'BRANCH', 'id_branch' => $branch->id_branch]);
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'approved', 'decision_channel' => 'telegram']);
        $this->tap($approve);
        $this->assertSame(1, User::where('username', 'pemohon')->count());
    }

    private function menuAdmin(): array
    {
        $admin = $this->asRole();
        $binding = (string) Str::uuid();
        DB::table('user_telegram_accounts')->insert([
            'id_user_telegram' => (string) Str::uuid(), 'user_id' => $admin->getKey(),
            'chat_hash' => hash_hmac('sha256', self::ADMIN_CHAT, (string) config('app.key')),
            'chat_cipher' => Crypt::encryptString(self::ADMIN_CHAT), 'telegram_name' => 'Admin Uji',
            'binding_version' => $binding, 'confirmed_at' => now(), 'blocked' => false,
        ]);
        Auth::logout();

        return [$admin, $binding];
    }

    public function test_operation_regional_approval_can_start_from_a_bot_notification_button(): void
    {
        $region = DB::table('regions')->where('is_active', true)->orderBy('name')->first();
        $id = $this->pendingRegistration(['role' => 'MGR_SS', 'unit' => 'OPERATION', 'scope' => 'REGION', 'region_id' => $region->id_region]);
        $this->menuAdmin();
        $this->tap('reg_open:'.$id);
        $this->assertStringContainsString('Manager SS / Operation', $this->lastTelegramText());
        $this->assertStringContainsString('Region '.$region->name, $this->lastTelegramText());
        $this->tap($this->callbackButton('Setujui akun'));
        $this->assertDatabaseHas('users', ['username' => 'pemohon', 'role' => 'MGR_SS', 'access_scope' => 'REGION',
            'id_regions' => $region->id_region, 'id_branch' => null]);
    }

    public function test_web_reviews_requested_access_and_approves_without_placement_fields(): void
    {
        $access = array_replace($this->placement(), ['role' => 'ADMIN_KONSTRUKSI', 'unit' => 'KONSTRUKSI']);
        $this->get('/daftar')->assertOk()->assertSee('Cakupan akses')->assertSee('name="role"', false);
        $id = $this->pendingRegistration($access);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
        $this->asRole();
        $review = '/akun/pengajuan/'.$id;
        $this->get($review)->assertOk()->assertSee('Admin Konstruksi / Konstruksi / Branch')->assertDontSee('name="role"', false);
        $this->post($review, ['decision' => 'approve'])->assertRedirect('/akun/pengajuan');
        $this->assertDatabaseHas('users', ['username' => 'pemohon', 'role' => 'ADMIN_KONSTRUKSI',
            'access_scope' => 'BRANCH', 'id_branch' => $access['branch_id']]);
    }

    public function test_bot_can_reject_requested_access_after_explicit_confirmation(): void
    {
        $id = $this->pendingRegistration($this->placement());
        [$admin] = $this->menuAdmin();
        $this->tap('reg_open:'.$id);
        $this->tap($this->callbackButton('Tolak pengajuan'));
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'pending']);
        $confirm = $this->callbackButton('Ya, tolak pengajuan');
        $this->tap($confirm, self::APPLICANT_CHAT);
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'pending']);
        $this->tap($confirm);
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'rejected', 'decided_by' => $admin->getKey(), 'decision_channel' => 'telegram']);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
    }

    public function test_bot_webhook_registration_accepts_menu_buttons_and_preserves_pending_updates(): void
    {
        config(['telegram.app_url' => 'https://its.example.test']);
        $this->artisan('area3:telegram-webhook')->assertSuccessful();
        Http::assertSent(fn ($request) => str_ends_with($request->url(), '/setWebhook')
            && $request['allowed_updates'] === ['message', 'callback_query']
            && $request['drop_pending_updates'] === false);
    }
}
