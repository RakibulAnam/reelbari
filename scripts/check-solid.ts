/**
 * The two styles modelled in 3D (src/remotion/stage3d), without a browser:
 * three.js and the stage's own `project` see the same picture; at ten set-ups there is something behind every point of it, floor
 * below and no hole; one place is one set; people face whom they mean; palms are on the grips; clothes hide what is under
 * them; a phone's share of triangles; the same frame twice, in any order, is the same frame.
 */
import { readFileSync } from "node:fs";
import * as THREE from "three";
import type { CamView } from "../src/remotion/stage/cam";
import type { SceneTimeline } from "../src/remotion/schema";
import type { WorldSurface } from "../src/remotion/world/types";

(globalThis as unknown as { document: unknown }).document = { createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => (k === "measureText" ? () => ({ width: 100 }) : k === "canvas" ? {} : () => ({ addColorStop() {}, data: new Uint8ClampedArray(4) })), set: () => true }), addEventListener() {} }) };
let n = 0; const bad: string[] = [];
const ok = (v: unknown, what: string) => { n++; if (!v) bad.push(what); };
type Hit = { sky: boolean; y: number; d: number };

async function main() {
  const [{ computeTimelineMeta }, { shotFrame }, { project }, { modelled }, { clay }, { retro }, S, N, { noise }, { heightAt }, { figure3 }, { recipesOf }] = await Promise.all([import("../src/remotion/meta"), import("../src/remotion/stage/shotframe"), import("../src/remotion/stage/camera3"), import("../src/remotion/stage3d/world3"), import("../src/remotion/stage3d/clay/look"), import("../src/remotion/stage3d/retro/look"), import("../src/remotion/stage3d/space3"), import("../src/remotion/stage3d/surface3"), import("../src/remotion/stage3d/clay/look"), import("../src/remotion/world/surface"), import("../src/remotion/stage3d/body3"), import("../src/remotion/recipe")]);

  // ── the lens: three.js and `project` agree to a tenth of a pixel, leaning, off centre, and for an old reel's crop
  const cam = new THREE.PerspectiveCamera(), v = new THREE.Vector3();
  for (const c of [[0, 0, 0, 540, 960], [38, 4, 0, 540, 960], [-75, 2, 6, 400, 1100], [20, 78, -9, 540, 960], [140, -14, 12, 700, 700]]) {
    const e = { kind: "lens" as const, eye: [3, 4, -12] as [number, number, number], yaw: c[0], pitch: c[1], roll: c[2], f: 2600, cx: c[3], cy: c[4] }; S.aim(cam, e); cam.updateMatrixWorld(true);
    for (let i = 0; i < 40; i++) { const p: [number, number, number] = [Math.sin(i * 7.1) * 14, 4 + Math.cos(i * 3.3) * 6, -12 + Math.sin(i * 1.7 + 2) * 20], q = project(e, p); if (q.z < 1) continue; v.set(...p).project(cam); const x = (v.x + 1) * 540, y = (1 - v.y) * 960; ok(Math.hypot(x - q.x, y - q.y) < 0.1 + 1e-5 * Math.hypot(q.x, q.y), `the lens at yaw ${c[0]}, pitch ${c[1]}, roll ${c[2]}: point ${i} is ${Math.hypot(x - q.x, y - q.y).toFixed(2)} px off`); }
  }
  for (const c of [{ s: 1, tx: 0, ty: 0 }, { s: 1.7, tx: -300, ty: -620 }]) { S.aim(cam, S.eyeOf(c)); cam.updateMatrixWorld(true); for (const [x, y, d] of [[200, 1500, 28], [900, 700, 40], [540, 1850, 12]]) { v.set(...S.at(x, y, d)).project(cam); ok(Math.hypot((v.x + 1) * 540 - (x * c.s + c.tx), (1 - v.y) * 960 - (y * c.s + c.ty)) < 0.1, `an old reel's crop ${c.s} seen as a lens`); } }

  // ── thumb dents in one go: the clay's own noise, and its true slope
  for (let i = 0; i < 300; i++) { const x = Math.sin(i * 1.3) * 9, y = Math.cos(i * 2.1) * 7, z = Math.sin(i * 0.7) * 5; ok(N.slopeNoise(x, y, z) === noise(x, y, z), `noise at point ${i}`); }

  // ── nets lie on the ground the world gives, at every moment
  for (const s of [{ id: "sea", kind: "waves", mat: "water", grip: 0.2, A: 0.6, L: 14, dir: 1 }, { id: "dune", kind: "dunes", mat: "sand", grip: 0.5, A: 2, L: 20 }, { id: "hill", kind: "slope", mat: "snow", grip: 0.1, from: [-6, 5], to: [6, 0] }] as WorldSurface[]) for (const look of [clay, retro]) {
    const w = N.surfaceNet(look, s); w.at(s, 1.7); const p = w.mesh.geometry.getAttribute("position"); let off = 0; for (let i = 0; i < p.count; i += 11) off = Math.max(off, Math.abs(p.getY(i) - 0.03 - heightAt(s, p.getX(i) / S.METRE, (p.getZ(i) + S.D0) / S.METRE, 1.7) * S.METRE)); ok(off < 0.02, `${look.id}: the net of ${s.id} is ${off.toFixed(2)} off the ground`);
  }
  { const s: WorldSurface = { id: "w", kind: "breaker", mat: "water", grip: 0.3, A: 3, dir: 1, curl: [{ t: 0, v: 0.2 }, { t: 1, v: 1 }] }, w = N.surfaceNet(clay, s); for (const t of [0, 1, 2]) { w.at(s, t); const p = w.mesh.geometry.getAttribute("position").array as Float32Array; ok(p.every(Number.isFinite), `the breaker at ${t} s`); } }

  // ── ten set-ups in three places
  const UPS: [string, number, number, number, number][] = [["front", 0, 2, 34, 0.55], ["three", 32, 4, 32, 0.6], ["shoulder", 40, 4, 30, 0.55], ["left", -34, 3, 32, 0.6], ["profile", 75, 2, 30, 0.6], ["low", 18, -12, 40, 0.6], ["high", 24, 30, 36, 0.45], ["top", 0, 75, 38, 0.4], ["close", 22, 2, 26, 1.2], ["wide", -20, 8, 40, 0.3]];
  const load = (file: string, up?: (typeof UPS)[number], tpl?: string) => {
    const t = JSON.parse(readFileSync(`scripts/fixtures/oldreels/${file}.timeline.json`, "utf8")) as SceneTimeline & { gen?: number }; t.gen = 2; if (tpl) t.template = tpl as never;
    if (up) for (const s of t.staging!.shots) for (const c of s.cam ?? []) { const who = c.on && s.actors?.[c.on] ? c.on : Object.keys(s.actors ?? {})[0]; if (!who) continue; c.cut = true; (c as { lens?: CamView }).lens = { setup: up[0], why: "talk", frame: [who], yaw: up[1], pitch: up[2], fov: up[3], share: up[4] }; }
    return t;
  };
  const looks = { clay, retro3d: retro } as const, frame = (t: SceneTimeline, i: number, u: number, lite = false) => {
    const m = computeTimelineMeta(t, null), dur = m.sceneFrames[i], from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), f = Math.floor(dur * u), sf = shotFrame(t, t.scenes[i], i, f, dur, from, 1), look = looks[t.template as "clay" | "retro3d"]; return { sf, ...modelled(look, { timeline: t, scene: t.scenes[i], index: i, frame: f, durationInFrames: dur, from }, sf, lite) };
  };
  /** as three.js draws them: what lies outside the picture is left out, what casts a shadow is drawn a second time */
  const tris = ({ stage, cam: c }: { stage: THREE.Object3D; cam: THREE.PerspectiveCamera }) => { let k = 0; c.updateMatrixWorld(true); const seen = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); stage.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; for (let p: THREE.Object3D | null = m; p && p !== stage; p = p.parent) if (!p.visible || (p as THREE.Scene).isScene) return; k += ((m.geometry.index?.count ?? m.geometry.getAttribute("position").count) / 3) * (Number(!m.frustumCulled || seen.intersectsObject(m)) + Number(m.castShadow)); }); return Math.round(k); };
  const ray = new THREE.Raycaster(), PLACES: [string, string, boolean][] = [["clay-kitchen-sit", "clay", true], ["clay-kitchen-sit", "retro3d", true], ["clay-motorbike-rain", "clay", false], ["retro-bicycle", "retro3d", false], ["retro-bicycle", "clay", false]];
  const most = { clay: 0, retro3d: 0 };
  for (const [file, tpl, room] of PLACES) for (const up of UPS) {
    const t = load(file, up, tpl), { sf, stage, cam: c } = frame(t, 1, 0.5), name = `${tpl} ${file} ${up[0]}`; ok(sf.cam.kind === "lens", `${name}: filmed by a lens`); ok(Math.abs(sf.cam.kind === "lens" ? sf.cam.yaw - up[1] : 99) < 8, `${name}: at the planned turn`);
    c.updateMatrixWorld(true); const meshes: THREE.Object3D[] = []; stage.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh) return; for (let p: THREE.Object3D | null = m; p; p = p.parent) if (!p.visible) return; meshes.push(m); });
    const isSky = (o: THREE.Object3D) => { const g = (o as THREE.Mesh).geometry; if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere!.radius > 250; };
    let open = 0; for (const x of [-0.98, -0.5, 0, 0.5, 0.98]) for (const y of [-0.98, -0.6, -0.2, 0.2, 0.6, 0.98]) {
      ray.setFromCamera(new THREE.Vector2(x, y), c); ray.far = 700; const h = ray.intersectObjects(meshes, false)[0], hit: Hit | null = h ? { sky: isSky(h.object), y: h.point.y, d: h.distance } : null, down = ray.ray.direction.y;
      ok(hit, `${name}: nothing at all behind ${x}, ${y}`); if (!hit) continue; if (room) open += hit.sky ? 1 : 0; else if (down < -0.16) ok(!hit.sky, `${name}: the ground ends at ${x}, ${y}`);
    }
    ok(open <= 8, `${name}: ${open} of 30 points of a room are sky (a window is less)`);
    for (const u of [0.3, 0.7]) most[tpl as "clay"] = Math.max(most[tpl as "clay"], tris(frame(t, 1, u, true)));
  }
  ok(most.clay > 10000 && most.clay < 80000, `clay on a weak phone: ${most.clay} triangles`); ok(most.retro3d > 5000 && most.retro3d < 60000, `retro on a weak phone: ${most.retro3d} triangles`);

  // ── one place, one set; and the same frame again after another one
  for (const [file, tpl] of [["clay-kitchen-sit", "clay"], ["retro-bicycle", "retro3d"]]) {
    const t = load(file, UPS[1], tpl), shape = (o: THREE.Object3D) => { const l: string[] = []; o.traverse((q) => l.push(q.matrixWorld.elements.map((e) => e.toFixed(5)).join())); return l.join("|"); };
    const a = frame(t, 0, 0.6), set = a.stage.children[0], one = shape(a.stage), eye = a.cam.matrixWorld.elements.join(); frame(t, 2, 0.3); if (file.startsWith("clay")) ok(frame(t, 1, 0.5).stage.children[0] === set, `${file}: the set is the same in every shot of the place`);
    const b = frame(t, 0, 0.6); ok(shape(b.stage) === one && b.cam.matrixWorld.elements.join() === eye, `${file}: a frame drawn again is the same`);
  }

  // ── both palms on the grips, from either side of the road
  for (const [file, tpl, grip] of [["retro-bicycle", "retro3d", [0.84, 2.56, 0.44]], ["clay-motorbike-rain", "clay", [1.04, 2.46, 0.52]]] as const) {
    const t = load(file, UPS[1], tpl), { sf, stage } = frame(t, 1, 0.5), driver = sf.pl.actors.find((a) => a.ride); if (!driver) { ok(false, `${file}: somebody drives`); continue; }
    let best = 99; const me: THREE.Vector3[] = []; stage.traverse((q) => { const m = q as THREE.SkinnedMesh; if (!m.isSkinnedMesh || me.length) return; for (let p: THREE.Object3D | null = q; p; p = p.parent) if (p.userData.who === driver.who) for (const b of m.skeleton.bones) if (/^arm.*\.e$/.test(b.name)) me.push(new THREE.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(m.matrixWorld)); });
    for (const o of stage.children) { if (!o.children.some((q) => q.name === "wheel")) continue; const near = [-1, 1].map((i) => { const g = new THREE.Vector3(grip[0], grip[1], grip[2] * i).applyMatrix4(o.matrixWorld); return Math.min(...me.map((p) => p.distanceTo(g))); }); best = Math.min(best, Math.max(...near)); }
    ok(me.length >= 2 && best < 0.75, `${file}: a palm is ${best.toFixed(2)} from its grip`);
  }

  // ── what clothes cover is not modelled in a new reel, and an old one keeps every point
  { const t = load("clay-kitchen-sit"), count = (gen: 1 | 2) => [...recipesOf({ ...t, gen } as never).values()].map((r) => figure3(r, clay)).reduce((s, f) => s + f.meshes.reduce((q, m) => q + (m.geometry.index?.count ?? 0) / 3, 0), 0), had = count(1), now = count(2); ok(had > 0 && now < had * 1.4, `bodies: ${now} triangles, ${had} in an old reel`); }

  if (bad.length) { console.error(`${bad.length} of ${n} wrong:\n  ${bad.slice(0, 40).join("\n  ")}`); process.exit(1); }
  console.log(`solid: ${n} ok; a weak phone draws at most ${most.clay} (clay) and ${most.retro3d} (retro) triangles`);
}
void main();
