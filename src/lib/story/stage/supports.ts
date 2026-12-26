import { footOf as rowOf } from "../../../remotion/stage/lensframe"; import type { Build } from "../../../remotion/stage/design"; import type { ActorKey, Bind } from "../../../remotion/stage/types";
import type { Is, Told } from "../types";
import type { Loc, Scene } from "./scene";
import { BACK, metres, pieceAt, px, ROW } from "./spots";
/** What carries a body (STORY 5.3): which postures fit on a piece and where, read from its drawing. What stands in no set (a ladder, a rope, a branch) is a surface of the world, `hold.<id>`, there all the time. */
export const isPuddle = (id: string) => /(?:^|-)(?:puddle|spill|slick|wet-(?:floor|patch|spot))$/.test(id);
export const isLowWall = (id: string) => /(?:^|-)(?:walls?|fence|railings?|parapet)$/.test(id), isBridge = (id: string) => /(?:^|-)(?:foot)?bridge$/.test(id);
/** a wall, a railing or a bridge that people only sit or stand on is a piece of the set; one that somebody hangs from or leaps off is high ground (world.ts) */
export function lowHere(told: { is: Record<string, { v: Is & { place: string } }[]> }, place: string, id: string): boolean {
  if (!isLowWall(id) && !isBridge(id)) return false; const all = Object.values(told.is).flatMap((l) => l.filter((s) => s.v.place === place).map((s) => s.v)); return !all.some((v) => /^(?:hang|fly)$/.test(v.pose)) && all.some((v) => v.of === id && (v.rel === "on" || v.rel === "behind" && isLowWall(id)) && v.pose !== "gone"); }
/** what is held on to and stands in no set */
export const isLadder = (id: string) => /(?:^|-)(?:step-?)?ladder$/.test(id), isRope = (id: string) => /(?:^|-)(?:rope|vine|cable|wire|chain)$/.test(id), isLimb = (id: string) => /(?:^|-)(?:branch|branches|limb|bough)$/.test(id), isTree = (id: string) => /(?:^|-)(?:tree|palm|banyan)$/.test(id);
/** a bar over their head: hands go round it as round a branch */
export const isBar = (id: string) => /(?:^|-)(?:bar|beam|rod|rail|swing|grille?|rack|hook|frame|crossbar|goalpost)$/.test(id);
/** every state of this place that needs such a hold, over the whole reel */
export function holdsOf(told: { is: Record<string, { v: Is & { place: string } }[]> }, place: string): Map<string, "ladder" | "rope" | "limb"> {
  const out = new Map<string, "ladder" | "rope" | "limb">(); for (const l of Object.values(told.is)) for (const { v } of l) if (v.of && v.place === place) { if (isLadder(v.of) && !/^(?:beside|behind|before|at|under)$/.test(v.rel ?? "")) out.set(v.of, "ladder"); else if (isRope(v.of) && /^(?:hang|climb)$/.test(v.pose)) out.set(v.of, "rope"); else if (v.pose === "hang" && (isLimb(v.of) || isTree(v.of) || isBar(v.of))) out.set(v.of, "limb"); } return out; }
/** where the holds of a place are, metres across: clear of the middle, one on each side */
export const LADDER_TOP = 2.05, LIMB_UP = 2.62;
export const holdX = (S: Scene, id: string): number | undefined => { const l = [...holdsOf(S.told, S.place)], k = l.findIndex(([q]) => q === id); if (k < 0) return undefined; if (l[k][1] === "limb" && pieceAt(S.L, id)) { const p = pieceAt(S.L, id)!, m = metres(p.x + p.w / 2, BACK); return m > 0 ? m - 0.95 : m + 0.95; } return k % 2 ? -0.75 : 0.75; };
export function holdSurfaces(S: Scene) {
  return [...holdsOf(S.told, S.place)].map(([id, kind]) => { const x = holdX(S, id)!; return kind === "ladder" ? { id: `hold.${id}`, kind: "wall" as const, mat: "ladder", grip: 0.8, from: [x - 0.42, 0] as [number, number], to: [x, LADDER_TOP] as [number, number], dir: 1 as const } : kind === "rope" ? { id: `hold.${id}`, kind: "rope" as const, mat: "rope", grip: 0.8, A: 0.06, from: [x, 0.35] as [number, number], to: [x + 0.01, 7] as [number, number], dir: 1 as const } : { id: `hold.${id}`, kind: "flat" as const, mat: isBar(id) ? "bar" : "bark", grip: 0.8, from: [x - 0.75, LIMB_UP] as [number, number], to: [x + 0.75, LIMB_UP] as [number, number], edges: "end" as const }; }); }
/** the trunk of a tree somebody climbs, where the picture has it: the tree draws it, the body only needs to know */
export const trunks = (S: Scene) => S.L.placed.filter((p) => p.kind === "tree" && Object.values(S.told.is).some((l) => l.some(({ v }) => v.place === S.place && v.pose === "climb" && !!v.of && pieceAt(S.L, v.of) === p))).map((p) => { const x = trunkX(p); return { id: `piece.${p.id}`, kind: "wall" as const, mat: "bark", grip: 0.8, from: [x, 0] as [number, number], to: [x, 5] as [number, number], dir: 1 as const }; });
export const trunkX = (p: { x: number; w: number }) => metres(p.x + p.w / 2 - 34, BACK);
/** made to sit or lie on: its own place comes before its top */
const isSeat = (p: { kind: string; build?: Build }) => (p.build ? /^(?:seat|bed)$/.test(p.build.use) : /^(?:bench|chair|bed|sofa)$/.test(p.kind));
/** the place on a piece for a body in this posture; null: nothing there carries them */
export function perch(S: Scene, who: string, is: Is, from: Loc | undefined): Loc | null {
  if (!is.of || S.isOne(is.of) || !/^(?:on|in|at|undefined)$/.test(`${is.rel}`)) return null;
  const hold = holdsOf(S.told, S.place).get(is.of); if (hold && !(hold === "limb" && is.pose !== "hang")) { const x = holdX(S, is.of)!, at = hold === "ladder" ? x - 0.42 : hold === "limb" ? x - 0.95 : x - 0.1; return { kind: "hold", x: at, at: S.floor(at, false), of: is.of }; }
  /* (tracks, a road, a yard are the ground itself: nobody lies up on them) */ if (onGround(is.of)) return null;
  /* (a platform is ground: its top is where its roof ends) */ if (/(?:^|-)(?:platform|pavement|footpath|sidewalk|kerb)$/.test(is.of)) return null;
  /* (on the cake that is on the table: up there, right at it) */ const own = pieceAt(S.L, is.of), under = !own && S.alive(who) && is.rel === "on" ? pieceAt(S.L, /^on (\S+)$/.exec(S.o.rec.things[is.of] ?? "")?.[1] ?? "") : undefined; if (under && under.kind !== "tree") { const at = ["top2", "top", "top3"].map((n) => `${under.id}.${n}`).find((q) => S.L.spots[q]); if (at) return onThing(S, who, is, under, from, S.drawn(is.of), (rowOf(under) - S.L.spots[at].y) / 357) ?? (from?.at === at ? from : { kind: "seat", x: metres(S.L.spots[at].x, BACK), at, of: under.id }); }
  const p = own ?? (S.alive(who) && /(?:^|-)(?:roof|ridge|chimney)$/.test(is.of) ? S.L.placed.find((q) => q.kind === "hut" || /hut|house|cottage/.test(q.id)) : undefined); if (!p) return null; if (is.pose === "climb" && /* (an animal that runs up a tree sits on its bough) */ !(S.alive(who) && p.kind === "tree")) { const x = p.kind === "tree" ? trunkX(p) - 0.25 : metres(p.x, BACK) - 0.2; return { kind: "hold", x, at: S.floor(x, false), of: `piece.${p.id}` }; }
  if (is.rel === "at") return null; const spots = S.L.spots, taken = (at: string) => [...S.mem.men.values()].some((m) => m.who !== who && m.loc.kind !== "off" && m.loc.at === at);
  const names = is.rel === "in" && p.kind !== "tree" && !(isSeat(p) && /^(?:sit|lie)$/.test(is.pose)) ? (/^(?:stand|crouch|kneel)$/.test(is.pose) ? ["in"] : []) : S.alive(who) ? ["branch", "branch2", ...(/roof|ridge|chimney/.test(is.of) ? ["roof"] : []), ...(isSeat(p) ? [is.pose === "lie" ? "lie" : "sit"] : []), "top", "top2", "top3"] : is.pose === "lie" ? ["lie2", ...(isSeat(p) ? [] : ["top"])] : /^(?:sit|stand|kneel|crouch|crawl)$/.test(is.pose) ? ["branch", "branch2", ...(is.pose === "sit" ? ["edge"] : []), ...(is.pose === "sit" && isSeat(p) ? [] : ["top"])] : [];
  const at = names.map((n) => `${p.id}.${n}`).find((n) => spots[n] && !taken(n)); return !at ? onThing(S, who, is, p, from) : from?.at === at ? from : { kind: "seat", x: metres(spots[at].x, BACK), at, of: p.id };
}
/** a thing without a place to stand on, a cake, a sack, a drum: an animal gets onto the top of it all the same */
const onThing = (S: Scene, who: string, is: Is, p: Scene["L"]["placed"][number], from: Loc | undefined, thing = p.kind === "thing" ? p.thing : undefined, base = 0): Loc | null => { if (!S.alive(who) || is.rel !== "on" || !thing) return null; const x = metres(p.x + p.w / 2, BACK), it = S.t.things?.find((q) => q.id === thing), /* (the broad part of it, not the candles) */ broad = (it?.parts ?? []).filter((q) => q.w >= 45).map((q) => q.y - q.h / 2), up = base + (it?.height ?? 0.4) * (broad.length ? Math.max(0.1, (99 - Math.min(...broad)) / 100) : 0.6); return from?.of === p.id && from.up ? from : { kind: "seat", x, at: `@${px(x, BACK)},${BACK}`, of: p.id, up }; };
/** the ground itself by one of its names */ export const onGround = (id: string): boolean => /(?:^|-)(?:tracks?|rails|road|street|lane|path|way|yard|ground|floor|grass|field|deck|shore|bank|pitch|court|lawn|square|beach|meadow|track-?field)$/.test(id);
/** too big to be a thing that lies about */
export const BULKY = /\b(?:almirah|almari|wardrobe|cupboard|cabinet|shelf|shelves|bookcase|fridge|table|desk|bed|sofa|couch|bench|chair|stool|tank|stove|oven|counter|stall|cart|crates?|ladder|stairs?|steps|tree|door|window|gate|wall|fence|pole|post|pillar|well|statue|piano|barrel|drum|haystack|bush|shrub|hedge|rock|boulder|log|puddle)$/;
/** what has a body on it, in it or under it at some moment of the record, or carries things and is too big for a thing itself */
export function supportsOf(rec: { cast: { id: string }[]; places: { has: string[] }[]; things: Record<string, string>; start: Record<string, Is>; beats: { deeds: { who: string; end?: Is; then?: Record<string, Is | string> }[] }[] }): Set<string> {
  const cast = new Set(rec.cast.map((c) => c.id)), out = new Set<string>(), see = (v: Is | string | undefined) => { if (v && typeof v !== "string" && v.rel === "under" && v.of && v.of in rec.things && !BULKY.test(v.of.replace(/-/g, " "))) return; if (v && typeof v !== "string" && v.of && !cast.has(v.of) && /^(?:on|in|under)$/.test(v.rel ?? "") && v.pose !== "gone") out.add(v.of); };
  Object.values(rec.start).forEach(see); for (const b of rec.beats) for (const d of b.deeds) { if (cast.has(d.who)) see(d.end); Object.entries(d.then ?? {}).forEach(([w, v]) => { if (cast.has(w)) see(v); }); }
  for (const id of Object.keys(rec.things)) if (BULKY.test(id.replace(/-/g, " ")) && !/\bhands?$/.test(rec.things[id])) out.add(id); return out;
}
/** what is spread on the floor to lie or sit on */
export const isCloth = (id: string) => /(?:^|-)(?:blanket|quilt|mat|rug|carpet|towel|sheet|mattress|kantha|sacking|newspaper)$/.test(id);
/** a full sack, a heap of clothes, hay, cushions: soft, knee high, somebody lies or sits on it */
export const isHeap = (id: string) => /(?:^|-)(?:(?:sand|mud|dirt|soil|dust)-patch|sacks?|heap|pile|mound|dust|ash(?:es)?|soil|rubble|gravel|bales?|haystack|hay|cushions)$/.test(id);
/** hay where a cart stands: it is loaded on that cart, two big wheels and the shafts ahead, and whoever is on the hay is up there */
export const isCart = (id: string) => /(?:^|-)(?:cart|wagon|barrow)$/.test(id);
export const onCart = (told: Told, has: readonly string[], id: string): boolean => /(?:^|-)(?:hay|straw|haystack|bales?)$/.test(id) && has.some(isCart) && !(told.lies[id] ?? []).some((l) => l.v.of && !isCart(l.v.of));
export const isUp = (l: Loc) => l.kind === "seat" && /\.(?:top|branch2?|lie2|edge)$/.test(l.at);
/** the foot of it: where they stand before they climb up, and where they come down to */
export const footOf = (S: Scene, l: Loc, from: number): string => S.floor(Math.max(-1.35, Math.min(1.35, l.x + (from < l.x ? -0.3 : 0.3))), false, ROW - 60);
void px;
/** Whoever is on somebody is held by them as long as the record says so: by two on their shoulders, by one on the back or across the arms; on an animal they sit astride. */
export function carriedOnes(S: Scene) {
  for (const [id, l] of Object.entries(S.told.is)) for (const s of l) {
    const { of } = s.v, a = Math.max(0, S.at(s.a)), b = S.at(s.b); if (s.v.rel !== "on" || !of || s.v.place !== S.place || a >= S.sec || b <= 0.05 || !S.isOne(of)) continue; const who = S.who(id)[0], up = S.told.deeds.find((q) => q.do === "lift" && (q.who === id || q.to === id) && /shoulder|aloft|\bup\b/.test(`${q.how}`) && Math.abs(S.at(q.at) - a) < 1.5), /* (everybody who has run up for it lifts) */ by = [...new Set([...S.who(of), ...(up && !S.alive(S.who(of)[0]) ? S.o.rec.cast.filter((c) => c.id !== id && S.told.is[c.id]?.some((q) => q.v.of === id && q.v.rel === "beside" && S.at(q.a) <= a + 0.3 && S.at(q.b) > a)).flatMap((c) => S.who(c.id)) : [])])].slice(0, 3);
    if (!who || !S.keys[who] || !by.some((w) => S.keys[w]) || S.binds.some((q) => q.on === who || q.who?.includes(who))) continue; const t = S.T(a), d = b >= S.sec - 0.05 ? /* (nobody is set down in the last picture) */ 1.4 - t : S.T(b) - t;
    if (S.alive(by[0])) { S.binds.push({ kind: "ride", who: [who], on: by[0], t, d } as Bind); continue; }
    const rides = s.v.pose === "ride", got = S.told.deeds.find((q) => /^(?:carry|lift|pull|hold)$/.test(q.do) && q.to === id && S.at(q.at) <= a + 0.6 && S.who(q.who).some((w) => by.includes(w)));
    /* (an animal is in the arms of whoever took it up; one that sits on somebody's foot by itself is on the floor there) */ const th = S.alive(who) && by.length === 1 && !/shoulder|head/.test(`${got?.how} ${got?.part}`) ? S.drawn(who) : undefined; if (th) { if (got || /^(?:lie)$/.test(s.v.pose) && S.told.deeds.some((q) => q.who === of && q.then && id in q.then)) { S.key(by[0], a, { hold: th }); S.key(who, a, { at: "offRight", by: "cut" } as never); if (b < S.sec - 0.05) S.key(by[0], b, { hold: null as never }); } else if (/^(?:sit|lie)$/.test(s.v.pose) && S.mem.men.get(by[0])?.loc.kind === "floor") { /* (on somebody's foot: right before them, nearer than they are, and down when the word comes) */ const m = S.mem.men.get(by[0])!, x = m.loc.x + (m.loc.x > 0.5 ? -0.04 : 0.04); S.keys[who] = S.keys[who].filter((k) => k.t * S.sec < a - 0.02 || k.t * S.sec > b); S.key(who, a, { at: S.floor(x, false, 1614), ...(a > 0.1 ? { walk: true } : { by: "cut" }), pose: s.v.pose as never } as never); if (s.v.pose === "lie") S.key(who, Math.min(S.sec * 0.99, a + 0.3), { pose: "lie", emote: "sleep" } as never); } continue; }
    S.binds.push({ kind: "carry_person", who: by.filter((w) => S.keys[w]), on: who, t, d, grapple: by.length > 1 || /shoulder/.test(`${got?.how} ${got?.part}`) ? "shoulder_ride" : got && !rides && got.part !== "back" ? "cradle_carry" : "piggyback" } as Bind);
  }
}
/** Dancing goes to the beat: every half second another figure, a step to the side and back, a turn now and then. */
export function danceOn(S: Scene, who: string, s: number) {
  const m = S.mem.men.get(who); if (!m || m.loc.up) return; const last = S.told.deeds.map((d) => (S.who(d.who).includes(who) && d.do !== "dance" ? S.at(d.at) : 1e9)).filter((q) => q > s + 0.4), end = Math.min(S.sec - 0.05, ...last), floor = m.loc.kind === "floor", x0 = m.loc.x, FIG = ["cheer", "clap", "holdUp", "wave"], room = floor ? Math.min(0.2, ...[...S.mem.men.values()].filter((q) => q.who !== who && q.loc.kind !== "off").map((q) => Math.max(0, Math.abs(q.loc.x - x0) - 0.62))) : 0;
  let k = 0; for (let t = s; t < end - 0.2 && k < 24; t += 0.5, k++) { const x = x0 + (k % 2 ? 1 : -1) * room * (k % 4 < 2 ? 1 : 0.6); S.key(who, t, { pose: S.pose(who, FIG[k % 4]), ...(k % 4 === 3 ? { face: (k % 8 === 3 ? -m.face : m.face) as 1 | -1 } : {}), ...(room > 0.04 ? { at: S.floor(x, false, m.loc.row), walk: true } : {}) } as ActorKey); }
  if (end < S.sec - 0.3 && k) S.key(who, end, { pose: S.pose(who), face: m.face, ...(floor ? { at: m.loc.at, walk: true } : {}) } as ActorKey);
}
/** how many are under a piece at one time or another */
export const underOf = (told: Told, place: string, of: string, many: (id: string) => number): number => Object.entries(told.is).reduce((n, [w, l]) => n + (l.some(({ v }) => v.place === place && v.rel === "under" && v.of === of && v.pose !== "stand" && v.pose !== "lie") ? many(w) : 0), 0);
