import React from "react";
import { rand } from "../../seed";
import { FLOOR, H, W } from "../../catalog";
import type { PlaceHand } from "../common";
import type { Ctx } from "../../../place/parts/kit";
import type { PartUse } from "../../../place/types";
import { lum, num, parse, type Paint } from "../../restyle";
import { MARGIN, PAPER, PEN, RULE, SOFT, THING, line, tone } from "./pen";

/**
 * The world on the page. Nothing here fills a wall or a field: a place is a few pen lines on ruled paper, a swash of
 * marker where the grass is, and details drawn in patches that thin out, the way people really doodle. Far things are
 * drawn lightly and hardly coloured, near ones harder, so whoever acts is always the strongest drawing on the page.
 * Everything is a fixed drawing: nothing shimmers, and PlaceLayer keeps a layer's drawing while it does not change.
 */
const f1 = (v: number) => v.toFixed(1);
const R = (u: { v: number }, i: number | string) => rand(Math.floor(u.v * 4294967295), i);
/** a line drawn by hand from one point to another: it bows a little */
export const hand = (x0: number, y0: number, x1: number, y1: number, k = 0): string => { const l = Math.hypot(x1 - x0, y1 - y0) || 1, b = Math.min(9, l * 0.018) * (k % 2 ? 1 : -0.8), nx = -(y1 - y0) / l, ny = (x1 - x0) / l; return `M${f1(x0)} ${f1(y0)}Q${f1((x0 + x1) / 2 + nx * b)} ${f1((y0 + y1) / 2 + ny * b)} ${f1(x1)} ${f1(y1)}`; };
/** a swash of marker: to and fro without lifting it, ragged at both ends */
export function swash(x0: number, x1: number, y: number, h: number, seed: number, w = 30): string {
  const n = Math.max(2, Math.round(h / (w * 0.72))); let d = "";
  for (let i = 0; i < n; i++) { const a = x0 + rand(seed, `a${i}`) * 90, b = x1 - rand(seed, `b${i}`) * 90, yy = y + (i * h) / n, l = i % 2 ? b : a, r = i % 2 ? a : b; d += `${i ? "L" : "M"}${f1(l)} ${f1(yy)}Q${f1((l + r) / 2)} ${f1(yy - 7)} ${f1(r)} ${f1(yy + 5)}`; }
  return d;
}
const mark = (d: string, color: string, w = 30, op = 0.6) => <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" opacity={op} />;

// ───────────── the page ─────────────
const X0 = -320, X1 = W + 320, Y0 = -320, Y1 = H + 320;
const RULES = [...Array(41)].map((_, i) => `M${X0} ${130 + (i - 7) * 62}H${X1}`).join("");
/** the page itself, where nothing is drawn yet: its rules, its margin and three holes */
export const Sheet: React.FC = () => <g><Page /><path d="M40 300v0.1M40 960v0.1M40 1620v0.1" {...line(40, "#d8cfb8")} /></g>;
export const Page: React.FC = () => (
  <g>
    <rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={PAPER} />
    <path d={RULES} stroke={RULE} strokeWidth={2.4} opacity={0.6} />
    <path d={`M96 ${Y0}V${Y1}`} stroke={MARGIN} strokeWidth={3.2} opacity={0.6} />
  </g>
);
/** night: the sky is filled in with the pen, stroke by stroke, and left white round the moon and the stars */
const NIGHT = (() => { // back and forth, a little uphill, thickest in the upper corners: ballpoint takes long, so the middle stays paper
  const out = ["", ""]; let n = 0; for (let row = 0; row < 40; row++) for (let i = 0; i < 6; i++) { const s = row * 100 + i, x = X0 + 160 + i * 235 + (row % 4) * 52 + rand(s, "x") * 40, y = Y0 + 200 + row * 27 + rand(s, "y") * 8, side = Math.abs(x + 90 - W / 2) / 640, deep = side ** 1.5 + (1 - (y - Y0) / 1300) * 0.55 + rand(s, "k") * 0.12; if (deep < 0.62 || y > FLOOR - 40) continue; const l = 170 + rand(s, "l") * 90; out[n++ % 2] += `M${f1(x)} ${f1(y)}Q${f1(x + l * 0.5)} ${f1(y - l * 0.17)} ${f1(x + l)} ${f1(y - l * 0.24)}`; }
  return out;
})();
const star = (x: number, y: number, r: number) => `M${f1(x - r)} ${f1(y)}h${f1(2 * r)}M${f1(x)} ${f1(y - r)}v${f1(2 * r)}M${f1(x - r * 0.62)} ${f1(y - r * 0.62)}l${f1(r * 1.24)} ${f1(r * 1.24)}M${f1(x + r * 0.62)} ${f1(y - r * 0.62)}l${f1(-r * 1.24)} ${f1(r * 1.24)}`;
const STARS = Array.from({ length: 11 }, (_, i) => star(200 + rand(7, `sx${i}`) * 680, 60 + rand(7, `sy${i}`) * 720, 9 + rand(7, `sr${i}`) * 9)).join("");
const NightSky: React.FC = () => (
  <g>
    <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR - Y0} fill="#c6d1f5" />
    {NIGHT.map((d, i) => <path key={i} d={d} {...line(i ? 6 : 8, i ? "#31438f" : "#26367f")} opacity={0.85} />)}
    <path d={STARS} {...line(4, "#d79a1c")} />
  </g>
);

// ───────────── the sky's things ─────────────
export const CLOUD = "M-150 6C-196 4 -204 -52 -152 -58C-150 -112 -76 -128 -48 -92C-26 -146 68 -142 78 -84C124 -104 168 -62 142 -28C178 -14 160 14 128 8C84 16 -92 14 -150 6Z";
const cloud = (u: PartUse, c: Ctx, heavy: boolean) => {
  const span = W + 700, x = ((((u.x + 350 + c.frame * 0.16 * (0.6 + u.v)) % span) + span) % span) - 350 - u.x, k = 0.95 + u.v * 0.6, night = c.L.dark > 0.55;
  return <g transform={`translate(${f1(x / Math.max(0.2, u.s))} 0) scale(${f1(k * (u.v > 0.5 ? -1 : 1))} ${f1(k)})`}><path d={CLOUD} fill={night ? "#dfe5f8" : PAPER} />{heavy || c.L.wx.cloud > 0.6 ? <g><path d={CLOUD} fill="#bfc8e2" opacity={0.7} transform="translate(6 7)" /><path d="M-130 -14l40 -40M-96 0l60 -62M-52 4l70 -74M-6 4l70 -76M44 4l62 -66M92 0l40 -44" {...line(3, SOFT)} /></g> : <path d="M-96 -2l24 -22M-66 0l22 -20M-36 2l20 -18" {...line(2.6, SOFT)} opacity={0.7} />}<path d={CLOUD} {...line(4.2, SOFT)} /><path d="M-60 -62q16 -22 42 -12M36 -56q14 -16 34 -6" {...line(3, SOFT)} opacity={0.8} /></g>;
};
const sun = (c: Ctx): React.ReactNode => {
  const up = c.L.day.sun; if (up * 4 < 0.3 || c.L.wx.cloud > 0.55) return null;
  const dy = (1 - up) * 520, low = up < 0.55, col = low ? "#ff9f5a" : "#ffd23e", turn = Math.sin(c.frame / 26) * 4;
  return <g transform={`translate(0 ${f1(dy)})`}>
    <circle r={76} fill={PAPER} /><path d="M-50 -30L34 -58M-62 -4L60 -40M-60 22L68 -14M-46 46L62 14M-22 62L46 42" fill="none" stroke={col} strokeWidth={24} strokeLinecap="round" />
    <path d="M70 -6C72 44 30 78 -12 72C-58 66 -80 28 -72 -14C-64 -56 -22 -78 18 -70C52 -62 70 -36 68 0" {...line(4.6, "#8a6a1c")} />
    <path transform={`rotate(${f1(turn)})`} d={[...Array(12)].map((_, i) => { const a = (i / 12) * Math.PI * 2, r0 = 92 + (i % 2) * 6, r1 = r0 + 26 + (i % 3) * 12; return `M${f1(Math.cos(a) * r0)} ${f1(Math.sin(a) * r0)}L${f1(Math.cos(a + 0.05) * r1)} ${f1(Math.sin(a + 0.05) * r1)}`; }).join("")} {...line(5, low ? "#ef7d3c" : "#e8a91e")} />
  </g>;
};
const moon = (c: Ctx): React.ReactNode => (c.L.dark < 0.45 ? null : <g><path d="M20 -70A72 72 0 1 0 66 34A60 60 0 1 1 20 -70Z" fill="#ffdc58" transform="translate(5 5)" /><path d="M20 -70A72 72 0 1 0 66 34A60 60 0 1 1 20 -70Z" {...line(5)} /><path d="M-46 -14q10 8 20 0M-34 24q14 12 28 2" {...line(3.4)} /></g>);
const birds = (u: PartUse, c: Ctx) => { const x = ((u.x + c.frame * 1.3) % (W + 500)) - 250 - u.x; return <path transform={`translate(${f1(x)} 0)`} d={[...Array(4)].map((_, i) => { const bx = (i % 2 ? -1 : 1) * i * 46, by = i * 26, w = 20 - i * 2, f = 8 + 7 * Math.sin(Math.floor(c.frame / 4) * 0.9 + i * 2); return `M${bx - w} ${f1(by - f)}Q${bx - w * 0.4} ${f1(by - f - 5)} ${bx} ${by}Q${bx + w * 0.4} ${f1(by - f - 5)} ${bx + w} ${f1(by - f)}`; }).join("")} {...line(3.6, SOFT)} />; };

// ───────────── far lines ─────────────
/** a few bushes in one spot, never a line of them across the page */
function clump(u: PartUse, col: string, k: number): React.ReactNode { const x = (R(u, "cx") < 0.5 ? -1 : 1) * (300 + R(u, "cd") * 120), d = "M-130 0C-170 -10 -160 -66 -112 -62C-104 -112 -30 -118 -14 -76C10 -128 92 -112 88 -58C134 -64 150 -8 118 0Z"; return <g transform={`translate(${f1(x)} 0) scale(${f1(k)})`}><path d={d} fill={col} fillOpacity={0.55} stroke={SOFT} strokeWidth={3.4} strokeLinejoin="round" /><path d="M-96 -20l20 -22M-70 -14l22 -26M20 -18l22 -26M46 -12l24 -28" {...line(2.6, SOFT)} opacity={0.7} /></g>; }
/** two hills, drawn in one go, one behind the other */
function humps(u: PartUse): React.ReactNode { const s = R(u, "hs") < 0.5 ? -1 : 1; return <g transform={`translate(${s * 190} 0) scale(${s} 1)`}><path d="M-60 0Q90 -230 300 -10M-300 0Q-120 -300 90 0" fill={PAPER} stroke={SOFT} strokeWidth={3.8} strokeLinecap="round" strokeLinejoin="round" /><path d="M-60 -56l34 40M-92 -80l52 62M-122 -96l58 70M196 -86l30 34M170 -98l40 48" {...line(2.8, SOFT)} opacity={0.65} /></g>; }
const GREEN = "#c4e0b0", BLUE = "#a9d3f5";

// ───────────── the ground ─────────────
type G = { u: PartUse; c: Ctx; h: number };
/** the line the world stands on, gone over twice */
const horizon = (k = 1) => <g><path d={`M${X0} 3Q-200 -5 40 2T${W * 0.36} -2T${X1} 3`} {...line(5.2 * k, "#3f5099")} /><path d={`M${X0 + 200} 13Q-120 7 120 11T${W * 0.42} 9`} {...line(2.6, SOFT)} opacity={0.8} /></g>;
const tufts = ({ u }: G, n: number, col: string) => { let d = "", m = ""; for (let i = 0; i < n; i++) { const y = 40 + Math.pow(R(u, `ty${i}`), 0.8) * 600, x = (R(u, `tx${i}`) - 0.5) * 1100, s = 0.7 + y / 420; d += `M${f1(x - 12 * s)} ${f1(y)}q${f1(-2 * s)} ${f1(-14 * s)} ${f1(-9 * s)} ${f1(-20 * s)}M${f1(x)} ${f1(y)}q${f1(1 * s)} ${f1(-18 * s)} ${f1(2 * s)} ${f1(-30 * s)}M${f1(x + 11 * s)} ${f1(y)}q${f1(3 * s)} ${f1(-12 * s)} ${f1(11 * s)} ${f1(-19 * s)}`; m += `M${f1(x - 20 * s)} ${f1(y + 4)}l${f1(40 * s)} -3`; } return <g>{mark(m, col, 16, 0.75)}<path d={d} {...line(3.4, "#3f7f57")} /></g>; };
const pebbles = ({ u }: G, n: number) => <path d={[...Array(n)].map((_, i) => { const y = 60 + R(u, `py${i}`) * 580, x = (R(u, `px${i}`) - 0.5) * 1080, s = 0.5 + y / 500; return `M${f1(x - 13 * s)} ${f1(y)}q${f1(4 * s)} ${f1(-13 * s)} ${f1(15 * s)} ${f1(-10 * s)}q${f1(12 * s)} ${f1(2 * s)} ${f1(9 * s)} ${f1(11 * s)}Z`; }).join("")} fill={PAPER} stroke={SOFT} strokeWidth={2.8} strokeLinejoin="round" />;
const strokes = ({ u }: G, n: number, col = SOFT) => <path d={[...Array(n)].map((_, i) => { const y = 50 + R(u, `by${i}`) * 600, x = (R(u, `bx${i}`) - 0.5) * 1060, s = 0.6 + y / 420; return `M${f1(x)} ${f1(y)}q${f1(26 * s)} ${f1(-12 * s)} ${f1(58 * s)} ${f1(-2 * s)}${i % 3 ? "" : `m${f1(-40 * s)} ${f1(13 * s)}q${f1(16 * s)} ${f1(-8 * s)} ${f1(36 * s)} ${f1(-1 * s)}`}`; }).join("")} {...line(2.8, col)} opacity={0.75} />;
/** paving, tiles, bricks, planks: only here and there, a few of them together, fading out */
function paving({ u }: G, kind: "brick" | "tile" | "plank" | "deck"): React.ReactNode {
  let d = "", m = ""; const spots = 6;
  for (let i = 0; i < spots; i++) {
    const y = 80 + (i / spots) * 500 + R(u, `y${i}`) * 60, cx = (i % 2 ? 1 : -1) * (120 + R(u, `x${i}`) * 380), s = 0.55 + y / 430, slope = cx / 520;
    if (kind === "plank" || kind === "deck") { const l = 150 * s + R(u, `l${i}`) * 90; d += kind === "deck" ? hand(cx - l, y, cx + l, y, i) + hand(cx - l * 0.7, y + 40 * s, cx + l * 0.8, y + 40 * s, i + 1) : hand(cx, y, cx + slope * 110 * s, y + 110 * s, i) + hand(cx + 46 * s, y + 16, cx + 46 * s + slope * 120 * s, y + 130 * s, i + 1); continue; }
    const bw = (kind === "brick" ? 62 : 96) * s, bh = (kind === "brick" ? 24 : 42) * s;
    for (let r = 0; r < 2; r++) for (let k = 0; k < (r ? 2 : 3); k++) { if (R(u, `o${i}${r}${k}`) < 0.22) continue; const x = cx + (k + (r % 2 ? 0.5 : 0)) * bw + r * slope * bh, yy = y + r * bh; const box = `M${f1(x)} ${f1(yy)}l${f1(bw * 0.94)} ${f1(-1.5)}l${f1(slope * bh * 0.9)} ${f1(bh * 0.88)}l${f1(-bw * 0.94)} 1.5Z`; d += box; if (R(u, `c${i}${r}${k}`) < 0.4) m += box; }
  }
  return <g><path d={m} fill={kind === "brick" ? "#f4b9a4" : "#d5def5"} opacity={0.85} transform="translate(4 4)" /><path d={d} {...line(2.8, SOFT)} opacity={0.85} /></g>;
}
const waves = ({ u, c, h }: G, col: string) => { const t = Math.floor(c.frame / 5) * 5; return <g>{mark(swash(-560, 560, 34, Math.min(h, 620) * 0.9, 11 + Math.floor(u.v * 99), 46), col, 50, 0.42)}<path d={[...Array(20)].map((_, i) => { const y = 20 + Math.pow((i + 1) / 21, 1.4) * (h - 40), s = 0.5 + y / 420, x = ((R(u, `w${i}`) * 1300 + t * 0.8 * s) % 1300) - 650; return `M${f1(x)} ${f1(y)}q${f1(14 * s)} ${f1(-13 * s)} ${f1(28 * s)} 0t${f1(28 * s)} 0t${f1(28 * s)} 0`; }).join("")} {...line(3.6, "#4a86cf")} /></g>; };
const puddles = ({ u, c }: G) => (c.L.wx.wet < 0.3 ? null : <g>{[0, 1, 2].map((i) => { const x = (R(u, `qx${i}`) - 0.5) * 900, y = 150 + i * 170, s = 0.8 + i * 0.35; return <g key={i} transform={`translate(${f1(x)} ${y}) scale(${s})`}><path d="M-86 0C-80 -22 -20 -26 14 -20C60 -24 100 -8 82 8C60 26 -70 24 -86 0Z" fill={BLUE} opacity={0.7} /><path d="M-86 0C-80 -22 -20 -26 14 -20C60 -24 100 -8 82 8C60 26 -70 24 -86 0Z" {...line(3, SOFT)} /><path d="M-30 -4q14 -8 34 0M8 8q12 -6 26 0" {...line(2.6, SOFT)} /></g>; })}</g>);
function ground(id: string, u: PartUse, c: Ctx): React.ReactNode {
  if (id === "void_grid") return null; const g: G = { u, c, h: num(u.o?.h, 760) }, sd = Math.floor(u.v * 9999);
  const body = ((): React.ReactNode => {
    switch (id) {
      case "ground_grass": return <>{mark(swash(-600, 600, 30, 70, sd, 30), GREEN, 34, 0.7)}{tufts(g, 17, GREEN)}</>;
      case "ground_paddy": case "ground_mustard": { const y = id === "ground_mustard" || c.mods.season === "hemonto", col = y ? "#ffe07a" : GREEN; let d = ""; for (let r = 0; r < 6; r++) { const yy = 50 + r * r * 17 + r * 26, s = 0.6 + yy / 420, n = Math.round(15 / s); for (let i = 0; i <= n; i++) { const x = -560 + (i / n) * 1120 + (r % 2) * 20; d += `M${f1(x)} ${f1(yy)}q${f1(-3 * s)} ${f1(-20 * s)} ${f1(-11 * s)} ${f1(-29 * s)}M${f1(x)} ${f1(yy)}q0 ${f1(-20 * s)} ${f1(3 * s)} ${f1(-36 * s)}M${f1(x)} ${f1(yy)}q${f1(5 * s)} ${f1(-18 * s)} ${f1(13 * s)} ${f1(-25 * s)}`; } } return <>{mark(swash(-620, 620, 34, 560, sd, 60), col, 46, 0.5)}<path d={d} {...line(3.2, y ? "#a47a1c" : "#3f7f57")} /></>; }
      case "ground_mud_path": case "ground_road": { const road = id === "ground_road"; return <>{mark(`M-60 60Q-110 280 -330 640M40 60Q60 300 180 660M130 70Q200 260 420 620`, road ? "#cfd5e6" : "#ecd2ac", 60, 0.55)}<path d={`${hand(-110, 8, -560, 720)}${hand(110, 8, 560, 720, 1)}`} {...line(4.6, "#3f5099")} />{road ? <path d="M0 40l2 34M4 110l4 48M12 196l6 66M24 306l9 88M40 446l12 118" {...line(8, SOFT)} /> : strokes(g, 9)}{road ? null : tufts({ ...g, u: { ...u, v: (u.v * 7.7) % 1 } }, 8, GREEN)}</>; }
      case "ground_sand": return <>{mark(swash(-560, 560, 60, 230, sd, 60), "#f6e0b4", 44, 0.6)}{pebbles(g, 5)}<path d={[...Array(46)].map((_, i) => `M${f1((R(u, `d${i}`) - 0.5) * 1080)} ${f1(50 + R(u, `e${i}`) * 600)}h1`).join("")} {...line(6, "#c79a55")} />{strokes(g, 6, "#c79a55")}{num(u.o?.surf) ? waves({ ...g, h: 90 }, BLUE) : null}</>;
      case "ground_water": case "flood_water": { const sh = Math.max(0.05, Math.min(1, num(u.o?.shore, 1))); return <>{waves({ ...g, h: g.h * sh }, BLUE)}{sh < 1 ? <g transform={`translate(0 ${f1(g.h * sh)})`}><path d={`M${X0 - 200} 0Q-300 -26 0 4T${X1} -8V900H${X0 - 200}Z`} fill={PAPER} /><path d={`M${X0 - 200} 0Q-300 -26 0 4T${X1} -8`} {...line(4.6, "#3f5099")} />{strokes(g, 6)}</g> : null}</>; }
      case "ground_brick": return <>{paving(g, "brick")}{strokes({ ...g, u: { ...u, v: (u.v * 3.3) % 1 } }, 4)}</>;
      case "ground_footpath": case "ground_roof": case "floor_tile": case "void_grid": return paving(g, "tile");
      case "floor_wood": return paving(g, "plank");
      case "floor_deck": return paving(g, "deck");
      case "floor_red_cement": return <>{mark(swash(-470, 470, 130, 200, sd, 60), "#f6bfb0", 46, 0.5)}{strokes(g, 7)}</>;
      case "floor_carpet": return <g transform="translate(0 150)"><path d="M-380 0H380L520 330H-520Z" fill="#f6a99c" opacity={0.75} transform="translate(8 8)" /><path d="M-380 0H380L520 330H-520ZM-340 26H340L462 304H-462Z" {...line(4, "#3f5099")} />{[...Array(12)].map((_, i) => <path key={i} d={`M${-500 + i * 90} 334l-8 26M${-486 + i * 90} 334l-2 26`} {...line(3, "#3f5099")} />)}</g>;
      default: return <>{mark(swash(-520, 520, 150, 170, sd, 60), "#f3dcb6", 44, 0.45)}{strokes(g, 13)}{pebbles(g, 4)}</>;
    }
  })();
  return <g><rect x={X0 - 220} y={0} width={X1 - X0} height={g.h + 400} fill={PAPER} /><path d={[...Array(12)].map((_, i) => `M${X0 - 220} ${130 + 62 * (i + 18) - FLOOR}H${X1}`).join("")} stroke={RULE} strokeWidth={2.4} opacity={0.6} />{body}{puddles(g)}{horizon(id.startsWith("floor") ? 1.1 : 1)}</g>;
}

// ───────────── what grows ─────────────
/** a crown of leaves in one scalloped line, a swash of marker inside it, curls and shade strokes */
function crown(u: PartUse, cx: number, cy: number, rx: number, ry: number, col: string, fruit?: string): React.ReactNode {
  const n = 9; let d = ""; const at = (i: number) => { const a = (i / n) * Math.PI * 2 - 1.2, k = 0.9 + R(u, `c${i % n}`) * 0.2; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; };
  for (let i = 0; i < n; i++) { const [x, y] = at(i), [x1, y1] = at(i + 1), mx = (x + x1) / 2 - cx, my = (y + y1) / 2 - cy, k = 1.42; if (!i) d = `M${f1(x)} ${f1(y)}`; d += `Q${f1(cx + mx * k)} ${f1(cy + my * k)} ${f1(x1)} ${f1(y1)}`; }
  let curl = "", shade = ""; for (let i = 0; i < 7; i++) { const x = cx + (R(u, `ux${i}`) - 0.5) * rx * 1.2, y = cy + (R(u, `uy${i}`) - 0.6) * ry * 1.1; curl += `M${f1(x - 15)} ${f1(y)}q8 -15 18 -5q9 -10 14 3`; } for (let i = 0; i < 9; i++) { const x = cx - rx * 0.62 + i * rx * 0.16; shade += `M${f1(x + 18)} ${f1(cy + ry * (0.62 + 0.12 * Math.sin(i)))}l-17 ${f1(ry * 0.22)}`; }
  return <g><path d={d} fill={PAPER} /><path d={d} fill={col} opacity={0.72} transform="translate(7 6)" /><path d={curl} {...line(3, "#3f7f57")} /><path d={shade} {...line(2.8, "#3f7f57")} />{fruit ? [...Array(8)].map((_, i) => <circle key={i} cx={f1(cx + (R(u, `fx${i}`) - 0.5) * rx * 1.5)} cy={f1(cy + (R(u, `fy${i}`) - 0.5) * ry * 1.3)} r={9} fill={fruit} stroke="#40519b" strokeWidth={2.6} />) : null}<path d={d} {...line(4, "#40519b")} /></g>;
}
const trunk = (h: number, w: number, lean = 0) => { const d = `M${-w} 0C${-w * 0.6} ${-h * 0.35} ${lean - w * 0.55} ${-h * 0.6} ${lean - w * 0.6} ${-h}L${lean + w * 0.6} ${-h}C${lean + w * 0.5} ${-h * 0.6} ${w * 0.6} ${-h * 0.35} ${w * 1.1} 0Z`; return <g><path d={d} fill={PAPER} /><path d={d} fill="#e3b98d" opacity={0.75} transform="translate(5 3)" /><path d={`M${-w * 0.3} ${-h * 0.16}q5 ${-h * 0.2} ${lean * 0.4 + 2} ${-h * 0.34}M${w * 0.35} ${-h * 0.3}q2 ${-h * 0.16} ${lean * 0.3} ${-h * 0.3}`} {...line(2.8, "#8a5f3c")} /><path d={d} {...line(4, "#40519b")} /></g>; };
const frond = (x: number, y: number, a: number, l: number) => { const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.7 + l * 0.34, qx = x + Math.cos(a) * l * 0.6, qy = y + Math.sin(a) * l * 0.85 - l * 0.12; let d = `M${f1(x)} ${f1(y)}Q${f1(qx)} ${f1(qy)} ${f1(ex)} ${f1(ey)}`; for (let i = 2; i < 9; i++) { const t = i / 9, px = (1 - t) ** 2 * x + 2 * t * (1 - t) * qx + t * t * ex, py = (1 - t) ** 2 * y + 2 * t * (1 - t) * qy + t * t * ey, k = l * 0.2 * (1 - t * 0.5); d += `M${f1(px)} ${f1(py)}l${f1(Math.cos(a) * k * 0.5)} ${f1(k)}`; } return d; };
const palm = (u: PartUse, h: number, fruit: string | null, thin = 1) => { const lean = (R(u, "l") - 0.5) * 90, tx = lean, ty = -h, angs = [-2.9, -2.35, -1.75, -1.15, -0.6, -0.1, 3.3], d = angs.map((a) => frond(tx, ty, a, 128)).join(""); return <g>{trunk(h, 15 * thin, lean)}<path d={[...Array(7)].map((_, i) => `M${f1(lean * ((i + 1) / 8) ** 1.5 - 9)} ${f1((-h * (i + 1)) / 8)}q9 6 18 0`).join("")} {...line(2.6, "#8a5f3c")} /><path d={d} fill="none" stroke={GREEN} strokeWidth={19} strokeLinecap="round" opacity={0.75} /><path d={d} {...line(3.6, "#3f7f57")} />{fruit ? [-13, 4, 18].map((x, i) => <circle key={x} cx={f1(tx + x)} cy={f1(ty + 14 + (i % 2) * 8)} r={12} fill={fruit} stroke="#40519b" strokeWidth={3} />) : null}</g>; };
/** blades from the ground, swaying a very little */
const blades = (u: PartUse, c: Ctx, n: number, gap: number, h: number, head: "plume" | "cob" | null) => { let d = ""; const tips: [number, number][] = [], a = Math.sin(c.frame / 40 + u.v * 9) * 5; for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * gap, hh = h * (0.7 + R(u, `h${i}`) * 0.45), tx = x * 1.5 + a + (R(u, `t${i}`) - 0.5) * 16; d += `M${f1(x)} 0Q${f1(x)} ${f1(-hh * 0.6)} ${f1(tx)} ${f1(-hh)}`; tips.push([tx, -hh]); } return <g><path d={d} {...line(3.4, "#3f7f57")} />{head ? tips.filter((_, i) => i % 2 === 0).map(([x, y], i) => head === "plume" ? <path key={i} d={`M${f1(x)} ${f1(y + 12)}C${f1(x - 15)} ${f1(y - 14)} ${f1(x - 4)} ${f1(y - 48)} ${f1(x + 7)} ${f1(y - 54)}C${f1(x + 16)} ${f1(y - 26)} ${f1(x + 12)} ${f1(y - 4)} ${f1(x)} ${f1(y + 12)}Z`} fill={PAPER} stroke={SOFT} strokeWidth={2.8} strokeLinejoin="round" /> : <ellipse key={i} cx={f1(x)} cy={f1(y)} rx={7} ry={19} fill="#d9a06c" stroke="#40519b" strokeWidth={2.8} />) : null}</g>; };
const bamboo = (u: PartUse) => { let d = "", leaf = ""; for (let i = 0; i < 6; i++) { const x = (i - 2.5) * 22, h = 380 + R(u, `h${i}`) * 170, tx = x * 2.6 + (R(u, `t${i}`) - 0.5) * 60; d += `M${f1(x)} 0Q${f1(x)} ${f1(-h * 0.6)} ${f1(tx)} ${f1(-h)}`; for (let k = 0; k < 7; k++) { const t = 0.42 + k * 0.09, px = (1 - t) ** 2 * x + 2 * t * (1 - t) * x + t * t * tx, py = -(2 * t * (1 - t) * h * 0.6 + t * t * h), s = k % 2 ? 1 : -1; leaf += `M${f1(px)} ${f1(py)}q${s * 22} -4 ${s * 36} 16q${-s * 24} 2 ${-s * 36} -16Z`; } } return <g><path d={d} fill="none" stroke="#dcebb4" strokeWidth={14} /><path d={d} {...line(4, "#40519b")} /><path d={leaf} fill={GREEN} stroke="#3f7f57" strokeWidth={2.4} strokeLinejoin="round" /></g>; };
const banana = (u: PartUse) => { const h = 150 + R(u, "h") * 60; return <g>{[-2.75, -2.2, -1.6, -1.0, -0.4].map((a, i) => { const l = 150, ex = Math.cos(a) * l, ey = -h + Math.sin(a) * l * 0.9 + 40, nx = Math.cos(a) * 60, ny = -h + Math.sin(a) * l * 0.95, d = `M0 ${f1(-h)}Q${f1(nx - 30)} ${f1(ny - 24)} ${f1(ex)} ${f1(ey)}Q${f1(nx + 26)} ${f1(ny + 34)} 0 ${f1(-h)}Z`; return <g key={i}><path d={d} fill={PAPER} /><path d={d} fill={GREEN} opacity={0.8} transform="translate(4 4)" /><path d={`${d}M0 ${f1(-h)}Q${f1(nx)} ${f1(ny + 6)} ${f1(ex)} ${f1(ey)}`} {...line(3.4, "#3f7f57")} /></g>; })}{trunk(h + 6, 16)}</g>; };
function grown(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  const l = (R(u, "l") - 0.5) * 40, h = 170 + R(u, "h") * 90;
  switch (id) {
    case "tree_generic": return <g>{trunk(h, 22, l)}{crown(u, l, -h - 84, 132, 112, GREEN)}</g>;
    case "mango": return <g>{trunk(h, 26, l)}{crown(u, l, -h - 90, 172, 122, GREEN, "#ffd36b")}</g>;
    case "jackfruit": return <g>{trunk(h, 26, l)}{crown(u, l, -h - 96, 140, 128, GREEN, "#d7d06a")}</g>;
    case "kadam": return <g>{trunk(h + 60, 20, l)}{crown(u, l, -h - 150, 126, 126, GREEN, "#ffb25a")}</g>;
    case "krishnachura": return <g>{trunk(h, 22, l)}{crown(u, l, -h - 76, 190, 96, "#ff9d80")}</g>;
    case "shimul": return <g>{trunk(h + 80, 22, l)}{crown(u, l, -h - 160, 134, 110, "#ffa394")}</g>;
    case "banyan": return <g>{trunk(260, 58, 0)}<path d="M-190 -330C-196 -220 -186 -90 -194 0M-120 -300C-114 -190 -126 -80 -118 0M132 -310C138 -200 124 -90 134 0M206 -330C200 -220 212 -110 204 0M-150 -300q6 120 -2 190M168 -300q-6 110 2 170" {...line(4, "#40519b")} />{crown(u, 0, -400, 310, 168, GREEN)}</g>;
    case "jhau": return <g>{trunk(420, 13, l)}<path d={[...Array(22)].map((_, i) => { const y = -120 - i * 17, s = i % 2 ? 1 : -1, w = 92 - i * 3.4; return `M${f1(l * 0.7)} ${y}q${s * w * 0.5} -8 ${s * w} 26`; }).join("")} {...line(4, "#3f7f57")} /></g>;
    case "palm_coconut": return palm(u, 400 + R(u, "ph") * 110, "#cfe39a");
    case "palm_betel": return palm(u, 440 + R(u, "ph") * 90, null, 0.6);
    case "palm_date": return palm(u, 260 + R(u, "ph") * 80, "#f2b15c", 1.2);
    case "banana": return banana(u);
    case "bamboo": return bamboo(u);
    case "bush": return <g>{crown(u, 0, -44, 82, 48, GREEN)}<path d="M-92 2H92" {...line(3.4, "#40519b")} /></g>;
    case "grass_tufts": return blades(u, c, 9, 11, 52, null);
    case "reeds": return blades(u, c, 8, 15, 170, "cob");
    case "kash": return blades(u, c, 8, 17, 170, "plume");
  }
  return undefined;
}

/** the parts of a place the notebook draws from scratch; every other part is redrawn shape by shape by `worldPaint` */
export function drawPart(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  if (id.startsWith("ground_") || id.startsWith("floor_") || id === "void_grid" || id === "flood_water") return ground(id, u, c);
  switch (id) {
    case "sky_dome": case "stars": case "fog_bank": return null;
    case "sun": return sun(c);
    case "moon": return moon(c);
    case "cloud_cumulus": case "cloud_wisp": return cloud(u, c, false);
    case "cloud_monsoon": case "cloud_anvil": return cloud(u, c, true);
    case "birds": return birds(u, c);
    case "treeline_village": case "jungle_canopy": case "field_horizon": case "river_far_bank": return clump(u, GREEN, id === "jungle_canopy" ? 1.5 : 1);
    case "hills_low": case "hills_tea": return humps(u);
  }
  return grown(id, u, c);
}

const PALE = "#eef0ee";
/** a place's other shapes: the far ones hardly there, the near ones in full pen; a wall or a whole room stays paper */
export function worldPaint(depth: "far" | "mid" | "near"): Paint {
  const ink = depth === "far" ? "#93a1cf" : depth === "mid" ? "#6f80bd" : THING, w = depth === "far" ? 2.2 : depth === "mid" ? 2.8 : 3.3, k = depth === "far" ? 0.25 : depth === "mid" ? 0.45 : 0.8;
  return (tag, p, { uid: at }) => {
    /* the ground and the walls of a lens picture use the patterns of their stage */ const uid = at.replace(/(?:ga|ho|ma)$/, "");
    const bw = num(p.width), bh = num(p.height), hadStroke = !!p.stroke && p.stroke !== "none", rgb = parse(p.fill);
    if (tag === "text") return { ...p, fill: PEN };
    if (tag === "image") return p;
    if (num(p.opacity, 1) < 0.5 && !hadStroke) return null;
    if (tag === "rect" && bw >= 700 && bh >= 300 && (rgb || String(p.fill).startsWith("url("))) return null;
    // nobody draws every window of a far tower: about half of them, here and there
    if (depth === "far" && tag === "rect" && bh === 20 && bw > 24 && bw < 60) { const q = Math.sin(num(p.x) * 12.9 + num(p.y) * 7.23) * 437.5; if (q - Math.floor(q) > 0.45) return null; }
    // a painted glow or a see-through shadow has no place on the page; a gradient is one flat wash
    if (!rgb && String(p.fill).startsWith("rgba")) return null;
    if (!rgb && String(p.fill).startsWith("url(")) return { ...p, fill: "#d3def7", stroke: ink, strokeWidth: w };
    if (!rgb) return hadStroke ? { ...p, stroke: ink, strokeWidth: Math.max(w * 0.8, Math.min(num(p.strokeWidth, 4), 6)), strokeLinecap: "round" } : p;
    const t = tone(p.fill), solo = { ...p, stroke: ink, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" };
    // whatever was only a line keeps being one
    const small = tag === "circle" ? num(p.r) < 9 : tag === "ellipse" ? num(p.rx) < 11 : tag === "rect" ? Math.min(bw, bh) < 12 : false, large = tag === "rect" ? bw * bh > 9000 : tag === "circle" ? num(p.r) > 46 : tag === "path" || tag === "polygon" ? String(p.d ?? p.points ?? "").length > 12 : false;
    if (t.dark === 2) return { ...solo, opacity: undefined, fill: depth === "far" ? PALE : small ? ink : `url(#${uid}cross)` };
    // a slab of concrete is paper as well: its edge in pen, a few tiles here and there, never a grey board
    if (!small && large && (/^#(?:e4e6ee|d3d9ea)$/.test(t.fill ?? "") || (!t.fill && lum(rgb) < 0.86))) return [{ ...solo, opacity: undefined, fill: PAPER }, ...(depth === "far" ? [] : [{ ...p, fill: `url(#${uid}slab)`, stroke: "none", opacity: undefined }])];
    if (!t.fill || small) return { ...solo, opacity: undefined, fill: small && t.fill ? t.fill : PAPER };
    if (t.dark && depth !== "far") return [{ ...solo, opacity: undefined, fill: mixed(t.fill, k) }, { ...p, fill: `url(#${uid}hatch)`, stroke: "none", opacity: 0.45 }];
    // the marker slips a little off a large near thing: a strip of paper is left where the light falls
    if (depth === "near" && large) return [{ ...p, fill: PAPER, stroke: "none", opacity: undefined }, { ...p, fill: t.fill, stroke: "none", opacity: k, transform: `${p.transform ?? ""} translate(6 6)` }, { ...solo, fill: "none", opacity: undefined }];
    return { ...solo, opacity: undefined, fill: mixed(t.fill, k) };
  };
}
const mixes = new Map<string, string>();
export const mixed = (c: string, k: number): string => { const key = `${c}${k}`, had = mixes.get(key); if (had) return had; const a = parse(c), b = parse(PAPER)!; if (!a) return c; const m = `#${a.map((v, i) => Math.round(b[i] + (v - b[i]) * k).toString(16).padStart(2, "0")).join("")}`; mixes.set(key, m); return m; };
const RAYS = [...Array(12)].map((_, i) => { const a = (i / 12) * Math.PI * 2, r0 = 92 + (i % 2) * 6, r1 = r0 + 26 + (i % 3) * 12; return `M${f1(Math.cos(a) * r0)} ${f1(Math.sin(a) * r0)}L${f1(Math.cos(a + 0.05) * r1)} ${f1(Math.sin(a + 0.05) * r1)}`; }).join("");
/** the world on a ride: bands of ground are paper with a thin wash, the sky is the page, wheels stay open */
function ridePaint(): Paint {
  const near = worldPaint("near");
  return (tag, p, ctx) => {
    // the sun with its rays; clouds are paper; far crowns are all green, not every second one
    if (tag === "circle" && num(p.r) === 84) { const at = { transform: `translate(${num(p.cx)} ${num(p.cy)})`, as: "path", fill: "none", strokeLinecap: "round" }; return [{ ...at, d: "M-50 -30L34 -58M-62 -4L60 -40M-60 22L68 -14M-46 46L62 14M-22 62L46 42", stroke: "#ffd23e", strokeWidth: 24 }, { ...at, d: "M70 -6C72 44 30 78 -12 72C-58 66 -80 28 -72 -14C-64 -56 -22 -78 18 -70C52 -62 70 -36 68 0", stroke: "#8a6a1c", strokeWidth: 4.6 }, { ...at, d: RAYS, stroke: "#e8a91e", strokeWidth: 5 }] as ReturnType<Paint>; }
    if (tag === "ellipse" && parse(p.fill) && lum(parse(p.fill)!) > 0.86) return { ...p, fill: PAPER, stroke: SOFT, strokeWidth: 4 };
    if (tag === "circle" && num(p.r) > 40 && parse(p.fill) && !tone(p.fill).fill && lum(parse(p.fill)!) > 0.55) return { ...p, fill: "#e0ecd2", stroke: "#93a1cf", strokeWidth: 2.6 };
    if (tag === "rect" && num(p.width) >= 1000) { if (num(p.y) < 40 || !parse(p.fill)) return null; const t = tone(p.fill); return [{ ...p, fill: PAPER, stroke: "none", opacity: undefined }, { ...p, fill: t.dark === 2 || !t.fill ? "#d9def0" : t.fill, stroke: "none", opacity: 0.3 }]; }
    // the side of a bus is a wall of its own, not the back of the picture
    if (tag === "rect" && num(p.width) >= 700) { const { width: w, height: h, x, y } = p; const t = tone(p.fill); return [{ x, y, width: w, height: h, rx: p.rx, fill: PAPER }, { x: num(x) + 5, y: num(y) + 5, width: w, height: h, rx: p.rx, fill: t.fill ?? "#d9def0", opacity: 0.8 }, { x, y, width: w, height: h, rx: p.rx, fill: "none", stroke: PEN, strokeWidth: num(h) > 60 ? 4 : 2.5 }] as ReturnType<Paint>; }
    if (tag === "circle" && num(p.r) >= 40 && parse(p.fill)) { const l = lum(parse(p.fill)!); if (l < 0.55) return { ...p, fill: PAPER, stroke: PEN, strokeWidth: 5 }; }
    if (tag === "path" && parse(p.fill) === null && p.stroke && num(p.strokeWidth) >= 8) return [{ ...p, stroke: PEN, strokeWidth: num(p.strokeWidth) + 5 }, { ...p, stroke: tone(p.stroke).fill ?? PAPER, strokeWidth: Math.max(3, num(p.strokeWidth) - 2) }];
    return near(tag, p, ctx);
  };
}
export const defs = (uid: string) => (
  <>
    <pattern id={`${uid}hatch`} width={11} height={11} patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 5H11" stroke="#4b5ca6" strokeWidth={2} /></pattern>
    <pattern id={`${uid}slab`} width={620} height={470} patternUnits="userSpaceOnUse"><path d="M60 70h92l-7 30h-92ZM154 70h70M38 104h60M52 108l-6 26h70M400 300h84l-6 26h-84ZM340 330h66M474 330h80M470 334l-6 24h56M250 190l18 24l-8 20l22 26M520 90l26 -22M534 98l26 -22M548 106l24 -20M120 390l26 -22M134 398l26 -22" fill="none" stroke="#a3afd6" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" /></pattern>
    <pattern id={`${uid}cross`} width={9} height={9} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={9} height={9} fill="#a9b4dc" /><path d="M0 4.5H9" stroke="#40519b" strokeWidth={4} /></pattern>
  </>
);

export const place: PlaceHand = {
  page: (plan, L, o) => /star|space|moon|orbit|asteroid/.test(plan.recipe) && (o.outdoor || /void/.test(plan.recipe)) ? <>{deep("vacuum")}</> : (
    <g>
      <Page />
      {o.outdoor && L.dark > 0.55 ? <NightSky /> : null}
      {/* an evening or a dawn: a few warm swashes over where the sun goes down; a grey day the same in blue */}
      {o.outdoor && L.dark <= 0.55 && L.day.sun < 0.55 && L.wx.cloud < 0.6 ? <g>{mark(swash(-40, 1120, 880, 300, 5, 90), L.day.hour < 12 ? "#ffe89a" : "#ffc48c", 52, 0.4)}{mark(swash(60, 1000, 700, 130, 9, 90), L.day.hour < 12 ? "#b8dcf4" : "#f9b3c4", 40, 0.34)}</g> : null}
    </g>
  ),
  part: drawPart,
  piece: (kind, frame) => (kind === "tree" ? <g transform="translate(190 60)">{trunk(410, 44, 0)}<g transform={`rotate(${f1(Math.sin(frame / 40) * 0.8)} 0 -400)`}>{crown({ part: "", x: 0, y: 0, s: 1, v: 0.37 }, 0, -540, 222, 176, GREEN)}</g></g> : undefined),
  paint: worldPaint,
  ride: ridePaint(),
};


/** where there is no ground and no sky. Space: he has turned to the cover, which is dark blue, and draws on it with a white pencil. Deep water: rows of waves, closer and darker the deeper they lie */
const CHALK = "#e9eefc";
const DARK_SIDE = (() => { let d = "", s = "", big = ""; for (let i = 0; i < 64; i++) d += `M${f1(X0 + rand(61, `a${i}`) * 1700)} ${f1(Y0 + i * 40)}q${f1(180 + rand(61, `b${i}`) * 160)} ${f1(-20 + rand(61, `c${i}`) * 30)} ${f1(420 + rand(61, `l${i}`) * 200)} -34`; for (let i = 0; i < 44; i++) s += `M${f1(rand(62, `x${i}`) * W)} ${f1(rand(62, `y${i}`) * H)}h0.1`; for (let i = 0; i < 9; i++) big += star(60 + rand(63, `x${i}`) * 960, 60 + rand(63, `y${i}`) * 1700, 8 + rand(63, `r${i}`) * 12); return { d, s, big }; })();
const DEPTHS = (() => { let soft = "", hard = ""; for (let i = 0; i < 26; i++) { const y = 60 + i * 72, n = 1 + (i % 3); for (let j = 0; j < n; j++) { const x = rand(71, `x${i}${j}`) * 1000 - 40, w = `M${f1(x)} ${y}q24 -20 48 0t48 0t48 0t48 0`; if (i > 13 && j % 2 === 0) hard += w; else soft += w; } } return { soft, hard }; })();
export function deep(kind: string): React.ReactNode | null {
  if (kind === "vacuum") return <g><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="#3a4b98" /><path d={DARK_SIDE.d} {...line(9, "#33438c")} /><path d={DARK_SIDE.s} {...line(7, CHALK)} /><path d={DARK_SIDE.big} {...line(3.4, "#ffe27a")} />
    {/* the earth, small and far away, and a world with a ring */}
    <g transform="translate(850 1610)"><circle r={120} fill="#4a7fcb" stroke={CHALK} strokeWidth={5} /><path d="M-96 -44Q-60 -96 -18 -84Q8 -60 -28 -34Q-40 0 -78 -4ZM10 -14Q60 -40 92 -20Q84 40 40 62Q12 40 10 -14Z" fill="#84cd93" stroke={CHALK} strokeWidth={3.4} strokeLinejoin="round" /><path d="M-70 60q50 26 90 14M-20 -104q50 0 80 30" {...line(5, CHALK)} /></g>
    <g transform="translate(180 330) rotate(-16)"><circle r={46} fill="#e9a35c" stroke={CHALK} strokeWidth={4.4} /><path d="M-44 -6C-108 16 -96 40 -20 26C60 14 116 -18 92 -30Q80 -34 44 -18" {...line(4.4, CHALK)} /><path d="M-30 -20h34M-12 8h38" {...line(3, CHALK)} /></g></g>;
  if (kind === "water") return <g><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="#cfe4f8" /><rect x={X0} y={760} width={X1 - X0} height={Y1 - 760} fill="#a9cdf0" opacity={0.55} /><rect x={X0} y={1400} width={X1 - X0} height={Y1 - 1400} fill="#86aede" opacity={0.5} /><path d={DEPTHS.soft} {...line(3.4, "#7ea6e6")} /><path d={DEPTHS.hard} {...line(4.4, "#4a78c8")} /></g>;
  return null;
}
