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
export const ACTION_KINDS = ["kick", "throw", "give", "drop", "hit", "fall"] as const;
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
};
export type Staging = { sets: SetPlan[]; shots: Shot[] };
