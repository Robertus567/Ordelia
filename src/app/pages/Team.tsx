import { useMemo, useState } from "react";
import { Plus, Pencil, KeyRound, Trash2, Search, Mail, Phone, ShieldCheck, Eye, Lock, Wand2, Check, Crown, UserCog, Wallet, ChefHat, HandPlatter, UsersRound } from "lucide-react";
import { useWs, act, useMe } from "../../store/ws";
import type { Role, Staff } from "../../domain/types";
import { ROLE_LABEL, ROLE_DUTY, ACCESS, canEdit, type Area } from "../../domain/roles";
import { NAV } from "../nav";
import { Badge, Button, Card, Field, Input, Modal, PageHead, Select, Switch, Empty } from "../../ui/kit";
import { cx, dateShort, uid } from "../../lib/format";
import { teamOf } from "../../domain/logic";
import { Avatar } from "../Shell";
import { toast } from "../../store/toast";

const ROLES: Role[] = ["owner", "deputy", "cashier", "chef", "waiter"];
/** Warna & ikon per peran: [terang, pekat, latar lembut]. Dipakai di penyaring, kartu anggota, dan panel akses. */
export const ROLE_COL: Record<Role, [string, string, string]> = {
  owner: ["#ffd977", "#c98a12", "#fff3cf"],
  deputy: ["#5fcf4e", "#17a463", "#dcf5e3"],
  cashier: ["#7cc2f0", "#2f78c8", "#e1eefb"],
  chef: ["#ffb36b", "#d86f1f", "#fff0dd"],
  waiter: ["#f49aa8", "#e0566e", "#fde3e8"],
};
const ROLE_ICON: Record<Role, typeof Crown> = { owner: Crown, deputy: UserCog, cashier: Wallet, chef: ChefHat, waiter: HandPlatter };
export function RoleBadge({ role }: { role: Role }) {
  const c = ROLE_COL[role]; const I = ROLE_ICON[role];
  return <span className="inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[0.75rem] font-bold whitespace-nowrap" style={{ background: c[2], color: c[1] }}><I size={12} />{ROLE_LABEL[role]}</span>;
}

/** Kata sandi acak yang mudah dibacakan: 4 huruf + 4 angka */
const genPassword = () => {
  const l = "abcdefghjkmnpqrstuvwxyz", d = "23456789";
  const pick = (s: string, n: number) => Array.from({ length: n }, () => s[Math.floor(Math.random() * s.length)]).join("");
  return pick(l, 4) + pick(d, 4);
};
const pwProblem = (p: string) => (p.length < 8 ? "Minimal 8 karakter." : !/[A-Za-z]/.test(p) || !/\d/.test(p) ? "Harus berisi huruf dan angka." : "");

export default function Team() {
  const ws = useWs((s) => s.ws)!;
  const me = useMe()!;
  const edit = canEdit(me.role, "tim");
  const [q, setQ] = useState("");
  const [role, setRole] = useState<Role | "all">("all");
  const [draft, setDraft] = useState<Staff | null>(null);
  const [reset, setReset] = useState<Staff | null>(null);
  const [removing, setRemoving] = useState<Staff | null>(null);
  const [roleView, setRoleView] = useState<Role>("chef");
  const team = teamOf(ws);
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return team
      .filter((s) => role === "all" || s.role === role)
      .filter((s) => !k || [s.name, s.email, s.phone].some((x) => (x || "").toLowerCase().includes(k)))
      .sort((a, b) => ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
  }, [team, q, role]);
  const isNew = draft ? !ws.staff.some((s) => s.id === draft.id) : false;
  const activeCount = team.filter((s) => s.active).length;

  const toggle = (s: Staff, v: boolean) => {
    const r = act({ type: "staff/toggle", staffId: s.id, active: v } as any);
    if (r.ok) toast({ tone: v ? "good" : "info", title: v ? `${s.name} aktif lagi` : `${s.name} dinonaktifkan`, body: v ? "Bisa masuk dengan akunnya." : "Tidak bisa masuk sampai diaktifkan lagi. Riwayat kerjanya tetap tersimpan." });
  };

  return (
    <div>
      <PageHead how={["Tambahkan anggota dengan email, kata sandi awal, dan perannya.", "Setiap peran hanya melihat bagian yang ia pakai, misalnya koki hanya Dapur dan Stok.", "Nonaktifkan akun ketika seseorang berhenti. Jejak kerjanya tetap tersimpan."]} eyebrow="Kedai" title="Tim kedai" desc={`${activeCount} anggota aktif. Setiap orang masuk dengan email & kata sandinya sendiri, dan hanya melihat bagian sesuai perannya.`}
        actions={edit && <Button icon={<Plus size={17} />} onClick={() => setDraft({ id: uid("s"), name: "", role: "waiter", active: true, since: Date.now(), email: "", phone: "" })}>Tambah anggota</Button>} />

      <div role="radiogroup" aria-label="Saring peran" className="mb-4 grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-6">
        {([["all", "Semua", team.length], ...ROLES.map((r) => [r, ROLE_LABEL[r], team.filter((s) => s.role === r).length])] as [Role | "all", string, number][]).map(([v, l, n]) => {
          const on = role === v;
          const c = v === "all" ? (["#6fd3c4", "#0b8580", "#dff5f1"] as [string, string, string]) : ROLE_COL[v];
          const I = v === "all" ? UsersRound : ROLE_ICON[v];
          return (
            <button key={v} type="button" role="radio" aria-checked={on} onClick={() => setRole(v)}
              className={cx("flex min-w-0 items-center gap-2.5 rounded-[20px] p-2.5 text-left ring-1 transition-all sm:p-3", on ? "text-white shadow-[0_14px_28px_-16px_var(--c)] ring-transparent" : "bg-card ring-line hover:ring-line-2")}
              style={{ ["--c" as any]: c[1], background: on ? `linear-gradient(135deg, ${c[0]}, ${c[1]})` : undefined }}>
              <span className={cx("grid size-9 shrink-0 place-items-center rounded-2xl max-sm:hidden", on && "bg-white/25")} style={on ? undefined : { background: c[2], color: c[1] }}><I size={18} /></span>
              <span className="min-w-0 flex-1"><span className={cx("block truncate text-[0.8125rem] font-bold", on ? "text-white/90" : "text-ink-2")}>{l}</span><span className="block font-display text-[1.35rem] leading-none num">{n}</span></span>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="@container min-w-0">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-[0.875rem] text-ink-2"><b className="text-ink num">{list.length}</b> anggota{role !== "all" && <> berperan <b className="text-ink">{ROLE_LABEL[role]}</b></>}{q && <> cocok dengan “{q}”</>}</p>
            <label className="relative block sm:w-72"><span className="sr-only">Cari anggota tim</span><Search size={17} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama, email, telepon…" className="h-11 w-full rounded-full border border-line-2 bg-card pr-4 pl-10 text-[0.9rem] field-ring" /></label>
          </div>
          {!list.length ? <Empty title="Tidak ada anggota yang cocok" desc="Ubah kata kunci atau saringan peran." /> : (
            <div className="relative pt-3">
              {/* rel gantungan */}
              <span aria-hidden className="absolute inset-x-2 top-0 h-2.5 rounded-full bg-[linear-gradient(180deg,#9fb3a8,#6f8579)] shadow-[0_3px_6px_-2px_rgba(0,0,0,.35)]" />
            <ul className="grid gap-x-4 gap-y-6 [grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr))]">
              {list.map((s, idx) => {
                const self = s.id === me.id;
                const c = ROLE_COL[s.role]; const I = ROLE_ICON[s.role];
                return (
                  <li key={s.id} className="flex flex-col items-center">
                    {/* tali & klip */}
                    <span aria-hidden className="h-7 w-3.5 rounded-b-sm" style={{ background: `repeating-linear-gradient(180deg, ${c[1]} 0 5px, ${c[0]} 5px 10px)` }} />
                    <span aria-hidden className="-mt-1 h-3 w-8 rounded-md bg-[#b9c4bd] ring-1 ring-[#8d9c93]" />
                    <div style={{ rotate: `${[-1.2, 0.8, -0.5, 1.1][idx % 4]}deg` }} className={cx("-mt-1 flex w-full flex-1 flex-col overflow-hidden rounded-[18px] bg-card text-center ring-1 ring-line shadow-[0_18px_30px_-22px_rgba(20,50,30,.7)] transition-transform hover:rotate-0", !s.active && "opacity-75")}>
                      <div className={cx("relative px-4 pt-5 pb-9", !s.active && "grayscale")} style={{ background: `linear-gradient(160deg, ${c[0]}, ${c[1]})` }}>
                        <span aria-hidden className="absolute top-2 left-1/2 h-1.5 w-9 -translate-x-1/2 rounded-full bg-white/60" />
                        <I aria-hidden size={70} strokeWidth={1.3} className="pointer-events-none absolute -bottom-4 -left-3 text-white/20" />
                        <p className="font-mono text-[0.66rem] tracking-[0.24em] text-white/90">{ws.settings.name.toUpperCase()}</p>
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-0.5 text-[0.72rem] font-bold" style={{ color: c[1] }}><I size={12} />{ROLE_LABEL[s.role]}</span>
                      </div>
                      <div className="flex flex-1 flex-col items-center px-4 pb-3">
                        <span className={cx("relative z-10 -mt-8 rounded-full", !s.active && "grayscale")}><Avatar name={s.name} size={64} ring="var(--color-card)" /></span>
                        <p className="mt-1.5 flex flex-wrap items-baseline justify-center gap-x-2"><span className={cx("font-display text-[1.2rem] leading-snug", !s.active && "text-ink-3")}>{s.name}</span>{self && <span className="rounded-full bg-forest-soft px-2 py-0.5 text-[0.7rem] font-bold text-forest">kamu</span>}</p>
                        <p className="mt-0.5 text-[0.78rem] leading-snug text-ink-3">{ROLE_DUTY[s.role]}</p>
                        <div className="mt-2 grid w-full gap-0.5 text-[0.78rem] text-ink-2">
                          <span className="flex min-w-0 items-center justify-center gap-1.5"><Mail size={12} style={{ color: c[1] }} className="shrink-0" /><span className="truncate" title={s.email}>{s.email || <i className="text-ink-3">belum ada email</i>}</span></span>
                          {s.phone && <span className="flex items-center justify-center gap-1.5"><Phone size={12} style={{ color: c[1] }} />{s.phone}</span>}
                        </div>
                        {/* strip kode staf */}
                        <div aria-hidden className="mt-2.5 flex h-6 w-full items-end justify-center gap-[2px] opacity-70">
                          {Array.from({ length: 26 }, (_, k) => <span key={k} className="bg-ink" style={{ width: (s.id.charCodeAt(k % s.id.length) + k) % 3 ? 1.5 : 3, height: "100%" }} />)}
                        </div>
                        <p className="font-mono text-[0.66rem] text-ink-3">sejak {dateShort(s.since)}</p>
                        <div className="mt-2 flex w-full flex-wrap items-center justify-between gap-1.5 border-t border-dashed border-line pt-2">
                          {edit && !self ? (
                            <label className="inline-flex cursor-pointer items-center gap-2 text-[0.8125rem] font-semibold">
                              <input type="checkbox" className="peer sr-only" checked={s.active} onChange={(e) => toggle(s, e.target.checked)} aria-label={`Akun ${s.name} aktif`} />
                              <span aria-hidden className="relative h-6 w-10 shrink-0 rounded-full bg-line-2 transition-colors peer-checked:bg-forest peer-focus-visible:ring-2 peer-focus-visible:ring-forest peer-focus-visible:ring-offset-2 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4" />
                              <span className={s.active ? "text-ok" : "text-ink-3"}>{s.active ? "Aktif" : "Nonaktif"}</span>
                            </label>
                          ) : <Badge tone={s.active ? "good" : "neutral"} dot>{s.active ? "Aktif" : "Nonaktif"}</Badge>}
                          <div className="flex items-center">
                            {edit && <button type="button" onClick={() => setDraft({ ...s })} aria-label={`Ubah ${s.name}`} title="Ubah" className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink"><Pencil size={15} /></button>}
                            {(edit || self) && <button type="button" onClick={() => setReset(s)} aria-label={self ? "Ganti kata sandi saya" : `Atur kata sandi ${s.name}`} title={self ? "Sandi saya" : "Atur sandi"} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-paper-2 hover:text-ink"><KeyRound size={15} /></button>}
                            {edit && !self && <button type="button" onClick={() => setRemoving(s)} aria-label={`Hapus ${s.name} dari tim`} title="Hapus dari tim" className="grid size-9 place-items-center rounded-full text-ink-3 transition-colors hover:bg-bad-soft hover:text-bad"><Trash2 size={15} /></button>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
            </div>
          )}
        </div>

        {/* Hak akses per peran: pilih satu peran supaya tidak jadi tabel lebar */}
        <Card pad={false} className="self-start overflow-hidden xl:sticky xl:top-4">
          <div className="p-4 text-white md:p-5" style={{ background: `linear-gradient(135deg, ${ROLE_COL[roleView][0]}, ${ROLE_COL[roleView][1]})` }}>
            <div className="flex items-center gap-2.5"><span className="grid size-10 place-items-center rounded-2xl bg-white/25"><ShieldCheck size={19} /></span><div><h2 className="font-display text-[1.2rem] leading-tight">Hak akses per peran</h2><p className="text-[0.8125rem] text-white/85">Otomatis mengikuti peran anggota.</p></div></div>
            <div role="radiogroup" aria-label="Pilih peran" className="mt-3 flex flex-wrap gap-1.5">
              {ROLES.map((r) => { const I = ROLE_ICON[r]; const on = roleView === r; return (
                <button key={r} type="button" role="radio" aria-checked={on} onClick={() => setRoleView(r)}
                  className={cx("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[0.8125rem] font-bold transition-colors", on ? "bg-white text-ink" : "bg-white/20 text-white hover:bg-white/30")}
                  style={on ? { color: ROLE_COL[r][1] } : undefined}><I size={14} />{ROLE_LABEL[r]}</button>); })}
            </div>
            <p className="mt-3 text-[0.8125rem] leading-snug text-white/95">{ROLE_DUTY[roleView]}</p>
          </div>
          <ul className="grid gap-0.5 p-3">
            {NAV.filter((n) => n.area !== "notifikasi").map((n) => {
              const a = ACCESS[roleView][n.area as Area];
              return (
                <li key={n.area} className={cx("flex items-center gap-2.5 rounded-xl px-2 py-1.5 text-[0.8125rem]", a ? "text-ink" : "text-ink-3")}>
                  <span className={cx("grid size-7 place-items-center rounded-lg", a ? "bg-forest-soft text-forest" : "bg-paper-2 text-ink-3")}><n.icon size={14} /></span>
                  <span className="min-w-0 flex-1">{n.label}</span>
                  {a === "edit" ? <span className="inline-flex items-center gap-1 rounded-full bg-[#dcf5e3] px-2 py-0.5 text-[0.72rem] font-bold text-[#12804f]"><Check size={12} />Ubah</span>
                    : a === "view" ? <span className="inline-flex items-center gap-1 rounded-full bg-[#e1eefb] px-2 py-0.5 text-[0.72rem] font-bold text-[#2f78c8]"><Eye size={12} />Lihat</span>
                    : <span className="inline-flex items-center gap-1 rounded-full bg-paper-2 px-2 py-0.5 text-[0.72rem] font-bold"><Lock size={11} />Tertutup</span>}
                </li>
              );
            })}
          </ul>
          <p className="mx-3 mb-3 rounded-xl bg-paper px-3 py-2 text-[0.75rem] leading-relaxed text-ink-2">{roleView === "chef" ? "Koki bisa mencatat bahan terbuang & hitung ulang stok. Belanja bahan hanya untuk pemilik & wakil." : "Ruangan untuk bagian yang tertutup juga terkunci di denah 3D."}</p>
        </Card>
      </div>

      {draft && <StaffDialog staff={draft} isNew={isNew} onClose={() => setDraft(null)} self={draft.id === me.id} />}
      {reset && <PasswordDialog staff={reset} self={reset.id === me.id} onClose={() => setReset(null)} />}
      {removing && (
        <Modal open onClose={() => setRemoving(null)} size="sm" title={`Hapus ${removing.name}?`} desc="Akunnya tidak bisa dipakai masuk lagi. Namanya tetap tercatat di riwayat pesanan, dapur, dan kasir."
          footer={<><Button variant="ghost" onClick={() => setRemoving(null)}>Batal</Button><Button variant="danger" icon={<Trash2 size={16} />} onClick={() => { const r = act({ type: "staff/remove", staffId: removing.id } as any); if (r.ok) { toast({ tone: "info", title: `${removing.name} dihapus dari tim` }); setRemoving(null); } }}>Hapus dari tim</Button></>}>
          <p className="text-[0.875rem] text-ink-2">Bila hanya cuti atau libur, lebih baik <b className="font-semibold">nonaktifkan</b> saja supaya mudah diaktifkan lagi.</p>
        </Modal>
      )}
    </div>
  );
}

function StaffDialog({ staff, isNew, onClose, self }: { staff: Staff; isNew: boolean; onClose: () => void; self: boolean }) {
  const setPassword = useWs((s) => s.setPassword);
  const [s, setS] = useState(staff);
  const [pw, setPw] = useState(isNew ? genPassword() : "");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const up = (p: Partial<Staff>) => { setS({ ...s, ...p }); setErr({}); };
  const save = async () => {
    const e: Record<string, string> = {};
    if (s.name.trim().length < 2) e.name = "Nama minimal 2 huruf.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test((s.email || "").trim())) e.email = "Tulis email yang valid untuk masuk.";
    if (s.phone && !/^\+?\d{9,15}$/.test(s.phone.replace(/[\s-]/g, ""))) e.phone = "Nomor telepon 9–15 angka, misal 0812 3456 7890.";
    if (isNew) { const p = pwProblem(pw); if (p) e.pw = p; }
    setErr(e);
    if (Object.keys(e).length) return;
    const r = act({ type: "staff/save", staff: s } as any, { silent: true });
    if (!r.ok) { setErr({ form: r.error }); return; }
    if (isNew) {
      setBusy(true);
      // tunggu aksi tersimpan di server dulu, supaya server mengenal anggota baru ini
      for (let i = 0; i < 40 && useWs.getState().queue.length; i++) await new Promise((res) => setTimeout(res, 150));
      const pr = await setPassword(s.id, pw);
      setBusy(false);
      if (!pr.ok) { toast({ tone: "bad", title: "Akun dibuat, tapi kata sandi belum tersimpan", body: `${pr.error} Atur ulang dari tombol "Atur sandi".` }); onClose(); return; }
    }
    toast({ tone: "good", title: isNew ? `${s.name.trim()} ditambahkan` : "Perubahan disimpan", body: isNew ? `Masuk dengan ${s.email} dan kata sandi ${pw}. Sampaikan secara pribadi.` : s.name });
    onClose();
  };
  return (
    <Modal open onClose={onClose} size="md" title={isNew ? "Tambah anggota tim" : `Ubah ${staff.name}`} desc={isNew ? "Akses ke fitur otomatis mengikuti peran yang dipilih." : undefined}
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save} loading={busy}>{isNew ? "Tambah anggota" : "Simpan"}</Button></>}>
      <div className="grid gap-4">
        <Field label="Nama lengkap" required htmlFor="sn" error={err.name}><Input id="sn" autoFocus value={s.name} onChange={(e) => up({ name: e.target.value })} maxLength={40} placeholder="Contoh: Kevin Hartono" invalid={!!err.name} /></Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" required htmlFor="se" error={err.email} hint={err.email ? undefined : "Dipakai untuk masuk."}><Input id="se" type="email" value={s.email || ""} onChange={(e) => up({ email: e.target.value })} placeholder="nama@rumahmakan.id" invalid={!!err.email} /></Field>
          <Field label="Nomor telepon" htmlFor="sp" error={err.phone}><Input id="sp" type="tel" inputMode="tel" value={s.phone || ""} onChange={(e) => up({ phone: e.target.value })} placeholder="0812 3456 7890" invalid={!!err.phone} /></Field>
        </div>
        <Field label="Peran" htmlFor="sr" hint={self ? "Peranmu sendiri tidak bisa diubah." : ROLE_DUTY[s.role]}>
          <Select id="sr" value={s.role} disabled={self} onChange={(e) => up({ role: e.target.value as Role })}>{ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
        </Field>
        <div className="flex flex-wrap gap-1.5" aria-label="Bagian yang bisa dibuka">
          {NAV.filter((n) => ACCESS[s.role][n.area as Area] && n.area !== "notifikasi" && n.area !== "ruang").map((n) => (
            <span key={n.area} className="inline-flex h-7 items-center gap-1.5 rounded-full bg-paper-2 px-2.5 text-[0.75rem] font-medium text-ink-2"><n.icon size={13} />{n.short || n.label}{ACCESS[s.role][n.area as Area] === "view" && <span className="text-ink-3">· lihat</span>}</span>
          ))}
        </div>
        {isNew && (
          <Field label="Kata sandi awal" required htmlFor="sw" error={err.pw} hint={err.pw ? undefined : "Sampaikan ke anggota secara pribadi. Ia bisa menggantinya nanti."}>
            <div className="flex gap-2">
              <Input id="sw" value={pw} onChange={(e) => { setPw(e.target.value); setErr({}); }} invalid={!!err.pw} className="font-mono" />
              <Button variant="secondary" icon={<Wand2 size={15} />} onClick={() => setPw(genPassword())}>Acak</Button>
            </div>
          </Field>
        )}
        {!isNew && !self && <Switch checked={s.active} onChange={(v) => up({ active: v })} label="Akun aktif" desc="Akun nonaktif tidak bisa masuk. Riwayat kerjanya tetap tersimpan." />}
        {err.form && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-[0.875rem] text-bad">{err.form}</p>}
      </div>
    </Modal>
  );
}

function PasswordDialog({ staff, self, onClose }: { staff: Staff; self: boolean; onClose: () => void }) {
  const setPassword = useWs((s) => s.setPassword);
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState(self ? "" : genPassword());
  const [pw2, setPw2] = useState("");
  const [err, setErr] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const e: Record<string, string> = {};
    const p = pwProblem(pw); if (p) e.pw = p;
    if (self && !cur) e.cur = "Tulis kata sandi lamamu.";
    if (self && pw !== pw2) e.pw2 = "Kata sandi tidak sama.";
    setErr(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    const r = await setPassword(staff.id, pw, self ? cur : undefined);
    setBusy(false);
    if (!r.ok) { setErr({ form: r.error }); return; }
    toast({ tone: "good", title: self ? "Kata sandimu diganti" : `Kata sandi ${staff.name} diatur ulang`, body: self ? "Perangkat lain yang masih masuk akan diminta masuk lagi." : `Kata sandi baru: ${pw}. Sampaikan secara pribadi.` });
    onClose();
  };
  return (
    <Modal open onClose={onClose} size="sm" title={self ? "Ganti kata sandi" : "Atur ulang kata sandi"} desc={self ? undefined : `Untuk ${staff.name} (${staff.email || "tanpa email"}). Semua perangkat yang memakai akun ini akan keluar.`}
      footer={<><Button variant="ghost" onClick={onClose}>Batal</Button><Button onClick={save} loading={busy} icon={<KeyRound size={16} />}>Simpan kata sandi</Button></>}>
      <div className="grid gap-4">
        {self && <Field label="Kata sandi lama" required htmlFor="pc" error={err.cur}><Input id="pc" type="password" autoComplete="current-password" value={cur} onChange={(e) => { setCur(e.target.value); setErr({}); }} invalid={!!err.cur} /></Field>}
        <Field label="Kata sandi baru" required htmlFor="pn" error={err.pw} hint={err.pw ? undefined : "Min. 8 karakter, huruf & angka."}>
          <div className="flex gap-2">
            <Input id="pn" type={self ? "password" : "text"} autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr({}); }} invalid={!!err.pw} className={self ? "" : "font-mono"} />
            {!self && <Button variant="secondary" icon={<Wand2 size={15} />} onClick={() => setPw(genPassword())}>Acak</Button>}
          </div>
        </Field>
        {self && <Field label="Ulangi kata sandi baru" required htmlFor="p2" error={err.pw2}><Input id="p2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => { setPw2(e.target.value); setErr({}); }} invalid={!!err.pw2} /></Field>}
        {err.form && <p role="alert" className="rounded-xl bg-bad-soft px-3.5 py-2.5 text-[0.875rem] text-bad">{err.form}</p>}
      </div>
    </Modal>
  );
}
