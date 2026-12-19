import React from "react";
import { handShape, handWiggle, readHandKind, type HandGeo, type HandKind, type HandStyle, type HP } from "./shapes";

/**
 * Drawing a hand shape in a 2D art style, and placing it on the rig's arm.
 *
 * The body slots own the arm (rig.tsx); this file only needs where the forearm ends and which way it points, so any
 * body can wear these hands. A hand is drawn in two layers so a held thing can pass THROUGH the grip: the palm,
 * the fingers that stand out and a thumb behind (layer "back"), then the thing, then the fingers folded round it and
 * a thumb across (layer "front").
 */

/** The rig's units: angles from straight down, 90 forward (the way the actor faces), as in rig.tsx. */
export type HandFrame = { wrist: HP; u: HP; v: HP; scale: number };
const rad = (d: number) => (d * Math.PI) / 180;
const fin = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? n : d);

/**
 * The hand's frame at the end of a forearm. `at` is the forearm's end as the rig solves it (Solved.haN / haF),
 * `foreAngle` the forearm's angle (pose.armN[1] / armF[1]). The wrist sits a little back up the forearm so the palm
 * covers the spot where the rig drew its round hand.
 */
export function handFrame(at: HP, foreAngle: number, scale = 1, turn = 0): HandFrame {
  const a = fin(foreAngle, 0) + fin(turn, 0), s = fin(scale, 1);
  const u = { x: Math.sin(rad(a)), y: Math.cos(rad(a)) };
  // the thumb side: the forearm direction turned a quarter towards the way the actor faces (forward when it hangs)
  const v = { x: u.y, y: -u.x };
  return { wrist: { x: fin(at?.x, 0) - u.x * 8 * s, y: fin(at?.y, 0) - u.y * 8 * s }, u, v, scale: s };
}
/** a point of the hand's frame in the actor's space */
export function handToWorld(fr: HandFrame, p: HP): HP {
  return { x: fr.wrist.x + (fr.u.x * p.x + fr.v.x * p.y) * fr.scale, y: fr.wrist.y + (fr.u.y * p.x + fr.v.y * p.y) * fr.scale };
}
const matrix = (fr: HandFrame) => `matrix(${[fr.u.x * fr.scale, fr.u.y * fr.scale, fr.v.x * fr.scale, fr.v.y * fr.scale, fr.wrist.x, fr.wrist.y].map((n) => n.toFixed(3)).join(" ")})`;

const pathOf = (pts: HP[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
const INK = "#1d1b2e", PEN = "#1f3aa0", PAPER = "#fbf6e6";

/** a skin colour as a highlighter swipe (the notebook style's way of colouring anything) */
function skinMarker(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? "");
  const n = m ? parseInt(m[1], 16) : 0xd9a77e;
  const l = (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
  return l > 0.8 ? "#ffe6cf" : l > 0.62 ? "#f7c9a0" : l > 0.45 ? "#e3a878" : "#c98e62";
}

export type HandArtProps = {
  geo: HandGeo;
  frame: HandFrame;
  skin?: string;
  /** the outline colour; the stickman's hand is drawn wholly in it (the person's own colour) */
  ink?: string;
  layer?: "all" | "back" | "front";
};

/** One hand shape, drawn in its art style at the frame given. */
export const HandArt: React.FC<HandArtProps> = ({ geo, frame, skin = "#d9a77e", ink, layer = "all" }) => {
  const back = layer !== "front", front = layer !== "back";
  const round = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (geo.style === "stick") {
    const col = ink ?? INK;
    return (
      <g transform={matrix(frame)}>
        {back ? <g {...round} stroke={col}>
          {geo.ext.map((s, i) => <path key={i} d={pathOf(s.pts)} strokeWidth={s.w} />)}
          {geo.thumb ? <path d={pathOf(geo.thumb.pts.map((p) => ({ x: p.x - 4, y: p.y * 0.8 })))} strokeWidth={geo.thumb.w} /> : null}
        </g> : null}
        {front ? <circle cx={6} cy={0} r={geo.dot} fill={col} /> : null}
      </g>
    );
  }
  const doodle = geo.style === "doodle";
  const edge = ink ?? (doodle ? PEN : INK), ow = doodle ? 3.5 : 4;
  const fill = doodle ? PAPER : skin;
  const swipe = doodle ? skinMarker(skin) : null;
  const seg = (s: { pts: HP[]; w: number }, key: string, outline: boolean) => (
    <path key={key} d={pathOf(s.pts)} {...round} stroke={outline ? edge : fill} strokeWidth={outline ? s.w + ow * 2 : s.w} />
  );
  const thumbBack = geo.thumb && !geo.thumbFront ? geo.thumb : null;
  const thumbFront = geo.thumb && geo.thumbFront ? geo.thumb : null;
  // the notebook's marker: laid over the paper a little off the lines
  const marker = (d: string, w?: number) => swipe ? <path d={d} transform="translate(1.6 1.2)" fill={w ? "none" : swipe} stroke={w ? swipe : "none"} strokeWidth={w} strokeLinecap="round" opacity={0.65} style={{ mixBlendMode: "multiply" }} /> : null;
  return (
    <g transform={matrix(frame)}>
      {back ? (
        <g>
          {/* one outline round palm, standing fingers and a thumb behind: all the ink first, then all the skin */}
          {geo.ext.map((s, i) => seg(s, `eo${i}`, true))}
          {thumbBack ? seg(thumbBack, "to", true) : null}
          {geo.palm ? <path d={geo.palm} fill={edge} stroke={edge} strokeWidth={ow * 2} strokeLinejoin="round" /> : null}
          {geo.ext.map((s, i) => seg(s, `ef${i}`, false))}
          {thumbBack ? seg(thumbBack, "tf", false) : null}
          {geo.palm ? <path d={geo.palm} fill={fill} /> : null}
          {geo.palm ? marker(geo.palm) : null}
          {geo.ext.map((s, i) => <React.Fragment key={`em${i}`}>{marker(pathOf(s.pts), s.w)}</React.Fragment>)}
        </g>
      ) : null}
      {front ? (
        <g>
          {/* fingers folded over the palm (round whatever it holds), each with its own outline so the knuckles read */}
          {geo.curled.map((s, i) => <g key={`c${i}`}>{seg(s, "o", true)}{seg(s, "f", false)}</g>)}
          {thumbFront ? <g>{seg(thumbFront, "o", true)}{seg(thumbFront, "f", false)}</g> : null}
        </g>
      ) : null}
    </g>
  );
};

/**
 * The easy way in for a body slot: a hand shape at the end of a forearm, in one call.
 *   <Hand2D kind="point" style="flat" at={s.haN} fore={pose.armN[1]} skin={skin} />
 * `sec` animates the shapes that move by themselves (wave, beckon).
 */
export const Hand2D: React.FC<{ kind: HandKind | string; style: HandStyle | string; at: HP; fore: number; skin?: string; ink?: string; scale?: number; sec?: number; layer?: "all" | "back" | "front" }> = ({ kind, style, at, fore, skin, ink, scale = 1, sec, layer }) => {
  const k = readHandKind(kind);
  const turn = sec !== undefined ? handWiggle(k, sec).deg : 0;
  return <HandArt geo={handShape(k, style, { sec })} frame={handFrame(at, fore, scale, turn)} skin={skin} ink={ink} layer={layer} />;
};
