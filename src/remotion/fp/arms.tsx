import React from "react";
import { handFrame, handShape, handWiggle, type HandGeo, type HP } from "../character/hands";
import { Ink, mixC, shadeC, type Pen } from "./pen";
import { armOf, type Arm, type HandNow } from "./plan";
import { FP_W, type FpLook, type P } from "./types";

/**
 * The viewer's own arms (A13): a forearm from the bottom of the frame in the POV person's sleeve and skin, and a
 * hand on it from the hand kit (character/hands), drawn big. The hand kit's shapes are reused as numbers; only the
 * inking is redone here, because at first-person size the stage's outline (4 units, scaled up 7×) would be a
 * 28 px rope. Outlines here are a fixed pixel width whatever the hand's size.
 *
 * Layers: `body` (sleeve, forearm, bangles), `back` (palm, standing fingers, thumb behind) and `front` (fingers
 * folded round a held thing). The layer draws a held prop between back and front so the fingers close round it.
 */

const f1 = (n: number) => (Number.isFinite(n) ? n.toFixed(1) : "0");
const sub = (a: P, b: P): P => ({ x: a.x - b.x, y: a.y - b.y });
const len = (a: P) => Math.hypot(a.x, a.y) || 1;
const nrm = (a: P): P => { const l = len(a); return { x: -a.y / l, y: a.x / l }; };
const along = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

/** the stickman draws a person in their own colour: a darker, surer version of the sleeve */
const stickCol = (look: FpLook) => mixC(look.sleeveColor, "#15161c", 0.45);
const skinMarker = (hex: string) => mixC(hex, "#ffffff", 0.2);

/** A strip along shoulder → elbow → end, `w0..w2` wide: the arm's silhouette (or a sleeve's). */
function strip(pts: P[], ws: number[]): string {
  const left: P[] = [], right: P[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const n = nrm(sub(b, a));
    left.push({ x: p.x + n.x * ws[i] / 2, y: p.y + n.y * ws[i] / 2 });
    right.push({ x: p.x - n.x * ws[i] / 2, y: p.y - n.y * ws[i] / 2 });
  });
  const all = [...left, ...right.reverse()];
  return all.map((p, i) => `${i ? "L" : "M"}${f1(p.x)} ${f1(p.y)}`).join(" ") + " Z";
}

/** Where along the arm (shoulder 0 → elbow 0.5 → wrist 1) a fraction falls, and how wide the arm is there. */
function armAt(arm: Arm, t: number, ws: [number, number, number]): { p: P; w: number; dir: P } {
  if (t <= 0.5) { const u = t * 2; return { p: along(arm.shoulder, arm.elbow, u), w: ws[0] + (ws[1] - ws[0]) * u, dir: sub(arm.elbow, arm.shoulder) }; }
  const u = (t - 0.5) * 2;
  return { p: along(arm.elbow, arm.wrist, u), w: ws[1] + (ws[2] - ws[1]) * u, dir: sub(arm.wrist, arm.elbow) };
}

export const ArmBody: React.FC<{ arm: Arm; look: FpLook; pen: Pen }> = ({ arm, look, pen }) => {
  const k = arm.scale / 7;
  const ws: [number, number, number] = [250 * k, 190 * k, 22 * arm.scale];
  if (pen.style === "stick") {
    const col = stickCol(look);
    return <path d={`M${f1(arm.shoulder.x)} ${f1(arm.shoulder.y)} L${f1(arm.elbow.x)} ${f1(arm.elbow.y)} L${f1(arm.wrist.x)} ${f1(arm.wrist.y)}`} fill="none" stroke={col} strokeWidth={30} strokeLinecap="round" strokeLinejoin="round" />;
  }
  const skinPath = strip([arm.shoulder, arm.elbow, arm.wrist], ws);
  const sleeveTo = look.sleeve === "long" ? 0.9 : look.sleeve === "short" ? 0.4 : 0;
  const pts: P[] = [], wsS: number[] = [];
  if (sleeveTo > 0) {
    const steps = 6;
    for (let i = 0; i <= steps; i++) { const a = armAt(arm, (sleeveTo * i) / steps, ws); pts.push(a.p); wsS.push(a.w + 26); }
  }
  const end = sleeveTo > 0 ? armAt(arm, sleeveTo, ws) : null;
  const cuffStart = sleeveTo > 0 ? armAt(arm, sleeveTo - 0.05, ws) : null;
  const skin = pen.style === "doodle" ? skinMarker(look.skin) : look.skin;
  return (
    <g>
      <Ink pen={pen} d={skinPath} c={skin} />
      {pen.style === "flat" ? <path d={strip([along(arm.elbow, arm.wrist, 0.15), along(arm.elbow, arm.wrist, 0.95)], [ws[1] * 0.4, ws[2] * 0.35])} fill={shadeC(look.skin, 0.12)} opacity={0.5} transform={`translate(${f1(nrm(sub(arm.wrist, arm.elbow)).x * ws[2] * 0.22)} ${f1(nrm(sub(arm.wrist, arm.elbow)).y * ws[2] * 0.22)})`} /> : null}
      {/* glass churi at the wrist: thin rings across the arm, a few colours */}
      {look.bangles.length ? look.bangles.map((c, i) => {
        const a = armAt(arm, 0.92 - i * 0.022, ws), n = nrm(a.dir), h = a.w / 2 + 6;
        return <path key={i} d={`M${f1(a.p.x + n.x * h)} ${f1(a.p.y + n.y * h)} L${f1(a.p.x - n.x * h)} ${f1(a.p.y - n.y * h)}`} stroke={pen.style === "doodle" ? pen.ink : c} strokeWidth={pen.style === "doodle" ? 4 : 11} strokeLinecap="round" opacity={0.95} />;
      }) : null}
      {sleeveTo > 0 ? <Ink pen={pen} d={strip(pts, wsS)} c={look.sleeveColor} /> : null}
      {end && cuffStart ? <Ink pen={pen} d={strip([cuffStart.p, end.p], [cuffStart.w + 28, end.w + 28])} c={look.cuff ?? shadeC(look.sleeveColor, 0.18)} /> : null}
      {look.watch && arm.side === "L" ? (() => {
        const a = armAt(arm, 0.94, ws), n = nrm(a.dir), h = a.w / 2 + 4;
        return <g><path d={`M${f1(a.p.x + n.x * h)} ${f1(a.p.y + n.y * h)} L${f1(a.p.x - n.x * h)} ${f1(a.p.y - n.y * h)}`} stroke={pen.ink} strokeWidth={26} strokeLinecap="round" /><circle cx={a.p.x} cy={a.p.y} r={22} fill={pen.style === "flat" ? "#e8ecef" : pen.paper} stroke={pen.ink} strokeWidth={5} /></g>;
      })() : null}
    </g>
  );
};

const pathOf = (pts: HP[]) => pts.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(" ");

/** One hand shape inked at first-person size; `ow` is the outline in px whatever the hand's scale. */
const HandInk: React.FC<{ geo: HandGeo; matrix: string; scale: number; skin: string; pen: Pen; look: FpLook; layer: "back" | "front" }> = ({ geo, matrix, scale, skin, pen, look, layer }) => {
  const ow = pen.ow / scale;
  const round = { fill: "none", strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (pen.style === "stick") {
    // the stickman's hand: a palm outline on the page and every finger a single line, in the person's colour
    const col = stickCol(look), w = 3.4;
    return (
      <g transform={matrix}>
        {layer === "back" ? <g>
          {geo.palm ? <path d={geo.palm} fill={pen.paper} stroke={col} strokeWidth={ow * 1.4} /> : null}
          {geo.ext.map((s, i) => <path key={i} d={pathOf(s.pts)} {...round} stroke={col} strokeWidth={w} />)}
          {geo.thumb && !geo.thumbFront ? <path d={pathOf(geo.thumb.pts)} {...round} stroke={col} strokeWidth={w} /> : null}
        </g> : <g>
          {geo.curled.map((s, i) => <path key={i} d={pathOf(s.pts)} {...round} stroke={col} strokeWidth={w} />)}
          {geo.thumb && geo.thumbFront ? <path d={pathOf(geo.thumb.pts)} {...round} stroke={col} strokeWidth={w} /> : null}
        </g>}
      </g>
    );
  }
  const doodle = pen.style === "doodle";
  const fill = doodle ? pen.paper : skin;
  const mark = doodle ? skinMarker(skin) : null;
  const seg = (s: { pts: HP[]; w: number }, key: string, outline: boolean) => <path key={key} d={pathOf(s.pts)} {...round} stroke={outline ? pen.ink : fill} strokeWidth={outline ? s.w + ow * 2 : s.w} />;
  const marker = (d: string, w?: number) => (mark ? <path d={d} transform="translate(0.5 0.4)" fill={w ? "none" : mark} stroke={w ? mark : "none"} strokeWidth={w} strokeLinecap="round" opacity={0.6} style={{ mixBlendMode: "multiply" }} /> : null);
  const tb = geo.thumb && !geo.thumbFront ? geo.thumb : null, tf = geo.thumb && geo.thumbFront ? geo.thumb : null;
  if (layer === "back") {
    return (
      <g transform={matrix}>
        {geo.ext.map((s, i) => seg(s, `o${i}`, true))}
        {tb ? seg(tb, "to", true) : null}
        {geo.palm ? <path d={geo.palm} fill={pen.ink} stroke={pen.ink} strokeWidth={ow * 2} strokeLinejoin="round" /> : null}
        {geo.ext.map((s, i) => seg(s, `f${i}`, false))}
        {tb ? seg(tb, "tf", false) : null}
        {geo.palm ? <path d={geo.palm} fill={fill} /> : null}
        {geo.palm ? marker(geo.palm) : null}
        {geo.ext.map((s, i) => <React.Fragment key={`m${i}`}>{marker(pathOf(s.pts), s.w)}</React.Fragment>)}
        {tb ? marker(pathOf(tb.pts), tb.w) : null}
        {/* nails on the fingers that stand out, and two knuckle creases: they make a big hand read as a hand */}
        {!doodle ? geo.ext.map((s, i) => { const t = s.pts[s.pts.length - 1], m = s.pts[s.pts.length - 2]; const dx = t.x - m.x, dy = t.y - m.y, l = Math.hypot(dx, dy) || 1; return <ellipse key={`n${i}`} cx={t.x - (dx / l) * 2.2} cy={t.y - (dy / l) * 2.2} rx={2.2} ry={1.7} transform={`rotate(${((Math.atan2(dy, dx) * 180) / Math.PI).toFixed(1)} ${(t.x - (dx / l) * 2.2).toFixed(2)} ${(t.y - (dy / l) * 2.2).toFixed(2)})`} fill={mixC(skin, "#ffffff", 0.45)} opacity={0.9} />; }) : null}
        {!doodle && geo.palm ? <path d="M19 -7 q1.5 2 0 4 M19 3 q1.5 2 0 4" fill="none" stroke={shadeC(skin, 0.35)} strokeWidth={0.9} strokeLinecap="round" /> : null}
      </g>
    );
  }
  return (
    <g transform={matrix}>
      {geo.curled.map((s, i) => <g key={`c${i}`}>{seg(s, "o", true)}{seg(s, "f", false)}{marker(pathOf(s.pts), s.w)}</g>)}
      {tf ? <g>{seg(tf, "o", true)}{seg(tf, "f", false)}{marker(pathOf(tf.pts), tf.w)}</g> : null}
    </g>
  );
};

/**
 * One hand at the end of its arm, in a layer. Left hands are drawn as the mirror of a right hand (the thumb on the
 * inside), so every shape in the kit works for both.
 */
export const FpHand: React.FC<{ hand: HandNow; arm: Arm; look: FpLook; pen: Pen; sec: number; layer: "back" | "front" }> = ({ hand, arm, look, pen, sec, layer }) => {
  const wig = hand.wiggle ? handWiggle(hand.kind, sec) : { deg: 0, curl: 0 };
  // the stickman's stage hand is a dot; at first-person size it is drawn as a line hand on the flat shape's bones
  const geo = handShape(hand.kind, pen.style === "stick" ? "flat" : pen.style, { curl: hand.curl + wig.curl });
  const L = hand.side === "L";
  const at = L ? { x: FP_W - arm.wrist.x, y: arm.wrist.y } : arm.wrist;
  const fore = (L ? -arm.fore : arm.fore) + wig.deg;
  const fr = handFrame(at, fore, arm.scale);
  const m = `matrix(${[fr.u.x * fr.scale, fr.u.y * fr.scale, fr.v.x * fr.scale, fr.v.y * fr.scale, fr.wrist.x, fr.wrist.y].map((n) => n.toFixed(3)).join(" ")})`;
  const skin = look.skin;
  const body = <HandInk geo={geo} matrix={m} scale={arm.scale} skin={skin} pen={pen} look={look} layer={layer} />;
  return L ? <g transform={`translate(${FP_W} 0) scale(-1 1)`}>{body}</g> : body;
};

/** The arm for a hand now (a thin wrapper so the layer and the sheet solve it the same way). */
export const armFor = (hand: HandNow, look: FpLook): Arm => armOf(hand, hand.side, look);
