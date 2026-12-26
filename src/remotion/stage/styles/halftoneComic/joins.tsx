import React from "react";
import { H, W } from "../../catalog";
import type { ArtStyle } from "../common";
import { GUTTER, INK } from "./ink";

/** The comic's own cuts (transitions/styles/halftoneComic.ts): four blank panels that come half way in over one place and go off the next, two from either side, and one frame where ink rushes in from all sides before a blow. Whoever is in the middle stays to be seen. */
const f1 = (v: number) => v.toFixed(1), hard = (u: number) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
const BANDS = [["#ffe11a", 0, 430], ["#e4002b", 430, 520], ["#0a6fd6", 950, 440], ["#15101c", 1390, 530]] as const;
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k, dir }) => {
  const sheet = (n: React.ReactNode) => <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{n}</svg>;
  if (id === "comic_panels") return sheet(BANDS.map(([c, y, h], i) => {
    const side = (i % 2 ? 1 : -1) * dir, u = hard((half === "out" ? k : 1 - k) * 1.5 - i * 0.16), x = side * (1 - u * 0.52) * (W + 120), s = i % 2 ? 26 : -26, q = (a: number) => (a / W - 0.5) * 2 * s, y1 = y + h;
    return u <= 0 ? null : <g key={c} transform={`translate(${f1(x)} 0)`}><path d={`M-60 ${f1(y + q(0) + 8)}L${W + 60} ${f1(y + q(W) + 8)}L${W + 60} ${f1(y1 - q(W) - 8)}L-60 ${f1(y1 - q(0) - 8)}Z`} fill={c} stroke={GUTTER} strokeWidth={26} /><path d={`M-60 ${f1(y + q(0) + 14)}L${W + 60} ${f1(y + q(W) + 14)}L${W + 60} ${f1(y1 - q(W) - 14)}L-60 ${f1(y1 - q(0) - 14)}Z`} fill="none" stroke={INK} strokeWidth={11} /></g>;
  }));
  if (id !== "comic_impact") return null;
  if (half === "in" && k > 0.67) return null;
  const white = half === "out", cx = W / 2, cy = 860; let d = "";
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2 + (i % 3) * 0.05, b = 0.03 + (i % 5) * 0.012, r = 300 + ((i * 7) % 11) * 26; d += `M${f1(cx + Math.cos(a) * r)} ${f1(cy + Math.sin(a) * r * 1.35)}L${f1(cx + Math.cos(a - b) * 2300)} ${f1(cy + Math.sin(a - b) * 2300)}L${f1(cx + Math.cos(a + b) * 2300)} ${f1(cy + Math.sin(a + b) * 2300)}Z`; }
  return sheet(<path d={d} fill={white ? INK : "#ffe11a"} stroke={INK} strokeWidth={white ? 0 : 7} />);
};
