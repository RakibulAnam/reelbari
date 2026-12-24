import * as THREE from "three";
import { bodyOf, unitPx, type Body, type Frame, type P3, type Recipe, type Xf } from "../recipe";
import type { ActorNow, Play } from "../stage/play";
import { footNow, plant } from "./seats3";
import type { Solved3 } from "./moments3";

/**
 * HANDS THAT DO SOMETHING TOGETHER, on the drawn bodies: a folded shirt or a plate lies on both forearms, a receiver is
 * at its owner's ear whether they stand or lie, two people who hug kneel to each other's height and stop where they touch.
 */
type Touch = Play["touch"][string] | undefined;
const soft = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, k: number) => a + (b - a) * k;
const on = (x: Xf, v: P3): P3 => [0, 1, 2].map((i) => x.p[i] + x.x[i] * v[0] + x.y[i] * v[1] + x.z[i] * v[2]) as P3;
const arms = (b: Body, f: Frame) => b.limbs.filter((l) => l.use === "arm" && l.seg.length === 2 && !!footNow(f, l.id));
/** how wide a chest is as every look draws it: a stout one is let in to its sleeves */
export const chestOf = (b: Body): number => Math.min(b.girth(0.5).rx, 1.42 * b.head.rx);

// ───────────── carried on both arms ─────────────
/** a flat thing `w` body units wide before the belly, both hands under its edges; returns where it lies. A hand that is busy elsewhere (a tear wiped) lets go of its own side only */
export function carry(f: Frame, w: number, touch: Touch, /** how much lower the one it goes to has their hands, body units */ lower = 0): Xf | null {
  const b = f.body, l = arms(b, f); if (b.form !== "upright" || b.head.onBody || l.length < 2 || f.joints.graspers[0]?.by !== "hand") return null;
  const S = f.bones.s1 ?? f.bones.s0, c = f.joints.contacts.belly.at, k = touch?.k ?? 0, self = !!touch?.target?.startsWith("self."), out = !self && touch ? k : 0, r = l[0].end;
  // its near edge a palm off the belly, a little lower than the elbows; it goes forward and up when it is handed over
  const d = [0, 1, 2].map((i) => c[i] - S.p[i]), fwd = (d[0] * S.z[0] + d[1] * S.z[1] + d[2] * S.z[2]) * Math.min(1, chestOf(b) / b.girth(0.5).rx) /* (as far out as a stout belly is drawn, not as the recipe has it) */, mid: P3 = [S.p[0], c[1] + b.H * (0.005 + 0.06 * out * (lower > 0 ? 0 : 1)) - lower * out, 0]; mid[2] = S.p[2] + fwd * S.z[2] + w * 0.36 + r * 0.6 + b.H * 0.13 * out;
  // the whole of it turns towards whoever sees it: up at the back
  const x: Xf = { p: mid, x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
  const off: P3 = [0, 0, 0]; let n = 0;
  for (const q of l) { const busy = self && (touch?.part === "grasper2" ? l.indexOf(q) === 1 : l.indexOf(q) === 0) ? k : 0, e = footNow(f, q.id)!, to: P3 = [q.side * w * 0.43, mid[1] - r * 0.15, mid[2] - w * 0.04 + r * 0.3]; plant(f, q.id, [0, 1, 2].map((i) => mix(to[i], e[i], busy)) as P3, [q.side * 0.9, -1, -0.5], 1.35); if (busy < 0.02) { const g = footNow(f, q.id)!; n++; for (const i of [1, 2]) off[i] += g[i] - to[i]; } }
  // short arms: it lies where the hands got to, never in the air before them
  if (n) for (const i of [1, 2]) x.p[i] += off[i] / n; return x;
}

// ───────────── at one's own ear ─────────────
/** a receiver lies along the cheek of the side we see, the fist round its middle; it goes wherever the head goes */
export function atEar(f: Frame, k: number, yaw: number): Xf | null {
  const b = f.body, h = b.head, H = f.bones.head, l = arms(b, f)[0]; if (!l || !H || h.onBody) return null;
  void yaw; const s = l.side, ear = on(H, [s * h.rx * 1.12, -h.h * 0.1, h.rz * 0.42]), e = footNow(f, l.id)!, to = ear.map((v, i) => mix(e[i], v, k)) as P3;
  plant(f, l.id, to, [s * 0.9, -1, 0.1], 1.4); return { p: to, x: H.x.map((v) => v * s) as P3, y: H.y, z: H.z.map((v) => v * s) as P3 };
}

// ───────────── a hug ─────────────
export type Hug = { with: string; k: number; low: boolean };
/** who has both arms round whom, and how far they are into it */
export function hugsOf(touch: Play["touch"] | undefined, l: readonly ActorNow[]): Map<string, Hug> {
  const out = new Map<string, Hug>(); for (const a of l) { const t = touch?.[a.who], o = t?.part === "graspers" && t.target?.endsWith(".back") ? l.find((q) => q.who !== a.who && t.target === `${q.who}.back`) : undefined; if (!t || !o || out.has(a.who) || a.ride || o.ride) continue; const k = soft(Math.max(t.k ?? 0, touch?.[o.who]?.k ?? 0)); if (k < 0.01) continue; out.set(a.who, { with: o.who, k, low: false }); out.set(o.who, { with: a.who, k, low: false }); }
  return out;
}
/** they stand where their chests meet; whoever is much taller goes down on a knee with a straight back, nobody folds over anybody */
const fore = (a: ActorNow, d: number) => (a.at ? Math.min(36, Math.max(0, a.at.head.x * a.face * (a.face === d ? 1 : 0.6))) : 0);
export function embraced(l: ActorNow[], hugs: Map<string, Hug>, cast: { get: (id: string) => Recipe | undefined }): ActorNow[] {
  if (!hugs.size) return l; const size = (a: ActorNow) => { const r = cast.get(a.who); if (!r) return null; const b = bodyOf(r), u = unitPx(a, b); return { b, tall: b.H * u, chest: chestOf(b) * u, head: b.head.rx * u, deep: Math.min(b.girth(0.5).rz, 1.12 * b.head.rx) * u }; };
  return l.map((a) => {
    const h = hugs.get(a.who), o = h && l.find((q) => q.who === h.with), A = size(a), B = o ? size(o) : null; if (!h || !o || !A || !B || A.b.form !== "upright" || B.b.form !== "upright") return a;
    const d = o.x > a.x || (o.x === a.x && a.who < o.who) ? 1 : -1, stands = a.pose.hip > 150, low = stands && B.tall < A.tall * 0.86, gap = Math.max((A.head + B.head) * 1.24 + fore(a, d) + fore(o, -d) /* (hair and cheeks with them, and as far as a bent back carries the head forward: the two faces are side by side, not one before the other) */, (A.chest + B.chest) * 0.62 + (A.deep + B.deep) * 0.5) * 0.98 + (low || (B.tall > A.tall && A.tall < B.tall * 0.86 && o.pose.hip > 120) ? 0.045 * Math.max(A.tall, B.tall) : 0) /* (a lap and a skirt spread out round a knee) */, mid = (a.x + o.x) / 2, k = h.k, p = a.pose; h.low = low;
    const q = (u: readonly [number, number], v: readonly [number, number]): [number, number] => [mix(u[0], v[0], k), mix(u[1], v[1], k)];
    return { ...a, x: mix(a.x, mid - (d * gap) / 2, k), y: mix(a.y, (a.y + o.y) / 2 + (A.tall < B.tall * 0.86 ? 64 : B.tall < A.tall * 0.86 ? -14 : A.tall < B.tall ? 14 : -6) /* (a small one stands before the lap, not in it) */, k), face: d as 1 | -1, pose: { ...p, lean: mix(p.lean, 3, k), head: mix(p.head, 4, k), armN: q(p.armN, [40, 60]), armF: q(p.armF, [40, 60]), ...(low ? { legN: q(p.legN, [84, 2]), legF: q(p.legF, [6, -86]), hip: mix(p.hip, 128, k) } : stands ? { legN: q(p.legN, [4, 0]), legF: q(p.legF, [-5, 0]), hip: mix(p.hip, 224, k) } : {}) } };
  });
}
/** both hands flat on the other one's back, elbows bent; called when both bodies are where they are drawn */
export function armsRound(s: Solved3, w: Solved3, k: number): void {
  const b = w.f.body, me = s.f.body, L = arms(me, s.f); s.outer.updateMatrixWorld(true); w.outer.updateMatrixWorld(true); const back = s.inner.matrixWorld.clone().invert(), rx = chestOf(b), rz = Math.min(b.girth(0.55).rz, 1.12 * b.head.rx);
  // as high on them as one's own chest, but never higher than the shoulder blades or lower than the waist
  const chest = new THREE.Vector3(...(s.f.bones.s2 ?? s.f.bones.s0).p).applyMatrix4(s.inner.matrixWorld).y, n = b.spine.n, lowY = new THREE.Vector3(...(w.f.bones.s1 ?? w.f.bones.s0).p).applyMatrix4(w.inner.matrixWorld).y, topY = lowY + b.spine.seg * (n - 1.25) * w.k, up = Math.max(0, Math.min(1, (chest - lowY) / Math.max(0.01, topY - lowY)));
  const S = w.f.bones.s1 ?? w.f.bones.s0, root = new THREE.Vector3(...s.f.bones.s1.p).applyMatrix4(s.inner.matrixWorld);
  L.forEach((l, i) => {
    // each arm goes round the side of them that is on its own side
    const side = [-1, 1].map((q) => new THREE.Vector3(...on(S, [q * rx * 0.6, b.spine.seg * (n - 1.25) * up + (i ? 0.05 : -0.03) * b.H, -rz * 0.7])).applyMatrix4(w.inner.matrixWorld)), arm = new THREE.Vector3(...s.f.bones[`${l.id}.0`].p).applyMatrix4(s.inner.matrixWorld), near = arm.z > root.z;
    side.sort((p, q) => q.z - p.z); const to = (near ? side[0] : side[1]).applyMatrix4(back), e = footNow(s.f, l.id)!; plant(s.f, l.id, [mix(e[0], to.x, k), mix(e[1], to.y, k), mix(e[2], to.z, k)], [l.side * 1, -0.5, 0.35], 1.18);
  });
}
