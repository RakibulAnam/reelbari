import { z } from "zod";
import {
  BOTTOMS,
  CharacterSchema,
  EXTRAS,
  HAIRS,
  PART_ROLES,
  PlaceSchema,
  PLACES,
  ProductionSchema,
  PROP_KINDS,
  SOUND_FILTERS,
  SOUND_SOURCES,
  SoundLayerSchema,
  TEMPLATE_IDS,
  StoryWorldSchema,
  TEMPLATE_INFO,
  THING_MOTIONS,
  THING_SHAPES,
  ThemeSchema,
  ThingSchema,
  TIMES,
  TOPS,
  type TemplateId,
} from "../../remotion/schema";
import { knows, PLACE_VOCAB } from "../../remotion/vocab";
import { ANALYSIS_CRAFT, COMIC_ENGINES, GENRES, KEEP_WORDS_CRAFT } from "./craft";
import { CONTRACT } from "./contract";
import { COUNTRIES, countryIn, homely, worldLine, worldOf, type StoryWorld } from "../world";
import { budgetBrief, guessMode, lengthBudget, MODES, readInput, SPOKEN_WPS, wpsOf, type Budget, type InputAs, type Mode } from "./plan";

/**
 * The analysis: the first AI call. It reads whatever the user wrote (one line, a feeling, an outline or a whole
 * script) for the chosen art style and returns the production report the rest of the system builds from:
 * what the story is, who is in it and how they look and sound, the creatures, objects and places it needs
 * (designed in the open drawing grammar, never stock assets), and the sounds. The user only ever sees the
 * script; this report rides along hidden in the timeline.
 */

/** Styles that draw designed things (the four 2D kits on the shared stage, and the 3D worlds via parts). */
export const THING_STYLES = new Set<TemplateId>(TEMPLATE_IDS);

export const SetSchema = PlaceSchema.extend({ name: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 40) : v), z.string().min(1)) });
export const SoundDesignSchema = z.object({
  name: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 40) : v), z.string().min(1)),
  layers: z.preprocess((v) => (Array.isArray(v) ? v.slice(0, 4) : []), z.array(SoundLayerSchema)),
});

const arr = <T extends z.ZodTypeAny>(item: T, max: number) =>
  z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => x != null).slice(0, max) : []), z.array(z.unknown())).transform((xs) => xs.flatMap((x) => { const r = item.safeParse(x); return r.success ? [r.data as z.infer<T>] : []; }));

const short = (max: number) => z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, max) : ""), z.string());
/**
 * The writers' room: the idea developed before a line is written. Which comic engine the sketch runs on, the
 * twist the hook must not give away, the local details to use; for explainers the belief, the truth, the one
 * comparison and the takeaway. Empty when the analysis did not run (offline, rewrites): the writer then decides.
 */
export const RoomSchema = z.object({
  engine: short(40),
  premise: short(300),
  twist: short(300),
  callback: short(200),
  /** what the user said HAPPENS, in their order: each becomes a scene that shows it */
  events: z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, 8) : []), z.array(short(160))),
  details: z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, 5) : []), z.array(short(120))),
  believe: short(200),
  truth: short(240),
  comparison: short(240),
  takeaway: short(200),
});
export type Room = z.infer<typeof RoomSchema>;

const strs = (max: number, len: number) => z.preprocess((v) => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).slice(0, max) : []), z.array(short(len)));
/**
 * The plan: HOW this video is told, decided before a line is written. The mode (a narrator telling a story,
 * people talking in a sketch, a narrator explaining, one person ranting, or the user's own pasted script), why,
 * what a stranger must be told in the first two scenes, who has lines, and which of the user's events are shown
 * and which are only told. The model proposes it; settlePlan() below makes it consistent and fits it to the length.
 */
export const PlanSchema = z.object({
  mode: z.preprocess((v) => (typeof v === "string" && (MODES as readonly string[]).includes(v.trim()) ? v.trim() : ""), z.enum([...MODES, ""])),
  why: short(300),
  /** a narrator's voice is heard (always in a narrated story and an explainer) */
  narrator: z.preprocess((v) => v === true, z.boolean()),
  /** the narrator's person, tense and tone ("third person", "simple past", "dry, amused") */
  person: short(30),
  tense: short(30),
  tone: short(120),
  /** the set-up a stranger needs in scenes 1-2 */
  who: short(240),
  where: short(160),
  stake: short(240),
  /** ids of the characters who have lines */
  speakers: strs(6, 24),
  /** the user's events that get a scene of their own, and those folded into a narrator line */
  show: strs(8, 160),
  tell: strs(8, 160),
  /** a pasted script too long for the reel: its line numbers, least needed first */
  cut: z.preprocess((v) => (Array.isArray(v) ? v.map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 40) : []), z.array(z.number())),
});
export type Plan = z.infer<typeof PlanSchema>;

export const AnalysisSchema = z.object({
  plan: z.preprocess((v) => (v && typeof v === "object" ? v : {}), PlanSchema),
  /** what fits in the chosen length: set in code by settlePlan, never by the model */
  budget: z.custom<Budget>((v) => v == null || typeof v === "object").optional(),
  room: z.preprocess((v) => (v && typeof v === "object" ? v : {}), RoomSchema),
  /** English reels only: where the story plays, held to the user's own words by settlePlan (goes to script.world) */
  world: StoryWorldSchema.optional().catch(undefined),
  /** false only for text no video can be made from (noise, abuse, nothing to tell) */
  usable: z.preprocess((v) => v !== false, z.boolean()),
  /** one short question when the user's wish truly cannot be guessed; "" otherwise */
  question: z.preprocess((v) => (typeof v === "string" ? v.trim().slice(0, 200) : ""), z.string()),
  production: z.preprocess((v) => (v && typeof v === "object" ? v : {}), ProductionSchema),
  // a title that is a run of one character (a model stuck in a loop) is no title
  title: z.preprocess((v) => (typeof v === "string" && !/(.)\1{5,}/u.test(v) ? v.trim().slice(0, 100) : ""), z.string()),
  theme: z.preprocess((v) => (v && typeof v === "object" ? v : undefined), ThemeSchema.partial().optional()),
  characters: arr(CharacterSchema, 6),
  things: arr(ThingSchema, 12),
  sets: arr(SetSchema, 6),
  sounds: arr(SoundDesignSchema, 8),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

/**
 * Why a model's raw answer is not a reading of the request, or null when it is. The schema above forgives a lot
 * (every field has a default), so an empty or junk object would otherwise pass as "usable" with no story: the answer
 * must say `usable` in so many words and show it understood something (what it understood, or a logline) and give a
 * title or a plan. A rejected answer goes back to the model like invalid JSON.
 */
export function analysisAnswerProblem(raw: unknown): string | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return "the answer is not a JSON object";
  const o = raw as Record<string, unknown>;
  if (typeof o.usable !== "boolean") return "`usable` must be true or false";
  if (o.usable === false) return null;
  const prod = o.production && typeof o.production === "object" ? (o.production as Record<string, unknown>) : null;
  const said = (v: unknown) => typeof v === "string" && v.trim().length >= 8 && !/(.)\1{5,}/u.test(v);
  if (!prod || !(said(prod.understood) || said(prod.logline))) return "`production.understood` (or `production.logline`) must say what the video is";
  const hasTitle = typeof o.title === "string" && o.title.trim().length > 0 && !/(.)\1{5,}/u.test(o.title);
  const hasPlan = !!o.plan && typeof o.plan === "object" && Object.keys(o.plan as object).length > 0;
  if (!hasTitle && !hasPlan) return "a `title` or a `plan` is required";
  return null;
}

// ───────────── the prompt ─────────────

const GHOST_EXAMPLE = {
  id: "bride-ghost",
  what: "a sad village bride ghost in a pale sari, long hair over her face",
  height: 1.1,
  motion: "float",
  seeThrough: 0.2,
  glow: "#cfe8ff",
  voice: "a thin, cold woman's whisper, slow, with an echo",
  parts: [
    { shape: "ellipse", role: "glow", x: 50, y: 55, w: 84, h: 96, color: "#cfe8ff" },
    { shape: "rect", role: "arm", x: 27, y: 50, w: 8, h: 30, rot: 18, color: "#f1ece4" },
    { shape: "rect", role: "arm", x: 73, y: 50, w: 8, h: 30, rot: -18, color: "#f1ece4" },
    { shape: "sheet", role: "body", x: 50, y: 62, w: 50, h: 74, color: "#f1ece4" },
    { shape: "rect", role: "detail", x: 50, y: 52, w: 50, h: 4, color: "#b0302a" },
    { shape: "ellipse", role: "head", x: 50, y: 20, w: 26, h: 28, color: "#e9e4dc" },
    { shape: "round", role: "hair", x: 50, y: 30, w: 30, h: 44, color: "#1b1a22" },
    { shape: "ellipse", role: "eye", x: 45, y: 25, w: 4, h: 3, color: "#ff4d4d" },
    { shape: "ellipse", role: "eye", x: 55, y: 25, w: 4, h: 3, color: "#ff4d4d" },
  ],
};
const GOAT_EXAMPLE = {
  id: "goat", what: "a small brown village goat", height: 0.55, motion: "walk",
  parts: [
    { shape: "rect", role: "leg", x: 30, y: 86, w: 5, h: 26, color: "#6b4a30" },
    { shape: "rect", role: "leg", x: 40, y: 86, w: 5, h: 26, color: "#6b4a30" },
    { shape: "rect", role: "leg", x: 62, y: 86, w: 5, h: 26, color: "#6b4a30" },
    { shape: "rect", role: "leg", x: 72, y: 86, w: 5, h: 26, color: "#6b4a30" },
    { shape: "ellipse", role: "body", x: 50, y: 64, w: 60, h: 34, color: "#8a5f3c" },
    { shape: "triangle", role: "tail", x: 20, y: 54, w: 8, h: 12, rot: -40, color: "#8a5f3c" },
    { shape: "ellipse", role: "head", x: 82, y: 44, w: 22, h: 18, rot: 20, color: "#8a5f3c" },
    { shape: "triangle", role: "horn", x: 78, y: 30, w: 5, h: 12, rot: -20, color: "#e8dcc4" },
    { shape: "ellipse", role: "ear", x: 74, y: 40, w: 10, h: 5, rot: 30, color: "#6b4a30" },
    { shape: "ellipse", role: "eye", x: 86, y: 41, w: 3, h: 3, color: "#1b1a1a" },
  ],
};
const THUNDER_EXAMPLE = { name: "thunder far away", layers: [{ source: "noise", filter: "lowpass", cutoff: 180, attack: 0.05, decay: 2.6, volume: 0.9 }, { source: "noise", filter: "lowpass", cutoff: 900, attack: 0, decay: 0.35, volume: 0.5 }] };
const CREAK_EXAMPLE = { name: "door creak", layers: [{ source: "saw", from: 140, to: 260, filter: "bandpass", cutoff: 900, attack: 0.1, decay: 1.1, wobble: 18, depth: 0.5, volume: 0.5 }] };

export function analysisPrompt(template: TemplateId, language: "bn" | "en", budget: Budget = lengthBudget(30, CONTRACT[template].maxWords, language), /** the reel itself will be Bangla: the story is only written in English first */ retold = false): string {
  if (language === "en" && !retold) return inEnglish(promptOf(template, language, budget.wps ? budget : lengthBudget(budget.seconds, CONTRACT[template].maxWords, "en")));
  return promptOf(template, language, budget);
}

/** the prompt's examples from Bangladeshi life, as they read for an English reel: a model copies the world it is shown */
const ENGLISH: [string | RegExp, string][] = [
  ["a Bangla short-video studio", "an English short-video studio"], [`"শেষে সে জিতে যাবে", `, `"in the end she wins", `], [`("বস: …")`, `("Boss: …")`], ["গল্প, কাহিনি, একদিন, ঘটনা, ", ""],
  ["(জামাই শ্বশুরবাড়ি, বাজারে দরদাম, বস আর কর্মচারী, বাড়িওয়ালা ভাড়াটিয়া)", "(meeting the in-laws, a yard sale, a boss and an employee, a landlord and a tenant)"], [`"মজার ভিডিও"`, `"a funny video"`],
  ["কেন, কীভাবে, কী হয়, উপায়, টিপস, তথ্য, ইতিহাস, ", ""], [`"অফিসের বস আর কর্মচারী"`, `"a boss and an employee"`], ["(the mother-in-law overfeeds the son-in-law, the boss shouts, the child wants more salami)", "(the boss shouts, the date goes wrong, the kid breaks the vase)"],
  [`"এক টানেই তিনটা ঘুড়ি কাটলাম!"`, `"I beat all three of you in one go!"`], [`"মতিন চোর সেই রাতে ভুল বাড়িতে ঢুকেছিল।"`, `"That night, the burglar picked the wrong house."`], [`"ভয়ের কিছু"`, `"something scary"`], ["রফিক, বস, শিয়াল", "Marcus, the boss, the fox"],
  ["BBS, World Bank, Bangladesh Bank, WHO", "World Bank, WHO"], [/a real Bangladeshi daily pain \([^)]*\)/, "a real daily pain (a printer, a parking space, a group chat, a landlord)"], ["a haunted zamindar house, a launch deck", "a haunted mansion, a ship's deck"],
  ["a ghost, a jinn, a goat, a cat, a crow, a rickshaw,", "a ghost, a goat, a cat, a crow, a van,"], ["a sad village bride ghost in a pale sari", "a sad bride ghost in a pale dress"], ["a small brown village goat", "a small brown goat"],
];
function inEnglish(prompt: string): string {
  let t = ENGLISH.reduce((s, [a, b]) => s.replace(a, () => b), prompt);
  // whatever else is quoted in Bangla is an example for another language
  t = t.replace(/,?\s*(?:never the word )?["“][^"“”\n]*[\u0980-\u09ff][^"“”\n]*["”]/gu, "").replace(/\(\s*,\s*/g, "(").replace(/[\u0980-\u09ff]+(?:[\s,।]+[\u0980-\u09ff]+)*,?\s*/gu, "");
  return `${t}\n\n7) WORLD. \`world\`: where the story plays, from the user's OWN words only. \`country\`: one of ${Object.values(COUNTRIES).map((c) => `${c.id} (${c.name})`).join(", ")}; "xx" whenever the text names no country, town, money or institution of one: a person's name, job, skin or food is never a reason to choose a country. \`region\`: the town or region as the text writes it. \`setting\`: city, suburb, town, village, coast, wild or none. \`year\`: 2026 unless the text says another. \`means\`: the household's, poor, modest, middle or rich. \`season\` only when the text has one. Names, clothes, homes, streets and money follow that world, and with "xx" none of them points to a country. People have every skin tone and face; what somebody does, owns or is like never follows from their country, skin or name. Avoid the first names every AI story uses (Sarah, Emily, Emma, Jack, Tom, Max, Lily, Mike).`;
}

function promptOf(template: TemplateId, language: "bn" | "en", budget: Budget): string {
  const info = TEMPLATE_INFO[template];
  const c = CONTRACT[template];
  const lang = language === "bn" ? "Bangla (natural Bangladeshi colloquial-standard Bangla in বাংলা script)" : "English";
  const people = c.people === "designed";
  const things = THING_STYLES.has(template);
  return [
    `You are the story analyst and production designer of a Bangla short-video studio (Facebook Reels, TikTok, Shorts). Before anything is written or drawn, you read what the user typed and decide everything the video needs. You output ONLY JSON.`,
    `Art style: ${info.name}: ${info.description}. The video's language: ${lang}.`,
    `1) READ. The user may write one line, a feeling, an outline, or paste a finished script (often from ChatGPT). Decide \`production.input\`:\n- idea: a line, a topic or a wish.\n- outline: a description of what should happen, however long and detailed: third person, told from OUTSIDE the video ("a group of colleagues always plays football…", "শেষে সে জিতে যাবে", "there should be 5-6 characters", "make it funny"). Its sentences are NOT spoken; it must be WRITTEN into a script.\n- script: the actual words to be spoken: lines of dialogue with or without speaker labels ("বস: …"), scene headings, or a narration written the way it will be read aloud.\nThe test: could a voice actor read this text aloud exactly as it is, and that would be the video? Then it is a script. Does it talk ABOUT the video, its characters or what should happen? Then it is an outline. The CODE READING in the user message has already looked for speaker labels and scene headings: when it says script, it is a script. For a script set \`keepWords\` true and \`plan.mode\` pasted-script: its words are spoken as they are, only laid out into scenes. The user's script is theirs; a weak joke in it stays their joke. \`production.hook\` is its own first line, \`beats\` its own lines, the writers' room describes what is already there; invent nothing; design the characters its labels name, each character's \`name\` being the label exactly as the user wrote it. If the code reading says it runs longer than the reel, list in \`plan.cut\` the numbers of the lines to leave out, least needed first, so that what REMAINS still reads as a whole: every reply that stays still has the line it answers (cut an exchange together: a line and its reply), a narrator's scene-setting line can go when the dialogue makes the place clear, and the last line always stays.`,
    `1b) LENGTH. ${budgetBrief(budget)} Plan for exactly this: a ${budget.seconds}-second reel is not a shorter cut of a longer one.`,
    `1c) MODE. Decide HOW this video is told, in \`plan.mode\`, and say in \`plan.why\` which signals in the user's text decided it (one sentence):\n- narrated-story: the user tells or asks for a STORY: গল্প, কাহিনি, একদিন, ঘটনা, "story of"; a fable, folk tale or animals; a true incident; a third-person account of several things that happen (3 or more events); anything that spans more than one continuous conversation (days, before and after, two places); a group or crowd (more than 3 people); physical action somebody has to tell (a game, a chase, an accident, a contest).\n- dialogue-sketch: a relationship or everyday situation named in a few words (জামাই শ্বশুরবাড়ি, বাজারে দরদাম, বস আর কর্মচারী, বাড়িওয়ালা ভাড়াটিয়া), an argument, bargaining, family banter, a phone call, "মজার ভিডিও" of two or three people, or the user wrote sample dialogue. One place, one continuous conversation, at most ${budget.speakers} people talking.\n- explainer: কেন, কীভাবে, কী হয়, উপায়, টিপস, তথ্য, ইতিহাস, why, how, a list, a fact, a myth, a number-driven topic.\n- monologue: one person's rant, confession or POV ("যখন তুমি…", ব্যাচেলরের দুঃখ, মাসের শেষ): one character talks to the viewer all the way.\n- pasted-script: see READ.\nBetween narrated-story and dialogue-sketch, ask what a stranger needs before the joke works. If they must be TOLD who these people are, what happened before, or what the game is, a narrator tells it: narrated-story. If two people talking make it clear by line 2, it is a dialogue-sketch. An idea with more events than ${budget.events} is always a narrated-story (a narrator can tell in one clause what would cost a scene to show).\nThen: \`plan.narrator\` (true for narrated-story and explainer, false for dialogue-sketch and monologue); for a narrator, \`plan.person\` (third), \`plan.tense\` (simple past for a story, present for an explainer) and \`plan.tone\` (how this narrator sounds: dry and amused, warm, mock-serious…), and \`production.narrator\` (gender and voice). \`plan.who\`, \`plan.where\`, \`plan.stake\`: what a stranger must be told in the first two scenes: who these people are (to each other), where they are, and what is being tried, wanted or at risk (for a game: its rule in a few words). \`plan.speakers\`: the ids of the at most ${budget.speakers} characters who have lines; everyone else is only seen.`,
    `2a) FORMAT. Decide what kind of video serves this best, whatever the art style: \`format\` story (people living a moment), explainer (how or why something works), data (a trend in numbers), ranking (a top-N list), comparison (A vs B), timeline (history in order), map (places and routes), process (steps of how it works), fact (one big surprising fact) or myth (myth vs fact). Then \`people\`: cast (a story with characters), guide (one recurring character who walks the viewer through it) or none (a single narrator from start to end: right for most explainer, data, ranking, comparison, timeline and map videos; characters there compete with the numbers). A style built for characters can still carry an explainer: it shows charts and visuals in its own look, with a guide or nobody.`,
    `2b) FACTS. For any non-story format, list in \`production.facts\` every number or date the video will show: claim, value, unit, year, source (the organisation or dataset, e.g. BBS, World Bank, Bangladesh Bank, WHO, Wikipedia) and \`sure\` (false when you are not confident of the exact figure). Never invent precise statistics: when unsure, round, set sure false, or leave the figure out and explain without it.`,
    ANALYSIS_CRAFT,
    `2e) EVENTS. \`room.events\`: every thing the user said HAPPENS, in the user's own order, one short plain phrase each ("the three brothers each lose their kite in the first pull", "the little sister cuts down three kites", "the whole roof goes quiet", "she takes the prize"). Do not drop or reorder any; do not add events of your own. A tag line or a wish ("make it funny") is not an event. Empty when the user described no events. Then fit them to the length: \`plan.show\` is the at most ${budget.events} events that get a scene of their own, in order: the ones the story cannot lose (what sets it up, what goes wrong, the turn). \`plan.tell\` is every other event: it is not dropped, the narrator tells it in a clause. When you invent the story yourself (a one-line idea), \`plan.show\` is your own at most ${budget.events} events.`,
    `2d) WRITERS' ROOM (fill \`room\` FIRST; everything else follows from it). A one-line idea like "অফিসের বস আর কর্মচারী" is not a story yet: develop it. Reject the first idea everyone would have (the mother-in-law overfeeds the son-in-law, the boss shouts, the child wants more salami) and find the angle that makes someone tag a friend. When the user gave the story (an outline with its events), do NOT replace it: their story, their events, their ending; you only find the sharpest last line for it. For a story, sketch or monologue: \`engine\` (a comedy: one of ${COMIC_ENGINES.join(", ")}; any other kind of story: none); \`premise\`: who wants what from whom, in which exact place and moment, and the flaw that gets in the way, in one sentence; \`twist\`: what the LAST line reveals or turns over. It must be a real surprise, must not be guessable from line 1, and must not be a lesson or a reconciliation. Test it three ways: it fits in one plain sentence a twelve-year-old gets on first hearing; it could really happen (no coincidence nobody would believe); and the earlier lines were secretly pointing at it. Keep the situation simple: a want everyone has lived, nothing that needs backstory the reel has no time to tell; \`callback\`: the word, object or phrase planted in the first two lines that the last line brings back; \`details\`: 3-4 specific local details the lines will use (a price, a place, an object, a habit). For an explainer, fact or myth: \`engine\` surprise-fact; \`believe\`: what the viewer thinks; \`truth\`: what is actually so (true and checkable); \`comparison\`: the one everyday picture that makes it obvious; \`takeaway\`: the punchy last line; \`twist\`: the most surprising true fact (the hook). Then make \`production.beats\` the ${budget.scenes[1]} scenes of THIS ${budget.seconds}-second reel in order (never more than ${budget.scenes[2]}), each starting with who tells it ("NARRATOR: …" or "<character id>: …") and saying what happens in it; and \`production.ending\` the exact punchline line, which is the LAST beat: ONE idea in at most 10 plain words, its surprise in its last words. It is never a recap of what the viewer just watched ("এক টানেই তিনটা ঘুড়ি কাটলাম!") and nothing follows it: no reaction, no beaten character's sigh. In a narrated-story the narrator tells the turn and its outcome plainly in the beat BEFORE the last; the last beat is what a character says after it that turns it once more (the winner's innocent reason, the loser's excuse that makes it worse) or the narrator's deadpan closer. In a narrated-story of 20 seconds or less the beats are: NARRATOR (who, what is being attempted, what went wrong so far), NARRATOR (the turn and its outcome), one character's last line.`,
    `2c) HOOKS. Write three genuinely different opening hooks in \`production.hooks\`, each the exact words of scene 1 and none giving the twist away. In a dialogue-sketch or monologue: what a character says out loud, at most 9 words, in the middle of the trouble, naming the relationship (one accusation, one claim, one question). In a narrated-story: the narrator's opening line, at most 12 words, that names the main person and the odd thing about them or the trouble coming ("মতিন চোর সেই রাতে ভুল বাড়িতে ঢুকেছিল।"). In an explainer: the most surprising fact, flat. Choose the strongest in \`production.hook\`. Scene 1 is built on it.`,
    `2) UNDERSTAND. Work out what they want even from a feeling ("something sad about my grandma", "ভয়ের কিছু"): \`genre\` (1 or 2, the one that decides the ending first: ${GENRES.join(", ")}, or explainer), tone, audience, a one-line logline and the ending. Make confident choices; do NOT ask when you can choose. Set \`usable\` false only for text no video can come from (keyboard noise, abuse) or a request that must not be filmed (instructions for weapons, explosives, drugs or crimes; harming real people or animals; sexual content involving minors; self-harm). Set \`question\` (one short question in the user's language) only if two very different videos are equally likely and you truly cannot choose; otherwise leave it "".`,
    people
      ? `3) CAST. If the user asks for a number of people ("5-6 characters"), or the story is about a group (colleagues, a class, a family, a team), create THAT MANY named people (up to the maximum): the ${budget.speakers} in \`plan.speakers\` have lines, the rest are part of the group and are seen acting and reacting. Otherwise decide how many main characters the video needs (${c.characters[0]}-${c.characters[1]} for a story; 1 for a guide; none when \`people\` is none), and their genders and ages from the story. Design each in \`characters\` (\`id\` short lowercase latin; \`name\` in the video's language and script, e.g. রফিক, বস, শিয়াল) with this style's wardrobe: hair one of ${HAIRS.join(", ")}; top one of ${TOPS.join(", ")}; bottom one of ${BOTTOMS.join(", ")}; extras from ${EXTRAS.join(", ")}; skin, hair, top and bottom colours as #RRGGBB (distinct per character). Give each a \`voice\` (age, timbre, energy, accent: used to design a real voice) and add them to \`production.cast\` with their role, a personality that names their want, their flaw and a signature habit or phrase, and how they deliver lines. Never use existing characters, names or looks from films, games or cartoons.`
      : `3) CAST. This style has no characters: leave \`characters\` empty.`,
    things
      ? `4) THINGS. Anything the story needs that is not a person (a ghost, a jinn, a goat, a cat, a crow, a rickshaw, a bomb, a magic lamp, a banyan tree, a haunted house, a boat, a moon) you DESIGN in \`things\`, fitted to this story: what kind of ghost suits THIS story, what this goat looks like, what makes this house haunted. The style already draws these simple objects, so use them by name instead of designing them: ${PROP_KINDS.filter((k) => k !== "custom").join(", ")}. A thing is parts on a 100 x 100 canvas: x right, y DOWN, y 100 is the floor it stands on; parts are drawn in order (back to front). Each part: shape (${THING_SHAPES.join(", ")}), role (${PART_ROLES.join(", ")}: eyes blink, wings flap, legs walk, tails wag, wheels spin, flames flicker, glow pulses), x, y (centre), w, h, rot (degrees), color (#RRGGBB). The thing: id, what, height (the canvas next to a grown-up: 1 = a person's height, a cat 0.3, a tree 2.5), motion (${THING_MOTIONS.join(", ")}), seeThrough 0..0.9, glow (#RRGGBB or null), voice (only if it speaks). Use 6-20 parts so it reads clearly; faces need eyes. Examples:\n${JSON.stringify(GHOST_EXAMPLE)}\n${JSON.stringify(GOAT_EXAMPLE)}`
      : `4) THINGS. This style draws no designed objects: leave \`things\` empty.`,
    c.fields.includes("place")
      ? `5) SETS. List the places the story happens in \`sets\` (1-4), each with a short \`name\`. If one of this style's own places fits (${PLACES.join(", ")}), use it as \`kind\` with \`time\` (${TIMES.join(", ")}), a \`palette\` (main, second, accent) for the mood and a \`detail\`. If none fits (a haunted zamindar house, a launch deck, a forest at night, a graveyard, a hospital corridor), still set the closest \`kind\` and \`time\`, and add \`build\`: sky (1-3 colours top to bottom), ground colour, horizon 0.35-0.9, dark 0-1, and \`items\`: things from \`things\` standing in it, each { thing: id, x 0-100, depth far/mid/near, size }.`
      : `5) SETS. This style has its own fixed stage: leave \`sets\` empty.`,
    `6) LOOK, VOICE AND SOUND. \`production.look\`: the colour mood and lighting in a sentence; \`theme\`: primary, secondary, accent, background (#RRGGBB) that fit it. \`production.narrator\`: the narrator's gender and voice when \`plan.narrator\` is true (null when characters speak every line). \`production.music\` and \`pacing\` in a phrase each. Design the sound effects the story needs in \`sounds\` (0-5), each a recipe of 1-3 layers: source (${SOUND_SOURCES.join(", ")}), from/to pitch in Hz, filter (${SOUND_FILTERS.join(", ")}) with cutoff Hz, attack and decay in seconds, wobble (per second) with depth 0-1, repeat with gap (footsteps, knocks), volume, delay. Examples: ${JSON.stringify(THUNDER_EXAMPLE)} ${JSON.stringify(CREAK_EXAMPLE)}`,
    `Also give a short \`title\` in the video's language. Keep it culturally respectful and suitable for a general audience: scary is fine, gore is not; no hate, no real people mocked.`,
  ].join("\n\n");
}

/** The JSON schema for the analysis (the provider subset: objects, arrays, enums, no unions beyond null). */
export function analysisJsonSchema(template: TemplateId, language: "bn" | "en" = "bn") {
  const str = { type: "string" };
  const num = { type: "number" };
  const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });
  const c = CONTRACT[template];
  const part = obj({ shape: { type: "string", enum: [...THING_SHAPES] }, role: { type: "string", enum: [...PART_ROLES] }, x: num, y: num, w: num, h: num, rot: num, color: str }, ["shape", "role", "x", "y", "w", "h", "color"]);
  const thing = obj({ id: str, what: str, height: num, motion: { type: "string", enum: [...THING_MOTIONS] }, seeThrough: num, glow: { type: ["string", "null"] }, voice: str, parts: { type: "array", minItems: 3, maxItems: 24, items: part } }, ["id", "what", "height", "motion", "parts"]);
  const layer = obj({ source: { type: "string", enum: [...SOUND_SOURCES] }, from: num, to: num, filter: { type: "string", enum: [...SOUND_FILTERS] }, cutoff: num, attack: num, decay: num, wobble: num, depth: num, repeat: num, gap: num, volume: num, delay: num }, ["source", "decay"]);
  const character = obj({ id: str, name: str, gender: { type: "string", enum: ["male", "female"] }, age: { type: "string", enum: ["child", "young", "adult", "old"] }, skin: str, hair: { type: "string", enum: [...HAIRS] }, hairColor: str, top: { type: "string", enum: [...TOPS] }, topColor: str, bottom: { type: "string", enum: [...BOTTOMS] }, bottomColor: str, outer: { type: ["string", "null"] }, extras: { type: "array", items: { type: "string", enum: [...EXTRAS] } }, build: { type: "string", enum: ["slim", "average", "stout"] }, voice: str }, ["id", "name", "gender", "age", "hair", "top", "topColor", "bottom", "bottomColor", "voice"]);
  const set = obj({ name: str, kind: { type: "string", enum: [...PLACES] }, time: { type: "string", enum: [...TIMES] }, palette: obj({ main: str, second: str, accent: str }), detail: str, build: obj({ sky: { type: "array", items: str }, ground: str, horizon: num, dark: num, items: { type: "array", items: obj({ thing: str, x: num, depth: { type: "string", enum: ["far", "mid", "near"] }, size: num }, ["thing", "x", "depth"]) } }) }, ["name", "kind", "time"]);
  const production = obj({
    understood: str, input: { type: "string", enum: ["idea", "outline", "script"] }, keepWords: { type: "boolean" },
    format: { type: "string", enum: ["story", "explainer", "data", "ranking", "comparison", "timeline", "map", "process", "fact", "myth"] },
    hooks: { type: "array", minItems: 3, maxItems: 3, items: str }, hook: str,
    people: { type: "string", enum: ["cast", "guide", "none"] },
    facts: { type: "array", maxItems: 12, items: obj({ claim: str, value: num, unit: str, year: str, source: str, sure: { type: "boolean" } }, ["claim", "source", "sure"]) },
    genre: { type: "array", items: str }, tone: str, audience: str, logline: str, beats: { type: "array", items: str }, ending: str,
    cast: { type: "array", items: obj({ id: str, role: str, personality: str, delivery: str }, ["id", "role", "delivery"]) },
    places: { type: "array", items: obj({ name: str, look: str }, ["name"]) },
    look: str, narrator: { type: ["object", "null"], properties: { gender: { type: "string", enum: ["male", "female"] }, voice: str } }, music: str, pacing: str,
  }, ["understood", "input", "keepWords", "format", "people", "hooks", "hook", "genre", "tone", "logline", "beats", "look"]);
  const room = obj({
    engine: { type: "string", enum: [...COMIC_ENGINES, "none"] }, premise: str, twist: str, callback: str, events: { type: "array", maxItems: 8, items: str }, details: { type: "array", maxItems: 4, items: str },
    believe: str, truth: str, comparison: str, takeaway: str,
  }, ["engine", "premise", "twist", "callback", "details"]);
  const plan = obj({
    mode: { type: "string", enum: [...MODES] }, why: str, narrator: { type: "boolean" }, person: str, tense: str, tone: str,
    who: str, where: str, stake: str, speakers: { type: "array", maxItems: 4, items: str },
    show: { type: "array", maxItems: 6, items: str }, tell: { type: "array", maxItems: 8, items: str }, cut: { type: "array", maxItems: 30, items: { type: "integer" } },
  }, ["mode", "why", "narrator", "who", "where", "stake", "speakers", "show", "tell"]);
  const props: Record<string, unknown> = {
    usable: { type: "boolean" },
    question: str,
    plan,
    room,
    title: str,
    production,
    theme: obj({ primary: str, secondary: str, accent: str, background: str }, ["primary", "secondary", "accent", "background"]),
    sounds: { type: "array", maxItems: 5, items: obj({ name: str, layers: { type: "array", minItems: 1, maxItems: 3, items: layer } }, ["name", "layers"]) },
  };
  const required = ["usable", "question", "plan", "room", "title", "production", "theme"];
  if (language === "en") {
    props.world = obj({ country: { type: "string", enum: Object.keys(COUNTRIES) }, region: str, setting: { type: "string", enum: ["city", "suburb", "town", "village", "coast", "wild", "none"] }, year: { type: "integer" }, means: { type: "string", enum: ["poor", "modest", "middle", "rich"] }, season: { type: "string", enum: ["spring", "summer", "autumn", "winter", "dry", "wet"] } }, ["country", "setting", "year", "means"]);
    required.push("world");
  }
  if (c.people === "designed") { props.characters = { type: "array", minItems: 0, maxItems: c.characters[1], items: character }; required.push("characters"); }
  if (THING_STYLES.has(template)) props.things = { type: "array", maxItems: 8, items: thing };
  if (c.fields.includes("place")) props.sets = { type: "array", maxItems: 4, items: set };
  return obj(props, required);
}

// ───────────── without an AI: a careful guess, so the product still works offline ─────────────

/** The offline stand-in for the analysis: script or idea by its shape, the mode by its words, nothing designed. */
export function offlineAnalysis(text: string, targetSeconds = 30, template: TemplateId = "clay", as?: InputAs, lang?: "bn" | "en"): Analysis {
  const script = readInput(text, as).kind === "script";
  return settlePlan(AnalysisSchema.parse({
    usable: true,
    question: "",
    title: "",
    production: { understood: text.slice(0, 280), input: script ? "script" : "idea", keepWords: script },
  }), text, targetSeconds, template, undefined, as, lang);
}

// ───────────── the plan, made consistent and fitted to the length (code, not a model) ─────────────

/** The model's reading of the world, held to the user's words: what they name wins, and a country they never named is none. */
function settleWorld(had: StoryWorld | undefined, topic: string): StoryWorld {
  const words = worldOf({ language: "en" }, topic); if (!had) return words;
  // a town that is on no list here ("Boise") is good evidence when the text really says it
  const named = countryIn(topic), told = !named && !!had.region && had.region.length > 2 && topic.toLowerCase().includes(had.region.toLowerCase());
  return { ...had, country: named ? words.country : told ? had.country : "xx", region: named ? words.region ?? had.region : told ? had.region : undefined, setting: words.setting !== "none" ? words.setting : had.setting, year: words.year !== 2026 ? words.year : had.year, signLang: "en", from: named ? "words" : told ? "script" : "default" };
}

const NARRATOR_MODES = new Set<Mode>(["narrated-story", "explainer"]);
/**
 * Settles the plan after the model answered (or did not): the budget for the chosen length is worked out here;
 * script or idea is what the user was shown under the box, whatever the model said; a pasted script is always kept
 * word for word; the mode, the narrator, the
 * speakers and the shown events are made to agree with each other and with the budget. Idempotent.
 */
export function settlePlan(a: Analysis, topic: string, targetSeconds: number, template: TemplateId, hint?: Mode, as?: InputAs, lang?: "bn" | "en"): Analysis {
  const reading = readInput(topic, as);
  // (an idea may be typed in one language for a reel in the other: only a script's own letters say what is spoken)
  const en = lang ? lang === "en" : reading.kind === "script" && wpsOf(reading.lines.map((l) => l.text).join(" ")) !== SPOKEN_WPS;
  const budget = lengthBudget(targetSeconds, CONTRACT[template].maxWords, en ? "en" : undefined), world = en ? settleWorld(a.world, topic) : a.world;
  const p = { ...a.production };
  const plan = { ...a.plan };
  if (reading.kind === "script") p.input = "script";
  else if (p.input === "script") p.input = "outline";
  if (p.input === "script") {
    plan.mode = "pasted-script";
    // always word for word. A script too long for the reel was shown to the user first, who shortened it or agreed to
    // which whole lines are left out (plan.ts scriptFit); it is never cut down or rewritten by a model.
    p.keepWords = true;
    if (!plan.why || reading.kind === "script") plan.why = `the user pasted the words to be spoken (${reading.why})`;
  } else {
    p.keepWords = false;
    if (!plan.mode || plan.mode === "pasted-script") plan.mode = hint ?? (p.people === "none" || (p.format !== "story" && p.people !== "cast") ? "explainer" : guessMode(topic));
    if (p.people === "none") plan.mode = "explainer";
    // more events than can be shown: only a narrator can tell the rest
    if (plan.mode === "dialogue-sketch" && a.room.events.length > budget.events) { plan.mode = "narrated-story"; plan.why = `${plan.why} (the idea has ${a.room.events.length} events and ${budget.seconds} s shows ${budget.events}: a narrator tells the rest)`.trim(); }
  }
  const mode = plan.mode as Mode;
  plan.narrator = NARRATOR_MODES.has(mode) || (mode === "pasted-script" ? reading.lines.some((l) => l.narration || (reading.kind === "script" && !l.label)) || plan.narrator : false);
  if (plan.narrator && !p.narrator) p.narrator = { gender: a.characters[0]?.gender === "female" ? "male" : "female", voice: world && !homely(world) ? "a warm, quick storyteller" : "a warm, quick Bangladeshi storyteller" };
  if (plan.narrator) { plan.person ||= "third person"; plan.tense ||= mode === "explainer" ? "present" : "simple past"; }
  // the events: what the plan shows fits the length, and nothing the user described is lost
  const all = a.room.events;
  const show = (plan.show.length ? plan.show : all).slice(0, budget.events);
  const told = [...plan.show.slice(budget.events), ...plan.tell, ...(plan.show.length ? [] : all.slice(budget.events))];
  plan.show = show;
  plan.tell = told.filter((e, i) => told.indexOf(e) === i && !show.includes(e)).slice(0, 8);
  const ids = new Set(a.characters.map((c) => c.id));
  plan.speakers = plan.speakers.map((x) => x.toLowerCase()).filter((x, i, l) => ids.has(x) && l.indexOf(x) === i).slice(0, mode === "monologue" ? 1 : mode === "pasted-script" ? 6 : budget.speakers);
  return { ...a, production: p, plan, budget, ...(world ? { world } : {}) };
}

// ───────────── handing the report to the writer ─────────────

/** What the writer is told: how the video is told, what a stranger must learn first, the report, and the names it must use. */
export function briefForWriter(a: Analysis): string {
  const p = a.production;
  const plan = a.plan;
  const mode = (plan.mode || "dialogue-sketch") as Mode;
  const name = (id: string) => { const c = a.characters.find((x) => x.id === id); return c ? `${c.id} (${c.name || c.id})` : id; };
  const lines = [
    `PRODUCTION REPORT (decided before you; build the script from it and keep to it):`,
    // a pasted script is staged, not developed: the report's beats and ending would only tempt a rewrite
    JSON.stringify(p.keepWords
      ? { understood: p.understood, input: p.input, keepWords: true, genre: p.genre, tone: p.tone, cast: p.cast, look: p.look, narrator: p.narrator, pacing: p.pacing }
      : { understood: p.understood, input: p.input, keepWords: p.keepWords, hook: p.hook, genre: p.genre, tone: p.tone, audience: p.audience, logline: p.logline, beats: p.beats, ending: p.ending, cast: p.cast, look: p.look, narrator: p.narrator, pacing: p.pacing }),
  ];
  if (!p.keepWords) {
    lines.push(`HOW IT IS TOLD: ${mode}${plan.why ? ` (${plan.why})` : ""}.${plan.narrator ? ` The narrator: ${plan.person || "third person"}, ${plan.tense || "simple past"}${plan.tone ? `, ${plan.tone}` : ""}.` : " No narrator."}`);
    if (mode !== "explainer" && (plan.who || plan.where || plan.stake)) lines.push(`A STRANGER MUST BE TOLD THIS IN SCENES 1-2 (in the lines themselves, in plain words; the viewer never read the idea): who: ${plan.who || "-"} | where: ${plan.where || "-"} | what is being tried or at stake: ${plan.stake || "-"}`);
  }
  const r = a.room;
  if (!p.keepWords && (r.engine || r.twist || r.truth)) {
    const room = p.format === "story"
      ? { engine: r.engine, premise: r.premise, twist: r.twist, callback: r.callback, details: r.details }
      : { engine: r.engine || "surprise-fact", believe: r.believe, truth: r.truth, comparison: r.comparison, takeaway: r.takeaway, hookFact: r.twist };
    lines.push(`WRITERS' ROOM (the idea, developed; the script runs on this engine and lands this twist. You write the lines. Keep the cast, the engine and the facts; if the twist needs backstory or would confuse someone hearing it once, simplify it to the plainest turn that still surprises, and you may reword the punchline to land harder): ${JSON.stringify(room)}`);
  }
  if (!p.keepWords && plan.show.length) lines.push(`SHOWN (each of these events gets a scene of its own, in this order; its subtext says it is happening on screen and its outcome is said in a line, plainly): ${plan.show.map((e, i) => `${i + 1}) ${e}`).join("  ")}`);
  if (!p.keepWords && plan.tell.length) lines.push(`TOLD (these events are part of the story but get NO scene of their own: ${plan.narrator ? "the narrator says each in a clause of a line" : "a character mentions each in passing"}): ${plan.tell.join("; ")}`);
  if (!p.keepWords && plan.speakers.length && mode !== "explainer") lines.push(`SPEAKERS (only these characters have lines; everyone else in the cast is seen, never heard): ${plan.speakers.map(name).join(", ")}.`);
  if (a.characters.length) lines.push(`CAST (already designed; use exactly these ids in speaker and cast; do not add or redesign characters): ${a.characters.map((c) => `${c.id} (${c.name || c.id}, ${c.gender}, ${c.age})`).join("; ")}.`);
  if (a.things.length) lines.push(`THINGS (already designed for this story; show one in a scene as a prop { "id": "...", "thing": "<thing id>", "at": "left | right | center | back | front | hand:<character id>" }. A thing that speaks can be the scene's \`speaker\`): ${a.things.map((t) => `${t.id} = ${t.what}${t.voice ? " (speaks)" : ""}`).join("; ")}.`);
  if (a.sets.length) lines.push(`SETS (already designed; give every scene \`set\` = one of these names and the place is filled in for you): ${a.sets.map((s) => s.name).join("; ")}.`);
  if (a.sounds.length) lines.push(`SOUNDS (already designed; cue them in a scene's \`sounds\` as { "name": "...", "at": 0..1 } at the moment they happen): ${a.sounds.map((s) => s.name).join("; ")}.`);
  if (p.format !== "story") {
    lines.push(`FORMAT: this is a ${p.format} video. Give EVERY scene a \`visual\` that shows what the line says: number (a figure counting up: value, unit, items[0].label as what it is), bars or rank (items with label and value), line (points oldest first), donut (items, the focus first), progress (value of max), pictogram (value of max, icon), timeline (items: label = year, note = event), versus (left, right, rounds of label/left/right/unit), process (items = steps in order), scale (two items with values and icons), map (items: label = place, note = what happens), text (title = a short punchline). Each visual has a short \`title\` (max 8 words) and, for numbers, \`source\` and \`approx\` (true when the fact is not sure). Use ONLY numbers from FACTS. Vary the visual kind from scene to scene; open on the most striking one.`);
    if (p.facts.length) lines.push(`FACTS (the only figures you may show): ${JSON.stringify(p.facts)}`);
  }
  if (p.people === "none") lines.push(`PEOPLE: none. One narrator says every line (set \`narrated\` true, leave \`cast\` empty and \`speaker\` ""). The visuals carry the video.`);
  else if (p.people === "guide") lines.push(`PEOPLE: one guide character walks the viewer through it: keep them in \`cast\` in most scenes, pointing at the visuals; lines are narrated unless the guide speaks.`);
  if (p.hook && !p.keepWords) lines.push(`SCENE 1 is the hook: build it on "${p.hook}" (the voiceover and the picture open on it).`);
  lines.push(`VOICE DIRECTION: give every scene a \`delivery\`: how this line is said (emotion, speed, volume, where to pause), following the cast's delivery and the tone. Use commas and "…" in the voiceover where a pause belongs.`);
  if (a.world && !homely(a.world)) lines.push(worldLine(a.world));
  if (p.keepWords) lines.push(KEEP_WORDS_CRAFT);
  return lines.join("\n");
}

/**
 * Puts the analysis into the writer's raw JSON before it is parsed: the designed cast, things, sounds and sets
 * win over anything the writer improvised, set names become places, and sound names get their recipes.
 */
export function applyAnalysis(raw: Record<string, unknown>, a: Analysis, template: TemplateId): Record<string, unknown> {
  const out: Record<string, unknown> = { ...raw };
  if (a.characters.length && CONTRACT[template].people === "designed") {
    // the writer may only add someone the analysis missed; the designed ones keep their design
    const written = Array.isArray(raw.characters) ? (raw.characters as { id?: string }[]) : [];
    const ids = new Set(a.characters.map((c) => c.id));
    out.characters = [...a.characters, ...written.filter((c) => c && typeof c.id === "string" && !ids.has(c.id.trim().toLowerCase()))].slice(0, 6);
  }
  if (a.things.length && THING_STYLES.has(template)) out.things = a.things;
  if (!raw.title && a.title) out.title = a.title;
  if (a.theme && (!raw.theme || typeof raw.theme !== "object")) out.theme = a.theme;
  out.production = a.production;
  if (a.world && out.script && typeof out.script === "object") out.script = { ...(out.script as object), world: (out.script as { world?: StoryWorld }).world ?? a.world };
  const sets = new Map(a.sets.map((s) => [s.name.toLowerCase(), s]));
  const sounds = new Map(a.sounds.map((s) => [s.name.toLowerCase(), s]));
  const firstSet = a.sets[0];
  // a timed script says where each section happens in its own words: the set of that name, else the nearest one
  const setNamed = (said: string) => sets.get(said) ?? a.sets.find((s) => { const n = s.name.toLowerCase(); return said.length > 2 && (n.includes(said) || said.includes(n)); });
  if (Array.isArray(raw.scenes)) {
    out.scenes = (raw.scenes as Record<string, unknown>[]).map((sc) => {
      if (!sc || typeof sc !== "object") return sc;
      const next: Record<string, unknown> = { ...sc };
      const setName = typeof sc.set === "string" ? sc.set.trim().toLowerCase() : "";
      const told = setName ? setNamed(setName) : undefined;
      // words no designed set answers to are a place of their own, never the first set by default
      if (setName && !told && !sc.place && knows(PLACE_VOCAB, setName)) next.place = { kind: setName, time: firstSet?.time ?? "day", detail: setName };
      const set = told ?? (!next.place && firstSet ? firstSet : undefined);
      if (set) {
        const { name, ...place } = set;
        void name;
        next.place = sc.place && typeof sc.place === "object" ? { ...place, ...(sc.place as object), build: place.build ?? (sc.place as { build?: unknown }).build } : place;
      }
      delete next.set;
      if (Array.isArray(sc.sounds)) {
        next.sounds = (sc.sounds as { name?: string; at?: number }[]).flatMap((cue) => {
          const d = cue && typeof cue.name === "string" ? sounds.get(cue.name.trim().toLowerCase()) : undefined;
          // a designed sound by name; else a cue that brings its own recipe (a timed script's sfx) stays
          const own = (cue as { layers?: unknown[] }).layers;
          return d ? [{ name: d.name, at: cue.at, layers: d.layers }] : Array.isArray(own) && own.length ? [cue] : [];
        });
      }
      return next;
    });
  }
  return out;
}
