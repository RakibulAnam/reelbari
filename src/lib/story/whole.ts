import { isBeastPerson } from "../../remotion/recipe/species";
import { ANIMAL, rename } from "./repair";
import { crowdIn, comesOut, goesOut, goneDown, insideSaid, oneSex, passedSaid, treeSaid } from "./rules";
import type { Rec } from "./types";
/**
 * WHERE EVERYTHING IS OTHERWISE. "Sunken", "under the ground", "inside a whale" are said of a whole place: not one thing in it but its
 * ground, its light and what closes it in are of that kind. A place is told again here in plain words that remotion/place/words.ts
 * knows, and gets what a sentence goes past, the tree that is named, and nobody whom no sentence asks in.
 */
const DRY = /\b(?:submarine|aquarium|tunnel|dome|lab\w*|base|station|metro|subway|railway|parking|garage|car park|pool|bath\w*|tank|bowl|bunker|basement|cellar|sewer|vault|mines?|tombs?|crypt|caves?|caverns?|grotto|burrow|den|nest|hole|tuk|restaurant|shelter|passage)\b/i;
const DROWNED = /\b(?:sunken|sunk|drowned|submerged) (?:\w+ ){0,2}?(ship|boat|wreck|vessel|galleon|submarine|city|town|temple|palace|village|castle|ruins?|house|kingdom|church)\b|\b(ship ?wreck|wreck)\b(?=.*\b(?:sea|water|ocean)\b)/i, BENEATH = /\b(?:under|beneath|below|at the bottom of) (?:the )?(?:sea|ocean|waves|water|lake|river)\b|\bunder ?(?:water|sea)\b|\b(?:sea|ocean|lake) (?:bed|floor)\b/i;
const BUILT = /\b(?:ship|boat|wreck|galleon|vessel|cabin|city|town|temple|palace|village|castle|ruins?|house|kingdom|church|street|school|market|shop|room|hall)\b/i, HULL = /\b(?:ship\w*|boat|wreck|galleon|vessel|submarine|cabin)\b/i;
const EARTH = /\b(?:under ?ground|subterranean|below ground|(?:under|beneath|below) (?:the )?(?:ground|earth|soil|city|town|village|desert|sand|mountain|well|hill))\b|\b(?:at|in) the bottom of (?:a|an|the) (?:\w+ )?well\b/i, HOMES = /\b(?:city|town|village|streets?|market|bazaa?r|kingdom|world|houses?|homes?|neighbou?rhood)\b/i;
const INSIDE = /\b(?:inside|interior|insides|belly|stomach|within|hollow) (?:of |in )?(?:a |an |the )?((?:[\w'-]+ ){0,3}?[\w'-]+)(?=\s*(?:[,.;]|$|\bwith\b|\blit\b|\bfull\b))/i;
const BEAST = /\b(?:whale|dragon|monster|giant|crocodile|serpent|dinosaur|shark|beast)\b/i, TREE = /\b(?:trees?|trunk|log|oak|banyan|baobab|stump)\b/i, WORKS = /\b(?:clocks?|clock ?tower|watch|machine|engine|music ?box|computer|robot)\b/i, HILL = /\b(?:mountain|hill|rock|volcano|cliff|boulder)\b/i;
/** rooms where nobody comes in whom nobody asked */
const OPEN_TO_ALL = /\b(?:stadium|arena|court ?room|theat(?:er|re)|cinema|auditorium|halls?|market|bazaar|station|platform|airport|mall|shop|store|restaurant|caf[eé]|canteen|bus|train|club|party|wedding|concert|circus|museum|gym\w*|mosque|church|temple|waiting|lobby|ferry|ring|pitch|crowd\w*|packed|busy)\b/i;
const FURNISH: [RegExp, string][] = [[/\blibrary\b/i, "bookshelf"], [/\bschool|class ?room\b/i, "desk"], [/\b(?:kitchen|restaurant)\b/i, "table"]];

export function whole(rec: Rec): string[] {
  const notes: string[] = [];
  // (the kind is in what they are called: a "mole-woman" whom the answer describes as an adult woman is a mole)
  for (const c of rec.cast) { const name = c.id.replace(/-/g, " "); if (isBeastPerson(name) && !isBeastPerson(c.what ?? "")) { c.what = `${name}, ${c.what ?? ""}`.replace(/, $/, ""); notes.push(`${c.id} is a ${name}`); } }
  // (inside the whale is a place of its own, from the sentence that says so to the one that brings them out)
  { let into: string | null = null; for (const b of rec.beats) { const t = rec.sentences[b.s - 1]?.text ?? "", p = rec.places.find((q) => q.id === b.place), said = insideSaid(t); if (said) into = said; else if (into && comesOut(t)) into = null; if (!into || !p || p.in && !/\b(?:sea|ocean)\b/.test(p.what)) continue;
    const id = `inside-${into}`, what = into === "tree" ? "hollow of a tree" : into === "clock" ? "works of a clock" : `belly of a ${into}`; if (!rec.places.some((q) => q.id === id)) rec.places.push({ id, what, in: true, time: "night", has: [] }); if (b.place !== id) { b.place = id; notes.push(`sentence ${b.s} plays in ${id}`); b.deeds = b.deeds.filter((d) => d.who !== into); for (const d of b.deeds) if (d.end?.of && new RegExp(`${into}|^${p.id}$|^sea$`).test(d.end.of)) { delete d.end.of; delete d.end.rel; } } } }
  for (const p of rec.places) {
    const w = `${p.id.replace(/-/g, " ")}, ${p.what}`, beats = rec.beats.filter((b) => b.place === p.id), texts = beats.map((b) => rec.sentences[b.s - 1]?.text ?? ""), was = p.what, dry = DRY.test(w);
    const down = DROWNED.exec(w) ?? (BUILT.test(p.what) && BENEATH.test(w) ? BUILT.exec(p.what) : null), gone = down || !BUILT.test(p.what) ? null : goneDown(texts.join(" "), p.what);
    if (/^(?:sea bed under water|cavern under the ground|belly of|hollow of|works of)\b/.test(p.what)) continue;
    const inner = INSIDE.exec(p.what)?.[1] ?? "";
    if ((down || gone === "water") && !(dry && !DROWNED.test(w))) { p.what = `sea bed under water, ${HULL.test(down?.[0] ?? p.what) || HULL.test(p.what) ? "inside the wreck, ribs of a wreck" : "sunken columns"}`; p.in = false; }
    else if ((EARTH.test(w) || gone === "earth") && !dry) { p.what = `cavern under the ground${HOMES.test(w) ? ", houses in the rock" : ""}`; p.in = true; p.time = "night"; const f = FURNISH.find(([re]) => re.test(w))?.[1]; if (f && !p.has.some((h) => h.includes(f))) p.has.push(f); }
    else if (inner && !/\b(?:cage|enclosure|zoo|house|costume|suit|shop|store|museum|room)\b/i.test(inner)) {
      const last = inner.split(" ").slice(-2).join(" "), made = WORKS.test(last) ? "works of a clock" : TREE.test(last) ? "hollow of a tree" : BEAST.test(last) || ANIMAL.test(last) ? `belly of a ${inner}` : HILL.test(inner) ? "cavern under the ground" : ""; if (made) { p.what = made; p.in = true; if (!/clock/.test(made)) p.time = "night"; }
    }
    // ("a village road under a bridge" is under it first of all)
    if (!p.in && !/^(?:under|area under)/.test(p.what)) { const m = /\b(?:under|beneath|below|underneath) (?:a|an|the) (?:[\w-]+ ){0,3}?(?:bridge|fly ?over|viaduct)\b/i.exec(p.what); if (m) p.what = `${m[0]}, ${p.what.replace(m[0], "").trim()}`; }
    // (what a sentence goes past, one after the other, stands there in the order it is told)
    if (p.what === was && !p.in && !/\bpast an? \w/.test(p.what)) { const by = [...new Set(texts.flatMap((t) => passedSaid(t)))].slice(0, 4), new1 = by.filter((x) => !new RegExp(`^[^,]*?\\b(?:under|beneath|behind|beside|near|outside|by|before)\\b[^,]*\\b${x}s?\\b`, "i").test(p.what) && (by.length > 1 || !new RegExp(`\\b${x}s?\\b`, "i").test(p.what))); if (new1.length) p.what = `${p.what}, ${new1.map((x) => `past a ${x}`).join(", ")}`; }
    // (a tree with a name of its own is that tree)
    if (!p.in) for (const t of treeSaid(texts.join(" "))) { const old = [...p.has, ...Object.keys(rec.things)].find((h) => /(?:^|-)tree$/.test(h) && !h.startsWith(t)), id = `${t}-tree`; if (old) { if (rec.things[old]) { rec.things[id] = rec.things[old]; delete rec.things[old]; } rename(rec, old, id); p.has = p.has.map((h) => (h === old ? id : h)); p.what = p.what.replace(/\b(?:(?:an?|the) )?(?:big |tall |old |shady )?(?:\w+ )?tree\b/i, `a ${t} tree`); } if (!new RegExp(t, "i").test(p.what)) p.what = `${p.what}, a ${t} tree`; if (!p.has.some((h) => h.includes(t)) && old) p.has.push(id); }
    // (a tap in a room is over a sink; a wall of the room is the room's own; the hall is no thing in the hall; "kitchen door" has a door)
    if (p.in) for (const h of [...p.has]) if (/^(?:water-?)?taps?$|^faucet$/.test(h)) { const id = "tap-sink"; if (rec.things[h]) { rec.things[id] = rec.things[h]; delete rec.things[h]; } rename(rec, h, id); p.has = p.has.map((x) => (x === h ? id : x)); }
    if (p.in) for (const [k, v] of Object.entries(rec.things)) { const m = /^(?:on|in|at) (\S+)-wall$/.exec(v); if (m && (p.id.includes(m[1]) || p.what.includes(m[1]))) rec.things[k] = "on wall"; }
    { const itself = (h: string | undefined) => !!h && /(?:^|-)(?:hall|hallway|corridor|room|classroom|street|road|lobby)$/.test(h) && !rec.places.some((q) => q.id === h); p.has = p.has.filter((h) => !itself(h)); for (const i of [...beats.flatMap((b) => b.deeds.map((d) => d.end)), ...Object.values(rec.start)]) if (i && itself(i.of)) { delete i.of; delete i.rel; } }
    { const m = /(?:^|-)(door|gate|window|balcony-door)$/.exec(p.id); if (m && !p.has.some((h) => h.endsWith(m[1]))) p.has.push(m[1]); }
    // (a hill people are up on, out of the water, is one that bears them)
    for (const b of beats) for (const i of b.deeds.map((d) => d.end)) if (i?.rel === "on" && /^(?:hill|hillock|knoll|high-ground|mound|hill-?top)$/.test(i.of ?? "") && i.of !== p.id && /\b(?:flood\w*|water|sea|river|lake)\b/i.test(`${w} ${rec.beats.flatMap((q) => (q.world ?? []).map((x) => x.what)).join(" ")}`)) { const id = "green-knoll", h = i.of!; if (rec.things[h]) { rec.things[id] = rec.things[h]; delete rec.things[h]; } rename(rec, h, id); p.has = [...new Set([...p.has.map((x) => (x === h ? id : x)), id])]; }
    // (a flooded house is under water from its first picture)
    if (/\b(?:flooded|water-?logged)\b/i.test(p.what) && beats[0] && !beats[0].world?.some((x) => x.what === "flood") && beats.some((b) => b.world?.some((x) => x.what === "flood"))) beats[0].world = [...(beats[0].world ?? []), { what: "flood", word: texts[0].trim().split(/\s+/)[0] }];
    if (p.what !== was) notes.push(`${p.id}: ${p.what}`);
    // (nobody comes into a room whom no sentence asks in; "full of frogs" is no crowd of people)
    if (p.in && !OPEN_TO_ALL.test(w)) { let asked = false; for (const b of beats) { asked ||= crowdIn(rec.sentences[b.s - 1]?.text ?? ""); if (!asked && b.world?.some((x) => x.what === "crowd")) { b.world = b.world.filter((x) => x.what !== "crowd"); if (!b.world.length) delete b.world; notes.push(`s${b.s} nobody else is in ${p.id}`); } } }
  }
  // ("in the captain's cabin", which is no place of the record, is here)
  for (const [k, v] of Object.entries(rec.things)) { const m = /^(?:in|at|on) (\S*(?:cabin|room|hall|house|kitchen|ship|city|town|yard))$/.exec(v); if (m && !rec.places.some((p) => p.id === m[1] || p.has.includes(m[1])) && !rec.things[m[1]] && !rec.cast.some((c) => c.id === m[1])) { rec.things[k] = "in place"; for (const b of rec.beats) for (const d of b.deeds) { if (d.to === m[1]) { const door = d.do === "open" || d.do === "close" ? [...Object.keys(rec.things), ...rec.places.flatMap((p) => p.has)].find((x) => /(?:^|-)door$/.test(x)) ?? "door" : undefined; if (door) d.to = door; else delete d.to; } if (d.end?.of === m[1]) { delete d.end.of; delete d.end.rel; } } } }
  // (one person in the whole story, and the script only ever says "she": the name and the "man" are the reader's)
  { const l = rec.cast.filter((c) => !c.living && !(c.n && c.n > 1) && c.id !== "me" && !ANIMAL.test(`${c.id} ${c.what ?? ""}`.replace(/-/g, " ")) && !/boat|ship|car|van|robot/.test(`${c.id} ${c.what ?? ""}`)), all = rec.sentences.map((q) => q.text).join(" "), c = l[0], one = l.length === 1 ? oneSex(all) : null; if (c && one && !new RegExp(`\\b${c.id.split("-")[0]}\\b`, "i").test(all) && c.what) { const to: Record<string, string> = one === "female" ? { man: "woman", boy: "girl", male: "female" } : { woman: "man", girl: "boy", female: "male" }, was = c.what; c.what = was.replace(/\b(?:man|boy|male|woman|girl|female)\b/gi, (x) => to[x.toLowerCase()] ?? x); if (c.what !== was) { c.sex = one; notes.push(`${c.id} is a ${c.what}`); } } }
  // (a light that goes dark is no deed of somebody who has not come yet)
  for (const b of rec.beats) if (goesOut(rec.sentences[b.s - 1]?.text ?? "")) b.deeds = b.deeds.filter((d) => !(/\blights? (?:goes|go|went)\b|\bgoes (?:dark|out)\b/.test(d.how ?? "") && rec.start[d.who]?.pose === "gone" && b === rec.beats.find((q) => q.deeds.some((x) => x.who === d.who)) && !new RegExp(`\\b${d.who.split("-")[0]}\\b`, "i").test(rec.sentences[b.s - 1]?.text ?? "")));
  // a light that goes out goes out at its word
  for (const b of rec.beats) { const p = rec.places.find((x) => x.id === b.place), word = goesOut(rec.sentences[b.s - 1]?.text ?? ""); if (!word || !p || !p.in && !/night|evening/.test(b.time ?? p.time ?? "") || b.world?.some((x) => x.what === "dark")) continue; b.world = [...(b.world ?? []).filter((x) => x.what !== "light"), { what: "dark", word }]; notes.push(`s${b.s} the light goes out`); }
  return notes;
}
