import React from "react";
import type { ActorDraw } from "../../rig";
import type { Recipe } from "../../../recipe";
import { at as onBone, bodyOf, project, recipeOf, solve, unitPx, viewOf, type P2, type P3 } from "../../../recipe";
import { lum, parse } from "../../restyle";
import { Held, WornOn, actingFor, figureAt, scan, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
import { blend, lampFor, paper, type Lamp } from "./lamp";

/**
 * The puppets: near-black leather, jointed, the head always in profile the way a shadow puppet is cut, a thin lit edge
 * round every piece, coloured translucent cloth, and holes punched in it. Nobody has a painted face: an eye is a hole
 * with a bead in it, a brow and a closed mouth are slits, and an open mouth is cut out of the front of the face. So who
 * somebody is comes from the recipe's outline, and what they feel from the slits, the head and the hands.
 */
const f1 = (v: number) => v.toFixed(1), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** how far the head is turned to the right of the picture: nearly a profile, with the near eye whole */
const PROFILE = 80;

/** what a puppet maker changes before cutting: hands that would hide a face when they come near it, and spectacles, which are a wire here (face) and not a black ring */
const cut = new WeakMap<Recipe, Recipe>(), wired = new Set<string>();
function forLeather(r: Recipe): Recipe {
  let q = cut.get(r); if (q) return q;
  const b = bodyOf(r), arm = b.limbs.find((l) => l.use === "arm" && l.seg.length === 2), most = Math.max(b.head.h, b.head.rx) * 0.4, k = arm && !b.head.onBody && arm.kind === "arm" && arm.end > most ? most / arm.end : 1, specs = !!r.face.eyes.glasses;
  q = k < 1 || specs ? { ...r, arms: { ...r.arms, hand: r.arms.hand * k }, face: { ...r.face, eyes: { ...r.face.eyes, glasses: "" } } } : r; if (specs) wired.add(bodyOf(q).key); cut.set(r, q); return q;
}

/** the actor with the head turned into profile; the rest of the body stands as the stage has it */
export function inProfile(n0: FigNow): FigNow {
  const n = { ...n0, recipe: forLeather(n0.recipe) }, body = bodyOf(n.recipe); if (body.head.onBody) return n;
  const px = unitPx(n.a, body), act = n.acting ?? actingFor(n, body, px), f = solve(body, act, n.sec), turn = PROFILE - viewOf(f).yaw - (n.a.mood === "sleepy" ? 6 : 0);
  if (turn < 3) return { ...n, acting: act };
  const w = Math.min(54, turn) * (Math.PI / 180), h = f.bones.head.p, look = clamp(-(act.look?.[1] ?? 0), -1, 1);
  return { ...n, acting: { ...act, lookAt: [h[0] + Math.sin(w) * 40, h[1] - look * 4, h[2] + Math.cos(w) * 40] } };
}

type Ink = { lamp: Lamp; w: number };
/** what a region is cut from */
function stuff(r: Region, k: Ink): { fill: string; cloth: boolean; hair: boolean; pale: boolean } {
  const p = r.part, L = k.lamp, y = lum(parse(p.color) ?? [0, 0, 0]), hair = p.mat === "hair" || p.what === "hair" || p.what === "beard", body = p.layer === 0 && p.what !== "garment";
  if (hair) return { fill: y > 0.42 ? blend(L.near, L.cream, 0.45 + y * 0.45) : blend(L.black, p.color, 0.05), cloth: false, hair: true, pale: y > 0.42 };
  if (p.mat === "skin" || p.what === "nose" || p.what === "ear" || p.what === "hand" || (body && p.mat !== "fur" && p.mat !== "feather" && p.mat !== "scale" && p.mat !== "metal" && p.mat !== "wood" && p.mat !== "cloth")) return { fill: skinOf(L, p.color), cloth: false, hair: false, pale: false };
  if (p.mat === "fur" || p.mat === "feather" || p.mat === "scale") return { fill: blend(paper(p.color, L, 0.09, 0.3, 0.12), L.black, 0.34), cloth: false, hair: false, pale: y > 0.75 };
  if (p.mat === "metal") return { fill: y > 0.4 ? blend(L.near, L.hole, 0.62) : paper(p.color, L, 0.12, 0.34, 0.15), cloth: false, hair: false, pale: true };
  const fill = paper(p.color, L, 0.17, 0.4, 0.08, true); return { fill, cloth: true, hair: false, pale: lum(parse(fill) ?? [0, 0, 0]) > 0.6 };
}
/** skin is thinner leather than hair: the lamp comes through it warm, so a face is read apart from the hair on it */
const skinOf = (L: Lamp, c: string) => blend(blend(L.black, "#7a3c1c", 0.2), c, 0.2);
/** on the chest, clear of arms that fold or rest on the belly */
const spill = (g: FigGroup, tall: number) => { const s = g.stain!, r = Math.max(s.r, tall * 0.045), top = Math.min(...g.line.flatMap((l) => l.map((p) => p[1]))); return blot(s.x, Math.min(s.y - r * 0.5, top + (s.y - top) * 0.5), r); };
/** tea on a white shirt: a dark wet patch, its edge a shade darker, and a run or two going down */
const blot = (x: number, y: number, r: number) => `M${f1(x - r)} ${f1(y - r * 0.2)}C${f1(x - r * 1.1)} ${f1(y - r)} ${f1(x - r * 0.2)} ${f1(y - r * 1.15)} ${f1(x + r * 0.2)} ${f1(y - r * 0.9)}C${f1(x + r * 0.9)} ${f1(y - r * 1.05)} ${f1(x + r * 1.15)} ${f1(y - r * 0.3)} ${f1(x + r * 0.9)} ${f1(y + r * 0.2)}C${f1(x + r * 0.95)} ${f1(y + r * 0.6)} ${f1(x + r * 0.62)} ${f1(y + r * 0.6)} ${f1(x + r * 0.55)} ${f1(y + r * 0.8)}L${f1(x + r * 0.5)} ${f1(y + r * 1.75)}Q${f1(x + r * 0.38)} ${f1(y + r * 2)} ${f1(x + r * 0.28)} ${f1(y + r * 1.7)}L${f1(x + r * 0.2)} ${f1(y + r * 0.9)}Q${f1(x - r * 0.05)} ${f1(y + r * 0.7)} ${f1(x - r * 0.2)} ${f1(y + r * 0.95)}L${f1(x - r * 0.26)} ${f1(y + r * 1.3)}Q${f1(x - r * 0.38)} ${f1(y + r * 1.45)} ${f1(x - r * 0.46)} ${f1(y + r * 1.2)}L${f1(x - r * 0.55)} ${f1(y + r * 0.6)}Q${f1(x - r * 0.95)} ${f1(y + r * 0.5)} ${f1(x - r)} ${f1(y - r * 0.2)}Z`;

/** a flower punched out: petals round a hole, turned with the cloth */
export function flower(x: number, y: number, r: number, turn = 0, n = 6): string {
  let d = ""; for (let i = 0; i < n; i++) { const a = turn + (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = r * 0.2; d += `M${f1(x + c * r * 0.36)} ${f1(y + s * r * 0.36)}Q${f1(x + c * r * 0.72 - s * q * 1.5)} ${f1(y + s * r * 0.72 + c * q * 1.5)} ${f1(x + c * r)} ${f1(y + s * r)}Q${f1(x + c * r * 0.72 + s * q * 1.5)} ${f1(y + s * r * 0.72 - c * q * 1.5)} ${f1(x + c * r * 0.36)} ${f1(y + s * r * 0.36)}Z`; }
  return d + dot(x, y, r * 0.2);
}
export const dot = (x: number, y: number, r: number) => (r < 0.35 ? "" : `M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-2 * r)} 0Z`);

/** a plain cloth is still cut, each garment in its own way: only a border, sprigs, seeds, long slits */
const PLAIN = ["border", "flowers", "border", "slits", "seeds"] as const;
const mark = (r: Region): number => { let h = 7; for (const ch of `${r.part.of?.list}${r.part.of?.i}${r.part.color}`) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h >> 3; };
/** the holes punched in a piece of cloth. They sit on the cloth's own grain, so they move with it, and shrink to nothing at an edge instead of popping */
function holes(r: Region, tall: number): string {
  if (r.size < tall * 0.09) return "";
  const { x, y, rot } = r.grain, a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), P = (u: number, v: number): P2 => [x + u * c - v * s, y + u * s + v * c], unit = clamp(tall / 620, 0.45, 1.15);
  let lo = Infinity, hi = -Infinity; for (const l of r.line) for (const [px, py] of l) { const v = -(px - x) * s + (py - y) * c; if (v < lo) lo = v; if (v > hi) hi = v; }
  const span = hi - lo, plain = !r.part.pattern || r.part.pattern === "none", kind = plain ? PLAIN[mark(r) % PLAIN.length] : r.part.pattern, edge = 7 * unit; let d = "";
  /** the runs of a row, as from..to along the grain */
  const row = (v: number): [number, number][] => { const o = P(0, v); return scan(r.line, rot, 1e5, o[0], o[1]).map(([p, q]) => [(p[0] - x) * c + (p[1] - y) * s, (q[0] - x) * c + (q[1] - y) * s]); };
  const along = (v: number, step: number, off: number, room: number, put: (u: number, v: number, k: number) => string, k0 = 1) => { for (const [a0, b0] of row(v)) for (let i = Math.ceil((a0 - off) / step); i * step + off < b0; i++) { const u = i * step + off, k = clamp((Math.min(u - a0, b0 - u) - room * 0.8) / (room * 0.7)) * k0; if (k > 0.12) d += put(u, v, k); } };
  const at = (u: number, v: number, f: (x: number, y: number) => string) => { const p = P(u, v); return f(p[0], p[1]); };
  if (span < 34 * unit) { along(hi - span * 0.45, 15 * unit, 0, 6 * unit, (u, v, k) => at(u, v, (X, Y) => dot(X, Y, 2.6 * unit * k))); return d; }
  // the border: a row of beads, and above it a row of slits
  along(hi - edge - 5 * unit, 15 * unit, 0, 6 * unit, (u, v, k) => at(u, v, (X, Y) => dot(X, Y, 3.1 * unit * k)));
  if (span > 90 * unit) along(hi - edge - 21 * unit, 22 * unit, 7 * unit, 9 * unit, (u, v, k) => { const p = P(u - 7 * unit * k, v), q = P(u, v - 4.2 * unit * k), e = P(u + 7 * unit * k, v), g = P(u, v + 4.2 * unit * k); return `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}L${f1(e[0])} ${f1(e[1])}L${f1(g[0])} ${f1(g[1])}Z`; });
  const top = lo + 20 * unit, low = hi - 46 * unit; if (low - top < 14 * unit || kind === "border") return d;
  if (kind === "stripes" || kind === "checks") { const step = kind === "checks" ? 30 * unit : 24 * unit; for (let v = Math.ceil(top / step) * step; v < low; v += step) along(v, 27 * unit, 0, 12 * unit, (u, q, k) => { const p = P(u - 9.5 * unit * k, q), e = P(u + 9.5 * unit * k, q), h = 1.5 * unit; return `M${f1(p[0])} ${f1(p[1] - h)}L${f1(e[0])} ${f1(e[1] - h)}L${f1(e[0])} ${f1(e[1] + h)}L${f1(p[0])} ${f1(p[1] + h)}Z` + (kind === "checks" ? at(u + 13.5 * unit, q + step / 2, (X, Y) => dot(X, Y, 2 * unit * k)) : ""); }, clamp((low - v) / (10 * unit))); return d; }
  if (kind === "slits") { const g = 40 * unit; for (let v = Math.ceil(top / g) * g; v < low; v += g) along(v, 26 * unit, Math.round(v / g) % 2 ? 13 * unit : 0, 7 * unit, (u, q, k) => { const p = P(u, q - 10 * unit * k), m1 = P(u + 2.6 * unit * k, q), e = P(u, q + 10 * unit * k), m2 = P(u - 2.6 * unit * k, q); return `M${f1(p[0])} ${f1(p[1])}Q${f1(m1[0])} ${f1(m1[1])} ${f1(e[0])} ${f1(e[1])}Q${f1(m2[0])} ${f1(m2[1])} ${f1(p[0])} ${f1(p[1])}Z`; }, clamp((low - v) / (12 * unit)) * clamp((v - lo - 12 * unit) / (12 * unit))); return d; }
  const seeds = kind === "dots" || kind === "seeds", step = (kind === "dots" ? 27 : seeds ? 38 : 54) * unit;
  for (let v = Math.ceil(top / step) * step; v < low; v += step) { const odd = Math.round(v / step) % 2 ? step / 2 : 0, k0 = clamp((low - v) / (12 * unit)) * clamp((v - lo - 12 * unit) / (12 * unit)); along(v, step, odd, (seeds ? 7 : 17) * unit, (u, q, k) => at(u, q, (X, Y) => (seeds ? dot(X, Y, (kind === "dots" ? 4 : 2.4) * unit * k) : flower(X, Y, 14.5 * unit * k, a))), k0); }
  return d;
}
/** strands cut in dark hair, short scratches in fur */
function strands(r: Region, tall: number): string {
  const { x, y, rot } = r.grain, gap = r.part.mat === "hair" ? Math.max(8, tall * 0.021) : Math.max(15, tall * 0.036); let d = "", i = 0;
  if (r.size < tall * 0.07) return "";
  for (const [a, b] of scan(r.line, rot - 64, gap, x, y)) { i++; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < gap * 2) continue; const t0 = 0.2 + 0.12 * Math.sin(i * 2.3), t1 = r.part.mat === "hair" ? 0.78 + 0.1 * Math.sin(i * 1.7) : t0 + Math.min(0.3, (gap * 1.1) / l), q = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], m = q((t0 + t1) / 2), p = q(t0), e = q(t1), bow = l * 0.05; d += `M${f1(p[0])} ${f1(p[1])}Q${f1(m[0] + bow)} ${f1(m[1] - bow)} ${f1(e[0])} ${f1(e[1])}`; }
  return d;
}

/** lips, chin and brow ridge: what makes the front of a ball a profile. Only for people with a human face */
function profileOf(fig: Fig): string {
  const b = fig.body, r = b.recipe, H = fig.frame.bones.head, h = b.head.h; if (b.head.onBody || b.form !== "upright" || ["snout", "beak", "trunk"].includes(r.face.nose.kind) || r.face.mouth.kind === "grille" || r.face.eyes.kind === "visor") return "";
  const m = b.face.mouth.at, jaw = clamp(b.head.rx / h, 0.6, 1.3), P = (y: number, out: number): P2 => fig.at(onBone(H, [0, y, b.front(0, y) + out * h] as P3)), k = h * fig.px, bump = (y: number, out: number, rr: number) => { const p = P(y, out); return dot(p[0], p[1], rr * k); };
  return bump(m[1] + 0.075 * h, 0.0, 0.1) + bump(m[1] - 0.07 * h, -0.012, 0.1) + bump(-0.8 * h, -0.06, 0.19 * jaw) + bump((b.face.eyes[0]?.at[1] ?? 0.1 * h) + 0.3 * h, -0.075, 0.13);
}

/** how this one's eyes and brows are cut, by who they are: narrow or round, level or slanting, a thin brow or a heavy one */
const cuts = new Map<string, { tall: number; long: number; slant: number; brow: number; arch: number }>();
function cutOf(key: string) {
  let q = cuts.get(key); if (!q) { let h = 7; for (let i = 0; i < key.length; i++) h = (h * 33 + key.charCodeAt(i)) >>> 0; const r = (n: number) => ((h >>> n) % 97) / 96; cuts.set(key, q = { tall: 0.8 + r(3) * 0.42, long: 0.86 + r(9) * 0.3, slant: -9 + r(13) * 18, brow: 0.75 + r(17) * 0.75, arch: 0.15 + r(6) * 0.75 }); }
  return q;
}
/** eye, brow and mouth: holes and slits, in the head's own turn */
function face(fig: Fig, g: FigGroup, k: Ink): React.ReactNode {
  const b = fig.body, S = fig.frame.face, L = k.lamp, H = fig.frame.bones.head, o = fig.at(H.p), dir = (v: P3): P2 => { const p = fig.at(onBone(H, v)); return [p[0] - o[0], p[1] - o[1]]; }, fwd = dir([0, 0, 1]), side = Math.abs(fwd[0]) / (Math.hypot(...fwd) + Math.abs(project(H.z, fig.view).z) * fig.px * 0.6 || 1) > 0.72, rot = fig.head.rot, hr = b.head.h * fig.px, own = cutOf(b.key), out: React.ReactNode[] = [];
  const eyes = new Map<string, typeof g.marks>(); for (const m of g.marks) { const id = /^eye-?\d*/.exec(m.id)?.[0]; if (id) (eyes.get(id) ?? eyes.set(id, []).get(id)!).push(m); }
  const visor = g.marks.find((m) => m.what === "visor"); if (visor) out.push(<path key="v" d={visor.d} fill={L.hole} stroke={L.black} strokeWidth={k.w} />);
  for (const [id, ms] of eyes) {
    if (ms[0].what === "visor") continue;
    const R0 = b.face.eyes.find((e) => `eye${e.side}` === id)?.r ?? 0.1, R = clamp(R0 * fig.px, hr * 0.13, hr * 0.25) * (0.7 + 0.3 * S.wide), c = ms[0].c, shut = S.lid > 0.85, open = clamp(1 - S.lid * 0.95, 0.16, 1), rx = R * (side ? 1.42 : 1.2) * own.long, up = R * 0.92 * own.tall * open * S.wide, dn = R * 0.62;
    const lx = clamp((S.look[0] || 0) * 0.35 + (side ? 0.28 : 0), -0.6, 0.6) * rx, pr = R * (S.wide > 1.2 ? 0.34 : 0.45), py = clamp(-S.look[1] * R * 0.3 + (1 - open) * R * 0.25, -up + pr * 0.6, dn - pr * 0.6);
    const front = rx * 0.95, back = rx * (side ? 1.35 : 1.05), browY = -up - R * (0.62 + S.raise * 0.5), cross = S.brow * R * 0.62;
    out.push(<g key={id} transform={`translate(${f1(c[0] - (side ? R * 0.55 : 0))} ${f1(c[1])}) rotate(${f1(rot + own.slant)})`}>
      {shut ? <path d={`M${f1(front)} 0Q0 ${f1(R * 0.75)} ${f1(-back)} ${f1(-R * 0.1)}`} fill="none" stroke={L.hole} strokeWidth={Math.max(2.4, R * 0.24)} strokeLinecap="round" />
        : <><path d={`M${f1(front)} ${f1(R * 0.12)}Q${f1(front * 0.2)} ${f1(-up * 1.95)} ${f1(-back)} ${f1(-R * 0.05)}Q${f1(-back * 0.1)} ${f1(dn * 1.8)} ${f1(front)} ${f1(R * 0.12)}Z`} fill={L.hole} /><circle cx={f1(lx)} cy={f1(py)} r={f1(pr)} fill={L.black} /></>}
      {b.recipe.face.brows?.kind === "none" && !S.brow && !S.raise ? null : <path d={`M${f1(front * 1.05)} ${f1(browY + cross)}Q${f1(-rx * 0.1)} ${f1(browY - R * own.arch - cross * 0.2)} ${f1(-back * (side ? 0.62 : 1))} ${f1(browY + R * 0.2 - cross * 0.35)}`} fill="none" stroke={L.rim} strokeWidth={Math.max(2.2, R * (b.recipe.face.brows?.kind === "bushy" || b.recipe.face.brows?.kind === "thick" ? 0.36 : 0.24) * own.brow)} strokeLinecap="round" />}
      {wired.has(b.key) ? <g fill="none" stroke={L.rim} strokeWidth={Math.max(2.4, R * 0.2)} strokeLinecap="round"><ellipse cx={f1(side ? -rx * 0.1 : 0)} cy={f1(R * 0.1)} rx={f1(rx * 1.42)} ry={f1(R * 1.5)} fill={L.hole} fillOpacity={0.12} />{side ? <path d={`M${f1(-rx * 1.5)} ${f1(-R * 0.1)}L${f1(-hr * 0.98)} ${f1(-R * 0.35)}`} /> : null}</g> : null}
    </g>);
  }
  const m = g.marks.find((q) => q.what === "mouth");
  if (m) {
    const W = Math.max(b.face.mouth.w * fig.px * S.stretch, hr * 0.2), op = S.open > 0.06 ? S.open : 0, sm = S.smile, sw = Math.max(2.4, hr * 0.05), gum = blend(L.hole, "#9a3a1c", 0.6);
    if (m.id.startsWith("grille")) for (const q of g.marks.filter((v) => v.what === "mouth")) out.push(<path key={q.id} d={q.d} stroke={L.hole} strokeWidth={q.w} strokeLinecap="round" />);
    else if (m.id === "beak") out.push(<path key="m" d={m.d} fill={L.hole} />);
    else if (side) {
      // cut from the front of the face backwards: the corner goes up in a smile, down in a sulk
      const e = hr * 0.17, w1 = Math.min(W, hr * 0.42), ex = -w1 * (op ? 0.95 : 1.1), ey = -sm * w1 * 0.5, gap = op * Math.min(hr * 0.3, w1 * 0.75);
      out.push(<g key="m" transform={`translate(${f1(m.c[0])} ${f1(m.c[1])}) rotate(${f1(rot)})`}>{op ? <path d={`M${f1(e)} ${f1(-gap * 0.42)}Q${f1(-w1 * 0.3)} ${f1(-gap * 0.5 + ey * 0.1)} ${f1(ex)} ${f1(ey)}Q${f1(-w1 * 0.4)} ${f1(gap * 0.9 + Math.max(0, ey) * 0.4)} ${f1(e * 0.8)} ${f1(gap * 0.72)}Z`} fill={gum} /> : <path d={`M${f1(e * 0.45)} 0Q${f1(-w1 * 0.4)} ${f1(sm * w1 * 0.3)} ${f1(ex)} ${f1(ey)}`} fill="none" stroke={L.hole} strokeWidth={sw} strokeLinecap="round" />}</g>);
    } else out.push(m.closed ? <path key="m" d={m.d} fill={gum} transform={`translate(${f1(m.c[0])} ${f1(m.c[1])}) scale(.8 .72) translate(${f1(-m.c[0])} ${f1(-m.c[1])})`} /> : <path key="m" d={m.d} fill="none" stroke={L.hole} strokeWidth={Math.max(sw, m.w)} strokeLinecap="round" />);
  }
  return <g>{out}</g>;
}

/** the pins that hold a puppet together: at the shoulder and the elbow or the knee */
function pins(fig: Fig, g: FigGroup, w: number): string {
  const l = fig.frame.limbs.find((q) => q.limb.id === g.name); if (!l || l.points.length !== 3 || l.limb.kind === "tentacle") return "";
  return l.points.slice(0, 2).map((p, i) => { const q = fig.at(p); return i || g.kind === "arm" ? dot(q[0], q[1], w * 1.25) : ""; }).join("");
}

export const Puppet: React.FC<{ fig: Fig; lamp: Lamp }> = ({ fig, lamp }) => {
  const tall = fig.body.H * fig.px, w = clamp(1.5 + tall * 0.0024, 1.9, 3.4), k: Ink = { lamp, w }, bumps = profileOf(fig), all = fig.groups.map((g) => g.d).join("");
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {fig.shadow ? <g fill={lamp.black}><ellipse cx={f1(fig.shadow.x)} cy={2} rx={f1(fig.shadow.rx * 1.12)} ry={f1(fig.shadow.ry * 0.9)} opacity={0.22} /><ellipse cx={f1(fig.shadow.x)} cy={2} rx={f1(fig.shadow.rx * 0.86)} ry={f1(fig.shadow.ry * 0.55)} opacity={0.4} /></g> : null}
      {/* the soft edge a puppet has when it hangs a little off the cloth */}
      <path d={all} fill="none" stroke={lamp.black} strokeWidth={w * 8} opacity={0.1} /><path d={all} fill="none" stroke={lamp.black} strokeWidth={w * 4.4} opacity={0.14} />
      {fig.groups.map((g) => {
        const head = g.kind === "head", pin = pins(fig, g, w), cut = head ? bumps : "";
        return (
          <g key={g.name}>
            <Held of={g} />
            <path d={g.d + cut} fill={lamp.rim} stroke={lamp.rim} strokeWidth={w * 1.7} />
            <path d={g.d} fill={lamp.black} fillRule="evenodd" />
            {cut ? <path d={cut} fill={skinOf(lamp, fig.body.recipe.colors.skin)} /> : null}
            {g.regions.map((r) => {
              const s = stuff(r, k); if (r.behind) return <path key={r.key} d={r.d} fill={blend(s.fill, lamp.black, 0.55)} stroke={lamp.rim} strokeWidth={w * 0.4} strokeOpacity={0.6} />;
              if (r.mark) return <path key={r.key} d={r.d} fill={blend(s.fill, lum(parse(r.color) ?? [0, 0, 0]) > 0.6 ? lamp.pale : lamp.black, 0.5)} />;
              const line = g.regions.length > 1 && !(r.part.layer === 0 && (r.part.what === "limb" || r.part.what === "body" || r.part.what === "neck" || r.part.what === "head" || r.part.what === "nose")), cl = s.cloth && !r.part.of?.list.startsWith("carried") ? holes(r, tall) : "", st = s.hair || r.part.mat === "fur" ? strands(r, tall) : "";
              return <g key={r.key}>{/* (the corner at the temple is cut round) */ r.part.what === "hair" ? <path d={r.d} fill="none" stroke={s.fill} strokeWidth={w * 4} /> : null}<path d={r.d} fill={s.fill} fillRule="evenodd" {...(line ? { stroke: lamp.rim, strokeWidth: w * 0.62, strokeOpacity: 0.75 } : {})} />{cl ? <path d={cl} fill={s.pale ? blend(lamp.lean, lamp.pale, 0.35) : lamp.hole} opacity={0.88} /> : null}{st ? <path d={st} fill="none" stroke={s.pale ? (s.hair ? lamp.black : lamp.pale) : lamp.rim} strokeWidth={w * (s.hair ? 0.6 : 0.45)} opacity={s.hair ? 0.55 : 0.4} /> : null}</g>;
            })}
            {g.stain ? <g><path d={spill(g, tall)} fill="#7a3a12" opacity={0.82} /><path d={spill(g, tall)} fill="none" stroke="#4a1d0a" strokeWidth={w * 0.9} opacity={0.75} /></g> : null}
            {pin ? <path d={pin} fill={lamp.rim} stroke={lamp.black} strokeWidth={w * 0.5} /> : null}
            {g.marks.length ? face(fig, g, k) : null}
            <WornOn of={g} />
          </g>
        );
      })}
    </g>
  );
};

export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => <Puppet fig={figureAt(inProfile(d.now ?? alone(d)))} lamp={lampFor(!!d.dark)} />;
/** drawn without a stage (a sheet, a picker): the character's recipe in the pose it was given */
const alone = (d: ActorDraw): FigNow => ({ recipe: recipeOf(d.char), sec: d.frame / 30, talk: d.talk, blink: d.blink, a: { who: d.char.id, x: 0, y: 0, scale: 1, face: 1, pose: d.pose, mood: d.mood, held: null, look: d.look, moveT: 1, walking: false, spot: "" } as unknown as FigNow["a"] });
