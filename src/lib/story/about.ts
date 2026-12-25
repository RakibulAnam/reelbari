import { VEHICLE } from "./repair";
import { saysName } from "./sentences";
import type { Rec } from "./types";

/**
 * WHAT A SENTENCE IS ABOUT. One id per beat: the person, animal, thing, piece of the place or place that the picture of this sentence
 * must show, also when nobody does anything ("a lighthouse!"). The reader names it; here it is made to be there. When the reader named
 * nothing, it is whoever does the deed the sentence is told for, or the speaker, or what the sentence calls by name.
 */
export function aboutAll(rec: Rec): Rec {
  const cast = new Set(rec.cast.map((c) => c.id)), there = (id: string | undefined): id is string => !!id && (cast.has(id) || id in rec.things || rec.places.some((p) => p.id === id || p.has.includes(id)));
  return { ...rec, beats: rec.beats.map((b) => {
    const { about: said, ...rest } = b, s = rec.sentences.find((x) => x.n === b.s), did = b.deeds.filter((d) => !d.made), key = did.find((d) => d.key) ?? did[0];
    // (he puts it on the table: the sentence tells of him, not of what he has in his hands)
    if (there(said) && key && !s?.says && cast.has(key.who) && said !== key.who && /* (clothes hung out to dry) */ !/\bto dry\b/.test(key.how ?? "") && [key.to, key.with].includes(said) && !did.some((d) => d.who === said) && !VEHICLE.test(said.replace(/-/g, " ")) && /^(?:put|pull|push|lift|carry|throw|take|turn|open|close|cut|hold|give|catch|wipe|hug|kick)$/.test(key.do)) return { ...b, about: key.who };
    if (there(said)) return b;
    const all = [...cast, ...Object.keys(rec.things), ...rec.places.flatMap((p) => (p.id === b.place ? p.has : []))], id = [key?.who, s?.says, ...all.filter((x) => s && saysName(s.text, x)), b.deeds[0]?.who, /* (dust, and a bell: the room they are in) */ b.place].find(there); return id ? { ...rest, about: id } : rest;
  }) };
}
