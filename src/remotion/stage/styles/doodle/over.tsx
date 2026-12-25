import React from "react";
import type { FaceBox } from "../../screenfit";
import { arrowD, BLACK, clamp, crossD, Drawn, f1, Pen, RED, ringD, scrub, type Pt } from "./live";
import { PEN, line } from "./pen";
import { now, type Note, type Own } from "./plan";

/**
 * The pen over the page: it comes while somebody speaks, does one thing to the drawing and goes. Red corrects, blue points, black grows
 * when it gets bad. It writes no words of its own: a question or a cry has the mark that stands in the line itself. Where the story is
 * grave it does nothing but press harder.
 */
const W = 1080, H = 1920;
/** the pen itself would lie on somebody: then only its line is seen */
const covers = (x: number, y: number, rot: number, l: FaceBox[]) => l.some((o) => { const d = rot > 0 ? -0.42 : 0.62, v = clamp(o.y - y, 0, 520); return Math.abs(o.x - (x + d * v)) < o.r * 1.2 + 24 && o.y > y - 20 && o.y < y + 560; });
/** where the red pen has room beside a face, never on it and never on the words */
const beside = (f: FaceBox): { a: Pt; z: Pt } => { const s = f.x > W / 2 ? -1 : 1, x = clamp(f.x + s * f.r * 3.4, 120, W - 120); return { a: [x, Math.max(130, f.y - f.r * 2.3)], z: [f.x + s * f.r * 1.95, f.y - f.r * 0.7] }; };
function mark(n: Note, age: number, faces: FaceBox[], key: string): React.ReactNode {
  const f = faces.find((q) => q.who === n.to) ?? faces.find((q) => q.who === now.lead) ?? faces[0], u = age / 8; if (!f && n.kind !== "measure") return null; /** the hand comes from the side where the face is not */ const pen = (x: number, y: number) => (age < 9 && !covers(x, y, f && f.x > x ? 24 : -32, faces) ? <Pen x={x} y={y} c="red" rot={f && f.x > x ? 24 : -32} /> : null);
  switch (n.kind) {
    case "arrow": { if (now.bare) return null; const { a, z } = beside(f); if (faces.some((o) => o !== f && (Math.hypot(o.x - z[0], o.y - z[1]) < o.r * 1.7 || Math.hypot(o.x - a[0], o.y - a[1]) < o.r * 1.7))) return null; const q = arrowD(a, z, f.x > W / 2 ? 0.2 : -0.2); return <g key={key}><Drawn d={q.d} u={u} w={9} c={RED} /><Drawn d={q.head} u={(age - 6) / 3} w={9} c={RED} />{pen(a[0] + (z[0] - a[0]) * clamp(u), a[1] + (z[1] - a[1]) * clamp(u))}</g>; }
    case "ring": case "underline": { const q = -2 + clamp(u) * 6.9; return <g key={key}><Drawn d={ringD(f.x, f.y - f.r * 0.1, f.r * 1.75, f.r * 1.75)} u={u} w={9} c={RED} />{pen(f.x + Math.cos(q) * f.r * 1.75, f.y + Math.sin(q) * f.r * 1.75)}</g>; }
    case "cross": { if (!now.map) return null; const { a } = beside(f); return <g key={key}><Drawn d={crossD(a[0], a[1], 44)} u={u} w={13} c={RED} />{pen(a[0] + 44, a[1] + 44)}</g>; }
    case "tick": { const { a } = beside(f); return <g key={key}><Drawn d={`M${f1(a[0] - 50)} ${f1(a[1])}L${f1(a[0] - 12)} ${f1(a[1] + 46)}L${f1(a[0] + 70)} ${f1(a[1] - 62)}`} u={u} w={14} c={RED} />{pen(a[0] - 50 + 120 * clamp(u), a[1])}</g>; }
    case "vs": { const l = [...faces].sort((a, b) => b.r - a.r).slice(0, 2); if (l.length < 2) return null; const x = (l[0].x + l[1].x) / 2, y = Math.min(l[0].y, l[1].y) - l[0].r * 2; return <Drawn key={key} d={`M${f1(x + 24)} ${f1(y - 80)}L${f1(x - 34)} ${f1(y + 6)}L${f1(x + 26)} ${f1(y - 8)}L${f1(x - 24)} ${f1(y + 84)}`} u={u} w={11} c={RED} />; }
    case "measure": return <g key={key}><Drawn d={`M1010 1420V520M976 520H1044M976 1420H1044${[1, 2, 3, 4, 5, 6, 7].map((k) => `M990 ${1420 - k * 112}H1030`).join("")}`} u={age / 22} w={8} c={RED} />{age < 20 ? <Pen x={1010} y={1420 - 900 * clamp(age / 16)} c="red" k={0.8} rot={-64} /> : null}</g>;
  }
}
/** what he scrawls in the lower margin while they talk: one more stroke for every beat, another thing on every page */
const IDLE: string[][] = [
  ["M0 0q30 -60 60 0t60 0t60 0t60 0", "M8 34q28 -40 56 0t56 0t56 0t56 0"], ["M40 10m-30 0a30 30 0 1 0 60 0a30 30 0 1 0 -60 0", "M40 -34V-54M84 10H104M40 54V74M-4 10H-24M72 -22L86 -36M72 42L86 56M8 42L-6 56M8 -22L-6 -36"],
  ["M0 40L30 -40L60 40ZM76 40L106 -40L136 40Z", "M8 36L36 -20M20 38L46 0M84 36L112 -20M96 38L122 0"], ["M0 -40V40M26 -40V40M52 -40V40M78 -40V40", "M-16 26L98 -22"], ["M60 0c0 -14 -20 -14 -22 2c-2 24 36 26 42 0c6 -36 -46 -44 -62 -10c-14 44 48 66 78 32", "M130 -30l40 40M170 -30l-40 40M130 40h44v-44"],
];
export function over(_dark: boolean, more?: { frame: number; scene: number; own: unknown; faces: FaceBox[] }): React.ReactNode {
  const own = more?.own as Own | null | undefined, dur = now.dur; if (!more || !own || !dur || now.hush) return null; const { frame, scene } = more, faces = more.faces.filter((f) => f.r > 22 && f.x > 0 && f.x < W && f.y > 0 && f.y < H), out: React.ReactNode[] = [];
  const p = own.pics.findLast((q) => q.t * dur <= frame + 1e-6) ?? own.pics[0]; if (!p) return null;
  for (const [i, n] of p.notes.entries()) { const age = frame - Math.round(n.t * dur) + 1; if (age > 0) out.push(mark(n, age, faces, `n${i}`)); }
  // black that comes in from one side, stroke by stroke, and stays: it never lies on a face
  if (p.lay === "scribble") { const s0 = own.pics.find((q) => q.lay === "scribble")!, u = clamp((frame - s0.t * dur + 6) / Math.max(20, dur * (1 - s0.t))), left = Math.min(...faces.map((f) => f.x - f.r * 1.6), W) , right = W - Math.max(...faces.map((f) => f.x + f.r * 1.6), 0), side = left >= right ? 0 : 1, room = clamp(Math.max(left, right) - 20, 70, 420), w = room * (0.35 + 0.65 * u), x0 = side ? W - w : -30, x1 = side ? W + 30 : w; out.push(<g key="bl"><Drawn d={scrub(x0, -20, x1, 1440 * (0.4 + 0.6 * u), 46, 1)} u={0.3 + 0.7 * u} w={15} c={BLACK} /><Drawn d={scrub(side ? x0 + w * 0.35 : x0, 0, side ? x1 : x1 - w * 0.35, 1300 * (0.4 + 0.6 * u), 38, 4)} u={u} w={20} c={BLACK} /><Drawn d={`M-20 60H${W + 20}M-20 26H${W + 20}M-20 96H${f1(W * 0.7)}`} u={u} w={19} c={BLACK} /></g>); }
  // the mark of the line itself, pressed twice, beside whoever says it
  const f = faces.find((q) => q.who === now.lead); if (own.punct && f && !own.grave && !p.notes.length && f.r > 40) { const age = frame - Math.round(dur * 0.55); if (age > 0) { const { a } = beside(f), x = a[0], y = Math.max(f.y - f.r * 0.6, 330), k = clamp(f.r / 90, 0.7, 1.5), P = (d: string) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_m, q, r) => `${f1(x + Number(q) * k)} ${f1(y + Number(r) * k)}`); out.push(<g key="pt"><Drawn d={P(own.punct === "?" ? "M-34 -60C-30 -110 44 -108 40 -52C36 -14 0 -14 0 34" : "M6 -104L0 30")} u={age / 7} w={15 * k} c={own.punct === "?" ? PEN : RED} />{age > 7 ? <path d={P("M0 74L0.5 74")} {...line(19 * k, own.punct === "?" ? PEN : RED)} /> : null}{age < 9 && !covers(x, y, f.x > x ? 24 : -32, faces) ? <Pen x={x} y={y + 30 * clamp(age / 7) * k} c={own.punct === "?" ? "blue" : "red"} rot={f.x > x ? 24 : -32} /> : null}</g>); } }
  // idle scrawls, only in long scenes that are not grave
  if (!own.grave && !own.tense && !now.world && dur > 110 && p.lay !== "whole" && p.lay !== "stand") { const l = IDLE[(scene + own.page) % IDLE.length], x = scene % 2 ? 150 : 780; out.push(<g key="id" transform={`translate(${x} 1812)`} opacity={0.85}>{l.map((d, i) => <Drawn key={i} d={d} u={(frame - dur * (0.3 + i * 0.32)) / 16} w={5.4} c={i ? RED : PEN} />)}</g>); }
  return out.length ? <g>{out}</g> : null;
}
