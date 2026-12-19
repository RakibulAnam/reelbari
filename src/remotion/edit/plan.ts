import type { SceneTimeline } from "../schema";
import { hash32, rand } from "../stage/seed";
import type { ActorKey, CamKey, Shot, Staging } from "../stage/types";
import { readEdit, readStitch, type EditRead, type StitchVia } from "./contract";

/**
 * The edit solver (MASTER §1.9.1 A-1 and §1.9.2 A-2): how shots RELATE, worked out once per reel.
 *
 * REPLAY (link.kind "repeat"): the shot shows its source shot again, re-rendered from the source's own index, so the
 * stage draws it with the source's seedKey, layout, dressing, crowds and light: every layer the replay does not vary is
 * the very same picture (a pixel-identical replay is checked in scripts/check-edit.ts). Only the clock changes (slow
 * motion, a rewind, a freeze-frame) and, with `vary: ["cam"]`, the camera keys: the source is re-staged under the
 * replay's own camera, a real new framing in both stages, not a crop.
 * VARIANT ("what if he had caught it?"): the source moment re-run from its start with one group of fields swapped in
 * from the variant shot (actors and actions, props, camera), fitted into the variant's frames.
 * BRANCH: an alternate continuation from the END STATE of `of`. The branch is its own shot; it is drawn on a staging in
 * which whatever happened between `of` and the branch (ending A) has not happened, so a can knocked over in ending A
 * stands again in ending B.
 * STITCHED TAKES (bridge "stitch"): shots in one `run` are played as one continuous take: a single camera drift runs
 * across all of them at a constant speed, and every seam is hidden (a whip, something passing in front of the lens,
 * a push into the dark, a doorway, a push through) inside the frames the two shots already have.
 *
 * TIMING NEVER CHANGES: every shot keeps its own frames and audio. A reel with no link and no stitch gets an empty
 * plan and MainVideo draws it exactly as before.
 */

export type ShotEdit = EditRead & {
  index: number;
  /** frames of this shot and of the source */
  frames: number;
  srcFrames: number;
  /** the timeline the source (repeat, variant) or this shot (branch) is drawn from: the reel's own when nothing changes */
  tl: SceneTimeline;
  /** true when `tl` is the reel's own timeline (nothing was re-staged) */
  same: boolean;
  /** the shot a marker shows: rewound before the shot, or the other half of a split */
  other: number;
  otherFrames: number;
  /** frames the rewind marker takes at the head of the shot (0: none) */
  markerFrames: number;
};

export type SeamEdit = {
  run: string;
  via: StitchVia | null;
  /** frames of the seam played at the end of the shot before, and at the start of this one */
  outFrames: number;
  inFrames: number;
  /** the direction the take's camera drifts: 1 to the right (the world slides left), -1 the other way */
  dir: 1 | -1;
  /** a seeded number for the seam's own shape (which occluder passes) */
  pick: number;
};

export type RunEdit = {
  run: string;
  /** the run's shots, first and last index */
  first: number;
  last: number;
  /** frames from the run's start to this shot's start, and the run's whole length */
  offset: number;
  frames: number;
  dir: 1 | -1;
  /** how far the camera pushes in over the whole take (0.06 = 6%), and how far it slides (px) */
  push: number;
  pan: number;
};

export type EditPlan = {
  /** per shot: what its link asks (null: an ordinary shot) */
  shots: (ShotEdit | null)[];
  /** per shot: the stitched seam INTO it (null: none) */
  seams: (SeamEdit | null)[];
  /** per shot: the continuous take it is part of (null: none) */
  runs: (RunEdit | null)[];
  /** anything at all to do: false for every older reel */
  any: boolean;
};

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const EMPTY: EditPlan = { shots: [], seams: [], runs: [], any: false };
const nonEmpty = <T,>(v: T[] | undefined | null): v is T[] => Array.isArray(v) && v.length > 0;

/** the groups of shot fields `vary` names */
const GROUPS: Record<"cam" | "actors" | "props", (keyof Shot)[]> = {
  cam: ["cam"],
  actors: ["actors", "actions", "binds", "combat", "curves", "lines", "say", "crowds", "routine"],
  props: ["setKeys", "fx", "vfx", "paths", "events", "paints", "writes", "cloth", "shakes", "title"],
};

/**
 * The source shot re-staged with the linked shot's varied groups: its camera (vary cam), its actors and actions
 * (vary actors), its props and set changes (vary props). Everything else, its seedKey, id and set included, stays the
 * source's, so the seeded draws are the source's. Returns the source itself when nothing differs.
 */
export function composeShot(source: Shot, linked: Shot, read: Pick<EditRead, "kind" | "vary">): Shot {
  let vary = read.vary.filter((v): v is "cam" | "actors" | "props" => v !== "time");
  // a variant that names nothing varies whatever it wrote of the moment: its people and its props
  if (read.kind === "variant" && !vary.length) vary = ["actors", "props"];
  let out: Shot = source;
  for (const g of vary) {
    for (const k of GROUPS[g]) {
      const v = (linked as Record<string, unknown>)[k];
      const has = Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null;
      if (!has) continue;
      if (out === source) out = { ...source };
      (out as Record<string, unknown>)[k] = k === "actors" ? mergeActors(source.actors, v as Shot["actors"]) : v;
    }
  }
  // a replay shows what only a replay sees (K09: the palmed coin): a source actor seen only in the "replay" view is
  // drawn when the replay's camera films that view
  if (read.kind === "repeat" && Object.values(source.actors ?? {}).some((ks) => Array.isArray(ks) && ks.some((k: ActorKey) => Array.isArray(k?.visibleIn) && k.visibleIn.includes("replay")))) {
    const cam = (out.cam ?? []).map((k: CamKey) => (k && !k.view ? { ...k, view: "replay" } : k));
    out = { ...out, cam };
  }
  return out;
}

/**
 * The linked shot's people, made to stand on their own in the source's place. The validator writes a key only with
 * what changed since the shot before (a spot is left out when the person has not moved), so a variant's first key
 * may have no spot: it is filled from the source's first key for the same person, where they stood in the original.
 */
function mergeActors(source: Shot["actors"], linked: Shot["actors"]): Shot["actors"] {
  if (!linked || typeof linked !== "object") return linked;
  const out: Record<string, ActorKey[]> = {};
  for (const [who, keys] of Object.entries(linked)) {
    const first = Array.isArray(source?.[who]) ? source![who][0] : undefined;
    if (!Array.isArray(keys) || !keys.length || !first) { out[who] = keys; continue; }
    out[who] = [{ ...first, ...keys[0] } as ActorKey, ...keys.slice(1)];
  }
  return out;
}

/** A timeline whose staging has shot `index` replaced (the rest, scenes included, shared). */
function withShot(tl: SceneTimeline, staging: Staging, index: number, shot: Shot): SceneTimeline {
  const shots = staging.shots.slice();
  shots[index] = shot;
  return { ...tl, staging: { ...staging, shots } };
}

/**
 * A branch's staging: whatever happened in the same place between `of` and the branch is undone (its people's
 * moves, its actions and its set changes), so the branch continues from the end state of `of`. The shots
 * in between are only changed in this copy: they still play as written in the reel.
 */
function branchTimeline(tl: SceneTimeline, staging: Staging, src: number, index: number): SceneTimeline {
  if (src >= index - 1) return tl;
  const set = staging.shots[index]?.set ?? 0;
  let changed = false;
  const shots = staging.shots.map((sh, i) => {
    if (i <= src || i >= index || !sh || (sh.set ?? 0) !== set) return sh;
    if (!nonEmpty(sh.actions) && !nonEmpty(sh.setKeys) && !Object.keys(sh.actors ?? {}).length) return sh;
    changed = true;
    return { ...sh, actions: [], setKeys: [], actors: {} };
  });
  return changed ? { ...tl, staging: { ...staging, shots } } : tl;
}

/**
 * Plans every link and stitch of a reel. `sceneFrames` are the frames each shot plays (computeTimelineMeta).
 * Never throws: whatever cannot be read is left as an ordinary shot.
 */
export function planEdits(timeline: SceneTimeline, sceneFrames: readonly number[], fps: number): EditPlan {
  try {
    const staging = timeline.staging as Staging | undefined;
    const shots = Array.isArray(staging?.shots) ? staging!.shots : [];
    if (!staging || !shots.length) return EMPTY;
    const n = Math.min(shots.length, timeline.scenes.length);
    const F = (i: number) => Math.max(1, Math.round(sceneFrames[i] ?? 0));
    const f30 = (fps || 30);
    const out: EditPlan = { shots: Array(n).fill(null), seams: Array(n).fill(null), runs: Array(n).fill(null), any: false };

    // ── A-1: replays, variants and branches ──
    for (let i = 0; i < n; i++) {
      const read = readEdit(staging, i);
      if (!read || read.src >= n) continue;
      const src = read.src, frames = F(i);
      let tl = timeline;
      if (read.kind === "branch") tl = branchTimeline(timeline, staging, src, i);
      else {
        const composed = composeShot(shots[src], shots[i], read);
        if (composed !== shots[src]) tl = withShot(timeline, staging, src, composed);
      }
      // the marker's other shot: what is rewound away from (the shot just before), or the original beside the branch
      const other = read.marker === "split" ? (read.kind === "branch" && src + 1 < i ? src + 1 : src) : Math.max(0, i - 1);
      const markerFrames = read.marker === "rewind" && i > 0 ? Math.round(clamp(0.8 * f30, 6, Math.floor(frames * 0.3))) : 0;
      out.shots[i] = { ...read, index: i, frames, srcFrames: F(src), tl, same: tl === timeline, other, otherFrames: F(other), markerFrames };
      out.any = true;
    }

    // ── A-2: stitched takes ──
    const seed = typeof staging.seed === "number" && Number.isFinite(staging.seed) ? staging.seed : 0;
    let cur: { run: string; first: number; last: number } | null = null;
    const groups: { run: string; first: number; last: number }[] = [];
    for (let i = 1; i < n; i++) {
      const st = readStitch(staging, i);
      if (!st) { cur = null; continue; }
      const prevF = F(i - 1), curF = F(i);
      const side = Math.round(clamp(0.3 * f30, 3, Math.floor(Math.min(prevF, curF) * 0.4)));
      if (cur && cur.run === st.run && cur.last === i - 1) cur.last = i;
      else if (!groups.some((g) => g.last === i - 1)) { cur = { run: st.run, first: i - 1, last: i }; groups.push(cur); }
      else { cur = { run: st.run, first: i, last: i }; groups.push(cur); }
      const h = hash32(`${seed}|stitch|${st.run}`);
      out.seams[i] = { run: st.run, via: st.via, outFrames: st.via ? side : 0, inFrames: st.via ? side : 0, dir: rand(h, "dir") < 0.5 ? 1 : -1, pick: rand(h, `seam${i}`) };
      out.any = true;
    }
    for (const g of groups) {
      const h = hash32(`${seed}|stitch|${g.run}`);
      const dir: 1 | -1 = rand(h, "dir") < 0.5 ? 1 : -1;
      let total = 0;
      for (let i = g.first; i <= g.last; i++) total += F(i);
      let offset = 0;
      for (let i = g.first; i <= g.last; i++) {
        out.runs[i] = { run: g.run, first: g.first, last: g.last, offset, frames: total, dir, push: 0.05 + 0.05 * rand(h, "push"), pan: 30 + 30 * rand(h, "pan") };
        offset += F(i);
      }
    }
    return out.any ? out : EMPTY;
  } catch {
    return EMPTY;
  }
}

/** a source frame, kept whole where the clock is whole (a replay at speed 1 is the very same frames) */
const settle = (x: number, smooth: boolean) => (smooth ? Math.round(x * 100) / 100 : Math.round(x));

/**
 * The source frame a linked shot shows at its own frame `f` (repeat and variant), or null for a branch (it plays its
 * own frames) and for a marker's head frames. Closed form: it depends only on `f`.
 *  - plain / replay: the window from its start, fitted to the shot unless a speed is written
 *  - instant / slowmo: the END of the window (the moment that mattered), as much as the speed lets in
 *  - rewind: from the window's end backwards
 *  - freeze: a short lead-in that stops on `at`, then held
 *  - variant: the whole source, fitted to the shot (after any rewind marker)
 */
export function sourceFrame(e: ShotEdit, f: number): number | null {
  if (e.kind === "branch") return null;
  const last = Math.max(0, e.srcFrames - 1);
  if (e.kind === "variant") {
    const head = e.markerFrames, len = Math.max(1, e.frames - head);
    if (f < head) return null;
    const s = e.speed ?? e.srcFrames / len;
    return settle(clamp((f - head) * s, 0, last), s < 1);
  }
  const w0 = e.window[0] * e.srcFrames, w1 = Math.min(last, e.window[1] * e.srcFrames), span = Math.max(1, w1 - w0);
  switch (e.mode) {
    case "rewind": {
      const s = e.speed ?? span / Math.max(1, e.frames - 1);
      return settle(clamp(w1 - f * s, w0, w1), s < 1);
    }
    case "freeze": {
      const s = e.speed ?? 1, A = clamp(e.at * e.srcFrames, w0, w1);
      const lead = Math.round(e.frames * 0.4), start = Math.max(w0, A - lead * s);
      return settle(clamp(start + f * s, w0, A), s < 1);
    }
    case "instant": case "slowmo": {
      const s = e.speed ?? (e.mode === "slowmo" ? 0.4 : span / Math.max(1, e.frames));
      const used = e.frames * s, start = used < span ? w1 - used : w0;
      return settle(clamp(start + f * s, w0, w1), s < 1);
    }
    default: {
      const s = e.speed ?? (Math.abs(span + 1 - e.frames) <= 1 ? 1 : span / Math.max(1, e.frames - 1));
      return settle(clamp(w0 + f * s, w0, w1), s < 1);
    }
  }
}

/** Is a freeze-frame holding at `f` (the picture has stopped)? */
export function frozenAt(e: ShotEdit, f: number): boolean {
  if (e.kind !== "repeat" || e.mode !== "freeze") return false;
  return f >= Math.round(e.frames * 0.4);
}

/** The frame of `other` a marker shows at `f`: rewinding over the head frames, or keeping pace beside a split. Null: none. */
export function markerFrame(e: ShotEdit, f: number): number | null {
  const last = Math.max(0, e.otherFrames - 1);
  if (e.marker === "split") return Math.round(clamp((f / Math.max(1, e.frames - 1)) * last, 0, last));
  if (e.marker === "rewind" && f < e.markerFrames) {
    // the tape runs back, slowly at first and then fast, and stops on the frame the new version starts from
    const q = f / Math.max(1, e.markerFrames - 1);
    // back to the start of ending A, or (when the branch follows its source directly) half way into the source
    const to = e.kind === "branch" && e.other === e.src ? Math.round(last * 0.5) : 0;
    return Math.round(last - (last - to) * (q * q));
  }
  return null;
}

/** the camera drift of a continuous take at the run's frame g: a push in and a slide, at a constant speed */
export function runDrift(r: RunEdit, g: number): { scale: number; x: number } {
  const u = clamp(g / Math.max(1, r.frames), 0, 1);
  const scale = 1 + r.push * u;
  // the slide never shows the picture's edge: it is held inside what the push has gained
  const x = -r.dir * Math.min(r.pan * u, (scale - 1) * 540);
  return { scale, x };
}

/** The transition plans with stitched seams taken out: the edit layer draws those seams itself. */
export function withoutStitched<T>(plans: (T | null)[], edit: EditPlan): (T | null)[] {
  if (!edit.any) return plans;
  return plans.map((p, i) => (edit.seams[i] ? null : p));
}
