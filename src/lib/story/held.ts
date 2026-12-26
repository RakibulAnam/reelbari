import { wornKindOf } from "../../remotion/stage/worn";
import { ANIMAL, GROUND, VEHICLE } from "./repair";
import { headsIn, inTwo, isDhol, isSurf, saysThing } from "./rules"; import { sizeOf } from "./sizes";
/** small and flat enough for a pocket */
export const pocketed = (id: string): boolean => (sizeOf([id.replace(/-/g, " ")]) ?? 1) <= 0.3 && !/(?:^|-)(?:candle|lamp|lantern|diya|torch|cup|mug|glass|bowl|plate|pot|jar|kettle|teapot|cake|egg|ball|football|flowers?|knife|bread|loaf|hat|cap|helmet|shoes?|boots?)$/.test(id);
import type { Deed, Rec } from "./types";

/**
 * IN WHOSE HAND A THING IS WHEN THE STORY BEGINS, AND WHAT HAPPENS TO IT AT ITS WORD. A record lists its things with a place, and a model that
 * has no place for one writes "on ground" or "in place": then a man walks home beside his new umbrella. Here the deeds decide: who walks,
 * carries or comes home with a thing has it in the hand from the first picture; what is bought or ordered is not there before that; what is
 * put on was with whoever puts it on, or on somebody else's head; a second one is a thing of its own; what is torn in two is two things.
 */
const LOOSE = /^(?:in place|(?:on|at|in) (?:the )?(?:ground|floor|road|street|path|pavement|beach|sand|grass|yard|field|market|bazaar|shop|place))$/;
const BUYS = /^(?:goes and |went and )?(?:buys?|bought|buying|purchas\w+)\b/, ORDERS = /\b(?:orders?|ordered|ordering|asks? for|sends? for|calls? for)\b/;
const TOTES = /^(?:go|come|run|follow|leave|climb|ride|carry|hold)$/, USES = /^(?:open|read|play|wave|eat|drink|write|call|work)$/, NAMES = ["second", "third", "fourth", "fifth"];
/** what only a place holds: nobody has it in a hand */
const FIXED = /(?:^|-)(?:ladder|rope|wall|railing|rail|door|gate|table|desk|bed|sofa|bench|chair|tree|branch|pole|post|pillar|stairs?|fence|window|stove|oven|counter|cart|wheel|steering-wheel|handle|knob|edge|ledge|bar|swing|curtain|fire)$/;
/** what is there to be eaten, by whoever gets it */
const FOOD = /(?:^|-)(?:bread|loaf|roti|ruti|biscuit|cake|rice|grass|hay|leaf|leaves|carrot|banana|apple|mango|fish|meat|bone|sausage|sandwich|corn|cabbage|lettuce|peas|fruit|food|sweets?|cheese|ice-cream)$/;
const how0 = (d: Deed) => (d.how ?? "").toLowerCase(), last = (id: string) => id.split("-").pop()!;
const child = (c: Rec["cast"][number]) => c.age === "child" || /\b(?:child|kid|boy|girl|baby|toddler|son|daughter)\b/.test(`${c.id.replace(/-/g, " ")} ${c.what}`.toLowerCase());

/** changes the record it is given */
export function inHand(rec: Rec): void {
  const things = rec.things, cast = new Set(rec.cast.map((c) => c.id)), beast = (id: string) => { const c = rec.cast.find((q) => q.id === id); return !!c && (!!c.living || ANIMAL.test(`${c.id.replace(/-/g, " ")} ${c.what}`)); };
  const all = () => rec.beats.flatMap((b) => b.deeds.filter((d) => !d.made).map((d) => ({ b, d }))), text = (s: number) => rec.sentences[s - 1]?.text ?? "", first = (s: number) => text(s).trim().split(/\s+/)[0] ?? "";
  const free = (id: string) => !!id && !cast.has(id) && !FIXED.test(id) && !VEHICLE.test(id.replace(/-/g, " ")) && !GROUND.test(id) && !rec.places.some((p) => p.id === id), of = (id: string) => all().filter(({ d }) => d.with === id || d.to === id || d.who === id || !!d.then && id in d.then);
  const unmade = (id: string, who?: string) => { for (const b of rec.beats) b.deeds = b.deeds.filter((d) => !(d.made && (d.with === id || d.to === id) && (!who || d.who === who) && /^(?:hold|take|carry|throw|put|wear)$/.test(d.do))); };
  const early = (id: string, s: number) => rec.sentences.some((q) => q.n < s && saysThing(q.text, id)), mineOf = (at: string) => /^(?:in|on) (\S+)(?: (?:hands?|arms?|head|eyes|face|nose|neck|mouth|lap|shoulders?|pocket|back|body|waist))?$/.exec(at)?.[1], mine = (id: string) => mineOf(things[id] ?? "");

  /** on whose shoulder, back or head it is from this deed on, as the record or its words have it */
  const upon = (d: Deed, id: string): string | undefined => { const v = d.then?.[id], m = /\bon(?:to)? (?:his|her|their|its|one|the) (?:[a-z]+ )?(shoulder|back|head)s?\b/.exec(how0(d))?.[1]; return typeof v === "string" ? v : m && d.with === id ? `on ${d.who} ${m}` : undefined; };
  const called = (id: string, as: string) => { const n = (x: string) => (x === id ? as : x); things[as] = things[id]; delete things[id]; for (const p of rec.places) p.has = p.has.map(n); for (const b of rec.beats) { if (b.about === id) b.about = as; for (const d of b.deeds) { d.who = n(d.who); if (d.to) d.to = n(d.to); if (d.with) d.with = n(d.with); if (d.end?.of) d.end.of = n(d.end.of); if (d.move?.at) d.move.at = n(d.move.at); if (d.then) d.then = Object.fromEntries(Object.entries(d.then).map(([k, v]) => [n(k), v])); } } };

  // "the three of us ate": who tells it is one of them, and is seen
  for (const b of rec.beats) {
    const n = headsIn(text(b.s)); if (!n?.me || rec.sentences[b.s - 1]?.says) continue; const folk = rec.cast.filter((c) => !beast(c.id)); if (folk.length !== n.n - 1 || folk.some((c) => (c.n ?? 1) > 1 || /^(?:me|i|narrator|teller|self|ami)$/.test(c.id))) continue;
    const lead = b.deeds.find((d) => !d.made && cast.has(d.who)); if (!lead) continue; const kin = folk.some((c) => /\b(?:mother|father|mom|mum|dad|parents?)\b/.test(`${c.id} ${c.what}`.toLowerCase()));
    rec.cast.push({ id: "teller", what: kin ? "the ten year old child of the family" : "a young person, a friend of theirs", ...(kin ? { age: "child" as const } : { age: "young" as const }) }); cast.add("teller"); rec.start.teller = { pose: "gone" };
    b.deeds.unshift({ who: "teller", do: "come", word: first(b.s), end: { pose: "stand" }, made: true }); b.deeds.push(...b.deeds.filter((d) => !d.made && d.who === lead.who).map((d): Deed => { const { key: _k, then: _t, ...x } = structuredClone(d); return { ...x, who: "teller" }; })); break;
  }

  // ("lamp-held-high" is the lamp, held high)
  for (const x of Object.keys(things)) { const id = /^(.+?)-(?:held|being|in|on|at|under|above|over|raised|lying|hanging|that|which|with)-.+$/.exec(x)?.[1]; if (id && id in things && free(x)) { const at = things[id]; called(x, id); things[id] = at; } }
  // (what somebody rides a wave on is no writing board)
  if ("board" in things && rec.sentences.some((q) => isSurf(q.text))) called("board", "surfboard");
  // (a dhol hangs before the belly and is as long as an arm: no snare drum)
  if ("drum" in things && !("dhol" in things) && rec.sentences.some((q) => isDhol(q.text))) called("drum", "dhol");

  for (const { b, d } of all()) {
    // ("puts the crown on his head" is putting it on, whatever verb the record has for it)
    { const x = d.with ?? d.to; if (/^(?:put|take|other|hold)$/.test(d.do) && x && x in things && cast.has(d.who) && wornKindOf(x.replace(/-/g, " ")) && (!d.with || !d.to || !cast.has(d.to) || d.to === d.who) && new RegExp(`^(?:puts?|slips?|pulls?|sets?|places?) (?:on\\b.*\\b${last(x)}|(?:[a-z]+ ){0,4}${last(x)} on(?:to)?(?: (?:his|her|their|its|own) (?:[a-z]+ )?(?:head|eyes|nose|face|neck|ears))?$)`).test(how0(d))) { d.do = "wear"; d.with = x; delete d.to; delete d.part; if (d.then) { const { [x]: _, ...left } = d.then; if (Object.keys(left).length) d.then = left; else delete d.then; } } }
    // (presses the letter to her chest: the letter, whatever else she has)
    if (/^(?:hold|hug|other|touch|carry|put|take)$/.test(d.do) && cast.has(d.who) && /\b(?:to|against) (?:his|her|their|its) (?:chest|heart|breast)\b/.test(how0(d))) { const x = [d.to, d.with].filter((q): q is string => !!q && q in things && free(q)).sort((p, q) => (how0(d).indexOf(last(p)) + 999) % 999 - (how0(d).indexOf(last(q)) + 999) % 999)[0]; if (x) { d.do = "other"; d.with = x; delete d.to; d.move = { by: "hands", path: "hold", at: "own chest" }; d.then = { ...d.then, [x]: `in ${d.who} hands` }; } }
    // (holds the lid up like a shield: it is the lid that is in the hand)
    if (/^(?:hold|carry)$/.test(d.do) && !d.with && d.to && d.to in things && free(d.to) && cast.has(d.who) && !/\bon ?to\b/.test(how0(d))) { d.with = d.to; delete d.to; }
    if (d.with && cast.has(d.who) && /^(?:hold|lift|other|carry)$/.test(d.do) && /\b(?:shield|before (?:his|her|their) (?:face|chest|body))\b/.test(how0(d))) { d.do = "other"; d.move = { by: "hands", path: "hold", at: "own front" }; d.then = { ...d.then, [d.with]: `in ${d.who} hands` }; }
    // lifting a lamp puts nobody on anybody's shoulders
    if (d.with && !cast.has(d.with) && d.then) for (const [x, v] of Object.entries(d.then)) if (cast.has(x) && typeof v !== "string" && v.of === d.who && /^(?:ride|lie)$/.test(v.pose) && !/\b(?:him|her|them|carr\w+|back|shoulders?|arms|lap)\b/.test(how0(d)) && !x.split("-").some((w) => how0(d).includes(w))) { const { [x]: _, ...left } = d.then ?? {}; if (Object.keys(left).length) d.then = left; else delete d.then; }
    if (d.do === "lift" && d.with && d.with in things && d.to && cast.has(d.to) && !d.to.split("-").some((w) => how0(d).includes(w))) delete d.to;
    // "a second sandwich" is not the first one, which somebody else has
    const id = d.with && d.with in things ? d.with : d.to && d.to in things ? d.to : undefined, w = id ? last(id) : ""; if (!id || cast.has(id) || !cast.has(d.who) || !new RegExp(`\\b(?:second|another|one more|spare|extra)\\s+(?:[a-z]+\\s+)?${w}`).test(how0(d)) || /^(?:second|another|spare|extra)-/.test(id) || !of(id).some((q) => q.d !== d && (q.b.s < b.s || q.b === b && b.deeds.indexOf(q.d) < b.deeds.indexOf(d)))) continue;
    const twin = `second-${id}`, box = d.to && d.to !== id && !cast.has(d.to) && d.to in things ? d.to : undefined; things[twin] = box ? `in ${box}` : d.do === "give" ? `in ${d.who} hand` : "gone"; let on = false;
    for (const q of all()) { if (q.d === d) on = true; if (!on || q.d.who !== d.who) continue; if (q.d.with === id) q.d.with = twin; if (q.d.to === id) q.d.to = twin; if (q.d.then && id in q.d.then) { q.d.then[twin] = q.d.then[id]; delete q.d.then[id]; } } if (/^(?:take|hold|lift)$/.test(d.do)) d.then = { ...d.then, [twin]: d.then?.[twin] ?? `in ${d.who} hand` };
  }

  // (a hat off somebody else's head onto the own one never lies in the hand: the hand goes there, and it is on)
  for (const b of rec.beats) b.deeds.forEach((d, i) => { const n = b.deeds.slice(i + 1).find((x) => !x.made && x.who === d.who); if (d.made || !/^(?:take|takeoff|lift)$/.test(d.do) || !d.with || !d.to || !cast.has(d.to) || d.to === d.who || !n || n.do !== "wear" || n.with !== d.with) return; d.do = "touch"; d.part = "head"; delete d.with; if (d.then) { const { [n.with]: _, ...left } = d.then; if (Object.keys(left).length) d.then = left; else delete d.then; } });

  for (const { b, d } of all()) {
    const x = d.with ?? d.to; if (!x || !(x in things) || !free(x) || !cast.has(d.who) || d.made || !wornKindOf(x.replace(/-/g, " "))) continue; const before = of(x).some((q) => q.b.s < b.s || q.b === b && b.deeds.indexOf(q.d) < b.deeds.indexOf(d));
    // ("was wearing a tiny cap" says how somebody looks: it is on from the first picture; "puts on" is a deed)
    if (!before && /^(?:wear|other|stand)$/.test(d.do) && /^(?:wears|(?:is |was |stands |sits )?wearing)\b/.test(how0(d)) && !(mine(x) && mine(x) !== d.who)) { things[x] = `on ${d.who} ${/scarf|necklace|garland|mala|tie|medal/.test(x) ? "neck" : /glass|goggle/.test(x) ? "eyes" : "head"}`; d.do = "stand"; delete d.with; delete d.part; if (d.to === x) delete d.to; if (d.then && x in d.then) { const { [x]: _, ...left } = d.then; if (Object.keys(left).length) d.then = left; else delete d.then; } continue; }
    // (what is put back on was off until then, in the hand of whoever puts it on)
    if (/^(?:put|wear)$/.test(d.do) && /\bback on\b/.test(how0(d)) && things[x] === `on ${d.who} head` && !of(x).some((q) => q.b.s <= b.s && q.d !== d && q.d.who === d.who && /^(?:take|takeoff|lift|put|throw|drop)$/.test(q.d.do))) things[x] = `in ${d.who} hand`;
  }

  // two who tear at one thing have hold of it at the same word, and one of them had it
  for (const b of rec.beats) for (const d of b.deeds) {
    const x = d.with ?? d.to, o = x && x in things && free(x) && cast.has(d.who) && !d.made && /^(?:pull|take|hold|other)$/.test(d.do) && /\b(?:pull|tug|yank|grab|snatch|wrestl|fight)/.test(how0(d)) ? b.deeds.slice(b.deeds.indexOf(d) + 1).find((y) => !y.made && y.who !== d.who && cast.has(y.who) && (y.with ?? y.to) === x && (y.do === "pull" || d.do === "pull") && /^(?:pull|take|hold|other)$/.test(y.do) && /\b(?:pull|tug|yank|grab|snatch|wrestl|fight)/.test(how0(y))) : undefined; if (!x || !o) continue;
    for (const y of [d, o]) { y.do = "pull"; y.to = x; delete y.with; delete y.part; } o.word = d.word; if (LOOSE.test(things[x]) && of(x)[0]?.d === d) things[x] = `in ${d.who} hand`;
  }

  // what is ordered comes later: nobody has it before they eat it, and then each of them has their own
  for (const id of Object.keys(things)) {
    if (!free(id)) continue; const uses = of(id), o = uses[0]; if (!o || !cast.has(o.d.who) || !ORDERS.test(how0(o.d)) || o.d.do === "take" || early(id, o.b.s)) continue; things[id] = "gone"; if (o.d.to === id) delete o.d.to; if (o.d.with === id) delete o.d.with; unmade(id);
    const got = uses.slice(1).filter((q) => cast.has(q.d.who)); if (got[0] && !/^(?:eat|drink)$/.test(got[0].d.do)) { if (/^(?:take|hold|open|give)$/.test(got[0].d.do) && got[0].d.do !== "give") got[0].d.then = { ...got[0].d.then, [id]: `in ${got[0].d.who} hand` }; continue; }
    const who = [...new Set(got.filter((q) => /^(?:eat|drink)$/.test(q.d.do)).map((q) => q.d.who))].slice(0, 5); who.forEach((p, i) => { const x = i ? `${NAMES[i - 1]}-${id}` : id; things[x] = "gone"; got.filter((q) => q.d.who === p).forEach((q, k) => { q.d.with = x; if (q.d.to === id) delete q.d.to; if (!k) { const seat = q.b.deeds.find((y) => y.who === p && !/^(?:come|go|run)$/.test(y.do)) ?? q.d; seat.then = { ...seat.then, [x]: `in ${p} hand` }; } }); });
  }

  // several who eat at once have a piece each
  for (const b of rec.beats) {
    const l = b.deeds.filter((d) => d.do === "eat" && !d.made && cast.has(d.who) && !beast(d.who)), id = l.flatMap((d) => [d.with, d.to]).find((x) => x && x in things && free(x) && (FOOD.test(x) || /slice|piece|plate/.test(x))); if (!id || new Set(l.map((d) => d.who)).size < 2 || l.some((d) => /\b(?:shar\w+|same|one (?:plate|bowl|dish))\b/.test(how0(d))) || l.some((d) => [d.with, d.to].some((x) => x && x !== id && x in things && free(x)))) continue;
    l.forEach((d, i) => { const x = i ? `${NAMES[Math.min(3, i - 1)]}-${id}` : id; if (i) things[x] = "gone"; else if (of(id)[0].d === d) things[id] = "gone"; d.with = x; delete d.to; d.then = { ...d.then, [x]: `in ${d.who} hand` }; });
  }

  for (const id of Object.keys(things)) {
    if (!free(id)) continue; const uses = of(id), f = uses[0]; if (!f || !cast.has(f.d.who) || things[id] === "gone" && !BUYS.test(how0(f.d)) && !(/^(?:go|come|run|carry|leave)$/.test(f.d.do) && f.d.with === id)) continue; if (things[id] === "gone" && !BUYS.test(how0(f.d))) { const up = upon(f.d, id); things[id] = typeof up === "string" && mineOf(up) === f.d.who ? up : `in ${f.d.who} hand`; unmade(id); continue; } const { b, d } = f, who = d.who, how = how0(d), loose = LOOSE.test(things[id]) || things[id] === `on ${b.place}` || things[id] === `in ${b.place}`, kind = wornKindOf(id.replace(/-/g, " "));
    // what is put on was with whoever puts it on: about them, or in the hand; a child's helmet came off the head of whoever works in it
    if (d.do === "wear" && (d.with ?? d.to) === id && kind && !early(id, b.s) && !/\bfrom\b/.test(how)) {
      const on = mine(id) === who && /(?:head|eyes|face|nose|neck)$/.test(things[id]) || mine(id) === who && things[id] === `on ${who}`, me = rec.cast.find((c) => c.id === who)!, folk = rec.cast.filter((c) => c.id !== who && !beast(c.id) && !child(c) && (c.n ?? 1) < 2 && c.id !== "teller"), lender = child(me) && kind === "helmet" && folk.length === 1 ? folk[0].id : undefined; if (!loose && !on) continue; unmade(id);
      if (lender) { things[id] = `on ${lender} head`; const ws = text(b.s).trim().split(/\s+/), at = ws.findIndex((x) => x.includes(d.word.split(/\s+/)[0])), i = b.deeds.indexOf(d); b.deeds.splice(i, 0, { who: lender, do: "takeoff", with: id, word: ws[Math.max(0, at - 2)] ?? d.word, made: true }); }
      else things[id] = /glasses|mask/.test(kind) || d.word === undefined ? `in ${who} pocket` : `in ${who} hand`; continue;
    }
    if (!loose && things[id] !== "gone" && !mine(id)) continue;
    // bought: there from that word on; bought on the way home: in the hand already
    if (d.with === id && (loose || things[id] === "gone" || mine(id) === who) && BUYS.test(how) && !(d.to && cast.has(d.to))) {
      const home = b.deeds.slice(b.deeds.indexOf(d) + 1).find((x) => !x.made && x.who === who && /^(?:go|come|run|leave|ride)$/.test(x.do)); if (d.to && !/(?:^|-)(?:stall|shop|stand|counter|cart|van|machine|kiosk)$/.test(d.to)) delete d.to; d.do = "hold"; unmade(id);
      if (home) { things[id] = `in ${who} hand`; if (home.with === id) delete home.with; } else { things[id] = "gone"; d.then = { ...d.then, [id]: `in ${who} hand` }; } continue;
    }
    // (who puts a scarf round another's neck has it in the hand, not round the own one)
    if (/^(?:put|give|wear)$/.test(d.do) && d.with === id && kind && things[id].startsWith(`on ${who}`) && Object.entries(d.then ?? {}).some(([x, v]) => x === id && typeof v === "string" && !v.includes(` ${who} `) && !v.endsWith(` ${who}`)) && !/\b(?:off|from|own)\b/.test(how)) { things[id] = `in ${who} hand`; continue; }
    // (it is listed in a hand of somebody who comes later: whoever carries it has it)
    if (mine(id) && mine(id) !== who && cast.has(mine(id)!) && /hands?$/.test(things[id]) && d.with === id && /^(?:go|come|run|carry)$/.test(d.do) && !b.deeds.slice(0, b.deeds.indexOf(d)).some((x) => x.who === mine(id) && !x.made)) { unmade(id); things[id] = `in ${who} hand`; continue; }
    // (takes it on the shoulder and goes: they come with it)
    { const up = upon(d, id); if ((loose || mine(id) === who) && d.do === "take" && typeof up === "string" && new RegExp(`^on ${who} (?:shoulder|back|head)$`).test(up) && !/\b(?:pick|lift|from|off)/.test(how) && b.deeds.slice(b.deeds.indexOf(d) + 1).some((x) => x.who === who && /^(?:go|come|run|leave)$/.test(x.do))) { things[id] = up; d.do = "carry"; continue; } }
    // carried, or their own and used at once: in the hand from the first picture
    if (early(id, b.s) && !/\b(?:his|her|their|its|new|own)\b/.test(how) || kind && kind !== "bag") continue; const goes = TOTES.test(d.do) && (d.with === id || new RegExp(`\\bwith (?:[a-z]+ ){0,3}${last(id)}\\b`).test(how)), own = things[id] === "in place" && USES.test(d.do) && new RegExp(`\\b(?:his|her|their|its|own|new) (?:[a-z]+ ){0,2}${last(id)}\\b`).test(how);
    if (loose && (goes || own)) things[id] = `in ${who} hand`;
  }

  // (what somebody has about them is no piece of the place)
  for (const p of rec.places) p.has = p.has.filter((h) => !(h in things) || !free(h) || !(things[h] === "gone" || cast.has(mine(h) ?? "")));

  for (const { b, d } of all()) {
    if (!cast.has(d.who)) continue;
    // ("a fox walked past wearing it": it is on the fox, wherever it was last)
    { const x = [d.with, d.to].find((q) => q && q in things && free(q)), k = x && wornKindOf(x.replace(/-/g, " ")); if (x && k && /\bwearing (?:it|(?:[a-z]+ ){0,3}[a-z]+)\b/.test(how0(d)) && (how0(d).includes("wearing it") || how0(d).includes(last(x))) && /^(?:go|come|run|stand|dance|walk|sit|leave|other)$/.test(d.do) && !(d.then && x in d.then)) { if (d.to === x) delete d.to; if (d.with === x) delete d.with; const at = `on ${d.who} ${/glasses|mask/.test(k) ? "eyes" : /scarf|tie|necklace|garland|medal/.test(x) ? "neck" : "head"}`; if (of(x).length ? all().findIndex((q) => q.d === d) < all().findIndex((q) => q.d === of(x)[0].d) : true) things[x] = at; const c = b.deeds.find((y) => y.who === d.who)!; if (c.made) c.then = { ...c.then, [x]: at }; else d.then = { ...d.then, [x]: at }; } }
    // (nobody walks to what is in their own hand)
    if (/^(?:go|come|run|leave|follow)$/.test(d.do) && d.to && d.to in things && mine(d.to) === d.who && /hands?$/.test(things[d.to])) delete d.to;
    // (a lamp that is in the hand already is lifted: it is held up)
    if (d.do === "lift" && [d.with, d.to].some((x) => x && x in things && mine(x) === d.who && /hands?$/.test(things[x])) && !/\b(?:off|from|out of|head|shoulder)\b/.test(how0(d))) { const x = [d.with, d.to].find((q) => q && q in things && mine(q) === d.who)!; if (free(x) && !/phone|mobile|cup|glass|mug|bottle|spoon/.test(x)) { d.do = "hold"; d.with = x; delete d.to; if (!/\b(?:up|high)\b/.test(how0(d))) d.how = `${d.how ?? "lifts it"} up`; } }
    // (a drum on the shoulder comes before the belly to be beaten)
    if (/^(?:play|hit)$/.test(d.do)) { const x = [d.with, d.to].find((q) => q && /(?:^|-)(?:dhol|drum|harmonium|guitar|dotara|ektara)$/.test(q) && q in things && !(d.then && q in d.then)); if (x) d.then = { ...d.then, [x]: `in ${d.who} hands` }; }
    // (one's own bag is opened on the lap, not where it lies on the floor)
    if (d.do === "open" && d.to && !d.with && d.to in things && free(d.to) && mine(d.to) === d.who && /(?:^|-)(?:bag|backpack|rucksack|satchel|purse|handbag|box|tiffin|lunchbox|parcel|packet)$/.test(d.to) && !(d.then && d.to in d.then)) d.then = { ...d.then, [d.to]: `in ${d.who} hands` };
    // (an animal's teeth are in what somebody holds: both of them have it)
    if (d.do === "eat" && beast(d.who) && d.to && d.to in things && free(d.to) && !FOOD.test(d.to) && /hands?$/.test(things[d.to]) && mine(d.to) !== d.who) { d.do = "pull"; d.part = "mouth"; const o = mine(d.to)!; if (!b.deeds.some((x) => x.who === o && x.do === "pull" && x.word === d.word)) b.deeds.splice(b.deeds.indexOf(d) + 1, 0, { who: o, do: "pull", to: d.to, word: d.word, made: true }); }
  }

  // torn or broken in two: two things from that word on, one stays where the whole one was, the other lies there
  for (const { b, d } of all()) {
    if (!/^(?:torn|broken|cut)$/.test(d.after ?? "") || !inTwo(`${how0(d)} ${text(b.s)}`)) continue; const id = [d.who, d.with, d.to].find((x) => x && x in things && !cast.has(x) && !/(?:^|-)(?:pieces|halves|half|bits|parts)$/.test(x)); if (!id || !free(id) || `half-${id}` in things) continue;
    const half = `half-${id}`, bits = Object.keys(things).filter((x) => x !== id && /(?:^|-)(?:pieces|halves|half|bits)$/.test(x) && x.split("-").some((w) => id.split("-").includes(w))); things[half] = "gone"; for (const x of bits) delete things[x]; for (const p of rec.places) p.has = p.has.filter((h) => !bits.includes(h));
    for (const q of rec.beats) q.deeds = q.deeds.filter((x) => { if (x.made && (bits.includes(x.to ?? "") || x.with === id && /^(?:throw|put)$/.test(x.do) && q === b)) return false; for (const k of ["to", "with"] as const) if (x[k] && bits.includes(x[k]!)) x[k] = x === d ? undefined : half; if (x.end?.of && bits.includes(x.end.of)) x.end = x === d ? undefined : { ...x.end, of: half }; for (const k of bits) if (x.then && k in x.then) delete x.then[k]; for (const k of ["to", "with", "end"] as const) if (x[k] === undefined) delete x[k]; return true; });
    /* (before anybody falls for it) */ const i = b.deeds.indexOf(d), f = b.deeds.findIndex((x) => /^(?:fall|slip|lie)$/.test(x.do)); if (f >= 0 && f < i) { b.deeds.splice(i, 1); b.deeds.splice(f, 0, d); } d.after = "half"; if (d.who === id) d.do = "other"; if (d.who === id) { delete d.move; delete d.end; delete d.to; }  const two = [...new Set(rec.beats.slice(Math.max(0, rec.beats.indexOf(b) - 1), rec.beats.indexOf(b) + 1).flatMap((q) => q.deeds).filter((x) => x.do === "pull" && [x.with, x.to].includes(id) && cast.has(x.who) && !beast(x.who)).map((x) => x.who))]; d.then = two.length === 2 ? { ...d.then, [id]: `in ${two[0]} hand`, [half]: `in ${two[1]} hand` } : { ...d.then, [half]: "on ground" };
    // (whoever is under the half of it afterwards has it over the head)
    const later = all().slice(all().findIndex((q) => q.d === d) + 1); for (const { d: x } of later) if (cast.has(x.who) && x.end?.rel === "under" && [id, half].includes(x.end.of ?? "")) { x.end = { pose: x.end.pose }; if ([id, half].includes(x.to ?? "")) delete x.to; x.then = { ...x.then, [half]: `on ${x.who} head` }; }
  }

  // whoever claps has both hands free, and who gets a plate has put down what was in them
  const inHands = (who: string, d: Deed): string[] => {
    const at = new Map<string, string>(Object.entries(things)); for (const q of rec.beats.flatMap((x) => x.deeds)) { if (q === d) break; if (q.with && at.has(q.with) && cast.has(q.who)) { if (/^(?:take|hold|lift|carry|catch)$/.test(q.do)) at.set(q.with, `in ${q.who} hand`); else if (/^(?:put|drop|throw|wear)$/.test(q.do)) at.set(q.with, "on ground"); else if (q.do === "give") at.set(q.with, `in ${q.to} hand`); } if (cast.has(q.who) && q.with && at.has(q.with) && q.do === "take" && !q.then?.[q.with]) at.set(q.with, `in ${q.who} hand`); for (const [x, v] of Object.entries(q.then ?? {})) if (typeof v === "string") at.set(x, v); }
    return [...at].filter(([x, v]) => free(x) && (v === `in ${who} hand` || v === `in ${who} hands`)).map(([x]) => x); };
  rec.beats.forEach((b, i) => { for (const d of b.deeds) {
    if (d.made || !cast.has(d.who)) continue; const claps = (d.move?.by === "hands" && d.move.path === "join" || /^claps?\b/.test(how0(d))) && !d.with, gets = Object.entries(d.then ?? {}).filter(([x, v]) => (things[x] === "gone" || d.with === x && !inHands(d.who, d).includes(x)) && typeof v === "string" && new RegExp(`^in ${d.who} hands?$`).test(v)).map(([x]) => x); if (!claps && !gets.length) continue;
    const moved = i > 0 && rec.beats[i - 1].place !== b.place; for (const x of inHands(d.who, d)) if (!gets.includes(x) && !(d.then && x in d.then) && x !== d.with) d.then = { ...d.then, [x]: moved ? "gone" : /* (a coin, a letter that is wanted again is put away, not on the ground) */ pocketed(x) && rec.beats.slice(i).some((q) => q.deeds.some((y) => y !== d && !y.made && y.who === d.who && y.with === x)) ? `in ${d.who} pocket` : "on ground" };
  } });
}
