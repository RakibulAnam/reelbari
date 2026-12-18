/**
 * Grapheme-safe write-on text (MASTER §2.9, research 09 §4.5).
 *
 * The text is split into grapheme clusters and every cluster is drawn whole; a cluster is revealed by a soft mask
 * that sweeps across its own box, so a conjunct, reph or pre-base vowel sign is never cut into pieces in the string
 * itself. Chromium shapes neighbouring inline spans of the same font as one run, so the fully revealed line is
 * glyph-for-glyph the same as plain text (the shaping fixture checks the widths match).
 *
 * Modes:
 * - "type":  each cluster pops in whole (typewriter, word by word chat bubbles).
 * - "mask":  each cluster is wiped in left to right by a gradient mask (pen or brush write-on).
 * - "chalk": like "mask" with a small wobble in the wipe edge and a dusty fade (chalkboard).
 */
import React from "react";
import { graphemes } from "./graphemes";

export type WriteOnMode = "type" | "mask" | "chalk";

/** Seconds per word for a readable write (T8: at least 0.4 s a word). */
export const WRITE_SEC_PER_WORD = 0.4;

/**
 * How many clusters are visible at progress p (0..1), as a whole number plus the fraction of the next one.
 * Spaces are revealed instantly so the pen does not pause on them.
 */
export function revealCount(clusters: string[], progress: unknown): { whole: number; part: number } {
  const n = clusters.length;
  const p = typeof progress === "number" && Number.isFinite(progress) ? Math.max(0, Math.min(1, progress)) : 1;
  if (n === 0) return { whole: 0, part: 0 };
  const inked = clusters.filter((c) => c.trim() !== "").length || 1;
  let budget = p * inked;
  let whole = 0;
  while (whole < n) {
    if (clusters[whole].trim() === "") {
      whole++;
      continue;
    }
    if (budget >= 1) {
      budget -= 1;
      whole++;
    } else break;
  }
  return { whole, part: whole < n ? budget : 0 };
}

/** Progress for a write that starts at `startSec` and runs at a readable pace (or for `durSec` if given). */
export function writeProgress(t: number, startSec: number, text: unknown, durSec?: number): number {
  const words = typeof text === "string" ? text.split(/\s+/u).filter(Boolean).length : 0;
  const d = typeof durSec === "number" && durSec > 0 ? durSec : Math.max(0.4, words * WRITE_SEC_PER_WORD);
  if (!Number.isFinite(t)) return 1;
  return Math.max(0, Math.min(1, (t - startSec) / d));
}

/** Deterministic small wobble for the chalk edge: no Math.random, so every render of a frame is identical. */
function wobble(i: number): number {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export const WriteOn: React.FC<{
  text: string;
  /** 0..1; 1 shows the whole text. */
  progress: number;
  mode?: WriteOnMode;
  style?: React.CSSProperties;
  /** Per-cluster style hook, e.g. to colour the cluster under the pen. */
  clusterStyle?: (index: number, state: "done" | "pen" | "hidden") => React.CSSProperties | undefined;
}> = ({ text, progress, mode = "mask", style, clusterStyle }) => {
  const clusters = graphemes(text);
  const { whole, part } = revealCount(clusters, progress);
  return (
    <span style={{ whiteSpace: "pre-wrap", ...style }}>
      {clusters.map((c, i) => {
        const state: "done" | "pen" | "hidden" = i < whole ? "done" : i === whole && part > 0 ? "pen" : "hidden";
        const extra = clusterStyle?.(i, state);
        if (state === "done") return <span key={i} style={extra}>{c}</span>;
        // Hidden clusters stay in the layout (invisible), so the line never reflows while it is written.
        if (state === "hidden" || mode === "type") return <span key={i} style={{ visibility: "hidden", ...extra }}>{c}</span>;
        const edge = mode === "chalk" ? 18 + wobble(i) * 8 : 22;
        const at = Math.round(part * (100 + edge)) - edge;
        const mask = `linear-gradient(90deg, #000 ${at}%, transparent ${at + edge}%)`;
        return (
          <span
            key={i}
            style={{
              WebkitMaskImage: mask,
              maskImage: mask,
              opacity: mode === "chalk" ? 0.75 + part * 0.25 : 1,
              ...extra,
            }}
          >
            {c}
          </span>
        );
      })}
    </span>
  );
};
