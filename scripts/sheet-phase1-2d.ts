/**
 * A look at what the 2D stage draws from Phase 0's contract and Phase 1's feel layers, in all three 2D art styles
 * (Flat Cartoon, Stickman, Notebook Doodle): a four-shot story on the showcase fixtures' cast, staged through
 * toStaging (so the Director's lenient form is checked too), rendered as stills at chosen frames.
 *  1. dusk: a village from late afternoon into night in one shot (a timeOfDay curve, 16 → 22), rain easing in
 *     (weatherIntensity 0 → 1); an old man (age 78: grey, stooped) beside the hero; alive layers on (the reel has
 *     a seed): blinks, eye darts, breathing, weight shift
 *  2. river: the hero wades (depth 0.5), a ghost is half there (alpha) and tilting (rot); the set rocks (setMotion);
 *     hand-written contacts: a sweat drop, hearts, speed lines
 *  3. fight: a room at night, tense tone (horror look); the rival hits the hero and a stack falls (contact bus:
 *     impact star and sound word); hand-written anger vein, question mark, dust cloud
 *  4. laugh: the comic register (saturated); a love emote in the style's own hand, Zs and an impact by hand
 *   npx tsx scripts/sheet-phase1-2d.ts [outDir] [style…]
 */
import fs from "node:fs";
import path from "node:path";
import { getServeUrl } from "../src/lib/render/remotion";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/utils";
import { toStaging } from "../src/remotion/stage/direct";

const args = process.argv.slice(2);
const [outArg, ...only] = args.filter((a) => !a.startsWith("--"));
const outDir = outArg || "test-videos/phase1-2d";
const styles = only.length ? only : ["flatCartoon", "stickman", "notebookDoodle"];

function build(style: string): { timeline: SceneTimeline; notes: string[] } {
  const raw = JSON.parse(fs.readFileSync(`scripts/fixtures/showcase/${style}.timeline.json`, "utf8"));
  // a fixture with fewer than two people borrows the flat cartoon's cast
  if ((raw.characters ?? []).length < 2) raw.characters = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/flatCartoon.timeline.json", "utf8")).characters;
  const [hero, rival] = raw.characters.map((c: { id: string }) => c.id);
  // an old man: a plain character the director can age
  const elder = { ...raw.characters[0], id: "dadu", name: "Dadu", look2: undefined, hairColor: "#2a1f1a", topColor: "#e9e2cf", top: "panjabi", bottom: "lungi", bottomColor: "#4f6d8a", gender: "male", age: "adult" };
  raw.characters = [...raw.characters.slice(0, 2), elder];
  const base = raw.scenes[0];
  const scene = (id: string, voiceover: string, sec: number, speaker: string | null) => ({
    ...base, id, voiceover, headline: voiceover.slice(0, 30), durationSec: sec, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker, narrated: true,
  });
  raw.scenes = [
    scene("dusk", "বিকেল গড়িয়ে রাত নামল, বৃষ্টিও এল।", 6, null),
    scene("river", "নদী পার হতে হবে।", 4, null),
    scene("fight", "তারপর শুরু হলো মারামারি!", 4, null),
    scene("laugh", "শেষে সবাই হেসে ফেলল।", 4, null),
  ];
  const direction = {
    seed: 4242,
    tone: { preset: "adventure", shots: { "0": { register: "warm" }, "1": { register: "comic" }, "3": { register: "comic" } } },
    sets: [
      { place: "outdoor", light: "day", backdrop: "village", pieces: [{ id: "tree", kind: "tree", x: 82 }] },
      { place: "outdoor", light: "day", backdrop: "river", pieces: [] },
      { place: "room", light: "night", wall: "#bfe0d2", floor: "#b9644c", pieces: [{ id: "door", kind: "door", x: 86 }, { id: "lamp", kind: "lamp", x: 14 }] },
    ],
    shots: [
      {
        set: 0, camera: [{ at: 0, shot: "wide" }], weather: "rain",
        timeOfDay: [{ t: 0, v: 16 }, { t: 1, v: 22 }], weatherIntensity: [{ t: 0.2, v: 0 }, { t: 1, v: 1 }],
        actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "neutral" }, { who: "dadu", at: 0, spot: "center", act: "idle", mood: "happy", age: 78 }],
      },
      {
        set: 1, camera: [{ at: 0, shot: "wide" }],
        setMotion: { frame: "world", pivot: "keel", rock: { period: 3, roll: 4, pitch: 0 }, keys: [] },
        actors: [{ who: hero, at: 0, spot: "left", act: "idle", mood: "nervous", depth: 0.5 }, { who: rival, at: 0, spot: "right", act: "wave", mood: "happy", alpha: 0.55 }],
        curves: [{ target: rival, param: "rot", keys: [{ t: 0, v: -6 }, { t: 1, v: 8 }] }],
      },
      {
        set: 2, camera: [{ at: 0, shot: "wide" }],
        actors: [{ who: hero, at: 0, spot: "center", act: "idle", mood: "shock" }, { who: rival, at: 0, spot: "door.in", act: "idle", mood: "angry", face: "left" }],
        actions: [{ at: 0.25, kind: "hit", who: rival, to: hero }],
      },
      {
        set: 0, camera: [{ at: 0, shot: "two" }],
        actors: [{ who: hero, at: 0, spot: "left", act: "laugh", mood: "happy", emote: "love" }, { who: "dadu", at: 0, spot: "right", act: "idle", mood: "sleepy", age: 70 }],
      },
    ],
  };
  const t0 = SceneTimelineSchema.parse({ ...raw, template: style, sfx: false });
  const { staging, notes } = toStaging(direction, t0);
  // contacts written by hand on the shot (the bus makes hits and falls; these are the marks it never makes)
  const shots = (staging as { shots: Record<string, unknown>[] }).shots;
  shots[1].contacts = [
    { t: 0.1, kind: "sweat", at: hero, strength: 0.7 },
    { t: 0.45, kind: "hearts", at: rival, strength: 0.6 },
    { t: 0.7, kind: "dash", at: { x: 760, y: 1250 }, strength: 0.8, dir: { x: 1, y: 0 } },
  ];
  shots[2].contacts = [
    { t: 0.05, kind: "anger", at: rival, strength: 0.8 },
    { t: 0.55, kind: "question", at: hero, strength: 0.6 },
    { t: 0.6, kind: "fall", at: { x: 300, y: 1500 }, strength: 0.8 },
  ];
  shots[3].contacts = [
    { t: 0.1, kind: "zzz", at: "dadu", strength: 0.6 },
    { t: 0.5, kind: "slap", at: { x: 0.5, y: 0.55 }, strength: 0.9 },
  ];
  return { timeline: { ...t0, staging }, notes };
}

/** frames worth a look in each scene, as shares of it */
const LOOK: Record<string, number[]> = { dusk: [0.05, 0.5, 0.95], river: [0.15, 0.5, 0.75], fight: [0.1, 0.27, 0.3, 0.65], laugh: [0.2, 0.53] };

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  for (const style of styles) {
    const { timeline, notes } = build(style);
    console.log(style, "notes:", notes.join(" | ") || "none");
    fs.writeFileSync(path.join(outDir, `${style}.timeline.json`), JSON.stringify(timeline, null, 1));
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
