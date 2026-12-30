import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, ArrowRight } from "lucide-react";
import { SiteChrome, PageIntro } from "./Chrome";
import { Showcase } from "./ShowcaseLazy";
import type { ModelKind } from "./Models";
import { cx } from "../lib/format";

const TINT = ["#d8f5cf", "#e6dcfb", "#fff1c2", "#fde1e6", "#d6f2ef", "#e3f5ff", "#ece4ff", "#ffe7d1"];

const SECTIONS: { id: string; eyebrow: string; title: string; text: string; points: string[]; model: ModelKind; tone: string }[] = [
  { id: "ruang", model: "kedai", tone: "", eyebrow: "Ruang 3D & denah", title: "Gedung Anda sendiri, bukan gambar contoh.", text: "Jumlah lantai dan meja mengikuti data Anda. Gedung di kota menampilkan sampai 5 lantai; lantai berikutnya tetap bisa dikelola lewat lift.", points: ["Mode lihat, mode jalan (WASD atau joystick di HP), dan denah 2D yang ringan", "Lift dengan daftar lantai, bisa ditambah tanpa batas", "Kamera langsung mengarah ke area kerja setiap peran", "Tamu tidak bisa berjalan ke dapur, gudang, atau kantor", "Keluar gedung, lihat kota dengan mobil dan pejalan kaki"] },
  { id: "pesanan", model: "qr", tone: "", eyebrow: "Pesanan & meja", title: "Satu tagihan per kunjungan, berapa pun pesanannya.", text: "Pesanan dari pelayan dan dari HP tamu masuk ke antrean yang sama. Pesanan tamu bisa diatur agar dicek pelayan dulu.", points: ["QR per meja untuk pesan mandiri, termasuk bawa pulang", "Status per item: antre, dimasak, siap, diantar", "Pembatalan dengan alasan; item yang sudah dimasak tidak bisa dibatalkan tamu", "Meja berganti warna: kosong, terisi, minta tagihan, perlu dibersihkan"] },
  { id: "menu", model: "nampan", tone: "", eyebrow: "Menu & resep", title: "Harga jual dan modal di satu tempat.", text: "Setiap menu punya resep berisi takaran bahan. Dari resep itu, Ordelia menghitung modal per porsi, margin, dan berapa porsi yang masih bisa dibuat.", points: ["Menu otomatis bertanda Habis bila salah satu bahan tidak cukup", "Bahan yang membatasi ditunjukkan, misalnya “sisa 3 porsi karena gurame”", "Foto menu atau ilustrasi bawaan, deskripsi bisa ditulis AI"] },
  { id: "stok", model: "peti", tone: "", eyebrow: "Persediaan", title: "Stok bergerak saat koki mulai memasak.", text: "Bahan dipotong saat menekan Masak, bukan saat dipesan, sehingga pesanan yang dibatalkan sebelum dimasak tidak mengganggu stok.", points: ["Batas aman per bahan dengan status Aman, Menipis, Di bawah batas aman, Habis", "Notifikasi ke pemilik, wakil, dan koki saat bahan menyentuh batas", "Catat bahan terbuang dan hitung ulang stok dengan alasan", "Riwayat pergerakan setiap bahan"] },
  { id: "belanja", model: "keranjang", tone: "", eyebrow: "Belanja bahan", title: "Belanja dicatat sekali, tiga hal ikut beres.", text: "Dari gudang, terbang di atas kota menuju supermarket 3D. Ambil bahan dari rak, bayar di kasir supermarket, lalu terbang pulang.", points: ["Stok bertambah sesuai jumlah kemasan", "Pengeluaran tercatat di Keuangan sebagai Belanja bahan", "Harga modal per satuan diperbarui", "Saran belanja AI agar stok aman 3 atau 7 hari"] },
  { id: "keuangan", model: "buku", tone: "", eyebrow: "Kasir & keuangan", title: "Laporan yang tidak perlu diketik ulang.", text: "Setiap pembayaran dan belanja masuk otomatis. Catatan manual seperti listrik atau gaji tetap bisa ditambahkan.", points: ["Tunai dengan kembalian, QRIS, kartu debit, transfer bank", "Diskon, pajak restoran, dan biaya layanan sesuai pengaturan", "Grafik arus kas 7 atau 30 hari, ekspor CSV", "Struk siap cetak"] },
  { id: "website", model: "layar", tone: "", eyebrow: "Website restoran", title: "Website rumah makan tanpa menulis kode.", text: "Pilih widget khusus rumah makan, ubah teksnya, atur urutan, lalu terbitkan. Tidak perlu membeli domain.", points: ["Widget: sambutan, menu andalan, daftar menu, jam buka, lokasi, fasilitas, galeri, ulasan, tanya jawab", "Tujuan tombol dipilih dari daftar: halaman, bagian tertentu, pesan online, WhatsApp, telepon, Maps", "Menu dan jam buka selalu sama dengan data aplikasi", "Empat tema warna dan pratinjau laptop, tablet, HP"] },
  { id: "ai", model: "tunas", tone: "", eyebrow: "Bantuan AI", title: "AI dipakai di tempat yang menghemat waktu, bukan untuk pamer.", text: "Memakai Google Gemini dengan permintaan singkat dan jawaban yang disimpan, sehingga hemat kuota. Bila AI tidak tersedia, Mode Hemat memberi jawaban berbasis aturan.", points: ["Ringkasan harian untuk pemilik", "Saran belanja dari pemakaian 7 hari terakhir", "Deskripsi menu dan teks website", "Asisten tamu: “yang tidak pedas untuk anak” langsung menyarankan menu yang tersedia"] },
];

export default function Features() {
  useEffect(() => { document.title = "Fitur · Ordelia"; }, []);
  const [cur, setCur] = useState(SECTIONS[0].id);
  useEffect(() => {
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setCur(e.target.id); }, { rootMargin: "-40% 0px -55% 0px" });
    SECTIONS.forEach((s) => { const el = document.getElementById(s.id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, []);
  const ci = SECTIONS.findIndex((s) => s.id === cur);
  return (
    <SiteChrome>
      <PageIntro eyebrow="Fitur" model="tablet" title="Semua petak rumah makan, saling terhubung.">Satu pesanan menggerakkan dapur, stok, kasir, dan buku kas sekaligus. Telusuri petak demi petak di bawah ini.</PageIntro>
      <div className="mx-auto mt-10 grid max-w-6xl gap-8 px-4 sm:px-5 lg:grid-cols-[230px_1fr]">
        <nav aria-label="Daftar isi fitur" className="lg:sticky lg:top-24 lg:self-start">
          <div className="hidden rounded-2xl border border-line bg-card p-3 lg:block">
            <p className="px-2 pb-2 text-[0.75rem] font-extrabold tracking-wide text-ink-3 uppercase">Petak {ci + 1} / {SECTIONS.length}</p>
            <div aria-hidden className="mx-2 mb-2 h-1.5 overflow-hidden rounded-full bg-paper-3"><div className="h-full rounded-full bg-[linear-gradient(90deg,#5fcf4e,#0b8580)] transition-[width] duration-500" style={{ width: `${((ci + 1) / SECTIONS.length) * 100}%` }} /></div>
            <ul className="grid gap-0.5">{SECTIONS.map((s, i) => <li key={s.id}><a href={`#${s.id}`} aria-current={cur === s.id ? "true" : undefined} className={cx("flex items-center gap-2.5 rounded-xl px-2 py-2 text-[0.9rem] font-bold transition-colors", cur === s.id ? "bg-[#e4f5df] text-[#0f5a3c] dark:bg-[#1d3322] dark:text-[#bfe8b3]" : "text-ink-2 hover:bg-paper-2")}><span className="grid size-6 shrink-0 place-items-center rounded-md font-mono text-[0.75rem] text-[#1f3a2c]" style={{ background: TINT[i] }}>{i + 1}</span>{s.eyebrow}</a></li>)}</ul>
          </div>
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">{SECTIONS.map((s, i) => <li key={s.id} className="shrink-0"><a href={`#${s.id}`} className={cx("inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-[0.85rem] font-bold", cur === s.id ? "bg-[#0f5a3c] text-[#ffffff]" : "bg-paper-2 text-ink-2")}><span className="font-mono">{i + 1}</span>{s.eyebrow}</a></li>)}</ul>
        </nav>
        <div className="grid gap-6">
          {SECTIONS.map((s, i) => (
            <section key={s.id} id={s.id} className="scroll-mt-24 overflow-hidden rounded-[28px] border border-line bg-card">
              <div className="relative grid gap-4 p-6 md:grid-cols-[1fr_250px] md:p-8" style={{ background: `linear-gradient(135deg, color-mix(in oklab, ${TINT[i]} var(--tint-mix, 100%), transparent), transparent 70%)` }}>
                <div>
                  <p className="flex items-center gap-2 text-[0.8rem] font-extrabold text-[#0f5a3c]"><span className="rounded-md bg-[#1f3a2c] px-2 py-0.5 font-mono text-[#ffffff]">{String(i + 1).padStart(2, "0")}</span>{s.eyebrow}</p>
                  <h2 className="mt-3 font-display text-[1.9rem] leading-[1.1] text-ink md:text-[2.3rem]">{s.title}</h2>
                  <p className="mt-3 leading-relaxed text-ink-2">{s.text}</p>
                </div>
                <Showcase kind={s.model} className="mx-auto h-52 w-full max-w-[260px]" />
              </div>
              <ul className="grid gap-px bg-line sm:grid-cols-2">{s.points.map((p) => <li key={p} className="flex gap-3 bg-card px-6 py-4 text-[0.95rem] leading-relaxed md:px-8"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-[#17a463] text-[#ffffff]"><Check size={12} strokeWidth={3} /></span>{p}</li>)}{s.points.length % 2 === 1 && <li aria-hidden className="hidden bg-card sm:block" />}</ul>
            </section>
          ))}
          <Link to="/coba" className="btn-shine group inline-flex h-[52px] items-center justify-center gap-2 justify-self-center rounded-2xl bg-[linear-gradient(120deg,#5fcf4e,#17a463_55%,#0b8580)] px-7 font-extrabold text-[#ffffff]">Coba semua fitur sebagai pemilik<ArrowRight size={17} className="transition-transform group-hover:translate-x-1" /></Link>
        </div>
      </div>
    </SiteChrome>
  );
}
