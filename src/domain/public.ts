import type { LoyaltyConfig, MenuItem, Promo, Reward, WorkspaceState } from "./types.js";
import { availabilityAll } from "./logic.js";

/** Data yang boleh dilihat publik: tanpa resep, stok, keuangan, atau data staf. */
export type PublicMenu = MenuItem & { portions: number };
/** Kondisi ruang makan langsung untuk widget restoran virtual 3D: hanya meja, jumlah tamu, dan status makan (tanpa nama/harga). */
export interface PublicLive { tables: WorkspaceState["tables"]; bills: WorkspaceState["bills"]; orders: WorkspaceState["orders"]; bookings?: NonNullable<WorkspaceState["bookings"]>; at: number }
/** Ringkasan program member yang boleh dilihat publik: aturan, tingkat, hadiah, dan promo aktif (tanpa data member). */
export interface PublicLoyalty { config: LoyaltyConfig; rewards: Reward[]; promos: Promo[] }
export interface PublicView { id: string; settings: WorkspaceState["settings"]; site: WorkspaceState["site"]; menu: PublicMenu[]; floors: WorkspaceState["floors"]; live?: PublicLive; loyalty?: PublicLoyalty }

export function publicLive(s: WorkspaceState, now = Date.now()): PublicLive {
  const bills = s.bills
    .filter((b) => b.type === "dinein" && b.tableId && b.status !== "void" && (!b.leftAt || now - b.leftAt < 45000))
    .map((b) => ({ id: b.id, no: "", type: b.type, tableId: b.tableId, guestName: "", guests: b.guests, status: b.status, openedAt: b.openedAt, openedBy: "", leftAt: b.leftAt }));
  const ids = new Set(bills.map((b) => b.id));
  const orders = s.orders.filter((o) => ids.has(o.billId) && o.status !== "rejected").map((o) => ({
    id: o.id, no: "", billId: o.billId, source: o.source, createdBy: "", status: o.status, createdAt: o.createdAt, note: "",
    items: o.items.map((i) => ({ id: i.id, menuId: i.menuId, name: i.name, price: 0, qty: i.qty, note: "", status: i.status, at: { queued: i.at.queued } })),
  }));
  // booking aktif: hanya meja, jam, dan jumlah tamu (tanpa nama/kontak) supaya meja yang dipesan tampil "Dipesan"
  const bookings = (s.bookings || []).filter((b) => b.status === "booked" && b.at > now - 2 * 3600e3).map((b) => ({
    id: b.id, no: "", customerId: "", name: "", phone: "", email: "", tableId: b.tableId, party: b.party, at: b.at, note: "", status: b.status, createdAt: 0, lines: [], pay: b.pay,
  }));
  return { tables: s.tables.map((t) => ({ ...t })), bills, orders, bookings, at: now };
}

export function publicView(s: WorkspaceState): PublicView {
  const avail = availabilityAll(s);
  return {
    id: s.id,
    settings: s.settings,
    site: s.site,
    menu: s.menu.filter((m) => m.active).map((m) => ({ ...m, recipe: [], steps: undefined, video: undefined, portions: Math.min(avail[m.id]?.portions ?? 0, 99) })),
    floors: s.floors,
    live: publicLive(s),
    loyalty: s.loyalty ? { config: s.loyalty.config, rewards: s.loyalty.rewards.filter((r) => r.active), promos: s.loyalty.promos.filter((p) => p.active !== false && (!p.end || p.end > Date.now())) } : undefined,
  };
}

/** State untuk perangkat tamu (belum masuk sebagai staf): logika pemesanan tetap jalan, tetapi data internal disembunyikan.
    - Keuangan, belanja, riwayat stok, dan draf website tidak dikirim.
    - Kontak staf dihapus; nama tetap ada (untuk kabar "dimasak oleh ...").
    - Nama tamu lain, kontak booking orang lain, dan data member lain disembunyikan. */
export function guestState(s: WorkspaceState, customerId?: string, billId?: string): WorkspaceState {
  const mine = (b: { id: string; customerId?: string }) => (!!customerId && b.customerId === customerId) || (!!billId && b.id === billId);
  const L = s.loyalty;
  return {
    ...s,
    redacted: true,
    staff: s.staff.map((x) => ({ id: x.id, name: x.name, role: x.role, active: x.active, since: 0, removed: x.removed })),
    finance: [],
    purchases: [],
    moves: [],
    siteDraft: undefined,
    bills: s.bills.map((b) => (mine(b) ? b : { ...b, guestName: "", customerId: undefined, payment: undefined, prepayments: undefined, perks: undefined, voidReason: undefined })),
    orders: s.orders.map((o) => (o.billId && s.bills.some((b) => b.id === o.billId && mine(b)) ? o : { ...o, note: "", createdBy: o.source === "guest" ? "guest" : "" })),
    bookings: (s.bookings || []).map((b) => (customerId && b.customerId === customerId ? b : { ...b, customerId: "", name: "", phone: "", email: "", note: "", lines: [], paid: undefined })),
    // kabar tamu hanya milik sendiri: lewat akun pelanggan, atau lewat tagihan miliknya
    notices: s.notices.filter((n) => n.to.includes("guest") && (n.customerId ? n.customerId === customerId : !!n.billId && s.bills.some((b) => b.id === n.billId && mine(b)))),
    loyalty: L ? { ...L, members: L.members.filter((m) => m.customerId === customerId), vouchers: L.vouchers.filter((v) => v.customerId === customerId) } : L,
  };
}
