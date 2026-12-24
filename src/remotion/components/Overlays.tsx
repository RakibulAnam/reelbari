import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { LogoMark } from "../brand/LogoMark";
import { FONT_STACK } from "../fonts";
import type { Language, Scene, Theme } from "../schema";
import { SafeCaption } from "../text/Caption";
import { clusterCount } from "../text/graphemes";
import { hexToRgba, isEmphasized } from "../utils";

/** Dark cinematic backdrop behind the transparent WebGL canvas. */
export const Backdrop: React.FC<{ theme: Theme; variant?: "radial" | "studio" | "space" }> = ({ theme, variant = "radial" }) => {
  const frame = useCurrentFrame();
  const shift = Math.sin(frame / 90) * 8;
  const bg =
    variant === "studio"
      ? `radial-gradient(ellipse at 50% ${30 + shift}%, ${hexToRgba(theme.primary, 0.18)} 0%, ${theme.background} 55%, #000 100%)`
      : variant === "space"
        ? `radial-gradient(circle at 50% 50%, ${hexToRgba(theme.secondary, 0.22)} 0%, ${theme.background} 60%), ${theme.background}`
        : `radial-gradient(circle at ${50 + shift}% 35%, ${hexToRgba(theme.primary, 0.22)} 0%, transparent 55%), radial-gradient(circle at ${40 - shift}% 85%, ${hexToRgba(theme.secondary, 0.25)} 0%, transparent 50%), ${theme.background}`;
  return <AbsoluteFill style={{ background: bg }} />;
};

/** Kinetic headline: words rise in with staggered springs; emphasis words get the accent color. */
export const Headline: React.FC<{
  text: string;
  subtext?: string;
  theme: Theme;
  emphasis?: string[];
  top?: string;
  size?: number;
  delay?: number;
}> = ({ text, subtext, theme, emphasis = [], top, size, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const vertical = height > width;
  const fontSize = size ?? (vertical ? 76 : 72);
  const words = text.split(/\s+/).filter(Boolean);
  const subIn = spring({ frame: frame - delay - words.length * 3 - 6, fps, config: { damping: 200 } });
  return (
    <AbsoluteFill
      style={{
        top: top ?? (vertical ? "7%" : "6%"),
        alignItems: "center",
        justifyContent: "flex-start",
        padding: vertical ? "0 70px" : "0 160px",
        fontFamily: FONT_STACK,
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: `0 ${fontSize * 0.28}px`,
          fontSize,
          fontWeight: 700,
          lineHeight: 1.25,
          color: "#fff",
          textAlign: "center",
          textShadow: "0 6px 30px rgba(0,0,0,0.65)",
        }}
      >
        {words.map((w, i) => {
          const s = spring({ frame: frame - delay - i * 3, fps, config: { damping: 14, mass: 0.6 } });
          const hot = isEmphasized(w, emphasis);
          return (
            <span
              key={`${w}-${i}`}
              style={{
                display: "inline-block",
                transform: `translateY(${(1 - s) * 60}px) scale(${0.85 + s * 0.15})`,
                opacity: s,
                color: hot ? theme.accent : "#fff",
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      {subtext ? (
        <div
          style={{
            marginTop: 18,
            fontSize: fontSize * 0.48,
            fontWeight: 400,
            color: "rgba(255,255,255,0.82)",
            textAlign: "center",
            opacity: subIn,
            transform: `translateY(${(1 - subIn) * 20}px)`,
            maxWidth: vertical ? 900 : 1400,
          }}
        >
          {subtext}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

type Word = { text: string; start: number; end: number };

/** Fallback timing when TTS gave no word boundaries: weight words by length across the audio. */
export function estimateWordTimings(text: string, totalSec: number): Word[] {
  const tokens = text.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const weights = tokens.map((t) => t.length + 2);
  const sum = weights.reduce((a, b) => a + b, 0);
  const usable = Math.max(0.5, totalSec - 0.15);
  let cursor = 0.1;
  return tokens.map((t, i) => {
    const d = (weights[i] / sum) * usable;
    const w = { text: t, start: cursor, end: cursor + d };
    cursor += d;
    return w;
  });
}

/**
 * Word-by-word highlighted captions, synced to TTS word boundaries or the audio duration.
 * "dark" and "paper" are the original looks and render exactly as before. "safe" is the research caption spec
 * (two lines, 54–64 px Bangla, inside the platform safe zone; see src/remotion/text/Caption.tsx).
 */
export const Captions: React.FC<{ scene: Scene; theme: Theme; language: Language; durationInFrames: number; variant?: "dark" | "paper" | "safe" }> = ({
  scene,
  theme,
  language,
  durationInFrames,
  variant = "dark",
}) => {
  const paper = variant === "paper";
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  if (!scene.voiceover.trim()) return null;
  if (variant === "safe") {
    const total = scene.audioDurationSec ?? (durationInFrames / fps) * 0.92;
    const timed: Word[] = scene.words && scene.words.length > 0 ? scene.words : estimateWordTimings(scene.voiceover, total);
    return <SafeCaption words={timed} lang={language} accent={theme.accent} />;
  }
  const vertical = height > width;
  const t = frame / fps;
  const totalSec = scene.audioDurationSec ?? (durationInFrames / fps) * 0.92;
  const words: Word[] = scene.words && scene.words.length > 0 ? scene.words : estimateWordTimings(scene.voiceover, totalSec);
  if (words.length === 0) return null;

  // Short-form rule: 1-3 words on screen at a time (the paper style can hold a few more).
  const chunkSize = paper ? 4 : vertical ? 3 : 5;
  // Current word = last word that has started (stays lit through the small gaps between words).
  let current = 0;
  for (let i = 0; i < words.length; i++) if (t >= words[i].start) current = i;
  const chunkStart = Math.floor(current / chunkSize) * chunkSize;
  const chunk = words.slice(chunkStart, chunkStart + chunkSize);
  const chunkAppear = spring({ frame: frame - Math.round(words[chunkStart].start * fps), fps, config: { damping: 18 } });
  const fontSize = vertical ? 64 : 54;

  if (!paper) {
    // Bold white words with a dark outline, no box, centred near 72% of the height.
    return (
      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: vertical ? "128%" : "40%", fontFamily: FONT_STACK, pointerEvents: "none" }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "4px 22px",
            maxWidth: vertical ? 960 : 1500,
            transform: `translateY(-50%) scale(${0.9 + chunkAppear * 0.1})`,
            opacity: chunkAppear,
          }}
        >
          {chunk.map((w, i) => {
            const idx = chunkStart + i;
            const active = idx === current && t >= w.start - 0.05;
            const hot = active || isEmphasized(w.text, scene.emphasis);
            const pop = active ? spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 10, mass: 0.4 } }) : 0;
            return (
              <span
                key={`${idx}-${w.text}`}
                style={{
                  fontSize: vertical ? 78 : 62,
                  fontWeight: 700,
                  lineHeight: 1.25,
                  color: hot ? theme.accent : "#ffffff",
                  WebkitTextStroke: `${vertical ? 10 : 8}px #0b0b0f`,
                  paintOrder: "stroke fill",
                  textShadow: "0 8px 24px rgba(0,0,0,0.55)",
                  transform: `scale(${1 + pop * 0.1})`,
                  display: "inline-block",
                }}
              >
                {w.text}
              </span>
            );
          })}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: vertical ? "15%" : "6%",
        fontFamily: FONT_STACK,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "center",
          gap: "10px 14px",
          maxWidth: vertical ? 940 : 1500,
          padding: "18px 28px",
          borderRadius: 28,
          background: paper ? "#fffdf6" : "rgba(0,0,0,0.55)",
          border: paper ? "5px solid #23201a" : undefined,
          boxShadow: paper ? "8px 8px 0 rgba(35,32,26,.25)" : undefined,
          backdropFilter: paper ? undefined : "blur(8px)",
          transform: `scale(${0.92 + chunkAppear * 0.08}) rotate(${paper ? -1 : 0}deg)`,
          opacity: chunkAppear,
        }}
      >
        {chunk.map((w, i) => {
          const idx = chunkStart + i;
          const active = idx === current && t >= w.start - 0.05;
          const past = idx < current;
          const pop = active ? spring({ frame: frame - Math.round(w.start * fps), fps, config: { damping: 10, mass: 0.4 } }) : 0;
          return (
            <span
              key={`${idx}-${w.text}`}
              style={{
                fontSize,
                fontWeight: 700,
                lineHeight: 1.3,
                padding: "2px 12px",
                borderRadius: 14,
                color: paper ? "#23201a" : active ? "#0a0a0a" : past ? "#ffffff" : "rgba(255,255,255,0.55)",
                opacity: paper && !active && !past ? 0.45 : 1,
                background: active ? (paper ? "#ffd23f" : theme.accent) : "transparent",
                transform: `scale(${1 + pop * 0.08})`,
                display: "inline-block",
              }}
            >
              {w.text}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/** "Made with APP" watermark for free/trial renders: corner badge + faint center mark. */
export const Watermark: React.FC<{ appName: string }> = ({ appName }) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const vertical = height > width;
  const pulse = interpolate(Math.sin(frame / 20), [-1, 1], [0.75, 0.95]);
  return (
    <AbsoluteFill style={{ fontFamily: FONT_STACK, pointerEvents: "none" }}>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
        <div
          style={{
            fontSize: vertical ? 64 : 72,
            fontWeight: 700,
            color: "rgba(255,255,255,0.10)",
            transform: "rotate(-24deg)",
            whiteSpace: "nowrap",
          }}
        >
          {appName}
        </div>
      </AbsoluteFill>
      <div
        style={{
          position: "absolute",
          right: vertical ? 36 : 48,
          top: vertical ? 48 : 36,
          padding: "12px 22px",
          borderRadius: 999,
          background: "rgba(0,0,0,0.6)",
          border: "2px solid rgba(255,255,255,0.25)",
          color: "#fff",
          fontSize: vertical ? 32 : 28,
          fontWeight: 600,
          opacity: pulse,
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <LogoMark size={vertical ? 40 : 34} title="" />
        Made with {appName}
      </div>
    </AbsoluteFill>
  );
};

/** An English line of a new reel (gen 2): its letters are narrower than Bangla ones, and its phrases break elsewhere. Old reels keep their captions as they were. */
export const latinCaption = (text: string, gen?: number | null): boolean => gen === 2 && /[a-z]/i.test(text) && !/[\u0980-\u09ff]/u.test(text);
/** words that lean on the next one: no English phrase ends on them */
const LEANS = /^["“‘'(]*(?:an?|the|of|to|my|your|his|her|its|our|their|this|that|these|those|in|on|at|for|with|from|by|and|or|but|so|as|if|is|are|was|were|be|i|we|he|she|they|i'm|you're|very|no|not|mr\.?|mrs\.?|ms\.?|dr\.?|[$£€]?\d[\d,.:]*)$/iu;
/** About how wide an English caption is, in em, at the caption's weight: capitals are wider. */
export const latinEm = (text: string): number => { const n = clusterCount(text), caps = (text.match(/\p{Lu}/gu) ?? []).length; return n * 0.54 + caps * 0.14; };

/**
 * A line as phrases of 3 to 6 words: broken where the sentence breathes when it can, never leaving one or two words
 * alone (unless the whole line is that short). Returns [first, last] word indexes.
 */
export function captionPhrases(words: readonly { text: string }[], latin = false): [number, number][] {
  const n = words.length, out: [number, number][] = [];
  const stop = (i: number) => (/[।.!?…]+["'”’]*$/u.test(words[i].text) ? 3 : /[,;:—–-]+["'”’]*$/u.test(words[i].text) ? 2 : 0);
  for (let i = 0; i < n; ) {
    const left = n - i;
    if (left <= 6 && !(left === 6 && stop(i + 2))) { out.push([i, n - 1]); break; }
    let best = 4, score = -Infinity;
    for (let k = 3; k <= 6; k++) { const rest = left - k; if (rest > 0 && rest < 3) continue; const v = stop(i + k - 1) * 2 - Math.abs(k - 4.4) * 0.6 - (latin && LEANS.test(words[i + k - 1].text) ? 4 : 0); if (v > score) { score = v; best = k; } }
    out.push([i, i + best - 1]);
    i += best;
  }
  return out;
}

/** the phrase captioned at a moment of the scene, and from when to when it stands there (seconds); null when nothing is said then */
export function phraseSpan(scene: Scene, sec: number, total: number, gen?: number | null): [number, number] | null {
  const text = scene.voiceover.trim(); if (!text) return null; const words: Word[] = scene.words && scene.words.length > 0 ? scene.words : estimateWordTimings(text, scene.audioDurationSec ?? total * 0.9); if (!words.length) return null;
  let current = 0; for (let i = 0; i < words.length; i++) if (sec >= words[i].start) current = i;
  const ps = captionPhrases(words, latinCaption(text, gen)), k = Math.max(0, ps.findIndex(([a, b]) => current >= a && current <= b)); return [k ? words[ps[k][0]].start : 0, ps[k + 1] ? words[ps[k + 1][0]].start : Math.min(total, words[ps[k][1]].end + 0.6)];
}

/** The spoken line a phrase at a time (story style): white with a thick ink outline, the word being said in yellow. */
export const OneWordCaption: React.FC<{ scene: Scene; durationInFrames: number; top?: string; /** the timeline's `gen`: an English line of a new reel is measured as English */ gen?: number | null; /** an art style's own letters (stage/styles/common.tsx WordsLook) */ look?: { color: string; said: string; stroke: string; line?: number; shadow?: string; mark?: string; box?: { paper: string; edge: string } } }> = ({ scene, durationInFrames, top, look, gen }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const vertical = height > width;
  const t = frame / fps;
  // only what is said is captioned: a silent shot's headline is a label for the editor, not words for the viewer
  const text = scene.voiceover.trim();
  if (!text) return null;
  const words: Word[] = scene.words && scene.words.length > 0 ? scene.words : estimateWordTimings(text, scene.audioDurationSec ?? (durationInFrames / fps) * 0.9);
  if (words.length === 0) return null;
  let current = 0;
  for (let i = 0; i < words.length; i++) if (t >= words[i].start) current = i;
  if (t > words[current].end + 0.6) return null;
  const latin = latinCaption(text, gen), phrases = captionPhrases(words, latin), at = phrases.findIndex(([a, b]) => current >= a && current <= b), [a, b] = phrases[Math.max(0, at)];
  const pop = spring({ frame: frame - Math.round(words[a].start * fps), fps, config: { damping: 11, mass: 0.35 } });
  const shown = words.slice(a, b + 1).map((w) => w.text.replace(/।+$/u, ""));
  // one line while it stays easy to read, else two; about 0.78 em to a Bangla cluster, 88% of the width
  const len = clusterCount(shown.join(" ")), one = (width * 0.88) / Math.max(1, latin ? latinEm(shown.join(" ")) : len * 0.78), min = vertical ? 60 : 52, max = vertical ? 92 : 76;
  const size = Math.floor(one >= min ? Math.min(max, one) : Math.min(vertical ? 70 : 60, one * 1.75));
  return (
    <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", top: top ?? (vertical ? "64%" : "68%"), fontFamily: FONT_STACK, pointerEvents: "none" }}>
      <div
        style={{
          fontSize: look?.box ? Math.round(size * 0.88) : size,
          lineHeight: 1.22,
          maxWidth: width * 0.92,
          textAlign: "center",
          textWrap: "balance",
          fontWeight: 700,
          color: look?.color ?? "#ffffff",
          WebkitTextStroke: `${Math.round(size * (look?.line ?? 0.14))}px ${look?.stroke ?? "#1c1020"}`,
          paintOrder: "stroke fill",
          textShadow: look ? look.shadow : "0 6px 0 rgba(0,0,0,.35)",
          transform: `scale(${0.86 + pop * 0.14})`,
          ...(look?.box ? { background: look.box.paper, border: `7px solid ${look.box.edge}`, boxShadow: `9px 9px 0 ${look.box.edge}`, padding: "6px 30px 12px", maxWidth: width * 0.86 } : {}),
          whiteSpace: one >= min ? "nowrap" : "normal",
        }}
      >
        {shown.map((w, i) => <React.Fragment key={i}>{i ? " " : ""}<span style={{ color: a + i === current ? look?.said ?? "#ffd84a" : look?.color ?? "#ffffff", ...(look?.mark && a + i === current ? { background: `linear-gradient(transparent 28%, ${look.mark} 28%, ${look.mark} 84%, transparent 84%)`, borderRadius: "0.3em 0.1em" } : {}) }}>{w}</span></React.Fragment>)}
      </div>
    </AbsoluteFill>
  );
};
