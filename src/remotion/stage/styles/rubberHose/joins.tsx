import React from "react";
import { H, W } from "../../catalog";
import type { ArtStyle } from "../common";
import { BONE, INK, poster } from "./ink";
import { iris, ringOf } from "./over";
import { show } from "./show";

/** The two cuts of this film (transitions/styles/rubberHose.ts): the iris, and a great wheel that rolls through the picture and has another place behind it. */
const f1 = (v: number) => v.toFixed(1), clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const Sheet: React.FC<{ children: React.ReactNode }> = ({ children }) => <svg viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>{children}</svg>;
export const join: NonNullable<ArtStyle["join"]> = ({ id, half, k }) => {
  const s = show();
  if (id === "hose_iris") { const c = ringOf(s), q = s.lead, x = half === "out" && q ? q.x : c.x, y = half === "out" && q ? q.y : c.y, small = half === "out" && q ? Math.max(170, q.r * 1.7) : 200; return <Sheet>{iris(x, y, half === "out" ? (k < 0.45 ? 1300 - (1300 - small) * (1 - (1 - k / 0.45) ** 3) : k < 0.78 ? small : small * (1 - ((k - 0.78) / 0.22) ** 2)) : 1500 * clamp(k) ** 1.6, s.g)}</Sheet>; }
  if (id !== "hose_pass") return null;
  // its hub crosses the middle at the cut; the wheel alone covers the picture for that moment
  const u = half === "out" ? (k - 1) * 1.15 : k * 1.15, R = 1420, x = W / 2 + u * (R + W * 0.62), turn = (x / R) * 57.3, red = poster("#c4432f");
  return <Sheet><g transform={`translate(${f1(x)} ${f1(H * 0.52)}) rotate(${f1(turn)})`}><circle r={R} fill={INK} /><circle r={R - 70} fill={red} /><circle r={R - 130} fill={INK} />{[0, 1, 2, 3, 4, 5, 6, 7].map((i) => <path key={i} transform={`rotate(${i * 45})`} d={`M-34 -150Q-70 ${-R * 0.5} -46 ${-(R - 150)}H46Q70 ${-R * 0.5} 34 -150Z`} fill={i % 2 ? BONE : poster("#e3ad3b")} stroke={INK} strokeWidth={12} strokeLinejoin="round" />)}<circle r={190} fill={red} stroke={INK} strokeWidth={26} /><circle r={70} fill={BONE} stroke={INK} strokeWidth={18} /></g></Sheet>;
};
