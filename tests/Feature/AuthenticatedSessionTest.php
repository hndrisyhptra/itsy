<?php

namespace Tests\Feature;

use App\Http\Middleware\ExpireAuthenticatedSession;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Tests\Concerns\AuthenticatesArea3;
use Tests\TestCase;

class AuthenticatedSessionTest extends TestCase
{
    use AuthenticatesArea3, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        config(['telegram_otp.mode' => 'off']);
        $this->freezeTime();
    }

    private function login(User $user, bool $remember = false): void
    {
        $credentials = ['username' => $user->username, 'password' => 'password'];
        $deadline = now()->addHours($remember ? 24 : 8)->timestamp;
        $response = $this->post('/login', $remember ? $credentials + ['remember' => '1'] : $credentials)
            ->assertRedirect('/dashboard')->assertCookieMissing(Auth::getRecallerName())
            ->assertSessionHas(ExpireAuthenticatedSession::EXPIRES_AT, $deadline);
        $this->assertSame($remember ? $deadline : 0, $response->getCookie(config('session.cookie'))->getExpiresTime());
    }

    public function test_opening_a_protected_link_after_eight_hours_without_remembering_requires_login(): void
    {
        $user = $this->asRole();
        Auth::logout();
        $this->login($user);
        $this->travel(7)->hours();
        $this->get('/inbox')->assertOk();
        $this->head('/api/account/session', ['Accept' => 'application/json'])->assertNoContent()
            ->assertHeader('X-ITS-Session-Remaining', '3600');
        $this->travel(1)->hours();
        $this->get('/inbox')->assertRedirect('/login')->assertSessionHas('url.intended', url('/inbox'));
        $this->assertGuest();
        $this->get('/login')->assertOk()->assertSee('Masa berlaku sesi telah berakhir.')
            ->assertSee('Ingat saya')->assertDontSee('(24 jam)')->assertDontSee('Gunakan akun yang ditugaskan.');
        $this->post('/login', ['username' => $user->username, 'password' => 'password'])->assertRedirect('/inbox');
    }

    public function test_remembered_session_has_a_fixed_twenty_four_hour_deadline_even_with_activity(): void
    {
        $this->assertSame(1440, config('session.lifetime'));
        $user = $this->asRole();
        Auth::logout();
        $this->login($user, remember: true);
        $deadline = now()->addHours(24)->timestamp;

        $this->travel(23)->hours();
        $response = $this->get('/dashboard')->assertOk()->assertSessionHas(ExpireAuthenticatedSession::EXPIRES_AT, $deadline);
        $this->assertSame($deadline, $response->getCookie(config('session.cookie'))->getExpiresTime());

        $this->head('/api/account/session', ['Accept' => 'application/json'])->assertNoContent()
            ->assertHeader('X-ITS-Session-Remaining', '3600');
        $this->travel(1)->hours();
        $this->get('/inbox')->assertRedirect('/login');
        $this->assertGuest();
        $this->get('/login')->assertSee('Masa berlaku sesi telah berakhir.');
    }

    public function test_expired_api_session_is_rejected_before_processing_an_action(): void
    {
        $user = $this->asRole('Finance');
        Auth::logout();
        $this->login($user);
        $this->travel(8)->hours();
        $this->postJson('/api/prototype/commands', ['command' => 'unused'])->assertUnauthorized()
            ->assertJsonPath('message', 'Masa berlaku sesi telah berakhir. Silakan masuk kembali.');
        $this->assertGuest();
    }

    public function test_legacy_remember_cookie_never_restores_an_authenticated_session(): void
    {
        $user = $this->asRole();
        Auth::logout();
        Auth::forgetGuards();
        $guard = Auth::guard('web');
        $token = Str::random(60);
        $user->setRememberToken($token);
        $user->save();
        $cookie = $guard->getRecallerName();
        $recaller = implode('|', [$user->getKey(), $token, $guard->hashPasswordForCookie($user->getAuthPassword())]);

        $this->withCookie($cookie, $recaller)->get('/')->assertRedirect('/login')->assertCookieExpired($cookie);
        $this->assertGuest();
        $this->assertSame($token, $user->fresh()->getRememberToken());
    }

    public function test_legacy_authenticated_session_without_login_deadline_requires_login(): void
    {
        $user = $this->asRole();
        Auth::logout();
        $this->withSession([Auth::getName() => $user->getKey(), 'its.auth_last_activity' => now()->timestamp])
            ->get('/dashboard')->assertRedirect('/login');
        $this->assertGuest();
    }
}
