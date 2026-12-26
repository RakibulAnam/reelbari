import { BRANDS, PROFANITY, SLOGANS, SLURS, type ListEntry } from "./lists";
import { findAll, fictional, matcher, replaceAll } from "./match";
import { runCheck, textSlots, type SafetyCheck } from "./types";

/**
 * The signage filter (MASTER rules 12, 30, 51, 57; 09 §4.5). Every string that lands on screen (a sign, a shop
 * board, a title, a phone screen, a chat bubble, a caption, writing in the world) is checked before render:
 *  - a real brand, app, telco, bank, TV channel, newspaper, club or party becomes a made-up one, the same made-up
 *    name every time ("Pepsi" is always the same stand-in), in the same script, keeping a Bangla case ending;
 *  - a slur or a swear word is masked;
 *  - a political slogan is never rewritten (a sourced 1971 history reel may quote one) but is flagged for review.
 * Spoken text (a voiceover) is rewritten the same way only while it has no audio yet; once voiced it is flagged.
 * A customer's OWN script is said and captioned in their exact words, so a brand they name there stays; the same
 * name on a sign, a screen or a product in the picture still becomes a made-up one.
 * Real public place names (a metro station, a hospital) are plain text and allowed (rule 57): they are not listed.
 */
const ALL_BRAND_TERMS = BRANDS.flatMap((b) => b.terms);
const brandMatch = matcher(ALL_BRAND_TERMS);
const byTerm = new Map<string, ListEntry>();
for (const b of BRANDS) for (const t of b.terms) byTerm.set(t.normalize("NFC").toLowerCase(), b);
const slurMatch = matcher(SLURS), swearMatch = matcher(PROFANITY), sloganMatch = matcher(SLOGANS);

const isBn = (s: string) => /[ঀ-৿]/.test(s);
/** the entry a found spelling belongs to (spaces and hyphens may differ from the listed spelling) */
function entryOf(found: string): ListEntry | undefined {
  const k = found.normalize("NFC").toLowerCase();
  const exact = byTerm.get(k);
  if (exact) return exact;
  const squash = (s: string) => s.replace(/[\s\-.'’‌]+/g, "");
  for (const [t, e] of byTerm) if (squash(t) === squash(k)) return e;
  return undefined;
}
/** the stand-in for a real name: the entry's fixed one, else a made-up name generated from the entry's first spelling */
export function standIn(found: string): string {
  const e = entryOf(found);
  const bn = isBn(found);
  const fixed = bn ? e?.swap?.bn : e?.swap?.en;
  if (fixed) return fixed;
  const key = e ? (e.terms.find((t) => isBn(t) === bn) ?? e.terms[0]) : found;
  return fictional(bn && !isBn(key) ? found : key, brandMatch);
}
/** masks a word but keeps its first letter, so the line still reads as a line ("f***") */
const mask = (w: string) => { const cs = Array.from(w); return cs.length <= 1 ? "*" : cs[0] + "*".repeat(Math.min(4, cs.length - 1)); };

export const checkSignage: SafetyCheck = (input) => runCheck("signage", input, (d) => {
  const theirs = d.tl.production?.input === "script" || !!d.tl.production?.keepWords;
  for (const slot of textSlots(d)) {
    const text = slot.get();
    const brands = theirs && slot.said ? [] : findAll(brandMatch, text), slurs = findAll(slurMatch, text), swears = findAll(swearMatch, text), slogans = findAll(sloganMatch, text);
    if (!brands.length && !slurs.length && !swears.length && !slogans.length) continue;
    const editable = slot.seen || slot.canEdit;
    if (brands.length) {
      const names = [...new Set(brands.map((b) => b.text))];
      if (editable) {
        const out = replaceAll(brandMatch, text, standIn);
        slot.set(out);
        d.fix("rule 12", slot.where, `a real name (${names.join(", ")}) became a made-up one: "${out}"`);
      } else d.warn("rule 12", slot.where, `names a real brand or organisation (${names.join(", ")}) in a line that is already voiced: rewrite the line`);
    }
    if (slurs.length) {
      if (editable) {
        slot.set(replaceAll(slurMatch, slot.get(), mask));
        // a slur is masked on screen (a repair, so it is kept), but its line still needs a writer: it is never
        // just the joke with a bleep, so the reel stays flagged
        d.fix("rule 9/30", slot.where, "a slur was masked; the line should be rewritten");
        d.bad = true;
      } else d.warn("rule 9/30", slot.where, "a voiced line contains a slur: rewrite the line");
    }
    if (swears.length) {
      if (editable) { slot.set(replaceAll(swearMatch, slot.get(), mask)); d.fix("rule 51", slot.where, "a swear word was masked"); }
      else d.note("rule 51", slot.where, "a voiced line contains a swear word");
    }
    if (slogans.length) d.warn("rule 12", slot.where, `a political slogan (${[...new Set(slogans.map((s) => s.text))].join(", ")}) needs review: only in a sourced history reel`);
  }
});
