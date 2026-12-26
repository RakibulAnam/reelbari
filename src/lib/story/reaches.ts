/**
 * WHERE A DEED REALLY ENDS. The record says "jumps on his head", "hides in the wardrobe", "runs out with her in his arms", and the state
 * beside it says only that somebody stands or is gone. Each rule here is about a kind of going and holds for every body; the words it knows,
 * English and Bangla, are in rules.ts. It comes after poses.ts, and twice is once.
 */
import { ANIMAL, VEHICLE } from "./repair"; import { alreadySo, armsOut, asleepIn, claspsIn, filesOut, halfWord, inItsInside, looksUnder, ontoShoulders, rollsOff, rousedIn } from "./rules";
import type { Deed, Is, Rec } from "./types";

const plain = (id: string) => id.replace(/-/g, " ");
/** what a grown-up fits into, standing or sitting */ export const TALL_HOLLOW = /(?:^|-)(?:cupboard|wardrobe|almirah|almari|closet|locker)$/;
/** what somebody sits in with head and shoulders out of it */ export const LOW_HOLLOW = /(?:^|-)(?:box|crate|carton|chest|trunk|basket|barrel|drum|sack|bag|suitcase|laundry-basket|bin)$/;
export const isHollow = (id: string): boolean => TALL_HOLLOW.test(id) || LOW_HOLLOW.test(id);

export function reaches(rec0: Rec): Rec {
  const rec: Rec = structuredClone(rec0), cast = new Set(rec.cast.map((c) => c.id)), beast = (id: string) => { const c = rec.cast.find((q) => q.id === id); return !!c && (!!c.living || ANIMAL.test(plain(id)) || ANIMAL.test(c.what)); }, text = (s: number) => rec.sentences.find((q) => q.n === s)?.text ?? "", said = (d: Deed) => `${d.how ?? ""}`;
  const all = rec.beats.flatMap((b, i) => b.deeds.map((d) => ({ b, i, d }))), now = (id: string, b: number, k: number): Is | undefined => { let is: Is | undefined = rec.start[id]; rec.beats.slice(0, b + 1).forEach((q, i) => q.deeds.forEach((d, j) => { if (i === b && j >= k) return; const t = d.then?.[id]; if (t && typeof t !== "string") is = t; if (d.who === id && d.end) is = d.end; })); return is; };

  // 0. "a frog, and another" and then "the frogs" are the same animals, unless the second lot is told to come
  for (const c of [...rec.cast]) { const many = rec.cast.find((q) => q !== c && beast(c.id) && (q.id === `${c.id}s` || q.id === `${c.id}es`)); if (!many || all.some((x) => x.d.who === many.id && x.d.do === "come" && !x.d.made) || all.some((x) => x.d.who === c.id && x.d.to === many.id || x.d.who === many.id && x.d.to === c.id)) continue;
    const own = (id: string) => all.findIndex((x) => x.d.who === id && !x.d.made), one = own(c.id), lot = own(many.id); if (one < 0 || lot < one) continue; const re = (id: string | undefined) => (id === many.id ? c.id : id);
    for (const { d } of all) { d.who = re(d.who)!; if (d.to) d.to = re(d.to); if (d.end?.of) d.end = { ...d.end, of: re(d.end.of) }; if (d.then) d.then = Object.fromEntries(Object.entries(d.then).map(([k, v]) => [re(k)!, typeof v !== "string" && v.of ? { ...v, of: re(v.of) } : v])); }
    for (const b of rec.beats) { if (b.about) b.about = re(b.about)!; if (b.feel && many.id in b.feel) { const { [many.id]: f, ...rest } = b.feel; b.feel = { [c.id]: f, ...rest }; } } c.n = Math.max(c.n ?? 1, many.n ?? 1, 2); rec.cast = rec.cast.filter((q) => q !== many); cast.delete(many.id); delete rec.start[many.id]; }

  // 1. INTO A CUPBOARD, A CHEST, A SACK: whoever hides in it or is found in it is in it, sitting, and seen there; it stands open (studio/pieces.ts)
  for (const { b, d } of all) {
    if (!cast.has(d.who) || beast(d.who) || !d.end) continue; const into = d.end.rel === "in" && d.end.of && isHollow(d.end.of) ? d.end.of : d.do === "hide" && d.to && isHollow(d.to) && (inItsInside(said(d)) || inItsInside(text(b.s))) ? d.to : undefined; if (!into) continue;
    if (d.end.pose === "gone" && d.do !== "hide") continue; d.end = { pose: "sit", rel: "in", of: into };
  }
  // (who is found there was there all along: from the first picture of the scene, not from the word that names them)
  for (const [i, b] of rec.beats.entries()) {
    if (i && rec.beats[i - 1].place === b.place) continue; const here: Rec["beats"] = []; for (const q of rec.beats.slice(i)) { if (q.place !== b.place) break; here.push(q); }
    for (const c of rec.cast) {
      const own = (d: Deed) => d.who === c.id && !d.made, q = here.find((x) => x.deeds.some(own)), d = q?.deeds.find(own), is = d?.end; if (!q || !d || !is?.of || !(asleepIn(said(d)) || is.rel === "in" && isHollow(is.of) || alreadySo(text(q.s))) || !(d.do === "hide" && alreadySo(text(q.s))) && /^(?:hide|go|run|climb|jump|come|crawl|leave)$/.test(d.do) || !/^(?:sit|lie)$/.test(is.pose)) continue;
      for (const x of here.slice(0, here.indexOf(q) + 1)) x.deeds = x.deeds.filter((y) => !(y.made && y.who === c.id && /^(?:come|stand)$/.test(y.do))); const was = now(c.id, i, 0); if (was?.pose === is.pose && was.of === is.of) continue; if (!i) rec.start[c.id] = { ...is }; else b.deeds.unshift({ who: c.id, do: is.pose === "lie" ? "lie" : "sit", ...(asleepIn(said(d)) ? { how: "is asleep" } : {}), word: text(b.s).split(/\s+/)[0], made: true, end: { ...is } } as Deed);
    }
  }

  // 2. CARRIED ALL THE WAY: taken into the arms they are on whoever took them, and go where that one goes; a team that lifts somebody onto its shoulders has them up there
  for (const { b, d } of all) {
    const x = d.to; if (!x || x === d.who || d.with && cast.has(d.with) || !cast.has(x) || beast(x) || !cast.has(d.who) || !/^(?:lift|carry|take|pull|hold)$/.test(d.do)) continue; const v = d.then?.[x], up = ontoShoulders(said(d)) || ontoShoulders(text(b.s)) && !said(d);
    if ((claspsIn(said(d)) || up) && (!v || typeof v !== "string" && /^(?:stand|ride|sit)$/.test(v.pose) && (!v.of || v.of === d.who))) d.then = { ...d.then, [x]: { pose: "ride", rel: "on", of: d.who } };
  }

  // (whom somebody is brought to is not lifted: "carries the kitten down to the girl")
  for (const { d } of all) { const x = d.to, v = x ? d.then?.[x] : undefined; if (!x || !v || typeof v === "string" || !d.with || d.with === x || !cast.has(d.with) || !cast.has(x) || v.pose !== "ride" || v.of !== d.who) continue; const { [x]: _x, ...rest } = d.then!; void _x; d.then = { ...rest, ...(rest[d.with] ? {} : { [d.with]: { pose: "ride" as const, rel: "on" as const, of: d.who } }) }; }
  // (brought to somebody they are still with the one who brings them; giving them away is another word)
  for (const { d } of all) { const y = d.with; if (!y || !/^(?:carry|take|go|come|climb)$/.test(d.do) || !cast.has(y) || !cast.has(d.who) || !d.to || !cast.has(d.to)) continue; const v = d.then?.[y]; if (v && typeof v !== "string" && v.of === d.to) { const { [y]: _v, ...rest } = d.then!; void _v; d.then = { ...rest, [y]: { pose: "ride", rel: "on", of: d.who } }; } }
  // (on the hat somebody wears, on the bag on their back: on that person)
  const worn = (id: string | undefined): { who: string; part: string } | undefined => { const m = /^(?:on|in) (\S+) (head|back|shoulder|lap)\b/.exec(id ? rec.things[id] ?? "" : ""); return m && cast.has(m[1]) ? { who: m[1], part: m[2] } : undefined; };
  for (const { d } of all) { const on = d.end?.rel === "on" && beast(d.who) ? worn(d.end.of) : undefined; if (!on || on.who === d.who) continue; if (d.to === d.end!.of) d.to = on.who; d.end = { ...d.end!, of: on.who }; if (!said(d).includes(` on the ${on.part}`)) d.how = `${said(d)} on the ${on.part}`.trim(); }
  // (who wakes up on a bench that is not in this place has got up from it)
  for (const { b, d } of all) if (cast.has(d.who) && rousedIn(said(d)) && d.to && !cast.has(d.to) && /^(?:sit|lie)$/.test(d.end?.pose ?? "") && !rec.places.find((q) => q.id === b.place)?.has.includes(d.to) && rec.places.some((q) => q.has.includes(d.to!))) { d.do = "stand"; delete d.to; d.end = { pose: "stand" }; }

  // 3. WHO SITS ON SOMEBODY goes along: a leaving that only code made is dropped, and both are gone together
  for (const [i, b] of rec.beats.entries()) for (const [k, d] of [...b.deeds].entries()) {
    if (!cast.has(d.who) || !d.end) continue; const riders = rec.cast.filter((c) => { if (c.id === d.who) return false; const is = now(c.id, i, k); return is?.rel === "on" && is.of === d.who; }).map((c) => c.id); if (!riders.length) continue;
    for (const w of riders) { b.deeds = b.deeds.filter((q) => !(q.made && q.who === w && q.end?.pose === "gone")); if (d.end.pose !== "gone") continue;
      /* (they are carried out of the picture, not set down before it: gone from the next scene on) */ const next = rec.beats[i + 1]; if (next && !next.deeds.some((q) => q.who === w) && !next.deeds.some((q) => q.made && q.then?.[w])) next.deeds.unshift({ who: w, do: "leave", word: text(next.s).split(/\s+/)[0], made: true, end: { pose: "gone" } } as Deed); }
  }

  // (up on somebody who walks on into the next place, they are up there in its first picture)
  for (const [i, b] of rec.beats.entries()) { if (!i || rec.beats[i - 1].place === b.place) continue;
    for (const c of rec.cast) { const is = now(c.id, i, 0), first = b.deeds.find((d) => d.who === c.id); if (is?.rel !== "on" || !is.of || !cast.has(is.of) || !beast(c.id) || now(is.of, i, 0)?.pose === "gone" || first?.made || !b.deeds.some((d) => d.who === is.of) || first && !(first.end?.rel === "on" && first.end.of === is.of)) continue;
      const seat = rec.beats.slice(0, i).flatMap((q) => q.deeds).filter((d) => d.who === c.id && d.end?.of === is.of).pop()?.how; b.deeds.unshift({ who: c.id, do: "sit", ...(seat ? { how: seat } : {}), word: text(b.s).split(/\s+/)[0], made: true, end: { ...is, place: undefined } as Is } as Deed); } }

  // 4. ARMS SPREAD WIDE are that person's own arms: nobody is hugged and nothing is rubbed
  for (const { d } of all) if (cast.has(d.who) && armsOut(said(d)) && /^(?:other|reach|hold|hug|wave|stand|open)$/.test(d.do)) { d.do = "other"; delete d.move; if (d.to && cast.has(d.to)) delete d.to; }

  // 5. OUT OF THE DOOR, in a line or alone: they are gone when it is told, unless they still do something there
  for (const { b, i, d } of all) {
    if (!cast.has(d.who) || d.end?.pose !== "stand" || d.end.of || !/^(?:go|run|leave|other|follow)$/.test(d.do) || !filesOut(said(d))) continue;
    const later = rec.beats.slice(i).some((q, n) => q.place === b.place && q.deeds.some((x, m) => x.who === d.who && (n || m > b.deeds.indexOf(d)))); if (later) continue; d.end = { pose: "gone" }; if (d.do === "other") d.do = "go";
    // (the door is that of the room they are in: a place that is only its door shows nobody the way out)
    const p = rec.places.find((q) => q.id === b.place), home = i ? rec.places.find((q) => q.id === rec.beats[i - 1].place) : undefined; if (p && home && home.in && /(?:^|-)(?:door|doorway|gate|exit)$/.test(p.id) && !p.has.length) { b.place = home.id; if (!home.has.includes(p.id)) home.has.push(p.id); }
  }

  // 6. A LOOK UNDER SOMETHING goes down to it, whatever it is: a bridge, a table, a leaf
  for (const { d } of all) if (cast.has(d.who) && !beast(d.who) && /^(?:search|look|other|bend)$/.test(d.do) && looksUnder(said(d)) && d.to && !cast.has(d.to) && /^(?:stand|crouch|bend|kneel)$/.test(d.end?.pose ?? "stand") && (!d.end?.of || d.end.of === d.to)) { d.do = "search"; d.end = { pose: "kneel", rel: "at", of: d.to }; }

  // (two looks told with one verb, "under the bridge and behind the temple": the second begins at its own half of the sentence)
  for (const b of rec.beats) for (const [k, d] of b.deeds.entries()) { const n = b.deeds.slice(0, k).filter((q) => q.who === d.who && !q.made && (q.do === d.do || /^(?:look|search)$/.test(q.do) && /^(?:look|search)$/.test(d.do)) && q.word === d.word && q.to !== d.to).length, w = n ? halfWord(text(b.s).split(/\s+/), n) : undefined; if (w && !b.deeds.some((q) => q !== d && q.word === w)) d.word = w; }

  // 7. A CAR, A VAN that somebody pushes, opens or looks into is where they are
  for (const { b, d } of all) { const v = d.to; if (!v || !cast.has(d.who) || cast.has(v) || !(v in rec.things) || !VEHICLE.test(plain(v)) || !/^(?:push|pull|look|open|search|wipe|touch|work|stand)$/.test(d.do)) continue; const p = rec.places.find((q) => q.id === b.place); if (p && !p.in && !p.has.includes(v) && rec.places.some((q) => q.has.includes(v))) p.has = [...p.has, v]; }
  // (one that rolls off without anybody is gone: it does not stand there shaking)
  for (const { b, i, d } of all) if (!cast.has(d.who) && d.who in rec.things && VEHICLE.test(plain(d.who)) && /^(?:other|go|run|leave)$/.test(d.do) && rollsOff(said(d)) && !rec.beats.slice(i).some((q, n) => q.place === b.place && q.deeds.some((x, m) => (x.who === d.who || x.to === d.who) && (n || m > b.deeds.indexOf(d))))) { d.do = "leave"; delete d.move; delete d.to; d.end = { pose: "gone" }; }

  // 8. DOWN THE ROPE, UP THE LADDER, and the next sentence is somewhere else: they have come off it and stand there
  for (const [i, b] of rec.beats.entries()) { if (!i || rec.beats[i - 1].place === b.place) continue;
    for (const c of rec.cast) { const is = now(c.id, i, 0); if (!is || !/^(?:climb|hang)$/.test(is.pose) || !is.of || cast.has(is.of) || b.deeds.some((d) => d.who === c.id && (!d.made || d.end && d.end.pose !== is.pose) && b.deeds.indexOf(d) === 0)) continue; if (rec.places.find((q) => q.id === b.place)?.has.includes(is.of) && rec.beats.slice(i).some((q) => q.place === b.place && q.deeds.some((d) => d.who === c.id && d.end?.of === is.of))) continue;
      b.deeds.unshift({ who: c.id, do: "stand", word: text(b.s).split(/\s+/)[0], made: true, end: { pose: "stand" } } as Deed); } }
  return JSON.stringify(rec) === JSON.stringify(rec0) ? rec0 : rec;
}
