import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { Scene, SceneTimeline, TemplateId } from "../schema";
import { VisualView, type VisualLook } from "./VisualView";

/**
 * The explainer layer over any art style: when a scene has a `visual` (a number, a chart, a timeline…), it is
 * drawn here in that style's look. With nobody on screen the visual takes the stage like a board; with people
 * acting it is a panel above them. Styles that draw data themselves (the 3D data templates) are left alone.
 */
export const NATIVE_DATA: ReadonlySet<string> = new Set<string>();

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contrast = (a: string, b: string) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

type Base = { ink: string; paper: string; line: number; text?: string };
const BASES: Partial<Record<TemplateId, Base>> = {
  stickman: { ink: "#1d1b1a", paper: "#f7f2e6", line: 5 },
  notebookDoodle: { ink: "#2f5fc6", paper: "#fbf6ea", line: 5, text: "#1f2f5c" },
  flatCartoon: { ink: "#2a1d14", paper: "#f4ead8", line: 4 },
  toonWorld: { ink: "#1a1033", paper: "#fffaf0", line: 6 },
};
const DARK: Base = { ink: "#f4f1ea", paper: "#12141f", line: 4, text: "#f4f1ea" };

export function lookFor(timeline: SceneTimeline): VisualLook {
  const b = BASES[timeline.template] ?? DARK;
  // the focus colour: the theme colour that reads best on this style's card; the second colour is the next best
  const pool = [timeline.theme.primary, timeline.theme.secondary, timeline.theme.accent, "#e2453c", "#2f8a5a", "#3f6fd6"];
  const ranked = [...new Set(pool)].sort((a, c) => contrast(c, b.paper) - contrast(a, b.paper)).filter((c) => contrast(c, b.paper) >= 2.6);
  const accent = ranked[0] ?? "#e2453c";
  const accent2 = ranked.find((c) => c !== accent && Math.abs(lum(c) - lum(accent)) > 0.02) ?? (b === DARK ? "#7fb7ff" : "#3f6fd6");
  const text = b.text ?? b.ink;
  // the notebook draws straight onto its page; the other styles put the visual on a card in their own colours
  return { ink: b.ink, paper: b.paper, accent, accent2, muted: b === DARK ? "#5a5e72" : "#b9b2a4", line: b.line, card: true, text, language: timeline.language };
}

export const VisualLayer: React.FC<{ scene: Scene; timeline: SceneTimeline; durationInFrames: number }> = ({ scene, timeline, durationInFrames }) => {
  const n = useCurrentFrame();
  // scenes with their own code draw their visual themselves
  // a scene that cuts to a screen close-up shows the screen, not a board on top of it
  if (!scene.visual || scene.code || scene.screen || NATIVE_DATA.has(timeline.template)) return null;
  const people = scene.cast.length > 0;
  // a board below the title band and above the captions; a smaller panel when people act below it
  const box = people ? { x: 60, y: 130, w: 960, h: 700 } : { x: 60, y: 260, w: 960, h: 960 };
  const fade = Math.min(1, n / 6, (durationInFrames - n) / 6);
  return (
    <AbsoluteFill style={{ opacity: Math.max(0, fade), pointerEvents: "none" }}>
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", inset: 0 }}>
        <VisualView v={scene.visual} n={n} dur={durationInFrames} look={lookFor(timeline)} box={box} />
      </svg>
    </AbsoluteFill>
  );
};
