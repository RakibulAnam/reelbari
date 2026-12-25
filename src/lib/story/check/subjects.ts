import type { SceneTimeline } from "../../../remotion/schema";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import { isMob, teamOf } from "../stage/spots";
import type { EyeSays } from "./eye";
import { picOf } from "./eye";
import { newsOf } from "../../studio/shots/feels";
import type { Fault, Look, Rec, Seen, Told } from "../types";

/**
 * WHAT A SENTENCE IS ABOUT IS IN THE PICTURE WHILE IT IS SAID. Whoever does the deed, or the thing it is about, is seen for the greater
 * part of the sentence, not hidden and large enough; and no picture stands with nobody and nothing of the story in it. Asked of the
 * record and of the frames as they are drawn (measure.ts). Where it does not hold, the sentence gets another picture: wide and with air first.
 */
export type Subject = { s: number; scene: number; /** seconds of the reel */ a: number; b: number; /** any of these is right */ ids: string[]; thing: boolean; /** a feeling is the news: the face has to be read */ face?: true; /** a stretch with nobody in it */ empty?: true };
/** the picture's share it needs (a phone is 6.5 cm wide), and how much of the sentence it is seen */
const LARGE = 0.14, HALF = 0.45, EMPTY = 0.7, GAP = 1.5, /** a face is read on a body this high, for so many looks running (four a second) */ READ = 0.27, RUN = 3;
const LOOKS: ReadonlySet<string> = new Set(["look", "search", "point", "follow"]);

/** where each scene begins in the finished film: at its first look, which is an eighth of a second in */
const startsOf = (t: SceneTimeline, rec: Rec, seen: Seen): number[] => { const C = clockOf(t, rec); let a = 0; return t.scenes.map((_, i) => { const l = seen.looks.find((x) => x.scene === i), s = l ? l.t - 0.13 : a; a = s + C.sec(i); return s; }); };

export function subjectsOf(told: Told, rec: Rec, t: SceneTimeline, starts: readonly number[]): Subject[] {
  const C = clockOf(t, rec), when = (s: number, k: number) => { const q = C.at({ s, k }); return starts[q.scene] + q.u * C.sec(q.scene); }, cast = new Set(rec.cast.map((c) => c.id)), all = (id: string): string[] => (isMob(id, rec) ? [] : teamOf(id, rec) ?? [id]);
  return rec.sentences.flatMap((s): Subject[] => {
    const deeds = told.deeds.filter((d) => d.at.s === s.n && !d.made), d = deeds.find((x) => x.key) ?? deeds[0], place = rec.beats.find((b) => b.s === s.n)?.place, here = (id: string) => { const v = nowOf(told.is[id], { s: s.n, k: 0.6 }); return !!v && v.pose !== "gone" && v.place === place; };
    let id: string | undefined;
    if (s.says) id = s.says; else if (d) id = LOOKS.has(d.do) && d.to && d.to !== d.who && (cast.has(d.to) ? here(d.to) : rec.things[d.to] !== undefined) ? d.to : d.who;
    else {
      // nobody does anything in it: what the camera was told it names, whoever begins to feel something, or whoever is somewhere else or otherwise from now on
      const must = told.see.find((m) => m.s === s.n && !m.says && (m.who.length || m.things?.length)), said = s.text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u), named = [...rec.cast.map((c) => c.id).filter(here), ...Object.keys(rec.things).filter((x) => rec.things[x] !== "gone")].find((x) => said.includes(x.split("-").pop()!));
      id = named ?? Object.keys(rec.beats.find((b) => b.s === s.n)?.feel ?? {}).find(here) ?? Object.keys(told.is).find((w) => here(w) && told.is[w].some((q) => q.a.s === s.n && s.n > 1)) ?? Object.keys(told.lies).find((x) => told.lies[x].some((q) => q.a.s === s.n)) ?? must?.who[0] ?? must?.things?.[0];
    }
    if (!id) return []; const ids = cast.has(id) ? all(id) : [id], a = when(s.n, 0); return ids.length ? [{ s: s.n, scene: s.scene, a, b: Math.max(a + 0.3, when(s.n, 0.999)), ids, thing: !cast.has(id) }] : [];
  });
}

const part = (b: readonly number[]) => { const w = Math.max(0, Math.min(1, b[2]) - Math.max(0, b[0])), h = Math.max(0, Math.min(1, b[3]) - Math.max(0, b[1])); return { big: Math.max(w, h), in: (w * h) / Math.max(1e-6, (b[2] - b[0]) * (b[3] - b[1])) }; };
/** is it in this picture so that a viewer sees it; undefined: it is not on the stage at all, which no camera can cure */
function shows(l: Look, ids: readonly string[]): boolean | undefined {
  let on = false; for (const id of ids) {
    const b = l.bodies.find((x) => x.who === id); if (b) { on = true; const p = part(b.box); if (p.big >= LARGE && (b.inside >= 0.45 || p.big > 0.45 && b.inside > 0.05) && (b.clear ?? 1) >= 0.5) return true; continue; }
    const q = picOf(l, id); if (q) { on = true; const p = part(q.box); if (p.big >= LARGE && (p.in >= 0.62 || p.big > 0.45) && q.clear >= 0.5) return true; }
  } return on ? false : undefined;
}
/** their face can be read in it */
const reads = (l: Look, who: string): boolean => { const b = l.bodies.find((x) => x.who === who); if (!b?.head || !b.face || (b.clear ?? 1) < 0.5) return false; const [x, y, r] = b.head, ry = r * (1080 / 1920); return x - r * 0.8 > 0 && x + r * 0.8 < 1 && y - ry > 0 && y + ry < 1 && Math.max(b.box[3] - b.box[1], (b.box[2] - b.box[0]) * 0.8 * (1080 / 1920)) >= READ; };
/** somebody or something of the story is in it */
const lives = (l: Look, things: readonly string[]): boolean => l.bodies.some((b) => { const p = part(b.box); return p.big > 0.07 && (b.inside > 0.3 || p.big > 0.45) && (b.clear ?? 1) >= 0.3; }) || things.some((id) => { const q = picOf(l, id); if (!q) return false; const p = part(q.box); return p.big > 0.07 && p.in > 0.3 && q.clear >= 0.3; });
/** the sentences that are about somebody or something */
export const subjectsIn = (told: Told, rec: Rec, t: SceneTimeline, seen: Seen): Subject[] => subjectsOf(told, rec, t, startsOf(t, rec, seen));
/** who the staging has there at a second of a scene: whoever the lens leaves out is there all the same */
const staged = (t: SceneTimeline, scene: number, u: number): string[] => { const sh = (t.staging as Staging).shots[scene] as { actors?: Record<string, { t: number; at?: string }[]>; lays?: { thing: string; t: number; at?: string | null }[] } | undefined; return [...Object.entries(sh?.actors ?? {}).filter(([, l]) => { const k = l.filter((x) => x.at && x.t <= u + 1e-6).at(-1); return !!k && !/^off/.test(k.at!); }).map(([w]) => w), ...[...new Set((sh?.lays ?? []).map((l) => l.thing))].filter((x) => !!sh!.lays!.filter((l) => l.thing === x && l.t <= u + 1e-6).at(-1)?.at)]; };
/** what is not seen: a sentence whose subject is there and is not shown, and every stretch of a picture with nobody in it */
export function unseen(told: Told, rec: Rec, t: SceneTimeline, seen: Seen): Subject[] {
  const C = clockOf(t, rec), starts = startsOf(t, rec, seen), there = (l: Look, ids: readonly string[]) => { const w = staged(t, l.scene, (l.t - starts[l.scene]) / C.sec(l.scene)); return ids.some((x) => w.includes(x)); }, subs = subjectsOf(told, rec, t, starts), out: Subject[] = [], things = Object.keys(rec.things).filter((x) => rec.things[x] !== "gone");
  for (const q of subs) { const l = seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01), v = l.map((x) => shows(x, q.ids) ?? (there(x, q.ids) ? false : undefined)); if (!l.length || v.filter((x) => x !== undefined).length < l.length * HALF) continue; if (v.filter(Boolean).length < Math.max(1, Math.min(l.length * HALF, 3.4))) { out.push(q); continue; }
    // seen before and after, and in between something else for so long that nobody knows any more who it is about: nobody and nothing of this sentence is in it
    const mine = [...new Set([...q.ids, ...told.deeds.filter((d) => d.at.s === q.s).flatMap((d) => [d.who, d.to ?? "", d.with ?? ""])])].filter((w) => rec.things[w] !== undefined || rec.cast.some((c) => c.id === w)); let run: Look[] = []; const gap = () => { const f = run[0], z = run.at(-1); if (f && z && z.t - f.t + 0.25 > GAP && there(f, q.ids)) out.push({ ...q, a: f.t - 0.13, b: z.t + 0.13 }); run = []; };
    for (const x of l) if (mine.some((w) => shows(x, [w]))) gap(); else run.push(x); gap(); }
  for (const n of newsOf(t, t.staging as Staging, t.scenes.map((_, i) => C.sec(i)))) for (const who of n.who) { const a = starts[n.scene] + n.on, b = Math.min(starts[n.scene] + n.until, a + (n.on < 0.6 ? 3 : 2.2)), l = seen.looks.filter((x) => x.scene === n.scene && x.t >= a - 0.01 && x.t <= b + 0.01); if (l.length < 2 || !l.some((x) => x.bodies.some((q) => q.who === who))) continue; let most = 0, now = 0; for (const x of l) { now = reads(x, who) ? now + 1 : 0; most = Math.max(most, now); } if (most < Math.min(RUN, l.length)) out.push({ s: rec.sentences.find((q) => q.scene === n.scene)?.n ?? 0, scene: n.scene, a, b: Math.max(b, a + 1.1), ids: [who], thing: false, face: true }); }
  let run: Look[] = []; const flush = () => { const f = run[0], z = run.at(-1); if (f && z && z.t - f.t + 0.25 > EMPTY) { const by = subs.find((q) => q.b > f.t && q.a < z.t + 0.25), ids = (by?.ids ?? []).filter((w) => f.bodies.some((b) => b.who === w) || z.bodies.some((b) => b.who === w)), some = ids.length ? ids : [...new Set([...run.flatMap((x) => x.bodies.filter((b) => !b.thing).map((b) => b.who)), ...staged(t, f.scene, (f.t - starts[f.scene]) / C.sec(f.scene))])].slice(0, 2); if (some.length && !out.some((q) => !q.face && q.scene === f.scene && q.a < z.t && q.b > f.t)) out.push({ s: by?.s ?? 0, scene: f.scene, a: f.t - 0.13, b: z.t + 0.13, ids: some, thing: false, empty: true }); } run = []; };
  for (const l of seen.looks) { if (run.length && run[0].scene !== l.scene) flush(); if (lives(l, things)) flush(); else run.push(l); } flush(); return out;
}

type Cam = Shot["cam"][number];
type Way = { share: number; yaw?: number; pitch?: number; /** with whoever the picture was about before */ too?: true; /** only this part of the sentence, 0..1 */ part?: readonly [number, number] };
/** wide and with air first; then from the side for what is covered, then nearer. A thing by itself is asked for by its own height */
const BODY: readonly Way[] = [{ share: 0.42, too: true }, { share: 0.48 }, { share: 0.46, yaw: 35 }, { share: 0.46, yaw: -35 }, { share: 0.46, pitch: 14 }, { share: 0.48, part: [0, 0.6] }, { share: 0.48, part: [0.4, 1] }, { share: 0.62 }];
const THING: readonly Way[] = [{ share: 0.24 }, { share: 0.24, yaw: 35 }, { share: 0.24, yaw: -35 }, { share: 0.36 }, { share: 0.24, pitch: 16 }, { share: 0.3, part: [0, 0.6] }, { share: 0.3, part: [0.4, 1] }, { share: 0.16 }];
const FACE: readonly Way[] = [{ share: 0.44, too: true }, { share: 0.5 }, { share: 0.5, yaw: 30 }, { share: 0.5, yaw: -30 }, { share: 0.56, yaw: 0, part: [0, 0.45] }, { share: 0.56, yaw: 0, part: [0.5, 1] }, { share: 0.62 }, /* (while somebody else speaks: a short look at them, before or after the greater part of the line) */ { share: 0.56, yaw: 0, part: [0.64, 1] }, { share: 0.56, yaw: 0, part: [0, 0.3] }];
/** the shot with one steady picture of it from `a` to `b`, seconds of the scene; whatever ran before and after goes on */
function pictureOf(sh: Shot, sec: number, a0: number, b0: number, ids: readonly string[], way: Way, q0?: boolean, goes = false): Shot | null {
  const long = b0 - a0, p = way.part ?? [0, 1], a = Math.max(0, a0 + long * p[0]), b = Math.min(sec, Math.max(a0 + long * p[1], a + 1.1)), cam = sh.cam.filter((k) => !k.lens?.skip), n = cam.findLastIndex((k) => k.t * sec <= a + 0.02), was = cam[Math.max(0, n)]; if (!was?.lens) return null;
  const start = a - was.t * sec < 0.7 ? was.t : a / sec, { move: _m, stage: _s, near: _n, at: _a, cue, spot: _p, roll: _r, by: _b, ...lens } = was.lens as Record<string, unknown> & { yaw: number; pitch: number; frame: string[] }; void _m; void _s; void _n; void _a; void _p; void _r; void _b;
  const { on: _o, push: _q, angle: _g, ...bare } = was as Cam & { on?: string; push?: number; angle?: string }; void _o; void _q; void _g; const next = cam.find((k) => k.t > start + 1e-6 && k.t * sec >= b - 0.05), hidden = cam.filter((k) => k.t <= b / sec + 1e-6 && k.t > start + 1e-6).at(-1) ?? was, tail = ((next?.t ?? 1) - b / sec) * sec > 0.75, end = tail ? b / sec : next?.t ?? 1;
  const mine = { ...bare, t: start, size: way.share > 0.5 ? "medium" : "wide", ...(start > 0 ? { cut: true } : {}), lens: { ...lens, ...(start === was.t && cue ? { cue } : {}), setup: "subject", why: q0 ? "turn" : "deed", by: "person", frame: way.too ? [...new Set([...ids, ...(lens.frame ?? [])])].slice(0, 4) : [...ids], share: way.share, fov: Math.max(30, (lens.fov as number) ?? 32), yaw: (((way.yaw === undefined ? lens.yaw * 0.6 : way.yaw) + 540) % 360) - 180, pitch: way.pitch ?? Math.max(-4, Math.min(8, lens.pitch ?? 0)), must: true, ...(goes ? { move: { kind: "track", amount: 0 } } : {}) } } as unknown as Cam;
  return { ...sh, cam: [...cam.filter((k) => k.t < start - 1e-6), mine, ...(tail ? [{ ...hidden, t: end, cut: true } as Cam] : []), ...cam.filter((k) => k.t >= end - 1e-6 && k !== mine && k.t > start + 1e-6)] };
}
/** whoever runs, drives off or flies up is gone along with: a lens that stands still would step back until all of their way is in it, and they are a dot */
const travels = (seen: Seen, q: Subject): boolean => { const l = seen.looks.filter((x) => x.t >= q.a - 0.01 && x.t <= q.b + 0.01).flatMap((x) => (x.bodies.find((b) => b.who === q.ids[0]) ?? picOf(x, q.ids[0]))?.at ?? []), at = (n: number) => l.filter((_, i) => i % 3 === n); return l.length > 5 && [0, 1, 2].some((n) => Math.max(...at(n)) - Math.min(...at(n)) > 0.7); };
export type Best = { timeline: SceneTimeline; seen: Seen; faults: Fault[]; says: EyeSays[] };
/** Sentence by sentence: the first other picture in which its subject is seen, no fault is new and no deed is lost. `again` measures the scenes that changed. */
export function* subjectsSeen(told: Told, first: Best, rec: Rec, again: (t: SceneTimeline, was: Seen, only: Set<number>, from: SceneTimeline) => { seen: Seen | null; faults: Fault[] }, says: (t: SceneTimeline, seen: Seen) => EyeSays[], weigh: (l: readonly Fault[]) => number, open: () => boolean): Generator<void, Best & { did: string[]; left: Subject[] }, void> {
  let best = first; const did: string[] = [], C = clockOf(first.timeline, rec), starts = startsOf(first.timeline, rec, first.seen), wrong = (l: readonly EyeSays[]) => l.reduce((a, q) => a + (q.right ? 0 : 1), 0); let left = unseen(told, rec, best.timeline, best.seen);
  for (const q of left) {
    const still = () => left.find((x) => x.scene === q.scene && x.face === q.face && x.ids[0] === q.ids[0] && Math.abs(x.a - q.a) < 0.05); let now = still(); if (!now) continue;
    for (const way of q.face ? FACE : q.thing ? THING : BODY) {
      if (!open() || !now) break; const st = best.timeline.staging as Staging, sh = pictureOf(st.shots[q.scene], C.sec(q.scene), q.a - starts[q.scene], q.b - starts[q.scene], q.ids, way, q.face, travels(best.seen, q)); if (!sh || sh.cam.length > 12) break;
      const timeline = { ...best.timeline, staging: { ...st, shots: st.shots.map((x, i) => (i === q.scene ? sh : x)) } } as SceneTimeline, j = again(timeline, best.seen, new Set([q.scene]), best.timeline); yield; if (!j.seen || weigh(j.faults) > weigh(best.faults)) continue;
      const l = unseen(told, rec, timeline, j.seen); if (l.length >= left.length) continue; const e = says(timeline, j.seen); if (wrong(e) > wrong(best.says)) continue; best = { timeline, seen: j.seen, faults: j.faults, says: e }; left = l; did.push(`sentence ${q.s}: ${q.face ? "the face of " : ""}${q.ids[0]} is seen`); now = still(); }
  }
  return { ...best, did, left };
}
