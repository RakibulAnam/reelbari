import { DRIVES } from "../story/rules"; import { nounsIn } from "../../remotion/world/kits/words";
import type { WorldBlock } from "../../remotion/world/types";
import type { Told } from "../story/types";

/**
 * A PLACE ON SOMETHING THAT CARRIES IT: the roof of a train, the deck of a trawler, the bed of a truck, a raft, a wing. Its top is
 * the ground of the scene (height 0) and the land, the water or the clouds lie that much lower and run past. `what` is what the
 * machine builder reads (remotion/world/kits/mount.ts). Words only, for the studio.
 */
export type Mount = { part: "roof" | "bed" | "deck" | "raft" | "wing" | "basket" | "hull"; what: string; /** the listed vehicle */ noun: string; over: "land" | "water" | "cloud"; /** it stands still */ still?: true };
const LAND = /^(?:bus|train|van|truck|car|ambulance|fire engine|cart|tractor|cng|cablecar)$/, SHIP = /^(?:launch|sailboat|speedboat|boat)$/;
/** it is spoken of, but the place is beside it, in it or a building of its own */
const BESIDE = /(?:\b(?:beside|next to|near|by|outside|under|underneath|below|behind|in front of|inside|in|into|within|from|opposite|past|with|and) (?:(?:a|an|the|his|her|their|its|old|big|small|moving|parked|red|blue|green|yellow|white|wooden) )*)$/i, HOUSE = /^(?:'s)?[ -]?(?:station|stop|stand|pad|site|field|zone|area|tower|cent(?:er|re)|base|day|party|control|depot|terminal|park|shed|garage|house|yard|ghat|dock|pier|window|cabin|door|interior|compartment|aisle|seat|ticket|driver|cafe|museum|factory|race|track|deck chair)/i, INSIDE = /\b(?:inside|interior|cabin|cockpit|engine room|galley|below deck|lower deck|hold of|compartment|aisle|seats? of|hall|dining|corridor)\b|কেবিন|ভেতর|ভিতর|ইঞ্জিন ?রুম|সিটে|কামরা/i;
const TOP = "roof ?top|roof|top|ছাদ\\S*|চাল\\S*|মাথায়", BED = "flat ?bed|bed|back|tray|cargo(?: (?:bed|area))?|open back|trailer|load|পেছন\\S*|পিছন\\S*|পিঠে|ডালা\\S*", DECK = "(?:open |upper |main |wooden |front |rear |fore|after)?deck|bow|stern|prow|ডেক\\S*|পাটাতন\\S*|গলুই\\S*|ছাদ\\S*|roof", ON = "on top of|on|onto|atop|aboard|on board|across";
const OF = "(?: of| on| from)?(?: (?:a|an|the|his|her|their))?(?: [\\w-]+){0,2} ?", U = "iu";
const near = (t: string, at: number, said: string, part: string): boolean => { const before = t.slice(Math.max(0, at - 60), at + 1), after = t.slice(at + said.length, at + said.length + 32); return new RegExp(`(?:^|[^\\p{L}])(?:${part})${OF}$`, U).test(before) || new RegExp(`^(?:'s|র|ের|এর|য়ের|টির|টার)?[ -](?:[\\w-]+ )?(?:${part})(?=$|[^\\p{L}\\p{M}])`, U).test(after); };
const STILL = /\b(?:parked|stopped|standing still|moored|docked|anchored|broken[- ]down|at the (?:pier|dock|harbou?r|station|quay))\b|থেমে থাকা|দাঁড়িয়ে থাকা|ঘাটে বাঁধা/iu;
const CRAFT = /\b(?:fishing|motor|cargo|sailing|big|large|patrol|passenger) ?(?:boat|vessel)\b|\btrawler|ট্রলার|মাছ ধরার (?:নৌকা|বোট)/iu;

/** the carrier some words of a place name; nothing when it is no more than something that stands there */
export function mountOf(text: string): Mount | undefined {
  const t = ` ${text.replace(/[-_]+/g, " ").replace(/\s+/g, " ").normalize("NFC")} `, out = (part: Mount["part"], noun: string, over: Mount["over"], word = noun): Mount => ({ part, noun, over, what: `underfoot ${part} ${word}`, ...(STILL.test(t) ? { still: true as const } : {}) }), all = nounsIn(t);
  const wing = /\bwings? of (?:a|an|the)?(?: [\w-]+){0,3} ?(?:plane|biplane|airplane|aeroplane|aircraft|jet)|(?:plane|biplane|airplane|aircraft)(?:'s)?(?: (?:upper|lower|top))? wings?\b|(?:বিমান|প্লেন|উড়োজাহাজ)\S*\s?(?:ডানা|পাখা)/iu; if (wing.test(t)) return out("wing", "plane", "cloud", /biplane/i.test(t) ? "biplane" : "plane");
  if (/\bballoon(?:'s)? basket|basket (?:of|under|beneath|below|hanging from) (?:a|the)?(?: ?[\w-]+){0,3} ?balloon|(?:in|aboard|inside) (?:a|the)(?: [\w-]+){0,2} hot[ -]air balloon|hot[ -]air balloon (?:in|above|over|basket|gondola)|বেলুনের ঝুড়ি/iu.test(t)) return out("basket", "balloon", "cloud");
  if (/\bsubmarine\b/i.test(t) && /\b(?:surfaced|on the surface|deck|top|back|hull|tower)\b/i.test(t) && !/\b(?:inside|control room|under ?water|cabin|periscope room)\b/i.test(t)) return out("hull", "submarine", "water");
  // (every time it is said: "hay cart, riding on a hay cart")
  for (const n of all.flatMap((q) => { const l: { name: string; said: string; at: number }[] = []; for (let i = t.indexOf(q.said, q.at); i >= 0; i = t.indexOf(q.said, i + 1)) l.push({ name: q.name, said: q.said, at: i }); return l; })) {
    const { name, said, at } = n, before = t.slice(0, at), after = t.slice(at + said.length), head = !BESIDE.test(before) && !HOUSE.test(after);
    if (name === "raft" && !/\b(?:beside|near|behind|next to) (?:a|the) $/i.test(before)) return out("raft", name, "water");
    if (SHIP.test(name)) { if (near(t, at, said, DECK) && !/\b(?:lower|below|under) deck/i.test(t)) return out("deck", name, "water", CRAFT.test(t) || name !== "launch" ? "trawler" : "ship"); if ((name === "launch" || CRAFT.test(t)) && !INSIDE.test(t) && (new RegExp(`(?:^|[^\\p{L}])(?:${ON}) (?:(?:a|an|the|his|her|their) )?(?:[\\w-]+ ){0,2}$`, U).test(before) || head && before.replace(/[^\p{L} ]/gu, "").trim().split(/\s+/).filter(Boolean).length < 4)) return out("deck", name, "water", CRAFT.test(t) ? "trawler" : "ship"); continue; }
    if (!LAND.test(name) || HOUSE.test(after) && !near(t, at, said, TOP)) continue;
    if (/^(?:truck|cart|van|tractor)$/.test(name) && near(t, at, said, BED) || name === "cart" && near(t, at, said, `${TOP}|${ON}|ওপর\\S*|উপর\\S*|উপরে`)) return out("bed", name, "land");
    if (near(t, at, said, TOP)) { const m = out("roof", name, "land"); return name === "cablecar" ? { ...m, still: true } : m; }
  }
  // "a deck, grey sea": nobody says of what
  return /\b(?:deck|bow|stern)\b|ডেকে?(?=\s)/iu.test(t) && /\b(?:sea|ocean|waves|rail|mast|sail\w*|ship|boat)\b|সাগর|সমুদ্র/iu.test(t) && !INSIDE.test(t) && !/\b(?:back|garden|pool|house|cabin) ?deck/i.test(t) ? out("deck", "launch", "water", "ship") : undefined;
}
const CARRIES = /^(?:.*-)?(?:raft|trawler|ferry|ship|launch|deck|vela|bhela|truck|pickup|wagon|cart)(?:-(?:deck|bed|back|top))?$|(?:^|-)(?:bus|train|van|car|cabin|truck|launch|ferry|ship|boat)-(?:roof|top|rooftop)$/, STANDS = /\b(?:station|platform|market|street|yard|depot|ghat|pier|dock|harbou?r|stand|terminal|stop)\b/;
/**
 * The carrier a place is on: by its own words, or because everybody the story has there is on one and the same raft, deck or truck
 * from the first to the last (the record may call the place "sea" and the raft one of its things).
 */
export function mountFor(told: Told, p: { id: string; what: string; in: boolean; has: readonly string[] }): Mount | undefined {
  // (a roof, a wing or a raft is never in a room, whatever the record says)
  const own = mountOf(`${p.id.replace(/-/g, " ")}, ${p.what}`); if (own && (!p.in || own.part !== "deck" || /\bdeck$/.test(p.id.replace(/-/g, " ")) || /\bdeck$/i.test(p.what.split(",")[0].trim()))) return own; if (p.in) return undefined;
  // (up in the sky, or out at sea, people are on what the place has: a wing, a basket, a raft)
  const has = p.has.join(", ").replace(/-/g, " "), up = /\b(?:sky|air|clouds)\b/i.test(p.what.split(/,|\b(?:over|above|with|at|in|and)\b/)[0]) || /^(?:.*-)?(?:sky|air|clouds)$/.test(p.id);
  if (up && !/\bunder|below|beneath/i.test(p.what)) { const w = has.match(/\b(?:bi)?plane|aeroplane|airplane|aircraft\b/), m = /\bwings?\b/.test(has) && w ? mountOf(`wing of a ${w[0]}`) : /\bbasket\b/.test(has) && /balloon/.test(`${has} ${p.what}`) ? mountOf("balloon basket") : undefined; if (m) return m; }
  /** what carries it in the end: the hay lies on the cart, so who lies on the hay is on the cart */ const bears = (id: string | undefined, n = 0): string | undefined => (!id || CARRIES.test(id) || n > 2 ? id : (() => { const l = told.lies[id]?.find((q) => /^(?:on|in)$/.test(q.v.rel) && q.v.of && q.v.of !== id)?.v.of, e = l && bears(l, n + 1); return e && CARRIES.test(e) ? e : id; })());
  const states = Object.values(told.is).flatMap((l) => l.filter((s) => s.v.place === p.id && !/^(?:gone|fly|swim|float)$/.test(s.v.pose))).map((s) => ({ v: { ...s.v, of: bears(s.v.of) } })), /* (a buffalo of the story that somebody rides is a body, not a machine under them) */ on = states.filter((s) => /^(?:on|in)$/.test(s.v.rel ?? "") && CARRIES.test(s.v.of ?? "") && !(s.v.of! in told.is)).map((s) => s.v.of!), one = on[0];
  /* (who drives it is in its cab, and it drives) */ if (one && Object.entries(told.is).some(([w, l]) => DRIVES.test(w) && l.some(({ v }) => v.of === one && v.rel === "in"))) return undefined;
  if (!one || new Set(on).size > 1 || states.some((s) => s.v.of && s.v.of !== one && !on.includes(s.v.of) && /shore|bank|beach|road|street|ground|pier|dock/.test(s.v.of)) || on.length < states.length * 0.5) return undefined;
  const w = one.replace(/-/g, " "), m = /(?:roof|top)$/.test(w) ? mountOf(w) : mountOf(/raft|ship|trawler|ferry|launch/.test(w) ? `on the ${w}` : `bed of the ${w}`) ?? (/deck/.test(w) ? mountOf("ship's deck") : /vela/.test(w) ? mountOf("raft") : undefined); return m && (STANDS.test(p.what) ? { ...m, still: true as const } : m);
}
/** another vessel than the one they are on is in sight */
export const isOther = (words: string, m: Mount): boolean => { const t = words.replace(/-/g, " "), l = nounsIn(t); return l.some((n) => (m.noun === "raft" ? SHIP.test(n.name) : (SHIP.test(n.name) || n.name === "raft") && (/\b(?:another|other|second|passing|distant|far[- ]off|rescue|enemy|pirate|approaching|small|little) (?:[\w-]+ )?$/i.test(t.slice(0, n.at)) || /^(?:raft|lifeboat|rowboat|dinghy|canoe|speedboat)$/.test(n.said.toLowerCase())))); };
/** what of a mount the record speaks of as a thing of the place: it is the ground there */
export const isMountPart = (id: string, m: Mount | undefined): boolean => !!m && (m.over === "land" && /(?:^|-)(?:tunnel|bridge|gantry|signal|tracks?|rails|road)$/.test(id) || /(?:^|-|roof|deck)(?:roof|roof-?top|deck|floor|planks?|bed|truck-bed|back|top|wing|hull|raft|vela|basket|railing|rail|rim|ladder|edge)$/.test(id) || nounsIn(id.replace(/-/g, " ")).some((n) => n.name === m.noun) || id.replace(/-?\d+$/, "").split("-").pop() === m.noun);

/** where nothing holds anybody down: outside among the stars there is no ground either ("open"), aboard there are walls ("cabin") */
export function adrift(text: string, inside: boolean): "open" | "cabin" | undefined {
  const t = text.replace(/[-_]+/g, " "); if (/\b(?:moon|mars|asteroid|planet|lunar|martian|crater|launch|museum|school|classroom|mission control|control cent\w+|ground control|simulator|desert|on earth|parking|shared space|space for)\b|চাঁদ|মঙ্গল|জাদুঘর/iu.test(t)) return undefined;
  if (!/\b(?:outer|deep) space\b|\bspace ?(?:walk|station|ship|craft|shuttle|capsule|void|hull)\b|\bin space\b|^ ?space\b|\bspace\b[^.]*\bstars?\b|\borbit(?:ing)?\b|\bvoid\b|\bsatellite\b(?! dish)|\bstation (?:hull|module)\b|\b(?:zero|micro)[ -]?gravity\b|\bweightless\w*|মহাকাশ|মহাশূন্য|নভোযান/iu.test(t)) return undefined;
  return inside && !/\b(?:outside|exterior|outer hull|spacewalk|void)\b|বাইরে/iu.test(t) || /\b(?:inside|interior|cabin|cockpit|bridge of|corridor|galley|crew quarters|control room)\b|ভেতরে/iu.test(t) && !/\boutside\b/i.test(t) ? "cabin" : "open";
}
/** the near side of a basket stands this far before its middle, metres: nearer to us than whoever is in it */
const RIM = 1.75;
/** the carrier as the world block has it: under everybody's feet at height 0 (`parts`: what comes over it) */
export function underfoot(m: Mount, parts: NonNullable<WorldBlock["assemblies"]>[number]["parts"] = []): { assemblies: NonNullable<WorldBlock["assemblies"]>; supports: NonNullable<WorldBlock["supports"]> } {
  const ids = ["underfoot", ...(m.part === "basket" ? ["underfront"] : [])];
  return { assemblies: ids.map((id, k) => ({ id, what: `${m.what}${k ? " front" : m.still ? " still" : ""}`, size: [0, 0, 0], parts: k ? [] : parts, seats: [] })) as unknown as NonNullable<WorldBlock["assemblies"]>, supports: ids.map((who, k) => ({ who, t: 0, by: "none", move: "still", turn: { pitch: 0, yaw: 90 }, path: [{ t: 0, at: [0, 0, k ? RIM : 0] }] })) as NonNullable<WorldBlock["supports"]> };
}
/** the whole place lies under water: a reef, the bottom of a river. Not what is built there with air in it */
export const deepDown = (text: string): boolean => { const t = text.replace(/[-_]+/g, " "); return /\bsea bed under water\b/i.test(t) || /\bunder ?water\b|\bunder ?sea\b|\b(?:sea|ocean) ?(?:bed|floor)\b|\b(?:bottom|depths?) of (?:the|a) (?:sea|ocean|lake|river|pond|water)\b|\bcoral reef\b|\bdeep under the (?:sea|water|waves)\b|(?:পানির|জলের|সাগরের|সমুদ্রের|নদীর) (?:নিচে|নীচে|তলায়|তলদেশে|গভীরে)/iu.test(t) && !/\b(?:tunnel|aquarium|submarine|lab|base|city|house|cabin|hotel)\b/i.test(t); };
/** what is round whoever nothing holds down */
export const freeOf = (k: "open" | "cabin" | "deep"): Pick<WorldBlock, "place" | "medium"> => k === "deep" ? { medium: { base: { kind: "water", g: 0.4, vt: 1, tempo: 0.6, see: 30 }, parts: [] } } : ({ ...(k === "open" ? { place: { shell: "void", ground: "none", horizon: { kind: "stars", at: 0.45 }, marks: [], fill: [] } } : {}), medium: { base: k === "open" ? { kind: "vacuum", g: 0, vt: 1e9, tempo: 0.6, see: 1e9 } : { kind: "air", g: 0, vt: 50, tempo: 0.7, see: 200 }, parts: [] } });
/** the turn of the k-th of them, degrees */
export const TILT = [12, -16, 24, -8];
/** a quay, a street or a field has no walls, whatever a record says of it; "field hospital" and "beach house" are named for what they are */
const OPEN = /\b(?:quay|harbou?r|docks?|pier|jetty|wharf|(?:road|river|lake|sea)?side|streets?|roads?|lanes?|alleys?|highway|fields?|padd(?:y|ies)|meadow|pasture|beach|(?:sea)?shore|coast|(?:court|back|front|school|farm|barn)?yard|rivers?|(?:river)?banks?|streams?|canal|ghat|sea|ocean|lake|pond|forest|jungle|woods|garden|park|playground|hills?|hilltop|hillside|mountains?|valley|desert|cliffs?|rocks|island|village|roof ?top|roof|bridge|crossroads|crossing|sky|space|orbit)$/i;
export const openAir = (what: string): boolean => { const head = what.replace(/[-_]+/g, " ").split(/,|\b(?:of|with|at|in|on|by|near|under|beside|outside|before|after|during|where|full|and|along|behind)\b/i)[0].trim(); return (OPEN.test(head) || /\b(?:outdoors?|open[- ]air)\b/i.test(head)) && !/\b(?:indoor|covered|inside|model|toy|painted)\b/i.test(what); };
