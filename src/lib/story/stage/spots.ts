import type { Build } from "../../../remotion/stage/design"; import type { Layout } from "../../../remotion/stage/catalog";
import { fromMetres, METRE, roomAt, toStage } from "../../../remotion/stage/room"; import { footprint } from "../../../remotion/stage/footprint";
import { beastRecipe } from "../../../remotion/recipe/species";
import { pieceId } from "../../studio/brief";
import type { Is, Mark, Rec, Told } from "../types";
/** Places for bodies (STORY 5.3). Metres across, 0 in the middle; the front row of the stage is where people act. */
export const ROW = 1610, BACK = 1462, /** on a roof they stand on it, not before it */ TOP = 1480, /** the far end of an open place */ FAR = 1330;
/** what somebody can stand on high above the ground, and hang from */
export const HIGH = /roof|\bledges?\b|cliff|balcony|parapet|chimney|treetop|wall-?top|battlement|scaffold|platform-edge|\brailings?\b|\bedge\b|\b(?:foot)?bridges?\b/;
export const WATERY = /\b(?:(?:flood|river|sea)?waters?|floods?|rivers?(?:bank|side)?|sea(?:s|side|shore)?|lakes?(?:side|shore)?|ponds?|waves?)\b/;
export const words = (id: string) => id.replace(/[-_]+/g, " ").trim();
export const px = (m: number, y = ROW) => Math.round(toStage(fromMetres([m, 0, roomAt(540, y)[2] / METRE + 30 / METRE])).x);
export const metres = (x: number, y = ROW) => roomAt(x, y)[0] / METRE;
/** half the room a body takes, metres */
export const half = (pose: string) => footprint(pose, 1.65).l;
/** how far off the middle people may stand before a page cuts them */
export const EDGE = 1.18;
export const MOB = /crowd|audience|spectator|people|fans|villagers|onlookers|passers|everyone|students|public/;
const animals = new Map<string, boolean>();
export const isAnimal = (id: string): boolean => { let b = animals.get(id); if (b === undefined) animals.set(id, (b = !!beastRecipe(words(id).split(" ").pop()!))); return b; };
/** a few who act together: two of them stand for people, animals are as many as the story tells, up to six; a crowd is part of the room */
export const teamOf = (id: string, rec: Rec): string[] | null => { const c = rec.cast.find((x) => x.id === id), n = c?.n ?? (c && MOB.test(id) ? 9 : 1); return n > 1 && (!MOB.test(id) || few(id, rec)) ? Array.from({ length: isAnimal(id) ? Math.min(6, n) : MOB.test(id) || rec.cast.length < 3 || n === 3 || /* (all the children of a town are more than two) */ n >= 5 && rec.cast.length < 5 ? Math.min(3, n) : 2 }, (_, k) => `${pieceId(id)}${k + 1}`) : null; };
export const isMob = (id: string, rec: Rec): boolean => { const c = rec.cast.find((x) => x.id === id); return !!c && MOB.test(id) && (c.n ?? 9) > 1 && !few(id, rec); };
/** three people who push a bus are three people, not a crowd that looks on */ const few = (id: string, rec: Rec): boolean => { const n = rec.cast.find((x) => x.id === id)?.n ?? 9; return n > 1 && (n < 5 || /* (the villagers come running: whoever arrives is seen arriving, in front, and was not there before) */ rec.start[id]?.pose === "gone") && rec.beats.some((b) => b.deeds.some((d) => d.who === id && !d.made && (/^(?:push|pull|lift|carry|dig)$/.test(d.do) || rec.start[id]?.pose === "gone" && /^(?:come|run|follow|go|climb)$/.test(d.do) || /^(?:push|pull|lift)$/.test(d.move?.path ?? "")))); };
/** somebody of such a group */
export const member = (id: string, rec: Rec) => rec.cast.some((c) => (c.n ?? 1) > 1 && teamOf(c.id, rec)?.includes(id));
/** what the set planner is asked for, and how many steps it has */
export const STAIRCASE = "wooden staircase", STEPS = 7;
export const isStairs = (id: string) => /stair|(?:^|-)steps$/.test(id);
/** a flight of steps from code, side on, low on the left: people stand on it, sit on it and go up it (moves.ts stepsOf knows its sizes) */
export const staircase = (id: string): Build => ({ id, what: STAIRCASE, use: "decor", size: [250, 119, 70], places: 0, parts: Array.from({ length: STEPS }, (_, i) => ({ shape: "box" as const, at: [(-0.5 + (i + 0.5) / STEPS) * 250, (i + 1) * 8.5, 35], size: [250 / STEPS, (i + 1) * 17, 70], color: i % 2 ? "#a9927a" : "#b79f86", finish: "wood" as const })) as Build["parts"] });
export type Seat = { at: string; x: number; y: number };
/** the seats of a piece, left to right */
export function seatsOf(l: Layout, piece: string, kind: "sit" | "lie"): Seat[] {
  return Object.entries(l.spots).filter(([n, s]) => n.startsWith(`${piece}.`) && s.kind === kind).map(([at, s]) => ({ at, x: metres(s.x, s.y), y: s.y })).sort((a, b) => a.x - b.x); }
export const pieceAt = (l: Layout, id: string | undefined) => (id ? l.placed.find((p) => p.id === pieceId(id)) : undefined);
export const middle = (l: Layout, id: string | undefined): number | undefined => { const p = pieceAt(l, id); return p ? metres(p.x + p.w / 2, BACK) : undefined; };
/** Who stands where in a place, all the time: people who deal with each other are neighbours; whoever has a seat keeps clear of it when they get up. */
export function homes(told: Told, place: string, who: readonly string[], range: [number, number] = [-0.95, 0.95]): Map<string, number> {
  const out = new Map<string, number>(), n = who.length; if (!n) return out; const [a, b] = range, gap = Math.min(0.98, (b - a) / Math.max(1, n - 1)), mid = (a + b) / 2;
  // the pair that has the most to do with each other stands in the middle
  const near = (x: string) => told.deeds.filter((d) => (d.who === x && who.includes(d.to ?? "")) || d.to === x).length, order = [...who].sort((x, y) => near(y) - near(x)), line: string[] = []; order.forEach((w, k) => (k % 2 ? line.push(w) : line.unshift(w))); void place;
  (n === 2 ? who : line).forEach((w, k) => out.set(w, mid + (k - (n - 1) / 2) * (n === 2 ? Math.min(1.15, gap * 1.2) : gap))); return out;
}
/** pushes people on one floor apart until nobody stands in anybody; who is fixed stays */
export function apart(l: { who: string; x: number; half: number; fixed?: boolean }[], range: [number, number]): Map<string, number> {
  const q = l.map((p) => ({ ...p })); for (let r = 0; r < 40; r++) { let moved = false; q.sort((a, b) => a.x - b.x); for (let i = 1; i < q.length; i++) { const a = q[i - 1], b = q[i], need = a.half + b.half + 0.08 - (b.x - a.x); if (need > 0.005) { moved = true; const ka = a.fixed ? 0 : b.fixed ? 1 : 0.5, kb = b.fixed ? 0 : a.fixed ? 1 : 0.5; a.x -= need * ka; b.x += need * kb; } } for (const p of q) if (!p.fixed) p.x = Math.max(range[0], Math.min(range[1], p.x)); if (!moved) break; } return new Map(q.map((p) => [p.who, p.x])); }
export type State = { a: Mark; b: Mark; v: Is & { place: string } };
