/**
 * How a style's people ACT (pure numbers). One table per style in ./<id>.ts, reached as ArtStyle.manner; perform.ts reads
 * it for new reels before contacts are solved, so hands still meet. Frames are at 30 a second.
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
