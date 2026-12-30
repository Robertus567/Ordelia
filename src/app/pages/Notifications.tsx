import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { CheckCheck } from "lucide-react";
import { act, useMe } from "../../store/ws";
import { useMyNotices, KIND_GROUP, GROUP_TINT, ICON, KIND_ICON, TONE_DOT, type NoticeGroup } from "../notices";
import { Button, PageHead } from "../../ui/kit";
import { ROLE_LABEL } from "../../domain/roles";
import type { Notice } from "../../domain/types";
import { cx, startOfDay, time, DAY } from "../../lib/format";

const SENDER: Record<NoticeGroup, string> = { pesanan: "Meja & pesanan", dapur: "Dapur", stok: "Gudang", uang: "Kas", setia: "Pelanggan setia", lain: "Kedai" };

/** Kabar sebagai linimasa per hari: tiap kabar adalah pesan dari bagian kedai yang mengirimnya. */
export default function Notifications() {
  const me = useMe()!;
  const nav = useNavigate();
  const viewer = { role: me.role, reader: me.id };
  const { list, unread } = useMyNotices(viewer);
  const [tab, setTab] = useState<"semua" | "belum" | NoticeGroup>("semua");
  const groups = [...new Set(list.map((n) => KIND_GROUP[n.kind]))];
  const shown = list.filter((n) => tab === "semua" ? true : tab === "belum" ? !n.readBy.includes(me.id) : KIND_GROUP[n.kind] === tab);
  const today = startOfDay(Date.now());
  const days: [string, Notice[]][] = [];
  for (const n of shown.slice(0, 200)) {
    const d = startOfDay(n.at);
    const label = d === today ? "Hari ini" : d === today - DAY ? "Kemarin" : "Sebelumnya";
    const g = days.find((x) => x[0] === label);
    if (g) g[1].push(n); else days.push([label, [n]]);
  }
  const pick = (n: Notice) => { act({ type: "notice/read", ids: [n.id], reader: me.id } as any, { silent: true }); if (n.link) nav(n.link); };
  return (
    <div>
      <PageHead eyebrow="Kedai" title="Kabar" desc={`Hanya kabar yang menyangkut ${ROLE_LABEL[me.role].toLowerCase()}: pesanan, dapur, stok, uang, dan member. Kabar untuk peran lain tidak ikut tampil.`}
        actions={unread > 0 && <Button variant="secondary" icon={<CheckCheck size={17} />} onClick={() => act({ type: "notice/read", ids: list.filter((n) => !n.readBy.includes(me.id)).map((n) => n.id), reader: me.id } as any, { silent: true })}>Tandai semua dibaca</Button>} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[200px_minmax(0,1fr)]">
        {/* kotak surat per pengirim */}
        <nav aria-label="Saring kabar" className="flex gap-1.5 overflow-x-auto pb-1 lg:sticky lg:top-4 lg:flex-col lg:self-start lg:overflow-visible">
          {([["semua", "Semua kabar", list.length], ["belum", "Belum dibaca", unread], ...groups.map((g) => [g, SENDER[g], list.filter((n) => KIND_GROUP[n.kind] === g).length])] as [string, string, number][]).map(([v, l, c]) => {
            const on = tab === v; const g = v as NoticeGroup; const I = ICON[g];
            const tint = GROUP_TINT[g] || ["#dcf5e3", "#17a463"];
            return (
              <button key={v} type="button" aria-pressed={on} onClick={() => setTab(v as any)}
                className={cx("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-[0.86rem] font-bold transition-colors", on ? "text-white" : "bg-card text-ink-2 ring-1 ring-line hover:text-ink")}
                style={on ? { background: `linear-gradient(135deg, ${tint[1]}cc, ${tint[1]})` } : undefined}>
                {I ? <I size={15} /> : <CheckCheck size={15} />}
                <span className="flex-1 whitespace-nowrap">{l}</span>
                {c > 0 && <span className={cx("rounded-full px-1.5 font-mono text-[0.7rem]", on ? "bg-white/25" : "bg-paper-2")}>{c}</span>}
              </button>
            );
          })}
        </nav>
        <div className="min-w-0 max-w-3xl">
          {!days.length ? <p className="rounded-[18px] bg-card px-4 py-10 text-center font-display text-[1.05rem] text-ink-3 italic ring-1 ring-line">{tab === "belum" ? "Semua kabar sudah kamu baca." : "Belum ada kabar di sini."}</p> : days.map(([label, items]) => (
            <section key={label} className="mb-6">
              <h2 className="sticky top-0 z-10 mb-3 inline-flex rounded-full bg-[#13261d] px-3.5 py-1 font-mono text-[0.72rem] tracking-[0.18em] text-[#b6ffbf] uppercase">{label}</h2>
              <ol className="relative grid gap-3 pl-12 before:absolute before:top-1 before:bottom-1 before:left-[19px] before:w-0.5 before:rounded-full before:bg-[repeating-linear-gradient(180deg,#bcd6c3_0_6px,transparent_6px_11px)]">
                {items.map((n) => {
                  const g = KIND_GROUP[n.kind]; const Icon = KIND_ICON[n.kind] || ICON[g]; const tint = GROUP_TINT[g];
                  const un = !n.readBy.includes(me.id);
                  return (
                    <li key={n.id} className="relative">
                      <span className="absolute top-1 -left-12 grid size-10 place-items-center rounded-full ring-4 ring-[var(--color-paper)]" style={{ background: tint[0], color: tint[1] }}>
                        <Icon size={18} strokeWidth={1.9} />
                        <span className={cx("absolute -top-0.5 -right-0.5 size-3 rounded-full ring-2 ring-white", TONE_DOT[n.tone])} />
                      </span>
                      <button type="button" onClick={() => pick(n)} className={cx("block w-full rounded-[18px] rounded-tl-[4px] px-4 py-3 text-left transition-[transform,box-shadow] hover:-translate-y-0.5", un ? "bg-card shadow-[0_14px_26px_-18px_rgba(20,60,30,.55)] ring-2" : "bg-card/70 ring-1 ring-line")} style={un ? { ["--tw-ring-color" as any]: tint[1] } : undefined}>
                        <span className="mb-0.5 flex items-center gap-2 text-[0.72rem] font-extrabold" style={{ color: tint[1] }}>{SENDER[g]}<span className="font-mono font-medium text-ink-3">{time(n.at)}</span>{un && <span className="ml-auto rounded-full px-2 py-px text-[0.66rem] text-white" style={{ background: tint[1] }}>baru</span>}</span>
                        <span className={cx("block text-[0.95rem] leading-snug", un ? "font-bold text-ink" : "font-semibold text-ink-2")}>{n.title}</span>
                        <span className="mt-0.5 block text-[0.84rem] text-ink-3">{n.body}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
