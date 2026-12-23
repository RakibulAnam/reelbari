// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** nakshiKantha: set down like a patch: one held sign, arrives hard, settles once, and nothing sways */
export const manner: Manner = {
  acts: {
    gesture: { wind: 3, go: 6, over: 0.04, hold: 24, settle: 3 },
    look: { wind: 3, go: 6, over: 0, hold: 24, settle: 3 },
    walk: { wind: 3, go: 12, over: 0, hold: 0, settle: 3 },
    run: { wind: 3, go: 8, over: 0, hold: 0, settle: 3 },
    jump: { wind: 6, go: 8, over: 0.04, hold: 6, settle: 4 },
    give: { wind: 3, go: 9, over: 0.04, hold: 18, settle: 3 },
    take: { wind: 3, go: 9, over: 0.04, hold: 18, settle: 3 },
    hit: { wind: 6, go: 2, over: 0.04, hold: 5, settle: 6 },
    fall: { wind: 3, go: 15, over: 0.05, hold: 20, settle: 3 },
    sit: { wind: 3, go: 9, over: 0.04, hold: 18, settle: 3 },
    shock: { wind: 2, go: 2, over: 0.04, hold: 14, settle: 3 },
    laugh: { wind: 3, go: 6, over: 0.04, hold: 24, settle: 3 },
    cry: { wind: 3, go: 9, over: 0, hold: 36, settle: 3 },
  },
  size: 1.2, rate: { talk: 3, walk: 3, action: 2, tender: 4 }, ease: "set", talk: { signs: 1, on: "end", with: "arm" },
  idle: "none", listener: "still", walk: { bob: 0.01, step: 0.15, lean: 0, arms: 0.6 },
};
