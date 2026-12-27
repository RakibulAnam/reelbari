import type { SceneTimeline } from "../../remotion/schema";
import { soundKey, type BedRef, type MixBed, type MixHit, type SfxRef } from "../../remotion/sound/mix";
import { readToon, timedShots } from "../../remotion/toon/plan";
import { BED_SECONDS, bedFor } from "./beds";

/** What a toon reel's own plan says is heard, shot by shot: the place under it, the effect the director wrote, a swish into a new place. */
const EFFECT: Record<string, [id: string, variant?: string]> = { ding: ["ding"], bell: ["bell"], knock: ["door_knock"], glass: ["glass_break"], impact: ["impact"], punch: ["punch"], step: ["step"], sting: ["sting"], thud: ["thud"], whoosh: ["whoosh"], zoom: ["zoom_triple"] };
const LATE = /^(?:impact|thud|punch|glass)$/;
export function toonSound(t: SceneTimeline, total: number, seed: number, known: (id: string) => boolean): { beds: MixBed[]; hits: MixHit[]; mood?: string } | null {
  const plan = readToon(t.toon); if (!plan) return null; const beds: MixBed[] = [], hits: MixHit[] = [], shots = timedShots(t, plan);
  shots.forEach(({ at, frames, shot }, i) => {
    if (at >= total) return; const place = plan.places[String(shot.place)]?.backdrop ?? "village", id = bedFor(place, shot.time, shot.time === "rain" ? "rain" : undefined), to = Math.min(total, at + frames), last = beds.at(-1);
    if (last && last.ref.id === id) last.to = to; else { const ref: BedRef = { kind: "bed", id, seconds: BED_SECONDS, seed: 1 + (seed % 3) }; beds.push({ from: at, to, ref, key: soundKey(ref), gainDb: 0 }); }
    const add = (frame: number, sfx: string, strength: number, gainDb: number, why: string) => { if (!known(sfx) || frame < 0 || frame >= total || hits.some((h) => Math.abs(h.frame - frame) < 8)) return; const ref: SfxRef = { kind: "sfx", id: sfx, strength, seed: 1 + ((seed + i) % 3) }; hits.push({ frame, ref, key: soundKey(ref), gainDb, why }); };
    const e = EFFECT[String(shot.sound)]; if (e) add(at + Math.round(LATE.test(String(shot.sound)) ? frames * 0.35 : 2), e[0], 0.6, -7, `shot ${i + 1}`);
    if (i && shot.place !== shots[i - 1].shot.place) add(at - 4, "whoosh", 0.4, -13, `into shot ${i + 1}`);
  });
  return { beds, hits, ...(plan.mood ? { mood: plan.mood } : {}) };
}
