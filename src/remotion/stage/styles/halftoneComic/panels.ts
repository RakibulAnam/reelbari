/**
 * Where the panels of a comic page lie, in px of 1080 x 1920. Pure numbers: the planner writes them into the shot
 * (looks/direction/own/halftoneComic.ts) and page.tsx draws them. A page grows: every picture of it lays one more panel
 * down, the live one is always the largest, and those before it stand still, small, in the order they are read.
 */
export type Box = [x: number, y: number, w: number, h: number];
export const LAYS = ["single", "tiers", "strips", "splash", "column", "corner", "inset", "below", "shrink"] as const;
export type Lay = (typeof LAYS)[number];
/** the cream edge of the page */
export const EDGE = 26;
const X = EDGE, Y = EDGE, WW = 1080 - 2 * EDGE, HH = 1920 - 2 * EDGE;
export const FULL: Box = [X, Y, WW, HH];

/** the panels 0..k while k is the live one, of a page that will have n; null: that one has left the page. g: px of paper between two */
export function boxesAt(lay: Lay, n: number, k: number, g: number): (Box | null)[] {
  const none = (upTo: number): null[] => Array.from({ length: Math.max(0, upTo) }, () => null);
  if (k === 0) return [lay === "below" && n === 1 ? [X, Y, WW, 1500] : FULL];
  /** the last few that have landed, side by side in one row */
  const row = (h: number, most: number): (Box | null)[] => { const m = Math.min(k, most), w = (WW - g * (m - 1)) / m; return [...none(k - m), ...Array.from({ length: m }, (_, i): Box => [X + i * (w + g), Y, w, h])]; };
  const under = (h: number, foot = 0): Box => [X, Y + h + g, WW, HH - h - g - foot];
  switch (lay) {
    case "single": return [...none(k), FULL];
    // a tall page: what has been stands in a narrow column at the left, the live picture falls the whole height beside it
    case "column": { const m = Math.min(k, 3), w = 330, h = (HH - g * (m - 1)) / m; return [...none(k - m), ...Array.from({ length: m }, (_, i): Box => [X, Y + i * (h + g), w, h]), [X + w + g, Y, WW - w - g, HH]]; }
    // the whole page is one face or one deed, and what led to it lies small in its lower corner
    case "corner": { const w = 372, h = 420; return [...none(k - 1), [X + 26, Y + HH - h - 26, w, h], FULL]; }
    // the thing itself, laid over the picture it is in
    case "inset": return k === 1 ? [FULL, [X + 90, 960, WW - 180, 830]] : [...none(k - 2), FULL, [X + 40, 1330, 430, 500], [X + 300, 560, WW - 340, 740]];
    // the last page: white paper under the last panel
    case "below": return [...row(350, 3), under(350, k === n - 1 ? 260 : 0)];
    // nobody knows what comes: the live panel gets narrower each time, with black round it
    case "shrink": { const m = 44 * k, b = under(380); return [...row(380, 3), [b[0] + m, b[1] + m * 0.6, b[2] - 2 * m, b[3] - m * 1.6]]; }
    // small, small, HUGE
    case "splash": { const h = k === n - 1 && n > 2 ? 330 : 520; return [...row(h, 3), under(h)]; }
    case "strips": { const h = 400; if (k === 2) return [[X, Y, WW, h], [X, Y + h + g, WW, h], [X, Y + 2 * (h + g), WW, HH - 2 * (h + g)]]; return [...row(k > 2 ? 360 : h, 3), under(k > 2 ? 360 : h)]; }
    default: { const h = k > 1 ? 440 : 480; return [...row(h, 3), under(h)]; }
  }
}
