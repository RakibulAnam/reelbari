import { nowOf, play } from "./play";
import { machineSize } from "../../remotion/prop/machines";
import { beastRecipe } from "../../remotion/recipe/species";
import { GROUND, VEHICLE } from "./repair";
import { saysIt, saysName } from "./sentences";
import type { Deed, Is, Rec, Sentence } from "./types";
import { clean, nounOf, sameOne } from "./names";
import { textHas } from "./sentences";
import { isOf, recordOf, rid } from "./write";

/**
 * HOW EVERYBODY IS WHEN A SENTENCE IS OVER. A model asked only for what changes forgets who still sits, holds or has left; asked for
 * the whole picture after each sentence ("now") it does not. This file reads that answer, has the code point at what looks forgotten
 * (planOf), writes the short lines of the second looks into it (mend) and makes the record play as it was said (align).
 */
const AT = /^(.*?)\s+(?:on|in|over|above|under|inside|round|around|at)\s+(?:the |his |her |their )?(?:\S+\s+)?(back|shoulders?|head|eyes|face|neck|hands?|pocket|body|arms?|mouth|waist|hair|lap|feet|foot|chest)$/i;
/** "sit at table; cup, sack on back" */
/** worn, when nobody says that it is in a hand: "stand on roof; grey suit, backpack" */
export const WORN: [RegExp, string][] = [[/\b(?:hat|cap|helmet|crown|turban|topi)$/i, "head"], [/\b(?:glasses|spectacles|goggles|sunglasses)$/i, "eyes"], [/\b(?:backpack|rucksack|schoolbag)$/i, "back"], [/\b(?:suit|dress|sari|saree|shirt|coat|jacket|uniform|apron|lungi|panjabi|trousers|gown|kurta|py?jamas?|blouse|skirt|jeans|shorts|vest|sweater|jumper|cardigan|robe|cloak|cape)$/i, "body"], [/\b(?:necklace|scarf|shawl|tie|garland|medal|collar)$/i, "neck"]];
export function nowIs(v: unknown): { is?: Is; has?: { id: string; at: string }[] } {
  if (typeof v !== "string") return { is: isOf(v) }; const [a, ...b] = v.split(";"), is = isOf(a.split(",")[0]);
  return { is, has: b.join(",").split(",").map((x) => x.trim().replace(/^(?:holds?|holding|has|with|wears?|wearing)\s+/i, "")).filter((x) => x && !/\b(?:nothing|none|no|empty|gone|lost|without|free|bare)\b|^-$/i.test(x)).map((x) => { const m = AT.exec(x), n = m ? null : /^(\S.*?)\s+(?:in|on|over|above|under|inside|round|around|at)\s+(?:the |his |her |their )?(?:\S+\s+)?(\S+)$/i.exec(x); return { id: rid(m ? m[1] : n ? n[1] : x), at: m ? m[2].toLowerCase() : (!n && WORN.some(([r]) => r.test(x))) || (/glove|fist|finger|palm/i.test(n?.[2] ?? "") || !n) ? (!n && WORN.find(([r]) => r.test(x))?.[1]) || "hand" : /^(?:body|waist|hips?|belt|chest|belly|knees?|legs?|foot|feet|ankles?|wrists?|ears?|nose|chin|cheeks?|hair|skin|clothes|dress|sari|shirt|jacket|coat|apron|sleeves?|collar|bag|pocket|side)$/i.test(n[2]) ? "body" : "" }; }).filter((x) => x.id && x.at) };
}
/** the model's JSON with "verbs" and "now" as a record: what somebody is said to be at the end of a sentence and no deed told becomes the end of their last deed, or a quiet deed */
/** {who: state}, also when it came as a list of rows */
const table = (v: unknown): Record<string, unknown> => (Array.isArray(v) ? Object.fromEntries(v.flatMap((x) => { const q = (x ?? {}) as Record<string, unknown>, k = q.who ?? q.id, is = q.is ?? q.now ?? q.state; return typeof k === "string" && is !== undefined ? [[k, is] as const] : []; })) : v && typeof v === "object" ? (v as Record<string, unknown>) : {});
/** the same answer with `start`, `things` and every `now` as tables */
export const tidy = (o: Record<string, unknown>): Record<string, unknown> => ({ ...o, start: table(o.start), things: table(o.things), beats: (Array.isArray(o.beats) ? o.beats : []).filter((b) => b && typeof b === "object").map((b: Record<string, unknown>) => ({ ...b, now: table(b.now) })) });
export function recordNow(o: Record<string, unknown> | null, sentences: Sentence[], known: Rec["places"] = [], said: Said = {}): Rec | null {
  if (!o) return null; o = tidy(o); const start0 = o.start as Record<string, unknown>, things0 = o.things as Record<string, unknown>, one = (v: unknown) => (typeof v === "string" ? v.split(";")[0].replace(/^(?=(?:on|in|under|beside|behind|at|before) \S)/, /* (a place without a pose) */ "stand ") : v);
  const beats = (Array.isArray(o.beats) ? o.beats : []) as Record<string, unknown>[];
  const rec = recordOf({ ...o, start: Object.fromEntries(Object.entries(start0).map(([k, v]) => [k, one(v)])), things: Object.entries(things0).map(([id, is]) => ({ id, is })), beats: beats.map((b) => ({ ...b, deeds: (Array.isArray(b.deeds) ? b.deeds : []).map((d: Record<string, unknown>) => ({ ...d, end: one(d.end) })) })) }, sentences, known); if (!rec) return null;
  const isThing = (id: string) => id in rec.things || (o.places as { has?: unknown[] }[] | undefined)?.some?.((p) => Array.isArray(p.has) && p.has.map(rid).includes(id));
  // (the kite that is stuck in the tree is his, and not in his hand)
  const stuck = new Set(Object.entries(things0).filter(([, v]) => typeof v === "string" && /^(?:stuck|caught|tangled|trapped|jammed) /.test(v)).map(([k]) => rid(k)));
  // whoever has a state is somebody
  for (const b of beats) for (const [k, v] of Object.entries((b.now ?? {}) as Record<string, unknown>)) { const id = rid(k); if (id && !rec.cast.some((c) => c.id === id) && !isThing(id) && nowIs(v).is) rec.cast.push({ id, what: id.replace(/-/g, " ") }); }
  for (const [k, v] of Object.entries(start0)) { const w = rid(k); if (rec.cast.some((c) => c.id === w)) { const at = nowIs(v).is; for (const x of nowIs(v).has ?? []) if (fine(x.id, rec) && !stuck.has(x.id) && /* (who stands at the cake has it before them, not in the hand) */ !(x.at === "hand" && (at?.of === x.id || at?.of && new RegExp(`^(?:on|in) .*\\b${at.of.split("-").pop()}$`).test(String(things0[x.id] ?? things0[x.id.replace(/-/g, " ")] ?? "").toLowerCase())))) rec.things[x.id] = `${/hand|arm|lap/.test(x.at) ? "in" : "on"} ${w} ${x.at}`; } }
  for (const b of rec.beats) {
    const raw = beats.find((x) => Math.round(Number(x.s)) === b.s), now = (raw?.now && typeof raw.now === "object" ? raw.now : {}) as Record<string, unknown>;
    for (const [k, v] of Object.entries(now)) { const w = rid(k), n = nowIs(v), last = b.deeds.filter((d) => d.who === w).pop(); if (n.is && last) last.end = n.is; for (const x of n.has ?? []) if (fine(x.id, rec) && !(x.id in rec.things)) rec.things[x.id] = "in place"; if (n.has) n.has = n.has.filter((h) => !stuck.has(h.id) || rec.beats.some((q) => q.s <= b.s && q.deeds.some((d) => [d.to, d.with].includes(h.id) && /^(?:take|catch|pull|lift|hold|carry|give)$/.test(d.do)))); (said[b.s] ??= {})[w] = n; }
    for (const d of b.deeds) if (d.with && !(d.with in rec.things) && !rec.cast.some((c) => c.id === d.with)) rec.things[d.with] = "in place";
  }
  // (what the answer names where things are named, and what a deed is done to: the rest was only said in passing)
  clean(rec, said, [...Object.keys(things0).map(rid), ...rec.places.flatMap((p) => p.has), ...rec.beats.flatMap((b) => b.deeds.flatMap((d) => [d.to, d.with].filter((x): x is string => !!x)))]);
  for (const b of rec.beats) together(b, rec); letGo(rec, said); return rec;
}
/**
 * Slips of reading every verb by itself. A verb of two or three words ("came | out", "laughing | rose", "went | away") becomes a second deed
 * that is the first one again, or goes nowhere: it is left out and the first one counts for it. Whoever is lifted is not the one who lifts.
 * And what three or more do together is one moment, on one word, and that is what the sentence is about, not what one of them did before it.
 */
function together(b: Rec["beats"][number], rec: Rec): void {
  const out: Deed[] = [], at = (d?: Deed) => (d?.end ? `${d.end.pose} ${d.end.of ?? ""}` : "");
  for (const d0 of b.deeds) {
    let d = d0; if (/^(?:lift|carry)$/.test(d.do) && d.to && !(d.to in rec.things) && !rec.places.some((p) => p.id === d.to || p.has.includes(d.to!)) && rec.cast.some((c) => c.id === d.who) && d.end?.rel === "on" && (d.end.of === d.to || /shoulder/.test(d.end.of ?? ""))) { if (!rec.cast.some((c) => c.id === d.to)) rec.cast.push({ id: d.to, what: d.to.replace(/-/g, " "), n: 4 }); d = { ...d, who: d.to, to: d.who, end: { pose: "stand" }, then: { ...d.then, [d.who]: { ...d.end, of: d.to } } }; }
    const had = [...out].reverse().find((x) => x.who === d.who), walks = /^(?:come|go)$/.test(d.do), again = !!had && !d.then && !had.then && (had.do === d.do && had.to === d.to && had.with === d.with && (!d.how || d.how === had.how) || walks && (d.to === b.place || !d.to || GROUND.test(d.to)) && (d.to === b.place && !d.key || had.do === "ride" && (!d.end || at(d) === at(had))));
    if (again) { if (d.key) had!.key = true; if (d.end) had!.end = d.end; continue; } out.push(d);
  }
  for (const d of out) { const all = out.filter((x) => x.do === d.do && x.to === d.to && x.with === d.with); if (new Set(all.map((x) => x.who)).size < 3) continue; for (const x of all) x.word = all[0].word; if (out.indexOf(all[0]) > 0 && !all.some((x) => x.key)) { for (const x of out) delete x.key; all[0].key = true; } }
  // (whoever slips and is caught is where they are at the end because of the one who caught them)
  out.forEach((d, i) => { const by = /^(?:slip|fall)$/.test(d.do) && d.end?.of ? out.slice(i + 1).filter((x) => x.to === d.who && x.who !== d.who && /^(?:catch|pull|lift|carry|hold)$/.test(x.do)).pop() : undefined; if (by && !out.slice(i + 1).some((x) => x.who === d.who)) { by.then = { [d.who]: d.end!, ...by.then }; delete d.end; } });
  b.deeds = out;
}
/** A thing that was in somebody's hands and now flies, rolls or drops by itself, to somewhere, left those hands: they threw it, though no word says so. */
function letGo(rec: Rec, said: Said): void {
  rec.beats.forEach((b, i) => { const before = rec.beats[i - 1], k = b.deeds.findIndex((d) => !rec.cast.some((c) => c.id === d.who) && d.to), d = b.deeds[k]; if (!before || !d || !/^(?:other|go|drop|fall|turn|hit|bump)$/.test(d.do)) return;
    const who = Object.entries(said[before.s] ?? {}).find(([w, n]) => rec.cast.some((c) => c.id === w) && n.has?.some((h) => h.id === d.who && /^hand/.test(h.at)))?.[0]; if (!who || who === d.to || [...before.deeds, ...b.deeds.slice(0, k)].some((x) => x.who === who && (x.with === d.who || x.to === d.who) && /^(?:throw|shoot|drop|kick|give|put)$/.test(x.do))) return;
    b.deeds.splice(k, 0, { who, do: "throw", to: d.to, with: d.who, word: d.word, made: true }); });
}
/** what is said to be true at the end of each sentence, for everybody */
export type Said = { [s: number]: { [who: string]: ReturnType<typeof nowIs> } };
const PARTS = /^(?:world|hands?|feet|foot|face|eyes?|head|hair|mouth|arms?|legs?|knees?|fingers?|back|tears?|smile)(?:-\w+ed)?$/;
const fine = (id: string, rec: Rec) => !PARTS.test(id) && !rec.cast.some((c) => c.id === id);
const plain = (id: string) => id.replace(/-/g, " ").replace(/\d+$/, "").trim();
/** an animal or a machine, by its own name ("man in a tiger shirt" is a man) */
const noPerson = (id: string) => !!beastRecipe(plain(id)) || VEHICLE.test(plain(id)) || machineSize(plain(id)) !== undefined;
/** The sentence has it there: by its name, its kind or a word that stands for it; or its record gives it a deed, a look, somebody who acts on it or is beside it. */
function spokenOf(rec: Rec, b: Rec["beats"][number], w: string): boolean {
  const text = (n: number) => rec.sentences[n - 1]?.text ?? "", inDeed = (q: Rec["beats"][number], id: string) => q.deeds.some((d) => !d.made && ([d.who, d.to, d.with, d.end?.of, d.move?.at].includes(id) || !!d.then && id in d.then)), told = (q: Rec["beats"][number], id: string) => inDeed(q, id) || saysName(text(q.s), id, rec.cast.find((c) => c.id === id)?.what);
  if (told(b, w) || rec.sentences[b.s - 1]?.says === w) return true; if (!saysIt(text(b.s))) return false;
  const l = rec.cast.map((c) => c.id).filter(noPerson), last = rec.beats.filter((q) => q.s < b.s && l.some((id) => told(q, id))).pop(); return !!last && told(last, w);
}
const LEADS = /^(?:take|pull|hold|carry|lift|catch|ride|drive|push|hug)$/, ALONG = /\b(?:follow\w*|along|alongside|after|behind|lead\w*|led|drag\w*|tether\w*|tied|rein\w*|bring\w*|brought|walks? with)\b/, LOOSE = /\b(?:lets? go|releas\w*|frees?|unt\w+|leaves? behind)\b/;
/** Does it go where the people of this sentence go? Ridden, led, carried, driven or before their cart; or an earlier sentence has it follow somebody, and nothing since has parted them. */
function goesAlong(rec: Rec, rows: Said[number], b: Rec["beats"][number], w: string): boolean {
  const told = play(rec), end = { s: b.s, k: 0.999 }, here = new Set(rec.cast.map((c) => c.id).filter((p) => { const i = nowOf(told.is[p], end); return p !== w && !noPerson(p) && (!!i && i.pose !== "gone" && i.place === b.place || rows[p]?.is && rows[p].is!.pose !== "gone"); })), sits = (p: string) => [rows[p]?.is?.of, nowOf(told.is[p], end)?.of], mine = rows[w]?.is;
  if ([...here].some((p) => sits(p).includes(w) || rows[p]?.has?.some((h) => h.id === w)) || mine?.of && here.has(mine.of) && /^(?:on|in)$/.test(mine.rel ?? "")) return true;
  const ties = new Set<string>();
  for (const q of rec.beats) { if (q.s > b.s) break; for (const d of q.deeds) { if (d.made) continue; const how = d.how ?? "", other = d.who === w ? d.to ?? d.with : d.to === w || d.with === w ? d.who : undefined;
    if (d.who === w && d.do === "leave" || other && (LOOSE.test(how) || /^(?:drop|throw)$/.test(d.do))) ties.clear();
    else if (other && (d.who === w ? /^(?:follow|pull|carry)$/.test(d.do) || ALONG.test(how) : LEADS.test(d.do) || ALONG.test(how))) ties.add(other); } }
  return [...ties].some((x) => here.has(x) || [...here].some((p) => sits(p).includes(x)));
}
/** The record as it plays is made to agree with what was said of everybody at the end of each sentence: what no deed brought about becomes a quiet deed. */
export function align(rec: Rec, said: Said): { rec: Rec; n: number } {
  let n = 0; const ids = new Set(rec.cast.map((c) => c.id));
  // (who gives it away without having taken it had it all along, whatever is said of the one it is given to)
  const givenBy = new Map<string, { who: string; s: number }>(); for (const x of Object.keys(rec.things)) for (const b of rec.beats) { const d = b.deeds.find((q) => !q.made && [q.to, q.with].includes(x)); if (!d) continue; if (d.do === "give" && d.with === x && ids.has(d.who) && d.to !== d.who) { const m = /^in (\S+) hands?$/.exec(rec.things[x]); if (/^(?:gone|in place)$/.test(rec.things[x]) || m && m[1] === d.to) { givenBy.set(x, { who: d.who, s: b.s }); rec.things[x] = `in ${d.who} hand`; } } break; }
  for (const b of rec.beats) {
    const rows = said[b.s]; if (!rows || !b.deeds.length && Object.values(rows).every((x) => x.is?.pose === "gone")) continue; const text = rec.sentences[b.s - 1].text.trim().split(/\s+/), end = { s: b.s, k: 0.999 }, place = rec.places.find((p) => p.id === b.place)!;
    for (const [w, x] of Object.entries(rows)) { if (!ids.has(w) || /* (the sentence behind it says where they were: under the table they come out from) */ b.deeds.some((d) => d.who === w && d.made && d.do === "crawl" && d.end?.rel === "under")) continue; const told = play(rec), i = x.is, p = nowOf(told.is[w], end), here = !!p && p.pose !== "gone" && p.place === b.place, mine = b.deeds.filter((d) => d.who === w), moved = b.deeds.some((d) => d.then && w in d.then);
      // (left with the last picture, and in this one he laughs: he is there from its first word)
      if (i && i.pose !== "gone" && mine.length && !mine[0].made && !noPerson(w) && /^(?:laugh|cry|shout|call|look|sit|lie|kneel|stand|read|write|eat|drink|work|wipe|cook|hold|touch|point|wave|dance|play)$/.test(mine[0].do)) { const at0 = nowOf(told.is[w], { s: b.s, k: 0.001 }); if (at0?.pose === "gone" && told.is[w]?.some((q) => q.v.pose !== "gone" && q.a.s < b.s && q.v.place !== b.place)) { b.deeds.unshift({ who: w, do: "come", word: text[0], end: { pose: "stand" }, made: true }); n++; } }
      if (i) { const stands = i.of && (i.of === place.id || GROUND.test(i.of) || /-(?:floor|ground|road|street|highway|path|yard)$/.test(i.of) || rec.places.some((q) => q.id === i.of)) ? { pose: i.pose } : i;
        // (somebody told to be somewhere else, in another place of the story, is not in this picture)
        const away = !!i.of && i.of !== place.id && rec.places.some((q) => q.id === i.of) && !place.has.includes(i.of) && !mine.length;
        if (i.pose === "gone" || away) { if (here && !mine.length && !moved && rec.sentences[b.s - 1].says !== w && /* (what goes on around somebody goes on where they are) */ !b.deeds.some((d) => [d.to, d.with, d.end?.of].includes(w))) { b.deeds.push({ who: w, do: "leave", word: text[0], end: { pose: "gone" }, made: true }); n++; } }
        else if (!here) { /* (the crocodile of the river does not walk into the street, nor does what the story has not come to yet) */ const last = told.is[w]?.filter((q) => q.v.pose !== "gone" && (q.a.s < b.s || q.a.s === b.s && q.a.k <= end.k)).pop()?.v.place; if (!mine.length && !(last !== b.place && noPerson(w) && !spokenOf(rec, b, w) && !goesAlong(rec, rows, b, w))) { b.deeds.unshift({ who: w, do: "come", word: text[0], end: stands, made: true }); n++; } }
        else if (p.pose !== stands.pose || stands.of && p.of !== stands.of && !(stands.rel === "beside" || stands.rel === "at" && p.of)) { const last = mine[mine.length - 1]; if (last?.end && !last.made) last.end = stands; else if (!moved) b.deeds.push({ who: w, do: /^(?:sit|lie|kneel)$/.test(stands.pose) ? (stands.pose as Deed["do"]) : "stand", word: text[0], end: stands, made: true }); if (stands.of && !ids.has(stands.of) && !(stands.of in rec.things) && !place.has.includes(stands.of)) place.has.push(stands.of); n++; } }
      if (i?.pose !== "gone") for (const h of x.has ?? []) { if (!fine(h.id, rec) || !(h.id in rec.things)) continue; if (givenBy.has(h.id) && givenBy.get(h.id)!.s >= b.s && givenBy.get(h.id)!.who !== w) continue; const now = play(rec).holds.filter((q) => q.v.thing === h.id && (q.a.s < b.s || q.a.s === b.s && q.a.k < end.k) && (q.b.s > b.s || q.b.s === b.s && q.b.k > end.k))[0]?.v.who; if (now === w || now && rows[now]?.has?.some((q) => q.id === h.id)) continue;
        // (given, dropped or thrown in this very sentence: the deed knows better)
        if (b.deeds.some((d) => !d.made && (d.with === h.id || d.to === h.id) && d.who === w && /^(?:give|put|drop|throw)$/.test(d.do) || !!d.then && h.id in d.then)) continue;
        // (the fish in the net they pull, the ball they run after: nobody took it into the hand)
        const inside = /^(?:in|on) (\S+)$/.exec(rec.things[h.id])?.[1]; if (!now && (inside && inside === x.is?.of && !b.deeds.some((d) => d.who === w && d.with === h.id && !d.made) || inside && inside in rec.things && b.deeds.some((d) => [d.to, d.with].includes(inside)) || b.deeds.some((d) => d.who === w && d.to === h.id && /^(?:kick|run|go|follow|look|jump|climb|ride)$/.test(d.do)))) continue;
        const before = rec.beats.some((q) => q.s <= b.s && q.deeds.some((d) => d.with === h.id || d.to === h.id || d.then && h.id in d.then)); if (!before && !now && /place|gone/.test(rec.things[h.id])) rec.things[h.id] = `${/hand|arm|lap/.test(h.at) ? "in" : "on"} ${w} ${h.at}`; else b.deeds.push({ who: w, do: /hand|arm|lap/.test(h.at) ? "hold" : "wear", with: h.id, ...(/back|shoulder/.test(h.at) ? { part: "back" as const } : {}), word: text[0], end: nowOf(play(rec).is[w], end) && { ...(({ place: _p, ...r }) => r)(nowOf(play(rec).is[w], end)!) }, made: true }); n++; }
    }
  }
  return { rec, n };
}
type J = Record<string, unknown>;
/** the plan as short lines a person can read, and what the code itself finds doubtful in it */
export function planOf(o: J, sentences: Sentence[], names: Record<string, string>): { text: string; doubts: string[] } {
  const beats = (Array.isArray(o.beats) ? o.beats : []) as J[], cast = ((Array.isArray(o.cast) ? o.cast : []) as J[]).map((c) => String(c.id)), states: string[] = [], since = new Map<string, { v: string; s: number }>(), bare = (x: string) => x.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]/gu, "");
  const lines = sentences.map((s) => {
    const b = beats.find((x) => Math.round(Number(x.s)) === s.n), ds = ((Array.isArray(b?.deeds) ? b!.deeds : []) as J[]), now = (b?.now && typeof b.now === "object" ? b.now : {}) as J;
    for (const [k, v0] of Object.entries(now)) { const v = String(v0), i = isOf(v.split(";")[0]); if (!i) continue; const p = v.split(";")[0].trim(), had = since.get(k); if (!had || had.v !== p) since.set(k, { v: p, s: s.n }); if (/^(?:sit|lie|kneel|hang|climb|ride)$/.test(i.pose) && !i.of && had?.v !== p) states.push(`sentence ${s.n}: ${k} "${p}": on or in what?`); if (/^(?:hang|crawl|lie|kneel|crouch)$/.test(i.pose) && since.get(k)!.s === s.n - 2) states.push(`sentence ${s.n}: ${k} still "${p}"?`); }
    for (const c of cast) if (!(c in now) && !/^(?:me)$/.test(c)) { const n = names[c]; if (n && bare(s.text).includes(bare(n))) states.push(`sentence ${s.n}: ${c} is named and has no state`); }
    return `${s.n}. ${s.says ? `[${s.says} says] ` : ""}${s.text}\n   deeds: ${ds.map((d) => [d.who, d.do === "other" ? `other (${d.how ?? ""})` : d.do, d.to && `to ${d.to}`, d.with && `with ${d.with}`].filter(Boolean).join(" ")).join("; ") || "none"}\n   at the end: ${Object.entries(now).map(([k, v]) => `${k}: ${v}`).join(" | ") || "nobody"}${b?.world ? ` | world: ${(Array.isArray(b.world) ? b.world : [b.world]).map((w) => (w as J).what).join(", ")}` : ""}`;
  });
  return { text: `People: ${((Array.isArray(o.cast) ? o.cast : []) as J[]).map((c) => `${c.id} (${c.what ?? ""})`).join(", ")}\nThings before sentence 1: ${Object.entries((o.things ?? {}) as J).map(([k, v]) => `${k} ${v}`).join(", ")}\nBefore sentence 1: ${Object.entries((o.start ?? {}) as J).map(([k, v]) => `${k}: ${v}`).join(" | ")}\n${lines.join("\n")}`, doubts: states.slice(0, 12) };
}
/** the short lines of the second look, written into the plan */
export function mend(o0: J, sentences: Sentence[], states: string): { o: J; n: number } {
  const o = structuredClone(o0), beats = (Array.isArray(o.beats) ? o.beats : []) as J[], cast = ((Array.isArray(o.cast) ? o.cast : (o.cast = [])) as J[]); let n = 0; const beat = (s: number): J | undefined => { if (!sentences.some((q) => q.n === s)) return undefined; let b = beats.find((x) => Math.round(Number(x.s)) === s); if (!b) { b = { s, place: beats.filter((x) => Number(x.s) < s).pop()?.place, deeds: [], now: {} }; beats.push(b); beats.sort((x, y) => Number(x.s) - Number(y.s)); o.beats = beats; } if (!Array.isArray(b.deeds)) b.deeds = []; if (!b.now || typeof b.now !== "object") b.now = {}; return b; };
  const rows = (t: string) => t.split("\n").map((l) => l.replace(/^[\s*`-]+/, "").split("|").map((x) => x.trim())).filter((c) => c.length > 2 && /^\d+$/.test(c[0].replace(/^sentence\s+/i, ""))).map((c) => ({ s: Number(c[0].replace(/\D/g, "")), who: rid(c[1]), v: c[2], w: c[3] ?? "" })), text = sentences.map((s) => s.text).join(" "), isCast = (id: string) => cast.some((c) => rid(c.id) === id);
  for (const r of rows(states)) { const b = beat(r.s); if (!b || !r.who) continue; if (r.who === "world") { b.world = [...(Array.isArray(b.world) ? b.world : b.world ? [b.world] : []), ...r.v.split(",").map((x) => ({ what: x.trim().split(/\s/)[0].toLowerCase() }))]; n++; continue; }
    if (!isCast(r.who)) { const m = /^(?:lies? |lying )?((?:on|in|under|beside|behind|at|before|above)\s+.+)$/i.exec(r.v); if (!m) continue; const all = (o.things ??= {}) as J, noun = nounOf(r.who), had0 = noun && sameOne(noun, Object.keys(all).map(rid)); /* (a thing nobody named is not there because the checker says so) */ if (!noun || !had0 && !textHas(text, noun)) continue; r.who = had0 || noun; const l = b.deeds as J[]; if (!(r.who in all) || !beats.some((x) => Number(x.s) < r.s && ((x.deeds ?? []) as J[]).some((d) => rid(d.with) === r.who || rid(d.to) === r.who)) && /place/.test(String(all[r.who]))) all[r.who] = m[1]; else { const d = [...l].reverse().find((x) => rid(x.with) === r.who || rid(x.to) === r.who || rid(x.who) === r.who) ?? l[l.length - 1]; if (d) d.then = { ...((d.then as J) ?? {}), [r.who]: m[1] }; } n++; continue; }
    const now = b.now as J, key = Object.keys(now).find((k) => rid(k) === r.who) ?? r.who, old = now[key], i = isOf(r.v.split(";")[0]); if (!i) continue; const had = r.v.includes(";") || i.pose === "gone" ? r.v : `${r.v}${typeof old === "string" && old.includes(";") ? `;${old.split(";").slice(1).join(";")}` : ""}`; now[key] = had; n++;
    // (what was wrong goes on being wrong in the sentences behind it, until they do something)
    for (const x of beats) if (Number(x.s) > r.s) { const m = (x.now ?? {}) as J; if (((x.deeds ?? []) as J[]).some((d) => rid(d.who) === r.who) || m[key] !== old || old === undefined) break; m[key] = had; } }
  return { o, n };
}
