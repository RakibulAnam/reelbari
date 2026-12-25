import type { Build } from "../../../remotion/stage/design";
import { isArea } from "../kinds"; import { ANIMAL, GROUND, VEHICLE } from "../repair";
import type { Rec, Rel, Told } from "../types";
import { ofGame } from "./contest";
import { FORM_PIECES, FORMS, LEGGED_BED, SMALL_TABLE, smallTable, TABLE_ROW, tableRow, TALL_WALL } from "../../studio/forms";
import { carriers, junk, partOf, whereOf } from "../relations";
import { caseFor } from "./lays";
import { BULKY, isHeap, onCart, isCloth, supportsOf, underOf, isTree, holdsOf, isPuddle, isBridge, isLimb, lowHere } from "./supports";
import { CASES, CLOTH, cloth, HAY_CART, hayCart, HEAP, heap, FOOTBRIDGE, PUDDLE, puddle, LOW_WALL, lowWall, footbridge } from "../../studio/pieces";
import { HIGH, isMob, isStairs, member, STAIRCASE, staircase, words } from "./spots";
/** what a place must have, and what each piece must offer: the set planner places it or answers with a stand-in that offers the same */
export type Offer = "sit" | "lie" | "stand" | "under" | "behind" | "hang" | "open" | "hold" | "climb" | "ride";
export type Need = { place: string; id: string; what: string; offers: Offer[]; /** ways it is used */ rel: Rel[]; /** how often the story touches it */ n: number };
/** things that sit many are a bench here: the row of seats itself is part of the hall */
const ROW = /bleacher|stand|tribune|pew|audience|front-row|seats/;
/** parts of the ground, the air and the light are no furniture */
const NONE = /^(?:window-?light|light|lamp-?light|sky|sun|moon|cloud|rain|river|sea|edge|gap|wall|walls|ceiling|roofs?|dam|bank|people|crowd)s?$/;

/** a part of somebody is no furniture either */
export const BODY = /(?:^|-)(?:eye|mouth|hand|face|head|arm|leg|foot|finger|lap|shoulder|back|neck|chest|hair)s?$/;
/** water by its own word: neither a seat nor a driver nor a microwave */
const WET = /(?:^|-)(?:flood-?|river-?|sea-?)?(?:waters?|flood|river|sea|lake|pond|waves?)$/;

/** Every place with what the record touches in it, the most used first. Roofs, ledges, water and vehicles are built by the compiler itself. */
export function needs(told: Told, rec: Rec): Need[] {
  const out = new Map<string, Need>(), cast = new Set(rec.cast.map((c) => c.id)), held = new Set(told.holds.map((h) => h.v.thing)), /* (a thing that lies on something, or that hands use, is a thing and no furniture) */ own = new Set([...Object.keys(rec.things), ...Object.keys(told.lies)].filter((id) => rec.things[id] !== "in place" || told.holds.some((h) => h.v.thing === id)).filter((id) => !(BULKY.test(words(id)) && !held.has(id))).filter((id) => /* (a stone that lies on the bench with coins under it stays a thing) */ (told.lies[id] ?? []).some((l) => rec.places.some((p) => p.has.includes(l.v.of))) && !supportsOf(rec).has(id) || !Object.values(told.lies).some((l) => l.some((x) => x.v.of === id)) && !Object.values(told.is).some((l) => l.some((x) => x.v.of === id && !["", "beside", "at", "near"].includes(x.v.rel ?? "")))));
  /* (a wall somebody sits on is a low one; a ladder, a rope are holds of the world: supports.ts) */ const holds = new Map(rec.places.map((p) => [p.id, holdsOf(told, p.id)]));
  /* (what is in a cupboard, a drawer, a box is seen in it: it stands open, unless it is opened in the story) */ const shown = new Set(Object.values(told.lies).flat().filter((l) => (l.v.rel === "in" || /shel|rack|bookcase/.test(l.v.of)) && caseFor(l.v.of) && !told.deeds.some((d) => d.do === "open" && (d.to === l.v.of || d.with === l.v.of))).map((l) => l.v.of));
  /* (a place called by its one piece: the shelf the roll falls off) */ const itself = (id: string) => BULKY.test(words(id)) && Object.values(told.lies).some((l) => l.some((x) => x.v.of === id && /^(?:on|in)$/.test(x.v.rel)));
  /* (water an animal drinks from is before its nose, wherever the river of the place runs) */ const drunk = (id: string) => told.deeds.some((d) => /^(?:drink|eat)$/.test(d.do) && [d.to, d.with].includes(id) && (!!rec.cast.find((c) => c.id === d.who)?.living || ANIMAL.test(words(d.who))));
  const add = (place: string, id: string | undefined, offer: Offer | undefined, rel?: Rel) => {
    if (id && /^(?:ladder|rope)$/.test(holds.get(place)?.get(id) ?? "")) return; if (!id || junk(id) || partOf(id, rec)) return; { const w = whereOf(rec.things[id], rec); if (w && !w.who && /^(?:on|in)$/.test(w.rel) && w.of !== id && /(?:^|-)(?:table|desk|counter|shelf|stove)$/.test(w.of) && (!offer || offer === "hold")) return; } /* (a board, a lamp on the table lies there: it is no piece on the floor) */ const out0 = /(?:^|-)walls?$/.test(id) && !rec.places.find((p) => p.id === place)?.in, bears = out0 && Object.values(told.lies).some((l) => l.some((x) => x.v.of === id)) && !lowHere(told, place, id), low = lowHere(told, place, id) || /* (out of doors a wall is a thing one leans over and looks across) */ out0; if (cast.has(id) || member(id, rec) || held.has(id) || own.has(id) || GROUND.test(id) || /-(?:floor|ground|road|street|path|pavement)$/.test(id) || VEHICLE.test(words(id)) || !low && (HIGH.test(id) || NONE.test(id) || isArea(id)) || WET.test(id) && !drunk(id) || BODY.test(id) || rec.places.some((p) => p.id === id && !p.has.includes(id)) && !itself(id)) return;
    const k = `${place}|${id}`, n = out.get(k) ?? { place, id, what: shown.has(id) ? caseFor(id)!.what : low ? (isBridge(id) ? FOOTBRIDGE : bears && Object.entries(told.lies).some(([x, l]) => /(?:^|-)(?:nail|hook|peg|clock|poster|sign|picture|board|cage|notice|calendar)$/.test(x) && l.some((q) => q.v.of === id)) ? TALL_WALL : LOW_WALL) : isPuddle(id) || WET.test(id) ? PUDDLE : isCloth(id) ? CLOTH : isHeap(id) ? (onCart(told, rec.places.find((p) => p.id === place)?.has ?? [], id) ? HAY_CART : HEAP) : /(?:^|-)(?:window-?)?sill$/.test(id) ? "window" : isLimb(id) ? TREE : ROW.test(id) ? "long wooden bench" : isStairs(id) ? STAIRCASE : /^(?:doorway|entrance)$/.test(id) ? "wooden room door" : words(id), offers: [], rel: [], n: 0 }; n.n++; if (offer && !n.offers.includes(offer)) n.offers.push(offer); if (rel && !n.rel.includes(rel)) n.rel.push(rel); out.set(k, n);
  };
  const OF: Partial<Record<string, Offer>> = { sit: "sit", lie: "lie", crawl: "under", stand: "stand", hang: "hang", climb: "climb" };
  for (const [w, l] of Object.entries(told.is)) if (!isMob(w, rec)) for (const { v } of l) add(v.place, /* (a bird on a ledge sits at a window) */ v.of && /(?:^|-)(?:ledge|window-?ledge)$/.test(v.of) && ANIMAL.test(words(w)) ? "window" : v.of, v.rel === "under" ? "under" : v.rel === "behind" ? "behind" : v.rel === "on" || v.rel === "in" ? OF[v.pose] : undefined, v.rel);
  // (whoever sits at a table sits on something: a chair before it, a bench for two)
  const SEAT = /(?:^|-)(?:chair|bench|stool|sofa|seat|couch|chairs|stools)$/; for (const p of rec.places) { const at = new Map<string, Set<string>>(); for (const [w, l] of Object.entries(told.is)) if (!isMob(w, rec)) for (const { v } of l) if (v.place === p.id && v.pose === "sit" && v.of && /^(?:at|beside|before|behind|undefined)$/.test(`${v.rel}`) && /(?:^|-)(?:table|desk|counter)$/.test(v.of)) at.set(v.of, (at.get(v.of) ?? new Set()).add(w)); if (![...p.has, ...Object.values(told.is).flat().flatMap((s) => (s.v.place === p.id && s.v.of) || [])].some((h) => SEAT.test(h))) for (const [of, who] of at) { const id = `${of}-chair`; add(p.id, id, "sit", "on"); const n = out.get(`${p.id}|${id}`); if (n) n.what = who.size > 2 ? "long wooden bench" : "wooden chair"; /* (two sit across the table from each other) */ if (who.size === 2) { add(p.id, `${id}2`, "sit", "on"); const m = out.get(`${p.id}|${id}2`); if (m) m.what = "wooden chair"; } } }
  for (const d of told.deeds) { const p = rec.beats.find((b) => b.s === d.at.s)?.place ?? rec.places[0].id; if (rec.places.some((q) => q.id === p && q.has.includes(d.who))) add(p, d.who, undefined); add(p, d.to, d.do === "open" || d.do === "close" ? "open" : d.do === "put" ? "hold" : undefined); }
  // what the things somebody touches lie on is used as well
  for (const d of told.deeds) for (const id of [d.with, d.to, d.who]) if (id) for (const { v } of told.lies[id] ?? []) add(rec.beats.find((b) => b.s === d.at.s)?.place ?? rec.places[0].id, v.of, "hold", v.rel);
  // (what belongs to a game is drawn by the game: a true hoop, a goal, a net)
  for (const [k, n] of out) if (ofGame(told, rec, n.place)?.test(n.id)) out.delete(k);
  const used = new Set(out.keys());
  for (const p of rec.places) { for (const l of Object.values(told.lies)) for (const { v } of l) if ((p.has.includes(v.of) || p.id === v.of && itself(v.of)) && !ofGame(told, rec, p.id)?.test(v.of)) add(p.id, v.of, "hold", v.rel); for (const h of p.has) if (!ofGame(told, rec, p.id)?.test(h) && /* (a blanket and the folded blanket are one) */ ![...out.values()].some((n) => n.place === p.id && n.id !== h && n.id.endsWith(`-${h}`))) add(p.id, h, undefined); }
  // (what carries, holds or hides something is there in its plain known form: hold.ts)
  for (const p of rec.places) for (const c of carriers(told, rec, p.id)) { if (/* (grass that something falls on is the ground) */ GROUND.test(c.id) || ofGame(told, rec, p.id)?.test(c.id) || /* (the stove of the kitchen is not at the quay as well) */ !p.has.includes(c.id) && rec.places.some((q) => q.has.includes(c.id))) continue; const k = `${p.id}|${c.id}`, had = out.get(k); if (had) { if (had.what === words(c.id) || !OWN_PIECES[had.what]) had.what = c.what; had.n += 1; } else { out.set(k, { place: p.id, id: c.id, what: c.what, offers: ["hold"], rel: ["on"], n: 2 }); } used.add(k); }
  // a seat that only one person ever has is a chair: a row of seats would fill the picture
  for (const n of out.values()) if (ROW.test(n.id) && new Set(Object.entries(told.is).flatMap(([w, q]) => (!isMob(w, rec) && q.some((s) => s.v.of === n.id) ? [w] : []))).size < 2) n.what = "wooden chair";
  // (a branch is drawn with its tree: no second tree for it, unless somebody has to do with that one)
  for (const [k, n] of out) if (isTree(n.id) && [...out.values()].some((q) => q.place === n.place && isLimb(q.id)) && !told.deeds.some((d) => d.to === n.id && /* (who flies to the tree and sits on its branch means one tree) */ !(told.is[d.who] ?? []).some((x) => !!x.v.of && isLimb(x.v.of))) && !Object.values(told.is).some((q) => q.some((x) => x.v.of === n.id))) out.delete(k);
  const l = [...out.values()].sort((a, b) => Number(b.what === STAIRCASE) - Number(a.what === STAIRCASE) || b.n - a.n);
  // (what the story touches comes first; what a place only has stands there as far as there is room, two pieces at most)
  const isUsed = (n: Need) => used.has(`${n.place}|${n.id}`), only = l.filter((n) => !isUsed(n)), kept = [...l.filter(isUsed), ...only.filter((n) => only.filter((q) => q.place === n.place).indexOf(n) < (l.some((q) => q.place === n.place && isUsed(q)) ? 2 : 4))];
  // what does not fit side by side is left out here, the least used first: the set planner would drop whatever comes last
  return kept.filter((n) => { const mine = kept.filter((q) => q.place === n.place), wide = mine.slice(0, mine.indexOf(n) + 1).reduce((a, q) => a + widthOf(q, mine), 0) + 36 * mine.indexOf(n); return mine.indexOf(n) === 0 || wide <= 1064; }).map((n) => (isTree(n.id) && isUsed(n) ? { ...n, what: TREE } : n.offers.includes("under") && /(?:^|-)(?:bed|cot)$/.test(n.id) ? { ...n, what: LEGGED_BED } : /table|desk/.test(n.id) && underOf(told, n.place, n.id, (w) => (isMob(w, rec) ? 0 : Math.min(2, rec.cast.find((c) => c.id === w)?.n ?? 1))) > 2 ? { ...n, what: TABLE_ROW } : slim(n, kept.filter((q) => q.place === n.place)) ? { ...n, what: SMALL_TABLE } : n));
}
/** the kit's own tree */
export const TREE = "big shady tree with a low limb";
export const OWN_PIECES: Record<string, (id: string) => Build> = { [SMALL_TABLE]: smallTable, [TABLE_ROW]: tableRow, [STAIRCASE]: staircase, [LOW_WALL]: lowWall, [FOOTBRIDGE]: footbridge, [PUDDLE]: puddle, [CLOTH]: cloth, [HEAP]: heap, [HAY_CART]: hayCart, ...Object.fromEntries(CASES.map((c) => [c.what, c.build])), ...FORM_PIECES };
/** beside a sofa or a bed the table is a small one */
const slim = (n: Need, mine: readonly Need[]) => /^(?:[a-z]+-)?table$/.test(n.id) && mine.some((q) => /sofa|couch|bed|bench/.test(q.id));
/** stage pixels a piece takes */
const widthOf = (n: Need, mine: readonly Need[]) => (FORMS.some((f) => f.what === n.what) ? FORMS.find((f) => f.what === n.what)!.size[0] * 3 : n.what === STAIRCASE ? 830 : /* (beside a staircase one narrow piece still finds room) */ mine.some((q) => q.what === STAIRCASE) ? 198 : /chair|stool/.test(n.what) ? 200 : /sofa|couch|\bbed\b/.test(n.what) ? 560 : /bench/.test(n.what) ? 460 : /table/.test(n.what) ? (slim(n, mine) ? 400 : 540) : /plant|lamp|bin|clock|tray|basket|bucket/.test(n.what) ? 160 : 300);
