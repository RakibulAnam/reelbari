import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { useQuality } from "../../quality";
import { INK } from "./ink";

/**
 * People in the crowd in three moves of the brush: flat colour, a slab of shadow down the far side, black hair and
 * black feet. Fewer lines than the cast has, so the cast stays in front. One drawing per body, clothes, pose and
 * frame; the colours are the crowd layer's own variables, so it dresses many.
 */
type P = { x: number; y: number };
const f1 = (n: number) => n.toFixed(1), LW = 2.5, SH = "rgba(38,14,74,.5)";
const run = (p: P[]) => `M${p.map((q) => `${f1(q.x)} ${f1(q.y)}`).join("L")}`;
const limb = (key: string, p: P[], w: number, fill: string) => <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={run(p)} stroke={INK} strokeWidth={w + LW * 2} /><path d={run(p)} stroke={fill} strokeWidth={w} /></g>;
/** the shade's edge breaks into the same dots the cast has: rows that thin out towards the light, `x` where the shade begins, `w` how far they run */
const dots = (x: number, w: number, y0: number, y1: number) => { let a = "", b = "", c = ""; for (let i = 0, y = y0 + 3; y < y1 - 2; i++, y += 3.6) { const o = i % 2 ? 2.1 : 0; if (x - o - 2 > x - w) a += `M${f1(x - o - 2)} ${f1(y)}h.01`; if (o + 6.2 < w) b += `M${f1(x - o - 6.2)} ${f1(y)}h.01`; if (o + 10.4 < w) c += `M${f1(x - o - 10.4)} ${f1(y)}h.01`; } return <g fill="none" stroke={SH} strokeLinecap="round"><path d={a} strokeWidth={3.5} /><path d={b} strokeWidth={2.5} /><path d={c} strokeWidth={1.6} /></g>; };
type Spots = [number, number, number, number];
const shapeOf = (lite: boolean) => (key: string, d: string, fill: string, shade?: string, spots?: Spots) => <g key={key}><path d={d} fill={fill} />{shade ? <path d={shade} fill={SH} /> : null}{spots && !lite ? dots(...spots) : null}<path d={d} fill="none" stroke={INK} strokeWidth={LW} strokeLinejoin="round" /></g>;

export function Card({ body, outfit: o, pose, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  // (in a small panel, or on a slow phone, a crowd is flat colour and black)
  const shape = shapeOf(useQuality().lite), s = skeleton(body, pose, frame), H = (BODY[body] ?? BODY.slim).h, w = (BODY[body] ?? BODY.slim).w, r = s.r * 1.36, cx = s.head.x, hy = s.head.y - s.r * 0.15, ny = s.sy + 0.02 * H, out: React.ReactNode[] = [];
  const sw = s.sw * 1.12, hw = s.hw * 1.25, edge = EDGE_POSES.has(pose), dress = o.top === "sari" || o.top === "robe", long = dress || o.bottom === "lungi" || o.bottom === "skirt", tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock";
  const skin = ghost ? "#c9f3ff" : "var(--skin)", top = ghost ? "#c9f3ff" : "var(--top)", bot = "var(--bot)", acc = "var(--acc)", grey = o.head === "bald" || body === "elder", hair = grey ? "#d5d8ea" : INK, lw = 0.062 * H * w, aw = 0.05 * H * Math.min(1.15, w), hem = Math.max(s.fL.y, s.fR.y) - 0.045 * H;
  if (o.head === "long" && !ghost) out.push(shape("lh", `M${f1(cx - r)} ${f1(hy)}H${f1(cx + r)}L${f1(cx + r * 1.15)} ${f1(ny + 0.1 * H)}H${f1(cx - r * 1.15)}Z`, hair));
  if (!ghost) {
    for (const [k, ft, d] of [[s.kL, s.fL, -1], [s.kR, s.fR, 1]] as [P, P, number][]) {
      const hip = { x: d * hw * 0.55 + cx * 0.5, y: s.hip }, bare = long || o.bottom === "shorts" || o.top === "frock";
      out.push(limb(`l${d}`, [hip, k, ft], lw, bare ? skin : bot)); if (o.bottom === "shorts" && !long) out.push(limb(`h${d}`, [hip, { x: (hip.x + k.x) / 2, y: (hip.y + k.y) / 2 + 0.03 * H }], lw * 1.3, bot));
      out.push(<ellipse key={`f${d}`} cx={f1(ft.x + d * 1.4)} cy={f1(ft.y - 1.6)} rx={5} ry={2.7} fill={INK} />);
    }
    if (long && !s.lap) { const q = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.055 * H; out.push(shape("sk", `M${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}H${f1(cx + hw)}L${f1(q)} ${f1(hem)}H${f1(-q)}Z`, dress ? top : bot, `M${f1(cx + hw * 0.35)} ${f1(s.hip)}H${f1(cx + hw)}L${f1(q)} ${f1(hem)}H${f1(q * 0.4)}Z`, [cx + hw * 0.36, hw * 1.0, s.hip, hem])); }
    if (long && s.lap) out.push(shape("lp", `M${f1(s.kL.x - 3)} ${f1(s.kL.y + 3)}Q0 ${f1(s.hip - 0.08 * H)} ${f1(s.kR.x + 3)} ${f1(s.kR.y + 3)}Q0 4 ${f1(s.kL.x - 3)} ${f1(s.kL.y + 3)}Z`, dress ? top : bot));
  }
  const low = ghost ? -0.08 * H : tunic && !s.lap && !edge ? s.hip + 0.23 * H : s.hip + 0.03 * H, fl = ghost ? 1.6 : tunic ? 1.35 : 1.08;
  out.push(shape("to", `M${f1(cx - sw)} ${f1(ny + 0.05 * H)}Q${f1(cx - sw * 0.9)} ${f1(ny - 1)} ${f1(cx)} ${f1(ny - 1.5)}Q${f1(cx + sw * 0.9)} ${f1(ny - 1)} ${f1(cx + sw)} ${f1(ny + 0.05 * H)}L${f1(cx + hw * fl)} ${f1(low)}H${f1(cx - hw * fl)}Z`, o.top === "sari" ? acc : top, `M${f1(cx + sw * 0.35)} ${f1(ny)}L${f1(cx + sw)} ${f1(ny + 0.05 * H)}L${f1(cx + hw * fl)} ${f1(low)}H${f1(cx + hw * 0.35)}Z`, [cx + sw * 0.34, sw * 1.05, ny + 0.02 * H, low]));
  if (!ghost && o.top === "sari") out.push(shape("pa", `M${f1(cx + sw)} ${f1(ny + 0.03 * H)}L${f1(cx + sw * 0.2)} ${f1(ny - 1)}L${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}L${f1(cx - hw * 0.8)} ${f1(s.hip + 0.05 * H)}Z`, top));
  if (o.extra === "bag") out.push(back ? shape("bg", `M${f1(cx - sw * 0.75)} ${f1(ny + 3)}H${f1(cx + sw * 0.75)}V${f1(ny + 0.23 * H)}H${f1(cx - sw * 0.75)}Z`, acc) : <path key="bg" d={`M${f1(cx - sw * 0.6)} ${f1(ny)}v${f1(0.2 * H)}M${f1(cx + sw * 0.6)} ${f1(ny)}v${f1(0.2 * H)}`} stroke={INK} strokeWidth={2.8} />);
  for (const [e, a, d] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]) { const sh = { x: cx + d * sw * 0.86, y: ny + 0.045 * H }; out.push(limb(`a${d}`, [sh, e, a], aw, skin)); if (!ghost && o.top !== "vest" && o.top !== "sari") out.push(limb(`s${d}`, tunic || dress ? [sh, e] : [sh, { x: (sh.x + e.x) / 2, y: (sh.y + e.y) / 2 + 1 }], aw * 1.15, top)); }
  if (o.extra === "stick" && !s.lap) out.push(<path key="st" d={`M${f1(s.aR.x)} ${f1(s.aR.y - 5)}L${f1(s.aR.x + 3)} ${edge ? f1(0.27 * H) : 0}`} stroke={INK} strokeWidth={3} />);
  if (o.extra === "gamchha" || o.extra === "orna") out.push(shape("gm", `M${f1(cx - sw * 0.7)} ${f1(ny + 1)}Q${f1(cx)} ${f1(ny + 7)} ${f1(cx + sw * 0.7)} ${f1(ny + 1)}L${f1(cx + sw * 0.85)} ${f1(ny + 0.17 * H)}H${f1(cx + sw * 0.45)}L${f1(cx + sw * 0.35)} ${f1(ny + 6)}Q${f1(cx)} ${f1(ny + 10)} ${f1(cx - sw * 0.7)} ${f1(ny + 1)}Z`, acc));
  // the head: a drop of colour, the far cheek in shadow, hair in one solid black
  const face = `M${f1(cx - r)} ${f1(hy)}C${f1(cx - r)} ${f1(hy - r * 1.25)} ${f1(cx + r)} ${f1(hy - r * 1.25)} ${f1(cx + r)} ${f1(hy)}C${f1(cx + r)} ${f1(hy + r * 1.2)} ${f1(cx - r)} ${f1(hy + r * 1.2)} ${f1(cx - r)} ${f1(hy)}Z`, cheek = `M${f1(cx + r * 0.45)} ${f1(hy - r * 0.8)}Q${f1(cx + r * 0.3)} ${f1(hy + r * 0.3)} ${f1(cx + r * 0.1)} ${f1(hy + r * 0.88)}Q${f1(cx + r * 1.05)} ${f1(hy + r * 0.8)} ${f1(cx + r)} ${f1(hy)}Q${f1(cx + r * 0.95)} ${f1(hy - r * 0.6)} ${f1(cx + r * 0.45)} ${f1(hy - r * 0.8)}Z`, cover = o.head === "cover" && !ghost;
  if (cover) out.push(shape("cv", `M${f1(cx - r * 1.28)} ${f1(ny + 3)}C${f1(cx - r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.28)} ${f1(ny + 3)}Z`, o.top === "sari" ? top : acc));
  const hid = back && o.head !== "bald"; if (!(hid && cover)) out.push(shape("hd", face, hid ? hair : skin, hid ? undefined : cheek));
  if (!back && !ghost && o.head !== "bald" && !cover) out.push(<path key="hr" d={`M${f1(cx - r * 1.06)} ${f1(hy + r * 0.1)}C${f1(cx - r * 1.2)} ${f1(hy - r * 1.5)} ${f1(cx + r * 1.2)} ${f1(hy - r * 1.5)} ${f1(cx + r * 1.06)} ${f1(hy + r * 0.1)}Q${f1(cx + r * 0.8)} ${f1(hy - r * 0.5)} ${f1(cx + r * 0.1)} ${f1(hy - r * 0.5)}T${f1(cx - r * 1.06)} ${f1(hy + r * 0.1)}Z`} fill={hair} stroke={INK} strokeWidth={1} />);
  if (o.head === "bun") out.push(<circle key="bn" cx={f1(cx)} cy={f1(hy - r * 1.15)} r={f1(r * 0.42)} fill={hair} stroke={INK} strokeWidth={LW} />);
  if (o.head === "plait") out.push(limb("pl", [{ x: cx + r * 0.9, y: hy + r * 0.2 }, { x: cx + r * 1.35, y: ny }, { x: cx + r * 1.1, y: ny + 0.12 * H }], 3.4, hair));
  if (!back) {
    const glad = /cheer/.test(pose), gasp = pose === "panic" || ghost, y = hy + r * 0.12, e = r * 0.38;
    out.push(<g key="fc"><path d={`M${f1(cx - e)} ${f1(y)}h.01M${f1(cx + e)} ${f1(y)}h.01`} stroke={INK} strokeWidth={3.4} strokeLinecap="round" /><path d={`M${f1(cx - e * 1.6)} ${f1(y - r * 0.32)}L${f1(cx - e * 0.5)} ${f1(y - r * 0.26)}M${f1(cx + e * 1.6)} ${f1(y - r * 0.32)}L${f1(cx + e * 0.5)} ${f1(y - r * 0.26)}`} stroke={INK} strokeWidth={1.7} />{glad ? <path d={`M${f1(cx - r * 0.36)} ${f1(hy + r * 0.4)}Q${f1(cx)} ${f1(hy + r * 1.1)} ${f1(cx + r * 0.36)} ${f1(hy + r * 0.4)}Z`} fill="#ffffff" stroke={INK} strokeWidth={1.4} /> : gasp ? <ellipse cx={f1(cx)} cy={f1(hy + r * 0.58)} rx={f1(r * 0.18)} ry={f1(r * 0.25)} fill={INK} /> : <path d={`M${f1(cx - r * 0.28)} ${f1(hy + r * 0.56)}Q${f1(cx)} ${f1(hy + r * 0.68)} ${f1(cx + r * 0.28)} ${f1(hy + r * 0.52)}`} fill="none" stroke={INK} strokeWidth={1.6} />}</g>);
  }
  if (o.extra === "basket") out.push(shape("bk", `M${f1(cx - r * 1.35)} ${f1(hy - r * 1.75)}H${f1(cx + r * 1.35)}L${f1(cx + r * 0.95)} ${f1(hy - r * 0.9)}H${f1(cx - r * 0.95)}Z`, "#ffb82e"));
  return <g>{out}</g>;
}
