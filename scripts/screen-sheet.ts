/**
 * Renders the screen close-up (src/remotion/screen/ScreenLayer.tsx) in every art style, for a look at it:
 * three scenes per style built on the showcase fixtures — a dark phone losing its Wi-Fi, a progress bar creeping
 * to 99% with a red Wi-Fi dot, and "Upload complete" flashing green before the glass cracks.
 *   npx tsx scripts/screen-sheet.ts [outDir] [style…]
 */
import fs from "node:fs";
import path from "node:path";
import { renderTimelineToFile } from "../src/lib/render/remotion";
import { SceneTimelineSchema, TEMPLATE_IDS } from "../src/remotion/schema";

const [outArg, ...only] = process.argv.slice(2).filter((a) => a !== "--extras");
const outDir = outArg || "out/screen-sheet";
const styles = only.length ? only : [...TEMPLATE_IDS];

const SCREENS = [
  {
    device: "phone", dark: true, held: true, bg: "#0b1020", shake: 0.25,
    items: [{ kind: "wifi", value: 100, to: 34, at: 0, change: 0.7, flicker: true, shake: true }],
  },
  {
    device: "phone", dark: true, held: true, bg: "#0b1020", shake: 0.15,
    items: [
      { kind: "wifi", value: 34, color: "#ef4444", flicker: true, shake: true },
      { kind: "progress", label: "Uploading…", value: 80, to: 99, at: 0, change: 0.8, shake: true },
    ],
  },
  {
    device: "phone", dark: true, held: true, bg: "#0b1020",
    flash: { at: 0.15, color: "#22c55e" }, crack: 0.75,
    items: [
      { kind: "progress", value: 99, at: 0 },
      { kind: "icon", icon: "check", at: 0.15 },
      { kind: "title", label: "Upload complete", at: 0.15 },
    ],
  },
];

/** with --extras: the other devices and items, in light rooms (laptop, watch, TV, sign; notification, button,
 *  clock, battery, Bangla text, a chat message) */
const EXTRAS = [
  {
    device: "laptop", bg: "#f8fafc",
    items: [
      { kind: "title", label: "ফাইল আপলোড হচ্ছে" },
      { kind: "progress", value: 10, to: 70, change: 0.9 },
      { kind: "button", label: "Cancel", at: 0.3 },
      { kind: "notification", label: "Wi-Fi connection lost", icon: "warning", at: 0.5 },
    ],
  },
  { device: "watch", bg: "#111827", items: [{ kind: "clock", label: "11:59" }, { kind: "battery", value: 40, to: 5, change: 0.8 }] },
  { device: "tv", bg: "#1e3a8a", shake: 0.1, items: [{ kind: "icon", icon: "play", at: 0 }, { kind: "title", label: "ব্রেকিং নিউজ!", at: 0.2 }, { kind: "text", label: "শহরে আজ ইন্টারনেট বন্ধ", at: 0.4 }] },
  { device: "sign", bg: "#14532d", items: [{ kind: "message", label: "Hey! Did the upload finish?" }, { kind: "icon", icon: "heart", at: 0.3 }, { kind: "notification", label: "নতুন বার্তা এসেছে", icon: "mail", at: 0.5 }] },
];
const extras = process.argv.includes("--extras");

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  for (const style of styles) {
    const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
    const screens = extras ? EXTRAS : SCREENS;
    raw.scenes = screens.map((screen, i) => ({
      ...raw.scenes[i % raw.scenes.length], id: `screen_${i}`, screen, visual: null, durationSec: 3, audioUrl: null, audioDurationSec: null, words: null, sounds: [],
    }));
    const timeline = SceneTimelineSchema.parse({ ...raw, template: style, sfx: false });
    const out = path.join(outDir, `${style}${extras ? "-extras" : ""}.mp4`);
    await renderTimelineToFile({ timeline, watermark: false, maxDurationSec: null, outputPath: out });
    console.log("rendered", out);
  }
})().catch((e) => { console.error(e); process.exit(1); });
