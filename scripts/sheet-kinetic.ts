/**
 * Renders the kinetic contact sheet (src/remotion/kinetic/sheet.tsx) as stills: kinetic type mid-move (entrances,
 * layouts, lyrics, exits and the conjunct test), line.flow's beat grid, era panels and grades, and every format's
 * beat plan. With --reel, an 8 s mp4 of one of them moving.
 *   npx tsx scripts/sheet-kinetic.ts [outDir] [page…]                       (npm run sheet:kinetic)
 *   npx tsx scripts/sheet-kinetic.ts [outDir] --reel=poem|lyric|panels|rap  an mp4
 */
import fs from "node:fs";
import path from "node:path";
import { KINETIC_SHEET_PAGES } from "../src/remotion/kinetic/sheet";

const args = process.argv.slice(2);
const reel = args.find((a) => a.startsWith("--reel="))?.slice("--reel=".length);
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/kinetic";
const pages = only.length ? only.filter((p) => (KINETIC_SHEET_PAGES as readonly string[]).includes(p)) : [...KINETIC_SHEET_PAGES];

async function render() {
  const { bundle } = await import("@remotion/bundler");
  const { renderMedia, renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", "kinetic", "sheet-entry.ts"), onProgress: () => undefined });
  fs.mkdirSync(outDir, { recursive: true });
  if (reel) {
    const inputProps = { what: reel };
    const composition = await selectComposition({ serveUrl, id: "KineticReel", inputProps, timeoutInMilliseconds: 120_000 });
    const out = path.join(outDir, `reel-${reel}.mp4`);
    const t0 = Date.now();
    await renderMedia({ composition, serveUrl, inputProps, codec: "h264", outputLocation: out, timeoutInMilliseconds: 120_000 });
    console.log(`  ${out} (${composition.durationInFrames} frames, ${Date.now() - t0} ms)`);
    return;
  }
  for (const page of pages) {
    const inputProps = { page };
    const composition = await selectComposition({ serveUrl, id: "KineticSheet", inputProps, timeoutInMilliseconds: 120_000 });
    const out = path.join(outDir, `${page}.png`);
    const t0 = Date.now();
    await renderStill({ composition, serveUrl, inputProps, frame: 0, output: out, imageFormat: "png", timeoutInMilliseconds: 120_000 });
    console.log(`  ${out} (${Date.now() - t0} ms)`);
  }
}

render().catch((e) => {
  console.error(e);
  process.exit(1);
});
