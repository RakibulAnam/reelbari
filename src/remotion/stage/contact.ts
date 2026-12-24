import type { SceneTimeline } from "../schema";
import { eventContacts, pieceBox } from "./events";
import { fpContacts, fpPlanOf } from "../fp/reel";
import { actionContacts, linkBusContacts, type Body } from "./action";
import { ctxOfPlay } from "./grapple";
import { toneAt } from "./tone";
import { eraAt } from "./eras";
import { minorsOf } from "./contract";
// play.ts imports this module too (contactsFor, contactsNear): the cycle is safe only because both sides use the
// other's exports inside function bodies. Keep it that way: no top-level call of castAt here, nor of contactsFor there.
import { castAt, paced, type ActorNow } from "./play";
import type { Staging } from "./types";
import { setMotionCues } from "./setmotion";
import { pathContacts } from "./travel";
import { shotSeed } from "./seed";
import { airborne } from "./airborne";
import { lensKit } from "./styles/figure/late";

/**
 * The CONTACT BUS (MASTER A16j, 07 §7.2 "coupled events"): every frame where something LANDS, with where and how
 * hard. A hit, a kick's foot on the ball, a thrown thing arriving, a piece toppling to the floor, a person hitting
 * the floor, a dropped glass, a door slammed, a knock, a foot stamping, a bang written on screen.
 *
 * Effects and sound are driven by these frames, not by guessed times: the stages draw their impact symbols on the
 * contact frame, and the sound layer plays its impact on the same frame, so the 2D stage, the 3D stage and the
 * audio can never drift apart. The frames come from the very same timing the picture uses (action.ts shares its
 * aim and flight maths with actionContacts), so a symbol lands where the picture shows the hit.
 *
 * Pure and closed form: computed once per staging (cached), never throws; a staging with no actions, no knocks,
 * no slams and no walks has no contacts.
 */

export const CONTACT_KINDS = ["hit", "strike", "fall", "drop", "land", "catch", "slam", "knock", "bang", "stomp", "step"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];
export type Contact = {
  /** the frame of the whole reel it lands on, and the shot frame (both at the `fps` asked for) */
  f: number; at: number;
  /** the same moment in seconds from the start of the reel */
  sec: number;
  shot: number;
  kind: ContactKind;
  /** stage px (the 1080×1920 stage the camera frames), the place the symbol is drawn and the sound is panned to */
  x: number; y: number;
  /** 0..1: a footstep is ~0.15, a dropped cup ~0.4, a kick into a stack ~0.85 */
  strength: number;
  /** who made it, what it landed on (a person or a piece), the designed thing involved, a written sound word */
  by?: string; on?: string; thing?: string; text?: string;
  /** what produced it: an action, a set key (knock, slam), a written sound word, a scripted shake, a walk */
  source: "action" | "set" | "fx" | "shake" | "walk";
};

const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const fin = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** the doors, gates and lids a closing `open` key can slam */
const SLAMS = new Set(["door", "window", "cupboard", "fridge", "almirah", "gate", "box", "car", "rickshaw", "bus", "hut", "building", "shop"]);
/** a stamp, not a step: an angry walk lands harder */
const STOMP_MOODS = new Set(["angry", "stern"]);

const cache = new WeakMap<object, { timeline: SceneTimeline; fps: number; list: Contact[] }>();

const bodiesOf = (actors: ActorNow[]): Body[] => actors.map((a) => ({ who: a.who, x: a.x, y: a.y, scale: a.scale, face: a.face }));

/**
 * Every contact of a reel, in time order. `staging` defaults to the timeline's own; `fps` (default the timeline's)
 * is the frame rate the returned frames are counted in, so the sound layer can ask in its own rate.
 */
export function contactsFor(staging: Staging | null | undefined, timeline: SceneTimeline, fps?: number): Contact[] {
  try {
    const st = (staging ?? timeline?.staging) as Staging | undefined;
    if (!st || !Array.isArray(st.shots) || !Array.isArray(st.sets) || !st.sets.length || !timeline) return [];
    const base = fin(timeline.fps, 30) || 30, rate = fin(fps, base) > 0 ? fin(fps, base) : base;
    const hit = cache.get(st);
    if (hit && hit.timeline === timeline && hit.fps === rate) return hit.list;
    const tl: SceneTimeline = st === timeline.staging ? timeline : ({ ...timeline, staging: st } as SceneTimeline);
    const list = compute(tl, st, base).map((c) => rate === base ? c : { ...c, f: Math.round((c.f * rate) / base), at: Math.round((c.at * rate) / base) });
    cache.set(st, { timeline, fps: rate, list });
    return list;
  } catch {
    return [];
  }
}

/** contacts of one shot only (the stages draw these; `age` is frames since it landed at global frame g) */
export function contactsNear(all: readonly Contact[], shot: number, g: number): (Contact & { age: number })[] {
  return all.filter((c) => c.shot === shot).map((c) => ({ ...c, age: g - c.f }));
}

function compute(tl: SceneTimeline, st: Staging, fps: number): Contact[] {
  const out: Contact[] = [];
  const n = st.shots.length;
  if (!n || !Array.isArray(tl.scenes) || !tl.scenes.length) return out;
  const first = castAt(tl, 0, 0);
  const { meta, starts } = first;
  const shots = Math.min(n, meta.sceneFrames.length);
  const push = (c: Omit<Contact, "sec" | "at">) => {
    if (!Number.isFinite(c.f) || !Number.isFinite(c.x) || !Number.isFinite(c.y)) return;
    out.push({ ...c, f: Math.round(c.f), at: Math.round(c.f - starts[c.shot]), sec: Math.round((c.f / fps) * 1000) / 1000, strength: Math.round(clamp(c.strength) * 100) / 100 });
  };
  for (let i = 0; i < shots; i++) {
    const shot = st.shots[i];
    if (!shot || typeof shot !== "object") continue;
    const len = meta.sceneFrames[i], s0 = starts[i];
    const here = castAt(tl, i, s0);
    const { layout, things } = here;
    const thingTall = (id: string) => things.get(id)?.height ?? 0.3;
    const at = (t: unknown) => Math.round(s0 + clamp(fin(t, 0)) * len);
    const shotStart = out.length;

    // ── actions: where everybody stands at the moment of each one, then the action's own contact frames ──
    for (const ac of Array.isArray(shot.actions) ? shot.actions : []) {
      if (!ac || typeof ac !== "object") continue;
      const f = at(ac.t);
      const bodies = bodiesOf(castAt(tl, i, f).actors0);
      for (const c of actionContacts(ac, bodies, layout, thingTall)) {
        push({ f: f + c.d, shot: i, kind: c.kind, x: c.x, y: c.y, strength: c.strength, ...(ac.who ? { by: ac.who } : {}), ...(c.on ? { on: c.on } : {}), ...(c.thing ? { thing: c.thing } : {}), source: "action" });
      }
    }

    // ── Phase 3: binds and grapples land where the picture shows them (a shove, a throw, a tackle, a tug's loser).
    //    Only shots that carry binds or a fight get any. ──
    if ((Array.isArray(shot.binds) && shot.binds.length) || shot.combat) {
      try {
        const minors = minorsOf(tl.characters, st.cast);
        const tone = toneAt(st.tone, i, eraAt(st.eras, i).era, here.actors0.some((a) => minors.has(a.who)));
        const ctx = ctxOfPlay({ chars: tl.characters ?? [], staging: st, tone, seed: shotSeed(st, i) });
        for (const c of linkBusContacts(shot, s0, (f) => castAt(tl, i, s0 + f).actors0, len, fps, ctx)) push({ ...c, shot: i });
      } catch { /* a broken fight plan makes no contacts; the picture still plays */ }
    }

    // ── the set: a knock (three raps) and a door or lid slammed shut ──
    const lastOpen = new Map<string, number>();
    // what each piece's `open` was when this shot began: keys of earlier shots in the same place still count
    for (const { sh, i: j } of here.run) {
      if (j >= i) break;
      for (const k of Array.isArray(sh.setKeys) ? sh.setKeys : []) if (k && typeof k.open === "number") lastOpen.set(k.piece, k.open);
    }
    const keys = (Array.isArray(shot.setKeys) ? shot.setKeys : []).filter((k) => k && typeof k === "object").slice().sort((a, b) => fin(a.t, 0) - fin(b.t, 0));
    for (const k of keys) {
      const p = layout.placed.find((q) => q.id === k.piece), m = layout.marks[k.piece];
      if (!p || !m) continue;
      const f = at(k.t);
      if (typeof k.knock === "number" && k.knock > 0.05) {
        for (let r = 0; r < 3; r++) push({ f: f + r * Math.round(fps * 0.2), shot: i, kind: "knock", x: m.x, y: m.y, strength: clamp(k.knock) * (r === 2 ? 0.8 : 0.65), on: p.id, source: "set" });
      }
      if (typeof k.open === "number") {
        const was = lastOpen.get(p.id) ?? 0, over = fin(k.over, 0.3);
        // a quick close from properly open is a slam; a slow one is only a soft click and makes no contact
        if (SLAMS.has(p.kind) && was >= 0.3 && k.open <= 0.08 && over <= 0.45) {
          push({ f: f + Math.max(1, over * fps), shot: i, kind: "slam", x: m.x, y: m.y, strength: clamp(0.5 + (was - k.open) * 0.5 * clamp(0.45 / Math.max(0.05, over), 0, 1.2)), on: p.id, source: "set" });
        }
        lastOpen.set(p.id, k.open);
      }
    }

    // ── walks: a footfall every half stride (the walk cycle in rig.ts: one stride per 150 stage px) ──
    for (const [who, list] of here.keysOf) {
      // a bird flies in and a ghost floats: no footfalls. A STOMP! is a person's, or a big creature's on the ground
      const th = things.get(who);
      if (th && airborne(th)) continue;
      const heavy = !th || (th.height ?? 1) >= 0.9;
      let spot: string | null = null, mood = "neutral";
      for (const k of list) {
        if (k.mood) mood = k.mood;
        if (k.at === undefined || k.at === spot) continue;
        if (k.at === "off") { spot = null; continue; }
        const to = layout.spots[k.at], from = spot ? layout.spots[spot] : undefined;
        spot = layout.spots[k.at] ? k.at : spot;
        if (!to || !from || !k.walk || k.f < s0 || k.f >= s0 + len) continue;
        const dist = Math.hypot(to.x - from.x, to.y - from.y), dur = Math.max(10, dist / 11);
        if (dist < 40) continue;
        const every = (dur * 75) / dist, stomp = heavy && STOMP_MOODS.has(mood);
        for (let u0 = every; u0 < dur - 1; u0 += every) {
          // (a walk gets going and stops with weight: the foot falls when it has come that far)
          const e = u0 / dur; let lo = 0, hi = 1; for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (paced(mid, dur) < e) lo = mid; else hi = mid; } const u = lo * dur;
          push({ f: k.f + u, shot: i, kind: stomp ? "stomp" : "step", x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, strength: (stomp ? 0.45 : 0.15) * Math.max(0.6, to.scale), by: who, source: "walk" });
        }
      }
    }

    // ── a sound word written on screen ("ঠক ঠক!") is the sound of a contact: it names the nearest one, or is one ──
    const mine = () => out.slice(shotStart);
    for (const x of Array.isArray(shot.fx) ? shot.fx : []) {
      if (!x || typeof x !== "object") continue;
      const f = at(x.t), m = layout.marks[x.at];
      const near = mine().filter((c) => c.source !== "walk" && Math.abs(c.f - f) <= 4).sort((a, b) => Math.abs(a.f - f) - Math.abs(b.f - f))[0];
      if (near) { if (!near.text && typeof x.text === "string") near.text = x.text; continue; }
      push({ f, shot: i, kind: "bang", x: m?.x ?? 540, y: m?.y ?? 1300, strength: 0.7, ...(m ? { on: x.at } : {}), ...(typeof x.text === "string" ? { text: x.text } : {}), source: "fx" });
    }
    // ── Phase 2: a moving set (a quake's jolt, a stumble on a rocking deck, a cup sliding into the rail) and a prop
    //    on a path landing (a ball's bounces). Only shots that carry setMotion or paths get any. ──
    if (shot.setMotion) {
      const sec = len / fps, seed = shotSeed(st, i);
      const actors = here.actors0.map((a) => ({ who: a.who, x: a.x, y: a.y }));
      const loose = layout.placed.filter((p) => p.def.row === "floor" || p.kind === "thing").map((p) => ({ id: p.id, x: p.x + p.w / 2, w: p.w }));
      for (const c of setMotionCues(shot.setMotion, sec, seed, { actors, loose })) push({ f: s0 + c.t * len, shot: i, kind: c.kind, x: c.x, y: c.y, strength: c.strength, ...(c.by ? { by: c.by } : {}), ...(c.on ? { on: c.on } : {}), source: "set" });
    }
    for (const p of Array.isArray(shot.paths) ? shot.paths : []) {
      for (const c of pathContacts(p)) push({ f: s0 + clamp(c.t) * len, shot: i, kind: "land", x: c.x, y: c.y, strength: c.strength, thing: p.id, source: "action" });
    }
    // ── Phase 4: a collapse's shards, an eroding bank's chunks, a cut's halves (events.ts), and a first-person shot's
    //    own impacts (a cup set down, a knock, a chop). Only shots that carry events, a cut curve or `fp` get any. ──
    if ((Array.isArray(shot.events) && shot.events.length) || (Array.isArray(shot.curves) && shot.curves.some((c) => c && c.param === "cut"))) {
      const kindOf = (id: string) => layout.placed.find((p) => p.id === id)?.kind;
      for (const c of eventContacts((shot as { world?: unknown }).world ? { ...shot, events: lensKit().timedOf(shot, { actors: here.actors0, layout }, len / fps) } : shot, { shot: i, s0, len, fps, seed: shotSeed(st, i), boxOf: (id) => pieceBox(layout, id), kindOf })) push({ ...c, f: c.f, source: c.source });
    }
    if (shot.fp) {
      for (const c of fpContacts(fpPlanOf(tl, i, len / fps))) push({ f: s0 + c.sec * fps, shot: i, kind: c.kind, x: 540, y: 1200, strength: c.kind === "strike" ? 0.4 : 0.3, source: "action" });
    }
    // ── a scripted shake is something landing hard, unless a contact already explains it ──
    for (const t of Array.isArray(shot.shakes) ? shot.shakes : []) {
      const f = at(t);
      if (mine().some((c) => c.source !== "walk" && Math.abs(c.f - f) <= 3)) continue;
      push({ f, shot: i, kind: "bang", x: 540, y: 1300, strength: 0.9, source: "shake" });
    }
  }
  return out.sort((a, b) => a.f - b.f || b.strength - a.strength);
}
