import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, useCurrentFrame, useVideoConfig } from "remotion";
import { OneWordCaption } from "../components/Overlays";
import { captionOverlay } from "../stage/phase5";
import { FONT_STACK } from "../fonts";
import { FLOOR, type Layout } from "../stage/catalog";
import { EmoteMark } from "../stage/emote";
import { clamp, easeBack, playScene, type ActorNow, type Play } from "../stage/play";
import type { CamKey, Staging } from "../stage/types";
import { thingMotion } from "../stage2d/thing";
import type { TemplateSceneProps } from "../templates/types";
import { KITS, type Kit } from "./kit";
import { GRADES, GRADE_STRENGTH, GradeEffect, gradeFor } from "./post/grade";
import { blinkAt, breathAt, contactShake, contactsOf, gradeAtHour, gradeKey, hasTimeOfDay, hasTone, hasWeatherIntensity, aliveOn, saccadeAt, setMatrix3, skyAt, skyTilt, stagePoint3, swayAt, toneGrade, tuneOf, weatherDim, weatherGrade, type ContactNow } from "./phase1";
import { ContactLayer } from "./contacts";
import { MadeLayer, type SurfaceBox } from "../text/MadeLayer";
import { InkPass, NOINK, noInkFallback } from "./post/ink";
import { LensBlur } from "./post/lensblur";
import { World3D, actor3, head3, joint3, lift3, piece3, x3 } from "./world";
import { CENTRE, SKY, TitleCard, VfxLayer, WeatherLayer, bubbleFade, type Anchor, type Pt } from "../stage/vfx";
import { builtMidY } from "./built3";
import { Phase2World, place3, placeSky } from "./phase2";
import { applyBinds } from "../stage/bind";
import { linksForPlay } from "../stage/grapple";
import { usePhase7 } from "./phase7";
import { SwarmDraw } from "../creature";
import { holdProp3, prop3Cached } from "./props3";
import { planOfThing } from "../stage/propwire";
import { performerTiers } from "./toon/tiers";
import type { CardTier } from "./toon/card";

/** half a head, in world units: how far the top of a head is above its centre */
const HEAD_R = 0.85;

/**
 * The 3D stage: plays the same staging as the 2D stage, in a real space. The door swings on its hinge and
 * people walk through it, a phone is a light in a dark room, and the camera moves in depth. The art style
 * (toon, voxel, toy avatar) is a kit that builds every shape in its own way.
 */
const W = 1080, H = 1920, FOV = 30;
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
type Cam = { pos: THREE.Vector3; look: THREE.Vector3 };

/** Where the camera stands for a framing: what it looks at, how much height it shows, and from what side. */
/** A scene's canvas is new when the scene starts: the frame is not taken until the world has really been drawn. */
function FirstDraw() {
  const advance = useThree((st) => st.advance);
  const [handle] = React.useState(() => delayRender("Drawing the 3D stage"));
  React.useEffect(() => {
    let n = 0, id = 0;
    const tick = () => { advance(performance.now()); if (++n >= 3) continueRender(handle); else id = requestAnimationFrame(tick); };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); continueRender(handle); };
  }, [handle, advance]);
  return null;
}
function frame3(k: CamKey, pl: Play, pl2d: boolean): Cam {
  const { actors, layout, things } = pl;
  const seen = actors.filter((a) => !a.spot.endsWith(".outside") && !a.spot.startsWith("off"));
  // the angle the director asked for: low looks up at people (drama), high looks down, side is a profile
  const tilt = k.angle === "low" ? -0.14 : k.angle === "high" ? 0.28 : 0, swing = k.angle === "side" ? (seen.length >= 2 ? 0.28 : 0.45) : 0;
  const at = (look: THREE.Vector3, height: number, az0: number, el0: number): Cam => {
    const az = az0 + (az0 < 0 ? -swing : swing), el = el0 + tilt;
    const dist = height / 2 / TAN;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    return { pos: look.clone().addScaledVector(dir, dist), look };
  };
  const mark = k.on ? layout.marks[k.on] : undefined;
  // an insert looks at a piece from in front of the people, so nobody's head fills the frame
  if (k.size === "insert" && mark) return at(new THREE.Vector3(x3(mark.x, layout, k.on), Math.max(1.2, builtMidY(layout.placed.find((p) => p.id === k.on)?.build) ?? (FLOOR - mark.y) / 100), 0.4), Math.min(7.5, Math.max(5, mark.h / 100) * 0.8), 0.12, 0.04);
  const heads = seen.map((x) => ({ a: x, h: head3(x, layout, things, pl2d) }));
  const one = heads.find((x) => x.a.who === k.on) ?? (k.size === "wide" ? undefined : heads[0]);
  /** frames a group whole: everybody fits across with room at the sides, heads a third of the way down, floor below */
  const group = (hs: typeof heads, minH: number, top = 0.3) => {
    const xs = hs.map((x) => x.h.x), span = Math.max(...xs) - Math.min(...xs);
    const height = Math.max(minH, (span + 4.2) * 1.06 * (H / W));
    const headTop = Math.max(...hs.map((x) => x.h.y)) + HEAD_R;
    const z = hs.reduce((q, x) => q + x.h.z, 0) / hs.length;
    return at(new THREE.Vector3((Math.max(...xs) + Math.min(...xs)) / 2, headTop - (0.5 - top) * height, z), height, 0, 0.13);
  };
  // the establishing shot: the whole place, the people small in it
  if (!one || k.size === "wide") {
    const cx = heads.length ? heads.reduce((q, x) => q + x.h.x, 0) / heads.length : 0;
    return at(new THREE.Vector3(cx * 0.5, 6.2, 2.6), pl.plan.place === "room" ? 23 : 26, 0, 0.1);
  }
  if (k.size === "two" && heads.length >= 2) {
    // the two (at most three) nearest the one the shot is on
    const near = [...heads].sort((p, q) => Math.abs(p.h.x - one.h.x) - Math.abs(q.h.x - one.h.x)).slice(0, 3);
    return group(near, 12.5);
  }
  const a = one.a, hd = one.h;
  // a designed creature is framed whole: it can be any size
  const th = things.get(a.who);
  if (th) { const tall = (th.height ?? 1) * 6.9; return at(new THREE.Vector3(hd.x, tall * 0.55, hd.z), Math.max(8, tall * (k.size === "close" ? 1.7 : 2.4)), a.face * 0.12, 0.05); }
  // a little to the side the actor faces, so there is depth in the shot
  const side = a.face * (a.pose.lean < -45 ? 0.05 : 0.16);
  if (k.size === "close") return at(hd.clone().add(new THREE.Vector3(0, -0.9, 0)), 8.6, side, 0.03);
  // a medium shot is one person. A neighbour is either wholly in it or wholly out of it, never cut by the edge
  const height = 12.6, halfW = (height * (W / H)) / 2;
  const others = heads.filter((x) => x !== one && Math.abs(x.h.x - hd.x) < halfW + 1.6);
  const close2 = others.filter((x) => Math.abs(x.h.x - hd.x) <= 3.8);
  if (close2.length) return group([one, ...close2.slice(0, 1)], height);
  let lx = hd.x + a.face * 0.3;
  for (const o of others) lx += (hd.x > o.h.x ? 1 : -1) * Math.min(1.1, halfW + 1.6 - Math.abs(o.h.x - hd.x));
  return at(new THREE.Vector3(lx, hd.y + HEAD_R - 0.2 * height, hd.z), height, side, 0.12);
}
function cameraFor(pl: Play, pl2d: boolean): Cam {
  // something is happening: the camera holds whoever does it and what it is done to, whatever the shot was
  if (pl.act.focus) {
    const f = pl.act.focus, xa = x3(f.x0 + 60), xb = x3(f.x1 - 60), height = Math.max(13.5, (Math.abs(xb - xa) + 5.4) * 1.06 * (H / W)), dist = height / 2 / TAN, el = 0.13;
    const look = new THREE.Vector3((xa + xb) / 2, 3.3 + height * 0.08, 3.4);
    return { pos: look.clone().add(new THREE.Vector3(0, Math.sin(el) * dist, Math.cos(el) * dist)), look };
  }
  let c = frame3(pl.cam, pl, pl2d);
  if (pl.camFrom && pl.glide < 1) { const f = frame3(pl.camFrom, pl, pl2d); c = { pos: f.pos.lerp(c.pos, pl.glide), look: f.look.lerp(c.look, pl.glide) }; }
  // the slow push in
  const d = c.pos.clone().sub(c.look);
  const out = { pos: c.look.clone().addScaledVector(d, 1 / pl.push), look: c.look };
  // with flat people the camera stands lower, nearer eye level, and drifts a little like a hand-held shot
  if (pl2d) { out.pos.y = Math.max(2.2, out.pos.y - d.length() * 0.015); const loose = pl.cam.size === "wide" || pl.cam.size === "two" ? 0.3 : 1; out.pos.x += Math.sin(pl.g / 70) * 0.4 * loose; out.pos.y += Math.sin(pl.g / 53) * 0.15 * loose; }
  return out;
}

/** a sky of our own for a v2 shot: redrawn only when its colours change, and turned when the camera rides a rolling set */
function useSky() {
  return useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 4; canvas.height = 256;
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.center.set(0.5, 0.5);
    let key = "";
    return (top: string, bottom: string, tilt: number) => {
      if (key !== top + bottom) {
        const g = canvas.getContext("2d")!, gr = g.createLinearGradient(0, 0, 0, 256);
        gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
        tex.needsUpdate = true; key = top + bottom;
      }
      tex.rotation = tilt;
      return tex;
    };
  }, []);
}

const Inner: React.FC<{ pl: Play; kit: Kit; cam: Cam; ids: string[]; frame: number; fps: number; setM: THREE.Matrix4; contacts: ContactNow[]; moved?: Map<string, { x0: number; on?: string }>; tiers?: Map<string, CardTier>; dur: number }> = ({ pl, kit, cam, ids, frame, fps, setM, contacts, moved, tiers, dur }) => {
  const { camera, scene, gl } = useThree();
  const world = useMemo(() => new World3D(kit, pl.plan, pl.layout, pl.chars, ids, pl.things, tiers ? { tiers } : {}), [kit, pl.plan, pl.layout, pl.chars, ids.join(","), pl.things, tiers]); // eslint-disable-line react-hooks/exhaustive-deps
  // the set transform is the root of the scene (contract v2): everything built, and everyone on the set, rides it
  const setRoot = useMemo(() => { const g = new THREE.Group(); g.matrixAutoUpdate = false; g.add(world.root); return g; }, [world]);
  const sky = useSky();
  // solid library props shown in a hand last frame (hidden again when nobody holds them)
  const shownProps = useMemo(() => new Set<THREE.Object3D>(), []);
  const gradeTag = React.useRef("");
  // The look (after github.com/mromidev/claude-animated-shorts): black ink lines on the 3D world only, a
  // thin-lens blur behind whoever is in focus on closer shots, a little bloom on real light sources, neutral
  // tone mapping and a colour grade. The flat people carry their own ink and are never outlined by the world's.
  const fx = useMemo(() => ({
    ink: new InkPass(scene, camera as THREE.PerspectiveCamera, { distNear: 24, distFar: 360, fadeNear: 600, fadeFar: 1800, widthNear: 4.6, widthFar: 3.0 }),
    lens: new LensBlur({ maxCoC: 22, nearScale: 1.2 }),
    bloom: new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.45, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 }),
    tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
    grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
  }), [camera, scene]);
  React.useEffect(() => () => fx.ink.dispose(), [fx]);
  const post = useMemo(() => (
    <EffectComposer multisampling={4}>
      <primitive object={fx.ink} dispose={null} />
      <primitive object={fx.lens.pre} dispose={null} />
      <primitive object={fx.lens.main} dispose={null} />
      <primitive object={fx.bloom} dispose={null} />
      <primitive object={fx.tone} dispose={null} />
      <primitive object={fx.grade} dispose={null} />
    </EffectComposer>
  ), [fx]);
  // ── contract v2: the hour, the weather, the tone and the set's own motion (each only when the shot asks) ──
  const v2 = aliveOn(pl.staging, pl.shot), tod = hasTimeOfDay(pl), outdoor = pl.plan.place === "outdoor";
  const skyNow = tod ? skyAt(pl.timeOfDay) : null, tilt = skyTilt(pl.set);
  const dim = hasWeatherIntensity(pl) ? weatherDim(pl.shot.weather, pl.weatherIntensity) : 0;
  // Phase 2: a set composed from a place recipe brings its own sky (the hour's colours of that place); the ride,
  // paths, surfaces and lighting are 2D-only for now and Toon World plays those shots as before
  const place = place3(pl), pSky = skyNow ? null : placeSky(place, pl.timeOfDay, pl.shot.weather ? pl.weatherIntensity : undefined);
  // Phase 7 (item 38): the composed place, water, crowds, the set's motion and the shot's events, solid in 3D
  const p7 = usePhase7(pl, kit, world, setRoot, place, gl, dur, fps);
  const skyCols = skyNow ?? pSky ?? kit.sky(pl.plan.light);
  scene.background = skyNow || tilt || pSky ? sky(skyCols.top, skyCols.bottom, tilt) : world.background();
  // haze gives the far side of a street its distance; rain and fog bring it closer
  scene.fog = kit.id === "toon" && outdoor ? new THREE.Fog(skyCols.bottom, 40 - 26 * dim, 130 - 80 * dim) : outdoor && dim > 0 ? new THREE.Fog(skyCols.bottom, 30, 110 - 60 * dim) : null;
  world.relight(skyNow || dim > 0 || pl.set.lightsOff ? { ...(skyNow ? { day: skyNow.day, sun: skyNow.sun } : {}), dim, off: pl.set.lightsOff } : null);
  setRoot.matrix.copy(setM);
  setRoot.matrixWorldNeedsUpdate = true;
  if (pl.set.active) setRoot.updateMatrixWorld(true);
  gl.shadowMap.type = kit.id === "voxel" ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
  const c = camera as THREE.PerspectiveCamera;
  c.position.copy(cam.pos); c.up.set(0, 1, 0); c.lookAt(cam.look);
  c.fov = FOV; c.near = 0.3; c.far = 1500; c.layers.enable(NOINK); c.updateProjectionMatrix(); c.updateMatrixWorld();
  world.update(pl.pieces, pl.g);
  world.hideCarried();
  // what happens: knocked pieces lie where they fell; a kicked or thrown thing is in the air or on the ground
  world.topple(pl.act.topple, pl.targets);
  world.lift(pl.act.lifted);
  world.hideLoose();
  for (const l of pl.act.loose) {
    const card = world.loose(l.id);
    if (!card) continue;
    card.visible = true;
    card.position.set(x3(l.x), Math.max(0, (l.lift / 100) * 1.1), Math.max(1.5, Math.min(6, 3.3 + (l.y - FLOOR - 360) / 60)) + 0.15);
    card.rotation.set(0, 0, (-l.rot * Math.PI) / 180);
    card.traverse((o) => o.layers.enable(NOINK));
  }
  if (pl.shake) { c.position.x += pl.shake * 0.22; c.position.y -= pl.shake * 0.14; c.updateMatrixWorld(); }
  // a contact kicks the picture for a few frames (render only; the play state is untouched)
  const kick = contacts.length ? contactShake(contacts, frame, pl.tone.register) : 0;
  if (kick) { c.position.x += kick * 0.18; c.position.y -= kick * 0.1; c.updateMatrixWorld(); }
  const heldNow = new Set<THREE.Object3D>();
  for (const id of ids) {
    const a = pl.actors.find((x) => x.who === id);
    const body = world.actors.get(id), thing = world.thingActors.get(id);
    const node = body?.root ?? thing;
    if (!node) continue;
    // an insert of something on the wall is taken past the people: they step out of that shot
    // an insert is a look at a thing in the set: the people step out of that shot, so no leg or elbow blocks it
    const wallInsert = pl.cam.size === "insert" && pl.glide >= 1 && pl.layout.placed.some((p) => p.id === pl.cam.on);
    node.visible = !!a && !wallInsert;
    if (!a) continue;
    const { pos, yaw } = actor3(a, pl.layout);
    const mv = moved?.get(id);
    if (mv) {
      const carrier = mv.on ? pl.actors.find((x) => x.who === mv.on) : undefined;
      if (carrier) { const cp = actor3(carrier, pl.layout).pos; pos.set(cp.x + x3(a.x) - x3(carrier.x), cp.y, cp.z - 0.04); }
      else pos.x += x3(a.x) - x3(mv.x0);
    }
    const speaking = pl.speaker?.who === id && pl.talking;
    if (body) {
      // a speaker who is only standing or sitting talks with their hands
      const idle = a.pose.armN[1] < 70 && a.pose.lean > -40;
      const pose = speaking && idle ? { ...a.pose, armN: [a.pose.armN[0] + 22 + Math.sin(pl.g / 5) * 8, a.pose.armN[1] + 62 + Math.sin(pl.g / 4) * 16] as [number, number], head: a.pose.head + Math.sin(pl.g / 6) * 3 } : a.pose;
      // the alive layers (v2 reels): seeded blinks, eye jumps, breath by mood and a weight shift when idle;
      // an old reel keeps its regular blink every 96 frames
      const blink = v2 ? blinkAt(pl.seed, id, frame, fps, a.mood) : (pl.g + id.length * 31) % 96 < 4;
      const look: [number, number] = v2 ? [a.look[0] + saccadeAt(pl.seed, id, frame, fps), a.look[1]] : a.look;
      // a carried child: the card draws a child's body smaller about its feet, so the bind's hip height (the carrier's
      // shoulders) is asked for that much higher
      const ch = mv?.on ? pl.chars.find((x) => x.id === id) : undefined;
      const kidK = ch && (ch.age === "child" || (ch as { figure?: { age?: string } }).figure?.age === "child") ? 0.86 : 1;
      const poseB = kidK !== 1 ? { ...pose, hip: pose.hip / kidK } : pose;
      body.update({ ...a, pose: poseB, look }, pos, yaw, { talk: speaking ? pl.talk : 0, blink, frame: pl.g, screen: pl.screen, dark: pl.dark, cam: cam.pos });
      const still = !a.walking && a.moveT >= 1 && a.pose.lean > -20 && !a.lift && !speaking;
      const tune = tuneOf(pl, a, pl.chars.find((ch) => ch.id === id)?.age as string | undefined);
      body.style({ ...tune, breath: v2 ? breathAt(id, frame, fps, a.mood) : 0, sway: v2 && still ? swayAt(pl.seed, id, frame, fps) : 0 });
      // a library prop in the hand (thing.prop) is built solid, in its state, its grip at the hand (toon only)
      const heldTh = a.held && kit.id === "toon" ? pl.things.get(a.held) : undefined;
      const solid = heldTh?.prop ? prop3Cached(planOfThing(heldTh, "flatCartoon"), `${id}:${a.held}`) : null;
      if (solid) { if (!solid.root.parent) world.root.add(solid.root); solid.root.visible = true; body.root.updateMatrixWorld(true); holdProp3(solid, body, world.root, { face: a.face }); solid.animate(pl.g); heldNow.add(solid.root); }
      // a designed thing in the hand: its own small card, held at the near hand
      const carried = !solid && a.held && world.carry(a.held);
      if (carried) { carried.visible = true; body.root.updateMatrixWorld(true); carried.position.copy(world.root.worldToLocal(body.root.localToWorld(body.hand.clone().add(new THREE.Vector3(0.1, -0.5, 0.06))))); carried.rotation.y = body.root.rotation.y; }
    } else if (thing) {
      const th = pl.things.get(id)!, m = thingMotion(th, pl.g);
      thing.position.copy(pos).add(new THREE.Vector3(m.dx * 0.04, -m.dy * 0.04, 0));
      thing.rotation.y = Math.atan2(cam.pos.x - pos.x, cam.pos.z - pos.z) * 0.85;
      thing.scale.x = a.face;
      thing.rotation.z = (-m.rot * Math.PI) / 180;
      // a kit creature is a solid animal: it turns the way it faces (three-quarters to the camera), walks, flies, talks
      const cr = world.creatures.get(id);
      if (cr) {
        thing.rotation.set(0, 0, 0); thing.scale.set(1, 1, 1);
        cr.root.rotation.y = a.face < 0 ? Math.PI + 0.4 : -0.4;
        cr.update(pl.g, { walk: a.walking ? 1 : 0, talk: speaking ? pl.talk : 0, fly: !!a.lift });
      }
    }
    // in water: a body sinks to its depth and is cut at the waterline (unless the camera is under the surface)
    // (whoever sits or stands on a piece, a boat's rider, is carried by it and never wades)
    if (p7.water && !(a?.spot ?? "").includes(".")) p7.wade(node, node.position.x, node.position.z, frame, c);
  }
  for (const o of shownProps) if (!heldNow.has(o)) o.visible = false;
  shownProps.clear(); for (const o of heldNow) shownProps.add(o);
  // Phase 7: the place, water, crowds, the set's motion and the events, live this frame
  p7.update(frame, { camera: c, hour: pl.timeOfDay, ...(pl.shot.weather ? { weatherK: pl.weatherIntensity } : {}) });
  // people and creature cards are never inked by the world pass
  for (const a of world.actors.values()) a.root.traverse((o) => { if (o.layers.mask !== 1 << NOINK) o.layers.set(NOINK); });
  // (a solid kit creature is part of the world: it keeps its ink outline)
  for (const [id, t] of world.thingActors) if (!world.creatures.has(id)) t.traverse((o) => o.layers.set(NOINK));
  noInkFallback(world.root);
  // focus on whoever the shot is about; wides stay sharp, closer shots blur what is behind
  const size = pl.cam.size;
  const fwd = new THREE.Vector3(); c.getWorldDirection(fwd);
  fx.lens.focus = Math.max(1, cam.look.clone().sub(c.position).dot(fwd) - 1.5);
  fx.lens.cInf = size === "close" ? 13 : size === "medium" || size === "insert" ? 9 : size === "two" ? 5 : 0;
  // the grade: the hour's (or the set light's), greyed by weather, then the tone's look; an old reel keeps its preset
  if (skyNow || dim > 0 || hasTone(pl)) {
    const base = skyNow ? gradeAtHour(skyNow) : GRADES[pl.plan.light === "evening" ? "golden" : "day"];
    const p = hasTone(pl) ? toneGrade(weatherGrade(base, dim), pl.tone) : weatherGrade(base, dim), key = gradeKey(p);
    if (gradeTag.current !== key) { fx.grade.set(p); gradeTag.current = key; (fx.grade as unknown as { _light?: string })._light = undefined; }
    fx.grade.amount = 1;
  } else {
    gradeTag.current = "";
    gradeFor(fx.grade, pl.plan.light === "evening" ? "golden" : "day");
  }
  return (
    <>
      <primitive object={setRoot} dispose={null} />
      {kit.id === "toon" ? p7.outside : place || pl.shot.water || pl.shot.crowds?.length ? <Phase2World pl={pl} place={place} /> : null}
      {post}
    </>
  );
};

// ── speech, in each art style's own box ──
const BUBBLE: Record<string, (text: string) => React.CSSProperties> = {
  toon: () => ({ background: "#ffffff", border: "7px solid #2a1f3d", borderRadius: 44, color: "#2a1f3d", boxShadow: "0 10px 0 rgba(42,31,61,.3)" }),
  voxel: () => ({ background: "rgba(16,16,22,.82)", border: "6px solid #000", borderRadius: 0, color: "#ffffff", boxShadow: "inset 0 6px 0 rgba(255,255,255,.18), 8px 8px 0 rgba(0,0,0,.4)", textShadow: "4px 4px 0 #3a3a3a" }),
  avatar: () => ({ background: "linear-gradient(#ffffff,#e9f2ff)", border: "5px solid #1f6feb", borderRadius: 26, color: "#12203a", boxShadow: "0 8px 24px rgba(20,60,140,.35)" }),
};

export const Stage3DScene: React.FC<TemplateSceneProps> = ({ scene, index, timeline, durationInFrames, from }) => {
  const frame = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const kit = KITS[timeline.template] ?? KITS.toonWorld;
  const pl0 = playScene(timeline, scene, index, frame, durationInFrames, from);
  // Phase 3: binds and grapples move the bodies the same way as on the 2D stage (the same actors when a shot has none)
  // the toon cards draw every body on the rig's own lengths, so the binds are solved on them too (no composed lengths)
  const links = linksForPlay(pl0.actors.some((a) => a.fig) ? { ...pl0, actors: pl0.actors.map((a) => (a.fig ? { ...a, fig: undefined } : a)) } : pl0, frame, durationInFrames, timeline.fps);
  const bound = applyBinds(pl0.actors, links);
  const pl: Play = bound === pl0.actors ? pl0 : { ...pl0, actors: bound };
  // the world places a body by its spot, not by its stage x: a bound body's move (stepping in to hold hands, a child
  // lifted onto her father's shoulders) is carried over as a shift, and a carried body stands where its carrier does
  const moved = new Map<string, { x0: number; on?: string }>();
  if (bound !== pl0.actors) bound.forEach((a, i) => { const a0 = pl0.actors[i]; const b = links.bodies[a.who]; if (a0 && a !== a0 && b) moved.set(a.who, { x0: a0.x, ...(b.on && b.w >= 0.5 ? { on: b.on } : {}) }); });
  const staging = timeline.staging as Staging;
  const setIdx = pl.shot.set ?? 0;
  // everybody who is ever in this place, so the world is built once for the whole run of scenes
  const ids = useMemo(() => [...new Set(staging.shots.filter((s) => (s.set ?? 0) === setIdx).flatMap((s) => Object.keys(s.actors ?? {})))], [staging, setIdx]);
  // performer tiers (T8/T14): with more than four people in a place, the four who speak most or are shot most stay
  // hero cards and the rest are talk cards (half-size textures redrawn only when they change). Four or fewer: all heroes,
  // exactly as before
  const tiers = useMemo(() => {
    const people = ids.filter((id) => !timeline.things?.some((t) => t.id === id));
    if (kit.id !== "toon" || people.length <= 4) return undefined;
    const n = new Map<string, number>(), all = staging.shots.length || 1;
    staging.shots.forEach((s, i) => {
      if ((s.set ?? 0) !== setIdx) return;
      const sp = timeline.scenes[i]?.speaker; if (sp) n.set(sp, (n.get(sp) ?? 0) + 2);
      for (const k of s.cam ?? []) if (k.on) n.set(k.on, (n.get(k.on) ?? 0) + 1);
    });
    const top = new Set([...people].sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0) || a.localeCompare(b)).slice(0, 4));
    return performerTiers(people.map((id) => ({ id, frac: Math.min(1, (n.get(id) ?? 0) / all), focus: top.has(id) })), { hero: 4 });
  }, [ids, staging, setIdx, kit.id, timeline.scenes, timeline.things]);
  // a lift carries people up and out of the picture: the camera stays where it was
  const still: Play = pl.actors.some((a) => a.lift) ? { ...pl, actors: pl.actors.map((a) => (a.lift ? { ...a, lift: undefined, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a)) } : pl;
  let cam = cameraFor(still, kit.id === "toon");
  // an explainer scene shows a board in the top half: the camera pulls back and looks above the people,
  // so they play in the lower part of the frame, and the line is captioned instead of put in a bubble
  const board = !!scene.visual;
  if (board) {
    const who = still.actors.find((a) => a.who === pl.speaker?.who) ?? still.actors[0];
    const at = who ? head3(who, pl.layout, pl.things, kit.id === "toon") : new THREE.Vector3(0, 5, 2);
    const look = at.clone().add(new THREE.Vector3(0, 4.6, 0));
    cam = { pos: look.clone().add(new THREE.Vector3(0, 0.6, 15 / TAN / 2 * 1.35)), look };
  }

  // project heads to the screen for the speech box
  const proj = useMemo(() => new THREE.PerspectiveCamera(FOV, W / H, 0.1, 300), []);
  proj.position.copy(cam.pos); proj.up.set(0, 1, 0); proj.lookAt(cam.look); proj.updateMatrixWorld(); proj.updateProjectionMatrix();
  // the set transform moves everyone on the set: speech boxes, effects and marks follow them on screen
  const setM = useMemo(() => new THREE.Matrix4(), []);
  setMatrix3(pl.set, setM);
  const toScreen = (v: THREE.Vector3) => { const p = (pl.set.active ? v.clone().applyMatrix4(setM) : v.clone()).project(proj); return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, front: p.z < 1 }; };
  const faceOf = (a: ActorNow, layout: Layout) => {
    const hd = head3(a, layout, pl.things, kit.id === "toon"), c = toScreen(hd), top = toScreen(hd.clone().add(new THREE.Vector3(0, 1.05, 0)));
    return { who: a.who, x: c.x, y: c.y, r: Math.abs(c.y - top.y) * 1.05, front: c.front };
  };
  let bubble: React.ReactNode = null;
  const said = scene.voiceover.trim();
  // the bubble goes once the line has been said
  const fade = bubbleFade(scene.audioDurationSec, frame, timeline.fps);
  if (pl.speaker && said && !board && fade > 0) {
    const faces = pl.actors.filter((a) => !a.spot.endsWith(".outside")).map((a) => faceOf(a, pl.layout)).filter((f) => f.front && f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H + f.r);
    const me = faces.find((f) => f.who === pl.speaker!.who);
    // a long line gets smaller type and a wider box, never a wall of text
    const fs = said.length > 70 ? 38 : said.length > 44 ? 44 : 52, cw = fs * 0.6;
    const bw = Math.max(320, Math.min(820, 180 + said.length * cw));
    const bh = Math.ceil((said.length * cw) / (bw - 80)) * fs * 1.34 + 80;
    const hx = me ? me.x : W / 2;
    const xs = [hx - bw / 2, hx - bw / 2 - 220, hx - bw / 2 + 220, 36, W - bw - 36].map((x) => clamp(x, 30, W - bw - 30));
    const ys = me ? [me.y - me.r - bh - 50, me.y - me.r - bh - 160, 90, 230, 400] : [90, 230];
    let best = { x: xs[0], y: 90, cost: Infinity };
    for (const y of ys) for (const x of xs) {
      if (y < 60 || y + bh > 1560) continue;
      let cover = 0;
      for (const f of faces) { const m = f.r * 1.1, ox = Math.min(x + bw, f.x + m) - Math.max(x, f.x - m), oy = Math.min(y + bh, f.y + m) - Math.max(y, f.y - m); if (ox > 0 && oy > 0) cover += ox * oy; }
      const far = me ? Math.abs(x + bw / 2 - me.x) * 0.5 + Math.abs(y + bh - (me.y - me.r)) * 0.4 : 0;
      if (cover * 0.5 + far < best.cost) best = { x, y, cost: cover * 0.5 + far };
    }
    const pop = easeBack(clamp((frame - 2) / 9));
    const tail = clamp(hx - best.x, 60, bw - 60);
    const st = BUBBLE[kit.id](said);
    bubble = (
      <div style={{ position: "absolute", left: best.x, top: best.y, width: bw, transform: `scale(${pop})`, transformOrigin: `${tail}px 100%`, opacity: clamp(frame / 3) * fade }}>
        {kit.id === "avatar" && pl.chars.some((c) => c.id === pl.speaker!.who) ? <div style={{ position: "absolute", left: 22, top: -34, padding: "2px 16px", borderRadius: 12, background: "#1f6feb", color: "#fff", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 30 }}>{pl.chars.find((c) => c.id === pl.speaker!.who)?.name || pl.speaker.who}</div> : null}
        <div style={{ padding: "22px 30px 26px", fontFamily: FONT_STACK, fontWeight: 700, fontSize: fs, lineHeight: 1.28, textAlign: "center", ...st }}>{said}</div>
        {me && kit.id !== "voxel" ? <svg width={60} height={46} style={{ position: "absolute", left: tail - 30, bottom: -36 }}><path d="M4 0 L30 40 L56 0" fill="#fff" stroke={kit.id === "toon" ? "#2a1f3d" : "#1f6feb"} strokeWidth={kit.id === "toon" ? 7 : 5} strokeLinejoin="round" /><rect x={7} y={-6} width={46} height={10} fill="#fff" /></svg> : null}
        {me && kit.id === "voxel" ? <div style={{ position: "absolute", left: tail - 14, bottom: -28, width: 28, height: 28, background: "rgba(16,16,22,.82)", border: "6px solid #000", borderTop: "none" }} /> : null}
      </div>
    );
  }
  // light, energy and weather: anchored where people and things are on screen now
  const flat = kit.id === "toon";
  const scr = (v: THREE.Vector3): Pt => { const p = toScreen(v); return { x: p.x, y: p.y }; };
  const anchorIn = (p: Play, id: string | undefined): Anchor => {
    if (!id) return CENTRE;
    if (id === "sky") return SKY();
    const a = p.actors.find((x) => x.who === id);
    if (a) {
      const f = faceOf(a, p.layout), hd = head3(a, p.layout, p.things, flat);
      return { ...scr(joint3(a, p.layout, p.things, "chest", flat)), r: f.r, kind: "actor", hand: scr(joint3(a, p.layout, p.things, "haN", flat)), head: { x: f.x, y: f.y }, top: scr(hd.clone().add(new THREE.Vector3(0, HEAD_R, 0))), base: scr(actor3(a, p.layout).pos), face: a.face };
    }
    const pc = p.layout.placed.find((q) => q.id === id) ?? p.layout.placed.find((q) => q.thing === id);
    const at = pc && piece3(pc.id, p.layout, p.targets);
    if (pc && at) {
      const l = p.act.lifted[pc.id];
      if (l) at.add(lift3(l));
      const c = scr(at), up = scr(at.clone().add(new THREE.Vector3(0, 1.4, 0)));
      const r = Math.abs(c.y - up.y);
      return { ...c, r: clamp(r * 0.9, 40, 200), kind: "piece", top: { x: up.x, y: c.y - r * 1.3 } };
    }
    const loose = p.act.loose.find((x) => x.id === id);
    if (loose) return { ...scr(new THREE.Vector3(x3(loose.x), Math.max(0, (loose.lift / 100) * 1.1) + 0.4, Math.max(1.5, Math.min(6, 3.3 + (loose.y - FLOOR - 360) / 60)) + 0.15)), r: 50, kind: "thing" };
    const holder = p.actors.find((x) => x.held === id);
    if (holder) { const h = scr(joint3(holder, p.layout, p.things, "haN", flat)); return { ...h, r: 50, kind: "thing", hand: h }; }
    return CENTRE;
  };
  // a trail follows where its thing has just been (seen through this frame's camera)
  const trailOf = (id: string | undefined): Pt[] => {
    if (!id) return [];
    const pts: Pt[] = [];
    for (let k = 7; k >= 1; k--) { const f = frame - k * 2; if (f < 0) continue; const at = anchorIn(playScene(timeline, scene, index, f, durationInFrames, from), id); if (at.kind !== "none") pts.push({ x: at.x, y: at.y }); }
    const now = anchorIn(pl, id);
    return now.kind === "none" ? pts : [...pts, { x: now.x, y: now.y }];
  };
  // contacts (the contact bus): sound words and comic symbols; and the weather's strength when the shot gives one
  const contacts = contactsOf(pl, durationInFrames, aliveOn(staging, pl.shot));
  const weatherOn = hasWeatherIntensity(pl) && !!pl.shot.weather;
  const faceBoxes = pl.actors.filter((a) => !a.spot.endsWith(".outside")).map((a) => faceOf(a, pl.layout)).filter((f) => f.front);
  // words on screen push the spoken caption down to the bottom of the picture
  const titled = !!pl.shot.title && frame >= pl.shot.title.t * durationInFrames;
  // a kinetic type track (A-5, drawn over the picture by MainVideo) is the line's words: the caption would say them twice
  const captioned = (!pl.speaker || board) && !((pl.shot as { type?: unknown }).type && !(pl.shot as { show?: unknown }).show) && !captionOverlay(pl.shot);
  // writing and painting in the world (item 14), drawn over the picture where its surface is on screen (a piece,
  // a hand); a surface the 3D set does not have gets MadeLayer's own board, paper, floor or wall
  const surfaceOf = (on: string): SurfaceBox | null => {
    const id = on.toLowerCase();
    const at = anchorIn(pl, id);
    if (at.kind === "piece") { const w = clamp(at.r * 4.2, 260, 860), h = w * 0.45; return { x: clamp(at.x - w / 2, 10, W - w - 10), y: clamp(at.y - h / 2, 80, 1500), w, h, backing: "none", ground: false }; }
    if (at.kind === "actor" && at.hand) { const w = clamp(at.r * 3.4, 220, 700); return { x: clamp(at.hand.x - w / 2, 20, W - w - 20), y: clamp(at.hand.y - w * 0.72, 120, 1400), w, h: w * 0.6, backing: "paper", ground: true }; }
    return null;
  };
  const fxTitle = !!pl.shot.title?.fx?.length;
  return (
    <AbsoluteFill style={{ background: "#0b0e1e" }}>
      <ThreeCanvas width={width} height={height} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0, preserveDrawingBuffer: true }} camera={{ fov: FOV, near: 0.3, far: 1500 }}>
        <Inner pl={pl} kit={kit} cam={cam} ids={ids} frame={frame} fps={timeline.fps || 30} setM={setM} contacts={contacts} dur={durationInFrames} {...(moved.size ? { moved } : {})} {...(tiers ? { tiers } : {})} />
        <FirstDraw />
      </ThreeCanvas>
      {/* Phase 6: a flock, a swarm or fireflies fly over the picture in the creature kit's flat drawing (a herd on the ground is 2D-only for now) */}
      {pl.shot.swarms?.length ? <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>{pl.shot.swarms.slice(0, 2).map((sw, n) => <SwarmDraw key={n} spec={{ seed: pl.seed + n, ...sw }} frame={frame} fps={timeline.fps || 30} style="flatCartoon" uid={`s3${index}${n}`} />)}</svg> : null}
      <WeatherLayer kind={pl.shot.weather} frame={pl.g} seed={setIdx + 1} uid={`w3${index}`} intensity={weatherOn ? pl.weatherIntensity : undefined} />
      <VfxLayer vfx={pl.shot.vfx} frame={frame} dur={durationInFrames} resolve={(id) => anchorIn(pl, id)} uid={`v3${index}`} trailOf={trailOf} />
      <ContactLayer contacts={contacts} frame={frame} seed={pl.seed} lang={timeline.language} tone={pl.tone} resolve={(c) => (typeof c.at === "object" ? { ...scr(stagePoint3(c.at)), r: 70, kind: "none" } : !c.at ? CENTRE : (() => { const at = anchorIn(pl, c.at); return at.kind === "none" ? null : at; })())} />
      {(pl.shot.fx ?? []).map((x, i) => {
        const f0 = x.t * durationInFrames, m = pl.layout.marks[x.at];
        if (frame < f0 || frame > f0 + 26 || !m) return null;
        const p = toScreen(new THREE.Vector3(x3(m.x, pl.layout, x.at), Math.max(1.5, (FLOOR - m.y) / 100), 0.5));
        return <div key={i} style={{ position: "absolute", left: clamp(p.x - 300, 20, W - 620), top: clamp(p.y - 60, 200, 1300), width: 600, textAlign: "center", fontFamily: FONT_STACK, fontWeight: 700, fontSize: 104, color: "#ffe14d", WebkitTextStroke: "12px #1d1b2e", paintOrder: "stroke fill", transform: `scale(${easeBack(clamp((frame - f0) / 7))}) rotate(${i % 2 ? 7 : -8}deg)` }}>{x.text}</div>;
      })}
      {pl.actors.filter((a) => a.emote && !a.spot.endsWith(".outside")).map((a) => { const f = faceOf(a, pl.layout); return f.front ? <EmoteMark key={a.who} kind={a.emote!} x={f.x + a.face * f.r * 0.9} y={f.y - f.r * 1.05} size={Math.max(0.7, Math.min(1.25, f.r / 110))} age={a.emoteAge} /> : null; })}
      <MadeLayer writes={pl.shot.writes} paints={pl.shot.paints} title={fxTitle ? pl.shot.title : null} frame={frame} dur={durationInFrames} fps={timeline.fps || 30} seed={pl.seed} surface={surfaceOf} />
      {bubble}
      {pl.dip > 0 ? <AbsoluteFill style={{ background: "#0b0e1e", opacity: pl.dip }} /> : null}
      {pl.flash > 0 ? <AbsoluteFill style={{ background: "#ffffff", opacity: pl.flash }} /> : null}
      {captioned ? <OneWordCaption scene={scene} durationInFrames={durationInFrames} top={board || titled ? "86%" : "76%"} /> : null}
      {pl.shot.title && !fxTitle ? <TitleCard text={pl.shot.title.text} frame={frame} f0={Math.round(pl.shot.title.t * durationInFrames)} look={timeline.template} faces={faceBoxes} avoid={captioned ? [[1600, 1800]] : []} /> : null}
    </AbsoluteFill>
  );
};
