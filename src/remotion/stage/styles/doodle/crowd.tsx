import React from "react";
import { EDGE_POSES, skeleton, type Pose } from "../../../crowd/cards";
import { BODY, type BodyType, type Outfit } from "../../../crowd/pools";
import { PAPER } from "./pen";

/**
 * People in the crowd: the quick ones, drawn with a hard pencil after everybody who matters. An outline and paper inside, every third
 * coat with a breath of marker, so a full stand is a light hum and the cast stays the strongest drawing. No two next to each other
 * stand alike: one folds his arms, one has a hand on her hip, one looks over a shoulder; and who flees really runs. A few paths each.
 */
const INK = "#7f8cc4"; type P = { x: number; y: number };
/** the marker on a coat, thin: most stay paper */
const COATS = [PAPER, "#dfe9f3", PAPER, "#fbeebf", PAPER, "#f8dfd4", PAPER, "#e6efd6"], HAIR = ["#a9b3dc", "#c3b7b4", PAPER, "#8f9bd0"];
const f1 = (n: number) => (Math.round(n * 10) / 10).toString(), pen = { fill: "none", stroke: INK, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const run = (p: P[]) => `M${f1(p[0].x)} ${f1(p[0].y)}Q${f1(p[1].x)} ${f1(p[1].y)} ${f1(p[2].x)} ${f1(p[2].y)}`;
/** legs and arms of a runner, shares of the height, to the right: he flies, he lands, and the same with the other side */
const RUN: { near: number[]; far: number[]; arm: number[]; other: number[]; up: number }[] = [
  { near: [0.2, -0.36, 0.3, -0.1], far: [-0.1, -0.24, -0.34, -0.22], arm: [-0.2, -0.62, -0.26, -0.82], other: [0.2, -0.62, 0.3, -0.84], up: 0.06 }, { near: [0.1, -0.26, 0.04, 0], far: [0.02, -0.26, -0.2, -0.24], arm: [-0.16, -0.58, -0.08, -0.44], other: [0.18, -0.64, 0.2, -0.88], up: 0 },
  { near: [-0.1, -0.24, -0.34, -0.22], far: [0.2, -0.36, 0.3, -0.1], arm: [0.18, -0.64, 0.3, -0.86], other: [-0.2, -0.62, -0.28, -0.8], up: 0.06 }, { near: [0.02, -0.26, -0.2, -0.24], far: [0.1, -0.26, 0.04, 0], arm: [0.16, -0.62, 0.2, -0.86], other: [-0.18, -0.58, -0.08, -0.44], up: 0 },
];
export function Card({ body, outfit: o, pose, frame, back, ghost }: { body: BodyType; outfit: Outfit; pose: Pose; frame: number; back: boolean; ghost: boolean }): React.ReactElement {
  const s = skeleton(body, pose, frame), B = BODY[body] ?? BODY.slim, H = B.h, v = [...`${body}${o.top}${o.bottom}${o.head}${o.extra ?? ""}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7) >>> 3, flees = pose === "panic" && !ghost, edge = EDGE_POSES.has(pose), long = o.top === "sari" || o.top === "robe" || o.bottom === "lungi" || o.bottom === "skirt", tunic = /^(?:panjabi|kameez|frock)$/.test(o.top), white = body === "elder" || o.head === "bald";
  const lean = flees ? 0.07 * H : 0, up = flees ? RUN[frame % 4].up * H : 0, r = s.r * (body === "child" ? 1.36 : 1.28), cx = s.head.x + lean, hy = s.head.y - s.r * 0.08 - up, ny = s.sy + 0.02 * H - up, sw = s.sw * 0.98, hw = s.hw * 1.02, hip = s.hip - up;
  let legs: [P, P][] = [[s.kL, s.fL], [s.kR, s.fR]], arms: [P, P, number][] = [[s.eL, s.aL, -1], [s.eR, s.aR, 1]];
  if (flees) { const q = RUN[frame % 4], at = (l: number[], dx = 0): [P, P] => [{ x: l[0] * H + dx, y: l[1] * H - up }, { x: l[2] * H + dx, y: l[3] * H - up }]; legs = [at(q.near), at(q.far)]; arms = [[...at(q.arm, lean), 1], [...at(q.other, lean), -1]]; }
  else if (pose === "walk") { const q = Math.sin((frame / 4) * Math.PI * 2) * 0.09 * H; legs = [[{ x: s.kL.x + q * 0.6, y: s.kL.y }, { x: s.fL.x + q, y: s.fL.y }], [{ x: s.kR.x - q * 0.6, y: s.kR.y }, { x: s.fR.x - q, y: s.fR.y }]]; }
  else if (pose === "idle") { const el = (d: number): P => ({ x: cx + d * (sw + 0.09 * H), y: ny + 0.19 * H }); const w = v % 5; if (w === 1) arms[1] = [el(1), { x: cx + hw * 1.05, y: hip - 0.03 * H }, 1]; if (w === 2) arms = [[{ x: cx - sw * 1.2, y: ny + 0.2 * H }, { x: cx + sw * 0.5, y: ny + 0.17 * H }, -1], [{ x: cx + sw * 1.2, y: ny + 0.22 * H }, { x: cx - sw * 0.4, y: ny + 0.21 * H }, 1]]; if (w === 3) arms[0] = [{ x: cx - sw * 1.3, y: ny + 0.2 * H }, { x: cx - r * 0.3, y: hy + r * 1.05 }, -1]; }
  const foot = Math.max(...legs.map((l) => l[1].y)), low = ghost ? -0.08 * H : long && !s.lap ? (flees ? -0.2 * H : foot - 0.06 * H) : tunic && !s.lap && !edge ? hip + 0.17 * H : hip + 0.03 * H, fl = ghost ? 1.5 : long && !s.lap ? 1.5 : tunic ? 1.25 : 1.04, wy = ny + (hip - ny) * 0.62, ww = hw * 0.9, mid = cx * 0.5;
  const limbs = (ghost ? "" : legs.map(([k, f], i) => `${run([{ x: (i ? 1 : -1) * hw * 0.5 + mid, y: hip - 1 }, k, f])}l${f1((flees ? 1 : i ? 1 : -1) * 0.045 * H)} 0`).join("")) + arms.map(([e, a, d]) => run([{ x: cx + d * sw * 0.86, y: ny + 0.05 * H }, e, a])).join("");
  // shoulders, a waist, a hem: a person in clothes
  const coat = `M${f1(cx - sw * 0.5)} ${f1(ny)}Q${f1(cx - sw * 1.02)} ${f1(ny + 0.01 * H)} ${f1(cx - sw)} ${f1(ny + 0.09 * H)}L${f1((cx + mid) / 2 - ww)} ${f1(wy)}Q${f1(mid - hw)} ${f1(hip - 0.02 * H)} ${f1(mid - hw * fl - (flees ? 0.05 * H : 0))} ${f1(low)}Q${f1(mid)} ${f1(low + 2.4)} ${f1(mid + hw * fl)} ${f1(low - 1)}Q${f1(mid + hw)} ${f1(hip - 0.02 * H)} ${f1((cx + mid) / 2 + ww)} ${f1(wy)}L${f1(cx + sw)} ${f1(ny + 0.09 * H)}Q${f1(cx + sw * 1.02)} ${f1(ny + 0.01 * H)} ${f1(cx + sw * 0.5)} ${f1(ny)}Q${f1(cx)} ${f1(ny + 0.03 * H)} ${f1(cx - sw * 0.5)} ${f1(ny)}Z`;
  const face = `M${f1(cx - r)} ${f1(hy)}C${f1(cx - r)} ${f1(hy - r * 1.3)} ${f1(cx + r)} ${f1(hy - r * 1.3)} ${f1(cx + r)} ${f1(hy)}C${f1(cx + r * 0.95)} ${f1(hy + r * 1.36)} ${f1(cx - r * 0.95)} ${f1(hy + r * 1.36)} ${f1(cx - r)} ${f1(hy)}Z`, cover = o.head === "cover" && !ghost, glad = /cheer|clap/.test(pose), scared = pose === "panic" || ghost, side = [-0.16, 0, 0.2, 0.08, -0.06][v % 5] + (flees ? 0.3 : 0);
  let hair = ""; const X = (k: number) => f1(cx + k * r), Y = (k: number) => f1(hy + k * r);
  if (!cover && !ghost && !(white && o.head === "bald")) {
    hair = back ? `M${X(-1.02)} ${Y(0.2)}C${X(-1.1)} ${Y(-1.32)} ${X(1.1)} ${Y(-1.32)} ${X(1.02)} ${Y(0.2)}Q${X(0)} ${Y(0.8)} ${X(-1.02)} ${Y(0.2)}Z` : [`M${X(-1.02)} ${Y(0)}C${X(-1.1)} ${Y(-1.34)} ${X(1.1)} ${Y(-1.34)} ${X(1.02)} ${Y(0)}Q${X(0.5)} ${Y(-0.62)} ${X(-0.3)} ${Y(-0.5)}Q${X(-0.8)} ${Y(-0.4)} ${X(-1.02)} ${Y(0)}Z`, `M${X(-1.02)} ${Y(-0.1)}L${X(-0.9)} ${Y(-1.05)}L${X(-0.5)} ${Y(-0.98)}L${X(-0.1)} ${Y(-1.34)}L${X(0.3)} ${Y(-1.02)}L${X(0.86)} ${Y(-1.1)}L${X(1.02)} ${Y(-0.1)}L${X(0.5)} ${Y(-0.55)}L${X(0)} ${Y(-0.4)}L${X(-0.5)} ${Y(-0.58)}Z`, `M${X(-1.04)} ${Y(0.1)}C${X(-1.1)} ${Y(-1.34)} ${X(1.1)} ${Y(-1.34)} ${X(1.04)} ${Y(-0.1)}Q${X(0.1)} ${Y(-0.4)} ${X(-0.4)} ${Y(-0.86)}Q${X(-0.6)} ${Y(-0.2)} ${X(-1.04)} ${Y(0.1)}Z`][v % 3];
    if (o.head === "bun") hair += `M${X(0.5)} ${Y(-0.95)}C${X(0.5)} ${Y(-1.6)} ${X(1.4)} ${Y(-1.4)} ${X(0.92)} ${Y(-0.7)}`; if (o.head === "long" || o.head === "plait") hair += `M${X(-0.98)} ${Y(-0.3)}Q${X(-1.5)} ${Y(0.8)} ${X(-1.1)} ${Y(1.6)}L${X(-0.72)} ${Y(1.05)}`;
  }
  return <g>
    <path d={limbs} {...pen} strokeWidth={5} /><path d={limbs} {...pen} stroke={PAPER} strokeWidth={2.6} />
    <path d={coat} fill={ghost ? "#e6ebfa" : COATS[v % COATS.length]} stroke={INK} strokeWidth={1.3} strokeLinejoin="round" />
    {cover ? <path d={`M${X(-1.15)} ${f1(ny + 4)}C${X(-1.5)} ${Y(-1.6)} ${X(1.5)} ${Y(-1.6)} ${X(1.15)} ${f1(ny + 4)}Z`} fill={COATS[(v + 1) % 8]} stroke={INK} strokeWidth={1.3} /> : null}
    {cover && back ? null : <path d={face} fill={ghost ? PAPER : "#f6e3cb"} stroke={INK} strokeWidth={1.3} />}
    {hair ? <path d={hair} {...pen} strokeWidth={1.2} fill={white ? PAPER : HAIR[v % 4]} /> : null}
    {back ? null : <path d={`M${X(side - 0.33)} ${Y(0.08)}v0.6M${X(side + 0.33)} ${Y(0.08)}v0.6`} {...pen} strokeWidth={2.2} />}
    {back ? null : <path d={glad ? `M${X(side - 0.34)} ${Y(0.42)}Q${X(side)} ${Y(1)} ${X(side + 0.34)} ${Y(0.42)}Z` : scared ? `M${X(side)} ${Y(0.48)}v${f1(r * 0.2)}` : v % 3 ? `M${X(side - 0.2)} ${Y(0.55)}q${f1(r * 0.2)} ${f1(r * (v % 2 ? 0.14 : -0.1))} ${f1(r * 0.4)} 0` : `M${X(side - 0.12)} ${Y(0.56)}h${f1(r * 0.24)}`} {...pen} strokeWidth={scared ? 3 : 1.3} />}
    {o.extra === "basket" ? <path d={`M${X(-1.35)} ${Y(-1.75)}H${X(1.35)}L${X(0.95)} ${Y(-0.9)}H${X(-0.95)}Z`} fill="#f1ddb8" stroke={INK} strokeWidth={1.3} /> : null}
  </g>;
}
