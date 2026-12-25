<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\QueryException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

final class TelegramOtpPolicy
{
    private const DEFAULT_MESSAGE = [
        'title' => '🔐 Verifikasi Login IT’S Area 3',
        'intro' => 'Gunakan kode OTP berikut untuk melanjutkan proses login.',
        'version' => null,
    ];

    public static function current(?Request $request = null): array
    {
        if ($request?->attributes->has(self::class)) {
            return $request->attributes->get(self::class);
        }

        try {
            $settings = DB::table('telegram_settings')->useWritePdo()->where('id_telegram_setting', 1)->first(['telegram_settings.otp_policy']);
            $policy = self::effective(self::stored($settings));
        } catch (QueryException $exception) {
            $missingSchema = in_array((string) $exception->getCode(), ['42S02', '42S22'], true)
                || in_array($exception->getPrevious()?->getMessage(), [
                    'SQLSTATE[HY000]: General error: 1 no such table: telegram_settings',
                    'SQLSTATE[HY000]: General error: 1 no such column: telegram_settings.otp_policy',
                ], true);
            if (! $missingSchema) {
                throw $exception;
            }

            $policy = self::effective(null);
        }

        $request?->attributes->set(self::class, $policy);

        return $policy;
    }

    private static function stored(?object $settings): ?array
    {
        if (! $settings || ! property_exists($settings, 'otp_policy')) {
            return null;
        }

        return $settings->otp_policy === null || config('telegram_otp.force_env')
            ? []
            : json_decode($settings->otp_policy, true, flags: JSON_THROW_ON_ERROR);
    }

    private static function effective(?array $stored): array
    {
        $forceEnv = (bool) config('telegram_otp.force_env');
        $managed = ! $forceEnv && isset($stored['mode']);

        return [
            'mode' => $managed ? $stored['mode'] : config('telegram_otp.mode'),
            'pilot_user_ids' => $managed ? $stored['pilot_user_ids'] : array_values(array_map('intval', config('telegram_otp.pilot_user_ids'))),
            'version' => $managed ? $stored['version'] : null,
            'editable' => $stored !== null && ! $forceEnv,
            'source' => $managed ? 'settings' : 'server',
            'message' => ($stored['message'] ?? []) + self::DEFAULT_MESSAGE,
        ];
    }

    public static function activeAccounts(): Builder
    {
        return DB::table('users as u')->leftJoin('user_telegram_accounts as t', 't.user_id', '=', 'u.id_user')
            ->where('u.active', true);
    }

    public static function readiness(): array
    {
        $counts = self::activeAccounts()
            ->selectRaw('COUNT(*) AS active, COUNT(CASE WHEN t.confirmed_at IS NOT NULL AND t.blocked = 0 THEN 1 END) AS linked')
            ->first();

        return ['active' => (int) $counts->active, 'linked' => (int) $counts->linked];
    }

    public static function botConfigured(): bool
    {
        return filled(config('telegram.token')) && preg_match('/^[a-zA-Z0-9_]{5,32}$/D', (string) config('telegram.username')) === 1
            && strlen((string) config('telegram.webhook_secret')) >= 32;
    }

    public function save(Request $request, array $input, TelegramAccounts $accounts, bool $editMessage = false): void
    {
        $user = $request->user();
        $key = 'area3-telegram-otp-policy:'.$user->getKey();
        abort_if(RateLimiter::tooManyAttempts($key, 5), 429, 'Terlalu banyak percobaan kata sandi. Tunggu satu menit.');
        $passwordHash = $user->getAuthPassword();
        if (! Hash::check($input['current_password'], $passwordHash)) {
            RateLimiter::hit($key, 60);
            throw ValidationException::withMessages(['current_password' => 'Kata sandi saat ini tidak sesuai.']);
        }

        $persist = fn () => DB::transaction(function () use ($request, $input, $accounts, $user, $passwordHash, $editMessage) {
            $actor = User::whereKey($user->getKey())->lockForUpdate()->firstOrFail();
            $accounts->actor((int) $actor->getKey(), true);
            abort_unless(hash_equals($passwordHash, $actor->getAuthPassword()), 409, 'Kata sandi berubah. Masuk kembali sebelum menyimpan.');
            $row = DB::table('telegram_settings')->where('id_telegram_setting', 1)->lockForUpdate()->first();
            $stored = self::stored($row);
            $current = self::effective($stored);
            abort_unless($current['editable'], 422, 'Pengaturan OTP masih mengikuti konfigurasi server atau migrasi belum diterapkan.');
            $version = $editMessage ? $current['message']['version'] : $current['version'];
            abort_unless($version === ($input['otp_version'] ?? null), 409, 'Pengaturan OTP berubah. Muat ulang sebelum menyimpan.');
            if ($current['mode'] !== 'off') {
                abort_unless(app(TelegramLoginVerification::class)->sessionVerified($request, $actor), 422, 'Gunakan akun Superadmin yang sudah masuk dengan OTP untuk mengubah pengaturan ini.');
            }

            if ($editMessage) {
                $stored['message'] = ['title' => $input['title'], 'intro' => $input['intro'], 'version' => (string) Str::uuid()];
                DB::table('telegram_settings')->where('id_telegram_setting', 1)->update(['otp_policy' => json_encode($stored, JSON_THROW_ON_ERROR)]);
                $accounts->log((int) $actor->getKey(), 'otp_message', 'success', 'Teks pesan OTP diperbarui oleh Superadmin.');

                return;
            }

            $mode = $input['mode'];
            $pilot = $mode === 'pilot' ? array_values(array_map('intval', $input['pilot_user_ids'])) : [];
            if ($mode !== 'off') {
                abort_unless(self::botConfigured(), 422, 'Lengkapi konfigurasi bot dan webhook sebelum mengaktifkan OTP.');
                abort_unless(app(TelegramLoginVerification::class)->linked($actor), 422, 'Tautkan Telegram akun Superadmin Anda terlebih dahulu.');
            }
            if ($mode === 'pilot') {
                abort_unless(in_array((int) $actor->getKey(), $pilot, true), 422, 'Sertakan akun Superadmin Anda dalam daftar pilot.');
                $linked = self::activeAccounts()->whereIn('u.id_user', $pilot)->whereNotNull('t.confirmed_at')->where('t.blocked', false)->count();
                abort_unless($linked === count($pilot), 422, 'Semua akun pilot harus aktif dan sudah terhubung ke Telegram.');
            }
            if ($mode === 'required') {
                $readiness = self::readiness();
                abort_unless($readiness['active'] > 0 && $readiness['active'] === $readiness['linked'], 422, 'Masih ada akun aktif yang belum terhubung ke Telegram.');
            }

            $policy = array_replace($stored, ['mode' => $mode, 'pilot_user_ids' => $pilot, 'version' => (string) Str::uuid()]);
            DB::table('telegram_settings')->where('id_telegram_setting', 1)->update(['otp_policy' => json_encode($policy, JSON_THROW_ON_ERROR)]);
            $accounts->log((int) $actor->getKey(), 'otp_policy', 'success', "Mode OTP: {$current['mode']} → $mode. Akun pilot: ".count($pilot).'.');
        });
        if (! $editMessage && $input['mode'] === 'required') {
            Cache::lock('area3-account-provisioning', 15)->block(5, $persist);
        } else {
            $persist();
        }

        RateLimiter::clear($key);
    }
}
