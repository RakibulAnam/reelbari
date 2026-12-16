/**
 * The free first gate in front of every AI call: is this text something a person meant?
 * It never judges the idea (that is the analysis call's job); it only stops empty input, keyboard
 * mashing, one word repeated, or text with no words in it, so nobody can burn AI calls with noise.
 * Pure: used live in the form and again on the server.
 */
export type IdeaCheck = { ok: true } | { ok: false; reason: string };

const BN_LETTER = /[ঀ-৿]/;
const BN_VOWEL = /[অ-ঔা-ৌৗ্]/; // independent vowels, vowel signs, hasanta
const LATIN_VOWEL = /[aeiouy]/i;
const KEY_ROWS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];

const words = (s: string) => s.split(/[\s,.;:!?।"'()\-–—/]+/).filter(Boolean);

function nonsenseWord(w: string): boolean {
  const lower = w.toLowerCase();
  if (/(.)\1{4,}/u.test(lower)) return true; // "aaaaa", "হহহহহ"
  if (/^[a-z]+$/.test(lower)) {
    if (lower.length >= 4 && !LATIN_VOWEL.test(lower)) return true; // "sdfgh"
    if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(lower)) return true;
    if (lower.length >= 4 && KEY_ROWS.some((row) => row.includes(lower) || row.split("").reverse().join("").includes(lower))) return true;
    return false;
  }
  if (BN_LETTER.test(lower)) {
    // Bangla words carry an inherent vowel, so only long runs of bare consonants are noise
    const letters = [...lower].filter((c) => BN_LETTER.test(c));
    return letters.length >= 6 && !BN_VOWEL.test(lower);
  }
  return false;
}

export function checkIdea(raw: string): IdeaCheck {
  const text = raw.trim();
  if (!text) return { ok: false, reason: "Write your idea, or pick a starter." };
  const all = words(text);
  const letters = [...text].filter((c) => /\p{L}|\p{M}/u.test(c)).length;
  const visible = [...text].filter((c) => !/\s/.test(c)).length;
  if (letters < 6 || all.length < 2) return { ok: false, reason: "Tell us a little more: a few words about the story or the topic." };
  if (letters / Math.max(1, visible) < 0.55) return { ok: false, reason: "This looks like symbols or numbers. Describe your video in words." };
  const realWords = all.filter((w) => /\p{L}/u.test(w));
  const noise = realWords.filter(nonsenseWord).length;
  if (realWords.length && noise / realWords.length > 0.4) return { ok: false, reason: "We could not read this as words. Describe your video in Bangla or English." };
  const distinct = new Set(realWords.map((w) => w.toLowerCase())).size;
  if (realWords.length >= 5 && distinct / realWords.length < 0.3) return { ok: false, reason: "The same words repeat. Describe what should happen in the video." };
  return { ok: true };
}
