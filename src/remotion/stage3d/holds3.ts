import * as THREE from "three";
import { floodAt, heightAt, isFlood, normalAt, type Force, type WorldFull, type WorldSurface } from "../world";
import { worldOf } from "../stage/carry";
import type { Look3 } from "./look3";
import { disasters3 } from "./disaster3";
import { grounded } from "./surface3";
import { D0, METRE } from "./space3";
import { EAVE, knobsAt } from "../stage/holds";

/**
 * What carries people, as forms of the look: the rock, the ladder, the rope, the edge, the deck with its rail, the board
 * under a surfer, and the flood that comes down a street. The same numbers of the world block as the 2D styles draw
 * (stage/holds.tsx), so a hand is on the rock it holds. Seas, breakers, dunes, slopes and stairs are nets: surface3.ts.
 */
const MAT: Record<string, string> = { rock: "#8f8a82", brick: "#a8624a", concrete: "#aeb0ae", ladder: "#b08a55", bark: "#7a5a3c", bar: "#7f8a96", wood: "#a5703a", metal: "#7f8a96", ice: "#bfe0ee", snow: "#eaf2f7", sand: "#d9b878", grass: "#7ba05b", rope: "#c9a873", tiles: "#b5a99a", plaster: "#d9cdb8" };
type P3 = readonly [number, number, number];
const v3 = (p: P3) => new THREE.Vector3(p[0] * METRE, p[1] * METRE, p[2] * METRE - D0);
const r = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
type Forms = { look: Look3; form: (key: string, make: () => THREE.Object3D) => THREE.Object3D; add: (o: THREE.Object3D) => unknown };

/** a box between two corners, metres; `cut`: how many cells a metre, so that a look can press it */
function block(look: Look3, a: P3, b: P3, col: string, seed: number, rough = 0): THREE.Mesh {
  const w = Math.abs(b[0] - a[0]), h = Math.abs(b[1] - a[1]), d = Math.abs(b[2] - a[2]), n = (l: number) => Math.max(1, Math.min(rough ? 26 : 8, Math.round(l * (rough ? 2.4 : 1)))), g = new THREE.BoxGeometry(w * METRE, h * METRE, d * METRE, n(w), n(h), n(d)), p = g.getAttribute("position");
  // a rock face is broken: every point of it goes in a little, never out over the hold
  if (rough) { for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.round(y * 3) * 13 + Math.round(z * 3) * 7 + Math.round(x * 3) * 3, q = r(k, seed) * rough * METRE; p.setXYZ(i, x - Math.sign(x) * (Math.abs(Math.abs(x) - (w * METRE) / 2) < 1e-3 ? q : 0), y, z - Math.sign(z) * (Math.abs(Math.abs(z) - (d * METRE) / 2) < 1e-3 ? q * 2.2 : 0)); } g.computeVertexNormals(); }
  const m = grounded(look, g, col, look.material("ground"), seed, rough ? 1.2 : 0.4); m.castShadow = true; m.position.copy(v3([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])); return m;
}
/** a bar through points, metres */
function rod(look: Look3, pts: readonly P3[], thick: number, col: string, seed: number): THREE.Mesh {
  const c = new THREE.CatmullRomCurve3(pts.map(v3), false, "centripetal"), g = new THREE.TubeGeometry(c, Math.max(2, Math.min(40, pts.length * 3)), (thick / 2) * METRE, 8, false), m = grounded(look, g, col, look.material("ground"), seed, 0.2); m.castShadow = true; return m;
}
const group = (...o: THREE.Object3D[]) => { const g = new THREE.Group(); o.forEach((q) => g.add(q)); return g; };

function made(look: Look3, s: WorldSurface): THREE.Object3D | null {
  const c = MAT[s.mat] ?? MAT.rock, a = s.from ?? [0, 0], b = s.to ?? [a[0], a[1] + 6], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]), d = s.dir ?? 1, x = a[0];
  // a step ladder that stands by itself, and the limb of a tree somebody hangs from (as in stage/holds.tsx)
  if (s.kind === "wall" && s.mat === "ladder" && Math.abs(b[0] - a[0]) > 0.15) { const top = b[0], far = 2 * top - x, at = (u: number): [number, number] => [x + (top - x) * u, lo + (hi - lo) * u]; return group(...[-0.26, 0.26].flatMap((z) => [rod(look, [[x, lo, z], [top, hi, z * 0.8]], 0.08, c, 3), rod(look, [[top + 0.05, hi - 0.05, z * 0.8], [far, lo, z]], 0.06, "#8a6a40", 4)]), ...Array.from({ length: 6 }, (_, i) => { const [sx, sy] = at((i + 1) / 7); return block(look, [sx - 0.03, sy - 0.03, -0.24], [sx + 0.13, sy, 0.24], c, i); }), block(look, [top - 0.1, hi - 0.05, -0.24], [top + 0.16, hi, 0.24], c, 9)); }
  if (s.kind === "flat" && s.mat === "bar") { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]); return group(rod(look, [[x0, lo - 0.04, 0], [x1, lo - 0.04, 0]], 0.045, c, 1), ...[x0 + 0.1, x1 - 0.1].map((x) => rod(look, [[x, lo, 0], [x, lo + 4, 0]], 0.025, c, 1))); }
  if (s.kind === "flat" && s.mat === "bark") { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), [r0, r1] = (x0 + x1) / 2 < 0 ? [x1, x0] : [x0, x1], e = Math.sign(r0 - r1); return group(rod(look, [[r0 + e * 1.7, lo - 0.85, -0.2], [r0 + e * 0.6, lo - 0.35, -0.15], [r0, lo - 0.12, -0.05], [(r0 + r1) / 2, lo - 0.07, 0], [r1, lo - 0.02, 0]], 0.14, c, 4), ...Array.from({ length: 6 }, (_, i) => { const m = grounded(look, new THREE.IcosahedronGeometry((0.17 + 0.09 * r(i, 1)) * METRE, 2), i % 2 ? "#5d8f4e" : "#6fa35a", look.material("ground"), i, 0.8); m.position.copy(v3([r1 + e * (i * 0.16 - 0.2), lo + 0.12 + 0.16 * r(i, 3), 0.05])); m.castShadow = true; return m; })); }
  if (s.kind === "wall") {
    if (s.mat === "ladder") { const n = Math.floor((hi - lo - 0.3) / 0.3); return group(...[-0.23, 0.23].map((z) => rod(look, [[x + d * 0.04, lo, z], [x + d * 0.04, hi, z]], 0.075, c, 3)), ...Array.from({ length: n }, (_, i) => rod(look, [[x, lo + 0.28 + i * 0.3, -0.23], [x, lo + 0.28 + i * 0.3, 0.23]], 0.055, c, i)), block(look, [x + d * 0.34, lo, -5], [x + d * 7, hi - 0.4, 1.1], MAT.plaster, 5)); }
    if (s.mat === "bark") return group(rod(look, [[x + d * 0.24, lo - 0.2, 0], [x + d * 0.22, (lo + hi) / 2, 0], [x + d * 0.2, hi, 0]], 0.46, c, 4), ...Array.from({ length: 6 }, (_, i) => { const m = grounded(look, new THREE.IcosahedronGeometry((0.8 + 0.4 * r(i, 1)) * METRE, 3), i % 2 ? "#5d8f4e" : "#6fa35a", look.material("ground"), i, 0.8); m.position.copy(v3([x + d * 0.2 + (r(i, 2) - 0.5) * 2.4, hi + 0.2 + r(i, 3) * 1.2, (r(i, 4) - 0.5) * 2])); m.castShadow = true; return m; }));
    return block(look, [x, lo - 1, -6], [x + d * 9, hi, 0.62], c, 6, s.mat === "rock" || s.mat === "ice" ? 0.05 : 0.012);
  }
  if (s.kind === "flat") { if (s.id === "ground" || !s.from || a[1] < 0.6) return null; const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]); return group(block(look, [x0, lo - 0.28, -5], [x1, lo, 0.62], c, 7), block(look, [x0 + EAVE, 0, -5], [x1, lo - 0.28, 0.5], MAT.plaster, 8)); }
  if (s.kind === "deck") {
    // made round its own middle at height 0: it is moved and tilted whole
    const X = 4.6, zb = -2.7, zf = 2.3, g = new THREE.Group(), pale = "#e6dcc6"; for (let i = 0; i < 11; i++) { const z = zb + ((zf - zb) * i) / 11; g.add(block(look, [-X, -0.14, z + 0.01], [X, -r(i, 5) * 0.012, z + (zf - zb) / 11 - 0.01], i % 2 ? c : "#b37d46", i)); } g.add(block(look, [-X * 0.97, -2.6, zb], [X * 0.97, -0.14, zf - 0.05], "#6d4a2c", 9));
    for (const [z0, x0, z1, x1] of [[zb, -X, zb, X], [zb, -X, zf, -X], [zb, X, zf, X]]) { for (let i = 0; i <= 5; i++) { const x2 = x0 + ((x1 - x0) * i) / 5, z = z0 + ((z1 - z0) * i) / 5; g.add(rod(look, [[x2, 0, z], [x2, 1, z]], 0.075, pale, i)); } for (const h of [0.52, 1]) g.add(rod(look, [[x0, h, z0], [x1, h, z1]], h === 1 ? 0.1 : 0.055, h === 1 ? c : pale, 2)); }
    // (its points were laid from the play line: back to its own middle)
    const w = new THREE.Group(); g.position.z = D0; w.add(g); return w;
  }
  return null;
}

/** the water of a front, metres deep at every point; `at` moves it */
function floodNet(look: Look3, f: Force): THREE.Mesh {
  const nx = 90, nz = 26, g = new THREE.PlaneGeometry(1, 1, nx, nz).rotateX(-Math.PI / 2), m = grounded(look, g, f.carries?.surface?.mat === "mud" || f.carries?.debris?.length ? "#85683f" : "#3a86a8", look.material(f.carries?.surface?.mat || !f.carries?.debris?.length ? "water" : "ground"), 3, 0.6); m.frustumCulled = false; m.userData.n = [nx, nz]; return m;
}
function flow(m: THREE.Mesh, f: Force, sec: number): void {
  const [nx, nz] = m.userData.n as [number, number], p = m.geometry.getAttribute("position") as THREE.BufferAttribute, C = m.geometry.getAttribute("color") as THREE.BufferAttribute, base = (m.userData.c ??= new THREE.Color(C.getX(0), C.getY(0), C.getZ(0))) as THREE.Color, foam = new THREE.Color(f.carries?.debris?.length ? "#cdbb98" : "#eef6f6"), c = new THREE.Color();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = (i / nx) * 2 - 1, x = 22 * u * (0.5 + 0.5 * u * u), v = j / nz, /* (it goes on behind the lens: its near end is never in the picture) */ z = v < 0.86 ? -19 + (30 * v) / 0.86 : 11 + 40 * ((v - 0.86) / 0.14) ** 1.5, y = floodAt(f, [x, 0, z], sec), run = Math.sin(x * 1.1 + sec * 3.2 + z * 0.7) * 0.6 + Math.sin(x * 2.3 - sec * 2.1 + z * 1.9) * 0.4, q = j * (nx + 1) + i;
    // a front has a nose of foam; before it the net lies under the street
    const h = y > 0 ? y + run * Math.min(0.16, y * 0.12) : -0.35, edge = y > 0 && y < f.size * 0.5 ? 1 - y / (f.size * 0.5) : 0; p.setXYZ(q, x * METRE, h * METRE, z * METRE - D0); c.copy(base).lerp(foam, Math.min(0.9, edge * 0.9 + Math.max(0, run - 0.72) * 1.6)); C.setXYZ(q, c.r, c.g, c.b);
  }
  p.needsUpdate = C.needsUpdate = true; m.geometry.computeVertexNormals();
}

/** what lies round everything as this lens sees it: the deep, the dark, or air (null) */
export const deepOf = (now: WorldFull | undefined, eyeY: number): "water" | "vacuum" | null => (!now ? null : now.medium.kind === "vacuum" ? "vacuum" : now.medium.kind === "water" || (now.border !== undefined && eyeY < (now.border - 0.2) * METRE) ? "water" : null);
const skies = new Map<string, THREE.Texture>();
/** light from above that is lost in the depth; or black, with its stars */
export function deepSky(kind: "water" | "vacuum"): THREE.Texture {
  const had = skies.get(kind); if (had) return had; const w = 540, h = 960, d = new Uint8Array(w * h * 4), top = [96, 178, 200], mid = [38, 116, 148], low = [10, 44, 70];
  for (let y = 0; y < h; y++) { const v = 1 - y / (h - 1), c = [0, 1, 2].map((i) => (v < 0.45 ? top[i] + ((mid[i] - top[i]) * v) / 0.45 : mid[i] + ((low[i] - mid[i]) * (v - 0.45)) / 0.55)); for (let x = 0; x < w; x++) { const q = (y * w + x) * 4; for (let i = 0; i < 3; i++) d[q + i] = kind === "water" ? c[i] : [5, 7, 15][i]; d[q + 3] = 255; } }
  if (kind === "vacuum") for (let i = 0; i < 260; i++) { const x = 2 + Math.floor(r(i, 1) * (w - 5)), y = 2 + Math.floor(r(i, 2) * (h - 5)), k = 120 + 135 * r(i, 3); for (const [a, b] of i % 11 ? [[0, 0]] : [[0, 0], [1, 0], [0, 1], [1, 1]]) { const q = ((y + b) * w + x + a) * 4; d[q] = d[q + 1] = k; d[q + 2] = Math.min(255, k + 18); } }
  const t = new THREE.DataTexture(d, w, h); t.colorSpace = THREE.SRGBColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; skies.set(kind, t); return t;
}
/** what has to be modelled besides what the block names: the water under a ship, the bed of a sea, the ground of a moon */
export function besides(now: WorldFull | undefined, sf: { pl: { shot: object } }, /** the place lays its own ground */ told = false): WorldFull | undefined {
  if (!now) return now; const ground = worldOf(sf.pl.shot)?.place?.ground, add: WorldSurface[] = [], deck = now.surfaces.find((s) => s.kind === "deck"), dark = now.medium.kind === "water" || now.medium.kind === "vacuum";
  if (dark && !told && ground && !/^(?:none|water|cloud)$/.test(ground) && !now.surfaces.some((s) => s.id === "ground" && s.kind !== "flat")) add.push({ id: "bed", kind: "dunes", mat: ground, grip: 0.5, A: 0.35, L: 11, from: [-1e4, -0.3], to: [1e4, -0.3] });
  if (!dark && now.border !== undefined && !now.surfaces.some((s) => s.kind === "waves" || s.kind === "breaker")) add.push({ id: "calm", kind: "waves", mat: "water", grip: 0.2, A: deck ? Math.max(0.3, (deck.A ?? 0.6) * 0.6) : 0.06, L: deck?.L ?? 6, from: [-1e4, now.border], to: [1e4, now.border] });
  return add.length ? { ...now, surfaces: [...add, ...now.surfaces] } : now;
}

export function holds3(e: Forms, now: WorldFull, has: (w: string) => boolean, eye?: readonly number[]): void {
  const { look } = e; disasters3(e, now, eye);
  for (const s of now.surfaces) {
    if (s.id.startsWith("piece.") || has(s.id) || s.mat === "dam" || s.mat === "hill") continue;
    if (s.kind === "rope") { const a = s.from ?? [-5, 3], b = s.to ?? [5, 3], up = Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) * 0.35, o = group(rod(look, Array.from({ length: 11 }, (_, i) => { const u = i / 10, x = a[0] + (b[0] - a[0]) * u; return [x, up ? a[1] + (b[1] - a[1]) * u : heightAt(s, x, 0, now.sec), 0] as P3; }), 0.05, MAT.rope, 2), ...(up ? [] : [a, b].map(([x, y]) => rod(look, [[x, Math.min(0, y - 1), 0], [x, y + 0.15, 0]], 0.14, MAT.wood, 3)))); o.userData.once = true; e.add(o); continue; }
    if (!/^(?:wall|flat|deck)$/.test(s.kind)) continue; const key = `hold|${s.id}|${s.kind}|${s.mat}|${s.from}|${s.to}|${s.dir}`; const o = e.form(key, () => made(look, s) ?? new THREE.Group());
    if (s.kind === "deck") { const y0 = heightAt(s, 0, 0, now.sec), y1 = heightAt(s, 1, 0, now.sec); o.position.set(0, y0 * METRE, -D0); o.rotation.z = Math.atan(y1 - y0); } e.add(o);
  }
  { const l = knobsAt(now); if (l.length) e.add(e.form(`knobs|${l.length}|${l[0].at.map((v) => v.toFixed(2))}|${l[l.length - 1].at.map((v) => v.toFixed(2))}`, () => group(...l.map((q, i) => { const m = grounded(look, new THREE.IcosahedronGeometry(1, 2), MAT[q.mat] ?? MAT.rock, look.material("ground"), i, 0.8); m.scale.set(0.085 * METRE, 0.05 * METRE, q.w * METRE); m.position.copy(v3([q.at[0], q.at[1] - 0.05, q.at[2]])); m.castShadow = true; return m; })))); }
  for (const { f, k } of now.forces) if (isFlood(f) && k > 0 && f.carries?.surface?.kind !== "breaker") { const o = e.form(`flood|${f.id}`, () => floodNet(look, f)) as THREE.Mesh; flow(o, f, now.sec); e.add(o); }
  for (const [who, q] of Object.entries(now.supports)) {
    if (has("board") && !q.s.board) continue;
    const on = now.surfaces.find((s) => s.id === q.s.on); /* (nobody stands or lies on the sea without one) */ if (!on || !(q.s.by === "feet" && (q.s.move === "glide" || q.s.move === "still" && on.kind !== "slope") || q.s.by === "belly" && on.kind !== "slope") || !/^(?:breaker|waves|slope)$/.test(on.kind)) continue;
    const snow = on.kind === "slope", m = normalAt(on, q.at[0], q.at[2], now.sec), d = Math.sin(((q.free?.yaw ?? 90) * Math.PI) / 180) < 0 ? -1 : 1, o = e.form(`board|${who}|${snow}`, () => { const g = new THREE.SphereGeometry(1, 28, 12), b = grounded(look, g, "#fff1d2", look.material("ground"), 4, 0.2), l = grounded(look, new THREE.BoxGeometry(1.7, 0.4, 0.13), "#e0523f", look.material("ground"), 5, 0.1); l.position.y = 0.9; b.add(l); b.castShadow = true; return b; });
    o.scale.set((snow ? 0.75 : 1.02) * METRE, 0.035 * METRE, (snow ? 0.13 : 0.27) * METRE); { const h = q.s.by === "belly" ? -0.13 : 0.01; o.position.copy(v3([q.at[0] + m[0] * h, q.at[1] + m[1] * h, q.at[2]])); } o.rotation.set(0, 0, Math.atan2(-m[0] * d, m[1]) * d); e.add(o);
  }
}
