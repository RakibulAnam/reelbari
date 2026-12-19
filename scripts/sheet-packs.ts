/**
 * Contact sheets of the era and region packs (MASTER items 35–36): pack places drawn by PlaceLayer, with pack people
 * (packLook → toLook2 → the art style's own Actor) standing in them, straight to SVG and rasterised with sharp.
 * Look at them: places must read at a glance, differ between seeds, change with the era, and people must belong.
 *   npx tsx scripts/sheet-packs.ts [--out test-videos/packs] [--only court_room,jatra_stage] [--styles flatCartoon,stickman]
 * Sheets written:
 *   places-<style>.png   every pack recipe once, with two or three of the pack's people
 *   seeds.png            six pack recipes × four seeds (the same pack place in four reels)
 *   eras.png             the post office in 1975 / 1995 / 2022, the 1970s street vs the 1920s street, day and night
 *   regions.png          a village yard, a field and a river bank under each region overlay
 *   people.png           pack people by role (two seeds each), drawn alone on the pack's palette
 * Note: sharp's SVG renderer may lack the Bangla font and ignores blend modes; the browser render is the truth.
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { oldFields, toLook2, type LookRecord } from "../src/remotion/character/look";
import { PlaceLayer, placeFor, type PlaceOpts, type PlacePlan } from "../src/remotion/place";
import { ALL_PACKS, installPacks, packLook, packOfRecipe, withRegion, REGIONS } from "../src/remotion/packs";
import type { Character } from "../src/remotion/schema";
import { POSES } from "../src/remotion/stage/rig";
import { artStyle } from "../src/remotion/stage/styles";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? "" : undefined; };
const out = arg("out") ?? "test-videos/packs";
const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const styles = arg("styles")?.split(",") ?? ["flatCartoon", "stickman", "notebookDoodle"];
const CW = 270, CH = 480;
let n = 0;
installPacks();

function charOf(l: LookRecord, style: string): Character {
  const o = oldFields(l);
  return { id: l.id, name: l.id, gender: l.gender, age: l.age === "teen" ? "young" : l.age === "middle" ? "adult" : l.age, skin: o.skin, hair: o.hair, hairColor: o.hairColor, top: o.top, topColor: o.topColor, bottom: o.bottom, bottomColor: o.bottomColor, outer: null, extras: o.extras, build: o.build, look: l.says, look2: toLook2(l, { style }), voice: "" } as unknown as Character;
}
/** a person standing on the stage at (x, floor y) at a scale, drawn by the style's actor */
function person(l: LookRecord, style: string, x: number, y: number, s: number, face = 1): React.ReactElement {
  const st = artStyle(style);
  const actor = React.createElement(st.Actor, { d: { char: charOf(l, style), pose: POSES.stand, mood: "neutral", talk: 0, look: [0.3 * face, 0], blink: false, held: null, frame: 0 } });
  return React.createElement("g", { key: `${l.id}${x}`, transform: `translate(${x} ${y}) scale(${s * face} ${s})` }, actor);
}
function cell(plan: PlacePlan, style: string, label: string, people: LookRecord[] = []): string {
  const kids = [React.createElement(PlaceLayer, { key: "p", plan, frame: 40, style, uid: `u${(n++).toString(36)}` }),
    ...people.map((l, i) => person(l, style, 540 + (i - (people.length - 1) / 2) * 300, 1560 + (i % 2) * 30, 1.05, i % 2 ? -1 : 1))];
  const svg = renderToStaticMarkup(React.createElement("svg", {}, ...kids));
  const body = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const text = label.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="#000"/>${body}<rect x="0" y="1800" width="1080" height="120" fill="#000" opacity="0.6"/><text x="24" y="1882" font-size="60" font-family="Helvetica, Arial" font-weight="700" fill="#fff">${text}</text></svg>`;
}
async function sheet(file: string, cells: string[], cols: number) {
  const rows = Math.ceil(cells.length / cols);
  const bufs = await Promise.all(cells.map((s) => sharp(Buffer.from(s)).png().toBuffer()));
  await sharp({ create: { width: cols * CW, height: rows * CH, channels: 3, background: "#222" } })
    .composite(bufs.map((input, i) => ({ input, left: (i % cols) * CW, top: Math.floor(i / cols) * CH })))
    .png().toFile(path.join(out, file));
  console.log("sheet", path.join(out, file), `${cells.length} cells`);
}
/** two or three people a pack place would hold: its role rows first, then ordinary people */
function castFor(recipeId: string, seed: number): LookRecord[] {
  const pack = packOfRecipe(recipeId);
  if (!pack) return [];
  const asks = pack.costumes.map((c) => (c.roles?.en ? c.roles.en.split("|")[0].replace(/[\\?]/g, "") : c.who === "female" ? "a woman" : "a man")).slice(0, 3);
  const used: LookRecord[] = [];
  for (const [i, a] of asks.entries()) used.push(packLook(a, pack.id, { seed: seed + i, id: `p${i}`, used }));
  return used;
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const recipes = ALL_PACKS.flatMap((p) => p.places.map((r) => r.id)).filter((id) => !only || only.includes(id));
  // 1. every pack place once per style, with its people
  for (const style of styles) await sheet(`places-${style}.png`, recipes.map((id) => cell(placeFor(id, { seed: 7, style }), style, id, castFor(id, 7))), 7);
  // 2. the same place in four reels
  const seedIds = (only ?? ["garment_factory", "tea_garden", "court_room", "jatra_stage", "medieval_village", "future_city"]).slice(0, 6);
  await sheet("seeds.png", seedIds.flatMap((id) => [11, 22, 33, 44].map((seed) => cell(placeFor(id, { seed, style: "flatCartoon" }), "flatCartoon", `${id} #${seed}`))), 4);
  // 3. era swaps and the day
  const eras: [string, PlaceOpts, string][] = [
    ["post_office", { year: 1975 }, "post office 1975"], ["post_office", { year: 1998 }, "post office 1998"], ["post_office", { year: 2022 }, "post office 2022"], ["post_office", { year: 2022, timeOfDay: "night" }, "post office night"],
    ["city_1920s", { timeOfDay: "noon", weather: "clear" }, "1920s noon"], ["city_1920s", {}, "1920s rainy night"], ["city_1970s", {}, "1970s golden"], ["city_1970s", { timeOfDay: "night" }, "1970s night"],
    ["court_room", {}, "court day"], ["jatra_stage", {}, "jatra night"], ["cyclone_shelter", { weather: "storm" }, "shelter storm"], ["tea_garden", { season: "sheet", weather: "fog" }, "tea winter fog"],
  ];
  await sheet("eras.png", eras.map(([id, o, label]) => cell(placeFor(id, { seed: 5, style: "flatCartoon", ...o }), "flatCartoon", label)), 4);
  // 4. regions over P0 places
  const bases = ["village_yard", "field", "river"];
  await sheet("regions.png", bases.flatMap((id) => [cell(placeFor(id, { seed: 8, style: "flatCartoon", timeOfDay: "morning" }), "flatCartoon", `${id} (none)`), ...REGIONS.map((r) => cell(withRegion(placeFor(id, { seed: 8, style: "flatCartoon", timeOfDay: "morning" }), r.id), "flatCartoon", `${id} ${r.id}`))]), 6);
  // 5. people by role, alone on the pack's first place, blurred to its palette
  const roles: [string, string][] = [["the postman", "post_office"], ["a lawyer", "court_room"], ["the judge", "court_room"], ["a machine operator", "garment_factory"], ["a tea picker woman", "tea_garden"], ["the jatra king", "jatra"], ["a cyclone volunteer", "cyclone_shelter"], ["a honey collector", "sundarbans_edge"],
    ["the zamindar", "old_dhaka_zamindar"], ["a knight", "medieval_europe"], ["a villager", "medieval_europe"], ["the scribe", "ancient_egypt"], ["the badshah", "mughal_court"], ["a merchant", "ottoman_safavid"], ["a traveller", "edo_village"], ["a scholar", "joseon_village"],
    ["a cowgirl", "frontier_town"], ["a detective", "city_1920s"], ["a young man", "city_1970s"], ["a courier", "near_future_city"], ["the captain", "space_station"], ["an astronaut", "space_station"]];
  const people = roles.flatMap(([t, pack]) => [1, 2].map((seed) => {
    const l = packLook(t, pack, { seed });
    const plan = placeFor(ALL_PACKS.find((p) => p.id === pack)!.places[0].id, { seed: 3, style: "flatCartoon" });
    return cell(plan, "flatCartoon", `${t} #${seed}`.slice(0, 28), [l]);
  }));
  await sheet("people.png", people, 8);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
