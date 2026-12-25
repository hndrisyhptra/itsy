<?php

namespace App\Jobs;

use App\Models\User;
use App\Services\AccountAccess;
use App\Services\AccountRegistration;
use App\Services\TelegramAccounts;
use App\Services\TelegramApi;
use App\Services\TelegramOtpPolicy;
use App\Support\Area3MigrationTarget;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

final class SendRegistrationNotification implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 60;

    public function __construct(public string $registrationId, public int $userId, public string $bindingVersion)
    {
        $this->onConnection('notifications')->onQueue('area3-notifications');
    }

    public function handle(AccountAccess $access, TelegramAccounts $accounts, TelegramApi $telegram): void
    {
        Area3MigrationTarget::assertAllowed();
        if (! AccountRegistration::enabled() || ! TelegramOtpPolicy::botConfigured()) {
            return;
        }

        $pending = DB::table('account_registrations')->where('id', $this->registrationId)
            ->where('status', 'pending')->where('expires_at', '>', now())->exists();
        if (! $pending) {
            return;
        }

        $link = DB::table('user_telegram_accounts as t')->join('users as u', 'u.id_user', '=', 't.user_id')
            ->where('t.user_id', $this->userId)->where('t.binding_version', $this->bindingVersion)
            ->where('u.active', true)->where('u.role', 'SUPERADMIN')
            ->whereNotNull('t.confirmed_at')->where('t.blocked', false)->first(['t.chat_cipher']);
        if (! $link || ($access->context(User::find($this->userId))['code'] ?? null) !== 'SUPERADMIN') {
            return;
        }

        $buttons = [['text' => 'Salin /registrasi', 'copy_text' => ['text' => '/registrasi']]];
        $url = rtrim((string) config('telegram.app_url'), '/').'/akun/pengajuan/'.$this->registrationId;
        if (filter_var($url, FILTER_VALIDATE_URL) && parse_url($url, PHP_URL_SCHEME) === 'https') {
            array_unshift($buttons, ['text' => 'Tinjau di IT’S', 'url' => $url]);
        }
        $text = "Ada pengajuan akun IT’S yang menunggu persetujuan.\n\nID: {$this->registrationId}\n\nPilih Pengaturan Persetujuan atau tinjau di IT’S.";

        $result = $telegram->call('sendMessage', [
            'chat_id' => Crypt::decryptString($link->chat_cipher),
            'text' => $text,
            'protect_content' => true,
            'reply_markup' => ['inline_keyboard' => [$buttons, [
                ['text' => 'Pengaturan Persetujuan', 'callback_data' => 'reg_open:'.$this->registrationId],
            ], ...TelegramApi::copyRows($text)]],
        ]);
        $status = $result['ok'] ? 'sent' : (($result['code'] ?? 0) === 0 ? 'unknown' : 'failed');
        $accounts->log($this->userId, 'registration_notice', $status, 'Pemberitahuan pengajuan '.$this->registrationId.'.');
    }
}
