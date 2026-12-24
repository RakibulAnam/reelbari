import type { Scene, SceneTimeline } from "../schema";
import type { P3 } from "../recipe";
import type { MarkName, Touch } from "../recipe/build/types";
import { bodyOf } from "./styles/figure/late";
import { recipeFor } from "./styles/figure/where";
import { POSES, blendPose, type Mood, type Pose } from "./rig";
import { rand } from "./seed";
import { STRUCK, letGo, outward, plainName, strikeLen } from "./strike";
import type { ActorNow, Play } from "./play";
import { lensHere, lensKit } from "./styles/figure/late";

/**
 * The acting between the actions: what somebody does while a line or the narration plays. play.ts says where people are
 * and which pose the direction gave them; this lays a performance over it, the way an animator would:
 *  - the speaker strikes a gesture ON the stressed words (a small wind-up, the stroke, a hold, an easy way down) and
 *    changes foot between phrases;
 *  - a listener looks at the speaker, nods a moment after the stress, and takes what is said with face and body;
 *  - somebody with nothing to do does one small thing at a time that suits their mood, their age and their work, never
 *    the thing somebody else is doing just then;
 *  - a pose that is an ACT (a point, a shrug, a cheer) is struck and let go, not held like a statue.
 * One person carries the moment: the others move less. A young body is quick, a heavy or an old one slow.
 *
 * It is a plan made once for a shot (who does what from which frame) and read in closed form, so every frame is the same
 * whichever was drawn before it. A hand that has work (a step, an action, a ride, a bind) is never touched, no gesture
 * comes near a face, and the feet stay where they are: the weight moves over them (recipe/solve.ts `life`).
 */
/** what the body does that a pose cannot say, in body heights and degrees; recipe/solve.ts puts it under the pose */
export type Life = { /** 0..1 how much of its stretch an arm may use now (solve.ts) */ grow?: number; /** a style's own walk, as shares of the body's */ gait?: { step?: number; bob?: number; arms?: number }; /** 0..1 no breath and no sway of the body's own: it stands on its drawing */ still?: number; /** faces of the people close by, stage px from the spot (x the way they face, y up): their hands keep out of them */ faces?: { x: number; y: number; r: number }[]; /** the hips over the feet: to its left, and forward */ x: number; z: number; /** and down */ dip: number; /** the trunk to its left */ roll: number; /** the head to its left */ turn: number; /** 0..1 the whole body turned to face us, in the middle of turning round */ front: number; /** 0..1 the body turned to the side for an arm held out: it turns once, however the arms get there */ side?: number; /** hands held clear of the body (Go), and how much of it */ hands?: { by: 0 | 1; to: P3; k: number }[]; /** on the way from one pose to the next, 0..1: which hand does it is settled by the two of them */ strike?: { from: Pose; to: Pose; k: number; /** how much of `to` the pose already has, when it is not told by k */ e?: number }; /** which hand an act is done with is settled by the act, on the way down from it too */ hand?: { by: Pose; k: number }; /** the arms in the frames around this one, the middle one now */ near?: { armN: [number, number]; armF: [number, number] }[] };

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t, smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); };
const fin = (v: number) => (Number.isFinite(v) ? v : 0);
/** a stroke: a little the other way first, there on time, a little past it and back */
const stroke = (g: number, at: number, d: number) => { const u = (g - at + d) / d, t = g - at; return u <= 0 ? 0 : t <= 0 ? smooth(u) - 0.1 * Math.sin(Math.PI * clamp(u / 0.45)) : 1 + 0.09 * Math.exp(-t / 4.5) * Math.sin(t / 2.4); };

// ───────────── when something is said ─────────────
export type Stress = { f: number; big: boolean };
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, "");
/** the words that carry a line, in frames of the shot: the ones the script marks first, then the long ones, never closer than a gesture takes */
export function stressesOf(scene: Pick<Scene, "voiceover" | "words" | "emphasis" | "audioDurationSec">, dur: number, fps: number): Stress[] {
  const said = Math.min(dur, (scene.audioDurationSec ?? dur / fps) * fps), text = (scene.voiceover ?? "").split(/\s+/).filter((w) => bare(w));
  let list = (scene.words ?? []).filter((w) => bare(w.text)).map((w) => ({ text: w.text, f: w.start * fps }));
  // no timing yet: every word takes the time its letters do
  if (!list.length && text.length) { const all = text.reduce((n, w) => n + bare(w).length + 1.5, 0); let n = 0; list = text.map((w) => { const f = 5 + (n / all) * (said - 12); n += bare(w).length + 1.5; return { text: w, f }; }); }
  const marks = (scene.emphasis ?? []).map(bare).filter(Boolean), last = said - 8;
  const words = list.map((w, i) => { const t = bare(w.text), mark = marks.some((m) => t.startsWith(m) || (t.length > 3 && m.startsWith(t))); return { f: Math.max(9, Math.round(w.f + 2)), big: mark, k: (mark ? 20 : 0) + Math.min(9, t.length) + (/[!?]/.test(w.text) ? 2 : 0) + (i && /[,।.!?;:]$/.test(list[i - 1].text) ? 2 : 0) }; }).filter((w) => w.f < last);
  const out: Stress[] = [], gap = 1.05 * fps;
  for (const w of [...words].sort((a, b) => b.k - a.k || a.f - b.f)) if (out.every((o) => Math.abs(o.f - w.f) >= gap)) out.push({ f: w.f, big: w.big || (w.k >= 9 && !marks.length) });
  return out.sort((a, b) => a.f - b.f);
}

// ───────────── the gestures (degrees, as rig.tsx) ─────────────
/** a place the arms go to: the near one, the far one (none: it stays), what the back and the head do with it */
export type Go = { n?: [number, number]; f?: [number, number]; /** a hand held clear of the body so the gesture reads as a shape: out to its side, up from the shoulder, forward, in arm lengths. The far hand (F) is the one that goes to the listener, past the belly */ N?: P3; F?: P3; lean?: number; head?: number; turn?: number; finger?: number; dip?: number };
/** none of them comes near the face, and the upper arm stays low: a straight arm would swing the whole body round (recipe/view.ts) */
type Vec = { N: P3; F: P3; Nk: number; Fk: number };
const G = {
  open: { F: [0.66, -0.2, 0.5], head: -2 }, both: { N: [0.8, -0.26, 0.16], F: [0.7, -0.22, 0.42], head: -3 }, offer: { F: [0.52, -0.3, 0.72], lean: 4 },
  chop: { F: [0.5, -0.06, 0.7], lean: 4, dip: 0.3 }, down: { F: [0.45, -0.52, 0.66], N: [0.72, -0.6, 0.1], lean: 6, head: 4, dip: 1 }, finger: { F: [0.62, 0.3, 0.4], n: [-42, 46], lean: 6, head: 2, dip: 0.5 }, fists: { n: [-8, 58], f: [-6, 52], lean: 7, head: -4, dip: 0.8 },
  heart: { n: [9, 118], lean: 1, head: 5 }, sigh: { n: [8, 22], f: [2, 14], lean: 6, head: 12, dip: 1 }, wring: { n: [24, 92], f: [22, 90], lean: 3, head: 6 }, guard: { N: [0.6, 0.02, 0.4], F: [0.55, 0.02, 0.62], lean: -7, head: -3 },
  shrug: { N: [0.84, -0.14, 0.12], F: [0.76, -0.14, 0.36], head: 7, dip: -0.4 }, flick: { F: [0.6, -0.46, 0.46], head: 3 }, up: { N: [0.84, 0.26, 0.05], F: [0.78, 0.32, 0.25], lean: -4, head: -5, dip: -0.6 },
  hip: { n: [-42, 46], lean: -2, head: 2 }, hipF: { f: [44, -34], lean: -2, head: -2 }, clasp: { n: [16, 66], f: [13, 62], head: 2 }, behind: { f: [-34, 10], n: [-30, 6], lean: -3, head: -3 },
  tug: { n: [12, 78], f: [6, 60], head: 14, lean: 3 }, brush: { f: [16, 96], head: 11, turn: -8 }, look1: { head: -2, turn: 34 }, look2: { head: -1, turn: -30 }, floor: { head: 13, turn: 12 }, sky: { head: -13, turn: 10, lean: -3 },
  rub: { n: [22, 86], f: [20, 84], lean: 4, head: 3 }, stretch: { N: [0.86, 0.1, -0.2], F: [0.86, 0.14, 0], lean: -7, head: -8 }, swing: { n: [26, 40], f: [-28, -8], head: -2 }, ache: { f: [-38, 22], lean: -4, head: 4 }, wipe: { n: [30, 78], f: [10, 40], lean: 7, head: 11 }, peer: { lean: 9, head: -5, turn: 14 }, wonder: { N: [0.74, -0.44, 0.14], F: [0.68, -0.4, 0.38], head: 5, lean: 2 }, dust: { N: [0.36, -0.5, 0.6], F: [0.3, -0.42, 0.68], head: 9, lean: 5, dip: 0.4 },
} satisfies Record<string, Go>;
type Name = keyof typeof G;
/** somebody seated has their hands in the lap already and no room at the hips: what would not be seen there is done higher up */
const SIT: Partial<Record<Name, Go>> = {
  clasp: { n: [26, 100], f: [24, 98], lean: 3, head: 3 }, wring: { n: [28, 104], f: [26, 102], lean: 4, head: 6 }, hip: { F: [0.52, -0.36, 0.5], head: 3, lean: -3 }, hipF: { n: [22, 104], lean: -3, head: 4 }, behind: { F: [0.56, -0.24, 0.46], lean: -5, head: -3 },
  sigh: { n: [9, 118], lean: 5, head: 12, dip: 1 }, swing: { F: [0.6, -0.2, 0.44], head: -3 }, tug: { n: [20, 104], head: 12, lean: 3 }, rub: { n: [28, 106], f: [26, 104], lean: 4, head: 3 }, stretch: { N: [0.7, 0.02, 0.1], F: [0.7, 0.06, 0.2], lean: -7, head: -8 }, ache: { F: [0.5, -0.3, 0.4], lean: -5, head: 5 },
};
const TALK: Record<Mood, { big: Name[]; small: Name[] }> = {
  neutral: { big: ["both", "open"], small: ["open", "flick", "offer", "chop"] }, happy: { big: ["up", "both"], small: ["open", "offer", "both"] }, angry: { big: ["finger", "down"], small: ["chop", "fists", "down"] }, stern: { big: ["finger", "down"], small: ["chop", "hip", "down"] },
  sad: { big: ["heart", "wonder"], small: ["wring", "open", "heart"] }, nervous: { big: ["guard", "shrug"], small: ["wring", "open", "rub"] }, shock: { big: ["guard", "both"], small: ["open", "guard"] }, sleepy: { big: ["open"], small: ["flick", "sigh"] }, deadpan: { big: ["shrug"], small: ["flick", "open"] },
};
/** how somebody takes what a speaker in this mood says */
const TAKES: Record<Mood, Name[]> = { neutral: ["clasp", "hip"], happy: ["clasp", "both"], angry: ["guard", "wring"], stern: ["clasp", "wring"], sad: ["heart", "clasp"], nervous: ["clasp", "heart"], shock: ["guard", "heart"], sleepy: ["hip"], deadpan: ["hip", "hipF"] };
/** (one that is seen from afar, then a quiet one: whoever is alone in the picture begins with the first kind) */
const IDLE: Record<Mood, Name[]> = {
  neutral: ["wonder", "tug", "hip", "clasp", "dust", "behind", "open", "brush"], happy: ["wonder", "swing", "both", "clasp", "hip", "tug"], angry: ["fists", "hip", "down", "chop"], stern: ["hip", "behind", "chop", "hipF"],
  sad: ["sigh", "heart", "wring", "wonder"], nervous: ["wring", "tug", "rub", "guard"], shock: ["guard", "heart", "wonder"], sleepy: ["stretch", "sigh", "ache", "tug"], deadpan: ["hipF", "behind", "wonder", "clasp"],
};
/** what a line of work leaves in the hands when they are free */
const WORK: [RegExp, Name[]][] = [[/tea|stall|shop|cook|vendor|waiter|sells?|চা|দোকান|রাঁধ|বিক্রে/i, ["wipe", "rub"]], [/boat|farm|fish|rickshaw|porter|labou?r|মাঝি|কৃষক|জেলে|রিকশা/i, ["rub", "stretch"]], [/guard|police|soldier|teacher|master|doctor|officer|পুলিশ|দারোয়ান|শিক্ষক|মাস্টার|ডাক্তার/i, ["behind", "peer"]], [/thief|spy|detective|চোর|গোয়েন্দা/i, ["peer", "look2"]]];

// ───────────── who they are ─────────────
export type Nature = { /** how long a movement takes against a grown-up's */ slow: number; /** how big it is */ size: number; heavy: number; young: boolean; old: boolean; /** an animal: it says it with its head */ beast: boolean; work: Name[] };
const natures = new WeakMap<object, Map<string, Nature>>();
function natureOf(t: SceneTimeline, who: string): Nature {
  let m = natures.get(t); if (!m) natures.set(t, (m = new Map())); const had = m.get(who); if (had) return had;
  const c = t.characters?.find((x) => x.id === who), th = t.things?.find((x) => x.id === who), age = String(c?.age ?? ""), old = /old|elder|senior/.test(age), young = /child|kid|baby|toddler/.test(age);
  let weight = c?.build === "heavy" ? 0.8 : 0.4, talk = "small", beast = false; try { const r = recipeFor(t, who); if (r) { beast = bodyOf(r).form !== "upright"; weight = r.movement.weight; talk = r.movement.talk; } } catch { /* the plain ones do */ }
  const says = `${c?.name ?? ""} ${(c as { look?: string } | undefined)?.look ?? ""} ${(c as { role?: string } | undefined)?.role ?? ""} ${th?.what ?? ""}`;
  const n: Nature = { slow: (old ? 1.32 : young ? 0.8 : 1) * mix(0.9, 1.25, weight), size: (old ? 0.82 : young ? 1.08 : 1) * ({ small: 0.95, big: 1.15, stiff: 0.75, shy: 0.75, nervous: 0.9 }[talk] ?? 1), heavy: weight, young, old, beast, work: WORK.find(([re]) => re.test(says))?.[1] ?? [] };
  m.set(who, n); return n;
}

// ───────────── the plan of a shot ─────────────
/** one thing somebody does: there at `f` after `d` frames on the way; `w` 0 is letting go */
export type Beat = { f: number; d: number; w: number; go: Go; name: Name | "rest" | "own"; /** only the head: the arms stay in what they do */ keep?: boolean; /** a new reel: frames of wind-up in d, the share past the end, frames to settle */ wind?: number; over?: number; settle?: number };
export type Part = "talk" | "hear" | "lead" | "idle";
export type Plan = { beats: Beat[]; nods: { f: number; k: number; no?: boolean }[]; steps: { f: number; d: number; x: number }[]; bumps: number[]; part: Part; mood: Mood; takes?: { f: number; mood: Mood }; /** the beats of somebody who carries something */ free?: Beat[]; /** ... and of somebody seated */ sits?: Beat[] };
const plans = new WeakMap<object, Map<string, Map<string, Plan>>>();
function planShot(pl: Play, t: SceneTimeline, scene: Scene, index: number, dur: number): Map<string, Plan> {
  const sh = pl.shot as object; let m = plans.get(sh); if (!m) plans.set(sh, (m = new Map())); const key = `${index}|${dur}|${scene.audioDurationSec ?? ""}|${scene.words?.length ?? 0}`, had = m.get(key); if (had) return had;
  const fps = t.fps || 30, seed = pl.seed, out = new Map<string, Plan>(), hits = stressesOf(scene, dur, fps), said = Math.min(dur, (scene.audioDurationSec ?? dur / fps) * fps), say = pl.shot.say;
  const all = [...(t.characters ?? []).map((c) => c.id), ...(t.things ?? []).map((x) => x.id)], ids = [...new Set([...all, ...Object.keys(pl.shot.actors ?? {}), ...pl.actors.map((a) => a.who)])];
  const moodOf = (who: string): Mood => { const own = pl.moodAt?.(who, Math.round(dur * 0.35)); return own ?? "neutral"; };
  // who the narration is about: whoever acts, or the one the camera is on, or the first of them
  const named = pl.shot.cam?.find((k) => k.on)?.on, lead = say ?? pl.shot.steps?.[0]?.who ?? pl.shot.actions?.find((a) => a.who)?.who ?? (named && ids.includes(named) ? named : undefined) ?? Object.keys(pl.shot.actors ?? {})[0] ?? pl.actors[0]?.who;
  const taken: { a: number; b: number; name: string }[] = [], sayMood = say ? moodOf(say) : "neutral";
  // the one who matters is planned first; the others keep out of what is going on already
  for (const who of [...ids].sort((a, b) => Number(b === lead) - Number(a === lead))) {
    const N = natureOf(t, who), R = (s: string) => rand(seed, `act.${who}.${s}`), mood = moodOf(who), part: Part = who === say ? "talk" : say ? "hear" : who === lead ? "lead" : "idle";
    const p: Plan = { beats: [], nods: [], steps: [], bumps: [], part, mood }, d = Math.round(9 * N.slow);
    const free = (name: Name, a: number, b: number) => !taken.some((q) => q.name === name && q.a < b && q.b > a), add = (name: Name, f: number, hold: number, w: number, quick = 1) => { p.beats.push({ f, d: Math.max(5, Math.round(d * quick)), w: Math.min(1.03, w * (part === "talk" ? Math.max(0.96, N.size) : N.size)), go: G[name], name }); taken.push({ a: f - d, b: f + hold, name }); };
    // nobody freezes in a gesture they hold for long: it sinks a little and lives on
    const ease = (name: Name, f: number, hold: number, w: number) => { if (hold > 20) p.beats.push({ f: Math.round(f + hold * 0.72), d: Math.round(hold * 0.5), w: w * 0.5, go: G[name], name }); };
    const pick = (list: Name[], k: number, a: number, b: number, not?: string): Name => { for (let i = 0; i < list.length; i++) { const n = list[(k + i) % list.length]; if (n !== not && free(n, a, b)) return n; } return list[k % list.length]; };
    const rest = (f: number) => p.beats.push({ f, d: Math.round(d * 1.35), w: 0, go: {}, name: "rest" });
    if (part === "talk") {
      const V = TALK[mood] ?? TALK.neutral; let k = Math.floor(R("first") * 5), was: string | undefined;
      hits.forEach((h, i) => {
        const next = hits[i + 1]?.f ?? said + 4, name = pick(h.big ? V.big : V.small, k++, h.f - d, h.f + 14, was); was = name; add(name, h.f, 14, h.big ? 1 : 0.86, h.big ? 0.8 : 1); p.bumps.push(h.f);
        // the hand rides on the word, then comes half way down before the next one; it goes home when there is time to
        const hold = Math.round((h.big ? 17 : 11) * N.slow), gap = next - h.f; if (gap > hold + d * 2.6) rest(h.f + hold + Math.round(d * 1.35)); else if (gap > 22) p.beats.push({ f: Math.round(h.f + gap * 0.52), d: Math.round(gap * 0.3), w: 0.4, go: G[name], name });
      });
      for (let i = 0, x = R("foot") < 0.5 ? 1 : -1; i < hits.length; i++) { const f = hits[i].f + 4, next = hits[i + 1]?.f ?? dur, add2 = (at: number) => { p.steps.push({ f: at, d: Math.round(15 * N.slow), x }); x = -x; }; if (i % 2 === 0 || next - f > 44) add2(f); if (next - f > 74) add2(f + Math.round((next - f) * 0.55)); }
      for (let f = said + 6, i = 0; f < dur; f += 44, i++) add(pick(["clasp", "look1", "hip"], i, f, f + 30), f + 10, 26, 0.7);
    } else if (part === "hear") {
      hits.forEach((h, i) => { const f = h.f + 7 + Math.round(R(`lag${i}`) * 7); if (sayMood === "angry" && /angry|stern/.test(mood)) p.nods.push({ f, k: 0.9, no: true }); else p.nods.push({ f, k: i % 3 === 1 ? 0.6 : 1 }); });
      const hit = hits.find((h) => h.big) ?? hits[0], V: Name[] = N.beast ? ["sky", "floor"] : mood === "neutral" || mood === "happy" ? TAKES[sayMood] ?? TAKES.neutral : /angry|stern/.test(mood) ? (["fists", "hip"] as Name[]) : mood === "sad" ? (["sigh", "heart"] as Name[]) : (["wring", "guard"] as Name[]);
      if (hit) { const f = hit.f + 10 + Math.round(R("take") * 6), hold = Math.round(28 * Math.min(1.1, N.slow)); const how = pick(V, Math.floor(R("how") * 2), f, f + hold); add(how, f, hold, 0.85, 1.1); ease(how, f, hold, 0.85); rest(f + hold + d); p.takes = { f: hit.f + 5, mood: ({ angry: "nervous", sad: "sad", shock: "shock", happy: "happy" } as Partial<Record<Mood, Mood>>)[sayMood] ?? mood };
        for (let g = f + hold + d + 26, i = 0; g < dur - 6; g += Math.round(58 * Math.sqrt(N.slow)), i++) { const how = pick(V, i + 1, g, g + 34); add(how, g, 34, 0.7, 1.3); ease(how, g, 34, 0.7); rest(g + 34 + d); } }
      for (let f = 14 + Math.round(R("foot") * 34), x = R("side") < 0.5 ? 1 : -1; f < dur; f += Math.round(36 + R(`s${f}`) * 14)) { p.steps.push({ f, d: Math.round(17 * N.slow), x }); x = -x; }
    } else {
      // small things one after the other: the one the story is about does more of them, and bigger
      const own: Name[] = N.beast ? ["floor", "look1", "sky", "look2", "peer"] : [...N.work, ...(N.old ? (["ache"] as Name[]) : N.young ? (["swing", "wonder"] as Name[]) : []), ...(IDLE[mood] ?? IDLE.neutral)], every = (part === "lead" ? 40 : 52) * mix(1, N.slow, 0.45); let k = part === "lead" && !N.beast ? own.length - (IDLE[mood] ?? IDLE.neutral).length + 2 * Math.floor(R("first") * 3) : Math.floor(R("first") * own.length), was: string | undefined;
      for (let f = Math.round((part === "lead" ? 11 : 16) + R("start") * (part === "lead" ? 6 : 16)), i = 0; f < dur + 20; i++) {
        const hold = Math.round((13 + R(`h${i}`) * 10) * N.slow), name = pick(own, k++, f - d, f + hold, was); was = name; add(name, f, hold, part === "lead" ? 1 : 0.85, 1.15); ease(name, f, hold, part === "lead" ? 1 : 0.85); if (i % 2) rest(f + hold + d); const on = Math.round(every * (0.85 + R(`e${i}`) * 0.3)), eye = f + Math.round(on * 0.55);
        // the eyes go somewhere while the hands stay in what they do
        if (on > 30) { const look = pick(["look1", "look2", "floor"], i + Math.floor(R("eye") * 3), eye - d, eye + 12, name); p.beats.push({ f: eye, d: Math.max(6, d), w: 0.8 * N.size, go: G[look], name: look, keep: true }); taken.push({ a: eye - d, b: eye + 12, name: look }); }
        f += on;
      }
      for (let f = 22 + Math.round(R("foot") * 30), x = R("side") < 0.5 ? 1 : -1; f < dur; f += Math.round((40 + R(`s${f}`) * 18) * Math.sqrt(Math.min(1.2, N.slow)))) { p.steps.push({ f, d: Math.round(17 * N.slow), x }); x = -x; }
    }
    // nobody waits longer than a second for something to do: a look, with the hands left as they are
    { const at = [0, ...p.beats.map((b) => b.f), ...p.nods.map((n) => n.f), dur].sort((a, b) => a - b); at.forEach((f, i) => { const n = i ? Math.floor((f - at[i - 1]) / 34) : 0; for (let j = 1; j <= n; j++) { const g = Math.round(at[i - 1] + ((f - at[i - 1]) * j) / (n + 1)), look = pick(j % 2 ? ["look1", "floor", "look2"] : ["look2", "look1", "floor"], Math.floor(R(`gap${g}`) * 3), g - d, g + 14); p.beats.push({ f: g, d: Math.max(6, d), w: (part === "hear" ? 0.65 : 0.75) * N.size, go: G[look], name: look, keep: true }); taken.push({ a: g - d, b: g + 14, name: look }); } }); }
    p.beats.sort((a, b) => a.f - b.f); out.set(who, p);
  }
  if (m.size > 6) m.clear(); m.set(key, out); return out;
}

/** where the beats have the arms, the back and the head at frame g */
function beatAt(list: readonly Beat[], g: number, how?: (g: number, b: Beat) => number): { n: [number, number]; f: [number, number]; nk: number; fk: number; lean: number; head: number; turn: number; finger: number; dip: number; v: Vec } {
  const o = { v: { N: [0, 0, 0], F: [0, 0, 0], Nk: 0, Fk: 0 } as Vec, n: [0, 0] as [number, number], f: [0, 0] as [number, number], nk: 0, fk: 0, lean: 0, head: 0, turn: 0, finger: 0, dip: 0 };
  for (const b of list) {
    if (g <= b.f - b.d) break; const e = how ? how(g, b) : stroke(g, b.f, b.d), w = b.w;
    const arm = (at: [number, number], k: number, to?: [number, number]): [[number, number], number] => { if (b.keep) return [at, k]; if (!to || !w) return [at, mix(k, 0, clamp(e))]; if (k < 0.02) return [to, mix(k, w, e)]; return [[mix(at[0], to[0], e), mix(at[1], to[1], e)], mix(k, w, e)]; };
    [o.n, o.nk] = arm(o.n, o.nk, b.go.n); [o.f, o.fk] = arm(o.f, o.fk, b.go.f);
    if (!b.keep) for (const [h, k] of [["N", "Nk"], ["F", "Fk"]] as const) { const to = b.go[h]; if (!to || !w) o.v[k] = mix(o.v[k], 0, clamp(e)); else { if (o.v[k] < 0.02) o.v[h] = to; else o.v[h] = [0, 1, 2].map((i) => mix(o.v[h][i], to[i], e)) as P3; o.v[k] = mix(o.v[k], w, e); } }
    const all = !b.keep || (b.name === "own" && b.go.lean !== undefined); if (all) o.lean = mix(o.lean, (b.go.lean ?? 0) * w, e); o.head = mix(o.head, (b.go.head ?? 0) * w, e); o.turn = mix(o.turn, (b.go.turn ?? 0) * w, e); o.finger = mix(o.finger, b.keep ? o.finger : w ? b.go.finger ?? 0 : 0, clamp(e)); if (all) o.dip = mix(o.dip, (b.go.dip ?? 0) * w, e);
  }
  return o;
}

/** hands that are busy with the pose itself */
const KEEPS = /^(?:phone|read|drink|cry|holdUp|fingerUp|think|hide|beg|kneel|crouch|tiptoe|fallen|kick|kickBack|jumpUp|slump|frozen)$/;

/** how far a lean takes a head to the side, as a share of its height over the feet (measured on the styles' own bodies) */
const LEANT = 0.4;
export type PerformIn = { timeline: SceneTimeline; scene: Scene; index: number; dur: number; /** 0..1 how much of the body a bind, a hug or a dance has */ bound?: number; /** a panel shows only a face: the arms keep still */ faceOnly?: boolean; /** the pose now, when something was laid over the actor's own (a role at its work, a stoop) */ pose?: Pose; /** that something works with the hands */ handsBusy?: boolean };
/** Somebody as they act in this frame: the pose, the eyes, the face and the weight. The same actor back when nothing is free to act. Never throws. */
export function perform(a: ActorNow, pl: Play, o: PerformIn): ActorNow {
  try { return act(a, pl, o, o.timeline.gen === 2 ? ways()?.(a, pl, o, natureOf(o.timeline, a.who)) : undefined); } catch { return o.pose ? { ...a, pose: o.pose } : a; }
}
/**
 * A new reel is acted in the manner of its style (manner/ways.ts): when a pose is struck, how it gets there, what stands
 * between two lines and what a listener does. It is laid into the performance below, which keeps hands out of faces and
 * feet on the floor for all of them. Null: as in an old reel. It arrives with the style (lens.ts), never with the first page.
 */
export type Ways = {
  /** the frame of the shot whose pose stands now */ g: number; plan: Plan;
  /** 0..1 (and past it) how far a beat has come */ stroke: (g: number, b: Beat) => number;
  /** a share of today's sway, breath, weight, throb on the word, and of the smoothing of the hands */ sway: number; weight: number; bump: number; soft: boolean;
  /** frames the eyes go before the head, and what one nod is at u 0..1 */ lead: number; nod: (u: number) => number; /** the length of a step and the swing of the arms, shares of the body's own */ gait: { step: number; arms: number }; still: number; /** a pose as this style strikes it */ of: (name: string) => Pose; /** a fall in this style's own time */ pz?: Play["act"]["pose"][string]; /** a big act has its hands here, `k` of the way */ hands?: { N?: P3; F?: P3; on?: { n?: MarkName; f?: MarkName }; k: number }; /** what another one is doing */ beatsOf: (q: ActorNow) => Beat[] | undefined; /** how much of a lean goes across the picture: a bent line from the foot to the hand */ tilt: number;
  /** the pose the direction gave, struck in this style's time, how much of it has come, and how much of an act is let go again */ pose: Pose; e: number; gone: (j: number) => number | null;
  /** frames and strength of the breath the other way */ wind: number; ant: number;
  /** laid over it all: the bounce, the body in an action, the arms of a walk */ add: { x: number; dip: number; roll: number; lean: number; head: number; turn: number; hip: number; armN: [number, number]; armF: [number, number] };
};
type WaysOf = (a: ActorNow, pl: Play, o: PerformIn, N: Nature) => Ways | null;
let own: WaysOf | undefined;
/** (a script takes them from the file, a page from the style's download) */
function ways(): WaysOf | undefined {
  if (own) return own; if (lensHere()) return (own = (lensKit() as { waysOf?: WaysOf }).waysOf); if (typeof window !== "undefined") return undefined;
  const node = (process as unknown as { getBuiltinModule(n: string): { createRequire(f: string): (p: string) => { waysOf: WaysOf } } }).getBuiltinModule("node:module");
  return (own = node.createRequire(`${process.cwd()}/package.json`)("./src/remotion/stage/manner/ways.ts").waysOf);
}
function act(a: ActorNow, pl0: Play, o: PerformIn, Y?: Ways | null): ActorNow {
  const pl = Y ? { ...pl0, g: pl0.from + Y.g, ...(Y.pz ? { act: { ...pl0.act, pose: { ...pl0.act.pose, [a.who]: Y.pz } } } : {}) } : pl0, poseNamed = (n: string): Pose => Y?.of(n) ?? POSES[n] ?? POSES.stand;
  const p0 = Y?.pose ?? o.pose ?? a.pose, still: ActorNow = Y || o.pose ? { ...a, pose: p0 } : a, bound = o.bound ?? 0;
  if (bound > 0.95 || a.lift || pl.shot.routine || pl.shot.combat || Math.abs(p0.lean) > 45 || a.spot.endsWith(".mouth")) return still;
  const fps = o.timeline.fps || 30, frame = pl.g - pl.from, K = 30 / fps, plan = Y ? Y.plan : planShot(pl, o.timeline, o.scene, o.index, o.dur).get(a.who); if (!plan) return still;
  const N = natureOf(o.timeline, a.who), g = frame, done = Math.max(pl.act.pose[a.who]?.w ?? 0, pl.act.pose[a.who]?.under?.w ?? 0), T = pl.touch?.[a.who], hand = Math.max(T?.k ?? 0, clamp(done * 2)), walk = a.walking ? Math.min(clamp(a.moveT * 9), clamp((1 - a.moveT) * 9)) : 0, seated = p0.hip < 100, standing = p0.hip > 180;
  const name = plainName(a.act?.name ?? "stand"), age = a.act ? (pl.g - a.act.at) * K : 999, struck = STRUCK[name];
  // ── the act they were given, struck and let go ──
  // (an action has the arms for itself; as it lets them go they go on to rest, not back into an act long over)
  let p: Pose = p0; const goneAt = (j: number) => (struck ? (Y?.gone(j) ?? letGo(name, age + j * K, N.slow)) * (1 - clamp(done)) : 0), gone = goneAt(0);
  if (struck && age < 200) {
    const s = Math.sin, hot = 1 - gone;
    if (name === "wave") p = { ...p, armN: [p.armN[0] + s(age / 3.2) * 4 * hot, p.armN[1] + s(age / 2.7) * 17 * hot] };
    else if (name === "clap") { const c = (0.5 + 0.5 * s(age / 1.9)) * hot; p = { ...p, armN: [p.armN[0] - 6 * c, p.armN[1] - 34 * c], armF: [p.armF[0] + 4 * c, p.armF[1] + 14 * c] }; }
    else if (name === "laugh" && !Y) p = { ...p, lean: p.lean + (s(age / 1.7) * 2.6 + s(age / 11) * 6) * hot, head: p.head + (s(age / 1.7 + 0.8) * 3 - s(age / 11 + 0.5) * 7) * hot };
    else if (name === "cheer") p = { ...p, armN: [p.armN[0] - (1 + s(age / 2.8)) * 7 * hot, p.armN[1]], armF: [p.armF[0] - (1 + s(age / 2.8 + 0.7)) * 7 * hot, p.armF[1]] };
  }
  const hot0 = p, rest = POSES[seated ? (p0.legN[1] < -40 ? "ground:idle" : "sit") : "stand"]; if (gone > 0) { const q = blendPose(p, rest, gone * (1 - struck![1])); p = { ...q, legN: p.legN, legF: p.legF, hip: p.hip }; }
  if (name === "fingerUp") p = { ...p, armN: [p.armN[0], p.armN[1] + Math.sin(g / 4.2) * 5] };
  if (name === "cry") p = { ...p, lean: p.lean + Math.sin(g / 2.6) * 1.6 * (0.5 + 0.5 * Math.sin(g / 17)), head: p.head + Math.sin(g / 2.6 + 0.6) * 2 };
  // ── before a new pose: a breath the other way; after it, the arms go on a little ──
  const wait = a.act?.next !== undefined ? (a.act.next - pl.g) * K : 99, since = Math.min(age, a.walking && a.set !== undefined ? (pl.g - a.set) * K : 999), W7 = Y?.wind ?? 7, ant = hand < 0.1 ? (Y?.ant ?? 1) * (wait > 0 && wait < W7 ? Math.sin((Math.PI * (W7 - wait)) / W7 * 0.5) : since >= 0 && since < 7 && !(a.act && a.went !== undefined && Math.abs(a.act.at - a.went) < 2) ? 1 - smooth(since / 7) : 0) * (1 - bound) : 0, settle = !Y && age >= 9 && age < 34 ? Math.exp(-(age - 9) / 6) * Math.sin((age - 9) / 2.4) : 0;
  // (what the hands were at is put away in good time before the new pose, and nothing else begins until it stands)
  const leave = (j: number) => { if (bound > 0.5) return 0; const w = wait - j * K, s = since + j * K; return Math.min(0.999, w < 12 ? smooth(1 - w / 12) : a.act && a.act.at > 0 && !(a.went !== undefined && Math.abs(a.act.at - a.went) < 2) ? 1 - smooth(s / 9) : 0); };
  // ── what is free to act ──
  const given = !struck && (KEEPS.test(name) || p0.armN[1] > 128), arms = (1 - bound) * (1 - clamp(hand * 1.6)) * (1 - walk) * (a.ride || o.faceOnly || o.handsBusy || given ? 0 : struck ? gone : 1) * (1 - leave(0)), armsAt = (j: number) => (arms < 0.001 ? arms : ((arms / (1 - leave(0))) * (1 - leave(j)) * (struck ? goneAt(j) : 1)) / (struck ? gone : 1)), head = (1 - bound) * (T && /^self\.(?:ear|mouth|eyes|face|head|cheek|nose)/.test(T.target ?? "") ? 1 - (T.k ?? 0) : T?.kind === "look" ? 0.3 : 1) * (name === "facepalm" || name === "cry" ? gone : 1), body = (1 - bound) * (1 - walk) * (a.ride ? 0 : 1);
  // hands that carry something: the free one talks
  const beats = a.held ? (plan.free ??= plan.beats.map((b) => (b.go.n && !b.go.f && !b.go.F ? { ...b, go: { ...b.go, n: undefined, f: b.go.n } } : b))) : seated ? (plan.sits ??= plan.beats.map((b) => { const go = b.name === "rest" || b.name === "own" ? undefined : SIT[b.name]; return go ? { ...b, go } : b; })) : plan.beats, own = a.held ? 0.25 : 1, sit = seated ? 14 : 0, seen = new Map<number, ReturnType<typeof beatAt>>(), beat = (f: number) => { let q = seen.get(f); if (!q) seen.set(f, (q = beatAt(beats, f, Y?.stroke))); return q; };
  const B = beat(g), lag = beat(g - 2), first = beat(g + (Y?.lead ?? 2));
  /** the arms `j` frames from now, before anything small is laid over them */
  const armsNow = (j: number): [[number, number], [number, number]] => {
    const N1 = beat(g + j), L1 = beat(g + j - 2), k = armsAt(j), gj = goneAt(j) * (1 - (struck?.[1] ?? 0)), q = j && gj !== gone * (1 - (struck?.[1] ?? 0)) ? blendPose(hot0, rest, gj) : p;
    const put = (c: [number, number], to: [number, number], late: [number, number], k1: number, k2: number): [number, number] => [mix(c[0], to[0], k1 * k), mix(c[1], (k2 > 0.02 ? late[1] : to[1]) + sit, clamp(k2, 0, 1.12) * k)];
    // on a sofa a hip has no room for a hand
    return [put(q.armN, seated && N1.n[0] < 0 ? [14, 70] : N1.n, seated && N1.n[0] < 0 ? [14, 70] : L1.n, N1.nk * own, L1.nk * own), put(q.armF, seated && N1.f[0] < 0 ? [10, 66] : N1.f, seated && N1.f[1] < 0 ? [10, 66] : L1.f, N1.fk, L1.fk)];
  };
  const [armN, armF] = armsNow(0);
  // ── the head: it leads; a listener nods, somebody against it shakes it ──
  let nod = 0, no = 0; for (const n of plan.nods) { const u = (g - n.f) / (20 * N.slow); if (u > 0 && u < 1) { const e = Math.sin(Math.PI * u) * n.k; if (n.no) no += Math.sin(u * Math.PI * 4) * 13 * e; else nod += Y ? Y.nod(u) * n.k : (1 - Math.cos(u * Math.PI * 4)) * 4.6 * e; } }
  // …the voice goes through the whole body of whoever speaks: down on the word, up after it
  let bump = 0; for (const f of plan.bumps) { const u = (g - f + 5) / 16; if (u > 0 && u < 1) bump += Math.sin(Math.PI * u) * (1 - u * 0.5) * (Y?.bump ?? 1); }
  const mood: Mood = a.mood === "neutral" && plan.takes && g >= plan.takes.f ? plan.takes.mood : a.mood, hang = (m: Mood): [number, number] => ({ sad: [4, 7], angry: [3, -1], stern: [0, 0], nervous: [-3, 3], shock: [-5, -3], happy: [-1.5, -2], sleepy: [4, 8] } as Partial<Record<Mood, [number, number]>>)[m] ?? [0, 0], plain = given ? 0.3 : struck ? mix(0.3, 1, gone) : 1;
  // (a mood takes the body along over a few frames, the face alone changes at once)
  let M: [number, number] = [0, 0]; for (let j = 0; j < 10; j++) { const own = g - j < 0 ? a.mood : pl.moodAt?.(a.who, g - j) ?? a.mood, h = hang(own === "neutral" && plan.takes && g - j >= plan.takes.f ? plan.takes.mood : own); M = [M[0] + h[0] / 10, M[1] + h[1] / 10]; }
  const chuckle = mood === "happy" && plan.part !== "idle" ? Math.max(0, Math.sin(g / 23 + a.who.length)) ** 3 * Math.sin(g / 1.9) * (Y?.sway ?? 1) : 0;
  // ── the weight ──
  let x = 0, over = 0; for (const s of plan.steps) { const u = clamp((g - s.f + s.d) / s.d); if (!u) break; x = mix(x, s.x, smooth(u)); over = Math.sin(Math.PI * u); }
  // whoever stops takes a moment to come to rest over their feet, whoever starts leans into it
  const went = a.went !== undefined ? (pl.g - a.went) * K : -1, stop = went >= 0 && went < 24 && !a.walking ? Math.exp(-went / (5 * N.slow)) * Math.sin(went / (3.1 * N.slow)) * (1.2 + N.heavy) : 0, off = a.walking && a.moveT < 0.35 ? Math.sin(Math.PI * clamp(((pl.g - (a.set ?? pl.g)) * K) / 12)) : 0;
  const slowly = Math.sin(g / (19 * N.slow) + rand(pl.seed, `s.${a.who}`) * 6.28) * (Y?.sway ?? 1), W = body * (standing ? 1 : 0), amp = 0.044 * (Y?.weight ?? 1) * (1 + N.heavy * 0.35) * (N.old ? 0.85 : 1);
  const turned = pl.turnedAt?.(a.who, a.face) ?? 0;
  // the turn to the side goes with the act, not with wherever the arms are on their way
  const NP = poseNamed(a.act?.name ?? "stand"), WP = poseNamed(a.act?.was ?? "stand"), sideOf = (q: Pose, k: number) => outward(q) * (1 - k), sideNow = mix(sideOf(WP, a.act?.was ? letGo(a.act.was, (a.act.at - (a.act.wasAt ?? -999)) * K, N.slow) : 1), sideOf(NP, gone), smooth(age / (strikeLen(WP, NP) + 1)));
  // an action comes over the pose and leaves it the same way: the hands go from the one place to the other
  const pz = pl.act.pose[a.who], AP = pz && pz.w > 0.02 && pz.w < 1 ? POSES[pz.name as keyof typeof POSES] : undefined, acted = AP ? { from: pz!.under && pz!.under.w > 0.5 ? POSES[pz!.under.name as keyof typeof POSES] ?? NP : gone > 0.5 ? rest : NP, to: AP, k: pz!.w, e: pz!.w } : undefined;
  const life: Life = {
    side: mix(sideNow, outward(p0), clamp(done)), ...((Y ? Y.e < 0.999 : age < strikeLen(WP, NP)) && WP !== NP && done < 0.02 ? { strike: { from: a.act?.was && letGo(a.act.was, (a.act.at - (a.act.wasAt ?? -999)) * K, N.slow) > 0.5 ? POSES.stand : WP, to: NP, k: Y ? clamp(Y.e) : age / strikeLen(WP, NP), ...(Y ? { e: clamp(Y.e) } : {}) } } : {}),
    ...(acted ? { strike: acted } : {}),
    ...(struck && done < 1 ? { hand: { by: NP, k: 1 - clamp(done) } } : {}),
    x: fin((x * amp + slowly * 0.004) * W), z: fin((stop * 0.03 - ant * 0.012 + (B.lean > 0 ? 0.0011 : 0.0006) * B.lean * arms) * W), dip: fin((over * 0.008 + 0.006 + bump * 0.011 * N.size + B.dip * 0.006 * arms + ant * 0.022 + Math.abs(stop) * 0.012 + chuckle * 0.004) * W),
    roll: fin((-x * 4 + slowly * 1.3) * body * (seated ? 0.8 : 1)), turn: fin((first.turn * (o.faceOnly ? 0.4 : 1) * (N.beast ? 2.3 : 1) + no + (plan.part === "talk" ? Math.sin(g / 31 + 1) * 5 * (Y?.sway ?? 1) : 0)) * head * (1 - walk) * (struck ? mix(0.2, 1, gone) : 1)), front: turned * (1 - bound),
  };
  if (Y) { life.gait = Y.gait; life.still = Y.still; /* an arm grows with its touch and never at once */ if (T) life.grow = fin(clamp(T.k ?? 1)); const to = B.lean * Y.tilt * Math.max(arms, 0); life.x = fin(life.x + (Y.add.x - to * 0.0022) * W); life.roll = fin(life.roll - to); life.dip = fin(life.dip + Y.add.dip * W); life.roll = fin(life.roll + Y.add.roll * (1 - bound) * (a.ride ? 0.3 : 1)); life.turn = fin(life.turn + Y.add.turn * head); }
  // hands that carry something leave the talking to the other one
  // two heads close together: the weight does not rock one into the other
  if (a.at && life.x) { let gap = Infinity; for (const q of pl.actors) if (q.who !== a.who && q.at && !q.spot.startsWith("off") && Math.abs(q.y + q.at.head.y - a.y - a.at.head.y) < q.at.r + a.at.r) gap = Math.min(gap, Math.abs(q.x - a.x) - q.at.r - a.at.r); const k = clamp(gap / (a.at.r * 1.4)); if (k < 1) { life.x = fin(life.x * k); life.roll = fin((life.roll ?? 0) * k); } }
  const V = B.v, free0 = !a.held, tall = -(a.at?.top.y ?? -430 * a.scale), half = a.at?.half ?? 60 * a.scale;
  // (a new reel's people lean a long way: a neighbour's face is where their own sign has taken it)
  const leant = (q: ActorNow): number => { const b = Y?.beatsOf(q); if (!b || !q.at || q.walking || q.ride) return 0; const lean = beatAt(b, g, Y!.stroke).lean + (q.act ? Y!.of(q.act.name).lean * (1 - letGo(plainName(q.act.name), (pl.g - q.act.at) * K, N.slow)) : 0); return Math.sin((lean * Math.PI) / 180) * -q.at.head.y * LEANT * q.face; };
  // ... and no gesture goes into the next person's face or out of the picture: with no room on that side the hand stays by
  // its own chest, and the other one, on the open side, takes the gesture over
  const roomTo = (side: number) => { let r = side > 0 ? 1080 - 24 - a.x : a.x - 24; for (const q of pl.actors) if (q.who !== a.who && !q.spot.startsWith("off") && (q.x - a.x) * side > 0 && Math.abs(q.y - a.y) < 220) r = Math.min(r, Y ? (q.walking ? Infinity : Math.abs(q.x - a.x) - Math.max((q.at?.half ?? 60) * 0.8, (q.at?.r ?? 0) * 1.15 + Math.max(0, -leant(q) * side))) : Math.abs(q.x - a.x) - (q.at?.half ?? 60) * 0.8); return clamp((r - half * 0.9) / (0.36 * tall)); };
  /* (a new reel's wide arms come down sooner) */ const near = (r: number) => (Y ? r * r : r), rF = near(roomTo(a.face)), rN = near(roomTo(-a.face)), over2 = free0 ? smooth((rN - rF) * 2.5 - 0.2) * (1 - smooth(V.Nk * 4)) : 0, /* (close before their own chest, a little to its side: still seen, in nobody's face) */ tight = (to: P3, r: number): P3 => [mix(0.2, to[0], r), mix(to[1] > 0 ? -0.1 : clamp(to[1], -0.5, -0.24), to[1], r), mix(0.34, to[2], r)];
  // (it takes it over as far as it is free itself: never from one frame to the next)
  const took = over2 * V.Fk, share = took / Math.max(0.001, took + V.Nk), NV: P3 = [mix(V.N[0], Math.max(0.74, V.F[0]), share), mix(V.N[1], V.F[1], share), mix(V.N[2], 0.16, share)], fits = (r: number) => mix(0.85, 1, smooth((r - 0.15) / 0.4)), nF = fits(rF), nN = fits(rN), NK = [V.Nk + took, lag.v.Nk + over2 * lag.v.Fk].map((k) => Math.min(1.03, k) * nN), FK = [V.Fk, lag.v.Fk].map((k) => k * (1 - over2) * nF);
  life.hands = ([[0, tight(NV, rN), NK[0], NK[1]], [1, tight(V.F, rF), FK[0], FK[1]]] as const).flatMap(([by, to, k, k2]) => { const q = clamp(mix(k, k2, 0.4), -0.1, 1.08) * arms * (by || free0 ? 1 : 0.15); return Math.abs(q) > 0.004 ? [{ by, to: [to[0], to[1] * N.size, to[2]] as P3, k: fin(q) }] : []; });
  // (a big act of a style has places of its own for them)
  if (Y?.hands && !o.handsBusy && !a.ride) { const { k, ...at } = Y.hands, q = k * (1 - bound) * (1 - (T?.k ?? 0)); for (const by of [0, 1] as const) { const to0 = by ? at.F : at.N; if (!to0 || (!by && !free0) || q < 0.004) continue; const to: P3 = tight(to0, by ? rF : rN), was: { by: 0 | 1; to: P3; k: number } | undefined = life.hands?.find((h) => h.by === by), w: number = was ? clamp(q) : 1; life.hands = [...(life.hands ?? []).filter((h) => h.by !== by), { by, to: was ? (was.to.map((v: number, i: number): number => mix(v, to[i], w)) as P3) : to, k: fin(was ? mix(was.k, q, w) : q) }]; } }
  // ... or a hand lies on the body itself: a belly that aches with laughing, the heart (named places, found on every body by the solver)
  let touches: Touch[] | undefined; if (Y?.hands?.on && !o.handsBusy && !a.ride) { const on = Y.hands.on, q = clamp(Y.hands.k) * (1 - bound) * (1 - (T?.k ?? 0)); for (const [hand, to] of [[0, on.n], [1, on.f]] as const) if (to && (hand || free0) && q > 0.004) { (touches ??= []).push({ hand, to, k: q }); life.hands = life.hands?.map((h) => (h.by === hand ? { ...h, k: h.k * (1 - q) } : h)); } }
  // (whoever sits and has nothing to say in this shot rests their hands in the lap: a style's waiting hands are for people on their feet)
  const lapped = seated && !walk && pl.shot.say !== a.who ? 1 - clamp(acted ? pz!.w * 3 : 0) : 0; if (lapped) { life.hands = life.hands?.map((h) => ({ ...h, k: h.k * (1 - lapped) })); touches = touches?.map((h) => ({ ...h, k: (h.k ?? 1) * (1 - lapped) })); }
  // ... whatever pose they are in; an action or a touch goes where it is meant to go
  const mild = (1 - bound) * (1 - clamp(hand * 2)) * (1 - walk) * (1 - turned) * (1 - clamp(acted ? pz!.w * 3 : 0));
  if (mild > 0.02) { const l = pl.actors.filter((q) => q.who !== a.who && q.at && !q.ride && !q.spot.startsWith("off") && Math.abs(q.y - a.y) < 220 && Math.abs(q.x - a.x) < tall).map((q) => ({ x: fin((q.x + q.at!.head.x + leant(q) - a.x) * a.face), y: fin(a.y - q.y - q.at!.head.y), r: fin(q.at!.r * (Y ? 1.55 : 1.35) * mild) })); if (l.length) life.faces = l; }
  // the standing feet are planted: a pose that sets them a little apart would drag them over the floor
  // (…and a walk ends with both feet under them: no leg of the last step is brought in afterwards)
  const flat = went >= 0 && went < 10 && !a.walking && standing && NP.hip > 200 && Math.abs(NP.legN[1]) < 12 && Math.abs(NP.legF[1]) < 12 && Math.abs(NP.legN[0]) < 17 ? 1 : standing && !a.walking && p.hip < 246 && p.hip > 200 ? 1 - smooth((Math.max(...[p.legN[0], p.legN[1], p.legF[0], p.legF[1]].map(Math.abs)) - 15) / 12) : 0, S = POSES.stand, two = (q: [number, number], s: [number, number]): [number, number] => [mix(q[0], s[0], flat), mix(q[1], s[1], flat)];
  // (whose hands are in a pose of their own, a chin in thought, a cup, still lives under it: the back and the head go on)
  const back = given && !a.ride && !o.faceOnly ? 0.75 * (1 - bound) * (1 - clamp(hand * 1.6)) * (1 - walk) * (1 - ant) : struck ? Math.max(arms, 0.55 * (1 - bound) * (1 - clamp(hand * 1.6)) * (1 - walk) * (1 - ant)) : arms, big = N.beast ? 3 : 1;
  const lean1 = p.lean + (B.lean * back + nod * (plan.part === "hear" ? 0.45 : 0) + M[0] * plain + bump * 2.2 * N.size + slowly * 0.6 + chuckle * 1.3) * (1 - bound) * (a.ride ? 0.3 : 1) * (1 - walk) - ant * 5 + stop * 6 * body + off * 7 * (0.7 + N.heavy * 0.5) + settle * 1.8 * (1 - bound);
  // two who sit side by side and turn to each other keep their heads apart, however much one of them has to say or to bear
  const lean = (() => {
    if (!seated || !a.at || bound > 0.5) return lean1; const h = Math.max(60, a.at.hip.y - a.at.head.y); let most = 90;
    for (const q of pl.actors) if (q.who !== a.who && q.at && !q.walking && (q.x - a.x) * a.face > 0 && Math.abs(q.y - a.y) < 90) { const gap = (q.x + q.at.head.x - a.x - a.at.head.x) * a.face - (a.at.r + q.at.r) * 1.25; if (Math.abs(q.y + q.at.head.y - a.y - a.at.head.y) < (a.at.r + q.at.r)) most = Math.min(most, p0.lean + clamp((gap / (q.face === a.face ? 1 : 2) / h) * 57, -26, 90)); }
    return Math.min(lean1, most);
  })();
  const pose: Pose = {
    ...p, lean: fin(lean), head: fin(p.head + (first.head * back * big + M[1] * plain + nod + bump * 3 * N.size + chuckle * 1.2) * head * (1 - 0.6 * walk) + ant * 5 - stop * 5 * body - off * 4),
    armN: [fin(armN[0] - ant * 9 + settle * 5 * (1 - clamp(hand * 2)) * (a.ride ? 0 : 1) * (1 - bound)), fin(armN[1] - ant * 5 + (settle * 9 * (1 - clamp(hand * 2)) + stop * 12) * (a.ride ? 0 : 1) * (1 - bound))], armF: [fin(armF[0] - ant * 7 * (a.ride ? 0 : 1)), fin(armF[1] + (settle * 4 + stop * 12) * (a.ride ? 0 : 1) * (1 - bound))],
    legN: flat ? two(p.legN, S.legN) : p.legN, legF: flat ? two(p.legF, S.legF) : p.legF, hip: mix(p.hip, S.hip, flat), ...(!a.held && B.finger * arms > 0.05 ? { finger: Math.max(p.finger ?? 0, B.finger * arms) } : {}),
  };
  if (Y) { const k = (1 - bound) * (a.ride ? 0.3 : 1), h = k * (1 - clamp(hand * 1.6)) * (a.ride || o.handsBusy || a.held ? 0 : 1 - lapped); pose.lean = fin(pose.lean + Y.add.lean * k); pose.hip += fin(Y.add.hip * k); pose.head = fin(pose.head + Y.add.head * k * head); pose.armN = [fin(pose.armN[0] + Y.add.armN[0] * h), fin(pose.armN[1] + Y.add.armN[1] * h)]; pose.armF = [fin(pose.armF[0] + Y.add.armF[0] * h), fin(pose.armF[1] + Y.add.armF[1] * h)]; }
  // a drawn stage ends at the sides of the picture and no camera can go further back: whoever stands by its edge bows only as far as there is room
  if (Y && a.at && !a.ride && !walk && a.x > 0 && a.x < 1080 && !/^(?:clay|retro3d)$/.test(o.timeline.template)) {
    const to = Math.sign(pose.lean) * a.face, room = (to > 0 ? 1080 - a.x : a.x) - 30 - Math.max(half * 1.3, to > 0 ? a.at.box.r : -a.at.box.l), far = Math.sin((Math.min(60, Math.abs(pose.lean) + Math.abs(life.roll ?? 0) * 0.5) * Math.PI) / 180) * tall * 0.6;
    if (to && far > room) { const k = clamp(room / far, 0.2, 1); pose.lean = fin(pose.lean * k); life.roll = fin((life.roll ?? 0) * k); if ((life.x ?? 0) * to * a.face > 0) life.x = fin(life.x * k); }
  }
  // ── the eyes: at the speaker, away for a thought, where the head is going ──
  let look = a.look; if (!look[0] && !look[1]) {
    const sp = pl.speaker && pl.speaker.who !== a.who ? pl.speaker : undefined, others = pl.actors.filter((q) => q.who !== a.who && !q.spot.startsWith("off")), to = sp ?? (plan.part === "talk" ? others.sort((q, r) => Math.abs(q.x - a.x) - Math.abs(r.x - a.x))[0] : undefined), away = plan.part === "talk" && rand(pl.seed, `eye.${a.who}.${Math.floor(g / 38)}`) < 0.28;
    if (to && !away && Math.abs(first.turn) < 6) { const dy = (to.y + (to.at?.head.y ?? -430 * to.scale)) - (a.y + (a.at?.head.y ?? -430 * a.scale)); look = [clamp(((to.x - a.x) * a.face) / 260, -0.7, 0.7), clamp(dy / 420, -0.6, 0.6)]; }
    else look = [clamp(first.turn / 40, -0.8, 0.8), clamp(first.head / 24, -0.6, 0.7)];
  }
  // where the arms have just been and are about to be: a hand goes from the one place to the other (recipe/solve.ts), whatever the angles in between would say
  if (!walk && !life.strike && (Y?.soft ?? true)) { const off = ([[pose.armN, armN], [pose.armF, armF]] as const).map(([q, c]) => [q[0] - c[0], q[1] - c[1]]), near = [-3, -2, -1, 0, 1, 2, 3].map((j) => { const q = j ? armsNow(j) : [armN, armF]; return { armN: [q[0][0] + off[0][0], q[0][1] + off[0][1]] as [number, number], armF: [q[1][0] + off[1][0], q[1][1] + off[1][1]] as [number, number] }; }); if (near.some((q) => Math.max(Math.abs(q.armN[0] - pose.armN[0]), Math.abs(q.armN[1] - pose.armN[1]), Math.abs(q.armF[0] - pose.armF[0]), Math.abs(q.armF[1] - pose.armF[1])) > 3)) life.near = near; }
  return { ...a, pose, mood, look, life, ...(touches ? { touches } : {}) };
}
