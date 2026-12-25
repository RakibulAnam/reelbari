import React from "react";
import { rand } from "../../seed";
import { H, W } from "../../catalog";
import { PAPER, line } from "./pen";

/** Weather in ballpoint: blue strokes for rain, six-armed stars for snow, curls for wind, rows of loops for fog. It moves on twos, as if redrawn. */
const f1 = (v: number) => v.toFixed(1);
export function weather(kind: string, frame: number, seed: number, k: number): React.ReactNode | undefined {
  if (k < 0.01) return null;
  const f = Math.floor(frame / 2) * 2, S = seed * 17;
  const rain = (n: number, storm: boolean) => {
    const near: string[] = [], far: string[] = [], drops: string[] = [];
    for (let i = 0; i < n * k; i++) { const sp = (storm ? 74 : 56) + rand(S, `s${i}`) * 26, l = (storm ? 84 : 58) + rand(S, `l${i}`) * 44, sl = storm ? 0.34 : 0.16, y = ((rand(S, `y${i}`) * 2300 + f * sp) % 2300) - 200, x = (((rand(S, `x${i}`) * 1500 - y * sl) % 1500) + 1500) % 1500 - 200; (i % 3 ? far : near).push(`M${f1(x)} ${f1(y)}l${f1(-l * sl)} ${f1(l)}`); }
    for (let i = 0; i < 14 * k; i++) { const p = 12, u = ((f + i * 5) % p) / p, c = Math.floor((f + i * 5) / p), x = rand(S + c, `dx${i}`) * W, y = 1400 + rand(S + c, `dy${i}`) * 440; drops.push(`M${f1(x - 12 - u * 16)} ${f1(y - 8 - u * 10)}l-7 -9M${f1(x + 12 + u * 16)} ${f1(y - 8 - u * 10)}l7 -9M${f1(x)} ${f1(y - 13 - u * 12)}v-11`); }
    return <g><rect width={W} height={H} fill="#7f97d8" opacity={(storm ? 0.26 : 0.14) * k} style={{ mixBlendMode: "multiply" }} /><path d={far.join("")} {...line(3.4, "#7ea6e6")} /><path d={near.join("")} {...line(4.8, "#3f74cf")} /><path d={drops.join("")} {...line(3.6, "#3f74cf")} /></g>;
  };
  if (kind === "rain") return rain(84, false);
  if (kind === "storm") { const t = (frame + 40) % 76, c = Math.floor((frame + 40) / 76), x = 180 + rand(S + c, "b") * 700, d = `M${f1(x)} -10L${f1(x - 70)} 250L${f1(x + 6)} 236L${f1(x - 86)} 520L${f1(x + 96)} 196L${f1(x + 22)} 206L${f1(x + 104)} -10Z`; return <g>{rain(130, true)}{t < 9 ? <g><path d={d} fill="#ffe25a" transform="translate(7 7)" /><path d={d} {...line(6)} /></g> : null}</g>; }
  if (kind === "snow") { let d = ""; for (let i = 0; i < 52 * k; i++) { const r = 7 + rand(S, `r${i}`) * 13, y = ((rand(S, `y${i}`) * 2100 + f * (2 + r * 0.26)) % 2100) - 90, x = rand(S, `x${i}`) * W + Math.sin(f / 26 + i) * 24; for (let a = 0; a < 3; a++) { const q = (a / 3) * Math.PI + i, c = Math.cos(q) * r, s = Math.sin(q) * r; d += `M${f1(x - c)} ${f1(y - s)}L${f1(x + c)} ${f1(y + s)}`; } } return <g><path d={d} {...line(8, PAPER)} /><path d={d} {...line(3.2, "#5f8fdc")} /></g>; }
  if (kind === "wind" || kind === "dust") { let d = ""; for (let i = 0; i < 9 * k; i++) { const sp = 15 + rand(S, `s${i}`) * 9, x = ((rand(S, `x${i}`) * 1700 + f * sp) % 1700) - 420, y = 160 + (i / 9) * 1260 + rand(S, `y${i}`) * 90, l = 170 + rand(S, `l${i}`) * 150; d += `M${f1(x)} ${f1(y)}q${f1(l * 0.4)} -26 ${f1(l * 0.7)} -4t${f1(l * 0.5)} -6${i % 2 ? "q46 -14 38 -44q-14 -24 -36 -8q-10 16 8 22" : ""}`; } return <path d={d} {...line(4, kind === "dust" ? "#c99a55" : "#6d86c8")} opacity={0.85} />; }
  // fog: the far things are rubbed half away, low curls of pen lie along the ground and up in the air, and nothing lies over a face
  if (kind === "fog") return <g opacity={k}>{[[190, 0], [330, 1], [1290, 2], [1400, 3], [1520, 4]].map(([y, i]) => { const l = 300 + ((i * 97) % 5) * 70, x = (((i * 377 + f * (0.5 + (i % 3) * 0.2)) % 1500) + 1500) % 1500 - 340, d = `M${f1(x)} ${y}q40 -34 84 -8q26 -38 74 -10q34 -26 70 4h${f1(l * 0.6)}q30 0 26 -20q-10 -18 -26 -4M${f1(x + 60)} ${y + 26}h${f1(l)}M${f1(x + 170)} ${y + 50}h${f1(l * 0.6)}`; return <g key={i}><path d={d} {...line(20, PAPER)} opacity={0.75} /><path d={d} {...line(3.6, "#93a1cf")} /></g>; })}</g>;
  return undefined;
}
