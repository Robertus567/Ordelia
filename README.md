# Ordelia

**Rumah makan tenang, kendali penuh.** Ordelia adalah ruang kerja web untuk UMKM kuliner: menu, pesanan, dapur, kasir, stok bahan, buku kas, tim, website kedai, dan **program pelanggan setia** ada dalam satu tempat. Pemilik dan staf juga bisa melihat kedainya sebagai denah 3D.

> ITC 9.0 · Kategori Mahasiswa Full-Stack · Sektor Digitalisasi UMKM

**Coba langsung:** https://ordelia.vercel.app (tombol **Coba sekarang** membuka kedai contoh tanpa daftar)

## Masalah yang diselesaikan

Rumah makan kecil biasanya mencatat pesanan di kertas, menghitung stok dengan ingatan, dan kehilangan pelanggan karena tidak punya cara sederhana untuk membuat mereka kembali. Ordelia menyatukan alurnya: pesanan dari meja atau HP tamu langsung masuk dapur, bahan di gudang berkurang sesuai takaran, pembayaran masuk buku kas, lalu poin member dihitung otomatis.

## Fitur utama

| Bagian | Isi |
| --- | --- |
| Denah kedai (3D/2D) | Ruang kedai 3D: lihat semua, jalan orang pertama/ketiga, mode siang/malam, dekorasi Natal. Klik sebuah sudut untuk membuka pekerjaannya. |
| Hari ini | Omzet, tagihan lunas, kecepatan dapur, member yang belanja, dan daftar hal yang perlu ditangani. |
| Pesanan · Dapur · Meja | Pesanan dari pelayan atau HP tamu, antrean masak per hidangan, hidangan siap diantar, meja yang perlu dirapikan. |
| Kasir | Tagihan per meja, pembayaran tunai/QRIS/debit/transfer, pesanan bawa pulang, struk, **member, voucher, dan promo**. |
| Menu & takaran | Harga, kategori, dan takaran bahan per porsi. Hidangan otomatis bertanda habis bila bahannya kurang. |
| Stok & belanja | Gudang berkurang saat dimasak, daftar belanja otomatis, dan belanja di pasar swalayan 3D. |
| Buku kas | Uang masuk dan keluar tercatat sendiri, termasuk potongan voucher & promo. |
| **Pelanggan setia** (fitur baru) | Poin dari setiap belanja, tingkat member (Kenalan, Langganan, Sahabat) dengan bonus poin, hadiah tukar poin menjadi voucher, dan promo berjadwal per hari & jam. |
| Website kedai | Penyusun halaman tanpa kode. Tamu bisa daftar, booking meja, memesan, membayar, dan melihat poin member dari HP. |
| Tim | Lima peran (pemilik, wakil, kasir, koki, pelayan); tiap peran hanya melihat bagian yang ia butuhkan. |
| Asisten AI | Catatan harian dan saran belanja memakai Google Gemini, dengan cadangan aturan lokal bila kuota habis. |

## Teknologi

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, React Router
- **3D:** three.js, React Three Fiber, drei
- **Backend:** Vercel Serverless Functions (`api/`), logika bersama di `server/core.ts`
- **Database:** PostgreSQL (Neon serverless)
- **AI:** Google Gemini API
- **Keamanan dasar:** kata sandi di-hash, token sesi, hak akses per peran dicek di server, data tamu dipangkas (tamu tidak bisa melihat data staf, keuangan, atau member lain)

Logika usaha ada di satu reducer murni (`src/domain/reducer.ts`) yang dijalankan di klien (supaya terasa instan) dan di server (sebagai sumber kebenaran), dengan versi data untuk mencegah tabrakan antarperangkat.

## Menjalankan di komputer sendiri

Butuh Node.js 20 atau lebih baru.

```bash
npm install
```

Buat file `.env.local` di folder proyek:

```
GEMINI_API_KEY=isi_kunci_gemini_anda
DATABASE_URL=isi_connection_string_postgres   # opsional; tanpa ini data disimpan di memori
```

Jalankan server pengembangan:

```bash
npm run dev
```

Buka `http://localhost:5173`. Pengguna Windows bisa langsung menjalankan `run.bat`, yang memeriksa Node.js, memasang dependensi, menanyakan kunci API, lalu membuka browser.

Perintah lain:

```bash
npm run typecheck
```

```bash
npm run build
```

## Akun demo untuk juri

Kedai contoh **Le Calme** berisi data lengkap (menu, pesanan berjalan, stok, buku kas 14 hari, member, voucher, promo). Semua akun memakai kata sandi `demo1234`.

Cara masuk: buka https://ordelia.vercel.app/masuk, pilih **Le Calme** di daftar rumah makan, lalu isi email dan kata sandi di bawah. Akun pelanggan masuk lewat tab **Tamu** di halaman yang sama. Website kedai untuk tamu bisa dibuka dari menu **Website kedai** setelah masuk sebagai pemilik.

| Peran | Email |
| --- | --- |
| Pemilik | robertus@lecalme.id |
| Wakil pemilik | netanya@lecalme.id |
| Kasir | rafael@lecalme.id |
| Pelanggan (member) | nathania@contoh.id |

Tanpa akun, tombol **Coba sekarang** di halaman utama langsung membuka kedai contoh sebagai pemilik.

## Aset & lisensi

- Semua model 3D (kedai, karakter, kota, skuter, pasar swalayan) dibangun langsung dari kode di `src/world/` dengan bentuk dasar three.js; teksturnya (kayu, ubin, wallpaper, papan menu, cetakan botani) digambar lewat canvas saat aplikasi berjalan. Tidak ada file model atau gambar dari luar.
- Logo dan favicon dibuat tim (`public/favicon.svg`, `src/ui/Logo.tsx`).
- Font dari Fontsource (lisensi SIL Open Font License), ikon dari Lucide (lisensi ISC).
- Pustaka pihak ketiga tercantum di `package.json` beserta lisensinya masing-masing.

## Penggunaan AI dalam pengembangan

Sesuai ketentuan ITC 9.0, tim memakai asisten AI untuk membantu menulis sebagian kode dan teks. Seluruh hasilnya ditinjau, diubah, dan diuji oleh tim, dan setiap anggota memahami serta dapat menjelaskan kode dan keputusan desainnya. Penggunaan ini juga dicantumkan di proposal. Di dalam aplikasi, fitur asisten (catatan harian dan saran belanja) memakai Google Gemini API.

## Struktur folder

```
api/            fungsi serverless (Vercel)
server/         logika API, autentikasi, akses database
src/domain/     model data, reducer, aturan bisnis, loyalitas
src/app/        aplikasi staf (shell, halaman per bagian)
src/guest/      halaman tamu di HP
src/builder/    penyusun & tampilan website kedai
src/world/      denah 3D, kota, pasar swalayan
src/site/       halaman profil Ordelia
```

## Tim

| Nama | NRP |
| --- | --- |
| Jap Robertus Kurniawan Setiabudi | 5803024004 |
| Netanya Caren Hillary | 5803024002 |
| Rafael Julio Suseno | 5803024012 |
