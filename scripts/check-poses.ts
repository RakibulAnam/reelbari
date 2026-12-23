/**
 * Riding and seated poses, checked without a browser: every vehicle a reel can ride and every seat a person can take
 * holds the body where a viewer expects it.
 *  - every driver's seat (rickshaw, cycle, CNG, car, bus, the boatman's oar), both directions, through a whole turn of
 *    the pedals, on the rig's body and on composed bodies (short, tall, heavy, old): the hip on the saddle, both hands
 *    on the handlebar or wheel, both feet on the pedals (or the footboard), within a few pixels;
 *  - the pedals the riders push are where the vehicle draws them (the same crank turn as the wheels);
 *  - seats by role: the puller drives whoever stands where; a child never drives while a grown-up rides; two people on
 *    a rickshaw are a puller and a passenger, not two on one bench; passengers never sit on top of each other; somebody
 *    the director put beside a piece (waiting at its front) is not pulled onto the ride; a short body keeps its height;
 *  - the kit rickshaw piece and a designed rickshaw (its own `drive`, or read from its parts): the puller on the saddle,
 *    hands on the bar, feet on the pedals; the 3D rickshaw's saddle, grips and pedals the same;
 *  - the puller's signature (`pedal`) never lifts a standing body off the ground, and keeps a seated hip on the seat;
 *  - a rider on a horse or an elephant sits astride its own `ride` point, drawn in front of it, not on a person's
 *    shoulders; cross-legged on a mat, the hip is on the floor and nothing goes through it;
 *  - junk never throws or makes NaN;
 *  - a pose, a side or the camera never leaves and comes back within six frames (a flash on the screen).
 *   npm run check:poses
 */
import { readFileSync, readdirSync } from "node:fs";
import { computeTimelineMeta } from "../src/remotion/meta";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { POSES, groundPoseFor, solve, type Pose } from "../src/remotion/stage/rig";
import { dimsOf, solveFig } from "../src/remotion/character/body/proportions";
import { BASE_DIMS, crankPhase, dimsFor, fitRide, pedalsAt, rideMiss, rigFor, type RideRig } from "../src/remotion/stage/ride";
import { CARRIER_RIDE, carrierAnchor, travelAt, type Travel } from "../src/remotion/stage/travel";
import { seatRiders } from "../src/remotion/stage/phase2";
import { builtDef, FLOOR, PIECES } from "../src/remotion/stage/catalog";
import type { ActorNow } from "../src/remotion/stage/play";
import type { Build } from "../src/remotion/stage/design";
import type { Figure } from "../src/remotion/character/body/types";
import { MOTIONS } from "../src/remotion/character/roles/motion";
import { castRole, readRole, roleFrame } from "../src/remotion/character/roles/roles";
import { mountRiders, isMountBind } from "../src/remotion/stage/mount";
import { creaturePlanOfThing, creatureScaleFor, creatureSocket } from "../src/remotion/creature";
import { RICKSHAW3_RIG } from "../src/remotion/stage3d/ride3";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const finite = (p: Pose) => [p.lean, p.head, p.hip, ...p.armN, ...p.armF, ...p.legN, ...p.legF].every(Number.isFinite);
/** tolerances, in the rider's own rig px (about a finger's width on a phone) */
const TOL = { hip: 2, hand: 5, foot: 6 };

const fig = (over: Partial<Figure>): Figure => ({ age: "adult", build: "average", height: "medium", jitter: 0, ...over } as Figure);
const BODIES: { name: string; fig?: Figure }[] = [
  { name: "rig" }, { name: "adult" , fig: fig({}) }, { name: "short", fig: fig({ height: "short", jitter: -1 }) }, { name: "tall", fig: fig({ height: "tall", jitter: 1 }) },
  { name: "heavy", fig: fig({ build: "heavy" }) }, { name: "thin", fig: fig({ build: "thin" }) }, { name: "old", fig: fig({ age: "old" }) },
];
const actor = (who: string, x: number, over: Partial<ActorNow> = {}): ActorNow => ({
  who, x, y: FLOOR + 380, scale: 1.25, layer: "floor", face: 1, pose: { ...POSES.stand }, mood: "neutral", held: null, emote: null, emoteAge: 99, look: [0, 0],
  spot: "center", from: null, moveT: 1, walking: false, ...over,
});
const tr = (carrier: Travel["carrier"], dir: 1 | -1 = 1): Travel => ({ carrier, through: ["city"], view: "side", dir, speed: 600, light: "day", traffic: 0.5 } as unknown as Travel);
const missOk = (m: ReturnType<typeof rideMiss>, r: RideRig) => m.hip <= TOL.hip && m.handN <= TOL.hand && m.handF <= TOL.hand && (!r.crank && !r.rest ? true : m.footN <= TOL.foot && m.footF <= TOL.foot);

// ───────────── every driver's seat, every body, a whole turn of the pedals ─────────────
for (const carrier of Object.keys(CARRIER_RIDE) as Travel["carrier"][]) {
  for (const dir of [1, -1] as const) {
    const t = tr(carrier, dir), a = carrierAnchor(t), seat = a.seats.find((s) => s.ride)!;
    ok(!!seat, `${carrier}: has a driver's seat`);
    if (!seat) continue;
    let worst = { hip: 0, hand: 0, foot: 0 }, bad = "";
    for (const b of BODIES) for (const ph of [0, 0.13, 0.25, 0.4, 0.5, 0.66, 0.75, 0.9]) {
      const D = dimsFor(b.fig);
      const r = { ...rigFor(seat.ride!, { x: a.x, y: a.y }, dir, { x: seat.x, y: seat.y }, seat.scale, seat.face, ph) };
      const p = fitRide({ ...POSES.sit }, r, D);
      const m = rideMiss(p, r, D);
      worst = { hip: Math.max(worst.hip, m.hip), hand: Math.max(worst.hand, m.handN, m.handF), foot: Math.max(worst.foot, m.footN, m.footF) };
      if (!missOk(m, r) && !bad) bad = `${b.name} at ${ph}: hip ${m.hip.toFixed(1)} hands ${m.handN.toFixed(1)}/${m.handF.toFixed(1)} feet ${m.footN.toFixed(1)}/${m.footF.toFixed(1)}`;
      if (!finite(p)) bad ||= `${b.name}: NaN`;
    }
    ok(!bad, `${carrier} (dir ${dir}): hip on the seat, hands on the bar, feet on the pedals for every body (${bad || `worst hip ${worst.hip.toFixed(1)}, hand ${worst.hand.toFixed(1)}, foot ${worst.foot.toFixed(1)}`})`);
    // the hip is where the vehicle's seat is, on the stage
    const r = rigFor(seat.ride!, { x: a.x, y: a.y }, dir, { x: seat.x, y: seat.y }, seat.scale, seat.face, 0.3);
    const s = solve(fitRide({ ...POSES.sit }, r));
    const hipStage = { x: seat.x + s.hip.x * seat.face * seat.scale, y: seat.y + s.hip.y * seat.scale };
    ok(Math.abs(hipStage.x - (a.x + seat.ride!.hip.x * dir)) < 1 && Math.abs(hipStage.y - (a.y + seat.ride!.hip.y)) < 1, `${carrier} (dir ${dir}): the hip is drawn on the vehicle's own saddle point`);
  }
}
// the knee bends forward (a knee never folds backwards on a saddle)
{
  const t = tr("rickshaw"), a = carrierAnchor(t), seat = a.seats.find((s) => s.ride)!;
  let fwd = true;
  for (let ph = 0; ph < 1; ph += 0.05) {
    const r = rigFor(seat.ride!, { x: a.x, y: a.y }, 1, { x: seat.x, y: seat.y }, seat.scale, 1, ph), s = solve(fitRide({ ...POSES.sit }, r));
    for (const [h, k, f] of [[s.hpN, s.knN, s.ftN], [s.hpF, s.knF, s.ftF]] as const) { const cross = (k.x - h.x) * (f.y - h.y) - (k.y - h.y) * (f.x - h.x); if (cross < -1) fwd = false; }
  }
  ok(fwd, "rickshaw: both knees bend forward through the whole pedal stroke");
}
// the pedals the feet push are the pedals the vehicle draws: one crank turn, from the same distance
{
  const t = tr("rickshaw"), now = travelAt(t, 0.43, 4, 7), a = carrierAnchor(t), seat = a.seats.find((s) => s.ride)!;
  const out = seatRiders([actor("rafiq", 300, { spot: "rickshaw.driver" })], t, now, { roles: { rafiq: "rickshaw_puller" } });
  const r = out[0].ride!;
  ok(!!r && Math.abs(r.phase - crankPhase(now.dist)) < 1e-9, "travel: the rider's crank turn follows the distance ridden, as the wheels do");
  const [n] = pedalsAt(CARRIER_RIDE.rickshaw!.crank!, crankPhase(now.dist)), s = solve(out[0].pose);
  const footStage = { x: out[0].x + s.ftN.x * out[0].scale, y: out[0].y + s.ftN.y * out[0].scale };
  ok(Math.hypot(footStage.x - (a.x + n.x), footStage.y - (a.y + n.y)) < TOL.foot * seat.scale, "travel: the near foot is on the drawn near pedal");
}

// ───────────── who sits where on a ride ─────────────
{
  const t = tr("rickshaw"), now = travelAt(t, 0.5, 4, 3);
  // the puller standing at the LEFT still drives
  const two = seatRiders([actor("rafiq", 170, { spot: "left" }), actor("dadi", 910, { spot: "right" })], t, now, { roles: { rafiq: "rickshaw_puller" } });
  ok(!!two[0].ride && !two[1].ride, "two on a rickshaw: the puller drives, wherever he stood");
  ok(Math.abs(two[0].x - two[1].x) > 120, "two on a rickshaw: the puller and the passenger are not on one bench");
  // a driver's spot drives
  const spot = seatRiders([actor("dadi", 170, { spot: "rickshaw.seat" }), actor("rafiq", 910, { spot: "rickshaw.driver" })], t, now, {});
  ok(!!spot[1].ride && !spot[0].ride, "a rickshaw.driver spot drives the ride");
  // three: everybody seated, nobody standing in front of the vehicle, passengers apart
  const three = seatRiders([actor("dadi", 170, { spot: "left" }), actor("khuku", 540, { spot: "center" }), actor("rafiq", 910, { spot: "right" })], t, now, { minors: new Set(["khuku"]), roles: { rafiq: "rickshaw_puller" } });
  ok(three.filter((x) => x.ride).length === 1 && three[2].ride, "three on a rickshaw: one driver, the puller");
  const pass = three.filter((x) => !x.ride);
  ok(pass.every((x) => x.pose.hip < 60), "three on a rickshaw: both passengers are seated");
  ok(Math.abs(pass[0].x - pass[1].x) >= 60 && Math.abs(pass[0].y - pass[1].y) >= 8, "three on a rickshaw: the second passenger sits behind the first, not on top of them");
  // a child never drives while a grown-up rides
  const cyc = seatRiders([actor("khuku", 170, { spot: "left" }), actor("rafiq", 910, { spot: "right" })], tr("cycle"), now, { minors: new Set(["khuku"]) });
  ok(!!cyc[1].ride && !cyc[0].ride, "a cycle: the grown-up pedals, the child rides behind");
  const cng = seatRiders([actor("dadi", 170), actor("khuku", 540, { spot: "center" }), actor("rafiq", 910, { spot: "right" })], tr("cng"), now, { minors: new Set(["khuku"]) });
  ok(!cng[1].ride && cng.every((x) => x.pose.hip < 60 || !!x.ride), "a CNG: the child is a passenger and nobody is left standing in front of it");
  // somebody waiting beside the carrier is not left standing still beside a ride that rolls on (she would glide along
  // the road at its speed): she is aboard. On a ride that comes to a halt in the shot, she waits where she was put.
  const wait = seatRiders([actor("rafiq", 700, { spot: "rickshaw.driver" }), actor("dadi", 300, { spot: "rickshaw.front", pose: { ...POSES.stand } })], t, now, {});
  ok(!wait[1].ride && wait[1].pose.hip < 60 && wait[1].x !== 300, "waiting at rickshaw.front of a rolling ride: she is aboard, seated");
  const halts = { ...t, speedKeys: [{ t: 0, v: 1 }, { t: 0.5, v: 0 }, { t: 1, v: 0 }] };
  const wait2 = seatRiders([actor("rafiq", 700, { spot: "rickshaw.driver" }), actor("dadi", 300, { spot: "rickshaw.front", pose: { ...POSES.stand } })], halts, now, {});
  ok(wait2[1].x === 300 && wait2[1].pose.hip > 150, "waiting at rickshaw.front of a ride that halts: stays standing where the blocking put her");
  // somebody seated who is sent to a lamp during a rolling ride stays seated (nobody steps off a moving rickshaw)
  const off = seatRiders([actor("rafiq", 700, { spot: "rickshaw.driver" }), actor("dadi", 300, { spot: "streetlamp.front", from: "rickshaw.seat", pose: { ...POSES.stand } } as never)], t, now, {});
  ok(off[1].pose.hip < 60 && off[1].x !== 300, "sent off a rolling ride to the lamp: she stays in her seat");
  // a child put on the saddle gives it up to the grown-up puller
  const kid = seatRiders([actor("chele", 700, { spot: "rickshaw.driver" }), actor("rickshaw-puller", 300, { spot: "left" })], t, now, { minors: new Set(["chele"]) });
  ok(!!kid[1].ride && !kid[0].ride, "a child at rickshaw.driver: the grown-up puller pedals, the child rides behind");
  // a short designed character keeps her height on a seat
  const short = seatRiders([actor("rafiq", 910, { spot: "rickshaw.driver" }), actor("mitu", 300, { tall: 0.7, scale: 1.25 * 0.7 })], t, now, {});
  const seat0 = carrierAnchor(t).seats[0];
  ok(Math.abs(short[1].scale - seat0.scale * 0.7) < 1e-6, "a short character keeps her height on the seat");
  // a passenger keeps the act's upper body (a wave), on seated legs
  const wave = seatRiders([actor("rafiq", 910, { spot: "rickshaw.driver" }), actor("dadi", 300, { pose: { ...POSES.wave } })], t, now, {});
  ok(Math.abs(wave[1].pose.armN[0] - POSES.wave.armN[0]) < 1e-6 && wave[1].pose.hip === POSES.sit.hip, "a passenger waves from the seat");
  // a driver who waves keeps the far hand on the bar
  const dw = seatRiders([actor("rafiq", 910, { spot: "rickshaw.driver", pose: { ...POSES.wave } })], t, now, {});
  ok(!!dw[0].ride?.keepNear && rideMiss(dw[0].pose, dw[0].ride!).handF <= TOL.hand, "a driver who waves keeps one hand on the handlebar");
}

// ───────────── the kit rickshaw piece, a designed rickshaw, the 3D rickshaw ─────────────
{
  const def = PIECES.rickshaw.spots!.driver, g = def.ride!;
  const r = rigFor(g, { x: 0, y: 0 }, 1, { x: 0, y: 0 }, def.scale, 1, 0);
  const p = fitRide({ ...POSES.sit }, r), m = rideMiss(p, r);
  ok(missOk(m, r), `kit rickshaw: the puller on the saddle, hands on the bar, feet on the pedals (hip ${m.hip.toFixed(1)}, hands ${m.handN.toFixed(1)}/${m.handF.toFixed(1)}, feet ${m.footN.toFixed(1)}/${m.footF.toFixed(1)})`);
  // the saddle the kit piece draws: `M318 -52 h58` (stroke 13): the hip sits on its top, within the saddle's length
  const s = solve(p), hipX = def.dx + s.hip.x * def.scale, hipY = def.dy + s.hip.y * def.scale;
  ok(hipX > 318 && hipX < 376 && hipY <= -52 && hipY >= -66, `kit rickshaw: the hip is on the drawn saddle (${hipX.toFixed(0)}, ${hipY.toFixed(0)})`);
  for (const b of BODIES) { const D = dimsFor(b.fig), q = fitRide({ ...POSES.sit }, r, D); ok(rideMiss(q, r, D).hip <= TOL.hip, `kit rickshaw: ${b.name} on the saddle`); }
  // the 3D model
  const m3 = rideMiss(fitRide({ ...POSES.sit }, RICKSHAW3_RIG), RICKSHAW3_RIG);
  ok(missOk(m3, RICKSHAW3_RIG), `Toon World rickshaw: on the saddle, hands on the grips, feet on the pedals (hands ${m3.handN.toFixed(1)}, feet ${m3.footN.toFixed(1)})`);
  // a designed rickshaw that gives its drive, and one that does not (read from its parts)
  const parts: Build["parts"] = [
    { shape: "ball", at: [-52, 34, 4], size: [68, 68, 5], color: "#222222" }, { shape: "ball", at: [84, 34, 48], size: [68, 68, 5], color: "#222222" },
    { shape: "box", at: [-52, 55, 48], size: [78, 14, 80], color: "#3366aa" }, { shape: "box", at: [42, 87, 48], size: [24, 8, 18], color: "#222222" },
    { shape: "box", at: [72, 114, 48], size: [8, 8, 46], color: "#222222" }, { shape: "box", at: [40, 62, 48], size: [5, 44, 5], color: "#999999" },
  ];
  const base: Build = { id: "rick", what: "cycle rickshaw", use: "vehicle", size: [190, 130, 96], places: 2, seatHeight: 62, seatX: [-52, 42], parts };
  for (const [name, b] of [["with drive", { ...base, drive: { seat: [42, 91], bar: [72, 114], pedals: [32, 36] } }], ["from its parts", base]] as [string, Build][]) {
    const d = builtDef(b).spots!.driver;
    ok(!!d.ride, `a designed rickshaw (${name}): the driver's spot is a ride`);
    if (!d.ride) continue;
    const rr = rigFor(d.ride, { x: 0, y: 0 }, 1, { x: 0, y: 0 }, d.scale, 1, 0), mm = rideMiss(fitRide({ ...POSES.sit }, rr), rr);
    ok(missOk(mm, rr), `a designed rickshaw (${name}): hip, hands and feet where it says (hip ${mm.hip.toFixed(1)}, hands ${mm.handN.toFixed(1)}, feet ${mm.footN.toFixed(1)})`);
    const seat = builtDef(b).spots!.seat;
    ok(d.dy + rr.hip.y * d.scale < seat.dy - 20 * seat.scale - 30, `a designed rickshaw (${name}): the saddle is higher than the passengers' bench`);
  }
}

// ───────────── the puller's signature ─────────────
{
  const role = readRole("rickshaw_puller")!;
  const inst = castRole(role, 3)!;
  const stand = roleFrame(inst, 1.2, { action: { start: 0 }, base: { ...POSES.stand } });
  ok(stand.pose.hip >= POSES.stand.hip - 10, `pedal on the floor: a standing puller keeps his feet on the ground (hip ${stand.pose.hip.toFixed(0)})`);
  const sit = roleFrame(inst, 1.2, { action: { start: 0 }, base: { ...POSES.sit } });
  ok(Math.abs(sit.pose.hip - POSES.sit.hip) < 3, `pedal on a seat: the hip stays on the seat (hip ${sit.pose.hip.toFixed(0)})`);
  ok(!MOTIONS.pedal.keys.some((k) => k.hip !== undefined), "the pedal motion sets no absolute hip");
}

// ───────────── riding an animal ─────────────
{
  const things = new Map([["horse", { id: "horse", what: "a horse", height: 1, creature: { words: "a brown horse", seed: 7 } }], ["elephant", { id: "elephant", what: "an elephant", height: 1.3, creature: { words: "a grey elephant", seed: 8 } }]]);
  for (const id of ["horse", "elephant"]) {
    const th = things.get(id)!, beast = actor(id, 540, { thingPx: Math.min(780, th.height * 600) }), rider = actor("rafiq", 170, { spot: "left" });
    const bind = { kind: "ride", who: ["rafiq"], on: id, t: 0, d: 1 } as never;
    ok(isMountBind(bind, [beast, rider]), `${id}: a ride on it is a mount, not a shoulder ride`);
    const out = mountRiders({ shot: { binds: [bind] } as never, actors: [beast, rider], things: things as never }, 30, 90, 30, "flatCartoon", 30);
    const r = out[1], plan = creaturePlanOfThing(th as never, "flatCartoon")!;
    const sock = creatureSocket(plan, "ride", { frame: 30, fps: 30, gait: "idle", x: beast.x, y: beast.y, scale: creatureScaleFor(plan, beast.thingPx!), flip: false })!;
    const s = solve(r.pose), hip = { x: r.x + s.hip.x * r.scale, y: r.y + s.hip.y * r.scale };
    ok(!!r.ride && Math.hypot(hip.x - sock.x, hip.y - sock.y) < 4, `${id}: the rider's hip is on its back (${Math.hypot(hip.x - sock.x, hip.y - sock.y).toFixed(1)} px)`);
    ok(r.y > beast.y, `${id}: the rider is drawn in front of it (the near leg over its side)`);
    ok(s.ftN.y > s.hip.y + 60 && s.knN.x > s.hip.x, `${id}: astride, the near leg down its flank, the knee forward`);
  }
}

// ───────────── seated on furniture and on the floor ─────────────
{
  for (const [kind, def] of Object.entries(PIECES)) for (const [name, sp] of Object.entries(def.spots ?? {})) {
    if (sp.kind !== "sit" || sp.ride) continue;
    const p = sp.ground ? POSES[groundPoseFor("idle")] : POSES.sit, s = solve(p);
    ok(Math.abs(-s.hip.y - p.hip) < 1e-6 && p.hip <= 24, `${kind}.${name}: the hip rests on the seat`);
    if (sp.ground) { const low = Math.max(s.knN.y, s.knF.y, s.ftN.y, s.ftF.y); ok(low <= 6 && low >= -30, `${kind}.${name}: cross-legged on the floor, nothing through it (${low.toFixed(1)})`); }
  }
  ok(finite(POSES[groundPoseFor("wave")]) && POSES[groundPoseFor("wave")].armN[0] === POSES.wave.armN[0], "on a mat: the act's upper body over crossed legs");
}

// ───────────── junk ─────────────
{
  let threw = false;
  try {
    const junk = [null, undefined, {}, { hip: { x: NaN, y: NaN } }, { kind: "pedal", hip: { x: 0, y: -20 }, crank: { x: 0, y: 0, r: NaN }, lean: NaN, phase: NaN }] as unknown as RideRig[];
    for (const j of junk) { const p = fitRide({ ...POSES.sit }, j); if (!p || !finite(p)) threw = true; }
    seatRiders([], tr("rickshaw"), travelAt(tr("rickshaw"), 0, 1, 1));
    mountRiders({ shot: { binds: [{ kind: "ride", who: ["x"], on: "nobody" }] } as never, actors: [], things: new Map() }, 0, 1, 30, "x");
    solveFig(fitRide({ ...POSES.sit }, RICKSHAW3_RIG, dimsOf(fig({ age: "child" }))), dimsOf(fig({ age: "child" })));
    void BASE_DIMS;
  } catch (e) { threw = true; console.log(e); }
  ok(!threw, "junk rides and binds never throw or make NaN");
}

// ───────────── a twitch: a body, a hand or the camera that is somewhere else for a few frames and comes straight back ─────────────
type Pt3 = { x: number; y: number };
/** where a jump away and the way back from it lie within `back` frames of each other */
function twitches(path: (Pt3 | null)[], far: number, back = 6): number[] {
  const out: number[] = [], d = (a: Pt3, b: Pt3) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let f = 1; f < path.length; f++) { const a = path[f - 1], b = path[f]; if (!a || !b || d(a, b) < far) continue; for (let k = 1; k <= back; k++) { const c0 = path[f + k - 1], c = path[f + k]; if (!c0 || !c) break; if (d(c0, c) >= far * 0.8 && d(a, c) < d(a, c0) * 0.4) { out.push(f); f += k; break; } } }
  return out;
}
{
  ok(twitches([0, 0, 200, 200, 200, 0, 0].map((x) => ({ x, y: 0 })), 90).length === 1 && !twitches([0, 0, 200, 200, 200, 200, 200].map((x) => ({ x, y: 0 })), 90).length && !twitches([0, 60, 120, 60, 0].map((x) => ({ x, y: 0 })), 90).length, "the twitch finder knows a flash from a move and from a wave");
  // the samples, a scene of two whose hands go to each other (the steps of one end before the other's), and any staged reels in a folder: -- --reels <dir>
  const base = SAMPLE_TIMELINES[Object.keys(SAMPLE_TIMELINES)[0] as keyof typeof SAMPLE_TIMELINES], folder = process.argv.includes("--reels") ? process.argv[process.argv.indexOf("--reels") + 1] : null;
  const reels: [string, SceneTimeline][] = Object.entries(SAMPLE_TIMELINES).filter(([, t]) => t.staging);
  const two = (base.characters ?? []).slice(0, 2).map((c) => c.id);
  if (two.length === 2 && base.staging) {
    const [a, b] = two, n = computeTimelineMeta(base, null).sceneFrames[0], u = (f: number) => f / n;
    reels.push(["two hands", { ...base, scenes: [base.scenes[0]], staging: { ...base.staging, shots: [{ set: 0, cam: [{ t: 0, size: "wide" }], actors: { [a]: [{ t: 0, at: "@296,1610", pose: "stand", face: 1 }], [b]: [{ t: 0, at: "@540,1610", pose: "stand", face: -1 }] }, steps: [{ t: u(8), d: u(8), who: a, do: "reach", target: `${b}.hand` }, { t: u(16), d: u(26), who: a, do: "hold", target: `${b}.hand` }, { t: u(10), d: u(8), who: b, do: "reach", target: `${a}.front`, amount: 0 }, { t: u(18), d: u(40), who: b, do: "hold", target: `${a}.front`, amount: 0 }] }] } } as unknown as SceneTimeline]);
  }
  if (folder) for (const f of readdirSync(folder).filter((x) => x.endsWith(".json"))) reels.push([f, SceneTimelineSchema.parse(JSON.parse(readFileSync(`${folder}/${f}`, "utf8")))]);
  for (const [name, t0] of reels) {
    const t = { ...t0, template: "nakshiKantha" } as SceneTimeline, n = computeTimelineMeta(t, null).sceneFrames, bad: string[] = []; let from = 0;
    n.forEach((dur, i) => {
      const paths = new Map<string, (Pt3 | null)[]>(), put = (k: string, f: number, p: Pt3) => { let l = paths.get(k); if (!l) paths.set(k, (l = Array(dur).fill(null))); l[f] = p; };
      for (let f = 0; f < dur; f++) { const s = shotFrame(t, t.scenes[i], i, f, dur, from, 1); put("camera", f, s.toScreen({ x: 540, y: FLOOR })); for (const q of s.pl.actors) { if (!q.at || q.ride) continue; put(`${q.who}'s head`, f, { x: q.x + q.at.head.x, y: q.y + q.at.head.y }); put(`${q.who}'s side`, f, { x: q.face * 100, y: 0 }); put(`${q.who}'s spot`, f, { x: q.x, y: q.y }); } }
      for (const [k, l] of paths) for (const f of twitches(l, 90)) bad.push(`scene ${i + 1} frame ${f}: ${k}`);
      from += dur;
    });
    ok(!bad.length, `${name}: nobody and nothing leaves its place for a few frames and comes back (${bad.slice(0, 6).join("; ")})`);
  }
}

console.log(`check:poses ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
