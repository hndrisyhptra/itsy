# Registrasi akun IT’S

Registrasi diajukan melalui **Daftar akun** di web. Pemohon mengisi identitas kerja dan membuat kata sandi. Pengajuan langsung masuk ke daftar Superadmin dan dapat ditinjau hingga 7 hari. Email dan NIK merupakan data yang diperiksa Superadmin melalui sumber internal perusahaan.

Jika bot sudah dikonfigurasi, pemohon dapat memilih **Hubungkan Telegram** dari halaman status pendaftaran. Tekan Start pada bot dan masukkan kode di web. Tautan dan kode pengaitan berlaku 10 menit. Telegram membuktikan kendali atas akun chat; pengaitan tidak diperlukan untuk mengirim pendaftaran.

Akun baru dibuat saat persetujuan. Penyimpanan akun, penugasan, pengaitan Telegram yang sudah diverifikasi, dan keputusan dilakukan dalam satu transaksi. Jika OTP wajib untuk pemohon, akun hanya bisa diaktifkan setelah Telegram terverifikasi. Pada mode Nonaktif atau untuk akun di luar Pilot, Superadmin bisa menyetujui lewat web meski bot belum dikonfigurasi. Role Superadmin tetap dikelola melalui alur administrasi akun.

## Persetujuan melalui web

1. Buka **Kelola Akun → Pengajuan Akun → Tinjau** sebagai Superadmin.
2. Cocokkan identitas pemohon dengan data internal dan pilih peran, cakupan Branch atau Region, serta unit kerja.
3. Pilih **Setujui dan aktifkan akun** atau **Tolak pengajuan**. Keputusan berlaku satu kali dan menyimpan ID pengambil keputusan, waktu, serta kanal.

## Persetujuan melalui chat pribadi bot

Superadmin perlu menautkan Telegram ke akun IT’S pada instalasi yang sama. Konfirmasi bot menggunakan tautan yang masih aktif dan mengecek ulang role Superadmin ketika keputusan disimpan.

1. Kirim `/registrasi` untuk melihat hingga lima pengajuan terbaru yang siap ditinjau. Daftar lengkap, data kerja, serta kode peran dan cakupan tersedia di halaman **Tinjau**.
2. Setelah identitas dan penugasan diperiksa, kirim `/setujui_reg ID PERAN BRANCH|REGION ID_CAKUPAN KONSTRUKSI|OPERATION`. Gunakan satu cakupan dan satu unit. Contoh format `/setujui_reg 00000000-0000-4000-8000-000000000000 FINANCE BRANCH 14 OPERATION`.
3. Periksa ringkasan penugasan, lalu salin dan kirim `/konfirmasi_reg` beserta token yang diberikan bot dalam 5 menit. Token hanya berlaku sekali untuk akun Telegram Superadmin yang memintanya.

Jalur bot menggunakan pesan biasa pada webhook, termasuk pengaitan registrasi. Webhook Area 3 yang sudah menerima `message` dapat terus dipakai.

## Deploy ke dua instalasi

- Pull versi yang sama di `its.telkomakses-area3.id` dan `its.telkomakses-borneo.id`, jalankan migrasi aplikasi `php artisan migrate --force` untuk menerapkan kedua migrasi registrasi, lalu build/deploy aset dan segarkan cache sesuai prosedur masing-masing server.
- Gunakan database `its` **terpisah di masing-masing server**, `APP_KEY`, sesi, dan konfigurasi Telegram masing-masing. Pemeriksaan migrasi saat ini mensyaratkan nama database `its`. Untuk Area 4, siapkan master Branch/Region yang sesuai dan akun Superadmin sebelum menerima registrasi.
- `ACCOUNT_REGISTRATION_ENABLED=true` adalah default. Registrasi dan persetujuan web dapat berjalan sebelum bot Area 4 siap selama OTP belum diwajibkan untuk akun tersebut. Setelah bot Area 4 dibuat, isi `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`, `TELEGRAM_WEBHOOK_SECRET`, serta `TELEGRAM_APP_URL=https://its.telkomakses-borneo.id` di Area 4. Daftarkan webhook khusus bot Area 4 dan periksa dengan `php artisan area3:telegram-webhook --check`. Gunakan bot dan webhook Area 3 yang sudah berjalan untuk instalasi Area 3.
- Pengajuan sementara dienkripsi, kata sandi disimpan sebagai hash, dan payload sensitif dihapus ketika keputusan selesai. Scheduler Laravel menjalankan pembersihan pengajuan kedaluwarsa setiap hari, maksimal 1.000 baris per eksekusi. Perintah manual `php artisan area3:registration-prune`.
