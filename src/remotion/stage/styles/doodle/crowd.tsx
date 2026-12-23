import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { PAPER } from "./pen";

/**
 * People in the crowd, as anybody doodles them: a big head with two dots and a mouth, a coat of marker, pen arms and
 * legs. Lighter in line than the cast, so the cast stays in front. Drawn once per body, clothes, pose and frame; the
 * colours are the crowd layer's own variables, so one drawing dresses many.
 */
const INK = "#2f4090";
type P = { x: number; y: number };
const f1 = (n: number) => n.toFixed(1);
const run = (pts: P[]) => (pts.length === 3 ? `M${f1(pts[0].x)} ${f1(pts[0].y)}Q${f1(pts[1].x)} ${f1(pts[1].y)} ${f1(pts[2].x)} ${f1(pts[2].y)}` : `M${pts.map((p) => `${f1(p.x)} ${f1(p.y)}`).join("L")}`);
const pen = { fill: "none", stroke: INK, strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const limb = (key: string, pts: P[], w: number, fill: string) => <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={run(pts)} stroke={INK} strokeWidth={w + 3.2} /><path d={run(pts)} stroke={PAPER} strokeWidth={w} /><path d={run(pts)} stroke={fill} strokeWidth={w} opacity={0.72} /></g>;
const shape = (key: string, d: string, fill: string, op = 0.8) => <g key={key}><path d={d} fill={PAPER} /><path d={d} fill={fill} opacity={op} transform="translate(1.1 0.9)" /><path d={d} {...pen} /></g>;

export function Card({ body, outfit: o, pose, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  const s = skeleton(body, pose, frame), H = (BODY[body] ?? BODY.slim).h, w = (BODY[body] ?? BODY.slim).w, r = s.r * 1.5, cx = s.head.x, hy = s.head.y - s.r * 0.25, ny = s.sy + 0.02 * H, out: React.ReactNode[] = [];
  const sw = s.sw * 1.12, hw = s.hw * 1.25, edge = EDGE_POSES.has(pose), long = o.top === "sari" || o.top === "robe" || o.bottom === "lungi" || o.bottom === "skirt", dress = o.top === "sari" || o.top === "robe", tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock", child = body === "child";
  const skin = ghost ? "#e9eefb" : "var(--skin)", top = "var(--htop)", bot = "var(--hbot)", hair = o.head === "bald" || body === "elder" ? "#e3e6ee" : "var(--hair)", acc = "var(--hacc)";
  const face = `M${f1(cx - r)} ${f1(hy)}C${f1(cx - r)} ${f1(hy - r * 1.25)} ${f1(cx + r)} ${f1(hy - r * 1.25)} ${f1(cx + r)} ${f1(hy)}C${f1(cx + r)} ${f1(hy + r * 1.2)} ${f1(cx - r)} ${f1(hy + r * 1.2)} ${f1(cx - r)} ${f1(hy)}Z`;
  if (o.head === "long" && !ghost) out.push(shape("lh", `M${f1(cx - r * 1.05)} ${f1(hy - r * 0.2)}L${f1(cx + r * 1.05)} ${f1(hy - r * 0.2)}Q${f1(cx + r * 1.3)} ${f1(hy + r)} ${f1(cx + r * 0.9)} ${f1(ny + 0.1 * H)}L${f1(cx - r * 0.9)} ${f1(ny + 0.1 * H)}Q${f1(cx - r * 1.3)} ${f1(hy + r)} ${f1(cx - r * 1.05)} ${f1(hy - r * 0.2)}Z`, hair, 0.9));
  const lw = 0.062 * H * w, aw = 0.05 * H * Math.min(1.15, w), hem = Math.max(s.fL.y, s.fR.y) - 0.045 * H;
  if (!ghost) {
    const legs: [P, P, number][] = [[s.kL, s.fL, -1], [s.kR, s.fR, 1]];
    for (const [k, ft, d] of legs) {
      const hip = { x: d * hw * 0.55 + cx * 0.5, y: s.hip }, bare = long || o.bottom === "shorts" || o.top === "frock";
      out.push(limb(`l${d}`, [hip, k, ft], lw, bare ? skin : bot));
      if (o.bottom === "shorts" && !long) out.push(limb(`h${d}`, [hip, { x: (hip.x + k.x) / 2, y: (hip.y + k.y) / 2 + 0.03 * H }], lw * 1.3, bot));
      out.push(<ellipse key={`f${d}`} cx={f1(ft.x + d * 1.4)} cy={f1(ft.y - 1.6)} rx={4.2} ry={2.3} fill={INK} />);
    }
    if (long && !s.lap) { const span = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.055 * H, col = dress ? top : bot; out.push(shape("sk", `M${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}L${f1(cx + hw)} ${f1(s.hip - 0.03 * H)}Q${f1(span)} ${f1((s.hip + hem) / 2)} ${f1(span)} ${f1(hem)}Q0 ${f1(hem + 3)} ${f1(-span)} ${f1(hem)}Q${f1(-span)} ${f1((s.hip + hem) / 2)} ${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}Z`, col), <path key="sf" d={`M${f1(-span * 0.35)} ${f1(hem - 1)}l1.5 ${f1(-0.13 * H)}M${f1(span * 0.4)} ${f1(hem - 1)}l-1.5 ${f1(-0.1 * H)}`} {...pen} strokeWidth={0.9} />); }
    if (long && s.lap) out.push(shape("lp", `M${f1(s.kL.x - 3)} ${f1(s.kL.y + 3)}Q0 ${f1(s.hip - 0.08 * H)} ${f1(s.kR.x + 3)} ${f1(s.kR.y + 3)}Q0 4 ${f1(s.kL.x - 3)} ${f1(s.kL.y + 3)}Z`, dress ? top : bot));
  }
  // the coat: one rounded shape, longer for a panjabi, a kameez or a frock; a ghost is all coat
  const low = ghost ? -0.08 * H : tunic && !s.lap && !edge ? s.hip + (o.top === "frock" ? 0.2 : 0.24) * H : s.hip + 0.03 * H, fl = ghost ? 1.6 : tunic ? 1.35 : 1.08;
  out.push(shape("to", `M${f1(cx - sw)} ${f1(ny + 0.05 * H)}Q${f1(cx - sw * 0.9)} ${f1(ny - 1)} ${f1(cx)} ${f1(ny - 1.5)}Q${f1(cx + sw * 0.9)} ${f1(ny - 1)} ${f1(cx + sw)} ${f1(ny + 0.05 * H)}L${f1(cx + hw * fl)} ${f1(low)}${ghost ? `q${f1(-hw * 0.55)} 6 ${f1(-hw * 1.07)} 0t${f1(-hw * 1.07)} 0t${f1(-hw * 1.06)} 0` : `Q${f1(cx)} ${f1(low + 2.5)} ${f1(cx - hw * fl)} ${f1(low)}`}Z`, ghost ? "#dfe6fa" : o.top === "sari" ? acc : top));
  if (!ghost) out.push(<path key="ht" d={[0.2, 0.36, 0.52, 0.68, 0.84].map((u) => { const y = ny + 0.05 * H + (low - ny - 0.05 * H) * u, x = cx + (sw + (hw * fl - sw) * u) - 1.6; return `M${f1(x)} ${f1(y - 3)}l${f1(-sw * 0.42)} ${f1(sw * 0.36)}`; }).join("")} {...pen} strokeWidth={1.1} opacity={0.75} />);
  if (!ghost && o.top === "sari") out.push(shape("pa", `M${f1(cx + sw)} ${f1(ny + 0.03 * H)}L${f1(cx + sw * 0.2)} ${f1(ny - 1)}L${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}L${f1(cx - hw * 0.8)} ${f1(s.hip + 0.05 * H)}Z`, top));
  if (!ghost && o.top === "shirt" && !back) out.push(<path key="bt" d={`M${f1(cx)} ${f1(ny)}V${f1(low)}M${f1(cx - 4)} ${f1(ny)}l4 4l4 -4`} {...pen} strokeWidth={0.9} />);
  if (o.extra === "bag") out.push(back ? shape("bg", `M${f1(cx - sw * 0.75)} ${f1(ny + 3)}H${f1(cx + sw * 0.75)}V${f1(ny + 0.23 * H)}H${f1(cx - sw * 0.75)}Z`, acc) : <path key="bg" d={`M${f1(cx - sw * 0.6)} ${f1(ny)}v${f1(0.2 * H)}M${f1(cx + sw * 0.6)} ${f1(ny)}v${f1(0.2 * H)}`} {...pen} strokeWidth={2.2} />);
  for (const [e, a, d] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]) {
    const sh = { x: cx + d * sw * 0.86, y: ny + 0.045 * H };
    out.push(limb(`a${d}`, [sh, e, a], aw, ghost ? "#dfe6fa" : skin));
    if (!ghost && o.top !== "vest" && o.top !== "sari") out.push(limb(`s${d}`, tunic || dress ? [sh, e, { x: e.x + (a.x - e.x) * 0.7, y: e.y + (a.y - e.y) * 0.7 }] : [sh, { x: (sh.x + e.x) / 2, y: (sh.y + e.y) / 2 + 1 }], aw * 1.15, top));
  }
  if (o.extra === "stick" && !s.lap) out.push(<path key="st" d={`M${f1(s.aR.x)} ${f1(s.aR.y - 5)}L${f1(s.aR.x + 3)} ${edge ? f1(0.27 * H) : 0}`} {...pen} strokeWidth={2.4} />);
  if (o.extra === "gamchha" || o.extra === "orna") out.push(shape("gm", `M${f1(cx - sw * 0.7)} ${f1(ny + 1)}Q${f1(cx)} ${f1(ny + 7)} ${f1(cx + sw * 0.7)} ${f1(ny + 1)}L${f1(cx + sw * 0.85)} ${f1(ny + 0.17 * H)}L${f1(cx + sw * 0.45)} ${f1(ny + 0.17 * H)}L${f1(cx + sw * 0.35)} ${f1(ny + 6)}Q${f1(cx)} ${f1(ny + 10)} ${f1(cx - sw * 0.7)} ${f1(ny + 1)}Z`, acc));
  // the head
  if (o.head === "cover" && !ghost) out.push(shape("cv", `M${f1(cx - r * 1.28)} ${f1(ny + 3)}C${f1(cx - r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.28)} ${f1(ny + 3)}Q${f1(cx)} ${f1(ny + 6)} ${f1(cx - r * 1.28)} ${f1(ny + 3)}Z`, o.top === "sari" ? top : acc));
  const hidden = back && o.head !== "bald";
  if (!(hidden && o.head === "cover")) out.push(shape("hd", face, hidden ? hair : skin, hidden ? 0.9 : 0.72));
  if (!back && !ghost && o.head !== "bald") out.push(shape("hr", o.head === "cover" ? `M${f1(cx - r * 0.94)} ${f1(hy - r * 0.3)}Q${f1(cx)} ${f1(hy - r * 1.6)} ${f1(cx + r * 0.94)} ${f1(hy - r * 0.3)}Q${f1(cx)} ${f1(hy - r * 0.95)} ${f1(cx - r * 0.94)} ${f1(hy - r * 0.3)}Z` : `M${f1(cx - r * 1.04)} ${f1(hy + r * 0.05)}C${f1(cx - r * 1.15)} ${f1(hy - r * 1.45)} ${f1(cx + r * 1.15)} ${f1(hy - r * 1.45)} ${f1(cx + r * 1.04)} ${f1(hy + r * 0.05)}Q${f1(cx + r * 0.7)} ${f1(hy - r * 0.55)} ${f1(cx + r * 0.1)} ${f1(hy - r * 0.5)}Q${f1(cx - r * 0.75)} ${f1(hy - r * 0.42)} ${f1(cx - r * 1.04)} ${f1(hy + r * 0.05)}Z`, hair, 0.9));
  if (o.head === "bald" && !back) out.push(<path key="tf" d={`M${f1(cx - r)} ${f1(hy + 1)}q-3 -3 -0.6 -6M${f1(cx + r)} ${f1(hy + 1)}q3 -3 0.6 -6`} {...pen} strokeWidth={2} />);
  if (o.head === "bun") out.push(shape("bn", `M${f1(cx - r * 0.5)} ${f1(hy - r * 1.1)}a${f1(r * 0.5)} ${f1(r * 0.5)} 0 1 1 ${f1(r)} 0a${f1(r * 0.5)} ${f1(r * 0.4)} 0 1 1 ${f1(-r)} 0Z`, hair, 0.9));
  if (o.head === "plait") out.push(limb("pl", [{ x: cx + r * 0.9, y: hy + r * 0.2 }, { x: cx + r * 1.35, y: ny }, { x: cx + r * 1.1, y: ny + 0.12 * H }], 3.4, hair));
  if (!back) {
    const glad = pose === "cheer" || pose === "sitg_cheer" || pose === "site_cheer", scared = pose === "panic", ey = hy + r * 0.12, e = r * 0.36;
    out.push(<g key="fc"><circle cx={f1(cx - e)} cy={f1(ey)} r={child ? 1.5 : 1.35} fill={INK} /><circle cx={f1(cx + e)} cy={f1(ey)} r={child ? 1.5 : 1.35} fill={INK} />{glad ? <path d={`M${f1(cx - r * 0.34)} ${f1(hy + r * 0.38)}Q${f1(cx)} ${f1(hy + r * 1.05)} ${f1(cx + r * 0.34)} ${f1(hy + r * 0.38)}Z`} fill="#f2857a" stroke={INK} strokeWidth={1.1} strokeLinejoin="round" /> : scared || ghost ? <ellipse cx={f1(cx)} cy={f1(hy + r * 0.56)} rx={f1(r * 0.17)} ry={f1(r * 0.23)} fill={INK} /> : <path d={`M${f1(cx - r * 0.22)} ${f1(hy + r * 0.5)}q${f1(r * 0.22)} ${f1(r * 0.17)} ${f1(r * 0.44)} 0`} {...pen} />}{(body === "tall" || body === "broad" || body === "elder") && !long && !ghost ? <path d={`M${f1(cx - r * 0.34)} ${f1(hy + r * 0.4)}q${f1(r * 0.17)} -2 ${f1(r * 0.34)} 0q${f1(r * 0.17)} -2 ${f1(r * 0.34)} 0`} {...pen} strokeWidth={1.7} /> : null}</g>);
  }
  if (o.extra === "basket") out.push(shape("bk", `M${f1(cx - r * 1.35)} ${f1(hy - r * 1.75)}L${f1(cx + r * 1.35)} ${f1(hy - r * 1.75)}L${f1(cx + r * 0.95)} ${f1(hy - r * 0.9)}L${f1(cx - r * 0.95)} ${f1(hy - r * 0.9)}Z`, "#e8c48a"));
  return <g>{out}</g>;
}
