/**
 * A look at binds, carries and 2D grapples (MASTER §6 item 24): twenty small scenes per art style drawn with the
 * real art-style shell and actors, each body posed by the real solver (grapple.ts linksAt + bind.ts applyBinds),
 * with the contact bus's landings marked by a star. One PNG sheet per style, by the headless Chrome Remotion ships.
 *   npx tsx scripts/sheet-bind.ts [outDir] [rubberHose|notebookDoodle|lightShadow …]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Character } from "../src/remotion/schema";
import { FLOOR, H, W, type SetPlan } from "../src/remotion/stage/catalog";
import { POSES, type Pose } from "../src/remotion/stage/rig";
import { artStyle } from "../src/remotion/stage/styles";
import { applyBinds, type BindBody, type BindCtx, type V2 } from "../src/remotion/stage/bind";
import { linkContacts, linksAt } from "../src/remotion/stage/grapple";
import type { Bind, Combat } from "../src/remotion/stage/types";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const outDir = args[0] || "test-videos/bind";
const templates = args.length > 1 ? args.slice(1) : ["rubberHose", "notebookDoodle", "lightShadow"];

// a cast that does not all look the same: builds, ages, lungi, saree, panjabi, hijab, school uniform
const C = (id: string, o: Partial<Character>): Character => ({ id, name: id, gender: "male", age: "adult", skin: "#c98f62", hair: "short", hairColor: "#1f1612", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#3b3f52", outer: null, extras: [], build: "average", voice: "", ...o }) as Character;
const CAST: Record<string, Character> = {
  rafiq: C("rafiq", { top: "panjabi", topColor: "#f1ead2", bottom: "pants", bottomColor: "#e9e4d4", build: "average" }),
  kalam: C("kalam", { top: "shirt", topColor: "#5b8c3a", bottom: "lungi", bottomColor: "#2f5f9e", build: "stout", skin: "#a8683f" }),
  rina: C("rina", { gender: "female", top: "saree", topColor: "#c2185b", bottom: "skirt", bottomColor: "#c2185b", hair: "bun", skin: "#d9a77e" }),
  amena: C("amena", { gender: "female", top: "kameez", topColor: "#2b2d3a", bottom: "skirt", bottomColor: "#2b2d3a", hair: "hijab", build: "slim" }),
  khuku: C("khuku", { gender: "female", age: "child", top: "shirt", topColor: "#ffffff", bottom: "skirt", bottomColor: "#1f4e9c", hair: "long" }),
  babu: C("babu", { age: "child", top: "shirt", topColor: "#ffffff", bottom: "shorts", bottomColor: "#1f4e9c", hair: "short", skin: "#b67a4c" }),
  dada: C("dada", { age: "old", top: "panjabi", topColor: "#ffffff", bottom: "lungi", bottomColor: "#8a6d3b", hairColor: "#d8d4cc", build: "slim" }),
  groom: C("groom", { top: "panjabi", topColor: "#e8c15a", bottom: "pants", bottomColor: "#f5f0e0", outer: "#b23a48" }),
  mango: C("mango", { top: "tshirt", topColor: "#e0702a", bottom: "shorts", bottomColor: "#222", build: "stout" }),
  tiger: C("tiger", { top: "tshirt", topColor: "#f2c94c", bottom: "shorts", bottomColor: "#444", build: "average", skin: "#8d5a37" }),
};
const KIDS = new Set(["khuku", "babu"]);
const sc = (id: string) => (KIDS.has(id) ? 0.7 : 1);

type B = { who: string; x: number; face: 1 | -1; pose?: Pose; dy?: number };
type Scene = { name: string; bodies: B[]; binds?: Bind[]; combat?: Combat; at: number; register?: BindCtx["register"]; intensity?: 0 | 1 | 2 | 3; props?: Record<string, V2>; prop?: "pole" | "rope" };
const Y = FLOOR + 330;
const SCENES: Scene[] = [
  { name: "handshake", at: 40, bodies: [{ who: "rafiq", x: 420, face: 1 }, { who: "kalam", x: 660, face: -1 }], binds: [{ kind: "hold", who: ["rafiq"], on: "kalam", t: 0, d: 1 }] },
  { name: "holding hands ×3", at: 50, bodies: [{ who: "rina", x: 330, face: 1 }, { who: "khuku", x: 500, face: 1 }, { who: "rafiq", x: 680, face: 1 }], binds: [{ kind: "hold", who: ["khuku", "rafiq"], on: "rina", t: 0, d: 1 }] },
  { name: "shoulder pat", at: 50, bodies: [{ who: "dada", x: 420, face: 1 }, { who: "babu", x: 600, face: -1 }], binds: [{ kind: "hold", who: ["dada"], on: "babu.shoulder", t: 0, d: 1 }] },
  { name: "pull along", at: 70, bodies: [{ who: "amena", x: 380, face: -1 }, { who: "khuku", x: 640, face: 1 }], binds: [{ kind: "pull", who: ["amena"], on: "khuku", t: 0, d: 1 }] },
  { name: "push (comic)", at: 45, register: "comic", bodies: [{ who: "kalam", x: 380, face: 1 }, { who: "rafiq", x: 600, face: -1 }], binds: [{ kind: "push", who: ["kalam"], on: "rafiq", t: 0, d: 1 }] },
  { name: "head on shoulder", at: 50, bodies: [{ who: "rina", x: 470, face: 1 }, { who: "rafiq", x: 600, face: 1 }], binds: [{ kind: "lean", who: ["rina"], on: "rafiq", t: 0, d: 1 }] },
  { name: "piggyback", at: 50, intensity: 0, bodies: [{ who: "rafiq", x: 520, face: 1 }, { who: "babu", x: 380, face: 1 }], binds: [{ kind: "carry_person", who: ["rafiq"], on: "babu", grapple: "piggyback", t: 0, d: 1 }] },
  { name: "groom on shoulders (2)", at: 50, bodies: [{ who: "rafiq", x: 430, face: 1 }, { who: "kalam", x: 640, face: 1 }, { who: "groom", x: 540, face: 1 }], binds: [{ kind: "carry_person", who: ["rafiq", "kalam"], on: "groom", grapple: "shoulder_ride", t: 0, d: 1 }] },
  { name: "child on shoulders", at: 50, intensity: 0, bodies: [{ who: "kalam", x: 520, face: -1 }, { who: "khuku", x: 380, face: 1 }], binds: [{ kind: "ride", who: ["khuku"], on: "kalam", t: 0, d: 1 }] },
  { name: "carry in arms", at: 50, intensity: 0, bodies: [{ who: "rina", x: 480, face: 1 }, { who: "babu", x: 620, face: -1 }], binds: [{ kind: "carry_person", who: ["rina"], on: "babu", grapple: "cradle_carry", t: 0, d: 1 }] },
  { name: "rescue: over the shoulder", at: 50, bodies: [{ who: "kalam", x: 480, face: 1 }, { who: "rafiq", x: 620, face: -1 }], binds: [{ kind: "carry_person", who: ["kalam"], on: "rafiq", grapple: "fireman_carry", t: 0, d: 1 }] },
  { name: "hug lift", at: 50, bodies: [{ who: "kalam", x: 480, face: 1 }, { who: "dada", x: 620, face: -1 }], binds: [{ kind: "carry_person", who: ["kalam"], on: "dada", grapple: "hug_lift", t: 0, d: 1 }] },
  { name: "on grandpa's lap", at: 50, intensity: 0, bodies: [{ who: "dada", x: 500, face: 1, pose: POSES.sit, dy: -160 }, { who: "babu", x: 660, face: -1 }], binds: [{ kind: "ride", who: ["babu"], on: "dada.lap", t: 0, d: 1 }] },
  { name: "drag to safety", at: 50, bodies: [{ who: "amena", x: 380, face: -1 }, { who: "rafiq", x: 600, face: 1 }], binds: [{ kind: "carry_person", who: ["amena"], on: "rafiq", grapple: "drag", t: 0, d: 1 }] },
  { name: "tug of war", at: 60, prop: "rope", props: { rope: { x: 540, y: Y - 300 } }, bodies: [{ who: "rina", x: 330, face: 1 }, { who: "amena", x: 750, face: -1 }], binds: [{ kind: "tug", who: ["rina", "amena"], on: "rope", win: "rina", t: 0, d: 1 }] },
  { name: "wrestle (clinch)", at: 40, bodies: [{ who: "mango", x: 380, face: 1 }, { who: "tiger", x: 700, face: -1 }], combat: { fighters: ["mango", "tiger"], t: 0, d: 1, beats: [{ by: "mango", move: "wrestle" }] } },
  { name: "throw (comic, mid-air)", at: 55, register: "comic", bodies: [{ who: "mango", x: 330, face: 1 }, { who: "tiger", x: 520, face: -1 }], combat: { fighters: ["mango", "tiger"], t: 0, d: 1, beats: [{ by: "mango", move: "grapple", grapple: { kind: "throw" } }] } },
  { name: "slam: landing", at: 58, register: "comic", bodies: [{ who: "mango", x: 420, face: 1 }, { who: "tiger", x: 600, face: -1 }], combat: { fighters: ["mango", "tiger"], t: 0, d: 1, beats: [{ by: "mango", move: "grapple", grapple: { kind: "slam", lift: 0.4 } }] } },
  { name: "pin (count 3)", at: 80, bodies: [{ who: "mango", x: 400, face: 1 }, { who: "tiger", x: 600, face: -1 }], combat: { fighters: ["mango", "tiger"], t: 0, d: 1, beats: [{ by: "mango", move: "tackle" }, { by: "mango", move: "pin", result: "count3" }] } },
  { name: "refused: adult throws child", at: 30, intensity: 3, bodies: [{ who: "kalam", x: 420, face: 1 }, { who: "babu", x: 620, face: -1 }], combat: { fighters: ["kalam", "babu"], t: 0, d: 1, beats: [{ by: "kalam", move: "grapple", grapple: { kind: "throw" } }] } },
];

const set: SetPlan = { place: "outdoor", light: "day", wall: "#bfe0d2", floor: "#c9a36a", backdrop: "village", pieces: [] };

function sceneSvg(template: string, sc0: Scene): string {
  const style = artStyle(template), uid = `b${sc0.name.replace(/\W/g, "")}`;
  const bodies: BindBody[] = sc0.bodies.map((b) => ({ who: b.who, x: b.x, y: Y + (b.dy ?? 0), scale: sc(b.who), face: b.face, pose: { ...(b.pose ?? POSES.stand) } }));
  const ctx: BindCtx = { minors: KIDS, peopleIntensity: sc0.intensity ?? (sc0.bodies.some((b) => KIDS.has(b.who)) ? 0 : 1), register: sc0.register ?? "warm", builds: Object.fromEntries(Object.values(CAST).map((c) => [c.id, c.build as "slim"])), seed: 4242 };
  const shot = { binds: sc0.binds, combat: sc0.combat };
  const now = linksAt({ shot, bodies, frame: sc0.at, len: 90, fps: 30, ctx, props: sc0.props });
  const actors = applyBinds(bodies, now).slice().sort((a, b) => a.y - b.y);
  const bus = linkContacts(shot, () => bodies, 90, 30, ctx, sc0.props).filter((c) => c.at <= sc0.at && sc0.at - c.at < 12);
  const rope = sc0.prop === "rope" && sc0.props?.rope ? (() => { const r = sc0.props!.rope, m = now.props.rope ?? { dx: 0, dy: 0 }; return React.createElement("path", { d: `M${r.x + m.dx - 220} ${r.y + m.dy} Q${r.x + m.dx} ${r.y + m.dy + 24} ${r.x + m.dx + 220} ${r.y + m.dy}`, stroke: "#8a6a3a", strokeWidth: 12, fill: "none", strokeLinecap: "round" }); })() : null;
  const svg = React.createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 ${FLOOR - 700} ${W} 1350`, width: 360, height: 450 },
    React.createElement("defs", null, style.defs?.(uid)),
    React.createElement("g", { transform: `translate(0 0)` }, React.createElement(style.Shell, { plan: set, frame: 30, uid, dark: false, night: false })),
    sc0.name.includes("lap") ? React.createElement("rect", { x: 380, y: Y - 160 - 20, width: 200, height: 180, rx: 10, fill: "#7a5230", stroke: "#1d1b2e", strokeWidth: 6 }) : null,
    rope,
    ...actors.map((a) => React.createElement("g", { key: a.who, transform: `translate(${a.x} ${a.y}) scale(${a.face * a.scale} ${a.scale})` },
      React.createElement(style.Actor, { d: { char: CAST[a.who], pose: a.pose, mood: "happy", talk: 0, look: [0.4, 0], blink: false, held: null, frame: 30 } }))),
    ...bus.map((c, i) => React.createElement("path", { key: `c${i}`, d: star(c.x, c.y, 46), fill: "#ffd23f", stroke: "#1d1b2e", strokeWidth: 5 })),
    ...bus.filter((c) => c.text).map((c, i) => React.createElement("text", { key: `t${i}`, x: c.x, y: c.y - 70, fontSize: 64, fontWeight: 900, textAnchor: "middle", fill: "#e53935", stroke: "#1d1b2e", strokeWidth: 3 }, c.text)),
  );
  void H;
  const notes = now.notes.length ? ` · ${now.notes.join("; ")}` : "";
  return `<figure><div class="pic">${renderToStaticMarkup(svg)}</div><figcaption>${sc0.name}${notes}</figcaption></figure>`;
}
const star = (x: number, y: number, r: number) => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2, k = i % 2 ? r * 0.45 : r; return `${i ? "L" : "M"}${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`; }).join(" ") + " Z";

const chrome = (() => {
  const base = "node_modules/.remotion/chrome-headless-shell";
  const found: string[] = [];
  const walk = (d: string, depth: number) => { if (depth > 4 || !fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name === "chrome-headless-shell") found.push(p); } };
  walk(base, 0);
  return found[0];
})();

fs.mkdirSync(outDir, { recursive: true });
for (const t of templates) {
  const figs = SCENES.map((s) => sceneSvg(t, s)).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#222;font:13px sans-serif;color:#eee}main{display:grid;grid-template-columns:repeat(5,360px);gap:8px;padding:8px}figure{margin:0}figcaption{padding:2px 4px;height:34px;overflow:hidden}.pic{width:360px;height:450px;overflow:hidden;background:#000}</style></head><body><main>${figs}</main></body></html>`;
  const file = path.resolve(outDir, `${t}.html`), png = path.resolve(outDir, `${t}.png`);
  fs.writeFileSync(file, html);
  let shot = false;
  if (chrome && !process.argv.includes("--html")) {
    try { execFileSync(chrome, ["--headless", "--hide-scrollbars", "--disable-gpu", `--screenshot=${png}`, "--window-size=1856,2000", `file://${file}`], { stdio: "ignore", timeout: 45_000 }); shot = fs.existsSync(png); } catch { shot = false; }
  }
  console.log(shot ? `sheet ${png}` : `open ${file}`);
}
