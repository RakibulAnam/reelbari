import React from "react";
import type { P2 } from "../../../recipe";
import { H, W } from "../../catalog";
import type { FaceBox } from "../../screenfit";
import { SIDE, STRIP, now, type Dye, type Edge, type Motif, type Own } from "./cloth";
import { CLOTH, GOLD, GREEN, INDIGO, INK, MAGENTA, RED, along, flatten, sew, threadOf } from "./thread";

/**
 * The border of the quilt, and it takes part: a row of motifs above and below that says what the story is about, walks with
 * whoever walks, looks at whoever is meant, jumps at a blow, falls out of its row into the picture when a flood comes, comes undone
 * when something is lost, and gets its last knot at the end.
 */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const, clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u: number) => { const x = clamp(u); return x * x * (3 - 2 * x); };
export const chevrons = (x0: number, x1: number, y: number, step: number, tooth: number): string => { let d = ""; for (let i = 0, x = x0; x < x1 - step * 0.5; x += step, i++) d += `M${f1(x)} ${f1(y + (i % 2 ? -tooth : tooth))}l${f1(step * 0.72)} ${f1(i % 2 ? tooth * 2 : -tooth * 2)}`; return d; };
const spokes = (r0: number, r1: number, n: number, off = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + off) / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return `M${f1(c * r0)} ${f1(s * r0)}L${f1(c * r1)} ${f1(s * r1)}`; }).join("");
const ring = (r: number, k = 1): string => `M${-r} 0A${r} ${r * k} 0 1 1 ${r} 0A${r} ${r * k} 0 1 1 ${-r} 0Z`;
/** a small sewn patch: cloth, thread and a line round it, in three paths */
const patch = (d: string, c: string, rot = 0, key: React.Key = d) => { const l = flatten(d, 5).map((q) => q.line as P2[]), t = threadOf(c), s = sew(l, { x: 0, y: 0, rot }, { gap: 7, len: 16, rest: 3 }); return <g key={key}><path d={d} fill={t.base} stroke={INK} strokeWidth={4} strokeLinejoin="round" /><path d={s.join("")} {...none} stroke={t.tints[0]} strokeWidth={5.6} /></g>; };
const line = (d: string, c: string, w = 7, key: React.Key = d) => <path key={key} d={d} {...none} stroke={c} strokeWidth={w} />;

const ART: Record<Motif, (c: string) => React.ReactNode> = {
  lotus: (c) => [line(spokes(15, 33, 8), c), line(spokes(2, 11, 8), GOLD)],
  star: (c) => [line(spokes(13, 32, 8), c === RED ? INDIGO : c), line(spokes(2, 10, 8), GOLD, 7)],
  paddy: (c) => [line("M0 30Q4 0 -4 -30", GREEN, 5), line("M2 18l16 -12M2 18l-14 -14M1 2l16 -12M1 2l-15 -13M-2 -14l13 -12M-2 -14l-14 -11", c === RED ? GOLD : c, 8)],
  wave: () => line("M-46 8Q-34 -22 -18 -4Q-6 12 6 -8Q16 -24 30 -8Q42 8 28 12Q18 12 20 2", INDIGO, 8),
  fish: (c) => [patch("M-26 0C-10 -21 22 -19 34 0C22 19 -10 21 -26 0Z", c === GREEN ? "#5f93a8" : c), patch("M-23 0L-44 -16L-38 0L-44 16Z", c === GREEN ? "#5f93a8" : c, 60), <circle key="e" cx={20} cy={-4} r={4.5} fill="#fffaf0" stroke={INK} strokeWidth={2.6} />],
  diamond: (c) => patch("M-34 0L0 -27L34 0L0 27Z", c === GREEN ? INDIGO : c),
  eye: () => null, // (it looks: drawn with its pupil in place)
  scorpion: () => [patch("M-24 6C-18 -12 14 -14 20 4C14 18 -14 20 -24 6Z", "#4a2a4a"), line("M-24 4Q-48 -4 -40 -24Q-30 -32 -20 -24M18 -2l18 -14l6 8M18 8l20 8l4 -8M-12 14l-6 14M0 16v14M12 14l7 13", INK, 6)],
  ladder: () => line("M-34 -14H34M-34 14H34M-22 -14V14M-6 -14V14M10 -14V14M26 -14V14", "#8d6142", 7),
  wheel: (c) => [line(ring(28), INK, 8), line(spokes(5, 22, 8), c === GREEN ? GOLD : c, 5)],
  amulet: (c) => [patch("M-20 -14H20L14 16Q0 30 -14 16Z", GOLD), line("M-30 -28Q0 -14 30 -28", c, 5)],
  pen: () => [patch("M-34 -5H16L36 3L16 11H-34Z", INDIGO), line("M-34 22q8 -9 16 0t16 0t16 0t16 0", RED, 5)],
  flag: (c) => [line("M-20 30V-30", "#8d6142", 7), patch("M-16 -28L32 -14L-16 2Z", c, 10)],
  ball: () => [patch(ring(26), "#d9803a"), line("M-26 0H26M0 -26V26M-18 -18Q-4 0 -18 18M18 -18Q4 0 18 18", INK, 4)],
};
const eye = (look: number) => <g><path d="M-38 2Q0 -36 38 0Q0 30 -38 2Z" fill="#fffaf0" stroke={INK} strokeWidth={6} strokeLinejoin="round" /><circle cx={f1(look * 17)} cy={-3} r={11} fill={INK} /><path d="M-30 -22Q0 -42 30 -22" {...none} stroke={RED} strokeWidth={5} /></g>;
const arts = new Map<string, React.ReactNode>();
const artOf = (m: Motif, i: number): React.ReactNode => { const c = i % 2 ? GREEN : m === "lotus" ? (i % 4 ? MAGENTA : RED) : RED, k = `${m}|${c}`, had = arts.get(k); if (had) return had; const n = <g>{(ART[m] ?? ART.lotus)(c)}</g>; arts.set(k, n); return n; };

const PITCH = 120, N = 11;
/** cloth, chevrons and the bound edge: they never move */
const bed = (() => {
  const v = (x: number, flip: number) => { let d = ""; for (let i = 0, y = STRIP + 14; y < H - STRIP - 20; y += 26, i++) d += `M${f1(x + (i % 2 ? -5 : 5) * flip)} ${y}l${(i % 2 ? 10 : -10) * flip} 18`; return d; };
  const strip = (y: number, c = CLOTH, thread = "#fffaf0") => <g><rect y={y} width={W} height={STRIP} fill={c} /><path d={[34, 50, 66, 82, 98].map((q, j) => along([[j % 2 ? 14 : 0, y + q], [W, y + q]], false, 20, 18)).join("")} {...none} stroke={thread} strokeWidth={4} /></g>;
  return { strip, sides: <g><path d={`M0 ${STRIP}H${SIDE}V${H - STRIP}H0ZM${W - SIDE} ${STRIP}H${W}V${H - STRIP}H${W - SIDE}Z`} fill={CLOTH} /><path d={v(SIDE / 2, 1) + v(W - SIDE / 2, -1)} {...none} stroke={GREEN} strokeWidth={5.4} /></g>,
    edge: <path d={along([[SIDE, STRIP], [W - SIDE, STRIP], [W - SIDE, H - STRIP], [SIDE, H - STRIP]], true, 21, 6)} {...none} stroke={INK} strokeWidth={5} />, pull: <path d={`M${SIDE + 4} ${H - STRIP}V${STRIP + 4}H${W - SIDE}`} {...none} stroke="#3a1a28" strokeWidth={7} opacity={0.2} />,
    teeth: (y: number, a: string, b: string) => <g {...none} strokeWidth={6}><path d={chevrons(0, W, y + 16, 26, 7)} stroke={a} /><path d={chevrons(0, W, y + STRIP - 20, 26, 7)} stroke={b} /></g> };
})();
/** the four baths: anger, fear, grief, joy. A border that has been in one shows its motifs on patches of the undyed cloth */
const BATH: Record<Dye, [string, string, string]> = { madder: ["#b23a34", "#d56a55", "#f6d06a"], indigo: ["#2c3f78", "#5268a8", "#e8c25a"], slate: ["#6d8aa3", "#9db6c6", "#fffaf0"], turmeric: ["#e2a83c", "#f6d47e", "#b23a34"] };
const baths = new Map<string, React.ReactNode>();
const bathOf = (d: Dye, low: boolean): React.ReactNode => { const k = `${d}${+low}`, had = baths.get(k); if (had) return had; const [c, t, tooth] = BATH[d], y = low ? H - STRIP : 0, n = <g>{bed.strip(y, c, t)}{bed.teeth(y, tooth, low ? tooth : "#fffaf0")}</g>; baths.set(k, n); return n; };
const strips = [<g key="t">{bed.strip(0)}{bed.teeth(0, RED, GREEN)}</g>, <g key="b">{bed.strip(H - STRIP)}{bed.teeth(H - STRIP, GREEN, RED)}</g>];

/** a needle, its point at 0,0, going to the right */
export const Needle: React.FC<{ x: number; y: number; rot: number; k?: number }> = ({ x, y, rot, k = 1 }) => <g transform={`translate(${f1(x)} ${f1(y)}) rotate(${f1(rot)}) scale(${k})`}><path d="M0 0L-96 -7Q-116 -9 -118 0Q-116 9 -96 7Z" fill="#dfe3ea" stroke={INK} strokeWidth={4.5} strokeLinejoin="round" /><path d="M-110 0H-92" {...none} stroke={INK} strokeWidth={5} /><path d="M-84 -2.5L-10 0" {...none} stroke="#ffffff" strokeWidth={3} /></g>;

const PLAIN: Edge = { motif: "lotus", does: "flow", t: 0, d: 1, dir: 1 };
export function border(more?: { frame: number; scene: number; own: unknown; faces: FaceBox[] }): React.ReactNode {
  const own = more?.own as Own | null | undefined, e = own?.border ?? PLAIN, frame = more?.frame ?? 0, dur = Math.max(1, now.dur || 120), t = frame / dur, u = clamp((t - e.t) / e.d), on = t >= e.t && t <= e.t + e.d, age = frame - e.t * dur, does = e.does;
  // it goes in small steps, as a hand sews: twelve a second are enough
  const step = Math.floor(frame / 2.5) * 2.5, go = does === "flow" || does === "gate" ? (e.motif === "wheel" ? 3.4 : e.motif === "wave" || e.motif === "fish" ? 1.6 : 0.5) * e.dir * step : 0, slide = ((go % (PITCH * 4)) + PITCH * 4) % (PITCH * 4), who = e.who ? more?.faces.find((f) => f.who === e.who) : more?.faces[0], shut = does === "gate" ? 1 - ease((frame + 6) / 16) : 0;
  const row = (low: boolean) => {
    const y = low ? H - STRIP / 2 - 2 : STRIP / 2 - 2, items: React.ReactNode[] = [], motif: Motif = low && e.motif !== "eye" && e.motif !== "ball" && e.motif !== "wave" ? (e.motif === "lotus" ? "diamond" : "lotus") : e.motif;
    for (let i = -4; i < N; i++) {
      const x = 60 + i * PITCH + slide; if (x < -50 || x > W + 50) continue; let dx = 0, dy = 0, rot = 0, k = 1; const n = i + 4;
      if (does === "echo" && on) dy = -30 * Math.abs(Math.sin(clamp((age - Math.abs(x - 540) / 90) / 9) * Math.PI)) * (low ? 1 : -1) * (low ? 1 : 0.7);
      if (does === "gossip" && on) rot = (n % 2 ? 1 : -1) * 15 * Math.sin(Math.floor(age / 4) * 1.3);
      if (does === "break" && low && t >= e.t) { const w = ease((age - n * 2.2) / 26); dy = -w * (70 + ((n * 97) % 260)); dx = w * e.dir * (((n * 53) % 90) - 20); rot = w * (((n * 71) % 120) - 60) + (w > 0.9 ? 8 * Math.sin(step / 9 + n) : 0); }
      if (does === "unpick" && x > W * (1.05 - ease(u * 1.4) * 0.72)) continue;
      if (does === "count" && x < W * u * 1.1) k = 0.5;
      if (does === "close" && low && x > W - 90 && age < 16) continue;
      items.push(<g key={i} transform={`translate(${f1(x + dx)} ${f1(y + dy)})${rot ? ` rotate(${f1(rot)})` : ""}${k !== 1 ? ` scale(${k})` : motif === "fish" && e.dir < 0 ? " scale(-1 1)" : ""}`}>{e.dye || (e.was && wet < 1) ? <ellipse rx={50} ry={39} fill={CLOTH} stroke={INK} strokeWidth={3} strokeDasharray="10 5" /> : null}{motif === "eye" ? eye(who ? clamp((who.x - x) / 260, -1, 1) : Math.sin(step / 40)) : artOf(motif, n)}</g>);
    }
    // what came undone hangs down as one loose thread
    if (does === "unpick" && u > 0.05) { const x = W * (1.05 - ease(u * 1.4) * 0.72) - 30, s = Math.sin(step / 14) * 14, q = low ? -1 : 1; items.push(<path key="loose" d={`M${f1(x)} ${y}q40 ${20 * q} 60 ${70 * q}q${f1(24 + s)} ${70 * q} ${f1(-10 + s)} ${150 * q}q-30 ${50 * q} ${f1(10 + s)} ${96 * q}`} {...none} stroke={RED} strokeWidth={7} />); }
    return items;
  };
  // the last knot: the needle comes up out of the row and pulls its thread tight
  const knot = does === "close" && age > -4 ? (() => { const a = clamp(age / 16), b = clamp((age - 16) / 10), x = W - 60, y = H - STRIP / 2 - 2, nx = x - 420 * (1 - a) + 60 * b, ny = y - 90 * Math.sin(a * Math.PI) - 130 * b; return <g><path d={b < 1 ? `M${f1(nx - 470)} ${y}Q${f1((nx + x) / 2 - 200)} ${f1(y + 40 * (1 - b))} ${f1(nx - 108)} ${f1(ny)}` : `M${x} ${y}q-26 -30 -8 -44q22 -10 18 14q-10 26 -40 12`} {...none} stroke={RED} strokeWidth={7} />{b < 1 ? <Needle x={nx} y={ny} rot={-50 * b + 20 * Math.cos(a * Math.PI)} /> : null}</g>; })() : null;
  // (it creeps along the cloth from the left in the first third of a second; a row of the hand's own stitches goes before it)
  const wet = e.dye === e.was ? 1 : ease(frame / 11), strip = (low: boolean) => { const d = e.dye, w = e.was; if (wet >= 1) return d ? bathOf(d, low) : strips[+low]; const y = low ? H - STRIP : 0, x = Math.min(W - 1, W * wet); return <g>{d ? bathOf(d, low) : strips[+low]}<svg x={x} y={y} width={W - x} height={STRIP} viewBox={`${x} ${y} ${W - x} ${STRIP}`}>{w ? bathOf(w, low) : strips[+low]}</svg><path d={`M${f1(x)} ${y}V${y + STRIP}`} {...none} stroke={INK} strokeWidth={5} strokeDasharray="14 9" /></g>; };
  return <g>{bed.sides}{bed.pull}{[false, true].map((low) => <g key={+low} transform={shut > 0.001 ? `translate(0 ${f1((low ? -1 : 1) * shut * 560)})` : undefined}>{shut > 0.001 ? <rect x={0} y={low ? H - 4 : -700} width={W} height={704} fill={CLOTH} /> : null}{strip(low)}{row(low)}</g>)}{shut > 0.001 ? null : bed.edge}{knot}</g>;
}
