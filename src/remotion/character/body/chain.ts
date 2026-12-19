import type { P } from "./proportions";

/**
 * Spring chains: hair that swings (a braid, a ponytail, long open hair), an orna or a saree's anchal lifting behind a
 * walking woman, a gamchha end, a scarf, a costume tail (03 §6.1 "drape secondary motion").
 *
 * A chain is a few links hung from an anchor on the body. Each step it falls under gravity, keeps some of its
 * speed, is pulled a little back to its rest shape, catches the wind, and is held to its link lengths (Verlet with
 * distance constraints: cheap and stable).
 *
 * Remotion renders frames in any order, on many machines, so a chain may not remember the last frame it drew.
 * Instead every frame REPLAYS a short window: the chain starts at rest `window` frames ago (or at the shot start,
 * whichever is later) and is stepped forward to now, from an anchor path the caller can compute for any frame
 * (the pose history is a pure function of the frame). The same frame always gives the same chain; the window is
 * long enough (default 40 frames) that the starting rest has damped away.
 */
export type ChainSpec = {
  /** links, and each link's length in rig pixels */
  n: number; len: number;
  /** rest direction of the first link against the anchor's angle (0 hangs straight down, 90 points forward), and the extra bend per link */
  rest: number; curl?: number;
  /** 0..1 how hard each link is pulled back towards its rest shape (a braid is stiff, open hair loose) */
  stiff: number;
  /** 0..1 how much speed a link keeps each step */
  damp: number;
  /** pixels per step² of pull downward */
  gravity: number;
  /** how much the wind moves it: cloth catches the wind, a braid hardly does */
  catch: number;
};
/** where the chain hangs from at a frame (fractional frames are asked for between whole ones) and the body's angle there */
export type ChainAnchor = { x: number; y: number; ang: number };
export type ChainCtx = {
  frame: number;
  /** the first frame the chain may know about (the shot's start): before it there was nothing to swing from */
  from?: number;
  anchor: (f: number) => ChainAnchor;
  /** wind along +x (the way the actor faces) at a frame, in "breeze" units (1 a good breeze) */
  wind?: (f: number) => number;
  window?: number;
  sub?: number;
};

const rad = (d: number) => (d * Math.PI) / 180;
const dirOf = (a: number, l: number): P => ({ x: Math.sin(rad(a)) * l, y: Math.cos(rad(a)) * l });
const ok = (v: number, d: number) => (Number.isFinite(v) ? v : d);

/** the chain's points at `ctx.frame`, anchor first; always n + 1 finite points */
export function chainAt(spec: ChainSpec, ctx: ChainCtx): P[] {
  const n = Math.max(1, Math.min(12, Math.round(ok(spec.n, 4)))), len = Math.max(1, ok(spec.len, 20));
  const stiff = Math.max(0, Math.min(0.9, ok(spec.stiff, 0.2))), damp = Math.max(0, Math.min(0.99, ok(spec.damp, 0.9)));
  const curl = ok(spec.curl ?? 0, 0), grav = ok(spec.gravity, 1.2), cat = ok(spec.catch, 0.5);
  const frame = ok(ctx.frame, 0), win = Math.max(4, Math.min(120, ok(ctx.window ?? 40, 40))), S = Math.max(1, Math.min(4, Math.round(ok(ctx.sub ?? 2, 2))));
  const start = Math.max(ok(ctx.from ?? -Infinity, -Infinity), frame - win);
  const anc = (f: number): ChainAnchor => { const a = ctx.anchor(f); return { x: ok(a?.x, 0), y: ok(a?.y, 0), ang: ok(a?.ang, 0) }; };
  const wind = (f: number) => (ctx.wind ? ok(ctx.wind(f), 0) : 0);
  // the rest shape hung from an anchor
  const rest = (a: ChainAnchor): P[] => { const pts: P[] = [{ x: a.x, y: a.y }]; for (let i = 1; i <= n; i++) { const q = pts[i - 1], d = dirOf(a.ang + spec.rest + curl * (i - 1), len); pts.push({ x: q.x + d.x, y: q.y + d.y }); } return pts; };
  const a0 = anc(start);
  let pts = rest(a0), prev = pts.map((p) => ({ ...p }));
  const steps = Math.max(0, Math.round((frame - start) * S));
  for (let k = 1; k <= steps; k++) {
    const f = start + k / S, a = anc(f), w = wind(f);
    const next: P[] = [{ x: a.x, y: a.y }];
    for (let i = 1; i <= n; i++) {
      const p = pts[i], q = prev[i], t = i / n;
      // the free end catches more wind than the root, and cloth flutters a little in it
      const gust = cat * w * (0.4 + 0.6 * t) * (1 + 0.35 * Math.sin(f * 0.37 + i * 1.3));
      next.push({ x: p.x + (p.x - q.x) * damp + gust * 0.5, y: p.y + (p.y - q.y) * damp + grav / (S * S) - Math.abs(gust) * 0.08 });
    }
    prev = pts;
    // hold the links to their lengths, then pull each a little back towards its rest direction
    for (let it = 0; it < 3; it++) {
      for (let i = 1; i <= n; i++) {
        const q = next[i - 1], p = next[i], dx = p.x - q.x, dy = p.y - q.y, l = Math.hypot(dx, dy) || 1e-6;
        next[i] = { x: q.x + (dx / l) * len, y: q.y + (dy / l) * len };
      }
    }
    for (let i = 1; i <= n; i++) {
      const q = next[i - 1], d = dirOf(a.ang + spec.rest + curl * (i - 1), len), tx = q.x + d.x, ty = q.y + d.y;
      next[i] = { x: next[i].x + (tx - next[i].x) * stiff / S, y: next[i].y + (ty - next[i].y) * stiff / S };
    }
    pts = next;
  }
  return pts.map((p) => ({ x: ok(p.x, 0), y: ok(p.y, 0) }));
}

/** ambient air: a slow breeze with gusts, the same for everybody at a frame but offset per person */
export const breeze = (strength: number, salt: number) => (f: number) => strength * (0.55 + 0.3 * Math.sin(f / 23 + salt) + 0.15 * Math.sin(f / 7.3 + salt * 2.1));

// presets, in rig pixels for an average grown-up (scale `len` by the figure)
export const CHAINS = {
  braid: { n: 5, len: 24, rest: -6, stiff: 0.22, damp: 0.86, gravity: 1.4, catch: 0.15 },
  ponytail: { n: 4, len: 22, rest: -38, curl: 8, stiff: 0.3, damp: 0.84, gravity: 1.3, catch: 0.3 },
  plait: { n: 3, len: 20, rest: -4, stiff: 0.25, damp: 0.85, gravity: 1.4, catch: 0.15 },
  open: { n: 4, len: 30, rest: -4, stiff: 0.24, damp: 0.84, gravity: 1.2, catch: 0.55 },
  orna: { n: 6, len: 28, rest: -6, stiff: 0.08, damp: 0.9, gravity: 1.3, catch: 1.0 },
  anchal: { n: 6, len: 32, rest: -10, stiff: 0.1, damp: 0.9, gravity: 1.3, catch: 0.9 },
  gamchha: { n: 3, len: 22, rest: 0, stiff: 0.12, damp: 0.88, gravity: 1.4, catch: 0.7 },
  scarf: { n: 4, len: 24, rest: -14, stiff: 0.1, damp: 0.88, gravity: 1.2, catch: 0.9 },
  tail: { n: 6, len: 20, rest: -70, curl: -14, stiff: 0.32, damp: 0.86, gravity: 0.5, catch: 0.2 },
} satisfies Record<string, ChainSpec>;
