import type { Formation } from "../../../remotion/world/types";
import type { Scene } from "./scene";
import { isMob, words } from "./spots";

/** joy of many, in the record's own words */
export const glad = (how: string) => /joy|cheer|crowd|applau|celebrat|fans|roar|ovation|people|audience|clap/.test(how) && !/panic|scream|flee|fear/.test(how);
/** places with rows of seats round what goes on there; everywhere else a crowd stands on the ground */
const ROWS = /\b(?:gym|gymnasium|stadium|arena|court|theat(?:er|re)|cinema|auditorium|hall|bleachers|stands|circus|ring|pitch)\b/;

/** The many of a place: there as long as the record has them, behind the people of the story and on this side of the wall. They cheer on the word and calm down again. */
export function crowdOf(S: Scene, inside: boolean, told: readonly { s: number; e: number; how: string }[]): Formation | undefined {
  const { rec } = S.o, mob = rec.cast.find((c) => isMob(c.id, rec) && S.told.is[c.id]?.some((q) => q.v.place === S.place && q.v.pose !== "gone")); if (!mob && !told.length) return undefined;
  const p = rec.places.find((q) => q.id === S.place), rows = ROWS.test(words(`${S.place} ${p?.what ?? ""} ${p?.has.join(" ") ?? ""}`)), does: Formation["does"] = [{ t: 0, act: "watch" }];
  const mine = mob ? S.told.deeds.filter((d) => (d.who === mob.id) && S.at(d.at) >= 0 && S.at(d.at) <= S.sec && /laugh|shout|wave|dance/.test(d.do)).map((d) => ({ s: S.at(d.at), how: "cheer" })) : [];
  for (const x of [...told.filter((q) => q.s >= 0 && glad(q.how) && !/^(?:full|packed|crowded)/.test(q.how) && /joy|cheer|applau|celebrat|roar|ovation|explo|erupt|clap/.test(q.how)), ...mine].sort((a, b) => a.s - b.s)) { if (does.at(-1)!.act === "cheer") continue; does.push({ t: S.T(Math.max(0.05, x.s)), act: "cheer" }); if (x.s + 3.2 < S.sec) does.push({ t: S.T(x.s + 3.2), act: "watch" }); }
  for (const x of told) if (/panic|flee|scream|run/.test(x.how) && x.s < S.sec) does.push({ t: S.T(Math.max(0, x.s)), act: "panic" });
  return rows ? { id: "crowd", of: "people", n: 26, shape: "tiers", area: [-3, -2.3, 3, -1.1], faces: 0, does, vary: 3 } : { id: "crowd", of: "people", n: inside ? 12 : 18, shape: "scatter", area: inside ? [-2.4, -2.9, 2.4, -1.9] : [-4.2, -5.2, 4.2, -2.4], faces: 0, does, vary: 3 };
}
