import React from "react";
import type { ActorDraw } from "../../stage/rig";
import { ClothArt, type MarkPen } from "../../stage/lookdraw";
import { breeze, chainAt, CHAINS, type ChainAnchor, type ChainSpec } from "./chain";
import { gaitFor, gaitPhase, gaitPose } from "./gait";
import { figureHead, HAIR_ROOTS, headPoint, type HeadFrame, type HeadLayers } from "./head";
import { BASE, dimsOf, onTorso, rot, solveFig, type Dims, type FigSolved, type P } from "./proportions";
import { mixHex, skinShadow } from "./skin";
import { curveThrough, pathOf, ribbon, sash, skirtShape, torsoShape } from "./shapes";
import { longTopOf, skirtOf, type BodyMotion, type Cloth as Fabric, type Figure, type FootKind } from "./types";

/**
 * Drawing a composed figure (types.ts) in an art style. The style lends its HAND: its pen for cloth, hair and
 * things worn (lookdraw.ts MarkPen), and its own way to draw a limb, a hand, a foot, a neck and a face. This file
 * decides only what goes where and in which order, back to front:
 *
 *   what swings behind (long hair, braid, the orna's and anchal's ends, a tail, a school bag)
 *   far arm · legs and feet · the skirt over the legs (lungi, saree, skirt) · the long top's skirt (panjabi, kameez,
 *   burqa) · the torso's cloth · what is worn across it (orna, anchal, cross-belt, lanyard) · neck · head (with its
 *   hair, beard and headwear) · what is held · near arm and hand · a cane
 */
export type BodyHand = {
  pen: MarkPen;
  /** the style's outline colour */
  ink: string;
  /** how this style shows a skin tone (Doodle and Stick have no skin colour: paper with a breath of it) */
  skin: (hex: string, far: boolean) => string;
  /** a two-bone limb: skin underneath, the sleeve or trouser over it as far as `reach` (0 none, 1 elbow/knee, 2 all) */
  limb: (a: P, b: P, c: P, w: number, skin: string, cloth: string | null, reach: number, far: boolean, key: string) => React.ReactNode;
  hand: (p: P, skin: string, r: number, far: boolean, key: string) => React.ReactNode;
  foot: (p: P, ang: number, kind: FootKind, color: string, skin: string, far: boolean, k: number, key: string) => React.ReactNode;
  neck: (a: P, b: P, w: number, skin: string) => React.ReactNode;
  /** a style that draws the torso as one line (Stick): the line, hip to neck; short tops are then not drawn as cloth */
  spine?: (hip: P, neck: P, wide: number) => React.ReactNode;
  /** the style's head and face, at the head's centre, unrotated; `layers` are the figure's hair, beard and headwear */
  head: { frame: HeadFrame; draw: (d: ActorDraw, layers: HeadLayers) => React.ReactNode; dy?: number };
  held: (at: P, d: ActorDraw) => React.ReactNode;
  /** small things (patterns on a cap, a watch, the hair tie) are left out by a style that draws almost nothing */
  sparse?: boolean;
  fold?: string;
  /** limb width against the rig's (Doodle and Stick draw thinner limbs) */
  limbK?: number;
  /** the torso a style draws is this much narrower than the rig's */
  torsoK?: number;
  /** defs the pen needs, once per figure */
  defs?: (id: string) => React.ReactNode;
};

const SLEEVE = { none: 0, short: 0.7, elbow: 1.05, long: 1.9 } as const;
const LEG: Partial<Record<Figure["lower"]["kind"], { reach: number; wide: number }>> = {
  pants: { reach: 1.92, wide: 1.04 }, jeans: { reach: 1.94, wide: 1 }, pajama: { reach: 1.92, wide: 1.14 }, salwar: { reach: 1.9, wide: 1.26 }, shorts: { reach: 0.8, wide: 1.12 },
};
const toGarment = (c: Fabric) => ({ color: c.color, ...(c.color2 ? { color2: c.color2 } : {}), pattern: c.pattern, length: "hip" as const, cut: "straight" as const });

/** how the body moved over the last frames, so the chains can be replayed (chain.ts): the pose and the travel at frame f */
function historyOf(d: ActorDraw, fig: Figure, D: Dims): (f: number) => { s: FigSolved; dx: number } {
  const m: BodyMotion = d.motion ?? {};
  const now = Number.isFinite(d.frame) ? d.frame : 0;
  const vx = Number.isFinite(m.vx) ? (m.vx as number) : 0;
  const gait = m.gait ? (m.gait === "auto" ? gaitFor(fig, d.mood) : m.gait) : null;
  const rate = gait && vx ? gaitPhase(gait, Math.abs(vx), D, fig) : 0;
  const phase = Number.isFinite(m.phase) ? (m.phase as number) : 0;
  const cache = new Map<number, FigSolved>();
  return (f: number) => {
    const back = now - f;
    const key = Math.round(f * 8);
    let s = cache.get(key);
    if (!s) { s = solveFig(gait && rate ? gaitPose(gait, phase - back * rate, fig) : d.pose, D); cache.set(key, s); }
    return { s, dx: -vx * back };
  };
}

export const FigureBody: React.FC<{ d: ActorDraw; fig: Figure; hand: BodyHand; id: string }> = ({ d, fig, hand, id }) => {
  const D0 = dimsOf(fig), tk = hand.torsoK ?? 1;
  const D: Dims = { ...D0, tw: D0.tw * tk };
  const s = solveFig(d.pose, D);
  const pen = hand.pen, lk = hand.limbK ?? 1;
  const grey = d.grey ?? 0;
  const hairCol = grey > 0 ? mixHex(fig.hairColor, "#d8d6d0", grey) : fig.hairColor;
  const skinN = hand.skin(fig.skin, false), skinF = hand.skin(skinShadow(fig.skin), true);
  const up = fig.upper, lo = fig.lower, sk = skirtOf(fig), longTop = longTopOf(fig);
  const burqa = up.kind === "burqa";
  const darker = (c: string) => mixHex(c, "#000000", 0.14);
  const cloth = (c: { pts: P[]; hem: P[]; ang: number; folds?: P[][] }, f: Fabric, key: string, color?: string) =>
    c.pts.length > 2 ? <ClothArt key={key} c={c} g={toGarment(f)} pen={pen} id={`${id}${key}`} color={color} fold={hand.fold} /> : null;

  // ── chains: replayed from the pose history ──
  const hist = historyOf(d, fig, D);
  const frame = Number.isFinite(d.frame) ? d.frame : 0;
  const m = d.motion ?? {};
  const salt = [...id].reduce((a, c) => a + c.charCodeAt(0), 0) % 97;
  const wind = breeze(Number.isFinite(m.wind) ? (m.wind as number) : 0.25, salt);
  const F = hand.head.frame, headDy = hand.head.dy ?? 0;
  const chain = (spec: ChainSpec, where: (s: FigSolved) => ChainAnchor, scale: number) => {
    const sp = { ...spec, len: spec.len * scale };
    return chainAt(sp, { frame, from: m.from, anchor: (f) => { const h = hist(f), a = where(h.s); return { x: a.x + h.dx, y: a.y, ang: a.ang }; }, wind });
  };
  const onHead = (sv: FigSolved, u: number, v: number): ChainAnchor => {
    const p = headPoint(F, u, v), q = rot({ x: p.x * D.headK, y: (p.y + headDy) * D.headK }, sv.headRot);
    return { x: sv.head.x + q.x, y: sv.head.y + q.y, ang: sv.headRot };
  };
  const torsoK = D.torso / BASE.torso;
  const back: React.ReactNode[] = [], front: React.ReactNode[] = [];

  // hair that hangs
  if (fig.head !== "hijab") {
    const roots = HAIR_ROOTS[fig.hair] ?? [];
    if (fig.hair === "long") {
      const r = roots[0], pts = chain(CHAINS.open, (sv) => onHead(sv, r.u, r.v), D.headK * (fig.age === "child" ? 0.7 : 1));
      const top = onHead(s, -0.2, -0.9), crown = onHead(s, 0.3, -0.7);
      const rb = ribbon(pts, F.rx * 1.25 * D.headK, F.rx * 0.8 * D.headK);
      back.push(<g key="hairL">{pen.paint(pathOf([crown, top, ...rb.pts]), hairCol, "p")}{pen.edge(pathOf([crown, top, ...rb.pts]), "e", 60)}</g>);
    } else if (fig.hair === "braid" || fig.hair === "plaits") {
      roots.forEach((r, i) => {
        const pts = chain(fig.hair === "braid" ? CHAINS.braid : CHAINS.plait, (sv) => onHead(sv, r.u, r.v), D.headK * (fig.age === "child" ? 0.75 : 1));
        const w = F.rx * 0.36 * D.headK;
        const rb = ribbon(pts, w, w * 0.7);
        back.push(<g key={`br${i}`}>{pen.paint(pathOf(rb.pts), hairCol, "p")}{pen.edge(pathOf(rb.pts), "e", 20)}{hand.sparse ? null : pts.slice(1, -1).map((p, j) => <React.Fragment key={j}>{pen.line(`M${p.x - w * 0.4} ${p.y - 6} Q${p.x} ${p.y + 4} ${p.x + w * 0.4} ${p.y - 6}`, darker(hairCol), 3, "k")}</React.Fragment>)}{hand.sparse ? null : pen.paint(`M${pts[pts.length - 1].x - 8} ${pts[pts.length - 1].y} a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 Z`, "#c8402f", "tie")}</g>);
      });
    } else if (fig.hair === "ponytail") {
      const r = roots[0], pts = chain(CHAINS.ponytail, (sv) => onHead(sv, r.u, r.v), D.headK);
      const rb = ribbon(pts, F.rx * 0.42 * D.headK, F.rx * 0.12 * D.headK);
      back.push(<g key="pony">{pen.paint(pathOf(rb.pts), hairCol, "p")}{pen.edge(pathOf(rb.pts), "e", 24)}</g>);
    }
  }
  // cloth that swings: the orna's ends behind, the saree's anchal, a gamchha on the shoulder, a scarf, a tail
  const backShoulder = (sv: FigSolved, k: number): ChainAnchor => { const p = onTorso(sv, D.torso * 0.94, -D.tw * k); return { ...p, ang: sv.pose.lean }; };
  if (fig.drape === "orna") {
    const pts = chain(CHAINS.orna, (sv) => backShoulder(sv, 0.7), torsoK);
    back.push(cloth({ ...ribbon(pts, 40 * torsoK, 50 * torsoK), ang: 0 }, { color: fig.drapeColor, pattern: "plain" }, "orna"));
  }
  if (fig.drape === "anchal") {
    const pts = chain(CHAINS.anchal, (sv) => backShoulder(sv, 0.45), torsoK);
    back.push(cloth({ ...ribbon(pts, 52 * torsoK, 66 * torsoK), ang: 0 }, { color: fig.drapeColor, color2: lo.color2 ?? "#f2c94c", pattern: "border" }, "anch"));
  }
  if (fig.drape === "gamchha") {
    const pts = chain(CHAINS.gamchha, (sv) => backShoulder(sv, 0.6), torsoK);
    back.push(cloth({ ...ribbon(pts, 30 * torsoK, 32 * torsoK), ang: 0 }, { color: fig.drapeColor, color2: "#f4f1ea", pattern: hand.sparse ? "plain" : "checks" }, "gamB"));
    const fp = chain(CHAINS.gamchha, (sv) => { const p = onTorso(sv, D.torso * 0.93, D.tw * 0.25); return { ...p, ang: sv.pose.lean }; }, torsoK * 0.9);
    front.push(cloth({ ...ribbon(fp, 30 * torsoK, 32 * torsoK), ang: 0 }, { color: fig.drapeColor, color2: "#f4f1ea", pattern: hand.sparse ? "plain" : "checks" }, "gamF"));
  }
  if (fig.drape === "scarf") {
    const fp = chain(CHAINS.scarf, (sv) => { const p = onTorso(sv, D.torso + 2, D.tw * 0.2); return { ...p, ang: sv.pose.lean }; }, torsoK);
    front.push(cloth({ ...ribbon(fp, 26 * torsoK, 30 * torsoK), ang: 0 }, { color: fig.drapeColor, pattern: "stripes", color2: mixHex(fig.drapeColor, "#ffffff", 0.5) }, "scarf"));
  }
  if (fig.tail) {
    const pts = chain(CHAINS.tail, (sv) => { const p = onTorso(sv, D.torso * 0.05, -D.tw * 0.95); return { ...p, ang: sv.pose.lean }; }, torsoK);
    back.push(<g key="tail">{pen.line(curveThrough(pts), fig.tail, 16 * torsoK, "t")}</g>);
  }
  if (fig.acc.includes("schoolbag")) {
    const c = onTorso(s, D.torso * 0.6, -D.tw - 22 * torsoK);
    const w = 44 * torsoK, h = 92 * torsoK;
    const pts = [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2 + 4, y: h / 2 }, { x: -w / 2 - 4, y: h / 2 }].map((p) => { const q = rot(p, s.pose.lean); return { x: c.x + q.x, y: c.y + q.y }; });
    back.push(cloth({ pts, hem: [pts[3], pts[2]], ang: s.pose.lean }, { color: "#c8402f", pattern: "plain" }, "bag"));
  }

  // ── limbs ──
  const aw = D.arm * lk, lw = D.leg * lk;
  const sleeve = SLEEVE[up.sleeves] ?? 1.9;
  const upCol = up.color, upFar = darker(up.color);
  const legSpec = burqa ? { reach: 1.96, wide: 1.1 } : LEG[lo.kind];
  const legCol = burqa ? darker(up.color) : lo.color;
  const legW = lw * (legSpec?.wide ?? 1);
  const footK = Math.max(0.7, D.foot / BASE.foot);
  const feetKind: FootKind = fig.feet;
  const farArm = (
    <g key="farArm">
      {hand.limb(s.shF, s.elF, s.haF, aw, skinF, upFar, sleeve, true, "a")}
      {hand.hand(s.haF, skinF, aw * 0.62, true, "h")}
      {fig.acc.includes("bangles") && sleeve < 1.8 ? <g>{pen.line(ring(s.elF, s.haF, aw * 0.5), "#d4a12a", 4, "bg")}</g> : null}
    </g>
  );
  const legs = (
    <g key="legs">
      {hand.limb(s.hpF, s.knF, s.ftF, legW, skinF, legSpec ? darker(legCol) : null, legSpec?.reach ?? 0, true, "lf")}
      {hand.foot(s.ftF, s.pose.legF[1], feetKind, darker(fig.footColor), skinF, true, footK, "ff")}
      {hand.limb(s.hpN, s.knN, s.ftN, legW, skinN, legSpec ? legCol : null, legSpec?.reach ?? 0, false, "ln")}
      {hand.foot(s.ftN, s.pose.legN[1], feetKind, fig.footColor, skinN, false, footK, "fn")}
    </g>
  );

  // ── the cloth over the legs ──
  const skirts: React.ReactNode[] = [];
  if (sk) {
    // riding a saddle, a lungi is hitched up to the knee (as every rickshaw-puller ties it) and a long skirt gathered
    const reach = d.riding ? Math.min(sk.reach, lo.kind === "lungi" ? 1.02 : 1.45) : sk.reach;
    const shape = skirtShape(s, D, reach, d.riding ? Math.min(sk.flare, 8) : sk.flare, { legW, margin: sk.kind === "tube" ? 6 : 10 });
    skirts.push(cloth({ ...shape, folds: sk.kind === "drape" ? shape.folds : undefined }, lo, "skirt"));
    if (lo.kind === "lungi") {
      // the knot of a lungi at the front of the waist
      const k = onTorso(s, D.torso * 0.06, D.tw * 0.55);
      skirts.push(<g key="knot">{pen.paint(`M${k.x - 12} ${k.y - 8} q12 -10 24 0 q-4 18 -12 22 q-8 -4 -12 -22 Z`, darker(lo.color), "p")}{pen.edge(`M${k.x - 12} ${k.y - 8} q12 -10 24 0 q-4 18 -12 22 q-8 -4 -12 -22 Z`, "e", 14)}</g>);
    }
  }
  const tops: React.ReactNode[] = [];
  if (longTop && !(hand.spine && longTop.reach < 0.5)) {
    const shape = skirtShape(s, D, longTop.reach, longTop.flare, { legW: legSpec ? legW : lw, margin: longTop.reach < 0.5 ? 4 : 8, waistT: 0.16 });
    tops.push(cloth(shape, up, "topLow"));
  }
  // the torso: a blouse stops at the chest (the midriff shows above a saree), everything else covers it
  const blouse = up.kind === "blouse";
  const torsoParts: React.ReactNode[] = [];
  const spineOnly = !!hand.spine && !burqa;
  if (spineOnly) torsoParts.push(<g key="spine">{hand.spine!(s.hip, s.neck, Math.sqrt(D.tw / BASE.tw / (hand.torsoK ?? 1)))}</g>);
  else {
  if (blouse) torsoParts.push(cloth(torsoShape(s, D, 0, 1), { color: fig.skin, pattern: "plain" }, "mid", hand.skin(fig.skin, false)));
  torsoParts.push(cloth(torsoShape(s, D, blouse ? 0.5 : 0, 1), up, "torso"));
  if (up.kind === "panjabi" && !hand.sparse) {
    // the placket down from the collar
    const a = onTorso(s, D.torso + 2, 6), b = onTorso(s, D.torso * 0.62, 6);
    torsoParts.push(<g key="plk">{pen.line(`M${a.x} ${a.y} L${b.x} ${b.y}`, darker(up.color), 4, "p")}{[0.85, 0.75, 0.66].map((t, i) => { const p = onTorso(s, D.torso * t, 10); return <React.Fragment key={i}>{pen.paint(`M${p.x - 3.5} ${p.y} a3.5 3.5 0 1 0 7 0 a3.5 3.5 0 1 0 -7 0 Z`, "#f2e6c8", "b")}</React.Fragment>; })}</g>);
  }
  if ((up.kind === "shirt" || up.kind === "uniform") && !hand.sparse) {
    const a = onTorso(s, D.torso, 6), b = onTorso(s, -4, 4);
    torsoParts.push(<g key="btn">{pen.line(`M${a.x} ${a.y} L${b.x} ${b.y}`, darker(up.color), 3, "p")}{pen.paint(pathOf([onTorso(s, D.torso + 4, -16), onTorso(s, D.torso - 14, 4), onTorso(s, D.torso + 4, 22)]), mixHex(up.color, "#ffffff", 0.2), "col")}</g>);
  }
  if (up.kind === "uniform" && fig.acc.includes("tabs") && !hand.sparse) {
    // plain shoulder tabs: no rank, no badge, no real insignia
    const p = onTorso(s, D.torso - 4, -D.tw * 0.3), q = rot({ x: 1, y: 0 }, s.pose.lean);
    torsoParts.push(<g key="tabs">{pen.line(`M${p.x - q.x * 22} ${p.y - q.y * 22} L${p.x + q.x * 22} ${p.y + q.y * 22}`, darker(up.color), 9, "t")}</g>);
  }
  if (up.kind === "hoodie" && !hand.sparse) {
    const a = onTorso(s, D.torso + 6, -D.tw * 0.7), b = onTorso(s, D.torso + 26, -D.tw * 0.1);
    torsoParts.push(<g key="hood">{pen.paint(`M${a.x} ${a.y} Q${(a.x + b.x) / 2 - 20} ${b.y - 18} ${b.x} ${b.y} L${a.x + 30} ${a.y + 4} Z`, darker(up.color), "p")}</g>);
  }
  }
  // ── worn across the torso ──
  const across: React.ReactNode[] = [];
  if (fig.acc.includes("belt") && !burqa && !hand.spine && (up.length === "waist" || up.kind === "kameez")) {
    const sh = torsoShape(s, D, 0.04, 0.12, 1);
    across.push(cloth(sh, { color: "#3a2a22", pattern: "plain" }, "belt"));
  }
  if (lo.kind === "saree" && !spineOnly) {
    // the saree's pleated end comes up from the waist across the chest to the far shoulder
    const band = sash(s, D, [0.08, 0.9], [0.98, -0.55], 46 * (D.tw / BASE.tw));
    across.push(cloth(band, { color: lo.color, color2: lo.color2 ?? "#f2c94c", pattern: hand.sparse ? "plain" : "border" }, "sareeUp"));
  }
  if (fig.drape === "orna" && !spineOnly) across.push(cloth(sash(s, D, [0.96, -0.8], [0.96, 0.9], 30 * torsoK), { color: fig.drapeColor, pattern: "plain" }, "ornaV"));
  if (fig.acc.includes("crossbelt") && !spineOnly) across.push(cloth(sash(s, D, [0.96, 0.7], [0.12, -0.9], 18 * torsoK), { color: "#f4f1ea", pattern: "plain" }, "xb"));
  if (fig.acc.includes("lanyard") && !hand.sparse) {
    const a = onTorso(s, D.torso + 4, -10), b = onTorso(s, D.torso * 0.58, 8), c = onTorso(s, D.torso + 4, 20);
    const card = [onTorso(s, D.torso * 0.6, -6), onTorso(s, D.torso * 0.6, 22), onTorso(s, D.torso * 0.42, 22), onTorso(s, D.torso * 0.42, -6)];
    across.push(<g key="lan">{pen.line(`M${a.x} ${a.y} L${b.x} ${b.y} L${c.x} ${c.y}`, "#2f6fd0", 4, "l")}{pen.paint(pathOf(card), "#f4f1ea", "c")}{pen.edge(pathOf(card), "ce", 12)}</g>);
  }
  if (fig.head === "hijab") {
    // the hijab falls over the shoulders and the top of the chest
    const sh = torsoShape(s, spineOnly ? { ...D, tw: D.tw * 1.6 } : D, 0.66, 1.06, 6);
    across.push(cloth(sh, { color: fig.headColor, pattern: "plain" }, "hijabC"));
  }

  // ── head ──
  const layers = figureHead({ ...fig, hairColor: hairCol }, F, pen, id, { hairColor: hairCol, skin: fig.skin, sparse: hand.sparse });
  const neckA = onTorso(s, D.torso - 2, 2), neckB = onTorso(s, D.torso + D.neck + 10 * D.headK, 4);
  const head = (
    <g key="head" transform={`translate(${s.head.x.toFixed(1)} ${s.head.y.toFixed(1)}) rotate(${s.headRot.toFixed(2)}) scale(${D.headK.toFixed(3)})`}>
      {hand.head.draw(d, layers)}
    </g>
  );
  // ── near arm, what it holds, a cane ──
  const caneTip = { x: s.haN.x + 16, y: 0 };
  const near = (
    <g key="near">
      {hand.held(s.haN, d)}
      {hand.limb(s.shN, s.elN, s.haN, aw, skinN, upCol, sleeve, false, "a")}
      {fig.acc.includes("cane") ? <g>{pen.line(`M${s.haN.x - 6} ${s.haN.y - 14} Q${s.haN.x - 10} ${s.haN.y - 34} ${s.haN.x + 8} ${s.haN.y - 30} L${caneTip.x} ${caneTip.y}`, "#7a4a2a", 9, "cane")}</g> : null}
      {hand.hand(s.haN, skinN, aw * 0.62, false, "h")}
      {fig.acc.includes("watch") && sleeve < 1.8 && !hand.sparse ? <g>{pen.line(ring(s.elN, s.haN, aw * 0.5), "#2b2a3a", 6, "w")}</g> : null}
      {fig.acc.includes("bangles") && sleeve < 1.8 ? <g>{pen.line(ring(s.elN, s.haN, aw * 0.5), "#d4a12a", 4, "bg")}{pen.line(ring(s.elN, s.haN, aw * 0.5, 0.86), "#c8402f", 4, "bg2")}</g> : null}
    </g>
  );

  return (
    <g>
      {hand.defs?.(id)}
      {back}
      {farArm}
      {legs}
      {skirts}
      {tops}
      {torsoParts}
      {across}
      {hand.neck(neckA, neckB, 27 * Math.max(0.8, D.headK) * (fig.build === "heavy" ? 1.2 : fig.build === "thin" ? 0.9 : 1), skinN)}
      {front}
      {head}
      {near}
    </g>
  );
};

/** a band round the forearm near the wrist (a watch, bangles) */
function ring(el: P, ha: P, w: number, at = 0.8): string {
  const p = { x: el.x + (ha.x - el.x) * at, y: el.y + (ha.y - el.y) * at }, dx = ha.x - el.x, dy = ha.y - el.y, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w, ny = (dx / l) * w;
  return `M${(p.x - nx).toFixed(1)} ${(p.y - ny).toFixed(1)} L${(p.x + nx).toFixed(1)} ${(p.y + ny).toFixed(1)}`;
}

/** the figure an actor is drawn as, if it has one: given with the drawing, or carried on the character */
export { readFigure } from "./types";
