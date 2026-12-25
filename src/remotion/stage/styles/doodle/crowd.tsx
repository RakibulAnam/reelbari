import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { PAPER } from "./pen";

/**
 * People in the crowd, as anybody doodles them: a round head with two dots and a mouth, a coat that is one shape, arms and legs of
 * pen line. Only the coat has a little marker, everything else stays paper, so a full stand is a light grey hum and the cast stays the
 * strongest drawing. A handful of paths each.
 */
const INK = "#5a6bb0"; type P = { x: number; y: number };
/** the marker on a coat: five out of the tin, so a stand is a page of coloured spots and not a wall of grey */
const coats = ["#cfe4f8", "#ffe9a0", "#f9cfc6", "#d9ebc6", PAPER];
const f1 = (n: number) => (Math.round(n * 10) / 10).toString(), pen = { fill: "none", stroke: INK, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const run = (p: P[]) => `M${f1(p[0].x)} ${f1(p[0].y)}Q${f1(p[1].x)} ${f1(p[1].y)} ${f1(p[2].x)} ${f1(p[2].y)}`;
export function Card({ body, outfit: o, pose, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  const s = skeleton(body, pose, frame), H = (BODY[body] ?? BODY.slim).h, r = s.r * 1.55, cx = s.head.x, hy = s.head.y - s.r * 0.25, ny = s.sy + 0.02 * H, sw = s.sw * 1.05, hw = s.hw * 1.25, long = o.top === "sari" || o.top === "robe" || o.bottom === "lungi" || o.bottom === "skirt", tunic = /^(?:panjabi|kameez|frock)$/.test(o.top), edge = EDGE_POSES.has(pose);
  const foot = Math.max(s.fL.y, s.fR.y), low = ghost ? -0.08 * H : long && !s.lap ? foot - 0.05 * H : tunic && !s.lap && !edge ? s.hip + 0.22 * H : s.hip + 0.03 * H, fl = ghost ? 1.6 : long ? 1.7 : tunic ? 1.35 : 1.08, white = body === "elder" || o.head === "bald";
  const arms = [[s.eL, s.aL, -1], [s.eR, s.aR, 1]] as [P, P, number][], legs = [[s.kL, s.fL, -1], [s.kR, s.fR, 1]] as [P, P, number][];
  const limbs = (ghost || (long && !s.lap) ? "" : legs.map(([k, f, d]) => `${run([{ x: d * hw * 0.55 + cx * 0.5, y: s.hip }, k, f])}l${d * 4} 0`).join("")) + arms.map(([e, a, d]) => run([{ x: cx + d * sw * 0.86, y: ny + 0.05 * H }, e, a])).join("");
  const coat = `M${f1(cx - sw)} ${f1(ny + 0.05 * H)}Q${f1(cx)} ${f1(ny - 3)} ${f1(cx + sw)} ${f1(ny + 0.05 * H)}L${f1(cx + hw * fl)} ${f1(low)}Q${f1(cx)} ${f1(low + 3)} ${f1(cx - hw * fl)} ${f1(low)}Z`;
  const face = `M${f1(cx - r)} ${f1(hy)}a${f1(r)} ${f1(r * 0.95)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r * 0.95)} 0 1 0 ${f1(-2 * r)} 0Z`, cover = o.head === "cover" && !ghost, glad = /cheer/.test(pose), scared = pose === "panic" || ghost;
  // the hair is one zigzag; from behind it goes all the way down
  let hair = ""; if (!cover && !ghost && !(white && o.head === "bald")) { const n = back ? 9 : 7; for (let i = 0; i <= n; i++) { const u = i / n, a = Math.PI * (1.02 + 0.96 * u); hair += `${i ? "L" : "M"}${f1(cx + Math.cos(a) * r)} ${f1(hy + (i % 2 ? Math.sin(a) * r * 1.02 : i > 0 && i < n && !back ? -r * 0.62 : back ? r * 0.35 : -r * 0.42))}`; } if (o.head === "bun" || o.head === "long" || o.head === "plait") hair += `M${f1(cx + r * 0.8)} ${f1(hy - r * 0.6)}q${f1(r * 0.9)} ${f1(r * (o.head === "bun" ? -0.6 : 0.5))} ${f1(r * 0.35)} ${f1(r * (o.head === "bun" ? 0.4 : 1.7))}`; }
  const e = r * 0.36, ey = hy + r * 0.12;
  return <g>
    <path d={limbs} {...pen} strokeWidth={5.4} /><path d={limbs} {...pen} stroke={PAPER} strokeWidth={2.2} />
    <path d={coat} fill={PAPER} /><path d={coat} fill={ghost ? "#dfe6fa" : coats[(o.top.length * 3 + o.bottom.length + pose.length + body.length) % coats.length]} stroke={INK} strokeWidth={1.7} strokeLinejoin="round" />
    {cover ? <path d={`M${f1(cx - r * 1.2)} ${f1(ny + 4)}C${f1(cx - r * 1.5)} ${f1(hy - r * 1.7)} ${f1(cx + r * 1.5)} ${f1(hy - r * 1.7)} ${f1(cx + r * 1.2)} ${f1(ny + 4)}Z`} fill={PAPER} stroke={INK} strokeWidth={1.7} /> : null}
    {cover && back ? null : <path d={face} fill={PAPER} stroke={INK} strokeWidth={1.7} />}{cover && back || ghost ? null : <path d={face} fill="#e9c9a6" fillOpacity={0.75} />}
    {hair ? <path d={hair} {...pen} strokeWidth={white ? 1 : 1.8} fill={white ? PAPER : "#93a0d0"} /> : null}
    {back ? null : <path d={`M${f1(cx - e)} ${f1(ey)}v0.6M${f1(cx + e)} ${f1(ey)}v0.6`} {...pen} strokeWidth={2.9} />}
    {back ? null : <path d={glad ? `M${f1(cx - r * 0.36)} ${f1(hy + r * 0.4)}Q${f1(cx)} ${f1(hy + r * 1.05)} ${f1(cx + r * 0.36)} ${f1(hy + r * 0.4)}Z` : scared ? `M${f1(cx)} ${f1(hy + r * 0.45)}v${f1(r * 0.24)}` : `M${f1(cx - r * 0.24)} ${f1(hy + r * 0.5)}q${f1(r * 0.24)} ${f1(r * 0.03)} ${f1(r * 0.48)} 0`} {...pen} strokeWidth={scared ? 3 : 1.6} {...(glad ? { fill: "#f2857a" } : {})} />}
    {o.extra === "basket" ? <path d={`M${f1(cx - r * 1.35)} ${f1(hy - r * 1.75)}H${f1(cx + r * 1.35)}L${f1(cx + r * 0.95)} ${f1(hy - r * 0.9)}H${f1(cx - r * 0.95)}Z`} fill="#e8c48a" stroke={INK} strokeWidth={1.7} /> : null}
  </g>;
}
