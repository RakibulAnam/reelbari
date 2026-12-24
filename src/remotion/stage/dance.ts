import { floorToStage, routineAt } from "../routine/formation";
import { FLOOR } from "./catalog";
import type { ActorNow } from "./play";
import { POSES, blendPose, walkPose, type Pose } from "./rig";
import type { Routine } from "./types";

// (a file of its own, without React: the shot planner asks it on the server)
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

// ───────────── a dance routine on the 2D stage (A18) ─────────────
/** a move's pose at u (0..1 through one bar of it): a few families on the rig's own poses, swaying on the beat */
function movePose(move: string | null, u: number, mirror: boolean, hold: boolean): Pose {
  const P = (n: string) => POSES[n] ?? POSES.stand;
  if (!move || hold) return P("stand");
  const m = move.toLowerCase();
  const sw = (Math.sin(u * Math.PI * 4) + 1) / 2;
  let pose: Pose;
  if (/clap/.test(m)) pose = blendPose(P("clap"), P("cheer"), sw * 0.4);
  else if (/point/.test(m)) pose = blendPose(P("point"), P("fingerUp"), sw);
  else if (/wave|arm|body/.test(m)) pose = blendPose(P("wave"), P("cheer"), sw);
  else if (/heart|hit|pose|freeze/.test(m)) pose = blendPose(P("stand"), P("holdUp"), clamp(u * 4));
  else if (/step|walk|touch|shuffle|march/.test(m)) pose = blendPose(walkPose(u * 4), P("clap"), 0.25);
  else if (/jump|hop|kick/.test(m)) pose = blendPose(P("cheer"), P("kick"), sw * 0.6);
  else pose = blendPose(P("cheer"), P("stand"), sw);
  return mirror ? { ...pose, lean: -pose.lean } : pose;
}

/**
 * The performers of a routine where the routine has them at `sec`: their floor slot on the stage, a dance move's
 * pose, facing the camera's way. Everybody else is as the blocking left them. Nothing changes without a routine.
 */
export function danceActors(actors: ActorNow[], routine: Routine | undefined, sec: number): ActorNow[] {
  if (!routine?.performers?.length) return actors;
  try {
    const now = new Map(routineAt(routine, sec).map((p) => [p.id, p]));
    if (!now.size) return actors;
    return actors.map((a) => {
      const p = now.get(a.who);
      if (!p || a.thingPx) return a;
      const at = floorToStage({ x: p.x, z: p.z }, FLOOR);
      return { ...a, x: at.x, y: at.y, scale: a.scale * at.scale, face: p.facing, pose: movePose(p.move, p.moveU, p.mirror, p.hold), walking: false, layer: "floor" };
    });
  } catch { return actors; }
}
