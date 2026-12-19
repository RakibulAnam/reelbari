import { packPlacePlanForSet as placePlanForSet } from "../packs/stage";
import type { PlacePlan } from "../place/types";
import { BASE, FLOOR, W } from "./catalog";
import type { ActorNow, Play } from "./play";
import { POSES, blendPose, walkPose } from "./rig";
import { footingAt, looseAt, type LooseNow } from "./setmotion";
import { sunAt, type SunNow } from "./light2d";
import { carrierAnchor, travelAt, type Travel, type TravelNow } from "./travel";
import { waterRegions, type WaterRegion } from "./waterplan";
import type { Shot } from "./types";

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
  try { place = placePlanForSet(pl.plan, { seed: pl.staging?.seed ?? 0, index: shot.set ?? 0, style: template }) ?? null; } catch { place = null; }
  if (place) place = onTheBank(place);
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
  const travel = shot.travel && typeof shot.travel === "object" && typeof shot.travel.carrier === "string" ? shot.travel : null;
  let travelNow: TravelNow | null = null;
  if (travel) { try { travelNow = travelAt(travel, pl.shotT, sec, pl.seed); } catch { travelNow = null; } }
  const sun = place && !travel ? sunAt(pl.timeOfDay, { place: pl.plan.place }) : null;
  if (!place && !regions.length && !travel) return { ...NONE, sec };
  return { place, regions, travel: travelNow ? travel : null, travelNow, sun, sec };
}

/** the near edge of a bank recipe's water: just behind the back row's feet and the floor pieces' bases (FLOOR + BASE) */
const BANK_EDGE = BASE - 72;
const banked = new WeakMap<PlacePlan, PlacePlan>();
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

/**
 * The people on a ride: everybody is put on the carrier's seats (sitting, driving or standing at the rail), in the
 * order they stand on the set from left to right; anyone more walks or stands beside it. In the window view they
 * keep their own spots (the interior is drawn behind them). On foot, they walk in step with the distance covered.
 */
export function seatRiders(actors: ActorNow[], tr: Travel, now: TravelNow): ActorNow[] {
  if (tr.view === "window" || tr.carrier === "plane") return actors;
  const a = carrierAnchor(tr);
  const seats = tr.carrier === "feet" ? [] : a.seats;
  // somebody who has left the picture (gone off at the side in an earlier shot, a tiger back into the forest) stays
  // gone: a ride never pulls them back onto a seat
  // An animal or a creature (a designed thing) rides only when it was put on the carrier itself ("boat.seat"); one
  // blocked on the bank or the road keeps its own place beside the ride (on foot, everybody walks together).
  const gone = (x: ActorNow) => (/^off/.test(x.spot ?? "") && x.moveT >= 1) || (tr.carrier !== "feet" && !!x.thingPx && !(x.spot ?? "").includes("."));
  const order = actors.filter((x) => !gone(x)).sort((p, q) => p.x - q.x);
  return actors.map((x) => {
    if (gone(x)) return x;
    const i = order.indexOf(x);
    const seat = seats[i];
    if (seat) {
      const pose = seat.kind === "stand" ? x.pose : blendPose(x.pose, POSES.sit, 1);
      return { ...x, x: seat.x, y: seat.y, scale: seat.scale, face: seat.face, pose, layer: "floor", clip: undefined, walking: false };
    }
    // beside the carrier (or the whole cast, on foot): spaced along the road, walking at the ride's pace
    const k = i - seats.length, n = Math.max(1, order.length - seats.length);
    const span = Math.min(720, 260 * n), x0 = W / 2 - span / 2 + (n > 1 ? (span / (n - 1)) * k : span / 2);
    const walk = tr.carrier === "feet" ? walkPose(now.dist / 150 + k * 0.5) : x.pose;
    return { ...x, x: x0, y: a.y + 40, scale: 1.05, face: tr.dir, pose: walk, layer: "floor", clip: undefined, walking: tr.carrier === "feet" };
  });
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
export const actorBoxes = (actors: ActorNow[]) => actors.map((a) => ({ x: a.x, y: a.y, w: (a.thingPx ? a.thingPx * 0.6 : 230) * (a.thingPx ? 1 : a.scale), h: a.thingPx ?? 560 * a.scale }));

/** The contact bus's contacts of this shot in the form the crowd planner takes. */
export const crowdContacts = (pl: Play) => (Array.isArray(pl.contacts) ? pl.contacts : []).map((c) => ({ at: c.at, x: c.x, y: c.y, strength: c.strength, kind: c.kind }));
