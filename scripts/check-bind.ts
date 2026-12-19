/**
 * Binds, two-bone IK, carries and 2D grapples (MASTER §6 item 24, A8, §1.7.3), checked without a browser:
 *  - ik2 / ik2v3: a reachable point is reached, bone lengths hold, elbows and knees fold only the way they can,
 *    an unreachable point is pointed at; reachArm puts the rig's hand on the point; rotatePose is rigid;
 *  - binds: hands meet in a handshake and a row holding hands, a pat lands on the shoulder, carries put the rider
 *    on its socket with the carriers' hands on it, the rider keeps a foot y beside its carrier (draw order);
 *  - rules: a child never carries an adult, a slighter build cannot carry alone outside comedy (two can), a child
 *    is never thrown, a gentle tone shows no throws; a refused beat is a threat with no contact;
 *  - grapples: a throw lands on its frame on the floor, a shove moves the shoved, a pin and a tackle stay BESIDE;
 *  - the contact bus gets the landings (with a sound word in comedy), junk never throws or makes NaN;
 *  - old reels: the stage-golden fingerprint is unchanged.
 *   npm run check:bind
 */
import { readFileSync } from "node:fs";
import { solve, POSES, type Pose } from "../src/remotion/stage/rig";
import {
  ARM, LEG, applyBinds, bindsAt, carryFrame, ik2, ik2v3, linkRefused, reachArm, rotatePose, socketOf, toLocal, toWorld,
  type BindBody, type BindCtx, type CarryKind, type V2,
} from "../src/remotion/stage/bind";
import { grapplesAt, linkContacts, linksAt, planCombat } from "../src/remotion/stage/grapple";
import { linkBusContacts } from "../src/remotion/stage/action";
import type { Bind, Combat } from "../src/remotion/stage/types";
import { GOLDEN_FILE, stageGolden } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const dist = (a: V2, b: V2) => Math.hypot(a.x - b.x, a.y - b.y);
let s = 12345;
const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
const STAND = POSES.stand, SIT = POSES.sit;
const body = (who: string, x: number, face: 1 | -1, over: Partial<BindBody> = {}): BindBody => ({ who, x, y: 1500, scale: 1, face, pose: { ...STAND }, ...over });
const ctx = (over: Partial<BindCtx> = {}): BindCtx => ({ minors: new Set(), peopleIntensity: 1, register: "warm", builds: {}, seed: 7, ...over });
const finitePose = (p: Pose) => [p.lean, p.head, p.hip, ...p.armN, ...p.armF, ...p.legN, ...p.legF].every(Number.isFinite);

// ───────────── two-bone IK ─────────────
{
  let reach = 0, hinge = 0, lens = 0, n = 0;
  for (let i = 0; i < 400; i++) {
    const root = { x: rnd() * 200 - 100, y: rnd() * 200 - 100 }, a = rnd() * Math.PI * 2, d = 10 + rnd() * 140;
    const t = { x: root.x + Math.cos(a) * d, y: root.y + Math.sin(a) * d };
    const arm = ik2(root, t, ARM.l1, ARM.l2, -1), leg = ik2(root, t, LEG.l1, LEG.l2, 1);
    n++;
    if (dist(arm.end, t) < 0.5 && dist(leg.end, t) < 0.5) reach++;
    if (Math.abs(dist(root, arm.mid) - ARM.l1) < 1e-6 && Math.abs(dist(arm.mid, arm.end) - ARM.l2) < 1e-6) lens++;
    // elbow: forearm angle ≥ upper arm angle (mod a turn); knee: shin ≤ thigh
    const da = ((arm.a2 - arm.a1) % 360 + 360) % 360, dl = ((leg.a1 - leg.a2) % 360 + 360) % 360;
    if (da <= 180.001 && dl <= 180.001) hinge++;
  }
  ok(reach === n, `ik2: every reachable point is reached (${reach}/${n})`);
  ok(lens === n, "ik2: bone lengths are kept");
  ok(hinge === n, `ik2: elbows and knees fold only on their hinge (${hinge}/${n})`);
  const far = ik2({ x: 0, y: 0 }, { x: 1000, y: 0 }, 80, 76, -1);
  ok(!far.reached && Math.abs(far.end.y) < 1e-6 && Math.abs(far.end.x - 156) < 0.01, "ik2: out of reach, the limb points straight at the target");
  const junk = ik2({ x: NaN, y: 0 } as V2, undefined as unknown as V2, NaN, -3, -1);
  ok([junk.mid.x, junk.mid.y, junk.end.x, junk.end.y, junk.a1, junk.a2].every(Number.isFinite), "ik2: junk in, finite numbers out");
  let r3 = 0, pole3 = 0;
  for (let i = 0; i < 200; i++) {
    const root: [number, number, number] = [rnd(), rnd(), rnd()], t: [number, number, number] = [root[0] + rnd() * 0.6 - 0.3, root[1] - 0.2 - rnd() * 0.4, root[2] + rnd() * 0.4 - 0.2];
    const pole: [number, number, number] = [root[0], root[1] - 0.3, root[2] + 1];
    const k = ik2v3(root, t, 0.45, 0.42, pole);
    if (Math.hypot(k.end[0] - t[0], k.end[1] - t[1], k.end[2] - t[2]) < 1e-4) r3++;
    // the knee bends toward the pole: the mid joint is on the pole's side of the root-to-target line
    const n3 = [t[0] - root[0], t[1] - root[1], t[2] - root[2]], l = Math.hypot(n3[0], n3[1], n3[2]);
    const proj = (p: number[]) => { const v = [p[0] - root[0], p[1] - root[1], p[2] - root[2]], a = (v[0] * n3[0] + v[1] * n3[1] + v[2] * n3[2]) / (l * l); return [v[0] - n3[0] * a, v[1] - n3[1] * a, v[2] - n3[2] * a]; };
    const m = proj(k.mid), q = proj(pole);
    if (m[0] * q[0] + m[1] * q[1] + m[2] * q[2] > 0) pole3++;
  }
  ok(r3 === 200, "ik2v3: every reachable point is reached in 3D");
  ok(pole3 === 200, "ik2v3: the middle joint bends toward the pole");
  // reachArm on the rig: the solved hand lands on the asked point
  const tgt = { x: 90, y: -300 };
  const p = reachArm(STAND, "N", tgt).pose, q = reachArm(STAND, "F", { x: -30, y: -260 }).pose;
  ok(dist(solve(p).haN, tgt) < 0.5 && dist(solve(q).haF, { x: -30, y: -260 }) < 0.5, "reachArm: the rig's hand is where it was sent (near and far arm)");
  // rotatePose turns the body rigidly about its hip
  const rp = rotatePose(STAND, 90), j0 = solve(STAND), j1 = solve(rp);
  const hip = j0.hip, keys = ["head", "haN", "haF", "ftN", "ftF", "knN", "elN"] as const;
  ok(keys.every((k) => Math.abs(dist(j0[k], hip) - dist(j1[k], hip)) < 0.01), "rotatePose: every joint keeps its distance from the hip");
  ok(j1.head.x > hip.x + 150 && Math.abs(j1.head.y - hip.y) < 40, "rotatePose: +90 tips the body forward (head ahead of the hip)");
  const b = body("a", 300, -1, { scale: 0.8 }), w0 = { x: 412, y: 1234 };
  ok(dist(toWorld(b, toLocal(b, w0)), w0) < 1e-9, "toLocal / toWorld are inverse, mirrored and scaled");
}

// ───────────── binds ─────────────
const at = (binds: Bind[], bodies: BindBody[], frame: number, c = ctx(), props?: Record<string, V2>) => {
  const now = bindsAt({ binds, bodies, frame, len: 90, fps: 30, ctx: c, props });
  return { now, out: applyBinds(bodies, now) };
};
const get = (list: BindBody[], who: string) => list.find((b) => b.who === who)!;
const hand = (b: BindBody, side: "N" | "F" = "N") => toWorld(b, side === "N" ? solve(b.pose).haN : solve(b.pose).haF);
{
  // handshake: two facing each other, hands meet
  const bodies = [body("rafiq", 400, 1), body("kalam", 640, -1)];
  const { out } = at([{ kind: "hold", who: ["rafiq"], on: "kalam", t: 0, d: 1 }], bodies, 60);
  ok(dist(hand(get(out, "rafiq")), hand(get(out, "kalam"))) < 2, `handshake: the two hands meet (${dist(hand(get(out, "rafiq")), hand(get(out, "kalam"))).toFixed(1)} px)`);
  // far apart: they step in to a handshake distance
  const far = [body("rafiq", 200, 1), body("kalam", 700, -1)];
  const f = at([{ kind: "hold", who: ["rafiq"], on: "kalam", t: 0, d: 1 }], far, 60).out;
  ok(get(f, "kalam").x - get(f, "rafiq").x < 300 && dist(hand(get(f, "rafiq")), hand(get(f, "kalam"))) < 2, "handshake: people too far apart close in and still meet");
  // a row of three holding hands, side by side
  const row = [body("ma", 300, 1), body("baba", 480, 1), body("khuku", 660, 1, { scale: 0.72 })];
  const r = at([{ kind: "hold", who: ["baba", "khuku"], on: "ma", t: 0, d: 1 }], row, 50).out;
  const m1 = dist(hand(get(r, "ma"), "N"), hand(get(r, "baba"), "F")), m2 = dist(hand(get(r, "baba"), "N"), hand(get(r, "khuku"), "F"));
  ok(m1 < 2 && m2 < 2, `holding hands: each pair's hands meet in a row of three (${m1.toFixed(1)}, ${m2.toFixed(1)})`);
  // a pat on the shoulder: the hand rests on it (taps lift it at most ~14 px)
  const pb = [body("nana", 400, 1), body("nati", 560, -1)];
  const pp = at([{ kind: "hold", who: ["nana"], on: "nati.shoulder", t: 0, d: 1 }], pb, 45).out;
  ok(dist(hand(get(pp, "nana")), socketOf(get(pp, "nati"), "shoulder")) < 16, "pat: the hand is on the shoulder");
  // before and after the bind nothing changes
  const before = at([{ kind: "hold", who: ["rafiq"], on: "kalam", t: 0.5, d: 0.2 }], bodies, 10);
  ok(Object.keys(before.now.bodies).length === 0 && before.out === bodies, "a bind that has not started leaves the actors untouched (same array)");
  ok(applyBinds(bodies, null) === bodies && applyBinds(bodies, bindsAt({ binds: undefined, bodies, frame: 0, len: 90, fps: 30, ctx: ctx() })) === bodies, "no binds: the same actors come back");
  // push: the pushed one is moved away; pull: the pulled one comes closer
  const pu = at([{ kind: "push", who: ["rafiq"], on: "kalam", t: 0, d: 1 }], [body("rafiq", 400, 1), body("kalam", 600, -1)], 60).out;
  ok(get(pu, "kalam").x > 640, "push: the one pushed goes back");
  const pl = at([{ kind: "pull", who: ["rafiq"], on: "kalam", t: 0, d: 1 }], [body("rafiq", 400, 1), body("kalam", 700, 1)], 85).out;
  ok(get(pl, "kalam").x < 700 && dist(hand(get(pl, "rafiq")), hand(get(pl, "kalam"))) < 3, "pull: hand in hand, the one pulled comes along");
  // a prop held by two (a pole), a tug of war won at three quarters
  const pole = { pole: { x: 540, y: 1300 } };
  const cr = at([{ kind: "carry", who: ["a", "b"], on: "pole", t: 0, d: 1 }], [body("a", 380, 1), body("b", 700, -1)], 45, ctx(), pole);
  ok(cr.now.props.pole && cr.now.props.pole.dy < 0 && ["a", "b"].every((w) => Math.abs(hand(get(cr.out, w)).y - (1300 + cr.now.props.pole.dy)) < 2), "carry a prop: both people's hands on it, it is raised");
  const tg = at([{ kind: "tug", who: ["shashuri", "bou"], on: "pole", t: 0, d: 1, win: "shashuri" }], [body("shashuri", 380, 1), body("bou", 700, -1)], 85, ctx(), pole);
  ok(tg.now.props.pole.dx < -60, "tug: the prop goes to the winner");
  const unknown = at([{ kind: "hold", who: ["a"], on: "ghost_piece", t: 0, d: 1 }], [body("a", 300, 1)], 30);
  ok(unknown.now.notes.some((n) => /nothing of that name/.test(n)), "a bind on something not there is left out with a note");
}

// ───────────── carries ─────────────
{
  const kinds: CarryKind[] = ["shoulder_ride", "piggyback", "hug_lift", "cradle_carry", "fireman_carry", "drag", "lift", "carry", "lap"];
  for (const k of kinds) {
    const carrier = body("bhai", 500, 1, k === "lap" ? { pose: { ...SIT } } : {}), rider = body("bon", 640, -1, { scale: 0.75 });
    const got = carryFrame({ kind: k, carriers: [carrier], rider, up: 1, grip: 1, fr: 40, fps: 30, seed: 3 });
    const R = got.bon, C = got.bhai;
    ok(R && C && finitePose(R.pose) && finitePose(C.pose) && Number.isFinite(R.x), `carry ${k}: finite poses`);
    const rb = { ...rider, x: R.x, y: R.y, face: R.face, pose: R.pose }, cb = { ...carrier, pose: C.pose };
    // the carrier's hands are on the rider: within the rider's body (≤ 60 px of a rider joint)
    const rj = solve(rb.pose), pts = Object.values(rj).filter((v): v is V2 => typeof v === "object").map((v) => toWorld(rb, v));
    const nearest = (h: V2) => Math.min(...pts.map((p) => dist(p, h)));
    ok(nearest(hand(cb, "N")) < 60 && nearest(hand(cb, "F")) < 70, `carry ${k}: both hands hold the rider (${nearest(hand(cb, "N")).toFixed(0)}, ${nearest(hand(cb, "F")).toFixed(0)} px)`);
    ok(Math.abs(R.y - carrier.y) <= 0.5 + 1e-9 && R.on === "bhai", `carry ${k}: the rider's foot y is a sort key beside its carrier`);
  }
  // shoulder ride: the rider's hip sits on the carrier's neck; two cousins lift a groom between them
  const c1 = body("c1", 450, 1), groom = body("groom", 700, 1);
  const sr = carryFrame({ kind: "shoulder_ride", carriers: [c1], rider: groom, up: 1, grip: 1, fr: 0, fps: 30 });
  const hipW = toWorld({ ...groom, x: sr.groom.x, y: sr.groom.y, pose: sr.groom.pose }, solve(sr.groom.pose).hip), neck = toWorld({ ...c1, pose: sr.c1.pose }, solve(sr.c1.pose).neck);
  ok(dist(hipW, neck) < 60 && hipW.y < neck.y, `shoulder ride: the rider sits on the shoulders, just above and behind the neck (${dist(hipW, neck).toFixed(0)} px)`);
  const two = carryFrame({ kind: "shoulder_ride", carriers: [body("c1", 430, 1), body("c2", 610, 1)], rider: groom, up: 1, grip: 1, fr: 0, fps: 30 });
  ok(two.groom.x > 430 && two.groom.x < 610, "a groom on two cousins' shoulders sits between them");
  // up 0: the rider is where it stood
  const st = carryFrame({ kind: "piggyback", carriers: [c1], rider: groom, up: 0, grip: 0.5, fr: 0, fps: 30 });
  const hip0 = toWorld({ ...groom, y: st.groom.y, pose: st.groom.pose }, solve(st.groom.pose).hip), own = toWorld(groom, solve(groom.pose).hip);
  ok(dist(hip0, own) < 0.5, "a carry that has not lifted yet leaves the rider exactly where it stands");
  // a carry_person bind over the shot: rising, carried, set down
  const b: Bind[] = [{ kind: "carry_person", who: ["baba"], on: "khuku", t: 0, d: 1, grapple: "piggyback" }];
  const kids = ctx({ minors: new Set(["khuku"]), peopleIntensity: 0 });
  const mid = at(b, [body("baba", 500, 1), body("khuku", 600, 1, { scale: 0.7 })], 45, kids).out;
  ok(toWorld(get(mid, "khuku"), solve(get(mid, "khuku").pose).hip).y < 1500 - 200, "carry_person: a father carries his child on his back (gentle tone, a carry is allowed)");
}

// ───────────── rules ─────────────
{
  const kids = new Set(["khuku"]);
  ok(linkRefused("piggyback", "khuku", "baba", ctx({ minors: kids })), "rule: a child never carries an adult");
  ok(linkRefused("throw", "baba", "khuku", ctx({ minors: kids, peopleIntensity: 3 })), "rule: a child is never thrown");
  ok(linkRefused("throw", "a", "b", ctx({ peopleIntensity: 0 })), "rule: a gentle tone shows no throws");
  const slim = ctx({ builds: { roga: "slim", mota: "stout" } });
  ok(linkRefused("cradle_carry", "roga", "mota", slim) && !linkRefused("cradle_carry", "roga", "mota", slim, 2) && !linkRefused("cradle_carry", "roga", "mota", { ...slim, register: "comic" }), "rule: a slighter build carries alone only in comedy; two may lift anybody");
  const refused = at([{ kind: "carry_person", who: ["khuku"], on: "baba", t: 0, d: 1, grapple: "piggyback" }], [body("khuku", 500, 1, { scale: 0.7 }), body("baba", 680, -1)], 50, ctx({ minors: kids, peopleIntensity: 0 }));
  ok(refused.now.notes.some((n) => /child does not/.test(n)) && /refused/.test(refused.now.bodies.khuku?.by ?? "") && refused.out.every((x) => x.y === 1500), "rule: a refused carry becomes holding hands, with a note");
}

// ───────────── grapples ─────────────
{
  const fight = (beats: Combat["beats"]): Combat => ({ fighters: ["mango", "tiger"], t: 0, d: 1, beats });
  const fighters = () => [body("mango", 400, 1), body("tiger", 600, -1)];
  const c1 = ctx({ peopleIntensity: 1, register: "comic" });
  const throwC = fight([{ by: "mango", move: "grapple", grapple: { kind: "throw" } }]);
  const plan = planCombat(throwC, 90, c1);
  ok(plan.length === 1 && plan[0].events[0]?.kind === "fall" && plan[0].events[0].text, "throw: one landing, with a sound word in comedy");
  const land = Math.round(plan[0].s + plan[0].events[0].u * (plan[0].e - plan[0].s));
  const g = applyBinds(fighters(), grapplesAt(throwC, fighters(), land + 2, 90, 30, c1));
  const T = get(g, "tiger");
  ok(T.pose.hip < 40 && T.x > 400 + 250, `throw: on the floor past the thrower when it lands (x ${T.x.toFixed(0)}, hip ${T.pose.hip.toFixed(0)})`);
  // in the air at the top of the arc
  const mid = applyBinds(fighters(), grapplesAt(throwC, fighters(), Math.round(plan[0].s + 0.58 * (plan[0].e - plan[0].s)), 90, 30, c1));
  ok(toWorld(get(mid, "tiger"), solve(get(mid, "tiger").pose).hip).y < 1500 - 300, "throw: the body is in the air mid-flight");
  const bus = linkContacts({ combat: throwC }, () => fighters(), 90, 30, c1);
  ok(bus.length === 1 && bus[0].at === land && Math.abs(bus[0].y - (1500 - 24)) < 30 && bus[0].on === "tiger", `throw: the bus gets the landing on its frame, at the floor (${bus[0]?.at}/${land}, y ${bus[0]?.y.toFixed(0)})`);
  const viaAction = linkBusContacts({ combat: throwC }, 1000, () => fighters(), 90, 30, c1);
  ok(viaAction.length === 1 && viaAction[0].f === 1000 + land && viaAction[0].source === "action", "action.ts linkBusContacts: the same contact in the bus's own shape");
  ok(linkBusContacts({}, 0, () => fighters(), 90, 30, c1).length === 0, "no binds and no combat: no contacts (older reels unchanged)");
  // a child thrown: refused, a threat, no contact
  const kidC = ctx({ minors: new Set(["tiger"]), peopleIntensity: 3 });
  const kp = planCombat(throwC, 90, kidC);
  ok(kp[0].move === "threat" && !kp[0].events.length && linkContacts({ combat: throwC }, () => fighters(), 90, 30, kidC).length === 0, "rule: a throw on a child is a threat with no contact");
  ok(grapplesAt(throwC, fighters(), 40, 90, 30, kidC).bodies.tiger?.by === "flinch", "rule: the child flinches, nobody touches it");
  // shove: hit on its frame, the shoved stays moved back afterwards
  const sh = fight([{ by: "mango", move: "shove" }, { by: "tiger", move: "jab" }]);
  const sp = planCombat(sh, 90, c1);
  ok(sp.length === 1 && sp[0].events[0].kind === "hit", "shove: a hit; a jab is not a grapple (Phase 7) and plays nothing here");
  const after = applyBinds(fighters(), grapplesAt(sh, fighters(), 80, 90, 30, c1));
  ok(get(after, "tiger").x > 650, "shove: the one shoved stays where it went");
  // pin and tackle: beside, never on top
  const pin = fight([{ by: "mango", move: "grapple", grapple: { kind: "slam" } }, { by: "mango", move: "pin", result: "count3" }]);
  const pn = applyBinds(fighters(), grapplesAt(pin, fighters(), 75, 90, 30, c1));
  const pinned = get(pn, "tiger"), pinner = get(pn, "mango");
  const pinnedHip = toWorld(pinned, solve(pinned.pose).hip), pinnerHip = toWorld(pinner, solve(pinner.pose).hip);
  ok(pinned.pose.hip < 40 && pinnerHip.y < pinnedHip.y - 40, "pin: the pinned one lies down, the pinner kneels (not lying on them)");
  ok(dist(hand(pinner), socketOf(pinned, "shoulder")) < 3, "pin: the pinner's hand is on the shoulder");
  const tk = fight([{ by: "mango", move: "tackle" }]);
  const tkn = applyBinds(fighters(), grapplesAt(tk, fighters(), 85, 90, 30, c1));
  ok(Math.abs(get(tkn, "mango").x - get(tkn, "tiger").x) >= 120, "tackle: the tackler lands beside, not on top");
  // a carry in a fight (a rescue over the shoulder) at gentle tone is allowed
  const resc = fight([{ by: "mango", move: "grapple", grapple: { kind: "fireman_carry" } }]);
  ok(planCombat(resc, 90, ctx({ peopleIntensity: 0 }))[0].move === "carry", "a rescue carry plays at a gentle tone");
  // binds and grapples together
  const both = linksAt({ shot: { binds: [{ kind: "hold", who: ["mango"], on: "tiger", t: 0, d: 1 }], combat: tk }, bodies: fighters(), frame: 20, len: 90, fps: 30, ctx: c1 });
  ok(both.bodies.mango?.by === "tackle", "linksAt: a grapple wins over a bind on the same body");
}

// ───────────── junk never throws ─────────────
{
  let threw = 0, nan = 0;
  const kinds = ["carry_person", "carry", "tug", "push", "pull", "hold", "lift", "lean", "ride", "lead", "zzz"];
  const moves = ["grapple", "shove", "lockup", "wrestle", "pin", "tackle", "throw", "jab", null];
  const gk = ["shoulder_ride", "piggyback", "hug_lift", "cradle_carry", "fireman_carry", "drag", "lift", "carry", "throw", "slam", "tackle", "pin", "ankle_hold", "chain_tackle", "nope"];
  for (let i = 0; i < 300; i++) {
    const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
    const bodies = [body("a", rnd() * 1080, rnd() < 0.5 ? 1 : -1, { scale: 0.6 + rnd() * 0.6, pose: rnd() < 0.3 ? { ...SIT } : { ...STAND } }), body("b", rnd() * 1080, rnd() < 0.5 ? 1 : -1), body("c", rnd() * 1080, 1)];
    const binds = [{ kind: pick(kinds), who: [pick(["a", "b", "c", "x"]), pick(["a", "b"])], on: pick(["a", "b", "c.shoulder", "c.lap", "c.waist", "pole", "a.back", "", "x@1"]), t: rnd(), d: rnd() * 1.2, grapple: pick(gk), win: pick(["a", "b"]), value: rnd() * 2 }] as unknown as Bind[];
    const combat = { fighters: ["a", "b"], t: rnd(), d: rnd(), beats: [{ by: pick(["a", "b"]), move: pick(moves), grapple: rnd() < 0.5 ? { kind: pick(gk), lift: rnd() * 2 } : undefined, result: pick(["down", "count3", undefined]) }, { by: "b", move: pick(moves) }] } as unknown as Combat;
    const c = ctx({ peopleIntensity: Math.floor(rnd() * 4) as 0, register: pick(["comic", "warm", "tense"] as const), minors: rnd() < 0.3 ? new Set(["b"]) : new Set() });
    try {
      for (const f of [0, 15, 30, 45, 60, 75, 89, 120]) {
        const out = applyBinds(bodies, linksAt({ shot: { binds, combat }, bodies, frame: f, len: 90, fps: 30, ctx: c, props: { pole: { x: 540, y: 1300 } } }));
        if (!out.every((b) => Number.isFinite(b.x) && Number.isFinite(b.y) && finitePose(b.pose))) nan++;
      }
      linkContacts({ binds, combat }, () => bodies, 90, 30, c);
    } catch (e) { threw++; if (threw < 3) console.log(e); }
  }
  ok(threw === 0, `junk binds and fights never throw (${threw})`);
  ok(nan === 0, `junk binds and fights never make NaN (${nan})`);
  ok(Object.keys(bindsAt(null as never).bodies).length === 0 && Object.keys(grapplesAt(undefined, [], 0, 90, 30, ctx()).bodies).length === 0, "nothing in, nothing out");
}

// ───────────── old reels ─────────────
ok(JSON.stringify(stageGolden()) === JSON.stringify(JSON.parse(readFileSync(GOLDEN_FILE, "utf8"))), "old reels: the stage-golden fingerprint is unchanged");

console.log(`check:bind ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
