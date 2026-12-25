import React from "react";
import type { LimbNow, P2 } from "../../../recipe";
import type { ActorDraw } from "../../rig";
import { alone, Held, WornOn, figureAt, hatchIn, scan, scribbleIn, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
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
const DARK = "#98a4d2", edge = (w: number) => ({ stroke: PEN, strokeWidth: w, strokeLinejoin: "round", strokeLinecap: "round" }) as const;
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
  // through the elbow, and a straight one is drawn straight
  const c: P2 = [2 * m[0] - (a[0] + z[0]) / 2, 2 * m[1] - (a[1] + z[1]) / 2], pts = [a, c, z];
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
/** a scribble that follows the skull, from the hairline to the top and back */
const mop = (S: number, r: number, n: number, seed: number) => { let d = ""; for (let i = 0; i <= n; i++) { const u = i / n, a = Math.PI * (1.03 + u * 0.83), k = i % 2 ? 0.97 : 0, x = Math.cos(a), y = Math.sin(a), q = 0.03 * Math.sin(i * 2.7 + seed); d += `${i ? "L" : "M"}${f1((x * (k || 0.86) + q) * S)} ${f1((k ? y * k * 1.03 : Math.min(-0.2, y * 0.6 - 0.05)) * r)}`; } return d; };
/** what hangs behind the head */
const BEHIND: Record<string, string> = {
  long: "M-1 -0.4C-1.5 0.4 -1.35 1.3 -1.25 1.75Q-0.6 1.95 0 1.7Q0.6 1.95 1.15 1.7C1.25 1.1 1.35 0.2 0.95 -0.5Z", bob: "M-1 -0.4C-1.45 0.2 -1.35 0.8 -1.2 1.05Q-0.6 1.2 0 1Q0.6 1.2 1.12 1C1.25 0.6 1.3 0 0.95 -0.5Z", locs: "M-1 -0.4C-1.5 0.4 -1.4 1.1 -1.3 1.5L-1.05 1.2L-0.85 1.6L-0.5 1.2L0 1.5L0.5 1.2L0.9 1.5L1.1 1.2C1.3 0.8 1.3 0.1 0.95 -0.5Z",
  bun: "M-0.72 -0.7C-0.95 -1.35 -1.75 -1.1 -1.6 -0.55C-1.5 -0.05 -0.9 -0.1 -0.8 -0.4Z", ponytail: "M-0.8 -0.75C-1.6 -1.25 -2.1 -0.3 -1.75 0.75Q-1.45 0.3 -1.15 0.2Q-1.35 -0.2 -0.85 -0.3Z", braid: "M-0.85 -0.4C-1.5 -0.3 -1.6 0.3 -1.35 0.6C-1.65 0.9 -1.5 1.2 -1.3 1.3L-1.45 1.75L-1.05 1.7L-1.05 1.25C-0.85 1 -0.9 0.8 -1 0.6C-0.8 0.3 -0.8 0 -0.75 -0.2Z",
};
const CAP = "M-1.04 -0.02C-1.14 -1.38 0.94 -1.46 0.97 -0.44Q0.5 -0.72 0.1 -0.62Q-0.5 -0.6 -0.66 -0.3Q-0.86 -0.26 -1.04 -0.02Z", ROUND = "M-1.05 0.1C-1.5 -0.2 -1.45 -0.6 -1.2 -0.7C-1.3 -1.2 -0.8 -1.3 -0.6 -1.2C-0.4 -1.6 0.2 -1.55 0.3 -1.25C0.7 -1.5 1.1 -1.1 0.96 -0.8C1.25 -0.7 1.2 -0.4 1 -0.38Q0.7 -0.7 0.4 -0.55Q0.1 -0.75 -0.2 -0.55Q-0.5 -0.65 -0.65 -0.3Q-0.9 -0.2 -1.05 0.1Z", SPIKES = "M-1.04 0L-1.35 -0.55L-1 -0.55L-1.1 -1.15L-0.62 -0.95L-0.4 -1.55L-0.05 -1.08L0.4 -1.5L0.5 -1L1.05 -1.05L0.97 -0.44L0.55 -0.66L0.3 -0.45L0 -0.68L-0.3 -0.45L-0.66 -0.35Z", TUFT = "M-1.05 0.25C-1.35 0 -1.3 -0.5 -0.98 -0.55Q-0.8 -0.2 -0.84 0.2Z", LINE_UP = "M-1.03 -0.05C-1.12 -1.36 0.95 -1.42 0.97 -0.4Q0.1 -0.5 -0.34 -0.92Q-0.5 -0.35 -1.03 -0.05Z", WHOLE = "M-1.02 0C-1 -1.2 1 -1.25 1.04 0C1.02 1.12 -1 1.16 -1.02 0Z";
const COVER = "M-1.1 1.35C-1.7 -0.2 -1.3 -1.55 0 -1.55C1.25 -1.55 1.45 -0.6 1.22 0.1C1.15 0.6 1.05 1 0.75 1.35Q-0.2 1.75 -1.1 1.35ZM-0.35 0.88Q0.3 1.12 0.84 0.72C1.15 0.1 1.05 -0.66 0.56 -0.82Q-0.1 -1 -0.56 -0.62C-0.86 -0.2 -0.75 0.6 -0.35 0.88Z";
const COVERED = /hijab|scarf|veil|orna|dupatta|shawl|ghomta|anchal|sari|saree|cover|হিজাব|ওড়না|আঁচল|ঘোমটা/i;
function head(g: FigGroup, fig: Fig, n: FigNow, w0: number): React.ReactNode {
  const rc = fig.body.recipe, F = fig.frame.face, r = fig.head.r * 1.04, w = Math.min(w0, r * 0.1), rad = (fig.head.rot * Math.PI) / 180, co = Math.cos(rad), si = Math.sin(rad), into = (p: P2): P2 => { const x = p[0] - fig.head.x, y = p[1] - fig.head.y; return [(x * co + y * si) / r, (-x * si + y * co) / r]; };
  const eyes = fig.eyes.map(into), ex0 = eyes.length ? eyes.reduce((s, e) => s + e[0], 0) / eyes.length : 0.3, dir = ex0 < -0.02 ? -1 : 1, ex = clamp(Math.abs(ex0), 0.12, 0.36), ey = clamp(eyes.length ? eyes.reduce((s, e) => s + e[1], 0) / eyes.length : 0.05, -0.02, 0.2), S = r * dir, X = (v: number) => f1(v * S), Y = (v: number) => f1(v * r);
  const skin = skinTone(rc.colors.skin), hairR = tone(rc.hair.color), white = hairR.dark === 0 && !hairR.fill, hair = hairR.dark === 2 ? DARK : hairR.fill ?? PAPER, style = rc.hair.style;
  const hats = g.regions.filter((q) => !alive(q) && q.part.mat !== "hair" && !/^(?:hair|beard|nose|ear|head|glasses|extra|mark)$/.test(q.part.what) && q.size > r * 0.3), veil = hats.find((q) => COVERED.test(`${q.part.id ?? ""} ${rc.garments.find((c) => c.color === q.part.color && (c.slot === "head" || c.slot === "drape"))?.what ?? ""}`)), hat = veil ? [] : hats;
  const top = style === "bald" || style === "none" ? null : style === "fringe-bald" ? TUFT : /^(?:curly|afro|mop|locs)$/.test(style) ? ROUND : style === "spiky" ? SPIKES : style === "side-part" || style === "long" || style === "bob" ? LINE_UP : CAP, back = veil ? undefined : BEHIND[style], mood = n.a.mood, glad = F.smile > 0.25, cross = F.brow > 0.35 || mood === "angry", low = mood === "sad", scare = F.wide > 1.18, child = fig.body.recipe.heads < 2.9;
  // the hair is one scribble, to and fro along the skull
  const comb = !top ? "" : top === TUFT ? zig(-1.14 * S, -0.92 * S, -0.3 * r, 0.1 * r, 5, r * 0.06) : white ? size("M-0.3 -1.02Q-0.75 -0.8 -0.92 -0.34M-0.12 -1.0Q0.4 -0.95 0.74 -0.66M-0.3 -0.9Q-0.6 -0.66 -0.74 -0.36M0.1 -0.86Q0.44 -0.84 0.7 -0.6", S, r) : mop(S, r, 21, fig.body.recipe.seed ?? 1);
  const e = 0.32, lid = F.lid > 0.72, big = scare ? 0.24 : 0, lx = clamp(F.look[0], -1, 1) * 0.05 * dir, ly = -clamp(F.look[1], -1, 1) * 0.05, at = [ex - e, ex + e * 0.94], brow = clamp(F.brow * 1.25 + (cross ? 0.35 : low ? -0.55 : scare ? -0.5 : 0), -1.1, 1.1), lift = clamp(F.raise, -1, 1) * 0.1 + (scare ? 0.16 : 0), my = 0.5, open = F.open;
  const eyeD = at.map((x) => (lid || (glad && mood === "happy" && open > 0.35) ? `M${X(x - 0.13)} ${Y(ey + (lid ? 0 : 0.05))}Q${X(x)} ${Y(ey + (lid ? 0.12 : -0.14))} ${X(x + 0.13)} ${Y(ey + (lid ? 0 : 0.05))}` : `M${X(x + lx)} ${Y(ey + ly - 0.045)}V${Y(ey + ly + 0.045)}`)).join("");
  const browD = at.map((x, i) => { const s = i ? -1 : 1, y = ey - 0.36 - lift; return `M${X(x - 0.17)} ${Y(y - s * brow * 0.13)}Q${X(x)} ${Y(y - (cross ? 0 : 0.06))} ${X(x + 0.17)} ${Y(y + s * brow * 0.13)}`; }).join("");
  const smile = clamp(F.smile + (low ? -0.4 : cross ? -0.35 : 0), -1, 1), mw = 0.27 * clamp(F.stretch || 1, 0.6, 1.5), said = open > 0.12;
  const mouth = said ? (scare && !glad ? `M${X(ex)} ${Y(my - 0.12 - open * 0.1)}C${X(ex + 0.2)} ${Y(my - 0.12 - open * 0.1)} ${X(ex + 0.2)} ${Y(my + 0.14 + open * 0.2)} ${X(ex)} ${Y(my + 0.14 + open * 0.2)}C${X(ex - 0.2)} ${Y(my + 0.14 + open * 0.2)} ${X(ex - 0.2)} ${Y(my - 0.12 - open * 0.1)} ${X(ex)} ${Y(my - 0.12 - open * 0.1)}Z` : smile > -0.12 ? `M${X(ex - mw)} ${Y(my - 0.06 - smile * 0.06)}Q${X(ex)} ${Y(my + 0.02)} ${X(ex + mw)} ${Y(my - 0.08 - smile * 0.06)}Q${X(ex + mw * 0.6)} ${Y(my + 0.1 + open * 0.42)} ${X(ex - 0.02)} ${Y(my + 0.1 + open * 0.42)}Q${X(ex - mw * 0.7)} ${Y(my + 0.1 + open * 0.38)} ${X(ex - mw)} ${Y(my - 0.06 - smile * 0.06)}Z` : `M${X(ex - mw)} ${Y(my + 0.18)}Q${X(ex - mw * 0.7)} ${Y(my - 0.1 - open * 0.2)} ${X(ex)} ${Y(my - 0.1 - open * 0.2)}Q${X(ex + mw * 0.7)} ${Y(my - 0.1 - open * 0.2)} ${X(ex + mw)} ${Y(my + 0.18)}Q${X(ex)} ${Y(my + 0.04)} ${X(ex - mw)} ${Y(my + 0.18)}Z`)
    : cross ? zig((ex - mw) * S, (ex + mw) * S, my * r + 0.04 * r, my * r, 5, r * 0.055) : low || smile < -0.2 ? `M${X(ex - mw)} ${Y(my + 0.12)}Q${X(ex)} ${Y(my - 0.16)} ${X(ex + mw)} ${Y(my + 0.14)}` : `M${X(ex - mw)} ${Y(my - smile * 0.08)}Q${X(ex)} ${Y(my + 0.04 + smile * 0.3)} ${X(ex + mw)} ${Y(my - 0.03 - smile * 0.08)}`;
  const beard = rc.face.beard.kind, tash = rc.face.moustache.kind, specs = !!rc.face.eyes.glasses && rc.face.eyes.glasses !== "none", old = !!rc.build && /old/.test(String((rc.build as { age?: string }).age ?? "")), wet = low && (F.lid > 0.2 || /cry|weep|sob/i.test(String(n.a.act?.name ?? "")));
  return <g>
    <g transform={`translate(${f1(fig.head.x)} ${f1(fig.head.y)}) rotate(${f1(fig.head.rot)})`}>
      {back ? <><path d={size(back, S, r)} fill={hair} {...edge(w)} /><path d={style === "bun" ? zig(-1.45 * S, -0.9 * S, -0.68 * r, -0.55 * r, 7, r * 0.15) : /^(?:long|bob|locs)$/.test(style) ? size("M-1.2 0.5Q-1.25 0.8 -1.12 1.15M-1.08 0.6Q-1.1 0.9 -0.95 1.3M1.08 0.4Q1.16 0.7 1.06 1.1M0.97 0.7Q1 0.95 0.9 1.25", S, r) : size("M-1.2 -0.4Q-1.5 -0.2 -1.45 0.3M-1.35 -0.55Q-1.75 -0.1 -1.6 0.4", S, r)} {...line(w * (white ? 0.5 : 0.8))} /></> : null}
      <path d={size("M-0.98 0.05C-1.3 -0.15 -1.3 0.4 -0.96 0.32", S, r)} fill={skin} {...edge(w)} />
      <path d={size(WHOLE, S, r)} fill={skin} {...edge(w * 1.08)} />
      {beard !== "none" ? <><path d={size("M-0.92 0.1Q-0.6 0.5 -0.2 0.42Q0.3 0.2 0.98 0.34C0.9 1.4 -0.7 1.5 -0.92 0.1Z", S, r)} fill={hair} {...edge(w * 0.7)} /><path d={size("M-0.5 0.72Q-0.44 0.92 -0.3 1.06M-0.14 0.78Q-0.1 1 0 1.14M0.24 0.76Q0.26 0.96 0.32 1.08M0.6 0.66Q0.6 0.84 0.56 0.96", S, r)} {...line(w * (white ? 0.42 : 0.7))} opacity={0.85} /></> : null}
      {top && !veil ? <><path d={size(top, S, r)} fill={hair} {...edge(w)} /><path d={comb} {...line(w * (white ? 0.45 : 0.85))} /></> : null}
      {veil ? <><path d={size(COVER, S, r)} fill={dye(veil)} fillRule="evenodd" {...edge(w)} /><path d={size("M-1 -0.3Q-0.9 -1 -0.4 -1.25M-1.15 0.5Q-1.1 0.9 -0.9 1.2M0.95 0.9Q0.4 1.3 -0.1 1.25", S, r)} {...line(w * 0.6)} /></> : null}
      {/* the face: dots, brows, mouth */}
      {big ? <path d={at.map((x) => `M${X(x - 0.23)} ${Y(ey)}a${f1(0.23 * r)} ${f1(0.27 * r)} 0 1 0 ${f1(0.46 * r)} 0a${f1(0.23 * r)} ${f1(0.27 * r)} 0 1 0 ${f1(-0.46 * r)} 0Z`.replace(/a/g, dir < 0 ? "a" : "a")).join("")} transform={dir < 0 ? `translate(${f1(-0.46 * r)} 0)` : undefined} fill="#fffdf6" {...edge(w * 0.7)} /> : null}
      <path d={eyeD} {...line(lid || (glad && mood === "happy" && open > 0.35) ? w * 0.95 : r * (big ? 0.12 : 0.19))} />
      <path d={browD} {...line(Math.max(w * 0.95, r * (rc.face.brows.kind === "bushy" || rc.face.brows.kind === "thick" ? 0.11 : 0.075)), white && old ? "#6275b8" : PEN)} />
      {said ? <path d={mouth} fill={PEN} {...edge(w * 0.7)} /> : <path d={mouth} {...line(w)} />}
      {said && open > 0.35 && smile > -0.12 && !(scare && !glad) ? <path d={`M${X(ex - 0.1)} ${Y(my + 0.08 + open * 0.28)}h${X(0.2)}`} {...line(r * 0.1, "#f2796d")} /> : null}
      <path d={`M${X(ex + 0.02)} ${Y(ey + 0.12)}q${X(0.13)} ${Y(0.06)} ${X(0.01)} ${Y(0.13)}${old ? `M${X(ex - 0.55)} ${Y(ey + 0.2)}q${X(0.08)} ${Y(0.08)} ${X(0.18)} ${Y(0.05)}M${X(ex - 0.42)} ${Y(my - 0.08)}q${X(-0.06)} ${Y(0.14)} ${X(0.02)} ${Y(0.24)}` : ""}`} {...line(w * 0.7)} />
      {tash !== "none" ? <path d={zig((ex - 0.34) * S, (ex + 0.34) * S, (my - 0.14) * r, (my - 0.14) * r, 9, r * 0.05)} {...line(w * 1.2, white ? "#6275b8" : PEN)} /> : null}
      {specs ? <path d={at.map((x) => `M${X(x - 0.25 * dir)} ${Y(ey)}a${f1(0.25 * r)} ${f1(0.25 * r)} 0 1 0 ${f1(0.5 * r)} 0a${f1(0.25 * r)} ${f1(0.25 * r)} 0 1 0 ${f1(-0.5 * r)} 0`).join("") + `M${X(at[0] - 0.25)} ${Y(ey)}L${X(-0.9)} ${Y(ey - 0.08)}`} {...line(w * 0.8)} /> : null}
      {(glad && (mood === "happy" || child)) || mood === "nervous" ? <path d={[-0.62, 0.6].map((x) => [0, 1, 2].map((i) => `M${X(ex + x + i * 0.07 - 0.1)} ${Y(ey + 0.38)}l${f1(0.05 * r)} ${Y(-0.13)}`).join("")).join("")} {...line(w * 0.7, "#f0776c")} /> : null}
      {wet ? <path d={at.map((x) => `M${X(x)} ${Y(ey + 0.18)}Q${X(x + 0.06)} ${Y(ey + 0.5)} ${X(x - 0.02)} ${Y(ey + 0.85)}`).join("")} {...line(r * 0.1, "#5f9be6")} /> : null}
      {mood === "nervous" || (scare && !glad) ? <path d={`M${X(-0.62)} ${Y(-0.2)}q${X(-0.14)} ${Y(0.22)} ${X(0)} ${Y(0.26)}q${X(0.14)} ${Y(-0.04)} ${X(0)} ${Y(-0.26)}Z`} fill="#a9d3f5" {...edge(w * 0.6)} /> : null}
    </g>
    {hat.map((q) => <path key={q.key} d={q.d} fill={dye(q)} {...edge(w * 0.9)} />)}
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

const TUBE = /^(?:arm|leg|rod|peg|tentacle)$/;
export const FigArt: React.FC<{ fig: Fig; n: FigNow }> = ({ fig, n }) => {
  const tall = fig.body.H * fig.px, w = penFor(tall), human = fig.body.form === "upright" && !fig.body.head.onBody && !/^(?:machine|object|blob)$/.test(fig.body.recipe.plan) && !fig.body.recipe.extras.some((e) => /^(?:trunk|spout|shell)$/.test(e.kind)) && fig.body.recipe.face.nose.kind !== "beak" && !fig.groups.some((g) => g.kind === "head" && g.regions.some((r) => /^(?:fur|feather|scale)$/.test(r.part.mat)));
  const skull = human ? { x: fig.head.x, y: fig.head.y, r: fig.head.r } : null;
  return (
    <g>
      {fig.shadow ? <path d={shadow(fig.shadow)} {...line(2.6)} opacity={0.55} /> : null}
      {fig.groups.map((g) => {
        const q = g.kind === "arm" || g.kind === "leg" ? fig.frame.limbs.find((x) => x.limb.id === g.name && TUBE.test(x.limb.kind) && x.points.length <= 3) : undefined;
        if (q && human) return <React.Fragment key={g.name}>{limb(g, q, fig, w, skull, n)}</React.Fragment>;
        if (g.kind === "head" && human) return <g key={g.name}><Held of={g} />{head(g, fig, n, w)}<WornOn of={g} /></g>;
        return <g key={g.name}><Held of={g} />{lump(g, w, tall)}{g.marks.length ? marks(g, w) : null}<WornOn of={g} /></g>;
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
export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => { const m = d.now ?? alone(d), n: FigNow = { ...m, headYaw: FACE_US }; return <FigArt fig={figureAt(n)} n={n} />; };
