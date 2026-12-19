import React from "react";
import type { SceneTimeline } from "../schema";
import { FONT_STACK } from "../fonts";
import { StaticNoise, type Lang } from "./chrome";
import type { GridPlan } from "./contract";
import { InnerView, type InnerSpec } from "./inner";

/**
 * A CCTV console: 2x2 or 3x3 camera tiles, each a corner camera on a shot or a place, in a security camera's own
 * picture (greenish grey, scanlines, a dark edge), with its camera label and a ticking timestamp. The cameras record
 * at a low frame rate, so the picture steps; one tile may lose its signal; a red box may mark movement.
 * Only a few tiles play live (`liveMax`): the ones with people in them first. The rest are held stills.
 * The console is made up for Reelbari, no real security product's screen is copied.
 */

/** a security camera's picture: grey with a green cast, hard contrast */
export const CCTV_FILTER = "grayscale(0.85) sepia(0.3) hue-rotate(55deg) saturate(1.5) contrast(1.18) brightness(0.92)";
const MONO = `ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace`;
const pad2 = (n: number) => String(Math.floor(n)).padStart(2, "0");
/** HH:MM:SS from seconds after midnight */
export const clockText = (s: number) => { const t = ((Math.floor(s) % 86400) + 86400) % 86400; return `${pad2(t / 3600)}:${pad2((t % 3600) / 60)}:${pad2(t % 60)}`; };

/** which tiles play live: the ones marked live, then those with people in them, up to `liveMax` */
export function liveTiles(grid: GridPlan, specs: InnerSpec[], liveMax: number): Set<number> {
  const score = (i: number) => (grid.tiles[i].live ? 2 : 0) + (Object.keys(specs[i]?.shot.actors ?? {}).length ? 1 : 0);
  return new Set(grid.tiles.map((_, i) => i).sort((a, b) => score(b) - score(a) || a - b).slice(0, Math.max(0, liveMax)));
}

/** the tiles' rects in a w x h box under a header */
export function gridRects(cols: 2 | 3, n: number, w: number, h: number, header: number, gap: number) {
  const rows = Math.max(1, Math.ceil(n / cols));
  const tw = (w - gap * (cols + 1)) / cols, th = (h - header - gap * (rows + 1)) / rows;
  return Array.from({ length: n }, (_, i) => ({ x: gap + (i % cols) * (tw + gap), y: header + gap + Math.floor(i / cols) * (th + gap), w: tw, h: th }));
}

export const CctvGrid: React.FC<{ grid: GridPlan; specs: InnerSpec[]; timeline: SceneTimeline; w: number; h: number; f: number; dur: number; fps: number; lang: Lang; slot0: number; liveMax: number; uid: string }> = ({ grid, specs, timeline, w, h, f, dur, fps, lang, slot0, liveMax, uid }) => {
  const tall = h > w * 1.2;
  const u = Math.min(w, tall ? 1080 : h * 1.9) / 1080;
  const header = (tall ? 150 : 64) * u, gap = 8 * u;
  // in a tall frame the console sits in the middle band, clear of a reel app's buttons
  const area = tall ? { y: h * 0.06, h: h * 0.8 } : { y: 0, h };
  const rects = gridRects(grid.cols, grid.tiles.length, w, area.h, header, gap);
  const live = liveTiles(grid, specs, liveMax);
  // the cameras record at grid.fps: the picture steps to every n-th frame (and a still tile never re-draws)
  const step = Math.max(1, Math.round(fps / grid.fps));
  const fStep = Math.floor(f / step) * step;
  const now = grid.clock + f / fps;
  const rec = 0.55 + 0.45 * Math.cos(f / 12);
  const title = grid.title ?? (lang === "bn" ? "নিরাপত্তা ক্যামেরা" : "SECURITY CAMERAS");
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: w, height: h, background: "#0a0d10", overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 0, top: area.y, width: w, height: area.h }}>
        <div style={{ position: "absolute", left: gap * 2, right: gap * 2, top: 0, height: header, display: "flex", alignItems: "center", justifyContent: "space-between", color: "#cfe8d4", fontFamily: FONT_STACK, fontWeight: 700, fontSize: (tall ? 44 : 30) * u }}>
          <span>{title}</span>
          <span style={{ display: "flex", alignItems: "center", gap: 12 * u, fontFamily: MONO, fontSize: (tall ? 34 : 24) * u }}>
            <span style={{ width: 20 * u, height: 20 * u, borderRadius: "50%", background: "#ff3b3b", opacity: rec, display: "inline-block" }} />REC {clockText(now)}
          </span>
        </div>
        {grid.tiles.map((t, i) => {
          const r = rects[i], spec = specs[i];
          if (!r || !spec) return null;
          const idur = spec.srcFrames ?? dur;
          const fi = live.has(i) ? Math.min(idur - 1, fStep) : Math.round(idur * 0.35);
          const lost = t.static !== undefined && f >= t.static * dur ? Math.min(1, (f - t.static * dur) / 6) : 0;
          const mo = t.motion && f >= t.motion[0] * dur && f <= t.motion[1] * dur ? 0.6 + 0.4 * Math.cos(f / 8) : 0;
          const fs = Math.max(10, r.w * 0.052);
          return (
            <div key={i} style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, overflow: "hidden", background: "#000", border: `${Math.max(1, 2 * u)}px solid #263238` }}>
              {lost < 1 ? <InnerView timeline={timeline} spec={spec} slot={slot0 + i} frame={fi} dur={idur} w={r.w} h={r.h} filter={CCTV_FILTER} /> : null}
              {/* scanlines and the dark edge of a cheap lens */}
              <div style={{ position: "absolute", inset: 0, background: "repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 5px)" }} />
              <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.55) 100%)" }} />
              {mo > 0 ? <div style={{ position: "absolute", left: r.w * 0.28, top: r.h * 0.3, width: r.w * 0.44, height: r.h * 0.6, border: `${Math.max(2, 4 * u)}px solid #ff3030`, opacity: mo }} /> : null}
              {lost > 0 ? <StaticNoise w={r.w} h={r.h} f={f} uid={`${uid}t${i}`} lang={lang} k={lost} /> : null}
              <div style={{ position: "absolute", left: fs * 0.6, top: fs * 0.5, fontFamily: MONO, fontWeight: 700, fontSize: fs, color: "#f2f2f2", textShadow: "0 1px 2px #000" }}>{t.label}</div>
              <div style={{ position: "absolute", left: fs * 0.6, bottom: fs * 0.5, fontFamily: MONO, fontSize: fs * 0.82, color: "#f2f2f2", textShadow: "0 1px 2px #000" }}>{grid.date} {clockText(now)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
