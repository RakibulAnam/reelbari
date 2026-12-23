import React from "react";
import { rand } from "../../seed";
import { FLOOR, H, W } from "../../catalog";
import { line } from "./pen";

/**
 * A room at night on the page: dark-blue pen hatching gathers in the corners and along the floor's edge, and what the
 * lamp reaches is gone over with the yellow marker. It lies on the room only, behind whoever stands in it, so people keep
 * their full colours. Every line is worked out once; nothing moves.
 */
const f1 = (v: number) => v.toFixed(1);
const PAD = 320;
/** short pen strokes crossed over each other, thicker towards the corners and none in the middle (all one way and all over they would be rain) */
const HATCH = (() => {
  const out: string[][] = [[], [], []];
  for (let way = 0; way < 2; way++) for (let row = 0; row < 40; row++) for (let i = 0; i < 74; i++) {
    const s = way * 5000 + row * 100 + i, x = -PAD + i * 23.5 + rand(s, "nx") * 9, y = -PAD + row * 64 + rand(s, "ny") * 14, l = 66 + rand(s, "nl") * 18;
    // how deep in a corner: 1 and more at the page's own corners
    const far = Math.min(1.6, (Math.abs(x - W / 2) / 540) ** 2.2 * 0.62 + (Math.abs(y - 900) / 960) ** 2.4 * 0.62) + rand(Math.floor(s / 4), "nk") * 0.06; if (far < (way ? 0.86 : 0.6)) continue;
    const d = way ? -1 : 1; out[far > 0.98 ? 2 : far > 0.78 ? 1 : 0].push(`M${f1(x + l * 0.36 * d)} ${f1(y)}L${f1(x - l * 0.36 * d)} ${f1(y + l)}`);
  }
  return out.map((q) => q.join(""));
})();
const PAGE = `M${-PAD} ${-PAD}H${W + PAD}V${H + PAD}H${-PAD}Z`;
type Lamp = { x: number; y: number };
/** what the lamp lights: a cone from the bulb and a pool on the floor, with an edge drawn by hand */
const pool = ({ x, y }: Lamp): string => { const b = FLOOR + 470, at = (dx: number, yy: number) => `${f1(x + dx)} ${f1(yy)}`; return `M${at(-34, y - 34)}Q${at(0, y - 66)} ${at(34, y - 34)}Q${at(250, y + 420)} ${at(520, b - 190)}Q${at(590, b - 20)} ${at(210, b + 26)}Q${at(-120, b + 44)} ${at(-400, b - 12)}Q${at(-600, b - 70)} ${at(-506, b - 200)}Q${at(-262, y + 400)} ${at(-34, y - 34)}Z`; };
/** the marker's own strokes in it, wide and slanting, none quite reaching the edge */
const swipes = ({ x, y }: Lamp): string => { let d = ""; const b = FLOOR + 400; for (let i = 0; i < 13; i++) { const yy = y + 60 + ((b - y - 60) * i) / 12, k = (yy - y) / (b - y), half = 40 + 430 * k; d += `M${f1(x - half * (0.86 + rand(i, "a") * 0.16))} ${f1(yy + 34)}L${f1(x + half * (0.84 + rand(i, "b") * 0.16))} ${f1(yy - 34)}`; } return d; };
const kept = new Map<string, React.ReactNode>();
export function nightRoom(lamp: Lamp | null): React.ReactNode {
  const key = lamp ? `${Math.round(lamp.x)}.${Math.round(lamp.y)}` : "", had = kept.get(key); if (had) return had;
  const node = (
    <g>
      <path d={lamp ? PAGE + pool(lamp) : PAGE} fillRule="evenodd" fill="#b9c4ec" style={{ mixBlendMode: "multiply" }} opacity={lamp ? 0.92 : 0.8} />
      {lamp ? <g style={{ mixBlendMode: "multiply" }}><path d={pool(lamp)} fill="#fff0a6" opacity={0.8} /><path d={swipes(lamp)} fill="none" stroke="#ffe15c" strokeWidth={62} strokeLinecap="round" opacity={0.42} /></g> : null}
      {HATCH.map((d, i) => <path key={i} d={d} {...line([3.2, 3.8, 4.4][i], "#31438f")} opacity={[0.34, 0.48, 0.6][i]} />)}
      {lamp ? <g><circle cx={lamp.x} cy={lamp.y} r={62} fill="#ffdc4a" opacity={0.75} /><path d={[...Array(9)].map((_, i) => { const a = (i / 9) * Math.PI * 2 + 0.3, r = 78 + (i % 2) * 8, q = r + 26 + (i % 3) * 8; return `M${f1(lamp.x + Math.cos(a) * r)} ${f1(lamp.y + Math.sin(a) * r)}L${f1(lamp.x + Math.cos(a) * q)} ${f1(lamp.y + Math.sin(a) * q)}`; }).join("")} {...line(5, "#e8a91e")} /></g> : null}
    </g>
  );
  if (kept.size > 12) kept.clear(); kept.set(key, node); return node;
}
