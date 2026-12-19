import { z } from "zod";
import type { Character, SceneTimeline } from "../../remotion/schema";
import { arr, num, str } from "./ask";
import type { Brief, BriefScene } from "./brief";
import { checkRoleUse, readRole } from "../../remotion/character/roles/roles";
import { readDelta } from "../../remotion/character/states/persistent";
import { readMotion } from "../../remotion/character/roles/motion";
import type { Staging, TonePreset } from "../../remotion/stage/types";
import { checkPossession } from "../../remotion/character/states/possession";
import { minorsOf } from "../../remotion/stage/contract";
import { toneAt } from "../../remotion/stage/tone";
import { eraAt } from "../../remotion/stage/eras";

/**
 * The Phase 3 kit in the studio (MASTER §6 items 22–26): people described so the look kit composes distinct,
 * script-true looks; roles and props in hands; bodies that touch, hold and carry each other; states that stay
 * (soaked, bandaged); possession and ageing where the story needs them.
 *
 * Same shape as kit.ts and kit2.ts: the Supervisor and the Director may write each field; code keeps only what the
 * script's own words support and fills in from those words when the AI wrote nothing; budgets per shot and per reel
 * keep every reel from turning into a carry or a fight in every shot. Nothing here throws.
 */

// ───────────── the Supervisor: who each person is to look at ─────────────
export const AGE_WORDS = ["child", "teen", "young", "adult", "middle", "old"] as const;
export const PeopleSchema = { people: arr(z.object({ id: str(24), looks: str(240), job: str(40), era: str(24), culture: str(24), age: str(12) }), 8) };
export type PersonRaw = { id?: string; looks?: string; job?: string; era?: string; culture?: string; age?: string };

export const PEOPLE_PROMPT = `"people": one per person in the cast list (not creatures): { id, looks, job, era, culture, age }.
  looks: 8 to 25 English words: how THIS person looks in THIS story, so two people never look alike: build (thin, stout, tall, small), clothes (lungi and vest, saree, panjabi, salwar kameez with orna, school uniform, hijab, burqa, office shirt, plain police uniform ...), hair, beard or moustache, glasses, anything always carried. Religious dress or marks only when the script says so.
  job: their work or role in 1 to 3 words when the script gives one (tea seller, rickshaw puller, teacher, farmer, fisherman, vendor, police officer, doctor, student, Baul singer, grandmother ...), else "".
  era: when they live: "" for today, or 1971, 1990s, 1800s, medieval, future ... (only what the script says).
  culture: bd for Bangladesh (the default), or the country or region the script names.
  age: child | teen | young | adult | middle | old.
  Never copy a real person, a film, a show, a channel or a game character: describe a new person.`;

/** what the look kit reads about one person: the Supervisor's description first, then the cast list's own words */
export function personText(c: Character, p: PersonRaw | undefined, brief: Brief, t: SceneTimeline): string {
  const role = t.production?.cast?.find((x) => x.id === c.id);
  const r = brief.roster.find((x) => x.id === c.id);
  const parts = [p?.looks, p?.job, p?.culture && p.culture !== "bd" ? `from ${p.culture}` : "", p?.era ? `in ${p.era}` : "", c.name, r?.role || role?.role, role?.personality, r?.relation, c.look];
  return parts.filter((x) => typeof x === "string" && x.trim()).join(". ").slice(0, 700);
}
/** the reel's era: what most people's era says (the look kit dresses everybody for it) */
export function eraOfPeople(people: readonly PersonRaw[] | undefined): string | undefined {
  const n = new Map<string, number>();
  for (const p of people ?? []) { const e = (p.era ?? "").trim().toLowerCase(); if (e && e !== "now" && e !== "today") n.set(e, (n.get(e) ?? 0) + 1); }
  return [...n].sort((a, b) => b[1] - a[1])[0]?.[0];
}
/** the person's age band, as the Supervisor said it */
export const ageOfPerson = (p: PersonRaw | undefined) => (AGE_WORDS as readonly string[]).includes((p?.age ?? "").trim().toLowerCase()) ? p!.age!.trim().toLowerCase() : undefined;

/**
 * The role a person plays (roles/table.ts id) from the Supervisor's job, else the roster's own role words. The
 * respect rules apply: a child in an adult role plays a student, a role that needs a reviewed pack is left out.
 */
export function roleFor(c: Character, p: PersonRaw | undefined, brief: Brief, preset?: TonePreset): string | undefined {
  try {
    const r = brief.roster.find((x) => x.id === c.id);
    const role = readRole(p?.job) ?? readRole(r?.role);
    if (!role) return undefined;
    const chk = checkRoleUse(role, { minor: c.age === "child", tone: preset });
    return chk.ok && chk.role ? chk.role.id : chk.role?.id;
  } catch { return undefined; }
}

// ───────────── the Director: binds, fights, states, roles, possession, age ─────────────
export const KIT3_PROMPT = `- binds: ONLY when people touch, hold or carry each other (or one thing together) in this scene; at most 2: [{ at, d (how long, 0.1 to 1), kind, who: [ids], on }].
  kind: hold (holding hands: on the other person; a pat: on "<id>.shoulder"; an arm round them: on "<id>.waist") | lead (pulls them along by the hand) | push | pull | lean (head on a shoulder) | carry_person (carrying a person: grapple shoulder_ride | piggyback | hug_lift | cradle_carry | fireman_carry) | ride (sitting on someone: on "<id>.lap" or "<id>.back"; riding an animal: on "<horse or elephant id>", sat astride its back) | carry | lift | tug (both on one thing: on a piece id, win: who wins).
  A father with his son on his shoulders: { kind: "carry_person", who: ["father"], on: "son", grapple: "shoulder_ride" }. A child never carries a grown-up.
- combat: ONLY for a scuffle or fight THE SHOT shows, never with a child and never in a gentle story: { at, d, fighters: [a, b], beats: [{ by, move: shove | grab | wrestle | grapple, grapple: { kind: throw | slam | tackle | pin | lift } }] }, at most 4 beats. No weapons, no blood.
- On an actors entry, only when the script says so:
  state: a change to the body that STAYS until undone: wet (soaked, fell in water), muddy, torn, bandaged, tired, limp, holud (gaye holud turmeric), stained, holding:<thing>; "dry" or "-wet" takes it away.
  do: "signature" when someone with a job does their trademark work on screen (the tea seller pours from a height, the rickshaw puller pedals, the teacher writes on the board).
  hold: also any prop in a hand: umbrella, kettle, broom, basket, ektara, whistle, register, net, sickle, ladle, mic, lamp ...
  controlledBy: a ghost or spirit's id that takes over this person's body (possession: a spooky story only, never a child).
  age: a number of years, when the story jumps in time or someone grows up or old in front of us.`;

const loose = z.unknown().optional();
/** the Director's shot fields read by kit3 (passed through as written; shotKit3 checks them) */
export const Kit3ShotSchema = { binds: loose, combat: loose };
/** the Director's extra actor fields (passed through to the stage validator, which reads and checks them) */
export const Kit3ActorSchema = { state: loose, do: str(24), controlledBy: str(24), age: num, limits: str(16) };
export type Kit3ShotRaw = { binds?: unknown; combat?: unknown };

// words the script uses for each thing, English and Bangla
const W = {
  holdHands: /\bhold(?:s|ing)? hands?\b|hand in hand|takes? (?:his|her|their) hand|হাত ধর|হাতে হাত/i,
  shoulders: /\bon(?:to)? (?:his|her|their|my) shoulders|shoulder ride|কাঁধে (?:তুল|চড়|বস)/i,
  piggyback: /piggy ?back|on (?:his|her) back|পিঠে (?:তুল|চড়)/i,
  // astride an animal: the rider sits on its back (mount.ts), never on a person's shoulders
  mount: /\b(?:rid(?:es|ing|e)|mounts?|astride|sits? on)\b.{0,20}\b(?:horse|pony|elephant|buffalo|cow|ox|camel|donkey|mule)\b|\bon (?:horse|elephant|camel)back\b|ঘোড়ায় (?:চড়|চেপে|বস)|হাতির পিঠে|মহিষের পিঠে|গরুর পিঠে|উটের পিঠে|গাধার পিঠে/i,
  lap: /on (?:his|her|grand\w*'s|mother's|father's) lap|in (?:his|her) lap|কোলে (?:বস|নি|তুল)/i,
  carry: /\bcarr(?:y|ies|ied|ying) (?:him|her|the child|the boy|the girl|the baby)|picks? (?:him|her) up|lifts? (?:him|her) up|কোলে তুলে|তুলে নি/i,
  pat: /\bpats? (?:him|her|his|her)?.{0,12}(?:shoulder|back)|পিঠ চাপড়|কাঁধে হাত/i,
  // a person pushed, not a thing pushed into somebody's hands ("pushes his umbrella into Roni's hands")
  push: /\b(?:[Pp]ush(?:es|ed)?|[Ss]hove[sd]?) (?:him|her|them)\b(?! (?:the |his |her )?(?:hand|umbrella|cup|bag))|\b(?:[Pp]ush(?:es|ed)?|[Ss]hove[sd]?) [A-Z]\w+ (?:away|back|aside|over|down|out)\b|ধাক্কা (?:দেয়|দিল|দিলো)/,
  pull: /\bpull(?:s|ed)? (?:him|her) (?:along|away|out)|drags? (?:him|her)|টেনে (?:নিয়ে|আন)/i,
  hug: /\bhug(?:s|ged)?\b|embrace[sd]?|জড়িয়ে ধর/i,
  // close together under one umbrella, or an arm round somebody: side by side, one arm round the other
  share: /\bunder (?:one|the same|a single|the|his|her|their) (?:big |black |red |small )?umbrella|shar(?:e|es|ed|ing) (?:the|his|her|an|one|their) umbrella|\barms? (?:around|round) (?:\w+'s |his |her )?(?:shoulders?|waist|back)|এক ছাতার নিচে|একই ছাতা/i,
  fight: /\b(?:fight(?:s|ing)?|wrestl\w*|scuffle\w*|brawl\w*|grapple\w*)\b|মারামারি|ধস্তাধস্তি|কুস্তি/i,
  throwPerson: /\bthrows? (?:him|her) (?:down|over|to the ground)|আছাড় (?:দেয়|দিল)/i,
};
const STATE_WORDS: [RegExp, string][] = [
  [/\b(?:soaked|drenched|gets? wet|got wet|wet through|falls? (?:in|into) the (?:water|pond|river|puddle|lake))\b|ভিজে (?:গেল|যায়|একাকার)|ভিজল|পুকুরে পড়/i, "wet"],
  [/\b(?:covered in mud|muddy|in the mud)\b|কাদায় (?:মাখা|পড়)|কাদা মেখে/i, "muddy"],
  // torn CLOTHES, never a torn umbrella, a torn letter or a torn poster
  [/\b(?:tears? (?:his|her|their) (?:shirt|clothes|sleeve|kurta|panjabi|lungi|dress|trousers)|(?:torn|ripped|tattered) (?:shirt|clothes|sleeve|kurta|panjabi|lungi|dress|trousers|saree|frock|uniform)|(?:shirt|clothes|sleeve|kurta|panjabi|lungi|dress|trousers|saree|frock|uniform)s? (?:is |are |gets? |got )?(?:torn|ripped))\b|(?:জামা|শার্ট|পাঞ্জাবি|লুঙ্গি|শাড়ি)(?:টা)? ছিঁড়ে (?:গেল|যায়)|ছেঁড়া (?:জামা|শার্ট|পাঞ্জাবি|লুঙ্গি|শাড়ি)/i, "torn"],
  [/\b(?:bandage[sd]?|plaster on)\b|ব্যান্ডেজ/i, "bandaged"],
  [/\b(?:exhausted|worn out|too tired|out of breath)\b|ক্লান্ত|হাঁপিয়ে/i, "tired"],
  [/\b(?:limps?|limping)\b|খুঁড়িয়ে|খোঁড়া/i, "limp"],
  [/gaye holud|turmeric|গায়ে হলুদ|হলুদ মাখ/i, "holud"],
  [/\b(?:dries? off|changed into dry|dry clothes)\b|শুকিয়ে/i, "dry"],
];
/** a person at work in the shot's words: pedalling, pouring, rowing, sweeping, writing, mending, selling, cooking… */
const WORK_WORDS = /\b(?:pedal\w*|pours?|pouring|rows?|rowing|sweeps?|sweeping|writes?|writing|hammers?|mends?|fixes|fixing|repairs?|sells?|selling|calls? out|hawks?|cooks?|cooking|stirs?|sews?|sewing|ploughs?|casts? (?:the|a|his) net|plays? (?:the|his|her)|sings?|singing|works?|working|serves?|serving|cuts?|measures?|salutes?|marches?|delivers?|teaches|teaching|examines?|checks? (?:the|his|her) pulse|shoots?|photographs?|films?|preaches|prays?|harvests?|drums?|carries (?:the|a) (?:load|basket|trunk))\b|প্যাডেল|ঢাল|বৈঠা|ঝাড়ু|লেখ|হাতুড়ি|বিক্রি|হাঁক|রান্না|নাড়|সেলাই|চাষ|জাল|বাজা|গান গা|কাজ কর|পরিবেশন|কাট|মাপ|স্যালুট|পড়া(?:চ্ছ|য়)|ফসল|ঢোল|বোঝা/i;
const POSSESS = /\b(?:possess(?:es|ed)?|takes? over (?:his|her) body)\b|ভর (?:করে|করল|করেছে)|আছর|ভূতে (?:ধরে|ধরেছে|পেয়েছে)|জ্বিনে ধর/i;

export type Kit3Budget = { binds: number; fights: number; states: number; does: Set<string> };
export type Kit3In = {
  index: number;
  /** what is SEEN, and a narrator's words */
  words: string;
  raw?: Kit3ShotRaw;
  scene?: BriefScene;
  /** people (not creatures) in the cast */
  people: Set<string>;
  /** designed things that act (a ghost, a jinn) */
  alive: Set<string>;
  minors: Set<string>;
  tone?: TonePreset;
  /** who has a role */
  roles: Map<string, string>;
  /** actor entries the Director already wrote for this shot */
  actors: Record<string, unknown>[];
  budget: Kit3Budget;
};
export type Kit3Out = { binds?: Record<string, unknown>[]; combat?: Record<string, unknown>; actors: Record<string, unknown>[]; notes: string[] };

const objs = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v : v && typeof v === "object" ? [v] : []).filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x));
const idOf = (v: unknown) => (typeof v === "string" ? v.trim().toLowerCase().split(".")[0] : "");

/**
 * Phase 3 for one shot. Binds and a fight are kept only when the shot's words show bodies touching or fighting (and
 * a fight never with a child or in a gentle reel); code writes them from the words when the Director wrote none.
 * States, a role's signature action and possession are added as actor entries, from the words, when the Director
 * did not write them. Reel budgets: at most 6 shots with binds, 2 with a fight, 6 state changes.
 */
export function shotKit3(k: Kit3In): Kit3Out {
  const out: Kit3Out = { actors: [], notes: [] };
  try {
    const words = k.words ?? "";
    const present = (k.scene?.present ?? []).map((w) => w.toLowerCase()).filter((w) => k.people.has(w));
    const lead = k.scene?.speaker && present.includes(k.scene.speaker) ? k.scene.speaker : present[0];
    const other = present.find((w) => w !== lead);
    const touches = Object.values(W).some((re) => re.test(words));
    const gentle = k.tone === "gentle" || k.tone === "solemn" || k.tone === "heroic_solemn";
    // ── binds ──
    if (k.budget.binds < 6) {
      const given = objs(k.raw?.binds).filter((b) => { const who = (Array.isArray(b.who) ? b.who : [b.who]).map(idOf); return who.some((w) => k.people.has(w)) && (k.people.has(idOf(b.on)) || typeof b.on === "string"); }).slice(0, 2);
      let binds = touches ? given : [];
      // riding an animal in the shot: the lead (or whoever is named) sits on its back
      const animal = (k.scene?.present ?? []).map((w) => w.toLowerCase()).find((w) => !k.people.has(w) && /horse|pony|elephant|buffalo|cow|ox|camel|donkey|mule|ghora|hati|mohish|goru/.test(w));
      if (!binds.length && lead && animal && W.mount.test(words)) binds = [{ kind: "ride", who: [lead], on: animal, at: 0.05, d: 0.9 }];
      if (!binds.length && lead && other) {
        // under one umbrella: whoever holds it in this shot keeps that hand; the other one's arm goes round them
        const held = k.actors.find((a) => typeof a.hold === "string" && /umbrella|ছাতা/i.test(a.hold) && present.includes(idOf(a.who)));
        const holder = held ? idOf(held.who) : lead;
        binds = W.share.test(words) && !W.shoulders.test(words) && !W.carry.test(words) ? [{ kind: "hold", who: [holder === lead ? other : lead], on: `${holder}.waist`, at: 0.1, d: 0.85 }] : bindsFromWords(words, lead, other, k.minors);
      }
      // rule 22: a grown-up never pushes, pulls or drags a child (a carry, a held hand, a pat are kind and stay)
      binds = binds.filter((b) => { const on = idOf(b.on); const who = (Array.isArray(b.who) ? b.who : [b.who]).map(idOf); return !((b.kind === "push" || b.kind === "pull" || b.kind === "tug") && k.minors.has(on) && who.some((w) => !k.minors.has(w))); });
      if (binds.length) { out.binds = binds; k.budget.binds++; }
    }
    // ── a fight ──
    if (k.budget.fights < 2 && !gentle && present.length >= 2 && !present.some((w) => k.minors.has(w)) && (W.fight.test(words) || W.throwPerson.test(words))) {
      const cb = objs(k.raw?.combat)[0];
      const fighters = cb && Array.isArray(cb.fighters) ? cb.fighters.map(idOf).filter((w) => present.includes(w)) : [];
      if (cb && fighters.length >= 2) out.combat = cb;
      else if (lead && other) out.combat = { at: 0.3, d: 0.6, fighters: [lead, other], beats: [{ by: lead, move: "shove" }, { by: other, move: "grab" }, { by: lead, move: "wrestle" }, ...(W.throwPerson.test(words) ? [{ by: lead, move: "grapple", grapple: { kind: "throw" } }] : [])] };
      if (out.combat) k.budget.fights++;
    }
    // ── states the words name, on whoever the line is about ──
    const wrote = (who: string, f: string) => k.actors.some((a) => idOf(a.who) === who && a[f] !== undefined && a[f] !== null && a[f] !== "");
    // …on the person the sentence with the word is about: "the dadi is soaked" wets the dadi, not the puller beside her
    if (lead && k.budget.states < 6) {
      const sentences = words.match(/[^.!?।\n]+[.!?।]*/g) ?? [words];
      const per = new Map<string, string[]>();
      for (const [re, st] of STATE_WORDS) for (const sn of sentences) {
        if (!re.test(sn)) continue;
        const at = sn.search(re);
        const named = present.map((w) => ({ w, i: sn.toLowerCase().search(new RegExp(`\\b${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[-_]+/g, "[ _-]?")}`)) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
        const by = named.filter((x) => x.i <= at).pop()?.w ?? named[0]?.w ?? lead;
        if (k.minors.has(by) && (st === "limp" || st === "black_eye")) continue;
        if (!readDelta(st) || wrote(by, "state")) continue;
        per.set(by, [...new Set([...(per.get(by) ?? []), st])].slice(0, 2));
        break;
      }
      for (const [who, st] of per) { if (k.budget.states >= 6) break; out.actors.push({ who, at: 0.55, state: st.join(",") }); k.budget.states++; }
    }
    // ── a person with a job shows it the first time they are the one the line is about ──
    // (only where the shot shows the work: an argument on a bus is no moment for a student's signature)
    if (lead && k.roles.has(lead) && !k.budget.does.has(lead) && (WORK_WORDS.test(words) || new RegExp(`\\b${k.roles.get(lead)!.replace(/[_-]+/g, " ")}`, "i").test(words)) && !wrote(lead, "do") && !(k.actors.some((a) => idOf(a.who) === lead && a.walk))) {
      out.actors.push({ who: lead, at: 0.25, do: "signature" });
      k.budget.does.add(lead);
    }
    // ── possession: a spirit in the cast takes over a grown-up the words say it takes ──
    const spirit = [...k.alive].find((x) => (k.scene?.present ?? []).includes(x));
    if (spirit && POSSESS.test(words) && !gentle) {
      const host = present.find((w) => !k.minors.has(w));
      if (host && !wrote(host, "controlledBy")) out.actors.push({ who: host, at: 0.3, controlledBy: spirit });
    }
    // the Director's own `do` must be a motion the engine knows
    for (const a of k.actors) if (typeof a.do === "string" && a.do !== "signature" && !readMotion(a.do)) { out.notes.push(`scene ${k.index + 1}: unknown action "${a.do}" became the signature`); a.do = "signature"; }
  } catch { /* the shot keeps what it had */ }
  return out;
}

/** binds read from the shot's words: who holds, pats, pushes or carries whom */
function bindsFromWords(words: string, a: string, b: string, minors: Set<string>): Record<string, unknown>[] {
  // a carry goes from the grown-up to the child; two grown-ups: the lead carries
  const [carrier, rider] = minors.has(a) && !minors.has(b) ? [b, a] : [a, b];
  if (W.shoulders.test(words) && !minors.has(carrier)) return [{ kind: "carry_person", who: [carrier], on: rider, grapple: "shoulder_ride", at: 0.25, d: 0.65 }];
  if (W.piggyback.test(words) && !minors.has(carrier)) return [{ kind: "carry_person", who: [carrier], on: rider, grapple: "piggyback", at: 0.25, d: 0.65 }];
  if (W.lap.test(words)) return [{ kind: "ride", who: [rider], on: `${carrier}.lap`, at: 0.2, d: 0.7 }];
  if (W.carry.test(words) && !minors.has(carrier)) return [{ kind: "carry_person", who: [carrier], on: rider, grapple: minors.has(rider) ? "hug_lift" : "cradle_carry", at: 0.3, d: 0.6 }];
  if (W.hug.test(words)) return [{ kind: "hold", who: [a], on: `${b}.waist`, at: 0.3, d: 0.5 }];
  // the one who holds the umbrella keeps a hand free: the other's arm goes round them, the whole shot long
  if (W.share.test(words)) return [{ kind: "hold", who: [b], on: `${a}.waist`, at: 0.1, d: 0.85 }];
  if (W.pat.test(words)) return [{ kind: "hold", who: [a], on: `${b}.shoulder`, at: 0.35, d: 0.4 }];
  if (W.pull.test(words)) return [{ kind: "pull", who: [a], on: b, at: 0.3, d: 0.5 }];
  if (W.push.test(words)) return [{ kind: "push", who: [a], on: b, at: 0.4, d: 0.3 }];
  if (W.holdHands.test(words)) return [{ kind: "hold", who: [a], on: b, at: 0.2, d: 0.7 }];
  return [];
}

/**
 * The finished staging, checked once more for possession (rule 35: never a child, at most two per shot, no spirit in
 * a gentle or grave shot). Returns the staging (the same object when nothing changed) and the notes.
 */
export function checkStaging3(staging: Staging, t: SceneTimeline): { staging: Staging; notes: string[] } {
  try {
    const minors = minorsOf(t.characters, staging.cast);
    const out = checkPossession(staging, { minors, toneOf: (i) => (staging.tone ? toneAt(staging.tone, i, eraAt(staging.eras, i).era) : null) });
    return { staging: frameCarries(out.staging), notes: out.notes };
  } catch { return { staging, notes: [] }; }
}

/**
 * A camera close on somebody who is being carried shows a child hanging in the air, the father under her out of
 * the frame. In a shot with a carry, a framing on the one carried goes to the carrier instead, no closer than
 * medium, so the two are seen together. Pure; the same staging when no shot carries anybody.
 */
export function frameCarries(staging: Staging): Staging {
  try {
    let changed = false;
    const shots = (staging.shots ?? []).map((sh) => {
      const binds = Array.isArray(sh.binds) ? sh.binds : [];
      const carried = new Map<string, string>();
      for (const b of binds) {
        const r = b as unknown as Record<string, unknown>;
        const who = (Array.isArray(r.who) ? r.who : [r.who]).filter((x): x is string => typeof x === "string").map((x) => x.toLowerCase());
        const on = typeof r.on === "string" ? r.on.split(".")[0].toLowerCase() : "";
        if (!who.length || !on) continue;
        if (r.kind === "carry_person" || r.kind === "carry" || r.kind === "lift") carried.set(on, who[0]);
        else if (r.kind === "ride") carried.set(who[0], on);
      }
      if (!carried.size || !Array.isArray(sh.cam)) return sh;
      const cam = sh.cam.map((k) => {
        const on = typeof k.on === "string" ? k.on.toLowerCase() : "";
        const carrier = carried.get(on);
        if (!carrier) return k;
        changed = true;
        const size = k.size === "close" || k.size === "insert" ? "medium" : k.size;
        return { ...k, on: carrier, ...(size ? { size } : {}) };
      });
      return { ...sh, cam };
    });
    return changed ? { ...staging, shots } as Staging : staging;
  } catch { return staging; }
}
