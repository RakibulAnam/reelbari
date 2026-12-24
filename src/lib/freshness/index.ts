import type { SceneTimeline } from "../../remotion/schema";
import { hash32 } from "../../remotion/stage/seed";
import type { Staging } from "../../remotion/stage/types";
import type { Brief } from "../studio/brief";
import type { Fingerprint } from "../studio/shots/cost";
import { palettesFor } from "../studio/palettes";
import { WINDOW } from "./data";
import { defaultStore, within, type LookStore } from "./memory";
import { applyPicks, pickVariation, type Verdict } from "./picker";
import { reelLook, shotLooks, type ReelLook } from "./signature";

/**
 * The freshness engine (MASTER §4, 08 §4.4): every page remembers its last 30 reels, and a new reel is steered away
 * from what that page showed recently, so a viewer scrolling one page never sees the same palette, light and
 * opening framing twice in a row. Continuity beats freshness: canon characters and linked shots are exempt, and a
 * new version of a reel keeps its look.
 *
 * Two ways in:
 *  - `planVariation` (pure picks, no writes): for a role that wants advice before it chooses (the Art Director's
 *    palette, the set designer's light);
 *  - `freshen` (the studio's one call at the end): judge the final staging, apply the live picks (light preset,
 *    opening framing), record the reel in the page memory, and return the staging and notes.
 * Neither ever throws or waits long: with no memory, a slow store or junk in it, the reel goes out unchanged.
 */

export type FreshInput = {
  timeline: SceneTimeline;
  staging: Staging;
  brief?: Brief;
  /** the notes so far; freshness adds its own after them */
  notes?: string[];
  /** a new version of a reel that was already made: judged and recorded, never re-rolled */
  reuse?: boolean;
  /** whose page (an account id); found from the signed-in session when left out, else "local" */
  page?: string;
  store?: LookStore;
  now?: Date;
  /** a new reel, whose camera is not planned yet: only the light is steered, `recent` says what the last reels used, and `keep` records this one once it is filmed */
  toFilm?: boolean;
  /** the most the memory may take to answer, per read or write (default 1500 ms) */
  timeoutMs?: number;
};
export type FreshResult = { staging: Staging; notes: string[]; look: ReelLook; verdict: Verdict | null; changed: boolean; page: string;
  /** with `toFilm`: this page's last three reels in this style, oldest first */ recent?: Fingerprint[];
  /** with `toFilm`: records the filmed reel; false when the memory could not be written */ keep?: (filmed: Staging, used: Pick<Fingerprint, "style" | "opening" | "ending" | "signatures" | "joke">) => Promise<boolean> };
/** how many of the page's last reels in the same style a new one is told apart from */
const PRINTS = 3;

/** the signed-in account, if this runs inside a request; never throws (scripts and render workers have none) */
async function currentPage(ms: number): Promise<string> {
  const find = (async () => {
    const { getCurrentSession } = await import("../session");
    const s = await getCurrentSession();
    return s?.user?.id ? String(s.user.id) : "local";
  })();
  return within(find, ms, "local");
}

/** the sets whose hour a shot already sets: the script or the director chose it, so freshness leaves it */
function lockedSets(staging: Staging): Set<number> {
  const out = new Set<number>();
  for (const sh of Array.isArray(staging?.shots) ? staging.shots : []) if (sh && sh.timeOfDay !== undefined) out.add(typeof sh.set === "number" ? sh.set : 0);
  return out;
}

/** judge a draft staging against a page memory and choose the variation; pure, nothing is written */
export function planVariation(timeline: SceneTimeline, staging: Staging, memory: ReelLook[], opts: { brief?: Brief; reuse?: boolean; now?: Date } = {}): { look: ReelLook; verdict: Verdict } {
  const look = reelLook(timeline, staging, opts.brief, opts.now);
  const shots = shotLooks(staging, opts.brief);
  const first = Array.isArray(staging?.shots) ? staging.shots[0] : undefined;
  const sm = first?.setMotion as Record<string, unknown> | undefined;
  let palettes: string[] = [];
  try { palettes = palettesFor(timeline.template).map((p) => p.id); } catch { palettes = []; }
  const verdict = pickVariation(look, memory, {
    families: (staging?.sets ?? []).map((p) => String(p?.light ?? "day")),
    lockedSets: lockedSets(staging), palettes, keep: !!opts.reuse, seed: hash32(look.key),
    hookShot: shots[0] ? { look: shots[0], cam: first?.cam?.[0], setMotion: !!(sm && typeof sm === "object" && Object.keys(sm).length) } : null,
  });
  return { look, verdict };
}

/** record a reel's look in its page memory (replacing an earlier version of the same reel) */
export async function recordReel(page: string, look: ReelLook, store: LookStore = defaultStore(), timeoutMs = 1500): Promise<boolean> {
  return within(store.save(page, look, WINDOW.memory).then(() => true), timeoutMs, false);
}

/** the studio's call: judge, apply the live picks, record. Returns the input unchanged on any failure. */
export async function freshen(inp: FreshInput): Promise<FreshResult> {
  const notes = [...(inp.notes ?? [])];
  const ms = inp.timeoutMs ?? 1500;
  let look: ReelLook | null = null;
  try {
    const store = inp.store ?? defaultStore();
    const page = inp.page ?? (await currentPage(ms));
    const memory = await within(store.load(page, WINDOW.memory), ms, [] as ReelLook[]);
    const plan = planVariation(inp.timeline, inp.staging, memory, { brief: inp.brief, reuse: inp.reuse, now: inp.now });
    look = plan.look;
    if (inp.toFilm) {
      const picks = { ...plan.verdict.picks, hook: null }, { staging, changed } = applyPicks(inp.staging, picks), repeats = plan.verdict.repeats.filter((r) => r.rule !== "hook in 10");
      for (const r of repeats) notes.push(`freshness: ${r.note}`);
      const recent = memory.filter((m) => m.key !== plan.look.key && m.print?.style === inp.timeline.template).slice(0, PRINTS).map((m) => m.print!).reverse();
      const keep: FreshResult["keep"] = async (filmed, used) => { try { const l = reelLook(inp.timeline, filmed, inp.brief, inp.now); return await recordReel(page, { ...l, print: { ...used, palette: l.palette, place: l.places[0] ?? "" } }, store, ms); } catch { return false; } };
      return { staging, notes, look: plan.look, verdict: { ...plan.verdict, picks, repeats }, changed, page, recent, keep };
    }
    const { staging, changed } = applyPicks(inp.staging, plan.verdict.picks);
    // what is recorded is what goes out: the look after the re-rolls
    const final = changed ? reelLook(inp.timeline, staging, inp.brief, inp.now) : plan.look;
    const saved = await recordReel(page, final, store, ms);
    for (const r of plan.verdict.repeats) notes.push(`freshness: ${r.note}`);
    if (!saved) notes.push("freshness: the page memory could not be written; this reel is not remembered");
    if (plan.verdict.repeats.length) console.info(`[freshness] ${page}/${final.key}: ${plan.verdict.repeats.length} repeat(s) against ${memory.length} recent reel(s), re-rolled ${plan.verdict.levers.join(", ") || "nothing"}`);
    return { staging, notes, look: final, verdict: plan.verdict, changed, page };
  } catch (err) {
    console.warn(`[freshness] skipped: ${err instanceof Error ? err.message : err}`);
    let fallback: ReelLook;
    try { fallback = look ?? reelLook(inp.timeline, inp.staging, inp.brief, inp.now); }
    catch { fallback = { v: 1, key: "unknown", at: new Date().toISOString(), style: "", format: "", genre: "", register: "comic", intensity: 1, preset: "", horror: false, palette: "house", places: [], lights: [], triples: [], hook: null, camera: [], props: [], layout: [], cast: [] }; }
    return { staging: inp.staging, notes, look: fallback, verdict: null, changed: false, page: inp.page ?? "local" };
  }
}

export { EXTRA_PALETTES, LIGHT_PRESETS, REROLL_ORDER, WEIGHTS, WINDOW, lightById, lightPresetOf } from "./data";
export { fileStore, memoryStore, supabaseStore, defaultStore, type LookStore } from "./memory";
export { applyPicks, lookDistance, pickVariation, type Picks, type Verdict } from "./picker";
export { reelKey, reelLook, shotLooks, type ReelLook, type ShotLook } from "./signature";
