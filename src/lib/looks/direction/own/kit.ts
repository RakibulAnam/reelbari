import type { CamView, Carrier, Purpose } from "../../../../remotion/stage/cam";
import type { Box3 } from "../../../../remotion/stage/camera3";
import { computeTimelineMeta } from "../../../../remotion/meta";
import type { SceneTimeline, TemplateId } from "../../../../remotion/schema";
import type { CamKey, Shot, Staging } from "../../../../remotion/stage/types";
import { worldIn } from "../../../../remotion/world";
import { AFTER, cutTimes, ticksOf, wordStarts } from "../../../studio/shots/clock";
import { chance } from "../../../studio/shots/cost";
import { factsOf, looksOf, type Facts } from "../../../studio/shots/facts";
import { boxesIn, camOf, faultsAt, restaged, sightOf } from "../../../studio/shots/guards";
import { isStrict } from "../../../studio/shots/moments";
import { boxesOf } from "../../../studio/shots/plan";
import { isEmpty } from "../../../studio/shots/setups";
import type { DirectorProfile, Moment, Projection, Proposal, StyleContext, StyleOwn, Tick } from "../types";

/**
 * What the seven own/<style>.ts share: one scene read for a style, and its pages. A PAGE is a row of pictures that belong
 * together (three strips, a road folded in lanes, a lamp that moves, one picture in which a gag runs) and that covers one or
 * several moments. A style lists its pages (PageDef); `styleOwn` offers those that fit, with whole-frame times on the
 * style's own ticks and pictures the guards pass, and afterwards hands every chosen picture to the style's `draw`.
 *
 * When the voices are recorded, retimeShots asks again with the parts it kept (`told`). Then nothing is chosen a second
 * time: the same pages come back with the same number of pictures, only at their new times.
 */
export type Happening = "flood" | "chase" | "space" | "water" | "sport" | "fight" | "fear" | "none";
/** a moment with its true cut times, in seconds of the scene */
export type Part = { m: Moment; a: number; b: number; skip: boolean };
export type Sc = {
  c: StyleContext; f: Facts; sec: number; fps: number; frames: number; /** first frame of the scene in the reel */ first: number;
  parts: Part[]; ticks: Tick[]; is: Happening; /** a flood: the sea draws back, it comes, it has been */ stage: "before" | "now" | "after";
  /** which of the scenes with this same event it is, of how many; [0, 1] without one */ turn: [number, number]; /** nothing funny: a real disaster, or a grave or tender scene */ grave: boolean; real: boolean; opening: boolean; ending: boolean;
  /** always the same number 0..1 for the same words */ rnd: (w: string) => number;
};
/** who: a = whom it is about, b = the other one, ab = both, all = everybody and the vehicles, th = the thing alone, - = nobody */
export type Look = { yaw: number; pitch?: number; fov?: number; share: number; who: "a" | "b" | "ab" | "all" | "th" | "-"; by?: Carrier; move?: CamView["move"]; near?: CamView["near"]; spot?: string; roll?: number };
export type PageDef = {
  /** the first picture carries this id as its set-up, the next ones "id.2", "id.3" */
  id: string; on: (s: Sc, p: Part[]) => boolean;
  /** pictures in order; with too little time the ones in the middle go, the last one stays */
  looks: Look[];
  /** against his ordinary set-ups: about 0.8 is a wish, 1.5 and more is how he always tells such an event */ love: number;
  /** how many moments it may cover; 1..2 when missing */ cells?: [number, number];
  /** the shortest picture in it, seconds */ step?: number;
  /** how long its pictures stand against each other, 1 each when missing */ pace?: readonly number[];
  /** one unbroken picture for all of its time: what happens in it is in the style's own data */ hold?: boolean;
};
/** one chosen picture, for `draw` */
export type Pic = { /** its page or set-up */ id: string; /** which picture of the page, of how many */ n: number; of: number; page: boolean; /** shares of the shot */ t: number; d: number; v: CamView; m?: Moment };
export type Style = {
  id: TemplateId; projection: Projection; cutOn: DirectorProfile["cutOn"]; lens: number; /** where one face alone goes, 0..1 from the top */ face: number;
  /** inside a page he cuts a little early (-) or late (+), in shares of a picture: the impatient and the patient never cut together */ lean: number;
  pages: PageDef[]; /** more places where he may cut, seconds of the scene */ ticks?: (s: Sc) => { at: number; kind: Tick["kind"]; strong?: boolean }[];
  draw: (s: Sc, pics: Pic[], /** what he said before the voices were recorded; its pictures in the order of the saved keys */ had: unknown, /** for each picture its number among the saved keys */ keys: number[] | null) => unknown;
};

const r3 = (v: number) => Math.round(v * 1000) / 1000, uniq = <T,>(l: readonly (T | undefined)[]) => [...new Set(l.filter((x): x is T => x !== undefined))];
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** own data stays a little under what a saved shot keeps (contract.ts OWN_BYTES) */
export const ROOM = 3900;
export const bytesOf = (v: unknown): number => new TextEncoder().encode(JSON.stringify(v) ?? "").length;

// ───────────── one scene, read once ─────────────
const kept = new WeakMap<Staging, { t: SceneTimeline; facts: Facts[]; frames: number[]; is: Pick<Sc, "is" | "stage">[] }>();
function reelOf(t: SceneTimeline, staging: Staging) {
  const had = kept.get(staging); if (had && had.t === t) return had;
  const out = { t, facts: factsOf(t, staging), frames: computeTimelineMeta(t, null).sceneFrames, is: [] as Pick<Sc, "is" | "stage">[] }; out.is = staging.shots.map((_, i) => happening(t, staging, out.facts, i)); kept.set(staging, out); return out;
}
/** only for a reel nobody has read a world for: what the note says is SEEN, never a comparison and never what is not there */
const SEEN: [Happening, RegExp][] = [
  ["flood", /\b(?:tsunami|flood(?:s|ed|ing)?|tidal wave|sea (?:pulls|draws|goes) (?:back|out))\b|সুনামি|বন্যা|জলোচ্ছ্বাস/i], ["space", /\b(?:rocket|spaceship|spacecraft|astronaut|outer space|on the moon)\b|রকেট|মহাকাশ|নভোচারী/i],
  ["water", /\b(?:under ?water|sea ?floor|div(?:es|ing) (?:in|down|under))\b|পানির নিচে|জলের নিচে|ডুব সাঁতার/i], ["sport", /\b(?:football|soccer|cricket|goal ?keeper|penalty|stadium|basketball)\b|ফুটবল|ক্রিকেট|গোলরক্ষক|পেনাল্টি/i]];
const NOT_SO = /\b(?:like|as if|as though|not|no|never|without|poster|picture of|toy|dream(?:s|t|ed)? of|talks? about)\b|মতো|যেন|না\b|নেই|ছবি|খেলনা/i;
const said = (note: string, re: RegExp) => note.split(/[.!?।;]/).some((q) => re.test(q) && !NOT_SO.test(q));
function happening(t: SceneTimeline, staging: Staging, facts: readonly Facts[], i: number): Pick<Sc, "is" | "stage"> {
  const f = facts[i], sh = f.shot, sc = t.scenes[i], told = staging.shots.some((s) => !!(s as Shot).world), waves = staging.shots.map((s) => { const w = worldIn(s as Shot)?.forces?.filter((x) => (x.kind === "flow" || x.kind === "pull") && x.shape === "front" && (x.carries?.medium === "water" || x.kind === "pull")); return w?.length ? (w.some((x) => x.kind === "flow") ? "now" as const : "before" as const) : undefined; });
  const note = (k: number) => t.scenes[k]?.shot ?? "", none = { stage: "now" as const };
  const wave = waves[i] ?? ((staging.shots[i] as Shot).water?.kind === "flood" ? "now" as const : undefined) ?? (!told && said(note(i), SEEN[0][1]) ? (/pull|draw|goes/i.test(note(i)) && !/wave|flood/i.test(note(i)) ? "before" as const : "now" as const) : undefined);
  if (wave) return { is: "flood", stage: wave };
  const w = worldIn(sh); if (w?.medium?.base.kind === "vacuum" || w?.place?.shell === "void" || (sh.actions ?? []).some((a) => a.kind === "lift") || !told && said(note(i), SEEN[1][1])) return { is: "space", ...none };
  if (w?.medium?.base.kind === "water" || !told && said(note(i), SEEN[2][1])) return { is: "water", ...none };
  if (w?.arena || w?.play?.length || said(note(i), SEEN[3][1])) return { is: "sport", ...none };
  if (sh.combat || (sh.actions ?? []).some((a) => (a.kind === "hit" || a.kind === "kick") && a.to && f.here.includes(a.to))) return { is: "fight", ...none };
  const acts = sc?.acts ?? []; if (f.moving && f.vehicles.length > 1 || f.here.length > 1 && acts.some((a) => a.do === "run") && acts.every((a) => a.do !== "hug")) return { is: waves.slice(0, i).some((x) => x === "now") ? "flood" : "chase", ...(waves.slice(0, i).some((x) => x === "now") ? { stage: "after" as const } : none) };
  // where the water has been, for as long as they are in the same place
  const last = waves.slice(0, i).lastIndexOf("now"); if (last >= 0 && staging.shots.slice(last, i).every((s) => (s.set ?? 0) === (sh.set ?? 0))) return { is: "flood", stage: "after" };
  const mood = t.brief?.scenes?.[i]?.emotion, reg = staging.tone?.shots?.[String(i)]?.register ?? staging.tone?.register; if (f.night && (mood === "nervous" || mood === "shock" || reg === "tense" || staging.tone?.preset === "spooky_comic" && mood !== "happy")) return { is: "fear", ...none };
  return { is: "none", ...none };
}
/** (only scenes that can hold the event's own page count: a chase that moves, a flood that is there or on its way) */
function turnOf(reel: { facts: Facts[]; is: Pick<Sc, "is" | "stage">[] }, i: number): [number, number] {
  const l = reel.is.flatMap((q, k) => (q.is === reel.is[i].is && q.is !== "none" && (q.is !== "chase" || reel.facts[k].moving) && (q.is !== "flood" || q.stage !== "after") ? [k] : [])), k = l.indexOf(i); return k < 0 ? [0, 1] : [k, l.length];
}
/** the scene as it is told by this style. again: the reel is being fitted to its recorded voices, every part stays */
function sceneOf(style: Style, c: StyleContext, again: boolean): Sc {
  const reel = reelOf(c.t, c.staging), f = reel.facts[c.scene], fps = c.t.fps || 30, frames = Math.max(1, Math.round(c.seconds * fps)), first = reel.frames.slice(0, c.scene).reduce((a, b) => a + b, 0), sc = c.t.scenes[c.scene], heat = c.moments[0]?.heat, real = c.moments.some((m) => m.real), acts = (f.shot.actions ?? []).map((a) => a.t * c.seconds);
  const s: Sc = { c, f, sec: c.seconds, fps, frames, first, parts: [], ticks: [], ...reel.is[c.scene], turn: turnOf(reel, c.scene), grave: real || heat === 0, real, opening: c.scene === 0, ending: c.scene === c.t.scenes.length - 1, rnd: (w) => chance(`${c.seed}|${style.id}|${c.scene}|${w}`) };
  // his ticks, every one on a whole frame of the reel
  const at = new Map<number, Tick>(), add = (sec: number, kind: Tick["kind"], strong: boolean) => { const n = Math.round(sec * fps); if (n < 4 || n > frames - 4) return; const had = at.get(n); if (!had || strong && !had.strong) at.set(n, { t: n / frames, kind, strong }); };
  // (with a beat of his own the common half-second beat has no say)
  const more = style.ticks?.(s) ?? []; if (style.cutOn !== "beat") for (const x of ticksOf({ cutOn: style.cutOn } as DirectorProfile, sc, f.shot, c.seconds, first / fps)) add(x.t * c.seconds, x.kind, x.strong); for (const x of more) add(x.at, x.kind, !!x.strong);
  s.ticks = [...at.values()].sort((a, b) => a.t - b.t);
  // the cuts as the planner will make them from the same clock; a part there is no room for is left out there too
  let ms = [...c.moments]; for (;;) {
    const l = cutTimes(ms, { sec: c.seconds, fps, words: wordStarts(sc, c.seconds), acts, ticks: s.ticks, own: s.ticks.length > 0, after: AFTER[style.cutOn] });
    if (again || !l.some((x) => x.skip)) { s.parts = ms.map((m, k) => ({ m, a: l[k].at, b: l[k + 1]?.at ?? c.seconds, skip: l[k].skip })); break; } ms = ms.filter((_, k) => !l[k].skip);
  }
  return s;
}

// ───────────── which picture belongs to which part, and when it starts ─────────────
/** n pictures over these moments: each gets one, the longest that need not be whole get more. Read from the plan's own shares, so it never changes with the voices */
const once = (m: Moment) => isStrict(m) && m.purpose !== "ride";
function shareOut(ms: readonly Moment[], n: number, hold?: boolean): number[] {
  if (hold) return ms.map((_, k) => (k ? 0 : 1)); const out = ms.map(() => 1);
  for (let left = n - ms.length; left > 0; left--) { let best = -1; ms.forEach((m, k) => { if (!once(m) && (best < 0 || (m.t1 - m.t0) / out[k] > (ms[best].t1 - ms[best].t0) / out[best] + 1e-9)) best = k; }); if (best < 0) break; out[best]++; }
  return out;
}
/** seconds at which the pictures start: a part on its cut, the ones inside a part on his nearest tick. brief: pictures nobody who speaks is seen in; they get less time */
function starts(s: Sc, lean: number, p: readonly Part[], counts: readonly number[], brief: readonly boolean[], pace?: readonly number[]): number[] {
  let n = 0; return p.flatMap((q, k) => { const w = Array.from({ length: counts[k] }, () => { const j = n++; return brief[j] ? 0.45 : pace?.[j] ?? 1; }), sum = w.reduce((a, b) => a + b, 0), len = q.b - q.a; let last = q.a; return w.map((_, j) => { if (!j) return q.a; const step = (len / sum) * Math.min(w[j], w[j - 1]), want = q.a + (len / sum) * w.slice(0, j).reduce((a, b) => a + b, 0) + step * lean; let best = Math.round(want * s.fps) / s.fps, e = step * 0.2; for (const x of s.ticks) { const d = Math.abs(x.t * s.sec - want) - (x.strong ? step * 0.05 : 0); if (d < e && x.t * s.sec - last > 0.6 && q.b - x.t * s.sec > 0.6) { e = d; best = x.t * s.sec; } } return (last = best); }); });
}

// ───────────── the picture itself ─────────────
/** what is on stage while this picture stands */
export function bodiesIn(s: Sc, a: number, b: number) { return boxesIn(looksOf(s.c.t, s.c.staging, s.f.i), a / s.sec, b / s.sec); }
const personsOf = (s: Sc) => new Set((s.c.t.characters ?? []).map((c) => c.id));
/** a thing that is really in somebody's hand or lies there */
export const hasThing = (s: Sc, p: readonly Part[]): boolean => p.some((q) => !!q.m.thing && (Object.values(s.f.holds).includes(q.m.thing) || !!s.f.shot.lays?.some((l) => l.thing === q.m.thing)));
function framed(s: Sc, l: Look, m: Moment, bodies: readonly Box3[]): string[] {
  const here = bodies.map((b) => b.who), people = personsOf(s), ride = (w?: string) => (w ? s.f.aboard[w] : undefined), a = m.who && here.includes(m.who) ? m.who : s.f.say && here.includes(s.f.say) ? s.f.say : here.find((w) => people.has(w)) ?? here[0];
  const me = bodies.find((x) => x.who === a), b = m.to && m.to !== a && here.includes(m.to) ? m.to : me && bodies.filter((x) => x !== me).sort((x, y) => Math.abs(x.at[0] - me.at[0]) - Math.abs(y.at[0] - me.at[0]))[0]?.who;
  // (whoever rides is shown with what they ride on, unless we are right at their face)
  const whole = (l0: (string | undefined)[]) => uniq(l0.flatMap((w) => (w && ride(w) && l.share < 0.62 ? [w, ride(w), ...here.filter((x) => ride(x) === ride(w))] : [w])));
  if (isStrict(m)) return uniq([...m.frame!.filter((w) => here.includes(w) || s.f.vehicles.includes(w) || w === m.thing || s.f.machines.some((x) => x.id === w)), ...here.filter((w) => ride(w) && m.frame!.includes(ride(w)!)), ...(l.who === "all" ? [...s.f.vehicles, ...here].slice(0, 7) : [])]);
  switch (l.who) { case "-": return []; case "th": return m.thing ? [m.thing] : whole([a]); case "a": return whole([a]); case "b": return whole([b ?? a]); case "ab": return whole([a, b]); default: return uniq([a, ...s.f.vehicles, ...here]).slice(0, 9); }
}
/** the look as a planned view the guards have nothing against; null when that cannot be had */
function viewOf(style: Style, s: Sc, l: Look, m: Moment, setup: string, a: number, b: number): CamView | null {
  const { bodies, vehicles, raised } = bodiesIn(s, a, b), strict = isStrict(m), by: Carrier = strict ? "person" : l.by ?? "person", people = personsOf(s), alone = isEmpty(by) || l.who === "-" && !strict;
  const base: CamView = { setup, why: m.purpose as Purpose, by, frame: [], yaw: l.yaw, pitch: l.pitch ?? 0, fov: l.fov ?? style.lens, share: strict ? Math.min(l.share, m.frame!.some((w) => s.f.machines.some((x) => x.id === w)) ? 0.38 /* a machine is held whole from here on */ : 0.42) : l.share, ...(m.must ? { must: true } : {}), ...(l.near ? { near: { ...l.near } } : {}), ...(l.roll ? { roll: l.roll } : {}), ...(l.move ? { move: { ...l.move } } : {}), ...(l.spot ? { spot: l.spot } : {}) };
  if (alone && s.f.borne.length) return null; // (somebody hangs or floats there: the place is not empty)
  if (alone) return { ...base, ...(bodies.length ? { stage: { who: {}, drop: bodies.map((x) => x.who) } } : {}) };
  const frame0 = framed(s, l, m, bodies), swims = s.f.borne.find((w) => bodies.some((x) => x.who === w)), frame = swims && !frame0.some((w) => people.has(w)) ? [...frame0, swims] /* (whom the world carries is in every picture) */ : frame0; if (!frame.length || !strict && l.who === "th" && frame[0] !== m.thing) return null; if (l.share > 0.62 && raised.includes(frame[0])) return null;
  const me = bodies.find((x) => x.who === frame[0]); let v: CamView = { ...base, frame, ...(frame.length === 1 && me ? { at: [0.5, style.face] as [number, number] } : {}) };
  const test = (x: CamView): string[] => { const on = restaged(bodies, x.stage), sight = sightOf(camOf(x, boxesOf(s.c.t, s.f, x.frame, on, vehicles, a / s.sec), { bubble: !!s.f.say, projection: style.projection, t: (a + b) / 2 / s.sec }), on, x.share); return faultsAt(x, sight, { speaker: s.f.say, raised, people }); };
  let bad = test(v); if (!bad.length) return v;
  // whoever is no part of it steps out of this one picture; then another side, then a step back
  const out = uniq(bad.filter((x) => x.startsWith("cut by")).map((x) => x.slice("cut by the edge: ".length))).filter((w) => !v.frame.includes(w) && !s.f.borne.includes(w)); if (out.length) { const w = { ...v, stage: { who: {}, drop: out } }, e = test(w); if (e.length < bad.length) { v = w; bad = e; } if (!bad.length) return v; }
  // (the side of a page is one side for everybody: another yaw is only for his lens)
  // (two on one saddle hide each other's faces from any other place than the side of the road: there the page comes round to it as far as it must)
  const saddle = strict && s.f.vehicles.length > 1 && frame.some((w) => people.has(w) && frame.some((x) => x !== w && people.has(x) && s.f.aboard[x] === s.f.aboard[w] && s.f.aboard[w])) ? [v.yaw / 5] : [];
  for (const y of style.projection === "lens" || style.projection === "cards" ? [-v.yaw, v.yaw + 14, v.yaw - 14, v.yaw / 2, ...saddle] : [-v.yaw, v.yaw / 2, ...saddle, 0]) for (const k of [1, 0.85]) { const w = { ...v, yaw: r3(y), share: r3(v.share * k) }, e = test(w); if (!e.length) return w; }
  const hid = bad.find((x) => x.startsWith("face hidden"))?.slice(13), him = hid ? bodies.find((x) => x.who === hid) : undefined;
  if (him && !s.f.aboard[him.who]) for (const dx of [1.1, -1.1]) { const w: CamView = { ...v, stage: { ...(v.stage ?? {}), who: { [him.who]: { dx, dz: 0.8 } } } }; if (!test(w).length && bodies.every((x) => x === him || Math.hypot(x.at[0] - him.at[0] - dx, x.at[2] - him.at[2] - 0.8) > Math.min(1.5, x.half + him.half))) return w; }
  return null;
}
const WORD = (v: CamView): CamKey["size"] => (v.share >= 1 ? "close" : v.share >= 0.44 ? "medium" : v.frame.length === 2 && v.share >= 0.36 ? "two" : "wide");
/** whoever speaks is not to be seen in it: the check of the direction counts these */
const unseen = (s: Sc, v: Pick<CamView, "by" | "frame">) => !!s.f.say && (isEmpty(v.by) || !v.frame.includes(s.f.say));
/** Nothing is drawn differently from one picture of a page to the next: then it is no cut but a jump */
const alike = (a: CamView, b: CamView) => Math.abs(a.yaw - b.yaw) < 20 && Math.abs(a.pitch - b.pitch) < 12 && Math.max(a.share, b.share) / Math.min(a.share, b.share) < 1.35 && a.frame[0] === b.frame[0] && a.frame.length === b.frame.length;

// ───────────── the pages ─────────────
type Run = { cells: number[]; keys: number[]; page: boolean };
/** which keys belong to which parts, as the planner writes them: a page counts its parts and its pictures with `cue.beat` */
export function runsOf(told: readonly Moment[], cam: readonly CamKey[]): Run[] | null {
  const out: Run[] = []; let k = 0;
  for (let c = 0; c < told.length; c++) { const r: Run = { cells: [c], keys: [], page: told[c].cue?.beat !== undefined }; if (!cam[k]?.lens) return null; if (r.page) { while (told[c + 1]?.cue?.beat === r.cells.length) r.cells.push(++c); do r.keys.push(k++); while (cam[k]?.lens?.cue?.beat === r.keys.length); } else r.keys.push(k++); out.push(r); }
  return k === cam.length ? out : null;
}
/** the saved plan these very parts belong to, or null while the reel is planned for the first time */
function savedPlan(c: StyleContext): { shot: Shot; runs: Run[] } | null {
  const shot = c.staging.shots[c.scene] as Shot | undefined, told = shot?.told; if (!shot || !told?.length || told.length !== c.moments.length || !told.every((m, k) => m.id === c.moments[k].id && m.t0 === c.moments[k].t0)) return null; const runs = runsOf(told, shot.cam); return runs ? { shot, runs } : null;
}
/** this page over these parts, with as many of its pictures as there is time and room for; null when the guards will not have it */
function build(style: Style, s: Sc, def: PageDef, p: Part[], room: number): Proposal | null {
  const step = def.step ?? 0.95, ms = p.map((q) => q.m), end = p.at(-1)!.b, d = end - p[0].a, soft = ms.some((m) => !once(m)), t = (sec: number) => sec / s.sec;
  const most = def.hold ? 1 : Math.max(p.length, Math.min(def.looks.length, soft ? Math.floor(d / (step * 0.85)) : p.length, p.length + room));
  // (a page that ends on the picture it began with has only the one between them to tell with two)
  const back = def.looks.length > 2 && JSON.stringify(def.looks[0]) === JSON.stringify(def.looks.at(-1));
  // (a page that does not work with three pictures may work with two; one alone is no page)
  for (let n = most; n >= (def.hold ? 1 : Math.max(2, p.length)); n--) {
    const counts = shareOut(ms, n, def.hold), cell = counts.flatMap((k, i) => Array.from({ length: k }, () => i)), inner = counts.flatMap((k) => Array.from({ length: k }, () => k > 1)), look = (j: number) => (j === n - 1 && !def.hold ? (n === 2 && back ? def.looks[1] : def.looks.at(-1)!) : def.looks[Math.min(j, def.looks.length - 1)]);
    let at: number[] = [], ends: number[] = []; const times = (brief: boolean[]) => { at = starts(s, style.lean, p, counts, brief, def.pace); ends = at.map((_, j) => at[j + 1] ?? end); };
    const see = () => at.map((x, j) => viewOf(style, s, look(j), def.hold ? ms.find(isStrict) ?? ms[0] : ms[cell[j]], j ? `${def.id}.${j + 1}` : def.id, x, ends[j]));
    times(at.map(() => false)); let views = see(); if (views.some((v) => !v)) continue;
    // their times are known only when it is known who is seen in them; what stands there is then looked at once more
    const hid = views.map((v) => unseen(s, v!)); if (hid.some(Boolean)) { times(hid); views = see(); if (views.some((v, j) => !v || unseen(s, v) !== hid[j]) || at.reduce((a, x, j) => a + (hid[j] ? ends[j] - x : 0), 0) > s.sec * 0.27) continue; }
    // (a part of its own is as long as its cuts make it; only pictures inside a part are measured by his step)
    if (at.some((x, j) => ends[j] - x < (inner[j] ? Math.max(0.64, step * (hid[j] ? 0.62 : 0.8)) : 0.6))) continue;
    if (views.some((v, j) => j && alike(views[j - 1]!, v!)) || def.hold && ms.filter(isStrict).some((m) => m.frame!.some((w) => (s.f.here.includes(w) || s.f.vehicles.includes(w)) && !views[0]!.frame.includes(w)))) continue;
    return { id: def.id, covers: ms.map((m) => m.id), by: uniq(views.map((v) => v!.by)), love: def.love, own: null, keys: views.map((v, j): CamKey => ({ t: t(at[j]), size: WORD(v!), ...(v!.frame[0] && WORD(v!) !== "wide" ? { on: v!.frame[0] } : {}), ...(v!.pitch <= -8 ? { angle: "low" as const } : v!.pitch >= 18 ? { angle: "high" as const } : Math.abs(v!.yaw) >= 45 && Math.abs(v!.yaw) < 110 ? { angle: "side" as const } : {}), lens: v! })) };
  }
  return null;
}
function propose(style: Style, c: StyleContext): { proposals: Proposal[]; ticks: Tick[] } {
  const saved = savedPlan(c), s = sceneOf(style, c, !!saved), t = (sec: number) => sec / s.sec;
  if (saved) return { ticks: s.ticks, proposals: saved.runs.filter((r) => r.page).map((r): Proposal => {
    const p = r.cells.map((k) => s.parts[k]), old = r.keys.map((k) => saved.shot.cam[k]), id = old[0].lens!.setup, def = style.pages.find((x) => x.id === id), counts = shareOut(p.map((q) => q.m), old.length, def?.hold || old.length < p.length), at = starts(s, style.lean, p, counts, old.map((k) => unseen(s, k.lens!)), def?.pace);
    return { id, covers: p.map((q) => q.m.id), by: [], love: 1, own: null, keys: old.map((k, j) => ({ ...k, t: t(at[j] ?? p[0].a) })) };
  }) };
  let room = 12 - s.parts.length; const proposals: Proposal[] = [];
  for (const def of [...style.pages].sort((a, b) => b.love - a.love)) {
    // a page is told twice in a reel and not three times: of a long event it gets the beginning and the end
    if (def.love >= 2.5 && s.turn[1] > 2 && s.turn[0] > 0 && s.turn[0] < s.turn[1] - 1) continue;
    const [lo, hi] = def.cells ?? [1, 2], step = def.step ?? 0.95, most = def.looks.length * 2.4, tries: { p: Part[]; worth: number }[] = [];
    for (let i = 0; i < s.parts.length; i++) for (let n = lo; n <= hi && i + n <= s.parts.length; n++) { const p = s.parts.slice(i, i + n), d = p[n - 1].b - p[0].a; if (d < step * (def.hold ? 1 : 1.6) || d > (def.hold ? 5.6 : most + 1.2) || !def.on(s, p)) continue; tries.push({ p, worth: Math.min(d, most) + (n > 1 ? 0.4 : 0) + s.rnd(`${def.id}|${i}|${n}`) * 0.6 }); }
    for (const { p } of tries.sort((a, b) => b.worth - a.worth).slice(0, 4)) { const page = build(style, s, def, p, room); if (!page) continue; proposals.push(page); room -= Math.max(0, page.keys.length - p.length); break; }
  }
  return { proposals, ticks: s.ticks };
}
/** the chosen pictures in order, with the page and the moment each belongs to */
function picsOf(c: StyleContext & { chosen: readonly CamKey[] }): Pic[] {
  const live = c.chosen.filter((k) => k.lens), runs = runsOf(c.moments, live), end = (k: number) => live[k + 1]?.t ?? 1, pic = (k: number, id: string, n: number, of: number, page: boolean, m?: Moment): Pic => ({ id, n, of, page, t: r3(live[k].t), d: r3(Math.max(0, end(k) - live[k].t)), v: live[k].lens!, ...(m ? { m } : {}) });
  if (!runs) return live.map((k, i) => pic(i, k.lens!.setup.replace(/\.\d$/, ""), 0, 1, false)); return runs.flatMap((r) => { const cells = r.page ? shareOut(r.cells.map((x) => c.moments[x]), r.keys.length, r.keys.length < r.cells.length).flatMap((n, i) => Array.from({ length: n }, () => i)) : [0]; return r.keys.map((k, n) => pic(k, live[r.keys[0]].lens!.setup, n, r.keys.length, r.page, c.moments[r.cells[cells[n] ?? 0]])); });
}
export function styleOwn(style: Style): StyleOwn {
  return {
    propose: (c) => (c.moments?.length && c.staging?.shots?.[c.scene] ? propose(style, c) : { proposals: [], ticks: [] }),
    plan: (c) => {
      if (!c.moments?.length || !c.chosen?.length) return undefined; const shot = c.staging.shots[c.scene] as Shot, had = shot.told?.length ? shot.own?.[style.id] : undefined, pics = picsOf(c); let keys: number[] | null = null;
      if (had) { keys = []; let k = 0; for (const p of c.chosen) { while (k < shot.cam.length && !(shot.cam[k].lens?.setup === p.lens?.setup && shot.cam[k].lens?.why === p.lens?.why && shot.cam[k].lens?.cue?.beat === p.lens?.cue?.beat)) k++; keys.push(k++); } if (keys.some((x) => x >= shot.cam.length)) keys = null; }
      return style.draw(sceneOf(style, c, true), pics, keys ? had : undefined, keys);
    },
  };
}

// ───────────── small questions the lists of pages ask ─────────────
export const has = (p: readonly Part[], ...w: Purpose[]): boolean => p.some((q) => w.includes(q.m.purpose));
export const only = (p: readonly Part[], ...w: Purpose[]): boolean => p.every((q) => w.includes(q.m.purpose));
/** the first picture of the reel, and its last */
export const hook = (s: Sc, p: readonly Part[]): boolean => s.opening && p[0].a === 0, close = (s: Sc, p: readonly Part[]): boolean => s.ending && p.at(-1)!.m.purpose === "close-out" && p.at(-1)!.b >= s.sec - 0.01;
/** neither the first nor the last picture of the reel: those are his openings and endings */
export const mid = (s: Sc, p: readonly Part[]): boolean => !hook(s, p) && !close(s, p);
export const during = (...w: Happening[]) => (s: Sc, p: readonly Part[]): boolean => w.includes(s.is) && mid(s, p);
/** an ordinary scene: talk, a look, something done, and nobody on wheels */
export const plainTalk = (s: Sc, p: readonly Part[]): boolean => mid(s, p) && s.is !== "chase" && s.is !== "fight" && s.is !== "flood" && !s.f.moving && only(p, "talk", "listen", "deed", "look", "result", "turn") && p.every((q) => !isStrict(q.m));
export const people = (s: Sc, p: readonly Part[]): number => { const b = bodiesIn(s, p[0].a, p.at(-1)!.b).bodies.map((x) => x.who), l = personsOf(s); return b.filter((w) => l.has(w)).length; };
export { isStrict };
