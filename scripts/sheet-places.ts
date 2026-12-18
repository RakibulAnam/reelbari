/**
 * Contact sheets of the place system (MASTER item 15): many recipes × art styles × times, drawn by PlaceLayer
 * straight to SVG (react-dom/server) and rasterised with sharp, so it runs in seconds without a Remotion bundle.
 * Look at them: the point is that places differ (between recipes, between seeds of one recipe, across the day).
 *   npx tsx scripts/sheet-places.ts [--out test-videos/places] [--only river,tea_stall] [--styles flatCartoon,stickman]
 * Sheets written:
 *   recipes-<style>.png      every recipe once, at its own hour
 *   seeds.png                six recipes × four seeds (the same recipe in four reels)
 *   day.png                  three recipes across the day (dawn, noon, golden, dusk, night)
 *   mods.png                 one yard under seasons, weathers, eras and conditions
 *   styles.png               eight recipes in the three 2D styles
 * Note: sharp's SVG renderer ignores CSS blend modes and may lack the Bangla font; the browser render is the truth.
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { PlaceLayer, RECIPES, placeFor, type PlaceOpts } from "../src/remotion/place";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? "" : undefined; };
const out = arg("out") ?? "test-videos/places";
const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const styles = arg("styles")?.split(",") ?? ["flatCartoon", "stickman", "notebookDoodle"];
const CW = 270, CH = 480;
let n = 0;

function cell(what: string, opts: PlaceOpts, label: string, frame = 40): string {
  const plan = placeFor(what, opts);
  // drawn inside an <svg> element so React knows the SVG tags; the outer tags are stripped and re-made below
  const svg = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PlaceLayer, { plan, frame, style: opts.style, uid: `u${(n++).toString(36)}` })));
  const body = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const text = label.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}" viewBox="0 0 1080 1920"><rect width="1080" height="1920" fill="#000"/>${body}<rect x="0" y="1800" width="1080" height="120" fill="#000" opacity="0.6"/><text x="24" y="1882" font-size="64" font-family="Helvetica, Arial" font-weight="700" fill="#fff">${text}</text></svg>`;
}
async function sheet(file: string, cells: string[], cols: number) {
  const rows = Math.ceil(cells.length / cols);
  const bufs = await Promise.all(cells.map((s) => sharp(Buffer.from(s)).png().toBuffer()));
  await sharp({ create: { width: cols * CW, height: rows * CH, channels: 3, background: "#222" } })
    .composite(bufs.map((input, i) => ({ input, left: (i % cols) * CW, top: Math.floor(i / cols) * CH })))
    .png().toFile(path.join(out, file));
  console.log("sheet", path.join(out, file), `${cells.length} cells`);
}

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const recipes = RECIPES.filter((r) => !only || only.includes(r.id));
  // 1. every recipe once per style, at its own default hour (interiors by day, horror at night)
  for (const style of styles) {
    await sheet(`recipes-${style}.png`, recipes.map((r) => cell(r.id, { seed: 7, style }, r.id)), 8);
  }
  // 2. the same recipe in four reels
  const seedIds = (only ?? ["village_yard", "dhaka_street", "bazaar", "bedroom_city", "river", "tea_stall"]).slice(0, 6);
  await sheet("seeds.png", seedIds.flatMap((id) => [11, 22, 33, 44].map((seed) => cell(id, { seed, style: "flatCartoon" }, `${id} #${seed}`))), 4);
  // 3. across the day
  const times = ["dawn", "morning", "golden", "dusk", "night"];
  await sheet("day.png", ["village_yard", "old_dhaka_lane", "living_room"].flatMap((id) => times.map((t) => cell(id, { seed: 5, style: "flatCartoon", timeOfDay: t }, `${id} ${t}`))), 5);
  // 4. modifiers on one place
  const mods: [string, PlaceOpts][] = [
    ["grishmo", { season: "grishmo" }], ["borsha rain", { season: "borsha", weather: "rain" }], ["sharat", { season: "sharat" }], ["hemonto", { season: "hemonto" }],
    ["sheet fog", { season: "sheet", weather: "fog", timeOfDay: "morning" }], ["boshonto", { season: "boshonto" }], ["nor'wester", { weather: "nor_wester", timeOfDay: "afternoon" }], ["storm night", { weather: "storm", timeOfDay: "night" }],
    ["folk era", { era: "folk_timeless" }], ["1971", { era: "war71" }], ["future", { era: "future" }], ["poor", { wealth: "poor" }],
    ["festive", { condition: "festive" }], ["wedding night", { condition: "wedding", timeOfDay: "evening" }], ["flooded", { condition: "flooded", season: "borsha" }], ["abandoned", { condition: "abandoned", timeOfDay: "night" }],
  ];
  await sheet("mods.png", mods.map(([label, o]) => cell("village_yard", { seed: 9, style: "flatCartoon", timeOfDay: "noon", ...o }, label)), 8);
  await sheet("mods-street.png", mods.map(([label, o]) => cell("dhaka_street", { seed: 9, style: "flatCartoon", timeOfDay: "noon", ...o }, label)), 8);
  // 5. the same places in each 2D style
  const styleIds = ["village_yard", "dhaka_street", "classroom", "river", "bazaar", "bedroom_village", "haunted_house", "bus_inside"];
  await sheet("styles.png", styleIds.flatMap((id) => styles.map((style) => cell(id, { seed: 3, style }, `${id} ${style.slice(0, 5)}`))), 6);
  // 6. free words
  const phrases = ["a rainy night at the river ghat", "শীতের সকালে গ্রামের উঠান", "a busy bazaar during Eid", "an old Dhaka lane at dusk in the 1990s", "ঈদের রাতে ছাদে", "a haunted rajbari at midnight", "boss's cabin", "a memory of childhood in the village"];
  await sheet("words.png", phrases.map((p) => cell(p, { seed: 4, style: "flatCartoon" }, p.slice(0, 26))), 4);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
