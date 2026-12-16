# ReyVion.id — Dasbor Tools

Buka `index.html` di browser untuk melihat hasilnya (atau upload semua file ke hosting/Netlify/GitHub Pages).

## Buat Invoice (v1.4.0)
Halaman `invoice.html`: buat, simpan, edit, hapus invoice. Ada diskon, pajak (%), ongkir, status lunas, info cara bayar.
- **Cetak / PDF**: tombol Cetak memakai fitur cetak browser, pilih "Simpan sebagai PDF".
- **Link & WhatsApp**: isi invoice dikodekan di link (`invoice.html#i=...`), jadi pembeli bisa membuka dan mencetaknya tanpa akun. Tidak ada data yang disimpan di server untuk link ini.
- **Belum login**: invoice tersimpan di perangkat (localStorage). Hati-hati, kalau data browser dihapus, invoice ikut hilang.
- **Sudah login**: invoice tersimpan per akun di Google Sheets (tab `invoices`, maks 300 per akun), dan bisa dibuka dari perangkat mana pun. Perubahan yang gagal terkirim (offline) diantre lalu dikirim ulang otomatis. Invoice yang dibuat sebelum login bisa dipindahkan lewat tombol di halaman daftar.

### Pengaturan toko, logo, dan QRIS (v1.5.0)
Halaman `invoice.html#toko`: isi sekali (nama toko, WA, alamat, logo, QRIS, cara bayar default), lalu tiap invoice baru terisi otomatis. Invoice lama tidak berubah.
- **Penyimpanan**: belum login di perangkat, sudah login di Google Sheets tab `shops` (satu baris per akun; logo dan gambar QRIS di kolom terpisah karena batas sel 50.000 karakter, jadi gambar otomatis dikecilkan).
- **QRIS statis**: upload gambar QRIS tokomu. Muncul di invoice yang belum lunas, hilang otomatis saat dicentang lunas.
- **QRIS nominal otomatis**: kalau QR terbaca, kode QRIS statis diubah jadi dinamis (tag 01 jadi `12`, tag 54 diisi nominal, CRC dihitung ulang). Nominal diisi manual di kolom "Jumlah tagihan QRIS", kosongkan untuk memakai total invoice. Kalau QR tidak terbaca otomatis, tempel kode QRIS (teks diawali `000201`), atau QRIS tampil sebagai gambar statis.
- **Link bagikan** ikut membawa logo mini dan kode QRIS, jadi pembeli bisa scan langsung dari link.
- **Pembaca QR**: memakai `BarcodeDetector` bawaan browser (Chrome, Edge, Android). Browser lain memuat jsQR 1.4.0 dari cdnjs/jsDelivr saat upload QRIS. Encoder QR (`qrgen.js`) ikut di dalam project, lisensi MIT (Kazuhiko Arase).
- Update `Code.gs` dan deploy versi baru. Tab `shops` dibuat otomatis.

### Desain baru, salin gambar, durasi otomatis (v1.6.0)
- **Desain invoice baru**: header berwarna, panel info pembeli, tabel rapi, kartu total, kartu QRIS, stempel LUNAS. Warna tema dan durasi jatuh tempo default diatur di Pengaturan toko (ada pratinjau langsung).
- **Salin gambar / Unduh PNG**: invoice digambar langsung di canvas (tanpa library), lalu masuk clipboard (tinggal paste di WhatsApp Web, Telegram, dll) atau diunduh. Kalau browser tidak mengizinkan salin gambar, otomatis diunduh. Salin gambar butuh HTTPS (atau localhost).
- **Link pelanggan**: link `invoice.html#i=...` membuka tampilan khusus pelanggan (tanpa menu penjual): total besar di atas, status, invoice lengkap dengan QRIS, tombol Cetak/PDF, Salin/Simpan gambar, dan Hubungi penjual lewat WhatsApp.
- **Durasi otomatis**: isi angka dan satuan (hari, minggu, bulan, tahun), jatuh tempo terhitung otomatis dari tanggal terbit dan ikut berubah kalau tanggal terbit diganti. Mengisi tanggal jatuh tempo manual melepas durasi. Tanggal akhir bulan ditangani (31 Jan + 1 bulan = 28 Feb).
- Update `Code.gs` lagi (warna tema dan durasi default ikut tersimpan di tab `shops`), lalu deploy versi baru.

### Gaya struk dan watermark (v1.7.0)
- **Gaya struk**: invoice kecil ala kasir (lebar 80 mm atau 58 mm), huruf monospace, tepi kertas bergerigi, garis putus-putus, kode batang hiasan dari nomor invoice. Gaya **Klasik** (lebar) tetap ada, pilih di bagian "Gaya dan watermark" tiap invoice atau jadikan default di Pengaturan toko.
- **Watermark latar**: pilih logo toko, foto atau gambar sendiri, atau teks. Atur **kepekatan** (geser ke kiri = makin transparan), **ukuran**, dan **posisi** (satu di tengah atau berulang). Berlaku di tampilan layar, cetak/PDF, dan gambar PNG.
- Gambar watermark disimpan di Pengaturan toko (kolom `wm` di tab `shops`). Link bagikan membawa versi mini watermark supaya pembeli melihat tampilan yang sama.
- Update `Code.gs` lagi lalu deploy versi baru. Kolom `wm` di tab `shops` ditambahkan otomatis.

### Bikin QRIS (v1.8.0)
Halaman `qris.html`: ubah QRIS statis jadi QRIS dengan nominal otomatis, tanpa perlu server baru (tidak ada perubahan `Code.gs`).
- **Sumber QRIS**: otomatis dari Pengaturan toko invoice (kalau QRIS-nya terbaca). Bisa juga upload gambar QRIS atau tempel kode `000201...` langsung di halaman ini (tersimpan di perangkat).
- **Nominal**: ketik atau pilih cepat (10rb, 25rb, 50rb, 100rb). Catatan opsional ikut tercetak di gambar.
- **Biaya layanan** (opsional): tetap (Rp, tag 55=02 + 56) atau persen (tag 55=03 + 57).
- **Hasil**: unduh PNG, salin gambar, salin kode QRIS, salin link, atau kirim lewat WhatsApp. Link `qris.html#q=...` membuka tampilan pembeli (QR besar + tombol simpan gambar).
- Di Sheets tab `tools`, ubah baris **Pembuat QR** jadi: name `Bikin QRIS`, url `qris.html`, status `aktif` (atau `baru`).
- Catatan: sebagian penyedia QRIS bisa menolak QRIS yang diubah ke dinamis. Tes dulu dengan nominal kecil.

### Link WhatsApp (v1.9.0)
Halaman `wa.html`: isi nomor (08..., 628..., atau +62, otomatis dirapikan) dan pesan, jadi link `wa.me` + QR yang bisa diunduh. Ada contoh pesan cepat, tombol tes buka chat, salin, dan bagikan. Nomor terakhir diingat di perangkat (atau diambil dari Pengaturan toko). Di Sheets tab `tools`, baris **Link WhatsApp**: url `wa.html`. Tanpa perubahan `Code.gs`.

### Hitung Untung (v1.10.0) dan penyimpanan akun
- `hitung.html`: untung per unit, margin, markup, titik impas, total untung. Tiga mode: cek dari harga jual, cari harga dari target margin (%), atau dari target untung (Rp), dengan pembulatan harga. Produk bisa disimpan (maks 100).
- **Data tools ikut tersimpan di akun**: Hitung Untung (produk), Bikin QRIS (QRIS unggahan dan 10 nominal terakhir), Link WhatsApp (nomor dan 10 pesan tersimpan). Disimpan di tab `prefs` (dibuat otomatis, jangan buat manual). Belum login: hanya di perangkat. Data tamu dipindah ke akun saat pertama login kalau akunnya masih kosong. Perubahan yang gagal terkirim diantre dan dikirim ulang otomatis.
- **Wajib**: tempel `Code.gs` terbaru lalu **Deploy > Manage deployments > Edit > New version** (ada aksi baru `pref_get` dan `pref_save`). Jalankan fungsi `setup` sekali lagi (tombol Run) supaya tab `prefs` langsung dibuat; kalau tidak, tab itu dibuat otomatis saat data pertama tersimpan. Di tab `tools`, baris **Hitung Untung**: url `hitung.html`.

### Katalog Produk (v1.11.0)
Halaman `katalog.html`: **wajib masuk** (akun Google). Atur info toko, logo, warna, lalu tambah produk (nama, harga, harga coret, kategori, deskripsi, foto, stok habis/tersedia). Klik **Deploy** untuk menyimpan dan menayangkan, lalu **salin link** (`katalog.html#k=nama-toko-xxxx`) dan bagikan.
- **Pelanggan** membuka link tanpa login: etalase dengan pencarian, kategori, detail produk, keranjang, dan tombol pesan yang mengirim daftar pesanan ke WhatsApp tokomu.
- **Draf** tersimpan otomatis di perangkat, baru online setelah Deploy. Link tetap sama setiap kali Deploy. Centang "Katalog aktif" untuk menutup sementara.
- **Foto disimpan di Google Drive** (folder `ReyVion Katalog` di Drive pemilik script, kualitas HD hingga 1600 px), bukan di Sheets. Maks 60 produk per katalog. Setelah menempel `Code.gs` baru, jalankan `setup` lagi dan **izinkan akses Drive**. Kalau akunmu Google Workspace dan berbagi publik diblokir admin domain, foto tidak tampil ke pelanggan. Tab `catalogs` dan `catitems` dibuat otomatis.
- **Wajib**: tempel `Code.gs` terbaru, jalankan `setup` sekali, lalu **Deploy > Manage deployments > Edit > New version**.

### Catatan Stok (v1.12.0)
Halaman `stok.html`: akun dari maker atau stok pribadi, profil/slot, pembeli per profil (boleh lebih dari satu) dengan durasi masing-masing, pengingat H-1/3/5/7, rekap, export Excel, backup/import `.json`, dan file pengingat kalender `.ics`.
- Belum login: hanya di perangkat. Sudah login: tersimpan di tab `stok` (maks 500 akun). Email dan password akun tersimpan apa adanya di Sheets, jadi jaga akses ke spreadsheet.
- **Wajib**: tempel `Code.gs` terbaru, jalankan `setup` sekali, lalu **Deploy > Manage deployments > Edit > New version**.

### Link Testimoni (v1.13.0)
Halaman `testimoni.html`: pemilik toko **wajib masuk**, mengatur halaman testimoni, lalu membagikan satu link (`testimoni.html#t=nama-toko-xxxx`) ke pembeli.
- **Pemilik (dasbor)**: tab **Menunggu**, **Tayang**, **Arsip**, dan **Info toko**. Ada ringkasan jumlah menunggu, tayang, rata-rata bintang, dan total masuk. Info toko: logo (disimpan di Google Drive), nama, tagline, nomor WhatsApp, link toko/katalog, kalimat ajakan, warna tema, tombol "Terima testimoni baru" dan "Halaman aktif". Klik **Buat link** sekali, setelahnya **Simpan** untuk perubahan info toko. Data awal diisi dari Pengaturan toko invoice kalau ada.
- **Moderasi**: testimoni baru selalu masuk ke **Menunggu** dan **tidak tampil** ke publik. Pemilik bisa **Setujui dan tayangkan**, **Tolak** (masuk Arsip), **Sematkan** (naik ke paling atas, ditandai Pilihan penjual), **Sembunyikan** (kembali ke Arsip), atau **Hapus** permanen. Aksi moderasi langsung tersimpan, tidak perlu klik Simpan.
- **Pembeli (tanpa login)**: melihat ringkasan bintang, filter bintang, dan testimoni yang sudah tayang, lalu bisa menulis testimoni (bintang, nama, produk opsional, isi, kontak opsional). Kontak hanya terlihat oleh pemilik di dasbor dan tidak pernah tampil di halaman publik.
- **Anti spam**: kolom jebakan untuk bot, batas kirim per perangkat (3 per 10 menit) dan per halaman (12 per 10 menit), maksimal 100 testimoni menunggu dan 500 testimoni per halaman. Teks dibersihkan di server dan selalu di-escape saat ditampilkan.
- Data tersimpan di tab `tmshops` (profil) dan `testis` (testimoni), dibuat otomatis. Halaman publik di-cache 2 menit di server dan cache dihapus setiap pemilik menyimpan atau memoderasi.
- **Wajib**: tempel `Code.gs` terbaru, jalankan `setup` sekali, lalu **Deploy > Manage deployments > Edit > New version**. Di Sheets tab `tools`, baris **Link Testimoni**: url `testimoni.html`, status `aktif` atau `baru` (kalau url dikosongkan, otomatis memakai `testimoni.html`).

### Belajar bareng (v1.14.0)
Bagian **Belajar bareng** di `index.html` kini aktif: ketuk kartu panduan, lalu terbuka kartu (di HP berupa bottom sheet) berisi penjelasan, langkah-langkah, dan tombol **Coba sekarang** ke tools yang dibahas. Tiap panduan punya link sendiri (`index.html#belajar-1`) yang bisa disalin.
- Isi panduan ada di `data.js` (`DEFAULT_TUTORIALS`: judul, detail, steps, url). Tanpa perubahan `Code.gs` yang wajib.
- Kalau memakai Sheets, tab `tutorial` boleh ditambah kolom `detail` dan `steps` (steps dipisah tanda `|`). Kolom `url` jadi tombol aksi: isi halaman tools (mis. `invoice.html`) atau link artikel `https://...`. Kalau `detail`, `steps`, atau `url` masih kosong atau `#`, otomatis diisi dari data bawaan untuk panduan dengan id atau judul yang sama.

### Panel Admin (v1.15.0)
Halaman `admin.html`. Tombol **Admin** muncul di navbar beranda hanya kalau emailmu terdaftar sebagai admin. Pengecekan dilakukan di server (Apps Script) dari sesi login, jadi halaman dan datanya tidak bisa dibuka hanya dengan mengutak-atik tampilan.
- **Jadi admin**: di Google Sheets buka tab `admins` (dibuat otomatis oleh `setup`), isi satu email per baris di kolom `email`, misalnya emailmu sendiri. Login lagi, tombol Admin muncul. Admin lain juga bisa ditambah dari tab Admin di panel.
- **Ringkasan**: total member, aktif 24 jam / 7 hari / 30 hari, pendaftar baru, sesi login berlaku, belum konfirmasi, diblokir, grafik pendaftar 14 hari, dan pemakaian tools (invoice, katalog, testimoni, stok).
- **Member**: cari, filter (aktif, tidak aktif, baru, diblokir, belum konfirmasi, admin, Google, email), urutkan. Klik member untuk keluarkan dari semua perangkat, konfirmasi email manual, jadikan atau cabut admin, blokir atau buka blokir, dan hapus akun (bisa sekaligus menghapus datanya). Akun admin dan akunmu sendiri dilindungi dari blokir dan hapus, dan harus tersisa minimal satu admin.
- **Isi dasbor**: tambah, ubah, hapus Tools, Belajar bareng, dan Yang baru tanpa membuka Sheets. Link dicek (hanya halaman situs, `#`, atau `https://`).
- **Pengumuman**: bar di beranda, bisa ditutup pengunjung, muncul lagi kalau teksnya diganti (tab `settings`).
- **Aktivitas**: log semua aksi admin (tab `adminlog`).
- "Aktif" dihitung dari login terakhir (kolom baru `login_terakhir`, `jumlah_login`, `status` di tab `users` ditambahkan otomatis). Member lama tercatat aktif setelah login lagi.
- **Wajib**: tempel `Code.gs` terbaru, jalankan `setup` sekali, **Deploy > Manage deployments > Edit > New version**, lalu isi tab `admins`.

### Tampilan lowpoly (v1.17.0)
Perubahan tampilan beranda saja, tanpa perubahan `Code.gs`. Gayanya ada di file baru `home.css` (semua selektor di bawah `body.home`, jadi halaman tools lain tidak berubah) dan `home.js` (kanvas hero, tilt kartu, animasi muncul). Fungsi dan data beranda tidak diubah.
- Hero: permukaan segitiga dibuat di `<canvas>`, bergerak pelan, ikut kursor, dan menyusun diri saat halaman dibuka. Berhenti otomatis saat tidak terlihat.
- Kartu tools: bentuk faceted, miring mengikuti kursor (hanya mouse), animasi muncul saat di-scroll.
- Mode "kurangi gerakan" di perangkat dihormati: semua animasi mati, hero tampil diam.
- Ganti warna hero di `STOPS`, `CORAL`, `TEAL` bagian atas `home.js`.

### Traktir kopi (v1.16.0)
Bagian donasi di beranda. Pengunjung memilih nominal (chip cepat atau ketik sendiri, Rp1.000 sampai Rp10.000.000), lalu QRIS bernominal langsung dibuat di browser dan bisa disimpan sebagai gambar. Tanpa server, tanpa perubahan `Code.gs`.
- **Kode QRIS donasi**: `DONASI_QRIS` di `config.js` (teks yang diawali `000201`, dibaca dari gambar QRIS). Sekarang berisi QRIS RIZANTA STORE. Untuk mengganti, tempel kode QRIS baru. Kosong = hanya tampil gambar `QRIS_IMAGE` (`qris-donasi.png`).
- Tag 54 (nominal) di QRIS asli diganti nominal pilihan, tag 01 jadi `12`, CRC dihitung ulang.
- Catatan: sebagian penyedia QRIS bisa menolak QRIS yang diubah ke dinamis. Tes dulu dengan nominal kecil.

### Yang harus kamu lakukan sekali
1. Tempel `Code.gs` yang baru ke Apps Script, lalu **Deploy > Manage deployments > Edit > Version: New version**. Tab `sessions` dan `invoices` dibuat otomatis (jangan dibuat manual). Opsional: jalankan fungsi `setup` sekali lagi.
2. Di Google Sheets, tab `tools`, baris **Buat Invoice**: ubah kolom `url` jadi `invoice.html`. Selama `SHEET_API_URL` terisi, data dari Sheets yang dipakai, bukan `data.js`.
3. Tambah baris di tab `updates` kalau mau catatan rilis 1.4.0 tampil (isinya ada di `data.js`).
4. Semua user yang sudah login sebelum update ini perlu **masuk lagi satu kali**, karena sesi lama belum punya token. Halaman invoice akan menampilkan pengingat.

### Keamanan singkat
Server hanya menerima email + token sesi acak (hanya hash-nya disimpan di tab `sessions`, berlaku 60 hari). Tanpa token yang cocok, invoice milik email lain tidak bisa dibaca atau diubah.

## Yang perlu kamu ganti
- `config.js`  : URL Apps Script (`SHEET_API_URL`), Google Client ID, nomor WhatsApp, gambar QRIS
- `assets/`       : taruh gambar QRIS asli (mis. `qris.png`), lalu ubah `QRIS_IMAGE` di config
- `data.js`    : isi tools bawaan (dipakai kalau Sheets belum tersambung)

## Sambung ke Google Sheets
Ikuti petunjuk di `Code.gs`. Setelah tersambung, tambah/ubah tools cukup lewat Sheets, tanpa edit kode.

## Login & daftar (v1.3.0)
Tombol **Masuk** di navbar membuka form: tombol **Lanjut dengan Google**, atau **email + password**.
Daftar pakai email akan dikirimi **kode 6 digit** ke emailnya, kode itu dimasukkan di form untuk konfirmasi. Ada juga **Lupa password** (kode reset lewat email). Tanpa login pun semua tools tetap bisa dipakai.

### A. Aktifkan login email (butuh Google Sheets + Apps Script)
1. Buat Google Sheets, lalu **Extensions > Apps Script**, tempel isi `Code.gs`.
2. Pilih fungsi `setup` di toolbar, klik **Run** sekali, lalu izinkan aksesnya (Sheets, kirim email, koneksi ke Google). Ini juga membuat tab `users` otomatis. Jangan buat tab `users` manual.
3. **Deploy > New deployment > Web app**: Execute as **Me**, Who has access **Anyone**. Salin URL-nya.
4. Tempel URL itu ke `SHEET_API_URL` di `config.js`.
5. Setiap kali `Code.gs` diubah: **Deploy > Manage deployments > Edit > Version: New version**, kalau tidak perubahan tidak aktif.

Catatan: email dikirim lewat akun Google pemilik script. Kuota gratis sekitar 100 email per hari (Workspace sekitar 1.500).

### B. Aktifkan tombol Google
1. Buka https://console.cloud.google.com, buat project baru.
2. **APIs & Services > OAuth consent screen**: pilih External, isi nama app dan email kontak, simpan. Klik **Publish app** supaya semua orang bisa login (kalau masih Testing, hanya email yang kamu daftarkan sebagai test user).
3. **Credentials > Create credentials > OAuth client ID > Web application**.
4. Di **Authorized JavaScript origins** tambahkan domain situsmu, contoh `https://reyvion.id`. Untuk tes lokal tambah `http://localhost:5500` (buka lewat server lokal, bukan klik dua kali `index.html`).
5. Salin **Client ID**, isi di dua tempat: `GOOGLE_CLIENT_ID` di `config.js` dan `GOOGLE_CLIENT_ID` di `Code.gs` (lalu deploy versi baru).
   Kalau hanya mau tombol Google tanpa login email, cukup isi `config.js`.

### Cara kerjanya
- Password disimpan sebagai hash (SHA-256 berulang + salt), tidak pernah plain text. Salah password 5x = akun dikunci 15 menit.
- Token Google dicek ulang di server (Apps Script), jadi tidak bisa dipalsukan dari browser.
- Sesi login hanya menyimpan nama dan email di perangkat (untuk tampilan). Belum ada halaman yang dikunci.

## Fitur baru (v1.2.0)
- Tema terang (default) dan gelap, pilihan tersimpan di perangkat. Tombol ada di navbar.
- Klik kartu tools membuka penjelasan dulu (banner, deskripsi, cara pakai), baru tombol "Buka tools". Tiap tools punya link sendiri, misalnya `index.html#tool-1`.
- Banner tools: isi kolom `banner` (link gambar, rasio 16:9 paling pas). Kosong = otomatis pakai ikon dan warna tools.
- Kolom `detail` = penjelasan panjang, `steps` = langkah pakai dipisah tanda `|`.
- Halaman "Yang baru": isi tab `updates` di Sheets (id, date, version, title, items). Titik oranye muncul di menu kalau ada versi baru.
- Favorit disimpan di perangkat pengunjung. Tekan `/` untuk langsung mencari.


### Tema hutan lowpoly (v1.18.0)
- Palet baru hutan (hijau, cokelat kayu, kuning madu, oranye) lewat variabel di `style.css`, jadi semua halaman ikut.
- Logo RV kayu lowpoly: `logo.svg` (dipakai di navbar semua halaman) dan `favicon.svg`. Adegan hero: `forest.svg`.
- Tombol Google: tampilan dibuat sendiri (`.g-fake`), tombol asli Google ada di atasnya transparan (`.g-real`), jadi selalu lurus dan di tengah.
