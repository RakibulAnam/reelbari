import React from "react";

/**
 * Redraws a set piece in an art style's own hand. Pieces describe WHAT is there as plain shapes (a headboard,
 * a mattress, a door leaf); an art style decides how each shape is put on the page: painted flat, as chunky
 * candy, as a ballpoint outline with a swipe of highlighter, or as a bare ink line. The style gets every shape
 * and returns how to draw it (or nothing, to leave a detail out; or several, to draw it in passes).
 */
export type ShapeProps = Record<string, unknown> & { fill?: string; stroke?: string; strokeWidth?: number; opacity?: number; transform?: string };
export type Paint = {
  (tag: string, props: ShapeProps, ctx: { dark: boolean; uid: string }): ShapeProps | ShapeProps[] | null;
  /** a style whose material turns one shape into other elements (thread) takes the whole drawing itself */
  tree?: (node: React.ReactNode, ctx: { dark: boolean; uid: string }, key: string) => React.ReactNode;
};

export function restyle(node: React.ReactNode, paint: Paint, ctx: { dark: boolean; uid: string }, key = "r"): React.ReactNode {
  if (paint.tree) return paint.tree(node, ctx, key);
  if (Array.isArray(node)) return node.map((n, i) => restyle(n, paint, ctx, `${key}.${i}`));
  if (!React.isValidElement(node)) return node;
  const el = node as React.ReactElement<ShapeProps & { children?: React.ReactNode }>;
  if (typeof el.type === "function") return restyle((el.type as (p: unknown) => React.ReactNode)(el.props), paint, ctx, key);
  if (typeof el.type !== "string") return restyle(el.props.children, paint, ctx, key);
  // drawn by the style itself already
  if (el.props["data-own"]) return el;
  const { children, ...props } = el.props;
  const kids = el.type === "text" ? children : restyle(children, paint, ctx, key);
  if (el.type === "g" || el.type === "defs" || el.type === "clipPath") return React.createElement(el.type, { ...props, key: el.key ?? key }, kids);
  const out = paint(el.type, props, ctx);
  if (!out) return null;
  const list = Array.isArray(out) ? out : [out];
  // (`as`: a style may answer a shape with another kind of shape, a rectangle with a path)
  return list.map(({ as, ...p }, i) => React.createElement((as as string) ?? (el.type as string), { ...p, key: `${el.key ?? key}/${i}` }, kids));
}

// ── colour ──
export type RGB = [number, number, number];
export function parse(c: unknown): RGB | null {
  if (typeof c !== "string") return null;
  let m = /^#([0-9a-f]{3})$/i.exec(c);
  if (m) return m[1].split("").map((h) => parseInt(h + h, 16)) as RGB;
  m = /^#([0-9a-f]{6})$/i.exec(c);
  if (m) return [0, 2, 4].map((i) => parseInt(m![1].slice(i, i + 2), 16)) as RGB;
  m = /^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/.exec(c);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}
export const lum = ([r, g, b]: RGB) => (0.299 * r + 0.587 * g + 0.114 * b) / 255;
export function hsl([r, g, b]: RGB): [number, number, number] {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
export function fromHsl(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
}
export const num = (v: unknown, d = 0) => (typeof v === "number" ? v : typeof v === "string" && v.trim() && Number.isFinite(Number(v)) ? Number(v) : d);
