/**
 * A look at hands, grips and roles (MASTER §6 item 23) in the three 2D art styles: one sheet per style with
 *   - every hand shape, forearm level (fingers right, thumb up), in that style's hand;
 *   - grips on a body: lathi, umbrella, cup, basket on the head, kolshi on the hip, net in both hands, the ektara;
 *   - every role: the named roles and the v3 rows idle and mid-action, then every other role mid-action.
 * Rendered to PNG by the headless Chrome Remotion ships (the HTML always opens in a browser).
 *   npx tsx scripts/sheet-roles.ts [outDir] [flatCartoon|notebookDoodle|stickman …]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HAND_KINDS, HandArt, handFrame, handShape, readHandStyle } from "../src/remotion/character/hands";
import { ROLES, RoleFigure, castRole, type RoleInstance } from "../src/remotion/character/roles";
import { gripFor } from "../src/remotion/character/hands";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const outDir = args[0] || "test-videos/roles";
const templates = args.length > 1 ? args.slice(1) : ["flatCartoon", "notebookDoodle", "stickman"];
const BG: Record<string, string> = { flatCartoon: "#efe9dc", notebookDoodle: "#fbf6e6", stickman: "#f3f2ee" };
const svg = (vb: string, w: number, h: number, kids: React.ReactNode, bg: string) =>
  renderToStaticMarkup(React.createElement("svg", { xmlns: "http://www.w3.org/2000/svg", viewBox: vb, width: w, height: h, style: { background: bg } }, kids));
const fig = (inner: string, cap: string) => `<figure>${inner}<figcaption>${cap}</figcaption></figure>`;

function handsRow(t: string): string {
  const st = readHandStyle(t);
  return HAND_KINDS.map((k) => fig(svg("-14 -42 76 84", 120, 132, React.createElement(HandArt, { geo: handShape(k, st, { sec: 0.1 }), frame: handFrame({ x: 8, y: 0 }, 90), skin: "#c98e62", ink: st === "stick" ? "#2f6fb5" : undefined }), BG[t]), k)).join("");
}

/** a role instance with its holds replaced (the grip demos) */
const holding = (inst: RoleInstance, props: [string, string?][]): RoleInstance => ({ ...inst, holds: props.map(([p, s]) => gripFor(p, null, s)) });
function gripRow(t: string): string {
  const base = castRole("vendor", 11, "grip")!;
  const demos: { cap: string; inst: RoleInstance; action?: string }[] = [
    { cap: "lathi, arm hanging", inst: holding({ ...castRole("constable", 3)!, idle: base.idle }, [["lathi"]]) },
    { cap: "umbrella", inst: holding(castRole("ghotok", 3)!, [["umbrella"]]) },
    { cap: "cup stays level", inst: holding(castRole("piyon", 3)!, [["cup"]]) },
    { cap: "basket on the head", inst: castRole("vendor", 2, "b")! },
    { cap: "kolshi on the hip", inst: holding(castRole("sweeper", 4, "k", { gender: "female" })!, [["kolshi"]]) },
    { cap: "net, both hands", inst: holding(castRole("fisher", 3)!, [["net", "both"]]) },
    { cap: "ektara (far hand)", inst: castRole("baul", 3)! },
    { cap: "staff + tasbih", inst: castRole("sufi_fakir", 3)! },
  ];
  return demos.map((d) => fig(svg("-260 -660 520 720", 200, 277, React.createElement(RoleFigure, { inst: d.inst, template: t, sec: 0.2 }), BG[t]), d.cap)).join("");
}

function roleCells(t: string): string {
  const first = new Set(["tea_seller", "rickshaw_puller", "teacher", "fisher", "farmer", "vendor", "constable", "doctor", "baul", "sufi_fakir", "cpp_volunteer", "fire_warden", "garden_babu", "jatra_king", "jatra_villain", "bibek"]);
  const cells: string[] = [];
  for (const r of ROLES) {
    const inst = castRole(r, 2024, r.id)!;
    const mid = 0.5 + inst.action.sec * (inst.action.id === "cast_net" ? 0.75 : inst.action.id === "pour_high" ? 0.5 : 0.45);
    const draw = (sec: number, act: boolean) => svg("-260 -660 520 720", 200, 277, React.createElement(RoleFigure, { inst, template: t, sec, action: act ? { start: 0.5 } : null }), BG[t]);
    if (first.has(r.id)) cells.push(fig(draw(0.3, false), `${r.id} · idle ${inst.idle.id}`));
    cells.push(fig(draw(mid, true), `${r.id} · ${inst.action.id}`));
  }
  return cells.join("");
}

const chrome = (() => {
  const found: string[] = [];
  const walk = (d: string, depth: number) => { if (depth > 4 || !fs.existsSync(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p, depth + 1); else if (e.name === "chrome-headless-shell") found.push(p); } };
  walk("node_modules/.remotion/chrome-headless-shell", 0);
  return found[0];
})();

fs.mkdirSync(outDir, { recursive: true });
for (const t of templates) {
  const t0 = Date.now();
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#222;font:12px sans-serif;color:#eee}h2{margin:8px;font-size:15px}main{display:flex;flex-wrap:wrap;gap:6px;padding:0 8px 8px}figure{margin:0}figcaption{padding:1px 3px;max-width:200px}</style></head><body>
<h2>${t}: hand shapes (forearm level, thumb up)</h2><main>${handsRow(t)}</main>
<h2>grips</h2><main>${gripRow(t)}</main>
<h2>roles (idle, then signature action)</h2><main>${roleCells(t)}</main></body></html>`;
  const file = path.resolve(outDir, `${t}.html`), png = path.resolve(outDir, `${t}.png`);
  fs.writeFileSync(file, html);
  console.log(t, `${(html.length / 1024).toFixed(0)} KB in ${Date.now() - t0} ms`);
  let shot = false;
  if (chrome && !process.argv.includes("--html")) {
    try { execFileSync(chrome, ["--headless", "--hide-scrollbars", "--disable-gpu", `--screenshot=${png}`, "--window-size=1880,4200", `file://${file}`], { stdio: "ignore", timeout: 60_000 }); shot = fs.existsSync(png); } catch { shot = false; }
  }
  console.log(shot ? `sheet ${png}` : `open ${file}`);
}
