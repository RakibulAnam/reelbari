/**
 * Letters as particles (MASTER item 14, A5; research 10 §A5): each grapheme cluster becomes one particle, a whole
 * letter (never a code point, so a conjunct flies as one), that rises off the page and swirls away ("disperse": the
 * Ekushe letters lifting off the placard) or flies in from a swirl and lands in place ("assemble": the alphabet song).
 *
 * The paths are a sum of slow sines with a seeded phase per letter: a cheap stand-in for curl noise that looks like
 * letters riding a breeze and is identical on every render. Small sparks trail each letter while it flies.
 *
 * Rule 31: sacred text is never particle-ised. That is the director's validator's job (it never asks for it); this
 * component draws whatever it is given.
 */
import React from "react";
import { rand } from "../stage/seed";
import { useTextLayout, type TextLayout, type TextStyleSpec } from "./measure";

export type LetterParticlesProps = {
  text: string;
  /** "disperse": in place at 0, gone at 1; "assemble": scattered at 0, in place at 1 */
  mode: "disperse" | "assemble";
  /** 0..1 through the move */
  progress: number;
  x?: number;
  y?: number;
  width?: number;
  style?: TextStyleSpec;
  fill?: string;
  /** spark colour (default: the fill) */
  spark?: string;
  /** where the letters go to or come from: "up" (rising, default), "wind" (to the right), "burst" (outwards) */
  drift?: "up" | "wind" | "burst";
  seed?: number;
  /** a layout from the caller (to hand over from a WriteSvg without a jump) */
  layout?: TextLayout;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeIn = (v: number) => v * v * (3 - 2 * v) * v;

/** Where one letter is at flight share s (0 = home, 1 = far away), as an offset in px plus spin, scale and opacity. */
export function letterFlight(i: number, n: number, s: number, size: number, seed: number, drift: "up" | "wind" | "burst" = "up", home?: { x: number; y: number; cx: number; cy: number }) {
  const r = (k: string) => rand(seed, `lp${i}:${k}`);
  const e = easeIn(clamp01(s));
  const reach = size * (5 + r("reach") * 6);
  let bx: number, by: number;
  if (drift === "wind") {
    bx = reach * 1.3;
    by = -reach * (0.15 + r("lift") * 0.4);
  } else if (drift === "burst" && home) {
    const a = Math.atan2(home.y - home.cy, home.x - home.cx + (r("bx") - 0.5) * size) + (r("ba") - 0.5) * 0.8;
    bx = Math.cos(a) * reach;
    by = Math.sin(a) * reach - reach * 0.3;
  } else {
    bx = (r("side") - 0.5) * reach * 0.9 + ((i / Math.max(1, n - 1)) - 0.5) * size * 2;
    by = -reach * (0.9 + r("lift") * 0.5);
  }
  // the swirl: two slow waves with seeded phases, growing as the letter leaves
  const ph = r("ph") * Math.PI * 2;
  const sw = size * (0.8 + r("sw") * 1.2) * e;
  const dx = bx * e + Math.sin(ph + s * 7.5) * sw;
  const dy = by * e + Math.cos(ph * 1.3 + s * 6.1) * sw * 0.6;
  const rot = (r("rot") - 0.5) * 720 * e;
  const scale = 1 - 0.55 * e;
  const opacity = 1 - clamp01((s - 0.6) / 0.4);
  return { dx, dy, rot, scale, opacity };
}

/** Draws a laid-out text as particles (used by LetterParticles and by the stage when a write ends in particles). */
export const ParticleLayout: React.FC<Omit<LetterParticlesProps, "text" | "width" | "style"> & { layout: TextLayout }> = ({
  layout,
  mode,
  progress,
  x = 0,
  y = 0,
  fill = "#111111",
  spark,
  drift = "up",
  seed = 0,
}) => {
  const ink = layout.clusters.filter((c) => !c.space);
  const n = ink.length;
  if (!n) return null;
  const size = layout.size;
  const P = clamp01(Number.isFinite(progress) ? progress : 1);
  const cx = layout.width / 2;
  const cy = layout.height / 2;
  const font = { fontFamily: layout.family, fontSize: size, fontWeight: layout.weight } as const;
  const sparkFill = spark ?? fill;
  return (
    <g transform={`translate(${x} ${y})`}>
      {ink.map((c, k) => {
        // letters leave one after another (left to right for disperse, landing in reading order for assemble)
        const stagger = 0.45;
        const local = clamp01((P - (k / n) * stagger) / (1 - stagger));
        const s = mode === "disperse" ? local : 1 - local;
        const hx = c.x + c.w / 2;
        const hy = c.y - size * 0.35;
        const f = letterFlight(c.i, n, s, size, seed, drift, { x: hx, y: hy, cx, cy });
        if (f.opacity <= 0.001) return null;
        const sparks: React.ReactNode[] = [];
        if (s > 0.02 && s < 0.98) {
          // a short trail: the same path a moment behind, as fading dots
          for (let j = 1; j <= 4; j++) {
            const b = letterFlight(c.i, n, Math.max(0, s - j * 0.035), size, seed, drift, { x: hx, y: hy, cx, cy });
            sparks.push(<circle key={j} cx={hx + b.dx} cy={hy + b.dy} r={size * 0.05 * (1 - j / 5)} fill={sparkFill} opacity={0.5 * (1 - j / 5) * f.opacity} />);
          }
        }
        return (
          <g key={c.i}>
            {sparks}
            <g transform={`translate(${(hx + f.dx).toFixed(2)} ${(hy + f.dy).toFixed(2)}) rotate(${f.rot.toFixed(1)}) scale(${f.scale.toFixed(3)}) translate(0 ${(size * 0.35).toFixed(2)})`} opacity={f.opacity}>
              <text x={0} y={0} textAnchor="middle" fill={fill} {...font}>
                {c.g}
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
};

/** Text that flies apart into letters, or flies together out of them. */
export const LetterParticles: React.FC<LetterParticlesProps> = ({ text, width, style, layout, ...rest }) => {
  const own = useTextLayout(text, style, width);
  return <ParticleLayout layout={layout ?? own} {...rest} />;
};
