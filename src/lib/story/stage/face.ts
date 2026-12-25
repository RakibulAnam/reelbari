import { POSES } from "../../../remotion/stage/rig";
import type { Mood } from "../../../remotion/stage/rig";
import type { Feel, Pose } from "../types";
import type { Scene } from "./scene";
import { inHand, isBig } from "./tools";
/** Mood and face from told.feel, and the drawn pose for a state with something done in it. */
export const MOOD: Record<Feel, Mood> = { calm: "neutral", happy: "happy", laugh: "happy", sad: "sad", cry: "sad", angry: "angry", afraid: "nervous", shock: "shock", worried: "nervous", tired: "sleepy", proud: "happy", shy: "nervous", love: "happy" };
/** `ground`: they sit on the floor itself. An act that body cannot do in this state leaves the state as it is */
export function poseOf(pose: Pose, act = "", ground = false): string {
  const has = (n: string) => n in POSES;
  if (pose === "lie") return act === "phone" ? "liePhone" : "lie";
  if (pose === "kneel" || pose === "crouch") return "kneel";
  if (pose === "sit" || pose === "ride") { if (ground) return has(`ground:${act}`) ? `ground:${act}` : "ground:idle"; const own = `sit${act.charAt(0).toUpperCase()}${act.slice(1)}`; return !act ? "sit" : has(own) ? own : has(`sit:${act}`) ? `sit:${act}` : "sit"; }
  return act && has(act) ? act : "stand";
}
/** what shoulders and arms do with a feeling, read from across a room: while it lasts, or only as it comes; [whoever speaks, everybody else] */
const BODY: Partial<Record<Feel, { act: string; say?: string; comes?: true }>> = {
  laugh: { act: "laugh" }, cry: { act: "cry" }, sad: { act: "slump" }, tired: { act: "slump" }, angry: { act: "armsCrossed", say: "handsHips" }, proud: { act: "handsHips" }, shock: { act: "startled", comes: true }, afraid: { act: "frozen", comes: true }, worried: { act: "think", say: "idle" },
};
/** acts a feeling from `a` to `b` in the pose they have; whatever they were already keyed to do goes before it */
export function acting(S: Scene, who: string, v: Feel, a: number, b: number, says = false, fresh = true): void {
  const x = BODY[v], m = S.mem.men.get(who); S.key(who, a, { mood: MOOD[v] }); const held = inHand(S, who, a + 0.05); if (!x || !m || m.loc.kind === "off" || m.loc.kind === "hang" || x.comes && !fresh || m.act) return;
  const act = says && x.say || x.act, end = x.comes ? Math.min(b, a + 1.4) : b, l = S.keys[who] ?? [], ta = S.T(a), tb = S.T(end); if (act === "idle" || held && (isBig(S, held) || !/^(?:laugh|slump|cry)$/.test(act)) || l.some((k) => k.t > ta - 0.003 && k.t < tb && (k.walk || k.pose && k.pose !== S.pose(who) && Math.abs(k.t - ta) > 0.003))) return;
  const old = l.find((k) => Math.abs(k.t - ta) < 1e-4 && k.pose); if (old && old.pose !== S.pose(who)) return; S.key(who, a, { pose: S.pose(who, act) }); if (held && act === "cry") S.step(who, a, end - a, { do: "hold", part: "grasper", target: "self.front", amount: 0 }); /* (the thing stays low, the other hand goes to the eyes) */ if (end < S.sec - 0.3) S.key(who, end, { pose: S.pose(who) });
}
