import React from "react";
import { rand } from "../../seed";
import type { Ctx } from "../../../place/parts/kit";
import type { PartUse } from "../../../place/types";
import type { RoadItem } from "../common";
import { PAPER, SOFT, THING, line } from "./pen";
import { CLOUD, drawPart, hand, swash } from "./world";

/**
 * What goes by on a ride, in the same pen as every other page: crowns of leaves in one scalloped line, houses whose
 * walls bow and whose corners overshoot, marker that misses its edges, far things light and hardly coloured. Each one is
 * drawn once and kept (it only slides), so a ride costs no more than a page that stands still.
 */
const f1 = (v: number) => v.toFixed(1);
const GREEN = "#c4e0b0", STREAK = ["#ffd952", "#f5a0c4", "#86c4f3", "#ffa95c", "#84cd93", "#d8dcea"];
const fill = (d: string, col: string, op = 0.7) => <><path d={d} fill={PAPER} /><path d={d} fill={col} opacity={op} transform="translate(6 5)" /></>;
/** a box drawn side by side with four strokes that run a little past the corners */
const box = (x: number, y: number, w: number, h: number, k = 0, over = 7) => hand(x - over, y, x + w + over * 0.4, y, k) + hand(x + w, y - over * 0.6, x + w, y + h, k + 1) + hand(x, y - over, x, y + h, k) + hand(x, y + h, x + w + over, y + h, k + 1);
const area = (x: number, y: number, w: number, h: number) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}Z`;

function house(i: number, v: number, far: boolean): React.ReactNode {
  const w = 150 + v * 70, h = 260 + (((i * 131) % 5) + 5) % 5 * 55 + v * 60, cols = v > 0.6 ? 3 : 2, rows = Math.floor((h - 50) / 74), col = STREAK[((i % STREAK.length) + STREAK.length) % STREAK.length], x = -w / 2, ink = far ? SOFT : THING;
  let win = "", glass = "", shade = "";
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { if (rand(i, `o${r}.${c}`) < 0.12) continue; const cw = (w - 30) / cols, a = x + 18 + c * cw + rand(i, `a${r}${c}`) * 5, b = -h + 30 + r * 74 + rand(i, `b${r}${c}`) * 5; win += box(a, b, cw - 16, 38, r + c, 2) + `M${f1(a + (cw - 16) / 2)} ${f1(b)}v38`; if (rand(i, `g${r}${c}`) < 0.55) glass += area(a + 3, b + 4, cw - 18, 36); }
  for (let k = 0; k < Math.floor(h / 26); k++) shade += `M${f1(x + w - 4)} ${f1(-h + 24 + k * 26)}l-22 ${f1(17 + rand(i, `s${k}`) * 6)}`;
  return <g>{fill(area(x, -h, w, h + 6), col, 0.42)}<path d={glass} fill="#a9d3f5" opacity={0.8} /><path d={shade} {...line(2.4, SOFT)} opacity={0.7} /><path d={win} {...line(2.6, ink)} /><path d={box(x, -h, w, h, i & 1) + hand(x - 10, -h - 15, x + w + 10, -h - 13, i & 1) + `M${f1(x - 10)} ${-h - 15}v15M${f1(x + w + 10)} ${-h - 13}v13`} {...line(4, ink)} />{v > 0.45 ? <path d={`M${f1(x + 22)} ${-h - 15}v-44M${f1(x + 8)} ${-h - 48}h30M${f1(x + 12)} ${-h - 38}h20`} {...line(3, ink)} /> : null}</g>;
}
function skyline(i: number): React.ReactNode {
  let d = "", m = "", s = "";
  for (let j = 0; j < 3; j++) { const w = 70 + rand(i, `w${j}`) * 60, h = 140 + rand(i, `h${j}`) * 260, x = -120 + j * 80; d += box(x, -h, w, h, j, 4); m += area(x, -h, w, h); for (let k = 0; k < 5; k++) if (rand(i, `l${j}${k}`) > 0.4) s += `M${f1(x + 14)} ${f1(-h + 24 + k * 30)}h${f1(w * 0.3)}m10 0h${f1(w * 0.22)}`; }
  return <g><path d={m} fill={PAPER} /><path d={m} fill="#d5e2f6" opacity={0.5} transform="translate(5 6)" /><path d={s} {...line(2.4, "#93a1cf")} opacity={0.8} /><path d={d} {...line(2.8, "#8494cb")} /></g>;
}
/** the crowns of a far wood, or a hill: one bumpy line over a pale wash */
function woods(i: number): React.ReactNode {
  let d = "M-190 0", shade = ""; for (let j = 0; j < 5; j++) { const x = -190 + j * 76, h = 78 + rand(i, `t${j}`) * 66; d += `C${f1(x + 4)} ${f1(-h - 34)} ${f1(x + 74)} ${f1(-h - 30)} ${x + 76} ${j === 4 ? 0 : f1(-h * 0.62)}`; shade += `M${f1(x + 60)} ${f1(-h * 0.66)}l-18 24M${f1(x + 46)} ${f1(-h * 0.6)}l-17 23`; }
  return <g><path d={`${d}Z`} fill={PAPER} /><path d={`${d}Z`} fill={GREEN} opacity={0.55} transform="translate(5 8)" /><path d={shade} {...line(2.4, SOFT)} opacity={0.6} /><path d={d} {...line(3.2, SOFT)} /></g>;
}
function hill(v: number): React.ReactNode {
  const d = `M-270 4Q-110 ${f1(-200 - v * 160)} 0 ${f1(-150 - v * 100)}Q120 ${f1(-210 - v * 80)} 270 4`;
  return <g><path d={d} fill={PAPER} /><path d={d} fill="#d5e2f6" opacity={0.55} transform="translate(5 9)" /><path d={[0, 1, 2, 3, 4].map((k) => `M${60 + k * 26} ${f1(-128 - v * 60 + k * 14)}l-26 36`).join("")} {...line(2.4, SOFT)} opacity={0.6} /><path d={d} {...line(3.2, SOFT)} /></g>;
}
function hut(i: number, v: number): React.ReactNode {
  const w = 170 + v * 60, h = 110, x = -w / 2, roof = `M${f1(x - 28)} ${-h}Q${f1(x * 0.4)} ${-h - 62} -4 ${-h - 98}Q${f1(-x * 0.5)} ${-h - 58} ${f1(-x + 28)} ${-h}Q0 ${-h + 12} ${f1(x - 28)} ${-h}Z`;
  return <g>{fill(area(x, -h, w, h + 4), "#f3dcb6", 0.8)}<path d={box(x, -h, w, h, i & 1)} {...line(4, THING)} />{fill(area(-18, -72, 36, 72), "#b98458", 0.8)}<path d={box(-18, -72, 36, 72, 1, 3) + (w > 200 ? box(x + 24, -78, 34, 30, 0, 3) : "")} {...line(3, THING)} />{fill(roof, v > 0.5 ? "#ffd952" : "#f2b39a", 0.75)}<path d={[0, 1, 2, 3, 4, 5, 6].map((k) => `M${f1(-w * 0.42 + k * w * 0.13)} ${-h - 6}l${f1((3 - k) * -5 + 12)} ${-26 - (3 - Math.abs(3 - k)) * 12}`).join("")} {...line(2.6, SOFT)} /><path d={roof} {...line(4, THING)} /></g>;
}
function shop(i: number, v: number): React.ReactNode {
  const w = 200, x = -100, a = STREAK[Math.floor(v * 4) % 4], flap = [0, 1, 2, 3, 4].map((j) => `M${x - 8 + j * 43} -150h43l-8 30q-14 14 -28 0Z`);
  return <g>{fill(area(x, -200, w, 204), "#f3dcb6", 0.6)}{fill(area(x + 20, -112, w - 40, 112), "#d8dcea", 0.8)}<path d={[0, 1, 2, 3].map((j) => hand(x + 22, -92 + j * 24, -x - 24, -92 + j * 24, j)).join("") + box(x + 20, -112, w - 40, 112, 0, 3)} {...line(2.8, SOFT)} />{fill(area(x + 14, -192, w - 28, 34), a, 0.7)}<path d={`${box(x, -200, w, 200, i & 1)}${box(x + 14, -192, w - 28, 34, 1, 3)}M${x + 34} -174q14 -12 26 0t26 0t26 0t26 0`} {...line(3.4, THING)} />{flap.map((d, j) => <g key={j}>{j % 2 ? <path d={d} fill={PAPER} /> : fill(d, a, 0.85)}</g>)}<path d={flap.join("")} {...line(3.4, THING)} /></g>;
}
function stall(v: number): React.ReactNode {
  const roof = "M-122 -120Q-112 -160 -100 -190H100Q112 -156 122 -120Z";
  return <g>{fill(area(-100, -118, 200, 120), "#d3a06c", 0.7)}<path d={box(-100, -120, 200, 120, 0) + hand(-88, -62, 90, -60) + hand(-88, -30, 90, -32, 1)} {...line(3.6, THING)} /><path d="M-60 -92l4 -28h16l4 28ZM-10 -92l4 -28h16l4 28ZM40 -92l4 -28h16l4 28Z" fill="#ffd952" stroke={THING} strokeWidth={2.8} strokeLinejoin="round" />{fill(roof, v > 0.5 ? "#86c4f3" : "#f2796d", 0.8)}<path d={`${roof}M-60 -188l-8 66M-20 -188l-3 66M22 -188l3 66M62 -188l8 66`} {...line(3.6, THING)} /></g>;
}
const cloud = (v: number) => <g transform={`scale(${f1((0.75 + v * 0.55) * (v > 0.5 ? -1 : 1))} ${f1(0.75 + v * 0.55)})`}><path d={CLOUD} fill={PAPER} /><path d="M-96 -2l24 -22M-66 0l22 -20M-36 2l20 -18" {...line(2.6, SOFT)} opacity={0.7} /><path d={CLOUD} {...line(4.2, SOFT)} /><path d="M-60 -62q16 -22 42 -12M36 -56q14 -16 34 -6" {...line(3, SOFT)} opacity={0.8} /></g>;
const pond = <g><path d="M-134 -8C-126 -36 -30 -42 20 -34C92 -40 150 -14 128 4C92 26 -104 24 -134 -8Z" fill={PAPER} /><path d={swash(-112, 118, -26, 34, 3, 20)} fill="none" stroke="#a9d3f5" strokeWidth={17} strokeLinecap="round" opacity={0.6} /><path d="M-60 -14q12 -9 24 0t24 0M20 -4q12 -9 24 0t24 0" {...line(3, "#4a86cf")} /><path d="M-134 -8C-126 -36 -30 -42 20 -34C92 -40 150 -14 128 4C92 26 -104 24 -134 -8Z" {...line(3.4, SOFT)} /></g>;
const stack = <g>{fill("M-82 0C-86 -92 -52 -156 0 -162C54 -156 88 -92 82 0Z", "#ffd952", 0.7)}<path d="M-50 -20l10 -40M-22 -14l5 -52M8 -16l-3 -50M36 -20l-9 -44M-34 -84l12 -34M-4 -84l1 -40M26 -86l-10 -34M58 -30l-9 -30M0 -162l3 -44" {...line(2.8, "#a47a1c")} /><path d="M-82 0C-86 -92 -52 -156 0 -162C54 -156 88 -92 82 0Z" {...line(4, THING)} /></g>;
const PARTS: Record<string, string> = { tree: "tree_generic", palm: "palm_coconut", banana: "banana", bush: "bush", reeds: "reeds", grass: "grass_tufts" };

const kept = new Map<string, React.ReactNode | undefined>();
export const roadItem = (it: RoadItem): React.ReactNode | undefined => {
  const k = `${it.kind}|${it.layer}|${it.i}|${it.v}`; if (kept.has(k)) return kept.get(k);
  const draw = (): React.ReactNode | undefined => {
    const part = PARTS[it.kind];
    if (part) { const u: PartUse = { part, x: 0, y: 0, s: 1, v: (it.v * 7.31 + Math.abs(it.i) * 0.137) % 1 }, n = drawPart(part, u, { frame: 0 } as Ctx); return it.kind === "grass" ? <g transform="scale(2.6)">{n}</g> : it.kind === "tree" && it.layer === "front" ? <g transform="scale(1.7)">{n}</g> : n; }
    switch (it.kind) {
      case "skyline": return skyline(it.i);
      case "treeline": return woods(it.i);
      case "hill": return hill(it.v);
      case "building": return house(it.i, it.v, it.layer === "mid");
      case "shop": return shop(it.i, it.v);
      case "hut": return hut(it.i, it.v);
      case "stall": return stall(it.v);
      case "cloud": return cloud(it.v);
      case "pond": return pond;
      case "haystack": return stack;
    }
    return undefined;
  };
  const n = draw(); if (kept.size > 400) kept.clear(); kept.set(k, n); return n;
};
