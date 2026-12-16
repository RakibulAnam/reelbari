/** Renders a saved timeline as it is:  npx tsx scripts/render-timeline.ts <timeline.json> <out.mp4> [style] */
import fs from "node:fs";
import { renderTimelineToFile } from "../src/lib/render/remotion";
import { SceneTimelineSchema } from "../src/remotion/schema";

const [tl, out, style] = process.argv.slice(2);
(async () => {
  const timeline = SceneTimelineSchema.parse({ ...JSON.parse(fs.readFileSync(tl, "utf8")), ...(style ? { template: style } : {}) });
  await renderTimelineToFile({ timeline, watermark: false, maxDurationSec: null, outputPath: out });
  console.log("rendered", out);
})();
