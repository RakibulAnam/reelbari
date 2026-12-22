import type { Scene, SceneTimeline } from "../schema";
import { isThreeD } from "../looks";
import { FLOOR, H, W, type Layout } from "../stage/catalog";
import { setPoint } from "../stage/grade";
import { clamp, headOf, mix, playScene, pointOf, type ActorNow } from "../stage/play";
import { artStyle } from "../stage/styles/registry";
import type { CamKey } from "../stage/types";

/**
 * Where a set piece's screen is in the outer shot's frame, this frame: the TV on the wall, the blackboard used as a
 * projector screen. The 2D stage frames each shot with its own camera (Stage.tsx `frameFor` and `view`); this file
 * follows the same framing so a feed lands on the piece's glass. It mirrors Stage.tsx's rules for the wide, two,
 * medium, close and insert framings, the glide between keys, the push and the set transform; anything it cannot
 * follow (a tracked subject, an explainer board, a ride, the 3D stage) returns null and the feed is drawn in the
 * frame on its own device instead. Keep in step with Stage.tsx `frameFor` if that changes.
 */
export type Rect = { x: number; y: number; w: number; h: number };

/** the glass of a kit piece, from its left edge (x) and the floor line (y): the TV and the blackboard (pieces.tsx) */
const GLASS: Record<string, Rect> = { tv: { x: 14, y: -696, w: 332, h: 192 }, blackboard: { x: 18, y: -812, w: 524, h: 344 } };

type Box = { cx: number; cy: number; h: number };
/** Stage.tsx `frameFor`, for the framing this file follows */
function frameFor(k: CamKey, actors: ActorNow[], marks: Layout["marks"], headK: number): Box {
  const seen = actors.filter((a) => a.x > -60 && a.x < W + 60 && !a.spot.endsWith(".outside"));
  if (k.size === "insert" && k.on && marks[k.on]) { const m = marks[k.on]; return { cx: m.x, cy: m.y, h: m.h }; }
  if (k.size === "two" && seen.length >= 2) {
    const hs = seen.map(headOf);
    const x0 = Math.min(...hs.map((h) => h.x)), x1 = Math.max(...hs.map((h) => h.x));
    const y = hs.reduce((s, h) => s + h.y, 0) / hs.length;
    return { cx: (x0 + x1) / 2, cy: y + 190, h: Math.max(1000, (x1 - x0 + 2 * (180 + 74 * headK * 1.25)) * (H / W)) };
  }
  const a = seen.find((x) => x.who === k.on) ?? (k.size === "wide" ? undefined : seen[0]);
  if (!a || k.size === "wide") return { cx: 540, cy: 960, h: 1920 };
  const hd = headOf(a), hp = pointOf(a, "hip");
  if (a.thingPx) return { cx: hd.x, cy: a.y - a.thingPx * 0.5, h: Math.max(700, a.thingPx * (k.size === "close" ? 1.5 : 2.3)) };
  if (k.size === "close" && seen.length < 4) return { cx: hd.x + a.face * 20 * a.scale, cy: hd.y + 60 - (headK - 1) * 120, h: 760 * a.scale * (1 + (headK - 1) * 0.9) };
  const h = 1120 * a.scale, halfW = (h * (W / H)) / 2, headW = 74 * headK * a.scale + 60;
  let cx = (hd.x + hp.x) / 2 + a.face * 40;
  const near = seen.filter((o) => o !== a).map((o) => headOf(o)).filter((o) => Math.abs(o.x - cx) < halfW + headW);
  const beside = near.filter((o) => Math.abs(o.x - hd.x) < 400).sort((p, q) => Math.abs(p.x - hd.x) - Math.abs(q.x - hd.x))[0];
  if (beside) { const x0 = Math.min(hd.x, beside.x), x1 = Math.max(hd.x, beside.x); return { cx: (x0 + x1) / 2, cy: (hd.y + hp.y) / 2 + 60, h: Math.max(h, (x1 - x0 + 2 * (150 + 74 * headK * 1.25)) * (H / W)) }; }
  for (const o of near) cx += (hd.x > o.x ? 1 : -1) * Math.min(110, halfW + headW - Math.abs(o.x - cx));
  return { cx, cy: (hd.y + hp.y) / 2 + 60, h };
}
const unlift = (a: ActorNow): ActorNow => (a.lift ? { ...a, x: a.x - a.lift.dx, y: a.y + a.lift.dy } : a);

/** the piece a feed asks for: by id, else the first piece of that kind (a feed "on tv" finds the room's TV) */
export function findPiece(layout: Layout, on: string) {
  const id = on.toLowerCase();
  return layout.placed.find((p) => p.id === id) ?? layout.placed.find((p) => p.kind === id) ?? layout.placed.find((p) => p.thing === id);
}

/**
 * The screen rect of piece `on` in the outer frame (1080 x 1920 px) at frame `frame` of shot `index`, or null when
 * the shot's framing is one this file does not follow, or the shot has no such piece.
 */
export function pieceScreenRect(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number, on: string): Rect | null {
  try {
    if (isThreeD(timeline.template) || scene.visual) return null;
    const pl = playScene(timeline, scene, index, frame, durationInFrames, from);
    if (pl.shot.subject || pl.shot.travel) return null;
    const p = findPiece(pl.layout, on);
    if (!p) return null;
    const head = artStyle(timeline.template).head;
    // the glass of a kit screen; a designed piece's own mark box, a little inset
    const g = GLASS[p.kind];
    const m = pl.layout.marks[p.id];
    const r0: Rect = g ? { x: p.x + g.x, y: FLOOR + g.y, w: g.w, h: g.h } : m ? { x: m.x - p.w * 0.38, y: m.y - p.w * 0.26, w: p.w * 0.76, h: p.w * 0.5 } : { x: p.x, y: FLOOR - 600, w: p.w, h: p.w * 0.56 };
    // the same camera as the stage
    const actors = pl.actors.some((a) => a.lift) ? pl.actors.map(unlift) : pl.actors;
    let box = frameFor(pl.cam, actors, pl.layout.marks, head);
    if (pl.camFrom && pl.glide < 1) { const a = frameFor(pl.camFrom, actors, pl.layout.marks, head); box = { cx: mix(a.cx, box.cx, pl.glide), cy: mix(a.cy, box.cy, pl.glide), h: mix(a.h, box.h, pl.glide) }; }
    box = { ...box, h: box.h / pl.push };
    if (pl.act.focus) { const f = pl.act.focus, cx = (f.x0 + f.x1) / 2, need = Math.max(1150, (f.x1 - f.x0 + 420) * (H / W)); if (Math.abs(box.cx - cx) + (f.x1 - f.x0) / 2 + 150 > (box.h * (W / H)) / 2) box = { cx, cy: (f.top + f.bottom) / 2 + 40, h: need }; }
    const size = pl.cam.size;
    const fy = size === "wide" || size === "insert" ? 0.5 : size === "close" ? 0.54 + (head - 1) * 0.2 : 0.47 + (head - 1) * 0.1;
    const s = Math.max(1, H / box.h);
    const tx = clamp(W / 2 - box.cx * s, W - W * s, 0), ty = clamp(H * fy - box.cy * s, H - H * s, 0);
    const a = setPoint(pl.set, { x: r0.x, y: r0.y }), b = setPoint(pl.set, { x: r0.x + r0.w, y: r0.y + r0.h });
    return { x: a.x * s + tx, y: a.y * s + ty, w: (b.x - a.x) * s, h: (b.y - a.y) * s };
  } catch {
    return null;
  }
}
