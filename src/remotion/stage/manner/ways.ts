import type { Scene, SceneTimeline } from "../../schema";
import { beatMap } from "../beatmap";
import { natureOf, stressesOf, type Go, type Nature, type Part, type PerformIn, type Plan, type Stress, type Ways } from "../perform";
import type { ActorNow, Play } from "../play";
import { POSES, blendPose, type Mood, type Pose } from "../rig";
import { rand } from "../seed";
import { STRUCK, letGo, plainName, strike, strikeLen } from "../strike";
import { actingOf, bodyOf } from "../styles/figure/late";
import { recipeFor } from "../styles/figure/where";
import { mannerOf, signsOf, type ActKind, type Beat5, type Feeling, type Manner, type Signs } from "./index";
import { held, heldIn, rateAt } from "./clock";

export { heldIn } from "./clock";

/**
 * How people act: the manner of their style (its table and its signs in ./<id>.ts) made into a plan for
 * one shot, and read at one frame. stage/perform.ts lays it over the pose, with its own care for faces, floors and
 * neighbours. What a style decides here:
 *  - WHEN a pose is struck: on frames a pose begins on (clock.ts), with its own wind-up, way, overshoot, hold and settling;
 *  - WHAT a speaker does on the stressed words, how they stand between two signs, and after the last word;
 *  - what a listener does meanwhile, which is never nothing for long and never the speaker's own sign;
 *  - the breath, the bounce, the arms of a walk, and the body in an action (hands that meet are not touched: the solver has them).
 * A pure function of the shot and the frame.
 */
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t: number) => { const u = clamp(t); return u * u * (3 - 2 * u); }, mix = (a: number, b: number, t: number) => a + (b - a) * t;
const FEEL: Record<Mood, Feeling> = { neutral: "calm", sleepy: "calm", deadpan: "calm", happy: "glad", angry: "cross", stern: "cross", sad: "low", nervous: "scared", shock: "scared" };
/** which of the thirteen acts a pose is */
const KIND: Record<string, ActKind> = { startled: "shock", laugh: "laugh", cheer: "laugh", clap: "laugh", cry: "cry", facepalm: "cry", slump: "cry", give: "give", throw: "hit", swing: "hit", kick: "hit", sit: "sit", crouch: "sit", kneel: "sit", fallen: "fall", jumpUp: "jump", run: "run", think: "look", read: "look" };
/** the frame after its beginning on which somebody who falls is on the floor (stage/action.ts) */
const LAND = 7;
const DEED: Record<string, ActKind> = { give: "give", hit: "hit", kick: "hit", throw: "hit", drop: "shock", fall: "fall", catch: "take", lift: "jump" };

/** 0..1 how far a move of this style has come `t` frames after it began */
function way(m: Manner, ant: number, b: { wind: number; go: number; over: number; settle: number }, t: number): number {
  if (t <= 0) return 0; if (t < b.wind) return -ant * (m.ease === "soft" ? Math.sin((Math.PI / 2) * (t / b.wind)) : 1);
  const u = (t - b.wind) / b.go, after = t - b.wind - b.go, from = b.wind ? -ant : 0;
  if (m.ease === "set") { const at = [from, 0.55, 0.92, 1 + b.over, 1], k = clamp(u * 2, 0, 2) + clamp(after / Math.max(1, b.settle)) * 2, i = Math.min(3, Math.floor(k)); return mix(at[i], at[i + 1], Math.min(1, k - i)); }
  if (m.ease === "hard") return u < 1 ? mix(from, 1, u * u) : 1 + b.over * (1 - smooth(after / Math.max(1, b.settle * 2)));
  if (m.ease === "snap") return u < 1 ? mix(from, 1 + b.over, u < 0.3 ? (u / 0.3) * 0.7 : 0.7 + ((u - 0.3) / 0.7) * 0.3) : 1 + b.over * Math.cos((after / 5) * Math.PI) * Math.exp(-after / Math.max(1, b.settle * 0.9));
  return u < 1 ? mix(from, 1, smooth(u)) : 1 + b.over * Math.sin(Math.PI * clamp(after / Math.max(1, b.settle * 1.6)));
}

/** where the hands are in the bodies of a feeling, unless a style says otherwise */
const HANDS: Signs["big"] = {
  ashamed: { on: { n: "belly", f: "belly" } }, relieved: { on: { n: "heart" } }, tender: { on: { n: "heart", f: "heart" } }, giggle: { on: { n: "chest", f: "chest" } }, disgusted: { on: { n: "mouth" }, F: [0.24, 0.04, 0.95] },
  rage: { N: [0.66, -0.55, -0.25], F: [0.5, -0.4, 0.6] }, terror: { N: [0.62, 0.42, 0.3], F: [0.42, 0.5, 0.72] },
};
const plain = ({ N, F, ...b }: NonNullable<Signs["big"]["slip"]>): Partial<Pose> => b;
/** a pose of the directions in this style's own shape: only somebody who stands (or falls) takes it on */
const owns = new WeakMap<object, Record<string, Pose>>();
function shaped(S: Signs, name: string, low: boolean): Pose {
  const P = POSES[name] ?? POSES.stand, b = Object.hasOwn(S.big, name) && (!low || name === "fallen") ? S.big[name as "laugh"] : undefined; if (!b) return P;
  let m = owns.get(S); if (!m) owns.set(S, (m = {})); return (m[name] ??= { ...P, ...plain(b), hip: P.hip + (b.hip ?? 0) });
}

// ───────────── the plan of a shot ─────────────
const plans = new WeakMap<object, Map<string, Map<string, Plan>>>();
/** the sentences of a line, in frames */
function sentences(scene: Scene, hits: Stress[], said: number, fps: number): { a: number; b: number; hits: Stress[] }[] {
  const ends: number[] = [], w = scene.words ?? [], text = scene.voiceover ?? "", end = /[.!?।…]["'”’)]*$/;
  if (w.length) w.forEach((q) => { if (end.test(q.text.trim())) ends.push(q.end * fps); }); else { let n = 0; for (const q of text.split(/(?<=[.!?।…])\s+/)) { n += q.length + 1; ends.push((n / (text.length + 1)) * said); } }
  if (!ends.length || ends[ends.length - 1] < said - 10) ends.push(said); let a = 0;
  // (two words are no sentence of their own: they go with what follows)
  return ends.filter((b, i) => i === ends.length - 1 || b - (i ? ends[i - 1] : 0) > 0.7 * fps).map((b) => { const s = { a, b, hits: hits.filter((h) => h.f >= a - 3 && h.f < b + 1) }; a = b; return s; }).filter((s) => s.b - s.a > 6);
}
function planIn(pl: Play, t: SceneTimeline, scene: Scene, index: number, dur: number, who: string, N: Nature): Map<string, Plan> {
  const sh = pl.shot as object; let m = plans.get(sh); if (!m) plans.set(sh, (m = new Map())); const key = `${t.template}|${index}|${dur}|${pl.from}|${scene.audioDurationSec ?? ""}|${scene.words?.length ?? 0}`; let out = m.get(key); if (!out) { if (m.size > 6) m.clear(); m.set(key, (out = new Map())); }
  if (out.has(who)) return out;
  const M = mannerOf(t.template), S = signsOf(t.template), fps = t.fps || 30, r = rateAt(t, index), snap = (f: number) => Math.round(f / r) * r, said = Math.min(dur, (scene.audioDurationSec ?? dur / fps) * fps), say = pl.shot.say, hits = stressesOf(scene, dur, fps);
  const ids = [...new Set([...(t.characters ?? []).map((c) => c.id), ...(t.things ?? []).map((x) => x.id), ...Object.keys(pl.shot.actors ?? {}), ...pl.actors.map((a) => a.who)])], named = pl.shot.cam?.find((k) => k.on)?.on;
  const lead = say ?? pl.shot.steps?.[0]?.who ?? pl.shot.actions?.find((a) => a.who)?.who ?? (named && ids.includes(named) ? named : undefined) ?? Object.keys(pl.shot.actors ?? {})[0] ?? pl.actors[0]?.who;
  const R = (s: string) => rand(pl.seed, `in.${who}.${s}`), mood = pl.moodAt?.(who, Math.round(dur * 0.35)) ?? "neutral", feel = FEEL[mood] ?? "calm", part: Part = who === say ? "talk" : say ? "hear" : who === lead ? "lead" : "idle", nth = Math.max(0, Object.keys(pl.shot.actors ?? {}).indexOf(who));
  const p: Plan = { beats: [], nods: [], steps: [], bumps: [], part, mood }, B = M.acts.gesture, L = M.acts.look, slow = Math.sqrt(N.slow), W = (part === "talk" ? Math.max(0.96, N.size) : N.size);
  const len = (b: Beat5): { wind: number; go: number; settle: number } => ({ wind: b.wind ? Math.max(r, snap(b.wind * slow)) : 0, go: Math.max(r, snap(b.go * slow)), settle: Math.max(r, snap(b.settle * slow)) });
  // (the tables say how a pose is meant; a body seen from the front shows half of a lean, so it is given in full here)
  const deep = (go: Go): Go => ({ ...go, lean: (go.lean ?? 0) * 0.9 * (1 + M.size) * 0.75, dip: (go.dip ?? 0) * 2.2 });
  /** a sign that stands at f; `calm` without the wind-up */
  const add = (go: Go, f: number, w = 1, o: { calm?: boolean; keep?: boolean; b?: Beat5 } = {}) => {
    const b = o.b ?? B, q = len(b), at = snap(f), big = !o.calm && !o.keep && !!S.draw, wind = o.calm || big ? 0 : q.wind;
    // a coil of its own before a big one
    if (big) p.beats.push({ f: at - q.go, d: q.wind || r, w: 0.9 * W, go: deep(S.draw!), name: "own", wind: 0, over: 0, settle: r });
    p.beats.push({ f: at, d: q.go + wind, w: Math.min(1.08, w * W), go: deep(go), name: "own", wind, over: b.over, settle: q.settle, ...(o.keep ? { keep: true } : {}) });
  };
  const stand = (go: Go, f: number) => add(go, f, 1, { calm: true, b: { ...B, over: 0, go: Math.max(B.go, B.settle) } }), begin = (go: Go) => p.beats.push({ f: -40, d: 1, w: W, go: deep(go), name: "own", wind: 0, over: 0, settle: 1 });
  const only = (go: Go): Go => ({ head: go.head, turn: go.turn }), eyes = (turn: number, head: number, f: number) => add({ turn, head }, f, 1, { keep: true, b: L });
  if (N.beast) {
    // an animal says it with its head
    const l: Go[] = [{ head: 10, turn: 8 }, { turn: 30 }, { head: -10 }, { turn: -26 }]; let k = Math.floor(R("b") * 4); begin(l[k++ % 4]);
    for (let f = 14 + Math.round(R("b0") * 16); f < dur; f += Math.min(46, S.every)) add(l[k++ % 4], f, 1, { b: L, calm: true }); if (part === "hear") hits.forEach((h, i) => { if (i % 2 === 0) p.nods.push({ f: snap(h.f + 8), k: 1 }); });
  } else if (part === "talk") {
    const list = S.talk[feel], home = S.home[feel], T = beatMap(t).T; let k = Math.floor(R("first") * list.length); begin(home);
    const beatUp = (f: number) => Math.ceil((pl.from + f) / T - 1e-6) * T - pl.from;
    for (const s of sentences(scene, hits, said, fps)) {
      const long = s.b - s.a; let at: Stress[];
      if (M.talk.on === "beat") { at = []; for (let f = beatUp(Math.max(s.a + 8, 9)); f < s.b - 4; f += T * (M.talk.signs > 1 ? 2 : 3)) at.push({ f, big: at.length % 3 === 2 || at.length === 0 }); }
      else {
        // one clear sign a sentence, and one more for every stretch in which nothing new would be seen
        const n = Math.max(M.talk.signs, Math.ceil(long / (S.quiet[0] * fps * 1.05))), sorted = [...s.hits].sort((a, b) => Number(b.big) - Number(a.big) || a.f - b.f), far = B.wind + B.go + Math.min(B.hold, 14); at = [];
        if (M.talk.on === "end") sorted.sort((a, b) => b.f - a.f); for (const h of sorted) if (at.length < n && at.every((q) => Math.abs(q.f - h.f) >= far)) at.push(h); at.sort((a, b) => a.f - b.f);
        if (!at.length) at.push({ f: Math.min(s.b - 4, s.a + long * 0.4), big: false });
        // (two words that count may lie far apart: something new is still to be seen in between)
        for (let i = 0; i <= at.length && at.length < 9; i++) { const a = at[i - 1]?.f ?? s.a - far * 0.5, b = at[i]?.f ?? s.b, most = S.quiet[0] * fps; if (b - a > most * 1.45) { at.splice(i, 0, { f: Math.round(a + Math.min((b - a) / 2, most)), big: false }); } }
      }
      at.forEach((h, i) => {
        const go = list[k++ % list.length], next = at[i + 1]?.f ?? s.b + B.wind + B.go + 8, head = M.talk.with === "head" && !h.big && i % 2 === 1; add(head ? only(go) : go, h.f, h.big ? 1 : 0.92, head ? { keep: true, b: L } : {}); if (S.bump) p.bumps.push(h.f);
        const off = snap(h.f + Math.max(B.hold, r * 2) * slow), q = len(B); if (next - off > q.settle + q.wind + q.go + r && M.idle !== "none") stand(home, off + Math.max(q.settle, q.go));
      });
      // the head nods on every word that counts: with some it says more than the hands do
      if (M.talk.with === "head") s.hits.forEach((h) => p.nods.push({ f: snap(h.f - r), k: h.big ? 1.5 : 1.1 }));
    }
    // the line is over: they wait for what it does
    if (dur - said > B.go + 4) add(S.after[Math.floor(R("after") * S.after.length)], said + B.go + 2, 0.9, { calm: true });
  } else if (part === "hear") {
    const list = S.hear[feel], hit = hits.find((h) => h.big) ?? hits[Math.floor(hits.length / 2)], from = Math.floor(R("how") * list.length + nth) % list.length; let k = from; begin(list[k++ % list.length]);
    const sayMood = pl.moodAt?.(say!, Math.round(dur * 0.35)) ?? "neutral"; if (hit) p.takes = { f: snap(hit.f + 5), mood: ({ angry: "nervous", sad: "sad", shock: "shock", happy: "happy" } as Partial<Record<Mood, Mood>>)[sayMood] ?? mood };
    const answer = snap((hit?.f ?? said * 0.5) + 9 + R("lag") * 6), step = Math.round(S.every * (0.92 + R("e") * 0.16)), way1 = M.listener;
    if (way1 === "busy") {
      // small work of their own hands; on the word that counts it stops, and they look up
      const work = S.idle.filter((q) => (q.head ?? 0) > 8); for (let f = 6 + Math.round(R("w") * 8), i = nth; f < answer - 8; f += 26, i++) add(work[i % work.length], f, 0.9, { calm: true });
      add({ ...list[k++ % list.length], head: -3, turn: 0 }, answer, 1); for (let f = answer + 46, i = nth + 1; f < dur; f += step, i++) add(i % 2 ? work[i % work.length] : list[k++ % list.length], f, 0.95, { calm: true });
    } else if (way1 === "turnsHead") {
      eyes(0, 0, 4); p.nods.push({ f: answer, k: 1.2 }); for (let f = Math.max(14, answer - step), i = 0; f < dur; f += step, i++) add(list[k++ % list.length], f, 1, { calm: true, b: { ...L, go: L.go } });
    } else if (way1 === "bobs") {
      const T = beatMap(t).T, up = (f: number) => Math.ceil((pl.from + f) / T) * T - pl.from; for (let f = up(8), i = nth; f < dur; f += T * 2, i++) eyes(i % 2 ? 16 : -14, i % 2 ? 5 : -7, f); for (let f = up(answer); f < dur; f += T * 4) add(list[k++ % list.length], f, 1);
    } else {
      // stands, and answers once the word has reached them: by a pose, or slowly by the bow of a head
      if (way1 === "shadowAnswers") eyes(26, 0, Math.max(10, answer - 34));
      for (let f = Math.max(answer, 12); f < dur; f += step) add(list[k++ % list.length], f, 1, { calm: way1 !== "holdsPose" });
      for (let f = answer - step; f > 8; f -= step) add(list[k++ % list.length], f, 0.9, { calm: true });
      if (way1 === "still") p.nods.push({ f: snap(answer + 12), k: 0.8 });
    }
  } else {
    // nobody speaks for himself: one thing after the other, the one it is about first and more often
    // (in fear, or face to face with it, nobody passes the time with their hands on their hips)
    const tense = feel === "scared" || feel === "cross" && Object.keys(pl.shot.actors ?? {}).some((w) => [0.35, 0.8].some((q) => FEEL[pl.moodAt?.(w, Math.round(dur * q)) ?? "neutral"] === "scared")), grim = tense ? [...S.hear[feel], ...S.hear.scared].filter((q) => q.n?.[0] !== -42) : [];
    const l = grim.length ? grim : part === "lead" && FEEL[mood] !== "calm" ? [...S.idle.slice(0, 2), ...S.hear[feel], ...S.idle.slice(2)] : S.idle, step = Math.round(S.every * (part === "lead" ? 0.8 : 1)); let k = (Math.floor(R("first") * l.length) + nth) % l.length; begin(grim.length ? grim[nth % grim.length] : S.hear[feel][nth % S.hear[feel].length]);
    if (M.ease === "snap" && M.idle === "bounce") { const T = beatMap(t).T; for (let f = Math.ceil((pl.from + 6) / T) * T - pl.from + (nth % 2) * T; f < dur + 10; f += T * 4) { add(l[k++ % l.length], f, 1, { calm: part !== "lead" }); eyes(k % 2 ? 20 : -20, 4, f + T * 2); } }
    else for (let f = (part === "lead" ? 10 : 18) + Math.round(R("start") * 12); f < dur + 10; f += step) { add(l[k++ % l.length], f, 1, { calm: part !== "lead" }); if (step > 50 && M.idle !== "none") eyes((k % 2 ? 1 : -1) * 28, 2, f + step * 0.55); }
  }
  // a change of foot now and then, for those who have any weight
  if (S.weight) for (let f = 24 + Math.round(R("foot") * 40), x = R("side") < 0.5 ? 1 : -1; f < dur; f += Math.round((M.idle === "breathe" ? 100 : 62) * (0.9 + R(`s${f}`) * 0.3))) { p.steps.push({ f: snap(f), d: Math.round(17 * N.slow), x }); x = -x; }
  // nobody is still for longer than this style may hold a picture: the eyes and the head go somewhere
  const apart = (a: Go, b: Go): boolean => { const d = (p: readonly number[] | undefined, q: readonly number[] | undefined, o: readonly number[]) => Math.max(...[0, 1].map((i) => Math.abs((p ?? o)[i] - (q ?? o)[i]))); return (["N", "F"] as const).some((h) => !!a[h] !== !!b[h] || (a[h] && b[h] && Math.hypot(...a[h]!.map((v, i) => v - b[h]![i])) > 0.35)) || d(a.n, b.n, [6, 12]) > 32 || d(a.f, b.f, [-6, 2]) > 32 || Math.abs((a.lean ?? 0) - (b.lean ?? 0)) > 13; };
  // (only a sign that looks different from the one before it is something new to see)
  const told: { f: number }[] = []; p.beats.filter((b) => !b.keep).sort((a, b) => a.f - b.f).reduce<Go>((was, b) => { if (b.f > 0 && apart(was, b.go)) told.push(b); return b.go; }, p.beats[0]?.go ?? {});
  // (never on top of a look: the head would be pulled two ways)
  const looks = p.beats.filter((b) => b.keep).map((b) => b.f).sort((a, b) => a - b), free = (f: number): number => looks.reduce((q, x) => (Math.abs(q - x) < 12 ? x + 12 : q), f);
  { const most = S.quiet[part === "talk" ? 0 : 1] * fps * 0.6, at = [0, ...told.map((b) => b.f), dur].sort((a, b) => a - b); at.forEach((f, i) => { if (!i) return; const gap = f - at[i - 1], n = Math.floor(gap / most); for (let j = 1; j <= n; j++) add(S.shift[(i + j) % 2 ? 0 : 1], free(at[i - 1] + (gap * j) / (n + 1)), 1, { keep: true, b: { ...L, go: Math.max(L.go, B.go), /* (where the head leads, it has set out while the body still draws back: head and body against each other within three frames is a shiver, not a look) */ wind: M.ease === "snap" && S.lead ? 0 : L.wind } }); }); }
  p.beats.sort((a, b) => a.f - a.d - (b.f - b.d) || a.f - b.f); out.set(who, p); return out;
}

/** what one nod is: a retro doll drops its head once and brings it back in two pieces, others bow */
const NOD: Partial<Record<Manner["ease"], (u: number) => number>> = { hard: (u) => (u < 0.5 ? 15 : u < 0.75 ? 7 : 0), soft: (u) => Math.sin(Math.PI * u) * 9, set: (u) => (u < 0.7 ? 11 : 0), snap: (u) => Math.sin(Math.PI * u) * 14 };

/** What stage/perform.ts asks for. */
export function waysOf(a: ActorNow, pl: Play, o: PerformIn, N: Nature): Ways {
  const t = o.timeline, M = mannerOf(t.template), S = signsOf(t.template);
  const fps = t.fps || 30, K = 30 / fps, r = rateAt(t, o.index), f0 = pl.g - pl.from, planned = !!pl.shot.cam?.some((k) => k.lens), at0 = planned ? heldIn(t, o.index, f0, o.dur) : f0, /* the frame the given pose and place are of */ gP = pl.from + at0, g = Math.max(held(f0, r), at0 < f0 ? at0 : 0), G = pl.from + g, plan = planIn(pl, t, o.scene, o.index, o.dur, a.who, N).get(a.who)!, base = o.pose ?? a.pose;
  // ── the pose the direction gave, struck in this style's time ──
  const name = plainName(a.act?.name ?? "stand"), kind = KIND[name] ?? "gesture", B = M.acts[kind], seated = base.hip < 100, of = (n: string) => shaped(S, n, seated), NP = of(a.act?.name ?? "stand"), rest = POSES[seated ? (base.legN[1] < -40 ? "ground:idle" : "sit") : "stand"], stay = STRUCK[name];
  const relax = clamp(M.acts[kind].hold / 18, 0.75, 1.7), let2 = (n: string, age: number) => letGo(n, age, N.slow * relax), gone = (j: number) => (stay && a.act ? let2(name, (G + j - a.act.at) * K) : null);
  let pose: Pose = base, e = 1; if (a.act && a.act.at > pl.from - 60 && !a.walking) {
    const age = (G - a.act.at) * K, was = a.act.was ?? "stand", W0 = of(was), s0 = STRUCK[plainName(was)], WP = s0 ? blendPose(W0, rest, letGo(was, (a.act.at - (a.act.wasAt ?? -999)) * K) * (1 - s0[1])) : W0;
    e = age < 0 ? 0 : way(M, 0, { ...B, wind: 0, go: Math.max(r, B.go * Math.sqrt(N.slow)) }, age); const mine = blendPose(WP, NP, e), O0 = POSES[was] ?? POSES.stand, OP = POSES[a.act.name] ?? POSES.stand, OW = s0 ? blendPose(O0, rest, letGo(was, (a.act.at - (a.act.wasAt ?? -999)) * K) * (1 - s0[1])) : O0, theirs = blendPose(OW, OP, a.act.at > gP ? 0 : strike(clamp(((gP - a.act.at) * K) / strikeLen(O0, OP)))), more = kind === "sit" || kind === "fall" ? 0 : (clamp(M.size, 0.85, 1.3) - 1) * clamp(e) * (1 - (gone(0) ?? 0)), busy = 1 - clamp(2 * Math.max(pl.act.pose[a.who]?.w ?? 0, (pl.touch?.[a.who]?.k ?? 0)));
    const d = (x: number, y: number) => (x - y) * busy, two = (q: [number, number], x: [number, number], y: [number, number]): [number, number] => [q[0] + d(x[0], y[0]), q[1] + d(x[1], y[1])];
    pose = { ...base, lean: base.lean + d(mine.lean, theirs.lean) + (NP.lean - rest.lean) * more * busy, head: base.head + d(mine.head, theirs.head) + (NP.head - rest.head) * more * busy, armN: two(base.armN, mine.armN, theirs.armN), armF: two(base.armF, mine.armF, theirs.armF), legN: two(base.legN, mine.legN, theirs.legN), legF: two(base.legF, mine.legF, theirs.legF), hip: base.hip + d(mine.hip, theirs.hip) };
  }
  const own = (a.act?.name ?? "") as "laugh", shape = S.big[own] ?? HANDS[own]; let hands: Ways["hands"] = !seated && shape && (shape.N || shape.F || shape.on) && !a.walking ? { N: shape.N, F: shape.F, on: shape.on, k: clamp(e, 0, 1.06) * (1 - (gone(0) ?? 0)) * (1 - clamp(2 * (pl.act.pose[a.who]?.w ?? 0))) } : undefined;
  // ── a fall: held before it, down in this style's time (on the floor on the frame the blow is heard), and lying as this style lies ──
  let pz: { name: string; w: number } | undefined; const falls = pl.shot.actions?.find((x) => x.kind === "fall" && (x.to ?? x.who) === a.who);
  if (falls && !a.walking && !a.lift && !a.ride) {
    const F = M.acts.fall, c = (g - Math.round(falls.t * o.dur)) * K, from = LAND - Math.min(F.go, 9), old = c > 44, early = M.ease === "soft" ? F.wind + 6 : 3; /* (a soft style has no pose that is there all at once: the hands take the whole wind-up to go back) */
    if (c >= from - F.wind - (M.ease === "soft" ? 6 : 3) && c < 70 && (pl.act.pose[a.who] || c < 0)) {
      const W0 = a.act ? blendPose(of(a.act.was ?? "stand"), NP, clamp(e)) : rest, up = blendPose(W0, rest, gone(0) ?? 0), slip = { ...up, ...plain(S.big.slip ?? {}), hip: up.hip + (S.big.slip?.hip ?? 0) }, tip = clamp((c - from + F.wind + (M.ease === "soft" ? 6 : 3)) / early), down = c < from ? 0 : c >= LAND ? 1 : ((c - from) / (LAND - from)) ** (M.ease === "soft" ? 2 : 1.6), back = old ? smooth(clamp((70 - c) / 26)) : 1, w = Math.min(down, back);
      const wheel = M.ease === "snap" && c < LAND ? Math.sin(c * 0.95) * 0.55 * tip : 0, hop = c > LAND && c < LAND + F.settle ? Math.sin((Math.PI * (c - LAND)) / F.settle) * F.over * 60 : 0, P = blendPose(old ? up : blendPose(up, slip, M.ease === "soft" ? smooth(tip) : tip), of("fallen"), w);
      pose = { ...P, hip: P.hip + hop }; const q = S.big.slip; if (q && !old) hands = { N: q.N && [q.N[0], q.N[1] + wheel, q.N[2]], F: q.F && [q.F[0], q.F[1] - wheel, q.F[2]], k: tip * (1 - down) }; pz = { name: "fallen", w: old ? w : Math.max(w, tip * 0.9) };
    }
  }
  // ── on the floor nobody is a thing: the limbs that were flung up come to rest, the chest goes up and down, the head lifts for a look before they get up ──
  { const since = falls ? (g - Math.round(falls.t * o.dur)) * K - LAND - M.acts.fall.settle : name === "fallen" && a.act ? (G - a.act.at) * K - 14 : -1, rests = smooth(clamp(since / 16)) * (falls ? smooth(clamp((70 - LAND - M.acts.fall.settle - since) / 26)) : 1);
    if (rests > 0 && !a.walking && !a.lift && !a.ride && (falls ? !!pl.act.pose[a.who] : true)) { const P0 = POSES.fallen, half = (x: [number, number], y: [number, number], u: number): [number, number] => [x[0] + (y[0] - x[0]) * u * rests, x[1] + (y[1] - x[1]) * u * rests], b = Math.sin((G / fps / 2.6) * 6.28 + rand(pl.seed, `br.${a.who}`) * 6.28) * rests, look1 = Math.sin(Math.PI * clamp((since - 4) / 26)) * rests;
      const lowN = half(pose.armN, P0.armN, 0.55), lowF = half(pose.armF, P0.armF, 0.55); pose = { ...pose, lean: pose.lean + b * 0.8, head: pose.head + look1 * 16 + b, armN: [lowN[0] + b * 1.5, lowN[1] + b * 3 + look1 * 8], armF: [lowF[0], lowF[1] + b * 2], legN: half(pose.legN, P0.legN, 0.5), legF: half(pose.legF, [pose.legN[0], pose.legN[1]], 0.35), hip: pose.hip + b * 1.2 }; } }
  // ── a seat is taken in this style's own way: how the back stands, which foot is forward ── (whoever rides holds on, and whoever sits on the ground has no shins to swing)
  const sits = S.seat && seated && base.legN[1] > -40 && !a.ride && !a.lift && a.layer !== "ride" && !falls ? S.seat : undefined, sw = sits ? smooth(clamp((100 - base.hip) / 60)) * (1 - clamp(2 * (pl.touch?.[a.who]?.k ?? 0))) : 0;
  if (sits) pose = { ...pose, lean: pose.lean + sits.lean * sw, head: pose.head + sits.head * sw, legN: [pose.legN[0], pose.legN[1] + sits.n * sw], legF: [pose.legF[0], pose.legF[1] + sits.f * sw] };
  // ── laid over it all ──
  const add: Ways["add"] = { x: 0, dip: 0, roll: 0, lean: 0, head: 0, turn: 0, hip: 0, armN: [0, 0], armF: [0, 0] }, sec = G / fps, feel = FEEL[a.mood] ?? "calm"; if (sits) {
    // (nobody sits like a stone: every few seconds the weight goes over to the other side, the back and the head with it)
    const T = 1.8 + rand(pl.seed, `seat.${a.who}`) * 0.5, u = sec / T + rand(pl.seed, `seat0.${a.who}`), n = Math.floor(u), side = (i: number) => (i % 2 ? 1 : -1) * (0.7 + 0.3 * rand(pl.seed, `seat${i}.${a.who}`)), over = side(n) + (side(n + 1) - side(n)) * smooth(clamp((u - n) / 0.5));
    add.turn += (sits.turn + 10 * over) * sw; add.roll += (sits.roll + 2.2 * over) * sw; add.lean += 4 * (over - 0.8) * sw; /* (back into the seat and up again, never nearer to a neighbour's face) */ add.head -= 6 * over * sw;
  }
  if (M.idle === "breathe") { const b = Math.sin((sec / 4) * 6.28 + rand(pl.seed, `br.${a.who}`) * 6.28); add.dip += -0.002 * b; add.lean += b * 0.5; add.armN[1] += b * 1.4; }
  if (M.idle === "bounce") {
    // down on the beat; whoever listens goes up while the speaker goes down; fear does not bounce, and that is why it works
    const T = beatMap(t).T, k = ({ low: 0.3, scared: 0 } as Partial<Record<Feeling, number>>)[feel] ?? 1, own = (plan.part === "hear" ? 0.55 : plan.part === "talk" ? 1 : 0.7) * k * (a.held ? 0.6 : 1) * (N.old ? 0.7 : 1), at = (lag: number) => { const b = (G - lag) / T + (plan.part === "hear" ? 0.5 : 0); return { down: 0.5 + 0.5 * Math.cos(b * 6.283), side: Math.sin(b * Math.PI) }; }, q = at(0), h = at(2), h3 = at(3);
    add.dip += M.walk.bob * q.down * own; add.roll += q.side * 5 * own; add.head += (h.down - 0.5) * 9 * own; add.lean += (q.down - 0.5) * 4 * own; add.armN = [add.armN[0] + h3.side * 7 * own, add.armN[1] + (h3.down - 0.5) * 16 * own]; add.armF = [add.armF[0] - h3.side * 7 * own, add.armF[1] + (h3.down - 0.5) * 16 * own];
  }
  if (name === "laugh" && a.act && !a.walking) {
    const Q = S.shake, k = clamp(e) * (1 - (gone(0) ?? 0)), u = ((G - a.act.at) * K) / Q.len, w = M.ease === "hard" || M.ease === "set" ? (u % 1 < 0.5 ? 1 : -0.2) : Math.sin(u * 6.283);
    add.dip += Q.dip * (0.5 + 0.5 * w) * k; add.lean += Q.lean * w * k; add.head -= Q.head * w * k;
    // (nobody holds one laugh for a whole line: when it has lasted as long as this style may hold a picture they come up for air, and it takes them again)
    const on = u * Q.len - S.quiet[1] * 30 * 0.55, air = on > 0 ? 0.5 - 0.5 * Math.cos((on / 50) * 6.283) : 0; add.lean -= Math.sign(NP.lean || 1) * 9 * air * k; add.head -= Math.sign(NP.head || 1) * 6 * air * k; add.roll += (a.who.length % 2 ? 1 : -1) * 9 * air * k; /* (whoever faces us shows it by the side) */
  }
  if (a.walking && !a.ride) {
    // the count of the steps is the solver's own, so the arms and the head go with the feet
    let cyc: number | undefined; try { const rc = recipeFor(t, a.who); if (rc) cyc = actingOf(a, bodyOf(rc), { talk: 0, blink: false } as never).walk?.cyc; } catch { /* they walk as they are */ }
    const k = Math.min(clamp(a.moveT * 9), clamp((1 - a.moveT) * 9)), run = (a.stride?.vx ?? 0) > 15, W = S.stride, s = cyc === undefined ? 0 : Math.sin(cyc * 6.283), low = cyc === undefined ? 0 : 0.5 + 0.5 * Math.cos(cyc * 12.566), free = a.held ? 0 : k;
    add.lean += (M.walk.lean + (run ? 8 : 0)) * k * (a.way !== undefined && a.way < 0 ? -1 : 1); add.head += ((W.head ?? 0) - M.walk.lean * 0.5 + (low - 0.5) * M.walk.bob * 160) * k; add.roll += s * W.rock * k;
    // down on every step (the hip gives, the feet stay where they are)
    add.hip -= low * Math.max(0, M.walk.bob - 0.01) * 2.4 * base.hip * k;
    add.armN = [add.armN[0] + (W.n[0] - base.armN[0]) * free, add.armN[1] + (W.n[1] - base.armN[1]) * free]; add.armF = [add.armF[0] + (W.f[0] - base.armF[0]) * k, add.armF[1] + (W.f[1] - base.armF[1]) * k];
  }
  for (const x of pl.shot.actions ?? []) {
    const kind2 = x.to === a.who ? (x.kind === "give" ? "take" : x.kind === "throw" || x.kind === "hit" || x.kind === "kick" ? "shock" : undefined) : x.who === a.who ? DEED[x.kind] : undefined; if (!kind2) continue;
    // the body in an action: back before it, into it, held, and home; a big style goes further
    const b = M.acts[kind2], c = g - x.t * o.dur * K, big = M.size * (N.old ? 0.8 : 1); let v = 0; if (c < -b.go) v = -clamp((c + b.go + b.wind) / Math.max(1, b.wind)) ; else if (c < 0) v = way({ ...M }, 0, { ...b, wind: 0 }, c + b.go) * (b.wind ? 1 : 1); else v = c < b.hold ? 1 + b.over * Math.exp(-c / 4) : 1 - smooth((c - b.hold) / Math.max(4, b.settle * 2));
    const back = Math.max(0, -v), on = Math.max(0, v); if (kind2 === "give" || kind2 === "take") { add.lean += (Math.max(on, clamp(pl.touch?.[a.who]?.k ?? 0)) * S.into - back * 6) * big; add.head += (on * -2 + back * 4) * big; add.dip += (on * 0.004 + back * 0.012) * big; }
    else if (kind2 === "hit") { add.lean += (on * 8 - back * 11) * big; add.dip += back * 0.02 * big; add.turn -= back * 14; } else if (kind2 === "shock") { add.lean -= on * 10 * big; add.head -= on * 6 * big; add.dip += back * 0.012; }
    else if (kind2 === "jump") { add.dip += back * 0.05 * big; add.lean += back * 8 * big; }
  }
  const nod = NOD[M.ease]!;
  return { g, plan, stroke: (f, b) => way(M, S.ant, { wind: b.wind ?? 0, go: Math.max(1, b.d - (b.wind ?? 0)), over: b.over ?? 0, settle: b.settle ?? 4 }, f - (b.f - b.d)), sway: S.sway, weight: S.weight, bump: S.bump, soft: M.ease === "soft" && r <= 2, lead: S.lead, nod, tilt: S.tilt, /* (by their own nature, not by that of whoever asks: the plan is kept, and who is drawn first must not decide it) */ beatsOf: (q) => planIn(pl, t, o.scene, o.index, o.dur, q.who, natureOf(t, q.who)).get(q.who)?.beats, gait: { step: clamp(M.walk.step / 0.4, 0.55, 1.2), arms: M.walk.arms }, still: M.idle === "none" ? 1 : M.idle === "bounce" ? 0.6 : 0, of, pz, hands, pose, e, gone, wind: Math.max(1, M.acts[KIND[plainName(a.act?.name ?? "")] ?? "gesture"].wind), ant: M.ease === "soft" ? 0.7 : M.size, add };
}
