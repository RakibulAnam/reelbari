import React from "react";
import { rand } from "../../seed";
import { H, W } from "../../catalog";
import { blend, lampFor } from "./lamp";

/** Weather in the theatre: rain is slits of light, snow is punched stars, wind is long curls, fog a second thin cloth. */
const f1 = (v: number) => v.toFixed(1);
export function weather(kind: string, frame: number, seed: number, k: number): React.ReactNode | undefined {
  if (k < 0.01) return null;
  const S = seed * 17, L = lampFor(false), LIT = blend(L.glow[0], L.glow[1], 0.3);
  const rain = (n: number, storm: boolean) => {
    const near: string[] = [], far: string[] = [], drops: string[] = [];
    for (let i = 0; i < n * k; i++) { const sp = (storm ? 70 : 52) + rand(S, `s${i}`) * 26, l = (storm ? 92 : 66) + rand(S, `l${i}`) * 50, sl = storm ? 0.34 : 0.15, y = ((rand(S, `y${i}`) * 2300 + frame * sp) % 2300) - 200, x = (((rand(S, `x${i}`) * 1500 - y * sl) % 1500) + 1500) % 1500 - 200; (i % 3 ? far : near).push(`M${f1(x)} ${f1(y)}l${f1(-l * sl)} ${f1(l)}`); }
    for (let i = 0; i < 14 * k; i++) { const p = 12, u = ((frame + i * 5) % p) / p, c = Math.floor((frame + i * 5) / p), x = rand(S + c, `dx${i}`) * W, y = 1400 + rand(S + c, `dy${i}`) * 440, r = 6 + u * 22; drops.push(`M${f1(x - r)} ${f1(y)}a${f1(r)} ${f1(r * 0.26)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r * 0.26)} 0 1 0 ${f1(-2 * r)} 0`); }
    return <g fill="none" stroke={LIT} strokeLinecap="round"><path d={far.join("")} strokeWidth={2} opacity={0.36} /><path d={near.join("")} strokeWidth={3.4} opacity={0.6} /><path d={drops.join("")} strokeWidth={2.2} opacity={0.5} /></g>;
  };
  if (kind === "rain") return rain(90, false);
  if (kind === "storm") { const t = (frame + 40) % 76, c = Math.floor((frame + 40) / 76), x = 180 + rand(S + c, "b") * 700, fade = t < 12 ? 1 - t / 12 : 0; return <g>{fade > 0 ? <g><rect width={W} height={H} fill={L.glow[0]} opacity={fade * 0.16} /><path d={`M${f1(x)} -10L${f1(x - 70)} 250L${f1(x + 6)} 236L${f1(x - 86)} 520L${f1(x + 96)} 196L${f1(x + 22)} 206L${f1(x + 104)} -10Z`} fill={L.glow[0]} opacity={fade} /></g> : null}{rain(140, true)}</g>; }
  if (kind === "snow") { let d = ""; for (let i = 0; i < 60 * k; i++) { const r = 5 + rand(S, `r${i}`) * 11, y = ((rand(S, `y${i}`) * 2100 + frame * (2 + r * 0.28)) % 2100) - 90, x = rand(S, `x${i}`) * W + Math.sin(frame / 26 + i) * 24; for (let a = 0; a < 3; a++) { const q = (a / 3) * Math.PI + i, c = Math.cos(q) * r, s = Math.sin(q) * r; d += `M${f1(x - c)} ${f1(y - s)}L${f1(x + c)} ${f1(y + s)}`; } } return <path d={d} fill="none" stroke={L.glow[0]} strokeWidth={3.6} strokeLinecap="round" opacity={0.85} />; }
  if (kind === "wind" || kind === "dust") { let d = ""; for (let i = 0; i < 10 * k; i++) { const sp = 15 + rand(S, `s${i}`) * 9, x = ((rand(S, `x${i}`) * 1900 + frame * sp) % 1900) - 520, y = 160 + (i / 10) * 1260 + rand(S, `y${i}`) * 90, l = 190 + rand(S, `l${i}`) * 170; d += `M${f1(x)} ${f1(y)}q${f1(l * 0.4)} -26 ${f1(l * 0.7)} -4t${f1(l * 0.5)} -6${i % 2 ? "q46 -14 38 -44q-14 -24 -36 -8q-10 16 8 22" : ""}`; } return <path d={d} fill="none" stroke={LIT} strokeWidth={4} strokeLinecap="round" opacity={0.6} />; }
  // a second, thin cloth drifting by: bands that fade at both edges
  if (kind === "fog") return <g><defs><linearGradient id="lsFog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={LIT} stopOpacity={0} /><stop offset="0.5" stopColor={LIT} stopOpacity={0.42} /><stop offset="1" stopColor={LIT} stopOpacity={0} /></linearGradient></defs>{[0, 1, 2, 3].map((i) => { const y = 640 + i * 250, x = Math.sin(frame / 90 + i * 1.7) * 90 - 160; return <path key={i} transform={`translate(${f1(x)} ${y})`} d="M0 40Q200 -20 420 30T860 20T1400 40V300Q1180 350 940 300T440 320T0 290Z" fill="url(#lsFog)" opacity={f1(0.95 * k)} />; })}</g>;
  return undefined;
}
