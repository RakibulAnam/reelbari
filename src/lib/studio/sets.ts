import { FORMS } from "./forms";
import { isMountPart, mountOf } from "./mount";
import { z } from "zod";
import type { SetPlan } from "../../remotion/stage/catalog";
import type { Build } from "../../remotion/stage/design";
import { arr, ask, pick, str, type Caller, type Source } from "./ask";
import { guessKind, ownPlace, pieceId, type Brief, type BriefPlace, type BriefScene, type Look, type Use } from "./brief";
import type { BuiltPiece } from "./builds";
import { STAFF } from "./staff";
import { headPhrase } from "../story/sense"; import { BY_NATURE, OPEN_BARE, ROOM_BARE, VILLAGE_WORDS, bareId, bareOf, landIn, literal, matchRecipe, MOONLESS, modsFromText, placeWord, besideIn, passedIn, thingsIn, withThings } from "../../remotion/place/words"; import { setThing } from "../../remotion/place/things";
import { ANY_IDS, recipeOf } from "../../remotion/place/recipes";
import { CONDITIONS, CROWDS, PLACE_WEATHERS, SEASONS, WEALTHS } from "../../remotion/place/types";
import { ERA_YEARS } from "../../remotion/kit/era";
import type { PlaceRecipeRaw } from "./supervisor";
import { withPackRecipe, type ReelPack } from "./kit6";

/**
 * The Set Designer: puts a place's built pieces where the action needs them (left, centre or right), and says
 * in a sentence what the place looks like. It adds nothing: a set holds only what the Supervisor ordered.
 * Walls and floor come from the Art Director; the light comes from the time of day (lightFor, no model).
 */
export const SLOTS = ["left", "center", "right"] as const;
export type Slot = (typeof SLOTS)[number];
export type Placement = { look: string; pieces: { build: string; slot: Slot }[] };
export const PlacementSchema = z.object({ look: str(300), pieces: arr(z.object({ build: str(40), id: str(40), slot: str(8) }), 8) });

export function setDesignerSystem(): string {
  return `${STAFF.sets.opening}
You place the pieces that were built for ONE place of the script, so the viewer reads the place at a glance and the actors have room to act in front. You also describe the place in one sentence.
You do NOT decide: which pieces exist (use exactly the ones listed, add none, drop none), colours, acting, camera.

slot: left | center | right. The stage is narrow (a phone screen):
- The piece the action uses most goes in the center or where the scene's main person will be.
- A doorway goes to one side (people enter from there). A counter or stall goes to one side so the customer has room.
- Spread the pieces; two big pieces never share a slot. Pieces that hang on the wall may share a slot with low furniture.

Example place: a bedroom at night. Pieces: bed (bed, large), window (wall, medium), door (doorway, large). Action: a boy lies in bed with his phone; his mother knocks and comes in.
Example answer: {"look":"A small tidy bedroom lit only by the window and the boy's phone.","pieces":[{"build":"bed","slot":"left"},{"build":"window","slot":"center"},{"build":"door","slot":"right"}]}

Return ONLY JSON: { "look", "pieces": [ { "build", "slot" } ] }`;
}

/** where a piece goes when nobody said: by what it is for */
const HOME: Record<Use, Slot[]> = { doorway: ["right", "left", "center"], counter: ["right", "left", "center"], bed: ["left", "center", "right"], seat: ["center", "left", "right"], table: ["center", "left", "right"], vehicle: ["center", "right", "left"], screen: ["center", "left", "right"], light: ["left", "right", "center"], wall: ["center", "left", "right"], decor: ["left", "right", "center"] };

/** Every ordered piece gets a slot: the designer's where it is usable, big pieces never two to a slot while a slot is free. */
export function repairPlacement(raw: PlacementRaw | null, place: BriefPlace, built: BuiltPiece[]): Placement {
  const hung = (b: BuiltPiece) => b.build?.hangs !== undefined || b.order.use === "wall";
  const taken = new Map<Slot, number>();
  const out: Placement["pieces"] = [];
  const put = (b: BuiltPiece, want?: Slot) => {
    const order = [...(want ? [want] : []), ...HOME[b.order.use]].filter((s, i, l) => l.indexOf(s) === i);
    const slot = hung(b) ? order[0] : order.find((s) => !taken.has(s)) ?? [...SLOTS].sort((x, y) => (taken.get(x) ?? 0) - (taken.get(y) ?? 0))[0];
    if (!hung(b)) taken.set(slot, (taken.get(slot) ?? 0) + 1);
    out.push({ build: b.order.id, slot });
  };
  const asked = (raw?.pieces ?? []).map((p) => ({ id: pieceId(p.build || p.id), slot: (SLOTS as readonly string[]).includes((p.slot ?? "").toLowerCase()) ? ((p.slot ?? "").toLowerCase() as Slot) : pick(SLOTS, p.slot === "centre" || p.slot === "middle" ? "center" : p.slot, "center") }));
  for (const a of asked) { const b = built.find((x) => x.order.id === a.id); if (b && !out.some((o) => o.build === a.id)) put(b, a.slot); }
  // what the scenes use is placed before what only dresses the place
  for (const b of [...built].sort((x, y) => y.order.usedBy.length - x.order.usedBy.length)) if (!out.some((o) => o.build === b.order.id)) put(b);
  return { look: (raw?.look ?? "").slice(0, 300) || `${place.name}: ${built.map((b) => b.order.what).join(", ")}`.slice(0, 300), pieces: out };
}

export type PlacementRaw = { look?: string; pieces: { build?: string; id?: string; slot?: string }[] };
/**
 * Asks where the place's pieces go. It works from the orders alone, so it runs beside the Set Builder; the
 * answer is settled by repairPlacement once the pieces are built. Null = nobody answered (the code places them).
 */
export async function designSet(call: Caller | null, brief: Brief, pi: number, deadline?: number): Promise<{ raw: PlacementRaw | null; source: Source | "code" }> {
  const place = brief.places[pi];
  // one piece, or none: there is nothing to decide
  if (place.pieces.length < 2) return { raw: null, source: "code" };
  const lines = brief.scenes.filter((s) => s.place === pi).map((s) => `- ${s.line}${s.focus ? ` (about: ${s.focus})` : ""}${s.event !== "none" ? ` [${s.event}]` : ""}`).join("\n");
  const { value, source } = await ask<PlacementRaw, PlacementRaw | null>(call, "sets", {
    system: setDesignerSystem(),
    user: `Place: ${place.name} (${place.kind}, ${place.indoor ? "indoors" : "outdoors"}, ${place.time}).\nPieces: ${place.pieces.map((c) => `${c.id} (${c.use}, ${c.size}: ${c.what})`).join("; ")}\nAction here:\n${lines}\n\nPlace them. Return the JSON now.`,
    schema: PlacementSchema,
    repair: (raw) => (raw.pieces.some((p) => place.pieces.some((c) => c.id === pieceId(p.build || p.id))) ? raw : null),
    fallback: () => null,
    maxTokens: STAFF.sets.maxTokens, temperature: STAFF.sets.temperature, timeoutMs: STAFF.sets.timeoutMs, deadline, label: `set designer (${place.name})`,
  });
  return { raw: value, source };
}

/**
 * Lighting, in code: the time of day, and whether the room's own lights are on. A night scene somebody
 * sleeps or hides in is dark (the moon, a phone, a screen light it); any other night indoors is lit.
 * `practicals` are pieces to switch on at the start (a TV, a lamp).
 */
export function lightFor(place: BriefPlace, scenes: BriefScene[], built: BuiltPiece[] = []): { light: SetPlan["light"]; practicals: string[] } {
  const text = scenes.map((s) => `${s.line} ${s.seen ?? ""}`).join(" ");
  const dark = /ঘুমা|ঘুমি|ঘুমে|লুকিয়ে|লুকিয়ে|চুপিচুপি|ভূত|sleep|asleep|secret|ghost|hid(e|ing)/i.test(text) || scenes.filter((s) => s.emotion === "sleepy").length * 2 > scenes.length;
  // a room the script calls dark IS dark, whatever the hour: lit only by its screens and lamps
  // (dark stairs outside, a dark street through the window: the room itself is not dark; lights going out later is an event of its own)
  const inside = (scenes[0]?.seen ?? "").split(/[,;।.]/).filter((x) => !/বাইরে|জানালা|রাস্তা|সিঁড়ি|সিঁড়ি|আকাশ|outside|window|street|stairs/i.test(x)).join(". ") + ` ${place.name}`.split(/[,;।]/).filter((x) => !/বাইরে|সিঁড়ি|সিঁড়ি|outside|stairs/i.test(x)).join(". ");
  const blackout = place.indoor && /\b(dark|darkened|pitch[- ]black|lights? off|in the dark)\b|অন্ধকার/i.test(inside);
  // space and the moon have a black sky at noon, and a cabin among the stars has its lamps on
  const dark0 = ownPlace(place)?.is.night;
  const light: SetPlan["light"] = dark0 ? (place.indoor ? "lit" : "night") : blackout ? "night" : place.time === "day" ? "day" : place.time === "evening" ? "evening" : place.indoor && !dark ? "lit" : "night";
  const practicals = light === "day" ? [] : built.filter((b) => b.order.use === "screen" || b.order.use === "light" || b.kit === "tv").map((b) => b.order.id);
  return { light, practicals };
}

/**
 * The place recipe a set is built from (MASTER item 15; src/remotion/place): chosen in code from the place's name,
 * kind and what its scenes say, never asked of a model. The planner's own kind decides when the words say nothing
 * (a "bedroom" with no other clue is a city bedroom, a "village" a homestead yard). A place nobody can name gets no
 * other place in its stead: it is a bare one, of the ground and the horizon its words tell (place/words.ts placeWord). The modifiers the words imply
 * (a rainy night, winter fog, Eid) ride along. The stage draws the set from the recipe once it reads the field;
 * until then the field is carried and ignored, so nothing about today's render changes.
 */
const KIND_RECIPE: Record<string, string> = {
  bedroom: "bedroom_city", living: "living_room", kitchen: "kitchen_modern", classroom: "classroom", office: "office", shop: "grocery_shop",
  hospital: "hospital_ward", restaurant: "tea_stall_inside", street: "dhaka_street", market: "bazaar", village: "village_yard", field: "field",
  river: "river", rooftop: "rooftop", park: "field", gym: bareId({ ...ROOM_BARE, ground: "planks" }),
};
/**
 * The same kinds of places when the story is not set in Bangladesh: homes, streets, shops of no particular country
 * (place/recipes.ts ANY). A mosque, a banyan or a launch the script names is drawn as itself wherever it stands.
 */
const ELSEWHERE: Record<string, string> = {
  bedroom_city: "home_bedroom", bedroom_village: "home_bedroom", living_room: "home_living", kitchen_modern: "home_kitchen", kitchen_village: "village_kitchen_old", classroom: "school_room", office: "office_open", boss_cabin: "office_own", grocery_shop: "shop_aisle", hospital_ward: "clinic_ward", tea_stall_inside: "cafe_diner", dhaka_street: "city_street",
  old_dhaka_lane: "town_lane", bazaar: "market_square", school_yard: "school_front", village_yard: "village_green", village_path: "country_road", field: "meadow", river: "river_side", ghat: "river_side", rooftop: "flat_roof", beach: "sea_beach", forest: "pine_woods", corridor: "home_hall", wedding_hall: "party_hall", lockup: "cell_room", launch_cabin: "ship_cabin",
};
/** nearer than the kind says: words of a place → one of any country */
const NEARER: [RegExp, string, boolean][] = [
  [/\bbath ?room|\bshower\b|\btoilet|\brest ?room/i, "home_bathroom", true], [/\bgym\b|\bfitness|\bwork ?out/i, "gym_hall", true], [/\bschool (?:corridor|hall(?:way)?)|\blockers?\b/i, "school_hall", true], [/\bcourt ?(?:room|house)\b|\bjudge\b|\btrial\b/i, "court_hall", true], [/\bairport|\bdeparture (?:gate|lounge)/i, "airport_gate", true], [/\bgarage|\bmechanic/i, "garage_shop", true], [/\bwarehouse|\bfactory|\bstore ?room|\bdepot/i, "store_house", true], [/\b(?:hospital|clinic|surgery)\b/i, "clinic_ward", true], [/(?<!\b(?:blood|river|sand|food|canal|eye|milk) )\bbank\b(?! of)/i, "bank_hall", true], [/\bcaf[eé]|\bdiner|\bcoffee (?:shop|house)|\brestaurant|\bpizzeria|\bbakery|\bpub\b/i, "cafe_diner", true], [/\bhall ?way|\bstair\w*|\blanding\b/i, "home_hall", true], [/\bclinic|\bdoctor'?s|\bhospital|\bsurgery/i, "clinic_ward", true], [/\bsuper ?market|\bgrocer\w*|\bstore\b|\bshop\b/i, "shop_aisle", true],
  [/\b(?:train|railway|subway|metro) (?:station|platform)|\bstation platform|\bplatform\b/i, "station_platform", false], [/\bsuburb\w*|\bneighbou?r\w*|\bdrive ?way|\bfront (?:yard|garden|porch|lawn)|\bcul-de-sac/i, "suburb_street", false], [/\bback[ -]?yard|\bback garden|(?<!\btea[ -])\bgarden\b/i, "back_garden", false], [/\bpark\b(?!ing)|\bplay ?ground/i, "park_green", false], [/\balley|\bcobble\w*|\bold town/i, "town_lane", false], [/\bmarket|\bsquare\b|\bplaza/i, "market_square", false], [/\b(?:country|dirt|dusty|earth(?:en)?|mud(?:dy)?|village|rural|gravel|sandy|farm)\b(?: [\w-]+){0,2} (?:road|lane|path|track|trail)\b|\bfoot ?path\b|\bhigh ?way|\broad ?side/i, "country_road", false], [/\bfarm\w*|\bmeadow|\bfields?\b(?! hospital)/i, "meadow", false], [/\bvillage/i, "village_green", false],
];
/** words that set a story in Bangladesh or among its people, in English letters */
const BANGLA_LAND = /\b(?:bangla\w*|bengal\w*|dhaka|chittagong|chattogram|sylhet|khulna|rajshahi|barisha?l|cox'?s bazar|sundarbans?|padma|meghna|jamuna|rickshaw\w*|haat|bazaa?r|ghat|mudi|dokan|adda|bhaat|lungi|sar(?:i|ee)s?|taka|uthan|nouka|cng|tea ?stall|paddy|bhai|apa|chacha|khala)\b/i;
/** The story plays somewhere else: its words say so by their language and by what they name. `country`: the story's world, when the caller knows it (lib/world) */
const elsewhere = (words: string, country?: string): boolean => (country ? country !== "bd" && country !== "in" : !/[\u0980-\u09ff]/.test(words) && !BANGLA_LAND.test(words));
/** places that are busy by nature, and words that say a place is thronged */
const THRONG_PLACE = /bazaar|market|haat|station|terminal|ghat|fair|mela|stadium|bus_inside|train|launch|mosque|eid|puja|festival|wedding|rally|street/;
const THRONG_WORDS = /\b(?:crowd(?:s|ed)?|busy|packed|thronged|bustling|rush|jam|queue|audience|spectators|everyone|whole (?:village|school|class)|people)\b|ভিড়|জনতা|লোকজন|মানুষ|দর্শক|গ্রামবাসী|সবাই|হাট|বাজার|মেলা/i;
const TIME_HOUR: Record<BriefPlace["time"], number> = { day: 12, evening: 18.3, night: 22 };
/** the modifiers a role may name, each checked against the place system's own lists */
const MOD_LISTS: Record<string, readonly string[]> = { season: SEASONS, weather: PLACE_WEATHERS, condition: CONDITIONS, wealth: WEALTHS, crowd: CROWDS, era: Object.keys(ERA_YEARS) };
/** what a place is on: the record's word (story/stage/order.ts), or its own name */
const carrierOf = (place: BriefPlace) => place.mount ?? (place.indoor ? undefined : mountOf(`${place.name}, ${place.detail ?? ""}`)), /* (at a station the train stands, and the station is there) */ standsAt = (place: BriefPlace) => !!place.mount?.still && !mountOf(place.name);
/** what lies round a roof, a deck, a wing: the land of its words, the open sea or the clouds, going past while it goes. What stands along the way belongs to the carrier (world/kits/mount.ts) */
function underway(place: BriefPlace, m: NonNullable<BriefPlace["mount"]>, said: string): ReturnType<typeof recipeFor> {
  const words = `${place.name} ${place.detail ?? ""}`, l = landIn(words, said), dry = l.shell === "open" && !/^(?:water|cloud|none|planks|metal|tiles)$/.test(l.ground) && l.horizon !== "stars" ? l : undefined, id = bareId(m.over === "water" ? { shell: "open", ground: "water", horizon: "sea" } : m.over === "cloud" ? { shell: "open", ground: "cloud", horizon: "sky" } : { shell: "open", ground: dry && dry.ground !== "earth" ? dry.ground : "grass", horizon: /\b(?:city|town|street|downtown)\b|শহর/i.test(words) ? "city" : dry && /^(?:mountains|forest|city)$/.test(dry.horizon) ? dry.horizon : "hills" }), w = modsFromText(words).weather;
  return { id, time: TIME_HOUR[place.time] ?? 12, ...(typeof w === "string" ? { weather: w } : {}), ...(m.still || m.over !== "land" ? {} : { travel: /cart|tractor/.test(m.noun) ? 1.5 : 9 }) };
}
const moonless = (place: BriefPlace, scenes: BriefScene[], said: string): boolean => !place.indoor && place.time !== "day" && MOONLESS.test(`${place.name} ${place.detail ?? ""} ${said} ${scenes.map((q) => q.line).join(" ")}`.normalize("NFC"));
/** where a game is played nothing stands in the way of it: benches, boards and dugouts are at its edge */
export function besideThePitch(plan: SetPlan, place: BriefPlace): void {
  const name = `${place.name} ${place.detail ?? ""}`; if (place.indoor || !/\b(?:pitch|playing field|cricket|football|soccer|hockey|rugby|baseball|stadium|sports? (?:field|ground)|school field|playground match)\b/i.test(name)) return;
  let left = !plan.pieces.some((p) => p.x < 25); for (const p of plan.pieces) if (p.x > 25 && p.x < 75 && !/goal|net|wicket|stumps?|basket|hoop|posts?/.test(p.id)) { p.x = left ? 9 : 91; left = !left; }
}
/** a shop somebody stands before or drives past is its front on the street */
const FRONT = /\b(?:bakery|bakers?|shop|store|caf[eé]|restaurant|pharmacy|butchers?|grocers?|grocery|barber\w*|supermarket|post office)(?:'s)?(?: (?:front|window|door|entrance|street))?\b/i;
/** The place itself is the first part of what is told of it: a jungle with a rock face is a jungle, and the rock stands in it. Only a first part that names no place (a "quiet spot by the river") leaves the word to the rest. */
function headed(place: BriefPlace): BriefPlace {
  if (!place.detail) return place; const head = headPhrase(place.name), t = ` ${head} `; if (head === place.name || !(matchRecipe(head).score > 0 || placeWord(head, true) || NEARER.some(([re]) => re.test(t)) || guessKind(head) !== "other" || landIn(head).ground !== OPEN_BARE.ground || landIn(head).horizon !== OPEN_BARE.horizon)) return place;
  return { ...place, name: head, detail: head };
}
/** a building seen from the street, as high as the words say: ten storeys are no hut */
const STOREYS = /\b(?:(\d+)|(three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred))[- ]?(?:stor(?:e?y|e?ys|ies|eyed|ied)|floors?)\b|\b(?:high[- ]?rise|sky ?scraper|tower block|tall (?:\w+ )?building|office (?:tower|block)|multi[- ]?stor\w+)\b/i;
export const tallIn = (what: string): boolean => { const m = STOREYS.exec(what); return !!m && (!m[1] || +m[1] > 2); };
const seenWhole = (what: string): string[] => (tallIn(what) ? [/\b(?:flats?|apartments?|residential|hotel)\b/i.test(what) ? "flats" : "office_block"] : []);
export function recipeFor(all: BriefPlace, scenes: BriefScene[] = [], ai?: PlaceRecipeRaw, country?: string): { id: string; time: number; [k: string]: string | number } {
  const said = scenes.map((s) => `${s.seen ?? ""}`).join(" "), place = headed(all), full = `${all.name} ${all.detail ?? ""}`;
  const on = carrierOf(all); if (on && !standsAt(all)) return { ...underway(all, on, said), ...(moonless(place, scenes, said) ? { air: "moonless" } : {}) };
  if (place.bridge) { const w = full, dry = /\b(?:rail\w*|valley|gorge|canyon|ravine|highway|motorway)\b/i.test(w) && !/river|water|canal|sea|lake/i.test(w), sky = modsFromText(w).weather; return { id: bareId(place.bridge === "broken" ? { shell: "open", ground: "earth", horizon: dry ? "hills" : "sea" } : { shell: "open", ground: "road", horizon: dry ? "hills" : "sea" }, place.bridge === "broken" ? ["rocks"] : ["road_bridge", ...(place.bridge === "cracked" ? ["road_crack.2"] : [])]), time: TIME_HOUR[place.time] ?? 12, ...(typeof sky === "string" ? { weather: sky } : {}) }; }
  const named = matchRecipe(place.name);
  // the writer's own words for the place pick among the recipes of its kind (a clay stove makes the kitchen a village one);
  // a judge at home does not turn his bedroom into a court
  const told0 = place.detail ? matchRecipe(place.detail) : null, sort = place.kind as string;
  const ofKind = (r: { id: string; tags: readonly string[]; words: readonly string[] }) => sort === "other" || r.id === KIND_RECIPE[sort] || r.tags.includes(sort) || r.id.includes(sort) || r.words.some((w) => w === sort);
  const detailed = told0 && told0.score > 0 && (ofKind(told0.recipe) || told0.recipe.group === "vehicle") ? told0 : null;
  // the place's own name decides first; its scenes only when neither says anything
  const m = detailed ?? (place.detail && sort !== "other" ? (named.score > 0 && ofKind(named.recipe) ? named : { ...named, score: 0 }) : named.score > 0 ? named : matchRecipe(`${place.name} ${said}`));
  const lane = place.kind === "street" && place.backdrop === "village" ? (/বটগাছ|banyan/i.test(`${place.name} ${said}`) ? "banyan_spot" : "village_path") : undefined;
  // the moon, the sea floor, a boxing ring: true and bare, whatever else was guessed (a beach and a forest are drawn by recipes of their own)
  const open = place.kind === "other" || !place.indoor && /^(?:field|river|park|street)$/.test(sort), told1 = ownPlace(place) ?? (open ? placeWord(said) : undefined), out = (w: { is: { shell: string } }) => w.is.shell === "open" || w.is.shell === "void";
  const word = told1 && out(told1) !== place.indoor ? told1 : undefined, words = literal(`${place.name} ${place.detail ?? ""} ${said}`), village = place.kind === "village" || !!lane || VILLAGE_WORDS.test(words);
  const byKind = lane ?? KIND_RECIPE[place.kind] ?? bareId(place.indoor ? ROOM_BARE : word?.is ?? landIn(`${place.name} ${place.detail ?? ""}`, place === all ? said : `${full} ${said}`));
  // a match that contradicts indoors/outdoors is not trusted (a "river" mentioned in a bedroom scene)
  const fits = (r: { group: string; outdoor: boolean }) => !(r.group === "interior" && !place.indoor) && !(r.outdoor && place.indoor && r.group !== "vehicle");
  // the Supervisor's recipe, when it is one of ours and fits indoors or outdoors; else what the words match; else the kind's
  const told2 = ai?.recipe ? recipeOf(ai.recipe.trim().toLowerCase().replace(/[\s-]+/g, "_")) : undefined, /* (a roof only where a roof is spoken of) */ told = told2 && /roof|terrace/.test(told2.id) && !/\b(?:roof\w*|terrace|balcony|rooftop)\b|ছাদ/i.test(`${place.name} ${place.detail ?? ""} ${said}`) ? undefined : told2;
  // (a village is drawn only where the words speak of one, whoever asks for it)
  const id0 = word && !word.drawn ? bareId(word.is, BY_NATURE[word.key]) : told && told.id !== "memory_flashback" && fits(told) && (village || !told.tags.includes("village")) && !(word?.drawn && !told.words.some((w) => w === word.key)) ? told.id : word?.drawn && recipeOf(word.key) ? word.key : m.score >= 4 && fits(m.recipe) && (village || !/village/.test(m.recipe.id)) && !(lane && m.recipe.id === "dhaka_street") ? m.recipe.id : byKind;
  const away = elsewhere(`${place.name} ${place.detail ?? ""} ${said} ${scenes.map((s) => s.line).join(" ")}`, country), where = `${place.name} ${place.detail ?? ""}`, own = told && ANY_IDS.includes(told.id) && id0 === told.id;
  // (its own name tells the place nearer than its kind does; what only happens there does not)
  // (a station and a gym look alike everywhere, and their own name is surer than "a bare floor under the sky")
  const sure = /\bgym|\bplatform\b|\bstation\b/i.test(where), near = (away || sure) && !own && (!word || sure) ? NEARER.find(([re, , inside]) => inside === place.indoor && re.test(where))?.[1] ?? (place.kind === "street" && /\bsuburb\w*|\bneighbou?rhood|\bfront (?:yard|lawn|porch)|\bdrive ?way/i.test(said) ? "suburb_street" : undefined) : undefined;
  const pool = !place.indoor && !place.afloat && (!near || near === "back_garden") && /* (a garden pond is a pond first) */ [place.name, place.detail ?? ""].some((x) => /(?:^|\s)(?:pond|lake|river|canal|stream)$|(?:পুকুর|দিঘি|নদী|খাল)$/i.test(headPhrase(x).trim())) && !recipeOf(id0)?.tags.some((q) => /^(?:water|river|sea)$/.test(q)) && !bareOf(id0) ? "river" : undefined, placed0 = pool ?? near ?? (away && /* (a jungle is no pine wood) */ !(id0 === "forest" && /\b(?:jungle|rain ?forest|tropical)\b/i.test(where)) ? ELSEWHERE[id0] ?? id0 : ANY_IDS.includes(id0) && !(sure && own) ? byKind : id0);
  // (a shop, a station seen from outside is its front, not the shelves behind it)
  const front = !place.indoor && FRONT.test(place.name.split(/,|\b(?:at|in|near|by|beside|opposite|behind)\b/)[0]) && !recipeOf(placed0)?.words.some((w) => /shop|market|bazaar|store/.test(w)), inner = !place.indoor && recipeOf(placed0)?.group === "interior" && !bareOf(placed0), placed = front ? bareId({ shell: "open", ground: /village|river|field/i.test(where) ? "earth" : "road", horizon: /village|field|hill/i.test(where) ? "hills" : "city" }, ["shopfront"]) : inner ? bareId(landIn(where, said), [/\b(?:shop|store|market|bakery|caf|pharmacy|restaurant|stall)|দোকান/i.test(where) ? "shopfront" : "house"]) : placed0;
  // what the script names there stands there, unless the set has it already or somebody carries it
  // (what a way goes past stands along it, side by side, in the order it is told: on plain ground, so that nothing hides it)
  const along = place.indoor ? [] : passedIn(full), /* (a street behind the hospital is about the hospital, not about the street's own houses) */ alone = !place.indoor && !along.length && /_street$|^village_path$/.test(placed) ? besideIn(full).filter((x) => /_front$|^schoolhouse$/.test(x)).slice(0, 1) : [], past = along.length ? along : alone, row = past.length > 1 || alone.length > 0, land0 = bareOf(placed) ? undefined : /^(?:river|boat|sea|lake|ghat)/.test(placed) ? { ...OPEN_BARE, ground: "water" as const, horizon: "hills" as const } : alone.length && /_street$/.test(placed) ? { ...landIn(full, full), ground: "road" as const, horizon: "city" as const } : landIn(full, full), by = row ? past.map((x, i) => (/^(?:river_band|paddy_rows)$/.test(x) ? x : `${x.split(".")[0]}@${i + 1}`)) : past;
  const roomy = /^(?:bare_(?:room|corridor|cabin)|home|office|shop)/.test(placed) || place.indoor, has = [...place.pieces.map((q) => `${q.id} ${q.what}`), ...scenes.map((s) => s.focus ?? "")].join(" "), id = withThings(/* (a boat on the waves is out on the water, not between the palms of a beach) */ place.afloat && /beach|shore/.test(placed) ? bareId({ shell: "open", ground: "water", horizon: "sea" }, /\brock/i.test(where) ? ["boulder.2"] : []) : row && land0 ? bareId({ ...land0, shell: "open", ground: land0.ground === "none" || /^(?:grass|earth)$/.test(land0.ground) && /\b(?:street|road|lane|city|town)\b/i.test(full) ? "road" : land0.ground }) : placed, [.../* (a hut in the snow: the hut is there) */ !place.indoor && word && bareOf(placed) && !/space|orbit/i.test(where) ? (/\b(?:shop|store)\b/i.test(place.name.split(",")[0]) ? ["shopfront"] : /\b(?:hut|cabin)\b/i.test(place.name.split(",")[0]) ? ["log_cabin"] : /\b(?:building|house)\b/i.test(place.name.split(",")[0]) ? ["house"] : []) : [], ...(place.indoor ? [] : [...(/\b(?:on|up|down) (?:a|the|its) (?:\w+ )?hill\b|\bhill ?(?:top|side)\b|\btop of (?:a|the) hill\b/i.test(full) ? ["hill_road"] : []), ...by, ...besideIn(full).filter((x) => !by.some((q) => q.startsWith(x))), ...seenWhole(full)]), ...thingsIn(all.detail ? full : `${full} ${said}`, has)].filter((x) => /* (a house, a ship, a tower far off stand in no room) */ !(roomy && setThing(x)?.band === "F") && /* (under a bridge there is that one; water has no second river; one landing is enough) */ !(x === "foot_bridge" && /bridge_over/.test(placed)) && !(x === "river_band" && /_water_/.test(row && land0 ? land0.ground === "water" ? "_water_" : "" : placed)) && !(x === "shopfront" && besideIn(full).some((q) => /_front$/.test(q))) && !(x === "pier" && by.some((q) => /^jetty/.test(q)))));
  const mods = modsFromText(`${all.name} ${said}`);
  // a thing on fire does not make the whole place a burnt ruin, and nobody's old uncle makes it a worn one
  if (mods.condition === "burnt" && !/\b(?:burnt|burned|charred)\b|পোড়া|পোড়া/i.test(words)) delete mods.condition;
  if (bareOf(id)?.night) { delete mods.weather; delete mods.season; }
  const done: { id: string; time: number; [k: string]: string | number } = { id, time: bareOf(id)?.night && place.time === "day" ? 23 : TIME_HOUR[place.time] ?? 12 };
  for (const k of ["weather", "season", "condition", "era", "wealth", "crowd"] as const) { const v = mods[k]; if (typeof v === "string") done[k] = v; }
  // a modifier the Supervisor named wins over the words' guess, when it is a real one
  if (done.weather === "dust" && !/storm|dust in the air/i.test(`${place.name} ${place.detail ?? ""}`)) delete done.weather;
  if (place.weather) done.weather = place.weather;
  // (what is spilled in a kitchen is no rain in it: wet weather indoors is told, or there is none)
  if (place.indoor && !place.weather && /^(?:rain|drizzle|storm|snow|fog|flood|monsoon)/.test(`${done.weather ?? ""}`) && !/\b(?:rain\w*|storm\w*|drizzl\w*|snow\w*|fog\w*|monsoon|leak\w*)\b|বৃষ্টি|ঝড়|কুয়াশা|বর্ষা|তুষার/.test(`${place.name} ${place.detail ?? ""} ${said}`)) delete done.weather;
  /* (no wind and no dust gets down there) */ if (/^bare_cave/.test(id)) { delete done.weather; delete done.season; }
  if (moonless(place, scenes, said)) done.air = "moonless";
  for (const k of ["weather", "season", "condition", "era", "wealth", "crowd"] as const) { const v = ai?.[k]?.trim().toLowerCase().replace(/[\s-]+/g, "_"); if (v && MOD_LISTS[k].includes(v)) done[k] = v; }
  if (bareOf(id)?.night) { delete done.weather; delete done.season; } if (all.dry && /^(?:rain|drizzle|storm|snow|nor_wester)/.test(`${done.weather ?? ""}`)) delete done.weather;
  // a busy or packed place fills the background with people (and a packed one frames the picture with heads): only
  // where the words or the place itself say people throng (a bazaar, a station, a fair), never a quiet field or yard
  if ((done.crowd === "busy" || done.crowd === "packed") && mods.crowd !== done.crowd && !THRONG_PLACE.test(id) && !THRONG_WORDS.test(`${place.name} ${said}`)) {
    if (typeof mods.crowd === "string") done.crowd = mods.crowd; else delete done.crowd;
  }
  return done;
}

/** the stage is about 320 cm wide in the builds' own centimetres, and the engine keeps 11 cm between pieces */
const STAGE_CM = 320, GAP_CM = 11;
const SLOT_X: Record<Slot, number> = { left: 20, center: 50, right: 80 };
/** a plain known form (forms.ts) is itself, also when somebody designed a picture of it: its surface and its opening are known */
const plain = (b: BuiltPiece) => !!b.build && FORMS.some((f) => f.what === b.build!.what);
/** this seat belongs to that table: made for it, or the only seat beside the only table */
export const chairOf = (seat: string, table: string, all: readonly string[]): boolean => seat !== table && (new RegExp(`^${table}-?chair2?$`).test(seat) || all.length === 2 && /(?:chair|stool)$/.test(seat) && /(?:table|desk)$/.test(table));
/** a kit piece's width on the same scale (catalog.ts draws 3.3 px per cm) */
const widthOf = (b: BuiltPiece) => b.build?.size[0] ?? (b.kit ? 150 : 75);
/** a build made narrower (x only: heights, and so where people sit, stay true) */
function narrowed(b: Build, k: number): Build {
  const r = (v: number) => Math.round(v * 10) / 10;
  return { ...b, size: [r(Math.max(10, b.size[0] * k)), b.size[1], b.size[2]], ...(b.seatX ? { seatX: b.seatX.map((x) => r(x * k)) } : {}), parts: b.parts.map((p) => ({ ...p, at: [r(p.at[0] * k), p.at[1], p.at[2]] as Build["parts"][number]["at"], size: [r(Math.max(1, p.size[0] * k)), p.size[1], p.size[2]] as Build["parts"][number]["size"] })) };
}

/**
 * The set the engine plays in: wall and floor from the Art Director, light from lightFor, and each piece as
 * `{ kind: "built", build }` (or the kit's piece, or a designed thing) at the x its slot gives. Pieces that
 * stand on the floor must fit across the stage: when they do not, what no scene uses is left out first.
 */
const HOUSEHOLD: [RegExp, string][] = [[/\b(?:cooker|stove|hob|oven|range)\b|চুলা/i, "cooker"], [/\b(?:kitchen )?(?:sink|worktop|kitchen counter|kitchen cabinets?)\b/i, "worktop"], [/\bwash ?basin\b/i, "wash_unit"], [/\b(?:refrigerator|fridge)\b|ফ্রিজ/i, "fridge"], [/\b(?:wall |round )?clock\b|দেয়ালঘড়ি/i, "round_clock"], [/\bwindow\b|জানালা/i, "sash_window"], [/\bwindow\b|জানালা/i, "wide_window"], [/\bfiling cabinet\b/i, "filing"], [/\b(?:book ?case|book ?shelf)\b/i, "book_case"], [/\bfireplace\b/i, "fireplace"], [/\bwardrobe\b/i, "wardrobe"], [/\b(?:white ?board)\b/i, "white_board"], [/\bbath ?tub\b/i, "bath_tub"]];
/** the things some words name, as the places call them (place/things.ts) */
const sameThings = (words: string): string[] => [...thingsIn(words), ...HOUSEHOLD.filter(([r]) => new RegExp(r.source.normalize("NFC"), r.flags).test(words.normalize("NFC"))).map(([, id]) => id)];
/** what a place of any country is certain to have standing in it (what it has only now and then does not count) */
function ownThings(id: unknown): Set<string> {
  const at = String(id ?? "").split("~"), r = ANY_IDS.includes(at[0]) ? recipeOf(id) : undefined;
  return new Set(Object.values(r?.layers ?? {}).flatMap((l) => (l as { from: string[]; p?: number }[]).filter((s) => s.from.length === 1 && (s.p ?? 1) >= 1).map((s) => s.from[0])));
}

export function planSet(place: BriefPlace, look: Look, pi: number, placement: Placement, built: BuiltPiece[], scenes: BriefScene[], things: Map<string, string>, recipe?: PlaceRecipeRaw, reel?: ReelPack, country?: string): { plan: SetPlan; builds: Build[]; pieces: BuiltPiece[] } {
  const hung = (b: BuiltPiece) => b.build?.hangs !== undefined;
  let keep = placement.pieces.flatMap((p) => { const b = built.find((x) => x.order.id === p.build); return b ? [{ b, slot: p.slot }] : []; });
  const mount = carrierOf(place); if (mount) keep = keep.filter((k) => /rail(?:ing)?$/.test(k.b.order.id) || !isMountPart(k.b.order.id, mount) && !isMountPart((k.b.order.what ?? "").split(" ").pop()!, mount));
  const floorOf = () => keep.filter((k) => !hung(k.b));
  // what something is kicked, thrown or swung AT is the point of its scene: it is the last thing ever left out
  const aimedAt = new Set(scenes.flatMap((sc) => (sc.happens ?? []).map((h) => h.to ?? "")));
  // a designed prop standing in the set (no build of its own) is small: it is never what pushes the furniture out,
  // and the last piece of real furniture is never dropped (a place with nothing in it reads as nowhere)
  const furniture = (k: (typeof keep)[number]) => !!(k.b.build || k.b.kit);
  const spare = (list: typeof keep) => {
    const free = list.filter((k) => !aimedAt.has(k.b.order.id));
    const pool = free.length ? free : list;
    const props = pool.filter((k) => !furniture(k));
    if (props.length) return props;
    return floorOf().filter(furniture).length > 1 ? pool : pool.filter((k) => !furniture(k)).length ? pool.filter((k) => !furniture(k)) : pool;
  };
  const over = () => floorOf().reduce((s, k) => s + widthOf(k.b), 0) + GAP_CM * Math.max(0, floorOf().length - 1) - STAGE_CM;
  // too much for the stage: what no scene uses goes first; then everything is made a little narrower; then the least used goes
  while (over() > 0 && floorOf().length > 1 && floorOf().some((k) => !k.b.order.usedBy.length)) {
    const drop = spare(floorOf().filter((k) => !k.b.order.usedBy.length)).sort((x, y) => widthOf(y.b) - widthOf(x.b))[0];
    keep = keep.filter((k) => k !== drop);
  }
  // (what somebody sits or lies on keeps its length: the wardrobe beside it gives way first)
  if (over() > 0) { const gives = (k: (typeof keep)[number]) => !hung(k.b) && !!k.b.build && !k.b.order.bears, l = floorOf().filter(gives), sum = l.reduce((s, k) => s + widthOf(k.b), 0); if (sum) { const k = Math.max(0.6, (sum - over()) / sum); if (l.length < floorOf().length) keep = keep.map((x) => (l.includes(x) ? { ...x, b: { ...x.b, build: narrowed(x.b.build!, k) } } : x)); } }
  for (let pass = 0; pass < 4 && over() > 0; pass++) {
    const total = floorOf().reduce((s, k) => s + widthOf(k.b), 0);
    const k = (total - over()) / total;
    if (k >= 0.72) { keep = keep.map((x) => (hung(x.b) || !x.b.build ? x : { ...x, b: { ...x.b, build: narrowed(x.b.build, k - 0.01) } })); if (floorOf().every((x) => x.b.build)) break; }
    if (over() > 0 && floorOf().filter(furniture).length === 1 && floorOf().length === 1) { keep = keep.map((x) => (hung(x.b) || !x.b.build ? x : { ...x, b: { ...x.b, build: narrowed(x.b.build, (STAGE_CM - 10) / widthOf(x.b)) } })); break; }
    // (what a scene uses is made narrower once more and then stands closer: a place without its table is a worse place than a tight one)
    if (over() > 0 && floorOf().every((x) => x.b.order.usedBy.length)) { if (pass > 1) break; keep = keep.map((x) => (hung(x.b) || !x.b.build ? x : { ...x, b: { ...x.b, build: narrowed(x.b.build, 0.85) } })); continue; }
    if (over() > 0 && floorOf().length > 1) { const free = floorOf().filter((x) => !x.b.order.usedBy.length), drop = spare(free.length ? free : [...floorOf()]).sort((x, y) => x.b.order.usedBy.length - y.b.order.usedBy.length || widthOf(y.b) - widthOf(x.b))[0]; keep = keep.filter((x) => x !== drop); }
  }
  // an outdoor place composed from a recipe draws its own trees, banana plants and bushes (place/parts/veg.tsx):
  // a box-built stand-in for them would stand in front of the real ones, so greenery that is only decor is left out
  // Phase 6–7: a reel set in a pack's world (a tea garden, 1920s Calcutta, an Edo village) composes its places from the
  // pack's own recipes where the words fit, and an outdoor place takes the region it is in (kit6.ts)
  const placeRecipe = reel ? withPackRecipe(recipeFor(place, scenes, recipe, country), place, scenes, recipe, reel) : recipeFor(place, scenes, recipe, country);
  if (!place.indoor) {
    const green = /\b(?:trees?|banana|palms?|bamboo|bush(?:es)?|shrubs?|plants?|grass|flowers?|hedge|foliage|leaves)\b|গাছ|কলা|বাঁশ|ঝোপ/i;
    const decorGreen = (k: (typeof keep)[number]) => !k.b.kit && !things.has(k.b.order.id) && !aimedAt.has(k.b.order.id) && k.b.order.use === "decor" && green.test(`${k.b.order.id} ${k.b.order.what ?? ""}`);
    // even when that leaves the set bare: the composed place itself is the set (it has its own trees and plants)
    keep = keep.filter((k) => !decorGreen(k));
  }
  // a place that has its own cooker, sink or bus shelter needs no second one built in front of it (the country is given)
  if (country) { const own = ownThings(placeRecipe?.id); if (own.size) keep = keep.filter((k) => !(k.b.kit !== "window" && /* (a tree somebody uses, by the name needs.ts gives it) */ k.b.order.what !== "big shady tree with a low limb" && /* (nor a window something lies in or somebody sits in) */ !/^window(?: with a sill)?$/.test(k.b.order.what ?? "") && /^(?:decor|wall|light|screen)$/.test(k.b.order.use) && !things.has(k.b.order.id) && !aimedAt.has(k.b.order.id) && sameThings(`${k.b.order.id.replace(/[-_]+/g, " ")} ${k.b.order.what}`).some((id) => own.has(id)))); }
  const rank = (s: Slot) => SLOTS.indexOf(s);
  const floor = keep.filter((k) => !hung(k.b)).sort((x, y) => rank(x.slot) - rank(y.slot));
  const crowded = floor.length > 3 || new Set(floor.map((k) => k.slot)).size < floor.length;
  const xOf = new Map<string, number>();
  /* (what stands there alone, and is climbed or gone through, has room on both sides) */ if (floor.length === 1 && /(?:^|-)(?:stairs|staircase|steps|puddle|well|swing|ladder|gate|bridge)$/.test(floor[0].b.order.id)) floor[0].slot = "center"; floor.forEach((k, i) => xOf.set(k.b.order.id, crowded ? Math.round(((i + 0.5) / floor.length) * 100) : SLOT_X[k.slot]));
  for (const k of keep) if (hung(k.b)) xOf.set(k.b.order.id, SLOT_X[k.slot]);
  // (the chair somebody sits on at a table stands at that table, not across the room)
  if (floor.length < 4) for (const k of floor) { const t = floor.find((q) => q !== k && chairOf(k.b.order.id, q.b.order.id, floor.map((x) => x.b.order.id))); if (!t) continue; const two = floor.filter((q) => chairOf(q.b.order.id, t.b.order.id, floor.map((x) => x.b.order.id))).length > 1; /* (hands meet over it) */ if (two && t.b.build && widthOf(t.b) > 84) t.b = { ...t.b, build: narrowed(t.b.build, 84 / widthOf(t.b)) }; const wide = widthOf(t.b), own = k.b.build ? widthOf(k.b) : 56, right = two ? /2$/.test(k.b.order.id) : xOf.get(k.b.order.id)! >= xOf.get(t.b.order.id)!, all = two ? 50 : floor.length === 2 ? 50 - ((right ? 1 : -1) * own * 50) / STAGE_CM : xOf.get(t.b.order.id)!; xOf.set(t.b.order.id, Math.round(all)); xOf.set(k.b.order.id, Math.round(Math.max(10, Math.min(90, all + ((right ? 1 : -1) * (wide + own) * 50) / STAGE_CM)))); }
  keep = keep.map((k) => floor.find((q) => q.b.order.id === k.b.order.id) ?? k);
  const { light } = lightFor(place, scenes, built);
  const surf = look.places[pi] ?? look.places[0] ?? { wall: "#bfe0d2", floor: "#b9644c" };
  const pieces = keep.map(({ b }) => {
    const x = xOf.get(b.order.id) ?? 50;
    if (things.has(b.order.id) && !plain(b)) return { id: b.order.id, kind: "thing", thing: things.get(b.order.id), x };
    if (b.kit) return { id: b.order.id, kind: b.kit, x };
    return { id: b.order.id, kind: "built", build: b.order.id, x };
  });
  const must = floor.filter((k) => k.b.order.usedBy.length).map((k) => k.b.order.id);
  const plan = { place: place.indoor ? "room" : "outdoor", light, wall: surf.wall, floor: surf.floor, backdrop: place.indoor ? "none" : place.backdrop, pieces, recipe: placeRecipe, ...(must.length ? { must } : {}) } as SetPlan;
  return { plan, builds: keep.flatMap((k) => (k.b.build && (!things.has(k.b.order.id) || plain(k.b)) ? [k.b.build] : [])), pieces: keep.map((k) => k.b) };
}
