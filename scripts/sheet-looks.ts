/**
 * A look at the character look kit (MASTER §6 item 22, part 2): people composed by castLook and drawn by the real
 * art-style actors, rendered to PNG sheets with the headless Chrome Remotion ships (no bundle needed).
 *   archetypes-<style>.png  every archetype once (text → castLook → toLook2 → the style's Actor)
 *   variety.png             one description, twelve seeds: never the same puppet twice
 *   casts.png               four reels' casts side by side, each pushed apart by the distinctness rule
 *   faces-<style>.png       the face kit close up: shapes, noses, brows, facial hair, glasses, forehead marks, make-up, age
 *   eras.png                "a village man" and "a young woman" across the era ladder and two world packs
 *   npx tsx scripts/sheet-looks.ts [outDir] [--html] [--only=faces,archetypes,variety,casts,eras]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ARCHETYPES, castLook, castLooks, oldFields, toLook2, type LookRecord } from "../src/remotion/character/look";
import type { Character } from "../src/remotion/schema";
import { POSES } from "../src/remotion/stage/rig";
import { artStyle } from "../src/remotion/stage/styles";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const outDir = args[0] || "test-videos/looks";
const CW = 220, CH = 400;

function charOf(l: LookRecord, style: string): Character {
  const o = oldFields(l);
  return { id: l.id, name: l.id, gender: l.gender, age: l.age === "teen" ? "young" : l.age === "middle" ? "adult" : l.age, skin: o.skin, hair: o.hair, hairColor: o.hairColor, top: o.top, topColor: o.topColor, bottom: o.bottom, bottomColor: o.bottomColor, outer: null, extras: o.extras, build: o.build, look: l.says, look2: toLook2(l, { style }), voice: "" } as unknown as Character;
}
function cell(l: LookRecord, style: string, caption: string, zoom = false): string {
  const st = artStyle(style);
  const actor = React.createElement(st.Actor, { d: { char: charOf(l, style), pose: POSES.stand, mood: "neutral", talk: 0, look: [0.3, 0], blink: false, held: null, frame: 0 } });
  const svg = React.createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${CW} ${CH}`, width: CW, height: CH },
    React.createElement("rect", { width: CW, height: CH, fill: style === "notebookDoodle" ? "#f6efd9" : style === "stickman" ? "#e3e5e8" : "#cfe3d8" }),
    React.createElement("rect", { y: CH - 40, width: CW, height: 40, fill: "#b9744c", opacity: 0.5 }),
    React.createElement("g", { transform: zoom ? `translate(${CW / 2 - 30} ${CH + 470}) scale(1.25)` : `translate(${CW / 2 - 6} ${CH - 30}) scale(0.5)` }, actor));
  return `<figure><div class="pic">${renderToStaticMarkup(svg)}</div><figcaption>${caption}</figcaption></figure>`;
}
const chrome = (() => {
  const found: string[] = [];
  const walk = (d: string, depth: number) => { if (depth > 4 || !fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name === "chrome-headless-shell") found.push(p); } };
  walk("node_modules/.remotion/chrome-headless-shell", 0);
  return found[0];
})();
function sheet(name: string, figs: string[], cols = 8) {
  const rows = Math.ceil(figs.length / cols);
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#222;font:12px sans-serif;color:#eee}main{display:grid;grid-template-columns:repeat(${cols},${CW}px);gap:6px;padding:6px}figure{margin:0}figcaption{padding:2px 3px;height:30px;overflow:hidden}.pic{width:${CW}px;height:${CH}px;overflow:hidden}</style></head><body><main>${figs.join("")}</main></body></html>`;
  const file = path.resolve(outDir, `${name}.html`), png = path.resolve(outDir, `${name}.png`);
  fs.writeFileSync(file, html);
  let shot = false;
  if (chrome && !process.argv.includes("--html")) {
    try { execFileSync(chrome, ["--headless", "--hide-scrollbars", "--disable-gpu", `--screenshot=${png}`, `--window-size=${cols * (CW + 6) + 12},${rows * (CH + 42) + 12}`, `file://${file}`], { stdio: "ignore", timeout: 60_000 }); shot = fs.existsSync(png); } catch { shot = false; }
  }
  console.log(shot ? `sheet ${png}` : `open ${file}`);
}

fs.mkdirSync(outDir, { recursive: true });
const only = process.argv.find((a) => a.startsWith("--only="))?.slice(7);
const want = (name: string) => !only || only.split(",").includes(name);

// the face kit close up: one part changed at a time on the same person
const FACE_VARIANTS: [string, Partial<LookRecord["face"]>][] = [
  ["plain", {}], ["shape square", { shape: "square" }], ["shape long", { shape: "long" }], ["shape pear", { shape: "pear" }], ["shape heart", { shape: "heart" }],
  ["nose button", { nose: "button" }], ["nose broad", { nose: "broad" }], ["nose hooked", { nose: "hooked" }], ["nose long", { nose: "long" }], ["nose bulbous", { nose: "bulbous" }],
  ["brows thick", { brows: "thick" }], ["brows bushy white", { brows: "bushy_white" }], ["unibrow", { brows: "unibrow" }], ["eyes hooded", { eyes: "hooded" }], ["mole", { mole: true }],
  ["stubble", { facialHair: "stubble" }], ["moustache thin", { facialHair: "moustache_thin" }], ["moustache thick", { facialHair: "moustache_thick" }], ["handlebar", { facialHair: "handlebar" }], ["beard short", { facialHair: "beard_short" }],
  ["beard long", { facialHair: "beard_long" }], ["goatee", { facialHair: "goatee" }], ["glasses round", { glasses: "round" }], ["glasses square", { glasses: "square" }], ["glasses thick", { glasses: "thick" }],
  ["sunglasses", { glasses: "sun", glassesColor: "#14131a" }], ["half-moon", { glasses: "half" }], ["tip red", { forehead: "tip_red" }], ["bindi design", { forehead: "bindi_design" }], ["sindoor", { forehead: "sindoor" }],
  ["tilak", { forehead: "tilak" }], ["prayer mark", { forehead: "prayer_mark" }], ["kajal", { makeup: "kajal" }], ["lipstick", { makeup: "lipstick" }], ["age lines 0.5", { ageLines: 0.5 }], ["age lines 0.9", { ageLines: 0.9 }],
];
if (want("faces")) {
  const man = castLook("a man", { seed: 11, id: "face", gender: "male", age: "adult" }), woman = castLook("a woman", { seed: 12, id: "face2", gender: "female", age: "adult" });
  const bare = (l: LookRecord): LookRecord => ({ ...l, headwear: { id: "none", color: "#000000" }, face: { ...l.face, shape: "oval", nose: "straight", brows: "straight", facialHair: "clean", glasses: "none", forehead: "none", makeup: "none", ageLines: 0, mole: false, eyes: "almond" } });
  for (const style of ["flatCartoon", "notebookDoodle", "stickman"]) {
    const figs = FACE_VARIANTS.map(([name, f], i) => { const b = bare(i % 2 ? woman : man); return cell({ ...b, face: { ...b.face, ...f } }, style, name, true); });
    sheet(`faces-${style}`, figs, 9);
  }
}
// every archetype once, described the way a writer would (its label), in each 2D style
const people = ARCHETYPES.map((a) => ({ a, l: castLook(a.label, { seed: 7, id: a.id }) }));
if (want("archetypes")) for (const style of ["flatCartoon", "notebookDoodle", "stickman"]) sheet(`archetypes-${style}`, people.map(({ a, l }) => cell(l, style, `${a.id} · ${l.costume.id} · ${l.headwear.id === "none" ? l.hair.style : l.headwear.id}`)), 10);

// one description, many seeds (only built when wanted)
const variety = ["a rickshaw puller", "a young woman, a college student", "an old village grandfather", "ছোট্ট একটা ছেলে"].flatMap((t) => [1, 2, 3, 4, 5, 6].map((s) => ({ t, l: castLook(t, { seed: s, id: "p" }) })));
if (want("variety")) sheet("variety", variety.map(({ t, l }) => cell(l, "flatCartoon", `${t.slice(0, 22)} · seed · ${l.costume.id}`)), 12);

// whole casts, distinct
const casts = [
  [{ id: "dadu", text: "দাদু" }, { id: "dadi", text: "দাদি" }, { id: "baba", text: "বাবা, অফিসে চাকরি করেন" }, { id: "ma", text: "মা" }, { id: "rumi", text: "ছোট মেয়ে রুমি", age: "child", gender: "female" }, { id: "tutul", text: "দুষ্টু ছেলে টুটুল", age: "child" }],
  [{ id: "hero", text: "the hero, a young delivery rider" }, { id: "villain", text: "a gangster villain", role: "villain" }, { id: "cop", text: "a police inspector" }, { id: "friend", text: "his chubby best friend" }, { id: "doctor", text: "a woman doctor" }, { id: "tea", text: "the tea-stall owner" }],
  [{ id: "raja", text: "the king" }, { id: "rani", text: "the queen" }, { id: "rajkonna", text: "the princess" }, { id: "montri", text: "the scheming court minister" }, { id: "jadukor", text: "an old wizard" }, { id: "pori", text: "a fairy" }],
  [{ id: "a", text: "a man" }, { id: "b", text: "a man" }, { id: "c", text: "a man" }, { id: "d", text: "a man" }, { id: "e", text: "a woman" }, { id: "f", text: "a woman" }],
];
const castFigs = casts.flatMap((c, i) => castLooks(c, { seed: 100 + i }).map((l) => cell(l, "flatCartoon", `${l.id} · ${l.archetype} · ${l.signature.colour}/${l.signature.head}`)));
if (want("casts")) sheet("casts", castFigs, 6);

const eras = ["sultanate_mughal", "colonial", "pak", "war71", "nostalgia", "y2k", "now", "future", "medieval_europe", "victorian"];
const eraFigs = ["a village man", "a young woman"].flatMap((t) => eras.map((e, i) => { const l = castLook(t, { seed: 3 + i, id: t, era: e }); return cell(l, "flatCartoon", `${e} · ${l.costume.id}`); }));
if (want("eras")) sheet("eras", eraFigs, 10);
