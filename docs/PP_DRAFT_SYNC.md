# Sinkronisasi draf PP, BA KH dan SPK — 30 November 2026

Perubahan BOQ pada PP yang sudah mempunyai draf BA KH/SPK harus memperbarui dokumen yang sama. Membuka formulir baru dengan UUID baru tetapi nomor BA KH lama menyebabkan nomor duplikat dan volume draf sendiri ikut dianggap reservasi dokumen lain. Fitur ini menggunakan UUID PP, BA KH dan SPK yang tersimpan, bukan pencocokan ID Project bersama.

## Cara menggunakan

1. Buka Edit PP dan perbarui BOQ, rincian Mandor atau jadwal yang diperlukan.
2. Pada Preview & Pengajuan, tombol menjadi **Simpan & Sync Draf BA KH** jika sumber belum disimpan, atau **Sync Draf BA KH** jika sumber sudah disimpan tetapi draf turunannya belum mengikuti.
3. Tinjau ringkasan perubahan pada konfirmasi YA/TIDAK. YA menyimpan PP serta draf terkait dalam satu transaksi. TIDAK tidak mengirim perubahan.
4. Sistem membuka BA KH yang sama. Periksa penyesuaian harga/volume khusus yang diberi catatan, lalu **Simpan Draft** BA KH untuk mengonfirmasi hasil pemeriksaan.
5. Lanjutkan SPK yang sama, lengkapi data, lalu ajukan paket melalui alur approval unit kerja masing-masing.

PP tanpa BA KH tetap menggunakan **Simpan & Lanjut BA KH**. Sumber yang sudah sesuai menggunakan **Lanjutkan Draf BA KH**; tidak melakukan penyimpanan jika formulir tidak berubah. Simpan Draft biasa tetap tersedia, tetapi penurunan volume yang melanggar reservasi draf lama memerlukan tombol Sync agar kedua sisi diperbarui bersama.

## Isi yang mengikuti PP

- Item KHS yang sama pada PP yang sama mempertahankan ID baris BOQ dan komponen kontrak. Urutan mengikuti PP terbaru; item baru mengikuti pilihan lingkup Mandor yang positif.
- Volume Mandor yang sebelumnya mengikuti seluruh volume Owner mengikuti perubahan volume Owner. Volume subset yang dimasukkan manual tetap manual dan tunduk pada batas terbaru.
- Volume kesepakatan yang sebelumnya sama dengan seluruh rencana mengikuti rencana baru. Subset valid tetap; subset yang melampaui batas dikurangi ke batas baru dan wajib diperiksa.
- SPH dan harga kesepakatan yang masih valid dipertahankan. Jika melebihi batas harga Mandor/KHS terbaru, disesuaikan ke batas dan ditandai untuk pemeriksaan. Harga penawaran awal tetap.
- Periode BA KH mengikuti jadwal pekerjaan PP. Batas SPK yang mengikuti periode lama atau keluar dari periode baru disesuaikan; subset tanggal yang masih valid tetap. Periode terbalik ditolak.
- Penandatangan draf mengikuti Head of PMO atau GM yang dipilih pada PP. Nama Mandor, alamat, nomor dokumen, identitas/rekening, versi penerima dan file privat tetap tersimpan pada dokumen yang sama.

Tidak ada persetujuan otomatis akibat Sync. Perubahan yang memerlukan pemeriksaan menahan pengajuan paket sampai BA KH benar-benar disimpan kembali dengan validasi terbaru.

## Batas dan perlindungan

Hanya paket yang dapat diedit sebagai draf/revisi, tanpa approval aktif atau koreksi khusus Head, dengan tepat satu BA KH dan maksimal satu SPK yang semuanya Draft. Pengajuan berjalan, Terbit/Sah, BA RP/pembayaran, PP lanjutan atau upload terkait yang masih diproses menahan sinkronisasi. Beberapa BA KH/SPK tidak dipilih secara sembarang; pengguna diarahkan memilih dokumen tersimpan.

Penghapusan item/komponen hanya dapat dilakukan bila semua pemeriksaan referensi mengizinkan. **Item yang mempunyai riwayat `volume_movements`, realisasi atau pelepasan tersimpan tetap dapat ditolak 422**, meskipun BA KH/SPK berstatus Draft. Seluruh transaksi dibatalkan jika referensi tidak aman. Jangan menghapus riwayat, mengubah FK atau relasi SQL untuk memaksa lanjut.

Tidak ada sinkronisasi saat GET, backfill, perubahan status/approval historis, penghapusan dokumen, pemindahan komponen antar-PP, atau pengubahan transaksi lunas. Otorisasi Branch/unit/Region, manifest BOQ, volume utuh, KHS, PID, revisi dan receipt tetap diperiksa. Reservasi PID yang ditahan saat revisi tetap mengikuti penggantian pada pengajuan ulang yang sudah ada.

## Implementasi dan optimasi

`ProjectDraftSync` PHP dan helper TS menyusun sumber/peta baris sekali dari graph yang sudah dimuat. Penanda sumber, catatan pemeriksaan dan audit sebelum/sesudah disimpan dalam JSON `contractBundle` yang sudah ada; metadata tepercaya dipertahankan server, bukan diambil dari kiriman klien. Audit event memuat perubahan baris dan periode, tanpa identitas/rekening/foto privat.

Perintah existing `saveProjectBundle(input, false, true)` membawa permintaan Sync eksplisit. Lock workspace, validasi revisi, receipt yang mengikat actor/payload/UUID, transaksi relasional dan lock budgeting existing tetap berlaku. Replay UUID yang sama tidak menggandakan dokumen; body berbeda ditolak. Pemeriksaan upload memakai satu EXISTS terikat workspace/dokumen.

Urutan tulis memeriksa relasi kontrak tersimpan, menahan referensi pembayaran tersembunyi, memangkas komponen Draft yang benar-benar aman sebelum prune BOQ, lalu upsert komponen tersinkron per 100 baris. ID komponen yang tetap digunakan tidak dihapus/dibuat ulang. Guard FK/history tidak dilewati. Jalur normal mempertahankan query lama.

Editor memoisasi proyeksi sumber, menggunakan Map/Set untuk lookup, dan membatasi ringkasan konfirmasi ke 20 rincian serta 20 catatan dengan jumlah total. Kunci form/cache BA KH/SPK memakai UUID Sync agar isian lokal lama tidak menimpa hasil baru. URL formulir baru yang sudah mempunyai satu dokumen membuka dokumen tersimpan; beberapa dokumen menampilkan pilihan. Tidak ada endpoint, dependency, polling, schema atau migration baru.

## Verifikasi dan penerapan

- Backend penuh: **579 tes / 17.826 assertions**, 124,943 detik, 148,50 MB; PHP XAMPP 8.2.4, process limit 512 MB, SQLite `:memory:` dan fake disk dengan guard aktif. Fokus Sync: **6 tes /115 assertions**, 2,588 detik, 66,50 MB.
- Frontend penuh: **532 tes** lulus; TypeScript/Vite/build dan checkassets **54 referensi manifest /45 preload pada tiga profil** lulus.
- Fixture HTTP 26 item pada kedua unit: **69 query /satu batch komponen** untuk Sync. Reimport biasa dengan anak tetap 61 query; regresi 500 BOQ 59, 500 BA RP 50, detail komponen aktual 13, incremental write 8 versus full 20 PP 353 query.
- Uji mencakup UUID/nomor/komponen tetap, source pending, duplicate prevention, harga turun dan konfirmasi BA KH, guard lifecycle/scope, stale revision, replay/body conflict, FK aktif serta rollback akibat gagal tulis di akhir transaksi.
- Browser actual React App dengan API **mock**, data sintetis kedua unit: volume 10→8, Mandor penuh otomatis mengikuti, TIDAK nol POST, YA satu POST, membuka BA KH/SPK yang sama; 375/768/1440, terang/gelap. Ini berbeda dari pengujian HTTP/backend yang benar-benar berjalan dengan SQLite memory.

Deploy source PHP/TS termasuk helper baru, jalankan build/checkassets dan bersihkan cache Laravel oleh operator bila diperlukan. Tidak memerlukan migration baru atau restart worker khusus untuk fitur ini. Database aktif, .env, worker, server dan Dompis tidak disentuh. Tidak ada klaim uji fisik MySQL/aaPanel, beban produksi, Telegram, worker nyata atau render Word/PDF baru. Query count fixture bukan jaminan bebas bottleneck pada server.

[Audit pengujian](qa/pp-draft-sync-20261130.json).
