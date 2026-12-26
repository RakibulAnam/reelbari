import { massOf } from "../../../remotion/recipe/species"; import { carX } from "./vehicles"; import { pulledBy } from "../kinds"; import type { SceneTimeline } from "../../../remotion/schema";
import type { Layout } from "../../../remotion/stage/catalog";
import type { Shot, Staging } from "../../../remotion/stage/types";
import { nowOf } from "../play";
import { clockOf } from "../recut";
import type { Rec, Rung, Told } from "../types";
import { gapIn, groupOf, Scene, type Memory } from "./scene";
import { motionEnd } from "./motion";
import { homes, isMob, teamOf } from "./spots";
import { isBoat, saidIn, terrainOf } from "./world";

export type Compiled = { staging: Staging; /** by number of the deed */ rungs: Record<number, Rung>; notes: string[] };
/** a set of the reel: a place at an hour */
export type SetAt = { place: string; time?: string; bridge?: "whole" | "cracked" | "broken" }; import { bridgeAt } from "../bridge";
export type Order = { rec: Rec; /** one per set of t.staging, same order */ sets: readonly SetAt[]; layouts: readonly Layout[]; /** scenes to be staged one rung lower: states only */ low?: ReadonlySet<number>; /** deeds (by number) staged as what is true after them */ lowDeeds?: ReadonlySet<number> };

/** which sets the reel needs, and in which each scene plays */
export function setsOf(told: Told, rec: Rec, t: SceneTimeline): { sets: SetAt[]; of: number[] } {
  const C = clockOf(t, rec), sets: SetAt[] = [], of = t.scenes.map((_, i) => { const m = C.from(i), place = rec.beats.filter((b) => b.s <= m.s).pop()?.place ?? rec.places[0].id, time = nowOf(told.time, m), bridge = bridgeAt(told, rec.places.find((p) => p.id === place), C.at, i), k = sets.findIndex((s) => s.place === place && s.time === time && s.bridge === bridge); return k >= 0 ? k : sets.push({ place, ...(time ? { time } : {}), ...(bridge ? { bridge } : {}) }) - 1; });
  return { sets, of };
}

/** The only writer of people, hands, holds, supports and deeds (STORY 5). Reads no words. A scene that cannot be staged is staged as its states. */
export function compile(told: Told, t: SceneTimeline, o: Order): Compiled {
  const { rec } = o, C = clockOf(t, rec), { of } = setsOf(told, rec, t), rungs: Record<number, Rung> = {}, notes: string[] = [], shots: Shot[] = [], places = new Map<string, Memory>();
  t.scenes.forEach((_, i) => {
    const place = o.sets[of[i]]?.place ?? rec.places[0].id, had = places.get(place) ?? fresh(told, rec, place, of[i]), keep = (m: Memory): Memory => ({ ...m, men: new Map([...m.men].map(([w, x]) => [w, { ...x }])), seats: new Map(m.seats), cars: new Map(m.cars), crew: new Map([...m.crew].map(([k, v]) => [k, [...v]])), side: new Map(m.side), seen: new Set(m.seen) });
    const go = (low: boolean) => { const mem = keep(had), one = new Scene(told, t, o, C, i, of[i], place, mem, low), shot = motionEnd(one, one.make()); places.set(place, mem); Object.assign(rungs, one.rungs); notes.push(...one.notes); return shot; };
    const low = !!o.low?.has(i); try { shots.push(go(low)); } catch (e) { notes.push(`scene ${i + 1}: staged as it ends (${e instanceof Error ? e.message : e})`); try { shots.push(go(true)); } catch { shots.push({ set: of[i], cam: [{ t: 0, size: "wide" }], actors: {}, say: t.scenes[i].narrated ? null : t.scenes[i].speaker } as Shot); } }
  });
  /* (what is alive and as large as a house stays in the middle, behind the others) */ for (const c of rec.cast) if (massOf(c.what)) for (const sh of shots) for (const k of sh.actors?.[c.id] ?? []) if (k.at?.startsWith("@")) k.at = "@560,1462"; return { staging: { ...(t.staging as Staging), shots }, rungs, notes };
}

function fresh(told: Told, rec: Rec, place: string, set: number): Memory {
  const tr = terrainOf(told, rec.places.find((p) => p.id === place) ?? { id: place, what: "", in: false, has: [] }, saidIn(rec, place)), who = rec.cast.flatMap((c) => (isMob(c.id, rec) ? [] : teamOf(c.id, rec) ?? [c.id])), here = who.filter((w) => (told.is[w] ?? told.is[groupOf(w, rec)] ?? []).some((s) => s.v.place === place && s.v.pose !== "gone"));
  const loose = here.filter((w) => (told.is[w] ?? told.is[groupOf(w, rec)]).some((s) => s.v.place === place && !/^(?:gone|hang|ride|fly)$/.test(s.v.pose)));
  const busy = (w: string) => told.deeds.filter((d) => d.who === w || d.to === w).length * 2 + (w === groupOf(w, rec) ? 1 : 0) + rec.sentences.filter((s) => s.says === w).length * 3, sits = (w: string) => (told.is[w] ?? []).some((s) => s.v.place === place && /sit|lie/.test(s.v.pose) && !!s.v.of), feet = loose.filter((w) => !sits(w)).sort((a, b) => busy(b) - busy(a)), /* (a bridge, a mountain that is alive stands behind everybody) */ huge = feet.filter((w) => !!massOf(rec.cast.find((c) => c.id === w)?.what ?? "")), small = feet.filter((w) => !huge.includes(w)), front = small.slice(0, small.length > 4 ? 3 : 4), back = [...huge, ...small.slice(front.length)];
  const fore = homes(told, place, [...loose.filter(sits), ...front], tr.vehicles.some((v) => !isBoat(v)) ? [-1.2, 0.1] : undefined);
  // the second row looks through the gaps of the first
  const rear = new Map<string, number>(); for (const w of back) rear.set(w, huge.includes(w) ? 0 : gapIn([...fore.values()], [...rear.values()]));
  return { set, men: new Map(), seats: new Map(), back: new Set(back), home: new Map([...rear, ...fore]), cars: new Map(tr.vehicles.map((v, k) => [v, isBoat(v) ? (tr.high ? -0.78 : 0) : /* (room before it for whoever pulls it) */ pulledBy(told, rec, v).length ? -0.75 : carX(tr.vehicles, k)])), crew: new Map(), seen: new Set(), tr, side: new Map() };
}
export { setsOf as placesFor };
