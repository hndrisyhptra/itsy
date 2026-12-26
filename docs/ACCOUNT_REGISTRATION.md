# Registrasi akun IT’S

Registrasi diajukan melalui **Daftar akun** di web. Pemohon mengisi identitas kerja, membuat kata sandi, dan memilih peran, unit kerja, serta cakupan Branch atau Region. Pilihan tersebut menjadi permintaan akses yang baru diberikan setelah disetujui Superadmin. Email dan NIK merupakan data yang diperiksa Superadmin melalui sumber internal perusahaan.

Pemohon wajib memilih **Hubungkan Telegram** pada halaman pendaftaran, menekan Start pada bot, lalu memasukkan kode di web. Tautan dan kode pengaitan berlaku 10 menit. Setelah kode benar, pengajuan masuk ke daftar Superadmin dan dapat ditinjau hingga 7 hari. Form registrasi tersedia setelah bot dikonfigurasi.

Akun baru dibuat saat persetujuan. Penyimpanan akun, penugasan, pengaitan Telegram yang sudah diverifikasi, kewajiban OTP per akun, dan keputusan dilakukan dalam satu transaksi. Akun hasil registrasi menerima OTP di Telegram setiap kali login dengan kata sandi benar, termasuk saat mode global Nonaktif atau Pilot. Akun lama dan akun yang dibuat manual mengikuti kebijakan OTP global. Role Superadmin tetap dikelola melalui alur administrasi akun.

Pemohon dapat membuka **Daftar akun → Cek status pendaftaran**. Saat mencoba login dengan kata sandi pendaftaran yang benar sebelum disetujui, pemohon melihat pemberitahuan **Akun belum disetujui** dan tautan status. Browser lain hanya diberi akses baca status; pengaitan Telegram tetap dilakukan dari browser pendaftaran. Pengecekan lintas browser memakai indeks HMAC username untuk mencari pengajuan yang masih aktif, lalu memverifikasi hash kata sandi. Login akun yang sudah dibuat tidak membaca tabel registrasi. Indeks pengajuan dibersihkan saat keputusan disimpan.

Username dan NIK yang sudah digunakan oleh akun aktif maupun nonaktif menolak pengajuan. NIK disimpan sebagai teks agar nol di depan tetap terbaca. Persetujuan memeriksa ulang konflik identitas dan memakai batasan unik database untuk menjaga hasil jika ada perubahan bersamaan.

## Pengujian query registrasi

- Validasi username dan NIK memakai satu permintaan SQL. Rencana SQLite memakai indeks unik `users_username_unique` dan `users_nik_unique`.
- Persetujuan web untuk satu Branch dan Telegram tertaut turun dari 40 menjadi 19 query SQL pada skenario uji yang sama.
- Penugasan beberapa Branch dengan master peran lengkap menggunakan maksimal empat query SQL pada fixture. Penyimpanan Branch di-batch dan penugasan lama yang dicabut disimpan sebagai tidak aktif.
- Halaman tinjau hanya memuat data pengajuan yang diperlukan serta daftar unit kerja, Region, dan Branch. Data Service Area tidak diperlukan pada halaman ini.

Pengukuran ini berasal dari pengujian lokal SQLite. Pengukuran beban atau latensi server produksi belum dilakukan.

## Persetujuan melalui web

1. Buka **Kelola Akun → Pengajuan Akun → Tinjau** sebagai Superadmin.
2. Cocokkan identitas pemohon dengan data internal dan tinjau akses yang diminta. Pengajuan lama yang dibuat sebelum fitur ini tetap meminta Superadmin memilih penugasan.
3. Pilih **Setujui dan aktifkan akun** atau **Tolak pengajuan**. Saat disetujui, sistem memeriksa kembali peran, unit, cakupan, dan lokasi yang diminta. Keputusan berlaku satu kali dan menyimpan ID pengambil keputusan, waktu, serta kanal.

## Persetujuan melalui chat pribadi bot

Superadmin perlu menautkan Telegram ke akun IT’S pada instalasi yang sama. Konfirmasi bot menggunakan tautan yang masih aktif dan mengecek ulang role Superadmin ketika keputusan disimpan.

Pengajuan baru menjadwalkan pesan pribadi bagi Superadmin aktif dengan Telegram terkonfirmasi. Pesan berisi ID pengajuan dan tautan untuk meninjau di web jika alamat aplikasi sudah HTTPS. Pengiriman memakai worker `area3-notifications` yang sudah ada. Pengirim memeriksa kembali status pengajuan, akses Superadmin, dan pengaitan Telegram sebelum mengirim. Hasil kirim dicatat di **Riwayat Pengiriman** dengan jenis `registration_notice`. Pengajuan lama tetap bisa dilihat dengan `/registrasi`.

1. Kirim `/setujui_reg` atau `/registrasi`, lalu pilih pengajuan. Pada pemberitahuan pengajuan baru, tombol **Tinjau Pengajuan** langsung membuka pengajuan terkait.
2. Periksa identitas dari halaman **Tinjau** dan baca ringkasan akses yang diminta di bot. Untuk pengajuan lama, pilih peran, unit kerja, cakupan, dan lokasi melalui tombol.
3. Tekan **Setujui akun** untuk mengaktifkan akun. Untuk pengajuan yang memuat permintaan akses, tombol **Tolak pengajuan** membuka konfirmasi penolakan. Konfirmasi berlaku lima menit dan hanya dapat dipakai sekali oleh akun Telegram Superadmin yang memintanya.

Teks pesan registrasi dan persetujuan dapat disalin manual dari chat pribadi Telegram. Sintaks lama `/setujui_reg ID PERAN BRANCH|REGION ID_CAKUPAN KONSTRUKSI|OPERATION` dan `/konfirmasi_reg` tetap tersedia.

Gunakan `php artisan area3:telegram-webhook --check` untuk memeriksa konfigurasi. Jika webhook belum menerima `callback_query`, daftarkan ulang dengan `php artisan area3:telegram-webhook`. Perubahan formulir dan tombol memakai payload registrasi yang sudah ada dan tidak memerlukan migrasi baru.

## Deploy ke dua instalasi

- Pull versi yang sama di `its.telkomakses-area3.id` dan `its.telkomakses-borneo.id`, jalankan `php artisan migrate --force`, termasuk migrasi `2026_12_26_000001_add_registration_otp_and_account_deletion_to_users`. Build ulang aset dan segarkan cache sesuai prosedur masing-masing server.
- Gunakan database `its` **terpisah di masing-masing server**, `APP_KEY`, sesi, dan konfigurasi Telegram masing-masing. Pemeriksaan migrasi saat ini mensyaratkan nama database `its`. Untuk Area 4, siapkan master Branch/Region yang sesuai dan akun Superadmin sebelum menerima registrasi.
- `ACCOUNT_REGISTRATION_ENABLED=true` adalah default. Registrasi membutuhkan bot Telegram yang sudah dikonfigurasi. Ikuti [panduan worker dan bot IT’S Area 4](AREA4_WORKERS_TELEGRAM.md) untuk menyiapkan Supervisor, webhook, dan pengujian OTP serta persetujuan registrasi.
- Untuk notifikasi registrasi, pastikan worker `area3-notifications` berjalan dan restart proses tersebut setelah deploy agar memuat kode baru. Pada server yang memasang stub Supervisor bawaan, periksa dengan `supervisorctl status area3-notifications`. Perubahan notifikasi menggunakan skema database yang sudah ada.
- Pengajuan sementara dienkripsi, kata sandi disimpan sebagai hash, dan payload sensitif dihapus ketika keputusan selesai. Scheduler Laravel menjalankan pembersihan pengajuan kedaluwarsa setiap hari, maksimal 1.000 baris per eksekusi. Perintah manual `php artisan area3:registration-prune`.

## Kelola akun pengguna

Ikon **Edit akun** membuka formulir akun. Ikon **Hapus akun** meminta konfirmasi Superadmin, mencabut akses login, dan mengeluarkan akun dari daftar. Data akun dan penugasan tetap tersimpan agar riwayat proyek, pembayaran, dan approval dapat merujuk ke pengguna semula. Superadmin tidak dapat menghapus akun yang sedang dipakainya.
