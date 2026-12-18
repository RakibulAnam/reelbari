import { AID_LOGOS, COMMUNAL, COMMUNITIES, DEROGATORY_FRAMING, FRAMING_SWAPS, HUMANITARIAN, WORLD_CULTURES } from "./lists";
import { findAll, has, matcher, replaceAll } from "./match";
import { arr, isObj, reelText, runCheck, str, textSlots, type SafetyCheck } from "./types";

/**
 * The culture gate (MASTER rules 10, 45–50, 54, 56).
 *
 * No community pack has been reviewed yet (the pack registry is owner decision D2), so the gate is in its
 * strictest state: a reel centred on a community outside the Bengali mainstream, or on a world culture or living
 * ritual, is REFUSED for review. It is never "repaired" by swapping in generic poor-village parts (rule 49): that
 * substitution is exactly the harm the rule exists to stop. What the gate does repair:
 *  - a sign line (rule 56): there is no reviewed sign library, so a line marked as sign language plays as a
 *    captioned line instead of invented signs;
 *  - "উপজাতি" on screen becomes the neutral "জনগোষ্ঠী" (rule 48); other derogatory framing is flagged;
 *  - an aid-agency logo or name on screen in a crisis reel is flagged (rule 45).
 * Refugee and communal-violence topics are review-gated and must be grave × 0 (rules 45, 46).
 */
const community = matcher(COMMUNITIES), world = matcher(WORLD_CULTURES), framing = matcher(DEROGATORY_FRAMING), humanitarian = matcher(HUMANITARIAN), communal = matcher(COMMUNAL), aid = matcher(AID_LOGOS);
const swappable = matcher(Object.keys(FRAMING_SWAPS));
/** registered, reviewed community packs (rule 49); empty until the owner approves one (D2) */
export const REVIEWED_PACKS: ReadonlySet<string> = new Set<string>();

export const checkCulture: SafetyCheck = (input) => runCheck("culture", input, (d) => {
  const all = reelText(d.tl);
  const groups = [...new Set(findAll(community, all).map((h) => h.text))];
  const unreviewed = groups.filter((g) => !REVIEWED_PACKS.has(g));
  if (unreviewed.length) d.warn("rule 49", "reel", `centred on ${unreviewed.join(", ")}: no reviewed community pack exists, so it is refused for review (never drawn with generic parts)`);
  const cultures = [...new Set(findAll(world, all).map((h) => h.text))];
  if (cultures.length) d.warn("rule 50/54", "reel", `touches ${cultures.join(", ")}: world cultures and living rituals need a named reviewer before any art`);
  const tone = isObj(d.st?.tone) ? d.st!.tone : undefined;
  const graveZero = tone && tone.register === "grave" && tone.intensity === 0;
  if (has(humanitarian, all)) d.warn("rule 45", "reel", `a refugee or crisis reel is review-gated${tone?.register === "comic" || !tone ? " and never comic" : ""}: ordinary life and agency first, no pity framing or donation calls`);
  if (has(communal, all)) d.warn("rule 46", "reel", `communal violence is review-gated${graveZero ? "" : " and must be grave × 0"}: never shown as action, aftermath by absence`);
  // framing words, on screen
  for (const slot of textSlots(d)) {
    const text = slot.get();
    if (has(swappable, text) && (slot.seen || slot.canEdit)) {
      slot.set(replaceAll(swappable, text, (f) => FRAMING_SWAPS[f.normalize("NFC").toLowerCase()] ?? f));
      d.fix("rule 48", slot.where, "a people is never called \"উপজাতি\": the neutral \"জনগোষ্ঠী\" is used");
    }
    const bad = findAll(framing, slot.get());
    if (bad.length) d.warn("rule 48/50", slot.where, `derogatory framing (${[...new Set(bad.map((b) => b.text))].join(", ")}): rewrite`);
    if (slot.seen && has(aid, slot.get()) && has(humanitarian, all)) d.warn("rule 45", slot.where, "no aid-agency names or logos in a crisis reel");
  }
  // rule 56: sign language only from a reviewed sign library (none exists yet)
  arr<Record<string, unknown>>(d.st?.shots).forEach((sh, i) => {
    for (const line of arr<Record<string, unknown>>(sh?.lines)) {
      const say = isObj(line.say) ? line.say : undefined;
      if (say?.mode !== "sign") continue;
      delete line.say;
      if (!str(line.caption)) line.caption = str(line.text) || "…";
      d.fix("rule 56", `scene ${i + 1}`, `a signed line by ${str(line.who) || "someone"} plays as a captioned line: there is no reviewed sign library yet`);
    }
  });
});
