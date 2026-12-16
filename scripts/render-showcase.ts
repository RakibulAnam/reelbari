/**
 * Renders the style picker's preview clips from real AI-directed reels: three stories in every art style.
 * Output: public/showcase/<style>-9x16.mp4 and .jpg, plus -v2 and -v3.
 *   npx tsx scripts/render-showcase.ts [style...]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { renderTimelineToFile } from "../src/lib/render/remotion";
import { LAUNCH_TEMPLATES, SceneTimelineSchema } from "../src/remotion/schema";

// one fresh AI-made story per art style (scripts/fixtures/showcase); each style leads with its own story, then
// shows the next two, so no two styles open on the same reel
const ORDER = ["flatCartoon", "notebookDoodle", "stickman", "toonWorld"];
const storyOf = (style: string) => `scripts/fixtures/showcase/${style}.timeline.json`;
const out = "public/showcase";
const only = process.argv.slice(2);
(async () => {
  for (const style of only.length ? only : [...LAUNCH_TEMPLATES]) {
    const at = ORDER.indexOf(style);
    for (const [v, file] of [0, 1, 2].map((k) => storyOf(ORDER[(at + k) % ORDER.length])).entries()) {
      const raw = JSON.parse(fs.readFileSync(file, "utf8"));
      const timeline = SceneTimelineSchema.parse({ ...raw, template: style });
      const name = `${style}${v ? `-v${v + 1}` : ""}-9x16`;
      const mp4 = path.join(out, `${name}.mp4`);
      await renderTimelineToFile({ timeline, watermark: false, maxDurationSec: 16, outputPath: mp4 });
      execFileSync("ffmpeg", ["-y", "-v", "error", "-ss", "2", "-i", mp4, "-frames:v", "1", "-vf", "scale=540:-1", "-q:v", "3", path.join(out, `${name}.jpg`)]);
      console.log("made", name);
    }
  }
})();
