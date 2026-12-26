import React from "react";
import type { LimbNow, P2, Recipe } from "../../../recipe";
import { whoIs } from "../../../recipe/build/who";
import type { ActorDraw } from "../../rig";
import { alone, Held, WornOn, figureAt, seenOnly, hatchIn, scan, scribbleIn, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
import { PAPER, PEN, line, skinTone, tone } from "./pen";

/**
 * Dolls, as they are drawn in the back of a school notebook: a big round head, a body that is one shape of cloth, arms and
 * legs that are one line of ballpoint with marker inside. The recipe says who it is (hair, beard, glasses, clothes and their
 * colours), the acting says what they do, and the face is five strokes that do all the feeling: two dots, two brows, a mouth.
 * Animals and machines keep the outline of their own body, in the same pen.
 */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** the same pen for everybody; a child is drawn a little lighter */
export const penFor = (tall: number) => clamp(2.3 + tall * 0.0056, 2.8, 6.4);
/** a path in units of the head (or the hand), at its size: `kx` < 0 mirrors it */
const size = (d: string, kx: number, ky = Math.abs(kx)) => { let i = 0; return d.replace(/-?\d*\.?\d+/g, (v) => f1(Number(v) * (i++ % 2 ? ky : kx)) + " "); };
const edge = (w: number) => ({ stroke: PEN, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" }) as const;
const alive = (r: Region) => /^(?:skin|fur|feather|scale)$/.test(r.part.mat);
const dye = (r: Region): string => (alive(r) ? skinTone(r.part.color) : tone(r.part.color).fill ?? PAPER);

/** stripes, checks and dots of a cloth: one path, never a shape for each dot */
function pattern(r: Region, w: number): React.ReactNode {
  const k = r.part.pattern; if (!k || k === "none" || r.size < 40) return null;
  const { x, y, rot } = r.grain, gap = Math.max(15, r.size * 0.15), t = tone(r.part.color2), col = r.part.color2 ? (t.dark === 2 ? PEN : t.fill ?? PAPER) : PEN, run = (a: number, g: number) => scan(r.line, a, g, x, y).map(([p, q]) => `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`).join("");
  if (k === "dots" || k === "flowers" || k === "patches") return <path d={run(rot + 90, gap)} {...line(gap * 0.3, col)} strokeDasharray={`0.1 ${f1(gap)}`} />;
  if (k === "checks") return <path d={run(rot, gap) + run(rot + 90, gap)} {...line(w * 0.6, col)} />;
  return <path d={run(rot, gap)} {...line(w * 1.15, col)} />;
}
/** a trunk, a skirt, a tail, an animal: its outline once, what is worn as flat marker inside it, one bunch of hatching */
function lump(g: FigGroup, w: number, tall: number): React.ReactNode {
  const seen = g.regions.filter((r) => !r.behind), base = seen.reduce<Region | null>((m, r) => (!m || r.size * (r.part.layer ? 1.15 : 1) > m.size ? r : m), null), worn = seen.filter((r) => !alive(r) && !r.mark).sort((a, b) => b.size - a.size)[0], under = worn && worn.size > base!?.size * 0.55 ? worn : base, rest = seen.filter((r) => r.part.what !== "glasses" && !(alive(r) && r.part.what === "body" && r.size > (worn?.size ?? 0) * 0.8 && under === worn)); if (!base || !under) return null;
  const dark = rest.filter((r) => !alive(r) && tone(r.part.color).dark === 2 && r.size > 30).slice(0, 2);
  return <g>
    {g.regions.filter((r) => r.behind).slice(0, 2).map((r) => <path key={`b${r.key}`} d={r.d} fill={dye(r)} {...edge(w)} />)}
    <path d={g.d} fill={dye(under)} fillRule="evenodd" />
    {rest.map((r) => <path key={r.key} d={r.d} fill={dye(r)} fillRule="evenodd" {...(r.mark || r.size < 26 ? {} : edge(w * 0.62))} />)}
    {dark.map((r) => <path key={`d${r.key}`} d={scribbleIn(r.line, { angle: r.grain.rot + 38, gap: 11, x: r.grain.x, y: r.grain.y, inset: w })} {...line(3.4)} opacity={0.72} />)}
    {seen.map((r) => <React.Fragment key={`p${r.key}`}>{pattern(r, w)}</React.Fragment>)}
    {g.stain ? <Blot {...g.stain} /> : null}
    {tall > 150 && !dark.length && g.kind !== "tail" ? <path d={hatchIn(g.line, { angle: 42, gap: 12, deep: Math.min(30, tall * 0.05), x: base.grain.x, y: base.grain.y, inset: 1, skip: g.joint })} {...line(w * 0.42)} opacity={0.55} /> : null}
    <path d={g.inkD} {...line(w)} />
  </g>;
}

// ───────────── arms and legs: one stroke in the pen, one in the marker ─────────────
const on = (p: P2[], u: number): P2 => { const [a, b, c] = p, v = 1 - u; return [v * v * a[0] + 2 * u * v * b[0] + u * u * c[0], v * v * a[1] + 2 * u * v * b[1] + u * u * c[1]]; };
const curve = (p: P2[], u = 1): string => { const z = on(p, u), b: P2 = [p[0][0] + (p[1][0] - p[0][0]) * u, p[0][1] + (p[1][1] - p[0][1]) * u]; return `M${f1(p[0][0])} ${f1(p[0][1])}Q${f1(b[0])} ${f1(b[1])} ${f1(z[0])} ${f1(z[1])}`; };
const FOOT = "M-0.75 0.1C-0.8 -0.9 0.5 -1 0.8 -0.72C1.7 -0.86 2.4 -0.4 2.25 0.3Q2.2 0.62 1.7 0.62L-0.5 0.6Q-0.75 0.5 -0.75 0.1Z";
type Head = { x: number; y: number; r: number };
function limb(g: FigGroup, q: LimbNow, fig: Fig, w: number, head: Head | null, n: FigNow): React.ReactNode {
  const p = q.points.map((v) => fig.atOf(g.name, v)), leg = q.limb.use === "leg", H = fig.body.H * fig.px, wd = H * (leg ? 0.058 : 0.047), a = p[0], z = [...p[p.length - 1]] as P2, m = p.length > 2 ? p[1] : ([(a[0] + z[0]) / 2, (a[1] + z[1]) / 2] as P2);
  const busy = g.held.length > 0 || (n.reach ?? []).some((c) => c.k > 0.02);
  // an empty hand never covers an eye: it stops at the edge of the face
  if (!leg && head && !busy) { const dx = z[0] - head.x || 1, dy = z[1] - head.y, l = Math.hypot(dx, dy) || 1, k = head.r * 1.12; if (l < k) { z[0] = head.x + (dx / l) * k; z[1] = head.y + (dy / l) * k; } }
  // through the elbow, and a straight one is drawn straight; an arm that is held up goes round the head, not over the face
  const c: P2 = [2 * m[0] - (a[0] + z[0]) / 2, 2 * m[1] - (a[1] + z[1]) / 2], pts = [a, c, z];
  if (!leg && head && z[1] < head.y - head.r * 0.5) { const b = on(pts, 0.55), s = Math.sign((a[0] - head.x) * 0.6 + (z[0] - head.x) + 0.001), gap = head.r * 1.3 - s * (b[0] - head.x); if (gap > 0 && b[1] > head.y - head.r * 1.3) { c[0] += s * gap * 2; if (s * (z[0] - head.x) < head.r * 0.5 && !busy) z[0] = head.x + s * head.r * 0.5; } }
  const cloth = g.regions.filter((r) => /^(?:sleeve|leg-cloth|garment)$/.test(r.part.what) && !r.behind).sort((s, t) => t.size - s.size)[0], skinR = g.regions.find((r) => alive(r)), skin = skinR ? dye(skinR) : skinTone(q.limb.color), shoe = g.regions.find((r) => !alive(r) && r !== cloth && r.part.what === "garment");
  // how far down the cloth reaches
  let cover = 0; if (cloth) { const long = Math.hypot(m[0] - a[0], m[1] - a[1]) + Math.hypot(z[0] - m[0], z[1] - m[1]) || 1; let near = Infinity; for (const l of cloth.line) for (const v of l) { const e = Math.hypot(v[0] - p[p.length - 1][0], v[1] - p[p.length - 1][1]); if (e < near) near = e; } cover = clamp(1 - near / long, 0.2, 1); if (cover > 0.8) cover = 1; }
  if (leg) { const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; pts[0] = [a[0] - ((c[0] - a[0]) / l) * wd * 1.1, a[1] - ((c[1] - a[1]) / l) * wd * 1.1]; }
  const d = curve(pts), col = cloth ? tone(cloth.part.color) : null, sleeve = col ? (col.dark === 2 ? "#7080c4" : col.fill ?? PAPER) : skin, dir = Math.sign((fig.eyes[0]?.[0] ?? fig.head.x + 1) + (fig.eyes[1]?.[0] ?? fig.head.x + 1) - 2 * fig.head.x) || 1, end = Math.atan2(z[1] - c[1], z[0] - c[0]);
  const flat = leg && Math.sin(end) > 0.3, turn = leg ? (flat ? 0 : (end * 180) / Math.PI - 90) : 0, up = !leg && !g.held.length && z[1] < a[1] - H * 0.02;
  const fingers = up ? [-0.75, -0.1, 0.55].map((k) => `M${f1(z[0])} ${f1(z[1])}l${f1(Math.cos(end + k) * wd * 1.5)} ${f1(Math.sin(end + k) * wd * 1.5)}`).join("") : `M${f1(z[0])} ${f1(z[1])}l${f1(Math.cos(end - 0.9 * dir) * wd * 1.05)} ${f1(Math.sin(end - 0.9 * dir) * wd * 1.05)}`, point = g.finger;
  /** a thigh that lies flat ends in the open, not inside the body */ const cap = !leg || Math.abs(c[0] - a[0]) > Math.abs(c[1] - a[1]) * 0.8 ? "round" as const : "butt" as const;
  return <g>
    {leg ? <path d={size(FOOT, wd * 0.82 * dir, wd * 0.95)} transform={`translate(${f1(z[0])} ${f1(z[1])})${turn ? ` rotate(${f1(turn)})` : ""}`} fill={shoe ? dye(shoe) : cover === 1 ? "#d3a06c" : skin} {...edge(w)} /> : null}
    <path d={d} {...line(wd + w * 2)} strokeLinecap={cap} />
    <path d={d} {...line(wd, cover === 1 ? sleeve : skin)} />
    {cover > 0 && cover < 1 ? <>{leg && cap === "round" ? <><circle cx={f1(pts[0][0])} cy={f1(pts[0][1])} r={f1(wd * 0.66 + w * 0.85)} fill={PEN} /><circle cx={f1(pts[0][0])} cy={f1(pts[0][1])} r={f1(wd * 0.66)} fill={sleeve} /></> : null}<path d={curve(pts, cover)} {...line(wd * 1.32 + w * 1.7)} strokeLinecap="butt" /><path d={curve(pts, cover * 0.96)} {...line(wd * 1.32, sleeve)} strokeLinecap="butt" /></> : null}
    {leg ? null : <><Held of={g} />
      {point ? <path d={`M${f1(z[0])} ${f1(z[1])}l${f1(Math.sin((point.rot * Math.PI) / 180) * wd * 2)} ${f1(-Math.cos((point.rot * Math.PI) / 180) * wd * 2)}`} {...line(wd * 0.55 + w * 1.6)} /> : <path d={fingers} {...line(wd * 0.5 + w * 1.6)} />}
      <circle cx={f1(z[0])} cy={f1(z[1])} r={f1(wd * 0.74)} fill={skin} {...edge(w)} />
      {point ? <path d={`M${f1(z[0])} ${f1(z[1])}l${f1(Math.sin((point.rot * Math.PI) / 180) * wd * 2)} ${f1(-Math.cos((point.rot * Math.PI) / 180) * wd * 2)}`} {...line(wd * 0.55, skin)} /> : <path d={fingers} {...line(wd * 0.5, skin)} />}</>}
    <WornOn of={g} />
  </g>;
}

// ───────────── the head ─────────────
const zig = (x0: number, x1: number, y0: number, y1: number, n: number, h: number) => { let d = `M${f1(x0)} ${f1(y0)}`; for (let i = 1; i <= n; i++) { const u = i / n; d += `L${f1(x0 + (x1 - x0) * u)} ${f1(y0 + (y1 - y0) * u + (i % 2 ? -h : h * 0.8))}`; } return d; };
/** what hangs behind the head */
const BEHIND: Record<string, string> = {
  long: "M-1 -0.4C-1.36 0.3 -1.12 1 -1.34 1.74L-1.02 1.52L-0.92 1.9L-0.6 1.46Q0 1.24 0.58 1.46L0.8 1.84L0.92 1.44L1.2 1.62C1.06 1 1.22 0.2 0.95 -0.5Z", bob: "M-1 -0.4C-1.45 0.2 -1.35 0.8 -1.2 1.05Q-0.6 1.2 0 1Q0.6 1.2 1.12 1C1.25 0.6 1.3 0 0.95 -0.5Z", locs: "M-1 -0.4C-1.5 0.4 -1.4 1.1 -1.3 1.5L-1.05 1.2L-0.85 1.6L-0.5 1.2L0 1.5L0.5 1.2L0.9 1.5L1.1 1.2C1.3 0.8 1.3 0.1 0.95 -0.5Z",
  bun: "M-0.72 -0.7C-0.95 -1.35 -1.75 -1.1 -1.6 -0.55C-1.5 -0.05 -0.9 -0.1 -0.8 -0.4Z", ponytail: "M-0.8 -0.75C-1.6 -1.25 -2.1 -0.3 -1.75 0.75Q-1.45 0.3 -1.15 0.2Q-1.35 -0.2 -0.85 -0.3Z", braid: "M-0.85 -0.4C-1.5 -0.3 -1.6 0.3 -1.35 0.6C-1.65 0.9 -1.5 1.2 -1.3 1.3L-1.45 1.75L-1.05 1.7L-1.05 1.25C-0.85 1 -0.9 0.8 -1 0.6C-0.8 0.3 -0.8 0 -0.75 -0.2Z",
};
/** what grows on top, each its own silhouette: [outline, the few strokes in it]. One look at the head says who it is */
type Top = readonly [d: string, strokes: string];
const COMBED = "M-0.92 -0.36Q-0.82 -0.92 -0.2 -1.1M-0.66 -0.56Q-0.44 -0.9 0.16 -1.02M-0.3 -0.76Q0 -0.94 0.5 -0.94M0.2 -0.76Q0.5 -0.84 0.8 -0.72";
const TOPS = {
  cap: ["M-1.04 -0.02C-1.14 -1.38 0.94 -1.46 0.97 -0.44Q0.5 -0.72 0.1 -0.62Q-0.5 -0.6 -0.66 -0.3Q-0.86 -0.26 -1.04 -0.02Z", COMBED],
  quiff: ["M-1.03 0C-1.12 -0.9 -0.7 -1.2 -0.2 -1.2C0.06 -1.62 0.95 -1.68 1.22 -1.16C1.26 -0.9 1.05 -0.78 0.95 -0.55Q0.5 -0.86 0.05 -0.74Q-0.55 -0.62 -0.7 -0.25Q-0.88 -0.2 -1.03 0Z", "M-0.88 -0.4Q-0.76 -0.9 -0.3 -1.04M-0.2 -0.86Q0.2 -1.42 0.9 -1.34M0.12 -0.86Q0.5 -1.22 1.04 -1.1M0.5 -0.88Q0.74 -1 1 -0.88"],
  bowl: ["M-1.07 0.16C-1.24 -1.42 1.02 -1.5 1.04 -0.34Q0.6 -0.46 0.3 -0.44Q-0.3 -0.44 -0.66 -0.36Q-0.82 -0.1 -1.07 0.16Z", "M-0.86 -0.16Q-0.86 -0.8 -0.1 -1.16M-0.42 -0.5Q-0.4 -0.86 -0.02 -1.16M0.06 -0.52Q0.1 -0.86 0.04 -1.14M0.48 -0.54Q0.46 -0.86 0.14 -1.14M0.84 -0.5Q0.76 -0.9 0.24 -1.16"],
  tousle: ["M-1.04 0C-1.25 -0.5 -1.2 -0.9 -0.95 -1L-1.08 -1.27L-0.6 -1.18L-0.45 -1.48L-0.1 -1.22L0.3 -1.46L0.45 -1.13L0.88 -1.14L0.8 -0.86L1 -0.48Q0.75 -0.6 0.62 -0.74L0.4 -0.5L0.15 -0.74L-0.15 -0.5L-0.35 -0.7Q-0.6 -0.5 -0.7 -0.25Q-0.9 -0.2 -1.04 0Z", "M-0.86 -0.4L-0.8 -0.86M-0.5 -0.7L-0.52 -1.06M0 -0.76L-0.02 -1.08M0.5 -0.74L0.4 -1.02"],
  crop: ["M-1.02 -0.08C-1.07 -1.2 0.96 -1.28 0.98 -0.52Q0.5 -0.88 0.1 -0.82Q-0.5 -0.78 -0.68 -0.36Q-0.86 -0.3 -1.02 -0.08Z", "M-0.9 -0.34L-0.88 -0.42M-0.78 -0.6L-0.74 -0.68M-0.54 -0.82L-0.48 -0.88M-0.2 -0.94L-0.12 -0.98M0.16 -0.96L0.24 -0.96M0.5 -0.92L0.58 -0.9"],
  back: ["M-1.04 0.14C-1.18 -0.72 -0.92 -1.16 -0.36 -1.2C0.02 -1.24 0.32 -1.16 0.38 -1.04Q-0.1 -1.05 -0.36 -0.8Q-0.6 -0.5 -0.68 -0.16Q-0.88 -0.06 -1.04 0.14Z", "M-0.9 -0.2Q-0.86 -0.8 -0.3 -1.08M-0.76 -0.34Q-0.66 -0.76 -0.18 -1"],
  curls: ["M-1.05 0.1C-1.5 -0.2 -1.45 -0.6 -1.2 -0.7C-1.3 -1.2 -0.8 -1.3 -0.6 -1.2C-0.4 -1.6 0.2 -1.55 0.3 -1.25C0.7 -1.5 1.1 -1.1 0.96 -0.8C1.25 -0.7 1.2 -0.4 1 -0.38Q0.7 -0.7 0.4 -0.55Q0.1 -0.75 -0.2 -0.55Q-0.5 -0.65 -0.65 -0.3Q-0.9 -0.2 -1.05 0.1Z", "M-1.16 -0.26C-1.3 -0.5 -0.96 -0.62 -0.92 -0.42C-0.9 -0.28 -1.06 -0.24 -1.08 -0.36M-0.86 -0.86C-1 -1.1 -0.62 -1.2 -0.6 -0.98C-0.58 -0.84 -0.76 -0.82 -0.76 -0.94M-0.24 -1.04C-0.36 -1.3 0.06 -1.36 0.06 -1.12C0.06 -0.98 -0.12 -0.98 -0.1 -1.1M0.36 -0.84C0.26 -1.06 0.64 -1.12 0.64 -0.9C0.64 -0.78 0.48 -0.76 0.48 -0.88M-0.46 -0.66C-0.52 -0.84 -0.24 -0.86 -0.24 -0.72"],
  spikes: ["M-1.04 0L-1.35 -0.55L-1 -0.55L-1.1 -1.15L-0.62 -0.95L-0.4 -1.55L-0.05 -1.08L0.4 -1.5L0.5 -1L1.05 -1.05L0.97 -0.44L0.55 -0.66L0.3 -0.45L0 -0.68L-0.3 -0.45L-0.66 -0.35Z", "M-0.84 -0.44L-0.94 -0.82M-0.42 -0.7L-0.4 -1.16M0.06 -0.82L0.26 -1.18M0.56 -0.76L0.8 -0.92"],
  tuft: ["M-1.05 0.25C-1.35 0 -1.3 -0.5 -0.98 -0.55Q-0.8 -0.2 -0.84 0.2Z", "M-1.1 0L-1.02 -0.34M-0.98 0.08L-0.9 -0.2"],
  part: ["M-1.03 -0.05C-1.12 -1.36 0.95 -1.42 0.97 -0.4Q0.1 -0.5 -0.34 -0.92Q-0.5 -0.35 -1.03 -0.05Z", "M-0.3 -0.98Q0.3 -0.94 0.78 -0.6M-0.2 -1.1Q0.4 -1.12 0.84 -0.78M-0.42 -0.92Q-0.6 -0.5 -0.9 -0.26M-0.5 -1.02Q-0.82 -0.8 -0.92 -0.44"],
} as const satisfies Record<string, Top>;
/** the outlines of a head: a child's is a ball, a grown-up has a jaw, an old one has jowls */
const BALL = "M-1.02 0C-1 -1.2 1 -1.25 1.04 0C1.02 1.12 -1 1.16 -1.02 0Z", JOWL = "M-1 -0.1C-1 -1.2 1 -1.22 1 -0.15C0.98 0.1 1.13 0.4 1.05 0.78C0.95 1.12 0.6 1.3 0.15 1.27C-0.4 1.3 -0.92 1.12 -1 0.6Z";
const JAWS = ["M-1 -0.1C-1 -1.22 1 -1.26 1.02 -0.1C1.02 0.75 0.6 1.3 0.1 1.3C-0.45 1.3 -1 0.8 -1 -0.1Z", "M-1 -0.1C-1 -1.22 1 -1.24 1.02 -0.1L1.01 0.62C0.98 1.12 0.6 1.22 0.1 1.22C-0.5 1.22 -0.96 1.1 -0.98 0.6Z", "M-0.98 -0.14C-0.98 -1.24 0.98 -1.26 1 -0.14C1.02 0.7 0.72 1.42 0.2 1.42C-0.3 1.42 -0.96 0.86 -0.98 -0.14Z"], FINE = "M-1 -0.1C-1 -1.22 1 -1.25 1.02 -0.1C1.02 0.65 0.5 1.3 0.2 1.3C-0.2 1.3 -1 0.75 -1 -0.1Z";
type Look = { top: Top | null; skull: string; child: boolean; old: boolean; she: boolean; /** the hair in the pen: filled in, hatched over, or its own marker */ fill: string; stroke: string; white: boolean; nose: number };
const looks = new WeakMap<Recipe, Look>();
/** who this is, as he remembers them: the recipe's words first, and where it says no more than "short dark hair" one of several ways to draw that */
function lookOf(rc: Recipe): Look {
  const had = looks.get(rc); if (had) return had; const who = whoIs(rc), lim = (rc.build as { limits?: { shoulderF?: readonly number[] } } | undefined)?.limits?.shoulderF?.[1], old = lim !== undefined ? lim === 135 : who.age === "old", child = rc.heads < 2.9, she = who.sex === "f", st = rc.hair.style, sd = Math.abs(Math.floor((rc.seed ?? 1) * 7919 + rc.says.length * 31 + rc.colors.skin.charCodeAt(2) * 3)), t = tone(rc.hair.color), white = t.dark === 0 && !t.fill;
  const plain: Top[] = child ? [TOPS.bowl, TOPS.tousle, TOPS.cap, TOPS.quiff] : [TOPS.cap, TOPS.quiff, TOPS.part, TOPS.crop, TOPS.tousle];
  const top: Top | null = st === "bald" || st === "none" ? null : st === "fringe-bald" ? TOPS.tuft : /^(?:curly|afro|locs)$/.test(st) ? TOPS.curls : st === "mop" ? TOPS.tousle : st === "spiky" ? TOPS.spikes : st === "side-part" ? TOPS.part : st === "long" || st === "bob" ? (sd % 3 ? TOPS.part : TOPS.bowl) : st === "bun" || st === "braid" || st === "ponytail" ? TOPS.cap : old && !she ? TOPS.back : st === "crop" ? TOPS.crop : plain[sd % plain.length];
  const dark = t.dark === 2, way = /^(?:long|bob|locs|braid|ponytail)$/.test(st) ? (sd % 2) * 2 : sd % 3, fill = white ? PAPER : dark ? (way === 0 ? "#40509a" : way === 1 ? "#7f8dc9" : "#5a4a5e") : t.fill ?? PAPER, stroke = white ? "#6275b8" : dark && way !== 1 ? "#b9c3ea" : PEN;
  const out: Look = { top, skull: child ? BALL : old ? JOWL : she ? FINE : JAWS[sd % 3], child, old, she, fill, stroke, white, nose: child ? 0 : old ? 1.5 : she ? 0.6 : 0.85 + (sd % 5) * 0.12 }; looks.set(rc, out); return out;
}
const COVER = "M-1.1 1.35C-1.7 -0.2 -1.3 -1.55 0 -1.55C1.25 -1.55 1.45 -0.6 1.22 0.1C1.15 0.6 1.05 1 0.75 1.35Q-0.2 1.75 -1.1 1.35ZM-0.35 0.88Q0.3 1.12 0.84 0.72C1.15 0.1 1.05 -0.66 0.56 -0.82Q-0.1 -1 -0.56 -0.62C-0.86 -0.2 -0.75 0.6 -0.35 0.88Z";
const COVERED = /hijab|scarf|veil|orna|dupatta|shawl|ghomta|anchal|sari|saree|cover|হিজাব|ওড়না|আঁচল|ঘোমটা/i;
/** a cap or a helmet that lies over the eyes, because the head it was made for is turned further away than his dolls ever are */
const hides = (q: Region, fig: Fig): boolean => { const e = fig.eyes; if (!e.length || q.part.what === "glasses") return false; const x = e.reduce((s, p) => s + p[0], 0) / e.length, y = e.reduce((s, p) => s + p[1], 0) / e.length + fig.head.r * 0.12; let on = false; for (const l of q.line) for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i][1] > y !== l[j][1] > y && x < ((l[j][0] - l[i][0]) * (y - l[i][1])) / (l[j][1] - l[i][1]) + l[i][0]) on = !on; return on; };
function head(g: FigGroup, fig: Fig, n: FigNow, w0: number): React.ReactNode {
  const rc = fig.body.recipe, F = fig.frame.face, r = fig.head.r * 1.04, w = Math.min(w0, r * 0.1), rad = (fig.head.rot * Math.PI) / 180, co = Math.cos(rad), si = Math.sin(rad), into = (p: P2): P2 => { const x = p[0] - fig.head.x, y = p[1] - fig.head.y; return [(x * co + y * si) / r, (-x * si + y * co) / r]; };
  const eyes = fig.eyes.map(into), ex0 = eyes.length ? eyes.reduce((s, e) => s + e[0], 0) / eyes.length : 0.3, dir = ex0 < -0.02 ? -1 : 1, ex = clamp(Math.abs(ex0), 0.12, 0.36), ey = clamp(eyes.length ? eyes.reduce((s, e) => s + e[1], 0) / eyes.length : 0.05, -0.02, 0.2), S = r * dir, X = (v: number) => f1(v * S), Y = (v: number) => f1(v * r);
  const skin = skinTone(rc.colors.skin), style = rc.hair.style, { top, skull, child, old, she, fill: hair, stroke: lock, white, nose } = lookOf(rc);
  const hats = g.regions.filter((q) => !alive(q) && q.part.mat !== "hair" && !/^(?:hair|beard|nose|ear|head|glasses|extra|mark)$/.test(q.part.what) && q.size > r * 0.3), veil = hats.find((q) => COVERED.test(`${q.part.id ?? ""} ${rc.garments.find((c) => c.color === q.part.color && (c.slot === "head" || c.slot === "drape"))?.what ?? ""}`)), hat = veil ? [] : hats;
  const back = veil ? undefined : BEHIND[style], mood = n.a.mood, glad = F.smile > 0.25, sly = F.skew > 0.5 && F.smile > 0, sick = F.skew > 0.5 && F.smile < 0, arch = F.arch > 0.5, cross = !sly && !sick && (F.brow > 0.35 && F.smile < 0.2 || mood === "angry"), low = !sick && mood === "sad" || F.feel === "tired", scare = F.wide > 1.18, eyeW = child ? 0.22 : old ? 0.14 : 0.17;
  const e = 0.32, lid = F.lid > 0.72 || sick, big = scare ? 0.24 : 0, lx = clamp(F.look[0], -1, 1) * 0.05 * dir, ly = -clamp(F.look[1], -1, 1) * 0.05, at = [ex - e, ex + e * 0.94], brow = clamp(F.brow * 1.25 + (cross ? 0.35 : low ? -0.55 : scare ? -0.5 : 0), -1.1, 1.1), lift = clamp(F.raise, -1, 1) * 0.1 + (scare ? 0.16 : 0), my = child ? 0.5 : old ? 0.66 : 0.62, open = sick ? 0 : F.open;
  const eyeD = at.map((x) => (lid || arch ? `M${X(x - 0.13)} ${Y(ey + (lid ? 0 : 0.05))}Q${X(x)} ${Y(ey + (lid ? 0.12 : -0.14))} ${X(x + 0.13)} ${Y(ey + (lid ? 0 : 0.05))}` : `M${X(x + lx)} ${Y(ey + ly - 0.045)}V${Y(ey + ly + 0.045)}`)).join("");
  const browD = at.map((x, i) => { const s = i ? -1 : 1, y = ey - 0.36 - lift - (F.skew > 0.5 && i ? 0.16 : 0); return `M${X(x - 0.17)} ${Y(y - s * brow * 0.13)}Q${X(x)} ${Y(y - (cross ? 0 : 0.06))} ${X(x + 0.17)} ${Y(y + s * brow * 0.13)}`; }).join("");
  const smile = clamp(F.smile + (low ? -0.4 : cross ? -0.35 : 0), -1, 1), mw = 0.27 * clamp(F.stretch || 1, 0.6, 1.5), said = open > 0.12;
  const mouth = said ? (scare && !glad ? `M${X(ex)} ${Y(my - 0.12 - open * 0.1)}C${X(ex + 0.2)} ${Y(my - 0.12 - open * 0.1)} ${X(ex + 0.2)} ${Y(my + 0.14 + open * 0.2)} ${X(ex)} ${Y(my + 0.14 + open * 0.2)}C${X(ex - 0.2)} ${Y(my + 0.14 + open * 0.2)} ${X(ex - 0.2)} ${Y(my - 0.12 - open * 0.1)} ${X(ex)} ${Y(my - 0.12 - open * 0.1)}Z` : smile > -0.12 ? `M${X(ex - mw)} ${Y(my - 0.06 - smile * 0.06)}Q${X(ex)} ${Y(my + 0.02)} ${X(ex + mw)} ${Y(my - 0.08 - smile * 0.06)}Q${X(ex + mw * 0.6)} ${Y(my + 0.1 + open * 0.42)} ${X(ex - 0.02)} ${Y(my + 0.1 + open * 0.42)}Q${X(ex - mw * 0.7)} ${Y(my + 0.1 + open * 0.38)} ${X(ex - mw)} ${Y(my - 0.06 - smile * 0.06)}Z` : `M${X(ex - mw)} ${Y(my + 0.18)}Q${X(ex - mw * 0.7)} ${Y(my - 0.1 - open * 0.2)} ${X(ex)} ${Y(my - 0.1 - open * 0.2)}Q${X(ex + mw * 0.7)} ${Y(my - 0.1 - open * 0.2)} ${X(ex + mw)} ${Y(my + 0.18)}Q${X(ex)} ${Y(my + 0.04)} ${X(ex - mw)} ${Y(my + 0.18)}Z`)
    : sick ? `M${X(ex - mw)} ${Y(my + 0.08)}Q${X(ex - mw * 0.5)} ${Y(my - 0.16)} ${X(ex - 0.02)} ${Y(my + 0.02)}T${X(ex + mw)} ${Y(my + 0.02)}M${X(ex + 0.06)} ${Y(my + 0.05)}V${Y(my + 0.2)}Q${X(ex + 0.13)} ${Y(my + 0.3)} ${X(ex + 0.2)} ${Y(my + 0.18)}V${Y(my + 0.02)}` : sly ? `M${X(ex - mw * 0.8)} ${Y(my + 0.08)}Q${X(ex + mw * 0.3)} ${Y(my + 0.26)} ${X(ex + mw * 1.15)} ${Y(my - 0.17)}m${X(-0.03)} ${Y(-0.08)}q${X(0.09)} ${Y(0.06)} ${X(0.09)} ${Y(0.15)}`
    : cross && F.grit > 0.5 && !said ? "" : cross ? zig((ex - mw) * S, (ex + mw) * S, my * r + 0.04 * r, my * r, 5, r * 0.055) : low || smile < -0.2 ? `M${X(ex - mw)} ${Y(my + 0.12)}Q${X(ex)} ${Y(my - 0.16)} ${X(ex + mw)} ${Y(my + 0.14)}` : `M${X(ex - mw)} ${Y(my - smile * 0.08)}Q${X(ex)} ${Y(my + 0.04 + smile * 0.3)} ${X(ex + mw)} ${Y(my - 0.03 - smile * 0.08)}`;
  const beard = rc.face.beard.kind, tash = rc.face.moustache.kind, specs = !!rc.face.eyes.glasses && rc.face.eyes.glasses !== "none", wet = low && !/^(?:tired|shame|shy)$/.test(F.feel) && (F.tears > 0.3 || F.feel === "sad" ? F.tears > 0.3 : F.lid > 0.2 || /cry|weep|sob/i.test(String(n.a.act?.name ?? "")));
  return <g>
    <g transform={`translate(${f1(fig.head.x)} ${f1(fig.head.y)}) rotate(${f1(fig.head.rot)})`}>
      {back ? <><path d={size(back, S, r)} fill={hair} {...edge(w)} /><path d={style === "bun" ? zig(-1.45 * S, -0.9 * S, -0.68 * r, -0.55 * r, 7, r * 0.15) : /^(?:long|bob|locs)$/.test(style) ? size("M-1.12 0.3Q-1.12 0.8 -1.14 1.3M-1 0.5Q-0.94 1 -0.98 1.6M-0.84 1Q-0.78 1.2 -0.8 1.4M1.05 0.2Q1.04 0.7 1.04 1.2M0.95 0.6Q0.88 1 0.84 1.5", S, r) : size("M-1.2 -0.4Q-1.5 -0.2 -1.45 0.3M-1.35 -0.55Q-1.75 -0.1 -1.6 0.4", S, r)} {...line(w * 0.7, lock)} /></> : null}
      <path d={size("M-0.98 0.05C-1.3 -0.15 -1.3 0.4 -0.96 0.32", S, r)} fill={skin} {...edge(w)} />
      <path d={size(skull, S, r)} fill={skin} {...edge(w * 1.08)} />
      {beard !== "none" ? <><path d={size("M-0.92 0.1Q-0.6 0.5 -0.2 0.42Q0.3 0.2 0.98 0.34C0.9 1.4 -0.7 1.5 -0.92 0.1Z", S, r)} fill={hair} {...edge(w * 0.7)} /><path d={size("M-0.5 0.72Q-0.44 0.92 -0.3 1.06M-0.14 0.78Q-0.1 1 0 1.14M0.24 0.76Q0.26 0.96 0.32 1.08M0.6 0.66Q0.6 0.84 0.56 0.96", S, r)} {...line(w * 0.6, lock)} /></> : null}
      {top && !veil ? <><path d={size(top[0], S, r)} fill={hair} {...edge(w)} /><path d={size(top[1], S, r)} {...line(w * 0.72, lock)} /></> : null}
      {veil ? <><path d={size(COVER, S, r)} fill={dye(veil)} fillRule="evenodd" {...edge(w)} /><path d={size("M-1 -0.3Q-0.9 -1 -0.4 -1.25M-1.15 0.5Q-1.1 0.9 -0.9 1.2M0.95 0.9Q0.4 1.3 -0.1 1.25", S, r)} {...line(w * 0.6)} /></> : null}
      {/* the face: dots, brows, mouth */}
      {big ? <path d={at.map((x) => `M${X(x - 0.23)} ${Y(ey)}a${f1(0.23 * r)} ${f1(0.27 * r)} 0 1 0 ${f1(0.46 * r)} 0a${f1(0.23 * r)} ${f1(0.27 * r)} 0 1 0 ${f1(-0.46 * r)} 0Z`.replace(/a/g, dir < 0 ? "a" : "a")).join("")} transform={dir < 0 ? `translate(${f1(-0.46 * r)} 0)` : undefined} fill="#fffdf6" {...edge(w * 0.7)} /> : null}
      <path d={eyeD} {...line(lid || arch ? w * 0.95 : r * (big ? 0.12 : eyeW))} />
      {she && !child && !lid ? <path d={at.map((x, i) => `M${X(x + (i ? 0.08 : -0.08))} ${Y(ey - 0.06)}L${X(x + (i ? 0.2 : -0.2))} ${Y(ey - 0.15)}`).join("")} {...line(w * 0.7)} /> : null}
      <path d={browD} {...line(Math.max(w * 0.95, r * (rc.face.brows.kind === "bushy" || rc.face.brows.kind === "thick" ? 0.11 : 0.075)), white && old ? "#6275b8" : PEN)} />
      {said ? <path d={mouth} fill={PEN} {...edge(w * 0.7)} /> : <path d={mouth} {...line(w)} />}
      {said && open > 0.35 && smile > -0.12 && !(scare && !glad) ? <path d={`M${X(ex - 0.1)} ${Y(my + 0.08 + open * 0.28)}h${X(0.2)}`} {...line(r * 0.1, "#f2796d")} /> : null}
      {old ? <path d={`M${X(ex - 0.02)} ${Y(ey + 0.04)}C${X(ex + 0.3)} ${Y(ey + 0.1)} ${X(ex + 0.34)} ${Y(ey + 0.36)} ${X(ex + 0.12)} ${Y(ey + 0.36)}C${X(ex - 0.06)} ${Y(ey + 0.36)} ${X(ex - 0.1)} ${Y(ey + 0.26)} ${X(ex - 0.03)} ${Y(ey + 0.2)}`} fill={skin} {...edge(w * 0.8)} /> : <path d={nose ? `M${X(ex + 0.03)} ${Y(ey + 0.04)}Q${X(ex + 0.03 + 0.24 * nose)} ${Y(ey + 0.14 + 0.1 * nose)} ${X(ex + 0.02 + 0.1 * nose)} ${Y(ey + 0.17 + 0.1 * nose)}L${X(ex - 0.02)} ${Y(ey + 0.15 + 0.1 * nose)}` : `M${X(ex + 0.02)} ${Y(ey + 0.2)}q${X(0.06)} ${Y(0.05)} ${X(0.1)} ${Y(-0.01)}`} {...line(w * 0.75)} />}
      {old ? <path d={at.map((x, i) => `M${X(x - 0.13)} ${Y(ey + 0.17)}q${X(0.12)} ${Y(0.08)} ${X(0.24)} ${Y(0)}M${X(x + (i ? 0.2 : -0.2))} ${Y(ey - 0.02)}l${X(i ? 0.13 : -0.13)} ${Y(-0.06)}m${X(i ? -0.13 : 0.13)} ${Y(0.12)}l${X(i ? 0.13 : -0.13)} ${Y(0.03)}`).join("") + `M${X(ex - 0.4)} ${Y(my - 0.1)}q${X(-0.1)} ${Y(0.18)} ${X(0)} ${Y(0.34)}M${X(ex + 0.46)} ${Y(my - 0.08)}q${X(0.1)} ${Y(0.16)} ${X(0)} ${Y(0.32)}${top === TOPS.back || !top || style === "fringe-bald" ? `M${X(ex - 0.34)} ${Y(-0.62)}q${X(0.32)} ${Y(-0.09)} ${X(0.66)} ${Y(0)}M${X(ex - 0.22)} ${Y(-0.76)}q${X(0.22)} ${Y(-0.06)} ${X(0.46)} ${Y(0)}` : ""}`} {...line(w * 0.5)} /> : null}
      {tash !== "none" ? <path d={zig((ex - 0.34) * S, (ex + 0.34) * S, (my - 0.14) * r, (my - 0.14) * r, 9, r * 0.05)} {...line(w * 1.2, white ? "#6275b8" : PEN)} /> : null}
      {specs ? <path d={at.map((x) => `M${X(x - 0.25 * dir)} ${Y(ey)}a${f1(0.25 * r)} ${f1(0.25 * r)} 0 1 0 ${f1(0.5 * r)} 0a${f1(0.25 * r)} ${f1(0.25 * r)} 0 1 0 ${f1(-0.5 * r)} 0`).join("") + `M${X(at[0] - 0.25)} ${Y(ey)}L${X(-0.9)} ${Y(ey - 0.08)}`} {...line(w * 0.8)} /> : null}
      {(glad && (mood === "happy" || child)) || /^(?:sh|love|nervous)/.test(F.feel) ? <path d={[-0.62, 0.6].map((x) => [0, 1, 2].map((i) => `M${X(ex + x + i * 0.07 - 0.1)} ${Y(ey + 0.38)}l${f1(0.05 * r)} ${Y(-0.13)}`).join("")).join("")} {...line(w * 0.7, "#f0776c")} /> : null}
      {wet ? <path d={at.map((x) => `M${X(x)} ${Y(ey + 0.18)}Q${X(x + 0.06)} ${Y(ey + 0.5)} ${X(x - 0.02)} ${Y(ey + 0.85)}`).join("")} {...line(r * 0.1, "#5f9be6")} /> : null}
      {(mood === "nervous" && !/^sh[ay]/.test(F.feel)) || (scare && !glad) ? <path d={`M${X(-0.62)} ${Y(-0.2)}q${X(-0.14)} ${Y(0.22)} ${X(0)} ${Y(0.26)}q${X(0.14)} ${Y(-0.04)} ${X(0)} ${Y(-0.26)}Z`} fill="#a9d3f5" {...edge(w * 0.6)} /> : null}
    </g>
    {hat.map((q) => (hides(q, fig) ? <path key={q.key} transform={`translate(${f1(fig.head.x)} ${f1(fig.head.y)}) rotate(${f1(fig.head.rot)})`} d={size("M-1.14 0.02C-1.24 -1.6 1.16 -1.66 1.16 -0.42Q0.4 -0.62 -0.4 -0.44Q-0.84 -0.3 -1.14 0.02ZM-0.98 -0.52Q0.1 -1 1.08 -0.72M0.02 -1.42Q-0.1 -1 -0.06 -0.6", S, r)} fill={dye(q)} {...edge(w * 0.9)} /> : <path key={q.key} d={q.d} fill={dye(q)} {...edge(w * 0.9)} />))}
  </g>;
}
/** a face on a body that is its own head, or on an animal: the marks the recipe gives, each in one stroke */
function marks(g: FigGroup, w: number): React.ReactNode {
  return g.marks.map((m) => { switch (m.what) {
    case "white": return <path key={m.id} d={m.d} fill="#fffdf6" {...edge(w * 0.6)} />;
    case "pupil": return <path key={m.id} d={m.d} fill={PEN} />;
    case "glint": return null;
    case "lid": return <path key={m.id} d={m.d} {...(m.closed ? { fill: skinTone(m.color) } : line(Math.max(w * 0.8, m.w * 0.8)))} />;
    case "brow": return <path key={m.id} d={m.d} {...line(Math.max(w, m.w * 0.85))} />;
    case "mouth": return <path key={m.id} d={m.d} {...(m.closed ? { fill: m.id === "beak" ? "#ffc25c" : PEN, ...edge(w * 0.6) } : line(Math.max(w * 0.85, m.w * 0.7)))} />;
    case "teeth": return <path key={m.id} d={m.d} fill="#fffdf6" />;
    case "tongue": return <path key={m.id} d={m.d} fill="#f2796d" />;
    default: return <path key={m.id} d={m.d} fill={tone(m.color).fill ?? "#ffd952"} {...edge(w * 0.7)} />;
  } });
}

/**
 * Somebody who sits has two thighs and two knees, also under a lungi, a sari or a frock: over the lump of hanging cloth each leg is one
 * stroke of the marker as far down as that cloth goes, bare below it, and what is worn over it (a long shirt) lies on the thighs.
 */
type Hung = { color: string; pattern?: string; color2?: string; /** 0 the hip .. 1 the foot */ long: number };
const hungs = new WeakMap<object, Hung[]>();
function hungOf(b: Fig["body"]): Hung[] {
  const had = hungs.get(b); if (had) return had; const all: Hung[] = [];
  for (const p of b.parts) { if (p.what !== "garment" || p.shape.kind !== "loft" || !/^(?:torso|skirt)$/.test(p.group) || p.shape.rings.some((r) => r.arc)) continue; const e = p.shape.rings.reduce((m, r) => { const k = /^k(\d)/.exec(r.bone); return k ? Math.max(m, (Number(k[1]) + r.y / (b.skirt.len / 4)) / 4) : m; }, 0); if (e > 0.2) all.push({ color: p.color, pattern: p.pattern, color2: p.color2, long: Math.min(1, e) }); }
  all.sort((p, q) => q.long - p.long); const out = all.filter((q, i) => !i || (i === 1 && q.long < all[0].long - 0.12)); hungs.set(b, out); return out;
}
function lapOf(fig: Fig, w: number): React.ReactNode {
  const hung = hungOf(fig.body); if (!hung.length) return null;
  const bent = fig.frame.limbs.filter((q) => q.limb.use === "leg" && q.points.length === 3 && q.points[0][1] - q.points[1][1] < 0.6 * Math.hypot(...([0, 1, 2] as const).map((i) => q.points[1][i] - q.points[0][i]))); if (!bent.length) return null;
  const wd = fig.body.H * fig.px * 0.082, over = fig.body.parts.some((q) => q.what === "leg-cloth"), mid = (u: P2, v: P2, m: number): P2 => [u[0] + (v[0] - u[0]) * m, u[1] + (v[1] - u[1]) * m];
  return <g>{bent.sort((a, b) => a.points[1][2] - b.points[1][2]).map((q) => {
    const [a, k, z] = q.points.map((v) => fig.atOf(q.limb.id, v));
    /** the leg from the lap down to `t` (0.5 the knee), round at the knee */
    const run = (t: number) => { const s0 = mid(a, k, 0.25); if (t <= 0.5) { const e = mid(a, k, Math.max(0.4, t * 2)); return `M${f1(s0[0])} ${f1(s0[1])}L${f1(e[0])} ${f1(e[1])}`; } const c0 = mid(a, k, 0.8), v = t * 2 - 1, c1 = mid(k, z, Math.min(0.2, v)), e = mid(k, z, v); return `M${f1(s0[0])} ${f1(s0[1])}L${f1(c0[0])} ${f1(c0[1])}Q${f1(k[0])} ${f1(k[1])} ${f1(c1[0])} ${f1(c1[1])}L${f1(e[0])} ${f1(e[1])}`; };
    const bare = !over && hung[0].long < 0.86 ? run(0.96) : null;
    return <g key={q.limb.id}>
      {bare ? <><path d={bare} {...line(wd * 0.7 + w * 2)} /><path d={bare} {...line(wd * 0.7, skinTone(q.limb.color))} /></> : null}
      {hung.map((h, i) => { const top = i > 0 || over, d = run(top ? Math.min(0.44, h.long) : Math.min(0.92, h.long)), wide = wd * (top ? 1.14 : 1), t = tone(h.color), second = h.color2 ? tone(h.color2).fill ?? PAPER : PEN; return <React.Fragment key={i}><path d={d} {...line(wide + w * 2)} /><path d={d} {...line(wide, t.dark === 2 ? "#7080c4" : t.fill ?? PAPER)} />{h.pattern && h.pattern !== "none" ? <path d={d} {...line(wide * 0.86, second)} strokeLinecap="butt" strokeDasharray={`${f1(w * 0.7)} ${f1(wd * 0.5)}`} /> : null}{h.pattern === "checks" ? <path d={d} {...line(w * 0.7, second)} /> : null}</React.Fragment>; })}
    </g>;
  })}</g>;
}
const TUBE = /^(?:arm|leg|rod|peg|tentacle)$/;
export const FigArt: React.FC<{ fig: Fig; n: FigNow }> = ({ fig, n }) => {
  const tall = fig.body.H * fig.px, w = penFor(tall), human = fig.body.form === "upright" && !fig.body.head.onBody && !/^(?:machine|object|blob)$/.test(fig.body.recipe.plan) && !fig.body.recipe.extras.some((e) => /^(?:trunk|spout|shell)$/.test(e.kind)) && !/^(?:beak|snout)$/.test(fig.body.recipe.face.nose.kind) && !fig.groups.some((g) => g.kind === "head" && g.regions.some((r) => /^(?:fur|feather|scale)$/.test(r.part.mat)));
  /* (over all that hangs, under the arms) */ const lapAt = fig.groups.filter((g) => g.kind === "torso" || g.kind === "skirt").at(-1);
  const skull = human ? { x: fig.head.x, y: fig.head.y, r: fig.head.r } : null;
  return (
    <g>
      {fig.shadow ? <path d={shadow(fig.shadow)} {...line(2.6)} opacity={0.55} /> : null}
      {fig.groups.map((g) => {
        const q = g.kind === "arm" || g.kind === "leg" ? fig.frame.limbs.find((x) => x.limb.id === g.name && TUBE.test(x.limb.kind) && x.points.length <= 3) : undefined;
        if (q && human) return <React.Fragment key={g.name}>{limb(g, q, fig, w, skull, n)}</React.Fragment>;
        if (g.kind === "head" && human) return <g key={g.name}><Held of={g} />{head(g, fig, n, w)}<WornOn of={g} /></g>;
        return <g key={g.name}><Held of={g} />{lump(g, w, tall)}{human && g === lapAt ? lapOf(fig, w) : null}{g.marks.length ? marks(g, w) : null}<WornOn of={g} /></g>;
      })}
    </g>
  );
};
/** tea on a clean shirt: brown marker, a wet rim, a run */
const Blot: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => <path transform={`translate(${f1(x)} ${f1(y)}) scale(${f1(r / 40)})`} d="M-40 -6C-44 -26 -24 -30 -14 -26C-6 -40 18 -36 22 -24C38 -26 46 -8 36 2C44 14 26 24 16 20L13 44C12 52 4 52 4 44L2 22C-10 30 -26 26 -27 14C-40 14 -44 4 -40 -6Z" fill="#b87a45" stroke="#8a5a34" strokeWidth={3.2} strokeLinejoin="round" />;
/** the ground under somebody: a few quick strokes, never a grey blot */
function shadow(s: NonNullable<Fig["shadow"]>): string {
  let d = ""; const n = Math.max(4, Math.min(9, Math.round(s.rx / 13))); for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, h = Math.sqrt(Math.max(0, 1 - u * u)) * s.ry, x = s.x + u * s.rx + 8; d += `M${f1(x + h * 0.7)} ${f1(s.y + 3 - h * 0.3)}L${f1(x - h * 0.7)} ${f1(s.y + 5 + h * 0.6)}`; }
  return d;
}

/** no head is turned further than this from us: a doll has no profile */
const FACE_US = 36;
export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => { const m = d.now ?? alone(d), n: FigNow = { ...m, headYaw: FACE_US }; return <FigArt fig={figureAt(seenOnly(n, d.win))} n={n} />; };
