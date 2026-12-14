# EVP dan tipografi dokumen — 14 Desember 2026

## Perilaku

EVP Area Jawa Bali pada PP dan kasbon adalah **JOKO WIYONO**, NIK **730335**. Sumber presentasi tunggal berada di `resources/js/area3/evp-signatory.ts`. Berlaku pada dokumen yang dibuka ulang, preview, Word, cetak/Save PDF browser dan Unduh Semua; file yang sudah diunduh sebelumnya tidak diubah.

Snapshot kasbon terenkripsi lama tidak ditulis ulang oleh GET. Renderer menampilkan pejabat terkini sesuai permintaan pengguna. Penerbitan/revisi kasbon baru yang memang diizinkan menyimpan nama canonical di backend dalam transaksi existing, setelah hash dan replay input asli diperiksa. Default lama sebelum hash sengaja dipertahankan agar receipt permintaan lama tetap cocok. Tidak ada pembaruan massal database.

Mark PP tetap administratif otomatis seperti sebelumnya. Mark EVP kasbon tetap memerlukan keputusan Mgr Finance yang sah sesuai kasbon/akun yang dipilih; perubahan nama tidak membuat keputusan approval baru. Cap tidak ditampilkan pada Word/cetak/PDF, ruang TTD basah tetap kosong. Tanggal kolom VIII.PENUTUP dan tanggal pada cap tetap mengikuti aturan terkini (kosong/tidak ditampilkan).

## Font dan tata letak

Semua teks di dalam `.document` menggunakan **Calibri 11pt**, termasuk judul, tabel, catatan dan penandatangan. Layer CSS khusus mengalahkan aturan print tabel lama yang lebih kecil tanpa mengubah font navigasi/form aplikasi. Export Word menerapkan default dan run formatting11pt pada XML Word yang dihasilkan; font theme override dihapus. Media/logo dan berkas Excel tidak diubah.

**Semua halaman PP tetap A4 portrait**, sesuai konfirmasi pengguna. BOQ Owner dan Mandor pada preview/Word disusun sebagai blok empat kolom untuk setiap designator: identitas designator/uraian/satuan, kemudian Komponen/Volume/Harga Satuan/Jumlah. Material dan Jasa terpisah, harga/volume/total/perbandingan tetap dari sumber yang sama. Tabel input editor tetap. Pemisah Word mencegah blok berdekatan tergabung dan mengulang header item lain. Jumlah halaman dapat bertambah. Lebar angka pada tabel SPK dan lampiran rekonsiliasi diperbaiki; orientasi lampiran landscape existing tetap.

Font tidak disematkan/didistribusikan. Jika Calibri tidak tersedia, browser/Word memakai fallback. Mesin pengujian tidak memiliki Calibri; LibreOffice memakai **Carlito** dan glyph checkbox fallback. Metadata Word dan ukuran11pt terverifikasi, tetapi kesamaan glyph Calibri asli di semua perangkat tidak diklaim.

## Optimasi dan keselamatan data

`document-typography.ts` melakukan satu pass formatting pada tag self-closing yang memang dihasilkan generator internal. Bukan parser unggahan Word. `ooxml-zip.ts` menerapkannya hanya untuk paket Word dan string XML, tanpa memodifikasi binary/media atau XML Excel. Helper idempotent; isi teks, nomor, grid, relasi, orientasi dan ruang tanda tangan dipertahankan.

Tidak ada query, endpoint, polling, dependency atau migration baru. Baris BOQ memakai graph/perhitungan existing. Query private kasbon existing tetap3service/6HTTP. Benchmark internal format10.000run/2,22MB×5: empat pass4826,786ms menjadi satu pass30,028ms dengan output sama; bukan ukuran performa server. Source BOQ, nilai uang/PPh/transfer, volume, PID, scope/role, keputusan dan riwayat tidak diubah.

## Verifikasi dan penerapan

FullPHP614tests/29.139assertions, fokus tambahan2tests/82assertions, frontend553, TypeScript/Vite dan verifikasi54manifest/45preload×3 lulus. Fixture kedua unit mencakup22Word individual/gabungan; semua halaman kedua paket hasil render (15halaman/unit, PP5halaman portrait) diperiksa visual. Browser actualReact memakai API mock,3lebar×2tema, tanpa write/JSerror. Batas dan hasil rinci ada di [audit](qa/evp-calibri-documents-20261214.json).

Penerapan oleh operator: pull source, jalankan `npm run build` dan `npm run check:assets`, bersihkan cache aplikasi bila diperlukan (`php artisan optimize:clear`), lalu muat ulang halaman. Tidak ada migration atau restart worker khusus untuk perubahan ini. Agent tidak mengubah database aktif, `.env`, worker/server, Dompis, commit/push maupun deployment. Pengujian bukan bukti hasil aaPanel, MySQL fisik, Word desktop atau beban server produksi.
