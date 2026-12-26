import { wornKindOf } from "../../remotion/stage/worn";
import { ANIMAL, VEHICLE } from "./repair";
import type { Deed, Rec } from "./types";

/**
 * WHAT IS KEPT, AND WHAT COMES TO LIGHT. What somebody plays, wears or has just caught is still theirs in the next sentence, until the story
 * takes it from them; a hat that is tipped is back on the head; what is found under something was under it; what is watered is there to be
 * watered. Read from the record alone; changes the record it is given.
 */
const how0 = (d: Deed) => (d.how ?? "").toLowerCase(), last = (id: string) => id.split("-").pop()!;
/** what is played on: it stays in the hands, or before them, as long as nobody says more */
const PLAYED = /(?:^|-)(?:guitar|dhol|drum|flute|violin|harmonium|dotara|ektara|ukulele|trumpet|accordion|tabla|banjo|saxophone|banshi|cards?|kite|game|phone|camera|book|newspaper)$/;
const COLOUR = /(?:^|-)(?:red|blue|green|yellow|black|white|pink|brown|golden|gold|silver|orange|purple)-/;
const PLANT = /\b(?:onto|on|over|for|to|into) (?:the |a |an |his |her |its |their )?((?:(?:small|little|tiny|green|young|wilted|dry|new) )*)(seedling|sapling|sprout|plant|flower|bush|rose|shoot)s?\b/;

export function whatIsKept(rec: Rec): void {
  const things = rec.things, cast = new Set(rec.cast.map((c) => c.id)), all = () => rec.beats.flatMap((b) => b.deeds.map((d) => ({ b, d }))), of = (id: string) => all().filter(({ d }) => !d.made && (d.who === id || d.with === id || d.to === id || !!d.then && id in d.then)), has = (x: string | undefined): x is string => !!x && x in things && !cast.has(x);
  const wearer = (x: string) => /^on (\S+) (?:head|eyes|neck|body|face)$/.exec(things[x] ?? "")?.[1], dropThen = (d: Deed, x: string) => { if (!d.then) return; const { [x]: _, ...left } = d.then; if (Object.keys(left).length) d.then = left; else delete d.then; };

  // where there is no air a helmet is of glass, and the face is seen in it
  const called = (x: string, as: string) => { const n = (q: string) => (q === x ? as : q); things[as] = things[x]; delete things[x]; for (const p of rec.places) p.has = p.has.map(n);
    for (const { d } of all()) { d.who = n(d.who); if (d.to) d.to = n(d.to); if (d.with) d.with = n(d.with); if (d.end?.of) d.end.of = n(d.end.of); if (d.move?.at) d.move.at = n(d.move.at); if (d.then && x in d.then) { d.then[as] = d.then[x]; delete d.then[x]; } } for (const b of rec.beats) if (b.about === x) b.about = as; };
  for (const x of ["helmet", "his-helmet", "her-helmet"]) if (x in things && !("space-helmet" in things) && rec.cast.some((c) => /astronaut|cosmonaut|space(?:man|woman| ?walker)/i.test(`${c.id} ${c.what}`) && (wearer(x) === c.id || of(x).some(({ d }) => d.who === c.id)))) called(x, "space-helmet");

  // the dust somebody kneels in, walks through or digs is the ground there, not a heap on a table
  for (const { d } of all()) for (const x of [d.to, d.end?.of]) if (x && /^(?:dust|sand|soil|dirt|mud|ash|ashes|earth)$/.test(x) && cast.has(d.who) && (/^(?:kneel|dig|go|walk|run|fall|lie)$/.test(d.do) || /^(?:kneel|lie)$/.test(d.end?.pose ?? "")) && (things[x] ?? "in place") === "in place") { things[x] = "on ground"; for (const q of rec.places) q.has = q.has.filter((y) => y !== x); }
  // the colour the story gives a hat, a scarf, a crown is a part of its name: it is drawn from it
  for (const { d } of all()) for (const x of [d.with, d.to]) { if (!has(x) || !wornKindOf(x.replace(/-/g, " ")) || COLOUR.test(x)) continue; const c = new RegExp(`\\b(red|blue|green|yellow|black|white|pink|brown|golden|gold|silver|orange|purple)(?: [a-z]+){0,2} ${last(x)}\\b`).exec(how0(d))?.[1], as = c && `${c}-${x}`; if (as && !(as in things)) called(x, as); }

  for (const c of rec.cast) for (const x of Object.keys(things)) { const c2 = !COLOUR.test(x) && wornKindOf(x.replace(/-/g, " ")) && things[x].startsWith(`on ${c.id} `) ? new RegExp(`\\b(red|blue|green|yellow|black|white|pink|brown|golden|gold|silver|orange|purple)(?: [a-z]+){0,2} ${last(x)}\\b`).exec(c.what.toLowerCase())?.[1] : undefined, as = c2 && `${c2}-${x}`; if (as && !(as in things)) called(x, as); }

  for (const { b, d } of all()) {
    if (!cast.has(d.who)) continue; const how = how0(d), p = rec.places.find((q) => q.id === b.place), i = b.deeds.indexOf(d);
    // (up a staircase one goes, and is at the top of it: "the top" is no piece of its own)
    const stairs = p?.has.find((h) => /(?:^|-)(?:stairs|staircase|steps)$/.test(h)); if (stairs && d.end?.of && /^(?:the-)?(?:top|landing|top-of-(?:the-)?stairs)$/.test(d.end.of)) d.end = { ...d.end, rel: "on", of: stairs }; if (stairs && d.end?.of === stairs && d.end.pose === "climb") d.end = { ...d.end, pose: "stand", rel: "on" };
    // tips his hat: off the head and on again, and in nobody else's hand
    const cap = /\b(?:tips?|doffs?|raises?|lifts?|touches|tipped)\b (?:his|her|their|its|the) (?:[a-z]+ ){0,2}(hat|cap|topi|bowler|helmet)\b(?! off)/.exec(how)?.[1], hat = cap && /^(?:touch|lift|other|wave|bend|nod)$/.test(d.do) ? [d.with, d.to].find((x) => has(x) && wornKindOf(x.replace(/-/g, " "))) ?? Object.keys(things).find((x) => last(x) === cap && !cast.has(x)) : undefined;
    const next = rec.beats.slice(rec.beats.indexOf(b)).flatMap((q) => (q === b ? q.deeds.slice(i + 1) : q.deeds)).find((q) => hat && (q.with === hat || q.to === hat || new RegExp(`\\b(?:out of|into|inside|under|from) (?:the |his |her |its |their )?(?:[a-z]+ )?(?:${last(hat)}|it)\\b`).test(how0(q))));
    if (hat && has(hat) && !next && !(!/\b(?:tips?|tipped|touches|doffs)\b/.test(how) && d.then && hat in d.then && !/head$/.test(String(d.then[hat])))) { d.do = "nod"; d.with = hat; d.part = "head"; delete d.move; delete d.then; if (d.to && !cast.has(d.to)) delete d.to; if (!wearer(hat) && !of(hat).some((q) => q.d !== d)) things[hat] = `on ${d.who} head`; }
    // (who sits in a tram and catches something has it in the hand, not somewhere in the tram)
    if (/^(?:take|catch|lift|hold)$/.test(d.do) && has(d.with) && typeof d.then?.[d.with] === "string") { const v = /^(?:in|on) (\S+)$/.exec(d.then[d.with] as string)?.[1]; if (v && VEHICLE.test(v.replace(/-/g, " ")) && (d.end?.of === v || !d.end?.of) && !/\b(?:puts?|throws?|loads?|drops?|sets?|lays?) (?:it|them|the)\b/.test(how)) d.then[d.with] = `in ${d.who} hand`; }
    // (goes with it on the shoulder: it is there while they come, not only when the word is said)
    if (/^(?:go|come|run|walk|carry|leave|stand)$/.test(d.do) && has(d.with) && new RegExp(`^on ${d.who} (?:shoulder|back|head)$`).test(String(d.then?.[d.with] ?? "")) && of(d.with)[0]?.d === d && (/^(?:in place|gone)$/.test(things[d.with]) || new RegExp(`^(?:in|on) (?:${d.who} hands?|ground)$`).test(things[d.with]))) things[d.with] = d.then![d.with] as string;
    // (on a horn, behind an ear, on an antler: that is the head; what goes round a neck hangs at the neck)
    for (const [x, v] of Object.entries(d.then ?? {})) { const m = typeof v === "string" ? /^on (\S+) (?:horns?|ears?|antlers?|tusks?|beak|comb)$/.exec(v) : null; if (m && cast.has(m[1])) d.then![x] = `on ${m[1]} ${/^(?:scarf|necklace|tie|medal)$/.test(wornKindOf(x.replace(/-/g, " ")) ?? "") ? "neck" : "head"}`; }
    // (done with the hand, so it is in no mouth)
    if (d.with && d.then?.[d.with] === `in ${d.who} mouth` && /^hands?$/.test(d.move?.by ?? "") && !/\b(?:mouth|teeth|beak|lips|bites?)\b/.test(how)) d.then[d.with] = `in ${d.who} hand`;
    // (plays the violin with a mitten on: the violin is what is in the hands)
    if (d.do === "play" && has(d.to) && PLAYED.test(d.to) && d.with && !PLAYED.test(d.with) && !/(?:^|-)(?:bow|sticks?|pick|plectrum)$/.test(d.with)) { d.with = d.to; delete d.move; }
    // (what one strikes with stays in the hand: it is no longer lying on what it struck)
    if (d.do === "hit" && !/\b(?:throws?|flings?|hurls?|drops?)\b/.test(how)) { const x = [d.with, d.to].find((q) => has(q) && !/ball|puck|shuttle/.test(q) && new RegExp(`\\b(?:with|swings?|brings?|slams?|waves?|raises?) (?:down )?(?:the |a |his |her |their )?(?:[a-z]+ )?${last(q)}\\b`).test(how)), v = x && typeof d.then?.[x] === "string" ? /^(?:on|in) (\S+)$/.exec(d.then[x] as string)?.[1] : undefined; if (x) { if (v && !/hand/.test(d.then![x] as string)) { dropThen(d, x); if (d.to === x && !cast.has(v)) { d.to = v; d.with = x; } } if (d.move?.at === x && d.to && d.to !== x) d.move = { ...d.move, path: "strike", at: d.to }; } }
    // watered, so it is there: under what was wiped away from it, or where it grows
    const m = /\b(?:pours?|sprinkles?|waters?|gives?|tips?)\b/.test(how) && !d.made ? PLANT.exec(how) ?? /\bwaters? (?:the |a |his |her )?((?:[a-z]+ )?)(seedling|sapling|sprout|plant|flower|rose|bush)s?\b/.exec(how) : null, noun = m?.[2];
    if (noun && /\b(?:water|bottle|can|jug|mug|bucket|glass|cup)\b/.test(`${how} ${d.with ?? ""}`)) { const known = [...Object.keys(things), ...rec.places.flatMap((q) => q.has)].find((x) => new RegExp(`(?:^|-)(?:seedling|sapling|sprout|plant|flower|bush|rose|shoot|tree)$`).test(x)); const id = known ?? noun; if (!known) { const e = all().slice(0, all().findIndex((q) => q.d === d)).filter((q) => q.b.place === b.place && /^(?:wipe|dig|open|lift|pull|push|work|other)$/.test(q.d.do) && /\b(?:dust|sand|soil|earth|leaves|snow|ash|stones?|rubble)\b/.test(how0(q.d))).pop(); things[id] = e ? "gone" : "on ground"; /* (where it was wiped away, there it is) */ if (e) e.d.then = { ...e.d.then, [id]: e.d.to && (e.d.to in things || p?.has.includes(e.d.to)) ? `on ${e.d.to}` : "on ground" }; } if (!d.to || !cast.has(d.to)) d.to = id; }
    // found under the car: that is where it was
    const f = /\b(?:finds?|sees?|spots?|discovers?|notices?|hears?)\b.*\b(under|behind|inside|in) (?:a |an |the |his |her |their )?(?:[a-z]+ ){0,2}?([a-z]+)$/.exec(how), who = f && [d.to, d.with].find((x): x is string => !!x && cast.has(x) && x !== d.who), at = f && p?.has.find((h) => last(h) === f[2]); if (f && who && at && !rec.start[who]?.of && all().find((q) => !q.d.made && (q.d.who === who || q.d.to === who))?.d === d) { rec.start[who] = { pose: ANIMAL.test(`${who} ${rec.cast.find((c) => c.id === who)?.what ?? ""}`.replace(/-/g, " ")) ? "lie" : "sit", rel: f[1] === "inside" ? "in" : (f[1] as "under"), of: at }; }
  }

  for (const b of rec.beats) {
    // two who drink tea have a cup each
    const sips = b.deeds.filter((d) => cast.has(d.who) && /^(?:drink|eat)$/.test(d.do) && /(?:^|-)(?:cup|glass|mug|bowl|plate|tea|teacup|coffee)$/.test(d.with ?? d.to ?? "") && has(d.with ?? d.to)); const x0 = sips[0] && (sips[0].with ?? sips[0].to)!; for (const [k, d] of sips.entries()) { if (d.with ?? d.to) { d.with ??= d.to; if (d.to === d.with) delete d.to; } if (k && d.with === x0 && d.who !== sips[0].who) { const id = `${["second", "third", "fourth"][k - 1] ?? "other"}-${x0}`; if (!(id in things)) things[id] = things[x0].startsWith("in ") ? "gone" : things[x0]; d.with = id; dropThen(d, x0); } d.then = { ...d.then, [d.with!]: `in ${d.who} hand` }; }
    // everybody sits on the wall: those who have a name sit there too
    const lead = b.deeds.find((d) => /^(?:sit|climb|stand|lie)$/.test(d.do) && !d.made && d.end?.of && d.end.rel === "on" && !cast.has(d.end.of)); if (lead) for (const d of b.deeds) if ((d.made || d.to === lead.end!.of) && d !== lead && d.do === lead.do && d.word === lead.word && cast.has(d.who) && !d.end?.of) d.end = { ...lead.end! };
  }

  // who tips a hat to somebody, gives or shakes a hand, is out of the tram that stands there: nobody does it unseen, inside
  for (const [n, b] of rec.beats.entries()) for (const d of b.deeds) {
    const v = d.end?.of && /^(?:in|on)$/.test(`${d.end.rel}`) && /(?:^|-)(?:tram|bus|car|taxi|train|truck|van|cng)$/.test(d.end.of) ? d.end.of : b.deeds.find((q) => q.who === d.who && q.end?.of && /(?:^|-)(?:tram|bus|car|taxi|train|truck|van|cng)$/.test(q.end.of))?.end?.of, run = rec.beats.filter((q) => q.place === b.place); if (!v || d.made || !cast.has(d.who) || !d.to || !cast.has(d.to) || !/^(?:nod|give|hug|touch)$/.test(d.do) || n && rec.beats[n - 1].place === b.place && rec.beats[n - 1].deeds.some((q) => q.who === d.who) || run.some((q) => q.deeds.some((x) => x.who === v || x.do === "ride" || x.who === d.to && x.end?.of === v))) continue;
    for (const q of run) for (const x of q.deeds) if (x.who === d.who && x.end?.of === v) x.end = { pose: "stand", rel: "beside", of: v }; d.end ??= { pose: "stand", rel: "beside", of: v }; const f = run[0]; if (!f.deeds.some((x) => x.who === d.who && x.do === "come")) f.deeds.unshift({ who: d.who, do: "stand", word: (rec.sentences[f.s - 1]?.text ?? "").trim().split(/\s+/)[0] ?? "", end: { pose: "stand", rel: "beside", of: v }, made: true });
  }

  // keeps playing: what was given in between does not take it out of the hands for good
  { const by = new Map<string, string>(); for (const { d } of all()) if (d.do === "play" && cast.has(d.who)) { const x = [d.with, d.to].find((q) => has(q) && PLAYED.test(q)); if (x && by.get(d.who) === x && !(d.then && x in d.then)) d.then = { ...d.then, [x]: `in ${d.who} hands` }; if (x) by.set(d.who, x); } }

  // played, and so still in the hands: nothing lays it down but a word
  const hand = new Map<string, string>(); for (const { b, d } of all()) {
    if (cast.has(d.who) && /^(?:play|read|hold)$/.test(d.do)) for (const x of [d.with, d.to]) if (has(x) && PLAYED.test(x)) hand.set(x, d.who);
    for (const [x, v] of Object.entries(d.then ?? {})) { const w = hand.get(x); if (!w || typeof v !== "string" || !/^(?:on|in) (?:the )?(?:ground|floor|place|grass|road)$/.test(v)) continue; if (/^(?:put|drop|throw|give|break|fall|sleep|lie)$/.test(d.do) && (d.with === x || d.to === x || d.who === x) || new RegExp(`\\b(?:puts?|lays?|sets?|leaves?|drops?|throws?|falls?|slips?|hides?|closes?)\\b.*\\b${last(x)}\\b`).test(how0(d)) || /^claps?\b/.test(how0(d))) hand.delete(x); else if (d.who === w || d.made) dropThen(d, x); }
    void b;
  }
}
