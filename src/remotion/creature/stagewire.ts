import type { Thing } from "../schema";
import { creatureFor, headPhrase, matchCreature } from "./plan";
import { gaitFor } from "./pose";
import type { CreaturePlan } from "./types";

/**
 * The creature kit wired into the stages and the studio (MASTER item 34). A designed thing may carry `creature`
 * (schema.ts ThingSchema): the words it was named by and its seed. The 2D stage then draws it with the creature
 * rigs in its art style instead of the thing's flat parts; the 3D styles draw it from its recipe. A thing without the field is untouched.
 *
 * Everything here is pure and never throws; a plan is cached by everything that chooses it, so asking every frame
 * costs a map lookup.
 */

/** a grown-up standing on the 2D stage is about this many rig units tall (play.ts draws a thing of height 1 at 600 px) */
export const PERSON_RIG = 600;

/** what the shot's tone and cast say about how a creature may look (ghosts get eerier with a tense tone, never with a child on screen) */
export type CreatureMoodCtx = { tone?: string; intensity?: number; minor?: boolean; era?: string | number };

const cache = new Map<string, CreaturePlan>();

/** the creature plan a thing stands for in an art style, or null (not a kit creature, or one the kit only stands in for) */
export function creaturePlanOfThing(th: Pick<Thing, "id" | "creature"> | undefined | null, style: string, ctx: CreatureMoodCtx = {}): CreaturePlan | null {
  try {
    const ref = th?.creature;
    if (!ref || typeof ref.words !== "string" || !ref.words.trim()) return null;
    const key = `${ref.words}|${ref.seed}|${style}|${ref.tint ?? ""}|${ref.size ?? ""}|${ref.gait ?? ""}|${ctx.tone ?? ""}|${ctx.intensity ?? ""}|${ctx.minor ? 1 : 0}|${ctx.era ?? ""}`;
    const hit = cache.get(key);
    if (hit) return hit;
    const plan = creatureFor(ref.words, {
      seed: ref.seed, style,
      ...(ctx.tone ? { tone: ctx.tone } : {}), ...(typeof ctx.intensity === "number" ? { intensity: ctx.intensity } : {}),
      ...(ctx.minor ? { minor: true } : {}), ...(ctx.era !== undefined ? { era: ctx.era } : {}),
      ...(ref.tint ? { tint: ref.tint } : {}), ...(ref.size !== undefined ? { size: ref.size } : {}), ...(ref.gait ? { gait: ref.gait } : {}),
    });
    // the kit's fallback critter is not what the thing is: the designed parts are truer to the script
    if (!plan || plan.matched === "fallback") return null;
    if (cache.size > 400) cache.clear();
    cache.set(key, plan);
    return plan;
  } catch { return null; }
}

/** how much to scale a plan so it stands `px` stage pixels tall (its rest height), never absurdly small or large */
export function creatureScaleFor(plan: Pick<CreaturePlan, "h" | "w">, px: number): number {
  const h = Math.max(20, Number.isFinite(plan.h) ? plan.h : 200);
  const k = (Number.isFinite(px) && px > 0 ? px : 300) / h;
  return Math.max(0.05, Math.min(4, k));
}

/** the gait for an actor-creature this frame: walking walks (or flies or swims, as the species moves), else its own rest gait */
export function creatureGaitNow(plan: CreaturePlan, o: { walking?: boolean; lifted?: boolean; asked?: string }): string {
  try {
    if (o.walking) {
      for (const g of ["walk", "flap", "swim", "slither", "crawl", "buzz", "hover", "float", "roll", "hop"]) if (plan.gaits.includes(g as CreaturePlan["gait"])) return g;
    }
    if (o.lifted) for (const g of ["flap", "glide", "buzz", "hover", "float"]) if (plan.gaits.includes(g as CreaturePlan["gait"])) return g;
    return gaitFor(plan, o.asked ?? plan.gait);
  } catch { return plan.gait; }
}

/** words that name a being the kit never draws (faith-marked or divine): left to the designer and the review */
const SACRED = /\b(jinn|djinn|genie|angel|deity|god|goddess|devil|demon|prophet|saint|pir)\b|জ্বীন|জিন(?!িস)|ফেরেশতা|দেবতা|দেবী|ঠাকুর|শয়তান|পীর/i;

const OBJECT = /\b(store|shop|stall|market|basket|plate|bowl|pot|pan|bag|box|net|jar|tray|bucket|crate|cage|curry|fry|meat|skin|feather|egg|picture|photo|poster|painting|toy|doll|statue|figurine|kite|balloon|mask|costume|logo|sign|stamp|print|pattern)s?\b|ঝুড়ি|থালা|বাটি|হাঁড়ি|ব্যাগ|জাল|বালতি|খাঁচা|তরকারি|ভাজা|মাংস|ছবি|পুতুল|মূর্তি|ঘুড়ি|মুখোশ/i;
/**
 * a person named by the phrase's head ("a little girl who leads the cow away", "মীনা: ছোট মেয়ে, গরু নিয়ে যায়"): a
 * person is never drawn as the animal they are with. (A possessive is not the head: "the boy's goat" is a goat.)
 */
const PERSON = /\b(girl|boy|man|woman|men|women|child|children|kid|kids|person|people|lady|gentleman|farmer|boatman|fisherman|villager|grandfather|grandmother|grandpa|grandma|uncle|aunt|mother|father|son|daughter|brother|sister|teacher|student|player|raider|king|queen|prince|princess|governor|minister|scribe|soldier|guard|merchant|seller|vendor|cowherd|herder|shepherd|collector|niece|nephew)\b(?!'s)|মেয়ে|ছেলে|লোক|মানুষ|মহিলা|শিশু|বালক|বালিকা|কৃষক|মাঝি|জেলে|রাখাল|দাদা|দাদি|নানা|নানি|চাচা|চাচি|মামা|খালা|ফুপু|বাবা|মা(?![ছংঠ])|ভাই|বোন|রাজা|রানি|খেলোয়াড়/i;

/**
 * What a living thing may be called by: the head of its words ("a crow on the cow's back" is a crow), its head after a
 * colon, its id. Null for a sacred being, an object that holds or shows an animal, a person who is with one.
 */
export function namesOfLiving(t: Pick<Thing, "id" | "what">): { words: string; tries: string[] } | null {
  const said = `${t.what ?? ""}`.trim();
  // "a fox lady", "a crow uncle" of a fable is the animal: only its sex or its age is said
  const words = (said || t.id.replace(/[-_]+/g, " ")).slice(0, 120).replace(/\b([a-z]+) (lady|gentleman|mother|father|grandmother|grandfather|grandma|grandpa|uncle|aunt|king|queen|prince|princess)\b/gi, (all, a: string) => (matchCreature(a).how === "none" ? all : a));
  if (SACRED.test(`${t.id} ${words}`)) return null;
  // an object that holds or shows an animal is still an object (a basket of hilsa, a fish curry, a goat statue)
  if (OBJECT.test(words.split(/\bwith\b|\bwearing\b|\bcarrying\b|,/i)[0])) return null;
  // a person who is with an animal is a person: the designer draws them, never the kit's cow
  const head = headPhrase(words);
  if (PERSON.test(head) || PERSON.test(t.id.replace(/[-_]+/g, " "))) return null;
  // the phrase's head, or its head after a colon ("Moti: the family's old cow"), or the id
  const tries = [head, headPhrase(words.split(/[:,—-]/).slice(1).join(" ")), t.id.replace(/[-_]+/g, " ")].map((w) => w.trim()).filter(Boolean);
  return { words, tries };
}

/**
 * For the studio: the creature field a living thing gets from its own words (id, what it is, its look), or null when
 * the kit has nothing that is it (an alien, a jinn, a made-up monster: the AI designer draws those). `height` is the
 * species' own size against a grown-up, for the thing's `height`. Pure.
 */
export function kitCreatureOf(t: Pick<Thing, "id" | "what"> & { look?: string | null }, seed: number): { creature: NonNullable<Thing["creature"]>; height: number; plan: CreaturePlan["plan"]; id: string } | null {
  try {
    const named = namesOfLiving(t); if (!named) return null; const { words, tries } = named;
    let hit = tries.find((w) => matchCreature(w).how !== "none");
    if (!hit) return null;
    // a trait said after the head picks the kind within the same body plan ("a ghost with a long bendy neck" is the
    // long-necked tree ghost); a different animal mentioned later ("a crow on the cow's back") does not
    try {
      const a = creatureFor(hit, { seed }), b = matchCreature(words);
      if (b.id && b.id !== a.id && hit !== words) { const full = creatureFor(words, { seed }); if (full.plan === a.plan && full.matched !== "fallback") hit = words; }
    } catch { /* keep the head */ }
    const plan = creatureFor(hit, { seed });
    if (plan.matched === "fallback") return null;
    const height = Math.round(Math.max(0.12, Math.min(1.3, plan.h / PERSON_RIG)) * 100) / 100;
    return { creature: { words: hit.slice(0, 120), seed: seed >>> 0 }, height, plan: plan.plan, id: plan.id };
  } catch { return null; }
}
