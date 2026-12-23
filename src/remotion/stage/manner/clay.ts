// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** clay: squash two, stretch one, then a long stand; the eyes go before the body */
export const manner: Manner = {
  acts: {
    gesture: { wind: 4, go: 7, over: 0.06, hold: 18, settle: 4 },
    look: { wind: 4, go: 6, over: 0, hold: 14, settle: 2 },
    walk: { wind: 4, go: 12, over: 0, hold: 0, settle: 4 },
    run: { wind: 6, go: 8, over: 0.05, hold: 0, settle: 4 },
    jump: { wind: 8, go: 6, over: 0.08, hold: 5, settle: 6 },
    give: { wind: 4, go: 10, over: 0.04, hold: 10, settle: 4 },
    take: { wind: 4, go: 10, over: 0.04, hold: 10, settle: 4 },
    hit: { wind: 10, go: 2, over: 0.1, hold: 8, settle: 8 },
    fall: { wind: 4, go: 12, over: 0.05, hold: 16, settle: 6 },
    sit: { wind: 6, go: 14, over: 0.05, hold: 12, settle: 6 },
    shock: { wind: 2, go: 2, over: 0.08, hold: 16, settle: 6 },
    laugh: { wind: 4, go: 6, over: 0.05, hold: 24, settle: 6 },
    cry: { wind: 6, go: 12, over: 0, hold: 30, settle: 8 },
  },
  size: 1.15, rate: { talk: 2, walk: 2, action: 1, tender: 3 }, ease: "soft", talk: { signs: 1, on: "word", with: "hand" },
  idle: "weight", listener: "busy", walk: { bob: 0.018, step: 0.36, lean: 3, arms: 0.8 },
};
