/**
 * Contact sheets of the creature system (MASTER item 34): creatures drawn by CreatureDraw (and the swarm and herd
 * drawers) straight to SVG with react-dom/server, rasterised with sharp. Look at them: every species should read at a
 * glance, differ between seeds, move believably across a gait cycle, and keep each style's pen.
 *   npx tsx scripts/sheet-creatures.ts [--out test-videos/creatures] [--only cow,goat] [--styles rubberHose,lightShadow]
 * Sheets written:
 *   catalogue-<style>.png  every species once, in its default gait
 *   seeds.png              Bangla creatures × six seeds (six reels)
 *   gaits.png              each rig through its gaits (a few frames of each)
 *   cycle.png              one walk / trot / run / flap / swim cycle in 8 frames
 *   faces.png              moods and a talking mouth (lip-sync from a Bangla line)
 *   ghosts.png             the ghost pack from comic to eerie (and with a minor on screen)
 *   words.png              free phrases in English and Bangla
 *   sockets.png            sockets marked: a rider seat, a lead rope, a bird's feet, a cat's lap
 *   groups.png             swarms (bees, birds, fireflies, fish) and herds (cows crossing, ducks in a line) at 3 frames
 * Note: sharp's SVG renderer may lack the Bangla font and ignores blend modes; the browser render is the truth.
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import { CreatureDraw, HerdDraw, SPECIES, SwarmDraw, creatureFor, creatureSocket, type CreatureOpts, type CreaturePlan } from "../src/remotion/creature";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? "" : undefined; };
const out = arg("out") ?? "test-videos/creatures";
const only = arg("only")?.split(",").map((s) => s.trim()).filter(Boolean);
const styles = arg("styles")?.split(",") ?? ["plain", "lightShadow", "notebookDoodle"];
const C = 240;
let n = 0;
const BG: Record<string, string> = { rubberHose: "#dfe9f2", lightShadow: "#f3f2ee", notebookDoodle: "#fbf6e6" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

type CellOpts = { frame?: number; gait?: string; mood?: string; talk?: number; speech?: { text: string; start: number }; marks?: { x: number; y: number; c: string }[]; style?: string; bg?: string };
function cell(plan: CreaturePlan, label: string, o: CellOpts = {}): string {
  const style = o.style ?? plan.style;
  const pad = 18, inner = C - pad * 2 - 26;
  const k = Math.min(inner / Math.max(1, plan.w), (inner - 6) / Math.max(1, plan.h), 3);
  const flyLift = ["flap", "glide", "buzz", "hover"].includes(o.gait ?? plan.gait) ? 0 : 0;
  const hangs = plan.id === "bat" && (o.gait ?? plan.gait) === "perch";
  const x = C / 2 - (plan.plan === "Q4" ? plan.w * 0.04 * k : 0), y = hangs ? pad + 10 : C - pad - 26 - flyLift;
  const el = React.createElement(CreatureDraw, { plan, frame: o.frame ?? 10, gait: o.gait, mood: o.mood, talk: o.talk, speech: o.speech, x, y, scale: k, style, uid: `u${(n++).toString(36)}`, lw: Math.max(1.4, Math.min(10, 2.4 / k)) });
  const svg = renderToStaticMarkup(React.createElement("svg", {}, el));
  const body = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  const marks = (o.marks ?? []).map((m) => `<circle cx="${(x + m.x * k).toFixed(1)}" cy="${(y + m.y * k).toFixed(1)}" r="5" fill="none" stroke="${m.c}" stroke-width="2.5"/><path d="M${(x + m.x * k - 8).toFixed(1)} ${(y + m.y * k).toFixed(1)}h16M${(x + m.x * k).toFixed(1)} ${(y + m.y * k - 8).toFixed(1)}v16" stroke="${m.c}" stroke-width="1.5"/>`).join("");
  const night = plan.id === "wisp" || plan.id === "firefly";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${C}" height="${C}" viewBox="0 0 ${C} ${C}"><rect width="${C}" height="${C}" fill="${o.bg ?? (night ? "#1a2236" : BG[style] ?? "#eee")}"/><path d="M0 ${y.toFixed(1)}H${C}" stroke="#000" stroke-opacity="0.08"/>${body}${marks}<rect x="0" y="${C - 24}" width="${C}" height="24" fill="#000" opacity="0.55"/><text x="6" y="${C - 7}" font-size="13" font-family="Helvetica, Arial" font-weight="700" fill="#fff">${esc(label)}</text></svg>`;
}
function wide(node: React.ReactElement, label: string, w: number, h: number, bg = "#dfe9f2"): string {
  const svg = renderToStaticMarkup(React.createElement("svg", {}, node)).replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 1080 ${(1080 * h) / w}"><rect width="1080" height="${(1080 * h) / w}" fill="${bg}"/>${svg}<rect x="0" y="${(1080 * h) / w - 40}" width="1080" height="40" fill="#000" opacity="0.55"/><text x="10" y="${(1080 * h) / w - 12}" font-size="26" font-family="Helvetica, Arial" font-weight="700" fill="#fff">${esc(label)}</text></svg>`;
}
async function sheet(file: string, cells: string[], cols: number, cw = C, ch = C) {
  const rows = Math.ceil(cells.length / cols);
  const bufs = await Promise.all(cells.map((s) => sharp(Buffer.from(s)).png().toBuffer()));
  await sharp({ create: { width: cols * cw, height: rows * ch, channels: 3, background: "#222" } })
    .composite(bufs.map((input, i) => ({ input, left: (i % cols) * cw, top: Math.floor(i / cols) * ch })))
    .png().toFile(path.join(out, file));
  console.log("sheet", path.join(out, file), `${cells.length} cells`);
}
const P = (what: string, o: CreatureOpts = {}) => creatureFor(what, { seed: 7, ...o });

(async () => {
  fs.mkdirSync(out, { recursive: true });
  const ids = SPECIES.map((s) => s.id).filter((id) => !only || only.includes(id));
  // 1. the whole catalogue, once per style
  for (const style of styles) await sheet(`catalogue-${style}.png`, ids.map((id) => cell(P(id, { style }), id)), 8);
  // 2. one creature in six reels
  const seedIds = only ?? ["cow", "goat", "dog", "cat", "crow", "hen", "duck", "ilish", "snake", "robot", "sheet_ghost", "dragon"];
  await sheet("seeds.png", seedIds.flatMap((id) => [1, 2, 3, 4, 5, 6].map((seed) => cell(creatureFor(id, { seed }), `${id} #${seed}`))), 6);
  // 3. gaits
  const gaits: [string, string[]][] = [["cow", ["idle", "walk", "trot", "run", "sit", "lie"]], ["dog", ["walk", "run", "sit", "lie"]], ["cat", ["walk", "run", "sit", "lie"]], ["horse", ["walk", "trot", "run"]], ["elephant", ["walk", "sit", "lie"]], ["crow", ["idle", "walk", "hop", "peck", "perch", "flap", "glide"]], ["duck", ["walk", "swim", "flap"]], ["bat", ["flap", "perch"]], ["dragon", ["walk", "flap", "glide", "sit"]], ["rui", ["swim", "idle"]], ["dolphin", ["swim", "leap"]], ["crocodile", ["crawl", "swim"]], ["snake", ["slither", "idle"]], ["worm", ["crawl"]], ["ant", ["crawl"]], ["robot", ["roll", "walk", "hover"]], ["tree_ghost", ["float", "stretch"]]];
  await sheet("gaits.png", gaits.flatMap(([id, gs]) => gs.map((g) => cell(P(id), `${id} ${g}`, { gait: g, frame: 7 }))), 8);
  // 4. a cycle in 8 frames
  const cyc: [string, string, number][] = [["cow", "walk", 4], ["dog", "trot", 3], ["horse", "run", 2], ["crow", "flap", 2], ["ilish", "swim", 2], ["snake", "slither", 4], ["robot", "walk", 3]];
  await sheet("cycle.png", cyc.flatMap(([id, g, step]) => Array.from({ length: 8 }, (_, i) => cell(P(id), `${id} ${g} f${i * step}`, { gait: g, frame: i * step }))), 8);
  // 5. faces: moods and a talking mouth
  const moods = ["neutral", "happy", "angry", "scared", "sad", "sleepy", "shock"];
  const faceIds = ["dog", "cat", "goat", "crow", "owl", "ilish", "robot", "sheet_ghost"];
  await sheet("faces.png", faceIds.flatMap((id) => [...moods.map((m) => cell(P(id, { gait: "idle" }), `${id} ${m}`, { mood: m, gait: "idle", frame: 40 })), cell(P(id), `${id} talking`, { gait: "idle", speech: { text: "আমি কথা বলতে পারি", start: 0 }, frame: 5 })]), 8);
  // 6. ghosts from comic to eerie, and with a minor on screen
  const tones: [string, CreatureOpts][] = [["comic", { tone: "comic" }], ["spooky_comic", { tone: "spooky_comic", intensity: 1 }], ["tense 2", { tone: "tense", intensity: 2 }], ["tense 3", { tone: "tense", intensity: 3 }], ["tense 3 + minor", { tone: "tense", intensity: 3, minor: true }]];
  await sheet("ghosts.png", ["sheet_ghost", "tree_ghost", "fish_ghost", "wisp", "tiger", "owl"].flatMap((id) => tones.map(([l, o]) => cell(P(id, o), `${id} ${l}`, { frame: 20 }))), 5);
  // 7. words
  const phrases = ["কালো ছাগল", "a white cow", "বাছুর", "কাকটা", "দোয়েল পাখি", "ইলিশ মাছ", "a huge elephant", "puppy", "বিড়ালছানা", "গোখরা সাপ", "a red robot", "petni", "মেছো ভূত", "আলেয়া", "মৌমাছি", "জোনাকি", "a cricket bat", "unicorn", "baby dragon", "মামদো ভূত"];
  await sheet("words.png", phrases.map((w) => { const p = creatureFor(w, { seed: 9 }); return cell(p, `${w} → ${p.id}`); }), 5);
  // 8. sockets
  const sk: [string, string[]][] = [["horse", ["ride", "ride2", "neck", "mouth"]], ["elephant", ["ride", "ride2", "mouth"]], ["buffalo", ["ride", "back", "neck"]], ["cow", ["neck", "mouth", "head"]], ["crow", ["feet", "mouth", "back"]], ["cat", ["lap", "hold", "head"]], ["hen", ["hold", "feet"]], ["goat", ["neck", "mouth", "hold"]]];
  const COL = ["#e03030", "#2060e0", "#20a040", "#d08000"];
  await sheet("sockets.png", sk.map(([id, names]) => { const p = P(id); const g = id === "cat" ? "lie" : p.gait; return cell(p, `${id}: ${names.join(" ")}`, { gait: g, frame: 0, marks: names.map((nm, i) => { const s = creatureSocket(p, nm, { frame: 0, gait: g }); return s ? { x: s.x, y: s.y, c: COL[i % 4] } : { x: 0, y: 0, c: "#000" }; }) }); }), 4);
  // 9. groups: swarms and herds at three frames
  const W = 540, H = 960 * 0.5;
  const groups: string[] = [];
  for (const fr of [0, 45, 120]) {
    groups.push(wide(React.createElement("g", {}, React.createElement(SwarmDraw, { spec: { kind: "bees", seed: 3, area: { x: 300, y: 150, w: 480, h: 300 } }, frame: fr, scale: 0.5, uid: `b${fr}` })), `bees f${fr}`, W, H));
    groups.push(wide(React.createElement("g", {}, React.createElement(SwarmDraw, { spec: { kind: "birds", seed: 5, area: { x: 100, y: 80, w: 880, h: 300 }, path: [{ x: 100, y: 300 }, { x: 980, y: 150 }], dur: 6 }, frame: fr, scale: 0.45, uid: `r${fr}` })), `birds on a path f${fr}`, W, H));
    groups.push(wide(React.createElement("g", {}, React.createElement(SwarmDraw, { spec: { kind: "fireflies", seed: 8, area: { x: 150, y: 120, w: 780, h: 320 } }, frame: fr, scale: 0.4, uid: `ff${fr}` })), `fireflies f${fr}`, W, H, "#1a2236"));
    groups.push(wide(React.createElement("g", {}, React.createElement(SwarmDraw, { spec: { kind: "fish", seed: 2, count: 24, area: { x: 150, y: 120, w: 780, h: 300 } }, frame: fr, scale: 0.35, uid: `fi${fr}` })), `fish shoal f${fr}`, W, H, "#5a9ac8"));
    groups.push(wide(React.createElement("g", {}, React.createElement(HerdDraw, { spec: { species: "cow", count: 5, seed: 4, path: [{ x: -150, y: 420 }, { x: 1230, y: 440 }], speed: 70 }, frame: fr * 2, scale: 0.42, uid: `h${fr}` })), `cows crossing f${fr * 2}`, W, H, "#c8b890"));
    groups.push(wide(React.createElement("g", {}, React.createElement(HerdDraw, { spec: { species: "duck", count: 6, seed: 6, young: true, path: [{ x: -100, y: 430 }, { x: 1180, y: 430 }], speed: 80, lane: 0 }, frame: fr * 2, scale: 0.7, uid: `d${fr}` })), `ducks in a line f${fr * 2}`, W, H, "#a8c890"));
  }
  await sheet("groups.png", groups, 6, W, H);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
