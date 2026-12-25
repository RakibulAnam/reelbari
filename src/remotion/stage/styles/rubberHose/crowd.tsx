import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { INK } from "./ink";
import { show } from "./show";

/**
 * People in the crowd: extras from the same studio, on the same hoses, with a thinner line and dots for eyes, so the
 * cast stays in front. Drawn once per body, clothes, pose and frame; the colours are the crowd layer's own variables.
 */
type P = { x: number; y: number };
const f1 = (n: number) => n.toFixed(1), LINE = "#86694c", EYE = "#4d3828";
const pen = { fill: "none", stroke: LINE, strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** a hose from a to c that bends through b */
const hose = (a: P, b: P, c: P) => { const q = { x: 2 * b.x - (a.x + c.x) / 2, y: 2 * b.y - (a.y + c.y) / 2 }; return `M${f1(a.x)} ${f1(a.y)}Q${f1(b.x + (q.x - b.x) * 0.8)} ${f1(b.y + (q.y - b.y) * 0.8)} ${f1(c.x)} ${f1(c.y)}`; };
/** laid over a colour the crowd brings: they are painted into the backdrop, thin and pale as on paper, so the cast in full ink stays in front */
const over = (fill: string) => (fill === "var(--skin)" ? "#ecc493" : fill.startsWith("var(--h") && fill !== "var(--hair)" ? "#dcc296" : undefined);
const tube = (key: string, d: string, w: number, fill: string, cap: "round" | "butt" = "round") => <g key={key} fill="none" strokeLinecap={cap}><path d={d} stroke={LINE} strokeWidth={w + 2.4} /><path d={d} stroke={fill} strokeWidth={w} />{over(fill) ? <path d={d} stroke={over(fill)} strokeWidth={w} opacity={fill === "var(--skin)" ? 0.8 : 0.74} /> : null}</g>;
/** the crowd's bright cloth, yellowed like everything else on this film */
const shape = (key: string, d: string, fill: string) => <g key={key}><path d={d} fill={fill} />{over(fill) ? <path d={d} fill={over(fill)} opacity={0.74} /> : null}<path d={d} fill="none" stroke={LINE} strokeWidth={1.2} strokeLinejoin="round" /></g>;

export function Card({ body, outfit: o, pose: asked, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  // everybody is somebody: one of five tempers by what they wear, and when the story's own people jump for joy most of them do too
  const temper = (o.top.length * 7 + o.head.length * 3 + body.length * 5 + String(o.extra ?? "").length + String(o.bottom).length) % 5, S = show(), joy = S.joy && !ghost && temper !== 3, pose: Pose = joy && !/cheer|panic/.test(asked) ? (EDGE_POSES.has(asked) ? "site_cheer" : /^sit/.test(asked) ? asked : "cheer") : asked;
  const s = skeleton(body, pose, frame), B = BODY[body] ?? BODY.slim, H = B.h, r = s.r * 1.34, cx = s.head.x, hy = s.head.y - s.r * 0.25, ny = s.sy + 0.02 * H, out: React.ReactNode[] = [], sw = s.sw, hw = s.hw * 1.3, edge = EDGE_POSES.has(pose);
  const dress = o.top === "sari" || o.top === "robe", long = dress || o.bottom === "lungi" || o.bottom === "skirt", tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock";
  const skin = ghost ? "#efe6cf" : "var(--skin)", top = ghost ? "#efe6cf" : "var(--htop)", bot = "var(--hbot)", hair = body === "elder" ? "#d9cbb0" : o.head === "bald" ? "#6d5a48" : "var(--hair)", acc = "var(--hacc)", lw = 0.045 * H, aw = 0.038 * H;
  if (o.head === "long" && !ghost) out.push(shape("lh", `M${f1(cx - r * 1.08)} ${f1(hy)}Q${f1(cx - r * 1.4)} ${f1(hy + r * 1.3)} ${f1(cx - r)} ${f1(ny + 0.09 * H)}H${f1(cx + r)}Q${f1(cx + r * 1.4)} ${f1(hy + r * 1.3)} ${f1(cx + r * 1.08)} ${f1(hy)}Z`, hair));
  if (!ghost) for (const [k, ft, d] of [[s.kL, s.fL, -1], [s.kR, s.fR, 1]] as [P, P, number][]) {
    const hip = { x: d * hw * 0.5 + cx * 0.5, y: s.hip }, an = { x: ft.x, y: ft.y - 3 }, bare = long || o.bottom === "shorts" || o.top === "frock", kn = { x: k.x + d * 1.6, y: k.y };
    out.push(tube(`l${d}`, hose(hip, kn, an), lw, bare ? skin : bot, "butt"));
    out.push(<ellipse key={`f${d}`} cx={f1(ft.x + d * 2.4)} cy={f1(ft.y - 2.4)} rx={5.6} ry={3.2} fill={INK} />);
  }
  const hem = Math.max(s.fL.y, s.fR.y) - 0.06 * H, spanX = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.05 * H;
  if (!ghost && long) out.push(shape("sk", s.lap ? `M${f1(s.kL.x - 4)} ${f1(s.kL.y + 4)}Q0 ${f1(s.hip - 0.09 * H)} ${f1(s.kR.x + 4)} ${f1(s.kR.y + 4)}Q0 5 ${f1(s.kL.x - 4)} ${f1(s.kL.y + 4)}Z` : `M${f1(cx - hw)} ${f1(s.hip - 0.04 * H)}H${f1(cx + hw)}Q${f1(spanX * 0.9)} ${f1((s.hip + hem) / 2)} ${f1(spanX)} ${f1(hem)}Q0 ${f1(hem + 5)} ${f1(-spanX)} ${f1(hem)}Q${f1(-spanX * 0.9)} ${f1((s.hip + hem) / 2)} ${f1(cx - hw)} ${f1(s.hip - 0.04 * H)}Z`, dress ? top : bot));
  // a bean of a body
  const low = ghost ? -0.06 * H : tunic && !s.lap && !edge ? s.hip + 0.2 * H : s.hip + 0.03 * H, fl = ghost ? 1.6 : tunic ? 1.45 : 1.12;
  out.push(shape("to", `M${f1(cx - sw * 0.8)} ${f1(ny + 1)}Q${f1(cx)} ${f1(ny - 3)} ${f1(cx + sw * 0.8)} ${f1(ny + 1)}C${f1(cx + sw * 1.2)} ${f1(ny + 0.1 * H)} ${f1(cx + hw * fl)} ${f1(low - 0.1 * H)} ${f1(cx + hw * fl)} ${f1(low)}${ghost ? `q${f1(-hw * 0.55)} 7 ${f1(-hw * 1.07)} 0t${f1(-hw * 1.07)} 0t${f1(-hw * 1.06)} 0` : `Q${f1(cx)} ${f1(low + 5)} ${f1(cx - hw * fl)} ${f1(low)}`}C${f1(cx - hw * fl)} ${f1(low - 0.1 * H)} ${f1(cx - sw * 1.2)} ${f1(ny + 0.1 * H)} ${f1(cx - sw * 0.8)} ${f1(ny + 1)}Z`, o.top === "sari" && !ghost ? acc : top));
  if (!ghost && o.top === "sari") out.push(shape("pa", `M${f1(cx + sw)} ${f1(ny + 0.03 * H)}L${f1(cx + sw * 0.1)} ${f1(ny)}L${f1(cx - hw)} ${f1(s.hip - 0.04 * H)}L${f1(cx - hw)} ${f1(s.hip + 0.05 * H)}Z`, top));
  if (!ghost && o.top === "shirt" && !back) out.push(<path key="bt" d={`M${f1(cx)} ${f1(ny + 6)}v0.1M${f1(cx)} ${f1(ny + 13)}v0.1M${f1(cx)} ${f1(ny + 20)}v0.1`} {...pen} strokeWidth={3} />);
  if (o.extra === "bag") out.push(back ? shape("bg", `M${f1(cx - sw * 0.75)} ${f1(ny + 3)}H${f1(cx + sw * 0.75)}V${f1(ny + 0.23 * H)}H${f1(cx - sw * 0.75)}Z`, acc) : <path key="bg" d={`M${f1(cx - sw * 0.6)} ${f1(ny)}v${f1(0.2 * H)}M${f1(cx + sw * 0.6)} ${f1(ny)}v${f1(0.2 * H)}`} {...pen} strokeWidth={2.6} />);
  for (const [e, a, d] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]) {
    const sh = { x: cx + d * sw * 0.78, y: ny + 0.05 * H }, el = { x: e.x + d * 1.8, y: e.y };
    out.push(tube(`a${d}`, hose(sh, el, a), aw, skin));
    if (!ghost && o.top !== "vest" && o.top !== "sari") out.push(tube(`s${d}`, tunic || dress ? hose(sh, el, { x: el.x + (a.x - el.x) * 0.75, y: el.y + (a.y - el.y) * 0.75 }) : `M${f1(sh.x)} ${f1(sh.y)}L${f1((sh.x + el.x) / 2)} ${f1((sh.y + el.y) / 2)}`, aw * 1.3, top, "butt"));
    out.push(<g key={`m${d}`}><circle cx={f1(a.x)} cy={f1(a.y)} r={f1(aw * 0.95)} fill={skin} />{ghost ? null : <circle cx={f1(a.x)} cy={f1(a.y)} r={f1(aw * 0.95)} fill="#ecc493" opacity={0.8} />}<circle cx={f1(a.x)} cy={f1(a.y)} r={f1(aw * 0.95)} fill="none" stroke={LINE} strokeWidth={1.4} /></g>);
  }
  if (o.extra === "stick" && !s.lap) out.push(<path key="st" d={`M${f1(s.aR.x)} ${f1(s.aR.y - 5)}L${f1(s.aR.x + 3)} ${edge ? f1(0.27 * H) : 0}`} {...pen} strokeWidth={2.8} />);
  if (o.extra === "gamchha" || o.extra === "orna") out.push(shape("gm", `M${f1(cx - sw * 0.7)} ${f1(ny + 1)}Q${f1(cx)} ${f1(ny + 7)} ${f1(cx + sw * 0.7)} ${f1(ny + 1)}L${f1(cx + sw * 0.85)} ${f1(ny + 0.17 * H)}H${f1(cx + sw * 0.45)}L${f1(cx + sw * 0.35)} ${f1(ny + 6)}Q${f1(cx)} ${f1(ny + 10)} ${f1(cx - sw * 0.7)} ${f1(ny + 1)}Z`, acc));
  // the head
  if (o.head === "cover" && !ghost) out.push(shape("cv", `M${f1(cx - r * 1.28)} ${f1(ny + 3)}C${f1(cx - r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.28)} ${f1(ny + 3)}Q${f1(cx)} ${f1(ny + 6)} ${f1(cx - r * 1.28)} ${f1(ny + 3)}Z`, o.top === "sari" ? top : acc));
  const hidden = back && o.head !== "bald";
  if (!(hidden && o.head === "cover")) out.push(<ellipse key="hd" cx={f1(cx)} cy={f1(hy)} rx={f1(r * 1.02)} ry={f1(r * 0.98)} fill={hidden ? hair : skin} stroke={LINE} strokeWidth={1.2} />); if (!(hidden && o.head === "cover") && !hidden && !ghost) out.push(<ellipse key="hw" cx={f1(cx)} cy={f1(hy)} rx={f1(r * 0.96)} ry={f1(r * 0.92)} fill="#ecc493" opacity={0.8} />);
  if (!back && !ghost && (o.head !== "bald" || body !== "elder")) out.push(shape("hr", `M${f1(cx - r * 1.02)} ${f1(hy + r * 0.05)}C${f1(cx - r * 1.15)} ${f1(hy - r * 1.42)} ${f1(cx + r * 1.15)} ${f1(hy - r * 1.42)} ${f1(cx + r * 1.02)} ${f1(hy + r * 0.05)}Q${f1(cx + r * 0.7)} ${f1(hy - r * 0.6)} ${f1(cx)} ${f1(hy - r * 0.52)}Q${f1(cx - r * 0.7)} ${f1(hy - r * 0.6)} ${f1(cx - r * 1.02)} ${f1(hy + r * 0.05)}Z`, hair));
  if (o.head === "bun") out.push(<circle key="bn" cx={f1(cx)} cy={f1(hy - r * 1.15)} r={f1(r * 0.42)} fill={hair} stroke={LINE} strokeWidth={1.2} />);
  if (o.head === "plait") out.push(tube("pl", hose({ x: cx + r * 0.9, y: hy + r * 0.2 }, { x: cx + r * 1.45, y: ny }, { x: cx + r * 1.1, y: ny + 0.12 * H }), 3.4, hair));
  if (!back) {
    const glad = joy || pose === "cheer" || pose === "sitg_cheer" || pose === "site_cheer", scared = pose === "panic", ey = hy + r * 0.02, e = r * 0.33;
    out.push(<g key="fc"><ellipse cx={f1(cx - e)} cy={f1(ey)} rx={1.5} ry={f1(r * 0.26)} fill={EYE} /><ellipse cx={f1(cx + e)} cy={f1(ey)} rx={1.5} ry={f1(r * 0.26)} fill={EYE} />{glad ? <path d={`M${f1(cx - r * 0.42)} ${f1(hy + r * 0.36)}Q${f1(cx)} ${f1(hy + r * 1.1)} ${f1(cx + r * 0.42)} ${f1(hy + r * 0.36)}Z`} fill="#7a2c20" stroke={LINE} strokeWidth={1.2} strokeLinejoin="round" /> : scared || ghost || show().mood === "danger" || show().mood === "fear" ? <ellipse cx={f1(cx)} cy={f1(hy + r * 0.56)} rx={f1(r * 0.17)} ry={f1(r * 0.24)} fill="#54201a" /> : S.mood === "glad" && temper % 2 === 0 ? <path d={`M${f1(cx - r * 0.34)} ${f1(hy + r * 0.42)}Q${f1(cx)} ${f1(hy + r * (temper ? 0.92 : 1.05))} ${f1(cx + r * 0.34)} ${f1(hy + r * 0.42)}${temper === 4 ? "Z" : ""}`} {...pen} fill={temper === 4 ? "#7a2c20" : "none"} strokeWidth={1.3} /> : temper === 1 || (temper === 4 && S.mood !== "glad") ? <ellipse cx={f1(cx)} cy={f1(hy + r * 0.52)} rx={f1(r * 0.12)} ry={f1(r * 0.15)} fill="#7a4438" /> : <path d={`M${f1(cx - r * 0.24)} ${f1(hy + r * 0.52)}q${f1(r * 0.24)} ${f1(S.mood === "glad" ? r * 0.12 : -r * 0.1)} ${f1(r * 0.48)} 0`} {...pen} strokeWidth={1.3} />}</g>);
  }
  if (o.extra === "basket") out.push(shape("bk", `M${f1(cx - r * 1.35)} ${f1(hy - r * 1.75)}H${f1(cx + r * 1.35)}L${f1(cx + r * 0.95)} ${f1(hy - r * 0.9)}H${f1(cx - r * 0.95)}Z`, "#c4935c"));
  return <g>{out}</g>;
}
