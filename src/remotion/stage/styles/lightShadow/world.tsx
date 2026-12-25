import React from "react";
import type { Ctx } from "../../../place/parts/kit";
import type { PartUse } from "../../../place/types";
import { H, W } from "../../catalog";
import { hsl, lum, num, parse, restyle, type Paint, type ShapeProps } from "../../restyle";
import { rand } from "../../seed";
import { handDown, type MatterProps, type PlaceHand } from "../common";
import { lensKit } from "../figure/late";
import { EmoteMark } from "../../emote";
import { mix } from "../../travelview";
import { partOf } from "../../../place/parts";
import { Card } from "./crowd";
import type { Pose } from "../../../crowd/cards";
import type { BodyType, Outfit } from "../../../crowd/pools";
import { LAMPS, blend, lampFor, lampOf, paper, tone, type Lamp } from "./lamp";
import { shine } from "./light";
import { Floor, cloth } from "./shine";
import { dot, flower } from "./people";

/**
 * The theatre: one glowing cloth, and sheets of cut paper in front of it. A far sheet hangs away from the cloth, so it is
 * pale and its edge is soft (two wide faint strokes, never a blur: a phone draws this). A near sheet is dark, with a thin
 * lit edge and holes. Nothing of a set is ever as black as a puppet, so whoever acts is always the darkest thing there.
 */
const f1 = (v: number) => v.toFixed(1), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const R = (u: { v: number }, i: number | string) => rand(Math.floor(u.v * 4294967295), i);
type Depth = "far" | "mid" | "near";
const X0 = -420, X1 = W + 420, Y0 = -420, Y1 = H + 420;

// ───────────── the cloth ─────────────
export const Cloth: React.FC<{ lamp: Lamp; uid: string; cx?: number; cy?: number }> = ({ lamp, uid, cx = 540, cy = 800 }) => (
  <g>
    <defs>
      <radialGradient id={`${uid}lamp`} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={1240}>{lamp.glow.map((c, i) => <stop key={i} offset={[0, 0.17, 0.46, 0.78, 1][i]} stopColor={c} />)}</radialGradient>
      <pattern id={`${uid}weave`} width={8} height={8} patternUnits="userSpaceOnUse"><path d="M0 2H8M3 0V8" stroke={lamp.far} strokeWidth={1.6} opacity={0.08} /></pattern>
    </defs>
    <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={`url(#${uid}lamp)`} />
    <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={`url(#${uid}weave)`} />
  </g>
);

// ───────────── a sheet of paper ─────────────
/** a cut shape at a depth: how dark, how soft its edge, whether it has a lit rim */
function sheet(d: string, lamp: Lamp, depth: Depth, o: { col?: string; cuts?: string; rule?: "evenodd"; k?: number } = {}): React.ReactNode {
  const base = o.col ?? (depth === "far" ? lamp.far : depth === "mid" ? lamp.mid : lamp.near);
  if (depth === "far") return <g opacity={(o.k ?? 1) * 0.42} strokeLinejoin="round"><path d={d} fill="none" stroke={base} strokeWidth={17} opacity={0.22} /><path d={d} fill="none" stroke={base} strokeWidth={8} opacity={0.36} /><path d={d} fill={base} fillRule={o.rule} />{o.cuts ? <path d={o.cuts} fill={lamp.hole} opacity={0.6} /> : null}</g>;
  return <g strokeLinejoin="round">{depth === "mid" ? <path d={d} fill="none" stroke={base} strokeWidth={9} opacity={0.2} /> : null}<path d={d} fill={base} fillRule={o.rule} opacity={depth === "mid" ? 0.84 : 1} stroke={lamp.rim} strokeWidth={depth === "mid" ? 1.6 : 2.4} strokeOpacity={depth === "mid" ? 0.2 : 0.35} />{o.cuts ? <path d={o.cuts} fill={lamp.hole} opacity={depth === "mid" ? 0.66 : 0.85} /> : null}</g>;
}
const depthOf = (c: Pick<Ctx, "layer">): Depth => (c.layer === "sky" || c.layer === "far" ? "far" : c.layer === "mid" ? "mid" : "near");

// ───────────── the sky ─────────────
const CLOUD = "M-168 8C-206 -2 -190 -46 -150 -44C-148 -92 -84 -104 -58 -74C-30 -122 58 -116 70 -66C112 -88 158 -54 138 -22C176 -16 172 10 138 12C60 20 -90 18 -168 8Z";
const curls = "M-118 -14c10 -26 44 -24 44 -2c0 16 -22 16 -22 4M-20 -34c14 -34 58 -26 54 2c-4 20 -30 16 -26 0M84 -10c8 -20 36 -18 36 0";
function sky(id: string, u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode | undefined {
  if (id === "sky_dome") return null;
  if (id === "stars") return lamp.id !== "moon" ? null : <g>{[...Array(30)].map((_, i) => { const x = (R(u, `x${i}`) - 0.5) * 1160, y = R(u, `y${i}`) * 900, r = 2 + R(u, `r${i}`) * 3.4, tw = 0.55 + 0.45 * Math.sin(c.frame / 14 + i * 2.1); return <path key={i} d={i % 5 ? dot(x, y, r) : flower(x, y, r * 3, i, 4)} fill={lamp.hole} opacity={f1(tw * 0.9)} />; })}</g>;
  if (id === "sun") { const up = c.L.day.sun; if (up < 0.06 || c.L.wx.cloud > 0.55 || lamp.id === "moon") return null; const dy = (1 - up) * 460; return <g transform={`translate(0 ${f1(dy)})`}><circle r={150} fill={lamp.hole} opacity={0.18} /><circle r={104} fill={lamp.hole} opacity={0.3} /><circle r={72} fill={lamp.glow[0]} /><path d={flower(0, 0, 104, c.frame / 900, 16)} fill={lamp.glow[0]} opacity={0.75} /><circle r={50} fill="none" stroke={lamp.far} strokeWidth={3} opacity={0.35} /></g>; }
  if (id === "moon") return lamp.id !== "moon" ? null : <g><circle r={190} fill={lamp.hole} opacity={0.1} /><circle r={130} fill={lamp.hole} opacity={0.16} /><circle r={84} fill={lamp.glow[0]} /><path d={`${dot(-26, -18, 15)}${dot(20, 22, 21)}${dot(30, -30, 9)}${dot(-24, 34, 8)}`} fill={lamp.glow[1]} opacity={0.75} /></g>;
  if (id.startsWith("cloud_")) {
    const heavy = id === "cloud_monsoon" || id === "cloud_anvil" || c.L.wx.cloud > 0.6, span = W + 760, x = ((((u.x + 380 + c.frame * 0.16 * (0.6 + u.v)) % span) + span) % span) - 380 - u.x, k = 0.95 + u.v * 0.7;
    return <g transform={`translate(${f1(x / Math.max(0.2, u.s))} 0) scale(${f1(k * (u.v > 0.5 ? -1 : 1))} ${f1(k)})`}>{sheet(CLOUD, lamp, "far", { k: heavy ? 1.25 : 0.62 })}<path d={curls} fill="none" stroke={lamp.hole} strokeWidth={3.4} strokeLinecap="round" opacity={0.5} /></g>;
  }
  if (id === "birds") { const x = ((u.x + c.frame * 1.3) % (W + 500)) - 250 - u.x; return <path transform={`translate(${f1(x)} 0)`} d={[...Array(5)].map((_, i) => { const bx = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 58, by = Math.ceil(i / 2) * 30, w = 26 - i * 2, f = 13 * Math.sin(c.frame / 5 + i * 1.4); return `M${bx - w} ${f1(by - f)}Q${bx - w * 0.4} ${f1(by - f * 0.6 - 8)} ${bx} ${by}Q${bx + w * 0.4} ${f1(by - f * 0.6 - 8)} ${bx + w} ${f1(by - f)}Q${bx + w * 0.4} ${f1(by - f * 0.4)} ${bx} ${by + 8}Q${bx - w * 0.4} ${f1(by - f * 0.4)} ${bx - w} ${f1(by - f)}Z`; }).join("")} fill={lamp.mid} opacity={0.8} />; }
  if (id === "fog_bank") return <g>{[0, 1, 2].map((i) => <ellipse key={i} cx={f1(Math.sin(c.frame / 90 + i * 2) * 60 + (i - 1) * 260)} cy={i * 40} rx={480} ry={46} fill={lamp.glow[1]} opacity={0.24} />)}</g>;
  return undefined;
}

// ───────────── far lines ─────────────
function ridge(u: PartUse, lamp: Lamp, base: number, high: number, step: number, round: boolean, k = 1, depth: Depth = "far"): React.ReactNode {
  const w = (u.w ?? W) + 860, n = Math.round(w / step); let x = -w / 2, y = -base, d = `M${f1(x)} 10L${f1(x)} ${f1(y)}`;
  for (let i = 0; i < n; i++) { const x1 = x + w / n, y1 = -base - (R(u, `r${i}`) - 0.35) * high, top = Math.min(y, y1) - (round ? step * 0.42 : high * 0.22); d += `C${f1(x + (x1 - x) * 0.12)} ${f1(top)} ${f1(x1 - (x1 - x) * 0.12)} ${f1(top)} ${f1(x1)} ${f1(y1)}`; x = x1; y = y1; }
  return sheet(`${d}L${f1(x)} 10Z`, lamp, depth, { k });
}
/** a palm in one path: a leaning trunk and a star of drooping leaves with a comb of slits */
function palmPath(x: number, h: number, lean: number, l: number, w: number): string {
  const tx = x + lean, ty = -h; let d = `M${f1(x - w)} 0Q${f1(x - w * 0.6 + lean * 0.2)} ${f1(-h * 0.55)} ${f1(tx - w * 0.5)} ${f1(ty)}L${f1(tx + w * 0.5)} ${f1(ty)}Q${f1(x + w * 0.7 + lean * 0.2)} ${f1(-h * 0.55)} ${f1(x + w)} 0Z`;
  for (const a of [-2.95, -2.4, -1.85, -1.3, -0.75, -0.2, 0.25, 3.4]) { const c = Math.cos(a), s = Math.sin(a), ex = tx + c * l, ey = ty + s * l * 0.62 + l * 0.42, qx = tx + c * l * 0.62, qy = ty + s * l * 0.95 - l * 0.12; d += `M${f1(tx)} ${f1(ty)}Q${f1(qx)} ${f1(qy - l * 0.07)} ${f1(ex)} ${f1(ey)}`; for (let i = 7; i > 0; i--) { const t = i / 8, px = (1 - t) ** 2 * tx + 2 * t * (1 - t) * qx + t * t * ex, py = (1 - t) ** 2 * ty + 2 * t * (1 - t) * qy + t * t * ey; d += `L${f1(px + c * l * 0.05)} ${f1(py + l * 0.2 * (1.05 - t * 0.6))}L${f1(px - c * l * 0.02)} ${f1(py + l * 0.05)}`; } d += "Z"; }
  return d;
}
const roof = (x: number, w: number, h: number, r: number) => `M${f1(x - w / 2)} 8V${f1(-h)}H${f1(x + w / 2)}V8ZM${f1(x - w * 0.64)} ${f1(-h + 6)}L${f1(x)} ${f1(-h - r)}L${f1(x + w * 0.64)} ${f1(-h + 6)}Z`;
function far(id: string, u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode | undefined {
  switch (id) {
    case "treeline_village": return <g>{ridge(u, lamp, 96, 70, 92, true, 0.7)}{sheet([...Array(4)].map((_, i) => palmPath((R(u, `px${i}`) - 0.5) * 1100, 260 + R(u, `ph${i}`) * 150, (R(u, `pl${i}`) - 0.5) * 60, 92, 7)).join("") + roof((R(u, "h") - 0.5) * 700, 190, 96, 84), lamp, "far", { k: 1 })}{ridge({ ...u, v: (u.v * 5.3) % 1 }, lamp, 40, 40, 110, true, 0.9)}</g>;
    case "jungle_canopy": return <g>{ridge(u, lamp, 230, 130, 120, true, 0.6)}{ridge({ ...u, v: (u.v * 5.3) % 1 }, lamp, 110, 80, 96, true)}</g>;
    case "hills_low": case "hills_tea": return <g>{ridge(u, lamp, 170, 190, 320, false, 0.55)}{ridge({ ...u, v: (u.v * 3.7) % 1 }, lamp, 66, 80, 230, false, 0.9)}</g>;
    case "field_horizon": return ridge(u, lamp, 26, 30, 96, true);
    case "river_far_bank": return <g>{ridge(u, lamp, 36, 34, 78, true)}{sheet(palmPath((R(u, "p") - 0.5) * 900, 170, 24, 62, 5), lamp, "far")}</g>;
  }
  void c; return undefined;
}

// ───────────── what grows ─────────────
/** a crown as one leafy outline, with leaves of light cut into it */
function crown(u: PartUse, cx: number, cy: number, rx: number, ry: number, n = 15): { d: string; cuts: string } {
  let d = "", cuts = ""; const at = (i: number, k: number) => { const a = (i / n) * Math.PI * 2 - 1.3, q = (0.92 + R(u, `c${i % n}`) * 0.16) * k; return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]; };
  for (let i = 0; i < n; i++) { const [x, y] = at(i, 1), [x1, y1] = at(i + 1, 1), mx = (x + x1) / 2 - cx, my = (y + y1) / 2 - cy; if (!i) d = `M${f1(x)} ${f1(y)}`; d += `Q${f1(cx + mx * 1.3)} ${f1(cy + my * 1.3)} ${f1(x1)} ${f1(y1)}`; }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.6) / 26) * 0.84, x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q, t = a + 0.6, l = rx * 0.066, c = Math.cos(t), s = Math.sin(t); cuts += `M${f1(x - c * l)} ${f1(y - s * l)}Q${f1(x - s * l * 0.7)} ${f1(y + c * l * 0.7)} ${f1(x + c * l)} ${f1(y + s * l)}Q${f1(x + s * l * 0.7)} ${f1(y - c * l * 0.7)} ${f1(x - c * l)} ${f1(y - s * l)}Z`; }
  return { d: `${d}Z`, cuts };
}
const trunk = (h: number, w: number, lean = 0) => `M${f1(-w * 1.5)} 0Q${f1(-w * 0.7)} ${f1(-h * 0.2)} ${f1(lean * 0.4 - w * 0.6)} ${f1(-h * 0.55)}L${f1(lean - w * 0.55)} ${f1(-h)}H${f1(lean + w * 0.55)}L${f1(lean * 0.4 + w * 0.6)} ${f1(-h * 0.55)}Q${f1(w * 0.7)} ${f1(-h * 0.2)} ${f1(w * 1.5)} 0Z`;
/** leaf papers: every tree a dark green, red or brown the lamp shows through a little */
const leaf = (c: string, lamp: Lamp, depth: Depth) => (depth === "far" ? lamp.far : blend(tone(lamp, depth === "mid" ? 34 : 24), c, 0.08));
function tree(u: PartUse, lamp: Lamp, depth: Depth, h: number, w: number, crowns: [number, number, number, number][], green: string, fruit?: string): React.ReactNode {
  const l = (R(u, "l") - 0.5) * 40, cs = crowns.map(([x, y, a, b], i) => crown({ ...u, v: (u.v * (3.1 + i)) % 1 }, x + l, y, a, b));
  return <g>{sheet(trunk(h, w, l), lamp, depth)}{cs.map((q, i) => <React.Fragment key={i}>{sheet(q.d, lamp, depth, { col: leaf(green, lamp, depth), cuts: q.cuts })}</React.Fragment>)}{fruit && depth !== "far" ? <path d={[...Array(9)].map((_, i) => { const [x, y, a, b] = crowns[i % crowns.length]; return dot(x + l + (R(u, `fx${i}`) - 0.5) * a * 1.5, y + (R(u, `fy${i}`) - 0.4) * b * 1.3, 9); }).join("")} fill={paper(fruit, lamp, 0.3, 0.55, 0.1)} stroke={lamp.rim} strokeWidth={1.4} /> : null}</g>;
}
const GREEN = "#2f7a45";
const blades = (u: PartUse, c: Ctx, lamp: Lamp, n: number, gap: number, h: number, head: "plume" | "cob" | null) => { let d = "", tips = ""; const a = Math.sin(c.frame / 40 + u.v * 9) * 5; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, hh = h * (0.7 + R(u, `h${i}`) * 0.45), tx = x * 1.5 + a + (R(u, `t${i}`) - 0.5) * 16, w = head ? 3 : 5; d += `M${f1(x - w)} 0Q${f1(x - w * 0.5)} ${f1(-hh * 0.6)} ${f1(tx)} ${f1(-hh)}Q${f1(x + w)} ${f1(-hh * 0.55)} ${f1(x + w)} 0Z`; if (head && i % 2 === 0) tips += head === "plume" ? `M${f1(tx)} ${f1(-hh + 14)}C${f1(tx - 17)} ${f1(-hh - 14)} ${f1(tx - 4)} ${f1(-hh - 52)} ${f1(tx + 8)} ${f1(-hh - 60)}C${f1(tx + 18)} ${f1(-hh - 28)} ${f1(tx + 14)} ${f1(-hh - 4)} ${f1(tx)} ${f1(-hh + 14)}Z` : `M${f1(tx - 6)} ${f1(-hh + 18)}V${f1(-hh - 16)}Q${f1(tx)} ${f1(-hh - 26)} ${f1(tx + 6)} ${f1(-hh - 16)}V${f1(-hh + 18)}Z`; } return <g><path d={d} fill={leaf(GREEN, lamp, "near")} stroke={lamp.rim} strokeWidth={1.2} strokeOpacity={0.5} />{tips ? <path d={tips} fill={head === "plume" ? lamp.pale : lamp.near} stroke={lamp.rim} strokeWidth={1.4} strokeOpacity={0.7} /> : null}</g>; };
function grown(id: string, u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode | undefined {
  const dp = depthOf(c), h = 190 + R(u, "h") * 90;
  switch (id) {
    case "tree_generic": return tree(u, lamp, dp, h, 17, [[0, -h - 80, 138, 116]], GREEN);
    case "mango": return tree(u, lamp, dp, h, 21, [[-52, -h - 66, 128, 98], [66, -h - 88, 126, 104]], GREEN, "#e8b83a");
    case "jackfruit": return tree(u, lamp, dp, h, 21, [[0, -h - 100, 136, 138]], "#3f7a35", "#a8a03a");
    case "kadam": return tree(u, lamp, dp, h + 60, 16, [[0, -h - 150, 122, 128]], GREEN, "#f0962e");
    case "krishnachura": return tree(u, lamp, dp, h, 17, [[-84, -h - 58, 128, 72], [74, -h - 84, 146, 78]], "#c8322b");
    case "shimul": return tree(u, lamp, dp, h + 80, 17, [[0, -h - 170, 134, 106]], "#b8402f");
    case "banyan": return <g>{sheet(`${trunk(280, 46)}${[-190, -128, 138, 204].map((x, i) => `M${x - 6} -330Q${x - 12 + i * 4} -160 ${x - 9} 0H${x + 9}Q${x + 12 - i * 4} -160 ${x + 6} -330Z`).join("")}`, lamp, dp)}{[[-150, -400, 190, 130], [150, -410, 200, 134], [0, -470, 210, 140]].map(([x, y, a, b], i) => { const q = crown({ ...u, v: (u.v * (3 + i)) % 1 }, x, y, a, b, 17); return <React.Fragment key={i}>{sheet(q.d, lamp, dp, { col: leaf(GREEN, lamp, dp), cuts: q.cuts })}</React.Fragment>; })}</g>;
    case "jhau": { let d = trunk(430, 9); for (let i = 0; i < 16; i++) { const y = -110 - i * 21, w = 96 - i * 5; d += `M0 ${y}Q${-w * 0.5} ${y - 14} ${-w} ${y + 26}Q${-w * 0.4} ${y + 10} 0 ${y + 13}Q${w * 0.4} ${y + 10} ${w} ${y + 26}Q${w * 0.5} ${y - 14} 0 ${y}Z`; } return sheet(d, lamp, dp, { col: leaf(GREEN, lamp, dp) }); }
    case "palm_coconut": case "palm_betel": case "palm_date": { const hh = id === "palm_date" ? 270 + R(u, "ph") * 80 : 420 + R(u, "ph") * 110, l = (R(u, "l") - 0.5) * 100, slim = id === "palm_betel" ? 0.6 : 1; return <g>{sheet(palmPath(0, hh, l, 136 * (slim < 1 ? 0.8 : 1), 14 * slim), lamp, dp, { col: dp === "far" ? undefined : leaf("#2f6a3a", lamp, dp), cuts: [...Array(6)].map((_, i) => { const t = (i + 1) / 8, x = l * t * t * 0.9, y = -hh * t; return `M${f1(x - 6 * slim)} ${f1(y)}q${f1(6 * slim)} 6 ${f1(12 * slim)} 0q${f1(-6 * slim)} 3 ${f1(-12 * slim)} 0Z`; }).join("") })}{dp !== "far" && slim === 1 ? <path d={[-14, 3, 18].map((x, i) => dot(l + x, -hh + 14 + (i % 2) * 8, 12)).join("")} fill={paper(id === "palm_date" ? "#c8782e" : "#8a9a3a", lamp, 0.2, 0.4, 0.1)} stroke={lamp.rim} strokeWidth={1.4} /> : null}</g>; }
    case "banana": { const hh = 150 + R(u, "h") * 60; return <g>{sheet(trunk(hh + 6, 13), lamp, dp)}{[-2.75, -2.2, -1.6, -1, -0.4].map((a, i) => { const l = 158, ex = Math.cos(a) * l, ey = -hh + Math.sin(a) * l * 0.9 + 44, nx = Math.cos(a) * 62, ny = -hh + Math.sin(a) * l * 0.95; return <React.Fragment key={i}>{sheet(`M0 ${f1(-hh)}Q${f1(nx - 30)} ${f1(ny - 24)} ${f1(ex)} ${f1(ey)}Q${f1(nx + 26)} ${f1(ny + 36)} 0 ${f1(-hh)}Z`, lamp, dp, { col: leaf("#3a8a45", lamp, dp), cuts: `M0 ${f1(-hh)}Q${f1(nx)} ${f1(ny + 4)} ${f1(ex * 0.94)} ${f1(ey - 4)}Q${f1(nx)} ${f1(ny + 9)} 0 ${f1(-hh)}Z` })}</React.Fragment>; })}</g>; }
    case "bamboo": { let d = "", lf = ""; for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 22, hh = 380 + R(u, `h${i}`) * 170, tx = x * 2.6 + (R(u, `t${i}`) - 0.5) * 60; d += `M${f1(x - 5)} 0Q${f1(x - 5)} ${f1(-hh * 0.6)} ${f1(tx - 2)} ${f1(-hh)}L${f1(tx + 2)} ${f1(-hh)}Q${f1(x + 6)} ${f1(-hh * 0.6)} ${f1(x + 5)} 0Z`; for (let k = 0; k < 8; k++) { const t = 0.4 + k * 0.08, px = (1 - t * t) * x + t * t * tx, py = -(2 * t * (1 - t) * hh * 0.6 + t * t * hh), s = k % 2 ? 1 : -1; lf += `M${f1(px)} ${f1(py)}q${s * 22} -6 ${s * 44} 20q${-s * 28} 2 ${-s * 44} -20Z`; } } return <g>{sheet(d, lamp, dp, { col: leaf("#5a7a2e", lamp, dp) })}{sheet(lf, lamp, dp, { col: leaf(GREEN, lamp, dp) })}</g>; }
    case "scarecrow": return <g>{sheet("M-7 0V-250H7V0ZM-118 -196H118V-184H-118Z", lamp, dp)}{sheet("M-92 -204L-30 -214H30L92 -204L98 -160L52 -166L62 -70L30 -52L10 -74L-14 -50L-34 -72L-60 -58L-52 -166L-98 -160Z", lamp, dp, { col: dp === "far" ? undefined : paper("#8a3a2a", lamp, 0.13, 0.3, 0.3), cuts: flower(-22, -130, 13, 0, 6) + flower(24, -130, 13, 0, 6) })}{sheet("M-30 -262C-44 -300 -22 -322 0 -322C22 -322 44 -300 30 -262C20 -240 -20 -240 -30 -262Z", lamp, dp, { cuts: `${dot(-12, -286, 5)}${dot(12, -286, 5)}M-12 -264q12 8 24 0q-12 3 -24 0Z` })}{sheet("M-62 -306Q-30 -322 -26 -322Q0 -384 26 -322Q30 -322 62 -306Q0 -292 -62 -306Z", lamp, dp)}</g>;
    case "bush": { const q = crown(u, 0, -46, 92, 56, 11); return sheet(`${q.d}M-88 0V-36H88V0Z`, lamp, dp, { col: leaf(GREEN, lamp, dp), cuts: q.cuts }); }
    case "grass_tufts": return blades(u, c, lamp, 9, 11, 56, null);
    case "reeds": return blades(u, c, lamp, 8, 15, 180, "cob");
    case "kash": return blades(u, c, lamp, 8, 17, 180, "plume");
  }
  return undefined;
}

// ───────────── rooms ─────────────
const WALLTOP = -1240;
function room(id: string, u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode | undefined {
  // a wall is the lit cloth itself with a thin tissue on it: a dado at the foot, and what the wall is made of as faint lines
  const tis = (d: string, k = 0.2) => <path d={d} fill={lamp.black} opacity={k * 0.7} />, ln = (d: string, w = 3, k = 0.26) => <path d={d} fill="none" stroke={lamp.black} strokeWidth={w} opacity={k * 0.8} strokeLinecap="round" />, dado = (h: number) => <g>{tis(`M-900 ${-h}H900V0H-900Z`, 0.22)}</g>;
  switch (id) {
    case "wall_plaster": case "wall_concrete": return <g>{dado(380)}</g>;
    case "wall_mud": return <g>{tis("M-900 -170Q-500 -210 0 -176T900 -190V0H-900Z", 0.26)}{ln([...Array(9)].map((_, i) => `M${f1((R(u, `a${i}`) - 0.5) * 1000)} ${f1(-260 - R(u, `b${i}`) * 800)}q40 -18 84 0`).join(""), 4)}</g>;
    case "wall_bamboo": return <g>{ln([...Array(18)].map((_, r) => [...Array(20)].map((__, k) => `M${-900 + k * 92 + (r % 2) * 46} ${-30 - r * 66}l40 -26m-40 0l40 26`).join("")).join(""), 3.4, 0.22)}{[-440, 0, 440].map((x) => <path key={x} d={`M${x - 11} ${WALLTOP}h22V0h-22Z`} fill={lamp.mid} opacity={0.42} />)}</g>;
    case "wall_tin": return <g>{ln([...Array(38)].map((_, i) => `M${-900 + i * 48} ${WALLTOP}V0`).join(""), 6, 0.14)}{ln("M-900 -430H900M-900 -980H900", 5, 0.4)}</g>;
    case "wall_brick": return <g>{ln([...Array(46)].map((_, i) => { const r = Math.floor(R(u, `r${i}`) * 26), k = Math.floor(R(u, `k${i}`) * 13) - 6; return `M${k * 96 + (r % 2) * 48} ${-44 - r * 44}h88v36h-88Z`; }).join(""), 3, 0.34)}{dado(150)}</g>;
    case "wall_tile": return <g>{tis("M-900 -600H900V0H-900Z", 0.13)}{ln([...Array(8)].map((_, i) => `M-900 ${-600 + i * 75}H900`).join("") + [...Array(24)].map((_, k) => `M${-900 + k * 75} -600V0`).join(""), 2.4, 0.24)}<path d="M-900 -600H900" stroke={lamp.rim} strokeWidth={2.4} opacity={0.6} /></g>;
    case "wall_wood": return <g>{ln([...Array(16)].map((_, i) => `M${-900 + i * 120} ${WALLTOP}V0`).join(""), 4, 0.28)}{dado(480)}</g>;
    // (a beam goes off into the dark: nothing hangs from it)
    case "ceiling_concrete": return <path d={`M-900 ${WALLTOP - 400}H900V${WALLTOP + 60}H-900Z`} fill={lamp.black} opacity={0.4} />;
    case "ceiling_tin": case "ceiling_thatch": { const n = 60; return <g><path d={`M-900 ${WALLTOP - 200}H900V${WALLTOP + 140}${[...Array(n)].map((_, i) => (id === "ceiling_tin" ? `q-7.5 26 -15 0t-15 0` : `l${f1(-10)} ${f1(26 + R(u, `t${i}`) * 34)}l-20 ${f1(-26 - R(u, `t${i}`) * 34)}`)).join("")}Z`} fill={lamp.near} stroke={lamp.rim} strokeWidth={2.2} strokeOpacity={0.6} /><path d={[...Array(34)].map((_, i) => `M${-890 + i * 54} ${WALLTOP + 96}h30v5h-30Z`).join("")} fill={lamp.hole} opacity={0.6} /></g>; }
    case "overlay_peel": return ln([...Array(6)].map((_, i) => `M${f1((R(u, `x${i}`) - 0.5) * 1000)} ${f1(-240 - R(u, `y${i}`) * 800)}l26 40l-16 34l34 46m-34 -46l-34 22`).join(""), 4, 0.5);
    case "overlay_soot": return <g><ellipse cy={-520} rx={230} ry={420} fill={lamp.black} opacity={0.1} /><ellipse cy={-460} rx={150} ry={320} fill={lamp.black} opacity={0.13} /></g>;
  }
  return undefined;
}

// ───────────── the ground ─────────────
function ground(id: string, u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode {
  const h = num(u.o?.h, 760), wide = 1500, f = lamp.floor, gid = `${c.uid}gr${Math.floor(u.v * 1e6)}`, water = id === "ground_water" || id === "flood_water", shore = water ? clamp(num(u.o?.shore, 1), 0.05, 1) : 0;
  const S = (y: number) => 0.5 + y / 430, cut = (d: string, k = 0.34) => <path d={d} fill={lamp.hole} opacity={k} />, some = (n: number, put: (x: number, y: number, s: number, i: number) => string, y0 = 46, y1 = 620) => [...Array(n)].map((_, i) => { const y = y0 + Math.pow(R(u, `gy${i}`), 0.85) * (y1 - y0), x = (R(u, `gx${i}`) - 0.5) * 1200; return put(x, y, S(y), i); }).join("");
  const slit = (x: number, y: number, l: number, t: number) => `M${f1(x - l)} ${f1(y)}Q${f1(x)} ${f1(y - t)} ${f1(x + l)} ${f1(y)}Q${f1(x)} ${f1(y + t)} ${f1(x - l)} ${f1(y)}Z`;
  const tuft = (x: number, y: number, s: number) => [-9, 0, 9].map((q, i) => `M${f1(x + q * s - 3 * s)} ${f1(y)}Q${f1(x + q * s)} ${f1(y - 14 * s)} ${f1(x + q * 1.9 * s)} ${f1(y - (i === 1 ? 32 : 22) * s)}Q${f1(x + q * s + 3 * s)} ${f1(y - 10 * s)} ${f1(x + q * s + 3 * s)} ${f1(y)}Z`).join("");
  const waves = (hh: number) => { const t = Math.floor(c.frame / 3) * 3; return <g><path d={[...Array(30)].map((_, i) => { const y = 16 + Math.pow((i + 1) / 31, 1.35) * (hh - 30), s = S(y), x = ((((R(u, `w${i}`) * 1500 + t * 0.7 * s) % 1500) + 1500) % 1500) - 750; return slit(x, y, (34 + R(u, `l${i}`) * 50) * s, 5.5 * s); }).join("")} fill={lamp.hole} opacity={0.4} /></g>; };
  const body = ((): React.ReactNode => {
    switch (id) {
      case "ground_grass": return <g><path d={some(26, (x, y, s) => tuft(x, y, s))} fill={blend(lamp.near, leaf(GREEN, lamp, "near"), 0.7)} stroke={lamp.rim} strokeWidth={1} strokeOpacity={0.4} />{cut(some(12, (x, y, s, i) => flower(x, y, 7 * s, i, 5)), 0.45)}</g>;
      case "ground_paddy": case "ground_mustard": { const y = id === "ground_mustard" || c.mods.season === "hemonto"; return <g>{[0, 1, 2, 3, 4].map((r) => { const yy = 44 + r * r * 21 + r * 34, s = S(yy), n = Math.round(24 / s); return <path key={r} d={[...Array(n + 1)].map((_, i) => tuft(-700 + (i / n) * 1400 + (r % 2) * 22, yy, s * 1.1)).join("")} fill={blend(lamp.floor[1], leaf(y ? "#b8922a" : GREEN, lamp, "near"), 0.75)} stroke={lamp.rim} strokeWidth={1} strokeOpacity={0.45} />; })}{y ? cut(some(40, (x, yy, s) => dot(x, yy - 20 * s, 4 * s)), 0.6) : null}</g>; }
      case "ground_mud_path": case "ground_road": { const road = id === "ground_road"; return <g><path d="M-120 0Q-230 260 -640 800H640Q230 260 120 0Z" fill={lamp.floor[0]} opacity={0.5} /><path d="M-120 0Q-230 260 -640 800M120 0Q230 260 640 800" fill="none" stroke={lamp.rim} strokeWidth={2.4} opacity={0.45} />{cut(road ? [0, 1, 2, 3, 4].map((i) => { const y = 34 + i * i * 22 + i * 44, s = S(y); return `M${f1(-5 * s)} ${f1(y)}h${f1(10 * s)}l${f1(2 * s)} ${f1(30 * s)}h${f1(-14 * s)}Z`; }).join("") : some(14, (x, y, s) => slit(x * 0.5, y, 16 * s, 3 * s)), 0.4)}{road ? null : <path d={some(12, (x, y, s) => tuft(x > 0 ? 240 + x : -240 + x, y, s))} fill={leaf(GREEN, lamp, "near")} />}</g>; }
      case "ground_water": case "flood_water": return <g>{waves(h * shore)}{shore < 1 ? <g transform={`translate(0 ${f1(h * shore)})`}><path d="M-1500 0Q-300 -30 0 4T1500 -8V1300H-1500Z" fill={`url(#${gid})`} stroke={lamp.rim} strokeWidth={2.4} strokeOpacity={0.6} /><path d={some(14, (x, y, s) => slit(x, y * 0.7, 18 * s, 3 * s))} fill={lamp.hole} opacity={0.3} /></g> : null}</g>;
      case "ground_sand": return <g>{cut(some(44, (x, y, s) => dot(x, y, 2.6 * s)), 0.42)}{cut(some(8, (x, y, s) => slit(x, y, 46 * s, 5 * s)), 0.28)}{num(u.o?.surf) ? waves(90) : null}</g>;
      case "ground_brick": case "ground_footpath": case "ground_roof": case "floor_tile": case "floor_mosaic": case "void_grid": { const rows = [0, 26, 60, 106, 168, 250, 358, 500, 690], cols = 13; return <path d={rows.map((y) => `M-1500 ${y}H1500`).join("") + (id === "ground_brick" ? rows.slice(0, -1).map((y, r) => [...Array(26)].map((_, i) => { const x = (i - 12.5 + (r % 2) / 2) * 62; return `M${f1(x * (1 + y / 190))} ${y}L${f1(x * (1 + rows[r + 1] / 190))} ${rows[r + 1]}`; }).join("")).join("") : [...Array(cols)].map((_, i) => { const x = (i - 6) * 96; return `M${x} 0L${f1(x * 5)} 760`; }).join(""))} fill="none" stroke={lamp.black} strokeWidth={3} opacity={0.22} />; }
      case "floor_wood": case "floor_deck": return <g><path d={[...Array(15)].map((_, i) => `M${(i - 7) * 90} 0L${(i - 7) * 420} 760`).join("")} fill="none" stroke={lamp.black} strokeWidth={3} opacity={0.24} />{cut(some(12, (x, y, s) => slit(x, y, 20 * s, 2.4 * s)), 0.3)}</g>;
      case "floor_carpet": return <g transform="translate(0 130)"><path d="M-400 0H400L540 350H-540Z" fill={paper("#b8322b", lamp, 0.14, 0.32, 0.15)} stroke={lamp.rim} strokeWidth={2.6} /><path d={[...Array(16)].map((_, i) => dot(-385 + i * 51, 22, 5) + dot(-500 + i * 66, 322, 7)).join("") + flower(0, 170, 74, 0, 12) + flower(-230, 170, 46, 0, 8) + flower(230, 170, 46, 0, 8)} fill={lamp.hole} opacity={0.6} /></g>;
      default: return cut(some(26, (x, y, s, i) => (i % 3 ? slit(x, y, 20 * s, 3 * s) : dot(x, y, 3 * s))), 0.3);
    }
  })();
  const wet = c.L.wx.wet > 0.3 && !water && !id.startsWith("floor") ? <g>{[0, 1, 2].map((i) => { const x = (R(u, `qx${i}`) - 0.5) * 900, y = 170 + i * 150, s = 0.9 + i * 0.3; return <ellipse key={i} cx={f1(x)} cy={y} rx={104 * s} ry={15 * s} fill={lamp.glow[2]} opacity={0.5} stroke={lamp.rim} strokeWidth={2} />; })}</g> : null;
  return <g>
    {shine()?.bed ? <Floor uid={gid} x={u.x} y={u.y} /> : null}
    <defs><linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="720"><stop offset="0" stopColor={f[0]} /><stop offset="0.38" stopColor={f[1]} /><stop offset="0.86" stopColor={f[2]} /></linearGradient></defs>
    <rect x={-wide} y={0} width={wide * 2} height={h + 700} fill={water ? tone(lamp, 34) : `url(#${gid})`} opacity={shine() ? (water ? 0.55 : 0) : 1} />
    {water && !shine() ? <rect x={-wide} y={0} width={wide * 2} height={h + 700} fill={`url(#${gid})`} opacity={0.55} /> : null}
    {body}{wet}
    <path d={`M${-wide} 0H${wide}`} stroke={lamp.black} strokeWidth={4} opacity={0.3} />
  </g>;
}

// ───────────── what is built ─────────────
/** a scalloped awning with a flower of light in every scallop, over a counter with rows of slits: the reference's stall */
function stall(u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode {
  const k = Math.floor(R(u, "t") * 5), a = paper(["#b8322b", "#2a7a78", "#c8622e", "#2f7a45", "#7a3f8f"][k], lamp, 0.15, 0.33, 0.14), b = paper(["#e0962e", "#d8b04a"][k % 2], lamp, 0.24, 0.46, 0.14), wood = lamp.near, heap = paper(["#5a8a3a", "#c8482e", "#e0a03a", "#7a4a8f"][Math.floor(R(u, "h") * 4)], lamp, 0.16, 0.4, 0.14), t = { stroke: lamp.rim, strokeWidth: 2.2, strokeOpacity: 0.75, strokeLinejoin: "round" as const };
  return <g>
    <path d="M-158 0V-262H-146V0ZM146 0V-262H158V0Z" fill={wood} {...t} />
    {[-96, -48, 0, 48, 96].map((x, i) => <ellipse key={x} cx={x} cy={-108 - (i % 2) * 8} rx={33} ry={24} fill={heap} {...t} />)}
    <path d="M-162 -96H162V0H-162Z" fill={blend(lamp.near, lamp.mid, 0.5)} {...t} /><path d={[0, 1].map((r) => [...Array(8)].map((_, i) => { const x = -138 + i * 38 + r * 10, y = -66 + r * 30; return `M${x - 11} ${y}q11 -6 22 0q-11 6 -22 0Z`; }).join("")).join("")} fill={lamp.hole} opacity={0.7} />
    <path d="M-178 -300H178V-262H-178Z" fill={a} {...t} /><path d={[...Array(14)].map((_, i) => dot(-162 + i * 25, -282, 3.6)).join("")} fill={lamp.hole} opacity={0.85} />
    {[...Array(6)].map((_, i) => { const x = -178 + i * 59.4; return <g key={i}><path d={`M${f1(x)} -262h59.4a29.7 29.7 0 0 1 -59.4 0Z`} fill={i % 2 ? b : a} {...t} /><path d={flower(x + 29.7, -249, 10, 0, 8)} fill={lamp.hole} opacity={0.85} /></g>; })}
    {c.L.dark > 0.35 || c.L.day.sun < 0.3 ? <g><circle cy={-196} r={64} fill={LAMPS.oil.glow[1]} opacity={0.2} /><circle cy={-196} r={30} fill={LAMPS.oil.glow[1]} opacity={0.35} /><circle cy={-196} r={12} fill={LAMPS.oil.glow[0]} /><path d="M0 -232V-206" stroke={lamp.black} strokeWidth={3} /></g> : null}
  </g>;
}
/** somewhere to stand by the water: a broad deck on bamboo legs, or steps, as wide as the people on it need */
function landing(u: PartUse, lamp: Lamp, steps: boolean): React.ReactNode {
  const t = { stroke: lamp.rim, strokeWidth: 2.4, strokeOpacity: 0.75, strokeLinejoin: "round" as const }, col = steps ? paper("#8a4a34", lamp, 0.15, 0.32, 0.3) : paper("#8a5a2e", lamp, 0.14, 0.3, 0.25);
  if (steps) return <g>{[0, 1, 2, 3].map((i) => <g key={i}><path d={`M${-470 - i * 34} ${-290 + i * 74}H${470 + i * 34}L${486 + i * 34} ${-246 + i * 74}V${-216 + i * 74}H${-486 - i * 34}V${-246 + i * 74}Z`} fill={blend(col, lamp.black, i * 0.16)} {...t} /><path d={[...Array(13)].map((_, k) => `M${-456 + k * 74} ${-232 + i * 74}q14 -5 28 0q-14 5 -28 0Z`).join("")} fill={lamp.hole} opacity={0.4} /></g>)}</g>;
  return <g><path d={[-430, -250, -60, 130, 320, 440].map((x) => `M${x - 9} -90V160H${x + 9}V-90Z`).join("")} fill={lamp.near} {...t} /><path d="M-420 -300H420L520 -92H-520Z" fill={col} {...t} /><path d={[...Array(11)].map((_, i) => { const k = (i - 5) / 5.5; return `M${f1(k * 420)} -300L${f1(k * 520)} -92`; }).join("")} stroke={lamp.black} strokeWidth={4} opacity={0.5} fill="none" /><path d="M-520 -92H520V-62H-520Z" fill={blend(col, lamp.black, 0.45)} {...t} /><path d={[...Array(20)].map((_, i) => dot(-496 + i * 52, -77, 4.4)).join("")} fill={lamp.hole} opacity={0.6} /></g>;
}
const POSES: Pose[] = ["idle", "idle", "walk", "idle"];
/** people far back: the crowd's own little puppets, a shade paler than whoever acts */
function strip(u: PartUse, c: Ctx, lamp: Lamp): React.ReactNode {
  const w = (u.w ?? W) + 100, n = 7 + Math.floor(R(u, "n") * 3), cloth = c.pal.cloth;
  return <g opacity={0.8}>{[...Array(n)].map((_, i) => { const x = -w / 2 + (i + 0.5) * (w / n) + (R(u, `x${i}`) - 0.5) * 56, top = R(u, `s${i}`), s = 2.5 + R(u, `h${i}`) * 0.6, pick = (k: string) => paper(cloth[Math.floor(R(u, `${k}${i}`) * cloth.length)] ?? "#b8322b", lamp, 0.3, 0.55, 0.1); return <g key={i} transform={`translate(${f1(x)} ${f1(R(u, `y${i}`) * 18)}) scale(${f1((R(u, `f${i}`) < 0.5 ? -1 : 1) * s)} ${f1(s)})`} style={{ "--top": pick("t"), "--bot": pick("b"), "--acc": pick("a") } as React.CSSProperties}><Card body={(["slim", "broad", "tall", "slim"] as BodyType[])[i % 4]} outfit={{ top: top < 0.3 ? "sari" : top < 0.65 ? "panjabi" : "shirt", bottom: top > 0.8 ? "lungi" : "pants", head: top < 0.3 ? "bun" : "short", extra: i % 5 === 1 ? "gamchha" : i % 7 === 3 ? "basket" : "none" } as unknown as Outfit} pose={POSES[i % 4]} frame={0} back={false} ghost={false} /></g>; })}</g>;
}

const pens = new Map<string, Paint>();
const penFor = (depth: Depth | "front", lamp: Lamp): Paint => { const k = depth + lamp.id; let p = pens.get(k); if (!p) pens.set(k, (p = worldPaint(depth, lamp))); return p; };
export function drawPart(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  const inside = INDOORS.has(c.uid), lamp = roomLamp(c.L, !inside, c.mods);
  if (id.startsWith("ground_") || id.startsWith("floor_") || id === "void_grid" || id === "flood_water") return inside && !shine() ? <g>{pool(u, c.uid, lamp)}{ground(id, u, c, lamp)}</g> : ground(id, u, c, lamp);
  if (id === "stall_tarp") return stall(u, c, lamp);
  if (id === "ghat_steps" || id === "jetty_bamboo") return landing(u, lamp, id === "ghat_steps");
  if (id === "crowd_strip") return strip(u, c, lamp);
  if (id === "sky_dome") return null;
  if ((id === "sun" || id === "moon") && shine()) return null;
  if (id === "stars" || id === "sun" || id === "moon") return sky(id, u, c, lamp) ?? null;
  const own = sky(id, u, c, lamp) ?? far(id, u, c, lamp) ?? room(id, u, c, lamp) ?? grown(id, u, c, lamp);
  if (own !== undefined) return own;
  // the rest is the shared kit's drawing, cut with this lamp's own knife (what frames the picture is nearest: black)
  const def = partOf(id); return def ? restyle(handDown(def.draw(u, c)), penFor((c.layer as string) === "framers" ? "front" : depthOf(c), lamp), { dark: lamp.id === "moon", uid: c.uid }, id) : undefined;
}
/** layers of a room are drawn with the room's own lamp: `page` notes here which place is indoors, as a part is not told */
const INDOORS = new Set<string>();
const roomLamp = (L: Parameters<typeof lampOf>[0], outdoor: boolean, m?: { condition?: string }): Lamp => lampOf(m?.condition === "abandoned" || m?.condition === "ruined" ? { ...L, lit: false } : L, outdoor);
/** the lamp of a room stands behind whoever acts: a pool of light on the wall, and shelves and corners going off into the dark. Drawn on the wall just before the floor covers its foot */
const pool = (u: PartUse, uid: string, lamp: Lamp): React.ReactNode => {
  const night = lamp.id !== "oil", id = `${uid}pool${Math.floor(u.v * 1e6)}`, x = 560 - u.x, r = night ? 1040 : 1240;
  return <g><defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx={x} cy={-330} r={r}><stop offset="0" stopColor={lamp.glow[0]} stopOpacity={night ? 0.4 : 0.34} /><stop offset="0.2" stopColor={lamp.glow[1]} stopOpacity={night ? 0.36 : 0.24} /><stop offset="0.44" stopColor={lamp.glow[2]} stopOpacity={0.08} /><stop offset="0.62" stopColor={lamp.black} stopOpacity={night ? 0.34 : 0.1} /><stop offset="1" stopColor={lamp.black} stopOpacity={night ? 0.84 : 0.4} /></radialGradient></defs><rect x={-1500} y={-1700} width={3000} height={1700} fill={`url(#${id})`} /></g>;
};

// ───────────── every other shape ─────────────
/**
 * How a shape of a set piece, a prop, a creature or a vehicle is cut: its own colour as tinted paper, darker the nearer it
 * is; its outline is the lit edge; what was a thin line is a slit of light; what was a painted glow is light.
 */
/** what is not in anybody's hand has no colour of its own: it is a sheet of this lamp's light, the lighter in the story the lighter here, and always light enough for a black person before it */
const sheetOf = (c: string, L: Lamp, depth: Depth | "front"): string => { const y = lum(parse(c) ?? [90, 90, 90]); return blend(tone(L, depth === "front" ? 5 + y * 6 : depth === "far" ? 44 + y * 12 : 36 + y * 24), c, depth === "front" ? 0 : 0.07); };
const SHAPES = new Set(["path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text"]);
export function worldPaint(depth: Depth | "front", fixed?: Lamp, held = false): Paint {
  const rimK = held ? 1 : 0.45, lo = depth === "far" ? 0.2 : depth === "mid" ? 0.13 : depth === "near" ? 0.12 : 0.045, hi = depth === "far" ? 0.4 : depth === "mid" ? 0.3 : depth === "near" ? 0.32 : 0.11, lean = depth === "far" ? 0.62 : depth === "mid" ? 0.3 : depth === "near" ? 0.14 : 0.06, op = depth === "far" ? 0.4 : depth === "mid" ? 0.92 : 1, rimW = depth === "far" ? 0 : depth === "mid" ? 1.6 : 2.4;
  return (tag, p, { dark }): ShapeProps | ShapeProps[] | null => {
    const L = fixed ?? lampFor(dark), fill = typeof p.fill === "string" ? p.fill : undefined, rgb = parse(fill), hasLine = !!p.stroke && p.stroke !== "none", o = num(p.opacity, 1), w0 = num(p.strokeWidth, hasLine ? 1 : 0);
    if (!SHAPES.has(tag)) return p;
    if (tag === "text") return { ...p, fill: rgb && lum(rgb) < 0.45 ? L.black : L.hole, stroke: "none" };
    if (fill?.startsWith("url(")) return o < 0.5 && !hasLine ? null : { ...p, fill: L.glow[1], opacity: 0.75, stroke: hasLine ? L.rim : "none", strokeWidth: rimW };
    if (fill?.startsWith("rgba")) return hasLine ? { ...p, fill: "none", stroke: L.rim, strokeWidth: Math.min(w0, 3), opacity: 0.5 } : null;
    const paint = (c: string) => (!held ? sheetOf(c, L, depth) : depth === "far" ? blend(paper(c, L, lo, hi, lean), L.far, 0.45) : paper(c, L, lo, hi, lean, held));
    // only a line: a thick one is a bar or a leg, a thin one a slit cut with a knife
    if (!rgb || fill === "none") {
      if (!hasLine) return fill === undefined && tag !== "line" ? { ...p, fill: L.near } : p;
      const s = parse(p.stroke), y = s ? lum(s) : 0;
      if (w0 >= 9) return [{ ...p, stroke: L.rim, strokeWidth: w0 + rimW * 1.3, opacity: 0.7 * op, strokeLinejoin: "round" }, { ...p, stroke: paint(p.stroke!), opacity: op, strokeLinejoin: "round" }];
      return { ...p, stroke: s && y > 0.75 ? L.hole : L.rim, strokeWidth: clamp(w0 * 0.55, 1.4, 3.6), opacity: (y > 0.75 ? 0.8 : 0.5) * Math.min(1, op + 0.1) * Math.max(0.5, o), strokeLinecap: "round", strokeLinejoin: "round" };
    }
    if (depth !== "far" && glass(rgb) && (tag === "rect" || tag === "path" || tag === "ellipse" || tag === "circle")) return { ...p, fill: L.glow[0], opacity: 0.8 * o, stroke: L.rim, strokeWidth: 2 };
    const y = lum(rgb), [hue, sat] = hsl(rgb);
    // a glow or a flame shines; a pale shine on something and a shadow under it do not belong to paper
    if (o < 0.5 && !hasLine) return y > 0.6 && sat > 0.4 && hue > 20 && hue < 70 ? { ...p, fill: LAMPS.oil.glow[1], opacity: o * 0.8 } : y > 0.6 ? null : { ...p, fill: L.black, opacity: o * 0.6 };
    const out: ShapeProps = { ...p, fill: paint(fill!), opacity: op * o, stroke: rimW ? L.rim : "none", strokeWidth: rimW ? (hasLine ? rimW : rimW * 0.45) : 0, strokeOpacity: (hasLine ? 0.75 : 0.4) * rimK, strokeLinejoin: "round" };
    // the panes of a lit window and a lamp's glass: the brightest paper there is
    if (y > 0.86 && sat > 0.55 && hue > 28 && hue < 66) return { ...out, fill: LAMPS.oil.glow[1] };
    // a broad front (a counter, a chest, a desk) gets two rows of slits, as the puppet makers cut theirs
    const bw = num(p.width), bh = num(p.height);
    if (held && tag === "rect" && !p.clipPath && bw >= 150 && bw < 1300 && bh >= 56 && bh < 420 && y < 0.8) { const x = num(p.x), n = Math.floor((bw - 28) / 34), g = (bw - n * 34) / 2, rows = bh > 130 ? [0.24, 0.76] : [0.5]; return [out, { as: "path", transform: p.transform, d: rows.map((r) => [...Array(n)].map((_, i) => `M${f1(x + g + i * 34 + 7)} ${f1(num(p.y) + bh * r)}q10 -5 20 0q-10 5 -20 0Z`).join("")).join(""), fill: L.hole, opacity: 0.5 }]; }
    return out;
  };
}
/** a pane of glass: sky blue in the set kit, light here */
const glass = (rgb: [number, number, number]) => { const [h, s] = hsl(rgb), y = lum(rgb); return h > 178 && h < 222 && s > 0.35 && y > 0.68; };
/** the far line of a ride (hills, towers) is known by its colours: travelview.tsx mixes them into the sky */
const FAR_LINE = new Set([["#8fc3a0", "#6fae7f", "#d8f0fb"], ["#b8725c", "#8d6a52", "#ffd9a0"], ["#22306a", "#26335e", "#2b3a7a"]].flatMap(([a, b, sky1]) => [mix(a, sky1, 0.42), mix(b, sky1, 0.42)]));
/** a sheet hung far from the cloth, as one solid colour */
const farSheet = (L: Lamp) => blend(blend(L.glow[1], L.glow[2], 0.55), L.far, 0.3);
/** one palm leaf, drooping, with its comb of slits */
const FROND = `M0 0Q62 -36 138 22${[...Array(8)].map((_, i) => { const t = 1 - (i + 1) / 9, x = 2 * t * (1 - t) * 62 + t * t * 138, y = 2 * t * (1 - t) * -36 + t * t * 22; return `L${f1(x + 4)} ${f1(y + 15 + 13 * (1 - t))}L${f1(x)} ${f1(y + 4)}`; }).join("")}Z`;
/** the world going by on a ride: broad bands are ground, the painted sky is the cloth, a round crown gets its leaves */
const rideHand = (inside: boolean): Paint => (tag, p, ctx) => {
  const L = lampFor(ctx.dark), rgb = parse(p.fill), bw = num(p.width), bh = num(p.height), r = num(p.r);
  if (tag === "rect" && bw >= 1000 && num(p.y) < 40) return inside && bh > 900 ? { ...p, fill: L.glow[1], opacity: 1, stroke: "none" } : null;
  if (tag === "rect" && bw >= 1000 && rgb && bh > 100 && !(inside && num(p.y) > 1000)) { const [h, q] = hsl(rgb), wet = h > 170 && h < 240 && q > 0.25; return { ...p, fill: wet ? blend(L.floor[0], L.glow[2], 0.42) : blend(L.floor[1], L.floor[0], lum(rgb)), stroke: L.rim, strokeWidth: 2, strokeOpacity: 0.35, opacity: 1 }; }
  if (tag === "rect" && rgb && bh >= 50 && bh <= 420 && bw > 200) { const [h, q] = hsl(rgb); if (h > 180 && h < 232 && q > 0.3) return { ...p, fill: blend(L.floor[0], L.glow[2], 0.42), stroke: "none", opacity: 1 }; }
  // far towers and trees are one pale sheet: solid, so where they overlap no seam shows
  if (tag !== "circle" && p.fill && FAR_LINE.has(p.fill)) return [{ ...p, fill: "none", stroke: L.far, strokeWidth: 9, opacity: 0.12 }, { ...p, fill: farSheet(L), opacity: 1 }];
  if (tag === "circle" && r === 84) return [{ ...p, r: 150, fill: L.hole, opacity: 0.18 }, { ...p, r: 104, fill: L.hole, opacity: 0.3 }, { ...p, r: 72, fill: L.glow[0] }, { as: "path", d: flower(num(p.cx), num(p.cy), 104, 0, 16), fill: L.glow[0], opacity: 0.75 }, { ...p, r: 50, fill: "none", stroke: L.far, strokeWidth: 3, opacity: 0.35 }];
  // a wheel is a ring with the lamp behind it
  if (tag === "circle" && p.cx === undefined && r >= 14 && rgb) return lum(rgb) < 0.25 ? { ...p, r: r * 0.93, fill: L.glow[2], stroke: L.black, strokeWidth: r * 0.14 } : { ...p, fill: "none", stroke: L.rim, strokeWidth: 1.6, opacity: 0.6 };
  if (tag === "circle" && r >= 30 && rgb && lum(rgb) < 0.8) { const q = crown({ part: "", x: 0, y: 0, s: 1, v: (Math.abs(num(p.cx) * 7.3 + r * 3.1) % 97) / 97 }, num(p.cx), num(p.cy), r, r, 12), far = r > 62; return [{ as: "path", d: q.d, fill: far ? farSheet(L) : leaf(p.fill!, L, "near"), stroke: far ? "none" : L.rim, strokeWidth: 2, strokeOpacity: 0.6, opacity: 1 }, ...(far ? [] : [{ as: "path", d: q.cuts, fill: L.hole, opacity: 0.75 }])]; }
  // the kit's cloud is three ovals: the broad one becomes this theatre's own cut cloud, the other two are not needed
  if (tag === "ellipse" && rgb && num(p.ry) >= 32 && num(p.ry) <= 38 && num(p.rx) >= 60 && num(p.rx) <= 120) return num(p.rx) < 120 ? null : [{ as: "path", d: CLOUD, fill: "none", stroke: L.far, strokeWidth: 14, opacity: 0.08 }, { as: "path", d: CLOUD, fill: L.far, opacity: 0.26 }, { as: "path", d: curls, fill: "none", stroke: L.hole, strokeWidth: 3.4, strokeLinecap: "round", opacity: 0.5 }];
  if (tag === "ellipse" && rgb && lum(rgb) > 0.86) return { ...p, fill: L.far, opacity: 0.2, stroke: "none" };
  if (tag === "path" && p.d === "M0 0 q60 -30 130 10 q-70 -6 -130 -10") return { ...p, d: FROND, fill: leaf("#2f6a3a", L, "near"), stroke: L.rim, strokeWidth: 1.8, strokeOpacity: 0.7, strokeLinejoin: "round" };
  if (inside && tag === "path") {
    if (p.fillRule === "evenodd") return { ...p, fill: blend(L.glow[2], L.glow[3], 0.45), stroke: L.rim, strokeWidth: 3 };
    if (num(p.opacity, 1) < 0.1) return null;
  }
  return NEAR(tag, p, ctx);
};
/** what somebody holds, drops or gives: white is white here (a letter, a folded shirt, a cup), or the story cannot be followed */
const HELD = worldPaint("near", undefined, true);
/** the rig's phone is a thin dark edge: here a phone is a black slab with one bright screen, always the same light */
const handPaint: Paint = (tag, p, ctx) => {
  if (tag === "rect" && num(p.width) === 20 && num(p.height) === 84) { const L = lampFor(ctx.dark); return [{ ...p, x: -24, y: -66, width: 48, height: 88, rx: 9, fill: L.black, stroke: L.rim, strokeWidth: 3 }, { ...p, x: -17, y: -56, width: 34, height: 66, rx: 4, fill: "#fff6d2", stroke: "none" }, { as: "circle", cx: 0, cy: 16, r: 3, fill: L.rim }]; }
  if (tag === "rect" && num(p.width) === 8 && num(p.height) === 72) return null;
  return HELD(tag, p, ctx);
};
const NEAR = worldPaint("near"), ridePaint = rideHand(false), insidePaint = rideHand(true);

/** sound words, bursts, hearts and sweat drops: black cut paper with a lit edge, and the word itself a hole */
const markPaint: Paint = (tag, p, ctx) => {
  if (!SHAPES.has(tag)) return p;
  const L = lampFor(ctx.dark), rgb = parse(p.fill), o = num(p.opacity, 1), w = num(p.strokeWidth, 1);
  if (tag === "text") return { ...p, fill: LAMPS.oil.glow[1], stroke: "none" };
  if (!rgb) return !p.stroke || p.stroke === "none" ? p : { ...p, stroke: LAMPS.oil.glow[1], strokeWidth: Math.max(2, w * 0.6), opacity: o };
  const [, q] = hsl(rgb), y = lum(rgb);
  // the star of an impact is light, not paper: what was hit has to be seen in it
  if (w >= 8 && tag === "path") return { ...p, fill: "none", stroke: LAMPS.oil.glow[1], strokeWidth: 7, strokeLinejoin: "round" };
  return { ...p, fill: q > 0.4 && y > 0.6 ? LAMPS.oil.glow[1] : q > 0.4 ? paper(p.fill, L, 0.2, 0.44, 0.06) : y > 0.6 ? L.black : L.near, stroke: L.rim, strokeWidth: 3, strokeLinejoin: "round" };
};
/** beams, sparks, fire and magic: whatever colour they were, here they are lamplight (their dark parts stay dark) */
const light = (c: unknown): string | undefined => { const rgb = parse(c); if (!rgb) return typeof c === "string" ? c : undefined; const y = lum(rgb), [h, q] = hsl(rgb); return y > 0.86 ? "#fff8dc" : q < 0.2 ? blend("#1a0a0c", "#ffe2a4", clamp(y * 1.2)) : h > 70 && h < 320 ? blend("#e8862c", "#ffe9a8", clamp(y * 1.25)) : (c as string); };
const firePaint: Paint = (tag, p) => (tag === "stop" ? { ...p, stopColor: light(p.stopColor) } : SHAPES.has(tag) ? { ...p, ...(p.fill ? { fill: light(p.fill) } : {}), ...(p.stroke ? { stroke: light(p.stroke) } : {}) } : p);
/** water in a pool, a pond or a flood: the lamp seen through a darker sheet, with slits for its ripples */
const waterPaint: Paint = (tag, p, ctx) => {
  const L = lampFor(ctx.dark), tint = (c: unknown) => { const rgb = parse(c); return rgb ? blend(blend(L.floor[1], L.floor[0], 0.6), L.glow[1], clamp(lum(rgb) * 1.1 - 0.2)) : (c as string); };
  if (tag === "stop") return { ...p, stopColor: tint(p.stopColor) };
  if (!SHAPES.has(tag)) return p;
  return { ...p, ...(p.fill && p.fill !== "none" ? { fill: tint(p.fill) } : {}), ...(p.stroke && p.stroke !== "none" ? { stroke: L.hole, strokeWidth: Math.min(4, num(p.strokeWidth, 2)) } : {}) };
};

/** a phone in somebody's hand, a chart, the two hands of a first-person shot: big shapes near the eye. A hand is a puppet's hand, a page is parchment. */
const PARCH = "#ffdf9e";
const isSkin = (c: string | undefined) => { const rgb = parse(c); if (!rgb) return false; const [h, q] = hsl(rgb), y = lum(rgb); return h > 10 && h < 38 && q > 0.18 && q < 0.72 && y > 0.22 && y < 0.86; };
const nearEye = (skin: boolean): Paint => (tag, p, ctx) => {
  if (!SHAPES.has(tag)) return p;
  const L = lampFor(ctx.dark), rgb = parse(p.fill), w = num(p.strokeWidth, 1), o = num(p.opacity, 1), bw = num(p.width), t = { stroke: L.rim, strokeLinejoin: "round" as const };
  if (typeof p.fill === "string" && /^url/.test(p.fill)) return null;
  if (tag === "text") return NEAR(tag, p, ctx);
const broad = (tag === "rect" && bw >= 1000 && num(p.height) > 60) || (tag === "path" && /H\s?-?1\d{3}/.test(String(p.d)));
  if (broad && rgb) return o < 0.9 ? (lum(rgb) < 0.4 ? { ...p, fill: L.black, opacity: o * 0.7 } : null) : skin && (lum(rgb) < 0.62 || num(p.y) > 100) ? { ...p, fill: blend(L.floor[0], L.floor[1], 0.35), stroke: L.rim, strokeWidth: 3 } : { ...p, fill: blend(L.glow[1], L.glow[2], 0.45), stroke: "none" };
  if (!rgb) {
    if (!p.stroke || p.stroke === "none") return p;
    const s = parse(p.stroke); if (s && isSkin(p.stroke) && w >= 8) return { ...p, stroke: L.black };
    if (w < 24 || !s) return { ...p, stroke: s && lum(s) > 0.45 ? L.hole : L.rim, strokeWidth: clamp(w * 0.6, 2, 9) };
    return { ...p, stroke: lum(s) < 0.16 ? L.rim : paper(p.stroke, L, 0.16, 0.4, 0.1) };
  }
  const y = lum(rgb), [h, q] = hsl(rgb), pale = y > 0.72 && (q < 0.75 || (h > 24 && h < 52 && y > 0.84));
  if (o < 0.5) return y > 0.7 ? { ...p, fill: L.hole, stroke: "none", opacity: o * 0.6 } : { ...p, fill: L.black, stroke: "none", opacity: o * 0.7 };
  return { ...p, fill: skin && isSkin(p.fill) ? L.black : pale ? (skin && q < 0.25 && y < 0.95 ? L.pale : PARCH) : paper(p.fill, L, 0.15, 0.42, 0.1), ...t, strokeWidth: p.stroke === "none" ? 0 : 3 };
};
const eyePaint = nearEye(true), pagePaint = nearEye(false);

/** what must keep its own colours: a mask's white is not a colour */
const KEEP = new Set(["mask", "clipPath", "filter", "pattern"]);
function walk(node: React.ReactNode, paint: Paint, ctx: { dark: boolean; uid: string }, key: string): React.ReactNode {
  if (Array.isArray(node)) return node.map((n, i) => walk(n, paint, ctx, `${key}.${i}`));
  if (!React.isValidElement(node)) return node;
  const el = node as React.ReactElement<ShapeProps & { children?: React.ReactNode }>;
  if (typeof el.type === "function") return walk((el.type as (p: unknown) => React.ReactNode)(el.props), paint, ctx, key);
  if (typeof el.type !== "string") return walk(el.props.children, paint, ctx, key);
  if (KEEP.has(el.type)) return el;
  const { children, ...props } = el.props, kids = el.type === "text" ? children : walk(el.type === "svg" ? handDown(children) : children, paint, ctx, key);
  if (el.type === "g" || el.type === "defs" || el.type === "svg") return React.createElement(el.type, { ...props, key: el.key ?? key }, kids);
  const out = paint(el.type, props, ctx); if (!out) return null;
  return (Array.isArray(out) ? out : [out]).map(({ as, ...p }, i) => React.createElement((as as string) ?? (el.type as string), { ...p, key: `${el.key ?? key}/${i}` }, kids));
}
/** a thing made for one story, drawn in a box of 100 units that is shown k times as large: the same knife, its lines kept as thin */
export const thingSew = (node: unknown, k: number): React.ReactNode => {
  const z = Math.max(0.15, k), thin = (q: ShapeProps): ShapeProps => (q.strokeWidth === undefined ? q : { ...q, strokeWidth: num(q.strokeWidth) / z }), tree = handDown(node as React.ReactNode), hues: number[] = [], ctx = { dark: false, uid: "th" };
  walk(tree, (_, p) => { const c = parse(p.fill); if (c) { const [h, q] = hsl(c); if (q > 0.25 && lum(c) > 0.08 && lum(c) < 0.94) hues.push(h); } return p; }, ctx, "tc");
  // a cat, a sack or a pot is all of one colour: a puppet like the others, with a breath of its own colour. A picture of many colours keeps them
  const one = hues.length > 1 && hues.every((h) => { const d = Math.abs(h - hues[0]) % 360; return Math.min(d, 360 - d) < 34; });
  return walk(tree, (tag, p, c) => {
    const L = lampFor(c.dark), rgb = parse(p.fill), out = HELD(tag, p.strokeWidth === undefined ? p : { ...p, strokeWidth: num(p.strokeWidth) * z }, c), own = one && rgb && SHAPES.has(tag) && tag !== "text" && out && !Array.isArray(out) ? { ...out, fill: lum(rgb) > 0.86 ? L.hole : blend(tone(L, 9 + lum(rgb) * 24), String(p.fill), 0.14), stroke: L.rim, strokeWidth: 2.4, strokeOpacity: 0.85 } : out;
    return Array.isArray(own) ? own.map(thin) : own && thin(own);
  }, ctx, "th");
};
/** how broad a shape of straight lines is: a roof, a deck and a jetty are ground to stand on, not things that act */
const wideOf = (d: string): number => { if (/[a-zHVCQAS]/.test(d.replace(/[Zz]/g, ""))) return 0; const n = d.match(/-?\d+(?:\.\d+)?/g); if (!n || n.length > 80) return 0; let a = Infinity, b = -Infinity; for (let i = 0; i < n.length; i += 2) { const x = Number(n[i]); if (x < a) a = x; if (x > b) b = x; } return b - a; };
/** machines and what a game is played with act too: they are as black as the people, with the same lit edge. Broad ground and smoke are not */
const gearPaint: Paint = (tag, p, ctx) => {
  if (!SHAPES.has(tag) || tag === "text") return SHEET(tag, p, ctx);
  const L = lampFor(ctx.dark), rgb = parse(p.fill), o = num(p.opacity, 1), line = parse(p.stroke), w = num(p.strokeWidth, 1);
  if ((tag === "rect" && num(p.width) >= 1000)) return SHEET(tag, p, ctx);
  if (!rgb) { if (!line) return SHEET(tag, p, ctx); return w >= 6 ? [{ ...p, stroke: L.rim, strokeWidth: w + 3, opacity: o * 0.8 }, { ...p, stroke: tone(L, 6 + lum(line) * 12) }] : { ...p, stroke: lum(line) > 0.75 ? L.rim : tone(L, 10), strokeWidth: Math.max(1.6, w) }; }
  const [, q] = hsl(rgb), y = lum(rgb);
  if (tag === "circle" && num(p.r) > 10 && !line && (o < 0.99 || q < 0.12)) return { ...p, fill: L.glow[1], stroke: "none", opacity: o * 0.3 };
  const out = SHEET(tag, p, ctx); if (!out || Array.isArray(out) || o < 0.5 || (tag === "path" && wideOf(String(p.d)) > 640) || out.fill === LAMPS.oil.glow[1] || out.fill === L.glow[0]) return out;
  return { ...out, fill: blend(tone(L, 5 + y * 17), p.fill!, 0.1), stroke: L.rim, strokeWidth: 2.2, strokeOpacity: 0.55 };
};
/** an animal is one more black shape: its lit edge, its eyes and whiskers, and a breath of its own colour */
export const creaturePaint: Paint = (tag, p, ctx) => {
  if (!SHAPES.has(tag)) return p; const L = lampFor(ctx.dark), rgb = parse(p.fill), line = parse(p.stroke), w = num(p.strokeWidth, 1), o = num(p.opacity, 1);
  if (!rgb) { if (!line) return p; return w >= 6 ? { ...p, stroke: lum(line) < 0.2 ? L.rim : tone(L, 9) } : { ...p, stroke: L.rim, opacity: o * 0.7 }; }
  const y = lum(rgb), small = tag === "circle" || tag === "ellipse" ? num(p.r ?? p.rx) < 16 : false; if (o < 0.5) return { ...p, fill: L.black, stroke: "none" };
  if (small && y > 0.55) return { ...p, fill: L.hole, stroke: "none" }; if (small && y < 0.2) return { ...p, fill: L.black, stroke: "none" };
  return { ...p, fill: blend(tone(L, 5 + y * 9), p.fill!, 0.12), stroke: line ? L.rim : "none", strokeWidth: line ? Math.max(1.6, w * 0.6) : 0 };
};
/** water, mud, sand and snow are this lamp's light on them, from black in the deep to a glitter on top; fire is the one thing with a light of its own */
const matterPaint: Paint = (tag, p) => {
  const L = lampFor(false), tint = (c: unknown): string | undefined => { const rgb = parse(c); if (!rgb) return c as string | undefined; const y = lum(rgb), [h, q] = hsl(rgb); return q > 0.72 && h < 58 && y > 0.3 ? light(c) : blend(tone(L, 10 + 74 * y ** 1.25), c as string, 0.1); };
  if (tag === "stop") return { ...p, stopColor: tint(p.stopColor) }; if (!SHAPES.has(tag)) return p;
  return { ...p, ...(p.fill && p.fill !== "none" ? { fill: tint(p.fill) } : {}), ...(p.stroke && p.stroke !== "none" ? { stroke: tint(p.stroke) } : {}) };
};
export const matter = (p: MatterProps): React.ReactNode | null => { const n = lensKit().matter(p); return n ? restyle(n, matterPaint, { dark: false, uid: p.uid }, "mt") : null; };
const SHEET = worldPaint("mid");
/** the set's own pieces, what people hold, and everything the stage lays over them (by the name the stage gives it) */
export const nearPaint: Paint = Object.assign(((tag, p, ctx) => NEAR(tag, p, ctx)) as Paint, {
  tree: (node: React.ReactNode, ctx: { dark: boolean; uid: string }, key: string) => {
    const emote = React.isValidElement(node) && node.type === EmoteMark;
    return walk(handDown(node), key === "vw" ? insidePaint : key === "vfx" ? firePaint : key === "screen" || key === "fp" ? eyePaint : key === "visual" ? pagePaint : key === "water" ? waterPaint : key === "comic" || emote ? markPaint : /^hw/.test(key) ? handPaint : /pr$/.test(key) ? HELD : NEAR, ctx, key);
  },
});

/** a rickshaw standing by the road is the same one that is ridden (travelview.tsx): purple hood, red box, blue step, wheels with the lamp behind them. In the kit piece's own space, so its seats stay where they are */
function rickshaw(L: Lamp): React.ReactNode {
  const t = { stroke: L.rim, strokeWidth: 2.6, strokeOpacity: 0.8, strokeLinejoin: "round" as const }, c = (q: string) => paper(q, L, 0.12, 0.32, 0.14), bar = "M120 130L305 115L338 -34M305 115L426 -34M338 -30L426 -40L412 150M426 -40L432 -96L410 -90M225 84L305 115";
  const wheel = (x: number, y: number, r: number) => <g transform={`translate(${x} ${y})`}><circle r={r * 0.93} fill={L.glow[2]} stroke={L.black} strokeWidth={r * 0.14} /><path d={[0, 1, 2, 3].map((i) => { const a = 0.3 + (i * Math.PI) / 4, q = r * 0.84; return `M${f1(-Math.cos(a) * q)} ${f1(-Math.sin(a) * q)}L${f1(Math.cos(a) * q)} ${f1(Math.sin(a) * q)}`; }).join("")} stroke={L.rim} strokeWidth={2.4} opacity={0.75} /><circle r={r * 0.13} fill={c("#2f2f6a")} {...t} /></g>;
  return <g>
    {wheel(120, 130, 90)}{wheel(412, 150, 70)}
    <path d="M38 62H232L250 92H48Z" fill={c("#3fa3d8")} {...t} /><path d="M38 62L28 -30H214L232 62Z" fill={c("#e45b5b")} {...t} />
    <path d="M14 -30Q34 -196 192 -178Q246 -160 256 -76L210 -30Z" fill={c("#2f2f6a")} {...t} />
    <path d={[0, 1, 2].map((j) => `M${36 + j * 18} ${-54 - j * 32}Q134 ${-104 - j * 30} ${226 - j * 6} ${-76 - j * 14}`).join("")} fill="none" stroke={L.rim} strokeWidth={4} strokeLinecap="round" opacity={0.7} /><circle cx={84} cy={16} r={15} fill={c("#f2c14e")} {...t} />
    <path d="M305 115L120 130" stroke={L.rim} strokeWidth={2.4} strokeDasharray="7 5" />
    <path d={bar} fill="none" stroke={L.rim} strokeWidth={13} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} /><path d={bar} fill="none" stroke={c("#5a3426")} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" />
    <path d="M314 -52H378" stroke={L.rim} strokeWidth={17} strokeLinecap="round" /><path d="M314 -52H378" stroke={L.black} strokeWidth={13} strokeLinecap="round" />
    <circle cx={305} cy={115} r={17} fill="none" stroke={L.rim} strokeWidth={4} /><path d="M262 115H284M326 115H348" stroke={L.black} strokeWidth={10} strokeLinecap="round" />
  </g>;
}

export const place: PlaceHand = {
  page: (plan, L, o) => { if (o.outdoor) INDOORS.delete(o.uid); else { if (INDOORS.size > 400) INDOORS.clear(); INDOORS.add(o.uid); } const S = shine(o.frame); return S?.back ? <g transform={S.back}>{cloth(`${o.uid}pg`)}</g> : S ? cloth(`${o.uid}pg`) : <Cloth lamp={roomLamp(L, o.outdoor, plan.mods)} uid={`${o.uid}pg`} />; },
  part: drawPart,
  piece: (kind, frame, dark) => (kind === "tree" ? <g transform={`translate(190 60)`}>{sheet(trunk(420, 34), LAMPS.oil, "near")}<g transform={`rotate(${f1(Math.sin(frame / 40) * 0.8)} 0 -400)`}>{tree({ part: "", x: 0, y: 0, s: 1, v: 0.37 }, LAMPS.oil, "near", 440, 26, [[-90, -520, 170, 130], [92, -530, 172, 136], [0, -620, 180, 130]], GREEN)}</g></g> : kind === "rickshaw" ? rickshaw(lampFor(!!dark)) : undefined),
  paint: (depth) => (depth === "mid" ? gearPaint : worldPaint(depth)),
  ride: ridePaint,
};
