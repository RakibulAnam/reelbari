import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { INK } from "./thread";
import { sewn } from "./sew";

/**
 * People in a crowd: the little rag-doll figures along the edge of a kantha. Few and large patches, two stitches for
 * eyes; the colours are the crowd layer's own variables, so one drawing dresses many. Sewn once per body, clothes, pose
 * and frame.
 */
type P = { x: number; y: number };
const DYES = ["#a8483c", "#3f5f8c", "#c08a34", "#4c7f58", "#8a4468", "#3d7f86", "#b86a3c"];
/** a steady number for a sort of person: body and clothes */
const kindOf = (body: BodyType, o: Outfit): number => { let h = 5; for (const c of `${body}${o.top}${o.bottom}${o.head}${o.extra}`) h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
const f1 = (n: number) => n.toFixed(1), at = (p: P) => `${f1(p.x)} ${f1(p.y)}`;
/** a limb as a patch: a band round its bones */
function band(pts: P[], w: number): string { const n = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; return { x: (-dy / l) * w * 0.5, y: (dx / l) * w * 0.5 }; }), up = pts.map((p, i) => ({ x: p.x + n[i].x, y: p.y + n[i].y })), dn = pts.map((p, i) => ({ x: p.x - n[i].x, y: p.y - n[i].y })).reverse(); return `M${up.map(at).join("L")}L${dn.map(at).join("L")}Z`; }

function draw(body: BodyType, o: Outfit, pose: Pose, frame: number, back: boolean, ghost: boolean): React.ReactNode {
  const s = skeleton(body, pose, frame), B = BODY[body] ?? BODY.slim, H = B.h, r = s.r * 1.42, cx = s.head.x, hy = s.head.y - s.r * 0.2, ny = s.sy + 0.02 * H, sw = s.sw * 1.12, hw = s.hw * 1.25, out: React.ReactNode[] = [];
  const dress = o.top === "sari" || o.top === "robe", long = dress || o.bottom === "lungi" || o.bottom === "skirt", tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock", edge = EDGE_POSES.has(pose);
  const top = ghost ? "#cdd6ea" : "var(--top)", bot = "var(--bot)", skin = ghost ? "#e4e9f4" : "var(--skin)", acc = "var(--acc)", hair = o.head === "bald" || body === "elder" ? "#ddd5c6" : "var(--hair)";
  /** they are the cloth's own people, sewn with what is left in the basket: a few dyes, deeper and quieter than those of whoever the story is about. The colour of each still shines through */
  const own = kindOf(body, o), pale = (f: string) => (!f.startsWith("var(") ? f : /hair/.test(f) ? f : /skin/.test(f) ? `color-mix(in srgb, ${f} 62%, #b5784c)` : `color-mix(in srgb, ${f} 34%, ${DYES[(own + (/top/.test(f) ? 0 : /bot/.test(f) ? 3 : 1)) % DYES.length]})`);
  const put = (k: string, d: string, fill: string, line = true) => out.push(<path key={k} d={d} fill={pale(fill)} stroke={line ? "#8a4a52" : "none"} strokeWidth={1.2} />);
  if (o.head === "long" && !ghost) put("lh", `M${f1(cx - r)} ${f1(hy)}H${f1(cx + r)}L${f1(cx + r * 1.05)} ${f1(ny + 0.11 * H)}H${f1(cx - r * 1.05)}Z`, hair);
  if (!ghost) {
    for (const [k, ft, d] of [[s.kL, s.fL, -1], [s.kR, s.fR, 1]] as [P, P, number][]) { put(`l${d}`, band([{ x: d * hw * 0.55 + cx * 0.5, y: s.hip }, k, ft], 0.078 * H * B.w), long || o.bottom === "shorts" || o.top === "frock" ? skin : bot); put(`f${d}`, `M${f1(ft.x - 4)} ${f1(ft.y)}q0 -4 4 -4.4q5 0 6 4.4Z`, INK, false); }
    if (long) { const span = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.06 * H, hem = s.lap ? 1 : Math.max(s.fL.y, s.fR.y) - 0.045 * H; put("sk", s.lap ? `M${f1(s.kL.x - 4)} ${f1(s.kL.y + 5)}Q0 ${f1(s.hip - 0.09 * H)} ${f1(s.kR.x + 4)} ${f1(s.kR.y + 5)}Q0 5 ${f1(s.kL.x - 4)} ${f1(s.kL.y + 5)}Z` : `M${f1(cx - hw)} ${f1(s.hip - 0.03 * H)}H${f1(cx + hw)}L${f1(span)} ${f1(hem)}H${f1(-span)}Z`, dress ? top : bot); if (!s.lap) out.push(<path key="sh" d={`M${f1(-span + 2)} ${f1(hem - 4)}H${f1(span - 2)}`} fill="none" stroke={acc} strokeWidth={2.4} />); }
  }
  const low = ghost ? -0.06 * H : tunic && !s.lap && !edge ? s.hip + 0.23 * H : s.hip + 0.03 * H, fl = ghost ? 1.7 : tunic ? 1.35 : 1.08;
  put("to", `M${f1(cx - sw)} ${f1(ny + 0.045 * H)}Q${f1(cx - sw * 0.9)} ${f1(ny - 1)} ${f1(cx)} ${f1(ny - 1.5)}Q${f1(cx + sw * 0.9)} ${f1(ny - 1)} ${f1(cx + sw)} ${f1(ny + 0.045 * H)}L${f1(cx + hw * fl)} ${f1(low)}H${f1(cx - hw * fl)}Z`, o.top === "sari" ? acc : top);
  if (o.top === "sari" && !ghost) put("pa", `M${f1(cx + sw)} ${f1(ny + 0.03 * H)}L${f1(cx + sw * 0.1)} ${f1(ny - 1)}L${f1(cx - hw)} ${f1(s.hip - 0.04 * H)}L${f1(cx - hw * 0.7)} ${f1(s.hip + 0.05 * H)}Z`, top);
  for (const [e, a, d] of [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]) { const sh = { x: cx + d * sw * 0.84, y: ny + 0.045 * H }; put(`a${d}`, band([sh, e, a], 0.062 * H * Math.min(1.15, B.w)), ghost ? top : skin); if (!ghost && o.top !== "vest" && o.top !== "sari") put(`s${d}`, band(tunic || dress ? [sh, e, { x: e.x + (a.x - e.x) * 0.6, y: e.y + (a.y - e.y) * 0.6 }] : [sh, { x: sh.x + (e.x - sh.x) * 0.65, y: sh.y + (e.y - sh.y) * 0.65 }], 0.074 * H * Math.min(1.15, B.w)), top); }
  if (o.extra === "gamchha" || o.extra === "orna") put("gm", `M${f1(cx - sw * 0.75)} ${f1(ny + 1)}Q${f1(cx)} ${f1(ny + 8)} ${f1(cx + sw * 0.75)} ${f1(ny + 1)}V${f1(ny + 0.17 * H)}H${f1(cx + sw * 0.35)}V${f1(ny + 9)}H${f1(cx - sw * 0.75)}Z`, acc);
  if (o.extra === "bag" && back) put("bg", `M${f1(cx - sw * 0.75)} ${f1(ny + 3)}H${f1(cx + sw * 0.75)}V${f1(ny + 0.23 * H)}H${f1(cx - sw * 0.75)}Z`, acc);
  if (o.extra === "stick" && !s.lap) out.push(<path key="st" d={`M${f1(s.aR.x)} ${f1(s.aR.y - 5)}L${f1(s.aR.x + 3)} ${edge ? f1(0.27 * H) : 0}`} fill="none" stroke="#8d6142" strokeWidth={2.6} />);
  const face = `M${f1(cx - r)} ${f1(hy)}C${f1(cx - r)} ${f1(hy - r * 1.25)} ${f1(cx + r)} ${f1(hy - r * 1.25)} ${f1(cx + r)} ${f1(hy)}C${f1(cx + r)} ${f1(hy + r * 1.2)} ${f1(cx - r)} ${f1(hy + r * 1.2)} ${f1(cx - r)} ${f1(hy)}Z`;
  if (o.head === "cover" && !ghost) put("cv", `M${f1(cx - r * 1.25)} ${f1(ny + 3)}C${f1(cx - r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.5)} ${f1(hy - r * 1.75)} ${f1(cx + r * 1.25)} ${f1(ny + 3)}Z`, o.top === "sari" ? top : acc);
  if (!(back && o.head === "cover")) put("hd", face, back && o.head !== "bald" ? hair : skin);
  if (!back && !ghost && o.head !== "bald") put("hr", `M${f1(cx - r * 1.03)} ${f1(hy + (o.head === "cover" ? -r * 0.2 : r * 0.08))}C${f1(cx - r * 1.12)} ${f1(hy - r * 1.42)} ${f1(cx + r * 1.12)} ${f1(hy - r * 1.42)} ${f1(cx + r * 1.03)} ${f1(hy + (o.head === "cover" ? -r * 0.2 : r * 0.08))}Q${f1(cx + r * 0.5)} ${f1(hy - r * 0.62)} ${f1(cx)} ${f1(hy - r * 0.5)}Q${f1(cx - r * 0.6)} ${f1(hy - r * 0.55)} ${f1(cx - r * 1.03)} ${f1(hy + (o.head === "cover" ? -r * 0.2 : r * 0.08))}Z`, hair);
  if (o.head === "bun") put("bn", `M${f1(cx - r * 0.5)} ${f1(hy - r * 1.1)}a${f1(r * 0.5)} ${f1(r * 0.5)} 0 1 1 ${f1(r)} 0Z`, hair);
  if (o.extra === "basket") put("bk", `M${f1(cx - r * 1.3)} ${f1(hy - r * 1.75)}H${f1(cx + r * 1.3)}L${f1(cx + r * 0.9)} ${f1(hy - r * 0.9)}H${f1(cx - r * 0.9)}Z`, "#d9a75c");
  return out;
}
export const Card: React.FC<{ body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }> = ({ body, outfit, pose, frame, back, ghost }) => {
  const s = skeleton(body, pose, frame), r = s.r * 1.42, x = s.head.x, y = s.head.y - s.r * 0.2 + r * 0.12, e = r * 0.38, glad = /cheer/.test(pose), way = kindOf(body, outfit) % 4, scared = pose === "panic" || ghost;
  return <g>{sewn(draw(body, outfit, pose, frame, back, ghost), { depth: "near", k: 3 })}{back ? null : <g data-sewn="1" fill="none" stroke={INK} strokeLinecap="round" strokeWidth={2.4}><path d={`M${f1(x - e)} ${f1(y - 0.8)}v1.6M${f1(x + e)} ${f1(y - 0.8)}v1.6`} />{scared ? <path d={`M${f1(x)} ${f1(y + r * 0.4)}v2.4`} strokeWidth={3} /> : <path d={glad ? `M${f1(x - r * 0.34)} ${f1(y + r * 0.3)}q${f1(r * 0.34)} ${f1(r * 0.5)} ${f1(r * 0.68)} 0` : `M${f1(x - r * 0.24)} ${f1(y + r * 0.42)}${way === 0 ? `h${f1(r * 0.4)}` : way === 1 ? `q${f1(r * 0.24)} ${f1(-r * 0.14)} ${f1(r * 0.48)} 0` : way === 2 ? `m${f1(r * 0.2)} 0h.1` : `q${f1(r * 0.24)} ${f1(r * 0.18)} ${f1(r * 0.48)} 0`}`} stroke="#7a1f2c" strokeWidth={!glad && way === 2 ? 3.4 : 1.8} />}</g>}</g>;
};
