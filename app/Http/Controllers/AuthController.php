<?php

namespace App\Http\Controllers;

use App\Http\Middleware\ExpireAuthenticatedSession;
use App\Models\User;
use App\Services\AccountAccess;
use App\Services\AccountPlacement;
use App\Services\AccountRegistration;
use App\Services\TelegramLoginVerification;
use App\Services\TelegramOtpPolicy;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Support\Timebox;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public static function passwordRules(bool $required = true, int $minimum = 12): array
    {
        return [$required ? 'required' : 'nullable', 'string', 'confirmed', Password::min($minimum)->letters()->numbers(),
            function ($attribute, $value, $fail) {
                if (strlen($value) > 72) {
                    $fail('Kata sandi maksimal 72 byte.');
                }
            }];
    }

    private function setupAllowed(Request $request): bool
    {
        return TelegramOtpPolicy::current($request)['mode'] === 'off' && ! User::exists() && in_array($request->ip(), ['127.0.0.1', '::1'], true);
    }

    public function show(Request $request)
    {
        return view('auth.login', ['setup' => $this->setupAllowed($request)] + app(AccountPlacement::class)->options());
    }

    public function login(Request $request, AccountAccess $access, TelegramLoginVerification $verification, AccountRegistration $registrations)
    {
        $request->merge(['username' => Str::lower((string) $request->input('username'))]);
        $input = $request->validate(['username' => 'required|string|max:50', 'password' => 'required|string|max:1024', 'remember' => 'sometimes|boolean']);
        $remember = $request->boolean('remember');
        $key = 'area3-login:'.hash('sha256', $input['username'].'|'.$request->ip());
        if (RateLimiter::tooManyAttempts($key, 5)) {
            throw ValidationException::withMessages(['username' => 'Terlalu banyak percobaan. Coba lagi dalam '.RateLimiter::availableIn($key).' detik.']);
        }
        $credentials = ['username' => $input['username'], 'password' => $input['password']];
        $provider = Auth::getProvider();
        [$user, $accountExists] = (new Timebox)->call(function () use ($provider, $credentials, $access) {
            $candidate = $provider->retrieveByCredentials($credentials);
            $exists = $candidate instanceof User;
            $authenticated = $exists && $candidate->active && $provider->validateCredentials($candidate, $credentials) && $access->context($candidate);

            return [$authenticated ? $candidate : null, $exists];
        }, 200000);
        if (! $user) {
            $session = $request->session()->get(AccountRegistration::SESSION, []);
            $registration = $accountExists ? null : $registrations->pendingForCredentials(
                $input['username'], $input['password'], $session['id'] ?? null,
            );
            if ($registration !== null) {
                $pendingId = $registration->id;
                RateLimiter::clear($key);
                $request->session()->regenerate(true);
                $request->session()->put(AccountRegistration::SESSION,
                    ($session['id'] ?? null) === $pendingId ? $session : ['id' => $pendingId, 'status_only' => true]);

                return redirect()->route('login')->with('registration_pending', true)
                    ->with('registration_linking', $registration->status === 'linking')->withInput(['username' => $input['username']]);
            }
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['username' => 'Username atau kata sandi tidak sesuai, atau akun belum memiliki akses aktif.']);
        }
        RateLimiter::clear($key);
        $provider->rehashPasswordIfRequired($user, $credentials);
        if (TelegramLoginVerification::required($user)) {
            $pending = $verification->begin($request, $user, $remember);
            $status = $verification->deliver($user, $pending, automatic: true);

            return redirect()->route('login.telegram')->with('status', $status);
        }
        $request->session()->forget([TelegramLoginVerification::PENDING, TelegramLoginVerification::VERIFIED]);
        Auth::login($user);
        $request->session()->regenerate();
        ExpireAuthenticatedSession::startAuthenticatedSession($request, $remember);

        return redirect()->intended(route('prototype.dashboard'));
    }

    public function setup(Request $request, AccountAccess $access)
    {
        abort_unless($this->setupAllowed($request), 403);
        $request->merge(['email' => Str::lower((string) $request->input('email')), 'username' => Str::lower((string) $request->input('username'))]);
        $placement = app(AccountPlacement::class);
        $input = $request->validate(['name' => 'required|string|max:255', 'email' => 'required|email|max:255|unique:users,email', 'password' => self::passwordRules()] + $placement->rules());
        $placement->validate($input);
        $user = Cache::lock('area3-account-provisioning', 15)->block(5, fn () => DB::transaction(function () use ($input, $access) {
            abort_if(User::exists(), 403, 'Akun pertama sudah dibuat. Silakan masuk.');
            $branches = DB::table('branches')->where('is_active', true)->whereNull('deleted_at')->pluck('id_branch')->all();
            abort_if(! $branches, 422, 'Master Branch aktif belum tersedia.');
            $user = User::create(['name' => trim($input['name']), 'email' => Str::lower($input['email']), 'password' => $input['password']] + app(AccountPlacement::class)->fields($input));
            $access->assign($user, 'SUPERADMIN', $branches);

            return $user->refresh();
        }));
        Auth::login($user);
        $request->session()->regenerate();
        ExpireAuthenticatedSession::startAuthenticatedSession($request);

        return redirect()->route('accounts.index')->with('status', 'Akun administrator siap. Tambahkan akun sesuai lima level approval dan Finance untuk menguji alur.');
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }
}
