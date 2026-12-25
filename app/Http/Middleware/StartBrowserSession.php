<?php

namespace App\Http\Middleware;

use DateTimeInterface;
use Illuminate\Session\Middleware\StartSession;

final class StartBrowserSession extends StartSession
{
    protected function getCookieExpirationDate(): DateTimeInterface|int
    {
        $session = $this->manager->driver();

        // Keep the same deadline even when Laravel reissues the session cookie.
        return $session->has(ExpireAuthenticatedSession::EXPIRES_AT)
            ? ($session->get(ExpireAuthenticatedSession::REMEMBER) ? $session->get(ExpireAuthenticatedSession::EXPIRES_AT) : 0)
            : parent::getCookieExpirationDate();
    }
}
