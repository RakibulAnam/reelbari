import * as THREE from "three";
import type { Body, Frame, P3 } from "../recipe";
import { FLOOR } from "../stage/catalog";
import { GROWNUP } from "../recipe/act";
import type { ActorNow } from "../stage/play";
import type { Travel } from "../stage/travel";
import type { SceneTimeline } from "../schema";
import { shade } from "../place/light";
import { Bench } from "./cast3";
import type { Look3 } from "./look3";
import { footNow, plant } from "./seats3";
import { depthAt } from "./space3";

/**
 * MOMENTS that need the drawn bodies themselves, not only their places on the stage: a cup that flies out of a hand, the
 * tea on its way to somebody's shirt, a quilt over whoever lies under it, the vehicle that waits where people got off.
 */
type V3 = THREE.Vector3;
/** somebody as they are drawn in this picture */
export type Solved3 = { a: ActorNow; f: Frame; k: number; inner: THREE.Object3D; outer: THREE.Object3D };
const soft = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
/** a point of a body, in the scene */
export const inScene = (s: Solved3, p: readonly number[]): V3 => { s.outer.updateMatrixWorld(true); return new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(s.inner.matrixWorld); };

type Act = { t: number; kind: string; who?: string; to?: string; thing?: string };
type Shot = { actions?: Act[]; wears?: { t: number; who: string; kind: string; on?: boolean }[]; steps?: { t: number; d: number; who: string; do: string; target?: string; part?: string }[]; travel?: Travel; set?: number };
/** a cup dropped just before somebody's clothes are stained: who spilled it, over whom, and how many frames ago */
export function spillNow(shot: unknown, frame: number, dur: number): { by: string; on: string; thing: string; age: number } | null {
  const s = shot as Shot; for (const a of s.actions ?? []) { if (a.kind !== "drop" || !a.who || !a.thing) continue; const w = s.wears?.find((x) => x.kind === "stain" && x.on && x.t >= a.t - 0.02 && x.t < a.t + 0.2); if (w && w.who !== a.who) return { by: a.who, on: w.who, thing: a.thing, age: frame - a.t * dur }; } return null;
}
/** whoever trips: pitched forward over one foot, the other behind in the air, arms thrown out, then up again */
export function stumbled(a: ActorNow, age: number): ActorNow {
  const k = soft((age + 9) / 7) * (1 - soft((age - 12) / 16)); if (k <= 0.01) return a; const p = a.pose, m = (x: number, y: number) => x + (y - x) * k, q = (u: [number, number], v: [number, number]): [number, number] => [m(u[0], v[0]), m(u[1], v[1])];
  return { ...a, pose: { ...p, lean: m(p.lean, 34), head: m(p.head, -16), armN: q(p.armN, [72, 88]), armF: q(p.armF, [96, 112]), legN: q(p.legN, [40, 4]), legF: q(p.legF, [-46, -74]) } };
}
/** the tea on its way: a tongue of drops from the hand to the chest, thick in front, thinning out behind */
export function splashOf(look: Look3, from: V3, to: V3, age: number): THREE.Object3D | null {
  const T = 9; if (age < 0 || age > T + 8) return null; const b = new Bench(look), m = b.on("gloss"), up = 0.55 + from.distanceTo(to) * 0.14, P = (u: number): V3 => from.clone().lerp(to, u).setY(from.y + (to.y - from.y) * u + Math.sin(Math.PI * u) * up); let n = 0;
  for (let i = 0; i < 18; i++) { const u = (age + 2.5 - i * 0.42) / T; if (u < 0 || u > 1) continue; const p = P(u), q = P(Math.max(0, u - 0.06)), r = 0.19 - i * 0.008; n++; m.stick([p.x, p.y, p.z], [q.x, q.y, q.z], r, i % 3 === 1 ? "#a4622f" : "#7a431f"); if (i % 4 === 1) m.ball(r * 0.6, "#7a431f", p.x + 0.2 * (i % 8 === 1 ? 1 : -1), p.y + 0.28 - i * 0.012, p.z + 0.1); }
  return n ? b.build({ size: 0.8, kind: "small", seed: 6 }) : null;
}

/** whose hand something has just left, and what it was doing there: that arm sinks slowly, as if nobody had told it */
export function emptied(shot: unknown, who: string, frame: number, dur: number): { target: string; k: number } | null {
  const s = shot as Shot; for (const a of s.actions ?? []) { if (a.kind !== "drop" || a.who !== who) continue; const age = frame - a.t * dur; if (age < 0 || age > 34) continue; const h = s.steps?.find((x) => x.who === who && x.do === "hold" && x.target?.startsWith("self.") && x.part !== "graspers" && x.t <= a.t && x.t + x.d >= a.t - 0.02); if (h) return { target: h.target!, k: 1 - soft((age - 6) / 28) }; } return null;
}

/** the vehicle people came on waits where they got off, for as long as the story stays there: which, and on which side there is room */
export function parkedHere(t: SceneTimeline, index: number, xs: readonly number[]): { tr: Travel; x: number; y: number } | null {
  const shots = (t.staging?.shots ?? []) as Shot[], here = shots[index]; if (!here || here.travel) return null; let i = index; while (i > 0 && !shots[i - 1].travel && shots[i - 1].set === here.set) i--;
  const tr = i > 0 ? shots[i - 1].travel : undefined; if (!tr || tr.told || !/^(?:rickshaw|cycle|bicycle|cng|car)$/.test(tr.carrier)) return null;
  // the side with fewer people on it, the same one in every shot of the place
  const first = Object.values((shots[i] as { actors?: Record<string, { at?: string }[]> }).actors ?? {}).map((l) => Number(/^@(\d+)/.exec(l.find((k) => k.at)?.at ?? "")?.[1] ?? 540)), all = first.length ? first : xs, x = all.filter((v) => v < 400).length <= all.filter((v) => v > 680).length ? 250 : 830; return { tr, x, y: FLOOR + 96 };
}

/** a quilt over somebody in bed: from the chest to the foot of the bed, up over the legs, down over the side we see */
export function quilted(look: Look3, s: Solved3, bed: { y: number; x0: number; x1: number; z0: number; z1: number }, col: string): THREE.Mesh {
  const b = s.f.body, pt = (id: string) => inScene(s, s.f.bones[id]?.p ?? s.f.bones.s0.p), legs = b.limbs.filter((l) => l.use === "leg"), g0 = b.girth(0.4), worn = b.parts.reduce((m, p) => (p.what === "garment" && p.shape.kind === "loft" ? Math.max(m, ...p.shape.rings.map((r) => r.rz + Math.abs(r.cz ?? 0))) : m), g0.rz), g = { rz: worn }, chest = pt(`s${Math.max(1, b.spine.n - 1)}`), hip = pt("s0"), D = Math.sign(hip.x - chest.x) || 1, line: { p: V3; r: number }[][] = [[{ p: chest, r: g.rz * s.k }, { p: hip, r: g.rz * s.k }]];
  for (const l of legs) line.push([{ p: hip, r: l.r0 * s.k }, { p: pt(`${l.id}.1`), r: l.r0 * s.k }, { p: pt(`${l.id}.e`), r: l.end * s.k * 1.1 }]);
  // (what is worn hangs round the legs too: the quilt goes over that)
  const mid = pt(`${legs[0]?.id}.e`).add(pt(`${legs[1]?.id ?? legs[0]?.id}.e`)).multiplyScalar(0.5); line.push([{ p: hip, r: worn * s.k }, { p: mid, r: worn * s.k * 0.9 }]);
  const top = (x: number, z: number): number => { let h = bed.y + 0.05; for (const l of line) for (let i = 0; i < l.length - 1; i++) { const A = l[i], B = l[i + 1], u = Math.max(0, Math.min(1, (x - A.p.x) / (B.p.x - A.p.x || 1e-6))), r = A.r + (B.r - A.r) * u, y = A.p.y + (B.p.y - A.p.y) * u + r + 0.07, cz = A.p.z + (B.p.z - A.p.z) * u, off = Math.abs(x - (A.p.x + (B.p.x - A.p.x) * u)); h = Math.max(h, bed.y + 0.05 + (y - bed.y) * Math.exp(-(((z - cz) / (r * 1.9 + 0.1)) ** 2) * 0.8) * Math.exp(-((off / 0.4) ** 2))); } return h; };
  const x0 = chest.x + D * 0.02 * s.k * b.H, x1 = D > 0 ? bed.x1 : bed.x0, NX = 26, NZ = 16, P: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color(), base = look.tint(col, "cloth"), hem = look.tint(shade(col, 0.45), "cloth"), dot = look.tint(shade(col, 0.22), "cloth");
  for (let j = 0; j <= NZ + 4; j++) for (let i = 0; i <= NX; i++) {
    const u = i / NX, x = x0 + (x1 - x0) * u, v = Math.min(1, j / NZ), z = bed.z0 + (bed.z1 + 0.06 - bed.z0) * v, over = Math.max(0, j - NZ), fold = Math.sin(u * 17) * 0.05 * over / 4; let y = top(x, z); if (over) y -= over * 0.15 + 0.02 * Math.sin(u * 9); const roll = i === 0 ? -0.07 : i === 1 ? 0.05 : 0;
    P.push(x, y + roll, z + (over ? 0.06 + fold : 0)); c.set(i < 3 ? hem : (Math.floor(i / 3) + Math.floor(j / 3)) % 2 ? base : dot); C.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < NZ + 4; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, q = a + NX + 1; if (D > 0) I.push(a, q, a + 1, a + 1, q, q + 1); else I.push(a, a + 1, q, a + 1, q + 1, q); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute("color", new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
  const m = new THREE.Mesh(look.finish(geo, { size: 1, kind: "part", seed: 8 }), look.material("matte")); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.userData.top = top; return m;
}
/** under a quilt the legs lie straight, close together, and what is worn lies flat round them */
export function tucked(s: Solved3): void {
  const b = s.f.body, slim = (v: P3): P3 => [v[0] * 0.5, v[1] * 0.5, v[2] * 0.5], dir = Math.sign(s.f.bones["leg0.e"]?.p[2] ?? 1) || 1;
  for (const l of b.limbs) if (l.use === "leg" && l.seg.length === 2 && s.f.bones[`${l.id}.0`]) { const r = s.f.bones[`${l.id}.0`]; s.f.bones[`${l.id}.0`] = { ...r, p: [r.p[0] * 0.8, r.p[1], r.p[2]] }; plant(s.f, l.id, [r.p[0] * 0.7, r.p[1] - 0.01 * b.H, r.p[2] + dir * (l.seg[0] + l.seg[1]) * 0.985], [0, 1, 0]); }
  // the hem of what they wear lies flat round the legs under there
  const h0 = s.f.bones.s0, feet = b.limbs.filter((l) => l.use === "leg").map((l) => s.f.bones[`${l.id}.e`].p), to = [0, 1, 2].map((i) => feet.reduce((n, p) => n + p[i], 0) / Math.max(1, feet.length) - h0.p[i]), long = Math.hypot(...to) || 1;
  for (let i = 0; i < 4; i++) if (s.f.bones[`k${i}`]) { const u = Math.min(1, (i * b.skirt.len) / 4 / long) , y = to.map((v) => v / long) as unknown as P3; s.f.bones[`k${i}`] = { p: [h0.p[0] + to[0] * u, h0.p[1] + to[1] * u - 0.03 * b.H, h0.p[2] + to[2] * u], x: slim(h0.x), y, z: slim(h0.z) }; }
}
/** the hands of somebody under a quilt lie on it, over the belly */
export function handsOn(s: Solved3, top: (x: number, z: number) => number): void {
  const b = s.f.body, hip = inScene(s, s.f.bones.s0.p), chest = inScene(s, s.f.bones[`s${Math.max(1, b.spine.n - 1)}`].p);
  const back = s.inner.matrixWorld.clone().invert();
  for (const l of b.limbs) { if (l.use !== "arm" || l.seg.length !== 2 || !footNow(s.f, l.id)) continue; const z = hip.z + l.side * 0.0 + (l.side * Math.sign(hip.x - chest.x) > 0 ? 0.2 : -0.12), x = chest.x + (hip.x - chest.x) * (0.62 + 0.2 * (l.side > 0 ? 1 : 0)), q = new THREE.Vector3(x, top(x, z) + l.end * s.k * 0.45, z).applyMatrix4(back); plant(s.f, l.id, [q.x, q.y, q.z], [l.side, 0.4, 0]); }
}
export const parkedDepth = (y: number) => depthAt(y);

/** legs too short for the vehicle's pedals: the bracket is built higher and its crank smaller, until the lowest pedal is within a (clay) leg */
export function pedalsFor(b: Body, a: ActorNow): { up: number; r: number; phase: number; at: (rests: [P3, P3]) => [P3, P3] } {
  const r = a.ride!, c = r.crank!, k = (a.tall && a.tall > 0 ? a.tall : 1) / GROWNUP, one = (c.r * k) / 28, leg = b.limbs.find((l) => l.use === "leg" && l.seg.length === 2), long = leg ? (leg.seg[0] + leg.seg[1]) * 1.55 : 9;
  const up = Math.round(Math.max(0, Math.min(66, (Math.hypot(c.x * k, (c.y + c.r) * k + b.spine.seg * 0.2) - long) / one)) / 6) * 6, small = 1 - up / 150;
  return { up, r: small, phase: r.phase, at: ([p, q]) => { const m = [0, 1, 2].map((i) => (p[i] + q[i]) / 2), f = (v: P3): P3 => [v[0], m[1] + (v[1] - m[1]) * small + up * one, m[2] + (v[2] - m[2]) * small]; return [f(p), f(q)]; } };
}

/** the place without the parked things of its own: the riders' own vehicle stands there now */
export const unparked = <T extends { layers: { items: { part: string }[] }[] } | null | undefined>(plan: T): T => (plan ? { ...plan, layers: plan.layers.map((l) => ({ ...l, items: l.items.filter((i) => !/bicycle|parked/.test(i.part)) })) } : plan);

/** a woven mat on the floor with a bolster; a dish of boiled eggs, one of them eaten, when the story puts eggs there */
export function matForm(look: Look3, eggs: boolean): THREE.Object3D {
  const b = new Bench(look), m = b.on(), c = "#e3bd6c"; for (let i = 0; i < 13; i++) m.box(0.36, 0.07, 2.3, i % 4 === 1 ? "#c0392b" : i % 4 === 3 ? "#2e8b57" : c, -2.35 + i * 0.39, 0, 0); for (const z of [-1.12, 1.12]) m.box(5.1, 0.085, 0.13, "#b98a3c", 0, 0, z);
  m.stick([-2, 0.32, -0.7], [-2, 0.32, 0.5], 0.26, "#d9573a"); for (const z of [-0.72, 0.52]) m.ball(0.14, "#f0b52a", -2, 0.32, z);
  if (eggs) { m.ball(0.52, "#dfe6ee", 1.55, 0.13, 0.62, { sy: 0.16 }); for (const [x, z] of [[1.36, 0.6], [1.68, 0.5], [1.6, 0.8]]) m.ball(0.15, "#fffaf0", x, 0.29, z, { sy: 1.2 }); for (const [x, z] of [[0.86, 0.86], [1.02, 1], [0.72, 1.02]]) m.ball(0.09, "#fff3dc", x, 0.1, z, { sy: 0.4 }); }
  return b.build({ size: 0.8, seed: 12 });
}
/** a quilt that is seen against what they wear: warm over cool clothes, cool over warm ones */
export const quiltFor = (b: Body): string => { const c = b.parts.find((p) => p.what === "garment")?.color ?? "#3f7fbf"; return parseInt(c.slice(1, 3), 16) > parseInt(c.slice(5, 7), 16) + 30 ? "#2f7f86" : "#cf5f3c"; };
/** stout people need more floor than the stage gives two heads: neighbours who are doing nothing to each other stand clear of each other's arms */
export function elbowRoom(l: readonly ActorNow[], half: (a: ActorNow) => number, busy: (a: ActorNow) => boolean): ActorNow[] {
  const at = l.map((a) => ({ a, h: a.layer === "floor" && !a.lift && !a.thingPx && !a.spot.includes(".") && !a.spot.startsWith("off") && !busy(a) ? half(a) : 0, k: a.walking ? Math.max(0, Math.min(1, (Math.abs(a.moveT - 0.5) - 0.35) / 0.15)) : 1, dx: 0 })).filter((q) => q.h > 0).sort((p, q) => p.a.x - q.a.x);
  for (let n = 0; n < 3; n++) for (let i = 0; i + 1 < at.length; i++) { const p = at[i], q = at[i + 1], w = Math.min(p.k, q.k), more = Math.min(110, p.h + q.h + 16 - (q.a.x + q.dx - p.a.x - p.dx)) * w; if (more <= 0 || Math.abs(p.a.y - q.a.y) > 240) continue; const left = Math.max(0, Math.min(more / 2, p.a.x + p.dx - p.h * 0.9)), right = Math.max(0, Math.min(more - left, 1080 - q.h * 0.9 - q.a.x - q.dx)); p.dx -= left; q.dx += right; }
  const by = new Map(at.map((q) => [q.a.who, q.dx])); return l.map((a) => (by.get(a.who) ? { ...a, x: a.x + by.get(a.who)! } : a));
}
