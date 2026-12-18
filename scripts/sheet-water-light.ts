/**
 * A look at water with depth (A6) and 2D light (A12, A16f) before they are wired into the stage: each panel is a
 * hand-built frame (a real art style's set shell and people, plus the new layers from stage/water.tsx and
 * stage/light2d.tsx), rendered to SVG with React and photographed by Remotion's own headless Chrome.
 *  sheet A: river crossing (flat, rain on water, floaters, cast shadows) · room flood low and high (rising water) ·
 *           sunset pond (silhouettes, reflections)
 *  sheet B: night street (wet ground, puddle reflections, sodium light) · gobos (window bars, fan, shadows by the
 *           window) · indoor weather (leaking roof, wind at a window) · horror (single bulb, under-light)
 *  sheet C: the river in Stickman and Notebook Doodle · camera at the waterline (split) · bath-scale water
 *   npx tsx scripts/sheet-water-light.ts [outDir]
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Character } from "../src/remotion/schema";
import { FLOOR, H, W, type SetPlan } from "../src/remotion/stage/catalog";
import { POSES, type Pose } from "../src/remotion/stage/rig";
import { artStyle } from "../src/remotion/stage/styles";
import { Floaters, Reflection, UnderwaterGrade, WaterBody, WaterCut, actorCut, regionPath, waterRegions, type WaterRegion } from "../src/remotion/stage/water";
import { CastShadow, Gobo, HorrorLight, RoofLeak, Silhouette, SilhouetteSky, WetGround, WindowWeather, silhouetteK, sunAt } from "../src/remotion/stage/light2d";

const h = React.createElement;
const outDir = process.argv[2] || "test-videos/water-light";
const chars: Character[] = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/flatCartoon.timeline.json", "utf8")).characters;
const [A, B] = chars;

type Person = { who: Character; x: number; y: number; scale: number; face?: 1 | -1; pose?: Pose; mood?: string };
const plan = (p: Partial<SetPlan>): SetPlan => ({ place: "outdoor", light: "day", wall: "#e9dcc0", floor: "#b98d5a", backdrop: "river", pieces: [], ...p });

/** one person drawn by the art style, feet at (x, y) */
function person(styleId: string, p: Person, f: number) {
  const st = artStyle(styleId);
  return h("g", { transform: `translate(${p.x} ${p.y}) scale(${(p.face ?? 1) * p.scale} ${p.scale})` },
    h(st.Actor, { d: { char: p.who, pose: p.pose ?? POSES.stand, mood: (p.mood ?? "neutral") as never, talk: 0, look: [0, 0], blink: false, held: null, frame: f } }));
}
/** a person standing in water (cut by the region), else plain */
function wading(styleId: string, uid: string, p: Person, regions: WaterRegion[], f: number, skey: "flat" | "stick" | "doodle") {
  const c = actorCut(regions, p, f);
  const body = person(styleId, p, f);
  if (!c || !c.region) return body;
  return h(WaterCut, { uid, lineY: c.lineY, sink: c.sink, x: p.x, w: 150 * p.scale, frame: f, palette: c.region.palette, style: skey, children: body });
}
const svg = (...kids: React.ReactNode[]) => h("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${W} ${H}`, width: 540, height: 960, style: { display: "block" } }, ...kids);
const shell = (styleId: string, p: SetPlan, f: number, uid: string) => h(artStyle(styleId).Shell, { plan: p, frame: f, uid, dark: p.light === "night", night: p.light === "night" });
const label = (t: string) => h("text", { x: 30, y: 80, fontSize: 46, fontFamily: "sans-serif", fontWeight: 700, fill: "#fff", stroke: "#000", strokeWidth: 8, paintOrder: "stroke" }, t);

// ── panels ──
function river(styleId: string, skey: "flat" | "stick" | "doodle", f: number, title: string) {
  const regions = waterRegions({ level: 0.32, flow: 0.5 }, { level: 0.32, hint: { place: "outdoor", backdrop: "river" }, seed: 7 });
  const sun = sunAt(9, { place: "outdoor" });
  const ppl: Person[] = [{ who: A, x: 300, y: 1462, scale: 0.86 }, { who: B, x: 640, y: 1640, scale: 1.25, face: -1, mood: "nervous" }];
  return svg(shell(styleId, plan({}), f, `r${skey}`),
    h(CastShadow, { foot: { x: 180, y: 1380 }, sun, footW: 60, children: person(styleId, { who: A, x: 180, y: 1380, scale: 0.7 }, f) }),
    person(styleId, { who: A, x: 180, y: 1380, scale: 0.7 }, f),
    h(WaterBody, { regions, frame: f, uid: `wb${skey}`, style: skey, rain: 0.7, seed: 7 }),
    h(Floaters, { uid: `fl${skey}`, region: regions[0], items: [{ kind: "slipper", x: 0.15, y: 0.62 }, { kind: "boat", x: 0.82, y: 0.45 }, { kind: "hyacinth", x: 0.5, y: 0.85 }], frame: f, shotT: 0.5, seed: 7, style: skey }),
    ...ppl.map((p, i) => wading(styleId, `wd${skey}${i}`, p, regions, f, skey)),
    label(title));
}
function flood(level: number, f: number, title: string) {
  const p = plan({ place: "room", wall: "#d9c9a8", floor: "#8a6a4a" });
  const regions = waterRegions({ level }, { level, hint: { place: "room" }, seed: 3 });
  const ppl: Person[] = [{ who: A, x: 330, y: 1500, scale: 1, mood: "shock" }, { who: B, x: 760, y: 1640, scale: 1.25, face: -1, mood: "sad", pose: POSES.holdUp ?? POSES.stand }];
  return svg(shell("flatCartoon", p, f, "fl"),
    h(WaterBody, { regions, frame: f, uid: "fb", seed: 3 }),
    h(Floaters, { uid: "ff", region: regions[0], items: [{ kind: "pot" }, { kind: "slipper", color: "#e05a3a" }, { kind: "bottle" }, { kind: "cloth" }], frame: f, shotT: 0.5, seed: 3 }),
    ...ppl.map((q, i) => wading("flatCartoon", `fw${i}`, q, regions, f, "flat")),
    label(title));
}
function sunsetPond(f: number) {
  const regions = waterRegions([{ kind: "pond", place: "front", bank: FLOOR + 250, level: 0.4 }], { hint: { place: "outdoor" }, seed: 5 });
  const r = regions[0];
  const ppl: Person[] = [{ who: A, x: 420, y: 1462, scale: 0.86 }, { who: B, x: 600, y: 1462, scale: 0.86, face: -1 }];
  const k = silhouetteK(18.1);
  const drawn = h("g", null, ...ppl.map((p) => person("flatCartoon", p, f)));
  return svg(shell("flatCartoon", plan({ backdrop: "field", light: "evening" }), f, "sp"),
    h(SilhouetteSky, { uid: "sk", kind: "sunset", frame: f, horizon: FLOOR, sunX: 520 }),
    h("rect", { x: 0, y: FLOOR, width: W, height: H - FLOOR, fill: "#3a2230" }),
    h(WaterBody, { regions, frame: f, uid: "spw", seed: 5 }),
    h(Reflection, { uid: "spr", kind: "water", axis: 1462, frame: f, clipD: regionPath(r, f), length: 520, children: h(Silhouette, { uid: "srs", k, side: 0, children: drawn }) }),
    h(Silhouette, { uid: "sps", k, side: 0, children: drawn }),
    label("sunset pond: silhouette + reflection"));
}
function nightStreet(f: number) {
  const ppl: Person[] = [{ who: A, x: 330, y: 1560, scale: 1.1 }, { who: B, x: 760, y: 1600, scale: 1.2, face: -1 }];
  return svg(shell("flatCartoon", plan({ backdrop: "city", light: "night", floor: "#4a4a52" }), f, "ns"),
    h(WetGround, { y0: FLOOR, frame: f, uid: "wg" }),
    h("ellipse", { cx: 810, cy: 1620, rx: 170, ry: 40, fill: "#2a3550", opacity: 0.8 }),
    ...ppl.map((p, i) => h(Reflection, { key: i, uid: `nr${i}`, kind: "wet", axis: p.y, frame: f, length: 300, opacity: 0.4, children: person("flatCartoon", p, f) })),
    h(Reflection, { uid: "pud", kind: "puddle", axis: 1600, frame: f, clipD: "M640 1620 a170 40 0 1 0 340 0 a170 40 0 1 0 -340 0 Z", children: person("flatCartoon", ppl[1], f) }),
    ...ppl.map((p) => person("flatCartoon", p, f)),
    h(HorrorLight, { kind: "sodium", frame: f, uid: "so", strength: 0.7 }),
    label("night street: wet ground, puddle, sodium"));
}
function gobos(f: number) {
  const p = plan({ place: "room", wall: "#e9dcc0", floor: "#b9845a" });
  const sun = sunAt(11, { place: "room", lightX: 160 });
  const ppl: Person[] = [{ who: A, x: 560, y: 1600, scale: 1.2 }];
  return svg(shell("flatCartoon", p, f, "gb"),
    h("rect", { x: 60, y: 420, width: 300, height: 380, fill: "#bfe6ff", stroke: "#1d1b2e", strokeWidth: 10 }),
    h(Gobo, { kind: "window", x: 260, y: 1300, w: 520, h: 300, skew: 30, frame: f, strength: 0.7, uid: "gw" }),
    h(Gobo, { kind: "fan", x: 640, y: 1250, w: 360, h: 140, frame: f, strength: 0.5, uid: "gf" }),
    h(Gobo, { kind: "jali", x: 640, y: 240, w: 360, h: 360, frame: f, strength: 0.55, uid: "gj" }),
    ...ppl.map((q) => h(CastShadow, { foot: q, sun, footW: 110, children: person("flatCartoon", q, f) })),
    ...ppl.map((q) => person("flatCartoon", q, f)),
    label("gobos: window, fan, jali + shadow"));
}
function indoorWeather(f: number) {
  const p = plan({ place: "room", wall: "#cfc6b4", floor: "#7d6a55" });
  return svg(shell("flatCartoon", p, f, "iw"),
    h("rect", { x: 620, y: 380, width: 340, height: 420, fill: "#33405e", stroke: "#1d1b2e", strokeWidth: 12 }),
    h(WindowWeather, { x: 620, y: 380, w: 340, h: 420, kind: "storm", frame: f, uid: "ww", dir: -1 }),
    h(RoofLeak, { x: 300, ceilingY: 160, floorY: 1560, frame: f, intensity: 0.8, shotT: 0.7, uid: "rl" }),
    person("flatCartoon", { who: B, x: 520, y: 1620, scale: 1.2, mood: "sad" }, f),
    h(WindowWeather, { x: 620, y: 380, w: 340, h: 420, kind: "wind", frame: f, uid: "ww2", dir: -1, intensity: 0.8 }),
    label("indoor: roof leak, storm + wind at window"));
}
function horror(f: number) {
  const p = plan({ place: "room", wall: "#9aa08a", floor: "#5a5048", light: "night" });
  const q: Person = { who: A, x: 380, y: 1600, scale: 1.2, mood: "shock" };
  return svg(shell("flatCartoon", p, f, "hr"),
    person("flatCartoon", q, f),
    person("flatCartoon", { who: B, x: 800, y: 1500, scale: 1, face: -1, mood: "angry" }, f),
    h(HorrorLight, { kind: "bulb", frame: f, uid: "hb", x: 640, y: 560, floorY: 1560 }),
    h(HorrorLight, { kind: "under", frame: f, uid: "hu", x: 380, y: 1100, strength: 0.8 }),
    label("horror: single bulb + under-light"));
}
function split(f: number) {
  const regions = waterRegions({ level: 0.36 }, { level: 0.36, hint: { place: "outdoor", backdrop: "river" }, seed: 9 });
  const q: Person = { who: B, x: 540, y: 1640, scale: 1.25, mood: "shock" };
  return svg(shell("flatCartoon", plan({}), f, "sl"),
    h(WaterBody, { regions, frame: f, uid: "slw", seed: 9 }),
    wading("flatCartoon", "slc", q, regions, f, "flat"),
    label("waterline camera: split"));
}
function bath(f: number) {
  const p = plan({ place: "room", wall: "#dfeef0", floor: "#c8d6d8" });
  const regions = waterRegions([{ kind: "bath", x: 540, y: 1560, w: 520, level: 0.8 }], { hint: { place: "room" }, seed: 2 });
  return svg(shell("flatCartoon", p, f, "bt"),
    h("rect", { x: 270, y: 1520, width: 540, height: 200, rx: 60, fill: "#ffffff", stroke: "#1d1b2e", strokeWidth: 10 }),
    h(WaterBody, { regions, frame: f, uid: "btw", seed: 2 }),
    h(Floaters, { uid: "btf", region: regions[0], items: [{ kind: "ball", size: 70, color: "#ffd23f" }, { kind: "boat", size: 80 }], frame: f, shotT: 0.4, seed: 2 }),
    label("bath-scale water + floaters"));
}

const sheets: Record<string, React.ReactNode[]> = {
  A: [river("flatCartoon", "flat", 40, "river: rain, floaters, wading"), flood(0.14, 30, "flood rising: low"), flood(0.42, 60, "flood rising: high"), sunsetPond(50)],
  B: [nightStreet(40), gobos(37), indoorWeather(44), horror(50)],
  C: [river("stickman", "stick", 40, "stickman river"), river("notebookDoodle", "doodle", 40, "doodle river"), h("div", { style: { position: "relative", width: 540, height: 960 } }, split(30), h("div", { style: { position: "absolute", inset: 0 } }, renderUnder(30))), bath(20)],
};
function renderUnder(f: number) { return h("div", { style: { position: "absolute", inset: 0 } }, h(UnderwaterGrade, { uid: "ug", mode: "split", frame: f, lineY: 1300 })); }

// photographed by Remotion's own headless Chrome (the same browser that renders the reels), through its page API
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { openBrowser } = await import("@remotion/renderer");
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: process.platform === "darwin" ? "angle" : "swangle" } });
  const page = await browser.newPage({ context: () => null, logLevel: "error", indent: false, pageIndex: 0, onBrowserLog: null, onLog: () => undefined });
  for (const [name, panels] of Object.entries(sheets)) {
    const html = `<!doctype html><html><body style="margin:0;background:#222;display:flex;gap:0">${panels.map((p) => `<div style="width:540px;height:960px;overflow:hidden;position:relative">${renderToStaticMarkup(p as React.ReactElement)}</div>`).join("")}</body></html>`;
    const file = path.resolve(outDir, `sheet-${name}.html`), png = path.resolve(outDir, `sheet-${name}.png`);
    fs.writeFileSync(file, html);
    await page.setViewport({ width: 540 * panels.length, height: 960, deviceScaleFactor: 1 });
    await page.goto({ url: `file://${file}`, timeout: 60_000 });
    const { value: shot } = (await page._client().send("Page.captureScreenshot", { format: "png" })) as unknown as { value: { data: string } };
    fs.writeFileSync(png, Buffer.from(shot.data, "base64"));
    console.log("sheet", png);
  }
  await browser.close({ silent: true });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
