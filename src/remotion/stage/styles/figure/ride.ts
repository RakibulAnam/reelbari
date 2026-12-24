import type { SceneTimeline } from "../../../schema";
// (what is asked of the recipe core goes through late.ts: imported here it came with every page, 78 KB)
import { acting, bodyOf, rideYaw, solve, unitPx } from "./late";
import type { ActorNow } from "../../play";
import { POSES } from "../../rig";
import { CARRIER_RIDE, RIDE_BIG, carrierAnchor, type Carrier, type Travel } from "../../travel";
import type { RideGeo } from "../../ride";
import type { Body } from "../../../recipe/body";
import { DRIVER, recipeFor, spotsOf } from "./where";

/**
 * Rides for bodies of every width. The carriers were drawn round one narrow rig; a recipe's people are up to three times
 * as wide. So the carrier is drawn larger, everybody on it a little smaller, and nobody wider than their seat. In a car,
 * a bus or a CNG people sit INSIDE: each head in the middle of a window, and only what the glass shows of them is drawn.
 */
/** how many times its size a carrier is drawn, how big its riders are (1: as standing), the widest half a rider may have, stage px */
const ROOM: Partial<Record<Carrier, { big: number; body: number; half: number }>> = {
  rickshaw: { big: RIDE_BIG.rickshaw!, body: 0.92, half: 106 }, cycle: { big: RIDE_BIG.cycle!, body: 1, half: 113 }, motorbike: { big: RIDE_BIG.motorbike!, body: 0.94, half: 111 }, cng: { big: RIDE_BIG.cng!, body: 0.72, half: 105 }, car: { big: RIDE_BIG.car!, body: 0.62, half: 92 },
  bus: { big: RIDE_BIG.bus!, body: 0.66, half: 72 }, boat: { big: RIDE_BIG.boat!, body: 0.82, half: 110 }, launch: { big: RIDE_BIG.launch!, body: 0.62, half: 90 }, train: { big: RIDE_BIG.train!, body: 0.6, half: 80 },
};
/** the windows people are seen through, in the carrier's own px (front first), and the outline of all its glass */
const GLASS: Partial<Record<Carrier, { seats: [number, number][]; h: number; holes: string }>> = {
  car: { seats: [[62, -181], [-36, -181], [-88, -179]], h: 66, holes: "M-80 -215H-5V-155H-130ZM10 -215H82L125 -155H10Z" },
  cng: { seats: [[66, -196], [-20, -200], [-104, -200]], h: 104, holes: "M-150 -260H110V-150H-150Z" },
  bus: { seats: [[285, -318], [155, -318], [25, -318], [-105, -318], [-235, -318], [-365, -318]], h: 146, holes: [0, 1, 2, 3, 4, 5].map((j) => `M${-420 + j * 130} -400h110v150h-110Z`).join("") },
  train: { seats: [[-130, -400], [10, -400], [150, -400], [-270, -400]], h: 126, holes: [0, 1, 2, 3, 4, 5, 6].map((j) => `M${-480 + j * 140} -470h100v130h-100Z`).join("") },
};
/** the glass the people of a closed carrier are seen through, in its own px; null: it is open */
export const glassOf = (tr: Travel): string | null => GLASS[tr.carrier]?.holes ?? null;
/** how far the bar has come back to its rider (measured), the vehicle's own px */
export const barShift = (tr: Pick<Travel, "carrier" | "geo">): number => (tr.geo?.bar ? tr.geo.bar.x - (CARRIER_RIDE[tr.carrier]?.bar?.x ?? tr.geo.bar.x) : 0);
/** what of an open carrier is in front of its people: the hull of a boat and the oar in its boatman's hands; null: nothing */
export function overRiders(tr: Travel): string | null {
  // (in a rickshaw their legs are behind the side of the seat box and go down to the footboard, not over the wheel)
  if (tr.carrier === "rickshaw") return "M-190 -178H44L74 -122H132V-40H-190Z";
  // the stem and the front end of a bicycle's bar pass before the belly of whoever holds it; the hands stay on top of the grips
  if (tr.carrier === "cycle") { const d = barShift(tr); return `M${60 + d} -236H${114 + d}V-310H${180 + d}V-150H${60 + d}Z`; }
  return tr.carrier === "boat" ? "M-400 -96Q-200 -52 0 -52Q200 -52 400 -118V80H-400ZM-209 -336L-191 -325L-322 -97L-342 -104Z" : null;
}
const big = new WeakMap<Travel, Travel>();
export function roomier(tr: Travel): Travel {
  const r = ROOM[tr.carrier]; if (!r || tr.view === "window") return tr;
  let q = big.get(tr); if (!q) { q = { ...tr, big: r.big * (tr.size ?? 1), ...(tr.with ? { with: tr.with.map(roomier) } : {}) }; big.set(tr, q); } return q;
}
/** A bicycle is the size of whoever rides it: on a child's the saddle is low enough for the feet to go round with the pedals. */
export function fitted(t: SceneTimeline, actors: ActorNow[], tr: Travel | null): Travel | null {
  const d = tr && actors.find((q) => q.spot === `${tr.carrier}.driver`), cut = d && measured(t, d, tr); if (cut && cut !== tr) return cut;
  if (!tr || tr.carrier !== "cycle" || !tr.big) return tr;
  const a = actors.find((q) => q.spot === "cycle.driver"), rec = a && recipeFor(t, a.who); if (!a || !rec) return tr;
  const b = bodyOf(rec), leg = b.limbs.find((l) => l.use === "leg"), g = CARRIER_RIDE.cycle!; if (!leg || !g.crank) return tr;
  const px = unitPx({ ...a, scale: (a.tall ?? 1) * 1.05 * (rideSize(t, tr)?.(a) ?? 1) }, b) * leg.seg.reduce((s, v) => s + v, 0), fit = Math.round(100 * Math.min(tr.big, Math.max(0.86, (px * 1.04) / Math.hypot(g.crank.x - g.hip.x, g.crank.y + g.crank.r - g.hip.y)))) / 100;
  return fit === tr.big ? tr : { ...tr, big: fit };
}
/** where a body's hip and shoulder joints are when it sits upright on something, from the seat under it (body units) */
const sits = new WeakMap<Body, { hip: readonly number[]; arm: readonly number[] }>();
export function seatedJoints(b: Body): { hip: readonly number[]; arm: readonly number[] } {
  let q = sits.get(b); if (!q) { const f = solve(b, acting("idle", "ride", { seat: 0.4 })), of = (use: string) => { const l = b.limbs.find((x) => x.use === use && x.seg.length === 2); return (l && f.bones[`${l.id}.0`]?.p) ?? [0, 0, 0]; }; q = { hip: of("leg"), arm: of("arm") }; sits.set(b, q); } return q;
}
/** the lowest pedal is this much of a leg away, its crank this much of a leg long, a peg this near */
const PEDAL = 0.95, CRANK = 0.18, PEG = 0.82;
const cuts = new WeakMap<Travel, Map<string, Travel>>();
/**
 * A vehicle cut to whoever rides it: first its size (a child gets a child's bicycle), then its crank or its pegs come up to
 * the legs, so that the lower knee stays a little bent and nobody stands on what they should sit on.
 */
export function measured(t: SceneTimeline, a: Pick<ActorNow, "who" | "tall">, v: Travel): Travel {
  const g = CARRIER_RIDE[v.carrier], rec = recipeFor(t, a.who); if (!v.big || !g || !rec || !/^(?:rickshaw|cycle|motorbike)$/.test(v.carrier) || v.view === "window") return v;
  let m = cuts.get(v); if (!m) cuts.set(v, (m = new Map())); const key = `${t.template}|${a.who}|${a.tall ?? 1}`, had = m.get(key); if (had) return had;
  const b = bodyOf(rec), leg = b.limbs.find((l) => l.use === "leg" && l.seg.length === 2); if (b.form !== "upright" || !leg) return v;
  const px = unitPx({ ...a, scale: (a.tall ?? 1) * (rideSize(t, v)?.(a as ActorNow) ?? 1) } as ActorNow, b), T = leg.seg[0] + leg.seg[1], J = seatedJoints(b).hip, sole = leg.end * 0.55, side = Math.sin((rideYaw() * Math.PI) / 180), base = v.big;
  /** how low a point at `x` may be so that a foot on it is `far` body units from the hip, on a vehicle B times its size */
  const low = (x: number, far: number, B: number) => { const z = ((x - g.hip.x) * B) / (side * px) - J[2]; return g.hip.y + ((Math.sqrt(Math.max(0.01, far * far - z * z)) - J[1] + sole) * px + 20) / B; };
  const crankAt = (B: number) => { const r = Math.min(g.crank!.r, (CRANK * T * px) / B); return { x: g.crank!.x, y: low(g.crank!.x, PEDAL * T - (r * B) / px, B), r }; };
  let big = base, geo: RideGeo;
  if (g.crank) {
    const least = base * (v.carrier === "cycle" ? (b.H < 0.8 ? 0.6 : 0.82) : 0.9), most = base * 1.16; if (crankAt(big).y > g.crank.y) while (big < most && crankAt(big).y > g.crank.y + 12) big += 0.01; else while (big > least && crankAt(big).y < g.crank.y - 6) big -= 0.01;
    const c = crankAt(big); geo = { ...g, crank: { x: c.x, y: Math.round(Math.min(g.crank.y + 24, Math.max(g.hip.y + 44 + c.r, c.y))), r: Math.round(c.r * 10) / 10 } };
  } else geo = { ...g, rest: { x: g.rest!.x, y: Math.round(Math.min(g.rest!.y + 20, Math.max(g.hip.y + 40, low(g.rest!.x, PEG * T, big)))) } };
  // the bar comes back to the arms: a trunk that leans a little, elbows a little bent, and room for the belly behind it
  const arm = b.limbs.find((l) => l.use === "arm" && l.seg.length === 2); if (g.bar && arm) {
    const S = b.spine.n * b.spine.seg, A = arm.seg[0] + arm.seg[1], G = b.girth(0.35), tip = ((v.carrier === "cycle" ? 20 : 12) * Math.PI) / 180, y = (20 - (g.bar.y - g.hip.y) * big) / px, dy = y - b.girth(0).rx * 0.5 - Math.cos(tip) * S * 0.96, z = Math.max(G.rz + G.cz + arm.end * 0.4, Math.sin(tip) * S + Math.sqrt(Math.max(0.01, (0.86 * A) ** 2 - dy * dy)));
    geo = { ...geo, bar: { x: Math.round(Math.min(g.bar.x, Math.max(g.hip.x + (v.carrier === "rickshaw" ? 44 : 76), g.hip.x + (z * side * px) / big))), y: g.bar.y } };
  }
  const out = { ...v, big: Math.round(big * 100) / 100, geo }; m.set(key, out); return out;
}
/** how big each rider is on this carrier (phase2.ts RideCtx.size) */
export function rideSize(t: SceneTimeline, tr: Travel | null): ((a: ActorNow) => number) | undefined {
  const r = tr && tr.view !== "window" ? ROOM[tr.carrier] : undefined; if (!r) return undefined;
  // (two vehicles in one picture are drawn smaller, and their people with them)
  const k = tr!.size ?? 1; if (k !== 1) { const one = rideSize(t, { ...tr!, size: 1 })!; return (a) => one(a) * k; }
  return (a) => { const rec = recipeFor(t, a.who); if (!rec) return r.body; const b = bodyOf(rec), px = unitPx({ ...a, scale: a.tall ?? 1 }, b), w = Math.max(b.girth(0.1).rx, b.girth(0.45).rx, b.head.rx) * px, glass = GLASS[tr!.carrier], see = glass ? (glass.h * r.big * 1.02) / (2 * Math.max(b.head.h, b.head.rx) * px) : 9; return Math.min(r.body, Math.max(0.36, Math.min(Math.max(r.body * 0.94, r.half / w), see))); /* (a stout one is as tall on the seat as beside it: they fill it, they do not shrink to it) */ };
}
const DRIVES = /puller|driver|rickshaw|chalak|chaalak|boatman|majhi|maajhi|rower|cyclist/;
/**
 * Who is on it, settled before the seats are given out (phase2.ts seatRiders). What rolls has rolled before the shot
 * began: nobody walks up to it, hops on or strolls along beside it, so whoever is in the shot at all is in a seat from
 * its first frame, always the same one; whoever finds none is left out of this picture. It never goes by itself: somebody of the story
 * drives when they are more than the benches hold or when it is a bicycle, else a puller or a boatman who is nobody in particular.
 */
export function aboard(t: SceneTimeline, actors: ActorNow[], tr: Travel | null | undefined, keys: Record<string, readonly { at?: string }[]> | undefined, roles: Record<string, string> = {}, minors?: Set<string>): ActorNow[] {
  if (!tr || !tr.big || tr.view === "window" || tr.speedKeys?.length) return actors;
  const seats = carrierAnchor(tr).seats, drive = seats.find((s) => s.ride), benches = seats.length - (drive ? 1 : 0), inside = !!GLASS[tr.carrier];
  const comes = (a: ActorNow) => !a.spot.startsWith("off") || !!keys?.[a.who]?.some((k) => k.at && !k.at.startsWith("off")) || a.moveT < 1;
  const beast = (a: ActorNow) => !!t.things?.some((x) => x.id === a.who) && !(a.spot.includes(".") && /seat|deck|board/.test(a.spot));
  const child = (a: ActorNow) => !!minors?.has(a.who) || (a.tall ?? 1) < 0.8, says = (a: ActorNow) => DRIVES.test(`${roles[a.who] ?? ""} ${a.who.toLowerCase()}`) || a.spot.endsWith(".driver");
  // the words say who is on it: nobody else the scene keeps in mind comes along
  const listed = tr.riders?.length ? actors.filter((a) => tr.riders!.includes(a.who) && !beast(a)) : [], all = listed.length ? listed : actors.filter((a) => comes(a) && !beast(a)); if (!all.length) return actors;
  const grown = all.filter((a) => !child(a)), able = grown.length ? grown : all;
  const at = drive && (all.find((a) => a.who === tr.driver) ?? all.find((a) => says(a) && !child(a)) ?? (tr.carrier === "cycle" || all.length > benches ? able[able.length - 1] : undefined)), stranger = !!drive && !at && /^(?:rickshaw|cng|boat)$/.test(tr.carrier);
  const seated = inside ? all : all.filter((a) => a !== at).slice(0, benches), REST = POSES.stand;
  const calm = (a: ActorNow, i: number, driver: boolean): ActorNow => { const busy = a.walking || driver; return { ...a, x: 100 + i * 90, spot: driver ? `${tr.carrier}.driver` : `${tr.carrier}.seat`, from: null, moveT: 1, walking: false, pose: busy ? { ...a.pose, armN: REST.armN, armF: REST.armF, legN: REST.legN, legF: REST.legF, lean: 0, hip: REST.hip } : a.pose }; };
  const out = actors.map((a, i) => a === at ? calm(a, i, true) : seated.includes(a) ? calm(a, i, false) : beast(a) ? a : { ...a, x: -900, spot: "off", from: null, moveT: 1, walking: false });
  if (stranger) out.push({ ...calm(all[0], 9, true), who: DRIVER, held: null, emote: null, worn: undefined, off: undefined, fig: undefined, tall: 1, scale: 1.25, mood: "neutral", look: [0.6, 0] } as ActorNow);
  return out;
}
/** people inside a closed carrier: each one's head in a window, the driver's at the front; the bodywork hides the rest */
export function seatInside(t: SceneTimeline, actors: ActorNow[], tr: Travel | null, sec: number): ActorNow[] {
  if (!tr || !tr.big) return actors;
  const g = GLASS[tr.carrier], a = carrierAnchor(tr), B = tr.big, seats = new Set(a.seats.map((s) => `${Math.round(s.x)}.${Math.round(s.y)}`)), seated = (q: ActorNow) => !!q.ride || seats.has(`${Math.round(q.x)}.${Math.round(q.y)}`), size = rideSize(t, tr);
  // a closed carrier has room for everybody who comes along, two to a window if it must
  const on = actors.filter((q) => seated(q) || (g && !q.spot.includes(".") && !q.spot.startsWith("off") && !q.thingPx));
  // an open carrier with more people than seats: the rest come along behind it, not in the middle of it
  if (!g) { let i = 0; const back = tr.carrier === "boat" ? 0 : 1; return actors.map((q) => (on.includes(q) || !back || q.spot.startsWith("off") ? q : { ...q, x: a.x - tr.dir * (300 * B + 150 * i++) })); }
  const order = [...on].sort((p, q) => Number(!!q.ride) - Number(!!p.ride) || (q.x - p.x) * tr.dir);
  return actors.map((q) => {
    const i = order.indexOf(q), rec = i >= 0 ? recipeFor(t, q.who) : undefined, s = g.seats[i]; if (!rec || !s) return q;
    const sit: ActorNow = { ...q, scale: seated(q) ? q.scale : (q.tall ?? 1) * (size?.(q) ?? 1) * 0.9, layer: "floor", walking: false, ride: undefined, face: tr.dir, pose: { ...POSES.sit, lean: 0 } };
    try { const h = spotsOf(sit, rec, sec).head; return { ...sit, x: a.x + s[0] * tr.dir * B - h.x, y: a.y + s[1] * B - h.y }; } catch { return q; }
  });
}
