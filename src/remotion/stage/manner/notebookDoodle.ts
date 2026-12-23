// STUB: a valid draft from the style's bible that nobody reads yet; `acting` and then the style tune it
import type { Manner } from "./types";

/** notebookDoodle: each pose is a new drawing that stays; big acts are drawn again, not moved */
export const manner: Manner = {
  acts: {
    gesture: { wind: 4, go: 4, over: 0.1, hold: 14, settle: 0 },
    look: { wind: 0, go: 4, over: 0, hold: 16, settle: 0 },
    walk: { wind: 4, go: 12, over: 0, hold: 0, settle: 0 },
    run: { wind: 4, go: 8, over: 0, hold: 0, settle: 0 },
    jump: { wind: 6, go: 6, over: 0.15, hold: 6, settle: 4 },
    give: { wind: 4, go: 8, over: 0.05, hold: 14, settle: 0 },
    take: { wind: 4, go: 8, over: 0.05, hold: 14, settle: 0 },
    hit: { wind: 8, go: 4, over: 0.2, hold: 10, settle: 4 },
    fall: { wind: 4, go: 8, over: 0.1, hold: 20, settle: 0 },
    sit: { wind: 4, go: 8, over: 0.05, hold: 16, settle: 0 },
    shock: { wind: 2, go: 2, over: 0.2, hold: 18, settle: 4 },
    laugh: { wind: 4, go: 4, over: 0.1, hold: 24, settle: 0 },
    cry: { wind: 4, go: 8, over: 0, hold: 34, settle: 0 },
  },
  size: 1.35, rate: { talk: 4, walk: 3, action: 2, tender: 6 }, ease: "snap", talk: { signs: 1, on: "word", with: "prop" },
  idle: "none", listener: "holdsPose", walk: { bob: 0.02, step: 0.34, lean: 0, arms: 1 },
};
