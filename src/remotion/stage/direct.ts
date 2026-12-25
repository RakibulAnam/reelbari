import { plainOf } from "../late";
import type { SceneTimeline } from "../schema";
import { cleanStaging } from "./contract";
import { withLenses } from "./plainlens";
import type { Staging } from "./types";
import { cleanStagingV1 } from "./v1clean";

/** What a reel is played from: its own staging, made safe. The way from a director's words to a staging is fromdirection.ts; a page never loads it (parts.ts). */
/** the plain staging of a timeline nobody directed (plainstaging.ts); a page has to have loaded it: loadParts(["plain"]) */
export function plainStaging(t: SceneTimeline): Staging { const m = plainOf(); if (!m) throw new Error("the plain staging is not loaded: await loadParts first"); return m.plainStaging(t); }
const stagedCache = new WeakMap<object, SceneTimeline>(), read = new WeakMap<object, { st: Staging | undefined }>();
/** its own staging with the v1 fields made safe to play (a bad AI staging or a client edit must not crash every frame); none: it needs a plain one */
export function ownStaging(t: SceneTimeline): Staging | undefined {
  let q = read.get(t); if (!q) { const st = t.staging === undefined ? undefined : cleanStagingV1<Staging>(t.staging); read.set(t, (q = { st: st?.sets?.length && st.shots?.length === t.scenes.length ? st : undefined })); }
  return q.st;
}
/** The timeline with a staging: its own, or a plain one. */
export function ensureStaging(t: SceneTimeline): SceneTimeline {
  let out = stagedCache.get(t);
  if (out) return out;
  const st = ownStaging(t);
  if (st) {
    // a stored staging's v2 fields are checked again before they are played; one without any is left untouched
    const clean = cleanStaging(st, t.characters).staging;
    out = withLenses(clean === t.staging ? t : { ...t, staging: clean });
    stagedCache.set(t, out);
    return out;
  }
  // (nobody planned a camera for it: every key gets the plain set-up of its words, plainlens.ts)
  if (!plainOf()) return t; // (a page that is still loading: MainVideo asks again when it is here)
  out = withLenses({ ...t, staging: plainStaging(t) }); stagedCache.set(t, out); return out;
}
