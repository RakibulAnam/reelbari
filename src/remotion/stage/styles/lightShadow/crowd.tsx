import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { lampFor, tone } from "./lamp";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";

/**
 * People in the crowd: small flat puppets, one dark shape with a little of their own cloth showing through and a thin
 * lit edge. No eyes: they are farther from the cloth than whoever acts, so they are only a shade darker than the wall and never
 * as black as the leads.
 */
type P = { x: number; y: number };
const f1 = (n: number) => n.toFixed(1);
let INK = "#54301c", RIM = "#a5602c";
const limb = (key: string, pts: P[], w: number, cloth?: string) => { const d = `M${pts.map((p) => `${f1(p.x)} ${f1(p.y)}`).join("L")}`; return <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={RIM} strokeWidth={w + 1} opacity={0.6} /><path d={d} stroke={INK} strokeWidth={w} />{cloth ? <path d={d} stroke={cloth} strokeWidth={w} opacity={0.1} /> : null}</g>; };
const cut = (key: string, d: string, cloth?: string, k = 0.42) => <g key={key}><path d={d} fill={INK} stroke={RIM} strokeWidth={1} strokeOpacity={0.65} strokeLinejoin="round" />{cloth ? <path d={d} fill={cloth} opacity={k * 0.3} /> : null}</g>;

export function Card({ body, outfit: o, pose, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  const lamp = lampFor(false); INK = tone(lamp, 40); RIM = tone(lamp, 53);
  const s = skeleton(body, pose, frame), B = BODY[body] ?? BODY.slim, H = B.h, w = B.w, r = s.r * 1.22, cx = s.head.x, hy = s.head.y, ny = s.sy + 0.02 * H, out: React.ReactNode[] = [], sw = s.sw * 1.1, hw = s.hw * 1.25;
  const edge = EDGE_POSES.has(pose), dress = o.top === "sari" || o.top === "robe", long = dress || o.bottom === "lungi" || o.bottom === "skirt", tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock", top = "var(--top)", bot = "var(--bot)", acc = "var(--acc)", lw = 0.06 * H * w, aw = 0.046 * H * Math.min(1.15, w);
  const hem = Math.max(s.fL.y, s.fR.y) - 0.045 * H;
  if (!ghost) {
    for (const [k, ft, d] of [[s.kL, s.fL, -1], [s.kR, s.fR, 1]] as [P, P, number][]) { out.push(limb(`l${d}`, [{ x: d * hw * 0.55 + cx * 0.5, y: s.hip }, k, ft], lw, long ? undefined : bot)); out.push(<ellipse key={`f${d}`} cx={f1(ft.x + 1.6)} cy={f1(ft.y - 1.4)} rx={4.4} ry={2.2} fill={INK} />); }
    if (long && !s.lap) { const q = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.055 * H; out.push(cut("sk", `M${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}L${f1(cx + hw)} ${f1(s.hip - 0.03 * H)}Q${f1(q)} ${f1((s.hip + hem) / 2)} ${f1(q)} ${f1(hem)}H${f1(-q)}Q${f1(-q)} ${f1((s.hip + hem) / 2)} ${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}Z`, dress ? top : bot), <path key="sd" d={`M${f1(-q + 3)} ${f1(hem - 3)}H${f1(q - 2)}`} stroke={RIM} strokeWidth={1.7} strokeDasharray="0 4" strokeLinecap="round" opacity={0.75} />); }
    if (long && s.lap) out.push(cut("lp", `M${f1(s.kL.x - 3)} ${f1(s.kL.y + 3)}Q0 ${f1(s.hip - 0.08 * H)} ${f1(s.kR.x + 3)} ${f1(s.kR.y + 3)}Q0 4 ${f1(s.kL.x - 3)} ${f1(s.kL.y + 3)}Z`, dress ? top : bot));
  }
  const low = ghost ? -0.08 * H : tunic && !s.lap && !edge ? s.hip + 0.23 * H : s.hip + 0.03 * H, fl = ghost ? 1.6 : tunic ? 1.35 : 1.08;
  out.push(cut("to", `M${f1(cx - sw)} ${f1(ny + 0.05 * H)}Q${f1(cx - sw * 0.9)} ${f1(ny - 1)} ${f1(cx)} ${f1(ny - 1.5)}Q${f1(cx + sw * 0.9)} ${f1(ny - 1)} ${f1(cx + sw)} ${f1(ny + 0.05 * H)}L${f1(cx + hw * fl)} ${f1(low)}H${f1(cx - hw * fl)}Z`, ghost ? "#dfe8ff" : top, ghost ? 0.6 : 0.45));
  if (!ghost && o.top === "sari") out.push(cut("pa", `M${f1(cx + sw)} ${f1(ny + 0.03 * H)}L${f1(cx + sw * 0.2)} ${f1(ny - 1)}L${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}L${f1(cx - hw * 0.8)} ${f1(s.hip + 0.05 * H)}Z`, acc));
  if (o.extra === "bag" && back) out.push(cut("bg", `M${f1(cx - sw * 0.75)} ${f1(ny + 3)}H${f1(cx + sw * 0.75)}V${f1(ny + 0.23 * H)}H${f1(cx - sw * 0.75)}Z`, acc));
  for (const [e, a, d] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]) { const sh = { x: cx + d * sw * 0.86, y: ny + 0.045 * H }; out.push(limb(`a${d}`, [sh, e, a], aw)); if (!ghost && o.top !== "vest" && o.top !== "sari") out.push(limb(`s${d}`, tunic || dress ? [sh, e, { x: e.x + (a.x - e.x) * 0.6, y: e.y + (a.y - e.y) * 0.6 }] : [sh, { x: (sh.x + e.x) / 2, y: (sh.y + e.y) / 2 }], aw * 1.12, top)); }
  if (o.extra === "stick" && !s.lap) out.push(<path key="st" d={`M${f1(s.aR.x)} ${f1(s.aR.y - 5)}L${f1(s.aR.x + 3)} ${edge ? f1(0.27 * H) : 0}`} stroke={INK} strokeWidth={2.4} strokeLinecap="round" />);
  if (o.extra === "gamchha" || o.extra === "orna") out.push(cut("gm", `M${f1(cx - sw * 0.7)} ${f1(ny + 1)}Q${f1(cx)} ${f1(ny + 7)} ${f1(cx + sw * 0.7)} ${f1(ny + 1)}L${f1(cx + sw * 0.8)} ${f1(ny + 0.17 * H)}H${f1(cx + sw * 0.42)}L${f1(cx + sw * 0.35)} ${f1(ny + 6)}Q${f1(cx)} ${f1(ny + 10)} ${f1(cx - sw * 0.7)} ${f1(ny + 1)}Z`, acc, 0.6));
  // the head in profile: a round skull, a nose, a chin
  const head = `M${f1(cx - r * 0.55)} ${f1(ny + 2)}L${f1(cx - r * 0.62)} ${f1(hy + r * 0.7)}C${f1(cx - r * 1.3)} ${f1(hy)} ${f1(cx - r)} ${f1(hy - r * 1.1)} ${f1(cx)} ${f1(hy - r * 1.08)}C${f1(cx + r * 0.75)} ${f1(hy - r * 1.05)} ${f1(cx + r * 0.92)} ${f1(hy - r * 0.5)} ${f1(cx + r * 0.88)} ${f1(hy - r * 0.12)}L${f1(cx + r * 1.24)} ${f1(hy + r * 0.24)}L${f1(cx + r * 0.9)} ${f1(hy + r * 0.34)}L${f1(cx + r * 0.94)} ${f1(hy + r * 0.62)}Q${f1(cx + r * 0.8)} ${f1(hy + r * 1.02)} ${f1(cx + r * 0.3)} ${f1(hy + r * 0.96)}L${f1(cx + r * 0.4)} ${f1(ny + 2)}Z`;
  if (o.head === "long" && !ghost) out.push(cut("lh", `M${f1(cx + r * 0.2)} ${f1(hy - r * 1.05)}C${f1(cx - r * 1.5)} ${f1(hy - r * 1.2)} ${f1(cx - r * 1.4)} ${f1(hy + r)} ${f1(cx - r * 1.3)} ${f1(ny + 0.1 * H)}H${f1(cx - r * 0.3)}Z`));
  out.push(cut("hd", head, ghost ? "#dfe8ff" : undefined, 0.5));
  if (o.head === "cover" && !ghost) out.push(cut("cv", `M${f1(cx + r * 0.6)} ${f1(hy - r * 0.9)}C${f1(cx - r * 0.4)} ${f1(hy - r * 1.7)} ${f1(cx - r * 1.6)} ${f1(hy - r)} ${f1(cx - r * 1.3)} ${f1(ny + 4)}H${f1(cx + r * 0.3)}Q${f1(cx - r * 0.5)} ${f1(hy)} ${f1(cx + r * 0.6)} ${f1(hy - r * 0.9)}Z`, dress ? top : acc, 0.55));
  if (o.head === "bun") out.push(cut("bn", `M${f1(cx - r * 1.5)} ${f1(hy - r * 0.3)}a${f1(r * 0.42)} ${f1(r * 0.42)} 0 1 1 ${f1(r * 0.84)} 0a${f1(r * 0.42)} ${f1(r * 0.42)} 0 1 1 ${f1(-r * 0.84)} 0Z`));
  if (o.head === "plait") out.push(limb("pl", [{ x: cx - r * 0.9, y: hy + r * 0.2 }, { x: cx - r * 1.35, y: ny }, { x: cx - r * 1.1, y: ny + 0.12 * H }], 3.2));
  if (o.extra === "basket") out.push(cut("bk", `M${f1(cx - r * 1.35)} ${f1(hy - r * 1.75)}H${f1(cx + r * 1.35)}L${f1(cx + r * 0.95)} ${f1(hy - r * 0.95)}H${f1(cx - r * 0.95)}Z`, "#e0a04a", 0.6));
  return <g>{out}</g>;
}
