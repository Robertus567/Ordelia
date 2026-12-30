import * as THREE from "three";
/** Keadaan skuter yang sedang berjalan; dibaca kota (mobil memberi jalan) dan kamera. */
export const RIDE = { on: false, p: new THREE.Vector3(), yaw: 0, roll: 0, bob: 0 };
