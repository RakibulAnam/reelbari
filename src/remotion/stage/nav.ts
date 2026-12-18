import { FLOOR, type Layout } from "./catalog";
import { depthScale, findSurface, pointOn, type Pt, type Surface } from "./surfaces";

/**
 * The NAV GRAPH (A9, MASTER §6 item 18): a tiny graph per set so actors and crowds walk along paths, climb steps,
 * sit on surfaces and board carriers, instead of sliding through furniture.
 *
 * Nodes are the layout's floor spots (left, centre, backLeft, bench.front …) and every surface (its middle, and for
 * a walk surface or steps both ends `id@0`, `id@1`). Edges:
 *  - walk: floor spot to floor spot, and along a walk surface;
 *  - step: one row of steps or stands to the next (an ascend or descend cycle);
 *  - climb: the floor to a raised surface (a ladder, a roof, a wall top), costed by height;
 *  - board: the floor to a carrier (a launch deck, a bus roof);
 *  - sit: a floor spot to a seat beside it.
 * findPath runs A* over a few dozen nodes; walkPath turns the legs into a position at any share of the trip.
 * Pure, closed form, never throws; an unknown place yields null and the caller keeps its old straight move.
 */
export type NavNodeKind = "spot" | "surface" | "end" | "row";
export type NavNode = { id: string; kind: NavNodeKind; at: Pt; z: number; height: number; surface?: string };
export type NavEdgeKind = "walk" | "step" | "climb" | "board" | "sit";
export type NavEdge = { from: string; to: string; kind: NavEdgeKind; cost: number };
export type NavGraph = { nodes: Map<string, NavNode>; edges: Map<string, NavEdge[]> };
export type NavLeg = { kind: NavEdgeKind; from: Pt; to: Pt; fromZ: number; toZ: number; len: number };
export type NavPos = { x: number; y: number; z: number; scale: number; act: NavEdgeKind | "arrive"; face: 1 | -1; leg: number };

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const fin = (v: number, d = 0) => (Number.isFinite(v) ? v : d);

const cache = new WeakMap<object, { surfaces: readonly Surface[]; g: NavGraph }>();

export function buildNav(layout: Layout | null | undefined, surfaces: readonly Surface[] = []): NavGraph {
  const g: NavGraph = { nodes: new Map(), edges: new Map() };
  try {
    if (layout) { const hit = cache.get(layout); if (hit && hit.surfaces === surfaces) return hit.g; }
    const add = (n: NavNode) => { if (!g.nodes.has(n.id)) { g.nodes.set(n.id, n); g.edges.set(n.id, []); } };
    const link = (a: string, b: string, kind: NavEdgeKind, cost: number) => {
      if (!g.nodes.has(a) || !g.nodes.has(b) || a === b) return;
      g.edges.get(a)!.push({ from: a, to: b, kind, cost });
      // a walk down is the same path as up: steps and climbs are both ways
      g.edges.get(b)!.push({ from: b, to: a, kind, cost });
    };
    const floorSpots: NavNode[] = [];
    for (const [id, s] of Object.entries(layout?.spots ?? {})) {
      if (s.layer !== "floor" || s.kind !== "stand") continue;
      const n: NavNode = { id, kind: "spot", at: { x: s.x, y: s.y }, z: s.y, height: 0 };
      add(n); floorSpots.push(n);
    }
    // the open floor: every floor spot reaches every other on foot
    for (let i = 0; i < floorSpots.length; i++) for (let j = i + 1; j < floorSpots.length; j++) link(floorSpots[i].id, floorSpots[j].id, "walk", dist(floorSpots[i].at, floorSpots[j].at));
    const nearestFloor = (p: Pt): NavNode | undefined => floorSpots.filter((n) => n.at.x > -40 && n.at.x < 1120).sort((a, b) => Math.abs(a.at.x - p.x) + Math.abs(a.at.y - p.y) * 0.3 - (Math.abs(b.at.x - p.x) + Math.abs(b.at.y - p.y) * 0.3))[0];
    for (const s of surfaces) {
      if (s.support === "floor") continue;
      const mid = pointOn(s, 0.5, 0);
      add({ id: s.id, kind: "surface", at: { x: mid.x, y: mid.y }, z: s.z, height: s.height, surface: s.id });
      const ground = { x: mid.x, y: s.z };
      const fl = nearestFloor(ground);
      // how somebody gets on: a seat beside them, a climb to anything high, boarding a carrier
      // a seat (a bench, a bed, a chair) is sat on from the floor; only what is out of reach is climbed
      const high = s.height > 170;
      const kind: NavEdgeKind = s.carrier ? "board" : high ? "climb" : s.kind === "sit" ? "sit" : "walk";
      const hops = high ? s.height * 2.2 : 0;
      if (s.kind === "walk" || s.rows > 1) {
        // walk paths and steps have ends (and rows) somebody can be at
        const e0 = pointOn(s, 0, 0), e1 = pointOn(s, 1, 0);
        add({ id: `${s.id}@0`, kind: "end", at: { x: e0.x, y: e0.y }, z: e0.z, height: s.height, surface: s.id });
        add({ id: `${s.id}@1`, kind: "end", at: { x: e1.x, y: e1.y }, z: e1.z, height: s.height, surface: s.id });
        link(`${s.id}@0`, s.id, "walk", dist(e0, mid)); link(s.id, `${s.id}@1`, "walk", dist(mid, e1));
        const f0 = nearestFloor({ x: e0.x, y: s.z }), f1 = nearestFloor({ x: e1.x, y: s.z });
        if (f0) link(f0.id, `${s.id}@0`, kind, dist(f0.at, { x: e0.x, y: s.z }) + hops);
        if (f1) link(f1.id, `${s.id}@1`, kind, dist(f1.at, { x: e1.x, y: s.z }) + hops);
        // each row of steps leads to the next: the ascend and descend cycle plays on these
        let prev = s.id;
        for (let r = 1; r < s.rows; r++) {
          const p = pointOn(s, 0.5, r), id = `${s.id}#${r}`;
          add({ id, kind: "row", at: { x: p.x, y: p.y }, z: p.z, height: s.height + r * s.rise, surface: s.id });
          link(prev, id, "step", Math.max(10, s.rise + s.depth));
          prev = id;
        }
      } else if (fl) link(fl.id, s.id, kind, dist(fl.at, ground) + hops);
    }
    if (layout) cache.set(layout, { surfaces, g });
  } catch { /* an empty graph: callers fall back to a straight move */ }
  return g;
}

/** Resolve a place name to a node: a node id, a surface by its short name, or "id@0.4" along a walk surface. */
export function navNode(g: NavGraph, id: string | undefined, surfaces: readonly Surface[] = []): NavNode | undefined {
  if (!id) return undefined;
  if (g.nodes.has(id.trim())) return g.nodes.get(id.trim());
  const raw = id.trim().toLowerCase();
  for (const n of g.nodes.values()) if (n.id.toLowerCase() === raw) return n;
  const m = /^(.+)@([\d.]+)$/.exec(raw);
  if (m) {
    const s = findSurface(surfaces, m[1]);
    if (!s) return undefined;
    const p = pointOn(s, Number(m[2]), 0);
    return { id: raw, kind: "end", at: { x: p.x, y: p.y }, z: p.z, height: s.height, surface: s.id };
  }
  const s = findSurface(surfaces, raw);
  return s ? g.nodes.get(s.id) : undefined;
}

/**
 * The cheapest way from one place to another (A*, straight-line heuristic), as legs; null when there is no way.
 * A place given as "id@u" that is not a node joins the graph at the nearest node of its surface.
 */
export function findPath(g: NavGraph, from: string, to: string, surfaces: readonly Surface[] = []): NavLeg[] | null {
  try {
    const a = navNode(g, from, surfaces), b = navNode(g, to, surfaces);
    if (!a || !b) return null;
    const join = (n: NavNode): string | undefined => {
      if (g.nodes.has(n.id)) return n.id;
      let best: string | undefined, bd = Infinity;
      for (const m of g.nodes.values()) if (m.surface === n.surface) { const d = dist(m.at, n.at); if (d < bd) { bd = d; best = m.id; } }
      return best;
    };
    const sa = join(a), sb = join(b);
    if (!sa || !sb) return null;
    const goal = g.nodes.get(sb)!;
    const open = new Map<string, number>([[sa, dist(g.nodes.get(sa)!.at, goal.at)]]);
    const cost = new Map<string, number>([[sa, 0]]);
    const came = new Map<string, NavEdge>();
    let guard = 0;
    while (open.size && guard++ < 2000) {
      let cur = "", best = Infinity;
      for (const [k, f] of open) if (f < best) { best = f; cur = k; }
      open.delete(cur);
      if (cur === sb) break;
      for (const e of g.edges.get(cur) ?? []) {
        const c = (cost.get(cur) ?? 0) + e.cost;
        if (c < (cost.get(e.to) ?? Infinity)) { cost.set(e.to, c); came.set(e.to, e); open.set(e.to, c + dist(g.nodes.get(e.to)!.at, goal.at)); }
      }
    }
    if (sa !== sb && !came.has(sb)) return null;
    const edges: NavEdge[] = [];
    for (let k = sb; k !== sa; ) { const e = came.get(k)!; edges.unshift(e); k = e.from; }
    const legs: NavLeg[] = [];
    const leg = (kind: NavEdgeKind, p: NavNode, q: NavNode) => { const len = dist(p.at, q.at); if (len > 0.5) legs.push({ kind, from: p.at, to: q.at, fromZ: p.z, toZ: q.z, len }); };
    if (a.id !== sa) leg("walk", a, g.nodes.get(sa)!);
    for (const e of edges) leg(e.kind, g.nodes.get(e.from)!, g.nodes.get(e.to)!);
    if (b.id !== sb) leg("walk", goal, b);
    return legs;
  } catch {
    return null;
  }
}

/**
 * Where somebody on a path is at share u (0..1) of the trip, with what they are doing on that leg. A climb is
 * slower than a walk (it is weighted 2.5×), so a trip over a ladder spends its time on the ladder.
 */
export function walkPath(legs: readonly NavLeg[] | null | undefined, u: number): NavPos | null {
  if (!legs || !legs.length) return null;
  const w = (l: NavLeg) => l.len * (l.kind === "climb" ? 2.5 : l.kind === "step" ? 1.6 : 1);
  const total = legs.reduce((s, l) => s + w(l), 0) || 1;
  let left = Math.max(0, Math.min(1, fin(u))) * total;
  for (const [i, l] of legs.entries()) {
    const lw = w(l);
    if (left <= lw || i === legs.length - 1) {
      const t = Math.max(0, Math.min(1, left / (lw || 1)));
      const x = l.from.x + (l.to.x - l.from.x) * t, y = l.from.y + (l.to.y - l.from.y) * t, z = l.fromZ + (l.toZ - l.fromZ) * t;
      const done = i === legs.length - 1 && t >= 1;
      return { x, y, z, scale: depthScale(z), act: done ? "arrive" : l.kind, face: l.to.x >= l.from.x ? 1 : -1, leg: i };
    }
    left -= lw;
  }
  return null;
}

/** A path for a crowd's `nav`: a walk surface or steps as one polyline from end to end through every row. */
export function navTrack(surfaces: readonly Surface[], id: string | undefined): Pt[] | null {
  const s = findSurface(surfaces, id);
  if (!s) return null;
  if (s.rows > 1) {
    // a flight of steps: up the middle, row by row
    return Array.from({ length: s.rows }, (_, r) => { const p = pointOn(s, 0.35 + (r % 2) * 0.3, r); return { x: p.x, y: p.y }; });
  }
  const a = pointOn(s, 0, 0), b = pointOn(s, 1, 0);
  return [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
}

/** the point at share u along a polyline, and the floor line under it (for size) */
export function alongTrack(track: readonly Pt[], u: number): Pt & { seg: number } {
  if (track.length < 2) return { ...(track[0] ?? { x: 540, y: FLOOR + 200 }), seg: 0 };
  const lens = track.slice(1).map((p, i) => dist(track[i], p)), total = lens.reduce((s, l) => s + l, 0) || 1;
  let left = Math.max(0, Math.min(1, fin(u))) * total;
  for (let i = 0; i < lens.length; i++) {
    if (left <= lens[i] || i === lens.length - 1) { const t = Math.min(1, left / (lens[i] || 1)); return { x: track[i].x + (track[i + 1].x - track[i].x) * t, y: track[i].y + (track[i + 1].y - track[i].y) * t, seg: i }; }
    left -= lens[i];
  }
  return { ...track[track.length - 1], seg: lens.length - 1 };
}
