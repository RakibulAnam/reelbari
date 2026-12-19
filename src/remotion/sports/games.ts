import type { PropPath } from "../stage/travel";
import { PatchBuilder, clamp, digits, draw, fin, ident, ids, r3, say } from "../combat/patch";
import { Broadcast, HAND, STAGE, at, lenOf, type SportCtx, type SportPlan } from "./kit";

/**
 * The smaller P1 sports (MASTER 11 §3, Bangla calendar): a boat race on the river (nouka baich), kite fighting on
 * the rooftops (ghuri, Shakrain), carrom on the verandah, badminton under a winter-night bulb, and a running race
 * (school sports day). Each is one beat of play turned into actor keys, props on paths, crowd reactions and the
 * broadcast layer, in the fields the stages already read. Seeded: the same beat and seed give the same race.
 */

const plan = (b: PatchBuilder, sport: string, kind: string, events: SportPlan["events"]): SportPlan => ({ ...b.done(), sport, kind, events });
const fail = (b: PatchBuilder, sport: string, e: unknown) => { b.note(`the ${sport} beat could not be planned (${e instanceof Error ? e.message : "bad input"})`); return plan(b, sport, "none", []); };

// ═════════════ boat race (nouka baich) ═════════════
export type BoatRaceBeat = { boats?: number; winner?: number; names?: string[]; finish?: boolean };
/**
 * Long boats race across the river from left to right, oars in time; the winner's boat crosses first (each boat's
 * pace is seeded, the winner's is fastest), the bank crowd cheers, the call names the winning boat. Boats are props
 * on paths (travel.ts "river"): up to three, each in its own lane. The rowers' call "হেঁইয়ো!" keeps time.
 */
export function planBoatRace(beat: BoatRaceBeat = {}, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  try {
    const n = clamp(Math.round(fin(beat?.boats, 3)), 2, 3), win = clamp(Math.round(fin(beat?.winner, 0)), 0, n - 1);
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const names = Array.from({ length: n }, (_, i) => (Array.isArray(beat?.names) && typeof beat.names[i] === "string" ? beat.names[i].slice(0, 14) : say(ctx.lang, ["সোনার তরী", "ময়ূরপঙ্খী", "মধুমতি"][i], ["Golden Boat", "Peacock", "River Honey"][i])));
    // lanes: far, middle, near; the near boat is biggest
    const lanes = [STAGE.back - 120, STAGE.back - 30, STAGE.mid + 40].slice(3 - n);
    const finishAt = (i: number) => (i === win ? 0.78 : 0.86 + 0.08 * draw(ctx.seed ?? "boat", `pace${i}`));
    for (let i = 0; i < n; i++) {
      const t1 = finishAt(i);
      b.path({ id: `boat${i + 1}`, prop: "boat", path: "river", from: { x: -320, y: lanes[i] }, to: { x: 1180, y: lanes[i] }, t0: 0.02, t1: r3(t1), ease: "linear", height: 0, scale: r3(1.1 + 0.25 * i) });
    }
    for (const t of [0.18, 0.38, 0.58]) b.mark({ t, kind: "word", at: { x: 300 + t * 500, y: lanes[n - 1] - 220 }, strength: 0.35, word: say(ctx.lang, "হেঁইয়ো!", "HEAVE!") });
    const fin_ = finishAt(win);
    new Broadcast(b, ctx).call(r3(fin_ + 0.03), `${names[win]} জিতেছে!`, `${names[win]} WINS!`).crowd([0.3, fin_], { pool: "village", region: "far", formation: "line", count: 24 });
    b.p.water = { level: 0.22, kind: "river", place: "front", flow: 0.6 };
    b.cam({ t: 0, size: "wide", move: "truck_right" });
    b.p.subject = `boat${win + 1}`;
    b.p.set = { place: "outdoor", backdrop: "village", light: "day", words: say(ctx.lang, "নদীর পাড়ে নৌকাবাইচ, পাড়ে দর্শক", "river with a crowded bank for the boat race") };
    events.push({ t: r3(fin_), what: "first across", who: names[win] });
    b.note("boats are props on paths; rowers aboard come with 3D carriers (MASTER item 38)");
    return plan(b, "boat_race", "race", events);
  } catch (e) { return fail(b, "boat race", e); }
}

// ═════════════ kite fighting (ghuri, Shakrain) ═════════════
export type KiteBeat = { flyers: string[]; winner?: string; cutAt?: number };
/**
 * Two flyers on a rooftop each send a kite up; the kites close in and cross; one string cuts the other ("ভো কাট্টা!",
 * the Old Dhaka kite-cutters' cry) and the beaten kite drifts away with a tail of string, the winner cheers, the
 * other holds a slack line. Three props on paths: the winner's kite on its string, the loser's kite up to the cross,
 * then the same kite cut loose (it trails a little string from where it was cut).
 */
export function planKiteFight(beat: KiteBeat, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  try {
    const flyers = ids(beat?.flyers, 2);
    if (flyers.length < 2) { b.note("a kite fight needs two flyers"); return plan(b, "kite", "none", events); }
    const winner = ident(beat?.winner) && flyers.includes(beat.winner!) ? beat.winner! : flyers[0];
    const loser = flyers.find((f) => f !== winner)!;
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const cut = clamp(fin(beat?.cutAt, 0.55), 0.3, 0.85);
    const W_ = winner === flyers[0] ? { spot: "left", x: STAGE.left } : { spot: "right", x: STAGE.right };
    const L_ = winner === flyers[0] ? { spot: "right", x: STAGE.right } : { spot: "left", x: STAGE.left };
    b.key(winner, { t: 0, at: W_.spot, face: W_.x < 540 ? 1 : -1, pose: "holdUp", mood: "stern" }).key(loser, { t: 0, at: L_.spot, face: L_.x < 540 ? 1 : -1, pose: "holdUp", mood: "stern" });
    const hand = (x: number) => ({ x: x + (x < 540 ? 50 : -50), y: STAGE.front - HAND - 120 });
    const cross = { x: 560, y: 520 };
    const wSky = { x: W_.x < 540 ? 420 : 680, y: 420 }, lSky = { x: L_.x < 540 ? 400 : 700, y: 640 };
    b.path({ id: "kite_w", prop: "kite", path: "kite", from: hand(W_.x), to: wSky, t0: 0.02, t1: 0.3, height: 50, scale: 1 });
    const lPath: PropPath = { id: "kite_l", prop: "kite", path: "points", from: hand(L_.x), to: cross, points: [hand(L_.x), lSky, { x: (lSky.x + cross.x) / 2, y: 600 }, cross], t0: 0.04, t1: r3(cut), height: 0, scale: 1 };
    b.path(lPath);
    b.path({ id: "kite_cut", prop: "kite", path: "flutter", from: cross, to: { x: L_.x < 540 ? -260 : 1340, y: 160 }, t0: r3(cut), t1: 1, height: 0, scale: 1 });
    // the duel of strings: both tug, the winner pulls through
    b.key(winner, { t: r3(cut - 0.12), pose: "swing" }).key(loser, { t: r3(cut - 0.1), pose: "swing" });
    b.key(winner, { t: r3(cut + 0.04), pose: "cheer", mood: "happy" }).key(loser, { t: r3(cut + 0.06), pose: "facepalm", mood: "sad" });
    new Broadcast(b, ctx).call(r3(cut + 0.02), "ভো কাট্টা!", "BHO KATTA!").crowd([cut + 0.02], { pool: "city", region: "far", formation: "line", count: 14 });
    b.cam({ t: 0, size: "wide", angle: "low" });
    b.cam({ t: r3(cut - 0.06), size: "wide", move: "tilt_up" });
    events.push({ t: r3(cut), what: "string cut", who: winner });
    b.p.set = { place: "outdoor", backdrop: "city", light: "day", words: say(ctx.lang, "পুরান ঢাকার ছাদে সাকরাইনের ঘুড়ি", "Old Dhaka rooftops at Shakrain, kites in the sky") };
    void T;
    return plan(b, "kite", "cut", events);
  } catch (e) { return fail(b, "kite", e); }
}

// ═════════════ carrom ═════════════
export type CarromBeat = { players: string[]; shooter?: string; pocket?: boolean; queen?: boolean };
/**
 * A carrom flick: the shooter leans over the board, aims, flicks; the striker slides, clicks a coin into a pocket (or
 * misses), the other player groans or cheers. The board is the piece "carrom" (SetWish); the striker and coin are
 * small props on paths across its top; the click is a word at the board.
 */
export function planCarrom(beat: CarromBeat, ctx: SportCtx & { board?: { x: number; y: number; w: number } } = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  try {
    const players = ids(beat?.players, 4);
    if (!players.length) { b.note("carrom needs a player"); return plan(b, "carrom", "none", events); }
    const shooter = ident(beat?.shooter) && players.includes(beat.shooter!) ? beat.shooter! : players[0];
    const other = players.find((p) => p !== shooter);
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const board = { x: fin(ctx.board?.x, 540), y: fin(ctx.board?.y, STAGE.back + 40), w: fin(ctx.board?.w, 300) };
    const top = board.y - 130;
    b.key(shooter, { t: 0, at: "left", face: 1, pose: "leanIn", mood: "stern" });
    if (other) b.key(other, { t: 0, at: "right", face: -1, pose: "think" });
    const fFlick = Math.round(len * 0.35), fClick = fFlick + 6, fIn = fClick + 12;
    b.key(shooter, { t: T(fFlick - 8), pose: "point" }).key(shooter, { t: T(fFlick), pose: "give" });
    const sx = board.x - board.w * 0.35, coin = { x: board.x + board.w * 0.1, y: top - 6 };
    const pocket = { x: board.x + board.w * 0.48, y: top - 26 };
    b.path({ id: "striker", prop: "ball", path: "line", from: { x: sx, y: top }, to: coin, t0: T(fFlick), t1: T(fClick), height: 0, scale: 0.28 });
    b.path({ id: "coin", prop: "ball", path: "line", from: coin, to: beat?.pocket === false ? { x: board.x + board.w * 0.4, y: top + 10 } : pocket, t0: T(fClick), t1: T(fIn), height: 0, scale: 0.22 });
    b.fx(T(fClick), say(ctx.lang, "টক!", "CLACK!"), "carrom");
    const potted = beat?.pocket !== false;
    if (potted) {
      new Broadcast(b, ctx).call(T(fIn + 4), beat?.queen ? "রানি পকেটে!" : "পকেট!", beat?.queen ? "QUEEN!" : "POCKET!");
      b.key(shooter, { t: T(fIn + 6), pose: "cheer", mood: "happy" });
      if (other) b.key(other, { t: T(fIn + 8), pose: "facepalm", mood: "sad" });
      const before = ctx.score ?? [0, 0];
      new Broadcast(b, ctx).score("a", before[0], before[0] + (beat?.queen ? 3 : 1), T(fIn + 4), T(fFlick));
    } else {
      b.key(shooter, { t: T(fIn + 6), pose: "facepalm", mood: "sad" });
      if (other) b.key(other, { t: T(fIn + 8), pose: "laugh", mood: "happy" });
    }
    b.cam({ t: 0, size: "medium", on: "carrom" }).cam({ t: T(fFlick - 4), size: "close", on: "carrom", move: "creep" });
    events.push({ t: T(fIn), what: potted ? "pocketed" : "missed", who: shooter });
    b.p.set = { place: "room", light: "day", words: say(ctx.lang, "বারান্দায় ক্যারাম বোর্ড", "verandah with a carrom board"), pieces: [{ id: "carrom", kind: "thing", thing: "carrom", x: 50 }] };
    b.note("carrom is side-on; a top-down board insert comes with the screen and POV kit");
    return plan(b, "carrom", potted ? "pocket" : "miss", events);
  } catch (e) { return fail(b, "carrom", e); }
}

// ═════════════ badminton ═════════════
export type BadmintonBeat = { players: string[]; rally?: number; smash?: boolean; winner?: string };
/**
 * A rally under the winter bulb: the shuttle goes back and forth in high arcs (one Catmull-Rom path through every
 * contact), each player swings on the frame it reaches them, and the last shot is a smash down onto the loser's side.
 */
export function planBadminton(beat: BadmintonBeat, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  try {
    const players = ids(beat?.players, 2);
    if (players.length < 2) { b.note("badminton needs two players"); return plan(b, "badminton", "none", events); }
    const [P0, P1] = players;
    const winner = ident(beat?.winner) && players.includes(beat.winner!) ? beat.winner! : P0;
    const smash = beat?.smash !== false;
    b.key(P0, { t: 0, at: "left", face: 1, pose: "stop", mood: "stern" }).key(P1, { t: 0, at: "right", face: -1, pose: "stop", mood: "stern" });
    b.thing({ id: `${P0}_racket`, words: "badminton racket", for: P0 }).thing({ id: `${P1}_racket`, words: "badminton racket", for: P1 });
    // contacts alternate: P0 serves, ... the winner hits the last one (a smash when asked)
    const who = (i: number) => (i % 2 === 0 ? P0 : P1);
    // one path holds 8 points: up to three hits (each with a high point between) and the shuttle's fall; the
    // winner hits last, so the rally is one longer or shorter to make it theirs
    let hits = clamp(Math.round(fin(beat?.rally, 2)) + 1, 2, 3);
    if (who(hits - 1) !== winner) hits = hits < 3 ? hits + 1 : hits - 1;
    const xOf = (i: number) => (i % 2 === 0 ? STAGE.left + 90 : STAGE.right - 90);
    const yHit = STAGE.front - HAND - 120;
    const pts = Array.from({ length: hits }, (_, i) => ({ x: xOf(i), y: yHit }));
    const t0 = 0.08, t1 = 0.86;
    // between two hits the shuttle flies high over the net: a mid point lifted
    const points: { x: number; y: number }[] = [];
    pts.forEach((p, i) => { points.push(p); if (i < pts.length - 1) points.push({ x: (p.x + pts[i + 1].x) / 2, y: yHit - 520 }); });
    const land = smash ? { x: xOf(hits) + (hits % 2 === 0 ? 40 : -40), y: STAGE.front - 6 } : { x: xOf(hits), y: STAGE.front - 6 };
    points.push({ x: (pts[pts.length - 1].x + land.x) / 2, y: smash ? yHit - 140 : yHit - 420 }, land);
    b.path({ id: "shuttle", prop: "ball", path: "points", from: points[0], to: land, points: points.slice(0, 8), t0, t1, height: 0, scale: 0.35 });
    if (fin(beat?.rally, 2) > 2) b.note("a long rally is drawn as its last exchanges (a path has 8 points)");
    for (let i = 0; i < hits; i++) {
      const th = t0 + (2 * i * (t1 - t0)) / Math.max(1, points.length - 1);
      const last = i === hits - 1;
      b.key(who(i), { t: r3(th - 0.04), pose: "swing" }).key(who(i), { t: r3(th), pose: last && smash ? "give" : "point" }).key(who(i), { t: r3(th + 0.06), pose: "stop" });
      if (ctx.tone?.register === "comic" || !ctx.tone) b.mark({ t: r3(th), kind: "word", at: who(i), strength: 0.25, word: say(ctx.lang, "টক!", "THOCK!") });
    }
    const loser = winner === P0 ? P1 : P0;
    new Broadcast(b, ctx).call(r3(t1 + 0.02), smash ? "স্ম্যাশ!" : "পয়েন্ট!", smash ? "SMASH!" : "POINT!").crowd([t1], { pool: "city", region: "far", formation: "line", count: 10 });
    b.key(winner, { t: r3(t1 + 0.04), pose: "cheer", mood: "happy" }).key(loser, { t: r3(t1 + 0.05), pose: "slump", mood: "sad" });
    b.cam({ t: 0, size: "wide" }).cam({ t: r3(t1 - 0.08), size: "medium", on: loser, move: smash ? "punch" : "creep" });
    events.push({ t: r3(t1), what: smash ? "smash" : "point", who: winner });
    b.p.set = { place: "outdoor", backdrop: "village", light: "night", words: say(ctx.lang, "শীতের রাতে পাড়ার ব্যাডমিন্টন কোর্ট, বাল্বের আলো", "neighbourhood badminton court on a winter night under a bulb") };
    b.note("the shuttle is drawn as a small ball until a shuttlecock prop exists");
    return plan(b, "badminton", smash ? "smash" : "rally", events);
  } catch (e) { return fail(b, "badminton", e); }
}

// ═════════════ running race (sports day) ═════════════
export type RaceBeat = { runners: string[]; winner?: string; photoFinish?: boolean; distance?: string };
/**
 * "On your marks": the runners crouch, the starter's clap, they run across the picture (two lanes: the near row and
 * the back row), each at a seeded pace with the winner ahead at the tape; the call, the winner's arms up, the clock
 * stops. A photo finish adds a freeze-frame replay of the line.
 */
export function planRace(beat: RaceBeat, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  try {
    const runners = ids(beat?.runners, 4);
    if (runners.length < 2) { b.note("a race needs two runners"); return plan(b, "race", "none", events); }
    const winner = ident(beat?.winner) && runners.includes(beat.winner!) ? beat.winner! : runners[0];
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const fGo = Math.round(len * 0.18), fLine = fGo + 67;
    const lanes: [string, string][] = [["left", "right"], ["backFarLeft", "backFarRight"]];
    runners.forEach((r, i) => {
      const [a, z] = lanes[i % 2];
      b.key(r, { t: 0, at: a, face: 1, pose: "tiptoe", mood: "stern" });
      b.key(r, { t: T(fGo), at: z, walk: true, pose: "run" });
      // each runner's pace against the walk: the winner pulls ahead, the others fall back by a seeded margin
      const behind = r === winner ? 70 : -40 - 110 * draw(ctx.seed ?? "race", `pace${r}`) + (i >= 2 ? -60 : 0);
      b.curve({ target: r, param: "dx", keys: [{ t: T(fGo), v: i >= 2 ? -70 : 0 }, { t: T(fGo + 40), v: behind * 0.6 }, { t: T(fLine), v: behind, ease: "out" }] });
    });
    if (runners.length > 4) b.note("four runners at most on the stage");
    b.fx(T(fGo), say(ctx.lang, "ঠাস!", "BANG!"));
    const tv = new Broadcast(b, ctx);
    tv.timer(T(fGo), T(fLine), 0, false, say(ctx.lang, beat?.distance ?? "১০০ মিটার", beat?.distance ?? "100 m"));
    tv.call(T(fLine + 2), `${digits(1, ctx.lang)}ম!`, "FIRST!");
    tv.crowd([T(fGo + 10), T(fLine)], { pool: "school", region: "far", formation: "rows", count: 20 });
    b.key(winner, { t: T(fLine + 4), pose: "cheer", mood: "happy" });
    runners.filter((r) => r !== winner).forEach((r) => b.key(r, { t: T(fLine + 10), pose: "slump", mood: "neutral" }));
    b.cam({ t: 0, size: "wide" }).cam({ t: T(fGo), size: "wide", move: "truck_right" }).cam({ t: T(fLine - 6), size: "medium", on: winner, move: `punch:${winner}` });
    events.push({ t: T(fGo), what: "start" }, { t: T(fLine), what: "finish", who: winner });
    if (beat?.photoFinish && ctx.shotId) b.p.extra = [{ link: { kind: "repeat", of: ctx.shotId, vary: ["cam"] }, replay: { mode: "freeze", at: T(fLine), badge: say(ctx.lang, "ফটো ফিনিশ", "PHOTO FINISH") }, cam: [{ t: 0, size: "medium", on: winner }] }];
    b.p.set = { place: "outdoor", backdrop: "village", light: "day", words: say(ctx.lang, "স্কুলের ক্রীড়া দিবসের মাঠ, চুনের দাগ", "school sports-day field with chalk lanes") };
    return plan(b, "race", "finish", events);
  } catch (e) { return fail(b, "race", e); }
}
