import type { SceneTimeline } from "../../../schema";
import type { ActorNow, Play } from "../../play";
import { FLOOR, W } from "../../catalog";
import { seatRiders, type RideCtx } from "../../phase2";
import { POSES } from "../../rig";
import { fleetOf, type Travel, type TravelNow } from "../../travel";
import { fitted, measured, rideSize, seatInside } from "./ride";
import { DRIVER, recipeFor } from "./where";
import { dimsOf } from "../../../character/body/proportions";
import { gaitPhase, gaitPose } from "../../../character/body/gait";
import { blendPose, walkPose, type Pose } from "../../rig";

/**
 * A ride the story's memory put together (travel.ts `told`). Who sits where is in the name of their spot
 * (`@x,y:on.<vehicle>.drive`), so nobody is guessed onto a vehicle or off it: each vehicle of the picture seats its own
 * people, whoever gets on or off is seen going between the road and the seat, and the rest stand on the road.
 */
const ON = /:on\.([a-z]+\d*)\.(drive|ride)$/;
export const onVehicle = (spot: string | null | undefined): { v: string; drives: boolean } | null => { const m = ON.exec(spot ?? ""); return m ? { v: m[1], drives: m[2] === "drive" } : null; };
const idOf = (v: Travel) => v.id ?? v.carrier;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** each bicycle of the picture cut to its own rider, as big as the picture has room for */
export function toldFleet(t: SceneTimeline, actors: ActorNow[], tr: Travel): Travel {
  const fit = (v: Travel): Travel => {
    { const id = actors.find((a) => { const o = onVehicle(a.spot); return o?.v === idOf(v) && o.drives; })?.who ?? v.driver ?? v.fit ?? DRIVER, q = measured(t, { who: id, tall: actors.find((a) => a.who === id)?.tall }, v); if (q !== v) return q; }
    if (v.carrier !== "cycle" || !v.big) return v; /* (it does not change its size when they get off) */ const id = actors.find((a) => { const o = onVehicle(a.spot); return o?.v === idOf(v) && o.drives; })?.who ?? v.driver ?? v.fit; if (!id) return v; const who = actors.find((a) => a.who === id) ?? ({ who: id, tall: 1, scale: 1 } as ActorNow);
    const k = v.size ?? 1, q = fitted(t, [{ ...who, spot: "cycle.driver" }], { ...v, big: v.big / k, size: 1 }); return q?.big ? { ...v, big: Math.round(q.big * k * 100) / 100 } : v;
  };
  const head = fit(tr); return tr.with ? { ...head, with: tr.with.map(fit) } : head;
}

/** Whoever sits behind the driver of a bicycle or a motorbike has a hand on the driver's back: nobody rides pillion with both hands in the air. What a hand has to do goes before it. */
export function pillions(pl: Play, tr: Travel | null | undefined): Play {
  if (!tr || tr.view === "window") return pl; let touch: Play["touch"] | null = null;
  for (const v of fleetOf(tr)) {
    if (!/^(?:cycle|motorbike)$/.test(v.carrier)) continue; const mine = (a: ActorNow) => (tr.told ? onVehicle(a.spot)?.v === idOf(v) : a.spot.startsWith(`${v.carrier}.`)), d = pl.actors.find((a) => a.ride && mine(a)); if (!d) continue;
    for (const a of pl.actors) if (a !== d && !a.ride && !a.thingPx && mine(a) && a.moveT >= 1 && !pl.touch?.[a.who]) (touch ??= { ...pl.touch })[a.who] = { kind: "hold", target: `${d.who}.back`, k: 1, at: { x: d.x, y: d.y - 150 } } as Play["touch"][string];
  }
  return touch ? { ...pl, touch } : pl;
}
/** Running or walking with the picture: the ground goes by under them, their legs turn by the ground they cover, and their arms are the gait's own. Where the ground comes to a stop, so do they. */
function onFoot(a: ActorNow, tr: Travel, now: TravelNow): ActorNow {
  if (tr.roadside?.includes(a.who)) return { ...a, x: a.x - now.dist * tr.dir, layer: "ride" /* (nobody pushes them back into the picture) */ };
  const by = tr.gait?.[a.who]; if (!by || a.layer !== "floor" || a.spot.startsWith("off") && a.moveT >= 1) return a; const k = Math.max(0, Math.min(1, (now.speed / Math.max(1, tr.speed)) * 2.5)); if (k < 0.04) return a;
  const dist = now.dist + (a.x - W / 2) * tr.dir, size = Math.max(0.2, a.tall ?? 1), run = by === "run", fig = a.fig; let gait: Pose;
  if (fig) { const g = run ? "run" : "walk"; gait = gaitPose(g, gaitPhase(g, dist, dimsOf(fig), fig), fig); }
  else { const p = walkPose(dist / ((run ? 230 : 150) * size)); gait = run ? { ...p, lean: p.lean + 12, armN: [p.armN[0] * 1.4, p.armN[1] * 1.2 + 62], armF: [p.armF[0] * 1.4, p.armF[1] * 1.2 + 62], legN: [p.legN[0] * 1.45, p.legN[1] * 1.5], legF: [p.legF[0] * 1.45, p.legF[1] * 1.5] } : p; }
  return { ...a, face: tr.dir, pose: k < 1 ? blendPose(a.pose, gait, k) : gait, walking: true, from: null, moveT: 0.5, gone: now.dist, way: undefined, stride: { gait: by, vx: (now.speed * tr.dir) / 30, phase: 0 } } as ActorNow;
}
export function toldRow(t: SceneTimeline, actors: ActorNow[], tr: Travel, now: TravelNow, ctx: RideCtx, sec: number, shotT: number): ActorNow[] {
  if (tr.carrier === "feet") return actors.map((a) => onFoot(tr.drift?.[a.who] ? { ...a, x: a.x + tr.drift[a.who] * tr.dir * shotT } : a, tr, now));
  const REST = POSES.stand, fleet = fleetOf(tr), seated = new Map<ActorNow, ActorNow>(), extra: ActorNow[] = [];
  for (const v of fleet) {
    // on it now, or just getting off it: the seat they leave is where they set out from
    const crew = actors.map((a) => { const on = onVehicle(a.spot), was = a.moveT < 1 ? onVehicle(a.from) : null, o = on?.v === idOf(v) ? on : was?.v === idOf(v) ? was : null; return o ? { a, drives: o.drives } : null; }).filter((x): x is { a: ActorNow; drives: boolean } => !!x);
    if (!crew.length) continue;
    const sat = crew.map(({ a, drives }, i): ActorNow => ({ ...a, x: 900 - i * 90, spot: drives ? `${v.carrier}.driver` : `${v.carrier}.seat`, from: null, moveT: 1, walking: false, pose: drives || a.walking ? { ...a.pose, armN: REST.armN, armF: REST.armF, legN: REST.legN, legF: REST.legF, lean: 0, hip: REST.hip } : a.pose }));
    // a hired one that rolls has somebody at its bars: nobody in particular, when the story names no one
    if (!tr.stands && !crew.some((c) => c.drives) && /^(?:rickshaw|cng|boat)$/.test(v.carrier)) extra.push({ ...sat[0], who: DRIVER, spot: `${v.carrier}.driver`, held: null, emote: null, worn: undefined, off: undefined, fig: undefined, tall: 1, scale: 1.25, mood: "neutral", look: [0.6, 0] } as ActorNow);
    const mine = extra.filter((e) => e.spot === `${v.carrier}.driver` && !sat.includes(e)), roles: Record<string, string> = Object.fromEntries(crew.filter((c) => c.drives).map((c) => [c.a.who, "driver"])); for (const e of mine) { roles[e.who] = "driver"; extra.splice(extra.indexOf(e), 1); }
    const size = rideSize(t, v), done = seatInside(t, seatRiders([...sat, ...mine], { ...v, driver: undefined, riders: undefined, speedKeys: undefined }, now, { ...ctx, roles, minors: undefined, size }), v, sec);
    crew.forEach(({ a, drives }, i) => seated.set(a, { ...done[i], /* (a child behind the driver sits up close: its arms are short) */ x: done[i].x + (!drives && (recipeFor(t, a.who)?.height ?? 1) < 0.8 && /^(?:cycle|motorbike)$/.test(v.carrier) && crew.some((c) => c.drives) ? done[i].face * (v.carrier === "cycle" ? 60 : 44) : 0), layer: "ride", spot: a.spot, from: a.from, moveT: a.moveT }));
    for (const e of done.slice(sat.length)) extra.push({ ...e, layer: "ride", spot: `@0,0:on.${idOf(v)}.drive` });
  }
  const out = actors.map((a): ActorNow => {
    const s = seated.get(a), on = onVehicle(a.spot);
    if (!s) {
      // (on foot before a ride or after it)
      if (tr.gait?.[a.who]) return onFoot(tr.drift?.[a.who] ? { ...a, x: a.x + tr.drift[a.who] * tr.dir * shotT } : a, tr, now);
      // by the road: the ride goes past them, on its far side
      if (tr.roadside?.includes(a.who) && !tr.stands && !a.spot.startsWith("off")) { const x = W / 2 - tr.dir * (300 + now.dist * 0.9); return { ...a, x, y: FLOOR + 262, scale: 0.74 * (a.tall ?? 1), layer: "ride" /* (nobody pushes them back into the picture) */ }; }
      // beside what stands on the road people are the size its riders are
      return tr.stands && !/^off/.test(a.spot) ? { ...a, scale: a.scale * Math.min(1, 0.92 * Math.max(0.84, tr.size ?? 1)) } : a;
    }
    if (a.moveT >= 1 || (!a.from && on)) return s;
    // up onto the seat or down from it, between the road and exactly where they sit
    // (down beside the seat first and then away along the ground, in front of the ride; the other way round to get on)
    const u = a.moveT, k = on ? u : 1 - u, soft = (q: number) => { const c = Math.max(0, Math.min(1, q)); return c * c * (3 - 2 * c); }, e = soft(k / 0.58), up = soft((k - 0.5) / 0.5);
    return { ...a, x: mix(a.x, s.x, e), y: mix(a.y, s.y, up), scale: mix(a.scale, s.scale, e), layer: k < 0.8 ? "step" /* (neither a rider any more, nor pushed aside on the way) */ : "ride", ...(k > 0.93 ? { pose: s.pose, face: s.face } : {}) };
  });
  return [...out, ...extra];
}
