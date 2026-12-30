import * as THREE from "three";
import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";

/* Tingkat grafis adaptif. 3 = PC/laptop kuat, 2 = HP/tablet menengah, 1 = perangkat rendah, 0 = darurat (tanpa peta bayangan).
   Mulai dari tebakan perangkat, lalu PerformanceMonitor menurunkan resolusi dulu, baru tingkatnya, bila FPS jatuh. */
export type Tier = 0 | 1 | 2 | 3;
export const SHADOW_SIZE: Record<Tier, number> = { 0: 512, 1: 1024, 2: 1536, 3: 2048 };
export const DPR_MAX: Record<Tier, number> = { 0: 1, 1: 1.35, 2: 1.75, 3: 2 };
/** Bayangan diperbarui tiap n frame: di perangkat rendah cukup ~15–20 kali per detik. */
export const SHADOW_EVERY: Record<Tier, number> = { 0: 0, 1: 4, 2: 3, 3: 2 };

export function initialTier(quality: "low" | "high"): Tier {
  if (typeof navigator === "undefined") return 2;
  const mem = (navigator as any).deviceMemory as number | undefined;
  const cores = navigator.hardwareConcurrency || 4;
  if (quality === "high") return mem !== undefined && mem >= 8 && cores >= 8 ? 3 : 2;
  if ((mem !== undefined && mem <= 2) || cores <= 4) return 1;
  return 2;
}

/** Mengatur kapan peta bayangan dirender ulang sesuai tingkat. */
export function ShadowPump({ tier }: { tier: Tier }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  if (import.meta.env.DEV) Object.assign(window as any, { __odGl: gl, __odScene: scene, __odBox: THREE.Box3 });
  const n = useRef(0);
  const every = SHADOW_EVERY[tier];
  useEffect(() => {
    gl.shadowMap.autoUpdate = every === 1;
    gl.shadowMap.needsUpdate = true;
    return () => { gl.shadowMap.autoUpdate = true; };
  }, [gl, every]);
  useFrame(() => { if (every > 1 && ++n.current % every === 0) gl.shadowMap.needsUpdate = true; });
  return null;
}

/** Setiap kali adegan berganti: benda kecil berhenti melempar bayangan (tak terlihat, tapi menggandakan draw call),
 *  shader adegan baru dikompilasi lebih dulu, lalu "od:scene-ready" dikirim agar tirai transisi baru dibuka
 *  setelah adegan siap digambar (tidak ada patah-patah yang terlihat). */
export function SceneReady({ k }: { k: string }) {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let dead = false;
    const t = window.setTimeout(async () => {
      const v = new THREE.Vector3();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh || !mesh.castShadow || (o as THREE.InstancedMesh).isInstancedMesh) return;
        const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
        o.getWorldScale(v);
        if ((g.boundingSphere?.radius || 0) * Math.max(v.x, v.y, v.z) < 0.16) mesh.castShadow = false;
      });
      gl.shadowMap.needsUpdate = true;
      try { await gl.compileAsync(scene, camera); } catch { /* kompilasi tetap terjadi saat menggambar */ }
      if (!dead) requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new CustomEvent("od:scene-ready", { detail: k }))));
    }, 60);
    return () => { dead = true; clearTimeout(t); };
  }, [k, gl, scene, camera]);
  return null;
}

/** Hanya mode pengembangan: membuka renderer & adegan untuk alat ukur performa (draw call, segitiga). */
export function DevProbe() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  useEffect(() => { if (import.meta.env.DEV) (window as any).__od = { gl, scene, camera, size }; }, [gl, scene, camera, size]);
  return null;
}
