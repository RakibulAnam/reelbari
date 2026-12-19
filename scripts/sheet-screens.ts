/**
 * Renders the screens contact sheet (src/remotion/screen/kitSheet.tsx) as stills, one per page and art style:
 * the screen kits (three pages), the POVs, the four presentations, the UI atoms and the camera mounts.
 *   npx tsx scripts/sheet-screens.ts [outDir] [page…] [--style=flatCartoon,notebookDoodle,stickman,toonWorld]
 *   npx tsx scripts/sheet-screens.ts [outDir] --reel=chat_bn|news|cctv|<sample or pov> [--style=…] [--pres=hand]   an mp4
 */
import fs from "node:fs";
import path from "node:path";
import { SHEET_PAGES } from "../src/remotion/screen/kitSamples";

const args = process.argv.slice(2);
const styleArg = args.find((a) => a.startsWith("--style="))?.slice("--style=".length);
const reel = args.find((a) => a.startsWith("--reel="))?.slice("--reel=".length);
const pres = args.find((a) => a.startsWith("--pres="))?.slice("--pres=".length);
const styles = styleArg ? styleArg.split(",") : ["flatCartoon", "notebookDoodle", "stickman", "toonWorld"];
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/screen-sheet";
const pages = only.length ? only.filter((p) => (SHEET_PAGES as readonly string[]).includes(p)) : [...SHEET_PAGES];

async function render() {
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", "screen", "kit-sheet-entry.ts"), onProgress: () => undefined });
  fs.mkdirSync(outDir, { recursive: true });
  if (reel) {
    for (const style of styleArg ? styles : ["flatCartoon"]) {
      const inputProps = { what: reel, style, ...(pres ? { presentation: pres } : {}) };
      const composition = await selectComposition({ serveUrl, id: "ScreenReel", inputProps, timeoutInMilliseconds: 120_000 });
      const out = path.join(outDir, `${style}-${reel}${pres ? `-${pres}` : ""}.mp4`);
      const t0 = Date.now();
      await renderMedia({ composition, serveUrl, inputProps, codec: "h264", outputLocation: out, timeoutInMilliseconds: 120_000 });
      console.log(`  ${out} (${composition.durationInFrames} frames, ${Date.now() - t0} ms)`);
    }
    return;
  }
  for (const style of styles) {
    for (const page of pages) {
      const inputProps = { page, style };
      const composition = await selectComposition({ serveUrl, id: "ScreenSheet", inputProps, timeoutInMilliseconds: 120_000 });
      const out = path.join(outDir, `${style}-${page}.png`);
      const t0 = Date.now();
      await renderStill({ composition, serveUrl, inputProps, frame: 0, output: out, imageFormat: "png", timeoutInMilliseconds: 120_000 });
      console.log(`  ${out} (${Date.now() - t0} ms)`);
    }
  }
}

render().catch((e) => {
  console.error(e);
  process.exit(1);
});
