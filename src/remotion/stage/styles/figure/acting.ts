import type { Acting, Body, Recipe } from "../../../recipe";
import { actingOf, bodyOf, fromPicture, solve, viewOf } from "./late";
import type { ActorNow } from "../../play";
import type { FigNow } from "../figure";

/** What the stage itself needs of figure.tsx, apart from it, so the drawing code is only downloaded with a style that draws. */

/** The stage's actor as an Acting: the pose, a held thing's size, and hands sent to points of the stage. */
export function actingFor(n: FigNow, body: Body, px: number): Acting {
  const act = actingOf(n.a, body, { talk: n.talk, blink: n.blink, floorPx: n.floorPx });
  // an animal that looks out of a tank sits up in it, chest and forepaws over the rim (figure.tsx leaves out what is down inside)
  if (body.form === "level" && n.a.spot?.endsWith(".mouth")) { act.post = "sit"; act.settle = 1; act.walk = undefined; }
  if (n.held && act.hold?.[0]) act.hold = [{ ...act.hold[0], size: n.held.size / px }];
  if (n.held && !act.hold) act.hold = [{ what: "thing", size: n.held.size / px }];
  if (n.by && act.hold) act.hold = act.hold.map((h) => ({ ...h, by: n.by! }));
  if (n.reach?.length && !act.ride && act.post !== "free") {
    // the body turns a little as an arm goes out, so the point is found on it as it will stand
    const probe = solve(body, act, n.sec), v = viewOf(probe);
    const reach = n.reach.map((q) => { const j = probe.joints.graspers[Math.min(q.by, probe.joints.graspers.length - 1)]; return { by: q.by, k: q.k, ...(q.ear ? { ear: q.ear } : {}), ...(q.long ? { long: q.long } : {}), ...(q.hug ? { hug: q.hug } : {}), to: fromPicture(((q.at.x - n.a.x) * n.a.face) / px, (n.a.y - q.at.y) / px, v, j.root[0] * 0.5) }; });
    const f2 = solve(body, { ...act, reach }, n.sec), v2 = viewOf(f2);
    act.reach = Math.abs(v2.yaw - v.yaw) < 1 ? reach : n.reach.map((q, i) => ({ ...reach[i], to: fromPicture(((q.at.x - n.a.x) * n.a.face) / px, (n.a.y - q.at.y) / px, v2, reach[i].to[0]) }));
  }
  return act;
}

/** a figure without a stage: for sheets and samples */
export const poseNow = (recipe: Recipe, px: number, acting: Acting, more: Partial<FigNow> = {}): FigNow => ({ recipe, acting, sec: 0, a: { who: "x", x: 0, y: 0, scale: 1, thingPx: px * bodyOf(recipe).H, face: 1, look: [0, 0], mood: "neutral", pose: acting.pose } as unknown as ActorNow, ...more });
