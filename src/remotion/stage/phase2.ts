import { namesPack, packsOf } from "../late";
import { placePlanForSet } from "../place/contract";
import type { PlacePlan } from "../place/types";
import { BASE, FLOOR, W, type Layout } from "./catalog";
import type { ActorNow, Play } from "./play";
import { POSES, blendPose, walkPose } from "./rig";
import { footingAt, looseAt, type LooseNow } from "./setmotion";
import { sunAt, type SunNow } from "./light2d";
import { roomier } from "./styles/figure/ride";
import { carrierAnchor, roadSeed, travelAt, type Travel, type TravelNow } from "./travel";
import { busyArm, crankPhase, dimsFor, fitRide, rigFor, type RideRig } from "./ride";
import { waterRegions, type WaterRegion } from "./waterplan";
import type { Shot } from "./types";
import { minorsOf } from "./contract";

/**
 * Phase 2 on the 2D stage (MASTER §6 items 15–21), worked out once per frame so Stage.tsx only has to mount it:
 * the place a set is composed from (its recipe), the shot's water, its ride, how people keep their feet on a moving
 * set, and the sun that casts their shadows.
 *
 * Everything here is opt-in by the staging: a set with no `recipe` and a shot with no `water`, `travel`, `paths`,
 * `crowds`, `surfaces`, `lighting` or `setMotion` comes back empty, and the stage draws exactly what it drew before.
 * Nothing here throws: a part that fails is left out and the rest of the picture still draws.
 */
export type Phase2 = {
  /** the place plan of this shot's set (null: the art style's own shell, as before) */
  place: PlacePlan | null;
  /** the shot's water regions (empty: none, and the Phase-1 per-actor depth is drawn as before) */
  regions: WaterRegion[];
  /** the shot is a ride: the world scrolls past a carrier */
  travel: Travel | null;
  travelNow: TravelNow | null;
  /** cast shadows are drawn (a composed place, not a ride, not under a style's own night) */
  sun: SunNow | null;
  /** seconds the shot lasts */
  sec: number;
};

const NONE: Phase2 = { place: null, regions: [], travel: null, travelNow: null, sun: null, sec: 0 };

/** Phase 2 for one frame of one shot. `pl` is playScene's answer. */
export function phase2Of(pl: Play, template: string | undefined, fps: number, durationInFrames: number, dark: boolean): Phase2 {
  const shot = pl.shot as Shot;
  const sec = Math.max(0.05, durationInFrames / (fps || 30));
  let place: PlacePlan | null = null;
  try { place = ((namesPack(pl.plan) && packsOf()?.packPlacePlanForSet) || placePlanForSet)(pl.plan, { seed: pl.staging?.seed ?? 0, index: shot.set ?? 0, style: template }) ?? null; } catch { place = null; }
  if (place) place = noTwins(onTheBank(place), pl.staging);
  if (place && (shot as { world?: { arena?: unknown } }).world?.arena) place = forPlay(place);
  let regions: WaterRegion[] = [];
  if (shot.water) {
    try {
      const wp = shot.water;
      const lv = typeof pl.waterLevel === "number" ? pl.waterLevel : undefined;
      // a richer plan names its regions; a kind or a place alone is one region; a bare level is guessed from the set
      const input: unknown = wp.regions?.length
        ? wp.regions.map((r, i) => (i === 0 && r.level === undefined && lv !== undefined ? { ...r, level: lv } : r))
        : wp.kind || wp.place ? [{ kind: wp.kind, place: wp.place, level: lv, flow: wp.flow, color: wp.color }] : wp;
      regions = waterRegions(input, { level: lv, hint: { place: pl.plan.place, backdrop: place?.outdoor === false ? "none" : place && /river|ghat|beach|sea|pond/.test(place.recipe) ? (place.recipe.includes("beach") ? "sea" : "river") : pl.plan.backdrop, night: dark }, seed: pl.seed });
    } catch { regions = []; }
  }
  const travel0 = shot.travel && typeof shot.travel === "object" && typeof shot.travel.carrier === "string" ? shot.travel : null, travel = travel0 ? roomier(travel0) : travel0;
  let travelNow: TravelNow | null = null;
  if (travel) { try { travelNow = travelAt(travel, pl.shotT, sec, roadSeed(travel, pl.seed, pl.staging?.seed)); } catch { travelNow = null; } }
  const sun = place && !travel ? sunAt(pl.timeOfDay, { place: pl.plan.place }) : null;
  if (!place && !regions.length && !travel) return { ...NONE, sec };
  return { place, regions, travel: travelNow ? travel : null, travelNow, sun, sec };
}

/** the near edge of a bank recipe's water: just behind the back row's feet and the floor pieces' bases (FLOOR + BASE) */
const BANK_EDGE = BASE - 72;
const banked = new WeakMap<PlacePlan, PlacePlan>();
const played = new WeakMap<PlacePlan, PlacePlan>();
/** what somebody of the reel rides or drives is not strewn about the place as decoration too: two of them stand into each other */
const single = new WeakMap<PlacePlan, Map<string, PlacePlan>>();
function noTwins(place: PlacePlan, staging: { shots?: readonly unknown[] } | null | undefined): PlacePlan {
  const own = [...new Set((staging?.shots ?? []).flatMap((s) => ((s as { world?: { assemblies?: { what?: string }[] } }).world?.assemblies ?? []).map((a) => a.what ?? "")))].filter(Boolean).sort(); if (!own.length) return place;
  const twin = (part: string) => own.some((w) => part === w || part === `${w}_parked`); if (!place.layers.some((l) => l.items.some((u) => twin(u.part)))) return place;
  let m = single.get(place); if (!m) single.set(place, (m = new Map())); const k = own.join(); let p = m.get(k); if (!p) m.set(k, (p = { ...place, layers: place.layers.map((l) => ({ ...l, items: l.items.filter((u) => !twin(u.part)) })) })); return p;
}
const WET = /^ground_(?:paddy|water|mudflat|mustard|tea|road|brickfield)$/;
/** a game brings its own goal, hoop, net and ring, where its rules want them, and is played on dry ground with nothing growing in it: the reeds, the standing rice and the road of the place are left out */
function forPlay(place: PlacePlan): PlacePlan {
  let p = played.get(place); if (!p) played.set(place, (p = { ...place, layers: place.layers.map((l) => ({ ...l, items: place.outdoor !== false && /^(?:near|framers)$/.test(l.name) ? [] : l.items.filter((u) => !/^(?:goal|hoop|net_posts|boxing_ring|scarecrow)$/.test(u.part)).map((u) => (WET.test(u.part) ? { ...u, part: "ground_grass", o: undefined } : u)) })) })); return p;
}
/**
 * A river bank, a ghat, a beach or a pond is drawn for a picture with nobody in it: its water can reach far down the
 * ground, where the stage stands its people and its pieces, and then everybody seems to walk on the river. On the
 * stage the water stops just behind the back row (people who should be IN the water get a shot `water` region, drawn
 * with a real cut); a boat recipe (water to the near edge, `shore` 1) is left as it is. Water plants on the old water
 * move up onto the new water. Memoised per plan, so the picture is stable frame to frame.
 */
export function onTheBank(place: PlacePlan): PlacePlan {
  const hit = banked.get(place);
  if (hit) return hit;
  let out = place;
  try {
    const ground = place.layers.find((l) => l.name === "ground");
    const water = ground?.items.find((it) => it.part === "ground_water");
    const shore = typeof water?.o?.shore === "number" ? water.o.shore : 1;
    const h = typeof water?.o?.h === "number" ? water.o.h : 760;
    if (water && shore < 1 && water.y + h * shore > FLOOR + BANK_EDGE) {
      const top = water.y, edge = FLOOR + BANK_EDGE, ns = Math.max(0.05, (edge - top) / h);
      const wet = new Set(["hyacinth", "lotus"]);
      out = {
        ...place,
        layers: place.layers.map((l) => ({
          ...l,
          items: l.items.map((it) => {
            if (it === water) return { ...it, o: { ...it.o, shore: ns } };
            // a floating plant keeps to the water: spread down the new band, never left on the bank
            if (wet.has(it.part) && it.y > edge - 10) return { ...it, y: top + 20 + ((it.v * 1000) % 1) * Math.max(10, edge - top - 40) };
            return it;
          }),
        })),
      };
    }
  } catch { out = place; }
  banked.set(place, out);
  return out;
}

/** who, on a ride, is somebody who drives or pulls it (a role or a name that says so) */
const DRIVER_ROLE = /puller|driver|rickshaw|chalak|chaalak|boatman|majhi|maajhi|rower|cyclist|rider|conductor_driver|bus_driver/;
export type RideCtx = {
  /** how big somebody is on this carrier (1: as standing), for a style whose people have bodies of their own */
  size?: (a: ActorNow) => number;
  /** each actor's role id (staging.cast), lowercase */
  roles?: Record<string, string>;
  /** the children in the reel: they never drive while a grown-up rides */
  minors?: Set<string>;
};
/**
 * The people on a ride: everybody the blocking puts on the carrier, or on the open floor, takes a seat on it. The
 * driver's seat goes by role first (whoever is at `*.driver`, then a puller or driver by role, then a grown-up), the
 * passengers fill the benches in the order they stand from left to right, the second one a little behind the first.
 * A driver is fitted to the saddle, handlebar and pedals (ride.ts); a passenger sits with the act's upper body.
 * Somebody the director placed by another piece (waiting at `rickshaw.front`, under `streetlamp.front`), or who walks
 * off to one during the shot, keeps their own blocking. Anyone more walks or stands beside it. In the window view they keep their
 * own spots (the interior is drawn behind them). On foot, they walk in step with the distance covered.
 */
export function seatRiders(actors: ActorNow[], tr: Travel, now: TravelNow, ctx: RideCtx = {}): ActorNow[] {
  if (tr.view === "window" || tr.carrier === "plane") return actors;
  const a = carrierAnchor(tr);
  const seats = tr.carrier === "feet" ? [] : a.seats;
  // somebody who has left the picture (gone off at the side in an earlier shot, a tiger back into the forest) stays
  // gone: a ride never pulls them back onto a seat
  // An animal or a creature (a designed thing) rides only when it was put on the carrier itself ("boat.seat"); one
  // blocked on the bank or the road keeps its own place beside the ride (on foot, everybody walks together).
  const gone = (x: ActorNow) => (/^off/.test(x.spot ?? "") && x.moveT >= 1) || (tr.carrier !== "feet" && !!x.thingPx && !(x.spot ?? "").includes("."));
  // placed by a piece that is not the carrier (waiting at the rickshaw's front, under the lamp): not on the ride
  const onCarrier = (sp: string) => { const [piece, part] = sp.split("."); return !part || /seat|sit|driver|ride|board|deck|in$/.test(part) || piece.includes(tr.carrier); };
  const seatSpot = (sp: string | null) => !!sp && onCarrier(sp) && !/\.front$|\.behind$|\.outside$/.test(sp) && !/^off/.test(sp);
  // nobody steps off a rolling vehicle: somebody seated on it who is sent to another piece during the ride (under a
  // lamp the ride has left behind) stays in their seat until the ride stops
  const stays = (x: ActorNow) => tr.carrier !== "feet" && seatSpot(x.from) && !/^off/.test(x.spot ?? "") && !(tr.speedKeys?.length);
  // and nobody stands still beside one that rolls on: whoever waits at the carrier's own front or back is aboard
  const rolling = tr.carrier !== "feet" && !(tr.speedKeys?.length);
  const atCarrier = (sp: string) => rolling && /\.front$|\.behind$/.test(sp) && sp.split(".")[0].includes(tr.carrier);
  const off = (x: ActorNow) => tr.carrier !== "feet" && !!x.spot && (!onCarrier(x.spot) || (/\.front$|\.behind$|\.outside$/.test(x.spot) && !atCarrier(x.spot))) && !stays(x);
  const riders = actors.filter((x) => !gone(x) && !off(x)).sort((p, q) => p.x - q.x);
  const child = (x: ActorNow) => !!ctx.minors?.has(x.who) || x.fig?.age === "child" || (x.tall ?? 1) < 0.8;
  // a grown-up whose role or name says they pull or drive it takes the saddle first (a child the blocking put there
  // gives it up to the puller), then whoever was put at `*.driver`, then anybody whose role says so
  const byRole = (x: ActorNow) => DRIVER_ROLE.test(`${ctx.roles?.[x.who] ?? ""} ${x.who.toLowerCase()}`);
  const drives = (x: ActorNow) => (byRole(x) && !child(x) ? 4 : (x.spot ?? "").endsWith(".driver") ? 3 : byRole(x) ? 2 : 0);
  // who takes which seat
  const driveSeat = seats.find((q) => q.ride);
  const passSeats = seats.filter((q) => q !== driveSeat);
  const seatOf = new Map<ActorNow, (typeof seats)[number]>();
  if (driveSeat) {
    const want = [...riders].sort((p, q) => drives(q) - drives(p) || Number(child(p)) - Number(child(q)) || q.x - p.x);
    const best = want[0];
    // a cycle needs its rider; a rickshaw, a CNG or a car needs its driver when the passengers fill the benches; a
    // boat's oar and a bus's wheel are taken only by somebody who is there to do it
    const needed = best && (drives(best) > 0 || tr.carrier === "cycle" || (/rickshaw|cng|car/.test(tr.carrier) && riders.length > passSeats.length));
    if (best && needed && !(child(best) && riders.some((x) => !child(x)) && drives(best) === 0)) seatOf.set(best, driveSeat);
  }
  let k = 0;
  for (const x of riders) { if (seatOf.has(x)) continue; const s = passSeats[k++]; if (s) seatOf.set(x, s); }
  const left = riders.filter((x) => !seatOf.has(x));
  const phase = crankPhase(now.dist);
  return actors.map((x) => {
    if (gone(x) || !riders.includes(x)) return x;
    const seat = seatOf.get(x);
    if (seat) {
      const scale = seat.scale * (x.tall ?? 1) * (ctx.size?.(x) ?? 1);
      const base = { ...x, x: seat.x, y: seat.y, scale, face: seat.face, layer: "floor", clip: undefined, walking: false };
      if (seat.ride) {
        const ride: RideRig = { ...rigFor(seat.ride, { x: a.x, y: a.y }, tr.dir, { x: seat.x, y: seat.y }, scale, seat.face, phase), keepNear: busyArm(x.pose) && !x.walking };
        const D = dimsFor(x.fig);
        const p0 = seat.kind === "stand" ? x.pose : blendPose(x.pose, POSES.sit, 1);
        return { ...base, ride, pose: fitRide(x.walking ? POSES.sit : p0, ride, D) };
      }
      // a passenger sits with the act's upper body (a wave, a point), legs on the seat
      const sitP = POSES.sit, up = x.walking ? sitP : x.pose;
      const pose = seat.kind === "stand" ? x.pose : { ...up, lean: x.walking ? sitP.lean : up.lean * 0.6 + 2, legN: sitP.legN, legF: sitP.legF, hip: sitP.hip };
      return { ...base, pose };
    }
    // beside the carrier (or the whole cast, on foot): spaced along the road, walking at the ride's pace
    const i = left.indexOf(x), n = Math.max(1, left.length);
    const span = Math.min(720, 260 * n), x0 = W / 2 - span / 2 + (n > 1 ? (span / (n - 1)) * i : span / 2);
    const walk = tr.carrier === "feet" ? walkPose(now.dist / 150 + i * 0.5) : x.pose;
    // nobody stands in front of the carrier: beside a vehicle they walk behind it on the far side of the road
    const y = tr.carrier === "feet" ? a.y + 40 : a.y - 120;
    return { ...x, x: x0, y, scale: tr.carrier === "feet" ? 1.05 : 0.8 * (x.tall ?? 1), face: tr.dir, pose: walk, layer: "floor", clip: undefined, walking: tr.carrier === "feet" };
  });
}

/** what a ride needs to know about the cast of a shot: roles from the staging's cast, and who is a child */
export function rideCtxOf(pl: Pick<Play, "staging" | "chars">): RideCtx {
  const roles: Record<string, string> = {};
  try {
    for (const c of (Array.isArray(pl.staging?.cast) ? pl.staging!.cast : []) as { id?: unknown; role?: unknown }[]) if (c && typeof c.id === "string" && typeof c.role === "string") roles[c.id.toLowerCase()] = c.role.toLowerCase();
  } catch { /* no roles */ }
  let minors: Set<string> | undefined;
  try { minors = minorsOf(pl.chars, pl.staging?.cast); } catch { minors = undefined; }
  return { roles, minors };
}

/** People on a moving set lean against the roll and shuffle (setmotion.ts footingAt); nothing changes with no set motion. */
export function footed(actors: ActorNow[], pl: Play, sec: number): ActorNow[] {
  const sm = (pl.shot as Shot).setMotion;
  if (!sm) return actors;
  return actors.map((a) => {
    const f = footingAt(sm, pl.shotT, sec, pl.seed, a.who, a.x);
    if (!f.lean && !f.dx) return a;
    const arms = f.arms === "out" ? { armN: [a.pose.armN[0] + 60 * f.stumble, a.pose.armN[1] + 40 * f.stumble] as [number, number], armF: [a.pose.armF[0] + 60 * f.stumble, a.pose.armF[1] + 40 * f.stumble] as [number, number] } : {};
    return { ...a, x: a.x + f.dx, pose: { ...a.pose, lean: a.pose.lean + f.lean * a.face, ...arms } };
  });
}

/** Where a loose piece is on a moving set (slid, toppled or floating), as an SVG transform about its base; undefined when it holds still. */
export function looseTransform(pl: Play, sec: number, p: { id: string; x: number; w: number }, baseY: number): string | undefined {
  const sm = (pl.shot as Shot).setMotion;
  if (!sm || !sm.loose || sm.loose === "fixed") return undefined;
  let l: LooseNow;
  try { l = looseAt(sm, pl.shotT, sec, pl.seed, { id: p.id, x: p.x + p.w / 2, w: p.w }); } catch { return undefined; }
  if (!l.dx && !l.dy && !l.rot) return undefined;
  return `translate(${l.dx.toFixed(1)} ${l.dy.toFixed(1)})${l.rot ? ` rotate(${l.rot.toFixed(2)} ${(p.x + p.w / 2).toFixed(1)} ${baseY})` : ""}`;
}

/** The boxes the named actors stand in (a crowd keeps out of them): x centre, y feet, w, h, stage px. */
/**
 * The named actors' boxes a crowd keeps clear of. Somebody walking counts where they are going (their spot), so the
 * crowd is planned once for the walk and never shuffles frame by frame as they pass.
 */
export const actorBoxes = (actors: ActorNow[], spots?: Layout["spots"]) => actors.map((a) => {
  const to = a.walking && spots ? spots[a.spot] : undefined;
  const x = to ? to.x : a.x, y = to ? to.y : a.y;
  return { x: Math.round(x), y: Math.round(y), w: Math.round((a.thingPx ? a.thingPx * 0.6 : 230) * (a.thingPx ? 1 : a.scale)), h: Math.round(a.thingPx ?? 560 * a.scale) };
});

/** The contact bus's contacts of this shot in the form the crowd planner takes. */
export const crowdContacts = (pl: Play) => (Array.isArray(pl.contacts) ? pl.contacts : []).map((c) => ({ at: c.at, x: c.x, y: c.y, strength: c.strength, kind: c.kind }));
