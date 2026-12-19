/**
 * Stills of the Toon World actors catch-up (MASTER item 38, part 2): composed bodies on the toon cards (hero and talk
 * tiers), the look kit's cast in 3D, library props as low-poly 3D in their states and held at the hand socket,
 * creatures from words and seeds, morph tiers and growth. The scenes are built by scripts/sheet-3d-actors.page.ts
 * (bundled with esbuild) in Remotion's own headless Chrome, with the same modules the 3D stage mounts. Look at them.
 *   npx tsx scripts/sheet-3d-actors.ts [--out test-videos/3d-actors] [--only people,props,...]
 * Panels: people, talk, kit, props, held, creatures, seeds, morph, growth (one PNG each).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? "" : undefined; };
const outDir = path.resolve(arg("out") ?? "test-videos/3d-actors");
const only = arg("only") ?? "";
const HERE = path.dirname(fileURLToPath(import.meta.url));

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const js = path.join(outDir, "page.js");
  await build({ entryPoints: [path.join(HERE, "sheet-3d-actors.page.ts")], bundle: true, format: "iife", platform: "browser", target: "chrome110", outfile: js, logLevel: "error", define: { "process.env.NODE_ENV": '"production"' } });
  const html = path.join(outDir, "page.html");
  fs.writeFileSync(html, `<!doctype html><html><body style="margin:0;background:#222"><script src="page.js"></script></body></html>`);
  const { openBrowser } = await import("@remotion/renderer");
  const browser = await openBrowser("chrome", { chromiumOptions: { gl: (process.env.REMOTION_GL as "angle" | "swangle" | undefined) ?? (process.platform === "darwin" ? "angle" : "swangle") } });
  const page = await browser.newPage({ context: () => null, logLevel: "error", indent: false, pageIndex: 0, onBrowserLog: null, onLog: () => undefined });
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto({ url: `file://${html}${only ? `?only=${encodeURIComponent(only)}` : ""}`, timeout: 60_000 });
  const t0 = Date.now();
  while (!(await page.evaluate(() => (window as unknown as { __done?: boolean }).__done === true))) {
    if (Date.now() - t0 > 180_000) throw new Error("the page did not finish in 3 minutes");
    await new Promise((r) => setTimeout(r, 300));
  }
  const err = await page.evaluate(() => (window as unknown as { __err?: string }).__err ?? "");
  if (err) console.error("page errors:\n" + err);
  const shots = (await page.evaluate(() => (window as unknown as { __shots?: { name: string; url: string }[] }).__shots ?? [])) as { name: string; url: string }[];
  for (const s of shots) {
    const file = path.join(outDir, `${s.name}.png`);
    fs.writeFileSync(file, Buffer.from(s.url.replace(/^data:image\/png;base64,/, ""), "base64"));
    console.log(file);
  }
  await browser.close({ silent: true });
  process.exit(err ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
