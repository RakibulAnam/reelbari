/**
 * Posing a creature at one moment: picks the gait (a gait its rig does not have falls back to the species' own), the
 * mood, the blink and the mouth, and asks the plan's rig for its marks and sockets. Pure and lenient: a broken plan
 * or a rig error gives an empty frame, never a throw.
 */
import { readMood, type FaceState } from "./face";
import { blinkAt } from "./geom";
import { poseBW } from "./rigs/bw";
import { poseFS } from "./rigs/fs";
import { poseGH } from "./rigs/gh";
import { poseIN } from "./rigs/in";
import { poseQ4 } from "./rigs/q4";
import { poseRB } from "./rigs/rb";
import { GAITS, type CreatureFrame, type CreaturePlan, type CreatureSocket, type CreatureSocketName, type Gait, type PoseInput } from "./types";

const EMPTY = (gait: Gait): CreatureFrame => ({ prims: [], under: [], sockets: {}, gait });
const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);

/** the gait to play: the one asked if the plan has it, else the plan's own */
export function gaitFor(plan: Pick<CreaturePlan, "gaits" | "gait">, asked: unknown): Gait {
  const g = typeof asked === "string" ? asked.trim().toLowerCase() : "";
  if ((GAITS as readonly string[]).includes(g) && plan.gaits.includes(g as Gait)) return g as Gait;
  // near words: "fly" is flap, "gallop" is run, "stand" is idle
  const alias: Record<string, Gait> = { fly: "flap", flying: "flap", gallop: "run", canter: "trot", stand: "idle", rest: "idle", sleep: "lie", slide: "slither", walking: "walk", running: "run", sitting: "sit", lying: "lie", swimming: "swim", hang: "perch" };
  const a = alias[g];
  if (a && plan.gaits.includes(a)) return a;
  if (a === "flap" && plan.gaits.includes("buzz")) return "buzz";
  if ((a === "walk" || g === "walk") && plan.gaits.includes("crawl")) return "crawl";
  // a robot: any travelling word plays the one way it moves
  if (["walk", "run", "roll", "hover", "trot", "fly", "flap", "drive"].includes(g) || (a && ["walk", "run", "flap"].includes(a))) for (const m of ["roll", "walk", "hover"] as Gait[]) if (plan.gaits.includes(m) && !plan.gaits.includes("trot") && !plan.gaits.includes("flap")) return m;
  return plan.gait;
}

export function poseCreature(plan: CreaturePlan, input: PoseInput): CreatureFrame {
  const fallbackGait: Gait = plan?.gait ?? "idle";
  try {
    if (!plan || !plan.look) return EMPTY(fallbackGait);
    const fps = num(input?.fps, 30) > 0 ? num(input?.fps, 30) : 30;
    const frame = num(input?.frame, 0);
    const gait = gaitFor(plan, input?.gait);
    const speed = Math.max(0.1, Math.min(4, num(input?.speed, 1)));
    const phase = num(input?.phase, 0);
    const t = frame / fps;
    const mood = readMood(input?.mood);
    const talk = Math.max(0, Math.min(1, num(input?.talk, 0)));
    const sleepy = mood === "sleepy" || (gait === "lie" && plan.plan === "Q4" && !talk);
    const face: FaceState = {
      talk, shape: input?.shape === "A" || input?.shape === "E" || input?.shape === "O" || input?.shape === "M" ? input.shape : "A",
      mood, blink: sleepy ? 0.35 : blinkAt(plan.seed, plan.id, frame + Math.round(phase * 97), fps), spooky: plan.spooky, frame,
    };
    const lk = plan.look;
    switch (lk.rig) {
      case "q4": return poseQ4(lk, plan.seed, gait, t, face, speed, phase);
      case "bw": return poseBW(lk, plan.seed, gait, t, face, speed, phase);
      case "fs": return poseFS(lk, plan.seed, gait, t, face, speed, phase);
      case "in": return poseIN(lk, plan.seed, gait, t, face, speed, phase);
      case "rb": return poseRB(lk, plan.seed, gait, t, face, speed, phase);
      case "gh": return poseGH(lk, plan.seed, gait, t, face, speed, phase);
    }
    return EMPTY(gait);
  } catch {
    return EMPTY(fallbackGait);
  }
}

/**
 * Where a socket is on the stage for a creature drawn at (x, y) with `scale` and `flip` (the numbers CreatureDraw
 * takes), at this moment. A rider sits on `ride`, a rope ties to `neck`, a bird on a shoulder puts its `feet` there.
 */
export function creatureSocket(plan: CreaturePlan, name: CreatureSocketName | string, at: { frame?: number; fps?: number; gait?: string; x?: number; y?: number; scale?: number; flip?: boolean; phase?: number } = {}): (CreatureSocket & { name: string }) | undefined {
  const fr = poseCreature(plan, { frame: at.frame ?? 0, fps: at.fps, gait: at.gait, phase: at.phase });
  const s = fr.sockets[name as CreatureSocketName];
  if (!s) return undefined;
  const k = num(at.scale, 1), fl = at.flip ? -1 : 1;
  const flipY = fr.tf === "scale(1 -1)" ? -1 : 1;
  return { name: String(name), x: num(at.x, 0) + s.x * k * fl, y: num(at.y, 0) + s.y * k * flipY, ...(s.axis !== undefined ? { axis: s.axis * fl } : {}) };
}

/**
 * Where to draw a creature so that its socket `own` lands on a point (a bird's `feet` on a shoulder, a cat's `lap` on
 * a lap, a hen's `hold` in two hands): the (x, y) to give CreatureDraw.
 */
export function placeBy(plan: CreaturePlan, own: CreatureSocketName | string, target: { x: number; y: number }, o: { frame?: number; fps?: number; gait?: string; scale?: number; flip?: boolean } = {}): { x: number; y: number } {
  const s = creatureSocket(plan, own, { ...o, x: 0, y: 0 });
  return s ? { x: num(target?.x, 0) - s.x, y: num(target?.y, 0) - s.y } : { x: num(target?.x, 0), y: num(target?.y, 0) };
}
