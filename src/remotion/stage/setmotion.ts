import { BASE, FLOOR, H, W } from "./catalog";
import { curveAt, eased } from "./curves";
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
  /** the shake offset this frame, stage px, and how hard it is shaking (0..1; a quake jolts it up) */
  shakeX: number; shakeY: number; shake: number;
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

export const SET_IDENTITY: SetNow = { active: false, frame: "world", roll: 0, pitch: 0, heave: 0, sink: 0, shakeX: 0, shakeY: 0, shake: 0, pivot: { x: W / 2, y: SET_HEIGHT }, set: "", world: "", events: [], lightsOff: false };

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
  let roll = track("roll"), pitch = track("pitch"), heave = track("heave");
  let shake = Math.max(0, Math.min(1, track("shake")));
  const sink = Math.max(0, Math.min(1, track("sink")));
  const frame0 = sm?.frame === "set" ? "set" : "world";
  // P1 (A17): the events that move the place itself. A quake jolts in and dies away; a capsize rolls the hull
  // over and an upend stands it on end (world frame only, as the validator insists). Only reels that carry these
  // events change, and each is closed form in the event's age.
  for (const e of Array.isArray(sm?.events) ? sm!.events : []) {
    if (!e || typeof e !== "object") continue;
    const age = sec - fin(e.t, 2) * Math.max(0, fin(durSec));
    if (age < 0) continue;
    if (e.kind === "quake") {
      const env = age < 0.25 ? age / 0.25 : Math.exp(-(age - 0.25) / 1.6);
      shake = Math.max(shake, Math.min(1, 0.95 * env));
      roll += noise(seed, "set.quake.r", sec * 4.5) * 3.5 * env;
      heave += noise(seed, "set.quake.h", sec * 7) * 12 * env;
    } else if (e.kind === "capsize" && frame0 === "world") {
      roll += (rand(seed, "set.capsize") < 0.5 ? -1 : 1) * 85 * eased(age / 1.6, "in");
    } else if (e.kind === "upend" && frame0 === "world") {
      pitch -= 70 * eased(age / 2.2, "in");
      roll += 6 * eased(age / 2.2, "inOut");
    }
  }
  // a periodic swell on top of the keys, its phase a seeded draw
  const rock = sm?.rock;
  if (rock && fin(rock.period) > 0) {
    const ph = rand(seed, "set.rock") * Math.PI * 2, w = (Math.PI * 2 * sec) / fin(rock.period, 2);
    roll += fin(rock.roll) * Math.sin(w + ph);
    pitch += fin(rock.pitch) * Math.cos(w * 0.9 + ph);
  }
  const shakeX = shake ? noise(seed, "set.shake.x", sec * 9) * 26 * shake : 0, shakeY = shake ? noise(seed, "set.shake.y", sec * 9) * 14 * shake : 0;
  const frame = frame0;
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
    active: !still, frame, roll, pitch, heave, sink, shakeX, shakeY, shake, pivot,
    set: still ? "" : frame === "world" ? moveSet : `translate(0 ${f2(sink * SET_HEIGHT)})`,
    world: still || frame === "world" ? "" : moveWorld,
    events, lightsOff: events.some((e) => e.kind === "lights_fail"),
  };
}

// ───────────── P1 (A17 in 2D): footing, loose props and the cues they give the contact bus ─────────────

/** stage px per second²: an actor (~650 px tall at the front spots) is ~1.7 m, so 1 m ≈ 380 px */
const G = 3700;
/** static and sliding friction of a loose thing on a deck (a tea cup starts sliding past ~8°) */
const MU_S = 0.14, MU_K = 0.09;
/** the solver's step: 30 per second, the same steps whatever frame is asked, so a frame always plays the same */
const STEP = 1 / 30;
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export type LooseProp = { id: string; x: number; y?: number; w?: number; h?: number };
export type LooseMode = "slide" | "topple" | "float" | "fixed";
export type LooseNow = {
  /** along the deck (set px, + right), up from the deck (+ down, set px), degrees (+ clockwise) */
  dx: number; dy: number; rot: number;
  sliding: boolean; fallen: boolean;
  /** wall hits so far: when (seconds into the shot), how fast (px/s) and which wall */
  hits: { sec: number; speed: number; wall: -1 | 1 }[];
  /** when it toppled (seconds), if it has */
  toppledAt?: number;
};
const LOOSE_STILL: LooseNow = { dx: 0, dy: 0, rot: 0, sliding: false, fallen: false, hits: [] };

type Traj = { xs: Float32Array; vs: Float32Array; hits: LooseNow["hits"]; toppledAt?: number; sign: number };
const trajCache = new WeakMap<object, Map<string, Traj>>();

/**
 * A loose prop's whole slide through the shot, solved once per (set motion, prop) and kept: a slide is
 * ½·g·sin(roll)·t² between walls (MASTER §1.7.2), with friction, integrated in fixed steps from the shot's start
 * so the answer at a frame never depends on which frames were drawn before it.
 */
function trajectory(sm: SetMotion, durSec: number, seed: number, p: LooseProp, mode: LooseMode, extra: Record<string, number>, lo: number, hi: number): Traj {
  const key = `${seed}|${durSec}|${p.id}|${p.x}|${p.w ?? 0}|${p.h ?? 0}|${mode}|${lo}|${hi}|${JSON.stringify(extra)}`;
  let m = trajCache.get(sm);
  if (!m) { m = new Map(); trajCache.set(sm, m); }
  const hit = m.get(key);
  if (hit) return hit;
  const dur = Math.max(0.05, durSec), n = Math.min(1800, Math.ceil(dur / STEP) + 1);
  const xs = new Float32Array(n + 1), vs = new Float32Array(n + 1), hits: LooseNow["hits"] = [];
  const w = Math.max(10, fin(p.w, 80)), hgt = Math.max(10, fin(p.h, 80));
  // a tall thin thing tips sooner than a squat one: the angle where its centre passes over its edge, softened
  const tipDeg = clampN((Math.atan2(w / 2, hgt / 2) * 180) / Math.PI * 0.55, 6, 30);
  let x = 0, v = 0, toppledAt: number | undefined, sign = 1;
  for (let k = 1; k <= n; k++) {
    const sec = k * STEP, now = setAt(sm, Math.min(1, sec / dur), dur, seed, extra);
    const r = (now.roll * Math.PI) / 180, cos = Math.abs(Math.cos(r));
    if (mode === "topple" && toppledAt === undefined && (Math.abs(now.roll) > tipDeg || now.shake > 0.6)) { toppledAt = sec; sign = now.roll >= 0 ? 1 : -1; }
    // a fallen thing lies flat and grips less; a quake shuffles things about with its own jolts
    const fallen = toppledAt !== undefined;
    const jolt = now.shake ? noise(seed, `loose.${p.id}`, sec * 6) * now.shake * G * 0.5 : 0;
    const a = G * Math.sin(r) + jolt;
    const ms = fallen ? MU_S * 0.7 : MU_S, mk = fallen ? MU_K * 0.8 : MU_K;
    if (v === 0 && Math.abs(a) <= ms * G * cos) { /* friction holds it */ }
    else {
      const dir = v !== 0 ? Math.sign(v) : Math.sign(a);
      const vNew = v + (a - dir * mk * G * cos) * STEP;
      // friction stops a slide, it never pushes it back
      v = v !== 0 && Math.sign(vNew) !== Math.sign(v) ? 0 : vNew;
      x += v * STEP;
    }
    // a wall stops it dead; only a real arrival counts as a hit (resting against the wall while it leans is not)
    if (p.x + x < lo) { if (Math.abs(v) > 60) hits.push({ sec, speed: Math.round(Math.abs(v)), wall: -1 }); x = lo - p.x; v = 0; }
    if (p.x + x > hi) { if (Math.abs(v) > 60) hits.push({ sec, speed: Math.round(Math.abs(v)), wall: 1 }); x = hi - p.x; v = 0; }
    xs[k] = x; vs[k] = v;
  }
  const out: Traj = { xs, vs, hits, ...(toppledAt !== undefined ? { toppledAt } : {}), sign };
  if (m.size > 64) m.clear();
  m.set(key, out);
  return out;
}

/**
 * Where a loose prop (no socket) is at shot time t on a moving set: it slides with the roll and stops at the walls
 * (`slide`), tips over and then slides (`topple`), rides up level on the water as the set sinks (`float`), or stays
 * put (`fixed`, the default when the set motion names no `loose`). Offsets are in SET space: draw the prop inside
 * the set group, shifted by dx/dy and turned by rot about its base. Never throws; no set motion is no move.
 */
export function looseAt(sm: SetMotion | undefined | null, t: number, durSec: number, seed: number, prop: LooseProp, opts: { mode?: LooseMode; left?: number; right?: number; extra?: Record<string, number> } = {}): LooseNow {
  try {
    if (!sm || typeof sm !== "object" || !prop || !Number.isFinite(prop.x)) return LOOSE_STILL;
    const mode: LooseMode = opts.mode ?? (sm.loose as LooseMode | undefined) ?? "fixed";
    if (mode === "fixed") return LOOSE_STILL;
    const dur = Math.max(0.05, fin(durSec, 4)), sec = clampN(fin(t, 0), 0, 1) * dur, extra = opts.extra ?? {};
    const half = Math.max(10, fin(prop.w, 80)) / 2;
    const lo = fin(opts.left, 60) + half, hi = fin(opts.right, W - 60) - half;
    const tr = trajectory(sm, dur, seed, prop, mode, extra, lo, hi);
    const f = sec / STEP, k = Math.min(tr.xs.length - 1, Math.floor(f)), u = f - k;
    const dx = tr.xs[k] + (tr.xs[Math.min(tr.xs.length - 1, k + 1)] - tr.xs[k]) * u;
    const sliding = Math.abs(tr.vs[k]) > 2;
    const hits = tr.hits.filter((h) => h.sec <= sec);
    let rot = 0, dy = 0, fallen = false;
    if (mode === "topple" && tr.toppledAt !== undefined && sec >= tr.toppledAt) {
      const age = sec - tr.toppledAt;
      rot = tr.sign * 90 * eased(clampN(age / 0.4, 0, 1), "in");
      fallen = age >= 0.4;
    }
    if (mode === "float") {
      // the water stays level with the world: a floating thing rises out of the sinking set and keeps level
      const now = setAt(sm, sec / dur, dur, seed, extra);
      if (now.sink > 0) { dy = -now.sink * SET_HEIGHT + Math.sin(sec * 2.6 + rand(seed, prop.id) * 6) * 6; rot = -now.roll + Math.sin(sec * 1.9) * 4; }
    }
    return { dx, dy, rot, sliding, fallen, hits, ...(tr.toppledAt !== undefined && sec >= tr.toppledAt ? { toppledAt: tr.toppledAt } : {}) };
  } catch {
    return LOOSE_STILL;
  }
}

export type Footing = {
  /** degrees the body leans about its feet, relative to the deck (+ clockwise): against the tilt to stay upright */
  lean: number;
  /** a shuffle or a slide along the deck (set px) and a knee bend that lowers the body (px, + down) */
  dx: number; dy: number;
  /** 0..1: how near the actor is to losing their feet (drives the stumble pose and the contact cue) */
  stumble: number;
  /** what the arms do: nothing, out for balance, or reaching to grab the nearest grip */
  arms: "none" | "out" | "grab";
  /** 0..1 knee bend against the heave */
  crouch: number;
};
const FOOT_STILL: Footing = { lean: 0, dx: 0, dy: 0, stumble: 0, arms: "none", crouch: 0 };

/**
 * How an actor keeps (or loses) their footing on a moving set at shot time t (MASTER §1.7.2 `actors`):
 * `brace` leans against the roll and bends the knees, arms out when it lurches and reaching for a grip on a
 * steep deck; `stagger` leans less and shuffles about; `slide` (comic only) slides along the deck like a loose prop.
 * `x` is where the actor stands on the set (set px). All closed form; no set motion is no change.
 */
export function footingAt(sm: SetMotion | undefined | null, t: number, durSec: number, seed: number, who: string, x = W / 2, extra: Record<string, number> = {}): Footing {
  try {
    if (!sm || typeof sm !== "object") return FOOT_STILL;
    const mode = sm.actors ?? "brace";
    const dur = Math.max(0.05, fin(durSec, 4)), tt = clampN(fin(t, 0), 0, 1), sec = tt * dur, h = 0.08 / dur;
    const now = setAt(sm, tt, dur, seed, extra);
    if (!now.active) return FOOT_STILL;
    const a = setAt(sm, Math.max(0, tt - h), dur, seed, extra), b = setAt(sm, Math.min(1, tt + h), dur, seed, extra);
    const span = Math.max(1e-3, (Math.min(1, tt + h) - Math.max(0, tt - h)) * dur);
    const rate = (b.roll - a.roll) / span;
    const heaveAcc = Math.abs((b.heave - 2 * now.heave + a.heave) / Math.max(1e-4, (span / 2) * (span / 2)));
    const stumble = clampN(Math.max((Math.abs(rate) - 10) / 35, now.shake * 0.9, (Math.abs(now.roll) - 16) / 20), 0, 1);
    const crouch = clampN(heaveAcc / 900 + Math.abs(now.roll) / 40 + now.shake * 0.5, 0, 1);
    const wob = noise(seed, `foot.${who}`, sec * 3);
    let lean = 0, dx = 0;
    if (mode === "brace") { lean = clampN(-now.roll * 0.75, -28, 28) + wob * 4 * stumble; dx = wob * 14 * stumble; }
    else if (mode === "stagger") { lean = clampN(-now.roll * 0.45, -20, 20) + wob * 9 * Math.max(stumble, 0.2); dx = noise(seed, `foot.${who}.x`, sec * 1.5) * 40 * Math.max(stumble, Math.abs(now.roll) / 15); }
    else { lean = clampN(-now.roll * 0.2, -10, 10); dx = looseAt(sm, tt, dur, seed, { id: `actor.${who}`, x, w: 120, h: 300 }, { mode: "slide", extra }).dx; }
    const arms: Footing["arms"] = stumble > 0.3 ? "out" : mode === "brace" && Math.abs(now.roll) > 8 ? "grab" : "none";
    return { lean: Math.round(lean * 100) / 100, dx: Math.round(dx * 10) / 10, dy: Math.round(crouch * 18 * 10) / 10, stumble: Math.round(stumble * 100) / 100, arms, crouch: Math.round(crouch * 100) / 100 };
  } catch {
    return FOOT_STILL;
  }
}

export type SetCue = {
  /** shot time (0..1) and seconds into the shot */
  t: number; sec: number;
  /** contact-bus kinds (contact.ts): a quake's jolt is a bang, a lurching step a stomp, a slid cup hitting the rail a drop, a toppled thing a fall */
  kind: "bang" | "stomp" | "drop" | "fall";
  /** set px (draw and pan inside the set group) */
  x: number; y: number;
  strength: number;
  by?: string; on?: string;
  source: "set";
};

/**
 * The contact cues of a moving set for one shot (A16j): the jolt of a quake, capsize or breach; a stumbling step
 * when an actor's footing lurches; a loose prop hitting a wall; a prop toppling over. The wiring agent turns each
 * into a contact (frame = shot start + t × shot frames), so the thud, the dust and the stagger land together.
 * At most 6 cues per actor and 12 loose props, in time order. Never throws.
 */
export function setMotionCues(sm: SetMotion | undefined | null, durSec: number, seed: number, opts: { actors?: { who: string; x: number; y: number }[]; loose?: LooseProp[]; extra?: Record<string, number> } = {}): SetCue[] {
  try {
    if (!sm || typeof sm !== "object") return [];
    const dur = Math.max(0.05, fin(durSec, 4)), extra = opts.extra ?? {}, out: SetCue[] = [];
    const push = (sec: number, c: Omit<SetCue, "t" | "sec" | "source">) => out.push({ ...c, t: Math.round((sec / dur) * 1e4) / 1e4, sec: Math.round(sec * 1000) / 1000, strength: Math.round(clampN(c.strength, 0, 1) * 100) / 100, source: "set" });
    const STRONG: Record<string, number> = { quake: 0.9, capsize: 0.85, upend: 0.85, breach: 0.75 };
    for (const e of Array.isArray(sm.events) ? sm.events : []) {
      if (e && STRONG[e.kind] && fin(e.t, 2) <= 1) push(fin(e.t, 0) * dur, { kind: "bang", x: W / 2, y: SET_HEIGHT, strength: STRONG[e.kind] });
    }
    // a stumble is a beat, not a drum roll: at most two per actor, well apart, and three in the whole shot (each one
    // becomes a thud, a dust puff and often a sound word, and a rocking deck crosses the threshold every roll)
    let stomps = 0;
    for (const a of (Array.isArray(opts.actors) ? opts.actors : []).slice(0, 8)) {
      if (!a || typeof a.who !== "string") continue;
      let was = 0, last = -9, n = 0;
      for (let sec = 0; sec <= dur && n < 2 && stomps < 3; sec += STEP) {
        const f = footingAt(sm, sec / dur, dur, seed, a.who, a.x, extra);
        if (f.stumble >= 0.4 && was < 0.4 && sec - last > 1.4) {
          stomps++; push(sec, { kind: "stomp", x: fin(a.x, W / 2) + f.dx, y: fin(a.y, SET_HEIGHT), strength: 0.3 + 0.4 * f.stumble, by: a.who }); last = sec; n++; }
        was = f.stumble;
      }
    }
    for (const p of (Array.isArray(opts.loose) ? opts.loose : []).slice(0, 12)) {
      if (!p || typeof p.id !== "string" || !Number.isFinite(p.x)) continue;
      const end = looseAt(sm, 1, dur, seed, p, { extra });
      for (const h of end.hits.slice(0, 4)) if (h.speed > 120 && out.filter((c) => c.kind === "drop").length < 3) push(h.sec, { kind: "drop", x: h.wall < 0 ? 60 : W - 60, y: fin(p.y, SET_HEIGHT), strength: h.speed / 900, on: p.id });
      if (end.toppledAt !== undefined) push(end.toppledAt + 0.4, { kind: "fall", x: p.x + end.dx, y: fin(p.y, SET_HEIGHT), strength: 0.45, on: p.id });
    }
    return out.sort((a, b) => a.sec - b.sec || b.strength - a.strength);
  } catch {
    return [];
  }
}
