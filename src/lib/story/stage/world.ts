import type { WorldBlock } from "../../../remotion/world/types";
import type { Told } from "../types";
import { VEHICLE } from "../repair";
import { HIGH, WATERY } from "./spots";

/** Water, high ground and vehicles of a place, from the record (STORY 5.5). */
export type Terrain = {
  /** somebody stands high in this place: how high, and where the edges of the gap are (metres across) */
  high?: { h: number; ids: string[]; far?: string; left?: [number, number]; right: [number, number] };
  /** a boat is used here: the ground is water */
  sea?: boolean;
  vehicles: string[];
};
/** a vehicle in the words the machine builder reads (remotion/world/kits). An open boat is asked for as a craft: its "boat" has a roof that hides who sits in it */
export const machineWords = (id: string): string => (/boat|canoe|raft|dinghy/.test(id) ? "orange floating water craft" : /scoot|moped/.test(id) ? "red scooter" : /motor/.test(id) ? "motorbike" : /cycle|bike/.test(id) ? "bicycle" : id.replace(/-/g, " "));
export const isBoat = (id: string) => /boat|canoe|raft|dinghy|ship|ferry/.test(id);
/** floor heights: a story on roofs only needs the gap to be seen, a flooded one needs air between the water and the eaves */
const ROOF = 2.3, EAVE = 1.7;

export function terrainOf(told: Told, place: string, has: readonly string[]): Terrain {
  const used = new Set<string>(), sea0 = told.world.some((w) => w.v.what === "flood" && w.v.place === place), ofs = Object.values(told.is).flatMap((l) => l.filter((s) => s.v.place === place && s.v.of).map((s) => s.v)), near = new Set([...ofs.map((v) => v.of!), ...told.deeds.map((d) => d.to ?? ""), ...told.deeds.map((d) => d.with ?? "")]);
  for (const id of [...has, ...ofs.map((v) => v.of!)]) if (VEHICLE.test(id.replace(/-/g, " ")) && near.has(id)) used.add(id);
  const vehicles = [...used], sea = sea0 && vehicles.some(isBoat), highs = [...new Set([...(HIGH.test(place) ? [place] : []), ...ofs.filter((v) => HIGH.test(v.of!) && (v.rel === "on" || v.pose === "hang" || v.pose === "fly")).map((v) => v.of!)])], hangs = ofs.some((v) => v.pose === "hang"), leaps = ofs.some((v) => v.pose === "fly"), far = highs.find((id) => /next|other|second|far|opposite/.test(id));
  const high = !highs.length || (!far && HIGH.test(place) && !hangs && !leaps && !sea) ? undefined : far || leaps && !sea ? { h: ROOF, ids: highs, ...(far ? { far } : {}), left: [-9, -0.42] as [number, number], right: [0.36, 9] as [number, number] } : { h: sea ? EAVE : ROOF, ids: highs, right: [0.42, 9] as [number, number] };
  return { ...(high ? { high } : {}), ...(sea ? { sea } : {}), vehicles };
}
/** knee, waist and chest deep, metres */
const DEEP: [number, number][] = [[0.5, 0.15], [1, 0.42], [2, 0.5], [3, 0.95]];
export const deepOf = (level: number) => DEEP.find(([l]) => level <= l)?.[1] ?? 0.95;

/** the solid ground of a place that has more than a floor. "ground" is not drawn: it carries whoever crosses the gap */
export function groundOf(tr: Terrain): Pick<WorldBlock, "surfaces" | "place" | "medium"> {
  const surfaces: NonNullable<WorldBlock["surfaces"]> = [], flat = (id: string, from: number, to: number, h: number) => surfaces.push({ id, kind: "flat", mat: "tiles", grip: 0.8, from: [from, h], to: [to, h], edges: "drop" });
  if (tr.high) { if (tr.high.left) flat("nearroof", ...tr.high.left, tr.high.h); flat("farroof", ...tr.high.right, tr.high.h); }
  if (!tr.sea) return surfaces.length ? { surfaces } : {};
  surfaces.push({ id: "ground", kind: "waves", mat: "water", grip: 0.2, A: 0.1, L: 9 });
  return { surfaces, place: { shell: "open", ground: "water", horizon: { kind: "city", at: 0.45 }, marks: [], fill: [] }, medium: { base: { kind: "air", g: 9.8, vt: 50, tempo: 1, see: 200 }, parts: [{ kind: "water", region: "below", y: 0 }] } };
}
export { WATERY };
