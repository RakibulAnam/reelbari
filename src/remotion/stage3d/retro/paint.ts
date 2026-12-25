import * as THREE from "three";

/**
 * The little painted textures: 64 x 64 dots each, made here once, no filter between dots. They only make a colour lighter
 * or darker (128 leaves it as it is), so one wood serves every plank whatever its paint.
 */
export const TILE = { paint: 0, wood: 1, leaf: 2, cloth: 3, ground: 4, wall: 5, metal: 6, straw: 7, water: 8, brick: 9, skin: 10, hair: 11 } as const;
const N = 64, COUNT = 12;
const hash = (x: number, y: number, k: number) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
let made: THREE.DataArrayTexture | null = null;
export function tiles(): THREE.DataArrayTexture {
  if (made) return made;
  const d = new Uint8Array(N * N * COUNT * 4);
  const draw = (t: number, f: (g: { rect: (x: number, y: number, w: number, h: number, v: number) => void; R: (i: number) => number; blot: (n: number, w: number, h: number, v: number, vary?: number) => void }) => void, grain: number) => {
    const a = new Float32Array(N * N), R = (i: number) => hash(i, t, 9);
    const rect = (x: number, y: number, w: number, h: number, v: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) a[(((y + j) | 0) & 63) * N + (((x + i) | 0) & 63)] = v; };
    const blot = (n: number, w: number, h: number, v: number, vary = 0) => { for (let i = 0; i < n; i++) rect(Math.floor(R(i * 4 + v * 7) * N), Math.floor(R(i * 4 + 1 + v * 7) * N), Math.max(1, Math.round(w * (0.5 + R(i * 4 + 2)))), Math.max(1, Math.round(h * (0.5 + R(i * 4 + 3)))), v + (R(i * 9) - 0.5) * vary); };
    f({ rect, R, blot });
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const o = (t * N * N + y * N + x) * 4, v = Math.max(0, Math.min(255, 128 + a[y * N + x] + (hash(x, y, t + 40) - 0.5) * grain)); d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; }
  };
  draw(TILE.paint, ({ blot }) => { blot(14, 9, 2, -13, 8); blot(9, 3, 8, -10); blot(12, 6, 1, 12); }, 14);
  draw(TILE.wood, ({ rect, R }) => { for (let i = 0; i < 4; i++) { rect(0, i * 16, 64, 16, (R(i) - 0.5) * 16); rect(0, i * 16, 64, 1, -58); rect(0, i * 16 + 1, 64, 1, 20); rect(Math.floor(R(i + 9) * 64), i * 16, 1, 16, -48); for (let k = 0; k < 5; k++) rect(Math.floor(R(i * 7 + k + 20) * 64), i * 16 + 3 + Math.floor(R(i * 5 + k + 60) * 12), 8 + Math.floor(R(i + k + 90) * 18), 1, k % 2 ? 18 : -26); } }, 12);
  draw(TILE.leaf, ({ rect, R }) => { for (let i = 0; i < 90; i++) { const x = Math.floor(R(i) * 64), y = Math.floor(R(i + 100) * 64), v = (R(i + 200) - 0.55) * 80; rect(x, y, 5, 2, v); rect(x + 1, y - 1, 3, 1, v + 16); rect(x + 1, y + 2, 3, 1, v - 14); } }, 10);
  draw(TILE.cloth, ({ rect, R }) => { for (let i = 0; i < 9; i++) { const x = i * 7 + Math.floor(R(i) * 3), y = Math.floor(R(i + 30) * 64), h = 22 + Math.floor(R(i + 50) * 34); rect(x, y, 2, h, -22); rect(x + 2, y + 3, 1, h - 6, 13); } }, 12);
  draw(TILE.ground, ({ blot }) => { blot(46, 5, 2, -17, 14); blot(34, 4, 2, 15, 8); blot(16, 2, 1, -32); }, 16);
  draw(TILE.wall, ({ rect, blot, R }) => { blot(10, 14, 7, -12, 10); blot(8, 12, 5, 10); for (let i = 0; i < 9; i++) { const x = Math.floor(R(i + 20) * 64), y = Math.floor(R(i + 40) * 64); rect(x, y, 2, 10 + Math.floor(R(i + 55) * 18), -13); rect(x + 2, y + 2, 1, 7, 9); } for (let i = 0; i < 4; i++) rect(Math.floor(R(i + 70) * 64), Math.floor(R(i + 80) * 64), 1, 4 + Math.floor(R(i + 90) * 9), -20); }, 12);
  // under the plaster; look.ts lets it show here and there
  draw(TILE.brick, ({ rect, R }) => { rect(0, 0, 64, 64, -46); for (let r = 0; r < 16; r++) for (let k = 0; k < 8; k++) rect(k * 8 + (r % 2 ? 4 : 0), r * 4, 7, 3, -22 + R(r * 8 + k) * 22); }, 10);
  draw(TILE.metal, ({ rect }) => { for (let i = 0; i < 8; i++) { rect(i * 8, 0, 4, 64, 15); rect(i * 8 + 4, 0, 3, 64, -12); rect(i * 8 + 7, 0, 1, 64, -38); } rect(0, 20, 64, 1, -30); rect(0, 52, 64, 1, -30); }, 10);
  draw(TILE.straw, ({ rect, R }) => { for (let i = 0; i < 120; i++) rect(Math.floor(R(i) * 64), Math.floor(R(i + 200) * 64), 1, 5 + Math.floor(R(i + 400) * 9), (R(i + 600) - 0.55) * 66); }, 8);
  draw(TILE.water, ({ blot }) => { blot(20, 13, 3, 16, 8); blot(22, 14, 4, -18, 8); blot(16, 9, 1, 44, 10); }, 5);
  draw(TILE.skin, ({ blot }) => { blot(12, 5, 3, -5); blot(8, 4, 2, 5); }, 8);
  // strands from the crown down, lights and darks side by side
  draw(TILE.hair, ({ rect, R }) => { for (let i = 0; i < 64; i++) { let v = (R(i) - 0.5) * 74; for (let y = 0; y < 64; y += 8) { v = v * 0.7 + (R(i * 9 + y) - 0.5) * 40; rect(i, y, 1, 8, v); } } }, 6);
  const t = new THREE.DataArrayTexture(d, N, N, COUNT); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return (made = t);
}
/** which texture a coloured part gets: brown is wood, green is leaves, yellow is straw, pale grey is metal, the rest is paint */
export function tileOf(r: number, g: number, b: number): number {
  const M = Math.max(r, g, b), m = Math.min(r, g, b), c = M - m, s = M ? c / M : 0; let h = 0; if (c > 1e-4) h = M === r ? (((g - b) / c) + 6) % 6 : M === g ? (b - r) / c + 2 : (r - g) / c + 4; h *= 60;
  if (s < 0.24) return M > 0.12 && M < 0.62 ? TILE.metal : TILE.paint;
  if (h > 62 && h < 146) return TILE.leaf;
  if (h > 8 && h < 34 && M < 0.5) return TILE.wood;
  if (h >= 30 && h < 50 && M >= 0.42 && s < 0.86) return TILE.straw;
  return TILE.paint;
}
