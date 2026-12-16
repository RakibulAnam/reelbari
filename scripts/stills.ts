/**
 * Stills of a saved timeline at chosen seconds, for looking at a reel without rendering all of it:
 *   npx tsx scripts/stills.ts <timeline.json> <outDir> <sec> [sec...]
 */
import fs from "node:fs";
import path from "node:path";
import { getServeUrl } from "../src/lib/render/remotion";
import { SceneTimelineSchema } from "../src/remotion/schema";

const [file, outDir, ...secs] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const timeline = SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
  const chromiumOptions = { gl: (process.platform === "darwin" ? "angle" : "swangle") as "angle" | "swangle" };
  const composition = await selectComposition({ serveUrl, id: timeline.template, inputProps, chromiumOptions, timeoutInMilliseconds: 120_000 });
  for (const s of secs) {
    const out = path.join(outDir, `at-${s}.png`);
    await renderStill({ composition, serveUrl, inputProps, frame: Math.round(Number(s) * 30), output: out, scale: 0.4, chromiumOptions, timeoutInMilliseconds: 120_000 });
    console.log(out);
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
