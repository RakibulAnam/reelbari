import * as THREE from "three";
import type { Character } from "../../schema";
import type { Look, Mark } from "../../stage/design";
import { bodyFrames, bodyOf, color2Of, headLayers, lookOf, markGeo, patternOf, wear, withHeadExtras, type Cloth, type Frame, type Garment, type P } from "../../stage/look";
import type { ActorNow } from "../../stage/play";
import { solve, type Mood } from "../../stage/rig";
import { readFigure, type Figure } from "../../character/body/types";
import { stooped } from "../../character/body/proportions";
import { drawFigureWear, figureOf, lookFromFigure, type WearFrame } from "./figlook";
import { DEF_LIGHT, INK, Pen, SH_CLOTH, SH_SKIN, blobPts, curve, faceFront, hatOn, headBlob, mix, mul, shade, thickAngle, type Blob, type Expr, type Outfit, type P2 } from "./toon";

/**
 * Toon World's people: flat cartoon cards drawn with the pen from github.com/mromidev/claude-animated-shorts
 * (toon.ts, MIT): a bean head with a thick-thin plum outline, a shaded bean body, single-stroke limbs with
 * ink-dot hands, and its library of faces. What is ours is the acting: every card is redrawn each frame from
 * the stage's own joints, so these people lie in bed, sit, walk through doors and carry things like every
 * other art style's. The card stands in the 3D world, turns to the camera, and is lit and shadowed by it.
 */
const CW = 1500, CH = 1150, OX = 750, OY = 1075; // design canvas; (OX, OY) is the spot the actor stands on
const K = 1.5; // stage pixels to design units
const TEX = 0.72; // canvas pixels per design unit
const UNIT = (1.2 / 100) / K; // design unit in world units
const rad = (d: number) => (d * Math.PI) / 180;
const U = (p: { x: number; y: number }): P2 => [OX + p.x * K, OY + p.y * K];

/** our moods and the mouth of somebody talking, as the pen's expressions */
/**
 * Performer tiers (MASTER §1.7.4, T8/T14): a HERO card is redrawn at full size every frame; a TALK card (a person
 * 25–60% of the frame's height, talking or dancing in the background) is drawn at half the texture size and only
 * redrawn when what it shows changes (its pose, mouth, blink, mood or what it holds), so four more performers cost
 * little more than one. Both draw the same person with the same pen.
 */
export type CardTier = "hero" | "talk";
export type CardOpts = { tier?: CardTier };
const TIER_TEX: Record<CardTier, number> = { hero: TEX, talk: TEX * 0.5 };

const EXPR: Record<Mood, [Expr, Expr]> = {
  neutral: ["neutral", "whistle"], happy: ["grin", "laugh"], sleepy: ["smile_closed", "whistle"], shock: ["shock", "shock"], nervous: ["nervous", "pained"],
  stern: ["stern", "whistle"], deadpan: ["neutral", "smile"], sad: ["pained", "nervous"], angry: ["stern", "pained"],
};

export class ActorCard {
  root = new THREE.Group();
  /** where the near hand is, in the card's own space (for something carried) */
  hand = new THREE.Vector3();
  private canvas: HTMLCanvasElement;
  private pen: Pen;
  private tex: THREE.CanvasTexture;
  private mesh: THREE.Mesh;
  private outfit: Outfit;
  private seed: number;
  private phoneLight = new THREE.PointLight("#8fe3ff", 0, 7, 1.8);
  /** the character as designed for this story, when it was (otherwise the old menu look) */
  private look?: Look;
  /** the composed body (character/body), when the character carries one: drapes, accessories, stoop, skin */
  private fig?: Figure;
  /** the figure object the look was made from (a new one, an aged body, is read again) */
  private figSrc?: unknown;
  /** canvas pixels per design unit for this card's tier */
  private texK = TEX;
  readonly tier: CardTier;
  /** the talk tier's last drawn state: the same key draws nothing new */
  private lastKey = "";

  constructor(private c: Character, opts: CardOpts = {}) {
    this.tier = opts.tier === "talk" ? "talk" : "hero";
    this.texK = TIER_TEX[this.tier];
    this.canvas = document.createElement("canvas");
    this.canvas.width = Math.round(CW * this.texK); this.canvas.height = Math.round(CH * this.texK);
    const g = this.canvas.getContext("2d")!;
    this.pen = new Pen(g);
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    // lit by the scene like everything else, but never lost in the dark
    const mat = new THREE.MeshLambertMaterial({ map: this.tex, emissiveMap: this.tex, emissive: "#ffffff", emissiveIntensity: 0.55, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(CW * UNIT, CH * UNIT), mat);
    this.mesh.position.y = (OY - CH / 2) * UNIT;
    this.mesh.castShadow = true;
    // the shadow is the drawing's own shape, not the card's rectangle
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.tex, alphaTest: 0.35 });
    this.root.add(this.mesh, this.phoneLight);
    this.seed = [...c.id].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 97 + 1;
    this.look = lookOf(c);
    // Phase 7: a composed body is drawn through the designed-look pen (a lungi, a sari, a burqa, a panjabi each as
    // themselves), and its drape, accessories and stoop are drawn over it; a designed look keeps its own garments
    const figRaw = (c as { figure?: unknown }).figure;
    this.fig = figureOf(c) ?? undefined;
    if (this.fig) { this.figSrc = figRaw; if (!this.look) this.look = lookFromFigure(figRaw, marksOf(figRaw)); }
    const dress = ["saree", "sari", "kameez", "burqa", "dress"].includes(String(c.top)) || String(c.bottom) === "skirt";
    const hair = String(c.hair ?? "short");
    this.outfit = {
      jacket: c.topColor ?? "#3f6fb5", pants: c.bottomColor ?? "#3b3f52", boots: c.gender === "female" ? "#7a4a2a" : INK,
      // every head is the same warm paper, as in the style: people are told apart by hair, clothes and glasses
      skin: "#ffe2c2", hat: hair === "bald" ? null : hair === "cap" ? "cap" : "hair", hair: hair === "grey" || c.age === "old" ? "#b9b4ad" : c.hairColor ?? "#3a2418", cap: c.topColor ?? "#e2453c",
      moustache: (c.extras ?? []).some((e) => String(e) === "moustache" || String(e) === "beard") ? (c.age === "old" ? "#8d877f" : "#3a2418") : undefined,
      build: c.age === "child" ? "kid" : c.build === "stout" ? "stout" : "adult", dress: dress ? c.topColor ?? "#c25a7a" : undefined,
    };
    // Phase 3: a composed body (character/body) with no designed look is mapped onto the card as far as it goes:
    // its garment colours, a saree, skirt, lungi or burqa as the card's dress, a child's or a heavy build, its hair
    const fig = readFigure((c as { figure?: unknown }).figure);
    if (fig && !this.look) {
      const long = fig.lower.kind === "saree" || fig.lower.kind === "skirt" || fig.lower.kind === "lungi" || fig.upper.kind === "burqa";
      this.outfit = {
        ...this.outfit, jacket: fig.upper.kind === "blouse" ? fig.lower.color : fig.upper.color, pants: fig.lower.kind === "none" ? fig.upper.color : fig.lower.color,
        build: fig.age === "child" ? "kid" : fig.build === "heavy" ? "stout" : "adult", dress: long ? (fig.upper.kind === "burqa" ? fig.upper.color : fig.lower.color) : undefined,
        hat: fig.head === "hijab" || fig.head === "cap" || fig.head === "topi" ? "cap" : fig.hair === "bald" ? null : "hair",
        cap: fig.head !== "none" ? fig.headColor : this.outfit.cap, hair: fig.hairColor,
        moustache: fig.facial === "none" || fig.facial === "stubble" ? undefined : fig.hairColor,
      };
    }
  }

  update(a: ActorNow, pos: THREE.Vector3, _yaw: number, o: { talk: number; blink: boolean; frame: number; screen: string; dark: boolean; cam: THREE.Vector3 }) {
    this.root.position.copy(pos);
    this.root.rotation.y = Math.atan2(o.cam.x - pos.x, o.cam.z - pos.z) * 0.85;
    this.mesh.scale.x = a.face;
    // an aged body (Phase 3 ageing hands the stage another band) is a new figure: dress it again
    if (a.fig && this.fig && a.fig !== this.figSrc && a.fig.age !== this.fig.age && !lookOf(this.c)) { const kit = marksOf(this.figSrc); this.figSrc = a.fig; this.fig = a.fig; this.look = lookFromFigure(a.fig, kit) ?? this.look; }
    if (this.tier === "talk") {
      // the talk tier redraws only when what it shows changes (rounded so a breath of motion is not a change)
      const r = (v: number) => Math.round(v * 2) / 2, ps = a.pose;
      const key = [a.face, a.mood, o.talk > 0.45 ? 1 : 0, o.blink ? 1 : 0, Math.round((a.look?.[0] ?? 0) * 4), String(a.held ?? ""), a.held === "phone" ? o.screen : "", o.dark ? 1 : 0,
        r(ps.lean), r(ps.head), r(ps.hip), ...ps.armN.map(r), ...ps.armF.map(r), ...ps.legN.map(r), ...ps.legF.map(r), r(ps.finger ?? 0)].join(",");
      if (key === this.lastKey) { this.place(a); return; }
      this.lastKey = key;
    }
    const s = solve(a.pose), p = this.pen, g = p.g, ot = this.outfit, c = this.c;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(this.texK, 0, 0, this.texK, 0, 0);
    g.lineJoin = "round"; g.lineCap = "round";
    if (this.look) { p.rot = null; this.finish(a, o, this.drawLook(this.look, a, o)); return; }
    const H: Blob = headBlob(this.seed, 104, 1), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
    const light = DEF_LIGHT, thick = thickAngle(light), ow = 5 * u;
    const kid = ot.build === "kid" ? 0.86 : 1;
    const J = (q: { x: number; y: number }): P2 => { const v = U(q); return [OX + (v[0] - OX) * kid, OY + (v[1] - OY) * kid]; };
    const hip = J(s.hip), chest = J(s.chest), neck = J(s.neck), head = J(s.head);
    const limb = (pts: P2[], w: number, col: string) => p.stroke(pts, w, col);
    const foot = (at: P2, shin: number, col: string) => { const r = rad(shin), b: P2 = [at[0] + Math.cos(r) * 15 * u, at[1] - Math.sin(r) * 15 * u]; if (col !== INK) p.stroke([at, b], 7.5 * u + 3, INK); p.stroke([at, b], 7.5 * u, col); };
    const armCol = mix(ot.jacket, INK, 0.5), farArm = mix(ot.jacket, INK, 0.68), legCol = mix(ot.pants, INK, 0.55), farLeg = mix(ot.pants, INK, 0.75);
    const up = Math.hypot(chest[0] - hip[0], chest[1] - hip[1]) || 1, ux = (chest[0] - hip[0]) / up, uy = (chest[1] - hip[1]) / up;
    // shoulders sit just under the neck, hips at the bottom of the bean
    const sh: P2 = [chest[0] - ux * 0.06 * HH, chest[1] - uy * 0.06 * HH], hp: P2 = [hip[0] + ux * 0.1 * HH, hip[1] + uy * 0.1 * HH];
    p.rot = null;
    // far arm, legs
    limb([sh, J(s.elF), J(s.haF)], 5.2 * u, farArm); p.dot(...J(s.haF), 5.5 * u);
    // seated or lying, a sari is two draped legs; standing, it is a bell to the floor
    const kN = J(s.knN), seated = Math.abs(kN[0] - hp[0]) > 0.3 * HH || a.pose.lean < -45;
    if (ot.dress && seated) {
      for (const [k, f, sh2] of [[J(s.knF), J(s.ftF), 0.8], [kN, J(s.ftN), 1]] as const) { p.stroke([hp, k, f], 0.3 * HH + 2 * ow, INK); p.stroke([hp, k, f], 0.3 * HH, shade(ot.dress, sh2)); }
      foot(J(s.ftF), a.pose.legF[1], ot.boots); foot(J(s.ftN), a.pose.legN[1], ot.boots);
    } else if (!ot.dress) {
      limb([hp, J(s.knF), J(s.ftF)], 5.8 * u, farLeg); foot(J(s.ftF), a.pose.legF[1], ot.boots === INK ? INK : shade(ot.boots, 0.82));
      limb([hp, J(s.knN), J(s.ftN)], 5.8 * u, legCol); foot(J(s.ftN), a.pose.legN[1], ot.boots);
    } else {
      // a sari or kameez: a bell from the hips to the feet, feet peeping out
      foot(J(s.ftF), a.pose.legF[1], ot.boots); foot(J(s.ftN), a.pose.legN[1], ot.boots);
      const fN = J(s.ftN), fF = J(s.ftF), lo = Math.max(fN[1], fF[1]) - 5 * u, x0 = Math.min(fN[0], fF[0]) - 0.34 * W, x1 = Math.max(fN[0], fF[0]) + 0.34 * W;
      const bell: P2[] = [[hp[0] - 0.27 * W, hp[1] - 0.12 * HH], ...curve([x0, lo], [(x0 + x1) / 2, lo + 0.05 * HH], [x1, lo]), [hp[0] + 0.27 * W, hp[1] - 0.12 * HH]];
      p.gradFill(bell, ot.dress, mul(ot.dress, SH_CLOTH), light);
      p.clip(bell, () => p.band([[x0, lo - 0.1 * HH], [x1, lo - 0.1 * HH]], "#f2c94c", 0.05 * HH, 1.5 * u));
      p.inkRing(bell, ow, thick);
    }
    // the bean body, leaning with the pose
    const lean = Math.atan2(ux, -uy);
    const T: Blob = { a: (ot.build === "stout" ? 0.36 : 0.31) * W, b: up * 0.5 + 0.06 * HH, nTop: 2.2, nBot: 2.5, egg: 0.1, asym: 0.06, rot: lean, noise: 0.006, seed: this.seed + 7 };
    const tc: P2 = [(hip[0] + chest[0]) / 2 + ux * 0.02 * HH, (hip[1] + chest[1]) / 2 + uy * 0.02 * HH], tp = blobPts(tc[0], tc[1], T);
    const cloth = ot.dress ?? ot.jacket;
    p.gradFill(tp, cloth, mul(cloth, SH_CLOTH), light);
    if (ot.dress) p.clip(tp, () => p.band([[tc[0] - T.a, tc[1] + 0.2 * T.b], [tc[0] + T.a, tc[1] - 0.75 * T.b]], "#f2c94c", 0.05 * HH, 1.5 * u));
    p.inkRing(tp, ow, thick);
    // the head: paper skin, hair, face, glasses
    const tilt = rad(a.pose.lean + a.pose.head);
    const hc: P2 = [head[0], head[1] - 0.04 * HH];
    p.rot = [tilt, neck[0], neck[1]];
    const hx = neck[0] + 4 * u, hy = neck[1] - H.b * 0.92;
    void hc;
    if (String(c.hair) === "bun") p.ell(hx - 0.62 * H.a, hy - 0.86 * H.b, 0.34 * H.a, 0.32 * H.b, ot.hair ?? INK);
    if (["long", "ponytail", "braid"].includes(String(c.hair))) p.ell(hx - 0.8 * H.a, hy + 0.5 * H.b, 0.3 * H.a, 0.95 * H.b, ot.hair ?? INK);
    const hpts = blobPts(hx, hy, H);
    p.shadedFill(hpts, ot.skin!, mul(ot.skin!, SH_SKIN), light, H.a);
    p.inkRing(hpts, ow, thick);
    hatOn(p, ot, hpts, H, hx, hy, light, this.seed, 1, false);
    const talking = o.talk > 0.45;
    const expr = (Object.hasOwn(EXPR, a.mood) ? EXPR[a.mood] : EXPR.neutral)[talking ? 1 : 0];
    faceFront(p, hx, hy + 0.08 * H.b, W, expr, 1, Math.max(-1, Math.min(1, a.look[0])), o.blink ? 1 : 0, false, ot.skin!, ot.moustache, ot.build === "stout");
    if ((c.extras ?? []).some((e) => String(e) === "glasses")) { const fx = hx + 7 * u; for (const sd of [-1, 1]) p.ell(fx + sd * 13.5 * u, hy + 0.08 * H.b, 10.5 * u, 10.5 * u, null, 2.6 * u); p.stroke([[fx - 3 * u, hy + 0.06 * H.b], [fx + 3 * u, hy + 0.06 * H.b]], 2.2 * u); }
    if (c.gender === "female") p.dot(hx + 7 * u, hy - 0.42 * H.b, 2.4 * u, "#c81e4a");
    p.rot = null;
    // what the near hand holds, then the near arm over it
    const ha = J(s.haN);
    this.hold(a, o, ha, u);
    limb([sh, J(s.elN), ha], 5.2 * u, armCol); p.dot(ha[0], ha[1], 5.5 * u);
    { const f = a.pose.finger ?? 0; if (f > 0.7 && !a.held) { const el = J(s.elN), dx = ha[0] - el[0], dy = ha[1] - el[1], l = Math.hypot(dx, dy) || 1; p.stroke([ha, [ha[0] + (dx / l) * 9 * u, ha[1] + (dy / l) * 9 * u]], 4.2 * u); } }
    this.finish(a, o, ha);
  }

  /**
   * Contract v2 on top of the drawing, called after update() every frame of a v2 reel (identity values put the
   * card back exactly as it was built, so a card reused across frames never keeps an old look):
   *  - alpha: see-through (a ghost fading); the alpha test follows so the outline fades with the fill;
   *  - rot: degrees, + leans clockwise as in the 2D stage, about the feet;
   *  - scale: a size change (keys, curves, age), about the feet; dx, dy: world units;
   *  - breath: the chest's rise 0..1 (a tiny stretch up from the feet); sway: weight from foot to foot -1..1;
   *  - variant: "shadow" (a dark shape), "double" (half there), "eyes" (almost nothing).
   */
  style(o: { alpha?: number; rot?: number; scale?: number; dx?: number; dy?: number; breath?: number; sway?: number; variant?: string } = {}) {
    const m = this.mesh.material as THREE.MeshLambertMaterial;
    const v = o.variant, fin = (x: unknown, d: number) => (typeof x === "number" && Number.isFinite(x) ? x : d);
    const alpha = Math.max(0, Math.min(1, fin(o.alpha, 1) * (v === "double" ? 0.5 : v === "eyes" ? 0.14 : v === "shadow" ? 0.82 : 1)));
    m.opacity = alpha;
    m.alphaTest = Math.max(0.02, 0.35 * alpha);
    m.color.set(v === "shadow" ? "#1c1a26" : "#ffffff");
    m.emissive.set(v === "shadow" ? "#000000" : "#ffffff");
    this.mesh.castShadow = alpha > 0.5;
    this.mesh.visible = alpha > 0.01;
    const s = Math.max(0.05, fin(o.scale, 1)), breath = fin(o.breath, 0), sway = fin(o.sway, 0);
    this.root.scale.set(s, s * (1 + breath * 0.008), s);
    this.root.position.x += fin(o.dx, 0) + sway * 0.05;
    this.root.position.y += fin(o.dy, 0);
    this.root.rotation.z = (-fin(o.rot, 0) * Math.PI) / 180 + sway * 0.012;
  }

  /** what the near hand holds (the rig's own items) */
  private hold(a: ActorNow, o: { screen: string }, ha: P2, u: number) {
    const p = this.pen, lying = a.pose.lean < -45;
    const rect = (w: number, h: number, col: string, r = 0): P2[] => { const cs = Math.cos(r), sn = Math.sin(r); return ([[-w, -h], [w, -h], [w, h], [-w, h]] as P2[]).map(([x, y]) => [ha[0] + 6 * u + x * cs - y * sn, ha[1] - 10 * u + x * sn + y * cs]); };
    if (a.held === "phone") { const r = lying ? 1.3 : -0.2; p.poly(rect(9 * u, 18 * u, "#20222e", r), "#20222e"); p.poly(rect(6.5 * u, 14 * u, o.screen, r), o.screen, 0); }
    else if (a.held === "book" || a.held === "bookUpside") { const r = a.held === "bookUpside" ? Math.PI - 0.1 : -0.1; p.poly(rect(19 * u, 25 * u, "#c8402f", r), "#c8402f"); p.poly(rect(11 * u, 6 * u, "#fff4d6", r).map(([x, y]) => [x, y - 9 * u * Math.cos(r)] as P2), "#fff4d6", 1.2 * u); }
    else if (a.held === "cup") p.poly(rect(7 * u, 8 * u, "#fff8e0"), "#fff8e0");
    else if (a.held === "money") p.poly(rect(13 * u, 8 * u, "#8fcf8a", -0.2), "#8fcf8a");
    else if (a.held === "bag") p.poly(rect(15 * u, 17 * u, "#e8825a").map(([x, y]) => [x, y + 26 * u] as P2), "#e8825a");
  }

  /** the talk tier's frame that drew nothing new: the hand keeps its place, mirrored to the way they face */
  private lastHand: P2 = [OX, OY - 500];
  private place(a: ActorNow) { const ha = this.lastHand; this.hand.set(((ha[0] - OX) * UNIT) * a.face, (OY - ha[1]) * UNIT, 0.06); }

  private finish(a: ActorNow, o: { screen: string; dark: boolean }, ha: P2) {
    this.tex.needsUpdate = true;
    this.lastHand = ha;
    this.hand.set(((ha[0] - OX) * UNIT) * a.face, (OY - ha[1]) * UNIT, 0.06);
    this.phoneLight.color.set(o.screen);
    this.phoneLight.position.set(this.hand.x * 0.7, this.hand.y, 1.0);
    this.phoneLight.intensity = a.held === "phone" ? (o.dark ? 9 : 1) : 0;
  }

  /**
   * A designed character as a toon card: the same pen, bean body and paper head, but the hair, headwear, beard,
   * clothes and what they carry come from the design (stage/look.ts gives the shapes; this draws them in ink).
   */
  private drawLook(look: Look, a: ActorNow, o: { talk: number; blink: boolean; screen: string }): P2 {
    const fig = this.fig;
    // an old composed body stoops (the same bend the 2D body gives it), never when lying or seated
    const stoop = fig ? (fig.age === "old" ? 9 : 0) : 0;
    const pose = stoop ? stooped(a.pose, stoop) : a.pose;
    const s = solve(pose), p = this.pen, b = bodyOf(look), h = b.scale;
    const H: Blob = headBlob(this.seed, 104 * Math.max(0.74, h * b.headK), 1), W = 2 * H.a, HH = 2 * H.b, u = W / 100;
    const light = DEF_LIGHT, thick = thickAngle(light), ow = 5 * u, k = K * h;
    const J = (q: { x: number; y: number }): P2 => [OX + q.x * k, OY + q.y * k];
    const hip = J(s.hip), chest = J(s.chest), neck = J(s.neck);
    // a composed body shows its skin more (people are told apart by it too); a designed look keeps the paper head
    const top = look.top, paper = mix("#ffe2c2", look.skin, fig ? 0.5 : 0.22), bare = mix(look.skin, INK, 0.28), bareFar = mix(look.skin, INK, 0.45);
    const tw = (0.29 * W) / k;
    const w = wear(s, pose, look, { tw, round: 0.4, legW: 26 * b.headK });
    const bot = w.bottom, boots = look.shoes ?? INK;
    const part = (pts: P2[], r: number): P2[] => { const m = (x: P2, y: P2, t: number): P2 => [x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]; return r <= 1 ? [pts[0], m(pts[0], pts[1], r)] : [pts[0], pts[1], m(pts[1], pts[2], Math.min(1, r - 1))]; };
    const limb = (pts: P2[], wd: number, skin: string, cloth: string, reach: number) => { p.stroke(pts, wd, skin); if (reach > 0) p.stroke(part(pts, reach), wd + (reach < 1.8 ? 1.6 * u : 0), cloth); };
    const foot = (at: P2, shin: number, col: string) => { const r = rad(shin), e: P2 = [at[0] + Math.cos(r) * 15 * u, at[1] - Math.sin(r) * 15 * u]; if (col !== INK) p.stroke([at, e], 7.5 * u + 3, INK); p.stroke([at, e], 7.5 * u, col); };
    const marks = (ms: Mark[], f: Frame, to: (q: P) => P2, sc: number) => {
      for (const m of ms) {
        const gm = markGeo(m, f), pts = gm.pts.map(to);
        if (gm.kind === "fill") p.poly(pts, m.color, Math.max(1.1 * u, Math.min(2.6 * u, gm.size * sc * 0.14)));
        else { const wd = Math.max(gm.w * sc, 1.8 * u), line = gm.kind === "ring" ? [...pts, pts[0]] : pts; if (wd > 3.4 * u) p.stroke(line, wd + 2.4 * u, INK); p.stroke(line, wd, m.color); }
      }
    };
    const cloth = (c: Cloth, g: Garment) => {
      const col = c.far ? shade(g.color, 0.8) : g.color, pts = c.pts.map(J), c2 = color2Of(g);
      p.gradFill(pts, col, mul(col, SH_CLOTH), light);
      const pr = patternOf(g.pattern, c, 1.15);
      if (pr.lines.length + pr.dots.length) p.clip(pts, () => { for (const l of pr.lines) p.stroke(l.pts.map(J), l.w * k, c2); for (const d of pr.dots) p.dot(...J(d.c), d.r * k, d.inner ? col : c2); });
      for (const f of c.folds ?? []) p.stroke(f.map(J), 1.4 * u, mix(col, INK, 0.55));
      p.inkRing(pts, ow, thick);
    };
    const fr = bodyFrames(s, pose, tw);
    const extras = (on: string) => { for (const e of look.extras) { if (e.on === "head") continue; const f = fr[e.on]; const ms = on === "back" ? (e.on === "back" ? e.marks : e.marks.filter((m) => m.behind)) : e.on === on ? e.marks.filter((m) => !m.behind) : []; if (ms.length) marks(ms, f, J, k); } };
    const up = Math.hypot(chest[0] - hip[0], chest[1] - hip[1]) || 1, ux = (chest[0] - hip[0]) / up, uy = (chest[1] - hip[1]) / up;
    const sh: P2 = [chest[0] - ux * 0.06 * HH, chest[1] - uy * 0.06 * HH], hp: P2 = [hip[0] + ux * 0.1 * HH, hip[1] + uy * 0.1 * HH];
    const armCol = mix(top.color, INK, 0.5), farArm = mix(top.color, INK, 0.68), legCol = mix(bot.color, INK, 0.55), farLeg = mix(bot.color, INK, 0.75);
    p.rot = null;
    extras("back");
    // the figure's drape and accessories need the torso's frame; the torso blob is laid out the same way below
    const wf = (): WearFrame => {
      const lean0 = Math.atan2(ux, -uy), Ta = (0.31 + 0.075 * look.weight) * W, Tb = up * 0.5 + 0.06 * HH; void lean0;
      return { sh, hp, neck, tc: [(hip[0] + chest[0]) / 2 + ux * 0.02 * HH, (hip[1] + chest[1]) / 2 + uy * 0.02 * HH], ta: Ta, tb: Tb, ux, uy, haN: J(s.haN), elN: J(s.elN), haF: J(s.haF), elF: J(s.elF), floor: OY, u, HH, ow };
    };
    if (fig) drawFigureWear(p, fig, wf(), "back");
    limb([sh, J(s.elF), J(s.haF)], 5.2 * u, bareFar, farArm, w.sleeve); p.dot(...J(s.haF), 5.5 * u);
    extras("handFar");
    limb([hp, J(s.knF), J(s.ftF)], 5.8 * u, bareFar, farLeg, w.legReach); foot(J(s.ftF), pose.legF[1], boots === INK ? INK : shade(boots, 0.82));
    limb([hp, J(s.knN), J(s.ftN)], 5.8 * u, bare, legCol, w.legReach); foot(J(s.ftN), pose.legN[1], boots);
    extras("feet");
    // a lungi, a skirt, the fall of a sari; then the tail of a panjabi, a coat or a frock over it
    for (const c of w.botLow) cloth(c, bot);
    for (const c of w.topLow) cloth(c, top);
    // the bean body, leaning with the pose, as wide as they are heavy
    const lean = Math.atan2(ux, -uy);
    const T: Blob = { a: (0.31 + 0.075 * look.weight) * W, b: up * 0.5 + 0.06 * HH, nTop: 2.2, nBot: 2.5, egg: 0.1 + Math.max(0, look.weight) * 0.12, asym: 0.06, rot: lean, noise: 0.006, seed: this.seed + 7 };
    const tc: P2 = [(hip[0] + chest[0]) / 2 + ux * 0.02 * HH, (hip[1] + chest[1]) / 2 + uy * 0.02 * HH], tp = blobPts(tc[0], tc[1], T);
    const across: P2 = [-uy, ux], slab = (t0: number, t1: number): P2[] => ([[-2, t0], [2, t0], [2, t1], [-2, t1]] as P2[]).map(([x, y]) => [tc[0] + across[0] * x * T.a + ux * y * T.b, tc[1] + across[1] * x * T.a + uy * y * T.b]);
    const chestOnly = top.length === "chest";
    p.gradFill(tp, chestOnly ? paper : top.color, mul(chestOnly ? paper : top.color, SH_CLOTH), light);
    if (chestOnly) p.clip(tp, () => { p.poly(slab(-2, -0.42), bot.color, 0); p.poly(slab(0.02, 2), top.color, 1.2 * u); });
    const tpP = tp.map(([x, y]) => ({ x, y })), hemY = chestOnly ? 0.02 : -0.98, hem = slab(hemY, hemY).slice(0, 2).map(([x, y]) => ({ x, y }));
    const pr = patternOf(top.pattern === "border" && w.topLow.length ? "plain" : top.pattern, { pts: tpP, hem, ang: (lean * 180) / Math.PI }, 1.15 * k);
    if (pr.lines.length + pr.dots.length) p.clip(chestOnly ? slab(0.02, 2) : tp, () => p.clip(tp, () => { const c2 = color2Of(top); for (const l of pr.lines) p.stroke(l.pts.map((q) => [q.x, q.y] as P2), l.w, c2); for (const d of pr.dots) p.dot(d.c.x, d.c.y, d.r, d.inner ? top.color : c2); }));
    p.inkRing(tp, ow, thick);
    extras("waist"); extras("chest"); extras("neck");
    if (fig) drawFigureWear(p, fig, wf(), "front");
    // an arm raised above the shoulders goes up BEHIND the head, so it never draws a line across the face
    const raised = J(s.haN)[1] < neck[1] - 0.15 * HH;
    if (raised) limb([sh, J(s.elN), J(s.haN)], 5.2 * u, bare, armCol, w.sleeve);
    // the head: paper with a breath of their skin, then what the design puts on it, then the pen's own face
    const tilt = rad(pose.lean + pose.head);
    p.rot = [tilt, neck[0], neck[1]];
    const hx = neck[0] + 4 * u, hy = neck[1] - H.b * 0.92;
    const L = headLayers(withHeadExtras(look), { ax: 1.04, bx: -0.245, by: 0.14 }), hf: Frame = { o: { x: hx, y: hy }, rot: 0, u: H.a }, same = (q: P): P2 => [q.x, q.y];
    marks(L.behind, hf, same, 1);
    const hpts = blobPts(hx, hy, H);
    p.shadedFill(hpts, paper, mul(paper, SH_SKIN), light, H.a);
    p.inkRing(hpts, ow, thick);
    marks(L.upper, hf, same, 1);
    if (L.patch) p.poly(markGeo(L.patch, hf).pts.map(same), paper, 0);
    marks(L.lower, hf, same, 1);
    if (L.lips) p.poly(markGeo(L.lips, hf).pts.map(same), paper, 0);
    const expr = (Object.hasOwn(EXPR, a.mood) ? EXPR[a.mood] : EXPR.neutral)[o.talk > 0.45 ? 1 : 0];
    faceFront(p, hx, hy + 0.08 * H.b, W, expr, 1, Math.max(-1, Math.min(1, a.look[0])), o.blink ? 1 : 0, false, paper, undefined, look.weight > 0.45);
    marks(L.lines, hf, same, 1);
    p.rot = null;
    const ha = J(s.haN);
    this.hold(a, o, ha, u);
    if (!raised) limb([sh, J(s.elN), ha], 5.2 * u, bare, armCol, w.sleeve);
    extras("handNear");
    p.dot(ha[0], ha[1], 5.5 * u);
    if (fig) drawFigureWear(p, fig, wf(), "hands");
    { const f = a.pose.finger ?? 0; if (f > 0.7 && !a.held) { const el = J(s.elN), dx = ha[0] - el[0], dy = ha[1] - el[1], l = Math.hypot(dx, dy) || 1; p.stroke([ha, [ha[0] + (dx / l) * 9 * u, ha[1] + (dy / l) * 9 * u]], 4.2 * u); } }
    return ha;
  }
}

/** the look kit's face marks a figure carries along (wire.ts figureFromLook), if any */
function marksOf(raw: unknown): Mark[] | undefined {
  const m = raw && typeof raw === "object" ? (raw as { marks?: unknown }).marks : undefined;
  return Array.isArray(m) ? (m as Mark[]) : undefined;
}
