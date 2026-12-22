/**
 * Kinetic type (MASTER §1.9.5, A-5): words animated to the speech. A <g> for any 1080×1920 SVG (the 2D stage's
 * overlay, a title card, the contact sheet), driven by seconds so the caller passes its own clock.
 *
 * Shaping: a resting word is one <text> (exactly what the browser's shaper makes of it). A word typing on shows a
 * prefix of whole grapheme clusters; a word whose letters move (letter units, the particle exit) draws each cluster
 * as its own <text> in the box the layout measured for it. A Bangla cluster is a shaping unit, so no conjunct,
 * reph or vowel sign is ever cut (T5, T7).
 *
 * Counts as one overlay and no curves (the contract's budget). Never draw sacred text with it (rule 31): the
 * Director's validator never asks for it, and this component draws whatever it is given.
 */
import React, { useEffect, useId, useMemo, useState } from "react";
import { useDelayRender } from "remotion";
import { FONTS, fontStack, waitForFonts, type FontKey } from "../fonts";
import { clusterPrefix, graphemes } from "../text/graphemes";
import { letterFlight } from "../text/LetterParticles";
import { layoutText, type TextLayout } from "../text/measure";
import { readEntrance, readExit, unitLook, type UnitLook } from "./look";
import { PER_PAGE, placePage, readLayout, type Box, type Placed } from "./place";
import { kineticTiming, pageAt, type KTiming, type WordTime } from "./timing";

export type KineticTrack = { unit?: unknown; layout?: unknown; entrance?: unknown; emphasis?: unknown; exit?: unknown };

export type KineticTypeProps = {
  text: string;
  /** spoken word times on the same clock as `sec` (the voice's timings, a lyric's, a flow's) */
  words?: WordTime[];
  /** the shot's type track (contract TypeTrack, or looser) */
  track?: KineticTrack;
  /** seconds now */
  sec: number;
  /** with no word times: when the text starts and ends being spoken */
  start?: number;
  end?: number;
  /** when the shot ends (the last page leaves before it) */
  shotEnd?: number;
  /** where the type lives (default: the middle of a 1080×1920 frame) */
  box?: Box;
  /** boxes of named surfaces for on:<surface> layouts */
  surfaces?: Record<string, Box>;
  font?: FontKey;
  size?: number;
  weight?: number;
  fill?: string;
  accent?: string;
  /** an outline under the letters, so type reads over any picture */
  stroke?: string;
  strokeWidth?: number;
  /** song beats in seconds (for emphasis "beat") */
  beats?: number[];
  /** extra stressed word indices */
  stress?: number[];
  seed?: number;
};

const DEFAULT_BOX: Box = { x: 90, y: 560, w: 900, h: 800 };

type WordGeo = { w: number; layout: TextLayout };

/**
 * True once the font's files are loaded. Words are measured only then: document.fonts.check() answers "yes" for a
 * family whose faces are not registered yet, so asking it first would measure with the fallback font and the real
 * (wider or narrower) letters would then overlap. Holds the render (delayRender) until the font is in.
 */
function useFontReady(key: FontKey): boolean {
  const [ready, setReady] = useState(() => typeof document === "undefined");
  const { delayRender, continueRender } = useDelayRender();
  const [handle] = useState(() => (typeof document === "undefined" ? null : delayRender(`kinetic type font: ${key}`)));
  useEffect(() => {
    let live = true;
    waitForFonts([key])
      .catch(() => undefined)
      .then(() => {
        if (live) setReady(true);
      });
    return () => {
      live = false;
    };
  }, [key]);
  // let go once the words are laid out with it, or when they go away before that
  useEffect(() => { if (ready && handle !== null) continueRender(handle); }, [ready, handle, continueRender]);
  useEffect(() => () => { if (handle !== null) continueRender(handle); }, [handle, continueRender]);
  return ready;
}

export const KineticType: React.FC<KineticTypeProps> = ({
  text, words, track, sec, start, end, shotEnd, box = DEFAULT_BOX, surfaces, font = "anek", size = 84, weight = 700,
  fill = "#ffffff", accent = "#ffd23f", stroke = "#14121c", strokeWidth, beats, stress, seed = 0,
}) => {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const layout = readLayout(track?.layout);
  const entrance = readEntrance(track?.entrance);
  const exit = readExit(track?.exit);
  const emphasis: "stress" | "beat" | undefined = track?.emphasis === "stress" ? "stress" : track?.emphasis === "beat" ? "beat" : undefined;
  const unit = track?.unit === "grapheme_cluster" ? "grapheme_cluster" : "word";
  const fontKey: FontKey = font in FONTS ? font : "anek";
  const style = useMemo(() => ({ font: fontKey, size, weight }), [fontKey, size, weight]);
  // waits for the font (delayRender) and measures once it is in
  const ready = useFontReady(fontKey);

  const timing: KTiming = useMemo(
    () => kineticTiming(text, { words, start, end, shotEnd, unit, perPage: PER_PAGE[layout.kind], stress }),
    [text, words, start, end, shotEnd, unit, layout.kind, stress],
  );
  const geo: WordGeo[] = useMemo(
    // before the font is in, a rough estimate (never the shared width cache, which would keep the fallback's widths)
    () => timing.words.map((w) => { const l = ready ? layoutText(w.text, style) : layoutText(w.text, style, undefined, (s) => graphemes(s).length * size * 0.62); return { w: Math.max(l.width, size * 0.3), layout: l }; }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [timing, style, ready],
  );
  const area = layout.kind === "on" && layout.surface && surfaces?.[layout.surface] ? surfaces[layout.surface] : box;

  const p = pageAt(timing, sec);
  if (p < 0) return null;
  const page = timing.pages[p];
  const pageWords = timing.words.slice(page.wFrom, page.wTo);
  const { placed } = placePage(pageWords.map((w, k) => ({ w: geo[page.wFrom + k].w, stress: emphasis === "stress" && w.stress })), layout, area, size, { phase: layout.kind === "orbit" ? sec * 0.22 : 0 });
  const karaoke = layout.kind === "karaoke";
  const sw = strokeWidth ?? size * 0.12;
  const outline = stroke && sw > 0 ? { stroke, strokeWidth: sw, strokeLinejoin: "round" as const, paintOrder: "stroke" as const } : {};
  const family = fontStack(fontKey);

  const drawWord = (wi: number, pl: Placed, look: UnitLook, key: string, clusterRange?: [number, number], clusterLooks?: UnitLook[]) => {
    const g = geo[wi];
    const f = pl.size / size;
    const w = g.w * f;
    const mid = pl.size * 0.35;
    const tf = `translate(${(pl.cx + look.dx).toFixed(1)} ${(pl.y + look.dy - mid).toFixed(1)}) rotate(${(pl.rot + look.rot).toFixed(2)}) scale(${(pl.scale * look.scale).toFixed(3)}) translate(0 ${mid.toFixed(1)})`;
    const font = { fontFamily: family, fontSize: pl.size, fontWeight: weight } as const;
    const color = look.accent ? accent : fill;
    const word = timing.words[wi];
    const ink = g.layout.clusters.filter((c) => !c.space);
    // letters drawn apart: a particle exit, or letter units each with their own look
    if (look.flight !== undefined || clusterLooks) {
      return (
        <g key={key} transform={tf} opacity={look.flight !== undefined ? 1 : look.opacity}>
          {ink.map((c, ci) => {
            if (clusterRange && (ci < clusterRange[0] || ci >= clusterRange[1])) return null;
            const cl = clusterLooks?.[ci];
            const fl = look.flight !== undefined ? letterFlight(ci, ink.length, look.flight, pl.size, seed + wi * 31, "up") : { dx: 0, dy: 0, rot: 0, scale: 1, opacity: 1 };
            const x = (c.x + c.w / 2) * f - w / 2 + fl.dx + (cl?.dx ?? 0);
            const y = fl.dy + (cl?.dy ?? 0);
            const op = fl.opacity * (cl ? cl.opacity : 1);
            if (op <= 0.002) return null;
            return (
              <g key={ci} transform={`translate(${x.toFixed(1)} ${(y - mid).toFixed(1)}) rotate(${(fl.rot + (cl?.rot ?? 0)).toFixed(1)}) scale(${(fl.scale * (cl?.scale ?? 1)).toFixed(3)}) translate(0 ${mid.toFixed(1)})`} opacity={op}>
                <text x={0} y={0} textAnchor="middle" fill={cl?.accent || look.accent ? accent : fill} {...font} {...outline}>{c.g}</text>
              </g>
            );
          })}
        </g>
      );
    }
    const shown = Number.isFinite(look.reveal) ? clusterPrefix(word.text, look.reveal) : word.text;
    if (karaoke) {
      const id = `${uid}k${wi}`;
      return (
        <g key={key} transform={tf} opacity={look.opacity}>
          <defs><clipPath id={id}><rect x={-w / 2 - sw} y={-pl.size * 1.3} width={(w + sw * 2) * look.fill} height={pl.size * 2} /></clipPath></defs>
          <text x={-w / 2} y={0} fill={fill} xmlSpace="preserve" {...font} {...outline}>{word.text}</text>
          <text x={-w / 2} y={0} fill={accent} xmlSpace="preserve" clipPath={`url(#${id})`} {...font}>{word.text}</text>
        </g>
      );
    }
    return (
      <g key={key} transform={tf} opacity={look.opacity}>
        <text x={-w / 2} y={0} fill={color} xmlSpace="preserve" style={{ whiteSpace: "pre" }} {...font} {...outline}>{shown}</text>
      </g>
    );
  };

  const nodes: React.ReactNode[] = [];
  pageWords.forEach((w, k) => {
    const wi = page.wFrom + k;
    const pl = placed[k];
    const opts = { entrance, exit, emphasis, size: pl.size, beats, karaoke, allAtOnce: karaoke };
    if (unit === "word") {
      const u = timing.units.find((x) => x.word === wi);
      if (!u) return;
      const look = unitLook(u, page, sec, opts);
      if (look.opacity <= 0.002 && look.flight === undefined) return;
      nodes.push(drawWord(wi, pl, look, `w${wi}`));
    } else {
      // letter units: the word's frame stays still; each cluster enters on its own
      const us = timing.units.filter((x) => x.word === wi);
      const looks = us.map((u) => unitLook(u, page, sec, opts));
      const wordLook: UnitLook = { opacity: 1, dx: 0, dy: 0, rot: 0, scale: 1, reveal: Infinity, accent: emphasis === "stress" && w.stress, fill: 0, ...(sec >= page.t1 && exit === "particles" ? { flight: looks[0]?.flight } : {}) };
      if (sec >= page.t1 && exit !== "particles") { wordLook.opacity = looks[0]?.opacity ?? 1; wordLook.dy = looks[0]?.dy ?? 0; wordLook.rot = looks[0]?.rot ?? 0; }
      nodes.push(drawWord(wi, pl, wordLook, `w${wi}`, undefined, sec >= page.t1 ? undefined : looks.map((l) => ({ ...l, dx: l.dx * 0.25, dy: l.dy, rot: l.rot }))));
    }
  });

  // a song line: the next line waits small under the current one
  if ((layout.kind === "lyric" || layout.kind === "karaoke") && timing.pages[p + 1]) {
    const nx = timing.pages[p + 1];
    const ahead = nx.t0 - sec;
    if (ahead < 4 && ahead > 0) {
      const line = timing.words.slice(nx.wFrom, nx.wTo).map((w) => w.text).join(" ");
      const y = (placed[0]?.y ?? area.y + area.h / 2) + size * 1.35;
      nodes.push(
        <text key="next" x={area.x + area.w / 2} y={y} textAnchor="middle" fill={fill} opacity={0.55 * Math.min(1, (4 - ahead) / 0.5)} fontFamily={family} fontSize={size * 0.55} fontWeight={weight} {...outline} strokeWidth={sw * 0.6}>{line}</text>,
      );
    }
  }
  return <g data-kinetic-page={p}>{nodes}</g>;
};
