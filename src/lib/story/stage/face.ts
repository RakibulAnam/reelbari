import { POSES } from "../../../remotion/stage/rig";
import type { Mood } from "../../../remotion/stage/rig";
import type { Feel, Pose } from "../types";
/** Mood and face from told.feel, and the drawn pose for a state with something done in it. */
export const MOOD: Record<Feel, Mood> = { calm: "neutral", happy: "happy", laugh: "happy", sad: "sad", cry: "sad", angry: "angry", afraid: "nervous", shock: "shock", worried: "nervous", tired: "sleepy", proud: "happy", shy: "deadpan", love: "happy" };
/** `ground`: they sit on the floor itself. An act that body cannot do in this state leaves the state as it is */
export function poseOf(pose: Pose, act = "", ground = false): string {
  const has = (n: string) => n in POSES;
  if (pose === "lie") return act === "phone" ? "liePhone" : "lie";
  if (pose === "kneel" || pose === "crouch") return "kneel";
  if (pose === "sit" || pose === "ride") { if (ground) return has(`ground:${act}`) ? `ground:${act}` : "ground:idle"; const own = `sit${act.charAt(0).toUpperCase()}${act.slice(1)}`; return !act ? "sit" : has(own) ? own : has(`sit:${act}`) ? `sit:${act}` : "sit"; }
  return act && has(act) ? act : "stand";
}
