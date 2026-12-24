import type { SceneTimeline } from "../../../remotion/schema";
import type { Shot } from "../../../remotion/stage/types";
import type { DirectorProfile, Moment, Tick } from "../../looks/direction/types";
import { isStrict } from "./moments";
import { isEmpty } from "./setups";

/** the times of one scene that a cut may sit on, in seconds of the scene. The same for the plan and for a reel whose voices changed its length */
export type Clock = { sec: number; fps: number; words: number[]; acts: number[]; ticks: Tick[]; /** the style's own ticks: nothing else counts */ own: boolean; /** seconds from the start of a word to his cut: before it, on it, or when it has been said */ after: number };

/** when each word starts: as recorded, or as it will be about */
export function wordStarts(sc: SceneTimeline["scenes"][number], sec: number): number[] {
  const said = sc.words?.filter((w) => Number.isFinite(w.start)); if (said?.length) return said.map((w) => w.start);
  const n = sc.voiceover.trim().split(/\s+/).filter(Boolean), long = Math.min(Math.max(0.6, sec - 0.5), Math.max(1, n.length * 0.42)), all = n.reduce((a, w) => a + w.length + 2, 0); let at = 0;
  return n.map((w) => { const s = 0.08 + (long * at) / all; at += w.length + 2; return s; });
}
/** where this director may cut when his style has no ticks of its own: on a word, a movement that has begun, a pose that is done, a blow, a beat */
export function ticksOf(p: DirectorProfile, sc: SceneTimeline["scenes"][number], sh: Shot, sec: number, from: number): Tick[] {
  const out: Tick[] = [], add = (s: number, kind: Tick["kind"], strong = false) => { if (s > 0.2 && s < sec - 0.2) out.push({ t: s / sec, kind, strong }); };
  const words = wordStarts(sc, sec), text = sc.voiceover.trim().split(/\s+/), keys = Object.values(sh.actors ?? {}).flat().filter((k) => k.t > 0.02), steps = sh.steps ?? [], acts = sh.actions ?? [];
  switch (p.cutOn) {
    case "beat": { const b = 0.5; for (let k = Math.ceil((from + 0.2) / b); k * b < from + sec - 0.2; k++) add(k * b - from, "beat", k % 4 === 0); break; }
    case "word": words.forEach((w, k) => add(w - 0.06, "word", /[.!?।,]$/.test(text[k - 1] ?? ""))); break;
    // the needle and the pen stop between two words, not on one
    case "stroke": words.forEach((w, k) => { if (k % 2) add(w + 0.16, "stroke", /[.!?।,]$/.test(text[k] ?? "")); }); break;
    case "movement": for (const k of keys) add(k.t * sec + 0.1, "pose", !!k.walk); for (const s of steps) add(s.t * sec + 0.1, "pose"); words.forEach((w, k) => { if (/[.!?।,]$/.test(text[k - 1] ?? "")) add(w - 0.13, "word", true); }); break;
    case "pose": for (const k of keys) add(k.t * sec + 0.4, "pose"); for (const s of steps) add((s.t + s.d) * sec + 0.13, "pose", true); words.forEach((w, k) => { if (/[.!?।,]$/.test(text[k - 1] ?? "")) add(w + 0.13, "word"); }); break;
    case "hit": for (const a of acts) add(a.t * sec - 0.5, "hit", true); for (const s of sh.shakes ?? []) add(s * sec + 0.5, "hit", true); words.forEach((w, k) => { if (k) add(w - 0.03, "word", /[.!?।]$/.test(text[k - 1] ?? "")); }); break;
    case "light": for (const l of sh.lights ?? []) add(l.t * sec, "light", true); for (const v of sh.vfx ?? []) add(v.t * sec, "light", true); words.forEach((w, k) => { if (/[.!?।,]$/.test(text[k] ?? "")) add(w + 0.45, "light"); }); break;
  }
  return out.sort((a, b) => a.t - b.t);
}

export const AFTER: Record<DirectorProfile["cutOn"], number> = { word: -0.06, hit: -0.03, beat: 0, stroke: 0.16, movement: -0.13, pose: 0.13, light: 0.3 };
/** seconds before the act of a cue at which its shot begins, and how long after it the shot still stands */
export const LEAD = 0.45, TAIL = 0.55;
const floorOf = (m: Moment) => (m.heat === 3 ? 0.6 : isStrict(m) ? 0.7 : 0.8);

/**
 * When each part of a scene starts, in seconds, on whole frames. It reads only what does not change afterwards (the
 * planned share or the word or act of the cue, and the clock), so the same reel always gives the same cuts and doing it
 * twice is doing it once. A part there is no room for is skipped, and comes back as soon as there is room.
 */
export function cutTimes(cells: readonly Moment[], c: Clock): { at: number; skip: boolean }[] {
  const { sec, fps } = c, base = cells.map((m, k) => {
    if (!k) return 0; const q = m.cue; const s = q?.act !== undefined && c.acts[q.act] !== undefined ? c.acts[q.act] - LEAD : q?.word !== undefined && c.words[q.word] !== undefined ? c.words[q.word] + c.after : m.t0 * sec;
    // onto the nearest place where he may cut; a shot that must hold something whole rather begins early than late
    const far = c.own ? 0.5 : 0.16, lo = s - (isEmpty(m.by) ? 0.06 : far) /* nobody is gone longer than was thought */, hi = isStrict(m) ? s + 0.05 : s + far; let best = Infinity, at = s;
    for (const t of c.ticks) { const x = t.t * sec; if (x < lo || x > hi) continue; const e = Math.abs(x - s) - (t.strong ? 0.1 : 0); if (e < best) { best = e; at = x; } }
    return at;
  });
  const end = (m: Moment) => (m.cue?.act !== undefined && c.acts[m.cue.act] !== undefined && isStrict(m) ? c.acts[m.cue.act] + TAIL : 0), out = cells.map((_, k) => ({ at: base[k], skip: false })), live: number[] = [0]; out[0].at = 0;
  for (let k = 1; k < cells.length; k++) {
    const m = cells[k], strict = isStrict(m);
    let p = live.at(-1)!;
    // what must be whole begins in time: a weak part before it that is left too short makes way
    if (strict) while (live.length > 1 && !isStrict(cells[p]) && base[k] - out[p].at < floorOf(cells[p]) - 0.1) { out[p].skip = true; live.pop(); p = live.at(-1)!; }
    let s = Math.max(base[k], out[p].at + floorOf(cells[p]), end(cells[p]));
    const later = cells.findIndex((x, j) => j > k && isStrict(x)), wall = later > 0 ? base[later] : sec;
    if (s + floorOf(m) > wall + 0.12) { if (strict || later < 0 && m.must) { const back = Math.max(out[p].at + 0.5, end(cells[p]) - 0.15, wall - floorOf(m)); if (back + 0.45 > wall) { out[k].skip = true; continue; } s = back; } else { out[k].skip = true; continue; } }
    out[k].at = s; live.push(k);
  }
  for (const q of out) q.at = Math.round(q.at * fps) / fps;
  // a part that is left out stands where the next one begins, so a reader that does not know `skip` shows it for no time
  for (let k = cells.length - 1; k >= 0; k--) if (out[k].skip) { const n = out.findIndex((q, j) => j > k && !q.skip); out[k].at = n < 0 ? sec : out[n].at; }
  return out;
}
