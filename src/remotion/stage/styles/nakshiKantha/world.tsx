import React from "react";
import type { Ctx } from "../../../place/parts/kit";
import { placeLight, type PlaceLight } from "../../../place/light";
import type { PartUse } from "../../../place/types";
import type { P2 } from "../../../recipe";
import { FLOOR, H, W } from "../../catalog";
import { num, type Paint } from "../../restyle";
import { rand } from "../../seed";
import type { ShotFrame } from "../../shotframe";
import type { PlaceHand } from "../common";
import { Outline, Threads, needle, sewShape, sewn, type Depth } from "./sew";
import { CLOTH, FAR_INK, GOLD, INDIGO, INK, MAGENTA, RED, Row, along, flatten, hexMix, jog, sew, threadOf } from "./thread";

/**
 * The world on the quilt. The cloth itself is the sky and the air: cream by day, rose at dusk, dyed indigo at night, held
 * together by rows of running stitch that pucker it. Ground, hills and water are rows of thread that follow the land;
 * trees, clouds, sun and moon are the motifs of old kanthas. Houses, furniture and vehicles keep their design and are
 * sewn shape by shape (sew.tsx). Every drawing here is fixed, and PlaceLayer keeps a layer while nothing in it changes.
 */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
const R = (u: { v: number }, i: number | string) => rand(Math.floor(u.v * 4294967295), i);
/** what hour the cloth shows now: set by the page and by every part, before anything is sewn */
export const hour = { night: false };
const depthOf = (c: Ctx): Depth => (c.layer === "sky" || c.layer === "far" ? "far" : c.layer === "mid" ? "mid" : "near");

// ───────────── the cloth ─────────────
const TW = 456, TH = 374;
const cloths = new Map<string, React.ReactElement>();
/** one tile of the quilt: the weave, rows of running stitch, and the little shadow each row pulls into the cloth */
function clothTile(id: string, cloth: string, thread: string): React.ReactElement {
  const k = `${id}|${cloth}|${thread}`, had = cloths.get(k); if (had) return had;
  let st = "", weave = "", puck = ""; const rows = 17, gap = TH / rows, per = TW / 12;
  for (let r = 0; r < rows; r++) for (let i = 0; i < 12; i++) { const x = i * per + (r % 2 ? per * 0.5 : 0) + (jog(r, i, 1) - 0.5) * 5, y = (r + 0.5) * gap + Math.sin((i / 12 + r * 0.13) * Math.PI * 2) * 2.4, l = 20 + jog(r, i, 2) * 5; const one = (dx: number) => { st += `M${f1(x + dx)} ${f1(y)}l${f1(l)} ${f1((jog(r, i, 3) - 0.5) * 2)}`; puck += `M${f1(x + dx + l + 2)} ${f1(y + 3)}q${f1((per - l) / 2)} 5 ${f1(per - l - 4)} 0`; }; one(0); if (x + l > TW - 2) one(-TW); }
  for (let i = 0; i < TW; i += 6) weave += `M${i} 0V${TH}`; for (let i = 0; i < TH; i += 6) weave += `M0 ${i}H${TW}`;
  const el = <pattern id={id} width={TW} height={TH} patternUnits="userSpaceOnUse">
    <rect width={TW} height={TH} fill={cloth} /><path d={weave} stroke={hexMix(cloth, INK, 0.3)} strokeWidth={0.7} opacity={0.2} />
    <path d={puck} {...none} stroke={hexMix(cloth, "#3a2230", 0.4)} strokeWidth={3} opacity={0.22} />
    <path d={st} {...none} stroke={hexMix(cloth, "#3a2230", 0.55)} strokeWidth={4} opacity={0.42} transform="translate(.8 2.4)" /><path d={st} {...none} stroke={thread} strokeWidth={4} />
  </pattern>;
  if (cloths.size > 60) cloths.clear(); cloths.set(k, el); return el;
}
const X0 = -340, Y0 = -340, X1 = W + 340, Y1 = H + 340;
export type Air = { cloth: string; thread: string };
/** the cloth and its thread for an hour and a sky */
function airOf(dark: number, sun: number, cloud: number, outdoor: boolean): Air {
  if (dark > 0.55) return outdoor ? { cloth: "#2b3a70", thread: "#5a6ca8" } : { cloth: "#6d6f9c", thread: "#a9abd0" };
  if (!outdoor) return { cloth: "#e6b85c", thread: "#fbe6b0" };
  if (cloud >= 0.6) return { cloth: "#9db3bd", thread: "#dfe6e4" };
  if (sun < 0.5) return { cloth: "#e99a5c", thread: "#fbd9a0" };
  return { cloth: "#86bcc2", thread: "#e9efe0" };
}
/** a low sun behind a few clouds is still a low sun */
const cloudOf = (L: PlaceLight) => (L.day.sun < 0.5 && L.wx.cloud < 0.9 && !(L.wx.grey > 0.3) ? Math.min(L.wx.cloud, 0.55) : L.wx.cloud), DAWN: Air = { cloth: "#f0c05e", thread: "#fff0c4" }, dawnNow = (dark: number, sun: number, cloud: number, outdoor: boolean, dawn?: boolean) => !!dawn && outdoor && dark <= 0.55 && cloud < 0.6 && sun < 0.5;
/** the cloth of a frame and whether it is night in it */
export function airAt(sf: ShotFrame): { air: Air; night: boolean } {
  const { pl } = sf, p = sf.p2.place, w = (pl.shot as { weather?: string }).weather;
  if (!p) { const dark = pl.dark ? 1 : 0, sun = pl.dark ? 0 : pl.plan.light === "evening" ? 0.3 : 1; return { air: airOf(dark, sun, 0.25, pl.plan.place === "outdoor"), night: pl.dark }; }
  const L = placeLight(w && /^(?:rain|storm|fog|snow|overcast)$/.test(w) ? { ...p, mods: { ...p.mods, weather: w as typeof p.mods.weather } } : p, pl.timeOfDay, w ? pl.weatherIntensity : undefined), cloud = cloudOf(L);
  return { air: dawnNow(L.dark, L.day.sun, cloud, p.outdoor, L.day.hour < 12) ? DAWN : airOf(L.dark, L.day.sun, cloud, p.outdoor), night: L.dark > 0.55 };
}
export const Page: React.FC<{ uid: string; dark: number; sun: number; cloud: number; outdoor: boolean; dawn?: boolean }> = ({ uid, dark, sun, cloud, outdoor, dawn }) => {
  const a = dawnNow(dark, sun, cloud, outdoor, dawn) ? DAWN : airOf(dark, sun, cloud, outdoor), id = `${uid}cloth`;
  return <g><defs>{clothTile(id, a.cloth, a.thread)}</defs><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={`url(#${id})`} />{outdoor ? <><SkyRows kind={dark > 0.55 ? "night" : cloud >= 0.6 ? "grey" : sun < 0.5 ? (dawn ? "dawn" : "dusk") : "day"} /><Motifs kind={dark > 0.55 ? "night" : cloud >= 0.6 ? "grey" : sun < 0.5 ? "dusk" : "day"} /></> : null}</g>;
};
/** bare cloth is undyed, whatever colour the sky or the wall of the picture has; only the night dyes it */
const bareOf = (a: Air): [string, string] => (/^#(?:2b3a70|6d6f9c)$/.test(a.cloth) ? [a.cloth, a.thread] : [CLOTH, "#fffaf0"]);
/** the bare cloth of the hour and nothing on it: where a page has no picture (page.tsx). Told by the frame itself: the cloth of the picture sewn last would be another one on a phone that begins in the middle */
export const Cloth: React.FC<{ uid: string; air: Air }> = ({ uid, air }) => <g><defs>{clothTile(`${uid}pg`, ...bareOf(air))}</defs><rect width={W} height={H} fill={`url(#${uid}pg)`} /></g>;
/** the sky's own colour: rows of blue (or rose, or grey) running stitch between the cream ones, closer together higher up */
const SKY = { day: ["#4f8fae", "#c8dfdc"], dusk: ["#cf5a44", "#f3c05c"], dawn: ["#dd7a3a", "#fff0c4"], grey: ["#647d92", "#c3cfd2"], night: ["#7d8fd0", "#46589a"] } as const;
const skies = new Map<string, React.ReactElement>();
const SkyRows: React.FC<{ kind: keyof typeof SKY }> = ({ kind }) => {
  let el = skies.get(kind); if (!el) {
    const d0 = [new Row(), new Row()]; let y = Y0 + 30, k = 0; while (y < FLOOR - 40) { const rest = 14 + Math.max(0, (y - 100) / 1100) * 58; for (let x = X0 + jog(k, 3) * 60; x < X1; x += 30 + rest) { const j = jog(k, x | 0); const ax = Math.round(x + j * 8), ay = Math.round(y + Math.sin(x / 150 + k) * 4); d0[j < 0.6 ? 0 : 1].add(ax, ay, ax + 27, ay + Math.round((j - 0.5) * 4)); } y += 22; k++; }
    const d = d0.map((q) => q.d);
    el = <g {...none} strokeWidth={5}>{d.map((q, i) => <path key={i} d={q} stroke={SKY[kind][i]} opacity={0.85} />)}</g>; skies.set(kind, el);
  }
  return el;
};

// ───────────── motifs ─────────────
const ring = (x: number, y: number, r: number, n = 40): P2[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; });
const spokes = (x: number, y: number, r0: number, r1: number, n: number, off = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return `M${f1(x + c * r0)} ${f1(y + s * r0)}L${f1(x + c * r1)} ${f1(y + s * r1)}`; }).join("");
/** the eight-pointed flower of the reference, sewn in two threads */
export const Star: React.FC<{ x: number; y: number; r: number; a?: string; b?: string; w?: number }> = ({ x, y, r, a = MAGENTA, b = GOLD, w = 6 }) => <g {...none} strokeWidth={w}><path d={spokes(x, y, r * 0.52, r, 8)} stroke={a} /><path d={spokes(x, y, r * 0.12, r * 0.46, 8)} stroke={b} /></g>;
/** a row of slanted stitches, one leaning each way: the arrow border */
export function chevrons(x0: number, x1: number, y: number, step: number, tooth: number): string { let d = ""; for (let i = 0, x = x0; x < x1 - step * 0.5; x += step, i++) d += `M${f1(x)} ${f1(y + (i % 2 ? -tooth : tooth))}l${f1(step * 0.72)} ${f1(i % 2 ? tooth * 2 : -tooth * 2)}`; return d; }

const CLOUD = "M-150 4C-200 6 -208 -50 -154 -56C-152 -108 -80 -126 -50 -90C-28 -142 64 -140 78 -84C124 -102 170 -62 144 -28C176 -10 160 12 128 6Z";
const cloud = (u: PartUse, c: Ctx, heavy: boolean) => {
  const span = W + 700, x = ((((u.x + 350 + c.frame * 0.14 * (0.6 + u.v)) % span) + span) % span) - 350 - u.x, k = 0.9 + u.v * 0.55, dark = heavy || c.L.wx.cloud > 0.6;
  const col = hour.night ? "#8d9ac8" : dark ? "#93a0ae" : "#fffaf0", curl = "M-96 -34q26 -34 52 -6q-8 20 -26 10M6 -44q28 -36 58 -8q-6 24 -30 12";
  return <g transform={`translate(${f1(x / Math.max(0.2, u.s))} 0) scale(${f1(k * (u.v > 0.5 ? -1 : 1))} ${f1(k)})`}>{sewShape("path", { d: CLOUD, fill: col, stroke: "none" }, "mid", 1)}<Outline under={CLOUD} d={flatten(CLOUD, 6).map((q) => along(q.line, true, 17, 5)).join("")} w={4} color={hour.night ? "#c6cfee" : INDIGO} /><path d={curl} {...none} stroke={hour.night ? "#e2e7f8" : INDIGO} strokeWidth={4} strokeDasharray="12 7" /></g>;
};
const Sun: React.FC<{ c: Ctx }> = ({ c }) => {
  const up = c.L.day.sun; if (up * 4 < 0.3 || c.L.wx.cloud > 0.55) return null;
  return <g transform={`translate(0 ${f1((1 - up) * 520)})`}>{sunArt(up < 0.55)}</g>;
};
const suns: (React.ReactElement | undefined)[] = [];
function sunArt(low: boolean): React.ReactElement {
  const had = suns[+low]; if (had) return had;
  const a = low ? "#d8542f" : "#e8a02c", t = threadOf(a), rays = Array.from({ length: 16 }, (_, i) => { const q = (i / 16) * Math.PI * 2, w = 0.13, p = (r: number, z: number) => `${f1(Math.cos(q + z) * r)} ${f1(Math.sin(q + z) * r)}`; return `M${p(88, -w)}L${p(i % 2 ? 122 : 142, 0)}L${p(88, w)}Z`; });
  return (suns[+low] = <g>
    {/* the quilting echoes the sun outwards, row after row */}
    <g {...none} strokeWidth={4.6} stroke={low ? "#e58a5a" : "#e3b75a"}>{[176, 206, 236, 266].map((r, i) => <path key={r} d={along(ring(0, 0, r, 72), true, 20, 13 + i * 6)} opacity={0.85 - i * 0.15} />)}</g>
    {rays.map((d, i) => <React.Fragment key={i}>{sewShape("path", { d, fill: i % 2 ? GOLD : RED, stroke: INK, strokeWidth: 3 }, "mid", 1)}</React.Fragment>)}
    <circle r={78} fill={t.base} /><path d={spokes(0, 0, 46, 74, 44)} {...none} stroke={t.tints[0]} strokeWidth={7} /><path d={spokes(0, 0, 18, 42, 24)} {...none} stroke={t.tints[1]} strokeWidth={6} /><circle r={13} fill={RED} />
    <Outline under="M0 -80A80 80 0 1 1 -0.1 -80" d={along(ring(0, 0, 80), true, 16, 3.5)} w={4.4} />
  </g>);
}
const Moon: React.FC<{ c: Ctx }> = ({ c }) => {
  if (c.L.dark < 0.45) return null; const d = "M20 -76A78 78 0 1 0 70 38A64 64 0 1 1 20 -76Z";
  return <g><g {...none} strokeWidth={4.6} stroke="#c9b978">{[128, 160, 192].map((r, i) => <path key={r} d={along(ring(-6, 0, r, 72), true, 20, 14 + i * 7)} opacity={0.75 - i * 0.18} />)}</g>{sewShape("path", { d, fill: "#f3d98a", stroke: "none" }, "near", 1)}<Outline under={d} d={flatten(d, 5).map((q) => along(q.line, true, 16, 4)).join("")} w={4.2} color="#a87b2e" /><Star x={44} y={-34} r={24} a="#f7ecc8" b={GOLD} w={5} /></g>;
};
const Stars: React.FC<{ u: PartUse }> = ({ u }) => <g>{[...Array(22)].map((_, i) => { const x = (R(u, `x${i}`) - 0.5) * 1180, y = -1180 + R(u, `y${i}`) * 820, r = 9 + R(u, `r${i}`) * 13; return i % 3 ? <path key={i} d={spokes(x, y, r * 0.2, r * 0.8, 6)} {...none} stroke="#f0e3bb" strokeWidth={4} /> : <Star key={i} x={x} y={y} r={r * 1.25} a="#f7ecc8" b={GOLD} w={4.6} />; })}</g>;
const birds = (u: PartUse, c: Ctx) => { const x = ((u.x + c.frame * 1.3) % (W + 500)) - 250 - u.x; return <path transform={`translate(${f1(x)} 0)`} d={[...Array(4)].map((_, i) => { const bx = (i % 2 ? -1 : 1) * i * 46, by = i * 26, w = 21 - i * 2, f = 8 + 7 * Math.sin(c.frame * 0.22 + i * 2); return `M${bx - w} ${f1(by - f)}L${bx - 3} ${by}M${bx + 3} ${by}L${bx + w} ${f1(by - f)}`; }).join("")} {...none} stroke={hour.night ? "#c6cfee" : INK} strokeWidth={5} />; };

/**
 * What fills the sky of a real kantha: paislies, lotuses, small birds and sprigs, sewn in thread a little stronger than
 * the cloth so that people, clouds and words stay in front. One drawing for each kind of sky, the same in every frame.
 */
const TONES = { day: ["#c94f42", "#f3cf62", "#2f7f73"], dusk: ["#a8323c", "#f6d06a", "#7a3f7a"], grey: ["#7d4f66", "#dfd3a4", "#4f6f86"], night: ["#7f8fd6", "#b9a868", "#6fa0a8"] } as const;
const oval = (x: number, y: number, a: number, b: number, rot: number): P2[] => ring(0, 0, 1, 22).map(([u, v]) => { const c = Math.cos(rot), s = Math.sin(rot); return [x + u * a * c - v * b * s, y + u * a * s + v * b * c]; });
const kalka = (x: number, y: number, k: number, f: 1 | -1): string[] => { const d = (q: number) => flatten(`M0 ${78 * q}C${-62 * q} ${74 * q} ${-66 * q} ${-6 * q} ${-18 * q} ${-44 * q}C${6 * q} ${-64 * q} ${44 * q} ${-66 * q} ${46 * q} ${-98 * q}C${74 * q} ${-52 * q} ${66 * q} ${72 * q} 0 ${78 * q}Z`, 5).map((p) => along(p.line.map(([u, v]) => [x + u * k * f, y + v * k] as P2), true, 13, 6)).join(""); return [d(1) + d(0.42), spokes(x, y + 18 * k, 30 * k, 44 * k, 9), d(0.72)]; };
const lotus = (x: number, y: number, k: number): string[] => { const pet = (n: number, r: number, a: number, b: number, off: number) => Array.from({ length: n }, (_, i) => { const q = ((i + off) / n) * Math.PI * 2; return along(oval(x + Math.cos(q) * r * k, y + Math.sin(q) * r * k, a * k, b * k, q), true, 12, 5); }).join(""); return [pet(8, 54, 27, 15, 0), pet(8, 84, 15, 8, 0.5) + spokes(x, y, 4 * k, 15 * k, 8), pet(1, 0, 22, 22, 0)]; };
const pakhi = (x: number, y: number, k: number, f: 1 | -1): string[] => { const p = (d: string) => flatten(d, 4).map((q) => along(q.line.map(([u, v]) => [x + u * k * f, y + v * k] as P2), q.closed, 12, 5)).join(""); return [p("M-46 -6C-20 -34 22 -34 40 -14C48 -30 66 -30 70 -16L84 -10L69 -6C60 22 4 34 -24 12L-84 30L-70 8L-92 -4Z"), p("M-22 0C-4 -18 18 -14 26 0C10 14 -10 12 -22 0Z"), `M${f1(x + 58 * k * f)} ${f1(y - 16 * k)}v1M${f1(x - 40 * k)} ${f1(y + 46 * k)}l${f1(9 * k)} ${f1(-10 * k)}M${f1(x + 10 * k)} ${f1(y + 48 * k)}l${f1(9 * k)} ${f1(-10 * k)}`]; };
const sprig = (x: number, y: number, k: number, f: 1 | -1): string[] => { let l = "", b = ""; for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const u = -34 + i * 24, v = -i * 9; l += along(oval(x + (u + 9) * k * f, y + (v + s * 14) * k, 13 * k, 6 * k, s * 0.9 * f), true, 10, 4); } b = `M${f1(x + 52 * k * f)} ${f1(y - 34 * k)}v1`; return [b, "", l + along([[x - 52 * k * f, y + 8 * k], [x + 44 * k * f, y - 28 * k]], false, 13, 5)]; };
const motifs = new Map<string, React.ReactElement>();
const Motifs: React.FC<{ kind: keyof typeof TONES }> = ({ kind }) => {
  const had = motifs.get(kind); if (had) return had;
  const all = kind === "night" ? [kalka(150, 760, 0.8, 1), kalka(930, 800, 0.8, -1), lotus(540, 640, 0.75), sprig(330, 560, 0.9, 1), sprig(760, 590, 0.9, -1), kalka(-170, 500, 1, 1), kalka(1250, 520, 1, -1)]
    : [lotus(540, 250, 1.12), kalka(170, 300, 1.12, 1), kalka(920, 560, 1, -1), pakhi(330, 520, 0.95, 1), sprig(350, 120, 1.1, 1), sprig(740, 120, 1.1, -1), lotus(150, 680, 0.66), sprig(560, 480, 1, 1), sprig(420, 780, 0.9, -1), kalka(-180, 520, 1.1, 1), lotus(-150, 150, 0.9), kalka(1270, 260, 1.1, -1), lotus(1240, 760, 0.8), pakhi(200, -120, 1, 1), lotus(540, -150, 1), pakhi(860, -130, 1, -1)];
  const d = ["", "", ""]; for (const m of all) m.forEach((q, i) => { d[i] += q; });
  const el = <g {...none} strokeWidth={6} opacity={kind === "night" ? 0.6 : 0.72}>{d.map((q, i) => <path key={i} d={q} stroke={TONES[kind][i]} />)}</g>; motifs.set(kind, el); return el;
};

// ───────────── the land: rows of thread that follow it ─────────────
/** rows of stitches between a top line and a flat foot, each row the top line again, flatter the lower it is */
function furrows(top: (x: number) => number, x0: number, x1: number, deep: number, gap: number, len: number, rest: number, seed: number): [string, string, string] {
  const out = [new Row(), new Row(), new Row()], per = len + rest;
  for (let r = 0, y = gap * 0.6; y < deep; y += gap, r++) { const k = Math.max(0, 1 - y / deep); for (let i = 0, x = x0 + jog(r, seed) * per; x + len * 0.4 < x1; x += per, i++) { const j = jog(r, i, seed), b = Math.min(x1, x + len * (0.86 + j * 0.2)), ya = top(x) * k + y, yb = top(b) * k + y; out[j < 0.5 ? 0 : j < 0.78 ? 1 : 2].add(Math.round(x), Math.round(ya + (j - 0.5) * 2), Math.round(b), Math.round(yb)); } }
  return [out[0].d, out[1].d, out[2].d];
}
function ridge(u: PartUse, base: number, high: number, step: number, color: string, round: boolean, depth: Depth): React.ReactNode {
  const w = (u.w ?? W) + 260, n = Math.round(w / step), ys = Array.from({ length: n + 1 }, (_, i) => -base - (R(u, `r${i}`) - 0.35) * high), at = (x: number) => { const q = (x + w / 2) / (w / n), i = Math.max(0, Math.min(n - 1, Math.floor(q))), t = q - i, s = t * t * (3 - 2 * t); return ys[i] + (ys[i + 1] - ys[i]) * s - (round ? Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * step * 0.4 : 0); };
  const line: P2[] = Array.from({ length: Math.ceil(w / 14) + 1 }, (_, i) => { const x = Math.min(w / 2, -w / 2 + i * 14); return [x, at(x)]; }), d = `M${line.map(([x, y]) => `${f1(x)} ${f1(y)}`).join("L")}`, t = threadOf(hour.night ? hexMix(color, "#2b3a70", 0.55) : color, hour.night ? 0 : depth === "far" ? 0.28 : 0.1);
  const soft = { ...t, base: hexMix(t.base, t.tints[1], 0.35) };
  return <g><path d={`${d}L${f1(w / 2)} 8H${f1(-w / 2)}Z`} fill={soft.base} /><Threads st={furrows(at, -w / 2, w / 2, base + high * 0.7 + 10, 11, 27, 6, 3 + Math.floor(u.v * 90))} t={soft} w={7} plain /><Outline under={d} d={along(line, false, 19, 4)} w={3.6} plain color={hour.night ? "#1c2650" : FAR_INK} /></g>;
}

const lands = new Map<string, React.ReactElement>();
type Land = { color: string; second?: string; gap?: number; len?: number; /** water and roads are what they are from edge to edge */ full?: boolean };
/** where the bold band of the ground begins, below the line where a room or a sky ends: people stand along its upper edge */
const BAND = 176;
/**
 * The ground is no plane that runs away from us. Bare cloth goes on down to the feet, with a few rows of the ground's own thread in
 * it, and there lies one bold band, sewn close, with a row of flowers: things stand on it as on a shelf, and what is farther off stands higher.
 */
function land(o: Land, h: number, more?: React.ReactNode, border = true, wave = 0): React.ReactNode {
  const n = hour.night, col = n ? hexMix(o.color, "#232f5e", 0.5) : hexMix(o.color, CLOTH, 0), top0 = o.full ? 0 : BAND, key = `${col}|${o.second}|${h}|${wave}|${o.gap}|${border}`; let base = lands.get(key);
  if (!base) {
    const t = threadOf(col), x0 = X0 - 200, x1 = X1 + 200, top = wave ? (x: number) => Math.sin(x / 90) * wave : () => 0, a = furrows(top, X0 - 440, X1 - 640, Math.min(h + 60 - top0, 620), o.gap ?? 14, o.len ?? 42, 7, 17), soft = { ...t, base: hexMix(t.base, t.tints[0], 0.45) };
    let far = "", dots = ""; if (!o.full) for (let r = 0; r < 4; r++) { const y = 26 + r * 40; for (let x = X0 - 440 + jog(r, 5) * 60; x < X1 - 600; x += 74 - r * 8) { const j = jog(r, x | 0, 9); far += `M${f1(x)} ${f1(y + (j - 0.5) * 6)}l${f1(30 + j * 8)} 0`; if (j > 0.82) dots += `M${f1(x + 52)} ${f1(y + 3)}l-7 -13M${f1(x + 52)} ${f1(y + 3)}v-16M${f1(x + 52)} ${f1(y + 3)}l7 -13`; } }
    const edge: P2[] = Array.from({ length: 40 }, (_, i) => [X0 - 540 + i * 50, Math.sin(i * 1.3) * 2]);
    base = <g>{o.full ? null : <rect x={x0 - 540} y={0} width={x1 - x0} height={BAND + 4} fill={hexMix(t.tints[0], n ? "#2b3a70" : "#f6e2a8", n ? 0.3 : 0.28)} />}{far ? <g {...none} strokeWidth={6}><path d={far} stroke={t.tints[0]} /><path d={dots} stroke={t.tints[2]} /></g> : null}<g transform={`translate(0 ${top0})`}><rect x={x0 - 540} y={0} width={x1 - x0} height={h + 420} fill={soft.base} /><Threads st={a} t={soft} w={9} plain /><Outline under="M-900 1H1100" d={along(edge, false, 24, 4)} w={6} color={n ? "#141b3c" : INK} />
      {border ? <g transform="translate(0 330)"><g {...none} strokeWidth={7}><path d={chevrons(-840, 840, -62, 26, 7)} stroke={n || /^#[c-f]/.test(o.color) ? RED : GOLD} /></g>{[...Array(11)].map((_, i) => <Star key={i} x={(i - 5) * 143} y={3} r={36} a={n ? "#a9b6e6" : "#fffaf0"} b={RED} />)}</g> : null}</g></g>; if (lands.size > 24) lands.clear(); lands.set(key, base);
  }
  return <g>{base}{more}</g>;
}
/** what a floor is made of, told by one row of its pattern along the top of the band, not by lines that run away */
const row = (kind: "tile" | "brick" | "board" | "road", c: string): React.ReactNode => { let d = ""; for (let x = -840, i = 0; x < 840; x += 60, i++) d += kind === "tile" ? `M${x} ${BAND + 46}l28 -24l28 24l-28 24z` : kind === "brick" ? `M${x} ${BAND + 24}h52v22h-52zM${x + 30} ${BAND + 54}h52v22h-52z` : kind === "road" ? (i % 2 ? "" : `M${x} ${BAND + 96}h64`) : `M${x} ${BAND + 30}h44M${x + 26} ${BAND + 56}h44`; return <path d={d} {...none} stroke={c} strokeWidth={kind === "road" ? 12 : 6} />; };
const tuft = (u: PartUse, n0: number, cols: [string, string]) => { const d = ["", ""]; const n = Math.ceil(n0 * 0.6); for (let i = 0; i < n; i++) { const y = 46 + Math.pow(R(u, `ty${i}`), 0.85) * 420, x = (R(u, `tx${i}`) - 0.5) * 1160, s = 0.8 + y / 520; for (let k = -2; k <= 2; k++) d[k % 2 ? 1 : 0] += `M${f1(x + k * 6 * s)} ${f1(y)}l${f1(k * 5 * s)} ${f1(-(27 - Math.abs(k) * 5) * s)}`; } return <g {...none} strokeWidth={6}>{d.map((q, i) => <path key={i} d={q} stroke={cols[i]} />)}</g>; };
const ripples = (u: PartUse, c: Ctx, h: number) => { const t = c.frame, a = ["", ""]; for (let i = 0; i < 26; i++) { const y = 24 + Math.pow((i + 1) / 27, 1.3) * (h - 40), s = 0.6 + y / 420, x = ((R(u, `w${i}`) * 1500 + t * 0.9 * s) % 1500) - 750; a[i % 2] += `M${f1(x)} ${f1(y)}q${f1(12 * s)} ${f1(-15 * s)} ${f1(25 * s)} 0M${f1(x + 31 * s)} ${f1(y)}q${f1(12 * s)} ${f1(-15 * s)} ${f1(25 * s)} 0M${f1(x + 62 * s)} ${f1(y)}q${f1(12 * s)} ${f1(-15 * s)} ${f1(25 * s)} 0`; } return <g {...none} strokeWidth={5.5}><path d={a[0]} stroke="#eef4ee" /><path d={a[1]} stroke={INDIGO} /></g>; };
const WATER = "#4f8fb0";
function ground(id: string, u: PartUse, c: Ctx): React.ReactNode {
  const h = num(u.o?.h, 760), leaf: [string, string] = hour.night ? ["#4f7a5a", "#2f5548"] : ["#6fa04c", "#2f6d49"];
  const wet = c.L.wx.wet > 0.3 ? <g>{[0, 1, 2].map((i) => <g key={i} transform={`translate(${f1((R(u, `qx${i}`) - 0.5) * 860)} ${140 + i * 130})`}>{sewShape("ellipse", { cx: 0, cy: 0, rx: 92 + i * 22, ry: 19 + i * 5, fill: "#8fb6c4", stroke: INDIGO, strokeWidth: 4 }, "near", 1)}</g>)}</g> : null;
  switch (id) {
    case "ground_grass": return land({ color: "#6d9c42" }, h, <>{tuft(u, 13, leaf)}{wet}</>);
    case "ground_paddy": case "ground_mustard": { const y = id === "ground_mustard" || c.mods.season === "hemonto"; return land({ color: y ? "#dcae45" : "#639a45" }, h, <>{[...Array(5)].map((_, r) => { const yy = 54 + r * r * 13 + r * 34, s = 0.7 + yy / 400; let d = "", e = ""; for (let i = 0; i <= 15 / s; i++) { const x = -590 + i * 78 * s + (r % 2) * 32; d += `M${f1(x)} ${f1(yy)}v${f1(-38 * s)}M${f1(x)} ${f1(yy)}l${f1(-13 * s)} ${f1(-27 * s)}M${f1(x)} ${f1(yy)}l${f1(13 * s)} ${f1(-27 * s)}`; e += `M${f1(x)} ${f1(yy - 45 * s)}v-4M${f1(x - 15 * s)} ${f1(yy - 32 * s)}v-3M${f1(x + 15 * s)} ${f1(yy - 32 * s)}v-3`; } return <g key={r} {...none} strokeWidth={5.6}><path d={d} stroke={y ? "#7c7a2e" : leaf[1]} /><path d={e} stroke={y ? "#f7d64a" : "#e2d27a"} strokeWidth={8} /></g>; })}{wet}</>); }
    // clipped bushes in combed rows, one behind the other, red earth between them
    case "ground_tea": return land({ color: "#b8693f" }, h, <>{[...Array(5)].map((_, r) => { const yy = 6 + r * 30, w = 58 + r * 9; let d = `M-900 ${yy + 24}`, e = ""; for (let x = -900 + (r % 2) * 26; x < 900; x += w) { d += `Q${f1(x + w / 2)} ${f1(yy - 34 - r * 4)} ${f1(x + w)} ${yy}`; e += `M${f1(x + w * 0.3)} ${yy + 2}l${f1(w * 0.18)} -10l${f1(w * 0.18)} 10`; } return <g key={r}><path d={`${d}V${yy + 26}H-900Z`} fill={r % 2 ? leaf[0] : leaf[1]} stroke={INK} strokeWidth={4} /><path d={e} {...none} stroke={r % 2 ? leaf[1] : leaf[0]} strokeWidth={5} /></g>; })}{wet}</>);
    case "ground_mud_path": return land({ color: "#c98540" }, h, <>{tuft(u, 9, leaf)}{wet}</>);
    case "ground_road": return land({ color: "#5d5a86" }, h, <>{row("road", GOLD)}{wet}</>);
    case "ground_sand": return land({ color: "#dba347" }, h, <>{tuft(u, 4, ["#b98d45", "#c79a55"])}{num(u.o?.surf) ? <g>{sewShape("rect", { x: -900, y: 0, width: 1800, height: 92, fill: WATER }, "near", 1)}{ripples(u, c, 96)}</g> : null}{wet}</>);
    case "ground_water": case "flood_water": { const sh = Math.max(0.05, Math.min(1, num(u.o?.shore, 1))), y = h * sh; return <g>{land({ color: hour.night ? "#3a5f95" : WATER, gap: 11.5, len: 34, full: true }, h, ripples(u, c, y), sh >= 1, 5)}{sh < 1 ? <g transform={`translate(0 ${f1(y)})`}>{land({ color: "#cf9f64", full: true }, h - y, tuft(u, 5, leaf), false)}</g> : null}</g>; }
    case "ground_brick": return land({ color: "#c9775a" }, h, <>{row("brick", "#7e3a2e")}{wet}</>);
    case "ground_footpath": case "ground_roof": return land({ color: "#bd7a4c" }, h, <>{row("brick", "#7d6656")}{wet}</>);
    case "floor_tile": case "floor_mosaic": return land({ color: "#b34a3c" }, h, row("tile", "#f6dca0"));
    case "void_grid": return land({ color: "#7a78b4" }, h, row("tile", "#e6e2f4"));
    case "floor_wood": return land({ color: "#a9633a" }, h, row("board", "#6d3f28"));
    case "floor_deck": return land({ color: "#a9633a" }, h, row("board", "#6d3f28"));
    case "floor_red_cement": return land({ color: "#bf5a45" }, h);
    case "floor_carpet": return land({ color: RED }, h, row("tile", GOLD));
    case "floor_clay": return land({ color: "#c07a42" }, h);
    default: return land({ color: "#cf8f3e" }, h, <>{tuft(u, 5, leaf)}{wet}</>);
  }
}

// ───────────── what grows ─────────────
/** a leaf: two curves from its stalk to its tip */
const leaf = (x: number, y: number, a: number, l: number, w: number, sag = 0): string => { const c = Math.cos(a), s = Math.sin(a), ex = x + c * l, ey = y + s * l + sag, mx = x + c * l * 0.5, my = y + s * l * 0.5; return `M${f1(x)} ${f1(y)}Q${f1(mx - s * w - c * l * 0.02)} ${f1(my + c * w - sag * 0.35)} ${f1(ex)} ${f1(ey)}Q${f1(mx + s * w)} ${f1(my - c * w - sag * 0.35)} ${f1(x)} ${f1(y)}Z`; };
const LEAF = "#4f8f56", LEAF2 = "#2f7560", BARK = "#8d6142", dim = (c: string) => (hour.night ? hexMix(c, "#24305f", 0.42) : c);
const patch = (d: string, fill: string, k: Depth, i: number | string, w = 5) => <React.Fragment key={i}>{sewShape("path", { d, fill: dim(fill), stroke: INK, strokeWidth: w }, k, 1)}</React.Fragment>;
const trunk = (h: number, w: number, lean: number, k: Depth) => patch(`M${f1(-w * 1.2)} 0Q${f1(-w * 0.6)} ${f1(-h * 0.4)} ${f1(lean - w * 0.55)} ${f1(-h)}H${f1(lean + w * 0.55)}Q${f1(w * 0.7)} ${f1(-h * 0.4)} ${f1(w * 1.2)} 0Z`, BARK, k, "t");
/** the kantha's tree: a scalloped crown, and leaves and fruit sewn over it in rows */
function crown(u: PartUse, cx: number, cy: number, rx: number, ry: number, k: Depth, color = LEAF, fruit?: string): React.ReactNode {
  const n = 11, at = (i: number) => { const a = (i / n) * Math.PI * 2 - 1.2, q = 0.93 + R(u, `c${i % n}`) * 0.12; return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]; }; let d = "", l = "", f = ""; for (let i = 0; i < n; i++) { const [x, y] = at(i), [x1, y1] = at(i + 1), q = 1.36; d += `${i ? "" : `M${f1(x)} ${f1(y)}`}Q${f1(cx + ((x + x1) / 2 - cx) * q)} ${f1(cy + ((y + y1) / 2 - cy) * q)} ${f1(x1)} ${f1(y1)}`; }
  for (let j = -3; j <= 3; j++) for (let i = -5; i <= 5; i++) { const x = cx + (i + (j % 2 ? 0.5 : 0)) * 52, y = cy + j * 44, q = Math.hypot((x - cx) / rx, (y - cy) / ry); if (q > 0.84) continue; if (fruit && (i + j * 2) % 3 === 0) f += `M${f1(x)} ${f1(y)}v5`; else l += `M${f1(x)} ${f1(y + 13)}v-24M${f1(x - 3)} ${f1(y + 7)}l-10 -13M${f1(x + 3)} ${f1(y + 7)}l10 -13`; }
  return <g>{patch(`${d}Z`, color, k, "c")}<path d={l} {...none} stroke={dim(hexMix(color, "#f3e6a8", 0.5))} strokeWidth={5} />{f ? <><path d={f} {...none} stroke={INK} strokeWidth={24} /><path d={f} {...none} stroke={dim(fruit!)} strokeWidth={18} /></> : null}</g>;
}
const palm = (u: PartUse, h: number, k: Depth, fruit: string | null, thin = 1, l = 150) => { const lean = (R(u, "l") - 0.5) * 80, a = [-3.0, -2.5, -2.02, -1.57, -1.12, -0.64, -0.14]; return <g>{trunk(h, 13 * thin, lean, k)}{a.map((q, i) => patch(leaf(lean, -h, q, l * (i === 3 ? 0.8 : 1), 24, i === 3 ? 0 : 34), i % 2 ? LEAF2 : LEAF, k, i))}{fruit ? [-15, 3, 19].map((x, i) => <React.Fragment key={`f${i}`}>{sewShape("circle", { cx: lean + x, cy: -h + 18 + (i % 2) * 8, r: 14, fill: dim(fruit), stroke: INK, strokeWidth: 4 }, k, 1)}</React.Fragment>) : null}</g>; };
const blades = (u: PartUse, c: Ctx, n: number, gap: number, h: number, head: string | null) => { let d = "", e = ""; const a = Math.sin(c.frame / 40 + u.v * 9) * 5; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, q = h * (0.7 + R(u, `h${i}`) * 0.45), tx = x * 1.45 + a; for (let k = 0; k < 4; k++) { const p = (t: number) => `${f1(x + (tx - x) * t * t)} ${f1(-q * t)}`; d += `M${p(k / 4)}L${p((k + 0.8) / 4)}`; } if (head) for (let k = 0; k < 5; k++) e += `M${f1(tx - 9 + (k % 2) * 18)} ${f1(-q - 4 - k * 11)}L${f1(tx)} ${f1(-q + 6 - k * 11)}`; } return <g {...none} strokeWidth={6}><path d={d} stroke={dim(LEAF)} />{e ? <path d={e} stroke={dim(head!)} strokeWidth={5.4} /> : null}</g>; };
function grown(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  const l = (R(u, "l") - 0.5) * 36, h = 170 + R(u, "h") * 90, k: Depth = c.layer === "far" || c.layer === "mid" ? "mid" : "near";
  switch (id) {
    case "tree_generic": return <g>{trunk(h, 20, l, k)}{crown(u, l, -h - 84, 132, 112, k)}</g>;
    case "mango": return <g>{trunk(h, 24, l, k)}{crown(u, l, -h - 90, 168, 122, k, LEAF2, "#e9b13c")}</g>;
    case "jackfruit": return <g>{trunk(h, 24, l, k)}{crown(u, l, -h - 96, 140, 128, k, LEAF, "#c3b23f")}</g>;
    case "kadam": return <g>{trunk(h + 60, 19, l, k)}{crown(u, l, -h - 150, 126, 126, k, LEAF2, "#e58b2f")}</g>;
    case "krishnachura": return <g>{trunk(h, 20, l, k)}{crown(u, l, -h - 76, 190, 96, k, "#cf4a35", GOLD)}</g>;
    case "shimul": return <g>{trunk(h + 80, 20, l, k)}{crown(u, l, -h - 160, 134, 110, k, "#c9473f", "#f0c65a")}</g>;
    case "banyan": return <g>{trunk(270, 54, 0, k)}<path d="M-190 -330C-196 -220 -186 -90 -194 0M-120 -300C-114 -190 -126 -80 -118 0M132 -310C138 -200 124 -90 134 0M206 -330C200 -220 212 -110 204 0" {...none} stroke={dim(BARK)} strokeWidth={9} strokeDasharray="20 9" />{crown(u, 0, -400, 305, 168, k, LEAF2, RED)}</g>;
    case "jhau": return <g>{trunk(440, 11, l, k)}{[...Array(9)].map((_, i) => <React.Fragment key={i}>{patch(leaf(l * 0.7, -150 - i * 36, i % 2 ? -0.35 : Math.PI + 0.35, 104 - i * 8, 15, 14), i % 2 ? LEAF : LEAF2, k, i, 3.4)}</React.Fragment>)}</g>;
    case "palm_coconut": return palm(u, 390 + R(u, "ph") * 110, k, "#b7b05a");
    case "palm_betel": return palm(u, 430 + R(u, "ph") * 90, k, null, 0.6, 110);
    case "palm_date": return palm(u, 260 + R(u, "ph") * 80, k, "#d98a34", 1.25, 130);
    case "banana": { const q = 150 + R(u, "h") * 60; return <g>{trunk(q + 4, 15, 0, k)}{[-2.8, -2.25, -1.62, -1.0, -0.36].map((a, i) => patch(leaf(0, -q, a, 176, 44, i === 2 ? 0 : 38), i % 2 ? "#6da34c" : "#8bb551", k, i))}</g>; }
    case "bamboo": return <g>{[...Array(6)].map((_, i) => { const x = (i - 2.5) * 23, q = 380 + R(u, `h${i}`) * 160, tx = x * 2.5; let lv = ""; for (let m = 0; m < 6; m++) { const t = 0.42 + m * 0.1, px = x + (tx - x) * t * t, s = m % 2 ? 0.5 : Math.PI - 0.5; lv += leaf(px, -q * t, s, 40, 9, 5); } return <g key={i}>{sewShape("path", { d: `M${f1(x)} 0Q${f1(x)} ${f1(-q * 0.55)} ${f1(tx)} ${f1(-q)}`, fill: "none", stroke: dim(i % 2 ? "#a9b257" : "#8da04a"), strokeWidth: 12 }, k, 1)}{sewShape("path", { d: lv, fill: dim(LEAF), stroke: INK, strokeWidth: 2.6 }, k, 1)}</g>; })}</g>;
    case "bush": return crown(u, 0, -42, 82, 46, k, LEAF);
    case "grass_tufts": return blades(u, c, 9, 11, 52, null);
    case "reeds": return blades(u, c, 8, 15, 150, "#a86a3d");
    case "kash": return blades(u, c, 8, 17, 160, "#fffaf0");
  }
  return undefined;
}

export function drawPart(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  hour.night = c.L.dark > 0.55;
  if (id.startsWith("ground_") || id.startsWith("floor_") || id === "void_grid" || id === "flood_water") return ground(id, u, c);
  // (leaves and heads close before a lens: this cloth has no lens)
  if (id.startsWith("frame_")) return null;
  const k = depthOf(c);
  switch (id) {
    case "sky_dome": case "fog_bank": return null;
    case "stars": return hour.night ? <g transform={`translate(${f1(W / 2 - u.x)} ${f1(FLOOR - u.y)})`}><Stars u={u} /></g> : null;
    case "sun": return <Sun c={c} />;
    case "moon": return <Moon c={c} />;
    case "cloud_cumulus": case "cloud_wisp": return cloud(u, c, false);
    case "cloud_monsoon": case "cloud_anvil": return cloud(u, c, true);
    case "birds": return birds(u, c);
    case "treeline_village": return ridge(u, 74, 56, 84, "#6f9f63", true, k);
    case "jungle_canopy": return ridge(u, 120, 90, 96, "#4f8a5a", true, k);
    case "hills_low": case "hills_tea": return <g>{ridge(u, 120, 150, 300, "#8aa7a6", false, k)}{ridge({ ...u, v: (u.v * 3.7) % 1 }, 52, 60, 210, "#7ea45f", false, k)}</g>;
    case "field_horizon": return ridge(u, 24, 22, 92, "#8fae5e", true, k);
    case "river_far_bank": return ridge(u, 34, 30, 74, "#6f9f63", true, k);
  }
  return grown(id, u, c);
}

/** a place's other parts, sewn as they are designed; at night with their thread dyed towards the cloth */
const dye = (c: unknown) => (typeof c === "string" && c[0] === "#" ? hexMix(c, "#24305f", 0.42) : c);
/** a lamp's own yellow stays bright; everything else is dyed with the night */
const dyed = (depth: Depth) => (tag: string, p: Record<string, unknown>, k: number) => (/^#ff[c-f]/i.test(String(p.fill)) || num(p.opacity, 1) < 0.6 ? undefined : sewShape(tag, { ...p, fill: dye(p.fill), stroke: dye(p.stroke) }, depth, k, true));
/**
 * What people stand on high up (stage/holds.tsx: the roof, the ledge) comes as a box seen through a lens: a top and a side that run away. On a cloth it is a block
 * set on the ground: its front only, up to where the feet are, with a border along its edge and rows of windows, each a flower in a frame.
 */
type Raw = React.ReactElement<{ d?: string; fill?: string; children?: React.ReactNode }>;
const spotsOf = (d: string): P2[] => (d.match(/-?[\d.]+/g) ?? []).reduce<P2[]>((l, v, i) => { if (i % 2) l[l.length - 1][1] = +v; else l.push([+v, 0]); return l; }, []);
function stacked(node: React.ReactNode): React.ReactNode {
  const root = node as Raw, l = React.isValidElement(root) ? (React.Children.toArray(root.props.children) as Raw[]) : []; if (!l.length) return node; const by = new Map(l.map((q) => [String(q.key).replace(/^\.\$/, ""), q])), out: React.ReactNode[] = [], gone = new Set<string>();
  for (const [k, q] of by) {
    const id = k.slice(0, -1), top = by.get(`${id}t`), under = by.get(`${id}u`); if (!k.endsWith("f") || !top || !under || !q.props.d || !top.props.d) continue;
    const F = spotsOf(q.props.d), T = spotsOf(top.props.d); if (F.length < 3 || T.length < 4) continue; for (const e of ["f", "s", "t", "u", "e"]) gone.add(id + e);
    // (the top runs back from its front edge: the feet are a ninth of the way along it)
    const y0 = Math.min(T[0][1], T[1][1]) * 0.8 + Math.min(T[2][1], T[3][1]) * 0.2, x0 = Math.max(-500, Math.min(...F.map((a) => a[0]))), x1 = Math.min(1580, Math.max(...F.map((a) => a[0]))), y1 = Math.min(2500, Math.max(...F.map((a) => a[1]))), left = Math.max(-500, Math.min(T[0][0], T[1][0])), right = Math.min(1580, Math.max(T[0][0], T[1][0]));
    if (x1 - x0 < 30 || y1 - y0 < 40) continue; const col = hour.night ? "#7a4a5a" : "#b95a44", pane = hour.night ? "#e8c25a" : "#3f6f94"; let d = "";
    out.push(<rect key={`${id}B`} x={x0} y={y0 + 56} width={x1 - x0} height={y1 - y0} fill={col} stroke={INK} strokeWidth={5} />, <rect key={`${id}C`} x={left} y={y0} width={right - left} height={58} fill={GOLD} stroke={INK} strokeWidth={5} />);
    for (let x = left + 20, i = 0; x < right - 24; x += 40, i++) d += `M${f1(x)} ${f1(y0 + (i % 2 ? 42 : 16))}L${f1(x + 26)} ${f1(y0 + (i % 2 ? 16 : 42))}`; out.push(<path key={`${id}z`} data-sewn="1" d={d} fill="none" stroke={RED} strokeWidth={8} strokeLinecap="round" />);
    const nx = Math.max(1, Math.min(6, Math.floor((x1 - x0) / 190))), step = (x1 - x0) / nx; for (let r = 0; r < 5 && y0 + 130 + r * 270 + 160 < y1; r++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * step, y = y0 + 130 + r * 270; if (x < -80 || x > W + 80 || y > H) continue; out.push(<rect key={`${id}w${r}.${i}`} x={x - 48} y={y} width={96} height={150} fill={(i + r) % 3 ? pane : "#2f7f73"} stroke="#f6dca0" strokeWidth={7} />); }
  }
  if (!gone.size) return node; return React.cloneElement(root, {}, [...out, ...l.filter((q) => !gone.has(String(q.key).replace(/^\.\$/, "")))]);
}
const HANDS: Record<string, Paint> = {};
export const worldPaint = (depth: Depth): Paint => {
  const paint: Paint = (_t, p) => p;
  paint.tree = (node, ctx, key) => sewn(key === "holds" ? stacked(node) : node, { depth, k: 1, night: ctx.dark, own: ctx.dark ? dyed(depth) : undefined });
  return (HANDS[depth] ??= paint);
};
/** the world on a ride: bands of colour are land, the sky is the cloth, the vehicle is sewn like everything near */
const bands = new Map<string, React.ReactElement | null>();
const ride = needle("near", (tag, p, k) => {
  // the ride's own sun is the same motif as every other sun
  if (tag === "circle" && num(p.r) === 84 && !hour.night) return <g transform={`translate(${num(p.cx)} ${num(p.cy)})`}>{sunArt(num(p.cy) > 500)}</g>;
  if (tag !== "rect" || num(p.width) < 1000) return undefined;
  const y = num(p.y), h = num(p.height), key = `${p.fill}|${y}|${h}|${p.width}|${p.x}|${hour.night}`; if (y < 40 || String(p.fill).startsWith("url(") || num(p.opacity, 1) < 0.5) return null; const had = bands.get(key); if (had !== undefined) return had;
  const t = threadOf(dim(String(p.fill))), x0 = num(p.x), st = sew([[[x0, y], [x0 + num(p.width), y], [x0 + num(p.width), y + h], [x0, y + h]]], { x: x0, y, rot: 0 }, { gap: 12.5 / k, len: 42 / k, rest: 5, seed: 9 });
  const el = <g><rect x={x0} y={y} width={num(p.width)} height={h} fill={hexMix(t.base, t.tints[0], 0.3)} /><Threads st={st} t={t} w={8.4 / k} plain /></g>; if (bands.size > 40) bands.clear(); bands.set(key, el); return el;
});

export const place: PlaceHand = {
  page: (_plan, L, o) => ((hour.night = L.dark > 0.55), <Page uid={o.uid} dark={L.dark} sun={L.day.sun} cloud={cloudOf(L)} outdoor={o.outdoor} dawn={L.day.hour < 12} />),
  part: drawPart,
  piece: (kind, _frame, dark) => ((hour.night = !!dark), kind === "tree" ? <g transform="translate(190 60)">{trunk(420, 40, 0, "near")}{crown({ part: "", x: 0, y: 0, s: 1, v: 0.37 }, 0, -540, 222, 176, "near", "#6fa877", "#e9b13c")}</g> : undefined),
  paint: worldPaint,
  ride,
};
