/**
 * The director of a style, as data: what he tells first, by what, from where, and how he cuts. One file per style beside
 * this one; what only he knows is in own/<id>.ts. Nothing under src/remotion imports this folder except its types.
 *
 * Examples
 *   Moment    { id: "m4", t0: 0.2, t1: 0.55, purpose: "thing", who: "mina", to: "rafi", thing: "key", must: true, heat: 2, scene: 1, newPlace: false, frame: ["mina", "rafi", "key"] }
 *   Wish      { n: 3, seeing: "listen", who: "rafi", feel: "secret" }
 *   Signature { id: "deadpan", for: ["listen", "result"], view: { yaw: 0, pitch: 0, fov: 28, share: 0.34 }, max: 3 }
 *   Proposal  { id: "foldingRoad", covers: ["m7", "m8"], keys: [...], by: ["drawing"], love: 0.8, own: { lanes: 3 } }
 *   Tick      { t: 0.5, kind: "beat", strong: true }
 */
import type { SceneTimeline, TemplateId } from "../../../remotion/schema";
import type { CamView, Carrier, MoveKind, Purpose, SetupId } from "../../../remotion/stage/cam";
import type { CamKey, Staging } from "../../../remotion/stage/types";

export type Projection = "lens" | "cards" | "flat" | "drum" | "page";
export type SizeClass = "est" | "wide" | "two" | "full" | "medium" | "close" | "insert" | "scale";
export type AngleClass = "front" | "three" | "profile" | "behind" | "low" | "high" | "top";
/** per cent, about 100 together */
export type Shares<K extends string> = Partial<Record<K, number>>;
/** the thing and how much he loves it, 0..1 */
export type Weighted<T> = readonly [T, number];
/** "hard" or an id from transitions/styles/<id>.ts */
export type JoinId = string;
/** something the story asks to be seen; t0 and t1 are shares 0..1 of its scene, like every time in a staging */
export type Moment = {
  id: string; t0: number; t1: number; purpose: Purpose; who?: string; to?: string; thing?: string; must: boolean; heat: 0 | 1 | 2 | 3; scene: number; newPlace: boolean; joke?: boolean;
  /** who and what must be seen together (both people and the thing of a hand-over) */
  frame?: string[];
  /** set by tell(): what shows it here */
  by?: Carrier;
  /** the word, act or beat it belongs to */
  cue?: CamView["cue"];
  /** a real disaster or real victims: no gag, no face on the wave */
  real?: boolean;
};
export type JokeId = "lateSmallThing" | "bigShadowSmallOwner" | "borderContradicts" | "thirdTimeTwist" | "oneWrongPanel" | "saidFlatFromAfar" | "crossedOut";
/** WHAT is told, in which order, and what is held back. Required in every profile. */
export type Telling = {
  /** e.g. lightShadow hook: light, shadow, person */
  reveal: Partial<Record<Purpose, readonly Carrier[]>>;
  /** whose side the picture is on */
  withWhom: "victim" | "watcher" | "narrator" | "crowd" | "doer";
  /** the person may come this much later: seconds, and at most this share of the moment (never over .5) */
  delay: { max: number; share: number };
  /** what counts as having SHOWN a must */
  shows: readonly Carrier[];
  /** his own joke mechanism, and where he freezes */
  joke: JokeId; hold: "before" | "on" | "after" | "never";
};
export type Temper = "comic" | "tender" | "tense" | "action";
/** change: seconds until something new must be seen */
export type TemperPlan = { seconds: number; min: number; max: number; light: string; reveal?: Telling["reveal"]; sizes?: Shares<SizeClass>; change: number };
/** what the AI may ask for: it lowers the cost of set-ups that fit and can never remove a must */
export type Wish = { n: number; seeing: Purpose; who?: string; feel?: "small" | "strong" | "secret" | "close" | "lonely" | "fast" };
export type Signature = { id: SetupId; for: Purpose[]; view: Partial<CamView>; max: number; needs?: ("two" | "three" | "vehicle" | "thing" | "door" | "window" | "water" | "crowd" | "indoor" | "outdoor" | "night")[] };
export type DirectorProfile = {
  id: TemplateId; projection: Projection;
  sizes: Shares<SizeClass>; angles: Shares<AngleClass>;
  /** his answers to each moment; empty = the engine's own */
  idioms: Partial<Record<Purpose, readonly Weighted<SetupId>[]>>;
  /** enforced in code, after the AI too */
  never: readonly (SetupId | MoveKind | JoinId)[];
  lens: { normal: number; tender: number; power: number; warpMax: number };
  moves: Shares<MoveKind>; speed: Partial<Record<MoveKind, number>>;
  telling: Telling;
  /** any story in any style: also a bright comedy in Light and Shadow */
  tempers: Record<Temper, TemperPlan>;
  /** seconds */
  talk: number; holdAfterJoke: number;
  /** speaking head at least px high (1920 picture) for this share of the line; one talking shot in `every` is staged in depth */
  faces: { px: number; share: number; every: number };
  /** at least 4 of each at the end of the build */
  openings: readonly SetupId[]; endings: readonly SetupId[];
  cutOn: "movement" | "beat" | "light" | "word" | "pose" | "hit" | "stroke";
  joins: Shares<JoinId>;
  /** gap: between two people, in body heights */
  blocking: { gap: readonly [number, number]; depth: number; turnOut: number; row: "line" | "triangle" | "stack" | "apart"; listener: "still" | "busy" | "shadow" };
  /** near = share of shots with something at the lens */
  place: { face: readonly [number, number]; headroom: number; near: number };
  signatures: readonly Signature[];
  feel: Partial<Record<NonNullable<Wish["feel"]>, readonly SetupId[]>>;
  own?: StyleOwn;
};
/** A page, a lamp move, a gag of several beats: it may cover several moments (their ids) with its own times and cast. Weighed against the ordinary set-ups, not laid over them afterwards. */
export type Proposal = { id: SetupId; covers: string[]; keys: CamKey[]; by: Carrier[]; love: number; own: unknown };
/** a frame where this style may cut */
export type Tick = { t: number; kind: "beat" | "light" | "stroke" | "hit" | "word" | "pose"; strong: boolean };
export type StyleContext = { t: SceneTimeline; staging: Staging; moments: readonly Moment[]; scene: number; seed: number; seconds: number };
/** What only this style knows. Studio side only: own/<id>.ts. The style's drawing reads shot.own[id] through ArtStyle.readOwn. */
export type StyleOwn = {
  /** BEFORE the planner; [] is fine */
  propose: (c: StyleContext) => { proposals: Proposal[]; ticks: Tick[] };
  /** AFTER it: fills in details, moves nothing. Plain JSON, under 4 KB a shot; undefined = nothing of his own */
  plan: (c: StyleContext & { chosen: readonly CamKey[] }) => unknown;
};
