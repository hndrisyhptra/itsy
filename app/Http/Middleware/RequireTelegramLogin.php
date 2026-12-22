<?php

namespace App\Http\Middleware;

use App\Services\TelegramLoginVerification;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

final class RequireTelegramLogin
{
    public function handle(Request $request, Closure $next)
    {
        $user = $request->user();
        if (TelegramLoginVerification::required($user) && ! app(TelegramLoginVerification::class)->sessionVerified($request, $user)) {
            // A stale session must not revoke another browser's pending OTP.
            Auth::logoutCurrentDevice();
            $request->session()->invalidate();
            $request->session()->regenerateToken();

            return $request->expectsJson() || $request->is('api/*')
                ? response()->json(['message' => 'Silakan masuk kembali dengan verifikasi Telegram.'], 401)
                : redirect()->route('login')->with('status', 'Silakan masuk kembali dengan verifikasi Telegram.');
        }

        return $next($request);
    }
}
