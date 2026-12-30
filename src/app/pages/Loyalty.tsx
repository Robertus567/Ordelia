import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Plus, Search, Pencil, Trash2, Gift, TicketPercent, Users, Settings2, Sparkles, Coins, Ticket, Crown, ArrowUpRight, ArrowDownRight, CalendarDays, Clock } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import type { LoyaltyConfig, Member, Promo, Reward, TierId, WorkspaceState } from "../../domain/types";
import { canEdit } from "../../domain/roles";
import { DAY_SHORT, TIER_ORDER, loyaltyOf, nextTier, promoLive, promoValueText, promoWhen, tierName } from "../../domain/loyalty";
import { Button, Card, Empty, Field, Input, Modal, PageHead, Segmented, Select, Switch, Textarea, Badge } from "../../ui/kit";
import { cx, money, uid, dateShort, ago, DAY } from "../../lib/format";
import { toast } from "../../store/toast";
import { TierBadge, TIER_TONE } from "../parts/loyalty";

type Tab = "member" | "promo" | "hadiah" | "aturan";
const TIER_GRAD: Record<TierId, string> = {
  kenalan: "linear-gradient(135deg,#fff3c4,#ffe3a3)",
  langganan: "linear-gradient(135deg,#ffe1e8,#ffc7d4)",
  sahabat: "linear-gradient(135deg,#5fcf4e,#17a463 55%,#0b8580)",
};

export default function Loyalty() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const edit = canEdit(me.role, "loyalitas");
  const L = loyaltyOf(ws);
  const [params, setParams] = useSearchParams();
  const tab = (["member", "promo", "hadiah", "aturan"].includes(params.get("tab") || "") ? params.get("tab") : "member") as Tab;
  const setTab = (t: Tab) => { const n = new URLSearchParams(params); if (t === "member") n.delete("tab"); else n.set("tab", t); setParams(n, { replace: true }); };
  const [promo, setPromo] = useState<Promo | null>(null);
  const [reward, setReward] = useState<Reward | null>(null);
  const [member, setMember] = useState<string | null>(null);

  const now = Date.now();
  const stats = useMemo(() => {
    const since = now - 30 * DAY;
    const paid = ws.bills.filter((b) => b.status === "paid" && (b.payment?.paidAt || b.openedAt) >= since);
    const cut = paid.reduce((a, b) => a + (b.perks || []).reduce((x, p) => x + p.amount, 0), 0);
    const memberBills = paid.filter((b) => b.customerId && L.members.some((m) => m.customerId === b.customerId));
    const memberSales = memberBills.reduce((a, b) => a + (b.payment?.total || 0), 0);
    return {
      active: L.members.filter((m) => m.lastVisit && m.lastVisit >= since).length,
      points: L.members.reduce((a, m) => a + m.points, 0),
      vouchers: L.vouchers.filter((v) => v.status === "ready" || v.status === "held").length,
      cut, memberSales, memberBills: memberBills.length,
    };
  }, [ws.bills, L, now]);

  const newPromo = (): Promo => ({ id: uid("p"), name: "", note: "", kind: "percent", value: 10, cap: 25000, minSpend: 50000, days: [1, 2, 3, 4, 5], from: "14:00", to: "17:00", tiers: [], active: true });
  const newReward = (): Reward => ({ id: uid("rw"), name: "", cost: 20, amount: 20000, minSpend: 80000, active: true });

  return (
    <div>
      <PageHead eyebrow="Tamu" title="Pelanggan setia"
        desc="Tamu yang punya akun otomatis jadi member. Poin dihitung sendiri setiap tagihan lunas, lalu bisa ditukar voucher potongan."
        how={["Atur besar belanja untuk 1 poin dan syarat tiap tingkat di tab Aturan.", "Buat hadiah tukar poin dan promo berjadwal. Kasir melihatnya otomatis saat jamnya berlaku.", "Buka detail member untuk melihat riwayat poin atau memberi poin ganti rugi."]}
        actions={edit && tab === "promo" ? <Button icon={<Plus size={17} />} onClick={() => setPromo(newPromo())}>Promo baru</Button>
          : edit && tab === "hadiah" ? <Button icon={<Plus size={17} />} onClick={() => setReward(newReward())}>Hadiah baru</Button> : undefined} />

      {!L.config.enabled && (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-[18px] border border-[#f3d98f] bg-[#fff6dc] px-4 py-3 text-[0.9rem] text-[#7a5200] dark:border-[#5a4720] dark:bg-[#2e2716] dark:text-[#f3d98f]">
          <span className="min-w-0 flex-1">Program sedang dimatikan. Poin tidak bertambah dan voucher tidak bisa dipakai di kasir.</span>
          {edit && <Button size="sm" variant="secondary" onClick={() => setTab("aturan")}>Buka aturan</Button>}
        </div>
      )}

      {/* ringkasan 30 hari */}
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi icon={<Users size={17} />} tone={["#dcf5e3", "#137a4b"]} label="Member" value={L.members.length} sub={`${stats.active} datang 30 hari terakhir`} />
        <Kpi icon={<Coins size={17} />} tone={["#fff1c9", "#8f600c"]} label="Poin beredar" value={stats.points.toLocaleString("id-ID")} sub={`${stats.vouchers} voucher belum dipakai`} />
        <Kpi icon={<ArrowUpRight size={17} />} tone={["#e6e3ff", "#5546d6"]} label="Belanja member · 30 hari" value={money(stats.memberSales)} sub={`${stats.memberBills} tagihan lunas`} />
        <Kpi icon={<TicketPercent size={17} />} tone={["#fde3e8", "#e0566e"]} label="Potongan diberikan · 30 hari" value={money(stats.cut)} sub="Voucher + promo, tercatat di Buku kas" />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented label="Bagian pelanggan setia" value={tab} onChange={setTab} options={[
          { value: "member", label: "Member", count: L.members.length },
          { value: "promo", label: "Promo", count: L.promos.length },
          { value: "hadiah", label: "Hadiah poin", count: L.rewards.length },
          { value: "aturan", label: "Aturan" },
        ]} />
      </div>

      {tab === "member" && <Members ws={ws} onOpen={setMember} />}
      {tab === "promo" && <Promos ws={ws} edit={edit} onEdit={setPromo} onNew={() => setPromo(newPromo())} />}
      {tab === "hadiah" && <Rewards ws={ws} edit={edit} onEdit={setReward} onNew={() => setReward(newReward())} />}
      {tab === "aturan" && <Rules key={JSON.stringify(L.config)} config={L.config} edit={edit} />}

      {promo && <PromoEditor ws={ws} draft={promo} onClose={() => setPromo(null)} />}
      {reward && <RewardEditor ws={ws} draft={reward} onClose={() => setReward(null)} />}
      {member && <MemberDetail ws={ws} customerId={member} edit={edit} onClose={() => setMember(null)} />}
    </div>
  );
}

function Kpi({ icon, tone, label, value, sub }: { icon: React.ReactNode; tone: [string, string]; label: string; value: React.ReactNode; sub: string }) {
  return (
    <div className="card min-w-0 p-4">
      <div className="mb-2 flex items-center gap-2">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl" style={{ background: tone[0], color: tone[1] }}>{icon}</span>
        <p className="min-w-0 text-[0.8125rem] leading-snug font-semibold text-ink-2">{label}</p>
      </div>
      <p className="font-display text-[1.5rem] leading-tight break-words num">{value}</p>
      <p className="mt-0.5 text-[0.78rem] text-ink-3">{sub}</p>
    </div>
  );
}

/* ---------------- Member ---------------- */
function Members({ ws, onOpen }: { ws: WorkspaceState; onOpen: (id: string) => void }) {
  const L = loyaltyOf(ws);
  const [q, setQ] = useState("");
  const [tier, setTier] = useState<TierId | "all">("all");
  const [sort, setSort] = useState<"recent" | "points" | "spend">("recent");
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return L.members
      .filter((m) => tier === "all" || m.tier === tier)
      .filter((m) => !k || [m.name, m.email, m.phone].some((x) => (x || "").toLowerCase().includes(k)))
      .sort((a, b) => sort === "points" ? b.points - a.points : sort === "spend" ? b.spend - a.spend : (b.lastVisit || b.joinedAt) - (a.lastVisit || a.joinedAt));
  }, [L.members, q, tier, sort]);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
      <Card pad={false} className="overflow-hidden">
        <div className="grid gap-3 border-b border-line p-4">
          <div className="flex flex-wrap gap-2">
            <div className="min-w-[200px] flex-1"><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, atau nomor HP" prefix={<Search size={16} />} aria-label="Cari member" /></div>
            <Select value={sort} onChange={(e) => setSort(e.target.value as any)} aria-label="Urutkan member" className="w-auto min-w-[170px]">
              <option value="recent">Terakhir datang</option>
              <option value="points">Poin terbanyak</option>
              <option value="spend">Belanja terbesar</option>
            </Select>
          </div>
          <div role="radiogroup" aria-label="Saring tingkat" className="flex flex-wrap gap-1.5">
            {[{ v: "all" as const, l: "Semua", n: L.members.length }, ...TIER_ORDER.map((t) => ({ v: t, l: tierName(L.config, t), n: L.members.filter((m) => m.tier === t).length }))].map((o) => (
              <button key={o.v} type="button" role="radio" aria-checked={tier === o.v} onClick={() => setTier(o.v)}
                className={cx("inline-flex h-9 items-center gap-2 rounded-full border pr-1.5 pl-3.5 text-[0.8125rem] font-semibold whitespace-nowrap transition-colors", tier === o.v ? "border-forest bg-forest text-white" : "border-line-2 bg-card text-ink-2 hover:border-ink-3 hover:text-ink")}>
                {o.l}<span className={cx("grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[0.72rem] num", tier === o.v ? "bg-white/20" : "bg-paper-2 text-ink-3")}>{o.n}</span>
              </button>
            ))}
          </div>
        </div>
        {!list.length ? (
          <div className="p-6"><Empty icon={<Users size={22} />} title={L.members.length ? "Tidak ada member yang cocok" : "Belum ada member"} desc={L.members.length ? "Ubah kata kunci atau saringan tingkat." : "Tamu otomatis jadi member saat membuat akun di website kedai atau halaman pesan di meja."} /></div>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((m) => {
              const nx = nextTier(L.config, m);
              return (
                <li key={m.customerId}>
                  <button type="button" onClick={() => onOpen(m.customerId)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-paper-2/60">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full font-bold text-[0.95rem]" style={{ background: TIER_GRAD[m.tier], color: m.tier === "sahabat" ? "#fff" : TIER_TONE[m.tier].ink }}>{m.name.charAt(0).toUpperCase()}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="truncate font-semibold">{m.name}</span><TierBadge ws={ws} tier={m.tier} /></span>
                      <span className="mt-0.5 block truncate text-[0.8125rem] text-ink-3">{m.visits}× datang · {m.lastVisit ? `terakhir ${ago(m.lastVisit)}` : "belum pernah bayar"}{nx ? ` · ${money(nx.left)} lagi ke ${nx.tier.name}` : ""}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-display text-[1.2rem] leading-none num">{m.points}</span>
                      <span className="text-[0.72rem] text-ink-3">poin</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <aside className="grid content-start gap-3">
        <p className="px-1 text-[0.8125rem] font-semibold text-ink-3">Sebaran tingkat</p>
        {TIER_ORDER.map((t) => {
          const c = L.config.tiers.find((x) => x.id === t)!;
          const n = L.members.filter((m) => m.tier === t).length;
          const dark = t === "sahabat";
          return (
            <div key={t} className="rounded-[20px] p-4" style={{ background: TIER_GRAD[t], color: dark ? "#fff" : TIER_TONE[t].ink }}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-[1.2rem] leading-tight">{c.name}</p>
                  <p className={cx("text-[0.78rem]", dark ? "text-white/85" : "opacity-80")}>{c.minSpend ? `Belanja mulai ${money(c.minSpend)}` : "Langsung saat mendaftar"}</p>
                </div>
                <span className="shrink-0 text-right"><span className="block font-display text-[1.6rem] leading-none num">{n}</span><span className="text-[0.72rem] opacity-80">member</span></span>
              </div>
              <div className={cx("mt-3 h-1.5 overflow-hidden rounded-full", dark ? "bg-white/25" : "bg-white/60")}>
                <div className={cx("h-full rounded-full", dark ? "bg-white" : "bg-current")} style={{ width: `${L.members.length ? Math.max(4, (n / L.members.length) * 100) : 0}%` }} />
              </div>
            </div>
          );
        })}
      </aside>
    </div>
  );
}

function MemberDetail({ ws, customerId, edit, onClose }: { ws: WorkspaceState; customerId: string; edit: boolean; onClose: () => void }) {
  const L = loyaltyOf(ws);
  const m = L.members.find((x) => x.customerId === customerId);
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  if (!m) return null;
  const nx = nextTier(L.config, m);
  const vouchers = L.vouchers.filter((v) => v.customerId === m.customerId);
  const VSTAT: Record<string, [string, "good" | "warn" | "neutral" | "bad" | "info"]> = { ready: ["Siap dipakai", "good"], held: ["Sedang dipakai", "info"], used: ["Terpakai", "neutral"], expired: ["Kedaluwarsa", "warn"], cancelled: ["Dibatalkan", "bad"] };
  const adjust = (sign: 1 | -1) => {
    const n = Math.round(Number(delta));
    if (!n || n < 0) { setErr("Isi jumlah poin, misal 10."); return; }
    const r = act({ type: "loyalty/adjust", customerId: m.customerId, delta: sign * n, note } as any);
    if (r.ok) { toast({ tone: "good", title: sign > 0 ? `+${n} poin untuk ${m.name}` : `${n} poin dikurangi`, body: `Saldo sekarang ${loyaltyOf(useWs.getState().ws!).members.find((x) => x.customerId === m.customerId)?.points ?? ""} poin.` }); setDelta(""); setNote(""); setErr(null); }
    else setErr(r.error || "Gagal mengubah poin.");
  };
  return (
    <Modal open onClose={onClose} title={m.name} desc={[m.phone, m.email].filter(Boolean).join(" · ")} size="lg">
      <div className="grid gap-4">
        <div className="rounded-[22px] p-5" style={{ background: TIER_GRAD[m.tier], color: m.tier === "sahabat" ? "#fff" : TIER_TONE[m.tier].ink }}>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold opacity-85"><Crown size={15} />{tierName(L.config, m.tier)}</p>
              <p className="mt-1 font-display text-[2.4rem] leading-none num">{m.points}<span className="ml-1.5 font-sans text-[0.95rem] font-semibold opacity-80">poin</span></p>
            </div>
            <dl className="grid grid-cols-3 gap-4 text-[0.78rem]">
              <div><dt className="opacity-75">Kunjungan</dt><dd className="font-bold num text-[1rem]">{m.visits}×</dd></div>
              <div><dt className="opacity-75">Total belanja</dt><dd className="font-bold num text-[1rem] whitespace-nowrap">{money(m.spend)}</dd></div>
              <div><dt className="opacity-75">Member sejak</dt><dd className="font-bold text-[1rem] whitespace-nowrap">{dateShort(m.joinedAt)}</dd></div>
            </dl>
          </div>
          {nx ? (
            <div className="mt-4">
              <div className={cx("h-2 overflow-hidden rounded-full", m.tier === "sahabat" ? "bg-white/25" : "bg-white/60")}><div className="h-full rounded-full bg-current" style={{ width: `${Math.max(3, nx.progress * 100)}%` }} /></div>
              <p className="mt-1.5 text-[0.8125rem] opacity-85">Belanja {money(nx.left)} lagi untuk naik ke {nx.tier.name}.</p>
            </div>
          ) : <p className="mt-4 text-[0.8125rem] opacity-90">Sudah di tingkat tertinggi.</p>}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <section>
            <h3 className="mb-2 text-[0.875rem] font-bold text-ink-2">Voucher</h3>
            {vouchers.length ? (
              <ul className="grid gap-1.5">
                {vouchers.slice(0, 8).map((v) => (
                  <li key={v.id} className="flex items-center gap-2.5 rounded-[14px] border border-dashed border-line-2 px-3 py-2">
                    <Ticket size={16} className="shrink-0 text-[#e0566e]" />
                    <span className="min-w-0 flex-1"><span className="block truncate text-[0.84rem] font-semibold">{v.name}</span><span className="block text-[0.72rem] text-ink-3"><span className="font-mono">{v.code}</span> · s.d. {dateShort(v.expiresAt)}</span></span>
                    <Badge tone={VSTAT[v.status][1]}>{VSTAT[v.status][0]}</Badge>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-[14px] bg-paper-2 px-3 py-3 text-[0.8125rem] text-ink-3">Belum pernah menukar poin.</p>}

            {edit && (
              <div className="mt-4 rounded-[18px] bg-paper-2 p-3.5">
                <h3 className="mb-2.5 text-[0.875rem] font-bold text-ink-2">Ubah poin manual</h3>
                <div className="grid gap-2.5">
                  <Field label="Jumlah poin"><Input inputMode="numeric" value={delta} onChange={(e) => setDelta(e.target.value.replace(/\D/g, "").slice(0, 5))} placeholder="10" /></Field>
                  <Field label="Alasan" hint="Terlihat oleh tamu di riwayat poinnya."><Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ganti rugi pesanan terlambat" maxLength={80} /></Field>
                  {err && <p role="alert" className="text-[0.8125rem] font-medium text-bad">{err}</p>}
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" icon={<ArrowUpRight size={15} />} onClick={() => adjust(1)}>Tambah</Button>
                    <Button size="sm" variant="secondary" icon={<ArrowDownRight size={15} />} onClick={() => adjust(-1)}>Kurangi</Button>
                  </div>
                </div>
              </div>
            )}
          </section>
          <section>
            <h3 className="mb-2 text-[0.875rem] font-bold text-ink-2">Riwayat poin</h3>
            {m.history.length ? (
              <ol className="grid max-h-[340px] gap-0.5 overflow-y-auto pr-1 scroll-thin">
                {m.history.map((h, i) => (
                  <li key={i} className="flex items-center gap-3 rounded-[12px] px-2 py-2 odd:bg-paper-2/60">
                    <span className={cx("grid h-7 min-w-[52px] shrink-0 place-items-center rounded-full px-2 text-[0.78rem] font-bold num", h.delta >= 0 ? "bg-[#dcf5e3] text-[#137a4b]" : "bg-[#fde3e8] text-[#e0566e]")}>{h.delta > 0 ? "+" : ""}{h.delta}</span>
                    <span className="min-w-0 flex-1 text-[0.84rem] leading-snug">{h.note}</span>
                    <span className="shrink-0 text-[0.72rem] text-ink-3">{dateShort(h.at)}</span>
                  </li>
                ))}
              </ol>
            ) : <p className="rounded-[14px] bg-paper-2 px-3 py-3 text-[0.8125rem] text-ink-3">Belum ada pergerakan poin.</p>}
          </section>
        </div>
      </div>
    </Modal>
  );
}

/* ---------------- Promo ---------------- */
function Promos({ ws, edit, onEdit, onNew }: { ws: WorkspaceState; edit: boolean; onEdit: (p: Promo) => void; onNew: () => void }) {
  const L = loyaltyOf(ws);
  const now = Date.now();
  const used = (id: string) => ws.bills.filter((b) => b.status === "paid" && b.perks?.some((p) => p.kind === "promo" && p.id === id));
  if (!L.promos.length) return <Card><Empty icon={<TicketPercent size={22} />} title="Belum ada promo" desc="Promo berjadwal muncul otomatis di kasir dan di website saat jamnya tiba." action={edit && <Button icon={<Plus size={16} />} onClick={onNew}>Buat promo</Button>} /></Card>;
  const PALS = [["#fde3e8", "#e0566e"], ["#fff1c9", "#8f600c"], ["#e6e3ff", "#5546d6"], ["#dcf5e3", "#137a4b"]];
  return (
    <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {L.promos.map((p, i) => {
        const live = promoLive(p, now);
        const ended = !!p.end && p.end < now;
        const u = used(p.id);
        const [bg, ink] = PALS[i % PALS.length];
        return (
          <article key={p.id} className={cx("card flex flex-col overflow-hidden", !p.active && "opacity-70")}>
            <div className="flex items-start gap-3 p-4" style={{ background: bg }}>
              <span className="grid h-12 min-w-12 shrink-0 place-items-center rounded-2xl bg-white/80 px-2 font-display text-[1.05rem] num" style={{ color: ink }}>{p.kind === "percent" ? `${p.value}%` : `${Math.round(p.value / 1000)}rb`}</span>
              <div className="min-w-0 flex-1" style={{ color: ink }}>
                <h3 className="font-display text-[1.15rem] leading-tight break-words">{p.name}</h3>
                <p className="mt-0.5 text-[0.8125rem] opacity-85">{promoValueText(p)}</p>
              </div>
              <Badge tone={!p.active ? "neutral" : ended ? "warn" : live ? "good" : "info"} dot>{!p.active ? "Nonaktif" : ended ? "Selesai" : live ? "Berjalan" : "Terjadwal"}</Badge>
            </div>
            <div className="grid flex-1 gap-2 p-4 text-[0.84rem] text-ink-2">
              <p className="flex items-start gap-2"><Clock size={15} className="mt-0.5 shrink-0 text-ink-3" />{promoWhen(p)}</p>
              {(p.start || p.end) && <p className="flex items-start gap-2"><CalendarDays size={15} className="mt-0.5 shrink-0 text-ink-3" />{p.start ? dateShort(p.start) : "Sekarang"} – {p.end ? dateShort(p.end) : "seterusnya"}</p>}
              <p className="flex items-start gap-2"><Sparkles size={15} className="mt-0.5 shrink-0 text-ink-3" />{p.minSpend ? `Belanja min. ${money(p.minSpend)}` : "Tanpa minimal belanja"}{p.tiers.length ? ` · khusus ${p.tiers.map((t) => tierName(L.config, t)).join(", ")}` : " · semua tamu"}</p>
              {p.note && <p className="rounded-xl bg-paper-2 px-3 py-2 text-[0.8125rem] text-ink-3">{p.note}</p>}
            </div>
            <div className="flex items-center gap-2 border-t border-line px-4 py-2.5">
              <p className="min-w-0 flex-1 text-[0.78rem] text-ink-3">Dipakai {u.length}× · potongan {money(u.reduce((a, b) => a + (b.perks || []).filter((x) => x.id === p.id).reduce((s, x) => s + x.amount, 0), 0))}</p>
              {edit && <>
                <button type="button" aria-label={`Ubah ${p.name}`} onClick={() => onEdit({ ...p })} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-paper-2"><Pencil size={16} /></button>
                <button type="button" aria-label={`Hapus ${p.name}`} onClick={() => { if (confirm(`Hapus promo “${p.name}”?`)) { const r = act({ type: "loyalty/promo-delete", promoId: p.id } as any); if (r.ok) toast({ tone: "info", title: "Promo dihapus" }); } }} className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-bad-soft hover:text-bad"><Trash2 size={16} /></button>
              </>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

const toDate = (ms?: number) => (ms ? new Date(ms + 7 * 3600e3).toISOString().slice(0, 10) : "");
const fromDate = (s: string, endOfDay = false) => (s ? Date.parse(s + (endOfDay ? "T23:59:00+07:00" : "T00:00:00+07:00")) : undefined);

function PromoEditor({ ws, draft, onClose }: { ws: WorkspaceState; draft: Promo; onClose: () => void }) {
  const L = loyaltyOf(ws);
  const [p, setP] = useState<Promo>(draft);
  const [err, setErr] = useState<string | null>(null);
  const isNew = !L.promos.some((x) => x.id === draft.id);
  const set = <K extends keyof Promo>(k: K, v: Promo[K]) => setP((x) => ({ ...x, [k]: v }));
  const numIn = (v: string) => Number(v.replace(/\D/g, "").slice(0, 9)) || 0;
  const save = () => {
    const r = act({ type: "loyalty/promo", promo: p } as any);
    if (r.ok) { toast({ tone: "good", title: isNew ? "Promo dibuat" : "Promo disimpan", body: "Kasir dan tamu melihatnya otomatis saat jamnya berlaku." }); onClose(); }
    else setErr(r.error || "Gagal menyimpan.");
  };
  return (
    <Modal open onClose={onClose} title={isNew ? "Promo baru" : "Ubah promo"} desc="Potongan otomatis ditawarkan di kasir pada hari dan jam yang dipilih." size="lg"
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save}>{isNew ? "Buat promo" : "Simpan"}</Button></>}>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nama promo" required className="md:col-span-2"><Input value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Jeda Sore" maxLength={40} /></Field>
        <Field label="Jenis potongan">
          <Segmented label="Jenis potongan" value={p.kind} onChange={(v) => set("kind", v)} options={[{ value: "percent", label: "Persen" }, { value: "amount", label: "Rupiah" }]} />
        </Field>
        <Field label={p.kind === "percent" ? "Besar potongan (%)" : "Besar potongan (Rp)"}>
          <Input inputMode="numeric" value={p.value || ""} onChange={(e) => set("value", numIn(e.target.value))} suffix={p.kind === "percent" ? "%" : undefined} prefix={p.kind === "amount" ? "Rp" : undefined} />
        </Field>
        {p.kind === "percent" && <Field label="Potongan paling besar" hint="Kosongkan bila tanpa batas."><Input inputMode="numeric" prefix="Rp" value={p.cap || ""} onChange={(e) => set("cap", numIn(e.target.value))} /></Field>}
        <Field label="Belanja minimal" hint="Kosongkan bila tanpa minimal."><Input inputMode="numeric" prefix="Rp" value={p.minSpend || ""} onChange={(e) => set("minSpend", numIn(e.target.value))} /></Field>
        <Field label="Hari berlaku" className="md:col-span-2" hint="Tidak memilih satu pun berarti setiap hari.">
          <div className="flex flex-wrap gap-1.5">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const on = p.days.includes(d);
              return <button key={d} type="button" aria-pressed={on} onClick={() => set("days", on ? p.days.filter((x) => x !== d) : [...p.days, d])} className={cx("h-10 min-w-[52px] rounded-full border px-3 text-[0.875rem] font-semibold transition-colors", on ? "border-forest bg-forest text-white" : "border-line-2 bg-card text-ink-2 hover:border-ink-3")}>{DAY_SHORT[d]}</button>;
            })}
          </div>
        </Field>
        <Field label="Jam mulai"><Input type="time" value={p.from} onChange={(e) => set("from", e.target.value)} /></Field>
        <Field label="Jam selesai"><Input type="time" value={p.to} onChange={(e) => set("to", e.target.value)} /></Field>
        <Field label="Tanggal mulai" hint="Opsional."><Input type="date" value={toDate(p.start)} onChange={(e) => set("start", fromDate(e.target.value))} /></Field>
        <Field label="Tanggal selesai" hint="Opsional."><Input type="date" value={toDate(p.end)} onChange={(e) => set("end", fromDate(e.target.value, true))} /></Field>
        <Field label="Khusus tingkat" className="md:col-span-2" hint="Tidak memilih satu pun berarti untuk semua tamu, member atau bukan.">
          <div className="flex flex-wrap gap-1.5">
            {TIER_ORDER.map((t) => {
              const on = p.tiers.includes(t);
              return <button key={t} type="button" aria-pressed={on} onClick={() => set("tiers", on ? p.tiers.filter((x) => x !== t) : [...p.tiers, t])} className={cx("h-10 rounded-full border px-4 text-[0.875rem] font-semibold transition-colors", on ? "border-forest bg-forest text-white" : "border-line-2 bg-card text-ink-2 hover:border-ink-3")}>{tierName(L.config, t)}</button>;
            })}
          </div>
        </Field>
        <Field label="Catatan untuk tamu" className="md:col-span-2"><Textarea rows={2} value={p.note} onChange={(e) => set("note", e.target.value)} maxLength={140} placeholder="Teh atau kopi sore lebih hemat." /></Field>
        <div className="md:col-span-2"><Switch checked={p.active} onChange={(v) => set("active", v)} label="Promo aktif" desc="Matikan sementara tanpa menghapus." /></div>
        {err && <p role="alert" className="text-[0.875rem] font-medium text-bad md:col-span-2">{err}</p>}
      </div>
    </Modal>
  );
}

/* ---------------- Hadiah ---------------- */
function Rewards({ ws, edit, onEdit, onNew }: { ws: WorkspaceState; edit: boolean; onEdit: (r: Reward) => void; onNew: () => void }) {
  const L = loyaltyOf(ws);
  if (!L.rewards.length) return <Card><Empty icon={<Gift size={22} />} title="Belum ada hadiah" desc="Hadiah adalah voucher potongan yang bisa ditukar member dengan poinnya." action={edit && <Button icon={<Plus size={16} />} onClick={onNew}>Buat hadiah</Button>} /></Card>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {L.rewards.map((r) => {
        const made = L.vouchers.filter((v) => v.rewardId === r.id);
        return (
          <article key={r.id} className={cx("card relative flex flex-col overflow-hidden", !r.active && "opacity-70")}>
            <div className="relative flex items-center gap-4 bg-[linear-gradient(120deg,#fff3c4,#ffe1e8)] p-4 dark:bg-[linear-gradient(120deg,#3a3016,#3d2229)]">
              <span className="grid size-16 shrink-0 place-items-center rounded-full bg-white text-center shadow-[0_6px_16px_-10px_rgba(0,0,0,.4)] dark:bg-card">
                <span><span className="block font-display text-[1.35rem] leading-none text-[#8f600c] num dark:text-[#f3d98f]">{r.cost}</span><span className="text-[0.66rem] font-bold text-ink-3">poin</span></span>
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-[1.15rem] leading-tight break-words">{r.name}</h3>
                <p className="mt-0.5 text-[0.8125rem] text-ink-2">Potongan {money(r.amount)}</p>
              </div>
            </div>
            <div aria-hidden className="relative h-0 border-t-2 border-dashed border-line-2"><span className="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-paper" /><span className="absolute -top-2.5 -right-2.5 size-5 rounded-full bg-paper" /></div>
            <div className="grid flex-1 gap-1 p-4 text-[0.84rem] text-ink-2">
              <p>{r.minSpend ? `Berlaku untuk belanja min. ${money(r.minSpend)}` : "Tanpa minimal belanja"}</p>
              <p className="text-ink-3">Ditukar {made.length}× · {made.filter((v) => v.status === "used").length} sudah dipakai</p>
            </div>
            <div className="flex items-center gap-2 border-t border-line px-4 py-2.5">
              <span className="min-w-0 flex-1"><Badge tone={r.active ? "good" : "neutral"} dot>{r.active ? "Bisa ditukar" : "Disembunyikan"}</Badge></span>
              {edit && <>
                <button type="button" aria-label={`Ubah ${r.name}`} onClick={() => onEdit({ ...r })} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-paper-2"><Pencil size={16} /></button>
                <button type="button" aria-label={`Hapus ${r.name}`} onClick={() => { if (confirm(`Hapus hadiah “${r.name}”? Voucher yang sudah ditukar tetap berlaku.`)) { const x = act({ type: "loyalty/reward-delete", rewardId: r.id } as any); if (x.ok) toast({ tone: "info", title: "Hadiah dihapus" }); } }} className="grid size-9 place-items-center rounded-full text-ink-3 hover:bg-bad-soft hover:text-bad"><Trash2 size={16} /></button>
              </>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function RewardEditor({ ws, draft, onClose }: { ws: WorkspaceState; draft: Reward; onClose: () => void }) {
  const L = loyaltyOf(ws);
  const [r, setR] = useState<Reward>(draft);
  const [err, setErr] = useState<string | null>(null);
  const isNew = !L.rewards.some((x) => x.id === draft.id);
  const numIn = (v: string) => Number(v.replace(/\D/g, "").slice(0, 9)) || 0;
  const save = () => {
    const x = act({ type: "loyalty/reward", reward: r } as any);
    if (x.ok) { toast({ tone: "good", title: isNew ? "Hadiah dibuat" : "Hadiah disimpan" }); onClose(); }
    else setErr(x.error || "Gagal menyimpan.");
  };
  const worth = r.cost ? Math.round(r.amount / r.cost) : 0;
  return (
    <Modal open onClose={onClose} title={isNew ? "Hadiah baru" : "Ubah hadiah"} desc="Member menukar poin jadi voucher potongan dengan kode unik."
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save}>{isNew ? "Buat hadiah" : "Simpan"}</Button></>}>
      <div className="grid gap-4">
        <Field label="Nama hadiah" required><Input value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} placeholder="Potongan Rp 20.000" maxLength={40} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Harga dalam poin"><Input inputMode="numeric" value={r.cost || ""} onChange={(e) => setR({ ...r, cost: numIn(e.target.value) })} suffix="poin" /></Field>
          <Field label="Besar potongan"><Input inputMode="numeric" prefix="Rp" value={r.amount || ""} onChange={(e) => setR({ ...r, amount: numIn(e.target.value) })} /></Field>
        </div>
        <Field label="Belanja minimal" hint="Harus lebih besar dari potongannya. Kosongkan bila tanpa minimal."><Input inputMode="numeric" prefix="Rp" value={r.minSpend || ""} onChange={(e) => setR({ ...r, minSpend: numIn(e.target.value) })} /></Field>
        {!!worth && <p className="rounded-[14px] bg-paper-2 px-3.5 py-2.5 text-[0.84rem] text-ink-2">1 poin bernilai sekitar <b>{money(worth)}</b>. Dengan aturan sekarang, tamu perlu belanja sekitar <b>{money(r.cost * L.config.earnPer)}</b> untuk mendapatkannya ({(worth / L.config.earnPer * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}% kembali ke tamu).</p>}
        <Switch checked={r.active} onChange={(v) => setR({ ...r, active: v })} label="Bisa ditukar" desc="Sembunyikan sementara tanpa menghapus." />
        {err && <p role="alert" className="text-[0.875rem] font-medium text-bad">{err}</p>}
      </div>
    </Modal>
  );
}

/* ---------------- Aturan ---------------- */
function Rules({ config, edit }: { config: LoyaltyConfig; edit: boolean }) {
  const [c, setC] = useState<LoyaltyConfig>(config);
  const [err, setErr] = useState<string | null>(null);
  const dirty = JSON.stringify(c) !== JSON.stringify(config);
  const numIn = (v: string) => Number(v.replace(/\D/g, "").slice(0, 9)) || 0;
  const setTier = (i: number, k: "name" | "minSpend" | "bonusPct" | "perk", v: any) => setC((x) => ({ ...x, tiers: x.tiers.map((t, j) => (j === i ? { ...t, [k]: v } : t)) }));
  const save = () => {
    const r = act({ type: "loyalty/config", config: c } as any);
    if (r.ok) { toast({ tone: "good", title: "Aturan disimpan", body: "Tingkat semua member dihitung ulang." }); setErr(null); }
    else setErr(r.error || "Gagal menyimpan.");
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <Card>
        <div className="grid gap-5">
          <Switch disabled={!edit} checked={c.enabled} onChange={(v) => setC({ ...c, enabled: v })} label="Program pelanggan setia aktif" desc="Bila dimatikan, poin berhenti bertambah dan voucher tidak bisa dipakai." />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Belanja untuk 1 poin" hint="Dihitung dari belanja bersih setelah potongan."><Input disabled={!edit} inputMode="numeric" prefix="Rp" value={c.earnPer || ""} onChange={(e) => setC({ ...c, earnPer: numIn(e.target.value) })} /></Field>
            <Field label="Masa berlaku voucher"><Input disabled={!edit} inputMode="numeric" suffix="hari" value={c.voucherDays || ""} onChange={(e) => setC({ ...c, voucherDays: numIn(e.target.value) })} /></Field>
          </div>
          <div>
            <p className="mb-2.5 text-[0.9375rem] font-semibold">Tingkat member</p>
            <div className="grid gap-3">
              {c.tiers.map((t, i) => (
                <div key={t.id} className="grid gap-3 rounded-[20px] p-4 sm:grid-cols-[1fr_1fr_120px]" style={{ background: i === 2 ? "linear-gradient(120deg,#dcf5e3,#d4f1ec)" : i === 1 ? "linear-gradient(120deg,#ffe8ee,#fff0f3)" : "linear-gradient(120deg,#fff6d6,#fffaea)" }}>
                  <Field label={`Tingkat ${i + 1}`}><Input disabled={!edit} value={t.name} onChange={(e) => setTier(i, "name", e.target.value)} maxLength={20} /></Field>
                  <Field label="Total belanja mulai">{i === 0 ? <Input disabled value="Rp 0 (saat daftar)" /> : <Input disabled={!edit} inputMode="numeric" prefix="Rp" value={t.minSpend || ""} onChange={(e) => setTier(i, "minSpend", numIn(e.target.value))} />}</Field>
                  <Field label="Bonus poin"><Input disabled={!edit} inputMode="numeric" suffix="%" value={t.bonusPct || ""} placeholder="0" onChange={(e) => setTier(i, "bonusPct", Math.min(100, numIn(e.target.value)))} /></Field>
                  <Field label="Keuntungan yang ditulis ke tamu" className="sm:col-span-3"><Input disabled={!edit} value={t.perk} onChange={(e) => setTier(i, "perk", e.target.value)} maxLength={120} /></Field>
                </div>
              ))}
            </div>
          </div>
          {err && <p role="alert" className="text-[0.875rem] font-medium text-bad">{err}</p>}
          {edit && <div className="flex flex-wrap justify-end gap-2">
            {dirty && <Button variant="ghost" onClick={() => { setC(config); setErr(null); }}>Batalkan perubahan</Button>}
            <Button icon={<Settings2 size={16} />} disabled={!dirty} onClick={save}>Simpan aturan</Button>
          </div>}
        </div>
      </Card>
      <aside className="card grid content-start gap-3 p-5">
        <p className="font-display text-[1.15rem]">Contoh perhitungan</p>
        {[150000, 400000].map((spend) => (
          <div key={spend} className="rounded-[16px] bg-paper-2 p-3.5 text-[0.84rem]">
            <p className="font-semibold">Belanja {money(spend)}</p>
            <ul className="mt-1.5 grid gap-1 text-ink-2">
              {c.tiers.map((t) => {
                const base = c.earnPer ? Math.floor(spend / c.earnPer) : 0;
                return <li key={t.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{t.name || "—"}</span><b className="shrink-0 num">{base + Math.floor((base * (t.bonusPct || 0)) / 100)} poin</b></li>;
              })}
            </ul>
          </div>
        ))}
        <p className="text-[0.78rem] text-ink-3">Mengubah syarat tingkat akan menghitung ulang tingkat semua member dari total belanjanya.</p>
      </aside>
    </div>
  );
}

export type { Member };
