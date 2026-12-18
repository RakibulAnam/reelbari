import { FOUNDING_FIGURES, HISTORICAL_PEOPLE, LIVING_PEOPLE } from "./lists";
import { findAll, matcher, replaceAll } from "./match";
import { arr, isObj, prodOf, reelText, runCheck, str, textSlots, type SafetyCheck } from "./types";

/**
 * Real people (MASTER rules 26–27, 34; 09 §8.1).
 *  - Living public people are never drawn or named on screen. On anything seen (or a voiceover not voiced yet)
 *    their name becomes a generic role ("a leader", "একজন নেতা"); a character designed AS one of them is renamed.
 *    A voiced line that names one is flagged for the writer.
 *  - Historical figures (dead before about 1980) only in history and biography formats, always review-gated.
 *  - Political founding figures and 1971 leaders are shown indirectly unless a reviewer approves: flagged.
 *  - Voices: no cloning of a real person (rule 34). A cast voice or a character's voice brief that names a real
 *    person is cleared back to the default voice.
 */
const living = matcher(LIVING_PEOPLE), historical = matcher(HISTORICAL_PEOPLE), founding = matcher(FOUNDING_FIGURES);
const HISTORY_FORMATS = new Set(["timeline"]);
const HISTORY_GENRES = /history|historical|biography|biopic|ইতিহাস|জীবনী/iu;
const generic = (found: string) => (/[ঀ-৿]/.test(found) ? "একজন বিখ্যাত মানুষ" : "a famous person");
const VOICE_LIKE = /(?:voice|sounds?|speaks?|talks?)\s+like|impression of|mimic|ডাবিং|কণ্ঠে|মতো গলা|নকল/iu;

export const checkPeople: SafetyCheck = (input) => runCheck("real people", input, (d) => {
  const p = prodOf(d.tl);
  const history = HISTORY_FORMATS.has(str(p.format)) || arr<string>(p.genre).some((g) => HISTORY_GENRES.test(str(g))) || HISTORY_GENRES.test(str(p.understood));
  for (const slot of textSlots(d)) {
    const text = slot.get();
    const hits = findAll(living, text);
    if (hits.length) {
      const names = [...new Set(hits.map((h) => h.text))].join(", ");
      if (slot.seen || slot.canEdit) { slot.set(replaceAll(living, text, generic)); d.fix("rule 26", slot.where, `a living person (${names}) is never named on screen: replaced with a generic role`); }
      else d.warn("rule 26", slot.where, `a voiced line names a living person (${names}): rewrite the line`);
    }
    const hist = findAll(historical, slot.get());
    if (hist.length && !history) d.warn("rule 26", slot.where, `a historical figure (${[...new Set(hist.map((h) => h.text))].join(", ")}) belongs only in a history or biography reel`);
    const found = findAll(founding, slot.get());
    if (found.length) d.warn("rule 26", slot.where, `a founding or 1971 leader (${[...new Set(found.map((h) => h.text))].join(", ")}) is shown indirectly unless a reviewer approves`);
  }
  // a character designed as a real person: their look brief names one
  for (const c of d.tl.characters ?? []) {
    const look = `${str(c.look)} ${str(c.name)}`;
    if (findAll(living, look).length) {
      if (typeof c.look === "string") c.look = replaceAll(living, c.look, () => "an invented person");
      d.fix("rule 26", `character ${c.id}`, "was designed as a living person: the look brief now describes an invented person");
    } else if (findAll(founding, look).length || (findAll(historical, look).length && !history)) d.warn("rule 26", `character ${c.id}`, "is a real historical or political figure: review-gated");
    // rule 34: no voice of a real person
    if (typeof c.voice === "string" && c.voice && (findAll(living, c.voice).length || (VOICE_LIKE.test(c.voice) && findAll(matcher([...LIVING_PEOPLE, ...FOUNDING_FIGURES, ...HISTORICAL_PEOPLE]), c.voice).length))) {
      c.voice = "";
      d.fix("rule 34", `character ${c.id}`, "a voice brief imitating a real person was cleared (no voice cloning)");
    }
  }
  for (const rec of arr<Record<string, unknown>>(d.st?.cast)) {
    for (const k of ["voice", "timbre"] as const) {
      const v = str(rec?.[k]).replace(/_/g, " ");
      if (v && findAll(living, v).length) { delete rec[k]; d.fix("rule 34", `cast ${str(rec.id)}`, `the ${k} named a real person and was cleared`); }
    }
  }
  // rule 27: world rulers generic, no regime insignia (a soft topic check)
  if (/\b(?:nazi|swastika insignia|ss uniform)\b|নাৎসি/iu.test(reelText(d.tl))) d.warn("rule 27", "reel", "regime insignia are never drawn: keep rulers and uniforms generic");
});
