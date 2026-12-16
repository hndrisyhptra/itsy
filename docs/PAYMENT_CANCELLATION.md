# Cancel Pembayaran dan revisi PP

Pada daftar dan detail Pengajuan Pembayaran, **Superadmin** dan **Admin Area** dalam cakupan akun dapat memilih **Cancel Pembayaran**, mengisi alasan maksimal 1.000 karakter, lalu mengonfirmasi YA/TIDAK. Setelah transaksi dikonfirmasi Laravel, halaman membuka PP yang tepat. PP menjadi **Dikembalikan**. Admin pengelola PP sesuai unit meneruskan revisi dan pengajuan ulang dengan alur persetujuan yang berlaku. BA KH dan SPK dalam paket terpadu kembali ke Draft. Setelah paket Sah, Admin dapat membuat pengajuan pengganti dengan ID baru.

Pengajuan lama tetap tercatat sebagai **Cancel** dengan alasan, aktor, waktu, nilai saat dibatalkan, dokumen terkait, keputusan, kasbon dan lampiran tersimpan. Pengajuan arsip dikeluarkan dari antrean aktif, pemilihan termin dan perhitungan pembayaran aktif di dashboard. Siklus PP sebelumnya tetap tercatat. Pengajuan ulang membuat siklus baru tanpa membawa persetujuan lama. Cancel PP tetap berstatus akhir; PP tersebut terkunci dari perubahan, pengajuan ulang, dan proses turunannya.

Pembatalan ditahan bila ada realisasi, APM, bukti transfer, pelepasan volume, antrean unggah terkait, pengajuan lain dalam PP, relasi PP lanjutan, atau alur PP historis yang belum mendukung revisi ini. Referensi FK dari riwayat tetap berlaku saat Sync Draf. Komponen yang masih dirujuk oleh riwayat aktual atau pelepasan tetap terlindungi dari penghapusan.

## Penyimpanan dan performa

Perintah `cancelPayment` memakai endpoint perintah, lock workspace, revision, audit, dan receipt UUID existing. Scope Branch/Region/unit dan izin peran diperiksa pada server. Perubahan status term, PP, dan dokumen paket berada dalam satu transaksi. Run pembayaran pending ditutup sebagai CANCELLED. Run yang sudah memiliki hasil akhir dan keputusan asli dipertahankan. Saat respons tidak pasti, UI memakai satu GET konfirmasi receipt existing untuk UUID dan dokumen yang sama.

Migration `2026_12_16_000001_allow_cancelled_payments` memperluas status SQL dan membatasi nomor unik per kontrak pada pengajuan aktif. Pengajuan lama dan pengganti mempertahankan nomor tahap yang sama dengan identitas berbeda. Migration tidak melakukan UPDATE dokumen historis. Rollback ditolak jika arsip Cancel sudah ada.

UI mengindeks data yang sudah dimuat sekali per snapshot, memakai daftar berpaginasi, serta memakai dialog dan konfirmasi existing. Tidak ada endpoint, polling, atau dependency baru. Lookup unggahan, APM dan bukti transfer digunakan hanya saat Cancel dijalankan, dengan kunci dokumen/workspace yang sudah tersedia. Fixture SQLite memory mencatat **56 query HTTP** untuk Cancel Pembayaran di masing-masing unit, termasuk pemeriksaan migration, guard, audit dan receipt. Angka ini hanya untuk fixture satu BOQ dan satu pengajuan.

## Penerapan

Pull kode, lalu jalankan migration dengan PHP situs pada database Area 3, misalnya `/www/server/php/84/bin/php artisan migrate --force` dari direktori situs. Jalankan `npm run build` dan `npm run check:assets`. Muat ulang worker unggah Area 3 yang sudah berjalan agar memakai guard Cancel terbaru, serta muat ulang halaman aplikasi.

Pengujian lokal mencakup kedua unit, otorisasi peran, fingerprint lama, replay UUID, pemulihan receipt, riwayat keputusan, Sync Draf, persetujuan ulang, serta pengajuan dan BA PP pengganti. Suite PHP menggunakan SQLite memory. Suite frontend, build, dan verifikasi aset lulus. Migration pada MySQL/MariaDB server, browser interaktif, dan beban produksi belum diuji.
