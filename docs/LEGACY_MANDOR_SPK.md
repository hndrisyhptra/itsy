# Master Mandor pada SPK dari BA KH lama Sah — 30 November 2026

## Masalah dan cara pakai

Pemilihan Master Mandor pada BA KH menyimpan UUID+versi. Versi dapat berubah saat rekening/foto/master diperbarui. Permintaan “pilih ulang pada BA KH” benar untuk BA KH Draft, tetapi buntu jika BA KH lama sudah Sah dan snapshotnya terkunci.

Untuk jalur lama tersebut:

1. Buka Buat SPK dari BA KH Sah. **Simpan Draft** SPK terlebih dahulu; versi master lama tidak menghalangi penyimpanan draf ini dan tidak disalin secara otomatis.
2. Pada card **Identitas Mandor untuk SPK dari BA KH Sah**, klik **Hubungkan Master Mandor**, cari dan pilih orang yang sama. Jika SPK sudah terhubung, gunakan **Periksa Data Mandor Terbaru** untuk UUID master yang sama.
3. Periksa nama, NIK, alamat, rekening dan foto. Isi catatan pemeriksaan minimal 10 karakter tanpa mengulang NIK/rekening, centang pernyataan orang yang sama, lalu **Konfirmasi Identitas untuk SPK → YA**. TIDAK tidak mengirim pengaitan.
4. Sistem menyimpan salinan identitas/rekening/foto sebagai versi penerima SPK. Lanjutkan melengkapi SPK dan pengesahan menurut alur lama. Kelengkapan sebelum pengesahan tetap diperiksa oleh aturan yang sudah ada.

Pengaitan tidak mengganti Mandor pada BA KH, harga, volume, tanggal, nomor, status atau approval yang disahkan. Preview BA KH tetap memakai snapshot lamanya. Kasbon memakai snapshot penerima SPK yang disimpan; perubahan master berikutnya tidak memperbarui dokumen otomatis.

## Batas dan identitas

- Server mengenali jalur lama berdasarkan PP **Sah tanpa contractBundle v1**, BA KH **Sah** yang benar-benar merujuk PP tersebut, dan SPK **Draft** pada BA KH yang sama. Tidak memakai tanggal/prefix/nama sebagai flag migrasi dan tidak menerima flag legacy dari klien.
- Role pengelola SPK tetap Admin Konstruksi/Admin Operation/Superadmin, sesuai Branch/unit akun. Master global tidak membuka akses ke SPK Branch/unit lain. Koreksi khusus Head, Cancel, SPK Terbit/Sah, PP lanjutan dan BA RP/pembayaran menahan pengaitan.
- Bila UUID sumber master sudah tersimpan pada BA KH/SPK/profil, pilihan harus UUID yang sama; sumber-sumber yang saling bertentangan ditolak.
- Bila NIK penerima lama tersedia pada profil SPK, NIK master wajib sama. Perbedaan ditolak tanpa menampilkan nomor NIK pada pesan error.
- Bila UUID sumber maupun NIK lama belum tersedia, nama setelah normalisasi huruf besar/spasi harus sama, **ditambah konfirmasi eksplisit Admin dan catatan**. Nama bukan pencocokan otomatis atau bukti identitas. Nama berbeda memerlukan pemeriksaan/koreksi dokumen terpisah.
- Versi/revisi berubah → 409, periksa ulang. Tidak ada pemilihan pertama berdasarkan nama, pergantian orang, perubahan massal historis atau penurunan status dokumen untuk memaksa lewat.

Aturan Draft paket modern tetap sama: pemilihan BA KH Draft dan pembaruan SPK Draft mengikuti guard existing. Pengecualian ini hanya untuk jalur lama di atas; paket Sah baru tetap terkunci.

## Penyimpanan dan transaksi

Endpoint existing `/api/finance/spk/{id}/mandor` menerima tambahan `identityConfirmed` dan `reason` untuk pengaitan legacy. Kedua nilai wajib diperiksa server pada jalur legacy; body lama tetap kompatibel. Lock workspace/master, actor, scope, revisi dan UUID receipt digunakan kembali. Hash lama tetap sama jika dua field baru tidak dikirim; konfirmasi/catatan baru masuk fingerprint sehingga replay dengan alasan berbeda ditolak.

Snapshot terenkripsi `mandor_payee_profiles` dan salinan `finance_private_files` tetap memakai tabel existing. `mandor_changes` menyimpan audit terenkripsi pengaitan: dokumen sumber, versi lama/baru, pemeriksaan NIK/konfirmasi, actor dan catatan. Metadata non-PII `legacyMandorLink` pada JSON SPK hanya mencatat sumber, versi dan pelaku/waktu. Server mempertahankan marker pada simpan berikutnya dan mengabaikan marker kiriman klien.

Internal `_selectMasterMandor` memeriksa graph terkini lagi. Pada jalur lama hanya SPK yang diperbarui; BA KH tidak dimasukkan sebagai dokumen berubah. Tabel `contracts` juga memiliki kolom proyeksi SPK seperti alamat Mandor/nomor SPK; kolom bersama ini dapat mengikuti SPK. **`contracts.document_data` yang berisi snapshot BA KH, nama Mandor BA KH serta `project_plans` tetap**. Uji membedakan proyeksi SPK ini dari isi dokumen yang Sah.

Kegagalan audit/penyimpanan membatalkan profil/filemetadata/revisi/receipt sekaligus. Cleanup salinan menggunakan satu lookup ID file terhubung; salinan yang tidak terbukti aman dihapus tidak disentuh jika status database tidak dapat dipastikan. Dokumen/file asli tidak dihapus.

## Optimasi dan bukti

- Helper PHP/TS murni mengenali kondisi dari graph yang sudah dimuat; tidak ada query di helper. First-save legacy melewati lookup/dekripsi/copy master yang tidak akan dipakai.
- Satu query profil penerima terakhir sekaligus menyediakan NIK dan nomor versi baru, menggantikan MAX versi terpisah. Profil master didekripsi sekali dan dipakai ulang saat copy snapshot. Foto dibaca batch dua ID; cleanup tidak memakai query per foto.
- Pencarian tetap maksimal 20 hasil, debounce 350 ms dan pembatalan respons lama. UUID sumber yang sudah dikenal langsung membuka detail versi terkini setelah klik Hubungkan/Periksa, tanpa pencarian katalog. Pencarian dipakai bila sumber belum ada dan ditutup setelah pengaitan berhasil. Data privat hanya dimuat setelah pemilihan/periksa, bukan di boot/list/localStorage. Tidak ada endpoint, tabel, migration, dependency, poller atau worker baru.
- Fixture HTTP kedua unit: pengaitan legacy **54 query**, sama dengan jalur pemilihan modern existing. Tidak ada query tambahan pada operasi unrelated dari helper; perubahan master tetap eksplisit.
- Full backend **584 tes /17.970 assertions**, 125,664 detik/146,50 MB, PHP XAMPP 8.2.4, process512 MB, SQLite `:memory:`/fake disk dengan guard aktif. Filter legacy **6 tes /164 assertions**, 1,840 detik/60,50 MB. Frontend **534 tes**, 0 gagal/skip, 4889,95 ms. TypeScript/Vite/build/checkassets dan Pint/diffcheck diverifikasi.

Uji mencakup kedua unit, PP/BA KH snapshot utuh, UUID/nomor tetap, stale master pada first-save, pengaitan dan pembaruan versi eksplisit, NIK berbeda/orang berbeda, konfirmasi wajib, replay/body conflict, role/scope, paket modern Sah, Head correction, Terbit/Sah, term existing, pending upload dan rollback kegagalan audit akhir beserta cleanup salinan. Browser actualApp dengan API mock dipisahkan dalam [audit](qa/legacy-mandor-spk-20261130.json).

## Penerapan dan batas

Deploy source PHP/TS termasuk helper baru, build/checkassets dan bersihkan cache Laravel/site bila diperlukan oleh operator. **Tidak ada migration baru atau restart worker khusus** untuk fitur ini. Tidak ada GET backfill, penyesuaian status, resubmission atau penulisan ke database aktif .env/worker/server/Dompis oleh agen. Tidak diuji pada aaPanel/MySQL fisik/beban produksi/worker nyata/render Word-PDF baru; query count fixture bukan jaminan latensi server.
