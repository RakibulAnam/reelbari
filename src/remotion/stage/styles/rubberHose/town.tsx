import React from "react";
import { rand } from "../../seed";
import { BONE, CREAM, INK, blend, line, poster } from "./ink";
import { kick, fan, pulse, show, swing, take } from "./show";

/**
 * The town that plays along. A house is a body like everybody else: its walls bow out, it bends from the ground up, sinks into
 * its knees on the beat, stands on the round world and leans out with it. When something is wrong the houses lean in over the
 * street, pull their shutters down like brows and look; at night with something in it they shut their eyes. Where something
 * terrible is true they are houses and nothing else. Each is a handful of paths worked out from the frame.
 */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), round = { strokeLinejoin: "round", strokeLinecap: "round" } as const;
const WALLS = ["#d9a05c", "#c96f52", "#dcc08a", "#8fa88a", "#b98a72", "#e2b866"], ROOFS = ["#8f3f30", "#4f7f7a", "#6d5340", "#a5542f"];
type Pt = [number, number];
export type Body = { h: number; bow: number; lean: number; sink: number };
/** the bend of a thing that stands on the ground: `x` where it is on the picture, `n` which of them it is */
export function bodyAt(h: number, x: number, n: number, far = 1, stiff = 1): Body {
  const s = show(), k = far * stiff, hop = s.pic?.gag?.what === "houses-hop" || s.is === "chase" ? 1 : 0, gag = s.pic?.gag?.what, go = kick(s), start = take(s.hit) * 0.09 + /* a run makes them hop in turn, every third one a go, and then all */ (gag === "houses-hop" && (s.step === 2 || n % 3 === s.step) ? go * 0.16 : 0), swell = gag === "door-swells" ? go * 0.34 : 0;
  // over the street and back: in danger everything leans towards the middle, and shakes with it
  const over = s.mood === "danger" ? (x < 540 ? 1 : -1) * (0.13 + 0.03 * swing(n * 0.5)) : s.mood === "worry" ? (x < 540 ? 1 : -1) * 0.05 : 0, dance = s.alive ? swing(n % 2 ? 1 : 0) * 0.06 * s.bounce : 0;
  return { h, bow: 0.07 + 0.02 * k + swell, lean: (over + dance) * k, sink: ((s.alive ? pulse(n % 2 ? 0.5 : 0) * 0.05 * (s.bounce + hop * 0.6) : 0) - start) * k };
}
/** a point of the straight house on the bent one */
export const on = (b: Body, x: number, y: number): Pt => { const t = Math.max(0, -y / b.h); return [x * (1 + b.bow * 2.6 * t * (1 - Math.min(1, t)) + b.sink * 0.6) + b.lean * b.h * t * t, y * (1 - b.sink)]; };
const P = (b: Body, x: number, y: number) => { const p = on(b, x, y); return `${f1(p[0])} ${f1(p[1])}`; };
/** a wall from the ground to its top, its sides bowed */
export const wall = (b: Body, w: number, h: number, y0 = 0) => `M${P(b, -w / 2, y0)}Q${P(b, -w / 2 - w * b.bow * 0.5, -h * 0.5)} ${P(b, -w / 2, -h)}L${P(b, w / 2, -h)}Q${P(b, w / 2 + w * b.bow * 0.5, -h * 0.5)} ${P(b, w / 2, y0)}Z`;
const box = (b: Body, x: number, y: number, w: number, h: number) => `M${P(b, x, y)}L${P(b, x + w, y)}L${P(b, x + w, y + h)}L${P(b, x, y + h)}Z`;
/** an opening with a round head */
const arch = (b: Body, x: number, y: number, w: number, h: number) => `M${P(b, x, y + h)}L${P(b, x, y + w * 0.4)}Q${P(b, x, y)} ${P(b, x + w / 2, y)}Q${P(b, x + w, y)} ${P(b, x + w, y + w * 0.4)}L${P(b, x + w, y + h)}Z`;

/** two windows that look, and a door that is a mouth. `at`: the middle between the eyes, straight; r: half an eye wide */
function looks(b: Body, x: number, y: number, r: number, gap: number, sx: number, n: number, col: string): React.ReactNode {
  const s = show(), up = s.mood === "danger" || s.mood === "worry", hit = s.hit >= 0 && s.hit < 20, shut = s.mood === "fear" || s.mood === "grief" || (s.g + n * 37) % 118 < 5, to = s.lead ? Math.max(-1, Math.min(1, (s.lead.x - sx) / 260)) : 0, ry = r * (hit ? 1.9 : up ? 1.62 : 1.35);
  return <g>{[-1, 1].map((i) => { const [ex, ey] = on(b, x + i * gap, y); return shut ? <path key={i} d={`M${f1(ex - r)} ${f1(ey)}q${f1(r)} ${f1(r * 0.9)} ${f1(r * 2)} 0`} {...line(r * 0.24)} /> : <g key={i}><ellipse cx={f1(ex)} cy={f1(ey)} rx={f1(r)} ry={f1(ry)} fill={BONE} stroke={INK} strokeWidth={f1(Math.max(2.6, r * 0.17))} /><ellipse cx={f1(ex + to * r * 0.45)} cy={f1(ey + ry * 0.32)} rx={f1(r * 0.42)} ry={f1(ry * 0.5)} fill={INK} />
    {/* the shutter hangs over the eye like a lid; in danger it slants to a brow */}
    <path d={up || hit ? `M${f1(ex - r * 1.3)} ${f1(ey - ry * (i < 0 ? 1.5 : 1.05))}L${f1(ex + r * 1.3)} ${f1(ey - ry * (i < 0 ? 1.05 : 1.5))}` : `M${f1(ex - r * 1.06)} ${f1(ey - ry * 0.4)}A${f1(r * 1.06)} ${f1(ry * 1.04)} 0 0 1 ${f1(ex + r * 1.06)} ${f1(ey - ry * 0.4)}Z`} fill={col} stroke={INK} strokeWidth={f1(Math.max(3, r * (up || hit ? 0.3 : 0.17)))} {...round} /></g>; })}</g>;
}
export type HouseLook = { w: number; h: number; roof: "tin" | "straw" | "flat" | "gable" | "dome"; wall: string; top: string; rows: number; cols: number; door?: number; awning?: string; face?: boolean; far?: number };
/** one house. `x`: where it stands on the picture; air 0..1: how pale it is */
export function House({ q, n, x, uid, air = 0, dark = 0, lit = false }: { q: HouseLook; n: number; x: number; uid?: string; air?: number; dark?: number; lit?: boolean }): React.ReactNode {
  const s = show(), b = bodyAt(q.h, x, n, 1), pale = (c: string) => blend(blend(poster(c), "#e4d3a6", air), "#262b3a", dark), w0 = pale(q.wall), t0 = pale(q.top), ink = air > 0.2 ? blend(w0, INK, 0.5) : INK, lw = air > 0.2 ? 3 : 5, { w, h } = q, face = q.face && s.alive;
  const eye = Math.min(Math.max(30, w * 0.075), w * 0.13), ey = -h * (q.rows > 2 ? 0.76 : 0.64), big = Math.max(1, Math.min(2, w / 420)), dw = Math.min(92 * big, w * 0.3), dh = Math.min(h * 0.44, 150 * big), cw = w / q.cols, rh = (h - 40 - (q.door === undefined ? 30 : dh * 0.9)) / Math.max(1, q.rows);
  let win = "", glow = ""; for (let r = 0; r < q.rows; r++) for (let c = 0; c < q.cols; c++) { const wx = -w / 2 + c * cw + cw * 0.24, wy = -h + 30 + r * rh; if (face && Math.abs(wy + rh * 0.3 - ey) < eye * 2.3 + rh * 0.2) continue; const d = box(b, wx, wy, cw * 0.52, rh * 0.62); if (lit && rand(n, `l${r}${c}`) < 0.42) glow += d; else win += d; }
  const o = 0.07 * w, roof = q.roof === "straw" ? `M${P(b, -w / 2 - o * 1.8, -h + 26)}Q${P(b, -w * 0.48, -h - w * 0.34)} ${P(b, 0, -h - w * 0.42)}Q${P(b, w * 0.48, -h - w * 0.34)} ${P(b, w / 2 + o * 1.8, -h + 26)}Q${P(b, 0, -h + 50)} ${P(b, -w / 2 - o * 1.8, -h + 26)}Z`
    : q.roof === "tin" ? `M${P(b, -w / 2 - o * 1.5, -h + 8)}Q${P(b, -w * 0.4, -h - w * 0.12)} ${P(b, -w * 0.3, -h - w * 0.33)}Q${P(b, 0, -h - w * 0.39)} ${P(b, w * 0.3, -h - w * 0.33)}Q${P(b, w * 0.4, -h - w * 0.12)} ${P(b, w / 2 + o * 1.5, -h + 8)}Z`
      : q.roof === "gable" ? `M${P(b, -w / 2 - o * 1.4, -h + 14)}Q${P(b, -w * 0.2, -h - w * 0.2)} ${P(b, 0, -h - w * 0.52)}Q${P(b, w * 0.2, -h - w * 0.2)} ${P(b, w / 2 + o * 1.4, -h + 14)}Z`
        : q.roof === "dome" ? `M${P(b, -w * 0.4, -h + 4)}C${P(b, -w * 0.52, -h - w * 0.36)} ${P(b, -w * 0.1, -h - w * 0.4)} ${P(b, 0, -h - w * 0.62)}C${P(b, w * 0.1, -h - w * 0.4)} ${P(b, w * 0.52, -h - w * 0.36)} ${P(b, w * 0.4, -h + 4)}Z` : box(b, -w / 2 - o, -h - 20, w + o * 2, 30);
  const ribs = q.roof === "tin" || q.roof === "straw" ? [-0.3, -0.1, 0.1, 0.3].map((u) => `M${P(b, u * w * 1.1, -h + 2)}L${P(b, u * w * 0.72, -h - w * 0.26)}`).join("") : "";
  const dx = (q.door ?? 0) * w - dw / 2, talk = s.mood === "danger" ? 0.5 : 0.5 + 0.5 * pulse(n % 2 ? 1 : 0), wash = uid ? `url(#${uid}wash)` : undefined, body = wall(b, w, h, 6);
  return (
    <g>
      <path d={body} fill={w0} />{wash ? <path d={body} fill={wash} /> : null}
      {/* the side away from the light */}
      <path d={`M${P(b, w * 0.26, 6)}L${P(b, w * 0.3, -h)}L${P(b, w / 2, -h)}Q${P(b, w / 2 + w * b.bow * 0.5, -h * 0.5)} ${P(b, w / 2, 6)}Z`} fill={blend(w0, INK, 0.45)} opacity={0.32} />
      {win ? <path d={win} fill={blend(w0, dark > 0.3 ? "#141826" : "#3d4a4c", 0.72)} stroke={ink} strokeWidth={lw * 0.55} {...round} /> : null}
      {glow ? <path d={glow} fill="#f2c65a" stroke={ink} strokeWidth={lw * 0.55} {...round} /> : null}
      <path d={body} fill="none" stroke={ink} strokeWidth={lw} {...round} />
      <path d={roof} fill={t0} stroke={ink} strokeWidth={lw} {...round} />{wash ? <path d={roof} fill={wash} /> : null}{ribs ? <path d={ribs} {...line(lw * 0.6, blend(t0, INK, 0.5))} opacity={0.8} /> : null}
      {q.door === undefined ? null : <path d={arch(b, dx, -dh, dw, dh + 5)} fill={face ? "#4a211b" : blend(t0, INK, 0.35)} stroke={ink} strokeWidth={lw * 0.8} {...round} />}
      {q.door !== undefined && face ? <path d={`M${P(b, dx + 6, -dh * 0.3 * talk)}Q${P(b, dx + dw / 2, -dh * 0.62 * talk)} ${P(b, dx + dw - 6, -dh * 0.3 * talk)}L${P(b, dx + dw - 6, 3)}L${P(b, dx + 6, 3)}Z`} fill={pale("#c4432f")} /> : null}
      {q.awning ? <g>{[0, 1, 2, 3, 4].map((i) => { const aw = (w * 0.9) / 5, ax = -w * 0.45 + i * aw; return <path key={i} d={`M${P(b, ax * 0.92, -dh - 46)}L${P(b, (ax + aw) * 0.92, -dh - 46)}L${P(b, ax + aw, -dh - 6)}Q${P(b, ax + aw / 2, -dh + 18)} ${P(b, ax, -dh - 6)}Z`} fill={i % 2 ? BONE : pale(q.awning!)} stroke={ink} strokeWidth={lw * 0.7} {...round} />; })}</g> : null}
      {face ? looks(b, 0, ey, eye, Math.min(w * 0.23, eye * 1.5), x, n, t0) : null}
    </g>
  );
}
const of = <T,>(l: readonly T[], n: number, k: string): T => l[Math.floor(rand(n, k) * l.length) % l.length];
/** what the parts of a place and the things beside a road are called, as houses of this town */
export function lookOf(kind: string, n: number): HouseLook | null {
  const r = (k: string) => rand(n, k), wc = of(WALLS, n, "w"), tc = of(ROOFS, n, "t"), sees = r("f") < 0.55;
  switch (kind) {
    case "house_tin": case "slum_shack": return { w: 300 + r("a") * 70, h: 200, roof: "tin", wall: kind === "slum_shack" ? "#b98a72" : wc, top: "#5f8f8a", rows: 1, cols: 3, door: -0.02, face: true };
    case "house_thatch": case "house_beda": case "hut": return { w: 250 + r("a") * 60, h: 180, roof: "straw", wall: of(["#c9925e", "#dcc08a", "#b98a62"], n, "w"), top: "#d9b04a", rows: 1, cols: 3, door: 0, face: r("f") < 0.8 };
    case "apartment": return { w: 250 + r("a") * 60, h: 470 + r("h") * 160, roof: "flat", wall: wc, top: tc, rows: 5, cols: 3, door: 0, face: sees };
    case "building": return { w: 210 + r("a") * 70, h: 330 + r("h") * 220, roof: r("k") < 0.4 ? "gable" : r("k") < 0.6 ? "tin" : "flat", wall: wc, top: tc, rows: 3 + Math.floor(r("q") * 2), cols: 2 + Math.floor(r("c") * 2), door: (r("d") - 0.5) * 0.3, face: sees };
    case "old_facade": case "colonial_building": return { w: 330 + r("a") * 60, h: 370, roof: "gable", wall: wc, top: tc, rows: 2, cols: 4, door: 0, face: sees };
    case "shop": case "shop_row": return { w: kind === "shop" ? 230 : 380, h: 250, roof: "flat", wall: wc, top: tc, rows: 1, cols: 3, door: 0, awning: of(["#c4432f", "#4f8f88", "#d9782f"], n, "aw"), face: r("f") < 0.7 };
    case "glass_tower": return { w: 220, h: 700, roof: "flat", wall: "#8fb0aa", top: "#4f7f7a", rows: 8, cols: 3, door: 0 };
    case "school_block": return { w: 460, h: 270, roof: "tin", wall: "#dcc08a", top: "#8f3f30", rows: 1, cols: 5, door: 0, face: true };
    // the solids of place/things.ts, at their own size (128 px a metre): houses of this town like all the others
    case "house": return { w: 860, h: 500, roof: "gable", wall: wc, top: tc, rows: 2, cols: 4, door: -0.14, face: true };
    case "terrace": return { w: 480, h: 640, roof: r("k") < 0.5 ? "gable" : "tin", wall: wc, top: tc, rows: 2, cols: 2, door: 0.2 - 0.4 * r("d"), face: sees };
    case "flats": return { w: 1040, h: 1700, roof: "flat", wall: wc, top: tc, rows: 7, cols: 4, door: 0, face: r("f") < 0.3 };
    case "office_block": return { w: 1150, h: 2100, roof: "flat", wall: "#8fb0aa", top: "#4f7f7a", rows: 9, cols: 5, door: 0 };
    case "shopfront": return { w: 800, h: 560, roof: "flat", wall: wc, top: tc, rows: 1, cols: 4, door: 0.25, awning: of(["#c4432f", "#4f8f88", "#d9782f"], n, "aw"), face: r("f") < 0.7 };
    case "barn": return { w: 940, h: 500, roof: "tin", wall: "#c96f52", top: "#6d5340", rows: 1, cols: 4, door: 0, face: true };
    case "factory": return { w: 340, h: 260, roof: "gable", wall: "#b98a72", top: "#6d5340", rows: 2, cols: 4, door: 0.2, face: sees };
  }
  return null;
}
/** a far town in one breath: bowed towers, one behind the other, that sway together */
export function Skyline({ n, x, w, air, col, lit, high = 1 }: { n: number; x: number; w: number; air: string; col: string; lit: boolean; high?: number }): React.ReactNode {
  const m = Math.max(3, Math.round(w / 118)), rows = [0, 1].map((row) => { let d = "", g = ""; for (let i = 0; i < m; i++) { const cx = -w / 2 + ((i + 0.5 + (row ? 0 : 0.5)) * w) / m, tw = 74 + rand(n, `w${row}${i}`) * 60, h = (150 + rand(n, `h${row}${i}`) * (row ? 170 : 330)) * high, b = bodyAt(h, x + cx, i + n + row, 0.7), at = (px: number, y: number) => { const q = on(b, px, y); return `${f1(q[0] + cx)} ${f1(q[1])}`; }, k = rand(n, `k${row}${i}`);
    d += `M${at(-tw / 2, 12)}Q${at(-tw * 0.58, -h * 0.5)} ${at(-tw / 2, -h)}${k < 0.3 ? `L${at(0, -h - tw * 0.7)}` : k < 0.5 ? `Q${at(0, -h - tw * 0.75)} ${at(tw / 2, -h)}` : k < 0.65 ? `L${at(-6, -h)}L${at(0, -h - 60)}L${at(6, -h)}` : ""}L${at(tw / 2, -h)}Q${at(tw * 0.58, -h * 0.5)} ${at(tw / 2, 12)}Z`;
    for (let r = 0; r < Math.min(5, h / 62); r++) for (const c of [-0.22, 0.12]) if (rand(n, `l${row}${i}${r}${c}`) < 0.55) g += `M${at(c * tw, -h + 26 + r * 46)}L${at(c * tw + 14, -h + 26 + r * 46)}L${at(c * tw + 14, -h + 48 + r * 46)}L${at(c * tw, -h + 48 + r * 46)}Z`; } return { d, g }; });
  return <g>{rows.map((q, i) => { const f = blend(poster(col), air, i ? 0.42 : 0.66); return <g key={i}><path d={q.d} fill={f} stroke={blend(f, INK, 0.24)} strokeWidth={3} {...round} /><path d={q.g} fill={lit ? "#f2c65a" : blend(f, INK, 0.2)} opacity={lit ? 0.9 : 0.7} /></g>; })}</g>;
}
/** a lamp post that bends its neck to see who comes */
export function Lamp({ x, n, lit }: { x: number; n: number; lit: boolean }): React.ReactNode {
  const s = show(), h = 400, b = bodyAt(h, x, n, 1.5), t = on(b, 0, -h), to = s.lead && s.alive ? Math.max(-1, Math.min(1, (s.lead.x - x) / 300)) : 0.6, hx = t[0] + to * 74, hy = t[1] - 8, d = `M0 6Q${P(b, 0, -h * 0.55)} ${f1(t[0])} ${f1(t[1] + 30)}Q${f1(t[0])} ${f1(t[1] - 60)} ${f1(hx)} ${f1(hy)}`;
  return <g>{lit ? <circle cx={f1(hx)} cy={f1(hy + 30)} r={120} fill="#f2c65a" opacity={0.2} /> : null}<path d={d} {...line(20)} /><path d={d} {...line(10, blend(poster("#4f7f7a"), INK, 0.25))} /><path d={`M${f1(hx - 40)} ${f1(hy + 8)}Q${f1(hx)} ${f1(hy - 52)} ${f1(hx + 40)} ${f1(hy + 8)}Z`} fill={poster("#4f7f7a")} stroke={INK} strokeWidth={5} {...round} /><circle cx={f1(hx)} cy={f1(hy + 22)} r={23} fill={lit ? "#f7d67c" : BONE} stroke={INK} strokeWidth={5} />{s.alive ? <g><circle cx={f1(hx - 7 + to * 6)} cy={f1(hy + 20)} r={4} fill={INK} /><circle cx={f1(hx + 7 + to * 6)} cy={f1(hy + 20)} r={4} fill={INK} /></g> : null}</g>;
}
export function Pole({ x, n }: { x: number; n: number }): React.ReactNode {
  const h = 520, b = bodyAt(h, x, n, 1.2), d = `M0 6Q${P(b, 0, -h * 0.5)} ${P(b, 0, -h)}`;
  return <g><path d={d} {...line(24)} /><path d={d} {...line(14, poster("#8a5f3c"))} /><path d={`M${P(b, -74, -h + 46)}L${P(b, 74, -h + 46)}M${P(b, -54, -h + 88)}L${P(b, 54, -h + 88)}`} {...line(13)} />{[-66, -30, 30, 66].map((i) => { const q = on(b, i, -h + 32); return <circle key={i} cx={f1(q[0])} cy={f1(q[1])} r={9} fill={CREAM} stroke={INK} strokeWidth={4} />; })}</g>;
}
export function Fence({ n }: { n: number }): React.ReactNode { const b = bodyAt(110, 540, n, 0.8); return <g><path d={`M${P(b, -130, -72)}L${P(b, 130, -66)}M${P(b, -130, -34)}L${P(b, 130, -30)}`} {...line(13)} /><path d={`M${P(b, -130, -72)}L${P(b, 130, -66)}M${P(b, -130, -34)}L${P(b, 130, -30)}`} {...line(7, poster("#a8713f"))} />{[-104, -52, 0, 52, 104].map((x, i) => <path key={x} d={`M${P(b, x - 15, 4)}L${P(b, x - 16, -82 - (i % 2) * 12)}L${P(b, x, -106 - (i % 2) * 12)}L${P(b, x + 16, -82 - (i % 2) * 12)}L${P(b, x + 15, 4)}Z`} fill={poster(i % 2 ? "#dcc08a" : "#cfae74")} stroke={INK} strokeWidth={4.4} {...round} />)}</g>; }
/** a board with a picture on it, never words: a shoe, a fish, a cup */
export function Sign({ x, n, big }: { x: number; n: number; big?: boolean }): React.ReactNode {
  const h = big ? 330 : 210, b = bodyAt(h, x, n, 1.2), w = big ? 270 : 130, hh = big ? 140 : 96, k = Math.floor(rand(n, "s") * 3), c = on(b, 0, -h + hh / 2), col = poster(of(["#c4432f", "#4f8f88", "#e3ad3b"], n, "c")), g = big ? 1.5 : 1;
  const mark = k === 0 ? "M-34 6C-34 -20 -16 -22 -8 -22L0 -4C12 -2 34 0 34 16H-34Z" : k === 1 ? "M-34 0C-18 -24 10 -22 20 -4L36 -16V18L20 6C8 22 -18 22 -34 0Z" : "M-26 -18H18V8C18 20 -26 20 -26 8ZM18 -10C34 -12 34 8 18 6";
  return <g><path d={`M${P(b, big ? -80 : 0, 6)}L${P(b, big ? -80 : 0, -h + hh)}${big ? `M${P(b, 80, 6)}L${P(b, 80, -h + hh)}` : ""}`} {...line(17)} /><path d={`M${P(b, big ? -80 : 0, 6)}L${P(b, big ? -80 : 0, -h + hh)}${big ? `M${P(b, 80, 6)}L${P(b, 80, -h + hh)}` : ""}`} {...line(9, poster("#8a5f3c"))} /><path d={box(b, -w / 2, -h, w, hh)} fill={col} stroke={INK} strokeWidth={5} {...round} /><g transform={`translate(${f1(c[0])} ${f1(c[1])}) rotate(${f1(fan(x))}) scale(${g})`}><path d={mark} fill={BONE} stroke={INK} strokeWidth={4} {...round} /></g></g>;
}
