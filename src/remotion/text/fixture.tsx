/**
 * The Bangla shaping fixture (MASTER §3.5 T5): one still per font showing the hard cases (conjuncts, reph, pre-base
 * vowel signs, Bangla digits) on every surface we draw text on: DOM, SVG <text>, Canvas 2D, and the write-on
 * animator fully and half revealed. scripts/check-text.ts renders it with renderStill and compares the PNGs with
 * stored references; the measurements this page logs (prefixed TEXTCHECK) are checked as well, so a font that fails
 * to load or a shaper that stops forming conjuncts is caught even before any reference exists.
 *
 * It has its own entry point (fixture-entry.ts), so it is not part of the app's composition list.
 */
import React, { useEffect, useRef, useState } from "react";
import { AbsoluteFill, Composition, continueRender, delayRender } from "remotion";
import { FONTS, fontStack, waitForFonts, type FontKey } from "../fonts";
import { graphemes } from "./graphemes";
import { drawCanvasText } from "./surface";
import { WriteOn } from "./WriteOn";

export const SHAPING_TEXT = "ক্ষ্ম, র্ক, ন্ত্র, কি, কে, কৈ, শ্রী, ১২৩";
/** Pairs that must differ in width when the font shapes: the conjunct form, and the same letters with a visible hasanta. */
export const SHAPING_PAIRS: [string, string][] = [
  ["ক্ষ", "ক্‌ষ"],
  ["র্ক", "র্‌ক"],
  ["ন্ত্র", "ন্‌ত্‌র"],
];
/** Running text for measuring the average advance a cluster (caption layout calibration). */
const BN_SAMPLE = "আমার সোনার বাংলা, আমি তোমায় ভালোবাসি। বিজ্ঞান আর স্বপ্ন নিয়ে রাষ্ট্রের পথে।";
const EN_SAMPLE = "Rahim went to the market and found the fish too dear, so he came home empty handed.";
export const FIXTURE_W = 1080;
export const FIXTURE_H = 1200;
const SIZE = 60;
const WEIGHT = 600;

const TextShaping: React.FC<{ font: FontKey }> = ({ font }) => {
  const key: FontKey = font in FONTS ? font : "hind";
  const family = FONTS[key].family;
  const stack = fontStack(key);
  const [handle] = useState(() => delayRender(`shaping fixture ${key}`));
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const plain = useRef<HTMLSpanElement>(null);
  const written = useRef<HTMLSpanElement>(null);
  const probe = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let live = true;
    waitForFonts([key]).then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [key]);

  useEffect(() => {
    if (!ready) return;
    // Draw the canvas row, then measure, then let the frame be captured.
    const c = canvas.current?.getContext("2d");
    if (c) {
      c.clearRect(0, 0, FIXTURE_W, 120);
      c.fillStyle = "#111111";
      drawCanvasText(c, SHAPING_TEXT, { x: 0, y: 0, w: FIXTURE_W - 80, h: 120 }, { size: SIZE, weight: WEIGHT, family: stack, maxLines: 1 });
    }
    const width = (s: string) => {
      const el = probe.current;
      if (!el) return 0;
      el.textContent = s;
      return el.getBoundingClientRect().width;
    };
    const report = {
      font: key,
      family,
      loaded: document.fonts.check(`${WEIGHT} ${SIZE}px "${family}"`, SHAPING_TEXT),
      pairs: SHAPING_PAIRS.map(([a, b]) => ({ a, b, wa: width(a), wb: width(b) })),
      plainWidth: plain.current?.getBoundingClientRect().width ?? 0,
      writtenWidth: written.current?.getBoundingClientRect().width ?? 0,
      clusters: graphemes(SHAPING_TEXT),
      emPerCluster: width(BN_SAMPLE) / graphemes(BN_SAMPLE).length / SIZE,
      emPerLatin: width(EN_SAMPLE) / graphemes(EN_SAMPLE).length / SIZE,
    };
    if (probe.current) probe.current.textContent = "";
    console.log(`TEXTCHECK ${JSON.stringify(report)}`);
    continueRender(handle);
  }, [ready, key, family, stack, handle]);

  const row: React.CSSProperties = { fontFamily: stack, fontSize: SIZE, fontWeight: WEIGHT, lineHeight: 1.5, color: "#111111", whiteSpace: "nowrap" };
  const label: React.CSSProperties = { fontFamily: "monospace", fontSize: 22, color: "#666666", marginTop: 18 };
  return (
    <AbsoluteFill style={{ background: "#ffffff", padding: 40 }}>
      <div style={label}>{family} · DOM</div>
      <div style={row}>
        <span ref={plain}>{SHAPING_TEXT}</span>
      </div>
      <div style={label}>SVG text</div>
      <svg width={FIXTURE_W - 80} height={100}>
        <text x={0} y={70} fontFamily={stack} fontSize={SIZE} fontWeight={WEIGHT} fill="#111111">
          {SHAPING_TEXT}
        </text>
      </svg>
      <div style={label}>Canvas 2D (texture path)</div>
      <canvas ref={canvas} width={FIXTURE_W - 80} height={120} style={{ width: FIXTURE_W - 80, height: 120 }} />
      <div style={label}>write-on, full</div>
      <div style={row}>
        <span ref={written}>
          <WriteOn text={SHAPING_TEXT} progress={1} mode="mask" />
        </span>
      </div>
      <div style={label}>write-on, half (mask)</div>
      <div style={row}>
        <WriteOn text={SHAPING_TEXT} progress={0.5} mode="mask" />
      </div>
      <div style={label}>write-on, half (chalk)</div>
      <div style={{ ...row, color: "#2f6f4f" }}>
        <WriteOn text={SHAPING_TEXT} progress={0.62} mode="chalk" />
      </div>
      {/* Off-screen probe for width measurements. */}
      <span ref={probe} style={{ ...row, position: "absolute", left: -5000, top: 0 }} />
    </AbsoluteFill>
  );
};

export const TextFixtureRoot: React.FC = () => (
  <Composition
    id="TextShaping"
    component={TextShaping as unknown as React.FC<Record<string, unknown>>}
    width={FIXTURE_W}
    height={FIXTURE_H}
    fps={30}
    durationInFrames={1}
    defaultProps={{ font: "hind" }}
  />
);
