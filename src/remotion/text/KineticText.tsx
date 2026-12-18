/**
 * Text with effects, drawn in SVG (MASTER §1.7.7, A5): scramble, glitch, melt, shuffle, redact, counter, flicker,
 * plus typewriter, bounce_in and shake. The maths lives in fx.ts; this file only draws.
 *
 * While no effect is running the text is drawn line by line as plain <text>, so resting text is exactly what the
 * browser's shaper makes of it. While an effect runs, each grapheme cluster is its own <text>, centred in the box
 * the layout measured for it, so letters can move, swap and scale without a conjunct ever being cut.
 *
 * The component is a <g>: mount it inside any SVG (the 2D stage, a placard, the sheet). It is driven by time in
 * seconds (`sec` into a `shotSec`-long shot) rather than useCurrentFrame, so the stage can pass its own shot clock.
 */
import React from "react";
import type { TextFx } from "../stage/types";
import { clusterLook, fxActive, readKineticFx, type KineticFx } from "./fx";
import { useTextLayout, type TextLayout, type TextStyleSpec } from "./measure";

export type KineticTextProps = {
  text: string;
  /** contract effects (Write.fx, title.fx) or the extra kinetic kinds */
  fx?: readonly (TextFx | KineticFx)[];
  /** seconds into the shot, and the shot's length (effect t and d are shares of it) */
  sec: number;
  shotSec: number;
  /** top-left of the text box in the parent SVG's units, and its width (lines wrap inside it) */
  x?: number;
  y?: number;
  width?: number;
  style?: TextStyleSpec;
  fill?: string;
  /** an outline under the fill (stickers, titles) */
  stroke?: string;
  strokeWidth?: number;
  /** the shot's seed (seed.ts), so scrambles and glitches differ between shots but not between renders */
  seed?: number;
  /** a layout measured by the caller (WriteSvg shares one); otherwise measured here */
  layout?: TextLayout;
  opacity?: number;
};

/** Draws a laid-out text, effects applied. Exposed so WriteSvg can draw inside its reveal mask with one layout. */
export const KineticLayout: React.FC<Omit<KineticTextProps, "text" | "width" | "style"> & { layout: TextLayout }> = ({
  layout,
  fx,
  sec,
  shotSec,
  x = 0,
  y = 0,
  fill = "#111111",
  stroke,
  strokeWidth = 0,
  seed = 0,
  opacity = 1,
}) => {
  const list = readKineticFx(fx ?? []);
  const size = layout.size;
  const font = { fontFamily: layout.family, fontSize: size, fontWeight: layout.weight } as const;
  const outline = stroke && strokeWidth > 0 ? { stroke, strokeWidth, strokeLinejoin: "round" as const, paintOrder: "stroke" as const } : {};

  if (!list.length || !fxActive(list, sec, shotSec)) {
    return (
      <g transform={`translate(${x} ${y})`} opacity={opacity}>
        {layout.lines.map((ln, k) => (
          <text key={k} x={ln.x} y={ln.y} fill={fill} xmlSpace="preserve" style={{ whiteSpace: "pre" }} {...font} {...outline}>
            {ln.text}
          </text>
        ))}
      </g>
    );
  }

  const barOf = new Map<number, { left: number; right: number; y: number }>();
  const glyphs: React.ReactNode[] = [];
  layout.clusters.forEach((c) => {
    if (c.space) return;
    const look = clusterLook(list, layout.clusters, c.i, sec, shotSec, seed);
    if (look.bar > 0) {
      // one bar per word (letters' bars merged), so a redaction reads as a marker swipe, not a row of tiles
      const b = barOf.get(c.word);
      const right = c.x + c.w * look.bar;
      if (b) b.right = Math.max(b.right, right);
      else barOf.set(c.word, { left: c.x, right, y: c.y });
    }
    if (look.caret) {
      glyphs.push(<rect key={`c${c.i}`} x={c.x + c.w + size * 0.04} y={c.y - size * 0.85} width={Math.max(2, size * 0.07)} height={size * 1.05} fill={fill} />);
    }
    if (look.opacity <= 0.001 || !look.glyph) return;
    const cx = (look.toX ?? c.x + c.w / 2) + look.dx * size;
    const cy = c.y + look.dy * size;
    // scale and turn about the middle of the letter's body, not its baseline
    const mid = size * 0.35;
    const tf = `translate(${cx.toFixed(2)} ${(cy - mid).toFixed(2)}) rotate(${look.rot.toFixed(2)}) scale(${look.sx.toFixed(3)} ${look.sy.toFixed(3)}) translate(0 ${mid.toFixed(2)})`;
    glyphs.push(
      <g key={`g${c.i}`} transform={tf} opacity={look.opacity}>
        {look.ghosts.map((gh, k) => (
          <text key={k} x={gh.dx * size} y={0} textAnchor="middle" fill={gh.color} opacity={0.75} {...font}>
            {look.glyph}
          </text>
        ))}
        <text x={0} y={0} textAnchor="middle" fill={look.wet > 0 ? mixDark(fill, look.wet * 0.35) : fill} {...font} {...outline}>
          {look.glyph}
        </text>
      </g>,
    );
  });
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity}>
      {glyphs}
      {Array.from(barOf.entries()).map(([w, b]) => (
        <rect key={`b${w}`} x={b.left - size * 0.06} y={b.y - size * 0.92} width={b.right - b.left + size * 0.12} height={size * 1.18} rx={size * 0.08} fill="#121212" />
      ))}
    </g>
  );
};

/** A text block with effects; measures its own layout (waiting for the font) and draws as KineticLayout. */
export const KineticText: React.FC<KineticTextProps> = ({ text, width, style, layout, ...rest }) => {
  const own = useTextLayout(text, style, width);
  return <KineticLayout layout={layout ?? own} {...rest} />;
};

/** Darkens a #rrggbb colour by k (0..1); other colour strings pass through. */
export function mixDark(color: string, k: number): string {
  const m = /^#([0-9a-f]{6})$/i.exec(color);
  if (!m) return color;
  const v = parseInt(m[1], 16);
  const f = 1 - Math.max(0, Math.min(1, k));
  const ch = (s: number) => Math.round(((v >> s) & 255) * f).toString(16).padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}
