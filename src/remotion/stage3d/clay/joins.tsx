import React from "react";
import type { ArtStyle } from "../../stage/styles/common";

/** Clay's joins (transitions/styles/clay.ts), laid over both sides of the cut. Moved on twos, as everything on this table is. */
const W = 1080, H = 1920, f1 = (n: number) => Math.round(n * 10) / 10;
const ease = (u: number) => u * u * (3 - 2 * u), full: React.CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };
/** a lump with an edge pressed by fingers */
const lump = (cx: number, cy: number, rx: number, ry: number, turn: number) => { const n = 22, p = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = 1 + 0.05 * Math.sin(i * 2.7 + turn) + 0.04 * Math.sin(i * 5.1 + turn * 2); return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]; }); return `${p.map(([x, y], i) => { const [u, v] = p[(i + 1) % n]; return `${i ? "Q" : `M${f1((p[n - 1][0] + x) / 2)} ${f1((p[n - 1][1] + y) / 2)}Q`}${f1(x)} ${f1(y)} ${f1((x + u) / 2)} ${f1((y + v) / 2)}`; }).join("")}Z`; };
const Squash: React.FC<{ half: "out" | "in"; k: number; uid: string }> = ({ half, k, uid }) => {
  // out: it drops, sits a moment as a ball, and is pressed until it is all there is. In: it is pulled together again and up out of the picture
  let cx = W / 2, cy = H * 0.52, rx = 230, ry = 230; const turn = half === "out" ? 0 : 2;
  if (half === "out") { if (k <= 0.38) { const u = k / 0.38; cy = -260 + (H * 0.52 + 260) * u * u; rx = 205; ry = 262; } else { const u = ease(Math.min(1, (k - 0.38) / 0.52)); rx = 270 + u * 900; ry = 190 + u * 1420; } }
  else { const u = ease(Math.min(1, k / 0.62)), v = Math.max(0, (k - 0.62) / 0.38); rx = 1170 - u * 950; ry = 1610 - u * 1370; cy -= v * v * (H * 0.52 + 400); cx += u * 40; ry *= 1 + v * 0.35; rx *= 1 - v * 0.2; }
  const id = `${uid}sq${half}`, ridge = (r: number) => lump(cx + rx * 0.12, cy - ry * 0.08, Math.min(rx, 420) * r, Math.min(ry, 520) * r, turn + r * 2);
  return <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={full}>
    <defs><radialGradient id={id} gradientUnits="userSpaceOnUse" cx={cx - rx * 0.35} cy={cy - ry * 0.45} r={Math.max(rx, ry) * 1.5}><stop offset="0" stopColor="#e58a62" /><stop offset="0.5" stopColor="#bd5a3c" /><stop offset="1" stopColor="#7d3325" /></radialGradient></defs>
    <path d={lump(cx + 26, cy + 44, rx * 1.02, ry * 1.02, turn)} fill="#1e0f0c" opacity={0.3} /><path d={lump(cx, cy, rx, ry, turn)} fill={`url(#${id})`} />
    {[0.62, 0.5, 0.38, 0.27, 0.16, 0.07].map((r) => <path key={r} d={ridge(r)} fill="none" stroke="#8a3b29" strokeWidth={9} opacity={0.34} />)}
  </svg>;
};
/** a band that crosses the picture; at the cut it covers all of it. From the right to the left in both halves */
const across = (half: "out" | "in", k: number, wide: number) => { const u = half === "out" ? ease(k) * 0.5 : 0.5 + ease(k) * 0.5; return W - u * (W + wide); };
const Turntable: React.FC<{ half: "out" | "in"; k: number }> = ({ half, k }) => {
  const wide = W + 620, x = across(half, k, wide), layer = (l: number, w: number, a: string, b: string, c: string): React.CSSProperties => ({ position: "absolute", top: -20, bottom: -20, left: l, width: w, borderRadius: 40, background: `linear-gradient(90deg, ${a}, ${b} 45%, ${c})` });
  const edge = (l: number, turn: boolean) => <div style={{ position: "absolute", top: 0, bottom: 0, left: l, width: 260, transform: turn ? "scaleX(-1)" : undefined }}><div style={layer(0, 104, "#a87350", "#d9a678", "#8e5a3c")} /><div style={layer(92, 84, "#d8c09a", "#f6e6c8", "#c2a57c")} /><div style={layer(164, 100, "#7c3f2c", "#a9583c", "#4a231b")} /></div>;
  return <div style={{ position: "absolute", top: 0, bottom: 0, left: x, width: wide }}>
    <div style={{ position: "absolute", top: 0, bottom: 0, left: 240, right: 240, background: "radial-gradient(60% 45% at 50% 42%, #6b4638, #34212a 60%, #1f1318)" }} />{edge(0, false)}{edge(wide - 260, true)}
  </div>;
};
const Pass: React.FC<{ half: "out" | "in"; k: number }> = ({ half, k }) => { const wide = W + 1000; return <div style={{ position: "absolute", top: 0, bottom: 0, left: across(half, k, wide), width: wide, background: "linear-gradient(90deg, rgba(74,45,34,0), rgba(74,45,34,.55) 13%, #4a2d22 24%, #7a4c36 50%, #3a231c 76%, rgba(58,35,28,.55) 87%, rgba(58,35,28,0))" }} />; };
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k: k0, uid }) => {
  // (the last step before the cut and the first after it cover the picture whole)
  const n = id === "clay_pass" ? 5 : id === "clay_turntable" ? 6 : 8, k = id === "clay_pass" ? k0 : half === "out" ? Math.min(1, Math.ceil((k0 * n) / 2 - 1e-6) / (n / 2)) : Math.floor((k0 * n) / 2 + 1e-6) / (n / 2);
  return id === "clay_squash" ? <Squash half={half} k={k} uid={uid} /> : id === "clay_turntable" ? <Turntable half={half} k={k} /> : id === "clay_pass" ? <Pass half={half} k={k} /> : null;
};
