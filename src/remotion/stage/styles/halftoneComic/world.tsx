import React from "react";
import { rand } from "../../seed";
import { FLOOR, W } from "../../catalog";
import { fromHsl, hsl, num, parse, restyle, type Paint, type ShapeProps } from "../../restyle";
import { handDown, type PlaceHand } from "../common";
import type { PlaceLight } from "../../../place/light";
import { partOf, type Ctx } from "../../../place/parts";
import type { PartUse } from "../../../place/types";
import { INK, PAPER, atNight, blend, field, pen, print, shadeOf, type Box } from "./ink";
import { inkId, inksNow, isWeak } from "./mood";
import { Shape, inked, passes } from "./solid";

/**
 * The world as a printed page: a sky of rays under a screen of dots, flat hills in two or three inks, buildings and
 * trees with a hard dark side, a floor that darkens towards the reader, and black shapes right in front. Far things
 * have few colours and thin lines, near ones the fattest line and the most black: that is where the depth comes from.
 */
const f1 = (v: number) => v.toFixed(1);
const R = (u: { v: number }, i: number | string) => rand(Math.floor(u.v * 4294967295), i);
const X0 = -330, X1 = W + 330, Y0 = -330;

/** a field of dots as elements; `clip` nothing: it is planned to fit */
export const Dots: React.FC<{ box: Box; gap: number; color: string; tone: (x: number, y: number) => number }> = ({ box, gap, color, tone }) => <g>{field(box, isWeak() ? gap * 1.6 : gap, tone).map((q) => <path key={q.w} d={q.d} fill="none" stroke={color} strokeWidth={q.w.toFixed(1)} strokeLinecap="round" strokeDasharray={`0.01 ${(q.gap - 0.01).toFixed(2)}`} />)}</g>;

// ───────────── the sky ─────────────
type Hour = "day" | "low" | "dawn" | "dusk" | "night" | "grey" | "greynight";
export const hourOf = (L: PlaceLight): Hour => { if (inkId() === "space") return "night"; const lid = L.wx.cloud >= 0.9 || L.wx.grey > 0.3 || /* a page printed cold (a flood, a fear) has no sunny sky */ inkId() === "cold"; /* a closed sky is grey however hard it rains: it never opens on a sunset in the middle of a shot */ return L.dark > 0.72 ? (L.wx.cloud > 0.8 ? "greynight" : "night") : lid ? (L.dark > 0.5 ? "greynight" : "grey") : L.dark > 0.42 ? "dusk" : L.day.sun < 0.42 ? "low" : "day"; };
/** the sky's own hour: a low sun in the morning is a pale, cool one, never a sunset */
const skyHour = (L: PlaceLight): Hour => { const h = hourOf(L); return (h === "low" || h === "dusk") && L.day.hour < 12 ? "dawn" : h; };
const SKY: Record<Hour, { base: string; ray: string | null; dot: string; low?: string }> = {
  dawn: { base: "#ffeeb0", ray: "#fff8dc", dot: "#6fc3e8" },
  day: { base: "#8fe3f5", ray: "#c4f3f2", dot: "#1b9ede" }, low: { base: "#ffd23f", ray: "#ff8a3d", dot: "#e02a42" }, dusk: { base: "#ff6a52", ray: "#ff8a4d", dot: "#6a1f86" },
  night: { base: "#35247e", ray: null, dot: "#0d0828", low: "#7a48c0" }, grey: { base: "#b4c0dc", ray: null, dot: "#5468a0" }, greynight: { base: "#2f2d68", ray: null, dot: "#0f0c2a" },
};
const skies = new Map<string, React.ReactNode>();
export function sky(hour: Hour, sx: number, sy: number): React.ReactNode {
  const airless = inkId() === "space", key = `${isWeak() ? 1 : 0}${airless ? 1 : 0}${hour}|${Math.round(sx)}|${Math.round(sy)}`, had = skies.get(key); if (had) return had;
  const c = airless ? { base: "#120c2c", ray: null, dot: "#05030f", low: "#33226e" } : SKY[hour], n = 30; let rays = ""; for (let i = 0; i < n; i += 2) { const a = (i / n) * Math.PI * 2 + 0.1, b = ((i + 1) / n) * Math.PI * 2 + 0.1, r = 2400; rays += `M${f1(sx)} ${f1(sy)}L${f1(sx + Math.cos(a) * r)} ${f1(sy + Math.sin(a) * r)}L${f1(sx + Math.cos(b) * r)} ${f1(sy + Math.sin(b) * r)}Z`; }
  let stars = ""; if (hour === "night") for (let i = 0; i < (airless ? 90 : 34); i++) { const x = X0 + rand(5, `x${i}`) * (X1 - X0), y = -60 + rand(5, `y${i}`) * (airless ? 1300 : 900), r = 4 + rand(5, `r${i}`) ** 3 * 20; if (Math.hypot(x - sx, y - sy) > 190) stars += `M${f1(x)} ${f1(y - r)}Q${f1(x)} ${f1(y)} ${f1(x + r)} ${f1(y)}Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y + r)}Q${f1(x)} ${f1(y)} ${f1(x - r)} ${f1(y)}Q${f1(x)} ${f1(y)} ${f1(x)} ${f1(y - r)}Z`; }
  const node = <g><rect x={X0} y={Y0} width={X1 - X0} height={FLOOR - Y0 + 60} fill={c.base} />{c.ray ? <path d={rays} fill={c.ray} /> : null}
    {c.low ? <Dots box={{ x0: X0, y0: 700, x1: X1, y1: FLOOR + 40 }} gap={24} color={c.low} tone={(_, y) => (y - 700) / 620} /> : null}
    <Dots box={{ x0: X0, y0: Y0, x1: X1, y1: 1000 }} gap={24} color={c.dot} tone={(x, y) => (1.02 - (y + 160) / 1080) * Math.min(1, Math.max(0.12, (Math.hypot(x - sx, y - sy) - 130) / 300))} />
    {stars ? <path d={stars} fill="#fff3b8" /> : null}</g>;
  if (skies.size > 24) skies.clear(); skies.set(key, node); return node;
}
const disc = (r: number) => `M${-r} 0A${r} ${r} 0 1 1 ${r} 0A${r} ${r} 0 1 1 ${-r} 0Z`;
const sun = (c: Ctx): React.ReactNode => { const h = hourOf(c.L); if (h !== "day" && h !== "low") return null; const r = h === "low" ? 128 : 84; return <g transform={`translate(0 ${h === "low" ? f1((1 - c.L.day.sun) * 420) : 0})`}><path d={disc(r)} fill="#fff6d8" {...{ stroke: INK, strokeWidth: 9 }} /></g>; };
const moon = (c: Ctx): React.ReactNode => { const h = hourOf(c.L); return h !== "night" && h !== "dusk" ? null : <g><path d={disc(98)} fill="#fff6d8" stroke={INK} strokeWidth={9} /><path d="M34 -86A92 92 0 0 1 -6 92A98 98 0 0 0 34 -86Z" fill="#ffd96a" /><path d="M-40 -28a17 17 0 1 0 .1 0M-8 30a11 11 0 1 0 .1 0M-52 34a7 7 0 1 0 .1 0" fill="#ffe59a" stroke={INK} strokeWidth={3.4} /></g>; };
const CLOUD = "M-168 12C-206 8 -204 -46 -156 -50C-158 -100 -92 -120 -58 -86C-34 -142 62 -138 76 -80C122 -104 172 -64 150 -28C186 -22 178 14 144 12Z";
const cloud = (u: PartUse, c: Ctx, heavy: boolean) => {
  if (inkId() === "space") return null;
  const span = W + 700, x = ((((u.x + 350 + c.frame * 0.16 * (0.6 + u.v)) % span) + span) % span) - 350 - u.x, k = 0.9 + u.v * 0.6, h = hourOf(c.L), dark = h === "night" || h === "greynight", col = dark ? "#6a55c4" : heavy || h === "grey" ? "#8794c4" : h === "low" ? "#ffe9b8" : h === "dusk" ? "#b0409a" : PAPER;
  return <g transform={`translate(${f1(x / Math.max(0.2, u.s))} 0) scale(${f1(k * (u.v > 0.5 ? -1 : 1))} ${f1(k)})`}><Shape d={CLOUD} fill={col} o={{ w: 5, deep: 0.16, gap: 12, raw: true }} /></g>;
};
const birds = (u: PartUse, c: Ctx) => { if (inkId() === "space") return null; const x = ((u.x + c.frame * 1.3) % (W + 500)) - 250 - u.x; return <path transform={`translate(${f1(x)} 0)`} d={[...Array(4)].map((_, i) => { const bx = (i % 2 ? -1 : 1) * i * 46, by = i * 26, w = 24 - i * 2, f = 9 + 8 * Math.sin(Math.floor(c.frame / 4) * 0.9 + i * 2); return `M${bx - w} ${f1(by - f)}Q${bx - w * 0.4} ${f1(by - f - 6)} ${bx} ${by}Q${bx + w * 0.4} ${f1(by - f - 6)} ${bx + w} ${f1(by - f)}Q${bx + w * 0.4} ${f1(by - f + 3)} ${bx} ${by + 7}Q${bx - w * 0.4} ${f1(by - f + 3)} ${bx - w} ${f1(by - f)}Z`; }).join("")} fill={INK} />; };

// ───────────── far away ─────────────
const nightly = (c: Ctx) => c.L.dark > 0.5;
/** a room after dark with its lamp on: warm in the middle, violet and black round it, and night in the window */
const lampLit = (c: Ctx) => c.L.lit && !nightly(c);
const ink = (c: Ctx, col: string) => (nightly(c) ? atNight(col) : col);
/** a line of hills or crowns, one flat ink, black where it turns from the light, dots along its foot */
function ridge(u: PartUse, c: Ctx, base: number, high: number, step: number, col: string, kind: "hill" | "crown"): React.ReactNode {
  const w = (u.w ?? W) + 260, n = Math.max(3, Math.round(w / step)), tone = blend(col, INK, 0.45); let d = `M${f1(-w / 2)} 12`, x = -w / 2, y = -base, dark = ""; d += `L${f1(x)} ${f1(y)}`;
  for (let i = 0; i < n; i++) {
    const x1 = x + w / n, y1 = -base - (R(u, `r${i}`) - 0.35) * high * (kind === "crown" ? 1 : 0.4), xm = x + (x1 - x) * (0.35 + 0.3 * R(u, `m${i}`)), top = kind === "hill" ? -base - high * (0.45 + 0.55 * R(u, `t${i}`)) : Math.min(y, y1) - step * 0.42;
    if (kind === "hill") { d += `L${f1(xm)} ${f1(top)}L${f1(x1)} ${f1(y1)}`; dark += `M${f1(xm)} ${f1(top)}L${f1(x1)} ${f1(y1)}L${f1(x1 - (x1 - xm) * 0.3)} ${f1(y1 + (12 - y1) * 0.35)}L${f1(xm + (x1 - xm) * 0.34)} ${f1(top + (y1 - top) * 0.72)}L${f1(xm + 6)} ${f1(top + (y1 - top) * 0.95)}Z`; }
    else { d += `C${f1(x + (x1 - x) * 0.08)} ${f1(top)} ${f1(x1 - (x1 - x) * 0.08)} ${f1(top)} ${f1(x1)} ${f1(y1)}`; dark += `M${f1(x + (x1 - x) * 0.66)} ${f1(top + 12 + step * 0.1)}Q${f1(x1 - (x1 - x) * 0.02)} ${f1(top + step * 0.14)} ${f1(x1)} ${f1(y1)}L${f1(x1 - 4)} ${f1(y1 + step * 0.5)}Q${f1(x1 - (x1 - x) * 0.12)} ${f1(top + step * 0.6)} ${f1(x + (x1 - x) * 0.66)} ${f1(top + 12 + step * 0.1)}Z`; }
    x = x1; y = y1;
  }
  return <g><path d={`${d}L${f1(x)} 12Z`} fill={col} /><path d={dark} fill={tone} /><Dots box={{ x0: -w / 2, y0: -Math.min(base, 90), x1: w / 2, y1: 6 }} gap={14} color={tone} tone={(_, yy) => (yy + Math.min(base, 90)) / Math.min(base, 90)} /><path d={d} {...pen(4.6)} strokeLinejoin="miter" /></g>;
}

// ───────────── the ground ─────────────
type Floor = { col: string; mark?: "tile" | "plank" | "deck" | "brick" | "tuft" | "grit" | "road" | "path" | "crop" | "water" | "rug" };
const FLOORS: Record<string, Floor> = {
  ground_grass: { col: "#6cc644", mark: "tuft" }, ground_uthan: { col: "#e8ad68", mark: "grit" }, ground_mud_path: { col: "#8ccb4a", mark: "path" }, ground_paddy: { col: "#5cbf3c", mark: "crop" }, ground_mustard: { col: "#ffd42a", mark: "crop" }, ground_sand: { col: "#ffd98a", mark: "grit" },
  ground_water: { col: "#22a7e0", mark: "water" }, flood_water: { col: "#4aa3c8", mark: "water" }, ground_road: { col: "#8b86bd", mark: "road" }, ground_brick: { col: "#ee7a50", mark: "brick" }, ground_footpath: { col: "#c9cbe8", mark: "tile" }, ground_roof: { col: "#c5bfe0", mark: "tile" },
  floor_red_cement: { col: "#dd4b3a", mark: "tile" }, floor_tile: { col: "#ffce78", mark: "tile" }, floor_mosaic: { col: "#e6d9c4", mark: "tile" }, floor_wood: { col: "#d98645", mark: "plank" }, floor_deck: { col: "#c98a4a", mark: "deck" }, floor_clay: { col: "#d9955a", mark: "grit" }, floor_carpet: { col: "#d23a5a", mark: "rug" }, void_grid: { col: "#3a2f8f", mark: "tile" },
};
/** the dots of a path that widens towards us */
const LANE = field({ x0: -640, y0: 40, x1: 640, y1: 700 }, 20, (x, y) => (Math.abs(x) > 118 + y * 0.67 ? 0 : 0.7 * (y / 640) ** 1.3 + 0.22 * (Math.abs(x) / (130 + y * 0.67)) ** 2));
/** lines of a floor in perspective, to one far point above it (n: how many each side; 0 draws only the lines across) */
function boards(h: number, across: boolean, n: number, seed: number, stagger: boolean): string {
  let d = ""; const vy = -520, ys: number[] = []; for (let i = 0; i < 12; i++) { const y = 26 * Math.pow(1.42, i) - 22; if (y > h + 60) break; ys.push(y); } const X = (k: number, y: number) => (k * (y - vy)) / 520;
  if (across) for (const y of ys.slice(1)) d += `M${X0 - 300} ${f1(y)}H${X1}`;
  if (n) for (let i = -n; i <= n; i++) { const k = i * (1500 / n / 2); if (!stagger) { d += `M${f1(X(k, 0))} 0L${f1(X(k, h + 60))} ${h + 60}`; continue; } for (let j = 0; j + 1 < ys.length; j++) { const q = k + (j % 2 ? 750 / n / 2 : 0); d += `M${f1(X(q, ys[j]))} ${f1(ys[j])}L${f1(X(q, ys[j + 1]))} ${f1(ys[j + 1])}`; } } void seed;
  return d;
}
const waves = (u: PartUse, c: Ctx, h: number, n: number) => { const t = Math.floor(c.frame / 4) * 4; let a = "", b = ""; for (let i = 0; i < n; i++) { const y = 18 + Math.pow((i + 1) / (n + 1), 1.35) * (h - 30), s = 0.5 + y / 380, l = (60 + R(u, `l${i}`) * 90) * s, x = ((R(u, `w${i}`) * 1500 + t * 0.7 * s) % 1500) - 750, q = `M${f1(x)} ${f1(y)}Q${f1(x + l * 0.5)} ${f1(y - 11 * s)} ${f1(x + l)} ${f1(y)}Q${f1(x + l * 0.5)} ${f1(y - 3 * s)} ${f1(x)} ${f1(y)}Z`; if (i % 3) a += q; else b += q; } return [a, b]; };
function ground(id: string, u: PartUse, c: Ctx): React.ReactNode {
  const g = FLOORS[id] ?? { col: "#e8ad68", mark: "grit" as const }, h = num(u.o?.h, 760), dark = nightly(c), wet = c.L.wx.wet > 0.3 && u.y >= FLOOR - 5 && c.L.wx.wet > 0, airless = inkId() === "space" && !id.startsWith("floor_"), own = id.startsWith("floor_") ? blend(inksNow().floor, g.col, 0.25) : airless ? "#9a97b4" : g.col, col = airless ? own : ink(c, own), tone = dark ? blend(col, "#0d0722", 0.55) : shadeOf(col), lite = blend(col, "#ffffff", dark ? 0.12 : 0.34);
  const plane = (y0: number, y1: number, base: string, deep: string, k = 1) => <g><rect x={X0 - 300} y={y0} width={X1 - X0 + 300} height={y1 - y0} fill={base} /><Dots box={{ x0: X0 - 300, y0: y0 + 14, x1: X1, y1 }} gap={20} color={deep} tone={(x, y) => k * (0.05 + 0.9 * Math.pow((y - y0) / 640, 1.25) + 0.16 * Math.abs(x) / 540)} /></g>;
  let marks: React.ReactNode = null;
  const strokes = (n: number, w0: number) => { let d = ""; for (let i = 0; i < n; i++) { const y = 46 + Math.pow(R(u, `by${i}`), 0.85) * 600, x = (R(u, `bx${i}`) - 0.5) * 1120, s = 0.55 + y / 380, l = w0 * s; d += `M${f1(x)} ${f1(y)}Q${f1(x + l * 0.4)} ${f1(y - 7 * s)} ${f1(x + l)} ${f1(y - 1)}Q${f1(x + l * 0.45)} ${f1(y - 1.5 * s)} ${f1(x)} ${f1(y)}Z`; } return d; };
  const tufts = (n: number) => { let d = ""; for (let i = 0; i < n; i++) { const y = 34 + Math.pow(R(u, `ty${i}`), 0.8) * 620, x = (R(u, `tx${i}`) - 0.5) * 1140, s = 0.7 + y / 380; for (const [dx, hh, b] of [[-11, 21, -10], [-4, 33, -3], [4, 30, 5], [11, 19, 12]]) d += `M${f1(x + (dx - 3) * s)} ${f1(y)}Q${f1(x + (dx + b * 0.2) * s)} ${f1(y - hh * 0.6 * s)} ${f1(x + (dx + b) * s)} ${f1(y - hh * s)}Q${f1(x + (dx + b * 0.5 + 4) * s)} ${f1(y - hh * 0.5 * s)} ${f1(x + (dx + 4) * s)} ${f1(y)}Z`; } return d; };
  switch (g.mark) {
    case "tile": marks = <path d={boards(h, true, 6, 1, false)} {...pen(3, tone)} />; break;
    case "plank": marks = <path d={boards(h, false, 9, 1, false) + boards(h, false, 0, 1, true)} {...pen(3.4, tone)} />; break;
    case "deck": marks = <path d={boards(h, true, 0, 1, false)} {...pen(3.4, tone)} />; break;
    case "brick": marks = <path d={boards(h, true, 9, 1, true)} {...pen(3, tone)} />; break;
    case "tuft": marks = <><path d={strokes(9, 90)} fill={lite} /><path d={tufts(15)} fill={dark ? tone : "#14612e"} /></>; break;
    case "grit": marks = <><path d={strokes(8, 110)} fill={lite} /><path d={strokes(17, 46)} fill={tone} /></>; break;
    case "crop": { let d = ""; for (let r = 0; r < 7; r++) { const y = 30 + r * r * 13 + r * 24, s = 0.6 + y / 380, n = Math.round(17 / s); for (let i = 0; i <= n; i++) { const x = -640 + (i / n) * 1280 + (r % 2) * 22; d += `M${f1(x - 10 * s)} ${f1(y)}L${f1(x - 15 * s)} ${f1(y - 27 * s)}L${f1(x - 3 * s)} ${f1(y - 8 * s)}L${f1(x)} ${f1(y - 40 * s)}L${f1(x + 5 * s)} ${f1(y - 8 * s)}L${f1(x + 16 * s)} ${f1(y - 25 * s)}L${f1(x + 11 * s)} ${f1(y)}Z`; } } marks = <path d={d} fill={dark ? tone : id === "ground_mustard" ? "#c77d0a" : "#14702e"} />; break; }
    case "road": case "path": { const road = g.mark === "road", lane = ink(c, road ? "#6f6aa6" : "#e8ad68"); marks = road ? <><path d="M-9 34H9L12 78H-12ZM-15 124H15L20 196H-20ZM-26 262H26L36 380H-36ZM-46 470H46L62 640H-62Z" fill={dark ? "#a9b4f2" : PAPER} /><path d={strokes(12, 60)} fill={tone} /></> : <><path d={`M-130 0H130L640 ${h}H-640Z`} fill={lane} />{LANE.map((q) => <path key={q.w} d={q.d} fill="none" stroke={dark ? blend(lane, "#0d0722", 0.5) : shadeOf(lane)} strokeWidth={q.w.toFixed(1)} strokeLinecap="round" strokeDasharray={`0.01 ${(q.gap - 0.01).toFixed(2)}`} />)}<path d={`M-130 0L-640 ${h}M130 0L640 ${h}`} {...pen(5)} /><path d={strokes(11, 60)} fill={shadeOf(lane)} /><path d={tufts(6)} fill={dark ? tone : "#14612e"} /></>; break; }
    case "rug": marks = <g transform="translate(0 120)"><path d="M-400 0H400L560 340H-560Z" fill={ink(c, "#ffb82e")} stroke={INK} strokeWidth={6} /><path d="M-356 26H356L488 310H-488Z" fill={ink(c, "#2d3fb0")} stroke={INK} strokeWidth={4} /></g>; break;
  }
  const puddle = wet && !id.startsWith("floor") ? <g>{[0, 1, 2].map((i) => { const x = (R(u, `qx${i}`) - 0.5) * 900, y = 130 + i * 180, s = 0.9 + i * 0.4; return <g key={i} transform={`translate(${f1(x)} ${y}) scale(${s})`}><path d="M-96 0C-88 -20 -20 -24 14 -18C60 -22 108 -8 88 8C64 24 -78 24 -96 0Z" fill={dark ? "#6d62cf" : "#9adcf5"} stroke={INK} strokeWidth={3.5} /><path d="M-50 -2Q-20 -14 24 -9Q-10 -8 -50 -2ZM10 9Q40 2 66 4Q40 8 10 9Z" fill="#ffffff" /></g>; })}</g> : null;
  const rim = <path d={`M${X0 - 300} 0H${X1}`} {...pen(id.startsWith("floor") ? 7 : 5.5)} />;
  if (g.mark === "water") {
    const sh = Math.max(0.05, Math.min(1, num(u.o?.shore, 1))), hh = h * sh + 12, [a, b] = waves(u, c, hh, 26), bank = ink(c, "#e8ad68");
    return <g>{plane(0, sh < 1 ? hh : h + 400, col, tone, 0.8)}<path d={a} fill={dark ? "#a9b4f2" : "#ffffff"} /><path d={b} fill={INK} />{sh < 1 ? <g transform={`translate(0 ${f1(h * sh)})`}>{plane(0, h + 200, bank, dark ? blend(bank, "#0d0722", 0.5) : shadeOf(bank))}<path d={`M${X0 - 300} 0Q-300 -22 0 2T${X1} -6V16Q200 24 -100 14T${X0 - 300} 18Z`} fill={INK} /><path d={strokes(12, 60)} fill={shadeOf(bank)} /></g> : null}{rim}</g>;
  }
  return <g>{plane(0, h + 400, col, tone)}{marks}{puddle}{h > 500 ? <path d={front(u, g.mark === "tuft" || g.mark === "crop" || g.mark === "path")} fill={INK} /> : null}{rim}</g>;
}

// ───────────── what grows ─────────────
function crown(u: PartUse, c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string, fruit?: string): React.ReactNode {
  const n = 11, at = (i: number) => { const a = (i / n) * Math.PI * 2 - 1.2, k = 0.9 + R(u, `c${i % n}`) * 0.2; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; }; let d = "", leaf = "", lit = "";
  for (let i = 0; i < n; i++) { const [x, y] = at(i), [x1, y1] = at(i + 1), mx = (x + x1) / 2 - cx, my = (y + y1) / 2 - cy; if (!i) d = `M${f1(x)} ${f1(y)}`; d += `Q${f1(cx + mx * 1.4)} ${f1(cy + my * 1.4)} ${f1(x1)} ${f1(y1)}`; }
  // clumps of leaves cut in black on the dark side, in light on the other
  for (let i = 0; i < 9; i++) { const a = R(u, `a${i}`) * 6.28, q = 0.2 + R(u, `q${i}`) * 0.55, x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q, s = 13 + R(u, `z${i}`) * 9, p = `M${f1(x - s * 1.5)} ${f1(y)}Q${f1(x - s * 0.9)} ${f1(y - s)} ${f1(x - s * 0.2)} ${f1(y - s * 0.1)}Q${f1(x + s * 0.5)} ${f1(y - s * 0.9)} ${f1(x + s * 1.4)} ${f1(y + s * 0.2)}Q${f1(x + s * 0.5)} ${f1(y - s * 0.25)} ${f1(x - s * 0.1)} ${f1(y + s * 0.5)}Q${f1(x - s * 0.8)} ${f1(y - s * 0.3)} ${f1(x - s * 1.5)} ${f1(y)}Z`; if (x + y > cx + cy) leaf += p; else lit += p; }
  return <g><Shape d={`${d}Z`} fill={col} o={{ w: 5.4, deep: 0.26, night: nightly(c), gap: 13, raw: true }} /><path d={leaf} fill={INK} /><path d={lit} fill={blend(ink(c, col), "#ffffff", 0.35)} />{fruit ? [...Array(8)].map((_, i) => <circle key={i} cx={f1(cx + (R(u, `fx${i}`) - 0.5) * rx * 1.5)} cy={f1(cy + (R(u, `fy${i}`) - 0.5) * ry * 1.3)} r={11} fill={ink(c, fruit)} stroke={INK} strokeWidth={3.4} />) : null}</g>;
}
const trunk = (c: Ctx, h: number, w: number, lean = 0) => <g><Shape d={`M${-w} 0C${-w * 0.6} ${-h * 0.35} ${f1(lean - w * 0.55)} ${-h * 0.6} ${f1(lean - w * 0.6)} ${-h}L${f1(lean + w * 0.6)} ${-h}C${f1(lean + w * 0.5)} ${-h * 0.6} ${w * 0.6} ${-h * 0.35} ${w * 1.1} 0Z`} fill="#b5673a" o={{ w: 5, deep: 0.42, night: nightly(c), raw: true }} />{w > 12 ? <path d={`M${-w * 0.4} ${-h * 0.2}q${w * 0.2} ${-h * 0.14} ${w * 0.1} ${-h * 0.3}q${w * 0.3} ${h * 0.14} ${-w * 0.1} ${h * 0.3}Z`} fill={INK} /> : null}</g>;
const frond = (x: number, y: number, a: number, l: number) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.7 + l * 0.36, qx = x + Math.cos(a) * l * 0.6, qy = y + Math.sin(a) * l * 0.85 - l * 0.14, up: string[] = [], dn: string[] = []; for (let i = 0; i <= 8; i++) { const t = i / 8, px = (1 - t) ** 2 * x + 2 * t * (1 - t) * qx + t * t * ex, py = (1 - t) ** 2 * y + 2 * t * (1 - t) * qy + t * t * ey, k = l * 0.21 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.14)); up.push(`${f1(px)} ${f1(py - k * 0.22)}`); dn.push(`${f1(px + Math.cos(a) * k * 0.6)} ${f1(py + k)}`, `${f1(px + Math.cos(a) * k * 0.35)} ${f1(py + k * 0.25)}`); } return `M${up.join("L")}L${dn.reverse().join("L")}Z`; };
const palm = (u: PartUse, c: Ctx, h: number, fruit: string | null, thin = 1) => { const lean = (R(u, "l") - 0.5) * 90; return <g>{trunk(c, h, 15 * thin, lean)}<path d={[...Array(8)].map((_, i) => { const x = lean * ((i + 1) / 9) ** 1.5, y = (-h * (i + 1)) / 9; return `M${f1(x - 10 * thin)} ${f1(y)}Q${f1(x)} ${f1(y + 8)} ${f1(x + 10 * thin)} ${f1(y - 1)}Q${f1(x)} ${f1(y + 3)} ${f1(x - 10 * thin)} ${f1(y)}Z`; }).join("")} fill={INK} />{[-2.9, -0.1, 3.3, -2.35, -0.6, -1.75, -1.15].map((a, i) => <Shape key={a} d={frond(lean, -h, a, 142)} fill={i < 3 ? "#1f8f3e" : "#4fbf3a"} o={{ w: 3.8, deep: 0.2, night: nightly(c), raw: true }} />)}{fruit ? [-13, 4, 18].map((x, i) => <circle key={x} cx={f1(lean + x)} cy={f1(-h + 14 + (i % 2) * 8)} r={13} fill={ink(c, fruit)} stroke={INK} strokeWidth={4} />) : null}</g>; };
const blades = (u: PartUse, c: Ctx, n: number, gap: number, h: number, head: "plume" | "cob" | null) => { let d = ""; const tips: [number, number][] = [], a = Math.sin(c.frame / 40 + u.v * 9) * 5; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, hh = h * (0.7 + R(u, `h${i}`) * 0.45), tx = x * 1.5 + a + (R(u, `t${i}`) - 0.5) * 16; d += `M${f1(x - 5)} 0Q${f1(x - 3)} ${f1(-hh * 0.6)} ${f1(tx)} ${f1(-hh)}Q${f1(x + 5)} ${f1(-hh * 0.55)} ${f1(x + 5)} 0Z`; tips.push([tx, -hh]); } return <g><path d={d} fill={nightly(c) ? "#2c1c5e" : "#1f8f3e"} stroke={INK} strokeWidth={3} strokeLinejoin="round" />{head ? tips.filter((_, i) => i % 2 === 0).map(([x, y], i) => <path key={i} d={head === "plume" ? `M${f1(x)} ${f1(y + 12)}C${f1(x - 16)} ${f1(y - 14)} ${f1(x - 4)} ${f1(y - 52)} ${f1(x + 8)} ${f1(y - 60)}C${f1(x + 18)} ${f1(y - 26)} ${f1(x + 13)} ${f1(y - 4)} ${f1(x)} ${f1(y + 12)}Z` : `M${f1(x - 8)} ${f1(y)}a8 20 0 1 0 16 0a8 20 0 1 0 -16 0Z`} fill={head === "plume" ? ink(c, "#ffffff") : ink(c, "#a5562a")} stroke={INK} strokeWidth={3} strokeLinejoin="round" />) : null}</g>; };
const bamboo = (u: PartUse, c: Ctx) => { let d = "", ring = "", leaf = ""; for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 23, h = 380 + R(u, `h${i}`) * 170, tx = x * 2.6 + (R(u, `t${i}`) - 0.5) * 60; d += `M${f1(x)} 0Q${f1(x)} ${f1(-h * 0.6)} ${f1(tx)} ${f1(-h)}`; for (let k = 0; k < 8; k++) { const t = 0.1 + k * 0.12, px = (1 - t * t) * x + t * t * tx, py = -(2 * t * (1 - t) * h * 0.6 + t * t * h), s = k % 2 ? 1 : -1; ring += `M${f1(px - 7)} ${f1(py)}h14`; if (k > 2) leaf += `M${f1(px)} ${f1(py)}q${s * 24} -8 ${s * 46} 18q${-s * 28} 4 ${-s * 46} -18Z`; } } return <g><path d={d} {...pen(18)} /><path d={d} {...pen(10, ink(c, "#a8d24a"))} /><path d={ring} {...pen(3.4)} /><path d={leaf} fill={ink(c, "#3fa83a")} stroke={INK} strokeWidth={3} strokeLinejoin="round" /></g>; };
const banana = (u: PartUse, c: Ctx) => { const h = 150 + R(u, "h") * 60; return <g>{trunk(c, h + 6, 16)}{[-2.75, -0.4, -2.2, -1.0, -1.6].map((a, i) => { const l = 158, ex = Math.cos(a) * l, ey = -h + Math.sin(a) * l * 0.9 + 40, nx = Math.cos(a) * 60, ny = -h + Math.sin(a) * l * 0.95; return <g key={i}><Shape d={`M0 ${f1(-h)}Q${f1(nx - 34)} ${f1(ny - 26)} ${f1(ex)} ${f1(ey)}Q${f1(nx + 30)} ${f1(ny + 38)} 0 ${f1(-h)}Z`} fill={i < 2 ? "#2f9a3a" : "#74cc3a"} o={{ w: 4.4, deep: 0.24, night: nightly(c), raw: true }} /><path d={`M0 ${f1(-h)}Q${f1(nx)} ${f1(ny + 6)} ${f1(ex)} ${f1(ey)}`} {...pen(3.4)} /></g>; })}</g>; };
function grown(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  const l = (R(u, "l") - 0.5) * 40, h = 170 + R(u, "h") * 90, G = "#45b83c";
  switch (id) {
    case "tree_generic": return <g>{trunk(c, h, 22, l)}{crown(u, c, l, -h - 84, 132, 112, G)}</g>;
    case "mango": return <g>{trunk(c, h, 26, l)}{crown(u, c, l, -h - 90, 172, 122, "#2f9a3a", "#ffc21a")}</g>;
    case "jackfruit": return <g>{trunk(c, h, 26, l)}{crown(u, c, l, -h - 96, 140, 128, "#3aa53a", "#d9cf3a")}</g>;
    case "kadam": return <g>{trunk(c, h + 60, 20, l)}{crown(u, c, l, -h - 150, 126, 126, G, "#ff9a1f")}</g>;
    case "krishnachura": return <g>{trunk(c, h, 22, l)}{crown(u, c, l, -h - 76, 190, 96, "#f0402e")}</g>;
    case "shimul": return <g>{trunk(c, h + 80, 22, l)}{crown(u, c, l, -h - 160, 134, 110, "#f0503e")}</g>;
    case "banyan": return <g>{trunk(c, 260, 58, 0)}<path d="M-190 -330C-196 -220 -186 -90 -194 0M-120 -300C-114 -190 -126 -80 -118 0M132 -310C138 -200 124 -90 134 0M206 -330C200 -220 212 -110 204 0" {...pen(8)} />{crown(u, c, 0, -400, 310, 168, "#2f9a3a")}</g>;
    case "jhau": return <g>{trunk(c, 420, 13, l)}<path d={[...Array(22)].map((_, i) => { const y = -120 - i * 17, s = i % 2 ? 1 : -1, w = 92 - i * 3.4; return `M${f1(l * 0.7)} ${y}q${s * w * 0.5} -12 ${s * w} 28q${-s * w * 0.5} -18 ${-s * w} -20Z`; }).join("")} fill={ink(c, "#2f9a3a")} stroke={INK} strokeWidth={3} strokeLinejoin="round" /></g>;
    case "palm_coconut": return palm(u, c, 400 + R(u, "ph") * 110, "#a8c83a");
    case "palm_betel": return palm(u, c, 440 + R(u, "ph") * 90, null, 0.6);
    case "palm_date": return palm(u, c, 260 + R(u, "ph") * 80, "#ff9a1f", 1.2);
    case "banana": return banana(u, c);
    case "bamboo": return bamboo(u, c);
    case "bush": return crown(u, c, 0, -44, 86, 50, G);
    case "grass_tufts": return blades(u, c, 9, 11, 52, null);
    case "reeds": return blades(u, c, 8, 15, 170, "cob");
    case "kash": return blades(u, c, 8, 17, 170, "plume");
  }
  return undefined;
}

// ───────────── rooms ─────────────
/** the light in a room comes in from the upper left: the far corner is a black wedge, and dots gather all round */
function walled(c: Ctx, u: PartUse): React.ReactNode {
  const dark = nightly(c), lamp = lampLit(c), v = dark ? "#0c0720" : lamp ? "#1f0f4c" : inksNow().dot, top = -1240;
  const key = `w${dark}${lamp}${inkId()}`, had = skies.get(key); if (had) return had;
  const node = <g opacity={dark ? 0.92 : lamp ? 0.96 : 0.74}>{lamp ? <Dots box={{ x0: -700, y0: top, x1: 640, y1: -120 }} gap={26} color="#ffd93b" tone={(x, y) => 0.85 * Math.max(0, 1 - Math.hypot(x + 90, (y + 760) * 0.8) / 470)} /> : null}<Dots box={{ x0: -870, y0: top - 330, x1: 870, y1: -34 }} gap={26} color={v} tone={(x, y) => { const r = Math.hypot((x + 110) * 0.95, (y + 560) * 0.74), corner = (x * 0.75 - y * 0.62 - 760) / 420; return Math.max((r - (dark ? 200 : lamp ? 330 : 270)) / (lamp ? 300 : 500), corner); }} />{lamp ? <path d={`M-870 ${top - 40}H-300L-420 -1000L-560 -900L-640 -640L-760 -420L-870 -300ZM870 ${top - 40}H250L430 -1040L560 -880L650 -560L760 -330L870 -240Z`} fill="#120a2e" opacity={0.86} /> : null}</g>;
  skies.set(key, node); return node;
}

/** a wall is the page's own ink with a breath of its own colour in it */
const wallInk = (c: string): string => { const q = parse(c); if (!q) return "#35b8b0"; const [h, s, l] = hsl(q); if (l < 0.3) return print(c); const b = inksNow().wall, own = s < 0.1 ? b : blend(b, fromHsl(h, Math.min(0.7, s * 1.2), 0.62), 0.24); return l < 0.6 ? blend(own, shadeOf(own), (0.6 - l) * 1.3) : own; };
const lidLamp = inked("far", { night: false, mix: () => "#1f0f4c" });
const lid = inked("far", { night: false, mix: () => inksNow().lid });
const wallLit = inked("mid", { night: false, mix: wallInk }), wallDark = inked("mid", { night: true }), wallLamp = inked("mid", { night: false, mix: (c) => blend(wallInk(c), "#5a2a6a", 0.3) }), nightGlass = inked("mid", { night: false, sky: "#3a2490" });
/** a grilled window: what is outside in two flat inks (sky and trees, or roofs with a lit window), the bars solid black, the curtains swept aside */
function windowed(u: PartUse, c: Ctx, w: number, h: number, city: boolean): React.ReactNode {
  const night = c.L.day.dark > 0.5, cloth = c.pal.cloth[Math.floor(u.v * c.pal.cloth.length)] ?? "#c84a4a", x = -w / 2, id = `${c.uid}hw${Math.round(u.v * 1e6)}`, sk = SKY[skyHour({ ...c.L, dark: c.L.day.dark } as PlaceLight)], far = night ? "#150e2e" : "#2fa07a";
  let line = `M${x} 10`; for (let i = 0; i <= 6; i++) { const bx = x + (i / 6) * w, by = -h * (0.24 + R(u, `o${i}`) * 0.2); line += city ? `V${f1(by)}H${f1(bx + w / 6)}` : `Q${f1(bx - w / 12)} ${f1(by - 34)} ${f1(bx)} ${f1(by)}`; }
  const wood = { w: 5, deep: 0.3, raw: true }, frame = city ? "#a5abd0" : "#b5673a";
  return <g><Shape d={`M${x - 18} ${-h - 18}H${-x + 18}V18H${x - 18}Z`} fill={frame} o={wood} />
    <clipPath id={id}><path d={`M${x} ${-h}H${-x}V0H${x}Z`} /></clipPath>
    <g clipPath={`url(#${id})`}><path d={`M${x} ${-h}H${-x}V0H${x}Z`} fill={sk.base} /><Dots box={{ x0: x, y0: -h, x1: -x, y1: 0 }} gap={15} color={sk.dot} tone={(_, y) => 0.95 * Math.max(0, -y / h - 0.25)} />
      {night ? <><circle cx={w * 0.2} cy={-h * 0.74} r={w * 0.1} fill="#fff6d8" stroke={INK} strokeWidth={4} /><path d={`M${f1(-w * 0.28)} ${f1(-h * 0.82)}h.01M${f1(-w * 0.1)} ${f1(-h * 0.62)}h.01M${f1(w * 0.36)} ${f1(-h * 0.5)}h.01`} {...pen(8, "#fff3b8")} /></> : <path d={`M${f1(-w * 0.3)} ${f1(-h * 0.7)}q14 -26 34 -12q22 -18 34 8q18 2 10 16H${f1(-w * 0.3)}Z`} fill={PAPER} stroke={INK} strokeWidth={3.4} />}
      <path d={`${line}V20H${x}Z`} fill={far} stroke={INK} strokeWidth={4} />{night && city ? <path d={`M${f1(-w * 0.2)} ${f1(-h * 0.14)}h.01M${f1(w * 0.1)} ${f1(-h * 0.2)}h.01M${f1(w * 0.3)} ${f1(-h * 0.1)}h.01`} {...pen(14, "#ffd93b")} strokeLinecap="square" /> : null}</g>
    <path d={city ? `M0 ${-h}V0` : [1, 2, 3, 4, 5].map((i) => `M${f1(x + (i * w) / 6)} ${-h}V0`).join("") + `M${x} ${-h / 2}H${-x}`} {...pen(city ? 12 : 6)} /><path d={`M${x} ${-h}H${-x}V0H${x}Z`} fill="none" stroke={INK} strokeWidth={5} />
    {[1, -1].map((s) => <Shape key={s} d={`M${f1(s * (x - 14))} ${-h - 14}H${f1(s * (x + w * 0.27))}Q${f1(s * (x + w * 0.2))} ${f1(-h * 0.45)} ${f1(s * (x + 6))} ${f1(-h * 0.34)}Q${f1(s * (x + 20))} ${f1(-h * 0.1)} ${f1(s * (x + 12))} 14H${f1(s * (x - 14))}Z`} fill={print(cloth)} o={{ w: 4.4, deep: 0.3, raw: true, night: false }} />)}
    <Shape d={`M${x - 28} 14H${-x + 28}V34H${x - 28}Z`} fill={frame} o={wood} /></g>;
}
/** the front of the picture runs to black: grass right under our nose, or a shadow with a brushed edge */
const front = (u: PartUse, green: boolean): string => { let d = "M-900 1200V640"; if (green) { for (let i = 0; i < 46; i++) { const x = -640 + i * 28 + R(u, `gx${i}`) * 16, side = Math.min(1, Math.abs(x) / 520), h = 24 + side * side * 120 + R(u, `gh${i}`) * 46, b = (R(u, `gb${i}`) - 0.5) * 46; d += `L${f1(x - 11)} 632Q${f1(x + b * 0.2 - 4)} ${f1(632 - h * 0.6)} ${f1(x + b)} ${f1(632 - h)}Q${f1(x + b * 0.4 + 9)} ${f1(632 - h * 0.5)} ${f1(x + 12)} 632`; } return `${d}L900 640V1200Z`; } d += "L-640 668"; for (let i = 0; i < 15; i++) { const x = -600 + i * 88, y = 664 - i * 11.5; d += `L${f1(x)} ${f1(y)}L${f1(x - 34 - R(u, `e${i}`) * 70)} ${f1(y - 13)}`; } return `${d}L900 470V1200Z`; };
/** the far row of a busy place: whole people in one ink with dots at their feet, an arm's length apart, so they read as distance and never as somebody of the story */
const farFolk = (u: PartUse, c: Ctx): React.ReactNode => {
  const w = num((u as { w?: number }).w, 1080) + 100, n = Math.max(3, Math.min(Math.round(w / 175), Math.round(num(u.o?.n, 6)))), h0 = hourOf(c.L), col = nightly(c) ? "#2f2370" : h0 === "low" || h0 === "dusk" ? "#b0407a" : "#6f86cf", tone = blend(col, INK, 0.45);
  return <g>{[...Array(n)].map((_, i) => { const x = -w / 2 + ((i + 0.5) * w) / n + (R(u, `x${i}`) - 0.5) * 36 + Math.sin(c.frame / 50 + i) * 6, h = 262 + R(u, `h${i}`) * 58, s = h / 100, long = R(u, `l${i}`) > 0.5, out = 3 + R(u, `a${i}`) * 5, bag = R(u, `b${i}`) > 0.6, q = (v: number) => f1(v * s);
    const d = `M${q(-8)} ${q(-72)}Q${q(-7)} ${q(-79)} 0 ${q(-79)}Q${q(7)} ${q(-79)} ${q(8)} ${q(-72)}L${q(8 + out)} ${q(-44)}L${q(4.6 + out)} ${q(-42)}L${q(7)} ${q(-60)}L${long ? `${q(11)} ${q(-7)}L${q(5)} ${q(-7)}V0H${q(1)}V${q(-7)}H${q(-1)}V0H${q(-5)}V${q(-7)}L${q(-11)} ${q(-7)}` : `${q(7.4)} ${q(-38)}L${q(6.6)} 0H${q(1.2)}L0 ${q(-34)}L${q(-1.2)} 0H${q(-6.6)}L${q(-7.4)} ${q(-38)}`}L${q(-7)} ${q(-60)}L${q(-4.6 - out)} ${q(-42)}L${q(-8 - out)} ${q(-44)}Z`;
    return <g key={i} transform={`translate(${f1(x)} 0)`}><path d={d} fill={col} stroke={tone} strokeWidth={3} strokeLinejoin="round" /><path d={`M${q(-7)} ${q(-88)}a${q(7)} ${q(8)} 0 1 1 ${q(14)} 0a${q(7)} ${q(8)} 0 1 1 ${q(-14)} 0Z`} fill={col} stroke={tone} strokeWidth={3} />{bag ? <path d={`M${q(4 + out)} ${q(-43)}h${q(8)}l${q(1.5)} ${q(14)}h${q(-11)}Z`} fill={tone} /> : null}</g>; })}
    <Dots box={{ x0: -w / 2, y0: -190, x1: w / 2, y1: -4 }} gap={13} color={tone} tone={(x, y) => { const at = ((((x + w / 2) % (w / n)) / (w / n)) - 0.5) * (w / n); return Math.abs(at) > 24 ? 0 : 0.75 * ((y + 190) / 190); }} /></g>;
};
const SHADOWY = /^(frame_|bars_cell)/;
const black = inked("near", { black: true });
/** the parts of a place the comic draws from scratch, and the few it draws over; every other part is inked shape by shape */
export function drawPart(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  if (id.startsWith("ground_") || id.startsWith("floor_") || id === "void_grid" || id === "flood_water") return ground(id, u, c);
  if (SHADOWY.test(id) && !/curtain/.test(id)) { const def = partOf(id); return def ? restyle(handDown(def.draw(u, c)), black, { dark: false, uid: c.uid }, "fr") : undefined; }
  if (id.startsWith("wall_") && id !== "wall_clock") { const def = partOf(id); return def ? <g>{restyle(handDown(def.draw(u, c)), nightly(c) ? wallDark : lampLit(c) ? wallLamp : wallLit, { dark: false, uid: c.uid }, "wl")}{walled(c, u)}</g> : undefined; }
  // the ceiling lies in shadow: a dark lid on the room
  if (id.startsWith("ceiling_") && !nightly(c)) { const def = partOf(id); return def ? restyle(handDown(def.draw(u, c)), lampLit(c) ? lidLamp : lid, { dark: false, uid: c.uid }, "ce") : undefined; }
  if (id === "window_grille") return windowed(u, c, 260, 300, String(u.o?.view) === "city"); if (id === "window_glass") return windowed(u, c, 390, 280, true);
  // any other opening shows the night's own colour after dark
  if (/^(porthole|bus_windows|door_|arch)/.test(id) && c.L.day.dark > 0.5) { const def = partOf(id); return def ? restyle(handDown(def.draw(u, c)), nightGlass, { dark: false, uid: c.uid }, "ng") : undefined; }
  switch (id) {
    case "sky_dome": case "stars": case "overlay_soot": case "puddles": return null; // (wet ground has its own puddles, in the colour of its rain)
    case "crowd_strip": return farFolk(u, c);
    case "fog_bank": return <g><Dots box={{ x0: -900, y0: -330, x1: 900, y1: 40 }} gap={26} color={PAPER} tone={(_, y) => 0.75 * Math.sin((Math.PI * (y + 330)) / 370)} /></g>;
    case "sun": return sun(c);
    case "moon": return moon(c);
    case "cloud_cumulus": case "cloud_wisp": return cloud(u, c, false);
    case "cloud_monsoon": case "cloud_anvil": return cloud(u, c, true);
    case "birds": return birds(u, c);
    case "treeline_village": return ridge(u, c, 74, 60, 104, ink(c, "#2fa07a"), "crown");
    case "jungle_canopy": return ridge(u, c, 120, 90, 120, ink(c, "#1f8a5e"), "crown");
    case "hills_low": case "hills_tea": return <g>{ridge(u, c, 110, 230, 420, ink(c, hourOf(c.L) === "low" ? "#8a2f63" : "#6a7fd8"), "hill")}{ridge({ ...u, v: (u.v * 3.7) % 1 }, c, 40, 70, 330, ink(c, "#2fa07a"), "hill")}</g>;
    case "field_horizon": return ridge(u, c, 30, 30, 96, ink(c, "#2fa07a"), "crown");
    case "river_far_bank": return ridge(u, c, 40, 34, 84, ink(c, "#2fa07a"), "crown");
  }
  return grown(id, u, c);
}

/** the world on a ride: the sky is the page's own, bands of ground are flat ink */
const onRide = inked("near", { night: false }), strips = new Map<string, ShapeProps[]>();
const ride: Paint = (tag, p, ctx) => {
  const w = num(p.width), h = num(p.height), y = num(p.y);
  if (tag === "rect" && w >= 1000) {
    if (y < 40) return null; if (h < 24) return { ...p, stroke: undefined, fill: h < 9 ? INK : print(String(p.fill)) };
    // a band of road, water or field: the page's dots lie still on it while the world runs by
    const key = `${p.x}|${y}|${w}|${h}|${p.fill}`, had = strips.get(key); if (had) return had;
    const col = print(String(p.fill)), tone = shadeOf(col), d = `M-330 ${f1(y)}H1410V${f1(y + h)}H-330Z`, out: ShapeProps[] = [{ as: "path", d, fill: col }, ...field({ x0: -330, y0: y + 10, x1: 1410, y1: y + h }, 22, (x, q) => 0.1 + 0.75 * ((q - y) / Math.max(h, 220)) + (0.2 * Math.abs(x - 540)) / 700).map((q): ShapeProps => ({ as: "path", d: q.d, fill: "none", stroke: tone, strokeWidth: +q.w.toFixed(1), strokeLinecap: "round", strokeDasharray: `0.01 ${(q.gap - 0.01).toFixed(2)}` })), { as: "path", d: `M-330 ${f1(y)}H1410`, fill: "none", stroke: INK, strokeWidth: 6 }];
    if (strips.size > 40) strips.clear(); strips.set(key, out); return out;
  }
  if (tag === "circle" && num(p.r) === 84) return { ...p, fill: "#fff6d8", stroke: INK, strokeWidth: 9 };
  // the cloud of a ride is three ovals: the first becomes one inked cloud, the others go
  if (tag === "ellipse" && !p.stroke && num(p.ry) > 30 && num(p.ry) < 40) return num(p.rx) === 120 ? passes(CLOUD, String(p.fill) === "#ffffff" ? PAPER : String(p.fill), { w: 5, deep: 0.16, gap: 12, raw: true }).map(({ key: _, ...q }) => ({ as: "path", ...q }) as ShapeProps) : null;
  return onRide(tag, p, ctx);
};
export const place: PlaceHand = {
  page: (plan, L, o) => {
    if (!o.outdoor) return <rect x={X0} y={Y0} width={X1 - X0} height={2600} fill="#2a1a52" />;
    const h = hourOf(L), items = plan.layers?.find((l) => l.name === "sky")?.items ?? [], s = items.find((q) => q.part === (h === "night" || h === "dusk" ? "moon" : "sun")); const at = sky(skyHour(L), s?.x ?? 780, (s?.y ?? 280) + (h === "low" ? (1 - L.day.sun) * 420 * (s?.s ?? 1) : 0));
    // on a ride the air itself is streaked
    if (plan.layers) return at;
    let d = ""; for (let i = 0; i < 13; i++) { const l = 160 + rand(9, `l${i}`) * 300, x = 1300 - ((rand(9, `x${i}`) * 1900 + o.frame * (34 + rand(9, `v${i}`) * 26)) % 1900), y = 470 + rand(9, `y${i}`) * 640; d += `M${f1(x)} ${f1(y)}L${f1(x + l)} ${f1(y - 3)}L${f1(x + l)} ${f1(y + 4)}Z`; }
    return <g>{at}<path d={d} fill={h === "night" ? "#a9b4f2" : "#ffffff"} /></g>;
  },
  part: drawPart,
  piece: (kind, frame, dark) => (kind === "tree" ? <g transform="translate(190 60)"><Shape d="M-44 0C-26 -143 -24 -246 -26 -410L26 -410C22 -246 26 -143 48 0Z" fill="#b5673a" o={{ w: 6, deep: 0.42, night: dark }} /><g transform={`rotate(${f1(Math.sin(frame / 40) * 0.8)} 0 -400)`}>{crown({ part: "", x: 0, y: 0, s: 1, v: 0.37 }, { L: { dark: dark ? 1 : 0 } } as unknown as Ctx, 0, -540, 226, 180, "#45b83c")}</g></g> : undefined),
  paint: (depth) => inked(depth),
  ride,
};
