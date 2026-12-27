import { waitForFonts } from "../fonts";
import type { SceneTimeline } from "../schema";
import { makePen } from "./pen";
import { readToon, reelOf, timedShots } from "./plan";

/** A toon reel on any canvas of 1080 by 1920: frame by frame, the same picture on the page (ToonVideo.tsx) and in the file (lib/render/device/draw.tsx). */
export type ToonFilm = { frames: number; draw(ctx: CanvasRenderingContext2D, frame: number): void; free(): void };
export const LETTERS = ["baloo"] as Parameters<typeof waitForFonts>[0];
export function toonFilm(t: SceneTimeline, watermark: string | null): ToonFilm | null {
  const plan = readToon(t.toon); if (!plan) return null; const shots = timedShots(t, plan), pen = makePen(), fps = t.fps || 30, end = shots.at(-1); if (!end) return null; pen.setup(reelOf(plan, shots));
  return {
    frames: end.at + end.frames,
    draw(ctx, frame) {
      let i = shots.length - 1; while (i > 0 && shots[i].at > frame) i--;
      // one bad picture never ends the film: what stands on the canvas stays
      try { pen.draw(ctx, i, (frame - shots[i].at) / fps); } catch (e) { console.error("[toon] a picture could not be drawn:", e instanceof Error ? e.message : e); }
      if (watermark) stamp(ctx, watermark);
    },
    free: () => pen.free(),
  };
}
/** the watermark of a free reel: faint across the middle, and small in the corner */
function stamp(c: CanvasRenderingContext2D, name: string) {
  c.save(); c.globalAlpha = 1; c.globalCompositeOperation = "source-over"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = "rgba(255,255,255,.12)"; c.font = '700 64px "Baloo Da 2"';
  c.setTransform(1, 0, 0, 1, 540, 960); c.rotate((-24 * Math.PI) / 180); c.fillText(name, 0, 0);
  c.setTransform(1, 0, 0, 1, 0, 0); c.font = '700 34px "Baloo Da 2"'; const made = `Made with ${name}`, w = c.measureText(made).width + 48; c.fillStyle = "rgba(0,0,0,.6)"; c.beginPath(); c.roundRect(1080 - w - 32, 40, w, 60, 30); c.fill(); c.fillStyle = "rgba(255,255,255,.9)"; c.fillText(made, 1080 - w / 2 - 32, 72); c.restore();
}
