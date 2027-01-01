import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { printPart } from "../parts/Receipt";
import { useNavigate } from "react-router-dom";
import { Plus, Trash2, Copy, QrCode, LogOut, Building2, Check, ChevronDown, Store, Clock3, Percent, Smartphone, MapPin, Cloud, HardDrive, Users, Globe2, CopyCheck, Timer, ShieldCheck, Armchair, ReceiptText, Pencil, Layers } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import type { Settings as S, Floor, Table } from "../../domain/types";
import { canEdit } from "../../domain/roles";
import { openBillOfTable } from "../../domain/logic";
import { Button, Field, Input, Modal, PageHead, Stepper, Switch, Textarea } from "../../ui/kit";
import { cx, money as rp, slugify, uid } from "../../lib/format";
import { toast } from "../../store/toast";
import { guestUrl, origin, siteUrl, staffUrl } from "../../lib/links";
import { QR } from "../../ui/QR";

/** Bagian halaman: masing-masing punya ikon & gradien sendiri (navigasi, kepala kartu, aksen). */
const SEC = [
  { id: "profil", label: "Profil usaha", icon: Store, c: ["#86e07a", "#17a463"], desc: "Nama, alamat & kontak kedai" },
  { id: "jam", label: "Jam buka", icon: Clock3, c: ["#ffd977", "#e0961c"], desc: "Jadwal buka sepekan" },
  { id: "layanan", label: "Pesanan & pajak", icon: Percent, c: ["#ffa3b4", "#e0566e"], desc: "PB1, layanan & dapur" },
  { id: "lantai", label: "Lantai & meja", icon: Building2, c: ["#8fc8ff", "#2f7de1"], desc: "Gedung & kursi" },
  { id: "perangkat", label: "Perangkat & tautan", icon: Smartphone, c: ["#c9adff", "#7a4fe0"], desc: "Tautan staf, tamu & QR" },
] as const;
type Sec = (typeof SEC)[number];
const sec = (id: Sec["id"]) => SEC.find((s) => s.id === id)!;

const toMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
/** status buka sekarang berdasarkan jadwal (daftar jam dimulai Senin) */
function openNow(hours: S["hours"], d = new Date()) {
  const i = (d.getDay() + 6) % 7, h = hours[i];
  if (!h) return { open: false, text: "Jadwal belum diisi" };
  const now = d.getHours() * 60 + d.getMinutes();
  if (h.closed) return { open: false, text: `Hari ini (${h.day}) tutup` };
  if (now < toMin(h.open)) return { open: false, text: `Buka pukul ${h.open}` };
  if (now >= toMin(h.close)) return { open: false, text: `Sudah tutup sejak ${h.close}` };
  return { open: true, text: `Buka sampai ${h.close}` };
}

export default function Settings() {
  const me = useMe()!;
  const edit = canEdit(me.role, "pengaturan");
  const root = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string>("profil");
  const lock = useRef(0);
  // penanda bagian aktif mengikuti posisi gulir, baik di halaman biasa maupun di panel di atas 3D
  useEffect(() => {
    const el = root.current; if (!el) return;
    const scroller: HTMLElement | Window = el.closest<HTMLElement>(".panel-scroll") || window;
    const onScroll = () => {
      if (Date.now() < lock.current) return;
      const top = scroller instanceof Window ? 0 : scroller.getBoundingClientRect().top;
      const line = top + (scroller instanceof Window ? 160 : 120);
      let cur: string = SEC[0].id;
      for (const { id } of SEC) { const r = document.getElementById(id)?.getBoundingClientRect(); if (r && r.top <= line) cur = id; }
      const atEnd = scroller instanceof Window ? innerHeight + scrollY >= document.documentElement.scrollHeight - 4 : scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4;
      setActive(atEnd ? SEC[SEC.length - 1].id : cur);
    };
    onScroll(); scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);
  const go = (id: string) => {
    setActive(id); lock.current = Date.now() + 700;
    document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  return (
    <div>
      <PageHead title="Pengaturan" desc={edit ? "Atur identitas kedai, jadwal, pajak, gedung, dan tautan. Perubahan sampai ke semua perangkat dalam beberapa detik." : "Kamu bisa melihat pengaturan, tetapi hanya pemilik yang bisa mengubahnya."}
        how={["Ubah isian di tiap kartu lalu tekan Simpan. Kartu yang belum disimpan ditandai kuning.", "Lantai & meja langsung tersimpan dan gedung 3D ikut berubah.", "Bagikan tautan staf ke karyawan, dan cetak QR meja untuk tamu."]} />
      <KedaiCard />
      <div ref={root} className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-7">
        <SectionNav active={active} go={go} />
        <div className="grid min-w-0 gap-6">
          <Profile edit={edit} />
          <Hours edit={edit} />
          <Service edit={edit} />
          <Floors edit={edit} />
          <Devices />
        </div>
      </div>
    </div>
  );
}

/* ---------- kartu identitas kedai (nilai yang sudah tersimpan) ---------- */
function KedaiCard() {
  const ws = useWs((s) => s.ws)!;
  const mode = useWs((s) => s.mode);
  const st = ws.settings;
  const now = openNow(st.hours);
  const seats = ws.tables.reduce((t, x) => t + x.seats, 0);
  const pill = "inline-flex items-center gap-1.5 rounded-full bg-white/18 px-3 py-1 text-[0.8125rem] font-semibold text-white ring-1 ring-white/25 backdrop-blur";
  return (
    <section aria-label="Ringkasan kedai" className="relative overflow-hidden rounded-[28px] p-5 text-white shadow-[0_24px_50px_-28px_#0b8580] md:p-6" style={{ background: "linear-gradient(125deg,#5fcf4e 0%,#17a463 45%,#0b8580 100%)" }}>
      <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-56 rounded-full bg-white/10" />
      <span aria-hidden className="pointer-events-none absolute -bottom-20 left-1/3 size-48 rounded-full bg-[#ffd977]/20" />
      <div className="relative flex flex-col gap-4 md:flex-row md:items-center">
        <span className="grid size-16 shrink-0 place-items-center rounded-[22px] bg-white font-display text-[1.7rem] text-[#137a4b] shadow-[0_10px_24px_-10px_rgba(0,0,0,.45)] ring-4 ring-white/30">{st.logoText || st.name.slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.8125rem] font-extrabold tracking-wide text-white/80">Kartu kedai</p>
          <h2 className="truncate font-display text-[1.75rem] leading-tight md:text-[2rem]">{st.name}</h2>
          {st.tagline && <p className="mt-0.5 max-w-[60ch] text-[0.9rem] text-white/85">{st.tagline}</p>}
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className={cx(pill, now.open ? "!bg-white !text-[#137a4b]" : "")}><span className={cx("size-2 rounded-full", now.open ? "bg-[#17a463] shadow-[0_0_0_3px_#17a46333]" : "bg-[#ffd977]")} />{now.open ? "Buka sekarang" : "Sedang tutup"} · {now.text}</span>
            {st.city && <span className={pill}><MapPin size={14} />{st.city}</span>}
            <span className={pill}>{mode === "cloud" ? <Cloud size={14} /> : <HardDrive size={14} />}{mode === "cloud" ? "Tersinkron" : "Mode lokal"}</span>
          </div>
        </div>
        <dl className="grid shrink-0 grid-cols-3 gap-2 md:w-[300px]">
          {[[ws.floors.length, "lantai"], [ws.tables.length, "meja"], [seats, "kursi"]].map(([n, l]) => (
            <div key={l as string} className="rounded-[18px] bg-white/16 px-3 py-2.5 text-center ring-1 ring-white/25">
              <dt className="sr-only">{l}</dt><dd className="font-display text-[1.6rem] leading-none num">{n}</dd><dd className="mt-1 text-[0.75rem] font-semibold text-white/80">{l}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

/* ---------- kerangka kartu bagian ---------- */
function SecCard({ id, desc, right, children, dirty }: { id: Sec["id"]; desc?: ReactNode; right?: ReactNode; children: ReactNode; dirty?: boolean }) {
  const s = sec(id);
  return (
    <section aria-labelledby={`${id}-h`} className={cx("relative rounded-[26px] bg-card p-4 ring-1 transition-shadow md:p-6", dirty ? "ring-[#f2c15b] shadow-[0_0_0_4px_#ffd97740]" : "ring-line")}>
      <span id={id} className="set-anchor absolute top-0" />
      <span aria-hidden className="absolute inset-x-6 top-0 h-1 rounded-b-full" style={{ background: `linear-gradient(90deg, ${s.c[0]}, ${s.c[1]})` }} />
      <div className="@container mb-5"><div className="flex flex-col gap-3 @lg:flex-row @lg:items-center @lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-12 shrink-0 place-items-center rounded-[17px] text-white shadow-[0_10px_20px_-10px_var(--c)]" style={{ background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})`, ["--c" as any]: s.c[1] }}><s.icon size={22} /></span>
          <div className="min-w-0"><h2 id={`${id}-h`} className="font-display text-[1.3rem] leading-tight">{s.label}</h2>{desc && <p className="mt-0.5 text-[0.875rem] text-ink-3">{desc}</p>}</div>
        </div>
        {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
      </div></div>
      {children}
    </section>
  );
}

function useSettingsForm() {
  const ws = useWs((s) => s.ws)!;
  const [s, setS] = useState<S>(structuredClone(ws.settings));
  const dirty = JSON.stringify(s) !== JSON.stringify(ws.settings);
  const save = (msg: string) => { const r = act({ type: "settings/save", settings: s } as any); if (r.ok) toast({ tone: "good", title: msg }); return r.ok; };
  return { s, setS, dirty, save, reset: () => setS(structuredClone(ws.settings)) };
}
function SaveBar({ dirty, onSave, onReset, edit }: { dirty: boolean; onSave: () => void; onReset: () => void; edit: boolean }) {
  if (!edit) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center justify-end gap-2 border-t border-dashed border-line-2 pt-4">
      {dirty && <span className="mr-auto inline-flex items-center gap-1.5 rounded-full bg-[#fff3cf] px-3 py-1 text-[0.8125rem] font-semibold text-[#9a6408] dark:bg-[#3a3016] dark:text-[#f2c15b]"><Pencil size={13} />Belum disimpan</span>}
      <Button variant="ghost" disabled={!dirty} onClick={onReset}>Batalkan</Button><Button disabled={!dirty} onClick={onSave}>Simpan</Button>
    </div>
  );
}

/* ---------- profil usaha + pratinjau struk ---------- */
function Profile({ edit }: { edit: boolean }) {
  const f = useSettingsForm();
  const [err, setErr] = useState<Record<string, string>>({});
  const set = (p: Partial<S>) => f.setS({ ...f.s, ...p });
  const save = () => {
    const e: Record<string, string> = {};
    if (f.s.name.trim().length < 3) e.name = "Nama rumah makan minimal 3 huruf.";
    if (f.s.whatsapp && !/^(\+?62|0)8\d{7,12}$/.test(f.s.whatsapp.replace(/[\s-]/g, ""))) e.whatsapp = "Nomor WhatsApp tidak valid. Contoh: 081234567890.";
    if (f.s.phone && !/^[\d\s+()-]{6,20}$/.test(f.s.phone)) e.phone = "Nomor telepon hanya boleh berisi angka.";
    setErr(e);
    if (!Object.keys(e).length) f.save("Profil usaha disimpan");
  };
  return (
    <SecCard id="profil" desc="Tampil di struk, layar tamu, dan website." dirty={f.dirty}>
      <div className="@container"><div className="grid gap-6 @3xl:grid-cols-[minmax(0,1fr)_230px]">
        <fieldset disabled={!edit} className="grid content-start gap-4 sm:grid-cols-2">
          <Field label="Nama rumah makan" required error={err.name}><Input value={f.s.name} onChange={(e) => set({ name: e.target.value, slug: slugify(e.target.value) })} maxLength={40} invalid={!!err.name} /></Field>
          <Field label="Huruf logo" hint="Satu atau dua huruf untuk ikon di struk."><Input value={f.s.logoText} onChange={(e) => set({ logoText: e.target.value.slice(0, 2).toUpperCase() })} /></Field>
          <Field label="Kalimat singkat" className="sm:col-span-2"><Textarea rows={2} value={f.s.tagline} onChange={(e) => set({ tagline: e.target.value.replace(/\n/g, " ") })} maxLength={90} className="min-h-0 resize-none" /></Field>
          <Field label="Alamat" className="sm:col-span-2"><Textarea rows={2} value={f.s.address} onChange={(e) => set({ address: e.target.value })} maxLength={120} /></Field>
          <Field label="Kota"><Input value={f.s.city} onChange={(e) => set({ city: e.target.value })} maxLength={40} /></Field>
          <Field label="Telepon" error={err.phone}><Input inputMode="tel" value={f.s.phone} onChange={(e) => set({ phone: e.target.value })} invalid={!!err.phone} /></Field>
          <Field label="WhatsApp" error={err.whatsapp} hint="Dipakai tombol “Chat WhatsApp” di website."><Input inputMode="tel" value={f.s.whatsapp} onChange={(e) => set({ whatsapp: e.target.value })} invalid={!!err.whatsapp} /></Field>
        </fieldset>
        <ReceiptPreview s={f.s} />
      </div></div>
      <SaveBar edit={edit} dirty={f.dirty} onSave={save} onReset={() => { f.reset(); setErr({}); }} />
    </SecCard>
  );
}
function ReceiptPreview({ s }: { s: S }) {
  return (
    <figure className="self-start">
      <figcaption className="mb-2 flex items-center gap-1.5 text-[0.8125rem] font-bold text-ink-3"><ReceiptText size={14} />Pratinjau struk</figcaption>
      <div className="relative rounded-t-[16px] bg-[linear-gradient(180deg,#fffdf6,#fff8e8)] px-4 pt-5 pb-7 text-center text-[#3b3a2e] shadow-[0_14px_30px_-18px_rgba(60,50,20,.5)] ring-1 ring-[#efe4c6] [mask:radial-gradient(7px_at_50%_100%,#0000_96%,#000)_50%_100%/14px_100%_repeat-x,linear-gradient(#000,#000)_0_0/100%_calc(100%-7px)_no-repeat]">
        <span className="mx-auto grid size-11 place-items-center rounded-full bg-[linear-gradient(135deg,#5fcf4e,#0b8580)] font-display text-[1.1rem] text-white">{s.logoText || "?"}</span>
        <p className="mt-2 font-display text-[1.15rem] leading-tight break-words">{s.name || "Nama kedai"}</p>
        {s.tagline && <p className="mt-1 text-[0.72rem] leading-snug break-words text-[#7a7458]">{s.tagline}</p>}
        <p className="mt-2 text-[0.72rem] leading-snug break-words">{[s.address, s.city].filter(Boolean).join(", ") || "Alamat kedai"}</p>
        {s.phone && <p className="text-[0.72rem] num">Telp {s.phone}</p>}
        <div className="my-3 border-t border-dashed border-[#d9cfae]" />
        <div className="grid gap-1 text-left text-[0.72rem] num">
          <p className="flex justify-between"><span>1× Nasi Rendang</span><span>38.000</span></p>
          <p className="flex justify-between"><span>2× Es Teh</span><span>16.000</span></p>
        </div>
        <div className="my-3 border-t border-dashed border-[#d9cfae]" />
        <p className="text-[0.72rem] font-bold">Terima kasih sudah mampir!</p>
      </div>
    </figure>
  );
}

/* ---------- jam buka + garis waktu sepekan ---------- */
function Hours({ edit }: { edit: boolean }) {
  const f = useSettingsForm();
  const [err, setErr] = useState("");
  const setH = (i: number, p: Partial<S["hours"][number]>) => f.setS({ ...f.s, hours: f.s.hours.map((h, j) => (j === i ? { ...h, ...p } : h)) });
  const save = () => {
    const bad = f.s.hours.find((h) => !h.closed && h.close <= h.open);
    if (bad) return setErr(`Jam tutup hari ${bad.day} harus setelah jam buka.`);
    setErr(""); f.save("Jam buka disimpan");
  };
  const today = (new Date().getDay() + 6) % 7;
  const nowPct = ((new Date().getHours() * 60 + new Date().getMinutes()) / 1440) * 100;
  const openDays = f.s.hours.filter((h) => !h.closed).length;
  const first = f.s.hours[0];
  const same = () => f.setS({ ...f.s, hours: f.s.hours.map((h) => ({ ...h, open: first.open, close: first.close, closed: false })) });
  return (
    <SecCard id="jam" dirty={f.dirty} desc={`${openDays} hari buka sepekan. Bilah menunjukkan jam buka dalam 24 jam; garis merah = sekarang.`}
      right={edit && <Button size="sm" variant="secondary" icon={<CopyCheck size={15} />} onClick={same}>Samakan dengan {first?.day}</Button>}>
      <fieldset disabled={!edit} className="@container">
        <ul className="grid gap-2">
          {f.s.hours.map((h, i) => {
            const l = (toMin(h.open) / 1440) * 100, w = Math.max(0, ((toMin(h.close) - toMin(h.open)) / 1440) * 100);
            const isToday = i === today;
            return (
              <li key={h.day} className={cx("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[18px] px-2.5 py-2 ring-1", isToday ? "bg-[#fff8e1] ring-[#f6dc8f] dark:bg-[#2c2614] dark:ring-[#5b4a1c]" : "ring-transparent")}>
                <span className={cx("inline-flex h-9 w-[96px] shrink-0 items-center justify-center rounded-full text-[0.875rem] font-bold", h.closed ? "bg-paper-2 text-ink-3" : "text-white shadow-[0_8px_16px_-10px_#e0961c]")} style={h.closed ? undefined : { background: "linear-gradient(135deg,#ffd977,#e0961c)" }}>{h.day}{isToday && <span className="sr-only"> (hari ini)</span>}</span>
                <button type="button" role="switch" aria-checked={!h.closed} aria-label={`${h.day} buka`} onClick={() => setH(i, { closed: !h.closed })}
                  className={cx("relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60", h.closed ? "bg-line-2" : "bg-[#17a463]")}>
                  <span className={cx("absolute top-1 left-1 size-5 rounded-full bg-white shadow transition-transform", !h.closed && "translate-x-5")} />
                </button>
                {!h.closed ? (
                  <span className="flex items-center gap-2"><Input aria-label={`Buka ${h.day}`} type="time" value={h.open} onChange={(e) => setH(i, { open: e.target.value })} className="h-10 w-[118px] rounded-full max-[359px]:w-[104px] max-[359px]:px-2" /><span className="text-[0.8125rem] text-ink-3">–</span><Input aria-label={`Tutup ${h.day}`} type="time" value={h.close} onChange={(e) => setH(i, { close: e.target.value })} className="h-10 w-[118px] rounded-full max-[359px]:w-[104px] max-[359px]:px-2" /></span>
                ) : <span className="w-[262px] text-[0.875rem] font-semibold text-ink-3">Tutup seharian</span>}
                {/* garis waktu 24 jam */}
                <span aria-hidden className="relative h-3 min-w-[120px] basis-full rounded-full bg-paper-2 @3xl:basis-0 @3xl:flex-1">
                  {!h.closed && w > 0 && <span className="absolute inset-y-0 rounded-full" style={{ left: `${l}%`, width: `${w}%`, background: "linear-gradient(90deg,#ffd977,#17a463)" }} />}
                  {isToday && <span className="absolute -top-1 -bottom-1 w-[3px] rounded-full bg-[#e0566e]" style={{ left: `${nowPct}%` }} />}
                </span>
                {isToday && <span className="text-[0.75rem] font-bold text-[#b0721a] @3xl:hidden">Hari ini</span>}
              </li>
            );
          })}
        </ul>
      </fieldset>
      {err && <p role="alert" className="mt-3 text-[0.875rem] text-bad">{err}</p>}
      <SaveBar edit={edit} dirty={f.dirty} onSave={save} onReset={() => { f.reset(); setErr(""); }} />
    </SecCard>
  );
}

/* ---------- pesanan & pajak + contoh tagihan ---------- */
function Service({ edit }: { edit: boolean }) {
  const f = useSettingsForm();
  const set = (p: Partial<S>) => f.setS({ ...f.s, ...p });
  const tiles = [
    { label: "Pajak restoran (PB1)", v: f.s.taxPct, unit: "%", max: 25, min: 0, k: "taxPct", c: ["#ffa3b4", "#e0566e"], note: "dari subtotal + layanan" },
    { label: "Biaya layanan", v: f.s.servicePct, unit: "%", max: 15, min: 0, k: "servicePct", c: ["#ffc08a", "#e5762a"], note: "dari subtotal" },
    { label: "Dianggap terlambat", v: f.s.lateAfterMin, unit: " mnt", max: 30, min: 1, k: "lateAfterMin", c: ["#8fc8ff", "#2f7de1"], note: "lewat target masak" },
  ] as const;
  const base = 100000, service = Math.round((base * f.s.servicePct) / 100), tax = Math.round(((base + service) * f.s.taxPct) / 100);
  return (
    <SecCard id="layanan" dirty={f.dirty} desc="Dipakai kasir saat menghitung tagihan dan dapur saat menandai pesanan terlambat.">
      <fieldset disabled={!edit} className="@container grid gap-5">
        <div className="grid gap-5 @3xl:grid-cols-[minmax(0,1fr)_250px]">
          <div className="grid gap-3 @lg:grid-cols-3">
            {tiles.map((t) => (
              <div key={t.k} className="flex flex-col gap-3 rounded-[20px] p-3.5 ring-1" style={{ background: `linear-gradient(160deg, ${t.c[0]}26, transparent 70%)`, ["--tw-ring-color" as any]: `${t.c[0]}80` }}>
                <p className="text-[0.8125rem] leading-tight font-bold" style={{ color: t.c[1] }}>{t.label}</p>
                <p className="font-display text-[2rem] leading-none num">{t.v}<span className="text-[1rem] text-ink-3">{t.unit}</span></p>
                <Stepper size="sm" label={t.label} value={t.v} min={t.min} max={t.max} onChange={(v) => set({ [t.k]: v } as Partial<S>)} />
                <p className="text-[0.75rem] text-ink-3">{t.note}</p>
              </div>
            ))}
          </div>
          <div className="rounded-[20px] bg-paper-2/70 p-4 ring-1 ring-line">
            <p className="flex items-center gap-1.5 text-[0.8125rem] font-bold text-ink-2"><ReceiptText size={15} className="text-[#e0566e]" />Contoh tagihan</p>
            <dl className="mt-3 grid gap-1.5 text-[0.875rem] num">
              <div className="flex justify-between"><dt className="text-ink-3">Subtotal</dt><dd>{rp(base)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-3">Layanan {f.s.servicePct}%</dt><dd>{rp(service)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-3">PB1 {f.s.taxPct}%</dt><dd>{rp(tax)}</dd></div>
              <div className="mt-1.5 flex justify-between border-t border-dashed border-line-2 pt-2 font-bold"><dt>Total</dt><dd className="text-[#137a4b] dark:text-[#7fe0a6]">{rp(base + service + tax)}</dd></div>
            </dl>
          </div>
        </div>
        <div className="flex gap-3 rounded-[20px] bg-[#fff0f3] p-4 ring-1 ring-[#ffd0da] dark:bg-[#33202a] dark:ring-[#5a2f3c]">
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-white text-[#e0566e] shadow-sm dark:bg-black/30"><ShieldCheck size={19} /></span>
          <div className="min-w-0 flex-1"><Switch checked={f.s.guestOrderNeedsConfirm} onChange={(v) => set({ guestOrderNeedsConfirm: v })} label="Pesanan dari HP tamu dicek pelayan dulu" desc="Bila aktif, pesanan tamu menunggu persetujuan pelayan/kasir sebelum masuk dapur. Cocok bila sering ada pesanan iseng." /></div>
        </div>
      </fieldset>
      <SaveBar edit={edit} dirty={f.dirty} onSave={() => f.save("Pengaturan pesanan disimpan")} onReset={f.reset} />
    </SecCard>
  );
}

/* ---------- lantai & meja: potongan gedung ---------- */
const FLOOR_C = [["#8fc8ff", "#2f7de1"], ["#86e07a", "#17a463"], ["#ffa3b4", "#e0566e"], ["#ffd977", "#e0961c"], ["#c9adff", "#7a4fe0"]];
function Floors({ edit }: { edit: boolean }) {
  const ws = useWs((s) => s.ws)!;
  const [adding, setAdding] = useState(false);
  const [tables, setTables] = useState(6);
  const [seats, setSeats] = useState(4);
  const [table, setTable] = useState<Table | null>(null);
  const [removeFloor, setRemoveFloor] = useState<Floor | null>(null);
  const floors = ws.floors.slice().sort((a, b) => a.level - b.level);
  const top = floors[floors.length - 1];
  const busy = useMemo(() => new Set(ws.tables.filter((t) => openBillOfTable(ws, t.id)).map((t) => t.id)), [ws]);
  return (
    <SecCard id="lantai" desc={`${floors.length} lantai · ${ws.tables.length} meja · ${ws.tables.reduce((t, x) => t + x.seats, 0)} kursi. Gedung 3D ikut bertambah tinggi (tampil sampai 5 lantai).`}
      right={edit && <Button size="sm" icon={<Plus size={15} />} onClick={() => setAdding(true)}>Tambah lantai</Button>}>
      {/* atap gedung */}
      <div aria-hidden className="mx-auto h-4 w-[calc(100%-36px)] rounded-t-[14px] bg-[linear-gradient(90deg,#17a463,#0b8580)]" />
      <div className="grid gap-0 overflow-hidden rounded-[20px] ring-1 ring-line">
        {floors.slice().reverse().map((f, ri) => {
          const ts = ws.tables.filter((t) => t.floorId === f.id);
          const c = FLOOR_C[(f.level - 1) % FLOOR_C.length];
          return (
            <div key={f.id} className={cx("flex flex-col gap-3 bg-card p-3.5 sm:flex-row", ri > 0 && "border-t-4 border-paper-2")}>
              <div className="flex shrink-0 items-center gap-3 sm:w-[190px] sm:flex-col sm:items-start">
                <span className="grid h-12 min-w-12 place-items-center rounded-[16px] px-2 text-white shadow-[0_8px_18px_-10px_var(--c)]" style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]})`, ["--c" as any]: c[1] }}><span className="text-center leading-none"><span className="block text-[0.625rem] font-bold opacity-85">LT</span><b className="font-display text-[1.25rem]">{f.level}</b></span></span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{f.name}</p>
                  <FloorLabel floor={f} edit={edit} />
                  <p className="text-[0.75rem] text-ink-3">{ts.length} meja · {ts.reduce((t, x) => t + x.seats, 0)} kursi</p>
                </div>
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-2">
                  {ts.map((t) => (
                    <button key={t.id} type="button" disabled={!edit} onClick={() => setTable(t)} title={busy.has(t.id) ? "Sedang ada tamu" : undefined}
                      className="group relative grid min-w-[76px] gap-1 rounded-[16px] bg-paper-2/70 px-3 py-2 text-left ring-1 ring-line transition-[box-shadow,transform] enabled:hover:-translate-y-0.5 enabled:hover:ring-2" style={{ ["--tw-ring-color" as any]: undefined }}>
                      <span className="flex items-center gap-1.5"><b className="font-display text-[1.05rem] num">{t.code}</b>{busy.has(t.id) && <span className="size-2 rounded-full bg-[#e0566e]" aria-label="terisi" />}</span>
                      <span className="flex flex-wrap items-center gap-[3px]" aria-label={`${t.seats} kursi`}>
                        {Array.from({ length: Math.min(t.seats, 8) }, (_, k) => <span key={k} className="size-[7px] rounded-full" style={{ background: c[1] }} />)}
                        {t.seats > 8 && <span className="text-[0.6875rem] font-bold text-ink-3">+{t.seats - 8}</span>}
                      </span>
                    </button>
                  ))}
                  {edit && <button type="button" onClick={() => act({ type: "table/add", floorId: f.id, seats: 4, count: 1 } as any)} className="grid min-w-[76px] place-items-center rounded-[16px] border-2 border-dashed border-line-2 px-3 py-2 text-[0.8125rem] font-semibold text-ink-3 hover:border-[#2f7de1] hover:text-[#2f7de1]"><span className="flex items-center gap-1"><Plus size={14} />Meja</span></button>}
                  {!ts.length && !edit && <p className="px-1 py-2 text-[0.875rem] text-ink-3">Belum ada meja di lantai ini.</p>}
                </div>
                {edit && f.id === top.id && floors.length > 1 && <button type="button" onClick={() => setRemoveFloor(f)} className="mt-2.5 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.8125rem] font-semibold text-bad hover:bg-[#fde3e1]"><Trash2 size={14} />Hapus lantai teratas</button>}
              </div>
            </div>
          );
        })}
      </div>
      <div aria-hidden className="mx-auto h-2 w-[calc(100%+0px)] rounded-b-[10px] bg-[linear-gradient(90deg,#a8e48d,#7fd06b)]" />
      <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.75rem] text-ink-3"><span className="inline-flex items-center gap-1.5"><Armchair size={13} />Titik = kursi</span><span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full bg-[#e0566e]" />Sedang ada tamu</span>{edit && <span className="inline-flex items-center gap-1.5"><Layers size={13} />Ketuk meja untuk mengubah kode/kursi</span>}</p>
      <Modal open={adding} onClose={() => setAdding(false)} size="sm" title={`Tambah Lantai ${floors.length + 1}`} desc="Lantai baru otomatis punya lift, toilet pria & wanita, dan wastafel di denah 3D."
        footer={<><Button variant="ghost" onClick={() => setAdding(false)}>Batal</Button><Button onClick={() => { if (act({ type: "floor/add", floorId: uid("f"), tables, seats } as any).ok) { toast({ tone: "good", title: `Lantai ${floors.length + 1} ditambahkan`, body: `${tables} meja siap dipakai.` }); setAdding(false); } }}>Tambah lantai</Button></>}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Jumlah meja"><Stepper label="Jumlah meja" value={tables} min={0} max={40} onChange={setTables} /></Field>
          <Field label="Kursi per meja"><Stepper label="Kursi per meja" value={seats} min={1} max={12} onChange={setSeats} /></Field>
        </div>
      </Modal>
      <Modal open={!!removeFloor} onClose={() => setRemoveFloor(null)} size="sm" title={`Hapus ${removeFloor?.name}?`} desc="Semua meja di lantai ini ikut terhapus. Riwayat tagihan tetap tersimpan."
        footer={<><Button variant="ghost" onClick={() => setRemoveFloor(null)}>Batal</Button><Button variant="danger" onClick={() => { if (act({ type: "floor/remove", floorId: removeFloor!.id } as any).ok) setRemoveFloor(null); }}>Hapus lantai</Button></>}><span /></Modal>
      {table && <TableDialog t={table} onClose={() => setTable(null)} />}
    </SecCard>
  );
}
function FloorLabel({ floor, edit }: { floor: Floor; edit: boolean }) {
  const [v, setV] = useState(floor.label || "");
  if (!edit) return floor.label ? <p className="text-[0.8125rem] text-ink-2">{floor.label}</p> : null;
  return <input aria-label={`Sebutan ${floor.name}`} value={v} placeholder="Sebutan, misal: Lesehan" maxLength={24} onChange={(e) => setV(e.target.value)} onBlur={() => v !== (floor.label || "") && act({ type: "floor/update", floorId: floor.id, label: v.trim() } as any)} className="-ml-2 h-8 w-full max-w-[220px] rounded-full border border-transparent bg-transparent px-2 text-[0.8125rem] text-ink-2 hover:border-line-2 focus:border-forest focus:bg-card" />;
}
function TableDialog({ t, onClose }: { t: Table; onClose: () => void }) {
  const ws = useWs((s) => s.ws)!;
  const [code, setCode] = useState(t.code);
  const [seats, setSeats] = useState(t.seats);
  const [err, setErr] = useState("");
  const busy = !!openBillOfTable(ws, t.id);
  const save = () => { const r = act({ type: "table/update", tableId: t.id, code: code.trim().toUpperCase(), seats } as any, { silent: true }); if (r.ok) onClose(); else setErr(r.error || ""); };
  return (
    <Modal open onClose={onClose} size="sm" title={`Meja ${t.code}`}
      footer={<div className="flex w-full flex-wrap gap-2"><Button variant="ghost" className="text-bad" disabled={busy} icon={<Trash2 size={15} />} onClick={() => act({ type: "table/remove", tableId: t.id } as any).ok && onClose()}>{busy ? "Masih ada tamu" : "Hapus meja"}</Button><span className="flex-1" /><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save}>Simpan</Button></div>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Kode meja" error={err} hint="Huruf/angka, ditempel di meja."><Input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(""); }} maxLength={6} invalid={!!err} /></Field>
        <Field label="Jumlah kursi"><Stepper label="Jumlah kursi" value={seats} min={1} max={12} onChange={setSeats} /></Field>
      </div>
    </Modal>
  );
}

/* ---------- perangkat & tautan ---------- */
function CopyRow({ label, url, hint, icon, c }: { label: string; url: string; hint: string; icon: ReactNode; c: string[] }) {
  const [done, setDone] = useState(false);
  const full = origin() + url;
  return (
    <div className="flex gap-3 rounded-[20px] p-3 ring-1 ring-line">
      <span className="grid size-10 shrink-0 place-items-center rounded-[14px] text-white" style={{ background: `linear-gradient(135deg, ${c[0]}, ${c[1]})` }}>{icon}</span>
      <div className="grid min-w-0 flex-1 gap-1.5">
        <p className="text-[0.9rem] font-bold">{label}</p>
        <div className="flex flex-wrap gap-2"><input readOnly value={full} aria-label={label} onFocus={(e) => e.target.select()} className="h-10 min-w-0 flex-[1_1_200px] rounded-full border border-line-2 bg-paper px-3.5 text-[0.8125rem] text-ink-2 num" />
          <Button variant="secondary" icon={done ? <Check size={15} /> : <Copy size={15} />} onClick={() => { navigator.clipboard?.writeText(full); setDone(true); setTimeout(() => setDone(false), 1600); }}>{done ? "Tersalin" : "Salin"}</Button></div>
        <p className="text-[0.8125rem] text-ink-3">{hint}</p>
      </div>
    </div>
  );
}

function Devices() {
  const ws = useWs((s) => s.ws)!;
  const mode = useWs((s) => s.mode);
  const leave = useWs((s) => s.leave);
  const nav = useNavigate();
  const [qr, setQr] = useState<Table | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <SecCard id="perangkat" desc={mode === "cloud" ? "Data tersimpan di server dan tersinkron ke semua perangkat." : "Mode lokal: data hanya tersimpan di peramban ini karena server tidak terjangkau."}
      right={<span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.8125rem] font-bold", mode === "cloud" ? "bg-[#dff6e6] text-[#137a4b] dark:bg-[#1d3324] dark:text-[#7fe0a6]" : "bg-[#fff3cf] text-[#9a6408]")}>{mode === "cloud" ? <Cloud size={14} /> : <HardDrive size={14} />}{mode === "cloud" ? "Tersinkron" : "Lokal"}</span>}>
      <div className="grid gap-3">
        {/* tiket kode rumah makan */}
        <div className="relative flex flex-wrap items-center gap-3 overflow-hidden rounded-[20px] p-4 text-white" style={{ background: "linear-gradient(125deg,#c9adff,#7a4fe0 60%,#5a36c0)" }}>
          <span aria-hidden className="absolute top-1/2 -left-3 size-6 -translate-y-1/2 rounded-full bg-card" /><span aria-hidden className="absolute top-1/2 -right-3 size-6 -translate-y-1/2 rounded-full bg-card" />
          <div className="min-w-0 flex-1 pl-2"><p className="text-[0.8125rem] font-semibold text-white/80">Kode rumah makan</p><p className="font-mono text-[clamp(1rem,5.2vw,1.4rem)] tracking-[0.12em] break-all sm:tracking-[0.18em]">{ws.id}</p></div>
          <button type="button" onClick={() => { navigator.clipboard?.writeText(ws.id); setCopied(true); setTimeout(() => setCopied(false), 1600); }} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/20 px-4 text-[0.875rem] font-bold ring-1 ring-white/35 hover:bg-white/30">{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Tersalin" : "Salin kode"}</button>
        </div>
        <CopyRow label="Tautan untuk staf" url={staffUrl(ws.id)} icon={<Users size={18} />} c={["#86e07a", "#17a463"]} hint="Buka di HP pelayan, tablet dapur, atau komputer kasir. Masing-masing memilih namanya sendiri." />
        <CopyRow label="Menu & pesan untuk tamu" url={guestUrl(ws.id)} icon={<Smartphone size={18} />} c={["#ffa3b4", "#e0566e"]} hint="Tamu memilih meja sendiri, lalu memesan dari HP-nya." />
        <CopyRow label="Website rumah makan" url={siteUrl(ws)} icon={<Globe2 size={18} />} c={["#8fc8ff", "#2f7de1"]} hint="Bisa langsung dibagikan, tanpa beli domain." />
        <div className="rounded-[20px] p-3.5 ring-1 ring-line">
          <p className="mb-2.5 flex items-center gap-2 text-[0.9rem] font-bold"><span className="grid size-8 place-items-center rounded-[11px] bg-[linear-gradient(135deg,#ffd977,#e0961c)] text-white"><QrCode size={16} /></span>Kode QR per meja</p>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(78px,1fr))] gap-2">{ws.tables.map((t) => (
            <button key={t.id} type="button" onClick={() => setQr(t)} className="flex h-11 items-center justify-center gap-1.5 rounded-[14px] bg-paper-2/70 text-[0.875rem] font-bold ring-1 ring-line hover:ring-2 hover:ring-[#e0961c]"><QrCode size={14} className="text-[#e0961c]" />{t.code}</button>
          ))}</div>
        </div>
        <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-[#fff0f0] p-3.5 ring-1 ring-[#ffd6d6] dark:bg-[#331f1f] dark:ring-[#5a2f2f]">
          <span className="grid size-10 shrink-0 place-items-center rounded-[14px] bg-white text-[#c8364a] shadow-sm dark:bg-black/30"><LogOut size={18} /></span>
          <div className="min-w-0 flex-1"><p className="text-[0.9rem] font-bold">Keluar dari rumah makan ini</p><p className="text-[0.8125rem] text-ink-3">Perangkat ini kembali ke halaman masuk.</p></div>
          <Button variant="secondary" onClick={() => setConfirm(true)}>Keluar</Button>
        </div>
      </div>
      <Modal open={!!qr} onClose={() => setQr(null)} size="sm" title={`QR meja ${qr?.code}`} desc="Cetak dan tempel di meja. Tamu memindai untuk memesan langsung ke meja ini.">
        {qr && <div className="grid justify-items-center gap-3 py-2" id="qr-print"><QR text={origin() + guestUrl(ws.id, qr.id)} size={220} /><p className="font-display text-[1.5rem]">Meja {qr.code}</p><p className="text-center text-[0.875rem] text-ink-2">Pindai untuk melihat menu & memesan<br />{ws.settings.name}</p><Button variant="secondary" onClick={() => printPart("qr-print", `QR Meja ${qr.code}`)}>Cetak</Button></div>}
      </Modal>
      <Modal open={confirm} onClose={() => setConfirm(false)} size="sm" title="Keluar dari perangkat ini?" desc={mode === "cloud" ? "Data tetap aman di server. Masuk lagi kapan saja dengan tautan staf di atas." : "Data mode lokal tetap ada di peramban ini dan bisa dibuka lagi."}
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Batal</Button><Button onClick={() => { leave(); nav("/masuk"); }}>Keluar</Button></>}><span /></Modal>
    </SecCard>
  );
}

/** Navigasi bagian: daftar ikon berwarna di layar lebar, pilihan tunggal di HP, chip membungkus di tablet. Tanpa #hash agar tidak bentrok dengan rute. */
function SectionNav({ active, go }: { active: string; go: (id: string) => void }) {
  const cur = SEC.findIndex((s) => s.id === active);
  return (
    <>
      <nav aria-label="Bagian pengaturan" className="hidden lg:block">
        <ul className="sticky top-[96px] grid gap-1.5 [.panel-scroll_&]:top-5">
          {SEC.map((s) => {
            const on = active === s.id;
            return (
              <li key={s.id}>
                <button type="button" onClick={() => go(s.id)} aria-current={on ? "true" : undefined}
                  className={cx("flex w-full items-center gap-3 rounded-[18px] p-2 pr-3 text-left transition-[background-color,box-shadow,color]", on ? "text-white shadow-[0_12px_24px_-14px_var(--c)]" : "text-ink-2 hover:bg-card hover:text-ink")}
                  style={on ? { background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})`, ["--c" as any]: s.c[1] } : undefined}>
                  <span className={cx("grid size-10 shrink-0 place-items-center rounded-[14px]", on ? "bg-white/25" : "text-white")} style={on ? undefined : { background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})` }}><s.icon size={18} /></span>
                  <span className="min-w-0"><span className="block text-[0.9rem] leading-tight font-bold">{s.label}</span><span className={cx("block truncate text-[0.75rem]", on ? "text-white/85" : "text-ink-3")}>{s.desc}</span></span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="sticky top-[64px] z-20 -mx-4 bg-paper/92 px-4 py-2.5 backdrop-blur-xl md:-mx-6 md:px-6 lg:hidden [.panel-scroll_&]:top-0">
        {/* HP: satu pilihan bagian (tidak ada chip yang terpotong di tepi layar) */}
        <label className="relative flex h-12 items-center gap-2.5 rounded-full bg-card pr-3 pl-1.5 text-[0.875rem] font-semibold ring-1 ring-line-2 sm:hidden">
          <span className="grid size-9 shrink-0 place-items-center rounded-full text-white" style={{ background: `linear-gradient(135deg, ${SEC[cur].c[0]}, ${SEC[cur].c[1]})` }}>{(() => { const I = SEC[cur].icon; return <I size={17} />; })()}</span>
          <select value={active} onChange={(e) => go(e.target.value)} aria-label="Pilih bagian pengaturan" className="min-w-0 flex-1 appearance-none truncate bg-transparent pr-6 text-ink outline-none">
            {SEC.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
          <span className="pointer-events-none absolute right-9 text-[0.75rem] font-medium text-ink-3 num">{cur + 1}/{SEC.length}</span>
          <ChevronDown size={16} className="pointer-events-none shrink-0 text-ink-3" />
        </label>
        {/* tablet: chip berwarna membungkus ke baris baru */}
        <div role="tablist" aria-label="Bagian pengaturan" className="hidden flex-wrap gap-1.5 sm:flex">
          {SEC.map((s) => {
            const on = active === s.id;
            return (
              <button key={s.id} type="button" role="tab" aria-selected={on} onClick={() => go(s.id)}
                className={cx("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full pr-3.5 pl-1.5 text-[0.8125rem] font-bold whitespace-nowrap ring-1 transition-colors", on ? "text-white ring-transparent" : "bg-card text-ink-2 ring-line-2")}
                style={on ? { background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})` } : undefined}>
                <span className={cx("grid size-7 place-items-center rounded-full", on ? "bg-white/25" : "text-white")} style={on ? undefined : { background: `linear-gradient(135deg, ${s.c[0]}, ${s.c[1]})` }}><s.icon size={14} /></span>{s.label}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
