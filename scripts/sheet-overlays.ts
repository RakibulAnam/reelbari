/**
 * Renders the overlays contact sheet (src/remotion/overlay/sheet.tsx) and the routine sheet
 * (src/remotion/routine/sheet.tsx) as stills, one per page:
 *   npx tsx scripts/sheet-overlays.ts [outDir] [page…] [--style=flatCartoon]
 * Overlay pages: maps, charts, hud, callouts, stage, calendar, styles, carry. Routine pages: routine, formations.
 */
import fs from "node:fs";
import path from "node:path";
import { OVERLAY_SHEET_PAGES } from "../src/remotion/overlay/sheet";
import { ROUTINE_SHEET_PAGES } from "../src/remotion/routine/sheet";

const args = process.argv.slice(2);
const style = args.find((a) => a.startsWith("--style="))?.slice("--style=".length) ?? "flatCartoon";
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/overlay-sheet";
const all = [...OVERLAY_SHEET_PAGES, ...ROUTINE_SHEET_PAGES] as string[];
const pages = only.length ? only.filter((p) => all.includes(p)) : all;

async function render() {
  const { bundle } = await import("@remotion/bundler");
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  fs.mkdirSync(outDir, { recursive: true });
  for (const [entry, id, list] of [["overlay", "OverlaySheet", OVERLAY_SHEET_PAGES], ["routine", "RoutineSheet", ROUTINE_SHEET_PAGES]] as const) {
    const mine = pages.filter((p) => (list as readonly string[]).includes(p));
    if (!mine.length) continue;
    const serveUrl = await bundle({ entryPoint: path.join(process.cwd(), "src", "remotion", entry, "sheet-entry.ts"), onProgress: () => undefined });
    for (const page of mine) {
      const inputProps = { page, style };
      const composition = await selectComposition({ serveUrl, id, inputProps, timeoutInMilliseconds: 120_000 });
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
