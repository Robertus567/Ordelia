/**
 * Kedai 3D untuk layar muat: dibangun murni dengan CSS 3D (transform-style: preserve-3d), tanpa WebGL.
 * Alasannya: layar muat harus tampil seketika, sebelum mesin 3D (three.js) selesai diunduh,
 * dan tetap ringan di HP kelas bawah (hanya transformasi yang dikerjakan GPU).
 *
 * Satu sumber untuk dua tempat:
 *  - index.html (sebelum JavaScript termuat) lewat plugin Vite `transformIndexHtml`
 *  - komponen React LuxLoader
 * Catatan: jangan animasikan opacity/filter pada elemen ber-preserve-3d — peramban akan meratakan adegannya.
 * sehingga peralihan dari splash HTML ke React tidak terlihat melompat.
 */

type Face = "f" | "b" | "l" | "r" | "t";
interface BoxOpt { w: number; h: number; d: number; x?: number; y?: number; z?: number; cls: string; delay?: number; faces?: Face[]; inner?: Partial<Record<Face, string>> }

/** Sebuah balok: posisi (x, z) di lantai, y = tinggi alas dari permukaan pelataran (ke atas). */
function box({ w, h, d, x = 0, y = 0, z = 0, cls, delay = 0, faces = ["f", "b", "l", "r", "t"], inner = {} }: BoxOpt) {
  const style = `--w:${w}px;--h:${h}px;--d:${d}px;--dl:${delay}s;transform:translate3d(${x}px,${-(y + h / 2)}px,${z}px)`;
  return `<div class="k3-box k3-drop ${cls}" style="${style}">${faces.map((f) => `<i class="k3-${f}">${inner[f] || ""}</i>`).join("")}</div>`;
}

/** HTML adegan. `name` tampil di papan nama kedai. */
export function k3Html(name = "Ordelia") {
  const sign = `<b class="k3-sign">${esc(name.length > 12 ? name.slice(0, 11) + "…" : name)}</b>`;
  const front = `${sign}<s class="k3-win k3-wl"></s><s class="k3-win k3-wr"></s><s class="k3-door"></s>`;
  const side = `<s class="k3-win k3-ws"></s>`;
  const parts = [
    // pelataran taman: dua lempeng (atas + bawah) memberi kesan tebal saat berputar
    `<div class="k3-plate k3-plate-b"></div><div class="k3-plate k3-plate-t"><s class="k3-path"></s></div>`,
    box({ w: 116, h: 70, d: 88, z: -8, cls: "k3-wall", delay: 0.15, inner: { f: front, l: side, r: side, b: side } }),
    box({ w: 128, h: 9, d: 100, z: -8, y: 70, cls: "k3-roof", delay: 0.45 }),
    box({ w: 54, h: 16, d: 40, z: -8, y: 79, cls: "k3-roof2", delay: 0.6 }),
    box({ w: 8, h: 22, d: 8, x: 36, y: 95, z: -20, cls: "k3-chim", delay: 0.72 }),
    // kanopi bergaris di atas pintu
    `<div class="k3-awn k3-drop" style="--dl:.8s"></div>`,
    // pohon & semak di sudut pelataran
    box({ w: 6, h: 26, d: 6, x: -70, z: 58, cls: "k3-trunk", delay: 0.9 }),
    box({ w: 26, h: 24, d: 26, x: -70, y: 24, z: 58, cls: "k3-leaf", delay: 1.0 }),
    box({ w: 16, h: 14, d: 16, x: -70, y: 46, z: 58, cls: "k3-leaf", delay: 1.08 }),
    box({ w: 16, h: 14, d: 16, x: 66, z: 60, cls: "k3-bush", delay: 1.12 }),
    box({ w: 12, h: 10, d: 12, x: 48, z: 66, cls: "k3-bush k3-pink", delay: 1.18 }),
    box({ w: 14, h: 12, d: 14, x: 70, z: -66, cls: "k3-bush", delay: 1.22 }),
    box({ w: 12, h: 10, d: 12, x: -66, z: -64, cls: "k3-bush k3-butter", delay: 1.26 }),
  ];
  return `<div class="k3" aria-hidden="true"><div class="k3-shadow"></div><div class="k3-cam"><div class="k3-world">${parts.join("")}</div></div><i class="k3-spark" style="--sx:-92px;--sy:-70px;--sd:0s"></i><i class="k3-spark" style="--sx:88px;--sy:-96px;--sd:.9s"></i><i class="k3-spark" style="--sx:102px;--sy:-20px;--sd:1.7s"></i></div>`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/** CSS adegan. Warna atap/kanopi bisa diganti lewat --k3-roof / --k3-awn (website restoran memakai warna temanya). */
export const k3Css = `
.k3{--k3-roof:#17a463;--k3-roof2:#0b8580;--k3-awn:#f49aa8;--k3-wall:#fffaf0;--k3-grass:#8fdc6a;position:relative;width:240px;height:210px;perspective:900px;perspective-origin:50% 30%;animation:k3-fade .5s ease-out both}
.k3 *{box-sizing:border-box}
.k3-cam{position:absolute;left:50%;top:58%;transform-style:preserve-3d;transform:rotateX(-24deg);animation:k3-in 1s cubic-bezier(.2,.9,.25,1.15) both}
.k3-world{transform-style:preserve-3d;animation:k3-spin 11s linear infinite}
.k3-box{position:absolute;left:0;top:0;transform-style:preserve-3d}
.k3-box>i{position:absolute;display:block;left:calc(var(--w)/-2);top:calc(var(--h)/-2);width:var(--w);height:var(--h);backface-visibility:hidden}
.k3-box>.k3-f{transform:translateZ(calc(var(--d)/2))}
.k3-box>.k3-b{transform:rotateY(180deg) translateZ(calc(var(--d)/2))}
.k3-box>.k3-r{left:calc(var(--d)/-2);width:var(--d);transform:rotateY(90deg) translateZ(calc(var(--w)/2))}
.k3-box>.k3-l{left:calc(var(--d)/-2);width:var(--d);transform:rotateY(-90deg) translateZ(calc(var(--w)/2))}
.k3-box>.k3-t{top:calc(var(--d)/-2);height:var(--d);transform:rotateX(90deg) translateZ(calc(var(--h)/2))}
.k3-drop{animation:k3-drop .7s cubic-bezier(.25,1.3,.4,1) both;animation-delay:var(--dl,0s)}
.k3-plate{position:absolute;left:-100px;top:-100px;width:200px;height:200px;border-radius:46px;transform-style:preserve-3d}
.k3-plate-t{transform:rotateX(90deg);background:radial-gradient(circle at 35% 30%,#b6ee8f,var(--k3-grass) 55%,#5fbf4a);box-shadow:inset 0 0 0 6px rgba(255,255,255,.35)}
.k3-plate-b{transform:translateY(12px) rotateX(90deg);background:#3f8f3a}
.k3-path{position:absolute;left:50%;bottom:0;width:30px;height:62px;margin-left:-15px;border-radius:12px 12px 0 0;background:repeating-linear-gradient(0deg,#f3e9d2 0 9px,#e6d7b5 9px 11px)}
.k3-wall>.k3-f{background:linear-gradient(180deg,var(--k3-wall),#f6eddc)}
.k3-wall>.k3-r{background:linear-gradient(180deg,#f1e7d2,#e6d9bf)}
.k3-wall>.k3-l{background:linear-gradient(180deg,#f7efde,#ece0c8)}
.k3-wall>.k3-b{background:#e4d6ba}
.k3-wall>.k3-t{background:#d9cbb0}
.k3-roof>.k3-t{background:linear-gradient(135deg,color-mix(in srgb,var(--k3-roof) 70%,#fff),var(--k3-roof))}
.k3-roof>.k3-f,.k3-roof>.k3-b{background:var(--k3-roof)}
.k3-roof>.k3-l,.k3-roof>.k3-r{background:color-mix(in srgb,var(--k3-roof) 78%,#000)}
.k3-roof2>.k3-t{background:color-mix(in srgb,var(--k3-roof2) 75%,#fff)}
.k3-roof2>i{background:var(--k3-roof2)}
.k3-roof2>.k3-l,.k3-roof2>.k3-r{background:color-mix(in srgb,var(--k3-roof2) 75%,#000)}
.k3-chim>i{background:#e0566e}.k3-chim>.k3-t{background:#f49aa8}
.k3-trunk>i{background:#a8743f}
.k3-leaf>i,.k3-bush>i{background:#3fae4e}.k3-leaf>.k3-t,.k3-bush>.k3-t{background:#7ad66a}.k3-leaf>.k3-l,.k3-bush>.k3-l,.k3-leaf>.k3-r,.k3-bush>.k3-r{background:#2f9442}
.k3-pink>i{background:#ec7b90}.k3-pink>.k3-t{background:#f7b3c0}
.k3-butter>i{background:#f2b84b}.k3-butter>.k3-t{background:#ffe08a}
.k3-sign{position:absolute;left:50%;top:7px;transform:translateX(-50%);padding:2px 9px;border-radius:6px;background:var(--k3-roof);color:#fff;font:700 10px/1.3 Georgia,serif;letter-spacing:.04em;white-space:nowrap;box-shadow:0 0 0 2px #f2b84b}
.k3-win{position:absolute;top:27px;width:22px;height:20px;border-radius:5px 5px 2px 2px;background:linear-gradient(180deg,#fff4c7,#ffd26e);box-shadow:inset 0 0 0 2px #fff,0 0 12px rgba(255,214,110,.8);animation:k3-glow 2.6s ease-in-out infinite alternate}
.k3-wl{left:12px}.k3-wr{right:12px}
.k3-ws{left:50%;margin-left:-14px;width:28px}
.k3-door{position:absolute;left:50%;bottom:0;width:24px;height:34px;margin-left:-12px;border-radius:12px 12px 0 0;background:linear-gradient(180deg,#1f6450,#0f4a3a);box-shadow:inset 0 0 0 2px #f2b84b}
.k3-awn{position:absolute;left:-30px;top:-50px;width:60px;height:18px;transform-origin:50% 0;transform:translate3d(0,0,36.5px) rotateX(62deg);background:repeating-linear-gradient(90deg,var(--k3-awn) 0 7.5px,#fff 7.5px 15px);border-radius:0 0 6px 6px;backface-visibility:visible}
.k3-shadow{position:absolute;left:50%;top:62%;width:210px;height:44px;margin-left:-105px;border-radius:50%;background:radial-gradient(closest-side,rgba(30,70,30,.28),transparent);filter:blur(4px);animation:k3-sh 1s ease-out both}
.k3-spark{position:absolute;left:50%;top:50%;width:8px;height:8px;transform:translate(var(--sx),var(--sy));animation:k3-spark 2.6s ease-in-out infinite;animation-delay:var(--sd)}
.k3-spark::before,.k3-spark::after{content:"";position:absolute;inset:0;margin:auto;background:#f2b84b;border-radius:2px}
.k3-spark::before{width:2px;height:8px}.k3-spark::after{width:8px;height:2px}
@keyframes k3-spin{from{transform:rotateY(-30deg)}to{transform:rotateY(330deg)}}
@keyframes k3-in{from{scale:.55}to{scale:1}}
@keyframes k3-fade{from{opacity:0}}
@keyframes k3-drop{from{translate:0 -70px;scale:.01}to{translate:0 0;scale:1}}
@keyframes k3-glow{from{filter:brightness(.92)}to{filter:brightness(1.12)}}
@keyframes k3-sh{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes k3-spark{0%,100%{opacity:0;scale:.4}50%{opacity:1;scale:1}}
html.dark .k3{--k3-wall:#f3ead6}
html.dark .k3-shadow{background:radial-gradient(closest-side,rgba(0,0,0,.5),transparent)}
@media (prefers-reduced-motion:reduce){.k3-world{animation:none;transform:rotateY(-32deg)}.k3-drop,.k3-shadow,.k3-spark,.k3-win{animation:none}}
`.replace(/\n/g, "");
