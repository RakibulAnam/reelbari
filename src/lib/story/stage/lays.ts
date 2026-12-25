import { projectionOf } from "../../../remotion/stage/styles/registry";
import type { Build } from "../../../remotion/stage/design";
import { FLOOR, frameOf, topOf, type Placed } from "../../../remotion/stage/catalog";
import type { LayKey } from "../../../remotion/stage/types";
import { GROUND } from "../repair";
import type { Rec } from "../types";
import type { Scene } from "./scene";
import { BACK, metres, pieceAt, px, ROW, words } from "./spots";

/**
 * Where a thing lies that nobody holds: on its piece, in the open compartment of a cupboard, on the sill, on the wall, at the foot of
 * something, on the floor where nobody stands. One place for each: things of one sentence lie beside each other.
 */
type P = Build["parts"][number];
const box = (at: [number, number, number], size: [number, number, number], color: string, more: Partial<P> = {}): P => ({ shape: "box", at, size, color, finish: "wood", ...more }) as P;
/** a case that is open, so that what is in it is seen: its shelf or drawer for things, cm over the floor */
type Case = { what: string; is: RegExp; shelf: number; at?: number; build: (id: string) => Build };
const cupboard = (what: string, w: number, h: number, body: string, dark: string, boards: number[], door: boolean) => (id: string): Build => ({ id, what, use: "decor", size: [w + (door ? 64 : 0), h, 48], places: 0, parts: [box([0, h / 2, 3], [w, h, 6], dark), ...[-1, 1].map((s) => box([s * (w / 2 - 3), h / 2, 22], [6, h, 44], body)), box([0, h - 3, 22], [w, 6, 44], body), box([0, 5, 22], [w, 10, 44], body), ...boards.map((y) => box([0, y, 20], [w - 12, 4, 38], body)), ...(door ? [box([-w / 2 - 16, h / 2, 46], [32, h - 8, 4], body), box([-w / 2 - 28, h / 2, 48.4], [3, 18, 2], "#d8c9a8")] : [])] });
export const CASES: Case[] = [
  { what: "open fridge with shelves", is: /\b(?:fridge|refrigerator|freezer)$/, shelf: 98, build: cupboard("open fridge with shelves", 74, 168, "#e4ebee", "#b9c8cf", [52, 96, 132], true) },
  { what: "open chest of drawers", is: /\b(?:drawers?|dresser|chest of drawers)$/, shelf: 62, build: (id) => ({ id, what: "open chest of drawers", use: "decor", size: [92, 88, 70], places: 0, parts: [box([0, 42, 20], [88, 84, 40], "#a9713f"), box([0, 86, 20], [92, 5, 44], "#8a5a34"), box([0, 18, 41], [78, 24, 3], "#b98050"), box([0, 44, 41], [78, 20, 3], "#b98050"), box([0, 68, 41], [78, 20, 1.5], "#4b3020"), box([0, 59, 54], [74, 3, 28], "#7a4d2b"), box([0, 63, 68], [78, 12, 3], "#b98050"), box([0, 63, 70], [12, 3, 2], "#e3c98f")] }) },
  { what: "open cupboard with shelves", is: /\b(?:cupboard|wardrobe|almirah|almari|closet|cabinet|locker|showcase|safe)$/, shelf: 99, build: cupboard("open cupboard with shelves", 98, 172, "#9a6538", "#5d3b20", [54, 97, 136], true) },
  { what: "wooden shelf with boards", is: /\b(?:shelf|shelves|bookshelf|bookcase|rack)$/, shelf: 99, build: cupboard("wooden shelf with boards", 112, 160, "#a87042", "#7d5330", [54, 97, 130], false) },
  { what: "open box", is: /\b(?:box|crate|carton|chest|trunk)$/, shelf: 27, build: (id) => ({ id, what: "open box", use: "decor", size: [92, 36, 44], places: 0, parts: [box([0, 16, 3], [60, 32, 3], "#a87b4d"), box([0, 25, 20], [56, 3, 34], "#5f4128"), ...[-1, 1].map((s) => box([s * 30, 16, 20], [3, 32, 38], "#b98a58")), box([0, 14, 39], [62, 28, 3], "#c69763"), ...[-1, 1].map((s) => box([s * 38, 33, 20], [18, 2.4, 36], "#cfa371", { tilt: s * 22 }))] }) },
];
/** what something lies in or on a shelf of is one of these, open from the start, unless somebody opens it in the story */
export const caseFor = (id: string): Case | undefined => CASES.find((c) => c.is.test(words(id)));
/** the cases of a story that somebody's thing is in */
export const inCase = (rec: Rec, id: string): boolean => !!caseFor(id) && Object.values(rec.things).some((s) => new RegExp(`\\b(?:in|inside)\\s+(?:the\\s+)?${id}\\b`).test(s) || /shel|rack|bookcase/.test(id) && s.endsWith(` ${id}`));
export const caseOf = (p: Placed | undefined): Case | undefined => (p?.build ? CASES.find((c) => c.what === p.build!.what) : undefined);

/** how high the leaves over a bough are, seen in the row the tree stands in */
const boughOf = (S: Scene): number => (/^(?:lens|cards)$/.test(projectionOf(S.t.template)) ? /* (a tree with depth has its leaves higher) */ 900 : 640);
const WALLED = /^(?:walls?|ceiling)$/, SILL = /(?:^|-)(?:window-?)?sill$|^window$/;
/** the wall between its doors, windows and boards, stage px */
const freeWall = (S: Scene): number => { const l = S.L.placed.filter((p) => p.def.row === "wall" || p.def.tall).map((p) => [p.x - 60, p.x + p.w + 60]); return [330, 540, 750, 200, 880].find((x) => l.every(([a, b]) => x < a || x > b) && !S.lays.some((q) => q.wall && Math.abs(Number(/^@(\d+)/.exec(q.at ?? "")?.[1] ?? -999) - x) < 150)) ?? 540; };
/** a free spot of the floor near x (metres): not under anybody's feet, not on another thing */
const freeFloor = (S: Scene, near: number, row: number): number => { const taken = [...S.mem.men.values()].filter((m) => m.loc.kind !== "off" && (m.loc.kind !== "seat")).map((m) => m.loc.x), things = S.lays.filter((l) => l.at?.startsWith("@")).map((l) => metres(Number(/^@(-?\d+)/.exec(l.at!)![1]), row)); const room = (x: number) => Math.min(0.42, ...taken.map((q) => Math.abs(q - x))) + Math.min(0.3, ...things.map((q) => Math.abs(q - x))); return [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.85, -0.85, 1.1, -1.1].map((d) => near + d).filter((x) => Math.abs(x) <= 1.25).sort((a, b) => room(b) - Math.abs(b - near) * 0.04 - room(a) + Math.abs(a - near) * 0.04)[0] ?? 0; };

/** the place of one lying thing, without its time; null: there is nothing here it could lie on */
export function layFor(S: Scene, thing: string, rel: string, of: string): Omit<LayKey, "t"> | null {
  const sill = SILL.test(of), p = pieceAt(S.L, of) ?? (sill ? S.L.placed.find((q) => q.def.row === "wall" && /window/.test(q.id)) : undefined), at = (x: number, row = ROW) => `@${px(x, row)},${row}`;
  const same = (id: string) => S.lays.filter((l, i, all) => l.at === id && l.thing !== thing && all.findIndex((q) => q.thing === l.thing && q.at === id) === i).length;
  if (p && sill) { const m = p.def.mark, bottom = p.def.wallY && !p.build ? FLOOR - p.def.wallY - 320 : m ? -(m.dy + m.h / 2) : 250; return { thing, at: p.id, wall: true, lift: Math.round(Math.max(120, bottom)), dx: [0, 90, -90][same(p.id) % 3] }; }
  if (!p && WALLED.test(of)) return { thing, at: at(metres(freeWall(S), ROW)), wall: true };
  // (in a tree it hangs from the bough people sit on, where it is seen)
  const bough = p?.kind === "tree" && /^(?:on|in)$/.test(rel) ? S.L.spots[`${p.id}.branch`] : undefined; if (p && bough) { const n = S.lays.filter((l, i, all) => l.at?.startsWith("@") && (l.lift ?? 0) >= 640 && l.thing !== thing && all.findIndex((q) => q.thing === l.thing) === i).length; return { thing, at: `@${Math.round(bough.x + [20, 110, -70][n % 3])},${BACK}`, lift: boughOf(S) }; }
  if (p) {
    const c = caseOf(p), m = metres(p.x + p.w / 2, BACK), half = (metres(p.x + p.w, BACK) - metres(p.x, BACK)) / 2, n = same(p.id);
    if (rel === "under") return { thing, at: p.id, under: true, ...(n ? { dx: [0, 70, -70][n % 3] } : {}) };
    if (/^(?:beside|by|near|at|behind|before)$/.test(rel) && (rel !== "at" || !topOf(p))) { const s = m > 0.2 ? -1 : 1; return { thing, at: rel === "before" ? at(freeFloor(S, m, ROW)) : at(Math.max(-1.3, Math.min(1.3, m + s * (half + (rel === "behind" ? 0.02 : 0.16)))), rel === "behind" ? 1440 : 1500) }; }
    if (c) { const f = frameOf(p.build!), out = p.x + p.w / 2 < 480 ? -1 : p.x + p.w / 2 > 600 ? 1 : 0, slots = [out * 18, out * -10 || 26, out ? 0 : -26]; return { thing, at: p.id, lift: Math.round(c.shelf * f.k), dx: Math.round(slots[n % 3] * f.k) }; }
    const k = Math.min(110, p.w * 0.24); return { thing, at: p.id, ...(n ? { dx: Math.round([0, k, -k, k * 1.8, -k * 1.8][n % 5]) } : {}) };
  }
  // on or beside another thing that lies there, or a person
  const base = S.drawn(of), on = base ? S.lays.filter((l) => l.thing === base && l.at).pop() : undefined, tall = (id: string) => (S.t.things?.find((x) => x.id === id)?.height ?? 0.3) * 430;
  if (on && base !== thing) { const { t: _t, ...l } = on; return /^(?:on|in)$/.test(rel) ? { ...l, thing, lift: Math.round((l.lift ?? 0) + tall(base!) * (rel === "in" ? 0.7 : 0.95)) } : { ...l, thing, dx: (l.dx ?? 0) + 110 }; }
  if (S.mem.cars.has(of)) { const x = S.x(of) ?? 0.6; return /^(?:on|in)$/.test(rel) ? { thing, at: at(x, BACK), lift: 150 } : { thing, at: at(rel === "under" ? x : freeFloor(S, x > 0 ? x - 0.9 : x + 0.9, ROW), rel === "under" ? BACK + 60 : ROW) }; }
  const man = S.isOne(of) ? S.mem.men.get(S.who(of)[0]) : undefined; if (man && man.loc.kind !== "off") return { thing, at: at(man.loc.x + (man.loc.x > 0.9 ? -0.36 : 0.36)) };
  return GROUND.test(of) || !of ? { thing, at: at(freeFloor(S, 0.1, ROW)) } : { thing, at: at(freeFloor(S, 0.3, ROW)) };
}
