import React from "react";
import { H, W } from "../../catalog";
import type { ArtStyle } from "../common";
import { Needle } from "./border";
import { CLOTH, GOLD, GREEN, INK, MAGENTA, RED } from "./thread";

/** How this cloth goes from one place to the next (transitions/styles/nakshiKantha.ts): it is rolled on, sewn over row by row, folded over to its pale back, or gathered up on one thread. The cut lies in the middle of it, with half of either picture still to be seen: never a blank cloth. */
const f1 = (v: number) => (Math.round(v * 10) / 10).toString(), ease = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); }, none = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const, BACK = "#e4d6b8";
/** the strip that goes ahead of a new length of cloth, upright */
const Edge: React.FC<{ x: number }> = ({ x }) => { let a = "", b = "", c = "", e = ""; for (let i = 0, y = 8; y < H; y += 26, i++) { const s = i % 2 ? 8 : -8; a += `M${20 + s} ${y}l${-2 * s} 19`; b += `M${116 + s} ${y}l${-2 * s} 19`; } for (let i = 0; i < 17; i++) { const y = 56 + i * 118; for (let k = 0; k < 8; k++) { const q = (k / 8) * Math.PI * 2, co = Math.cos(q), s = Math.sin(q); c += `M${f1(68 + co * 14)} ${f1(y + s * 14)}L${f1(68 + co * 32)} ${f1(y + s * 32)}`; } e += `M68 ${y}v1`; } return <g transform={`translate(${f1(x)} 0)`}><rect width={136} height={H} fill={CLOTH} /><rect x={-26} width={26} height={H} fill="#3a1a28" opacity={0.16} /><g {...none} strokeWidth={6}><path d={a} stroke={RED} /><path d={b} stroke={GREEN} /><path d={c} stroke={MAGENTA} strokeWidth={8} /><path d={e} stroke={GOLD} strokeWidth={17} /></g><path d={`M2 0V${H}M134 0V${H}`} {...none} stroke={INK} strokeWidth={5} strokeDasharray="20 6" /></g>; };
const weave = (c: string) => { let d = ""; for (let r = 0; r < 44; r++) for (let x = r % 2 ? 0 : 26; x < W; x += 76) d += `M${x} ${20 + r * 44}h30`; return <g><rect width={W} height={H} fill={c} /><path d={d} {...none} stroke="#fffaf0" strokeWidth={5} /></g>; };
const SHEET = weave(CLOTH), REAR = (() => { let d = "", k = ""; for (let i = 0; i < 90; i++) { const x = (i * 397) % W, y = (i * 733) % H, l = 18 + ((i * 37) % 40); d += `M${x} ${y}l${l} ${((i * 13) % 24) - 12}`; if (i % 6 === 0) k += `M${x} ${y}q14 26 -4 40`; } return <g>{weave(BACK)}<path d={d} {...none} stroke="#b9767a" strokeWidth={5} /><path d={k} {...none} stroke={GREEN} strokeWidth={5} /></g>; })();
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k, dir, uid }) => {
  const sheet = (n: React.ReactNode) => <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{n}</svg>, out = half === "out", u = ease(k), flip = dir < 0 ? `translate(${W} 0) scale(-1 1)` : undefined;
  if (id === "kantha_unroll") { const far = W + 40, x = out ? far - (far - W * 0.44) * u : W * 0.44 - (W * 0.44 + 150) * u; return sheet(<g transform={flip}>{out ? <g transform={`translate(${f1(x + 130)} 0)`}>{SHEET}</g> : null}<Edge x={x} /></g>); }
  if (id === "kantha_sewover") {
    // rows of cream thread, each a little behind the one above it; then the same rows are drawn out again
    const n = 32, h = H / n, rows = Array.from({ length: n }, (_, i) => { const lag = ((i * 7) % 5) * 0.06, v = Math.max(0, Math.min(1, k * 1.3 - lag)), l = (i % 2) ^ (out ? 0 : 1); return { y: (i + 0.5) * h, a: (out ? 0 : 0.5 + v * 0.5) * (W + 80) - 40, b: (out ? v * 0.5 : 1) * (W + 80) - 40, l }; }).filter((r) => r.b - r.a > 2), p = (r: (typeof rows)[number], x: number) => (r.l ? W - x : x);
    return sheet(<g transform={flip}><path d={rows.map((r) => `M${f1(p(r, r.a))} ${f1(r.y)}H${f1(p(r, r.b))}`).join("")} fill="none" stroke={CLOTH} strokeWidth={h + 3} /><path d={rows.map((r) => `M${f1(p(r, r.a))} ${f1(r.y)}H${f1(p(r, r.b))}`).join("")} {...none} stroke={RED} strokeWidth={9} strokeDasharray="34 22" />{rows.filter((_, i) => i % 6 === 3).map((r) => { const x = out ? r.b : r.a; return x > -30 && x < W + 30 ? <Needle key={r.y} x={p(r, x) + (r.l ? -30 : 30)} y={r.y} rot={r.l ? 180 : 0} /> : null; })}</g>);
  }
  if (id === "kantha_turncloth") {
    // a corner is taken and laid over: one sees the back, with its loose ends
    const s = (out ? u : 1 - u) * 1560, a = (q: number) => `${f1(q)} ${H}L0 ${f1(H - q)}`; if (s < 4) return null;
    return sheet(<g transform={out ? flip : dir < 0 ? undefined : `translate(${W} 0) scale(-1 1)`}><clipPath id={`${uid}tc`}><path d={`M-10 ${H + 10}L${a(s)}L-10 ${f1(H - s)}Z`} /></clipPath><g clipPath={`url(#${uid}tc)`}>{REAR}</g><path d={`M${a(s)}`} {...none} stroke="#3a1a28" strokeWidth={40} opacity={0.16} /><path d={`M${a(s)}`} {...none} stroke={RED} strokeWidth={14} strokeDasharray="30 14" /></g>);
  }
  if (id !== "kantha_pullthread") return null;
  // one thread is pulled, and the cloth gathers up on it from above and below
  const g = (out ? u : 1 - u) * 0.56, y = 960, w = (x: number) => 26 * Math.sin(x / 42) * (0.4 + g), top = Array.from({ length: 31 }, (_, i) => `${i * 36} ${f1((y + 6) * g + w(i * 36) * (g < 1 ? 1 : 0))}`), low = Array.from({ length: 31 }, (_, i) => `${i * 36} ${f1(H - (y + 6) * g + w(i * 36 + 60) * (g < 1 ? 1 : 0))}`); let folds = ""; for (let i = 1; i < 30; i++) { const x = i * 36, l = (y - 20) * g; folds += `M${f1(x + (x - 540) * 0.1)} 0Q${x} ${f1(l * 0.6)} ${x} ${f1(l)}M${f1(x + (x - 540) * 0.1)} ${H}Q${x} ${f1(H - l * 0.6)} ${x} ${f1(H - l)}`; }
  return sheet(<><path d={`M0 0H${W}V${top[30].split(" ")[1]}L${[...top].reverse().join("L")}Z`} fill={CLOTH} /><path d={`M0 ${H}H${W}V${low[30].split(" ")[1]}L${[...low].reverse().join("L")}Z`} fill={CLOTH} /><path d={folds} {...none} stroke="#c9b48e" strokeWidth={6} strokeDasharray="30 9" /><path d={`M-20 ${y}H${f1(out ? W * Math.min(1, k * 1.6) + 20 : W + 20)}`} {...none} stroke={RED} strokeWidth={12} strokeDasharray="34 14" strokeDashoffset={f1(-k * 220)} />{out ? <Needle x={W * Math.min(1, k * 1.6) + 40} y={y} rot={0} /> : null}</>);
};
