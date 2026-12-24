import type { SceneTimeline } from "../../schema";
import type { Shot } from "../types";
import { mannerOf } from "./index";

/** Frames a pose stands in a new reel: its style's Manner.rate, one for the whole shot, so that time never runs back between two paces (the same as stage3d/world3.tsx rateOf; check-acting.ts compares them). */
export function rateAt(t: SceneTimeline, index: number): number {
  const s = t.staging?.shots[index], m = mannerOf(t.template).rate; if (!s) return m.talk;
  const keys = Object.values(s.actors ?? {}).flat() as { at?: string; t: number; walk?: boolean; mood?: string }[], deeds = !!s.actions?.length || !!s.combat || !!s.routine || !!s.travel;
  return deeds ? m.action : keys.some((k) => k.t > 0 && (k.walk || k.at)) ? m.walk : keys.length && keys.every((k) => !k.mood || /sad|cry|love|tender|calm|sleepy/.test(k.mood)) && keys.some((k) => k.mood) ? m.tender : m.talk;
}
/** the frame of the shot whose pose stands at this one */
export const held = (frame: number, rate: number): number => (rate <= 1 ? frame : Math.floor(frame / rate + 1e-6) * rate);
/**
 * The frame whose people and places stand at this one (stage/shotframe.ts): pose and place begin together, so no foot slides.
 * A cut begins a pose of its own. Everybody moves on every frame where the picture goes along with somebody (they would shake
 * against it), on a ride, and where the world itself carries them.
 */
export function heldIn(t: SceneTimeline, index: number, frame: number, dur: number): number {
  const s = t.staging?.shots[index] as Shot | undefined, r = rateAt(t, index); if (!s || r <= 1 || frame < 0 || s.travel || (s as { world?: unknown }).world || s.routine) return frame;
  const key = s.cam?.findLast((k) => Math.ceil(k.t * dur - 1e-6) <= frame); if (key?.lens?.move && /^(?:track|lead|mount)$/.test(key.lens.move.kind)) return frame;
  return Math.max(held(frame, r), key ? Math.max(0, Math.ceil(key.t * dur - 1e-6)) : 0);
}
