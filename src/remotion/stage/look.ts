import type { ANCHORS, Look, Mark } from "./design";
import { cleanLook } from "./lookclean";
import { lum, parse } from "./restyle";
import type { Pose, Solved } from "./rig";
import { DIM } from "./dims";

/**
 * A designed character (design.ts → Look) as pure geometry, shared by every art style, SVG or canvas.
 *
 * The engine keeps the skeleton; this file answers, for one solved pose: where each anchor is and which way it
 * turns, what outline each mark has there, what shape each garment takes (a torso, a bell that hangs from the
 * hips when standing, cloth wrapped along the legs when seated or lying), and what a cloth pattern is made of.
 * Everything is returned as points in the actor's own space (the rig's pixels, facing right, y down), so an
 * art style only decides HOW to put a shape on the page.
 */
export type P = { x: number; y: number };
export type Garment = Look["top"];
export type Anchor = (typeof ANCHORS)[number];
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const rad = (d: number) => (d * Math.PI) / 180;
const add = (a: P, b: P): P => ({ x: a.x + b.x, y: a.y + b.y });
const rot = (p: P, d: number): P => ({ x: p.x * Math.cos(rad(d)) - p.y * Math.sin(rad(d)), y: p.x * Math.sin(rad(d)) + p.y * Math.cos(rad(d)) });
const lerp = (a: P, b: P, t: number): P => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });

export { cleanLook };
const cache = new WeakMap<object, Look | null>();
/** The look a character was designed with, if any (read once per stored design). */
export function lookOf(c: { look2?: unknown } | null | undefined): Look | undefined {
  const raw = c?.look2;
  if (!raw || typeof raw !== "object") return undefined;
  let l = cache.get(raw);
  if (l === undefined) { l = cleanLook(raw) ?? null; cache.set(raw, l); }
  return l ?? undefined;
}

// ───────────── the body: height and weight ─────────────
/** scale: the whole figure; headK: the head against that body (children have big heads); wide: the torso; limb: limb thickness */
export const bodyOf = (l: Look) => ({ scale: l.height, headK: l.height < 1 ? 1 + (1 - l.height) * 0.85 : 1 - (l.height - 1) * 0.35, wide: 1 + l.weight * (l.weight > 0 ? 0.4 : 0.3), limb: 1 + l.weight * 0.16 });
/** the figure's scale against an average grown-up (1 when nothing was designed) */
export const heightOf = (c: { look2?: unknown } | null | undefined) => lookOf(c)?.height ?? 1;

// ───────────── anchors ─────────────
export type Frame = { o: P; rot: number; u: number };
/** Where each body anchor is in a solved pose. Marks are in head units of an average grown-up (1 = 74 rig pixels). */
export function bodyFrames(s: Solved, pose: Pose, tw = 50): Record<Exclude<Anchor, "head">, Frame> {
  const u = DIM.headR, T = DIM.torso;
  const up = (h: number, fwd = 0) => add(s.hip, rot({ x: fwd, y: -h }, pose.lean));
  const shin = (pose.legN[1] + pose.legF[1]) / 2;
  const feet = { x: (s.ftN.x + s.ftF.x) / 2, y: Math.abs(shin) > 45 ? (s.ftN.y + s.ftF.y) / 2 : Math.max(s.ftN.y, s.ftF.y) };
  return {
    neck: { o: up(T + 2, 3), rot: pose.lean, u },
    chest: { o: up(T * 0.68, 3), rot: pose.lean, u },
    waist: { o: up(T * 0.1, 1), rot: pose.lean, u },
    back: { o: up(T * 0.62, -tw * 0.8), rot: pose.lean, u },
    handNear: { o: s.haN, rot: -pose.armN[1], u },
    handFar: { o: s.haF, rot: -pose.armF[1], u },
    feet: { o: feet, rot: -shin, u },
  };
}

// ───────────── marks ─────────────
export type Geo = { pts: P[]; kind: "fill" | "line" | "ring"; w: number; size: number };
/** A mark's outline at its anchor. `w` is the stroke width of a line or ring, `size` its smaller side, in pixels. */
export function markGeo(m: Mark, f: Frame): Geo {
  const [w, h] = m.size, t = m.turn ?? 0;
  let local: P[];
  if (m.shape === "blob" || m.shape === "ring") local = [...Array(28)].map((_, i) => ({ x: (Math.cos((i / 28) * Math.PI * 2) * w) / 2, y: (Math.sin((i / 28) * Math.PI * 2) * h) / 2 }));
  else if (m.shape === "tri") local = [{ x: 0, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }];
  else if (m.shape === "line") local = [{ x: -w / 2, y: 0 }, { x: w / 2, y: 0 }];
  else {
    const r = Math.min(w, h) * 0.2;
    local = ([[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]] as const).flatMap(([sx, sy, a0]) => [0, 1, 2, 3].map((i) => ({ x: sx * (w / 2 - r) + r * Math.cos(rad(a0 + i * 30)), y: sy * (h / 2 - r) + r * Math.sin(rad(a0 + i * 30)) })));
  }
  const pts = local.map((p) => { const q = add(rot(p, t), { x: m.at[0], y: m.at[1] }); return add(f.o, rot({ x: q.x * f.u, y: q.y * f.u }, f.rot)); });
  return { pts, kind: m.shape === "line" ? "line" : m.shape === "ring" ? "ring" : "fill", w: m.shape === "line" ? clamp(h, 0.03, 0.45) * f.u : clamp(Math.min(w, h) * 0.13, 0.045, 0.11) * f.u, size: Math.min(w, h) * f.u };
}
export const pathOf = (pts: P[], closed = true) => pts.map((q, i) => `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(" ") + (closed ? " Z" : "");

// ───────────── the head: hair and face marks, with the face kept clear ─────────────
/** How an art style's face sits on its head, against the designer's: eyes at x 0.12 and 0.62, y -0.1; mouth at 0.38, 0.5. */
export type FaceMap = { ax: number; bx: number; by: number };
const PATCH = { x: 0.37, y: 0.1, rx: 0.55, ry: 0.58 };
/**
 * The order a head is drawn in so the face always reads: marks behind the head; the head; big hair and
 * headwear; a window of skin over the eyes and mouth if anything covers them (a hairline, the opening of a
 * hijab); beards and small marks (with a little skin kept round the lips under a dark beard); then the engine's
 * own eyes, brows and mouth; then lines and rings (glasses).
 */
export function headLayers(look: Look, map: FaceMap = { ax: 1, bx: 0, by: 0 }): { behind: Mark[]; upper: Mark[]; patch: Mark | null; lower: Mark[]; lips: Mark | null; lines: Mark[] } {
  const behind: Mark[] = [], upper: Mark[] = [], lower: Mark[] = [], lines: Mark[] = [];
  for (const m of look.hair) (m.behind ? behind : upper).push(m);
  for (const m0 of look.face) {
    // a feature-sized mark follows this style's face; a hat or a hijab stays on the head
    const m: Mark = Math.max(...m0.size) <= 1.35 && m0.at[1] > -0.62 && m0.at[1] < 1.3 && m0.at[0] > -0.3 && m0.at[0] < 1.05 ? { ...m0, at: [m0.at[0] * map.ax + map.bx, m0.at[1] + map.by] } : m0;
    if (m.behind) behind.push(m);
    else if (m.shape === "line" || m.shape === "ring") lines.push(m);
    else if (m.at[1] >= 0.22 || Math.max(...m.size) <= 0.7 || Math.min(...m.size) <= 0.3) lower.push(m);
    else upper.push(m);
  }
  const px = PATCH.x * map.ax + map.bx, py = PATCH.y + map.by, prx = Math.min(PATCH.rx * Math.max(1, map.ax), 0.93 - px);
  const covers = upper.some((m) => m.shape !== "line" && m.shape !== "ring" && Math.abs(m.at[0] - px) < m.size[0] / 2 + prx * 0.8 && Math.abs(m.at[1] - py) < m.size[1] / 2 + PATCH.ry * 0.8);
  // a dark beard would swallow the mouth: the lips keep a little skin around them
  const mx = 0.38 * map.ax + map.bx, my = 0.56 + map.by;
  const dark = (c: string) => { const rgb = parse(c); return !!rgb && lum(rgb) < 0.42; };
  const buried = lower.some((m) => dark(m.color) && Math.abs(m.at[0] - mx) < m.size[0] / 2 && Math.abs(m.at[1] - my) < m.size[1] / 2);
  return { behind, upper, patch: covers ? { shape: "blob", at: [px, py], size: [prx * 2, PATCH.ry * 2], color: look.skin } : null, lower, lips: buried ? { shape: "blob", at: [mx, my], size: [0.66, 0.46], color: look.skin } : null, lines };
}

/** extras pinned to the head (a ribbon, a flower, a helmet lamp) are drawn with the face marks */
export const withHeadExtras = (look: Look): Look => {
  const more = look.extras.filter((e) => e.on === "head").flatMap((e) => e.marks);
  return more.length ? { ...look, face: [...look.face, ...more] } : look;
};

// ───────────── garments ─────────────
export type Cloth = { pts: P[]; hem: P[]; ang: number; far?: boolean; folds?: P[][] };
export type Wear = {
  seated: boolean;
  /** how far the sleeve and the trouser leg reach along the limb: 0 none, 1 the elbow or knee, 2 the wrist or ankle */
  sleeve: number; legReach: number; legWide: number;
  bottom: Garment;
  torso: Cloth;
  /** the bare torso under a top that stops at the chest, and the waist of what is worn below */
  under: Cloth | null; band: Cloth | null;
  /** what hangs below the hips: of the top (a panjabi, a coat, a frock) and of the bottom (a lungi, a skirt, a sari) */
  topLow: Cloth[]; botLow: Cloth[];
};
const REACH: Record<Garment["length"], number> = { chest: 0, waist: 0, hip: 0.36, knee: 1.06, ankle: 1.84 };
const FLARE: Record<Garment["cut"], number> = { fitted: 3, straight: 12, flared: 56, draped: 34 };
const WRAP: Record<Garment["cut"], number> = { fitted: 1.2, straight: 1.42, flared: 1.9, draped: 1.72 };
const legPt = (hp: P, kn: P, ft: P, r: number) => (r <= 1 ? lerp(hp, kn, r) : lerp(kn, ft, Math.min(1, r - 1)));
const quad = (a: P, c: P, b: P, n = 8) => [...Array(n + 1)].map((_, i) => { const t = i / n; return lerp(lerp(a, c, t), lerp(c, b, t), t); });

/** cloth wrapped along a limb: a band of the given width around a path */
function ribbon(path: P[], w: number): { pts: P[]; hem: P[] } {
  const L: P[] = [], R: P[] = [];
  const nrm = (a: P, b: P) => { const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1; return { x: -dy / l, y: dx / l }; };
  path.forEach((p, i) => {
    const n0 = i > 0 ? nrm(path[i - 1], p) : nrm(p, path[i + 1]), n1 = i < path.length - 1 ? nrm(p, path[i + 1]) : n0;
    let n = { x: n0.x + n1.x, y: n0.y + n1.y };
    const l = Math.hypot(n.x, n.y) || 1; n = { x: n.x / l, y: n.y / l };
    const k = Math.min(1.5, 1 / Math.max(0.3, n.x * n0.x + n.y * n0.y)) * (w / 2);
    L.push({ x: p.x + n.x * k, y: p.y + n.y * k }); R.push({ x: p.x - n.x * k, y: p.y - n.y * k });
  });
  return { pts: [...L, ...R.reverse()], hem: [L[L.length - 1], R[0]] };
}

export type WearOpts = { tw: number; round: number; legW: number; flare?: number };
/** What the designed clothes look like in this pose, for a style whose torso is `tw` half-wide. */
export function wear(s: Solved, pose: Pose, look: Look, o: WearOpts): Wear {
  const b = bodyOf(look), T = DIM.torso, tw = o.tw * b.wide, heavy = Math.max(0, look.weight);
  const top = look.top;
  // somebody designed without anything below a short top still gets dressed
  const bottom: Garment = look.bottom ?? { color: "#3b3f52", pattern: "plain", length: REACH[top.length] > 1 ? "knee" : "ankle", cut: "straight" };
  const up = (h: number, fwd = 0) => add(s.hip, rot({ x: fwd, y: -h }, pose.lean));
  const half = (t: number) => {
    const box = (0.9 + 0.1 * Math.sin(Math.PI * Math.min(1, t / 0.8))) * (t > 0.84 ? Math.sqrt(Math.max(0.12, 1 - ((t - 0.84) / 0.16) ** 2)) : 1);
    const ell = Math.sqrt(Math.max(0.05, 1 - (2 * t - 1) ** 2));
    return tw * (box * (1 - o.round) + ell * o.round);
  };
  const belly = (t: number) => heavy * o.tw * 0.42 * Math.sin(Math.PI * clamp(t / 0.72, 0, 1));
  const at = (t: number, side: 1 | -1) => up(-8 + t * (T + 16), side > 0 ? half(t) + belly(t) : -half(t) - belly(t) * 0.25);
  const torsoOf = (t0: number, t1: number): Cloth => {
    const n = 12, ts = [...Array(n + 1)].map((_, i) => t0 + ((t1 - t0) * i) / n);
    return { pts: [...ts.map((t) => at(t, 1)), ...ts.reverse().map((t) => at(t, -1))], hem: [at(t0, -1), at(t0, 1)], ang: pose.lean };
  };
  const seated = Math.abs(s.knN.x - s.hpN.x) > 52 || pose.lean < -45;
  const low = (g: Garment, r: number): Cloth[] => {
    if (r <= 0) return [];
    if (seated) {
      const w = o.legW * b.limb * WRAP[g.cut] * (0.9 + 0.1 * (o.flare ?? 1));
      return ([[s.hpF, s.knF, s.ftF, true], [s.hpN, s.knN, s.ftN, false]] as const).map(([hp, kn, ft, far]) => {
        const back = lerp(hp, kn, -0.12), end = legPt(hp, kn, ft, r);
        return { ...ribbon(r > 1 ? [back, kn, end] : [back, end], w), ang: 0, far };
      });
    }
    const f = r / REACH.ankle, fl = FLARE[g.cut] * f * (o.flare ?? 1);
    const a = legPt(s.hpN, s.knN, s.ftN, r), c = legPt(s.hpF, s.knF, s.ftF, r);
    const y = Math.max(a.y, c.y), x0 = Math.min(a.x, c.x) - o.legW * 0.6 * b.limb - fl, x1 = Math.max(a.x, c.x) + o.legW * 0.6 * b.limb + fl * (g.cut === "draped" ? 0.7 : 1);
    const hl = at(0.1, -1), hr = at(0.1, 1), bl = { x: x0, y }, br = { x: x1, y };
    const left = quad(hl, { x: hl.x + (x0 - hl.x) * 0.25, y: hl.y + (y - hl.y) * 0.6 }, bl), right = quad(hr, { x: hr.x + (x1 - hr.x) * 0.25, y: hr.y + (y - hr.y) * 0.6 }, br);
    const hem = quad(bl, { x: (x0 + x1) / 2, y: y + 12 * f }, br);
    const folds = g.cut === "draped" ? [0.42, 0.7].map((k) => quad(lerp(hl, hr, k), { x: lerp(hl, hr, k).x + 14, y: (hl.y + y) / 2 }, { x: lerp(bl, br, k + 0.08).x, y: y - 4 }, 5)) : undefined;
    return [{ pts: [...left, ...hem.slice(1, -1), ...right.reverse()], hem, ang: 0, folds }];
  };
  const rt = REACH[top.length], skirt = bottom.cut === "flared" || bottom.cut === "draped";
  const rb = REACH[bottom.length] || REACH.hip;
  const chest = top.length === "chest";
  return {
    seated, bottom,
    sleeve: top.sleeves === "none" ? 0 : top.sleeves === "short" ? 0.7 : 1.9,
    legReach: skirt ? 0 : bottom.length === "ankle" ? 1.92 : bottom.length === "knee" ? 0.98 : 0.42,
    legWide: bottom.cut === "fitted" ? 1 : 1.12,
    torso: torsoOf(chest ? 0.46 : 0, 1),
    under: chest ? torsoOf(0, 1) : null,
    band: chest ? torsoOf(0, 0.3) : null,
    topLow: low(top, rt),
    botLow: skirt ? low(bottom, rb) : [],
  };
}

// ───────────── patterns ─────────────
export type Prims = { lines: { pts: P[]; w: number }[]; dots: { c: P; r: number; inner?: boolean }[] };
/** a second colour for a pattern nobody gave one */
export const color2Of = (g: Garment) => { if (g.color2) return g.color2; const rgb = parse(g.color) ?? [120, 120, 120]; const k = lum(rgb) > 0.5 ? 0.62 : 1; return `#${rgb.map((v) => clamp(Math.round(k < 1 ? v * k : v + (255 - v) * 0.5), 0, 255).toString(16).padStart(2, "0")).join("")}`; };
/** What a pattern is made of over a piece of cloth (draw it clipped to the cloth). `k` scales it to a style's hand. */
export function patternOf(pattern: Garment["pattern"], c: Pick<Cloth, "pts" | "hem" | "ang">, k = 1): Prims {
  const out: Prims = { lines: [], dots: [] };
  if (pattern === "plain" || !c.pts.length) return out;
  if (pattern === "border") { if (c.hem.length > 1) out.lines.push({ pts: c.hem, w: 34 * k }); return out; }
  const xs = c.pts.map((p) => p.x), ys = c.pts.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const mid = { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }, r = Math.hypot(x1 - x0, y1 - y0) / 2;
  const dn = rot({ x: 0, y: 1 }, c.ang), rt = rot({ x: 1, y: 0 }, c.ang);
  const pt = (i: number, j: number, step: number): P => ({ x: mid.x + rt.x * i * step + dn.x * j * step, y: mid.y + rt.y * i * step + dn.y * j * step });
  const inside = (p: P, m: number) => p.x > x0 - m && p.x < x1 + m && p.y > y0 - m && p.y < y1 + m;
  if (pattern === "stripes" || pattern === "checks") {
    const step = (pattern === "checks" ? 30 : 26) * k, n = Math.min(14, Math.ceil(r / step)), w = (pattern === "checks" ? 5 : 8) * k;
    for (let i = -n; i <= n; i++) {
      out.lines.push({ pts: [pt(i, -r / step, step), pt(i, r / step, step)], w });
      if (pattern === "checks") out.lines.push({ pts: [pt(-r / step, i, step), pt(r / step, i, step)], w });
    }
    return out;
  }
  const step = (pattern === "floral" ? 46 : 30) * k, n = Math.min(9, Math.ceil(r / step));
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const p = pt(i + (j % 2 ? 0.5 : 0), j * 0.9, step);
    if (!inside(p, step * 0.4)) continue;
    if (pattern === "dots") out.dots.push({ c: p, r: 5.5 * k });
    else { out.dots.push({ c: p, r: 9 * k }); out.dots.push({ c: p, r: 3.6 * k, inner: true }); }
  }
  return out;
}
