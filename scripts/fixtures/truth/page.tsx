/** The page of scripts/truth.ts: one frame of a reel as the browser draws it, and what is left of it when one subject is put away or stands alone. */
import { Thumbnail } from "@remotion/player";
import React from "react";
import { createRoot, type Root } from "react-dom/client";
import { flushSync } from "react-dom";
import { MainVideo } from "@/remotion/MainVideo";
import { computeTimelineMeta } from "@/remotion/meta";
import { withoutSound } from "@/remotion/sound/clips";
import type { SceneTimeline } from "@/remotion/schema";

const box = document.createElement("div"), css = document.createElement("style"); document.body.style.margin = "0"; document.body.append(box); document.head.append(css);
let root: Root | null = null, was = "", t: SceneTimeline | null = null;
const tick = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
/** (masks and clips keep what they are made of, or nothing at all would be left) */
const KEEP = "defs *, clipPath *, mask *, pattern *, filter *, marker *{visibility:visible!important}";
const truth = {
  async frame(id: string, frame: number): Promise<{ who: string[]; items: string[] }> {
    if (was !== id) { root?.unmount(); root = createRoot(box); t = withoutSound((await (await fetch(`/reel/${id}`)).json()) as SceneTimeline); was = id; }
    css.textContent = ""; const m = computeTimelineMeta(t!, null);
    flushSync(() => root!.render(<Thumbnail component={MainVideo as never} inputProps={{ timeline: t!, watermark: false, appName: "Reelbari", maxDurationSec: null }} compositionWidth={m.width} compositionHeight={m.height} durationInFrames={m.durationInFrames} fps={m.fps} frameToDisplay={frame} style={{ width: 270, height: 480 }} />));
    for (let i = 0; i < 300 && !box.querySelector("svg"); i++) await new Promise((r) => setTimeout(r, 30)); await document.fonts.ready; await tick(); await new Promise((r) => setTimeout(r, 60));
    const all = (k: string) => [...new Set([...box.querySelectorAll(`[data-${k}]`)].filter((e) => !e.closest("[data-panel]")).map((e) => e.getAttribute(`data-${k}`)!))]; return { who: all("who"), items: all("item") };
  },
  /** "" the picture; "-" without them; "+" they alone */
  async show(how: "" | "-" | "+", sel = ""): Promise<number> {
    const one = sel ? `${sel}:not([data-panel] *)` : ""; document.body.style.background = how === "+" ? "#f0f" : "";
    css.textContent = how === "-" ? `${one}, ${one} *{visibility:hidden!important}${KEEP}` : how === "+" ? `body *{visibility:hidden!important}${one}, ${one} *{visibility:visible!important}${KEEP}` : ""; await tick(); return 1;
  },
};
export type Truth = typeof truth;
(window as unknown as { truth: Truth }).truth = truth;
