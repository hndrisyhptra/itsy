# Verifikasi login Telegram IT’S Area 3

Fitur memakai bot dan pengaitan chat pribadi Telegram yang sudah ada. Setelah kata sandi diterima, aplikasi langsung mengirim kode ke chat pribadi pengguna yang wajib OTP dan sudah tertaut. Pesan menampilkan enam digit dalam blok terpisah dengan tombol **Salin Kode OTP** yang menyalin digit tanpa spasi. Halaman verifikasi menerima paste enam digit dan memperbarui hitung mundur tanpa meminta status ke server setiap detik. Pengiriman melalui Telegram Bot API terpisah dari antrean pengingat approval. Mode awal `off` mengizinkan pengguna menautkan Telegram di Profil sebelum mengaktifkan OTP.

## Tahapan deploy

1. Pertahankan konfigurasi bot dan webhook. Terapkan migrasi OTP awal dan migrasi `2026_12_22_000002_add_otp_policy_to_telegram_settings.php`, lalu build aset seperti biasa. Migrasi pengaturan menambahkan kolom kosong agar penerapan mempertahankan mode efektif yang sudah berlaku.
2. Masuk sebagai Superadmin dan buka **Pengaturan → Telegram → OTP Login**. Periksa koneksi bot, pilih mode **Pilot** dan akun tertaut yang akan diuji, termasuk akun Superadmin Anda. Masukkan kata sandi saat ini untuk menyimpan. Masuk ulang dan pastikan kode otomatis diterima. Coba pemulihan akun sebelum penerapan penuh.
3. Pilih **Wajib untuk semua akun** setelah seluruh akun aktif tertaut dan prosedur pemulihan diuji. Sesi lama yang belum terverifikasi harus masuk ulang. Mode ini menyembunyikan Ingat saya dan menolak cookie Ingat saya yang pernah diterbitkan. Pakai HTTPS dan cookie sesi Secure pada produksi.

Setelah disimpan, kebijakan dari menu dipakai sebagai sumber utama dan perubahan tidak memerlukan pembersihan cache. Sebelum penyimpanan pertama, sistem membaca `AREA3_TELEGRAM_OTP_MODE` dan `AREA3_TELEGRAM_OTP_PILOT_USER_IDS` seperti sebelumnya. Jika mode sudah aktif, perubahan kebijakan membutuhkan sesi Superadmin yang telah melewati OTP dan kata sandi saat ini. Token serta secret webhook tetap di konfigurasi server.

Di bagian **Teks pesan OTP**, Superadmin dapat mengubah judul dan kalimat pembuka, melihat pratinjau dengan kode contoh, lalu menyimpan dengan kata sandi saat ini. Perubahan berlaku untuk pengiriman berikutnya. Kode, masa berlaku, peringatan keamanan, dan tombol salin diisi oleh aplikasi. Penyimpanan teks tidak mengubah mode OTP dan sebaliknya.

Operator dapat memakai `AREA3_TELEGRAM_OTP_FORCE_ENV=true` untuk sementara kembali memilih kebijakan dari .env ketika pemulihan melalui menu tidak memungkinkan. Muat ulang konfigurasi Laravel setelah mengaktifkan atau melepas override. `php artisan area3:telegram-otp-status` menunjukkan sumber mode dan jumlah akun tertaut. Status koneksi tidak menggantikan uji pengiriman nyata.

Mode `off` menghentikan penegakan OTP secara menyeluruh. Peralihan darurat ke mode ini adalah keputusan operator keamanan server karena semua login kembali memakai kata sandi. Gangguan Telegram sendiri tidak memberi bypass bagi pengguna. Pertahankan app key, token bot, dan keamanan akses SSH sesuai prosedur organisasi.

## Pendaftaran dan pemulihan setelah OTP diwajibkan

Operator server yang berwenang memverifikasi identitas pemilik akun melalui kanal internal dan mencatat nomor tiket. Contoh untuk akun baru atau belum tertaut:

```sh
php artisan area3:telegram-otp-enroll username --reason="Tiket internal 1234"
```

Untuk akun yang sudah tertaut, tambahkan `--reset` setelah persetujuan pemulihan. Perintah mencabut pengaitan lama, menghapus challenge berjalan, dan menerbitkan tautan Start serta kode pendaftaran yang berlaku 10 menit. Kirim keduanya hanya kepada pemilik akun yang sudah diverifikasi. Beritahu pemilik melalui kanal independen bahwa reset dilakukan. Pengguna membuka tautan, menekan Start, memasukkan kode pendaftaran di halaman verifikasi sesudah login dengan kata sandi, lalu memasukkan OTP yang dikirim otomatis. Penggantian pengaitan membuat sesi lama tidak valid pada permintaan berikutnya.

## Batas operasional

Sesi login penuh berlaku 8 jam, atau 24 jam jika Ingat saya dipilih. Keduanya dihitung sejak login selesai, termasuk verifikasi OTP jika diwajibkan, dan berakhir pada waktu yang sama meskipun pengguna aktif. Ingat saya menyimpan sesi di browser agar dapat digunakan saat browser dibuka kembali dalam masa berlakunya. Sesi dari versi sebelumnya perlu login ulang sekali.

Sesi sementara berlaku 10 menit. OTP berlaku 3 menit dan hanya dapat dipakai sekali dari sesi yang memintanya. Pengiriman ulang diberi jeda minimal 60 detik. Per akun, batasnya 3 pengiriman dan 5 jawaban salah dalam satu jendela 15 menit. Rute kirim, verifikasi, dan pendaftaran memiliki pembatas permintaan tambahan. OTP tidak dicatat dalam log. Jika Telegram tidak membalas, kode yang sudah sampai ke chat masih dapat dipakai selama masa berlakunya.

Login akun pilot dan mode wajib hanya membuka sesi penuh setelah OTP benar. Pengamanan rute mencakup dashboard, pengelolaan akun, API, ekspor, dan dokumen privat. Aktivasi dan pengujian dengan bot produksi tetap dilakukan operator.

Kebijakan OTP dibaca melalui satu lookup kolom pada baris pengaturan berdasarkan primary key per permintaan dan dipakai kembali oleh middleware dan controller. Anggaran query fitur Referensi PID, Katalog Negosiasi dan Katalog Peran menguji lookup ini secara terpisah dari query fitur. Daftar calon pilot dibatasi 20 hasil per halaman. Hitung mundur berjalan di browser tanpa polling.
