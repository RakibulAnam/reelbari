/**
 * One story in many art styles, a still each, for looking at styles side by side:
 *   npx tsx scripts/style-stills.ts <timeline.json | sample> <outDir> <sec[,sec...]> [styleId...]      (no ids = every style)
 */
import fs from "node:fs";
import path from "node:path";
import { getServeUrl } from "../src/lib/render/remotion";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { SceneTimelineSchema, TEMPLATE_IDS } from "../src/remotion/schema";

const [file, outDir, secs, ...only] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const raw = file === "sample" ? null : JSON.parse(fs.readFileSync(file, "utf8"));
  const { openBrowser, renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const chromiumOptions = { gl: (process.platform === "darwin" ? "angle" : "swangle") as "angle" | "swangle" };
  const browser = await openBrowser("chrome", { chromiumOptions });
  let failed = 0;
  for (const id of only.length ? only : TEMPLATE_IDS) {
    // the style is the only thing that changes: the same story, staging and cast
    const timeline = SceneTimelineSchema.parse({ ...(raw ?? SAMPLE_TIMELINES[id as (typeof TEMPLATE_IDS)[number]]), template: id });
    const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
    try {
      const composition = await selectComposition({ serveUrl, id, inputProps, puppeteerInstance: browser, timeoutInMilliseconds: 120_000 });
      for (const s of secs.split(",")) {
        const output = path.join(outDir, `${id}-${s}.png`);
        await renderStill({ composition, serveUrl, inputProps, frame: Math.min(composition.durationInFrames - 1, Math.round(Number(s) * 30)), output, scale: 0.4, puppeteerInstance: browser, timeoutInMilliseconds: 120_000 });
        console.log(output);
      }
    } catch (e) { failed++; console.error(`FAIL ${id}:`, e instanceof Error ? e.message : e); }
  }
  await browser.close({ silent: true });
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
