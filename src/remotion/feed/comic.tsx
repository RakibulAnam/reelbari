import React from "react";
import type { SceneTimeline } from "../schema";
import { penOf } from "../edit/pen";
import { FONT_STACK } from "../fonts";
import { localizeDigits } from "../utils";
import type { Lang } from "./chrome";
import type { ComicPlan, SplitPlan } from "./contract";
import { InnerView, type InnerSpec } from "./inner";

/**
 * Comic panels and split screens: the frame cut into pictures of their own.
 *  - A comic page: 2 to 6 panels with gutters (slanted from three panels up), each panel a mini shot with its own
 *    camera, shown one after another in reading order; a narration box, a speech balloon and a sound word per panel.
 *    Only the newest few panels play (`livePanels`); an older one holds the frame it had when it stopped.
 *  - A split screen (A-4 `panels`): two or three places side by side, stacked, or one inset in the other, each in
 *    its own era's grade, merging back into the shot's own picture when the panels say so.
 * The page, ink and lettering follow the reel's art style (edit/pen.ts), so a doodle reel's comic is inked on paper.
 */

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const easeOut = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
const W = 1080, H = 1920;

export type Pt = [number, number];
/** a panel: its four corners, top-left, top-right, bottom-right, bottom-left */
export type Poly = [Pt, Pt, Pt, Pt];

/** rows of panels, top to bottom, for a page of n panels, and each row's share of the height */
const ROWS: Record<number, { cells: number[]; weight: number[] }> = {
  2: { cells: [1, 1], weight: [1, 1] },
  3: { cells: [1, 2], weight: [1.15, 1] },
  4: { cells: [1, 2, 1], weight: [1, 1.1, 0.9] },
  5: { cells: [1, 2, 2], weight: [1.1, 1, 1] },
  6: { cells: [2, 2, 2], weight: [1, 1, 1] },
};

/**
 * The page's panels in reading order. Gutters are `gutter` px; with `slant` the gutters between rows tilt and the
 * one between two panels in a row leans, alternately, as a comic page does. `top` and `bottom` bound the page.
 */
export function comicLayout(n: number, gutter: number, slant: boolean, top = 150, bottom = 1650): Poly[] {
  const spec = ROWS[Math.max(2, Math.min(6, Math.round(n)))];
  const X0 = 40, X1 = W - 40, g = gutter / 2;
  const total = spec.weight.reduce((a, b) => a + b, 0);
  // row boundaries as lines across the page: left and right heights
  const ys: { l: number; r: number }[] = [{ l: top, r: top }];
  let acc = top;
  spec.weight.forEach((w, i) => {
    acc += ((bottom - top) * w) / total;
    const tilt = slant && i < spec.weight.length - 1 ? (i % 2 ? -26 : 26) : 0;
    ys.push(i < spec.weight.length - 1 ? { l: acc + tilt, r: acc - tilt } : { l: bottom, r: bottom });
  });
  const yAt = (ln: { l: number; r: number }, x: number) => ln.l + ((ln.r - ln.l) * (x - X0)) / (X1 - X0);
  const out: Poly[] = [];
  spec.cells.forEach((cells, row) => {
    const tLine = ys[row], bLine = ys[row + 1];
    const tIn = row === 0 ? 0 : g, bIn = row === spec.cells.length - 1 ? 0 : g;
    const T = { l: tLine.l + tIn, r: tLine.r + tIn }, B = { l: bLine.l - bIn, r: bLine.r - bIn };
    const yTop = (T.l + T.r) / 2, yBot = (B.l + B.r) / 2;
    // dividers in this row: lines from (xt, yTop) to (xb, yBot)
    const divs: { xt: number; xb: number }[] = [];
    for (let c = 1; c < cells; c++) {
      const x = X0 + ((X1 - X0) * c) / cells, lean = slant ? (row % 2 ? -34 : 34) : 0;
      divs.push({ xt: x + lean, xb: x - lean });
    }
    const xAt = (d: { xt: number; xb: number }, y: number, off: number) => d.xt + ((d.xb - d.xt) * (y - yTop)) / (yBot - yTop) + off;
    // a corner where a divider (or the page edge) meets a row line
    const corner = (d: { xt: number; xb: number } | null, edge: number, ln: { l: number; r: number }, off: number): Pt => {
      if (!d) return [edge, yAt(ln, edge)];
      let y = (ln.l + ln.r) / 2, x = xAt(d, y, off);
      for (let k = 0; k < 4; k++) { y = yAt(ln, x); x = xAt(d, y, off); }
      return [x, y];
    };
    for (let c = 0; c < cells; c++) {
      const L = c === 0 ? null : divs[c - 1], R = c === cells - 1 ? null : divs[c];
      out.push([corner(L, X0, T, g), corner(R, X1, T, -g), corner(R, X1, B, -g), corner(L, X0, B, g)]);
    }
  });
  return out;
}

export const bboxOf = (p: Poly) => { const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]); const x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }; };

/** when each panel comes in (0..1 of the shot): in reading order over the first three quarters, or all at once */
export function revealTimes(comic: ComicPlan): number[] {
  const n = comic.panels.length;
  return comic.panels.map((p, i) => p.at ?? (comic.reveal === "all" ? 0 : (0.75 * i) / n));
}

/** the page colour of each art style: comics are printed on paper */
const PAGE: Record<string, string> = { flatCartoon: "#fff4dc", notebookDoodle: "#fdf8e6", stickman: "#ffffff", toonWorld: "#f4f1ea" };

export const ComicPage: React.FC<{ comic: ComicPlan; specs: InnerSpec[]; timeline: SceneTimeline; f: number; dur: number; fps: number; lang: Lang; slot0: number; livePanels: number; uid: string }> = ({ comic, specs, timeline, f, dur, slot0, livePanels }) => {
  const pen = penOf(timeline.template);
  const paper = comic.paper ?? PAGE[timeline.template] ?? PAGE.flatCartoon;
  const top = comic.title ? 250 : 150;
  const polys = comicLayout(comic.panels.length, comic.gutter, comic.slant, top, 1650);
  const at = revealTimes(comic).map((t) => Math.round(t * dur));
  const ink = pen.ink, line = Math.max(5, pen.stroke + 4);
  return (
    <div style={{ position: "absolute", inset: 0, background: paper, overflow: "hidden" }}>
      {/* a faint halftone on the page, as printed comics have */}
      <div style={{ position: "absolute", inset: 0, backgroundImage: `radial-gradient(${ink}14 22%, transparent 24%)`, backgroundSize: "16px 16px" }} />
      {comic.title ? (
        <div style={{ position: "absolute", left: 0, right: 0, top: 120, textAlign: "center", fontFamily: pen.font || FONT_STACK, fontWeight: 800, fontSize: 64, color: ink, opacity: easeOut(f / 8) }}>
          <span style={{ background: pen.paper, padding: "6px 30px", border: `${line}px solid ${ink}`, borderRadius: pen.radius }}>{comic.title}</span>
        </div>
      ) : null}
      {comic.panels.map((p, i) => {
        const poly = polys[i], spec = specs[i];
        if (!poly || !spec || f < at[i]) return null;
        const bb = bboxOf(poly);
        const k = easeOut((f - at[i]) / 9);
        const idur = Math.max(2, spec.srcFrames ?? dur);
        // the newest panels play; an older one holds the frame it had when a newer one took its place
        const until = at[i + livePanels];
        const local = until !== undefined && f >= until ? until - at[i] : f - at[i];
        const fi = Math.min(idur - 1, Math.max(0, local));
        const clip = `polygon(${poly.map(([x, y]) => `${(x - bb.x).toFixed(1)}px ${(y - bb.y).toFixed(1)}px`).join(",")})`;
        const fs = clamp(bb.w * 0.045, 26, 44);
        const sfxK = easeOut((f - at[i] - 6) / 7);
        return (
          <div key={i} style={{ position: "absolute", left: bb.x, top: bb.y, width: bb.w, height: bb.h, opacity: k, transform: `translateX(${((1 - k) * 34).toFixed(1)}px) scale(${(0.96 + 0.04 * k).toFixed(4)})`, transformOrigin: "50% 50%" }}>
            <div style={{ position: "absolute", inset: 0, clipPath: clip }}>
              <InnerView timeline={timeline} spec={spec} slot={slot0 + i} frame={fi} dur={idur} w={bb.w} h={bb.h} focus={p.focus} />
            </div>
            <svg width={bb.w} height={bb.h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <polygon points={poly.map(([x, y]) => `${x - bb.x},${y - bb.y}`).join(" ")} fill="none" stroke={ink} strokeWidth={line} strokeLinejoin="round" />
            </svg>
            {p.caption ? (
              <div style={{ position: "absolute", left: Math.max(poly[0][0], poly[3][0]) - bb.x + 14, top: Math.max(poly[0][1], poly[1][1]) - bb.y + 14, maxWidth: bb.w * 0.7, background: "#ffe680", border: `4px solid ${ink}`, padding: "6px 14px", fontFamily: pen.font || FONT_STACK, fontWeight: 700, fontSize: fs, color: ink, lineHeight: 1.25 }}>{p.caption}</div>
            ) : null}
            {p.say ? (
              <div style={{ position: "absolute", right: bb.x + bb.w - Math.min(poly[1][0], poly[2][0]) + 22, top: Math.max(poly[0][1], poly[1][1]) - bb.y + (p.caption ? fs * 2.6 + 28 : 22), maxWidth: bb.w * 0.62, background: "#ffffff", border: `4px solid ${ink}`, borderRadius: 40, padding: "10px 20px", fontFamily: pen.font || FONT_STACK, fontWeight: 700, fontSize: fs * 1.05, color: ink, lineHeight: 1.25 }}>
                {p.say}
                <div style={{ position: "absolute", left: "26%", bottom: -26, width: 0, height: 0, borderLeft: "16px solid transparent", borderRight: "16px solid transparent", borderTop: `28px solid ${ink}` }} />
              </div>
            ) : null}
            {p.sfx && sfxK > 0 ? (
              <div style={{ position: "absolute", right: bb.x + bb.w - Math.min(poly[1][0], poly[2][0]) + 24, bottom: bb.y + bb.h - Math.min(poly[2][1], poly[3][1]) + 18, fontFamily: pen.font || FONT_STACK, fontWeight: 900, fontSize: clamp(bb.w * 0.11, 48, 110), color: pen.accent, WebkitTextStroke: `8px ${ink}`, paintOrder: "stroke fill", transform: `rotate(-9deg) scale(${(0.6 + 0.4 * sfxK).toFixed(3)})`, transformOrigin: "100% 100%", opacity: sfxK }}>{p.sfx}</div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
};

/** the split screen's boxes, by layout (1080 x 1920 px): split_h stacks, split_v sits side by side, pip insets */
export function splitRects(layout: SplitPlan["layout"], n: number): { x: number; y: number; w: number; h: number }[] {
  const g = 10;
  if (layout === "pip") return [{ x: 0, y: 0, w: W, h: H }, { x: W - 440, y: 1010, w: 400, h: 520 }, { x: 40, y: 1010, w: 400, h: 520 }].slice(0, n);
  if (layout === "grid3") return [{ x: 0, y: 0, w: W, h: H / 2 - g / 2 }, { x: 0, y: H / 2 + g / 2, w: W / 2 - g / 2, h: H / 2 - g / 2 }, { x: W / 2 + g / 2, y: H / 2 + g / 2, w: W / 2 - g / 2, h: H / 2 - g / 2 }].slice(0, n);
  if (layout === "split_v") return Array.from({ length: n }, (_, i) => ({ x: i * (W / n) + (i ? g / 2 : 0), y: 0, w: W / n - (n > 1 ? g / 2 : 0), h: H }));
  return Array.from({ length: n }, (_, i) => ({ x: 0, y: i * (H / n) + (i ? g / 2 : 0), w: W, h: H / n - (n > 1 ? g / 2 : 0) }));
}

export const SplitPanels: React.FC<{ split: SplitPlan; specs: InnerSpec[]; timeline: SceneTimeline; f: number; dur: number; lang: Lang; slot0: number; children?: React.ReactNode }> = ({ split, specs, timeline, f, dur, lang, slot0, children }) => {
  const pen = penOf(timeline.template);
  const rects = splitRects(split.layout, split.items.length);
  const m0 = split.merge ? split.merge.t * dur : Infinity;
  const m = split.merge ? easeOut((f - m0) / 14) : 0;
  const style = split.merge?.style ?? "dissolve";
  return (
    <div style={{ position: "absolute", inset: 0, background: pen.ink, overflow: "hidden" }}>
      {/* the shot's own picture comes through as the panels merge back into it */}
      {m > 0 ? <div style={{ position: "absolute", inset: 0 }}>{children}</div> : null}
      {m < 1 ? split.items.map((it, i) => {
        const r = rects[i], spec = specs[i];
        if (!r || !spec) return null;
        const idur = Math.max(2, spec.srcFrames ?? dur);
        const away = style === "slide" ? { transform: `translate${r.w >= W - 1 ? "Y" : "X"}(${((i % 2 ? 1 : -1) * m * (r.w >= W - 1 ? r.h : r.w)).toFixed(1)}px)` } : style === "wipe" ? { clipPath: `inset(0 ${(m * 100).toFixed(2)}% 0 0)` } : { opacity: 1 - m };
        const inset = split.layout === "pip" && i > 0;
        return (
          <div key={i} style={{ position: "absolute", left: r.x, top: r.y, width: r.w, height: r.h, overflow: "hidden", border: inset ? `8px solid ${pen.paper}` : undefined, borderRadius: inset ? pen.radius : 0, boxShadow: inset ? "0 12px 30px rgba(0,0,0,0.4)" : undefined, ...away }}>
            <InnerView timeline={timeline} spec={spec} slot={slot0 + i} frame={Math.min(idur - 1, f)} dur={idur} w={r.w} h={r.h} filter={it.filter} />
            {/* an era is an English id ("village"): a Bangla reel shows a panel's year, never the id */}
            {it.label && (lang !== "bn" || !/^[\x00-\x7f]+$/.test(it.label) || /^\d{3,4}$/.test(it.label)) ? <div style={{ position: "absolute", left: 24, top: inset ? 16 : r.y === 0 ? 150 : 24, background: pen.paper, color: pen.ink, fontFamily: pen.font || FONT_STACK, fontWeight: 800, fontSize: inset ? 34 : 46, padding: "4px 18px", borderRadius: pen.radius, border: pen.stroke ? `${pen.stroke}px solid ${pen.ink}` : undefined }}>{localizeDigits(it.label, lang)}</div> : null}
          </div>
        );
      }) : null}
    </div>
  );
};
