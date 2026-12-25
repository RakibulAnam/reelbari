import type React from "react";
import { hsl, lum, parse } from "../../restyle";

/**
 * The notebook's tools: one blue ballpoint, pressed hard for people and lightly for places, and a tin of markers.
 * Every colour a story asks for becomes one of the markers in the tin (or stays paper), so a page never has more
 * colours than a schoolbag holds, and white things are simply not coloured in.
 */
export const PEN = "#20307c", SOFT = "#6275b8", PAPER = "#fbf5e4", RULE = "#b7c8ec", MARGIN = "#f0938d", /** the pen on props and near things of a place, a little lighter than on people */ THING = "#40519b";
export type Tone = {
  /** the marker, or null: left as paper */
  fill: string | null;
  /** 0 none, 1 hatched over once, 2 scribbled full with the pen: how a dark colour is told from a light one */
  dark: 0 | 1 | 2;
};
const memo = new Map<string, Tone>();
/** the marker nearest to a colour */
export function tone(c: string | undefined): Tone {
  const k = c ?? "", had = memo.get(k); if (had) return had;
  const rgb = parse(k); let t: Tone = { fill: null, dark: 0 };
  if (rgb) {
    const [h, s, l] = hsl(rgb), y = lum(rgb);
    if (y < 0.17 || (y < 0.3 && s < 0.3)) t = { fill: "#98a4d2", dark: 2 };
    else if (s < 0.17 || (l > 0.86 && s < 0.6)) t = l > 0.62 ? { fill: null, dark: 0 } : l > 0.45 ? { fill: "#e4e6ee", dark: 0 } : { fill: "#d3d9ea", dark: 1 };
    else if (h >= 12 && h < 48 && l < 0.5 && s < 0.72) t = { fill: l < 0.32 ? "#b98458" : "#d3a06c", dark: l < 0.32 ? 1 : 0 };
    else {
      const f = h < 12 || h >= 345 ? "#f2796d" : h < 38 ? "#ffa95c" : h < 62 ? "#ffd952" : h < 95 ? "#bfdc6c" : h < 160 ? "#84cd93" : h < 190 ? "#74cbc6" : h < 215 ? "#86c4f3" : h < 252 ? "#8aa4f0" : h < 292 ? "#b79aec" : "#f5a0c4";
      t = { fill: l > 0.8 ? soften(f, 0.45) : f, dark: l < 0.34 ? 1 : 0 };
    }
  }
  memo.set(k, t); return t;
}
const soften = (f: string, k: number) => { const a = parse(f)!, b = parse(PAPER)!; return `#${a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, "0")).join("")}`; };
/** skin and fur keep closer to their own colour: a face is known by it */
export function skinTone(c: string): string {
  const rgb = parse(c); if (!rgb) return "#f3c9a0";
  const [, s] = hsl(rgb), y = lum(rgb); if (s < 0.16) return y > 0.8 ? PAPER : y > 0.5 ? "#d8dcea" : "#b4bdda";
  // lighter than life, as a marker is on paper, but the darker skin stays the darker one
  const k = 0.16 + 0.34 * (1 - y), w = parse(PAPER)!; return `#${rgb.map((v, i) => Math.round(v + (w[i] - v) * k).toString(16).padStart(2, "0")).join("")}`;
}
export const line = (w: number, stroke = PEN) => ({ fill: "none", stroke, strokeWidth: w, strokeLinecap: "round", strokeLinejoin: "round" }) as const satisfies React.SVGProps<SVGPathElement>;
