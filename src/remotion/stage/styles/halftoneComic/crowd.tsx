import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { INK } from "./ink";

/**
 * The crowd is what an inker makes of it: one dark shape a head, cut out with a full brush, a little smaller than the
 * cast and a violet paler than the ink of the leads: they are the ground, not the figures. The light from the upper left catches a shoulder and one cheek; every third
 * one has a face, the others are only there. One drawing per body, clothes, pose and frame.
 */
type P = { x: number; y: number };
const f1 = (n: number) => n.toFixed(1), NIGHT = "#5a4f82", LIT = "#7c70a6", /* (their outline too: full black belongs to whoever the story is about) */ LINE = "#3a3060", SMALL = 0.9;
const run = (p: P[]) => `M${p.map((q) => `${f1(q.x)} ${f1(q.y)}`).join("L")}`;

export function Card({ body, outfit: o, pose, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  const s = skeleton(body, pose, frame), H = (BODY[body] ?? BODY.slim).h, w = (BODY[body] ?? BODY.slim).w, r = s.r * 1.04, cx = s.head.x, hy = s.head.y + s.r * 0.2, ny = s.sy + 0.02 * H, sw = s.sw * 1.22, hw = s.hw * 1.12, edge = EDGE_POSES.has(pose);
  const long = o.top === "sari" || o.top === "robe" || o.bottom === "lungi" || o.bottom === "skirt", tunic = o.top === "panjabi" || o.top === "kameez" || o.top === "frock", hem = Math.max(s.fL.y, s.fR.y) - 0.045 * H, dark = ghost ? "#c9f3ff" : NIGHT, lit = ghost ? "#ffffff" : LIT;
  // the trunk, the skirt and the head are one shape; arms and legs are strokes of the same brush
  const low = tunic && !s.lap && !edge ? s.hip + 0.23 * H : s.hip + 0.03 * H; let d = `M${f1(cx - sw)} ${f1(ny + 0.06 * H)}Q${f1(cx - sw * 0.8)} ${f1(ny)} ${f1(cx)} ${f1(ny - 2)}Q${f1(cx + sw * 0.8)} ${f1(ny)} ${f1(cx + sw)} ${f1(ny + 0.06 * H)}L${f1(cx + hw * 1.1)} ${f1(low)}H${f1(cx - hw * 1.1)}Z`;
  if (long && !ghost && !s.lap) { const q = Math.max(Math.abs(s.fL.x), Math.abs(s.fR.x), Math.abs(s.kL.x), Math.abs(s.kR.x)) + 0.05 * H; d += `M${f1(cx - hw)} ${f1(s.hip - 0.04 * H)}H${f1(cx + hw)}L${f1(q)} ${f1(hem)}H${f1(-q)}Z`; }
  // hair and what is worn on the head change the outline, which is all that tells one from another
  const top = o.head === "cover" ? 1.26 : o.head === "bald" ? 1 : 1.12; d += `M${f1(cx - r * 0.86 * top)} ${f1(hy)}C${f1(cx - r * 0.9 * top)} ${f1(hy - r * 1.42 * top)} ${f1(cx + r * 0.9 * top)} ${f1(hy - r * 1.42 * top)} ${f1(cx + r * 0.86 * top)} ${f1(hy)}C${f1(cx + r * 0.8)} ${f1(hy + r * 1.35)} ${f1(cx - r * 0.8)} ${f1(hy + r * 1.35)} ${f1(cx - r * 0.86 * top)} ${f1(hy)}Z`;
  if (o.head === "long" || o.head === "cover") d += `M${f1(cx - r * 0.95)} ${f1(hy)}L${f1(cx - r * 1.15)} ${f1(ny + 0.09 * H)}H${f1(cx + r * 1.15)}L${f1(cx + r * 0.95)} ${f1(hy)}Z`;
  if (o.head === "bun") d += `M${f1(cx + r * 0.3)} ${f1(hy - r * 1.1)}a${f1(r * 0.42)} ${f1(r * 0.42)} 0 1 0 .1 0Z`; if (o.extra === "basket") d += `M${f1(cx - r * 1.3)} ${f1(hy - r * 1.75)}H${f1(cx + r * 1.3)}L${f1(cx + r * 0.9)} ${f1(hy - r)}H${f1(cx - r * 0.9)}Z`;
  const arms = ([[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][]).map(([e, a, k]) => run([{ x: cx + k * sw * 0.8, y: ny + 0.055 * H }, e, a])).join(""), legs = ghost ? "" : ([[s.kL, s.fL, -1], [s.kR, s.fR, 1]] as [P, P, number][]).map(([k, ft, q]) => `${run([{ x: q * hw * 0.5 + cx * 0.5, y: s.hip }, k, ft])}l${q * 4} 0`).join("");
  const seen = !back && !ghost && (([...`${body}${o.top}${o.bottom}${o.head}`].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7) >>> 3) % 5 < 2), glad = /cheer/.test(pose), gasp = pose === "panic", e = r * 0.34, y = hy + r * 0.05;
  return (
    <g transform={`scale(${SMALL})`} strokeLinecap="round" strokeLinejoin="round">
      <path d={arms + legs} fill="none" stroke={LINE} strokeWidth={0.056 * H * Math.min(1.2, w) + 3} /><path d={d} fill={dark} stroke={LINE} strokeWidth={3} />
      <path d={arms} fill="none" stroke={dark} strokeWidth={0.046 * H * Math.min(1.2, w)} />
      {/* the lit edge: a shoulder, and the side of a head */}
      <path d={`M${f1(cx - sw * 0.94)} ${f1(ny + 0.07 * H)}Q${f1(cx - sw * 0.76)} ${f1(ny + 3)} ${f1(cx - r * 0.5)} ${f1(ny + 2)}M${f1(cx - sw * 0.86)} ${f1(ny + 0.09 * H)}L${f1(cx - hw * 0.95)} ${f1(s.hip - 0.02 * H)}`} fill="none" stroke={lit} strokeWidth={3.6} />
      {seen ? <>{[["var(--skin)", 1], [NIGHT, 0.42]].map(([c, a]) => <path key={c} d={`M${f1(cx - r * 0.3)} ${f1(hy + r * 0.8)}H${f1(cx + r * 0.34)}L${f1(cx + r * 0.4)} ${f1(ny + 0.03 * H)}H${f1(cx - r * 0.42)}ZM${f1(cx - r * 0.84)} ${f1(hy - r * 0.2)}Q${f1(cx - r * 0.3)} ${f1(hy - r * 0.42)} ${f1(cx + r * 0.1)} ${f1(hy - r * 0.7)}Q${f1(cx + r * 0.4)} ${f1(hy - r * 0.3)} ${f1(cx + r * 0.84)} ${f1(hy - r * 0.2)}C${f1(cx + r * 0.8)} ${f1(hy + r * 1.3)} ${f1(cx - r * 0.8)} ${f1(hy + r * 1.3)} ${f1(cx - r * 0.84)} ${f1(hy - r * 0.2)}Z`} fill={c as string} opacity={a} />)}<path d={`M${f1(cx - e * 1.3)} ${f1(y)}h.01M${f1(cx + e * 0.5)} ${f1(y)}h.01`} fill="none" stroke={LINE} strokeWidth={3} />
        <path d={glad ? `M${f1(cx - r * 0.5)} ${f1(hy + r * 0.42)}Q${f1(cx - r * 0.1)} ${f1(hy + r * 0.95)} ${f1(cx + r * 0.2)} ${f1(hy + r * 0.4)}Z` : gasp ? `M${f1(cx - r * 0.2)} ${f1(hy + r * 0.42)}a${f1(r * 0.13)} ${f1(r * 0.2)} 0 1 0 .1 0Z` : `M${f1(cx - r * 0.4)} ${f1(hy + r * 0.55)}H${f1(cx + r * 0.12)}`} fill={glad || gasp ? INK : "none"} stroke={LINE} strokeWidth={1.6} /></>
        : <path d={`M${f1(cx - r * 0.74)} ${f1(hy + r * 0.3)}Q${f1(cx - r * 0.92)} ${f1(hy - r * 0.7)} ${f1(cx - r * 0.2)} ${f1(hy - r * 0.96)}`} fill="none" stroke={lit} strokeWidth={3.2} />}
    </g>
  );
}
