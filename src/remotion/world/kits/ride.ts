import type { ActorNow } from "../../stage/play";
import { fleetOf, type Travel, type TravelNow } from "../../stage/travel";
import type { MachineNow, Told } from "../assembly";
import { poseOf } from "../assembly";
import { turned } from "../../recipe/math";
import { machineOf } from "./index";

/**
 * A TOLD RIDE AS A REAL VEHICLE (new reels, styles with a lens): the carrier of `shot.travel` is a machine that stands in the middle
 * of the room while the road runs under it, so it can be seen from the front, from three quarters and from behind, and whoever is on
 * it sits in its seats from every side.
 */
/** stage px of a travelling set to metres of road */
export const PX = 100;
const wordOf: Record<string, string> = { cng: "cng", launch: "launch", boat: "boat", plane: "plane" };
export const vehicleId = (v: Travel): string => v.id ?? v.carrier;
/** how far beside the first one each vehicle drives, metres into the picture */
const LANE = 2.7;
export function rideMachines(tr: Travel, now: TravelNow, sec: number, t: number): MachineNow[] {
  if (tr.carrier === "feet") return []; const list = fleetOf(tr), mean = list.reduce((s, v) => s + (v.cx ?? 540), 0) / list.length;
  return list.map((v, i) => { const m = machineOf({ id: vehicleId(v), what: wordOf[v.carrier] ?? v.carrier }), v0 = now.speed / PX, says: Told = { at: [list.length > 1 ? ((v.cx ?? 540) - mean) / 200 : tr.told ? ((v.cx ?? 540) - 540) / 314 : 0, m.goes?.on === "air" ? 0.6 : now.bob / 520, list.length > 1 ? -i * LANE : 0], yaw: v.dir * 90, gone: now.dist / PX, v: v0, nose: now.sway * 0.5 };
    return poseOf(m, { gone: says.gone, sec, t, on: v0 > 0.1 || m.goes?.on === "air" ? 1 : 0, f: turned(says.at, says.bank ?? 0, says.yaw - 90, says.nose ?? 0) }, { v: v0 }); });
}
const ON = /:on\.([^.]+)\.(\w+)/;
/** who sits where: the one the words put at the bar drives, the others take the seats behind in the order they are named */
export function rideSeats(tr: Travel, ms: readonly MachineNow[], actors: readonly ActorNow[]): Map<string, { n: MachineNow; seat: string }> {
  const out = new Map<string, { n: MachineNow; seat: string }>(), used = new Set<string>(); void tr;
  const put = (a: ActorNow, drives: boolean, id?: string) => { const n = ms.find((q) => q.m.id === id) ?? ms[0]; if (!n) return; const s = n.m.seats.find((q) => (drives ? q.role === "drive" : q.role !== "drive") && !used.has(`${n.m.id}.${q.id}`)) ?? n.m.seats.find((q) => !used.has(`${n.m.id}.${q.id}`)); if (!s) return; used.add(`${n.m.id}.${s.id}`); out.set(a.who, { n, seat: s.id }); };
  // nobody is said to drive one's own bicycle, car or boat: the first of them does
  const own = /^(?:cycle|motorbike|car)$/, on = actors.map((a) => ({ a, m: ON.exec(a.spot) })).filter(({ a, m }) => (tr.told ? !!m || a.layer === "ride" : !a.thingPx && !a.spot.startsWith("off")));
  for (const { a, m } of on) if (m ? m[2] === "drive" : !!a.ride) put(a, true, m?.[1]);
  for (const { a, m } of on) if (!out.has(a.who)) { const n = ms.find((q) => q.m.id === m?.[1]) ?? ms[0]; put(a, !!n && own.test(n.m.what) && !used.has(`${n.m.id}.driver`), m?.[1]); }
  return out;
}
