import type { SceneTimeline } from "../schema";
import { shotSeed } from "../stage/seed";
import type { Staging } from "../stage/types";
import { planFp, fpSounds, type FpPlan } from "./plan";
import { readFpShot } from "./shot";
import type { FpScene } from "./types";

/**
 * A FIRST-PERSON SHOT on the reel (MASTER item 29, wiring): a shot the director marked `fp` (contract.ts reads
 * `pov: "fp"`, `povWho`, `hands`, `tutorial` into `shot.fp`) is drawn as the POV person's own two hands doing the
 * work, instead of the stage. Any art style: Toon World borrows the flat pen until FP 3D lands. The scene's line is
 * still captioned the way the stage captions a narrator. A shot without `fp` gives null: the stage draws it as before.
 */
const MODELLED = new Set(["clay", "retro3d"]);
export function fpSceneOf(timeline: SceneTimeline, index: number, sec: number): FpScene | null {
  try {
    const st = timeline?.staging as Staging | undefined;
    const shot = st?.shots?.[index];
    const fp = shot?.fp;
    // the drawn hands are flat pen work: a modelled world stays on its own stage, with the thing in its people's hands
    if (MODELLED.has(timeline.template ?? "")) return null;
    if (!fp || fp.pov !== "fp") return null;
    const raw = { pov: "fp", povWho: fp.povWho, hands: fp.hands, tutorial: fp.tutorial, fp: { props: fp.props, surface: fp.surface }, cloth: shot.cloth };
    // the same tutorial on several shots of the reel is one recipe told in parts: this shot's place among them, and
    // the first part's seed for all of them, so the kettle and the pot look the same from step to step
    const same = fp.tutorial ? (st?.shots ?? []).map((x, i) => (x?.fp?.pov === "fp" && x.fp.tutorial === fp.tutorial ? i : -1)).filter((i) => i >= 0) : [];
    const part = same.length > 1 ? { i: same.indexOf(index), n: same.length } : undefined;
    return readFpShot(raw, { sec: sec > 0 ? sec : 4, cast: timeline.characters ?? [], seed: shotSeed(st, part ? same[0] : index), lang: timeline.language === "en" ? "en" : "bn", ...(part ? { part } : {}) });
  } catch { return null; }
}

/** the planned first-person shot (null when the shot is not first person, or nothing usable came of it) */
export function fpPlanOf(timeline: SceneTimeline, index: number, sec: number): FpPlan | null {
  const sc = fpSceneOf(timeline, index, sec);
  if (!sc) return null;
  try { const p = planFp(sc); return p.keys.length || p.covers?.length ? p : null; } catch { return null; }
}

/** the impacts of a first-person shot for the contact bus: a cup set down, a knock, a chop (seconds into the shot) */
const IMPACT: Record<string, "land" | "knock" | "strike" | "slam"> = { set_down: "land", knock: "knock", chop: "strike", lid: "slam" };
export function fpContacts(plan: FpPlan | null): { sec: number; kind: "land" | "knock" | "strike" | "slam"; name: string }[] {
  if (!plan) return [];
  try { return fpSounds(plan).filter((s) => IMPACT[s.name] && Number.isFinite(s.t)).map((s) => ({ sec: s.t, kind: IMPACT[s.name], name: s.name })); } catch { return []; }
}

