/**
 * Stills of Toon World's 3D world catch-up (MASTER item 38 part 1: A1, A6, A7, A12, A17) before it is wired into
 * Stage3D: composed places (sky dome, ground by recipe, low-poly far / mid / near parts, room boxes), water with depth
 * (rising floods, floats, people sinking and cut at the waterline, rain rings, the underwater split), instanced
 * crowds, set motion (a rolling boat, a camera bolted to a rolling cabin, a quake), and events (collapse, growth,
 * a place transforming into another).
 *
 * The browser half (scripts/sheet-3d-world.entry.ts) is bundled with esbuild and photographed by Remotion's own
 * headless Chrome (the same browser that renders the reels), on the GPU on a Mac. Writes one PNG per case, a contact
 * sheet of the cases (cases.png) and one of every place recipe (recipes.png); needs ffmpeg for the sheets.
 *   npx tsx scripts/sheet-3d-world.ts [outDir] [case…]      (case names: see CASES in the entry file; "recipes" for all recipes)
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const outDir = path.resolve(args[0] && !/^[a-z_0-9]+$/.test(args[0]) ? args[0] : "out/sheet-3d-world");
const only = args.filter((a) => /^[a-z_0-9]+$/.test(a));

function sheet(files: string[], out: string, cols = 6) {
  if (files.length < 2) return;
  try {
    const c = Math.min(cols, files.length), rows = Math.ceil(files.length / c), n = c * rows, w = 270, h = 480;
    const inputs = files.flatMap((f) => ["-i", f]);
    const pad = Array.from({ length: n - files.length }, () => ["-f", "lavfi", "-i", `color=c=black:s=${w}x${h}`]).flat();
    const at = Array.from({ length: n }, (_, i) => `${(i % c) * w}_${Math.floor(i / c) * h}`).join("|");
    const scale = Array.from({ length: n }, (_, i) => `[${i}:v]scale=${w}:${h}[v${i}]`).join(";");
    const stack = `${Array.from({ length: n }, (_, i) => `[v${i}]`).join("")}xstack=inputs=${n}:layout=${at}`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, ...pad, "-filter_complex", `${scale};${stack}`, "-frames:v", "1", out]);
    console.log(out);
  } catch (e) { console.log("no contact sheet (ffmpeg):", (e as Error).message.split("\n")[0]); }
}

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const esbuild = await import("esbuild");
  const bundle = path.join(outDir, "bundle.js");
  await esbuild.build({
    entryPoints: [path.resolve("scripts/sheet-3d-world.entry.ts")], bundle: true, outfile: bundle, format: "iife", platform: "browser",
    target: "chrome120", jsx: "automatic", loader: { ".ts": "ts", ".tsx": "tsx" }, logLevel: "warning",
    define: { "process.env.NODE_ENV": '"production"' }, alias: { "@": path.resolve("src") },
  });
  const html = path.join(outDir, "index.html");
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:#111"><script>window.process={env:{NODE_ENV:"production"}}</script><script src="bundle.js"></script></body></html>`);
  const { openBrowser } = await import("@remotion/renderer");
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: process.platform === "darwin" ? "angle" : "swangle" } });
  const page = await browser.newPage({ context: () => null, logLevel: "error", indent: false, pageIndex: 0, onBrowserLog: null, onLog: () => undefined });
  await page.setViewport({ width: 540, height: 960, deviceScaleFactor: 1 });
  await page.goto({ url: `file://${html}`, timeout: 60_000 });
  const ev = <T,>(js: string) => page.evaluate(js as unknown as () => T) as Promise<T>;
  const cases = (await ev<string[]>("window.__cases")) ?? [];
  const recipes = (await ev<string[]>("window.__recipes")) ?? [];
  const labels = (await ev<Record<string, string>>("window.__labels")) ?? {};
  const want = only.length ? [...cases.filter((c) => only.includes(c)), ...(only.includes("recipes") ? recipes : recipes.filter((r) => only.includes(r)))] : [...cases, ...recipes];
  const made: Record<"cases" | "recipes", string[]> = { cases: [], recipes: [] };
  for (const name of want) {
    const url = await ev<string>(`window.__render(${JSON.stringify(name)})`);
    if (!url || !url.startsWith("data:image/png")) { console.log(`${name}: ${String(url).slice(0, 400)}`); continue; }
    const file = path.join(outDir, `${name}.png`);
    fs.writeFileSync(file, Buffer.from(url.split(",")[1], "base64"));
    const info = await ev<unknown>("window.__info");
    console.log(`${file}  ${labels[name] ?? ""}  ${JSON.stringify(info)}`);
    (name.startsWith("r_") ? made.recipes : made.cases).push(file);
  }
  sheet(made.cases, path.join(outDir, "cases.png"));
  sheet(made.recipes, path.join(outDir, "recipes.png"), 8);
  await browser.close({ silent: true });
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
