import * as THREE from "three";
import { modelled } from "../../../remotion/stage3d/world3";
import type { Look3 } from "../../../remotion/stage3d/look3";
import { clay } from "../../../remotion/stage3d/clay/look";
import { retro } from "../../../remotion/stage3d/retro/look";
import type { SceneTimeline } from "../../../remotion/schema";
import type { ShotFrame } from "../../../remotion/stage/shotframe";
import { METRE } from "../../../remotion/stage/room";
import type { Flat } from "./flat";

/**
 * WHAT ONE SEES IN A BUILT WORLD, asked of the forms themselves. A box round a hut or a ship says little about what its walls hide, so the
 * very forms the picture is made of are laid into a small picture of depths (90 x 160): how much of everybody is there, how much of them
 * nothing stands before, and what does.
 */
export type SeenSolid = { /** cells it would have, and has */ own: number; seen: number; by?: string; /** where it is, when all of it is in the picture */ box?: [number, number, number, number]; /** the free share of its head, given the circle it is in */ headFree: (x: number, y: number, r: number) => number };
export type Sight = { of: (id: string) => SeenSolid | undefined; /** the one solid of the place nearer than whoever one sees that takes most of the picture */ flat?: Flat };
const W = 54, H = 96, N = W * H, NEAR = 0.05;
/* (thumb marks in the clay are a hundredth of a cell here, and most of the work) */
const looks: Record<string, Look3> = { clay: { ...clay, finish: (g) => g }, retro3d: retro };
/** the corners of a form that stands still, in the room */
const still = new WeakMap<THREE.Mesh, { geo: THREE.BufferGeometry; m: Float64Array; at: Float32Array }>();
const v = new THREE.Vector3(), VP = new THREE.Matrix4(), FR = new THREE.Frustum(), ball = new THREE.Sphere();
function corners(m: THREE.Mesh): Float32Array {
  const pos = m.geometry.getAttribute("position"), n = pos.count, e = m.matrixWorld.elements, sk = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh) : null;
  if (!sk) { const had = still.get(m); if (had && had.geo === m.geometry && had.at.length === n * 3 && had.m.every((x, i) => x === e[i])) return had.at; }
  const at = new Float32Array(n * 3); for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i); if (sk) sk.applyBoneTransform(i, v); v.applyMatrix4(m.matrixWorld); at[i * 3] = v.x; at[i * 3 + 1] = v.y; at[i * 3 + 2] = v.z; }
  if (!sk) still.set(m, { geo: m.geometry, m: Float64Array.from(e), at }); return at;
}

export function sightIn(t: SceneTimeline, sf: ShotFrame, p: { index: number; frame: number; dur: number; from: number }): Sight {
  const { stage, cam } = modelled(looks[t.template], { timeline: t, scene: t.scenes[p.index], index: p.index, frame: p.frame, durationInFrames: p.dur, from: p.from }, sf), Z = new Float32Array(N).fill(Infinity), top = new Int16Array(N), names: string[] = [""], own: (Uint8Array | null)[] = [null], floorY = new Float32Array(N);
  VP.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const E = VP.elements; FR.setFromProjectionMatrix(VP);
  const label = (id: string, body: boolean): number => { let i = names.indexOf(id); if (i < 1 || body !== !!own[i]) { i = names.push(id) - 1; own.push(body ? new Uint8Array(N) : null); } return i; };
  const lay = (m: THREE.Mesh, L: number) => {
    // (what stands beside the picture altogether covers nothing in it)
    if (!own[L] && !(m as THREE.SkinnedMesh).isSkinnedMesh) { if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); if (!FR.intersectsSphere(ball.copy(m.geometry.boundingSphere!).applyMatrix4(m.matrixWorld))) return; }
    const at = corners(m), n = at.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Q = new Float32Array(n), mask = own[L], g = m.geometry, idx = g.index, count = Math.min(idx ? idx.count : n, (g.drawRange.count === Infinity ? 1e9 : g.drawRange.start + g.drawRange.count));
    for (let i = 0; i < n; i++) { const x = at[i * 3], y = at[i * 3 + 1], z = at[i * 3 + 2]; Q[i] = E[3] * x + E[7] * y + E[11] * z + E[15]; X[i] = E[0] * x + E[4] * y + E[8] * z + E[12]; Y[i] = E[1] * x + E[5] * y + E[9] * z + E[13]; }
    // (what is turned away from the lens is not drawn: one looks into a room through the back of its wall)
    const only = mask ? 0 : ([] as THREE.Material[]).concat(m.material)[0]?.side === THREE.FrontSide ? (m.matrixWorld.determinant() < 0 ? 1 : -1) : 0;
    const tri = (xa: number, ya: number, wa: number, ha: number, xb: number, yb: number, wb: number, hb: number, xc: number, yc: number, wc: number, hc: number) => {
      const ax = ((xa / wa + 1) / 2) * W, ay = ((1 - ya / wa) / 2) * H, bx = ((xb / wb + 1) / 2) * W, by = ((1 - yb / wb) / 2) * H, cx = ((xc / wc + 1) / 2) * W, cy = ((1 - yc / wc) / 2) * H, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9 || D * only < 0) return;
      const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, a = ((bx - px) * (cy - py) - (cx - px) * (by - py)) / D, b = ((cx - px) * (ay - py) - (ax - px) * (cy - py)) / D, c = 1 - a - b; if (a < 0 || b < 0 || c < 0) continue; const i = y * W + x; if (mask) mask[i] = 1; const z = 1 / (a / wa + b / wb + c / wc); if (z < Z[i]) { Z[i] = z; top[i] = L; floorY[i] = ((a * ha) / wa + (b * hb) / wb + (c * hc) / wc) * z; } }
    };
    for (let k = 0; k + 2 < count; k += 3) {
      const a = idx ? idx.getX(k) : k, b = idx ? idx.getX(k + 1) : k + 1, c = idx ? idx.getX(k + 2) : k + 2, wa = Q[a], wb = Q[b], wc = Q[c]; if (wa < NEAR && wb < NEAR && wc < NEAR) continue;
      if (wa >= NEAR && wb >= NEAR && wc >= NEAR) { /* (over one side of the picture altogether) */ if ((X[a] > wa && X[b] > wb && X[c] > wc) || (X[a] < -wa && X[b] < -wb && X[c] < -wc) || (Y[a] > wa && Y[b] > wb && Y[c] > wc) || (Y[a] < -wa && Y[b] < -wb && Y[c] < -wc)) continue; tri(X[a], Y[a], wa, at[a * 3 + 1], X[b], Y[b], wb, at[b * 3 + 1], X[c], Y[c], wc, at[c * 3 + 1]); continue; }
      // (a floor or a wall that goes on behind the lens is cut at it)
      const l = [a, b, c].map((i) => [X[i], Y[i], Q[i], at[i * 3 + 1]]), o: number[][] = []; l.forEach((q, i) => { const r = l[(i + 1) % 3], qi = q[2] >= NEAR; if (qi) o.push(q); if (qi !== r[2] >= NEAR) { const u = (NEAR - q[2]) / (r[2] - q[2]); o.push(q.map((x, j) => x + (r[j] - x) * u)); } });
      for (let i = 1; i + 1 < o.length; i++) tri(o[0][0], o[0][1], o[0][2], o[0][3], o[i][0], o[i][1], o[i][2], o[i][3], o[i + 1][0], o[i + 1][1], o[i + 1][2], o[i + 1][3]);
    }
  };
  for (const o of stage.children) {
    const who = o.userData.who as string | undefined, loose = o.userData.loose as string | undefined, set = (o.userData.piece ?? o.userData.machine) as string | undefined; if (!who && !loose && (o as THREE.Group).position.z <= -40) continue;
    const L = who || loose ? label((who ?? loose)!, true) : set ? label(set, true) : label("place", false);
    // (what somebody holds before themselves hides them as well as anybody)
    const held = new Map<THREE.Object3D, number>(); if (who) o.traverseVisible((q) => { const id = q.userData.held as string | undefined, g = id && q.children[0]; if (g) { const H1 = label(id, true); g.traverse((x) => { held.set(x, H1); }); } });
    o.traverseVisible((q) => { const m = q as THREE.Mesh; if (!m.isMesh || (([] as THREE.Material[]).concat(m.material)[0]?.transparent && !who && !loose)) return; lay(m, held.get(m) ?? L); });
  }
  const seen = new Map<string, SeenSolid>(), deep: { z: number; free: boolean }[] = [];
  for (let L = 1; L < names.length; L++) {
    const mask = own[L]; if (!mask) continue; let n = 0, s = 0, z = 0, x0 = W, x1 = -1, y0 = H, y1 = -1; const by = new Map<number, number>(); for (let i = 0; i < N; i++) if (mask[i]) { n++; const x = i % W, y = (i - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (top[i] === L) { s++; z += Z[i]; } else by.set(top[i], (by.get(top[i]) ?? 0) + 1); }
    const worst = [...by].sort((a, b) => b[1] - a[1])[0]?.[0], r: SeenSolid = { own: n, seen: s, ...(n && x0 > 0 && y0 > 0 && x1 < W - 1 && y1 < H - 1 ? { box: [x0 / W, y0 / H, (x1 + 1) / W, (y1 + 1) / H] as [number, number, number, number] } : {}), ...(worst !== undefined ? { by: names[worst] } : {}), headFree: (x, y, k) => { let a = 0, b = 0; const R = k * W, cx = x * W, cy = y * H; for (let j = Math.max(0, Math.floor(cy - R)); j <= Math.min(H - 1, cy + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(W - 1, cx + R); i++) if ((i + 0.5 - cx) ** 2 + (j + 0.5 - cy) ** 2 <= R * R && mask[j * W + i]) { a++; if (top[j * W + i] === L) b++; } return a ? b / a : 1; } };
    seen.set(names[L], r); const at = stage.children.find((o) => o.userData.who === names[L]); if (at && n > N * 0.004) deep.push({ z: s ? z / s : E[3] * at.position.x + E[7] * at.position.y + E[11] * at.position.z + E[15], free: s >= n * 0.5 && n > N * 0.02 });
  }
  // a wall: what is nearer than whoever one sees, or than whoever one does not see for it. (The floor before their feet is none)
  const free = deep.filter((d) => d.free), far = free.length ? Math.min(...free.map((d) => d.z)) : deep.length ? Math.max(...deep.map((d) => d.z)) : 0, cells = new Map<number, number>();
  const people = new Set(names.flatMap((q, i) => (stage.children.some((o) => o.userData.who === q) ? [i] : [])));
  for (let i = 0; i < N; i++) if (top[i] && Z[i] < far - 0.6 && floorY[i] > 0.35 * METRE && !people.has(top[i])) cells.set(top[i], (cells.get(top[i]) ?? 0) + 1);
  const most = [...cells].sort((a, b) => b[1] - a[1])[0]; return { of: (id) => seen.get(id), ...(most ? { flat: { id: names[most[0]], share: most[1] / N } } : {}) };
}
