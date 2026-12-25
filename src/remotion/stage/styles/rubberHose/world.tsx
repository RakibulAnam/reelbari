import React from "react";
import { rand } from "../../seed";
import { FLOOR, H, W } from "../../catalog";
import type { PlaceHand, RoadItem } from "../common";
import type { Ctx } from "../../../place/parts/kit";
import type { PlaceLight } from "../../../place/light";
import type { PartUse } from "../../../place/types";
import { lum, num, parse, type Paint, type ShapeProps } from "../../restyle";
import { BONE, INK, blend, dark, line, living, poster } from "./ink";
import { drop, fan, kick, pulse, show, swing, take } from "./show";
import { washTile } from "./tile";
import { Fence, House, Lamp, Pole, Sign, Skyline, lookOf } from "./town";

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
/** what the sky does when the story turns: it burns low over a chase, goes green and heavy over water, cold at a haunted hour, pale over a grave */
const TURNED: Partial<Record<string, Sky>> = { danger: { top: "#4a3a48", mid: "#b2503a", low: "#f0a64e" }, water: { top: "#26434c", mid: "#4f7a78", low: "#c9b983" }, fear: { top: "#171b2b", mid: "#2c3650", low: "#5d6a68" }, grief: { top: "#77808a", mid: "#a9a99c", low: "#ddd0ae" }, real: { top: "#5d6a6e", mid: "#8a9490", low: "#c4bca0" } };
const lid = (L: PlaceLight) => L.wx.wet > 0.25 || L.wx.grey > 0.38 || L.wx.wind > 0.5;
export const skyOf = (L: PlaceLight): Sky => {
  // a cloud or two does not make a grey day: only rain does (deep blue-green, bright low down), or a lid of cloud
  const wet = L.wx.wet > 0.25 || L.wx.wind > 0.5, base = wet ? SKY.rain : lid(L) ? SKY.grey : SKY.day, dusk = wet ? 0 : Math.max(0, Math.min(1, (0.62 - L.day.sun) / 0.3)) * (L.dark < 0.5 ? 1 : 0.6), n = Math.max(0, Math.min(1, (L.dark - 0.2) / 0.5)), m = (a: Sky, b: Sky, k: number): Sky => ({ top: blend(a.top, b.top, k), mid: blend(a.mid, b.mid, k), low: blend(a.low, b.low, k) });
  const s = show(), plain = m(m(base, L.day.hour < 12 ? SKY.dawn : SKY.low, dusk), SKY.night, n), late = s.is === "chase" && s.mood === "worry", to = TURNED[s.is === "flood" ? (s.mood === "real" ? "real" : "water") : late ? "danger" : s.mood]; if (!to) return plain;
  return m(m(plain, to, s.mood === "danger" ? 0.82 : late ? 0.5 : 0.7), SKY.night, n * 0.55);
};
const Sky: React.FC<{ L: PlaceLight; uid: string }> = ({ L, uid }) => {
  const s = skyOf(L);
  return (
    <g>
      <defs><linearGradient id={`${uid}sky`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.12" stopColor={s.top} /><stop offset="0.55" stopColor={s.mid} /><stop offset="0.86" stopColor={s.low} /></linearGradient><radialGradient id={`${uid}warm`} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform="translate(540 1010) scale(760 720)"><stop offset="0" stopColor={L.dark > 0.5 ? "#e9d9a8" : "#fff2bd"} stopOpacity={L.dark > 0.5 ? 0.3 : /^(?:danger|grief|real|fear)$/.test(show().mood) ? 0.35 : 0.85} /><stop offset="1" stopColor="#fff2bd" stopOpacity={0} /></radialGradient></defs>
      <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR + 60 - Y0} fill={`url(#${uid}sky)`} />
      <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR + 60 - Y0} fill={`url(#${uid}pool)`} opacity={0.9} />
      <rect x={X0} y={Y0} width={X1 - X0} height={FLOOR + 60 - Y0} fill={`url(#${uid}warm)`} />
      {L.dark > 0.5 ? <g fill={BONE}>{[...Array(26)].map((_, i) => { const x = rand(5, `x${i}`) * 1240 - 80, y = rand(5, `y${i}`) * 860 + 20, r = 3 + rand(5, `r${i}`) * 5; return i % 4 ? <circle key={i} cx={f1(x)} cy={f1(y)} r={f1(r * 0.6)} opacity={0.8} /> : <path key={i} d={`M${f1(x)} ${f1(y - r * 2.4)}Q${f1(x + r * 0.3)} ${f1(y - r * 0.3)} ${f1(x + r * 2.4)} ${f1(y)}Q${f1(x + r * 0.3)} ${f1(y + r * 0.3)} ${f1(x)} ${f1(y + r * 2.4)}Q${f1(x - r * 0.3)} ${f1(y + r * 0.3)} ${f1(x - r * 2.4)} ${f1(y)}Q${f1(x - r * 0.3)} ${f1(y - r * 0.3)} ${f1(x)} ${f1(y - r * 2.4)}Z`} opacity={0.85} />; })}</g> : null}
    </g>
  );
};
/**
 * The sun and the moon play a part. They watch whoever matters; a hit makes their jaw drop; when somebody runs for their life the sun
 * pulls a cloud up to its eyes and looks over the edge; over a grave it shuts them. Where something terrible is true there is no face.
 */
const smiley = (frame: number, r: number, ink: string, blush: string, x: number): React.ReactNode => {
  const s = show(), hit = s.hit >= 0 && s.hit < 24, m = hit ? "shock" : s.mood; if (!s.alive && m === "real") return null;
  const b = (frame % 130 < 6 && !hit) || m === "grief", to = s.lead ? [Math.max(-1, Math.min(1, (s.lead.x - x) / 340)), Math.max(-1, Math.min(1, (s.lead.y - 330) / 420))] : [0, 0], big = m === "shock" || m === "danger" || m === "fear", rx = r * (big ? 0.2 : 0.16), ry = r * (big ? 0.34 : 0.27);
  const e = (ex: number) => (b ? <path d={`M${f1(ex - r * 0.15)} ${f1(-r * 0.12)}q${f1(r * 0.15)} ${f1(r * 0.15)} ${f1(r * 0.3)} 0`} {...line(r * 0.06, ink)} /> : <g><ellipse cx={f1(ex)} cy={f1(-r * 0.16)} rx={f1(rx)} ry={f1(ry)} fill={BONE} stroke={ink} strokeWidth={f1(r * 0.045)} /><ellipse cx={f1(ex + to[0] * rx * 0.42)} cy={f1(-r * 0.16 + to[1] * ry * 0.42)} rx={f1(rx * (big ? 0.38 : 0.5))} ry={f1(ry * (big ? 0.38 : 0.52))} fill={ink} /></g>);
  const brow = m === "glad" ? "" : `M${f1(-r * 0.5)} ${f1(-r * 0.5)}L${f1(-r * 0.18)} ${f1(-r * 0.62)}M${f1(r * 0.5)} ${f1(-r * 0.5)}L${f1(r * 0.18)} ${f1(-r * 0.62)}`, sing = 0.5 + 0.5 * pulse();
  return <g>{e(-r * 0.26)}{e(r * 0.26)}{brow ? <path d={brow} {...line(r * 0.06, ink)} /> : null}<ellipse cx={f1(-r * 0.56)} cy={f1(r * 0.2)} rx={f1(r * 0.13)} ry={f1(r * 0.09)} fill={blush} opacity={0.5} /><ellipse cx={f1(r * 0.56)} cy={f1(r * 0.2)} rx={f1(r * 0.13)} ry={f1(r * 0.09)} fill={blush} opacity={0.5} />
    {m === "shock" ? <ellipse cy={f1(r * 0.48)} rx={f1(r * 0.17)} ry={f1(r * 0.27)} fill="#54201a" stroke={ink} strokeWidth={f1(r * 0.05)} /> : m === "glad" ? <path d={`M${f1(-r * 0.4)} ${f1(r * 0.24)}Q0 ${f1(r * 0.36)} ${f1(r * 0.4)} ${f1(r * 0.24)}Q${f1(r * 0.24)} ${f1(r * (0.42 + 0.3 * sing))} 0 ${f1(r * (0.42 + 0.3 * sing))}Q${f1(-r * 0.24)} ${f1(r * (0.42 + 0.3 * sing))} ${f1(-r * 0.4)} ${f1(r * 0.24)}Z`} fill="#54201a" stroke={ink} strokeWidth={f1(r * 0.05)} {...round} /> : <path d={`M${f1(-r * 0.26)} ${f1(r * 0.46)}Q0 ${f1(r * (m === "worry" ? 0.36 : 0.26))} ${f1(r * 0.26)} ${f1(r * 0.46)}`} {...line(r * 0.06, ink)} />}</g>;
};
/** the cloud a frightened sun has pulled up over itself, with both its hands on the hem */
const blanket = (uid: string, r: number, col: string, skin: string): React.ReactNode => { const y = r * 0.34 + 4 * swing(0.25); return <g transform={`translate(${f1(3 * swing(0, show()) + 2 * Math.sin(show().g * 1.9))} ${f1(y)})`}>{wash(uid, scale("M-160 8C-214 6 -214 -62 -160 -64C-150 -100 -92 -110 -60 -84C-34 -116 60 -112 74 -84C116 -108 170 -84 152 -40C206 -34 206 8 156 8Z", r / 104, r / 78, 0, r * 0.72), col, { edge: "#5b4334", w: 4 })}{[-0.62, 0.62].map((x) => <g key={x} transform={`translate(${f1(x * r)} ${f1(-r * 0.12)})`}><path d={`M-24 6C-28 -22 -8 -26 -6 -8C-6 -30 12 -30 12 -8C16 -26 32 -18 28 6C24 26 -20 26 -24 6Z`} fill={skin} stroke="#5b4334" strokeWidth={4} {...round} /></g>)}</g>; };
const scale = (d: string, kx: number, ky: number, dx: number, dy: number) => { let i = 0; return d.replace(/-?\d+(?:\.\d+)?/g, (v) => { const x = !(i++ % 2); return f1(Number(v) * (x ? kx : ky) + (x ? dx : dy)); }); };
const hides = () => /^(?:danger|worry)$/.test(show().mood) && show().alive;
const Sun = ({ uid, up, frame, x }: { uid: string; up: number; frame: number; x: number }): React.ReactNode => {
  const s = show(), sad = s.mood === "grief" || s.mood === "real", col = sad ? "#d9cfae" : s.mood === "danger" ? "#e08a3c" : up < 0.55 ? "#e8924a" : "#efc25a", k = s.alive ? pulse() * s.bounce : 0, t = take(s.hit), n = 12, looks = s.pic?.gag?.what === "sun-looks" && s.mood === "glad" ? Math.max(0, kick(s)) : 0, to = s.lead ? Math.sign(s.lead.x - x) || -1 : -1; // (it leans down to see better, nearer each time)
  return <g transform={`translate(${f1(looks * to * 120)} ${f1((1 - up) * 520 + (sad ? 60 : 0) + k * 9 + looks * 150)}) scale(${((1 + k * 0.035 - t * 0.08) * (1 + looks * 0.55)).toFixed(3)} ${((1 - k * 0.045 + t * 0.14) * (1 + looks * 0.55)).toFixed(3)})`}>{sad ? <circle r={132} fill="#efe6c8" opacity={0.25} /> : <g transform={`rotate(${f1(s.still ? 0 : swing() * 7 + s.n * 15)})`}>{[...Array(n)].map((_, i) => { const l = i % 2 ? 142 + 16 * (1 - k) : 150 - 12 * (1 - k); return <path key={i} transform={`rotate(${(i * 360) / n})`} d={`M-17 -110Q-12 ${f1(-l * 0.9)} 0 ${f1(-l)}Q12 ${f1(-l * 0.9)} 17 -110Z`} fill={blend(col, "#d9782f", 0.35)} stroke="#7a4a24" strokeWidth={3} {...round} />; })}</g>}{wash(uid, "M-96 0A96 96 0 1 1 96 0A96 96 0 1 1 -96 0Z", poster2(col), { edge: "#7a4a24", w: 4.5, k: 0.6 })}{smiley(frame, 96, "#4a2a18", "#c4432f", x)}{hides() && s.mood === "danger" ? blanket(uid, 96, "#e9d4ae", col) : null}</g>;
};
/** a light's own yellow, in the stock of the film */
const poster2 = (c: string) => blend(c, poster(c), 0.4);
const sun = (c: Ctx, x = 850): React.ReactNode => { const up = c.L.day.sun; return up * 4 < 0.3 || lid(c.L) ? null : <Sun uid={c.uid} up={up} frame={c.frame} x={x} />; };
const moon = (c: Ctx, x = 800): React.ReactNode => (c.L.dark < 0.45 ? null : <g transform={`translate(0 ${f1(5 * swing())})`}><circle r={150} fill="#f6e3b0" opacity={0.13} />{wash(c.uid, "M-104 0A104 104 0 1 1 104 0A104 104 0 1 1 -104 0Z", poster2("#efe0b6"), { edge: "#4a3b34", w: 4.5, k: 0.7 })}{smiley(c.frame, 104, "#3a2a20", "#c98a62", x)}{hides() ? blanket(c.uid, 104, "#6f7484", "#efe0b6") : null}</g>);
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
  const w = (u.w ?? W) + 420, n = Math.max(3, Math.round(w / step)), s = skyOf(c.L); const sx = (v: number) => show().x((u.x ?? 540) + v * u.s, c.layer), kk = Math.max(0.15, show().k(c.layer) * u.s), dip = (v: number) => drop(sx(v)) / kk; let x = -w / 2, y = -base + dip(-w / 2), d = `M${f1(x)} ${f1(dip(x) + 60)}L${f1(x)} ${f1(y)}`;
  for (let i = 0; i < n; i++) { const x1 = x + w / n, y1 = -base - (R(u, `r${i}`) - 0.35) * high + dip(x1), top = Math.min(y, y1) - (round0 ? step * 0.46 : high * 0.3); d += round0 ? `C${f1(x - step * 0.06)} ${f1(top)} ${f1(x1 + step * 0.06)} ${f1(top)} ${f1(x1)} ${f1(y1)}` : `C${f1(x + step * 0.32)} ${f1(top)} ${f1(x1 - step * 0.32)} ${f1(top)} ${f1(x1)} ${f1(y1)}`; x = x1; y = y1; }
  const f = blend(col, s.low, far); return wash(c.uid, `${d}L${f1(x)} ${f1(dip(x) + 60)}Q0 60 ${f1(-w / 2)} ${f1(dip(-w / 2) + 60)}Z`, f, { edge: blend(f, INK, 0.2), w: 2.6, big: !round0 });
}
const LEAF = "#7d9152", LEAF2 = "#5f7d58", EARTH = "#c79a62", GRASS = "#a3a45c";

// ───────────── the ground ─────────────
const ARC = 411;
/** the world is a drum to dance on: its top is in the middle of the picture (show.ts drop) */
const field = (h: number) => `M-1400 ${ARC}Q0 ${-ARC} 1400 ${ARC}V${h + 460}H-1400Z`;
const spots = (u: PartUse, n: number, k: string, from = 50, deep = 620): [number, number, number][] => [...Array(n)].map((_, i) => { const y = from + Math.pow(R(u, `${k}y${i}`), 0.85) * deep; return [(((i + 0.5 + (R(u, `${k}x${i}`) - 0.5) * 0.9) / n) * 7.3 % 1 - 0.5) * 1140, y, 0.55 + y / 480]; });
/** the small arcs that say grass in every old cartoon */
const arcs = (u: PartUse, n: number, col: string) => <path d={spots(u, n, "a").map(([x, y, s]) => `M${f1(x - 24 * s)} ${f1(y)}q${f1(24 * s)} ${f1(-17 * s)} ${f1(48 * s)} 0`).join("")} {...line(4, col)} opacity={0.62} />;
const tufts = (u: PartUse, n: number, col: string) => <path d={spots(u, n, "t").map(([x, y, s]) => `M${f1(x - 15 * s)} ${f1(y)}q${f1(-1 * s)} ${f1(-17 * s)} ${f1(-9 * s)} ${f1(-24 * s)}q${f1(12 * s)} ${f1(5 * s)} ${f1(14 * s)} ${f1(17 * s)}q${f1(1 * s)} ${f1(-22 * s)} ${f1(5 * s)} ${f1(-35 * s)}q${f1(9 * s)} ${f1(14 * s)} ${f1(7 * s)} ${f1(33 * s)}q${f1(5 * s)} ${f1(-13 * s)} ${f1(17 * s)} ${f1(-18 * s)}q${f1(-8 * s)} ${f1(13 * s)} ${f1(-8 * s)} ${f1(27 * s)}Z`).join("")} fill={col} stroke={blend(col, INK, 0.4)} strokeWidth={2.6} {...round} />;
const stones = (u: PartUse, n: number, uid: string) => <g>{spots(u, n, "s", 90).map(([x, y, s], i) => <g key={i} transform={`translate(${f1(x)} ${f1(y)}) scale(${f1(s)})`}>{wash(uid, "M-24 6C-30 -14 -8 -24 8 -19C26 -16 30 0 22 6Z", "#b9a88a", { w: 3 })}</g>)}</g>;
/** boards or tiles running to a point far away: a floor to stand on */
function boards(col: string, uid: string, o: { rows: number[]; gap: number; tile?: boolean; k?: number; /** under the open sky it is a stretch of the drum */ out?: boolean }): React.ReactNode {
  const edge = blend(col, INK, 0.3); let d = ""; for (let i = -9; i <= 9; i++) d += `M${f1(i * o.gap)} ${o.out ? f1(drop(540 + i * o.gap)) : 0}L${f1(i * o.gap * 2.35)} 900`;
  if (o.tile) for (const y of o.rows) d += o.out ? `M-1400 ${f1(y + ARC * (1 - y / 900))}Q0 ${f1(y - ARC * (1 - y / 900))} 1400 ${f1(y + ARC * (1 - y / 900))}` : `M${X0 - 260} ${y}H${X1 + 260}`; else o.rows.forEach((y, r) => { for (let i = -8; i < 9; i += 2) { const k = i + (r % 2), s = 1 + (y / 900) * 1.35; d += `M${f1(k * o.gap * s)} ${y}H${f1((k + 1) * o.gap * s)}`; } });
  return <g>{wash(uid, o.out ? field(900) : `M${X0 - 260} 0H${X1 + 260}V1300H${X0 - 260}Z`, col, { big: true, w: o.out ? 4 : 0 })}<path d={d} {...line(3.4, edge)} opacity={o.k ?? 0.55} /></g>;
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
      case "ground_brick": return boards(plain("#b9704c"), uid, { rows: [28, 62, 104, 156, 220, 298, 392, 504, 640], gap: 74, k: 0.5, out: true, tile: false });
      case "ground_footpath": case "ground_roof": case "void_grid": return boards(plain("#bfae90"), uid, { rows: [40, 100, 184, 300, 456, 660], gap: 128, tile: true, out: true });
      // a room has a floor, never open ground with stones on it
      case "floor_mosaic": return boards(plain("#c9b08a"), uid, { rows: [60, 160, 310, 520], gap: 190, tile: true, k: 0.45 });
      case "floor_clay": return <>{wash(uid, `M${X0 - 260} 0H${X1 + 260}V1300H${X0 - 260}Z`, plain("#b98a5c"), { big: true, w: 0 })}{arcs(u, 7, "#7d5633")}</>;
      case "floor_tile": return boards(plain("#cdbb98"), uid, { rows: [40, 100, 184, 300, 456, 660], gap: 128, tile: true, k: 0.5 });
      case "floor_wood": return boards(plain("#a8713f"), uid, { rows: [70, 190, 340, 540], gap: 104 });
      case "floor_deck": return boards(plain("#9a6a40"), uid, { rows: [36, 84, 148, 232, 340, 480, 660], gap: 900, tile: true });
      case "floor_red_cement": return <>{wash(uid, `M${X0 - 260} 0H${X1 + 260}V1300H${X0 - 260}Z`, plain("#a8503a"), { big: true, w: 0 })}{/* the black and cream border every red floor has, once along the wall and once before our feet */}{[[34, 22, 0.55], [470, 78, 1.5]].map(([y, d, k], j) => { const dark0 = blend(plain("#a8503a"), INK, 0.62); return <g key={j}><path d={`M-1300 ${y}H1300M-1300 ${y + d * 1.9}H1300`} {...line(7 * k, dark0)} /><path d={[...Array(j ? 17 : 41)].map((_, i) => { const x = (i - (j ? 8 : 20)) * 112 * k, m = y + d * 0.95; return `M${f1(x - 36 * k)} ${f1(m)}L${f1(x)} ${f1(m - d * 0.62)}L${f1(x + 36 * k)} ${f1(m)}L${f1(x)} ${f1(m + d * 0.62)}Z`; }).join("")} fill={plain("#dcb888")} stroke={dark0} strokeWidth={f1(3.4 * k)} {...round} /></g>; })}{arcs(u, 6, "#6f2e20")}</>;
      case "floor_carpet": return <g>{boards(plain("#a8713f"), uid, { rows: [70, 190, 340, 540], gap: 104 })}{wash(uid, "M-400 130H400L560 480H-560Z", "#a8473a", { w: 5 })}<path d="M-356 160H356L488 448H-488Z" {...line(6, "#e3b45c")} /></g>;
      default: return <>{land(EARTH)}{arcs(u, 13, blend(EARTH, INK, 0.5))}{stones(u, 4, uid)}</>;
    }
  })();
  const inside = id.startsWith("floor");
  return <g>{body}{puddles(u, c)}{inside ? <path d={`M${X0 - 260} 0H${X1 + 260}`} {...line(5, PENCIL)} opacity={0.75} /> : null}</g>;
}

// ───────────── whatever stands on the drum ─────────────
/** where a part of the place stands on the picture, and the turn that gives it: it goes down with the ground and leans out with it */
function stand(u: PartUse, c: Ctx, node: React.ReactNode, sway = 0): React.ReactNode {
  const x = show().x(u.x, c.layer), k = Math.max(0.15, show().k(c.layer) * u.s), b = sway * swing((u.v * 7) % 1 > 0.5 ? 1 : 0) * show().bounce;
  return <g transform={`translate(0 ${f1(drop(x) / k)}) rotate(${f1(fan(x) + b)})`}>{node}</g>;
}
const nOf = (u: PartUse) => Math.floor(u.v * 9973);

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
  const dark = Math.max(0, Math.min(0.5, (c.L.dark - 0.2) * 0.8));
  switch (id) {
    case "sky_dome": case "stars": return null;
    case "fog_bank": case "puddles": return null; // (the ground has its own when it is wet)
    case "sun": return <g transform={`translate(${f1(Math.max(0, 850 / Math.max(0.2, u.s) - u.x))} 0)`}>{sun(c)}</g>;
    case "moon": return moon(c, show().x(u.x, "sky"));
    case "cloud_cumulus": case "cloud_wisp": return cloud(u, c, false);
    case "cloud_monsoon": case "cloud_anvil": return cloud(u, c, true);
    case "birds": return show().mood === "danger" || show().mood === "real" ? null : birds(u, c);
    case "treeline_village": return ridge(u, c, 74, 60, 104, LEAF2, true, 0.34);
    case "jungle_canopy": return ridge(u, c, 120, 90, 120, LEAF2, true, 0.2);
    case "hills_low": case "hills_tea": return <g>{ridge(u, c, 130, 190, 380, "#8f8f78", false, 0.52)}{ridge({ ...u, v: (u.v * 3.7) % 1 }, c, 56, 80, 280, LEAF, false, 0.34)}</g>;
    case "field_horizon": return ridge(u, c, 30, 30, 110, LEAF, true, 0.36);
    case "river_far_bank": return ridge(u, c, 36, 34, 92, LEAF2, true, 0.4);
    case "skyline_modern": case "skyline_old": case "skyline_colonial": case "skyline_future": return <Skyline n={nOf(u)} x={show().x(u.x, c.layer)} w={(u.w ?? W) + 260} air={skyOf(c.L).low} col={id === "skyline_modern" ? "#5f7d78" : id === "skyline_old" ? "#a5724e" : "#7d8a7c"} lit={c.L.lit} high={id === "skyline_modern" || id === "skyline_future" ? 1.25 : 0.8} />;
    case "electric_pole": return stand(u, c, <Pole x={show().x(u.x, c.layer)} n={nOf(u)} />);
    case "lamp_post": return stand(u, c, <Lamp x={show().x(u.x, c.layer)} n={nOf(u)} lit={c.L.lit} />);
  }
  if (/^(?:wall_clock|round_clock)$/.test(id)) return <g transform={id === "round_clock" ? "translate(0 -68)" : "translate(0 -55)"}><Clock x={show().x(u.x, c.layer)} r={id === "round_clock" ? 74 : 62} hour={c.L.day.hour} /></g>;
  if (id === "photo_frame") return <g transform="translate(0 -70)"><Portrait x={show().x(u.x, c.layer)} n={nOf(u)} /></g>;
  if (id === "stands") return stand(u, c, <Stands n={nOf(u)} dark={dark} />);
  if (id === "street_lamp") return stand(u, c, <g transform="scale(1.7)"><Lamp x={show().x(u.x, c.layer)} n={nOf(u)} lit={c.L.lit} /></g>);
  if (id === "round_tree" || id === "autumn_tree") return stand(u, c, <g transform="scale(1.5)">{grown("tree_generic", u, c)}</g>, 1.7);
  if (id === "terrace") return <>{[-1, 0, 1].map((i) => <React.Fragment key={i}>{stand({ ...u, x: u.x + i * 500 * u.s }, c, <g transform={`translate(${i * 500} 0)`}><House q={lookOf(id, nOf(u) + i * 7)!} n={nOf(u) + i * 7} x={show().x(u.x + i * 500 * u.s, c.layer)} uid={c.uid} air={0.12} dark={dark} lit={c.L.lit} /></g>)}</React.Fragment>)}</>;
  const q = lookOf(id, nOf(u)); if (q) return stand(u, c, <House q={q} n={nOf(u)} x={show().x(u.x, c.layer)} uid={c.uid} air={0.12} dark={dark} lit={c.L.lit} />);
  const n = grown(id, u, c); return n === undefined || n === null ? n : stand(u, c, n, /tufts|reeds|kash|bush/.test(id) ? 0 : 1.7);
}
/** what goes by on a ride, in the same hand. The stage says where on the picture it is now (`x`) */
/** a clock that lives on the wall: it ticks with the band, its hands are its moustache, its pendulum the tail of the beat */
function Clock({ x, r, hour }: { x: number; r: number; hour: number }): React.ReactNode {
  const s = show(), a = (hour / 12) * 360, tick = s.alive ? 3.5 * swing() * s.bounce : 0, brass = poster("#e3ad3b"), p = 16 * swing(0.5) * (s.alive ? 1 : 0.4);
  return <g transform={`rotate(${f1(tick)})`}><g transform={`rotate(${f1(p)} 0 ${f1(r * 0.7)})`}><path d={`M0 ${f1(r * 0.7)}V${f1(r * 1.9)}`} {...line(7)} /><circle cy={f1(r * 1.98)} r={f1(r * 0.24)} fill={brass} stroke={INK} strokeWidth={5} /></g><path d={`M${f1(-r * 0.72)} ${f1(-r * 0.78)}L${f1(-r * 0.95)} ${f1(-r * 1.2)}M${f1(r * 0.72)} ${f1(-r * 0.78)}L${f1(r * 0.95)} ${f1(-r * 1.2)}`} {...line(8)} /><circle cx={f1(-r * 0.92)} cy={f1(-r * 1.1)} r={f1(r * 0.24)} fill={brass} stroke={INK} strokeWidth={5} /><circle cx={f1(r * 0.92)} cy={f1(-r * 1.1)} r={f1(r * 0.24)} fill={brass} stroke={INK} strokeWidth={5} />
    <circle r={f1(r * 1.1)} fill={poster("#8f3f30")} stroke={INK} strokeWidth={6} /><circle r={f1(r * 0.88)} fill={BONE} stroke={INK} strokeWidth={4} />{s.alive ? <g transform={`translate(0 ${f1(-r * 0.12)})`}>{smiley(s.g, r * 0.8, INK, "#d98a6a", x)}</g> : null}
    <path d={[...Array(12)].map((_, i) => { const q = (i / 6) * Math.PI, k = i % 3 ? 0.78 : 0.7; return `M${f1(Math.sin(q) * r * k)} ${f1(-Math.cos(q) * r * k)}L${f1(Math.sin(q) * r * 0.84)} ${f1(-Math.cos(q) * r * 0.84)}`; }).join("")} {...line(4)} /><path d={`M0 0L${f1(Math.sin(a * Math.PI / 180) * r * 0.42)} ${f1(-Math.cos(a * Math.PI / 180) * r * 0.42)}M0 0L${f1(Math.sin(a * 12 * Math.PI / 180) * r * 0.64)} ${f1(-Math.cos(a * 12 * Math.PI / 180) * r * 0.64)}`} {...line(6)} /></g>;
}
/** a full stand: four benches of the same pale people the crowd is made of, a few paths for all of them. They nod by halves on the beat, and rise with their arms up when there is joy */
function Stands({ n, dark: d }: { n: number; dark: number }): React.ReactNode {
  const s = show(), pale = (c: string) => blend(blend(poster(c), "#dcc9a0", 0.62), "#262b3a", d), pen1 = blend("#86694c", "#262b3a", d), cloth = ["#c4432f", "#4f8f88", "#e3ad3b", "#56809c"].map(pale), skins = ["#e2b98a", "#c29468"].map((c) => blend(c, "#262b3a", d)), rows: React.ReactNode[] = [];
  for (let r = 3; r >= 0; r--) {
    const y = -150 - r * 140, body = ["", "", "", ""], head = ["", ""], hair = [0, 1].map(() => ""), eyes: string[] = []; let arms = "";
    for (let i = 0; i < 13; i++) { const q = n * 7 + r * 31 + i; if (rand(q, "sg") < 0.08) continue; const x = -690 + i * 115 + (r % 2 ? 50 : 0) + (rand(q, "sx") - 0.5) * 26, up = s.joy ? 24 + 16 * pulse(q % 2 ? 0.5 : 0) : 7 * pulse(q % 2 ? 0.5 : 0) * s.bounce, hy = y - 78 - up, R0 = 30 + rand(q, "sr") * 5, k = Math.floor(rand(q, "sk") * 2);
      body[Math.floor(rand(q, "sc") * 4)] += `M${f1(x - 44)} ${f1(y + 14)}C${f1(x - 44)} ${f1(hy + 38)} ${f1(x - 24)} ${f1(hy + 26)} ${f1(x)} ${f1(hy + 26)}C${f1(x + 24)} ${f1(hy + 26)} ${f1(x + 44)} ${f1(hy + 38)} ${f1(x + 44)} ${f1(y + 14)}Z`; head[k] += `M${f1(x - R0)} ${f1(hy)}a${f1(R0)} ${f1(R0)} 0 1 1 ${f1(R0 * 2)} 0a${f1(R0)} ${f1(R0)} 0 1 1 ${f1(-R0 * 2)} 0Z`; hair[rand(q, "sh") < 0.75 ? 0 : 1] += `M${f1(x - R0)} ${f1(hy)}C${f1(x - R0)} ${f1(hy - R0 * 1.45)} ${f1(x + R0)} ${f1(hy - R0 * 1.45)} ${f1(x + R0)} ${f1(hy)}Q${f1(x)} ${f1(hy - R0 * 0.75)} ${f1(x - R0)} ${f1(hy)}Z`;
      const glad = s.joy || s.mood === "glad"; eyes.push(`M${f1(x - 10)} ${f1(hy + 1)}v7M${f1(x + 10)} ${f1(hy + 1)}v7M${f1(x - 9)} ${f1(hy + 17)}q9 ${glad ? 9 : q % 3 ? 2 : -2} 18 0`); if (s.joy && q % 4) arms += `M${f1(x - 38)} ${f1(hy + 44)}Q${f1(x - 66)} ${f1(hy)} ${f1(x - 46)} ${f1(hy - 48)}M${f1(x + 38)} ${f1(hy + 44)}Q${f1(x + 66)} ${f1(hy)} ${f1(x + 46)} ${f1(hy - 48)}`; }
    rows.push(<g key={r} {...round}>{arms ? <><path d={arms} {...line(19, pen1)} /><path d={arms} {...line(14, skins[0])} /></> : null}{body.map((b, i) => (b ? <path key={i} d={b} fill={cloth[i]} stroke={pen1} strokeWidth={3} /> : null))}{head.map((b, i) => (b ? <path key={`h${i}`} d={b} fill={skins[i]} stroke={pen1} strokeWidth={3} /> : null))}<path d={hair[0]} fill={blend(INK, "#dcc9a0", 0.35)} />{hair[1] ? <path d={hair[1]} fill={blend("#94623c", "#dcc9a0", 0.3)} /> : null}<path d={eyes.join("")} {...line(4.5, "#4d3828")} /><path d={`M-768 ${y + 4}H768V${y + (r ? 144 : 154)}H-768Z`} fill={blend(r % 2 ? "#c7b48c" : "#b7a27c", "#262b3a", d)} stroke={pen1} strokeWidth={4} /></g>);
  }
  return <g>{rows}</g>;
}
/** somebody's great-aunt in a frame: she sees everything, and it hangs a little askew after every hit */
function Portrait({ x, n }: { x: number; n: number }): React.ReactNode {
  const s = show(), hit = s.hit >= 0 && s.hit < 40, r = 44, tilt = s.alive ? (hit ? 9 * Math.exp(-s.hit / 14) * Math.cos(s.hit / 2.4) + 4 : (rand(n, "pt") - 0.5) * 4) : 0;
  return <g transform={`rotate(${f1(tilt)} 0 -84)`}><path d="M-34 -78L0 -118L34 -78" {...line(4)} /><rect x={-66} y={-82} width={132} height={164} rx={8} fill={poster("#e3ad3b")} stroke={INK} strokeWidth={6} /><rect x={-48} y={-64} width={96} height={128} rx={46} fill="#cdbf9c" stroke={INK} strokeWidth={4} /><path d="M-40 52C-40 22 40 22 40 52C20 66 -20 66 -40 52Z" fill={poster("#6f6358")} stroke={INK} strokeWidth={4} /><circle cy={-8} r={r * 0.78} fill={living("#c89a72")} stroke={INK} strokeWidth={4} /><path d="M-35 -10C-38 -52 38 -52 35 -10C20 -30 -20 -30 -35 -10Z" fill={blend(BONE, INK, 0.25)} stroke={INK} strokeWidth={4} {...round} /><circle cy={-50} r={13} fill={blend(BONE, INK, 0.25)} stroke={INK} strokeWidth={4} /><g transform="translate(0 0)">{smiley(s.g + 60, r * 0.72, INK, "#b98a72", x)}</g></g>;
}
const GREEN: Record<string, string> = { tree: "tree_generic", palm: "palm_coconut", banana: "banana", bush: "bush", reeds: "reeds", grass: "grass_tufts" };
export const roadItem = (it: RoadItem): React.ReactNode | undefined => {
  const at = (it as { x?: number }).x ?? 0, x = at || 540, n = Math.abs(it.i) * 31 + Math.floor(it.v * 977), s = show(), night = s.night, y = at ? drop(x) : 0, put = (node: React.ReactNode, sway = 0) => <g transform={at ? `translate(0 ${f1(y)}) rotate(${f1(fan(x) + sway * swing(n % 2) * s.bounce)})` : undefined}>{node}</g>, air = it.layer === "far" ? 0.45 : 0.1;
  const part = GREEN[it.kind]; if (part) return put(grown(part, { part, x: 0, y: 0, s: 1, v: (it.v * 7.31 + Math.abs(it.i) * 0.137) % 1 } as PartUse, { frame: s.g, uid: "none" } as Ctx), 2);
  const q = lookOf(it.kind, n); if (q) return put(<House q={q} n={n} x={x} air={air} dark={night ? 0.35 : 0} lit={night} />);
  switch (it.kind) {
    case "skyline": return put(<Skyline n={n} x={x} w={330} air={night ? "#4a5468" : s.mood === "danger" ? "#d98a55" : "#ead9a6"} col="#5f7d78" lit={night} />);
    case "treeline": case "hill": { const col = blend(poster(it.kind === "hill" ? "#8f8f78" : LEAF2), night ? "#343c4e" : s.mood === "danger" ? "#d98a55" : "#ead9a6", 0.45); let d = "M-190 40"; for (let j = 0; j < 5; j++) { const px = -190 + j * 76, h = (it.kind === "hill" ? 130 : 84) + rand(n, `t${j}`) * 66; d += `C${px + 4} ${f1(-h - 34)} ${px + 74} ${f1(-h - 30)} ${px + 76} ${j === 4 ? 40 : f1(-h * 0.62)}`; } return put(<path d={`${d}Z`} fill={col} stroke={blend(col, INK, 0.25)} strokeWidth={3} {...round} />); }
    case "pole": return it.layer === "front" ? null : put(<Pole x={x} n={n} />);
    case "lamp": return put(<Lamp x={x} n={n} lit={night} />);
    case "sign": return put(<Sign x={x} n={n} />);
    case "billboard": return put(<Sign x={x} n={n} big />);
    case "fence": return put(<Fence n={n} />);
    case "stall": return put(<House q={{ ...lookOf("shop", n)!, w: 210, h: 210, roof: "tin" }} n={n} x={x} air={air} dark={night ? 0.35 : 0} />);
  }
  return undefined;
};

// ───────────── everything else, shape by shape ─────────────
const sizeOf = (tag: string, p: ShapeProps): number => (tag === "circle" ? num(p.r) * 2 : tag === "ellipse" ? Math.max(num(p.rx), num(p.ry)) * 2 : tag === "rect" ? Math.max(num(p.width), num(p.height)) : 90);
/** the ground the stage lays down flat is a stretch of the drum here: its edge falls away to both sides, and a road goes over it with it */
function bend(tag: string, p: ShapeProps): ShapeProps | null {
  const s = show(); if (s.inside) return null;
  if (tag === "rect") { const y = num(p.y); if (num(p.x) !== -20 || num(p.width) !== W + 40 || y < 60 || num(p.height) < 80) return null; const { x: _x, y: _y, width: _w, height: _h, ...o } = p; void _x; void _y; void _w; void _h; return { ...o, as: "path", d: `M-20 ${f1(y + drop(-20))}Q540 ${f1(y - drop(-20))} ${W + 20} ${f1(y + drop(-20))}V${H + 60}H-20Z` }; }
  if (tag !== "path" || typeof p.d !== "string" || p.fill === "none" || !/^M[-\d. L]+Z$/.test(p.d)) return null;
  const v = p.d.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [], pts: [number, number][] = []; for (let i = 0; i + 1 < v.length; i += 2) pts.push([v[i], v[i + 1]]);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), top = Math.min(...ys); if (pts.length < 3 || pts.length > 9 || top < s.line - 30 || top > s.line + 640 || Math.max(...ys) - top > 900 && top > s.line + 200) return null;
  const wide = Math.max(...xs) - Math.min(...xs), at = ([x, y]: [number, number]) => `${f1(x)} ${f1(y + drop(x) * Math.max(0, 1 - (y - s.line) / 760))}`, n = wide > 300 ? 9 : 1; if (wide < 20) return null;
  return { ...p, d: `M${pts.flatMap((a, i) => { const b = pts[(i + 1) % pts.length], m = Math.abs(b[0] - a[0]) > 200 ? n : 1; return [...Array(m)].map((_, k) => at([a[0] + ((b[0] - a[0]) * k) / m, a[1] + ((b[1] - a[1]) * k) / m])); }).join("L")}Z` };
}
const pointsOf = (tag: string, p: ShapeProps): [number, number][] => { const t = tag === "polygon" ? String(p.points ?? "") : tag === "path" && /^M[-\d. ,LHVZ]+Z?$/i.test(String(p.d ?? "")) && !/[HVhvl]/.test(String(p.d)) ? String(p.d) : ""; const v = (t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), o: [number, number][] = []; if (tag === "rect") { const x = num(p.x), y = num(p.y), w = num(p.width), h = num(p.height); return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]; } for (let i = 0; i + 1 < v.length; i += 2) o.push([v[i], v[i + 1]]); if (o.length === 5 && o[0][0] === o[4][0] && o[0][1] === o[4][1]) o.pop(); return o; };
/** the bare front of whatever the story had built out of doors (a roof one stands on, a cliff of a house) is a house of this town too: rows of small windows and a few loose bricks */
function clad(tag: string, p: ShapeProps, f: string): ShapeProps[] {
  const s = show(), q = pointsOf(tag, p); if (s.inside || q.length !== 4) return []; const l = [...q].sort((a, b) => a[0] - b[0]), L = l.slice(0, 2).sort((a, b) => a[1] - b[1]), R = l.slice(2).sort((a, b) => a[1] - b[1]);
  const w = R[0][0] - L[0][0], hl = L[1][1] - L[0][1], hr = R[1][1] - R[0][1]; if (Math.abs(L[0][0] - L[1][0]) > 14 || Math.abs(R[0][0] - R[1][0]) > 14 || w < 230 || Math.min(hl, hr) < 330 || (R[1][1] + L[1][1]) / 2 < s.line - 40) return [];
  const at = (u: number, v: number) => { const y0 = L[0][1] + (R[0][1] - L[0][1]) * u, h = hl + (hr - hl) * u; return `${f1(L[0][0] + w * u)} ${f1(y0 + h * v)}`; }, h = (hl + hr) / 2, cols = Math.max(1, Math.round(w / 230)), rows = Math.max(1, Math.round(h / 300)); let win = "", lit = "", sill = "", brick = "";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const u = (c + 0.5) / cols, v = (r + 0.5) / rows, a = 44 / w, b = 74 / h, on = s.night && rand(c * 7 + r, "cl") < 0.4, d = `M${at(u - a, v + b)}L${at(u - a, v - b * 0.5)}Q${at(u - a, v - b)} ${at(u, v - b)}Q${at(u + a, v - b)} ${at(u + a, v - b * 0.5)}L${at(u + a, v + b)}ZM${at(u, v - b)}L${at(u, v + b)}M${at(u - a, v)}L${at(u + a, v)}`; if (on) lit += d; else win += d; sill += `M${at(u - a * 1.4, v + b * 1.12)}L${at(u + a * 1.4, v + b * 1.12)}`; }
  for (let i = 0; i < 9; i++) { const u = 0.04 + rand(i, "bu") * 0.86, v = 0.03 + rand(i, "bv") * 0.92; brick += `M${at(u, v)}L${at(u + 46 / w, v)}L${at(u + 46 / w, v + 20 / h)}L${at(u, v + 20 / h)}Z`; }
  const o = { as: "path" as const, ...round }, base = {} as ShapeProps; return [...(brick ? [{ ...base, ...o, d: brick, fill: "none", stroke: blend(f, INK, 0.3), strokeWidth: 3 }] : []), ...(win ? [{ ...base, ...o, d: win, fill: blend(f, s.night ? "#141826" : "#3d4a4c", 0.7), stroke: blend(f, INK, 0.75), strokeWidth: 5 }] : []), ...(lit ? [{ ...base, ...o, d: lit, fill: "#f2c65a", stroke: INK, strokeWidth: 5 }] : []), { ...base, ...o, d: sill, fill: "none", stroke: blend(f, INK, 0.75), strokeWidth: 9 }];
}
export function worldPaint(depth: "far" | "mid" | "near"): Paint {
  const air = depth === "far" ? 0.3 : depth === "mid" ? 0.14 : 0, w = depth === "far" ? 2.4 : depth === "mid" ? 3.2 : 4.2;
  return (tag, p0, { uid }) => { let p = p0;
    if (tag === "text") { const f = parse(p.fill); return { ...p, fill: f && lum(f) > 0.6 ? BONE : poster(p.fill), stroke: "none" }; }
    if (tag === "image") return p;
    if (tag === "stop") return parse(p.stopColor) && num(p.stopOpacity, 1) > 0.9 ? { ...p, stopColor: blend(poster(p.stopColor as string), "#dccba2", 0.25) } : p;
    const bent = bend(tag, p); if (bent) p = bent;
    const rgb = parse(p.fill), hasLine = !!p.stroke && p.stroke !== "none";
    if (!rgb) return hasLine ? { ...p, stroke: parse(p.stroke) ? blend(poster(p.stroke), "#d8c8a0", air) : p.stroke, strokeWidth: num(p.strokeWidth, 3), ...round } : p;
    const f = blend(poster(p.fill), "#dccba2", air + (depth === "near" ? 0.05 : 0)), big = sizeOf(tag, p), wall = tag === "rect" && num(p.width) >= 700;
    // light and shade laid over something else stay what they are: a wash without an edge
    if (num(p.opacity, 1) < 0.55 && !hasLine) return { ...p, fill: f };
    const edge = depth === "near" ? (dark(f) ? INK : PENCIL) : blend(f, INK, depth === "mid" ? 0.45 : 0.3), solo = { ...p, fill: f, stroke: wall ? "none" : edge, strokeWidth: wall ? 0 : Math.max(1.6, Math.min(w, big * 0.09)), ...round };
    if (big < 64) return solo;
    return [solo, { ...p, fill: `url(#${uid}${wall ? "pool" : "wash"})`, stroke: "none" }, ...(depth === "far" ? [] : clad(tag, p, f))];
  };
}
const PAVE = ["#bfae90", "#a08e72"] as const;
/** the world on a ride: the bands of land are washes without an edge, wheels keep their spokes, the sun is this style's */
function ridePaint(): Paint {
  const near = worldPaint("near"), far = worldPaint("mid");
  return (tag, p, ctx) => {
    // (the sun of the page plays its part there too)
    if (tag === "circle" && num(p.r) === 84) return null;
    // on foot through a town the ground is the paving of that town: slabs whose joints go by, no path of earth between lawns
    if (show().paved && tag === "ellipse" && num(p.cy) > 1300 && num(p.ry) < 12) { const x = num(p.cx), y = num(p.cy); return { d: `M${f1(x)} ${f1(y - 46)}L${f1(x + (x - 540) * 0.07)} ${f1(y + 46)}`, as: "path", fill: "none", stroke: PAVE[1], strokeWidth: 4, ...round } as ShapeProps; }
    if (show().paved && tag === "rect" && num(p.width) >= 1000 && num(p.y) > 40) { const f = blend(PAVE[0], show().night ? "#2a3143" : PAVE[0], 0.5), y = num(p.y), j = [96, 210, 360].map((d) => `M0 ${f1(y + d)}H${W}`).join(""); return [{ ...p, fill: f, stroke: "none" }, { ...p, fill: `url(#${ctx.uid}pool)`, stroke: "none" }, ...(num(p.height) > 200 ? [{ as: "path", d: j, fill: "none", stroke: PAVE[1], strokeWidth: 4 } as ShapeProps] : [])]; }
    // the clouds go by without a line, as they do in every other sky
    if (tag === "ellipse" && parse(p.fill) && lum(parse(p.fill)!) > 0.86) return [{ ...p, fill: "#f3e5c4", stroke: "none" }, { ...p, fill: `url(#${ctx.uid}wash)`, stroke: "none" }];
    if (tag === "rect" && num(p.width) >= 1000) { if (num(p.y) < 40 || !parse(p.fill)) return null; const f = blend(poster(p.fill), "#dccba2", 0.18); return [{ ...p, fill: f, stroke: "none" }, { ...p, fill: `url(#${ctx.uid}pool)`, stroke: "none" }]; }
    if (tag === "circle" && num(p.r) >= 40 && parse(p.fill) && lum(parse(p.fill)!) > 0.55) return far(tag, p, ctx);
    return near(tag, p, ctx);
  };
}

export const place: PlaceHand = {
  page: (plan, L, o) => (o.outdoor ? <g><Sky L={L} uid={o.uid} />{plan.layers ? null : <g transform="translate(850 330)">{L.dark > 0.45 ? moon({ L, uid: o.uid, frame: o.frame } as unknown as Ctx) : sun({ L, uid: o.uid, frame: o.frame } as unknown as Ctx)}</g>}</g> : <g><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill="#d9c08c" /><rect x={X0} y={Y0} width={X1 - X0} height={Y1 - Y0} fill={`url(#${o.uid}pool)`} /></g>),
  part: drawPart,
  piece: (kind, frame) => (kind === "tree" ? <TreePiece frame={frame} /> : undefined),
  paint: worldPaint,
  ride: ridePaint(),
  roadItem,
};
const TREE: PartUse = { part: "", x: 0, y: 0, s: 1, v: 0.37 };
const TreePiece: React.FC<{ frame: number }> = ({ frame }) => <g transform="translate(190 60)"><defs>{defs("rhtree")}</defs>{trunk("rhtree", 420, 44, 0)}<g transform={`rotate(${f1(Math.sin((frame / 30) * Math.PI) * 0.9)} 0 -400)`}>{crown(TREE, "rhtree", 0, -540, 222, 176, LEAF)}</g></g>;
