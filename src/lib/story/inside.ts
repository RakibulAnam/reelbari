import { wornKindOf } from "../../remotion/stage/worn";
import { stuffIn } from "../../remotion/prop/stuff";
import { pieceId } from "../studio/brief";
import { pocketed } from "./held";
import { ANIMAL, VEHICLE } from "./repair";
import { RINGS, saysThing } from "./rules";
import { inHandSaid, wordsOf } from "./sentences";
import { sizeOf } from "./sizes";
import type { Scene } from "./stage/scene";
import type { Deed, Rec } from "./types";

/**
 * A THING IS IN ONE PLACE, AND THERE IS ONE OF IT. What is in a pot, a bag, a box is not seen beside it, and comes to light only when the story
 * takes it out; what was eaten, burnt or thrown away is gone; what somebody has lost lies nowhere; what one gives away was on the giver and is
 * on the other then; a lid that is on its jar is the jar's own; what a net brings up is in the net. `oneOfEach` and `whereItIs` read the
 * record alone and change the one they are given; `unseen` is the last word on what lies about in a scene. Knows no story, only kinds of things.
 */
const how0 = (d: Deed) => (d.how ?? "").toLowerCase(), last = (id: string) => id.split("-").pop()!, words = (id: string) => id.replace(/-/g, " ");
/** nobody sees what is in it */
const OPAQUE = /(?:^|-)(?:pots?|handi|hari|kolshi|kolsi|matka|urn|pitcher|jug|kettle|teapot|bag|schoolbag|backpack|rucksack|satchel|purse|handbag|sack|suitcase|briefcase|box|lunchbox|tiffin|chest|trunk|tin|barrel|drawer|safe|locker|envelope|parcel|packet|wallet|bin|dustbin|well)$/;
const VESSEL = /(?:^|-)(?:pots?|handi|hari|kolshi|kolsi|matka|urn|pitcher|jug|kettle|teapot|jar|bottle|flask|tin|box|barrel|pan|vessel)$/, LID = /(?:^|-)(?:lid|cover|cap|cork|stopper|top)$/;
const LIMB = /^(?:pocket|pockets|hand|hands|mouth|palm|fist|lap|head|face|hair|chest|belly)$/;
/** longer than what it stands in, or growing out of it */
const LONG = /(?:^|-)(?:stick|cane|umbrella|spoon|ladle|flowers?|roses?|plant|sapling|seedling|sprout|tree|bat|oar|broom|flag|rod|bow|arrows?|brush|brushes|bouquet|branch|smoke|steam|fire|flame|light)$/;
const DEEP = /^(?:in|under|at) (?:the )?(?:\S*-)?(?:river|riverbed|sea|ocean|lake|pond|water|canal|well|stream)(?:-\S+)?$/, FETCHES = /(?:^|-)(?:net|rod|hook|line|trap|basket|bucket|rope|magnet)$/;
/** a word that only tells more of the same thing */
const MORE = /^(?:one|two|three|four|five|six|first|second|third|last|old|new|big|small|little|tiny|large|broken|empty|clay|wooden|metal|brass|golden|silver|gold|red|blue|green|yellow|black|white|brown|pink|orange|purple|my|his|her|their|the|a|rice|cooking|dirty|clean)$/;
const slotOf = (kind: string): string => (/^(?:glasses|mask)$/.test(kind) ? "eyes" : kind === "facemask" ? "face" : /^(?:scarf|necklace|tie|medal)$/.test(kind) ? "neck" : kind === "coat" ? "back" : kind === "shoes" ? "foot" : /^(?:hat|helmet|crown|wig)$/.test(kind) ? "head" : "");
const kindOf = (id: string) => wornKindOf(words(id)) ?? "";

type All = { b: Rec["beats"][number]; d: Deed }[];
const allOf = (rec: Rec): All => rec.beats.flatMap((b) => b.deeds.map((d) => ({ b, d }))), named = (d: Deed, id: string) => d.who === id || d.with === id || d.to === id || d.end?.of === id || !!d.then && id in d.then;

/** the same thing under two names is one thing, and a pot is nobody of the cast */
export function oneOfEach(rec: Rec): void {
  const things = rec.things, as = (x: string, to: string) => {
    const n = (q: string) => (q === x ? to : q), v0 = (v: string) => v.split(" ").map(n).join(" "); if (!(to in things) || /^in place$/.test(things[to]) && things[x] && x in things) things[to] = things[x] ?? "in place"; delete things[x]; for (const [k, v] of Object.entries(things)) things[k] = v0(v); if (things[to].endsWith(` ${to}`)) things[to] = "in place";
    for (const p of rec.places) p.has = [...new Set(p.has.map(n))]; for (const s of Object.values(rec.start)) if (s.of === x) s.of = to; for (const b of rec.beats) { if (b.about === x) b.about = to; for (const d of b.deeds) { d.who = n(d.who); if (d.to) d.to = n(d.to); if (d.with) d.with = n(d.with); if (d.end?.of) d.end.of = n(d.end.of); if (d.move?.at) d.move.at = v0(d.move.at); if (d.then) d.then = Object.fromEntries(Object.entries(d.then).map(([k, v]) => [n(k), typeof v === "string" ? v0(v) : v])); } } };
  // (a pocket, a mouth is a part of somebody, no thing that hangs about)
  for (const x of Object.keys(things)) if (LIMB.test(x)) { delete things[x]; const in0 = (v: string, w: string) => v.replace(new RegExp(`^(in|on) ${x}$`), `$1 ${w} ${x}`); for (const { d } of allOf(rec)) for (const [k, v] of Object.entries(d.then ?? {})) if (k === x) delete d.then![k]; else if (typeof v === "string") d.then![k] = in0(v, d.who); const one = rec.cast[0]?.id; if (one) for (const [k, v] of Object.entries(things)) things[k] = in0(v, one); }
  // (buys a newspaper from the one who has the newspapers: one of them changes hands, and the others stay)
  for (const { b, d } of allOf(rec)) { const x = d.with, one = x && Object.keys(things).find((y) => x === `${y}s` && y !== x && !allOf(rec).some((q) => !q.d.made && [q.d.who, q.d.with, q.d.to].includes(y))); if (!one || d.made || !/^(?:take|give)$/.test(d.do) || !d.to || !rec.cast.some((c) => c.id === d.to)) continue; d.with = one; const has = d.do === "give" ? d.to : d.who; if (d.then) delete d.then[x!]; d.then = { ...d.then, [one]: `in ${has} hand` }; things[one] = "gone"; b.deeds = b.deeds.filter((q) => !(q.made && q.with === one)); }
  // (a pot, a jar that does nothing by itself is a thing)
  for (const c of [...rec.cast]) { const noun = c.what.toLowerCase().split(/ (?:of|with|on|in|full|for|from|that|which)\b|,/)[0].trim().split(/\s+/).pop() ?? ""; if (c.living || !VESSEL.test(noun) && !VESSEL.test(c.id) || rec.sentences.some((s) => s.says === c.id) || rec.beats.some((b) => b.deeds.some((d) => d.who === c.id && !d.made))) continue;
    const twin = Object.keys(things).find((x) => x === noun || VESSEL.test(x) && (last(x) === last(c.id) || !allOf(rec).some(({ d }) => !d.made && [d.to, d.with].includes(x) && [d.to, d.with].includes(c.id)) && c.what.toLowerCase().includes(last(x)))); rec.cast = rec.cast.filter((q) => q !== c); const gone = rec.start[c.id]?.pose === "gone"; delete rec.start[c.id];
    for (const b of rec.beats) { b.deeds = b.deeds.filter((d) => d.who !== c.id); if (b.feel) delete b.feel[c.id]; for (const d of b.deeds) if (d.then && typeof d.then[c.id] === "object") { if (gone && !twin) d.then[c.id] = "on ground"; else { delete d.then[c.id]; if (!Object.keys(d.then).length) delete d.then; } } }
    things[c.id] = gone && !twin ? "gone" : "in place"; if (twin && twin !== c.id) as(c.id, twin); }
  // (one that nobody touches beside one that is told of: "page" and "page three"; the pot it is put to, and the pot it is in then)
  const cast = new Set(rec.cast.map((c) => c.id)), used = (x: string) => allOf(rec).some(({ d }) => !d.made && (d.who === x || d.with === x || d.to === x)), ids = () => Object.keys(things).filter((x) => !cast.has(x));
  for (const x of ids()) { if (used(x)) continue; const w = x.split("-"), more = ids().filter((y) => { const v = y.split("-"); return y !== x && used(y) && (w.every((q) => v.includes(q)) && v.every((q) => w.includes(q) || MORE.test(q)) || v.every((q) => w.includes(q)) && w.every((q) => v.includes(q) || MORE.test(q))); }); if (more.length === 1) as(x, more[0]); }
  for (const { d } of allOf(rec)) for (const [x, v] of Object.entries(d.then ?? {})) { const y = typeof v === "string" ? /^(?:in|inside) (\S+)$/.exec(v)?.[1] : undefined; if (y && d.to && y !== d.to && x !== d.to && VESSEL.test(y) && VESSEL.test(d.to) && !cast.has(y) && !cast.has(d.to) && d.to in things && !used(y)) { if (y in things) as(y, d.to); else d.then![x] = `in ${d.to}`; } }
}

export function whereItIs(rec: Rec): void {
  const things = rec.things, cast = new Set(rec.cast.map((c) => c.id)), all = allOf(rec), text = (s: number) => rec.sentences[s - 1]?.text ?? "", has = (x: string | undefined): x is string => !!x && x in things && !cast.has(x), of = (id: string) => all.filter(({ d }) => !d.made && named(d, id));
  const mine = (id: string) => /^(?:in|on) (\S+)(?: (?:hands?|arms?|pocket|lap))?$/.exec(things[id] ?? "")?.[1], loose = (id: string) => /^(?:in place|gone|(?:on|in|at) (?:ground|floor))$/.test(things[id] ?? ""), order = (d: Deed) => all.findIndex((q) => q.d === d);
  const unmade = (id: string) => { for (const b of rec.beats) b.deeds = b.deeds.filter((d) => !(d.made && d.with === id && /^(?:hold|take|carry|wear|throw|put)$/.test(d.do))); }, touched = (id: string, after: Deed) => of(id).some((q) => order(q.d) > order(after));

  // "a red doll in his hand": it is there from the first picture
  for (const b of rec.beats) { if (!inHandSaid(text(b.s))) continue; for (const x of Object.keys(things)) { if (cast.has(x) || !(b.about === x || saysThing(text(b.s), x)) || of(x).some((q) => q.b.s <= b.s)) continue; const got = mine(x), folk = rec.cast.filter((c) => (c.n ?? 1) < 2 && !ANIMAL.test(words(c.id)) && rec.beats.some((q) => q.s <= b.s && q.place === b.place && (q.about === c.id || q.deeds.some((d) => d.who === c.id && !d.made)))), who = got && cast.has(got) ? got : loose(x) && folk.length === 1 ? folk[0].id : undefined; if (who && !/ (?:head|neck|eyes|back|arms|lap|hands)$/.test(things[x])) { things[x] = `in ${who} hand`; for (const p of rec.places) p.has = p.has.filter((h) => h !== x); } } }

  for (const { b, d } of all) {
    if (!cast.has(d.who) || d.made) continue; const how = how0(d);
    for (const x of new Set([d.with, d.to])) { if (!has(x)) continue; const kind = kindOf(x), slot = slotOf(kind), first = of(x)[0]?.d === d, own = new RegExp(`\\b(?:his|her|their|its|own) (?:[a-z]+ ){0,2}${last(x)}\\b`).test(how);
      // takes off the mask: it was on
      if (slot && /^(?:takeoff|take|pull|lift|other)$/.test(d.do) && /^(?:takes?|pulls?|slips?|lifts?|peels?) (?:[a-z]+ ){0,3}?off\b|^takes? (?:[a-z]+ ){1,4}off$|^removes?\b/.test(how) && !/\boff (?:the |a )?(?:wall|hook|peg|shelf|table|floor|ground)/.test(how) && (!d.to || d.to === x || d.to === d.who) && first && (loose(x) || mine(x) === d.who)) { things[x] = `on ${d.who} ${slot}`; d.do = "takeoff"; d.with = x; if (d.to) delete d.to; if (!d.then || !(x in d.then)) d.then = { ...d.then, [x]: `in ${d.who} hand` }; unmade(x); }
      // gives away their own scarf: it was round their neck till then
      if (slot && d.do === "give" && d.with === x && first && own && d.to !== d.who && (loose(x) || mine(x) === d.who) && !/ (?:neck|head|eyes|back|foot|face)$/.test(things[x])) { things[x] = `on ${d.who} ${slot}`; unmade(x); }
      // (finds something in his bag: the bag is his, whoever is listed with it)
      { const w = mine(x); if (w && cast.has(w) && w !== d.who && first && own && /hands?$/.test(things[x]) && !/\b(?:from|off)\b/.test(how) && !/^(?:take|pull|catch|give)$/.test(d.do)) { things[x] = `in ${d.who} hand`; unmade(x); } }
      // wears something like a coat: it is on them, not in the hand
      if (/^wears?\b.*\blike an? (?:[a-z]+ )?(?:coat|cloak|cape|shawl)\b/.test(how) && !slot) { d.do = "wear"; d.with = x; if (d.to) delete d.to; d.then = { ...d.then, [x]: `on ${d.who} back` }; if (mine(x) === d.who || loose(x)) things[x] = `on ${d.who} back`; }
      // thrown or handed over by one who has it by then: it was theirs before, and nobody else's
      { const w = mine(x); if (first && d.with === x && /^(?:throw|give)$/.test(d.do) && w !== d.who && (loose(x) || !!w && cast.has(w) && (d.to === w || typeof d.then?.[x] === "string" && d.then[x].split(" ")[1] === w))) { things[x] = `in ${d.who} ${b.s > 1 ? "pocket" : "hand"}`; unmade(x); } }
      // another thing is taken in that hand first: it is still put away till its own word
      { const k = b.deeds.indexOf(d), had = b.deeds.slice(0, k).some((q) => !q.made && q.who === d.who && has(q.with) && q.with !== x && /^(?:other|take|cut|write|work|light)$/.test(q.do)); if (first && had && things[x] === `in ${d.who} hand` && pocketed(x) && !rec.sentences.some((s) => s.n < b.s && saysThing(s.text, x))) { things[x] = `in ${d.who} pocket`; unmade(x); } }
      // picked from a tree, taken out of a bag: it was there
      if (first && d.do === "take" && d.with === x && d.to && has(d.to) === false && !cast.has(d.to) && loose(x) && /\b(?:from|off|out of)\b/.test(how) && /(?:^|-)(?:tree|bush|branch|vine|plant)$/.test(d.to)) { things[x] = `in ${d.to}`; unmade(x); }
      // folded, read, opened, and then done something else with: it does not lie down in between
      if (d.then?.[x] && /^on (?:the )?(?:ground|floor)$/.test(String(d.then[x])) && /^(?:folds?|reads?|opens?|writes?|tears?|cleans?|wipes?)\b/.test(how) && b.deeds.slice(b.deeds.indexOf(d) + 1).some((q) => !q.made && q.who === d.who && q.with === x)) { delete d.then[x]; if (!Object.keys(d.then).length) delete d.then; }
      // (a match is spent once it has lit something)
      if (d.with === x && /(?:^|-)match(?:stick)?$/.test(x) && /^(?:lights?|strikes?|sets? fire)\b/.test(how) && !touched(x, d) && !d.then?.[x]) d.then = { ...d.then, [x]: "gone" };
      // planted, buried: it is in the ground, and seen no more
      if (d.with === x && /^(?:plants?|buries|sows?)\b/.test(how) && /(?:^|-)(?:seeds?|kernel|stone|pit|bulb|treasure|bone|coins?|chest)$/.test(x) && !touched(x, d)) d.then = { ...d.then, [x]: "gone" };
      // kicked: it lay before the foot
      if (first && (d.do === "kick" || d.part === "foot" && d.do === "hit") && mine(x) === d.who) { things[x] = "on ground"; unmade(x); }
      // lost, or looked for: it is nowhere to be seen
      const seen = all.some((q) => order(q.d) < order(d) && named(q.d, x) && !q.d.made) || rec.sentences.some((s) => s.n < b.s && saysThing(s.text, x));
      if (/^(?:loses?|lost|has lost|cannot find|can't find|misses)\b/.test(how) || /^(?:search|look|other)$/.test(d.do) && /\b(?:look|search|hunt)\w* (?:[a-z]+ )?for\b/.test(how) && new RegExp(`\\bfor (?:[a-z]+ ){0,3}${last(x)}\\b`).test(how)) { if (d.to === x) delete d.to; if (d.with === x) delete d.with; if (!seen && loose(x) || mine(x) === d.who && !/ (?:head|neck|eyes)$/.test(things[x])) { things[x] = "gone"; unmade(x); } }
    }
    // given to somebody, on somebody: where such a thing is worn
    for (const [x, v] of Object.entries(d.then ?? {})) { const w = typeof v === "string" ? /^(?:on|around|round) (\S+)$/.exec(v)?.[1] : undefined, slot = slotOf(kindOf(x)); if (w && cast.has(w) && slot) d.then![x] = `on ${w} ${slot}`; }
    // eaten, burnt, thrown away: gone, unless the story has it again
    const x = [d.with, d.to].find(has); if (x && !VESSEL.test(x) && !/(?:^|-)(?:plate|bowl|dish|cup|glass|mug|spoon|fork|candle|lamp|stove|firewood|wood)$/.test(x) && !touched(x, d) && !(d.then && x in d.then && d.then[x] !== "gone" && d.do !== "throw" && /* (in the mouth, in the cat: eaten) */ !(d.do === "eat" && new RegExp(`^(?:in|on) ${d.who}(?: (?:mouth|belly|stomach|face|beak))?$`).test(String(d.then[x]))))) {
      const eats = d.do === "eat" && !/\b(?:start|begin|tr(?:y|ies)|want|refus)/.test(how), burns = /^(?:burns?|burnt|sets? fire)\b/.test(how), away = d.do === "throw" && (/\baway\b/.test(how) || /(?:^|-)(?:fire|bin|dustbin|river|sea|window|well|drain)$/.test(d.to ?? "")) && !FETCHES.test(x) && !/ball|stone|line/.test(x);
      if (eats) { if (d.to === x && !d.with) { d.with = x; delete d.to; } d.then = { ...d.then, [x]: "gone" }; }
      const next = rec.beats[rec.beats.indexOf(b) + 1]; if ((burns || away) && next && !next.deeds.some((q) => q.then?.[x] === "gone")) { if (burns && d.then?.[x] === "gone") { delete d.then[x]; } next.deeds.unshift({ who: d.who, do: "other", made: true, word: wordsOf(text(next.s))[0] ?? "", then: { [x]: "gone" } }); }
    }
  }
  for (const [x, v] of Object.entries(things)) { const w = /^(?:on|around|round) (\S+)$/.exec(v)?.[1], slot = slotOf(kindOf(x)); if (w && cast.has(w) && slot) things[x] = `on ${w} ${slot}`; }

  // what flies or falls out of something was in it, and nobody saw it there
  for (const { b, d } of all) { const x = d.who, m = has(x) ? /\b(fl(?:y|ies|ew)|pops?|jumps?|shoots?|bursts?|springs?|falls?|fell|comes?|came|drops?|slips?|rolls?|slides?|tumbles?|blows?) (?:right |straight |all |up )?out\b(?: of (?:the |a |his |her |its |their )?([a-z ]+))?/.exec(how0(d)) : null; if (!m || of(x)[0]?.d !== d) continue; const v = [d.to, d.end?.of, ...Object.keys(things).filter((y) => m[2]?.split(" ").includes(last(y)))].find((y) => has(y) && y !== x && (VESSEL.test(y) || OPAQUE.test(y)));
    things[x] = v ? `in ${v}` : "gone"; for (const p of rec.places) p.has = p.has.filter((h) => h !== x); d.do = /^(?:fall|fell|drop|slip|tumble)/.test(m[1]) ? "fall" : "jump"; delete d.move; if (v && d.to === v) delete d.to; delete d.end; d.then = { ...d.then, [x]: "on ground" }; void b; }

  // what a net, a hook, a bucket brings up was in the water, unseen, and is in it then
  for (const y of Object.keys(things)) { if (cast.has(y) || !DEEP.test(things[y]) || /(?:^|-)(?:boat|raft|ship|bridge|lotus|lily|flowers?|leaf|leaves|duck)$/.test(y)) continue; const f = of(y)[0], b2 = rec.beats.find((b) => b.about === y && (!f || b.s <= f.b.s)) ?? f?.b; if (!b2) continue;
    const down = all.filter((q) => !q.d.made && q.b.s <= b2.s && cast.has(q.d.who) && has(q.d.with) && q.d.with !== y && FETCHES.test(q.d.with) && /^(?:throw|put|drop|lower|other)$/.test(q.d.do)).pop(), up = f && cast.has(f.d.who) && f.b.s === b2.s && /^(?:take|lift|pull|catch)$/.test(f.d.do) ? f.d : undefined; if (up) { things[y] = "gone"; if (!(up.then && y in up.then)) up.then = { ...up.then, [y]: `in ${up.who} hands` }; continue; }
    if (!down || f && f.b.s === b2.s) continue; const w = down.d.who, net = down.d.with!, l = wordsOf(text(b2.s)), at = l.filter((q) => saysThing(q, y)).pop() ?? (() => { const w0 = b2.deeds.find((q) => !q.made && q.who === w)?.word, n = w0 ? l.map((q) => q.replace(/[^\p{L}\p{M}\p{N}]+/gu, "")).lastIndexOf(w0) : -1; return n > 0 && l[n + 1] ? `${l[n]} ${l[n + 1]}` : l.at(-1) ?? ""; })(), pulls = b2.deeds.find((q) => !q.made && q.who === w && [q.with, q.to].includes(net)) ?? ({ who: w, do: "hold", word: at, key: true } as Deed); if (!b2.deeds.includes(pulls)) b2.deeds.push(pulls);
    things[y] = "gone"; pulls.with = net; if (at) pulls.word = at; if (pulls.to === net) delete pulls.to; pulls.how ??= `holds the ${words(net)} with the ${words(y)} in it`; pulls.then = { ...pulls.then, [net]: `in ${w} hands`, [y]: `in ${net}` };
    // (then it stands there, and the net is out of the hands)
    const next = rec.beats[rec.beats.indexOf(b2) + 1], hull = Object.values({ ...rec.start, ...Object.fromEntries(all.flatMap(({ d }) => (d.who === w && d.end ? [[w, d.end]] : []))) }).map((s) => s.of).find((o) => o && /boat|raft|canoe/.test(o)), lies = hull ? `in ${hull}` : "on ground"; if (next) { const k = Math.max(0, next.deeds.findIndex((q) => !q.made && [q.with, q.to].includes(y))); next.deeds.splice(k, 0, { who: w, do: "other", made: true, word: (k ? next.deeds[k].word : undefined) ?? (next.deeds[k] && [next.deeds[k].with, next.deeds[k].to].includes(y) ? next.deeds[k].word : wordsOf(text(next.s))[0]) ?? "", then: { [y]: lies, [net]: lies } }); } }
}

/** in something nobody looks into: smaller than that, and nothing that sticks out of it */
export const hiddenIn = (x: string, v: string): boolean => OPAQUE.test(v) && !LONG.test(x) && !VEHICLE.test(words(x)) && !stuffIn(words(x)) && (sizeOf([words(x)]) ?? 0.2) <= Math.max(0.3, (sizeOf([words(v)]) ?? 0.3) * 1.2);
/** a lid that is on its vessel */
export const lidOn = (x: string, v: string): boolean => LID.test(x) && VESSEL.test(v);

/** The last word on what lies about: what is in the pot is not beside it, what somebody has who is not here is not here, and what rings in the pot makes the pot shake. */
export function unseen(S: Scene): void {
  const { told, sec } = S; for (const id of new Set([...Object.keys(told.lies), ...told.holds.map((h) => h.v.thing)])) {
    const th = S.drawn(id); if (!th || S.alive(id) || S.isOne(id)) continue;
    const hush = (a: number, e: number) => { const s = Math.max(0, a), had = S.lays.some((l) => l.thing === th && l.at && l.t * sec < s) || s === 0; S.lays = S.lays.filter((l) => l.thing !== th || l.t * sec < s - 0.01 || l.t * sec > e - 0.06); if (had && s < sec) S.lays.push({ t: S.T(s), thing: th, at: null }); };
    for (const l of told.lies[id] ?? []) { const /* (the picture before the first word is of how it begins) */ a = l.a.s === 1 && l.a.k === 0 ? Math.min(0, S.at(l.a)) : S.at(l.a), e0 = S.at(l.b), e = l.b.s >= S.o.rec.sentences.length && l.b.k >= 1 ? sec + 1 : e0, v = l.v.of, begins = a > 0.02 && a <= sec; if (a > sec || e <= 0) continue;
      const put = told.deeds.find((d) => d.with === id && d.at.s === l.a.s && Math.abs(d.at.k - l.a.k) < 1e-6), lid = l.v.rel === "on" && lidOn(id, v) && !!S.drawn(v); if (!lid && !(l.v.rel === "in" && (hiddenIn(id, v) || !!put && /\bhid(?:es?|den|ing)?\b/.test(`${put.do} ${put.how}`)))) continue;
      const s = begins ? a + (lid ? 0.1 : 0.4) : 0; hush(s, e); for (const [w, ks] of Object.entries(S.keys)) { for (const k of ks) if (k.hold === th && k.t * sec > s - 0.02 && k.t * sec < e - 0.06) delete k.hold; if (ks.filter((k) => k.hold !== undefined && k.t * sec <= s + 0.02).sort((p, q) => p.t - q.t).pop()?.hold === th) S.key(w, s, { hold: null as never }); }
      // (it rings, knocks or moves in there: the pot shakes)
      const base = S.drawn(v); for (const d of told.deeds) { const q = S.at(d.at); if (d.who !== id || !base || q < 0 || q > sec - 0.3 || q < s || q >= e) continue; const on = S.lays.filter((k) => k.thing === base && k.at && k.t * sec <= q).sort((m, n) => m.t - n.t).pop(); if (on) S.lays.push({ ...on, t: S.T(q), ring: true }, ...(q + 2 < sec ? [{ ...on, t: S.T(q + 2) }] : [])); if (/\bring/.test(d.how ?? "")) S.fx.push({ t: S.T(q), text: RINGS[S.t.language === "bn" ? "bn" : "en"], at: pieceId(base) }); S.rungs[d.n] = "a"; }
    }
    for (const h of told.holds) { if (h.v.thing !== id) continue; const a = S.at(h.a), e = h.b.s >= S.o.rec.sentences.length && h.b.k >= 1 ? sec + 1 : S.at(h.b); if (a > sec || e <= 0) continue; if (h.v.at === "pocket") { hush(a > 0.02 && !(h.a.s === 1 && h.a.k === 0) ? a + 0.3 : 0, e); continue; } /* (eaten, burnt: it leaves the hand, and nothing comes after it) */ if (/^hands?$/.test(h.v.at) && e > 0 && e < sec && !told.holds.some((q) => q !== h && q.v.thing === id && Math.abs(S.at(q.a) - e) < 0.05) && !(told.lies[id] ?? []).some((q) => Math.abs(S.at(q.a) - e) < 0.05)) for (const w of S.who(h.v.who)) if ((S.keys[w] ?? []).filter((k) => k.hold !== undefined && k.t * sec <= e + 0.02).sort((p, q) => p.t - q.t).pop()?.hold === th) S.key(w, e, { hold: null as never }); if (!S.who(h.v.who).length || S.who(h.v.who).some((w) => { const m = S.mem.men.get(w); return !!m && (m.loc.kind !== "off" || (S.keys[w] ?? []).some((k) => k.at && !k.at.startsWith("off"))); })) continue; hush(a > 0.02 ? a : 0, e); }
  }
}
/** whose lid is off at a second: drawn without it from then on */
export const bareOf = (S: Scene): { thing: string; t: number; off: boolean }[] => Object.entries(S.told.lies).flatMap(([x, l]) => l.flatMap((q) => { const v = S.drawn(q.v.of); return v && S.drawn(x) && q.v.rel === "on" && lidOn(x, q.v.of) ? [{ thing: v, t: S.at(q.a), off: false }, ...(q.b.s >= S.o.rec.sentences.length && q.b.k >= 1 ? [] : [{ thing: v, t: S.at(q.b), off: true }])] : []; }));
