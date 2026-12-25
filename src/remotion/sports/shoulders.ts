import type { ActorNow } from "../stage/play";
import { recipeFor, spotsOf } from "../stage/styles/figure/where";
import type { SceneTimeline } from "../schema";

/**
 * SOMEBODY ON THE SHOULDERS OF OTHERS SITS ON THEM. The bind (stage/bind.ts) knows the lengths of the old rig, whose neck is half as high again as
 * that of the people drawn now: a champion floated a metre over her team. Here the seat is where the drawn shoulders are; the way up is the bind's own.
 */
type Bind = { kind: string; who?: string[]; on?: string; grapple?: string };
export function onShoulders(t: SceneTimeline, actors: ActorNow[], binds: readonly unknown[] | undefined, sec: number): ActorNow[] {
  const rides = ((binds ?? []) as Bind[]).filter((b) => b.kind === "carry_person" && b.grapple === "shoulder_ride" && b.who?.length && b.on); if (!rides.length) return actors;
  return actors.map((a) => {
    const b = rides.find((q) => q.on === a.who); if (!b) return a;
    const under = b.who!.flatMap((w) => { const c = actors.find((x) => x.who === w), q = c && recipeFor(t, w); if (!c || !q) return []; const s = spotsOf(c, q, sec); return [{ c, y: c.y + s.head.y + s.r * 0.75 }]; }).sort((p, q) => p.y - q.y)[0]; if (!under) return a;
    // (between two there is only air: they sit on the taller one, the other stands close and holds on. A lifted body is drawn sitting where its hip is, figure/where.ts raised)
    const most = 20 + (a.y - under.y) / (a.scale || 1); if (!(a.pose.hip > 240) || most <= 60) return a; const k = Math.min(1, (a.pose.hip - 240) / 200);
    return { ...a, x: a.x + (under.c.x - under.c.face * 8 - a.x) * k, face: k > 0.5 ? under.c.face : a.face, pose: { ...a.pose, hip: Math.min(a.pose.hip, most) } };
  });
}
