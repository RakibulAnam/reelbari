import React from "react";
import type { Solved } from "../../stage/rig";
import { rand } from "../../stage/seed";
import type { ClothNow, P } from "./cloth";
import type { PossessionNow } from "./possession";
import type { StateSet } from "./persistent";

/**
 * The small drawn pieces of the states module, in the stage's SVG. Every component draws in the ACTOR's own space
 * (the rig's pixels, facing right, y down, origin at the spot) from the solved joints, exactly where rig.tsx draws
 * the body, so a stage mounts them inside the actor's own transform, after the body. Cloth draws in picture space.
 * Each is a cartoon mark: a bandage is a white wrap, a black eye a purple ring, wet is drips and a sheen. Nothing
 * here can draw a wound or blood (rule 15). Bad input draws nothing.
 */

const INK = "#1d1b2e";
type HeadOpts = { /** the style's head scale (rig ActorDraw.body.head × the look's headK) */ headScale?: number };
/** a point in the head's own frame (the Flat face: eyes at x 10 and 48, y -6) to actor space */
function headPt(s: Solved, hx: number, hy: number, hs: number): P {
  const r = (s.headRot * Math.PI) / 180, x = hx * hs, y = hy * hs - (hs - 1) * 58;
  return { x: s.head.x + x * Math.cos(r) - y * Math.sin(r), y: s.head.y + x * Math.sin(r) + y * Math.cos(r) };
}
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const ang = (a: P, b: P) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
const ok = (s: Solved | null | undefined): s is Solved => !!s && [s.head, s.hip, s.elN, s.haN, s.knN, s.ftN].every((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));

/** A wrap of bandage across a limb at `at`, turned along the limb. */
const Wrap: React.FC<{ at: P; deg: number; w: number }> = ({ at, deg, w }) => (
  <g transform={`translate(${at.x.toFixed(1)} ${at.y.toFixed(1)}) rotate(${deg.toFixed(1)})`}>
    <rect x={-16} y={-w / 2} width={32} height={w} rx={6} fill="#fbfaf4" stroke={INK} strokeWidth={4} />
    <path d={`M-6 ${-w / 2 + 3} L-2 ${w / 2 - 3} M6 ${-w / 2 + 3} L10 ${w / 2 - 3}`} stroke="#d9d6c8" strokeWidth={3} />
  </g>
);

/**
 * The marks of a body's persistent states (persistent.ts StateSet) over a drawn actor. `frame` animates drips;
 * `wet` fades with the set's number (1 dripping .. 0.25 damp). `who` seeds where mud and stains fall, so a body
 * keeps the same splashes shot to shot.
 */
export const StateMarks: React.FC<{ s: Solved; states: StateSet; frame: number; who: string } & HeadOpts> = ({ s, states, frame, who, headScale = 1 }) => {
  if (!ok(s) || !states || !Object.keys(states).length) return null;
  const seed = 7919;
  const out: React.ReactNode[] = [];
  const hs = Number.isFinite(headScale) && headScale > 0 ? headScale : 1;
  if (states.muddy) {
    const k = Math.max(0.2, Math.min(1, states.muddy));
    for (const [a, b, tag] of [[s.knN, s.ftN, "n"], [s.knF, s.ftF, "f"]] as const) for (let i = 0; i < 2 + Math.round(k * 3); i++) {
      const p = lerp(a, b, 0.25 + rand(seed, `${who}.mud.${tag}.${i}`) * 0.75), r = 7 + rand(seed, `${who}.mudr.${tag}.${i}`) * 9;
      out.push(<ellipse key={`m${tag}${i}`} cx={p.x + (rand(seed, `${who}.mx.${tag}.${i}`) - 0.5) * 22} cy={p.y} rx={r * 1.3} ry={r} fill="#6b4a2b" opacity={0.78} />);
    }
  }
  if (states.holud) {
    const c = headPt(s, -6, 26, hs);
    out.push(<ellipse key="hc" cx={c.x} cy={c.y} rx={15 * hs} ry={9 * hs} fill="#f4c20d" opacity={0.75} />);
    const a = lerp(s.elN, s.haN, 0.5);
    out.push(<ellipse key="ha" cx={a.x} cy={a.y} rx={13} ry={8} fill="#f4c20d" opacity={0.7} />);
  }
  if (states.stained) for (const [h, tag] of [[s.haN, "n"], [s.haF, "f"]] as const) out.push(<circle key={`st${tag}`} cx={h.x + 4} cy={h.y + 3} r={9} fill="#7a4b22" opacity={0.65} />);
  if (states.torn) {
    const [a, b] = states.torn === "leg" ? [s.knN, s.ftN] : [s.elN, s.haN];
    const p = lerp(a, b, states.torn === "leg" ? 0.15 : 0.05), d = ang(a, b);
    out.push(<g key="torn" transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${d.toFixed(1)})`}><path d="M-4 -20 L6 -12 L-2 -4 L8 4 L-2 12 L6 20" fill="none" stroke={INK} strokeWidth={4} strokeLinejoin="round" /></g>);
  }
  if (states.bandaged) {
    if (states.bandaged === "head") {
      const a = headPt(s, -60, -34, hs), b = headPt(s, 72, -40, hs), mid = headPt(s, 6, -40, hs);
      out.push(<path key="bh" d={`M${a.x} ${a.y} Q${mid.x} ${mid.y - 10 * hs} ${b.x} ${b.y}`} fill="none" stroke={INK} strokeWidth={26 * hs} strokeLinecap="round" />);
      out.push(<path key="bh2" d={`M${a.x} ${a.y} Q${mid.x} ${mid.y - 10 * hs} ${b.x} ${b.y}`} fill="none" stroke="#fbfaf4" strokeWidth={19 * hs} strokeLinecap="round" />);
      const x = headPt(s, 40, -44, hs);
      out.push(<path key="bhx" d={`M${x.x - 7} ${x.y} H${x.x + 7} M${x.x} ${x.y - 7} V${x.y + 7}`} stroke="#d64545" strokeWidth={4} />);
    } else if (states.bandaged === "arm") out.push(<Wrap key="ba" at={lerp(s.elN, s.haN, 0.45)} deg={ang(s.elN, s.haN) + 90} w={36} />);
    else if (states.bandaged === "leg") out.push(<Wrap key="bl" at={lerp(s.knN, s.ftN, 0.4)} deg={ang(s.knN, s.ftN) + 90} w={44} />);
    else out.push(<circle key="bhd" cx={s.haN.x} cy={s.haN.y} r={21} fill="#fbfaf4" stroke={INK} strokeWidth={4} />);
  }
  if (states.black_eye) {
    const e = headPt(s, 48, -6, hs);
    out.push(<ellipse key="be" cx={e.x} cy={e.y} rx={23 * hs} ry={26 * hs} fill="none" stroke="#5b3a8c" strokeWidth={7 * hs} opacity={0.85} />);
  }
  if (states.tired) for (const ex of [10, 48]) {
    const a = headPt(s, ex - 13, 16, hs), b = headPt(s, ex + 13, 16, hs), c = headPt(s, ex, 24, hs);
    out.push(<path key={`tb${ex}`} d={`M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}`} fill="none" stroke="#7d6a8f" strokeWidth={3.5} strokeLinecap="round" />);
  }
  if (states.wet) {
    const k = Math.max(0.25, Math.min(1, states.wet));
    // a sheen down the body and drops falling from the hair and the hands, looping every 18 frames
    out.push(<path key="sh" d={`M${s.chest.x - 20} ${s.chest.y + 10} Q${s.chest.x - 26} ${(s.chest.y + s.hip.y) / 2} ${s.hip.x - 18} ${s.hip.y - 8}`} fill="none" stroke="#bfe6ff" strokeWidth={6} strokeLinecap="round" opacity={0.6 * k} />);
    const from = [headPt(s, -40, 40, hs), headPt(s, 30, 70, hs), s.haN, s.haF];
    from.forEach((p, i) => {
      if (k < 0.5 && i > 1) return;
      const u = ((frame + i * 7) % 18) / 18;
      out.push(<path key={`d${i}`} d={`M${p.x} ${p.y + 8 + u * 60} q-6 10 0 14 q6 -4 0 -14 Z`} fill="#8fd3ff" stroke={INK} strokeWidth={2.5} opacity={k * (1 - u * 0.6)} />);
    });
  }
  return <g>{out}</g>;
};

/** Glowing eyes on a possessed body (possession.ts PossessionNow.eye), with a soft halo; nothing when there is no glow. */
export const PossessionEyes: React.FC<{ s: Solved; p: PossessionNow | null; frame: number } & HeadOpts> = ({ s, p, frame, headScale = 1 }) => {
  if (!ok(s) || !p?.eye || p.eye.strength <= 0.01) return null;
  const hs = Number.isFinite(headScale) && headScale > 0 ? headScale : 1;
  const k = Math.max(0, Math.min(1, p.eye.strength)) * (0.85 + 0.15 * Math.sin(frame * 0.35));
  return (
    <g>
      {[10, 48].map((ex) => {
        const e = headPt(s, ex, -6, hs);
        return (
          <g key={ex}>
            <circle cx={e.x} cy={e.y} r={30 * hs} fill={p.eye!.color} opacity={0.22 * k} />
            <ellipse cx={e.x} cy={e.y} rx={14 * hs} ry={17 * hs} fill={p.eye!.color} opacity={0.95 * k} />
            <ellipse cx={e.x} cy={e.y} rx={5 * hs} ry={7 * hs} fill="#ffffff" opacity={k} />
          </g>
        );
      })}
    </g>
  );
};

/**
 * The spirit inside a body as a double exposure (A2 `ghostShow: double`): the same drawing again, a few pixels
 * behind the host (pass the lagged pose's drawing as children), tinted and faint. `amount` is PossessionNow.amount.
 */
export const DoubleExposure: React.FC<{ amount: number; dx?: number; dy?: number; tint?: string; children?: React.ReactNode }> = ({ amount, dx = -10, dy = -4, tint = "#bfefff", children }) => {
  const a = Number.isFinite(amount) ? Math.max(0, Math.min(1, amount)) : 0;
  if (a <= 0.01) return null;
  const id = `dx${Math.round(dx * 10)}${Math.round(dy * 10)}${tint.replace(/[^0-9a-z]/gi, "")}`;
  return (
    <g opacity={0.25 + 0.15 * a} transform={`translate(${dx} ${dy})`}>
      <defs><filter id={id}><feFlood floodColor={tint} result="c" /><feComposite in="c" in2="SourceAlpha" operator="in" /></filter></defs>
      <g filter={`url(#${id})`}>{children}</g>
    </g>
  );
};

/** A cloth object (cloth.ts clothAt) in picture space: filled quads shaded by how they hang, a net as cords. */
export const ClothView: React.FC<{ c: ClothNow | null; line?: boolean }> = ({ c, line = true }) => {
  if (!c || !c.pts?.length) return null;
  const { cols, rows, pts, spec } = c;
  const at = (i: number, j: number) => pts[j * cols + i];
  const color = spec.color ?? (spec.kind === "gamchha" ? "#c8312f" : spec.kind === "flag" ? "#2f7d4f" : spec.kind === "net" ? "#8b7a5a" : spec.kind === "saree_line" ? "#b83a7a" : "#e9e2cf");
  const color2 = spec.color2 ?? (spec.kind === "gamchha" ? "#f3efe4" : "#ffffff");
  const f = (p: P) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  const parts: React.ReactNode[] = [];
  if (line && spec.kind !== "flag" && spec.kind !== "kite_tail") {
    const a = at(0, 0), b = at(cols - 1, 0);
    parts.push(<path key="line" d={`M${a.x - 30} ${a.y} L${f(a)} L${f(b)} L${b.x + 30} ${b.y}`} fill="none" stroke="#3b3326" strokeWidth={3} />);
  }
  if (spec.kind === "flag") { const top = at(0, 0), bot = at(0, rows - 1); parts.push(<path key="pole" d={`M${top.x - 4} ${top.y - 14} V${bot.y + 260}`} stroke="#6b5a45" strokeWidth={8} strokeLinecap="round" />); }
  if (spec.kind === "kite_tail") {
    parts.push(<path key="tail" d={`M${pts.map(f).join(" L")}`} fill="none" stroke={INK} strokeWidth={3} />);
    pts.forEach((p, i) => { if (i && i % 2 === 0) parts.push(<path key={`bow${i}`} d={`M${p.x - 9} ${p.y - 6} L${p.x + 9} ${p.y + 6} L${p.x + 9} ${p.y - 6} L${p.x - 9} ${p.y + 6} Z`} fill={i % 4 ? color : color2} stroke={INK} strokeWidth={2} />); });
    return <g>{parts}</g>;
  }
  if (spec.kind === "net") {
    for (let j = 0; j < rows; j++) parts.push(<path key={`r${j}`} d={`M${[...Array(cols)].map((_, i) => f(at(i, j))).join(" L")}`} fill="none" stroke={color} strokeWidth={2.5} />);
    for (let i = 0; i < cols; i++) parts.push(<path key={`c${i}`} d={`M${[...Array(rows)].map((_, j) => f(at(i, j))).join(" L")}`} fill="none" stroke={color} strokeWidth={2.5} />);
    return <g>{parts}</g>;
  }
  for (let j = 0; j + 1 < rows; j++) for (let i = 0; i + 1 < cols; i++) {
    const a = at(i, j), b = at(i + 1, j), d = at(i, j + 1), e = at(i + 1, j + 1);
    // shade by how the cell is turned: a cell squeezed narrower than it hangs is turned away from the light
    const span = Math.hypot(b.x - a.x, b.y - a.y) + Math.hypot(e.x - d.x, e.y - d.y);
    const rest = 2 * (spec.w / (cols - 1));
    const shade = Math.max(0, Math.min(0.4, 0.4 * (1 - span / Math.max(1, rest))));
    const alt = spec.pattern === "checks" ? (i + j) % 2 === 1 : spec.pattern === "stripes" ? i % 2 === 1 : spec.pattern === "border" ? j >= rows - 2 : spec.kind === "gamchha" && (i + j) % 2 === 1;
    parts.push(<path key={`q${i}.${j}`} d={`M${f(a)} L${f(b)} L${f(e)} L${f(d)} Z`} fill={alt ? color2 : color} stroke={alt ? color2 : color} strokeWidth={0.8} />);
    if (shade > 0.02) parts.push(<path key={`s${i}.${j}`} d={`M${f(a)} L${f(b)} L${f(e)} L${f(d)} Z`} fill="#000" opacity={shade} />);
  }
  const edge = [...[...Array(cols)].map((_, i) => at(i, 0)), ...[...Array(rows)].map((_, j) => at(cols - 1, j)), ...[...Array(cols)].map((_, i) => at(cols - 1 - i, rows - 1)), ...[...Array(rows)].map((_, j) => at(0, rows - 1 - j))];
  parts.push(<path key="edge" d={`M${edge.map(f).join(" L")} Z`} fill="none" stroke={INK} strokeWidth={3.5} strokeLinejoin="round" />);
  return <g>{parts}</g>;
};
