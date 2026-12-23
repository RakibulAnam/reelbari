// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** rubberHose: winds up long, snaps, stretches, wobbles; everybody bobs, also the listener */
export const manner: Manner = {
  acts: {
    gesture: { wind: 6, go: 5, over: 0.12, hold: 14, settle: 4 },
    look: { wind: 3, go: 4, over: 0.12, hold: 12, settle: 4 },
    walk: { wind: 4, go: 15, over: 0.08, hold: 0, settle: 4 },
    run: { wind: 4, go: 8, over: 0.1, hold: 0, settle: 4 },
    jump: { wind: 8, go: 7, over: 0.35, hold: 2, settle: 8 },
    give: { wind: 6, go: 6, over: 0.15, hold: 12, settle: 4 },
    take: { wind: 6, go: 6, over: 0.15, hold: 12, settle: 4 },
    hit: { wind: 15, go: 2, over: 0.4, hold: 4, settle: 6 },
    fall: { wind: 6, go: 8, over: 0.25, hold: 8, settle: 8 },
    sit: { wind: 5, go: 8, over: 0.2, hold: 10, settle: 6 },
    shock: { wind: 3, go: 3, over: 0.35, hold: 12, settle: 8 },
    laugh: { wind: 4, go: 5, over: 0.15, hold: 30, settle: 6 },
    cry: { wind: 6, go: 8, over: 0.12, hold: 30, settle: 6 },
  },
  size: 1.5, rate: { talk: 2, walk: 1, action: 1, tender: 2 }, ease: "snap", talk: { signs: 2, on: "beat", with: "wholeBody" },
  idle: "bounce", listener: "bobs", walk: { bob: 0.045, step: 0.45, lean: 4, arms: 1.3 },
};
