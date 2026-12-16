/**
 * A look at the stage's light, energy, weather, lifts and title cards (src/remotion/stage/vfx.tsx), in Toon World
 * and the flat cartoon: a small story built on the showcase fixtures' cast, staged through toStaging (so the
 * Director's lenient "at" form is checked too), rendered as stills at chosen frames.
 *  1. rain at a tea stall: steam from its counter, a dark-smoke bolt from the rival to the hero on the rickshaw,
 *     a shield raised against it, the rival's line in a bubble that goes when the line ends
 *  2. a storm: the rickshaw takes off with the hero on its seat, a trail of sparks behind it, "COMING SOON"
 *  3. falling leaves in a field: a beam, a burst, runes, dizzy stars, fire, smoke, lightning and a Bangla title
 *  4. fog: the rival floats up by himself in a flash, and a puff of smoke where the hero stands
 *   npx tsx scripts/vfx-sheet.ts [outDir] [style…] [--video]
 */
import fs from "node:fs";
import path from "node:path";
import { getServeUrl, renderTimelineToFile } from "../src/lib/render/remotion";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/utils";
import { toStaging } from "../src/remotion/stage/direct";

const args = process.argv.slice(2);
const video = args.includes("--video");
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/vfx-sheet";
const styles = only.length ? only : ["toonWorld", "flatCartoon"];

function build(style: string): { timeline: SceneTimeline; notes: string[] } {
  const raw = JSON.parse(fs.readFileSync(`scripts/fixtures/showcase/${style}.timeline.json`, "utf8"));
  // a fixture with no cast of its own borrows the flat cartoon's two
  if ((raw.characters ?? []).length < 2) raw.characters = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/flatCartoon.timeline.json", "utf8")).characters;
  const [hero, rival] = raw.characters.map((c: { id: string }) => c.id);
  const base = raw.scenes[0];
  const scene = (id: string, voiceover: string, sec: number, audio: number | null, speaker: string | null) => ({
    ...base, id, voiceover, headline: voiceover.slice(0, 30), durationSec: sec, audioUrl: null, audioDurationSec: audio, words: null, sounds: [], visual: null, screen: undefined, speaker, narrated: !speaker,
  });
  raw.scenes = [
    scene("rain", "এবার দেখি তোমার জাদু কত দূর যায়!", 4, 1.6, rival),
    scene("takeoff", "আর রিকশাটা উড়ে গেল রাতের আকাশে।", 4, 2.2, null),
    scene("field", "সব জাদু এক সাথে!", 4.5, null, null),
    scene("float", "সে নিজেই ভেসে উঠল।", 3, null, null),
  ];
  const direction = {
    sets: [
      { place: "outdoor", light: "evening", backdrop: "city", pieces: [{ id: "rickshaw", kind: "rickshaw", x: 22 }, { id: "counter", kind: "counter", x: 80 }] },
      { place: "outdoor", light: "day", backdrop: "field", pieces: [{ id: "tree", kind: "tree", x: 80 }] },
    ],
    shots: [
      {
        set: 0, say: rival, camera: [{ at: 0, shot: "wide" }],
        actors: [{ who: hero, at: 0, spot: "rickshaw.seat", act: "idle", mood: "nervous" }, { who: rival, at: 0, spot: "right", act: "point", mood: "angry", face: "left" }],
        weather: "rain",
        vfx: [
          { at: 0.02, kind: "steam", from: "counter", d: 0.95 },
          { at: 0.18, kind: "bolt", from: rival, to: hero, color: "dark purple", d: 0.32 },
          { at: 0.28, kind: "shield", from: hero, to: rival, d: 0.55 },
          { at: 0.72, kind: "sparks", from: rival, d: 0.25 },
          { at: 0.5, kind: "spell", from: "nobody-here", to: "nowhere" },
          { at: 0.5, kind: "confetti", from: rival },
        ],
      },
      {
        set: 0, camera: [{ at: 0, shot: "wide" }],
        actors: [{ who: hero, at: 0, spot: "rickshaw.seat", act: "cheer", mood: "happy" }, { who: rival, at: 0, spot: "right", act: "shrug", mood: "shock" }],
        actions: [{ at: 0.12, kind: "lift", to: "rickshaw" }],
        weather: "thunderstorm",
        vfx: [{ at: 0.12, kind: "trail", from: "rickshaw", d: 0.88, color: "gold" }, { at: 0.05, kind: "glow", from: "rickshaw", d: 0.3, color: "cyan" }],
        title: { at: 0.45, text: "COMING SOON" },
      },
      {
        set: 1, camera: [{ at: 0, shot: "wide" }],
        actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "shock" }, { who: rival, at: 0, spot: "right", act: "point", mood: "angry" }],
        weather: "leaves",
        vfx: [
          { at: 0.05, kind: "beam", from: rival, to: hero, d: 0.2 },
          { at: 0.2, kind: "burst", from: hero, d: 0.15 },
          { at: 0.3, kind: "stars", from: hero, d: 0.6 },
          { at: 0.3, kind: "runes", from: rival, d: 0.6 },
          { at: 0.45, kind: "fire", from: "tree", d: 0.5 },
          { at: 0.62, kind: "lightning", from: "tree", d: 0.2 },
        ],
        title: "পর্ব ২: আকাশে উড়ন্ত রিকশা আর জাদুকরের প্রতিশোধ — শীঘ্রই আসছে",
      },
      {
        set: 1, camera: [{ at: 0, shot: "wide" }],
        actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "shock" }, { who: rival, at: 0, spot: "right", act: "cheer", mood: "happy" }],
        actions: [{ at: 0.2, kind: "lift", who: rival }],
        weather: "fog",
        vfx: [{ at: 0.18, kind: "flash", color: "#c9a3ff", d: 0.2 }, { at: 0.2, kind: "glow", from: rival, d: 0.8 }, { at: 0.25, kind: "trail", from: rival, d: 0.75 }, { at: 0.05, kind: "smoke", from: hero, d: 0.4 }],
      },
    ],
  };
  const t0 = SceneTimelineSchema.parse({ ...raw, template: style, sfx: false });
  const { staging, notes } = toStaging(direction, t0);
  return { timeline: { ...t0, staging }, notes };
}

/** frames worth a look in each scene, as shares of it */
const LOOK: Record<string, number[]> = { rain: [0.08, 0.24, 0.4, 0.62, 0.8], takeoff: [0.1, 0.4, 0.65, 0.9], field: [0.12, 0.24, 0.4, 0.55, 0.64, 0.85], float: [0.19, 0.5, 0.9] };

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  for (const style of styles) {
    const { timeline, notes } = build(style);
    console.log(style, "notes:", notes.join(" | ") || "none");
    console.log(JSON.stringify(timeline.staging && (timeline.staging as { shots: unknown[] }).shots.map((s) => { const x = s as Record<string, unknown>; return { vfx: x.vfx, weather: x.weather, title: x.title, actions: x.actions }; })));
    fs.writeFileSync(path.join(outDir, `${style}.timeline.json`), JSON.stringify(timeline, null, 1));
    if (video) { const out = path.join(outDir, `${style}.mp4`); await renderTimelineToFile({ timeline, watermark: false, maxDurationSec: null, outputPath: out }); console.log("rendered", out); continue; }
    const serveUrl = await getServeUrl();
    const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
    const chromiumOptions = { gl: (process.platform === "darwin" ? "angle" : "swangle") as "angle" | "swangle" };
    const composition = await selectComposition({ serveUrl, id: style, inputProps, chromiumOptions, timeoutInMilliseconds: 120_000 });
    const meta = computeTimelineMeta(timeline, null);
    let start = 0;
    for (const [i, sc] of timeline.scenes.entries()) {
      for (const share of LOOK[sc.id] ?? [0.5]) {
        const frame = start + Math.round(share * meta.sceneFrames[i]);
        const file = path.join(outDir, `${style}-${i + 1}-${sc.id}-${String(Math.round(share * 100)).padStart(2, "0")}.png`);
        await renderStill({ composition, serveUrl, inputProps, frame, output: file, scale: 0.5, chromiumOptions, timeoutInMilliseconds: 120_000 });
        console.log("still", file);
      }
      start += meta.sceneFrames[i];
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
