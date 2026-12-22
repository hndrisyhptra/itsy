<?php

namespace App\Http\Controllers;

use App\Services\TelegramLoginVerification;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

final class TelegramLoginController extends Controller
{
    public function show(Request $request, TelegramLoginVerification $verification)
    {
        [$user] = $verification->pending($request);

        return view('auth.telegram-verify', [
            'linked' => (bool) $verification->linked($user),
            'enrolling' => DB::table('telegram_login_enrollments')->where('user_id', $user->getKey())->where('expires_at', '>', now())->exists(),
        ]);
    }

    public function send(Request $request, TelegramLoginVerification $verification)
    {
        [$user, $pending] = $verification->pending($request);
        try {
            $status = $verification->send($user, $pending);
        } catch (HttpExceptionInterface $error) {
            if (! in_array($error->getStatusCode(), [422, 429, 503], true)) {
                throw $error;
            }
            throw ValidationException::withMessages(['otp_code' => $error->getMessage()])->redirectTo(route('login.telegram'));
        }

        return redirect()->route('login.telegram')->with('status', $status);
    }

    public function verify(Request $request, TelegramLoginVerification $verification)
    {
        [$user, $pending] = $verification->pending($request);
        $input = $request->validate(['otp_code' => ['required', 'string', 'regex:/^[0-9]{6}$/D']]);
        $binding = $verification->verify($user, $pending, $input['otp_code']);
        if (! $binding) {
            Log::notice('Area3 Telegram OTP rejected', ['user_id' => $user->getKey()]);
            throw ValidationException::withMessages(['otp_code' => 'Kode salah, kedaluwarsa, atau batas percobaan tercapai.'])->redirectTo(route('login.telegram'));
        }
        Auth::login($user);
        $request->session()->forget(TelegramLoginVerification::PENDING);
        $request->session()->regenerate(true);
        $verification->markVerified($request, $user, $binding);
        Log::info('Area3 Telegram OTP verified', ['user_id' => $user->getKey()]);

        return redirect()->intended(route('prototype.dashboard'));
    }

    public function enroll(Request $request, TelegramLoginVerification $verification)
    {
        [$user, $pending] = $verification->pending($request);
        $input = $request->validate(['enrollment_code' => ['required', 'string', 'regex:/^[a-f0-9]{32}$/D']]);
        $verification->confirmEnrollment($user, $pending, $input['enrollment_code']);

        return redirect()->route('login.telegram')->with('status', 'Telegram terhubung. Minta kode login untuk melanjutkan.');
    }
}
