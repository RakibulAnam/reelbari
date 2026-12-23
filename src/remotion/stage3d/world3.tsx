import React, { useLayoutEffect, useMemo, useRef } from "react";
import { useVideoConfig } from "remotion";
import * as THREE from "three";
import { bodyOf, recipesOf, recipeOf, solve, unitPx, viewOf, type Acting, type Recipe } from "../recipe";
import { GROWNUP } from "../recipe/act";
import type { Scene, SceneTimeline, Thing } from "../schema";
import { BRANCH, floorSpot, FLOOR, W, type Placed } from "../stage/catalog";
import type { ActorNow, Play } from "../stage/play";
import { perform } from "../stage/perform";
import { TV_SHOW } from "../prop/picture";
import { movingForm } from "./moving3";
import { glowOf } from "../stage/blackout";
import { heldScale, muralPx, pieceScale, planOfThing, propStateOf } from "../stage/propwire";
import { contactsOf } from "../stage/comic";
import { shotFrame, type ShotFrame } from "../stage/shotframe";
import { glassOf } from "../stage/styles/figure/ride";
import { recipeFor, sharedSize, spotsOf, unladen } from "../stage/styles/figure/where";
import { actorCut } from "../stage/waterplan";
import { thingMotion } from "../stage2d/thing";
import { Bench, dropGeos, Px } from "./cast3";
import { figure3, type Figure3 } from "./body3";
import { face3, type Face3 } from "./face3";
import type { Look3 } from "./look3";
import { actingFor3, drawnAt } from "./act3";
import { extras3 } from "./extras3";
import { happen3, replaced3 } from "./happen3";
import { bedOf, carrierAnchor, fleetOf } from "../stage/travel";
import { onVehicle } from "../stage/styles/figure/told";
import { armsRound, atEar, carry, chestOf, embraced, hugsOf } from "./touch3";
import { elbowRoom, emptied, matForm, quiltFor, unparked, handsOn, inScene, parkedDepth, parkedHere, pedalsFor, quilted, spillNow, splashOf, stumbled, tucked } from "./moments3";
import { rideNow, vehicleForm } from "./rides3";
import { buildForm, footOf, limbForm, PIECES, type Now } from "./pieces3";
import { crop, depthAt, pxAt, rowOf, stand, at, WALL } from "./space3";
import { setting3, type Setting } from "./setting3";
import { footNow, plant, topAt } from "./seats3";
import { solidOf } from "./solids3";
import { before as near, inGlass, shadeCasters, isMirror, isScreen, mirrorPx, shadeAct } from "../stage/shades";
import { paneOf, type Pane } from "../stage/shadesview";
import { back3, glassPicture, pane3, pond3, shades3, type Twin, type TwinOf } from "./shades3";
import { extentOf, isCup, modelOf, thingForm, thingOfPlan } from "./things3";
import { wornForm } from "./worn3";

/**
 * ONE FRAME OF A SHOT IN 3D, for any look (look3.ts). The staging is the 2D stage's own (stage/shotframe.ts): who is
 * where, in what pose, what lies on the floor, what the camera shows. This file stands forms there and takes a picture
 * of them; Stage.tsx lays the speech, captions, marks and cards over it.
 *
 * MADE ONCE: a figure per recipe, a form per piece and thing and per state of it, the place and its far picture per set
 * and hour. A pose is held for `look.poses` a second; while neither the pose nor the camera changes nothing is drawn at
 * all, and while only the camera moves no body is posed and no shadow drawn. One WebGL context serves every shot of the
 * page (a browser has only a few), so shaders are compiled once a reel.
 */
export type WorldProps = { sf: ShotFrame; timeline: SceneTimeline; scene: Scene; index: number; frame: number; durationInFrames: number; from: number };

/** the last frame at which a new pose is struck */
export const heldFrame = (frame: number, fps: number, poses: number): number => (poses >= fps ? frame : Math.floor((Math.floor((frame * poses) / fps + 1e-6) * fps) / poses + 1e-6));

type Actor3 = { fig: Figure3; face: Face3; outer: THREE.Group; inner: THREE.Group; hand: THREE.Group };
type Cached = { o: THREE.Object3D; used: number };
const FAR_D = 200, OUT = { x0: -300, x1: 1380, y0: -520, y1: 2440 };

/** a red bundle against a red dress is lost, however well it is made: what has the colour of the clothes behind it is held a shade lighter (or darker, when it is light already) */
const paler = new Map<string, Thing>();
function stoodOff(th: Thing | undefined, r: Recipe): Thing | undefined {
  const c = th?.parts?.find((q) => q.color)?.color, tops = r.garments.filter((g) => /top|outer|full/.test(g.slot)).map((g) => g.color); if (!th || !c || th.picture) return th;
  const A = new THREE.Color(c), far = (x: string) => { const B = new THREE.Color(x), s = (v: number) => Math.pow(v, 1 / 2.2) * 255; return Math.hypot(s(A.r) - s(B.r), s(A.g) - s(B.g), s(A.b) - s(B.b)); }; if (!tops.some((x) => far(x) < 62)) return th;
  const light = A.getHSL({ h: 0, s: 0, l: 0 }).l > 0.6, key = `${th.id}|${c}|${light}`; let q = paler.get(key); if (!q) paler.set(key, (q = { ...th, id: `${th.id}~`, parts: th.parts.map((p) => (p.color ? { ...p, color: `#${new THREE.Color(p.color).lerp(new THREE.Color(light ? "#5a3a2a" : "#ffe6c4"), light ? 0.4 : 0.42).getHexString()}` } : p)) })); return q;
}


class Engine {
  r: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(); stage = new THREE.Group();
  private rig; private forms = new Map<string, Cached>(); private settings = new Map<string, Setting & { tex: THREE.Texture | null }>(); private actors = new Map<string, Actor3>(); private tick = 0;
  private backdrop: THREE.Mesh; private quad: { scene: THREE.Scene; cam: THREE.OrthographicCamera; mat: THREE.ShaderMaterial };
  posed = "";
  /** the look with a coarser cut, for the many people of a crowd */
  private rough: Look3;
  constructor(public look: Look3, bare?: THREE.WebGLRenderer) {
    this.rough = { ...look, round: { limb: Math.max(8, look.round.limb - 6), along: 1, small: Math.max(6, look.round.small - 2) } };
    this.r = bare ?? new THREE.WebGLRenderer({ canvas: document.createElement("canvas"), antialias: true, alpha: false, powerPreference: "high-performance" });
    this.r.toneMapping = look.tone.mapping; this.r.toneMappingExposure = look.tone.exposure; this.r.shadowMap.enabled = !!look.shadow; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.shadowMap.autoUpdate = false;
    this.rig = look.light(); if (look.shadow) { this.rig.key.shadow.mapSize.set(look.shadow.size, look.shadow.size); this.rig.key.shadow.radius = look.shadow.radius; }
    this.scene.add(this.rig.group, this.stage);
    // the far picture hangs behind everything, exactly where it was taken
    const [x0, y0] = at(OUT.x0, OUT.y0, FAR_D), [x1, y1] = at(OUT.x1, OUT.y1, FAR_D), g = new THREE.PlaneGeometry(x1 - x0, y0 - y1);
    this.backdrop = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false })); this.backdrop.position.set((x0 + x1) / 2, (y0 + y1) / 2, -FAR_D); this.backdrop.renderOrder = -5; this.scene.add(this.backdrop);
    const mat = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec4 s=texture2D(t,u)*.1964;s+=(texture2D(t,u+d*1.411)+texture2D(t,u-d*1.411))*.2969;s+=(texture2D(t,u+d*3.294)+texture2D(t,u-d*3.294))*.0944;s+=(texture2D(t,u+d*5.176)+texture2D(t,u-d*5.176))*.0104;gl_FragColor=s;}" });
    const qs = new THREE.Scene(); qs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); this.quad = { scene: qs, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat };
  }
  /** the far set, taken once and put out of focus */
  private photograph(s: Setting): THREE.Texture | null {
    if (!s.far || !this.r.render) return null;
    const w = 840, h = Math.round((w * (OUT.y1 - OUT.y0)) / (OUT.x1 - OUT.x0)), o = { type: THREE.HalfFloatType, samples: 4 }, a = new THREE.WebGLRenderTarget(w, h, o), b = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false }), cam = new THREE.PerspectiveCamera(), k = 1080 / (OUT.x1 - OUT.x0);
    // the crop that shows the whole of OUT in a stage-sized window (its height is stretched to fit)
    crop(cam, { s: k, tx: -OUT.x0 * k, ty: -OUT.y0 * k }); const n = 4 / 3000; cam.projectionMatrix.makePerspective((OUT.x0 - W / 2) * n, (OUT.x1 - W / 2) * n, (400 - OUT.y0) * n, (400 - OUT.y1) * n, 4, 400); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    const rig = this.look.light(); rig.set(s.hour); rig.key.castShadow = false; s.far.add(rig.group);
    const clear = this.r.getClearAlpha(); this.r.setClearColor(0, 0); this.r.setRenderTarget(a); this.r.clear(); this.r.render(s.far, cam);
    const px = (this.look.far.blur / 5) * (w / (OUT.x1 - OUT.x0)); for (let i = 0; i < 4 && this.look.far.blur > 0; i++) { this.quad.mat.uniforms.t.value = (i % 2 ? b : a).texture; this.quad.mat.uniforms.d.value.set(i % 2 ? 0 : px / w, i % 2 ? px / h : 0); this.r.setRenderTarget(i % 2 ? a : b); this.r.render(this.quad.scene, this.quad.cam); }
    this.r.setRenderTarget(null); this.r.setClearColor(0, clear); b.dispose(); s.far.traverse((m) => { (m as THREE.Mesh).geometry?.dispose?.(); }); s.far = null;
    const t = a.texture; (t as THREE.Texture & { rt?: THREE.WebGLRenderTarget }).rt = a; return t;
  }
  setting(key: string, make: () => Setting) {
    let s = this.settings.get(key);
    if (!s) { const m = make(); s = { ...m, tex: this.photograph(m) }; if (this.settings.size > 5) { const [k0, o] = this.settings.entries().next().value!; dropGeos(o.near); (o.tex as (THREE.Texture & { rt?: THREE.WebGLRenderTarget }) | null)?.rt?.dispose(); this.settings.delete(k0); } this.settings.set(key, s); }
    return s;
  }
  /** a form made once for its key; the same key twice in one picture is two copies of it */
  form(key: string, make: () => THREE.Object3D): THREE.Object3D {
    let k = key, c = this.forms.get(k), n = 0; while (c && c.used === this.tick) { k = `${key}#${++n}`; c = this.forms.get(k); }
    if (!c) { c = { o: n ? this.forms.get(key)!.o.clone() : make(), used: 0 }; this.forms.set(k, c); }
    c.used = this.tick; c.o.rotation.set(0, 0, 0); return c.o;
  }
  actor(who: string, recipe: Recipe, see: number, rough = false): Actor3 {
    const k = `${who}|${bodyOf(recipe).key}|${see.toFixed(1)}`; let a = this.actors.get(k);
    if (!a) { const fig = figure3(recipe, rough ? this.rough : this.look, see), face = (this.look.face ?? face3)(this.look), outer = new THREE.Group(), inner = new THREE.Group(), hand = new THREE.Group(); inner.add(fig.root, face.root, hand); outer.add(inner); a = { fig, face, outer, inner, hand }; if (this.actors.size > 90) this.actors.clear(); this.actors.set(k, a); }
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
  light(s: Setting & { tex: THREE.Texture | null }) { this.rig.set(s.hour); const m = this.backdrop.material as THREE.MeshBasicMaterial; this.backdrop.visible = !!s.tex; if (m.map !== s.tex) { m.map = s.tex; m.needsUpdate = true; } this.stage.add(s.near); if (s.sky) { s.sky.renderOrder = -9; this.stage.add(s.sky); } }
  draw(out: HTMLCanvasElement, v: { s: number; tx: number; ty: number }, shadows: boolean) {
    const w = out.width, h = out.height, size = this.r.getSize(new THREE.Vector2()); if (size.x !== w || size.y !== h) { this.r.setPixelRatio(1); this.r.setSize(w, h, false); }
    crop(this.cam, v); this.r.shadowMap.needsUpdate = shadows;
    if (this.look.draw) this.look.draw(this.r, this.scene, this.cam, w, h); else this.r.render(this.scene, this.cam);
    out.getContext("2d")!.drawImage(this.r.domElement, 0, 0);
  }
}
const engines = new Map<string, Engine>();
const engineOf = (look: Look3) => { let e = engines.get(look.id); if (!e) { e = new Engine(look); engines.set(look.id, e); } return e; };

// ───────────── what stands where ─────────────
/** how far in front of the eye somebody is: the floor row they stand on, or the piece they are on or behind */
function depthOf(a: ActorNow, placed: readonly Placed[]): number {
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

function assemble(e: Engine, p: WorldProps, sf: ShotFrame, q: number, look: Look3) {
  const { pl, p2, links } = sf, { layout, things, g } = pl, fps = p.timeline.fps || 30, indoor = p2.place ? !p2.place.outdoor : pl.plan.place === "room", hour = typeof pl.timeOfDay === "number" && (pl.shot as { timeOfDay?: unknown }).timeOfDay !== undefined ? Math.round(pl.timeOfDay * 2) / 2 : undefined;
  const wk = pl.shot.weather ? pl.weatherIntensity : undefined, out = indoor && (pl.dark || pl.blackout > 0.25), setNo = pl.shot.set ?? 0, add = (o: THREE.Object3D) => { e.stage.add(o); return o; };
  e.begin();
  const waits = parkedHere(p.timeline, p.index, pl.actors.map((a) => a.x));
  const s = e.setting(`${pl.seed}|${setNo}|${pl.shot.weather ?? ""}|${JSON.stringify(pl.plan)}|${hour}|${wk?.toFixed(1)}|${out}${pl.blackout > 0.25}|${p2.travel ? `${p2.travelNow?.region}${p2.travel.carrier}` : ""}${waits ? "w" : ""}`, () => setting3({ weather: pl.shot.weather, ...(p2.travel ? { ride: { region: p2.travel.carrier === "plane" ? "sky" : p2.travelNow?.region ?? "village", water: bedOf(p2.travel) === "water" } } : {}), set: pl.plan, plan: waits ? unparked(p2.place) : p2.place, placed: layout.placed, hour, weatherK: wk, seed: (pl.seed || 7) + setNo, out, lamp: indoor && pl.dark && !(pl.blackout > 0.25), dark: pl.dark || (pl.night && !indoor) ? 1 : 0, look })); e.light(s);
  const night = s.hour.dark > 0.45, dark = s.hour.dark > 0.45 || out, era = pl.era && pl.era.era !== "timeless" ? pl.era.year ?? pl.era.era : undefined;
  const planned = (th: Thing, st?: Record<string, number>, keyed?: Set<string>) => modelOf(th) || solidOf(th) ? null : planOfThing(th, p.timeline.template, st ? propStateOf(st, keyed ?? new Set()) : undefined, era);
  /** a designed thing or a library prop as a form with its foot at 0, `k` stage units tall for its 100 canvas */
  const thing = (th: Thing, px: number, st?: Record<string, number>, keyed?: Set<string>): THREE.Group => {
    const so = solidOf(th); if (so) { const o = e.form(`so|${th.id}`, () => so.make(look)), w = new THREE.Group(); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(px / 100); w.add(o); return w; }
    const mv = movingForm((k, make) => e.form(k, make as () => THREE.Group), th, look); if (mv) { mv.scale.setScalar(px / 100); const w = new THREE.Group(); w.add(mv); return w; }
    const plan = planned(th, st, keyed), flat = plan ? thingOfPlan(plan) : modelOf(th) ?? th, o = e.form(`th|${th.id}|${plan ? `${plan.signature}|${JSON.stringify(plan.state)}` : flat.parts.length}`, () => thingForm(flat, look, th.id.length * 7)), w = new THREE.Group(); o.position.set(0, 0, 0); o.scale.setScalar(px / 100); w.add(o); return w;
  };
  /** how big a small thing is in a hand, and so everywhere else too: a phone is no bigger on the ground than at the ear */
  const handy = (th: Thing, hp: ReturnType<typeof planned>) => (solidOf(th)?.px ?? (hp ? heldScale(hp) * Math.max(hp.w, hp.h) : Math.min(250, Math.max(modelOf(th) ? 84 : 70, (th.height ?? 0.3) * 520))));
  /** the outline a thing is measured by */
  const flatOf = (th: Thing, plan: ReturnType<typeof planned>) => solidOf(th) ?? (plan ? thingOfPlan(plan) : modelOf(th) ?? th);
  const acting = new Set(pl.actors.map((a) => a.who)), inHand = new Set(pl.actors.map((a) => a.held).filter(Boolean));
  // ── a ride: the world goes past the carrier ──
  const forms = { form: (k: string, f: () => THREE.Object3D) => { const o = e.form(k, f); return o; }, add, look, hour: s.hour };
  const known = recipesOf({ characters: pl.chars, things: p.timeline.things ?? [] }), /* (whoever nobody designed, the hired puller of a rickshaw, is an ordinary person here too) */ extra = pl.actors.filter((a) => !known.has(a.who) && !a.thingPx).flatMap((a) => { const r = recipeFor(p.timeline, a.who); return r ? [[a.who, r] as const] : []; }), cast0 = extra.length ? new Map([...known, ...extra]) : known, cast = look.recast ? new Map([...cast0].map(([w, r]) => [w, look.recast!(r)])) : cast0;
  // whoever pedals, each on their own vehicle, and the pedals brought up to their legs
  const vehicleOf = (a: ActorNow) => (p2.travel ? fleetOf(p2.travel).find((v) => (v.id ?? v.carrier) === (onVehicle(a.spot) ?? onVehicle(a.from))?.v) ?? p2.travel : null);
  const riders3 = p2.travel ? pl.actors.filter((a) => a.ride?.crank && cast.get(a.who)).map((a) => { const v = vehicleOf(a)!; return { who: a.who, id: v.id ?? v.carrier, pedals: pedalsFor(bodyOf(cast.get(a.who)!), a) }; }) : [];
  const before = e.stage.children.length; if (p2.travel && p2.travelNow) rideNow(forms, p2.travel, p2.travelNow, p2.sec * pl.shotT, Object.fromEntries(riders3.map((q) => [q.id, { up: q.pedals.up, r: q.pedals.r, phase: q.pedals.phase }])));
  const carrier = p2.travel ? e.stage.children.slice(before) : [];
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
    add(holder); if (!drawn.has(pc.id)) drawn.set(pc.id, { o: holder, mid, half: pc.w / 2, depth, row, steps: false, r: 0 });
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
  const solved: { a: ActorNow; f: ReturnType<typeof solve>; n: Actor3; k: number }[] = []; /* how long what each one holds is, body units */ const hpxOf = new Map<string, number>();
  for (const a0 of people) {
    const bound = links.bodies[a0.who]?.w ?? 0, a = perform(drawnAt(a0, bound, !!links.bodies[a0.who]?.on), pl, { timeline: p.timeline, scene: p.scene, index: p.index, dur: p.durationInFrames, bound: hugs.has(a0.who) ? 1 : bound }), cut = p2.regions.length ? actorCut(p2.regions, a, g) : null, ay = a.y + (cut?.sink ?? 0);
    if (a.variant === "none" || a.variant === "hidden") continue;
    const alpha = Math.max(0.08, Math.min(1, (a.tune?.alpha ?? 1) * (a.variant === "double" ? 0.45 : a.variant === "shadow" ? 0.6 : 1))), th = a.thingPx ? things.get(a.who) : undefined, depth0 = p2.travel?.told && a.layer !== "ride" ? depthAt(Math.max(FLOOR + 40, a.y)) : p2.travel ? depthAt(carrierAnchor(vehicleOf(a)!).y) + (a.ride ? 0 : 0.1 + aside(a.who)) : depthOf(a, layout.placed), spot3 = perch(a, ay, depth0), depth = spot3.d, recipe = dressed(a, cast.get(a.who)) ?? (th ? null : recipeOf(pl.chars.find((c) => c.id === a.who) ?? ({ id: a.who, name: a.who } as never)));
    if (!recipe) { if (th) { const o = thing(th, a.thingPx!); const h = new THREE.Group(); h.add(o); stand(h, a.x, a.y, depth); h.scale.x *= a.face; const mo = thingMotion(th, g) as { dx?: number; dy?: number; rot?: number }; o.position.set((mo.dx ?? 0) / 100, -(mo.dy ?? 0) / 100, 0); o.rotation.z = -((mo.rot ?? 0) * Math.PI) / 180; add(h); } continue; }
    const n = e.actor(a.who, recipe, Math.round(alpha * 10) / 10), body = n.fig.body, px = unitPx(a, body), speaking = pl.speaker?.who === a.who && pl.talking;
    const toRim = !!a.held && !!drawn.get(a.spot.split(".")[0])?.rim && a.spot.endsWith(".mouth"), rimTh = toRim && !eaten(a.who, String(a.held)) ? things.get(a.held as string) : undefined, heldTh = a.held && !toRim && bound < 0.5 && !((hugs.get(a.who) as { k: number } | undefined)?.k! > 0.35) /* (in a hug it is out of the way) */ ? stoodOff(things.get(a.held) ?? builtIn(a.held), recipe) : undefined, hp = heldTh ? planned(heldTh) : null, share3 = heldTh ? sharedSize(p.timeline, heldTh.id) : null, child = Math.max(0.5, Math.min(1, (share3?.H ?? body.H) * 1.05)), own = heldTh ? handy(heldTh, hp) : 0, laid = heldTh && !a.ride ? solidOf(heldTh)?.carry : undefined, hpx0 = !heldTh ? 0 : /* (what came off a head is as big in the hand as it was on it) */ /\bwig|পরচুলা/i.test(`${heldTh.id} ${heldTh.what}`) ? 1.9 * (share3?.head ?? body.head.rx) * px : heldTh.picture ? Math.max(own * (share3 ? px / GROWNUP : a.scale), (share3?.H ?? body.H) * px * 0.42) : laid && body.form === "upright" ? Math.min(own * a.scale, 2 * chestOf(body) * laid * px) : own < 130 ? own : hp ? own * (share3 ? px / GROWNUP : a.scale) * ((share3?.H ?? body.H) < 0.8 ? child : 1) : Math.max(70, own * child) * Math.min(1.1, share3 ? px / GROWNUP : a.scale); /* (nothing held is so small that the fist round it hides it) */ const hpx = heldTh && !heldTh.picture && !laid ? Math.max(hpx0, Math.min((share3?.H ?? body.H) * px * 0.4, (share3?.end ?? body.limbs.find((l) => l.use === "arm")?.end ?? 0) * px * 3)) : hpx0;
    const act: Acting = actingFor3(a, body, px, { talk: speaking ? pl.talk : 0, blink: a.mood === "sleepy" && a.pose.lean < -45 ? true : (g + a.who.length * 31) % 96 < 5, floorPx: a.pose.hip < 100 && !a.ride && !a.lift ? seatDrop(spot3.y === at(a.x, ay, depth)[1] ? rowOf(depth) - a.y : spot3.y / pxAt(depth), px) : undefined, held: heldTh ? hpx : 0, frame: g, speaking, links: bound, seed: pl.seed, sec: g / fps, recipe, touch: hugs.has(a.who) ? undefined : sinks(a.who) ?? pl.touch?.[a.who], shield: pl.act.pose[a.who]?.name === "startled" && !!pl.shot.actions?.some((x: { to?: string; kind: string }) => x.to === a.who && /throw|hit|kick/.test(x.kind)) ? pl.act.pose[a.who].w : 0, far: !a.ride && recipe.plan === "biped" && !!pl.shot.steps?.some((x: { who: string; target?: string; part?: string }) => x.who === a.who && x.part !== "graspers" && /\.(?:ear|mouth|cheek|face|eyes|forehead|chin|nose|head|hair)$/.test(x.target ?? "") && !x.target!.startsWith("self.")), self: a0, actors: people });
    // an animal looking out of a tank stands up in it, its paws on the rim, everything below the neck inside
    const mouth = a.spot.endsWith(".mouth") ? drawn.get(a.spot.split(".")[0]) : undefined, inTank = mouth?.rim && body.form === "level" ? mouth : undefined; if (inTank) { act.post = "sit"; act.settle = 1; act.walk = undefined; }
    const f = solve(body, act, g / fps); if (!a.ride && !inTank) look.stance?.(f);
    // both shoes are on the pedals, however short the legs are: clay (and cloth) gives
    // in a closed carrier the legs are drawn up on the seat, inside the body (on a boat, inside the hull): nobody's feet come out through its side
    if (p2.travel && !(p2.travel.told && a.layer !== "ride") && (glassOf(vehicleOf(a)!) || (vehicleOf(a)!.carrier === "boat" && a.pose.hip < 100)) && !a.thingPx) for (const l of body.limbs) if (l.use === "leg" && l.seg.length === 2 && f.bones[`${l.id}.0`]) { const h = f.bones[`${l.id}.0`].p; plant(f, l.id, [h[0] * 0.6, h[1] - 0.04 * body.H, h[2] + 0.1 * body.H], [0, 0.6, 1], 2); }
    const pedals = a.ride?.crank ? riders3.find((q) => q.who === a.who)?.pedals : undefined; if (a.ride && act.ride?.rests) for (const l of body.limbs) { const at0 = l.use === "leg" && l.seg.length === 2 ? footNow(f, l.id) : null, q = (pedals && a.ride.crank ? pedals.at(act.ride.rests) : act.ride.rests)[l.side > 0 ? 1 : 0]; if (at0) { const y = q[1] + (act.lift ?? 0) + l.end * 0.3; if (Math.hypot(at0[1] - y, at0[2] - q[2]) > 0.02) plant(f, l.id, [at0[0] * 0.8, y, q[2]], [l.side * 0.35, 0.3, 1], 2); } }
    const v = inTank ? { ...viewOf(f), yaw: 34 } : viewOf(f), hug = hugs.get(a.who) as { k: number } | undefined; if (hug) v.yaw += (44 - v.yaw) * hug.k;
    // a flat thing lies on both arms; a receiver is at its owner's ear, also when they have lain down with it
    const T1 = pl.touch?.[a.who], gets = /\.(?:front|hand)$/.test(T1?.target ?? "") ? people.find((q) => T1!.target!.startsWith(`${q.who}.`)) : undefined, both = laid && f.held[0] && !hug ? carry(f, hpx / px, T1, gets?.at && a0.at ? Math.max(0, Math.min(0.3 * body.H, (gets.y + gets.at.belly.y - a0.y - a0.at.belly.y) / px - 0.04 * body.H)) : 0) : null, lies = a.pose.lean < -45, ear = heldTh && (solidOf(heldTh)?.ear || T1?.target === "self.ear" && /phone|mobile|ফোন|মোবাইল/i.test(`${heldTh.id} ${heldTh.what}`)) && f.held[0] && (lies || T1?.target === "self.ear") ? atEar(f, lies ? 1 : T1?.k ?? 1, v.yaw) : null; if (both ?? ear) f.held[0].at = (both ?? ear)!;
    n.inner.rotation.set(((v.pitch ?? 0) * Math.PI) / 180, (v.yaw * Math.PI) / 180, 0, "XYZ");
    const k = px * pxAt(depth); n.outer.position.set(spot3.x, spot3.y, spot3.z); n.outer.scale.set(k * a.face, k, k); n.outer.rotation.set(0, 0, 0);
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
      const o = thing(heldTh, hpx), h = f.held[0], so = solidOf(heldTh), flat = flatOf(heldTh, hp), ex = extentOf(flat.parts), grip = hp?.sockets?.grip ?? hp?.sockets?.handle, mid = ((ex.x0 + ex.x1) / 2 - 50) / 100, up = grip && hp ? (-grip.y / Math.max(hp.w, hp.h)) * 0.94 : ((100 - ex.y1) + (ex.y1 - ex.y0) * (heldTh.picture ? 0.08 : 0.38)) / 100, H = hpx / 100, w = new THREE.Group();
      o.position.set(-(grip && hp ? (grip.x / Math.max(hp.w, hp.h)) * 0.94 : mid) * H, -up * H, 0.05); if (so) { o.position.set(-so.grip[0] * H, -so.grip[1] * H, so.grip[2] * H); o.rotation.set((so.tip * Math.PI) / 180, (so.turn * Math.PI) / 180, 0); } w.add(o); w.rotation.z = -((a.heldRot ?? 0) * Math.PI) / 180;
      const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(...h.at.x).normalize(), new THREE.Vector3(...h.at.y).normalize(), new THREE.Vector3(...h.at.z).normalize()), hold = new THREE.Group(); hold.quaternion.setFromRotationMatrix(m);
      // a plate, a folded shirt: level and turned to us, however the wrist is bent
      if ((so && !both && !ear) || heldTh.picture) hold.quaternion.setFromEuler(new THREE.Euler(0, (-v.yaw * Math.PI) / 180, 0)); hold.position.set(...h.at.p); if (T1 && !both && !ear && !heldTh.picture && /\.(?:front|hand|hip)$/.test(T1.target ?? "") && !T1.target!.startsWith("self.")) { const e = (body.limbs.find((l) => l.use === "arm")?.end ?? 0) * (T1.k ?? 1), y = (v.yaw * Math.PI) / 180; hold.position.y += e * 1.7; hold.position.x -= Math.sin(y) * e * 1.5; hold.position.z += Math.cos(y) * e * 1.5; } /* (between two hands it stands clear of both fists, on our side of them) */ hold.scale.setScalar(100 / px); hold.add(w); n.hand.add(hold);
    }
    // one finger up, or out: pressed onto the fist for as long as the pose shows it
    if ((a.pose.finger ?? 0) > 0.5 && !heldTh && f.bones["arm0.e"]) { const E = f.bones["arm0.e"], r = body.limbs[0].end, c = recipe.colors.skin, o = e.form(`fg|${c}|${r.toFixed(3)}`, () => { const b = new Bench(look, (h) => look.tint(h, "skin")); b.on().stick([0, 0, 0], [0, r * 1.75, r * 0.12], r * 0.34, c); return b.build({ size: 0.12, kind: "small", seed: 3 }); }); o.position.set(E.p[0] + E.y[0] * r * 0.9, E.p[1] + E.y[1] * r * 0.9, E.p[2] + E.y[2] * r * 0.9); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...E.x).normalize(), new THREE.Vector3(...E.y).normalize(), new THREE.Vector3(...E.z).normalize())); n.hand.add(o); }
    for (const wn of a.worn ?? []) { if (wn.kind === "stain") { n.hand.add(stainOn(e, look, f)); continue; } const o = e.form(`wn|${wn.kind}|${wn.thing ?? ""}`, () => wornForm(wn.kind, `${wn.thing ?? ""} ${wn.thing ? things.get(wn.thing)?.what ?? "" : ""}`, look)); fitWorn(o, wn.kind, f); n.hand.add(o); }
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
  // ── an arm that only talks along does not lie over somebody else's eyes: it is drawn in before the own body ──
  for (const s of solved) {
    if (s.a.ride || s.a.thingPx || s.f.body.form !== "upright" || hugs.has(s.a.who)) continue; s.n.outer.updateMatrixWorld(true);
    // (of two arms the one that is sent somewhere stays there)
    const T = (pl.touch?.[s.a.who]?.k ?? 0) > 0.02 ? pl.touch![s.a.who] : undefined, p = T ? solved.find((q) => q !== s && T.target?.startsWith(`${q.a.who}.`)) : undefined; if (T && (!p || T.part === "graspers")) continue; const tip = (id: string) => new THREE.Vector3(...s.f.bones[`${id}.e`].p).applyMatrix4(s.n.inner.matrixWorld), sent = p ? [...arms(s)].sort((u, v) => Math.abs(tip(u.id).x - p.n.outer.position.x) - Math.abs(tip(v.id).x - p.n.outer.position.x))[0] : undefined;
    for (const l of arms(s)) if (l !== sent) for (const w of solved) {
      const c = w === s ? undefined : headOf(w); if (!c) continue; const at3 = (i: string) => new THREE.Vector3(...s.f.bones[`${l.id}.${i}`].p).applyMatrix4(s.n.inner.matrixWorld), root = at3("0"), pts = [root, at3("1"), at3("e")], R = Math.max(w.f.body.head.rx, w.f.body.head.h * 0.5) * w.k + l.end * s.k * 0.8;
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
    const small = pane.ry < 150, twins = inGlass(now, mirror, near(pl.actors, x + pane.cx, small)).sort((p, q) => p.a.x - q.a.x).flatMap(({ a, as }, i) => { const t = twin({ ...a, face: -a.face as 1 | -1, ...(now?.mood ? { mood: now.mood } : {}), ...(now?.age ? { marks: [...(a.marks ?? []), now.age] } : {}) } as ActorNow, `~g${id}${i}`, now?.does && now.does !== "follow" ? shadeAct(now.does, now.since, fps, a.pose).pose : undefined, as === a.who ? undefined : as); return t ? [t] : []; });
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
  extras3({ ...forms, comic: ct.bus.length > 0 || ct.written.length > 0, sf, fps, dur: p.durationInFrames, frame: q, figure: (who, r) => e.actor(who, r, 1, true) });
  happen3({ ...forms, sf });
  // ── what nobody holds ──
  const inHands = new Set((p.timeline.staging?.shots ?? []).flatMap((x: { actors?: Record<string, unknown[]> }) => Object.values(x.actors ?? {}).flat().map((k) => (k as { hold?: string }).hold).filter(Boolean) as string[]));
  // a small thing on the ground lies clear of everybody's shoes
  const beside = (x: number, more = 0) => { let d = 0; const R = 95 + more; for (const a of pl.actors) if (Math.abs(a.x - x) < R && a.y > FLOOR + 120) d = (more && a.pose.hip < 190 ? -a.face : x >= a.x ? 1 : -1) * (R + (more && a.pose.hip < 190 ? (x - a.x) * a.face : -Math.abs(a.x - x))); return d; };
  for (const l of pl.act.loose) {
    const th = things.get(l.id); if (!th) continue;
    // a spilt cup lies there while the spill is the matter; by the next scene somebody has cleared it, unless the story comes back to it
    const cup = isCup(th), spilt = cup ? ((pl.shot.actions ?? []) as { thing?: string; kind: string }[]).find((x: { thing?: string }) => x.thing === l.id) : undefined; if (cup && !spilt && !(p.timeline.staging?.shots ?? []).slice(p.index).some((x: { lays?: unknown; steps?: unknown; actors?: unknown }) => JSON.stringify([x.lays, x.steps, x.actors]).includes(`"${l.id}"`))) continue;
    const boat = /\bboat\b|নৌকা|dinghy|raft/i.test(`${th.id} ${th.what}`), big = muralPx(th, l), px = big ?? (boat ? 560 : isMirror(th) && (th.height ?? 0) > 0.6 ? mirrorPx(th.height!) : handy(th, planned(th)) < 130 || inHands.has(l.id) ? handy(th, planned(th)) : Math.min(l.back ? 420 : 260, Math.max(140, (th.height ?? 0.3) * 540))), plan = planned(th), ex = extentOf(flatOf(th, plan).parts), sd = solidOf(th);
    const o = thing(th, px); if (isMirror(th) || isScreen(th)) glassOn(l.id, th, paneIn(th, px), l.x, 0.01, o); const h = new THREE.Group(), pivot = new THREE.Group(), tall = ((100 - ex.y0) * px) / 100, wide = ((ex.x1 - ex.x0) * px) / 100, ra = (l.rot * Math.PI) / 180, sink = (tall - (Math.abs(tall * Math.cos(ra)) + Math.abs(wide * Math.sin(ra)))) / 2;
    o.position.y = -tall / 200; if (sd) o.rotation.y = (sd.turn * Math.PI) / 180; if (/^(?:prints|stain)$/.test(th.picture?.kind ?? "") && !l.back) o.rotation.x = -Math.PI / 2 + 0.12; pivot.add(o); pivot.rotation.z = -ra; pivot.position.y = tall / 200 - sink / 100; h.add(pivot); stand(h, l.x + (sd?.air ? 0 : cup || modelOf(th) || sd ? beside(l.x, sd ? sd.px * 0.5 : 0) : 0), l.y - l.lift, l.wall ? WALL - 0.3 : l.back ? Math.min(depthAt(l.y), WALL - 0.3) : depthAt(Math.max(l.y, FLOOR + 40))); add(h);
    // it falls out of the hand that had it, wherever that hand really was
    { const s = l.from !== undefined && l.fell !== undefined ? solved.find((q) => q.a.who === l.from) : undefined, e = s?.f.bones["arm0.e"]; if (s && e) { const u = Math.min(1, l.fell! * 1.35), w = inScene(as3(s), e.p), y0 = at(l.x, l.y, depthAt(Math.max(l.y, FLOOR + 40)))[1]; h.position.set(w.x + (h.position.x - w.x) * u, w.y + (y0 - w.y) * u * u, w.z + 0.12 + (h.position.z - w.z - 0.12) * u); } }
    h.userData.loose = l.id;
    if (spilt && l.lift < 3 && spilt.kind === "drop") { const o1 = e.form("spill", () => { const b = new Bench(look), m = b.on("water"); for (const [x, z, r] of [[0, 0, 0.62], [0.55, 0.12, 0.36], [-0.5, 0.18, 0.32], [0.95, -0.12, 0.13], [-0.86, -0.2, 0.1], [0.3, 0.5, 0.2]] as const) m.ball(r, "#80461f", x, 0.02, z, { sy: 0.06, sz: 0.62 }); return b.build({ size: 0.7, seed: 4 }); }), h1 = new THREE.Group(); h1.add(o1); stand(h1, l.x + 34, l.y + 4, depthAt(Math.max(l.y, FLOOR + 40)) - 0.05, 0.9); add(h1); }
  }
  // ── the only light left: a candle where it stands, a torch in a hand ──
  if (out || pl.blackout > 0.05) {
    const burns = (id: unknown) => { if (typeof id !== "string" || pl.unlit.has(id)) return null; const th = things.get(id) ?? builtIn(id); return glowOf(`${id} ${th?.what ?? ""}`); };
    e.stage.updateMatrixWorld(true); let best: { p: [number, number, number]; r: number; color: string } | null = null; const box = new THREE.Box3();
    e.stage.traverse((o) => { const l = burns(o.userData.loose ?? o.userData.held); if (!l || (best && best.r >= l.r)) return; box.setFromObject(o); if (box.isEmpty()) return; best = { p: [(box.min.x + box.max.x) / 2, box.max.y + 0.5, box.max.z + 1.3], r: l.r, color: l.color }; });
    const b = best as { p: [number, number, number]; r: number; color: string } | null; if (b) e.flame(b.p, b.color === "#ffb347" ? "#ffa94d" : "#dcefff", (b.r / 430) * Math.min(1, pl.blackout * 2) * (1 + Math.sin(g / 3.1) * 0.05));
  }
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
function fitWorn(o: THREE.Object3D, kind: string, f: ReturnType<typeof solve>) {
  const b = f.body, H = f.bones.head, on = kind === "bag" || kind === "medal" || kind === "scarf" ? f.joints.contacts.chin : null, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...H.x).normalize(), new THREE.Vector3(...H.y).normalize(), new THREE.Vector3(...H.z).normalize()));
  if (kind === "ring") { const j = f.joints.graspers[0]; if (j) { o.position.set(...j.at); o.scale.setScalar(j.r); } return; }
  if (on) { o.position.set(on.at[0], on.at[1] - b.head.h * 0.3, on.at[2]); o.scale.setScalar(b.head.h); return; }
  o.quaternion.copy(q); o.position.set(...H.p); o.scale.set(b.head.rx, b.head.h, b.head.rz);
}

/**
 * One frame's forms without a picture of them, for the checks (scripts/see.ts looks at them in Node, where there is no
 * graphics card): everybody and everything exactly where the picture has them, and the camera that would take it.
 */
export function modelled(look: Look3, p: Omit<WorldProps, "sf">, sf: ShotFrame): { stage: THREE.Group; cam: THREE.PerspectiveCamera } {
  let e = engines.get(look.id); if (!e) engines.set(look.id, (e = new Engine(look, { shadowMap: {} } as unknown as THREE.WebGLRenderer)));
  assemble(e, { ...p, sf }, sf, p.frame, look); crop(e.cam, sf.v); e.stage.updateMatrixWorld(true); return { stage: e.stage, cam: e.cam };
}

/** The world of a look: give it to an ArtStyle as `World`. */
export function makeWorld(look: Look3): React.FC<WorldProps> {
  const World: React.FC<WorldProps> = (p) => {
    const { width, height } = useVideoConfig(), ref = useRef<HTMLCanvasElement>(null), last = useRef(""), fps = p.timeline.fps || 30, q = heldFrame(p.frame, fps, look.poses);
    // the pose is struck at the last beat; the camera glides on
    const held = useMemo(() => (q === p.frame ? p.sf : shotFrame(p.timeline, p.scene, p.index, q, p.durationInFrames, p.from, 1)), [q, p.frame, p.sf, p.timeline, p.scene, p.index, p.durationInFrames, p.from]);
    const uid = React.useId();
    useLayoutEffect(() => {
      const c = ref.current; if (!c) return; const e = engineOf(look), pose = `${uid}|${p.index}|${q}`, sh = p.sf.pl.shake, v = p.sf.v, cam = { s: v.s, tx: v.tx + (sh ? sh * 16 : 0), ty: v.ty - (sh ? sh * 10 : 0) }, key = `${pose}|${cam.s.toFixed(4)}|${cam.tx.toFixed(2)}|${cam.ty.toFixed(2)}|${width}`; if (last.current === key) return;
      const t0 = performance.now(), fresh = e.posed !== pose; if (fresh) { look.onPose?.(Math.round((q * look.poses) / fps)); assemble(e, p, held, q, look); e.posed = pose; }
      e.draw(c, cam, fresh); last.current = key;
      const T = (globalThis as { __ms3?: number[] }).__ms3; if (T) T.push(performance.now() - t0);
    });
    return <canvas ref={ref} width={width} height={height} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
  };
  return World;
}
export type { Play };
