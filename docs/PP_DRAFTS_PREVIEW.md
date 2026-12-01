# Draft PP, cap preview dan penghapusan batas BOP — 5 November 2026

## 1 Desember 2026 — Sync boleh melewati revisi global hanya dengan bukti paket yang sama

[PP_DRAFT_SYNC.md](PP_DRAFT_SYNC.md#1-desember-2026--konflik-revisi-saat-sync-draf-ba-kh) menambahkan pengecualian sangatterbatas terhadap aturan existing-edit strictrevision: explicitrootDraftbundleSync dengan proofHMACserver yangmembuktikan exactPP+BAKH+SPKbelumberubah boleh memakai revisionworkspacelebihlama. Tidak berlakuuntuksimpanbiasa/submit/approval/continuation/futurerevision/tanpaproof. Targetberubah tetapditahan meskipun clientglobalrevisionterbaru; actualcurrentguards dan rawUUIDreceipt tetap. Editor menyimpan proofawal bersama cache, refreshglobaltidakmenggantinya; **Muat ulang isian PP →YA** mengganti form dari server secara eksplisit. No newSQL/schema/API/migration/worker/poller/livewrites; source+helper+build/checkassets/cacheclear. Batas120sSync/60sDraft/one30sreceiptGET tetap.

## 1 Desember 2026 — Batas waktu khusus Sync dan optimasi ledger

[PP_DRAFT_SYNC.md](PP_DRAFT_SYNC.md#1-desember-2026--sync-lambat-dan-respons-belum-dapat-dipastikan) menggantikan batas60detik **hanya** untuk saveProjectBundle(input,false,true): browser menunggu120detik, drafPPbiasa tetap60detik/commandlain20detik. SatuGETstate30detik dengan UUID/PP/aktor/revisi committed existing tetap, tanpa autoPOSTretry atau sukses hanya karena PP ada. Tidak ada perubahanreceiptserver,source,approval/status/paid/PID. Perhitunganledger memakai indeksreadonlyperfase dengan hasilparity, tanpa menurunkan validasi atau SQLbaru. Dokumen/dataaktif tidakdisentuh; source+helper+build/checkassets/operatorcacheclear, tanpa migration/workerrestart.

## 30 November 2026 — Explicit Sync supersedes Draft-only reference handling

[PP_DRAFT_SYNC.md](PP_DRAFT_SYNC.md) is the current rule for explicit editable package synchronization. After relevant PP edits, reuse exact saved Draft BA KH/SPK via Simpan & Sync Draf BA KH or Sync Draf BA KH; keep UUIDs/numbers/private payee snapshots. Full planned quantities follow new full quantities; valid manual scope/prices remain, excess needs review+valid BA KH Save before submit. Atomic source/children update is validated before existing reference/ledger checks. Normal save does not silently rewrite children and GET never syncs.

The older blanket child-reference removal restriction below is superseded **only** for explicit safe Draft sync. Persisted movement/release/actual/payment references still block physical deletion with422/fullrollback; no FKdisable/cascade/history deletion. Pending/Sah/Terbit/downstream/ambiguous packages stay protected. ExistingnewDraft concurrency/response-loss receipt recovery and legacyflow rules remain. Source+build/checkassets, no newmigration/workerrestart. [QA](qa/pp-draft-sync-20261130.json).

## 26 November 2026 — Server Error PP: komponen BOQ sudah dirujuk BA KH

Log aaPanel yang dikirim pengguna menunjukkan **MySQL1451/a3_fk_037**: `contract_components.boq_component_id` masih merujuk `boq_components.id_boq_component` yang hendak dihapus oleh `RelationalWorkflowStore::projectChildren`. Ini bukti penyebab SQL500; bukan error validasi Header. Tombol **Validasi** memeriksa formulir di browser, sedangkan **Simpan & Lanjut BA KH** menjalankan saveProjectBundle(false) dan baru membuka BA KH setelah konfirmasi penyimpanan server.

Skenario lokal yang dapat direproduksi: unggah ulang workbook yang sama menghasilkan UUIDbaris baru; BA KH/SPK tersimpan masih menunjuk UUIDkomponen lama. Permintaan server asli/isi workbook tidak diakses, sehingga pemicu uploadulang pada insiden server adalah penjelasan yang cocok dengan reproduksi, bukan hasil membaca payload produksi.

### Koreksi

- Pada rootPP yang masih boleh diedit, item dengan **ID KHS persis sama pada PP tersimpan yang sama** mempertahankan IDbaris lama meskipun urutanExcel/UUIDupload berubah. Tidak mencocokkan nama, kode bebas, posisi, siblingPID atau PP lain. ID tersimpan yang dipakai untuk KHSberbeda ditolak.
- Remap hanya referensi **draf saat ini**: Mandor.rowId, Material.sourceRowId dan excludedMaterialRowIds. Harga, volume dan materialmanual tetap; provenancefilebaru tetap berasal dari manifest server. Frontend menstabilkanID sebelum applyBudgetPlan agar harga Mandor tidak reset; server memeriksa lagi di dalam transaksi existing. BOQimport asli/manifest tidak ditulis ulang.
- Item/komponen yang masih dipakai BA KH/SPK atau alokasiPP-lanjutan tidak boleh dihapus. Volume roottidak boleh lebih kecil dari penggunaan menurut ledgerexisting, termasuk saatBOQberstatusReview. Ketentuan ini memakai hitunganledger/reservasi/committed/accepted/releaseexisting, bukan pelepasan atau saldo baru.
- Sebelum SQLprune benar-benar menghapus baris, referensi tersimpan pada kontrak, volume_movements dan volume_releases diperiksa bila ada calonhapus. Referensi yang tidak terlihat di graph pun ditahan422, sehingga riwayatSQL tidak hilang dan FK tidak perlu dimatikan. Seluruh header/rincian/nomor/revisi/audit/receipt kembali seperti semula bila ditolak.
- Item belum dipakai dan tanpa riwayat tetap boleh dihapus. Tidak ada cascade, hapusBAKH/SPK, resetworkflow, reassigncontractcomponent, backfill, atau perbaikan SQLlangsung pada data aktif. DokumenSah/pembayaran/private/PIDledger tidak disentuh oleh GET atau correctionhistoris.
- Validasi di editor kini memakai guardreferensi yang sama. PenggantianBOQvalid tetap dapat **Simpan & Lanjut BA KH**; penghapusanitemterpakai menampilkan alasan dan isian tetap di editor.

Jika sesudahpenerapan masih terlihat pesan “Item BOQ masih digunakan…”, gunakan kembali item/komponen BOQ tersimpan yang dirujukdokumen. Jangan menghapusrelasi SQL untuk memaksa lanjut. Bila perbedaanhanyaIDakibatuploadulangitemKHSsama, sistem menstabilkanotomatis. KondisiSQLhistoris yang tidak sesuai graph ditahan untuk pemeriksaanterpisah, tidak diperbaiki diam-diam.

### Uji dan optimasi

Full **567PHP/17559assertions**, focused29/450(5.007s/68.50MB), **510frontend**, TypeScript/Vite/aset53refs44preloads×3/Pint/diffcheck lulus. Actualqueued workbook26baris di keduaunit →BAKH/SPK →realreupload/reverseorder →save200/replay, IDkomponen dan snapshotBAKH/SPK sama;61HTTPquery. Normalnew26BOQ tetap64HTTP, receipt18vs17,500BOQ59/500BARP50/detail13 tetap. Helpers memakai Map/arrayindex dan graphloaded tanpaSQLperrow.0SQLtambahan untukjalurnormal tanpa calonprune; palingbanyak3EXISTS saat ada kandidatkomponenhapus.

Tests memastikan usedremoval/rebindID/qtybelowused422/atomicrollback, unusedremovalvalid, FK benar-benaraktif dan directSQLdeleteyangdirujuktetapgagal, referensitersimpan diluargraftidakdihapus; editablebudgetremap preservesprices/manual/exclusion. ActualApp/browser **API mock**,4casesKonstruksi/Operation: sameitems→Valid→onePOST→BAKH, removedused→Validasiwarning/0POST/editorretained;375/768/1440/lightdark nooverflow,0JSerror. Screenshotinspected. Datauji sintetisSQLite`:memory:`/fakedisk, bukan bukti fisikMySQL/server/aaPanel/load atau renderWordPDFbaru. [Audit](qa/pp-boq-reference-20261126.json).

### Penerapan server

Deploy sourcePHP baru **beserta** hasilbuild/manifest yangsesuai. Dari `/www/wwwroot/itsy` setelahpullkode:

```sh
runuser -u www -- /www/server/php/84/bin/php artisan optimize:clear
npm run build
npm run check:assets
```

Build boleh dilakukan di lingkunganbuild yang biasa digunakan lalu seluruh public/build diterapkanbersama. Reload browser. Jika OPcache situs tidak memeriksa perubahanfile, reload layananPHP situs melaluiaaPanel. **Tidak ada migrationbaru atau restartworker khusus koreksi ini.** Jangan migrate:fresh/seed/reset, mematikanFK, mengubah `.env`/APP_KEY atau menghapus kontrak. Agen tidak menjalankan perintah pada server/dataits aktif.

## 25 November 2026 — Bukti committed harus terikat ke PP yang disimpan

Receipt aktor/workspace + PPvisible ternyata belum membuktikan target; regresi crossPP gagal sebelum koreksi. Explicit saveDraft kini menyimpan `draftSaveReceipt` server-owned pada exactPP JSON, satu transaksi dengan data/revisi/audit/receipt. Marker client dibuang, trusted prior marker dipertahankan, raw payload hash dihitung sekali. Recovery GET existing mengharuskan UUID/PP/aktor/perintah/expected+resultrevision sama dengan receipt committed; scope tetap diperiksa. Marker replay terkini wajib sama payload, changedbody409.0newSQL/schema/migration/API/poller, recovery18vs17queries tetap.

Hanya bukti draf terakhir perPP disimpan; marker hilang/legacy atau superseded tidak otomatis dikonfirmasi saat respons tidak pasti. Form tetap tersedia, tidak retryPOST/UUIDbaru/GETwrite/backfill. Respons save normal tetap bekerja; PP historis tidak perlu diajukan ulang. Tidak menyentuh status, riwayat, nominal, persetujuan atau private/paid. Full528PHP/491frontend, real smallMariaDB + browsermock5savecases lulus; server latency belum diprofiling. [Audit dan penerapan](RUNTIME_SAFETY_AUDIT.md).

## 24 November 2026 — Draf sudah tersimpan tetapi respons terlampau lama

Pengguna melaporkan timeout saat Simpan Draft, lalu PP terlihat tersimpan setelah Muat Ulang Data. Kode sebelumnya menghentikan request setelah20detik, membaca state selama5detik dan tetap selalu melempar error meskipun transaksi sudah selesai. Abort browser tidak membatalkan transaksi PHP/MySQL yang sudah berjalan. Penyebab latency server persis belum diprofiling; laporan pengguna dan reproduksi transport mendukung respons terlambat/hilang, bukan bukti PP tidak disimpan.

Koreksi berlaku untuk `saveProject`/`saveProjectBundle` dengan submitfalse: batas respons **60detik**. Selama proses tombol **Menyimpan draf…** dan status menunggu konfirmasi tampil; duplikasi klik tetap diblokir. Command lain/scan tetap memakai20detik. Setelah timeout/network/5xx atau respons sukses tidak dapat dibaca, aplikasi melakukan **satu GET state** maksimal30detik dengan `request_id` asli dan `project_id` yang sedang disimpan, credentials same-origin dan cache no-store. Tidak mengulang POST, membuat UUID baru otomatis, atau menambah poller.

Endpoint state existing membaca metadata `command_receipts` yang sudah commit, melalui unique request_uuid + actual actor + workspace aggregate + command PP-save. Konfirmasi hanya diberikan bila target PP ada dalam state yang saat ini diizinkan Branch/unit akun. Tidak mengembalikan hash audit, actor identity, PII baru atau receipt pengguna lain. Bila receipt sudah lebih baru daripada workspace saat awal GET, metadata runtime diambil ulang sebelum membangun satu payload (tanpa archive). GET biasa tanpa parameter tidak mendapat query receipt/field konfirmasi tambahan. Proof memakai nonce request asli; browser juga mencocokkan command, exact PP, expected_revision, resulting_revision positif dalam rentang state dan keberadaan target pada state authorized. **Keberadaan PP saja tidak dianggap bukti simpan input terbaru**.

Jika terbukti tersimpan, promise penyimpanan awal selesai sebagai sukses memakai state canonical, cache draf baru dibersihkan lalu navigasi normal. Jika receipt tidak ada/berbeda, state terlalu lama, akses berubah, atau pembacaan gagal, hasil tetap belum pasti dan input tidak dihapus. Error untuk kedua alias PP kini tetap di editor, tidak mengirim navigasi error global. Validasi4xx tetap error nyata, bukan dikonversi menjadi sukses. Satu pemeriksaan terbatas ini tidak menjamin transaksi yang belum selesai saat diperiksa dapat dikonfirmasi; aplikasi tetap jujur pada kondisi tidak pasti.

Optimasi backend: root Draft yang benar-benar baru belum mempunyai saldo komponen sebelumnya. `PrototypeWorkspaceService` tidak lagi membaca seluruh volume_balances workspace sebelum/sesudah command hanya untuk menghitung perpindahan saldo lama yang tidak mungkin ada. Proyeksi SQL/canonical balance source existing tetap berjalan, saldo BOQ baru tetap dibuat, dan audit transisi untuk edit/submission/approval/payment/release/continuation tetap. Tidak ada release/approval/paid/reservation rekaan atau perubahan data lama. Empat queued26BOQ fixture turun **66→64HTTPquery**; state biasa17/konfirmasi18query pada fixture, hanya satu indexed receipt SELECT tambahan saat recovery. Ini bukan ukuran waktu aaPanel/MySQL produksi.

### Penerapan kode timeout terbaru

Setelah source terbaru di-push/pull ke server, jalankan dari `/www/wwwroot/itsy`:

```bash
runuser -u www -- /www/server/php/84/bin/php artisan optimize:clear
npm run build
npm run check:assets
```

Build dapat dilakukan di lingkungan build/deploy yang biasa digunakan lalu seluruh aset hasil build diterapkan bersama manifest-nya. Muat ulang halaman browser setelah deployment. Tidak ada migration baru, ENV/queue setting atau worker baru/restart khusus koreksi ini. Bila OPcache PHP situs tidak memeriksa perubahan file, operator muat ulang PHP situs melalui aaPanel. Agen belum push/deploy atau mengubah activeits/server/env/worker/Dompis. Tidak mengubah status/revision SQL atau mengirim ulang draf secara otomatis. [QA dan batas](qa/pp-save-confirmation-20261124.json). Bagian sebelumnya berikut merupakan riwayat koreksi konflik409; instruksi “tidak perlu build” di bagian itu hanya berlaku untuk koreksi PHP terdahulu.

## 24 November 2026 — Konflik revisi pada PP baru setelah upload BOQ

Pengguna mengonfirmasi error di server hanya pada PP baru: Header lengkap + upload BOQ lalu Simpan Draft ditolak409 “Data berubah di tab lain”, meskipun refresh. Diagnosis kode menemukan revision global untuk satu workspace bersama: aktivitas dokumen/settings pengguna lain selama form terbuka mengubah angka tersebut. BOQ queue sendiri tidak menaikkan revision; proses upload yang lama memperbesar kesempatan terjadi aktivitas lain. Reproduksi HTTP lokal berhasil: real queued workbook26baris selesai pada revision0, akun lain menyimpan perubahan revision1, lalu PP baru memakai revision0 ditolak. Ini bukti bug lokal; tidak membaca request/log/database server sehingga penyebab persis insiden server belum dikonfirmasi.

Koreksi `PrototypeWorkspaceService::canCreateDraftAtCurrentRevision` hanya mengizinkan penambahan root Draft v3 yang **ID-nya belum ada dalam full graph terkunci**: command saveProject/saveProjectBundle, submitfalse, rootId=id, parent/sourceBapp/allocations kosong, dan revision permintaan lebih lama (bukan masa depan). Semua authorization sudah diperiksa sebelum pengecualian; domain tetap membangun PP dari data server terkini, memberi nomor dari counter terkunci, membaca ulang manifest BOQ/KHS, memeriksa PID/unit/Branch dan menyimpan audit/receipt/ledger atomik. Tidak mengganti state server dengan state browser, tidak merge input ke PP existing, tidak retry POST otomatis, dan tidak menyetujui paket. Input Header+BOQ milik Admin tetap dipakai sebagaimana save normal.

Existing/colliding PP ID, edit/revisi, pengajuan/approval/pembayaran, continuation dan command lain tetap memerlukan revision sama. Future revision tetap409. Retry UUID sama tetap satu perubahan; actor/payload guard budget existing menolak replay berbeda. Receipt mempertahankan expected_revision asli dan resulting_revision nyata, sehingga loncatan akibat aktivitas lain tetap dapat diaudit. Laravel menerima integer string tanpa mengubah tipe PHP; controller sekarang mengubah revision yang sudah tervalidasi menjadi int sebelum strict comparison. String angka dengan nilai sama tidak lagi menghasilkan konflik palsu; nilai berbeda tetap409. Ini koreksi tipe input, bukan melemahkan revision guard.

Performa: pengecekan ID menggunakan graph yang sudah dimuat untuk command, tanpa SELECT/API/schema/index/dependency/poller baru. Empat fixture queued26BOQ (Construction/Operation × dua alias command) masing-masing66queryHTTP; bukan tambahan66query untuk guard, bukan benchmark server. Semua harga BOQ hasil upload dan nomor diambil dari current source, tidak dari harga/previewNo yang dikirim klien. UI/Word/print/approval template tidak berubah.

### Penerapan perbaikan

Setelah kode di-push dan di-pull ke server, dari `/www/wwwroot/itsy` jalankan dengan PHP situs84:

```bash
runuser -u www -- /www/server/php/84/bin/php artisan optimize:clear
```

Lalu muat ulang halaman dan coba simpan PP baru. Tidak ada migration baru, build aset atau restart upload worker khusus koreksi ini. Bila PHP-FPM memakai OPcache yang tidak memeriksa perubahan file, muat ulang layanan PHP situs melalui aaPanel agar kode PHP terbaru digunakan. Tidak menjalankan restart/config/cache/server writes melalui agen. Jangan mengubah revision/status SQL atau menghapus BOQ/draf untuk melewati konflik. Bila setelah penerapan masih409 pada PP baru, periksa command/revision dan exact ID collision dari request/respons tersanitasi, bukan mengirim isi BOQ/PII/token. PP lama/budget/paid/history tidak dibackfill. [Bukti pengujian dan batas](qa/pp-draft-concurrency-20261124.json).

## Pembaruan 13 November 2026 — Word PP dan PDF tidak kosong

Preview PP menyediakan native editable DOCX dari seluruh isi yang ditampilkan, dengan konfirmasi dan kolom TTD kosong. CSS cetak kini menjaga ancestor modal dokumen agar preview di editor/main-shell/nested review tidak ikut tersembunyi. PP-only A4 portrait, approval/status/tanggal/penyimpanan tetap. [Perilaku dan verifikasi Word/PDF](PP_WORD_PRINT.md).

## Pembaruan 13 November 2026 — Baris EVP tetap

Tabel penutup kini menambahkan **Disetujui Oleh: I GEDE WAHYU DANYNDRA / 730371 / EVP Area Jawa Bali** setelah baris akun. Form Disetujui otomatis; preview APPROVED/Persetujuan otomatis selalu ada sebagai penanda administratif, terpisah dari lima keputusan akun. Tanggal referensi satu hari sebelum BA KH valid tersimpan paling awal milik exact PP (termasuk Draft tersimpan); kosong bila belum ada. Saat cetak sel TTD tetap kosong. Tidak ada perubahan keputusan/tanggal approval/SQL/migration. Aturan empat baris dan cap dari akun di bawah tetap berlaku pada baris akun; penanda EVP adalah tambahan yang diminta pengguna. [Rincian dan arsitektur/query](PP_EVP_SIGNATORY.md).

## Pembaruan terkini — 9 November 2026

PP baru dimulai **1. Header PP → 2. BOQ Plan**. Pada PP induk v3 yang masih editable, harga langsung mengikuti KHS SQL tanpa alasan/konfirmasi selisih; Header Total Nilai baca saja dan dihitung dari BOQ, Rp0 sebelum upload. Header lengkap cukup untuk draf; pengajuan tetap perlu BOQ/nilai positif dan seluruh persyaratan. Dokumen terkunci/v1/v2 serta alokasi lanjutan tetap dipertahankan. Migration CHECK draf Rp0 telah disiapkan, belum diterapkan agen pada its aktif. [Perilaku, migration, arsitektur/query dan bukti](PP_HEADER_BOQ_KHS.md). Penjelasan lama di bawah tetap menjadi catatan historis bila berbeda.


Pembaruan 6 November: approver keempat PP/Pembayaran baru menjadi **Mgr Project Support**; penutup PP baru memakai empat jabatan baku. Assignment/keputusan Business Support historis tetap berlaku. Aturan terkini: [PROJECT_SUPPORT_APPROVAL](PROJECT_SUPPORT_APPROVAL.md). Penjelasan sebelumnya di bawah bersifat historis bila berbeda.

## Simpan Draft dengan Header lengkap

PP baru mempunyai form bersih setiap kali dibuka. Isilah ID Project, Branch aktif sesuai akses akun, Unit Kerja, Nama Kegiatan, Total Nilai positif dan Saat Penggunaan yang valid. No PP diberikan server saat simpan pertama. Pilihan **Isi Header PP** tersedia dari langkah BOQ kosong; Header dapat dibuka tanpa BOQ.

**Simpan Draft** tidak lagi memerlukan BOQ, risiko, jadwal lengkap atau kelima approver. Server menyusun lima tahap jadwal dengan HK nol untuk bagian yang belum diisi; HK yang sudah valid tetap dipertahankan. Input negatif, presisi berlebih atau nilai BOQ/anggaran yang tidak sah tetap ditolak. Branch tetap mengikuti otorisasi akun. BOQ kosong berstatus Belum diimpor; PP tetap Draft dan belum mempunyai keputusan approval.

Tombol simpan menunggu konfirmasi Laravel sebelum membersihkan cache dan kembali ke daftar Project Plan. Database menyimpan PP, nomor, status dan snapshot; list menampilkan status Draft dan dapat dibuka kembali untuk dilengkapi. Simpan ulang memakai ID/No PP yang sama. **Ajukan PP** tetap memerlukan BOQ positif dan tervalidasi, jadwal/HK dengan total positif, anggaran/risk level serta lima approver. Draft tidak membuka BA KH/SPK atau pembayaran.

Form baru tidak membaca/menulis key browser bersama `pp-v2-new`, sehingga PP sebelumnya tidak terbawa ke tab lain. Isian baru berada pada form aktif sampai Simpan Draft; simpan ke database untuk melanjutkan dari daftar. Cache browser untuk edit PP tersimpan tetap dipisahkan per akun dan ID PP. Kesalahan simpan PP tidak mengirim navigasi global keluar editor; isian tetap terbuka dan cache edit tidak dihapus. Penyimpanan sukses baru menghapus cache.

## Cap APPROVED hanya pada preview

Pada tabel penandatangan bagian VIII, baris approver menampilkan cap teks APPROVED bila ada keputusan Setujui pada `approvals` aktif untuk role dan ID pengguna yang dipilih. Nama/NIK/tanggal berasal dari akun/snapshot dan keputusan yang tersimpan. Baris penyusun tidak otomatis dianggap sebagai approval. Keputusan historis di `approvalHistory`, akun berbeda atau status Draft/Dikembalikan/Ditolak tidak membentuk cap aktif. Setelah pengajuan ulang, cap mengikuti keputusan siklus baru.

Cap adalah indikator persetujuan aplikasi yang diturunkan saat render, bukan tanda tangan elektronik atau salinan cap perusahaan dari contoh Word. Tidak ada image/keputusan approval rekaan yang disimpan. Ketentuan lima persetujuan dan perubahan baris cetak tetap sama.

Untuk **Cetak / Simpan PDF browser**, CSS media print menyembunyikan seluruh cap dan status di dalam sel TTD. Container cetak kosong menyediakan ruang tanda tangan basah tanpa teks placeholder. Nama, jabatan dan tanggal yang benar tetap tercetak. Tidak mengubah dokumen asli maupun alur scan/Finance/APM.

## BOP tanpa batas/referensi Cost Structure

Form Batas maksimal BOP (Rp), Referensi Cost Structure dan teks plafon dihapus dari Anggaran & Margin dan preview. Laravel/React tidak lagi memeriksa plafon atau mewajibkan referensi saat pengajuan. Nilai field lama dari browser diabaikan dan tidak masuk snapshot draft baru; snapshot dokumen terkunci tetap dipertahankan saat dibaca.

Rincian BOP tetap memuat uraian, satuan, jumlah dan total. Angka nonnegatif, presisi, kelengkapan pada pengajuan, perhitungan total/COGS dan batas teknis total anggaran tetap berlaku. Harga/volume BOQ Mandor per komponen, ledger, approval dan reimbursement perizinan tidak berubah.

## Penyimpanan dan bukti uji

Tidak ada migration atau penulisan ulang data existing. Runtime tetap MySQL its melalui tabel bisnis dan snapshot dokumen. Header-only draft diuji pada HTTP, `project_plans`, jadwal dan tidak adanya BOQ/budget rows yang diada-adakan; draft tidak lengkap tidak mengonsumsi nomor/revisi/audit. Pengajuan kosong tetap gagal atomik. Skenario historis v1/v2 tetap memakai aturan lamanya.

- **140 tes PHP / 2.553 assertions**, database SQLite `:memory:` dengan bootstrap fail-closed.
- **110 tes frontend**, termasuk draft Header, validasi sumber, form baru tanpa cache lama, stamp per tahap/siklus/aktor, CSS cetak kosong dan konfirmasi/retry penyimpanan.
- TypeScript/Vite build berhasil. Pint lolos pada enam file PHP yang diubah.
- Tidak memasukkan transaksi atau akun uji ke MySQL aktif. Pemeriksaan engine MySQL terpisah, browser autentikasi, layout visual dan hasil PDF cetak belum diulang karena akses pratinjau sebelumnya ditolak. Pemeriksaan CSS/markup bukan pengujian visual hasil cetak.

Cadangan sebelum perubahan: `storage/app/private/backups/its-before-pp-drafts-preview-20261105-230244.sql`, 1.047.622 byte, SHA-256 `b2d77823569c92f2c3b5bd1a123efb45c3efe96936c27e6570d6e83082ef87c6`. Percobaan sandbox gagal diberi akhiran `.failed`. Bukti: `docs/qa/pp-drafts-preview-20261105.json`.
