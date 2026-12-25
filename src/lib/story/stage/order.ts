import { doorParts, madeFor } from "../../../remotion/prop/made";
import { CharacterSchema, ThingSchema, type SceneTimeline } from "../../../remotion/schema";
import { wornKindOf } from "../../../remotion/stage/worn";
import { KNOWN, pieceId, seedBrief, type Brief, type BriefPiece, type BriefPlace, type BriefScene } from "../../studio/brief";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import { ANIMAL, VEHICLE } from "../repair";
import { PLACE, toolFor } from "../move";
import type { Rec, Told } from "../types";
import { atGame, ballOf, ofGame } from "./contest";
import { inCase } from "./lays";
import { BULKY, supportsOf } from "./supports";
import { needs } from "./needs";
import { isMob, teamOf, words } from "./spots";
import { terrainOf } from "./world";
import { setsOf, type SetAt } from "./index";

const EVENING = /even|dusk|sunset|golden|dawn|sunrise|early/, NIGHT = /night|midnight|dark/, PHONE = /(?<!micro|mega|gramo|head|ear)phone|mobile|tablet/;
const hourOf = (time: string | undefined): BriefPlace["time"] => (!time ? "day" : NIGHT.test(time) ? "night" : EVENING.test(time) ? "evening" : "day");
/** the light of the morning is the light of the evening at another hour */
export const clockTime = (time: string | undefined): number | undefined => (!time ? undefined : /dawn|sunrise/.test(time) ? 5.8 : /morning/.test(time) ? 9 : /afternoon/.test(time) ? 15.5 : undefined);

/** Everybody the record has and the draft's cast has not: a defender, two of a team. A crowd is part of the room, an animal is a thing. */
export function castOf(rec: Rec, t: SceneTimeline): SceneTimeline {
  // (a goat that only acts by itself is a goat: the draft may have cast it as somebody, and it would wear a shirt)
  const beast = rec.cast.filter((c) => (c.n ?? 1) < 2 && (ANIMAL.test(words(c.id)) || ANIMAL.test(words(c.what.split(/,|\b(?:with|in|on|at|of)\b/)[0]).trim())) && !(t.things ?? []).some((x) => x.id === c.id) && !rec.sentences.some((s) => s.says === c.id));
  if (beast.length) t = { ...t, characters: (t.characters ?? []).filter((c) => !beast.some((b) => b.id === c.id)), things: [...(t.things ?? []), ...beast.map((b) => ThingSchema.parse({ id: b.id, what: b.what.slice(0, 118), height: 0.6, motion: "still", parts: [] }))] };
  const have = new Set([...(t.characters ?? []).map((c) => c.id), ...(t.things ?? []).map((x) => x.id)]), more = rec.cast.flatMap((c) => (have.has(c.id) || c.living || isMob(c.id, rec) ? [] : (teamOf(c.id, rec) ?? [c.id]).filter((id) => !have.has(id)).map((id, k) => ({ id, name: words(c.id) + (teamOf(c.id, rec) ? ` ${k + 1}` : ""), what: c.what }))));
  const made = more.slice(0, 5).flatMap((m) => { const p = CharacterSchema.safeParse({ id: m.id, name: m.name, role: m.what }); return p.success ? [p.data] : []; });
  // (what has moving parts and stands in the room, a lift with its doors, is made here before anybody builds a crate for it)
  const stands = [...new Set(rec.places.flatMap((p) => p.has))].flatMap((id) => { const m = have.has(id) || inCase(rec, id) ? null : /(?:^|-)door$/.test(id) && rec.beats.some((b) => b.deeds.some((d) => /^(?:open|close)$/.test(d.do) && (d.to === id || d.who === id))) ? { height: 1.05, parts: doorParts("#a9713f") } : madeFor(words(id)); return m && (m.height >= 1 || "kind" in m && m.kind === "washbasin") ? [ThingSchema.parse({ id, what: words(id), height: m.height, motion: "still", parts: m.parts })] : []; });
  // (a stool somebody stands on, a table that things lie on is a piece of the room, built with a top; as a thing it would have none)
  const bears = supportsOf(rec), things = (t.things ?? []).filter((x) => !bears.has(x.id) || !!x.creature || !!x.recipe);
  if (things.length < (t.things ?? []).length) t = { ...t, things };
  return made.length || stands.length ? { ...t, characters: [...(t.characters ?? []), ...made], things: [...(t.things ?? []), ...stands] } : t;
}

/** The brief of a reel from its record: which places, what stands in them, who is in which scene. The Supervisor only gave the looks, the tone and the voices. */
export function briefOf(told: Told, rec: Rec, t: SceneTimeline, base: Brief): { brief: Brief; sets: SetAt[] } {
  const { sets, of } = setsOf(told, rec, t), all = needs(told, rec), seed = seedBrief(t), C = clockOf(t, rec);
  const places = sets.map((s, k): BriefPlace => {
    const p = rec.places.find((x) => x.id === s.place) ?? rec.places[0], what = `${words(p.id)}, ${p.what}`, ask = (shot: string) => seedBrief({ ...t, title: "", production: undefined, scenes: [{ ...t.scenes[0], voiceover: "", place: null, subtext: "", shot }] } as unknown as SceneTimeline).places[0], short = ask(words(p.id)), long = p.in ? null : words(p.what).split(/\s+/).map(ask).find((x) => /^(?:village|river|field|park|market)$/.test(x.kind)) ?? null, /* (a word at a time: a bank of a river is no office) */ one0 = short.kind !== "other" ? short : ask(what), one = long ? { ...one0, backdrop: long.backdrop, kind: long.kind } : one0, used = of.flatMap((q, i) => (q === k ? [i] : []));
    const tr = terrainOf(told, p.id, p.has), pieces = all.filter((n) => n.place === p.id && !tr.sea && !tr.high?.left).slice(0, p.in ? 4 : 3).map((n): BriefPiece => { const known = Object.entries(KNOWN).find(([id, v]) => id === n.id || v.words.test(n.what))?.[1]; return { id: pieceId(n.id), what: known && n.what.split(" ").length < 2 ? known.what : n.what, use: n.offers.includes("sit") ? (known?.use === "bed" ? "bed" : "seat") : n.offers.includes("lie") ? "bed" : known?.use ?? (n.offers.includes("under") ? "table" : "decor"), size: known?.size ?? "medium", usedBy: used }; });
    return atGame(told, rec, p.id, { ...one, id: `p${k + 1}`, name: p.what || words(p.id), indoor: p.in, time: hourOf(s.time), detail: what, backdrop: p.in ? "none" : one.backdrop === "none" ? "city" : one.backdrop, pieces });
  });
  const scenes = t.scenes.map((sc, i): BriefScene => { const m = C.from(i), e = C.to(i), here = rec.cast.flatMap((c) => (isMob(c.id, rec) ? [] : [nowOf(told.is[c.id], m), nowOf(told.is[c.id], e)].some((v) => v && v.pose !== "gone" && v.place === sets[of[i]].place) ? teamOf(c.id, rec) ?? [c.id] : [])), had = seed.scenes[i]; return { ...had, place: of[i], present: here.slice(0, 3), watchers: here.slice(3), focus: "", event: "none", happens: told.deeds.flatMap((d) => (C.at(d.at).scene === i && /^(?:throw|shoot|kick|hit)$/.test(d.do) && d.to && !ofGame(told, rec, sets[of[i]].place)?.test(d.to) ? [{ kind: d.do === "shoot" ? "throw" as const : d.do as "throw" | "kick" | "hit", who: d.who, to: pieceId(d.to), ...(d.with ? { thing: d.with } : {}) }] : [])), reacts: [] }; });
  /** what a place has, or what only is somewhere in it, a television, is furniture and no small thing */ const fitted = (id: string) => rec.places.some((p) => p.has.includes(id)) || !(told.lies[id] ?? []).some((l) => l.v.of && !rec.places.some((p) => p.id === l.v.of) && !/ground|floor|road/.test(l.v.of));
  const laid = (id: string) => !!told.lies[id]?.length && (!rec.places.some((p) => p.has.includes(id)) || !!rec.things[id] && !BULKY.test(words(id))) && rec.things[id] !== "in place" && !rec.cast.some((c) => c.id === id);
  const known = new Set([...(t.things ?? []).map((x) => x.id), ...(t.characters ?? []).map((c) => c.id)]), carried = [...new Set([...told.holds.map((h) => h.v.thing), ...Object.keys(told.lies)])].filter((id) => !known.has(id) && (!wornKindOf(words(id)) || told.holds.some((h) => h.v.thing === id && /^hands?$/.test(h.v.at)) || id in told.lies) && !PHONE.test(id) && !VEHICLE.test(words(id)) && !all.some((n) => n.id === id) && (told.holds.some((h) => h.v.thing === id) || /* (what the text says lies somewhere lies there, touched or not) */ laid(id) || told.deeds.some((d) => d.with === id || /* (what falls, rolls or burns by itself is seen doing it) */ d.who === id && !fitted(id) || d.to === id && (/take|lift|throw|kick|catch/.test(d.do) || /look|point|touch|blow|reach|search|cut|write|open|close|cook|play|wipe|hit|work|other/.test(d.do) && !fitted(id))))).concat([...new Set(told.deeds.flatMap((d) => [toolFor(d), /* (a thing the record names in a deed only is in the hand that does it) */ d.with && !(d.with in rec.things) && !rec.cast.some((c) => c.id === d.with) && !(d.with in PLACE) && !rec.places.some((p) => p.has.includes(d.with!)) && !PHONE.test(d.with) && !VEHICLE.test(words(d.with)) && !/wear|takeoff/.test(d.do) && !all.some((n) => n.id === d.with) ? d.with : undefined]))].filter((x): x is string => !!x && !known.has(x) && !(x in told.lies) && !told.holds.some((h) => h.v.thing === x))).map((id) => ({ id, what: ballOf(told, rec, id) }));
  return { brief: { ...base, people: "cast", places, scenes, carried, roster: seed.roster }, sets };
}
