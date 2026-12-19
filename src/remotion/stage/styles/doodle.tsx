import React from "react";
import { FONT_STACK } from "../../fonts";
import { FLOOR, H, W } from "../catalog";
import { hsl, lum, num, parse, type Paint } from "../restyle";
import { bodyOf, lookOf, wear, type Cloth, type Garment } from "../look";
import { ClothArt, bodyArt, bonePart, headArt, uidOf, withHeadExtras, type MarkPen } from "../lookdraw";
import { DIM, bareFace, figureOf, heldItem, solve, type ActorDraw } from "../rig";
import { FigureBody, type BodyHand, type HeadLayers } from "../../character/body";
import { AgeMarks, BROW, LID, isDress, line, mouth, wears, type ArtStyle, type BubbleProps, type P, type ShellProps } from "./common";

/**
 * Notebook Doodle: drawn in the back of an exercise book. Blue ballpoint outlines with nothing painted in,
 * a swipe of highlighter that never quite stays inside the lines, shadows as pen hatching, and the ruled page
 * itself as the world: a room is a floor line and two corners, a sky is a scribbled sun, night is the page
 * hatched dark around a doodled moon.
 */
const PEN = "#1f3aa0", PAPER = "#fbf6e6";
const marker = (c: string): string | null => {
  const rgb = parse(c);
  if (!rgb) return null;
  const [h, s, l] = hsl(rgb);
  if (l > 0.88) return null;
  if (s < 0.16) return l < 0.5 ? "#b9c0d6" : "#dfe2ec";
  return h < 25 || h >= 335 ? "#ff8fa3" : h < 45 ? "#ffb86b" : h < 70 ? "#ffe45c" : h < 170 ? "#9fe6a0" : h < 260 ? "#8fc8ff" : "#c9a6ff";
};
const pen = { fill: "none", stroke: PEN, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };

/** The notebook's hand: a ballpoint outline on paper, highlighter laid over it a little off, anything dark inked in with hatching. */
const hi = (d: string, col: string, key: string, op = 0.75) => <path key={key} d={d} fill={col} opacity={op} transform="translate(7 5)" style={{ mixBlendMode: "multiply" }} />;
/** which marker a colour gets: none for white things, pen hatching ("ink") for black and near-black, else the nearest highlighter */
const swipe = (color: string): string | null => {
  const rgb = parse(color);
  if (!rgb) return null;
  const [, s, l] = hsl(rgb);
  if (l > 0.8) return null;
  if (l < 0.13 || (l < 0.3 && s < 0.45)) return "ink";
  return marker(color);
};
const doodlePen = (hatch: string): MarkPen => ({
  paint: (d, color, key) => {
    const m = swipe(color);
    return <g key={key}><path d={d} fill={PAPER} />{m === "ink" ? <path d={d} fill={`url(#${hatch})`} /> : m ? hi(d, m, "m") : null}</g>;
  },
  edge: (d, key, size) => <path key={key} d={d} {...pen} strokeWidth={Math.max(3, Math.min(5, size * 0.3))} />,
  line: (d, color, w, key) => {
    const m0 = swipe(color), m = m0 === "ink" ? "#b9c0d6" : m0;
    return w > 10
      ? <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round"><path d={d} stroke={PEN} strokeWidth={w + 7} /><path d={d} stroke={PAPER} strokeWidth={w} />{m ? <path d={d} stroke={m} strokeWidth={w} opacity={0.75} style={{ mixBlendMode: "multiply" }} /> : null}</g>
      : <path key={key} d={d} {...pen} strokeWidth={Math.max(4, w * 0.8)} />;
  },
  tint: () => PEN,
  pat: { lw: 0.45, op: 0.6 },
});
/** a tint of somebody's skin, as a swipe of marker */
const skinInk = (skin: string) => { const rgb = parse(skin) ?? [200, 150, 110]; const l = lum(rgb); return l > 0.8 ? "#ffe6cf" : l > 0.62 ? "#f7c9a0" : l > 0.45 ? "#e3a878" : "#c98e62"; };

// ── people: line drawings with a highlighter shirt ──
const Face: React.FC<{ d: ActorDraw; layers?: HeadLayers; tone?: string }> = ({ d, layers, tone }) => {
  const c = d.char, R = DIM.headR;
  const lk = lookOf(c);
  const art = lk ? headArt(withHeadExtras(lk), { o: { x: 4, y: 0 }, rot: 0, u: R }, doodlePen(uidOf(c.id) + "hx"), (p) => <g><path d={p} fill={PAPER} /><path d={p} fill={skinInk(lk.skin)} opacity={0.6} style={{ mixBlendMode: "multiply" }} /></g>) : null;
  const lid = d.blink ? 1 : LID[d.mood];
  const eye = (cx: number, k: number) => lid >= 1
    ? <path key={k} d={`M${cx - 12} -6 q12 8 24 0`} {...pen} strokeWidth={5} />
    : <g key={k}><ellipse cx={cx} cy={-8} rx={d.mood === "shock" ? 15 : 11} ry={d.mood === "shock" ? 19 : 14} fill={PAPER} stroke={PEN} strokeWidth={4} /><circle cx={cx + d.look[0] * 5 + 1} cy={-6 + d.look[1] * 5} r={d.mood === "shock" ? 4 : 6} fill={PEN} />{lid > 0 ? <path d={`M${cx - 13} ${-22 + 28 * lid} h26`} {...pen} strokeWidth={5} /> : null}</g>;
  const m = mouth(d.mood, d.talk, 28, 36, 15);
  const br = BROW[d.mood];
  const hairStyle = lk ? "bald" : String(c.hair ?? "short");
  // hair is scribbled, never filled
  const scribble = [...Array(9)].map((_, i) => { const a = -150 + i * 15, r = R - 2; const x = Math.cos((a * Math.PI) / 180) * r, y = Math.sin((a * Math.PI) / 180) * r; return `M${x.toFixed(0)} ${y.toFixed(0)} q${8 + (i % 3) * 4} ${-26 - (i % 2) * 12} ${14 + (i % 2) * 6} ${6}`; }).join(" ");
  return (
    <g>
      {art?.behind}
      {layers?.behind}
      {hairStyle === "bun" ? <g><circle cx={-44} cy={-64} r={26} fill={PAPER} stroke={PEN} strokeWidth={5} /><path d="M-60 -70 q16 -14 30 0 M-58 -56 q16 -12 28 2" {...pen} strokeWidth={4} /></g> : null}
      {["long", "ponytail", "braid"].includes(hairStyle) ? <path d={`M-56 -30 Q-92 40 -64 ${R + 40} M-44 -20 Q-74 40 -50 ${R + 30} M-30 -10 Q-56 40 -38 ${R + 20}`} {...pen} strokeWidth={5} /> : null}
      <ellipse cx={4} cy={0} rx={R - 4} ry={R} fill={PAPER} stroke={PEN} strokeWidth={6} />
      {lk ? <ellipse cx={4} cy={0} rx={R - 4} ry={R} fill={skinInk(lk.skin)} opacity={0.6} transform="translate(7 5)" style={{ mixBlendMode: "multiply" }} /> : null}
      {tone ? <ellipse cx={4} cy={0} rx={R - 4} ry={R} fill={skinInk(tone)} opacity={0.6} transform="translate(7 5)" style={{ mixBlendMode: "multiply" }} /> : null}
      <path d="M-40 -6 q-16 12 -2 28" {...pen} strokeWidth={5} />
      {art?.over}
      {layers?.over}
      {hairStyle === "bald" ? null : <path d={scribble} {...pen} strokeWidth={5} />}
      {!lk && c.gender === "female" ? <path d={`M${-R + 8} -10 Q-40 -64 30 -58 Q70 -54 ${R - 4} -24`} {...pen} strokeWidth={5} /> : null}
      {eye(10, 0)}{eye(46, 1)}
      <path d={`M-6 ${-34 - br[1]} L22 ${-34 - br[0]} M34 ${-34 - br[0]} L62 ${-34 - br[1]}`} {...pen} strokeWidth={6} />
      {!lk && wears(c, "glasses") ? <path d="M-14 -8 a24 22 0 1 0 48 0 a24 22 0 1 0 -48 0 M30 -8 a22 21 0 1 0 44 0 a22 21 0 1 0 -44 0 M-14 -8 L-38 -4" {...pen} strokeWidth={4} /> : null}
      <path d="M64 8 q10 10 -2 16" {...pen} strokeWidth={4} />
      <path d={m.d} fill={m.open ? PEN : "none"} stroke={PEN} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fillOpacity={0.85} />
      {d.grey ? <AgeMarks grey={d.grey} ink={PEN} hair="#b9c0d6" ex={66} ey={-8} fx0={-4} fx1={60} fy={-50} top={-R + 4} /> : null}
      {art?.top}
      {layers?.top}
      {d.mood === "nervous" || d.mood === "happy" ? <path d="M-14 22 l8 -10 M-4 26 l8 -10 M6 28 l8 -10" stroke="#ff6f91" strokeWidth={4} strokeLinecap="round" /> : null}
      {d.mood === "nervous" ? <path d={`M-30 ${-60 + ((d.frame * 1.6) % 30)} q-8 12 0 18 q8 -6 0 -18 Z`} {...pen} strokeWidth={4} /> : null}
    </g>
  );
};

/** A designed character in ballpoint: see-through tube limbs, clothes as outlines with a swipe of marker, patterns in pen. */
const LookActor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const lk = lookOf(d.char)!, s = solve(d.pose), b = bodyOf(lk);
  const id = uidOf(d.char.id), PN = doodlePen(id + "hx");
  const w = wear(s, d.pose, lk, { tw: 46, round: 0.1, legW: 24 });
  const top = lk.top, bot = w.bottom, sk = skinInk(lk.skin);
  const ex = bodyArt(lk, s, d.pose, PN, 46);
  const cloth = (c: Cloth, g: Garment, key: string) => <ClothArt key={key} c={c} g={g} pen={PN} id={id + key} fold={PEN} />;
  const mk = (g: Garment) => { const m = swipe(g.color); return m === "ink" ? "#b9c0d6" : m; };
  // a limb is a tube you can see through; skin is a faint swipe, cloth a stronger one as far as it reaches
  const tube = (a: P, e: P, h: P, wd: number, clothCol: string | null, reach: number) => (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={line(a, e, h)} stroke={PEN} strokeWidth={wd + 8} /><path d={line(a, e, h)} stroke={PAPER} strokeWidth={wd} />
      <path d={line(a, e, h)} stroke={sk} strokeWidth={wd - 4} opacity={0.55} transform="translate(4 3)" style={{ mixBlendMode: "multiply" }} />
      {reach > 0 ? <path d={bonePart(a, e, h, reach)} stroke={PAPER} strokeWidth={wd} strokeLinecap="butt" /> : null}
      {reach > 0 && clothCol ? <path d={bonePart(a, e, h, reach)} stroke={clothCol} strokeWidth={wd - 2} opacity={0.75} transform="translate(5 4)" strokeLinecap="butt" style={{ mixBlendMode: "multiply" }} /> : null}
      {reach > 0 && reach < 1.8 ? (() => { const m = reach <= 1 ? { x: a.x + (e.x - a.x) * reach, y: a.y + (e.y - a.y) * reach } : { x: e.x + (h.x - e.x) * (reach - 1), y: e.y + (h.y - e.y) * (reach - 1) }; const o = reach <= 1 ? a : e, l = Math.hypot(m.x - o.x, m.y - o.y) || 1, nx = (-(m.y - o.y) / l) * (wd / 2 + 2), ny = ((m.x - o.x) / l) * (wd / 2 + 2); return <path d={`M${m.x - nx} ${m.y - ny} L${m.x + nx} ${m.y + ny}`} stroke={PEN} strokeWidth={4} />; })() : null}
    </g>
  );
  const hand = (p: P) => <g><circle cx={p.x} cy={p.y} r={15} fill={PAPER} stroke={PEN} strokeWidth={4} /><circle cx={p.x + 3} cy={p.y + 2} r={12} fill={sk} opacity={0.55} style={{ mixBlendMode: "multiply" }} /></g>;
  const foot = (p: P, shin: number) => <g transform={`translate(${p.x} ${p.y}) rotate(${-shin})`}><path d="M-12 -8 q-6 20 10 20 h30 q12 -2 6 -12 q-10 -10 -28 -10 Z" fill={lk.shoes && swipe(lk.shoes) === "ink" ? `url(#${id}hx)` : PAPER} stroke={PEN} strokeWidth={4} strokeLinejoin="round" /></g>;
  const hs = b.headK, aw = 18 * b.limb, gw = 24 * b.limb * (w.legReach ? w.legWide : 1);
  return (
    <g>
      <defs><pattern id={`${id}hx`} width={11} height={11} patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 3 H11 M0 8.5 H11" stroke={PEN} strokeWidth={2.6} /></pattern></defs>
      {ex.back}
      {tube(s.shF, s.elF, s.haF, aw, mk(top), w.sleeve)}{hand(s.haF)}{ex.handFar}
      {tube(s.hpF, s.knF, s.ftF, gw, mk(bot), w.legReach)}{foot(s.ftF, d.pose.legF[1])}
      {tube(s.hpN, s.knN, s.ftN, gw, mk(bot), w.legReach)}{foot(s.ftN, d.pose.legN[1])}
      {ex.feet}
      {w.botLow.map((c, i) => cloth(c, bot, `b${i}`))}
      {w.topLow.map((c, i) => cloth(c, top, `t${i}`))}
      {w.under ? cloth(w.under, { ...top, color: "#ffffff", pattern: "plain" }, "u") : null}
      {w.band ? cloth(w.band, { ...bot, pattern: "plain" }, "w") : null}
      {cloth(w.torso, top, "c")}
      <g transform={`translate(${s.hip.x} ${s.hip.y}) rotate(${d.pose.lean})`}>
        <path d={`M2 ${-DIM.torso - 4} L4 ${-DIM.torso - DIM.neck - 8}`} stroke={PEN} strokeWidth={28} strokeLinecap="round" /><path d={`M2 ${-DIM.torso - 4} L4 ${-DIM.torso - DIM.neck - 8}`} stroke={PAPER} strokeWidth={20} strokeLinecap="round" />
      </g>
      {ex.waist}{ex.chest}{ex.neck}
      <g transform={`translate(${s.head.x} ${s.head.y}) rotate(${s.headRot}) translate(0 ${-(hs - 1) * 58}) scale(${hs})`}><Face d={d} /></g>
      {heldItem(s.haN, d.held, d)}
      {tube(s.shN, s.elN, s.haN, aw, mk(top), w.sleeve)}{ex.handNear}{hand(s.haN)}
    </g>
  );
};

/**
 * The notebook's hand for a composed figure (character/body): see-through ballpoint tubes with a swipe of marker
 * for skin and cloth, clothes as outlines with highlighter, its own scribbled face.
 */
const doodleHand = (id: string): BodyHand => {
  const tube = (a: P, e: P, h: P, wd: number, sk: string, clothCol: string | null, reach: number, key: string) => (
    <g key={key} fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={line(a, e, h)} stroke={PEN} strokeWidth={wd + 8} /><path d={line(a, e, h)} stroke={PAPER} strokeWidth={wd} />
      <path d={line(a, e, h)} stroke={sk} strokeWidth={wd - 4} opacity={0.55} transform="translate(4 3)" style={{ mixBlendMode: "multiply" }} />
      {reach > 0 ? <path d={bonePart(a, e, h, reach)} stroke={PAPER} strokeWidth={wd} strokeLinecap="butt" /> : null}
      {reach > 0 && clothCol ? <path d={bonePart(a, e, h, reach)} stroke={clothCol} strokeWidth={wd - 2} opacity={0.75} transform="translate(5 4)" strokeLinecap="butt" style={{ mixBlendMode: "multiply" }} /> : null}
    </g>
  );
  const mk = (c: string | null) => { if (!c) return null; const m = swipe(c); return m === "ink" ? "#b9c0d6" : m; };
  return {
    pen: doodlePen(id + "hx"),
    ink: PEN,
    skin: (hex) => skinInk(hex),
    limb: (a, b, c, w, skin, cloth, reach, _far, key) => tube(a, b, c, w, skin, mk(cloth), cloth ? reach : 0, key),
    hand: (p, skin, _r, _far, key) => <g key={key}><circle cx={p.x} cy={p.y} r={15} fill={PAPER} stroke={PEN} strokeWidth={4} /><circle cx={p.x + 3} cy={p.y + 2} r={12} fill={skin} opacity={0.55} style={{ mixBlendMode: "multiply" }} /></g>,
    foot: (p, ang, kind, color, skin, _far, k, key) => (
      <g key={key} transform={`translate(${p.x} ${p.y}) rotate(${-ang}) scale(${k})`}>
        {kind === "boots" ? <path d="M-14 -28 h26 v20 q18 0 22 12 q2 8 -8 8 h-36 q-8 0 -6 -12 Z" fill={swipe(color) === "ink" ? `url(#${id}hx)` : PAPER} stroke={PEN} strokeWidth={4} strokeLinejoin="round" />
          : kind === "shoes" ? <path d="M-12 -8 q-6 20 10 20 h30 q12 -2 6 -12 q-10 -10 -28 -10 Z" fill={swipe(color) === "ink" ? `url(#${id}hx)` : PAPER} stroke={PEN} strokeWidth={4} strokeLinejoin="round" />
          : <g><path d="M-12 -6 q-6 18 10 18 h26 q10 -2 5 -10 q-9 -9 -25 -8 Z" fill={PAPER} stroke={PEN} strokeWidth={4} strokeLinejoin="round" /><path d="M-10 -4 q-4 14 8 14 h22 q8 -2 4 -8 q-8 -7 -20 -6 Z" fill={skin} opacity={0.55} style={{ mixBlendMode: "multiply" }} />{kind === "sandal" ? <path d="M-14 14 H32 M6 -4 L14 12" {...pen} strokeWidth={4} /> : null}</g>}
      </g>
    ),
    neck: (a, b) => <g><path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke={PEN} strokeWidth={28} strokeLinecap="round" /><path d={`M${a.x} ${a.y} L${b.x} ${b.y}`} stroke={PAPER} strokeWidth={20} strokeLinecap="round" /></g>,
    head: { frame: { cx: 4, cy: 0, rx: 70, ry: 74, eyes: [{ x: 10, y: -8 }, { x: 46, y: -8 }], mouth: { x: 28, y: 36 } }, draw: (d, layers) => <Face d={{ ...d, char: bareFace(d.char) }} layers={layers} tone={figureOf(d)?.skin} /> },
    held: (at, d) => heldItem(at, d.held, d),
    fold: PEN,
    limbK: 0.62,
    torsoK: 0.92,
    defs: (uid) => <defs><pattern id={`${uid}hx`} width={11} height={11} patternUnits="userSpaceOnUse" patternTransform="rotate(40)"><path d="M0 3 H11 M0 8.5 H11" stroke={PEN} strokeWidth={2.6} /></pattern></defs>,
  };
};
const Actor: React.FC<{ d: ActorDraw }> = ({ d }) => {
  const fig = figureOf(d);
  if (fig) { const id = uidOf(d.char.id); return <FigureBody d={d} fig={fig} hand={doodleHand(id)} id={id} />; }
  if (lookOf(d.char)) return <LookActor d={d} />;
  const s = solve(d.pose), c = d.char;
  const top = marker(c.topColor ?? "#3f6fb5") ?? "#8fc8ff", bottom = marker(c.bottomColor ?? "#3b3f52") ?? "#dfe2ec";
  const dress = isDress(c);
  // a limb is two pen lines side by side: a tube you can see through
  const tube = (a: P, b: P, e: P, w: number) => <g><path d={line(a, b, e)} stroke={PEN} strokeWidth={w + 8} strokeLinecap="round" strokeLinejoin="round" fill="none" /><path d={line(a, b, e)} stroke={PAPER} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" fill="none" /></g>;
  const hand = (p: P) => <circle cx={p.x} cy={p.y} r={15} fill={PAPER} stroke={PEN} strokeWidth={4} />;
  const foot = (p: P, shin: number) => <g transform={`translate(${p.x} ${p.y}) rotate(${-shin})`}><path d="M-12 -8 q-6 20 10 20 h30 q12 -2 6 -12 q-10 -10 -28 -10 Z" fill={PAPER} stroke={PEN} strokeWidth={4} strokeLinejoin="round" /></g>;
  const tw = 46;
  const torso = `M${-tw + 6} 8 Q${-tw - 6} ${-DIM.torso * 0.5} ${-tw + 12} ${-DIM.torso + 10} Q0 ${-DIM.torso - 14} ${tw - 6} ${-DIM.torso + 12} Q${tw + 8} ${-DIM.torso * 0.5} ${tw} 8 Q0 20 ${-tw + 6} 8 Z`;
  const hem = Math.max(s.ftN.y, s.ftF.y) - 8;
  const skirt = `M${s.hip.x - tw} ${s.hip.y - 14} L${Math.min(s.ftN.x, s.ftF.x) - 46} ${hem} Q${(s.ftN.x + s.ftF.x) / 2} ${hem + 14} ${Math.max(s.ftN.x, s.ftF.x) + 46} ${hem} L${s.hip.x + tw} ${s.hip.y - 14} Z`;
  return (
    <g>
      {tube(s.shF, s.elF, s.haF, 18)}{hand(s.haF)}
      {!dress ? tube(s.hpF, s.knF, s.ftF, 24) : null}{foot(s.ftF, d.pose.legF[1])}
      {!dress ? tube(s.hpN, s.knN, s.ftN, 24) : null}{foot(s.ftN, d.pose.legN[1])}
      {!dress && String(c.bottom) !== "shorts" ? <path d={line(s.hpN, s.knN, s.ftN)} stroke={bottom} strokeWidth={20} strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={0.75} transform="translate(5 4)" style={{ mixBlendMode: "multiply" }} /> : null}
      {dress ? <g><path d={skirt} fill={PAPER} stroke={PEN} strokeWidth={5} strokeLinejoin="round" /><path d={skirt} fill={top} opacity={0.75} transform="translate(7 5)" style={{ mixBlendMode: "multiply" }} /><path d={`M${s.hip.x - 30} ${s.hip.y + 60} L${s.hip.x - 44} ${hem - 10} M${s.hip.x + 6} ${s.hip.y + 60} L${s.hip.x + 4} ${hem - 4} M${s.hip.x + 34} ${s.hip.y + 60} L${s.hip.x + 46} ${hem - 10}`} {...pen} strokeWidth={3} /></g> : null}
      <g transform={`translate(${s.hip.x} ${s.hip.y}) rotate(${d.pose.lean})`}>
        <path d={torso} fill={PAPER} stroke={PEN} strokeWidth={5} strokeLinejoin="round" />
        <path d={torso} fill={top} opacity={0.75} transform="translate(8 5)" style={{ mixBlendMode: "multiply" }} />
        <path d={`M2 ${-DIM.torso - 4} L4 ${-DIM.torso - DIM.neck - 8}`} stroke={PEN} strokeWidth={28} strokeLinecap="round" /><path d={`M2 ${-DIM.torso - 4} L4 ${-DIM.torso - DIM.neck - 8}`} stroke={PAPER} strokeWidth={20} strokeLinecap="round" />
        {!dress ? <path d={`M-14 ${-DIM.torso + 14} q16 16 32 0`} {...pen} strokeWidth={4} /> : <path d={`M${-tw + 12} ${-DIM.torso * 0.6} L${tw - 8} ${-DIM.torso + 16}`} {...pen} strokeWidth={4} />}
      </g>
      <g transform={`translate(${s.head.x} ${s.head.y}) rotate(${s.headRot})`}><Face d={d} /></g>
      {heldItem(s.haN, d.held, d)}
      {tube(s.shN, s.elN, s.haN, 18)}{hand(s.haN)}
    </g>
  );
};

// ── the world is the page ──
const Shell: React.FC<ShellProps> = ({ plan, frame, uid, dark, night }) => (
  <g>
    <rect width={W} height={H} fill={PAPER} />
    {[...Array(31)].map((_, i) => <path key={i} d={`M0 ${36 + i * 62} H${W}`} stroke="#9db4ea" strokeWidth={2.5} opacity={0.55} />)}
    <path d={`M96 0 V${H}`} stroke="#ef7f7a" strokeWidth={3.5} opacity={0.75} />
    {[260, 960, 1660].map((y) => <circle key={y} cx={44} cy={y} r={20} fill="#e9e2cc" stroke="#cfc6a8" strokeWidth={3} />)}
    {/* night: the top of the page hatched in, a doodled moon and stars */}
    {night ? (
      <g>
        <rect x={0} y={0} width={W} height={plan.place === "room" ? 0 : FLOOR} fill={`url(#${uid}hatch)`} opacity={0.9} />
        {plan.place === "outdoor" ? <g><circle cx={830} cy={260} r={84} fill={PAPER} stroke={PEN} strokeWidth={6} /><circle cx={866} cy={238} r={70} fill={PAPER} /><path d="M830 176 a84 84 0 1 0 60 150 a70 70 0 0 1 -60 -150" fill="#ffe45c" opacity={0.7} style={{ mixBlendMode: "multiply" }} />{[...Array(9)].map((_, i) => <g key={i} transform={`translate(${130 + ((i * 233) % 820)} ${120 + ((i * 181) % 640)}) rotate(${frame / 3 + i * 40})`}><path d="M-14 0 H14 M0 -14 V14 M-10 -10 L10 10 M-10 10 L10 -10" stroke={PEN} strokeWidth={4} strokeLinecap="round" /><circle r={22} fill={PAPER} opacity={0.01} /></g>)}</g> : null}
      </g>
    ) : null}
    {plan.place === "room" ? (
      <g>
        {/* a room is three pen lines and some hatching */}
        <path d={`M30 ${FLOOR + 4} Q${W / 2} ${FLOOR - 6} ${W - 20} ${FLOOR + 2}`} {...pen} strokeWidth={7} />
        <path d={`M34 ${FLOOR + 14} Q${W / 2} ${FLOOR + 6} ${W - 26} ${FLOOR + 12}`} {...pen} strokeWidth={3} />
        <path d={`M120 ${FLOOR} L20 ${H - 300} M${W - 100} ${FLOOR} L${W - 10} ${H - 300}`} {...pen} strokeWidth={5} />
        {[...Array(22)].map((_, i) => <path key={i} d={`M${60 + i * 46} ${FLOOR + 30} l-34 ${50 + (i % 3) * 16}`} stroke={PEN} strokeWidth={3} opacity={0.4} strokeLinecap="round" />)}
        <path d="M500 0 V110 M460 150 q40 -60 80 0 M450 152 h100" {...pen} strokeWidth={5} />
        {dark ? [...Array(7)].map((_, i) => <path key={i} d={`M${420 + i * 34} ${180 + (i % 2) * 10} q10 -14 20 0`} stroke={PEN} strokeWidth={3} opacity={0.5} fill="none" />) : <path d="M470 176 l-20 40 M500 180 v46 M530 176 l20 40" stroke="#ffcf33" strokeWidth={6} strokeLinecap="round" />}
      </g>
    ) : (
      <g>
        {!night ? <g transform="translate(830 270)"><circle r={78} fill={PAPER} stroke={PEN} strokeWidth={6} /><circle r={78} fill="#ffe45c" opacity={0.8} transform="translate(8 6)" style={{ mixBlendMode: "multiply" }} />{[...Array(12)].map((_, i) => <path key={i} transform={`rotate(${i * 30 + Math.sin(frame / 20) * 4})`} d={`M0 -100 v-${34 + (i % 2) * 20}`} stroke={PEN} strokeWidth={5} strokeLinecap="round" />)}</g> : null}
        {!night ? [0, 1].map((i) => <path key={i} transform={`translate(${((i * 520 + frame * 0.5) % (W + 300)) - 150} ${240 + i * 220})`} d="M0 0 q-40 -50 20 -56 q20 -50 76 -14 q60 -20 60 30 q34 30 -20 44 q-60 24 -90 0 q-50 14 -46 -4 Z" fill={PAPER} stroke={PEN} strokeWidth={5} strokeLinejoin="round" />) : null}
        {plan.backdrop === "city" || plan.backdrop === "market"
          ? [0, 1, 2, 3, 4, 5].map((i) => { const x = 110 + i * 160, h = 220 + ((i * 113) % 300); return <g key={i}><path d={`M${x} ${FLOOR} V${FLOOR - h} h${6 + (i % 2) * 4} H${x + 130} V${FLOOR}`} fill={PAPER} stroke={PEN} strokeWidth={4} strokeLinejoin="round" />{[...Array(Math.floor(h / 70))].map((_, r) => <path key={r} d={`M${x + 24} ${FLOOR - h + 34 + r * 66} h30 v30 h-30 Z M${x + 76} ${FLOOR - h + 34 + r * 66} h30 v30 h-30 Z`} {...pen} strokeWidth={3} />)}</g>; })
          : <g><path d={`M100 ${FLOOR} q120 -210 280 -60 q140 -170 320 -30 q120 -100 280 90`} {...pen} strokeWidth={5} />{[...Array(10)].map((_, i) => <path key={i} d={`M${180 + i * 80} ${FLOOR - 40 - (i % 3) * 30} l10 -20 l10 20`} stroke={PEN} strokeWidth={3} fill="none" opacity={0.6} />)}{plan.backdrop === "river" ? [...Array(5)].map((_, i) => <path key={i} d={`M${140 + i * 180} ${FLOOR - 16} q24 -16 48 0 q24 16 48 0`} stroke="#4f8fe0" strokeWidth={5} fill="none" />) : null}</g>}
        <path d={`M30 ${FLOOR + 2} Q${W / 2} ${FLOOR - 8} ${W - 20} ${FLOOR + 4}`} {...pen} strokeWidth={7} />
        {[...Array(40)].map((_, i) => <path key={i} d={`M${40 + i * 26} ${FLOOR + 6 + (i % 2) * 6} l${-6 + (i % 3) * 6} -${16 + (i % 4) * 6}`} stroke="#3f9a55" strokeWidth={4} strokeLinecap="round" />)}
        {[...Array(9)].map((_, i) => <path key={i} d={`M${110 + ((i * 263) % 860)} ${FLOOR + 140 + ((i * 149) % 500)} q20 -12 44 0`} stroke={PEN} strokeWidth={3} fill="none" opacity={0.5} />)}
      </g>
    )}
    {/* what ends up in every margin */}
    <g opacity={0.8} transform="translate(22 600)"><path d="M26 0 l8 22 l24 2 l-18 16 l6 24 l-20 -13 l-20 13 l6 -24 l-18 -16 l24 -2 Z" {...pen} strokeWidth={3} transform="scale(.7)" /><path d="M8 110 q30 -20 30 10 q0 24 -22 18 q-14 -6 -4 -18" {...pen} strokeWidth={3} /><path d="M10 220 h44 m-14 -12 l14 12 l-14 12" stroke="#ef7f7a" strokeWidth={4} fill="none" strokeLinecap="round" /></g>
  </g>
);

/** Ballpoint and highlighter: every shape becomes an outline on paper, with marker laid over it slightly off. */
const paint: Paint = (tag, p, { uid }) => {
  if (num(p.opacity, 1) < 0.5 && !p.stroke) return null;
  const rgb = parse(p.fill);
  const hadStroke = !!p.stroke && p.stroke !== "none";
  const sw = Math.max(3, Math.min(6, num(p.strokeWidth, 5) * 0.85));
  if (tag === "text") return { ...p, fill: PEN };
  if (!rgb) return hadStroke ? { ...p, stroke: PEN, strokeWidth: Math.min(num(p.strokeWidth, 4), 7), strokeLinecap: "round" } : p;
  const base = { ...p, stroke: PEN, strokeWidth: sw, strokeLinejoin: "round", strokeLinecap: "round" };
  if (lum(rgb) < 0.27) return { ...base, fill: `url(#${uid}cross)` };
  const m = marker(p.fill as string);
  if (!m) return { ...base, fill: PAPER };
  return [{ ...base, fill: PAPER }, { ...p, fill: m, stroke: "none", opacity: 0.72, transform: `${p.transform ?? ""} translate(8 6)`, style: { mixBlendMode: "multiply" } }];
};
const defs = (uid: string) => (
  <>
    <pattern id={`${uid}hatch`} width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(38)"><rect width={16} height={16} fill={PAPER} /><path d="M0 4 H16 M0 12 H16" stroke={PEN} strokeWidth={3.4} /></pattern>
    <pattern id={`${uid}cross`} width={12} height={12} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={12} height={12} fill={PAPER} /><path d="M0 3 H12 M3 0 V12 M0 9 H12" stroke={PEN} strokeWidth={2.6} /></pattern>
  </>
);

const Bubble: React.FC<BubbleProps> = ({ text, tailX, tailDown, width }) => (
  <div style={{ position: "relative", width }}>
    <div style={{ background: PAPER, border: `5px solid ${PEN}`, borderRadius: "255px 18px 225px 18px / 18px 225px 18px 255px", padding: "22px 34px 26px", fontFamily: FONT_STACK, fontWeight: 600, fontSize: 50, lineHeight: 1.3, color: PEN, textAlign: "center", boxShadow: `7px 8px 0 rgba(255,228,92,.9)` }}>{text}</div>
    <svg width={70} height={70} style={{ position: "absolute", left: tailX - 20, ...(tailDown ? { bottom: -58 } : { top: -58, transform: "scaleY(-1)" }) }}>
      <path d="M10 4 Q26 30 22 62 Q40 26 52 6" fill={PAPER} stroke={PEN} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  </div>
);

export const doodle: ArtStyle = {
  Actor,
  head: 1,
  Shell,
  paint,
  defs,
  wobble: 6,
  night: { mode: "wash", color: "#b9c6ee", deep: 0, glow: 0 },
  thing: { ink: PEN, line: 3.6, fill: "tint", outline: true, shade: false, paper: PAPER },
  Bubble,
  caption: { color: "#ffe45c", stroke: PEN },
};
