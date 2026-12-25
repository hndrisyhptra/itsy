<?php

use App\Models\User;
use App\Services\AccountRegistration;
use App\Services\TelegramAccounts;
use App\Services\TelegramApi;
use App\Services\TelegramDiagnostics;
use App\Services\TelegramLoginVerification;
use App\Services\TelegramOtpPolicy;
use App\Services\TelegramReminders;
use App\Support\Area3MigrationTarget;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Schema;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('area3:telegram-otp-status', function () {
    Area3MigrationTarget::assertAllowed();
    if (! Schema::hasTable('telegram_login_challenges') || ! Schema::hasTable('telegram_login_enrollments') || ! Schema::hasTable('user_telegram_accounts')) {
        $this->error('Migration login Telegram belum lengkap.');

        return 1;
    }
    ['active' => $active, 'linked' => $linked] = TelegramOtpPolicy::readiness();
    $botReady = TelegramOtpPolicy::botConfigured();
    $policy = TelegramOtpPolicy::current();
    $this->line('Mode: '.$policy['mode']);
    $this->line('Sumber pengaturan: '.($policy['source'] === 'settings' ? 'menu Telegram' : 'konfigurasi server'));
    $this->line("Akun aktif: $active. Tertaut: $linked. Belum siap: ".($active - $linked).'.');
    $this->line('Konfigurasi bot: '.($botReady ? 'terisi' : 'belum lengkap'));

    return $botReady && $active > 0 && $linked === $active ? 0 : 1;
})->purpose('Periksa kesiapan pengaitan OTP Telegram tanpa mengirim pesan');

Artisan::command('area3:telegram-otp-enroll {username} {--reset} {--reason=}', function (TelegramLoginVerification $verification) {
    Area3MigrationTarget::assertAllowed();
    $reason = trim((string) $this->option('reason'));
    if ($reason === '' || mb_strlen($reason) > 200 || preg_match('/\p{C}/u', $reason)) {
        $this->error('Isi --reason dengan nomor tiket atau alasan verifikasi identitas, maksimal 200 karakter.');

        return 1;
    }
    if (strlen((string) config('telegram.webhook_secret')) < 32) {
        $this->error('Konfigurasi webhook Telegram belum siap.');

        return 1;
    }
    $user = User::where('username', strtolower((string) $this->argument('username')))->first();
    if (! $user || ! $this->confirm('Pastikan identitas pemilik akun diverifikasi sebelum menerbitkan pengaitan baru. Lanjutkan?')) {
        $this->error('Pendaftaran belum diterbitkan.');

        return 1;
    }
    $result = $verification->provision($user, (bool) $this->option('reset'), $reason);
    $this->line('Tautan Start: '.$result['url']);
    $this->line('Kode pendaftaran: '.$result['claim']);
    $this->line('Berlaku 10 menit. Berikan hanya kepada pemilik akun melalui kanal internal terverifikasi.');

    return 0;
})->purpose('Siapkan pengaitan Telegram setelah verifikasi identitas pemilik akun');

Artisan::command('area3:work-uploads {--once} {--stop-when-empty}', function () {
    Area3MigrationTarget::assertAllowed();
    $heartbeat = storage_path('app/private/upload-worker.heartbeat');
    $lock = fopen(storage_path('app/private/upload-worker.lock'), 'c');
    if (! $lock || ! flock($lock, LOCK_EX | LOCK_NB)) {
        $this->comment('Worker upload sudah berjalan.');

        return 0;
    }
    Queue::looping(function () use ($heartbeat) {
        file_put_contents($heartbeat, (string) time(), LOCK_EX);
    });
    $this->info('Worker upload Area 3 aktif (database its; queue area3-uploads).');

    return $this->call('queue:work', ['connection' => 'uploads', '--queue' => 'area3-uploads', '--sleep' => 2, '--tries' => 3,
        '--timeout' => 90, '--memory' => 256, '--once' => $this->option('once'), '--stop-when-empty' => $this->option('stop-when-empty')]);
})->purpose('Proses antrean BOQ dan eviden privat Area 3');

Artisan::command('area3:work-notifications {--once} {--stop-when-empty}', function () {
    Area3MigrationTarget::assertAllowed();
    app(TelegramAccounts::class)->ready();
    $this->info('Worker notifikasi Area 3 aktif (queue area3-notifications).');

    return $this->call('queue:work', ['connection' => 'notifications', '--queue' => 'area3-notifications', '--sleep' => 3, '--tries' => 1,
        '--timeout' => 90, '--memory' => 256, '--once' => $this->option('once'), '--stop-when-empty' => $this->option('stop-when-empty')]);
})->purpose('Proses notifikasi Telegram terpisah dari upload');

Artisan::command('area3:telegram-status', function () {
    $this->line(json_encode(app(TelegramDiagnostics::class)->report(), JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR));
})->purpose('Diagnosis baca-saja reminder Telegram tanpa mengirim pesan atau membuka data privat');

Artisan::command('area3:telegram-reminders', function () {
    Area3MigrationTarget::assertAllowed();
    $count = Cache::lock('area3-telegram-collect', 120)->get(fn () => app(TelegramReminders::class)->collect());
    $this->info('Pemeriksaan Telegram selesai; penerima antrean: '.($count ?? 0));
})->purpose('Periksa approval aktif dan antrekan reminder Telegram satu jam');

Artisan::command('area3:telegram-webhook {--check}', function () {
    Area3MigrationTarget::assertAllowed();
    $url = rtrim((string) config('telegram.app_url'), '/').'/api/telegram/webhook';
    $secret = (string) config('telegram.webhook_secret');
    if (! filter_var($url, FILTER_VALIDATE_URL) || parse_url($url, PHP_URL_SCHEME) !== 'https' || strlen($secret) < 32 || ! preg_match('/^[A-Za-z0-9_-]{32,256}$/D', $secret)) {
        $this->error('Isi TELEGRAM_APP_URL HTTPS dan TELEGRAM_WEBHOOK_SECRET 32–256 karakter huruf/angka/_/- di konfigurasi server.');

        return 1;
    }
    $api = app(TelegramApi::class);
    $result = $api->call($this->option('check') ? 'getWebhookInfo' : 'setWebhook', $this->option('check') ? [] : ['url' => $url, 'secret_token' => $secret, 'allowed_updates' => ['message', 'callback_query'], 'drop_pending_updates' => false]);
    $ok = $result['ok'] && (! $this->option('check') || ($result['result']['url'] ?? '') === $url);
    $this->line($ok ? 'Webhook Telegram terdaftar sesuai alamat aplikasi.' : 'Webhook belum sesuai/berhasil. Periksa konfigurasi dan akses HTTPS.');
    $updates = $result['result']['allowed_updates'] ?? null;
    if ($ok && $this->option('check') && is_array($updates) && $updates !== [] && ! in_array('callback_query', $updates, true)) {
        $this->warn('Webhook belum menerima callback tombol. Jalankan php artisan area3:telegram-webhook untuk memperbaruinya.');
    }

    return $ok ? 0 : 1;
})->purpose('Daftarkan atau periksa webhook Telegram, tanpa mencetak token');

Schedule::command('area3:telegram-reminders')->everyMinute()->withoutOverlapping(2)
    ->when(fn () => Schema::hasTable('telegram_settings'));

Artisan::command('area3:registration-prune', function (AccountRegistration $registration) {
    Area3MigrationTarget::assertAllowed();
    if (Schema::hasTable('account_registrations')) {
        $this->info('Pengajuan kedaluwarsa dihapus: '.$registration->pruneExpired());
    }
})->purpose('Bersihkan data sementara registrasi akun yang kedaluwarsa');

Schedule::command('area3:registration-prune')->daily()->withoutOverlapping();
