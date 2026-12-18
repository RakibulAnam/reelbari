import { BASE, FLOOR, H, W } from "./catalog";
import { curveAt } from "./curves";
import { noise, rand } from "./seed";
import type { SetMotion } from "./types";

/**
 * The set transform is the ROOT of every shot's scene (MASTER §1.5, T15): the place itself can roll, pitch, heave,
 * shake and sink (a launch in a storm, a sitcom quake, a sinking ship), and everything standing on it (actors,
 * crowds, loose props) inherits the move because it is drawn inside the set group. With no setMotion the
 * transform is the identity, so a reel without one is drawn exactly as before.
 * Closed form (T1): the state at a frame depends only on that frame, never on the frames before it.
 */

/** the height of the set, for `sink` (0..1 of it): the ground line of the stage */
export const SET_HEIGHT = FLOOR + BASE;

export type SetNow = {
  /** false: identity (nothing moves); renderers may skip the wrapper group */
  active: boolean;
  frame: "world" | "set";
  /** degrees (+ leans clockwise), degrees (+ the near edge rises), stage px (+ up), 0..1 of set height */
  roll: number; pitch: number; heave: number; sink: number;
  /** the shake offset this frame, stage px */
  shakeX: number; shakeY: number;
  pivot: { x: number; y: number };
  /** SVG transform for the set group (the set and all on it); "" when nothing moves */
  set: string;
  /** SVG transform for what is NOT the set (backdrop, horizon, water) when the camera is bolted to the set */
  world: string;
  /** set events already happening: how long ago they began (seconds) */
  events: { kind: string; age: number; opening?: string }[];
  /** the lights have failed (a `lights_fail` event has passed) */
  lightsOff: boolean;
};

export const SET_IDENTITY: SetNow = { active: false, frame: "world", roll: 0, pitch: 0, heave: 0, sink: 0, shakeX: 0, shakeY: 0, pivot: { x: W / 2, y: SET_HEIGHT }, set: "", world: "", events: [], lightsOff: false };

const fin = (v: unknown, d = 0) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const f2 = (v: number) => Math.round(v * 100) / 100;

/**
 * Where the set is at shot time `t` (0..1) of a shot `durSec` seconds long. `extra` adds curve values on the "set"
 * target (roll, pitch, heave, sink, shake) on top of the keys. `seed` is the shot's seed: the swell's phase and
 * the shake are seeded draws, so a replay of the shot rocks the same way.
 */
export function setAt(sm: SetMotion | undefined | null, t: number, durSec: number, seed: number, extra: Record<string, number> = {}): SetNow {
  const sec = t * Math.max(0, fin(durSec));
  const hasExtra = Object.keys(extra).some((k) => ["roll", "pitch", "heave", "sink", "shake"].includes(k) && extra[k] !== 0);
  if ((!sm || typeof sm !== "object") && !hasExtra) return SET_IDENTITY;
  const keys = Array.isArray(sm?.keys) ? sm!.keys : [];
  const track = (p: "roll" | "pitch" | "heave" | "shake" | "sink") => {
    const ks = keys.filter((k) => k && typeof k[p] === "number").map((k) => ({ t: fin(k.t), v: fin(k[p]), ease: k.ease }));
    return curveAt(ks, t, 0) + fin(extra[p]);
  };
  let roll = track("roll"), pitch = track("pitch");
  const heave = track("heave"), shake = Math.max(0, Math.min(1, track("shake"))), sink = Math.max(0, Math.min(1, track("sink")));
  // a periodic swell on top of the keys, its phase a seeded draw
  const rock = sm?.rock;
  if (rock && fin(rock.period) > 0) {
    const ph = rand(seed, "set.rock") * Math.PI * 2, w = (Math.PI * 2 * sec) / fin(rock.period, 2);
    roll += fin(rock.roll) * Math.sin(w + ph);
    pitch += fin(rock.pitch) * Math.cos(w * 0.9 + ph);
  }
  const shakeX = shake ? noise(seed, "set.shake.x", sec * 9) * 26 * shake : 0, shakeY = shake ? noise(seed, "set.shake.y", sec * 9) * 14 * shake : 0;
  const frame = sm?.frame === "set" ? "set" : "world";
  const pv = sm?.pivot;
  const pivot = pv && typeof pv === "object" ? { x: fin(pv.x, 0.5) * W, y: fin(pv.y, 0.5) * H } : pv === "centre" ? { x: W / 2, y: H / 2 } : { x: W / 2, y: SET_HEIGHT };
  const dy = -heave + sink * SET_HEIGHT + shakeY;
  // pitch in a flat picture: the set foreshortens about its pivot (cos of the angle) and shifts a little
  const sy = Math.cos((Math.max(-80, Math.min(80, pitch)) * Math.PI) / 180);
  const moveSet = `translate(${f2(shakeX)} ${f2(dy)}) rotate(${f2(roll)} ${f2(pivot.x)} ${f2(pivot.y)})${Math.abs(sy - 1) > 1e-4 ? ` translate(0 ${f2(pivot.y * (1 - sy))}) scale(1 ${f2(sy * 1000) / 1000})` : ""}`;
  // bolted to the set, the camera sees the set still and the world tilting the other way
  const moveWorld = `translate(${f2(-shakeX)} ${f2(-dy)}) rotate(${f2(-roll)} ${f2(pivot.x)} ${f2(pivot.y)})`;
  const events = (Array.isArray(sm?.events) ? sm!.events : []).filter((e) => e && fin(e.t, 2) <= t).map((e) => ({ kind: String(e.kind), age: Math.max(0, sec - fin(e.t) * Math.max(0, fin(durSec))), ...(e.opening ? { opening: e.opening } : {}) }));
  const still = !roll && !pitch && !heave && !sink && !shakeX && !shakeY;
  return {
    active: !still, frame, roll, pitch, heave, sink, shakeX, shakeY, pivot,
    set: still ? "" : frame === "world" ? moveSet : `translate(0 ${f2(sink * SET_HEIGHT)})`,
    world: still || frame === "world" ? "" : moveWorld,
    events, lightsOff: events.some((e) => e.kind === "lights_fail"),
  };
}
