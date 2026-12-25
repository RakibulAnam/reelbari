import type { Go } from "../perform";
import type { MarkName } from "../../recipe/build/types";
import type { Pose } from "../rig";
/**
 * How a style's people ACT (pure numbers). One table per style in ./<id>.ts, reached as ArtStyle.manner; perform.ts reads
 * it before contacts are solved, so hands still meet. Frames are at 30 a second.
 *   a jump in rubber hose: { wind: 8, go: 7, over: 0.35, hold: 2, settle: 8 }
 */
export type ActKind = "gesture" | "look" | "walk" | "run" | "jump" | "give" | "take" | "hit" | "fall" | "sit" | "shock" | "laugh" | "cry";
/** frames; `over` = share past the end pose */
export type Beat5 = { wind: number; go: number; over: number; hold: number; settle: number };
export type Manner = {
  acts: Record<ActKind, Beat5>;
  /** exaggeration of angles, 1 = as performed */
  size: number;
  /** frames a pose stands. Pose AND place step together, BEFORE hands are solved */
  rate: { talk: 1 | 2 | 3 | 4 | 6; walk: 1 | 2 | 3; action: 1 | 2; tender: 2 | 3 | 4 | 6 };
  ease: "soft" | "snap" | "hard" | "set";
  /** signs: clear signs per sentence */
  talk: { signs: number; on: "word" | "beat" | "end"; with: "arm" | "head" | "wholeBody" | "hand" | "prop" };
  idle: "none" | "breathe" | "bounce" | "weight";
  listener: "still" | "turnsHead" | "bobs" | "busy" | "shadowAnswers" | "holdsPose";
  walk: { bob: number; step: number; lean: number; arms: number };
};

/** what a mood asks of the hands: calm (neutral, sleepy, deadpan), glad, cross (angry, stern), low (sad), scared (nervous, shock) */
export type Feeling = "calm" | "glad" | "cross" | "low" | "scared";
export type { Go };
/**
 * The signs a style's people make: its own shapes, no other style's. Places of a hand are N (near) and F (far, the one that
 * goes to the listener): out to its side, up from the shoulder, forward, in arm lengths; n and f are arm angles as in rig.tsx.
 *   a comic point: { F: [0.35, 0.1, 0.93], n: [-42, 46], lean: 13 }
 */
export type Signs = {
  /** how a speaker stands between two signs, how a listener stands: the first that suits */ home: Record<Feeling, Go>; hear: Record<Feeling, Go[]>;
  talk: Record<Feeling, Go[]>; /** when the line is over */ after: Go[]; /** nobody speaks: one small thing after the other */ idle: Go[];
  /** two small changes of the body (the hands stay), taken in turns by whoever would stand too long */ shift: [Go, Go];
  /** the wind-up of a big sign as a pose of its own */ draw?: Go;
  /** the big acts in this style's own shape, over the pose of that name; `slip` is the moment before a fall. `hip` here is added to the standing one, in its units */
  big: Partial<Record<"startled" | "laugh" | "fallen" | "slip" | "ashamed" | "relieved" | "disgusted" | "giggle" | "weary" | "yawn" | "glad" | "proudly" | "tender" | "rage" | "terror", Partial<Pose> & Pick<Go, "N" | "F"> & { /** the near and the far hand lie on this place of their own body */ on?: { n?: MarkName; f?: MarkName } }>>;
  /** how a laugh shakes them: down (body heights), back and forth (degrees), and one shake in frames */ shake: { dip: number; lean: number; head: number; len: number };
  /** seated: added to the pose of a seat (degrees); the near and the far shin go this much forward (+) or under the seat (-), and the head leans to one side */ seat?: { lean: number; head: number; turn: number; roll: number; n: number; f: number };
  /** walking: where the arms hang while they swing (angles), a held head, how far the body rocks from foot to foot (degrees) */ stride: { n: [number, number]; f: [number, number]; head?: number; rock: number };
  /** degrees they lean in to give or take a thing (small arms need more) */ into: number;
  /** how much of a lean also goes across the picture, so the whole body is one bent line */ tilt: number;
  /** the share of a move that goes the other way first */ ant: number;
  /** shares of today's sway, change of foot and throb on the word */ sway: number; weight: number; bump: number;
  /** frames the eyes go before the head */ lead: number;
  /** frames between two things a listener or an idler does */ every: number;
  /** the longest anybody may stand without a visible move, in seconds: the speaker, everybody else (check-acting.ts) */ quiet: [number, number];
};
