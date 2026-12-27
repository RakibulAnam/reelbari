import { highest } from "../stage/high";
import { onCarriers } from "./carried3";
import * as THREE from "three";
import { acting as actingIn, bodyOf, recipesOf, recipeOf, solve, unitPx, viewOf, type Acting, type Recipe } from "../recipe";
import { GROWNUP } from "../recipe/act";
import type { Scene, SceneTimeline, Thing } from "../schema";
import { BRANCH, floorSpot, FLOOR, W, type Placed } from "../stage/catalog";
import type { ActorNow, Play } from "../stage/play";
import { perform } from "../stage/perform";
import { TV_SHOW } from "../prop/picture";
import { strengthAt, type WorldFull } from "../world";
import type { WorldNow } from "../world/types";
import { gamesOf, games3 } from "../sports/late";
import { worldOf } from "../stage/carry";
import { machines3, movingForm } from "./moving3";
import type { Machined } from "../world/kits/stage";
import { glowOf } from "../stage/blackout";
import type { Cam } from "../stage/cam";
import type { Quality } from "../stage/quality";
import { heldScale, muralPx, pieceScale, planOfThing, propStateOf } from "../stage/propwire";
import { contactsOf } from "../stage/comic";
import { shotFrame, type ShotFrame } from "../stage/shotframe";
import { barShift, glassOf } from "../stage/styles/figure/ride";
import { recipeFor, sharedSize, spotsOf, unladen } from "../stage/styles/figure/where";
import { actorCut } from "../stage/waterplan";
import { thingMotion } from "../stage2d/thing";
import { Bench, dropGeos, Px } from "./cast3";
import { figure3, type Figure3 } from "./body3";
import { face3, type Face3 } from "./face3";
import type { Look3 } from "./look3";
import type { Shapes } from "./parts3";
import { actingFor3, drawnAt } from "./act3";
import { extras3 } from "./extras3";
import { besides, deepOf, deepSky, holds3 } from "./holds3";
import type { Worldly } from "../stage/carry";
import type { Placing } from "../recipe/act";
import { rateAt } from "../stage/manner/clock";
import { happen3, replaced3 } from "./happen3";
import { bedOf, carrierAnchor, fleetOf } from "../stage/travel";
import { onVehicle } from "../stage/styles/figure/told";
import { armsRound, atEar, carry, chestOf, embraced, hugsOf } from "./touch3";
import { elbowRoom, emptied, matForm, quiltFor, unparked, handsOn, inScene, parkedDepth, parkedHere, pedalsFor, quilted, spillNow, splashOf, stumbled, tucked } from "./moments3";
import { rideNow, vehicleForm } from "./rides3";
import { buildForm, footOf, limbForm, PIECES, type Now } from "./pieces3";
import { aim, axes, before as ahead, depthAt, eyeOf, pxAt, rowOf, stand, at, WALL, type Eye, METRE, EYE, D0 } from "./space3";
import { setting3, type Setting } from "./setting3";
import { landOf } from "./set3";
import { MAT, netted, surfaceNet, type Net } from "./surface3";
import { footNow, plant, topAt } from "./seats3";
import { dripping, solidOf } from "./solids3";
import { before as near, inGlass, shadeCasters, isMirror, isScreen, mirrorPx, shadeAct } from "../stage/shades";
import { paneOf, type Pane } from "../stage/shadesview";
import { back3, glassPicture, pane3, pond3, shades3, type Twin, type TwinOf } from "./shades3";
import { extentOf, isCup, modelOf, thingForm, thingOfPlan } from "./things3";
import { laughs } from "../stage/strike";
import { garmentOf } from "../stage/worn";
import { wornForm } from "./worn3";

/**
 * ONE FRAME OF A SHOT IN 3D, for any look (look3.ts). The staging is the 2D stage's own (stage/shotframe.ts): who is
 * where, in what pose, what lies on the floor, what the camera shows. This file stands forms there and takes a picture
 * of them; Stage.tsx lays the speech, captions, marks and cards over it.
 *
 * MADE ONCE: a figure per recipe, a form per piece and thing and per state of it, the place and its far picture per set
 * and hour. A pose is held as long as the style's manner says (Manner.rate); while neither the pose nor the camera changes nothing is drawn at
 * all, and while only the camera moves no body is posed and no shadow drawn. One WebGL context serves every shot of the
 * page (a browser has only a few), so shaders are compiled once a reel. Should the browser take it away (a phone that
 * was put aside), everything is made again on a new one.
 *
 * It is filmed by a camera that stands in the room (stage/cam.ts): the set is there on every side
 * and belongs to its place, not to a shot; the far picture is taken once for each set-up; people turn towards whom they
 * mean, and what stands between them and the lens is put away for that set-up.
 */
/** what goes round a wrist */ const BAND = /(?:^|-)(?:watch|wrist-?watch|bracelet|bangles?|band)$/;
const POLE = /\b(?:stick|pole|yoke|rod|staff|bamboo|branch)\b/;
export type WorldProps = { sf: ShotFrame; timeline: SceneTimeline; scene: Scene; index: number; frame: number; durationInFrames: number; from: number };

/** the last frame at which a new pose is struck */
export const heldFrame = (frame: number, fps: number, poses: number): number => (poses >= fps ? frame : Math.floor((Math.floor((frame * poses) / fps + 1e-6) * fps) / poses + 1e-6));

/** Frames a pose stands: its style's Manner.rate, one for the whole shot, so that time never runs back between two paces. */
export function rateOf(t: SceneTimeline, index: number, figures = 1): number {
  // (whom the world carries is moved on every picture the machine can make: a body that waits on a wave that goes on would slide)
  return (t.staging?.shots[index] as { world?: unknown } | undefined)?.world ? figures : Math.max(figures, rateAt(t, index));
}
/** the camera of a frame: the stage's own (shotframe.ts), or as the look wants to film it */
/** what has a picture side is held up with it towards us, never carried flat like a tray */
const SHOWN = /\b(?:painting|portrait|picture|canvas|poster|mirror|sign)\b/i;
/** what would fall or spill off when it is tipped */
const LEVEL = /\b(?:cake|plate|tray|bowl|pot|box|crate|basket)\b/i;
export const camOf = (look: Look3, sf: ShotFrame, now?: WorldNow): Cam => {
  const c = look.eye?.(sf.solved, now, sf) ?? sf.cam; if (c.kind !== "lens" || c.eye[1] >= 0.35 || sf.pl.plan.place !== "room") return c; return { ...c, eye: [c.eye[0], 0.35, c.eye[2]] }; // (a lens under the boards of a room sees nothing but their back)
};
export const nowOf = (sf: ShotFrame): WorldFull | undefined => (sf.pl as Worldly).world;

/**
 * ONE SET-UP: from a cut to the next. What must not change while the camera glides is decided here once, from its first,
 * middle and last frame: the far picture and what is put away. Worked out from the frame numbers alone, so any frame
 * of a video made in pieces has the same.
 */
/**
 * What is painted first among things of the same depth: by the kind of their surface, by how far they are, then as they hang on the stage. three.js
 * goes by the numbers it gave things when they were made, so an edge would hang on which frame a phone happened to draw first.
 */
const ranks = new WeakMap<THREE.Material, number>(), rankOf = (m: THREE.Material): number => { let n = ranks.get(m); if (n === undefined) { n = 7; for (const c of `${m.type}|${m.side}|${m.customProgramCacheKey()}`) n = (Math.imul(n, 31) + c.charCodeAt(0)) | 0; ranks.set(m, n); } return n; };
type Drawn = { groupOrder: number; renderOrder: number; material: THREE.Material; z: number };
const nearFirst = (a: Drawn, b: Drawn) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || rankOf(a.material) - rankOf(b.material) || a.z - b.z, farFirst = (a: Drawn, b: Drawn) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || b.z - a.z;
type Cut = { key: string; eyes: [Eye, Eye, Eye]; mid: ShotFrame };
const cuts = new WeakMap<SceneTimeline, Map<string, Cut>>();
export function cutOf(look: Look3, p: WorldProps, sf: ShotFrame): Cut {
  let m = cuts.get(p.timeline); if (!m) cuts.set(p.timeline, (m = new Map())); const keys = sf.pl.shot.cam ?? [], n = p.durationInFrames; let i = Math.max(0, keys.findIndex((k) => k.t === sf.pl.cam.t && k.size === sf.pl.cam.size && k.on === sf.pl.cam.on)); while (i > 0 && !keys[i].cut) i--;
  const j = keys.findIndex((k, q) => q > i && k.cut), key = `${look.id}|${p.index}|${n}|${p.from}|${i}`, had = m.get(key); if (had) return had;
  const shot = (f: number) => shotFrame(p.timeline, p.scene, p.index, Math.max(0, Math.min(n - 1, f)), n, p.from, 1), t0 = keys[i]?.t ?? 0, t1 = j > 0 ? keys[j].t : 1;
  let a = Math.floor(t0 * n), b = Math.ceil(t1 * n) - 1; if (i > 0) while (a < n - 1 && shot(a).pl.cam.t < t0) a++; if (j > 0) while (b > a && shot(b).pl.cam.t >= t1) b--;
  const mid = shot((a + b) >> 1), eyes = [shot(a), mid, shot(b)].map((q) => { const e = eyeOf(camOf(look, q, nowOf(q))), r = (n: number) => Math.round(n * 1000) / 1000; return { ...e, eye: e.eye.map(r) as Eye["eye"], yaw: r(e.yaw), pitch: r(e.pitch), roll: r(e.roll), f: r(e.f), cx: r(e.cx), cy: r(e.cy) }; }) as Cut["eyes"]; // (as round as in the name below)
  // (named by where the eye is, not by its shot: a talk that cuts back to the same place finds its picture again)
  const cut: Cut = { key: eyes.map((e) => [...e.eye, e.yaw, e.pitch, e.roll, e.f, e.cx, e.cy].map((n) => n.toFixed(3)).join()).join("|"), eyes, mid }; if (m.size > 40) m.delete(m.keys().next().value!); m.set(key, cut); return cut;
}
/** how somebody stands in the room, degrees: 0 to us, 90 to the right. To whom they speak, listen or walk; a face that talks opens a little to the front */
function headingOf(sf: ShotFrame, a: ActorNow, spots: { who: string; x: number; z: number }[]): number {
  if (sf.lens) return sf.headingOf(a); const c = (a as ActorNow & Placing).carried; if (c?.free) return c.free.yaw; if (a.walking && a.moveT < 0.98) return a.face * 78;
  const me = spots.find((q) => q.who === a.who), to = me && spots.filter((q) => q !== me && (q.x - me.x) * a.face > 0).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0]; if (!me || !to) return a.face * 38;
  const h = (Math.atan2(to.x - me.x, to.z - me.z) * 180) / Math.PI; return Math.sign(h) * Math.min(100, Math.max(24, Math.abs(h) - 14));
}

/** whoever stands and talks turns to whom they mean, but keeps their face for the lens: a little past the side it is held back. Seen over a shoulder they turn all the way */
function faceKept(sf: ShotFrame, a: ActorNow, spots: { who: string; x: number; z: number }[], yaw: number): number {
  const cam = sf.lens?.cam, me = spots.find((q) => q.who === a.who); if (cam?.kind !== "lens" || !me || a.walking || (a as ActorNow & Placing).carried?.free) return yaw;
  const to = (Math.atan2(cam.eye[0] - me.x, cam.eye[2] - me.z) * 180) / Math.PI, d = ((((yaw - to + 180) % 360) + 360) % 360) - 180, n = Math.abs(d), k = n <= 72 ? n : n < 112 ? 72 : n < 140 ? 72 + ((n - 112) / 28) * 68 : n; return yaw + Math.sign(d) * (k - n);
}
const RIDES: ReadonlySet<string> = new Set(["car", "bus", "cng", "rickshaw", "motorbike", "cycle", "truck"]);
/** what drives in a story and has no drawing in the prop library is the same vehicle here */
const RIDE_WORDS: [RegExp, string][] = [[/(?<!toy )\b(?:mini)?bus(?:es)?\b(?! (?:stop|station|ticket|driver))/i, "bus"], [/(?<!toy |fire )\b(?:trucks?|lorr(?:y|ies))\b(?! driver)/i, "truck"], [/tuk[- ]?tuk|\bcng\b|auto[- ]?rickshaw/i, "cng"]];
/** where the grips of what is steered are, px of its form (rides3.ts vehicleForm): along, up, and how far to each side */
const GRIPS: Partial<Record<string, [number, number, number]>> = { rickshaw: [252, 276, 46], cycle: [84, 256, 44], bicycle: [84, 256, 44], motorbike: [104, 246, 52] };
type Actor3 = { fig: Figure3; face: Face3; outer: THREE.Group; inner: THREE.Group; hand: THREE.Group };
type Photo = { tex: THREE.Texture | null; rt: THREE.WebGLRenderTarget | null; eye: Eye; box: [number, number, number, number] };
type Made = Setting & { photos: Map<string, Photo> };
type Cached = { o: THREE.Object3D; used: number };

/** a red bundle against a red dress is lost, however well it is made: what has the colour of the clothes behind it is held a shade lighter (or darker, when it is light already) */
const paler = new Map<string, Thing>();
function stoodOff(th: Thing | undefined, r: Recipe): Thing | undefined {
  if (th?.creature || (th?.height ?? 0) > 0.42) return th; // (an armful is seen as it is, and is the same thing in the next pair of hands)
  const c = th?.parts?.find((q) => q.color)?.color, tops = r.garments.filter((g) => /top|outer|full/.test(g.slot)).map((g) => g.color); if (!th || !c || th.picture) return th;
  const A = new THREE.Color(c), far = (x: string) => { const B = new THREE.Color(x), s = (v: number) => Math.pow(v, 1 / 2.2) * 255; return Math.hypot(s(A.r) - s(B.r), s(A.g) - s(B.g), s(A.b) - s(B.b)); }; if (!tops.some((x) => far(x) < 62)) return th;
  const light = A.getHSL({ h: 0, s: 0, l: 0 }).l > 0.6, key = `${th.id}|${c}|${light}`; let q = paler.get(key); if (!q) paler.set(key, (q = { ...th, id: `${th.id}~`, parts: th.parts.map((p) => (p.color ? { ...p, color: `#${new THREE.Color(p.color).lerp(new THREE.Color(light ? "#5a3a2a" : "#ffe6c4"), light ? 0.4 : 0.42).getHexString()}` } : p)) })); return q;
}


class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(); stage = new THREE.Group();
  private rig; private forms = new Map<string, Cached>(); private settings = new Map<string, Made>(); private farRig: ReturnType<Look3["light"]> | null = null; private actors = new Map<string, Actor3>(); private tick = 0;
  private backdrop: THREE.Mesh; private quad: { scene: THREE.Scene; cam: THREE.OrthographicCamera; mat: THREE.ShaderMaterial };
  posed = ""; /** the browser has taken the graphics card away */ lost = false; /** put away for one of another step */ gone = false; /** the set of the pose, and the set-up it is seen in */ private set: Made | null = null;
  /** the look with a coarser cut, for the many people of a crowd */
  readonly rough: Look3;
  /** and on a weak phone the coarsest, for whoever is small in the picture */
  readonly tiny: Look3;
  constructor(public look: Look3, bare?: THREE.WebGLRenderer, public q?: Quality) {
    this.rough = { ...look, ...(q?.lite ? { lite: true } : {}), ...(q?.lite && look.round.limb > 12 ? { shapes: coarse(look.shapes) } : {}), round: q?.lite ? (look.round.limb > 12 ? { limb: 8, along: 1, small: 5 } : { limb: 7, along: 1, small: 4 }) : { limb: Math.max(8, look.round.limb - 6), along: 1, small: Math.max(6, look.round.small - 2) } };
    this.tiny = { ...this.rough, round: look.round.limb > 12 ? { limb: 6, along: 1, small: 4 } : { limb: 5, along: 1, small: 3 } };
    this.r = bare ?? new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: q?.msaa !== false, alpha: false, powerPreference: "high-performance" });
    if (!bare) this.r.domElement.addEventListener("webglcontextlost", (ev) => { if (this.gone) return; ev.preventDefault(); this.lost = true; if (engines.get(look.id) === this) engines.delete(look.id); for (const f of redraws) f(); window.dispatchEvent(new Event("reelbari:lost3d")); /* (a video that is being made draws the piece again: lib/render/device/draw.tsx) */ });
    this.r.toneMapping = look.tone.mapping; this.r.toneMappingExposure = look.tone.exposure; this.r.shadowMap.enabled = !!look.shadow; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false;
    this.r.setOpaqueSort?.(nearFirst as never); this.r.setTransparentSort?.(farFirst as never);
    this.rig = look.light(); if (look.shadow) { const n = Math.min(look.shadow.size, q?.shadow ?? 4096); this.rig.key.shadow.mapSize.set(n, n); this.rig.key.shadow.radius = look.shadow.radius; }
    this.scene.add(this.rig.group, this.stage);
    // the far picture hangs behind everything (hang)
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ /* (laid over the sky at once, before anybody stands before it. Painted last, over edges already there, it came out a hair different whenever the card had put the picture aside to take in something new) */ blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, depthWrite: false })); this.backdrop.renderOrder = -5; this.scene.add(this.backdrop);
    const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,u)*.1964;s+=(texture2D(t,u+d*1.411)+texture2D(t,u-d*1.411))*.2969;s+=(texture2D(t,u+d*3.294)+texture2D(t,u-d*3.294))*.0944;s+=(texture2D(t,u+d*5.176)+texture2D(t,u-d*5.176))*.0104;gl_FragColor=s;}" });
    const qs = new THREE.Scene(); qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); this.quad = { scene: qs, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat };
  }
  /** only the picture of a target is kept, not the four-fold samples and depths it was taken with (60 MB each) */
  private keep(a: THREE.WebGLRenderTarget, w: number, h: number): THREE.WebGLRenderTarget { const c = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }); this.quad.mat.uniforms.t.value = a.texture; this.quad.mat.uniforms.d.value.set(0, 0); this.r.setRenderTarget(c); this.r.render(this.quad.scene, this.quad.cam); a.dispose(); return c; }
  /**
   * The far set as one set-up sees it: taken from its middle frame, wide enough for the way the camera goes and
   * a quarter more. Hung far away in the same direction, so a small move slides over it as over a real distance. A camera that
   * swings too far for one picture gets none: the far set is then drawn itself (tex null).
   */
  private shoot(s: Made, cut: Cut): Photo {
    const hung = s.far?.getObjectByName("hung"); if (hung) { const e = cut.eyes[1], [X, Y, Z] = axes(e); hung.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); hung.position.set(...e.eye).addScaledVector(Y, -EYE); hung.updateMatrixWorld(true); }
    const had = s.photos.get(cut.key); if (had) { s.photos.delete(cut.key); s.photos.set(cut.key, had); return had; } const eye = cut.eyes[1], ax = axes(eye), v = new THREE.Vector3(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, ok = !!s.far && !!this.r.render;
    for (const e of cut.eyes) { const [X, Y, Z] = axes(e); for (const [px, py] of [[0, 0], [W, 0], [0, 1920], [W, 1920]]) { v.copy(X).multiplyScalar((px - e.cx) / e.f).addScaledVector(Y, (e.cy - py) / e.f).sub(Z); const z = -v.dot(ax[2]), a = v.dot(ax[0]) / z, b = v.dot(ax[1]) / z; if (z < 0.2) { ok = false; continue; } x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); } }
    const mx = (x1 - x0) * 0.125 + 0.01, my = (y1 - y0) * 0.125 + 0.01; x0 -= mx; x1 += mx; y0 -= my; y1 += my; if (x1 - x0 > 3 || y1 - y0 > 4.5) ok = false;
    const photo: Photo = { tex: null, rt: null, eye, box: [x0, x1, y0, y1] };
    if (ok) {
      // half as many dots as the picture has: it is out of focus, or drawn in big dots anyway
      const sharp = Math.min(0.5 * eye.f, 1100 / (x1 - x0), 1800 / (y1 - y0)), w = Math.round((x1 - x0) * sharp), h = Math.round((y1 - y0) * sharp), a = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: this.q?.msaa === false ? 0 : 4 }), b = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }), cam = new THREE.PerspectiveCamera();
      aim(cam, eye, 1, 520); cam.projectionMatrix.makePerspective(x0, x1, y1, y0, 1, 520); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); const rig = (this.farRig ??= this.look.light()); rig.set(s.hour); rig.key.castShadow = false; s.far!.add(rig.group); this.faces(s, eye);
      const clear = this.r.getClearAlpha(); this.r.setClearColor(0, 0); this.whole(s.far!, () => { this.r.setRenderTarget(a); this.r.clear(); this.r.render(s.far!, cam); }); s.far!.remove(rig.group);
      const px = (this.look.far.blur / 5) * (sharp / eye.f) * Math.max(0.6, Math.min(1.6, eye.f / 3000)); for (let i = 0; i < 4 && this.look.far.blur > 0; i++) { this.quad.mat.uniforms.t.value = (i % 2 ? b : a).texture; this.quad.mat.uniforms.d.value.set(i % 2 ? 0 : px / w, i % 2 ? px / h : 0); this.r.setRenderTarget(i % 2 ? a : b); this.r.render(this.quad.scene, this.quad.cam); }
      photo.rt = this.keep(a, w, h); photo.tex = photo.rt.texture; b.dispose(); this.r.setRenderTarget(null); this.r.setClearColor(0, clear);
    }
    if (s.photos.size >= 4) { const [k, o] = s.photos.entries().next().value!; o.rt?.dispose(); s.photos.delete(k); } s.photos.set(cut.key, photo); return photo;
  }
  /** a wall is there only for an eye on its inner side */
  private faces(s: Setting, e: Eye) { for (const q of s.sides ?? []) q.o.visible = (e.eye[0] - q.at[0]) * q.n[0] + (e.eye[1] - q.at[1]) * q.n[1] + (e.eye[2] - q.at[2]) * q.n[2] > 0.05; }
  /** hangs up the far picture of a set-up */
  private hang(s: Made, cut: Cut) {
    const f = s.far ? this.shoot(s, cut) : null, m = this.backdrop.material as THREE.MeshBasicMaterial; this.backdrop.visible = !!f?.tex; if (s.far && f && !f.tex) this.stage.add(s.far); if (!f?.tex) return; if (m.map !== f.tex) { m.map = f.tex; m.needsUpdate = true; }
    const [x0, x1, y0, y1] = f.box, [X, Y, Z] = axes(f.eye), D = 260, b = this.backdrop; if (b.userData.w !== x1 - x0 || b.userData.h !== y1 - y0) { b.geometry.dispose(); b.geometry = new THREE.PlaneGeometry((x1 - x0) * D, (y1 - y0) * D); b.userData.w = x1 - x0; b.userData.h = y1 - y0; }
    b.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); b.position.set(...f.eye.eye).addScaledVector(X, ((x0 + x1) / 2) * D).addScaledVector(Y, ((y0 + y1) / 2) * D).addScaledVector(Z, -D); b.frustumCulled = false;
  }
  setting(key: string, make: () => Setting): Made {
    let s = this.settings.get(key); if (s) { this.settings.delete(key); this.settings.set(key, s); return s; }
    // three places are kept: a talk that cuts between two, and the one that is coming in
    if (this.settings.size >= 3) { const [k0, o] = this.settings.entries().next().value!; dropGeos(o.near); if (o.far) dropGeos(o.far); if (o.sky) dropGeos(o.sky); for (const f of o.photos.values()) f.rt?.dispose(); this.settings.delete(k0); }
    s = { ...make(), photos: new Map() }; this.settings.set(key, s); return s;
  }
  /** the deep or the dark round everything: no place, no far picture. null: the place as it is */
  deep(kind: "water" | "vacuum" | null, /** a place that was described has its own deep or dark, with the things it names */ told = false) { if (told) kind = null; this.scene.background = kind ? deepSky(kind) : null; if (this.set) { this.set.near.visible = !kind; if (this.set.sky) this.set.sky.visible = !kind; } if (kind) this.backdrop.visible = false; }
  /** a form made once for its key; the same key twice in one picture is two copies of it */
  form(key: string, make: () => THREE.Object3D): THREE.Object3D {
    let k = key, c = this.forms.get(k), n = 0; while (c && c.used === this.tick) { k = `${key}#${++n}`; c = this.forms.get(k); }
    if (!c) { c = { o: n ? this.forms.get(key)!.o.clone() : make(), used: 0 }; this.forms.set(k, c); }
    c.used = this.tick; c.o.rotation.set(0, 0, 0); return c.o;
  }
  actor(who: string, recipe: Recipe, see: number, rough = false, far = false): Actor3 {
    const lite = !!this.q?.lite; rough ||= lite; far &&= lite; const cut = far ? this.tiny : rough ? this.rough : this.look, k = `${who}|${bodyOf(recipe).key}|${see.toFixed(1)}${far ? "|far" : ""}`; let a = this.actors.get(k);
    if (!a) { const fig = figure3(recipe, cut, see), face = (this.look.face ?? face3)(lite ? cut : this.look), outer = new THREE.Group(), inner = new THREE.Group(), hand = new THREE.Group(); inner.add(fig.root, face.root, hand); outer.add(inner); a = { fig, face, outer, inner, hand }; if (this.actors.size > 90) this.actors.clear(); this.actors.set(k, a); }
    return a;
  }
  /** the picture in a glass (shades3.ts): taken with the lamps of the place, the rest of it put away */
  /** what takes the pictures (none outside a browser) */
  get camera() { return this.r; }
  glass(id: string, twins: Twin[], pane: Pane, ground: string) { return glassPicture(this.r, this.scene, [this.stage, this.backdrop], id, twins, pane, ground); }
  begin() {
    this.tick++; this.stage.clear();
    if (this.forms.size > 260) for (const [k, c] of this.forms) if (c.used < this.tick - 400) { dropGeos(c.o); this.forms.delete(k); }
  }
  flame(p: [number, number, number], color: string, k: number) { this.rig.flame?.(p, color, k); }
  light(s: Made, cut: Cut) {
    // (the far picture first: it has lamps of its own, and those set last are the ones a look goes on to move, dim and put a fire into)
    this.set = s; this.stage.add(s.near); if (s.sky) { s.sky.renderOrder = -9; this.stage.add(s.sky); } this.hang(s, cut); this.rig.set(s.hour);
  }
  /** the engine's camera as the shot's eye */
  look3(e: Eye) { aim(this.cam, e); for (const o of this.stage.children) (o.userData.seen as ((e: Eye) => void) | undefined)?.(e); if (this.set) this.faces(this.set, e); if (this.set?.sky) this.set.sky.position.set(...e.eye); }
  /**
   * A list or a texture that goes to the card in the middle of a picture makes it put the half-finished one aside, and the edges come out a
   * hair different from those of the same picture drawn later. So what is new is sent ahead: a drawing of one corner of each new form.
   */
  private whole(scene: THREE.Scene, take: () => void) {
    const fresh: THREE.Mesh[] = [], known: THREE.Mesh[] = []; scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const u = [m.geometry.index, ...(Array.isArray(m.material) ? m.material : [m.material])].filter((q) => !!q); (u.every((q) => this.sent.has(q!)) ? known : fresh).push(m); u.forEach((q) => this.sent.add(q!)); });
    if (fresh.length) {
      const sh = this.r.shadowMap, due = sh.needsUpdate, had = fresh.map((m) => [m.geometry, m.geometry.drawRange.start, m.geometry.drawRange.count, m.frustumCulled] as const), masks = known.map((m) => m.layers.mask); sh.needsUpdate = false;
      for (const m of known) m.layers.disableAll(); for (const m of fresh) { m.geometry.setDrawRange(0, 3); m.frustumCulled = false; } take();
      // (back to front: two meshes may share a form)
      for (let i = fresh.length - 1; i >= 0; i--) { const [g, a, n, cull] = had[i]; g.setDrawRange(a, n); fresh[i].frustumCulled = cull; } known.forEach((m, i) => { m.layers.mask = masks[i]; }); sh.needsUpdate = due;
    }
    const m = this.r.info?.memory, t = m?.textures; take(); if (m && m.textures !== t) take();
  }
  private sent = new WeakSet<object>();
  /** three.js sorts by a ball round every form and measures it once: of what bends, waves or comes in numbers it would be the ball of the pose that was drawn first */
  measured() {
    this.stage.traverse((o) => { const m = o as THREE.SkinnedMesh & THREE.InstancedMesh; if (m.isSkinnedMesh) m.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(), 3); else if (m.isInstancedMesh) (m as { boundingSphere: THREE.Sphere | null }).boundingSphere = null; else if (m.isMesh) { const p = m.geometry.getAttribute("position") as THREE.BufferAttribute | undefined, u = m.geometry.userData; if (p && p.version !== (u.seen ?? 0)) { u.seen = p.version; m.geometry.boundingSphere = null; } } });
  }
  draw(out: HTMLCanvasElement, v: Eye, shadows: boolean) {
    const w = out.width, h = out.height, size = this.r.getSize(new THREE.Vector2()); if (size.x !== w || size.y !== h) { this.r.setPixelRatio(1); this.r.setSize(w, h, false); }
    this.look3(v); this.r.shadowMap.needsUpdate = shadows;
    this.whole(this.scene, () => { if (this.look.draw) this.look.draw(this.r, this.scene, this.cam, w, h); else this.r.render(this.scene, this.cam); });
    out.getContext("2d")!.drawImage(this.r.domElement, 0, 0);
  }
}
const engines = new Map<string, Engine>();
const boards = new Map<string, THREE.BufferGeometry>();
/** a board with every edge cut off once, its foot at 0: 44 triangles. A house has seventy (sills, crosses, awning strips), and none of them is wide enough for a thumb dent */
function board(w: number, h: number, d: number): THREE.BufferGeometry {
  const s = [w, h, d].map((v) => Math.round(Math.max(v, 0.035) * 500) / 1000), key = s.map((v) => v.toFixed(3)).join(), had = boards.get(key); if (had) return had;
  const r = Math.min(0.16, Math.min(...s) * 0.8), p: number[] = [], idx: number[] = [], id = (a: number, x: number, y: number, z: number) => (((x + 1) * 2 + (y + 1) + (z + 1) / 2) * 3 + a);
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) for (let a = 0; a < 3; a++) p.push(x * (s[0] - (a === 0 ? 0 : r)), y * (s[1] - (a === 1 ? 0 : r)) + s[1], z * (s[2] - (a === 2 ? 0 : r)));
  // each piece is turned outwards by where it lies
  const tri = (...t: number[]) => { const [A, B, C] = t.map((i) => new THREE.Vector3(p[i * 3], p[i * 3 + 1] - s[1], p[i * 3 + 2])), out = B.clone().sub(A).cross(C.clone().sub(A)).dot(A.clone().add(B).add(C)) > 0; idx.push(t[0], out ? t[1] : t[2], out ? t[2] : t[1]); }, quad = (a: number, b: number, c: number, e: number) => { tri(a, b, c); tri(a, c, e); };
  const at = (a: number, v: number, b: number, vb: number, vc: number) => { const q = [0, 0, 0]; q[a] = v; q[b] = vb; q[3 - a - b] = vc; return q as [number, number, number]; };
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3; for (const v of [-1, 1]) { quad(id(a, ...at(a, v, b, -1, -1)), id(a, ...at(a, v, b, 1, -1)), id(a, ...at(a, v, b, 1, 1)), id(a, ...at(a, v, b, -1, 1))); for (const u of [-1, 1]) quad(id(a, ...at(a, v, b, u, -1)), id(a, ...at(a, v, b, u, 1)), id(b, ...at(a, v, b, u, 1)), id(b, ...at(a, v, b, u, -1))); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, x, y, z), id(1, x, y, z), id(2, x, y, z));
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); if (boards.size > 600) boards.clear(); boards.set(key, g); return g;
}
/** a big box with the few points of a small one, but its edges no rounder than the full one's: blown up as it is, a hut would look like a loaf */
function wall(s: Shapes, w: number, h: number, d: number, k: number): THREE.BufferGeometry {
  const q = Math.min(1, Math.max(k, 0.026 / Math.min(w, h, d))), g = s.box(w * q, h * q, d * q).clone().translate(0, (-h * q) / 2, 0), p = g.getAttribute("position"), r = Math.min(0.16, Math.min(w, h, d) * 0.42), rq = Math.min(0.16, Math.min(w, h, d) * q * 0.42);
  const to = (v: number, half: number) => { const a = Math.abs(v), inn = half * q - rq; return Math.sign(v) * (a <= inn ? (a / (inn || 1)) * (half - r) : half - r + ((a - inn) / rq) * r); };
  for (let i = 0; i < p.count; i++) p.setXYZ(i, to(p.getX(i), w / 2), to(p.getY(i), h / 2) + h / 2, to(p.getZ(i), d / 2)); g.computeVertexNormals(); return g;
}
/** The look's forms with fewer corners, for a weak phone: a form decides by its size how finely it is cut, so it is made small and blown up. What is thin stays as it is */
function coarse(s0: Shapes & { rough?: Shapes }, k = 0.18): Shapes {
  const s = s0.rough ?? s0;
  const g = (least: number, make: (k: number) => THREE.BufferGeometry) => { const q = Math.min(1, Math.max(k, 0.026 / Math.max(0.001, least))); return q > 0.8 ? make(1) : make(q).clone().scale(1 / q, 1 / q, 1 / q); };
  return {
    box: (w, h, d) => (Math.min(w, h, d) < 0.4 ? board(w, h, d) : wall(s, w, h, d, k)), cyl: (a, b, h, x, z) => g(Math.max(a, b), (q) => s.cyl(a * q, b * q, h * q, x, z)), ball: (x, y, z) => g(Math.min(x, y, z), (q) => s.ball(x * q, y * q, z * q)),
    cone: (x, h, z, four) => g(Math.min(x, z), (q) => s.cone(x * q, h * q, z * q, four)), dome: (x, y, z) => g(Math.min(x, y, z), (q) => s.dome(x * q, y * q, z * q)), gable: (w, h, d) => g(Math.min(w, h, d), (q) => s.gable(w * q, h * q, d * q)),
    blade: s.blade, card: s.card, ring: s.ring, stick: s.stick,
  };
}
/** the pictures on the page that must be drawn again when the graphics card comes back */
export const redraws = new Set<() => void>();
export const engineOf = (look: Look3, q?: Quality) => {
  let e = engines.get(look.id); if (e && (e.lost || e.r.getContext?.().isContextLost() || (q && e.q && e.q.step !== q.step))) { /* its context goes too: dispose() alone leaves the textures, 35 MB for every step a test tries */ if (!e.lost) { e.gone = true; e.r.dispose(); e.r.forceContextLoss?.(); } engines.delete(look.id); e = undefined; }
  if (!e) { e = new Engine(look, undefined, q); engines.set(look.id, e); } return e;
};

// ───────────── what stands where ─────────────
/** how far in front of the eye somebody is: the floor row they stand on, or the piece they are on or behind */
function depthOf(a: ActorNow, placed: readonly Placed[]): number {
  const stood = (a as { stood?: number }).stood; if (stood !== undefined) return stood; // (on a stair or a deck: carry.ts knows how far off that is)
  const [id, spot] = a.spot.split("."), p = placed.find((q) => q.id === id), y = a.y + (a.lift?.dy ?? 0), row = depthAt(Math.max(FLOOR + 4, y));
  if (a.moveT < 0.98 && a.walking) return y < FLOOR + 222 ? Math.max(30, Math.min(row, WALL - 0.9)) : row;
  if (!p || !spot) return y < FLOOR ? 30.6 : row;
  const foot = footOf(p).depth;
  if (/^(in)$/.test(spot)) return WALL + (p.build ? -0.5 : 1.05); if (spot === "outside") return WALL - 0.9; if (spot === "hide") return foot + 1.4;
  if (/^branch/.test(spot)) return foot - 0.35; if (p.kind === "tree") return foot - 0.9;
  if (/top|roof/.test(spot)) return foot + 0.5; if (p.kind === "rickshaw") return spot === "driver" ? 30.42 : 30.44;
  if (/^(sit|lie|seat|driver)/.test(spot) && p.def.row !== "floor") return foot + ({ chair: 0.46, sofa: 0.62, bed: spot === "sit" ? 0.46 : 1.2, bench: 0.44, table: 0.9, desk: 0.9 }[p.kind] ?? (p.build ? 0.7 : 0.5));
  if (spot === "behind") return Math.max(foot + 1.75, row);
  return y < FLOOR + 222 && p.def.row !== "floor" ? foot - 0.6 : row;
}
/** seated: how far down the floor is, when there is any drop to speak of */
const seatDrop = (d: number, px: number) => (d > 30 ? Math.min(d, 0.26 * px) : undefined);
const smallKey = (s: Record<string, number>) => Object.entries(s).filter(([, v]) => v).map(([k, v]) => `${k}${v.toFixed(1)}`).join();

export function assemble(e: Engine, p: WorldProps, sf: ShotFrame, q: number, look: Look3, cut: Cut) {
  const { pl, p2, links } = sf, { layout, things, g } = pl, fps = p.timeline.fps || 30, indoor = p2.place ? !p2.place.outdoor : pl.plan.place === "room", hour = typeof pl.timeOfDay === "number" && (pl.shot as { timeOfDay?: unknown }).timeOfDay !== undefined ? Math.round(pl.timeOfDay * 2) / 2 : undefined;
  const wk = pl.shot.weather && pl.weatherIntensity !== undefined ? /* (as round as it is in the name of the place below: who asks first must not decide) */ Math.round(pl.weatherIntensity * 10) / 10 : undefined, out = indoor && (pl.dark || pl.blackout > 0.25), setNo = pl.shot.set ?? 0, add = (o: THREE.Object3D) => { e.stage.add(o); return o; };
  e.begin();
  const waits = parkedHere(p.timeline, p.index, pl.actors.map((a) => a.x));
  // the set belongs to the place, its hour, its weather and its state; the same one in every shot that plays there
  // (a described place that names things keeps them under water and in space; a composed street or an empty ground is put away)
  const now0 = nowOf(sf), round0 = deepOf(now0, sf.cam.kind === "lens" ? sf.cam.eye[1] : 9), told = !!round0 && !!p2.place && !(/^bare_[^~]*$/.test(p2.place.recipe)) && !!landOf(p2.place);
  const now = besides(now0, sf, told), nets = (now?.surfaces ?? []).filter(netted), land = nets.find((n) => n.kind !== "bounce" && /* (water that comes over a street has the street under it) */ !/^(?:flood|beyond)$/.test(n.id)), round1 = (pl.shot as { world?: { place?: { ground?: string; horizon?: { kind?: string } } } }).world?.place, sea = !!land && round1?.ground === "water" && round1.horizon?.kind === "sea";
  // a place stands behind the whole of a game
  const wb = worldOf(pl.shot), reach = (wb?.arena && gamesOf(wb)?.depthOfGame(wb.arena)) || 0;
  const under = (pl as Machined).machines?.find((n) => n.m.under)?.m.low; const s = e.setting(`${under ?? ""}|${reach}|${p2.place ? `${p2.place.recipe}|${p2.place.seed}` : ""}|${setNo}|${pl.shot.weather ?? ""}|${JSON.stringify(pl.plan)}|${hour}|${wk?.toFixed(1)}|${out}${pl.blackout > 0.25}${pl.dark}${pl.night}|${p2.travel ? `${p2.travelNow?.region}${p2.travel.carrier}` : ""}${waits ? "w" : ""}|${land?.mat ?? ""}${sea ? "sea" : ""}${told ? round0 : ""}`, () => { const o = { reach, ...(under ? { low: under * 3.14 } : {}), ...(told ? { deep: round0 } : land ? { bare: { col: (MAT[land.mat] ?? MAT.earth)[1], wet: (MAT[land.mat] ?? MAT.earth)[0] === "water", ...(sea ? { sea } : {}) } } : {}), weather: pl.shot.weather, ...(p2.travel ? { ride: { region: p2.travel.carrier === "plane" ? "sky" : p2.travelNow?.region ?? "village", water: bedOf(p2.travel) === "water" } } : {}), set: pl.plan, plan: waits ? unparked(p2.place) : p2.place, placed: layout.placed, hour, weatherK: wk, seed: (pl.seed || 7) + setNo, out, lamp: indoor && pl.dark && !(pl.blackout > 0.25), dark: pl.dark || (pl.night && !indoor) ? 1 : 0, look }; return (look.setting?.(o.plan, o)) || setting3(o); }); e.light(s, cut); e.deep(round0, told);
  for (const n of nets) { const o = e.form(`net|${n.id}|${n.kind}|${n.mat}`, () => { const w: Net = surfaceNet(look, n, n.kind === "bounce" ? { half: 2.4, far: 1.6, near: 1.6, nx: 28, nz: 18 } : /* (the bed of the sea goes on under the page, however far off the lens stands) */ n.id === "beyond" ? { half: 40, far: 34, near: -1.9 } : n.id === "bed" ? { half: 50, far: 34, near: 48, nx: 84, nz: 64 } : e.q?.lite ? { nx: 56, nz: 40 } : {}); w.mesh.userData.net = w; return w.mesh; }); (o.userData.net as Net).at(n, now!.sec); add(o); }
  if ((pl as Machined).machines?.length) machines3({ look, form: (k, f) => e.form(k, f), add }, (pl as Machined).machines!, (pl as Machined).aboard ?? [], cut?.eyes[1].eye);
  if (now) holds3({ look, form: (k, f) => e.form(k, f), add }, now, (w) => (p.timeline.things ?? []).some((q) => q.id === w || (w === "board" && /\b(?:surf|snow|skate)?board\b|\bskis?\b/i.test(q.what))), cut?.eyes[1].eye);
  const night = s.hour.dark > 0.45, dark = s.hour.dark > 0.45 || out, era = pl.era && pl.era.era !== "timeless" ? pl.era.year ?? pl.era.era : undefined;
  const planned = (th: Thing, st?: Record<string, number>, keyed?: Set<string>) => modelOf(th) || solidOf(th) ? null : planOfThing(th, p.timeline.template, st ? propStateOf(st, keyed ?? new Set()) : undefined, era);
  /** a designed thing or a library prop as a form with its foot at 0, `k` stage units tall for its 100 canvas */
  const thing = (th: Thing, px: number, st?: Record<string, number>, keyed?: Set<string>): THREE.Group => {
    const so = solidOf(th); if (so) { const o = e.form(`so|${th.id}`, () => so.make(look)), w = new THREE.Group(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(px / 100); dripping(o, g / fps); w.add(o); return w; }
    const mv = movingForm((k, make) => e.form(k, make as () => THREE.Group), th, look); if (mv) { mv.scale.setScalar(px / 100); const w = new THREE.Group(); w.add(mv); return w; }
    // (a car is the car of the streets, not a plank on wheels made from its side view)
    const ride = /^(car|bus|cng|rickshaw|motorbike|bicycle|cycle|train|truck|van):/.exec(planned(th)?.signature ?? "")?.[1] ?? (th.prop || th.picture ? undefined : RIDE_WORDS.find(([re]) => re.test(th.what))?.[1]); if (ride && RIDES.has(ride)) { const o = e.form(`thv|${th.id}`, () => { const f = vehicleForm(look, ride, (th.id.length * 0.37 + (th.id.charCodeAt(th.id.length - 1) % 5) * 0.21) % 1), b = new THREE.Box3().setFromObject(f), k = th.prop ? 0.85 / Math.max(0.1, b.max.y - b.min.y) : 1 / Math.max(0.1, b.max.y - b.min.y, b.max.x - b.min.x), g = new THREE.Group(); f.scale.multiplyScalar(k); f.position.y -= b.min.y * k; g.add(f); return g; }), w = new THREE.Group(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(px / 100); w.add(o); return w; }
    const plan = planned(th, st, keyed), flat = plan ? thingOfPlan(plan) : modelOf(th) ?? th, o = e.form(`th|${th.id}|${plan ? `${plan.signature}|${JSON.stringify(plan.state)}` : flat.parts.length}`, () => thingForm(flat, look, th.id.length * 7)), w = new THREE.Group(); o.position.set(0, 0, 0); o.scale.setScalar(px / 100); w.add(o); return w;
  };
  /** how big a small thing is in a hand, and so everywhere else too: a phone is no bigger on the ground than at the ear */
  const handy = (th: Thing, hp: ReturnType<typeof planned>) => (solidOf(th)?.px ?? /* (a cup is a cup, not a bucket, whatever height the story gave it) */ (isCup(th) ? Math.min(70, Math.max(50, (th.height ?? 0.12) * 520)) : hp ? heldScale(hp, th) * Math.max(hp.w, hp.h) : Math.min((th.height ?? 0) > 0.42 ? 400 : 250, Math.max((th.height ?? 1) < 0.11 ? 36 : modelOf(th) ? 60 : 46, (th.height ?? 0.3) * 520))));
  /** the outline a thing is measured by */
  const flatOf = (th: Thing, plan: ReturnType<typeof planned>) => solidOf(th) ?? (plan ? thingOfPlan(plan) : modelOf(th) ?? th);
  const acting = new Set(pl.actors.map((a) => a.who)), inHand = new Set(pl.actors.map((a) => a.held).filter(Boolean));
  // ── a ride: the world goes past the carrier ──
  const forms = { form: (k: string, f: () => THREE.Object3D) => { const o = e.form(k, f); return o; }, add, look, hour: s.hour };
  const known = recipesOf({ characters: pl.chars, things: p.timeline.things ?? [], template: p.timeline.template } as Parameters<typeof recipesOf>[0]), /* (whoever nobody designed, the hired puller of a rickshaw, is an ordinary person here too) */ extra = pl.actors.filter((a) => !known.has(a.who) && !a.thingPx).flatMap((a) => { const r = recipeFor(p.timeline, a.who); return r ? [[a.who, r] as const] : []; }), cast = extra.length ? new Map([...known, ...extra]) : known;
  // whoever pedals, each on their own vehicle, and the pedals brought up to their legs
  const vehicleOf = (a: ActorNow) => (p2.travel ? fleetOf(p2.travel).find((v) => (v.id ?? v.carrier) === (onVehicle(a.spot) ?? onVehicle(a.from))?.v) ?? p2.travel : null);
  const riders3 = p2.travel ? pl.actors.filter((a) => a.ride?.crank && cast.get(a.who)).map((a) => { const v = vehicleOf(a)!; return { who: a.who, id: v.id ?? v.carrier, pedals: pedalsFor(bodyOf(cast.get(a.who)!), a) }; }) : [];
  const before = e.stage.children.length; if (p2.travel && p2.travelNow) rideNow(forms, p2.travel, p2.travelNow, p2.sec * pl.shotT, Object.fromEntries(riders3.map((q) => [q.id, { up: q.pedals.up, r: q.pedals.r, phase: q.pedals.phase }])));
  const carrier = p2.travel ? e.stage.children.slice(before) : [];
  // from beyond the road, the row of houses and trees we look out from is not there: it would pass between the lens and the riders (a row keeps its depth, so it is so for the whole set-up)
  if (p2.travel) { const z = cut.eyes[1].eye[2], road = -depthAt(carrierAnchor(p2.travel).y); for (const o of carrier) o.visible = !(z < road - 1 && o.position.z > z - 1.5 && o.position.z < road - 1); }
  if (waits) { const o = e.form(`ve|${waits.tr.carrier}`, () => vehicleForm(look, waits.tr.carrier, 0.4)); stand(o, waits.x, waits.y, parkedDepth(waits.y), 0.9); o.scale.x *= waits.x < W / 2 ? 1 : -1; add(o); }
  // a mat somebody was found on, and what they had there
  for (const q of (pl.shot.surfaces ?? []) as { id?: string; support?: string; x0?: number; x1?: number }[]) {
    if (q.support !== "mat" || q.x0 === undefined || q.x1 === undefined || pl.shot.crowds?.length) continue; const eggs = q.id === "mat_eggs", x = ((q.x0 + q.x1) / 2) * 10.8, d = depthAt(FLOOR + 258), o = e.form(`mat|${eggs}`, () => matForm(look, eggs)); stand(o, x, FLOOR + 258, d); o.scale.x *= x < W / 2 ? 1 : -1; add(o);
  }
  // ── the set ──
  const gone = replaced3(sf);
  /** the pieces as they are drawn, for whoever is on one of them (seats3.ts) */
  const glassy: [string, Thing, THREE.Object3D, number, number][] = []; // things with a glass, the px of one of their units
  const drawn = new Map<string, { o: THREE.Object3D; mid: number; half: number; depth: number; row: number; steps: boolean; rim?: number; r: number }>();
  for (const { p: pc, st: st0 } of pl.pieces) {
    if (p2.travel) break; if (gone.has(pc.id)) continue; const st: Record<string, number> = pc.kind === "tree" && pl.actors.some((a) => a.spot.startsWith(`${pc.id}.branch`)) ? { ...st0, sat: 1 } : { ...st0 }; if (pc.kind === "bed" && pl.actors.some((a) => a.spot === `${pc.id}.lie`)) { st.used = 1; st.blanket = 0; }
    const { row, depth } = footOf(pc), holder = new THREE.Group(), mid = pc.x + pc.w / 2; let o: THREE.Object3D;
    if (pc.kind === "thing") {
      const th = pc.thing ? things.get(pc.thing) : undefined; if (!th || acting.has(pc.thing!) || inHand.has(pc.thing!)) continue;
      const plan = planned(th), px = plan ? (pieceScale(plan, th) * Math.max(plan.w, plan.h)) / 0.94 : Math.min(900, (th.height ?? 1) * 640), keyed = new Set<string>(); for (const c of pl.shot.curves ?? []) if (c?.target === pc.id) keyed.add(c.param); for (const k of pl.shot.setKeys ?? []) if (k?.piece === pc.id) for (const n of ["open", "on"] as const) if (k[n] !== undefined) keyed.add(n);
      o = thing(th, px, st, keyed); stand(holder, mid, FLOOR + row, depth); holder.add(o); if (isMirror(th) || isScreen(th)) glassy.push([pc.thing!, th, o, mid, px]); const sd = solidOf(th) ? o.children[0].userData as { steps?: boolean; rim?: number; r?: number } : null; if (sd) drawn.set(pc.id, { o: holder, mid, half: px / 2, depth, row, steps: !!sd.steps, r: (sd.r ?? 0) * px, ...(sd.rim ? { rim: sd.rim * px } : {}) }); else if (/\bsteps\b|stair|সিঁড়ি|সিঁড়ি/i.test(th.what ?? "")) o.scale.x *= 1.75, o.scale.z *= 2.4;
      const mo = thingMotion(th, g) as { dx?: number; dy?: number; rot?: number }; o.position.set((mo.dx ?? 0) / 100, -(mo.dy ?? 0) / 100, 0); o.rotation.z = -((mo.rot ?? 0) * Math.PI) / 180;
    } else if (pc.build) { o = e.form(`bu|${pc.id}|${pc.build.id}|${night}`, () => buildForm(pc.build!, look, dark)); o.position.set(0, 0, 0); o.scale.setScalar(1); stand(holder, mid, FLOOR + row, depth); holder.add(o); }
    else {
      const def = PIECES[pc.kind]; if (!def) continue;
      const live = pc.kind === "clock" || (pc.kind === "tv" && (st.on ?? 0) > 0.5), now: Now = { night, dark, room: indoor, st, frame: live ? g : q };
      o = e.form(`pc|${pc.kind}|${pc.color ?? ""}|${pc.label ?? ""}|${night}|${dark}|${smallKey(st)}|${pc.kind === "clock" ? Math.floor(g / 60) : pc.kind === "tv" && live ? Math.floor(g / 20) % 3 : (st.knock ?? 0) > 0.02 ? g % 8 : ""}`, () => { const b = new Px(look, row); def.make(b, pc, now); return b.build(pc.kind.length * 13 + pc.w); });
      o.scale.set(pc.flip ? -1 : 1, 1, 1); o.position.set(pc.flip ? pc.w / 100 : 0, 0, 0); stand(holder, pc.x, FLOOR + row, depth); holder.add(o);
      // what the TV shows: the story's own picture, on the glass
      if (pc.kind === "tv" && live) { const show = thing((pc.thing && things.get(pc.thing)) || TV_SHOW, 328); show.scale.z = 0.35; show.position.set(1.8, (row + 508) / 100, 0.46); holder.add(show); }
      if (pc.kind === "tree") for (const who of ["branch", "branch2"]) if (pl.actors.some((a) => a.spot === `${pc.id}.${who}`)) { const l = e.form(`limb|${pc.w}`, () => limbForm(look, pc.w / 2, BRANCH.dx, BRANCH.dy)); l.position.copy(o.position); l.scale.copy(o.scale); holder.add(l); break; }
    }
    // knocked over, or taking off
    const lift = pl.act.lifted[pc.id], fall = pl.act.topple[pc.id], u = 100 * pxAt(depth) / 100;
    if (lift) { holder.position.x += lift.dx * u; holder.position.y += lift.dy * u; turnAbout(holder, -lift.rot, pc.kind === "thing" || pc.build ? 0 : (pc.w / 2) * u, 160 * u); }
    else if (fall) { holder.position.x += fall.slide * u; turnAbout(holder, -fall.angle, (pc.kind === "thing" || pc.build ? 0 : pc.w / 2) * u + (fall.angle > 0 ? 0.3 : -0.3) * pc.w * u, 0); }
    holder.userData.piece = pc.id; add(holder); if (!drawn.has(pc.id)) drawn.set(pc.id, { o: holder, mid, half: pc.w / 2, depth, row, steps: false, r: 0 });
  }
  // ── people and creatures ──
  // somebody taller bows to what is held to their ear or their mouth, as far as the stage has not bowed them already: a short arm gets there, and past no face
  const spill = spillNow(pl.shot, p.durationInFrames * pl.shotT, p.durationInFrames);
  const hugs = p2.travel ? new Map<string, never>() : hugsOf(pl.touch, pl.actors), people = embraced(elbowRoom(pl.actors, (a) => { const r = cast.get(a.who); if (!r || p2.travel) return 0; const b = bodyOf(r), arm = b.limbs.find((l) => l.use === "arm"); return (Math.max(b.girth(0.4).rx, Math.abs(arm?.at[0] ?? 0)) + (arm?.end ?? 0) * 1.6) * unitPx(a, b); }, (a) => !!pl.touch?.[a.who] || !!pl.shot.actions?.some((x: { who?: string; to?: string }) => x.to && (x.who === a.who || x.to === a.who))).map((a) => (spill?.by === a.who ? stumbled(a, spill.age) : a)).map((a) => {
    const by = a.at && a.pose.hip > 200 /* (whoever knelt down to it is there already) */ ? pl.actors.find((b) => b !== a && b.at && b.pose.hip > 100 && (b.x - a.x) * a.face > 0 && /\.(?:ear|mouth)$/.test(pl.touch?.[b.who]?.target ?? "") && pl.touch![b.who].target!.startsWith(`${a.who}.`)) : undefined, r = by && cast.get(a.who); if (!by || !r) return a;
    const k = Math.max(0, Math.min(1, (by.y + by.at!.head.y - a.y - a.at!.head.y - 30) / 170)) * (pl.touch![by.who].k ?? 1), b = { ...a, pose: { ...a.pose, lean: Math.min(9, Math.max(a.pose.lean, 9 * k)), head: a.pose.head + 12 * k } }; return k < 0.02 && a.pose.lean <= 34 ? a : { ...b, at: spotsOf(b, r, g / fps) };
  }), hugs, cast);
  // two on one bench of a rickshaw sit side by side across it, the shorter one on our side, so both are seen from the lap up
  const bench = p2.travel && fleetOf(p2.travel).some((v) => v.carrier === "rickshaw") ? people.filter((a) => vehicleOf(a)?.carrier === "rickshaw" && !(p2.travel!.told && a.layer !== "ride") && !a.ride && a.at && cast.get(a.who)).sort((a, b) => bodyOf(cast.get(a.who)!).H - bodyOf(cast.get(b.who)!).H).map((a) => a.who) : [], aside = (who: string) => { const i = bench.indexOf(who), n = bench.length; return i < 0 || n < 2 ? 0 : (i / (n - 1) - 0.5) * 0.76; };
  /** on a flight of stairs: how far up (0 its foot .. 1 the top), when their way there or back is on foot */
  const climbs = (a: ActorNow) => { const up = a.spot.endsWith(".top"), s = up ? a.spot : a.walking && a.moveT < 1 && a.from?.endsWith(".top") ? a.from : null, h = s ? drawn.get(s.split(".")[0]) : undefined; if (!h?.steps) return null; const leap = !!pl.shot.actors?.[a.who]?.some((k: { by?: string; at?: string }) => k.by === "leap" && k.at === a.spot) && a.moveT < 1; return { h, u: up ? (a.walking || a.moveT < 1 ? a.moveT : 1) : 1 - a.moveT, leap, other: up ? a.from : a.spot }; };
  const shots = (p.timeline.staging?.shots ?? []) as { actions?: { kind: string; to?: string; thing?: string }[]; wears?: { who: string; kind: string; on?: boolean }[] }[];
  /** food somebody was given is gone by the second scene after */
  const eaten = (who: string, id: string) => { if (!/food|paratha|porota|ruti|roti|bread|rice|bhat|egg|sweet|cake|fish|banana|mango|milk|ভাত|পরোটা|রুটি|মিষ্টি|দুধ/i.test(things.get(id)?.what ?? "")) return false; let j = -1; for (let i = 0; i <= p.index; i++) if (shots[i]?.actions?.some((x) => x.kind === "give" && x.to === who && x.thing === id)) j = i; return j >= 0 && p.index > j + 1; };
  /** a cane that is put away later in the story is in the hand until then; one left behind is not drawn */
  const dressed = (a: ActorNow, r: Recipe | undefined): Recipe | undefined => { if (!r) return r; if (a.off?.includes("stick")) return unladen(a, r); return unladen(a, !r.carried.length && !a.held && shots.some((x) => x.wears?.some((q) => q.who === a.who && q.kind === "stick" && q.on === false)) ? caned(r) : r); };
  const wx = (x: number, d: number) => (x - W / 2) * pxAt(d);
  /** where somebody is in the world: on the drawn piece they sit or stand on, else where the stage has them */
  const perch = (a: ActorNow, y: number, d0: number): { x: number; y: number; z: number; d: number; /** the drawn thing under each foot */ under?: THREE.Object3D; ramp?: boolean } => {
    const c0 = (a as ActorNow & Placing).carried; if (c0) return { x: c0.at[0] * METRE, y: c0.at[1] * METRE, z: c0.at[2] * METRE - 30, d: 30 - c0.at[2] * METRE };
    const w = at(a.x, y, d0), stay = { x: w[0], y: w[1], z: w[2], d: d0 }; if (a.lift) return stay;
    if (p2.travel) { if (a.ride || !bench.includes(a.who)) return stay; const t = topAt(carrier, w[0], w[2], w[1] + 0.9, w[1] - 0.5); return t === null ? stay : { ...stay, y: t }; }
    const c = climbs(a), h = c?.h ?? drawn.get(a.spot.split(".")[0]);
    if (c) {
      const { u, leap } = c, d = c.h.depth, left = c.h.mid - c.h.half, X = Math.min(a.x, 1000), top = topAt(c.h.o, wx(X, d), -d, 12, 0) ?? w[1], rampAt = (x: number) => Math.max(0, ((x - left) / (2 * c.h.half)) * 0.84 * 2 * c.h.half * pxAt(d));
      if (u >= 1) return { x: wx(X, d), y: top, z: -d, d, under: c.h.o };
      const o = (c.other && (floorSpot(c.other) ?? layout.spots[c.other])) || { x: left - 90, y: FLOOR + c.h.row + 60 }, od = depthAt(Math.max(FLOOR + 40, o.y));
      // a leap goes over in the stage's own arc, from the step they really stood on
      if (leap) { const k = 1 - u, dd = d * u + od * k, q = at(a.x, y, dd), lie = at(X, FLOOR + c.h.row - 1.68 * c.h.half, d)[1] - top; return { x: q[0], y: Math.max(0, q[1] - lie * u), z: q[2], d: dd }; }
      // to the foot of the stairs, then up, step by step
      const foot = left - 34, l0 = Math.hypot(foot - o.x, (od - d) * 60), l1 = (X - foot) * 1.15, s0 = l0 / (l0 + l1); if (u < s0) { const k = u / s0, dd = od + (d - od) * k; return { x: wx(o.x, od) + (wx(foot, d) - wx(o.x, od)) * k, y: 0, z: -dd, d: dd }; }
      const k = (u - s0) / (1 - s0), x = foot + (X - foot) * k, last = Math.max(0, (k - 0.86) / 0.14); return { x: wx(x, d), y: rampAt(x) * (1 - last) + top * last, z: -d, d, under: c.h.o, ramp: true };
    }
    // seated, or up on top of something: its own top, as they settle
    const sits = a.pose.hip < 100 && Math.abs(a.pose.lean) < 55, on = h && a.spot.includes(".") && (sits ? /\.(?:sit|seat)/.test(a.spot) : /\.top$/.test(a.spot)); if (!on) return stay;
    const k = Math.min(1, a.moveT) * (sits ? Math.min(1, (100 - a.pose.hip) / 60) : 1), t = topAt(h!.o, w[0], w[2], w[1] + 0.75, w[1] - 1.1); return t === null ? stay : { ...stay, y: w[1] + (t - w[1]) * k };
  };
  const sinks = (who: string): Play["touch"][string] | undefined => { const q = emptied(pl.shot, who, p.durationInFrames * pl.shotT, p.durationInFrames), now = pl.touch?.[who]; return q && !((now?.k ?? 0) >= q.k) ? ({ ...(now ?? {}), kind: "hold", target: q.target, k: q.k, at: { x: 0, y: 0 } } as unknown as Play["touch"][string]) : undefined; };
  const spots3 = people.map((a) => { const d = depthOf(a, layout.placed); return { who: a.who, x: wx(a.x, d), z: -d }; });
  const solved: { a: ActorNow; f: ReturnType<typeof solve>; n: Actor3; k: number }[] = []; /* how long what each one holds is, body units */ const hpxOf = new Map<string, number>();
  for (const a0 of people) {
    const bound = links.bodies[a0.who]?.w ?? 0, a = perform(drawnAt(a0, bound, !!links.bodies[a0.who]?.on), pl, { timeline: p.timeline, scene: p.scene, index: p.index, dur: p.durationInFrames, bound: hugs.has(a0.who) ? 1 : bound }), cut = p2.regions.length ? actorCut(p2.regions, a, g) : null, ay = a.y + (cut?.sink ?? 0);
    if (a.variant === "none" || a.variant === "hidden") continue;
    const alpha = Math.max(0.08, Math.min(1, (a.tune?.alpha ?? 1) * (a.variant === "double" ? 0.45 : a.variant === "shadow" ? 0.6 : 1))), th = a.thingPx ? things.get(a.who) : undefined, depth0 = p2.travel?.told && a.layer !== "ride" ? depthAt(Math.max(FLOOR + 40, a.y)) : p2.travel ? depthAt(carrierAnchor(vehicleOf(a)!).y) + (a.ride ? 0 : 0.1 + aside(a.who)) : depthOf(a, layout.placed), spot3 = perch(a, ay, depth0), depth = spot3.d, recipe = dressed(a, cast.get(a.who)) ?? (th ? null : recipeOf(pl.chars.find((c) => c.id === a.who) ?? ({ id: a.who, name: a.who } as never)));
    if (!recipe) { if (th) { const o = thing(th, a.thingPx!); const h = new THREE.Group(); h.add(o); stand(h, a.x, a.y, depth); h.scale.x *= a.face; const mo = thingMotion(th, g) as { dx?: number; dy?: number; rot?: number }; o.position.set((mo.dx ?? 0) / 100, -(mo.dy ?? 0) / 100, 0); o.rotation.z = -((mo.rot ?? 0) * Math.PI) / 180; add(h); } continue; }
    const n = e.actor(a.who, recipe, Math.round(alpha * 10) / 10), body = n.fig.body, px = unitPx(a, body), speaking = pl.speaker?.who === a.who && pl.talking;
    const toRim = !!a.held && !!drawn.get(a.spot.split(".")[0])?.rim && a.spot.endsWith(".mouth"), rimTh = toRim && !eaten(a.who, String(a.held)) ? things.get(a.held as string) : undefined, heldTh = a.held && !toRim && bound < 0.5 && !((hugs.get(a.who) as { k: number } | undefined)?.k! > 0.35) /* (in a hug it is out of the way) */ ? stoodOff(things.get(a.held) ?? builtIn(a.held), recipe) : undefined, hp = heldTh ? planned(heldTh) : null, share3 = heldTh ? sharedSize(p.timeline, heldTh.id) : null, child = Math.max(0.5, Math.min(1, (share3?.H ?? body.H) * 1.05)), own = heldTh ? handy(heldTh, hp) : 0, shown = !!heldTh && SHOWN.test(`${heldTh.id} ${heldTh.what}`), laid = heldTh && !a.ride && !shown ? solidOf(heldTh)?.carry : undefined, hpx0 = !heldTh ? 0 : /* (what came off a head is as big in the hand as it was on it) */ /\bwig|পরচুলা/i.test(`${heldTh.id} ${heldTh.what}`) ? 1.9 * (share3?.head ?? body.head.rx) * px : heldTh.picture ? Math.max(own * (share3 ? px / GROWNUP : a.scale), (share3?.H ?? body.H) * px * 0.42) : laid && body.form === "upright" ? Math.min(own * a.scale, 2 * chestOf(body) * laid * px) : own < 130 ? own : hp ? own * (share3 ? px / GROWNUP : a.scale) * ((share3?.H ?? body.H) < 0.8 ? child : 1) : Math.max(70, own * child) * Math.min(1.1, share3 ? px / GROWNUP : a.scale); /* (nothing held is so small that the fist round it hides it) */ const hpx = heldTh && !heldTh.picture && !laid ? Math.max(hpx0, Math.min((share3?.H ?? body.H) * px * 0.4, (share3?.end ?? body.limbs.find((l) => l.use === "arm")?.end ?? 0) * px * 3)) : hpx0;
    const held3 = (a as ActorNow & Placing).carried, act: Acting = actingFor3(held3?.free ? ({ ...a, carried: { ...held3, heading: held3.free.yaw * a.face } } as ActorNow) : a, body, px, { talk: Math.max(speaking ? pl.talk : 0, laughs(a.act, g)), blink: a.emote === "sleep" || a.mood === "sleepy" && a.pose.lean < -45 ? true : (g + a.who.length * 31) % 96 < 5, floorPx: a.pose.hip < 100 && !a.ride && !a.lift ? seatDrop(spot3.y === at(a.x, ay, depth)[1] ? rowOf(depth) - a.y : spot3.y / pxAt(depth), px) : undefined, held: heldTh ? hpx : 0, frame: g, speaking, links: bound, seed: pl.seed, sec: g / fps, recipe, touch: hugs.has(a.who) ? undefined : sinks(a.who) ?? pl.touch?.[a.who], shield: pl.act.pose[a.who]?.name === "startled" && !!pl.shot.actions?.some((x: { to?: string; kind: string }) => x.to === a.who && /throw|hit|kick/.test(x.kind)) ? pl.act.pose[a.who].w : 0, far: !a.ride && recipe.plan === "biped" && !!pl.shot.steps?.some((x: { who: string; target?: string; part?: string }) => x.who === a.who && x.part !== "graspers" && /\.(?:ear|mouth|cheek|face|eyes|forehead|chin|nose|head|hair)$/.test(x.target ?? "") && !x.target!.startsWith("self.")), self: a0, actors: people });
    // an animal looking out of a tank stands up in it, its paws on the rim, everything below the neck inside
    const mouth = a.spot.endsWith(".mouth") ? drawn.get(a.spot.split(".")[0]) : undefined, inTank = mouth?.rim && body.form === "level" ? mouth : undefined; if (inTank) { act.post = "sit"; act.settle = 1; act.walk = undefined; }
    const f = solve(body, act, g / fps); if (!a.ride && !inTank && !held3) look.stance?.(f);
    // both shoes are on the pedals, however short the legs are: clay (and cloth) gives
    // in a closed carrier the legs are drawn up on the seat, inside the body (on a boat, inside the hull): nobody's feet come out through its side
    if (p2.travel && !(p2.travel.told && a.layer !== "ride") && (glassOf(vehicleOf(a)!) || (vehicleOf(a)!.carrier === "boat" && a.pose.hip < 100)) && !a.thingPx) for (const l of body.limbs) if (l.use === "leg" && l.seg.length === 2 && f.bones[`${l.id}.0`]) { const h = f.bones[`${l.id}.0`].p; plant(f, l.id, [h[0] * 0.6, h[1] - 0.04 * body.H, h[2] + 0.1 * body.H], [0, 0.6, 1], 2); }
    const pedals = a.ride?.crank ? riders3.find((q) => q.who === a.who)?.pedals : undefined; if (a.ride && act.ride?.rests) for (const l of body.limbs) { const at0 = l.use === "leg" && l.seg.length === 2 ? footNow(f, l.id) : null, q = (pedals && a.ride.crank ? pedals.at(act.ride.rests) : act.ride.rests)[l.side > 0 ? 1 : 0]; if (at0) { const y = q[1] + (act.lift ?? 0); if (Math.hypot(at0[1] - y, at0[2] - q[2]) > 0.02) plant(f, l.id, [at0[0] * 0.8, y, q[2]], [l.side * 0.35, 0.3, 1], 2); } }
    const v = inTank ? { ...viewOf(f), yaw: 34 } : viewOf(f), hug = hugs.get(a.who) as { k: number } | undefined; /* (they face whom they mean, wherever the lens is; the mirror stays with `face`, so nobody's parting jumps) */ if (!a.ride && !inTank && a.pose.lean > -45 && body.form !== "level") v.yaw = faceKept(sf, a, spots3, headingOf(sf, a, spots3)) * a.face; if (hug) v.yaw += (44 - v.yaw) * hug.k;
    // a flat thing lies on both arms; a receiver is at its owner's ear, also when they have lain down with it
    const T1 = pl.touch?.[a.who], gets = /\.(?:front|hand)$/.test(T1?.target ?? "") ? people.find((q) => T1!.target!.startsWith(`${q.who}.`)) : undefined, both = laid && f.held[0] && !hug ? carry(f, hpx / px, T1, gets?.at && a0.at ? Math.max(0, Math.min(0.3 * body.H, (gets.y + gets.at.belly.y - a0.y - a0.at.belly.y) / px - 0.04 * body.H)) : 0) : null, lies = a.pose.lean < -45, ear = heldTh && (solidOf(heldTh)?.ear || T1?.target === "self.ear" && /phone|mobile|ফোন|মোবাইল/i.test(`${heldTh.id} ${heldTh.what}`)) && f.held[0] && (lies || T1?.target === "self.ear") ? atEar(f, lies ? 1 : T1?.k ?? 1, v.yaw) : null; if (both ?? ear) f.held[0].at = (both ?? ear)!;
    n.inner.rotation.set(((v.pitch ?? 0) * Math.PI) / 180, (v.yaw * Math.PI) / 180, 0, "XYZ");
    const k = px * pxAt(depth); n.outer.position.set(spot3.x, spot3.y, spot3.z); n.outer.scale.set(k * a.face, k, k); n.outer.rotation.set(0, 0, 0);
    // whoever steers has both palms on the grips of this very vehicle: seen from the front or from above a hand beside them shows
    if (a.ride && !a0.held && p2.travel) {
      const l = fleetOf(p2.travel), v = vehicleOf(a), grip = v && GRIPS[v.carrier], o = v && carrier[carrier.length - l.length + l.indexOf(v)]; if (grip && o) {
        o.updateMatrixWorld(true); n.outer.updateMatrixWorld(true); const to = n.inner.matrixWorld.clone().invert().multiply(o.matrixWorld), q = [-1, 1].map((i) => new THREE.Vector3((grip[0] + barShift(v!)) / 100, grip[1] / 100, (i * grip[2]) / 100).applyMatrix4(to)).sort((x, y) => x.x - y.x);
        for (const m of body.limbs) { const S = f.bones[`${m.id}.0`]?.p; if (m.use !== "arm" || m.seg.length !== 2 || !S) continue; const g3 = m.side < 0 ? q[0] : q[1], d = [g3.x - S[0], g3.y - S[1], g3.z - S[2]], len = Math.hypot(...d), back = m.end * 0.9; if (len > (m.seg[0] + m.seg[1] + back) * 1.45) continue; plant(f, m.id, [g3.x - (d[0] / len) * back, g3.y - (d[1] / len) * back + m.end * 0.3, g3.z - (d[2] / len) * back], [m.side * 0.8, -0.7, -0.4], 1.4); }
      }
    }
    if (inTank) {
      const D = inTank.depth, X = wx(inTank.mid, D), rim = inTank.rim! * pxAt(D), h = new THREE.Vector3(...f.bones.head.p); n.outer.scale.set(k * a.face, k, k); n.outer.position.set(0, 0, 0); n.outer.updateMatrixWorld(true); h.applyMatrix4(n.inner.matrixWorld);
      n.outer.position.set(X - h.x, rim + body.head.h * k * 0.8 - h.y, -D + inTank.r * pxAt(D) * 0.25 - h.z); n.outer.updateMatrixWorld(true); const back = n.inner.matrixWorld.clone().invert();
      for (const l of body.limbs) if (l.use === "leg" && l.stand[2] > 0) { const w = l.side * a.face * 0.42, q = new THREE.Vector3(X + Math.sin(w + 0.35 * a.face) * inTank.r * pxAt(D), rim + l.end * k * 0.35, -D + Math.cos(w + 0.35 * a.face) * inTank.r * pxAt(D) * 0.98).applyMatrix4(back); plant(f, l.id, [q.x, q.y, q.z], [l.side * 0.6, 0.6, 0.2]); }
      // the tail stays down inside
      for (const b of Object.keys(f.bones)) if (/^tail/.test(b)) f.bones[b] = { ...f.bones[b], p: f.bones.s0.p, x: [0.01, 0, 0], y: [0, 0.01, 0], z: [0, 0, 0.01] };
    } else if (spot3.under) {
      // each foot on the step that is under it
      n.outer.updateMatrixWorld(true); const m = n.inner.matrixWorld, y0 = spot3.y; for (const l of body.limbs) { const p = l.use === "leg" && l.seg.length === 2 ? footNow(f, l.id) : null; if (!p) continue; const q = new THREE.Vector3(...p).applyMatrix4(m), t = topAt(spot3.under, q.x, spot3.z, y0 + 1.1, y0 - 0.9); if (t !== null && Math.abs(t - y0) > 0.01) plant(f, l.id, [p[0], p[1] + (t - y0) / k, p[2]]); }
    }
    n.fig.pose(f); n.face.set(f); solved.push({ a, f, n, k });
    if (a.tune?.rot) turnAbout(n.outer, -a.tune.rot, 0, (a.thingPx ?? 540 * a.scale) * 0.45 * pxAt(depth));
    n.hand.clear();
    if (rimTh && inTank) {
      // food given to somebody in a tank stands on its rim, beside their paws
      const D = inTank.depth, so = thing(rimTh, handy(rimTh, planned(rimTh))), R = inTank.r * pxAt(D); so.scale.setScalar(100 * pxAt(D)); so.rotation.x = 0.16; so.position.set(wx(inTank.mid, D) + R * 0.74 * a.face, inTank.rim! * pxAt(D), -D + R * 0.72); add(so);
    }
    if (heldTh && f.held[0]) {
      /* (an animal in somebody's arms is the same animal: its own body, held under the belly) */ const pet = heldTh.creature ? cast.get(heldTh.id) : undefined, tame = pet ? e.actor(`held|${heldTh.id}`, pet, 1) : undefined; if (tame) { const b = tame.fig.body, fp = solve(b, actingIn("idle", "stand"), g / fps); tame.inner.rotation.set(0, (viewOf(fp).yaw * Math.PI) / 180, 0); tame.fig.pose(fp); tame.face.set(fp); tame.hand.clear(); tame.outer.visible = true; tame.outer.rotation.set(0, 0, 0); tame.outer.scale.setScalar(hpx / 100 / b.H); }
      const o = tame?.outer ?? thing(heldTh, hpx), h = f.held[0], so = solidOf(heldTh), flat = flatOf(heldTh, hp), ex = extentOf(flat.parts), grip = hp?.sockets?.grip ?? hp?.sockets?.handle, mid = ((ex.x0 + ex.x1) / 2 - 50) / 100, up = grip && hp ? (-grip.y / Math.max(hp.w, hp.h)) * 0.94 : ((100 - ex.y1) + (ex.y1 - ex.y0) * (heldTh.picture ? 0.08 : 0.38)) / 100, H = hpx / 100, w = new THREE.Group();
      if (tame) o.position.set(0, -0.45 * H, 0.08); else o.position.set(-(grip && hp ? (grip.x / Math.max(hp.w, hp.h)) * 0.94 : mid) * H, -up * H, 0.05); if (so) { o.position.set(-so.grip[0] * H, -so.grip[1] * H, so.grip[2] * H); o.rotation.set((so.tip * Math.PI) / 180, (so.turn * Math.PI) / 180, 0); } w.add(o); w.rotation.z = -((a.heldRot ?? 0) * Math.PI) / 180;
      const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...h.at.x).normalize(), new THREE.Vector3(...h.at.y).normalize(), new THREE.Vector3(...h.at.z).normalize()), hold = new THREE.Group(); hold.quaternion.setFromRotationMatrix(m);
      // a plate, a folded shirt: level and turned to us, however the wrist is bent
      if (tame || (so && !both && !ear) || heldTh.picture || (!both && !ear && (shown || LEVEL.test(`${heldTh.id} ${heldTh.what}`)))) hold.quaternion.setFromEuler(new THREE.Euler(0, (-v.yaw * Math.PI) / 180, 0)); hold.position.set(...h.at.p); if (T1 && !both && !ear && !heldTh.picture && /\.(?:front|hand|hip)$/.test(T1.target ?? "") && !T1.target!.startsWith("self.")) { const e = (body.limbs.find((l) => l.use === "arm")?.end ?? 0) * (T1.k ?? 1), y = (v.yaw * Math.PI) / 180; hold.position.y += e * 1.7; hold.position.x -= Math.sin(y) * e * 1.5; hold.position.z += Math.cos(y) * e * 1.5; } /* (between two hands it stands clear of both fists, on our side of them) */ if (T1?.target === "self.over" && (T1.k ?? 1) > 0.4) { hold.quaternion.setFromEuler(new THREE.Euler(0, (-v.yaw * Math.PI) / 180, 0)); hold.position.y += (body.limbs.find((l) => l.use === "arm")?.end ?? 0) * 0.8 + (hpx / px) * 0.4; } hold.scale.setScalar(100 / px); if (shown) hold.scale.x *= a.face; hold.add(w); n.hand.add(hold);
    }
    // one finger up, or out: pressed onto the fist for as long as the pose shows it
    if ((a.pose.finger ?? 0) > 0.5 && !heldTh && f.bones["arm0.e"]) { const E = f.bones["arm0.e"], r = body.limbs[0].end, c = recipe.colors.skin, o = e.form(`fg|${c}|${r.toFixed(3)}`, () => { const b = new Bench(look, (h) => look.tint(h, "skin")); b.on().stick([0, 0, 0], [0, r * 1.75, r * 0.12], r * 0.34, c); return b.build({ size: 0.12, kind: "small", seed: 3 }); }); o.position.set(E.p[0] + E.y[0] * r * 0.9, E.p[1] + E.y[1] * r * 0.9, E.p[2] + E.y[2] * r * 0.9); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...E.x).normalize(), new THREE.Vector3(...E.y).normalize(), new THREE.Vector3(...E.z).normalize())); n.hand.add(o); }
    for (const wn of a.worn ?? []) { if (garmentOf(wn)) continue; if (wn.kind === "stain") { n.hand.add(stainOn(e, look, f)); continue; } const o = e.form(`wn|${wn.kind}|${wn.thing ?? ""}`, () => wornForm(wn.kind, `${wn.thing ?? ""} ${wn.thing ? things.get(wn.thing)?.what ?? "" : ""}`, look)); fitWorn(o, wn.kind, f, wn.slot); n.hand.add(o); }
    if (heldTh) hpxOf.set(a.who, hpx / px); n.outer.userData.who = a.who; n.outer.userData.frame = f; n.hand.userData.held = heldTh ? String(a.held) : undefined; add(n.outer);
  }
  // ── two who hug: hands on each other's back ──
  for (const s of solved) { const h = hugs.get(s.a.who) as { with: string; k: number } | undefined, w = h && solved.find((q) => q.a.who === h.with); if (h && w && s.f.body.form === "upright" && w.f.body.form === "upright") { armsRound({ a: s.a, f: s.f, k: s.k, inner: s.n.inner, outer: s.n.outer }, { a: w.a, f: w.f, k: w.k, inner: w.n.inner, outer: w.n.outer }, h.k); s.n.fig.pose(s.f); } }
  // ── a hand that takes another's hand: both go to one place between the two, in front of them, and the grip is seen ──
  for (const s of solved) {
    const T = pl.touch?.[s.a.who], w = T?.target?.endsWith(".hand") && (T.k ?? 0) > 0.02 && !s.a.held && !s.a.ride ? solved.find((q) => q !== s && T.target === `${q.a.who}.hand`) : undefined; if (!T || !w || w.a.held || w.f.body.form !== "upright" || s.f.body.form !== "upright") continue;
    const arm = (q: (typeof solved)[number], to: number) => { q.n.outer.updateMatrixWorld(true); return q.f.body.limbs.filter((l) => l.use === "arm" && l.seg.length === 2 && q.f.bones[`${l.id}.e`]).map((l) => ({ q, l, at: new THREE.Vector3(...q.f.bones[`${l.id}.0`].p).applyMatrix4(q.n.inner.matrixWorld), long: (l.seg[0] + l.seg[1]) * q.k })).sort((x, y) => Math.abs(x.at.x - to) - x.at.z - Math.abs(y.at.x - to) + y.at.z)[0]; }; // (of two arms about as near, the one on our side: the grip is seen before both bodies)
    const A = arm(s, w.n.outer.position.x), B = arm(w, s.n.outer.position.x); if (!A || !B) continue; const gap = A.at.distanceTo(B.at), u = Math.min(0.75, Math.max(0.4, B.long / (A.long + B.long))), M = B.at.clone().lerp(A.at, u); M.y -= Math.max(0, (A.long + B.long) * 0.96 - gap) * 0.36; M.z = Math.max(A.at.z, B.at.z) + 0.3 * Math.min(A.long, B.long);
    // a small one's hand is taken beside them, as low as their own chest: the long arm comes down past their face, not over it
    { const [s0, t0] = A.at.y < B.at.y ? [A, B] : [B, A], h = t0.at.y - s0.at.y, u = Math.max(0, Math.min(1, (h - 0.25 * s0.long) / (0.5 * s0.long))); if (u > 0) { const N = s0.at.clone(); N.x += Math.sign(t0.at.x - s0.at.x || 1) * Math.max(s0.long * 0.9, (s0.q.f.body.head.onBody ? 0 : s0.q.f.body.head.rx) * s0.q.k * 1.3); N.y -= s0.long * 0.95; N.z += 0.3 * s0.long; const l = N.distanceTo(t0.at), m = t0.long * 1.12; if (l > m) N.lerp(t0.at, 1 - m / l); M.lerp(N, u); } }
    // (never further than either of them can stretch)
    for (let i = 0; i < 6; i++) { const r = i % 2 ? A : B, d = M.distanceTo(r.at), m = r.long * 1.45; if (d > m) M.lerp(r.at, 1 - m / d); }
    // the one who takes has the other's wrist: their fist lies over it
    const kk = T.k ?? 1; for (const [r, up] of [[B, 0], [A, 0.05]] as const) { const e = r.q.f.bones[`${r.l.id}.e`].p, to = M.clone(); to.y += up * r.long; to.applyMatrix4(r.q.n.inner.matrixWorld.clone().invert()); plant(r.q.f, r.l.id, [e[0] + (to.x - e[0]) * kk, e[1] + (to.y - e[1]) * kk, e[2] + (to.z - e[2]) * kk], [r.l.side * 0.8, -1, -0.2], 1.5); r.q.n.fig.pose(r.q.f); }
  }
  // ── what goes from a big hand to a small one is as big as the small one will have it, from before it goes over ──
  for (const s of solved) { const T = pl.touch?.[s.a.who], x = s.a.held && pl.shot.actions?.find((q) => q.kind === "give" && q.who === s.a.who && q.to && q.thing === s.a.held), w = x && solved.find((q) => q.a.who === x.to), hold = s.n.hand.children[0]; if (!w || !hold || !T || solidOf(things.get(String(s.a.held)) ?? ({ id: "", what: "" } as Thing))?.carry) continue; const r = (w.f.body.H * w.k) / (s.f.body.H * s.k); if (r < 0.95) hold.scale.multiplyScalar(1 - (1 - Math.max(0.5, r)) * Math.min(1, T.k ?? 1)); }
  // ── what is held to another one's mouth is no bigger than suits their face ──
  for (const s of solved) { const T = pl.touch?.[s.a.who], w = T && s.a.held && !T.target?.startsWith("self.") && /\.(?:mouth|face|eyes|nose)$/.test(T.target ?? "") ? solved.find((q) => T.target!.startsWith(`${q.a.who}.`)) : undefined, hold = s.n.hand.children[0]; if (!w || !hold) continue; const size = (hpxOf.get(s.a.who) ?? 0) * s.k, most = Math.max(1.9 * w.f.body.head.h * w.k, 2.5 * (s.f.body.limbs.find((l) => l.use === "arm")?.end ?? 0) * s.k); if (size > most) hold.scale.multiplyScalar(1 - (1 - most / size) * Math.min(1, (T!.k ?? 1) * 1.5)); }
  onCarriers(solved, links);
  // ── a phone held to somebody else's ear: it lies there, along the jaw on their side of the head, past no eye and no mouth, and whoever holds it stretches to it ──
  for (const s of solved) {
    const T = pl.touch?.[s.a.who], w = T?.target?.endsWith(".ear") && (T.k ?? 0) > 0.02 && s.a.held && s.f.held[0] && !s.a.ride ? solved.find((q) => q !== s && T.target === `${q.a.who}.ear`) : undefined, hold = s.n.hand.children[0]; if (!T || !w || !hold || w.f.body.head.onBody || s.f.body.form !== "upright") continue;
    const kk = T.k ?? 1, by = s.f.held[0].at.p, h = w.f.body.head, X = w.f.bones.head; w.n.outer.updateMatrixWorld(true); s.n.outer.updateMatrixWorld(true);
    const lobe = () => { w.n.outer.updateMatrixWorld(true); const c = new THREE.Vector3(...X.p).applyMatrix4(w.n.inner.matrixWorld), to = Math.sign(s.n.outer.position.x - w.n.outer.position.x) || 1; return c.add(new THREE.Vector3(to * (Math.max(h.rx, h.rz) * 1.55 * w.k + Math.max(0, (s.f.body.limbs.find((q) => q.use === "arm")?.end ?? 0) * s.k - h.rx * w.k * 0.4)) /* (a big hand holds it further off) */, -h.h * 0.95 * w.k, h.rz * 0.5 * w.k)); };
    const l = s.f.body.limbs.filter((q) => q.use === "arm" && q.seg.length === 2 && s.f.bones[`${q.id}.e`]).sort((p, q) => { const d = (i: string) => Math.hypot(...s.f.bones[`${i}.e`].p.map((v, j) => v - by[j])); return d(p.id) - d(q.id); })[0]; if (!l) continue;
    // an arm's length apart, belly clear of belly; too short an arm: the listener tilts the head to it, the other goes up on their toes and stretches
    { const gap = (chestOf(s.f.body) * s.k + chestOf(w.f.body) * w.k) * 0.84, dx = s.n.outer.position.x - w.n.outer.position.x, more = Math.max(0, gap - Math.abs(dx)) * kk; s.n.outer.position.x += (dx < 0 ? -1 : 1) * more; s.n.outer.position.z += Math.max(0, w.n.outer.position.z + chestOf(w.f.body) * w.k * 0.95 - s.n.outer.position.z) * kk; /* (half a step nearer to us: the arm goes past the coat, not through it) */ w.n.outer.updateMatrixWorld(true); s.n.outer.updateMatrixWorld(true); }
    const root = () => { s.n.outer.updateMatrixWorld(true); return new THREE.Vector3(...s.f.bones[`${l.id}.0`].p).applyMatrix4(s.n.inner.matrixWorld); }, long = (l.seg[0] + l.seg[1]) * s.k; let side = lobe(), r = root(); const short = Math.max(0, r.distanceTo(side) - long);
    if (short > 0.05) { w.n.outer.rotation.z = -Math.sign(r.x - side.x) * Math.min(0.13, short * 0.18) * kk; side = lobe(); s.n.outer.position.y += Math.min(0.34, short * 0.5) * kk; r = root(); }
    const to = side.clone().applyMatrix4(s.n.inner.matrixWorld.clone().invert()), e0 = s.f.bones[`${l.id}.e`].p, at1: [number, number, number] = [e0[0] + (to.x - e0[0]) * kk, e0[1] + (to.y - e0[1]) * kk, e0[2] + (to.z - e0[2]) * kk]; plant(s.f, l.id, at1, [l.side * 0.7, -1, 0], 1.7); s.n.fig.pose(s.f); const e1 = s.f.bones[`${l.id}.e`].p; for (const i of [0, 1, 2] as const) hold.position.setComponent(i, hold.position.getComponent(i) + e1[i] - e0[i]);
    { const up = s.n.inner.getWorldQuaternion(new THREE.Quaternion()).invert(), q = hold.quaternion.clone(); const side = Math.sign(s.n.outer.position.x - w.n.outer.position.x) || 1; up.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * 1.25)); hold.quaternion.copy(q.slerp(up, Math.min(1, kk * 1.5))); // (upright, whichever way the wrist is bent, its screen to the cheek: a narrow thing beside the face, not a board before it)
      // ... and no longer than the face it is held to
      const size = (hpxOf.get(s.a.who) ?? 0) * s.k, most = Math.max(1.35 * h.h * w.k, 2.3 * l.end * s.k); if (size > most) hold.scale.multiplyScalar(1 - (1 - most / size) * Math.min(1, kk * 1.5)); hold.position.y -= (Math.min(size, most) / s.k) * 0.26 * kk; /* (held round its middle: its top end is under the eye) */ }
  }
  // ── a hand on somebody's face, a cup to their lips: along the jaw on their side of the head, under the eyes, and no elbow over one's own face ──
  const armTo = (s: (typeof solved)[number], id: string, side: number, to: THREE.Vector3, k: number, pole: [number, number, number], most: number, carries: boolean) => { const v = to.clone().applyMatrix4(s.n.inner.matrixWorld.clone().invert()), e0 = s.f.bones[`${id}.e`].p, e: [number, number, number] = [e0[0] + (v.x - e0[0]) * k, e0[1] + (v.y - e0[1]) * k, e0[2] + (v.z - e0[2]) * k]; plant(s.f, id, e, [side * pole[0], pole[1], pole[2]], most); s.n.fig.pose(s.f); const h = s.n.hand.children[0], e1 = s.f.bones[`${id}.e`].p; if (carries && h) for (const i of [0, 1, 2] as const) h.position.setComponent(i, h.position.getComponent(i) + e1[i] - e0[i]); };
  const arms = (s: (typeof solved)[number]) => s.f.body.limbs.filter((q) => q.use === "arm" && q.seg.length === 2 && s.f.bones[`${q.id}.e`]), holder = (s: (typeof solved)[number]) => { const by = s.a.held ? s.f.held[0]?.at.p : undefined; return by ? [...arms(s)].sort((p, q) => { const d = (i: string) => Math.hypot(...s.f.bones[`${i}.e`].p.map((v, j) => v - by[j])); return d(p.id) - d(q.id); })[0] : undefined; };
  const headOf = (s: (typeof solved)[number]) => { s.n.outer.updateMatrixWorld(true); return s.f.bones.head && !s.f.body.head.onBody ? new THREE.Vector3(...s.f.bones.head.p).applyMatrix4(s.n.inner.matrixWorld) : undefined; };
  for (const s of solved) {
    const T = pl.touch?.[s.a.who], m = /^(.+)\.(mouth|cheek|face|chin|ear)$/.exec(T?.target ?? ""), w = m && m[1] !== "self" && !(m[2] === "ear" && s.a.held) && (T?.k ?? 0) > 0.02 && T!.part !== "foot" && T!.part !== "graspers" && !s.a.ride && s.f.body.form === "upright" ? solved.find((q) => q !== s && q.a.who === m[1]) : undefined, c = w && w.f.body.form === "upright" ? headOf(w) : undefined; if (!w || !c || !T) continue;
    s.n.outer.updateMatrixWorld(true); const h = w.f.body.head, to = Math.sign(s.n.outer.position.x - w.n.outer.position.x) || 1, l = (m![2] === "mouth" ? holder(s) : undefined) ?? arms(s).map((q) => ({ q, d: new THREE.Vector3(...s.f.bones[`${q.id}.e`].p).applyMatrix4(s.n.inner.matrixWorld).distanceTo(c) })).sort((p, q) => p.d - q.d)[0]?.q; if (!l) continue;
    const fed = !!s.a.held && holder(s) === l, size = fed ? Math.min((hpxOf.get(s.a.who) ?? 0) * s.k, 1.9 * h.h * w.k) : 0, r = l.end * s.k, at = c.clone().add(new THREE.Vector3(to * (h.rx * w.k * 1.02 + r * 0.6 + size * 0.42), -h.h * w.k * (m![2] === "ear" ? 0.3 : 0.72) - r * 0.5 - size * 0.25, h.rz * w.k * 0.45)), me = headOf(s);
    // (above their own chin the arm goes up on the far side of their own head: the face is before it)
    if (me) { const o = s.f.body.head, up = m![2] === "ear" ? 1 : Math.max(0, Math.min(1, (at.y - me.y + o.h * s.k * 0.2) / (o.h * s.k * 0.6))) * Math.max(0, Math.min(1, 2.6 - Math.abs(at.x - me.x) / (o.rx * s.k))); at.z += (Math.min(at.z, me.z - (o.rz * s.k + r) * 0.8) - at.z) * up; }
    const root = new THREE.Vector3(...s.f.bones[`${l.id}.0`].p).applyMatrix4(s.n.inner.matrixWorld), long = (l.seg[0] + l.seg[1]) * s.k * 1.7, side = Math.hypot(at.x - root.x, at.z - root.z); if (root.distanceTo(at) > long) { if (side < long) at.y = root.y + Math.sign(at.y - root.y) * Math.sqrt(long * long - side * side); /* (too far up: straight below it, never back over their own face) */ else at.lerp(root, 1 - long / root.distanceTo(at)); } armTo(s, l.id, l.side, at, Math.min(1, T.k ?? 1), [0, at.y > root.y ? -0.4 : -1, at.y > root.y ? 1 : -0.6], 1.75, fed);
    // (their own arm hangs back meanwhile, not before what is brought to them)
    w.n.outer.updateMatrixWorld(true); if (!w.a.held && !((pl.touch?.[w.a.who]?.k ?? 0) > 0.02)) for (const q of arms(w)) { const p3 = (i: string) => new THREE.Vector3(...w.f.bones[`${q.id}.${i}`].p).applyMatrix4(w.n.inner.matrixWorld), r0 = p3("0"), e = p3("e"), mid = p3("1"), d = Math.min(Math.hypot(e.x - at.x, e.y - at.y), Math.hypot(mid.x - at.x, mid.y - at.y), Math.hypot((e.x + mid.x) / 2 - at.x, (e.y + mid.y) / 2 - at.y)), R = q.end * w.k + r + size * 0.5, kk = Math.max(0, Math.min(1, (R * 1.4 - d) / (R * 0.4))) * Math.min(1, T.k ?? 1); if (kk > 0.01) armTo(w, q.id, q.side, new THREE.Vector3(r0.x - to * (q.seg[0] + q.seg[1]) * w.k * 0.1, r0.y - (q.seg[0] + q.seg[1]) * w.k * 0.95, Math.min(r0.z, w.n.outer.position.z) - 0.25), kk, [0.3, -1, -0.6], 1.1, false); }
  }
  // ── what is long and points at us out of a fist is a dot: it is turned across, so one sees what it is ──
  for (const s of solved) {
    const hold = s.n.hand.children[0], T = pl.touch?.[s.a.who]; if (!hold || !s.a.held || s.a.ride || (T?.k ?? 0) > 0.02 || s.f.body.form !== "upright") continue; const th = things.get(String(s.a.held)); if ((th?.height ?? 0) < 0.3 || solidOf(th!)?.carry) continue;
    s.n.outer.updateMatrixWorld(true); const q = hold.getWorldQuaternion(new THREE.Quaternion()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), k = Math.max(0, Math.min(1, (Math.abs(up.z) - 0.5) / 0.3)); if (k < 0.01) continue;
    const at = hold.getWorldPosition(new THREE.Vector3()), out = Math.sign(at.x - s.n.outer.position.x) || 1, want = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -out * 0.5), par = s.n.hand.getWorldQuaternion(new THREE.Quaternion()).invert(); hold.quaternion.slerp(par.multiply(want), k); at.z += 0.45 * k; hold.position.lerp(s.n.hand.worldToLocal(at), 1);
  }
  // ── a map, a painting, a sign: whoever holds it up shows it below the chin, their own and that of whoever stands behind it ──
  for (const s of solved) {
    const hold = s.n.hand.children[0], T = pl.touch?.[s.a.who], l = s.a.held ? holder(s) : undefined; if (!hold || !l || s.a.ride || s.f.body.form !== "upright" || hugs.has(s.a.who) || s.a.pose.lean < -45 || (s.a as ActorNow & Placing).carried?.free || solidOf(things.get(String(s.a.held))!)?.carry || (/\.(?:mouth|ear|eyes|head|face|crown|over|cheek|nose)$/.test(T?.target ?? "") && (T?.k ?? 0) > 0.02)) continue;
    s.n.outer.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(hold), me = headOf(s); if (!me || box.isEmpty() || Math.min(box.max.x - box.min.x, box.max.y - box.min.y) < 1.1 * s.f.body.head.h * s.k) continue;
    // (as the lens has it: what is held out towards a low camera stands higher in the picture than it is)
    const eye3 = cut.eyes[1], [ex, ey, ez] = axes(eye3), O = new THREE.Vector3(...eye3.eye), seen = (v: THREE.Vector3) => { const d = v.clone().sub(O), far = Math.max(0.5, -d.dot(ez)); return { x: d.dot(ex) / far, y: d.dot(ey) / far, far }; }, b8 = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => seen(new THREE.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z))), x0 = Math.min(...b8.map((q) => q.x)), x1 = Math.max(...b8.map((q) => q.x)), y1 = Math.max(...b8.map((q) => q.y)), far = b8.reduce((n, q) => n + q.far, 0) / 8;
    let down = 0; for (const w of solved) { const c0 = headOf(w), h = w.f.body.head; if (!c0) continue; const c = seen(c0), r = (h.rx * w.k * 0.8) / c.far; if (far > c.far || x0 > c.x + r || x1 < c.x - r || (w !== s && c.far - far > 3 * s.f.body.H * s.k)) continue; down = Math.max(down, (y1 - (c.y - (h.h * w.k * 0.72) / c.far)) * far * Math.max(0, Math.min(1, Math.min(x1 - c.x + r, c.x + r - x0) / (0.5 * r)))); }
    if (down < 0.01) continue; const e = new THREE.Vector3(...s.f.bones[`${l.id}.e`].p).applyMatrix4(s.n.inner.matrixWorld); e.y -= Math.min(down, 0.34 * s.f.body.H * s.k); armTo(s, l.id, l.side, e, 1, [0.6, -1, -0.5], 1.3, true);
  }
  // ── what somebody has in their hand is not kept behind their own trunk: the hand comes round to the side they face, nearer to us ──
  for (const s of solved) {
    const hold = s.n.hand.children[0], l = s.a.held ? holder(s) : undefined; if (!hold || !l || s.a.ride || s.f.body.form !== "upright" || hugs.has(s.a.who) || Math.abs(s.a.pose.lean) > 45 || (pl.touch?.[s.a.who]?.k ?? 0) > 0.02 || (s.a as ActorNow & Placing).carried?.free || solidOf(things.get(String(s.a.held))!)?.carry) continue;
    const me = headOf(s), low = s.f.bones.s0?.p; if (!me || !low) continue; const H3 = s.f.body.H * s.k, [ex, , ez] = axes(cut.eyes[1]), hip = new THREE.Vector3(...low).applyMatrix4(s.n.inner.matrixWorld), e = new THREE.Vector3(...s.f.bones[`${l.id}.e`].p).applyMatrix4(s.n.inner.matrixWorld), u = Math.max(0, Math.min(1, (e.y - hip.y) / Math.max(1e-3, me.y - hip.y))), mid = hip.clone().lerp(me, u), d = e.clone().sub(mid), side = d.dot(ex), back = -d.dot(ez), wide = 0.17 * H3;
    const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); }, k = ease((back + 0.02 * H3) / (0.06 * H3)) * ease((wide * 1.5 - Math.abs(side)) / (wide * 0.5)), /* (whoever sits holds it over their lap, not in the folds of it) */ lap = ease((130 - s.a.pose.hip) / 70) * ease((0.36 - u) / 0.12); if (e.y > me.y || Math.max(k, lap) < 0.01) continue;
    const to = k >= lap ? mid.clone().addScaledVector(ex, (Math.abs(side) > 0.03 * H3 ? Math.sign(side) : s.a.face) * wide * 1.3).addScaledVector(ez, 0.16 * H3) : hip.clone().lerp(me, 0.42).addScaledVector(ex, s.a.face * wide * 1.25).addScaledVector(ez, 0.2 * H3); armTo(s, l.id, l.side, to, Math.max(k, lap), [0.6, -1, -0.5], 1.3, true);
  }
  // ── nobody spills: what is full is carried level, but for the last bit of the way to the mouth ──
  for (const s of solved) {
    const hold = s.n.hand.children[0], th = s.a.held ? things.get(String(s.a.held)) : undefined; if (!hold || !s.a.held || Math.abs(s.a.heldRot ?? 0) > 60 || s.f.body.form !== "upright" || /\.mouth$/.test(pl.touch?.[s.a.who]?.target ?? "") || !/\b(?:cups?|mugs?|glass|bowls?|tumblers?|plates?|trays?|saucers?|pots?|jugs?|teacups?|buckets?|candles?|lamps?)\b|কাপ|গ্লাস|বাটি|থালা|প্লেট/i.test(`${s.a.held} ${th?.what ?? ""}`)) continue;
    s.n.outer.updateMatrixWorld(true); const c = headOf(s), at = hold.getWorldPosition(new THREE.Vector3()), h = s.f.body.head, d = c ? Math.hypot(at.x - c.x, at.y - c.y, at.z - c.z) / Math.max(1e-3, h.h * s.k) : 9, k = Math.max(0, Math.min(1, (d - 1.1) / 0.8)); if (k < 0.01) continue;
    const q = hold.getWorldQuaternion(new THREE.Quaternion()), up = new THREE.Vector3(0, 1, 0).applyQuaternion(q), want = new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0, 1, 0)).multiply(q), par = hold.parent!.getWorldQuaternion(new THREE.Quaternion()).invert(); hold.quaternion.slerp(par.multiply(want), k * k * (3 - 2 * k));
  }
  // ── an arm that only talks along does not lie over somebody else's eyes: it is drawn in before the own body ──
  for (const s of solved) {
    if (s.a.ride || s.a.thingPx || s.f.body.form !== "upright" || hugs.has(s.a.who) || (s.a as ActorNow & Placing).carried?.free /* (a swimmer's or a player's arms do what the world has them do) */) continue; s.n.outer.updateMatrixWorld(true);
    // (of two arms the one that is sent somewhere stays there)
    const T = (pl.touch?.[s.a.who]?.k ?? 0) > 0.02 ? pl.touch![s.a.who] : undefined, p = T ? solved.find((q) => q !== s && T.target?.startsWith(`${q.a.who}.`)) : undefined; if (T && (!p || T.part === "graspers")) continue; const tip = (id: string) => new THREE.Vector3(...s.f.bones[`${id}.e`].p).applyMatrix4(s.n.inner.matrixWorld), sent = p ? [...arms(s)].sort((u, v) => Math.abs(tip(u.id).x - p.n.outer.position.x) - Math.abs(tip(v.id).x - p.n.outer.position.x))[0] : undefined;
    for (const l of arms(s)) if (l !== sent) for (const w of solved) {
      const c = w === s ? undefined : headOf(w); if (!c || Math.abs(c.z - s.n.outer.position.z) > 2.2 * s.f.body.H * s.k /* (somebody far behind is not next to that arm) */) continue; const at3 = (i: string) => new THREE.Vector3(...s.f.bones[`${l.id}.${i}`].p).applyMatrix4(s.n.inner.matrixWorld), root = at3("0"), pts = [root, at3("1"), at3("e")], R = Math.max(w.f.body.head.rx, w.f.body.head.h * 0.5) * w.k + l.end * s.k * 0.8;
      let near = 9; for (const i of [0, 1]) { const p = pts[i], q = pts[i + 1], dx = q.x - p.x, dy = q.y - p.y, u = Math.max(0, Math.min(1, ((c.x - p.x) * dx + (c.y - p.y) * dy) / Math.max(1e-6, dx * dx + dy * dy))); if (p.z + (q.z - p.z) * u > c.z - w.f.body.head.rz * w.k * 0.5) near = Math.min(near, Math.hypot(p.x + dx * u - c.x, p.y + dy * u - c.y)); }
      const k = Math.max(0, Math.min(1, (R * 1.3 - near) / (R * 0.4))); if (k < 0.01) continue; const long = (l.seg[0] + l.seg[1]) * s.k, away = Math.sign(s.n.outer.position.x - c.x) || 1;
      armTo(s, l.id, l.side, new THREE.Vector3(s.n.outer.position.x + away * long * 0.12, root.y - long * 0.72, root.z + long * 0.42), k * k * (3 - 2 * k), [0.5, -0.6, -0.4], 1.1, holder(s) === l);
    }
  }
  // ── whoever is handed something puts their hand to it, wherever the other one holds it (at an ear, over a pair of forearms) ──
  for (const s of solved) {
    const T = pl.touch?.[s.a.who], w = (T?.k ?? 0) > 0.02 && !s.a.ride && !(s.a.held && T?.target === "self.ear") ? solved.find((q) => q !== s && q.a.held && (T!.target === `${q.a.who}.hand` || (T!.target === "self.ear" && pl.touch?.[q.a.who]?.target === `${s.a.who}.ear`) /* (a phone held to their ear, which they now take themselves) */)) : undefined, hold = w?.n.hand.children[0]; if (!T || !w || !hold || s.f.body.form !== "upright") continue;
    s.n.outer.updateMatrixWorld(true); w.n.outer.updateMatrixWorld(true); const to = hold.getWorldPosition(new THREE.Vector3()), kk = T.k ?? 1, l = s.f.body.limbs.filter((q) => q.use === "arm" && q.seg.length === 2 && s.f.bones[`${q.id}.e`]).map((q) => ({ q, d: new THREE.Vector3(...s.f.bones[`${q.id}.0`].p).applyMatrix4(s.n.inner.matrixWorld).distanceTo(to) })).sort((p, q) => p.d - q.d)[0]?.q; if (!l) continue;
    to.y -= l.end * s.k * 0.6; to.applyMatrix4(s.n.inner.matrixWorld.clone().invert()); const e = s.f.bones[`${l.id}.e`].p; plant(s.f, l.id, [e[0] + (to.x - e[0]) * kk, e[1] + (to.y - e[1]) * kk, e[2] + (to.z - e[2]) * kk], [l.side * 0.8, -1, -0.1], 1.35); s.n.fig.pose(s.f);
  }
  // ── shadows and glasses of the story ──
  const twin: TwinOf = (a0, key, pose, as) => {
    const src = solved.find((s) => s.a.who === a0.who) ?? solved[0]; if (!src) return null;
    const a = { ...src.a, ...a0, ...(pose ? { pose, held: null } : {}), who: as ?? a0.who } as ActorNow, r0 = as && as !== src.a.who || !solved.some((s) => s.a.who === a0.who) ? cast.get(a.who) : dressed(a, cast.get(a.who)); if (!r0) return null;
    const recipe = a.marks?.length ? unladen(a, r0) : r0, n = e.actor(`${a.who}${key}`, recipe, 1), body = n.fig.body, px = unitPx(a, body), moved = !solved.some((s) => s.a.who === a0.who), depth = moved ? depthAt(a.y) : -src.n.outer.position.z, k = px * pxAt(depth);
    // doing just what its owner does: the very same body, however the hands were sent
    const same = !pose && body === src.f.body && !moved, f = same ? src.f : solve(body, actingFor3(a, body, px, { talk: 0, blink: false, held: 0, frame: g, speaking: false, links: 0, seed: pl.seed, sec: g / fps, recipe, self: a, actors: people }), g / fps); if (!same) look.stance?.(f);
    const v = viewOf(f); n.inner.rotation.set(((v.pitch ?? 0) * Math.PI) / 180, (v.yaw * Math.PI) / 180, 0, "XYZ"); if (same) n.inner.rotation.copy(src.n.inner.rotation);
    n.outer.rotation.set(0, 0, 0); n.outer.scale.set(k * a.face, k, k); n.hand.clear(); n.fig.pose(f); n.face.set(f); const [X, Y, Z] = moved ? at(a.x, a.y, depth) : [src.n.outer.position.x, src.n.outer.position.y, src.n.outer.position.z]; n.outer.position.set(X, Y, Z); n.outer.updateMatrixWorld(true);
    return { outer: n.outer, root: n.outer, meshes: n.fig.meshes, k, x: X, y: Y, z: Z, depth, head: new THREE.Vector3(...f.bones.head.p).applyMatrix4(n.inner.matrixWorld), r: Math.max(body.head.h, body.head.rx) * k, tall: body.H * k };
  };
  for (const s of solved) { const off = !!pl.shades; if (!!s.n.outer.userData.lone !== off) { s.n.outer.userData.lone = off; s.n.fig.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.userData.cast ??= m.castShadow; m.castShadow = off ? false : m.userData.cast; } }); } }
  if (!p2.travel) {
    if (pl.shades) shades3({ pl, indoor, fps, add, twin, r: e.camera, first: pl.chars[0]?.id, stands: shadeCasters(solved.map((s) => s.a), indoor) });
    const water = pl.glass.get("water"); if (p2.regions.length) for (const s of solved) { const a = s.a; if (water?.shows === "nobody" || !p2.regions.some((r) => r.place !== "all" && !r.container && a.x > r.x0 && a.x < r.x1 && a.y <= r.y0 + 12 && a.y >= r.y0 - 160)) continue; const t = twin({ ...a, ...(water?.mood ? { mood: water.mood } : {}), ...(water?.age ? { marks: [...(a.marks ?? []), water.age] } : {}) } as ActorNow, "~w", water?.does ? shadeAct(water.does, water.since, fps, a.pose).pose : undefined, water && water.shows !== "true" ? water.shows : undefined); if (t) add(pond3(t)); }
  }
  /** what a glass shows, laid over the thing it belongs to: `o` is the thing with its middle foot at 0, `u` its units to a stage px */
  const glassOn = (id: string, th: Thing | undefined, pane: Pane | null, x: number, u: number, o: THREE.Object3D) => {
    const mirror = isMirror(th), now = pl.glass.get(id); if (!pane || !(mirror || (now && (!th || isScreen(th))))) return; const z = new THREE.Box3().setFromObject(o), front = (z.isEmpty() ? 0.3 : z.max.z) + 0.02;
    if (now?.shows === "back") { const b = e.form(`mb|${id}`, () => back3(look, pane, u)); b.position.set(0, 0, front + 0.03); o.add(b); return; }
    const small = pane.ry < 150, twins = inGlass(now, mirror, near(pl.actors, x + pane.cx, small)).sort((p, q) => p.a.x - q.a.x).flatMap(({ a, as }, i) => { const t = twin({ ...a, face: -a.face as 1 | -1, ...(now?.mood ? { mood: now.mood, feel: undefined } : {}), ...(now?.age ? { marks: [...(a.marks ?? []), now.age] } : {}) } as ActorNow, `~g${id}${i}`, now?.does && now.does !== "follow" ? shadeAct(now.does, now.since, fps, a.pose).pose : undefined, as === a.who ? undefined : as); return t ? [t] : []; });
    const pic = e.glass(id, twins, pane, mirror ? (dark ? "#3c4a78" : "#b9d3de") : "#10151f"), q = e.form(`gl|${id}|${pane.rx.toFixed()}|${pane.ry.toFixed()}`, () => pane3(pane, pic, u)); q.position.set(0, 0, front); o.add(q);
  };
  const paneIn = (th: Thing, px: number) => { const plan = planned(th), q = paneOf(th, plan, plan ? (px * 0.94) / Math.max(1, plan.w, plan.h) : px / 100); return q && plan ? { ...q, cy: q.cy - px * 0.02 } : q; /* (a prop from the library stands a hair off the floor: things3.ts) */ };
  for (const [id, th, o, x, px] of glassy) glassOn(id, th, paneIn(th, px), x, 0.01, o);
  for (const { p: pc } of pl.pieces) if (pc.kind === "tv" && pl.glass.has(pc.id) && drawn.has(pc.id)) { const h = drawn.get(pc.id)!, q = new THREE.Group(); q.position.set(pc.flip ? pc.w / 100 - 1.8 : 1.8, h.row / 100, 0); h.o.add(q); glassOn(pc.id, undefined, { cx: 0, cy: -600, rx: 164, ry: 94, round: false }, pc.x + pc.w / 2, 0.01, q); }
  const as3 = (s: (typeof solved)[number]) => ({ a: s.a, f: s.f, k: s.k, inner: s.n.inner, outer: s.n.outer });
  // ── in bed: the quilt lies over them, their hands on it ──
  for (const s of solved) {
    const bed = s.a.spot.endsWith(".lie") && s.a.pose.lean < -45 ? drawn.get(s.a.spot.split(".")[0]) : undefined, pc = bed && pl.pieces.find((q) => q.p.id === s.a.spot.split(".")[0])?.p; if (!bed || pc?.kind !== "bed" || s.f.body.form !== "upright") continue;
    tucked(as3(s)); const u = 100 * pxAt(bed.depth), q = quilted(look, as3(s), { y: 1.34 * u, x0: wx(bed.mid - bed.half + 14, bed.depth), x1: wx(bed.mid + bed.half - 34, bed.depth), z0: -bed.depth - 2.4 * u, z1: -bed.depth + 0.02 * u }, quiltFor(s.f.body)); add(q); handsOn(as3(s), q.userData.top); s.n.fig.pose(s.f);
  }
  // ── tea on its way from a cup to a shirt ──
  if (spill) { const A = solved.find((s) => s.a.who === spill.by), B = solved.find((s) => s.a.who === spill.on), h = A?.f.bones["arm0.e"], c = B?.f.joints.contacts.belly; if (A && B && h && c) { const up = B.f.body.girth(0.5).rx * 0.5, o = splashOf(look, inScene(as3(A), h.p), inScene(as3(B), [c.at[0], c.at[1] + up, c.at[2]]), spill.age); if (o) add(o); } }
  const ct = contactsOf(pl as unknown as Record<string, unknown>);
  // whoever is small in the picture, judged once for the set-up: nobody changes while one looks
  const passer = (who: string, r: Recipe, p?: readonly [number, number, number], h = 0) => { const small = !!p && h * cut.eyes[1].f < FAR_PX * Math.max(0.1, ahead(cut.eyes[1], new THREE.Vector3(...p))[2]), a = e.actor(who, r, 1, true, small); a.outer.userData.high = h; a.outer.visible = true; return a; };
  extras3({ ...forms, comic: ct.bus.length > 0 || ct.written.length > 0, sf, fps, dur: p.durationInFrames, frame: q, figure: passer });
  happen3({ ...forms, sf });
  // games and crowds in metres
  const many = gamesOf(wb)?.manyAt(wb, { sec: q / fps, dur: p.durationInFrames / fps, seed: pl.seed, solid: look.id === "retro3d" ? "light" : true, q: e.q?.crowd ? e.q : { crowd: e.q?.lite ? { real: 5, cards: 16 } : { real: 14, cards: 40 } }, ground: now?.surfaces.find((n) => /^(?:steps|slope)$/.test(n.kind)), cast: Object.values(now?.supports ?? {}).map((n) => n.at) }); if (many) games3()?.many3({ ...forms, figure: passer }, wb!, many, q);
  // ── what nobody holds ──
  const inHands = new Set((p.timeline.staging?.shots ?? []).flatMap((x: { actors?: Record<string, unknown[]> }) => Object.values(x.actors ?? {}).flat().map((k) => (k as { hold?: string }).hold).filter(Boolean) as string[]));
  // a small thing on the ground lies clear of everybody's shoes
  const beside = (x: number, more = 0) => { let d = 0; const R = 95 + more; for (const a of pl.actors) if (Math.abs(a.x - x) < R && a.y > FLOOR + 120) d = (more && a.pose.hip < 190 ? -a.face : x >= a.x ? 1 : -1) * (R + (more && a.pose.hip < 190 ? (x - a.x) * a.face : -Math.abs(a.x - x))); return d; };
  /** where the things that lie there really are, for the lens */ const lain = new Map<string, readonly [number, number, number]>();
  for (const l of pl.act.loose) {
    const th = things.get(l.id); if (!th) continue;
    // a spilt cup lies there while the spill is the matter; by the next scene somebody has cleared it, unless the story comes back to it
    const cup = isCup(th), spilt = cup ? ((pl.shot.actions ?? []) as { thing?: string; kind: string }[]).find((x: { thing?: string }) => x.thing === l.id) : undefined; if (cup && !spilt && !(p.timeline.staging?.shots ?? []).slice(p.index).some((x: { lays?: unknown; steps?: unknown; actors?: unknown }) => JSON.stringify([x.lays, x.steps, x.actors]).includes(`"${l.id}"`))) continue;
    const boat = /\bboat\b|নৌকা|dinghy|raft/i.test(`${th.id} ${th.what}`), big = muralPx(th, l), px = big ?? (boat ? 560 : isMirror(th) && (th.height ?? 0) > 0.6 ? mirrorPx(th.height!) : handy(th, planned(th)) < 130 || inHands.has(l.id) ? Math.max(solidOf(th) || isCup(th) ? 0 : 84, handy(th, planned(th))) : Math.min(highest(th.height, !!l.back), Math.max(l.wall ? 128 : 92, (th.height ?? 0.3) * (l.stands ? 420 : 540)))), plan = planned(th), ex = extentOf(flatOf(th, plan).parts), sd = solidOf(th);
    const o = thing(th, px); if (isMirror(th) || isScreen(th)) glassOn(l.id, th, paneIn(th, px), l.x, 0.01, o); const h = new THREE.Group(), pivot = new THREE.Group(), tall = ((100 - ex.y0) * px) / 100, wide = ((ex.x1 - ex.x0) * px) / 100, ra = (l.rot * Math.PI) / 180, sink = (tall - (Math.abs(tall * Math.cos(ra)) + Math.abs(wide * Math.sin(ra)))) / 2;
    o.position.y = -tall / 200; if (sd) o.rotation.y = (sd.turn * Math.PI) / 180; if (/^(?:prints|stain)$/.test(th.picture?.kind ?? "") && !l.back) o.rotation.x = -Math.PI / 2 + 0.12; pivot.add(o); pivot.rotation.z = -ra; pivot.position.y = tall / 200 - sink / 100; h.add(pivot); stand(h, l.x + (l.d ? 0 : sd?.air ? 0 : cup || modelOf(th) || sd ? beside(l.x, sd ? sd.px * 0.5 : 0) : 0), l.y - l.lift, l.d ? l.d : l.wall ? WALL - 0.3 : l.back ? Math.min(depthAt(l.y), WALL - 0.3) : depthAt(Math.max(l.y, FLOOR + 40))); add(h);
    // (on a piece of the set: at the piece's own depth, on its real top)
    { const on = l.stands && drawn.get(l.stands.on); if (on && l.stands) { const u = pxAt(on.depth); h.position.set(at(l.x, l.y, on.depth)[0], on.o.position.y + l.stands.up * u, on.o.position.z - l.stands.back * u); h.scale.multiplyScalar(on.depth / depthAt(Math.max(l.y, FLOOR + 40))); } }
    // it falls out of the hand that had it, wherever that hand really was
    { const s = l.from !== undefined && l.fell !== undefined ? solved.find((q) => q.a.who === l.from) : undefined, e = s?.f.bones["arm0.e"]; if (s && e) { const u = Math.min(1, l.fell! * 1.35), w = inScene(as3(s), e.p), y0 = at(l.x, l.y, depthAt(Math.max(l.y, FLOOR + 40)))[1]; h.position.set(w.x + (h.position.x - w.x) * u, w.y + (y0 - w.y) * u * u, w.z + 0.12 + (h.position.z - w.z - 0.12) * u); } }
    { const s = l.on ? solved.find((q) => q.a.who === l.on!.who) : undefined, bone = !!l.on && !l.on.up && /^(?:head|arm|shoulder|back)$/.test(l.on.part); if (s && l.on && !bone) h.position.z = s.n.outer.position.z + (l.on.part === "foot" ? 0 : 0.34 * s.f.body.H * s.k * 0.5); const b = s && l.on && bone ? s.f.bones[l.on.part === "head" ? "head" : l.on.part === "arm" ? "arm0.1" : "arm1.0"]?.p : undefined; if (s && b) { const w = inScene(as3(s), [b[0], b[1] + (l.on!.part === "head" ? s.f.body.head.h * 0.86 : l.on!.part === "arm" ? 0.03 * s.f.body.H : 0.05 * s.f.body.H), b[2]]); const e1 = l.on!.part === "arm" ? s.f.bones["arm0.e"]?.p : undefined; if (e1 && BAND.test(l.id)) { const q = inScene(as3(s), [b[0] + (e1[0] - b[0]) * 0.96, b[1] + (e1[1] - b[1]) * 0.96, b[2] + (e1[2] - b[2]) * 0.96]), r = s.f.body.limbs[0].end * s.k; o.position.y = 0; pivot.position.y = 0; h.scale.setScalar((1.9 * r) / Math.max(0.01, (px / 100) * 0.9)); h.position.set(q.x, q.y, q.z + r * 0.7); } else { const out = l.on!.part === "shoulder" ? Math.sign(w.x - s.n.outer.position.x) * 0.05 * s.f.body.H * s.k : 0; h.position.set(w.x + out, w.y, w.z + (l.on!.part === "arm" ? 0.1 : 0)); } } }
    /* a stick with things hung from it: across both shoulders behind the neck, and they swing on their strings at its ends */
    { const mine = l.on && /^(?:shoulder|back)$/.test(l.on.part) ? pl.act.loose.filter((q) => q.on?.who === l.on!.who && /^(?:shoulder|back)$/.test(q.on!.part)) : [], pole = mine.find((q) => POLE.test(`${q.id} ${things.get(q.id)?.what ?? ""}`)), hung = mine.filter((q) => q !== pole), s = pole && hung.length ? solved.find((q) => q.a.who === l.on!.who) : undefined, b0 = s?.f.bones["arm0.0"]?.p, b1 = s?.f.bones["arm1.0"]?.p;
      if (s && b0 && b1) { const A = inScene(as3(s), b0), B = inScene(as3(s), b1), H = s.f.body.H * s.k, mid = A.clone().lerp(B, 0.5), dir = B.clone().sub(A).setY(0).normalize(), half = H * 0.42, back = new THREE.Vector3(0, 0, -H * 0.05); mid.y += H * 0.045; mid.add(back);
        if (l === pole) { const y = Math.atan2(-dir.z, dir.x); pivot.clear(); pivot.rotation.set(0, 0, 0); pivot.position.set(0, 0, 0); const rod = e.form(`pole|${l.id}`, () => { const q = new Bench(look); q.on().stick([-1, 0, 0], [1, 0, 0], 0.045, "#8a5f38"); return q.build({ size: 0.6, kind: "small", seed: 3 }); }); rod.position.set(0, 0, 0); rod.rotation.set(0, y, 0); rod.scale.set(half * 1.06, H * 0.42, H * 0.42); h.scale.setScalar(1); h.add(rod); h.position.copy(mid); }
        else { const n = hung.indexOf(l), k = hung.length === 1 ? 1 : 1 - (2 * n) / (hung.length - 1), end = mid.clone().addScaledVector(dir, half * k), size = H * (hung.length > 2 ? 0.16 : 0.22), swing = Math.sin((g / fps) * 3.1 + n * 1.7) * 0.05, str = H * 0.2, top = (ex.y1 - ex.y0) / 100; o.position.set(0, -str - top * size, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); for (const q of o.children) q.scale.setScalar(size); pivot.position.set(0, 0, 0); pivot.rotation.set(0, 0, swing); h.scale.setScalar(1); h.position.copy(end);
          const cord = e.form(`cord|${l.id}`, () => { const q = new Bench(look), m = q.on(); for (const x of [-1, 1]) m.stick([0, 0, 0], [x * 0.24, -1, 0], 0.03, "#b79a6a"); return q.build({ size: 0.6, kind: "small", seed: 4 }); }); cord.position.set(0, 0, 0); cord.scale.set(size, str + size * 0.06, size); pivot.add(cord); } } }
    // (what is poured falls from the hand that pours, where that hand is drawn; over the own head it falls on the head)
    { const s = l.on && l.id.endsWith("-stream") ? solved.find((q) => q.a.who === l.on!.who) : undefined, e = s?.f.bones["arm0.e"]?.p, hd = s?.f.bones.head?.p; if (s && e && hd) { const w = inScene(as3(s), e), w0 = w.clone(), top = inScene(as3(s), hd), over = w0.y > top.y; h.position.set(over ? top.x + (w0.x - top.x) * 0.35 : w0.x + s.a.face * 0.5, w0.y - tall / 100 + (over ? 0.25 : 0), over ? top.z + s.f.body.head.rz * s.k : w0.z + 0.1); } }
    h.userData.loose = l.id; lain.set(l.id, [h.position.x, h.position.y, h.position.z]);
    if (spilt && l.lift < 3 && spilt.kind === "drop") { const o1 = e.form("spill", () => { const b = new Bench(look), m = b.on("water"); for (const [x, z, r] of [[0, 0, 0.62], [0.55, 0.12, 0.36], [-0.5, 0.18, 0.32], [0.95, -0.12, 0.13], [-0.86, -0.2, 0.1], [0.3, 0.5, 0.2]] as const) m.ball(r, "#80461f", x, 0.02, z, { sy: 0.06, sz: 0.62 }); return b.build({ size: 0.7, seed: 4 }); }), h1 = new THREE.Group(); h1.add(o1); stand(h1, l.x + 34, l.y + 4, depthAt(Math.max(l.y, FLOOR + 40)) - 0.05, 0.9); add(h1); }
  }
  for (const o of look.near?.(sf, lain) ?? []) add(o); aside3(s, cut, solved.map((q) => ({ x: q.n.outer.position.x, y: q.n.outer.position.y, z: q.n.outer.position.z, h: q.f.body.H * q.k, on: q.a.spot.split(".")[0] })), drawn, (pl.shot.lays ?? []).flatMap((l) => (l.at ? [l.at.split(".")[0]] : [])));
  e.measured(); if (e.q?.lite) thrift(e, s, cut, solved.map((q) => ({ n: q.n, x: q.n.outer.position.x, z: q.n.outer.position.z })));
  // ── the only light left: a candle where it stands, a torch in a hand ──
  if (out || pl.blackout > 0.05) {
    const burns = (id: unknown) => { if (typeof id !== "string" || pl.unlit.has(id)) return null; const th = things.get(id) ?? builtIn(id); return glowOf(`${id} ${th?.what ?? ""}`); };
    e.stage.updateMatrixWorld(true); let best: { p: [number, number, number]; r: number; color: string } | null = null; const box = new THREE.Box3();
    e.stage.traverse((o) => { const l = burns(o.userData.loose ?? o.userData.held); if (!l || (best && best.r >= l.r)) return; box.setFromObject(o); if (box.isEmpty()) return; best = { p: [(box.min.x + box.max.x) / 2, box.max.y + 0.5, box.max.z + 1.3], r: l.r, color: l.color }; });
    const b = best as { p: [number, number, number]; r: number; color: string } | null; if (b) e.flame(b.p, b.color === "#ffb347" ? "#ffa94d" : "#dcefff", (b.r / 430) * Math.min(1, pl.blackout * 2) * (1 + Math.sin(g / 3.1) * 0.05));
  }
  // what burns lights the place it burns in
  if (now) for (const { f } of now.forces) if (f.kind === "heat" && typeof f.from !== "string") { const k = strengthAt(f, now.sec), dim = Math.max(out ? 1 : 0, pl.dark ? 1 : 0.35); if (k > 0.05) e.flame([f.from[0] * METRE, (f.from[1] + f.size * 0.9) * METRE, f.from[2] * METRE - D0 + 3], "#ff9a45", 1.5 * k * dim * (1 + 0.09 * Math.sin(g / 2.3) + 0.05 * Math.sin(g / 1.1))); }
}
/**
 * What stands between the lens and the people is carried out for this set-up, as on a film set: a tree at the picture's edge,
 * a cupboard seen from behind. Judged once, from the middle of the set-up, so nothing comes or goes while one looks.
 */
function aside3(s: Setting, cut: Cut, people: { x: number; y: number; z: number; h: number; on: string }[], pieces: Map<string, { o: THREE.Object3D; depth: number }>, bears: string[]) {
  const eye = cut.eyes[1], ax = axes(eye), v = new THREE.Vector3(), box = new THREE.Box3(), seen = (x: number, y: number, z: number) => { const [a, b, d] = ahead(eye, v.set(x, y, z), ax); return { x: eye.cx + (eye.f * a) / Math.max(0.1, d), y: eye.cy - (eye.f * b) / Math.max(0.1, d), d }; };
  const who = people.map((p) => { const a = seen(p.x, p.y, p.z), b = seen(p.x, p.y + p.h, p.z), w = (eye.f * p.h * 0.26) / Math.max(0.1, a.d); return { x0: a.x - w, x1: a.x + w, y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y), d: a.d }; }).filter((q) => q.d > 0.5 && q.x1 > 0 && q.x0 < W && q.y1 > 0 && q.y0 < 1920);
  /* (nor what carries a thing: a kettle without its stove hangs in the air) */ const used = new Set([...people.map((p) => p.on), ...bears]), things = [...s.near.children.filter((o) => o.userData.prop), ...(cut.eyes.every((e) => Math.abs(e.yaw) < 12 && e.pitch < 12) ? [] : [...pieces].filter(([id]) => !used.has(id)).map(([, q]) => q.o))];
  // (from behind the back wall, what is built into it is gone with it)
  const behind = new Set(eye.eye[2] < -WALL ? [...pieces.values()].filter((q) => q.depth > WALL - 0.8).map((q) => q.o) : []);
  for (const o of things) {
    o.visible = true; box.setFromObject(o); if (box.isEmpty()) continue; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, d0 = 1e9, d1 = -1e9; for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) { const q = seen(x, y, z); d0 = Math.min(d0, q.d); d1 = Math.max(d1, q.d); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
    if (d1 < 0) continue; if (behind.has(o)) { o.visible = false; continue; } const mid = (d0 + d1) / 2, wide = Math.max(0, Math.min(W, x1) - Math.max(0, x0)) * Math.max(0, Math.min(1920, y1) - Math.max(0, y0));
    // over somebody, or a wall of it at the lens
    o.visible = !(d0 < 1.2 || (/* (with nobody there it is what the picture is of) */ who.length > 0 && wide > W * 1920 * 0.22 && who.every((q) => mid < q.d)) || who.some((q) => mid < q.d - 0.4 && Math.min(x1, q.x1) - Math.max(x0, q.x0) > (q.x1 - q.x0) * 0.12 && Math.min(y1, q.y1) - Math.max(y0, q.y0) > (q.y1 - q.y0) * 0.3));
  }
}
/** somebody less high than this in the picture (of 1920) is far */
const FAR_PX = 520;
/**
 * A body's shadow needs few of its corners: all that lie in one small box, on one bone, become one. Those triangles are kept behind the
 * others in the same list, and only the shadow's drawing reads them.
 */
function lightShadow(m: THREE.SkinnedMesh) {
  const g = m.geometry, u = g.userData as { all?: number; few?: number }; if (u.all === undefined) {
    const p = g.getAttribute("position"), b = g.getAttribute("skinIndex"), n = g.index ? g.index.count : p.count, I = (i: number) => (g.index ? g.index.getX(i) : i), first = new Map<string, number>(), to = new Int32Array(p.count); g.computeBoundingBox(); const s = Math.max(0.001, g.boundingBox!.max.y - g.boundingBox!.min.y) / 26, r = (v: number) => Math.round(v / s);
    for (let i = 0; i < p.count; i++) { const k = `${r(p.getX(i))},${r(p.getY(i))},${r(p.getZ(i))},${b.getX(i)}`, had = first.get(k); if (had === undefined) first.set(k, i); to[i] = had ?? i; }
    const out = new Uint32Array(n * 2), seen = new Set<string>(); let q = n; for (let i = 0; i < n; i++) out[i] = I(i);
    for (let i = 0; i < n; i += 3) { const a = to[I(i)], c = to[I(i + 1)], d = to[I(i + 2)]; if (a === c || c === d || a === d) continue; const k = [a, c, d].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); out[q++] = a; out[q++] = c; out[q++] = d; }
    g.setIndex(new THREE.BufferAttribute(out.slice(0, q), 1)); u.all = n; u.few = q - n; g.setDrawRange(0, n);
  }
  m.onBeforeShadow = (_r, _o, _c, _s, geo) => { const w = geo.userData as { all?: number; few?: number }; if (w.few) geo.setDrawRange(w.all!, w.few); };
  m.onAfterShadow = (_r, _o, _c, _s, geo) => { const w = geo.userData as { all?: number }; if (w.all !== undefined) geo.setDrawRange(0, w.all); };
}
/** On a weak phone the shadow is the second drawing of everything: only people, and what is big and beside them, have one. (A form is shared by poses, so the mark is put back each time.) */
const behindIt = new WeakMap<THREE.Object3D, Map<string, boolean>>();
/** Is somebody of the crowd wholly behind the forms of the back wall (the steps of a stand), from every place the lens has in this set-up? Told from rounded places alone, so a frame drawn first says the same. */
function behindWall(back: THREE.Object3D, cut: Cut, o: THREE.Object3D): boolean {
  const high = (o.userData.high as number | undefined) ?? 0; if (!high || cut.eyes.some((q) => q.eye[2] < -WALL + 1)) return false;
  let had = behindIt.get(back); if (!had) behindIt.set(back, (had = new Map())); const r = (v: number) => Math.round(v * 4) / 4, p = [r(o.position.x), r(o.position.y), r(o.position.z)], h = Math.ceil(high * 4) / 4, key = `${p}|${h}|${cut.eyes.map((q) => q.eye).join()}`, was = had.get(key); if (was !== undefined) return was;
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), to = new THREE.Vector3(), shut = cut.eyes.every((q) => ([[0, 1.3], [-0.45, 1], [0.45, 1], [-0.45, 0.5], [0.45, 0.5], [0, 0.05]] as const).every(([x, y]) => { from.set(...q.eye); to.set(p[0] + x * h, p[1] + y * h, p[2] + 0.2 * h).sub(from); ray.far = to.length(); ray.set(from, to.normalize()); return ray.intersectObject(back, true).length > 0; }));
  if (had.size > 400) had.clear(); had.set(key, shut); return shut;
}
function thrift(e: Engine, s: Setting, cut: Cut, people: { n: Actor3; z: number; x: number }[]) {
  const ball = new THREE.Sphere(), at3 = new THREE.Vector3(); e.stage.updateMatrixWorld(true);
  for (const top of e.stage.children) {
    if (top.userData.who) continue; top.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh || (m as THREE.SkinnedMesh).isSkinnedMesh || !(m.userData.cast ??= m.castShadow)) return; const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); ball.copy(g.boundingSphere!).applyMatrix4(m.matrixWorld); /* (what is as long as the room, a stand or its rail, lies in its own shade) */ m.castShadow = ball.radius > 0.9 && ball.radius < 9 && people.some((p) => ball.distanceToPoint(at3.set(p.x, 2, p.z)) < 2.4); });
  }
  for (const p of people) p.n.face.root.traverse((q) => { q.castShadow = false; });
  // who is beside the picture is not drawn there: a ball round all their bones, as they stand now, with room for a head and a wide skirt
  e.stage.traverse((q) => { const m = q as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; if (m.castShadow) lightShadow(m); const b = m.skeleton.bones.map((n) => new THREE.Vector3().setFromMatrixPosition(n.matrixWorld)), g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); m.boundingSphere = new THREE.Sphere().setFromPoints(b); m.boundingSphere.radius += (g.boundingBox!.max.y - g.boundingBox!.min.y) * 0.35; m.frustumCulled = true; });
  const back = s.sides?.find((q) => q.n[2] > 0)?.o; if (back) for (const o of e.stage.children) if (!o.userData.who && o.userData.high && behindWall(back, cut, o)) o.visible = false;
  // of the passers-by the two nearest, in a crowd the nearest
  const passers = e.stage.children.filter((o) => !o.userData.who && o.visible).flatMap((o) => { const l: THREE.SkinnedMesh[] = []; o.traverse((q) => { if ((q as THREE.SkinnedMesh).isSkinnedMesh) l.push(q as THREE.SkinnedMesh); }); return l.length ? [{ o, l, z: at3.setFromMatrixPosition(l[0].matrixWorld).z }] : []; }).sort((a, b) => b.z - a.z);
  passers.forEach((p, i) => { p.o.traverse((q) => { if ((q as THREE.Mesh).isMesh && !p.l.includes(q as THREE.SkinnedMesh)) q.castShadow = false; }); for (const m of p.l) m.castShadow = (m.userData.cast ??= m.castShadow) && i < (passers.length > 6 ? 1 : 2); });
}
/** a spill pressed onto the chest: a few flat pats of brown clay and two drips, lying on whatever is worn there */
function stainOn(e: Engine, look: Look3, f: ReturnType<typeof solve>): THREE.Object3D {
  const g0 = f.body.girth(0.5), g = f.body.parts.reduce((m, p) => (p.group === "torso" && p.what === "garment" && p.shape.kind === "loft" ? p.shape.rings.filter((r) => /^s\d/.test(r.bone)).reduce((n, r) => ({ rx: Math.max(n.rx, r.rx), rz: Math.max(n.rz, r.rz + (r.cz ?? 0)) }), m) : m), { rx: g0.rx, rz: g0.rz + g0.cz }), o = e.form("stain", () => { const b = new Bench(look), m = b.on(), c = "#7a431f", d = "#93562c"; const lie = (x: number, y: number) => -Math.abs(x) * 0.42 - Math.abs(y) * 0.05;
    // a splash: one uneven pool, tongues thrown out of it to all sides, loose drops, and runs of different lengths that end in a bead
    for (const [x, y, r, k] of [[0, 0, 0.36, 0], [0.2, 0.12, 0.27, 0], [-0.24, 0.06, 0.25, 0], [0.04, -0.22, 0.28, 0], [0.12, 0.1, 0.2, 1], [-0.1, -0.12, 0.17, 1], [0.56, 0.3, 0.075, 0], [-0.52, 0.36, 0.06, 0], [0.04, 0.6, 0.07, 0], [-0.56, -0.2, 0.05, 0], [0.62, -0.1, 0.05, 0]] as const) m.ball(r, k ? d : c, x, y, lie(x, y) + k * 0.03, { sz: 0.24, ry: x * 1.1 });
    for (const [x, y, x1, y1, r] of [[0.24, 0.2, 0.46, 0.4, 0.09], [-0.2, 0.2, -0.38, 0.42, 0.08], [0.3, 0, 0.52, -0.06, 0.08], [-0.3, 0, -0.5, 0.02, 0.09], [0, 0.26, 0.02, 0.46, 0.07]] as const) m.stick([x, y, lie(x, y)], [x1, y1, lie(x1, y1)], r, c);
    for (const [x, y, l, r] of [[-0.2, -0.24, 0.24, 0.07], [0.02, -0.4, 0.46, 0.08], [0.22, -0.3, 0.3, 0.06]] as const) { m.stick([x, y, lie(x, y)], [x, y - l, lie(x, y - l)], r, c); m.ball(r * 1.25, c, x, y - l, lie(x, y - l), { sz: 0.6, sy: 1.3 }); } return b.build({ size: 0.9, kind: "small", seed: 9 }); });
  const J = f.joints.contacts.belly, B = f.bones.s1 ?? f.bones.s0; o.scale.setScalar(g.rx * 0.95); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...B.x).normalize(), new THREE.Vector3(...B.y).normalize(), new THREE.Vector3(...B.z).normalize())); const up = g.rx * 0.5, out = Math.max(0, g.rz - g0.rz - g0.cz) + g.rx * 0.02;
  o.position.set(J.at[0] + B.y[0] * up + B.z[0] * out, J.at[1] + B.y[1] * up + B.z[1] * out, J.at[2] + B.y[2] * up + B.z[2] * out); return o;
}
const turnAbout = (o: THREE.Object3D, deg: number, x: number, y: number) => { const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); o.position.x += x - (x * c - y * s); o.position.y += y - (x * s + y * c); o.rotation.z = a; };
const WORDS: Record<string, string> = { phone: "smartphone", book: "book", bookUpside: "book", cup: "tea cup", money: "banknotes", bag: "bag" };
const kit = new Map<string, Thing>();
const canes = new WeakMap<Recipe, Recipe>();
const caned = (r: Recipe): Recipe => { let q = canes.get(r); if (!q) canes.set(r, (q = { ...r, carried: [{ what: "walking stick", at: "grasper", size: 0.62, color: "#7a4a2a", parts: [] }] as unknown as Recipe["carried"] })); return q; };
/** the few things the stage names without designing them */
const builtIn = (name: string): Thing | undefined => { if (!WORDS[name]) return undefined; let t = kit.get(name); if (!t) { t = { id: `kit-${name}`, what: WORDS[name], height: 0.28, parts: [], repeat: null, prop: { words: WORDS[name], seed: 3 } } as unknown as Thing; kit.set(name, t); } return t; };
/** a worn thing at its joint: made for a head of half height 1 */
function fitWorn(o: THREE.Object3D, kind: string, f: ReturnType<typeof solve>, slot?: string) {
  const b = f.body, H = f.bones.head, on = kind === "bag" || kind === "medal" || kind === "scarf" ? f.joints.contacts.chin : null, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...H.x).normalize(), new THREE.Vector3(...H.y).normalize(), new THREE.Vector3(...H.z).normalize()));
  if (kind === "ring") { const j = f.joints.graspers[0]; if (j) { o.position.set(...j.at); o.scale.setScalar(j.r); } return; }
  // what is strapped to the back or the waist goes with the chest, however the head turns: made in the head's measures, hung from where the head sits on a straight back
  // a harness lies round the trunk, over the clothes: as wide, as deep and as long as that trunk is
  if (kind === "harness") { const lo = f.bones.s0, hi = f.bones[`s${b.spine.n - 1}`], G = b.girth(0.6), V = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]), top = V(hi.p).addScaledVector(V(hi.y).normalize(), b.spine.seg), foot = V(lo.p), long = Math.max(0.01, top.distanceTo(foot)), Y = top.sub(foot).normalize(), Z = V(hi.z).addScaledVector(Y, -V(hi.z).dot(Y)).normalize(), X = new THREE.Vector3().crossVectors(Y, Z); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); o.position.copy(foot).addScaledVector(Y, long * 1.4).addScaledVector(Z, G.cz); o.scale.set(G.rx * 1.12, long / 3.1, G.rz * 1.12); return; }
  const T = kind === "tank" ? f.bones[`s${b.spine.n - 1}`] : undefined; if (T) { const v = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]).normalize(), Y = v(T.y); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v(T.x), Y, v(T.z))); o.position.set(...T.p).addScaledVector(Y, Math.hypot(H.p[0] - T.p[0], H.p[1] - T.p[1], H.p[2] - T.p[2])); o.scale.set(b.head.rx, b.head.h, b.head.rz); return; }
  if (on) { o.position.set(on.at[0], on.at[1] - b.head.h * 0.3, on.at[2]); o.scale.setScalar(b.head.h); return; }
  o.quaternion.copy(q); o.position.set(...H.p); o.scale.set(b.head.rx, b.head.h, b.head.rz);
  // pushed up onto the hair: turned back over the brow, clear of the hair by a little
  if (slot === "crown") { o.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.82)); o.scale.multiplyScalar(1.1); }
}

/**
 * One frame's forms without a picture of them, for the checks (scripts/see.ts looks at them in Node, where there is no
 * graphics card): everybody and everything exactly where the picture has them, and the camera that would take it.
 */
export function modelled(look: Look3, p: Omit<WorldProps, "sf">, sf: ShotFrame, lite = false): { stage: THREE.Group; cam: THREE.PerspectiveCamera } {
  const id = look.id + (lite ? "|lite" : ""); let e = engines.get(id); if (!e) engines.set(id, (e = new Engine(look, { shadowMap: {} } as unknown as THREE.WebGLRenderer, lite ? ({ lite, msaa: false, shadow: 1024 } as Quality) : undefined)));
  const w = { ...p, sf }, cut = cutOf(look, w, sf); assemble(e, w, sf, p.frame, lite ? e.rough : look, cut); e.look3(eyeOf(camOf(look, sf, nowOf(sf)))); e.stage.updateMatrixWorld(true); return { stage: e.stage, cam: e.cam };
}

export type { Play };
