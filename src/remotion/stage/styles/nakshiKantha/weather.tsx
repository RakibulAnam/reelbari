import React from "react";
import { W } from "../../catalog";
import { rand } from "../../seed";
import { GOLD, INDIGO, INK } from "./thread";

/** Weather is sewn over the picture: rain in long slanted running stitches, snow as six-armed stars, wind as curls of thread. */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
export function weather(kind: string, frame: number, seed: number, k: number): React.ReactNode | undefined {
  if (k < 0.01) return null;
  const S = seed * 17, f = frame;
  const rain = (n: number, storm: boolean) => {
    const a = ["", "", ""], sl = storm ? 0.32 : 0.16; let drop = "";
    for (let i = 0; i < n * k; i++) { const sp = (storm ? 58 : 44) + rand(S, `s${i}`) * 20, l = 40 + rand(S, `l${i}`) * 16, y = ((rand(S, `y${i}`) * 2300 + f * sp) % 2300) - 200, x = (((rand(S, `x${i}`) * 1500 - y * sl) % 1500) + 1500) % 1500 - 200; a[i % 3] += `M${f1(x)} ${f1(y)}l${f1(-l * sl)} ${f1(l)}M${f1(x - (l + 14) * sl)} ${f1(y + l + 14)}l${f1(-l * 0.6 * sl)} ${f1(l * 0.6)}`; }
    for (let i = 0; i < 12 * k; i++) { const p = 14, u = ((f + i * 5) % p) / p, c = Math.floor((f + i * 5) / p), x = rand(S + c, `dx${i}`) * W, y = 1420 + rand(S + c, `dy${i}`) * 420, r = 10 + u * 20; drop += `M${f1(x - r)} ${f1(y)}l${f1(-r * 0.6)} ${f1(-r * 0.5)}M${f1(x + r)} ${f1(y)}l${f1(r * 0.6)} ${f1(-r * 0.5)}M${f1(x)} ${f1(y - r * 0.4)}v${f1(-r * 0.7)}`; }
    return <g {...none} strokeWidth={5}><path d={a.join("")} stroke={INK} opacity={0.3} transform="translate(1.6 2.4)" /><path d={a[0]} stroke={INDIGO} /><path d={a[1]} stroke="#6f9cc4" /><path d={a[2]} stroke="#eef3f2" /><path d={drop} stroke="#eef3f2" strokeWidth={4.6} /></g>;
  };
  if (kind === "rain") return rain(78, false);
  if (kind === "storm") { const t = (frame + 40) % 76, c = Math.floor((frame + 40) / 76), x = 180 + rand(S + c, "b") * 700; return <g>{rain(120, true)}{t < 10 ? <g {...none}><path d={`M${f1(x)} -10L${f1(x - 60)} 200L${f1(x + 20)} 220L${f1(x - 50)} 420L${f1(x + 26)} 440L${f1(x - 30)} 620`} stroke={INK} strokeWidth={20} /><path d={`M${f1(x)} -10L${f1(x - 60)} 200L${f1(x + 20)} 220L${f1(x - 50)} 420L${f1(x + 26)} 440L${f1(x - 30)} 620`} stroke={GOLD} strokeWidth={12} strokeDasharray="30 7" /></g> : null}</g>; }
  if (kind === "snow") { let d = ""; for (let i = 0; i < 56 * k; i++) { const r = 7 + rand(S, `r${i}`) * 12, y = ((rand(S, `y${i}`) * 2100 + f * (2 + r * 0.26)) % 2100) - 90, x = rand(S, `x${i}`) * W + Math.sin(f / 26 + i) * 24; for (let a = 0; a < 3; a++) { const q = (a / 3) * Math.PI + i, c = Math.cos(q) * r, s = Math.sin(q) * r; d += `M${f1(x - c)} ${f1(y - s)}L${f1(x + c)} ${f1(y + s)}`; } } return <g {...none}><path d={d} stroke={INDIGO} strokeWidth={7.5} opacity={0.6} /><path d={d} stroke="#fffdf6" strokeWidth={4.6} /></g>; }
  if (kind === "wind" || kind === "dust") { let d = ""; for (let i = 0; i < 9 * k; i++) { const sp = 15 + rand(S, `s${i}`) * 9, x = ((rand(S, `x${i}`) * 1700 + f * sp) % 1700) - 420, y = 160 + (i / 9) * 1260 + rand(S, `y${i}`) * 90, l = 170 + rand(S, `l${i}`) * 150; d += `M${f1(x)} ${f1(y)}q${f1(l * 0.4)} -26 ${f1(l * 0.7)} -4t${f1(l * 0.5)} -6${i % 2 ? "q46 -14 38 -44q-14 -24 -36 -8q-10 16 8 22" : ""}`; } return <g {...none} strokeDasharray="21 8"><path d={d} stroke={INK} strokeWidth={5.4} opacity={0.25} transform="translate(1.5 2.5)" /><path d={d} stroke={kind === "dust" ? "#b98345" : INDIGO} strokeWidth={5.4} /></g>; }
  if (kind === "fog") return <g {...none} strokeWidth={5.4} strokeDasharray="30 15">{[...Array(22)].map((_, i) => { const y = 420 + i * 50, x = Math.sin(f / 90 + i * 1.7) * 50 - 160; return <path key={i} d={`M${f1(x)} ${y}${[...Array(9)].map((_, j) => `q36 ${j % 2 ? 16 : -16} 74 0t74 0`).join("")}`} stroke={i % 3 ? "#fbf6ea" : "#a9b4c0"} opacity={0.72 * k} />; })}</g>;
  return undefined;
}
