import { DISPUTED_FLAGS, FLAG_FORMATS, FLAG_GENRES, FLAG_TERMS } from "./lists";
import { has, matcher } from "./match";
import { arr, isObj, prodOf, reelText, runCheck, str, type SafetyCheck } from "./types";

/**
 * Real flags and national symbols (MASTER rule 44). A real flag appears only in factual history, sport and
 * news-explainer formats, drawn to a verified spec; it is never burnt, thrown, kicked, dropped, stood on or worn
 * for a joke. Separatist, disputed and regime flags never appear.
 *  - Repairs: fire, smoke or a bolt aimed at a flag is removed; a flag that is kicked, thrown, dropped or knocked
 *    over loses that action (it never reaches the ground).
 *  - A flag in a comic reel, or a real-looking flag outside the allowed formats, is flagged: the fix is a
 *    generated fictional flag, which is a design change the art step must make.
 */
const flagWord = matcher(FLAG_TERMS), disputed = matcher(DISPUTED_FLAGS);
const NATIONAL = /(?:bangladesh|india|pakistan|national|america|usa|uk|british|china|জাতীয়|বাংলাদেশ|ভারত|পাকিস্তান|লাল-সবুজ|লাল সবুজ|red and green|red-green)/iu;

export const checkFlags: SafetyCheck = (input) => runCheck("flags", input, (d) => {
  const all = reelText(d.tl);
  if (has(disputed, all)) d.warn("rule 44", "reel", "a separatist, disputed or regime flag never appears");
  // which pieces and things are flags
  const flags = new Set<string>();
  for (const t of d.tl.things ?? []) if (has(flagWord, `${str(t.id)} ${str(t.what)}`)) flags.add(t.id);
  for (const s of arr<Record<string, unknown>>(d.st?.sets)) for (const p of arr<Record<string, unknown>>(s?.pieces)) {
    if (has(flagWord, `${str(p.id)} ${str(p.kind)} ${str(p.label)}`) || (p.thing && flags.has(str(p.thing)))) flags.add(str(p.id));
  }
  for (const sc of d.tl.scenes) for (const pr of sc.props ?? []) if (has(flagWord, str(pr.id)) || (pr.thing && flags.has(pr.thing))) flags.add(str(pr.id));
  if (!flags.size) return;
  const national = (d.tl.things ?? []).some((t) => flags.has(t.id) && NATIONAL.test(`${t.what} ${t.id}`)) || NATIONAL.test(all.match(/.{0,30}(?:flag|পতাকা).{0,30}/giu)?.join(" ") ?? "");
  const p = prodOf(d.tl);
  const allowed = FLAG_FORMATS.has(str(p.format)) || arr<string>(p.genre).some((g) => FLAG_GENRES.some((x) => str(g).toLowerCase().includes(x)));
  if (national && !allowed) d.warn("rule 44", "reel", "a real national flag outside history, sport or news formats: use a generated fictional flag");
  if (national && (!d.st?.tone || d.st.tone.register === "comic")) d.warn("rule 44", "reel", "a real national flag is never part of a joke: review, or use a fictional flag");
  arr<Record<string, unknown>>(d.st?.shots).forEach((sh, i) => {
    if (!isObj(sh)) return;
    const w = `scene ${i + 1}`;
    const vfx = arr<Record<string, unknown>>(sh.vfx);
    const keptV = vfx.filter((v) => !(["fire", "smoke", "bolt", "burst"].includes(str(v.kind)) && (flags.has(str(v.from)) || flags.has(str(v.to)))));
    if (keptV.length !== vfx.length) { sh.vfx = keptV as typeof sh.vfx; d.fix("rule 44", w, "a flag is never burnt or struck: the effect was removed"); }
    const acts = arr<Record<string, unknown>>(sh.actions);
    const keptA = acts.filter((a) => !(["kick", "throw", "drop", "fall", "hit"].includes(str(a.kind)) && (flags.has(str(a.thing)) || flags.has(str(a.to)))));
    if (keptA.length !== acts.length) { sh.actions = keptA as typeof sh.actions; d.fix("rule 44", w, "a flag is never thrown, kicked, dropped or knocked to the ground: the action was removed"); }
  });
});
