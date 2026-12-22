# Verifikasi login Telegram IT’S Area 3

Fitur memakai bot dan pengaitan chat pribadi Telegram yang sudah ada. Kode diminta dari halaman verifikasi setelah kata sandi diterima. Pengiriman langsung melalui Telegram Bot API sepenuhnya terpisah dari antrean pengingat approval. Mode awal `off` mempertahankan login reguler agar pengguna dapat menautkan Telegram di Profil sebelum aturan diterapkan.

## Tahapan deploy

1. Pastikan konfigurasi bot dan webhook yang sudah dipakai aplikasi tersedia. Dengan `AREA3_TELEGRAM_OTP_MODE=off`, terapkan migrasi dan build aset seperti biasa. Jalankan `php artisan area3:telegram-otp-status` untuk memeriksa jumlah akun aktif yang sudah tertaut. Status memeriksa konfigurasi lokal secara baca-saja. Uji pengiriman diperlukan untuk memastikan chat menerima pesan.
2. Pakai `AREA3_TELEGRAM_OTP_MODE=pilot` dan `AREA3_TELEGRAM_OTP_PILOT_USER_IDS=12,34` dengan ID internal akun pilot yang sudah tertaut. Muat ulang konfigurasi Laravel sesuai prosedur deploy. Minta akun pilot melakukan login ulang. Coba juga satu pemulihan akun pilot sebelum penerapan penuh.
3. Setelah akun aktif sudah tertaut dan prosedur pemulihan sudah diuji, ubah ke `AREA3_TELEGRAM_OTP_MODE=required` dan muat ulang konfigurasi. Sesi lama harus masuk ulang. Di mode ini aplikasi menyembunyikan Ingat saya dan pemeriksaan sesi menolak cookie Ingat saya yang pernah diterbitkan. Pakai HTTPS dan cookie sesi Secure pada produksi.

Mode `off` menghentikan penegakan OTP secara menyeluruh. Peralihan darurat ke mode ini adalah keputusan operator keamanan server karena semua login kembali memakai kata sandi. Gangguan Telegram sendiri tidak memberi bypass bagi pengguna. Pertahankan app key, token bot, dan keamanan akses SSH sesuai prosedur organisasi.

## Pendaftaran dan pemulihan setelah OTP diwajibkan

Operator server yang berwenang memverifikasi identitas pemilik akun melalui kanal internal dan mencatat nomor tiket. Contoh untuk akun baru atau belum tertaut:

```sh
php artisan area3:telegram-otp-enroll username --reason="Tiket internal 1234"
```

Untuk akun yang sudah tertaut, tambahkan `--reset` setelah persetujuan pemulihan. Perintah mencabut pengaitan lama, menghapus challenge berjalan, dan menerbitkan tautan Start serta kode pendaftaran yang berlaku 10 menit. Kirim keduanya hanya kepada pemilik akun yang sudah diverifikasi. Beritahu pemilik melalui kanal independen bahwa reset dilakukan. Pengguna membuka tautan, menekan Start, memasukkan kode pendaftaran di halaman verifikasi sesudah login dengan kata sandi, lalu meminta dan memasukkan OTP. Penggantian pengaitan membuat sesi lama tidak valid pada permintaan berikutnya.

## Batas operasional

Sesi sementara berlaku 10 menit. OTP berlaku 3 menit dan hanya dapat dipakai sekali dari sesi yang memintanya. Pengiriman ulang diberi jeda minimal 60 detik. Per akun, batasnya 3 pengiriman dan 5 jawaban salah dalam satu jendela 15 menit. Rute kirim, verifikasi, dan pendaftaran memiliki pembatas permintaan tambahan. OTP tidak dicatat dalam log. Jika Telegram tidak membalas, kode yang sudah sampai ke chat masih dapat dipakai selama masa berlakunya.

Login akun pilot dan mode wajib hanya membuka sesi penuh setelah OTP benar. Pengamanan rute mencakup dashboard, pengelolaan akun, API, ekspor, dan dokumen privat. Aktivasi dan pengujian dengan bot produksi tetap dilakukan operator.
