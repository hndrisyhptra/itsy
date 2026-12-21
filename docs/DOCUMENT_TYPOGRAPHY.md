# EVP dan tipografi dokumen — 14 Desember 2026

## Pengaturan penandatangan dan kredit pengembang — 21 Desember 2026

Superadmin dapat menyimpan nama, jabatan, dan NIK di **Pengaturan → Penandatangan EVP**. Identitas workspace dipakai pada pratinjau, cetak, Word, dan paket PP serta Form Kasbon, termasuk saat dokumen lama dibuka. Draf IF Project baru memakai identitas yang sama sebagai nilai awal. Draf IF Project yang sudah disimpan memakai penandatangan yang tercatat di draf tersebut.

Kasbon baru menyimpan identitas EVP di snapshot penerbitan setelah pemeriksaan replay. Identitas aktif dibaca dari metadata workspace dengan satu kueri saat penerbitan. Pengaturan memakai alur perintah dengan revisi workspace dan audit yang sudah ada, tanpa migrasi baru.

Footer login dan workspace memakai teks kredit yang sama dari `config/app.php`. Konfigurasi tersebut hanya dibaca oleh tampilan dan berada di luar pengaturan yang dapat disimpan pengguna.

## Perilaku

EVP Area Jawa Bali pada PP dan kasbon adalah **JOKO WIYONO**, NIK **730335**. Sumber presentasi tunggal berada di `resources/js/area3/evp-signatory.ts`. Berlaku pada dokumen yang dibuka ulang, preview, Word, cetak/Save PDF browser dan Unduh Semua; file yang sudah diunduh sebelumnya tidak diubah.

Snapshot kasbon terenkripsi lama tidak ditulis ulang oleh GET. Renderer menampilkan pejabat terkini sesuai permintaan pengguna. Penerbitan/revisi kasbon baru yang memang diizinkan menyimpan nama canonical di backend dalam transaksi existing, setelah hash dan replay input asli diperiksa. Default lama sebelum hash sengaja dipertahankan agar receipt permintaan lama tetap cocok. Tidak ada pembaruan massal database.

Mark PP tetap administratif otomatis seperti sebelumnya. Mark EVP kasbon tetap memerlukan keputusan Mgr Finance yang sah sesuai kasbon/akun yang dipilih; perubahan nama tidak membuat keputusan approval baru. Cap tidak ditampilkan pada Word/cetak/PDF, ruang TTD basah tetap kosong. Tanggal kolom VIII.PENUTUP dan tanggal pada cap tetap mengikuti aturan terkini (kosong/tidak ditampilkan).

## Font dan tata letak

Preview, cetak/PDF, dan Word memakai **Calibri** dengan ukuran huruf dari template sebelum perubahan tipografi. Ukuran judul dan tabel, spasi, margin, serta orientasi mengikuti template masing-masing. CSS menerapkan keluarga font hanya di dokumen. Word mengganti keluarga font dan referensi font tema pada bagian OOXML Word.

PP kembali memakai tabel BOQ Owner **9 kolom** dan Mandor **10 kolom** pada preview, cetak, dan Word. PP tetap A4 portrait. Lebar kolom surat SPK dan lampiran rekonsiliasi mengikuti template sebelum perubahan font. NIK EVP pada kasbon memakai slot nama yang sama dengan nama EVP agar jumlah baris tanda tangan kembali mengikuti template. Font Calibri dirujuk dalam berkas dan perangkat menggunakan fallback jika font tersebut tidak tersedia.

## Optimasi dan keselamatan data

`document-typography.ts` mengganti tag font pada XML Word yang dihasilkan dan menetapkan Calibri sebagai font default ketika paket Word gabungan tidak memiliki default. Ukuran font, tinggi baris, lebar kolom, penomoran halaman, media dan relasi dipertahankan. Berkas Excel tidak ikut diformat. Tidak ada query, endpoint, dependency, atau migration baru.

## Verifikasi dan penerapan

Verifikasi dibandingkan dengan template sebelum commit Calibri (`8071637`). Empat preview paket dan 44 berkas Word individual/gabungan dari contoh Konstruksi dan Operation cocok pada perbandingan HTML dan bagian Word setelah menormalkan perubahan keluarga font, identitas EVP, dan jalur logo pengujian. Pemeriksaan ini memakai data sintetis. Pemeriksaan visual di Word desktop dan PDF produksi belum dilakukan. [Audit pengujian rilis 14 Desember](qa/evp-calibri-documents-20261214.json).

Penerapan oleh operator: pull source, jalankan `npm run build` dan `npm run check:assets`, bersihkan cache aplikasi bila diperlukan (`php artisan optimize:clear`), lalu muat ulang halaman. Tidak ada migration atau restart worker khusus untuk perubahan ini. Agent tidak mengubah database aktif, `.env`, worker/server, Dompis, commit/push maupun deployment. Pengujian bukan bukti hasil aaPanel, MySQL fisik, Word desktop atau beban server produksi.
