import type { SetPlan } from "./catalog";
import type { Held, Mood, PoseName } from "./rig";

/**
 * The staging of a video: the contract between whoever directs (the AI, or a person) and the stage engine.
 * A direction never draws anything. It says what each place is built from (catalog.ts), and for every scene
 * where each actor is, what pose they take, what they hold, what the set does, and how the camera frames it.
 * The engine owns the drawing, the proportions, the lighting and the motion, so those cannot go wrong.
 */
export type Light = { kind: "poly"; d: string; strength: number; color: string } | { kind: "spot"; x: number; y: number; r: number; strength: number; color: string };

/** All times `t` are 0..1 within the scene. */
/** a mark that pops up by somebody's head, the way comics show a feeling */
export const EMOTES = ["sweat", "anger", "question", "surprise", "love", "sleep", "music", "sparkle", "idea"] as const;
export type Emote = (typeof EMOTES)[number];
/** `hold` is one of the rig's own items, or the id of a designed thing (the fish, the marksheet): it is carried in the hand */
export type ActorKey = { t: number; at?: string; pose?: PoseName; mood?: Mood; face?: 1 | -1; hold?: Held | string; look?: [number, number]; walk?: boolean; emote?: Emote | null };
/** angle (3D): eye level, low (looking up, for drama), high (looking down), side (a profile two-shot) */
export type CamKey = { t: number; size: "wide" | "medium" | "close" | "two" | "insert"; on?: string; cut?: boolean; push?: number; angle?: "eye" | "low" | "high" | "side" };
/** something a piece does: a door opens (0..1) or is knocked on, a clock is set or runs to a value, a TV turns on */
export type SetKey = { t: number; piece: string; open?: number; knock?: number; value?: number; on?: number; over?: number };
/**
 * Something that HAPPENS, so a story is shown and not only said. The engine plays each one out physically:
 * the doer winds up and strikes on `t`, the object travels on an arc, the target reacts.
 *  - kick / throw: `who` sends `thing` (a designed object: a ball, a shoe, a paper plane) to `to`.
 *  - give: `who` hands `thing` to another person (`to`), who then holds it.
 *  - drop: `who` lets `thing` fall to the ground where they stand.
 *  - hit: `who` strikes `to` (a person or a piece) with a hand or with what they hold; no flying object.
 *  - fall: the piece or object `to` topples by itself (a stack of cans, a vase, a chair).
 * `to` is a person's id, a set piece's id, or "off" (it flies out of the picture). `result` says how it ends:
 * hit (it lands; the target is knocked: a piece topples or scatters, a person staggers), miss (it sails past and
 * out), catch (a person catches and holds it). `count` (1 to 5) is how many of a stacked target go down.
 */
export const ACTION_KINDS = ["kick", "throw", "give", "drop", "hit", "fall", "lift"] as const;
// lift: the piece or thing `to` rises off the ground and flies up and out of the top of the picture (a rickshaw
// takes off, a broom, a balloon), from `t` to the end of the scene, with everybody who sits or stands on one of
// its spots going up with it. A person with `who` and no `to` lifts by themself (they float or fly up).

/**
 * A visual effect: light, energy, smoke, steam or fire for a moment, drawn over the picture by the engine and
 * anchored to who or what it comes from and goes to. `from` / `to` are a person's id, a set piece's id or a
 * designed thing's id (or "sky" for above the picture). `d` is how long it lasts, as a share of the scene.
 *  - bolt: a crackling streak from `from` to `to` (a spell, a zap)     - beam: a steady ray from `from` to `to`
 *  - sparks: a shower of sparks around `from`                        - burst: a ring of light and sparks bursting at `from`
 *  - smoke: a puff or cloud of smoke at `from`                       - steam: a jet of steam rising from `from`
 *  - glow: `from` glows (a wand, a phone, runes on wheels)           - shield: a glowing dome in front of `from`
 *  - trail: a trail of sparks following `from` as it moves           - lightning: a lightning flash across the sky
 *  - fire: flames at `from`                                          - flash: the whole picture flashes `color`
 *  - runes: glowing letters swirl around `from`                      - stars: little stars circle `from` (dizzy)
 */
export const VFX_KINDS = ["bolt", "beam", "sparks", "burst", "smoke", "steam", "glow", "shield", "trail", "lightning", "fire", "flash", "runes", "stars"] as const;
export type VfxKind = (typeof VFX_KINDS)[number];
export type Vfx = { t: number; d?: number; kind: VfxKind; from?: string; to?: string; color?: string };
/** the weather of a scene, drawn over the whole picture: falling rain or snow, drifting fog, dust or leaves */
export const WEATHERS = ["rain", "storm", "snow", "fog", "wind", "dust", "leaves"] as const;
export type Weather = (typeof WEATHERS)[number];
export type ActionKind = (typeof ACTION_KINDS)[number];
export type Action = { t: number; kind: ActionKind; who?: string; thing?: string; to?: string; result?: "hit" | "miss" | "catch"; count?: number };
export type Shot = {
  /** what happens in this scene, in order */
  actions?: Action[];
  /** which of the staging's sets this scene plays in */
  set?: number;
  cam: CamKey[];
  actors?: Record<string, ActorKey[]>;
  setKeys?: SetKey[];
  /** who says this scene's line (null = the narrator) */
  say?: string | null;
  /** a sound written on screen ("ঠক ঠক!") at a piece */
  fx?: { t: number; text: string; at: string }[];
  /** moments something hits: the picture shakes for a few frames */
  shakes?: number[];
  /** light, energy, smoke and fire, in order (at most 6) */
  vfx?: Vfx[];
  /** the weather in this scene (none when absent) */
  weather?: Weather;
  /** words shown on screen as a title card (the script's "Text on Screen"), from `t` to the end of the scene */
  title?: { t: number; text: string };
};
export type Staging = { sets: SetPlan[]; shots: Shot[] };
