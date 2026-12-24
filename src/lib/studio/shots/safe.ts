import type { SceneTimeline } from "../../../remotion/schema";
import type { Staging } from "../../../remotion/stage/types";
import type { Moment } from "../../looks/direction/types";
import type { Ledger } from "../ledger";

type Raw = Record<string, unknown>;
const obj = (v: unknown): v is Raw => !!v && typeof v === "object" && !Array.isArray(v);
const raw = (v: unknown): Raw => (obj(v) ? v : {});
const objs = (v: unknown): Raw[] => (Array.isArray(v) ? v.filter(obj) : []);
const num = (v: unknown, d: number): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
const text = (v: unknown): string => (typeof v === "string" ? v : "");
const names = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
/** a list of things with a time: whatever has none is left out */
const timed = (v: unknown): Raw[] => objs(v).filter((k) => Number.isFinite(k.t));
const named = (v: unknown): Raw[] => objs(v).filter((x) => typeof x.id === "string");

const ride = (v: unknown): Raw | undefined => (obj(v) && typeof v.carrier === "string" ? { ...v, riders: names(v.riders), through: names(v.through), with: objs(v.with).flatMap((w) => ride(w) ?? []) } : undefined);
const shot = (v: unknown): Raw => {
  const s = raw(v), c = raw(s.combat), cam = timed(s.cam);
  return { ...s, set: num(s.set, 0), actors: Object.fromEntries(Object.entries(raw(s.actors)).map(([who, k]) => [who, timed(k)]).filter(([, k]) => (k as Raw[]).length)), props: objs(s.props), cam: cam.length ? cam : [{ t: 0, size: "wide" }],
    actions: timed(s.actions), steps: timed(s.steps).map((x) => ({ ...x, d: num(x.d, 0.2), target: typeof x.target === "string" ? x.target : undefined })), lays: objs(s.lays), lights: timed(s.lights), vfx: timed(s.vfx), crowds: objs(s.crowds), shakes: Array.isArray(s.shakes) ? s.shakes.filter(Number.isFinite) : [],
    say: text(s.say) || undefined, travel: ride(s.travel), combat: Array.isArray(c.fighters) && Number.isFinite(c.t) && Number.isFinite(c.d) ? { ...c, fighters: names(c.fighters) } : undefined };
};

/**
 * The same reel with everything the planner reads in its right shape: what is broken is left out, a scene without a
 * length lasts four seconds. Only for a reel that could not be planned as it came; one shot for every scene.
 */
export function mendedReel(t0: unknown, staging0: unknown): { t: SceneTimeline; staging: Staging } {
  const t = raw(t0), st = raw(staging0), brief = raw(t.brief), scenes = Array.isArray(t.scenes) ? t.scenes : [], n = Math.min(scenes.length, Array.isArray(st.shots) ? st.shots.length : 0), sets = Array.isArray(st.sets) ? st.sets : [];
  const staging = { ...st, tone: obj(st.tone) ? st.tone : undefined, sets: (sets.length ? sets : [{}]).map((s) => ({ place: "room", ...raw(s), pieces: objs(raw(s).pieces) })), shots: (n ? (st.shots as unknown[]).slice(0, n) : []).map(shot) };
  const out = { ...t, fps: num(t.fps, 30) || 30, characters: named(t.characters), things: named(t.things), script: obj(t.script) ? { ...t.script, genres: names(t.script.genres) } : undefined, brief: { ...brief, scenes: (Array.isArray(brief.scenes) ? brief.scenes : []).map(raw) }, staging,
    scenes: scenes.slice(0, n).map((s, i) => { const x = raw(s); return { ...x, id: text(x.id) || `s${i + 1}`, voiceover: text(x.voiceover), shot: text(x.shot), durationSec: Math.max(1, num(x.durationSec, 4)), audioDurationSec: Number.isFinite(x.audioDurationSec) ? x.audioDurationSec : undefined, words: objs(x.words), acts: objs(x.acts), reacts: objs(x.reacts), place: obj(x.place) ? x.place : undefined }; }) };
  return { t: out as unknown as SceneTimeline, staging: staging as unknown as Staging };
}
export const mendedLedger = (l: unknown): Ledger => { const s = raw(l).scenes; return { ...raw(l), scenes: (Array.isArray(s) ? s : []).map((x) => ({ ...raw(x), events: objs(raw(x).events) })) } as unknown as Ledger; };
export const mendedHints = (h: unknown): Moment[] => objs(h).filter((x) => Number.isFinite(x.scene) && Number.isFinite(x.t0) && Number.isFinite(x.t1) && typeof x.purpose === "string").map((x) => ({ ...x, frame: Array.isArray(x.frame) ? names(x.frame) : undefined })) as unknown as Moment[];
export const why = (e: unknown): string => (e instanceof Error ? e.message : String(e)).slice(0, 160);
