# Timeout simpan, pengajuan dan approval — 2 Desember 2026

Pengguna melaporkan timeout berulang di aaPanel pada approval, pengajuan dan simpan draf; durasi aktual belum dihitung. Agen tidak mengakses server, log produksi, database aktif `its`, `.env`, worker atau Dompis. Penyebab latency produksi belum diprofilkan. Pemeriksaan kode membuktikan batas browser20detik untuk approval/pengajuan dan penulisan ulang seluruh payload aktivitas pada setiap transaksi; keduanya diperbaiki dan diuji lokal.

## Perilaku aplikasi

| Proses | Batas respons browser | Jika respons terputus |
| --- | --- | --- |
| Simpan draf PP | 60 detik, tetap | Satu GET bukti simpan PP existing, maksimal30detik |
| Sync Draf BA KH eksplisit | 120 detik, tetap | Satu GET bukti simpan PP existing, maksimal30detik |
| Command simpan/pengajuan/approval yang didukung | 60 detik, sebelumnya20 | Satu GET bukti transaksi persis, maksimal30detik |
| Unggah scan dan command lain di luar daftar | Batas existing, tidak diubah | Penanganan existing |

Command yang didukung: saveProject/saveProjectBundle, submitProjectBundle, decideProject, saveDeal, saveSpk/saveSpkFinance, saveTerm/submitFinanceTerm, decide/decideFinancePayment, attestBarp/prepareBapp, attestBapp, settleFinancePayment, recordApm/recordPayment/updatePaymentApm. Perintah internal Finance/kasbon, bulk import dan upload memakai endpoint serta transport existing; perbaikan ini tidak mengubah batasnya.

Timeout, jaringan terputus, HTTP5xx atau respons sukses yang tidak dapat dibaca hanya dikonfirmasi bila ada bukti transaksi committed yang cocok. Aplikasi menampilkan **Memeriksa hasil proses di server…** selama pemeriksaan. Bukti harus cocok dengan UUID permintaan asli, akun, workspace, command, dokumen/collection, revision permintaan dan revision hasil. Dokumen masih harus berada dalam akses Branch/unit/Region aktif akun. Keberadaan PP/status Approve saja tidak cukup. Tidak ada pengiriman ulang POST, pengambilan keputusan otomatis atau pengubahan status lewat GET.

Jika terbukti committed, aplikasi memakai state authorized terbaru dan menyelesaikan proses tanpa false timeout. Jika bukti hilang/tidak cocok/belum committed atau pembacaan gagal, isian/catatan lokal dipertahankan dan pengguna tetap diminta memeriksa status sebelum mengirim ulang. HTTP4xx yang diketahui ditolak tidak dapat dikonfirmasi sebagai sukses. Footer tidak lagi menulis Tersimpan saat hasil belum terkonfirmasi.

## Bukti transaksi tanpa migration

`WorkflowCommandReceipt` menyimpan maksimal64 bukti non-PII terakhir pada key server-only `_commandReceipts` di `workflow_metadata.metadata` existing, dalam transaksi yang sama dengan dokumen, revision, audit dan durable `command_receipts`. Isinya hanya UUID/command/collection/ID internal akun-workspace-dokumen, revision dan hash; tidak menyimpan args, nama, NIK, rekening, catatan atau file. Field dibuang sebelum DTO/boot/backup browser, tidak masuk localStorage, bukan salinan data bisnis.

GET state existing menerima alternatif parameter `request_id,command,document_id,expected_revision`; klien PP draf/Sync tetap memakai kontrak lama `request_id,project_id`. Recovery membutuhkan satu lookup terindeks request_uuid pada receipt SQL dan menggunakan metadata yang memang sudah dibaca; tidak menambah query per baris/dokumen. Helper hilang/tergusur64aktivitas memberi confirmation null, tanpa menghapus durable receipt atau riwayat. Permintaan lama sebelum pembaruan tidak dibackfill. Konfirmasi draf tetap mensyaratkan marker simpan terbaru pada PP, termasuk melalui kontrak GET generik; draf yang superseded tidak dikonfirmasi.

Bukti baru juga mengikat replay ke actor+target+hash isi asli; UUID sama dengan isi/target berbeda409. Hash baru mengurutkan key objek tanpa mengurutkan list, sehingga pertukaran decision/note tidak menjadi replay yang sah. Hash kebijakan budgeting/Mandor lama dipertahankan untuk kompatibilitas; hash konfirmasi dihitung terpisah pada command yang didukung. Legacy replay tanpa marker tetap melewati pemeriksaan existing dan tidak mendapat konfirmasi otomatis baru.

## Optimasi transaksi dan aktivitas

- Simpan/approve/replay memproses seluruh guard otorisasi, bisnis, Mandor/private files, Head/Cancel, approval berurutan, BOQ/KHS/PID, volume dan FK serta audit/receipt di transaksi existing. Tidak mengurangi root yang divalidasi dan tidak mengubah money, paid, file snapshot, approval history atau nomor dokumen.
- Payload respons difilter dan proof versi paket dibuat setelah transaksi milik command selesai, memakai snapshot hasil yang sudah dihitung. Replay memakai graph yang sudah dibaca; tidak memuat graph kedua hanya untuk membentuk respons. Pemanggil private yang mempunyai transaksi luar tetap memegang transaksinya sesuai desain existing. Pemeriksaan payload yang gagal setelah commit tidak dapat membatalkan transaksi yang sudah committed; receipt dapat membuktikan hasilnya secara terpisah.
- Normalnya aktivitas baru ditambahkan di depan daftar lama. `writeEvents` memverifikasi seluruh suffix lama masih identik, menaikkan posisi existing sekali dalam SQL, lalu upsert hanya payload baru dalam batch100. Tidak ada truncation/deletion riwayat. Event tak berubah→nol penulisan event. Perubahan/reordering history/aktivasi penuh memakai fallback penuh existing; kegagalan transaksi mengembalikan posisi dan event baru sekaligus.
- Pada fixture5000event, history SQL **51→2**, string binding **3.677.998→254byte**. Ini biaya penulisan event, bukan seluruh query HTTP atau pengukuran throughput aaPanel. Untuk history kecil sebelumnya satu upsert, normal prepend kini satu shift+upsert, sehingga bisa bertambah satu SQL pendek; pengurangan payload dan batch nyata terlihat saat history membesar. Pembacaan graph, audit hash lengkap, payload HTTP dan otorisasi tetap dipertahankan, belum menjadi incremental graph protocol.

## Diagnosis server setelah deploy

Source menambahkan `Server-Timing` pada respons command sukses dan log **Area3 slow workflow command** bila waktu service mencapai5detik. Fase: lock/load/validation/domain/persist/commit/response, total service dan sql. Tidak memakai query log, listener per-request atau binding SQL; hanya angka, command dan UUID. Waktu sql overlap dengan fase, jangan dijumlahkan lagi. Total service tidak mencakup seluruh controller validation, JSON encoding, jaringan/proxy maupun antrean PHP sebelum aplikasi dijalankan. `committed` hanya true bila transaksi luar sudah selesai saat dicatat; private nested transaction dapat belum committed. Tes threshold log memakai waktu sintetis, bukan menunggu server lambat sungguhan.

Sesudah source lengkap dipush/pull, operator menjalankan dari `/www/wwwroot/itsy`:

```sh
npm run build
npm run check:assets
/www/server/php/84/bin/php artisan optimize:clear
```

Path PHP84 mengikuti informasi server yang diberikan pengguna. Pastikan `app/Services/WorkflowCommandReceipt.php` dan `WorkflowCommandTiming.php` ikut deploy. Tidak ada migration, `.env`, worker baru atau restart worker khusus yang diwajibkan oleh perubahan HTTP ini. Agen tidak menjalankan perintah di server. Restart worker existing dapat mengikuti prosedur deployment operasional aplikasi, bukan syarat untuk respons HTTP baru ini.

Jika masih lambat sesudah deployment, salin hanya baris diagnosis baru berikut dari terminal aplikasi:

```sh
grep 'Area3 slow workflow command' storage/logs/laravel.log | tail -n 5
```

Jika total service cepat tetapi respons browser tetap terlambat, periksa durasi Network/proxy/PHP-FPM berdasarkan bukti server sebelum mengubah limit konfigurasinya. Patch ini tidak mengubah konfigurasi PHP-FPM/Nginx atau melemahkan lock/validasi agar request lolos.

## Pengujian dan batas

**608 tes backend/28.865 assertions dan 544 tes frontend lulus.** Build TypeScript/Vite, pemeriksaan54referensi/45preload×3profil, Pint dan diffcheck lulus. Focused konfirmasi16tes/237assertions; fixture event2tes/10.009assertions. Hasil final dicatat pada [audit QA](qa/workflow-timeout-20261202.json). HTTP backend memakai SQLite`:memory:` dan disk fiktif, dengan pengujian replay/rollback/scope/receipt serta seluruh regresi workflow. Browser menjalankan React aktual dengan API mock/data buatan:504sesudah commit→satuGETkonfirmasi, bukti hilang→catatan tetap dan status tidak dianggap berhasil, kedua unit dan tiga lebar/dua tema. Ini bukan bukti eksekusi MySQL/aaPanel, latency server, beban serentak, Telegram/worker aktual, atau render DOCX/PDF baru.
