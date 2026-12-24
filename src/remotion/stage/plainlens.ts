import type { SceneTimeline } from "../schema";
import { parseMove } from "./camera2";
import type { CamView } from "./cam";
import type { CamKey, Shot, Staging } from "./types";

/**
 * The plain set-up of a camera key nobody planned: a feed's inner picture, a console, a comic page, a camera somebody
 * holds, and a reel whose staging came from code alone. The key's own words (how much, whom, from how high) become one
 * CamView, so every picture there is goes through the same solver (lensframe.ts). Data in, data out: no cast, no clock.
 */
const SIZE: Record<CamKey["size"], [share: number, fov: number]> = { wide: [0.32, 32], two: [0.42, 30], medium: [0.52, 30], close: [1.9, 26], insert: [0.25, 26] };
const FROM: Record<string, [yaw: number, pitch: number]> = { low: [0, -8], high: [0, 18], side: [40, 0] };

export function plainLens(k: CamKey, shot: Shot): CamView {
  const [share, fov] = SIZE[k.size] ?? SIZE.wide, [yaw, pitch] = FROM[k.angle ?? ""] ?? [0, 0], here = Object.keys(shot.actors ?? {}), all = k.size === "wide" || k.size === "two", m = parseMove(k.move), on = all ? undefined : (m?.to && here.includes(m.to) ? m.to : k.on) ?? shot.say ?? here[0];
  // (nobody named is everybody who is there, also whoever stayed from the shot before; a move that goes to somebody shows who it goes to)
  const frame = on ? [on] : [];
  // (a slide, a tilt or a shaking hand is laid over the finished picture: transitions/Transition.tsx)
  const move: CamView["move"] = m?.kind === "pull" ? { kind: "pull", amount: m.amount ?? 0.15 } : m?.kind === "crash" || m?.kind === "punch" ? { kind: "crash", amount: Math.min(0.4, m.amount ?? 0.3) } : m?.kind === "push" ? { kind: "push", amount: m.amount ?? 0.2 } : m?.kind === "orbit" ? { kind: "arc", amount: 40 } : m?.kind === "crane" ? { kind: "crane", amount: m.dir === "down" ? -0.4 : 0.4 } : k.push || m?.kind === "creep" ? { kind: "creep", amount: Math.min(0.12, k.push ?? 0.05) } : undefined;
  return { setup: "plain", why: k.size === "wide" ? "place" : k.size === "insert" ? "thing" : "talk", frame, yaw, pitch, fov, share, ...(move ? { move } : {}) };
}
const WIDE: CamKey = { t: 0, size: "wide" };
const done = new WeakMap<SceneTimeline, SceneTimeline>();
/** The reel with a set-up on every camera key. One that has them all is handed back as it is. */
export function withLenses(t: SceneTimeline): SceneTimeline {
  let out = done.get(t); if (out) return out;
  const st = t.staging as Staging | undefined, bare = (s: Shot) => !s.cam?.length || s.cam.some((k) => !k.lens);
  out = !st?.shots?.some((s) => s && bare(s)) ? t : { ...t, staging: { ...st, shots: st.shots.map((s) => (s && bare(s) ? { ...s, cam: (s.cam?.length ? s.cam : [WIDE]).map((k) => (k.lens ? k : { ...k, lens: plainLens(k, s) })) } : s)) } };
  done.set(t, out); done.set(out, out); return out;
}
