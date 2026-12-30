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


/** Warna kepala tiket per keadaan: [gradasi awal, gradasi akhir, teks]. */
const TONE = {
  queue: { g: ["#eef1e2", "#dfe6cf"], ink: "#3d4a38", ring: "#8a977f", label: "Antre" },
  cook: { g: ["#5fcf4e", "#17a463"], ink: "#ffffff", ring: "#ffffff", label: "Dimasak" },
  near: { g: ["#ffd977", "#f2a93b"], ink: "#4a3208", ring: "#4a3208", label: "Hampir lewat" },
  late: { g: ["#f49aa8", "#e0566e"], ink: "#ffffff", ring: "#ffffff", label: "Terlambat" },
} as const;

/** Keterangan warna jepit tiket. */
function Legend() {
  const chip = (k: keyof typeof TONE, t: string) => <span className="inline-flex items-center gap-1.5"><span className="h-3 w-5 rounded-sm" style={{ background: `linear-gradient(135deg, ${TONE[k].g[0]}, ${TONE[k].g[1]})` }} />{t}</span>;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[0.75rem] font-semibold text-ink-2">
      <span className="font-extrabold text-ink">Warna jepit:</span>{chip("queue", "Antre")}{chip("cook", "Dimasak, sesuai target")}{chip("near", "Mendekati target")}{chip("late", "Terlambat")}
      <span className="inline-flex items-center gap-1.5"><Timer size={13} />Sumbu di kiri tiket = waktu berjalan</span>
    </div>
  );
}

export default function Kitchen() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const now = useNow(15000);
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
      <article className="relative w-[272px] shrink-0 snap-start pt-4">
        {/* jepit rel */}
        <span aria-hidden className="absolute top-0 left-1/2 z-10 h-7 w-14 -translate-x-1/2 rounded-b-lg rounded-t-sm shadow-md" style={{ background: `linear-gradient(135deg, ${T.g[0]}, ${T.g[1]})` }}><span className="absolute inset-x-3 top-1.5 h-1 rounded-full bg-black/15" /></span>
        <div className="od-ticket relative bg-[#fffdf5] pb-5 shadow-[0_18px_30px_-22px_rgba(30,60,30,.7)] dark:bg-[#22291f]">
          {/* sumbu waktu */}
          <span aria-hidden className="absolute top-0 bottom-5 left-0 w-1.5 bg-paper-3"><span className="absolute inset-x-0 bottom-0 transition-[height] duration-700" style={{ height: `${stage === "masak" ? pct : Math.min(100, (since / 10) * 100)}%`, background: `linear-gradient(0deg, ${T.g[1]}, ${T.g[0]})` }} /></span>
          <header className="px-4 pt-5 pb-2 pl-5">
            <p className="flex items-center justify-between gap-2"><span className="font-mono text-[1.25rem] font-extrabold tracking-wider" title="Kode pesanan">{o.no}</span><span className="rounded-md px-1.5 py-0.5 text-[0.7rem] font-extrabold" style={{ background: `linear-gradient(135deg, ${T.g[0]}, ${T.g[1]})`, color: T.ink }}>{T.label} · {since}′</span></p>
            <p className="truncate font-display text-[1.15rem] leading-tight">{billPlace(ws, bill)}</p>
            <p className="truncate text-[0.75rem] text-ink-3">{bill.guestName || "Tamu"}{o.source === "guest" ? " · pesan sendiri" : ""}</p>
            <p className="mt-1.5 flex flex-wrap gap-x-3 font-mono text-[0.72rem] text-ink-2">
              <span className="inline-flex items-center gap-1"><LogIn size={11} />{time(inAt)}</span>
              <span className="inline-flex items-center gap-1"><Target size={11} />{stage === "masak" ? time(dueAt) : `${target} mnt`}</span>
            </p>
          </header>
          {o.note && <p className="mx-4 mb-2 ml-5 flex items-start gap-1.5 bg-[#fff3b8] px-2.5 py-1.5 text-[0.8rem] font-semibold text-[#6d4b14] shadow-sm -rotate-1 dark:bg-[#4a3d14] dark:text-[#ffe9a3]"><StickyNote size={13} className="mt-0.5 shrink-0" />{o.note}</p>}
          <ul className="border-t-2 border-dashed border-line-2 pl-1">
            {items.map((it) => {
              const m = menuOf(it.menuId);
              return (
                <li key={it.id} className="border-b border-dashed border-line px-4 py-2.5">
                  <div className="flex items-start gap-2">
                    <span className="font-mono text-[1.05rem] font-extrabold text-[#0b8580] num">{it.qty}×</span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 font-bold leading-snug" title={it.name}>{it.name}</p>
                      {it.note && <p className="text-[0.78rem] font-semibold text-chili">“{it.note}”</p>}
                      <p className="flex flex-wrap items-center gap-x-2 text-[0.72rem] text-ink-3">
                        {m && <button type="button" aria-label={`Resep ${it.name}`} onClick={() => setRecipe({ m, qty: it.qty })} className="inline-flex items-center gap-1 font-bold text-[#0b8580] hover:underline">{m.video ? <PlayCircle size={11} /> : <BookOpen size={11} />}Resep</button>}
                        {stage === "masak" && it.chefId && <span className="inline-flex items-center gap-1"><ChefHat size={11} />{staffName(ws, it.chefId).split(" ")[0]}</span>}
                      </p>
                    </div>
                    <button type="button" aria-label={`Batalkan ${it.name}`} title="Batalkan item" onClick={() => setVoiding({ o, it })} className="grid size-7 shrink-0 place-items-center rounded-lg text-ink-3 hover:bg-paper-2"><MoreHorizontal size={15} /></button>
                  </div>
                  {stage === "antre"
                    ? <button type="button" onClick={() => act({ type: "item/start", orderId: o.id, itemId: it.id } as any)} className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[linear-gradient(120deg,#ff9b6b,#e0566e)] text-[0.85rem] font-extrabold text-[#ffffff] transition-transform active:scale-[.98]"><Flame size={15} />Masak</button>
                    : <button type="button" onClick={() => act({ type: "item/ready", orderId: o.id, itemId: it.id } as any)} className="mt-2 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-[linear-gradient(120deg,#5fcf4e,#17a463)] text-[0.85rem] font-extrabold text-[#ffffff] transition-transform active:scale-[.98]"><CheckCircle2 size={15} />Siap saji</button>}
                </li>
              );
            })}
          </ul>
          {stage === "antre" && items.length > 1 && (
            <button type="button" onClick={() => startAll(o, items)} className="mx-4 mt-2 flex w-[calc(100%-2rem)] items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-[#e0566e]/50 py-1.5 text-[0.8rem] font-extrabold text-[#c23d5a] hover:bg-[#fde3e8] dark:text-[#f7a8b8] dark:hover:bg-[#c23d5a]/20"><Flame size={14} />Masak semua ({items.length})</button>
          )}
        </div>
      </article>
    );
  };

  const counts = { antre: queue.reduce((a, t) => a + t.items.length, 0), masak: cooking.reduce((a, t) => a + t.items.length, 0), siap: ready.length };
  const lateCount = cooking.reduce((a, t) => a + (t.items.some((i) => minutesSince(i.at.cooking || now, now) > (menuOf(i.menuId)?.prepMin || 10) + ws.settings.lateAfterMin) ? 1 : 0), 0);
  const Rail = ({ title, hint, count, icon: I, tone, children, empty }: { title: string; hint: string; count: number; icon: typeof Timer; tone: string; children: React.ReactNode; empty: React.ReactNode }) => (
    <section aria-label={title} className="mb-6">
      <div className="mb-1 flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl text-white" style={{ background: tone }}><I size={18} /></span>
        <h2 className="font-display text-[1.35rem]">{title}</h2>
        <span className="rounded-md bg-paper-2 px-2 py-0.5 font-mono text-[0.85rem] font-bold">{count}</span>
        <span className="hidden text-[0.8rem] text-ink-3 sm:inline">{hint}</span>
      </div>
      {/* rel logam tempat tiket dijepit */}
      <div className="relative">
        <div aria-hidden className="absolute inset-x-0 top-3 h-3 rounded-full bg-[linear-gradient(180deg,#e9eee4,#b9c4b0_55%,#8d9a85)] shadow-inner dark:bg-[linear-gradient(180deg,#4a5546,#2f382c)]" />
        {count ? <div className="relative -mx-1 flex snap-x items-start gap-4 overflow-x-auto px-1 pb-3">{children}</div> : <div className="relative pt-10">{empty}</div>}
      </div>
    </section>
  );

  return (
    <div>
      <PageHead how={["Tekan Masak saat hidangan mulai diolah. Bahan di gudang berkurang sesuai takaran.", "Tekan Siap begitu hidangan selesai. Pelayan langsung dikabari untuk mengantar.", "Tiket berjepit merah muda berarti hidangan sudah melewati perkiraan waktu masaknya."]} eyebrow="Melayani" title="Dapur" desc="Pesanan terlama selalu di depan. “Masak” mengurangi bahan sesuai takaran, “Siap” memanggil pelayan."
        actions={<>
          <Segmented size="sm" label="Tampilkan" value={mine ? "mine" : "all"} onChange={(v) => setMine(v === "mine")} options={[{ value: "all", label: "Semua koki" }, { value: "mine", label: "Masakanku" }]} />
        </>} />
      {!!low.length && (
        <Link to="/app/persediaan" className="mb-4 flex items-center gap-3 rounded-lg border border-[#f6e6b8] bg-warn-soft px-4 py-3 text-[0.875rem] hover:border-warn">
          <Package size={18} className="shrink-0 text-warn" />
          <span className="min-w-0 flex-1"><b className="font-semibold">{`${low.length} bahan di bawah batas aman:`}</b> {low.slice(0, 4).map((i) => `${i.name} (${qtyUnit(i.stock, i.unit)})`).join(", ")}{low.length > 4 ? "…" : ""}</span>
          <span className="font-semibold text-warn whitespace-nowrap">Lihat stok</span>
        </Link>
      )}
      <Legend />
      <Rail title="Rel antre" hint="Belum mulai dimasak, terlama paling kiri" count={counts.antre} icon={LogIn} tone="linear-gradient(135deg,#ffd977,#e0951f)" empty={<Empty title="Antrean kosong" desc="Pesanan baru akan muncul di sini dan kamu mendapat notifikasi." />}>
        {queue.map((t) => <Ticket key={t.order.id} o={t.order} bill={t.bill} items={t.items} stage="antre" />)}
      </Rail>
      <Rail title="Di atas kompor" hint={lateCount ? `${lateCount} pesanan terlambat` : "Sedang dimasak"} count={counts.masak} icon={Flame} tone={lateCount ? "linear-gradient(135deg,#f49aa8,#e0566e)" : "linear-gradient(135deg,#5fcf4e,#17a463)"} empty={<Empty title={mine ? "Kamu belum memasak apa pun" : "Belum ada yang dimasak"} desc="Tekan “Masak” pada tiket antre. Bahan otomatis terpotong dari stok sesuai resep." />}>
        {cooking.map((t) => <Ticket key={t.order.id} o={t.order} bill={t.bill} items={t.items} stage="masak" />)}
      </Rail>
      {/* konter saji: piring di bawah lampu penghangat */}
      <section aria-label="Konter saji" className="rounded-[24px] bg-[linear-gradient(180deg,#fff6d8,#fffdf5)] p-4 ring-1 ring-[#f2d98a] dark:bg-[linear-gradient(180deg,#2d2814,#1b2119)] dark:ring-[#4a4220] sm:p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-xl bg-[linear-gradient(135deg,#8fd3f4,#3d7fd6)] text-white"><CheckCircle2 size={18} /></span>
          <h2 className="font-display text-[1.35rem]">Konter saji</h2>
          <span className="rounded-md bg-white/70 px-2 py-0.5 font-mono text-[0.85rem] font-bold dark:bg-white/10">{counts.siap}</span>
          <span className="hidden text-[0.8rem] text-ink-3 sm:inline">Pelayan sudah dikabari untuk mengantar</span>
        </div>
        {ready.length ? (
          <ul className="flex flex-wrap gap-4">{ready.map(({ order, bill, item }) => { const mm = menuOf(item.menuId); return (
            <li key={item.id} className="grid w-[118px] justify-items-center text-center">
              <span aria-hidden className="mb-1 h-2 w-16 rounded-full bg-[radial-gradient(closest-side,rgba(255,170,60,.65),transparent)]" />
              <span className="relative grid size-[84px] place-items-center rounded-full bg-[#ffffff] shadow-[0_8px_14px_-8px_rgba(0,0,0,.4)] ring-4 ring-[#f3ead3] dark:bg-[#e9e4d6]">
                {mm ? <FoodArt art={mm.art} photo={mm.photo} size={70} /> : <UtensilsCrossed size={26} />}
                <span className="absolute -top-1 -right-1 grid size-7 place-items-center rounded-full bg-[#0b8580] text-[0.75rem] font-extrabold text-[#ffffff] num">{item.qty}×</span>
              </span>
              <p className="mt-1.5 line-clamp-2 text-[0.8rem] font-bold leading-tight">{item.name}</p>
              <p className="text-[0.72rem] text-ink-3"><span className="font-mono font-bold text-ink-2">{order.no}</span> · {billPlace(ws, bill)}</p>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[0.72rem] font-bold text-[#0b8580]"><Timer size={11} />{minutesSince(item.at.ready || now, now)}′ menunggu</span>
            </li>); })}
          </ul>
        ) : <p className="py-4 text-center text-[0.9rem] text-ink-3">Konter saji kosong. Masakan yang ditandai siap akan menunggu pelayan di sini.</p>}
      </section>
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
