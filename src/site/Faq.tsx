import { useEffect, useMemo, useState } from "react";
import { Search, Sprout, X } from "lucide-react";
import { cx } from "../lib/format";
import { SiteChrome, PageIntro } from "./Chrome";

const QA: [string, [string, string][]][] = [
  ["Memulai", [
    ["Apakah harus memasang aplikasi?", "Tidak. Ordelia berjalan di peramban (Chrome, Safari, Edge) di laptop, tablet, maupun HP."],
    ["Bagaimana staf masuk?", "Pemilik membagikan tautan staf dari Pengaturan > Perangkat & tautan. Staf membuka tautan itu, lalu memilih namanya."],
    ["Apakah ada data contoh?", "Ada. Pilih “Coba sebagai pemilik” di beranda untuk rumah makan 2 lantai dengan menu, resep, stok, dan pesanan yang sedang berjalan."],
  ]],
  ["Pesanan & stok", [
    ["Kapan stok bahan berkurang?", "Saat koki menekan Masak. Pesanan yang batal sebelum dimasak tidak memotong stok."],
    ["Bagaimana menu bisa tertulis Habis?", "Setiap menu punya resep. Bila salah satu bahan tidak cukup untuk satu porsi, menu otomatis tertulis Habis untuk tamu, dan pemilik, wakil, serta koki mendapat notifikasi."],
    ["Apa itu batas aman?", "Jumlah minimal yang ingin selalu ada untuk satu bahan. Di bawah batas itu, bahan ditandai dan muncul di saran belanja."],
  ]],
  ["Ruang 3D", [
    ["HP saya lambat, apakah tetap bisa dipakai?", "Bisa. Di HP, kualitas grafis diturunkan otomatis. Tersedia juga tampilan Denah 2D yang sangat ringan dengan fungsi yang sama."],
    ["Berapa lantai yang bisa dibuat?", "Tidak dibatasi. Gedung di tampilan kota menggambar sampai 5 lantai, lantai berikutnya tetap bisa dibuka lewat lift."],
    ["Bisakah tamu masuk ke dapur di mode jalan?", "Tidak. Dapur, gudang, dan kantor tertutup untuk tamu, baik di 3D maupun di denah."],
  ]],
  ["Website & AI", [
    ["Apakah perlu membeli domain?", "Tidak. Website rumah makan langsung mendapat alamat di Ordelia dan bisa dibagikan ke pelanggan."],
    ["Bagaimana AI dipakai?", "Untuk ringkasan harian, saran belanja, deskripsi menu, teks website, dan asisten tamu. Jawaban disimpan agar tidak boros kuota. Bila AI sedang tidak tersedia, Mode Hemat memberi jawaban berbasis aturan."],
    ["Apakah data pelanggan dikirim ke AI?", "Tidak. AI hanya menerima nama menu, jumlah stok, dan angka penjualan yang diringkas. Nama tamu dan data staf tidak dikirim."],
  ]],
  ["Harga, keamanan & koneksi", [
    ["Berapa biayanya?", "Saat ini Ordelia gratis dipakai: tidak ada biaya pendaftaran, langganan, domain website, atau potongan per transaksi. Yang Anda butuhkan hanya peramban dan koneksi internet."],
    ["Seberapa aman data rumah makan saya?", "Data disimpan di basis data awan dan dikirim lewat HTTPS. Kata sandi staf disimpan sebagai hash scrypt di tabel terpisah, tidak pernah dalam bentuk asli. Setiap aksi diperiksa ulang di server sesuai peran, jadi kasir tidak bisa membuka keuangan dan hanya boleh memberi diskon sampai 20%; diskon lebih besar hanya oleh pemilik atau wakil. Tamu hanya melihat menu dan tagihannya sendiri."],
    ["Apa yang terjadi saat internet mati?", "Aplikasi tetap terbuka dan pesanan, masak, atau pembayaran yang Anda tekan tetap tampil di layar. Perubahan itu menunggu di perangkat dan otomatis terkirim begitu koneksi kembali; tanda Offline muncul selama menunggu. Jangan menutup atau memuat ulang tab sebelum tanda itu hilang, karena perubahan yang belum terkirim hanya tersimpan selama tab terbuka. Perangkat lain baru melihat perubahan setelah terkirim."],
  ]],
];

export default function Faq() {
  useEffect(() => { document.title = "Tanya jawab · Ordelia"; }, []);
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(QA[0][1][0][0]);
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return QA.flatMap(([g, items]) => items.map(([qq, a]) => ({ g, q: qq, a }))).filter((x) => (!cat || x.g === cat) && (!k || (x.q + " " + x.a).toLowerCase().includes(k)));
  }, [cat, q]);
  return (
    <SiteChrome>
      <PageIntro eyebrow="Tanya jawab" model="pager" title="Tanyakan apa saja, Ordelia menjawab.">Cari kata kunci atau pilih topik. Setiap pertanyaan dijawab seperti obrolan singkat.</PageIntro>
      <div className="mx-auto mt-10 max-w-4xl px-4 sm:px-5">
        <label className="flex h-14 items-center gap-3 rounded-2xl border-2 border-[#0f5a3c] bg-card px-4 shadow-[4px_4px_0_#0f5a3c] focus-within:shadow-[4px_4px_0_#17a463]">
          <Search size={20} className="text-[#0f5a3c]" /><span className="sr-only">Cari pertanyaan</span>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari: stok, QRIS, offline, AI…" className="h-full min-w-0 flex-1 bg-transparent text-[1rem] outline-none" />
          {q && <button type="button" onClick={() => setQ("")} aria-label="Hapus pencarian" className="grid size-8 place-items-center rounded-lg hover:bg-paper-2"><X size={16} /></button>}
        </label>
        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Topik">
          {[null, ...QA.map(([g]) => g)].map((g) => <button key={g ?? "semua"} type="button" aria-pressed={cat === g} onClick={() => setCat(g)} className={cx("h-9 rounded-xl px-3.5 text-[0.875rem] font-extrabold transition-colors", cat === g ? "bg-[#0f5a3c] text-[#ffffff]" : "bg-paper-2 text-ink-2 hover:bg-[#e4f5df]")}>{g ?? "Semua topik"}</button>)}
        </div>
        <ul className="mt-8 grid gap-4">
          {list.map((x) => {
            const on = open === x.q;
            return (
              <li key={x.q} className="grid gap-2">
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : x.q)} className={cx("ml-auto max-w-[88%] rounded-[22px] rounded-br-md px-5 py-3.5 text-left text-[1rem] font-extrabold transition-colors", on ? "bg-[linear-gradient(120deg,#5fcf4e,#17a463)] text-[#ffffff]" : "bg-[#e4f5df] text-[#0f3a2b] hover:bg-[#d3efca] dark:bg-[#1d3322] dark:text-[#d9f5cf]")}>
                  <span className="mb-0.5 block text-[0.72rem] font-bold tracking-wide uppercase opacity-70">{x.g}</span>{x.q}
                </button>
                {on && (
                  <div className="anim-rise flex max-w-[92%] items-end gap-2">
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[linear-gradient(135deg,#ffd977,#f49aa8)] text-[#5a3d00]"><Sprout size={17} /></span>
                    <p className="rounded-[22px] rounded-bl-md border border-line bg-card px-5 py-3.5 leading-relaxed text-ink-2">{x.a}</p>
                  </div>
                )}
              </li>
            );
          })}
          {!list.length && <li className="rounded-2xl border border-dashed border-line-2 p-8 text-center text-ink-3">Belum ada jawaban untuk “{q}”. Coba kata lain, atau tanyakan langsung lewat mode coba.</li>}
        </ul>
      </div>
    </SiteChrome>
  );
}
