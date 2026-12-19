import { coverFor, POST_IDENTITY, type CamPost } from "../stage/camera2";
import { noise } from "../stage/seed";

/**
 * CAMERA MOUNT presets (MASTER §1.9.3 A-3): the camera as a body. A camera held in a hand, bolted to a tripod,
 * stuck to a windscreen, strapped to a helmet, flown on a drone or held out on a selfie stick moves the way that
 * body moves, and that motion is what tells the viewer how the picture was taken.
 *
 * Each preset is a closed-form camera BEHAVIOUR (T1: the state at a frame depends only on that frame and the seed):
 *  - a post transform of the finished picture (the same CamPost camera2.ts already applies: offset, roll, overscan
 *    scale, blur), so both stages show it without knowing about mounts;
 *  - a zoom factor on the stage's push (a wide helmet lens sees more, a drone sits far back);
 *  - lens hints for the POV overlay (barrel bulge, vignette) and the eye height the camera sits at.
 *
 * camera2.ts is not edited here: the wiring agent reads `mountPostAt` / `mountZoom` for a shot whose camera key has
 * `mount.preset` (or a POV that implies one, `mountForPov`) and sums the post with the move's (`addPost`).
 * Nothing throws; an unknown preset is null (no mount behaviour) and old reels are unchanged.
 */

export const MOUNT_KINDS = ["handheld_phone", "tripod", "car_mount", "helmet", "drone", "selfie_stick"] as const;
export type MountKind = (typeof MOUNT_KINDS)[number];

export type MountProfile = {
  kind: MountKind;
  /** plain words for the director prompt */
  says: string;
  /** a multiplier on the stage's push: < 1 sees more (wide), > 1 tighter */
  zoom: number;
  /** barrel bulge 0..1 the overlay may fake (vignette and edge stretch), 0 = a normal lens */
  bulge: number;
  /** the camera's height in metres above the ground it stands on (the stage reads it as an eye height) */
  height: number;
  /** a constant tilt of the horizon in degrees (a car mount is level; a helmet leans into turns) */
  lean: number;
  /** what a 1.0 amount moves: slow drift (px, deg), fast buzz (px), footstep bob (px), at a rate (Hz) */
  drift: { px: number; deg: number; hz: number };
  buzz: { px: number; hz: number };
  bob: { px: number; hz: number; deg: number };
  /** a long slow glide (drone) in px over the shot */
  glide: { px: number; rise: number };
};

export const MOUNTS: Record<MountKind, MountProfile> = {
  // a phone in a hand: a breathing drift and a small roll, no buzz
  handheld_phone: { kind: "handheld_phone", says: "a phone held in a hand: a soft breathing drift and a little roll", zoom: 1.0, bulge: 0.05, height: 1.45, lean: 0, drift: { px: 14, deg: 0.9, hz: 0.35 }, buzz: { px: 0, hz: 0 }, bob: { px: 0, hz: 0, deg: 0 }, glide: { px: 0, rise: 0 } },
  // a tripod: locked; only a hair of wind on a long hold
  tripod: { kind: "tripod", says: "a tripod: locked, still", zoom: 1.0, bulge: 0, height: 1.5, lean: 0, drift: { px: 0.8, deg: 0.03, hz: 0.12 }, buzz: { px: 0, hz: 0 }, bob: { px: 0, hz: 0, deg: 0 }, glide: { px: 0, rise: 0 } },
  // a phone or dashcam on a windscreen: engine buzz and road bumps, the horizon level
  car_mount: { kind: "car_mount", says: "a camera on a car's windscreen: road buzz and bumps, the horizon level", zoom: 0.86, bulge: 0.35, height: 1.25, lean: 0, drift: { px: 4, deg: 0.25, hz: 0.5 }, buzz: { px: 3.5, hz: 13 }, bob: { px: 9, hz: 1.3, deg: 0.2 }, glide: { px: 0, rise: 0 } },
  // an action camera on a helmet: very wide, head turns, a strong walk or ride bob
  helmet: { kind: "helmet", says: "an action camera on a helmet: very wide, head turns and a strong bob", zoom: 0.72, bulge: 0.7, height: 1.8, lean: 2.5, drift: { px: 44, deg: 3, hz: 0.45 }, buzz: { px: 3, hz: 11 }, bob: { px: 26, hz: 1.9, deg: 1.2 }, glide: { px: 0, rise: 0 } },
  // a drone: smooth, high, a slow forward glide and rise with a hint of wind
  drone: { kind: "drone", says: "a drone: high and smooth, a slow glide and rise", zoom: 0.8, bulge: 0.15, height: 30, lean: 0, drift: { px: 5, deg: 0.35, hz: 0.18 }, buzz: { px: 0.4, hz: 18 }, bob: { px: 0, hz: 0, deg: 0 }, glide: { px: 70, rise: 50 } },
  // a selfie stick: held out and up, a bigger slower sway than a hand, a wide phone lens
  selfie_stick: { kind: "selfie_stick", says: "a phone on a selfie stick held out: a wide, swaying, slightly high view", zoom: 0.84, bulge: 0.25, height: 2.0, lean: 0, drift: { px: 26, deg: 1.8, hz: 0.28 }, buzz: { px: 0, hz: 0 }, bob: { px: 7, hz: 1.7, deg: 0.4 }, glide: { px: 0, rise: 0 } },
};

/** words a director, a POV or types.ts MOUNT_PRESETS may use for a mount */
const ALIASES: Record<string, MountKind> = {
  phone: "handheld_phone", handheld: "handheld_phone", hand: "handheld_phone", mobile: "handheld_phone", vlog: "handheld_phone",
  tripod: "tripod", locked: "tripod", static: "tripod", free: "tripod", stand: "tripod", cctv: "tripod", security: "tripod",
  car: "car_mount", dash: "car_mount", dashcam: "car_mount", windscreen: "car_mount", windshield: "car_mount", vehicle: "car_mount",
  helmet: "helmet", gopro: "helmet", action: "helmet", action_cam: "helmet", bodycam: "helmet", body: "helmet", chest: "helmet", head: "helmet",
  drone: "drone", aerial: "drone", quadcopter: "drone",
  selfie: "selfie_stick", selfie_stick: "selfie_stick", stick: "selfie_stick", monopod: "selfie_stick",
};

/** a mount kind read leniently ("gopro", "dash", "Selfie Stick" ...); null when it names none */
export function mountKindOf(raw: unknown): MountKind | null {
  if (typeof raw !== "string") return null;
  const s = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((MOUNT_KINDS as readonly string[]).includes(s)) return s as MountKind;
  return ALIASES[s] ?? ALIASES[s.split("_")[0]] ?? null;
}

/**
 * The mount a camera key's fields imply: an explicit `mount.preset` (types.ts: gopro, dash, object, set, free) or a
 * `pov` word. "object" and "set" are the A-3 / A17 presets with their own solvers (a camera riding a prop, a camera
 * bolted to a rocking set): they have no body motion of their own here and give null.
 */
export function mountForKey(key: { mount?: { preset?: string; to?: string } | null; pov?: string | null } | null | undefined): MountKind | null {
  try {
    const preset = key?.mount?.preset;
    if (preset === "object" || preset === "set") return null;
    return mountKindOf(preset) ?? mountForPov(key?.pov) ?? null;
  } catch {
    return null;
  }
}

/** the mount a point of view implies (pov.ts names and 06 §2 codes) */
export function mountForPov(pov: unknown): MountKind | null {
  if (typeof pov !== "string") return null;
  const p = pov.trim().toLowerCase().replace(/^pov_/, "");
  switch (p) {
    case "phone": case "phone_in_hand": case "hand": return "handheld_phone";
    case "vlog": case "selfie": return "selfie_stick";
    case "cctv": case "security": return "tripod";
    case "dash": case "dashcam": return "car_mount";
    case "gopro": case "bodycam": case "helmet": return "helmet";
    case "drone": return "drone";
    default: return mountKindOf(p);
  }
}

export type MountOpts = {
  /** 0..3: how strong the body motion is (1 = the preset) */
  amount?: number;
  /** 0..1: how fast the carrier goes (a car's speed scales its bumps, a helmet's bob) */
  speed?: number;
  /** the shot's length in frames (a drone's glide spans it) */
  dur?: number;
};

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const W = 1080, H = 1920;

/**
 * The mount's post transform at a frame: drift + buzz + bob (+ glide for a drone), with just enough overscan to
 * keep the frame covered. Identity for an unknown kind. Deterministic in (kind, frame, seed, opts).
 */
export function mountPostAt(kind: MountKind | string | null | undefined, frame: number, fps = 30, seed = 0, opts: MountOpts = {}): CamPost {
  const k = typeof kind === "string" ? mountKindOf(kind) : null;
  if (!k) return POST_IDENTITY;
  try {
    const m = MOUNTS[k];
    const amt = clamp(fin(opts.amount, 1), 0, 3);
    const speed = clamp(fin(opts.speed, k === "car_mount" ? 0.6 : 0.5), 0, 1);
    const s = Math.max(0, fin(frame, 0)) / Math.max(1, fps);
    const n = (salt: string, hz: number) => (hz > 0 ? noise(seed, `mount.${k}.${salt}`, s * hz) : 0);
    let dx = (n("dx", m.drift.hz) * m.drift.px) * amt;
    let dy = (n("dy", m.drift.hz * 0.8) * m.drift.px * 0.7) * amt;
    let roll = (n("r", m.drift.hz * 0.6) * m.drift.deg) * amt + m.lean * n("lean", 0.15);
    // a fast buzz (engine, rotor, wind on a helmet): seeded noise at a high rate, scaled by speed
    if (m.buzz.px > 0) {
      const b = m.buzz.px * amt * (0.4 + speed);
      dx += n("bx", m.buzz.hz) * b;
      dy += n("by", m.buzz.hz * 1.13) * b;
    }
    // a periodic bob: footsteps under a helmet or a stick, potholes under a car (a sharp dip, not a sine)
    if (m.bob.px > 0) {
      const ph = s * m.bob.hz * (0.6 + speed * 0.8) * Math.PI * 2;
      const step = k === "car_mount" ? Math.pow(Math.max(0, Math.sin(ph + n("ph", 0.3) * 2)), 12) : Math.abs(Math.sin(ph));
      dy += (k === "car_mount" ? step : step - 0.5) * m.bob.px * amt * (0.5 + speed);
      roll += Math.sin(ph * 0.5) * m.bob.deg * amt;
    }
    // a drone's slow glide forward (the picture creeps down as the ground passes under) and rise
    if (m.glide.px > 0) {
      const dur = Math.max(1, fin(opts.dur, fps * 4));
      const u = clamp(fin(frame, 0) / dur, 0, 1);
      const e = u * u * (3 - 2 * u);
      dy += (e - 0.5) * m.glide.px * amt;
      dx += (e - 0.5) * m.glide.rise * 0.3 * amt;
    }
    dx = clamp(dx, -W * 0.08, W * 0.08);
    dy = clamp(dy, -H * 0.06, H * 0.06);
    roll = clamp(roll, -6, 6);
    const scale = coverFor(roll) * (1 + 2 * Math.max(Math.abs(dx) / W, Math.abs(dy) / H));
    return { dx, dy, roll, scale, blur: 0, blurDir: "all" };
  } catch {
    return POST_IDENTITY;
  }
}

/** the push multiplier a mount's lens gives (1 for none) */
export function mountZoom(kind: MountKind | string | null | undefined): number {
  const k = typeof kind === "string" ? mountKindOf(kind) : null;
  return k ? MOUNTS[k].zoom : 1;
}

/** two post transforms summed (a mount's body motion under a move's pan), overscan recomputed to cover both */
export function addPost(a: CamPost | null | undefined, b: CamPost | null | undefined): CamPost {
  const x = a ?? POST_IDENTITY, y = b ?? POST_IDENTITY;
  const dx = x.dx + y.dx, dy = x.dy + y.dy, roll = x.roll + y.roll;
  return { dx, dy, roll, scale: coverFor(roll) * (1 + 2 * Math.max(Math.abs(dx) / W, Math.abs(dy) / H)), blur: Math.max(x.blur, y.blur), blurDir: x.blur >= y.blur ? x.blurDir : y.blurDir };
}

/** one line per mount for a director prompt */
export const MOUNT_PROMPT = MOUNT_KINDS.map((k) => `${k}: ${MOUNTS[k].says}`).join("; ");
