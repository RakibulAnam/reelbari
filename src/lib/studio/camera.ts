import { z } from "zod";
import { formatCameraLines } from "./kit5";
import { readFormatId } from "../formats";
import type { Staging } from "../../remotion/stage/types";
import type { Wish } from "../looks/direction/types";
import { arr, ask, num, pick, str, type Caller, type Source } from "./ask";
import type { Brief } from "./brief";
import { STAFF } from "./staff";
import { MOVE_GUIDE, TRANSITION_GUIDE, directMoves, directTransitions, type CamStyle } from "./kit";

/**
 * The Cameraman: frames every scene after the blocking is settled, so it only ever frames people who are
 * really on stage. One call for the whole reel. When it cannot be reached (or time is short) the code frames
 * the reel itself by the same rules (codeCamera).
 */
export type Framing = { at: number; shot: "wide" | "medium" | "close" | "two" | "insert"; on?: string; angle?: "eye" | "low" | "high" | "side" };
/** acts that ARE the moment: when somebody does one, the camera is on them */
const BIG_ACTS = /fingerUp|point|throw|swing|give|stop|beg|cheer|facepalm|startled|laugh|cry|run/;
export type CameraContext = { seen?: string; action?: string; onStage: string[]; say: string | null; beat: string; focus: string; event: string; emotion: string; inserts: string[]; line: string; newPlace: boolean;
  /** Phase 2: a crowd has gathered (shown once wide when it first appears), a ride (what carries them), water people stand in */
  crowd?: boolean; ride?: string; water?: boolean;
  /** Phase 4: the engine follows this subject (a chase); a place event to be seen whole; the shot replays another; first person */
  follow?: string; happening?: string; replay?: boolean; fp?: boolean;
  /** Phases 6–7: a fight (both fighters must stay in frame), a kit creature acting in the shot, a flock or a herd */
  fight?: string[]; creature?: string; flock?: boolean }[];
const SHOTS = ["wide", "medium", "close", "two", "insert"] as const, ANGLES = ["eye", "low", "high", "side"] as const;

/** Who is on stage in each scene, and what can be shown in an insert, read back from a validated staging. */
export function cameraContext(staging: Staging, brief: Brief): CameraContext {
  let here = new Set<string>(), last = -1;
  return staging.shots.map((sh, i) => {
    const set = sh.set ?? 0;
    if (set !== last) here = new Set();
    const newPlace = set !== last;
    last = set;
    const entries = Object.entries(sh.actors ?? {}).flatMap(([who, ks]) => ks.map((k) => ({ who, k }))).sort((x, y) => x.k.t - y.k.t);
    const during = new Set(here);
    for (const { who, k } of entries) {
      if (!k.at) continue;
      if (k.at === "off" || k.at.startsWith("off") || k.at.endsWith(".outside")) { here.delete(who); if (k.t < 0.5) during.delete(who); }
      else { here.add(who); during.add(who); }
    }
    const s = brief.scenes[i];
    const big = entries.filter(({ k }) => k.pose && BIG_ACTS.test(k.pose) && k.t > 0.02).sort((x, y) => y.k.t - x.k.t)[0];
    return { seen: s?.seen, action: big ? `${big.who} ${String(big.k.pose).replace(/^sit:/, "")} at ${big.k.t.toFixed(2)}` : undefined, onStage: [...during], say: sh.say ?? null, beat: s?.beat ?? "build", focus: s?.focus ?? "", event: s?.event ?? "none", emotion: s?.emotion ?? "neutral", inserts: (staging.sets[set]?.pieces ?? []).map((p) => p.id), line: s?.line ?? "", newPlace,
      ...(sh.crowds?.length ? { crowd: true } : {}), ...(sh.travel ? { ride: `${sh.travel.carrier}${sh.travel.view === "window" ? " (inside)" : ""}` } : {}), ...(sh.water ? { water: true } : {}),
      ...(sh.subject ? { follow: sh.subject.id } : {}), ...(sh.events?.some((e) => e.kind === "collapse" || e.kind === "grow" || e.kind === "erode" || e.kind === "timelapse" || e.kind === "transform_set") ? { happening: sh.events.map((e) => e.kind).join(", ") } : {}),
      ...(sh.link ? { replay: true } : {}), ...(sh.fp ? { fp: true } : {}),
      ...(sh.combat?.fighters?.length ? { fight: sh.combat.fighters.slice(0, 2) } : {}), ...(sh.swarms?.length || sh.herds?.length ? { flock: true } : {}),
      ...(() => { const c = [...during].find((w) => (brief.roster.find((r) => r.id === w)?.kind === "creature")); return c ? { creature: c } : {}; })() };
  });
}

/**
 * The camera by rule, for when nobody could be asked. Wide by default: each new place opens wide and holds it;
 * people who share the stage are framed together head to toe (a two); a medium only for somebody alone or the
 * one the line is about; an insert when the line is about a piece; a single close, on the face that reacts, only
 * at the payoff; a ride frames the whole vehicle.
 */
export function codeCamera(ctx: CameraContext): Framing[][] {
  return ctx.map((c, i) => {
    const main = c.say && c.onStage.includes(c.say) ? c.say : c.onStage.includes(c.focus) ? c.focus : c.onStage[0];
    const other = c.onStage.find((w) => w !== main);
    const piece = c.inserts.includes(c.focus) ? c.focus : undefined;
    const angle: Framing["angle"] = c.emotion === "angry" || c.emotion === "stern" ? "low" : c.emotion === "sad" ? "high" : "eye";
    // everybody on stage, whole: a two when people share the stage, a medium on somebody alone
    const all = (on = main): Framing => (other ? { at: 0, shot: "two", on } : { at: 0, shot: "medium", on });
    // nobody on stage (an explainer): the place, then what the line is about, never the same way twice running
    if (!main) { const show = piece ?? c.inserts[i % Math.max(1, c.inserts.length)]; return !show ? [{ at: 0, shot: "wide" }] : c.newPlace || i % 3 === 0 ? [{ at: 0, shot: "wide" }, { at: 0.45, shot: "insert", on: show }] : i % 3 === 1 ? [{ at: 0, shot: "insert", on: show }] : [{ at: 0, shot: "insert", on: show }, { at: 0.5, shot: "wide" }]; }
    // a fight: both fighters whole in a two-shot, then wide for the end of it (never a close-up that loses a body)
    if (c.fight && c.fight.length >= 2) return [{ at: 0, shot: "two", on: c.fight[0] }, { at: 0.7, shot: "wide" }];
    // a ride: the vehicle moving through the world, then the vehicle and everybody on it
    if (c.ride) return c.newPlace || i % 2 === 0 ? [{ at: 0, shot: "wide" }, { ...all(), at: 0.45 }] : [all()];
    // a flock or a herd crossing is seen wide first
    if (c.flock && c.newPlace) return [{ at: 0, shot: "wide" }, { ...all(), at: 0.55 }];
    if (c.newPlace) return [{ at: 0, shot: "wide" }, { ...all(), at: 0.45 }];
    if (piece) return [{ at: 0, shot: "insert", on: piece }, { ...all(), at: 0.35 }];
    // the payoff: everybody, then the one close-up of the reel's moment, on the face that reacts
    if (c.beat === "payoff") return [{ ...all(), at: 0 }, { at: 0.6, shot: "close", on: other && c.say === main ? other : main }];
    // the turn: everybody (at the scene's angle), then the one it happens to, still whole
    if (c.beat === "turn") return other ? [{ ...all(), angle }, { at: 0.55, shot: "medium", on: other }] : [{ at: 0, shot: "medium", on: main, angle }];
    return i % 3 === 2 ? [{ at: 0, shot: "wide" }, { at: 0.5, shot: "medium", on: main, angle }] : i % 2 ? [{ at: 0, shot: "medium", on: main, angle: angle === "eye" && other ? "side" : angle }] : [{ ...all(), at: 0 }, { at: 0.55, shot: "medium", on: main }];
  });
}

export function cameraSystem(): string {
  return `${STAFF.camera.opening}
The actors are already blocked. You choose how each scene is framed, so the viewer always looks at the right thing: the place, the speaker, the reaction, the prop.
You do NOT decide: where anybody stands, what they do, the set.

"shots": exactly one per scene, in order: { n, camera: [ 1 to 3 framings { at, shot, on, angle } ] }.
- at: when in the scene the framing starts, 0 to 1. The first is at 0.
- shot: what the viewer sees:
  wide = the whole place and everybody in it, people small (the default: the viewer always knows where they are);
  two = everybody on stage, head to toe, with room around them (the default while people talk to each other);
  medium = one person head to toe with room around them (somebody alone, or the one the moment is about);
  close = head and shoulders (ONLY the reaction at a turn or the payoff);
  insert = a set piece.
- on: the id of a person ON STAGE in that scene (medium, close), or a piece id (insert). Not needed for wide and two.
- angle: eye | low (looking up: power, menace, pride) | high (looking down: small, caught, defeated) | side (a profile, for a face-off).

RULES (the picture is tall and narrow: give people room, do not crowd the frame)
- Scene 1 and every scene marked NEW PLACE open on a wide and HOLD it for at least the first third of the scene (the next framing at 0.35 or later).
- Come back out to a wide or a two at least every third scene.
- A scene marked CROWD shows the gathering wide the first time it appears; a RIDE scene shows the whole vehicle: a wide on it moving through the world, then a two (the vehicle and everybody on it). Never a close or an insert on a ride. IN WATER keeps people at least medium so the water line is seen.
- FOLLOW <id>: the engine follows them through the chase: one framing, medium on them (or wide). PLACE EVENT (a collapse, a growth, the day passing): open wide so it is seen whole. REPLAY or FIRST PERSON: one framing; the engine draws it.
- KEY ACTION (who does what, and when): at that moment the camera is a medium on that person (or a two), starting just before it, so the gesture is seen whole. Never a close (it cuts the arm off) and never on somebody else.
- 1 or 2 framings for most lines; 3 only for a long line.
- Never the same shot and angle twice in a row, within a scene or from one scene to the next.
- Whoever speaks is on screen while they speak: a two or a wide when others are on stage with them, a medium when they are alone.
- Close-ups are rare: at most ONE in a scene, only at the payoff (or a big turn), on the face that REACTS, and never two scenes running. All close-ups and inserts together are under a fifth of the reel.
- About 4 framings in 5 are at eye level; low or high only for power or defeat.
- When the line is about a piece, show it with an insert, then the people.
- "two" only when two or more people are on stage. Never frame someone who is not on stage.

MOVES AND CUTS (optional, use them sparingly: a still frame is the default):
- A framing may carry "move": ${MOVE_GUIDE}. <id> is somebody on stage. At most one framing in two moves; never the same move to open two scenes in a row.
- A scene may carry "transition", the way INTO it from the scene before: ${TRANSITION_GUIDE}. Leave it out for a plain cut; at most one scene in three has one.

Example scenes:
1. NEW PLACE | on stage: rafi | speaker: narrator | hook | about: bed | pieces: bed, door
2. on stage: rafi, ma | speaker: ma | turn, angry | event: enter | pieces: bed, door
3. on stage: rafi, ma | speaker: rafi | payoff, happy | pieces: bed, door
Example answer: {"shots":[{"n":1,"camera":[{"at":0,"shot":"wide"},{"at":0.45,"shot":"medium","on":"rafi"}]},{"n":2,"camera":[{"at":0,"shot":"insert","on":"door"},{"at":0.3,"shot":"two","on":"ma","angle":"low"}]},{"n":3,"camera":[{"at":0,"shot":"two","on":"rafi"},{"at":0.65,"shot":"close","on":"ma"}]}]}

Return ONLY JSON: { "shots": [ ... ] }`;
}

export const CameraSchema = z.object({ shots: arr(z.object({ n: num, transition: str(24), camera: arr(z.object({ at: num, shot: str(10), on: str(24), angle: str(6), move: str(28) }), 4) }), 20) });
export type CameraRaw = z.infer<typeof CameraSchema>;

/**
 * The camera, safe to merge: one list per scene (the code's own where the model gave none), framings that
 * exist, a wide to open every new place, and never the same framing twice in a row across a cut.
 */
export function repairCamera(raw: CameraRaw["shots"], ctx: CameraContext): Framing[][] {
  const own = codeCamera(ctx);
  const numbered = raw.length > 0 && raw.every((s) => s.n !== undefined) && new Set(raw.map((s) => Math.round(s.n!))).size === raw.length;
  const lists = ctx.map((c, i) => {
    const given = (numbered ? raw.find((x) => Math.round(x.n!) === i + 1) : raw[i])?.camera ?? [];
    let list: Framing[] = given.filter((f) => (SHOTS as readonly string[]).includes((f.shot ?? "").toLowerCase())).map((f) => {
      const shot = pick(SHOTS, f.shot, "medium");
      const on = (f.on ?? "").toLowerCase() || undefined;
      return { at: Math.max(0, Math.min(0.9, f.at ?? 0)), shot, ...(on && shot !== "wide" ? { on } : {}), angle: pick(ANGLES, f.angle, "eye") };
    }).sort((x, y) => x.at - y.at).slice(0, 3);
    if (!list.length) list = own[i].map((f) => ({ ...f }));
    list[0].at = 0;
    // a new place is understood before anybody is looked at
    if (c.newPlace && list[0].shot !== "wide") list = [{ at: 0, shot: "wide" } as Framing, ...list.map((f, n) => ({ ...f, at: Math.max(n === 0 ? 0.35 : 0.5, f.at) }))].slice(0, 3);
    // Phase 2: a crowd seen for the first time, or a ride, is shown whole before anybody is looked at; people in water
    // are never framed so close that the water line is out of the picture
    const fresh = (c.crowd && !ctx[i - 1]?.crowd) || (!!c.ride && ctx[i - 1]?.ride !== c.ride);
    if (fresh && !c.newPlace && list[0].shot !== "wide") list = [{ at: 0, shot: "wide" } as Framing, ...list.map((f, n) => ({ ...f, at: Math.max(n === 0 ? 0.35 : 0.5, f.at) }))].slice(0, 3);
    if (c.water) for (const f of list) if (f.shot === "close") f.shot = "medium";
    // Phase 4: a place changing (a collapse, a growth, the day passing) is seen whole; a followed chase is one framing
    // the engine moves itself (on the one followed, never a close that would lose them); a replay or a first-person
    // shot is drawn by the edit layer or the hands, so its framing hardly matters: one plain framing
    if (c.happening) list = [{ at: 0, shot: "wide" } as Framing, ...list.filter((f) => f.shot !== "wide" && f.shot !== "insert").slice(0, 1).map((f) => ({ ...f, at: Math.max(0.7, f.at) }))];
    if (c.follow) { const onStage = c.onStage.includes(c.follow); list = [onStage ? { at: 0, shot: "medium", on: c.follow, angle: "eye" } as Framing : { at: 0, shot: "wide" } as Framing]; }
    if (c.replay || c.fp) list = [list[0]];
    // on a ride the set's pieces stay home (the vehicle is drawn by the ride itself): an insert becomes the rider
    if (c.ride) for (const f of list) if (f.shot === "insert") { const who = c.say && c.onStage.includes(c.say) ? c.say : c.onStage[0]; if (who) { f.shot = "medium"; f.on = who; } else { f.shot = "wide"; delete f.on; } }
    return list;
  });
  return grammar(lists, ctx);
}

/** how long each framing of a scene holds (shares of the scene) */
const spans = (l: Framing[]) => l.map((f, k) => Math.max(0, (l[k + 1]?.at ?? 1) - f.at));
/** the share of a reel (scenes weighed alike) spent in close-ups and inserts */
export function tightShare(cam: Framing[][]): number {
  let tot = 0, tight = 0;
  for (const l of cam) spans(l).forEach((d, k) => { tot += d; if (l[k].shot === "close" || l[k].shot === "insert") tight += d; });
  return tot ? tight / tot : 0;
}
/** the most of a reel that close-ups and inserts may take */
export const TIGHT_BUDGET = 0.18;

/**
 * The framing grammar over the whole reel, after each scene is repaired on its own: the picture is tall and
 * narrow, so the camera stays out and only goes in for a reason.
 *  - a ride frames the whole vehicle: never a close or an insert, and everybody on it together;
 *  - a close only on a reaction (turn or payoff, or the shot as written asks for one), one a scene, never two
 *    running; close-ups and inserts together within TIGHT_BUDGET of the reel (the least needed go first);
 *  - an opening wide is held at least a third of the scene; a wide or a two at least every third scene;
 *  - a framing nobody could tell from the one before it is changed by loosening it (close to medium, medium to a
 *    two or a wide), never by going in;
 *  - whoever speaks stays on screen while they speak: a medium or close on a listener during the line becomes a two;
 *  - mostly eye level: low and high are kept for the few moments that earn them.
 */
function grammar(lists: Framing[][], ctx: CameraContext): Framing[][] {
  const speakerOf = (c: CameraContext[number]) => (c.say && c.onStage.includes(c.say) ? c.say : c.onStage[0]);
  const together = (c: CameraContext[number], f: Framing) => { if (c.onStage.length >= 2) { f.shot = "two"; f.on = f.on && c.onStage.includes(f.on) ? f.on : speakerOf(c); } else if (c.onStage.length) { f.shot = "medium"; f.on = c.onStage[0]; } else { f.shot = "wide"; delete f.on; } };
  const asked = (c: CameraContext[number]) => /close|extreme/i.test(c.seen ?? "");
  lists.forEach((list, i) => {
    const c = ctx[i];
    // a ride: the vehicle whole
    if (c.ride) for (const f of list) if (f.shot === "close" || f.shot === "insert" || (f.shot === "medium" && c.onStage.length >= 2)) together(c, f);
    // a close only where a face reacts, and one a scene
    let closes = 0;
    for (const f of list) {
      if (f.shot !== "close") continue;
      if ((c.beat !== "turn" && c.beat !== "payoff" && !asked(c)) || ++closes > 1 || c.fight) { f.shot = "medium"; }
    }
    // an opening wide is held long enough to be read
    if (list[0].shot === "wide" && list[1] && list[1].at < 0.35 && (c.newPlace || i === 0)) list[1].at = 0.35;
  });
  // never two closes running (within a scene or across a cut)
  let prevClose = false;
  for (const list of lists) for (const f of list) { if (f.shot === "close" && prevClose) f.shot = "medium"; prevClose = f.shot === "close"; }
  // the budget: the close-ups and inserts least needed are loosened first (a close away from the payoff, then a
  // later insert), until the reel is within it
  const rank = (i: number, f: Framing) => (f.shot === "close" ? (ctx[i].beat === "payoff" ? 3 : asked(ctx[i]) ? 2 : 1) : f.shot === "insert" ? (ctx[i].inserts.includes(ctx[i].focus) && f.on === ctx[i].focus ? 4 : 2) : 9);
  for (let guard = 0; guard < 40 && tightShare(lists) > TIGHT_BUDGET + 1e-9; guard++) {
    let best: { i: number; k: number; r: number; d: number } | null = null;
    lists.forEach((l, i) => spans(l).forEach((d, k) => { const r = rank(i, l[k]); if (r < 9 && (!best || r < best.r || (r === best.r && d > best.d))) best = { i, k, r, d }; }));
    if (!best) break;
    const { i, k } = best as { i: number; k: number }, f = lists[i][k], c = ctx[i];
    if (f.shot === "close") f.shot = "medium";
    else if (c.onStage.length) together(c, f);
    else { f.shot = "wide"; delete f.on; }
  }
  // out to a wide or a two at least every third scene
  let since = 0;
  lists.forEach((list, i) => {
    const c = ctx[i];
    if (list.some((f) => f.shot === "wide" || (f.shot === "two" && c.onStage.length >= 2))) { since = 0; return; }
    if (since >= 2) { const f = list[0]; if (c.onStage.length >= 2) together(c, f); else { f.shot = "wide"; delete f.on; } since = 0; return; }
    since++;
  });
  // whoever speaks is on screen while they speak: a medium or a close on somebody else during the line (it runs
  // nearly the whole scene) takes the speaker in too, as a two, so the bubble's tail points at somebody
  lists.forEach((list, i) => {
    const c = ctx[i];
    if (!c.say || !c.onStage.includes(c.say) || c.onStage.length < 2) return;
    for (const f of list) if ((f.shot === "medium" || f.shot === "close") && f.on && f.on !== c.say && f.at < 0.85) { f.shot = "two"; f.on = c.say; }
  });
  // within a scene, a framing that became the same as the one before it is dropped (the earlier one holds on)
  const same = (x: Framing, y: Framing) => x.shot === y.shot && (x.shot === "wide" || x.shot === "two" || (x.on ?? "") === (y.on ?? "")) && (x.angle ?? "eye") === (y.angle ?? "eye");
  lists.forEach((list, i) => { lists[i] = list.filter((f, k) => k === 0 || !same(f, list[k - 1])); });
  // a framing nobody could tell from the one before it is loosened
  let prev: Framing | undefined;
  lists.forEach((list, i) => {
    const c = ctx[i], first = list[0];
    if (prev && first.shot === prev.shot && (first.on ?? "") === (prev.on ?? "") && (first.angle ?? "eye") === (prev.angle ?? "eye")) {
      if (first.shot === "close") first.shot = "medium";
      else if (first.shot === "medium") { if (c.onStage.length >= 2) together(c, first); else { first.shot = "wide"; delete first.on; } }
      else if (first.shot === "two") { first.shot = "wide"; delete first.on; }
      else if (first.shot === "wide" && c.onStage.length) together(c, first);
      else if (first.shot === "insert") first.angle = first.angle === "high" ? "eye" : "high";
    }
    prev = list[list.length - 1];
  });
  // mostly eye level: low and high are kept for the few moments that earn them
  let odd = 0, total = 0;
  for (const list of lists) for (const f of list) { total++; if (f.angle === "low" || f.angle === "high") { odd++; if (odd > Math.max(2, total / 4)) { f.angle = "eye"; odd--; } } }
  return lists;
}

/** a framing with its camera move (kit.ts), as the stage validator reads it */
export type MovingFraming = Framing & { move?: string };
export type Shooting = { camera: MovingFraming[][]; transitions: (string | undefined)[]; source: Source; kit: { moves: "ai" | "code"; cuts: "ai" | "code" } };

/** the Cameraman's move words lined up with the framings that were kept (a repaired list may add a wide or reorder) */
function movesOf(raw: CameraRaw["shots"], ctx: CameraContext, camera: Framing[][]): (string | undefined)[][] {
  const numbered = raw.length > 0 && raw.every((s) => s.n !== undefined) && new Set(raw.map((s) => Math.round(s.n!))).size === raw.length;
  return camera.map((list, i) => {
    const given = [...((numbered ? raw.find((x) => Math.round(x.n!) === i + 1) : raw[i])?.camera ?? [])];
    return list.map((f) => {
      const k = given.findIndex((g) => pick(SHOTS, g.shot, "medium") === f.shot && ((g.on ?? "").toLowerCase() || undefined) === (f.shot === "wide" ? undefined : f.on));
      if (k < 0) return undefined;
      const [g] = given.splice(k, 1);
      return g.move;
    });
  });
}
function transitionsOf(raw: CameraRaw["shots"], n: number): (string | undefined)[] {
  const numbered = raw.length > 0 && raw.every((s) => s.n !== undefined) && new Set(raw.map((s) => Math.round(s.n!))).size === raw.length;
  return Array.from({ length: n }, (_, i) => (numbered ? raw.find((x) => Math.round(x.n!) === i + 1) : raw[i])?.transition);
}

/** Moves and transitions for framings nobody asked a model about (the code's camera): kit.ts by rule. */
export function cameraKit(ctx: CameraContext, camera: Framing[][], style: CamStyle): Pick<Shooting, "camera" | "transitions" | "kit"> {
  const m = directMoves(ctx, camera, null, style), t = directTransitions(ctx, null, style);
  return { camera: m.camera, transitions: t.list, kit: { moves: m.source, cuts: t.source } };
}

/** the scenes as the Cameraman reads them, one a line */
const sceneLines = (ctx: CameraContext): string => ctx.map((c, i) => `${i + 1}. ${c.newPlace ? "NEW PLACE | " : ""}${c.crowd ? "CROWD | " : ""}${c.ride ? `RIDE: ${c.ride} | ` : ""}${c.water ? "IN WATER | " : ""}${c.follow ? `FOLLOW ${c.follow} | ` : ""}${c.happening ? `PLACE EVENT: ${c.happening} | ` : ""}${c.replay ? "REPLAY | " : ""}${c.fp ? "FIRST PERSON | " : ""}${c.fight ? `FIGHT: ${c.fight.join(" vs ")} (keep both whole: two or wide) | ` : ""}${c.creature ? `CREATURE: ${c.creature} | ` : ""}${c.flock ? "FLOCK OR HERD (show it wide once) | " : ""}on stage: ${c.onStage.join(", ") || "nobody"} | speaker: ${c.say ?? "narrator"} | ${c.beat}, ${c.emotion}${c.event !== "none" ? ` | event: ${c.event}` : ""}${c.focus ? ` | about: ${c.focus}` : ""}${c.action ? ` | KEY ACTION: ${c.action}` : ""} | pieces: ${c.inserts.join(", ") || "none"} | "${c.line.slice(0, 90)}"${c.seen ? ` | THE SHOT AS WRITTEN (follow its framing words: close-up, wide, extreme close-up, cut to): ${c.seen.slice(0, 300)}` : ""}`).join("\n");

// ───────────── a new reel: the Cameraman only wishes ─────────────
const SEEING = ["hook", "place", "talk", "listen", "deed", "contact", "thing", "ride", "crowd", "turn", "result", "look", "scale", "close-out"] as const, FEEL = ["small", "strong", "secret", "close", "lonely", "fast"] as const;
export const WishSchema = z.object({ wishes: arr(z.object({ n: num, seeing: str(12), who: str(24), feel: str(10) }), 40) });
export function wishSystem(): string {
  return `${STAFF.camera.opening}
The actors are already blocked, and the style's own director chooses every camera position and every cut. You only tell him what you would love the viewer to SEE or FEEL in a scene.
You do NOT decide: camera positions, sizes, times, where anybody stands, what they do, the set.

"wishes": at most two per scene, and none where the scene speaks for itself (a wish in about every second scene): { n, seeing, who, feel }.
- n: the scene's number.
- seeing: what matters most to see: talk (who speaks) | listen (the face that hears it) | deed (what somebody does) | contact (two people touch, or a blow) | thing (an object) | look (what somebody looks at) | turn (the moment everything changes) | result (what it led to) | scale (how big or how many) | place | crowd | ride | hook (scene 1) | close-out (the last scene).
- who: the id of somebody ON STAGE in that scene.
- feel (leave it out when it is plain): small (helpless, caught) | strong (power, menace, pride) | secret (somebody hides or watches) | close (very near to them) | lonely | fast.
Rules: "close" at most three times in the reel, for a face that reacts. Never wish for anybody who is not on stage. Do not give two scenes in a row the same feel.

Example answer: {"wishes":[{"n":1,"seeing":"hook","who":"rafi","feel":"lonely"},{"n":3,"seeing":"listen","who":"ma","feel":"close"}]}

Return ONLY JSON: { "wishes": [ ... ] }`;
}
/** the wishes that can be granted: a scene there is, somebody who is on stage in it, at most two a scene and three close ones a reel; null when nothing can be used */
export function repairWishes(raw: z.infer<typeof WishSchema>["wishes"], ctx: CameraContext): Wish[] | null {
  const out: Wish[] = []; let close = 0;
  for (const w of raw) {
    const n = Math.round(w.n ?? 0), c = ctx[n - 1], seeing = SEEING.find((x) => x === w.seeing?.toLowerCase()), who = w.who ? c?.onStage.find((x) => x.toLowerCase() === w.who!.toLowerCase()) : undefined, feel = FEEL.find((x) => x === w.feel?.toLowerCase());
    if (!c || !seeing || w.who && !who || out.filter((x) => x.n === n).length > 1 || seeing === "ride" && !c.ride || feel === "close" && ++close > 3) continue;
    out.push({ n, seeing, ...(who ? { who } : {}), ...(feel ? { feel } : {}) });
  }
  return out.length ? out : null;
}
/** What the Cameraman would love to see. No answer is no wish: the director films the reel all the same. */
export async function wishReel(call: Caller | null, ctx: CameraContext, story: string, deadline?: number, style: CamStyle = { register: "comic", preset: "comic" }): Promise<{ wishes: Wish[]; source: Source }> {
  const { value, source } = await ask<z.infer<typeof WishSchema>, Wish[]>(call, "camera", {
    system: wishSystem(), user: `Story: ${story}\nThe reel's tone: ${style.preset} (${style.register}).\nThe scenes (${ctx.length}):\n${sceneLines(ctx)}\n\nWhat should be seen and felt? Return the JSON now.`, schema: WishSchema,
    repair: (raw) => repairWishes(raw.wishes, ctx), fallback: () => [],
    maxTokens: 1200, temperature: STAFF.camera.temperature, timeoutMs: STAFF.camera.timeoutMs, deadline, label: "cameraman",
  });
  return { wishes: value, source };
}

export async function shootReel(call: Caller | null, ctx: CameraContext, story: string, deadline?: number, style: CamStyle = { register: "comic", preset: "comic" }): Promise<Shooting> {
  const scenes = sceneLines(ctx);
  let kept: CameraRaw["shots"] = [];
  // the format's shot grammar (sizes, moves, transitions, what it never does), for a reel that is not a plain story
  const grammar = formatCameraLines(readFormatId(style.format), "en");
  const { value, source } = await ask(call, "camera", {
    system: cameraSystem(), user: `Story: ${story}\nThe reel's tone: ${style.preset} (${style.register}).${grammar ? `\nThe reel's format and its shot grammar (frame within it):\n${grammar}` : ""}\nThe scenes (${ctx.length}, so ${ctx.length} shots):\n${scenes}\n\nFrame them. Return the JSON now.`, schema: CameraSchema,
    repair: (raw) => { if (!raw.shots.some((s) => s.camera.length)) return null; kept = raw.shots; return repairCamera(raw.shots, ctx); },
    fallback: () => { kept = []; return repairCamera([], ctx); },
    maxTokens: STAFF.camera.maxTokens, temperature: STAFF.camera.temperature, timeoutMs: STAFF.camera.timeoutMs, deadline, label: "cameraman",
  });
  // the moves and cuts the Cameraman wrote, put right by the variety rules; none written: the code's own
  const m = directMoves(ctx, value, kept.length ? movesOf(kept, ctx, value) : null, style);
  const t = directTransitions(ctx, kept.length ? transitionsOf(kept, ctx.length) : null, style);
  return { camera: m.camera, transitions: t.list, source, kit: { moves: m.source, cuts: t.source } };
}
