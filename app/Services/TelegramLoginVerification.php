<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

final class TelegramLoginVerification
{
    public const PENDING = 'telegram_login_pending';

    public const VERIFIED = 'telegram_login_verified';

    public const CODE_VALID_MINUTES = 3;

    public const CODE_SAFETY_NOTICE = 'Jangan bagikan kode OTP kepada siapa pun, termasuk administrator.';

    public static function required(User $user): bool
    {
        if ($user->registration_otp_required) {
            return true;
        }

        $policy = TelegramOtpPolicy::current(request());

        return match ($policy['mode']) {
            'off' => false,
            'pilot' => in_array((int) $user->getKey(), $policy['pilot_user_ids'], true),
            default => true,
        };
    }

    public function begin(Request $request, User $user, bool $remember = false): array
    {
        $request->session()->regenerate(true);
        $pending = [
            'user' => $user->getKey(),
            'password' => $this->passwordProof($user),
            'nonce' => bin2hex(random_bytes(32)),
            'expires' => now()->addMinutes(10)->timestamp,
            'remember' => $remember,
        ];
        $request->session()->put(self::PENDING, $pending);

        return $pending;
    }

    private function passwordProof(User $user): string
    {
        return hash_hmac('sha256', 'telegram-login-password:'.$user->getAuthPassword(), (string) config('app.key'));
    }

    public function pending(Request $request): array
    {
        $pending = $request->session()->get(self::PENDING);
        $user = isset($pending['user']) && $pending['expires'] > now()->timestamp ? User::find($pending['user']) : null;
        if (! $user || ! $this->validPending($user, $pending) || ! app(AccountAccess::class)->context($user)) {
            $request->session()->forget(self::PENDING);
            throw ValidationException::withMessages(['username' => 'Sesi verifikasi berakhir. Silakan masuk kembali.'])->redirectTo(route('login'));
        }

        return [$user, $pending];
    }

    private function validPending(User $user, array $pending): bool
    {
        return $user->active && self::required($user) && $pending['expires'] > now()->timestamp
            && hash_equals($pending['password'], $this->passwordProof($user));
    }

    public function linked(User $user): ?object
    {
        return $this->confirmedLink($user)->first();
    }

    private function confirmedLink(User $user)
    {
        return DB::table('user_telegram_accounts')->where('user_id', $user->getKey())
            ->whereNotNull('confirmed_at')->where('blocked', false);
    }

    private function challenges(User $user)
    {
        return DB::table('telegram_login_challenges')->where('user_id', $user->getKey());
    }

    private function lockPending(User $user, array $pending): User
    {
        $locked = User::whereKey($user->getKey())->lockForUpdate()->firstOrFail();
        abort_unless($this->validPending($locked, $pending), 403, 'Sesi verifikasi berakhir. Silakan masuk kembali.');

        return $locked;
    }

    private function mac(string $id, string $code): string
    {
        return hash_hmac('sha256', "telegram-login-otp:$id:$code", (string) config('app.key'));
    }

    public function resendAt(User $user): int
    {
        $row = $this->challenges($user)->first(['send_after', 'window_started_at', 'sends', 'attempts']);
        if (! $row) {
            return 0;
        }

        $next = Carbon::parse($row->send_after)->timestamp;

        return $row->sends >= 3 || $row->attempts >= 5
            ? max($next, Carbon::parse($row->window_started_at)->addMinutes(15)->timestamp)
            : $next;
    }

    public function deliver(User $user, array $pending, bool $automatic = false): ?string
    {
        if ($automatic && ! $this->linked($user)) {
            return null;
        }

        try {
            return $this->send($user, $pending);
        } catch (HttpExceptionInterface $error) {
            if (! in_array($error->getStatusCode(), [403, 422, 429, 503], true)) {
                throw $error;
            }
            if ($automatic) {
                return $error->getMessage();
            }

            throw ValidationException::withMessages(['otp_code' => $error->getMessage()])->redirectTo(route('login.telegram'));
        }
    }

    public function send(User $user, array $pending): string
    {
        abort_unless(config('telegram.token'), 503, 'Pengiriman kode sedang tidak tersedia. Hubungi administrator.');
        $id = (string) Str::uuid();
        [$chat, $code] = DB::transaction(function () use ($user, $pending, $id) {
            $this->lockPending($user, $pending);
            $binding = $this->linked($user);
            abort_unless($binding, 422, 'Telegram belum tersedia untuk akun ini. Hubungi administrator.');
            $previous = $this->challenges($user)->first();
            $now = now();
            $withinWindow = $previous && Carbon::parse($previous->window_started_at)->addMinutes(15)->isAfter($now);
            $sends = $withinWindow ? (int) $previous->sends : 0;
            $attempts = $withinWindow ? (int) $previous->attempts : 0;
            abort_if($sends >= 3 || $attempts >= 5, 429, 'Batas verifikasi tercapai. Coba lagi setelah 15 menit.');
            abort_if($previous && Carbon::parse($previous->send_after)->isAfter($now), 429, 'Tunggu sebelum meminta kode baru.');
            do {
                $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            } while ($previous?->code_mac && hash_equals($previous->code_mac, $this->mac($previous->challenge_id, $code)));
            DB::table('telegram_login_challenges')->updateOrInsert(['user_id' => $user->getKey()], [
                'challenge_id' => $id, 'session_nonce' => $pending['nonce'], 'binding_version' => $binding->binding_version,
                'code_mac' => $this->mac($id, $code), 'expires_at' => $now->copy()->addMinutes(self::CODE_VALID_MINUTES), 'used_at' => null,
                'window_started_at' => $withinWindow ? $previous->window_started_at : $now,
                'send_after' => $now->copy()->addMinute(), 'sends' => $sends + 1, 'attempts' => $attempts,
            ]);

            return [Crypt::decryptString($binding->chat_cipher), $code];
        });

        $displayCode = implode(' ', str_split($code));
        $validMinutes = self::CODE_VALID_MINUTES;
        $message = TelegramOtpPolicy::current(request())['message'];
        $title = e($message['title']);
        $intro = e($message['intro']);
        $notice = self::CODE_SAFETY_NOTICE;
        $result = app(TelegramApi::class)->call('sendMessage', [
            'chat_id' => $chat, 'protect_content' => true,
            'parse_mode' => 'HTML',
            'text' => <<<HTML
                <b>$title</b>

                $intro

                <code>$displayCode</code>

                Kode berlaku selama $validMinutes menit.

                $notice
                HTML,
            'reply_markup' => ['inline_keyboard' => [[['text' => 'Salin Kode OTP', 'copy_text' => ['text' => $code]]]]],
        ]);
        if (! $result['ok']) {
            // A transport timeout may mean Telegram already received the message.
            if ($result['code'] !== 0) {
                $this->challenges($user)->where('challenge_id', $id)->update(['code_mac' => null]);
            }
            if ($result['retry_after']) {
                $this->challenges($user)->where('challenge_id', $id)
                    ->where('send_after', '<', now()->addSeconds($result['retry_after']))
                    ->update(['send_after' => now()->addSeconds($result['retry_after'])]);
            }
            Log::notice('Area3 Telegram OTP delivery unavailable', ['user_id' => $user->getKey(), 'status' => $result['code']]);

            return $result['code'] === 0
                ? 'Pengiriman belum dikonfirmasi. Jika kode masuk di Telegram, gunakan kode tersebut.'
                : 'Kode belum dapat dikirim. Periksa chat bot dan coba lagi setelah jeda.';
        }
        Log::info('Area3 Telegram OTP sent', ['user_id' => $user->getKey()]);

        return 'Kode dikirim ke chat pribadi Telegram Anda.';
    }

    public function verify(User $user, array $pending, string $code): ?string
    {
        return DB::transaction(function () use ($user, $pending, $code) {
            $locked = $this->lockPending($user, $pending);
            $row = $this->challenges($user)->first();
            $binding = $this->linked($user);
            if (! $row || ! $binding || $row->used_at || ! $row->code_mac || $row->attempts >= 5
                || $row->binding_version !== $binding->binding_version || ! hash_equals($row->session_nonce, $pending['nonce'])
                || ! Carbon::parse($row->expires_at)->isFuture() || ! app(AccountAccess::class)->context($locked)) {
                return null;
            }
            if (! hash_equals($row->code_mac, $this->mac($row->challenge_id, $code))) {
                $this->challenges($user)->increment('attempts');

                return null;
            }
            $this->challenges($user)->update(['used_at' => now(), 'code_mac' => null]);

            return $binding->binding_version;
        });
    }

    public function sessionVerified(Request $request, User $user): bool
    {
        $marker = $request->session()->get(self::VERIFIED);
        if (! $marker || $marker['user'] !== $user->getKey() || ! hash_equals($marker['password'], $this->passwordProof($user))) {
            return false;
        }

        return $this->confirmedLink($user)->value('binding_version') === $marker['binding'];
    }

    public function markVerified(Request $request, User $user, string $binding): void
    {
        $request->session()->put(self::VERIFIED, [
            'user' => $user->getKey(), 'binding' => $binding, 'password' => $this->passwordProof($user),
        ]);
    }

    public function provision(User $user, bool $reset, string $reason): array
    {
        return DB::transaction(function () use ($user, $reset, $reason) {
            $locked = User::whereKey($user->getKey())->lockForUpdate()->firstOrFail();
            abort_unless(app(AccountAccess::class)->context($locked), 422, 'Akun tidak aktif atau belum memiliki penugasan.');
            $links = DB::table('user_telegram_accounts')->where('user_id', $user->getKey());
            abort_if($links->whereNotNull('confirmed_at')->exists() && ! $reset, 409, 'Akun sudah terhubung. Gunakan --reset setelah verifikasi identitas.');
            DB::table('user_telegram_accounts')->where('user_id', $user->getKey())->delete();
            $this->challenges($user)->delete();
            $link = app(TelegramAccounts::class)->link((int) $user->getKey());
            $claim = bin2hex(random_bytes(16));
            DB::table('telegram_login_enrollments')->updateOrInsert(['user_id' => $user->getKey()], [
                'claim_hash' => hash('sha256', $claim), 'expires_at' => now()->addMinutes(10),
            ]);
            app(TelegramAccounts::class)->log((int) $user->getKey(), 'otp_enrollment', $reset ? 'reset' : 'created', $reason);

            return ['url' => $link['url'], 'claim' => $claim];
        });
    }

    public function confirmEnrollment(User $user, array $pending, string $claim): void
    {
        DB::transaction(function () use ($user, $pending, $claim) {
            $this->lockPending($user, $pending);
            $grant = DB::table('telegram_login_enrollments')->where('user_id', $user->getKey());
            $enrollment = $grant->first();
            $binding = DB::table('user_telegram_accounts')->where('user_id', $user->getKey())->whereNull('confirmed_at')->first();
            if (! $enrollment || ! $binding || ! Carbon::parse($enrollment->expires_at)->isFuture() || ! hash_equals($enrollment->claim_hash, hash('sha256', $claim))) {
                throw ValidationException::withMessages(['enrollment_code' => 'Kode pendaftaran atau pengaitan belum valid. Hubungi administrator.']);
            }
            app(TelegramAccounts::class)->change((int) $user->getKey(), 'confirm', $binding->binding_version);
            $grant->delete();
        });
    }
}
