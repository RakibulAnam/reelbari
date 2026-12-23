/**
 * A look at 2D crowds, surfaces and supports (MASTER §6 items 17–18) in three of the 2D art styles: ten small scenes per
 * style drawn with the real art-style shells and set pieces, the real CrowdLayer and SurfaceLayer, rendered to one
 * PNG sheet per style by the headless Chrome Remotion already ships (no Remotion bundle needed).
 *   haat (market cluster, cheer ripple) · stands (stadium rows cheering) · jatra (mixed seated audience from behind)
 *   bus (crowd on a bus roof over a traffic jam) · launch (deck crowd on a river) · prayer (kneeling rows, from behind)
 *   ghosts (night, floating) · panic (a hit, everyone runs) · classroom (benches) · ghat (people climbing the steps)
 *   npx tsx scripts/sheet-crowds.ts [outDir] [rubberHose|notebookDoodle|lightShadow …]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CrowdLayer, crowdPlans, SurfaceLayer, styleOf } from "../src/remotion/crowd";
import { FLOOR, H, W, layoutSet, type SetPlan } from "../src/remotion/stage/catalog";
import { ART, type PP } from "../src/remotion/stage/pieces";
import { restyle } from "../src/remotion/stage/restyle";
import { artStyle } from "../src/remotion/stage/styles";
import { surfacesOf } from "../src/remotion/stage/surfaces";
import { readShotSurfaces } from "../src/remotion/crowd/plan";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const outDir = args[0] || "test-videos/crowds";
const templates = args.length > 1 ? args.slice(1) : ["rubberHose", "notebookDoodle", "lightShadow"];

type Scene = { name: string; set: SetPlan; crowds: unknown[]; surfaces?: unknown[]; frame: number; dur?: number; contacts?: { at: number; x: number; y: number; strength: number }[] };
const out = (backdrop: SetPlan["backdrop"], pieces: SetPlan["pieces"] = [], light: SetPlan["light"] = "day"): SetPlan => ({ place: "outdoor", light, wall: "#bfe0d2", floor: "#b9644c", backdrop, pieces });
const SCENES: Scene[] = [
  { name: "haat", set: out("market", [{ id: "stall", kind: "stall", x: 70 }]), frame: 70, crowds: [{ id: "haat", pool: "market", count: 110, formation: "cluster", region: "fill", keys: [{ t: 0, state: "idle" }, { t: 0.3, state: "cheer", ripple: { from: "stall", ms: 300 } }] }] },
  { name: "stands", set: out("city"), frame: 40, surfaces: [{ id: "stands", support: "stands", x: [-5, 105], depth: 0.25, rows: 5 }], crowds: [{ id: "fans", pool: "fans", count: 60, region: "on(stands)", posture: "sit_bench", keys: [{ t: 0, state: "seated" }, { t: 0.2, state: "seated_cheer", ripple: { from: "center", ms: 200 } }] }] },
  { name: "jatra", set: out("village", [], "night"), frame: 30, crowds: [{ id: "jatra", pool: "jatra_audience", count: 44, region: "front" }, { id: "far", pool: "village", count: 50, region: "back", keys: [{ t: 0, state: "seated_sway" }], posture: "sit_ground" }] },
  { name: "bus", set: out("city"), frame: 30, surfaces: [{ id: "bus", support: "bus_roof", x: [8, 92], depth: 0.4 }], crowds: [{ id: "roof", pool: "dhaka_neighbours", count: 26, region: "on(bus)", keys: [{ t: 0, state: "seated" }, { t: 0.1, state: "seated_cheer" }] }, { id: "jam", kind: "vehicles", pool: "dhaka_traffic", count: 12, lanes: 2, region: "back", keys: [{ t: 0, state: "honk" }] }] },
  { name: "launch", set: out("river"), frame: 30, surfaces: [{ id: "launch", support: "deck", x: [0, 100], depth: 0.3, rows: 2 }], crowds: [{ id: "deck", pool: "village", count: 30, region: "on(launch)", keys: [{ t: 0, state: "idle" }, { t: 0.2, state: "cheer" }] }, { id: "boats", kind: "vehicles", pool: "flotilla", count: 5, lanes: 1, region: "far", keys: [{ t: 0, state: "creep" }] }] },
  { name: "prayer", set: out("field"), frame: 30, crowds: [{ id: "rows", pool: "prayer", count: 60, region: "fill" }] },
  { name: "ghosts", set: out("village", [{ id: "tree", kind: "tree", x: 80 }], "night"), frame: 50, crowds: [{ id: "bhoot", pool: "ghost", count: 9, region: "fill", formation: "scatter" }] },
  { name: "panic", set: out("city", [{ id: "lamp", kind: "lamp", x: 15 }]), frame: 40, dur: 120, contacts: [{ at: 20, x: 540, y: FLOOR + 260, strength: 0.9 }], crowds: [{ id: "street", pool: "city", count: 70, region: "fill", formation: "scatter", keys: [{ t: 0, state: "walk" }, { t: 0.25, state: "flee", ripple: { from: "center", ms: 120 } }] }] },
  { name: "classroom", set: { place: "room", light: "day", wall: "#cfe3d8", floor: "#a8714a", backdrop: "none", pieces: [{ id: "board", kind: "blackboard", x: 50 }] }, frame: 30, crowds: [{ id: "class", pool: "classroom", count: 28, region: "fill", keys: [{ t: 0, state: "seated" }, { t: 0.15, state: "seated_cheer" }] }] },
  { name: "ghat", set: out("river"), frame: 60, surfaces: [{ id: "ghat", support: "steps", x: [5, 95], depth: 0.5, rows: 6 }], crowds: [{ id: "bathers", pool: "village", count: 18, nav: "ghat", keys: [{ t: 0, state: "ascend" }] }, { id: "sitters", pool: "village", count: 14, region: "on(ghat)", posture: "sit_bench" }] },
];

function sceneSvg(template: string, sc: Scene): string {
  const style = artStyle(template), skey = styleOf(template);
  const night = sc.set.light === "night", dark = night && style.night.mode === "own";
  const layout = layoutSet(sc.set);
  const uid = `s${sc.name}`;
  const pps: PP[] = layout.placed.map((p) => ({ p, st: {}, frame: sc.frame, night, dark, room: sc.set.place === "room" }));
  const piece = (pp: PP) => {
    const C = ART[pp.p.kind]?.Back;
    if (!C) return null;
    const drawn = style.paint ? restyle(React.createElement(C, pp), style.paint, { dark, uid }, pp.p.id) : React.createElement(C, pp);
    return React.createElement("g", { key: pp.p.id, transform: pp.p.flip ? `translate(${pp.p.x + pp.p.w} ${FLOOR}) scale(-1 1)` : `translate(${pp.p.x} ${FLOOR})` }, drawn);
  };
  const declared = readShotSurfaces(sc.surfaces ?? []);
  const surfaces = surfacesOf(layout, declared);
  // a surface with a crowd on it is drawn by the crowd layer; any other declared one on its own
  const plans = crowdPlans({ crowds: sc.crowds, layout, seed: 4242, fps: 30, dur: sc.dur ?? 90, surfaces: sc.surfaces, backdrop: sc.set.backdrop });
  const used = new Set(plans.flatMap((p) => p.supports.map((s) => s.surface.id)));
  const svg = React.createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: `0 0 ${W} ${H}`, width: 360, height: 640 },
    React.createElement("defs", null, style.defs?.(uid)),
    React.createElement(style.Shell, { plan: sc.set, frame: sc.frame, uid, dark, night }),
    ...pps.map(piece),
    React.createElement(SurfaceLayer, { surfaces: surfaces.filter((s) => s.drawn && !used.has(s.id)), style: skey, dark }),
    React.createElement(CrowdLayer, { crowds: sc.crowds, layout, frame: sc.frame, dur: sc.dur ?? 90, fps: 30, seed: 4242, style: template, dark, surfaces: sc.surfaces, contacts: sc.contacts, backdrop: sc.set.backdrop, uid }),
    night && !dark ? React.createElement("rect", { width: W, height: H, fill: "#0a0d24", opacity: 0.35 }) : null,
  );
  const notes = plans.flatMap((p) => p.notes);
  if (notes.length) console.log(`  ${sc.name}: ${notes.join(" | ")}`);
  return `<figure><div class="pic">${renderToStaticMarkup(svg)}</div><figcaption>${sc.name} · ${plans.map((p) => `${p.id} ${p.members.length}`).join(", ")}</figcaption></figure>`;
}

const chrome = (() => {
  const base = "node_modules/.remotion/chrome-headless-shell";
  const found: string[] = [];
  const walk = (d: string, depth: number) => { if (depth > 4 || !fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name === "chrome-headless-shell") found.push(p); } };
  walk(base, 0);
  return found[0];
})();

fs.mkdirSync(outDir, { recursive: true });
for (const t of templates) {
  const t0 = Date.now();
  const figs = SCENES.map((sc) => sceneSvg(t, sc)).join("");
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#222;font:14px sans-serif;color:#eee}main{display:grid;grid-template-columns:repeat(5,360px);gap:8px;padding:8px}figure{margin:0}figcaption{padding:2px 4px}.pic{width:360px;height:640px;overflow:hidden;background:#000}</style></head><body><main>${figs}</main></body></html>`;
  const file = path.resolve(outDir, `${t}.html`), png = path.resolve(outDir, `${t}.png`);
  fs.writeFileSync(file, html);
  console.log(t, `${(html.length / 1024).toFixed(0)} KB of SVG in ${Date.now() - t0} ms`);
  // a PNG when the headless Chrome can run here (it cannot inside some sandboxes); the HTML always opens in a browser
  let shot = false;
  if (chrome && !process.argv.includes("--html")) {
    try { execFileSync(chrome, ["--headless", "--hide-scrollbars", "--disable-gpu", `--screenshot=${png}`, "--window-size=1856,1340", `file://${file}`], { stdio: "ignore", timeout: 45_000 }); shot = fs.existsSync(png); } catch { shot = false; }
  }
  console.log(shot ? `sheet ${png}` : `open ${file}`);
}
