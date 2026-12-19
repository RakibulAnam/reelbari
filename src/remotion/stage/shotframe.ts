import type { Scene, SceneTimeline } from "../schema";
import { H, W } from "./catalog";
import { DIM } from "./dims";
import { headOf, playScene, castAt, type ActorNow, type Play } from "./play";
import { footed, phase2Of, rideCtxOf, seatRiders } from "./phase2";
import { mountRiders } from "./mount";
import { linksForPlay } from "./grapple";
import { applyBinds } from "./bind";
import { liftComposed } from "../character/stagewire";
import { danceActors } from "./phase5";
import { capped, carrierExt, focusBox, frameFor, keepWhole, keyedBox, view } from "./frame2d";
import { readSubject, subjectWhere, trackAt, trackBox } from "./subject";
import { setPoint } from "./grade";
import type { CamKey } from "./types";
import type { FaceBox } from "./screenfit";

/** Somebody who is going up with a piece (or flying) as they were before it: the camera does not follow a lift. */
export const unlift = (a: ActorNow): ActorNow => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a);

/**
 * One frame of a 2D stage shot as the viewer sees it, before anything is drawn: who is where (seated on a ride,
 * footed on a moving set, astride an animal, bound to each other, in a dance) and the camera's picture of it.
 * Stage.tsx draws from this and scripts/check-overlap.ts measures it, so the check sees exactly what is drawn.
 */
export function shotFrame(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number, headK: number) {
  const pl0 = playScene(timeline, scene, index, frame, durationInFrames, from);
  // ───── Phase 2 (place, water, ride, moving set): only what the staging asks for; an old reel gets none of it ─────
  const p2 = phase2Of(pl0, timeline.template, timeline.fps, durationInFrames, pl0.dark);
  // on a ride everybody takes a seat on the carrier; on a moving set they lean against the roll
  const seated = p2.travel && p2.travelNow ? seatRiders(pl0.actors, p2.travel, p2.travelNow, rideCtxOf(pl0)) : pl0.actors;
  const footing0 = footed(seated, pl0, p2.sec);
  // somebody riding a horse, an elephant or a buffalo sits astride its back (mount.ts)
  const footing = mountRiders({ ...pl0, actors: footing0 }, frame, durationInFrames, timeline.fps || 30, timeline.template, from + frame);
  const pl1: Play = footing === pl0.actors ? pl0 : { ...pl0, actors: footing };
  // Phase 3: bodies acting on each other (holding hands, a carry, a shove, a fight's grapples); a shot with no
  // binds and no combat hands the very same actors back
  const links = linksForPlay(pl1, frame, durationInFrames, timeline.fps);
  const bound0 = liftComposed(applyBinds(pl1.actors, links), links);
  // Phase 5 (A18): a dance routine puts its performers in their formation slot, in their move, on the beat
  const bound = pl1.shot.routine ? danceActors(bound0, pl1.shot.routine, frame / (timeline.fps || 30)) : bound0;
  const pl: Play = bound === pl1.actors ? pl1 : { ...pl1, actors: bound };
  const { shot, layout, actors, speaker } = pl;

  // camera: cut to this scene's first framing, then move or cut between its keys
  // a lift carries people up and out of the picture: the camera stays where it was
  const camActors = actors.some((a) => a.lift) ? actors.map(unlift) : actors;
  // on a ride the set's pieces are not drawn: an insert on one looks at the whole ride instead
  const rideCam = (k: CamKey): CamKey => (p2.travel && k.size === "insert" ? { ...k, size: "wide" } : k);
  // the framing grammar (frame2d.ts): whole bodies, room around them, the vehicle whole on a ride
  const carrier = p2.travel && p2.travelNow ? carrierExt(p2.travel) : null;
  let box = keyedBox(pl, camActors, headK, carrier, rideCam);
  // Phase 4 (A16e): a tracked subject: the camera follows it with lag and lead room, and keeps it in the frame
  const subject = shot.subject ? readSubject(shot.subject) : null;
  if (subject && !scene.visual) {
    try { box = trackBox(box, trackAt(subject, subjectWhere(timeline, index, subject.id, castAt), frame, timeline.fps || 30), subject); } catch { /* the shot's own framing */ }
  }
  // something is happening: the picture holds whoever does it and what it is done to, whatever the shot was
  if (!subject) box = focusBox(box, pl.act.focus);
  // an explainer scene shows a board in the top half: the people play below it, and the line is captioned
  const board = !!scene.visual;
  if (board) { const who = speaker ?? actors[0]; box = who ? frameFor({ t: 0, size: "medium", on: who.who }, camActors, layout.marks, headK) : box; box = { ...box, h: Math.min(1920, box.h * 1.45) }; }
  // no push, focus or camera move tightens a framing past its size
  const v = board ? view(box, 0.8) : view(keepWhole(capped(box, rideCam(pl.cam).size, pl.camFrom ? rideCam(pl.camFrom).size : null, pl.glide), rideCam(pl.cam).size, camActors, headK, carrier));
  // a point on the set is carried by the set transform first (identity when the set holds still)
  const toScreen = (p0: { x: number; y: number }) => { const p = setPoint(pl.set, p0); return { x: p.x * v.s + v.tx, y: p.y * v.s + v.ty }; };
  /** an actor's head on screen and its radius */
  const faceOf = (a: ActorNow): FaceBox => { const c = toScreen(headOf(a)); return { who: a.who, x: c.x, y: c.y, r: (a.thingPx ? a.thingPx * 0.34 : DIM.headR * a.scale * headK) * v.s }; };
  /** every face in the picture (somebody standing outside a window is not) */
  const faces = actors.filter((a) => !a.spot.endsWith(".outside") && a.variant !== "none" && a.variant !== "hidden").map(faceOf).filter((f) => f.x > -f.r && f.x < W + f.r && f.y > -f.r && f.y < H + f.r);
  return { pl, p2, links, camActors, rideCam, carrier, board, v, toScreen, faceOf, faces };
}
export type ShotFrame = ReturnType<typeof shotFrame>;
