import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Crown, UserCog, Wallet, ChefHat, HandPlatter, Smartphone, ChevronLeft, ChevronRight, Check, ArrowRight } from "lucide-react";
import { SiteChrome, PageIntro } from "./Chrome";
import { Showcase } from "./ShowcaseLazy";
import type { ModelKind } from "./Models";
import { cx } from "../lib/format";

const GUIDES = [
  { id: "pemilik", model: "buku" as ModelKind, name: "Pemilik", icon: Crown, intro: "Kamera menampilkan seluruh lantai. Mulai dari Ringkasan setiap pagi.", steps: [
    ["Buka Ringkasan", "Lihat penjualan hari ini, bandingkan dengan kemarin, dan baca ringkasan AI tiga poin."],
    ["Periksa “Perlu ditangani”", "Masakan terlambat, menu habis, bahan di bawah batas aman, dan meja kotor dikumpulkan di satu kartu."],
    ["Atur menu dan resep", "Tambah menu, isi takaran bahan per porsi. Modal dan margin terhitung sendiri."],
    ["Kelola lantai dan meja", "Di Pengaturan, tambah lantai, beri nama, tambah meja, lalu cetak QR untuk setiap meja."],
    ["Terbitkan website", "Buka Website restoran, ubah teks, pilih tema, tekan Terbitkan. Bagikan tautannya ke pelanggan."],
  ] },
  { id: "wakil", model: "peti" as ModelKind, name: "Wakil pemilik", icon: UserCog, intro: "Menjalankan operasional harian saat pemilik tidak di tempat.", steps: [
    ["Pantau pesanan berjalan", "Halaman Pesanan menampilkan semua pesanan beserta progres antar."],
    ["Cek stok sebelum ramai", "Di Persediaan, saring “Di bawah batas aman” untuk melihat yang harus dibeli."],
    ["Belanja bahan", "Buka gudang, pilih Belanja, terima saran AI atau pilih sendiri, lalu bayar. Stok dan keuangan terisi otomatis."],
    ["Catat bahan terbuang", "Pilih bahan, tekan Buang, tulis alasannya agar laporan stok tetap jujur."],
  ] },
  { id: "kasir", model: "tablet" as ModelKind, name: "Kasir", icon: Wallet, intro: "Kamera mengarah ke meja kasir. Tagihan yang diminta tamu muncul paling atas.", steps: [
    ["Pilih tagihan", "Tab “Minta tagihan” berisi meja yang ingin membayar. Periksa rinciannya."],
    ["Pilih cara bayar", "Tunai, QRIS, kartu debit, atau transfer. Untuk tunai, ketik uang diterima atau pilih tombol nominal."],
    ["Terima pembayaran", "Kembalian terhitung, pemasukan tercatat, meja ditandai perlu dibersihkan."],
    ["Pesanan bungkus", "Tombol “Pesanan bungkus” untuk tamu yang datang ke kasir dan membawa pulang."],
  ] },
  { id: "koki", model: "wajan" as ModelKind, name: "Koki", icon: ChefHat, intro: "Kamera mengarah ke dapur, gudang bahan, dan papan menu.", steps: [
    ["Lihat antrean", "Pesanan diurutkan dari yang paling lama. Penghitung waktu berubah warna saat mendekati batas."],
    ["Tekan Masak", "Bahan dipotong dari stok sesuai resep. Bila bahan kurang, tombol menolak dan memberi tahu bahan apa."],
    ["Tekan Siap", "Pelayan langsung mendapat notifikasi untuk mengantar."],
    ["Laporkan bahan habis", "Menu yang bahannya tidak cukup otomatis tertulis Habis di HP tamu."],
  ] },
  { id: "pelayan", model: "nampan" as ModelKind, name: "Pelayan", icon: HandPlatter, intro: "Kamera mengarah ke ruang makan dan konter saji.", steps: [
    ["Sambut dan catat", "Klik meja kosong, isi jumlah tamu, lalu pilih menu dari daftar. Kirim ke dapur."],
    ["Cek pesanan dari HP tamu", "Bila diatur pemilik, pesanan dari HP tamu menunggu dicek dulu di tab “Perlu dicek”."],
    ["Antar masakan", "Di Meja & antar, masakan siap tampil per meja. Tandai Diantar setelah sampai."],
    ["Bersihkan meja", "Setelah lunas, meja berwarna abu. Tandai bersih agar bisa dipakai tamu berikutnya."],
  ] },
  { id: "pelanggan", model: "qr" as ModelKind, name: "Pelanggan", icon: Smartphone, intro: "Tidak perlu akun. Cukup pindai QR di meja atau buka tautan dari website.", steps: [
    ["Pilih meja", "Pilih makan di tempat atau bawa pulang, pilih lantai dan meja kosong, tulis nama panggilan."],
    ["Pesan", "Menu yang habis sudah ditandai. Bingung? Buka tab Tanya dan minta saran ke asisten."],
    ["Pantau masakan", "Tab Pesananku menunjukkan setiap menu: antre, dimasak, siap, sudah di meja."],
    ["Minta tagihan", "Tekan Minta tagihan, lalu bayar di kasir dengan menyebut nomor tagihan."],
  ] },
];

const GRAD: Record<string, string> = { pemilik: "linear-gradient(135deg,#f2a93b,#e0566e)", wakil: "linear-gradient(135deg,#6b8cf0,#3c55c2)", kasir: "linear-gradient(135deg,#5fcf4e,#17a463)", koki: "linear-gradient(135deg,#ff8a5b,#e0566e)", pelayan: "linear-gradient(135deg,#19a7b8,#0b8580)", pelanggan: "linear-gradient(135deg,#b48cf0,#7a52c7)" };

export default function Guide() {
  const [cur, setCur] = useState(() => (location.hash.slice(1) && GUIDES.some((g) => g.id === location.hash.slice(1)) ? location.hash.slice(1) : "pemilik"));
  const [step, setStep] = useState(0);
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => { document.title = "Panduan peran · Ordelia"; }, []);
  const g = GUIDES.find((x) => x.id === cur)!;
  const pick = (id: string) => { setCur(id); setStep(0); setSeen(new Set([0])); history.replaceState(null, "", `#${id}`); };
  const go = (i: number) => { const n = Math.max(0, Math.min(g.steps.length - 1, i)); setStep(n); setSeen((s) => new Set(s).add(n)); };
  const [t, d] = g.steps[step];
  return (
    <SiteChrome>
      <PageIntro eyebrow="Panduan" model="kedai" title="Apa yang dilakukan setiap peran, langkah demi langkah.">Ambil tanda pengenal peran Anda, lalu ikuti kartunya satu per satu.</PageIntro>
      <div className="mx-auto max-w-6xl px-4 sm:px-5">
        <div role="tablist" aria-label="Peran" className="-mx-4 mt-10 flex snap-x gap-3 overflow-x-auto px-4 pt-2 pb-4 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-6">
          {GUIDES.map((x) => (
            <button key={x.id} role="tab" id={`tab-${x.id}`} aria-controls="panel-peran" aria-selected={cur === x.id} type="button" onClick={() => pick(x.id)}
              className={cx("relative w-[150px] shrink-0 snap-start overflow-hidden rounded-2xl border-2 bg-card text-left transition-all sm:w-auto", cur === x.id ? "-translate-y-1 border-[#0f5a3c] shadow-[4px_4px_0_#0f5a3c]" : "border-line hover:-translate-y-0.5")}>
              <span className="block h-12" style={{ background: GRAD[x.id] }} />
              <span className="absolute top-6 left-3 grid size-11 place-items-center rounded-xl border-[3px] border-card bg-card text-[#0f5a3c]"><x.icon size={20} /></span>
              <span className="block px-3 pt-7 pb-3"><span className="block font-extrabold">{x.name}</span><span className="text-[0.78rem] text-ink-3">{`${x.steps.length} langkah`}</span></span>
            </button>
          ))}
        </div>
        <section id="panel-peran" role="tabpanel" aria-labelledby={`tab-${g.id}`} className="mt-4 grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="overflow-hidden rounded-[28px] border border-line bg-card">
            <div className="flex flex-wrap items-center gap-3 px-6 py-4 text-white" style={{ background: GRAD[g.id] }}>
              <g.icon size={22} /><h2 className="font-display text-[1.6rem]">{g.name}</h2><p className="basis-full text-[0.95rem] opacity-90 sm:basis-auto sm:ml-auto">{g.intro}</p>
            </div>
            <div key={g.id + step} className="anim-rise p-6 md:p-10">
              <p className="font-mono text-[0.9rem] font-bold text-[#e0566e]">Kartu {step + 1} / {g.steps.length}</p>
              <h3 className="mt-2 font-display text-[2rem] leading-tight">{t}</h3>
              <p className="mt-3 max-w-xl text-[1.05rem] leading-relaxed text-ink-2">{d}</p>
            </div>
            <div className="flex items-center gap-3 border-t border-line px-6 py-4">
              <button type="button" onClick={() => go(step - 1)} disabled={step === 0} aria-label="Langkah sebelumnya" className="grid size-11 place-items-center rounded-xl border border-line transition-colors hover:bg-paper-2 disabled:opacity-40"><ChevronLeft size={20} /></button>
              <div className="flex flex-1 justify-center gap-1.5">{g.steps.map((_, i) => <button key={i} type="button" aria-label={`Langkah ${i + 1}`} onClick={() => go(i)} className={cx("h-2.5 rounded-full transition-all", i === step ? "w-8 bg-[#17a463]" : seen.has(i) ? "w-2.5 bg-[#9bdc8d]" : "w-2.5 bg-paper-3")} />)}</div>
              {step < g.steps.length - 1
                ? <button type="button" onClick={() => go(step + 1)} className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#1f3a2c] px-4 font-extrabold text-[#ffffff]">Lanjut<ChevronRight size={18} /></button>
                : <Link to={g.id === "pemilik" ? "/coba" : "/coba/staf"} className="btn-shine inline-flex h-11 items-center gap-1.5 rounded-xl bg-[linear-gradient(120deg,#5fcf4e,#0b8580)] px-4 font-extrabold text-[#ffffff]">Coba sekarang<ArrowRight size={17} /></Link>}
            </div>
          </div>
          <aside className="grid content-start gap-4">
            <div className="relative aspect-square overflow-hidden rounded-[28px] bg-[radial-gradient(#17a46322_1.5px,transparent_1.5px),linear-gradient(160deg,#effae8,#e3f5f1)] [background-size:16px_16px,auto] dark:bg-[linear-gradient(160deg,#16261a,#122624)]"><Showcase key={g.id} kind={g.model} className="absolute inset-0" /></div>
            <ol className="grid gap-1 rounded-2xl border border-line bg-card p-3" aria-label="Daftar langkah">
              {g.steps.map(([st], i) => <li key={st}><button type="button" onClick={() => go(i)} className={cx("flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left text-[0.9rem] font-bold transition-colors", i === step ? "bg-[#e4f5df] text-[#0f5a3c] dark:bg-[#1d3322] dark:text-[#bfe8b3]" : "text-ink-2 hover:bg-paper-2")}><span className={cx("grid size-6 shrink-0 place-items-center rounded-full text-[0.75rem]", seen.has(i) ? "bg-[#17a463] text-[#ffffff]" : "border-2 border-line-2")}>{seen.has(i) ? <Check size={12} strokeWidth={3} /> : i + 1}</span>{st}</button></li>)}
            </ol>
          </aside>
        </section>
      </div>
    </SiteChrome>
  );
}
