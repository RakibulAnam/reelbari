/**
 * Contact sheets of the prop system (MASTER item 27): every prop in the catalogue drawn by PropDraw straight to SVG
 * (react-dom/server) and rasterised with sharp. Look at them: props should differ between seeds of one prop, read
 * at a glance, and keep each style's pen.
 *   npx tsx scripts/sheet-props.ts [--out test-videos/props] [--only kettle,kolshi] [--styles flatCartoon,stickman]
 * Sheets written:
 *   catalogue-<style>.png   every prop once
 *   seeds.png               Bangla props × six seeds (six reels)
 *   states.png              props in their states (open, on, lit, broken, burning, wet, dirty, old, new, spilled…)
 *   era.png                 the same words in 1905, 1971, 1995, 2003 and 2024
 *   words.png               free phrases in English and Bangla
 *   held.png                hand props anchored at their grip, as the rig holds them
 * Note: sharp's SVG renderer ignores CSS blend modes and may lack the Bangla font; the browser render is the truth.
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { PROPS, PropDraw, propFor, type PropOpts, type PropPlan } from "../src/remotion/prop";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? "" : undefined; };
const out = arg("out") ?? "test-videos/props";
const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const styles = arg("styles")?.split(",") ?? ["flatCartoon", "stickman", "notebookDoodle"];
const C = 220;
let n = 0;
const BG: Record<string, string> = { flatCartoon: "#dfe9f2", stickman: "#f3f2ee", notebookDoodle: "#fbf6e6" };

function cell(plan: PropPlan, label: string, style: string, o: { frame?: number; anchor?: "base" | "grip" } = {}): string {
  const pad = 22, inner = C - pad * 2 - 26;
  const lying = Math.abs(plan.tilt) > 45, ew = lying ? plan.h : plan.w, eh = lying ? plan.w : plan.h;
  const s = Math.min(inner / Math.max(1, ew), inner / Math.max(1, eh), 3), k = o.anchor === "grip" ? Math.min(s, 1.1) : s;
  const el = React.createElement(PropDraw, { plan, frame: o.frame ?? 12, x: C / 2, y: o.anchor === "grip" ? C / 2 : C - pad - 26, scale: k, style, uid: `u${(n++).toString(36)}`, lw: Math.max(1.5, Math.min(12, 2.6 / k)), anchor: o.anchor ?? "base" });
  const svg = renderToStaticMarkup(React.createElement("svg", {}, el));
  const body = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const text = label.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  const cross = o.anchor === "grip" ? `<path d="M${C / 2 - 8} ${C / 2}h16M${C / 2} ${C / 2 - 8}v16" stroke="#e04848" stroke-width="2"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${C}" height="${C}" viewBox="0 0 ${C} ${C}"><rect width="${C}" height="${C}" fill="${BG[style] ?? "#eee"}"/>${body}${cross}<rect x="0" y="${C - 24}" width="${C}" height="24" fill="#000" opacity="0.55"/><text x="6" y="${C - 7}" font-size="13" font-family="Helvetica, Arial" font-weight="700" fill="#fff">${text}</text></svg>`;
}
async function sheet(file: string, cells: string[], cols: number) {
  const rows = Math.ceil(cells.length / cols);
  const bufs = await Promise.all(cells.map((s) => sharp(Buffer.from(s)).png().toBuffer()));
  await sharp({ create: { width: cols * C, height: rows * C, channels: 3, background: "#222" } })
    .composite(bufs.map((input, i) => ({ input, left: (i % cols) * C, top: Math.floor(i / cols) * C })))
    .png().toFile(path.join(out, file));
  console.log("sheet", path.join(out, file), `${cells.length} cells`);
}
const P = (what: string, o: PropOpts = {}) => propFor(what, { seed: 7, ...o });

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const ids = PROPS.map((p) => p.id).filter((id) => !only || only.includes(id));
  // 1. the whole catalogue, once per style
  for (const style of styles) await sheet(`catalogue-${style}.png`, ids.map((id) => cell(P(id, { style }), id, style)), 14);
  // 2. one prop in six reels
  const seedIds = only ?? ["cha_cup", "kettle", "kolshi", "hari", "tiffin", "umbrella", "hand_fan", "plastic_chair", "khat", "almirah", "rickshaw", "basket", "tin_trunk", "hurricane", "book", "mishti", "biryani", "dingi"];
  await sheet("seeds.png", seedIds.flatMap((id) => [1, 2, 3, 4, 5, 6].map((seed) => cell(propFor(id, { seed }), `${id} #${seed}`, "flatCartoon"))), 6);
  // 3. states
  const st: [string, string][] = [
    ["umbrella", "open"], ["umbrella", "closed"], ["umbrella", "wet, open"], ["tin_trunk", "open"], ["tin_trunk", "old"], ["laptop", "open"], ["laptop", "closed"],
    ["book", "open"], ["hurricane", "lit"], ["hurricane", "unlit"], ["candle", "lit"], ["kupi", "lit"], ["bulb", "unlit"], ["tv", "on"], ["tv", "off"], ["tv", "broken"],
    ["cha_cup", "steaming"], ["cha_cup", "empty"], ["cha_cup", "spilled"], ["glass", "half"], ["glass", "broken"], ["plastic_chair", "broken"], ["plastic_chair", "burning"],
    ["wood_chair", "old"], ["wood_chair", "new"], ["almirah", "open"], ["fishing_net", "open"], ["smartphone", "broken"], ["mirror", "broken"], ["cake", "lit"],
    ["rice_plate", "eaten"], ["gift_box", "open"], ["gift_box", "wrapped"], ["magic_wand", "glowing"], ["rickshaw", "folded"], ["rickshaw", "dirty"], ["bucket", "dirty"], ["kolshi", "wet"],
    ["ceiling_fan", "on"], ["newspaper", "folded"], ["harmonium", "open"], ["mat", "folded"],
  ];
  await sheet("states.png", st.map(([id, s]) => cell(propFor(id, { seed: 3, state: s }), `${id}: ${s}`, "flatCartoon")), 7);
  // 4. era swaps
  const years = [1905, 1971, 1995, 2003, 2024];
  await sheet("era.png", ["phone", "mobile phone", "light", "tv", "computer", "fan", "chair", "music", "iron"].flatMap((w) => years.map((y) => { const p = propFor(w, { seed: 5, era: y }); return cell(p, `${w} ${y} → ${p.id}`, "flatCartoon"); })), 5);
  // 5. words
  const phrases = ["a red umbrella", "ভাঙা কাপ", "old tin trunk", "চায়ের কেতলি", "lit hurricane lantern", "মাটির কলসি", "a blue plastic chair", "খোলা বই", "burning newspaper", "দুধ চা", "wet gamchha", "জ্বলন্ত মোমবাতি", "golden crown", "রিকশা", "steaming biryani", "হাতপাখা", "a dirty football", "নৌকা", "empty glass", "spaceship"];
  await sheet("words.png", phrases.map((w) => cell(propFor(w, { seed: 9 }), w, "flatCartoon")), 5);
  // 6. held at the grip, in the three styles
  const held = ["cha_cup", "kettle", "umbrella", "lathi", "smartphone", "hand_fan", "book", "hurricane", "sickle", "ektara", "broom", "mic".replace("mic", "microphone")];
  await sheet("held.png", styles.flatMap((style) => held.map((id) => cell(propFor(id, { seed: 2, style }), `${id} grip`, style, { anchor: "grip" }))), held.length);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
