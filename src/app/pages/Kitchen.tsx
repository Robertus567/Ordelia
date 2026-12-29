import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Flame, CheckCircle2, LogIn, Target, Timer, ChefHat, MoreHorizontal, Package, StickyNote, UtensilsCrossed, PlayCircle, BookOpen } from "lucide-react";
import { RecipeBody } from "../parts/Recipe";
import { useWs, act, useMe } from "../../store/ws";
import { kitchenTickets, readyToServe, billPlace, ingredientState, staffName } from "../../domain/logic";
import type { Order, OrderItem, Bill, MenuItem } from "../../domain/types";
import { Badge, Button, Empty, Modal, PageHead, ReasonDialog, Segmented } from "../../ui/kit";
import { cx, minutesSince, qtyUnit, time } from "../../lib/format";
import { useNow } from "../useNow";
import { FoodArt } from "../../ui/FoodArt";

type Col = "antre" | "masak" | "siap";

/** Warna kepala tiket per keadaan: [gradasi awal, gradasi akhir, teks]. */
const TONE = {
  queue: { g: ["#eef1e2", "#dfe6cf"], ink: "#3d4a38", ring: "#8a977f", label: "Antre" },
  cook: { g: ["#5fcf4e", "#17a463"], ink: "#ffffff", ring: "#ffffff", label: "Dimasak" },
  near: { g: ["#ffd977", "#f2a93b"], ink: "#4a3208", ring: "#4a3208", label: "Hampir lewat" },
  late: { g: ["#f49aa8", "#e0566e"], ink: "#ffffff", ring: "#ffffff", label: "Terlambat" },
} as const;

/** Cincin waktu: penuh saat mencapai target masak. */
function Ring({ pct, label, color }: { pct: number; label: string; color: string }) {
  const r = 20, c = 2 * Math.PI * r;
  return (
    <span className="relative grid size-[54px] shrink-0 place-items-center" aria-hidden>
      <svg viewBox="0 0 48 48" className="absolute inset-0 -rotate-90"><circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeOpacity=".22" strokeWidth="4" /><circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(1, pct / 100))} /></svg>
      <span className="text-[0.9rem] font-extrabold num" style={{ color }}>{label}</span>
    </span>
  );
}


/** Keterangan warna & ikon tiket. */
function Legend() {
  const chip = (k: keyof typeof TONE, t: string) => <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 ring-1 ring-line"><span className="size-3 rounded-full" style={{ background: `linear-gradient(135deg, ${TONE[k].g[0]}, ${TONE[k].g[1]})` }} />{t}</span>;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2 text-[0.75rem] font-semibold text-ink-2">
      {chip("queue", "Antre")}{chip("cook", "Dimasak, sesuai target")}{chip("near", "Mendekati target")}{chip("late", "Terlambat")}
      <span className="inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 ring-1 ring-line"><Timer size={13} />Angka di cincin = menit berjalan</span>
    </div>
  );
}

export default function Kitchen() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const now = useNow(15000);
  const [pick, setPick] = useState<Col | null>(null);
  const [mine, setMine] = useState(false);
  const [voiding, setVoiding] = useState<{ o: Order; it: OrderItem } | null>(null);
  const [recipe, setRecipe] = useState<{ m: MenuItem; qty: number } | null>(null);
  const ingMap = useMemo(() => new Map(ws.ingredients.map((i) => [i.id, i])), [ws.ingredients]);

  const tickets = useMemo(() => kitchenTickets(ws), [ws]);
  const queue = tickets.map((t) => ({ ...t, items: t.items.filter((i) => i.status === "queued") })).filter((t) => t.items.length);
  const cooking = tickets.map((t) => ({ ...t, items: t.items.filter((i) => i.status === "cooking" && (!mine || i.chefId === me.id)) })).filter((t) => t.items.length);
  const ready = readyToServe(ws);
  const low = ws.ingredients.filter((i) => ["below", "empty"].includes(ingredientState(i)));
  const menuOf = (id: string) => ws.menu.find((m) => m.id === id);

  const startAll = (o: Order, items: OrderItem[]) => { for (const it of items) if (act({ type: "item/start", orderId: o.id, itemId: it.id } as any).ok === false) break; };

  const Ticket = ({ o, bill, items, stage }: { o: Order; bill: Bill; items: OrderItem[]; stage: "antre" | "masak" }) => {
    const inAt = o.confirmedAt || o.createdAt;
    const startAt = stage === "masak" ? Math.min(...items.map((i) => i.at.cooking || now)) : inAt;
    const since = minutesSince(startAt, now);
    const target = Math.max(...items.map((i) => menuOf(i.menuId)?.prepMin || 10));
    const dueAt = (stage === "masak" ? startAt : now) + target * 60000;
    const late = stage === "masak" && since > target + ws.settings.lateAfterMin;
    const near = stage === "masak" && !late && since >= target;
    const waitLong = stage === "antre" && since >= 10;
    const tone = late ? "late" : near ? "near" : stage === "masak" ? "cook" : waitLong ? "near" : "queue";
    const pct = stage === "masak" ? Math.min(100, (since / Math.max(1, target)) * 100) : 0;
    const T = TONE[tone];
    return (
      <article className="overflow-hidden rounded-[22px] bg-card shadow-[0_16px_36px_-26px_rgba(30,70,30,.6)] ring-1 ring-line">
        <header className="flex items-center gap-3 px-4 py-3.5" style={{ background: `linear-gradient(135deg, ${T.g[0]}, ${T.g[1]})`, color: T.ink }}>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2"><span className="font-mono text-[1.15rem] font-extrabold tracking-wide" title="Kode pesanan">{o.no}</span><span className="rounded-full bg-black/10 px-2 py-0.5 text-[0.7rem] font-bold">{T.label}</span></p>
            <p className="truncate font-display text-[1.1rem] leading-tight">{billPlace(ws, bill)}</p>
            <p className="truncate text-[0.75rem] opacity-80">{bill.guestName || "Tamu"}{o.source === "guest" ? " · pesan sendiri" : ""}</p>
          </div>
          <Ring pct={stage === "masak" ? pct : Math.min(100, (since / 10) * 100)} label={`${since}′`} color={T.ring} />
        </header>
        {/* sobekan tiket */}
        <div className="relative h-0 border-t-2 border-dashed border-line-2" aria-hidden><span className="absolute -top-[9px] -left-2 size-4 rounded-full bg-paper" /><span className="absolute -top-[9px] -right-2 size-4 rounded-full bg-paper" /></div>
        <p className="flex flex-wrap gap-1.5 px-4 pt-3 text-[0.75rem] font-semibold text-ink-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5"><LogIn size={12} />Masuk {time(inAt)}</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5"><Target size={12} />{stage === "masak" ? `Target ${time(dueAt)}` : `Target ${target} menit`}</span>
        </p>
        {o.note && <p className="mx-4 mt-2.5 flex items-start gap-2 rounded-xl bg-brass-soft/60 px-3 py-2 text-[0.8125rem] font-medium text-[#6d4b14]"><StickyNote size={14} className="mt-0.5 shrink-0" />{o.note}</p>}
        <div className="h-2.5" />
        <ul className="divide-y divide-dashed divide-line border-t border-line">
          {items.map((it) => {
            const m = menuOf(it.menuId);
            return (
              <li key={it.id} className="flex items-center gap-2.5 px-4 py-2.5">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#dcf5e3] text-[0.875rem] font-extrabold text-[#137a4b] num">{it.qty}×</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-semibold leading-snug" title={it.name}>{it.name}</p>
                  <p className="flex flex-wrap items-center gap-x-2 text-[0.72rem] text-ink-3">
                    {m && <button type="button" aria-label={`Resep ${it.name}`} onClick={() => setRecipe({ m, qty: it.qty })} className="inline-flex items-center gap-1 font-semibold text-[#a8720f] hover:underline">{m.video ? <PlayCircle size={11} /> : <BookOpen size={11} />}Resep</button>}
                    {stage === "masak" && it.chefId && <span className="inline-flex items-center gap-1"><ChefHat size={11} />{staffName(ws, it.chefId).split(" ")[0]}</span>}
                  </p>
                  {it.note && <p className="text-[0.78rem] font-semibold text-chili">“{it.note}”</p>}
                </div>
                <button type="button" aria-label={`Batalkan ${it.name}`} title="Batalkan item" onClick={() => setVoiding({ o, it })} className="grid size-8 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-paper-2"><MoreHorizontal size={16} /></button>
                {stage === "antre"
                  ? <Button size="sm" icon={<Flame size={14} />} onClick={() => act({ type: "item/start", orderId: o.id, itemId: it.id } as any)}>Masak</Button>
                  : <Button size="sm" variant="brass" icon={<CheckCircle2 size={14} />} onClick={() => act({ type: "item/ready", orderId: o.id, itemId: it.id } as any)}>Siap</Button>}
              </li>
            );
          })}
        </ul>
        {stage === "antre" && items.length > 1 && (
          <button type="button" onClick={() => startAll(o, items)} className="flex w-full items-center justify-center gap-1.5 border-t border-line bg-paper/60 px-4 py-2 text-[0.8125rem] font-semibold text-forest hover:bg-forest-soft"><Flame size={14} />Masak semua ({items.length} item)</button>
        )}
      </article>
    );
  };

  const counts = { antre: queue.reduce((a, t) => a + t.items.length, 0), masak: cooking.reduce((a, t) => a + t.items.length, 0), siap: ready.length };
  const lateCount = cooking.reduce((a, t) => a + (t.items.some((i) => minutesSince(i.at.cooking || now, now) > (menuOf(i.menuId)?.prepMin || 10) + ws.settings.lateAfterMin) ? 1 : 0), 0);
  // tahap yang dibuka: pilihan koki, atau otomatis tahap pertama yang ada isinya
  const col: Col = pick || (counts.antre ? "antre" : counts.masak ? "masak" : counts.siap ? "siap" : "antre");
  const STAGES: { c: Col; label: string; short: string; hint: string; icon: typeof Timer; dot: string }[] = [
    { c: "antre", label: "Antre", short: "Antre", hint: "Belum mulai dimasak", icon: LogIn, dot: "bg-ink-3" },
    { c: "masak", label: "Sedang dimasak", short: "Masak", hint: lateCount ? `${lateCount} pesanan terlambat` : "Di atas kompor", icon: Flame, dot: "bg-forest" },
    { c: "siap", label: "Siap di konter", short: "Siap", hint: "Menunggu diantar pelayan", icon: CheckCircle2, dot: "bg-brass" },
  ];
  const GRID = "grid items-start gap-4 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]";
  const Column = ({ c }: { c: Col }) => (
    <section aria-label={STAGES.find((x) => x.c === c)!.label} key={c} className="anim-rise">
      {c === "antre" && (queue.length ? <div className={GRID}>{queue.map((t) => <Ticket key={t.order.id} o={t.order} bill={t.bill} items={t.items} stage="antre" />)}</div> : <Empty title="Antrean kosong" desc="Pesanan baru akan muncul di sini dan kamu mendapat notifikasi." />)}
      {c === "masak" && (cooking.length ? <div className={GRID}>{cooking.map((t) => <Ticket key={t.order.id} o={t.order} bill={t.bill} items={t.items} stage="masak" />)}</div> : <Empty title={mine ? "Kamu belum memasak apa pun" : "Belum ada yang dimasak"} desc="Tekan “Masak” pada tiket antre. Bahan otomatis terpotong dari stok sesuai resep." />)}
      {c === "siap" && (ready.length ? (
        <ul className={cx(GRID, "gap-2.5")}>{ready.map(({ order, bill, item }) => (
          <li key={item.id} className="flex items-center gap-3 rounded-2xl border border-line bg-card px-3.5 py-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[#e1ebf4] text-[0.875rem] font-extrabold text-[#3d63d6] num">{item.qty}×</span>
            <div className="min-w-0 flex-1"><p className="truncate font-semibold leading-snug">{item.name}</p><p className="truncate text-[0.75rem] text-ink-3"><span className="font-mono font-semibold text-ink-2">{order.no}</span> · {billPlace(ws, bill)}</p></div>
            <Badge tone="forest"><Timer size={12} className="mr-1 inline" />{minutesSince(item.at.ready || now, now)}′</Badge>
          </li>))}
          <p className="col-span-full text-[0.8125rem] text-ink-3">Pelayan sudah dikabari untuk mengantar.</p>
        </ul>
      ) : <Empty title="Konter saji kosong" desc="Masakan yang ditandai siap akan menunggu pelayan di sini." />)}
    </section>
  );

  return (
    <div>
      <PageHead how={["Tekan Masak saat hidangan mulai diolah. Bahan di gudang berkurang sesuai takaran.", "Tekan Siap begitu hidangan selesai. Pelayan langsung dikabari untuk mengantar.", "Tiket berkepala merah muda berarti hidangan sudah melewati perkiraan waktu masaknya."]} eyebrow="Melayani" title="Dapur" desc="Pesanan terlama selalu di depan. “Masak” mengurangi bahan sesuai takaran, “Siap” memanggil pelayan."
        actions={<>
          <Segmented size="sm" label="Tampilkan" value={mine ? "mine" : "all"} onChange={(v) => setMine(v === "mine")} options={[{ value: "all", label: "Semua koki" }, { value: "mine", label: "Masakanku" }]} />
        </>} />
      {!!low.length && (
        <Link to="/app/persediaan" className="mb-4 flex items-center gap-3 rounded-lg border border-[#f6e6b8] bg-warn-soft px-4 py-3 text-[0.875rem] hover:border-warn">
          <Package size={18} className="shrink-0 text-warn" />
          <span className="min-w-0 flex-1"><b className="font-semibold">{low.length} bahan di bawah batas aman:</b> {low.slice(0, 4).map((i) => `${i.name} (${qtyUnit(i.stock, i.unit)})`).join(", ")}{low.length > 4 ? "…" : ""}</span>
          <span className="font-semibold text-warn whitespace-nowrap">Lihat stok</span>
        </Link>
      )}
      <Legend />
      {/* alur tahap masak: satu tahap tampil penuh, jadi tidak perlu menggulir tiga kolom panjang */}
      <div role="tablist" aria-label="Tahap masak" className="mb-4 grid grid-cols-3 gap-2">
        {STAGES.map((st) => {
          const on = col === st.c;
          const c = st.c === "antre" ? ["#ffd977", "#e0951f", "#fff1c9"] : st.c === "masak" ? (lateCount ? ["#f49aa8", "#e0566e", "#fde3e8"] : ["#5fcf4e", "#17a463", "#dcf5e3"]) : ["#7cc2f0", "#3d7fd6", "#e1ebf4"];
          return (
            <button key={st.c} type="button" role="tab" aria-selected={on} onClick={() => setPick(st.c)}
              className={cx("flex min-w-0 items-center gap-2.5 rounded-[20px] p-2.5 text-left ring-1 transition-all sm:p-3", on ? "text-white ring-transparent" : "bg-card ring-line hover:ring-line-2")}
              style={on ? { background: `linear-gradient(135deg, ${c[0]}, ${c[1]})`, boxShadow: `0 14px 28px -16px ${c[1]}` } : undefined}>
              <span className={cx("hidden size-10 shrink-0 place-items-center rounded-2xl sm:grid", on && "bg-white/25")} style={on ? undefined : { background: c[2], color: c[1] }}><st.icon size={19} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[0.8125rem] font-bold sm:text-[0.875rem]"><span className="sm:hidden">{st.short}</span><span className="hidden sm:inline">{st.label}</span></span>
                <span className={cx("hidden truncate text-[0.72rem] md:block", on ? "text-white/85" : st.c === "masak" && lateCount ? "font-semibold text-bad" : "text-ink-3")}>{st.hint}</span>
              </span>
              <span className="font-display text-[1.6rem] leading-none num">{counts[st.c]}</span>
            </button>
          );
        })}
      </div>
      <Column c={col} />
      <Modal open={!!recipe} onClose={() => setRecipe(null)} title={recipe ? `Resep ${recipe.m.name}` : ""} desc={recipe ? `${recipe.qty} porsi · target ${recipe.m.prepMin} menit` : ""} size="lg">
        {recipe && <RecipeBody m={recipe.m} ings={ingMap} qty={recipe.qty} />}
      </Modal>
      <ReasonDialog open={!!voiding} onClose={() => setVoiding(null)} title={`Batalkan ${voiding?.it.name ?? ""}?`}
        desc={voiding?.it.status === "cooking" ? "Bahan sudah terpakai dan akan tercatat terbuang. Tamu dan pelayan diberi tahu." : "Item ini belum dimasak, jadi bahannya dikembalikan ke stok."}
        presets={["Bahan habis", "Tamu membatalkan", "Salah input", "Masakan gagal"]} confirmLabel="Batalkan item"
        onConfirm={(reason) => { if (voiding) return act({ type: "item/void", orderId: voiding.o.id, itemId: voiding.it.id, reason } as any).ok; }} />
      <p className="mt-8 flex items-center gap-2 text-[0.8125rem] text-ink-3"><UtensilsCrossed size={14} />Resep dan takaran bisa dilihat di <Link to="/app/menu" className="font-semibold text-forest underline underline-offset-2">Menu & resep</Link>.</p>
    </div>
  );
}
