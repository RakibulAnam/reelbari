import { projectionOf } from "../../../remotion/stage/styles/registry";
import { FLOOR, frameOf, topOf, type Placed } from "../../../remotion/stage/catalog";
import type { LayKey } from "../../../remotion/stage/types";
import { ALOFT, OVERHEAD } from "../kinds"; import { GROUND } from "../repair";
import { BIN, CASES, NOOK, type Case } from "../../studio/pieces"; import { LOW_HOLLOW, TALL_HOLLOW } from "../reaches"; import { heightOf } from "../../studio/forms";
import type { Rec, Told } from "../types"; import { wornKindOf } from "../../../remotion/stage/worn";
import type { Scene } from "./scene";
import { BACK, metres, pieceAt, px, ROW, words } from "./spots";
/** Where a thing lies that nobody holds: on or in its piece, on the sill, on the wall, at the foot of something, on the floor where nobody stands. One place for each. */
/** what something lies in or on a shelf of is one of these, open from the start, unless somebody opens it in the story */
export const caseFor = (id: string): Case | undefined => CASES.find((c) => c.is.test(words(id)));
/** what somebody sits in: a wardrobe without shelves, a box whose rim they look over */ export const nookFor = (told: Told, id: string): string | undefined => { const tall = TALL_HOLLOW.test(id); return (tall || LOW_HOLLOW.test(id)) && Object.values(told.is).some((l) => l.some(({ v }) => v.of === id && v.rel === "in" && v.pose === "sit")) ? (tall ? NOOK : BIN) : undefined; };
/** the cases of a story that somebody's thing is in */
export const inCase = (rec: Rec, id: string): boolean => !!caseFor(id) && Object.values(rec.things).some((s) => new RegExp(`\\b(?:in|inside)\\s+(?:the\\s+)?${id}\\b`).test(s) || /shel|rack|bookcase/.test(id) && s.endsWith(` ${id}`));
export const caseOf = (p: Placed | undefined): Case | undefined => (p?.build ? CASES.find((c) => c.what === p.build!.what) : undefined);
/** how high the leaves over a bough are, seen in the row the tree stands in */
const boughOf = (S: Scene): number => (/^(?:lens|cards)$/.test(projectionOf(S.t.template)) ? /* (a tree with depth has its leaves higher) */ 900 : 640);
const FLAT = /^(?:dust|sand|soil|dirt|mud|ash|ashes|flour|earth)$|-spill$/;
const WALLED = /^(?:walls?|ceiling)$/, SILL = /(?:^|-)(?:window-?)?sill$|^window$/;
/** the wall between its doors, windows and boards, stage px */
const freeWall = (S: Scene): number => { const l = S.L.placed.filter((p) => p.def.row === "wall" || p.def.tall).map((p) => [p.x - 60, p.x + p.w + 60]); return [330, 540, 750, 200, 880].find((x) => l.every(([a, b]) => x < a || x > b) && !S.lays.some((q) => q.wall && Math.abs(Number(/^@(\d+)/.exec(q.at ?? "")?.[1] ?? -999) - x) < 150)) ?? 540; };
/** a free spot of the floor near x (metres): not under anybody's feet, not on another thing */
const freeFloor = (S: Scene, near: number, row: number): number => { const /* (an animal is as long as it is, a crocodile longer than high) */ long = (w: string) => (S.alive(w) ? S.t.things?.find((q) => q.id === w)?.height ?? 0 : 0) * 1.1, taken = [...S.mem.men].filter(([, m]) => m.loc.kind !== "off" && m.loc.kind !== "seat").flatMap(([w, m]) => (long(w) > 0.3 ? [-0.8, 0, 0.8].map((k) => m.loc.x + k * long(w)) : [m.loc.x])), things = S.lays.filter((l) => l.at?.startsWith("@")).map((l) => metres(Number(/^@(-?\d+)/.exec(l.at!)![1]), row)); const room = (x: number) => Math.min(0.42, ...taken.map((q) => Math.abs(q - x))) + Math.min(0.3, ...things.map((q) => Math.abs(q - x))); return [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.85, -0.85, 1.1, -1.1].map((d) => near + d).filter((x) => Math.abs(x) <= 1.25).sort((a, b) => room(b) - Math.abs(b - near) * 0.04 - room(a) + Math.abs(a - near) * 0.04)[0] ?? 0; };
/** the place of one lying thing, without its time; null: there is nothing here it could lie on */
export function layFor(S: Scene, thing: string, rel: string, of: string): Omit<LayKey, "t"> | null {
  const sill = SILL.test(of), p = pieceAt(S.L, of) ?? (sill ? S.L.placed.find((q) => q.def.row === "wall" && /window/.test(q.id)) : undefined), at = (x: number, row = ROW) => `@${px(x, row)},${row}`;
  // (what hovers over something is in the air there, higher than heads; so is what stays up by itself, as long as nothing lets it fall)
  if (/^(?:above|over)$/.test(rel) || OVERHEAD.test(of) && !/lamp|light/.test(thing) || ALOFT.test(words(thing)) && (GROUND.test(of) || !of) && !S.told.deeds.some((d) => d.who === thing && /^(?:fall|drop|slip)$/.test(d.do))) { const m = p ? metres(p.x + p.w / 2, ROW) : S.isOne(of) ? S.mem.men.get(of)?.loc.x : undefined; return { thing, at: at(Math.max(-0.9, Math.min(0.9, m ?? freeFloor(S, 0.3, ROW)))), lift: 860 }; }
  const same = (id: string) => S.lays.filter((l, i, all) => l.at === id && l.thing !== thing && all.findIndex((q) => q.thing === l.thing && q.at === id) === i).length;
  if (p && sill && p.def.row === "back") return { thing, at: p.id, lift: heightOf(p, "on") ?? 330, dx: [0, 90, -90][same(p.id) % 3] };
  if (p && sill) { const m = p.def.mark, bottom = p.def.wallY && !p.build ? FLOOR - p.def.wallY - 320 : m ? -(m.dy + m.h / 2) : 250; return { thing, at: p.id, wall: true, lift: Math.round(Math.max(120, bottom)), dx: [0, 90, -90][same(p.id) % 3] }; }
  if (!p && WALLED.test(of)) return { thing, at: at(metres(freeWall(S), ROW)), wall: true };
  // (in a tree it hangs from the bough people sit on, where it is seen)
  const bough = p?.kind === "tree" && /^(?:on|in)$/.test(rel) ? S.L.spots[`${p.id}.branch`] : undefined; if (p && bough) { const n = S.lays.filter((l, i, all) => l.at?.startsWith("@") && (l.lift ?? 0) >= 640 && l.thing !== thing && all.findIndex((q) => q.thing === l.thing) === i).length; return { thing, at: `@${Math.round(bough.x + [20, 110, -70][n % 3])},${BACK}`, lift: boughOf(S) }; }
  // (round the neck of a snowman, a statue, a scarecrow: before it, below its head)
  if (p && rel === "on" && /^(?:scarf|necklace|tie|medal)$/.test(wornKindOf(words(thing)) ?? "") && /snow-?man|statue|scarecrow|doll|idol|mannequin|dummy|figure|bust/.test(of)) return { thing, at: p.id, lift: Math.round((heightOf(p, "on") ?? 330) * 0.58) };
  if (p) {
    const c = caseOf(p), m = metres(p.x + p.w / 2, BACK), half = (metres(p.x + p.w, BACK) - metres(p.x, BACK)) / 2, n = same(p.id);
    if (rel === "under") return { thing, at: p.id, under: true, ...(n ? { dx: [0, 70, -70][n % 3] } : {}) };
    if (/^(?:beside|by|near|at|behind|before)$/.test(rel) && (rel !== "at" || !topOf(p) || /* (not on the roof) */ (heightOf(p, "on") ?? 0) > 430)) { const s = m > 0.2 ? -1 : 1; return { thing, at: rel === "before" ? at(freeFloor(S, m, ROW)) : at(Math.max(-1.3, Math.min(1.3, m + s * (half + (rel === "behind" ? 0.02 : 0.16)))), rel === "behind" ? 1440 : 1500) }; }
    if (c) { const f = frameOf(p.build!), out = p.x + p.w / 2 < 480 ? -1 : p.x + p.w / 2 > 600 ? 1 : 0, slots = [out * 18, out * -10 || 26, out ? 0 : -26]; return { thing, at: p.id, lift: Math.round(c.shelf * f.k), dx: Math.round(slots[n % 3] * f.k) }; }
    const k = Math.min(110, p.w * 0.24); return { thing, at: p.id, ...(n ? { dx: Math.round([0, k, -k, k * 1.8, -k * 1.8][n % 5]) } : {}) };
  }
  // on or beside another thing that lies there, or a person
  const base = S.drawn(of), on = base ? S.lays.filter((l) => l.thing === base && l.at).pop() : undefined, tall = (id: string) => (/* (dust is a flat patch) */ FLAT.test(id) ? 0.06 : S.t.things?.find((x) => x.id === id)?.height ?? 0.3) * 430;
  if (on && base !== thing) { const { t: _t, ...l } = on; return /^(?:on|in)$/.test(rel) ? { ...l, thing, lift: Math.round((l.lift ?? 0) + tall(base!) * (rel === "in" ? 0.7 : 0.95)) } : { ...l, thing, dx: (l.dx ?? 0) + 110 }; }
  if (S.mem.cars.has(of)) { const x = S.x(of) ?? 0.6; return /^(?:on|in)$/.test(rel) ? { thing, at: at(x, BACK), lift: 150 } : { thing, at: at(rel === "under" ? x : freeFloor(S, x > 0 ? x - 0.9 : x + 0.9, ROW), rel === "under" ? BACK + 60 : ROW) }; }
  const man = S.isOne(of) ? S.mem.men.get(S.who(of)[0]) : undefined; if (man && man.loc.kind !== "off") return { thing, at: at(man.loc.x + (man.loc.x > 0.9 ? -0.36 : 0.36)) };
  /* (what is as high as a house stands behind them all, to one side) */ if ((S.t.things?.find((x) => x.id === thing)?.height ?? 0) > 1.7) return { thing, at: at(0.75, 1390) };
  return GROUND.test(of) || !of ? { thing, at: at(freeFloor(S, 0.1, ROW)) } : { thing, at: at(freeFloor(S, 0.3, ROW)) };
}
