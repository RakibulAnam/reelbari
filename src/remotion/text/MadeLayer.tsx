import React from "react";
import { PaintSvg } from "../paint/PaintSvg";
import type { Paint, TextFx, Write } from "../stage/types";
import { KineticText } from "./KineticText";
import { WriteSvg } from "./WriteSvg";

/**
 * What is made in the world during a shot (MASTER §1.7.7, item 14, A5), mounted on both stages: words being written
 * (`shot.writes`), pictures being painted (`shot.paints`) and a title that carries text effects (`shot.title.fx`).
 *
 * The stage says where a surface is on screen right now (`surface(on)`: a set piece, somebody's hand, the floor);
 * this layer draws the write-on or the paint inside that box, in screen pixels over the picture, so it follows the
 * camera. A surface the stage cannot find still shows the work, on a board, a sheet of paper, the floor or a wall
 * drawn here (Phase 1: the 3D CanvasTexture versions and the writing hand's IK come later).
 *
 * A shot with none of these fields renders nothing: old reels are untouched. Never throws on a bad field.
 */
export type SurfaceBox = {
  /** the box in screen pixels (1080×1920) */
  x: number; y: number; w: number; h: number;
  /** what to draw behind the work when the stage has no surface of its own there */
  backing?: "chalkboard" | "whiteboard" | "paper" | "none";
  /** a paint draws its own ground (floor, wall panel, hand) */
  ground?: boolean;
};
export type MadeLayerProps = {
  writes?: readonly Write[] | null;
  paints?: readonly Paint[] | null;
  /** a title with text effects (one without effects keeps the stage's own TitleCard) */
  title?: { t: number; text: string; fx?: TextFx[] } | null;
  /** frame within the shot, the shot's length in frames, and the frame rate */
  frame: number;
  dur: number;
  fps: number;
  seed?: number;
  /** where a named surface is on screen now; null when the stage does not know it */
  surface: (on: string) => SurfaceBox | null;
  /** the title sits lower when the caption is high, and the other way round */
  titleY?: number;
};

const W = 1080, H = 1920;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** the box a surface the stage does not know gets, by its name and by what is done on it */
function fallbackBox(on: string, kind: "write" | "paint", medium: string): SurfaceBox {
  const o = on.toLowerCase();
  if (kind === "paint") {
    if (/floor|ground|courtyard|uthon|উঠান/.test(o) || medium === "rice_paste") return { x: 170, y: 1120, w: 740, h: 460, ground: true, backing: "none" };
    if (/hand|palm|arm/.test(o) || medium === "mehndi") return { x: 290, y: 980, w: 500, h: 560, ground: true, backing: "none" };
    return { x: 120, y: 300, w: 840, h: 620, ground: true, backing: "none" };
  }
  if (medium === "sand") return { x: 140, y: 1180, w: 800, h: 260, backing: "none" };
  if (medium === "spray" || medium === "carve" || medium === "brush" || medium === "neon") return { x: 110, y: 300, w: 860, h: 320, backing: "none" };
  if (medium === "chalk") return { x: 110, y: 250, w: 860, h: 330, backing: "chalkboard" };
  if (medium === "marker") return { x: 110, y: 250, w: 860, h: 330, backing: "whiteboard" };
  return { x: 170, y: 270, w: 740, h: 300, backing: "paper" };
}

/** a board, a whiteboard or a sheet of paper under words the set has no surface for */
const Backing: React.FC<{ b: SurfaceBox; op: number }> = ({ b, op }) => {
  if (!b.backing || b.backing === "none" || op <= 0) return null;
  if (b.backing === "chalkboard") return <g opacity={op}><rect x={b.x - 14} y={b.y - 14} width={b.w + 28} height={b.h + 28} rx={10} fill="#7a4f2a" /><rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill="#24423a" /></g>;
  if (b.backing === "whiteboard") return <g opacity={op}><rect x={b.x - 10} y={b.y - 10} width={b.w + 20} height={b.h + 20} rx={8} fill="#9aa3ad" /><rect x={b.x} y={b.y} width={b.w} height={b.h} rx={4} fill="#f7f9fb" /></g>;
  return <g opacity={op} transform={`rotate(-1.5 ${b.x + b.w / 2} ${b.y + b.h / 2})`}><rect x={b.x + 6} y={b.y + 8} width={b.w} height={b.h} rx={6} fill="#000" opacity={0.18} /><rect x={b.x} y={b.y} width={b.w} height={b.h} rx={6} fill="#fbf6e6" stroke="#d9cfb3" strokeWidth={3} /></g>;
};

export const MadeLayer: React.FC<MadeLayerProps> = ({ writes, paints, title, frame, dur, fps, seed = 0, surface, titleY = 230 }) => {
  const ws = Array.isArray(writes) ? writes.filter((w) => w && typeof w.text === "string" && w.text.trim() && typeof w.on === "string") : [];
  const ps = Array.isArray(paints) ? paints.filter((p) => p && typeof p.on === "string" && typeof p.image === "string") : [];
  const fxTitle = title && typeof title.text === "string" && title.text.trim() && Array.isArray(title.fx) && title.fx.length ? title : null;
  if (!ws.length && !ps.length && !fxTitle) return null;
  const rate = fps > 0 ? fps : 30;
  const sec = Math.max(0, frame) / rate, shotSec = Math.max(1, dur) / rate;
  const find = (on: string): SurfaceBox | null => { try { const b = surface(on); return b && [b.x, b.y, b.w, b.h].every(Number.isFinite) && b.w > 20 && b.h > 10 ? b : null; } catch { return null; } };

  // the writes, grouped by surface so two writes on one board stack instead of overlapping
  const bySurface = new Map<string, Write[]>();
  for (const w of ws) bySurface.set(w.on, [...(bySurface.get(w.on) ?? []), w]);
  const shown = (t: number) => sec >= fin(t, 0) * shotSec - 0.25;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}>
      {ps.map((p, i) => {
        if (!shown(p.t)) return null;
        const b = find(p.on) ?? fallbackBox(p.on, "paint", p.medium);
        return <PaintSvg key={`p${i}`} paint={p} sec={sec} shotSec={shotSec} x={b.x} y={b.y} width={b.w} height={b.h} ground={b.ground ?? true} seed={seed + i * 17} />;
      })}
      {[...bySurface.entries()].map(([on, list], g) => {
        const first = list[0];
        const own = find(on);
        const b = own ?? fallbackBox(on, "write", first.medium);
        // the backing comes in with the first write, so an empty board is not standing there before anyone writes
        const op = clamp((sec - fin(first.t, 0) * shotSec + 0.25) / 0.25, 0, 1);
        const size = clamp(Math.round(b.w / 13), 30, 76);
        const pad = Math.max(14, b.w * 0.05);
        return (
          <g key={`w${g}`}>
            {own ? null : <Backing b={b} op={op} />}
            {list.map((w, k) => (shown(w.t) ? (
              <WriteSvg key={k} write={w} sec={sec} shotSec={shotSec} x={b.x + pad} y={b.y + pad + k * size * 1.6} width={Math.max(80, b.w - pad * 2)} style={{ size }} seed={seed + g * 31 + k} {...(b.backing === "whiteboard" && w.medium === "chalk" ? { color: "#1d2a6b" } : {})} />
            ) : null))}
          </g>
        );
      })}
      {fxTitle && sec >= fin(fxTitle.t, 0) * shotSec ? (
        <KineticText text={fxTitle.text} fx={fxTitle.fx} sec={sec} shotSec={shotSec} x={60} y={titleY} width={W - 120} style={{ size: 84, weight: 800, align: "middle" }} fill="#ffffff" stroke="#14121f" strokeWidth={14} seed={seed} />
      ) : null}
    </svg>
  );
};
