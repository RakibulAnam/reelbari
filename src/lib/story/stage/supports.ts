import type { Build } from "../../../remotion/stage/design";
import type { ActorKey, Bind } from "../../../remotion/stage/types";
import type { Is, Told } from "../types";
import type { Loc, Scene } from "./scene";
import { BACK, metres, pieceAt, px, ROW } from "./spots";

/**
 * WHAT CARRIES A BODY (STORY 5.3). One question for every piece: which postures fit on it, and where, read from the piece as it is
 * drawn (catalog.ts gives every piece with a top the hidden places `.top`, `.lie2`, `.branch`). What stands in no set, a ladder, a
 * rope, a branch to hang from, is a surface of the world: `hold.<id>`, there from the first picture of the place to the last.
 */
type P = Build["parts"][number];
const box = (at: [number, number, number], size: [number, number, number], color: string, finish: P["finish"] = "plain"): P => ({ shape: "box", at, size, color, finish });
/** pieces nobody has to design: asked for by these words, made here */
export const LOW_WALL = "low brick wall", FOOTBRIDGE = "small stone footbridge", /** what was spilt lies flat on the floor: one slips on it */ PUDDLE = "puddle on the floor";
export const isPuddle = (id: string) => /(?:^|-)(?:puddle|spill|slick|wet-(?:floor|patch|spot))$/.test(id);
export const puddle = (id: string): Build => { const c = /oil|slick/.test(id) ? "#4a4438" : /milk/.test(id) ? "#f2efe6" : /tea|coffee/.test(id) ? "#9a6a3c" : "#8fc4dd", flat = (x: number, z: number, w: number, d: number, y: number, color: string): P => ({ shape: "cyl", at: [x, y, z], size: [w, 3, d], color, finish: "glass" }); return { id, what: PUDDLE, use: "decor", size: [240, 8, 110], places: 0, parts: [flat(0, 50, 220, 96, 2, c), flat(-70, 70, 100, 60, 3, c), flat(80, 34, 90, 56, 3, c), flat(-20, 46, 90, 30, 5, "#ffffff")] as P[] }; };
export const isLowWall = (id: string) => /(?:^|-)(?:walls?|fence|railings?|parapet)$/.test(id), isBridge = (id: string) => /(?:^|-)(?:foot)?bridge$/.test(id);
export const lowWall = (id: string): Build => ({ id, what: LOW_WALL, use: "seat", size: [250, 78, 36], places: 2, seatHeight: 78, parts: [box([0, 36, 18], [244, 72, 32], "#b56a4c"), ...[14, 38, 60].flatMap((y, j) => [-88, -30, 28, 86].map((x) => box([x + (j % 2 ? 26 : 0) - 10, y, 34.4], [46, 14, 1.6], j % 2 ? "#a55b40" : "#c47a5a"))), box([0, 75, 18], [250, 6, 36], "#d8cbb4")] as P[] });
export const footbridge = (id: string): Build => ({ id, what: FOOTBRIDGE, use: "decor", size: [330, 92, 70], places: 0, parts: [box([-125, 40, 35], [80, 80, 70], "#a79d8e"), box([125, 40, 35], [80, 80, 70], "#a79d8e"), box([0, 24, 20], [170, 48, 10], "#4a6f80"), box([0, 70, 35], [330, 22, 70], "#b9af9f"), box([0, 88, 35], [330, 8, 70], "#d2c9ba")] as P[] });

/** a wall, a railing or a bridge that people only sit or stand on is a piece of the set; one that somebody hangs from or leaps off is high ground (world.ts) */
export function lowHere(told: { is: Record<string, { v: Is & { place: string } }[]> }, place: string, id: string): boolean {
  if (!isLowWall(id) && !isBridge(id)) return false; const all = Object.values(told.is).flatMap((l) => l.filter((s) => s.v.place === place).map((s) => s.v)); return !all.some((v) => /^(?:hang|fly)$/.test(v.pose)) && all.some((v) => v.of === id && (v.rel === "on" || v.rel === "behind" && isLowWall(id)) && v.pose !== "gone");
}
/** what is held on to and stands in no set */
export const isLadder = (id: string) => /(?:^|-)(?:step-?)?ladder$/.test(id), isRope = (id: string) => /(?:^|-)(?:rope|vine|cable|wire|chain)$/.test(id), isLimb = (id: string) => /(?:^|-)(?:branch|branches|limb|bough)$/.test(id), isTree = (id: string) => /(?:^|-)(?:tree|palm|banyan)$/.test(id);
/** a bar over their head: hands go round it as round a branch */
export const isBar = (id: string) => /(?:^|-)(?:bar|beam|rod|rail|swing|grille?|rack|hook|frame|crossbar|goalpost)$/.test(id);
/** every state of this place that needs such a hold, over the whole reel */
export function holdsOf(told: { is: Record<string, { v: Is & { place: string } }[]> }, place: string): Map<string, "ladder" | "rope" | "limb"> {
  const out = new Map<string, "ladder" | "rope" | "limb">(); for (const l of Object.values(told.is)) for (const { v } of l) if (v.of && v.place === place) { if (isLadder(v.of) && !/^(?:beside|behind|before|at|under)$/.test(v.rel ?? "")) out.set(v.of, "ladder"); else if (isRope(v.of) && /^(?:hang|climb)$/.test(v.pose)) out.set(v.of, "rope"); else if (v.pose === "hang" && (isLimb(v.of) || isTree(v.of) || isBar(v.of))) out.set(v.of, "limb"); } return out;
}
/** where the holds of a place are, metres across: clear of the middle, one on each side */
export const LADDER_TOP = 2.05, LIMB_UP = 2.62;
export const holdX = (S: Scene, id: string): number | undefined => { const l = [...holdsOf(S.told, S.place)], k = l.findIndex(([q]) => q === id); if (k < 0) return undefined; if (l[k][1] === "limb" && pieceAt(S.L, id)) { const p = pieceAt(S.L, id)!, m = metres(p.x + p.w / 2, BACK); return m > 0 ? m - 0.95 : m + 0.95; } return k % 2 ? -0.75 : 0.75; };
export function holdSurfaces(S: Scene) {
  return [...holdsOf(S.told, S.place)].map(([id, kind]) => { const x = holdX(S, id)!; return kind === "ladder" ? { id: `hold.${id}`, kind: "wall" as const, mat: "ladder", grip: 0.8, from: [x - 0.42, 0] as [number, number], to: [x, LADDER_TOP] as [number, number], dir: 1 as const } : kind === "rope" ? { id: `hold.${id}`, kind: "rope" as const, mat: "rope", grip: 0.8, A: 0.06, from: [x, 0.35] as [number, number], to: [x + 0.01, 7] as [number, number], dir: 1 as const } : { id: `hold.${id}`, kind: "flat" as const, mat: isBar(id) ? "bar" : "bark", grip: 0.8, from: [x - 0.75, LIMB_UP] as [number, number], to: [x + 0.75, LIMB_UP] as [number, number], edges: "end" as const }; });
}

/** the trunk of a tree somebody climbs, where the picture has it: the tree draws it, the body only needs to know */
export const trunks = (S: Scene) => S.L.placed.filter((p) => p.kind === "tree" && Object.values(S.told.is).some((l) => l.some(({ v }) => v.place === S.place && v.pose === "climb" && !!v.of && pieceAt(S.L, v.of) === p))).map((p) => { const x = trunkX(p); return { id: `piece.${p.id}`, kind: "wall" as const, mat: "bark", grip: 0.8, from: [x, 0] as [number, number], to: [x, 5] as [number, number], dir: 1 as const }; });
export const trunkX = (p: { x: number; w: number }) => metres(p.x + p.w / 2 - 34, BACK);
/** made to sit or lie on: its own place comes before its top */
const isSeat = (p: { kind: string; build?: Build }) => (p.build ? /^(?:seat|bed)$/.test(p.build.use) : /^(?:bench|chair|bed|sofa)$/.test(p.kind));
/** the place on a piece for a body in this posture; null: nothing there carries them */
export function perch(S: Scene, who: string, is: Is, from: Loc | undefined): Loc | null {
  if (!is.of || S.isOne(is.of) || !/^(?:on|in|at|undefined)$/.test(`${is.rel}`)) return null;
  const hold = holdsOf(S.told, S.place).get(is.of); if (hold && !(hold === "limb" && is.pose !== "hang")) { const x = holdX(S, is.of)!, at = hold === "ladder" ? x - 0.42 : hold === "limb" ? x - 0.95 : x - 0.1; return { kind: "hold", x: at, at: S.floor(at, false), of: is.of }; }
  /* (a platform is ground: its top is where its roof ends) */ if (/(?:^|-)(?:platform|pavement|footpath|sidewalk|kerb)$/.test(is.of)) return null;
  const p = pieceAt(S.L, is.of); if (!p) return null; if (is.pose === "climb") { const x = p.kind === "tree" ? trunkX(p) - 0.25 : metres(p.x, BACK) - 0.2; return { kind: "hold", x, at: S.floor(x, false), of: `piece.${p.id}` }; }
  if (is.rel === "at") return null; const spots = S.L.spots, taken = (at: string) => [...S.mem.men.values()].some((m) => m.who !== who && m.loc.kind !== "off" && m.loc.at === at);
  const names = is.rel === "in" ? (/^(?:stand|crouch|kneel)$/.test(is.pose) ? ["in"] : []) : S.alive(who) ? ["branch", "branch2", ...(isSeat(p) ? [is.pose === "lie" ? "lie" : "sit"] : []), "top"] : is.pose === "lie" ? ["lie2", ...(isSeat(p) ? [] : ["top"])] : /^(?:sit|stand|kneel|crouch|crawl)$/.test(is.pose) ? ["branch", "branch2", ...(is.pose === "sit" ? ["edge"] : []), ...(is.pose === "sit" && isSeat(p) ? [] : ["top"])] : [];
  const at = names.map((n) => `${p.id}.${n}`).find((n) => spots[n] && !taken(n)); return !at ? null : from?.at === at ? from : { kind: "seat", x: metres(spots[at].x, BACK), at, of: p.id };
}
/** too big to be a thing that lies about */
export const BULKY = /\b(?:almirah|almari|wardrobe|cupboard|cabinet|shelf|shelves|bookcase|fridge|table|desk|bed|sofa|couch|bench|chair|stool|tank|stove|oven|counter|stall|cart|crates?|ladder|stairs?|steps|tree|door|window|gate|wall|fence|pole|post|pillar|well|statue|piano|barrel|drum|haystack|rock|boulder|log|puddle)$/;
/** what has a body on it, in it or under it at some moment of the record, or carries things and is too big for a thing itself */
export function supportsOf(rec: { cast: { id: string }[]; places: { has: string[] }[]; things: Record<string, string>; start: Record<string, Is>; beats: { deeds: { who: string; end?: Is; then?: Record<string, Is | string> }[] }[] }): Set<string> {
  const cast = new Set(rec.cast.map((c) => c.id)), out = new Set<string>(), see = (v: Is | string | undefined) => { if (v && typeof v !== "string" && v.rel === "under" && v.of && v.of in rec.things && !BULKY.test(v.of.replace(/-/g, " "))) return; if (v && typeof v !== "string" && v.of && !cast.has(v.of) && /^(?:on|in|under)$/.test(v.rel ?? "") && v.pose !== "gone") out.add(v.of); };
  Object.values(rec.start).forEach(see); for (const b of rec.beats) for (const d of b.deeds) { if (cast.has(d.who)) see(d.end); Object.entries(d.then ?? {}).forEach(([w, v]) => { if (cast.has(w)) see(v); }); }
  for (const id of Object.keys(rec.things)) if (BULKY.test(id.replace(/-/g, " ")) && !/\bhands?$/.test(rec.things[id])) out.add(id); return out;
}
/** what is spread on the floor to lie or sit on */
export const CLOTH = "blanket spread on the floor", isCloth = (id: string) => /(?:^|-)(?:blanket|quilt|mat|rug|carpet|towel|sheet|mattress|kantha|sacking|newspaper)$/.test(id);
export const cloth = (id: string): Build => { const h = /mattress/.test(id) ? 14 : 5, c = /mat$|sacking/.test(id) ? "#c8a86a" : /towel|sheet|newspaper/.test(id) ? "#e8e4d8" : "#b5544a"; return { id, what: CLOTH, use: "decor", size: [130, h, 80], places: 0, parts: [box([0, h / 2, 45], [126, h, 78], c), ...[-48, 48].map((x) => box([x, h + 0.6, 45], [9, 1.4, 76], "#f0dcb0"))] as P[] }; };
/** a full sack, a heap of clothes, hay, cushions: soft, knee high, somebody lies or sits on it */
export const HEAP = "soft heap knee high", isHeap = (id: string) => /(?:^|-)(?:sacks?|heap|pile|bales?|haystack|hay|cushions)$/.test(id);
export const heap = (id: string): Build => { const c = /hay|straw/.test(id) ? ["#d9b24c", "#c99f3c"] : /cloth|laundry|cushion|pillow/.test(id) ? ["#e4dcc8", "#6d93b8"] : ["#cdb184", "#b99a6b"]; return { id, what: HEAP, use: "decor", size: [150, 46, 70], places: 0, parts: [{ ...box([-36, 14, 36], [74, 28, 66], c[0]), round: 0.45 }, { ...box([37, 14, 36], [74, 28, 66], c[1]), round: 0.45 }, { ...box([0, 34, 36], [118, 24, 60], c[0]), round: 0.45 }] as P[] }; };
/** hay where a cart stands: it is loaded on that cart, two big wheels and the shafts ahead, and whoever is on the hay is up there */
export const HAY_CART = "cart loaded high with hay", isCart = (id: string) => /(?:^|-)(?:cart|wagon|barrow)$/.test(id);
export const onCart = (told: Told, has: readonly string[], id: string): boolean => /(?:^|-)(?:hay|straw|haystack|bales?)$/.test(id) && has.some(isCart) && !(told.lies[id] ?? []).some((l) => l.v.of && !isCart(l.v.of));
export const hayCart = (id: string): Build => { const w = "#8a5a34", d = "#5f3b22", disc = (x: number, z: number): P[] => [{ shape: "ball", at: [x, 38, z], size: [76, 76, 5], color: d, finish: "plain" }, { shape: "ball", at: [x, 38, z + 2], size: [60, 60, 5], color: "#c79a62", finish: "plain" }, { shape: "ball", at: [x, 38, z + 4], size: [16, 16, 6], color: d, finish: "plain" }] as P[]; return { id, what: HAY_CART, use: "decor", size: [230, 104, 84], places: 0, parts: [box([25, 58, 42], [170, 8, 74], w), box([25, 66, 78], [170, 8, 4], d), box([-88, 56, 20], [70, 5, 5], d), box([-88, 56, 66], [70, 5, 5], d), box([-121, 56, 43], [6, 6, 60], d), { ...box([62, 76, 42], [86, 32, 72], "#c99f3c"), round: 0.45 }, { ...box([-12, 76, 42], [82, 32, 72], "#d9b24c"), round: 0.45 }, { ...box([26, 94, 42], [124, 20, 62], "#e0bd5a"), round: 0.45 }, ...disc(25, 84)] as P[] }; };
export const isUp = (l: Loc) => l.kind === "seat" && /\.(?:top|branch2?|lie2|edge)$/.test(l.at);
/** the foot of it: where they stand before they climb up, and where they come down to */
export const footOf = (S: Scene, l: Loc, from: number): string => S.floor(Math.max(-1.35, Math.min(1.35, l.x + (from < l.x ? -0.3 : 0.3))), false, ROW - 60);
void px;

/**
 * Whoever is on somebody is held by them for as long as the record says so, from the first picture on: two carry them on their
 * shoulders, one has them on the back, or across the arms when they were picked up; on an animal they sit astride.
 */
export function carriedOnes(S: Scene) {
  for (const [id, l] of Object.entries(S.told.is)) for (const s of l) {
    const { of } = s.v, a = Math.max(0, S.at(s.a)), b = S.at(s.b); if (s.v.rel !== "on" || !of || s.v.place !== S.place || a >= S.sec || b <= 0.05 || !S.isOne(of)) continue; const who = S.who(id)[0], by = S.who(of);
    if (!who || !S.keys[who] || !by.some((w) => S.keys[w]) || S.binds.some((q) => q.on === who || q.who?.includes(who))) continue; const t = S.T(a), d = b >= S.sec - 0.05 ? /* (nobody is set down in the last picture) */ 1.4 - t : S.T(b) - t;
    if (S.alive(by[0])) { S.binds.push({ kind: "ride", who: [who], on: by[0], t, d } as Bind); continue; }
    const rides = s.v.pose === "ride", got = S.told.deeds.find((q) => /^(?:carry|lift|pull|hold)$/.test(q.do) && q.to === id && S.at(q.at) <= a + 0.6 && S.who(q.who).some((w) => by.includes(w)));
    S.binds.push({ kind: "carry_person", who: by.filter((w) => S.keys[w]), on: who, t, d, grapple: by.length > 1 || /shoulder/.test(`${got?.how} ${got?.part}`) ? "shoulder_ride" : got && !rides && got.part !== "back" ? "cradle_carry" : "piggyback" } as Bind);
  }
}
/** Dancing goes to the beat: every half second another figure, a step to the side and back, a turn now and then. */
export function danceOn(S: Scene, who: string, s: number) {
  const m = S.mem.men.get(who); if (!m) return; const last = S.told.deeds.map((d) => (S.who(d.who).includes(who) && d.do !== "dance" ? S.at(d.at) : 1e9)).filter((q) => q > s + 0.4), end = Math.min(S.sec - 0.05, ...last), floor = m.loc.kind === "floor", x0 = m.loc.x, FIG = ["cheer", "clap", "holdUp", "wave"], room = floor ? Math.min(0.2, ...[...S.mem.men.values()].filter((q) => q.who !== who && q.loc.kind !== "off").map((q) => Math.max(0, Math.abs(q.loc.x - x0) - 0.62))) : 0;
  let k = 0; for (let t = s; t < end - 0.2 && k < 24; t += 0.5, k++) { const x = x0 + (k % 2 ? 1 : -1) * room * (k % 4 < 2 ? 1 : 0.6); S.key(who, t, { pose: S.pose(who, FIG[k % 4]), ...(k % 4 === 3 ? { face: (k % 8 === 3 ? -m.face : m.face) as 1 | -1 } : {}), ...(room > 0.04 ? { at: S.floor(x, false, m.loc.row), walk: true } : {}) } as ActorKey); }
  if (end < S.sec - 0.3 && k) S.key(who, end, { pose: S.pose(who), face: m.face, ...(floor ? { at: m.loc.at, walk: true } : {}) } as ActorKey);
}

/** how many are under a piece at one time or another */
export const underOf = (told: Told, place: string, of: string, many: (id: string) => number): number => Object.entries(told.is).reduce((n, [w, l]) => n + (l.some(({ v }) => v.place === place && v.rel === "under" && v.of === of && v.pose !== "stand" && v.pose !== "lie") ? many(w) : 0), 0);
