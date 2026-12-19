import { grappleRefused } from "../stage/contract";
import type { CombatBeat, GrappleKind } from "../stage/types";
import { PatchBuilder, clamp, fin, ident, ids, r3, say } from "../combat/patch";
import { Broadcast, at, contactLevel, lenOf, minorsOf, teamOf, type SportCtx, type SportPlan } from "./kit";

/**
 * KABADDI (MASTER 11 §3, §1.7.3; the national sport of Bangladesh, P1): one raid. The raider crosses the midline
 * chanting "kabaddi-kabaddi", reaches for defenders and tags them, then either gets back over the line (a point per
 * tag) or is held: an ankle hold, a tackle, a chain of defenders (grapple.ts plays the holds; a super tackle when
 * three or fewer defenders stop him). The chant is the raider's own sound word; a 30-second raid clock runs, the
 * score bug steps when the raid is decided, and the village ring of fans cheers each tag and the hold.
 *
 *   planKabaddi({ raider: "rafiq", defenders: ["kalam", "mango", "tiger"], tags: 2, outcome: "escape" }, ctx)
 *
 * On the stage: the raider starts on the near-left spot (his own half), walks in to the centre (the midline is the
 * middle of the picture), lunges at each defender in turn (a dx curve: the reach), and runs home or goes down.
 * Defenders stand in the right half (front right and the back row). Contact is sport contact (slapstick at most);
 * when the tone allows none (a gentle reel, a child among adults) a hold becomes a touch-out with no tackle.
 */

export type KabaddiOutcome = "escape" | "caught" | "super_tackle" | "bonus" | "empty";
export type KabaddiBeat = {
  raider: string; defenders: string[];
  /** how many defenders the raider touches (0..3) */
  tags?: number;
  outcome?: KabaddiOutcome;
  /** the hold that stops him (default: ankle hold, then a tackle by the next defender) */
  hold?: "ankle_hold" | "tackle" | "chain_tackle";
  /** which side the raider plays for (the score goes to them on an escape, to the other side on a catch) */
  side?: "a" | "b";
};

const DEF_SPOTS = ["right", "backRight", "backFarRight"] as const;

export function planKabaddi(beat: KabaddiBeat, ctx: SportCtx = {}): SportPlan {
  const b = new PatchBuilder();
  const events: SportPlan["events"] = [];
  const out = (kind: string): SportPlan => ({ ...b.done(), sport: "kabaddi", kind, events });
  try {
    const raider = ident(beat?.raider);
    const defenders = ids(beat?.defenders, 7).filter((d) => d !== raider);
    if (!raider || !defenders.length) { b.note("a raid needs a raider and at least one defender"); return out("none"); }
    if (defenders.length > 3) b.note(`three defenders are on the stage; ${defenders.slice(3).join(", ")} are in the crowd of players`);
    const D = defenders.slice(0, 3);
    const len = lenOf(ctx), T = (f: number) => at(f, len);
    const outcome: KabaddiOutcome = (["escape", "caught", "super_tackle", "bonus", "empty"] as const).includes(beat?.outcome as KabaddiOutcome) ? beat.outcome! : "escape";
    const tags = outcome === "empty" || outcome === "bonus" ? 0 : clamp(Math.round(fin(beat?.tags, 1)), outcome === "escape" ? 1 : 0, D.length);
    const side = beat?.side === "b" ? "b" : "a";
    const level = contactLevel(ctx, [raider, ...D]);
    const tv = new Broadcast(b, ctx);

    // ── the raid's clock: walk in, the touches, the decision, home or down ──
    const fIn = Math.round(len * 0.06), fMid = Math.round(len * 0.28);
    const tagFrames = Array.from({ length: tags }, (_, i) => fMid + Math.round((i + 1) * len * 0.13));
    const fDecide = (tagFrames[tagFrames.length - 1] ?? fMid) + Math.round(len * 0.12);
    // ── the defenders: in their half, crouched and ready (hands out), facing the raider ──
    D.forEach((d, i) => b.key(d, { t: 0, at: DEF_SPOTS[i], face: -1, pose: "beg", mood: "stern" }));
    // ── the raider: in from his own half to the midline, chanting ──
    b.key(raider, { t: 0, at: "left", face: 1, pose: "stop", mood: "stern" });
    b.key(raider, { t: T(fIn), at: "center", walk: true, pose: "point" });
    b.mark({ t: T(fIn + 4), kind: "word", at: raider, strength: 0.4, word: say(ctx.lang, "কাবাডি!", "KABADDI!") });
    b.mark({ t: T(fMid + 6), kind: "word", at: raider, strength: 0.4, word: say(ctx.lang, "কাবাডি কাবাডি!", "KABADDI!") });
    tv.timer(T(fIn), T(fDecide), 30, true, say(ctx.lang, "রেইড", "Raid"));
    if (outcome === "bonus") { b.key(raider, { t: T(fMid + 8), pose: "kick" }); events.push({ t: T(fMid + 8), what: "bonus line", who: raider }); }

    // ── the touches: a reach (a lunge forward and back) and the defender flinching ──
    const dx: { t: number; v: number }[] = [{ t: T(fMid), v: 0 }];
    tagFrames.forEach((f, i) => {
      const d = D[i];
      const reach = i === 0 ? 150 : i === 1 ? 260 : 120;
      dx.push({ t: T(f - 5), v: reach * 0.4 }, { t: T(f), v: reach }, { t: T(f + 6), v: reach * 0.5 });
      b.key(raider, { t: T(f - 4), pose: i % 2 ? "kick" : "point" });
      b.key(d, { t: T(f + 1), pose: "startled" }).key(d, { t: T(f + 10), pose: "beg" });
      b.mark({ t: T(f), kind: "bump", at: d, strength: 0.35 });
      events.push({ t: T(f), what: "tag", who: d });
    });

    // ── the decision ──
    let points = 0, scorer: "a" | "b" = side;
    const cheers = events.map((e) => e.t);
    if (outcome === "escape" || outcome === "bonus" || outcome === "empty") {
      dx.push({ t: T(fDecide - 6), v: 40 }, { t: T(fDecide), v: 0 });
      b.key(raider, { t: T(fDecide), at: "left", walk: true, pose: outcome === "empty" ? "shrug" : "cheer" });
      points = outcome === "escape" ? tags : outcome === "bonus" ? 1 : 0;
      if (points) { tv.call(T(fDecide + 22), `${points > 1 ? `${["", "", "দুই", "তিন"][points]} পয়েন্ট!` : "পয়েন্ট!"}`, `${points} POINT${points > 1 ? "S" : ""}!`); cheers.push(T(fDecide + 20)); }
      else tv.call(T(fDecide + 16), "খালি রেইড", "EMPTY RAID");
      events.push({ t: T(fDecide + 20), what: outcome === "empty" ? "empty raid" : "back over the line", who: raider });
    } else {
      // held: the first defender takes the ankle, the next tackles (a chain); grapple.ts plays them from the beats
      scorer = side === "a" ? "b" : "a";
      points = 1 + (outcome === "super_tackle" ? 1 : 0);
      const want: GrappleKind = beat?.hold === "tackle" || beat?.hold === "chain_tackle" ? "tackle" : "ankle_hold";
      const holders = D.slice(0, Math.min(D.length, want === "tackle" ? 1 : 2));
      const minors = minorsOf(ctx);
      const beats: CombatBeat[] = [];
      for (const [i, h] of holders.entries()) {
        const kind: GrappleKind = i === 0 ? want : "tackle";
        const why = grappleRefused(kind, h, raider, { minors, peopleIntensity: level });
        if (why) { b.note(`kabaddi: ${why}; the raider is touched out instead`); continue; }
        beats.push({ by: h, move: "grapple", grapple: { kind }, ...(kind === "ankle_hold" ? { result: "down" } : {}) });
      }
      const fHold = fDecide - Math.round(len * 0.04);
      if (beats.length) {
        // the hold's span: grapple.ts lays the beats end to end over it
        b.p.combat = { fighters: [raider, ...holders], t: T(fHold), d: r3(Math.min(1 - T(fHold), 0.3)), beats };
        events.push({ t: T(fHold + 8), what: beats.length > 1 ? "chain tackle" : "held", who: holders[0] });
        b.shake(T(fHold + Math.round(len * 0.3 * 0.6 / beats.length)));
      } else {
        // no contact allowed: the defenders close the line and the raider stops, touched out
        holders.forEach((h) => b.key(h, { t: T(fHold), pose: "stop" }));
        b.key(raider, { t: T(fHold + 4), pose: "facepalm", mood: "sad" });
        events.push({ t: T(fHold + 4), what: "touched out", who: raider });
      }
      tv.call(T(fDecide + 14), outcome === "super_tackle" ? "সুপার ট্যাকল!" : "আউট!", outcome === "super_tackle" ? "SUPER TACKLE!" : "OUT!");
      cheers.push(T(fHold + 8));
      D.forEach((d) => b.key(d, { t: T(fDecide + 18), pose: "cheer", mood: "happy" }));
    }
    if (dx.length >= 2) b.curve({ target: raider, param: "dx", keys: dx.filter((k, i, a) => i === 0 || k.t > a[i - 1].t).map((k) => ({ t: k.t, v: k.v, ease: "inOut" as const })) });

    // ── the score after the raid, the crowd, the camera ──
    const before = ctx.score ?? [0, 0];
    const from = before[scorer === "a" ? 0 : 1];
    tv.score(scorer, from, from + points, T(fDecide + 20), T(fDecide));
    tv.crowd(cheers, { pool: "village", formation: "rows" });
    b.cam({ t: 0, size: "wide" });
    b.cam({ t: T(fMid - 4), size: "two", on: raider, move: "creep" });
    if (outcome === "caught" || outcome === "super_tackle") b.cam({ t: T(fDecide - Math.round(len * 0.05)), size: "medium", on: raider, move: `punch:${raider}` });
    else b.cam({ t: T(fDecide - 2), size: "wide", move: `whip:${raider}` });
    b.p.subject = raider;
    const A = teamOf(ctx, side);
    b.p.set = { place: "outdoor", backdrop: "village", light: "day", words: say(ctx.lang, "গ্রামের মাঠে কাবাডির কোর্ট, মাঝখানে কাদার দাগ", "village kabaddi court on grass with a mud midline") };
    b.note(`${A.name}'s raid: ${tags} tag${tags === 1 ? "" : "s"}, ${outcome}`);
    return out(outcome);
  } catch (e) {
    b.note(`the raid could not be planned (${e instanceof Error ? e.message : "bad input"})`);
    return out("none");
  }
}
