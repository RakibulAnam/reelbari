import * as THREE from "three";
import { FLOOR, H, W } from "../stage/catalog";

/**
 * WHERE THE 2D STAGE STANDS IN 3D, so that every 3D look plays the same staging as the flat styles and every bubble,
 * caption, mark and check that was worked out in stage pixels stays right.
 *
 * The eye looks straight ahead at the height of stage row HORIZON, and the picture is a window shifted down from it (a
 * view camera, so uprights stay upright). A spot on the floor drawn at stage row `y` lies `depthAt(y)` in front of the
 * eye; anything at that depth that is `u` units big is `u * F / depth` stage px big. So `at(x, y, d)` is exactly under
 * the stage point (x, y) whatever `d` is, and `d` only decides what covers what and where shadows fall.
 *
 * Units: 100 stage px on the furniture row (FLOOR + 222) are 1. The stage's camera {s, tx, ty} is only a crop of this
 * picture (`crop`), which is why a far backdrop can be drawn once and moved about like a photograph.
 */
export const HORIZON = 400;
export const F = 3000;
/** the depth of the furniture row, and the eye's height above the floor */
export const D0 = 30;
export const EYE = ((FLOOR + 222 - HORIZON) / F) * D0;
/** the depth of the floor at a stage row (rows near the horizon are held at the far end of the table) */
export const depthAt = (y: number): number => (F * EYE) / Math.max(F * EYE / FAR_END, y - HORIZON);
/** where the floor ends: beyond it there is only the painted backdrop */
export const FAR_END = 60;
export const rowOf = (d: number): number => HORIZON + (F * EYE) / d;
/** the depth of a room's back wall: the row where the 2D stage draws the foot of it */
export const WALL = (F * EYE) / (FLOOR - HORIZON);
/** units to one stage px at a depth */
export const pxAt = (d: number): number => d / F;
/** the point of the world drawn at stage (x, y) at depth d; the eye is at (0, EYE, 0) looking along -z */
export const at = (x: number, y: number, d: number): [number, number, number] => [((x - W / 2) * d) / F, EYE - ((y - HORIZON) * d) / F, -d];
/** puts a group whose own units are 100 stage px (y up, its foot at y 0) at stage (x, y), depth d */
export function stand(o: THREE.Object3D, x: number, y: number, d: number, k = 1): THREE.Object3D {
  const p = at(x, y, d); o.position.set(p[0], p[1], p[2]); o.scale.setScalar(k * 100 * pxAt(d)); return o;
}
export type Crop = { s: number; tx: number; ty: number };
/** the part of the stage the camera shows, as the window the picture is taken through; `margin` px more all round */
export function crop(cam: THREE.PerspectiveCamera, v: Crop, margin = 0): void {
  const near = 4, far = 400, n = near / F;
  const x0 = (-v.tx - margin) / v.s, x1 = (W - v.tx + margin) / v.s, y0 = (-v.ty - margin) / v.s, y1 = (H - v.ty + margin) / v.s;
  cam.position.set(0, EYE, 0); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(true);
  cam.projectionMatrix.makePerspective((x0 - W / 2) * n, (x1 - W / 2) * n, (HORIZON - y0) * n, (HORIZON - y1) * n, near, far);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
}
