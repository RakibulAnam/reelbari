import type { SceneTimeline } from "../../remotion/schema";
import { formatMenu } from "../formats";
import { USES } from "../../remotion/stage/design";
import { MOODS } from "../../remotion/stage/rig";
import { ask, type Caller, type Source } from "./ask";
import { BEATS, EVENTS, REACTIONS, repairBrief, SupervisorSchema, type Brief } from "./brief";
import { PLACE_KINDS } from "./palettes";
import { KitReelSchema, TONE_GUIDE, type KitReelRaw } from "./kit";
import { PRESET_IDS } from "../voice/presets";
import { STAFF } from "./staff";
import { z } from "zod";
import { arr, num, str } from "./ask";
import type { WorldAnswer } from "./worldwords";
import { ALL_PACKS } from "../../remotion/packs/registry";
import { RECIPES } from "../../remotion/place/recipes";
import { REGION_IDS } from "../../remotion/packs/regiondata";
import { creatureMenu } from "../../remotion/creature/plan";
import { packLines } from "./kit6";
import { CONDITIONS, CROWDS, PLACE_WEATHERS, SEASONS, WEALTHS } from "../../remotion/place/types";
import { ERA_YEARS } from "../../remotion/kit/era";
import { PEOPLE_PROMPT, PeopleSchema, type PersonRaw } from "./kit3";

/**
 * Phase 2 (MASTER item 15): the Supervisor also names, for each place, the place RECIPE the set is composed from and
 * the modifiers the script implies (season, weather, condition, era, wealth, crowd). sets.ts recipeFor keeps a
 * named recipe only when it is one of ours and fits indoors or outdoors; else it reads the words itself.
 */
export type PlaceRecipeRaw = { place?: string; recipe?: string; season?: string; weather?: string; condition?: string; era?: string; wealth?: string; crowd?: string; region?: string };
const RecipesSchema = { recipes: arr(z.object({ place: str(12), recipe: str(32), season: str(12), weather: str(12), condition: str(16), era: str(16), wealth: str(10), crowd: str(10), region: str(24) }), 4) };
/** the closed words of the world block (src/remotion/world/types.ts), at most twelve fields a scene */
const WORLD_WORDS = {
  shell: ["open", "room", "corridor", "cabin", "cave", "void"], ground: ["earth", "grass", "sand", "rock", "snow", "ice", "road", "tiles", "planks", "metal", "water", "cloud", "none"],
  horizon: ["sky", "sea", "hills", "mountains", "city", "forest", "stars", "wall", "none"], medium: ["air", "water", "vacuum", "thin", "smoke"],
  surface: ["flat", "slope", "steps", "waves", "breaker", "wall", "rope", "deck", "dunes", "bounce"], by: ["feet", "seat", "hands", "hands+feet", "belly", "back", "knees", "head", "medium", "harness", "person", "none"],
  move: ["still", "walk", "run", "kick", "stroke", "paddle", "climb", "crawl", "slide", "glide", "spin", "bounce", "grip"], force: ["push", "pull", "shake", "burst", "flow", "wind", "heat", "cold", "spread", "light", "sound"],
  goal: ["into", "over", "past", "touch", "down", "first", "none"], crowd: ["rows", "ring", "column", "wedge", "queue", "school", "scatter", "stream", "tiers"],
} as const;
const WorldRow = z.object({ scene: num, n: num, shell: str(12), ground: str(12), horizon: str(12), medium: str(12), surface: str(12), support: arr(z.object({ who: str(24), by: str(12), on: str(32), move: str(12) }), 4), force: str(12), from: str(32), size: num, goal: str(12), crowd: str(12) });
type WorldRaw = z.infer<typeof WorldRow>;
const WorldSchema = { world: arr(WorldRow, 40) };
/** the recipe menu, one line each (pure: from recipes.ts, no drawing code) */
/** the packs put their places into the same list once any story of this server needs one: a prompt lists them never, so it is the same for every customer */
const PACKED = new Set(ALL_PACKS.flatMap((p) => p.places.map((r) => r.id)));
export const recipeLines = () => RECIPES.filter((r) => r.id !== "memory_flashback" && !PACKED.has(r.id)).map((r) => `${r.id} (${r.outdoor ? "outdoor" : "indoor"}: ${r.name.en})`).join(", ");

/**
 * The Script Supervisor: reads the finished script and writes where each scene happens, who is seen in it and
 * what the action uses. Everything else in the studio works from this. It decides no colours, spots or camera.
 */
const EXAMPLE_IN = `Cast: rafi (a lazy young man), coach (a strict gym trainer)
1. [rafi speaks] আজ থেকে জিম শুরু, সিক্স প্যাক চাই!
2. [NARRATION] ট্রেডমিলে উঠেই রাফি হাঁপিয়ে গেল।
3. [coach speaks] মাত্র দশ সেকেন্ড হয়েছে! বেঞ্চে বসো।
4. [NARRATION] বাড়ি ফেরার পথে রাফি রিকশায় ঘুমিয়ে পড়ল।`;
const EXAMPLE_OUT = {
  why: "A gym is known by its machines; the ride home is a road with only the rickshaw the line names.",
  places: [
    { id: "p1", name: "neighbourhood gym", kind: "gym", indoor: true, time: "day", backdrop: "none", pieces: [
      { id: "treadmill", what: "gym treadmill running machine", use: "decor", size: "medium", usedBy: [2, 3] },
      { id: "dumbbellrack", what: "dumbbell rack with weights", use: "decor", size: "medium", usedBy: [1] },
      { id: "gymbench", what: "flat padded gym bench", use: "seat", size: "medium", usedBy: [3] },
    ] },
    { id: "p2", name: "road home", kind: "street", indoor: false, time: "evening", backdrop: "city", pieces: [{ id: "rickshaw", what: "cycle rickshaw with a hood", use: "vehicle", size: "large", usedBy: [4] }] },
  ],
  carried: [],
  roster: [{ id: "rafi", kind: "lead", role: "lazy young man who wants a six pack", relation: "" }, { id: "coach", kind: "support", role: "strict gym trainer", relation: "rafi's trainer" }],
  scenes: [
    { n: 1, place: "p1", present: ["rafi"], emotion: "happy", beat: "hook", focus: "rafi", event: "enter" },
    { n: 2, place: "p1", present: ["rafi"], emotion: "nervous", beat: "build", focus: "treadmill", event: "none" },
    { n: 3, place: "p1", present: ["coach", "rafi"], emotion: "stern", beat: "turn", focus: "coach", event: "none" },
    { n: 4, place: "p2", present: ["rafi"], emotion: "sleepy", beat: "payoff", focus: "rickshaw", event: "none" },
  ],
};

export function supervisorSystem(): string {
  return `${STAFF.brief.opening}
You read the finished script and write the production brief every department works from: WHERE each scene happens, WHO is seen in it, and WHICH set pieces the script uses. Every piece you order is designed and built for THIS script, so order exactly what is needed and nothing more.
You do NOT decide: colours, where people stand, acting, camera.

"places" (1 to 3; a new place only when the script really goes somewhere else):
- kind: ${PLACE_KINDS.join(" | ")}
- indoor: true or false. A road, a traffic jam, a market, a cricket or football field, a river ghat, a village yard, a rooftop, a park are OUTDOOR: never put them in a room.
- time: day | evening | night. backdrop (outdoor only): village | city | field | river | market.
- pieces: ONLY what the script uses or names, plus what this place cannot be recognised without. Each { id: one short lowercase ascii word, what: 3 to 8 English words saying exactly what to build, use, size: small | medium | large, usedBy: [scene numbers] }.
  use = what people do with it: ${USES.join(" | ")}. seat = sat on (chair, bench, sofa). bed = lain on. table = sat or stood at. counter = someone stands behind it (shop counter, tea stall). doorway = people come through it (door, gate, hut entrance). vehicle = ridden (rickshaw, bus, boat). screen = TV, monitor. light = lamp. wall = hangs on the wall (window, clock, blackboard, signboard). decor = everything else.
  A place must be recognisable from 1 to 3 pieces that belong only to that kind of place: a gym is a treadmill and a dumbbell rack, NOT a room with a sign; a hospital is a hospital bed with a drip stand; a bedroom at night is a bed, a window, a door; a road is the rickshaw the line names and nothing else. NEVER decorate: no tea stall beside a rickshaw unless a line uses it. At most 4 per place, 8 in all; fewer is better.
  Every piece STANDS ON THE FLOOR or hangs on the wall, and is at least knee high. Something small that lies on furniture is ordered together with what it stands on, as ONE piece ("clay piggy bank on a wooden stool", "dining table with a brass plate", "desk with an open ledger and a calculator"), never by itself.
  People and creatures in the cast are never pieces. An already designed OBJECT may be placed by its own id.
  Name everyday objects by their plain name so the prop library draws them (a new look in every reel): cha cup, tea glass, kettle, tiffin carrier, hari, kolshi, hurricane lantern, hand fan, harmonium, ektara, dhol, slate, books, mosquito net, khat, almirah, tin trunk, umbrella, mobile phone, boat oar, fishing net, mango basket. Never a brand, a logo, a cigarette, hookah or gun.
  What only appears ON a screen (a Wi-Fi signal, an upload bar, a message, a notification) is NOT a piece: the reel cuts to a close-up of the screen for it. Never build a router, a signal tower or an icon for it.
  When the user wrote direction for the whole video (DIRECTION below: "keep the background minimal: a desk, a monitor, a chair"), follow it for the pieces.

"carried" (0 to 2): a small object the story is ABOUT that somebody holds in the hand (a fish, a marksheet, a water bottle, a cricket bat): { id, what }. Never list it as a piece. A phone, book, cup, money and bag already exist: do not order them, UNLESS one is dropped, thrown or handed over (then it is carried, and the happens item names it).

Any animal, bird, fish, insect or ghost the script SHOWS acting (the goat that eats the letter, the crow on the wall, a talking cat) is a creature (kind creature in the roster): a creature kit draws them, Bangladesh first (${creatureMenu().slice(0, 40).map((l) => l.split(" — ")[0]).join(", ")}); flocks, bees, fireflies and herds are drawn from the words, never as pieces.
"roster": everyone in the cast list: { id, kind: lead | support | extra | creature | prop, role, relation }.

${PEOPLE_PROMPT}

"scenes": one per script line, same order:
- n, place (a place id).
- present: the ids the line is BETWEEN (the front row): the speaker, who they talk to, who does something. At most 3. Everybody else who is there goes in watchers. A creature from the cast list that the line shows doing something (the cat that runs off with the fish) IS seen in that scene.
- emotion: ${MOODS.join(" | ")}. beat: ${BEATS.join(" | ")}. event: ${EVENTS.join(" | ")}.
- focus: the id (a person or a piece) this line is about.
- watchers: everybody else who is at this place and looks on (a group of friends, colleagues, a crowd): they stay on stage in the back row for the whole sequence. A story about a group keeps the group visible.
- happens: what PHYSICALLY happens in this scene, in order, even when the line only talks around it. The writer's SEEN note after a line says what the viewer sees: turn every kick, throw, hand-over, drop, blow and fall in it into an item here. The story is shown, not said. Each { kind: kick | throw | give | drop | hit | fall, who, thing (a carried object id), to (a person id, a piece id, or "off"), result: hit | miss | catch, count }.
  A boast before a shot that misses is a kick with result miss. "He knocked down three cans" is a kick at the cans piece with result hit, count 3. Someone handing over money is a give. A glass slipping from a shocked hand is a drop. A slap is a hit. A chair that tips over is a fall (to: the piece). A PERSON who slips, trips, faints or is floored by something too heavy is a fall with who: that person and no "to".
  The object acted WITH (ball, stone, shoe, plate) must be in "carried"; what it is aimed AT (stacked cans, a window, a mango on a tree) must be a piece of that place. Order both if they are missing.
- reacts: how each other person on stage takes it: { who, how: ${REACTIONS.join(" | ")} }. People in a group do not all react the same way.

Example script:
${EXAMPLE_IN}
Example answer:
${JSON.stringify(EXAMPLE_OUT)}

"recipes": one per place: { place: its id, recipe, season, weather, condition, era, wealth, crowd }. The recipe is the KIND of place the set is composed from (sky, river, trees, buildings, room) so every place looks like itself: ${recipeLines()}.
  A story set in another time, a special workplace or another country uses a PACK recipe instead (its id in recipe), only when the script is set there: ${packLines()}.
  region (outdoor places only, only when the script names the area): ${REGION_IDS.join(" | ")}.
  Only add a modifier the script implies: season: ${SEASONS.join(" | ")}; weather: ${PLACE_WEATHERS.join(" | ")}; condition: ${CONDITIONS.join(" | ")}; era: ${Object.keys(ERA_YEARS).join(" | ")}; wealth: ${WEALTHS.join(" | ")}; crowd: ${CROWDS.join(" | ")}.

"world": ONLY for scenes where people are not simply standing, walking or sitting on dry ground, or where something hits them; leave every other scene out, and leave out each field the script does not tell. The script is right, never you: do not add a danger, a place or a height it does not have. A comparison ("like a wave", "drowning in work") is nothing. One per such scene: { scene: its n, shell, ground, horizon, medium, surface, support, force, from, size, goal, crowd }
  shell: ${WORLD_WORDS.shell.join(" | ")}. ground: ${WORLD_WORDS.ground.join(" | ")}. horizon: ${WORLD_WORDS.horizon.join(" | ")}. medium (what surrounds them): ${WORLD_WORDS.medium.join(" | ")} (thin = the moon, Mars).
  surface: ${WORLD_WORDS.surface.join(" | ")}. support: [{ who: a cast id, by: ${WORLD_WORDS.by.join(" | ")}, on: a cast or piece id, move: ${WORLD_WORDS.move.join(" | ")} }].
  force: ${WORLD_WORDS.force.join(" | ")}; from: the piece or thing id it comes from, or sky | left | right | below. size: metres from the bottom to the top of the picture. goal (sport only): ${WORLD_WORDS.goal.join(" | ")}. crowd: ${WORLD_WORDS.crowd.join(" | ")}.

"tone": the one preset the whole reel is told in: ${TONE_GUIDE}.
"music": the reel's music mood: comic | tense | sad | warm | heroic | spooky, or a modern song with a verse, a chorus and a drop: lofi (study, rain, nostalgia) | chill (vlog, easy) | hype (sport, gym, a reveal) | cinematic (trailer, epic) | romantic | upbeat_pop (dance, celebration) | none.
"voices": one per cast id who speaks: { id, voice } with voice one of: ${PRESET_IDS.join(" | ")}. Match the person's age and sex (a grandmother is grandmother, a schoolboy is boy) and give two people of the same age and sex different presets.

"format": the kind of reel this idea is, one of:
${formatMenu("en")}

Return ONLY JSON: { "why", "places", "carried", "roster", "people", "scenes", "recipes", "world", "tone", "music", "format", "voices" }`;
}

export function supervisorUser(t: SceneTimeline, seed: Brief): string {
  const p = t.production;
  const cast = (t.characters ?? []).map((c) => `${c.id} (${[c.name, p?.cast?.find((x) => x.id === c.id)?.role].filter(Boolean).join(", ") || c.gender})`).join("; ");
  const things = (t.things ?? []).map((x) => `${x.id} (${seed.roster.find((r) => r.id === x.id)?.kind === "creature" ? "a creature that acts" : "a designed OBJECT"}: ${x.what})`).join("; ");
  const lines = t.scenes.map((s, i) => `${i + 1}. [${s.narrated === true || !s.speaker ? "NARRATION" : `${s.speaker} speaks`}] ${s.voiceover || "(no words: a silent shot)"}${s.shot ? `  (THE USER'S OWN SHOT, word for word, the authority on what is seen: ${s.shot})` : s.subtext ? `  (SEEN: ${s.subtext})` : ""}${s.place?.kind ? `  (writer's place note: ${s.place.kind}, ${s.place.time})` : ""}`).join("\n");
  return `Story: ${seed.logline}
Tone: ${seed.tone || "light"}${p?.places?.length ? `\nPlaces the writer imagined: ${p.places.map((x) => `${x.name}: ${x.look}`).join(" / ")}` : ""}
${t.direction ? `DIRECTION from the user for the whole video (follow it): ${t.direction}\n` : ""}Cast: ${seed.people === "none" ? "nobody is seen (a narrator tells it): present is always []" : cast || "none"}${things ? `\nAlready designed: ${things}` : ""}
The script (${t.scenes.length} lines, so ${t.scenes.length} scenes):
${lines}

Write the brief. Return the JSON now.`;
}

/** the brief's schema with the kit's reel-wide fields (tone, music, voices): the brief itself is read as before */
const SupervisorKitSchema = SupervisorSchema.extend({ ...KitReelSchema, ...RecipesSchema, ...PeopleSchema, ...WorldSchema });
/** the world block with only words of the closed lists and people of the cast in it; the ledger still has the last word (worldwords.ts) */
export function worldAnswer(raw: WorldRaw[] | undefined, t: SceneTimeline): WorldAnswer {
  const one = <T extends string>(all: readonly T[], v: string | undefined) => { const s = v?.trim().toLowerCase(); return (all as readonly string[]).includes(s ?? "") ? (s as T) : undefined; }, cast = new Set([...(t.characters ?? []).map((c) => c.id), ...(t.things ?? []).map((x) => x.id)]), W = WORLD_WORDS;
  return (raw ?? []).flatMap((r) => {
    const scene = Math.round(r.scene ?? r.n ?? 0); if (scene < 1 || scene > t.scenes.length) return [];
    const support = r.support.flatMap((s) => { const who = (s.who ?? "").toLowerCase(), by = one(W.by, s.by), move = one(W.move, s.move); return cast.has(who) && by ? [{ who, by, ...(s.on ? { on: s.on.toLowerCase() } : {}), ...(move ? { move } : {}) }] : []; });
    const out = { shell: one(W.shell, r.shell), ground: one(W.ground, r.ground), horizon: one(W.horizon, r.horizon), medium: one(W.medium, r.medium), surface: one(W.surface, r.surface), force: one(W.force, r.force), from: r.from?.toLowerCase() || undefined, size: r.size && r.size > 0 ? r.size : undefined, goal: one(W.goal, r.goal), crowd: one(W.crowd, r.crowd), ...(support.length ? { support } : {}) };
    return [{ scene, ...(Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as Omit<WorldAnswer[number], "scene">) }];
  });
}

/**
 * The brief, and the kit's reel-wide choices the Supervisor made alongside it (`kit`, empty when it fell back:
 * the code then reads them from the script's words, src/lib/studio/kit.ts).
 */
export async function superviseScript(call: Caller | null, t: SceneTimeline, seed: Brief, deadline?: number, maxAttempts?: number): Promise<{ brief: Brief; source: Source; kit: KitReelRaw & { recipes?: (PlaceRecipeRaw | undefined)[]; people?: PersonRaw[]; world?: WorldAnswer } }> {
  let kit: KitReelRaw & { recipes?: (PlaceRecipeRaw | undefined)[]; people?: PersonRaw[]; world?: WorldAnswer } = {};
  const { value, source } = await ask(call, "brief", {
    system: supervisorSystem(), user: supervisorUser(t, seed), schema: SupervisorKitSchema,
    repair: (raw) => { const b = repairBrief(raw, seed, t); kit = b ? { tone: raw.tone, music: raw.music, format: raw.format, voices: raw.voices, people: raw.people, world: worldAnswer(raw.world, t), /* by the place itself: one that nobody plays in was dropped, one of the script's own was added */ recipes: b.places.map((p) => raw.recipes.find((r) => r.place && r.place.toLowerCase() === p.id)) } : {}; return b; },
    fallback: () => { kit = {}; return seed; },
    maxTokens: STAFF.brief.maxTokens, temperature: STAFF.brief.temperature, timeoutMs: STAFF.brief.timeoutMs, deadline, maxAttempts, label: "script supervisor",
  });
  return { brief: value, source, kit };
}
