// Six small invented scenes for the planned camera, shared by check-overlap, check-framing and check-camera. The people come from a
// frozen reel; what they say and do is made up here.
import { readFileSync } from "node:fs";
import "../src/remotion/stage/styles";
import { SETUPS } from "../src/lib/studio/shots/setups";
import { computeTimelineMeta } from "../src/remotion/meta";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import type { CamView } from "../src/remotion/stage/cam";
import { ensureStaging } from "../src/remotion/stage/direct";
import { shotFrame, type ShotFrame } from "../src/remotion/stage/shotframe";
import { artStyle } from "../src/remotion/stage/styles/registry";

type Who = "maya" | "oscar" | "mr-lund";
type One = { name: string; place: "room" | "outdoor"; recipe: string; pieces?: unknown[]; say: [Who, string]; frame: Who[]; actors: Partial<Record<Who, Record<string, unknown>[]>> };
const at = (x: number, y: number, pose: string, face: number, o: object = {}) => ({ t: 0, at: `@${x},${y}`, pose, face, mood: "neutral", by: "cut", ...o });
export const LENS_SCENES: One[] = [
  { name: "two at home", place: "room", recipe: "living_room", say: ["maya", "Where did you put my umbrella?"], frame: ["maya", "oscar"], actors: { maya: [at(330, 1600, "handsHips", 1, { mood: "angry", emote: "anger" })], oscar: [at(770, 1610, "stand", -1, { mood: "nervous" })] } },
  { name: "three in the street", place: "outdoor", recipe: "street_day", say: ["oscar", "The bus left an hour ago."], frame: ["maya", "oscar", "mr-lund"], actors: { maya: [at(230, 1610, "stand", 1)], oscar: [at(540, 1600, "point", 1)], "mr-lund": [at(850, 1615, "shrug", -1, { mood: "surprised" })] } },
  { name: "one walks up to the other", place: "outdoor", recipe: "village_lane", say: ["maya", "Wait, you dropped this!"], frame: ["maya", "oscar"], actors: { maya: [at(200, 1610, "stand", 1), { t: 0.6, at: "@420,1610", pose: "stand", face: 1, by: "walk" }], oscar: [at(820, 1600, "stand", -1)] } },
  { name: "one on the sofa", place: "room", recipe: "living_room", pieces: [{ id: "sofa", kind: "sofa", x: 66 }], say: ["mr-lund", "I am not getting up for that."], frame: ["mr-lund", "maya"], actors: { "mr-lund": [{ t: 0, at: "sofa.sitL", pose: "sit", face: -1, mood: "stern", by: "cut" }], maya: [at(240, 1610, "handsHips", 1)] } },
  { name: "alone at night", place: "outdoor", recipe: "village_lane", say: ["oscar", "Hello? Is anybody there?"], frame: ["oscar"], actors: { oscar: [at(540, 1610, "stand", 1, { mood: "scared", emote: "question" })] } },
  { name: "close together, one kneels", place: "room", recipe: "office_open_plan", say: ["maya", "Hold still, it is only a splinter."], frame: ["maya", "oscar"], actors: { maya: [at(430, 1620, "kneel", 1)], oscar: [at(700, 1600, "stand", -1, { mood: "scared" })] } },
];
export const LENS_ANGLES = ["wide-front", "two-three", "two-profile", "two-low", "top"] as const;
export function lensReel(style: string, setups: readonly string[] = LENS_ANGLES, move?: CamView["move"], list = LENS_SCENES): SceneTimeline {
  const base = JSON.parse(readFileSync("scripts/fixtures/oldreels/comic-office-drop.timeline.json", "utf8")), sc = base.scenes[0], all = list.flatMap((s) => setups.map((id) => ({ s, d: SETUPS.find((q) => q.id === id)! })));
  return ensureStaging(SceneTimelineSchema.parse({ ...base, gen: 2, template: style, title: "The umbrella", scenes: all.map(({ s }, i) => ({ ...sc, id: `l${i}`, headline: s.say[1], voiceover: s.say[1], speaker: s.say[0], durationSec: 3 })),
    staging: { ...base.staging, sets: list.map((s) => ({ place: s.place, light: "day", wall: "#cfd8e3", floor: "#9aa3ad", backdrop: s.place === "outdoor" ? "village" : "none", pieces: s.pieces ?? [], recipe: { id: s.recipe, time: 12, condition: "lived_in", crowd: "few" } })),
      shots: all.map(({ s, d }) => ({ set: list.indexOf(s), say: s.say[0], cam: [{ t: 0, size: "two", lens: { setup: d.id, why: "talk", frame: s.frame, yaw: d.yaw, pitch: d.pitch, fov: d.fov, share: d.share[1], ...(move ? { move } : {}) } }], actors: s.actors })) } })) as SceneTimeline;
}
/** (a reel holds twenty scenes: one reel for each of the six) */
export const lensReels = (style: string, setups: readonly string[] = LENS_ANGLES, move?: CamView["move"]): SceneTimeline[] => LENS_SCENES.map((s) => lensReel(style, setups, move, [s]));
/** every shot of such a reel at `at` shares of itself */
export function lensLooks(t: SceneTimeline | SceneTimeline[], at: readonly number[]): { i: number; said: string; name: string; setup: string; u: number; q: ShotFrame }[] {
  if (Array.isArray(t)) return t.flatMap((one, n) => lensLooks(one, at).map((l) => ({ ...l, i: n * 100 + l.i })));
  const m = computeTimelineMeta(t, null), out: { i: number; said: string; name: string; setup: string; u: number; q: ShotFrame }[] = [];
  t.scenes.forEach((s, i) => { const from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0); for (const u of at) { const q = shotFrame(t, s, i, Math.round(u * (m.sceneFrames[i] - 1)), m.sceneFrames[i], from, artStyle(t.template).head); out.push({ i, u, q, said: s.voiceover ?? "", name: LENS_SCENES.find((x) => x.say[1] === s.voiceover)?.name ?? "", setup: (q.pl.shot.cam?.[0] as { lens?: CamView } | undefined)?.lens?.setup ?? "" }); } });
  return out;
}
