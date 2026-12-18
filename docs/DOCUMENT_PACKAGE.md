# Paket dokumen PP sampai Lampiran BA PP — 16 November 2026

## 18 Desember 2026 — Unduh Berkas per LOP

Menu **Unduh Berkas** menampilkan LOP yang ada di workspace akun. Satu baris memakai PP induk dan mencakup PP lanjutan yang terlihat dalam rantai yang sama. PID yang sama pada LOP terpisah tidak menggabungkan berkas. Daftar 20 per halaman dan pencarian memakai data workspace yang sudah dimuat.

Urutan paket mengikuti jenis dokumen: Form Kasbon → Rekap Pertanggungan → Pertanggungan IF Project → Perincian Nota → Kuitansi → eviden rekening dan KTP Mandor → BA Eviden Pekerjaan dan lampiran → BAPP dan lampiran → BARP dan lampiran → BAPPM → BARM → SPK dan lampiran → BAKH dan lampiran → PP. Tiap jenis memuat termin yang tersedia dalam urutan pembayaran pada SPK masing-masing.

Dokumen yang belum selesai mengikuti syarat cetak dan versi aktifnya. Lampiran yang gagal dibaca dilewati dan dicatat pada hasil unduh. Paket dapat terbentuk sejak PP tersedia. Format utama satu Word gabungan. Jika penggabung Word melewati batas atau format bagian tidak kompatibel, paket memakai ZIP berisi Word individual bernomor sesuai urutan, mengikuti batas ukuran ZIP browser yang sudah ada.

Sumber privat baru dimuat saat tombol dikonfirmasi. Satu GET kasbon aktif per termin dipakai bersama oleh Form Kasbon dan ketiga dokumen IF Project. Eviden Mandor memakai file tersimpan dan hak akses Master Mandor. Tidak ada endpoint API, migrasi, atau perubahan data. Tombol unduh gabungan di BA PP memakai alur sebelumnya.

Uji browser dengan data sintetis menghasilkan Word 19 bagian saat satu gambar lampiran tidak tersedia dan Word satu bagian untuk LOP yang hanya berisi PP. Uji frontend juga memeriksa urutan ZIP, versi IF Project, dan pemisahan dua LOP dengan PID sama.

Tombol **Preview Semua Dokumen** pada baris LOP memakai daftar dan urutan paket yang sama. Form Kasbon dan tiga dokumen IF Project berbagi satu pembacaan kasbon aktif per termin setelah preview dibuka. Dokumen lain dapat ditampilkan sambil menunggu kasbon. Gambar lampiran yang gagal dimuat dilewati dan preview tetap dapat dibaca.

## 14 December 2026 — Unduh Semua sejak BA PP Sah

Permintaan terbaru menghapus syarat approval Finance dan pelunasan dari paket gabungan, termasuk Parsial. Tombol shared pada daftar/detail/timeline tersedia setelah BA PP Sah, PP/BA KH/SPK Sah, dan BA RP serta sumber BA PP masih sesuai. Berlaku Konstruksi/Operation. Current pengajuan boleh Draft/Diajukan/Disetujui; pengajuan dikembalikan/ditolak harus diperbaiki dahulu. Legacy BARP tanpa marker pengesahan tetap mengikuti gate cetak existing; tidak mengarang pengesahan historis.

Paket selalu mencakup pengajuan current meskipun belum approval; pengajuan sebelumnya hanya yang Disetujui dan keputusan aktual lengkap, pada SPK sama dengan nomor lebih kecil. Tidak mencampur PID/sibling/future. Kasbon aktif yang sudah tersimpan wajib dibaca melalui endpoint private current-only existing; jika belum dibuat, paket berisi dokumen tersedia tanpa kasbon dan memberi petunjuk unduh ulang sesudah kasbon disimpan. Role/Branch/unit/assignee/UUID/no-store/abort/error/YA-TIDAK tetap. Tidak mengubah approval, status pembayaran, nominal, snapshot, ledger, release atau PP lanjutan; cap hanya keputusan aktual dan TTD Word/cetak tetap kosong.

Resolver memakai graph loaded dan exact lineage existing; tidak menambah SQL/API/schema/migration/poller/dependency atau request privat pada daftar. Hanya saat modal dibuka: satu GET per kasbon aktif, maksimum3. Current-only regression tetap3service/6HTTPquery. Deploy source+build/checkassets dan refresh halaman, tanpa migration/workerrestart khusus. Bukti dan batas pengujian: [QA](qa/document-package-before-finance-20261214.json). Bagian bertanggal sebelumnya di bawah adalah aturan historis bila bertentangan dengan revisi ini.


## 23 November 2026 — Paket Parsial setelah Finance menandai lunas

Permintaan terbaru membuka Unduh Semua pada termin Parsial yang sudah dilunasi Finance, menggantikan batas Final-only untuk kasus ini. Tombol shared tersedia di Aksi daftar BA PP, detail dan timeline. BA PP harus Sah sesuai sumber BA RP, parent PP/BA KH/SPK Sah, status pembayaran Disetujui dan semua keputusan aktual lengkap dengan assignee/UUID kasbon aktif. Parsial juga wajib canonical settlement, nilai terbayar penuh sesuai `paymentDue` dan bukti transfer terikat kasbon aktif pada settlement-v2. Upload bukti saja, approval saja, pembayaran sebagian, APM teks saja, history yang dicabut atau paid sibling tidak membuka tombol. APM tetap opsional pada pelunasan berbukti transfer. Final mempertahankan gate ekspor existing: parent dan BA PP Sah serta approval lengkap; tidak menambahkan kewajiban lunas baru pada Final.

Resolver kini memakai **current** untuk pengajuan yang dipilih: exact BA PP → term → SPK → BA KH → PP, tanpa fallback ke Final/SPK lain/Project code. Paket Parsial1 berakhir pada BA PP/lampiran pengajuan1; Parsial2 mencakup pengajuan sebelumnya yang approved pada SPK sama dan berakhir pada BA PP/lampiran2. Hanya nomor sampai current, maksimal3term. Kasbon versi aktif tiap pengajuan disertakan; dokumen legacy tanpa kasbon/BA PP sebelumnya tidak dibuatkan snapshot baru. Dokumen yang diwajibkan marker baru tetap harus lengkap/current. Nomor dan tanggal BA PP current diteruskan ke renderer HTML seperti Word, sehingga tanggal tersimpan BA PP tidak tertukar dengan tanggal BA RP.

Nama berkas Parsial memakai suffix **_Termin-1 / _Termin-2**; nama Final existing tetap. Word dan PDF menggunakan susunan dokumen yang sama serta TTD basah kosong. Gaya print scoped paket memaksa kertas putih/teks hitam saat workspace dark mode; tema layar dan print dokumen individual tidak diubah. Ekspor tetap meminta YA/TIDAK, busy guard dan UUID identity-bound lazy kasbon read. Tidak menandai PP selesai, tidak melepaskan volume, tidak membuat PP lanjutan atau mengubah status/nominal/ledger/private data.

Gate list/detail memakai relasi loaded yang sudah tersedia dari readmodel, tanpa membangun seluruh paket/decrypt/fetch privat perbaris. Resolver lengkap baru saat modal/export, current-only GET tetap service3/HTTP6query pada fixture. Tidak ada API/schema/migration/dependency/poller/query baru, perubahan PHP/SQL atau its aktif/env/worker/server/Dompis. Build aset terbaru dan refresh halaman saat deploy; migration fitur sebelumnya tetap mengikuti panduannya sendiri. Actual QA dan batas: [partial-package-paid-20261123.json](qa/partial-package-paid-20261123.json).


## Penggunaan dan isi

Pada menu **BA PP**, baris berstatus **Sah** memiliki ikon **Unduh semua dokumen · Word / PDF** pada kolom Aksi. Ikon yang sama tersedia di detail BA PP dan bagian BA PP pada timeline. Membuka ikon menampilkan preview seluruh paket; unduh dan cetak meminta konfirmasi YA/TIDAK.

Urutannya: Project Plan lengkap → BA KH → Lampiran BA KH → SPK → Lampiran SPK → BARP + Lampiran BARP + kasbon untuk setiap pembayaran yang Disetujui, urut nomor → BA PP → Lampiran BA PP. Pengguna mengonfirmasi kasbon setiap pembayaran ikut. Hanya versi kasbon aktif tersimpan yang dibaca; versi lama/rejected tidak digabung. Pembayaran historis tanpa kasbon tidak dibuatkan berkas atau persetujuan baru dan ditandai pada informasi paket.

**Unduh Semua · Word (.docx)** menghasilkan satu Word native editable. **Cetak / Simpan PDF** membuka pencetakan browser untuk seluruh paket; pilih Simpan sebagai PDF untuk mendapatkan satu file. Surat tetap A4 portrait dan lampiran A4 landscape, menurut aturan masing-masing dokumen. Tanda tangan/cap hanya tampil pada preview sesuai keputusan sebenarnya; hasil Word/print mempunyai ruang TTD kosong. Tidak menggabungkan foto KTP/buku tabungan, eviden, scan TTD atau bukti transfer; unggahan privat tersebut tetap di endpoint berkasnya.

## Identitas dan pengamanan

Resolver mengikuti **BA PP → Final → SPK → kontrak BA KH → PP**, bukan ID Project yang mungkin digunakan beberapa PP. Pembayaran sebelumnya hanya dari SPK yang sama, nomor tidak melebihi Final, status Disetujui dan lolos gate cetak sebenarnya; maksimal3. PP/BA KH/SPK harus Sah dan Final lengkap. BA PP Draft tidak menampilkan ikon. Jika PP dibuka kembali untuk koreksi Head, pembentukan paket ditolak tanpa mengubah dokumen turunannya. Lunas/APM bukan syarat baru untuk mencetak berkas fisik; pengamanan pembayaran lama tetap.

Kasbon wajib tersedia sebelum ekspor jika pembayaran memiliki summary kasbon. UI memuat metadata privat saat modal dibuka, memeriksa UUID summary versus respons dan mengikat hasil ke fingerprint seluruh ID/UUID dalam paket. Pergantian versi langsung menonaktifkan ekspor dan mengosongkan tampilan kasbon lama. Akses gagal/UUID berubah membuat paket belum dapat diunduh/dicetak, dengan Coba Lagi. Tidak ada fallback rekening SPK terbaru atau pembuatan kasbon dari nominal bruto. Snapshot kasbon/penerima/quote/net lama dipakai apa adanya; tidak menghitung potongan PPh lagi.

GET lama `/api/finance/terms/{id}/kasbon` menerima opsi baca-saja `current_only=1`, digunakan bersama `documents_only=1`. Otorisasi role/Branch/workspace/selected approver/Head guard tetap melalui FinanceDocuments.authorize. SQL hanya memilih UUID aktif dari term SQL yang diotorisasi, maksimal1 record/3kolom; parameter UUID dari client tidak dapat memilih arsip. Tidak mengambil katalog berkas, tidak mendekripsi10versi lama dan tidak mengubah encrypted snapshot/annotation/riwayat. Respons private,no-store. Data kasbon hanya memori modal, bukan localStorage/global boot.

## Arsitektur dan performa

- `document-package.ts`: resolver read-only graph spesifik dan filename aman. `document-package-ui.tsx`: modal gabungan dari renderer existing, private read maksimum3request (satu per pembayaran), confirmation/busy/duplicate/abort/error guards. Pembacaan paket menggunakan state Branch-scoped yang telah dimuat.
- `document-package-docx.ts`: lazy generators existing dan PP dari capture DOM yang sama. `docx-merge.ts`: hanya ZIP stored dari generator internal, bukan parser upload pengguna; memisahkan style/numbering/bookmark/relationship ID, media/header dan section asli. Header kosong eksplisit mencegah logo SPK diwariskan ke seluruh lampiran. Pada PDF gabungan, margin negatif letterhead SPK dinetralkan secara scoped agar gambar tidak melintas ke halaman landscape sebelumnya atau terpotong di kanan; cetak individual tetap. Metadata docProps asal tidak digabung; notes kosong tanpa referensi boleh dihilangkan, notes/comments aktif dan relasi eksternal ditolak. Word native, bukan altChunk/HTML/gambar dokumen.
- Maksimal20source packages (alur aktual maksimal16), total source48MiB, outputZIP64MiB. Tidak memangkas item; bila terlalu besar, minta unduh terpisah. Memori/CPU bertambah mengikuti isi dokumen; tidak diklaim sebagai benchmark ribuan baris atau server serentak.
- List BA PP membangun indeks PP/kontrak/SPK/term dan total sekali,20baris per halaman; ikon tidak melakukan join/GET privat per baris. Timeline mengelompokkan relasi per PP sekali dan aktivitas20per halaman. Pembuatan ulang model dokumen existing tetap mengikuti kompleksitas masing-masing.
- Lampiran SPK Word memperlebar TotalVol6%→8%, Uraian23%→21% tanpa perubahan isi, untuk mencegah digit total Rupiah turun sendiri. Perubahan berlaku juga pada unduhan individual karena renderer dibagi.
- Tidak ada endpoint baru, migration, dependency runtime, command mutasi, query saat list ikon dirender, perubahan workflow/uang/volume/akun/arsip atau perubahan database its aktif. Current-only lazy read fixture3query layanan/6HTTP; angka HTTP memakai konteks fixture autentikasi yang sama, bukan cold-session/load benchmark.

## Timeline dan detail terbaru

Ringkasan paket menunjukkan Draf PP → BA KH & SPK → Ajukan Paket →5approval. Pembayaran baru menunjukkan kasbon Admin sebelum7approval, lalu bukti transfer dan Tandai Lunas. Ketujuh role/nama/keputusan/tanggal ditampilkan dari assignment/keputusan yang tersimpan dan UUID kasbon aktif; bukan persetujuan palsu. Ditolak/dikembalikan tetap mengikuti resubmission server. Dokumen historis dan review tambahan Mgr Finance memakai marker aktualnya.

Scan fisik/NOK/OK tetap terpisah dari pembayaran. Timeline membedakan bruto, nilai kasbon/net dan terbayar; APM kosong pada alur kasbon dijelaskan opsional. Detail PP, pembayaran, inbox dan BA PP berbagi ringkasan read-only, tanpa mengajukan atau menyetujui otomatis. Kartu List Payment putih/surface solid, aksen ungu dan tanpa gradient; keterangan pelunasan tidak lagi menyatakan APM wajib.

## Pengujian dan deployment

Lihat [bukti QA](qa/document-package-20261116.json) dan [LARAVEL_QA](LARAVEL_QA.md). Pengujian memakai SQLite memory, fixture sintetis dan browser sementara dengan semua request diarahkan ke fixture lokal. Dua Word gabungan (13/17halaman) dirender dengan bundled LibreOffice; PDF browser14/18halaman, orientasi campuran/nonblank/ruang TTD kosong diperiksa. Paging Word dan browser memang dapat berbeda. Teks/tabel panjang dapat menambah halaman.

Belum diuji pada akun server aaPanel, Microsoft Word desktop, cetak fisik atau MySQL concurrent load. Tidak ada deploy/pull/migration/restart worker oleh agen. Setelah operator menerapkan kode, build aset (`npm run build`, `npm run check:assets`) dan refresh halaman. Fitur ini tidak memerlukan migration baru atau reset data; migration fitur sebelumnya tetap mengikuti panduannya sendiri.


## 17 November 2026 — Ikon Unduh Semua Dokumen

Tombol pembuka paket bersama memakai Lucide `Download` ukuran16 pada Aksi BA PP/detail/timeline. Ikon `Files` pada label isi modal tetap. Tooltip, akses/status Sah, isi paket, konfirmasi unduh dan cetak tetap. TypeScript/Vite serta pemeriksaan aset lulus; tanpa SQL/API/migration baru atau pengujian browser/server ulang.

## 18 November 2026 — BA PP sejak BA RP disimpan

Pengguna menegaskan BA PP dapat disahkan sebelum seluruh approval, sejak BA RP Final disimpan. Final pada alur baru/diadopsi eksplisit memakai source BARP server-owned dan menahan pengajuan pembayaran sampai BA PP Sah; perubahan BARP memerlukan pengesahan ulang. Dokumen utama/lampiran BA PP Sah dapat Word/print lebih awal, ruang TTD kosong; tujuh approval/ledger/release dan full-package export gate tetap. Tidak ada migration atau perubahan massal data lama. Lihat [BAPP_BEFORE_PAYMENT](BAPP_BEFORE_PAYMENT.md) untuk cakupan, data historis, query, QA dan deploy.

## 19 November 2026 — BA RP dan BA PP setiap pengajuan sebelum pembayaran

Pengguna meminta alur sederhana SPK→BA RP+lampiran→Sahkan BA PP+lampiran→Kasbon/Pembayaran, dan mengonfirmasi Parsial juga wajib BA PP. Sidebar BA RP&BA PP dipindahkan sebelum Pembayaran dengan dua submenu/tab, daftar20/search, langkah bernomor dan satu tombol utama per tahap. Pengesahan/lanjut menunggu server, YA/TIDAK tetap, input aktual dipusatkan di BA RP, empat preview disediakan di pembayaran dan fitur release hanya Final/collapsible.

Marker server bapp-each-payment-v2/barp-each-payment-v2 pada transaksi baru memakai satu BA PP perterm existingFKfinal_term_id (tanpa typeCHECK), nomorBAPP/SPK/Tn unik, source-current invalidasi/riwayat pengesahan. v1/historical/paid tidak dibackfill; SiapkanBA PP adopsi lama eksplisit mempertahankan actualapproval/UUID. Kasbon/transfer/pelunasan menahan sumber belumSah, Partial tidak menutup PP atau membuka release/continuation. Paket Final mencakup BA PP Partial aktual/lampiran, max20parts; uang/PPh/7approval/Branch/unit/private gates tetap. Map-based loadedreadmodel/20DOM, no perrow SQL/API, safe listpoller existing; Partial transfer menambah satuindexedBAPPlookup sepertiFinal. Tidak ada migration/dependency/livewrite/its/env/server/Dompis change. [Aturan dan bukti QA](WORK_DOCUMENTS_FLOW.md).


## 19 November 2026 — Pengesahan BA RP dan tanggal BA PP tersendiri

Menambah tombol Langkah Berikutnya, Sahkan BA RP pada card dokumen, lalu Buat BA PP eksplisit dan Sahkan BA PP. New server marker barpFlow=attest-before-bapp-v1 menghindari pembuatan BA PP dari simpan draf; attestation source/actor/time, revision/receipt/Branch/unit/Head/upload guards dan invalidasi dua dokumen menjaga sumber. Tanggal BA RP dan BA PP dipilih terpisah, tempat otomatis Branch, kalender valid, legacy read memakai tanggal tersimpan tanpa backfill. Word/cetak BARP Sah tersedia dengan parent Sah, BAPP Draft tetap dikunci terpisah. Revisi setelah penolakan tetap melalui kasbon versi baru/all-seven restart. Existing JSON/tabel,0migration/APIendpoint/dependency/poller/live write. Detail serta batas verifikasi: [WORK_DOCUMENTS_FLOW](WORK_DOCUMENTS_FLOW.md), [QA](qa/barp-attestation-dates-20261119.json).
