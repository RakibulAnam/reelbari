import React from "react";
import type { ArtStyle } from "../common";
import { ease, f1, scrub } from "./live";
import { PAPER, PEN, SOFT, line } from "./pen";
import { Sheet } from "./world";

/** How a notebook goes on: the page is turned, rubbed out, torn off, or folded into a plane that is thrown (transitions/styles/notebookDoodle.ts). */
const W = 1080, H = 1920, BACK = "#efe7d0";
const svg = (n: React.ReactNode) => <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{n}</svg>;
const PLANE = "M0 0L300 -96L190 60L132 6ZM132 6L300 -96L96 40Z";
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k, dir, uid }) => {
  const out = half === "out", u = ease(k), flip = dir < 0 ? `translate(${W} 0) scale(-1 1)` : undefined;
  if (id === "doodle_turn") {
    // the sheet comes over from the right with its back to us; what is behind its edge is the next page
    const x = out ? W + 60 - u * (W + 60) : -u * (W + 420), w = out ? Math.min(420, (W + 60 - x) * 0.8) : 420, a = f1(x), edge = `M${a} -10C${f1(x - 60)} 600 ${f1(x + 50)} 1300 ${f1(x - 20)} ${H + 10}`;
    return svg(<g transform={flip}>{out ? <><clipPath id={`${uid}tn`}><path d={`${edge}H${W + 10}V-10Z`} /></clipPath><g clipPath={`url(#${uid}tn)`}><Sheet /></g></> : <><clipPath id={`${uid}tn`}><path d={`M-10 -10H${a}C${f1(x - 60)} 600 ${f1(x + 50)} 1300 ${f1(x - 20)} ${H + 10}H-10Z`} /></clipPath>{x > 0 ? <g clipPath={`url(#${uid}tn)`}><Sheet /></g> : null}</>}
      <path d={`${edge}L${f1(x + w)} ${H + 10}C${f1(x + w + 40)} 1300 ${f1(x + w - 50)} 600 ${f1(x + w)} -10Z`} fill={BACK} stroke={PEN} strokeWidth={6} /><path d={Array.from({ length: 30 }, (_, i) => `M${f1(x + w - 10)} ${40 + i * 64}l-70 46`).join("")} {...line(4, SOFT)} opacity={0.7} /></g>);
  }
  if (id === "doodle_rubout") {
    // the eraser goes to and fro and leaves paper; then the same strokes are ink
    const n = 13, d = scrub(-60, 40, W + 60, H - 40, n, 2), t = out ? k : 1 - k, at = t * n, i = Math.min(n - 1, Math.floor(at)), q = at - i, x = i % 2 ? W * (1 - q) : W * q, y = 40 + ((H - 80) * (i + q)) / n; if (t < 0.01) return null;
    return svg(<g transform={flip}><path d={d} fill="none" stroke={PAPER} strokeWidth={250} strokeLinejoin="round" pathLength={1} strokeDasharray={`${t.toFixed(3)} 2`} />{out ? <g transform={`translate(${f1(x)} ${f1(y)}) rotate(-24)`}><path d="M-90 -56H90Q104 -56 104 -40V44Q104 58 90 58H-90Q-104 58 -104 44V-40Q-104 -56 -90 -56Z" fill="#f7b6c2" stroke={PEN} strokeWidth={6} /><path d="M0 -56V58" {...line(6)} /><path d="M0 -53H88Q101 -53 101 -40V44Q101 55 88 55H0Z" fill="#a9cdf0" /></g> : null}<path d={Array.from({ length: 12 }, (_, j) => `M${f1((j * 397) % W)} ${f1(Math.max(20, y - 60 - ((j * 113) % 420)))}l${14 + (j % 3) * 7} 9`).join("")} {...line(9, "#d99aa6")} /></g>);
  }
  if (id === "doodle_tear") {
    // the page is torn off downwards: the ragged edge runs ahead
    const y = out ? H + 40 - u * (H + 80) : -40 - 0, teeth = (v: number) => Array.from({ length: 28 }, (_, i) => `${i * 41 - 14} ${f1(v + (i % 2 ? 24 : -16) + ((i * 37) % 23))}`).join("L");
    if (out) return svg(<><clipPath id={`${uid}tr`}><path d={`M${teeth(y)}V${H + 10}H-20Z`} /></clipPath><g clipPath={`url(#${uid}tr)`}><Sheet /></g><path d={`M${teeth(y)}`} {...line(22, "#fffdf6")} /><path d={`M${teeth(y - 12)}`} {...line(5, SOFT)} /></>);
    const v = u * (H + 80) - 40; void y; return svg(<><clipPath id={`${uid}tr`}><path d={`M${teeth(H - v)}V-10H-20Z`} /></clipPath><g clipPath={`url(#${uid}tr)`}><Sheet /></g><path d={`M${teeth(H - v)}`} {...line(20, "#fffdf6")} /><path d={`M${teeth(H - v + 12)}`} {...line(5, SOFT)} /></>);
  }
  if (id !== "doodle_fold") return null;
  // two corners are laid in, the sheet is a plane, and it is thrown across the next page
  if (out) { const c = u * 560, y = c * 1.35; return svg(<g><path d={`M-10 -10H${f1(c)}L-10 ${f1(y)}ZM${W + 10} -10H${f1(W - c)}L${W + 10} ${f1(y)}Z`} fill={PAPER} /><path d={`M${f1(c)} -10L-10 ${f1(y)}L${f1(c * 0.86)} ${f1(y * 0.86)}ZM${f1(W - c)} -10L${W + 10} ${f1(y)}L${f1(W - c * 0.86)} ${f1(y * 0.86)}Z`} fill={BACK} stroke={PEN} strokeWidth={6} strokeLinejoin="round" />{k > 0.66 ? <g opacity={(k - 0.66) * 3}><Sheet /></g> : null}</g>); }
  return svg(<g transform={flip}>{k < 0.34 ? <g opacity={1 - k * 3}><Sheet /></g> : null}<path d={`M-40 1500Q${f1(400 * u + 60)} ${f1(1300 - 200 * u)} ${f1(-60 + 1150 * u)} ${f1(1180 - 760 * u)}`} {...line(6, SOFT)} strokeDasharray="4 26" /><path d={PLANE} transform={`translate(${f1(-60 + 1250 * u)} ${f1(1180 - 800 * u)}) rotate(-22) scale(1.25)`} fill={PAPER} stroke={PEN} strokeWidth={6} strokeLinejoin="round" /></g>);
};
