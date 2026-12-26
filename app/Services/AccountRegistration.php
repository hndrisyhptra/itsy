<?php

namespace App\Services;

use App\Jobs\SendRegistrationNotification;
use App\Models\User;
use Illuminate\Contracts\Encryption\DecryptException;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use JsonException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

final class AccountRegistration
{
    public const SESSION = 'registration';

    public static function enabled(): bool
    {
        return (bool) config('account_registration.enabled');
    }

    public static function ready(): bool
    {
        return self::enabled() && Schema::hasTable('account_registrations');
    }

    public static function telegramReady(): bool
    {
        return TelegramOtpPolicy::botConfigured() && self::enabled() && Schema::hasColumn('account_registrations', 'telegram_link_expires_at');
    }

    public function roles(): array
    {
        return array_diff_key(AccountAccess::ROLES, ['SUPERADMIN' => true]);
    }

    public function scopesForRole(string $role): array
    {
        return match ($role) {
            'MGR_SS', 'GM_OPS' => ['REGION'],
            'OFFICER_SS1' => ['BRANCH', 'REGION'],
            default => ['BRANCH'],
        };
    }

    public function start(array $input): array
    {
        $access = array_intersect_key($input, array_flip(['role', 'unit', 'scope', 'branch_id', 'region_id']));
        try {
            $placement = $this->placement($access);
        } catch (HttpExceptionInterface $error) {
            if ($error->getStatusCode() !== 422) {
                throw $error;
            }
            throw ValidationException::withMessages(['access' => $error->getMessage()]);
        }

        $id = (string) Str::uuid();
        $applicant = array_intersect_key($input, array_flip(['name', 'email', 'username', 'nik', 'jabatan']));
        $applicant['password'] = Hash::make($input['password']);
        $applicant['requested_access'] = ['input' => $access, 'label' => $placement['label']];

        $row = [
            'id' => $id, 'status' => 'pending', 'applicant' => Crypt::encryptString(json_encode($applicant, JSON_THROW_ON_ERROR)),
            'created_at' => now(), 'expires_at' => now()->addDays(7),
        ];
        if (Schema::hasColumn('account_registrations', 'username_lookup')) {
            $row['username_lookup'] = self::usernameLookup($input['username']);
        }
        DB::table('account_registrations')->insert($row);
        $this->queueSuperadminNotification($id);

        return ['id' => $id];
    }

    private function queueSuperadminNotification(string $id): void
    {
        if (! TelegramOtpPolicy::botConfigured()) {
            return;
        }

        try {
            DB::table('user_telegram_accounts as t')->join('users as u', 'u.id_user', '=', 't.user_id')
                ->where('u.active', true)->where('u.role', 'SUPERADMIN')
                ->whereNotNull('t.confirmed_at')->where('t.blocked', false)
                ->select(['t.user_id', 't.binding_version'])
                ->chunkById(50, function ($recipients) use ($id) {
                    $jobs = $recipients->map(fn ($recipient) => new SendRegistrationNotification(
                        $id, (int) $recipient->user_id, $recipient->binding_version,
                    ))->all();
                    Queue::connection('notifications')->bulk($jobs, '', 'area3-notifications');
                }, 't.user_id', 'user_id');
        } catch (\Exception $error) {
            // The applicant can still check the saved request and administrators can list it with /registrasi.
            Log::warning('Area3 registration notification could not be queued', [
                'registration_id' => $id, 'exception_type' => $error::class,
            ]);
        }
    }

    public static function usernameLookup(string $username): string
    {
        return hash_hmac('sha256', 'registration-username:'.Str::lower($username), (string) config('app.key'));
    }

    public function pendingIdForCredentials(string $username, string $password, ?string $sessionId): ?string
    {
        if (! self::enabled() || strlen($password) > 72 || str_contains($password, "\0")) {
            return null;
        }

        $indexed = Schema::hasColumn('account_registrations', 'username_lookup');
        if (! $indexed && (! $sessionId || ! self::ready())) {
            return null;
        }

        $open = DB::table('account_registrations')->useWritePdo()->whereIn('status', ['pending', 'linking'])
            ->where('expires_at', '>', now())->whereNotNull('applicant');
        if ($sessionId) {
            $row = (clone $open)->where('id', $sessionId)->first(['id', 'applicant']);
            if ($row && $this->matchesCredentials($row, $username, $password)) {
                return $row->id;
            }
        }

        if ($indexed) {
            // Bound decryption and password verification even when a username has multiple submissions.
            $rows = $open->where('username_lookup', self::usernameLookup($username))
                ->when($sessionId, fn ($query) => $query->where('id', '<>', $sessionId))
                ->orderByDesc('expires_at')->orderByDesc('id')->limit(3)->get(['id', 'applicant']);
            foreach ($rows as $row) {
                if ($this->matchesCredentials($row, $username, $password)) {
                    return $row->id;
                }
            }
        }

        return null;
    }

    private function matchesCredentials(object $row, string $username, string $password): bool
    {
        try {
            $applicant = $this->applicant($row);
        } catch (DecryptException|JsonException) {
            return false;
        }

        return $applicant['username'] === $username && Hash::check($password, $applicant['password']);
    }

    public function submission(string $id, array $columns = ['*']): ?object
    {
        return DB::table('account_registrations')->where('id', $id)->first($columns);
    }

    /** One round trip, with independent lookups on the unique identity indexes. */
    public function identityConflicts(array $applicant, bool $includeEmail = false): array
    {
        $columns = $includeEmail ? ['username', 'nik', 'email'] : ['username', 'nik'];
        $query = DB::query()->useWritePdo();
        foreach ($columns as $column) {
            $match = DB::table('users')->where($column, $applicant[$column])->selectRaw('1')->limit(1);
            $query->selectSub($match, $column);
        }

        return array_keys(array_filter((array) $query->first()));
    }

    public function applicant(object $row): array
    {
        return json_decode(Crypt::decryptString($row->applicant), true, flags: JSON_THROW_ON_ERROR);
    }

    public function pruneExpired(): int
    {
        $expired = DB::table('account_registrations')->whereIn('status', ['linking', 'pending'])->where('expires_at', '<=', now());
        $ids = (clone $expired)->orderBy('expires_at')->limit(1000)->pluck('id');

        return $ids->isEmpty() ? 0 : $expired->whereIn('id', $ids)->delete();
    }

    public function telegramVerified(object $row): bool
    {
        return $row->chat_hash !== null && $row->chat_cipher !== null && $row->code_hash === null;
    }

    public function telegramDeadline(object $row): ?Carbon
    {
        $expires = $row->telegram_link_expires_at ?? ($row->status === 'linking' ? $row->expires_at : null);

        return $expires ? Carbon::parse($expires) : null;
    }

    public function restart(string $id): string
    {
        $token = Str::random(48);
        DB::transaction(function () use ($id, $token) {
            $query = DB::table('account_registrations')->where('id', $id);
            $row = $query->lockForUpdate()->first();
            abort_unless($row && in_array($row->status, ['linking', 'pending'], true)
                && Carbon::parse($row->expires_at)->isFuture() && ! $this->telegramVerified($row), 409, 'Pengajuan tidak bisa ditautkan lagi.');
            abort_if($this->telegramDeadline($row)?->gt(now()->addMinutes(9)), 429, 'Tunggu satu menit sebelum membuat tautan baru.');
            $query->update([
                'link_hash' => hash('sha256', $token), 'code_hash' => null, 'chat_hash' => null, 'chat_cipher' => null,
                'telegram_name' => null, 'telegram_username' => null, 'attempts' => 0, 'telegram_link_expires_at' => now()->addMinutes(10),
            ]);
        });

        return $token;
    }

    private function chatHash(string $chat): string
    {
        return hash_hmac('sha256', $chat, (string) config('app.key'));
    }

    private function codeHash(string $id, string $code): string
    {
        return hash_hmac('sha256', 'registration:'.$id.':'.$code, (string) config('app.key'));
    }

    public function confirm(string $id, string $code): bool
    {
        return DB::transaction(function () use ($id, $code) {
            $query = DB::table('account_registrations')->where('id', $id);
            $row = $query->lockForUpdate()->first();
            if (! $row || ! in_array($row->status, ['linking', 'pending'], true) || ! $row->code_hash || $row->attempts >= 5
                || ! Carbon::parse($row->expires_at)->isFuture() || ! $this->telegramDeadline($row)?->isFuture()) {
                return false;
            }
            if (! hash_equals($row->code_hash, $this->codeHash($id, $code))) {
                $query->increment('attempts');

                return false;
            }
            if (DB::table('user_telegram_accounts')->where('chat_hash', $row->chat_hash)->exists()) {
                return false;
            }
            $query->update(['status' => 'pending', 'code_hash' => null, 'telegram_link_expires_at' => null,
                'expires_at' => $row->status === 'linking' ? now()->addDays(7) : $row->expires_at]);

            return true;
        });
    }

    private function telegramLink(string $token, string $chat, array $from): void
    {
        $code = DB::transaction(function () use ($token, $chat, $from) {
            $query = DB::table('account_registrations')->where('link_hash', hash('sha256', $token));
            $row = $query->lockForUpdate()->first();
            if (! $row || ! in_array($row->status, ['linking', 'pending'], true)
                || ! Carbon::parse($row->expires_at)->isFuture() || ! $this->telegramDeadline($row)?->isFuture()) {
                return null;
            }
            $hash = $this->chatHash($chat);
            if (DB::table('user_telegram_accounts')->where('chat_hash', $hash)->exists()) {
                return null;
            }
            $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $query->update([
                'link_hash' => null, 'chat_hash' => $hash, 'chat_cipher' => Crypt::encryptString($chat),
                'telegram_name' => Str::limit(preg_replace('/[\p{C}]/u', '', (string) ($from['first_name'] ?? 'Telegram')), 140, '') ?: 'Telegram',
                'telegram_username' => Str::limit((string) ($from['username'] ?? ''), 90, ''),
                'code_hash' => $this->codeHash($row->id, $code),
            ]);

            return $code;
        });
        if ($code !== null) {
            $this->reply($chat, "Kode pengaitan registrasi IT’S: $code\nMasukkan di halaman pendaftaran yang sedang terbuka. Jangan bagikan kode.");
        }
    }

    private function reply(string $chat, string $text): void
    {
        app(TelegramApi::class)->call('sendMessage', ['chat_id' => $chat, 'text' => $text]);
    }

    public function adminLink(string $chat): ?object
    {
        $link = DB::table('user_telegram_accounts')->where('chat_hash', $this->chatHash($chat))
            ->whereNotNull('confirmed_at')->where('blocked', false)->first(['user_id', 'binding_version']);
        $actor = $link ? User::find($link->user_id) : null;

        return $actor && (app(AccountAccess::class)->context($actor)['code'] ?? null) === 'SUPERADMIN' ? $link : null;
    }

    private function placement(array $input): array
    {
        $role = $input['role'] ?? '';
        $scope = $input['scope'] ?? '';
        $unitCode = $input['unit'] ?? '';
        abort_unless(isset($this->roles()[$role]) && WorkUnitAccess::units($role, $unitCode), 422, 'Peran dan unit kerja tidak sesuai.');
        abort_unless(in_array($scope, $this->scopesForRole($role), true), 422, 'Cakupan penugasan tidak sesuai dengan peran.');
        $unit = DB::table('work_units')->where('code', $unitCode)->first(['id_work_unit', 'name']);
        abort_unless($unit, 422, 'Unit kerja tidak tersedia.');

        $region = DB::table('regions')->where('is_active', true)->whereNull('deleted_at');
        $branches = DB::table('branches')->where('is_active', true)->whereNull('deleted_at');
        $branch = $scope === 'BRANCH' ? (clone $branches)->where('id_branch', $input['branch_id'] ?? 0)->first(['id_branch', 'region_id', 'name']) : null;
        $region = $region->where('id_region', $scope === 'REGION' ? ($input['region_id'] ?? 0) : ($branch->region_id ?? 0))->first(['id_region', 'name']);
        $ids = $scope === 'REGION' && $region ? $branches->where('region_id', $region->id_region)->pluck('id_branch')->all() : ($branch ? [$branch->id_branch] : []);
        abort_unless($region && $ids, 422, 'Pilih Branch atau Region aktif dengan penugasan yang valid.');

        return [
            'role' => $role, 'access_scope' => $scope, 'branches' => $ids,
            'id_regions' => $region->id_region, 'id_branch' => $branch?->id_branch,
            'work_unit_id' => $unit->id_work_unit,
            'label' => $this->roles()[$role].' / '.$unit->name.' / '.($branch ? 'Branch '.$branch->name : 'Region '.$region->name),
        ];
    }

    public function decide(string $id, int $actorId, bool $approve, array $input, string $channel = 'web', ?string $telegramChat = null): void
    {
        try {
            Cache::lock('area3-account-provisioning', 15)->block(5, fn () => $this->applyDecision($id, $actorId, $approve, $input, $channel, $telegramChat));
        } catch (UniqueConstraintViolationException) {
            abort(409, 'Identitas atau akun Telegram sudah digunakan.');
        }
    }

    private function applyDecision(string $id, int $actorId, bool $approve, array $input, string $channel, ?string $telegramChat): void
    {
        DB::transaction(function () use ($id, $actorId, $approve, $input, $channel, $telegramChat) {
            $actor = User::whereKey($actorId)->lockForUpdate()->firstOrFail();
            abort_unless((app(AccountAccess::class)->context($actor)['code'] ?? null) === 'SUPERADMIN', 403);
            $query = DB::table('account_registrations')->where('id', $id);
            $row = $query->lockForUpdate()->first();
            abort_unless($row && $row->status === 'pending' && Carbon::parse($row->expires_at)->isFuture(), 409, 'Pengajuan sudah diproses atau kedaluwarsa.');

            if ($channel === 'telegram') {
                $grant = json_decode($row->approval_request ?? '[]', true, flags: JSON_THROW_ON_ERROR);
                $binding = DB::table('user_telegram_accounts')->where('user_id', $actorId)->where('chat_hash', $this->chatHash($telegramChat))
                    ->whereNotNull('confirmed_at')->where('blocked', false)->value('binding_version');
                abort_unless($row->approval_hash && hash_equals($row->approval_hash, hash('sha256', $input['token'] ?? ''))
                    && Carbon::parse($row->approval_expires_at)->isFuture() && ($grant['actor'] ?? null) === $actorId
                    && $binding && $binding === ($grant['binding'] ?? null), 403, 'Konfirmasi bot tidak berlaku.');
                $input = $grant['input'];
            }

            $userId = null;
            if ($approve) {
                $linked = $this->telegramVerified($row);
                $policy = $linked ? null : TelegramOtpPolicy::current();
                abort_if($policy && ! in_array($policy['mode'], ['off', 'pilot'], true), 422,
                    'OTP wajib. Pemohon perlu menautkan Telegram melalui halaman pendaftaran sebelum akunnya dapat disetujui.');
                $access = app(AccountAccess::class);
                $applicant = $this->applicant($row);
                $placement = $this->placement($applicant['requested_access']['input'] ?? $input);
                abort_if($this->identityConflicts($applicant, includeEmail: true)
                    || ($linked && DB::table('user_telegram_accounts')->where('chat_hash', $row->chat_hash)->exists()), 409, 'Identitas atau akun Telegram sudah digunakan.');
                $user = new User;
                $user->fill(array_diff_key($applicant, ['password' => true, 'requested_access' => true]) + array_intersect_key($placement, array_flip(['id_regions', 'id_branch'])));
                $user->setRawAttributes($user->getAttributes() + ['password' => $applicant['password']]);
                $user->access_scope = $placement['access_scope'];
                $user->work_unit_id = $placement['work_unit_id'];
                $user->active = true;
                $user->save();
                $userId = $user->getKey();
                abort_if($policy && $policy['mode'] === 'pilot' && in_array((int) $userId, $policy['pilot_user_ids'], true),
                    422, 'OTP wajib untuk akun pilot ini. Pemohon perlu menautkan Telegram terlebih dahulu.');
                $access->assign($user, $placement['role'], $placement['branches']);
                abort_unless($access->context($user), 422, 'Penugasan akun belum valid.');
                if ($linked) {
                    DB::table('user_telegram_accounts')->insert([
                        'id_user_telegram' => (string) Str::uuid(), 'user_id' => $userId,
                        'chat_hash' => $row->chat_hash, 'chat_cipher' => $row->chat_cipher,
                        'telegram_name' => $row->telegram_name, 'telegram_username' => $row->telegram_username,
                        'binding_version' => (string) Str::uuid(), 'confirmed_at' => now(), 'blocked' => false,
                        'created_at' => now(), 'updated_at' => now(),
                    ]);
                }
            }

            $decision = [
                'status' => $approve ? 'approved' : 'rejected', 'decided_by' => $actorId, 'approved_user_id' => $userId,
                'decision_channel' => $channel, 'decided_at' => now(), 'applicant' => null, 'chat_hash' => null, 'chat_cipher' => null,
                'telegram_name' => null, 'telegram_username' => null, 'link_hash' => null, 'code_hash' => null, 'approval_request' => null, 'approval_hash' => null, 'approval_expires_at' => null,
            ];
            if (property_exists($row, 'username_lookup')) {
                $decision['username_lookup'] = null;
            }
            $query->update($decision);
        }, 3);
    }

    public function webhook(array $data): bool
    {
        if (isset($data['callback_query']) && is_array($data['callback_query'])) {
            return app(TelegramRegistrationMenu::class)->callback($data['callback_query']);
        }
        $message = $data['message'] ?? [];
        $text = $message['text'] ?? '';
        if (! is_string($text) || ! preg_match('/^\/(?:start reg_|registrasi(?:\s|$)|setujui_reg(?:\s|$)|konfirmasi_reg(?:\s|$))/', $text)) {
            return false;
        }
        $chat = (string) ($message['chat']['id'] ?? '');
        $from = $message['from'] ?? [];
        if (($message['chat']['type'] ?? '') !== 'private' || ($from['is_bot'] ?? true) || ! preg_match('/^[1-9][0-9]{0,18}$/D', $chat)
            || (string) ($from['id'] ?? '') !== $chat || ! self::ready() || ! TelegramOtpPolicy::botConfigured()) {
            return true;
        }
        if (preg_match('/^\/start reg_([A-Za-z0-9]{48})$/D', $text, $match)) {
            if (self::telegramReady()) {
                $this->telegramLink($match[1], $chat, $from);
            }

            return true;
        }

        $admin = $this->adminLink($chat);
        if (! $admin) {
            return true;
        }
        try {
            $this->adminCommand($chat, $admin, $text);
        } catch (HttpExceptionInterface $error) {
            $this->reply($chat, $error->getStatusCode() < 500 && $error->getMessage() ? $error->getMessage() : 'Pengajuan belum dapat diproses.');
        }

        return true;
    }

    public function pendingQuery(): Builder
    {
        return DB::table('account_registrations')->where('status', 'pending')->where('expires_at', '>', now());
    }

    public function prepareTelegramApproval(string $id, object $admin, array $input = []): array
    {
        $token = Str::random(40);

        return DB::transaction(function () use ($id, $admin, $input, $token) {
            $query = $this->pendingQuery()->where('id', $id);
            $row = $query->lockForUpdate()->first(['id', 'applicant']);
            abort_unless($row, 409, 'Pengajuan sudah diproses atau kedaluwarsa.');
            $applicant = $this->applicant($row);
            $label = $applicant['requested_access']['label'] ?? $this->placement($input)['label'];
            $query->update([
                'approval_hash' => hash('sha256', $token), 'approval_expires_at' => now()->addMinutes(5),
                'approval_request' => json_encode(['actor' => (int) $admin->user_id, 'binding' => $admin->binding_version,
                    'input' => isset($applicant['requested_access']) ? [] : $input], JSON_THROW_ON_ERROR),
            ]);

            return ['token' => $token, 'summary' => "Tinjau pengajuan {$applicant['name']}\nPenugasan: $label"];
        });
    }

    private function adminCommand(string $chat, object $admin, string $text): void
    {
        if (in_array($text, ['/registrasi', '/setujui_reg'], true)) {
            app(TelegramRegistrationMenu::class)->open($chat, $admin);

            return;
        }
        if (preg_match('/^\/setujui_reg ([a-f0-9-]{36})$/D', $text, $match) && Str::isUuid($match[1])) {
            app(TelegramRegistrationMenu::class)->open($chat, $admin, $match[1]);

            return;
        }
        if (preg_match('/^\/setujui_reg ([a-f0-9-]{36}) ([A-Z0-9_]+) (BRANCH|REGION) ([1-9][0-9]{0,8}) (KONSTRUKSI|OPERATION)$/D', $text, $match) && Str::isUuid($match[1])) {
            $input = ['role' => $match[2], 'scope' => $match[3], strtolower($match[3]).'_id' => (int) $match[4], 'unit' => $match[5]];
            $approval = $this->prepareTelegramApproval($match[1], $admin, $input);
            $command = '/konfirmasi_reg '.$approval['token'];
            $this->reply($chat, $approval['summary']."\n\nJika sudah diperiksa, kirim dalam 5 menit:\n$command");

            return;
        }
        if (preg_match('/^\/konfirmasi_reg ([A-Za-z0-9]{40})$/D', $text, $match)) {
            $id = $this->pendingQuery()->where('approval_hash', hash('sha256', $match[1]))->value('id');
            abort_unless($id, 409, 'Konfirmasi bot tidak berlaku.');
            $this->decide($id, (int) $admin->user_id, true, ['token' => $match[1]], 'telegram', $chat);
            $this->reply($chat, 'Pengajuan disetujui. Akun aktif.');

            return;
        }

        $this->reply($chat, 'Kirim /setujui_reg untuk meninjau pengajuan akun.');
    }
}
