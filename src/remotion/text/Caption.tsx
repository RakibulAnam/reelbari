/**
 * The safe-zone caption (research 09 §4.3): up to two lines, Hind Siliguri 600 at 54–64 px for Bangla, inside the
 * 62–80% band and left of the platform button rail, white with a dark outline (or a dark pill), the spoken word lit
 * whole. Words come from TTS word timings; pages break at sentence ends, long pauses or a third line.
 *
 * This is opt-in (Captions variant "safe", or used directly): the older caption styles in components/Overlays.tsx
 * are unchanged, so existing reels render as before.
 */
import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { fontStack, type FontKey } from "../fonts";
import { captionLang, captionSpec, fitFontSize, pageAt, pageWords, type TimedWord } from "./layout";

export type SafeCaptionLook = "stroke" | "pill";

export const SafeCaption: React.FC<{
  words: TimedWord[];
  /** Language hint; any Bangla letter in the words wins. */
  lang?: "bn" | "en";
  accent?: string;
  look?: SafeCaptionLook;
  font?: FontKey;
  /** Seconds added to the frame clock (for captions inside an offset Sequence). */
  offsetSec?: number;
}> = ({ words, lang, accent = "#ffd23f", look = "stroke", font = "hind", offsetSec = 0 }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const offset = Number.isFinite(offsetSec) ? offsetSec : 0;
  const t = frame / fps + offset;
  const all = Array.isArray(words) ? words.map((w) => w?.text ?? "").join(" ") : "";
  const spec = captionSpec(captionLang(all, lang), width, height);
  const { words: list, pages } = pageWords(words, spec);
  const page = pageAt(pages, t);
  if (!page) return null;
  // Hide a page once its last word has been heard for a while, so captions do not linger over silence.
  if (t > page.end + 1.2) return null;
  const lines = page.lines.map((ix) => ix.map((i) => list[i].text).join(" "));
  const size = fitFontSize(lines, spec);
  let current = page.from;
  for (let i = page.from; i < page.to; i++) if (t >= list[i].start) current = i;
  const appear = spring({ frame: frame - Math.round((page.start - offset) * fps), fps, config: { damping: 18 } });
  const pill = look === "pill";
  return (
    <AbsoluteFill style={{ pointerEvents: "none", fontFamily: fontStack(font) }}>
      <div
        style={{
          position: "absolute",
          left: spec.safe.left,
          width: spec.safe.width,
          top: spec.safe.top,
          height: spec.safe.height,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            maxWidth: spec.safe.width,
            padding: pill ? `${Math.round(size * 0.2)}px ${Math.round(size * 0.45)}px` : 0,
            borderRadius: pill ? Math.round(size * 0.4) : 0,
            background: pill ? "rgba(0,0,0,0.6)" : "transparent",
            opacity: appear,
            transform: `scale(${0.94 + appear * 0.06})`,
            textAlign: "center",
          }}
        >
          {page.lines.map((ix, li) => (
            <div key={li} style={{ fontSize: size, fontWeight: spec.fontWeight, lineHeight: spec.lineHeight, whiteSpace: "nowrap" }}>
              {ix.map((i, k) => {
                const active = i === current && t >= list[i].start - 0.05;
                return (
                  <React.Fragment key={i}>
                    {k > 0 ? " " : null}
                    {/* A whole word is one span: a highlight never splits a conjunct. */}
                    <span
                      style={{
                        color: active ? accent : "#ffffff",
                        WebkitTextStroke: pill ? undefined : `${spec.stroke}px #0b0b0f`,
                        paintOrder: "stroke fill",
                        textShadow: pill ? undefined : "0 4px 14px rgba(0,0,0,0.55)",
                      }}
                    >
                      {list[i].text}
                    </span>
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
