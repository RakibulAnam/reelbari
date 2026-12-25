import React from "react";
import { rand } from "../../seed";
import { H, W } from "../../catalog";
import { BONE, line, stockNow } from "./ink";
import { grainTile } from "./tile";

/**
 * Weather, painted with the brush the backdrops were painted with, and the film the whole thing was shot on: corners a
 * little darker, a grain that changes every third frame, a scratch that stays for a while, a speck of dust. All of it lies
 * under the words and none of it flickers: brightness never changes from frame to frame.
 */
const f1 = (v: number) => v.toFixed(1);
export const Film: React.FC<{ frame: number; uid: string }> = ({ frame, uid }) => {
  const c = Math.floor(frame / 3), s = Math.floor(frame / 54), x = 90 + rand(s, "sx") * 900, t = (frame % 54) / 54, dust = rand(c, "d");
  const st = stockNow();
  return (<>
    {/* the silver film: whatever a story brings with it, the colour goes out of the whole picture at once */}
    {st === "silver" ? <div style={{ position: "absolute", inset: 0, background: "#8a8273", mixBlendMode: "color", opacity: 0.66 }} /> : null}
    <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
      <defs>
        <radialGradient id={`${uid}edge`} gradientUnits="userSpaceOnUse" cx={0} cy={0} r={1} gradientTransform="translate(540 940) scale(860 1300)"><stop offset="0.5" stopColor="#2a170c" stopOpacity={0} /><stop offset="0.8" stopColor="#2a170c" stopOpacity={0.14} /><stop offset="1" stopColor="#1c0f08" stopOpacity={0.44} /></radialGradient>
        <pattern id={`${uid}grain`} width={300} height={300} patternUnits="userSpaceOnUse" patternTransform={`translate(${Math.floor(rand(c, "gx") * 300)} ${Math.floor(rand(c, "gy") * 300)})`}><image href={grainTile()} width={300} height={300} preserveAspectRatio="none" /></pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${uid}edge)`} />
      <rect width={W} height={H} fill={`url(#${uid}grain)`} />
      {rand(s, "on") < 0.7 ? <path d={`M${f1(x + Math.sin(frame / 7) * 2)} -5L${f1(x + 5)} ${H + 5}`} {...line(2, BONE)} opacity={0.3 * Math.sin(t * Math.PI)} /> : null}
      {dust < 0.4 ? <g fill="#2a1a10" opacity={0.55}>{[0, 1, 2].map((i) => <circle key={i} cx={f1(rand(c, `x${i}`) * W)} cy={f1(rand(c, `y${i}`) * H)} r={f1(1.6 + rand(c, `r${i}`) * 3)} />)}</g> : null}
    </svg></>
  );
};

export function weather(kind: string, frame: number, seed: number, k: number): React.ReactNode | undefined {
  if (k < 0.01) return null;
  const S = seed * 17;
  const rain = (n: number, storm: boolean) => {
    const near: string[] = [], far: string[] = [], drops: string[] = [];
    for (let i = 0; i < n * k; i++) { const sp = (storm ? 62 : 46) + rand(S, `s${i}`) * 22, l = (storm ? 74 : 50) + rand(S, `l${i}`) * 36, sl = storm ? 0.34 : 0.14, y = ((rand(S, `y${i}`) * 2300 + frame * sp) % 2300) - 200, x = (((rand(S, `x${i}`) * 1500 - y * sl) % 1500) + 1500) % 1500 - 200; (i % 3 ? far : near).push(`M${f1(x)} ${f1(y)}l${f1(-l * sl)} ${f1(l)}`); }
    // every drop lands in a little crown
    for (let i = 0; i < 13 * k; i++) { const p = 12, u = ((frame + i * 5) % p) / p, c = Math.floor((frame + i * 5) / p), x = rand(S + c, `dx${i}`) * W, y = 1420 + rand(S + c, `dy${i}`) * 420; drops.push(`M${f1(x - 10 - u * 18)} ${f1(y - 6 - u * 14)}q-6 -8 -12 -5M${f1(x + 10 + u * 18)} ${f1(y - 6 - u * 14)}q6 -8 12 -5M${f1(x)} ${f1(y - 12 - u * 16)}v-10`); }
    return <g><rect width={W} height={H} fill="#1f5a66" opacity={(storm ? 0.26 : 0.13) * k} /><path d={far.join("")} {...line(3.2, "#d5ece4")} opacity={0.55} /><path d={near.join("")} {...line(5, "#f6faea")} opacity={0.72} /><path d={drops.join("")} {...line(4, "#f6faea")} opacity={0.8} /></g>;
  };
  if (kind === "rain") return rain(72, false);
  if (kind === "storm") { const t = (frame + 40) % 76, c = Math.floor((frame + 40) / 76), x = 180 + rand(S + c, "b") * 700; return <g>{rain(115, true)}{t < 9 ? <path d={`M${f1(x)} -10L${f1(x - 70)} 250L${f1(x + 6)} 236L${f1(x - 86)} 520L${f1(x + 96)} 196L${f1(x + 22)} 206L${f1(x + 104)} -10Z`} fill="#f3cf62" stroke="#211712" strokeWidth={8} strokeLinejoin="round" /> : null}</g>; }
  if (kind === "snow") return <g fill={BONE} stroke="#8c8878" strokeWidth={2.4}>{[...Array(Math.round(58 * k))].map((_, i) => { const r = 5 + rand(S, `r${i}`) * 11, y = ((rand(S, `y${i}`) * 2100 + frame * (2 + r * 0.3)) % 2100) - 90, x = rand(S, `x${i}`) * W + Math.sin(frame / 26 + i) * 26; return <circle key={i} cx={f1(x)} cy={f1(y)} r={f1(r)} />; })}</g>;
  if (kind === "wind" || kind === "dust") { let d = ""; for (let i = 0; i < 9 * k; i++) { const sp = 15 + rand(S, `s${i}`) * 9, x = ((rand(S, `x${i}`) * 1700 + frame * sp) % 1700) - 420, y = 160 + (i / 9) * 1260 + rand(S, `y${i}`) * 90, l = 170 + rand(S, `l${i}`) * 150; d += `M${f1(x)} ${f1(y)}q${f1(l * 0.4)} -26 ${f1(l * 0.7)} -4t${f1(l * 0.5)} -6q46 -14 38 -44q-14 -24 -36 -8q-10 16 8 22`; } return <g>{kind === "dust" ? <rect width={W} height={H} fill="#c79a62" opacity={0.2 * k} /> : null}<path d={d} {...line(5, kind === "dust" ? "#8a5f36" : BONE)} opacity={0.75} /></g>; }
  if (kind === "fog") return <g>{[...Array(5)].map((_, i) => { const y = 640 + i * 210, x = Math.sin(frame / 90 + i * 1.7) * 70 - 160, d = `M${f1(x)} ${y}${[...Array(9)].map(() => "q38 -30 78 0t78 0").join("")}V${y + 110}H${f1(x)}Z`; return <path key={i} d={d} fill="#e6dcc2" opacity={0.26 * k} />; })}</g>;
  return undefined;
}
