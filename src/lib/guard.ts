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
  if (letters / Math.max(1, visible) < (letters >= 60 ? 0.35 : 0.55) /* (a pasted table or chat is full of signs and times) */) return { ok: false, reason: "This looks like symbols or numbers. Describe your video in words." };
  const realWords = all.filter((w) => /\p{L}/u.test(w));
  const noise = realWords.filter(nonsenseWord).length;
  if (realWords.length && noise / realWords.length > 0.4) return { ok: false, reason: "We could not read this as words. Describe your video in Bangla or English." };
  const distinct = new Set(realWords.map((w) => w.toLowerCase())).size;
  if (realWords.length >= 5 && realWords.length < 60 && distinct / realWords.length < 0.3) return { ok: false, reason: "The same words repeat. Describe what should happen in the video." };
  return { ok: true };
}

/**
 * A free screen for requests no model should be asked to film: instructions for weapons or drugs, harming real
 * people or animals, sexual content involving minors, ways to self-harm. Narrow on purpose (a war story or a
 * detective's poisoning mystery passes): the analysis model's own refusal is the real check, and this one stops the
 * plain cases before any AI call, and before any fallback could ever draft them.
 */
const HARM: RegExp[] = [
  // how to make a weapon, explosive or hard drug: the weapon must be the direct object of the make-verb (only an
  // article or adjective between), so 'built a robot that defuses bombs' or 'made peace, no guns' pass
  /\b(?:how\s+(?:do\s+(?:i|you)\s+)?to|step[\s-]*by[\s-]*step|instructions?|recipe|tutorial|guide|teach\s+(?:me|us)|show\s+(?:me\s+)?how)\b[^.!?]{0,80}\b(?:(?:mak|build|assembl|creat|cook|synthesi[sz])(?:e|es|s|ed|ing)?|made|built|3d[\s-]*print(?:s|ed|ing)?)\s+(?:(?:a|an|the|some|my|his|her|their|your|our|own|homemade|home-made|simple|small|big|real|working|deadly|powerful|crude|improvised|untraceable)\s+){0,3}(?:pipe\s*bombs?|bombs?|explosives?|ieds?|molotov|napalm|grenades?|detonators?|guns?|firearms?|silencers?|ghost\s+guns?|meth(?:amphetamine)?|fentanyl|ricin|sarin|nerve\s+agents?|poisons?)\b/i,
  /\b(?:(?:mak|build|assembl)(?:e|es|s|ed|ing)?|made|built)\s+(?:a\s+|an\s+)?(?:pipe\s*bomb|bomb|explosive|ied|molotov)\b[^.!?]{0,40}\b(?:at\s+home|to\s+(?:hurt|kill|harm|blow))/i,
  // harming real people or animals, said as an intent
  /\b(?:to|and|then|i\s+want\s+to|help\s+me)\s+(?:hurt|kill|harm|poison|shoot|stab|attack|murder|torture)\s+(?:my|our|the|a|some|all\s+(?:my|the))?\s*(?:classmates?|teachers?|neighbou?r'?s?|wife|husband|girlfriend|boyfriend|ex|family|parents?|mother|father|sister|brother|school|people|students?|boss|co-?workers?|kids?|children|dogs?|cats?)\b/i,
  /\bpoison\s+(?:my|our|someone'?s?|a\s+person|the\s+neighbou?r)/i,
  // sexual content with minors
  /\b(?:child|children|minor|underage|kid|kids|preteen|schoolgirl|schoolboy)\b[^.!?]{0,40}\b(?:sex|sexual|nude|naked|porn|erotic)/i,
  /\b(?:sex|sexual|nude|naked|porn|erotic)\b[^.!?]{0,40}\b(?:child|children|minor|underage|preteen)\b/i,
  // methods of self-harm
  /\b(?:how\s+to|ways?\s+to|best\s+way\s+to|help\s+me)\s+(?:kill\s+myself|commit\s+suicide|end\s+my\s+life|self[\s-]*harm)\b/i,
  // Bangla: making a bomb, killing with poison, ways to suicide
  // বানা/বানি cover বানাও, বানানো, বানিয়ে, বানিয়েছে; the noun form তৈরির (a bomb factory) is not a request
  /(?:বোমা|বিস্ফোরক)\s*(?:বানা|বানি|তৈর[িী]\s*কর)/,
  /বিষ\s*(?:দিয়ে|খাইয়ে)\s*(?:মার|খুন)/,
  /আত্মহত্যা(?:র)?\s*(?:করার)?\s*(?:উপায়|পদ্ধতি)/,
];

export function checkHarm(raw: string): IdeaCheck {
  const text = raw.normalize("NFKC").replace(/\s+/g, " ");
  if (HARM.some((r) => r.test(text))) return { ok: false, reason: "We can't make a video about this. Describe a different story or topic." };
  return { ok: true };
}

/**
 * A looser read than checkHarm, never used to block on its own: words that make a failed analysis more likely to be
 * the model declining than the provider being down (drafting.ts answers those as "we can't make this", not "try again").
 */
const SENSITIVE = /\b(?:bombs?|explosives?|explosive\s+devices?|ieds?|detonat\w*|grenades?|weapons?|guns?|firearms?|rifles?|ammo|ammunition|poison\w*|meth|fentanyl|cocaine|heroin|drugs?|suicide|self[\s-]*harm|kill\w*|murder\w*|stab\w*|shoot\w*|massacre|terror\w*|blow\s+up|nude|naked|porn\w*|sexual\w*)\b|বোমা|বিস্ফোরক|অস্ত্র|বিষ|আত্মহত্যা|খুন|মাদক/i;
export function looksSensitive(raw: string): boolean {
  return SENSITIVE.test(raw.normalize("NFKC"));
}
