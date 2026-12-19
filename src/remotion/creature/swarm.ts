/**
 * SWARMS (A1 "herds and flocks"; 10 §A1 rendering): bees, birds, fireflies, fish shoals, butterflies, mosquitoes and
 * bats as Reynolds boids (separation, alignment, cohesion, plus seeking an anchor that wanders or follows a path, and
 * fleeing a point). Deterministic per frame: the flock is replayed from the shot's start at 10 steps a second from the
 * seed alone, cached, and interpolated, so any frame rendered in any order on any machine gives the same birds.
 */
import { hash32, noise, rand } from "../stage/seed";

export const SWARM_KINDS = ["bees", "birds", "crows", "fireflies", "fish", "butterflies", "mosquitoes", "bats"] as const;
export type SwarmKind = (typeof SWARM_KINDS)[number];
export type XY = { x: number; y: number };
export type SwarmSpec = {
  kind: SwarmKind | string;
  /** how many (1..150; default by kind) */
  count?: number;
  seed?: number | string;
  /** the box the swarm lives in (stage pixels) */
  area?: { x: number; y: number; w: number; h: number };
  /** an anchor path the swarm follows over `dur` seconds (a flock crossing the sky, a shoal swimming past) */
  path?: XY[];
  dur?: number;
  /** a point everything scatters from, from time `t` (seconds) */
  flee?: XY & { t?: number };
};
export type SwarmAgent = { i: number; x: number; y: number; vx: number; vy: number; heading: number; phase: number; size: number; glow: number };

type Tune = { n: number; max: number; min: number; sep: number; ali: number; coh: number; seek: number; jit: number };
const TUNE: Record<string, Tune> = {
  bees: { n: 14, max: 240, min: 40, sep: 26, ali: 0.15, coh: 0.5, seek: 1.6, jit: 1.1 },
  birds: { n: 16, max: 300, min: 140, sep: 55, ali: 1.0, coh: 0.45, seek: 0.6, jit: 0.2 },
  crows: { n: 9, max: 260, min: 110, sep: 70, ali: 0.7, coh: 0.35, seek: 0.6, jit: 0.35 },
  fireflies: { n: 18, max: 55, min: 8, sep: 40, ali: 0.05, coh: 0.08, seek: 0.25, jit: 1.0 },
  fish: { n: 20, max: 170, min: 70, sep: 32, ali: 1.4, coh: 0.6, seek: 0.55, jit: 0.15 },
  butterflies: { n: 8, max: 80, min: 20, sep: 50, ali: 0.1, coh: 0.15, seek: 0.4, jit: 0.9 },
  mosquitoes: { n: 22, max: 140, min: 30, sep: 16, ali: 0.1, coh: 0.7, seek: 1.7, jit: 1.3 },
  bats: { n: 12, max: 280, min: 120, sep: 50, ali: 0.6, coh: 0.4, seek: 0.6, jit: 0.5 },
};
export const swarmTune = (kind: unknown): Tune => TUNE[typeof kind === "string" ? kind : ""] ?? TUNE.birds;

const HZ = 10, MAX_STEPS = 3600;
type Sim = { n: number; steps: Float64Array[] };
const SIMS = new Map<string, Sim>();
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

function readSpec(spec: SwarmSpec) {
  const tune = swarmTune(spec?.kind);
  const n = Math.max(1, Math.min(150, Math.round(fin(spec?.count, tune.n))));
  const seed = typeof spec?.seed === "number" && Number.isFinite(spec.seed) ? spec.seed >>> 0 : typeof spec?.seed === "string" ? hash32(spec.seed) : 1;
  const a = spec?.area;
  const area = a && [a.x, a.y, a.w, a.h].every((v) => Number.isFinite(v)) && a.w > 0 && a.h > 0 ? a : { x: 240, y: 420, w: 600, h: 520 };
  const path = Array.isArray(spec?.path) ? spec.path.filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y)) : [];
  const dur = Math.max(0.5, fin(spec?.dur, 8));
  const flee = spec?.flee && Number.isFinite(spec.flee.x) && Number.isFinite(spec.flee.y) ? { x: spec.flee.x, y: spec.flee.y, t: Math.max(0, fin(spec.flee.t, 0)) } : null;
  return { tune, n, seed, area, path, dur, flee };
}

/** where the swarm's anchor is at time t: along the path, or wandering slowly inside the area */
function anchorAt(r: ReturnType<typeof readSpec>, t: number): XY {
  if (r.path.length >= 2) {
    const lens = r.path.slice(1).map((p, i) => Math.hypot(p.x - r.path[i].x, p.y - r.path[i].y));
    const total = lens.reduce((s, l) => s + l, 0) || 1;
    let left = Math.max(0, Math.min(1, t / r.dur)) * total;
    for (let i = 0; i < lens.length; i++) { if (left <= lens[i] || i === lens.length - 1) { const k = Math.min(1, left / (lens[i] || 1)); return { x: r.path[i].x + (r.path[i + 1].x - r.path[i].x) * k, y: r.path[i].y + (r.path[i + 1].y - r.path[i].y) * k }; } left -= lens[i]; }
  }
  if (r.path.length === 1) return r.path[0];
  const { x, y, w, h } = r.area;
  return { x: x + w / 2 + noise(r.seed, "ax", t * 0.18) * w * 0.32, y: y + h / 2 + noise(r.seed, "ay", t * 0.15) * h * 0.32 };
}

function simulate(key: string, r: ReturnType<typeof readSpec>, upTo: number): Sim {
  let sim = SIMS.get(key);
  if (!sim) {
    const s0 = new Float64Array(r.n * 4);
    const a0 = anchorAt(r, 0);
    for (let i = 0; i < r.n; i++) {
      const ang = rand(r.seed, `a${i}`) * Math.PI * 2, rad = Math.sqrt(rand(r.seed, `r${i}`)) * Math.min(r.area.w, r.area.h) * 0.3;
      s0[i * 4] = a0.x + Math.cos(ang) * rad; s0[i * 4 + 1] = a0.y + Math.sin(ang) * rad * 0.7;
      const va = rand(r.seed, `v${i}`) * Math.PI * 2, sp = r.tune.min + (r.tune.max - r.tune.min) * 0.5;
      s0[i * 4 + 2] = Math.cos(va) * sp; s0[i * 4 + 3] = Math.sin(va) * sp * 0.5;
    }
    sim = { n: r.n, steps: [s0] };
    if (SIMS.size > 24) SIMS.delete(SIMS.keys().next().value as string);
    SIMS.set(key, sim);
  }
  const dt = 1 / HZ, T = r.tune;
  while (sim.steps.length <= upTo && sim.steps.length < MAX_STEPS) {
    const k = sim.steps.length, prev = sim.steps[k - 1], next = new Float64Array(prev.length), t = (k - 1) * dt;
    const anc = anchorAt(r, t);
    const fleeing = r.flee && t >= r.flee.t;
    const { x: bx, y: by, w: bw, h: bh } = r.area;
    for (let i = 0; i < r.n; i++) {
      const px = prev[i * 4], py = prev[i * 4 + 1];
      let vx = prev[i * 4 + 2], vy = prev[i * 4 + 3];
      let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, na = 0;
      for (let j = 0; j < r.n; j++) {
        if (j === i) continue;
        const dx = px - prev[j * 4], dy = py - prev[j * 4 + 1], d2 = dx * dx + dy * dy;
        if (d2 < T.sep * T.sep && d2 > 1e-6) { sx += dx / d2; sy += dy / d2; }
        if (d2 < T.sep * T.sep * 6.25) { ax += prev[j * 4 + 2]; ay += prev[j * 4 + 3]; cx += prev[j * 4]; cy += prev[j * 4 + 1]; na++; }
      }
      let fx = sx * T.sep * T.max * 2.5, fy = sy * T.sep * T.max * 2.5;
      if (na) { fx += (ax / na - vx) * T.ali * 1.5 + (cx / na - px) * T.coh * 0.9; fy += (ay / na - vy) * T.ali * 1.5 + (cy / na - py) * T.coh * 0.9; }
      fx += (anc.x - px) * T.seek * 0.9; fy += (anc.y - py) * T.seek * 0.9;
      fx += noise(r.seed, `jx${i}`, t * 1.3) * T.max * T.jit * 2; fy += noise(r.seed, `jy${i}`, t * 1.3) * T.max * T.jit * 1.4;
      // a soft wall a little outside the area
      const m = 0.15;
      if (px < bx - bw * m) fx += T.max * 3; if (px > bx + bw * (1 + m)) fx -= T.max * 3;
      if (py < by - bh * m) fy += T.max * 3; if (py > by + bh * (1 + m)) fy -= T.max * 3;
      let maxS = T.max;
      if (fleeing && r.flee) { const dx = px - r.flee.x, dy = py - r.flee.y, d = Math.hypot(dx, dy) || 1; if (d < 420) { fx += (dx / d) * T.max * 12; fy += (dy / d) * T.max * 12 - T.max * 3; } maxS *= 1.8; }
      vx += fx * dt; vy += fy * dt;
      const sp = Math.hypot(vx, vy) || 1e-6;
      const clampS = Math.max(T.min, Math.min(maxS, sp));
      vx = (vx / sp) * clampS; vy = (vy / sp) * clampS;
      next[i * 4] = px + vx * dt; next[i * 4 + 1] = py + vy * dt; next[i * 4 + 2] = vx; next[i * 4 + 3] = vy;
    }
    sim.steps.push(next);
  }
  return sim;
}

/**
 * Every member of a swarm at a frame: position, velocity, heading (radians), a wing-beat phase, a size jitter and,
 * for fireflies, how bright the tail is. Pure (the cache only saves work). Never throws: a bad spec gives a small flock.
 */
export function swarmAt(spec: SwarmSpec, frame: number, fps = 30): SwarmAgent[] {
  try {
    const r = readSpec(spec);
    const key = JSON.stringify([spec?.kind, r.n, r.seed, r.area, r.path, r.dur, r.flee]);
    const t = Math.max(0, fin(frame, 0) / (fps > 0 ? fps : 30));
    const s = t * HZ, k0 = Math.min(MAX_STEPS - 2, Math.floor(s)), u = Math.min(1, s - k0);
    const sim = simulate(key, r, k0 + 1);
    const a = sim.steps[Math.min(k0, sim.steps.length - 1)], b = sim.steps[Math.min(k0 + 1, sim.steps.length - 1)];
    const out: SwarmAgent[] = [];
    for (let i = 0; i < r.n; i++) {
      const x = a[i * 4] + (b[i * 4] - a[i * 4]) * u, y = a[i * 4 + 1] + (b[i * 4 + 1] - a[i * 4 + 1]) * u;
      const vx = a[i * 4 + 2] + (b[i * 4 + 2] - a[i * 4 + 2]) * u, vy = a[i * 4 + 3] + (b[i * 4 + 3] - a[i * 4 + 3]) * u;
      const phase = rand(r.seed, `ph${i}`);
      out.push({ i, x, y, vx, vy, heading: Math.atan2(vy, vx), phase, size: 0.85 + rand(r.seed, `sz${i}`) * 0.3, glow: spec?.kind === "fireflies" ? 0.5 + 0.5 * Math.sin((t * 1.6 + phase * 7) * Math.PI) : 1 });
    }
    return out;
  } catch {
    return [];
  }
}
