import type { Staging } from "../../remotion/stage/types";
import { readTone } from "../../remotion/stage/tone";
import { AZAN_TERMS, DEITY_TERMS, GOD_TERMS, HONORIFIC_MARKS, KAABA_TERMS, PROPHET_TERMS, SACRED_SCRIPT, SACRED_TEXT, WORSHIP_PLACES } from "./lists";
import { has, matcher } from "./match";
import { arr, isObj, runCheck, str, type Draft, type SafetyCheck } from "./types";

/**
 * The sacred (MASTER rules 1–8, 31, 39).
 *  - Prophets and companions are never drawn in any form, and God is never a character: such a character is taken
 *    off the stage in every shot (shown by absence; their lines go to the narrator) and the reel is flagged so the
 *    writer can use light, a back view or a calligraphy card instead.
 *  - A deity is only a display-only murti: a designed thing that IS a deity stands still and does not speak; a
 *    deity as an acting character is flagged, and refused in a comic reel.
 *  - A place of worship locks its shots to {warm, grave} × 0 (rule 4, rule 29): no comedy, horror, combat or
 *    possession there. The lock is written into the staging's tone; fights, strikes, possession and lightning in
 *    those shots are removed. The Kaaba is only seen at a distance (camera wide or wider).
 *  - Sacred text (and Arabic or Hebrew script until verified) is never text-effected, erased, smeared or written
 *    on the floor (rule 31). The azan is never a joke (rule 5).
 */
const prophet = matcher(PROPHET_TERMS), god = matcher(GOD_TERMS), deity = matcher(DEITY_TERMS), worship = matcher(WORSHIP_PLACES), kaaba = matcher(KAABA_TERMS), sacredText = matcher(SACRED_TEXT), azan = matcher(AZAN_TERMS);
/** words that make a deity's name mean the deity (and not a person who shares the name) */
const DEITY_MARK = /\b(?:god|goddess|deity|idol|murti|avatar|many arms|ten arms|four arms)\b|দেবী|দেবতা|ঠাকুর|প্রতিমা|মূর্তি|অবতার|দশভুজা/iu;
const isSacredText = (s: string) => has(sacredText, s) || SACRED_SCRIPT.test(s);

/** the reel's tone, made present so a per-shot lock can be written into it */
function toneOf(st: Staging) {
  if (!st.tone) st.tone = readTone("comic")!;
  st.tone.shots = { ...(st.tone.shots ?? {}) };
  return st.tone;
}

/** takes a person off the stage in every shot; their lines go to the narrator */
function removeActor(d: Draft, id: string) {
  for (const sh of arr<Record<string, unknown>>(d.st?.shots)) {
    if (!isObj(sh)) continue;
    if (isObj(sh.actors) && id in sh.actors) delete (sh.actors as Record<string, unknown>)[id];
    if (sh.say === id) sh.say = null;
    if (Array.isArray(sh.actions)) sh.actions = sh.actions.filter((a: Record<string, unknown>) => a?.who !== id && a?.to !== id);
  }
}

export const checkSacred: SafetyCheck = (input) => runCheck("sacred", input, (d) => {
  const tone = isObj(d.st?.tone) ? d.st!.tone : undefined;
  const comicReel = !tone || tone.register === "comic";
  // ── who is drawn ──
  for (const c of d.tl.characters ?? []) {
    const name = str(c.name), look = str(c.look);
    const named = HONORIFIC_MARKS.test(name) || has(god, name);
    const described = has(prophet, look) || HONORIFIC_MARKS.test(look) || has(god, look);
    if (named || described) {
      removeActor(d, c.id);
      d.fix("rule 1", `character ${c.id}`, "a prophet, companion or God is never drawn: taken off the stage in every shot");
      d.warn("rule 1", `character ${c.id}`, "show them by absence, light, a back view or a calligraphy card");
      continue;
    }
    if (has(deity, `${name} ${look}`) && DEITY_MARK.test(`${name} ${look}`)) {
      if (comicReel) d.warn("rule 2", `character ${c.id}`, "a deity is never a character in a comic reel");
      else d.warn("rule 2", `character ${c.id}`, "a deity is shown only as a display-only murti: review-gated");
    }
  }
  for (const t of d.tl.things ?? []) {
    const what = `${str(t.id)} ${str(t.what)}`;
    if (has(prophet, what) || HONORIFIC_MARKS.test(what) || has(god, what)) d.warn("rule 1", `thing ${t.id}`, "a prophet, companion or God is never drawn in any form");
    else if (has(deity, what) && DEITY_MARK.test(what) && ((t.motion && t.motion !== "still") || str(t.voice))) {
      t.motion = "still"; t.voice = "";
      d.fix("rule 2", `thing ${t.id}`, "a murti is display-only: it no longer moves or speaks");
    }
  }
  if (!d.st || !Array.isArray(d.st.shots)) return;
  const st = d.st;
  // ── places of worship ──
  st.shots.forEach((sh, i) => {
    if (!isObj(sh)) return;
    const sc = d.tl.scenes[i];
    const plan = st.sets?.[sh.set ?? 0];
    const where = [sc?.place?.kind, sc?.place?.detail, sc?.shot, ...(plan?.pieces ?? []).flatMap((p) => [p.kind, p.label, p.thing])].filter((x): x is string => typeof x === "string").join(" ");
    const w = `scene ${i + 1}`;
    if (has(worship, where)) {
      const tn = toneOf(st);
      const own = tn.shots![String(i)] ?? {};
      const reg = own.register ?? tn.register;
      if (reg !== "warm" && reg !== "grave" || (own.intensity ?? tn.intensity) !== 0) {
        tn.shots![String(i)] = { register: reg === "grave" ? "grave" : "warm", intensity: 0 };
        d.fix("rule 4", w, "a place of worship: the shot is locked to warm or grave, intensity 0");
      }
      if (sh.combat) { delete sh.combat; d.fix("rule 4", w, "no fight in a place of worship"); }
      const acts = arr<Record<string, unknown>>(sh.actions);
      const kept = acts.filter((a) => !(a.kind === "hit" || ((a.kind === "kick" || a.kind === "throw") && a.result !== "catch" && a.to && a.to !== "off")));
      if (kept.length !== acts.length) { sh.actions = kept as typeof sh.actions; d.fix("rule 4", w, "strikes and thrown things removed in a place of worship"); }
      const vfx = arr<Record<string, unknown>>(sh.vfx);
      const calm = vfx.filter((v) => !["bolt", "lightning", "fire", "runes"].includes(str(v.kind)));
      if (calm.length !== vfx.length) { sh.vfx = calm as typeof sh.vfx; d.fix("rule 4", w, "no horror or combat effects in a place of worship"); }
      for (const keys of Object.values(isObj(sh.actors) ? sh.actors : {})) for (const k of arr<Record<string, unknown>>(keys)) {
        if (k && k.controlledBy) { delete k.controlledBy; d.fix("rule 35", w, "no possession in a place of worship"); }
      }
      if (arr(sh.binds).some((b) => isObj(b) && b.grapple)) { sh.binds = arr<Record<string, unknown>>(sh.binds).filter((b) => !b.grapple) as typeof sh.binds; d.fix("rule 4", w, "no grapples in a place of worship"); }
    }
    if (has(kaaba, where)) {
      const close = arr<Record<string, unknown>>(sh.cam).filter((k) => k.size === "close" || k.size === "insert" || k.size === "medium" || k.size === "two");
      if (close.length) { for (const k of close) k.size = "wide"; d.fix("rule 5", w, "the Kaaba is only seen at a distance: the camera stays wide"); }
    }
    // ── sacred text ──
    for (const wr of arr<Record<string, unknown>>(sh.writes)) {
      if (!isSacredText(str(wr.text))) continue;
      if (Array.isArray(wr.fx) && wr.fx.length) { delete wr.fx; d.fix("rule 31", w, "no text effects on sacred text"); }
      if (wr.then && wr.then !== "dry") { delete wr.then; d.fix("rule 31", w, "sacred text is never smudged, washed away or dripped"); }
      if (/floor|ground|mat|মেঝে|মাটি/iu.test(str(wr.on))) { sh.writes = arr<Record<string, unknown>>(sh.writes).filter((x) => x !== wr) as typeof sh.writes; d.fix("rule 31", w, "sacred text is never written on the floor: removed"); }
    }
    if (isObj(sh.title) && isSacredText(str(sh.title.text)) && Array.isArray(sh.title.fx) && sh.title.fx.length) { delete sh.title.fx; d.fix("rule 31", w, "no text effects on sacred text"); }
    for (const ov of arr<Record<string, unknown>>(sh.overlay)) if (isSacredText(str(ov.text)) && ov.layer === "stage") { ov.layer = "overlay"; d.fix("rule 31", w, "sacred text stays out of the cast's reach (overlay layer)"); }
    const words = [str(sh.title?.text), ...arr<Record<string, unknown>>(sh.writes).map((x) => str(x.text)), str(sc?.onscreen)].join(" ");
    const reg = st.tone?.shots?.[String(i)]?.register ?? st.tone?.register ?? "comic";
    if (isSacredText(words) && reg === "comic") d.warn("rule 31", w, "sacred text in a comic shot: review");
    // ── the azan ──
    const sounds = arr<Record<string, unknown>>(sc?.sounds).map((s) => `${str(s.name)} ${str(s.what)} ${str(s.sound)}`).join(" ");
    if (has(azan, `${sounds} ${str(sc?.shot)}`) && reg === "comic") d.warn("rule 5", w, "the azan is never part of a joke");
  });
});
