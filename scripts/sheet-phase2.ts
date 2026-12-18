/**
 * A look at Phase 2 wired into the real stage (MASTER §6 items 15–21), in every art style, rendered through the
 * same Remotion compositions a reel renders with. One six-shot story on the showcase fixtures' cast, staged through
 * toStaging (the Director's lenient form), so the contract's readers are exercised too:
 *  1. tea stall at dusk (place recipe + season), a crowd gathers and cheers behind the two leads
 *  2. the river ghat at sunset: the hero wades in the river (a water region), a paper boat on a path
 *  3. a bus ride from the city into the villages (travel, side view), the leads on its seats
 *  4. a village bedroom in the monsoon: the flood rises with floating things, the roof leaks, rain at the window
 *  5. a classroom in an earthquake (setMotion quake), a seated class, light through a jali
 *  6. the launch deck rocking on the river (set motion rock), seen from inside the cabin (travel, window view)
 * And, printed: what the studio's code fallback (kit2.ts, sets.ts recipeFor) picks from a handful of script lines.
 *   npx tsx scripts/sheet-phase2.ts [outDir] [style…]      (styles: flatCartoon stickman notebookDoodle toonWorld)
 *   npx tsx scripts/sheet-phase2.ts --timeline=<file.json> [outDir] [style…]   stills of a staged reel (one per shot)
 */
import fs from "node:fs";
import path from "node:path";
import { getServeUrl } from "../src/lib/render/remotion";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/utils";
import { toStaging } from "../src/remotion/stage/direct";
import { shotKit2 } from "../src/lib/studio/kit2";
import { recipeFor } from "../src/lib/studio/sets";
import type { BriefPlace } from "../src/lib/studio/brief";

const args = process.argv.slice(2);
const given = args.find((a) => a.startsWith("--timeline="))?.slice("--timeline=".length);
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/phase2";
const styles = only.length ? only : ["flatCartoon", "stickman", "notebookDoodle", "toonWorld"];

function build(style: string): { timeline: SceneTimeline; notes: string[] } {
  const raw = JSON.parse(fs.readFileSync(`scripts/fixtures/showcase/${style}.timeline.json`, "utf8"));
  if ((raw.characters ?? []).length < 2) raw.characters = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/flatCartoon.timeline.json", "utf8")).characters;
  const [hero, rival] = raw.characters.map((c: { id: string }) => c.id);
  raw.characters = raw.characters.slice(0, 2);
  const base = raw.scenes[0];
  const scene = (id: string, voiceover: string, sec: number) => ({ ...base, id, voiceover, headline: voiceover.slice(0, 30), durationSec: sec, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null, narrated: true });
  raw.scenes = [
    scene("teastall", "সন্ধ্যায় চায়ের দোকানে ভিড় জমল।", 4), scene("river", "সূর্য ডোবার সময় নদীতে নামল।", 4), scene("bus", "বাসে চড়ে গ্রামের পথে।", 4),
    scene("flood", "রাতে ঘরে পানি ঢুকছে!", 4), scene("quake", "হঠাৎ ভূমিকম্প!", 4), scene("launch", "লঞ্চ দুলছে ঢেউয়ে।", 4),
  ];
  const direction = {
    seed: 777,
    sets: [
      { place: "outdoor", light: "evening", backdrop: "city", pieces: [], recipe: { id: "tea_stall", season: "sheet", crowd: "busy" } },
      { place: "outdoor", light: "evening", backdrop: "river", pieces: [], recipe: "a river ghat at sunset" },
      { place: "outdoor", light: "day", backdrop: "city", pieces: [] },
      { place: "room", light: "night", wall: "#bfe0d2", floor: "#b9644c", pieces: [{ id: "window", kind: "window", x: 24 }, { id: "door", kind: "door", x: 86 }], recipe: { id: "bedroom_village", season: "borsha", condition: "flooded" } },
      { place: "room", light: "day", wall: "#e8e0c8", floor: "#9a7a5a", pieces: [{ id: "desk", kind: "desk", x: 50 }], recipe: "classroom" },
      { place: "room", light: "day", wall: "#e9e4d6", floor: "#9c7a52", pieces: [], recipe: "launch_cabin" },
    ],
    shots: [
      { set: 0, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "happy" }, { who: rival, at: 0, spot: "right", act: "cheer", mood: "happy" }],
        crowds: [{ id: "c1", kind: "people", pool: "city", count: 24, keys: [{ t: 0, state: "idle" }, { t: 0.4, state: "cheer" }] }] },
      { set: 1, camera: [{ at: 0, shot: "wide" }], timeOfDay: 17.6, actors: [{ who: hero, at: 0, spot: "center", act: "idle", mood: "happy" }, { who: rival, at: 0, spot: "left", act: "wave", mood: "happy" }],
        water: { kind: "river", place: "front", level: 0.3, flow: 0.5 }, paths: [{ prop: "boat", path: "river", from: { x: 120, y: 1700 }, to: { x: 980, y: 1660 }, scale: 0.5 }] },
      { set: 2, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "happy" }, { who: rival, at: 0, spot: "right", act: "idle", mood: "neutral" }],
        travel: { carrier: "bus", through: "city → village", view: "side" } },
      { set: 3, camera: [{ at: 0, shot: "wide" }], weather: "rain", actors: [{ who: hero, at: 0, spot: "center", act: "startled", mood: "shock" }],
        water: { kind: "flood", level: [{ t: 0, v: 0.08 }, { t: 1, v: 0.3 }], floats: [{ kind: "slipper" }, { kind: "pot" }, { kind: "boat" }] }, lighting: { leak: 0.7, window: "rain" } },
      { set: 4, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "startled", mood: "shock" }, { who: rival, at: 0, spot: "right", act: "idle", mood: "nervous" }],
        setMotion: { frame: "world", events: [{ t: 0.3, kind: "quake" }], loose: "topple", actors: "stagger" }, lighting: { gobo: "jali" },
        crowds: [{ id: "class", pool: "classroom", count: 14, posture: "sit_chair", formation: "rows", keys: [{ t: 0, state: "seated" }, { t: 0.4, state: "rise" }] }] },
      { set: 5, camera: [{ at: 0, shot: "wide" }], actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "nervous" }, { who: rival, at: 0, spot: "right", act: "idle", mood: "neutral" }],
        travel: { carrier: "launch", through: "river", view: "window" }, setMotion: { frame: "world", pivot: "keel", rock: { period: 2.4, roll: 5, pitch: 1 }, keys: [], actors: "brace" } },
    ],
  };
  const t0 = SceneTimelineSchema.parse({ ...raw, template: style, sfx: false });
  // the director's sets carry their recipe (toStaging's built-set path keeps every field of a set, as the studio's planSet does)
  const built = direction.sets.map((s) => ({ ...s, wall: s.wall ?? "#bfe0d2", floor: s.floor ?? "#c9a36a" })) as never;
  const { staging, notes } = toStaging(direction, t0, built);
  return { timeline: { ...t0, staging }, notes };
}

function fallbacks() {
  const place = (name: string, kind: string, indoor: boolean, time: BriefPlace["time"] = "day"): BriefPlace => ({ id: "p1", name, kind: kind as BriefPlace["kind"], indoor, time, backdrop: indoor ? "none" : "village", pieces: [] });
  const lines: [string, BriefPlace][] = [
    ["The whole village gathers in the yard and cheers as the bride arrives", place("village yard", "village", false)],
    ["Rafi wades into the river to catch the fish", place("river ghat", "river", false, "evening")],
    ["They ride a rickshaw through old Dhaka on the way home", place("road home", "street", false, "evening")],
    ["রাতে ঘরে বন্যার পানি উঠছে, চপ্পল ভাসছে", place("গ্রামের ঘর", "bedroom", true, "night")],
    ["হঠাৎ ভূমিকম্প! ক্লাসের সবাই দৌড়ে পালাল", place("classroom", "classroom", true)],
    ["The launch rocks in the storm; everyone sits on the deck", place("launch deck", "river", false)],
    ["A ghost; the bulb flickers in the haunted corridor at night", place("haunted corridor", "other", true, "night")],
    ["ঘুড়ি উড়ছে মাঠে, ছেলেরা দৌড়াচ্ছে", place("মাঠ", "field", false)],
    ["Ma pours tea in the kitchen", place("kitchen", "kitchen", true)],
  ];
  for (const [w, pl] of lines) {
    const rec = recipeFor(pl, [{ seen: w } as never]);
    const k = shotKit2({ index: 0, words: w, place: pl, recipe: rec.id, crowdMod: rec.crowd as string | undefined, light: pl.time === "night" ? "night" : pl.time, pieces: pl.indoor ? [{ id: "window", what: "window" }] : [], budget: { crowds: 0, rides: 0, water: 0 } });
    console.log(`- "${w}"\n    recipe ${JSON.stringify(rec)}\n    kit2 ${JSON.stringify(k)}`);
  }
}

/** frames worth a look in each scene, as shares of it */
const LOOK: Record<string, number[]> = { teastall: [0.6], river: [0.5], bus: [0.5], flood: [0.85], quake: [0.4], launch: [0.5] };

(async () => {
  if (!given) fallbacks();
  fs.mkdirSync(outDir, { recursive: true });
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  for (const style of styles) {
    const { timeline, notes } = given ? { timeline: SceneTimelineSchema.parse({ ...JSON.parse(fs.readFileSync(given, "utf8")), template: style }), notes: [] } : build(style);
    console.log(style, "notes:", notes.join(" | ") || "none");
    fs.writeFileSync(path.join(outDir, `${style}.timeline.json`), JSON.stringify(timeline, null, 1));
    const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
    const chromiumOptions = { gl: (process.platform === "darwin" ? "angle" : "swangle") as "angle" | "swangle" };
    const composition = await selectComposition({ serveUrl, id: style, inputProps, chromiumOptions, timeoutInMilliseconds: 120_000 });
    const meta = computeTimelineMeta(timeline, null);
    let start = 0;
    for (const [i, sc] of timeline.scenes.entries()) {
      for (const share of (given ? undefined : LOOK[sc.id]) ?? [0.6]) {
        const frame = start + Math.round(share * meta.sceneFrames[i]);
        const file = path.join(outDir, `${style}-${i + 1}-${sc.id}.png`);
        await renderStill({ composition, serveUrl, inputProps, frame, output: file, scale: 0.4, chromiumOptions, timeoutInMilliseconds: 120_000 });
        console.log("still", file);
      }
      start += meta.sceneFrames[i];
    }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
