/**
 * Checks the place system (MASTER item 15, src/remotion/place) without a browser:
 *  - the 39 P0 recipes and the memory filter exist, in the planned groups, and name only parts that exist;
 *  - ~120+ art parts across classes A–L, each drawing in three pens at several hours without throwing;
 *  - plans are deterministic per seed, differ between seeds, and keep their layout when a modifier changes;
 *  - era, culture, season, weather and condition modifiers swap and add the right parts;
 *  - free words pick sensible recipes and modifiers, in English and Bangla;
 *  - the staging field (contract.ts) is read leniently, and old sets without it are untouched;
 *  - the catalogue records are clean (the only gap is the known 3D one);
 *  - junk input never throws.
 *   npm run check:place   (or: npx tsx scripts/check-place.ts)
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  PART_CLASSES, PART_LIST, PARTS, PlaceLayer, RECIPES, matchRecipe, modsFromText, placeFor, placePlanForSet, placeSpecOf, readPlaceSpec,
  type PlacePlan,
} from "../src/remotion/place";
import { placeRecords, placeKit } from "../src/remotion/kit/places";
import { recordProblems } from "../src/remotion/kit/record";
import { recipeFor } from "../src/lib/studio/sets";
import { ANY_IDS, recipeOf } from "../src/remotion/place/recipes";
import { BY_NATURE, bareId, landIn, placeWord, thingsIn, withThings } from "../src/remotion/place/words";
import { THING_IDS, setThing } from "../src/remotion/place/things";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };
const noThrow = (what: string, fn: () => unknown) => { try { fn(); ok(true, what); } catch (e) { ok(false, `${what} (threw ${(e as Error).message})`); } };
const partsOf = (p: PlacePlan) => p.layers.flatMap((l) => l.items.map((u) => u.part));
const where = (p: PlacePlan, id: string) => p.layers.flatMap((l) => l.items).filter((u) => u.part === id).map((u) => `${u.x},${u.y},${u.s}`);

// ───────────── 1. recipes and parts ─────────────
const home = RECIPES.filter((r) => !ANY_IDS.includes(r.id));
const groups = home.reduce<Record<string, number>>((m, r) => ({ ...m, [r.group]: (m[r.group] ?? 0) + 1 }), {});
ok(home.filter((r) => r.group !== "filter").length === 39 && ANY_IDS.length >= 30, `39 P0 recipes and ${ANY_IDS.length} of any country (${RECIPES.length - 1})`);
ok(groups.natural === 4 && groups.built === 11 && groups.interior === 15 && groups.vehicle === 5 && groups.fantasy === 4 && groups.filter === 1, `groups 4/11/15/5/4 + filter: ${JSON.stringify(groups)}`);
for (const must of ["river", "beach", "forest", "field", "village_yard", "dhaka_street", "tea_stall", "bazaar", "school_yard", "ghat", "lockup", "launch_cabin", "classroom", "office", "kitchen_village", "kitchen_modern", "bedroom_city", "bedroom_village", "memory_flashback"]) ok(RECIPES.some((r) => r.id === must), `recipe ${must}`);
ok(new Set(RECIPES.map((r) => r.id)).size === RECIPES.length, "recipe ids are unique");
const unknown = RECIPES.flatMap((r) => Object.values(r.layers).flatMap((sl) => (sl ?? []).flatMap((s) => s.from))).filter((id) => !PARTS[id]);
ok(unknown.length === 0, `recipes name only real parts${unknown.length ? `: ${[...new Set(unknown)].join(", ")}` : ""}`);
ok(PART_LIST.length >= 120, `at least 120 art parts (${PART_LIST.length})`);
ok(new Set(PART_LIST.map((p) => p.id)).size === PART_LIST.length, "part ids are unique");
for (const c of PART_CLASSES) ok(PART_LIST.some((p) => p.cls === c), `class ${c} has parts (${PART_LIST.filter((p) => p.cls === c).length})`);
for (const sp of ["palm_coconut", "banana", "bamboo", "banyan", "house_tin", "tea_stall_front", "ground_water", "signs" in PARTS ? "signs" : "shop_row", "frame_rickshaw_hood", "lamp_post", "ceiling_fan"]) ok(!!PARTS[sp], `part ${sp}`);
ok(PART_LIST.filter((p) => p.swap).every((p) => !!PARTS[p.swap!]), "every era swap names a real part");

// ───────────── 2. plans: determinism, variety, stability ─────────────
const fp = (p: PlacePlan) => JSON.stringify(p.layers);
let quiet = 0, varied = 0;
for (const r of RECIPES) {
  const a = placeFor(r.id, { seed: 1 }), b = placeFor(r.id, { seed: 1 });
  if (fp(a) !== fp(b)) ok(false, `${r.id} is deterministic`);
  if (!a.notes.length) quiet++;
  if (r.group !== "filter" && !a.layers.length) ok(false, `${r.id} has layers`);
  const fps = new Set([1, 2, 3, 4].map((s) => fp(placeFor(r.id, { seed: s * 1013 }))));
  if (fps.size >= 3) varied++;
}
ok(quiet === RECIPES.length, `every recipe plans without repairs (${quiet}/${RECIPES.length})`);
ok(varied >= 34, `seeds vary the same recipe (${varied}/${RECIPES.length} give ≥3 different layouts from 4 seeds)`);
const dry = placeFor("village_yard", { seed: 77, weather: "clear", season: "sharat" }), wet = placeFor("village_yard", { seed: 77, weather: "rain", season: "sharat" });
ok(["house_tin", "house_thatch", "house_beda"].every((h) => JSON.stringify(where(dry, h)) === JSON.stringify(where(wet, h))), "rain does not move the houses");
ok(partsOf(wet).includes("puddles") && !partsOf(dry).includes("puddles"), "rain brings puddles");
ok(placeFor("village_yard", { seed: 77, timeOfDay: "night" }).light === "night" && placeFor("bedroom_city", { seed: 1, timeOfDay: 22 }).light === "lit", "night outdoors is night, indoors lit");

// ───────────── 3. modifiers ─────────────
const folk = placeFor("village_yard", { seed: 5, era: "folk_timeless" });
ok(!partsOf(folk).some((p) => ["house_tin", "electric_pole", "tube_well", "plastic_chair", "bicycle"].includes(p)), "a folk-tale yard has no tin roof, pole, tube well, plastic chair or bicycle");
const old = placeFor("dhaka_street", { seed: 5, year: 1950 });
ok(!partsOf(old).some((p) => ["cng_parked", "glass_tower", "skyline_modern", "satellite_dish"].includes(p)), "a 1950 street has no CNG, glass tower or modern skyline");
ok(partsOf(placeFor("dhaka_street", { seed: 5, era: "future" })).includes("skyline_future"), "a future street has the future skyline");
ok(!partsOf(placeFor("village_yard", { seed: 5, culture: "global" })).some((p) => ["kolshi", "clay_chula", "tube_well", "kupi"].includes(p)), "culture global leaves out Bangla-only dressing");
ok(partsOf(placeFor("village_yard", { seed: 5, condition: "festive" })).includes("bunting"), "festive brings bunting");
ok(partsOf(placeFor("village_yard", { seed: 5, condition: "flooded" })).includes("flood_water"), "flooded brings flood water");
ok(partsOf(placeFor("bedroom_city", { seed: 5, condition: "abandoned" })).includes("cobwebs"), "an abandoned room has cobwebs");
ok(partsOf(placeFor("dhaka_street", { seed: 5, crowd: "packed" })).includes("frame_crowd_heads"), "a packed street has crowd heads in front");
ok(partsOf(placeFor("village_yard", { seed: 5, season: "sharat" })).includes("kash"), "sharat brings kash flowers");
ok(placeFor("memory_flashback", { base: "tea_stall" }).filter === "memory" && placeFor("memory_flashback", { base: "tea_stall" }).recipe === "tea_stall", "memory_flashback filters its base place");

// ───────────── 4. words ─────────────
const cases: [string, string][] = [
  ["a rainy night at the river ghat", "ghat"], ["শীতের সকালে গ্রামের উঠান", "village_yard"], ["busy bazaar during Eid", "bazaar"], ["পুরান ঢাকার গলি", "old_dhaka_lane"],
  ["inside the police lockup", "lockup"], ["on the launch to Barishal", "launch_cabin"], ["চায়ের দোকানে আড্ডা", "tea_stall"], ["the boss's cabin", "boss_cabin"],
  ["a haunted rajbari", "haunted_house"], ["classroom", "classroom"], ["রিকশায় চড়ে", "rickshaw_ride"], ["Cox's Bazar beach", "beach"],
];
for (const [t, want] of cases) { const got = matchRecipe(t).recipe.id; ok(got === want, `"${t}" → ${want}${got !== want ? ` (got ${got})` : ""}`); }
const mt = modsFromText("a rainy winter night during Eid in 1971");
ok(mt.weather === "rain" && mt.season === "sheet" && mt.condition === "eid" && mt.era === "war71" && mt.year === 1971 && mt.hour === 22, `modifiers from words: ${JSON.stringify(mt)}`);
ok(modsFromText("সন্ধ্যায় বৃষ্টি").weather === "rain" && modsFromText("সন্ধ্যায় বৃষ্টি").time === "dusk", "Bangla modifiers (dusk, rain)");
ok(!modsFromText("a training session").weather, "'training' is not rain");

// ───────────── 5. the staging field ─────────────
ok(placeSpecOf({ place: "room", light: "day", wall: "#fff", floor: "#000", backdrop: "none", pieces: [] }) === undefined, "an old set has no place spec (drawn as before)");
ok(readPlaceSpec("tea_stall")?.id === "tea_stall", "a recipe id reads");
ok(readPlaceSpec("a foggy morning at the pond ghat")?.id === "ghat", "words read to a recipe");
const sp = readPlaceSpec({ recipe: "Tea Stall", weather: "banana", season: "winter", time: "dusk", travel: 999 }, []);
ok(sp?.id === "tea_stall" && sp.season === "sheet" && sp.time === 18.5 && sp.weather === undefined && sp.travel === 40, `a messy spec is repaired: ${JSON.stringify(sp)}`);
const set = { place: "outdoor", light: "evening", wall: "#fff", floor: "#000", backdrop: "village", pieces: [], recipe: { id: "village_yard" } };
const p1 = placePlanForSet(set, { seed: 9, index: 0 }), p2 = placePlanForSet(set, { seed: 9, index: 0 }), p3 = placePlanForSet(set, { seed: 10, index: 0 });
ok(!!p1 && p1 === p2 && fp(p1) !== fp(p3!), "a set's plan is memoised per seed and differs per reel");
ok(Math.abs((p1?.mods.hour ?? 0) - 18) < 0.01, "a set's light gives the place its hour");
ok(recipeFor({ id: "p", name: "Rahim's tea stall", kind: "street", indoor: false, time: "evening", backdrop: "city", pieces: [] }, []).id === "tea_stall", "the studio picks tea_stall from a place name");
ok(recipeFor({ id: "p", name: "Bedroom", kind: "bedroom", indoor: true, time: "night", backdrop: "none", pieces: [] }, []).id === "home_bedroom" && recipeFor({ id: "p", name: "শোবার ঘর", kind: "bedroom", indoor: true, time: "night", backdrop: "none", pieces: [] }, []).id === "bedroom_city", "the studio falls back on the place kind, in the story's own country");

// ───────────── 6. drawing: every recipe × style × hour ─────────────
let drawn = 0, bad: string[] = [];
const quietErr = console.error; console.error = () => {};
for (const r of RECIPES) for (const style of ["plain", "lightShadow", "notebookDoodle"]) for (const hour of [6.2, 12, 18.5, 23]) {
  try {
    const plan = placeFor(r.id, { seed: 3, style, timeOfDay: hour });
    const svg = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan, frame: 30, style, pan: { x: 40, y: -20 } })));
    if (svg.length < 500 || /NaN|undefined/.test(svg)) bad.push(`${r.id}/${style}/${hour}`); else drawn++;
  } catch (e) { bad.push(`${r.id}/${style}/${hour}: ${(e as Error).message}`); }
}
console.error = quietErr;
ok(bad.length === 0, `every recipe draws in 3 styles at 4 hours (${drawn} drawn)${bad.length ? `; bad: ${bad.slice(0, 4).join(" | ")}` : ""}`);
const travelSvg = (f: number) => renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan: placeFor("rickshaw_ride", { seed: 2 }), frame: f, style: "plain" })));
ok(travelSvg(0) !== travelSvg(30), "a ride moves the street past");

// ───────────── 7. catalogue records ─────────────
const notes: string[] = [];
const recs = placeRecords(notes);
ok(notes.length === 0, `place records read with no repairs${notes.length ? `: ${notes.slice(0, 2).join(" | ")}` : ""}`);
ok(recs.length === RECIPES.length + PART_LIST.length && placeKit().size === recs.length, `one record per recipe and part (${recs.length})`);
const probs = recs.flatMap(recordProblems);
ok(probs.every((p) => /missing styles clay, retro3d$/.test(p)), `the only catalogue gap is the known 3D one (${probs.length} parts)${probs.find((p) => !/missing styles clay, retro3d$/.test(p)) ? `: ${probs.find((p) => !/missing styles clay, retro3d$/.test(p))}` : ""}`);
ok(placeKit().query({ kind: "place", text: "tea" })[0]?.ref === "tea_stall", "the place kit answers 'tea'");
ok(!placeKit().query({ kind: "decal", era: "folk_timeless" }).some((r) => r.ref === "cng_parked"), "the era filter keeps the CNG out of folk tales");

// ───────────── 8. junk never throws ─────────────
for (const junk of [null, undefined, 42, "", "   ", {}, [], { recipe: 7 }, { recipe: "nope", weather: {}, season: 3 }, "x".repeat(5000)]) noThrow(`placeFor(${JSON.stringify(junk)?.slice(0, 30)})`, () => placeFor(junk, { seed: NaN as number, timeOfDay: "teatime", travel: Infinity }));
noThrow("readPlaceSpec junk", () => [null, 5, [], { id: {} }, { text: 9 }, "??"].forEach((j) => readPlaceSpec(j)));
noThrow("PlaceLayer with a broken plan", () => renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan: { ...placeFor("river"), layers: [{ name: "mid", depth: 0.5, items: [{ part: "nope", x: 1, y: 1, s: 1, v: 0.5 }] }] } as PlacePlan, frame: 0 }))));

// ───────────── 9. places of any country, described places, the things in them ─────────────
const LOCAL = /village|bamboo|banana|paddy|haystack|mosque|minaret|tin\b|house_(?:tin|thatch|beda|mud)|rickshaw|cng|nouka|tubewell|bokul|krishno|shapla|alpona|pukur|banyan|coconut|kolshi|treeline/;
const sampled = (id: string) => [1, 2, 3, 4, 5, 6].flatMap((seed) => partsOf(placeFor(id, { seed })));
const badAny = ANY_IDS.flatMap((id) => sampled(id).filter((p) => LOCAL.test(p)).map((p) => `${id}:${p}`));
ok(!badAny.length, `no village part in ${ANY_IDS.length} places of any country${badAny.length ? `; ${[...new Set(badAny)].slice(0, 8).join(", ")}` : ""}`);
ok(ANY_IDS.every((id) => sampled(id).every((p) => PARTS[p])), "every part of them exists");
const WHERE: [string, string][] = [["on the moon", "moon"], ["under the sea", "under_water"], ["a rocket launch pad", "launch_pad"], ["football stadium", "stadium"], ["basketball court", "court"], ["deck of a ship", "deck"], ["a cave", "cave"]];
for (const [say, key] of WHERE) { const w = placeWord(say, true), id = w && bareId(w.is, BY_NATURE[w.key]), parts = id ? sampled(id) : []; ok(w?.key === key && parts.length && !parts.some((p) => LOCAL.test(p)) && !/\bcity_|village/.test(id!), `"${say}" is ${id}`); }
ok(THING_IDS.length >= 100 && THING_IDS.every((id) => setThing(id)!.solids.length && setThing(id)!.solids.every((q) => [q.x, q.y, q.z, q.w, q.h, q.d].every(Number.isFinite))), `${THING_IDS.length} things of solids`);
const NAMED: [string, string][] = [["a coral reef near an old shipwreck", "reef,wreck"], ["the silver lander stands behind them", "lander"], ["they wait at the bus stop in the rain", "bus_shelter"], ["গ্রামের বাঁশের সাঁকো", "pole_bridge"], ["দূরে একটা বাতিঘর", "lighthouse"], ["they pitched a tent by the campfire", "tent,campfire"]];
for (const [say, want] of NAMED) ok(thingsIn(say).join() === want, `"${say}" has ${thingsIn(say).join() || "nothing"}`);
ok(!thingsIn("a red tent", "tent1 a red tent").length, "what stands there already is not put there twice");
const long = withThings("dhaka_street", ["bus_shelter", "nothing_like_it", "bench"]); ok(recipeOf(long)?.outdoor && sampled(long).includes("bus_shelter") && long.length <= 120, `${long} is the street with its shelter`);
ok(JSON.stringify([landIn("a salt flat under far mountains"), landIn("an oil rig in the ocean")]) === '[{"shell":"open","ground":"sand","horizon":"mountains"},{"shell":"open","ground":"metal","horizon":"sea"}]', "an unknown open place gets its ground and horizon from its words");
const setIn = (name: string, kind: string, indoor: boolean, country?: string) => recipeFor({ id: "p", name, kind, indoor, time: "day", backdrop: "none", pieces: [] } as never, [], undefined, country).id;
ok(setIn("Kitchen", "kitchen", true) === "home_kitchen" && setIn("Kitchen", "kitchen", true, "bd") === "kitchen_modern" && /street/.test(setIn("Street", "street", false, "us")), "a kitchen or a street stands in the story's own country");

console.log(failed ? `\n${failed} FAILED` : "\nall place checks passed");
process.exit(failed ? 1 : 0);
