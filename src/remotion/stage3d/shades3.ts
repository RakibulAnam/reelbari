import * as THREE from "three";
import { FLOOR, H, W } from "../stage/catalog";
import { WALL_SHADE, wallSide, shadeAct, shadeFree, shadeCast, shadeSlope, type ShadeNow } from "../stage/shades";
import type { Pane } from "../stage/shadesview";
import type { ActorNow, Play } from "../stage/play";
import type { Pose } from "../stage/rig";
import type { Look3 } from "./look3";
import { Bench } from "./cast3";
import { depthAt, pxAt, rowOf, WALL } from "./space3";

/**
 * Shadows and glasses of the story in a modelled place (stage/shades.ts says what each is doing). A shadow is the
 * same figure once more, pressed flat onto the ground or the wall in one dark colour; a glass is a pane with a picture
 * of the figure in it, taken by a second camera with the lamps of the place.
 */
/** a body made a second time, posed: its groups as world3.tsx sets them, `k` world units to a body unit */
export type Twin = { outer: THREE.Group; root: THREE.Object3D; meshes: THREE.Object3D[]; k: number; x: number; y: number; z: number; depth: number; head: THREE.Vector3; r: number; tall: number };
export type TwinOf = (a: ActorNow, key: string, pose?: Pose, as?: string) => Twin | null;

// the darker of the two is kept, so an arm lying over a body is no darker than the body
const DARK = new THREE.MeshBasicMaterial({ color: "#15131f", toneMapped: false, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
const MASK = new THREE.MeshBasicMaterial({ color: "#ffffff", toneMapped: false, fog: false, side: THREE.DoubleSide });
type Sheet = { rt: THREE.WebGLRenderTarget; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; cam: THREE.OrthographicCamera; scene: THREE.Scene };
const sheets = new WeakMap<object, Map<string, Sheet>>();
/**
 * All the shadows on one wall, or on the ground, as one soft sheet: the pressed bodies are photographed as a mask, and the
 * mask is laid on with its edge blurred, more so the further from the feet. What is under it stays to be seen, and where
 * two shadows cross it is no darker.
 */
function sheetOf(r: THREE.WebGLRenderer, wall: boolean, groups: THREE.Object3D[], k: number): THREE.Object3D {
  let mine = sheets.get(r); if (!mine) sheets.set(r, (mine = new Map())); const id = wall ? "wall" : "ground"; let s = mine.get(id);
  if (!s) {
    const D = WALL - 0.42, zf = depthAt(FLOOR + 40), zn = depthAt(H + 160), u = pxAt(wall ? D : zf), x = 820 * u, top = wall ? 1500 * u : -zf, low = wall ? -0.3 : -zn;
    const cam = new THREE.OrthographicCamera(-x, x, wall ? top : (low - top) / 2, wall ? low : (top - low) / 2, 0.1, 40);
    if (wall) cam.position.set(0, 0, -D + 6); else { cam.position.set(0, 12, (top + low) / 2); cam.up.set(0, 0, -1); cam.lookAt(0, 0, (top + low) / 2); }
    cam.updateMatrixWorld(true); const w = 820, h = Math.max(64, Math.min(1400, Math.round((w * Math.abs(top - low)) / (2 * x)))), rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
    const geo = new THREE.PlaneGeometry(2 * x, Math.abs(top - low)), mat = new THREE.ShaderMaterial({
      uniforms: { t: { value: rt.texture }, d: { value: new THREE.Vector2(1 / w, 1 / h) }, k: { value: 0.5 }, wall: { value: wall ? 1 : 0 } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: "varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform sampler2D t; uniform vec2 d; uniform float k, wall; varying vec2 q; void main() { float s = 0.0, n = 0.0, r = mix(5.0, 3.0 + 9.0 * q.y, wall); for (int i = 0; i < 28; i++) { float f = float(i), g = sqrt((f + 0.5) / 28.0), a = f * 2.39996, w = 1.0 - 0.6 * g; s += w * texture2D(t, q + vec2(cos(a), sin(a)) * g * r * d).r; n += w; } gl_FragColor = vec4(0.012, 0.010, 0.026, k * s / n); }",
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; if (wall) mesh.position.set(0, (top + low) / 2, -D); else { mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0.12, (top + low) / 2); }
    mine.set(id, (s = { rt, mesh, cam, scene: new THREE.Scene() }));
  }
  s.scene.add(...groups); s.scene.updateMatrixWorld(true); const was = r.getRenderTarget(), alpha = r.getClearAlpha(), c = r.getClearColor(new THREE.Color());
  r.setClearColor(0x000000, 1); r.setRenderTarget(s.rt); r.clear(); r.render(s.scene, s.cam); r.setRenderTarget(was); r.setClearColor(c, alpha); s.scene.clear();
  s.mesh.material.uniforms.k.value = k; return s.mesh;
}
function darken(t: Twin, mat: THREE.Material) { t.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = mat; m.castShadow = m.receiveShadow = false; m.renderOrder = 3; m.frustumCulled = false; } }); }
/** the group a flat copy lies in: `m` puts a point of the body (in world units from its feet) onto the surface */
function laid(t: Twin, m: THREE.Matrix4): THREE.Group { const g = new THREE.Group(); t.outer.position.set(0, 0, 0); g.add(t.outer); g.matrixAutoUpdate = false; g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; return g; }

export function shades3(x: { pl: Play; indoor: boolean; fps: number; add: (o: THREE.Object3D) => unknown; twin: TwinOf; stands: ActorNow[]; first: string | undefined; r?: THREE.WebGLRenderer }): void {
  const { pl, indoor, fps, add, twin } = x, list = pl.shades; if (!list) return;
  const cast = shadeCast(pl.layout.placed, indoor), ROW = FLOOR + 370, soft = !!x.r?.render, all: THREE.Object3D[] = [];
  const one = (a0: ActorNow, s: ShadeNow | undefined, i: number, n: number, owned: boolean) => {
    const will = s && (n < 2 || i === 1) ? s : undefined, act = shadeAct(will?.does ?? "follow", s?.age ?? 0, fps, a0.pose), own = will && !["follow", "grow", "turn"].includes(will.does), a = { ...a0, face: (a0.face * act.turn) as 1 | -1 };
    const t = twin(a, `~s${i}`, own ? act.pose : undefined, will?.like); if (!t) return; darken(t, soft ? MASK : DARK); const m = new THREE.Matrix4();
    if (cast.wall) {
      const d = wallSide(cast, a.x, i, n), to = owned ? Math.max(90, Math.min(W - 90, a.x + d * WALL_SHADE.dx * (i ? 1.6 : 1))) + d * act.dx : a.x + act.dx, D = WALL - 0.42, k = WALL_SHADE.k * act.k * (pxAt(D) / pxAt(t.depth)), lift = (ROW - a.y) * pxAt(D);
      m.set(k, 0, 0, (to - W / 2) * pxAt(D), 0, k, 0, Math.max(0, lift) + 0.05, 0, 0, 0.004, -D, 0, 0, 0, 1);
    } else {
      const { sx, sy } = shadeSlope(cast, a.x, i, n, a.y, t.tall / pxAt(t.depth)), px = t.tall / pxAt(t.depth), tip = depthAt(rowOf(t.depth) + sy * px), sz = (t.depth - tip) / t.tall;
      m.set(act.k, sx * act.k, 0, t.x + act.dx * Math.sign(sx) * pxAt(t.depth), 0, 0.0004, 0, 0.09, 0, sz * act.k, 0.25, t.z, 0, 0, 0, 1);
    }
    if (soft) all.push(laid(t, m)); else add(laid(t, m));
  };
  for (const a of x.stands) { const s = list.find((q) => q.who === a.who), n = s?.n ?? 1; for (let i = 0; i < n; i++) one(a, s, i, n, true); }
  const model = x.stands[0] ?? pl.actors.find((a) => !a.thingPx); if (model) for (const s of list) if (!s.who) {
    const px = s.x ?? shadeFree(x.stands), who = s.like ?? x.first ?? model.who;
    one({ ...model, who, x: px, y: ROW, spot: "center", face: px > W / 2 ? -1 : 1, layer: "floor", held: null } as ActorNow, { ...s, does: s.does === "follow" ? "still" : s.does }, 0, 1, false);
  }
  if (all.length) add(sheetOf(x.r!, cast.wall, all, cast.wall ? 0.5 : 0.62));
}

/** still water before somebody's feet shows them, lying towards us on the surface */
export function pond3(t: Twin): THREE.Object3D {
  const px = t.tall / pxAt(t.depth), tip = depthAt(rowOf(t.depth) + 0.62 * px), sz = (t.depth - tip) / t.tall, m = new THREE.Matrix4().set(1, 0, 0, t.x, 0, 0, 0.03, 0.14, 0, sz, 0, t.z + 0.1, 0, 0, 0, 1);
  for (const o of t.meshes) o.castShadow = false; return laid(t, m);
}

type Shot = { rt: THREE.WebGLRenderTarget; mat: THREE.MeshBasicMaterial };
const shots = new Map<string, Shot>();
/** the picture in a glass: whoever stands in it, taken straight from the front */
export function glassPicture(r: THREE.WebGLRenderer, scene: THREE.Scene, hide: THREE.Object3D[], id: string, twins: Twin[], pane: Pane, ground: string): THREE.Material {
  let s = shots.get(id); const w = 420, h = Math.max(64, Math.min(900, Math.round((w * pane.ry) / pane.rx)));
  if (s && s.rt.height !== h) { s.rt.dispose(); s = undefined; }
  if (!s) { const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); s = { rt, mat: new THREE.MeshBasicMaterial({ map: rt.texture, toneMapped: true, fog: false }) }; shots.set(id, s); }
  if (!r.render) return s.mat;
  const small = pane.ry < 150, room = new THREE.Group(); let X = 0; const tall = Math.max(...twins.map((t) => t.tall), 0.1);
  twins.forEach((t, i) => { t.outer.position.set(X + (i ? t.tall * 0.42 : 0), 0, -26); if (i) X += t.tall * 0.42; for (const m of t.meshes) m.castShadow = false; room.add(t.outer); });
  const face = twins[0], vh = small ? (face?.r ?? 0.5) * 3.3 : tall * 1.14, vw = (vh * pane.rx) / pane.ry, cx = small && face ? face.head.x - face.x : X / 2, cy = small && face ? face.head.y - face.y - face.r * 0.16 : vh / 2 - tall * 0.05;
  const cam = new THREE.OrthographicCamera(-vw / 2, vw / 2, vh / 2, -vh / 2, 0.1, 60); cam.position.set(cx, cy, -6);
  const seen = hide.map((o) => o.visible), bg = scene.background; hide.forEach((o) => { o.visible = false; }); scene.background = new THREE.Color(ground); scene.add(room); room.updateMatrixWorld(true);
  const auto = r.shadowMap.enabled; r.shadowMap.needsUpdate = false; r.setRenderTarget(s.rt); r.clear(); r.render(scene, cam); r.setRenderTarget(null); r.shadowMap.enabled = auto;
  scene.remove(room); scene.background = bg; hide.forEach((o, i) => { o.visible = seen[i]; }); return s.mat;
}
const STREAK = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false });
/** the pane itself, `u` world units to a stage px, its middle foot at 0: the picture, and the light running across a corner */
export function pane3(pane: Pane, mat: THREE.Material, u: number): THREE.Group {
  const g = new THREE.Group(), geo = pane.round ? new THREE.CircleGeometry(1, 40) : new THREE.PlaneGeometry(2, 2), m = new THREE.Mesh(geo, mat); m.scale.set(pane.rx * u, pane.ry * u, 1); m.position.set(pane.cx * u, -pane.cy * u, 0); g.add(m);
  const s = new THREE.Shape(); s.moveTo(-0.72, 0.1); s.lineTo(-0.2, 0.72); s.lineTo(0, 0.72); s.lineTo(-0.72, -0.14); s.closePath(); const q = new THREE.Mesh(new THREE.ShapeGeometry(s), STREAK); q.scale.copy(m.scale); q.position.copy(m.position); q.position.z = 0.012; g.add(q); return g;
}
/** a mirror turned round: boards, two battens and the wire it hangs by */
export function back3(look: Look3, pane: Pane, u: number): THREE.Group {
  const b = new Bench(look), m = b.on(), n = 4, rx = pane.rx * u, ry = pane.ry * u, cx = pane.cx * u, cy = -pane.cy * u, w = (rx * 2) / n;
  if (!pane.round) m.box(rx * 2.03, ry * 2.06, 0.05, "#5b3b24", cx, cy - ry * 1.02, -0.04);
  for (let i = 0; i < n; i++) { const x = -rx + w * (i + 0.5), h = pane.round ? ry * Math.sqrt(Math.max(0.05, 1 - ((Math.abs(x) + w * 0.2) / rx) ** 2)) : ry; m.box(w * 0.94, h * 2, 0.08, i % 2 ? "#8a5f3c" : "#7a5232", cx + x, cy - h, 0); }
  for (const v of [-0.45, 0.45]) { const l = pane.round ? rx * Math.sqrt(1 - v * v) : rx; m.box(l * 1.9, Math.max(0.12, ry * 0.09), 0.1, "#a87a4e", cx, cy + v * ry - ry * 0.045, 0.08); }
  m.stick([cx - rx * 0.6, cy + ry * 0.4, 0.16], [cx, cy + ry * 0.1, 0.18], 0.025, "#2f2a2a"); m.stick([cx, cy + ry * 0.1, 0.18], [cx + rx * 0.6, cy + ry * 0.4, 0.16], 0.025, "#2f2a2a");
  return b.build({ size: 0.5, seed: 4 });
}
