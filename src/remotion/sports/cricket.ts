import type { PropPath } from "../stage/travel";
import { PatchBuilder, ident, r3, say } from "../combat/patch";
import { Broadcast, HAND, STAGE, at, lenOf, type SportCtx, type SportPlan } from "./kit";

/**
 * CRICKET (MASTER 11 §3, P0 for Bangla): one ball. The bowler runs in and lets go, the ball pitches once and reaches
 * the bat; then a six over the boundary, a four along the ground, a catch, the stumps knocked over (bowled), or a
 * run-out (the batter runs, a fielder throws at the stumps, the bails fly) with a third-umpire replay in slow
 * motion. The umpire signals (both arms up for six, a wave for four, the finger for out); the score bug steps;
 * the crowd cheers or groans; the big call is a sound word ("ছক্কা!", "আউট!").
 *
 *   planCricket({ kind: "run_out", bowler: "rafiq", batter: "kalam", fielder: "mango", umpire: "dada" }, ctx)
 *
 * On the stage (side-on, the way street cricket is filmed): the bowler at the near left, the batter at the right
 * facing left with the bat, the stumps beside the batter (a piece "stumps" in the set; SetWish says so), a fielder
 * in the back row. The ball is a prop on a path (travel.ts): a bounce on the pitch, an arc to the sky or to hands,
 * a throw along the ground; its bounces are on the contact bus (pathContacts). The replay re-uses the edit layer:
 * a linked repeat of this shot in slow motion with a badge (edit/plan.ts).
 */

export const CRICKET_KINDS = ["dot", "six", "four", "catch", "bowled", "run_out", "wide"] as const;
export type CricketKind = (typeof CRICKET_KINDS)[number];
export type CricketBeat = { kind: CricketKind; bowler?: string; batter: string; fielder?: string; umpire?: string; runner?: string; side?: "a" | "b" };

export function planCricket(beat: CricketBeat, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  const kind: CricketKind = (CRICKET_KINDS as readonly string[]).includes(beat?.kind) ? beat.kind : "dot";
  const out = (): SportPlan => ({ ...b.done(), sport: "cricket", kind, events });
  try {
    const batter = ident(beat?.batter), bowler = ident(beat?.bowler), fielder = ident(beat?.fielder), umpire = ident(beat?.umpire ?? ctx.official);
    if (!batter) { b.note("a ball needs a batter"); return out(); }
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const tv = new Broadcast(b, ctx);
    const side = beat?.side === "b" ? "b" : "a";
    // ── where everyone is ──
    if (bowler) b.key(bowler, { t: 0, at: "backFarLeft", face: 1, pose: "stand", mood: "stern" });
    b.key(batter, { t: 0, at: "right", face: -1, pose: "stop", mood: "stern", hold: `${batter}_bat` });
    b.thing({ id: `${batter}_bat`, words: "cricket bat", for: batter });
    if (fielder) b.key(fielder, { t: 0, at: "backCenter", face: 1, pose: "beg" });
    if (umpire) b.key(umpire, { t: 0, at: "backLeft", face: 1, pose: "handsHips" });
    b.cam({ t: 0, size: "wide" });
    // ── the delivery: the run-up, the release, one bounce on the pitch, the bat ──
    const fRun = Math.round(len * 0.04), fRel = Math.round(len * 0.24), fBat = fRel + 12;
    if (bowler) { b.key(bowler, { t: T(fRun), at: "left", walk: true, pose: "run" }).key(bowler, { t: T(fRel - 6), pose: "swing" }).key(bowler, { t: T(fRel), pose: "throw" }); }
    const hand = { x: STAGE.left + 60, y: STAGE.front - HAND }, pitch = { x: 640, y: STAGE.front - 4 }, bat = { x: STAGE.right - 80, y: STAGE.front - 160 };
    const stumps = { x: STAGE.right + 60, y: STAGE.front - 70 };
    const ballIn: PropPath = { id: "ball", prop: "ball", path: "points", from: hand, to: kind === "bowled" ? stumps : bat, points: [hand, { x: 420, y: STAGE.front - 260 }, pitch, kind === "bowled" ? stumps : bat], t0: T(fRel), t1: T(fBat), scale: 0.45, height: 0 };
    b.path(ballIn);
    events.push({ t: T(fRel), what: "release", ...(bowler ? { who: bowler } : {}) });
    // the batter's swing: a wind-up, the stroke on the ball's arrival (a miss on a dot or bowled)
    b.key(batter, { t: T(fBat - 7), pose: "swing" }).key(batter, { t: T(fBat), pose: kind === "bowled" ? "startled" : "give" });
    const cheers: number[] = [];
    let runs = 0, out_ = false;
    const fAfter = fBat + Math.round(len * 0.3);
    switch (kind) {
      case "six": {
        b.path({ id: "shot", prop: "ball", path: "arc", from: bat, to: { x: -260, y: 260 }, t0: T(fBat), t1: T(fBat + Math.round(len * 0.3)), height: 900, scale: 0.45 });
        b.mark({ t: T(fBat), kind: "bonk", at: batter, strength: 0.6 });
        tv.call(T(fBat + 20), "ছক্কা!", "SIX!");
        runs = 6; cheers.push(T(fBat + 8));
        if (umpire) b.key(umpire, { t: T(fBat + 24), pose: "cheer" });
        b.cam({ t: T(fBat + 2), size: "wide", move: "tilt_up" });
        break;
      }
      case "four": {
        b.path({ id: "shot", prop: "ball", path: "bounce", from: bat, to: { x: -200, y: STAGE.back }, t0: T(fBat), t1: T(fBat + Math.round(len * 0.25)), height: 90, scale: 0.45 });
        b.mark({ t: T(fBat), kind: "bonk", at: batter, strength: 0.55 });
        tv.call(T(fBat + 18), "চার!", "FOUR!");
        runs = 4; cheers.push(T(fBat + 10));
        if (fielder) b.key(fielder, { t: T(fBat + 4), pose: "run" }).key(fielder, { t: T(fBat + 16), pose: "slump" });
        if (umpire) b.key(umpire, { t: T(fBat + 22), pose: "wave" });
        break;
      }
      case "catch": {
        const hands = { x: STAGE.centre, y: STAGE.back - 330 };
        b.path({ id: "shot", prop: "ball", path: "arc", from: bat, to: hands, t0: T(fBat), t1: T(fBat + Math.round(len * 0.25)), height: 520, scale: 0.45 });
        b.mark({ t: T(fBat), kind: "bonk", at: batter, strength: 0.5 });
        if (fielder) { b.key(fielder, { t: T(fBat + 6), pose: "holdUp" }).key(fielder, { t: T(fBat + Math.round(len * 0.25) + 4), pose: "cheer", mood: "happy" }); events.push({ t: T(fBat + Math.round(len * 0.25)), what: "catch", who: fielder }); }
        else b.note("a catch needs a fielder; the ball just drops");
        tv.call(T(fBat + Math.round(len * 0.25) + 6), "ক্যাচ! আউট!", "CAUGHT!");
        out_ = true; cheers.push(T(fBat + Math.round(len * 0.25) + 2));
        break;
      }
      case "bowled": {
        b.action({ t: T(fBat), kind: "fall", to: "stumps" });
        tv.call(T(fBat + 10), "বোল্ড!", "BOWLED!");
        out_ = true; cheers.push(T(fBat + 4));
        b.cam({ t: T(fBat - 3), size: "medium", on: batter, move: "punch" });
        break;
      }
      case "run_out": {
        // a push into the off side, a run for it, the throw, the bails; the batter is short of the crease
        const runner = ident(beat?.runner) ?? batter;
        b.path({ id: "shot", prop: "ball", path: "bounce", from: bat, to: { x: STAGE.backLeft, y: STAGE.back }, t0: T(fBat), t1: T(fBat + 14), height: 60, scale: 0.45 });
        b.key(runner, { t: T(fBat + 2), at: "center", walk: true, pose: "run" }).key(runner, { t: T(fBat + 26), at: "right", walk: true, pose: "run" });
        const fThrow = fBat + 22, fHit = fThrow + 10;
        if (fielder) b.key(fielder, { t: T(fBat + 12), pose: "swing" }).key(fielder, { t: T(fThrow), pose: "throw" });
        b.path({ id: "throw", prop: "ball", path: "line", from: { x: STAGE.backLeft + 80, y: STAGE.back - 260 }, to: stumps, t0: T(fThrow), t1: T(fHit), height: 0, scale: 0.45 });
        b.action({ t: T(fHit), kind: "fall", to: "stumps" });
        b.cam({ t: T(fHit - 4), size: "medium", on: batter, move: "crash" });
        events.push({ t: T(fHit), what: "stumps broken", ...(fielder ? { who: fielder } : {}) });
        out_ = true; cheers.push(T(fHit + 2));
        tv.call(T(fHit + 6), "রান আউট?", "RUN OUT?");
        if (ctx.shotId) {
          b.p.extra = [{ link: { kind: "repeat", of: ctx.shotId, vary: ["cam", "time"] }, replay: { mode: "slowmo", speed: 0.25, from: r3(T(fHit - 14)), to: r3(T(fHit + 6)), focus: T(fHit), badge: say(ctx.lang, "থার্ড আম্পায়ার", "THIRD UMPIRE") }, time: { speed: 0.25 }, cam: [{ t: 0, size: "medium", on: batter, move: "creep" }], overlay: [{ id: "verdict", kind: "caption", layer: "overlay", text: say(ctx.lang, "আউট!", "OUT!"), t: 0.8, d: 0.2 }] }];
          b.hint({ kind: "slowmo", t: T(fHit), on: "stumps", speed: 0.25 });
        } else b.note("give the shot an id to get the third-umpire replay");
        break;
      }
      case "wide": {
        ballIn.to = { x: STAGE.right + 140, y: STAGE.front - 300 };
        ballIn.points = [hand, { x: 420, y: STAGE.front - 260 }, pitch, ballIn.to];
        b.key(batter, { t: T(fBat), pose: "shrug" });
        if (umpire) b.key(umpire, { t: T(fBat + 10), pose: "point" });
        tv.call(T(fBat + 12), "ওয়াইড!", "WIDE!");
        runs = 1;
        break;
      }
      default: b.key(batter, { t: T(fBat + 8), pose: "stop" });
    }
    if (out_) {
      if (umpire) b.key(umpire, { t: T(Math.min(len - 6, fAfter - 6)), pose: "fingerUp", mood: "stern" });
      b.key(batter, { t: T(Math.min(len - 4, fAfter)), pose: "slump", mood: "sad" });
      if (bowler) b.key(bowler, { t: T(fBat + 14), pose: "cheer", mood: "happy" });
    } else if (runs >= 4) b.key(batter, { t: T(fBat + 16), pose: "cheer", mood: "happy" });
    const before = ctx.score ?? [0, 0];
    const mine = before[side === "a" ? 0 : 1];
    if (runs) tv.score(side, mine, mine + runs, T(fBat + 20), T(fBat));
    tv.crowd(cheers, { pool: "city", formation: "rows" });
    b.p.set = { place: "outdoor", backdrop: "village", light: "day", words: say(ctx.lang, "পাড়ার মাঠে ক্রিকেট, ইটের পাশে স্টাম্প", "street cricket ground with stumps by the batter"), pieces: [{ id: "stumps", kind: "thing", thing: "stumps", x: 94 }] };
    events.push({ t: T(fBat), what: kind, who: batter });
    return out();
  } catch (e) {
    b.note(`the ball could not be planned (${e instanceof Error ? e.message : "bad input"})`);
    return out();
  }
}
