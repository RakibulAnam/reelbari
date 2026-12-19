import { noise } from "../../stage/seed";

/**
 * Cloth objects (A16c, MASTER §6 item 25): a flag on a pole, a towel or a gamchha on a line, a sheet drying, a
 * fishing net hung to mend, a kite's tail. Each is a small spring mesh in 2D (Verlet points joined by structural
 * and shear springs, a few pinned), moved by gravity and a seeded gusting wind.
 *
 * Determinism: a frame is always the same picture. The mesh is simulated from frame 0 with a fixed step, and the
 * last result per spec is kept so frames played in order cost one step each; a frame asked for out of order (a
 * scrub back, a render worker starting mid-way) simulates again from 0, which for these sizes (≤ 12 × 10 points)
 * is a millisecond or two. No Math.random, no time: the same spec and frame give the same points everywhere.
 *
 * Never throws: a bad spec becomes the defaults for its kind.
 */

export const CLOTH_KINDS = ["flag", "towel", "gamchha", "sheet", "net", "kite_tail", "saree_line"] as const;
export type ClothKind = (typeof CLOTH_KINDS)[number];
export type P = { x: number; y: number };

export type ClothSpec = {
  kind: ClothKind;
  /** where the cloth hangs from, in the picture's pixels: a flag's pole top, a line's left end, a kite */
  x: number;
  y: number;
  /** size in pixels (a kite tail: w is its length, h is ignored) */
  w?: number;
  h?: number;
  /** wind: -1 (blowing left) .. 1 (blowing right); gusts are seeded noise around it */
  wind?: number;
  gust?: number;
  seed?: number;
  /** the line or pole end moves (a flag carried in a procession, a kite flying): keys in SECONDS */
  move?: { s: number; x: number; y: number }[];
  /** a clothesline's right end, for towel, gamchha, sheet and saree_line (default: level, w to the right) */
  to?: P;
  color?: string;
  color2?: string;
  pattern?: "plain" | "checks" | "stripes" | "border";
};

type Mesh = { cols: number; rows: number; rest: P[]; dx: number; dy: number; restLen: number; restV: number; restDiag: number };
type Read = Required<Omit<ClothSpec, "move" | "to" | "color" | "color2" | "pattern">> & Pick<ClothSpec, "move" | "to" | "color" | "color2" | "pattern">;

const num = (v: unknown, d: number, lo = -1e5, hi = 1e5) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d);
const SIZES: Record<ClothKind, [number, number, number, number]> = {
  // w, h, cols, rows
  flag: [150, 100, 9, 6], towel: [90, 130, 6, 8], gamchha: [70, 160, 5, 9], sheet: [220, 160, 10, 8],
  net: [200, 150, 11, 8], kite_tail: [180, 0, 12, 1], saree_line: [300, 120, 12, 6],
};

/** a spec as the simulation reads it: every number finite and in range */
export function readCloth(raw: unknown): Read | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  const kind = (CLOTH_KINDS as readonly string[]).includes(o.kind as string) ? (o.kind as ClothKind) : null;
  if (!kind) return null;
  const [w0, h0] = SIZES[kind];
  const move = Array.isArray(o.move) ? (o.move as unknown[]).filter((k): k is { s: number; x: number; y: number } => !!k && typeof k === "object" && [ (k as P & { s: number }).s, (k as P).x, (k as P).y ].every((v) => typeof v === "number" && Number.isFinite(v))).slice(0, 24).sort((a, b) => a.s - b.s) : undefined;
  const to = o.to && typeof o.to === "object" && Number.isFinite((o.to as P).x) && Number.isFinite((o.to as P).y) ? { x: (o.to as P).x, y: (o.to as P).y } : undefined;
  const pat = ["plain", "checks", "stripes", "border"].includes(o.pattern as string) ? (o.pattern as Read["pattern"]) : undefined;
  const col = (v: unknown) => (typeof v === "string" && /^#[0-9a-f]{3,8}$/i.test(v) ? v : undefined);
  return {
    kind, x: num(o.x, 540), y: num(o.y, 600), w: num(o.w, w0, 20, 900), h: num(o.h, h0, 0, 900),
    wind: num(o.wind, 0.5, -1, 1), gust: num(o.gust, 0.5, 0, 1), seed: Math.abs(Math.round(num(o.seed, 0))) >>> 0,
    ...(move?.length ? { move } : {}), ...(to ? { to } : {}), ...(col(o.color) ? { color: col(o.color) } : {}), ...(col(o.color2) ? { color2: col(o.color2) } : {}), ...(pat ? { pattern: pat } : {}),
  };
}

/** where the anchor is at second s (the spec's x, y plus its move keys, linear between keys) */
function anchorAt(c: Read, s: number): P {
  const m = c.move;
  if (!m || !m.length) return { x: c.x, y: c.y };
  if (s <= m[0].s) return { x: m[0].x, y: m[0].y };
  for (let i = 1; i < m.length; i++) if (s <= m[i].s) { const a = m[i - 1], b = m[i], u = b.s > a.s ? (s - a.s) / (b.s - a.s) : 1; return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }; }
  const l = m[m.length - 1];
  return { x: l.x, y: l.y };
}

function meshOf(c: Read, a: P): Mesh {
  const [, , cols, rows0] = SIZES[c.kind];
  const tail = c.kind === "kite_tail";
  const rows = tail ? 1 : rows0;
  const dx = c.w / (cols - 1), dy = tail ? 0 : c.h / Math.max(1, rows - 1);
  const rest: P[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) rest.push(tail ? { x: a.x - i * dx * 0.2, y: a.y + i * dx } : { x: a.x + i * dx, y: a.y + j * dy });
  return { cols, rows, rest, dx, dy, restLen: Math.max(dx, 1), restV: Math.max(dy, 1), restDiag: Math.hypot(dx, dy) };
}

/** which points are held, and where, with the anchor at `a` */
function pinsOf(c: Read, m: Mesh, a: P): (i: number, j: number) => P | null {
  const { cols } = m;
  const o = anchorAt(c, 0);
  // a line's far end moves with the anchor (a carried banner), keeping its shape
  const lineTo = c.to ? { x: c.to.x + (a.x - o.x), y: c.to.y + (a.y - o.y) } : { x: a.x + c.w, y: a.y };
  const along = (i: number): P => ({ x: a.x + (lineTo.x - a.x) * (i / (cols - 1)), y: a.y + (lineTo.y - a.y) * (i / (cols - 1)) });
  return (i, j) => {
    switch (c.kind) {
      case "flag": return i === 0 ? { x: a.x, y: a.y + j * m.dy } : null;
      case "kite_tail": return i === 0 ? a : null;
      case "towel": case "gamchha": return j === 0 && (i === 0 || i === cols - 1) ? along(i) : null;
      // a sheet and a saree are pegged every few points; the net hangs from its whole top edge
      case "sheet": case "saree_line": return j === 0 && (i % 3 === 0 || i === cols - 1) ? along(i) : null;
      case "net": return j === 0 ? along(i) : null;
    }
  };
}

type SimState = { f: number; cur: P[]; prev: P[] };
const CACHE = new Map<string, SimState>();
const CACHE_MAX = 64;
const SUB = 2, ITER = 4;

function step(c: Read, m: Mesh, s: SimState, fps: number) {
  const dt = 1 / fps / SUB;
  const { cols, rows } = m;
  const idx = (i: number, j: number) => j * cols + i;
  for (let sub = 0; sub < SUB; sub++) {
    // the time at the END of this sub-step: after the last one the cloth stands at frame f + 1 exactly
    const sec = (s.f + (sub + 1) / SUB) / fps;
    const a = anchorAt(c, sec);
    const pin = pinsOf(c, m, a);
    // wind with seeded gusts; a flag and a tail feel it most
    const gustN = noise(c.seed, `cloth.gust.${c.kind}`, sec * 0.6);
    const windX = (c.wind + c.gust * 0.6 * gustN) * (c.kind === "flag" || c.kind === "kite_tail" ? 2600 : 900);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = idx(i, j), p = s.cur[k], q = s.prev[k];
      const flutter = noise(c.seed, `cloth.f.${i}.${j}`, sec * 2.2) * 500 * Math.abs(c.wind);
      const ax = windX * (0.6 + 0.4 * (i / Math.max(1, cols - 1))), ay = 1400 + flutter;
      const vx = (p.x - q.x) * 0.985, vy = (p.y - q.y) * 0.985;
      s.prev[k] = p;
      s.cur[k] = { x: p.x + vx + ax * dt * dt, y: p.y + vy + ay * dt * dt };
    }
    for (let it = 0; it < ITER; it++) {
      const link = (k1: number, k2: number, len: number) => {
        const p = s.cur[k1], q = s.cur[k2], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
        // springs only pull taut (cloth does not push back when it bunches)
        if (d <= len) return;
        const k = ((d - len) / d) * 0.5;
        s.cur[k1] = { x: p.x + dx * k, y: p.y + dy * k };
        s.cur[k2] = { x: q.x - dx * k, y: q.y - dy * k };
      };
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        if (i + 1 < cols) link(idx(i, j), idx(i + 1, j), m.restLen);
        if (j + 1 < rows) link(idx(i, j), idx(i, j + 1), m.restV);
        if (i + 1 < cols && j + 1 < rows) { link(idx(i, j), idx(i + 1, j + 1), m.restDiag); link(idx(i + 1, j), idx(i, j + 1), m.restDiag); }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const pp = pin(i, j); if (pp) { s.cur[idx(i, j)] = pp; s.prev[idx(i, j)] = pp; } }
    }
  }
  s.f += 1;
}

export type ClothNow = { kind: ClothKind; cols: number; rows: number; pts: P[]; spec: Read };
/**
 * The cloth's points at frame `frame` (rows × cols, row-major). Frames played in order cost one step each.
 * Returns null for a spec it cannot read.
 */
export function clothAt(raw: ClothSpec | unknown, frame: number, fps = 30): ClothNow | null {
  const c = readCloth(raw);
  if (!c) return null;
  const f = Math.max(0, Math.min(60 * 60 * 30, Math.floor(num(frame, 0))));
  const rate = num(fps, 30, 1, 120);
  const key = JSON.stringify(c) + "|" + rate;
  const a0 = anchorAt(c, 0);
  const m = meshOf(c, a0);
  let s = CACHE.get(key);
  if (!s || s.f > f) {
    s = { f: 0, cur: m.rest.map((p) => ({ ...p })), prev: m.rest.map((p) => ({ ...p })) };
    // settle for half a second before frame 0, so a shot opens on a hanging cloth, not one being released
    const still: Read = { ...c, x: a0.x, y: a0.y, move: undefined };
    for (let i = 0; i < Math.round(rate / 2); i++) step(still, m, s, rate);
    s.f = 0;
    if (CACHE.size >= CACHE_MAX) CACHE.delete(CACHE.keys().next().value as string);
    CACHE.set(key, s);
  }
  while (s.f < f) step(c, m, s, rate);
  return { kind: c.kind, cols: m.cols, rows: m.rows, pts: s.cur.map((p) => ({ ...p })), spec: c };
}

/** for tests: forget every cached simulation */
export const resetClothCache = () => CACHE.clear();
