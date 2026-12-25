import React from "react";
import { matter as plain } from "../matter";
import type { MatterProps } from "../common";
import { INK } from "./ink";

/** Water, fire and smoke in this printer's hand: the common shapes in his five inks, each with a black line round it, as he would cut them. */
const INKS = ["#0b3a6a", "#1c7fb8", "#8fe3f5", "#fff8e4", "#ff7a1a", "#15101c", "#9a7446"];
const LINE: Record<MatterProps["layer"], number> = { back: 3.4, mid: 5, front: 6.5 };
function lined(n: React.ReactNode, w: number): React.ReactNode {
  if (Array.isArray(n)) return n.map((q, i) => { const o = lined(q, w); return React.isValidElement(o) && o.key === null ? React.cloneElement(o, { key: i }) : o; });
  if (!React.isValidElement(n)) return n; const el = n as React.ReactElement<Record<string, unknown> & { children?: React.ReactNode }>, p = el.props;
  if (el.type === "g" || el.type === React.Fragment) return React.cloneElement(el, {}, lined(p.children, w));
  if (el.type !== "path" || typeof p.fill !== "string" || !p.fill.startsWith("#") || p.stroke || (typeof p.opacity === "number" && p.opacity < 0.4)) return el;
  // spray and sparks are only colour: a line round each drop would be a black cloud
  const d = String(p.d ?? ""); return d.split("M").length > 14 ? el : React.cloneElement(el, { stroke: INK, strokeWidth: w, strokeLinejoin: "round" });
}
export const matter = (p: MatterProps): React.ReactNode | null => { const n = plain({ ...p, pal: INKS.map((c, i) => (i === 6 && p.pal[6] ? p.pal[6] : c)) }); return n ? lined(n, LINE[p.layer]) : null; };
