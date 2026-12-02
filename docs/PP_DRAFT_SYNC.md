# Sinkronisasi draf PP, BA KH dan SPK — 30 November 2026

## 2 Desember 2026 — Timeout workflow dan konfirmasi umum

Perubahan terbaru dibahas dalam [WORKFLOW_TIMEOUTS.md](WORKFLOW_TIMEOUTS.md): batas60detik untuk command simpan/pengajuan/approval yang didukung menggantikan20detik, sementara DraftPP60/Sync120tetap. Pemeriksaan bukti UUID draf existing dipertahankan; command lain dapat memakai satu GET bukti yang terikat target/actor/revision. Tidak retryPOST, tidak melemahkan HMAC/revision/guardSync, tidak mengubah status bisnis atau histori. Optimasi penulisan event dan pelepasan transaksi sebelum payload berlaku juga pada Sync.

## 1 Desember 2026 — Submit paket dan Sync yang berulang

Laporan aaPanel masih berupa pesan pengguna; state/log/server produksi belum dibaca. Pemeriksaan lokal menemukan dua masalah pada jalur aplikasi: pembandingan sumber memakai `JSON.stringify` sehingga urutan key JSON berbeda dianggap perubahan isi, serta tombol Ajukan Paket mengirim Simpan SPK dan Submit sebagai dua transaksi terpisah. Revision workspace dapat berubah di sela keduanya. Pengalihan global ketika error juga membuat editor SPK tertutup sebelum pengguna dapat memuat ulang isian.

### Perubahan

- `sameDraftValue` membandingkan objek secara rekursif tanpa bergantung urutan key; urutan list, nilai dan field yang berbeda tetap terdeteksi. Objek dengan properti undefined mengikuti perilaku JSON sebelumnya. Tes sumber dengan key dibalik gagal sebelum perbaikan, lalu lulus sesudahnya. Perubahan urutan key pada JSON database adalah kemungkinan, bukan hasil pemeriksaan database produksi.
- Tombol Ajukan Paket kini satu command existing `submitProjectBundle(id,{spk,draftSyncBase})`. Server mengambil sumber BOQ terpercaya sendiri; slot internal SPK tidak dapat dipasok lewat args2 publik. Hanya SPK tersimpan dengan hubungan exact SPK→BA KH→PP tersebut yang boleh disertakan. Simpan SPK dan pengajuan formal dilakukan dalam transaksi existing yang sama. Validasi gagal atau kegagalan SQL akhir membatalkan semuanya.
- Pengecualian HMAC versi paket sebelumnya diperluas **hanya** untuk submit atomik root editable tersebut. Proof awal harus menunjukkan exact PP/BA KH/SPK tersimpan belum berubah meskipun revision workspace naik oleh aktivitas lain. Role/akses/current Branch/unit/Region/status/approval/Head/Cancel/Mandor/upload/manifest/KHS/PID/volume/FK/riwayat tetap diperiksa. Target berubah tetap409, bahkan bila revision global sudah diperbarui. Future/stale tanpa proof ditolak; submit lama tanpa konteks dan save biasa tetap strict. PP lanjutan tidak mendapat pengecualian stale tersebut.
- Proof ikut cache awal isian SPK dan tidak diam-diam diperbarui saat refresh global. **Muat ulang isian SPK** meminta YA/TIDAK; YA membaca state authorized existing dan mengganti hanya form itu. TIDAK mempertahankan isian tanpa request. Penyimpanan SPK sendiri yang berhasil mengambil baseline dari respons konfirmasi, tanpa GET tambahan. Proof dibuang sebelum penyimpanan SPK.
- Error submit/simpan SPK tetap di editor, sehingga isian lokal dan tombol reload dapat digunakan. Tidak ada retry POST otomatis. Sebelum mengirim ulang setelah timeout, tetap periksa status pengajuan tersimpan; jangan menganggap error jaringan berarti transaksi gagal.
- Submission baru menyimpan marker server requestId/payloadHash/actorUserId pada metadata existing. Replay actor+UUID+isi sama tidak membuat approval baru; UUID sama dengan SPKbody berbeda ditolak. Tidak ada keputusan approval buatan atau perubahan otomatis pada dokumen Sah/pembayaran historis.

### Cara melanjutkan di server

1. Deploy source PHP/React beserta hasil build terbaru yang konsisten, termasuk `ProjectDraftSyncVersion`. Bersihkan cache Laravel melalui prosedur operator existing, lalu muat ulang browser.
2. Jika masih ada sumber PP yang berubah: Edit PP → **Muat ulang isian PP** → periksa → **Sync Draf BA KH**. YA mengganti isian lokal yang belum disimpan, jadi pastikan perubahan yang diperlukan sudah dicatat.
3. Jika Sync meminta peninjauan, periksa harga/volume dan **Simpan Draft BA KH**; lanjutkan SPK yang sama.
4. Pada SPK gunakan **Muat ulang isian SPK**, periksa kelengkapan, lalu **Ajukan Paket PP, BA KH & SPK**. Pengajuan menyimpan isian SPK dalam transaksi yang sama; tidak perlu request simpan pendahulu terpisah.

Tanpa migration baru, perubahan `.env` atau restart worker khusus. Tidak perlu menghapus draf, mengubah status/riwayat secara manual atau menonaktifkan foreign key. Agen belum deploy/pull/ubah data server.

### Optimasi dan bukti

11 file runtime diperiksa/diubah. Perbandingan sumber linear pada objek loaded, tanpa serialisasi dua string JSON atau query baru. Jalur submit memakai satu graph/transaction/response dan validasi sumber terkini. Pada fixture HTTP SQLite memory kedua unit: jalur lama Simpan SPK37 + Submit65 = **102 query / 2POST**, jalur atomik **69 query / 1POST**, berkurang33query (32,4%). Ini fixture package satu komponen, bukan pengukuran waktu aaPanel atau beban banyak pengguna. GET reload hanya eksplisit; tidak ada endpoint/schema/poller/dependency/worker baru.

**599 tes PHP/18.670 assertions, 542 tes frontend, build dan pemeriksaan54referensi/45preload×3profil lulus.** Focused backend6tes/152assertions; browser kedua unit375/768/1440×terang/gelap tanpa JSerror/overflow, serta simpanSPK→submit memakai baseline respons baru tanpa GET tambahan. Hasil akhir dan batas pengujian dicatat pada [audit](qa/package-submit-atomic-20261201.json). Browser menjalankan React aktual dengan API mock/data buatan; ini dibedakan dari pengujian HTTP backend SQLite memory. Tidak mengakses database aktif `its`, `.env`, server, worker, proyek Dompis atau layanan Telegram. Tidak ada klaim pengujian MySQL fisik/aaPanel/load/berkas ekspor pada perbaikan ini.

## 1 Desember 2026 — Konflik revisi saat Sync Draf BA KH

Laporan pengguna: Sync ditolak “Data berubah di tab lain”, kemudian BA KH tetap belum mengikuti PP. Versi workspace dipakai bersama seluruh pengguna/dokumen; aktivitas lain selama form dibuka bisa menaikkan revision meskipun paket yang sedang diedit tidak berubah. Isian editor juga tersimpan di browser dan tidak otomatis diganti saat Muat Ulang Data, agar pekerjaan lokal tidak hilang. Ini jalur kegagalan yang direproduksi dalam pengujian; state/log PP produksi pengguna tidak dibaca.

### Cara melanjutkan setelah pembaruan

1. Deploy PHP dan hasil build terbaru, bersihkan cache Laravel lalu muat ulang browser.
2. Pada **Edit PP**, pilih **Muat ulang isian PP**. Konfirmasi **YA** hanya setelah siap mengganti isian lokal yang belum tersimpan dengan data tersimpan terbaru. **TIDAK** mempertahankan isian dan tidak membaca/menulis ulang paket.
3. Periksa Header/BOQ/Anggaran. Perubahan yang hanya tersimpan lokal sebelumnya perlu dimasukkan kembali jika pengguna mengonfirmasi penggantian tersebut.
4. Buka **Preview & Pengajuan → Sync Draf BA KH** atau **Simpan & Sync Draf BA KH**, tinjau perubahan lalu YA.
5. Tunggu konfirmasi berhasil, periksa dan Simpan Draft BA KH bila ada koreksi harga/volume, kemudian lanjutkan SPK yang sama.

Tidak perlu mengubah status atau menghapus baris database. Pesan BA KH belum sinkron tetap benar sampai transaksi Sync berhasil; validasi ini tidak dihilangkan untuk memaksa pengajuan.

### Pemeriksaan versi paket yang lebih tepat

Saat server mengirim data yang sudah difilter aksesnya, PP induk editable bundle yang memiliki satu Draft BA KH dan maksimal satu Draft SPK menerima **draftSyncBase** sementara. Field ini berisi versi format, revision saat dibaca dan HMAC dari exact PP/BA KH/SPK yang disimpan, terikat akun+workspace. Semua isi target termasuk urutan baris, sumber/filemetadata, receipt, pilihan Mandor dan payeeVersion ikut dibandingkan. Tidak memuat NIK KTP/rekening atau kunci aplikasi.

Hanya **saveProjectBundle(input,false,true)** pada root editable yang boleh melewati revision global lebih lama jika HMAC membuktikan **paket yang sama belum berubah**. Pemeriksaan dilakukan di dalam lock workspace existing setelah otorisasi akun/scope. Guard lifecycle/role/unit/Branch/Region/current KHS/BOQ/filemanifest/PID/private/volume/FK/riwayat/receipt tetap dijalankan dengan state terkini. Tidak melakukan merge atau mengganti state server dengan graph browser.

Jika PP, BA KH atau SPK sendiri berubah sejak editor memuat sumber, token tidak cocok dan **409 tetap berlaku, bahkan jika revision global browser sudah diperbarui**. Nama/FO/Waspang/versi penerima/sumber dan metadata penyimpanan target yang berubah tidak dianggap aktivitas unrelated. Koreksi khusus Head, approval aktif, anak nondraft, BA RP/pembayaran, PP lanjutan, scope berubah dan upload pending tetap ditahan menurut guard existing.

Simpan biasa, submit lama tanpa konteks SPK, approval/pembayaran dan PP lanjutan tetap strict revision; pengecualian atomic-submit dijelaskan pada bagian terbaru di atas dan tidak berlaku pada revision masa depan. Klien lama tanpa token tetap dapat Sync pada revision sama, tetapi tidak memperoleh pengecualian stale revision. Bukti malformed ditolak; bukti valid tetapi salah akun/workspace/target/versi ditolak. Tidak ada retry POST otomatis atau keberhasilan rekaan.

### Isian lokal dan receipt tetap aman

- Token awal ikut cache form non-PII dan **tidak diganti otomatis** oleh refresh global. Dengan demikian token baru tidak bisa membuat isian lama seolah-olah berasal dari paket baru.
- **Muat ulang isian PP** adalah tindakan eksplisit YA/TIDAK. Ia memakai GET state authorized existing lalu mengganti hanya form/cache PP tersebut; bukan reset workspace atau penghapusan draf lain. Normalnya satu GET; helper refresh existing tetap membatasi pembacaan ulang bila ada balapan revisi. Tidak ada POST.
- Server memvalidasi bentuk marker, membuangnya sebelum domain/penyimpanan; frontend juga menghapus marker dari hasil canonical optimistic save. Marker bukan kolom atau data bisnis baru.
- UUID/rawpayload hash tetap mengikat input asli termasuk proof. Replay input sama tetap satu transaksi; input/token/flag berbeda dengan UUID sama ditolak. Receipt menyimpan revision permintaan asli dan revision hasil aktual, sehingga keberhasilan setelah aktivitas unrelated tetap bisa dikonfirmasi oleh satu GET receipt existing.
- Proof tidak disimpan sebagai perbaikan historis, tidak ada GET backfill/auto Sync atau perubahan approval/status/paid/PID/volume history.

### Optimasi dan batas pengujian

ProjectDraftSyncVersion mengelompokkan loaded graph sekali ke map PP→BA KH, BA KH→SPK, term/SPK dan parent/descendant. Penandatanganan memakai canonical key order; urutan list tetap dipertahankan. Verifikasi saat command hanya membaca target dari graph terkunci. **Tidak ada query SQL tambahan**, endpoint/schema/migration/poller/dependency/worker baru atau perubahan APP_KEY.

Fixture Sync setelah aktivitas unrelated kedua unit memerlukan68HTTPquery. Fixture Sync26item fullscope tetap69query/satu batch. Ini fixture berbeda, bukan klaim penurunan69→68. Pembuatan proof100PP×500barisBOQ diukur terpisah dalam audit, tanpa SQL; ini bukan benchmark latency aaPanel. Regresi500BOQ59/500BARP50/detail13/full20PP353/incremental8 dipertahankan.

QA mencakup actual HTTP SQLite`:memory:` kedua unit, revision unrelated, target berubah dengan revision lama maupun terbaru, actor/workspace/target/roworder/payee binding, malformed marker, future/missing proof, perintah biasa tetap strict, receipt expected/result/replay/body conflict, proof tidak tersimpan pada SQL dokumen, source nonmutation dan zero-query helper. Alur revisi Operation tetap diuji bersama riwayat SQL lama; skenario test kini memuat ulang sumber setelah penyimpanan target tambahan, tidak melemahkan guard.

Browser actualReactApp/API **mock**: Konstruksi oneSync setelah globalrevision unrelated; Operation conflict409 mempertahankan volume lokal8, TIDAKreload tidak mengubah isian, YAreload mengambil volume tersimpan10 dengan satuGET/noPOST, edit8+Sync eksplisit membuka BA KH yang sama.375/768/1440×teranggelap,0JSerror/rootOverflow. Test browser tidak membuktikan kondisi request/database produksi. [Hasil angka lengkap](qa/pp-sync-conflict-20261201.json).

Deploy source **termasuk app/Services/ProjectDraftSyncVersion.php**, build/checkassets dan cacheclear Laravel/site OPcache oleh operator bila diperlukan. Tanpa migration baru atau restart worker khusus. Agen tidak mengakses/mengubah PP produksi yang disebut pengguna, activeits/env/worker/server/Dompis, commit/push/deploy. Tidak ada physicalMySQL/aaPanel/load/concurrency/realworker/newWordPDF claim. Batas respons120sSync dan one30sreceiptGET tetap seperti koreksi sebelumnya.

## 1 Desember 2026 — Sync lambat dan respons belum dapat dipastikan

Pengguna mengonfirmasi kasus terjadi di aaPanel. Pesan timeout berarti browser tidak menerima konfirmasi tepat waktu; transaksi PHP/MySQL mungkin tetap berjalan atau sudah commit. Isi permintaan, log durasi, wait lock dan konfigurasi server belum diperiksa, sehingga penyebab persis latency produksi belum dapat dipastikan.

Ditemukan biaya perhitungan lokal: pemeriksaan kesepakatan, referensi PP, assert ledger akhir dan proyeksi saldo relasional memanggil ledger berulang per komponen. Setiap panggilan lama kembali menelusuri proyek/BA KH/baris/SPK/realisasi/pelepasan. `VolumeLedgerSnapshot` sekarang membuat indeks read-only dari data yang sudah dimuat, lalu menghitung saldo setiap root/exclude-deal sekali dalam fase tersebut. Cache hasil dibatasi root aktif; objek baru dibuat setelah mutasi, bukan disimpan lintas request/worker. Tetap memeriksa seluruh root yang sebelumnya diperiksa.

Hasilnya mempertahankan rumus lama: total/reserved/committed/accepted/available, pengecualian BA KH sendiri, reservasi alokasi lanjutan yang belum ditugaskan, SPK Sah pertama yang sama, status realisasi, penjumlahan pelepasan serta pembulatan historis tiga desimal per SPK. Helper tidak membaca/menulis SQL dan tidak mengubah harga, tagihan, PID, status, persetujuan atau riwayat. Metode ledger lama dipertahankan sebagai pembanding pengujian dan untuk pemanggil lain.

Perubahan penanganan respons:

- **Sync eksplisit** `saveProjectBundle(input, false, true)` menunggu respons browser maksimal **120 detik**. Simpan draf PP biasa tetap60detik dan command lain20detik.
- Isian dan tombol tetap diblokir dari klik simpan ganda selama pending, dengan teks **Menyinkronkan…** / menunggu konfirmasi server.
- Jika respons timeout/network/5xx/tidak terbaca, tetap hanya ada **satu GET state maksimal30detik** dengan UUID permintaan asli dan exact PP. Server/client harus membuktikan receipt committed milik actor/workspace/command/PP/revisi yang sama. Ini mekanisme yang sudah ada, kini turut diuji eksplisit untuk flag Sync.
- Jika proof valid, gunakan state canonical PP/BA KH/SPK dan lanjut sebagai sukses. Jika proof tidak tersedia, form tetap disimpan di browser dan error belum-pasti tetap ditampilkan. Tidak ada POST retry otomatis, status sukses rekaan, atau sukses hanya karena nomor PP ada.

### Hasil uji

| Pengukuran | Sebelum | Sesudah |
| --- | ---: | ---: |
| CPU fixture20PP ×200baris,8.000saldo | 1.088,285 ms | 8,455 ms |
| HTTP Sync26item, Konstruksi/Operation | 69query | 69query |
| Batch komponen Sync26item | 1 | 1 |

Angka CPU berasal dari pemanggilan perhitungan ledger pada fixture sintetis, termasuk pembuatan indeks baru. Hasil array strict sama; ini **bukan** pengukuran durasi HTTP/aaPanel dan bukan klaim request server 128 kali lebih cepat. Optimasi mengurangi penelusuran graph, bukan menghapus query/guard. Focus run terpisah menghasilkan1098,453→6,581ms; variasi timing normal dan test tidak mensyaratkan rasio waktu tertentu.

Fullbackend **587tes/18.371assertions**,127,639s146,50MB/process512M/XAMPP8.2.4/SQLite`:memory:` dan fake disk dengan guard aktif. Focusparity+Sync **9tes/516assertions**,3,866s70,50MB. Frontend **536tes**0fail/skip,5092,85ms. TypeScript/Vite/build, checkassets54manifestrefs45preloads×3profil, Pint dan diffcheck lulus. Parity meliputi enam skenario, setiap root/baris/komponen/excludeDeal, alokasi lanjutan, actuals/releases pecahan historis, urutan pembulatan, nonmutasi, pembuatan ulang setelah perubahan dan cache pindah root.

Uji HTTP Sync keduaunit mempertahankan UUID/nomor/rollback/scope dan memeriksa konfirmasi receipt flagtrue; replay UUID sama dengan flagSyncdiubah ditolak409. Tes transport mempercepat timer120s menjadi0 untuk menyimulasikan abort, membuktikan satuPOST+satuGET, proofvalidsuccess atau missingprooferror+draftretained; ini bukan uji tunggu120s nyata. Browser actualReactApp/API **mock**: Konstruksi disimulasikan504 setelah commit→satuGETvalid→BAKHyangsama; Operation respons normal;375/768/1440teranggelap,0JSerror/overflow/screenshotinspected.

### Penerapan di server

Deploy source PHP **termasuk** `app/Services/VolumeLedgerSnapshot.php`, TS dan hasil build/manifest yang sesuai. Setelah pull dari folder `/www/wwwroot/itsy`, operator dapat menjalankan:

```sh
runuser -u www -- /www/server/php/84/bin/php artisan optimize:clear
npm run build
npm run check:assets
```

Build boleh dilakukan pada lingkungan build biasa dan seluruh hasilnya diterapkan bersama manifest. Muat ulang browser; bila OPcache situs tidak memeriksa perubahan source, operator reload PHP situs melalui aaPanel. **Tidak ada migration baru atau restart worker khusus**. Tidak menjalankan perintah server melalui agen.

Batas120detik ini milik browser, tidak mengubah PHP-FPM/Nginx/proxy server. Jika setelah deployment masih timeout, diperlukan durasi request/status HTTP dan error log tersanitasi terbaru untuk membedakan wait lock, proses PHP/SQL, ukuran respons atau gateway timeout. Jangan menghapus draf/relasi/riwayat atau menjalankan migration:fresh/seed/reset. Tidak ada liveits/env/worker/server/Dompis write, physicalMySQL/aaPanel/load/concurrency/realworker/newWordPDF test. [Audit](qa/pp-sync-timeout-20261201.json).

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
