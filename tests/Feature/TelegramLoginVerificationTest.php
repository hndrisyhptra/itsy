<?php

namespace Tests\Feature;

use App\Http\Middleware\ExpireAuthenticatedSession;
use App\Models\User;
use App\Services\TelegramAccounts;
use App\Services\TelegramLoginVerification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class TelegramLoginVerificationTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    private int $telegramStatus = 200;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        config(['telegram_otp.mode' => 'required', 'telegram.token' => 'test-token', 'telegram.username' => 'area3_test_bot', 'telegram.webhook_secret' => str_repeat('a', 32)]);
        Http::preventStrayRequests();
        Http::fake(['https://api.telegram.org/*' => fn () => Http::response(
            $this->telegramStatus === 200 ? ['ok' => true] : ['ok' => false, 'error_code' => $this->telegramStatus],
            $this->telegramStatus,
        )]);
    }

    private function link(User $user, string $chat = '1122334455'): string
    {
        $binding = (string) Str::uuid();
        DB::table('user_telegram_accounts')->insert([
            'id_user_telegram' => (string) Str::uuid(), 'user_id' => $user->getKey(), 'chat_hash' => hash('sha256', $chat),
            'chat_cipher' => Crypt::encryptString($chat), 'telegram_name' => 'Akun QA',
            'binding_version' => $binding, 'confirmed_at' => now(), 'blocked' => false,
        ]);

        return $binding;
    }

    private function login(User $user)
    {
        return $this->post('/login', ['username' => $user->username, 'password' => 'password', 'remember' => true]);
    }

    private function sentCode(): string
    {
        $message = Http::recorded()->last()[0]['text'];
        $this->assertMatchesRegularExpression('/<pre>([0-9](?: [0-9]){5})<\/pre>/', $message);
        preg_match('/<pre>([0-9](?: [0-9]){5})<\/pre>/', $message, $match);

        return str_replace(' ', '', $match[1]);
    }

    public function test_finance_is_a_guest_until_telegram_code_is_consumed_and_binding_changes_revoke_access(): void
    {
        $this->freezeTime();
        $user = $this->asRole('Finance');
        $this->link($user);
        Auth::logout();
        $this->get('/login')->assertOk()->assertSee('Ingat saya (24 jam)');
        $this->login($user)->assertRedirect('/login/telegram')->assertCookieMissing(Auth::getRecallerName())
            ->assertSessionMissing(ExpireAuthenticatedSession::EXPIRES_AT);
        $this->assertGuest();
        $this->get('/dashboard')->assertRedirect('/login');
        foreach (['/api/prototype/state', '/api/prototype/backup', '/api/finance/files/'.Str::uuid()] as $url) {
            $this->getJson($url)->assertUnauthorized();
        }
        $this->get('/login/telegram')->assertOk()->assertSee('Kode Telegram')->assertSee('Kode berlaku 3 menit.')->assertSee('data-otp-resend="60"', false);
        $this->get('/login/telegram')->assertOk();
        Http::assertSentCount(1);
        $code = $this->sentCode();
        Http::assertSent(fn (Request $request) => $request['chat_id'] === '1122334455' && $request['protect_content'] === true
            && $request['parse_mode'] === 'HTML'
            && str_starts_with($request['text'], '<b>🔐 Verifikasi Login IT’S Area 3</b>')
            && str_contains($request['text'], 'Kode berlaku selama 3 menit.')
            && str_contains($request['text'], 'Jangan bagikan kode OTP kepada siapa pun, termasuk administrator.')
            && $request['reply_markup']['inline_keyboard'][0][0]['text'] === 'Salin Kode OTP'
            && $request['reply_markup']['inline_keyboard'][0][0]['copy_text']['text'] === $code
            && ! isset($request['reply_markup']['inline_keyboard'][0][0]['url']));
        $pending = session()->get(TelegramLoginVerification::PENDING);
        $this->travel(179)->seconds();
        $this->assertNotSame($code, DB::table('telegram_login_challenges')->value('code_mac'));
        $oldSession = session()->getId();
        $response = $this->post('/login/telegram/verify', ['otp_code' => $code])->assertRedirect('/dashboard');
        $this->assertSame(now()->addHours(24)->timestamp, $response->getCookie(config('session.cookie'))->getExpiresTime());
        $this->assertNotSame($oldSession, session()->getId());
        $this->assertAuthenticatedAs($user);
        $this->assertNull(DB::table('telegram_login_challenges')->value('code_mac'));
        $this->assertNull(app(TelegramLoginVerification::class)->verify($user, $pending, $code));
        $this->getJson('/api/prototype/state')->assertOk()->assertJsonPath('state.role', 'Finance');
        $this->postJson('/api/telegram/profile', ['action' => 'disconnect', 'request_id' => (string) Str::uuid()])->assertForbidden();
        $this->putJson('/api/account/password', ['current_password' => 'password', 'password' => 'changed1234', 'password_confirmation' => 'changed1234'])->assertOk();
        $this->getJson('/api/prototype/state')->assertOk();
        DB::table('user_telegram_accounts')->update(['binding_version' => (string) Str::uuid()]);
        $this->getJson('/api/prototype/state')->assertUnauthorized();
        $this->assertGuest();
    }

    public function test_resend_keeps_attempts_and_codes_cannot_be_used_from_another_login_or_after_expiry(): void
    {
        $this->freezeTime();
        $user = $this->asRole();
        $this->link($user);
        Auth::logout();
        $this->login($user)->assertRedirect('/login/telegram');
        $first = $this->sentCode();
        $wrong = $first === '000000' ? '000001' : '000000';
        $this->post('/login/telegram/verify', ['otp_code' => $wrong])->assertSessionHasErrors('otp_code')->assertSessionMissing('_old_input.otp_code');
        $this->post('/login/telegram/send')->assertSessionHasErrors('otp_code');
        Http::assertSentCount(1);
        $this->travel(61)->seconds();
        $this->get('/login/telegram')->assertSee('data-otp-resend="0"', false);
        $this->post('/login/telegram/send')->assertRedirect('/login/telegram');
        $this->get('/login/telegram')->assertSee('data-otp-resend="60"', false);
        $this->assertSame(1, (int) DB::table('telegram_login_challenges')->value('attempts'));
        $current = $this->sentCode();
        $this->assertNotSame($first, $current);
        $this->post('/login/telegram/verify', ['otp_code' => $first])->assertSessionHasErrors('otp_code');
        $pending = session()->get(TelegramLoginVerification::PENDING);
        $this->login($user)->assertRedirect('/login/telegram');
        $this->post('/login/telegram/verify', ['otp_code' => $current])->assertSessionHasErrors('otp_code');
        $this->withSession([TelegramLoginVerification::PENDING => $pending]);
        $this->travel(180)->seconds();
        $this->post('/login/telegram/verify', ['otp_code' => $current])->assertSessionHasErrors('otp_code');
        $this->assertGuest();
    }

    public function test_enrollment_requires_operator_claim_and_still_requires_login_otp(): void
    {
        $user = $this->asRole('Admin Konstruksi');
        Auth::logout();
        $this->login($user)->assertRedirect('/login/telegram');
        $this->get('/login/telegram')->assertSee('Hubungi administrator');
        $this->post('/login/telegram/send')->assertSessionHasErrors('otp_code');
        Http::assertNothingSent();
        $grant = app(TelegramLoginVerification::class)->provision($user, false, 'Tiket uji');
        parse_str(parse_url($grant['url'], PHP_URL_QUERY), $params);
        app(TelegramAccounts::class)->webhook(['message' => [
            'chat' => ['type' => 'private', 'id' => '9988776655'],
            'from' => ['is_bot' => false, 'id' => '9988776655', 'first_name' => 'QA'],
            'text' => '/start '.$params['start'],
        ]]);
        $this->post('/login/telegram/enroll', ['enrollment_code' => str_repeat('0', 32)])->assertSessionHasErrors('enrollment_code');
        $this->post('/login/telegram/enroll', ['enrollment_code' => $grant['claim']])->assertRedirect('/login/telegram');
        $this->assertDatabaseCount('telegram_login_enrollments', 0);
        $this->assertGuest();
        Http::assertSentCount(1);
        $this->post('/login/telegram/verify', ['otp_code' => $this->sentCode()])->assertRedirect('/dashboard');
        $this->assertAuthenticatedAs($user);
    }

    public function test_telegram_rejection_and_inactive_account_never_grant_access(): void
    {
        $user = $this->asRole('Admin Konstruksi');
        $this->link($user);
        Auth::logout();
        $this->telegramStatus = 403;
        $this->login($user)->assertRedirect('/login/telegram')->assertSessionHas('status', 'Kode belum dapat dikirim. Periksa chat bot dan coba lagi setelah jeda.');
        Http::assertSentCount(1);
        $code = $this->sentCode();
        $this->post('/login/telegram/verify', ['otp_code' => $code])->assertSessionHasErrors('otp_code');
        $user->active = false;
        $user->save();
        $this->get('/login/telegram')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_pilot_only_applies_to_selected_user_and_required_mode_rejects_existing_password_sessions(): void
    {
        $finance = $this->asRole('Finance');
        $admin = $this->asRole();
        config(['telegram_otp.mode' => 'pilot', 'telegram_otp.pilot_user_ids' => [(string) $admin->getKey()]]);
        Auth::logout();
        $this->login($finance)->assertRedirect('/dashboard');
        $this->get('/dashboard')->assertOk();
        config(['telegram_otp.mode' => 'required']);
        $this->get('/dashboard')->assertRedirect('/login');
        $this->assertGuest();
    }

    public function test_five_wrong_attempts_lock_a_challenge_even_if_the_browser_restarts_login(): void
    {
        $user = $this->asRole();
        $this->link($user);
        Auth::logout();
        $this->login($user)->assertRedirect('/login/telegram');
        $code = $this->sentCode();
        for ($attempt = 0; $attempt < 5; $attempt++) {
            $this->post('/login/telegram/verify', ['otp_code' => $code === '000000' ? '000001' : '000000'])->assertSessionHasErrors('otp_code');
        }
        $this->post('/login/telegram/verify', ['otp_code' => $code])->assertSessionHasErrors('otp_code');
        $this->login($user)->assertRedirect('/login/telegram');
        $this->travel(61)->seconds();
        $this->post('/login/telegram/send')->assertSessionHasErrors('otp_code');
        Http::assertSentCount(1);
        $this->assertGuest();
    }

    public function test_superadmin_can_activate_pilot_from_telegram_settings_and_cannot_enforce_for_unlinked_accounts(): void
    {
        config(['telegram_otp.mode' => 'off']);
        $finance = $this->asRole('Finance');
        $this->postJson('/api/telegram/admin', ['action' => 'save_otp'])->assertForbidden();

        $admin = $this->asRole();
        $this->link($admin);
        $this->getJson('/api/telegram/admin?section=otp')->assertOk()
            ->assertJsonPath('policy.mode', 'off')->assertJsonPath('readiness.linked', 1)
            ->assertJsonMissingPath('token')->assertJsonMissingPath('bot_token');
        $this->getJson('/api/telegram/admin?section=otp_users')->assertOk()->assertJsonCount(1, 'rows')
            ->assertJsonPath('rows.0.id_user', $admin->getKey());

        $input = ['action' => 'save_otp', 'mode' => 'pilot', 'pilot_user_ids' => [$admin->getKey()], 'current_password' => 'password'];
        $this->postJson('/api/telegram/admin', array_replace($input, ['current_password' => 'wrong']))->assertUnprocessable();
        $this->postJson('/api/telegram/admin', array_replace($input, ['mode' => 'required']))->assertUnprocessable();
        $this->postJson('/api/telegram/admin', array_replace($input, ['pilot_user_ids' => [$admin->getKey(), $finance->getKey()]]))->assertUnprocessable();
        $this->postJson('/api/telegram/admin', $input)->assertOk()->assertJsonPath('reauthenticate', true);
        $this->getJson('/api/telegram/admin?section=otp')->assertUnauthorized();
        $this->assertDatabaseHas('telegram_notification_logs', ['event' => 'otp_policy', 'status' => 'success']);

        $this->login($finance)->assertRedirect('/dashboard');
        Http::assertNothingSent();
        Auth::logout();
        $this->login($admin)->assertRedirect('/login/telegram');
        Http::assertSentCount(1);
        $this->post('/login/telegram/verify', ['otp_code' => $this->sentCode()])->assertRedirect('/dashboard');
        $policy = $this->getJson('/api/telegram/admin?section=otp')->assertOk()->assertJsonPath('policy.mode', 'pilot')->json('policy');
        $this->postJson('/api/telegram/admin', $input)->assertConflict();
        $this->link($finance, '2233445566');
        $this->postJson('/api/telegram/admin', array_replace($input, ['mode' => 'required', 'otp_version' => $policy['version']]))->assertOk();
        $policy = $this->getJson('/api/telegram/admin?section=otp')->assertOk()->assertJsonPath('policy.mode', 'required')->json('policy');
        $this->postJson('/api/telegram/admin', array_replace($input, ['mode' => 'off', 'otp_version' => $policy['version']]))->assertOk();
        $this->getJson('/api/telegram/admin?section=otp')->assertJsonPath('policy.mode', 'off');
    }

    public function test_installation_before_settings_migration_keeps_the_existing_environment_policy(): void
    {
        Schema::table('telegram_settings', fn ($table) => $table->dropColumn('otp_policy'));
        $user = $this->asRole();
        $this->link($user);
        Auth::logout();
        $this->login($user)->assertRedirect('/login/telegram');
        Http::assertSentCount(1);
        $this->post('/login/telegram/verify', ['otp_code' => $this->sentCode()])->assertRedirect('/dashboard');
        $this->getJson('/api/telegram/admin?section=otp')
            ->assertJsonPath('policy.mode', 'required')->assertJsonPath('policy.source', 'server')
            ->assertJsonPath('policy.editable', false);
    }

    public function test_superadmin_can_edit_otp_message_without_changing_mode_or_telegram_safety_content(): void
    {
        config(['telegram_otp.mode' => 'off']);
        $input = [
            'action' => 'save_otp_message', 'title' => 'Verifikasi IT’S & keamanan',
            'intro' => '<b>Masukkan kode</b> untuk masuk.', 'current_password' => 'password',
        ];
        $this->asRole('Finance');
        $this->postJson('/api/telegram/admin', $input)->assertForbidden();

        $admin = $this->asRole();
        $this->link($admin);
        $this->postJson('/api/telegram/admin', array_replace($input, ['current_password' => 'salah']))->assertUnprocessable();
        $this->postJson('/api/telegram/admin', $input)->assertOk();
        $this->postJson('/api/telegram/admin', $input)->assertConflict();
        $this->assertDatabaseHas('telegram_notification_logs', ['event' => 'otp_message', 'status' => 'success']);
        $this->getJson('/api/telegram/admin?section=otp')->assertOk()->assertJsonPath('policy.mode', 'off')
            ->assertJsonPath('policy.source', 'server')->assertJsonPath('policy.message.title', $input['title']);
        Http::assertNothingSent();

        $this->postJson('/api/telegram/admin', [
            'action' => 'save_otp', 'mode' => 'pilot', 'pilot_user_ids' => [$admin->getKey()], 'current_password' => 'password',
        ])->assertOk();
        Auth::logout();
        $this->login($admin)->assertRedirect('/login/telegram');
        Http::assertSentCount(1);
        $code = $this->sentCode();
        Http::assertSent(fn (Request $message) => str_starts_with($message['text'], '<b>Verifikasi IT’S &amp; keamanan</b>')
            && str_contains($message['text'], '&lt;b&gt;Masukkan kode&lt;/b&gt; untuk masuk.')
            && str_contains($message['text'], 'Kode berlaku selama 3 menit.')
            && str_contains($message['text'], TelegramLoginVerification::CODE_SAFETY_NOTICE)
            && $message['reply_markup']['inline_keyboard'][0][0]['copy_text']['text'] === $code);
        $this->post('/login/telegram/verify', ['otp_code' => $code])->assertRedirect('/dashboard');
    }
}
