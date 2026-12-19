/**
 * Hand shapes (MASTER §6 item 23, A16h; 11 §5): every shape a hand can make, as numbers, and the drawing geometry of
 * each shape in each 2D art style.
 *
 * Why numbers and not drawings: one shape has to be drawn by three art styles today and posed on the 5-finger 3D
 * rig later. So a shape is a curl per finger (0 straight … 1 folded into the palm), a spread per finger and a thumb
 * angle; `handShape(kind, style)` turns that into paths in the hand's own frame, and the 3D rig can read the same
 * curls (`fingerCurls`) to bend its bones.
 *
 * The hand's own frame: the wrist is at (0, 0), `u` runs along the forearm out to the fingertips, `v` runs across the
 * hand towards the thumb. When the arm hangs down, the thumb side faces the way the actor faces; when the forearm
 * points forward, the thumb side is up (that is why a thumbs-up reads with the forearm held level).
 *
 * Everything here is pure and lenient: an unknown shape name becomes "relaxed", never an error.
 */

export const HAND_KINDS = [
  // the shapes the task and 11 §5 P0 ask for
  "relaxed", "open", "fist", "point", "grip_cylinder", "grip_flat", "pinch", "wave", "namaste", "salam", "thumbs_up",
  "thumbs_down", "holding_cup", "writing", "count_2", "count_3", "count_4", "peace", "cupped", "beckon", "shush",
  "claw", "hook", "spherical", "lateral", "ok", "salute",
] as const;
export type HandKind = (typeof HAND_KINDS)[number];
export const HAND_STYLES = ["flat", "doodle", "stick"] as const;
export type HandStyle = (typeof HAND_STYLES)[number];

/** a finger: how far it folds into the palm (0..1) and how far it fans out towards the thumb (degrees, + = thumb side) */
export type Finger = { curl: number; spread: number };
/** the thumb: its angle off the fingers' line (degrees, + = away from the palm, - = across it) and how far it bends */
export type Thumb = { angle: number; curl: number };
export type HandDef = {
  /** index, middle, ring, little */
  fingers: [Finger, Finger, Finger, Finger];
  thumb: Thumb;
  /** the palm is turned over (thumbs-down, a palm-up dua): mirror across the forearm line */
  flip?: boolean;
  /** where a held thing sits, in the hand's frame; absent = in the middle of the closed fingers */
  grip?: [number, number];
  /** the wrist moves in a loop while the shape is held (wave, beckon) */
  wiggle?: { deg: number; curl?: number; hz: number };
  /** one line, for the director's menu and the sheet */
  says: string;
  /** the P0/P1 list from 11 §5 */
  priority: "P0" | "P1";
};

const f = (curl: number, spread = 0): Finger => ({ curl, spread });
const fan = (c: [number, number, number, number], s: [number, number, number, number] = [0, 0, 0, 0]): HandDef["fingers"] => [f(c[0], s[0]), f(c[1], s[1]), f(c[2], s[2]), f(c[3], s[3])];
const OPEN_FAN: [number, number, number, number] = [7, 2, -3, -8];
const ACROSS: Thumb = { angle: -55, curl: 0.35 };

export const HANDS: Record<HandKind, HandDef> = {
  relaxed: { fingers: fan([0.25, 0.3, 0.35, 0.4], [3, 1, -1, -3]), thumb: { angle: 30, curl: 0.25 }, says: "resting, neutral", priority: "P0" },
  open: { fingers: fan([0, 0, 0, 0], OPEN_FAN), thumb: { angle: 50, curl: 0 }, says: "open palm: stop, greet, present", priority: "P0" },
  fist: { fingers: fan([1, 1, 1, 1]), thumb: ACROSS, says: "fist: anger, power, knock, cheer pump", priority: "P0" },
  point: { fingers: fan([0, 1, 1, 1]), thumb: ACROSS, grip: [30, 6], says: "index points: there, you, press", priority: "P0" },
  grip_cylinder: { fingers: fan([0.85, 0.85, 0.85, 0.85]), thumb: { angle: -40, curl: 0.2 }, grip: [17, 0], says: "power grip round a stick, handle or pole", priority: "P0" },
  grip_flat: { fingers: fan([0.05, 0.05, 0.08, 0.1], [2, 0, -1, -2]), thumb: { angle: 22, curl: 0 }, grip: [17, 0], says: "flat palm under a tray, plate or basket", priority: "P0" },
  pinch: { fingers: fan([0.5, 0.85, 0.9, 0.95]), thumb: { angle: 12, curl: 0.45 }, says: "thumb and index meet: a pinch of salt, a bead", priority: "P0" },
  wave: { fingers: fan([0, 0, 0, 0], [12, 4, -4, -12]), thumb: { angle: 70, curl: 0 }, wiggle: { deg: 18, hz: 2.2 }, says: "spread hand, wrist swinging: hello, goodbye", priority: "P0" },
  namaste: { fingers: fan([0, 0, 0, 0]), thumb: { angle: 8, curl: 0 }, says: "flat joined palm (one of a pair): namaste, thanks, plea", priority: "P0" },
  salam: { fingers: fan([0.05, 0.05, 0.05, 0.08], [1, 0, 0, -1]), thumb: { angle: 14, curl: 0 }, says: "flat hand laid on the heart: salam, sincerity", priority: "P0" },
  thumbs_up: { fingers: fan([1, 1, 1, 1]), thumb: { angle: 92, curl: 0 }, says: "thumbs up (forearm level): good, like", priority: "P0" },
  thumbs_down: { fingers: fan([1, 1, 1, 1]), thumb: { angle: 92, curl: 0 }, flip: true, says: "thumbs down (forearm level): bad, reject", priority: "P0" },
  holding_cup: { fingers: fan([0.55, 0.75, 0.85, 0.9]), thumb: { angle: 28, curl: 0.35 }, grip: [24, 2], says: "fingers through a cup handle or round a glass", priority: "P0" },
  writing: { fingers: fan([0.4, 0.55, 0.9, 0.95]), thumb: { angle: 18, curl: 0.4 }, says: "pen or chalk between thumb and fingers", priority: "P0" },
  count_2: { fingers: fan([0, 0, 1, 1], [8, -4, 0, 0]), thumb: ACROSS, says: "two fingers: two", priority: "P0" },
  count_3: { fingers: fan([0, 0, 0, 1], [8, 1, -7, 0]), thumb: ACROSS, says: "three fingers: three", priority: "P0" },
  count_4: { fingers: fan([0, 0, 0, 0], OPEN_FAN), thumb: { angle: -30, curl: 0.5 }, says: "four fingers, thumb tucked: four", priority: "P0" },
  peace: { fingers: fan([0, 0, 1, 1], [12, -8, 0, 0]), thumb: ACROSS, says: "V: victory, selfie", priority: "P0" },
  cupped: { fingers: fan([0.3, 0.3, 0.32, 0.35]), thumb: { angle: 18, curl: 0.15 }, flip: true, grip: [18, 0], says: "cupped palm up (one of a pair): dua, receiving", priority: "P0" },
  beckon: { fingers: fan([0.45, 0.5, 0.55, 0.6]), thumb: { angle: 25, curl: 0.2 }, wiggle: { deg: 6, curl: 0.4, hz: 1.6 }, says: "palm-down scoop: come here (the Bangla way)", priority: "P0" },
  shush: { fingers: fan([0, 1, 1, 1]), thumb: ACROSS, says: "index up at the lips: quiet", priority: "P0" },
  claw: { fingers: fan([0.55, 0.55, 0.55, 0.55], [14, 5, -5, -14]), thumb: { angle: 60, curl: 0.5 }, says: "claw: monster, tiger, kids' growl", priority: "P1" },
  hook: { fingers: fan([0.7, 0.7, 0.72, 0.75]), thumb: { angle: 30, curl: 0 }, grip: [25, 0], says: "fingers hooked through a bag or bucket handle", priority: "P0" },
  spherical: { fingers: fan([0.42, 0.45, 0.48, 0.5], [12, 4, -4, -12]), thumb: { angle: 66, curl: 0.3 }, grip: [26, 2], says: "round a ball, a fruit, a pot's neck", priority: "P0" },
  lateral: { fingers: fan([0.85, 0.9, 0.92, 0.95]), thumb: { angle: -8, curl: 0.1 }, grip: [22, 8], says: "key or card pressed by the thumb", priority: "P1" },
  ok: { fingers: fan([0.72, 0, 0, 0], [0, 2, -3, -8]), thumb: { angle: 34, curl: 0.55 }, says: "OK ring: fine (avoid in Middle East packs)", priority: "P1" },
  salute: { fingers: fan([0, 0, 0, 0]), thumb: { angle: 6, curl: 0 }, says: "flat hand at the brow: salute", priority: "P1" },
};

/** words the director or a script might use for a shape */
const ALIAS: Record<string, HandKind> = {
  neutral: "relaxed", rest: "relaxed", idle: "relaxed", palm: "open", stop: "open", flat: "grip_flat", tray: "grip_flat",
  punch: "fist", knock: "fist", index: "point", grip: "grip_cylinder", power: "grip_cylinder", cylinder: "grip_cylinder", hold: "grip_cylinder",
  stick: "grip_cylinder", handle: "grip_cylinder", pray: "namaste", joined: "namaste", nomoskar: "namaste", "নমস্কার": "namaste",
  "সালাম": "salam", heart: "salam", hand_on_heart: "salam", adab: "salute", like: "thumbs_up", thumb: "thumbs_up", dislike: "thumbs_down",
  cup: "holding_cup", glass: "holding_cup", tea: "holding_cup", pen: "writing", chalk: "writing", precision: "writing", write: "writing",
  two: "count_2", three: "count_3", four: "count_4", five: "open", one: "point", victory: "peace", v: "peace", dua: "cupped", munajat: "cupped",
  come: "beckon", come_here: "beckon", quiet: "shush", tiger: "claw", monster: "claw", bag: "hook", ball: "spherical", fruit: "spherical",
  key: "lateral", card: "lateral", fine: "ok", hello: "wave", bye: "wave",
};

/** Any word to a hand shape; unknown words are "relaxed" (never an error). */
export function readHandKind(raw: unknown): HandKind {
  if (typeof raw !== "string") return "relaxed";
  const w = raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if ((HAND_KINDS as readonly string[]).includes(w)) return w as HandKind;
  return ALIAS[w] ?? "relaxed";
}
export const readHandStyle = (raw: unknown): HandStyle => {
  const w = typeof raw === "string" ? raw.toLowerCase() : "";
  if (w === "notebookdoodle" || w === "doodle") return "doodle";
  if (w === "stickman" || w === "stick") return "stick";
  return "flat";
};

/** The curl of [thumb, index, middle, ring, little], 0..1, for a 3D five-finger rig (Toon World) to bend its bones by. */
export function fingerCurls(kind: HandKind | string): [number, number, number, number, number] {
  const d = HANDS[readHandKind(kind)];
  return [d.thumb.curl, ...d.fingers.map((x) => x.curl)] as [number, number, number, number, number];
}

// ───────────── geometry ─────────────
export type HP = { x: number; y: number };
/** a finger or thumb as a polyline (hand frame) and its width */
export type Seg = { pts: HP[]; w: number };
/**
 * A hand shape ready to draw: x = u (along the forearm), y = v (towards the thumb), wrist at the origin.
 *  - palm: the palm outline (null in styles that draw no palm);
 *  - ext: fingers that stand out past the knuckles, drawn as one silhouette with the palm;
 *  - curled: fingers folded over the palm, drawn in front of it (and in front of a held thing: the grip);
 *  - thumb, and whether it lies across the front of the hand;
 *  - dot: the stickman's hand is a dot with lines for the fingers that stand out;
 *  - grip: where a held thing sits; tip: the tip of the pointing finger (for a button press, a lip shush);
 *  - size: the hand's reach (for a style's line weights).
 */
export type HandGeo = {
  kind: HandKind; style: HandStyle;
  palm: string | null; ext: Seg[]; curled: Seg[]; thumb: Seg | null; thumbFront: boolean;
  dot: number; grip: HP; tip: HP | null; size: number;
};

const KNUCKLE = 22;
const BASES = [7.5, 2.5, -2.5, -7.5];
const LENGTHS: [number, number][] = [[11, 9], [12, 10], [11, 9], [9, 7]];
const rad = (d: number) => (d * Math.PI) / 180;
const clamp01 = (v: number) => (Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0);

/** a finger seen from the back of the hand: bending into the picture shortens it, past 90° it folds back over the palm */
function fingerPts(base: HP, spread: number, curl: number, len: [number, number], k: number): HP[] {
  const c = clamp01(curl), a1 = c * 90, a2 = c * 200;
  const p1 = len[0] * k * Math.cos(rad(a1)), p2 = len[1] * k * Math.cos(rad(a2));
  const d = { x: Math.cos(rad(spread)), y: Math.sin(rad(spread)) };
  const m = { x: base.x + d.x * p1, y: base.y + d.y * p1 };
  // a folded finger drifts a little towards the thumb as it curls, so a fist's knuckles do not sit in a straight row
  const t = { x: m.x + d.x * p2, y: m.y + d.y * p2 + c * 0.8 };
  return [base, m, t];
}

function thumbPts(th: Thumb, k: number): HP[] {
  const base = { x: 8, y: 10 };
  const a = th.angle, c = clamp01(th.curl);
  const d1 = { x: Math.cos(rad(a)), y: Math.sin(rad(a)) };
  const m = { x: base.x + d1.x * 10 * k * (1 - 0.25 * c), y: base.y + d1.y * 10 * k * (1 - 0.25 * c) };
  // the tip bends towards the palm (towards -v, i.e. a smaller angle)
  const a2 = a - c * 70, d2 = { x: Math.cos(rad(a2)), y: Math.sin(rad(a2)) };
  return [base, m, { x: m.x + d2.x * 8 * k, y: m.y + d2.y * 8 * k }];
}

const STYLE_K: Record<HandStyle, { finger: number; thumb: number; len: number }> = {
  flat: { finger: 8, thumb: 9, len: 1 },
  doodle: { finger: 6.5, thumb: 7.5, len: 1 },
  stick: { finger: 4.5, thumb: 4.5, len: 0.85 },
};

/** One phase of a shape's wiggle: the extra wrist turn (degrees) and finger curl it adds at `sec` seconds. */
export function handWiggle(kind: HandKind | string, sec: number): { deg: number; curl: number } {
  const w = HANDS[readHandKind(kind)].wiggle;
  if (!w || !Number.isFinite(sec)) return { deg: 0, curl: 0 };
  const s = Math.sin(sec * w.hz * Math.PI * 2);
  return { deg: s * w.deg, curl: (w.curl ?? 0) * (0.5 + 0.5 * s) };
}

/**
 * The drawing geometry of a hand shape in an art style. `opts.sec` (seconds) animates the shapes that wiggle
 * (beckon curls its fingers in and out); `opts.curl` adds curl to every finger (a hand closing on a thing).
 */
export function handShape(kind: HandKind | string, style: HandStyle | string = "flat", opts: { sec?: number; curl?: number } = {}): HandGeo {
  const k = readHandKind(kind), st = readHandStyle(style), def = HANDS[k], S = STYLE_K[st];
  const wig = opts.sec !== undefined ? handWiggle(k, opts.sec).curl : 0;
  const extra = clamp01((opts.curl ?? 0) + wig);
  const flip = def.flip ? -1 : 1;
  const fy = (p: HP): HP => ({ x: p.x, y: p.y * flip });
  const ext: Seg[] = [], curled: Seg[] = [];
  let tip: HP | null = null;
  def.fingers.forEach((fi, i) => {
    const curl = clamp01(fi.curl + extra * (1 - fi.curl));
    const pts = fingerPts({ x: KNUCKLE - 2, y: BASES[i] }, fi.spread, curl, LENGTHS[i], S.len).map(fy);
    const seg = { pts, w: S.finger };
    // a finger whose tip ends back over the palm is drawn in front of it
    if (pts[2].x < KNUCKLE - 1) curled.push(seg); else ext.push(seg);
    if (i === 0 && curl < 0.15) tip = pts[2];
  });
  const th = { pts: thumbPts(def.thumb, S.len).map(fy), w: S.thumb };
  const thumbFront = def.thumb.angle < 0;
  // the grip point: given, or the middle of the curled fingers' tips (a pinch: between the thumb and index tips)
  let grip: HP;
  if (def.grip) grip = fy({ x: def.grip[0], y: def.grip[1] });
  else if (k === "pinch" || k === "writing" || k === "ok") { const a = th.pts[2], b = (ext[0] ?? curled[0]).pts[2]; grip = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  else grip = fy({ x: 17, y: 0 });
  if (st === "stick") {
    // the stickman: a dot for the hand, lines only for what stands out (a pointing finger, a thumb up, a spread hand)
    return { kind: k, style: st, palm: null, ext: ext.map((s) => ({ ...s, pts: s.pts.map((p) => ({ x: p.x - 6, y: p.y * 0.8 })) })), curled: [], thumb: def.thumb.angle > 40 || k === "thumbs_up" || k === "thumbs_down" ? th : null, thumbFront: false, dot: ext.length ? 9 : 11, grip, tip, size: 22 };
  }
  // the palm: narrow at the wrist, widest across the knuckles
  const palm = [
    `M0 ${-10 * flip}`, `Q-4 0 0 ${10 * flip}`, `L${KNUCKLE - 3} ${13 * flip}`, `Q${KNUCKLE + 3} 0 ${KNUCKLE - 3} ${-13 * flip}`, "Z",
  ].join(" ");
  return { kind: k, style: st, palm, ext, curled, thumb: th, thumbFront, dot: 0, grip, tip, size: 26 };
}
