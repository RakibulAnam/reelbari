/**
 * People close together and things in hands, looked at the way a viewer does (see.ts paints the frame as numbers):
 *  - face-hidden   somebody's eyes are behind an arm, a body or a thing (unless that is what they do: a facepalm, a cup, a hug);
 *  - inside        one trunk stands in another (3D: at the same depth; 2D: more than a third of it lies over the other);
 *  - held-hidden   a thing in a hand is not seen; held-lost: it is the colour of the clothes behind it;
 *  - give-gap      something goes from hand to hand and one of the two hands is not at it;
 *  - ear-off       a phone at an ear that is not at the head;
 *  - touch-gap     a hand sent to somebody does not get to them.
 * Used by check-overlap.ts for the stock scripts and for pairs of every size.
 */
import type { SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import { isThreeD } from "../src/remotion/looks";
import { recipeFor } from "../src/remotion/stage/styles/figure/where";
import { artStyle } from "../src/remotion/stage/styles";
import { shotFrame, type ShotFrame } from "../src/remotion/stage/shotframe";
import type { ActorNow } from "../src/remotion/stage/play";
import { labelsOf, middle, seeFrame, shareSeen, standsOut, type Part, type Sight } from "./see";

export type Seen = { reel: string; style: string; scene: number; frame: number; sec: number; kind: string; who: string; msg: string; /** at the very moment of a touch or a hand-over */ key: boolean };
const COVERS = /^(?:facepalm|cry|read|think|phone|drink|startled|hide|laugh|cheer|clap|sleep|lie|slump|sitSlump|beg)/;
const SW = 270;
/** the least distance between two sets of cells, in picture px (up to 40 cells) */
function between(s: Sight, a: readonly number[], b: readonly number[]): number {
  const A = a.flatMap((i) => s.masks.get(i) ?? []), B = b.flatMap((i) => s.masks.get(i) ?? []); if (!A.length || !B.length) return 999; let best = 1e9;
  const st = Math.max(1, Math.floor(A.length / 500)), su = Math.max(1, Math.floor(B.length / 500)); for (let i = 0; i < A.length; i += st) for (let j = 0; j < B.length; j += su) { const d = ((A[i] % SW) - (B[j] % SW)) ** 2 + (Math.floor(A[i] / SW) - Math.floor(B[j] / SW)) ** 2; if (d < best) best = d; } return Math.sqrt(best) * s.cell;
}
export function ask(s: Sight, sf: ShotFrame, t0: SceneTimeline, giving?: { who: string; to: string; thing: string }): { kind: string; who: string; msg: string }[] {
  const out: { kind: string; who: string; msg: string }[] = [], { pl, p2 } = sf, say = (kind: string, who: string, msg: string) => out.push({ kind, who, msg });
  const style = t0.template, solid = isThreeD(style), upright = (w: string) => recipeFor(t0, w)?.plan === "biped";
  const on = pl.actors.filter((a) => a.variant !== "none" && a.variant !== "hidden" && !a.spot.endsWith(".outside") && !a.spot.startsWith("off") && s.face.has(a.who)), touch = pl.touch ?? {}, by = new Map(on.map((a) => [a.who, a]));
  const hugging = (a: string, b?: string) => { const t = touch[a]; return !!t && t.part === "graspers" && !!t.target?.endsWith(".back") && (t.k ?? 0) > 0.2 && (!b || t.target === `${b}.back`); }, hugs = (a: ActorNow, b: ActorNow) => hugging(a.who, b.who) || hugging(b.who, a.who);
  const all = (who: string, ...p: Part[]) => p.flatMap((q) => labelsOf(s, who, q));
  for (const a of on) {
    const t = touch[a.who], self = t?.target?.startsWith("self.") ? t.target.slice(5) : "", F = s.face.get(a.who)!, lies = Math.abs(a.pose.lean) > 45, own = new Set(all(a.who, "head", "carried"));
    // the face
    if (!lies && !p2.travel) {
      const see = (p: [number, number]) => { const i = Math.floor(p[1]) * SW + Math.floor(p[0]); if (p[0] < 0 || p[0] >= SW || p[1] < 0 || p[1] >= s.h) return null; const l = s.labels[s.ids[i]]; return !s.ids[i] || own.has(s.ids[i]) ? null : l; };
      const eyes = F.eyes.map(see).filter((l) => l), mouth = F.mouth ? see(F.mouth) : null, mine = eyes[0]?.who === a.who, meant = mine ? !!self || COVERS.test(a.act?.name ?? "") : Object.entries(touch).some(([w, q]) => w === eyes[0]?.who && (q.k ?? 0) > 0.02 && new RegExp(`^${a.who}\\.(?:eyes|face|forehead)$`).test(q.target ?? ""));
      if (F.eyes.length && eyes.length >= F.eyes.length / 2 && !meant) say("face-hidden", a.who, `the eyes of ${a.who} are behind ${mine ? "their own" : `${eyes[0]!.who}'s`} ${eyes[0]!.name}`);
      else if (mouth && upright(a.who) && !(mouth.who === a.who && mouth.name === "torso") /* (a muzzle or a beard is made of the trunk's own form) */ && !(mouth.who === a.who && t && !self && (t.k ?? 0) > 0.02) /* (a bent back reaching up tucks its chin behind its own shoulder: the eyes are free) */ && !on.some((b) => hugs(a, b)) && !(mouth.who === a.who ? self || COVERS.test(a.act?.name ?? "") : Object.entries(touch).some(([w, q]) => w === mouth.who && new RegExp(`^${a.who}\\.(?:eyes|face|forehead|mouth|cheek)$`).test(q.target ?? "")))) say("mouth-hidden", a.who, `the mouth of ${a.who} is behind ${mouth.who === a.who ? "their own" : `${mouth.who}'s`} ${mouth.name}`);
    }
    // what is in the hand
    const H = labelsOf(s, a.who, "held"); if (H.length && !lies) {
      const e = shareSeen(s, H), m = middle(s, H), inside = m && m.x > 0 && m.x < 1080 && m.y > 0 && m.y < 1920;
      if (inside && e.cells) { const hid = e.by[0]; if (e.share < 0.22 || e.cells * e.share * s.cell ** 2 < 500) say("held-hidden", a.who, `${s.labels[H[0]].name} in the hand of ${a.who} is ${Math.round(e.share * 100)}% seen, behind ${hid?.l.who || "the set"} ${hid?.l.name ?? ""}`); else { const o = standsOut(s, H); if (o.step < 34) say("held-lost", a.who, `${s.labels[H[0]].name} in the hand of ${a.who} has the colour of ${o.against?.who ?? "the set"} ${o.against?.name ?? ""} (${Math.round(o.step)})`); } }
      if (m && self === "ear" && (t!.k ?? 0) > 0.95) { const d = Math.hypot(m!.x / s.cell - F.head[0], m!.y / s.cell - F.head[1]) / F.r; if (d > 1.3) say("ear-off", a.who, `the ${s.labels[H[0]].name} is ${d.toFixed(2)} head radii from the middle of ${a.who}'s head`); }
    }
    // a hand that is sent to somebody is on them
    const [id, part] = (t?.target ?? "").split("."), o = id !== a.who ? by.get(id) : undefined;
    if (t && o && (t.k ?? 0) > 0.97 && (t.kind === "hold" || t.kind === "wipe") && t.part !== "foot" && !a.thingPx && (part !== "front" || (!!touch[o.who]?.target?.startsWith(`${a.who}.`) && (touch[o.who].k ?? 0) > 0.97)) && !hugs(a, o)) { // (a hand held out to somebody who does not take it is only held out)
       const d = between(s, all(a.who, "arm", "held"), part === "hand" ? all(o.who, "arm") : all(o.who, "head", "body", "arm", "carried")); if (d > (part === "ear" && all(a.who, "held").length ? 45 : 34) /* (a phone is held beside the ear, not pressed into it, and the rubber-hose pen brings it nearer still) */) say("touch-gap", a.who, `the hand of ${a.who} is ${Math.round(d)} px from ${t.target}`); }
  }
  // trunks
  for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
    const a = on[i], b = on[j]; if (p2.travel || a.walking || b.walking || Math.abs(a.pose.lean) > 45 || Math.abs(b.pose.lean) > 45 || sf.links.bodies[a.who]?.on || sf.links.bodies[b.who]?.on) continue; const h = hugs(a, b);
    if (solid) {
      const A = s.deep.get(a.who), B = s.deep.get(b.who); if (!A || !B) continue; let v = 0, va = 0, vb = 0; for (const [, q] of A) va += q[1] - q[0]; for (const [p, q] of B) { vb += q[1] - q[0]; const o = A.get(p); if (o) v += Math.max(0, Math.min(o[1], q[1]) - Math.max(o[0], q[0])); }
      const k = v / Math.max(1e-6, Math.min(va, vb)); if (k > (h ? 0.12 : 0.05)) say("inside", `${a.who}+${b.who}`, `the bodies of ${a.who} and ${b.who} are in one another, ${Math.round(k * 100)}%`);
    } else if (Math.abs(a.y - b.y) < 70) {
      const A = new Set(all(a.who, "body").flatMap((q) => s.masks.get(q) ?? [])), B = new Set(all(b.who, "body").flatMap((q) => s.masks.get(q) ?? [])); let n = 0; for (const p of A) if (B.has(p)) n++; const k = n / Math.max(1, Math.min(A.size, B.size)); if (!h && k > 0.3) /* (in a hug the small one is in front of the other one: whether both are seen is asked of their faces) */ say("inside", `${a.who}+${b.who}`, `the bodies of ${a.who} and ${b.who} lie over one another, ${Math.round(k * 100)}%`);
    }
  }
  // from hand to hand
  if (giving) { const [g, r] = [by.get(giving.who), by.get(giving.to)], H = [...labelsOf(s, giving.to, "held"), ...labelsOf(s, giving.who, "held")].filter((i) => s.labels[i].name === giving.thing || true); if (g && r && H.length && !g.thingPx && !r.thingPx) for (const q of [g, r]) { const d = between(s, all(q.who, "arm"), H); if (d > 30) say("give-gap", q.who, `the hand of ${q.who} is ${Math.round(d)} px from the ${giving.thing} as it goes over`); } }
  return out;
}
/** the frames worth looking at: every touch where it lands and in its middle, every hand-over, and a look every `step` seconds */
export function frames(t: SceneTimeline, i: number, n: number, step: number): Map<number, { key: boolean; giving?: { who: string; to: string; thing: string } }> {
  const sh = t.staging!.shots[i] as unknown as { steps?: { t: number; d: number; do: string; target?: string }[]; actions?: { t: number; kind: string; who?: string; to?: string; thing?: string }[] }, cast = new Set([...(t.characters ?? []).map((c) => c.id), ...(t.things ?? []).map((c) => c.id)]), out: ReturnType<typeof frames> = new Map(), put = (f: number, v: { key: boolean; giving?: { who: string; to: string; thing: string } }) => { const q = Math.max(0, Math.min(n - 1, Math.round(f))); if (!out.has(q) || v.giving) out.set(q, v); };
  if (step > 0) for (let f = 0; f < n; f += step * (t.fps || 30)) put(f, { key: false }); put(n - 1, { key: false });
  for (const s of sh?.steps ?? []) { const id = s.target?.split(".")[0] ?? ""; if (!cast.has(id) && !/^self\.ear/.test(s.target ?? "")) continue; put((s.t + s.d) * n - 1, { key: true }); put((s.t + s.d / 2) * n, { key: true }); }
  for (const a of sh?.actions ?? []) if (a.kind === "give" && a.who && a.to && a.thing) { const giving = { who: a.who, to: a.to, thing: a.thing }; put(a.t * n - 1, { key: true, giving }); put(a.t * n + 1, { key: true, giving }); put(a.t * n + 12, { key: true }); }
  return out;
}
/** a moment is what the viewer has time to see: what is covered for less than half a second (three looks this many frames apart) is a gesture or somebody passing */
const STAYS = 8;
/** kinds that are about one instant: a hand that is not there as the thing goes over is wrong however short it is */
const INSTANT = /^(?:give-gap|touch-gap)$/;
export type WatchOpts = { /** a look every so many seconds, 0: only the touches, the hand-overs and the end of each scene */ step?: number; /** only frames in which somebody holds something */ held?: boolean; /** everything, passing things too */ raw?: boolean };
export async function watch(reel: string, t: SceneTimeline, o: number | WatchOpts = 1): Promise<{ seen: Seen[]; looks: number }> {
  const { step = 1, held = false, raw = false } = typeof o === "number" ? { step: o } : o, seen: Seen[] = [], meta = computeTimelineMeta(t, null).sceneFrames, headK = artStyle(t.template).head; let from = 0, looks = 0;
  for (let i = 0; i < t.scenes.length; i++) {
    const n = meta[i], base = from, had = new Map<number, ReturnType<typeof ask>>();
    const look = async (f: number, giving?: { who: string; to: string; thing: string }) => { const q = giving ? undefined : had.get(f); if (q) return q; const sf = shotFrame(t, t.scenes[i], i, f, n, base, headK); if (held && !sf.pl.actors.some((a) => a.held)) return []; const s = await seeFrame(t, sf, { index: i, frame: f, dur: n, from: base }); looks++; const r = ask(s, sf, t, giving); had.set(f, r); return r; };
    for (const [f, w] of [...frames(t, i, n, step)].sort((a, b) => a[0] - b[0])) for (const q of await look(f, w.giving)) {
      if (held && !/^(?:held|give|ear)/.test(q.kind)) continue;
      if (!raw && !INSTANT.test(q.kind)) { const so = async (g: number) => g >= 0 && g < n && (await look(g)).some((x) => x.kind.split("-")[0] === q.kind.split("-")[0] && x.who === q.who), a = await so(f - STAYS), b = await so(f + STAYS); if (!(a && b) && !(a && (await so(f - 2 * STAYS))) && !(b && (await so(f + 2 * STAYS)))) continue; }
      seen.push({ reel, style: t.template, scene: i + 1, frame: from + f, sec: +((from + f) / (t.fps || 30)).toFixed(1), key: w.key, ...q });
    }
    from += n;
  }
  return { seen, looks };
}

// ───────────── two people of every size, doing everything two people do ─────────────
const WHO = (id: string, says: string, r: Record<string, unknown>, top: string) => ({ id, name: id, gender: "male", age: (r.height as number) < 0.8 ? "child" : "adult", skin: "#a8713f", hair: "short", hairColor: "#1c1512", top: "shirt", topColor: top, bottom: "pants", bottomColor: "#33405c", outer: null, extras: [], build: "average", voice: "", recipe: { seed: id.length * 7 + 3, says, colors: { skin: "#a8713f" }, hair: { style: "short", color: "#1c1512" }, garments: [{ what: "shirt", slot: "top", color: top, sleeve: 0.5 }, { what: "trousers", slot: "bottom", color: "#33405c" }], ...r } });
const CAST = {
  tall: WHO("tall", "a tall thin man", { height: 1.12, heads: 5.4, torso: { shape: "bean", width: 0.22, depth: 0.16 } }, "#c8553d"),
  child: WHO("child", "a small child", { height: 0.58, heads: 3.2, torso: { shape: "bean", width: 0.2, depth: 0.16 } }, "#e0a92e"),
  stout: WHO("stout", "a very stout man", { height: 0.98, heads: 4, torso: { shape: "round", width: 0.62, depth: 0.5 } }, "#2f7f86"),
  round: WHO("round", "a very stout woman", { height: 0.9, heads: 3.8, torso: { shape: "round", width: 0.58, depth: 0.5 } }, "#8a4f9e"),
  old: WHO("old", "an old bent granny", { height: 0.8, heads: 3.8, torso: { shape: "bean", width: 0.26, depth: 0.2, hunch: 0.6 }, hair: { style: "bun", color: "#d8d3c8" } }, "#5d8a4a"),
};
type Who = keyof typeof CAST;
export const PAIRS: [Who, Who][] = [["tall", "child"], ["child", "tall"], ["stout", "round"], ["old", "tall"], ["tall", "old"], ["child", "stout"]];
const THINGS = [{ id: "letter", name: "letter", what: "a folded letter", height: 0.18, parts: [{ shape: "rect", x: 50, y: 50, w: 96, h: 70, color: "#f6eecb" }] }];
/** what each scene of a pair is */
export const DEEDS = ["hug", "hold hands", "help up", "feed", "whisper", "give", "phone to their ear", "phone to own ear", "touch their face"] as const;
/** the whole stage in the picture: the gaps below are px of a body seen at this size */
const FAR = { setup: "pair", why: "place", frame: [], yaw: 0, pitch: 0, fov: 32, share: 0.24 };
export function pairReel(template: string, a: Who, b: Who): unknown {
  const two = (sa: object = {}, sb: object = {}) => ({ [a]: [{ t: 0, at: "@430,1610", face: 1, pose: "stand", hold: null, ...sa }], [b]: [{ t: 0, at: "@650,1610", face: -1, pose: "stand", hold: null, ...sb }] });
  const on = (target: string, part?: string, who: string = a) => [{ t: 0.15, d: 0.2, who, do: "reach", target, amount: 0, ...(part ? { part } : {}) }, { t: 0.35, d: 0.6, who, do: "hold", target, amount: 0, ...(part ? { part } : {}) }];
  const deed: Record<(typeof DEEDS)[number], object> = {
    hug: { actors: two(), steps: [...on(`${b}.back`, "graspers"), ...on(`${a}.back`, "graspers", b)] }, "hold hands": { actors: two(), steps: on(`${b}.hand`) },
    "help up": { actors: two(), steps: [{ t: 0, d: 1, who: b, do: "kneel" }, ...on(`${b}.hand`)] }, feed: { actors: two({ hold: "cup" }), steps: on(`${b}.mouth`) }, whisper: { actors: two(), steps: on(`${b}.ear`) },
    give: { actors: two({ hold: "letter" }), steps: [...on(`${b}.front`), ...on(`${a}.front`, undefined, b)], actions: [{ t: 0.55, kind: "give", who: a, to: b, thing: "letter" }] },
    "phone to their ear": { actors: two({ hold: "phone" }), steps: on(`${b}.ear`) }, "phone to own ear": { actors: two({ hold: "phone" }), steps: on("self.ear") }, "touch their face": { actors: two(), steps: on(`${b}.cheek`) },
  };
  return { template, language: "en", fps: 30, characters: [CAST[a], CAST[b]], things: THINGS, scenes: DEEDS.map(() => ({ voiceover: "", audioDurationSec: 2 })), staging: { sets: [{ place: "room", light: "day", wall: "#f3e3c8", floor: "#c9a27a", backdrop: "none", pieces: [{ id: "window", kind: "window", x: 50 }] }], shots: DEEDS.map((d) => ({ cam: [{ t: 0, size: "wide", lens: FAR }], ...deed[d] })) } };
}

// ───────────── many reels at once ─────────────
/** what is as it should be although the numbers say otherwise, each with its reason */
export const EXPLAINED: { at: RegExp; why: string }[] = [
  { at: /^\S+ S30-012 scene 4 face-hidden /, why: "the helmet is being pulled on or off over the eyes: that is the scene" },
  { at: /^rubberHose S30-012 scene [89] touch-gap /, why: "his hand lies on her sari in the picture: this pen draws the hand and the lap rounder than the outline measured here" },
  { at: /^\S+ S70-011 scene 5 face-hidden /, why: "walks past behind somebody who stands, on the way to the chair" },
  { at: /^\S+ S70-014 scene 16 held-hidden /, why: "the painting is held out to be torn, before somebody further back with a bag: the painting is what the shot is about, and the bag is seen again right after" },
];
export type Told = { line: string; kind: string; why?: string };
export type Job = { style: string; what: "pairs" | "stock"; /** see WatchOpts */ step: number; /** only the things in hands */ held?: boolean };
type Task = { reel: string; jobs: Job[]; /** the overlap check's own measure() on the drawn version too */ measure?: boolean };
type Answer = { seen: Seen[]; looks: number; lines: string[]; broke?: string };
/** One story (or pair) at a time to a few standing processes, each of them asked everything about it at once: the engine is
 *  loaded once per process, and a story is staged once per style. One line for each finding of each scene. */
export async function contactReport(jobs: Job[], o: { measure?: boolean; atOnce?: number; only?: string[] } = {}): Promise<{ told: Told[]; looks: number; broke: string[]; lines: string[] }> {
  const { fork } = await import("node:child_process"), pairs = jobs.filter((j) => j.what === "pairs"), stock = jobs.filter((j) => j.what === "stock"), todo: Task[] = [];
  if (stock.length || o.measure) { const { readStock } = await import("./check-stock-draw"); for (const s of readStock()) todo.push({ reel: s.id, jobs: stock, measure: o.measure }); todo.sort((a, b) => (a.reel < b.reel ? 1 : -1)); /* (the long ones first) */ }
  if (pairs.length) for (const [a, b] of PAIRS) todo.push({ reel: `${a}+${b}`, jobs: pairs });
  if (o.only) todo.splice(0, todo.length, ...todo.filter((t) => o.only!.includes(t.reel)));
  const all: Seen[] = [], broke: string[] = [], lines: string[] = []; let looks = 0;
  const hand = () => new Promise<void>((done) => {
    const c = fork("scripts/watch-contact.ts", ["--hand"], { stdio: ["ignore", "ignore", "ignore", "ipc"] }); let now: Task | undefined;
    const next = () => { now = todo.shift(); if (now) c.send(now); else c.disconnect(); };
    c.on("message", (m: Answer | "ready") => { if (m !== "ready") { all.push(...m.seen); looks += m.looks; lines.push(...m.lines); if (m.broke) broke.push(`${now?.reel}: ${m.broke}`); } next(); });
    c.on("exit", () => { if (now) { broke.push(now.reel); } done(); });
  });
  await Promise.all(Array.from({ length: Math.min(o.atOnce ?? 3, todo.length) }, hand));
  for (const t of todo) broke.push(t.reel); // (every process fell over)
  const by = new Map<string, Seen[]>(); for (const q of all) { const k = `${q.style} ${q.reel} scene ${q.scene} ${q.kind} ${q.who}`; by.set(k, [...(by.get(k) ?? []), q]); }
  return { looks, broke, lines: lines.sort(), told: [...by].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([k, l]) => ({ kind: l[0].kind, line: `${k} at ${[...new Set(l.map((q) => q.sec))].slice(0, 4).join(", ")} s: ${l[0].msg}`, why: EXPLAINED.find((e) => e.at.test(k))?.why })) };
}
if (/watch-contact/.test(process.argv[1] ?? "") && process.argv[2] === "--hand" && process.send) (async () => {
  console.log = console.info = console.warn = console.error = () => {};
  const { SceneTimelineSchema } = await import("../src/remotion/schema"), { one, readStock } = await import("./check-stock-draw"), stock = new Map(readStock().map((s) => [s.id, s])), tell = (m: Answer | "ready") => process.send!(m);
  process.on("disconnect", () => process.exit(0));
  process.on("message", async (task: Task) => {
    const out: Answer = { seen: [], looks: 0, lines: [] }, had = new Map<string, SceneTimeline>();
    const reel = async (style: string) => { let t = had.get(style); if (!t) { const p = PAIRS.find(([a, b]) => `${a}+${b}` === task.reel); t = SceneTimelineSchema.parse(p ? pairReel(style, p[0], p[1]) : (await one(stock.get(task.reel)!, style)).t); had.set(style, t); } return t; };
    try {
      if (task.measure) out.lines.push(...(await import("./check-overlap")).lasting(task.reel, await reel("rubberHose")));
      for (const j of task.jobs) { const r = await watch(task.reel, await reel(j.style), { step: j.step, held: j.held }); out.seen.push(...r.seen); out.looks += r.looks; }
    } catch (e) { out.broke = String((e as Error).message ?? e).slice(0, 160); }
    tell(out);
  });
  tell("ready");
})();
