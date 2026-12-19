import type { Pose } from "../../stage/rig";
import type { Intensity, Register, TonePreset } from "../../stage/types";

/**
 * Horror rig limits (A16b, MASTER §2.2: promoted to P0). The rig has one skeleton; what it is ALLOWED to do with it
 * depends on who the body belongs to and on the reel's tone. A person never bends the wrong way. A ghost, or a
 * person a ghost has taken over, may turn the head too far, lock the knees backwards, hang in the air and reach
 * with long arms, but only when the tone has room for fear (`spooky_comic`, or tense from intensity 2), never with a
 * child, never in a place of worship (rules 4, 22, 35), and never with gore: nothing in this kit draws a wound, blood
 * or a broken body. Comedy gets its own profile, `cartoon_stretch` (squash and long reaching arms), at any tone.
 *
 * Pure numbers; it never throws. A pose that passes through `clampPose` with the `normal` profile is a pose a real
 * body could hold, so a bad director key can never draw a broken person.
 */

export const LIMIT_NAMES = ["normal", "horror", "cartoon_stretch"] as const;
export type LimitName = (typeof LIMIT_NAMES)[number];

export type LimitProfile = {
  name: LimitName;
  /** 0 mild .. 1 full: how much of the profile's range is unlocked (horror at intensity 2 is half-way) */
  level: number;
  /** how far the head may tilt against the torso, degrees either way */
  headTurn: number;
  /** how far a shin may swing FORWARD of its thigh (a real knee: a few degrees; a horror knee bends backwards) */
  kneeBack: number;
  /** limbs may be drawn this much longer (1 = never) */
  limbStretch: number;
  /** how high the body may hang above its spot, rig pixels */
  float: number;
  /** a slow, wrong shiver of the whole body, rig pixels */
  jitter: number;
  /** the strongest eye glow allowed, 0..1 */
  glow: number;
  /** may crawl on walls and ceilings (A9 wall surfaces) */
  crawl: boolean;
  /** squash and stretch on contacts, comedy only */
  squash: number;
  /** always false: kept in the profile so a renderer can assert it and a reviewer can read it */
  gore: false;
};

export const NORMAL_LIMITS: LimitProfile = { name: "normal", level: 0, headTurn: 45, kneeBack: 8, limbStretch: 1, float: 0, jitter: 0, glow: 0, crawl: false, squash: 0, gore: false };
const HORROR_FULL: LimitProfile = { name: "horror", level: 1, headTurn: 180, kneeBack: 70, limbStretch: 1.45, float: 70, jitter: 3, glow: 1, crawl: true, squash: 0, gore: false };
const STRETCH_FULL: LimitProfile = { name: "cartoon_stretch", level: 1, headTurn: 60, kneeBack: 8, limbStretch: 1.6, float: 24, jitter: 0, glow: 0, crawl: false, squash: 0.35, gore: false };

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** a profile part-way between normal and its full range */
function partway(full: LimitProfile, level: number): LimitProfile {
  const k = clamp(level, 0, 1);
  return {
    name: full.name, level: k,
    headTurn: Math.round(lerp(NORMAL_LIMITS.headTurn, full.headTurn, k)), kneeBack: Math.round(lerp(NORMAL_LIMITS.kneeBack, full.kneeBack, k)),
    limbStretch: lerp(1, full.limbStretch, k), float: Math.round(lerp(0, full.float, k)), jitter: lerp(0, full.jitter, k),
    glow: lerp(0, full.glow, k), crawl: full.crawl && k >= 0.99, squash: lerp(0, full.squash, k), gore: false,
  };
}

/** what kind of body this is, for the limits: a person, a ghost (or spirit), a person a spirit has taken, a creature */
export type BodyKind = "person" | "ghost" | "possessed" | "creature";
/** the slice of the shot's tone the limits read (stage/tone.ts ToneNow carries all of it) */
export type ToneLike = { preset?: TonePreset; register?: Register; intensity?: Intensity; horror?: boolean };

export type LimitAsk = {
  /** the profile the director asked for (absent: chosen from the body and the tone) */
  want?: unknown;
  body: BodyKind;
  tone?: ToneLike | null;
  /** the body is a child's: always `normal` (rule 22) */
  minor?: boolean;
  /** the shot is in a place of worship: always `normal` (rule 4) */
  sacred?: boolean;
};

/** Does this tone have room for fear? spooky comedy, or tense from intensity 2, or the stylised preset. */
export function toneAllowsHorror(tone: ToneLike | null | undefined): boolean {
  if (!tone) return false;
  if (tone.horror === true) return true;
  if (tone.register === "grave" || tone.register === "warm") return false;
  const n = typeof tone.intensity === "number" ? tone.intensity : 0;
  return tone.preset === "spooky_comic" || tone.preset === "stylised" || (tone.register === "tense" && n >= 2);
}

/**
 * The limit profile for one body in one shot, with a note for every request that was turned down. Horror is
 * unlocked by intensity: half the range at 2 (a spooky comedy: a long head tilt, a float, glowing eyes, but no
 * backward knees), the whole range at 3. A person who is not possessed, a child, or anyone in a place of worship
 * keeps `normal` whatever was asked.
 */
export function limitsFor(ask: LimitAsk, notes: string[] = []): LimitProfile {
  const want = typeof ask.want === "string" && (LIMIT_NAMES as readonly string[]).includes(ask.want) ? (ask.want as LimitName) : undefined;
  if (ask.want !== undefined && ask.want !== null && !want) notes.push(`limits: unknown profile "${String(ask.want)}", normal was used`);
  const tone = ask.tone ?? null;
  const n = typeof tone?.intensity === "number" ? tone.intensity : 1;
  if (ask.minor) { if (want && want !== "normal" && want !== "cartoon_stretch") notes.push("limits: a child's body keeps normal limits (rule 22)"); return want === "cartoon_stretch" ? partway(STRETCH_FULL, 0.5) : NORMAL_LIMITS; }
  if (ask.sacred) { if (want && want !== "normal") notes.push("limits: normal limits in a place of worship (rule 4)"); return NORMAL_LIMITS; }
  const spirit = ask.body === "ghost" || ask.body === "possessed";
  const horrorOk = spirit && toneAllowsHorror(tone);
  // asked for, or the natural choice for a spirit in a tone that allows it
  if (want === "horror" || (!want && horrorOk)) {
    if (!spirit) { notes.push("limits: horror limits are only for ghosts and possessed bodies; normal was used"); return NORMAL_LIMITS; }
    if (!horrorOk) { notes.push("limits: the tone has no room for horror; normal was used"); return NORMAL_LIMITS; }
    return partway(HORROR_FULL, n >= 3 ? 1 : 0.5);
  }
  if (want === "cartoon_stretch") {
    if (tone?.register === "grave") { notes.push("limits: no cartoon stretch in a grave shot"); return NORMAL_LIMITS; }
    return partway(STRETCH_FULL, tone?.register === "comic" ? 1 : 0.6);
  }
  return NORMAL_LIMITS;
}

/**
 * A pose kept inside a profile: the head against the torso, each knee, and a finite number everywhere (a NaN from
 * a bad key becomes the standing value). With `normal` this is a pose a real body could hold.
 */
export function clampPose(p: Pose, lim: LimitProfile = NORMAL_LIMITS): Pose {
  const f = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const knee = (leg: [number, number]): [number, number] => {
    const thigh = clamp(f(leg?.[0], 0), -130, 180), shin = f(leg?.[1], 0);
    // a shin swings back of its thigh freely; forward of it only as far as the profile allows
    return [thigh, Math.min(shin, thigh + lim.kneeBack)];
  };
  const arm = (a: [number, number]): [number, number] => [f(a?.[0], 0), f(a?.[1], 0)];
  return {
    lean: clamp(f(p?.lean, 0), -95, 95), head: clamp(f(p?.head, 0), -lim.headTurn, lim.headTurn),
    armN: arm(p?.armN), armF: arm(p?.armF), legN: knee(p?.legN), legF: knee(p?.legF),
    hip: clamp(f(p?.hip, 224), 0, 224 + lim.float + 40), ...(p?.finger !== undefined ? { finger: clamp(f(p.finger, 0), 0, 1) } : {}),
  };
}
