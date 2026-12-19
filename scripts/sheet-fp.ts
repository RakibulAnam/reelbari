/**
 * Renders the first-person hands contact sheet (src/remotion/fp/sheet.tsx) as stills, one per page and art style:
 * every verb mid-act (three pages), the cloth cover beats (smear, loop, cutaway), the tutorials step by step (cha,
 * paper boat, lungi), prop families across seeds and arms from nine different POV people.
 *   npx tsx scripts/sheet-fp.ts [outDir] [page…] [--style=flatCartoon,notebookDoodle,stickman]
 *   npx tsx scripts/sheet-fp.ts [outDir] --reel=cha|paper_boat|lungi|<verb> [--style=…] [--lang=en]   an mp4 of it
 */
import fs from "node:fs";
import path from "node:path";
import { FP_SHEET_PAGES } from "../src/remotion/fp/sheet";

const args = process.argv.slice(2);
const styleArg = args.find((a) => a.startsWith("--style="))?.slice("--style=".length);
const reel = args.find((a) => a.startsWith("--reel="))?.slice("--reel=".length);
const lang = args.find((a) => a.startsWith("--lang="))?.slice("--lang=".length) === "en" ? "en" : "bn";
const styles = styleArg ? styleArg.split(",") : ["flatCartoon", "notebookDoodle", "stickman"];
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/fp-sheet";
const pages = only.length ? only.filter((p) => (FP_SHEET_PAGES as readonly string[]).includes(p)) : [...FP_SHEET_PAGES];

async function render() {
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", "fp", "sheet-entry.ts"), onProgress: () => undefined });
  fs.mkdirSync(outDir, { recursive: true });
  if (reel) {
    for (const style of styleArg ? styles : ["flatCartoon"]) {
      const inputProps = { what: reel, style, lang };
      const composition = await selectComposition({ serveUrl, id: "FpReel", inputProps, timeoutInMilliseconds: 120_000 });
      const out = path.join(outDir, `${style}-${reel}.mp4`);
      const t0 = Date.now();
      await renderMedia({ composition, serveUrl, inputProps, codec: "h264", outputLocation: out, timeoutInMilliseconds: 120_000 });
      console.log(`  ${out} (${composition.durationInFrames} frames, ${Date.now() - t0} ms)`);
    }
    return;
  }
  for (const style of styles) {
    for (const page of pages) {
      const inputProps = { page, style };
      const composition = await selectComposition({ serveUrl, id: "FpSheet", inputProps, timeoutInMilliseconds: 120_000 });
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
