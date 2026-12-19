import React from "react";
import { restyle } from "../stage/restyle";
import { artStyle } from "../stage/styles";
import { ellD, f } from "./geom";
import { herdAt, type HerdSpec } from "./herd";
import { creatureFor } from "./plan";
import { poseCreature } from "./pose";
import { primsToSvg } from "./draw";
import { swarmAt, type SwarmSpec } from "./swarm";
import type { CreaturePlan, Gait } from "./types";

/**
 * Drawing groups of creatures: a SWARM (boids from swarm.ts) and a HERD (members along a path from herd.ts). Every
 * member is posed by its own rig and drawn flat, and the whole group goes through the art style's pen once (cheaper
 * than one pen pass per member). Far or many members can be drawn as glyphs (a "v" for a bird, a lens for a fish, a
 * dot for a firefly): `lod: "glyph"`, or automatically above 60 members.
 */
const SPECIES_OF: Record<string, string> = { bees: "bee", birds: "myna", crows: "crow", fireflies: "firefly", fish: "ilish", butterflies: "butterfly", mosquitoes: "mosquito", bats: "bat" };
const GAIT_OF: Record<string, Gait> = { bees: "buzz", birds: "flap", crows: "flap", fireflies: "hover", fish: "swim", butterflies: "flap", mosquitoes: "buzz", bats: "flap" };
const PLAN_CACHE = new Map<string, CreaturePlan>();
function variant(species: string, seed: number, k: number, style: string): CreaturePlan {
  const key = `${species}|${seed}|${k}|${style}`;
  let p = PLAN_CACHE.get(key);
  if (!p) { p = creatureFor(species, { seed: seed + k * 131, style }); if (PLAN_CACHE.size > 300) PLAN_CACHE.clear(); PLAN_CACHE.set(key, p); }
  return p;
}
const ok = (n: unknown, d: number) => (typeof n === "number" && Number.isFinite(n) ? n : d);
function penned(nodes: React.ReactNode, style: string, uid: string): React.ReactNode {
  const pen = style === "stickman" || style === "notebookDoodle" ? artStyle(style) : null;
  if (!pen?.paint) return nodes;
  return <>{pen.defs ? <defs>{pen.defs(uid)}</defs> : null}{restyle(<g>{nodes}</g>, pen.paint, { dark: false, uid }, `${uid}rs`)}</>;
}

export type SwarmDrawProps = { spec: SwarmSpec; frame: number; fps?: number; style?: string; species?: string; scale?: number; lod?: "full" | "glyph"; uid?: string; lw?: number };
export const SwarmDraw: React.FC<SwarmDrawProps> = ({ spec, frame, fps = 30, style = "flatCartoon", species, scale = 0.5, lod, uid = "sw", lw = 4 }) => {
  const agents = swarmAt(spec, frame, fps);
  if (!agents.length) return null;
  const kind = typeof spec?.kind === "string" ? spec.kind : "birds";
  const sp = species ?? SPECIES_OF[kind] ?? "myna";
  const gait = GAIT_OF[kind] ?? "flap";
  const seed = typeof spec?.seed === "number" ? spec.seed >>> 0 : 1;
  const glyph = lod === "glyph" || (lod !== "full" && agents.length > 60);
  const id = uid.replace(/[^a-zA-Z0-9_]/g, "");
  const k = ok(scale, 0.5);
  const nodes = agents.map((a) => {
    const flip = a.vx < 0;
    const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(a.vy, Math.abs(a.vx) || 1e-6))) * (kind === "fish" || kind === "birds" || kind === "crows" || kind === "bats" ? 0.6 : 0.2);
    const s = k * a.size;
    if (glyph) {
      const g = kind === "fireflies" ? <g><path d={ellD(0, 0, 10, 10)} fill="#e8ff7a" opacity={0.25 * a.glow} /><path d={ellD(0, 0, 4, 4)} fill="#f4ffb8" opacity={a.glow} /></g>
        : kind === "fish" ? <path d="M-14 0Q0 -7 14 0Q0 7 -14 0ZM-14 0l-6 -5v10Z" fill="#c8d0dc" stroke="#1d1b2e" strokeWidth={1.5} />
        : kind === "bees" || kind === "mosquitoes" ? <path d={ellD(0, 0, 5, 3.5)} fill={kind === "bees" ? "#f2c230" : "#4a4a54"} stroke="#1d1b2e" strokeWidth={1.5} />
        : <path d={`M-12 ${f(-4 - 6 * Math.sin((frame / fps) * 12 + a.phase * 6))}Q-5 0 0 2Q5 0 12 ${f(-4 - 6 * Math.sin((frame / fps) * 12 + a.phase * 6))}`} fill="none" stroke="#22222a" strokeWidth={3} strokeLinecap="round" />;
      return <g key={a.i} transform={`translate(${f(a.x)} ${f(a.y)}) scale(${f(s * 2)})`}>{g}</g>;
    }
    const plan = variant(sp, seed, a.i % 4, style);
    const fr = poseCreature(plan, { frame, fps, gait, phase: a.phase, speed: kind === "fireflies" ? 0.6 : 1 });
    const prims = kind === "fireflies" ? fr.prims.map((p) => (p.role === "glow" ? { ...p, op: (p.op ?? 1) * (0.3 + 0.7 * a.glow) } : p)) : fr.prims;
    // the flock flies at its own height: lift each member's body to its point
    const lift = plan.plan === "BW" || plan.plan === "IN" ? plan.h * 0.5 : plan.h * 0.5;
    const halo = kind === "fireflies" ? <g key={`h${a.i}`} transform={`translate(${f(a.x)} ${f(a.y)})`}><path d={ellD(0, 0, 26, 26)} fill="#e8ff7a" opacity={0.18 * a.glow} /><path d={ellD(0, 0, 9, 9)} fill="#f4ffb8" opacity={0.7 * a.glow} /></g> : null;
    return (
      <g key={a.i}>{halo}<g transform={`translate(${f(a.x)} ${f(a.y + lift * s)}) rotate(${f((flip ? -pitch : pitch) * 57.3)}) scale(${f(flip ? -s : s)} ${f(s)})`}>
        <g transform={fr.tf}>{primsToSvg(prims, ok(lw, 4), `${id}${a.i}`, "m")}</g>
      </g></g>
    );
  });
  return <g>{penned(nodes, style, id)}</g>;
};

export type HerdDrawProps = { spec: HerdSpec; frame: number; fps?: number; style?: string; scale?: number | ((y: number) => number); uid?: string; lw?: number };
export const HerdDraw: React.FC<HerdDrawProps> = ({ spec, frame, fps = 30, style = "flatCartoon", scale = 0.5, uid = "hd", lw = 4 }) => {
  const members = herdAt({ ...spec, style, scale: spec.scale ?? (typeof scale === "number" ? scale : 0.5) }, frame, fps).filter((m) => m.visible).sort((a, b) => a.y - b.y);
  if (!members.length) return null;
  const id = uid.replace(/[^a-zA-Z0-9_]/g, "");
  const nodes = members.map((m) => {
    const s = typeof scale === "function" ? ok(scale(m.y), 0.5) : ok(scale, 0.5);
    const fr = poseCreature(m.plan, { frame, fps, gait: m.gait, phase: m.phase });
    return (
      <g key={m.i} transform={`translate(${f(m.x)} ${f(m.y)}) scale(${f(m.face < 0 ? -s : s)} ${f(s)})`}>
        <g>{primsToSvg(fr.under, ok(lw, 4), `${id}u${m.i}`, "u")}</g>
        <g transform={fr.tf}>{primsToSvg(fr.prims, ok(lw, 4), `${id}${m.i}`, "m")}</g>
      </g>
    );
  });
  return <g>{penned(nodes, style, id)}</g>;
};
