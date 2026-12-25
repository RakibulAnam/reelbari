import * as THREE from "three";
import type { solve } from "../recipe/solve";
import type { LinkNow } from "../stage/bind";
import { plant } from "./seats3";

/**
 * WHOEVER IS CARRIED, IN THE ROOM. The bind works in the flat picture (stage/bind.ts): turned into the room, its few pixels to the
 * side leave the carried one floating beside the carrier. Here they sit where the carrier's own body is, as it is drawn and turned:
 * on the back, on the shoulders or across the arms; then the arms of both hold on.
 */
type One = { a: { who: string }; f: ReturnType<typeof solve>; k: number; n: { outer: THREE.Object3D; inner: THREE.Object3D; fig: { pose(f: ReturnType<typeof solve>): void } } };
type P = [number, number, number];
export function onCarriers(all: readonly One[], links: LinkNow) {
  for (const r of all) {
    const L = links.bodies[r.a.who]; if (!L?.on || !(L.w > 0.5) || !/^(?:piggyback|shoulder_ride|cradle_carry|carry)$/.test(String(L.by))) continue;
    const c = all.find((q) => q.a.who === L.on), team = Object.entries(links.bodies).filter(([w, b]) => w !== r.a.who && b.by === L.by && !b.on).length; if (!c || team > 1 || c.f.body.form !== "upright" || r.f.body.form !== "upright") continue;
    const B = c.f.body, R = r.f.body, arm = (s: One) => s.f.body.limbs.filter((l) => l.use === "arm" && l.seg.length === 2 && s.f.bones[`${l.id}.0`]), legs = R.limbs.filter((l) => l.use === "leg" && l.seg.length === 2 && r.f.bones[`${l.id}.0`]);
    const chest = c.f.bones[`s${B.spine.n - 1}`].p, belly = c.f.bones[`s${Math.floor(B.spine.n / 2)}`].p, top = Math.max(...arm(c).map((l) => c.f.bones[`${l.id}.0`].p[1])), g = B.girth(0.6), q = R.girth(0.2), s = r.k / c.k, by = String(L.by), across = by === "cradle_carry" || by === "carry";
    // where their hips go, in the carrier's own space (z is forward)
    const seat: P = by === "piggyback" ? [belly[0], belly[1] + 0.02 * B.H, belly[2] - g.rz - q.rz * s * 0.85] : by === "shoulder_ride" ? [chest[0], top + q.rz * s * 0.55, chest[2] - g.rz * 0.35] : [belly[0], (belly[1] + chest[1]) / 2, belly[2] + g.rz + q.rz * s * 0.9];
    const sign = Math.sign(c.n.outer.scale.x) || 1; r.n.outer.scale.set(Math.abs(r.n.outer.scale.x) * sign, r.n.outer.scale.y, r.n.outer.scale.z); r.n.outer.rotation.copy(c.n.outer.rotation); r.n.inner.rotation.copy(c.n.inner.rotation); if (across) r.n.inner.rotation.y += Math.PI / 2;
    // the thighs go round the waist or the neck, the shins hang down
    for (const l of legs) { const h = r.f.bones[`${l.id}.0`].p, wide = across ? 0 : (by === "piggyback" ? g.rx / s : 0.09 * R.H) * 0.95 + l.end * 0.5, long = l.seg[0]; plant(r.f, l.id, across ? [h[0], h[1] - l.seg[1] * 0.8, h[2] + long * 0.86] : [l.side * wide, h[1] - l.seg[1] * (by === "piggyback" ? 0.72 : 0.95), h[2] + long * 0.8], [l.side * 0.3, 0.6, 1], 1.1); }
    const put = () => { c.n.outer.updateMatrixWorld(true); r.n.outer.updateMatrixWorld(true); const to = new THREE.Vector3(...seat).applyMatrix4(c.n.inner.matrixWorld), now = new THREE.Vector3(...r.f.bones.s0.p).applyMatrix4(r.n.inner.matrixWorld); r.n.outer.position.add(to.sub(now)); r.n.outer.updateMatrixWorld(true); }; put();
    const hold = (m: One, of: One, l: { id: string; side: number }, at: P, pole: P) => { const v = new THREE.Vector3(...at).applyMatrix4(of.n.inner.matrixWorld).applyMatrix4(m.n.inner.matrixWorld.clone().invert()); plant(m.f, l.id, [v.x, v.y, v.z], [l.side * pole[0], pole[1], pole[2]], 1.15); }, knee = (i: number): P => { const l = legs[i] ?? legs[0], a = r.f.bones[`${l.id}.0`].p, b = r.f.bones[`${l.id}.1`]?.p ?? a; return [a[0] + (b[0] - a[0]) * 0.8, a[1] + (b[1] - a[1]) * 0.8 - 0.03 * R.H, a[2] + (b[2] - a[2]) * 0.8]; };
    const head = c.f.bones.head?.p ?? chest, back = r.f.bones[`s${R.spine.n - 1}`].p, legOn = (side: number) => Math.max(0, legs.findIndex((l) => l.side === side));
    for (const l of arm(r)) if (by === "piggyback") hold(r, c, l, [l.side * 0.05 * B.H, chest[1] + (top - chest[1]) * 0.5, chest[2] + g.rz * 1.05], [0.8, -0.4, 0.2]); else if (by === "shoulder_ride") hold(r, c, l, [l.side * B.head.rx * 0.8, head[1] + B.head.h * 0.35, head[2] + B.head.rz * 0.3], [0.9, 0.2, 0.2]); else if (l.side > 0 === sign > 0) hold(r, c, l, [0, top, chest[2] + g.rz * 0.4], [0.6, -0.4, 0.4]);
    for (const l of arm(c)) if (across) hold(c, r, l, l.side < 0 ? [back[0], back[1], back[2] - q.rz * 0.8] : knee(0), [0.9, -0.6, 0.1]); else hold(c, r, l, by === "piggyback" ? knee(legOn(l.side)) : ((p) => [p[0], p[1] - legs[0].seg[1] * 0.55, p[2] + 0.02] as P)(knee(legOn(l.side))), [0.9, -0.7, -0.2]);
    c.n.fig.pose(c.f); r.n.fig.pose(r.f);
  }
}
