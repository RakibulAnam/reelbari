import React from "react";
import type { ActorDraw } from "../../rig";
import { recipeOf } from "../../../recipe";
import { Held, WornOn, figureAt, hatchIn, scan, scribbleIn, shaky, soft, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
import { PAPER, PEN, line, skinTone, tone } from "./pen";

/**
 * People and animals in ballpoint: the outline pressed harder on the side away from the light, thin lines inside,
 * marker laid on a little off (a strip of paper is left where the light falls), dark things scribbled in, and a few
 * strokes of hatching for shade. The marker follows the recipe's colours, so everybody is known from across the room.
 */
const f1 = (v: number) => v.toFixed(1);
/** how thick the pen is for a body this tall (px): a child is drawn with the same pen, held a little lighter */
const penFor = (tall: number) => Math.max(2.4, Math.min(4.4, 1.5 + tall * 0.0048));

function pattern(r: Region, w: number, col: string): React.ReactNode {
  const k = r.part.pattern; if (!k || k === "none") return null;
  const { x, y, rot } = r.grain, gap = Math.max(11, r.size * 0.11), across = scan(r.line, rot, gap, x, y), run = (a: number, g: number) => scan(r.line, a, g, x, y).map(([p, q]) => `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`).join("");
  if (k === "dots" || k === "flowers") {
    const out: React.ReactNode[] = []; let n = 0; across.forEach(([a, b], i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = gap * (i % 2 ? 0.45 : 0.95); u < l - 4; u += gap * 1.25) { if (n++ > 70) return; out.push(<circle key={n} cx={f1(a[0] + ((b[0] - a[0]) * u) / l)} cy={f1(a[1] + ((b[1] - a[1]) * u) / l)} r={f1(gap * 0.17)} />); } }); return <g fill={col}>{out}</g>;
  }
  if (k === "patches") { // a few squares of other cloth, sewn on with big stitches
    const out: React.ReactNode[] = [], s = Math.max(11, Math.min(34, r.size * 0.13)); let n = 0;
    across.forEach(([a, b], i) => { if (i % 2 !== 1 || n > 6) return; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let u = s * (i % 4 === 1 ? 1.4 : 2.6); u < l - s * 1.2; u += s * 3.4) { n++; const tilt = ((n * 37) % 30) - 15; out.push(<g key={n} transform={`translate(${f1(a[0] + ((b[0] - a[0]) * u) / l)} ${f1(a[1] + ((b[1] - a[1]) * u) / l)}) rotate(${tilt})`}><rect x={-s * 0.8} y={-s * 0.75} width={s * 1.6} height={s * 1.5} fill={["#ffd952", "#f5a0c4", "#84cd93"][n % 3]} stroke={PEN} strokeWidth={w * 0.6} strokeDasharray={`${f1(s * 0.3)} ${f1(s * 0.22)}`} /></g>); } });
    return <g>{out}</g>;
  }
  if (k === "checks") return <path d={run(rot, gap) + run(rot + 90, gap)} {...line(w * 0.7, col)} opacity={0.8} />;
  return <path d={run(rot, gap * 0.95)} {...line(w * 1.1, col)} opacity={0.85} />;
}

function regionArt(r: Region, w: number, solo: boolean, off: number): React.ReactNode {
  const p = r.part, body = p.layer === 0 && (p.mat === "skin" || p.mat === "fur" || p.mat === "feather" || p.mat === "scale"), hair = p.mat === "hair" || p.what === "hair" || p.what === "beard", t = tone(p.color), fill = body && t.dark < 2 ? skinTone(p.color) : t.fill;
  const { x, y, rot } = r.grain;
  if (r.mark) return <path key={r.key} d={r.d} fill={t.dark === 2 ? PEN : t.fill ?? PAPER} opacity={0.9} />;
  if (r.behind) return <g key={r.key}><path d={r.d} fill={fill ?? "#e6e4dc"} stroke={PEN} strokeWidth={w} strokeLinejoin="round" /><path d={scribbleIn(r.line, { gap: 7, x, y })} {...line(w * 0.6)} opacity={0.7} /></g>;
  const small = r.size < 34;
  return (
    <g key={r.key}>
      <path d={r.d} fill={PAPER} fillRule="evenodd" />
      {fill && fill !== PAPER ? <path d={r.d} fill={fill} fillRule="evenodd" transform={small || !off ? undefined : `translate(${f1(w * off)} ${f1(w * off * 0.95)})`} /> : null}
      {t.dark === 2 ? (small ? <path d={r.d} fill={PEN} opacity={0.85} /> : <path d={scribbleIn(r.line, { angle: hair ? rot - 62 : rot + 40, gap: hair ? 5.2 : 6.4, x, y, inset: w * 0.9 })} {...line(hair ? 3.4 : 2.7)} opacity={0.88} />)
        : t.dark === 1 && !body ? <path d={scan(r.line, rot + 52, 8.5, x, y).map(([a, b]) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`).join("")} {...line(w * 0.45)} opacity={0.55} /> : null}
      {hair && t.dark < 2 && !small ? <path d={hatchIn(r.line, { angle: rot - 70, gap: 9, deep: r.size * 0.5, x, y })} {...line(w * 0.55)} opacity={0.75} /> : null}
      {pattern(r, w, p.color2 ? (tone(p.color2).dark === 2 ? PEN : tone(p.color2).fill ?? PAPER) : PEN)}
      {solo || (p.layer === 0 && (p.what === "limb" || p.what === "body" || p.what === "neck")) ? null : <path d={r.line.map((l) => soft(shaky(l, 0.7, 26))).join("")} {...line(p.what === "nose" ? w * 0.7 : w * 0.72)} />}
    </g>
  );
}

function face(g: FigGroup, w: number, mood: string): React.ReactNode {
  const eye = g.marks.find((m) => m.what === "pupil"), mouth = g.marks.find((m) => m.what === "mouth");
  return <g>
    {/* a blush of red marker: two strokes under the eyes of anybody glad or embarrassed */}
    {eye && mouth && (mood === "happy" || mood === "nervous") ? g.marks.filter((m) => m.what === "pupil").map((m) => { const x = m.c[0] + (m.c[0] - mouth.c[0]) * 0.35, y = mouth.c[1] + (m.c[1] - mouth.c[1]) * 0.28, s = Math.max(4, Math.abs(m.c[1] - mouth.c[1]) * 0.2); return <path key={`b${m.id}`} d={[-1, 0, 1].map((i) => `M${f1(x + i * s * 0.8 - s * 0.3)} ${f1(y + s * 0.6)}l${f1(s * 0.6)} ${f1(-s * 1.1)}`).join("")} {...line(Math.max(2, w * 0.7), "#f0776c")} opacity={0.75} />; }) : null}
    {g.marks.map((m) => {
      switch (m.what) {
        case "white": return <path key={m.id} d={m.d} fill={m.color === "#fffaf0" ? "#fffdf6" : m.color} {...{ stroke: PEN, strokeWidth: w * 0.62 }} />;
        case "pupil": return <path key={m.id} d={m.d} fill={PEN} />;
        case "glint": return <path key={m.id} d={m.d} fill="#fff" />;
        case "lid": return m.closed ? <g key={m.id}><path d={m.d} fill={skinTone(m.color)} /><path d={lidLine(m.pts)} {...line(w * 0.7)} /></g> : <path key={m.id} d={m.d} {...line(Math.max(w * 0.8, m.w * 0.8))} />;
        case "brow": return <path key={m.id} d={m.d} {...line(Math.max(w * 0.95, m.w * 0.85))} />;
        case "mouth": return m.closed ? <path key={m.id} d={m.d} fill={m.id === "beak" ? "#ffc25c" : PEN} stroke={PEN} strokeWidth={w * 0.6} strokeLinejoin="round" /> : <path key={m.id} d={m.d} {...line(Math.max(w * 0.8, m.w * 0.7))} />;
        case "teeth": return <path key={m.id} d={m.d} fill="#fffdf6" />;
        case "tongue": return <path key={m.id} d={m.d} fill="#f2796d" />;
        case "visor": return <path key={m.id} d={m.d} fill={tone(m.color).fill ?? "#ffd952"} stroke={PEN} strokeWidth={w * 0.7} />;
      }
    })}
  </g>;
}

/** the edge of an eyelid: a shallow curve, not a ruled line */
function lidLine(p: [number, number][]): string { const a = p[0], b = p[p.length - 1], t = p[Math.floor(p.length / 2)], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; return `M${f1(a[0])} ${f1(a[1])}Q${f1(mx + (t[0] - mx) * 0.4)} ${f1(my + (t[1] - my) * 0.4)} ${f1(b[0])} ${f1(b[1])}`; }

const HATCH = 42;
export const FigArt: React.FC<{ fig: Fig; mood?: string }> = ({ fig, mood = "neutral" }) => {
  const tall = fig.body.H * fig.px, w = penFor(tall);
  return (
    <g>
      {fig.shadow ? <path d={shadow(fig.shadow)} {...line(2.4)} opacity={0.5} /> : null}
      {fig.groups.map((g) => {
        const solo = g.regions.length === 1, o = g.regions[0]?.grain ?? { x: 0, y: 0, rot: 0 };
        return (
          <g key={g.name}>
            <Held of={g} />
            {g.finger ? <path d={finger(g.finger)} transform={`translate(${f1(g.finger.x)} ${f1(g.finger.y)}) rotate(${f1(g.finger.rot)})`} fill={skinTone(g.finger.color)} stroke={PEN} strokeWidth={w * 1.15} strokeLinejoin="round" /> : null}
            <path d={g.d} fill={PAPER} fillRule="evenodd" />
            {g.regions.map((r) => regionArt(r, w, solo, g.joint && g.kind !== "head" ? 0 : 0.8))}
            {g.stain ? <Blot {...g.stain} /> : null}
            {g.kind === "held" ? null : <path d={hatchIn(g.line, { angle: HATCH, gap: 7.5, deep: Math.min(26, tall * 0.045), x: o.x, y: o.y, inset: 1, skip: g.joint })} {...line(w * 0.42)} opacity={0.6} />}
            {g.marks.length ? face(g, w, mood) : null}
            {/* the pen: once lightly, once more a hair lower and to the right, so the line swells on the shaded side */}
            <path d={g.inkD} {...line(w)} /><path d={g.inkD} {...line(w * 0.95)} transform={`translate(${f1(w * 0.42)} ${f1(w * 0.5)})`} />
            <WornOn of={g} />
          </g>
        );
      })}
    </g>
  );
};
/** one finger, straight up from the fist */
const finger = (q: { l: number; w: number }) => `M${f1(-q.w)} 0L${f1(-q.w * 0.9)} ${f1(-q.l + q.w)}Q${f1(-q.w * 0.8)} ${f1(-q.l)} 0 ${f1(-q.l)}Q${f1(q.w * 0.85)} ${f1(-q.l)} ${f1(q.w * 0.95)} ${f1(-q.l + q.w)}L${f1(q.w)} 0`;
/** tea on a clean shirt: brown marker gone over twice, a wet rim, a run and three drops */
const Blot: React.FC<{ x: number; y: number; r: number }> = ({ x, y, r }) => <g transform={`translate(${f1(x)} ${f1(y)}) scale(${f1(r / 40)})`}>
  <path d="M-40 -6C-44 -26 -24 -30 -14 -26C-6 -40 18 -36 22 -24C38 -26 46 -8 36 2C44 14 26 24 16 20L13 44C12 52 4 52 4 44L2 22C-10 30 -26 26 -27 14C-40 14 -44 4 -40 -6Z" fill="#c99a63" stroke="#8a5a34" strokeWidth={3.2} strokeLinejoin="round" />
  <path d="M-29 -4C-28 -18 -10 -18 -4 -22C8 -28 18 -16 26 -12C32 -4 20 6 10 8C-4 18 -28 12 -29 -4Z" fill="#a8703f" />
  <path d="M-22 6L-6 -16M-10 10L8 -18M4 8L20 -12" fill="none" stroke="#8a5a34" strokeWidth={2.4} strokeLinecap="round" />
  <path d="M46 20a5 6 0 1 0 .1 0M-46 26a4 5 0 1 0 .1 0M30 38a3.5 4.5 0 1 0 .1 0" fill="#a8703f" stroke="#8a5a34" strokeWidth={1.6} />
</g>;
/** the ground under somebody: a few quick strokes, never a grey blot */
function shadow(s: NonNullable<Fig["shadow"]>): string {
  let d = ""; const n = Math.max(5, Math.round(s.rx / 9)); for (let i = 0; i <= n; i++) { const u = (i / n) * 2 - 1, h = Math.sqrt(Math.max(0, 1 - u * u)) * s.ry, x = s.x + u * s.rx + 8; d += `M${f1(x + h * 0.7)} ${f1(s.y + 3 - h * 0.35)}L${f1(x - h * 0.7)} ${f1(s.y + 5 + h * 0.75)}`; }
  return d;
}

export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => { const n = d.now ?? alone(d); return <FigArt fig={figureAt(n)} mood={n.a.mood} />; };
/** drawn without a stage (a sheet, a picker): the character's recipe in the pose it was given */
const alone = (d: ActorDraw): FigNow => ({ recipe: recipeOf(d.char), sec: d.frame / 30, talk: d.talk, blink: d.blink, a: { who: d.char.id, x: 0, y: 0, scale: 1, face: 1, pose: d.pose, mood: d.mood, held: null, look: d.look, moveT: 1, walking: false, spot: "" } as unknown as FigNow["a"] });
