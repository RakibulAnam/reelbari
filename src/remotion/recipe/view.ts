import type { Part, Ring, Shape } from "./body";
import { at, clamp, into, join, mix, rad, turned, way, type P2, type P3 } from "./math";
import { ringPoints, rounded } from "./mesh";
import type { Frame } from "./solve";

/**
 * A frame seen flat, for the 2D styles: every part as convex pieces in the order they are painted, or a whole group
 * melted into one outline. Units stay the body's (1 = a grown-up), x to the right of the picture and y DOWN, so a
 * style only scales by its pixels per grown-up.
 */
export type View = {
  /** how far the character is turned to the right of the picture: 0 faces the viewer, 90 is its right-facing profile */
  yaw: number;
  /** the camera looking down on it, in degrees */
  pitch?: number;
  /** where the lens has the spot this body stands on: to the lens's right, up, and how far before it, in body units. What comes nearer grows, as it does through a real lens */
  lens?: readonly [number, number, number];
  /** seen by a planned camera, from any side: what is worn on one side is hidden from the other, and nothing is turned back to us */
  real?: boolean;
};
/** what is held out to the lens grows, but never more than this: beyond it a fist is a balloon */
const NEAREST = 2.2;
/** how far a rider is turned: the vehicle under it is drawn from the side */
export const RIDE_YAW = 66;
/** the turn that shows this body best for what it does: people three-quarter, long animals nearly from the side, a sleeper from the side */
export function viewOf(f: Frame, asked?: number): View {
  if (asked !== undefined) return { yaw: asked };
  // half way through turning round they face us
  const v = sideOf(f); return f.front ? { ...v, yaw: v.yaw * (1 - f.front) } : v;
}
function sideOf(f: Frame): View {
  // somebody who points, gives or walks is turned further, so the arm and the stride are seen
  const b = f.body, side = b.form === "level" ? 62 : b.form === "bird" ? 58 : b.form === "fish" || b.form === "snake" ? 68 : b.barrel ? 56 : mix(30, 62, f.kneels ? Math.max(0.75, f.forward) : f.forward);
  if (f.post === "lie" && !b.head.onBody && !b.barrel) return { yaw: mix(side, 82, f.settle), pitch: 6 * f.settle };
  if ((f.post === "sit" || f.post === "ride") && b.form === "upright") return { yaw: mix(side, f.post === "ride" ? RIDE_YAW : 42, f.settle) };
  return { yaw: side };
}
// the turn that was asked last: a body is a thousand points seen from one side
let yaw0 = NaN, yawC = 1, yawS = 0, pitch0 = NaN, pitchC = 1, pitchS = 0;
/** a body-space point in the picture; `z` grows towards the viewer */
export function project(p: P3, v: View): { x: number; y: number; z: number } {
  if (v.yaw !== yaw0) { yaw0 = v.yaw; yawC = Math.cos(rad(yaw0)); yawS = Math.sin(rad(yaw0)); }
  const c = yawC, s = yawS, x = p[0] * c + p[2] * s, z = -p[0] * s + p[2] * c;
  if (!v.pitch && !v.lens) return { x, y: -p[1], z };
  const pitch = v.pitch ?? 0; if (pitch !== pitch0) { pitch0 = pitch; pitchC = Math.cos(rad(pitch)); pitchS = Math.sin(rad(pitch)); }
  const cp = pitchC, sp = pitchS, up = p[1] * cp - z * sp, near = p[1] * sp + z * cp; if (!v.lens) return { x, y: -up, z: near };
  const [X, Y, D] = v.lens, k = Math.min(NEAREST, D / Math.max(1e-3, D - near)), g = 1 - (MID * sp) / D; return { x: ((X + x) * k - X) * g, y: -((Y + up) * k - Y) * g, z: near };
}
/** (whoever calls says how big the middle of the body is, not its feet: half a grown-up up from the spot) */
const MID = 0.5;
/**
 * A view that stands for a while: turned in steps of 5 degrees, the lens nearer or further off, or further to the side, in steps of a
 * sixteenth. (A level look is a hundredth of a degree and not none: styles tell a planned camera by it.) The same figure is drawn for all of a step, so a camera that creeps or pushes in only moves the drawing.
 */
export function stepped(v: View): View {
  const five = (n: number) => Math.round(n / 5) * 5, l = v.lens; if (!l) return { ...v, yaw: five(v.yaw), ...(v.pitch === undefined ? {} : { pitch: five(v.pitch) || 0.01 }) };
  const near = Math.max(1, Math.round(16 / Math.max(0.8, l[2]))) / 16, D = 1 / near, side = (n: number) => (Math.round((n / l[2]) * 16) / 16) * D;
  return { ...v, yaw: five(v.yaw), pitch: five(v.pitch ?? 0) || 0.01, lens: [side(l[0]), side(l[1]), D] };
}
/** the smallest convex outline round some points */
export function hull(pts: P2[]): P2[] {
  const N = pts.length; if (N > 250) return hullOf(pts, [...pts.keys()].sort((a, b) => pts[a][0] - pts[b][0] || pts[a][1] - pts[b][1] || a - b));
  // (few points, mostly in order already: laid in one by one, without a call for each pair)
  const at = ORDER; for (let i = 0; i < N; i++) { const x = pts[i][0], y = pts[i][1]; let j = i - 1; while (j >= 0) { const q = pts[at[j]]; if (q[0] < x || (q[0] === x && q[1] <= y)) break; at[j + 1] = at[j]; j--; } at[j + 1] = i; }
  return hullOf(pts, at);
}
const ORDER = new Uint8Array(256);
function hullOf(pts: P2[], at: ArrayLike<number>): P2[] {
  const N = pts.length, h: P2[] = []; if (N < 3) return Array.from({ length: N }, (_, i) => pts[at[i]]);
  for (const back of [false, true]) { const from = h.length; for (let i = 0; i < N; i++) { const q = pts[at[back ? N - 1 - i : i]]; for (let n = h.length; n > from + 1; n--) { const o = h[n - 2], a = h[n - 1]; if ((a[0] - o[0]) * (q[1] - o[1]) - (a[1] - o[1]) * (q[0] - o[0]) > 0) break; h.pop(); } h.push(q); } h.pop(); }
  return h;
}
/** the points of a ring in its bone's own space: a body's rings never change, only its bones move */
const rounds = new WeakMap<Ring, P3[][]>(), bars = new WeakMap<Ring[], Ring[]>();
function pointsOf(r: Ring, k: number): P3[] { let m = rounds.get(r); if (!m) rounds.set(r, (m = [])); return (m[k] ??= ringPoints(r, k)); }
const barOf = (r: Ring[]): Ring[] => { let q = bars.get(r); if (!q) bars.set(r, (q = rounded(r))); return q; };
/** the same, all the way round where it is open or not */
const opened = new WeakMap<Ring, Ring>();
const openOf = (r: Ring): Ring => { if (r.arc) return r; let q = opened.get(r); if (!q) opened.set(r, (q = { ...r, arc: [0, 360] })); return q; };
export type Piece = { part: Part; polys: P2[][]; /** towards the viewer */ z: number; /** the far side of open cloth or back hair: painted before the body it goes round */ behind?: boolean };
const TURN = Array.from({ length: 20 }, (_, i) => (i / 20) * Math.PI * 2);
/** `v` is how it is drawn, `o` how near it counts when parts are laid over one another */
function piecesOf(shape: Shape, f: Frame, v: View, o: View = v): { polys: P2[][]; z: number; behind?: P2[][] } {
  const flat = (p: P3): P2 => { const q = project(p, v); return [q.x, q.y]; };
  if (shape.kind === "loft") {
    const rings = shape.rings, rows: P2[][] = []; let z = 0, n = 0;
    if (rings[0].dir) {
      for (const r of barOf(rings)) { const b = f.bones[r.bone]; if (b) { rows.push(pointsOf(r, 12).map((p) => flat(at(b, p)))); } }
      for (const r of rings) { const b = f.bones[r.bone]; if (b) { z += project(at(b, [r.cx ?? 0, r.y, r.cz ?? 0]), o).z; n++; } }
      return { polys: [hull(rows.flat())], z: z / Math.max(1, n) };
    }
    if (v.real && rings.some((r) => r.arc)) {
      // from any side: each piece of the cloth says by itself which way it looks (the crown of a head of hair looks up, so from above it is all in front)
      const rows3: { p: P2; w: P3 }[][] = [], mids: P3[] = [], polys: P2[][] = [], behind: P2[][] = [];
      for (const r of rings) { const b = f.bones[r.bone]; if (!b) continue; mids.push(at(b, [r.cx ?? 0, r.y, r.cz ?? 0])); rows3.push(pointsOf(openOf(r), 24).map((q) => { const w = at(b, q); z += project(w, o).z; n++; return { p: flat(w), w }; })); }
      for (let i = 1; i < rows3.length; i++) {
        const A = rows3[i - 1], B = rows3[i], m = [0, 1, 2].map((k) => (mids[i - 1][k] + mids[i][k]) / 2);
        const out = (j: number): boolean => {
          const a = A[j - 1], b = A[j], c = B[j], d = B[j - 1], e = [0, 1, 2].map((k) => c.w[k] - a.w[k]), g = [0, 1, 2].map((k) => d.w[k] - b.w[k]), N = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], away = [0, 1, 2].reduce((q, k) => q + N[k] * ((a.w[k] + b.w[k] + c.w[k] + d.w[k]) / 4 - m[k]), 0);
          return project(N as P3, { yaw: v.yaw, pitch: v.pitch }).z * (away < 0 ? -1 : 1) >= 0;
        };
        let from = 0, now = out(1); for (let j = 2; j <= A.length; j++) { const next = j < A.length ? out(j) : !now; if (next === now) continue; (now ? polys : behind).push(hull([...A.slice(from, j), ...B.slice(from, j)].map((q) => q.p))); from = j - 1; now = next; }
      }
      return { polys, behind, z: z / Math.max(1, n) };
    }
    if (rings.some((r) => r.arc)) {
      // open cloth, back hair: the side that shows its outside is in front of the body, the side that shows its inside behind it
      const pts: { p: P2; out: boolean }[][] = [], polys: P2[][] = [], behind: P2[][] = [];
      for (const r of rings) { const b = f.bones[r.bone]; if (!b) continue; const c = project(at(b, [r.cx ?? 0, r.y, r.cz ?? 0]), v).z; pts.push(pointsOf(openOf(r), 24).map((p) => { const w = at(b, p), q = project(w, v); z += o === v ? q.z : project(w, o).z; n++; return { p: [q.x, q.y] as P2, out: q.z >= c }; })); }
      for (let i = 1; i < pts.length; i++) { const A = pts[i - 1], B = pts[i]; let from = 0; const side = (j: number) => A[j].out && B[j].out; for (let j = 1; j <= 24; j++) { const s = side(j - 1) && side(j); if (j < 24 && s === (side(j) && side(j + 1))) continue; (s ? polys : behind).push(hull([...A.slice(from, j + 1), ...B.slice(from, j + 1)].map((q) => q.p))); from = j; } }
      return { polys, behind, z: z / Math.max(1, n) };
    }
    for (const r of rings) { const b = f.bones[r.bone]; if (!b) continue; rows.push(pointsOf(r, 18).map((p) => { const w = at(b, p), q = project(w, v); z += o === v ? q.z : project(w, o).z; n++; return [q.x, q.y] as P2; })); }
    return { polys: rows.length < 2 ? rows.map(hull) : rows.slice(1).map((r, i) => hull([...rows[i], ...r])), z: z / Math.max(1, n) };
  }
  const b = f.bones[shape.bone]; if (!b) return { polys: [], z: 0 };
  const m = join(b, turned(shape.at, shape.rot[0], shape.rot[1], shape.rot[2])), [X, Y, Z] = shape.size, z = project(m.p, o).z, P = (x: number, y: number, q: number) => flat(at(m, [x * X, y * Y, q * Z]));
  const c0 = flat(m.p), axes = ([[1, 0, 0], [0, 1, 0], [0, 0, 1]] as P3[]).map((a) => { const q = P(...a); return [q[0] - c0[0], q[1] - c0[1]] as P2; });
  switch (shape.solid) {
    case "box": case "sheet": return { polys: [hull([-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((q) => P(x, y, shape.solid === "sheet" ? q * 0.1 : q)))))], z };
    case "cylinder": return { polys: [hull([-1, 1].flatMap((y) => TURN.map((a) => P(Math.sin(a), y, Math.cos(a)))))], z };
    case "cone": return { polys: [hull([P(0, 1, 0), ...TURN.map((a) => P(Math.sin(a), -1, Math.cos(a)))])], z };
    case "capsule": { const r = Math.min(1, Math.max(X, Z) / Math.max(1e-6, Y)); return { polys: [hull([-1, 1].flatMap((s) => [0, 0.5, 0.86, 1].flatMap((q) => TURN.map((a) => { const k = Math.sqrt(1 - q * q); return P(Math.sin(a) * k, s * (1 - r + r * q), Math.cos(a) * k); }))))], z }; }
    case "ring": { const c = Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return P(Math.sin(a), 0, Math.cos(a)); }); const disc = (q: P2): P2[] => TURN.filter((_, i) => i % 2 === 0).map((a) => [q[0] + Math.sin(a) * Y, q[1] + Math.cos(a) * Y]); return { polys: c.map((q, i) => hull([...disc(q), ...disc(c[(i + 1) % 24])])), z }; }
    default: return { polys: [TURN.map((a) => { const d: P2 = [Math.cos(a), Math.sin(a)], w = axes.map((q) => q[0] * d[0] + q[1] * d[1]), l = Math.hypot(...w) || 1; return [c0[0] + axes.reduce((s, q, i) => s + (q[0] * w[i]) / l, 0), c0[1] + axes.reduce((s, q, i) => s + (q[1] * w[i]) / l, 0)] as P2; })], z };
  }
}
/**
 * On the floor, or down on one knee, a hem that only hangs would lie flat behind the legs and leave them bare: the cloth goes
 * over the thighs and the shins, as far down as it is long, and the feet look out from under it.
 */
/** a lap to look at: on a seat, or down on the heels */
const folds = (f: Frame): boolean => f.post === "sit" || !!f.squats;
export const lapped = (f: Frame): boolean => f.body.form === "upright" && !!f.body.skirt.len && (!!f.kneels || (f.settle > 0.5 && f.post === "ground"));
function lapOf(rings: readonly Ring[], f: Frame, v: View, shirt = false): P2[][] {
  const b = f.body, long = rings.reduce((m, r) => { const k = /^k(\d)/.exec(r.bone); return k ? Math.max(m, (Number(k[1]) + r.y / (b.skirt.len / 4)) / 4) : m; }, 0), legs = f.limbs.filter((q) => q.limb.use === "leg" && q.limb.seg.length === 2); if (legs.length < 2 || long < 0.15) return [];
  // (never shorter than the thighs: sitting low, a short one is pulled over the knees. A shirt over trousers lies on the lap only)
  const reach = shirt ? Math.min(f.kneels || folds(f) ? 0.5 : 0.24, long) : b.parts.some((p) => p.what === "leg-cloth") ? Math.min(0.3, long) : Math.max(0.56, Math.min(0.94, long)), knee = Math.min(0.5, reach), on = (q: (typeof legs)[number], t: number): P3 => { const x = Math.min(1.999, t * 2), i = Math.floor(x), A = q.points[i], B = q.points[i + 1]; return [0, 1, 2].map((m) => mix(A[m], B[m], x - i)) as P3; };
  const disc = (p: P3, r: number): P2[] => { const q = project(p, v); return TURN.filter((_, i) => i % 2 === 0).map((a) => [q.x + Math.sin(a) * r, q.y + Math.cos(a) * r] as P2); }, room = (q: (typeof legs)[number], t: number) => disc(on(q, t), Math.max(mix(q.limb.r0, q.limb.r1, t) * 1.22 + 0.008 * b.H, /* (cloth round stick legs is still cloth) */ b.recipe.build ? mix(0.05, 0.032, t) * b.H : 0));
  const waist = ringPoints({ bone: "s0", y: 0, rx: b.girth(0.05).rx * 1.03, rz: b.girth(0.05).rz * 1.03, cz: b.girth(0.05).cz }, 18).map((p) => { const q = project(at(f.bones.s0, p), v); return [q.x, q.y] as P2; }), all: P2[][] = [hull([...waist, /* (the seat is round) */ ...(b.recipe.build && (f.kneels || folds(f)) ? disc(at(f.bones.s0, [0, -0.45 * b.girth(0.05).rz, b.girth(0.05).cz ?? 0]), b.girth(0.05).rz * 0.7) : []), ...legs.flatMap((q) => room(q, 0.04))])];
  for (const q of legs) { all.push(hull([...room(q, 0), ...room(q, knee)])); for (let t = 0.5; t < reach - 0.01; t += 0.15) all.push(hull([...room(q, t), ...room(q, Math.min(reach, t + 0.15))])); }
  // the sheet between the two legs
  all.push(hull(legs.flatMap((q) => [...room(q, 0), ...room(q, knee)]))); if (reach > 0.6) all.push(hull(legs.flatMap((q) => [...room(q, 0.5), ...room(q, f.kneels ? (q.limb.id === f.kneels ? reach : 0.62) : reach)])));
  return all;
}
export type Group = { name: string; pieces: Piece[]; z: number };
/**
 * How far something small that sits on one side of a head or a trunk (a nose, an ear, a tie, a badge) is turned to the viewer: 1 straight
 * at us, below 0 round the far side. null: it goes round the body (a shirt, a skull) or is open cloth, which knows its own two sides.
 */
function facing(shape: Shape, f: Frame, v: View): number | null {
  let bone: string, c: P3, half: number;
  if (shape.kind === "solid") { bone = shape.bone; c = shape.at; half = Math.min(shape.size[0], shape.size[2]); }
  else { const r = shape.rings; if (r.some((q) => q.arc)) return null; bone = r[0].bone; c = [r.reduce((s, q) => s + (q.cx ?? 0), 0) / r.length, 0, r.reduce((s, q) => s + (q.cz ?? 0), 0) / r.length]; half = r.reduce((s, q) => Math.max(s, r[0].dir ? Math.min(q.rx, q.rz) : q.rx), 0); }
  const b = f.bones[bone], l = Math.hypot(c[0], c[2]); if (!b || l < 1.4 * half || l < 0.004) return null;
  const n = way(b, [c[0] / l, 0, c[2] / l]); return project(n, { yaw: v.yaw, pitch: v.pitch }).z / (Math.hypot(...n) || 1);
}
/** round the far side by this much, nothing of it can look out past the body any more */
const GONE = -0.45;
/** Everything a frame shows, group by group from the back to the front; within a group from the skin outwards. The face goes on the "head" group (or "torso" when the body is the head). */
export function groupsOf(f: Frame, v: View = viewOf(f), /** only what belongs to these groups of the body's parts (a style that turns the head its own way asks for the head alone) */ only?: (group: string) => boolean): Group[] {
  const m = new Map<string, Piece[]>(), b = f.body, up = b.form === "upright", /* (on a chair too the cloth lies over the thighs and falls from the knees; whoever lies has it along the legs, not blown up round them) */ lap = lapped(f) || (up && !!b.recipe.build && !!b.skirt.len && (f.squats || (f.post === "sit" || f.post === "lie") && f.settle > 0.5)), real = !!v.real && up;
  // which part lies over which is asked level with the body: from high above, the top of a hanging arm is nearer to the lens than the chest beside it and still not before it
  const o: View = real && f.post !== "lie" ? { yaw: v.yaw } : v, far = new Set<Piece>();
  // from behind the neck stands before the chin: the skull ends at the nape there
  const hz = real && !b.head.onBody ? project(way(f.bones.head, [0, 0, 1]), { yaw: v.yaw }).z : 1, neckTop = hz < -0.55 && f.bones.n0 ? into(f.bones.head, at(f.bones.n0, [0, b.neck.seg, 0]))[1] / b.head.h : -1;
  // (never higher than the neck goes into it: a big round head would hang in the air)
  const nape = hz < -0.55 ? Math.max(mix(1, 0.5, clamp((-0.55 - hz) / 0.3)), Math.min(1, -neckTop + 0.12)) : 1;
  // a long shirt goes over the lap as a skirt does: its trunk as it is, its tails along the thighs, and the strips that mark folds and slits are left out
  const tails = (s: Shape): s is Extract<Shape, { kind: "loft" }> => lap && !!b.recipe.build && s.kind === "loft" && s.rings.some((r) => /^k\d/.test(r.bone)), shirt = b.parts.some((p) => p.group === "torso" && p.what === "garment" && tails(p.shape));
  for (const part of b.parts) {
    if ((only && !only(part.group)) || (tails(part.shape) && part.what === "mark")) continue;
    // the knot of a lungi is under the lap then; and a beard is not seen from behind
    if (b.recipe.build && ((lap && part.group === "skirt" && part.what === "worn") || (hz < -0.55 && part.what === "beard"))) continue;
    if (part.of?.list === "carried" && f.hidden.has(`carried${part.of.i}`)) continue;
    const side = real && (part.group === "head" || part.group === "torso") ? facing(part.shape, f, v) : null; if (side !== null && side < GONE && part.what !== "hair" && !(part.what === "worn" && part.mat === "hair") && part.what !== "ear") continue;
    const q = piecesOf(nape < 1 && part.what === "head" && part.shape.kind === "loft" && !part.shape.rings[0].dir ? { ...part.shape, rings: part.shape.rings.filter((r) => r.y > -nape * b.head.h) } : part.shape, f, v, o); if (lap && part.group === "skirt" && part.what === "garment" && part.shape.kind === "loft" && !part.shape.rings.some((r) => r.arc)) { const l = lapOf(part.shape.rings, f, v); if (l.length) q.polys = l; }
    if (part.group === "torso" && part.what === "garment" && tails(part.shape)) { const own = piecesOf({ ...part.shape, rings: part.shape.rings.filter((r) => !/^k\d/.test(r.bone)) }, f, v, o); q.polys = part.shape.rings.some((r) => r.arc) ? own.polys : [...own.polys, ...lapOf(part.shape.rings, f, v, true)]; q.behind = own.behind; q.z = own.z; }
    if (!q.polys.length && !q.behind?.length) continue;
    // a ponytail or a braid that hangs down the far side of them hangs behind the back, not over the mouth
    const plait = real && part.group === "head" && part.shape.kind === "loft" && part.shape.rings[0].bone.startsWith("pony.") && q.z < project(f.bones.head.p, o).z - 0.02 * b.H;
    const g = plait ? "tail" : part.group === "held" ? `held${part.shape.kind === "solid" ? part.shape.bone : part.shape.rings[0].bone}` : part.group;
    const add = (name: string, p: Piece) => (m.get(name) ?? m.set(name, []).get(name)!).push(p);
    /* (long hair that falls down the back hangs behind the neck and the shoulders too) */ if (q.behind?.length) add(g === "skirt" ? "skirt-behind" : b.recipe.build && up && g === "head" && part.what === "hair" ? "tail" : g, { part, polys: q.behind, z: q.z, behind: true });
    if (q.polys.length) { const p: Piece = { part, polys: q.polys, z: q.z }; if (side !== null && side < 0 && part.what !== "hair") far.add(p); add(side !== null && side < 0 && part.what === "worn" && part.mat === "hair" ? "tail" : g, p); }
  }
  const torso = project(f.bones[`s${Math.floor(b.spine.n / 2)}`].p, o).z, head = project(f.bones.head.p, o).z, size = b.girth(0.5);
  // an arm that works below the chin is in front of the chest and behind the face, however short the neck
  const faceZ = Math.max(head, torso + 0.001 * b.H) + (up ? 0.002 * b.H : 0), chin = f.bones.head.p[1] - b.head.h * 0.8, hands = (id: string) => { const l = b.limbs.find((q) => q.id === id)!; return Math.max(f.bones[`${id}.e`].p[1] + l.end * 0.6, f.bones[`${id}.1`]?.p[1] ?? -9); };
  const rank = (name: string, ps: Piece[]): number => {
    const z = ps.reduce((s, p) => s + p.z, 0) / ps.length;
    if (name === "torso") return torso;
    if (name === "head") return Math.max(head, torso + 0.001 * b.H) + (up ? 0.002 * b.H : 0);
    if (name === "skirt-behind") return torso - 0.03 * b.H;
    if (shirt && (f.kneels || folds(f)) && (name === "skirt" || name === f.kneels)) return torso - 0.0005 * b.H;
    if (name === "skirt" && lap) return torso + (/* (hands rest on a seated lap) */ folds(f) ? 0.0012 : 0.0035) * b.H;
    if (name === "skirt") return torso - 0.0015 * b.H + (f.settle > 0.5 ? 0.001 : 0);
    if (name === "barrel") return torso - 0.05 * b.H;
    // the knee in front of somebody down on one knee is over the hem of what they wear, when it has trousers of its own
    if (name === f.kneels && ps.some((p) => p.part.what === "leg-cloth")) return torso + 0.0005 * b.H;
    if (name.startsWith("leg")) { // crossed on the floor, the shins lie in front of the belly
      if (up && f.post === "ground" && !b.barrel && b.limbs.some((l) => l.id === name && l.kind === "leg")) return torso + (0.001 + clamp(z - torso, 0, 1) * 0.002) * b.H;
      if (b.barrel) return z > project(f.bones.barrel.p, o).z - b.barrel * 0.86 * Math.cos(rad(v.yaw)) * (Number(name.slice(3)) > 1 ? 1 : 0) ? torso - 0.03 * b.H : torso - 0.07 * b.H; if (!up) return z + (z > torso ? size.rx * 0.3 : -size.rx * 0.3); return b.limbs.some((l) => l.id === name && l.kind === "tentacle") ? (z > torso ? torso + 0.001 : torso - 0.01) : torso - 0.01 * b.H + clamp(z - torso, -1, 1) * 0.004; }
    if (name.startsWith("arm")) { const l = b.limbs.find((q) => q.id === name)!, tip = project(f.bones[`${name}.e`].p, o).z, near = project(f.bones[`${name}.0`].p, o).z; const front = Math.max(tip, near); /* (seen from behind, hands that are before the belly are behind the back) */ if (real && Math.cos(rad(v.yaw)) < -0.2 && f.bones[`${name}.e`].p[2] > f.bones[`s${Math.floor(b.spine.n / 2)}`].p[2] + size.rz * 0.35 && hands(name) < chin && Math.abs(project(f.bones[`${name}.e`].p, o).x - project(f.bones[`s${Math.floor(b.spine.n / 2)}`].p, o).x) < (/* a forearm that goes up across the chest */ f.bones[`${name}.e`].p[1] > (f.bones[`${name}.1`]?.p[1] ?? 9) ? 1 : 0.62) * Math.hypot(size.rx * Math.cos(rad(v.yaw)), size.rz * Math.sin(rad(v.yaw)))) return torso - 0.004 * b.H; return l.kind === "wing" && !up ? (l.side < 0 ? torso + size.rx : torso - size.rx) : front > torso + size.rz * 0.35 ? (up && !b.head.onBody && hands(name) < chin ? torso + (faceZ - torso) * mix(0.5, 0.9, clamp((front - torso) / b.H)) : Math.max(front, head + 0.004 * b.H)) : Math.min(front, torso - 0.004 * b.H); }
    if (name.startsWith("held")) { const i = name.endsWith(".1") ? 1 : name.endsWith(".0") ? 0 : -1; if (i < 0) return head + 0.02; const g = f.joints.graspers[Math.min(i, f.joints.graspers.length - 1)]; return Math.max(project(g.at, o).z, torso) + 0.003; }
    if (name === "back") { const c = Math.cos(rad(v.yaw)); return c >= 0 ? torso - 0.02 * b.H - (up ? 0.03 : 0) : torso + size.rz; }
    if (name === "tail" && (real || (b.recipe.build && up))) return torso - 0.06 * b.H;
    if (name === "tail") return z > torso + size.rx ? z : torso - 0.05 * b.H;
    if (name.startsWith("wing")) return name === "wing0" && !up ? torso + size.rx * 1.2 : torso - 0.05 * b.H;
    return z;
  };
  const out = [...m].map(([name, pieces]) => ({ name, pieces: pieces.sort((a, c) => Number(!!c.behind) - Number(!!a.behind) || Number(far.has(c)) - Number(far.has(a)) || a.part.layer - c.part.layer || (a.part.what === "hat" ? 1 : 0) - (c.part.what === "hat" ? 1 : 0)), z: rank(name, pieces) })).sort((a, c) => a.z - c.z);
  // everything is laid over one another by now. (styles/figure/late.ts sorts a back once more by the depth of its pieces: they say what was settled here)
  if (real) { const mid = project(f.bones[`s${Math.floor(b.spine.n / 2)}`].p, v).z; for (const g of out) for (const p of g.pieces) p.z = g.name === "head" ? 0 : g.name === "torso" ? mid : /^(?:arm|held)/.test(g.name) ? mid + (g.z > torso ? 1 : -1) : p.z; }
  return out;
}
/** the box round everything drawn, in the picture's units */
export function boundsOf(gs: readonly Group[]): { x0: number; y0: number; x1: number; y1: number } {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const g of gs) for (const p of g.pieces) for (const q of p.polys) for (const [x, y] of q) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y); }
  return b;
}
const inside = (q: readonly P2[], x: number, y: number) => { let s = 0; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c > 1e-12) { if (s < 0) return false; s = 1; } else if (c < -1e-12) { if (s > 0) return false; s = -1; } } return true; };
export const covers = (p: Piece, x: number, y: number) => p.polys.some((q) => q.length > 2 && inside(q, x, y));
/** how far a point is outside a convex outline (below 0: inside) */
function away(q: readonly P2[], x: number, y: number): number {
  let d = Infinity; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], ex = b[0] - a[0], ey = b[1] - a[1], wx = x - a[0], wy = y - a[1], t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1)); d = Math.min(d, Math.hypot(wx - ex * t, wy - ey * t)); }
  return inside(q, x, y) ? -d : d;
}
/**
 * Convex pieces melted into one closed outline (or several, holes included: draw them with the even-odd rule). `blend`
 * is how softly they run into one another and `grow` how far outside them the line goes, both in body units; `cells` is
 * how finely the longer side is sampled. For ink, stitches, cut paper; plain fills do not need it.
 */
export function outlineOf(polys: readonly P2[][], o: { blend?: number; grow?: number; cells?: number } = {}): P2[][] {
  const ps = polys.filter((q) => q.length > 2); if (!ps.length) return [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const boxes = ps.map((q) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const [x, y] of q) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); } x0 = Math.min(x0, a); y0 = Math.min(y0, b); x1 = Math.max(x1, c); y1 = Math.max(y1, d); return [a, b, c, d]; });
  const k = o.blend ?? 0, grow = o.grow ?? 0, cell = Math.max(x1 - x0, y1 - y0) / (o.cells ?? 56) || 1e-3, pad = grow + k + cell * 2; x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
  const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1, v = new Float64Array(nx * ny), far = k * 1.5 + grow + cell * 2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * cell, y = y0 + j * cell; let d = far;
    for (let q = 0; q < ps.length; q++) { const b = boxes[q]; if (x < b[0] - far || x > b[2] + far || y < b[1] - far || y > b[3] + far) continue; const e = away(ps[q], x, y); if (k > 0) { const h = clamp(0.5 + (0.5 * (d - e)) / k); d = mix(d, e, h) - k * h * (1 - h) * 0.6; } else d = Math.min(d, e); }
    v[j * nx + i] = d - grow;
  }
  // walk the zero line through the grid
  const next = new Map<number, { to: number; p: P2 }>(), edge = (i: number, j: number, s: number): { id: number; p: P2 } => {
    const [a, b, dx, dy] = s === 0 ? [j * nx + i, j * nx + i + 1, 1, 0] : s === 1 ? [j * nx + i + 1, (j + 1) * nx + i + 1, 0, 1] : s === 2 ? [(j + 1) * nx + i, (j + 1) * nx + i + 1, 1, 0] : [j * nx + i, (j + 1) * nx + i, 0, 1];
    const t = v[a] / (v[a] - v[b]), ox = s === 1 ? 1 : 0, oy = s === 2 ? 1 : 0; return { id: (dx ? 0 : nx * ny) + a, p: [x0 + (i + ox + dx * t) * cell, y0 + (j + oy + dy * t) * cell] };
  };
  const WALK: Record<number, [number, number][]> = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { const c = (v[j * nx + i] < 0 ? 1 : 0) | (v[j * nx + i + 1] < 0 ? 2 : 0) | (v[(j + 1) * nx + i + 1] < 0 ? 4 : 0) | (v[(j + 1) * nx + i] < 0 ? 8 : 0); for (const [a, b] of WALK[c] ?? []) { const A = edge(i, j, a), B = edge(i, j, b); next.set(A.id, { to: B.id, p: A.p }); } }
  const out: P2[][] = []; while (next.size) { const start = next.keys().next().value!; let id = start; const line: P2[] = []; for (;;) { const q = next.get(id); if (!q) break; line.push(q.p); next.delete(id); id = q.to; if (id === start) break; } if (line.length > 3) out.push(line); }
  return out;
}
/** points as an SVG path, `k` pixels to the body's unit; `soft` draws curves through them */
export function pathOf(line: readonly P2[], k = 1, soft = false, closed = true): string {
  const n = (v: number) => (v * k).toFixed(1); if (!line.length) return "";
  if (!soft || line.length < 4) return line.map((p, i) => `${i ? "L" : "M"}${n(p[0])} ${n(p[1])}`).join("") + (closed ? "Z" : "");
  const N = line.length, at2 = (i: number) => line[closed ? (i + N) % N : clamp(i, 0, N - 1)]; let s = `M${n(line[0][0])} ${n(line[0][1])}`;
  for (let i = 0; i < (closed ? N : N - 1); i++) { const a = at2(i - 1), b = at2(i), c = at2(i + 1), d = at2(i + 2); s += `C${n(b[0] + (c[0] - a[0]) / 6)} ${n(b[1] + (c[1] - a[1]) / 6)} ${n(c[0] - (d[0] - b[0]) / 6)} ${n(c[1] - (d[1] - b[1]) / 6)} ${n(c[0])} ${n(c[1])}`; }
  return s + (closed ? "Z" : "");
}
