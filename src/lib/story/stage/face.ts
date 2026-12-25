import { POSES } from "../../../remotion/stage/rig";
import type { Mood } from "../../../remotion/stage/rig";
import { before } from "../play";
import type { Feel, Mark, Pose, Span, Told, World } from "../types";
import { goings } from "./motion";
import { groupOf, type Scene } from "./scene";
import { isMob } from "./spots";
import { busy, inHand, isBig } from "./tools";
/** Mood and face from told.feel, and the drawn pose for a state with something done in it. */
export const MOOD: Record<Feel, Mood> = { calm: "neutral", happy: "happy", laugh: "happy", sad: "sad", cry: "sad", angry: "angry", afraid: "nervous", shock: "shock", worried: "nervous", tired: "sleepy", proud: "happy", shy: "nervous", love: "happy", relief: "happy", disgust: "angry", mischief: "happy", shame: "sad" };
/** what no record says by itself: read from a feeling and a deed together */
const MORE: Record<string, Mood> = { joytears: "happy", yawn: "sleepy" };
/** A cheap writer puts the finer part of a feeling into HOW something is done (its own few English words): "a sly grin", "face wrinkles up at the smell" */
const HOW: [RegExp, string][] = [
  [/\byawn\w*\b/i, "yawn"], [/\b(?:sly|smirk\w*|mischiev\w*|naughty|impish|cheeky|giggl\w*)\b/i, "mischief"], [/\b(?:disgust\w*|revolt\w*|(?:nose|face)\s+(?:wrinkl|crinkl|scrunch|screw)\w*|wrinkl\w*\s+(?:\w+\s+)?(?:nose|face)|gag\w*|press\w*\s+(?:own\s+)?nose|hold\w*\s+(?:own\s+)?nose)\b/i, "disgust"],
  [/\b(?:relie(?:f|ved)|breathes? out|long breath|lets? out (?:a )?(?:long )?(?:breath|sigh))\b/i, "relief"], [/\b(?:asham\w*|shame\w*|guilt\w*|embarrass\w*|humiliat\w*)\b/i, "shame"], [/\b(?:tender\w*|loving\w*|fond\w*|affection\w*)\b/i, "love"], [/\b(?:proud\w*|chest (?:out|puffed|swell\w*))\b/i, "proud"],
];
/** a feeling that comes in the middle of a sentence and that only a later deed tells: "laughs at the clown ... stands frozen in fear" */
const LATER: [RegExp, string][] = [[/\b(?:fear\w*|afraid|terrif\w*|terror|fright\w*|scared|panic\w*)\b/i, "afraid"], [/\b(?:shock\w*|stunned|startled)\b/i, "shock"], [/\b(?:furious\w*|anger|angry|angrily|enraged)\b/i, "angry"], [/\b(?:sad|sadly|sadness|heartbroken|grief|tearful\w*|weep\w*)\b/i, "sad"], [/\b(?:joy|joyful\w*|delight\w*|happy|happily|beam(?:s|ing))\b/i, "happy"]];
const WARM = /^(?:happy|love|proud|relief|laugh)$/;
const finer = new WeakMap<Told, Map<string, Span<string>[]>>();
/** What somebody feels, and since when, as finely as the record has it: the feeling it names, together with what they do in that sentence (who laughs is not only glad, and who is glad and cries weeps for joy) */
export function feelsOf(told: Told, id: string): Span<string>[] {
  let m = finer.get(told); if (!m) finer.set(told, (m = new Map())); const had = m.get(id); if (had) return had; const mine = told.deeds.filter((d) => d.who === id), said = (d: Told["deeds"][number]) => HOW.find(([re]) => re.test(d.how ?? ""))?.[1];
  const l: Span<string>[] = (told.feel[id] ?? []).map((f) => { const ds = mine.filter((d) => d.at.s === f.a.s), v = f.v as string, does = (w: string) => ds.some((d) => d.do === w); return { ...f, v: v === "tired" && ds.some((d) => said(d) === "yawn") ? "yawn" : v === "afraid" || v === "shock" || v === "tired" ? v : does("cry") ? (WARM.test(v) ? "joytears" : "cry") : does("laugh") && WARM.test(v) ? ds.map(said).find((x) => x === "mischief") ?? "laugh" : ds.map(said).find(Boolean) ?? v }; });
  for (const d of mine) { if (/\b(?:not|no|without|never|hid\w*)\b/i.test(d.how ?? "")) continue; const v = LATER.find(([re]) => re.test(d.how ?? ""))?.[1], at = v && l.filter((f) => f.a.s === d.at.s && before(f.a, d.at) && before(d.at, f.b)).pop(); if (!v || !at || at.v === "calm" || at.v === v || WARM.test(at.v) === WARM.test(v)) continue; l.push({ ...at, a: d.at, v }); at.b = d.at; }
  // (a deed says it and no feeling of that sentence does: it is felt from there until the next one)
  for (const d of mine) { const v = said(d); if (!v || l.some((f) => f.a.s === d.at.s || !before(f.a, d.at) && !before(d.at, f.a))) continue; const at = l.find((f) => !before(d.at, f.a) && before(d.at, f.b)), next = l.filter((f) => before(d.at, f.a)).sort((p, q) => (before(p.a, q.a) ? -1 : 1))[0], end = at?.b ?? next?.a ?? Object.values(told.is)[0]?.at(-1)?.b ?? { s: d.at.s, k: 1 }; if (at) at.b = d.at; l.push({ a: d.at, b: end, v } as Span<string>); }
  l.sort((p, q) => (before(p.a, q.a) ? -1 : 1)); m.set(id, l); return l;
}
/** what an actor's key says of a feeling: the mood every part of the engine knows, and the feeling itself for the face and the back */
export const moodKey = (v: string, felt = 1): { mood: Mood; feel: string; felt?: number } => ({ mood: MOOD[v as Feel] ?? MORE[v] ?? "neutral", feel: v === "calm" ? "neutral" : v, ...(felt < 1 ? { felt } : {}) });
/** `ground`: they sit on the floor itself. An act that body cannot do in this state leaves the state as it is */
export function poseOf(pose: Pose, act = "", ground = false): string {
  const has = (n: string) => n in POSES;
  if (pose === "lie") return act === "phone" ? "liePhone" : "lie";
  if (pose === "kneel" || pose === "crouch") return pose;
  if (pose === "sit" || pose === "ride") { if (ground) return has(`ground:${act}`) ? `ground:${act}` : "ground:idle"; const own = `sit${act.charAt(0).toUpperCase()}${act.slice(1)}`; return !act ? "sit" : has(own) ? own : has(`sit:${act}`) ? `sit:${act}` : "sit"; }
  return act && has(act) ? act : "stand";
}
/** what shoulders and arms do with a feeling, read from across a room: while it lasts, or only as it comes; [whoever speaks, everybody else] */
const BODY: Record<string, { act: string; say?: string; comes?: true }> = {
  laugh: { act: "laugh" }, cry: { act: "cry" }, sad: { act: "slump" }, tired: { act: "weary", say: "slump" }, angry: { act: "rage", say: "idle" }, proud: { act: "proudly" }, shock: { act: "startled", comes: true }, afraid: { act: "terror", comes: true }, worried: { act: "think", say: "idle" },
  happy: { act: "glad", comes: true }, yawn: { act: "yawn", comes: true }, love: { act: "tender", say: "idle" }, shy: { act: "ashamed" }, shame: { act: "ashamed" }, relief: { act: "relieved" }, disgust: { act: "disgusted" }, mischief: { act: "giggle" }, joytears: { act: "tender" },
};
/** folded arms and hands on the hips are for whoever is safe */
const AT_EASE = /^(?:armsCrossed|handsHips|think|slump|weary|proudly|tender|giggle|relieved)$/;
/** acts a feeling from `a` to `b` in the pose they have; whatever they were already keyed to do goes before it */
export function acting(S: Scene, who: string, v: string, a: number, b: number, says = false, fresh = true): void {
  const x = BODY[v], m = S.mem.men.get(who); S.key(who, a, moodKey(v)); const held = inHand(S, who, a + 0.05); if (!x || !m || m.loc.kind === "off" || m.loc.kind === "hang" || x.comes && !fresh || m.act) return;
  if (AT_EASE.test(says && x.say || x.act) && bodyAt(S, who, a + 0.25).body) return;
  const act = says && x.say || x.act, end = x.comes ? Math.min(b, a + 1.4) : b, l = S.keys[who] ?? [], ta = S.T(a), tb = S.T(end); if (act === "idle" || held && (isBig(S, held) || !/^(?:laugh|slump|weary|cry|proudly|relieved|giggle|disgusted|ashamed)$/.test(act)) || l.some((k) => k.t > ta - 0.003 && k.t < tb && (k.walk || k.pose && k.pose !== S.pose(who) && k.pose !== S.pose(who, act) && Math.abs(k.t - ta) > 0.003))) return;
  /* (still on their feet, or not yet up: the posture they end in is not the one they have now) */ const kind = (p: string) => /^(?:lie|sit|kneel|crawl|crouch)/.exec(p)?.[0] ?? "", now = l.filter((k) => k.pose && k.t <= ta + 1e-4).sort((x, y) => x.t - y.t).at(-1); if (now && kind(now.pose!) !== kind(S.pose(who))) return;
  const old = l.find((k) => Math.abs(k.t - ta) < 1e-4 && k.pose); if (old && old.pose !== S.pose(who)) return; S.key(who, a, { pose: S.pose(who, act) }); if (held && act === "cry") S.step(who, a, end - a, { do: "hold", part: "grasper", target: "self.front", amount: 0 }); /* (the thing stays low, the other hand goes to the eyes) */ if (end < S.sec - 0.3) S.key(who, end, { pose: S.pose(who) });
}

/**
 * HOW THEY STAND WHILE NOTHING IS DONE. The record says what goes on around somebody and what they feel: that is in the body of
 * everybody in the picture, whoever speaks, listens or stands by, until a deed needs it for something else.
 */
type Body = "danger" | "smoke" | "guard" | "fear" | "cold" | "grief" | "tired" | "winded" | "anger" | "shame";
/** the bodies of a state in turns, and the one of whoever speaks (hands free, mouth free) */
const BODIES: Record<Body, { turns: string[]; says: string; mood: Mood }> = {
  danger: { turns: ["brace", "wary", "cower"], says: "wary", mood: "nervous" }, smoke: { turns: ["cough", "brace"], says: "wary", mood: "nervous" }, guard: { turns: ["wary", ""], says: "wary", mood: "nervous" }, fear: { turns: ["cower", "terror"], says: "terror", mood: "nervous" },
  cold: { turns: ["shiver"], says: "shiver", mood: "nervous" }, grief: { turns: ["mourn", "slump"], says: "mourn", mood: "sad" }, tired: { turns: ["weary"], says: "", mood: "sleepy" }, anger: { turns: ["rage"], says: "", mood: "angry" }, shame: { turns: ["ashamed"], says: "ashamed", mood: "sad" }, winded: { turns: ["winded", "wary"], says: "wary", mood: "nervous" },
};
/** the finer face of a state */
const FEELS: Partial<Record<Body, string>> = { danger: "afraid", fear: "afraid", grief: "sad", tired: "tired", smoke: "worried", guard: "worried" };
const PERIL: Partial<Record<World, Body>> = { fire: "danger", smoke: "smoke", quake: "danger", flood: "danger", burst: "danger", storm: "guard", dark: "guard", snow: "cold" };
/** who feels like this in the middle of a danger does not duck from it */
const BRAVE = /^(?:calm|happy|laugh|proud|love|angry|relief|mischief|joytears)$/;
/** what one of them has caught from the others, when the record says nothing of their own feeling */
const CATCHES: Record<string, [string, number]> = { laugh: ["happy", 0.8], happy: ["happy", 0.55], love: ["love", 0.6], proud: ["happy", 0.55], relief: ["happy", 0.5], joytears: ["love", 0.7], sad: ["sad", 0.6], cry: ["sad", 0.75], afraid: ["worried", 0.85], shock: ["shock", 0.6], angry: ["worried", 0.8], worried: ["worried", 0.6], disgust: ["worried", 0.45] };
/** the body the record gives somebody at a moment, and the face when no feeling of theirs is told */
/* (the breath before the first word belongs to its sentence) */
export function bodyAt(S: Scene, who: string, s0: number): { body?: Body; mood?: Mood; feel?: string; felt?: number } {
  const s = Math.max(s0, S.at(S.a) + 0.03), { told, o: { rec } } = S, id = groupOf(who, rec), on = <T,>(x: { a: Mark; b: Mark; v: T }) => S.at(x.a) <= s + 0.02 && S.at(x.b) > s + 0.02, felt = (w: string) => feelsOf(told, groupOf(w, rec)).filter(on).pop()?.v, feel = felt(who), n = Math.max(1, ...rec.sentences.filter((q) => S.at({ s: q.n, k: 0 }) <= s + 0.02).map((q) => q.n)), since = (a: Mark) => n - a.s;
  if (!feel || !BRAVE.test(feel)) {
    // (a wall that broke, a bang: over after a sentence; water that has risen and stays is watched, not ducked from)
    const l = told.world.filter((w) => (!w.v.place || w.v.place === S.place) && on(w) && PERIL[w.v.what] && (w.v.what !== "burst" || since(w.a) < 2)).map((w): Body => (w.v.what === "flood" && since(w.a) > 1 ? "guard" : PERIL[w.v.what]!)), b = (["smoke", "danger", "cold", "guard"] as const).find((x) => l.includes(x)); if (b === "smoke" || b === "danger") return { body: b, mood: BODIES[b].mood };
    if (goings(told, rec).some((g) => g.by === "run" && (g.who === id || g.after === id) && S.at(g.b) <= s + 0.02 && since(g.b) <= 1)) return { body: "winded", ...(feel ? {} : { mood: "nervous" }) };
    if (feel === "sad") return { body: "grief" }; if (feel === "afraid") return { body: "fear" }; if (feel === "tired" || feel === "yawn") return { body: "tired" }; if (feel === "shame") return { body: "shame" }; if (b) return { body: b, ...(feel ? {} : { mood: BODIES[b].mood }) };
  }
  /* (a blow is struck, a finger points: the anger stays in the back and the fists after it) */ if (feel === "angry") return { body: "anger" };
  if (feel) return {}; const seen = Object.keys(S.keys).filter((w) => w !== who && S.mem.men.get(w)?.loc.kind !== "off").map(felt).find((f) => f && Object.hasOwn(CATCHES, f)); return seen && CATCHES[seen] ? moodKey(...CATCHES[seen]) : {};
}
const PLAIN = new Set(["stand", "sit", "ground:idle"]);
/** Every stretch in which somebody has no pose but their resting one gets the body of their state; a hand that works keeps its arm, and the rest of them stays in it. */
export function resting(S: Scene, say: string | null): void {
  const { told, sec } = S; let nth = 0;
  for (const who of Object.keys(S.keys)) {
    const m = S.mem.men.get(who), l = S.keys[who]; if (!m || !l?.length || isMob(who, S.o.rec) || S.alive(who) || /^(?:off|hang|swim|on)$/.test(m.loc.kind)) continue; const turn = nth++;
    const cuts = [0, ...[...told.world, ...Object.keys(told.feel).flatMap((w) => feelsOf(told, w))].flatMap((x) => [S.at(x.a), S.at(x.b)]), ...goings(told, S.o.rec).flatMap((g) => [S.at(g.b)])].map((s) => (s >= 0 && s <= S.at(S.a) + 0.02 ? 0 : s)).filter((s) => s >= 0 && s < sec - 0.3).sort((a, b) => a - b).filter((s, i, a) => !i || s - a[i - 1] > 0.3), stands: { s: number; pose: string }[] = [];
    cuts.forEach((a, i) => {
      const b = cuts[i + 1] ?? sec, x = bodyAt(S, who, a + 0.03);
      if (x.mood && !l.some((k) => k.mood && k.t >= S.T(a) - 1e-4 && k.t < S.T(b))) S.key(who, a, x.feel ? moodKey(x.feel, x.felt) : { mood: x.mood, ...(x.body && FEELS[x.body] ? { feel: FEELS[x.body] } : {}) }); if (!x.body) return; const B = BODIES[x.body], every = 2.6;
      for (let s = a, k = x.body === "winded" ? 0 : turn; s < b - (s > a ? 0.9 : 0); s += every, k++) stands.push({ s, pose: who === say ? B.says : busy(S, who, s, Math.min(b, s + every)) || inHand(S, who, s) ? (B.turns.includes("wary") || x.body === "danger" || x.body === "smoke" ? "wary" : /* (what is told to be afraid leans away from it with a gun or a bag in the hand too) */ x.body === "fear" && !busy(S, who, s, Math.min(b, s + every)) && !isBig(S, inHand(S, who, s) ?? "") ? "terror" : "") : B.turns[k % B.turns.length] });
      if (b < sec) stands.push({ s: b, pose: "" });
    });
    if (!stands.length) continue; const keys = [...l].sort((p, q) => p.t - q.t), poseAt = (t: number) => keys.filter((k) => k.pose && k.t <= t + 1e-4).pop(), now = (s: number) => stands.filter((x) => x.s <= s + 1e-3).pop()?.pose ?? "", as = (plain: string, act: string) => (act ? poseOf(plain === "stand" ? "stand" : "sit", act, plain === "ground:idle") : plain);
    // the changes go in where they only rest; then every resting key takes the body of its moment
    for (const x of stands) { const t = S.T(x.s), k = poseAt(t); if (k?.pose && PLAIN.has(k.pose) && !keys.some((q) => q.t > t - 1e-4 && q.t < S.T(x.s + 0.6) && (q.pose && q !== k || q.at))) S.key(who, x.s, { pose: k.pose }); }
    for (const k of S.keys[who]) if (k.pose && PLAIN.has(k.pose)) k.pose = as(k.pose, now(k.t * sec));
  }
}

/** an accident: who sees it is startled, and anxious after it */
const MISHAP = /^(?:fall|slip)$/;
/**
 * WHO SEES IT. When something happens to somebody, or a feeling breaks out in them, everybody else in the picture turns to them a moment
 * later, one after the other, and shows it: less than the one it happens to, and never gladness at an accident. What the record says
 * of their own feeling in the same sentence goes before that.
 */
export function onlooking(S: Scene): void {
  const { told, sec, o: { rec } } = S, here = Object.keys(S.keys).filter((w) => S.mem.men.has(w) && !S.alive(w) && !isMob(w, rec));
  if (here.length < 2) return; type Ev = { s: number; of: string; as: [string, number]; bad: boolean; from: number }; const evs: Ev[] = [];
  for (const who of here) for (const f of feelsOf(told, groupOf(who, rec))) { const s = S.at(f.a), as = CATCHES[f.v]; if (as && s >= 0 && s < sec - 0.7) evs.push({ s, of: who, as, bad: /^(?:sad|cry|afraid|shock|angry)$/.test(f.v), from: f.a.s }); }
  for (const d of told.deeds) { const s = S.at(d.at), of = MISHAP.test(d.do) ? S.who(d.who)[0] : d.do === "hit" && d.to && S.isOne(d.to) ? S.who(d.to)[0] : undefined; if (of && here.includes(of) && s >= 0 && s < sec - 0.7) evs.push({ s, of, as: ["shock", 0.7], bad: true, from: d.at.s }); }
  evs.sort((p, q) => p.s - q.s || Number(q.bad) - Number(p.bad)); let nth = 0;
  for (const who of here) {
    let last = -9; const own = feelsOf(told, groupOf(who, rec)), lag = 0.3 + 0.16 * (nth++ % 3);
    for (const e of evs) {
      const s = e.s + lag, m = S.mem.men.get(who)!; if (e.of === who || groupOf(e.of, rec) === groupOf(who, rec) || e.s - last < 0.8 || s > sec - 0.4) continue; const l = S.keys[who], t = S.T(s), end = S.T(s + 1.4);
      if (l.filter((k) => k.at !== undefined && k.t <= t).pop()?.at?.startsWith("off")) continue;
      // (their own feeling of this very sentence is theirs; one from before gives way, for as long as it takes, to what they see)
      const mine = own.filter((f) => S.at(f.a) <= s + 0.02 && S.at(f.b) > s + 0.02).pop(), glad = mine && /^(?:happy|laugh|proud|love|calm|relief|mischief|shy)$/.test(mine.v); if (own.some((f) => Math.abs(S.at(f.a) - s) < 0.9 && S.at(f.a) >= 0) || mine && mine.v !== "calm" && (mine.a.s >= e.from || !glad || !e.bad)) continue; last = e.s;
      S.key(who, s, moodKey(...e.as)); if (e.as[0] === "shock" && s + 1.3 < sec - 0.3) S.key(who, s + 1.3, moodKey("worried", 0.7));
      // the head goes first, and the body with it when nothing else is asked of it
      const x = S.x(e.of), k = [...l].filter((q) => q.face && q.t <= t).pop(); if (x === undefined || Math.abs(x - m.loc.x) < 0.05 || !/^(?:floor|seat|high)$/.test(m.loc.kind)) continue;
      const to = x > m.loc.x ? 1 : -1, still = !l.some((q) => q.t > t - 1e-4 && q.t < end && (q.at || q.walk || q.face)) && !l.some((q) => q.walk && q.t <= t && q.t > S.T(s - 1.6)) && !busy(S, who, s, Math.min(sec, s + 1.2)); if (m.loc.kind !== "seat" && still && k && k.face !== to && m.is.pose !== "lie") S.key(who, s, { face: to });
      if (still) { S.key(who, s, { look: [((k?.face ?? m.face) === to || m.loc.kind !== "seat" ? 1 : -1) * 0.85, S.mem.men.get(e.of)?.is.pose === "lie" || e.as[0] === "shock" ? 0.4 : 0] as [number, number] }); if (s + 2.2 < sec) S.key(who, s + 2.2, { look: [0, 0] }); }
    }
  }
  for (const w of here) S.keys[w].sort((a, b) => a.t - b.t);
}
