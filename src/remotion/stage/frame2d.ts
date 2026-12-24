import { carrierAnchor, fleetOf, type Travel } from "./travel";

/** What the picture must keep clear of or whole, in stage px: the caption's band and the vehicle people ride. */
export type Ext = { l: number; r: number; t: number; b: number ; /** the vehicles of a ride the story told, each by its id */ fleet?: { id: string; e: Ext }[] };

/** the one-word caption's top (share of the frame height) and where its words end: faces are kept out of it */
export const CAPTION_TOP = 0.76, CAPTION_LOW = 0.86;

/** a vehicle's drawn extent around its anchor, facing right (travelview drawVehicle): left, right, top */
const CARRIER_EXT: Record<string, [number, number, number]> = {
  rickshaw: [-180, 360, -430], cycle: [-200, 245, -260], motorbike: [-210, 230, -260], cng: [-200, 240, -310], car: [-220, 225, -240], bus: [-460, 460, -450],
  truck: [-340, 320, -340], train: [-540, 540, -530], boat: [-440, 370, -260], launch: [-570, 590, -630],
};

/** the vehicle the people ride (a 2D ride with the carrier drawn in the picture), or null */
export function carrierExt(tr: Travel | null | undefined): Ext | null {
  if (!tr || tr.view === "window" || tr.carrier === "plane" || tr.carrier === "feet") return null;
  const e = CARRIER_EXT[tr.carrier];
  if (!e) return null;
  // the story's own ride knows each of its vehicles, so the camera can go to one of them
  if (tr.told) { const all = fleetOf(tr).map((v) => ({ id: v.id ?? v.carrier, e: carrierExt({ ...v, with: undefined, told: undefined }) })).filter((x): x is { id: string; e: Ext } => !!x.e); return { ...union(all.map((x) => x.e)), fleet: all }; }
  const a = carrierAnchor(tr), B = tr.big ?? 1, x0 = a.x + e[0] * tr.dir * B, x1 = a.x + e[1] * tr.dir * B;
  return { l: Math.min(x0, x1), r: Math.max(x0, x1), t: a.y + e[2] * B, b: a.y + 10 };
}

const union = (xs: Ext[]): Ext => ({ l: Math.min(...xs.map((e) => e.l)), r: Math.max(...xs.map((e) => e.r)), t: Math.min(...xs.map((e) => e.t)), b: Math.max(...xs.map((e) => e.b)) });
