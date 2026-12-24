import type { Scene, SceneTimeline } from "../schema";
import { isThreeD } from "../looks";
import { FLOOR, type Layout } from "../stage/catalog";
import { setPoint } from "../stage/grade";
import { shotFrame } from "../stage/shotframe";
import { artStyle } from "../stage/styles/registry";

/**
 * Where a set piece's screen is in the outer shot's picture, this frame: the TV on the wall, the blackboard used as a
 * projector screen. The stage's own camera is asked (shotframe.ts), so a feed lands on the glass whatever the set-up is.
 * Where the glass is seen too far from the side to carry a flat picture (or a ride, a board, the 3D stage), the answer
 * is null and the feed is drawn in the frame on its own device instead.
 */
export type Rect = { x: number; y: number; w: number; h: number };

/** the glass of a kit piece, from its left edge (x) and the floor line (y): the TV and the blackboard (pieces.tsx) */
const GLASS: Record<string, Rect> = { tv: { x: 14, y: -696, w: 332, h: 192 }, blackboard: { x: 18, y: -812, w: 524, h: 344 } };

/** the piece a feed asks for: by id, else the first piece of that kind (a feed "on tv" finds the room's TV) */
export function findPiece(layout: Layout, on: string) {
  const id = on.toLowerCase();
  return layout.placed.find((p) => p.id === id) ?? layout.placed.find((p) => p.kind === id) ?? layout.placed.find((p) => p.thing === id);
}

/**
 * The screen rect of piece `on` in the outer frame (1080 x 1920 px) at frame `frame` of shot `index`, or null when
 * the glass is turned away from the camera, or the shot has no such piece.
 */
export function pieceScreenRect(timeline: SceneTimeline, scene: Scene, index: number, frame: number, durationInFrames: number, from: number, on: string): Rect | null {
  try {
    if (isThreeD(timeline.template) || scene.visual) return null;
    const sf = shotFrame(timeline, scene, index, frame, durationInFrames, from, artStyle(timeline.template).head), pl = sf.pl;
    if (pl.shot.travel) return null;
    const p = findPiece(pl.layout, on);
    if (!p) return null;
    // the glass of a kit screen; a designed piece's own mark box, a little inset
    const g = GLASS[p.kind];
    const m = pl.layout.marks[p.id];
    const r0: Rect = g ? { x: p.x + g.x, y: FLOOR + g.y, w: g.w, h: g.h } : m ? { x: m.x - p.w * 0.38, y: m.y - p.w * 0.26, w: p.w * 0.76, h: p.w * 0.5 } : { x: p.x, y: FLOOR - 600, w: p.w, h: p.w * 0.56 };
    const at = (x: number, y: number) => { const q = setPoint(pl.set, { x, y }); return sf.lens ? sf.lens.toScreen(q, p.id) : sf.toScreen(q); };
    const a = at(r0.x, r0.y), b = at(r0.x + r0.w, r0.y + r0.h), c = at(r0.x + r0.w, r0.y), w = b.x - a.x, h = b.y - a.y;
    // (a glass that leans or turns away is not a rectangle in the picture)
    if (!(w > 40 && h > 24) || Math.abs(c.y - a.y) > h * 0.12 || Math.abs(w / h / (r0.w / r0.h) - 1) > 0.2) return null;
    return { x: a.x, y: a.y, w, h };
  } catch {
    return null;
  }
}
