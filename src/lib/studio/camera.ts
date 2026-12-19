import { z } from "zod";
import { formatCameraLines } from "./kit5";
import { readFormatId } from "../formats";
import type { Staging } from "../../remotion/stage/types";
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
 * The camera by rule, for when nobody could be asked: open each new place wide, then go in on whoever speaks;
 * an insert when the line is about a piece; a two-shot for the turn; a close on the face for the payoff.
 */
export function codeCamera(ctx: CameraContext): Framing[][] {
  return ctx.map((c, i) => {
    const main = c.say && c.onStage.includes(c.say) ? c.say : c.onStage.includes(c.focus) ? c.focus : c.onStage[0];
    const other = c.onStage.find((w) => w !== main);
    const piece = c.inserts.includes(c.focus) ? c.focus : undefined;
    const angle: Framing["angle"] = c.emotion === "angry" || c.emotion === "stern" ? "low" : c.emotion === "sad" ? "high" : "eye";
    // nobody on stage (an explainer): the place, then what the line is about, never the same way twice running
    if (!main) { const show = piece ?? c.inserts[i % Math.max(1, c.inserts.length)]; return !show ? [{ at: 0, shot: "wide" }] : c.newPlace || i % 3 === 0 ? [{ at: 0, shot: "wide" }, { at: 0.45, shot: "insert", on: show }] : i % 3 === 1 ? [{ at: 0, shot: "insert", on: show }] : [{ at: 0, shot: "insert", on: show }, { at: 0.5, shot: "wide" }]; }
    // a fight: both fighters whole in a two-shot, then wide for the end of it (never a close-up that loses a body)
    if (c.fight && c.fight.length >= 2) return [{ at: 0, shot: "two", on: c.fight[0] }, { at: 0.7, shot: "wide" }];
    // a flock or a herd crossing is seen wide first
    if (c.flock && c.newPlace) return [{ at: 0, shot: "wide" }, { at: 0.55, shot: "medium", on: main }];
    if (c.newPlace) return [{ at: 0, shot: "wide" }, { at: 0.4, shot: "medium", on: main }];
    if (piece) return [{ at: 0, shot: "insert", on: piece }, { at: 0.35, shot: "medium", on: main }];
    if (c.beat === "payoff") return [{ at: 0, shot: other ? "two" : "medium", on: main }, { at: 0.55, shot: "close", on: other && c.say === main ? other : main }];
    if (c.beat === "turn") return [{ at: 0, shot: "medium", on: main, angle }, ...(other ? [{ at: 0.6, shot: "close" as const, on: other }] : [{ at: 0.6, shot: "close" as const, on: main }])];
    return i % 2 ? [{ at: 0, shot: "medium", on: main, angle: angle === "eye" && other ? "side" : angle }] : [{ at: 0, shot: other ? "two" : "close", on: main }, { at: 0.5, shot: "medium", on: main }];
  });
}

export function cameraSystem(): string {
  return `${STAFF.camera.opening}
The actors are already blocked. You choose how each scene is framed, so the viewer always looks at the right thing: the place, the speaker, the reaction, the prop.
You do NOT decide: where anybody stands, what they do, the set.

"shots": exactly one per scene, in order: { n, camera: [ 1 to 3 framings { at, shot, on, angle } ] }.
- at: when in the scene the framing starts, 0 to 1. The first is at 0.
- shot: wide (the whole place) | medium (one person, waist up) | close (one face) | two (both people) | insert (a set piece).
- on: the id of a person ON STAGE in that scene (medium, close), or a piece id (insert). Not needed for wide and two.
- angle: eye | low (looking up: power, menace, pride) | high (looking down: small, caught, defeated) | side (a profile, for a face-off).

RULES
- Scene 1 and every scene marked NEW PLACE open on a wide, then go in.
- A scene marked CROWD shows the gathering wide the first time it appears; a RIDE scene opens wide on the vehicle moving through the world (or inside it), then goes in; IN WATER keeps people at least medium so the water line is seen.
- FOLLOW <id>: the engine follows them through the chase: one framing, medium on them (or wide). PLACE EVENT (a collapse, a growth, the day passing): open wide so it is seen whole. REPLAY or FIRST PERSON: one framing; the engine draws it.
- KEY ACTION (who does what, and when): at that moment the camera is a medium on that person, starting just before it, so the gesture is seen whole. Never a close (it cuts the arm off) and never on somebody else.
- 2 or 3 framings for most lines; 1 for a very short line.
- Never the same shot and angle twice in a row, within a scene or from one scene to the next.
- Whoever speaks is on screen while they speak (medium or close on them, or a two).
- At the punch (beat turn or payoff), end on a close of the face that REACTS.
- About 4 framings in 5 are at eye level; low or high only for power or defeat.
- When the line is about a piece, show it with an insert, then the person.
- "two" only when two people are on stage. Never frame someone who is not on stage.

MOVES AND CUTS (optional, use them sparingly: a still frame is the default):
- A framing may carry "move": ${MOVE_GUIDE}. <id> is somebody on stage. At most one framing in two moves; never the same move to open two scenes in a row.
- A scene may carry "transition", the way INTO it from the scene before: ${TRANSITION_GUIDE}. Leave it out for a plain cut; at most one scene in three has one.

Example scenes:
1. NEW PLACE | on stage: rafi | speaker: narrator | hook | about: bed | pieces: bed, door
2. on stage: rafi, ma | speaker: ma | turn, angry | event: enter | pieces: bed, door
Example answer: {"shots":[{"n":1,"camera":[{"at":0,"shot":"wide"},{"at":0.45,"shot":"medium","on":"rafi"}]},{"n":2,"camera":[{"at":0,"shot":"insert","on":"door"},{"at":0.25,"shot":"medium","on":"ma","angle":"low"},{"at":0.7,"shot":"close","on":"rafi","angle":"high"}]}]}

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
  let prev: Framing | undefined;
  let odd = 0, total = 0;
  return ctx.map((c, i) => {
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
    // a framing nobody could tell from the one before it is changed
    const first = list[0];
    if (prev && first.shot === prev.shot && (first.on ?? "") === (prev.on ?? "") && (first.angle ?? "eye") === (prev.angle ?? "eye")) {
      if (first.shot === "medium") first.shot = "close";
      else if (first.shot === "close") first.shot = "medium";
      else if (first.shot === "wide" && c.onStage.length) { first.shot = c.onStage.length > 1 ? "two" : "medium"; if (first.shot === "medium") first.on = c.say && c.onStage.includes(c.say) ? c.say : c.onStage[0]; }
      else if (first.shot === "two") first.angle = first.angle === "side" ? "eye" : "side";
    }
    // mostly eye level: low and high are kept for the few moments that earn them
    for (const f of list) { total++; if (f.angle === "low" || f.angle === "high") { odd++; if (odd > Math.max(2, total / 4)) { f.angle = "eye"; odd--; } } }
    prev = list[list.length - 1];
    return list;
  });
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

export async function shootReel(call: Caller | null, ctx: CameraContext, story: string, deadline?: number, style: CamStyle = { register: "comic", preset: "comic" }): Promise<Shooting> {
  const scenes = ctx.map((c, i) => `${i + 1}. ${c.newPlace ? "NEW PLACE | " : ""}${c.crowd ? "CROWD | " : ""}${c.ride ? `RIDE: ${c.ride} | ` : ""}${c.water ? "IN WATER | " : ""}${c.follow ? `FOLLOW ${c.follow} | ` : ""}${c.happening ? `PLACE EVENT: ${c.happening} | ` : ""}${c.replay ? "REPLAY | " : ""}${c.fp ? "FIRST PERSON | " : ""}${c.fight ? `FIGHT: ${c.fight.join(" vs ")} (keep both whole: two or wide) | ` : ""}${c.creature ? `CREATURE: ${c.creature} | ` : ""}${c.flock ? "FLOCK OR HERD (show it wide once) | " : ""}on stage: ${c.onStage.join(", ") || "nobody"} | speaker: ${c.say ?? "narrator"} | ${c.beat}, ${c.emotion}${c.event !== "none" ? ` | event: ${c.event}` : ""}${c.focus ? ` | about: ${c.focus}` : ""}${c.action ? ` | KEY ACTION: ${c.action}` : ""} | pieces: ${c.inserts.join(", ") || "none"} | "${c.line.slice(0, 90)}"${c.seen ? ` | THE SHOT AS WRITTEN (follow its framing words: close-up, wide, extreme close-up, cut to): ${c.seen.slice(0, 300)}` : ""}`).join("\n");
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
