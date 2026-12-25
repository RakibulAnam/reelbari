import { POSES } from "../../../remotion/stage/rig";
import type { Mood } from "../../../remotion/stage/rig";
import type { Feel, Mark, Pose, World } from "../types";
import { goings } from "./motion";
import { groupOf, type Scene } from "./scene";
import { isMob } from "./spots";
import { busy, inHand, isBig } from "./tools";
/** Mood and face from told.feel, and the drawn pose for a state with something done in it. */
export const MOOD: Record<Feel, Mood> = { calm: "neutral", happy: "happy", laugh: "happy", sad: "sad", cry: "sad", angry: "angry", afraid: "nervous", shock: "shock", worried: "nervous", tired: "sleepy", proud: "happy", shy: "nervous", love: "happy" };
/** `ground`: they sit on the floor itself. An act that body cannot do in this state leaves the state as it is */
export function poseOf(pose: Pose, act = "", ground = false): string {
  const has = (n: string) => n in POSES;
  if (pose === "lie") return act === "phone" ? "liePhone" : "lie";
  if (pose === "kneel" || pose === "crouch") return "kneel";
  if (pose === "sit" || pose === "ride") { if (ground) return has(`ground:${act}`) ? `ground:${act}` : "ground:idle"; const own = `sit${act.charAt(0).toUpperCase()}${act.slice(1)}`; return !act ? "sit" : has(own) ? own : has(`sit:${act}`) ? `sit:${act}` : "sit"; }
  return act && has(act) ? act : "stand";
}
/** what shoulders and arms do with a feeling, read from across a room: while it lasts, or only as it comes; [whoever speaks, everybody else] */
const BODY: Partial<Record<Feel, { act: string; say?: string; comes?: true }>> = {
  laugh: { act: "laugh" }, cry: { act: "cry" }, sad: { act: "slump" }, tired: { act: "slump" }, angry: { act: "armsCrossed", say: "handsHips" }, proud: { act: "handsHips" }, shock: { act: "startled", comes: true }, afraid: { act: "frozen", comes: true }, worried: { act: "think", say: "idle" },
};
/** folded arms and hands on the hips are for whoever is safe */
const AT_EASE = /^(?:armsCrossed|handsHips|think|slump)$/;
/** acts a feeling from `a` to `b` in the pose they have; whatever they were already keyed to do goes before it */
export function acting(S: Scene, who: string, v: Feel, a: number, b: number, says = false, fresh = true): void {
  const x = BODY[v], m = S.mem.men.get(who); S.key(who, a, { mood: MOOD[v] }); const held = inHand(S, who, a + 0.05); if (!x || !m || m.loc.kind === "off" || m.loc.kind === "hang" || x.comes && !fresh || m.act) return;
  if (AT_EASE.test(says && x.say || x.act) && bodyAt(S, who, a + 0.25).body) return;
  const act = says && x.say || x.act, end = x.comes ? Math.min(b, a + 1.4) : b, l = S.keys[who] ?? [], ta = S.T(a), tb = S.T(end); if (act === "idle" || held && (isBig(S, held) || !/^(?:laugh|slump|cry)$/.test(act)) || l.some((k) => k.t > ta - 0.003 && k.t < tb && (k.walk || k.pose && k.pose !== S.pose(who) && Math.abs(k.t - ta) > 0.003))) return;
  const old = l.find((k) => Math.abs(k.t - ta) < 1e-4 && k.pose); if (old && old.pose !== S.pose(who)) return; S.key(who, a, { pose: S.pose(who, act) }); if (held && act === "cry") S.step(who, a, end - a, { do: "hold", part: "grasper", target: "self.front", amount: 0 }); /* (the thing stays low, the other hand goes to the eyes) */ if (end < S.sec - 0.3) S.key(who, end, { pose: S.pose(who) });
}

/**
 * HOW THEY STAND WHILE NOTHING IS DONE. The record says what goes on around somebody and what they feel: that is in the body of
 * everybody in the picture, whoever speaks, listens or stands by, until a deed needs it for something else.
 */
type Body = "danger" | "smoke" | "guard" | "fear" | "cold" | "grief" | "tired" | "winded";
/** the bodies of a state in turns, and the one of whoever speaks (hands free, mouth free) */
const BODIES: Record<Body, { turns: string[]; says: string; mood: Mood }> = {
  danger: { turns: ["brace", "wary", "cower"], says: "wary", mood: "nervous" }, smoke: { turns: ["cough", "brace"], says: "wary", mood: "nervous" }, guard: { turns: ["wary", ""], says: "wary", mood: "nervous" }, fear: { turns: ["cower", "wary"], says: "wary", mood: "nervous" },
  cold: { turns: ["shiver"], says: "shiver", mood: "nervous" }, grief: { turns: ["mourn", "slump"], says: "mourn", mood: "sad" }, tired: { turns: ["slump"], says: "", mood: "sleepy" }, winded: { turns: ["winded", "wary"], says: "wary", mood: "nervous" },
};
const PERIL: Partial<Record<World, Body>> = { fire: "danger", smoke: "smoke", quake: "danger", flood: "danger", burst: "danger", storm: "guard", dark: "guard", snow: "cold" };
/** who feels like this in the middle of a danger does not duck from it */
const BRAVE = /^(?:calm|happy|laugh|proud|love|angry)$/;
/** what one of them has caught from the others, when the record says nothing of their own feeling */
const CATCHES: Partial<Record<Feel, Mood>> = { laugh: "happy", happy: "happy", love: "happy", proud: "happy", sad: "sad", cry: "sad", afraid: "nervous", shock: "nervous", angry: "nervous", worried: "nervous" };
/** the body the record gives somebody at a moment, and the face when no feeling of theirs is told */
/* (the breath before the first word belongs to its sentence) */
export function bodyAt(S: Scene, who: string, s0: number): { body?: Body; mood?: Mood } {
  const s = Math.max(s0, S.at(S.a) + 0.03), { told, o: { rec } } = S, id = groupOf(who, rec), on = <T,>(x: { a: Mark; b: Mark; v: T }) => S.at(x.a) <= s + 0.02 && S.at(x.b) > s + 0.02, felt = (w: string) => told.feel[groupOf(w, rec)]?.filter(on).pop()?.v, feel = felt(who), n = Math.max(1, ...rec.sentences.filter((q) => S.at({ s: q.n, k: 0 }) <= s + 0.02).map((q) => q.n)), since = (a: Mark) => n - a.s;
  if (!feel || !BRAVE.test(feel)) {
    // (a wall that broke, a bang: over after a sentence; water that has risen and stays is watched, not ducked from)
    const l = told.world.filter((w) => (!w.v.place || w.v.place === S.place) && on(w) && PERIL[w.v.what] && (w.v.what !== "burst" || since(w.a) < 2)).map((w): Body => (w.v.what === "flood" && since(w.a) > 1 ? "guard" : PERIL[w.v.what]!)), b = (["smoke", "danger", "cold", "guard"] as const).find((x) => l.includes(x)); if (b === "smoke" || b === "danger") return { body: b, mood: BODIES[b].mood };
    if (goings(told, rec).some((g) => g.by === "run" && (g.who === id || g.after === id) && S.at(g.b) <= s + 0.02 && since(g.b) <= 1)) return { body: "winded", ...(feel ? {} : { mood: "nervous" }) };
    if (feel === "sad") return { body: "grief" }; if (feel === "afraid") return { body: "fear" }; if (feel === "tired") return { body: "tired" }; if (b) return { body: b, ...(feel ? {} : { mood: BODIES[b].mood }) };
  }
  if (feel) return {}; const seen = Object.keys(S.keys).filter((w) => w !== who && S.mem.men.get(w)?.loc.kind !== "off").map(felt).find((f) => f && f !== "calm"); return seen && CATCHES[seen] ? { mood: CATCHES[seen] } : {};
}
const PLAIN = new Set(["stand", "sit", "ground:idle"]);
/** Every stretch in which somebody has no pose but their resting one gets the body of their state; a hand that works keeps its arm, and the rest of them stays in it. */
export function resting(S: Scene, say: string | null): void {
  const { told, sec } = S; let nth = 0;
  for (const who of Object.keys(S.keys)) {
    const m = S.mem.men.get(who), l = S.keys[who]; if (!m || !l?.length || isMob(who, S.o.rec) || S.alive(who) || /^(?:off|hang|swim|on)$/.test(m.loc.kind)) continue; const turn = nth++;
    const cuts = [0, ...[...told.world, ...Object.values(told.feel).flat()].flatMap((x) => [S.at(x.a), S.at(x.b)]), ...goings(told, S.o.rec).flatMap((g) => [S.at(g.b)])].map((s) => (s >= 0 && s <= S.at(S.a) + 0.02 ? 0 : s)).filter((s) => s >= 0 && s < sec - 0.3).sort((a, b) => a - b).filter((s, i, a) => !i || s - a[i - 1] > 0.3), stands: { s: number; pose: string }[] = [];
    cuts.forEach((a, i) => {
      const b = cuts[i + 1] ?? sec, x = bodyAt(S, who, a + 0.03);
      if (x.mood && !l.some((k) => k.mood && k.t >= S.T(a) - 1e-4 && k.t < S.T(b))) S.key(who, a, { mood: x.mood }); if (!x.body) return; const B = BODIES[x.body], every = 2.6;
      for (let s = a, k = x.body === "winded" ? 0 : turn; s < b - (s > a ? 0.9 : 0); s += every, k++) stands.push({ s, pose: who === say ? B.says : busy(S, who, s, Math.min(b, s + every)) || inHand(S, who, s) ? (B.turns.includes("wary") || x.body === "danger" || x.body === "smoke" ? "wary" : "") : B.turns[k % B.turns.length] });
      if (b < sec) stands.push({ s: b, pose: "" });
    });
    if (!stands.length) continue; const keys = [...l].sort((p, q) => p.t - q.t), poseAt = (t: number) => keys.filter((k) => k.pose && k.t <= t + 1e-4).pop(), now = (s: number) => stands.filter((x) => x.s <= s + 1e-3).pop()?.pose ?? "", as = (plain: string, act: string) => (act ? poseOf(plain === "stand" ? "stand" : "sit", act, plain === "ground:idle") : plain);
    // the changes go in where they only rest; then every resting key takes the body of its moment
    for (const x of stands) { const t = S.T(x.s), k = poseAt(t); if (k?.pose && PLAIN.has(k.pose) && !keys.some((q) => q.t > t - 1e-4 && q.t < S.T(x.s + 0.6) && (q.pose && q !== k || q.at))) S.key(who, x.s, { pose: k.pose }); }
    for (const k of S.keys[who]) if (k.pose && PLAIN.has(k.pose)) k.pose = as(k.pose, now(k.t * sec));
  }
}
