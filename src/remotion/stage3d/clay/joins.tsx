import React from "react";
import type { ArtStyle } from "../../stage/styles/common";

/** Clay's joins (transitions/styles/clay.ts), laid over both sides of the cut, which lies where the thing that goes by is in the middle: it hides who jumps, never the whole picture. Moved on twos, as everything on this table is. */
const W = 1080, H = 1920, f1 = (n: number) => Math.round(n * 10) / 10;
const ease = (u: number) => u * u * (3 - 2 * u), full: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
/** a lump with an edge pressed by fingers */
const lump = (cx: number, cy: number, rx: number, ry: number, turn: number) => { const n = 22, p = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = 1 + 0.05 * Math.sin(i * 2.7 + turn) + 0.04 * Math.sin(i * 5.1 + turn * 2); return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; }); return `${p.map(([x, y], i) => { const [u, v] = p[(i + 1) % n]; return `${i ? "Q" : `M${f1((p[n - 1][0] + x) / 2)} ${f1((p[n - 1][1] + y) / 2)}Q`}${f1(x)} ${f1(y)} ${f1((x + u) / 2)} ${f1((y + v) / 2)}`; }).join("")}Z`; };
const Squash: React.FC<{ half: "out" | "in"; k: number; uid: string }> = ({ half, k, uid }) => {
  // out: it drops, sits a moment as a ball, and is pressed until it lies there broad and flat. In: it is pulled together again and up out of the picture
  let cx = W / 2, cy = H * 0.52, rx = 230, ry = 230; const turn = half === "out" ? 0 : 2;
  if (half === "out") { if (k <= 0.38) { const u = k / 0.38; cy = -260 + (H * 0.52 + 260) * u * u; rx = 205; ry = 262; } else { const u = ease(Math.min(1, (k - 0.38) / 0.52)); rx = 270 + u * 200; ry = 190 + u * 620; } }
  else { const u = ease(Math.min(1, k / 0.62)), v = Math.max(0, (k - 0.62) / 0.38); rx = 470 - u * 250; ry = 810 - u * 570; cy -= v * v * (H * 0.52 + 400); cx += u * 40; ry *= 1 + v * 0.35; rx *= 1 - v * 0.2; }
  const id = `${uid}sq${half}`, ridge = (r: number) => lump(cx + rx * 0.12, cy - ry * 0.08, Math.min(rx, 420) * r, Math.min(ry, 520) * r, turn + r * 2);
  return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={full}>
    <defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx - rx * 0.35} cy={cy - ry * 0.45} r={Math.max(rx, ry) * 1.5}><stop offset="0" stopColor="#e58a62" /><stop offset="0.5" stopColor="#bd5a3c" /><stop offset="1" stopColor="#7d3325" /></radialGradient></defs>
    <path d={lump(cx + 26, cy + 44, rx * 1.02, ry * 1.02, turn)} fill="#1e0f0c" opacity={0.3} /><path d={lump(cx, cy, rx, ry, turn)} fill={`url(#${id})`} />
    {[0.62, 0.5, 0.38, 0.27, 0.16, 0.07].map((r) => <path key={r} d={ridge(r)} fill="none" stroke="#8a3b29" strokeWidth={9} opacity={0.34} />)}
  </svg>;
};
/** a band that crosses the picture; at the cut it stands in the middle. From the right to the left in both halves */
const across = (half: "out" | "in", k: number, wide: number) => { const u = half === "out" ? ease(k) * 0.5 : 0.5 + ease(k) * 0.5; return W - u * (W + wide); };
const Band: React.FC<{ x: number; id: string; w: number; stops: readonly (readonly [number, string, number?])[]; children?: React.ReactNode }> = ({ x, id, w, stops, children }) => <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={full}><defs><linearGradient id={id}>{stops.map(([o, c, a]) => <stop key={o} offset={o} stopColor={c} stopOpacity={a ?? 1} />)}</linearGradient></defs><g transform={`translate(${f1(x)} 0)`}>{children}<rect y={-20} width={w} height={H + 40} fill={`url(#${id})`} /></g></svg>;
const Turntable: React.FC<{ half: "out" | "in"; k: number; uid: string }> = ({ half, k, uid }) => {
  // the edge of the round board: its three layers, a little of the dusk behind it, and the edge of the next one
  const wide = 700, l: readonly (readonly [number, string])[] = [[0, "#8a5a3c"], [0.07, "#d9a678"], [0.13, "#8e5a3c"], [0.135, "#d8c09a"], [0.19, "#f6e6c8"], [0.24, "#c2a57c"], [0.245, "#7c3f2c"], [0.31, "#a9583c"], [0.37, "#4a231b"], [0.375, "#34212a"], [0.5, "#6b4638"]];
  return <Band x={across(half, k, wide)} id={`${uid}tt${half}`} w={wide} stops={[...l, ...l.slice(0, -1).reverse().map(([o, c]) => [1 - o, c] as const)]} />;
};
const Pass: React.FC<{ half: "out" | "in"; k: number; uid: string }> = ({ half, k, uid }) => <Band x={across(half, k, 860)} id={`${uid}ps${half}`} w={860} stops={[[0, "#4a2d22", 0], [0.13, "#4a2d22", 0.55], [0.26, "#4a2d22"], [0.5, "#7a4c36"], [0.74, "#3a231c"], [0.87, "#3a231c", 0.55], [1, "#3a231c", 0]]} />;
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k: k0, uid }) => {
  // (on twos: the last step before the cut and the first after it are the same place)
  const n = id === "clay_pass" ? 5 : id === "clay_turntable" ? 6 : 8, k = id === "clay_pass" ? k0 : half === "out" ? Math.min(1, Math.ceil((k0 * n) / 2 - 1e-6) / (n / 2)) : Math.floor((k0 * n) / 2 + 1e-6) / (n / 2);
  return id === "clay_squash" ? <Squash half={half} k={k} uid={uid} /> : id === "clay_turntable" ? <Turntable half={half} k={k} uid={uid} /> : id === "clay_pass" ? <Pass half={half} k={k} uid={uid} /> : null;
};
