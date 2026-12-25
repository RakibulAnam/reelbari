import * as THREE from "three";
import type { RetroOwn } from "../../../lib/looks/direction/own/retro3d";
import type { Cam, Solved } from "../../stage/cam";
import type { ShotFrame } from "../../stage/shotframe";
import { Bench } from "../cast3";
import type { Look3 } from "../look3";
import type { Shot } from "../../stage/types";
import { worldIn } from "../../world";
import { axes, eyeOf } from "../space3";
import { bed, space } from "./set";

/**
 * WHAT THE WATCHER IN THE CORNER DOES (shot.own.retro3d, direction/own/retro3d.ts), as far as it is in the room: the post, the
 * rail or the plant his camera is fixed behind, the light round a thing somebody has just been given, and the camera itself,
 * which notices people a little late, turns after them like a motor does, and stops dead. All of it from the frame alone.
 */
export const readOwn = (raw: unknown): RetroOwn | null => { const o = raw as RetroOwn | undefined; return o && Array.isArray(o.spots) ? o : null; };
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
const spotAt = (own: RetroOwn, t: number) => own.spots.find((q) => t >= q.t && t < q.t + q.d + 1e-6) ?? own.spots.at(-1);
/** how long the shot is, seconds */
const long = (sf: ShotFrame) => sf.p2.sec || 4;

// ───────────── the camera ─────────────
/** half a degree, no more: words and picture must not part */
export function eye(solved: Solved, _now?: unknown, sf?: ShotFrame): Cam {
  const c = solved.cam, own = sf ? readOwn((sf.pl.shot.own as Record<string, unknown> | undefined)?.retro3d) : null; if (!sf || !own || c.kind !== "lens") return c; const t = sf.pl.shotT, q = spotAt(own, t); if (!q) return c;
  const age = (t - q.t) * long(sf), side = (hash(`${q.t}${q.name}`) & 1 ? 1 : -1) * (30 / Math.max(30, c.f / 100));
  // a runner's camera rides on something that shakes, and then stands: a dip of the nose and nothing more
  if (q.stop !== undefined) { const left = (q.stop - t) * long(sf); return left > 0 ? { ...c, pitch: c.pitch + 0.22 * Math.sin(age * 17), roll: c.roll + 0.3 * Math.sin(age * 8.5) } : { ...c, pitch: c.pitch + 0.5 * Math.exp(left * 7) * Math.cos(left * 22) }; }
  if (!q.turn) return c; const w = 0.35 + q.turn, k = Math.max(0, Math.min(1, (age - w) / 0.45)); return { ...c, yaw: c.yaw + side * 0.42 * (k - 1) };
}

// ───────────── what stands at the lens ─────────────
const kept = new Map<string, THREE.Object3D>();
const made = (k: string, f: () => THREE.Object3D) => { let o = kept.get(k); if (!o) { if (kept.size > 40) kept.clear(); kept.set(k, (o = f())); } return o; };
const POST = ["#4a3026", "#33404a", "#54402c", "#3a3548"];
/** forms measured in shares of the picture's width at one unit from the lens; x from the picture's edge inwards */
const FORE: Record<string, (b: Bench, c: string) => void> = {
  post: (b, c) => { const m = b.on(); m.box(0.12, 3.2, 0.1, c, 0.02, -1.6, 0); m.box(0.16, 0.12, 0.13, c, 0.02, 0.62, 0); m.box(0.16, 0.12, 0.13, c, 0.02, -0.98, 0); },
  door: (b, c) => { const m = b.on(); m.box(0.14, 3.2, 0.1, c, 0.01, -1.6, 0); m.box(0.05, 3.2, 0.16, c, 0.1, -1.6, -0.05); for (const y of [-0.5, 0.45]) m.box(0.05, 0.13, 0.02, "#b08a3c", 0.085, y, 0.06); },
  leaf: (b, c) => { const m = b.on(); m.stick([-0.02, -1.1, 0], [0.05, -0.3, 0], 0.012, c); for (const [x, y, r, l] of [[0.03, -0.42, 0.5, 0.36], [0.05, -0.56, -0.25, 0.34], [0, -0.3, 1.15, 0.36], [0.02, -0.72, -0.85, 0.3]] as const) m.add(new THREE.ConeGeometry(0.055, l, 4, 1).scale(1, 1, 0.25).translate(0, l / 2, 0), "#33542c", x, y, 0, { rz: -r }); },
  rail: (b, c) => { const m = b.on(); m.box(0.7, 0.05, 0.06, c, 0.22, -0.8, 0); for (const x of [0, 0.16, 0.32, 0.48]) m.box(0.026, 0.4, 0.03, c, x, -1.18, 0); },
};
function fore(look: Look3, sf: ShotFrame, own: RetroOwn): THREE.Object3D | null {
  const q = spotAt(own, sf.pl.shotT); if (!q?.edge || sf.solved.cam.kind !== "lens") return null; const e = eyeOf(sf.solved.cam), W = 1080, near = 3.2, k = (W / e.f) * near, room = sf.p2.place ? !sf.p2.place.outdoor : sf.pl.plan.place === "room";
  const free = (s: number) => sf.faces.every((f) => (s < 0 ? f.x - f.r * 1.3 : W - f.x - f.r * 1.3) > 190), side = free(q.edge) ? q.edge : free(-q.edge) ? -q.edge : 0; if (!side) return null;
  const kind = q.name === "door" ? "door" : q.name === "far-corner" ? "rail" : !room && /village|meadow|wood|park|river|yard|country|garden|field|forest|jungle/.test(sf.p2.place?.recipe ?? "") ? "leaf" : "post", c = POST[(sf.pl.seed + (sf.pl.shot.set ?? 0)) % POST.length];
  if (kind === "rail" && sf.faces.some((f) => f.y > 1350)) return null;
  const g = made(`${look.id}|${kind}|${c}`, () => { const b = new Bench(look); FORE[kind](b, c); const o = b.build({ size: 0.5, kind: "small", seed: 3, shadow: false }), w = new THREE.Group(); w.add(o); o.traverse((m) => { (m as THREE.Mesh).receiveShadow = false; }); return w; });
  const [X, Y, Z] = axes(e), x = ((side < 0 ? -e.cx : W - e.cx) / e.f) * near, y = ((e.cy - 960) / e.f) * near; g.position.set(...e.eye).addScaledVector(X, x).addScaledVector(Y, y).addScaledVector(Z, -near); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); g.scale.set(-side * k, k, k);
  g.children[0].rotation.y = 0; return g;
}

// ───────────── a thing somebody was given ─────────────
const at3 = new THREE.Vector3(), box = new THREE.Box3(), size = new THREE.Vector3();
/** long and short rays, two crowns that turn against each other, behind whatever the hand holds: it finds the thing when it is drawn */
function shine(look: Look3): THREE.Group {
  return made(`${look.id}|shine`, () => {
    const g = new THREE.Group(), crown = (n: number, r0: number, r1: number, w: number, col: string) => { const p: number[] = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, r = i % 2 ? r1 * 0.68 : r1; p.push(Math.cos(a - w) * r0, Math.sin(a - w) * r0, 0, Math.cos(a) * r, Math.sin(a) * r, 0, Math.cos(a + w) * r0, Math.sin(a + w) * r0, 0); } const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3)), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; g.add(m); return m; };
    crown(12, 0.62, 1.55, 0.13, "#ffd970"); crown(8, 0.55, 1.2, 0.2, "#fff4c8");
    g.children.forEach((m, i) => { m.onBeforeRender = (_r, _s, cam) => {
      const stage = g.parent, id = g.userData.thing as string; let o: THREE.Object3D | undefined; stage?.traverse((q) => { if (!o && q.visible && (q.userData.held === id || q.userData.loose === id)) o = q; }); const k = o ? (g.userData.k as number) : 0;
      if (o) { box.setFromObject(o); box.getCenter(at3); box.getSize(size); } let r = Math.min(0.95, Math.max(0.34, size.length() * 0.34)) * k;
      // the light is behind the thing and never on a face: it ends before the nearest head begins, or it is not there
      if (o) { const q = at3.clone().project(cam), e = cam.projectionMatrix.elements[0] * 540 / Math.max(1, at3.clone().applyMatrix4(cam.matrixWorldInverse).length()), x = (q.x + 1) * 540, y = (1 - q.y) * 960; for (const f of (g.userData.faces as { x: number; y: number; r: number }[]) ?? []) r = Math.min(r, (Math.hypot(f.x - x, f.y - y) - f.r * 1.15) / (1.6 * e)); if (r < 0.22) r = 0; }
      const away = at3.clone().sub(cam.position).normalize().multiplyScalar(0.35 + size.z * 0.3 + i * 0.05); m.matrixWorld.compose(at3.clone().add(away), cam.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (g.userData.turn as number) * (i ? -1 : 1))), new THREE.Vector3(r, r, r));
    }; m.matrixWorldAutoUpdate = false; }); return g;
  }) as THREE.Group;
}
/** everything his director put near the lens or into the light, for this held picture */
/** what lies round people who float: hung up here and not in the place, for the deep and the dark put the place away */
function deepOf(look: Look3, sf: ShotFrame): THREE.Object3D | null {
  const w = worldIn(sf.pl.shot as Shot), kind = w?.medium?.base.kind, seed = (sf.pl.shot.set ?? 0) * 7 + 5, names = `${sf.p2.place?.recipe ?? ""} ${JSON.stringify(sf.pl.plan.pieces ?? [])}`;
  if (kind === "vacuum" && w?.place?.shell !== "room") { const planet = !/earth|planet|moon|globe/.test(names), station = /hull|hatch|station|airlock|antenna|solar|module/.test(names); return made(`${look.id}|space|${seed}|${planet}|${station}`, () => space(look, seed, planet, station)); }
  return kind === "water" ? made(`${look.id}|bed|${seed}`, () => bed(look, seed)) : null;
}
export function near(look: Look3, sf: ShotFrame): THREE.Object3D[] {
  const own = readOwn((sf.pl.shot.own as Record<string, unknown> | undefined)?.retro3d), out: THREE.Object3D[] = [], deep = deepOf(look, sf); if (deep) out.push(deep); if (!own) return out; const t = sf.pl.shotT, f = fore(look, sf, own); if (f) out.push(f);
  const i = own.item; if (i && t >= i.t && t < i.t + i.d) { const sec = (t - i.t) * long(sf), end = (i.t + i.d - t) * long(sf), g = shine(look); g.userData.thing = i.thing; g.userData.faces = sf.faces; g.userData.k = Math.min(1, sec / 0.25) * Math.min(1, end / 0.2) * (1 + 0.07 * Math.sin(sec * 9)); g.userData.turn = Math.floor(sec * 12) / 12 * 0.8; out.push(g); }
  return out;
}
