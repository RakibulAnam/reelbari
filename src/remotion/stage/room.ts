import type { P3 } from "../recipe/math";
import { FLOOR, W } from "./catalog";

/** Room units, exactly those of stage3d/space3.ts (repeated here because that file is not in the first download): x right, y up, z towards us, the eye at height EYE above the origin. */
export const METRE = 3.14;
const HORIZON = 400, F = 3000, D0 = 30, FAR_END = 60, EYE = ((FLOOR + 222 - HORIZON) / F) * D0;
/** the distance of the row whose floor is at this y */
const rowAt = (y: number): number => (F * EYE) / Math.max((F * EYE) / FAR_END, y - HORIZON);
/** a stage point (px) and its distance; d missing = the row of y */
export function roomAt(x: number, y: number, d = rowAt(y)): P3 { return [((x - W / 2) * d) / F, EYE - ((y - HORIZON) * d) / F, -d]; }
/** metres of the world block (origin on the ground in the middle of the play line) to room units */
export function fromMetres(p: P3): P3 { return [p[0] * METRE, p[1] * METRE, p[2] * METRE - D0]; }
/** A drawn page's ground ends at a fixed edge while a field goes on to the skyline: on a page a field lies flatter, so that its far end is still on the grass, and runs back at a slant, or whoever is at the far end would stand behind whoever is near. A room point as such a page shows it. */
export function onPage(p: P3): P3 { const d = -p[2]; if (d <= D0) return p; const y0 = HORIZON + (EYE * F) / d, y = FLOOR + 10 + 212 * (D0 / d) ** 1.5; return [p[0] + (400 * (1 - D0 / d) * d) / F, p[1] - ((y - y0) * d) / F, p[2]]; }
export function toStage(p: P3): { x: number; y: number; d: number } { const d = Math.max(1e-3, -p[2]); return { x: W / 2 + (p[0] * F) / d, y: HORIZON + ((EYE - p[1]) * F) / d, d }; }
