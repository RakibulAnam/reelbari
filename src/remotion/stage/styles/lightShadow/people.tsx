import React from "react";
import type { Act, ActorDraw } from "../../rig";
import type { Recipe } from "../../../recipe";
import { ACTS, acting, at as onBone, bodyOf, project, solve, unitPx, viewOf, type P2, type P3 } from "../../../recipe";
import { alone, Held, WornOn, actingFor, figureAt, scan, type Fig, type FigGroup, type FigNow, type Region } from "../figure";
import { blend, lampFor, tone, type Lamp } from "./lamp";
import { shine, type Shine } from "./light";
import { fromHsl, hsl, lum, parse } from "../../restyle";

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

const CLOTHED = /hijab|veil|scarf|hood|orna|ghomta|shawl|turban|pagri|হিজাব|ওড়না|ঘোমটা/i, recipes = new WeakMap<object, string>();
const what = (r: Region): string => recipes.get(r.part) ?? "";
/** which of the parts of this body are a cloth round the head (looked up once a body) */
const named = new WeakSet<object>();
function nameCloth(fig: Fig): void { const b = fig.body; if (named.has(b)) return; named.add(b); for (const g of fig.groups) for (const r of g.regions) if (r.part.of?.list === "garments") { const q = b.recipe.garments[r.part.of.i]; if (q?.slot === "head") recipes.set(r.part, q.what); } }
/** the light on a face: k 0..1; `fill` is its gradient (from the front of the face to the ear), `big`: eyes and mouth are cut larger the smaller the head is in the picture */
type Lit = { k: number; fill: string; big: number };
type Ink = { lamp: Lamp; w: number; lit?: Lit };
/** what a region is cut from: nobody has a colour of skin or of cloth before the lamp, everybody is the same black. Cloth keeps a breath of its own colour, white hair and white cloth let a little light through */
function stuff(r: Region, L: Lamp): string {
  const p = r.part, y = lum(parse(p.color) ?? [0, 0, 0]), hair = p.mat === "hair" || p.what === "hair" || p.what === "beard";
  if (hair) return y > 0.42 ? blend(tone(L, 72), "#d9d6d0", 0.6) : L.black; // (white hair is the one pale thing: the light goes through it)
  if (r.key && p.of && CLOTHED.test(what(r))) return blend(tone(L, 21), p.color, 0.1); // (a cloth round the head: or she would be bald)
  // the face and the hands are a shade off the black of the hair, the same shade for everybody
  if (p.mat === "skin" || p.what === "nose" || p.what === "ear" || p.what === "hand") return blend(L.black, L.lean, 0.2);
  if (p.mat === "metal") return y > 0.4 ? blend(L.near, L.hole, 0.5) : L.black;
  if (p.mat === "fur" || p.mat === "feather" || p.mat === "scale") return blend(L.black, y > 0.7 ? L.cream : p.color, y > 0.7 ? 0.3 : 0.12);
  if (p.of?.list === "carried") return blend(tone(L, 25), p.color, 0.22); // (a sack on a back is seen to be a sack, not a hole in the picture)
  if (p.what === "garment" || p.of) return blend(L.black, y > 0.76 ? L.cream : p.color, y > 0.76 ? 0.17 : 0.13);
  return L.black;
}
/** the one thing on somebody that has a colour: a scarf, a cap, a bag; without one, the hem of what they wear, in beads of light. Never more */
type Spark = { key: string; hem: boolean; color: string };
const sparks = new WeakMap<Recipe, string>();
const vivid = (c: string): number => { const q = parse(c); if (!q) return 0; const [, s, l] = hsl(q); return s * (1 - Math.abs(2 * l - 1) * 0.6); };
/** a colour of the story as light shines through it: its hue stays */
export const glowing = (c: string, L: Lamp): string => { const q = parse(c); if (!q) return L.hole; const [h, s] = hsl(q); return s < 0.2 ? L.hole : fromHsl(h, clamp(s, 0.6, 0.9), h > 200 && h < 290 ? 0.66 : 0.56); };
function sparkOf(fig: Fig, L: Lamp): Spark | null {
  const all = fig.groups.flatMap((g) => g.regions).filter((r) => r.part.of && !r.behind && !r.mark), tall = fig.body.H * fig.px, small = all.filter((r) => r.part.of!.list === "extras" && r.size < tall * 0.24 && r.size > tall * 0.02 && vivid(r.color) > 0.25).sort((p, q) => vivid(q.color) - vivid(p.color))[0];
  const rec = fig.body.recipe; let own = sparks.get(rec); if (!own) { const l = [...(rec.garments ?? []).map((g) => (g as { color?: string }).color ?? ""), ...all.map((r) => r.color)].filter(Boolean).sort((p, q) => vivid(q) - vivid(p)); sparks.set(rec, own = l[0] ?? L.hole); }
  if (small) return { key: small.key, hem: false, color: glowing(small.color, L) };
  const top = all.filter((r) => r.part.of!.list === "garments" && r.size > tall * 0.12).sort((p, q) => (q.part.what === "garment" ? 1 : 0) - (p.part.what === "garment" ? 1 : 0) || q.size - p.size)[0]; return top ? { key: top.key, hem: true, color: glowing(own, L) } : null;
}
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

const isHair = (r: Region) => r.part.mat === "hair" || r.part.what === "hair" || r.part.what === "beard", isPale = (r: Region) => isHair(r) && lum(parse(r.part.color) ?? [0, 0, 0]) > 0.42;
/** a row of beads along the hem, on the cloth's own grain, so it moves with it; a bead shrinks to nothing at an edge instead of popping */
function hem(r: Region, tall: number): string {
  const { x, y, rot } = r.grain, a = (rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), unit = clamp(tall / 620, 0.45, 1.6); let lo = Infinity, hi = -Infinity, d = "";
  for (const l of r.line) for (const [px, py] of l) { const v = -(px - x) * s + (py - y) * c; if (v < lo) lo = v; if (v > hi) hi = v; }
  if (hi - lo < 40 * unit) return ""; const v = hi - 15 * unit, step = 17 * unit;
  for (const [p, q] of scan(r.line, rot, 1e5, x - v * s, y + v * c)) { const a0 = (p[0] - x) * c + (p[1] - y) * s, b0 = (q[0] - x) * c + (q[1] - y) * s; for (let i = Math.ceil(a0 / step); i * step < b0; i++) { const u = i * step, k = clamp((Math.min(u - a0, b0 - u) - 5 * unit) / (5 * unit)); if (k > 0.12) d += dot(x + u * c - v * s, y + u * s + v * c, 3.9 * unit * k); } }
  return d;
}
/** the whole person as one shape, for a shadow: every outline turned the same way round, so that no overlap becomes a hole */
function shape(fig: Fig): string {
  let d = ""; for (const g of fig.groups) for (const l of g.line) { if (l.length < 3) continue; let area = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) area += (l[j][0] - l[i][0]) * (l[j][1] + l[i][1]); const step = l.length > 60 ? 3 : l.length > 24 ? 2 : 1, q: string[] = []; for (let i = 0; i < l.length; i += step) q.push(`${Math.round(l[i][0])} ${Math.round(l[i][1])}`); d += `M${(area < 0 ? q.reverse() : q).join("L")}Z`; }
  return d;
}

const LOOSE = /scarf|gamcha|orna|dupatta|shawl|chador|cape|cloak|sari|saree|kameez|hijab|veil|coat|robe|গামছা|ওড়না|শাড়ি|চাদর/i;
/** the end of a loose cloth, that lags behind whoever moves and breathes when they stand: what makes an outline alive. "" for whoever wears nothing loose */
export function tail(fig: Fig, sec: number, go: number): string {
  const b = fig.body, B = fig.frame.bones; if (b.form !== "upright" || b.head.onBody || !b.recipe.garments.some((g) => LOOSE.test(g.what)) || Math.abs(fig.head.rot) > 50) return "";
  const n = fig.at(B.head.p), t = b.H * fig.px, h = b.head.h * fig.px, L = t * (0.2 + 0.1 * go), w = t * 0.05, a0 = 1.42 - go * 1.12, x0 = n[0] - h * 0.25, y0 = n[1] + h * 0.42, up: P2[] = [], dn: P2[] = [];
  let x = x0, y = y0; for (let i = 0; i <= 6; i++) { const u = i / 6, a = a0 + Math.sin(sec * (2.1 + go * 6) - u * 3.2) * (0.1 + 0.3 * go) * u, c = Math.cos(a), s = Math.sin(a), q = w * (0.5 + 0.75 * u); up.push([x + s * q, y + c * -q * -1]); dn.push([x - s * q, y - c * q]); x -= (c * L) / 6; y += (s * L) / 6; }
  const pt = (p: P2) => `${f1(p[0])} ${f1(p[1])}`; return `M${pt(up[0])}L${up.slice(1).map(pt).join("L")}L${dn.reverse().map(pt).join("L")}Z`;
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
  const b = fig.body, S = fig.frame.face, L = k.lamp, H = fig.frame.bones.head, o = fig.at(H.p), dir = (v: P3): P2 => { const p = fig.at(onBone(H, v)); return [p[0] - o[0], p[1] - o[1]]; }, fwd = dir([0, 0, 1]), side = Math.abs(fwd[0]) / (Math.hypot(...fwd) + Math.abs(project(H.z, fig.view).z) * fig.px * 0.6 || 1) > 0.72, rot = fig.head.rot, hr = b.head.h * fig.px, own = cutOf(b.key), lit = k.lit, on = !!lit && lit.k > 0.02, big = lit?.big ?? 1, LINE = on ? L.black : L.hole, WHITE = on ? blend(L.glow[0], L.hole, 0.5) : L.hole, bearded = g.regions.some((r) => r.part.what === "beard" && lum(parse(r.part.color) ?? [0, 0, 0]) < 0.42), out: React.ReactNode[] = [];
  const eyes = new Map<string, typeof g.marks>(); for (const m of g.marks) { const id = /^eye-?\d*/.exec(m.id)?.[0]; if (id) (eyes.get(id) ?? eyes.set(id, []).get(id)!).push(m); }
  for (const v of g.marks) if (v.what === "visor") out.push(<path key={`v${v.id}`} d={v.d} fill={b.recipe.state ? v.color : L.hole} stroke={L.black} strokeWidth={k.w} />); // (a visor, or a possessed one's burning eyes)
  for (const [id, ms] of eyes) {
    if (ms[0].what === "visor") continue;
    const R0 = b.face.eyes.find((e) => `eye${e.side}` === id)?.r ?? 0.1, R = clamp(R0 * fig.px, hr * 0.12, hr * 0.17) * big * (0.7 + 0.3 * S.wide), c = ms[0].c, shut = S.lid > 0.85 || S.arch > 0.5, open = clamp(1 - S.lid * 0.95, 0.16, 1), rx = R * (side ? 1.42 : 1.2) * own.long, up = R * 0.92 * own.tall * open * S.wide, dn = R * 0.62;
    const lx = clamp((S.look[0] || 0) * 0.35 + (side ? 0.28 : 0), -0.6, 0.6) * rx, pr = R * (S.wide > 1.2 ? 0.34 : 0.45), py = clamp(-S.look[1] * R * 0.3 + (1 - open) * R * 0.25, -up + pr * 0.6, dn - pr * 0.6);
    const front = rx * 0.95, back = rx * (side ? 1.35 : 1.05), browY0 = -up - R * (0.62 + S.raise * 0.55), cross = S.brow * R * 0.72, up1 = S.skew && id.endsWith("1") && !id.endsWith("-1") ? S.skew * R * 0.5 : 0;
    const browY = browY0 - up1;
    out.push(<g key={id} transform={`translate(${f1(c[0] - (side ? R * 0.55 : 0))} ${f1(c[1])}) rotate(${f1(rot + own.slant)})`}>
      {shut ? <path d={S.arch > 0.5 ? `M${f1(front)} ${f1(R * 0.35)}Q0 ${f1(-R * 1.25)} ${f1(-back)} ${f1(R * 0.3)}` : `M${f1(front)} 0Q0 ${f1(R * 0.75)} ${f1(-back)} ${f1(-R * 0.1)}`} fill="none" stroke={LINE} strokeWidth={Math.max(2.4, R * (on ? 0.34 : 0.24))} strokeLinecap="round" />
        : <><path d={`M${f1(front)} ${f1(R * 0.12)}Q${f1(front * 0.2)} ${f1(-up * 1.95)} ${f1(-back)} ${f1(-R * 0.05)}Q${f1(-back * 0.1)} ${f1(dn * 1.8)} ${f1(front)} ${f1(R * 0.12)}Z`} fill={WHITE} />{on ? <path d={`M${f1(front)} ${f1(R * 0.12)}Q${f1(front * 0.2)} ${f1(-up * 1.95)} ${f1(-back)} ${f1(-R * 0.05)}`} fill="none" stroke={LINE} strokeWidth={Math.max(2.4, R * 0.3)} strokeLinecap="round" /> : null}<circle cx={f1(lx)} cy={f1(py)} r={f1(pr)} fill={L.black} /></>}
      {b.recipe.face.brows?.kind === "none" && !S.brow && !S.raise ? null : <path d={`M${f1(front * 1.05)} ${f1(browY + cross)}Q${f1(-rx * 0.1)} ${f1(browY - R * own.arch - cross * 0.2)} ${f1(-back * (side ? 0.62 : 1))} ${f1(browY + R * 0.2 - cross * 0.35)}`} fill="none" stroke={LINE} strokeWidth={Math.max(2.2, R * (b.recipe.face.brows?.kind === "bushy" || b.recipe.face.brows?.kind === "thick" ? 0.36 : 0.24) * own.brow * (on ? 1.35 : 1))} strokeLinecap="round" />}
      {S.tears > 0.3 ? <path d={`M${f1(-back * 0.2)} ${f1(dn * 1.3)}q${f1(R * 0.42)} ${f1(R * 0.95)} 0 ${f1(R * 1.2)}q${f1(-R * 0.42)} ${f1(-R * 0.25)} 0 ${f1(-R * 1.2)}Z`} fill={on ? blend(L.glow[0], "#bfe4ff", 0.75) : L.hole} stroke={L.black} strokeWidth={Math.max(1.4, R * 0.1)} /> : null}
      {wired.has(b.key) ? <g fill="none" stroke={on ? L.black : L.rim} strokeWidth={Math.max(2.4, R * 0.2)} strokeLinecap="round"><ellipse cx={f1(side ? -rx * 0.1 : 0)} cy={f1(R * 0.1)} rx={f1(rx * 1.42)} ry={f1(R * 1.5)} fill={L.hole} fillOpacity={0.12} />{side ? <path d={`M${f1(-rx * 1.5)} ${f1(-R * 0.1)}L${f1(-hr * 0.98)} ${f1(-R * 0.35)}`} /> : null}</g> : null}
    </g>);
  }
  const m = g.marks.find((q) => q.what === "mouth");
  if (m) {
    const dim = on && !bearded, line = dim ? L.black : tone(L, 46), W = Math.max(b.face.mouth.w * fig.px * S.stretch, hr * 0.2) * Math.min(1.3, big), op = S.open > 0.06 ? S.open : 0, sm = S.smile, sw = Math.max(2.4, hr * (on ? 0.062 : 0.05)), gum = L.black;
    if (m.id.startsWith("grille")) for (const q of g.marks.filter((v) => v.what === "mouth")) out.push(<path key={q.id} d={q.d} stroke={L.hole} strokeWidth={q.w} strokeLinecap="round" />);
    else if (m.id === "beak") out.push(<path key="m" d={m.d} fill={L.hole} />);
    else if (side) {
      // cut from the front of the face backwards: the corner goes up in a smile, down in a sulk
      const e = hr * 0.17, w1 = Math.min(W, hr * 0.42), ex = -w1 * (op ? 0.95 : 1.1), ey = -sm * w1 * 0.5, gap = op * Math.min(hr * (on ? 0.4 : 0.3), w1 * (on ? 1 : 0.75));
      out.push(<g key="m" transform={`translate(${f1(m.c[0])} ${f1(m.c[1])}) rotate(${f1(rot)})`}>{op ? <><path d={`M${f1(e)} ${f1(-gap * 0.42)}Q${f1(-w1 * 0.3)} ${f1(-gap * 0.5 + ey * 0.1)} ${f1(ex)} ${f1(ey)}Q${f1(-w1 * 0.4)} ${f1(gap * 0.9 + Math.max(0, ey) * 0.4)} ${f1(e * 0.8)} ${f1(gap * 0.72)}Z`} fill={gum} />{/* the upper teeth: a thin line of light, no lips */}{dim && gap > hr * 0.1 ? <path d={`M${f1(e * 0.7)} ${f1(-gap * 0.3)}Q${f1(-w1 * 0.25)} ${f1(-gap * 0.36 + ey * 0.1)} ${f1(ex * 0.62)} ${f1(ey * 0.55 - gap * 0.04)}`} fill="none" stroke={WHITE} strokeWidth={Math.max(2, gap * 0.2)} strokeLinecap="round" /> : null}</> : <path d={`M${f1(e * 0.45)} 0Q${f1(-w1 * 0.4)} ${f1(sm * w1 * 0.3)} ${f1(ex)} ${f1(ey)}`} fill="none" stroke={line} strokeWidth={sw} strokeLinecap="round" />}</g>);
    } else out.push(m.closed ? <path key="m" d={m.d} fill={gum} transform={`translate(${f1(m.c[0])} ${f1(m.c[1])}) scale(.8 .72) translate(${f1(-m.c[0])} ${f1(-m.c[1])})`} /> : <path key="m" d={m.d} fill="none" stroke={line} strokeWidth={Math.max(sw, m.w)} strokeLinecap="round" />);
  }
  return <g>{out}</g>;
}

/** one path when it is only a shadow; `k` how dark at the feet and at the far end */
const Fall: React.FC<{ d: string; id: string; m: string; top: number; from: number; to: number; ink: string }> = ({ d, id, m, top, from, to, ink }) => <g transform={m}><defs><linearGradient id={id} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={f1(top)}><stop offset="0" stopColor={ink} stopOpacity={from.toFixed(2)} /><stop offset="1" stopColor={ink} stopOpacity={to.toFixed(2)} /></linearGradient></defs><path d={d} fill={`url(#${id})`} /></g>;

/**
 * Somebody before the lamp: one black shape, and along every piece of it the edge that is turned to the lamp is lit (the same
 * piece again, pushed a few px away from the lamp). `lit` says where the lamp is, seen from them, in their own coordinates.
 */
export const Puppet: React.FC<{ fig: Fig; lamp: Lamp; lit?: { x: number; y: number; k: number }; /** a loose end of cloth */ loose?: string; /** a window of light on the face of whoever matters now (id: a name for its gradient) */ shown?: { k: number; big: number; id: string } }> = ({ fig, lamp, lit = { x: 0.7, y: -0.7, k: 1 }, loose = "", shown }) => {
  const tall = fig.body.H * fig.px, w = clamp(1.5 + tall * 0.0024, 1.9, 3.4), k: Ink = { lamp, w, lit: shown && fig.groups.some((g) => g.kind === "head" && g.regions.some((r) => r.part.mat === "skin" && !r.mark && r.part.what === "head")) ? { k: shown.k, big: shown.big, fill: `url(#${shown.id})` } : undefined }, bumps = profileOf(fig), e = clamp(tall * 0.0088, 2.6, 9), push = `translate(${f1(-lit.x * e)} ${f1(-lit.y * e)})`, rim = blend(lamp.black, lamp.rim, clamp(0.35 + lit.k * 0.65)), spark = sparkOf(fig, lamp); nameCloth(fig);
  const skinny = blend(lamp.black, lamp.lean, 0.2), lights = !!k.lit && k.lit.k > 0.02, bare = lights ? blend(skinny, tone(lamp, 68), Math.max(0.92, k.lit!.k)) : "", isFace = (r: Fig["groups"][number]["regions"][number]) => r.part.mat === "skin" && !r.mark;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {shown && shown.k > 0.02 ? <defs><linearGradient id={shown.id} gradientUnits="userSpaceOnUse" x1={f1(fig.head.x + fig.head.r)} y1={f1(fig.head.y)} x2={f1(fig.head.x - fig.head.r * 0.9)} y2={f1(fig.head.y + fig.head.r * 0.35)}>{([[0, 68], [0.5, 60], [0.86, 30], [1, 0]] as const).map(([o, l]) => <stop key={o} offset={o} stopColor={blend(skinny, l ? tone(lamp, l) : skinny, shown.k)} />)}</linearGradient></defs> : null}
      {loose ? <><path d={loose} fill={rim} /><path d={loose} transform={push} fill={blend(lamp.black, spark?.color ?? lamp.lean, 0.16)} /></> : null}
      {fig.groups.map((g) => {
        const head = g.kind === "head", cut = head ? bumps : "";
        return (
          <g key={g.name}>
            <Held of={g} />
            <path d={g.d + cut} fill={rim} />
            <g transform={push}>
              <path d={g.d} fill={lamp.black} stroke={lamp.black} strokeWidth={1} />{cut ? <path d={cut} fill={blend(lamp.black, lamp.lean, 0.2)} /> : null}{/* a lit face is one shape: its line goes under all of it, never round the nose or the mouth */}{head && lights ? <><path d={g.regions.filter(isFace).map((r) => r.d).join("") + cut} fill={blend(lamp.black, lamp.lean, 0.2)} stroke={lamp.black} strokeWidth={fig.head.r * 0.09} />{cut ? <path d={cut} fill={k.lit!.fill} /> : null}</> : null}
              {/* a bare arm down to the fingers takes the light as the face does (never the hand alone: that would be a glove): it is read on black clothes by its tone and on a bright wall by its line */}
              {g.kind === "arm" && lights ? <path d={g.regions.filter(isFace).map((r) => r.d).join("")} fill="none" stroke={lamp.black} strokeWidth={fig.head.r * 0.1} /> : null}
              {g.regions.map((r) => { if (g.kind === "arm" && lights && isFace(r)) return <path key={r.key} d={r.d} fill={bare} fillRule="evenodd" />; const c = stuff(r, lamp), own = spark?.key === r.key; if (head && lights && isFace(r)) return <path key={r.key} d={r.d} fill={k.lit!.fill} fillRule="evenodd" />; return c === lamp.black && !own && !isPale(r) && !(head && isHair(r)) ? null : <g key={r.key}><path d={r.d} fill={own && !spark!.hem ? spark!.color : c} fillRule="evenodd" />{head && !isPale(r) && (isHair(r) || r.part.layer > 0) ? <path d={r.d} fill="none" stroke={rim} strokeWidth={w * 0.6} opacity={0.5} /> : null}{own && spark!.hem && r.size > tall * 0.12 && g.kind !== "arm" ? <path d={hem(r, tall)} fill={spark!.color} /> : null}</g>; })}
              {g.stain ? <path d={spill(g, tall)} fill={lamp.hole} opacity={0.75} /> : null}
            </g>
            {g.marks.length ? face(fig, g, k) : null}
            <WornOn of={g} />
          </g>
        );
      })}
    </g>
  );
};

/** what a feeling does when nobody looks: the shadow on the wall does it, while its owner stands still */
const FELT: Partial<Record<string, Act>> = { nervous: "hide", shock: "startled", sad: "cry", angry: "swing", stern: "point", happy: "cheer", laugh: "laugh", love: "clap", proud: "handsHips", relief: "shrug", worried: "think", shame: "slump", shy: "slump", tired: "slump", disgust: "stop", mischief: "tiptoe" };
const felt = (d: ActorDraw, own: string, top: number, does?: string): { d: string; top: number } => { const n = d.now!, act = (does && (ACTS as readonly string[]).includes(does) ? does as Act : undefined) ?? FELT[n.a.feel?.as ?? n.a.mood] ?? FELT[n.a.mood]; if (!act || n.a.walking || n.a.ride || Math.abs(n.a.pose.lean) > 40) return { d: own, top }; try { const f = figureAt(inProfile({ ...n, reach: undefined, held: null, acting: acting(act, "stand", { mood: n.a.mood }) })); return { d: shape(f), top: f.box.y0 }; } catch { return { d: own, top }; } };
/** their long shadow on the ground, that turns with the lamp; and their shape once more for the wall (shine.tsx draws it there, behind everything that stands in the room) */
function shadows(d: ActorDraw, fig: Fig, S: Shine, id: string, loose: string): { node: React.ReactNode; alone: boolean } {
  const a = d.now!.a, tall = fig.body.H * fig.px, path = shape(fig) + loose, floor = fig.shadow?.y ?? 0, d0 = clamp((a.x - S.lx) / 800, -1, 1), dx = (Math.sign(d0) || 1) * Math.max(0.42, Math.abs(d0)) * a.face, mine = S.shades.filter((q) => q.who === a.who), wall = mine.find((q) => q.on !== "floor"), ground = mine.find((q) => q.on === "floor") ?? (S.inside ? undefined : wall), alone = S.inside && !!wall?.alone && S.speaker !== a.who && wall.u * wall.d * S.sec < 1.2;
  const high = clamp((S.foot - S.ly) / 1100), long = (0.24 + 0.3 * (1 - high)) * (ground ? clamp(ground.from + (ground.to - ground.from) * ground.u, 1, 1.9) : 1);
  return { alone, node: <>{wall && S.inside ? <defs><g id={`${S.key}${a.who.replace(/\W/g, "_")}`}>{(() => { const q = wall.inner ? felt(d, path, fig.box.y0, wall.act) : { d: path, top: fig.box.y0 }, k = Math.min(wall.from + (wall.to - wall.from) * wall.u, (S.foot - 40) / Math.max(60, floor - q.top)); return <path d={q.d} transform={`scale(${k.toFixed(3)}) translate(0 ${f1(-floor)})`} />; })()}</g></defs> : null}{fig.shadow && !alone ? <Fall id={id} d={path} m={`matrix(1 0 ${(-dx * (0.75 + 0.5 * (1 - high)) * (ground ? 1.35 : 1)).toFixed(3)} ${(-long).toFixed(3)} 0 ${f1(floor)})`} top={-tall} from={0.85 * S.k} to={0.1} ink={S.lamp.black} /> : null}</> };
}

/** the lamp favours who speaks: light behind their head and hands, so that a black face never stands on black. By day it is lost in the day */
const halos = (fig: Fig, S: Shine, id: string, who: string): React.ReactNode => {
  // whoever is drawn first draws it for everybody, or the light of the one in front would lie over the one behind
  S.first ??= who; const me = S.stand.find((p) => p.who === who); if (S.first !== who || !me) return null; const k = clamp(me.tall / Math.max(60, -fig.box.y0), 0.05, 6);
  return <g transform={`scale(${(1 / (k * (me.face || 1))).toFixed(4)} ${(1 / k).toFixed(4)}) translate(${f1(-me.x)} ${f1(-me.y)})`}><defs><radialGradient id={id}><stop offset="0" stopColor={S.lamp.glow[1]} stopOpacity={0.95} /><stop offset="0.4" stopColor={blend(S.lamp.glow[2], S.lamp.glow[1], 0.55)} stopOpacity={0.8} /><stop offset="1" stopColor={S.lamp.glow[2]} stopOpacity={0} /></radialGradient></defs>{S.stand.filter((p) => p.tall > 140).sort((p, q) => +(q.who === S.speaker) - +(p.who === S.speaker) || q.tall - p.tall).slice(0, 4).map((p) => { const r = clamp(p.tall * 0.55, 90, 620), o = S.k * (S.speaker === p.who ? 0.95 : S.speaker ? 0.55 : 0.65); return <ellipse key={p.who} cx={f1(p.x)} cy={f1(p.y - p.tall * 0.82)} rx={f1(r)} ry={f1(r * 0.95)} fill={`url(#${id})`} opacity={o.toFixed(2)} />; })}</g>;
};
/** whose face the light falls on: whoever speaks; while nobody does, whoever feels something. The others keep their slits */
const FEELS = /^(?:happy|sad|shock|nervous|angry|sleepy|stern)$/;
const faceLight = (d: ActorDraw, fig: Fig, S: Shine, id: string): { k: number; big: number; id: string } => {
  const a = d.now!.a, me = S.stand.find((p) => p.who === a.who), px = me ? (fig.head.r * me.tall) / Math.max(60, -fig.box.y0) : 60, talks = S.speaker === a.who, feels = FEELS.test(a.mood);
  return { k: talks ? 1 : a.mood === "shock" ? 0.85 : feels && !S.speaker ? 0.9 : /* dim, but a face: its features are always dark on light, never pale on black */ 0.6, big: clamp(1.08 + (70 - px) / 110, 1.05, 1.5) + (talks || feels ? 0.12 : 0), id: `fc${id}` };
};
export const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const id = React.useId().replace(/[^a-zA-Z0-9]/g, ""), n = d.now ?? alone(d), fig = figureAt(inProfile(n)), S = d.now ? shine(d.frame) : null; if (!S) return <Puppet fig={fig} lamp={lampFor(!!d.dark)} />;
  const a = d.now!.a, vx = (S.lx - a.x) * a.face, vy = S.ly - (a.y - fig.body.H * fig.px * 0.6), l = Math.hypot(vx, vy) || 1, loose = tail(fig, n.sec, a.ride ? 1 : a.walking ? 0.6 : 0), shade = shadows(d, fig, S, `ls${id}`, loose);
  return <>{halos(fig, S, `hl${id}`, a.who)}{shade.node}{shade.alone ? null : <Puppet fig={fig} lamp={S.lamp} loose={loose} shown={faceLight(d, fig, S, id)} lit={{ x: vx / l, y: vy / l, k: S.k * (1 - (S.hidden ?? 0) * 0.5) }} />}</>;
};
