import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ctex } from "./luxe";

/* Bahan & bentuk kota yang lebih nyata tapi tetap murah: semua tekstur dilukis di kanvas sekali (tanpa unduhan),
   gedung & pohon memakai InstancedMesh, dan "ambient occlusion" dipalsukan di shader (gelap di kaki gedung). */

const noise = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, cols: string[], size: [number, number]) => {
  for (let i = 0; i < n; i++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; const s = size[0] + r() * (size[1] - size[0]); g.fillRect(r() * w, r() * h, s, s); }
};

/** Aspal 1 ubin = 10 m panjang × 8 m lebar: butiran, tambalan, garis tepi putih, dan marka putus-putus di tengah. */
export function roadTex(xmas: boolean) {
  return ctex(`road2${xmas ? "x" : ""}`, 512, 512, (g, r) => {
    g.fillStyle = "#4b5150"; g.fillRect(0, 0, 512, 512);
    noise(g, r, 512, 512, 9000, ["#555b59", "#434847", "#5d6361", "#3e4342"], [1, 2.4]);
    // tambalan aspal & bekas ban halus
    for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(30,34,33,${0.12 + r() * 0.12})`; g.beginPath(); g.ellipse(r() * 512, r() * 512, 30 + r() * 60, 12 + r() * 30, r() * 3, 0, 7); g.fill(); }
    g.fillStyle = "rgba(25,28,28,.16)"; for (const v of [150, 190, 322, 362]) g.fillRect(0, v, 512, 14);
    // garis tepi menerus
    g.fillStyle = xmas ? "#f4f6f8" : "#f1ede2"; g.fillRect(0, 26, 512, 9); g.fillRect(0, 477, 512, 9);
    // marka tengah putus-putus (4 m cat, 6 m kosong)
    g.fillRect(0, 251, 205, 10);
    // salju tipis di tepi saat Natal
    if (xmas) { g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(0, 0, 512, 18); g.fillRect(0, 494, 512, 18); }
  });
}

/** Paving trotoar: blok persegi panjang bersela, warna krem-terakota lembut. */
export function pavingTex(xmas: boolean) {
  return ctex(`pave2${xmas ? "x" : ""}`, 256, 256, (g, r) => {
    g.fillStyle = xmas ? "#c9d0d6" : "#b9a88c"; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const v = r();
      g.fillStyle = xmas ? `rgb(${226 + v * 22},${230 + v * 20},${236 + v * 16})` : v > 0.66 ? "#efe2c8" : v > 0.33 ? "#e6d5b6" : "#dcc6a2";
      g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28);
      g.fillStyle = "rgba(255,255,255,.18)"; g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 3);
    }
    noise(g, r, 256, 256, 900, ["rgba(0,0,0,.05)", "rgba(255,255,255,.06)"], [1, 2]);
  });
}

/** Rumput: hijau bergradasi acak dengan helai halus; saat Natal salju bertekstur. */
export function grassTex(xmas: boolean) {
  return ctex(`grass2${xmas ? "x" : ""}`, 256, 256, (g, r) => {
    g.fillStyle = xmas ? "#eef2f6" : "#8fcf72"; g.fillRect(0, 0, 256, 256);
    const blobs = xmas ? ["rgba(200,214,228,.35)", "rgba(255,255,255,.6)"] : ["rgba(120,190,90,.5)", "rgba(160,220,120,.45)", "rgba(96,170,80,.4)"];
    for (let i = 0; i < 60; i++) { g.fillStyle = blobs[Math.floor(r() * blobs.length)]; g.beginPath(); g.arc(r() * 256, r() * 256, 10 + r() * 26, 0, 7); g.fill(); }
    if (!xmas) for (let i = 0; i < 2600; i++) { g.strokeStyle = r() > 0.5 ? "rgba(70,140,60,.45)" : "rgba(190,235,150,.5)"; g.lineWidth = 1; const x = r() * 256, y = r() * 256; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * 3, y - 2 - r() * 4); g.stroke(); }
    else noise(g, r, 256, 256, 1400, ["rgba(180,196,214,.35)", "rgba(255,255,255,.9)"], [1, 2]);
  });
}

/** Fasad: satu ubin = 6 m × 3,5 m (satu lantai, dua jendela berkusen, ambang, list lantai). */
export function facadeTex() {
  return ctex("facade2", 256, 160, (g, r) => {
    const wall = g.createLinearGradient(0, 0, 0, 160); wall.addColorStop(0, "#ffffff"); wall.addColorStop(1, "#ece7df");
    g.fillStyle = wall; g.fillRect(0, 0, 256, 160);
    noise(g, r, 256, 160, 700, ["rgba(0,0,0,.035)", "rgba(255,255,255,.4)"], [1, 2]);
    g.fillStyle = "rgba(0,0,0,.10)"; g.fillRect(0, 150, 256, 10); // list lantai
    g.fillStyle = "rgba(255,255,255,.7)"; g.fillRect(0, 148, 256, 3);
    for (const x of [36, 148]) {
      g.fillStyle = "rgba(0,0,0,.16)"; g.fillRect(x - 2, 32, 76, 92); // bayangan relung
      g.fillStyle = "#d8c3a0"; g.fillRect(x - 6, 26, 80, 96); // kusen
      const gl = g.createLinearGradient(0, 30, 0, 118); gl.addColorStop(0, "#d8f0f7"); gl.addColorStop(0.45, "#86bccb"); gl.addColorStop(1, "#4f7f90");
      g.fillStyle = gl; g.fillRect(x, 32, 68, 84);
      g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.moveTo(x + 6, 32); g.lineTo(x + 26, 32); g.lineTo(x + 6, 70); g.closePath(); g.fill(); // pantulan langit
      g.fillStyle = "#d8c3a0"; g.fillRect(x + 32, 32, 4, 84); g.fillRect(x, 70, 68, 3);
      g.fillStyle = "#f4efe6"; g.fillRect(x - 10, 120, 88, 7); g.fillStyle = "rgba(0,0,0,.14)"; g.fillRect(x - 10, 127, 88, 4); // ambang
    }
  });
}
/** Peta cahaya jendela malam (sama tata letaknya dengan fasad). */
export function facadeLit() {
  return ctex("facadeLit2", 256, 160, (g, r) => {
    g.fillStyle = "#000"; g.fillRect(0, 0, 256, 160);
    for (const x of [36, 148]) if (r() > 0.25) { const gr = g.createLinearGradient(0, 32, 0, 116); gr.addColorStop(0, "#ffe9b8"); gr.addColorStop(1, "#ffb95a"); g.fillStyle = gr; g.fillRect(x, 32, 68, 84); }
  });
}

/** Material gedung instanced: UV dari koordinat dunia (jendela selalu berukuran nyata, tidak melar)
    + gelap lembut di kaki gedung sebagai pengganti ambient occlusion. */
export function buildingMaterial(night: boolean) {
  const m = new THREE.MeshStandardMaterial({ map: facadeTex(), roughness: 0.86, emissiveMap: facadeLit(), emissive: new THREE.Color(night ? "#ffcf7a" : "#000000"), emissiveIntensity: night ? 1.15 : 0 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying float vWy;\nvarying float vTop;")
      .replace("#include <uv_vertex>", `#include <uv_vertex>
        vec4 wpU = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 wnU = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec2 wuv = abs(wnU.x) > 0.5 ? vec2(wpU.z, wpU.y) : vec2(wpU.x, wpU.y);
        wuv = wuv / vec2(6.0, 3.5);
        vMapUv = wuv; vEmissiveMapUv = wuv;
        vWy = wpU.y; vTop = step(0.5, wnU.y);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWy;\nvarying float vTop;")
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb *= mix(0.58, 1.0, smoothstep(0.0, 3.2, vWy));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.84, 0.8), vTop);`)
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance *= (1.0 - vTop) * step(3.4, vWy);");
  };
  m.customProgramCacheKey = () => "bld2";
  return m;
}

/** Tajuk pohon: gugusan 4 bola ikosahedron, warna simpul lebih gelap di bawah (bayangan diri). */
export function crownGeo() {
  const parts: THREE.BufferGeometry[] = [];
  // tiap bola dihaluskan sendiri (simpul digabung → normal halus), lalu sedikit "digembungkan" acak agar tidak bulat sempurna
  const add = (x: number, y: number, z: number, s: number, seed: number) => {
    const b = mergeVertices(new THREE.IcosahedronGeometry(s, 3).deleteAttribute("normal").deleteAttribute("uv"));
    const pa = b.getAttribute("position");
    for (let i = 0; i < pa.count; i++) {
      const vx = pa.getX(i), vy = pa.getY(i), vz = pa.getZ(i);
      const k = 1 + 0.07 * Math.sin(vx * 5.1 + seed) * Math.cos(vz * 4.3 + seed * 2) + 0.05 * Math.sin(vy * 7.7 + seed * 3);
      pa.setXYZ(i, vx * k, vy * k, vz * k);
    }
    b.translate(x, y, z); b.computeVertexNormals();
    parts.push(b);
  };
  add(0, 0.1, 0, 1, 1); add(0.55, -0.15, 0.2, 0.72, 2); add(-0.5, -0.1, -0.25, 0.75, 3); add(0.05, 0.62, -0.1, 0.62, 4);
  const g = mergeGeometries(parts)!;
  const pos = g.getAttribute("position"); const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i), jitter = 0.92 + ((i * 7919) % 17) / 170;
    const k = THREE.MathUtils.clamp(0.55 + (y + 0.9) * 0.36, 0.55, 1.08) * jitter;
    col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Mobil: bodi membulat, kabin kaca gelap, roda berpelek, lampu depan/belakang. */
export function carGeos() {
  const ni = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
  const body = mergeGeometries([
    ni(new RoundedBoxGeometry(1.86, 0.62, 4.1, 3, 0.2).translate(0, 0.66, 0)),
    ni(new RoundedBoxGeometry(1.62, 0.52, 2.1, 3, 0.18).translate(0, 1.16, -0.15)),
  ])!;
  const glass = ni(new RoundedBoxGeometry(1.66, 0.4, 1.9, 2, 0.14).translate(0, 1.18, -0.15));
  const dark: THREE.BufferGeometry[] = [glass];
  for (const x of [-0.86, 0.86]) for (const z of [-1.3, 1.3]) {
    dark.push(ni(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 16).rotateZ(Math.PI / 2).translate(x, 0.36, z)));
  }
  const rims: THREE.BufferGeometry[] = [];
  for (const x of [-0.99, 0.99]) for (const z of [-1.3, 1.3]) rims.push(ni(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 12).rotateZ(Math.PI / 2).translate(x, 0.36, z)));
  rims.push(ni(new THREE.BoxGeometry(1.7, 0.12, 0.08).translate(0, 0.45, 2.06)), ni(new THREE.BoxGeometry(1.7, 0.12, 0.08).translate(0, 0.45, -2.06)));
  const head: THREE.BufferGeometry[] = [];
  for (const x of [-0.62, 0.62]) head.push(ni(new THREE.BoxGeometry(0.36, 0.14, 0.05).translate(x, 0.74, 2.06)));
  const tail: THREE.BufferGeometry[] = [];
  for (const x of [-0.66, 0.66]) tail.push(ni(new THREE.BoxGeometry(0.3, 0.14, 0.05).translate(x, 0.76, -2.06)));
  return { body, dark: mergeGeometries(dark)!, rims: mergeGeometries(rims)!, head: mergeGeometries(head)!, tail: mergeGeometries(tail)! };
}

/** Bayangan kontak (gradasi radial) untuk ditaruh di bawah pohon/mobil/skuter: menempelkan benda ke tanah. */
let blob: THREE.CanvasTexture | null = null;
export function blobTex() {
  if (blob) return blob;
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d")!; const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,.75)"); r.addColorStop(0.5, "rgba(0,0,0,.35)"); r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return (blob = new THREE.CanvasTexture(c));
}
export const blobMat = (opacity: number) => new THREE.MeshBasicMaterial({ map: blobTex(), transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
