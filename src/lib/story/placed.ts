import { ANIMAL } from "./repair";
import { darkIn, hourSaid, wakesIn } from "./rules";
import type { Beat, Rec, RecPlace } from "./types";
/**
 * A place that is said is a place. The answers often keep the first place for a whole story: somebody wakes up in the street, and is
 * back on the boat at the bottom of the sea. What is done there says where it is, and an hour that a sentence begins with is its hour.
 */
const BED = /(?:^|-)(?:bed|cot|mattress|hammock|sofa|mat|charpoy|bunk)s?$/, BOAT = /(?:^|-)(?:boat|ship|raft|canoe|yacht|dinghy|trawler|ferry|launch)$/;
const BELOW = /\bunder ?water|\bunder the (?:sea|ocean|water|waves)|\b(?:sea|ocean|lake|river) ?(?:bed|floor|bottom)\b|\bbottom of the (?:sea|ocean|lake|river)|\bdeep sea|\breef\b/i;
const WAKES = /\b(?:wakes?|waking|woke|awakes?|awoke)\b|\b(?:gets?|getting|got|climbs?|jumps?|rises?) (?:up )?(?:out of|from) (?:the |his |her |their )?bed\b/i;
/** a part of one place and of no other: its rails, its bridge */
const own = (id: string, here: RecPlace, all: RecPlace[]) => !here.has.includes(id) && id !== here.id && !id.startsWith(`${here.id}-`) && all.some((p) => p !== here && (id.startsWith(`${p.id}-`) || id === p.id));

export function placed(rec: Rec): string[] {
  const notes: string[] = [], at = (id: string) => rec.places.find((p) => p.id === id), move = (b: Beat, id: string, make: () => RecPlace) => { const from = at(b.place); if (!at(id)) rec.places.push(make()); if (from) for (const d of b.deeds) for (const x of [d.to, d.end?.of]) if (x && from.has.includes(x) && !at(id)!.has.includes(x)) at(id)!.has.push(x); b.place = id; notes.push(`sentence ${b.s} plays in ${id}`); };
  const people = new Set(rec.cast.filter((c) => !c.living && !ANIMAL.test(c.id.replace(/-/g, " "))).map((c) => c.id));
  // whoever wakes up and gets up does so where the bed is, unless the story laid them down elsewhere
  const lain = new Set(Object.entries(rec.start).filter(([, i]) => /^(?:lie|sit)$/.test(i.pose) && !BED.test(i.of ?? "")).map(([w]) => w));
  for (const [i, b] of rec.beats.entries()) {
    const p = at(b.place), d = b.deeds.find((x) => people.has(x.who) && WAKES.test(x.how ?? ""));
    if (d && p && !p.in && !lain.has(d.who) && !p.has.some((h) => BED.test(h)) && !BED.test(d.to ?? "") && !/\b(?:tent|camp|boat|ship|train|bus|hammock|deck|raft)\b/.test(p.what)) {
      const id = at("bedroom") ? "bedroom" : rec.places.find((q) => q.in && q.has.some((h) => BED.test(h)))?.id ?? "bedroom", clock = b.deeds.some((x) => /(?:^|-)(?:clock|watch|alarm)$/.test(x.to ?? ""));
      move(b, id, () => ({ id, what: "bedroom with a bed", in: true, ...(p.time ? { time: p.time } : {}), has: ["bed", ...(clock ? ["clock"] : [])] })); for (const x of b.deeds) if (x === d) { x.to ??= "bed"; }
      // (and the next sentence is out of doors again as it was: it has its own place)
    }
    /* (at home it is the room with the bed) */ if (p?.in && wakesIn(rec.sentences[b.s - 1]?.text ?? "") && !p.has.some((h) => BED.test(h)) && /\b(?:rooms?|home|house|flat|apartment|hut|dorm\w*)\b/.test(p.what) && !/\b(?:living|class|bath|waiting|court|office|store|meeting)/.test(p.what) && b.deeds.some((x) => people.has(x.who))) { p.has.push("bed"); p.what = `bedroom, ${p.what}`; notes.push(`${p.id} has a bed: somebody wakes up there`); }
    for (const x of b.deeds) if (x.end && /^(?:lie|sleep)$/.test(x.end.pose) && x.end.of && !/^(?:ground|floor)$/.test(x.end.of)) lain.add(x.who);
    // whoever is on the boat is above the water, also when the story was at the bottom of it
    const up = b.deeds.find((x) => people.has(x.who) && x.end && /^(?:on|in)$/.test(x.end.rel ?? "") && BOAT.test(x.end.of ?? "")), q = at(b.place);
    if (up && q && !q.in && BELOW.test(`${q.id.replace(/-/g, " ")}, ${q.what}`)) { const boat = up.end!.of!; move(b, "open-water", () => ({ id: "open-water", what: "boat on the open sea", in: false, ...(q.time ? { time: q.time } : {}), has: [boat] })); q.has = q.has.filter((h) => h !== boat); b.deeds = b.deeds.filter((x) => people.has(x.who) || x.end?.pose !== "gone"); }
    void i;
  }
  // the lid of a chest lies on the chest, never on somebody's chest
  for (const [id, v] of Object.entries(rec.things)) { const m = /(?:^|-)(?:lid|latch|padlock|lock|key-?hole)$/.test(id) ? /^(?:on|in) \S+ (chest|trunk)$/.exec(v) : null; if (!m) continue; rec.things[id] = `on ${m[1]}`; rec.things[m[1]] ??= "in place"; for (const b of rec.beats) for (const d of b.deeds) if (d.to === id && /^(?:pull|lift|push|open)$/.test(d.do)) { d.do = "open"; d.to = m[1]; const p = at(b.place); if (p && !p.has.includes(m[1])) p.has.push(m[1]); } notes.push(`${id} is on the ${m[1]}`); }
  // rails, a gate, a wall of the first place are not in the next one
  for (const b of rec.beats) { const p = at(b.place); if (p) for (const d of b.deeds) if (d.end?.of && own(d.end.of, p, rec.places) && !(d.end.of in rec.things) && !rec.cast.some((c) => c.id === d.end!.of)) { notes.push(`${d.end.of} is not in ${p.id}`); delete d.end.of; delete d.end.rel; } }
  // a hut, a station in the ice stands in the ice as well: its land is the land the story is in
  const LAND = /\b(?:snow\w*|ice|icy|antarctic\w*|arctic|desert|moon|mars|(?:alien|red|strange) planet)\b/i, lands = rec.places.filter((p) => !p.in).map((p) => LAND.exec(`${p.id.replace(/-/g, " ")}, ${p.what}`)?.[0]);
  if (lands[0] && new Set(lands.filter(Boolean)).size === 1) for (const p of rec.places) if (!p.in && /\b(?:station|hut|cabin|base|camp|tent|house|building|store|shop|door)\b/i.test(p.what) && !LAND.test(p.what) && !/\b(?:city|town|street|village|home|train|bus|railway)\b/i.test(p.what)) { const l = lands[0]!.toLowerCase(); p.what = `${p.what}, ${/^(?:snow|ice|icy|a(?:nta)?rctic)/.test(l) ? "in the snow" : l === "desert" ? "in the desert" : `on ${l.includes(" ") ? "the " : ""}${l}`}`; notes.push(`${p.id} is ${p.what.split(", ").pop()}`); }
  // the hour a sentence begins with; and down where it is dark, it is dark
  const now = new Map(rec.places.map((p) => [p.id, p.time])); let hour: string | undefined;
  for (const b of rec.beats) { const s = rec.sentences[b.s - 1], said = s && hourSaid(s.text), was = b.time ?? hour ?? now.get(b.place); if (said && !b.time && was && was !== said && !(said === "day" && /morning|noon|day/.test(was))) { b.time = said; notes.push(`${said} in sentence ${b.s}`); } hour = b.time ?? hour; const p = at(b.place); if (p && s && BELOW.test(`${p.id.replace(/-/g, " ")}, ${p.what}`) && darkIn(s.text) && p.time !== "night") { p.time = "night"; notes.push(`it is dark in ${p.id}`); } }
  return notes;
}
