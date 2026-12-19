import { stoopPose } from "../../stage/alive";
import type { Pose } from "../../stage/rig";
import type { Staging } from "../../stage/types";
import { ageAt, ageTrack, baseYearsOf, type AgeBody, type AgeTrack } from "./ageing";
import { NORMAL_LIMITS, clampPose, limitsFor, type LimitProfile, type ToneLike } from "./limits";
import { possessedPose, possessionAt, type PossessionKey, type PossessionNow } from "./possession";
import { statePose, statesAt, trackStates, type StateSet, type StateTrack } from "./persistent";

/**
 * Character states (MASTER §6 item 25): possession with horror limits (A2, A16b), ageing (A7), persistent body
 * states (A16c) and cloth objects (A16c). Pure logic plus a few small SVG pieces (draw.tsx). A stage uses it in
 * three calls:
 *
 *   const prep = prepareStates(staging, characters);              // once per staging (memoised)
 *   const now = characterNow(prep, { shot, who, t, sec, tone, minor, sacred });   // per actor per frame
 *   const pose = dressPose(basePose, now, secIntoShot, walkPhase, seed);          // the pose with it all in
 *
 * then draws <StateMarks>, <PossessionEyes> (and <DoubleExposure> for a `double` show) in the actor's space, and
 * routes a possessed speaker's line through `possessedVoice`. A staging with no `state`, no `age`, no
 * `controlledBy` and no age curve gives empty sets, null possession and null age everywhere, and `dressPose`
 * returns the very pose it was given: old reels draw exactly as before.
 */

export * from "./limits";
export * from "./possession";
export * from "./ageing";
export * from "./persistent";
export * from "./cloth";

export type StatesPrep = { track: StateTrack; ages: AgeTrack; notes: string[] };
const memo = new WeakMap<object, StatesPrep>();

/** Walks a staging once: persistent states and ages for every actor in every shot. Memoised per staging object. */
export function prepareStates(staging: Staging | null | undefined, characters: readonly { id: string; age?: unknown; look2?: unknown }[] = [], minors: Set<string> = new Set()): StatesPrep {
  if (!staging || typeof staging !== "object") return { track: { shots: [], notes: [] }, ages: { shots: [] }, notes: [] };
  const hit = memo.get(staging);
  if (hit) return hit;
  const base: Record<string, number> = {};
  for (const c of Array.isArray(characters) ? characters : []) if (c && typeof c.id === "string") base[c.id.toLowerCase()] = baseYearsOf(c as { age?: unknown; look2?: { height?: unknown } });
  // ages only start where a staging uses them: a character's base age is not a "change" by itself
  const usesAge = staging.shots?.some((sh) => (sh?.curves ?? []).some((c) => c?.param === "age") || Object.values(sh?.actors ?? {}).some((ks) => Array.isArray(ks) && ks.some((k) => typeof k?.age === "number")));
  const track = trackStates(staging, minors);
  const ages = usesAge ? ageTrack(staging, base) : { shots: [] };
  const prep = { track, ages, notes: [...track.notes] };
  memo.set(staging, prep);
  return prep;
}

export type NowCtx = {
  shot: number;
  who: string;
  /** shot time 0..1 */
  t: number;
  /** seconds the shot lasts */
  sec?: number;
  tone?: ToneLike | null;
  minor?: boolean;
  sacred?: boolean;
  staging?: Staging | null;
  seed?: number;
};
export type CharacterNow = { states: StateSet; possession: PossessionNow | null; age: { years: number; hide: boolean; body: AgeBody } | null; limits: LimitProfile };

/** Everything the states module says about one actor at one moment. */
export function characterNow(prep: StatesPrep, c: NowCtx): CharacterNow {
  const states = statesAt(prep.track, c.shot, c.who, c.t);
  const keys = (c.staging?.shots?.[c.shot]?.actors?.[c.who] ?? []) as unknown as PossessionKey[];
  const possession = possessionAt(c.who, keys, c.t, { tone: c.tone, minor: c.minor, sacred: c.sacred, cast: c.staging?.cast, sec: c.sec, seed: c.seed });
  const age = ageAt(prep.ages, c.shot, c.who, c.t);
  const own = keys.find((k) => k && k.limits !== undefined)?.limits;
  const limits = possession?.limits ?? (own !== undefined ? limitsFor({ want: own, body: "person", tone: c.tone, minor: c.minor, sacred: c.sacred }) : NORMAL_LIMITS);
  return { states, possession, age, limits };
}

/**
 * A pose with the states in it, in a fixed order: persistent states (tired, limp), the stoop of age, possession
 * (posture, float, horror range). Returns the same pose object when there is nothing to change.
 */
export function dressPose(p: Pose, now: CharacterNow | null | undefined, sec: number, walkPhase?: number, seed = 0): Pose {
  if (!now) return p;
  let out = statePose(p, now.states, walkPhase);
  if (now.age && now.age.body.stoop > 0) out = stoopPose(out, now.age.body.stoop);
  if (now.possession) out = possessedPose(out, now.possession, sec, seed);
  else if (now.limits.name !== "normal") out = clampPose(out, now.limits);
  return out;
}

export { StateMarks, PossessionEyes, DoubleExposure, ClothView } from "./draw";
