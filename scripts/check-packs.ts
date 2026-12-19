/**
 * Checks the era and region packs (MASTER items 35–36, src/remotion/packs) without a browser:
 *  - importing the packs changes nothing; installPacks() registers recipes, art parts, costume rows and eras once;
 *  - every pack has the nine columns plus respect notes, and the review rule holds (non-European world packs and the
 *    tea-garden community pack are "reviewer sign-off pending" in data, rules 49–50);
 *  - every pack recipe names only real parts, plans deterministically, varies by seed, and draws in the three 2D
 *    styles by day and night without throwing;
 *  - the post office swaps by year (1970s grilles and bulbs, 2020s tube lights and token screens);
 *  - region overlays bend any place deterministically, interiors only lean their palette;
 *  - packLook dresses named roles and ordinary people from the pack's rows, and castLook is unchanged by install;
 *  - packPropFor resolves pack props without shadowing catalogue words;
 *  - junk input never throws.
 *   npm run check:packs   (or: npx tsx scripts/check-packs.ts)
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { castLook, oldFields } from "../src/remotion/character/look";
import { COSTUMES, COSTUME_BY_ID } from "../src/remotion/character/look/costume";
import { ERA_YEARS } from "../src/remotion/kit/era";
import { PARTS, PART_LIST, PlaceLayer, RECIPES, matchRecipe, placeFor, type PlacePlan } from "../src/remotion/place";
import { propFor } from "../src/remotion/prop";
import {
  ALL_PACKS, BANGLA_PACKS, PACK_PARTS, REGIONS, WORLD_PACKS, installPacks, matchPack, matchRegion, packLook, packLookOf, packMenu, packOf,
  packPropFor, placeForPack, withRegion,
} from "../src/remotion/packs";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };
const noThrow = (what: string, fn: () => unknown) => { try { fn(); ok(true, what); } catch (e) { ok(false, `${what} (threw ${(e as Error).message})`); } };
const partsOf = (p: PlacePlan) => p.layers.flatMap((l) => l.items.map((u) => u.part));
const fp = (p: PlacePlan) => JSON.stringify(p.layers);

// ───────────── 0. importing changes nothing ─────────────
const before = { recipes: RECIPES.length, parts: PART_LIST.length, costumes: COSTUMES.length, joseon: "joseon" in ERA_YEARS };
const lookBefore = ["a farmer", "a young woman in the city", "the old grandmother", "a police officer"].map((t, i) => JSON.stringify(castLook(t, { seed: 40 + i })));
const yardBefore = fp(placeFor("village_yard", { seed: 9 }));
ok(before.recipes === 39 && !RECIPES.some((r) => r.id === "court_room"), `importing the packs registers nothing (${before.recipes} recipes)`);

// ───────────── 1. the pack data ─────────────
ok(BANGLA_PACKS.length >= 10, `Bangla P1 packs: ${BANGLA_PACKS.length} (${BANGLA_PACKS.map((p) => p.id).join(", ")})`);
ok(WORLD_PACKS.length >= 10, `world P1 packs: ${WORLD_PACKS.length} (${WORLD_PACKS.map((p) => p.id).join(", ")})`);
ok(new Set(ALL_PACKS.map((p) => p.id)).size === ALL_PACKS.length, "pack ids are unique");
for (const must of ["garment_factory", "tea_garden", "post_office", "court_room", "jatra", "cyclone_shelter", "brick_kiln", "char_island", "sundarbans_edge", "old_dhaka_zamindar", "medieval_europe", "ancient_egypt", "mughal_court", "ottoman_safavid", "edo_village", "joseon_village", "frontier_town", "city_1920s", "city_1970s", "near_future_city", "space_station"]) ok(!!packOf(must), `pack ${must}`);
const recipeIds = ALL_PACKS.flatMap((p) => p.places.map((r) => r.id));
for (const must of ["garment_factory", "tea_garden", "tea_bungalow", "labour_lines", "post_office", "court_room", "jatra_stage", "cyclone_shelter", "brick_kiln", "char_island", "sundarbans_edge", "zamindar_house", "panchayet_hall"]) ok(recipeIds.includes(must), `Bangla recipe ${must}`);
ok(new Set(recipeIds).size === recipeIds.length, `pack recipe ids are unique (${recipeIds.length})`);
const thin = ALL_PACKS.filter((p) => !(p.places.length >= 1 && p.costumes.length >= 2 && p.props.length >= 3 && p.palette.swatches.length >= 5 && p.music.instruments.length >= 2 && p.ambience.length >= 3 && p.font.title.length >= 1 && p.motions.length >= 3 && p.respect.length >= 1 && p.rules.length >= 1));
ok(thin.length === 0, `every pack fills the nine columns + respect${thin.length ? `: thin ${thin.map((p) => p.id).join(", ")}` : ""}`);
const NON_EURO = ["ancient_egypt", "mughal_court", "ottoman_safavid", "edo_village", "joseon_village"];
ok(NON_EURO.every((id) => packOf(id)?.review.status === "pending" && /reviewer sign-off pending/.test(packOf(id)!.review.note)), "non-European world packs are marked \"reviewer sign-off pending\" (rule 50)");
ok(packOf("tea_garden")?.review.status === "pending", "the tea-garden community pack is pending a community reviewer (rule 49)");
ok(ALL_PACKS.every((p) => p.costumes.every((c) => c.culture === `pack:${p.id}`)), "pack costume rows carry their pack's culture (never picked at random)");
ok(ALL_PACKS.flatMap((p) => p.costumes).filter((c) => c.status === "draft").every((c) => packOf(c.culture.slice(5))?.review.status === "pending"), "draft costume rows belong to pending packs only");
ok(packMenu().length === ALL_PACKS.length && packMenu().some((m) => m.review === "reviewer sign-off pending"), "packMenu lists every pack with its review state");
ok(!!packLookOf("jatra")?.music && packLookOf("nope") === undefined, "packLookOf gives palette, grade, music and tone");

// ───────────── 2. install ─────────────
const inst = installPacks();
ok(inst.recipes === recipeIds.length && inst.parts === PACK_PARTS.length && inst.notes.length === 0, `installPacks registered ${inst.recipes} recipes, ${inst.parts} parts, ${inst.costumes} costume rows, ${inst.eras} eras`);
const again = installPacks();
ok(again === inst && RECIPES.length === before.recipes + recipeIds.length, "installPacks is idempotent");
ok(RECIPES[RECIPES.length - 1].group === "filter", "the memory filter stays the last recipe");
ok(COSTUMES.length === before.costumes, "install does not add pack rows to the general costume list");
ok("joseon" in ERA_YEARS && "ottoman_safavid" in ERA_YEARS && !before.joseon, "pack eras (joseon, ottoman_safavid) join the era ladder");
ok(lookBefore.every((s, i) => s === JSON.stringify(castLook(["a farmer", "a young woman in the city", "the old grandmother", "a police officer"][i], { seed: 40 + i }))), "castLook dresses everyone exactly as before install");
ok(fp(placeFor("village_yard", { seed: 9 })) === yardBefore, "a P0 place plans exactly as before install");
ok(new Set(PART_LIST.map((p) => p.id)).size === PART_LIST.length, `part ids stay unique (${PART_LIST.length})`);
const unknown = recipeIds.flatMap((id) => Object.values(RECIPES.find((r) => r.id === id)!.layers).flatMap((sl) => (sl ?? []).flatMap((s) => s.from))).filter((id) => !PARTS[id]);
ok(unknown.length === 0, `pack recipes name only real parts${unknown.length ? `: ${[...new Set(unknown)].join(", ")}` : ""}`);

// ───────────── 3. plans and drawings ─────────────
let quiet = 0, varied = 0, drawn = 0;
const styles = ["flatCartoon", "stickman", "notebookDoodle"];
for (const id of recipeIds) {
  const a = placeForPack(id, { seed: 1 }), b = placeForPack(id, { seed: 1 });
  if (fp(a) !== fp(b)) ok(false, `${id} is deterministic`);
  if (a.recipe !== id) ok(false, `${id} plans as itself (got ${a.recipe})`);
  if (!a.notes.some((n) => /unknown part|matched no recipe/.test(n))) quiet++; else console.log("   notes:", id, a.notes);
  const fps = new Set([1, 2, 3, 4].map((s) => fp(placeFor(id, { seed: s * 1013 }))));
  if (fps.size >= 3) varied++; else console.log(`   ${id}: ${fps.size} layouts from 4 seeds`);
  if (!a.layers.some((l) => l.name === "ground" && l.items.length)) ok(false, `${id} has a ground or floor in its own era`);
  let fine = true;
  for (const style of styles) for (const hour of [12, 22]) {
    try {
      const p = placeFor(id, { seed: 5, style, timeOfDay: hour });
      const svg = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan: p, frame: 30, style, uid: "c" })));
      if (svg.length < 2000) { fine = false; console.log(`   ${id} ${style} ${hour}h draws little (${svg.length} chars)`); }
    } catch (e) { fine = false; console.log(`   ${id} ${style} ${hour}h threw ${(e as Error).message}`); }
  }
  if (fine) drawn++;
}
ok(quiet === recipeIds.length, `every pack recipe plans without unknown parts (${quiet}/${recipeIds.length})`);
ok(varied >= recipeIds.length - 3, `seeds vary pack recipes (${varied}/${recipeIds.length} give ≥3 layouts from 4 seeds)`);
ok(drawn === recipeIds.length, `every pack recipe draws in 3 styles by day and night (${drawn}/${recipeIds.length})`);
let partsDrawn = 0;
for (const p of PACK_PARTS) {
  try {
    const plan = placeFor("abstract_void", { seed: 1 });
    plan.layers = [{ name: p.layer, depth: 1, items: [{ part: p.id, x: 540, y: 1240, s: 1, v: 0.37, ...(p.strip ? { w: 1080 } : {}) }] }];
    const svg = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan, frame: 10, style: "flatCartoon", uid: "p" })));
    if (svg.length > 300) partsDrawn++; else console.log(`   part ${p.id} draws little`);
  } catch (e) { console.log(`   part ${p.id} threw ${(e as Error).message}`); }
}
ok(partsDrawn === PACK_PARTS.length, `every pack art part draws (${partsDrawn}/${PACK_PARTS.length})`);

// era swaps: the post office by year
const po70 = placeFor("post_office", { seed: 3, year: 1975 }), po20 = placeFor("post_office", { seed: 3, year: 2022 });
ok(partsOf(po70).includes("bulb_bare") && !partsOf(po70).includes("tube_light"), "post office 1975: a bare bulb, no tube light");
ok(partsOf(po20).includes("tube_light") && !partsOf(po20).includes("bulb_bare"), "post office 2022: tube lights, no bare bulb");
const draw = (p: PlacePlan) => renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan: p, frame: 30, style: "flatCartoon", uid: "e" })));
ok(draw(po70) !== draw({ ...po70, mods: { ...po70.mods, year: 2022 } }), "the post office counter itself redraws by year (grille → token screen)");
ok(placeFor("post_office", { seed: 3 }).mods.year === 1978, "the post office defaults to the 1970s");
ok(placeFor("medieval_village", { seed: 2 }).mods.year < 1500 && placeFor("medieval_village", { seed: 2 }).mods.culture === "global", "world packs plan in their era and draw no Bangla signs");
ok(placeFor("joseon_village", { seed: 2 }).mods.year === 1750, "Joseon plans in its own years");
ok(!partsOf(placeFor("medieval_village", { seed: 4 })).some((id) => ["electric_pole", "tv_antenna", "satellite_dish"].includes(id)), "no modern dressing in a medieval village");

// words
const words: [string, string][] = [["a garment factory floor", "garment_factory"], ["এজলাসে বিচার চলছে", "court_room"], ["যাত্রাপালার রাত", "jatra_stage"], ["mangrove creek", "sundarbans_edge"], ["ঘূর্ণিঝড় আশ্রয়কেন্দ্র", "cyclone_shelter"], ["ইটভাটা", "brick_kiln"], ["a covered bazaar", "covered_bazaar"], ["space station deck", "space_station"], ["a frontier town", "frontier_town"], ["mughal darbar", "mughal_darbar"], ["নদীর চর", "char_island"], ["tea garden", "tea_garden"], ["panchayet", "panchayet_hall"]];
for (const [t, id] of words) ok(matchRecipe(t).recipe.id === id, `words "${t}" → ${id} (got ${matchRecipe(t).recipe.id})`);
ok(matchRecipe("a village yard").recipe.id === "village_yard" && matchRecipe("bazaar").recipe.id === "bazaar", "P0 words still pick P0 recipes");
ok(matchPack("a 1920s detective in the rain").pack?.id === "city_1920s" && matchPack("চা বাগানের সকাল").pack?.id === "tea_garden", "matchPack reads English and Bangla");
const ppk = placeForPack("evening", { pack: "jatra", seed: 2 });
ok(ppk.recipe === "jatra_stage" && ppk.pack === "jatra", "placeForPack with a pack and loose words uses the pack's place");
ok(placeForPack("egypt_temple", { seed: 1 }).review === "reviewer sign-off pending", "a pending pack's plan says so");

// ───────────── 4. regions ─────────────
ok(REGIONS.length === 5 && ["sylhet_hills", "chattogram_hills", "coastal", "northern_char", "rajshahi_mango"].every((id) => REGIONS.some((r) => r.id === id)), "five region overlays");
const yard = placeFor("village_yard", { seed: 12 });
const syl = withRegion(yard, "sylhet_hills"), syl2 = withRegion(yard, "sylhet_hills");
ok(fp(syl) === fp(syl2), "a region overlay is deterministic");
ok(partsOf(syl).includes("hills_tea") && !partsOf(yard).includes("hills_tea"), "Sylhet swaps the far treeline for tea hills");
ok(partsOf(withRegion(yard, "rajshahi_mango")).filter((x) => x === "mango").length > partsOf(yard).filter((x) => x === "mango").length, "Rajshahi adds mango trees");
ok(partsOf(withRegion(placeFor("field", { seed: 3 }), "northern_char")).includes("kash"), "the northern char adds kash");
const room = placeFor("living_room", { seed: 3 }), roomR = withRegion(room, "coastal");
ok(fp(room) === fp(roomR) && roomR.notes.some((n) => /interior/.test(n)), "an interior keeps its room under a region (palette only)");
ok(REGIONS.find((r) => r.id === "chattogram_hills")!.respect[0].startsWith("LANDSCAPE ONLY"), "the Chattogram hills overlay is landscape only (rules 10, 48, 49)");
ok(matchRegion("a rainy evening in Srimangal")?.id === "sylhet_hills" && matchRegion("কুড়িগ্রামের চর")?.id === "northern_char", "regions from words (English, Bangla)");
ok(placeForPack("a village yard in Sylhet", { seed: 2 }).region === "sylhet_hills", "placeForPack applies a region named in the words");
ok(withRegion(yard, "atlantis").notes.some((n) => /not a known region/.test(n)), "an unknown region leaves the place unchanged with a note");

// ───────────── 5. people ─────────────
const postman = packLook("the postman", "post_office", { seed: 1 });
ok(postman.costume.id === "po_postman", `"the postman" wears the postman's khaki (${postman.costume.id})`);
ok(packLook("উকিল", "court_room", { seed: 2, gender: "male", age: "adult" }).costume.id === "ct_lawyer", "উকিল wears the lawyer's black coat");
const picker = packLook("a tea picker woman", "tea_garden", { seed: 3 });
ok(picker.costume.id === "tg_picker" && picker.notes.some((n) => /reviewer sign-off pending/.test(n)), "a tea picker wears the picker row, with the pending note");
const peasants = [1, 2, 3, 4, 5, 6].map((s) => packLook("a villager", "medieval_europe", { seed: s }));
ok(peasants.every((l) => { const r = COSTUME_BY_ID[l.costume.id]; return !!r && l.year < 1500 && r.years[0] <= l.year && l.year <= r.years[1]; }) && peasants.some((l) => l.costume.id.startsWith("me_")), `medieval villagers wear their own time's clothes (${[...new Set(peasants.map((l) => l.costume.id))].join(", ")})`);
ok(new Set(peasants.map((l) => l.colour)).size >= 3, "six villagers in six reels wear different colours");
ok(JSON.stringify(packLook("the king", "jatra", { seed: 4 })) === JSON.stringify(packLook("the king", "jatra", { seed: 4 })), "packLook is deterministic");
const kid = packLook("a little girl", "garment_factory", { seed: 5, age: "child" });
ok(kid.minor && !kid.costume.id.startsWith("gf_"), "a child in the garment pack is never dressed as a worker (rule 22)");
ok(oldFields(postman).top === "uniform", "installed rows give the older renderer fields (oldFields)");
const crew = packLook("the captain", "space_station", { seed: 6 });
ok(crew.costume.id === "ss_captain" && crew.year > 2100, "space captain in the far future");

// ───────────── 6. props ─────────────
const pap = packPropFor("papyrus", { packs: ["ancient_egypt"], seed: 3 });
ok(pap.id === "pack_papyrus" && pap.params.packBase === "letter" && pap.prims.length > 0 && pap.tags.includes("pack:ancient_egypt"), "papyrus in Egypt: a pack prop drawn by the letter builder");
ok(packPropFor("tea cup", { packs: ["garment_factory"], seed: 1 }).id === "cha_cup", "a catalogue word is never shadowed by a pack");
ok(packPropFor("petromax", { seed: 2 }).id === "pack_petromax" && packPropFor("petromax", { seed: 2 }).state.lit === true, "a word the catalogue lacks falls to a pack prop (a lit petromax)");
ok(packPropFor("a broken petromax", { seed: 2 }).state.broken === true, "the phrase's own state words still count");
ok(packPropFor("kettle", { seed: 1 }).id === propFor("kettle", { seed: 1 }).id, "without pack words the catalogue's plan is returned");
const allProps = ALL_PACKS.flatMap((p) => p.props);
ok(allProps.every((p) => propFor(p.base).matched !== "fallback"), "every pack prop's base is a real catalogue prop");
ok(allProps.every((p) => packPropFor(p.id, { seed: 1 }).id === p.id), `every pack prop resolves by id (${allProps.length})`);

// ───────────── 7. junk ─────────────
noThrow("placeForPack(junk)", () => { placeForPack(null); placeForPack(42 as unknown as string, { pack: "nope", region: "x" }); placeForPack({ recipe: "court_room", year: "abc" }); });
noThrow("withRegion(junk)", () => { withRegion(yard, null); withRegion(yard, { id: "fake" }); withRegion(null as unknown as PlacePlan, "coastal"); });
noThrow("packLook(junk)", () => { packLook(null, "court_room"); packLook("x", null); packLook(123, "jatra", { seed: "s" as unknown as number, age: "elf" }); });
noThrow("packPropFor(junk)", () => { packPropFor(undefined); packPropFor({}, { packs: [1, 2] as unknown as string[] }); packPropFor("pack_papyrus", { state: { lit: "yes" } as never }); });

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall pack checks passed");
console.log("note: Toon World (3D) draws a pack's places through stage3d/place3.ts (usePhase7); the pack's grade, music and ambience are still data only.");
process.exit(failed ? 1 : 0);
