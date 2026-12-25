import { GROUND, wordAt } from "./repair";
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
const SLOT: [RegExp, HoldAt][] = [[/\bpocket|jacket|coat|shirt|bag\b/, "pocket"], [/\bback\b|shoulder/, "back"], [/\bneck\b/, "neck"], [/\beyes?\b|face|nose/, "eyes"], [/\bhead|hair\b/, "head"], [/\bmouth\b/, "mouth"], [/\b(?:hands|arms|lap)\b/, "hands"], [/\bhands?\b/, "hand"]];
/** "in lucia hand", "on table", "in place" */
export function spotOf(text: string, cast: ReadonlySet<string>): { hold?: { who: string; at: HoldAt }; lie?: { rel: Rel; of: string } } {
  const s = text.toLowerCase().replace(/'s\b/g, ""), m = /\b(on|in|under|beside|behind|above|before|at)\s+(?:the\s+)?([\w-]+)/.exec(s), words = s.split(/\s+/), who = words.find((w) => cast.has(w)) ?? [...cast].find((c) => words.some((w) => w.length > 2 && c.split("-").includes(w)));
  if (who) { const at = SLOT.find(([r]) => r.test(s))?.[1]; if (at || !m || m[1] === "in" || m[1] === "on") return { hold: { who, at: at ?? "hand" } }; return { lie: { rel: m[1] as Rel, of: who } }; }
  return m ? { lie: { rel: m[1] as Rel, of: GROUND.test(m[2]) ? "ground" : m[2] } } : { lie: { rel: "on", of: "ground" } };
}
const LEVEL: [RegExp, number][] = [[/roof|over (?:the )?head|drown|chimney|submerg/, 3], [/window|chest|neck|waist|shoulder|deep(?! enough)/, 2], [/knee|thigh|hip/, 1], [/ankle|puddle|shallow/, 0.5]];
export const levelOf = (what: World, how: string | undefined): number | undefined => (what === "flood" ? LEVEL.find(([r]) => r.test(how ?? ""))?.[1] ?? 1 : undefined);
const GIVES = new Set(["take", "catch", "lift", "reach"]), KEEPS = new Set(["hold", "carry", "play", "read", "eat", "drink", "write", "call", "work", "cook", "dribble", "lift", "other", "wave", "point"]);

export function play(rec: Rec): Told {
  const cast = new Set(rec.cast.map((c) => c.id)), last: Mark = { s: rec.sentences.length, k: 1 }, isThing = (x: string | undefined): x is string => !!x && !cast.has(x) && x in rec.things;
  const is: Told["is"] = {}, holds: Told["holds"] = [], lies: Told["lies"] = {}, feel: Told["feel"] = {}, world: Told["world"] = [], time: Told["time"] = [], deeds: Told["deeds"] = [], see: Must[] = [];
  const open = <T>(l: Span<T>[], a: Mark, v: T) => { const e = l[l.length - 1]; if (e) { if (JSON.stringify(e.v) === JSON.stringify(v)) return; if (!before(e.a, a)) { e.v = v; const p = l[l.length - 2]; if (p && JSON.stringify(p.v) === JSON.stringify(v)) { l.pop(); p.b = last; } return; } e.b = a; } l.push({ a, b: last, v }); };
  const state = (w: string) => is[w][is[w].length - 1].v, put = (w: string, a: Mark, i: Is, place: string) => open(is[w], a, { ...i, place });
  // things
  const heldNow = new Map<string, Span<Hold>>();
  const drop = (thing: string, a: Mark) => { const h = heldNow.get(thing); if (h) { if (before(h.a, a)) h.b = a; else holds.splice(holds.indexOf(h), 1); heldNow.delete(thing); } const l = lies[thing]?.[lies[thing].length - 1]; if (l && !before(l.b, last)) { if (before(l.a, a)) l.b = a; else lies[thing].pop(); } };
  const hold = (thing: string, who: string, at: HoldAt, a: Mark) => { const h = heldNow.get(thing); if (h?.v.who === who && h.v.at === at) return; drop(thing, a); const s = { a, b: last, v: { thing, who, at } }; holds.push(s); heldNow.set(thing, s); };
  const lie = (thing: string, rel: Rel, of: string, a: Mark) => { drop(thing, a); (lies[thing] ??= []).push({ a, b: last, v: { rel, of } }); };
  const zero: Mark = { s: 1, k: 0 }, firstPlace = rec.beats[0]?.place ?? rec.places[0].id;
  for (const [id, s] of Object.entries(rec.things)) { if (cast.has(id)) continue; const q = spotOf(s, cast); if (q.hold) hold(id, q.hold.who, q.hold.at, zero); else if (q.lie) lie(id, q.lie.rel, q.lie.of, zero); }
  const runs: { place: string; from: number; to: number }[] = []; for (const b of rec.beats) { const r = runs[runs.length - 1]; if (r?.place === b.place) r.to = b.s; else runs.push({ place: b.place, from: b.s, to: b.s }); }
  const inRun = (w: string, r: (typeof runs)[number]) => rec.beats.filter((b) => b.s >= r.from && b.s <= r.to).flatMap((b) => b.deeds.filter((d) => d.who === w || d.then && w in d.then).map((d) => ({ s: b.s, d })))[0], talks = (w: string, r: (typeof runs)[number]) => rec.sentences.some((s) => s.says === w && s.n >= r.from && s.n <= r.to);
  for (const c of rec.cast) { const s0 = rec.start[c.id] ?? { pose: "gone" as const }, r = runs[0], here = !r || !!inRun(c.id, r) || talks(c.id, r) || s0.pose !== "gone"; is[c.id] = [{ a: zero, b: last, v: { ...(here ? s0 : { pose: "gone" as const }), place: firstPlace } }]; }
  let hour = "";
  rec.beats.forEach((b, i) => {
    const s = rec.sentences[b.s - 1], n = Math.max(1, wordsOf(s.text).length), at0: Mark = { s: b.s, k: 0 }, place = rec.places.find((p) => p.id === b.place), t = b.time ?? (i === 0 || rec.beats[i - 1].place !== b.place ? place?.time : undefined); if (t && t !== hour) { hour = t; open(time, at0, t); }
    if (i > 0 && rec.beats[i - 1].place !== b.place) {
      // a new place holds those who do or say something there; the others stay where they were
      const r = runs.find((x) => x.from === b.s)!;
      for (const w of cast) { const f = inRun(w, r)?.d, was = state(w); if (was.place === b.place && was.pose !== "gone" /* they never left: as they were */ || !f && !talks(w, r)) continue; const pose = was.pose; put(w, at0, f?.do === "come" || pose === "gone" && f?.do !== "ride" && f && /^(?:go|run|follow)$/.test(f.do) ? { pose: "gone" } : f?.made && f.end && /^(?:sit|ride)$/.test(f.end.pose) && f.who === w ? f.end : f?.who === w && f.end && f.end.pose !== "gone" && /^(?:sit|lie|stand|laugh|cry|call|shout|look|search|play|read|write|eat|drink|work|cook)$/.test(f.do) ? f.end : { pose: "stand" }, b.place); }
    }
    for (const w of b.world ?? []) { const k = w.word ? Math.max(0, wordAt(s.text, w.word)) / n : 0, a: Mark = { s: b.s, k }; const ends = w.what === "calm" ? () => true : w.what === "light" ? (x: World) => x === "dark" : (x: World) => x === w.what; for (const x of world) if (!before(x.b, last) && x.v.place === b.place && ends(x.v.what)) x.b = a; if (w.what !== "calm" && w.what !== "light") { const level = levelOf(w.what, w.how), was = world.filter((x) => x.v.what === w.what && x.v.place === b.place).pop()?.v.level ?? 0; world.push({ a, b: last, v: { what: w.what, ...(w.how ? { how: w.how } : {}), ...(level !== undefined ? { level: Math.max(level, was) } : {}), place: b.place } }); } }
    let k0 = -1;
    // a jump is over with its sentence: nobody stays up in the air through the next line
    for (const w of cast) if (state(w).pose === "fly" && deeds.filter((d) => d.who === w).pop()?.do === "jump" && deeds.filter((d) => d.who === w).pop()!.at.s < b.s) put(w, at0, { pose: "stand" }, state(w).place);
    for (const d of b.deeds) {
      // R14: two deeds at one word come one after the other
      const w = Math.max(0, wordAt(s.text, d.word)) / n, together = deeds.length && deeds[deeds.length - 1].at.s === b.s && deeds[deeds.length - 1].who !== d.who && deeds[deeds.length - 1].do === d.do && Math.abs(deeds[deeds.length - 1].at.k - w) < 1e-6, k = together ? w : Math.min(0.97, Math.max(w, k0 + (d.made ? 0.02 : 0.07))), at: Mark = { s: b.s, k }; k0 = Math.max(k0, k); deeds.push({ ...d, n: deeds.length, at });
      const me = cast.has(d.who), was = me ? state(d.who) : undefined, changes = !!d.end && !!was && `${was.pose}|${was.rel}|${was.of}` !== `${d.end.pose}|${d.end.rel}|${d.end.of}`;
      // whoever goes is gone when they are out of the picture, not when they set off
      if (me && d.end) put(d.who, d.end.pose === "gone" ? { s: b.s, k: 1 } : at, d.end, b.place);
      const thing = isThing(d.with) ? d.with : isThing(d.to) ? d.to : undefined, hand: HoldAt = d.part === "head" && d.with ? "head" : d.part === "hands" ? "hands" : "hand";
      for (const [x, v] of Object.entries(d.then ?? {})) if (cast.has(x)) { if (typeof v !== "string") put(x, v.pose === "gone" ? { s: b.s, k: 1 } : at, v, b.place); }
      if (me && thing) {
        const own = heldNow.get(thing)?.v, worn = own && own.who === d.who && /^(?:head|eyes|neck|back|pocket)$/.test(own.at) && !d.with;
        if (d.do === "give" && d.to && cast.has(d.to)) hold(thing, d.to, "hand", at);
        else if (d.do === "put") { const q = d.to ? (cast.has(d.to) ? { hold: { who: d.to, at: hand } } : /jacket|pocket|coat|bag|shirt/.test(d.to) ? { hold: { who: d.who, at: "pocket" as const } } : { lie: { rel: "on" as const, of: GROUND.test(d.to) ? "ground" : d.to } }) : { lie: { rel: "on" as const, of: "ground" } }; if (q.hold) hold(thing, q.hold.who, q.hold.at, at); else lie(thing, q.lie!.rel, q.lie!.of, at); }
        else if (/^(?:drop|throw|kick|hit|shoot)$/.test(d.do) && !(/* (a stick that hits stays in the hand, a ball does not) */ d.do === "hit" && own?.who === d.who && d.to && (cast.has(d.to) || !/ball|puck|shuttle/.test(thing)))) lie(thing, d.do === "shoot" || d.to && !cast.has(d.to) && d.to !== thing ? "in" : "on", d.to && !cast.has(d.to) && d.to !== thing ? d.to : "ground", at);
        else if (d.do === "wear") hold(thing, d.who, d.part === "back" ? "back" : /glass|specs|goggle|mask/.test(thing) ? "eyes" : "head", at);
        else if (d.do === "takeoff") hold(thing, d.who, "hand", at);
        else if (!/ride|row|drive/.test(d.do) && (d.with ? KEEPS.has(d.do) || GIVES.has(d.do) : GIVES.has(d.do) && d.do !== "reach") && !worn) hold(thing, d.who, d.do === "lift" && d.with ? "head" : hand, at);
      }
      // both hands are needed for somebody: what was in them is laid down beside them until it is wanted again
      if (me && /^(?:pull|lift|carry|catch|hug)$/.test(d.do) && d.to && cast.has(d.to)) for (const [id, h] of [...heldNow]) if (h.v.who === d.who && /^hands?$/.test(h.v.at) && id !== d.with) lie(id, "beside", d.who, at);
      for (const [x, v] of Object.entries(d.then ?? {})) if (!cast.has(x) && typeof v === "string") { const q = spotOf(v, cast); if (v === "gone") drop(x, at); else if (q.hold) hold(x, q.hold.who, q.hold.at, at); else if (q.lie) lie(x, q.lie.rel, q.lie.of, at); }
      if (!me && d.end?.of && isThing(d.who)) lie(d.who, d.end.rel ?? "on", d.end.of, at); else if (!me && d.end?.pose === "gone") drop(d.who, at); else if (!me && isThing(d.who) && /^(?:fall|drop|slip)$/.test(d.do)) lie(d.who, "on", "ground", at);
      const others = [d.to, ...Object.keys(d.then ?? {})].filter((x): x is string => !!x && cast.has(x) && x !== d.who), things = [thing, ...(me ? [] : [d.who])].filter((x): x is string => !!x);
      if (d.key || changes || !d.made) see.push({ s: b.s, deed: deeds.length - 1, who: [...new Set([...(me ? [d.who] : []), ...others])], ...(things.length ? { things: [...new Set(things)] } : {}), what: [d.who, d.do === "other" ? d.how ?? d.do : d.do, d.to, d.with ? `with ${d.with}` : ""].filter(Boolean).join(" "), a: at, b: { s: b.s, k: Math.min(1, k + 0.45) }, strict: !!d.key });
    }
    for (const [w, f] of Object.entries(b.feel ?? {})) if (cast.has(w)) open((feel[w] ??= []), { s: b.s, k: b.deeds.find((d) => d.who === w && (d.do === "laugh" || d.do === "cry")) ? deeds.find((d) => d.at.s === b.s && d.who === w)?.at.k ?? 0 : 0 }, f as Feel);
    if (s.says) see.push({ s: b.s, who: [s.says], what: `${s.says} says it`, a: at0, b: { s: b.s, k: 1 }, strict: true, says: true });
  });
  return { is, holds, lies, feel, world, time, deeds, see };
}
export type { Deed };
