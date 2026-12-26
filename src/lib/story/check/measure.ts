/**
 * What the finished film shows (STORY 7): the timeline is played with the very code the stage draws from (shotframe.ts) and
 * every body, thing, deed, piece of world and fault is written down with its second and its place in the picture. It reads
 * the staging and the played frames, never the script's words and never the record; compare.ts holds it against that. The
 * bench has a copy of its own (scripts/fixtures/story/measure.ts) on purpose: what judges us must not change with us.
 */
import { computeTimelineMeta } from "../../../remotion/meta";
import { planEdits, sourceFrame } from "../../../remotion/edit/plan";
import { project } from "../../../remotion/stage/camera3";
import { standDepth, WALL_D, pieceDepth } from "../../../remotion/stage/lensframe";
import { roomAt, METRE, fromMetres } from "../../../remotion/stage/room";
import { shotFrame, stood as standing } from "../../../remotion/stage/shotframe";
import { playedDeeds, playedLook } from "../../../remotion/sports/seen";
import { pathAt, worldIn } from "../../../remotion/world";
import { machineOf } from "../../../remotion/world/kits";
import "../../../remotion/stage/styles/index";
import "../../studio/core";
import { highest } from "../../../remotion/stage/high";
import { carriedOut, depthIn, freeOf, patchesOf } from "./cover";
import type { Do, Fault, Look, Pose, Rel, Seen, SeenBody, SeenDeed, SeenPic, World } from "../types";
import { cornersOf } from "../../../remotion/world/kits/stage";
import type { MachineNow } from "../../../remotion/world/assembly";

/** does the line of sight from the eye to this point go through the box (its corners as `cornersOf` gives them) */
function walled(c: readonly (readonly number[])[], eye: readonly number[], to: readonly number[]): boolean {
  const ax = [4, 2, 1].map((n) => [0, 1, 2].map((j) => c[n][j] - c[0][j])), long = ax.map((a) => a[0] ** 2 + a[1] ** 2 + a[2] ** 2);
  for (let n = 1; n <= 40; n++) { const u = 0.3 + (0.7 * n) / 40, d = [0, 1, 2].map((j) => eye[j] + (to[j] - eye[j]) * u - c[0][j]); if (ax.every((a, m) => { const v = (a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / Math.max(1e-6, long[m]); return v > 0.08 && v < 0.92; })) return true; }
  return false;
}

// the played frame is read as it comes: what a style adds to it is its own
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
const W = 1080, H = 1920;
/** the roof or ledge that is under somebody's feet at this height */
const deckAt = (w: Any, x: number, y: number): string | undefined => (y < 0.8 ? undefined : (w.surfaces ?? []).find((q: Any) => q.kind === "flat" && q.id !== "ground" && x > q.from[0] - 0.3 && x < q.to[0] + 0.3 && Math.abs(q.from[1] - y) < 0.7)?.id);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
/** poses by the name of the act */
const ACT_DO: [RegExp, Do][] = [[/point|fingerUp/, "point"], [/wave/, "wave"], [/laugh/, "laugh"], [/cry/, "cry"], [/drink/, "drink"], [/eat/, "eat"], [/read/, "read"], [/phone/, "play"], [/throw/, "throw"], [/kick/, "kick"], [/swing/, "hit"], [/hide/, "hide"], [/cheer|clap/, "shout"], [/startled/, "shout"], [/sleep/, "lie"], [/give/, "give"], [/dance/, "dance"], [/hug/, "hug"], [/write/, "write"], [/run/, "run"], [/beg/, "reach"], [/holdUp/, "hold"], [/facepalm/, "touch"]];
/** a frame with no camera: the stage in its own px */
const onStage = (s: ReturnType<typeof standing>): Any => ({ ...s, camActors: s.pl.actors, toScreen: (p: { x: number; y: number }) => p, faceOf: (a: Any) => ({ who: a.who, x: a.x + (a.at?.head?.x ?? 0), y: a.y + (a.at?.head?.y ?? -500), r: 60 }) });
const lowSoon = (w: Any, s: Any, sec: number): boolean => { const p = s.turn?.pitch, tips = (Array.isArray(p) ? p : [{ t: s.t, v: p ?? 0 }]).some((k: Any) => Math.abs(k.v ?? 0) > 45); return tips || (w.supports ?? []).some((x: Any) => x.who === s.who && x !== s && x.t >= s.t && x.t <= s.t + 1.5 / sec && /^(?:back|belly|knees|seat|hands|hands\+feet)$/.test(x.by)); };
const STEP_DO: Record<string, Do> = { reach: "reach", grip: "hold", move: "put", turn: "turn", press: "touch", release: "put", lean: "bend", kneel: "kneel", climb: "climb", look: "look", hold: "hold", wipe: "wipe", pull: "pull", push: "push", tear: "open", open: "open", close: "close", jump: "jump" };
const ACTION_DO: Record<string, Do> = { kick: "kick", throw: "throw", give: "give", drop: "drop", hit: "hit", fall: "fall", lift: "lift" };
const BIND_DO: Record<string, Do> = { carry_person: "carry", carry: "carry", tug: "pull", push: "push", pull: "pull", hold: "hold", lift: "lift", ride: "ride", lead: "pull", lean: "stand" };
const WEATHER: Record<string, World[]> = { rain: ["rain"], storm: ["storm", "rain", "wind"], snow: ["snow"], fog: ["fog"], wind: ["wind"], dust: ["wind"], leaves: ["wind"] };

/** Two versions of a scene of which only the camera differs: is the set-up at this moment, and the one it glides from, the same in both? */
function sameCam(was: Any, now: Any): ((u: number) => boolean) | null {
  if (!was?.cam || !now?.cam || Object.keys({ ...was, ...now }).some((k) => k !== "cam" && was[k] !== now[k])) return null;
  const at = (cam: Any[], u: number) => cam.findLastIndex((k) => k.t <= u + 1e-9);
  return (u) => { const a = at(was.cam, u), b = at(now.cam, u); return a >= 0 && b >= 0 && was.cam[a] === now.cam[b] && was.cam[a + 1]?.t === now.cam[b + 1]?.t && (now.cam[b].cut || was.cam[a - 1] === now.cam[b - 1]); };
}
/** `again`: only these scenes are looked at anew, the rest is as it was seen before; `from`: the timeline that was seen then, and of a scene in which only the camera is another one the set-ups that stayed are not solved again */
export function measure(t: Any, PER_SEC = 4, again?: { was: Seen; only: ReadonlySet<number>; from?: Any }, /** before there is a camera: the stage itself is looked at, everybody whole */ bare = false): Seen {
  const meta = computeTimelineMeta(t, null), fps: number = meta.fps, frames: number[] = meta.sceneFrames, shots: Any[] = t.staging?.shots ?? [], sets: Any[] = t.staging?.sets ?? [];
  const nameOf = new Map<string, string>([...(t.characters ?? []).map((c: Any) => [c.id, c.name]), ...(t.things ?? []).map((x: Any) => [x.id, x.what ?? x.id])] as [string, string][]), people = new Set((t.characters ?? []).map((c: Any) => c.id));
  const looks: Look[] = [], deeds: SeenDeed[] = [], faults: Fault[] = [], lines: Seen["lines"] = []; let from = 0;
  const lastLays = new Map<string, { at: string; set: number }>(), edits: Any[] = planEdits(t, frames, fps).shots ?? [], starts = frames.map((_, i) => frames.slice(0, i).reduce((a, b) => a + b, 0));

  const solid = /^(?:clay|retro3d)$/.test(t.template), things = new Map<string, Any>((t.things ?? []).map((x: Any) => [x.id, x]));
  t.scenes.forEach((sc: Any, i: number) => {
    if (again && !again.only.has(i)) { const a = from / fps, b = (from + frames[i]) / fps; looks.push(...again.was.looks.filter((l) => l.scene === i)); deeds.push(...again.was.deeds.filter((d) => d.a >= a - 1e-6 && d.a < b - 1e-6)); lines.push(...again.was.lines.filter((l) => l.a >= a - 1e-6 && l.a < b - 1e-6)); for (const l of shots[i]?.lays ?? []) if (l.at) lastLays.set(l.thing, { at: l.wall && l.at.startsWith("@") ? "wall" : l.at, set: shots[i].set ?? 0 }); else lastLays.delete(l.thing); from += frames[i]; return; }
    // (a scene that repeats another one shows THAT one's picture, held or run again, whatever its own staging says)
    const edit: Any = edits[i] && edits[i].kind !== "branch" ? edits[i] : null, held = edit?.mode === "freeze";
    const dur = frames[i], sec = dur / fps, t0 = from / fps, shot = edit ? edit.tl.staging?.shots?.[edit.src] ?? {} : shots[i] ?? {}, set = sets[shot.set ?? 0] ?? {}, w = worldIn(shot) ?? {}, indoor = set.place === "room" && !shot.travel;
    const at = (u: number) => t0 + u * sec, pieceName = (id: string): string => { const p = (set.pieces ?? []).find((q: Any) => q.id === id); return p ? [p.id, p.kind, p.label, p.thing, p.thing && nameOf.get(p.thing), p.build?.name].filter(Boolean).join(" ") : `${id} ${nameOf.get(id) ?? ""}`.trim(); };
    const spotOf = (s: string): { rel?: Rel; of?: string } => { if (!s.includes(".")) return s.startsWith("@") || !s ? {} : { of: pieceName(s), rel: "on" }; const [id, spot] = [s.slice(0, s.indexOf(".")), s.slice(s.indexOf(".") + 1)]; return { of: pieceName(id), rel: /under/.test(spot) ? "under" : /behind|hide|rear/.test(spot) ? "behind" : /front|before/.test(spot) ? "before" : /^in|inside|outside/.test(spot) ? "in" : /side|left|right|by/.test(spot) ? "beside" : "on" }; };

    // ── what is done, as the staging has it ──
    const add = (who: string | undefined, d: Do, a: number, b: number, src: string, o: Partial<SeenDeed> = {}) => { if (who && !held) deeds.push({ who, name: pieceName(who), do: d, a: at(a), b: at(Math.max(b, a)), from: src, ...o }); };
    for (const s of shot.steps ?? []) { const [to, spot] = String(s.target ?? "").split("."); add(s.who, STEP_DO[s.do] ?? "other", s.t, s.t + (s.d ?? 0.1), `step ${s.do}`, { ...(to ? { to: `${pieceName(to)}${spot ? ` ${spot}` : ""}` } : {}), ...(s.with ? { with: pieceName(s.with) } : {}), part: s.part ?? "hand" }); }
    for (const x of shot.actions ?? []) { add(x.who ?? x.to, ACTION_DO[x.kind] ?? "other", x.t, x.t + 0.6 / sec, `action ${x.kind}`, { ...(x.who && x.to ? { to: pieceName(x.to) } : {}), ...(x.thing ? { with: pieceName(x.thing) } : {}) }); if (x.kind === "give" && x.to) add(x.to, "take", x.t, x.t + 0.6 / sec, "action give", { to: pieceName(x.who), with: pieceName(x.thing ?? "") }); }
    for (const [who, keys] of Object.entries<Any[]>(shot.actors ?? {})) {
      const ks = [...keys].sort((a, b) => a.t - b.t);
      // (dancing: three figures or more, each within a second of the one before, and the body steps or turns)
      const beat = ks.filter((k) => /cheer|clap|holdUp|wave/.test(k.pose ?? "")), gaps = beat.slice(1).map((k, n) => (k.t - beat[n].t) * sec); if (beat.length > 2 && gaps.every((g) => g < 1) && new Set(beat.map((k) => k.pose)).size > 2 && beat.some((k) => k.at || k.face)) add(who, "dance", beat[0].t, beat.at(-1)!.t, "keys dance");
      ks.forEach((k, n) => {
        const was = ks.slice(0, n).findLast((q) => q.at !== undefined)?.at, end = ks[n + 1]?.t ?? 1;
        if (k.at !== undefined && n && k.at !== was) {
          const d: Do = k.at === "off" || /^off/.test(k.at) ? "leave" : !was || /^off/.test(was) ? "come" : "go", by = k.by, e = Math.min(1, k.t + 1.4 / sec);
          add(who, d, k.t, e, "key at", { ...(spotOf(k.at).of ? { to: spotOf(k.at).of } : {}) }); if (by === "run") add(who, "run", k.t, e, "key run"); if (by === "leap") add(who, "jump", k.t, e, "key leap"); if (by === "climb") add(who, "climb", k.t, e, "key climb");
        } else if (k.at !== undefined && !n && k.walk) add(who, "go", k.t, Math.min(1, k.t + 1.2 / sec), "key at");
        if (k.pose) for (const [re, d] of ACT_DO) if (re.test(k.pose)) add(who, d, k.t, Math.min(end, k.t + 2.5 / sec), `pose ${k.pose}`, k.hold ? { with: pieceName(String(k.hold)) } : {});
        if (k.hold && n) add(who, "take", k.t, k.t + 0.4 / sec, "key hold", { with: pieceName(String(k.hold)) });
      });
    }
    for (const b of shot.binds ?? []) for (const who of b.who ?? []) { add(who, BIND_DO[b.kind] ?? "other", b.t, b.t + b.d, `bind ${b.kind}`, { to: pieceName(String(b.on).split(".")[0]) }); if (/hug/.test(b.grapple ?? "")) add(who, "hug", b.t, b.t + b.d, "bind hug", { to: pieceName(String(b.on).split(".")[0]) }); if (b.kind === "carry_person") add(who, "lift", b.t, b.t + 0.3, "bind carry", { to: pieceName(String(b.on).split(".")[0]) }); }
    for (const s of w.supports ?? []) { const m: Record<string, Do> = { crawl: "crawl", climb: "climb", kick: "swim", stroke: "swim", paddle: "swim", slide: "slip", run: "run", walk: "go" }; /* (a slide with the body upright all along is a lunge, no slip) */ if (m[s.move] && !(s.move === "slide" && s.by === "feet" && !lowSoon(w, s, sec))) add(s.who, m[s.move], s.t, 1, `support ${s.move}`, s.on ? { to: pieceName(s.on) } : {}); if (s.by === "none" && !(w.assemblies ?? []).some((m: Any) => m.id === s.who)) add(s.who, "fall", s.t, 1, "support none"); }
    // two hands in the air one after the other, at nothing: somebody feels about for something. A blow with a word and a hand to the head: they bumped
    { const by = new Map<string, Any[]>(); for (const s of shot.steps ?? []) by.set(s.who, [...(by.get(s.who) ?? []), s]); for (const [who, l] of by) { const about = l.filter((s) => s.do === "reach" && s.path && !s.target); if (about.length > 1) add(who, "search", about[0].t, Math.min(1, about.at(-1).t + (about.at(-1).d ?? 0.1)), "hands about"); for (const f of shot.fx ?? []) if (l.some((s) => s.target === "self.head" && s.t >= f.t - 0.02 && s.t - f.t < 0.12)) add(who, "bump", f.t, Math.min(1, f.t + 0.05), "blow", typeof f.at === "string" ? { to: pieceName(f.at) } : {}); } }
    for (const s of shot.steps ?? []) if (s.do === "reach" && s.with) add(s.who, "hold", s.t, s.t + s.d, "held out", { to: pieceName(String(s.target ?? "").split(".")[0]), with: pieceName(String(s.with)) });
    // what hands do is told by what is in them and what they are at
    { const has = (who: string, u: number) => `${((shot.actors?.[who] ?? []) as Any[]).filter((k) => k.t <= u + 0.01 && k.hold !== undefined).at(-1)?.hold ?? ""}`, at0 = (s: Any) => `${pieceName(String(s.target ?? "").split(".")[0])}`.toLowerCase(), both = (s: Any) => s.part === "graspers" && /\.back$/.test(String(s.target));
      for (const s of shot.steps ?? []) {
        const o = String(s.target ?? "").split(".")[0], to = { to: pieceName(o) }, end = s.t + (s.d ?? 0.1), kit = `${s.with ?? ""} ${has(s.who, s.t)}`.toLowerCase(), leans = ((shot.actors?.[s.who] ?? []) as Any[]).some((k) => /leanIn/i.test(k.pose ?? "") && Math.abs(k.t - s.t) * sec < 1.2);
        if (both(s) && people.has(o) && (shot.steps as Any[]).some((x) => x.who === o && both(x) && String(x.target).startsWith(`${s.who}.`) && x.t < end && x.t + (x.d ?? 0) > s.t)) add(s.who, "hug", s.t, end, "arms round each other", to);
        if (/wipe|press/.test(s.do) && /knife|scissor|saw|\baxe\b/.test(kit)) add(s.who, "cut", s.t, end, "a blade in the hand", to);
        if (s.do === "turn" && /pot|pan|stove|kettle|cook|hari|karahi/.test(`${at0(s)} ${kit}`)) add(s.who, "cook", s.t, end, "stirs", to);
        if (s.do === "wipe" && /paper|book|letter|note|page|exam|diary|form|pen\b/.test(`${at0(s)} ${kit}`)) add(s.who, "write", s.t, end, "a hand over paper", to);
        if (s.do === "look" && leans && /candle|cake|lamp|lantern|flame|fire/.test(at0(s))) add(s.who, "blow", s.t, end, "leans in to a flame", to);
        if (/press|hold/.test(s.do) && s.target === "self.ear") add(s.who, "call", s.t, end, "a hand at the ear", s.with ? { with: pieceName(String(s.with)) } : {});
      } }
    for (const s of w.supports ?? []) if (s.by === "hands" && (w.supports ?? []).some((x: Any) => x.who === s.who && x.t < s.t && x.by === "feet")) add(s.who, "slip", s.t, Math.min(1, s.t + 0.1), "from feet to hands");
    // whoever sits on a machine that is on its way rides it, or rows it
    for (const m of w.assemblies ?? []) { const path: Any[] = (w.supports ?? []).filter((s: Any) => s.who === m.id).at(-1)?.path ?? [], way = path.flatMap((p, k) => (k && Math.abs(p.at[0] - path[k - 1].at[0]) > 0.3 ? [[path[k - 1].t, p.t]] : [])); if (!way.length) continue; const from0 = way[0][0], to0 = way.at(-1)![1]; for (const s of w.supports ?? []) if (s.by === "seat" && String(s.on).startsWith(`${m.id}.`) && s.t <= to0) add(s.who, /boat|craft|canoe|raft/.test(`${m.id} ${m.what}`) ? "row" : "ride", Math.max(from0, s.t), to0, "machine", { to: pieceName(m.id) }); }
    for (const x of shot.wears ?? []) { add(x.who, x.on ? "wear" : "takeoff", x.t, x.t + 0.5 / sec, "wear", { with: x.kind }); }
    // (on foot along a road: they run or walk all the time, and whoever has somebody running on before them follows)
    if (shot.travel?.told && shot.travel.gait) { const g = shot.travel.gait as Record<string, string>, x = (w: string) => Number(/^@(-?\d+)/.exec(String(shot.actors?.[w]?.[0]?.at ?? ""))?.[1] ?? 540) * (shot.travel.dir ?? 1); for (const w of Object.keys(g)) { add(w, g[w] === "run" ? "run" : "go", 0, 1, "road"); const fore = Object.keys(g).filter((q) => q !== w && x(q) > x(w)).sort((p, q) => x(p) - x(q))[0]; if (fore) add(w, "follow", 0, 1, "road", { to: pieceName(fore) }); } }
    // (a thing that comes down frame by frame falls)
    { const l = (shot.lays ?? []) as Any[]; for (const id of new Set<string>(l.map((q) => q.thing))) { const mine = l.filter((q) => q.thing === id && (q.lift ?? 0) > 0 && /^@/.test(String(q.at ?? ""))), low = mine.findIndex((q, k) => k > 1 && q.lift < mine[k - 1].lift && mine[k - 1].lift < mine[k - 2].lift); if (low > 0) add(id, "fall", mine[low - 2].t, mine.at(-1)!.t, "lays"); } }
    for (const k of (shot as Any).down ?? []) add(k.piece, "fall", k.t, k.t + 0.6 / sec, "down", { to: pieceName(k.piece) });
    for (const k of shot.setKeys ?? []) { const p = pieceName(k.piece); if ((k.open ?? 0) > 0.3) add(k.piece, "open", k.t, k.t + 0.6 / sec, "set key", { to: p }); if (k.knock) add(k.piece, "hit", k.t, k.t + 0.5 / sec, "set key", { to: p }); }
    const tr = shot.travel; if (tr) for (const v of [tr, ...(tr.with ?? [])]) for (const who of [v.driver, ...(v.riders ?? [])]) if (who) { add(who, "ride", 0, 1, "travel", { to: String(v.carrier) }); if (who === v.driver) add(who, /boat|nouka|raft/.test(String(v.carrier)) ? "row" : "drive", 0, 1, "travel", { to: String(v.carrier) }); }
    if (tr?.gait) { const halt = (tr.speedKeys ?? []).filter((k: Any) => k.v > 0).at(-1)?.t; for (const [who, by] of Object.entries(tr.gait)) add(who, by === "run" ? "run" : "go", 0, (tr.speedKeys ?? []).some((k: Any) => k.v <= 0) ? halt ?? 1 : 1, "travel on foot"); }
    for (const m of shot.routine?.performers ?? []) add(m, "dance", 0, 1, "routine");
    for (const [n, b] of ((shot.combat?.beats ?? []) as Any[]).entries()) { const N = shot.combat.beats.length; add(b.by, "hit", shot.combat.t + (shot.combat.d * n) / N, shot.combat.t + (shot.combat.d * (n + 1)) / N, `combat ${b.move}`, { to: pieceName(shot.combat.fighters.find((f: string) => f !== b.by) ?? "") }); }
    if (w.arena) for (const d of playedDeeds(w, sec)) add(d.who, d.do, d.a, d.b, "game", { ...(d.to ? { to: pieceName(d.to) } : {}), ...(d.with ? { with: "ball" } : {}) });
    else for (const p of w.play ?? []) if (p.who && /contact|serve/.test(p.phase)) add(p.who, p.via === "foot" ? "kick" : p.via === "bat" || p.via === "racket" ? "hit" : "throw", p.t, p.t + 0.6 / sec, `play ${p.phase}`, { with: "ball", ...(typeof p.to === "string" ? { to: pieceName(p.to) } : {}) });
    if (shot.say && sc.voiceover?.trim()) add(shot.say, "call", 0, 1, "says");

    for (const l of shot.lays ?? []) if (l.at) lastLays.set(l.thing, { at: l.wall && l.at.startsWith("@") ? "wall" : l.at, set: shot.set ?? 0 }); else lastLays.delete(l.thing);

    // (a light that went out stays out until somebody turns it on, over the cut as well: play.ts)
    let litBefore: Any; for (let j = i - 1; j >= 0 && (t.staging!.shots[j]?.set ?? 0) === (shot.set ?? 0) && !litBefore; j--) litBefore = ((t.staging!.shots[j] as Any).lights ?? []).filter((x: Any) => !x.source && !x.who).at(-1);
    // ── what is there, four times a second ──
    const n = Math.max(3, Math.round(sec * PER_SEC)), sat = new Map<string, readonly number[]>(), /** who stood still in this scene and was seen */ stands = new Map<string, readonly number[]>(), rolls = new Set<string>((w.supports ?? []).filter((x: Any) => (x.path ?? []).some((q: Any) => Math.abs(q.at[0] - x.path[0].at[0]) > 0.5)).map((x: Any) => String(x.who)));
    const keep = (b: SeenBody): void => { if (/sit|lie/.test(b.pose) && b.inside > 0.4 && !/* (whoever drives off is on the way out of the picture) */ rolls.has(String(b.on ?? "").split(".")[0])) sat.set(b.who, b.at); else if (b.inside > 0.4) { sat.delete(b.who); if (b.pose === "stand" && !b.moving && !w.arena) stands.set(b.who, b.at); else stands.delete(b.who); } };
    const kept = again?.from && !edit && again.from.staging?.sets === t.staging?.sets && again.from.scenes === t.scenes ? sameCam(again.from.staging?.shots?.[i], shot) : null, before = kept ? again!.was.looks.filter((l) => l.scene === i) : [];
    for (let k = 0; k < n; k++) {
      const f = clamp(Math.round(((k + 0.5) / n) * dur), 0, dur - 1), u = f / dur, old = kept?.(u) ? before.find((l) => Math.abs(l.t - t0 - f / fps) < 1e-4) : undefined;
      if (old) { looks.push(old); for (const b of old.bodies) keep(b); continue; }
      let q: Any; try { q = bare && !edit ? onStage(standing(t, sc, i, f, dur, from)) : edit ? shotFrame(edit.tl, edit.tl.scenes[edit.src], edit.src, sourceFrame(edit, f) ?? 0, frames[edit.src], starts[edit.src], 1) : shotFrame(t, sc, i, f, dur, from, 1); } catch { continue; }
      const pl = q.pl, cam = q.solved?.cam, stage: Any[] = pl.actors, lit = q.camActors;
      const bodies: SeenBody[] = stage.filter((a) => (!/^off/.test(a.spot) || /* (on the way out they are still in it) */ (!!a.from && a.moveT < 1 && a.x > -60 && a.x < 1140)) && a.variant !== "none" && a.variant !== "hidden").map((a): SeenBody => {
        const d = standDepth(pl, a), box = a.at?.box ?? (a.thingPx ? { l: -a.thingPx * 0.4, r: a.thingPx * 0.4, t: -a.thingPx, b: 0 } : { l: -110 * a.scale, r: 110 * a.scale, t: -620 * a.scale, b: 0 }), foot = roomAt(a.x, a.y + (box.b > 20 ? box.b : 0), d), m = d / 3000 / METRE;
        const pic = lit.find((x: Any) => x.who === a.who) ?? a, pts = [[box.l, box.t], [box.r, box.t], [box.l, box.b], [box.r, box.b]].map(([x, y]) => q.toScreen({ x: a.x + x, y: a.y + y }, a)); void pic;
        const x0 = Math.min(...pts.map((p: Any) => p.x)), x1 = Math.max(...pts.map((p: Any) => p.x)), y0 = Math.min(...pts.map((p: Any) => p.y)), y1 = Math.max(...pts.map((p: Any) => p.y)), area = Math.max(1, (x1 - x0) * (y1 - y0)), inside = bare ? 1 : (Math.max(0, Math.min(W, x1) - Math.max(0, x0)) * Math.max(0, Math.min(H, y1) - Math.max(0, y0))) / area;
        const fc = q.faceOf(a), turned = (q.lens?.pic?.camActors ?? lit).find((x: Any) => x.who === a.who)?.seen?.yaw ?? 0 /* (a drawn figure has its face to the side, unless the set-up is from behind) */, c = a.carried, told = (w.supports ?? []).filter((x: Any) => x.who === a.who && x.t <= u + 1e-6).at(-1), /* (what carries them is in the shot: the played body only says how) */ sup = c?.s ? { ...(told && (told.by === c.s.by || told.by === "hands+feet" && /belly|change/.test(c.s.by)) ? { on: told.on, move: told.move, turn: told.turn } : {}), ...c.s } : undefined, act: string = a.act?.name ?? "", bind = (shot.binds ?? []).find((b: Any) => String(b.on).split(".")[0] === a.who && /carry|lift/.test(b.kind) && u >= b.t && u <= b.t + b.d), kneels = (shot.steps ?? []).some((s: Any) => s.who === a.who && s.do === "kneel" && u >= s.t + s.d * 0.4);
        const pitch = c?.free?.pitch ?? (typeof sup?.turn?.pitch === "number" ? sup.turn.pitch : 0), hip = a.pose.hip, lean = a.pose.lean, thigh = a.pose.legN[0], shin = a.pose.legN[1];
        const rolls0 = shot.travel?.told && [shot.travel, ...(shot.travel.with ?? [])].some((v: Any) => v.driver === a.who || v.riders?.includes(a.who)), pose: Pose = bind || rolls0 ? "ride" : sup ? (sup.move === "crawl" ? "crawl" : sup.move === "climb" ? "climb" : sup.by === "hands" ? "hang" : sup.by === "medium" ? (/kick|stroke|paddle/.test(sup.move) ? "swim" : "float") : sup.by === "none" || sup.by === "harness" ? "fly" : sup.by === "belly" || sup.by === "back" ? "lie" : sup.by === "knees" ? "kneel" : sup.by === "seat" ? "sit" : sup.by === "hands+feet" ? "crawl" : pitch > 60 ? "lie" : "stand")
          : a.ride || /:on\./.test(a.spot) || /^ride/.test(a.spot) ? "ride" : lean < -45 || lean > 60 ? "lie" : kneels || (shin < -55 && thigh < 45 && hip < 170) ? "kneel" : hip < 120 ? "sit" : hip < 175 ? "crouch" : a.lift && !a.lift.hop ? "fly" : "stand";
        const fleet: Any[] = shot.travel ? [shot.travel, ...(shot.travel.with ?? [])] : [], aboard0 = pose === "ride" && !bind ? (fleet.find((v) => v.driver === a.who || v.riders?.includes(a.who)) ?? fleet[0]) : undefined, boat = aboard0 ? (shot.travel.told && !/boat/.test(aboard0.carrier) ? aboard0.id : undefined) ?? aboard0.carrier : undefined;
        // (whoever takes a boat along stands at its end with the pole or the oar)
        const line: number = pl.world?.border ?? -9, wet = line - foot[1] / METRE > ((box.b - box.t) * m) * 0.5 && !boat;
        const drawn: Pose = wet && !/lie|hang|climb|fly/.test(pose) ? (pose === "swim" ? "swim" : "float") : boat && /boat|nouka|raft|canoe/.test(boat) && !rolls0 && fleet.some((v) => v.driver === a.who) ? "stand" : pose;
        const tc = pl.touch?.[a.who], touches = tc?.target && (tc.k ?? 1) > 0.55 ? String(tc.target).split(".")[0] : "";
        const standsOn = (w.supports ?? []).filter((q: Any) => q.who === a.who && q.t <= u + 0.01).at(-1)?.on;
        const s = spotOf(a.spot), hands = (a.at ? handsAt(a, tc) : []).map((h: Any) => q.toScreen({ x: a.x + h.x, y: a.y + h.y }, a)).map((p: Any): [number, number] => [p.x / W, p.y / H]);
        const rec = (t.characters ?? []).find((x: Any) => x.id === a.who)?.recipe, words = (v: unknown): string[] => (typeof v === "string" ? [v] : Array.isArray(v) ? v.flatMap(words) : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => (/^(?:what|kind|name|slot|of)$/.test(k) ? words(x) : [])) : []);
        const dress = [...words(rec?.garments), ...words(rec?.gear), ...words(rec?.extras), ...words(rec?.props), ...(rec?.face?.eyes?.glasses ? ["glasses"] : []), ...(a.worn ?? []).filter((x: Any) => x.on !== false).flatMap(words), ...(a.marks ?? [])].filter((x) => !(a.off ?? []).includes(x));
        const inHand = [a.held, a.grip?.k > 0.4 ? a.grip.what : null, /* (and what sits on them) */ ...(pl.act.loose ?? []).filter((l: { on?: { who: string } }) => l.on?.who === a.who).map((l: { id: string }) => l.id)].filter((x): x is string => typeof x === "string" && !!x).map(pieceName);
        return {
          who: a.who, name: nameOf.get(a.who) ?? a.who, ...(a.thingPx ? { thing: true as const } : {}), pose: drawn, act, ...(bind ? { on: pieceName(bind.who[0]), rel: "on" as const } : told?.on?.startsWith("piece.") && /^(?:feet|seat)$/.test(told.by) ? { on: pieceName(told.on.slice(6)), rel: "on" as const } : sup?.by === "medium" && !sup.on || standsOn === "pondbed" ? { on: "water lake river pond sea", rel: "in" as Rel } : sup?.on ? { on: String(sup.on).replace(/\.under$/, ""), rel: (/\.under$/.test(String(sup.on)) ? "under" : "on") as Rel } : boat ? { on: String(boat), rel: "on" as const } : s.of && !s.of.startsWith("@") ? { on: s.of, rel: s.rel } : pose !== "hang" && deckAt(w, foot[0] / METRE, foot[1] / METRE) ? { on: deckAt(w, foot[0] / METRE, foot[1] / METRE), rel: "on" as const } : pose === "hang" ? { on: "edge hold", rel: "on" as const } : a.layer === "floor" || foot[1] < 0.6 ? { on: "ground floor", rel: "on" as const } : {}),
          ...(a.at ? { feet: [a.at.foot, a.at.footF ?? a.at.foot].map((h: Any) => q.toScreen({ x: a.x + h.x, y: a.y + h.y }, a)).map((p: Any): [number, number] => [p.x / W, p.y / H]), mouth: ((p: Any): [number, number] => [p.x / W, p.y / H])(q.toScreen({ x: a.x + a.at.mouth.x, y: a.y + a.at.mouth.y }, a)) } : {}), sunk: clamp((line - foot[1] / METRE) / Math.max(0.2, (box.b - box.t) * m), 0, 1),
          at: [foot[0] / METRE, foot[1] / METRE, (foot[2] + 30) / METRE], half: Math.max(0.1, ((box.r - box.l) / 2) * m), h: Math.max(0.2, (box.b - box.t) * m), box: [x0 / W, y0 / H, x1 / W, y1 / H], head: [fc.x / W, fc.y / H, fc.r / W], hands, inside, face: fc.r > 14 && fc.x > fc.r * 0.3 && fc.x < W - fc.r * 0.3 && fc.y > 0 && fc.y < H && turned < 118, ...(a.walking || (a.moveT < 1 && a.from) ? { moving: true as const } : {}), ...(wet ? { wet: true as const } : {}),
          holds: [...new Set(inHand)], ...(touches && touches !== "self" ? { touches, ...(Number.isFinite(tc.gap) ? { gap: tc.gap / 357 } : {}) } : {}), wears: dress, mood: a.mood,
        };
      });
      // a face behind somebody or something that is nearer is not seen
      if (cam) { const deep = bodies.map((b) => ({ b, z: depthIn(cam, [b.at[0], 0, b.at[2]]) })), patches = carriedOut(patchesOf(q, w, u, !!shot.travel, things), deep.filter((x) => q.lens?.view?.frame?.includes(x.b.who)), (id) => cam.kind === "cards" || solid && (Math.abs(cam.yaw ?? 0) < 12 && (cam.pitch ?? 0) < 12 || stage.some((x) => String(x.spot).split(".")[0] === id) || (shot.lays ?? []).some((l: Any) => l.at && String(l.at).split(".")[0] === id)), solid); for (const { b, z } of deep) { if (b.thing || !(b.inside > 0.03)) continue; const f = freeOf(b, z, patches, deep, solid); if (!f.face) b.face = false; b.clear = f.clear; if (f.by) b.behind = f.by; } }
      // (a closed machine, a ship's hull or a bus, hides whoever stands behind it or in it without being aboard)
      if (cam?.kind === "lens" && solid) for (const n of (pl.machines ?? []) as MachineNow[]) if (n.m.size[1] > 1.9 && n.m.size[2] > 1.5) for (const b of bodies) if (!b.thing && b.inside > 0.03 && !(pl.aboard ?? []).some((r: Any) => r.who === b.who && r.machine === n.m.id) && walled(cornersOf(n), cam.eye, fromMetres([b.at[0], b.at[1] + b.h * 0.6, b.at[2]]))) { b.clear = 0; b.face = false; b.behind = n.m.id; }
      else for (const b of bodies) if (b.face && b.head) for (const o of bodies) { if (o === b || o.at[2] <= b.at[2] + 0.05) continue; const mx = (o.box[2] - o.box[0]) * 0.22, my = (o.box[3] - o.box[1]) * 0.04; if (b.head[0] > o.box[0] + mx && b.head[0] < o.box[2] - mx && b.head[1] > o.box[1] + my && b.head[1] < o.box[3]) b.face = false; }
      // (drawn or solid: a lens that has got into the body of a machine shows its walls, and a machine between the lens and somebody shows its side; only whoever sits in that very machine is seen through its windows)
      if (cam?.kind === "lens" && (solid || t.template === "halftoneComic")) for (const n of (pl.machines ?? []) as MachineNow[]) if (n.m.size[1] > 1.4 && n.m.size[2] > 1.2) { const c = cornersOf(n), within = [0, 1, 2].every((i) => cam.eye[i] > Math.min(...c.map((p) => p[i])) + 0.2 && cam.eye[i] < Math.max(...c.map((p) => p[i])) - 0.2); for (const b of bodies) if (!b.thing && b.inside > 0.03) { const a = (pl.aboard ?? []).find((r: Any) => r.who === b.who && r.machine === n.m.id); if (a ? (within || /* (a drawn machine with a corner behind the lens is one flat colour over the page) */ !solid && c.some((p) => !(project(cam, p).k > 0))) && /* (on the roof is no seat of its own) */ (n.m.seats.find((x) => x.id === a.seat)?.support ?? "feet") === "feet" : within || walled(c, cam.eye, fromMetres([b.at[0], b.at[1] + b.h * 0.6, b.at[2]]))) { b.clear = 0; b.face = false; b.behind = n.m.id; } } }
      const drops = new Set<string>(); for (const b of bodies) if (b.inside < 0.03) drops.add(b.who);
      const lies: Look["lies"] = []; for (const l of pl.act.loose ?? []) { const p = q.toScreen({ x: l.x, y: l.y - (l.lift ?? 0) }), lay = lastLays.get(l.id), s = lay && lay.set === (shot.set ?? 0) ? spotOf(lay.at) : {}; if (l.from && !(l.fell >= 1)) continue; lies.push({ at: roomAt(l.x, l.y).map((v: number, n: number) => (n === 2 ? v + 30 : v) / METRE) as [number, number, number], thing: pieceName(l.id), rel: l.under ? "under" : s.rel ?? "on", of: s.of && !s.of.startsWith("@") ? s.of : deckAt(w, roomAt(l.x, l.y)[0] / METRE, (l.lift ?? 0) / 357) ?? "ground floor", seen: p.x > 0 && p.x < W && p.y > 0 && p.y < H && /* (nobody stands before it: a body is about half as wide as its box) */ !bodies.some((b) => !b.thing && !l.wall && b.at[2] > (l.back ? 0.05 : roomAt(l.x, l.y)[2] / METRE + 30 / METRE + 0.1) && p.x / W > b.box[0] + (b.box[2] - b.box[0]) * 0.24 && p.x / W < b.box[2] - (b.box[2] - b.box[0]) * 0.24 && p.y / H > b.box[1] && p.y / H < b.box[3]) }); }
      for (const p of pl.layout.placed) { if (shot.travel) break; const m = pl.layout.marks[p.id]; if (!m) continue; const s = q.toScreen(m, pieceDepth(p)); const g = roomAt(p.x + p.w / 2, 1700, pieceDepth(p)); lies.push({ piece: true, half: (p.w * pieceDepth(p)) / 6000 / METRE, at: [g[0] / METRE, 0, (g[2] + 30) / METRE], thing: pieceName(p.id), rel: "on", of: "ground floor", seen: s.x > -40 && s.x < W + 40 && s.y > 0 && s.y < H }); }
      const game = w.arena ? playedLook(w, u, sec) : null; if (game) for (const b of bodies) { const p = game.pose[b.who]; if (p) b.pose = p; const h = game.tools?.[b.who]; if (h && !b.holds.includes(h)) b.holds.push(h); } if (game?.ball) { const { at: b, held, rel, of } = game.ball, who = held && bodies.find((x) => x.who === held); if (who && !who.holds.some((h) => /ball/.test(h))) who.holds.push("ball"); if (!held) lies.push({ at: b, thing: "ball", rel, of, seen: true }); }
      // a machine that has gone over lies there
      for (const m of w.assemblies ?? []) { const s = (w.supports ?? []).filter((x: Any) => x.who === m.id).at(-1), roll = s?.turn?.roll, now = Array.isArray(roll) ? roll.filter((k: Any) => k.t <= u).at(-1)?.v : roll, on = s?.path?.filter((k: Any) => k.t <= u).at(-1)?.at ?? s?.path?.[0]?.at; if (Math.abs(now ?? 0) > 60 && on) lies.push({ at: on, thing: pieceName(m.id), rel: "on", of: (w.medium?.parts ?? []).some((p: Any) => p.kind === "water") ? "ground in water" : "ground floor", seen: true }); }
      const pics = bare ? undefined : picsOf(q, w, u, stage, bodies, lies, things, solid, cam);
      const world = new Set<World>(), wf = pl.world, seenAt = (x: number, y: number, z: number): boolean => { if (!cam) return true; try { const r = cam.kind === "crop" ? null : project(cam, fromMetres([x, y, z])); return !r || (r.k > 0 && r.x > 0 && r.x < W && r.y > 0 && r.y < H); } catch { return true; } };
      for (const x of WEATHER[shot.weather] ?? []) world.add(x);
      if (wf?.medium?.kind === "water" || wf?.border > 0.05 || (w.medium?.parts ?? []).some((p: Any) => p.kind === "water" && p.region === "below" && (typeof p.y === "number" ? p.y : -1) > -0.1)) world.add("flood"); if (shot.water && (typeof shot.water.level === "number" ? shot.water.level : Math.max(...(shot.water.level ?? []).map((k: Any) => k.v), 0)) > 0.02) world.add("flood"); if (shot.travel?.through?.includes?.("river")) world.add("flood");
      if (wf?.medium?.kind === "smoke" || (w.medium?.parts ?? []).some((p: Any) => p.kind === "smoke")) world.add("smoke");
      for (const { f: g, k: on } of wf?.forces ?? []) { if (!(on > 0.05)) continue; if (g.kind === "flow" && (g.carries?.medium === "water" || /water/.test(JSON.stringify(g.carries ?? {})))) world.add("flood"); if (g.kind === "heat" || g.kind === "spread") world.add("fire"); if (g.kind === "wind") world.add("wind"); if (g.kind === "shake") world.add("quake"); if (g.kind === "burst") world.add("burst"); }
      for (const v of shot.vfx ?? []) if (u >= v.t && u <= v.t + (v.d ?? 0.2)) { if (v.kind === "fire") world.add("fire"); if (v.kind === "smoke") world.add("smoke"); if (v.kind === "burst") world.add("burst"); }
      const off = (shot.lights ?? []).filter((x: Any) => !x.source && !x.who && x.t <= u).at(-1) ?? litBefore, night = set.light === "night" || (set.light === "lit" && !indoor) || (typeof set.time === "number" && !indoor && (set.time >= 19.5 || set.time < 5)); if ((off && off.on === false) || (night && !(off && off.on === true && indoor))) world.add("dark"); else world.add("light");
      /** some of the crowd's ground is in the picture, and on this side of the wall */
      const crowdSeen = (r: number[] | null): boolean => !r || (!(indoor && Math.max(r[1], r[3]) * METRE - 30 < -WALL_D - 0.5) && [0.15, 0.5, 0.85].some((x) => [0.2, 0.8].some((z) => seenAt(r[0] + (r[2] - r[0]) * x, 1, r[1] + (r[3] - r[1]) * z))));
      const mob = [...(shot.crowds ?? []).map((c: Any) => ({ n: c.count, area: null as number[] | null })), ...(w.formations ?? []).map((x: Any) => ({ n: x.n, area: x.area as number[] }))].filter((c) => c.n >= 5 && crowdSeen(c.area));
      if (mob.length || bodies.filter((b) => !b.thing && b.inside > 0.4).length >= 6) world.add("crowd");
      const open = [...new Set<string>((shot.setKeys ?? []).filter((x: Any) => x.t <= u && x.open !== undefined).map((x: Any) => String(x.piece)))].filter((id: Any) => ((shot.setKeys ?? []) as Any[]).filter((x) => x.piece === id && x.t <= u && x.open !== undefined).at(-1).open > 0.3).map(pieceName);
      const stood = stage.map((a) => String(a.who)), miss = [...sat, ...stands].filter(([w, p]) => !stood.includes(w) && seenAt(p[0], p[1] + 0.5, p[2])).map(([w]) => w);
      for (const b of bodies) keep(b);
      looks.push({ stood, miss, t: t0 + f / fps, scene: i, set: shot.set ?? 0, bodies: bodies.filter((b) => !drops.has(b.who)), lies, world: [...world], open, ...(pics ? { pics } : {}), ...(typeof pl.world?.border === "number" ? { water: pl.world.border } : {}) });
    }
    // ── the speaker of the line ──
    if (sc.voiceover?.trim() && !sc.narrated && sc.speaker) {
      const said = (sc.words ?? []) as { start: number; end: number }[], a = t0 + (said[0]?.start ?? 0), b = t0 + (said.at(-1)?.end ?? sec), l = looks.filter((x) => x.scene === i && x.t >= a && x.t <= b);
      lines.push({ who: sc.speaker, a, b, share: l.length ? l.filter((x) => x.bodies.some((y) => y.who === sc.speaker && y.face && y.inside > 0.25)).length / l.length : 0 });
    }
    from += dur;
  });
  faults.push(...hard(looks, shots, sets, people, frames, fps, /^(?:clay|retro3d)$/.test(t.template)));
  return { sec: from / fps, looks, deeds, faults, lines };
}

/** where the drawn hands are: at rest where the pose has them, at work where the touch sends them, as far as the arm is long (styles/figure/stage.tsx) */
function handsAt(a: Any, tc: Any): { x: number; y: number }[] {
  const rest = [a.at.hand, a.at.handF]; if (!tc?.at || !((tc.k ?? 1) > 0.02) || /foot|mouth/.test(String(tc.part)) || a.ride) return rest; const H = a.at.box.b - a.at.box.t, sh = a.at.chest, far = { x: tc.at.x - a.x, y: tc.at.y - a.y }, l = Math.hypot(far.x - sh.x, far.y - sh.y), q = String(tc.target).startsWith("self") ? 1 : Math.min(1, (0.37 * H) / Math.max(1, l)), k = tc.k ?? 1;
  const go = (r: { x: number; y: number }, by?: { x: number; y: number }) => ({ x: r.x + (sh.x + (far.x - sh.x) * q + (by?.x ?? 0) - r.x) * k, y: r.y + (sh.y + (far.y - sh.y) * q + (by?.y ?? 0) - r.y) * k }); return tc.part === "graspers" ? [go(rest[0]), go(rest[1])] : tc.part === "grasper2" ? [rest[0], go(rest[1])] : [go(rest[0]), rest[1]];
}
/** how big a thing is in a hand, stage px (as both engines size it, near enough for an eye) */
const inHand = (th: Any): number => Math.min((th?.height ?? 0) > 0.42 ? 400 : 250, Math.max((th?.height ?? 1) < 0.11 ? 36 : 52, (th?.height ?? 0.2) * 520));
/** every thing, piece and machine of this picture with its box in it: what an eye would find, whatever row put it there */
function picsOf(q: Any, w: Any, u: number, stage: Any[], bodies: SeenBody[], lies: Look["lies"], things: ReadonlyMap<string, Any>, solid: boolean, cam: Any): SeenPic[] {
  const pl = q.pl, out: SeenPic[] = [], now: ReadonlyMap<string, Any> = pl.things ?? things, patches = cam ? patchesOf(q, w, u, !!pl.shot?.travel, things) : [], deep = cam ? bodies.map((b) => ({ b, z: depthIn(cam, [b.at[0], 0, b.at[2]]) })) : [];
  const name = (id: string) => `${id} ${things.get(id)?.what ?? ""}`.trim(), changed = (id: string): { changed?: string } => { const a = things.get(id), b = now.get(id); return a && b && a !== b ? { changed: "drawn anew" } : {}; };
  const clearOf = (box: SeenPic["box"], z: number, own: (id: string) => boolean): number => { let free = 0, n = 0; for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) { const x = box[0] + (box[2] - box[0]) * fx, y = box[1] + (box[3] - box[1]) * fy; n++; if (!patches.some((p) => p.z < z - 0.25 && !own(p.id) && x > p.box[0] && x < p.box[2] && y > p.box[1] && y < p.box[3]) && !deep.some(({ b, z: k }) => { const m = (b.box[2] - b.box[0]) * 0.24; return !b.thing && !own(b.who) && k < z - 0.25 && x > b.box[0] + m && x < b.box[2] - m && y > b.box[1] && y < b.box[3]; })) free++; } return free / n; };
  const box = (x: number, y: number, wide: number, tall: number): SeenPic["box"] => [(x - wide / 2) / W, (y - tall) / H, (x + wide / 2) / W, y / H];
  const aspect = (id: string): [number, number] => { const l: Any[] = (things.get(id)?.parts ?? []).filter((p: Any) => (p.opacity ?? 1) > 0.3); if (!l.length) return [1, 1]; const x = Math.max(...l.map((p) => p.x + p.w / 2)) - Math.min(...l.map((p) => p.x - p.w / 2)), y = Math.max(...l.map((p) => p.y + p.h / 2)) - Math.min(...l.map((p) => p.y - p.h / 2)), m = Math.max(x, y, 1); return [Math.max(0.2, x / m), Math.max(0.2, y / m)]; };
  for (const a of stage) {
    const b = bodies.find((x) => x.who === a.who); if (!b || !a.at) continue; const k = b.box, scale = ((k[3] - k[1]) * H) / Math.max(60, a.at.box.b - a.at.box.t), z = cam ? depthIn(cam, [b.at[0], 0, b.at[2]]) : 0;
    const has = [typeof a.held === "string" ? a.held : null, a.grip?.k > 0.4 ? a.grip.what : null].filter((x): x is string => !!x); has.forEach((id, n) => { const h = b.hands[n % Math.max(1, b.hands.length)]; if (!h) return; const px = inHand(things.get(id)) * scale, [ax, ay] = aspect(id); const at = box(h[0] * W, h[1] * H + (px * ay) / 2, px * ax, px * ay); out.push({ id, name: name(id), box: at, how: "held", who: a.who, clear: clearOf(at, z, (x) => x === a.who), at: b.at, ...changed(id) }); });
  }
  for (const l of pl.act.loose ?? []) {
    const by = l.wall && solid ? WALL_D - 0.3 : l.id, p = q.toScreen({ x: l.x, y: l.y - (l.lift ?? 0) }, by), k = q.lens?.kAt ? q.lens.kAt(l, by) : q.v?.s ?? 1, th = things.get(l.id), px = (solid && inHand(th) < 130 ? inHand(th) : Math.min(highest(th?.height, !!l.back), Math.max((th?.height ?? 1) < 0.11 ? 46 : 92, (th?.height ?? 0.3) * 540))) * k, [ax, ay] = aspect(l.id), turned = Math.abs(Math.sin(((l.rot ?? 0) * Math.PI) / 180)) > 0.7, at = box(p.x, p.y, px * (turned ? ay : ax), px * (turned ? ax : ay)), m = typeof by === "number" ? roomAt(l.x, l.y, by) : roomAt(l.x, l.y), z = cam ? project(cam, m).z : 0, under = lies.find((x) => !x.piece && x.thing.startsWith(l.id))?.of ?? "";
    out.push({ id: l.id, name: name(l.id), box: at, how: "loose", clear: clearOf(at, z, (x) => under.startsWith(x)), at: [m[0] / METRE, (l.lift ?? 0) / 357, (m[2] + 30) / METRE], ...changed(l.id) });
  }
  if (!pl.shot?.travel) for (const p of pl.layout.placed) {
    const d = pieceDepth(p), mark = pl.layout.marks[p.id], own = patches.filter((x) => x.id === p.id), c = q.toScreen({ x: p.x + p.w / 2, y: mark?.y ?? 1100 }, d), k = q.lens?.kAt ? q.lens.kAt({ x: p.x, y: mark?.y ?? 1100 }, d) : q.v?.s ?? 1, th = p.thing ? things.get(p.thing) : undefined, tall = Math.min(1100, th?.height ? th.height * 520 : p.kind === "thing" ? 400 : (mark?.h ?? 700) * 0.5) * k, at: SeenPic["box"] = own.length ? [Math.min(...own.map((x) => x.box[0])), Math.min(...own.map((x) => x.box[1])), Math.max(...own.map((x) => x.box[2])), Math.max(...own.map((x) => x.box[3]))] : box(c.x, c.y + tall / 2, p.w * k, tall), g = roomAt(p.x + p.w / 2, 1700, d);
    out.push({ id: p.id, name: [p.id, p.kind, p.label, p.thing, th?.what, p.build?.name].filter(Boolean).join(" "), box: at, how: "piece", clear: clearOf(at, cam ? project(cam, g).z : 0, (x) => x === p.id), at: [g[0] / METRE, 0, (g[2] + 30) / METRE], ...(p.thing ? changed(p.thing) : {}) });
  }
  for (const b of bodies) if (b.thing) out.push({ id: b.who, name: b.name, box: b.box, how: "body", clear: cam ? clearOf(b.box, depthIn(cam, [b.at[0], 0, b.at[2]]), (x) => x === b.who) : 1, at: b.at, ...changed(b.who) });
  for (const m of w.assemblies ?? []) { const path: Any[] = (w.supports ?? []).filter((x: Any) => x.who === m.id).at(-1)?.path ?? [], at = path.length ? pathAt(path, u) : undefined; if (!cam || !at) continue; /* (where it is drawn: on a page a long machine stands further back) */ const drawn = ((pl.machines ?? []) as MachineNow[]).find((n) => n.m.id === m.id), off = pl.off as [number, number] | undefined; const /* (as long and as high as it is drawn) */ own = m.size?.[0] > 0.3 ? m.size : machineOf(m).size, [L, T] = [own[0] > 0.3 ? own[0] : 2, own[1] > 0.3 ? own[1] : 1.5], pts = drawn ? cornersOf(drawn).map((p) => project(cam, off ? [p[0] - off[0] * METRE, p[1] - off[1] * METRE, p[2]] : p)) : ([[-1, 0], [1, 0], [-1, 1], [1, 1]] as const).map(([s, h]) => project(cam, fromMetres([at[0] + (s * L) / 2, at[1] + T * h, at[2]]))); if (pts.some((p) => !(p.k > 0))) continue; const xs = pts.map((p) => p.x / W), ys = pts.map((p) => p.y / H); const at4: SeenPic["box"] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], on4 = new Set<string>([String(m.id), ...((pl.aboard ?? []) as Any[]).filter((x) => x.machine === m.id).map((x) => String(x.who))]); out.push({ id: String(m.id), name: `${m.id} ${m.kind ?? ""} ${m.what ?? ""}`, box: at4, how: "machine", clear: clearOf(at4, project(cam, drawn ? cornersOf(drawn)[0] : fromMetres([at[0], 0, at[2]])).z, (x) => on4.has(x)), at }); }
  const tr = pl.shot?.travel; if (tr) for (const v of [tr, ...(tr.with ?? [])]) { const on = bodies.filter((b) => b.who === v.driver || v.riders?.includes(b.who)); if (!on.length || !v.carrier) continue; const l = Math.min(...on.map((b) => b.box[0])), r = Math.max(...on.map((b) => b.box[2])), t0 = Math.min(...on.map((b) => b.box[1])), d = Math.max(...on.map((b) => b.box[3])), wide = r - l; out.push({ id: String(v.id ?? v.carrier), name: `${v.id ?? ""} ${v.carrier} ${(v.what ?? "")}`, box: [l - wide * 0.6, (t0 + d) / 2, r + wide * 0.6, d + (d - t0) * 0.15], how: "machine", clear: 1, at: on[0].at }); }
  return out;
}

/** half a body's depth on the floor, by pose, metres for a grown-up (STORY.md 5.3) */
const DEEP: Partial<Record<Pose, number>> = { stand: 0.14, sit: 0.3, kneel: 0.28, crouch: 0.3, crawl: 0.28, lie: 0.28 };
/** the faults no story allows: C8 inside each other, C9 vanished or moved over a cut, C11 in the air, C12 twice there. (C5 needs the facts.) */
function hard(looks: Look[], shots: Any[], sets: Any[], people: Set<unknown>, frames: number[], fps: number, solid: boolean): Fault[] {
  const out: Fault[] = [], once = new Map<string, number>(), put = (code: Fault["code"], t: number, who: string[], why: string) => { const k = `${code}|${who.join()}|${looks.find((l) => l.t === t)?.scene}`; const n = (once.get(k) ?? 0) + 1; once.set(k, n); /* (seen twice in a row: a quarter of a second in passing is no fault) */ if (n === 2) out.push({ code, t, who, why }); };
  let prev: Look | undefined; for (const l of looks) {
    const before = prev?.scene === l.scene ? prev : undefined; prev = l; /** on the way up, down or across: a body is judged where it comes to rest */ const rests = (b: SeenBody) => { const p = before?.bodies.find((x) => x.who === b.who); return !!p && Math.hypot(p.at[0] - b.at[0], p.at[1] - b.at[1], p.at[2] - b.at[2]) < 0.12; };
    const live = l.bodies.filter((b) => !b.thing && b.inside > 0.25), shot = shots[l.scene] ?? {}, /* (a deck or a sea goes up and down under them) */ rocks = (shot.world?.surfaces ?? []).some((s: Any) => /deck|waves|breaker|slope|dunes/.test(s.kind)), /* (a hill or steps really built carry them; on a drawn page the steps are a picture behind, and people hang before it) */
      /* (a roof or a ledge the story stands on is ground, too) */ decks: Any[] = (shot.world?.surfaces ?? []).filter((q: Any) => q.kind === "flat" && (q.from?.[1] ?? 0) > 0.2), stairs = /* (only those of the place: steps through a whole room are nobody's) */ (shot.world?.surfaces ?? []).some((s: Any) => String(s.id).startsWith("piece.")) ? (shot.world?.surfaces ?? []).find((s: Any) => s.kind === "steps" && s.from && s.to) : null, floor = (x: number) => (stairs ? stairs.from[1] + (stairs.to[1] - stairs.from[1]) * clamp((x - stairs.from[0]) / (stairs.to[0] - stairs.from[0]), 0, 1) : 0), bound = new Set<string>((shot.binds ?? []).flatMap((b: Any) => (b.who as string[]).map((w) => [w, String(b.on).split(".")[0]].sort().join("|")))), hug = (a: string, b: string) => bound.has([a, b].sort().join("|")) || (shot.steps ?? []).some((s: Any) => (s.who === a && String(s.target).startsWith(`${b}.`)) || (s.who === b && String(s.target).startsWith(`${a}.`))) || !!shot.routine || !!shot.combat;
    live.forEach((a, i) => live.slice(i + 1).forEach((b) => {
      if (a.pose === "ride" || b.pose === "ride" || hug(a.who, b.who)) return;
      // (arms stick out: the trunk is what cannot be shared)
      const wide = (x: SeenBody) => (/lie|crawl|swim/.test(x.pose) ? x.half * 0.85 : Math.min(x.half * 0.75, x.h * 0.17)), deep = (x: SeenBody) => (DEEP[x.pose] ?? 0.2) * Math.min(1.15, x.h / 1.6 + (/stand/.test(x.pose) ? 0 : 0.35)), ox = Math.min(a.at[0] + wide(a), b.at[0] + wide(b)) - Math.max(a.at[0] - wide(a), b.at[0] - wide(b)), oz = Math.min(a.at[2] + deep(a), b.at[2] + deep(b)) - Math.max(a.at[2] - deep(a), b.at[2] - deep(b)), oy = Math.min(a.at[1] + a.h, b.at[1] + b.h) - Math.max(a.at[1], b.at[1]);
      if (ox <= 0 || oz <= 0 || oy <= 0.15) return; const small = Math.min(wide(a) * deep(a), wide(b) * deep(b)) * 4, k = (ox * oz) / small; if (k > 0.12) put("C8", l.t, [a.who, b.who].sort(), `${a.who} (${a.pose}) and ${b.who} (${b.pose}) share ${Math.round(k * 100)} % of a body`);
    }));
    for (const b of live) if (/stand|sit|kneel|crouch|lie/.test(b.pose) && /ground/.test(b.on ?? "") && !b.moving && rests(b) && !shot.travel && !shot.world?.arena /* (who plays jumps) */ && !rocks && !decks.some((q) => Math.abs(q.from[1] - b.at[1]) < 0.2 && b.at[0] > q.from[0] - 0.2 && b.at[0] < q.to[0] + 0.2) && b.at[1] - floor(b.at[0]) > 0.25 && !(shot.world?.supports ?? []).some((q: Any) => q.who === b.who && q.by === "seat")) put("C11", l.t, [b.who], `${b.who} ${b.pose}s ${Math.round(b.at[1] * 100)} cm over the ground`);
    const twice = l.bodies.map((b) => b.who).filter((w, i, x) => x.indexOf(w) !== i); if (twice.length) put("C12", l.t, twice, "there twice");
  }
  // over a cut inside one place: gone, or on another seat, with nobody having moved them
  let at = 0; for (let i = 0; i < shots.length - 1; i++) {
    at += frames[i] / fps; if ((shots[i].set ?? 0) !== (shots[i + 1].set ?? 0) || !!shots[i].travel !== !!shots[i + 1].travel) continue; const a = looks.filter((l) => l.scene === i).at(-1), b = looks.find((l) => l.scene === i + 1); if (!a || !b) continue;
    const drives = new Set<string>((shots[i].world?.assemblies ?? []).filter((m: Any) => (shots[i].world?.supports ?? []).some((s: Any) => s.who === m.id && s.path?.length > 1)).map((m: Any) => m.id)); for (const p of a.bodies) { if (!people.has(p.who) || p.inside < 0.4 || drives.has(String(p.on ?? "").split(".")[0])) continue; const q = b.bodies.find((x) => x.who === p.who), key = shots[i + 1].actors?.[p.who]?.[0];
      if (!q) { if (!b.stood.includes(p.who) && (p.pose === "sit" || p.pose === "lie")) out.push({ code: "C9", t: at, scene: i + 1, who: [p.who], why: `${p.who} sat there and is gone after the cut` }); continue; }
      const seat = /sit|lie/; if (seat.test(p.pose) && seat.test(q.pose) && p.on !== q.on && p.rel === "on") out.push({ code: "C9", t: at, who: [p.who], why: `${p.who} changes from ${p.on} to ${q.on} in the cut` }); else if (Math.abs(q.at[0] - p.at[0]) > 1.6 && !key?.walk && seat.test(q.pose)) out.push({ code: "C9", t: at, who: [p.who], why: `${p.who} is ${Math.abs(q.at[0] - p.at[0]).toFixed(1)} m elsewhere after the cut` }); }
  }
  // left out of one picture although their seat is in it: cut out inside a scene
  for (let i = 0; i < shots.length; i++) for (const w of people) { const m = looks.filter((l) => l.scene === i && l.miss.includes(w as string)); if (m.length > 1) out.push({ code: "C9", t: m[0].t, who: [w as string], why: `${w} is taken out of a picture that has their place in it` }); }
  void sets; return out;
}
