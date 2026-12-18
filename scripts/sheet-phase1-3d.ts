/**
 * Stills of the 3D stage (Toon World) drawing Phase 0 and Phase 1 (MASTER §6 items 5, 10, 13): the set transform
 * as the scene root, the time of day, weather strength, the tone's look, per-actor numbers (alpha, rot, scale,
 * age, a shadow variant, an actor hidden from the main view), the alive layers and the contact bus's comic
 * symbols and sound words. Each case is the Toon World showcase reel with its first shot rewritten; every still
 * is written as a PNG, and a contact sheet of all of them (sheet.png, needs ffmpeg) is made at the end.
 *   npx tsx scripts/sheet-phase1-3d.ts [outDir] [case…]
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { getServeUrl } from "../src/lib/render/remotion";
import { SceneTimelineSchema } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/utils";

const args = process.argv.slice(2);
const outDir = args[0] && !/^[a-z_]+$/.test(args[0]) ? args[0] : "out/sheet-phase1-3d";
const only = args.filter((a) => /^[a-z_0-9]+$/.test(a));

type Shot = Record<string, unknown>;
type Case = { name: string; label: string; frame: number; /** frames after the contacts land (t 0.2), instead of `frame` */ after?: number; shot?: (s: Shot) => Shot; staging?: Record<string, unknown>; lang?: "bn" | "en" };

const wide = [{ t: 0, size: "wide", angle: "eye" }];
const two = [{ t: 0, size: "two", on: "tarek", angle: "eye" }];
const medium = [{ t: 0, size: "medium", on: "tarek", angle: "eye" }];
/** the first shot with no action and a steady camera, so each look is about one thing */
const calm = (s: Shot, cam: unknown[] = wide): Shot => ({ ...s, cam, actions: [], say: null });

const CASES: Case[] = [
  { name: "base", label: "old reel (no v2 fields)", frame: 40, shot: (s) => calm(s) },
  { name: "roll", label: "setMotion roll 12, pitch 3 (world frame)", frame: 40, shot: (s) => ({ ...calm(s), setMotion: { frame: "world", pivot: "keel", keys: [{ t: 0, roll: 12, pitch: 3 }] } }) },
  { name: "rock_sink", label: "rock + sink 0.18 + shake", frame: 52, shot: (s) => ({ ...calm(s), setMotion: { frame: "world", pivot: "centre", rock: { period: 2.4, roll: 6, pitch: 2 }, keys: [{ t: 0, sink: 0.18, shake: 0.6 }] } }) },
  { name: "set_frame", label: "setMotion roll 14, camera bolted (set frame)", frame: 40, shot: (s) => ({ ...calm(s), setMotion: { frame: "set", pivot: "keel", keys: [{ t: 0, roll: 14 }] } }) },
  { name: "dawn", label: "timeOfDay 6", frame: 40, shot: (s) => ({ ...calm(s), timeOfDay: 6 }) },
  { name: "dusk", label: "timeOfDay 19.3", frame: 40, shot: (s) => ({ ...calm(s), timeOfDay: 19.3 }) },
  { name: "night", label: "timeOfDay 23 on a day set", frame: 40, shot: (s) => ({ ...calm(s), timeOfDay: 23 }) },
  { name: "fog", label: "fog, weatherIntensity 0.9, 16:00", frame: 40, shot: (s) => ({ ...calm(s), weather: "fog", weatherIntensity: 0.9, timeOfDay: 16 }) },
  { name: "tense", label: "tone tense (adventure)", frame: 40, staging: { tone: { preset: "adventure" } }, shot: (s) => calm(s, two) },
  { name: "grave", label: "tone grave (solemn)", frame: 40, staging: { tone: { preset: "solemn" } }, shot: (s) => calm(s, two) },
  { name: "heroic", label: "tone heroic", frame: 40, staging: { tone: { preset: "heroic_solemn" } }, shot: (s) => calm(s, two) },
  {
    name: "tune", label: "tarek alpha .45 rot 14 · tanvir scale .7 · hasan shadow · sabbir hidden", frame: 40,
    shot: (s) => {
      const actors = { ...(s.actors as Record<string, Shot[]>) };
      actors.hasan = [...actors.hasan, { t: 0, lookIn: { main: "shadow" } }];
      actors.sabbir = [...actors.sabbir, { t: 0, visibleIn: ["cctv"] }];
      actors.tanvir = [...actors.tanvir, { t: 0, scale: 0.7 }];
      return { ...calm(s), actors, curves: [{ target: "tarek", param: "alpha", keys: [{ t: 0, v: 0.45 }] }, { target: "tarek", param: "rot", keys: [{ t: 0, v: 14 }] }] };
    },
  },
  { name: "age", label: "tarek age 7 (curve)", frame: 40, shot: (s) => ({ ...calm(s, two), curves: [{ target: "tarek", param: "age", keys: [{ t: 0, v: 7 }] }] }) },
  ...[2, 6].map((d): Case => ({
    name: `contact_${d}`, label: `contacts: slap on tarek, fall at fahim (+${d} frames)`, frame: 0, after: d, staging: { seed: 7 },
    shot: (s) => ({ ...calm(s, two), contacts: [{ t: 0.2, kind: "slap", at: "tarek", strength: 0.95 }, { t: 0.2, kind: "fall", at: "ronny", strength: 0.7 }] }),
  })),
  { name: "contact_dizzy", label: "comic: circling stars after a hard hit (+20)", frame: 0, after: 20, staging: { seed: 7 }, shot: (s) => ({ ...calm(s, medium), contacts: [{ t: 0.2, kind: "punch", at: "tarek", strength: 1 }] }) },
  { name: "contact_ink", label: "tense register: ink, English words", frame: 0, after: 3, lang: "en", staging: { seed: 7, tone: { preset: "adventure" } }, shot: (s) => ({ ...calm(s, two), contacts: [{ t: 0.2, kind: "crash", at: "tarek", strength: 0.9 }] }) },
  { name: "contact_marks", label: "marks: sweat, hearts; splash; speed", frame: 0, after: 5, staging: { seed: 7 }, shot: (s) => ({ ...calm(s, two), contacts: [{ t: 0.2, kind: "sweat", at: "tarek", strength: 0.8 }, { t: 0.2, kind: "hearts", at: "ronny" }, { t: 0.2, kind: "splash", at: { x: 0.5, y: 0.8 }, strength: 0.8 }, { t: 0.2, kind: "dash", at: "tarek", dir: { x: 1, y: 0 } }] }) },
  { name: "alive_a", label: "alive layers on (seed): close, frame 40", frame: 40, staging: { seed: 3 }, shot: (s) => calm(s, [{ t: 0, size: "close", on: "tarek", angle: "eye" }]) },
  { name: "alive_b", label: "alive layers on (seed): close, frame 100", frame: 100, staging: { seed: 3 }, shot: (s) => calm(s, [{ t: 0, size: "close", on: "tarek", angle: "eye" }]) },
];

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/toonWorld.timeline.json", "utf8"));
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  const gl = (process.env.REMOTION_GL as "angle" | "swangle" | undefined) ?? (process.platform === "darwin" ? "angle" : "swangle");
  const made: { file: string; label: string }[] = [];
  for (const c of CASES.filter((x) => !only.length || only.includes(x.name))) {
    const t = structuredClone(raw);
    t.language = c.lang ?? t.language;
    t.staging = { ...t.staging, ...(c.staging ?? {}) };
    if (c.shot) t.staging.shots = t.staging.shots.map((s: Shot, i: number) => (i === 0 ? c.shot!(s) : s));
    // one scene, silent: a still needs nothing else
    t.scenes = [{ ...t.scenes[0], audioUrl: null, sounds: [] }];
    t.staging.shots = t.staging.shots.slice(0, 1);
    const timeline = SceneTimelineSchema.parse({ ...t, sfx: false });
    const inputProps = { timeline, watermark: false, appName: "Reelbari", maxDurationSec: null };
    const composition = await selectComposition({ serveUrl, id: timeline.template, inputProps, chromiumOptions: { gl }, timeoutInMilliseconds: 120_000 });
    const file = path.join(outDir, `${c.name}.png`);
    const n = computeTimelineMeta(timeline, null).sceneFrames[0];
    const frame = c.after !== undefined ? Math.round(0.2 * n) + c.after : c.frame;
    await renderStill({ composition, serveUrl, inputProps, frame, output: file, scale: 0.4, chromiumOptions: { gl }, timeoutInMilliseconds: 120_000 });
    made.push({ file, label: c.label });
    console.log(`${file}  ${c.label}`);
  }
  // a contact sheet, five across, in the order of the list printed above
  if (made.length > 1) {
    try {
      const cols = Math.min(5, made.length), rows = Math.ceil(made.length / cols);
      const n = cols * rows, inputs = made.flatMap((m) => ["-i", m.file]);
      const pad = Array.from({ length: n - made.length }, () => ["-f", "lavfi", "-i", "color=c=black:s=432x768"]).flat();
      const at = Array.from({ length: n }, (_, i) => `${(i % cols) * 432}_${Math.floor(i / cols) * 768}`).join("|");
      const scale = Array.from({ length: n }, (_, i) => `[${i}:v]scale=432:768[v${i}]`).join(";");
      const stack = `${Array.from({ length: n }, (_, i) => `[v${i}]`).join("")}xstack=inputs=${n}:layout=${at}`;
      execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, ...pad, "-filter_complex", `${scale};${stack}`, "-frames:v", "1", path.join(outDir, "sheet.png")]);
      console.log(path.join(outDir, "sheet.png"));
    } catch (e) { console.log("no contact sheet (ffmpeg):", (e as Error).message.split("\n")[0]); }
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
