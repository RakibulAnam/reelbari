import { noise, rand } from "./seed";
import type { Mood, Pose } from "./rig";

/**
 * Alive layers (MASTER §6 item 13, 07 §2.2): the small, always-on motion that keeps a still character from
 * looking like a cut-out. Blinks at a natural rhythm, small eye darts, breathing at a rate that follows the mood,
 * a slow shift of weight from foot to foot, and eyes that go to whoever is talking.
 *
 * Every layer is a seeded draw from the shot's seed (seed.ts) and the actor's id, in closed form: the value at a
 * frame depends on that frame alone, never on the frames before it, so any frame renders the same on its own and a
 * replay of a shot (same seedKey) blinks at the same moments.
 *
 * A reel written before contract v2 keeps the stage's old fixed blink and play.ts's breath only: these layers run
 * when the reel carries a seed (`staging.seed`) or the shot names its own (`seedKey`, `link`), so an old reel
 * renders exactly as it did.
 */

/** does this shot run the seeded alive layers? (old reels: no, they keep their old blink) */
export function aliveOn(staging: { seed?: unknown } | null | undefined, shot: { seedKey?: unknown; link?: unknown } | null | undefined): boolean {
  return (typeof staging?.seed === "number" && Number.isFinite(staging.seed)) || (typeof shot?.seedKey === "string" && !!shot.seedKey) || (!!shot?.link && typeof shot.link === "object");
}

const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/**
 * Whether the eyes are shut at global frame `g`. Time is cut into windows; each window holds one blink at a seeded
 * moment between a quarter and three quarters of the way in, so two blinks are 2 to 6 seconds apart (07 §2.2).
 * A nervous or shocked face blinks in shorter windows; 15% of blinks are double.
 */
export function blinkAt(seed: number, who: string, g: number, fps = 30, mood: Mood = "neutral"): boolean {
  const f = fin(fps, 30), frame = fin(g, 0);
  const win = Math.round(f * (mood === "nervous" || mood === "shock" ? 2.4 : 4));
  const len = Math.max(2, Math.round(f * 0.13)), gap = Math.max(len + 2, Math.round(f * 0.24));
  // the current window and the one before (a blink near the end of a window may still be closing)
  for (const k of [Math.floor(frame / win), Math.floor(frame / win) - 1]) {
    if (k < 0) continue;
    const at = k * win + Math.round(win * (0.25 + 0.5 * rand(seed, `blink.${who}.${k}`)));
    if (frame >= at && frame < at + len) return true;
    if (rand(seed, `blink2.${who}.${k}`) < 0.15 && frame >= at + gap && frame < at + gap + len) return true;
  }
  return false;
}

/**
 * Small eye darts (saccades): every 0.5 to 2 seconds the pupils jump a little off the gaze and come back. Returned
 * in look units (-1..1 along and across), to be added to where the actor is looking.
 */
export function dartAt(seed: number, who: string, g: number, fps = 30, mood: Mood = "neutral"): [number, number] {
  const f = fin(fps, 30), frame = fin(g, 0);
  const win = Math.round(f * 1.25), k = Math.floor(frame / win);
  const busy = mood === "nervous" || mood === "shock";
  if (rand(seed, `dart.${who}.${k}`) > (busy ? 0.95 : 0.7)) return [0, 0];
  const at = k * win + Math.round(win * 0.4 * rand(seed, `dartAt.${who}.${k}`));
  const hold = Math.round(f * (0.2 + 0.3 * rand(seed, `dartHold.${who}.${k}`)));
  if (frame < at || frame >= at + hold) return [0, 0];
  const amp = busy ? 0.6 : 0.4;
  return [(rand(seed, `dartX.${who}.${k}`) * 2 - 1) * amp, (rand(seed, `dartY.${who}.${k}`) * 2 - 1) * amp * 0.55];
}

/** breaths per four seconds, by mood: a frightened chest goes fast, a sleepy one slow */
const BREATH: Partial<Record<Mood, number>> = { nervous: 1.8, shock: 2.2, angry: 1.5, happy: 1.1, sleepy: 0.6, sad: 0.8 };

export type AliveIn = {
  seed: number; who: string; g: number; fps?: number; mood: Mood; pose: Pose; look: [number, number];
  walking?: boolean;
  /** where the speaker is relative to this actor, in the actor's own facing (+ ahead of them); undefined: nobody else talks */
  speakerAhead?: number;
};
export type AliveOut = { pose: Pose; look: [number, number]; blink: boolean };

/** All the alive layers for one actor at one frame. */
export function alive(a: AliveIn): AliveOut {
  const fps = fin(a.fps, 30), sec = fin(a.g, 0) / fps;
  const p = a.pose;
  // breathing: shoulders rise and the head nods a touch, on top of play.ts's own slow breath
  const rate = BREATH[a.mood] ?? 1;
  const b = Math.sin((sec / 4) * rate * Math.PI * 2 * 1.0 + rand(a.seed, `breath.${a.who}`) * 6.28);
  let pose: Pose = { ...p, head: p.head + b * 0.9, armN: [p.armN[0] + b * 1.6, p.armN[1]], armF: [p.armF[0] - b * 1.4, p.armF[1]] };
  // weight shift: only when standing still (a seated or lying body, or a walk, keeps its own balance)
  if (!a.walking && p.hip > 180) {
    const s = noise(a.seed, `sway.${a.who}`, sec / 4);
    pose = { ...pose, lean: pose.lean + s * 2.2, legN: [pose.legN[0] + s * 3.2, pose.legN[1]], legF: [pose.legF[0] + s * 3.2, pose.legF[1]] };
  }
  // eyes: toward whoever is talking (when the direction gives no look of its own), plus the darts
  let look: [number, number] = [fin(a.look?.[0], 0), fin(a.look?.[1], 0)];
  if (!look[0] && !look[1] && a.speakerAhead !== undefined) look = [Math.max(-0.6, Math.min(0.6, a.speakerAhead / 300)), 0];
  const d = dartAt(a.seed, a.who, a.g, fps, a.mood);
  look = [Math.max(-1, Math.min(1, look[0] + d[0])), Math.max(-1, Math.min(1, look[1] + d[1]))];
  return { pose, look, blink: blinkAt(a.seed, a.who, a.g, fps, a.mood) };
}

/**
 * What an age in years does to a body: hair greys from about 45 (0..1), and the back stoops from about 55. A child
 * or a young adult is unchanged here (their size is the actor's own scale).
 */
export function ageLook(age: number | undefined): { grey: number; stoop: number } {
  if (typeof age !== "number" || !Number.isFinite(age)) return { grey: 0, stoop: 0 };
  return { grey: Math.max(0, Math.min(1, (age - 45) / 30)), stoop: Math.max(0, Math.min(1, (age - 55) / 30)) };
}
/** a stooped pose: the back bends forward, the head comes up to look ahead, the knees give a little */
export function stoopPose(p: Pose, stoop: number): Pose {
  if (!(stoop > 0)) return p;
  const s = Math.min(1, stoop);
  // lying down or fallen flat: there is no back to bend
  if (Math.abs(p.lean) > 45) return p;
  if (p.hip < 180) return { ...p, lean: p.lean + 8 * s, head: p.head - 4 * s };
  return { ...p, lean: p.lean + 16 * s, head: p.head - 12 * s, legN: [p.legN[0] + 6 * s, p.legN[1] - 8 * s], legF: [p.legF[0] + 4 * s, p.legF[1] - 6 * s], hip: p.hip - 8 * s };
}
