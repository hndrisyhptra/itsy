<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cookie;
use Symfony\Component\HttpFoundation\Response;

final class ExpireAuthenticatedSession
{
    public const EXPIRES_AT = 'its.auth_expires_at';

    public const REMEMBER = 'its.auth_remember';

    private const NOTICE = 'Masa berlaku sesi telah berakhir. Silakan masuk kembali.';

    public static function startAuthenticatedSession(Request $request, bool $remember = false): void
    {
        $request->session()->put([
            self::EXPIRES_AT => now()->addHours($remember ? 24 : 8)->timestamp,
            self::REMEMBER => $remember,
        ]);
    }

    public static function remainingSeconds(Request $request): int
    {
        $deadline = $request->session()->get(self::EXPIRES_AT);

        return is_int($deadline) ? max(0, $deadline - now()->timestamp) : 0;
    }

    public function handle(Request $request, Closure $next): Response
    {
        $guard = Auth::guard('web');
        $recaller = $guard->getRecallerName();
        if ($request->cookies->has($recaller)) {
            $request->cookies->remove($recaller);
            Cookie::expire($recaller);
        }

        $session = $request->session();
        if (! $session->has($guard->getName())) {
            return $next($request);
        }

        if (self::remainingSeconds($request) === 0) {
            $guard->forgetUser();
            $session->invalidate();
            $session->regenerateToken();
            $session->flash('status', self::NOTICE);

            if ($request->expectsJson() || $request->is('api/*')) {
                return response()->json(['message' => self::NOTICE], 401)->header('Cache-Control', 'private, no-store');
            }
            if ($request->isMethod('GET') && $request->routeIs('login')) {
                return $next($request);
            }

            return $request->isMethod('GET')
                ? redirect()->guest(route('login'))
                : redirect()->route('login');
        }

        $response = $next($request);
        if ($request->is('api/account/session') && $response->isSuccessful()) {
            $response->headers->set('X-ITS-Session-Remaining', (string) self::remainingSeconds($request));
        }

        return $response;
    }
}
