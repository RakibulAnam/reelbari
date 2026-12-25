import { projectionOf } from "../../../remotion/stage/styles/registry";
import { computeTimelineMeta } from "../../../remotion/meta";
import type { SceneTimeline } from "../../../remotion/schema";
import { WINDUP } from "../../../remotion/stage/action";
import { W } from "../../../remotion/stage/catalog";
import { carrierExt } from "../../../remotion/stage/frame2d";
import { headOf } from "../../../remotion/stage/play";
import { METRE, roomAt } from "../../../remotion/stage/room";
import { stood, unlift } from "../../../remotion/stage/shotframe";
import type { Box3 } from "../../../remotion/stage/camera3";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { worldIn } from "../../../remotion/world";

/** what the planner has to know of one scene, read once from the finished blocking. Seconds are seconds of the scene. */
export type Facts = {
  i: number; sec: number; /** the scene's first second in the reel */ from: number; shot: Shot;
  /** on stage at some time in it; at0: from its first frame */
  here: string[]; at0: string[]; /** who comes in, and when (share) */ enters: { who: string; t: number }[];
  /** the one on stage who says the line */
  say?: string; line: string; newPlace: boolean; indoor: boolean; night: boolean; door: boolean; window: boolean; water: boolean; crowd: boolean;
  /** the vehicles of the shot, the one in front first; `aboard`: who sits on which */
  vehicles: string[]; moving: boolean; aboard: Record<string, string>; /** who is carried by whom, on a back or in the arms */ carried: Record<string, string>; /** whom the world itself carries (a wall, a rope, water, a bed): no picture leaves them out */ borne: string[];
  /** the machines of the world (a rocket, a crane): `leaves`: it goes up from the ground in this shot; `goes`: it moves; `stops`: when it has come to where the people are, 0..1 */ machines: { id: string; leaves: boolean; goes: boolean; stops?: number }[];
  /** a thing of the story that is held or lies here, and who has it as the scene opens */
  thing?: string; holds: Record<string, string>;
  /** the shot's own picture (a feed, a page, eyes of somebody): the planner leaves its camera alone */
  locked: boolean;
};

const OFF = /^off/;
/** whom the world carries: by anything but their feet, or on feet that slide (a wave, a slope); in a flood that is everybody */
const borneIn = (w: ReturnType<typeof worldIn>, here: ReadonlySet<string>): string[] => [...new Set([...(w?.supports ?? []).filter((x) => x.by !== "feet" || /^(?:glide|slide|spin|bounce|climb)$/.test(x.move)).map((x) => x.who), ...((w?.forces ?? []).some((f) => f.kind === "flow") ? here : [])])].filter((x) => here.has(x));
const machinesIn = (w: ReturnType<typeof worldIn>): Facts["machines"] => (w?.assemblies ?? []).map((a) => { const p = (w?.supports ?? []).find((s) => s.who === a.id)?.path ?? [], ys = p.map((q) => q.at[1]); return { id: a.id, leaves: ys.length > 1 && Math.max(...ys) - ys[0] > 2, goes: p.length > 1, ...(p.length > 1 && Math.abs(p[p.length - 1].at[0]) < 4 && Math.abs(p[0].at[0]) > 6 ? { stops: p[p.length - 1].t } : {}) }; });
const FULL_SCREEN = ["fp", "rig", "cctv", "feed", "show", "comic", "panels"] as const;
export const isLocked = (sh: Shot): boolean => FULL_SCREEN.some((k) => !!(sh as unknown as Record<string, unknown>)[k]) || !!sh.cam?.some((k) => !!k.mount || !!k.pov || (!!k.view && k.view !== "main"));
export const secondsOf = (t: SceneTimeline): number[] => { const m = computeTimelineMeta(t, null); return m.sceneFrames.map((n) => n / m.fps); };

/** the vehicles of a ride: { id, who sits on it } */
const fleet = (sh: Shot) => { const tr = sh.travel; return tr ? [tr, ...(tr.with ?? [])].map((v) => ({ id: v.id ?? v.carrier, on: [...(v.driver ? [v.driver] : []), ...(v.riders ?? [])] })) : []; };

/** arms, a back or shoulders that hold a person: { the one carried: the one who carries } */
const carriedIn = (sh: Shot): Record<string, string> => Object.fromEntries((Array.isArray(sh.binds) ? sh.binds : []).flatMap((x): [string, string][] => { const b = x as unknown as { kind?: string; who?: unknown; on?: unknown }, who = (Array.isArray(b.who) ? b.who : [b.who])[0], on = typeof b.on === "string" ? b.on.split(".")[0] : ""; return typeof who !== "string" || !on ? [] : /^(?:carry_person|carry|lift)$/.test(b.kind ?? "") ? [[on, who]] : b.kind === "ride" ? [[who, on]] : []; }));

export function factsOf(t: SceneTimeline, staging: Staging): Facts[] {
  const secs = secondsOf(t), people = new Set((t.characters ?? []).map((c) => c.id)), things = new Set((t.things ?? []).map((x) => x.id)), holds: Record<string, string> = {}; let on = new Set<string>(), from = 0;
  return staging.shots.map((shot, i): Facts => {
    const before = staging.shots[i - 1], set = staging.sets[shot.set ?? 0] ?? staging.sets[0], sc = t.scenes[i], rides = fleet(shot), moving = rides.length > 0 && !shot.travel!.stands;
    const moved = !!before && (before.set ?? 0) !== (shot.set ?? 0); if (moved) on = new Set();
    const newPlace = !before || moved || moving !== (!!before.travel && !before.travel.stands) && (sc?.place?.kind ?? "") !== (t.scenes[i - 1]?.place?.kind ?? "");
    const at0 = new Set(on), here = new Set(on), enters: Facts["enters"] = [];
    for (const [who, keys] of Object.entries(shot.actors ?? {})) {
      let inside = on.has(who);
      for (const k of [...keys].sort((a, b) => a.t - b.t)) {
        if (typeof k.at === "string") { const now = !OFF.test(k.at); if (now && !inside && (k.t > 0.02)) enters.push({ who, t: k.t }); if (now && k.t <= 0.02) at0.add(who); if (!now && k.t <= 0.02) at0.delete(who); inside = now; if (now) here.add(who); }
        if (k.hold !== undefined) { if (k.hold) holds[who] = String(k.hold); else delete holds[who]; }
      }
      if (inside) on.add(who); else on.delete(who);
      if (!inside && !at0.has(who) && !enters.some((e) => e.who === who)) here.delete(who);
    }
    const mine = { ...holds };
    for (const a of shot.actions ?? []) { if (!a.thing || !a.who) continue; mine[a.who] ??= a.thing; if (a.kind === "give" && a.to) { delete holds[a.who]; holds[a.to] = a.thing; } else if (a.kind === "drop" || a.kind === "throw" || a.kind === "kick") delete holds[a.who]; }
    const actors = [...here], say = shot.say && here.has(shot.say) ? shot.say : undefined, w = worldIn(shot), kinds = (set?.pieces ?? []).map((p) => `${p.kind} ${p.id}`).join(" ");
    const thing = shot.actions?.find((a) => a.thing)?.thing ?? actors.filter((a) => people.has(a)).map((a) => mine[a]).find((x) => x && things.has(x)) ?? actors.map((a) => mine[a]).find(Boolean) ?? shot.lays?.find((l) => l.at)?.thing;
    const f: Facts = {
      i, sec: secs[i] ?? 4, from, shot, here: actors, at0: [...at0].filter((x) => here.has(x)), enters, ...(say ? { say } : {}), line: (sc?.voiceover ?? "").trim(), newPlace,
      indoor: set?.place === "room" && !rides.length, night: set?.light === "night" || set?.light === "lit", door: /door|gate/.test(kinds), window: /window/.test(kinds),
      water: !!shot.water || !!w?.surfaces?.some((s) => s.mat === "water") || !!shot.travel?.through?.includes("river"), crowd: !!shot.crowds?.length || !!w?.formations?.length || actors.length > 4,
      vehicles: rides.map((v) => v.id), moving, aboard: Object.fromEntries(rides.flatMap((v) => v.on.map((x) => [x, v.id]))), carried: carriedIn(shot), borne: borneIn(w, here), machines: machinesIn(w), ...(thing ? { thing } : {}), holds: mine, locked: isLocked(shot),
    };
    from += f.sec; return f;
  });
}

// ───────────── where the bodies are, in the room ─────────────
/** one look at a scene: every body and every vehicle as a box; hands: where the working hand of each person is */
export type Look = { t: number; bodies: Box3[]; vehicles: Box3[]; raised: string[]; /** who is on a seat, a bed, a branch: without them it would stand there empty */ seated: string[] };
const LOOKS = [0.04, 0.14, 0.25, 0.37, 0.5, 0.63, 0.75, 0.86, 0.96] as const;
const seen = new WeakMap<Staging, Map<string, Look[]>>();

/** The blocking as the stage really plays it, nine looks a scene, without any camera: the planner's own keys are taken out first. */
export function looksOf(t: SceneTimeline, staging: Staging, i: number): Look[] {
  let m = seen.get(staging); if (!m) seen.set(staging, (m = new Map())); const secs = secondsOf(t), key = `${t.template}|${i}|${secs[i]}`, had = m.get(key); if (had) return had;
  const bare = bareOf(t, staging), sc = bare.scenes[i], fps = t.fps || 30, dur = Math.round((secs[i] ?? 4) * fps), from = Math.round(secs.slice(0, i).reduce((a, b) => a + b, 0) * fps);
  // (a real room is wider than the page: whoever is pushed aside in it is still there for a lens)
  const wider = (bare.staging!.shots[i] as { world?: unknown }).world && /^(?:lens|cards)$/.test(projectionOf(t.template)) ? 500 : 0;
  const out = LOOKS.flatMap((u): Look[] => {
    try {
      const q = stood(bare, sc, i, Math.min(dur - 1, Math.round(u * dur)), dur, from), raised: string[] = [], seated = q.pl.actors.filter((a) => !/^off/.test(a.spot) && (a.spot.includes(".") || !!a.ride)).map((a) => a.who);
      const ext = q.p2.travel && q.p2.travelNow ? carrierExt(q.p2.travel) : null, all = ext ? ext.fleet ?? [{ id: q.p2.travel!.id ?? q.p2.travel!.carrier, e: ext }] : [];
      const vehicles = all.map(({ id, e }): Box3 => { const at = roomAt((e.l + e.r) / 2, e.b), k = -at[2] / 3000; return { who: id, at: [at[0], 0, at[2]], h: (e.b - e.t) * k, half: ((e.r - e.l) / 2) * k, head: [at[0], (e.b - e.t) * k, at[2]], headR: 0, heading: 90 }; });
      const bodies = q.pl.actors.map(unlift).flatMap((a): Box3[] => {
        // (whom the world carries is where the world has them, metres beside the old stage: the lens goes there, so they are not out of the picture)
        const borne = (a as { carried?: { at: readonly number[] } }).carried; if (/^off/.test(a.spot) || !borne && (a.x < -60 - wider || a.x > W + 60 + wider)) return [];
        const ride = /:on\.([^.]+)\./.exec(a.spot)?.[1], bed = vehicles.find((v) => v.who === ride), at = bed ? roomAt(a.x, a.y, -bed.at[2]) : borne ? roomAt(a.x, a.y, 30 - borne.at[2] * METRE) : roomAt(a.x, a.y), d = -at[2], k = d / 3000, h = headOf(a), box = a.at?.box, tall = box ? -box.t : a.thingPx ?? 640 * a.scale, mid = box ? (box.l + box.r) / 2 : 0, half = box ? (box.r - box.l) / 2 : a.thingPx ? a.thingPx * 0.42 : 120 * a.scale, hand = a.at?.hand, top = a.y - h.y + (a.at?.r ?? 0);
        // an arm over the head: a close-up would cut it off
        if (a.at && tall > top * 1.12) raised.push(a.who);
        return [{ who: a.who, at: [at[0] + mid * k, bed || borne ? at[1] : 0, at[2]], h: Math.max(0.4, tall * k), half: Math.max(0.25, half * k), head: [at[0] + (h.x - a.x) * k, at[1] + (a.y - h.y) * k, at[2]], headR: (a.at?.r ?? tall * 0.11) * k, heading: a.face * 42, ...(hand ? { reach: [[at[0] + hand.x * k, at[1] - hand.y * k, at[2]]] } : {}) }];
      });
      return [{ t: u, bodies, vehicles, raised, seated }];
    } catch { return []; }
  });
  m.set(key, out); return out;
}
const bares = new WeakMap<Staging, SceneTimeline>();
/** the reel with no planned camera in it */
/** (whoever the world carries stands elsewhere once a lens films them, and every reel is filmed: stage/carry.ts) */
const ANY = { setup: "wide-front", why: "place", yaw: 0, pitch: 0, fov: 32, share: 0.34 };
export function bareOf(t: SceneTimeline, staging: Staging): SceneTimeline {
  const had = bares.get(staging); if (had && had.template === t.template && had.scenes === t.scenes) return had;
  const b = { ...t, staging: { ...staging, shots: staging.shots.map((s) => ({ ...s, cam: [{ t: 0, size: "wide" as const, lens: { ...ANY, frame: Object.keys(s.actors ?? {}) } }] })) } } as SceneTimeline; bares.set(staging, b); return b;
}
/** seconds a hit or a throw is wound up before it lands */
export const WIND = WINDUP / 30;
