<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

final class TelegramRegistrationMenu
{
    private const PAGE_SIZE = 7;

    public function __construct(private readonly AccountRegistration $registration, private readonly TelegramApi $telegram) {}

    public function open(string $chat, object $admin, ?string $id = null): void
    {
        $frame = $this->begin($this->key($admin), $id, $admin);
        $this->telegram->call('sendMessage', ['chat_id' => $chat] + $frame);
    }

    public function callback(array $callback): bool
    {
        $data = $callback['data'] ?? null;
        if (! is_string($data) || ! preg_match('/\A(?:reg_open:([a-f0-9-]{36})|reg_step:([A-Za-z0-9]{24}):([0-9]{1,2}))\z/', $data, $matches)) {
            return false;
        }

        $message = $callback['message'] ?? [];
        $chat = (string) ($message['chat']['id'] ?? '');
        $from = $callback['from'] ?? [];
        $callbackId = $callback['id'] ?? '';
        if (($message['chat']['type'] ?? '') !== 'private' || ($from['is_bot'] ?? true)
            || ! preg_match('/^[1-9][0-9]{0,18}$/D', $chat) || (string) ($from['id'] ?? '') !== $chat
            || ! is_int($message['message_id'] ?? null) || $message['message_id'] < 1
            || ! is_string($callbackId) || $callbackId === '' || ! TelegramOtpPolicy::botConfigured()) {
            return true;
        }

        $admin = AccountRegistration::ready() ? $this->registration->adminLink($chat) : null;
        if (! $admin) {
            $this->answer($callbackId, 'Persetujuan hanya tersedia untuk Superadmin dengan Telegram terkonfirmasi.');

            return true;
        }

        $key = $this->key($admin);
        try {
            $frame = Cache::lock($key.':lock', 15)->get(function () use ($key, $matches, $admin, $chat) {
                if ($matches[1] !== '') {
                    abort_unless(Str::isUuid($matches[1]), 422, 'Pengajuan tidak valid.');

                    return $this->begin($key, $matches[1], $admin);
                }

                $state = Cache::get($key);
                $choice = $state['choices'][(int) $matches[3]] ?? null;
                abort_unless($choice && hash_equals($state['nonce'], $matches[2]), 409, 'Menu sudah berubah atau kedaluwarsa. Kirim /setujui_reg lagi.');

                return $this->advance($key, $state, $choice, $admin, $chat);
            });
            if ($frame === false) {
                $this->answer($callbackId, 'Pilihan sebelumnya sedang diproses.');

                return true;
            }
        } catch (HttpExceptionInterface $error) {
            $this->answer($callbackId, $error->getStatusCode() < 500 && $error->getMessage() ? $error->getMessage() : 'Pengajuan belum dapat diproses.');

            return true;
        }

        $this->answer($callbackId);
        $this->telegram->call('editMessageText', ['chat_id' => $chat, 'message_id' => $message['message_id']] + $frame);

        return true;
    }

    private function answer(string $id, ?string $error = null): void
    {
        $payload = ['callback_query_id' => $id];
        if ($error !== null) {
            $payload += ['text' => Str::limit($error, 195), 'show_alert' => true];
        }
        $this->telegram->call('answerCallbackQuery', $payload);
    }

    private function key(object $admin): string
    {
        return 'area3-reg-menu:'.$admin->user_id.':'.$admin->binding_version;
    }

    private function begin(string $key, ?string $id, object $admin): array
    {
        $state = ['step' => 'request', 'page' => 0, 'input' => []];
        if ($id !== null) {
            $this->selectRequest($state, $id, $admin);
        }

        return $this->screen($key, $state);
    }

    private function selectRequest(array &$state, string $id, object $admin): void
    {
        $row = $this->registration->pendingQuery()->where('id', $id)->first(['applicant']);
        abort_unless($row, 409, 'Pengajuan sudah diproses atau kedaluwarsa.');
        $state['id'] = $id;
        $applicant = $this->registration->applicant($row);
        $state['name'] = Str::limit($applicant['name'], 100);
        $state['step'] = 'role';
        if (isset($applicant['requested_access'])) {
            $state['approval'] = $this->registration->prepareTelegramApproval($id, $admin);
            $state['step'] = 'review';
        }
        $state['page'] = 0;
    }

    private function advance(string $key, array $state, array $choice, object $admin, string $chat): array
    {
        [$action, $value] = $choice;
        $state['page'] = $action === 'page' ? $value : 0;

        switch ($action) {
            case 'cancel':
                Cache::forget($key);

                return $this->frame('Persetujuan dibatalkan.');
            case 'request':
                $this->selectRequest($state, $value, $admin);
                break;
            case 'edit':
                $state['input'] = [];
                unset($state['approval']);
                $state['step'] = 'role';
                break;
            case 'role':
                $state['input']['role'] = $value;
                $state['step'] = 'unit';
                break;
            case 'unit':
                $state['input']['unit'] = $value;
                $state['step'] = 'scope';
                break;
            case 'scope':
                $state['input']['scope'] = $value;
                $state['step'] = 'region';
                break;
            case 'region':
                $state['input']['region_id'] = $value;
                if ($state['input']['scope'] === 'BRANCH') {
                    $state['step'] = 'branch';
                    break;
                }
                // A regional assignment has no Branch selection.
            case 'branch':
                if ($action === 'branch') {
                    $state['input']['branch_id'] = $value;
                }
                $state['approval'] = $this->registration->prepareTelegramApproval($state['id'], $admin, $state['input']);
                $state['step'] = 'confirm';
                break;
            case 'reject':
                $state['step'] = 'reject_confirm';
                break;
            case 'confirm':
            case 'confirm_reject':
                $approve = $action === 'confirm';
                $this->registration->decide($state['id'], (int) $admin->user_id, $approve, ['token' => $state['approval']['token']], 'telegram', $chat);
                Cache::forget($key);

                return $this->frame($approve ? 'Pengajuan disetujui. Akun aktif.' : 'Pengajuan ditolak.');
        }

        return $this->screen($key, $state);
    }

    private function screen(string $key, array $state): array
    {
        $page = $state['page'];
        [$title, $options] = $this->options($state);
        $shown = array_slice($options, 0, self::PAGE_SIZE);
        if ($state['step'] === 'request' && ! $shown && $page === 0) {
            Cache::forget($key);

            return $this->frame('Tidak ada pengajuan siap ditinjau.');
        }

        if ($page > 0) {
            $shown[] = ['Sebelumnya', 'page', $page - 1];
        }
        if (count($options) > self::PAGE_SIZE) {
            $shown[] = ['Berikutnya', 'page', $page + 1];
        }
        $shown[] = ['Batal', 'cancel', null];

        $state['nonce'] = Str::random(24);
        $state['choices'] = array_map(fn ($option) => [$option[1], $option[2]], $shown);
        Cache::put($key, $state, now()->addMinutes(5));

        $buttons = [];
        foreach ($shown as $index => [$label]) {
            $buttons[] = [['text' => $label, 'callback_data' => "reg_step:{$state['nonce']}:$index"]];
        }

        return $this->frame($title, $buttons);
    }

    private function options(array $state): array
    {
        $offset = $state['page'] * self::PAGE_SIZE;
        $step = $state['step'];
        if ($step === 'request') {
            $rows = $this->registration->pendingQuery()->orderByDesc('created_at')->orderByDesc('id')
                ->offset($offset)->limit(self::PAGE_SIZE + 1)->get(['id', 'applicant']);
            $shown = $rows->map(fn ($row) => [Str::limit($this->registration->applicant($row)['name'], 44), 'request', $row->id])->all();

            return ['Pilih pengajuan yang akan disetujui.', $shown];
        }

        $input = $state['input'];
        $name = $state['name'];
        if ($step === 'role') {
            $roles = $this->registration->roles();
            $roles = array_slice($roles, $offset, self::PAGE_SIZE + 1, true);
            $shown = [];
            foreach ($roles as $code => $label) {
                $shown[] = [$label, 'role', $code];
            }

            return ["$name — Pilih peran.", $shown];
        }
        if ($step === 'unit') {
            $units = DB::table('work_units')->whereIn('code', ['KONSTRUKSI', 'OPERATION'])->orderBy('name')->get(['code', 'name']);
            $shown = $units->filter(fn ($unit) => WorkUnitAccess::units($input['role'], $unit->code))
                ->map(fn ($unit) => [$unit->name, 'unit', $unit->code])->values()->all();

            return ["$name — Pilih unit kerja.", $shown];
        }
        if ($step === 'scope') {
            $shown = array_map(fn ($scope) => [ucfirst(strtolower($scope)), 'scope', $scope], $this->registration->scopesForRole($input['role']));

            return ["$name — Pilih cakupan penugasan.", $shown];
        }
        if ($step === 'region') {
            $rows = DB::table('regions as r')->where('r.is_active', true)->whereNull('r.deleted_at')
                ->whereExists(fn ($q) => $q->selectRaw('1')->from('branches as b')->whereColumn('b.region_id', 'r.id_region')->where('b.is_active', true)->whereNull('b.deleted_at'))
                ->orderBy('r.name')->orderBy('r.id_region')->offset($offset)->limit(self::PAGE_SIZE + 1)->get(['r.id_region', 'r.name']);
            $shown = $rows->map(fn ($row) => [Str::limit($row->name, 44), 'region', (int) $row->id_region])->all();

            return ["$name — Pilih Region.", $shown];
        }
        if ($step === 'branch') {
            $rows = DB::table('branches')->where('region_id', $input['region_id'])->where('is_active', true)->whereNull('deleted_at')
                ->orderBy('name')->orderBy('id_branch')->offset($offset)->limit(self::PAGE_SIZE + 1)->get(['id_branch', 'name']);
            $shown = $rows->map(fn ($row) => [Str::limit($row->name, 44), 'branch', (int) $row->id_branch])->all();

            return ["$name — Pilih Branch.", $shown];
        }

        if ($step === 'reject_confirm') {
            return ["Tolak pengajuan $name?", [['Ya, tolak pengajuan', 'confirm_reject', null]]];
        }

        return [$state['approval']['summary'], [
            ['Setujui akun', 'confirm', null],
            $step === 'review' ? ['Tolak pengajuan', 'reject', null] : ['Ubah penugasan', 'edit', null],
        ]];
    }

    private function frame(string $title, array $buttons = []): array
    {
        return ['text' => $title, 'reply_markup' => ['inline_keyboard' => $buttons]];
    }
}
