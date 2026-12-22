import { ADVICE_TOPICS, AUDIENCE_CHILDREN, BRANDS, PROMISES, TICKER } from "./lists";
import { findAll, has, matcher } from "./match";
import { arr, isObj, prodOf, reelText, runCheck, sceneSec, str, textSlots, type SafetyCheck } from "./types";

/**
 * Advice reels (MASTER rules 43, 55). A reel that explains a real financial, medical or legal mechanism:
 *  - shows a "not advice" card for at least 2 seconds (এটি পরামর্শ নয়), and a health reel ends with "see a
 *    doctor". Repair: the card is written as the closing title of the last scene that has room for it;
 *  - promises no returns, cures or doses, names no real ticker, bank or app, and is never made for children:
 *    these have no safe repair (the script itself is the problem), so they are flagged;
 *  - shows figures only from the script, with a source: a visual with a number and no source is flagged.
 * Clear fiction (tagged `fiction`: a nanobot cure in a sci-fi story) needs only a "fictional technology" card.
 */
export type AdviceTopic = keyof typeof ADVICE_TOPICS;
const TOPIC_MATCH = Object.fromEntries(Object.entries(ADVICE_TOPICS).map(([k, v]) => [k, matcher(v)])) as Record<AdviceTopic, ReturnType<typeof matcher>>;
const GENRE_WORDS: Record<AdviceTopic, RegExp> = {
  finance: /financ|money|invest|stock|crypto|অর্থ|টাকা|বিনিয়োগ|শেয়ার/iu,
  health: /health|medic|doctor|disease|স্বাস্থ্য|চিকিৎসা|রোগ|ডাক্তার/iu,
  legal: /legal|law|court|আইন|আদালত/iu,
};
const realMoney = matcher(BRANDS.filter((b) => b.kind === "bank" || b.kind === "app").flatMap((b) => b.terms));
const kids = matcher(AUDIENCE_CHILDREN);
const CARD = {
  bn: { advice: "এটি পরামর্শ নয়", doctor: "এটি পরামর্শ নয় · ডাক্তার দেখান", fiction: "কাল্পনিক প্রযুক্তি" },
  en: { advice: "This is not advice", doctor: "Not medical advice · see a doctor", fiction: "Fictional technology" },
};
const CARD_SEC = 2.5;

/** which advice topics a reel is about: tagged, named in its genre, or (in an explainer) said at least twice */
export function adviceTopics(tl: Parameters<typeof reelText>[0], tags: readonly string[] = []): AdviceTopic[] {
  const p = prodOf(tl);
  const explainer = str(p.format) !== "" && str(p.format) !== "story";
  // a story that has a doctor or some money in it advises nobody: only its genre counts, not a summary of what happens
  const genre = [...arr<string>(p.genre), ...(explainer ? [str(p.understood)] : [])].join(" ");
  const text = reelText(tl);
  return (Object.keys(ADVICE_TOPICS) as AdviceTopic[]).filter((k) => tags.includes(k) || GENRE_WORDS[k].test(genre) || (explainer && findAll(TOPIC_MATCH[k], text).length >= 2));
}

export const checkAdvice: SafetyCheck = (input) => runCheck("advice", input, (d) => {
  const tags = arr<string>(d.st?.tone?.tags);
  const topics = adviceTopics(d.tl, tags);
  if (!topics.length) return;
  const fiction = tags.includes("fiction");
  const lang = d.tl.language === "en" ? "en" : "bn";
  const want = fiction ? CARD[lang].fiction : topics.includes("health") ? CARD[lang].doctor : CARD[lang].advice;
  const words = (s: string) => s.normalize("NFC").toLowerCase();
  const shown = [
    ...d.tl.scenes.map((sc) => str(sc.onscreen)),
    ...arr<Record<string, unknown>>(d.st?.shots).map((sh) => str(isObj(sh?.title) ? sh.title.text : "")),
  ].map(words);
  const hasCard = shown.some((s) => s.includes(words(fiction ? CARD[lang].fiction : CARD[lang].advice)) || s.includes(words(CARD.bn.advice)) || s.includes(words(CARD.en.advice)) || (fiction && s.includes(words(CARD.bn.fiction))));
  if (!hasCard) {
    // the card goes on the LAST scene with no title of its own that lasts long enough, as a closing title
    const shots = d.st?.shots;
    let placed = false;
    if (Array.isArray(shots)) {
      for (let i = Math.min(shots.length, d.tl.scenes.length) - 1; i >= 0 && !placed; i--) {
        const sh = shots[i], sec = sceneSec(d.tl, i);
        if (!isObj(sh) || sh.title || str(d.tl.scenes[i]?.onscreen) || sec < CARD_SEC + 0.5) continue;
        sh.title = { t: Math.max(0, Math.round((1 - CARD_SEC / sec) * 100) / 100), text: want };
        d.fix("rule 43", `scene ${i + 1}`, `a ${topics.join("/")} reel: the card "${want}" closes the scene for ${CARD_SEC} s`);
        placed = true;
      }
    }
    if (!placed) d.warn("rule 43", "reel", `a ${topics.join("/")} reel needs the card "${want}" for at least 2 s and no scene has room for it`);
  }
  if (fiction) return;
  for (const slot of textSlots(d)) {
    const s = slot.get();
    if (PROMISES.some((re) => re.test(s))) d.warn("rule 43", slot.where, "promises a return, a cure or a dose: never");
    if (TICKER.test(s)) d.warn("rule 43", slot.where, "names a real ticker: use a made-up one");
    if (!slot.seen && has(realMoney, s)) d.warn("rule 43", slot.where, "names a real bank or money app in an advice reel");
  }
  const p = prodOf(d.tl);
  if (has(kids, `${str(p.audience)} ${str(d.tl.direction)}`)) d.warn("rule 43", "reel", "an advice reel is never made for children");
  d.tl.scenes.forEach((sc, i) => {
    const v = sc.visual;
    if (v && (v.value != null || arr(v.items).length || arr(v.points).length) && !str(v.source)) d.warn("rule 43", `scene ${i + 1}`, "a figure with no source: figures in an advice reel come from the script with a source line");
  });
});
