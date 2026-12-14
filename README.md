# it's Area 3 — Construction Workspace

**14 Desember 2026 — EVP dan format dokumen:** EVP menjadi **JOKO WIYONO / 730335**, termasuk tampilan dokumen lama. Preview, Word, cetak/PDF dan paket gabungan memakai Calibri11; PP tetap portrait dengan BOQ per item agar angka terbaca. Data transaksi/riwayat tidak ditulis ulang. Font Calibri perlu tersedia pada perangkat agar tidak memakai fallback. Source+build/checkassets/cacheclear+refresh, tanpa migration/restart worker khusus. [Aturan dan QA](docs/DOCUMENT_TYPOGRAPHY.md).

**14 Desember 2026 — Unduh Semua sebelum Finance:** paket gabungan tersedia sejak BA PP Sah dan sesuai sumber BA RP, termasuk Parsial. Approval/pelunasan tidak perlu ditunggu; kasbon tersimpan ikut, kasbon belum dibuat diberi keterangan. Tidak mengubah transaksi. Build/checkassets+refresh diperlukan, tanpa migration/restart worker khusus. [Aturan dan QA](docs/DOCUMENT_PACKAGE.md).

**4 Desember 2026 — Biaya tambahan kasbon dan WBS otomatis:** Tambah Biaya menyediakan komponen, No Akun, Nama Akun, Teks/Keperluan dan nilai rupiah utuh, dengan hapus/konfirmasi serta total otomatis. Biaya tambahan meningkatkan kasbon dan transfer; PPh Jasa Mandor tetap. WBS diambil dari ID Project pada PP dan dikunci sampai backend. Kasbon lama tetap. Source+build/checkassets/cacheclear, tanpa migration; restart hanya worker upload Area3 bila masih memakai kode lama. [Aturan dan QA](docs/KASBON_PPH_PAYMENT_LIST.md).

**2 Desember 2026 — Timeout simpan/pengajuan/approval:** penulisan riwayat aktivitas diperpendek, payload disusun sesudah transaksi selesai, batas workflow didukung60detik dan respons terlambat diperiksa lewat bukti transaksi tanpa POST ulang. Tambahan diagnosis waktu proses server. Tidak mengubah alur atau data historis; tanpa migration baru. Deploy source+dua helperbaru+build/checkassets/cacheclear. [Panduan dan batas pengujian](docs/WORKFLOW_TIMEOUTS.md).

**1 Desember 2026 — Submit paket setelah Sync:** pembandingan sumber tidak bergantung urutan key JSON; Ajukan Paket menyimpan SPK sekaligus mengajukan dalam satu transaksi. Tambahan **Muat ulang isian SPK** dengan konfirmasi; error mempertahankan editor dan isian. Fixture kedua unit turun2→1POST/102→69query. Deploy source+build/checkassets/cacheclear, tanpa migration/restart worker khusus. [Panduan melanjutkan dan batas pengujian](docs/PP_DRAFT_SYNC.md#1-desember-2026--submit-paket-dan-sync-yang-berulang).

**1 Desember 2026 — Konflik revisi saat Sync:** perubahan workspace lain tidak lagi menghalangi Sync bila bukti versi server menunjukkan paket PP/BA KH/SPK yang sama belum berubah. Perubahan paket yang sama tetap409. Tambah **Muat ulang isian PP** dengan konfirmasi untuk mengganti isian lokal dari data terbaru; tidak menghapus draf diam-diam atau retryPOST otomatis. Source+helper+build/checkassets/cacheclear, tanpa migration/workerrestart khusus. [Cara pakai dan batas](docs/PP_DRAFT_SYNC.md#1-desember-2026--konflik-revisi-saat-sync-draf-ba-kh).

**1 Desember 2026 — Optimasi Sync Draf BA KH:** perhitungan volume memakai indeks data per fase agar tidak menelusuri seluruh graph berulang per komponen. Sync eksplisit mendapat waktu respons browser 120 detik; draf biasa tetap 60 detik. Respons yang hilang tetap diperiksa sekali memakai bukti simpan UUID asli, tanpa POST ulang. 587 tes backend/536 frontend lulus; deploy PHP+helper+build/checkassets, tanpa migration atau restart worker khusus. [Hasil dan batas pengujian](docs/PP_DRAFT_SYNC.md#1-desember-2026--sync-lambat-dan-respons-belum-dapat-dipastikan).

**30 November 2026 — Master Mandor untuk BA KH lama Sah:** BA KH tetap terkunci. Simpan SPK Draft, lalu Hubungkan Master Mandor atau Periksa Data Mandor Terbaru; konfirmasi orang yang sama dan catatan wajib. NIK tersimpan harus cocok; hanya snapshot SPK yang diperbarui, tanpa mengubah BA KH Sah/kasbon/pembayaran lama. Tanpa migration baru/restart worker khusus, deploy source+build/checkassets. [Cara pakai dan batas](docs/LEGACY_MANDOR_SPK.md).

**30 November 2026 — Sync draf BA KH/SPK setelah edit PP:** tombol berubah menjadi Simpan & Sync Draf BA KH / Sync Draf BA KH sesuai perubahan. Konfirmasi menampilkan rinciannya; nomor/UUID BA KH/SPK yang sama digunakan kembali. Harga/volume khusus yang disesuaikan wajib diperiksa dan BA KH disimpan sebelum pengajuan. Dokumen terkunci serta riwayat tetap dilindungi. Optimasi diwajibkan di AGENTS.md. Deploy source+build/checkassets, tanpa migration baru/restart worker khusus. [Cara pakai, pengujian dan batas](docs/PP_DRAFT_SYNC.md).

**26 November 2026 — Card Nilai Pengajuan Pembayaran:** menggantikan Sisa Budget PID, menampilkan total bruto sebelum PPh, jumlah pengajuan dan ID Project. Klik membuka rincian/pencarian/pagination; nilai konsisten dengan matriks, draf/revisi/ditolak/Cancel dikecualikan. Dashboard tidak lagi meminta ringkasan Budget PID; diagram tetap disembunyikan. Build/checkassets diperlukan, tanpa migration/workerrestart. [Aturan dan QA](docs/DASHBOARD_EXECUTIVE.md).

**26 November 2026 — Diagram dashboard disembunyikan sementara:** diagram batang pembayaran bulanan dan pilihan tahun tidak ditampilkan. Sembilan card, rincian, filter dan tabel monitoring tetap tersedia. Deploy build terbaru; tanpa migration atau restart worker.

**26 November 2026 — Dashboard pimpinan:** sembilan card mencakup PID, PP berjalan, anggaran Sah, terbayar, Outstanding, approval, pelunasan, sisa Budget PID dan kelengkapan berkas. Diagram batang pembayaran bulanan mengikuti pembayaran tercatat Finance/WIB; klik card/batang membuka rincian dengan pencarian/pagination. Tanpa card Pengeluaran Bulan Ini. Unit/Branch sesuai akses; kasbon/data/status lama tetap. Deploy PHP/routes+build/checkaset, tanpa migration/restart worker khusus. [Aturan, QA dan batas](docs/DASHBOARD_EXECUTIVE.md).

**26 November 2026 — Pagination Pengaturan:** Aktivitas dan Kelola akun pengguna memiliki pilihan 10/20/50/100 baris, jumlah total dan navigasi halaman. Akun dapat dicari berdasarkan nama, username, NIK, email, jabatan atau peran; akses pengelolaan tetap Superadmin. Daftar akun memakai SQL pagination dan penugasan batch. Tanpa migration/restart worker khusus; deploy source, Blade dan build terbaru. [Panduan dan pengujian](docs/SETTINGS_PAGINATION.md).

**26 November 2026 — Perbaikan simpan PP setelah BA KH/SPK:** IDBOQ untuk itemKHSsama padaPPyangsama tetap saatunggahulang; relasiBAKH/SPK dan hargadrafMandor terjaga. Itemterpakai tidakbisadihapus; validasijelas menggantikan FKServerError. **Tanpa migrationbaru**, deploysource+build/checkaset dan bersihkancacheLaravel. [Rincian/penerapan](docs/PP_DRAFTS_PREVIEW.md#26-november-2026--server-error-pp-komponen-boq-sudah-dirujuk-ba-kh).

**26 November 2026 — Pilih Mandor sejak BA KH:** dropdown pencarian MasterMandor pada Negosiasi/BAKHBaru, nama belumada→konfirmasi→TambahMandor. Pilihan tersimpan sejakBAKH dan otomatis mengisi identitas/rekening/foto pada DraftSPK pertama. Kelengkapan tetap wajib sebelumAjukanPaket; dokumen terbit/kasbon/paid tetap. Tanpa migrationbaru untuk perubahan ini, source+build/checkaset diperlukan. [Panduan](docs/MASTER_MANDOR.md#terbaru--pilih-mandor-sejak-negosiasi--ba-kh-baru).

**26 November 2026 — Import Mandor dan aksi foto:** Template XLSX/Bulk Import maksimal1000baris; nama/alamat/NIK wajib, rekening/bank/pemilik/foto dapat dilengkapi lewat Edit/Upload. Kedua foto lengkap→Preview. **Seluruh rekening dan foto tetap wajib sebelum pengajuan paket PP+BAKH+SPK.** Kasbon memakai snapshot Mandor dari SPK, dokumen historis tetap. **Migration000003 diperlukan**, build/checkaset dan restart hanya worker uploadArea3 oleh operator. [Panduan terbaru](docs/MASTER_MANDOR.md).

**26 November 2026 — Koreksi Master Mandor bersama:** satu daftar Mandor berlaku untuk seluruh Branch serta unit Konstruksi/Operation. Pilihan/filter Branch dan unit pada master dihapus; lima peran pengelola tetap. Pemilihan pada SPK tetap memeriksa akses dokumennya dan mempertahankan snapshot lama. **Migration lanjutan000002 diperlukan** untuk data master bersama; tidak menghapus/menggabungkan data lama. Build/check aset dan restart hanya worker upload Area3. [Panduan terbaru](docs/MASTER_MANDOR.md). Catatan cakupan master pada versi awal di bawah telah digantikan.

**26 November 2026 — Master Mandor:** menu baru untuk Admin Konstruksi/Operation, Admin Area, Officer1 Operation dan Superadmin sesuai Branch/unit. Simpan identitas/rekening lalu unggah KTP dan buku tabungan melalui antrean; cari/pilih Mandor pada SPK Draft untuk mengisi nama, alamat dan versi penerima. Nama belum ada dapat ditambahkan dari SPK melalui konfirmasi. Snapshot dokumen/kasbon lama tetap. **Migration baru diperlukan** (`2026_11_26_000001`), build/check aset dan restart hanya worker upload Area3; belum diterapkan ke database aktif/server oleh agen. [Panduan dan batas](docs/MASTER_MANDOR.md).

**25 November 2026 — Budgeting memakai BOQ Mandor:** Material dan Non Material (Jasa) kini dibandingkan dengan total BOQ TA - Mandor; TOTAL adalah keduanya, BOP tetap terpisah. Referensi tampil sejak Header, perbandingan nominal setelah Mandor diisi. Alokasi pending/Sah/paid lama tetap; Draft/revisi bertanda budgeting memakai basis baru saat disimpan/diajukan ulang. Tanpa migration baru; build/check aset diperlukan. [Aturan, pengujian dan batas](docs/BUDGETING_PID.md).

**25 November 2026 — Scan pembayaran oleh Finance:** unggah hasil scan TTD dipindahkan dari Admin ke Finance. Tombol Unggah Scan & Tandai OK tersedia saat giliran Finance dan untuk pelengkapan setelah pembayaran; OK berarti file tersimpan, approval tetap terpisah. File lama dipertahankan. Build/check aset diperlukan, tanpa migration baru. [Aturan dan bukti](docs/FINANCE_SCAN_UPLOAD.md).

**25 November 2026 — Filter Dashboard ringkas:** panel dipadatkan menjadi baris horizontal di desktop dan dua dropdown berdampingan di ponsel. Label serta Reset Branch tetap tersedia. Build/check aset diperlukan, tanpa migration. [Detail](docs/DASHBOARD_APPROVAL_MATRIX.md).

**25 November 2026 — Filter Dashboard:** Unit Kerja dan Branch kini berada dalam panel berlabel jelas, dropdown lebih terlihat, indikator pilihan aktif dan Reset Branch. Tampilan menyesuaikan desktop/ponsel serta mode terang/gelap. Build/check aset diperlukan, tanpa migration. [Detail](docs/DASHBOARD_APPROVAL_MATRIX.md).

**25 November 2026 — Master Budgeting:** pagination 10/20/50/100 baris dengan total sesuai filter; impor memetakan kode PID seperti `R409` ke Branch aktif secara otomatis. PID tanpa kode yang dikenali tetap manual; pemetaan tersimpan dipertahankan. Preview menampilkan Branch dan ringkasan pemetaan sebelum simpan. Build/check aset diperlukan, tanpa migration baru. Impor tetap sinkron; belum dipindah ke queue. [Aturan dan batas](docs/BUDGETING_PID.md).

**25 November 2026 — Audit penyimpanan dan kinerja:** konfirmasi simpan kini membuktikan PP yang tepat; penyimpanan 500 baris volume BA RP turun dari 3.038 menjadi 50 query pada fixture. **528 tes PHP dan 491 tes frontend lulus**, ditambah MariaDB privat dan browser data besar. Data aktif/server tidak diubah; tanpa migration baru. [Hasil, batas dan penerapan](docs/RUNTIME_SAFETY_AUDIT.md).

**25 November 2026 — Persentase BOP:** Rincian BOP dan baris2.5 Operasional kini sama-sama memakai **Total BOP ÷ Revenue ×100%**. Label menjadi “% BOP / Revenue”, termasuk preview/Word/cetak. Nominal dan data tersimpan tetap. Build/check aset diperlukan, tanpa migration. [Detail](docs/PP_BUDGET_TEMPLATE.md).

**25 November 2026 — Harga dasar SPK di BA RP:** blok “Harga Berdasarkan Surat Perintah Kerja” sekarang mengambil total Material/Jasa SPK penuh. Blok rekonsiliasi/pengajuan tetap volume aktual pembayaran. Preview, Word, cetak dan paket gabungan konsisten; data/approval/paid tetap. Build/check aset diperlukan, tanpa migration baru. [Aturan dan pengujian](docs/BARP_TEMPLATE_WORD.md).

**25 November 2026 — Rincian kasbon:** Jasa dan Material kini memiliki baris akun/nama akun/teks keperluan masing-masing, nominal otomatis dan total. Jasa memakai nilai bersih setelah PPh, Material utuh; preview/Word/cetak mengikuti rincian tersimpan. Kasbon yang sudah terbit tetap. Build/check aset diperlukan, tanpa migration baru. [Aturan dan bukti](docs/KASBON_PPH_PAYMENT_LIST.md).

**24 November 2026 — Budgeting PID tahap 4:** halaman master dirapikan: tab daftar/riwayat, filter dan tombol sejajar, tabel sisa/Excel/terpakai, rincian serta toolbar pemetaan multi-PID. Setelah impor Operation, riwayat mengikuti unit yang diimpor. Uji MariaDB10.4 terisolasi lulus untuk migrasi, pengajuan bersamaan, revisi/Cancel, pembayaran lunas tetap memakai budget, pelepasan/lanjutan dan lima approval Operation. Database aktif/server tidak disentuh. **Build/check aset diperlukan; tidak ada migration tahap4 baru.** Migration PID tahap1–3 yang belum diterapkan tetap harus dijalankan operator. [Penggunaan, bukti dan batas](docs/BUDGETING_PID.md).

**24 November 2026 — Revisi terkini: ROUND khusus PPh:** **PPh = ROUND(Jasa Mandor × 2,5%, 0)**; kasbon = Material + Jasa − PPh. Perhitungan nilai lain mengikuti aturan sebelumnya. Kasbon yang sudah terbit tetap nominal/policy tersimpan. Build/check aset dan restart worker upload Area3 saat deployment; tanpa migration baru. [Aturan terkini](docs/KASBON_PPH_PAYMENT_LIST.md). Rumus service-net ROUND di bagian berikut telah digantikan untuk kasbon baru.

**24 November 2026 — Koreksi terbaru kasbon:** **Material + ROUND(Jasa Mandor × 97,5%, 0)**. Hanya hasil Jasa setelah PPh yang dibulatkan; Material utuh, potongan pajak dan total akhir tidak di-ROUND lagi. Kasbon lama tetap mengikuti nominal/policy tersimpan. Build/check aset dan restart worker upload Area3 saat deployment; tanpa migration baru. [Aturan dan bukti](docs/KASBON_PPH_PAYMENT_LIST.md). Penjelasan ROUND total sebelumnya di bawah bersifat historis.

**24 November 2026 — Draf tersimpan tetapi respons terlambat:** waktu tunggu simpan draf60detik, ditambah satu pemeriksaan bukti transaksi bila respons terputus. Jika request yang sama terbukti sudah tersimpan, aplikasi menampilkan sukses tanpa mengirim ulang; jika belum pasti, form tetap tersedia. Dua pembacaan ledger seluruh workspace yang tidak diperlukan pada PP baru dihilangkan. **Build aset terbaru diperlukan**, tanpa migration baru. [Perilaku dan langkah server](docs/PP_DRAFTS_PREVIEW.md).

**24 November 2026 — Simpan draf PP baru setelah upload:** pembuatan draf baru tidak lagi ditolak hanya karena revisi workspace berubah akibat aktivitas lain. Server tetap memakai nomor, master dan validasi terkini dalam satu transaksi; edit dokumen existing tetap dilindungi konflik versi. Tidak ada migration baru/build aset khusus koreksi PHP ini. [Detail dan penerapan](docs/PP_DRAFTS_PREVIEW.md).

**24 November 2026 — Budgeting PID tahap 3:** sisa budget dan empat batas pengajuan aktif untuk **PP baru saja**; seluruh PP lama termasuk draf dikecualikan. Draf belum memakai budget, pengajuan ulang mengganti alokasi sendiri, Cancel melepas alokasi sesuai guard, dan paid tetap terpakai. Master/referensi menampilkan Excel, pemakaian aplikasi dan sisa. Jalankan migration baru `000003`, build dan check aset; tidak ada backfill atau worker baru. Catatan tahap 1/2 berikut bersifat historis. [Kontrak, penerapan dan batas](docs/BUDGETING_PID.md).

**24 November 2026 — Koreksi timestamp PID lokal:** default `current_timestamp()` pada tabel lama dikenali; tabel baru memakai default eksplisit tanpa auto-update. Tanggal sumber tidak bergeser saat pemetaan Branch/impor ulang. Di workspace lokal jalankan ulang `php artisan migrate`; tidak menghapus data atau memerlukan migration baru. [Detail dan batas](docs/BUDGETING_PID.md).

**24 November 2026 — Koreksi retry migration PID:** bila tabel `budget_pid_controls` sudah ada tetapi migration masih pending, kode terbaru melanjutkan struktur yang kompatibel tanpa menghapus data/reset versi. Setelah backup/pull, jalankan ulang `php artisan migrate --force`; struktur berbeda dihentikan untuk diperiksa. Tidak perlu `migrate:fresh` atau catatan migration manual. [Pemulihan dan batas](docs/BUDGETING_PID.md).

**24 November 2026 — Budgeting PID tahap 2:** PP baru mencari PID dan mengisi Nama Kegiatan dengan referensi Total/Material/Jasa/BOP sesuai unit/Branch. Finance/Superadmin memetakan Branch secara eksplisit melalui pilihan beberapa baris; kode Rxxx tidak ditebak. PP lama tidak otomatis diganti namanya. **Migration pemetaan baru dan build aset diperlukan. Reservasi/sisa lintas PP dan blokir over-budget belum aktif (tahap 3).** [Penggunaan, cakupan dan penerapan](docs/BUDGETING_PID.md).

**24 November 2026 — ROUND hasil bersih PPh:** kasbon baru/terbit ulang memakai `ROUND(Material + Jasa Mandor × 97,5%, 0)`, setengah naik sekali pada hasil akhir. Kasbon lama tetap nominal/policy tersimpan, tanpa repricing/ubah paid. Tidak ada migration khusus PPh; build aset dan restart worker upload Area3 saat deploy. [Aturan](docs/KASBON_PPH_PAYMENT_LIST.md).

**24 November 2026 — Master Budgeting PID tahap1:** menu Finance/Superadmin untuk impor Excel, pemilihan unit Konstruksi/Operation, pratinjau angka/warning, daftar/rincian dan riwayat sebelum/sesudah. Maksimal20MB/10.000PID; PID unik lintas unit dan impor atomik. **Migration baru dan build aset diperlukan saat deploy.** Lookup/validasi BOQ dan reservasi budget PP belum diaktifkan; PP/data lama tidak ditulis ulang. [Panduan, tahapan dan penerapan](docs/BUDGETING_PID.md).

**23 November 2026 — Cancel paket PP:** tombol untuk Admin Area Konstruksi, Officer1Operation dan Superadmin dalam scope akun, sebelum ada BA RP/pembayaran. Cancel terminal menghentikan approval tanpa menghapus dokumen/keputusan/ledger; alasan dan audit tetap. **Migration CHECK baru wajib saat deploy** serta build aset terbaru. [Perilaku, pengamanan dan penerapan](docs/PROJECT_CANCELLATION.md).

**20 November 2026 — Revisi Operation:** editor PP yang dikembalikan memakai lima approver Operation dan mempertahankan unit/identitas PP tersimpan meskipun cache form lama berbeda. Pengajuan ulang historis menyimpan asal siklus tanpa mengubah keputusan lama. Timeline memisahkan unit pada ID Project yang sama. Tidak ada migration baru. [Perilaku, data lama dan pengujian](docs/OPERATION_REVISION_TIMELINE.md).

**20 November 2026 — Approval:** kartu keputusan PP/pembayaran terpisah, Tolak diganti Kembalikan untuk Revisi; approver dapat membatalkan persetujuannya sendiri dengan alasan dan konfirmasi, selama belum ada proses lanjutan/keuangan yang mengunci. Riwayat tetap, tahap sebelumnya dipertahankan. Tanpa migration baru. [Aturan, optimasi dan penerapan](docs/APPROVAL_SELF_RESET.md).

**20 November 2026 — Volume bilangan bulat:** input volume Kesepakatan Harga, BA RP/pembayaran, BOQ/Mandor, Non Stock/BOP dan pelepasan/alokasi hanya menerima angka bulat tanpa koma/desimal, termasuk upload BOQ. Pecahan ditolak tanpa pembulatan. Snapshot/approval/data lama tidak dikonversi; tidak perlu migration khusus. Build aset dan restart worker upload Area3 saat deploy. [Aturan dan QA](docs/WHOLE_VOLUME_INPUT.md).

**19 November 2026 — Diagnosis reminder Telegram:** tersedia `php artisan area3:telegram-status`, perintah baca-saja untuk memeriksa konfigurasi CLI, tugas approval aktif, penerima dan antrean tanpa mengirim pesan/mengubah data. Tidak perlu migration/build khusus. Status scheduler pernah berjalan belum membuktikan koleksi berhasil; penyebab server perlu diperiksa dari hasil diagnosis. [Panduan](docs/TELEGRAM_APPROVAL.md#diagnosis-baca-saja--19-november-2026).

**19 November 2026 — Dokumen sebelum pembayaran:** sidebar BA RP & BA PP sebelum Pembayaran. SPK Sah → Sahkan BA RP → Buat BA PP → Sahkan BA PP & Lanjut Kasbon → Isi Kasbon & Ajukan Pembayaran. Berlaku tiap pengajuan, termasuk Parsial. Approval/paid lama tidak dikonversi massal; pelepasan tetap Final. Tanpa migration baru. [Panduan](docs/WORK_DOCUMENTS_FLOW.md).

**19 November 2026 — Penanggalan baru (koreksi Header):** tidak ada isian tambahan Tanggal Terbit PP. Saat Penggunaan menjadi acuan tanggal PP; awal pekerjaan diisi terpisah pada Jadwal Proyek dan akhir otomatis berdasarkan HK. Urutan PP ≤ BA KH ≤ SPK ≤ awal pekerjaan, equality boleh dan jarak1hari hanya saran. Preview/Word/cetak mengikuti Header tanpa kolom tambahan; tanggal VIII.PENUTUP tetap kosong. Snapshot Sah/approval lama tidak ditulis ulang dan tidak ada migration khusus. [Panduan dan QA](docs/DOCUMENT_ISSUANCE_DATES.md).

**18 November 2026 — Dashboard:** tab Summary mempertahankan Matriks Project per Region; tab Status Approval menampilkan matriks angka Paket PP dan Pembayaran per Branch sesuai akses/Unit Kerja. Klik angka untuk daftar, pencarian, Detail/Timeline/Preview. Tidak perlu migration khusus fitur dashboard. [Panduan dan QA](docs/DASHBOARD_APPROVAL_MATRIX.md).

**18 November 2026 — Tanggal SPK:** tanggal penerbitan dapat dipilih lampau maupun mendatang pada draf, tanpa batas hari ini/tanggal mulai pekerjaan. Preview/Word/cetak mengikuti pilihan; Surabaya dan kunci dokumen terbit tetap. Tidak perlu migration khusus fitur ini. [Aturan dan QA](docs/SPK_TEMPLATE_WORD.md).

**18 November 2026 — BA PP sebelum approval pembayaran:** simpan BA RP Final → sahkan BA PP → ajukan kasbon/pembayaran → tujuh approval → Finance transfer/lunas. Perubahan BARP mengharuskan pengesahan ulang. Berlaku Konstruksi/Operation; data lama tidak dikonversi massal dan tidak ada migration baru untuk fitur ini. [Alur dan penerapan](docs/BAPP_BEFORE_PAYMENT.md).

**18 November 2026 — Unit Operation:** paket PP/BA KH/SPK memakai lima approver Operation; pembayaran kasbon dilanjutkan Mgr Finance & Settlement dan Finance. Kelola Akun menambah Unit Kerja dan scope Branch/Region (Mgr SS/GM wajib Region), dashboard mempunyai filter unit. Migration `2026_11_18_000002_enable_operation_workflow` harus dijalankan operator saat deploy; data/approval/paid lama tidak dikonversi massal. [Alur, pengaturan akun dan penerapan aman](docs/OPERATION_WORKFLOW.md).

**18 November 2026 — Pengaturan → Peran Pengguna:** tab baru setelah Penyimpanan, khusus Superadmin untuk tambah/edit/hapus katalog peran dengan konfirmasi. Peran bawaan dan referensi akun dilindungi; peran tambahan belum diberikan hak akses/approval sesuai pilihan pengguna. Tidak ada migration baru. [Panduan dan verifikasi](docs/ROLE_CATALOG.md).

**Jabatan akun — 18 November 2026:** Superadmin dapat mengisi Jabatan resmi pada Kelola Akun. Penandatangan PP VIII.PENUTUP dan dokumen terkait/Word/print memakai jabatan tersimpan; role akses tetap. Migration `2026_11_18_000001_add_jabatan_to_users` perlu dijalankan operator, belum diterapkan agen ke its aktif/server. Dokumen lama terkunci tidak berubah otomatis. [Perilaku dan penerapan](docs/USER_JABATAN.md).


**17 November 2026 — Profil:** semua akun aktif dapat mengganti kata sandi sendiri melalui Profil & Preferensi, memakai kata sandi saat ini dan konfirmasi baru (minimal6karakter huruf+angka). Tema gelap/terang kini di sebelah notifikasi, langsung tanpa konfirmasi. Tidak perlu migration. [Panduan dan batas](docs/SELF_SERVICE_PASSWORD.md).

**16 November 2026 — Paket Dokumen:** pada BA PP Sah, ikon Aksi menyediakan satu Word atau Cetak/Simpan PDF berisi PP, BA KH/lampiran, SPK/lampiran, BARP/lampiran/kasbon aktif setiap pembayaran, BA PP/lampiran. Ruang TTD hasil unduh/cetak kosong. Timeline/detail mengikuti paket5approval dan kasbon sebelum7approval; List Payment putih tanpa gradient. Tidak perlu migration baru. [Penggunaan, akses dan pengujian](docs/DOCUMENT_PACKAGE.md).

**16 November 2026 — Pelunasan:** Finance mengunggah bukti transfer lalu **Tandai Lunas**; APM opsional, dapat ditambah/diedit setelah lunas tanpa pembayaran ulang. Tetap approval/Finance/proof/Branch dan net kanonis. Migration nullable APM baru perlu dijalankan saat deploy; belum diterapkan agen pada database aktif. [Alur, data, deploy dan verifikasi](docs/PAYMENT_SETTLEMENT_OPTIONAL_APM.md).

**16 November 2026:** Kasbon baru dan transfer/APM otomatis memakai Material utuh +97,5%Jasa Mandor aktual, tanpa rincian potongan pada berkas. Bruto dan kasbon terbit/paid lama tetap. **Pembayaran → List Payment** tersedia khusus Mgr Finance & Settlement/Finance untuk ringkasan, pencarian LOP, filter Branch/status dan detail. Tidak ada migration baru. [Perilaku, penyimpanan dan verifikasi](docs/KASBON_PPH_PAYMENT_LIST.md).

**Alur baru — 15 November 2026**

PP baru disimpan bersama draf BA KH dan SPK, lalu **Ajukan Paket** melalui SPK untuk lima approval. Pembayaran baru mengisi **kasbon sebelum pengajuan**, kemudian PM → Admin Area → Mgr Project Support → Mgr Deployment → Head of PMO → **Mgr Finance & Settlement** → Finance; bukti transfer dan APM sesudah Finance. Kasbon menyediakan Word/PDF dengan TTD kosong dan cap hanya pada preview. Riwayat/pembayaran lama tetap memakai alur tersimpan. Migration role/CHECK baru harus dijalankan saat deploy, lalu siapkan akun Settlement beserta Branch; belum diterapkan agen ke its aktif/server. [Alur, data, deployment dan verifikasi](docs/BUNDLE_SETTLEMENT_APPROVAL.md).

**Header PP — 15 November 2026:** Total Nilai (Rp) otomatis mengikuti **Total Anggaran terakhir pada poin5**, termasuk perizinan bila ada; form, preview, Word dan PDF memakai jumlah yang sama dari rincian tersimpan. Nilai BOQ/alokasi SQL dan rumus COGS/margin tetap terpisah. Tidak perlu migration. [Perilaku, penyimpanan dan bukti](docs/PP_HEADER_BOQ_KHS.md).

**Teks penutup PP — 15 November 2026:** judul “Dibuat, Diperiksa dan Disetujui”, catatan otomatis EVP dan footer “Dokumen prototipe. Tanda tangan fisik tidak dibuat otomatis.” sudah dihapus dari preview/Word/PDF. Tabel penandatangan beserta EVP/tanggal tetap. Tidak perlu migration. [Catatan perilaku dan pengujian](docs/PP_WORD_PRINT.md).

**Unduhan PP dan cetak PDF — 13 November 2026:** Preview PP kini menyediakan **Unduh Word (.docx)** lengkap dari Header sampai Penutup. Cetak/Simpan PDF diperbaiki agar isi modal PP tetap terlihat, termasuk preview di dalam review Finance. Hasil unduhan/cetak menyediakan kolom TTD kosong; cap tetap untuk preview. Tidak perlu migration untuk fitur ini; deploy kode lalu build aset seperti biasa. [Panduan dan bukti](docs/PP_WORD_PRINT.md).

**Penutup PP — 13 November 2026:** form dan preview menambahkan baris tetap **I GEDE WAHYU DANYNDRA / 730371 / EVP Area Jawa Bali**, dengan persetujuan administratif otomatis. Tanggal satu hari sebelum BA KH tersimpan paling awal pada PP yang sama; bila belum ada BA KH, tanggal menunggu. Lima approval akun tetap wajib. Saat dicetak, cap/status TTD disembunyikan untuk tanda tangan basah. Tidak perlu migration untuk perubahan tampilan ini. [Aturan dan batas verifikasi](docs/PP_EVP_SIGNATORY.md).

**Pemotongan pecahan nominal — 12 November 2026:** sesuai koreksi pengguna,15.286,99 disimpan/ditampilkan15.286, tanpa pembulatan naik. Migration data memperbarui kolom SQL dan snapshot aktif dengan audit terenkripsi sebelum/sesudah, lalu BIGINT. Total otomatis mengikuti rincian yang telah dipotong; keputusan/identitas/volume/file tetap. **Belum diterapkan ke its aktif/server.** Rencana baca-saja `php artisan area3:truncate-money`; konversi dijalankan oleh migration saat deploy setelah backup/maintenance. [Aturan, pengamanan konflik dan panduan](docs/TRUNCATE_STORED_MONEY.md) menggantikan half-up pada catatan sebelumnya.

**Rupiah bulat dan rincian dashboard — 11 November 2026:** nominal layar, preview berkas/Word dan terbilang tanpa desimal. Dokumen v3 baru/disimpan ulang memakai pembulatan half-up per komponen ke rupiah bulat. Semua angka pada tabel matriks membuka modal rincian sesuai Branch/Region/filter, pencarian dan20baris/halaman. Migration14kolom uang ke BIGINT disiapkan dengan pemeriksaan data pecahan; **belum diterapkan ke its aktif/server**. Data historis tidak dibulatkan massal. Jalankan pemeriksaan baca-saja `php artisan area3:check-whole-rupiah` setelah schema sebelumnya lengkap; backup/maintenance dan migration tetap langkah operator. [Aturan, kolom, deployment dan bukti](docs/WHOLE_RUPIAH_DASHBOARD_DETAILS.md).

**Pembaruan alur terbaru — 11 November 2026:** setelah lima approval Pembayaran sampai Head of PMO, **Admin Konstruksi mengisi dan Ajukan Kasbon**. Finance mereview PP sampai kasbon melalui modal berkas, menyetujui pembayaran, mengunggah bukti transfer dan mencatat APM. Kasbon default Surabaya/tanggal pengajuan, EVP I GEDE WAHYU DANYNDRA dan Mgr Business Support ARIZA ARBA'ATUS S, tanpa menambah approval aplikasi. Preview BOQ TA Mandor tersedia pada approval PP/Pembayaran. Inbox memeriksa pembaruan setiap15detik saat halaman daftar aktif, dengan perlindungan isian/draf. [Alur, versi, privasi, deploy dan pengujian](docs/ADMIN_KASBON_REVIEW_SYNC.md). Tidak ada migration tambahan untuk perubahan ini; migration kasbon sebelumnya tetap prasyarat. Kode belum di-deploy agen ke server. Ketentuan Finance sebagai pembuat kasbon pada catatan awal berikut telah digantikan.

Koreksi khusus PP0002 yang terlanjur disetujui Head disiapkan melalui CLI inspeksi/apply dengan audit, backup privat dan siklus lama tetap utuh. Belum diterapkan pada server oleh agen. Lihat [panduan koreksi Head PP](docs/PP_HEAD_CORRECTION.md); tidak memakai edit status/keputusan SQL manual.

**Pembaruan 11 November 2026:** data pribadi Mandor SPK dan kasbon Finance sudah diimplementasikan untuk pengajuan baru `kasbon-v1`; Parsial/Final boleh dibayar sebelum scan, dengan kasbon terbit, persetujuan Finance, bukti transfer dan APM. Riwayat lama tetap. Migrasi baru belum diterapkan pada its aktif; lihat [alur, tabel, privasi, deploy dan batas pengujian](docs/FINANCE_KASBON.md). Aturan lama di bawah tetap berlaku pada dokumen historis bila berbeda.

Simpan/pengajuan memakai alamat API pada origin halaman yang sama agar kompatibel dengan HTTPS/proxy dan subfolder. Koneksi terputus tidak mengirim ulang simpan otomatis; periksa daftar dokumen bila hasilnya belum pasti. [Penanganan Failed to fetch dan deployment](docs/SAME_ORIGIN_TRANSPORT.md).

Build aset mendukung root domain dan subfolder XAMPP melalui base relatif. Setelah deploy jalankan `npm run build` lalu `npm run check:assets` dan muat ulang halaman; `public/build` diabaikan Git sehingga pull saja tidak memperbarui aset. [Penanganan error preload CSS](docs/ACTION_CONFIRMATION.md#perbaikan-css-preload-subfolder--9-november-2026).

**Tombol aksi meminta konfirmasi YA / TIDAK**, termasuk pengajuan, approval, simpan draf, Finance/APM, upload, hapus, impor, unduhan/cetak dan akun. Navigasi/tab/preview tetap langsung. [Cakupan dan hasil pengujian](docs/ACTION_CONFIRMATION.md).

Aplikasi mandiri Laravel 12/PHP 8.2 + React/TypeScript untuk administrasi konstruksi dan pembayaran mandor. Folder utama `/Applications/XAMPP/xamppfiles/htdocs/its/area3-prototype`. Tidak memakai atau mengubah proyek/database Dompis Prov.

**Termin Parsial setelah approval Head of PMO** dapat memakai **Ajukan Payment → verifikasi Finance → Nomor APM/lunas**, meskipun scan berkas belum diunggah. Status Berkas pada daftar adalah **NOK/OK**, terpisah dari pembayaran; nilai terbayar mencantumkan keterangan termin. Scan dapat disusulkan tanpa mengulang pembayaran. Termin berikutnya menunggu Payment/APM lunas. **Format kasbon ditunda sesuai permintaan pengguna.** Migration baru perlu dijalankan saat deploy dan belum diterapkan agen pada its aktif. [Alur, relasi SQL, deployment dan verifikasi](docs/PARTIAL_PAYMENT.md).

Seluruh upload file nyata kini mempunyai **progres persentase pengiriman**: BOQ, eviden pekerjaan, scan TTD dan impor Designator/KHS. Setelah 100% terkirim, status membedakan konfirmasi server, antrean, pemrosesan, selesai dan gagal. Banyak eviden menampilkan progres masing-masing file. Persentase hanya mengukur pengiriman; progres worker yang belum terukur memakai indikator terpisah. Tidak perlu migration tambahan untuk fitur ini. [Panduan progres upload](docs/UPLOAD_PROGRESS.md).

Panduan struktur tersedia pada [buku saku relasi database](docs/DATABASE_RELATIONS.md): PDF/Word ukuran A5, visual relasi dan katalog seluruh tabel dengan pencarian.

Untuk audit dan melanjutkan pekerjaan pada percakapan baru, baca [catatan perubahan](docs/CHANGELOG.md), WORKPLAN.md, serta [bukti pengujian](docs/LARAVEL_QA.md). Setiap perubahan, termasuk tampilan, wajib dicatat beserta cakupan, file terkait dan batas verifikasinya. Lampiran BA KH memakai tabel ringkas dan cetak A4 horizontal; sel komponen yang tidak digunakan pada seluruh tabel tampil kosong, sedangkan nilai nol tetap terlihat. Rincian: [preview Lampiran BA KH](docs/BAKH_APPENDIX.md).

**Preview BA KH** utama mengikuti [template berita acara Word](docs/BAKH_TEMPLATE.md), memakai nilai dari Informasi Dokumen BA KH, tanggal terbilang dan identitas Head/Mandor tersimpan. Dokumen utama A4 vertikal, lampiran harga tetap terpisah/horizontal dan ruang TTD kosong untuk tanda tangan basah.

Pada **Preview BA KH** dan **Lihat Lampiran**, tombol **Unduh Word (.docx)** membuat file editable dari isi preview yang sama, termasuk draf, langsung di browser tanpa menyimpan/mengesahkan transaksi atau menambah query database. Rincian dan hasil verifikasi: [BAKH_WORD_EXPORT](docs/BAKH_WORD_EXPORT.md).

**Preview SPK Mandor** mengikuti surat pada template pengguna: logo, penerima/alamat, perihal/periode, ringkasan Material/Jasa/Total, Waspang/K3 dan penandatangan SPK dengan ruang TTD kosong. Tombol **Unduh Word (.docx)** membuat surat editable dari data preview yang sama, termasuk draf, tanpa menyimpan/mengesahkan. Lihat [SPK_TEMPLATE_WORD](docs/SPK_TEMPLATE_WORD.md).

**Preview BA Rekonsiliasi Pekerjaan – Termin** mengikuti template BARP, dengan judul otomatis **TAHAP 1/2/3**, form informasi rekonsiliasi, nilai aktual tahap ini serta Waspang/Mandor/Head of PMO tersimpan. **Unduh Word (.docx)** tersedia setelah diajukan; sebelum seluruh approval lengkap berkas ditandai review, sedangkan cetak resmi tetap menunggu persetujuan. [Pemetaan form, penyimpanan dan pengujian](docs/BARP_TEMPLATE_WORD.md).

Pada form BARP, **Pekerjaan** otomatis dari nama PP. **Lampiran Rekonsiliasi** kini memakai tabel Volume Aktual Pekerjaan yang sama, rekap tahap/kumulatif, dan lima ruang TTD: Head of PMO, Mgr Project Deployment, Mgr Project Support, Waspang, Ketua Mandor. Preview/Word lampiran horizontal; surat utama tetap vertikal. [Perilaku, penyimpanan dan bukti](docs/BARP_APPENDIX.md).

Dashboard memakai [tampilan ringkasan awal](docs/DASHBOARD_SUMMARY.md): tiga kartu utama dan enam ringkasan kecil, tanpa kartu Progress Pekerjaan per PP, Aktivitas Terbaru, Monitoring Volume dan Inbox Approval. Dropdown **Semua Branch** mencakup seluruh Branch sesuai akses akun, termasuk yang belum mempunyai PP, dan menyaring seluruh angka dari data tersimpan Laravel.

Di bawah ringkasan tersedia [matriks Region → Branch](docs/DASHBOARD_MATRIX.md), dengan accordion Region, ID Project **JMLH/OPEN/CLOSE**, Jumlah PP, Nilai Realisasi dan Total Nilai BOQ Plan. CLOSE berarti seluruh PP dalam ID dan cakupan akun selesai pembayaran final; realisasi memakai pembayaran tercatat/APM. Subtotal/total menghitung ID unik dan BOQ lanjutan tidak menggandakan nilai induk. Filter Branch yang sama berlaku.

**Pengesahan BA KH, SPK dan BA PP tidak lagi membutuhkan isian teks Referensi bukti dokumen bertanda tangan.** Isian/status referensi dan kolomnya di timeline dihapus; syarat dokumen lainnya tetap divalidasi Laravel. Referensi lama disimpan sebagai riwayat, sedangkan upload eviden pekerjaan serta scan TTD Pembayaran tetap mengikuti alur berkas privat. Tidak perlu migration. Rincian: [DOCUMENT_ATTESTATION](docs/DOCUMENT_ATTESTATION.md).

[Arsitektur aplikasi](docs/ARCHITECTURE.md) memetakan form → command → domain Laravel → SQL its serta keputusan perubahan. Setiap pembaruan berikutnya wajib mencatat dampak arsitektur dan tinjauan query/performa, termasuk bila tidak ada perubahan pada lapisan itu.

Pada **SPK → Negosiasi Baru**, cari **ID Project/nama pekerjaan**, pilih ID Project, lalu pilih PP di tabel dan tekan **Lanjut Negosiasi**. Daftar mengikuti Branch akun, maksimal 20 hasil per halaman, tanpa memilih PP pertama otomatis. PP yang belum memenuhi syarat menampilkan alasan; dokumen tersimpan tetap memakai PP aslinya. Rincian alur, query dan batas verifikasi: [NEGOTIATION_PROJECT_PICKER](docs/NEGOTIATION_PROJECT_PICKER.md).

**SPK baru/draf** mengisi otomatis nama, jabatan dan NIK Head of PMO dari PP terkait. Surat dan lampiran memiliki **Unduh Word (.docx)**; dokumen terbit mempertahankan identitas tersimpan dan NIK yang belum tercatat ditandai belum tersedia. [Perilaku dan verifikasi](docs/SPK_SIGNER_WORD.md).

**Lihat Lampiran SPK** mengikuti template Lampiran-SPK.xlsx: designator/uraian terpisah, harga satuan Material/Jasa, **nama kegiatan → Vol** (tanpa label NAMA PROYEK), Total Vol, nilai/rekap dan ruang TTD penandatangan SPK. Tabel yang sama tersedia di form; Cetak/Simpan PDF meminta A4 horizontal. [Pemetaan dan batas verifikasi](docs/SPK_APPENDIX_TEMPLATE.md).

Pada **Pembayaran → Pengajuan Baru**, cari **ID Project/nama kegiatan**, pilih **SPK Sah**, lalu konfirmasikan **Buat Draf Pembayaran**. Draf/pengajuan yang sudah ada dibuka kembali melalui Lanjutkan Draf, Perbaiki Pengajuan atau Buka Pengajuan; data baru dibuka setelah konfirmasi server. Pencarian mengikuti Branch akun dan20 hasil per halaman. [Alur dan bukti pemeriksaan](docs/PAYMENT_PROJECT_PICKER.md).

## Menjalankan dan login

Database aktif menggunakan MySQL/MariaDB **its**. Transaksi sudah dipindahkan ke tabel bisnis pada 5 November 2026; PP yang ada tidak hilang. Lihat [penyimpanan aktif dan hasil verifikasi](docs/MYSQL_RUNTIME.md). Jalankan migration tambahan saat memperbarui kode agar kolom identitas akun dan versi approval terbaru tersedia:

```sh
cd /Applications/XAMPP/xamppfiles/htdocs/its/area3-prototype
/Applications/XAMPP/xamppfiles/bin/php artisan migrate
/Applications/XAMPP/xamppfiles/bin/php artisan area3:activate-storage
npm run build
/Applications/XAMPP/xamppfiles/bin/php artisan serve --host=127.0.0.1 --port=8013
```

Buka [Login Artisan](http://127.0.0.1:8013/login) atau [Login Apache XAMPP](http://localhost/its/area3-prototype/public/login). Apache memakai document root `public`; subfolder URL juga didukung. `.env` yang sudah digunakan jangan ditimpa. Panduan instalasi/schema: [MYSQL_MIGRATION](docs/MYSQL_MIGRATION.md). Perintah Laravel adalah `migrate`, bukan `migration`. Tidak perlu `--seed` atau impor SQL manual.

Saat tabel `users` kosong, halaman login dari komputer lokal menampilkan **Siapkan akses pertama**. Isi nama, username, email, kata sandi pilihan sendiri dan konfirmasinya. NIK/penempatan dapat diisi sesuai data pegawai. Kata sandi minimal 12 karakter dengan huruf serta angka, maksimal 72 byte; disimpan sebagai hash Laravel. Tidak ada password bawaan atau akun uji yang ditanam pada database pengguna. Penyiapan pertama hanya menerima alamat loopback `127.0.0.1`/`::1`, diserialkan dengan lock, dan tertutup setelah satu akun dibuat.

Akun pertama menjadi **Superadmin**, ditugaskan ke seluruh Branch aktif. Setelah masuk, halaman **Kelola akun** memungkinkan penambahan/perubahan akun, satu peran per akun, satu atau beberapa Branch, status aktif, dan pengaturan ulang kata sandi oleh administrator. Tidak ada penghapusan akun; nonaktifkan untuk mempertahankan riwayat. Akun sendiri harus tetap Superadmin aktif. Form akun ada melalui menu profil atau Pengaturan → Akun → Kelola akun pengguna.

Pada tambah/ubah akun melalui Kelola akun, kata sandi minimal **6 karakter**, mengandung huruf dan angka, maksimal 72 byte dan harus cocok dengan konfirmasi. Saat mengubah akun, kosongkan kedua kolom untuk mempertahankan kata sandi. Penyiapan Superadmin pertama tetap mengikuti aturan 12 karakter di atas.

**Mgr Project Support** tersedia pada form akun dan menjadi approver ketiga PP serta Pembayaran, sebelum Mgr Deployment. Dokumen lama tetap memakai assignment tersimpannya; lihat [PROJECT_SUPPORT_APPROVAL](docs/PROJECT_SUPPORT_APPROVAL.md).

Kelola akun juga menyediakan role Operation: **Admin Operation, Admin Operation Area, Officer 1/2/3 Operation, Manager Branch Operation, dan General Manager Operation**. Role tersebut memakai Branch assignment yang sama dan belum memperoleh kewenangan aksi khusus secara otomatis. Jalankan migration `2026_11_10_000001_add_operation_account_roles` pada database target sebelum memilihnya. Rincian: [ACCOUNT_ROLES](docs/ACCOUNT_ROLES.md).

Urutan PP/Pembayaran adalah PM → Admin Area → Mgr Project Support → Mgr Deployment → Head of PMO, termasuk pengajuan berjalan. Keputusan terdahulu tetap dihitung dan tidak ditimpa. Migration `2026_11_06_000003_version_support_first_approval_order` memperbarui CHECK untuk run baru sambil menjaga identitas langkah historis; sudah diterapkan pada its lokal. Instalasi lain menjalankan `php artisan migrate`.

Buat akun **Admin Konstruksi, PM Konstruksi, Admin Area, Mgr Deployment, Mgr Project Support, Head of PMO, dan Finance** sesuai kebutuhan pengujian. Login memakai **username**, lalu keluar/masuk bergantian sesuai peran. Peran mengikuti `users.role` yang konsisten dengan `roles`/`user_assignments`, bukan pemilih role. Kelima approver dipilih pada PP dan wajib memiliki penugasan Branch yang mencakup PP. Manager Konstruksi tersedia untuk dokumen alur lama saja. Akun tanpa penugasan aktif, akun nonaktif atau akun dengan beberapa peran aktif berbeda ditolak. Pemulihan kata sandi melalui email belum disediakan; hubungi Superadmin.

Login memiliki pembatasan percobaan, regenerasi sesi, CSRF dan opsi Ingat saya. Keluar hanya melalui POST dari menu profil. Endpoint workspace, laporan, cadangan dan scan memerlukan login. Respons pribadi memakai no-store/noindex. Jika data berubah dari pengguna lain, gunakan **Muat ulang data**; konflik revisi 409 tidak menimpa transaksi.

Dependensi dikunci dengan `composer.lock`/`package-lock.json`. Untuk mengubah React/CSS/logo sidebar di `resources/js/area3/App.tsx`, jalankan `npm run build` lalu muat ulang halaman. Saat pengembangan dapat memakai `npm run dev`. Login memakai Blade serta entry Vite `resources/js/area3/auth.ts` dan `auth.css`.

BA KH baru/draf dari PP versi 3 otomatis menampilkan nama dan NIK **Head of PMO terpilih pada PP** pada form dan preview. Identitas tidak diedit manual; NIK yang belum tersedia perlu dilengkapi pada akun. Dokumen Terbit/Sah mempertahankan identitas aslinya. Rincian: [BAKH_SIGNER](docs/BAKH_SIGNER.md).

## Antrean upload dan optimasi

Upload BOQ serta PDF/foto eviden pada layar aplikasi memakai antrean database Laravel. Status proses tampil pada dokumen; BOQ selesai dapat diambil kembali melalui **Gunakan hasil**. Upload terkait harus selesai sebelum pengajuan approval. Di XAMPP lokal, worker mulai otomatis saat upload dengan pengguna OS Apache agar akses file privat tetap sesuai. Worker manual khusus adalah `php artisan area3:work-uploads`; `php artisan queue:work` tanpa nama queue hanya memantau `default`. Bila berhenti, gunakan **Lanjutkan antrean**. Detail worker, tabel/endpoint, batas operasional dan bukti optimasi: [UPLOAD_QUEUE_PERFORMANCE](docs/UPLOAD_QUEUE_PERFORMANCE.md).

Untuk server aaPanel `/www/wwwroot/itsy`, tersedia [panduan worker Supervisor](docs/SERVER_UPLOAD_WORKER.md). Setelah kode termasuk folder `deploy` diunggah, `php artisan area3:supervisor-config --user=www` menghasilkan konfigurasi dari folder/PHP CLI server yang sebenarnya; ganti `www` sesuai user PHP-FPM situs. Set `AREA3_UPLOAD_AUTOSTART=false` pada server dan daftarkan hasilnya di Supervisor. Generator hanya menampilkan konfigurasi, belum memasang/menjalankan layanan. Supervisor menjalankan worker yang sama dengan heartbeat, satu proses, restart otomatis dan log berotasi; tidak perlu migration.

Supervisor server sudah ada untuk beberapa aplikasi. Untuk menambah worker its langsung dari CLI root, setelah script ikut diunggah: `python3 deploy/register-upload-worker.py --project=/www/wwwroot/itsy --user=www`. Script memverifikasi daemon/include aktif, mendaftarkan satu worker dan melakukan update/start khusus `area3-uploads` hingga RUNNING. Worker tetap user PHP situs; tidak memasang daemon baru atau restart program Dompis/wibsy. Langkah, prasyarat dan batas pada panduan server di atas.

Penyimpanan kini menulis dokumen yang berubah saja, pembacaan layar dibatasi Branch di SQL, preview file memakai query langsung, dan modul halaman dimuat sesuai kebutuhan. Pada uji perubahan pengaturan dengan 20 PP: 1.330 → 8 query; JavaScript utama sekitar 27% lebih kecil. Angka ini bukan hasil uji beban serentak.

## Bulk Import master

Superadmin dapat memakai **Master Designator → Designator / KHS → Download Template**, mengisi Excel, lalu **Bulk Import → Periksa file → Simpan impor**. Maksimal 1000 baris/5 MB; tersedia tambah baru atau tambah dan perbarui data cocok. Seluruh batch dibatalkan jika ada baris salah. ID dibuat otomatis; template menyertakan panduan dan kode referensi aktif. Lihat [MASTER_BULK_IMPORT](docs/MASTER_BULK_IMPORT.md). Tidak perlu migration tambahan.

## Identitas akun terbaru

Migration menambahkan `username`, `nik`, `id_regions`, `id_branch`, `id_service_areas`, dan `role` pada users. Akun lama diberi username `user-ID` (akun existing saat pembaruan: **user-1**), dengan kata sandi tetap. Username dapat diganti Superadmin melalui Kelola akun; username baru disimpan dalam huruf kecil dan unik. NIK adalah teks agar nol di depan dipertahankan. Region → Branch → Service Area divalidasi server; Branch utama harus termasuk daftar Branch penugasan. Data yang belum diketahui tetap kosong, tanpa NIK/penempatan rekaan. Migration tambahan sudah dijalankan pada its setelah backup; total 59 migration setelah penambahan antrean upload.

## Alur kerja

Sembilan menu dipertahankan: Dashboard, Project Plan, SPK, Pembayaran, BA PP, Inbox Approval, Master Designator, Laporan, Pengaturan. BOQ menjadi langkah pertama PP; BA KH berada dalam proses SPK. Alur terbaru: [WORKFLOW_V3](docs/WORKFLOW_V3.md); versi sebelumnya tetap menjadi referensi historis.

1. Admin Konstruksi/Superadmin mengisi BOQ dan rencana PP, memilih lima approver, lalu mengajukan.
2. **PM → Admin Area → Mgr Deployment → Mgr Project Support → Head of PMO** menyetujui berurutan. PP Sah/BA KH/SPK memerlukan 5/5.
3. Termin baru menyalin kelima approver PP. Setelah 5/5, dokumen dapat dicetak untuk TTD fisik dan kuantitas terkunci.
4. Admin mengunggah scan privat, **Finance menyetujui/memverifikasi scan terbaru**, kemudian mencatat APM yang melunasi seluruh tagihan secara atomik. Keputusan Finance dan koreksi berkas memiliki riwayat tersendiri.
5. Maksimal tiga termin, termin ketiga wajib Final, tidak ada termin setelah Final lebih awal. APM valid tetap diperlukan sebelum termin berikutnya. BA PP Sah mendahului pelepasan/PP lanjutan dan anggaran root tidak dihitung dua kali.

Dokumen versi 1/2 yang sudah tersimpan mempertahankan riwayat/aturan lamanya. Untuk termin baru dari PP lama, tetapkan lima approver pembayaran berikutnya pada detail PP. Penanggung jawab termin yang sudah tersimpan tidak berubah. PP lanjutan baru memakai versi 3.

**Penolakan PP/termin versi 3** wajib disertai catatan. Admin Konstruksi dapat memperbaiki dan mengajukan ulang dokumen yang sama; lima approval dimulai kembali dari PM. Riwayat penolakan, nomor PP/termin, dan lampiran tetap dipertahankan. Pengajuan tidak otomatis masuk ke approver sampai admin mengirim ulang. Tidak perlu migration tambahan. Lihat [APPROVAL_RESUBMISSION](docs/APPROVAL_RESUBMISSION.md).

Header PP berurutan ID Project, Branch, Unit Kerja (Konstruksi/Operation), No PP otomatis. Penomoran global workspace diatur Superadmin melalui Pengaturan → Penomoran PP. Format bawaan `{SEQ}/LG.000/TA-03{BRANCH}/{MM}-{YYYY}`, contoh `0001/LG.000/TA-03R424/11-2026`. Kode diambil dari `branches.kode_branch`, waktu server Jakarta, urutan minimal empat digit tanpa reset otomatis. Nomor yang sudah diberikan tetap dipertahankan. Harga server, ceiling per komponen dan ledger volume maksimum tiga desimal tetap berlaku. Dokumen historis versi 1 tetap menggunakan aturan historisnya.

**Nomor BA KH dan SPK otomatis mengikuti No PP:** PP `0002/LG.000/TA-03R546/11-2026` menghasilkan BA KH `0002-01/LG.000/TA-03R546/11-2026` dan SPK `0002-02/LG.000/TA-03R546/11-2026`. Form nomor baca saja; Laravel menghitung ulang dari PP tersimpan. Dokumen Terbit/Sah mempertahankan nomor historis. Tidak perlu migration tambahan. Lihat [CONTRACT_NUMBERING](docs/CONTRACT_NUMBERING.md).

**Satu ID Project dapat dipakai beberapa PP**, masing-masing dengan No PP, BOQ, approval dan pembayaran sendiri. Klik ikon **riwayat/timeline** pada kolom Aksi di tabel Project Plan untuk membuka seluruh PP pada ID Project yang sama. Timeline menampilkan tahap approver yang ditunggu, BA KH/SPK, pengajuan termin, scan/Finance, APM, riwayat keputusan dan aktivitas. Filter PP tersedia; pengelompokan mengabaikan spasi tepi/perbedaan huruf besar-kecil dan tetap mengikuti akses Branch. Kolom Jenis PP di tabel utama dihapus; relasi induk/lanjutan tetap tersedia pada detail. Lihat [PROJECT_TIMELINE](docs/PROJECT_TIMELINE.md).

**Upload BOQ Excel sudah nyata** untuk format contoh OSP FO yang dikirim: sheet BoQ, header baris 6–7, kode B, satuan D, harga E/F, volume G. File asli disimpan privat dan baris positif dicocokkan ke paket KHS; Material/Jasa dipisahkan. Contoh 14 pekerjaan menghasilkan 26 komponen dan BOQ Owner Rp140.056.789. Harga Excel hanya pembanding; PP induk v3 editable langsung memakai harga KHS database tanpa alasan/konfirmasi selisih. Urutan sekarang **1. Header PP → 2. BOQ Plan**; Total Nilai Header baca saja, Rp0 sebelum upload lalu otomatis mengikuti BOQ. Migration CHECK draf Rp0 perlu dijalankan saat deploy dan belum diterapkan agen pada its aktif. [Perilaku dan deployment](docs/PP_HEADER_BOQ_KHS.md). Draf dapat disimpan setelah Header PP lengkap, tanpa BOQ, jadwal lengkap atau kelima approver. Jika BOQ sudah diisi, barisnya tetap harus valid; seluruh persyaratan wajib saat pengajuan. Tombol **Muat Contoh BOQ (Simulasi)** tetap memuat contoh terpisah. Format dan batas: [BOQ_IMPORT](docs/BOQ_IMPORT.md).

Pendahuluan & Tim serta Jadwal Proyek pada PP versi 3 kini mengikuti template Word kiriman: redaksi dan aktivitas terkunci, hanya HK jadwal yang dapat diubah. Total durasi dan tanggal tahap dihitung otomatis dari Saat Penggunaan. Kurva S dihilangkan dari form dan preview. Anggaran & Margin kini memuat tabel Owner dari BOQ Plan, BOQ Mandor per designator, baris Material Non Stock/BOP yang dapat ditambah atau dihapus, perizinan dan margin otomatis. Form serta validasi Batas maksimal BOP/Referensi Cost Structure sudah dihapus; rincian dan total BOP tetap divalidasi serta masuk COGS. Poin 5 otomatis merekap nilai Jasa Mandor, Material BOQ Mandor bila ada, Material Non Stock, BOP dan perizinan, tanpa memilih termin/tanggal atau membagi nilai manual. Kategori nol disembunyikan; reimbursement perizinan tetap terpisah dari COGS. Kolom designator, uraian pekerjaan dan satuan dipisahkan pada kedua BOQ, dengan tabel rapat bergaris pada form dan preview. Risiko dipilih melalui checklist; komunikasi, kualitas dan penutup mengikuti teks tetap. Tabel penutup PP baru memakai empat jabatan baku (PM, Mgr Project Support, Mgr Deployment, Head of PMO); lima approval tetap wajib termasuk Admin Area. Dokumen Business Support historis mempertahankan snapshot sebelumnya. Rincian anggaran: [PP_BUDGET_TEMPLATE](docs/PP_BUDGET_TEMPLATE.md). PP historis tetap dipertahankan. Rincian dan batas output: [PP_TEMPLATE](docs/PP_TEMPLATE.md).

Pada SPH Telkom Akses dan tab Harga Kesepakatan, harga Material/Jasa masing-masing dibatasi harga per satuan BOQ TA–Mandor pada PP yang dipilih; harga kesepakatan juga tetap dibatasi KHS. Nilai awal mengikuti harga Mandor; kelebihan memunculkan peringatan langsung dan ditolak Laravel saat simpan/terbit/pengesahan. Dokumen terbit serta PP historis tanpa rincian BOQ Mandor mempertahankan aturan lamanya. Rincian: [SPH_THRESHOLD](docs/SPH_THRESHOLD.md).

**Simpan Draft PP dan Preview:** setelah Header lengkap, **Simpan Draft** menunggu konfirmasi Laravel lalu kembali ke daftar Project Plan dengan status Draft. PP baru selalu membuka isian bersih; cache edit tetap per-ID PP. Pada Preview PP, kolom TTD menampilkan cap **APPROVED** hanya untuk keputusan approver pada siklus aktif; saat cetak/Simpan PDF browser cap dan status disembunyikan sehingga ruang TTD basah kosong. Lihat [PP_DRAFTS_PREVIEW](docs/PP_DRAFTS_PREVIEW.md).

## Database dan penyimpanan

| Data | Lokasi/aturan |
|---|---|
| Akun login | `its.users`: id_user, username, nik, id_regions, id_branch, id_service_areas, role, password hash Laravel |
| Peran/Branch pengguna | `roles`, `user_assignments`, `branches` |
| Branch dan kode PP | Master relasional `branches.kode_branch` |
| Harga/acuan BOQ | `designators`, `designator_types`, `packages`, `designator_package_prices` |
| Transaksi workflow | Tabel bisnis MySQL: `project_plans`, BOQ, kontrak, SPK, pembayaran dan approval; snapshot lengkap per dokumen |
| Arsip workspace | `prototype_workspaces.state` dipertahankan sebagai arsip sebelum pemindahan, bukan sumber transaksi aktif |
| Audit | `prototype_audits`: akun `actor_user_id`, role, perintah, request UUID, revisi dan hash |
| Eviden pekerjaan | `storage/app/private/work-evidence/`; path SQL pada `document_files.storage_key`, relasi `term_work_evidence` |
| Scan nyata | `storage/app/private/prototype-scans/`, tidak dilayani sebagai aset publik |
| BOQ Excel asli dan manifest | `storage/app/private/prototype-boq/`, metadata sumber tertaut pada PP; unduhan mengikuti akses Branch |
| Draft/tema | localStorage browser; draft dipisahkan per akun dan dibersihkan saat keluar |
| SQLite lama | `database/database.sqlite`, dipertahankan; tidak otomatis diimpor ke MySQL |

Workspace akun baru dimulai tanpa transaksi rekaan. Workspace sesi demo lama dan data SQLite tidak dihapus atau digabungkan otomatis. Hanya dokumen dari Branch penugasan yang dikirim ke akun, termasuk data terkait, aktivitas, CSV, cadangan JSON, serta akses file scan. Penetapan workspace berasal dari server, tidak menerima ID kepemilikan client. Approval/audit memakai identitas login pada setiap permintaan, bukan role terakhir yang tersimpan di workspace bersama. Perintah pergantian role, reset skenario, penggantian profil/pengguna demo dan perubahan master sintetis ditolak di jalur login.

Master yang sudah diimpor memuat 16 Branch, 724 designator dan 1.030 harga paket. Semua 2.173 baris sumber dan ID aslinya dipertahankan. Komponen Material/Jasa mengikuti jenis designator sumber (ID tipe 1/2), tidak digabung berdasarkan kemiripan nama; tujuh harga nol tetap nol. Master aktif kini dikelola Superadmin melalui **Master Designator → Designator / KHS / Paket KHS**, dengan tambah, edit, hapus arsip dan ikon bertooltip. Peran lain hanya melihat; identitas yang sudah dipakai BOQ dilindungi. Lihat [MASTER_DESIGNATOR](docs/MASTER_DESIGNATOR.md). Counter versi lokal membantu snapshot workflow dan bukan metadata kontrak KHS resmi. Referensi/periode KHS serta pemetaan audit user sumber belum tersedia.

CSV/JSON dibuat Laravel dari data sesuai akses. UUID permintaan mencegah transaksi ganda; revisi mencegah tab/akun menimpa data lebih baru. CSV menetralkan teks formula. Unduhan JSON tidak mencakup file scan/Excel asli atau hash kata sandi, cookie, session key dan kredensial database.

Tanggal Mulai dan Tanggal Selesai pada **Dokumen BA KH** otomatis mengikuti jadwal PP terpilih dan tampil baca saja untuk dokumen baru/draft. Laravel menghitung ulang saat simpan/generate/pengesahan; draft lokal lama tidak menimpa periode otomatis. Dokumen Terbit/Sah mempertahankan snapshot tanggalnya. Tidak perlu migration tambahan. Detail: [BAKH_SCHEDULE](docs/BAKH_SCHEDULE.md).

Pada detail **Pembayaran/Termin**, Admin dapat mengunggah **eviden pekerjaan PDF/JPG/PNG/WebP** saat Draft/Dikembalikan (maksimal 10 file aktif, 10 MB per file). Approver dapat preview/unduh langsung dari Inbox Approval. File privat tersimpan di server; path dicatat pada `document_files.storage_key` dan relasi termin pada `term_work_evidence`. Lampiran terkunci selama approval; penghapusan saat koreksi tetap menyimpan riwayat. Migration sudah diterapkan ke its. Detail: [TERM_WORK_EVIDENCE](docs/TERM_WORK_EVIDENCE.md).

## Struktur dan pengujian

| Lokasi | Fungsi |
|---|---|
| `routes/web.php`, `bootstrap/app.php` | Route dan perlindungan login |
| `app/Services/AccountAccess.php` | Peran dan penugasan akun dari SQL |
| `app/Services/AuthenticatedWorkspace.php` | Master SQL, identitas server dan batas Branch |
| `app/Http/Controllers/AuthController.php`, `AccountController.php` | Login, penyiapan awal dan pengelolaan akun |
| `app/Services/PrototypeDomain.php`, `PrototypeWorkflowV2.php`, `PrototypeApprovalChain.php` | Validasi bisnis otoritatif dan versi approval |
| `app/Services/PrototypeWorkspaceService.php` | Penyimpanan, transaksi, revisi dan audit |
| `resources/views/auth/`, `resources/js/area3/auth.css` | Halaman login dan kelola akun |
| `resources/js/area3/` | React, preview, form dan perhitungan |
| `database/demo/` | Fixture sintetis untuk regresi, tidak dimuat ke workspace akun |
| `tests/Feature/`, `tests/Frontend/` | Pengujian keamanan/alur dan invariant |

```sh
/Applications/XAMPP/xamppfiles/bin/php artisan test --compact
npm test
npm run build
python3 -m unittest discover -s tools -p test_mysql_concept.py -v
```

Tes PHP memakai SQLite `:memory:` dengan bootstrap fail-closed, termasuk bila cache konfigurasi tersedia. Jangan menjalankan tes terhadap database aktif. Bukti, hasil uji browser terisolasi dan batas yang belum diuji: [LARAVEL_QA](docs/LARAVEL_QA.md).

## Batas prototype

- Login/peran dan transaksi utama sudah memakai MySQL its. Rincian dinamis/historis masih memakai snapshot JSON per dokumen; beberapa tabel konsep belum menjadi sumber aplikasi. Lihat [MYSQL_RUNTIME](docs/MYSQL_RUNTIME.md). Audit login/logout dan perubahan akun belum terpusat; audit workflow sudah tersedia.
- Impor Excel mendukung layout OSP FO kiriman, harga komponen kosong dan hasil angka rumus yang sudah tersimpan. Aplikasi tidak menghitung ulang rumus; cache hilang/error dan master KHS yang belum tersedia tetap ditolak. Lihat [BOQ_IMPORT](docs/BOQ_IMPORT.md). Tombol contoh tidak tersedia pada aplikasi login. Retensi/pembersihan file unggahan belum otomatis.
- Scan disimpan nyata, namun keaslian TTD diverifikasi manusia. APM adalah pencatatan pelunasan manual, tidak memanggil bank atau membuktikan transfer. Reversal belum tersedia.
- Dokumen masih preview HTML/cetak browser, belum generator DOCX/PDF server atau tanda tangan elektronik. Tidak membuat tanda tangan rekaan.
- Reset/skenario sintetis hanya fixture/offline; tidak tersedia pada workspace akun bersama. Belum ada pemulihan/impor cadangan JSON melalui UI.
- Pengujian ini tidak mencakup beban produksi, MFA/SSO atau pengiriman reset email.

Referensi 46 tabel bernama ID khusus: [MYSQL_CONCEPT](docs/MYSQL_CONCEPT.md), [MYSQL_MASTER_MAPPING](docs/MYSQL_MASTER_MAPPING.md). SQL adalah referensi; gunakan migration Laravel. Cadangan sebelum username/approval v3: `storage/app/private/backups/its-before-username-approval-v3-20261104-112005.sql`. Data lama diverifikasi tetap identik (kolom lama users termasuk password, workspace/audit dan delapan master) pada `docs/qa/username-approval-v3-preservation-20261104.json`. Cadangan sebelum integrasi akun sebelumnya disimpan privat pada `storage/app/private/backups/its-before-auth-20261104-083449.sql`. Insiden pemulihan data demo sebelumnya tetap tercatat dalam QA dan tidak diklaim selesai oleh perubahan ini.


## Telegram Approval — 18 November 2026

Pengaturan → Telegram (Superadmin) dan Profil & Preferensi → Telegram Approval tersedia untuk pengingat pribadi per satu jam. Migration tambahan enam tabel terpisah dari data transaksi; default nonaktif. Token/webhook/scheduler/worker notifikasi memerlukan setup server, belum diaktifkan otomatis. Lihat [panduan bot dan aaPanel langkah demi langkah](docs/TELEGRAM_APPROVAL.md) serta [bukti pengujian dan batas](docs/qa/telegram-approval-20261118.json).


**19 November 2026 — Tempat penandatanganan dokumen:** BA KH, SPK, BA RP dan BA PP memakai Branch PP terkait pada form/preview/Word/cetak/paket, dengan tanggal tersimpan. Tabel VIII.PENUTUP PP tetap termasuk kolom tanggal kosong sesuai konfirmasi pengguna. Tidak memerlukan migration atau backfill dokumen lama. [Perilaku, verifikasi dan deployment](docs/DOCUMENT_SIGNING_PLACE.md).


## 19 November 2026 — Pengesahan BA RP dan tanggal BA PP tersendiri

Menambah tombol Langkah Berikutnya, Sahkan BA RP pada card dokumen, lalu Buat BA PP eksplisit dan Sahkan BA PP. New server marker barpFlow=attest-before-bapp-v1 menghindari pembuatan BA PP dari simpan draf; attestation source/actor/time, revision/receipt/Branch/unit/Head/upload guards dan invalidasi dua dokumen menjaga sumber. Tanggal BA RP dan BA PP dipilih terpisah, tempat otomatis Branch, kalender valid, legacy read memakai tanggal tersimpan tanpa backfill. Word/cetak BARP Sah tersedia dengan parent Sah, BAPP Draft tetap dikunci terpisah. Revisi setelah penolakan tetap melalui kasbon versi baru/all-seven restart. Existing JSON/tabel,0migration/APIendpoint/dependency/poller/live write. Detail serta batas verifikasi: [WORK_DOCUMENTS_FLOW](docs/WORK_DOCUMENTS_FLOW.md), [QA](docs/qa/barp-attestation-dates-20261119.json).


## 19 November 2026 — Jalur BA PP Termin 2 dari BA RP lama tersimpan

Memperbaiki tombol lanjut yang terhenti pada BA RP legacy terkunci. Admin kini dapat memilih Buat BA PP dari BA RP Tersimpan untuk exact unpaid term yang memenuhi prepareBapp existing, termasuk Diajukan/Disetujui. Termin1 lunas dan approval/history/isi BARP Termin2 tetap; tidak membuat term lain/markSah palsu/reset status. Form pending/approved tetap perlu pengembalian/penolakan nyata untuk koreksi. New BARP gate, scope dan settlement guards tetap. UI memakai loaded Map/20DOM/amount existing,0newSQL/API/schema/migration/live write. Lihat [WORK_DOCUMENTS_FLOW](docs/WORK_DOCUMENTS_FLOW.md) dan [QA](docs/qa/legacy-barp-bapp-20261119.json).


## 19 November 2026 — Optimasi workspace, BOQ dan App shell

Pembacaan workspace runtime tidak memuat arsip state; lookup PP berubah dibatch, BOQ/jadwal/biaya/tim/anggaran ditulis dalam batch dengan preflight identitas komponen dan rollback. Audit/receipt berbagi hash identik percommand. Inbox/search App memakai memo state/query, hasil6PP-first dan Map exactdeal. Nominal, zero/nullable, snapshot/source/history/paid/Branch/unit/approval/private/ledger dan lock tetap; tanpa migration/indeks/API/poller/cacheakses baru atau livewrite. Full-write20PP1330→353query; PP500BOQ/1000komponen59query; completePPHTTP98→75 danbudgetupdate84→55 pada fixture isolated. Batas load/server/bootstrap/Word serta hasil lengkap: [PERFORMANCE_OPTIMIZATION](docs/PERFORMANCE_OPTIMIZATION.md), [QA](docs/qa/performance-optimization-20261119.json).
