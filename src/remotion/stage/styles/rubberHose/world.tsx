import React from "react";
import { rand } from "../../seed";
import { FLOOR, H, W } from "../../catalog";
import type { PlaceHand } from "../common";
import type { Ctx } from "../../../place/parts/kit";
import type { PlaceLight } from "../../../place/light";
import type { PartUse } from "../../../place/types";
import { lum, num, parse, type Paint, type ShapeProps } from "../../restyle";
import { BONE, INK, blend, dark, line, poster } from "./ink";
import { washTile } from "./tile";

/**
 * The painted backdrops of Rubber Hose. In the old cartoons the people were inked on cels and the world behind them was a
 * watercolour: soft colour, paint that pooled, no black line far away. So a place is washes with a darker edge of their
 * own colour, brown pencil on what is near, and only people get the full black line. The sun and the moon have faces.
 */
const f1 = (v: number) => v.toFixed(1);
const R = (u: { v: number }, i: number | string) => rand(Math.floor(u.v * 4294967295), i);
const X0 = -420, X1 = W + 420, Y0 = -420, Y1 = H + 420, PENCIL = "#4b3324";
const round = { strokeLinejoin: "round", strokeLinecap: "round" } as const;
export const defs = (uid: string) => (
  <>
    <pattern id={`${uid}wash`} width={460} height={460} patternUnits="userSpaceOnUse"><image href={washTile()} width={460} height={460} preserveAspectRatio="none" /></pattern>
    <pattern id={`${uid}pool`} width={1240} height={1040} patternUnits="userSpaceOnUse" patternTransform="translate(-260 -140)"><image href={washTile()} width={1240} height={1040} preserveAspectRatio="none" /></pattern>
  </>
);
/** one painted shape: the colour, the paint that dried unevenly in it, and its darker edge */
const wash = (uid: string, d: string, fill: string, o: { edge?: string; w?: number; big?: boolean; k?: number } = {}): React.ReactNode => <g><path d={d} fill={fill} /><path d={d} fill={`url(#${uid}${o.big ? "pool" : "wash"})`} opacity={o.k ?? 1} />{o.w === 0 ? null : <path d={d} fill="none" stroke={o.edge ?? blend(fill, INK, 0.3)} strokeWidth={o.w ?? 3} {...round} />}</g>;

// ───────────── the sky ─────────────
type Sky = { top: string; mid: string; low: string };
const SKY: Record<"day" | "low" | "dawn" | "grey" | "rain" | "night", Sky> = {
  day: { top: "#6fb0ad", mid: "#b7d3ab", low: "#fde4a2" }, low: { top: "#8d6a84", mid: "#e08a58", low: "#ffcf78" }, dawn: { top: "#93b4bf", mid: "#e3cfa8", low: "#fff0b4" },
  grey: { top: "#8fa8a0", mid: "#bdc4a4", low: "#f0dba4" }, rain: { top: "#2f6470", mid: "#5f9a98", low: "#e6d79c" }, night: { top: "#2a3143", mid: "#424a5e", low: "#7c7568" },
};
const lid = (L: PlaceLight) => L.wx.wet > 0.25 || L.wx.grey > 0.38 || L.wx.wind > 0.5;
export const skyOf = (L: PlaceLight): Sky => {
  // a cloud or two does not make a grey day: only rain does (deep blue-green, bright low down), or a lid of cloud
  const wet = L.wx.wet > 0.25 || L.wx.wind > 0.5, base = wet ? SKY.rain : lid(L) ? SKY.grey : SKY.day, dusk = wet ? 0 : Math.max(0, Math.min(1, (0.62 - L.day.sun) / 0.3)) * (L.dark < 0.5 ? 1 : 0.6), n = Math.max(0, Math.min(1, (L.dark - 0.2) / 0.5)), m = (a: Sky, b: Sky, k: number): Sky => ({ top: blend(a.top, b.top, k), mid: blend(a.mid, b.mid, k), low: blend(a.low, b.low, k) });
  return m(m(base, L.day.hour < 12 ? SKY.dawn : SKY.low, dusk), SKY.night, n);
};
const Sky: React.FC<{ L: PlaceLight; uid: string }> = ({ L, uid }) => {
  const s = skyOf(L);
  return (
    <g>
      <defs><linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.12" stopColor={s.top} /><stop offset="0.55" stopColor={s.mid} /><stop offset="0.86" stopColor={s.low} /></linearGradient><radialGradient id={`${uid}warm`} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform="translate(540 1010) scale(760 720)"><stop offset="0" stopColor={L.dark > 0.5 ? "#e9d9a8" : "#fff2bd"} stopOpacity={L.dark > 0.5 ? 0.3 : 0.85} /><stop offset="1" stopColor="#fff2bd" stopOpacity={0} /></radialGradient></defs>
      <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR + 60 - Y0} fill={`url(#${uid}sky)`} />
      <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR + 60 - Y0} fill={`url(#${uid}pool)`} opacity={0.9} />
      <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR + 60 - Y0} fill={`url(#${uid}warm)`} />
      {L.dark > 0.5 ? <g fill={BONE}>{[...Array(26)].map((_, i) => { const x = rand(5, `x${i}`) * 1240 - 80, y = rand(5, `y${i}`) * 860 + 20, r = 3 + rand(5, `r${i}`) * 5; return i % 4 ? <circle key={i} cx={f1(x)} cy={f1(y)} r={f1(r * 0.6)} opacity={0.8} /> : <path key={i} d={`M${f1(x)} ${f1(y - r * 2.4)}Q${f1(x + r * 0.3)} ${f1(y - r * 0.3)} ${f1(x + r * 2.4)} ${f1(y)}Q${f1(x + r * 0.3)} ${f1(y + r * 0.3)} ${f1(x)} ${f1(y + r * 2.4)}Q${f1(x - r * 0.3)} ${f1(y + r * 0.3)} ${f1(x - r * 2.4)} ${f1(y)}Q${f1(x - r * 0.3)} ${f1(y - r * 0.3)} ${f1(x)} ${f1(y - r * 2.4)}Z`} opacity={0.85} />; })}</g> : null}
    </g>
  );
};
/** the face on the sun and the moon: they watch, they blink, they enjoy the show */
const smiley = (frame: number, r: number, ink: string, blush: string, sleepy: boolean): React.ReactNode => {
  const b = frame % 130 < 6 || sleepy, e = (x: number) => (b ? <path d={`M${f1(x - r * 0.13)} ${f1(-r * 0.12)}q${f1(r * 0.13)} ${f1(r * 0.13)} ${f1(r * 0.26)} 0`} {...line(r * 0.06, ink)} /> : <ellipse cx={f1(x)} cy={f1(-r * 0.14)} rx={f1(r * 0.095)} ry={f1(r * 0.19)} fill={ink} />);
  return <g>{e(-r * 0.27)}{e(r * 0.27)}<ellipse cx={f1(-r * 0.5)} cy={f1(r * 0.2)} rx={f1(r * 0.14)} ry={f1(r * 0.09)} fill={blush} opacity={0.55} /><ellipse cx={f1(r * 0.5)} cy={f1(r * 0.2)} rx={f1(r * 0.14)} ry={f1(r * 0.09)} fill={blush} opacity={0.55} /><path d={`M${f1(-r * 0.4)} ${f1(r * 0.26)}Q0 ${f1(r * 0.68)} ${f1(r * 0.4)} ${f1(r * 0.26)}`} {...line(r * 0.055, ink)} /></g>;
};
const sun = (c: Ctx): React.ReactNode => {
  const up = c.L.day.sun; if (up * 4 < 0.3 || lid(c.L)) return null;
  const col = up < 0.55 ? "#e8924a" : "#efc25a", bob = Math.sin((c.frame / 30) * Math.PI * 2) * 3, ray = Math.sin(c.frame / 30 * Math.PI) * 5;
  return <g transform={`translate(0 ${f1((1 - up) * 520 + bob)})`}><g transform={`rotate(${f1(ray)})`}>{[...Array(12)].map((_, i) => <path key={i} transform={`rotate(${i * 30})`} d="M-15 -112L0 -154L15 -112Z" fill={blend(col, "#d9782f", 0.35)} stroke="#7a4a24" strokeWidth={3} {...round} />)}</g>{wash(c.uid, "M-96 0A96 96 0 1 1 96 0A96 96 0 1 1 -96 0Z", col, { edge: "#7a4a24", w: 4.5, k: 0.6 })}{smiley(c.frame, 96, "#4a2a18", "#c4432f", false)}</g>;
};
const moon = (c: Ctx): React.ReactNode => (c.L.dark < 0.45 ? null : <g transform={`translate(0 ${f1(Math.sin((c.frame / 60) * Math.PI * 2) * 4)})`}><circle r={146} fill="#f6e3b0" opacity={0.13} />{wash(c.uid, "M-104 0A104 104 0 1 1 104 0A104 104 0 1 1 -104 0Z", "#efe0b6", { edge: "#4a3b34", w: 4.5, k: 0.7 })}{smiley(c.frame, 104, "#3a2a20", "#c98a62", false)}</g>);
export const nightfall = (frame: number, uid: string): React.ReactNode => <g><defs>{defs(uid)}</defs><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="#1c2740" opacity={0.5} /><g transform="translate(850 610) scale(0.8)">{moon({ frame, uid, L: { dark: 1 } } as unknown as Ctx)}</g></g>;
const PUFF = "M-160 8C-214 6 -214 -62 -160 -64C-160 -118 -92 -134 -60 -100C-34 -160 60 -154 74 -96C116 -122 170 -84 152 -40C206 -34 206 8 156 8Z";
const cloud = (u: PartUse, c: Ctx, heavy: boolean) => {
  // by day the sun has the right half of the sky to itself: the clouds go by on its left, and behind it lower down
  const fair = !lid(c.L) && c.L.dark < 0.5 && u.y < 470, span0 = fair ? 900 : W + 700, from = fair ? 460 : 350, x = ((((u.x + from + c.frame * 0.16 * (0.6 + u.v)) % span0) + span0) % span0) - from - u.x, k = (fair ? 0.7 : 0.95) + u.v * (fair ? 0.3 : 0.55), s = skyOf(c.L), col = heavy && lid(c.L) ? blend("#4f7f84", s.mid, 0.35) : blend("#f8ecd0", s.mid, c.L.dark > 0.5 ? 0.62 : 0.14);
  return <g transform={`translate(${f1(x / Math.max(0.2, u.s))} 0) scale(${f1(k * (u.v > 0.5 ? -1 : 1))} ${f1(k)})`}>{wash(c.uid, PUFF, col, { edge: blend(col, INK, 0.22), w: 2.6 })}<path d="M-150 -10Q-40 14 142 -14" {...line(10, blend(col, INK, 0.12))} opacity={0.55} /></g>;
};
const birds = (u: PartUse, c: Ctx) => { const x = ((u.x + c.frame * 1.3) % (W + 500)) - 250 - u.x; return <path transform={`translate(${f1(x)} 0)`} d={[...Array(4)].map((_, i) => { const bx = (i % 2 ? -1 : 1) * i * 46, by = i * 26, w = 22 - i * 2, f = 9 * Math.sin((c.frame / 15) * Math.PI * 2 + i); return `M${bx - w} ${f1(by - f)}Q${bx - w * 0.4} ${f1(by - 9)} ${bx} ${by}Q${bx + w * 0.4} ${f1(by - 9)} ${bx + w} ${f1(by - f)}`; }).join("")} {...line(4, PENCIL)} opacity={0.75} />; };

// ───────────── far away ─────────────
/** a row of hills or crowns, painted in one go: it fades into the sky it stands before */
function ridge(u: PartUse, c: Ctx, base: number, high: number, step: number, col: string, round0: boolean, far: number): React.ReactNode {
  const w = (u.w ?? W) + 420, n = Math.max(3, Math.round(w / step)), s = skyOf(c.L); let x = -w / 2, y = -base, d = `M${f1(x)} 12L${f1(x)} ${f1(y)}`;
  for (let i = 0; i < n; i++) { const x1 = x + w / n, y1 = -base - (R(u, `r${i}`) - 0.35) * high, top = Math.min(y, y1) - (round0 ? step * 0.46 : high * 0.3); d += round0 ? `C${f1(x - step * 0.06)} ${f1(top)} ${f1(x1 + step * 0.06)} ${f1(top)} ${f1(x1)} ${f1(y1)}` : `C${f1(x + step * 0.32)} ${f1(top)} ${f1(x1 - step * 0.32)} ${f1(top)} ${f1(x1)} ${f1(y1)}`; x = x1; y = y1; }
  const f = blend(col, s.low, far); return wash(c.uid, `${d}L${f1(x)} 12Z`, f, { edge: blend(f, INK, 0.2), w: 2.6, big: !round0 });
}
const LEAF = "#7d9152", LEAF2 = "#5f7d58", EARTH = "#c79a62", GRASS = "#a3a45c";

// ───────────── the ground ─────────────
const ARC = 26;
/** the field bulges a little towards the middle, as if the world were a ball to dance on */
const field = (h: number) => `M${X0 - 260} ${ARC}Q${W * 0.05} ${-ARC * 0.6} ${X1 + 260} ${ARC}V${h + 460}H${X0 - 260}Z`;
const spots = (u: PartUse, n: number, k: string, from = 50, deep = 620): [number, number, number][] => [...Array(n)].map((_, i) => { const y = from + Math.pow(R(u, `${k}y${i}`), 0.85) * deep; return [(((i + 0.5 + (R(u, `${k}x${i}`) - 0.5) * 0.9) / n) * 7.3 % 1 - 0.5) * 1140, y, 0.55 + y / 480]; });
/** the small arcs that say grass in every old cartoon */
const arcs = (u: PartUse, n: number, col: string) => <path d={spots(u, n, "a").map(([x, y, s]) => `M${f1(x - 24 * s)} ${f1(y)}q${f1(24 * s)} ${f1(-17 * s)} ${f1(48 * s)} 0`).join("")} {...line(4, col)} opacity={0.62} />;
const tufts = (u: PartUse, n: number, col: string) => <path d={spots(u, n, "t").map(([x, y, s]) => `M${f1(x - 15 * s)} ${f1(y)}q${f1(-1 * s)} ${f1(-17 * s)} ${f1(-9 * s)} ${f1(-24 * s)}q${f1(12 * s)} ${f1(5 * s)} ${f1(14 * s)} ${f1(17 * s)}q${f1(1 * s)} ${f1(-22 * s)} ${f1(5 * s)} ${f1(-35 * s)}q${f1(9 * s)} ${f1(14 * s)} ${f1(7 * s)} ${f1(33 * s)}q${f1(5 * s)} ${f1(-13 * s)} ${f1(17 * s)} ${f1(-18 * s)}q${f1(-8 * s)} ${f1(13 * s)} ${f1(-8 * s)} ${f1(27 * s)}Z`).join("")} fill={col} stroke={blend(col, INK, 0.4)} strokeWidth={2.6} {...round} />;
const stones = (u: PartUse, n: number, uid: string) => <g>{spots(u, n, "s", 90).map(([x, y, s], i) => <g key={i} transform={`translate(${f1(x)} ${f1(y)}) scale(${f1(s)})`}>{wash(uid, "M-24 6C-30 -14 -8 -24 8 -19C26 -16 30 0 22 6Z", "#b9a88a", { w: 3 })}</g>)}</g>;
/** boards or tiles running to a point far away: a floor to stand on */
function boards(col: string, uid: string, o: { rows: number[]; gap: number; tile?: boolean; k?: number }): React.ReactNode {
  const edge = blend(col, INK, 0.3); let d = ""; for (let i = -9; i <= 9; i++) d += `M${f1(i * o.gap)} 0L${f1(i * o.gap * 2.35)} 900`;
  if (o.tile) for (const y of o.rows) d += `M${X0 - 260} ${y}H${X1 + 260}`; else o.rows.forEach((y, r) => { for (let i = -8; i < 9; i += 2) { const k = i + (r % 2), s = 1 + (y / 900) * 1.35; d += `M${f1(k * o.gap * s)} ${y}H${f1((k + 1) * o.gap * s)}`; } });
  return <g>{wash(uid, `M${X0 - 260} 0H${X1 + 260}V1300H${X0 - 260}Z`, col, { big: true, w: 0 })}<path d={d} {...line(3.4, edge)} opacity={o.k ?? 0.55} /></g>;
}
const puddles = (u: PartUse, c: Ctx) => (c.L.wx.wet < 0.3 ? null : <g>{[0, 1, 2].map((i) => { const x = (R(u, `qx${i}`) - 0.5) * 900, y = 150 + i * 170, s = 0.8 + i * 0.35; return <g key={i} transform={`translate(${f1(x)} ${y}) scale(${s})`}>{wash(c.uid, "M-96 0C-90 -24 -20 -28 14 -22C64 -26 112 -8 90 9C64 28 -78 26 -96 0Z", "#8fa9a0", { w: 3 })}<path d="M-40 -6q18 -9 44 0M14 8q14 -7 32 0" {...line(3, BONE)} opacity={0.7} /></g>; })}</g>);
const waves = (u: PartUse, c: Ctx, h: number, col: string) => { const t = Math.floor(c.frame / 5) * 5; return <path d={[...Array(22)].map((_, i) => { const y = 26 + Math.pow((i + 1) / 23, 1.4) * (h - 50), s = 0.55 + y / 420, x = ((R(u, `w${i}`) * 1400 + t * 0.8 * s) % 1400) - 700; return `M${f1(x)} ${f1(y)}q${f1(15 * s)} ${f1(-16 * s)} ${f1(30 * s)} 0t${f1(30 * s)} 0t${f1(30 * s)} 0`; }).join("")} {...line(4, col)} opacity={0.7} />; };
function ground(id: string, u: PartUse, c: Ctx): React.ReactNode {
  const h = num(u.o?.h, 760), uid = c.uid, s = skyOf(c.L), n = Math.max(0, Math.min(1, (c.L.dark - 0.2) / 0.5)), tint = (col: string) => blend(col, s.top, n * 0.42), land = (col: string) => wash(uid, field(h), tint(col), { big: true, w: 4, edge: blend(tint(col), INK, 0.42) });
  const plain = (col: string) => tint(col);
  const body = ((): React.ReactNode => {
    switch (id) {
      case "ground_grass": return <>{land(GRASS)}{arcs(u, 15, blend(GRASS, INK, 0.5))}{tufts(u, 7, plain(LEAF))}</>;
      case "ground_paddy": case "ground_mustard": { const y = id === "ground_mustard" || c.mods.season === "hemonto", col = y ? "#d9b04a" : "#93a555"; return <>{land(col)}{[0, 1, 2, 3, 4].map((r) => { const yy0 = 46 + r * r * 20 + r * 34, k = 0.55 + yy0 / 440, m = Math.round(15 / k); let d = ""; for (let i = 0; i <= m; i++) { if (R(u, `g${r}${i}`) < 0.3) continue; const x = -640 + ((i + (R(u, `j${r}${i}`) - 0.5) * 0.9) / m) * 1280, yy = yy0 + (R(u, `q${r}${i}`) - 0.5) * 34 * k; d += `M${f1(x - 13 * k)} ${f1(yy)}q${f1(-1 * k)} ${f1(-20 * k)} ${f1(-9 * k)} ${f1(-31 * k)}q${f1(12 * k)} ${f1(8 * k)} ${f1(14 * k)} ${f1(20 * k)}q0 ${f1(-20 * k)} ${f1(5 * k)} ${f1(-36 * k)}q${f1(8 * k)} ${f1(16 * k)} ${f1(6 * k)} ${f1(34 * k)}q${f1(4 * k)} ${f1(-10 * k)} ${f1(14 * k)} ${f1(-18 * k)}q${f1(-5 * k)} ${f1(14 * k)} ${f1(-5 * k)} ${f1(31 * k)}Z`; } const f = blend(plain(y ? "#e6c462" : LEAF), INK, 0.02 + r * 0.03); return <path key={r} d={d} fill={f} stroke={blend(f, INK, 0.4)} strokeWidth={2.4} {...round} />; })}</>; }
      case "ground_mud_path": case "ground_road": { const road = id === "ground_road", col = plain(road ? "#8f8371" : EARTH); return <>{land(road ? "#b3a27a" : GRASS)}{wash(uid, "M-84 -4C-140 220 -330 480 -640 900H640C380 480 170 220 92 -4Z", col, { w: 4, edge: blend(col, INK, 0.4) })}{road ? <path d="M2 34l1 34M4 110l3 52M9 210l5 74M18 340l8 100M32 500l12 130" {...line(11, plain("#ecd9a8"))} strokeLinecap="butt" /> : null}{arcs({ ...u, v: (u.v * 5.1) % 1 }, 8, blend(col, INK, 0.45))}{road ? null : tufts(u, 6, plain(LEAF))}</>; }
      case "ground_sand": return <>{land("#e0c48c")}{arcs(u, 12, "#8d6c42")}{stones(u, 4, uid)}{num(u.o?.surf) ? waves(u, c, 100, "#f6ecd0") : null}</>;
      case "ground_water": case "flood_water": { const sh = Math.max(0.05, Math.min(1, num(u.o?.shore, 1))), col = plain("#6f9c96"); return <>{wash(uid, `M${X0 - 260} 0H${X1 + 260}V${h + 460}H${X0 - 260}Z`, col, { big: true, w: 0 })}{waves(u, c, h * sh, blend(col, BONE, 0.55))}{sh < 1 ? <g transform={`translate(0 ${f1(h * sh)})`}>{wash(uid, field(h), plain(EARTH), { big: true, w: 4 })}{arcs(u, 7, "#6d4d30")}</g> : null}</>; }
      case "ground_brick": return boards(plain("#b9704c"), uid, { rows: [28, 62, 104, 156, 220, 298, 392, 504, 640], gap: 74, k: 0.5 });
      case "ground_footpath": case "ground_roof": case "void_grid": return boards(plain("#bfae90"), uid, { rows: [40, 100, 184, 300, 456, 660], gap: 128, tile: true });
      // a room has a floor, never open ground with stones on it
      case "floor_mosaic": return boards(plain("#c9b08a"), uid, { rows: [60, 160, 310, 520], gap: 190, tile: true, k: 0.45 });
      case "floor_clay": return <>{wash(uid, `M${X0 - 260} 0H${X1 + 260}V1300H${X0 - 260}Z`, plain("#b98a5c"), { big: true, w: 0 })}{arcs(u, 7, "#7d5633")}</>;
      case "floor_tile": return boards(plain("#cdbb98"), uid, { rows: [40, 100, 184, 300, 456, 660], gap: 128, tile: true, k: 0.5 });
      case "floor_wood": return boards(plain("#a8713f"), uid, { rows: [70, 190, 340, 540], gap: 104 });
      case "floor_deck": return boards(plain("#9a6a40"), uid, { rows: [36, 84, 148, 232, 340, 480, 660], gap: 900, tile: true });
      case "floor_red_cement": return <>{wash(uid, `M${X0 - 260} 0H${X1 + 260}V1300H${X0 - 260}Z`, plain("#a8503a"), { big: true, w: 0 })}{arcs(u, 6, "#6f2e20")}</>;
      case "floor_carpet": return <g>{boards(plain("#a8713f"), uid, { rows: [70, 190, 340, 540], gap: 104 })}{wash(uid, "M-400 130H400L560 480H-560Z", "#a8473a", { w: 5 })}<path d="M-356 160H356L488 448H-488Z" {...line(6, "#e3b45c")} /></g>;
      default: return <>{land(EARTH)}{arcs(u, 13, blend(EARTH, INK, 0.5))}{stones(u, 4, uid)}</>;
    }
  })();
  const inside = id.startsWith("floor");
  return <g>{body}{puddles(u, c)}{inside ? <path d={`M${X0 - 260} 0H${X1 + 260}`} {...line(5, PENCIL)} opacity={0.75} /> : null}</g>;
}

// ───────────── what grows ─────────────
/** a crown like a heap of dumplings */
function crown(u: PartUse, uid: string, cx: number, cy: number, rx: number, ry: number, col: string, fruit?: string): React.ReactNode {
  const n = 8, at = (i: number) => { const a = (i / n) * Math.PI * 2 - 1.2, k = 0.86 + R(u, `c${i % n}`) * 0.2; return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; }; let d = "";
  for (let i = 0; i < n; i++) { const [x, y] = at(i), [x1, y1] = at(i + 1), mx = (x + x1) / 2, my = (y + y1) / 2, l = Math.hypot(x1 - x, y1 - y), ox = (mx - cx) / Math.hypot(mx - cx, my - cy), oy = (my - cy) / Math.hypot(mx - cx, my - cy); if (!i) d = `M${f1(x)} ${f1(y)}`; d += `C${f1(x + ox * l * 0.72 - (x1 - x) * 0.16)} ${f1(y + oy * l * 0.72 - (y1 - y) * 0.16)} ${f1(x1 + ox * l * 0.72 + (x1 - x) * 0.16)} ${f1(y1 + oy * l * 0.72 + (y1 - y) * 0.16)} ${f1(x1)} ${f1(y1)}`; }
  const inner = [...Array(4)].map((_, i) => { const x = cx + (R(u, `ux${i}`) - 0.55) * rx * 1.1, y = cy + (R(u, `uy${i}`) - 0.6) * ry; return `M${f1(x - 30)} ${f1(y)}q22 -30 52 -4`; }).join("");
  return <g>{wash(uid, `${d}Z`, col, { edge: blend(col, INK, 0.5), w: 4 })}<path d={inner} {...line(4, blend(col, BONE, 0.45))} />{fruit ? [...Array(7)].map((_, i) => <circle key={i} cx={f1(cx + (R(u, `fx${i}`) - 0.5) * rx * 1.5)} cy={f1(cy + (R(u, `fy${i}`) - 0.5) * ry * 1.3)} r={11} fill={fruit} stroke={blend(fruit, INK, 0.5)} strokeWidth={3} />) : null}</g>;
}
/** a trunk that leans and sways out again, like somebody waiting for the bus */
const trunk = (uid: string, h: number, w: number, lean = 0, col = "#8f6240") => wash(uid, `M${f1(-w * 1.35)} 4C${f1(-w * 0.5)} ${f1(-h * 0.2)} ${f1(-w * 1.5 - lean * 0.4)} ${f1(-h * 0.55)} ${f1(lean - w * 0.62)} ${f1(-h)}L${f1(lean + w * 0.62)} ${f1(-h)}C${f1(w * 0.2 - lean * 0.4)} ${f1(-h * 0.55)} ${f1(w * 0.9)} ${f1(-h * 0.2)} ${f1(w * 1.5)} 4Z`, col, { edge: PENCIL, w: 4 });
const palm = (u: PartUse, uid: string, h: number, fruit: string | null, thin = 1) => { const lean = (R(u, "l") - 0.5) * 100; return <g>{trunk(uid, h, 15 * thin, lean, "#a17a4e")}{[-2.95, -2.4, -1.85, -1.3, -0.75, -0.2, 3.25].map((a, i) => { const l = 142, ex = lean + Math.cos(a) * l, ey = -h + Math.sin(a) * l * 0.72 + l * 0.42, qx = lean + Math.cos(a) * l * 0.62, qy = -h + Math.sin(a) * l * 0.95 - 20, col = i % 2 ? LEAF2 : LEAF; return <path key={i} d={`M${f1(lean)} ${f1(-h)}Q${f1(qx)} ${f1(qy - 16)} ${f1(ex)} ${f1(ey)}Q${f1(qx)} ${f1(qy + 38)} ${f1(lean)} ${f1(-h)}Z`} fill={col} stroke={blend(col, INK, 0.5)} strokeWidth={3.4} {...round} />; })}{fruit ? [-14, 4, 20].map((x, i) => <circle key={x} cx={f1(lean + x)} cy={f1(-h + 16 + (i % 2) * 9)} r={13} fill={fruit} stroke={PENCIL} strokeWidth={3} />) : null}</g>; };
const blades = (u: PartUse, c: Ctx, n: number, gap: number, h: number, head: "plume" | "cob" | null) => { const a = Math.sin((c.frame / 30) * Math.PI) * 5, col = LEAF; return <g>{[...Array(n)].map((_, i) => { const x = (i - (n - 1) / 2) * gap, hh = h * (0.7 + R(u, `h${i}`) * 0.45), tx = x * 1.5 + a + (R(u, `t${i}`) - 0.5) * 16; return <g key={i}><path d={`M${f1(x - 5)} 2Q${f1(x - 3)} ${f1(-hh * 0.6)} ${f1(tx)} ${f1(-hh)}Q${f1(x + 7)} ${f1(-hh * 0.6)} ${f1(x + 5)} 2Z`} fill={col} stroke={blend(col, INK, 0.45)} strokeWidth={2.4} {...round} />{head && i % 2 === 0 ? head === "plume" ? <path d={`M${f1(tx)} ${f1(-hh + 12)}C${f1(tx - 18)} ${f1(-hh - 14)} ${f1(tx - 6)} ${f1(-hh - 52)} ${f1(tx + 8)} ${f1(-hh - 60)}C${f1(tx + 20)} ${f1(-hh - 28)} ${f1(tx + 15)} ${f1(-hh - 4)} ${f1(tx)} ${f1(-hh + 12)}Z`} fill="#f5ead0" stroke={PENCIL} strokeWidth={2.6} {...round} /> : <ellipse cx={f1(tx)} cy={f1(-hh)} rx={8} ry={20} fill="#94623c" stroke={PENCIL} strokeWidth={3} /> : null}</g>; })}</g>; };
function grown(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  const l = (R(u, "l") - 0.5) * 60, h = 180 + R(u, "h") * 90, q = c.uid;
  switch (id) {
    case "tree_generic": return <g>{trunk(q, h, 22, l)}{crown(u, q, l, -h - 78, 136, 112, LEAF)}</g>;
    case "mango": return <g>{trunk(q, h, 26, l)}{crown(u, q, l, -h - 84, 172, 122, LEAF2, "#e3ad3b")}</g>;
    case "jackfruit": return <g>{trunk(q, h, 26, l)}{crown(u, q, l, -h - 90, 142, 128, LEAF2, "#b9b04a")}</g>;
    case "kadam": return <g>{trunk(q, h + 60, 20, l)}{crown(u, q, l, -h - 144, 128, 126, LEAF, "#d9782f")}</g>;
    case "krishnachura": return <g>{trunk(q, h, 22, l)}{crown(u, q, l, -h - 70, 190, 96, "#c25a3e")}</g>;
    case "shimul": return <g>{trunk(q, h + 80, 22, l)}{crown(u, q, l, -h - 154, 134, 110, "#c96a4e")}</g>;
    case "banyan": return <g>{trunk(q, 270, 62, 0)}<path d="M-190 -330C-196 -220 -186 -90 -194 0M-120 -300C-114 -190 -126 -80 -118 0M132 -310C138 -200 124 -90 134 0M206 -330C200 -220 212 -110 204 0" {...line(13, PENCIL)} /><path d="M-190 -330C-196 -220 -186 -90 -194 0M-120 -300C-114 -190 -126 -80 -118 0M132 -310C138 -200 124 -90 134 0M206 -330C200 -220 212 -110 204 0" {...line(7, "#94623c")} />{crown(u, q, 0, -396, 312, 168, LEAF2)}</g>;
    case "jhau": return <g>{trunk(q, 220, 13, l * 0.5)}{[0, 1, 2].map((i) => <g key={i}>{wash(q, `M${f1(l * 0.6)} ${-330 - i * 90}C${f1(l * 0.6 + 60 - i * 12)} ${-240 - i * 90} ${110 - i * 24} ${-190 - i * 90} ${118 - i * 26} ${-150 - i * 88}Q0 ${-128 - i * 88} ${-118 + i * 26} ${-150 - i * 88}C${-110 + i * 24} ${-190 - i * 90} ${f1(l * 0.6 - 60 + i * 12)} ${-240 - i * 90} ${f1(l * 0.6)} ${-330 - i * 90}Z`, LEAF2, { edge: blend(LEAF2, INK, 0.5), w: 4 })}</g>)}</g>;
    case "palm_coconut": return palm(u, q, 400 + R(u, "ph") * 110, "#a5a848");
    case "palm_betel": return palm(u, q, 440 + R(u, "ph") * 90, null, 0.6);
    case "palm_date": return palm(u, q, 260 + R(u, "ph") * 80, "#d9782f", 1.2);
    case "banana": return <g>{trunk(q, 170, 18, l * 0.5, "#a5a868")}{[-2.75, -2.2, -1.6, -1.0, -0.4].map((a, i) => { const ex = Math.cos(a) * 160, ey = -170 + Math.sin(a) * 140 + 46, nx = Math.cos(a) * 70, ny = -170 + Math.sin(a) * 150, col = i % 2 ? LEAF : LEAF2; return <g key={i}>{wash(q, `M${f1(l * 0.5)} -168Q${f1(nx - 36)} ${f1(ny - 28)} ${f1(ex)} ${f1(ey)}Q${f1(nx + 32)} ${f1(ny + 40)} ${f1(l * 0.5)} -168Z`, col, { edge: blend(col, INK, 0.5), w: 3.6 })}</g>; })}</g>;
    case "bamboo": return <g>{[...Array(6)].map((_, i) => { const x = (i - 2.5) * 22, hh = 380 + R(u, `h${i}`) * 170, tx = x * 2.6 + (R(u, `t${i}`) - 0.5) * 60, d = `M${f1(x)} 0Q${f1(x)} ${f1(-hh * 0.6)} ${f1(tx)} ${f1(-hh)}`; return <g key={i}><path d={d} {...line(17, blend("#a9ac62", INK, 0.5))} /><path d={d} {...line(11, "#b3b066")} />{[...Array(6)].map((_, k) => { const t = 0.46 + k * 0.1, px = (1 - t * t) * x + t * t * tx, py = -(2 * t * (1 - t) * hh * 0.6 + t * t * hh), s = k % 2 ? 1 : -1; return <path key={k} d={`M${f1(px)} ${f1(py)}q${s * 24} -8 ${s * 46} 18q${-s * 30} 6 ${-s * 46} -18Z`} fill={k % 3 ? LEAF : LEAF2} stroke={blend(LEAF2, INK, 0.45)} strokeWidth={2.4} {...round} />; })}</g>; })}</g>;
    // a pot on a stick, with patches and straw: a doll nobody takes for a child who is watching
    // a figure with a hat and no face, half behind a tree, reads as one more person of the story
    case "scarecrow": return null;
    case "bush": return crown(u, q, 0, -46, 84, 48, LEAF);
    case "grass_tufts": return blades(u, c, 9, 11, 56, null);
    case "reeds": return blades(u, c, 8, 15, 170, "cob");
    case "kash": return blades(u, c, 8, 17, 170, "plume");
  }
  return undefined;
}

/** the parts of a place this style paints from scratch; every other part is repainted shape by shape by `worldPaint` */
export function drawPart(id: string, u: PartUse, c: Ctx): React.ReactNode | undefined {
  if (id.startsWith("ground_") || id.startsWith("floor_") || id === "void_grid" || id === "flood_water") return ground(id, u, c);
  switch (id) {
    case "sky_dome": case "stars": return null;
    case "fog_bank": case "puddles": return null; // (the ground has its own when it is wet)
    case "sun": return <g transform={`translate(${f1(Math.max(0, 850 / Math.max(0.2, u.s) - u.x))} 0)`}>{sun(c)}</g>;
    case "moon": return moon(c);
    case "cloud_cumulus": case "cloud_wisp": return cloud(u, c, false);
    case "cloud_monsoon": case "cloud_anvil": return cloud(u, c, true);
    case "birds": return birds(u, c);
    case "treeline_village": return ridge(u, c, 74, 60, 104, LEAF2, true, 0.34);
    case "jungle_canopy": return ridge(u, c, 120, 90, 120, LEAF2, true, 0.2);
    case "hills_low": case "hills_tea": return <g>{ridge(u, c, 130, 190, 380, "#8f8f78", false, 0.52)}{ridge({ ...u, v: (u.v * 3.7) % 1 }, c, 56, 80, 280, LEAF, false, 0.34)}</g>;
    case "field_horizon": return ridge(u, c, 30, 30, 110, LEAF, true, 0.36);
    case "river_far_bank": return ridge(u, c, 36, 34, 92, LEAF2, true, 0.4);
  }
  return grown(id, u, c);
}

// ───────────── everything else, shape by shape ─────────────
const sizeOf = (tag: string, p: ShapeProps): number => (tag === "circle" ? num(p.r) * 2 : tag === "ellipse" ? Math.max(num(p.rx), num(p.ry)) * 2 : tag === "rect" ? Math.max(num(p.width), num(p.height)) : 90);
export function worldPaint(depth: "far" | "mid" | "near"): Paint {
  const air = depth === "far" ? 0.3 : depth === "mid" ? 0.14 : 0, w = depth === "far" ? 2.4 : depth === "mid" ? 3.2 : 4.2;
  return (tag, p, { uid }) => {
    if (tag === "text") { const f = parse(p.fill); return { ...p, fill: f && lum(f) > 0.6 ? BONE : poster(p.fill), stroke: "none" }; }
    if (tag === "image") return p;
    if (tag === "stop") return parse(p.stopColor) && num(p.stopOpacity, 1) > 0.9 ? { ...p, stopColor: blend(poster(p.stopColor as string), "#dccba2", 0.25) } : p;
    const rgb = parse(p.fill), hasLine = !!p.stroke && p.stroke !== "none";
    if (!rgb) return hasLine ? { ...p, stroke: parse(p.stroke) ? blend(poster(p.stroke), "#d8c8a0", air) : p.stroke, strokeWidth: num(p.strokeWidth, 3), ...round } : p;
    const f = blend(poster(p.fill), "#dccba2", air + (depth === "near" ? 0.05 : 0)), big = sizeOf(tag, p), wall = tag === "rect" && num(p.width) >= 700;
    // light and shade laid over something else stay what they are: a wash without an edge
    if (num(p.opacity, 1) < 0.55 && !hasLine) return { ...p, fill: f };
    const edge = depth === "near" ? (dark(f) ? INK : PENCIL) : blend(f, INK, depth === "mid" ? 0.45 : 0.3), solo = { ...p, fill: f, stroke: wall ? "none" : edge, strokeWidth: wall ? 0 : Math.max(1.6, Math.min(w, big * 0.09)), ...round };
    if (big < 64) return solo;
    return [solo, { ...p, fill: `url(#${uid}${wall ? "pool" : "wash"})`, stroke: "none" }];
  };
}
/** the world on a ride: the bands of land are washes without an edge, wheels keep their spokes, the sun is this style's */
function ridePaint(): Paint {
  const near = worldPaint("near"), far = worldPaint("mid");
  return (tag, p, ctx) => {
    if (tag === "circle" && num(p.r) === 84) return [{ ...p, fill: "#efc25a", stroke: "#7a4a24", strokeWidth: 4.5 }, { ...p, r: 112, fill: "none", stroke: "#dd9a45", strokeWidth: 26, strokeDasharray: "14 44.6" }, ...[-23, 23].map((x) => ({ ...p, cx: num(p.cx) + x, cy: num(p.cy) - 12, r: 10, fill: "#4a2a18", stroke: "none" })), ...[-44, 44].map((x) => ({ ...p, cx: num(p.cx) + x, cy: num(p.cy) + 16, r: 11, fill: "#c4432f", stroke: "none", opacity: 0.45 })), { ...p, cy: num(p.cy) + 6, r: 38, fill: "none", stroke: "#4a2a18", strokeWidth: 5, strokeLinecap: "round", strokeDasharray: "80 400", transform: `rotate(30 ${num(p.cx)} ${num(p.cy) + 6})` }];
    // the clouds go by without a line, as they do in every other sky
    if (tag === "ellipse" && parse(p.fill) && lum(parse(p.fill)!) > 0.86) return [{ ...p, fill: "#f3e5c4", stroke: "none" }, { ...p, fill: `url(#${ctx.uid}wash)`, stroke: "none" }];
    if (tag === "rect" && num(p.width) >= 1000) { if (num(p.y) < 40 || !parse(p.fill)) return null; const f = blend(poster(p.fill), "#dccba2", 0.18); return [{ ...p, fill: f, stroke: "none" }, { ...p, fill: `url(#${ctx.uid}pool)`, stroke: "none" }]; }
    if (tag === "circle" && num(p.r) >= 40 && parse(p.fill) && lum(parse(p.fill)!) > 0.55) return far(tag, p, ctx);
    return near(tag, p, ctx);
  };
}

export const place: PlaceHand = {
  page: (plan, L, o) => (o.outdoor ? <Sky L={L} uid={o.uid} /> : <g><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="#d9c08c" /><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={`url(#${o.uid}pool)`} /></g>),
  part: drawPart,
  piece: (kind, frame) => (kind === "tree" ? <TreePiece frame={frame} /> : undefined),
  paint: worldPaint,
  ride: ridePaint(),
};
const TREE: PartUse = { part: "", x: 0, y: 0, s: 1, v: 0.37 };
const TreePiece: React.FC<{ frame: number }> = ({ frame }) => <g transform="translate(190 60)"><defs>{defs("rhtree")}</defs>{trunk("rhtree", 420, 44, 0)}<g transform={`rotate(${f1(Math.sin((frame / 30) * Math.PI) * 0.9)} 0 -400)`}>{crown(TREE, "rhtree", 0, -540, 222, 176, LEAF)}</g></g>;
