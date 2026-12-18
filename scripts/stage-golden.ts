/**
 * The back-compat fingerprint of the stage engine: what the engine made of today's reels BEFORE the staging
 * contract v2 landed. check-stage.ts recomputes it and compares, so a new field can never change an old reel.
 *  - for every showcase fixture, the per-frame play state (where everybody is, their pose, what the pieces do,
 *    the camera, shakes and flashes), sampled every few frames of every scene;
 *  - for every sample timeline, the staging the validator makes without a director (plainStaging), and the
 *    staging it makes from a direction full of mistakes.
 * Each is reduced to a short hash; the hashes live in scripts/fixtures/stage-golden.json.
 *   npx tsx scripts/stage-golden.ts --write    (only when an intended change to old reels is accepted)
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { plainStaging, toStaging } from "../src/remotion/stage/direct";
import { playScene } from "../src/remotion/stage/play";
import { computeTimelineMeta } from "../src/remotion/utils";

const HERE = dirname(fileURLToPath(import.meta.url));
const FIX = join(HERE, "fixtures", "showcase");
export const GOLDEN_FILE = join(HERE, "fixtures", "stage-golden.json");

/** a short, stable hash of a string (FNV-1a, 32 bits, as hex) */
const fnv = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); };
const r2 = (v: unknown): unknown => (typeof v === "number" ? Math.round(v * 100) / 100 : Array.isArray(v) ? v.map(r2) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) : v);

/** only the fields that existed before v2: a new field added to the play state never breaks the fingerprint */
function project(pl: ReturnType<typeof playScene>): unknown {
  return r2({
    actors: pl.actors.map((a) => ({ who: a.who, x: a.x, y: a.y, scale: a.scale, layer: a.layer, face: a.face, mood: a.mood, held: a.held, emote: a.emote, spot: a.spot, walking: a.walking, pose: a.pose, lift: a.lift ?? null })),
    pieces: pl.pieces.map(({ p, st }) => ({ id: p.id, st: Object.fromEntries(["open", "knock", "on", "value", "blanket"].map((k) => [k, st[k]])) })),
    cam: pl.cam, camFrom: pl.camFrom, glide: pl.glide, push: pl.push, shake: pl.shake, dip: pl.dip, flash: pl.flash,
    speaker: pl.speaker?.who ?? null, talk: pl.talk, screen: pl.screen,
    loose: pl.act.loose, topple: pl.act.topple, lifted: pl.act.lifted, flying: pl.act.flying, bursts: pl.act.bursts,
  });
}

export function fixtures(): { name: string; timeline: SceneTimeline }[] {
  return readdirSync(FIX).filter((f) => f.endsWith(".timeline.json")).sort().map((f) => ({ name: f, timeline: SceneTimelineSchema.parse(JSON.parse(readFileSync(join(FIX, f), "utf8"))) }));
}

/** The fingerprint as it is now. */
export function stageGolden(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const { name, timeline } of fixtures()) {
    const meta = computeTimelineMeta(timeline, null);
    let from = 0;
    timeline.scenes.forEach((scene, i) => {
      const n = meta.sceneFrames[i];
      const frames: unknown[] = [];
      for (let f = 0; f < n; f += 5) frames.push(project(playScene(timeline, scene, i, f, n, from)));
      out[`play:${name}:${i}`] = fnv(JSON.stringify(frames));
      from += n;
    });
  }
  for (const [id, t] of Object.entries(SAMPLE_TIMELINES)) {
    const tl = SceneTimelineSchema.parse(t);
    out[`plain:${id}`] = fnv(JSON.stringify(plainStaging(tl)));
    const cast = tl.characters.map((c) => c.id);
    const made = toStaging({
      sets: [{ place: "room", light: "night", wall: "#101010", floor: "#b9644c", pieces: [{ id: "bed", kind: "bed", x: 30 }, { id: "door", kind: "door", x: 86 }, { kind: "spaceship", x: 50 }] }],
      shots: tl.scenes.map((_, i) => ({ set: 0, say: i ? "nobody" : cast[0], camera: [{ at: 0, shot: i ? "two" : "wide" }, { at: 0.5, shot: "close", on: "ghost-of-nobody" }],
        actors: i ? [{ who: cast[1] ?? cast[0], at: 0.1, spot: "door.in", act: "handsHips" }] : [{ who: cast[0], at: 0, spot: "bed.sleep", act: "phone", mood: "furious" }, { who: "stranger", at: 0, spot: "center" }],
        vfx: [{ at: 0.2, kind: "zap", from: cast[0], to: "door", color: "dark purple" }], weather: "rainy", title: "শিরোনাম" })),
    }, tl);
    out[`direct:${id}`] = fnv(JSON.stringify(made));
  }
  return out;
}

if (process.argv.includes("--write")) {
  writeFileSync(GOLDEN_FILE, JSON.stringify(stageGolden(), null, 1) + "\n");
  console.log(`wrote ${GOLDEN_FILE}`);
}
