import type { Routine, RoutineFormation, RoutineMove } from "../stage/types";

/**
 * Choreography for the 2D stage (A18, MASTER §1.7.4): the contract's `routine` (performers, a bar grid, formations,
 * moves) played as positions and moves at any moment.
 *
 *  - Formations are shapes (v, line, rows2, circle, wedge, diamond, column, or explicit slots) laid out in floor
 *    units: x 0..1 across the stage, z 0..1 from the back row to the front.
 *  - Each new formation assigns performers to slots by minimum total distance (the Hungarian method), so members
 *    weave without crossing more than they must; the lead takes the front-centre slot.
 *  - The move between two formations takes the bar before the new one: slide (straight), weave (alternating
 *    side-steps), swap_pairs (neighbours trade places on arcs), spiral (round the centre), burst (out, then in).
 *  - Moves are keyed on bar and beat; `stagger` delays each performer by a share of a beat (a ripple), `mirror`
 *    flips a group so lines face each other, `others: "hold"` freezes everyone not named.
 *
 * Pure numbers; `floorToStage` maps floor units to stage px for the 2D stage. Never throws; junk gives a line.
 */
export type FloorPt = { x: number; z: number };
export type PerformerNow = { id: string; x: number; z: number; move: string | null; moveU: number; mirror: boolean; hold: boolean; facing: 1 | -1 };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, Number.isFinite(v) ? v : a));

/** the slots of a shape for n performers, the first slot the lead's (front and centre where the shape has one) */
export function shapeSlots(shape: RoutineFormation["shape"] | string, n0: number, slots?: [number, number][]): FloorPt[] {
  const n = Math.max(1, Math.min(8, Math.round(n0) || 1));
  const line = (k: number, z: number, x0 = 0.12, x1 = 0.88): FloorPt[] => Array.from({ length: k }, (_, i) => ({ x: k === 1 ? 0.5 : x0 + ((x1 - x0) * i) / (k - 1), z }));
  // centre-out ordering: the middle first, then alternating outwards (so slot 0 is the lead's)
  const centreOut = (pts: FloorPt[]) => [...pts].sort((a, b) => Math.abs(a.x - 0.5) - Math.abs(b.x - 0.5) || b.z - a.z);
  switch (shape) {
    case "slots": if (slots?.length) return Array.from({ length: n }, (_, i) => { const s = slots[i % slots.length]; return { x: clamp(s[0]), z: clamp(s[1]) }; }); return centreOut(line(n, 0.6));
    case "v": { const pts: FloorPt[] = [{ x: 0.5, z: 0.95 }]; for (let i = 1; i < n; i++) { const k = Math.ceil(i / 2), side = i % 2 ? -1 : 1; pts.push({ x: 0.5 + side * k * 0.11, z: 0.95 - k * 0.2 }); } return pts; }
    case "wedge": { const pts: FloorPt[] = [{ x: 0.5, z: 0.95 }]; let row = 1; while (pts.length < n) { for (let j = 0; j <= row && pts.length < n; j++) pts.push({ x: 0.5 + (j - row / 2) * 0.16, z: 0.95 - row * 0.28 }); row++; } return pts; }
    case "rows2": { const front = Math.ceil(n / 2); return [...centreOut(line(front, 0.85, 0.2, 0.8)), ...centreOut(line(n - front, 0.35, 0.28, 0.72))]; }
    case "circle": return Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + (i * Math.PI * 2) / n; return { x: 0.5 + Math.cos(a) * 0.3, z: 0.55 + Math.sin(a) * 0.35 }; });
    case "diamond": { const base: FloorPt[] = [{ x: 0.5, z: 0.95 }, { x: 0.3, z: 0.6 }, { x: 0.7, z: 0.6 }, { x: 0.5, z: 0.25 }, { x: 0.5, z: 0.6 }, { x: 0.15, z: 0.6 }, { x: 0.85, z: 0.6 }, { x: 0.5, z: 0.05 }]; return base.slice(0, n); }
    case "column": return Array.from({ length: n }, (_, i) => ({ x: 0.5 + (i % 2 ? 0.03 : -0.03), z: 0.95 - (i * 0.9) / Math.max(1, n - 1) }));
    default: return centreOut(line(n, 0.7));
  }
}

/**
 * The cheapest one-to-one assignment of performers (rows) to slots (columns) for a square cost matrix: the
 * Hungarian method (Kuhn–Munkres), O(n³), exact. Returns for each row its column.
 */
export function hungarian(cost: number[][]): number[] {
  const n = cost.length;
  if (!n) return [];
  const INF = 1e18, u = new Array(n + 1).fill(0), v = new Array(n + 1).fill(0), p = new Array(n + 1).fill(0), way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0;
    const minv = new Array(n + 1).fill(INF), used = new Array(n + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = INF, j1 = 0;
      for (let j = 1; j <= n; j++) if (!used[j]) {
        const c = (cost[i0 - 1]?.[j - 1] ?? INF) - u[i0] - v[j];
        if (c < minv[j]) { minv[j] = c; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const ans = new Array(n).fill(0);
  for (let j = 1; j <= n; j++) if (p[j]) ans[p[j] - 1] = j - 1;
  return ans;
}

export type FormationPlan = { bar: number; transition: string; pos: FloorPt[] };
/** every formation's positions per performer (index = performer), assigned by least total travel; the lead to slot 0 */
export function planFormations(r: Pick<Routine, "performers" | "formations">): FormationPlan[] {
  const ids = Array.isArray(r?.performers) ? r.performers.slice(0, 8) : [];
  const n = Math.max(1, ids.length);
  const forms = (Array.isArray(r?.formations) && r.formations.length ? r.formations : [{ bar: 0, shape: "line" as const }]).slice(0, 16);
  const out: FormationPlan[] = [];
  let prev: FloorPt[] | null = null;
  for (const f of [...forms].sort((a, b) => (a.bar ?? 0) - (b.bar ?? 0))) {
    const slots = shapeSlots(f.shape, n, f.slots);
    const lead = f.lead ? ids.indexOf(f.lead) : -1;
    let pos: FloorPt[];
    if (!prev) {
      // the first formation: the lead in slot 0, everybody else in order
      const order = ids.map((_, i) => i).filter((i) => i !== lead);
      pos = new Array(n);
      if (lead >= 0) pos[lead] = slots[0];
      order.forEach((pi, k) => { pos[pi] = slots[lead >= 0 ? k + 1 : k]; });
    } else {
      // least total travel (squared, so nobody takes a very long walk for everyone else's short one)
      const cost = prev.map((a) => slots.map((s) => (a.x - s.x) ** 2 + (a.z - s.z) ** 2));
      if (lead >= 0) for (let j = 0; j < n; j++) { if (j !== 0) cost[lead][j] += 1e6; for (let i = 0; i < n; i++) if (i !== lead && j === 0) cost[i][j] += 1e6; }
      const asg = hungarian(cost);
      pos = asg.map((j) => slots[j]);
    }
    out.push({ bar: Math.max(0, Math.round(f.bar ?? 0)), transition: f.transition ?? "slide", pos });
    prev = pos;
  }
  return out;
}

const ease = (u: number) => { const x = clamp(u); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
/** a performer part-way between two places by a transition's path */
function between(a: FloorPt, b: FloorPt, u: number, kind: string, i: number): FloorPt {
  const e = ease(u);
  const lin = { x: a.x + (b.x - a.x) * e, z: a.z + (b.z - a.z) * e };
  const bump = Math.sin(Math.PI * e);
  switch (kind) {
    case "weave": return { x: lin.x + (i % 2 ? 1 : -1) * 0.06 * Math.sin(Math.PI * 2 * e), z: lin.z + (i % 2 ? 0.08 : -0.08) * bump };
    case "swap_pairs": { const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1; const side = i % 2 ? 1 : -1; return { x: lin.x - (dz / d) * 0.12 * bump * side, z: lin.z + (dx / d) * 0.12 * bump * side }; }
    case "spiral": { const c = { x: 0.5, z: 0.55 }; const ra = Math.hypot(a.x - c.x, a.z - c.z), rb = Math.hypot(b.x - c.x, b.z - c.z); const aa = Math.atan2(a.z - c.z, a.x - c.x), ab = Math.atan2(b.z - c.z, b.x - c.x);
      // the shortest way round for each, plus a swirl everybody shares (so they turn together, not through each other)
      const dA = ((ab - aa + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      const ang = aa + dA * e + 0.8 * Math.sin(Math.PI * e), r = ra + (rb - ra) * e; return { x: c.x + Math.cos(ang) * r, z: c.z + Math.sin(ang) * r }; }
    case "burst": { const c = { x: 0.5, z: 0.55 }; const out = { x: lin.x + (lin.x - c.x) * 0.6 * bump, z: lin.z + (lin.z - c.z) * 0.6 * bump }; return { x: clamp(out.x, 0.03, 0.97), z: clamp(out.z) }; }
    default: return lin;
  }
}

/** the closest two performers may come in floor units (about a body's width on the 2D stage) */
export const MIN_GAP = 0.075;
/**
 * Push apart any pair closer than `gap`. The push direction comes from where the two stood in the formation before
 * (`ref`), not from where they are now, so it never flips as they pass each other and the motion stays smooth.
 */
export function separate(pts: FloorPt[], gap = MIN_GAP, ref?: readonly FloorPt[], rounds = 4): FloorPt[] {
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
      const dx = pts[j].x - pts[i].x, dz = (pts[j].z - pts[i].z) * 0.6, d = Math.hypot(dx, dz);
      if (d >= gap) continue;
      const a = ref?.[i] ?? pts[i], b = ref?.[j] ?? pts[j];
      let ux = b.x - a.x, uz = (b.z - a.z) * 0.6;
      const n = Math.hypot(ux, uz);
      if (n < 1e-6) { ux = 1; uz = 0; } else { ux /= n; uz /= n; }
      const push = (gap - d) / 2;
      pts[i].x = clamp(pts[i].x - ux * push, 0.02, 0.98); pts[j].x = clamp(pts[j].x + ux * push, 0.02, 0.98);
      pts[i].z = clamp(pts[i].z - (uz * push) / 0.6); pts[j].z = clamp(pts[j].z + (uz * push) / 0.6);
    }
  }
  return pts;
}

const inGroup = (who: RoutineMove["who"] | RoutineMove["mirror"] | undefined, id: string, i: number): boolean =>
  who === "all" ? true : who === "odd" ? i % 2 === 0 : who === "even" ? i % 2 === 1 : Array.isArray(who) ? who.includes(id) : false;

/**
 * Everyone at `sec` seconds into the routine (the shot's clock plus the grid's start bar): where they stand, what
 * move they are in and how far through it, mirrored or held. "odd" and "even" count performers from 1, as people do.
 */
export function routineAt(r: Routine, sec: number): PerformerNow[] {
  const ids = Array.isArray(r?.performers) ? r.performers.slice(0, 8) : [];
  if (!ids.length) return [];
  const bpm = clamp(Number(r.grid?.bpm) || 120, 40, 220), bpb = Math.max(2, Math.min(7, Math.round(Number(r.grid?.beatsPerBar) || 4)));
  const beatSec = 60 / bpm, barSec = beatSec * bpb;
  const bars = Math.max(0, Number.isFinite(sec) ? sec : 0) / barSec + (Number(r.grid?.startBar) || 0);
  const plans = planFormations(r);
  // the formation now and the one we are moving into: the move takes the bar before it (two for a spiral or a
  // burst, which travel further), never more than the formation before it lasted
  const spanOf = (j: number) => (j <= 0 ? 0 : Math.max(0.25, Math.min(plans[j].transition === "spiral" || plans[j].transition === "burst" ? 2 : 1, plans[j].bar - plans[j - 1].bar)));
  let k = 0;
  while (k + 1 < plans.length && bars >= plans[k + 1].bar - spanOf(k + 1)) k++;
  const cur = plans[k], prev = plans[k - 1];
  const u = prev ? clamp((bars - (cur.bar - spanOf(k))) / spanOf(k)) : 1;
  const moves = (Array.isArray(r.moves) ? r.moves : []).filter((m): m is RoutineMove => !!m && typeof m === "object" && typeof m.move === "string").slice(0, 32);
  // mid-transition, nobody walks through anybody: a few rounds of pushing apart pairs closer than a body's width
  const pts = ids.map((_, i) => ({ ...(prev && u < 1 ? between(prev.pos[i], cur.pos[i], u, cur.transition, i) : cur.pos[i]) }));
  if (prev && u > 0 && u < 1) separate(pts, MIN_GAP * Math.sin(Math.PI * u) + MIN_GAP * 0.5 * (1 - Math.sin(Math.PI * u)), prev.pos);
  return ids.map((id, i) => {
    const p = pts[i];
    // the latest move that has started for this performer (with their stagger)
    let move: string | null = null, moveU = 0, mirror = false, hold = false;
    for (const m of moves) {
      const base = (Number(m.bar) || 0) + ((Number(m.beat) || 1) - 1) / bpb;
      if (bars < base) continue;
      // the mirror group does the same move, mirrored; everyone else holds only when told to
      const doer = inGroup(m.who, id, i), mirrored = !doer && inGroup(m.mirror, id, i);
      if (!doer && !mirrored) { hold = m.others === "hold"; continue; }
      hold = false;
      const start = base + (m.stagger ? (m.stagger * i) / bpb : 0);
      if (bars < start) continue; // a ripple that has not reached this performer yet
      move = m.move; moveU = clamp(bars - start); mirror = mirrored || (doer && inGroup(m.mirror, id, i));
    }
    return { id, x: p.x, z: p.z, move, moveU, mirror, hold, facing: mirror ? -1 : 1 };
  });
}

/** floor units to stage px on the 2D stage (x across 140..940; z 0 the back row at the floor line, 1 the front) */
export function floorToStage(p: FloorPt, floorY = 1240): { x: number; y: number; scale: number } {
  const z = clamp(p.z);
  return { x: 140 + clamp(p.x) * 800, y: floorY + 120 + z * 360, scale: 0.85 + z * 0.4 };
}
