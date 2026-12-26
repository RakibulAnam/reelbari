import React from "react";
import { heightAt, normalAt, type WorldFull, type WorldSurface } from "../world";
import { restyle, type Paint } from "./restyle";
import type { P3 } from "./cam";
import { fromMetres } from "./room";

/**
 * WHAT CARRIES PEOPLE, DRAWN: the rock, the ladder, the rope, the edge, the deck with its rail, the slope and the stair of
 * the world block, through this frame's lens, in the style's own pen (its place painter). The very numbers the bodies are placed by
 * (world/surface.ts) are the numbers these are drawn by, so a hand is on the rock it holds. Water is not here: styles/matter.tsx.
 */
type Pt = { x: number; y: number; k: number };
export type HoldProps = { now: WorldFull; to: (p: P3) => { x: number; y: number; z: number; k: number }; pen?: Paint; dark: boolean; uid: string; /** what is on set already under that name */ has?: (word: string) => boolean };
const MAT: Record<string, string> = { rock: "#8f8a82", brick: "#a8624a", concrete: "#aeb0ae", ladder: "#b08a55", bark: "#7a5a3c", bar: "#7f8a96", wood: "#a87c4f", metal: "#7f8a96", ice: "#bfe0ee", snow: "#eaf2f7", sand: "#d9b878", grass: "#7ba05b", earth: "#8b6a4a", rope: "#c9a873", tiles: "#b5a99a", glass: "#a9c9d6", plaster: "#d9cdb8", cloth: "#4a5f9a" };
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** darker below 0, lighter above */
const tone = (h: string, by: number) => `#${hex(h).map((v) => Math.round(by < 0 ? v * (1 + by) : v + (255 - v) * by).toString(16).padStart(2, "0")).join("")}`;
const r = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };
/** how far an edge stands out over the wall under it: whoever hangs there has room to swing */
export const EAVE = 0.72;
const f1 = (v: number) => v.toFixed(1);

/** null: nothing of it is to be drawn here */
export function holdsOf(p: HoldProps): React.ReactNode | null {
  const out: React.ReactNode[] = [], near = 0.25;
  // a point behind the lens is brought before it: a quad that begins at our feet ends at the edge of the picture and not nowhere
  const raw = (x: number, y: number, z: number) => p.to(fromMetres([x, y, z]));
  const line = (q: P3[], close: boolean): string => {
    const all = q.map((a) => ({ a, z: raw(...a).z })), n = all.length, pts: Pt[] = [];
    for (let i = 0; i < n; i++) { const A = all[i], B = all[(i + 1) % n]; if (A.z >= near) pts.push(raw(...A.a)); if ((close || i < n - 1) && (A.z >= near) !== (B.z >= near)) { const u = (near - A.z) / (B.z - A.z), m = [0, 1, 2].map((j) => A.a[j] + (B.a[j] - A.a[j]) * u) as P3, s = raw(...m); pts.push(s.z > 0.05 ? s : raw(...(A.z >= near ? A.a : B.a))); } }
    return pts.length < 2 ? "" : `M${pts.map((s) => `${f1(Math.max(-9e3, Math.min(9e3, s.x)))} ${f1(Math.max(-9e3, Math.min(9e3, s.y)))}`).join("L")}${close ? "Z" : ""}`;
  };
  const face = (key: string, q: P3[], fill: string) => { const d = line(q, true); if (d) out.push(<path key={key} d={d} fill={fill} />); };
  const bar = (key: string, q: P3[], wide: number, color: string) => { const d = line(q, false), s = q.map((a) => raw(...a)).filter((a) => a.z > near), k = s.length ? Math.max(...s.map((a) => a.k)) * 3.14 : 0; if (d && k) out.push(<path key={key} d={d} fill="none" stroke={color} strokeWidth={f1(Math.max(2, Math.min(60, wide * k)))} strokeLinecap="round" strokeLinejoin="round" />); };
  const one = (s: WorldSurface) => {
    const id = s.id, sec = p.now.sec, c = MAT[s.mat] ?? MAT.rock, a = s.from ?? [0, 0], b = s.to ?? [a[0] + (s.kind === "wall" ? 0 : 6), a[1] + (s.kind === "wall" ? 6 : 0)], lo = Math.min(a[1], b[1]), hi = Math.max(a[1], b[1]);
    const upright = s.kind === "wall" || (s.kind === "rope" && Math.abs(b[0] - a[0]) < Math.abs(b[1] - a[1]) * 0.35);
    if (s.mat === "dam" || s.mat === "hill") return; // (styles/matter.tsx)
    // a step ladder stands by itself: two flights of rungs that lean on each other (its climbing side is the surface)
    if (s.kind === "wall" && s.mat === "ladder" && Math.abs(b[0] - a[0]) > 0.15) { const top = b[0], foot = a[0], far = 2 * top - foot; for (const z of [-0.26, 0.26]) bar(`${id}g${z}`, [[top + 0.05, hi - 0.06, z * 0.8], [far, lo, z]], 0.06, tone(c, -0.35)); bar(`${id}h`, [[foot + (top - foot) * 0.42, hi * 0.42, 0.2], [far - (far - top) * 0.42, hi * 0.42, 0.2]], 0.03, tone(c, -0.35)); for (let i = 1; i <= 6; i++) { const u = i / 7, x = foot + (top - foot) * u, y = lo + (hi - lo) * u; face(`${id}s${i}`, [[x - 0.03, y, -0.24], [x + 0.13, y, -0.24], [x + 0.13, y, 0.26], [x - 0.03, y, 0.26]], tone(c, 0.2)); bar(`${id}n${i}`, [[x - 0.03, y, 0.26], [x + 0.13, y, 0.26]], 0.04, tone(c, -0.12)); } for (const z of [-0.26, 0.26]) bar(`${id}r${z}`, [[foot, lo, z], [top, hi, z * 0.8]], 0.075, z < 0 ? tone(c, -0.2) : c); face(`${id}p`, [[top - 0.1, hi, -0.24], [top + 0.16, hi, -0.24], [top + 0.16, hi, 0.26], [top - 0.1, hi, 0.26]], tone(c, 0.25)); bar(`${id}q`, [[top - 0.1, hi - 0.02, 0.26], [top + 0.16, hi - 0.02, 0.26]], 0.07, c); return; }
    // the limb of a tree somebody hangs from: thick where it leaves the trunk, twigs and leaves at its end
    // (a bar to hang from: straight, on two stays that go up out of the picture)
    if (s.kind === "flat" && s.mat === "bar") { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]); for (const x of [x0 + 0.1, x1 - 0.1]) bar(`${id}s${f1(x)}`, [[x, lo, 0], [x, lo + 4, 0]], 0.05, tone(c, -0.25)); bar(`${id}b`, [[x0, lo - 0.04, 0], [x1, lo - 0.04, 0]], 0.09, c); return; }
    if (s.kind === "flat" && s.mat === "bark") { const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), left = (x0 + x1) / 2 < 0, [r0, r1] = left ? [x1, x0] : [x0, x1], e = Math.sign(r0 - r1); face(`${id}l`, [[r0 + e * 1.6, lo - 0.95, -0.1], [r0 + e * 0.5, lo - 0.42, -0.1], [r0, lo - 0.2, 0], [(r0 + r1) / 2, lo - 0.13, 0], [r1, lo - 0.06, 0], [r1, lo, 0], [(r0 + r1) / 2, lo, 0], [r0, lo + 0.02, 0], [r0 + e * 0.5, lo - 0.14, -0.1], [r0 + e * 1.6, lo - 0.6, -0.1]], c); for (let i = 0; i < 6; i++) { const q = raw(r1 + e * (i * 0.16 - 0.2), lo + 0.12 + 0.16 * r(i, 3), 0.05); if (q.z > near) out.push(<circle key={`${id}c${i}`} cx={f1(q.x)} cy={f1(q.y)} r={f1(q.k * 3.14 * (0.17 + 0.09 * r(i, 6)))} fill={tone("#5d8f4e", i % 2 ? -0.1 : 0.1)} />); } return; }
    if (s.kind === "wall") {
      const d = s.dir ?? 1, at = (y: number) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1), thin = s.mat === "ladder" ? 0.09 : s.mat === "bark" ? 0.46 : 9, back = s.mat === "ladder" ? 0.34 : 0;
      if (back) { const w = MAT.plaster; face(`${id}w`, [[at(lo) + d * back, lo, 1.1], [at(hi) + d * back, hi - 0.5, 1.1], [at(hi) + d * 9, hi - 0.5, 1.1], [at(lo) + d * 9, lo, 1.1]], w); face(`${id}v`, [[at(lo) + d * back, lo, 1.1], [at(hi) + d * back, hi - 0.5, 1.1], [at(hi) + d * back, hi - 0.5, -5], [at(lo) + d * back, lo, -5]], tone(w, -0.16)); }
      if (s.mat === "ladder") { for (const z of [-0.23, 0.23]) bar(`${id}r${z}`, [[at(lo) + d * 0.04, lo, z], [at(hi) + d * 0.04, hi, z]], 0.07, z < 0 ? tone(c, -0.25) : c); for (let y = lo + 0.28, i = 0; y < hi; y += 0.3, i++) bar(`${id}s${i}`, [[at(y), y, -0.23], [at(y), y, 0.23]], 0.055, tone(c, -0.1)); return; }
      if (s.mat === "bark") { face(`${id}t`, [[at(lo) - d * 0.05, lo, 0.05], [at(hi), hi, 0.05], [at(hi) + d * thin * 0.7, hi, 0.05], [at(lo) + d * (thin + 0.1), lo, 0.05]], c); for (let i = 0; i < 14; i++) { const y = lo + ((i + 0.5) * (hi - lo)) / 14, x = at(y) + d * thin * (0.15 + 0.5 * r(i, 2)); bar(`${id}b${i}`, [[x, y, 0.06], [x + 0.02, y + 0.25, 0.06]], 0.025, tone(c, -0.3)); } for (let i = 0; i < 7; i++) { const q = raw(at(hi) + d * 0.2 + (r(i, 4) - 0.5) * 2.6, hi + 0.2 + r(i, 5) * 1.3, -0.1); if (q.z > near) out.push(<circle key={`${id}l${i}`} cx={f1(q.x)} cy={f1(q.y)} r={f1(q.k * 3.14 * (0.8 + 0.5 * r(i, 6)))} fill={tone("#5d8f4e", i % 2 ? -0.1 : 0.08)} />); } return; }
      // solid rock or masonry: the side he is on, and the front of it, broken along its edge by less than a finger's breadth where a hand is
      const step = s.mat === "brick" ? 0.5 : 0.72, n = Math.min(60, Math.ceil((hi - lo) / step)), edge = (i: number, z: number) => at(lo + ((hi - lo) * i) / n) + d * (i % n ? 0.05 * r(i, z) : 0), row = (z: number, k: number): P3[] => Array.from({ length: n + 1 }, (_, i) => [edge(i, k), lo + ((hi - lo) * i) / n, z]);
      const front = row(0.62, 1), rear = row(-6, 3); for (let i = 0; i < n; i++) face(`${id}q${i}`, [front[i], front[i + 1], rear[i + 1], rear[i]], tone(c, -0.2));
      for (let i = 0; i < n; i++) if (i % 2) bar(`${id}j${i}`, [[edge(i, 1), lo + ((hi - lo) * i) / n, 0.4 - 1.5 * r(i, 21)], [edge(i, 2), lo + ((hi - lo) * (i + 0.3)) / n, -1.6 - 2 * r(i, 22)]], 0.03, tone(c, -0.42));
      face(`${id}top`, [[at(hi), hi, 0.62], [at(hi) + d * thin, hi, 0.62], [at(hi) + d * thin, hi, -6], [at(hi), hi, -6]], tone(c, 0.25));
      face(`${id}f`, [...front, [at(hi) + d * thin, hi, 0.62], [at(lo) + d * thin, lo, 0.62]], c);
      for (let i = 0; i < n * 2; i++) { const y = lo + (hi - lo) * r(i, 11), x = at(y) + d * (0.25 + 3.4 * r(i, 12)), w = 0.25 + 0.8 * r(i, 13); if (s.mat === "brick") bar(`${id}k${i}`, [[x, Math.round(y / 0.25) * 0.25, 0.63], [x + d * w, Math.round(y / 0.25) * 0.25, 0.63]], 0.02, tone(c, -0.28)); else if (i % 3) bar(`${id}k${i}`, [[x, y, 0.63], [x + d * w * 0.4, y - 0.14, 0.63], [x + d * w, y - 0.05 - 0.3 * r(i, 14), 0.63]], 0.028, tone(c, -0.34)); else face(`${id}k${i}`, [[x, y, 0.63], [x + d * w, y + 0.1, 0.63], [x + d * w * 0.8, y - 0.35, 0.63], [x + d * 0.1, y - 0.22, 0.63]], tone(c, i % 2 ? -0.1 : 0.13)); }
      return;
    }
    if (s.kind === "rope") {
      const n = 24, q: P3[] = Array.from({ length: n + 1 }, (_, i) => { const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; return upright ? [x, y, 0] : [x, heightAt(s, x, 0, sec), 0]; });
      if (!upright) for (const [x, y] of [a, b]) bar(`${id}p${x}`, [[x, Math.min(0, y - 1), 0], [x, y + 0.12, 0]], 0.13, MAT.wood);
      bar(`${id}r`, q, 0.045, tone(c, -0.3)); bar(`${id}i`, q, 0.024, tone(c, 0.2)); return;
    }
    // the water of a pond or a river behind the people on foot (compiled from the story, stage/moves.ts)
    if (s.kind === "flat" && s.mat === "water") { const w = "#5fa8c9", e = (i: number) => 0.12 * Math.sin(i * 1.7) ; const front: P3[] = Array.from({ length: 13 }, (_, i) => [-6 + i, 0.02, -1.45 + e(i)] as P3), rear: P3[] = Array.from({ length: 13 }, (_, i) => [6 - i, 0.02, -4.6 + e(i + 3) * 0.6] as P3); face(`${id}w`, [...front, ...rear], w); bar(`${id}e`, front, 0.05, tone(w, 0.45)); for (let i = 0; i < 9; i++) { const x = -3.2 + r(i, 3) * 6.4 + 0.12 * Math.sin(sec * 1.3 + i), z = -4.2 + 2.4 * r(i, 5), l = 0.25 + 0.4 * r(i, 7); bar(`${id}r${i}`, [[x, 0.03, z], [x + l, 0.03, z]], 0.028, tone(w, 0.4)); } return; }
    if (s.kind === "flat") {
      // the floor of the set is the set's own; only what ends in the air is drawn here
      if (id === "ground" || !s.from || a[1] < 0.6) return; const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), wall = tone(c, 0.2);
      face(`${id}s`, [[x0 + EAVE, 0, 0.5], [x0 + EAVE, lo, 0.5], [x0 + EAVE, lo, -5], [x0 + EAVE, 0, -5]], tone(wall, -0.22)); face(`${id}f`, [[x0 + EAVE, 0, 0.5], [x0 + EAVE, lo, 0.5], [x1, lo, 0.5], [x1, 0, 0.5]], wall);
      face(`${id}t`, [[x0, lo, 0.62], [x1, lo, 0.62], [x1, lo, -5], [x0, lo, -5]], tone(c, 0.35)); face(`${id}u`, [[x0, lo - 0.28, 0.62], [x0, lo, 0.62], [x0, lo, -5], [x0, lo - 0.28, -5]], tone(c, -0.3)); face(`${id}e`, [[x0, lo - 0.28, 0.62], [x0, lo, 0.62], [x1, lo, 0.62], [x1, lo - 0.28, 0.62]], tone(c, -0.08)); return;
    }
    if (s.kind === "deck") {
      const X = 4.6, zb = -2.7, zf = 2.3, y = (x: number, z: number) => heightAt(s, x, z, sec), wood = MAT.wood, up = (x: number, z: number, h: number): P3 => [x, y(x, z) + h, z], rail = (z0: number, x0: number, z1: number, x1: number, key: string) => { const n = 6; for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n, z = z0 + ((z1 - z0) * i) / n; bar(`${key}p${i}`, [up(x, z, 0), up(x, z, 1)], 0.07, tone(wood, 0.55)); } for (const h of [0.52, 1]) bar(`${key}b${h}`, [up(x0, z0, h), up(x1, z1, h)], h === 1 ? 0.1 : 0.05, tone(wood, h === 1 ? 0.12 : 0.55)); };
      face(`${id}h`, [up(-X, zf, 0), up(X, zf, 0), up(X * 0.94, zf, -2.6), up(-X * 0.94, zf, -2.6)], tone(wood, -0.35)); face(`${id}t`, [up(-X, zf, 0), up(X, zf, 0), up(X, zb, 0), up(-X, zb, 0)], tone(wood, 0.12));
      for (let i = 1; i < 12; i++) { const z = zb + ((zf - zb) * i) / 12; bar(`${id}l${i}`, [up(-X, z, 0), up(X, z, 0)], 0.022, tone(wood, -0.28)); }
      rail(zb, -X, zb, X, `${id}a`); rail(zb, -X, zf, -X, `${id}c`); rail(zb, X, zf, X, `${id}d`); return;
    }
    if (s.kind === "slope" || s.kind === "steps" || s.kind === "dunes") {
      const land = s.kind === "dunes", x0 = land ? -30 : Math.min(a[0], b[0]) - (s.kind === "slope" ? 14 : 3), x1 = land ? 30 : Math.max(a[0], b[0]) + (s.kind === "slope" ? 14 : 3), slope = (b[1] - a[1]) / (b[0] - a[0] || 1), n = land ? 60 : s.kind === "steps" ? 160 : 12, inside = (x: number) => x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0]);
      const Y = (x: number, z: number) => (s.kind === "slope" && !inside(x) ? a[1] + (x - a[0]) * slope : heightAt(s, x, z, sec)), rows = land ? [-22, -11, -4.5, 0.9] : s.kind === "slope" ? [-9, 14] : [-2.2, 1.1];
      const prof = (z: number): P3[] => Array.from({ length: n + 1 }, (_, i) => { const x = x0 + ((x1 - x0) * i) / n; return [x, Y(x, z), z]; });
      rows.forEach((z, j) => { const q = prof(z), base = Math.min(0, a[1], b[1]) - (s.kind === "slope" ? 14 : 1.5); if (!land && j) { const w = prof(rows[0]); for (let i = 0; i < n; i++) if (s.kind === "slope" || Math.abs(q[i + 1][1] - q[i][1]) > 0.02 || i % 8 === 0) { const e = s.kind === "steps" && Math.abs(q[i + 1][1] - q[i][1]) <= 0.02 ? Math.min(n, i + 8) : i + 1; face(`${id}t${i}`, [q[i], q[e], w[e], w[i]], tone(c, s.kind === "steps" ? (e - i > 1 ? 0.18 : -0.12) : 0.06)); } } if (land || j) face(`${id}f${j}`, [...q, [x1, base, z], [x0, base, z]], tone(c, land ? 0.3 - j * 0.12 : -0.08)); }); return;
    }
    if (s.kind === "bounce") { const R = s.L ?? 0.9, q: P3[] = Array.from({ length: 21 }, (_, i) => { const x = a[0] + (i / 10 - 1) * R * 1.5; return [x, heightAt(s, x, 0, sec), 0]; }); for (const x of [-1.5, 1.5]) bar(`${id}g${x}`, [[a[0] + x * R, 0, 0], [a[0] + x * R, a[1], 0]], 0.07, MAT.metal); face(`${id}e`, [[a[0] - R * 1.5, a[1], -0.9], [a[0] + R * 1.5, a[1], -0.9], ...[...q].reverse()], tone(MAT.cloth, -0.4)); bar(`${id}r`, q, 0.06, MAT.cloth); }
  };
  for (const s of p.now.surfaces) if (!s.id.startsWith("piece.") && !p.has?.(s.id)) one(s);
  for (const q of knobsAt(p.now)) { const [x, y0, z] = q.at, y = y0 - 0.02, d = q.dir, c = MAT[q.mat] ?? MAT.rock, w = q.w; if (raw(x, y, z).z < near) continue; const lip = (k: number, h: number): P3 => [x - d * 0.075, y + h, z + w * k];
    face(`${q.key}u`, [[x, y, z - w], lip(-0.7, -0.01), lip(0.7, -0.01), [x, y, z + w], [x, y - 0.1, z + w * 0.6], [x, y - 0.12, z - w * 0.5]], tone(c, -0.45)); face(`${q.key}t`, [[x + d * 0.03, y + 0.015, z - w], lip(-0.7, 0), lip(0.7, 0), [x + d * 0.03, y + 0.015, z + w]], tone(c, 0.18)); }
  // whoever stands on moving water or slides down a slope has a board under the feet
  for (const [who, q] of Object.entries(p.now.supports)) {
    const on = p.now.surfaces.find((s) => s.id === q.s.on); /* (nobody stands or lies on the sea without one) */ if (!on || !(q.s.by === "feet" && (q.s.move === "glide" || q.s.move === "still" && on.kind !== "slope") || q.s.by === "belly" && on.kind !== "slope") || !/^(?:breaker|waves|slope)$/.test(on.kind) || (p.has?.("board") && !q.s.board)) continue;
    const m = normalAt(on, q.at[0], q.at[2], p.now.sec), yaw = ((q.free?.yaw ?? 90) * Math.PI) / 180, d = Math.sin(yaw) < 0 ? -1 : 1, t: P3 = [m[1] * d, -m[0] * d, 0], half = on.kind === "slope" ? 0.75 : 1.02, wide = on.kind === "slope" ? 0.13 : 0.27, low0 = q.s.by === "belly" ? -0.13 : 0 /* (under the chest) */, P = (u: number, w: number, h = 0): P3 => [q.at[0] + t[0] * u * half + m[0] * (h + low0), q.at[1] + t[1] * u * half + m[1] * (h + low0), q.at[2] + w];
    const rim = Array.from({ length: 24 }, (_, i) => { const e = (i / 24) * Math.PI * 2, u = Math.cos(e), w = Math.sin(e) * wide * (1 - 0.25 * u * u); return P(u, w, 0.1 * Math.max(0, u - 0.55)); }), low = rim.map((a) => [a[0] - m[0] * 0.07, a[1] - m[1] * 0.07, a[2]] as P3);
    face(`b${who}u`, low, "#b23a2e"); face(`b${who}`, rim, "#fff1d2"); bar(`b${who}l`, [P(-0.95, 0), P(0.95, 0, 0.04)], 0.045, "#e0523f");
  }
  if (!out.length) return null; const n = <g>{out}</g>; return p.pen ? restyle(n, p.pen, { dark: p.dark, uid: `${p.uid}ho` }, "holds") : n;
}
/** the ledges a climber holds on to: the same places his hands and feet go to (world/support.ts), under him in the picture */
export function knobsAt(now: WorldFull): { at: P3; w: number; key: string; mat: string; dir: number }[] {
  return Object.entries(now.supports).flatMap(([who, q]) => { const on = now.surfaces.find((s) => s.id === q.s.on && s.kind === "wall" && !/ladder|bark/.test(s.mat)); return on ? (q.free?.reach?.knobs ?? []).map((at, i) => ({ at, w: 0.13 + 0.05 * r(i, 31), key: `${who}${i}`, mat: on.mat, dir: on.dir ?? 1 })) : []; });
}
/** the shade under whoever is a little above solid ground, picture px; nobody throws one in the deep, in the dark or from high up */
export function shadesOf(p: Pick<HoldProps, "now" | "to" | "uid"> & { /** by pen strokes, not by a wash */ hatch?: boolean }): React.ReactNode | null {
  if (!p.now.shadow) return null; const out: React.ReactNode[] = [], g = p.now.surfaces.find((s) => s.id === "ground" && !/^(?:wall|rope|waves|breaker)$/.test(s.kind));
  for (const [who, q] of Object.entries(p.now.supports)) {
    if (!q.free) continue; const on = p.now.surfaces.find((s) => s.id === q.s.on), floor = on && /^(?:slope|deck|steps|dunes)$/.test(on.kind) ? on : g, y = floor ? heightAt(floor, q.at[0], q.at[2], p.now.sec) : 0, up = q.at[1] - y; if (up > 3.2 || up < -0.05 || (on && /^(?:breaker|waves)$/.test(on.kind)) || (p.now.border !== undefined && y < p.now.border)) continue;
    const c = p.to(fromMetres([q.at[0], y, q.at[2]])), e = p.to(fromMetres([q.at[0], y, q.at[2] + 0.3])); if (c.z < 0.3) continue; const lies = Math.abs(Math.sin((q.free.pitch * Math.PI) / 180)), rx = c.k * 3.14 * (0.24 + 0.5 * lies) * (1 + up * 0.12);
    if (p.hatch) { let d = ""; for (let i = -4; i <= 4; i++) { const h = Math.sqrt(1 - (i / 4.6) ** 2) * Math.max(8, rx * 0.16), x = c.x + (i / 4.6) * rx; d += `M${f1(x + h * 0.7)} ${f1(c.y - h * 0.4)}L${f1(x - h * 0.7)} ${f1(c.y + h * 0.6)}`; } out.push(<path key={who} d={d} fill="none" stroke="#20307c" strokeWidth={3} strokeLinecap="round" opacity={0.5} />); continue; }
    out.push(<ellipse key={who} cx={f1(c.x)} cy={f1(c.y)} rx={f1(rx)} ry={f1(Math.max(rx * 0.14, Math.min(rx * 0.6, Math.abs(e.y - c.y))))} fill="#120e18" opacity={(0.34 * (1 - up / 3.6)).toFixed(2)} />);
  }
  return out.length ? <g key="shades">{out}</g> : null;
}
