/**
 * A look at the composed body (MASTER §6 item 22, part 1) in all three 2D art styles: one PNG per style.
 *  - bodies: a grid of composed people (Bangla dress first: lungi, saree, burqa, panjabi and topi, school uniforms,
 *    salwar kameez with orna, hijab, a plain police uniform, a farmer, an old woman with the anchal over her head …),
 *    each standing, three moments of their own walk, and seated. Hair and cloth chains are replayed from the walk.
 *  - walks: every gait at four moments, and a saree and a lungi walking across six frames (skirt legs + anchal).
 *  - ramp: the skin ramp and the age × build × height proportions on one average person.
 *   npx tsx scripts/sheet-bodies.ts [outDir] [flatCartoon|notebookDoodle|stickman …] [--html] [--chrome]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import sharp from "sharp";
import { renderToStaticMarkup } from "react-dom/server";
import { CharacterSchema, type Character } from "../src/remotion/schema";
import { POSES, type ActorDraw, type Pose } from "../src/remotion/stage/rig";
import { artStyle } from "../src/remotion/stage/styles";
import { AGES, BUILDS, GAIT_SPECS, SKIN_RAMP, composeFigure, figureFromCharacter, gaitFor, gaitPose, gaitSpeed, dimsOf, type Figure, type Gait, type FigureHints } from "../src/remotion/character/body";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const outDir = args[0] || "test-videos/bodies";
const templates = args.length > 1 ? args.slice(1) : ["flatCartoon", "notebookDoodle", "stickman"];

const PEOPLE: [string, FigureHints, number][] = [
  ["lungi + vest + gamchha", { gender: "male", age: "adult", costume: "lungiVest" }, 11],
  ["saree, anchal", { gender: "female", age: "adult", costume: "saree", hair: "braid" }, 12],
  ["burqa + hijab", { gender: "female", age: "adult", costume: "burqa" }, 13],
  ["old: panjabi, topi, cane", { gender: "male", age: "old", costume: "panjabiTopi", acc: ["cane"], facial: "longBeard" }, 14],
  ["school girl, plaits", { gender: "female", age: "child", costume: "schoolGirl", hair: "plaits" }, 15],
  ["school boy", { gender: "male", age: "child", costume: "schoolBoy" }, 16],
  ["teen, kameez + orna", { gender: "female", age: "teen", costume: "salwarKameez", hair: "ponytail" }, 17],
  ["police (plain)", { gender: "male", age: "adult", costume: "police", build: "heavy" }, 18],
  ["office, heavy", { gender: "male", age: "adult", costume: "office", build: "heavy", height: "short" }, 19],
  ["grandmother, anchal on head", { gender: "female", age: "old", costume: "sareeAnchal" }, 20],
  ["farmer, lungi tied up", { gender: "male", age: "adult", costume: "farmer", build: "thin", height: "tall" }, 21],
  ["hijab + kameez", { gender: "female", age: "adult", costume: "hijabKameez", build: "heavy" }, 22],
  ["teen hoodie", { gender: "male", age: "teen", costume: "hoodie", hair: "spiky" }, 23],
  ["long open hair, jeans", { gender: "female", age: "adult", costume: "tshirtJeans", hair: "long", region: "world" }, 24],
];

const charOf = (id: string): Character => CharacterSchema.parse({ id });
const FRAME = 120;
/** one actor, drawn the way the stage draws it (feet on the spot, facing right) */
function actor(style: string, fig: Figure, pose: Pose, id: string, x: number, y: number, k: number, motion?: ActorDraw["motion"], frame = FRAME, mood: ActorDraw["mood"] = "neutral"): React.ReactElement {
  const st = artStyle(style);
  const d: ActorDraw = { char: charOf(id), pose, mood, talk: 0, look: [0.3, 0], blink: false, held: null, frame, figure: fig, motion, dark: false };
  return React.createElement("g", { key: `${id}${x}${y}`, transform: `translate(${x} ${y}) scale(${k})` }, React.createElement(st.Actor, { d }));
}
const walkOf = (fig: Figure, phase: number, frame = FRAME) => {
  const g = gaitFor(fig);
  const D = dimsOf(fig);
  return { pose: gaitPose(g, phase, fig), motion: { vx: gaitSpeed(g, D, fig), gait: g as Gait, phase, from: frame - 60, wind: 0.3 } };
};
const text = (x: number, y: number, s: string, size = 18, color = "#333") => React.createElement("text", { key: `t${x}${y}${s}`, x, y, fontSize: size, fontFamily: "sans-serif", fill: color }, s);
const BG: Record<string, string> = { flatCartoon: "#e4eef2", notebookDoodle: "#fbf6e6", stickman: "#f3f2ee" };

function bodiesSheet(style: string): string {
  const CW = 220, CH = 330, cols = ["stand", "walk .1", "walk .35", "walk .6", "sit"], k = 0.5;
  const W = 230 + cols.length * CW, H = 40 + PEOPLE.length * CH;
  const kids: React.ReactNode[] = [React.createElement("rect", { key: "bg", width: W, height: H, fill: BG[style] ?? "#eee" })];
  cols.forEach((c, i) => kids.push(text(230 + i * CW + 20, 26, c, 20)));
  PEOPLE.forEach(([name, h, seed], r) => {
    const fig = composeFigure(h, seed), y0 = 40 + r * CH, floor = y0 + CH - 30;
    kids.push(text(10, y0 + 40, name, 16), text(10, y0 + 62, `${fig.age} · ${fig.build} · ${fig.height}`, 14, "#666"), text(10, y0 + 82, `gait: ${gaitFor(fig)}`, 14, "#666"));
    kids.push(React.createElement("path", { key: `fl${r}`, d: `M220 ${floor} H${W}`, stroke: "#9a9a9a", strokeWidth: 2 }));
    const id = `p${seed}`;
    kids.push(actor(style, fig, POSES.stand, id, 230 + CW * 0.5, floor, k));
    [0.1, 0.35, 0.6].forEach((ph, j) => { const w = walkOf(fig, ph); kids.push(actor(style, fig, w.pose, id, 230 + CW * (1.5 + j), floor, k, w.motion)); });
    // seated on a stool
    kids.push(React.createElement("rect", { key: `st${r}`, x: 230 + CW * 4.5 - 46, y: floor - 110 * k * dimsOf(fig).legK - 0, width: 70, height: 110 * k * dimsOf(fig).legK, fill: "#b98a5a", stroke: "#555", strokeWidth: 2 }));
    kids.push(actor(style, fig, POSES.sit, id, 230 + CW * 4.5, floor - 110 * k * dimsOf(fig).legK, k));
  });
  return svg(W, H, kids);
}

function walksSheet(style: string): string {
  const gaits = Object.keys(GAIT_SPECS) as Gait[];
  const CW = 170, CH = 300, k = 0.46, phases = [0, 0.25, 0.5, 0.75];
  const W = 160 + Math.max(phases.length * 2, 6) * CW, H = 40 + (gaits.length / 2 + 2) * CH;
  const kids: React.ReactNode[] = [React.createElement("rect", { key: "bg", width: W, height: H, fill: BG[style] ?? "#eee" })];
  const man = composeFigure({ gender: "male", age: "adult", costume: "shirtPants", build: "average", height: "medium" }, 5);
  gaits.forEach((g, i) => {
    const row = Math.floor(i / 2), col = (i % 2) * phases.length, y0 = 40 + row * CH, floor = y0 + CH - 30;
    const who: Figure = g === "bounce" ? composeFigure({ gender: "male", age: "child", costume: "tshirtShorts" }, 6) : g === "cane" ? composeFigure({ gender: "male", age: "old", costume: "lungiShirt", acc: ["cane"] }, 7) : g === "sway" ? { ...man, build: "heavy" } : g === "march" ? composeFigure({ gender: "male", age: "adult", costume: "police" }, 8) : man;
    kids.push(text(160 + col * CW + 6, y0 + 20, g, 18));
    kids.push(React.createElement("path", { key: `fl${i}`, d: `M${160 + col * CW} ${floor} H${160 + (col + phases.length) * CW - 10}`, stroke: "#9a9a9a", strokeWidth: 2 }));
    phases.forEach((ph, j) => { const D = dimsOf(who); kids.push(actor(style, who, gaitPose(g, ph, who), `g${i}`, 160 + (col + j + 0.5) * CW, floor, k, { vx: gaitSpeed(g, D, who), gait: g, phase: ph, from: FRAME - 60, wind: 0.3 })); });
  });
  // a saree and a lungi walking: six consecutive frames, two apart, chains replayed for each frame
  const strip = (label: string, fig: Figure, row: number) => {
    const y0 = 40 + row * CH, floor = y0 + CH - 30, g = gaitFor(fig), D = dimsOf(fig), vx = gaitSpeed(g, D, fig);
    kids.push(text(10, y0 + 40, label, 16));
    kids.push(React.createElement("path", { key: `sf${row}`, d: `M160 ${floor} H${W}`, stroke: "#9a9a9a", strokeWidth: 2 }));
    for (let j = 0; j < 6; j++) { const f = FRAME + j * 3, ph = (f * vx) / (GAIT_SPECS[g].cycle * D.legK * 0.68); kids.push(actor(style, fig, gaitPose(g, ph, fig), `s${row}`, 160 + (j + 0.5) * CW * 1.3, floor, k, { vx, gait: g, phase: ph, from: FRAME - 60, wind: 0.2 }, f)); }
  };
  const base = gaits.length / 2;
  strip("saree, anchal + braid", composeFigure({ gender: "female", age: "adult", costume: "saree", hair: "braid" }, 31), base);
  strip("lungi + gamchha", composeFigure({ gender: "male", age: "adult", costume: "lungiVest" }, 32), base + 1);
  return svg(W, H, kids);
}

function rampSheet(style: string): string {
  const CW = 150, CH = 330, k = 0.5;
  const W = 160 + 8 * CW, H = 40 + 4 * CH;
  const kids: React.ReactNode[] = [React.createElement("rect", { key: "bg", width: W, height: H, fill: BG[style] ?? "#eee" })];
  const floor = (r: number) => 40 + r * CH + CH - 30;
  SKIN_RAMP.forEach((t, i) => kids.push(actor(style, composeFigure({ gender: i % 2 ? "female" : "male", age: "adult", skin: t.base, costume: i % 2 ? "salwarKameez" : "panjabi" }, 40 + i), POSES.stand, `sk${i}`, 160 + (i + 0.5) * CW, floor(0), k), text(160 + i * CW + 8, 40 + 18, t.name, 14)));
  kids.push(text(10, 80, "skin ramp", 16));
  AGES.forEach((a, i) => BUILDS.forEach((b, j) => {
    const fig = composeFigure({ gender: (i + j) % 2 ? "female" : "male", age: a, build: b, height: "medium" }, 60 + i * 3 + j);
    kids.push(actor(style, fig, POSES.stand, `ab${i}${j}`, 160 + (i * 3 + j) * CW * 0.66 + CW * 0.4, floor(1 + Math.floor((i * 3 + j) / 12)), k * 0.9));
  }));
  kids.push(text(10, 40 + CH + 40, "age × build", 16));
  // the old menu turned into figures (figureFromCharacter): the same script line twice gives two different people
  const old = [
    { id: "rahim", gender: "male", age: "adult", top: "panjabi", bottom: "lungi", extras: ["beard"] },
    { id: "karim", gender: "male", age: "adult", top: "panjabi", bottom: "lungi", extras: ["beard"] },
    { id: "nila", gender: "female", age: "young", top: "saree", topColor: "#c8402f" },
    { id: "mitu", gender: "female", age: "young", top: "saree", topColor: "#c8402f" },
    { id: "dadi", gender: "female", age: "old", top: "saree", hair: "grey" },
    { id: "ruma", gender: "female", age: "adult", top: "kameez", hair: "hijab" },
    { id: "tuhin", gender: "male", age: "child", top: "uniform" },
    { id: "boss", gender: "male", age: "adult", top: "suit", build: "stout", extras: ["glasses"] },
  ];
  old.forEach((c, i) => { kids.push(actor(style, figureFromCharacter(c, 9), POSES.stand, c.id, 160 + (i + 0.5) * CW, floor(2), k)); kids.push(text(160 + i * CW + 8, 40 + 2 * CH + 18, c.id, 14)); });
  kids.push(text(10, 40 + 2 * CH + 40, "from the old menu", 16));
  // heights
  (["short", "medium", "tall"] as const).forEach((h, i) => kids.push(actor(style, composeFigure({ gender: "male", age: "adult", height: h, build: "average", costume: "shirtPants" }, 90), POSES.stand, `h${i}`, 160 + (i + 0.5) * CW, floor(3), k)));
  kids.push(React.createElement("g", { key: "tail" }, actor(style, { ...composeFigure({ gender: "female", age: "child", costume: "frock" }, 91), tail: "#8a5a3c" }, gaitPose("bounce", 0.3), "tail", 160 + 4 * CW, floor(3), k, { vx: 12, gait: "bounce", phase: 0.3, from: FRAME - 40, wind: 0.3 })));
  kids.push(text(10, 40 + 3 * CH + 40, "heights; a costume tail", 16));
  return svg(W, H, kids);
}

const svg = (W: number, H: number, kids: React.ReactNode[]) => renderToStaticMarkup(React.createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${W} ${H}`, width: W, height: H }, ...kids));

const chrome = (() => {
  const base = "node_modules/.remotion/chrome-headless-shell";
  const found: string[] = [];
  const walk = (d: string, depth: number) => { if (depth > 4 || !fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name === "chrome-headless-shell") found.push(p); } };
  walk(base, 0);
  return found[0];
})();

fs.mkdirSync(outDir, { recursive: true });
for (const t of templates) {
  for (const [name, make] of [["bodies", bodiesSheet], ["walks", walksSheet], ["ramp", rampSheet]] as const) {
    const t0 = Date.now();
    const body = make(t);
    const m = /viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/.exec(body);
    const w = Math.ceil(Number(m?.[1] ?? 1600)), h = Math.ceil(Number(m?.[2] ?? 1600));
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#222}</style></head><body>${body}</body></html>`;
    const file = path.resolve(outDir, `${t}-${name}.html`), png = path.resolve(outDir, `${t}-${name}.png`);
    fs.writeFileSync(file, html);
    let shot = false;
    if (process.argv.includes("--chrome") && chrome) {
      try { execFileSync(chrome, ["--headless", "--hide-scrollbars", "--disable-gpu", `--screenshot=${png}`, `--window-size=${w},${h}`, `file://${file}`], { stdio: "ignore", timeout: 60_000 }); shot = fs.existsSync(png); } catch { shot = false; }
    }
    // sharp (librsvg) rasterises the SVG anywhere, including sandboxes where the headless Chrome cannot start
    if (!shot && !process.argv.includes("--html")) {
      try { await sharp(Buffer.from(body)).png().toFile(png); shot = fs.existsSync(png); } catch (e) { console.log(`  (no PNG: ${(e as Error).message})`); }
    }
    console.log(`${t} ${name}: ${(html.length / 1024).toFixed(0)} KB in ${Date.now() - t0} ms → ${shot ? png : file}`);
  }
}
