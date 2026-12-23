/**
 * Renders the pictures the site shows of each art style from that style's own sample (src/remotion/samples.ts):
 * a short video and its poster (needs ffmpeg), public/showcase/<style>-9x16.mp4 and .jpg.
 *   npx tsx scripts/render-showcase.ts [style...] [--poster]      (no name: all seven; --poster: only the posters again)
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { renderTimelineToFile } from "../src/lib/render/remotion";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { TEMPLATE_IDS, type TemplateId } from "../src/remotion/schema";

const OUT = "public/showcase", SECONDS = 16;
/** the second each poster is taken at: a moment with a face and something happening (2 when not listed) */
const POSTER_AT: Partial<Record<TemplateId, number>> = { clay: 7.5, lightShadow: 7, nakshiKantha: 12.3, rubberHose: 8, halftoneComic: 8.6, retro3d: 13, notebookDoodle: 7 };
const ffmpeg = (...a: string[]) => execFileSync("ffmpeg", ["-y", "-v", "error", ...a]);
const args = process.argv.slice(2), only = args.filter((a) => !a.startsWith("--")) as TemplateId[];

(async () => {
  for (const style of only.length ? only : TEMPLATE_IDS) {
    const mp4 = path.join(OUT, `${style}-9x16.mp4`);
    if (!args.includes("--poster")) {
      // made at full size by the app's own renderer, then 720 wide: the page plays it in a card, and seven of them must load
      const full = path.join(os.tmpdir(), `showcase-${style}.mp4`);
      await renderTimelineToFile({ timeline: SAMPLE_TIMELINES[style], watermark: false, maxDurationSec: SECONDS, outputPath: full });
      ffmpeg("-i", full, "-vf", "scale=720:-2", "-c:v", "libx264", "-crf", "24", "-preset", "slow", "-pix_fmt", "yuv420p", "-c:a", "copy", "-movflags", "+faststart", mp4);
      fs.rmSync(full);
    }
    ffmpeg("-ss", String(POSTER_AT[style] ?? 2), "-i", mp4, "-frames:v", "1", "-vf", "scale=540:-1", "-q:v", "3", path.join(OUT, `${style}-9x16.jpg`));
    console.log("made", style);
  }
})().catch((e) => { console.error(e); process.exit(1); });
