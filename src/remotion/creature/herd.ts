/**
 * HERDS (A1; MASTER §2.3 "herds"): animals walking a nav path one behind another: cows crossing a road (unhurried,
 * each stopping for a moment where it pleases), goats driven to market, a mother duck with ducklings in a line. Each
 * member is its own seeded plan (no two cows alike), steps out of time with the others, and faces the way it walks.
 * The path is a polyline in stage pixels (a nav track from stage/nav.ts navTrack, or the director's own points).
 */
import { alongTrack } from "../stage/nav";
import { rand } from "../stage/seed";
import { creatureFor } from "./plan";
import type { CreatureOpts, CreaturePlan, Gait } from "./types";

export type XY = { x: number; y: number };
export type HerdSpec = {
  /** the species words or id: "cow", "হাঁস", "goat" */
  species: string;
  count?: number;
  seed?: number;
  path: XY[];
  /** walking speed, stage pixels a second (default by size) */
  speed?: number;
  /** the gap between members along the path (default from their length) */
  spacing?: number;
  /** seconds before the first one steps onto the path */
  start?: number;
  /** how far members wander left and right of the line (0 = single file, ducks) */
  lane?: number;
  /** cows and goats stop for a while on the way (default for cows, buffalo and goats) */
  pauses?: boolean;
  /** members after the first are young (ducklings behind their mother) */
  young?: boolean;
  gait?: string;
  style?: string;
  tone?: string;
  /** the drawing scale the herd is drawn at (stage pixels per rig unit), so default gaps and speeds fit; default 0.5 */
  scale?: number;
};
export type HerdMember = { i: number; plan: CreaturePlan; x: number; y: number; face: 1 | -1; gait: Gait; phase: number; visible: boolean; arrived: boolean };

const PLANS = new Map<string, CreaturePlan>();
function planFor(spec: HerdSpec, i: number, seed: number): CreaturePlan {
  const young = !!spec.young && i > 0;
  const key = `${spec.species}|${seed}|${i}|${young}|${spec.style ?? ""}|${spec.tone ?? ""}`;
  let p = PLANS.get(key);
  if (!p) {
    const o: CreatureOpts = { seed: seed + i * 7919, style: spec.style, tone: spec.tone, ...(young ? { size: "baby" } : {}) };
    p = creatureFor(spec.species, o);
    if (PLANS.size > 400) PLANS.clear();
    PLANS.set(key, p);
  }
  return p;
}
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** Every member of a herd at a frame (in path order; draw them sorted by y). Never throws. */
export function herdAt(spec: HerdSpec, frame: number, fps = 30): HerdMember[] {
  try {
    const path = (Array.isArray(spec?.path) ? spec.path : []).filter((p) => p && Number.isFinite(p.x) && Number.isFinite(p.y));
    if (path.length < 2 || typeof spec?.species !== "string") return [];
    const seed = Math.floor(Math.abs(fin(spec.seed, 1))) >>> 0;
    const n = Math.max(1, Math.min(40, Math.round(fin(spec.count, 5))));
    const t = fin(frame, 0) / (fps > 0 ? fps : 30) - Math.max(0, fin(spec.start, 0));
    const lens = path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));
    const total = lens.reduce((s, l) => s + l, 0) || 1;
    const lead = planFor(spec, 0, seed);
    const sc = Math.max(0.05, Math.min(3, fin(spec.scale, 0.5)));
    const speed = Math.max(5, fin(spec.speed, Math.max(30, Math.min(140, lead.w * sc * 0.6))));
    const lane = Math.max(0, fin(spec.lane, lead.plan === "BW" ? 0 : lead.w * sc * 0.25));
    const pauses = spec.pauses ?? ["cow", "buffalo", "goat"].includes(lead.id);
    const out: HerdMember[] = [];
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const plan = i === 0 ? lead : planFor(spec, i, seed);
      const gap = fin(spec.spacing, plan.w * sc * (lead.plan === "BW" ? 0.85 : 0.95) + 8) * (0.9 + rand(seed, `gap${i}`) * 0.3);
      // one seeded pause on the way: lost walking time while it stands
      let lost = 0, paused = false;
      if (pauses && rand(seed, `pz${i}`) < 0.6) {
        const p0 = 1 + rand(seed, `p0${i}`) * 6, pl = 1.2 + rand(seed, `pl${i}`) * 2.5;
        const tt = t - i * 0.15;
        if (tt > p0) { lost = Math.min(pl, tt - p0); paused = tt < p0 + pl; }
      }
      if (i > 0) acc += gap;
      const d = speed * (t - lost) - acc;
      const visible = d >= 0;
      const arrived = d >= total;
      const u = Math.max(0, Math.min(1, d / total));
      const at = alongTrack(path, u);
      const seg = Math.min(path.length - 2, at.seg);
      const dx = path[seg + 1].x - path[seg].x, dy = path[seg + 1].y - path[seg].y, dl = Math.hypot(dx, dy) || 1;
      const side = (rand(seed, `lane${i}`) - 0.5) * 2 * lane;
      // the lateral offset is mostly depth (y) on a road seen from the side
      const x = at.x + (-dy / dl) * side * 0.4, y = at.y + (dx / dl) * side * 0.4 + side * 0.15;
      const face: 1 | -1 = dx < 0 ? -1 : 1;
      const walkG = (spec.gait as Gait) ?? (plan.gaits.includes("walk") ? "walk" : plan.gait);
      out.push({ i, plan, x, y, face, gait: paused || arrived || !visible ? (plan.gaits.includes("idle") ? "idle" : plan.gait) : walkG, phase: rand(seed, `ph${i}`), visible, arrived });
    }
    return out;
  } catch {
    return [];
  }
}
