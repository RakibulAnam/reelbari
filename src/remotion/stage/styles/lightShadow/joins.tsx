import React from "react";
import { H, W } from "../../catalog";
import type { ArtStyle } from "../common";
import { shine } from "./light";

/** The lamp as a cut: a circle of light that closes or opens, its edge in three soft steps, and a match that is struck in the dark (transitions/styles/lightShadow.ts). */
const f1 = (v: number) => v.toFixed(1), ease = (u: number) => u * u * (3 - 2 * u);
const round = (x: number, y: number, r: number, c: string) => <g fill={c} fillRule="evenodd">{[[1, 1], [0.86, 0.5], [0.72, 0.3]].map(([k, o]) => { const q = Math.max(0.1, r * k); return <path key={k} opacity={o} d={`M-20 -20H${W + 20}V${H + 20}H-20ZM${f1(x - q)} ${f1(y)}a${f1(q)} ${f1(q)} 0 1 0 ${f1(2 * q)} 0a${f1(q)} ${f1(q)} 0 1 0 ${f1(-2 * q)} 0Z`} />; })}</g>;
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k, uid }) => {
  const S = shine(), c = S?.lamp.black ?? "#0a0608", x = S?.gx ?? W / 2, y = S?.gy ?? 800; void uid;
  if (id === "light_lampdown") return <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{round(x, y, half === "out" ? 60 + 1340 * (1 - k) : 330 + 1300 * k ** 1.3, c)}</svg>;
  if (id !== "light_match") return null;
  if (half === "out") return <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}><rect width={W} height={H} fill={c} opacity={Math.min(1, k * 1.15)} /></svg>;
  // struck, it spits; then its light runs out over everything
  const mx = W / 2, my = 1330, spit = k < 0.3 ? k / 0.3 : 1, r = k < 0.3 ? 120 * spit + 26 * Math.sin(k * 60) : 120 + 2300 * ease((k - 0.3) / 0.7) ** 1.5, out = Math.max(0, 1 - Math.max(0, k - 0.55) / 0.35), fl = 1 + 0.12 * Math.sin(k * 47);
  return <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{round(mx, my, r, c)}<g opacity={out} transform={`translate(${mx} ${my})`}><path d="M-4 6L-46 190H-32L8 10Z" fill="#3a1c0e" /><path d={`M0 ${f1(-92 * fl * spit)}C${f1(34 * spit)} -44 30 6 0 14C-30 6 ${f1(-32 * spit)} -40 0 ${f1(-92 * fl * spit)}Z`} fill="#ffb93f" /><path d={`M0 ${f1(-54 * fl * spit)}C16 -26 14 4 0 8C-14 4 -15 -24 0 ${f1(-54 * fl * spit)}Z`} fill="#fff6d8" /></g></svg>;
};
