# Worker dan bot Telegram IT’S Area 4

Jalankan prosedur di server `its.telkomakses-borneo.id` dari direktori aplikasi Area 4. Gunakan instalasi, database `its`, bot, token, dan secret webhook khusus Area 4. Perintah Artisan dan nama antrean tetap berawalan `area3` karena dipakai bersama oleh kedua instalasi. Data antrean dipisahkan oleh database masing-masing server.

| Program Supervisor | Antrean aplikasi | Pekerjaan |
| --- | --- | --- |
| `its-area4-uploads` | `area3-uploads` | BOQ dan eviden |
| `its-area4-notifications` | `area3-notifications` | Notifikasi registrasi kepada Superadmin, pesan uji, dan reminder approval |

Webhook menerima tautan akun, perintah, dan tombol persetujuan. OTP dikirim langsung saat login melalui Bot API. Worker notifikasi menangani pesan antrean.

## Bot dan konfigurasi aplikasi

1. Buka [BotFather](https://t.me/BotFather), jalankan `/newbot` dan beri nama **IT’S Area 4 Bot**. Usulan username `ItsArea4BorneoBot`, jika tersedia. Masukkan token dari BotFather melalui editor privat server ke `.env` Area 4.
2. Isi nilai berikut. Buat secret webhook baru dengan `openssl rand -hex 32`.

```dotenv
APP_URL=https://its.telkomakses-borneo.id
AREA3_UPLOAD_AUTOSTART=false
TELEGRAM_APP_URL=https://its.telkomakses-borneo.id
TELEGRAM_BOT_TOKEN=GANTI_DENGAN_TOKEN_BOT_AREA_4
TELEGRAM_BOT_USERNAME=GANTI_DENGAN_USERNAME_BOT_TANPA_AT
TELEGRAM_WEBHOOK_SECRET=GANTI_DENGAN_SECRET_BARU
```

3. Jalankan perintah berikut sebagai user PHP-FPM situs dan dengan PHP CLI yang sesuai. `ITS_PHP` di bawah harus menunjuk ke binary PHP yang digunakan situs, misalnya `/www/server/php/84/bin/php` pada aaPanel dengan PHP 8.4.

```bash
"$ITS_PHP" artisan config:cache
"$ITS_PHP" artisan migrate:status
```

Periksa bahwa migrasi antrean, Telegram, OTP, dan registrasi sudah diterapkan. Jika ada migrasi tertunda, selesaikan lewat prosedur deploy Area 4.

4. Di web Area 4, buka **Pengaturan → Telegram → Cek Koneksi Bot**. Setelah nama bot terverifikasi, daftarkan dan periksa webhook.

```bash
"$ITS_PHP" artisan area3:telegram-webhook
"$ITS_PHP" artisan area3:telegram-webhook --check
```

Webhook harus menuju `https://its.telkomakses-borneo.id/api/telegram/webhook`. Hasil `--check` memeriksa URL yang didaftarkan. Uji pengaitan di bawah memastikan callback benar-benar diterima.

## Supervisor dan scheduler

1. Pastikan kode sudah memuat opsi `--area4`, user PHP-FPM dapat menulis ke `storage` serta `bootstrap/cache`, dan PHP CLI memiliki `pcntl`, `pdo_mysql`, `zip`, serta `fileinfo`. Pakai daemon Supervisor yang aktif dan folder yang dicakup oleh `[include] files=`.
2. Dari direktori Area 4, buat konfigurasi dengan PHP CLI situs. Ganti `www` dengan user PHP-FPM Area 4.

```bash
"$ITS_PHP" artisan area3:supervisor-config --area4 --user=www
```

Perintah menghasilkan dua program dengan direktori aplikasi, binary PHP, dan path log aktual. Simpan hasilnya sebagai `its-area4.conf` atau `its-area4.ini` sesuai pola include Supervisor. Lalu jalankan sebagai operator Supervisor.

```bash
supervisorctl reread
supervisorctl update its-area4-uploads its-area4-notifications
supervisorctl status its-area4-uploads its-area4-notifications
```

Keduanya harus `RUNNING`. Log berada di `storage/logs/uploads-worker.log` dan `storage/logs/notifications-worker.log`. Pada instalasi dengan beberapa daemon, gunakan opsi `-c` dengan file konfigurasi daemon Area 4 yang aktif.

3. Gunakan satu jadwal Laravel tiap menit untuk instalasi Area 4. Jika belum tersedia, buat di aaPanel Cron atau crontab user situs dengan direktori Area 4 dan PHP CLI absolut. Jadwal ini menjalankan reminder dan pembersihan pengajuan kedaluwarsa.

```cron
* * * * * cd /PATH/PROYEK-AREA4 && /PATH/PHP artisan schedule:run --no-interaction >> storage/logs/scheduler.log 2>&1
```

## Uji melalui akun Area 4

1. Di **Profil & Preferensi → Hubungkan Telegram**, tautkan akun Superadmin ke bot Area 4, tekan **Start**, konfirmasikan akun di web, lalu gunakan **Uji Pesan ke Saya**. Pesan masuk memeriksa worker notifikasi.
2. Daftarkan akun uji di web dan selesaikan pengaitan saat registrasi. Verifikasi notifikasi Superadmin dan menu `/setujui_reg` pada bot Area 4.
3. Di **Pengaturan → Telegram**, sesuaikan judul pesan OTP dan template reminder menjadi **IT’S Area 4**. Uji mode pilot dengan akun yang sudah terhubung. Cek penerimaan OTP pada login baru sebelum mengaktifkan mode wajib untuk semua pengguna.
4. Unggah satu berkas uji di Area 4. Pastikan status berubah dari antre ke selesai.
