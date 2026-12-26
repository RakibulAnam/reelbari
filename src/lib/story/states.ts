/**
 * THE STATE BEFORE THE DEED. Who climbs down a ladder stood on it, who steps out of the boat was in it, who comes out from behind the
 * curtain was behind it. The record often says only "stands" and leaves the place out: then the deed is told and nothing changes in the
 * picture. Only what is EMPTY is filled. What the record gives wins, also against the deed: that is counted (`against`), not mended.
 */
import { burstsFrom, DRIVES, LEAVES, leavesIn, looksUnder } from "./rules"; import { VEHICLE } from "./repair"; import { posed } from "./poses"; import { reaches } from "./reaches";
import type { Deed, Is, Rec, Rel } from "./types";

/** what carries or hides somebody, by the last word of its name */
const BEARS: Record<string, RegExp> = {
  on: /(?:^|-)(?:ladder|stairs|staircase|steps|wall|fence|gate|tree|branch|bough|rock|boulder|table|desk|roof|horse|bicycle|cycle|bike|scooter|motorbike|swing|bed|chair|bench|sofa|stool|jetty|pier|platform)$/,
  in: /(?:^|-)(?:taxi|car|bus|van|truck|train|jeep|rickshaw|cng|boat|ship|launch|tent|cave|box|basket|barrel|cupboard|well|pit|hole|hammock)$/,
  behind: /(?:^|-)(?:curtain|curtains|door|tree|wall|bush|screen|rock|pillar|haystack|sofa)$/,
  under: /(?:^|-)(?:bed|table|desk|blanket|umbrella|bridge|cart)$/,
};
const SEATS = /(?:^|-)(?:chair|bench|sofa|stool|couch|swing)$/, BEDS = /(?:^|-)(?:bed|cot|mat|hammock|sofa|charpoy)$/, /** a place that is called by the one thing it has */ LONE_IN = /^(?:boat|rowboat|canoe|raft|bus|train|taxi|car|truck|tent)$/, LONE = /^(?:telephone-|electric-|power-)?(?:wire|cable|ladder|stairs|staircase|branch|bough|fence)$/;
/** the place of `d` in the state before it, when the deed itself tells: {} nothing told */
function told(rec: Rec, d: Deed, s: number, has: readonly string[]): { rel?: Rel; of?: string } {
  const way = leavesIn(`${d.word} ${d.how ?? ""}`) ?? /* (a Bangla sentence says it beside the verb: "from the wall") */ (d.to ? leavesIn(rec.sentences.find((q) => q.n === s)?.text ?? "") : undefined); if (!way || !LEAVES.has(d.do)) return {};
  const near = [d.to, ...has.filter((h) => `${d.how ?? ""}`.toLowerCase().replace(/ /g, "-").includes(h))].filter((x): x is string => !!x && !rec.cast.some((c) => c.id === x)), rels: Rel[] = way === "behind" || way === "under" ? [way] : way === "out" ? ["in"] : ["on"];
  for (const rel of rels) for (const of of near) if (BEARS[rel].test(of)) return { rel, of }; return {};
}
export type Against = { who: string; s: number; is: string; told: string };
const CAB = /(?:^|-)(?:truck|lorry|bus|car|van|taxi|tram|jeep|train|pickup)$/;
/** the same record with drivers in their seats wherever a deed ends on what they drive */
const seated = (rec: Rec): Rec => { const bad = (d: Deed) => DRIVES.test(d.who) && d.end?.rel === "on" && !!d.end.of && CAB.test(d.end.of) && /^(?:ride|sit)$/.test(d.end.pose); return rec.beats.some((b) => b.deeds.some(bad)) ? { ...rec, beats: rec.beats.map((b) => ({ ...b, deeds: b.deeds.map((d) => (bad(d) ? { ...d, end: { ...d.end!, pose: "sit" as const, rel: "in" as const } } : d)) })) } : rec; };
const HOLLOW = /^(?:chest|box|trunk|crate|basket|barrel|sack|bag|suitcase|drum)$/, LAND = /\b(?:bank|ghat|shore|jetty|pier|dock|harbou?r|beach|island|bridge)s?\b/i, OPEN = /\b(?:river|sea|lake|ocean|bay)\b/i, FLOATS = /(?:^|-)(?:boat|rowboat|canoe|raft|dinghy|ship|launch|trawler)$/, MANY = /(?:^|-)(?:team|side|squad|crowd|players|friends|fans|mates|teammates|people|men|villagers|soldiers|others)$/;
/** what the words of the deeds say and their ends leave out: what bursts out of a chest was not seen getting ready, "the team" are those who have just run up, and whoever comes to a boat out on the water stands in it */
function meant(rec: Rec): Rec {
  const cast = new Set(rec.cast.map((c) => c.id)), things = { ...rec.things }; let changed = false;
  /* (somebody's shoulders are no furniture) */ const part = (h: string) => /^(?:shoulders?|arms?|backs?|laps?|hands?|heads?|feet|foot|knees?)-of-/.test(h); if (rec.places.some((p) => p.has.some(part))) { changed = true; rec = { ...rec, places: rec.places.map((p) => ({ ...p, has: p.has.filter((h) => !part(h)) })) }; }
  const box = rec.beats.flatMap((b) => b.deeds.map((d) => burstsFrom(d.how)?.split(" ").find((w) => HOLLOW.test(w)))).find((w) => !!w && !Object.keys(things).some((k) => k.endsWith(w)) && !rec.places.some((p) => p.has.some((h) => h.endsWith(w)))); const boxId = box === "chest" ? /* (a chest is a part of a body too) */ "lidded-box" : box; if (box) { things[boxId!] = "on ground"; changed = true; }
  const beats = rec.beats.map((b) => {
    const place = rec.places.find((p) => p.id === b.place), near = `${place?.what ?? ""} ${place?.has.join(" ") ?? ""}`.replace(/-/g, " "), boat = OPEN.test(near) && !LAND.test(near) ? rec.cast.map((c) => rec.start[c.id]).concat(rec.beats.filter((q) => q.place === b.place && q.s <= b.s).flatMap((q) => q.deeds.map((d) => d.end!))).find((i) => i?.of && i.rel === "in" && FLOATS.test(i.of))?.of : undefined;
    let deeds = b.deeds.filter((d, k) => !(d.made && d.do === "stand" && d.end?.pose === "stand" && !d.end.of && b.deeds.slice(k + 1).some((q) => q.who === d.who && burstsFrom(q.how) && !rec.beats.some((x) => x.deeds.some((y) => y.who === d.who && y !== d && (x.s < b.s || x === b && b.deeds.indexOf(y) < k)))))); if (deeds.length !== b.deeds.length) changed = true;
    if (boxId === "lidded-box") deeds = deeds.map((d) => (/^own chest/.test(d.move?.at ?? "") ? { ...d, move: undefined } : d));
    /* (the chest is there before anything comes out of it, and whoever pulls its lid pulls at it) */ deeds = deeds.map((d) => (box && !d.to && !d.with && /^(?:open|pull|lift|look|search|push)$/.test(d.do) && `${d.how}`.includes(box) ? ((changed = true), { ...d, to: boxId!, ...(d.move?.at?.startsWith("own") ? { move: undefined } : {}) } as Deed) : d));
    deeds = deeds.map((d) => {
      if (/^(?:search|look|other|bend)$/.test(d.do) && looksUnder(d.how) && d.to && /(?:^|-)(?:bed|cot|charpoy|sofa|couch|table|desk|chair|bench|cart|car|van|truck|cupboard|wardrobe|almirah|shelf|carpet|rug)$/.test(d.to) && /^(?:crouch|stand|bend)$/.test(d.end?.pose ?? "stand") && cast.has(d.who)) { changed = true; return { ...d, do: "search" as const, end: { pose: "kneel" as const, rel: "at" as const, of: d.to } }; }
      /* (on the shoe somebody wears: on that somebody's foot) */ const worn = d.end?.of && !cast.has(d.end.of) ? /^(?:in|on) (\S+) (?:body|foot|feet|legs?)$/.exec(things[d.end.of] ?? "")?.[1] : undefined; if (worn && cast.has(worn) && worn !== d.who && d.end!.rel === "on") { changed = true; return { ...d, ...(d.to === d.end!.of ? { to: worn } : {}), end: { ...d.end!, of: worn } }; }
      if (!d.end || !cast.has(d.who)) return d;
      /* (nobody ends up on top of what they push or pull along) */ if (/^(?:push|pull)$/.test(d.do) && d.to && d.to === d.end.of && !cast.has(d.to) && d.end.rel === "on") { changed = true; return { ...d, end: { pose: "stand" as const, rel: "beside" as const, of: d.to } }; }
      if (d.end.rel === "on" && d.end.of && !cast.has(d.end.of) && MANY.test(d.end.of)) { const up = b.deeds.find((q) => q.who !== d.who && cast.has(q.who) && q.end?.of === d.who); if (up) { changed = true; return { ...d, end: { ...d.end, pose: "ride" as const, of: up.who } }; } }
      if (boat && d.end.pose === "stand" && !d.end.rel) { changed = true; return { ...d, end: { pose: "stand" as const, rel: "in" as const, of: boat } }; }
      return d; });
    /* (two who lift somebody together: they are on the first one, and the second stands close on their other side and helps) */ const on = new Map<string, string>(); deeds = deeds.map((d) => { if (!/^(?:lift|carry)$/.test(d.do) || !d.to || !cast.has(d.to)) return d; const v = d.then?.[d.to], first = on.get(d.to); if (!first) { if (v) on.set(d.to, d.who); return d; } if (first === d.who || !v) return d; changed = true; const { [d.to]: _v, ...rest } = d.then!; void _v; const { then: _t, ...own } = d; void _t; return { ...own, ...(Object.keys(rest).length ? { then: rest } : {}), end: { pose: "stand" as const, rel: "beside" as const, of: d.to } } as Deed; });
    return { ...b, deeds };
  });
  return changed ? { ...rec, beats, things } : rec;
}
function run(rec0: Rec): { rec: Rec; against: Against[] } {
  const rec = seated(meant(reaches(posed(rec0))));
  const against: Against[] = [], start = { ...rec.start }; let places = rec.places, changed = false;
  const first = new Map<string, { d: Deed; place: string; s: number }>(); for (const b of rec.beats) for (const d of b.deeds) if (!first.has(d.who)) first.set(d.who, { d, place: b.place, s: b.s });
  for (const p of rec.places) if ((LONE.test(p.id) || LONE_IN.test(p.id) && !p.in) && !p.has.some((h) => h === p.id || h.startsWith(`${p.id}-`))) { places = places.map((q) => (q === p ? { ...q, has: [...q.has, q.id] } : q)); changed = true; }
  /* (the wall, the tree the place is called by, when somebody is on it, in it or behind it) */ for (const b of rec.beats) for (const i of [...b.deeds.map((d) => d.end), ...Object.values(rec.start)]) if (i?.of && i.rel && BEARS[i.rel]?.test(i.of) && /* (roofs, jetties and platforms are built by the compiler itself) */ !/(?:roof|platform|jetty|pier|bridge)$/.test(i.of)) places = places.map((p) => (p.id === i.of && !p.in && !p.has.some((h) => h === p.id || h.startsWith(`${p.id}-`)) ? ((changed = true), { ...p, has: [...p.has, p.id] }) : p));
  const home = places.find((p) => p.id === (rec.beats[0]?.place ?? places[0]?.id));
  for (const c of rec.cast) {
    const f = first.get(c.id); let is = start[c.id];
    /* (whoever drives a truck sits in it, not on its bed) */ if (DRIVES.test(c.id) && is?.rel === "on" && is.of && CAB.test(is.of)) { is = start[c.id] = { ...is, pose: "sit", rel: "in" }; changed = true; }
    /* (what jumps out of a basket is down in it until then) */ if (is?.of && is.rel === "in" && f && burstsFrom(f.d.how) && !VEHICLE.test(is.of.replace(/-/g, " ")) && is.of.endsWith(burstsFrom(f.d.how)!.split(" ").at(-1)!)) { start[c.id] = { pose: "gone", rel: "in", of: is.of }; changed = true; continue; }
    if (!is || is.of) { if (is?.of && f) { const t = told(rec, f.d, f.s, places.find((p) => p.id === f.place)?.has ?? []); if (t.of && t.of !== is.of) against.push({ who: c.id, s: f.s, is: `${is.pose} ${is.rel ?? ""} ${is.of}`, told: `${t.rel} ${t.of}` }); } continue; }
    const has = home?.has ?? [], put = (i: Is) => { start[c.id] = i; changed = true; };
    /* (on the wire, on the stairs: the place is what they are on) */ if (home && LONE.test(home.id) && /^(?:sit|stand|lie)$/.test(is.pose) && !is.rel) { put({ ...is, rel: "on", of: home.id }); continue; }
    /* (the boat the place is called by, and nobody on foot outside it) */ if (home && !home.in && LONE_IN.test(home.id) && home.has.includes(home.id) && is.pose === "sit" && !is.rel) { put({ ...is, rel: "in", of: home.id }); continue; }
    /* (what shoots out of a chest is in it until then: nobody sees it before) */ if (f && !is.rel && is.pose !== "gone" && burstsFrom(f.d.how) && !VEHICLE.test(burstsFrom(f.d.how)!)) { put({ pose: "gone" }); continue; }
    if (!f || f.place !== home?.id) continue;
    const t = told(rec, f.d, f.s, has);
    if (t.of) { if (is.pose === "gone" || t.rel === "in" && is.pose === "stand") against.push({ who: c.id, s: f.s, is: is.pose, told: `${t.rel} ${t.of}` }); else if (!is.rel) { put({ ...is, rel: t.rel, of: t.of }); /* (the wall the place is called by is a piece of it) */ const p = places.find((q) => q.id === f.place); if (p && p.id === t.of && !p.has.includes(p.id)) places = places.map((q) => (q === p ? { ...q, has: [...q.has, q.id] } : q)); } continue; }
    /* (who wakes or gets up lay or sat on what there is for it, when there is only one) */ if (/^(?:stand|sit|other|jump)$/.test(f.d.do) && !is.rel && (is.pose === "lie" || is.pose === "sit")) { const l = has.filter((h) => (is.pose === "lie" ? BEDS : SEATS).test(h)); if (l.length === 1) put({ ...is, rel: "on", of: l[0] }); }
  }
  /* what somebody puts down in the first thing done with it was in their hand; only a thing nobody gave a place */ const things = { ...rec.things };
  const met = new Set<string>(); for (const b of rec.beats) for (const d of b.deeds) for (const id of [d.with, d.to]) { if (!id || met.has(id) || rec.cast.some((c) => c.id === id)) continue; met.add(id); if (d.do === "put" && id === d.with && things[id] === undefined && rec.cast.some((c) => c.id === d.who)) { things[id] = `in ${d.who} hand`; changed = true; } }
  return { rec: changed ? { ...rec, start, places, things } : rec, against };
}
/** the record with the empty states before the first deeds filled in; the same record when nothing is empty. Twice is once. */
export const settled = (rec: Rec): Rec => run(rec).rec;
/** where the record has somebody elsewhere than the deed needs them: for the writer to mend, never overwritten here */
export const against = (rec: Rec): Against[] => run(rec).against;
