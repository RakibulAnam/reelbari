import { rand } from "../stage/seed";
import { styleLook } from "../looks";

/**
 * The edit layer's marks (a replay badge, the split screen's divider, the occluder that hides a seam) are drawn in
 * each art style's own pen, so a replay in Notebook Doodle looks inked on the page and one in Stickman looks like
 * marker on white, never like a sports broadcast pasted over the drawing.
 */
export type EditPen = {
  /** the outline and text colour, and the badge's ground */
  ink: string;
  paper: string;
  /** the record dot, the rewind arrows */
  accent: string;
  /** outline width (0: no outline, flat shapes) */
  stroke: number;
  radius: number;
  /** a hand-drawn wobble on outlines (doodle) */
  wobble: number;
  /** what passes in front of the lens to hide a seam: a near-black of the style */
  shade: string;
  font: string;
};

const FONT = `"Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif`;

/** the pen of an art style (Flat Cartoon's for any style it does not know) */
export const penOf = (template: string | undefined): EditPen => ({ ...styleLook(template).edit, font: FONT });

/**
 * A rounded box as an SVG path; with wobble the edges are drawn by hand (seeded, so the same on every frame and
 * every render: a hand-drawn line that boils would be noise, not style).
 */
export function boxPath(x: number, y: number, w: number, h: number, r: number, wobble: number, seed: number): string {
  if (!wobble) {
    const q = Math.min(r, w / 2, h / 2);
    return `M${x + q},${y}H${x + w - q}Q${x + w},${y} ${x + w},${y + q}V${y + h - q}Q${x + w},${y + h} ${x + w - q},${y + h}H${x + q}Q${x},${y + h} ${x},${y + h - q}V${y + q}Q${x},${y} ${x + q},${y}Z`;
  }
  const j = (k: string) => (rand(seed, k) - 0.5) * 6 * wobble;
  const pts: [number, number][] = [
    [x + j("a"), y + j("b")], [x + w * 0.5 + j("c"), y + j("d") - 2], [x + w + j("e"), y + j("f")],
    [x + w + j("g") + 2, y + h * 0.5 + j("h")], [x + w + j("i"), y + h + j("j")], [x + w * 0.5 + j("k"), y + h + j("l") + 2],
    [x + j("m"), y + h + j("n")], [x + j("o") - 2, y + h * 0.5 + j("p")],
  ];
  // the pen overshoots where it started, as a hand does
  return `M${pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("L")}L${(pts[0][0] + 8).toFixed(1)},${(pts[0][1] + j("q")).toFixed(1)}`;
}
