import type { Site } from "./types.js";

/** Website awal yang langsung layak terbit: teks sudah bermakna, tinggal disesuaikan pemilik. */
export function defaultSite(name: string): Site {
  return {
    theme: "calme",
    published: true,
    navCta: { label: "Pesan dari meja", to: { kind: "order" } },
    pages: [
      {
        id: "pg-home", title: "Beranda", slug: "", inNav: true,
        blocks: [
          { id: "b-hero", type: "hero", props: {
            eyebrow: "Dapur terbuka setiap pagi",
            title: "Duduk dulu. Masakannya menyusul, hangat dan tanpa terburu-buru.",
            text: `${name} memasak lauk rumahan dalam porsi kecil berkali-kali sehari. Pilih menu dari meja lewat HP, kami antar begitu matang.`,
            primary: { label: "Lihat menu hari ini", to: { kind: "page", pageId: "pg-menu" } },
            secondary: { label: "Pesan untuk diambil", to: { kind: "whatsapp", text: "Halo, saya mau pesan untuk diambil sendiri." } },
            art: "rice-plate",
          } },
          { id: "b-sig", type: "signature", props: { eyebrow: "Yang paling sering kembali dipesan", title: "Tiga piring yang membuat tamu datang lagi", mode: "auto", ids: [], count: 3, cta: { label: "Buka menu lengkap", to: { kind: "page", pageId: "pg-menu" } } } },
          { id: "b-loy", type: "loyalty", props: { eyebrow: "Member Le Calme", title: "Setiap kunjungan dihitung", text: "Daftar akun sekali, poin terkumpul otomatis setiap kali membayar. Tukar poin jadi potongan di kunjungan berikutnya.", showTiers: true, showPromos: true, cta: { label: "Daftar jadi member", to: { kind: "page", pageId: "pg-member" } } } },
          { id: "b-virt", type: "virtual", props: { eyebrow: "Lihat suasananya dulu", title: "Pilih meja sebelum berangkat", text: "Meja yang kosong dan terisi tampil langsung dari kasir. Ketuk meja untuk booking, atau berjalan-jalan melihat ruangannya." } },
          { id: "b-rev", type: "reviews", props: { eyebrow: "Dari buku tamu", title: "Cerita mereka yang sudah singgah", items: [
            { name: "Andini, Tembalang", rating: 5, text: "Tempatnya tenang, cocok untuk makan siang sambil kerja. Pesan dari HP, makanan datang tanpa perlu memanggil pelayan." },
            { name: "Pak Joko, pegawai kantor", rating: 5, text: "Harga di menu jelas, struknya rapi, dan poin member saya sudah dua kali jadi potongan." },
            { name: "Keluarga Siregar", rating: 4, text: "Ada ruang baca di lantai atas, anak-anak betah. Toiletnya bersih, itu penting untuk kami." },
          ] } },
          { id: "b-hours", type: "hours", props: { eyebrow: "Kapan kami ada", title: "Jam buka", mode: "auto", rows: [], note: "" } },
        ],
      },
      {
        id: "pg-menu", title: "Menu", slug: "menu", inNav: true,
        blocks: [
          { id: "b-mhead", type: "text", props: { eyebrow: "Menu", title: "Dimasak hari ini", text: "Setiap menu menulis apakah sudah termasuk nasi. Bila belum, tambahkan Nasi Putih (Rp 6.000). Menu bertanda habis sedang menunggu bahan baru dari pasar.", button: { label: "", to: { kind: "none" } } } },
          { id: "b-menu", type: "menu", props: { eyebrow: "", title: "", mode: "auto", ids: [], showSoldOut: true, showOrderBar: true } },
        ],
      },
      {
        id: "pg-member", title: "Member", slug: "member", inNav: true,
        blocks: [
          { id: "b-loy2", type: "loyalty", props: { eyebrow: "Program member", title: "Makan, kumpulkan poin, tukar jadi potongan", text: "Setiap Rp 10.000 belanja bersih jadi 1 poin. Makin sering singgah, makin tinggi tingkatmu dan makin besar bonus poinnya.", showTiers: true, showPromos: true, cta: { label: "Masuk atau daftar", to: { kind: "none" } } } },
          { id: "b-faq2", type: "faq", props: { eyebrow: "Soal poin", title: "Yang sering ditanyakan tentang member", items: [
            { q: "Bagaimana cara dapat poin?", a: "Masuk ke akun member sebelum memesan dari website, atau sebutkan nomor HP-mu ke kasir. Poin masuk otomatis setelah tagihan lunas." },
            { q: "Kapan voucher bisa dipakai?", a: "Langsung setelah ditukar. Voucher berlaku 30 hari dan punya syarat belanja minimal yang tertulis di kartunya." },
            { q: "Apakah promo dan voucher bisa digabung?", a: "Bisa, satu promo dan satu voucher per tagihan. Kasir akan menawarkan promo yang sedang berlaku." },
          ] } },
        ],
      },
      {
        id: "pg-about", title: "Tentang", slug: "tentang", inNav: true,
        blocks: [
          { id: "b-about", type: "about", props: { eyebrow: "Asal-usul", title: "Dapur kecil yang tidak suka terburu-buru", text: "Kami memulai dari dapur rumah dengan empat meja dan satu teko kopi tubruk. Rendangnya mengikuti resep keluarga di Bukittinggi, sambal dan sayurnya mengikuti lidah Semarang. Sampai sekarang kami memasak sedikit demi sedikit sepanjang hari, supaya yang sampai di meja selalu baru matang.", stat1: "2014", stat1Label: "Tahun pertama buka", stat2: "18", stat2Label: "Menu tetap", stat3: "4 jam", stat3Label: "Rendang dimasak pelan" } },
          { id: "b-faq", type: "faq", props: { eyebrow: "Sebelum datang", title: "Pertanyaan yang sering masuk", items: [
            { q: "Apakah bisa pesan untuk dibawa pulang?", a: "Bisa. Pesan lewat WhatsApp atau ojek online, lalu ambil di kasir." },
            { q: "Pembayaran apa saja yang diterima?", a: "Tunai, QRIS, kartu debit, dan transfer bank." },
            { q: "Apakah semua menu halal?", a: "Ya. Kami tidak memakai babi dan alkohol dalam masakan apa pun." },
          ] } },
        ],
      },
      {
        id: "pg-contact", title: "Kontak", slug: "kontak", inNav: true,
        blocks: [
          { id: "b-loc", type: "location", props: { eyebrow: "Singgah ke sini", title: "Alamat dan kontak", note: "Lima menit dari Simpang Lima, sebelah toko buku. Parkir mobil di halaman depan.", items: [
            { platform: "lokasi", text: "", to: { kind: "maps" } },
            { platform: "whatsapp", text: "", to: { kind: "whatsapp", text: "Halo, saya mau tanya menu hari ini." } },
            { platform: "instagram", text: "@lecalme.smg", to: { kind: "url", url: "https://instagram.com/lecalme.smg" } },
            { platform: "tiktok", text: "@lecalme.dapur", to: { kind: "url", url: "https://www.tiktok.com/@lecalme.dapur" } },
          ] } },
        ],
      },
    ],
  };
}
