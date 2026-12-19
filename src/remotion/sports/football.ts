import { grappleRefused } from "../stage/contract";
import { PatchBuilder, ident, r3, say } from "../combat/patch";
import { Broadcast, STAGE, at, contactLevel, lenOf, minorsOf, type SportCtx, type SportPlan } from "./kit";

/**
 * FOOTBALL (MASTER 11 §3, P1): one move of play. A dribble past a defender, a pass, a shot that is a goal or a
 * keeper's save (a dive), or a miss; a sliding tackle when the tone allows contact. The ball is a prop on a path
 * the camera follows (`subject`), the kicker winds up and strikes on the frame the ball leaves, the keeper dives
 * toward the ball's side (a lunge curve and a fall onto the grass, on the contact bus), the net is the right edge of
 * the picture, the big call is "গোল!", the scorer runs off cheering, the fans rise.
 *
 *   planFootball({ kind: "goal", player: "rafiq", keeper: "kalam", defender: "mango" }, ctx)
 *
 * Generic teams only (rule 14): no real club, league or federation; kits are two colours.
 */

export const FOOTBALL_KINDS = ["dribble", "pass", "shoot", "goal", "save", "miss", "tackle"] as const;
export type FootballKind = (typeof FOOTBALL_KINDS)[number];
export type FootballBeat = { kind: FootballKind; player: string; to?: string; keeper?: string; defender?: string; side?: "a" | "b" };

export function planFootball(beat: FootballBeat, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  let kind: FootballKind = (FOOTBALL_KINDS as readonly string[]).includes(beat?.kind) ? beat.kind : "dribble";
  const out = (): SportPlan => ({ ...b.done(), sport: "football", kind, events });
  try {
    const player = ident(beat?.player), keeper = ident(beat?.keeper), defender = ident(beat?.defender), mate = ident(beat?.to);
    if (!player) { b.note("a move of play needs a player"); return out(); }
    if (kind === "shoot") kind = "goal";
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const tv = new Broadcast(b, ctx);
    const side = beat?.side === "b" ? "b" : "a";
    const ground = STAGE.front - 8;
    b.cam({ t: 0, size: "wide" });
    // ── the run with the ball: from the near left to the middle, the ball a stride ahead ──
    const fGo = Math.round(len * 0.04), fArrive = fGo + 34, fKick = fArrive + 6;
    b.key(player, { t: 0, at: "left", face: 1, pose: "stop", mood: "stern" }).key(player, { t: T(fGo), at: "center", walk: true, pose: "run" });
    if (defender) b.key(defender, { t: 0, at: "backCenter", face: -1, pose: "beg", mood: "stern" });
    if (keeper) b.key(keeper, { t: 0, at: "right", face: -1, pose: "beg", mood: "stern" });
    if (mate) b.key(mate, { t: 0, at: "backRight", face: -1, pose: "wave" });
    const touches = [0, 0.33, 0.66, 1].map((u) => ({ x: STAGE.left + 70 + (STAGE.centre - STAGE.left) * u, y: ground - (u === 0 || u === 1 ? 0 : 40) }));
    b.path({ id: "ball", prop: "ball", path: "points", from: touches[0], to: touches[3], points: touches, t0: T(fGo), t1: T(fArrive), height: 0, scale: 0.7 });
    b.p.subject = "ball";
    const cheers: number[] = [];
    // the defender: a lunge that misses (a dribble), or a slide tackle when the tone allows contact
    if (defender && (kind === "dribble" || kind === "tackle")) {
      const fLunge = fGo + 20;
      const level = contactLevel(ctx, [player, defender]);
      const why = kind === "tackle" ? grappleRefused("tackle", defender, player, { minors: minorsOf(ctx), peopleIntensity: level }) : "a dribble";
      if (kind === "tackle" && !why) {
        b.p.combat = { fighters: [defender, player], t: T(fLunge), d: r3(0.25), beats: [{ by: defender, move: "grapple", grapple: { kind: "tackle" } }] };
        tv.call(T(fLunge + 14), "ফাউল!", "FOUL!");
        events.push({ t: T(fLunge + 8), what: "tackle", who: defender });
        b.cam({ t: T(fLunge - 2), size: "medium", on: player, move: `punch:${player}` });
        return finish();
      }
      if (kind === "tackle") { b.note(`football: ${why}; the defender lunges and misses`); kind = "dribble"; }
      b.key(defender, { t: T(fLunge), pose: "kick" }).key(defender, { t: T(fLunge + 12), pose: "slump" });
      b.curve({ target: defender, param: "dx", keys: [{ t: T(fLunge - 4), v: 0 }, { t: T(fLunge + 4), v: -170, ease: "out" }, { t: T(fLunge + 30), v: -170 }] });
      b.mark({ t: T(fLunge + 2), kind: "whoosh", at: defender, strength: 0.4, dir: { x: -1, y: 0 } });
      events.push({ t: T(fLunge), what: "beats the defender", who: player });
      cheers.push(T(fLunge + 4));
    }
    if (kind === "dribble") return finish();
    // ── the strike ──
    b.key(player, { t: T(fKick - 7), pose: "kickBack" }).key(player, { t: T(fKick), pose: "kick" });
    b.mark({ t: T(fKick), kind: "kick", at: player, strength: 0.5 });
    if (kind === "pass") {
      const to = mate ? { x: STAGE.backRight - 40, y: STAGE.back - 8 } : { x: STAGE.right, y: ground };
      b.path({ id: "pass", prop: "ball", path: "bounce", from: touches[3], to, t0: T(fKick), t1: T(fKick + 18), height: 60, scale: 0.7 });
      if (mate) b.key(mate, { t: T(fKick + 16), pose: "stop" });
      events.push({ t: T(fKick), what: "pass", who: player });
      b.p.subject = "pass";
      return finish();
    }
    // a shot at the goal (the right edge of the picture): high to the corner for a goal, at the keeper for a save
    const corner = { x: 1060, y: STAGE.front - 420 }, atKeeper = { x: STAGE.right - 40, y: STAGE.front - 330 }, wide = { x: 1180, y: STAGE.front - 760 };
    const aim = kind === "save" ? atKeeper : kind === "miss" ? wide : corner, fLand = fKick + 14;
    b.path({ id: "shot", prop: "ball", path: "arc", from: touches[3], to: aim, t0: T(fKick), t1: T(fLand), height: kind === "miss" ? 260 : 160, scale: 0.7 });
    b.p.subject = "shot";
    if (keeper) {
      // the dive: a lunge up and across, then down on the grass (a fall on the contact bus)
      const dir = kind === "goal" ? -1 : 1;
      b.key(keeper, { t: T(fKick + 2), pose: kind === "save" ? "holdUp" : "throw" });
      b.curve({ target: keeper, param: "dx", keys: [{ t: T(fKick), v: 0 }, { t: T(fLand), v: dir * 90, ease: "out" }] });
      b.curve({ target: keeper, param: "dy", keys: [{ t: T(fKick), v: 0 }, { t: T(fKick + 7), v: -120, ease: "out" }, { t: T(fLand + 2), v: 0, ease: "in" }] });
      b.action({ t: T(fLand + 2), kind: "fall", who: keeper });
      events.push({ t: T(fLand), what: kind === "save" ? "save" : "dive", who: keeper });
    }
    b.cam({ t: T(fKick - 2), size: "two", on: keeper ?? player, move: kind === "goal" ? "punch@0.25" : "creep" });
    if (kind === "goal") {
      tv.call(T(fLand + 4), "গো-ও-ও-ল!", "GOAL!");
      b.key(player, { t: T(fLand + 8), pose: "cheer", mood: "happy" });
      cheers.push(T(fLand + 2));
      const before = ctx.score ?? [0, 0], mine = before[side === "a" ? 0 : 1];
      tv.score(side, mine, mine + 1, T(fLand + 2), T(fKick));
      b.cam({ t: T(fLand + 12), size: "two", on: player, move: `whip:${player}` });
      events.push({ t: T(fLand), what: "goal", who: player });
    } else if (kind === "save") {
      tv.call(T(fLand + 4), "দারুণ সেভ!", "WHAT A SAVE!");
      b.mark({ t: T(fLand), kind: "catch", at: keeper ?? player, strength: 0.5 });
      cheers.push(T(fLand + 2));
    } else {
      tv.call(T(fLand + 4), "বাইরে!", "WIDE!");
      b.key(player, { t: T(fLand + 6), pose: "facepalm", mood: "sad" });
    }
    return finish();

    function finish(): SportPlan {
      tv.crowd(cheers, { pool: "city", formation: "rows" });
      b.p.set = { place: "outdoor", backdrop: "village", light: "day", words: say(ctx.lang, "গ্রামের মাঠ, বাঁশের গোলপোস্ট", "village football field with bamboo goalposts") };
      return out();
    }
  } catch (e) {
    b.note(`the move could not be planned (${e instanceof Error ? e.message : "bad input"})`);
    return out();
  }
}
