import type { SceneTimeline } from "../../../remotion/schema";
import type { Staging } from "../../../remotion/stage/types";
import { computeTimelineMeta } from "../../../remotion/meta";
import { transitionInto } from "../../../remotion/transitions/plan";
import { clockOf } from "../recut";
import type { Look, Rec, Seen, Told } from "../types";
import { aboutOf, fled, lives, notWhole, shows, staged, startsOf, subjectsOf, walled } from "./subjects";

/**
 * THE FIVE RULES OF A PICTURE, measured on a finished film (npm run check:shown): no wall fills it, each sentence shows whoever or whatever it is
 * about for most of its time, none stands empty for longer than a glance, the last one holds its subject whole, and none between two shots is blank.
 */
export type Shown = { sec: number; /** seconds one solid fills the picture */ wall: number; walls: string[]; /** sentences about somebody or something */ said: number; /** of those: there, and not seen for most of it */ missed: string[]; /** of those: not on the stage at all while it is said; no camera cures that */ away: string[]; /** seconds of pictures with nobody and nothing told in them for longer than a glance */ empty: number; empties: string[]; /** the same where the stage itself has nobody */ bare: number; last: string | null; /** joins that cover more of the picture than they may */ blank: string[] };
const MOST = 0.5, GLANCE = 1.2, STEP = 0.25;

export function shownIn(told: Told, rec: Rec, t: SceneTimeline, seen: Seen, /** how much of the picture a join covers at its fullest, by its name */ covers?: (id: string, style: string) => number): Shown {
  const C = clockOf(t, rec), starts = startsOf(t, rec, seen), subs = subjectsOf(told, rec, t, starts), things = Object.keys(rec.things).filter((x) => rec.things[x] !== "gone"), out: Shown = { sec: seen.sec, wall: 0, walls: [], said: subs.length, missed: [], away: [], empty: 0, empties: [], bare: 0, last: null, blank: [] };
  const there = (l: Look) => staged(t, l.scene, (l.t - starts[l.scene]) / C.sec(l.scene)), at = (l: Look) => l.t.toFixed(1), runs = (pick: (l: Look) => boolean): Look[][] => { const all: Look[][] = []; let run: Look[] = []; for (const l of seen.looks) { if (pick(l)) run.push(l); else if (run.length) { all.push(run); run = []; } } if (run.length) all.push(run); return all; };
  for (const r of runs(walled)) { out.wall += r.length * STEP; out.walls.push(`${at(r[0])}-${at(r[r.length - 1])} ${r[0].flat!.id}`); }
  for (const q of subs) {
    const l = seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01); if (!l.length) continue; const v = l.map((x) => shows(x, q.ids)), here = l.filter((x, i) => v[i] !== undefined || q.ids.some((w) => there(x).includes(w)));
    if (here.length < l.length * MOST) out.away.push(`sentence ${q.s}: ${q.ids[0]}`); else if (v.filter(Boolean).length < l.length * MOST) out.missed.push(`sentence ${q.s}: ${q.ids[0]} ${v.filter(Boolean).length}/${l.length}`);
  }
  for (const q of fled(told, rec, t)) out.missed.push(`sentence ${q.s}: ${q.who} hides in ${q.piece} and walks out of the picture instead`);
  // (a sentence with nobody and nothing of the story in it is about the place; a thing counts while it is told, not because it lies there)
  const span = (n: number, scene: number): [number, number] => [0, 0.999].map((k) => { const q = C.at({ s: n, k }); return starts[scene] + q.u * C.sec(scene); }) as [number, number], now = (l: Look) => { const all = rec.sentences.filter((q) => q.scene === l.scene); return all.findLast((q) => span(q.n, q.scene)[0] <= l.t + 0.01) ?? all[0]; };
  const about = aboutOf(told, rec, subs);
  const dead = (l: Look) => { const q = about.get(now(l)?.n ?? 0); return !lives(l, q?.things ?? things) && !q?.place; };
  for (const r of runs(dead)) if (r.length * STEP > GLANCE) { const none = r.filter((l) => there(l).some((w) => !things.includes(w)) || l.bodies.some((b) => !b.thing) || l.mobs?.length).length < r.length / 2; if (none) out.bare += r.length * STEP; else out.empty += r.length * STEP; out.empties.push(`${at(r[0])}-${at(r[r.length - 1])}${none ? " nobody on the stage" : ""}`); }
  out.last = notWhole(told, rec, t, seen, subs)?.why ?? null;
  if (covers) { const m = computeTimelineMeta(t, null); let from = 0; t.scenes.forEach((_, i) => { const p = transitionInto(t.staging as Staging, i, t.fps || 30, m.sceneFrames, t.template); if (p && covers(p.join.id, p.join.style) > COVER) out.blank.push(`${(from / (t.fps || 30)).toFixed(1)} ${p.join.id}`); from += m.sceneFrames[i] ?? 0; }); }
  return out;
}
/** at its fullest a join leaves this much of a picture free: what goes by or closes is never the picture */
export const COVER = 0.72;
