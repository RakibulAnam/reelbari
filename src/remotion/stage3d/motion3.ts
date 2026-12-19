import * as THREE from "three";
import { FLOOR, W } from "../stage/catalog";
import { rand } from "../stage/seed";
import { SET_IDENTITY, footingAt, looseAt, setAt, type LooseMode, type LooseProp, type SetNow } from "../stage/setmotion";
import type { SetMotion } from "../stage/types";
import { setMatrix3 } from "./phase1";
import { clamp, disposeTree, fin, noInk, wx, type Frame3, type Live3, type PlaceWorld3 } from "./place3";

/**
 * SET MOTION in Toon World (MASTER item 38, A17 in 3D; §1.7.2): a launch rolling in a storm, a sitcom quake, a
 * sinking boat, drawn on the SAME closed form as the 2D stage (stage/setmotion.ts setAt, looseAt, footingAt).
 *
 * The set transform itself is already the root of the 3D scene (phase1.ts setMatrix3 on Stage3D's set group): the
 * deck, the room and everyone on it roll, pitch, heave, shake and sink together. What this file adds is what lies
 * OUTSIDE the set and what the motion does to things:
 *  - `worldRoot`: a group for the world that does not ride the set (sky, open water, far banks). With the camera
 *    bolted to the set (frame "set") it tilts the other way, so the horizon rolls in the window while the room stays
 *    level in the frame; in frame "world" it stays still (the sea is level, the boat rolls on it);
 *  - a QUAKE jolts every standing part of the composed place (place3 `shake`) and shakes dust down: off the ceiling
 *    indoors, up off the ground outdoors (≤ 160 points, T8's particle budget);
 *  - LOOSE props slide, topple and float with the roll (`loose(id)`, world offsets for a piece's group), and each
 *    actor's FOOTING (`footing(who, x)`) leans against the tilt, both straight from the 2D solver.
 * Nothing moves for a shot without setMotion; nothing here throws.
 */
export type Motion3 = Live3 & {
  /** mount the place's world (place3 root, water3 root) in here, outside the set group */
  worldRoot: THREE.Group;
  /** the set's state at the last update (SET_IDENTITY before any) */
  now: SetNow;
  /** a loose prop's offset from where it stands: along the deck, up, and its tip (radians about z), world units */
  loose: (prop: LooseProp, mode?: LooseMode) => { dx: number; dy: number; rotZ: number; fallen: boolean };
  /** an actor's footing on the moving set: lean (radians about z), a shuffle and a knee bend (world units) */
  footing: (who: string, stageX?: number) => { lean: number; dx: number; dy: number; stumble: number; arms: "none" | "out" | "grab" };
};
export type Motion3Opts = {
  /** the shot's seed and length (seconds) */
  seed?: number; sec?: number;
  /** curve values on the "set" target (roll, pitch, heave, sink, shake) on top of the keys */
  extra?: Record<string, number>;
  /** the composed place, for the quake's jolt */
  place?: PlaceWorld3 | null;
  /** indoors dust falls from the ceiling; outdoors it puffs off the ground */
  outdoor?: boolean;
};

/** The matrix for the world outside the set: identity unless the camera is bolted to the set, then the set's inverse. */
export function worldMatrix3(set: SetNow, out = new THREE.Matrix4()): THREE.Matrix4 {
  out.identity();
  if (!set || !set.active || set.frame !== "set") return out;
  // the inverse of the set's own move about its pivot (without the sink: a sinking room goes down into the world)
  return out.copy(setMatrix3({ ...set, frame: "world", sink: 0 })).invert();
}

/** The set motion of a shot in 3D. Null when the shot has none (an old reel: nothing to do). */
export function setMotion3(sm: SetMotion | null | undefined, opts: Motion3Opts = {}): Motion3 | null {
  const has = sm && typeof sm === "object";
  const hasExtra = Object.values(opts.extra ?? {}).some((v) => Number.isFinite(v) && v !== 0);
  if (!has && !hasExtra) return null;
  try { return build(has ? (sm as SetMotion) : null, opts); } catch { return null; }
}

function build(sm: SetMotion | null, opts: Motion3Opts): Motion3 {
  const seed = fin(opts.seed, 1), sec = Math.max(0.1, fin(opts.sec, 4)), extra = opts.extra ?? {};
  const outdoor = opts.outdoor !== false;
  const root = new THREE.Group(); root.name = "motion3";
  const worldRoot = new THREE.Group(); worldRoot.name = "motion3.world"; worldRoot.matrixAutoUpdate = false;
  // dust: a fixed pool of points, each on its own seeded fall (or puff) cycle, shown in proportion to the shake
  const N = 160, pos = new Float32Array(N * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ color: outdoor ? "#c8b08a" : "#d8d0c0", size: 0.8, transparent: true, opacity: 0, depthWrite: false });
  const dust = new THREE.Points(geo, dustMat); dust.frustumCulled = false; dust.name = "motion3.dust";
  root.add(dust); noInk(dust);
  let now: SetNow = SET_IDENTITY, tNow = 0;
  const M4 = new THREE.Matrix4();
  const update = (frame: number, f: Frame3 = {}) => {
    const fr = fin(frame, 0), fps = fin(f.fps, 30) || 30;
    const t = Number.isFinite(f.shotT) ? clamp(f.shotT as number) : clamp(fr / fps / sec);
    tNow = t;
    now = setAt(sm, t, sec, seed, extra);
    worldRoot.matrix.copy(worldMatrix3(now, M4)); worldRoot.matrixWorldNeedsUpdate = true;
    // the quake's jolt on the place's standing parts, and its dust
    const k = clamp(now.shake);
    opts.place?.shake(k * 0.35, fr);
    dustMat.opacity = k > 0.04 ? 0.25 + 0.55 * k : 0;
    dust.visible = k > 0.04;
    if (dust.visible) {
      const s = fr / fps;
      for (let i = 0; i < N; i++) {
        const per = 0.9 + rand(seed, `d.p${i}`) * 1.1, ph = rand(seed, `d.o${i}`) * per, age = ((s + ph) % per) / per;
        const x = (rand(seed, `d.x${i}`) - 0.5) * 18, z = 0.5 + rand(seed, `d.z${i}`) * 7, cyc = Math.floor((s + ph) / per);
        const jx = (rand(seed, `d.j${i}.${cyc}`) - 0.5) * 2;
        if (outdoor) { pos[i * 3] = x + jx * age; pos[i * 3 + 1] = 0.2 + age * (1.5 + rand(seed, `d.h${i}`) * 2) * (1 - age * 0.4); pos[i * 3 + 2] = z; }
        else { pos[i * 3] = x + jx * 0.3; pos[i * 3 + 1] = 16.8 - age * age * 17; pos[i * 3 + 2] = z; }
        // only some of the pool falls in a light tremor
        if (rand(seed, `d.on${i}`) > k * 1.2) pos[i * 3 + 1] = -50;
      }
      (geo.getAttribute("position") as THREE.BufferAttribute).needsUpdate = true;
    }
  };
  update(0);
  const SP = 1.45 / 100, UPY = 0.0115;
  return {
    root, worldRoot,
    get now() { return now; },
    loose: (prop, mode) => {
      try { const l = looseAt(sm, tNow, sec, seed, prop, { mode, extra }); return { dx: l.dx * SP, dy: -l.dy * UPY, rotZ: (-l.rot * Math.PI) / 180, fallen: l.fallen }; } catch { return { dx: 0, dy: 0, rotZ: 0, fallen: false }; }
    },
    footing: (who, stageX = W / 2) => {
      try { const ft = footingAt(sm, tNow, sec, seed, who, stageX, extra); return { lean: (-ft.lean * Math.PI) / 180, dx: ft.dx * SP, dy: -ft.dy * UPY, stumble: ft.stumble, arms: ft.arms }; } catch { return { lean: 0, dx: 0, dy: 0, stumble: 0, arms: "none" as const }; }
    },
    update: (frame, f) => { try { update(frame, f); } catch { /* a bad frame never stops the render */ } },
    dispose: () => { disposeTree(root); },
  } as Motion3;
}

/** where the pivot of a set's motion sits in the world (for a gizmo or a check): stage px → world */
export function pivot3(set: SetNow): THREE.Vector3 { return new THREE.Vector3(wx(fin(set.pivot?.x, 540)), (FLOOR - fin(set.pivot?.y, FLOOR + 222)) / 100, 3); }
