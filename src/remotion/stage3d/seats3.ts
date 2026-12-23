import * as THREE from "three";
import { along, bend, clamp, dist, moved, scaled, sub, type Frame, type P3 } from "../recipe";

/**
 * WHERE A BODY MEETS WHAT IT IS ON. The 2D stage says "on the bench" in stage pixels of a flat bench; a bench in the
 * round has a top at a depth. So a plumb line is dropped on the very form that is drawn, and whoever sits, stands or
 * climbs there is put on what it hits: nobody sinks into a cushion or stands on air, whatever the piece is.
 */
const plumb = new THREE.Raycaster(), DOWN = new THREE.Vector3(0, -1, 0), P = new THREE.Vector3();
/** the highest drawn surface under (x, z), looking down from height `from`, no further than `to`; null: nothing there */
export function topAt(o: THREE.Object3D | THREE.Object3D[], x: number, z: number, from: number, to: number): number | null {
  const l = Array.isArray(o) ? o : [o]; for (const q of l) q.updateWorldMatrix(true, true);
  plumb.set(P.set(x, from, z), DOWN); plumb.near = 0; plumb.far = Math.max(0.01, from - to); const h = plumb.intersectObjects(l, true).find((q) => (q.object as THREE.Mesh).isMesh); return h ? h.point.y : null;
}
/** sets a leg's foot (or a paw) down at a point of the body's space: a step that is higher than the other foot's, the rim of a tank */
export function plant(f: Frame, id: string, to: P3, pole: P3 = [0, 0.2, 1], most = 1.25): void {
  const l = f.body.limbs.find((q) => q.id === id), r = f.bones[`${id}.0`]?.p, e = f.bones[`${id}.e`]; if (!l || l.seg.length !== 2 || !r || !e) return;
  const [a, b] = l.seg, long = clamp(dist(r, to) / ((a + b) * 0.98), 1, most), q = bend(r, to, a * long, b * long, pole), bone = (p: P3, d: P3) => (long > 1 ? scaled(along(p, d, [0, 0, 1]), 1, long, 1) : along(p, d, [0, 0, 1]));
  f.bones[`${id}.0`] = bone(r, sub(q.mid, r)); f.bones[`${id}.1`] = bone(q.mid, sub(q.end, q.mid)); f.bones[`${id}.e`] = moved(e, q.end);
}
export const footNow = (f: Frame, id: string): P3 | null => f.bones[`${id}.e`]?.p ?? null;
