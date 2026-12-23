// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** retro3d: small steps, the head turns in pieces and nods on the stressed words, fifteen poses a second under a smooth camera */
export const manner: Manner = {
  acts: {
    gesture: { wind: 4, go: 8, over: 0, hold: 18, settle: 6 },
    look: { wind: 0, go: 6, over: 0, hold: 20, settle: 2 },
    walk: { wind: 4, go: 14, over: 0, hold: 0, settle: 2 },
    run: { wind: 4, go: 9, over: 0, hold: 0, settle: 2 },
    jump: { wind: 6, go: 8, over: 0, hold: 4, settle: 6 },
    give: { wind: 4, go: 12, over: 0, hold: 14, settle: 4 },
    take: { wind: 4, go: 12, over: 0, hold: 14, settle: 4 },
    hit: { wind: 8, go: 2, over: 0, hold: 6, settle: 12 },
    fall: { wind: 4, go: 12, over: 0, hold: 20, settle: 8 },
    sit: { wind: 6, go: 14, over: 0, hold: 16, settle: 4 },
    shock: { wind: 2, go: 4, over: 0, hold: 18, settle: 6 },
    laugh: { wind: 4, go: 8, over: 0, hold: 24, settle: 6 },
    cry: { wind: 6, go: 12, over: 0, hold: 40, settle: 8 },
  },
  size: 0.9, rate: { talk: 2, walk: 2, action: 2, tender: 2 }, ease: "hard", talk: { signs: 1, on: "word", with: "head" },
  idle: "breathe", listener: "turnsHead", walk: { bob: 0.014, step: 0.36, lean: 2, arms: 0.8 },
};
