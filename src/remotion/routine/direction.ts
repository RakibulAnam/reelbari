// the montage plays its own modern mood (moods2.ts): the sound planner knows all six
import type { RoutineBeat, RoutinePlan } from "./day";

/**
 * A routine plan (day.ts) as a staging direction the stage engine already plays (stage/direct.ts DirectionSchema):
 * three sets (home, street, work), one shot per activity, a camera cut inside the shot for each extra take (the
 * jump cut), the time stamp as an overlay caption (id "stamp", drawn by the overlay layer as a clock card), the
 * activity's sound word, its steam, and the hour of the day so evening and night beats darken.
 *
 * Also the timeline scenes to go with it (`routineScenes`): one scene per shot, its length the shot's, no narration
 * (a routine reel plays on music and stamps). Pure; never throws.
 */
export type RoutineShot = { beats: RoutineBeat[]; startSec: number; endSec: number };

/** consecutive takes of one activity on one day are one shot */
export function routineShots(plan: RoutinePlan): RoutineShot[] {
  const out: RoutineShot[] = [];
  for (const b of plan.beats ?? []) {
    const last = out[out.length - 1];
    if (last && last.beats[0].activity === b.activity && last.beats[0].day === b.day) { last.beats.push(b); last.endSec = b.endSec; }
    else out.push({ beats: [b], startSec: b.startSec, endSec: b.endSec });
  }
  return out;
}

const SET_OF = { home: 0, street: 1, work: 2 } as const;
export const ROUTINE_SETS = [
  { place: "room", light: "day", wall: "#e8d9bc", floor: "#b07d56", backdrop: "none", pieces: [{ id: "bed", kind: "bed", x: 6 }, { id: "clock", kind: "clock", x: 50 }, { id: "window", kind: "window", x: 72 }, { id: "chair", kind: "chair", x: 66 }] },
  { place: "outdoor", light: "day", wall: "#cfd8dc", floor: "#9c9a92", backdrop: "city", pieces: [{ id: "rickshaw", kind: "rickshaw", x: 18 }, { id: "lamp", kind: "lamp", x: 74 }, { id: "building", kind: "building", x: 84, label: "অফিস" }] },
  { place: "room", light: "day", wall: "#dfe6e9", floor: "#8d8f95", backdrop: "none", pieces: [{ id: "desk", kind: "desk", x: 14 }, { id: "window", kind: "window", x: 60 }, { id: "shelf", kind: "shelf", x: 84 }] },
];

/** the direction for a plan; `who` is the cast id of the person whose day it is */
export function routineDirection(plan: RoutinePlan, opts: { seed?: number } = {}): { seed: number; sound: { mix: "normal"; music: string }; sets: typeof ROUTINE_SETS; shots: Record<string, unknown>[] } {
  const who = plan.who || "me";
  const shots = routineShots(plan).map((sh) => {
    const b0 = sh.beats[0], def = b0.def;
    const len = Math.max(1e-3, sh.endSec - sh.startSec);
    const at = (sec: number) => +Math.max(0, Math.min(0.95, (sec - sh.startSec) / len)).toFixed(3);
    // the framing: the activity's own, then a jump cut per extra take (medium and close alternate, so the cut reads)
    const first = def.cam === "insert" && def.camOn ? { at: 0, shot: "insert", on: def.camOn } : { at: 0, shot: def.cam, on: def.cam === "wide" ? undefined : who };
    const camera: Record<string, unknown>[] = [first];
    sh.beats.slice(1).forEach((b, k) => camera.push({ at: at(b.startSec), shot: k % 2 === 0 ? (def.cam === "close" ? "medium" : "close") : def.cam, on: who, cut: true }));
    // an alarm opens on the clock and cuts to the sleeper half way
    if (def.cam === "insert" && camera.length === 1) camera.push({ at: 0.5, shot: "medium", on: who, cut: true });
    // a montage cuts straight to the next place: nobody walks in from the last shot's spot, and hands are emptied
    const actor: Record<string, unknown> = { who, at: 0, spot: def.spot, act: def.act, walk: false, hold: def.hold ?? "none", ...(def.mood ? { mood: def.mood } : {}), ...(def.emote ? { emote: def.emote } : {}) };
    const word = def.word ? (plan.lang === "bn" ? def.word.bn : def.word.en) : undefined;
    const stampText = `${b0.stamp} · ${b0.label}`;
    return {
      id: `r${sh.beats[0].i}`,
      set: SET_OF[def.place],
      camera: camera.slice(0, 3),
      actors: [actor],
      ...(word ? { fx: [{ at: 0.25, text: word.slice(0, 16), on: def.camOn ?? who }] } : {}),
      ...(def.vfx ? { vfx: [{ at: 0.1, kind: def.vfx.kind, from: def.vfx.from === "@who" ? who : def.vfx.from, d: 0.8 }] } : {}),
      ...(def.hour !== undefined ? { timeOfDay: def.hour } : {}),
      overlay: [{ kind: "caption", id: "stamp", text: stampText.slice(0, 80), layer: "overlay", t: 0 }],
    };
  });
  return { seed: Number.isFinite(opts.seed) ? Number(opts.seed) : 7, sound: { mix: "normal", music: plan.mood }, sets: ROUTINE_SETS, shots };
}

/** the timeline scenes for a plan (one per shot; no narration, the stamp is the headline) */
export function routineScenes(plan: RoutinePlan): { id: string; headline: string; voiceover: string; durationSec: number }[] {
  return routineShots(plan).map((sh) => ({ id: `r${sh.beats[0].i}`, headline: `${sh.beats[0].stamp} · ${sh.beats[0].label}`.slice(0, 120), voiceover: "", durationSec: +Math.max(2, Math.min(15, sh.endSec - sh.startSec)).toFixed(3) }));
}
