import type { SceneTimeline } from "../../../remotion/schema";
import { gameDraws } from "../stage/contest";
import type { Layout } from "../../../remotion/stage/catalog";
import type { ActorKey, Shot, Staging } from "../../../remotion/stage/types";
import type { WorldSupport } from "../../../remotion/world/types";
import { pieceId } from "../../studio/brief";
import { nowOf } from "../play";
import { clockOf, type Clock } from "../recut";
import { poseOf } from "../stage/face";
import { gapIn, groupOf } from "../stage/scene";
import { BACK, half, metres, px, ROW, seatsOf } from "../stage/spots";
import type { Fault, Look, Mark, Rec, Seen, SeenBody, Told } from "../types";

/**
 * One answer to one fault (STORY 7): the person, the span or the thing it is about is staged anew and everything else stays as it
 * is. Each fault has a short list of answers; `n` says which is tried now. First comes what the compiler wrote, if a later layer
 * changed it. No answer changes what the record says, and none is a close-up of something else.
 */
export type Ctx = { told: Told; rec: Rec; layouts: readonly Layout[]; /** the compiler's own staging */ src: Staging; seen: Seen; /** the reel with the deeds of a fault staged as states */ lowered?: (f: Fault) => Staging | null };
type Edit = { t: SceneTimeline; st: Staging; C: Clock; ctx: Ctx; start: number[]; /** scenes that are not as before */ dirty: Set<number> };
const r4 = (v: number) => Math.round(v * 1e4) / 1e4, same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b), floorSpot = (x: number, row: number, sits: boolean) => `@${px(x, row)},${row}${sits ? ":g" : ""}`;
/** the name of a fault that comes back: what is counted is how often it was answered */
/** one answer: the fault it is for, the scenes it changed, what was done */
export type Edited = { name: string; scenes: Set<number>; did: string };
export const nameOf = (f: Fault) => `${f.code}|${f.scene ?? ""}|${[...f.who].sort().join()}|${f.deed ?? ""}|${f.thing ?? f.what ?? ""}`;

/** answers these faults; null when there is nothing left to try for any of them */
export function mend(t: SceneTimeline, faults: readonly Fault[], tried: Map<string, number>, ctx: Ctx, /** scenes in which several answers at once were no better: one at a time there */ alone: ReadonlySet<number> = new Set()): { timeline: SceneTimeline; edits: Edited[] } | null {
  const C = clockOf(t, ctx.rec), start: number[] = []; t.scenes.reduce((a, _, i) => { start[i] = a; return a + C.sec(i); }, 0);
  const st = { ...(t.staging as Staging) }; st.shots = [...st.shots]; const e: Edit = { t, st, C, ctx, start, dirty: new Set() }, edits: Edited[] = [], seen = new Set<string>(), moved = new Set<string>();
  for (const f of faults) {
    const name = nameOf(f), list = ANSWERS[f.code]; if (!list || f.scene === undefined || seen.has(name)) continue; seen.add(name);
    // (two answers in one round for the same person would undo each other)
    const key = f.who.length ? f.who.map((w) => `${w}|${st.shots[f.scene!].set ?? 0}`) : [`${f.code}|${f.scene}`]; if (key.some((k) => moved.has(k)) || alone.has(f.scene) && edits.some((x) => x.scenes.has(f.scene!))) continue;
    for (let n = tried.get(name) ?? 0; n < list.length; n++) { tried.set(name, n + 1); let ok = false; const before = st.shots; try { st.shots = [...before]; ok = list[n](e, f); } catch { ok = false; } if (ok && !same(before, st.shots)) { key.forEach((k) => moved.add(k)); const own = new Set<number>(); st.shots.forEach((s, i) => { if (s !== before[i]) { own.add(i); e.dirty.add(i); } }); edits.push({ name, scenes: own, did: `${f.code} scene ${f.scene + 1} ${f.who.join("+") || (f.thing ?? f.what ?? "")}: ${list[n].name}` }); break; } st.shots = before; }
  }
  return edits.length ? { timeline: { ...t, staging: st }, edits } : null;
}

// ───────────── what answers are made of ─────────────
type Answer = (e: Edit, f: Fault) => boolean;
const put = (e: Edit, i: number, s: Partial<Shot>) => { e.st.shots[i] = { ...e.st.shots[i], ...s }; return true; };
const bodyAt = (e: Edit, f: Fault, who: string): SeenBody | undefined => e.ctx.seen.looks.filter((l) => l.scene === f.scene && Math.abs(l.t - f.t) < 1.2).sort((a, b) => Math.abs(a.t - f.t) - Math.abs(b.t - f.t)).flatMap((l) => l.bodies.find((b) => b.who === who) ?? [])[0];
const sups = (s: Shot) => (s.world?.supports ?? []) as WorldSupport[], withSups = (s: Shot, l: WorldSupport[]): Partial<Shot> => (l.length || s.world?.supports ? { world: { ...s.world, supports: l } } : {});
/** the mark of a second of a scene */
const markAt = (e: Edit, i: number, sec: number): Mark => { const a = e.C.from(i), b = e.C.to(i); let best = a; for (let s = a.s; s <= b.s; s++) for (let k = 0; k < 1; k += 0.1) { const m = { s, k }, q = e.C.at(m); if (q.scene === i && q.u * e.C.sec(i) <= sec) best = m; } return best; };
const isAt = (e: Edit, who: string, m: Mark) => nowOf(e.ctx.told.is[who] ?? e.ctx.told.is[groupOf(who, e.ctx.rec)], m);
/** what the compiler wrote of one person in one scene, again */
const again: Answer = function asWritten(e, f) { return written(e, f, e.ctx.src); };
/** the last answer: their deeds of this scene as states only (rung d), everybody else as they are */
const lower: Answer = function rungLower(e, f) { const low = e.ctx.lowered?.(f); return !!low && written(e, f, low); };
function written(e: Edit, f: Fault, from: Staging): boolean {
  const i = f.scene!, now = e.st.shots[i], src = from.shots[i]; if (!src || !f.who.length) return false; const who = new Set(f.who), mine = <T extends { who?: string | string[] }>(l: readonly T[] | undefined, own: boolean) => (l ?? []).filter((x) => [x.who].flat().some((w) => w && who.has(w)) === own), mix = <T extends { t: number; who?: string | string[] }>(k: keyof Shot): Partial<Shot> => { const a = now[k] as T[] | undefined, b = src[k] as T[] | undefined; return !a && !b ? {} : { [k]: [...mine(a, false), ...mine(b, true)].sort((p, q) => p.t - q.t) }; };
  const actors = { ...now.actors }; for (const w of f.who) if (src.actors?.[w]) actors[w] = src.actors[w]; else delete actors[w]; const next: Shot = { ...now, set: src.set, actors, ...mix("steps"), ...mix("actions"), ...mix("binds"), ...mix("wears"), ...(now.world || src.world ? { world: { ...now.world, supports: [...mine(now.world?.supports, false), ...mine(src.world?.supports, true)] } } : {}) } as Shot;
  const flat = (s: Shot) => f.who.map((w) => [s.actors?.[w], (["steps", "actions", "binds", "wears"] as const).map((k) => mine(s[k] as { who?: string }[], true)), mine(s.world?.supports, true)]); if (same(flat(next), flat(now)) && next.set === now.set) return false; e.st.shots[i] = next; return true;
}
/** where everybody else is around that second, and where they come to rest */
const others = (e: Edit, f: Fault, but: string) => { const l = e.ctx.seen.looks.filter((x) => x.scene === f.scene); return l.filter((x, k) => Math.abs(x.t - f.t) < 0.8 || k === l.length - 1).flatMap((x) => x.bodies.filter((b) => b.who !== but && !b.thing)); };
/** moves somebody to x of the floor for as long as they are at that place, over every cut of it: left stays left */
function shift(e: Edit, f: Fault, who: string, x: number, row?: number): boolean {
  /* (nor does whoever is up on a sill or in a trunk step aside in the air) */ if (sups(e.st.shots[f.scene!]).some((q) => q.who === who && q.by === "none" && (q.path?.length ?? 0) > 1 && q.path!.every((p) => p.at[1] > 0.3))) return false;
  /* (who has somebody on their shoulders stays under them) */ if (e.st.shots[f.scene!]?.binds?.some((b) => b.kind === "carry_person" && b.who?.includes(who))) return false;
  const i0 = f.scene!, set = e.st.shots[i0].set ?? 0, u = (f.t - e.start[i0]) / e.C.sec(i0), key = (e.st.shots[i0].actors?.[who] ?? []).filter((k) => k.at !== undefined && k.t <= u + 0.01).at(-1) ?? (e.st.shots[i0].actors?.[who] ?? []).find((k) => k.at !== undefined), m = /^@(-?\d+),(-?\d+)(:g)?$/.exec(key?.at ?? ""); if (!m) return false;
  const x0 = metres(+m[1], +m[2]), y = row ?? +m[2], X = Math.max(-room(e, i0), Math.min(room(e, i0), x)), to = `@${px(X, y)},${y}${m[3] ?? ""}`, dx = X - x0; if (to === key!.at) return false; let any = false;
  e.st.shots.forEach((s, i) => { if ((s.set ?? 0) !== set || !s.actors?.[who]?.some((k) => k.at === key!.at)) return; any = true; const world = sups(s).some((q) => q.who === who && q.path) ? withSups(s, sups(s).map((q) => (q.who === who && q.path ? { ...q, path: q.path.map((p) => ({ ...p, at: [p.at[0] + dx, p.at[1], p.at[2]] as typeof p.at })) } : q))) : {}; put(e, i, { actors: { ...s.actors, [who]: s.actors[who].map((k) => (k.at === key!.at ? { ...k, at: to } : k)) }, ...world }); }); return any;
}
/** how far to the side somebody may stand: a court is wider than a room */
const room = (e: Edit, i: number) => (e.st.shots[i].world?.arena ? 3.4 : 1.42);
const wide = (b: SeenBody) => Math.max(half(b.pose), Math.min(b.half * 0.8, 0.45));
/** the free place on the floor nearest to where somebody is, on one side or on either */
function freeNear(e: Edit, f: Fault, who: string, me: SeenBody, side: 0 | 1 | -1, row = me.at[2]): number | undefined {
  const l = others(e, f, who).filter((b) => Math.abs(b.at[2] - row) < 0.55 && Math.abs(b.at[1] - me.at[1]) < 0.8), h = wide(me), ok = (x: number) => Math.abs(x) <= room(e, f.scene!) && l.every((b) => Math.abs(b.at[0] - x) >= wide(b) + h + 0.03);
  for (let d = 0.04; d < 2.8; d += 0.05) for (const s of side ? [side] : [1, -1]) if (ok(me.at[0] + s * d)) return me.at[0] + s * d; return undefined;
}
const loose = (e: Edit, f: Fault, who: string) => /^@/.test((e.st.shots[f.scene!].actors?.[who] ?? []).filter((k) => k.at !== undefined).at(-1)?.at ?? "");
/** whoever has least to do is moved: not the doer, not somebody on a seat */
const movers = (e: Edit, f: Fault) => { const l = e.ctx.told.deeds.filter((d) => e.C.at(d.at).scene === f.scene), n = (w: string) => l.filter((d) => groupOf(w, e.ctx.rec) === d.who || d.to === w).length + (e.t.scenes[f.scene!].speaker === w ? 2 : 0) + (loose(e, f, w) ? 0 : 9); return [...f.who].sort((a, b) => n(a) - n(b)); };

/** to the nearest free place, on the side they are on or past the other one */
const goes = (e: Edit, f: Fault, second: boolean, past: boolean): boolean => {
  const l = movers(e, f), [who, o] = second ? [...l].reverse() : l, me = bodyAt(e, f, who), him = bodyAt(e, f, o); if (!me || !loose(e, f, who)) return false; const away = him && him.at[0] > me.at[0] ? -1 : 1, x = freeNear(e, f, who, me, past ? (-away as 1 | -1) : 0); return x !== undefined && shift(e, f, who, x);
};
const free: Answer = function nextFreePlace(e, f) { return goes(e, f, false, false); }, freeToo: Answer = function otherGoes(e, f) { return goes(e, f, true, false); }, past: Answer = function otherSide(e, f) { return goes(e, f, false, true); };
const backRow: Answer = function secondRow(e, f) { const who = movers(e, f)[0], me = bodyAt(e, f, who); if (!me || !loose(e, f, who) || me.pose !== "stand") return false; const l = others(e, f, who), front = l.filter((b) => b.at[2] > 0.5).map((b) => b.at[0]), row = l.filter((b) => b.at[2] <= 0.5).map((b) => b.at[0]); return shift(e, f, who, gapIn(front, row), BACK); };
/** somebody on a seat that is taken: the next free one of that piece, else the floor beside it */
const seat: Answer = function otherSeat(e, f) {
  const i = f.scene!, set = e.st.shots[i].set ?? 0, L = e.ctx.layouts[set], taken = new Set(Object.values(e.st.shots[i].actors ?? {}).flatMap((l) => l.filter((k) => k.at).map((k) => k.at!)));
  for (const who of movers(e, f)) { const at = (e.st.shots[i].actors?.[who] ?? []).filter((k) => k.at !== undefined).at(-1)?.at; if (!at || !L || /^(?:@|off)/.test(at)) continue; const piece = at.split(".")[0], me = bodyAt(e, f, who), free = seatsOf(L, piece, "sit").find((s) => !taken.has(s.at)), x = me && freeNear(e, f, who, me, 0, 1.1), to = free?.at ?? (x !== undefined ? floorSpot(x, ROW, true) : undefined); if (!to) continue; e.st.shots.forEach((s, k) => { if ((s.set ?? 0) === set && s.actors?.[who]?.some((q) => q.at === at)) put(e, k, { actors: { ...s.actors, [who]: s.actors[who].map((q) => (q.at === at ? { ...q, at: to, ...(free ? {} : { pose: poseOf("sit", "", true) as ActorKey["pose"] }) } : q)) } }); }); return true; }
  return false;
};
/** the state the record gives them, written once more from its second on: whatever wins over it ends there */
const state: Answer = function stateAgain(e, f) {
  const i = f.scene!, s = e.st.shots[i], sec = e.C.sec(i), T = f.t - e.start[i]; for (const who of f.who) {
    /* (a puppy in the arms of a boy stands nowhere) */ if (Object.values(s.actors ?? {}).some((l) => l.some((k) => k.hold === who))) return false;
    /* (nor does a dog in the seat of a boat, nor whoever is on somebody's shoulders) */ if (sups(s).some((q2) => q2.who === who && (q2.by === "person" || /\.(?:driver|seat\d*|top\d*)$/.test(q2.on ?? ""))) || s.binds?.some((b) => b.kind === "carry_person" && String(b.on).split(".")[0] === who)) return false;
    const m = markAt(e, i, T), is = isAt(e, who, m), id = groupOf(who, e.ctx.rec), span = e.ctx.told.is[id]?.find((q) => q.v === is), q = span ? e.C.at(span.a) : undefined, t0 = r4(q && q.scene === i ? q.u : 0), z = span ? e.C.at(span.b) : undefined, t1 = z && z.scene === i && z.u > t0 ? z.u : 1.01; if (!is || !/^(?:stand|sit|kneel|crouch|lie)$/.test(is.pose) || /* (who sleeps on a chair sits) */ is.pose === "lie" && /(?:^|-)(?:chair|stool|armchair|bench|seat)$/.test(is.of ?? "") || /* (a bird that flies there is not put on the floor) */ sups(s).some((q2) => q2.who === who && (q2.by === "none" || /* (nor who is still on the way down a ladder) */ q2.move === "climb") && (q2.path?.length ?? 0) > (q2.by === "none" ? 0 : 1) && q2.t >= t0 - 0.2)) return false;
    const me = bodyAt(e, f, who), old = s.actors?.[who] ?? [], had = old.filter((k) => k.at !== undefined && k.t <= t0 + 0.01).at(-1)?.at, x = me ? me.at[0] : 0, ground = !had || /^off/.test(had) || is.pose === "stand" && !/^@/.test(had) || /^@/.test(had) && /:g$/.test(had) !== (is.pose === "sit"), at = ground ? floorSpot(Math.max(-1.3, Math.min(1.3, x)), ROW, is.pose === "sit") : had, pose = poseOf(is.pose, "", /:g$/.test(at)) as ActorKey["pose"];
    const l = [...old.filter((k) => k.t < t0 - 1e-4 || k.t >= t1), ...old.filter((k) => k.t >= t0 - 1e-4 && k.t < t1).map(({ pose: _p, at: _a, ...k }) => { void _p; void _a; return k as ActorKey; }).filter((k) => Object.keys(k).length > 1 && k.t > t0 + 1e-4), { ...(old.find((k) => Math.abs(k.t - t0) < 1e-4) ?? {}), t: t0, at, pose } as ActorKey].sort((a, b) => a.t - b.t);
    put(e, i, { actors: { ...s.actors, [who]: l }, ...(sups(s).some((q2) => q2.who === who) ? withSups(s, sups(s).filter((q2) => q2.who !== who || q2.t < t0 - 1e-4 || q2.t >= t1).concat(t0 > 0 && sups(s).some((q2) => q2.who === who && q2.t < t0 - 1e-4) ? [{ who, t: t0, by: is.pose === "kneel" ? "knees" : "feet", move: "still", turn: { pitch: 0 } } as WorldSupport] : [])) : {}), ...(s.binds ? { binds: s.binds.filter((b) => !(String(b.on).split(".")[0] === who && b.t + b.d > t0 && b.t < t1 - 0.06 /* (one that begins with the next state is that state) */)) } : {}) }); void sec;
  } return true;
};
/** gone is gone: out of the picture from that second on, wherever they still were */
const out: Answer = function outOfThePicture(e, f) {
  const i = f.scene!, s = e.st.shots[i]; if (/twice/.test(f.why)) { let any = false; const l = s.crowds?.map((c) => c), tr = s.travel; if (tr && f.who.some((w) => tr.riders?.includes(w) && s.actors?.[w])) { any = true; const a = { ...s.actors }; for (const w of f.who) delete a[w]; put(e, i, { actors: a }); } void l; return any; }
  for (const who of f.who) { const m = markAt(e, i, f.t - e.start[i]), id = groupOf(who, e.ctx.rec), span = e.ctx.told.is[id]?.find((q) => q.v === isAt(e, who, m)), q = span ? e.C.at(span.a) : { scene: i, u: 0 }, t0 = q.scene === i ? r4(q.u) : 0, me = bodyAt(e, f, who), side = me && me.at[0] < 0 ? "offLeft" : "offRight", old = (s.actors?.[who] ?? []).filter((k) => k.t < t0 - 1e-4); if (!t0 || !old.length) { const a = { ...s.actors }; delete a[who]; put(e, i, { actors: a, ...withSups(s, sups(s).filter((x) => x.who !== who)) }); } else put(e, i, { actors: { ...s.actors, [who]: [...old, { t: t0, at: side, pose: "stand", walk: true } as ActorKey] }, ...withSups(s, sups(s).filter((x) => x.who !== who || x.t < t0 - 1e-4)), ...(s.steps ? { steps: s.steps.filter((x) => x.who !== who || x.t < t0) } : {}) }); }
  return true;
};
/** back on the ground, where they are */
/** what they stand on is not the compiler's: its own ground again; and a flight of steps that is no piece of the place goes */
const footing: Answer = function ownGround(e, f) {
  const i = f.scene!, s = e.st.shots[i], had = s.world?.surfaces, own = e.ctx.src.shots[i]?.world?.surfaces, next = (JSON.stringify(own ?? []) !== JSON.stringify(had ?? []) ? own : had?.filter((q) => q.kind !== "steps" || String(q.id).startsWith("piece."))) ?? [];
  if (!had || JSON.stringify(next) === JSON.stringify(had)) return false; const { surfaces: _s, ...w } = s.world!; void _s; return put(e, i, { world: { ...w, ...(next.length ? { surfaces: next } : {}) } as Shot["world"] });
};
const ground: Answer = function onTheGround(e, f) { const i = f.scene!, s = e.st.shots[i], u = (f.t - e.start[i]) / e.C.sec(i); for (const who of f.who) { const me = bodyAt(e, f, who), l = s.actors?.[who]; if (!me || !l) return false; const from = Math.max(0, ...sups(s).filter((q) => q.who === who && q.t <= u + 0.01).map((q) => q.t)), at = floorSpot(Math.max(-1.35, Math.min(1.35, me.at[0])), ROW, me.pose === "sit"); put(e, i, { actors: { ...s.actors, [who]: l.some((k) => k.at !== undefined && k.t >= from - 1e-4 && k.t <= u + 0.01) ? l.map((k) => (k.at !== undefined && k.t >= from - 1e-4 && k.t <= u + 0.01 ? { ...k, at } : k)) : [...l, { t: r4(from), at } as ActorKey].sort((a, b) => a.t - b.t) }, ...withSups(s, sups(s).filter((q) => q.who !== who || q.t < from - 1e-4 || q.t > u + 0.01)) }); } return true; };
/** the doer goes near enough before the word, on their own side of it */
const nearer: Answer = function stepNearer(e, f) {
  const d = e.ctx.told.deeds[f.deed!], who = f.who[0], me = bodyAt(e, f, who), to = d?.to; if (!me || !to || !loose(e, f, who)) return false; const l = e.ctx.seen.looks.filter((x) => x.scene === f.scene).sort((a, b) => Math.abs(a.t - f.t) - Math.abs(b.t - f.t))[0], id = pieceId(to), o = l?.bodies.find((b) => b.who === id || b.who === `${id}1`), p = o ? o.at : l?.lies.find((x) => pieceId(x.thing.split(" ")[0]) === id)?.at; if (!p || Math.abs(p[1] - me.at[1]) > 1.2) return false;
  const side = me.at[0] <= p[0] ? -1 : 1, x = p[0] + side * (o ? wide(o) + wide(me) * 0.8 : 0.42); return Math.abs(x - me.at[0]) > 0.05 && shift(e, f, who, x);
};
const otherHand: Answer = function otherHand(e, f) { const i = f.scene!, s = e.st.shots[i], u = (f.t - e.start[i]) / e.C.sec(i), hit = (x: NonNullable<Shot["steps"]>[number]) => x.who === f.who[0] && !!x.target && !x.target.startsWith("self") && x.t <= u + 0.12 && x.t + x.d >= u - 0.12; return !!s.steps?.some(hit) && put(e, i, { steps: s.steps.map((x) => (hit(x) && x.part !== "graspers" ? { ...x, part: x.part === "grasper2" ? "grasper" : "grasper2" } : x)) }); };
/** a hand at one's own body, or at what one wears there: the head is where it goes */
const ownBody: Answer = function atOnesOwnBody(e, f) {
  const i = f.scene!, s = e.st.shots[i], who = f.who[0], me = bodyAt(e, f, who), u = (f.t - e.start[i]) / e.C.sec(i), PART: [RegExp, string][] = [[/eye|tear/, "eyes"], [/mouth|lip/, "mouth"], [/ear\b/, "ear"], [/forehead|brow/, "forehead"], [/head|hair|face|cheek/, "head"], [/chest|heart/, "chest"], [/glasses|specs|goggles|hat|cap|crown|turban|helmet/, "head"]]; let any = false;
  const steps = (s.steps ?? []).map((x) => { const id = String(x.target ?? "").split(".")[0]; if (x.who !== who || !id || id === "self" || s.actors?.[id] || x.t > u + 0.2 || x.t + x.d < u - 0.1) return x; const worn = (me?.wears ?? []).some((w) => id.includes(w.toLowerCase())) || e.ctx.told.holds.some((h) => pieceId(h.v.thing) === id && /^(?:head|eyes)$/.test(h.v.at)), part = PART.find(([re]) => re.test(id))?.[1]; if (!part || !worn && !/^(?:eyes?|tears?|mouth|lips|ears?|forehead|head|hair|face|cheeks?|chest|heart)$/.test(id)) return x; any = true; return { ...x, target: `self.${part}` }; }); return any && put(e, i, { steps });
};
const leans: Answer = function leansIn(e, f) { const i = f.scene!, s = e.st.shots[i], u = Math.max(0, (f.t - e.start[i] - 0.4) / e.C.sec(i)); return put(e, i, { steps: [...(s.steps ?? []), { t: r4(u), d: r4(Math.min(1 - u, 1.6 / e.C.sec(i))), who: f.who[0], do: "lean", amount: 0.7 } as NonNullable<Shot["steps"]>[number]].sort((a, b) => a.t - b.t) }); };
/** the thing is where the record has it, said again */
const thing: Answer = function thingAgain(e, f) {
  const i = f.scene!, now = e.st.shots[i], src = e.ctx.src.shots[i], id = pieceId(f.thing ?? ""), own = (h: unknown) => typeof h === "string" && pieceId(h) === id; if (!src || !id) return false; const actors: Record<string, ActorKey[]> = {};
  for (const w of new Set([...Object.keys(now.actors ?? {}), ...Object.keys(src.actors ?? {})])) { /* (and where it leaves the hands) */ const mine = (src.actors?.[w] ?? []).filter((k, n, l) => own(k.hold) || k.hold === null && own(l.slice(0, n).filter((q) => q.hold !== undefined).at(-1)?.hold)), base = (now.actors?.[w] ?? src.actors?.[w] ?? []).map((k) => { if (!own(k.hold)) return k; const { hold: _h, ...rest } = k; void _h; return rest as ActorKey; }); for (const k of mine) { const at = base.findIndex((q) => Math.abs(q.t - k.t) < 1e-4); if (at >= 0) base[at] = { ...base[at], hold: k.hold }; else base.push({ t: k.t, hold: k.hold } as ActorKey); } actors[w] = base.sort((a, b) => a.t - b.t); }
  return put(e, i, { actors, lays: [...(now.lays ?? []).filter((l) => pieceId(l.thing) !== id), ...(src.lays ?? []).filter((l) => pieceId(l.thing) === id)].sort((a, b) => a.t - b.t) });
};
const intoHand: Answer = function intoTheHand(e, f) {
  const i = f.scene!, s = e.st.shots[i], id = e.t.things?.find((x) => pieceId(x.id) === pieceId(f.thing ?? ""))?.id, span = e.ctx.told.holds.filter((h) => h.v.thing === f.thing && /^hands?$/.test(h.v.at)).find((h) => { const a = e.C.at(h.a), b = e.C.at(h.b); return e.start[a.scene] + a.u * e.C.sec(a.scene) <= f.t + 0.1 && e.start[b.scene] + b.u * e.C.sec(b.scene) >= f.t - 0.1; }); if (!id || gameDraws(s, id)) return false; const u = Math.max(0, (f.t - e.start[i] - 0.9) / e.C.sec(i)), actors: Record<string, ActorKey[]> = { ...s.actors };
  const set = (w: string, hold: string | null) => { const l = actors[w]; if (!l) return; const t = r4(u); actors[w] = [...l.map((k) => (k.t > t + 1e-4 && k.hold !== undefined && (hold || k.hold === id) ? (({ hold: _h, ...r }) => { void _h; return r as ActorKey; })(k) : k)).filter((k) => Math.abs(k.t - t) > 1e-4), { ...(l.find((k) => Math.abs(k.t - t) < 1e-4) ?? {}), t, hold } as ActorKey].sort((a, b) => a.t - b.t); };
  if (span) { set(f.who[0], id); return put(e, i, { actors, lays: (s.lays ?? []).filter((l) => l.thing !== id) }); }
  const lie = e.ctx.told.lies[f.thing ?? ""]?.at(-1)?.v, L = e.ctx.layouts[s.set ?? 0], p = lie && L?.placed.find((q) => q.id === pieceId(lie.of)), me = bodyAt(e, f, f.who[0]); set(f.who[0], null); /* (what carries people is here as itself: its drawing is not laid beside it) */ if (s.world?.assemblies?.some((a) => a.id === f.thing)) return put(e, i, { actors, lays: (s.lays ?? []).filter((l) => l.thing !== id) }); return put(e, i, { actors, lays: [...(s.lays ?? []).filter((l) => l.thing !== id), { t: r4(u), thing: id, at: p ? p.id : `@${px((me?.at[0] ?? 0) + 0.34)},${ROW}` }] });
};
/** the world of the shot as the compiler has it: weather, water, lights */
const world: Answer = function worldAgain(e, f) { const i = f.scene!, now = e.st.shots[i], src = e.ctx.src.shots[i], K = ["weather", "weatherIntensity", "water", "lights", "vfx"] as const; if (!src) return false; const next = { ...now } as Record<string, unknown>; for (const k of K) if (src[k] !== undefined) next[k] = src[k]; else delete next[k]; const w = { ...now.world, supports: now.world?.supports } as Record<string, unknown>, o = (src.world ?? {}) as Record<string, unknown>; for (const k of ["forces", "medium", "surfaces", "place"]) if (o[k] !== undefined) w[k] = o[k]; else delete w[k]; if (Object.values(w).some((v) => v !== undefined)) next.world = w; else delete next.world; if (same(next, now)) return false; e.st.shots[i] = next as unknown as Shot; return true; };
const worldTold: Answer = function worldAsTold(e, f) { const i = f.scene!, s = e.st.shots[i], u = Math.max(0, (f.t - e.start[i] - 0.8) / e.C.sec(i)), extra = /nobody told/.test(f.why); if (f.what === "dark") return put(e, i, { lights: [...(s.lights ?? []).filter((x) => x.source || x.t < u), { t: r4(u), on: false }] }); if (/^(?:rain|storm|fog|snow)$/.test(f.what ?? "")) { if (!extra) return put(e, i, { weather: f.what as Shot["weather"] }); const { weather: _w, weatherIntensity: _i, ...rest } = s; void _w; void _i; e.st.shots[i] = rest as Shot; return true; }
  if (extra && f.what === "flood") { const { water: _w, ...rest } = s; void _w; const { medium: _m, ...w } = (rest.world ?? {}) as { medium?: unknown }; void _m; e.st.shots[i] = { ...rest, ...(rest.world ? { world: { ...w, forces: rest.world.forces?.filter((x) => x.kind !== "flow") } } : {}) } as Shot; return true; } if (extra && f.what === "fire") return put(e, i, { vfx: (s.vfx ?? []).filter((x) => x.kind !== "fire"), ...(s.world ? { world: { ...s.world, forces: s.world.forces?.filter((x) => !/heat|spread/.test(x.kind)) } } : {}) }); return false; };
/** after a cut everybody is where they were before it */
const back: Answer = function backInPlace(e, f) {
  const i = f.scene!, j = e.st.shots.findIndex((_, k) => k > 0 && Math.abs(e.start[k] - f.t) < 0.05), n = j > 0 ? j : i, was = e.st.shots[n - 1], s = e.st.shots[n]; if (!was || (was.set ?? 0) !== (s.set ?? 0)) return false; let any = false;
  for (const who of f.who) { const l = was.actors?.[who]; if (!l) continue; const at = l.filter((k) => k.at !== undefined).at(-1)?.at, pose = l.filter((k) => k.pose !== undefined).at(-1)?.pose, now = s.actors?.[who] ?? [], first = now.find((k) => k.t < 0.02), sup = sups(was).filter((q) => q.who === who).at(-1); if (!at || first?.at === at) continue; any = true; const old = first?.at;
    e.st.shots.forEach((x, k) => { if (k < n || (x.set ?? 0) !== (s.set ?? 0)) return; if (k === n) put(e, k, { actors: { ...x.actors, [who]: [{ ...(first ?? {}), t: 0, at, pose: first?.pose && old ? first.pose : pose } as ActorKey, ...now.filter((q) => q !== first)] }, ...(sup && !sups(x).some((q) => q.who === who) ? withSups(x, [...sups(x), { ...sup, t: 0, ...(sup.path ? { path: [{ t: 0, at: sup.path.at(-1)!.at }] } : {}) }]) : {}) }); else if (old && x.actors?.[who]?.some((q) => q.at === old)) put(e, k, { actors: { ...x.actors, [who]: x.actors[who].map((q) => (q.at === old ? { ...q, at } : q)) } }); }); }
  return any;
};
/** the second of two is dropped, what comes at the wrong second goes to its word */
const order: Answer = function onItsWord(e, f) {
  const i = f.scene!, s = e.st.shots[i], who = f.who[0], sec = e.C.sec(i), u = (f.t - e.start[i]) / sec, hit = s.actions?.findIndex((a) => a.who === who && Math.abs(a.t - u) < 0.01) ?? -1; if (hit < 0) return false; if (/times/.test(f.why)) return put(e, i, { actions: s.actions!.filter((_, k) => k !== hit) }); const d = e.ctx.told.deeds[f.deed!]; return !!d && put(e, i, { actions: s.actions!.map((a, k) => (k === hit ? { ...a, t: r4(Math.min(0.98, e.C.at(d.at).u)) } : a)).sort((a, b) => a.t - b.t) });
};
/** out from behind what covers them, or before it */
const clear: Answer = function outFromBehind(e, f) { const who = f.who[0], me = bodyAt(e, f, who); if (!me || !loose(e, f, who)) return false; const by = e.ctx.seen.looks.filter((l) => l.scene === f.scene).flatMap((l) => l.bodies.find((b) => b.who === who)?.behind ?? [])[0], o = by ? bodyAt(e, f, by) : undefined, x = o ? freeNear(e, f, who, me, me.at[0] < o.at[0] ? -1 : 1, 1.1) : freeNear(e, f, who, me, 0, 1.1); return x !== undefined && shift(e, f, who, x, ROW); };
const aside: Answer = function coverStepsAside(e, f) { const who = f.who[0], by = e.ctx.seen.looks.filter((l) => l.scene === f.scene).flatMap((l) => l.bodies.find((b) => b.who === who)?.behind ?? [])[0], o = by ? bodyAt(e, f, by) : undefined, me = bodyAt(e, f, who); if (!o || !me || !by || !loose(e, f, by)) return false; const x = freeNear(e, f, by, o, o.at[0] < me.at[0] ? -1 : 1); return x !== undefined && shift(e, f, by, x); };
/** a long line over a still picture: whoever speaks makes an open gesture, whoever listens looks up */
const gesture: Answer = function openGesture(e, f) {
  const i = f.scene!, s = e.st.shots[i], sec = e.C.sec(i), a = f.t - e.start[i], len = f.d ?? 3, look = e.ctx.seen.looks.filter((l) => l.scene === i && l.t >= f.t).at(0) as Look | undefined, here = (look?.bodies ?? []).filter((b) => !b.thing && b.inside > 0.4 && s.actors?.[b.who]).sort((p, q) => q.box[3] - q.box[1] - (p.box[3] - p.box[1])), say = e.t.scenes[i].speaker, me = here.find((b) => b.who === say) ?? here[0]; if (!me) return false; const o = here.find((b) => b !== me), steps = [...(s.steps ?? [])], T = (x: number) => r4(Math.min(0.96, (a + x) / sec)), busy = (w: string, x: number) => steps.some((q) => q.who === w && q.do !== "look" && q.t * sec < a + x + 1 && (q.t + q.d) * sec > a + x);
  for (let x = Math.min(1.3, len / 2), k = 0; x < len - 0.3; x += 2.2, k++) { const who = k % 2 && o ? o : me, to = who === me ? o : me; if (who === me && !me.holds.length && !busy(me.who, x) && /stand|sit/.test(me.pose)) steps.push({ t: T(x), d: r4(Math.min(1.3, sec - a - x) / sec), who: me.who, do: "reach", part: "grasper", target: "self.front", amount: 0.5 } as (typeof steps)[number]); else steps.push({ t: T(x), d: r4(Math.min(1.3, sec - a - x) / sec), who: who.who, do: "look", target: to?.who ?? "down" } as (typeof steps)[number]); }
  return put(e, i, { steps: steps.sort((p, q) => p.t - q.t).slice(0, 48) });
};
const ANSWERS: Partial<Record<Fault["code"], Answer[]>> = {
  C1: [clear, aside], C2: [again, state, lower], C3: [again, state], C4: [again, ownBody, nearer, otherHand, leans], C5: [again, state, lower], C6: [thing, intoHand], C7: [world, worldTold], C8: [again, free, seat, freeToo, past, backRow, lower],
  C9: [again, back], C10: [clear, aside], C11: [footing, again, ground, lower], C12: [again, out], C13: [again, order], C14: [gesture],
};
