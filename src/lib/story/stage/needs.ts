import type { Build } from "../../../remotion/stage/design";
import { GROUND, VEHICLE } from "../repair";
import type { Rec, Rel, Told } from "../types";
import { ofGame } from "./contest";
import { HIGH, isMob, isStairs, member, STAIRCASE, words } from "./spots";
/** what a place must have, and what each piece must offer: the set planner places it or answers with a stand-in that offers the same */
export type Offer = "sit" | "lie" | "stand" | "under" | "behind" | "hang" | "open" | "hold" | "climb" | "ride";
export type Need = { place: string; id: string; what: string; offers: Offer[]; /** ways it is used */ rel: Rel[]; /** how often the story touches it */ n: number };
/** things that sit many are a bench here: the row of seats itself is part of the hall */
const ROW = /bleacher|stand|tribune|pew|audience|front-row|seats/;
/** parts of the ground, the air and the light are no furniture */
const NONE = /^(?:window-?light|light|lamp-?light|sky|sun|moon|cloud|rain|river|sea|edge|gap|wall|walls|ceiling|roofs?|dam|bank|people|crowd|door-?way)s?$/;

/** a part of somebody is no furniture either */
const BODY = /(?:^|-)(?:eye|mouth|hand|face|head|arm|leg|foot|finger|lap|shoulder|back|neck|chest|hair)s?$/;
/** water by its own word: neither a seat nor a driver nor a microwave */
const WET = /(?:^|-)(?:flood-?|river-?|sea-?)?(?:waters?|flood|river|sea|lake|pond|waves?)$/;

/** Every place with what the record touches in it, the most used first. Roofs, ledges, water and vehicles are built by the compiler itself. */
export function needs(told: Told, rec: Rec): Need[] {
  const out = new Map<string, Need>(), cast = new Set(rec.cast.map((c) => c.id)), held = new Set(told.holds.map((h) => h.v.thing)), /* (a thing that lies on something, or that hands use, is a thing and no furniture) */ own = new Set([...Object.keys(rec.things), ...Object.keys(told.lies)].filter((id) => rec.things[id] !== "in place" || told.holds.some((h) => h.v.thing === id)).filter((id) => !Object.values(told.lies).some((l) => l.some((x) => x.v.of === id)) && !Object.values(told.is).some((l) => l.some((x) => x.v.of === id && !["", "beside", "at", "near"].includes(x.v.rel ?? "")))));
  const add = (place: string, id: string | undefined, offer: Offer | undefined, rel?: Rel) => {
    if (!id || cast.has(id) || member(id, rec) || held.has(id) || own.has(id) || GROUND.test(id) || /-(?:floor|ground|road|street|path|pavement)$/.test(id) || VEHICLE.test(words(id)) || HIGH.test(id) || WET.test(id) || NONE.test(id) || BODY.test(id) || rec.places.some((p) => p.id === id)) return;
    const k = `${place}|${id}`, n = out.get(k) ?? { place, id, what: ROW.test(id) ? "long wooden bench" : isStairs(id) ? STAIRCASE : words(id), offers: [], rel: [], n: 0 }; n.n++; if (offer && !n.offers.includes(offer)) n.offers.push(offer); if (rel && !n.rel.includes(rel)) n.rel.push(rel); out.set(k, n);
  };
  const OF: Partial<Record<string, Offer>> = { sit: "sit", lie: "lie", crawl: "under", stand: "stand", hang: "hang", climb: "climb" };
  for (const [w, l] of Object.entries(told.is)) if (!isMob(w, rec)) for (const { v } of l) add(v.place, v.of, v.rel === "under" ? "under" : v.rel === "behind" ? "behind" : v.rel === "on" || v.rel === "in" ? OF[v.pose] : undefined, v.rel);
  for (const d of told.deeds) { const p = rec.beats.find((b) => b.s === d.at.s)?.place ?? rec.places[0].id; if (rec.places.some((q) => q.id === p && q.has.includes(d.who))) add(p, d.who, undefined); add(p, d.to, d.do === "open" || d.do === "close" ? "open" : d.do === "put" ? "hold" : undefined); }
  // what the things somebody touches lie on is used as well
  for (const d of told.deeds) for (const id of [d.with, d.to]) if (id) for (const { v } of told.lies[id] ?? []) add(rec.beats.find((b) => b.s === d.at.s)?.place ?? rec.places[0].id, v.of, "hold", v.rel);
  // (what belongs to a game is drawn by the game: a true hoop, a goal, a net)
  for (const [k, n] of out) if (ofGame(told, rec, n.place)?.test(n.id)) out.delete(k);
  const used = new Set(out.keys());
  for (const p of rec.places) { for (const l of Object.values(told.lies)) for (const { v } of l) if (p.has.includes(v.of) && !ofGame(told, rec, p.id)?.test(v.of)) add(p.id, v.of, "hold", v.rel); for (const h of p.has) if (!ofGame(told, rec, p.id)?.test(h)) add(p.id, h, undefined); }
  // a seat that only one person ever has is a chair: a row of seats would fill the picture
  for (const n of out.values()) if (ROW.test(n.id) && new Set(Object.entries(told.is).flatMap(([w, q]) => (!isMob(w, rec) && q.some((s) => s.v.of === n.id) ? [w] : []))).size < 2) n.what = "wooden chair";
  const l = [...out.values()].sort((a, b) => Number(b.what === STAIRCASE) - Number(a.what === STAIRCASE) || b.n - a.n);
  // (what the story touches comes first; what a place only has stands there as far as there is room, two pieces at most)
  const isUsed = (n: Need) => used.has(`${n.place}|${n.id}`), only = l.filter((n) => !isUsed(n)), kept = [...l.filter(isUsed), ...only.filter((n) => only.filter((q) => q.place === n.place).indexOf(n) < (l.some((q) => q.place === n.place && isUsed(q)) ? 2 : 4))];
  // what does not fit side by side is left out here, the least used first: the set planner would drop whatever comes last
  return kept.filter((n) => { const mine = kept.filter((q) => q.place === n.place), wide = mine.slice(0, mine.indexOf(n) + 1).reduce((a, q) => a + widthOf(q, mine), 0) + 36 * mine.indexOf(n); return mine.indexOf(n) === 0 || wide <= 1064; }).map((n) => (slim(n, kept.filter((q) => q.place === n.place)) ? { ...n, what: SMALL_TABLE } : n));
}
export const SMALL_TABLE = "small square wooden table";
/** that table, from code: high enough for somebody on all fours, narrow enough to stand beside a sofa */
export const smallTable = (id: string): Build => { const leg = (x: number, z: number): Build["parts"][number] => ({ shape: "box", at: [x, 36, z], size: [7, 72, 7], color: "#8a5a34", finish: "wood" }); return { id, what: SMALL_TABLE, use: "table", size: [116, 78, 62], places: 0, parts: [leg(-50, 8), leg(50, 8), leg(-50, 54), leg(50, 54), { shape: "box", at: [0, 75, 31], size: [116, 7, 62], color: "#a87042", round: 0.2, finish: "wood" }] }; };
/** beside a sofa or a bed the table is a small one */
const slim = (n: Need, mine: readonly Need[]) => /^(?:[a-z]+-)?table$/.test(n.id) && mine.some((q) => /sofa|couch|bed|bench/.test(q.id));
/** stage pixels a piece takes */
const widthOf = (n: Need, mine: readonly Need[]) => (n.what === STAIRCASE ? 830 : /* (beside a staircase one narrow piece still finds room) */ mine.some((q) => q.what === STAIRCASE) ? 198 : /chair|stool/.test(n.what) ? 200 : /sofa|couch|\bbed\b/.test(n.what) ? 560 : /bench/.test(n.what) ? 460 : /table/.test(n.what) ? (slim(n, mine) ? 400 : 540) : /plant|lamp|bin|clock|tray|basket|bucket/.test(n.what) ? 160 : 300);
