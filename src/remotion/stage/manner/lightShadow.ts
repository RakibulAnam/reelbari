// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** lightShadow: one clear sign a sentence, slow in and slow out, never past the pose; the shadow of the listener answers */
export const manner: Manner = {
  acts: {
    gesture: { wind: 6, go: 18, over: 0, hold: 20, settle: 12 },
    look: { wind: 0, go: 9, over: 0, hold: 18, settle: 10 },
    walk: { wind: 6, go: 18, over: 0, hold: 0, settle: 12 },
    run: { wind: 5, go: 9, over: 0, hold: 0, settle: 10 },
    jump: { wind: 7, go: 14, over: 0, hold: 4, settle: 12 },
    give: { wind: 6, go: 18, over: 0, hold: 16, settle: 12 },
    take: { wind: 6, go: 18, over: 0, hold: 16, settle: 12 },
    hit: { wind: 6, go: 2, over: 0, hold: 3, settle: 12 },
    fall: { wind: 4, go: 18, over: 0, hold: 20, settle: 14 },
    sit: { wind: 6, go: 20, over: 0, hold: 16, settle: 12 },
    shock: { wind: 0, go: 3, over: 0, hold: 8, settle: 14 },
    laugh: { wind: 4, go: 14, over: 0, hold: 20, settle: 12 },
    cry: { wind: 6, go: 22, over: 0, hold: 40, settle: 14 },
  },
  size: 1, rate: { talk: 1, walk: 1, action: 1, tender: 2 }, ease: "soft", talk: { signs: 1, on: "word", with: "arm" },
  idle: "breathe", listener: "shadowAnswers", walk: { bob: 0.012, step: 0.42, lean: 2, arms: 0.7 },
};
