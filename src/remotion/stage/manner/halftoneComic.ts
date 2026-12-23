// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** halftoneComic: strikes in one drawing, then stands in the strongest pose */
export const manner: Manner = {
  acts: {
    gesture: { wind: 7, go: 2, over: 0.08, hold: 18, settle: 6 },
    look: { wind: 2, go: 2, over: 0, hold: 16, settle: 4 },
    walk: { wind: 4, go: 14, over: 0, hold: 0, settle: 4 },
    run: { wind: 5, go: 8, over: 0, hold: 0, settle: 4 },
    jump: { wind: 9, go: 4, over: 0.1, hold: 8, settle: 6 },
    give: { wind: 6, go: 4, over: 0.05, hold: 14, settle: 6 },
    take: { wind: 6, go: 4, over: 0.05, hold: 14, settle: 6 },
    hit: { wind: 9, go: 2, over: 0.15, hold: 14, settle: 6 },
    fall: { wind: 5, go: 8, over: 0.08, hold: 18, settle: 6 },
    sit: { wind: 6, go: 8, over: 0.05, hold: 14, settle: 6 },
    shock: { wind: 1, go: 2, over: 0.12, hold: 20, settle: 6 },
    laugh: { wind: 4, go: 4, over: 0.06, hold: 24, settle: 6 },
    cry: { wind: 5, go: 8, over: 0, hold: 34, settle: 6 },
  },
  size: 1.3, rate: { talk: 4, walk: 2, action: 2, tender: 4 }, ease: "hard", talk: { signs: 1, on: "word", with: "arm" },
  idle: "none", listener: "holdsPose", walk: { bob: 0.015, step: 0.46, lean: 6, arms: 1 },
};
