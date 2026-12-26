import { wornKindOf } from "../../remotion/stage/worn";
import { isLowWall } from "./stage/supports";
import { WATERY } from "./stage/spots";
import { partOf } from "./relations";
import { fliesByName } from "../../remotion/stage/airborne";
import { CHASED, floodsIn, nextDay, saysThing, SINKING, UPWARD, worldAt } from "./rules";
import { settled } from "./states";
import { asTold } from "./first";
import { ANIMAL, GROUND, VEHICLE, wordAt } from "./repair";
import { wordsOf } from "./sentences";
import type { Deed, Feel, Hold, HoldAt, Is, Mark, Must, Rec, Rel, Span, Told, World } from "./types";

/**
 * Plays the record: out of "what changes" comes "what is", for every person, every thing and the world, from the first word to the
 * last. The laws (STORY 3): a state lasts until a deed ends it; everybody is in one place; a thing is in one spot; the world lasts
 * until it is said to be over and stays in its place; speaking changes nobody.
 */
export const before = (a: Mark, b: Mark) => a.s < b.s || (a.s === b.s && a.k < b.k - 1e-9);
export const within = (m: Mark, a: Mark, b: Mark) => !before(m, a) && before(m, b);
/** what is true at a moment */
export const nowOf = <T>(l: readonly Span<T>[] | undefined, m: Mark): T | undefined => l?.find((x) => within(m, x.a, x.b))?.v ?? (l?.length && !before(m, l[l.length - 1].a) ? l[l.length - 1].v : undefined);
const SLOT: [RegExp, HoldAt][] = [/* (on a body: worn, or round it, and in no hand) */ [/\bbody\b/, "back"], [/\bpocket|jacket|coat|shirt|bag\b/, "pocket"], [/\bback\b|shoulder/, "back"], [/\bneck\b/, "neck"], [/\beyes?\b|face|nose/, "eyes"], [/\bhead|hair\b|\bforehead\b|\bbrow\b/, "head"], [/\bwrist\b/, "wrist"], [/\bmouth\b/, "mouth"], [/\b(?:foot|feet|toes?)\b/, "foot"], [/\b(?:hands|arms|lap)\b/, "hands"], [/\bhands?\b/, "hand"]];
/** nobody sits on a ladder as on a chair: they are up on its rungs */
/** "on kader-back" is on Kader */
const ONES = /-(?:back|shoulders?|lap|neck|head|arms?)$/;
const settle = (cast: ReadonlySet<string>, i0: Is): Is => { const i = /* (kneeling "on" somebody is beside them) */ i0.of && cast.has(i0.of) && i0.rel === "on" && /^(?:kneel|crouch)$/.test(i0.pose) ? { ...i0, rel: "beside" as const } : i0; const w = i.of && !cast.has(i.of) && ONES.test(i.of) ? i.of.replace(ONES, "") : ""; return onRungs(cast.has(w) ? { ...i, of: w, ...(i.pose === "sit" ? { pose: "ride" as const } : {}) } : i); };
const onRungs = (i: Is): Is => (/^(?:sit|kneel|crouch)$/.test(i.pose) && /^(?:on|in)$/.test(i.rel ?? "") && /(?:^|-)ladder$/.test(i.of ?? "") ? { ...i, pose: "climb" } : i);
/** "in lucia hand", "on table", "in place" */
export function spotOf(text: string, cast: ReadonlySet<string>, known: readonly string[] = []): { hold?: { who: string; at: HoldAt }; lie?: { rel: Rel; of: string } } {
  const s = text.toLowerCase().replace(/'s\b/g, ""), m = /\b(on|in|under|beside|behind|above|before|at)\s+(?:the\s+)?([\w-]+)/.exec(s), words = s.split(/\s+/), who = words.find((w) => cast.has(w)) ?? [...cast].find((c) => words.some((w) => w.length > 2 && c.split("-").includes(w)));
  if (who) { const at = SLOT.find(([r]) => r.test(s))?.[1]; if (at || !m || m[1] === "in" || m[1] === "on") return { hold: { who, at: at ?? "hand" } }; return { lie: { rel: m[1] as Rel, of: who } }; }
  // (every "on high shelf beside the stove" in it: the first whose thing the place has, by its whole name or its last word, else the first; a nail or a hook is only the wall)
  const all = [...s.matchAll(/\b(on|in|under|beside|behind|above|before|at|against|near|by)\s+(?:the\s+|an?\s+)?([\w-]+(?:\s+(?!(?:on|in|under|beside|behind|above|before|at|against|near|by)\b)[\w-]+)*)/g)].map((q) => { const id = q[2].trim().replace(/\s+/g, "-"), rel = (/against|near|by/.test(q[1]) ? "beside" : q[1]) as Rel, last = id.split("-").pop()!, hit = known.find((k) => k === id || k === q[2].split(" ")[0]) ?? known.find((k) => k.endsWith(`-${last}`) || k === last || id.endsWith(`-${k}`)); return { rel, of: hit ?? id, hit: !!hit }; }), one = all.find((q) => q.hit) ?? all[0];
  if (one && /^(?:nail|hook|peg)s?$/.test(all[0].of)) return { lie: { rel: "on", of: "wall" } };
  if (one) return { lie: { rel: one.rel, of: !one.hit && (GROUND.test(one.of.split("-").pop()!) || /-(?:corner|side|edge|end|top|bottom)$/.test(one.of)) ? "ground" : one.of } };
  return m ? { lie: { rel: m[1] as Rel, of: GROUND.test(m[2]) ? "ground" : m[2] } } : { lie: { rel: "on", of: "ground" } };
}
const LEVEL: [RegExp, number][] = [[/roof|over (?:the )?head|drown|chimney|submerg/, 3], [/window|chest|neck|waist|shoulder|deep(?! enough)/, 2], [/knee|thigh|hip/, 1], [/ankle|puddle|shallow/, 0.5]];
export const levelOf = (what: World, how: string | undefined): number | undefined => (what === "flood" ? LEVEL.find(([r]) => r.test(how ?? ""))?.[1] ?? 1 : undefined);
const GIVES = new Set(["take", "catch", "lift", "reach"]), KEEPS = new Set(["hold", "carry", "play", "read", "eat", "drink", "write", "call", "work", "cook", "dribble", "lift", "other", "wave", "point", "cut", "wipe", "wash", "stir", "draw", "paint", "sew", "mix", "dig", "open", "press", "tap", "touch", "break", "build", "fix"]);

const BANK = /\b(?:bank|shore|side|beach|ghat)$/;
/** a following that is no chase */
const CALMLY = /\b(?:behind|quiet\w*|slow\w*|walk\w*|along|calm\w*)\b/;
const WATER = /\b(?:water|river|lake|pond|sea|ocean|pool|canal|stream)\b/, CLIMBED = /\b(?:ladder|tree|palm|banyan|rope|wall|stairs?|staircase|steps)\b/;
/** Some goings say by themselves how they end, and a writer leaves it out: who comes is there, who leaves is not, who crawls or swims is seen crawling or swimming, till they do something on their feet. */
function endOf(d: Deed, was: Is, has: readonly string[]): Is | undefined {
  const w = (l: readonly (string | undefined)[], r: RegExp) => l.find((x) => x && r.test(x.replace(/-/g, " ")));
  switch (d.do) {
    case "come": return was.pose === "gone" ? { pose: "stand" } : undefined;
    case "leave": return { pose: "gone" };
    case "crawl": return was.pose === "crawl" ? undefined : { pose: "crawl" };
    case "swim": { const of = w([d.to, ...has], WATER); return was.pose === "swim" ? undefined : of ? { pose: "swim", rel: "in", of } : undefined; }
    case "climb": { const of = w([d.to], CLIMBED) ?? (d.to ? undefined : w(has, CLIMBED) ?? /* (up something they went: a ladder stands there) */ (was.pose === "climb" ? undefined : "ladder")); return of && was.of !== of ? (/stair|steps|wall/.test(of) ? { pose: "stand", rel: "on", of } : { pose: "climb", rel: "on", of }) : undefined; }
    case "go": case "run": case "follow": return /^(?:crawl|swim|climb|lie|kneel)$/.test(was.pose) ? { pose: "stand" } : undefined;
  }
  return undefined;
}
/** Who opens the story by doing something where they are is there when it opens: an arrival nobody spoke of, made only because the record forgot them, would show an empty place at the very word. */
const opened = (rec: Rec): Rec => {
  const b = rec.beats[0], [c, d] = b?.deeds ?? []; if (!c?.made || c.do !== "come" || !d || d.who !== c.who || !d.end || !/^(?:sit|lie|kneel|stand|look|search|call|shout|laugh|cry|sleep|read|write|eat|drink|work|cook|hide|play|other)$/.test(d.do) || d.end.pose === "gone") return rec;
  return { ...rec, start: { ...rec.start, [d.who]: d.end }, beats: [{ ...b, deeds: b.deeds.slice(1) }, ...rec.beats.slice(1)] };
};
const AFLOAT_OR_ALOFT = /\b(?:boat|canoe|dinghy|raft|ship|ferry|launch|rocket|plane|helicopter|balloon|horse|cart|wagon|train|tram|metro)\b/, ABOVE = /(?:^|-)(?:tree|palm|branch|shelf|shelves|roof|balcony|nest|cupboard|table)$/;
/**
 * What a sentence leaves out because everybody knows it: a motorbike that speeds along has somebody on it, and what falls was up
 * somewhere before it fell. Both go into the record itself, so that casting, stage and check know the same.
 */
export function known(rec: Rec): Rec {
  /* (a model that names every weather and disaster there is has copied the list, not read the story) */ const flat = rec.beats.some((b) => (b.world?.length ?? 0) > 5) ? { ...rec, beats: rec.beats.map((b) => ((b.world?.length ?? 0) > 5 ? { ...b, world: undefined } : b)) } : rec; rec = flat;
  const cast = new Set(rec.cast.map((c) => c.id)), aboard = (id: string) => [...Object.values(rec.start), ...rec.beats.flatMap((b) => b.deeds.flatMap((d) => [d.end, ...Object.values(d.then ?? {})]))].some((v) => typeof v === "object" && v?.of === id && /^(?:on|in)$/.test(v.rel ?? "")), seen = new Set<string>(); let out = rec;
  // (a deed that is a way of resting ends in it, on what it is done to: "sleeps on a bench", "crows sit on a wire")
  { const rests = (d: Deed): Is | undefined => { const e = d.end; if (!e || !/^(?:lie|sit)$/.test(d.do) || !/^(?:lie|sit)$/.test(e.pose) || /\b(?:up|awake|wakes?)\b/.test(d.how ?? "")) return undefined; const on = !e.of && d.to && !cast.has(d.to) && !GROUND.test(d.to) ? { rel: "on" as const, of: d.to } : {}; return e.pose === d.do && !on.of ? undefined : { ...e, pose: d.do as Is["pose"], ...on }; };
    for (const [n, b] of out.beats.entries()) for (const d of b.deeds) { const is = rests(d); if (!is) continue; const s0 = out.start[d.who], opens = !n && b.deeds.find((q) => q.who === d.who) === d && s0?.pose === is.pose && !s0.of; out = { ...out, start: opens ? { ...out.start, [d.who]: is } : out.start, beats: out.beats.map((q) => ({ ...q, deeds: q.deeds.map((x) => (x === d ? { ...x, end: is } : x)) })) }; } }
  // (who swings on a rope hangs on it)
  for (const b of out.beats) for (const d of b.deeds) if (cast.has(d.who) && d.end && !(d.end.pose === "hang" && d.end.rel === "on") && /\bsw[iu]ng/.test(`${d.how ?? ""} ${d.word ?? ""}`) && !/\b(?:arm|leg|bat|axe|hammer|bag|sword)/.test(d.how ?? "")) { const rope = [d.to, d.with].find((x) => /(?:^|-)(?:rope|vine)$/.test(x ?? "")); if (rope) out = { ...out, beats: out.beats.map((q) => ({ ...q, deeds: q.deeds.map((x) => (x.who === d.who && x.word === d.word && x.do === d.do ? { ...x, end: { pose: "hang" as const, rel: "on" as const, of: rope } } : x)) })) }; }
  // (who hangs on it in their very first deed hung there before it, and a bird that is sent to a roof or a bough sits down on it)
  for (const c of rec.cast) { const mine = out.beats.flatMap((q) => q.deeds.filter((x) => x.who === c.id)), last = mine.at(-1), first = mine[0]; if (first?.end?.pose === "hang" && out.start[c.id]?.pose === "gone") out = { ...out, start: { ...out.start, [c.id]: first.end } };
    if (last?.to && last.end?.pose === "fly" && ANIMAL.test(c.id.replace(/-/g, " ")) && /(?:^|-)(?:roof|branch|bough|wire|ledge|sill|fence|chimney|pole)$/.test(last.to)) { const is: Is = { pose: "sit", rel: "on", of: last.to }; out = { ...out, beats: out.beats.map((q) => ({ ...q, deeds: q.deeds.map((x) => (x === last ? { ...x, end: is } : x)) })) }; } }
  // (who falls into deep water is in it, and who sinks is under it: nobody lies or stands on the sea)
  for (const [n, b] of out.beats.entries()) { const p = rec.places.find((q) => q.id === b.place); if (!p || p.in) continue; const open = /\b(?:sea|ocean|river|lake|pond)\b/.test(p.what); for (const d of b.deeds) { if (!cast.has(d.who) || !d.end) continue; const sinks = SINKING.test(`${d.word}`) || /\bs[iau]nk/.test(d.how ?? ""), falls = (/^(?:fall|slip|jump)$/.test(d.do) || /* (lets go of the rope over the water) */ d.do === "drop" && /(?:^|-)(?:rope|vine)$/.test(d.with ?? "")) && !!d.to && WATERY.test(d.to), was = d.end; if (!(sinks && open) && !falls || /^(?:swim|float)$/.test(was.pose) || was.pose === "gone" && (d.do !== "jump" || !b.deeds.includes(d) || n < out.beats.length - 1)) continue; const is: Is = { pose: "swim", ...(sinks ? { rel: "under" as const, of: p.has.find((h) => WATERY.test(h)) ?? (d.to && WATERY.test(d.to) ? d.to : p.id) } : {}) }; out = { ...out, beats: out.beats.map((q, k) => (k !== n ? q : { ...q, deeds: q.deeds.map((x) => (x.who === d.who && x.do === d.do && x.word === d.word ? { ...x, end: is } : x)) })) }; } }
  // (who peeks over a wall has it before them)
  const over = (d: Deed) => d.do !== "jump" && d.do !== "climb" && !!d.to && isLowWall(d.to) && /\b(?:peek|peep|peer|look|lean|gaz|star)\w*\b.*\bover\b/.test(d.how ?? "") && d.end?.pose === "stand" && /^(?:at|beside|undefined)$/.test(`${d.end.rel}`);
  for (const b of rec.beats) for (const d of b.deeds) if (over(d)) { const is: Is = { pose: "stand", rel: "behind", of: d.to! }, s0 = out.start[d.who], first = rec.beats.flatMap((q) => q.deeds).find((q) => q.who === d.who) === d; out = { ...out, start: first && s0?.pose === "stand" ? { ...out.start, [d.who]: is } : out.start, beats: out.beats.map((q) => ({ ...q, deeds: q.deeds.map((x) => (x === d ? { ...x, end: is, ...(x.then?.[d.who] ? { then: { ...x.then, [d.who]: is } } : {}) } : x)) })) }; }
  // (who only swims in this story is in the water from the first moment)
  for (const c of rec.cast) { const mine = rec.beats.flatMap((q) => q.deeds.filter((x) => x.who === c.id)), s0 = out.start[c.id]; if (mine.length === 1 && mine[0].do === "swim" && s0?.pose === "stand" && !s0.of && mine[0].end?.pose === "swim") out = { ...out, start: { ...out.start, [c.id]: mine[0].end } }; }
  for (const b of rec.beats) for (const d of b.deeds) {
    const id = d.who, w = id.replace(/-/g, " "); if (cast.has(id) || seen.has(id)) continue; seen.add(id);
    if (/^(?:go|run|ride|drive|come|leave|turn|follow)$/.test(d.do) && VEHICLE.test(w) && !AFLOAT_OR_ALOFT.test(w) && !ANIMAL.test(w) && !aboard(id)) {
      const who = `${id}-driver`, ride = { pose: "ride" as const, rel: "on" as const, of: id }, at = b.place;
      out = { ...out, cast: [...out.cast, { id: who, what: `who drives the ${w}` }], start: { ...Object.fromEntries(Object.entries(out.start).filter(([k]) => k !== id)), [who]: /* (what drives up in a later place is not there from the first picture) */ at === rec.beats[0]?.place ? ride : { pose: "gone" as const } }, places: out.places.map((p) => (p.id === at && !p.has.includes(id) ? { ...p, has: [...p.has, id] } : p)), beats: out.beats.map((q) => ({ ...q, deeds: q.deeds.map((x) => (x.who !== id ? x : { ...x, who, do: /^(?:go|run|ride|drive|come|turn|follow)$/.test(x.do) ? ("ride" as const) : x.do, with: id, ...(x.to && !cast.has(x.to) ? { to: undefined } : {}), end: x.do === "leave" ? { pose: "gone" as const } : ride })) })) };
    } else if (d.do === "fall" && id in out.things && (!d.to || GROUND.test(d.to) || d.to === b.place) && /^(?:in place$|(?:lying )?(?:on|in) (?:the )?(?:ground|floor|grass|road|street|yard|garden|field|water|[\w-]+-surface)\b)/.test(out.things[id])) {
      const up = rec.places.find((p) => p.id === b.place)?.has.find((h) => h !== id && ABOVE.test(h)); if (up) out = { ...out, things: { ...out.things, [id]: `on ${up}` } };
    }
  }
  // (an animal has its harness on, not in its mouth)
  const gear = new Set(rec.beats.flatMap((b) => b.deeds.filter((d) => d.do === "pull" && d.with && d.to && ANIMAL.test(d.who.replace(/-/g, " "))).map((d) => d.with!)));
  if (gear.size) out = { ...out, things: Object.fromEntries(Object.entries(out.things).filter(([k]) => !gear.has(k))), beats: out.beats.map((b) => ({ ...b, deeds: b.deeds.map((d) => (d.with && gear.has(d.with) ? { ...d, with: undefined } : d)) })) };
  // (the fire under a rocket is what lifts it, nothing blows up)
  if (rec.beats.some((b) => b.world?.some((w) => w.what === "burst"))) out = { ...out, beats: out.beats.map((b) => (b.deeds.some((d) => /rocket|space-?ship/.test(d.who) && (/^(?:go|fly|leave|run)$/.test(d.do) || UPWARD.test(`${d.word} ${d.how ?? ""}`))) ? { ...b, world: b.world?.filter((w) => w.what !== "burst") } : b)) };
  return settled(asTold(out)); // (the state before a first deed, where the record leaves it empty)
}
/** the word a deed is done at: "she gave a scarf, and he gave a ring" has two of them, one for each */
const wordOf = (l: readonly Deed[], d: Deed, text: string): number => { const i = wordAt(text, d.word), all = wordsOf(text), same = (k: number) => all[k].toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "") === all[i].toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ""), at = i < 0 ? [] : all.map((_, k) => k).filter(same); if (at.length < 2 || d.made) return i; const mine = l.filter((q) => !q.made && q.word === d.word), who = [...new Set(mine.map((q) => q.who))]; if (who.length === at.length) return at[who.indexOf(d.who)]; return i; };
/** "it ate my homework, then my lunch": one word for two deeds of the same one, and the second is done when its own thing is named */
const nextOf = (l: readonly Deed[], d: Deed, text: string, i: number): number => { const first = l.find((q) => !q.made && q.who === d.who && q.word === d.word && q.do === d.do && q.with !== d.with); if (d.made || !d.with || !first || l.indexOf(first) > l.indexOf(d)) return i; const k = wordsOf(text).findIndex((w, n) => n > i && saysThing(w, d.with!)); return k > 0 ? k : i; };
export function play(rec0: Rec): Told {
  /* (told by a blueprint: it is played already, and nothing is guessed) */ if (rec0.told) return rec0.told;
  const rec = opened(rec0);
  const cast = new Set(rec.cast.map((c) => c.id)), last: Mark = { s: rec.sentences.length, k: 1 }, isThing = (x: string | undefined): x is string => !!x && !cast.has(x) && x in rec.things;
  /** everything the record has a name for */ const names = [...new Set([...rec.places.flatMap((p) => p.has), ...Object.keys(rec.things)])];
  const is: Told["is"] = {}, holds: Told["holds"] = [], lies: Told["lies"] = {}, feel: Told["feel"] = {}, world: Told["world"] = [], time: Told["time"] = [], deeds: Told["deeds"] = [], see: Must[] = [];
  const open = <T>(l: Span<T>[], a: Mark, v: T) => { const e = l[l.length - 1]; if (e) { if (JSON.stringify(e.v) === JSON.stringify(v)) return; if (!before(e.a, a)) { e.v = v; const p = l[l.length - 2]; if (p && JSON.stringify(p.v) === JSON.stringify(v)) { l.pop(); p.b = last; } return; } e.b = a; } l.push({ a, b: last, v }); };
  const state = (w: string) => is[w][is[w].length - 1].v, put = (w: string, a: Mark, i: Is, place: string) => open(is[w], a, { ...settle(cast, i), place });
  // things
  const heldNow = new Map<string, Span<Hold>>();
  const drop = (thing: string, a: Mark) => { const h = heldNow.get(thing); if (h) { if (before(h.a, a)) h.b = a; else holds.splice(holds.indexOf(h), 1); heldNow.delete(thing); } const l = lies[thing]?.[lies[thing].length - 1]; if (l && !before(l.b, last)) { if (before(l.a, a)) l.b = a; else { lies[thing].pop(); /* (nobody downstream meets a thing with no place in its list) */ if (!lies[thing].length) delete lies[thing]; } } };
  const hold = (thing: string, who: string, at: HoldAt, a: Mark) => { if (/^(?:river-?|pond-?|sea-?)?water$/.test(thing) || partOf(thing, rec)) return; /* (water runs through the fingers: it is held in a cup) */ const h = heldNow.get(thing); if (h?.v.who === who && h.v.at === at) return; drop(thing, a); const s = { a, b: last, v: { thing, who, at } }; holds.push(s); heldNow.set(thing, s); };
  const lie = (thing: string, rel: Rel, of0: string, a: Mark) => { const of = /-(?:floor|ground|pavement|grass)$/.test(of0) ? "ground" : of0, now = heldNow.has(thing) ? undefined : lies[thing]?.at(-1); if (now && !before(now.b, last) && now.v.of === of && now.v.rel === rel) return; /* (it lies there already) */ drop(thing, a); (lies[thing] ??= []).push({ a, b: last, v: { rel, of } }); };
  const zero: Mark = { s: 1, k: 0 }, firstPlace = rec.beats[0]?.place ?? rec.places[0].id;
  for (const [id, s] of Object.entries(rec.things)) { if (cast.has(id) || id.endsWith("-stream") || /* (made, baked or spilt later on: it is not there yet) */ s === "gone" && rec.beats.some((b) => b.deeds.some((d) => (d.then?.[id] ?? "gone") !== "gone")) || /* (lost, and nobody has it again) */ s === "gone" && !rec.beats.some((b) => b.deeds.some((d) => !d.made && [d.who, d.with, d.to].includes(id)))) continue; const q = spotOf(s, cast, names.filter((n) => n !== id)); if (q.hold) hold(id, q.hold.who, q.hold.at, zero); else if (q.lie) lie(id, q.lie.rel, q.lie.of, zero); }
  const runs: { place: string; from: number; to: number }[] = []; for (const b of rec.beats) { const r = runs[runs.length - 1]; if (r?.place === b.place) r.to = b.s; else runs.push({ place: b.place, from: b.s, to: b.s }); }
  /** who has just gone to this very place, or is spoken to there, is there */
  const comes = (w: string, i: number, place: string, r: (typeof runs)[number]) => state(w).pose !== "gone" && (rec.beats[i - 1]?.deeds.filter((d) => d.who === w && !d.made).pop()?.to === place || rec.beats.some((q) => q.s >= r.from && q.s <= r.to && q.deeds.some((d) => d.to === w && !d.made && d.who !== w && /^(?:say|shout|give|hug|touch|other|scold|laugh|look|show)$/.test(d.do) && !/\b(?:phones?|calls|thinks?|remembers?|misses|dreams?|writes?|waits? for|looks? for)\b/.test(d.how ?? ""))));
  const inRun = (w: string, r: (typeof runs)[number]) => rec.beats.filter((b) => b.s >= r.from && b.s <= r.to).flatMap((b) => b.deeds.filter((d) => d.who === w || d.then && w in d.then).map((d) => ({ s: b.s, d })))[0], talks = (w: string, r: (typeof runs)[number]) => rec.sentences.some((s) => s.says === w && s.n >= r.from && s.n <= r.to);
  for (const c of rec.cast) { const s1 = rec.start[c.id] ?? { pose: "gone" as const }, s0 = /* (who sits on those shoulders in a moment sits there already) */ s1.pose === "stand" && s1.rel === "on" && s1.of && cast.has(s1.of) && rec.beats[0]?.deeds.some((d) => d.who === c.id && d.end?.of === s1.of && d.end?.pose === "sit") ? { ...s1, pose: "sit" as const } : s1, r = runs[0], here = !r || !!inRun(c.id, r) || talks(c.id, r) || s0.pose !== "gone" && /* (first met in a later place: landed.ts) */ !rec.beats.some((b) => b.deeds.some((d) => d.who === c.id && d.made && d.word === "")); is[c.id] = [{ a: zero, b: last, v: { ...(here ? settle(cast, s0) : { pose: "gone" as const }), place: firstPlace } }]; }
  let hour = "";
  rec.beats.forEach((b, i) => {
    const s = rec.sentences[b.s - 1], n = Math.max(1, wordsOf(s.text).length), at0: Mark = { s: b.s, k: 0 }, place = rec.places.find((p) => p.id === b.place), t = b.time ?? (i === 0 || rec.beats[i - 1].place !== b.place ? place?.time : undefined); if (t && t !== hour) { hour = t; open(time, at0, t); }
    if (i > 0 && rec.beats[i - 1].place !== b.place) {
      // a new place holds those who do or say something there; the others stay where they were
      const r = runs.find((x) => x.from === b.s)!;
      for (const w of cast) { const f = inRun(w, r)?.d, was = state(w); if (was.place === b.place && was.pose !== "gone" /* they never left: as they were */ || !f && !talks(w, r) && !comes(w, i, b.place, r)) continue; const pose = was.pose; /* (whoever is in somebody's arms is still there in the next place) */ if (was.of && cast.has(was.of) && /^(?:on|in)$/.test(`${was.rel}`) && /^(?:lie|ride)$/.test(pose) && f?.who === w && f.do !== "come" && (inRun(was.of, r) || comes(was.of, i, b.place, r))) { put(w, at0, { pose, rel: was.rel, of: was.of }, b.place); continue; } /* (what they ride goes along to the new place, and they with it) */ const rides = !!was.of && VEHICLE.test(was.of.replace(/-/g, " ")) && /^(?:in|on)$/.test(`${was.rel}`) && /^(?:sit|stand|ride)$/.test(pose) && /* (who comes on foot, or is said to stand elsewhere, has got off) */ !(f && f.who === w && (f.do === "come" || f.end && f.end.of !== was.of && f.end.pose !== "sit" && f.end.pose !== "ride")) && rec.beats.some((q) => q.s >= r.from && q.s <= r.to && q.deeds.some((d) => d.who === was.of || d.who === w && d.end?.of === was.of)); if (rides) { put(w, at0, { pose, rel: was.rel, of: was.of }, b.place); continue; } put(w, at0, f?.do === "come" || pose === "gone" && f?.do !== "ride" && f && /^(?:go|run|follow)$/.test(f.do) ? { pose: "gone" } : f?.made && f.end && /^(?:sit|ride)$/.test(f.end.pose) && f.who === w ? f.end : f?.who === w && f.end && f.end.pose !== "gone" && /^(?:sit|lie|stand|laugh|cry|call|shout|look|search|play|read|write|eat|drink|work|cook)$/.test(f.do) ? f.end : { pose: "stand" }, b.place); }
    }
    /* (the smoke of last night is gone in the morning, unless it is told again) */ if (i > 0 && nextDay(s.text)) for (const x of world) if (/^(?:smoke|fire|burst|quake)$/.test(x.v.what) && !before(x.b, last)) x.b = at0;
    for (const w of b.world ?? []) { /* (water that was spilt lies on the floor; washing floods no yard) */ const spilt = w.what === "flood" && !world.some((x) => x.v.what === "flood" && x.v.place === b.place && (x.v.level ?? 1) > 0.2) && !floodsIn(`${rec.sentences.filter((q) => Math.abs(q.n - b.s) < 2).map((q) => `${q.text} ${q.seen ?? ""}`).join(" ")} ${w.how ?? ""}`); if (spilt && !rec.places.find((p) => p.id === b.place)?.in) continue; const k = Math.max(0, w.word ? wordAt(s.text, w.word) : worldAt(s.text, w.what)) / n, a: Mark = { s: b.s, k }; const ends = w.what === "calm" ? () => true : w.what === "light" ? (x: World) => x === "dark" : (x: World) => x === w.what; for (const x of world) if (!before(x.b, last) && x.v.place === b.place && ends(x.v.what)) x.b = a; if (w.what !== "calm" && w.what !== "light") { const level = spilt ? 0.1 : levelOf(w.what, w.how), was = world.filter((x) => x.v.what === w.what && x.v.place === b.place).pop()?.v.level ?? 0; world.push({ a, b: last, v: { what: w.what, ...(w.how ? { how: w.how } : {}), ...(level !== undefined ? { level: Math.max(level, was) } : {}), place: b.place } }); } }
    let k0 = -1;
    // a jump is over with its sentence: nobody stays up in the air through the next line
    for (const w of cast) if (state(w).pose === "fly" && /* (what has wings stays up) */ !fliesByName({ id: w }) && deeds.filter((d) => d.who === w).pop()?.do === "jump" && deeds.filter((d) => d.who === w).pop()!.at.s < b.s) put(w, at0, { pose: "stand" }, state(w).place);
    // (who runs after somebody has left the stairs they sat on, the tree they hid behind)
    const off = (d: Deed): Is | undefined => { const v = state(d.who); return (/^(?:follow|run)$/.test(d.do) && d.to && d.to !== d.who && cast.has(d.to) || /^(?:run|go)$/.test(d.do) && !d.to && v.rel === "behind") && v.of && !cast.has(v.of) && /^(?:sit|stand|lie|kneel|crouch)$/.test(v.pose) && /^(?:on|behind|under|in)$/.test(`${v.rel}`) && !VEHICLE.test(v.of) && !/roof|deck/.test(v.of) ? { pose: "stand" } : undefined; };
    // whoever is followed goes on ahead, also when nothing more is said of them: nobody follows somebody who stands there
    const ahead = (d: Deed): Deed[] => ((d.do === "follow" || d.do === "run" && CHASED.test(d.word ?? "")) && d.to && d.to !== d.who && cast.has(d.to) && cast.has(d.who) && (state(d.to).pose === "stand" && !state(d.to).of || d.do === "run" && state(d.to).pose === "gone") && /* (to end beside them is to go up to them) */ d.end?.of !== d.to && !b.deeds.some((q) => q.who === d.to) && !deeds.some((q) => q.who === d.to) ? [{ who: d.to, do: CALMLY.test(d.how ?? "") ? "go" : "run", ...(d.word ? { word: d.word } : {}), made: true } as Deed] : []);
    for (const d0 of b.deeds.flatMap((d) => [...ahead(d), d])) {
      const end0 = /* (up something they went: up that) */ d0.end?.pose === "climb" && !d0.end.of && d0.to && !cast.has(d0.to) ? { ...d0.end, rel: "on" as const, of: d0.to } : d0.end ?? (cast.has(d0.who) ? endOf(d0, state(d0.who), place?.has ?? []) ?? off(d0) : undefined), d = end0 ? { ...d0, end: end0 } : d0;
      // R14: two deeds at one word come one after the other
      const w = Math.max(0, nextOf(b.deeds, d0, s.text, wordOf(b.deeds, d0, s.text))) / n, together = deeds.length && deeds[deeds.length - 1].at.s === b.s && deeds[deeds.length - 1].who !== d.who && deeds[deeds.length - 1].do === d.do && Math.abs(deeds[deeds.length - 1].at.k - w) < 1e-6, k = together ? w : Math.min(0.97, Math.max(w, k0 + (d.made ? 0.02 : 0.07))), at: Mark = { s: b.s, k }; k0 = Math.max(k0, k); deeds.push({ ...d, ...(d.to && settle(cast, { pose: "stand", of: d.to }).of !== d.to ? { to: settle(cast, { pose: "stand", of: d.to }).of } : {}), n: deeds.length, at });
      const me = cast.has(d.who), was = me ? state(d.who) : undefined, changes = !!d.end && !!was && `${was.pose}|${was.rel}|${was.of}` !== `${d.end.pose}|${d.end.rel}|${d.end.of}`;
      // whoever goes is gone when they are out of the picture, not when they set off
      // (and who is simply not there any more, without a word about their going, is gone from its first word)
      // (who swims or crawls somewhere and stands up there is seen swimming first)
      const way = me && was && d.end && /^(?:swim|crawl)$/.test(d.do) && !/^(?:swim|crawl|float)$/.test(d.end.pose) ? endOf(d, was, place?.has ?? []) ?? (was.pose === d.do ? undefined : { pose: d.do as Is["pose"] }) : undefined; if (way) {
        // (nothing before it, nothing after it: the whole picture is the swim, they are in the water from the first moment to the last)
        const all = d.do === "swim" && !!way.of, own = rec.beats.flatMap((q) => q.deeds.filter((x) => x.who === d.who && !x.made)), dry = (i: Is) => i.pose === "stand" && (!i.of || BANK.test(i.of) || i.of === way.of); if (all && is[d.who].length === 1 && dry(state(d.who)) && !deeds.some((q) => q.who === d.who && q.n < deeds.length - 1)) is[d.who][0].v = { ...way, place: b.place };
        else put(d.who, at, way, b.place); if (d.end!.pose !== "gone" && !(all && own.at(-1) === d0 && dry(d.end!))) put(d.who, { s: b.s, k: 0.98 }, d.end!, b.place); }
      if (me && d.end && !(way && d.end.pose !== "gone")) put(d.who, d.end.pose !== "gone" ? at : d.made && d.do === "leave" ? at0 : { s: b.s, k: 0.98 }, d.end, b.place);
      const thing = isThing(d.with) ? d.with : isThing(d.to) ? d.to : undefined, hand: HoldAt = d.part === "head" && d.with ? "head" : d.part === "hands" ? "hands" : "hand";
      for (const [x, v] of Object.entries(d.then ?? {})) if (cast.has(x)) { if (typeof v !== "string") put(x, v.pose === "gone" ? { s: b.s, k: 1 } : at, v, b.place); }
      if (me && thing) {
        const own = heldNow.get(thing)?.v, worn = own && own.who === d.who && /^(?:head|eyes|neck|back|pocket|foot|wrist)$/.test(own.at) && (!d.with || /* (carried where it is: on the head, on the shoulder) */ /^(?:carry|hold)$/.test(d.do) && !d.then?.[thing]);
        if (d.do === "give" && d.to && cast.has(d.to)) hold(thing, d.to, "hand", at);
        else if (d.do === "put" && !d.with && d.to && /^(?:foot|feet|head|mouth|hands?)$/.test(d.part ?? "") && /\b(?:into|in|onto|on|to|under)\b/.test(d.how ?? "")) { /* (a foot dipped into the bucket: the bucket stays) */ } else if (d.do === "put") { const q = d.to ? (cast.has(d.to) ? { hold: { who: d.to, at: hand } } : /jacket|pocket|coat|bag|shirt/.test(d.to) ? { hold: { who: d.who, at: "pocket" as const } } : { lie: { rel: "on" as const, of: GROUND.test(d.to) ? "ground" : d.to } }) : { lie: { rel: "on" as const, of: "ground" } }; if (q.hold) hold(thing, q.hold.who, q.hold.at, at); else lie(thing, q.lie!.rel, q.lie!.of, at); }
        else if (/^(?:drop|throw|kick|hit|shoot)$/.test(d.do) && !(/* (a stick that hits stays in the hand, a ball does not) */ d.do === "hit" && own?.who === d.who && d.to && (cast.has(d.to) || !/ball|puck|shuttle/.test(thing)))) lie(thing, d.do === "shoot" || d.to && !cast.has(d.to) && d.to !== thing ? "in" : "on", d.to && !cast.has(d.to) && d.to !== thing ? d.to : "ground", at);
        else if (d.do === "wear") hold(thing, d.who, d.part === "back" ? "back" : /glass|specs|goggle|mask/.test(thing) ? "eyes" : /^(?:scarf|necklace|tie|medal)$/.test(wornKindOf(thing.replace(/-/g, " ")) ?? "") && !/\bhead\b/.test(`${d.part} ${d.how ?? ""}`) ? "neck" : /* (hay, a blanket, a sheet over somebody is on them, and nothing for the head or the hand) */ wornKindOf(thing.replace(/-/g, " ")) || /hat|cap|crown|turban|helmet|wreath|veil|hood|wig/.test(thing) ? "head" : "back", at);
        else if (d.do === "takeoff") hold(thing, d.who, "hand", at);
        else if (!/ride|row|drive/.test(d.do) && (d.with ? KEEPS.has(d.do) || GIVES.has(d.do) : GIVES.has(d.do) && d.do !== "reach") && !worn) hold(thing, d.who, /* (a pot is lifted onto the head only when that is said) */ d.do === "lift" && d.with && /\bhead\b/.test(d.how ?? "") && !d.then?.[thing] ? "head" : hand, at);
      }
      // both hands are needed for somebody: what was in them is laid down beside them until it is wanted again
      if (me && /^(?:pull|lift|carry|catch|hug)$/.test(d.do) && d.to && cast.has(d.to)) for (const [id, h] of [...heldNow]) if (h.v.who === d.who && /^hands?$/.test(h.v.at) && id !== d.with) lie(id, "beside", d.who, at);
      // (what is made out of something is in the hands instead of it)
      const made = me && !!d.to && !!d.with && d.to !== d.with && rec.things[d.to] === "gone" && !heldNow.has(d.to) && !lies[d.to]?.length && !(d.then && d.to in d.then); if (made) { drop(d.with!, at); hold(d.to!, d.who, "hands", at); }
      for (const [x, v] of Object.entries(d.then ?? {})) if (!cast.has(x) && typeof v === "string" && !(made && x === d.with)) { const q = spotOf(v, cast, names.filter((n) => n !== x)); if (v === "gone" && d.do === "eat" && me && (d.with === x || d.to === x)) { /* (seen in the hand while it is eaten, and then it is gone) */ hold(x, d.who, heldNow.get(x)?.v.who === d.who ? heldNow.get(x)!.v.at : "hand", at); const next = b.deeds.slice(b.deeds.indexOf(d0) + 1).find((y) => y.who === d.who && !y.made); drop(x, { s: b.s, k: next ? Math.max(k + 0.07, Math.min(0.97, wordOf(b.deeds, next, s.text) / n)) : Math.min(0.99, k + 0.45) }); } else if (v === "gone") drop(x, at); else if (q.hold) hold(x, q.hold.who, q.hold.at, at); else if (q.lie) lie(x, q.lie.rel, q.lie.of, at); }
      if (!me && d.end?.of && isThing(d.who)) lie(d.who, d.end.rel ?? "on", d.end.of, at); else if (!me && d.end?.pose === "gone") drop(d.who, at); else if (!me && isThing(d.who) && /^(?:fall|drop|slip)$/.test(d.do)) lie(d.who, "on", "ground", at);
      const others = [d.to, ...Object.keys(d.then ?? {})].filter((x): x is string => !!x && cast.has(x) && x !== d.who), things = [thing, ...(me ? [] : [d.who])].filter((x): x is string => !!x);
      if (d.key || changes || !d.made) see.push({ s: b.s, deed: deeds.length - 1, who: [...new Set([...(me ? [d.who] : []), ...others])], ...(things.length ? { things: [...new Set(things)] } : {}), what: [d.who, d.do === "other" ? d.how ?? d.do : d.do, d.to, d.with ? `with ${d.with}` : ""].filter(Boolean).join(" "), a: at, b: { s: b.s, k: Math.min(1, k + 0.45) }, strict: !!d.key });
    }
    for (const [w, f] of Object.entries(b.feel ?? {})) if (cast.has(w)) open((feel[w] ??= []), { s: b.s, k: b.deeds.find((d) => d.who === w && (d.do === "laugh" || d.do === "cry")) ? deeds.find((d) => d.at.s === b.s && d.who === w)?.at.k ?? 0 : 0 }, f as Feel);
    // (a feeling that turns within the sentence: from its word on)
    for (const t of (b.turns ?? []).map((t) => ({ ...t, k: Math.max(0, wordAt(rec.sentences[b.s - 1]?.text ?? "", t.word)) / Math.max(1, wordsOf(rec.sentences[b.s - 1]?.text ?? "").length) })).sort((x, y) => x.k - y.k)) if (cast.has(t.who)) open((feel[t.who] ??= []), { s: b.s, k: t.k }, t.v);
    if (s.says) see.push({ s: b.s, who: [s.says], what: `${s.says} says it`, a: at0, b: { s: b.s, k: 1 }, strict: true, says: true });
  });
  // what lies there is seen when its sentence is told: where its own word stands, else (nobody ever touches it) as the reel begins
  for (const [id, l] of Object.entries(lies)) { if (!l.length || rec.things[id] === undefined || rec.things[id] === "in place" || l[0].a.s !== 1 || l[0].a.k) continue; const w = id.split("-").pop()!, s = rec.sentences.find((q) => !q.says && wordAt(q.text, w) >= 0 && !before(l[0].b, { s: q.n, k: 0 })) ?? (deeds.some((d) => d.with === id || d.to === id || d.who === id) ? undefined : /* (its word is not found, a story in Bangla: the sentence in which nobody does anything tells what is there) */ rec.sentences.find((q) => !q.says && !deeds.some((d) => d.at.s === q.n) && !before(l[0].b, { s: q.n, k: 0 })) ?? rec.sentences[0]); if (!s || deeds.some((d) => d.at.s === s.n && (d.with === id || d.to === id && !/^(?:look|point|go|come|stand|other)$/.test(d.do)))) continue; const k = Math.max(0, wordAt(s.text, w)) / Math.max(1, wordsOf(s.text).length); see.push({ s: s.n, who: [], things: [id, ...(l[0].v.of && !rec.cast.some((c) => c.id === l[0].v.of) && !/floor|ground|wall/.test(l[0].v.of) ? [l[0].v.of] : [])], what: `${id} lies`, a: { s: s.n, k }, b: l[0].b, strict: false }); }
  // (an animal that is somewhere from the start is seen there when its own sentence is told)
  const beastAt = (id: string, a: Mark): Mark => { if (a.s !== 1 || a.k || !rec.cast.some((c) => c.id === id && (c.living || ANIMAL.test(id.replace(/-/g, " "))))) return a; const w = id.split("-").pop()!, s = rec.sentences.find((q) => !q.says && wordAt(q.text, w) >= 0) ?? rec.sentences.find((q) => deeds.some((d) => d.at.s === q.n && d.who === id)) ?? rec.sentences.find((q) => !q.says && !deeds.some((d) => d.at.s === q.n)); return s ? { s: s.n, k: Math.max(0, wordAt(s.text, w)) / Math.max(1, wordsOf(s.text).length) } : a; };
  // (and where somebody is at a piece of the place, a wide picture has that piece in it)
  for (const [id, l] of Object.entries(is)) for (const q of l) if (q.v.of && q.v.rel && q.v.pose !== "gone" && !rec.cast.some((c) => c.id === q.v.of) && q.v.of !== q.v.place) { const a = beastAt(id, q.a); if (before(a, q.b)) see.push({ s: a.s, who: [id], things: [q.v.of], what: `${id} is at ${q.v.of}`, a, b: q.b, strict: false }); }
  see.sort((p, q) => (before(p.a, q.a) ? -1 : before(q.a, p.a) ? 1 : 0));
  return { is, holds, lies, feel, world, time, deeds, see };
}
export type { Deed };
