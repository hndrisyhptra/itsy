<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\AccountAccess;
use App\Services\AccountRegistration;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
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

    private function submit(): array
    {
        $this->post('/daftar', [
            'name' => 'Pemohon Uji', 'email' => 'Pemohon@work.example', 'username' => 'Pemohon',
            'nik' => 'DEMO-1234', 'jabatan' => 'Petugas', 'password' => self::PASSWORD, 'password_confirmation' => self::PASSWORD,
            'role' => 'SUPERADMIN',
        ])->assertRedirect('/daftar');

        return session()->get(AccountRegistration::SESSION);
    }

    private function pendingRegistration(): string
    {
        $draft = $this->submit();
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

        return $draft['id'];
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
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])->assertSessionHasErrors('username');
        $this->asRole('Finance');
        $this->get('/akun/pengajuan')->assertForbidden();
        $admin = $this->asRole();
        $this->get('/akun/pengajuan')->assertOk()->assertSee('Pemohon Uji');
        $this->get('/akun/pengajuan/'.$id)->assertOk()->assertSee('DEMO-1234')->assertDontSee(self::PASSWORD);
        $this->post('/akun/pengajuan/'.$id, array_replace($this->placement(), ['role' => 'SUPERADMIN']))->assertSessionHasErrors('role');
        $this->post('/akun/pengajuan/'.$id, $this->placement())->assertRedirect('/akun/pengajuan');
        $this->post('/akun/pengajuan/'.$id, $this->placement())->assertStatus(409);
        $user = User::where('username', 'pemohon')->firstOrFail();
        $this->assertTrue(Hash::check(self::PASSWORD, $user->password));
        $this->assertSame('FINANCE', app(AccountAccess::class)->context($user)['code']);
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'approved', 'decided_by' => $admin->getKey(), 'decision_channel' => 'web', 'applicant' => null]);
        $this->assertDatabaseHas('user_telegram_accounts', ['user_id' => $user->getKey(), 'telegram_username' => 'akun_uji']);

        Auth::logout();
        config(['telegram_otp.mode' => 'required']);
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])->assertRedirect('/login/telegram');
        $this->assertGuest();
        Http::assertSent(fn ($request) => $request['chat_id'] === self::APPLICANT_CHAT && str_contains($request['text'], '<pre>'));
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
        $this->assertStringContainsString($id, $this->lastTelegramText());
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
        $this->assertDatabaseHas('account_registrations', ['id' => $draft['id'], 'status' => 'pending']);
        $this->travel(7)->days();
        $this->artisan('area3:registration-prune')->assertSuccessful();
        $this->assertDatabaseMissing('account_registrations', ['id' => $draft['id']]);
        config(['account_registration.enabled' => false]);
        $this->get('/daftar')->assertNotFound();
        $this->get('/login')->assertOk()->assertDontSee('Daftar akun');
    }

    public function test_web_registration_and_approval_work_without_a_bot_when_otp_is_not_required(): void
    {
        config(['telegram.token' => null, 'telegram.username' => null, 'telegram.webhook_secret' => null]);
        $admin = $this->asRole();
        Auth::logout();
        $this->get('/daftar')->assertOk()->assertSee('Kirim pendaftaran');
        $id = $this->submit()['id'];
        $this->get('/daftar')->assertOk()->assertSee('menunggu persetujuan Superadmin')->assertDontSee('Hubungkan Telegram');
        $this->assertDatabaseHas('account_registrations', ['id' => $id, 'status' => 'pending']);
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);

        config(['telegram_otp.mode' => 'required']);
        try {
            app(AccountRegistration::class)->decide($id, (int) $admin->getKey(), true, $this->placement());
            $this->fail('OTP wajib harus menolak aktivasi tanpa pengaitan Telegram.');
        } catch (HttpExceptionInterface $error) {
            $this->assertSame(422, $error->getStatusCode());
        }
        $this->assertDatabaseMissing('users', ['username' => 'pemohon']);
        config(['telegram_otp.mode' => 'off']);
        $this->asRole();
        $this->get('/akun/pengajuan/'.$id)->assertOk()->assertSee('Belum terverifikasi');
        $this->post('/akun/pengajuan/'.$id, $this->placement())->assertRedirect('/akun/pengajuan');
        $user = User::where('username', 'pemohon')->firstOrFail();
        $this->assertDatabaseMissing('user_telegram_accounts', ['user_id' => $user->getKey()]);
        Auth::logout();
        $this->post('/login', ['username' => 'pemohon', 'password' => self::PASSWORD])->assertRedirect('/dashboard');
        Http::assertNothingSent();
    }
}
