/**
 * Checks the staging contract v2 (MASTER §1.7, §1.9; src/remotion/stage/contract.ts), called from check-stage.ts:
 *  - back-compat: today's reels validate to identical stagings and play frame-for-frame as before;
 *  - every reserved field is read leniently: kept when usable, dropped with a note when not, never a throw;
 *  - the working mechanisms: seeds keyed on seedKey, curves, the set transform as the scene root, views, tone axes.
 */
import { readFileSync } from "node:fs";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { cleanStaging, SHOT_V2_FIELDS, STAGING_V2_KEYS } from "../src/remotion/stage/contract";
import { curveAt, readKeys, valueAt } from "../src/remotion/stage/curves";
import { ensureStaging, plainStaging, toStaging } from "../src/remotion/stage/direct";
import { eraAt, readEras } from "../src/remotion/stage/eras";
import { playScene } from "../src/remotion/stage/play";
import { rand, shotSeed, shotSeedKey } from "../src/remotion/stage/seed";
import { setAt } from "../src/remotion/stage/setmotion";
import { readTone, toneAt } from "../src/remotion/stage/tone";
import type { Shot, Staging } from "../src/remotion/stage/types";
import { seenIn, viewStateAt } from "../src/remotion/stage/views";
import { computeTimelineMeta } from "../src/remotion/utils";
import { fixtures, GOLDEN_FILE, stageGolden } from "./stage-golden";

type Ok = (cond: unknown, what: string) => void;

/** play every frame of one scene of a timeline with this staging */
function playAll(tl: SceneTimeline, staging: Staging, i: number, step = 1) {
  const t = { ...tl, staging };
  const meta = computeTimelineMeta(t, null);
  const from = meta.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), n = meta.sceneFrames[i];
  const out: ReturnType<typeof playScene>[] = [];
  for (let f = 0; f < n; f += step) out.push(playScene(t, t.scenes[i], i, f, n, from));
  return { frames: out, at: (f: number) => playScene(t, t.scenes[i], i, Math.min(n - 1, f), n, from), n };
}

export function checkContractV2(ok: Ok) {
  // ── back-compat ──
  const want = JSON.parse(readFileSync(GOLDEN_FILE, "utf8")) as Record<string, string>, got = stageGolden();
  const drift = Object.keys(want).filter((k) => want[k] !== got[k]);
  ok(!drift.length && Object.keys(got).length === Object.keys(want).length, `v2 back-compat: every showcase reel plays frame-for-frame as before, and old directions make the same stagings${drift.length ? ` (changed: ${drift.join(", ")})` : ""}`);
  const fx = fixtures();
  ok(fx.length >= 4 && fx.every(({ timeline }) => { const st = timeline.staging as Staging; const c = cleanStaging(st, timeline.characters); return c.staging === st && !c.notes.length && JSON.stringify(c.staging) === JSON.stringify(st); }), "v2 back-compat: every showcase staging validates to the identical staging");
  ok(fx.every(({ timeline }) => ensureStaging(timeline) === timeline), "v2 back-compat: a stored staging with no v2 field is played untouched");
  const noV2 = (st: Staging) => !STAGING_V2_KEYS.some((k) => k in st) && st.shots.every((s) => !SHOT_V2_FIELDS.some((k) => k in s) && s.cam.every((c) => !("mount" in c || "view" in c || "from" in c)) && Object.values(s.actors ?? {}).every((ks) => ks.every((k) => !("visibleIn" in k || "scale" in k))));
  ok(Object.values(SAMPLE_TIMELINES).every((t) => noV2(plainStaging(SceneTimelineSchema.parse(t)))), "v2 back-compat: a direction without v2 fields gets none added");

  // ── a reel to direct: an adult and a young woman in a room ──
  const tl = SceneTimelineSchema.parse(SAMPLE_TIMELINES.rubberHose);
  const [a, b] = tl.characters.map((c) => c.id);
  const room = { place: "room", light: "day", pieces: [{ id: "door", kind: "door", x: 86 }, { id: "sofa", kind: "sofa", x: 40 }, { id: "clock", kind: "clock", x: 60 }] };
  const base = (extra: Record<string, unknown>[] = [], top: Record<string, unknown> = {}) => ({
    ...top, sets: [room],
    shots: tl.scenes.map((_, i) => ({ set: 0, say: a, camera: [{ at: 0, shot: "two" }], actors: [{ who: a, at: 0, spot: "left" }, { who: b, at: 0, spot: "right" }], ...(extra[i] ?? {}) })),
  });
  const plain = toStaging(base(), tl).staging;
  ok(noV2(plain), "v2: a plain direction stays v1");

  // ── seeds keyed only on seedKey (§1.9.1) ──
  {
    const { staging: st, notes } = toStaging(base([{ id: "trick", seedKey: "s5" }, { id: "replay", link: { kind: "repeat", of: "trick", vary: ["cam", "time", "bogus"] }, seedKey: "mine", time: { speed: 0.25 } }, { id: "ending", link: "nowhere" }, { id: "trick" }]), tl);
    ok(shotSeedKey(plain, 3) === "3" && shotSeedKey(st, 0) === "s5" && shotSeedKey(st, 1) === "s5", "seed: the key is the shot index by default, its own seedKey, or its link source's");
    ok(st.shots[1].link?.of === "trick" && st.shots[1].link.vary.join() === "cam,time" && !st.shots[1].seedKey && st.shots[1].time?.speed === 0.25 && notes.some((n) => /source's seedKey/.test(n)), "seed: a linked shot drops its own seedKey and inherits its source's; vary keeps only cam, time, actors, props");
    ok(!st.shots[2].link && notes.some((n) => /does not exist/.test(n)) && !st.shots[3].id && notes.some((n) => /used twice/.test(n)), "seed: a link to a missing shot and a duplicate shot id are dropped with a note");
    ok(shotSeed(st, 0) === shotSeed(st, 1) && shotSeed(st, 0) !== shotSeed(st, 2) && shotSeed(plain, 0) !== shotSeed(plain, 1) && shotSeed({ ...plain, seed: 7 }, 0) !== shotSeed(plain, 0), "seed: a replay draws with its source's seed; other shots and other reels differ");
    // moving a keyed shot to another index keeps its seed; a link loop is cut, never hangs
    const moved = { shots: [{ cam: [] }, { cam: [] }, { cam: [], seedKey: "s5" }] as unknown as Shot[] };
    const loop = { shots: [{ id: "x", link: { kind: "repeat", of: "y", vary: [] } }, { id: "y", link: { kind: "repeat", of: "x", vary: [] } }] as unknown as Shot[] };
    ok(shotSeed(moved, 2) === shotSeed(st, 0) && ["0", "1"].includes(shotSeedKey(loop, 0)), "seed: a shot keeps its seed wherever it moves; a link loop is cut");
    ok(rand(5, "a") === rand(5, "a") && rand(5, "a") !== rand(5, "b") && rand(5, "a") >= 0 && rand(5, "a") < 1, "seed: a seeded draw is the same every time, different per salt, in 0..1");
    const p0 = playAll(tl, st, 0, 9), p1 = playAll(tl, st, 1, 9);
    ok(p0.frames[0].seed === p1.frames[0].seed && p0.frames[0].seedKey === "s5" && p0.frames[0].rand("x") === p1.frames[0].rand("x"), "seed: the player gives the replay the same seed and the same draws as its source");
  }

  // ── curves (A7) ──
  {
    const k = readKeys([[0, 17], { t: 1, v: 19, ease: "inOut" }, { at: 0.5, value: "18" }, "junk", { t: 2, v: 99 }], 0, 24)!;
    ok(k.length === 3 && k[0].t === 0 && k[1].v === 18 && k[2].t === 1 && k[2].v === 24, "curves: keys are read in any spelling, sorted, clamped (a later key at the same time wins)");
    ok(curveAt(k, -1) === 17 && curveAt(k, 0.25) === 17.5 && curveAt([{ t: 0, v: 0 }, { t: 1, v: 10, ease: "hold" }], 0.99) === 0 && curveAt([{ t: 0, v: 0 }, { t: 1, v: 10 }], 0.5, 0, true) === 0 && valueAt(5, 0.3, 1) === 5 && valueAt(undefined, 0, 3) === 3, "curves: before, between and after keys; holds and steps; a fixed number is itself");
    const { staging: st, notes } = toStaging(base([{ timeOfDay: [{ t: 0, v: 17 }, { t: 1, v: 20 }], weatherIntensity: [[0, 0], [1, 1]], weather: "rain", curves: [{ target: "door", param: "open", keys: [[0, 0], [0.5, 1]] }, { target: "nobody", param: "scale", keys: [[0, 1]] }, { target: "shot", param: "push", keys: [[0, 0], [1, 0.3]] }],
      actors: [{ who: a, at: 0, spot: "left", scale: [{ t: 0, v: 1 }, { t: 1, v: 2 }] }, { who: b, at: 0, spot: "right", alpha: 0.5 }] },
    { curves: Array.from({ length: 6 }, (_, j) => ({ target: "clock", param: "value", keys: [[0, j], [1, j + 1]] })) }]), tl);
    ok(st.shots[0].curves?.length === 4 && st.shots[0].curves.some((c) => c.target === a && c.param === "scale") && st.shots[0].curves.some((c) => c.target === b && c.param === "alpha") && notes.some((n) => /not in the shot/.test(n)), "curves: an actor's number written as a curve becomes a curve; a curve on nobody is dropped");
    ok(st.shots[1].curves?.length === 4 && notes.some((n) => /at most 4 curves/.test(n)), "curves: at most four per shot (T8)");
    const p = playAll(tl, st, 0), first = p.frames[0], last = p.frames[p.frames.length - 1], mid = p.at(Math.round(p.n * 0.6));
    ok(first.timeOfDay === 17 && Math.abs(last.timeOfDay - 20) < 0.05 && first.weatherIntensity === 0 && last.weatherIntensity > 0.95, "curves: time of day and weather intensity move through the shot");
    const sa = (pl: typeof first) => pl.actors.find((x) => x.who === a)!.scale;
    ok(sa(last) > sa(first) * 1.9 && first.actors.find((x) => x.who === b)?.tune?.alpha === 0.5, "curves: an actor's scale grows along its curve; alpha reaches the renderer");
    ok(mid.pieces.find((x) => x.p.id === "door")?.st.open === 1 && first.pieces.find((x) => x.p.id === "door")?.st.open === 0 && last.push > first.push + 0.25, "curves: a piece's parameter and the camera push follow their curves");
    ok(playAll(tl, plain, 0).frames[0].timeOfDay === 12 && playAll(tl, plain, 0).frames[0].weatherIntensity === 0, "curves: with none, the time of day comes from the set's light");
  }

  // ── the set transform as the scene root (A17) ──
  {
    ok(!setAt(undefined, 0.5, 4, 1).active && setAt(undefined, 0.5, 4, 1).set === "" && playAll(tl, plain, 0).frames.every((f) => !f.set.active && f.set.set === "" && f.set.world === ""), "set: no setMotion is the identity (nothing moves)");
    const { staging: st, notes } = toStaging(base([
      { setMotion: { frame: "world", pivot: "keel", rock: { period: 2, roll: 3, pitch: 1 }, keys: [{ t: 0, roll: 0 }, { t: 1, roll: 16, pitch: -12, sink: 0.3 }], loose: "slide", actors: "brace", events: [{ t: 0.5, kind: "lights_fail" }, { t: 0.6, kind: "kaboom" }] } },
      { setMotion: { frame: "set", keys: [{ t: 1, roll: 90 }], events: [{ t: 0.5, kind: "capsize" }] } },
      { gravity: "set_down", setMotion: { frame: "set", pivot: "centre", keys: [{ t: 0, roll: 0 }, { t: 1, roll: 360 }] } },
      { set_motion: { keys: "nonsense" } },
    ]), tl);
    const s0 = st.shots[0].setMotion!, s1 = st.shots[1].setMotion!;
    ok(s0.keys.length === 2 && s0.rock?.period === 2 && s0.events?.length === 1 && notes.some((n) => /unknown set event/.test(n)), "set: keys, swell and events are kept; an unknown event is dropped");
    ok(s1.keys[0].roll === 30 && !s1.events && notes.some((n) => /±30/.test(n)) && notes.some((n) => /capsize is only seen in world frame/.test(n)), "set: in set frame the roll stops at ±30° and a capsize is refused");
    ok(st.shots[2].setMotion?.keys[1].roll === 360 && st.shots[2].gravity?.dir === "set_down" && !st.shots[3].setMotion, "set: gravity set_down lets the room turn over; an empty setMotion is dropped");
    const p = playAll(tl, st, 0), end = p.frames[p.frames.length - 1];
    ok(end.set.active && Math.abs(end.set.roll - 16) < 3.2 && end.set.sink > 0.29 && /rotate\(/.test(end.set.set) && end.set.world === "" && end.set.lightsOff && !p.frames[0].set.lightsOff, "set: the player tilts and sinks the set as the root transform; the lights fail on cue");
    const q = playAll(tl, st, 2), qe = q.at(Math.round(q.n / 2));
    ok(qe.set.frame === "set" && qe.set.set.indexOf("rotate") < 0 && /rotate\(-/.test(qe.set.world), "set: bolted to the set, the world turns the other way and the set stays level");
    ok(JSON.stringify(setAt(s0, 0.4, 4, 99)) === JSON.stringify(setAt(s0, 0.4, 4, 99)) && setAt(s0, 0.4, 4, 99).roll !== setAt(s0, 0.4, 4, 98).roll, "set: closed form and seeded: the same frame is the same, another seed swells differently");
  }

  // ── views (A2) ──
  {
    const { staging: st } = toStaging(base([{ actors: [{ who: a, at: 0, spot: "left" }, { who: b, at: 0, spot: "right", visibleIn: ["mirror"], lookIn: { mirror: "shadow" } }] },
      { camera: [{ at: 0, shot: "two", view: "mirror" }], actors: [{ who: a, at: 0, spot: "left", lookIn: { main: "double" }, controlledBy: b }, { who: b, at: 0, spot: "right" }] }]), tl);
    const p0 = playAll(tl, st, 0).frames[0], p1 = playAll(tl, st, 1).frames[0];
    ok(!p0.actors.some((x) => x.who === b) && p0.hidden.some((x) => x.who === b) && p0.view === "main", "views: an actor seen only in the mirror is not drawn by the main camera");
    ok(p1.view === "mirror" && p1.actors.some((x) => x.who === b && x.variant === "shadow") && p1.actors.find((x) => x.who === a)?.controlledBy === b, "views: a camera filming the mirror sees them, as their mirror variant; possession reaches the player");
    ok(seenIn(undefined, "cctv") && !seenIn([], "main") && seenIn(["eye"], "main") && viewStateAt([{ t: 0, f: 0, visibleIn: ["cctv"] }, { t: 1, f: 10, visibleIn: undefined }], 5, "main").visible === false, "views: no list is everywhere, an empty list nowhere, eye is main; a view holds from its key");
  }

  // ── tone as two axes (§1.7.8) ──
  {
    const n: string[] = [];
    const sc = readTone("spooky_comic", n)!, hs = readTone({ preset: "heroic_solemn" }, n)!, v2 = readTone({ level: "solemn" }, n)!, bad = readTone({ preset: "zany", register: "warm", intensity: 3 }, n)!;
    ok(sc.register === "comic" && sc.intensity === 2 && sc.cap.creatures === 1 && hs.register === "heroic" && hs.cap.people === 0 && hs.cap.objects === 2 && v2.register === "grave" && v2.cap.people === 0, "tone: presets, including v2's levels, resolve to register × intensity with caps");
    ok(bad.preset === "comic" && bad.register === "warm" && bad.intensity === 1 && n.some((x) => /unknown preset/.test(x)) && n.some((x) => /cannot carry/.test(x)), "tone: an unknown preset falls back; an illegal cell is brought down with a note");
    const t = readTone({ preset: "adventure", tags: ["tragedy"], shots: { "1": { intensity: 3 }, "2": { register: "grave" }, "3": { register: "comic" } } }, n)!;
    ok(t.shots?.["1"]?.intensity === 2 && toneAt(t, 1).intensity === 2 && toneAt(t, 3, undefined, false, ["tense", "tense", "grave"]).register === "warm", "tone: a shot never raises intensity; a tragedy never turns from grave back to comic");
    const war = toneAt(readTone("comic"), 0, "war71"), kid = toneAt(readTone("adventure"), 0, undefined, true);
    ok(war.register === "heroic" && war.cap.people === 0 && war.locks.includes("era:war71") && kid.cap.people === 0 && kid.cap.objects === 2, "tone: a war71 shot and a child on screen cap what is shown on people, not how it feels");
    const def = playAll(tl, plain, 0).frames[0].tone;
    ok(def.preset === "comic" && def.register === "comic" && def.intensity === 1 && def.fx === "stars" && def.contact === "bounce", "tone: a reel with no tone plays comic × 1, with its defaults for effects and contact");
    const kids = SceneTimelineSchema.parse({ ...tl, characters: tl.characters.map((c) => ({ ...c, age: "child" })) });
    const ks = toStaging({ tone: "adventure", sets: [room], shots: kids.scenes.map(() => ({ set: 0, camera: [{ at: 0, shot: "wide" }], actors: [{ who: kids.characters[0].id, at: 0, spot: "left" }] })) }, kids).staging;
    ok(ks.tone?.preset === "adventure" && playAll(kids, ks, 0).frames[0].tone.cap.people === 0, "tone: the player caps a shot with a child in it");
  }

  // ── eras (§1.7.1, §1.9.4) ──
  {
    const n: string[] = [];
    const e = readEras({ list: ["nostalgia", "y2k", "now"], default: "now", track: [{ shots: [0, 1], era: "nostalgia", year: 1978 }, { shots: [2, 2], era: "Y2K", year: 1999, in_shot: { to: "now", from_t: 0.2, to_t: 0.8, swap: ["a", "b", "c", "d", "e"] } }], bridges: { "1>2": "time_skip", "0>3": "portal", "2>3": "warp" }, hold: ["now", "zzz"] }, 5, n)!;
    ok(e.track[1].era === "y2k" && e.track[1].in_shot?.length === 1 && e.track[1].in_shot[0].swap.length === 4 && e.bridges?.["1>2"] === "time_skip" && Object.keys(e.bridges).length === 1 && e.hold?.join() === "now", "eras: in_shot as one object is a list of one; ≤ 4 swaps; only bridges between neighbours");
    ok(eraAt(e, 0).era === "nostalgia" && eraAt(e, 0).year === 1978 && Math.abs((eraAt(e, 2, 0.5).to?.blend ?? 0) - 0.5) < 1e-9 && eraAt(e, 2, 0.9).year === undefined && eraAt(e, 2, 0.9).era === "now" && eraAt(e, 2).bridge === "time_skip" && eraAt(e, 4).era === "now" && eraAt(undefined, 0).era === "timeless", "eras: the era per shot, a change blending inside a shot, the default after the track");
    ok(readEras({ list: ["a1", "b1", "c1", "d1", "e1", "f1", "g1"] }, 3, n)!.list.length === 6 && readEras("nostalgia", 3)!.list.join() === "nostalgia" && readEras(42, 3) === undefined, "eras: at most six per reel; v2's single era is a list of one");
    const { staging: st } = toStaging(base([{ era: "war71", year: 1971 }]), tl);
    ok(st.eras?.track[0]?.era === "war71" && st.eras.track[0].year === 1971 && playAll(tl, st, 0).frames[0].era.era === "war71" && playAll(tl, st, 0).frames[0].tone.cap.people === 0, "eras: a shot that names its era adds it to the track, and its lock caps the shot's tone");
  }

  // ── every other reserved field: kept when usable, dropped with a note, never a throw ──
  {
    const full = base([
      {
        bridge: "cut", crowds: [{ kind: "people", pool: "jatra_audience", count: 500, posture: "mixed_seated", formation: "rows", keys: [{ t: 0, state: "seated" }, { t: 0.6, state: "rise", ripple: { from: "door", ms: 300 } }] }, { kind: "vehicles", count: 24, region: "on(roof.seats)" }, { kind: "people" }],
        binds: [{ kind: "carry_person", who: [a, "ghost"], on: b, t: 0.2, d: 0.6 }, { kind: "tug", who: [a, b], on: "price.line@0.6", win: b }, { kind: "push", who: [a], on: "x" }],
        combat: { fighters: [a, b], t: 0.1, d: 0.8, beats: [{ by: b, move: "lockup", result: "hold" }, { by: a, move: "grapple", grapple: { kind: "slam", grip: ["waist", "thigh", "nose"], lift: 0.35, arc: "over_shoulder", land: "mat" }, result: "down_comic" }, { by: "stranger", move: "pin" }] },
        routine: { performers: [a, b, "m3"], grid: { bpm: 500, beatsPerBar: 4 }, formations: [{ bar: 4, shape: "line", transition: "weave" }, { bar: 0, shape: "v", lead: b }], moves: [{ bar: 0, beat: 9, who: "all", move: "pose_hit" }, { bar: 6, beat: 3, who: [b], move: "finger_heart", others: "hold" }] },
        overlay: [{ id: "price", kind: "chart", chart: "line", data: "script:price_series", layer: "stage", anchor: "wall_back", sockets: ["line@0.6"] }, { id: "cloud1", kind: "icon", icon: "rain_cloud", layer: "stage" }, { kind: "caption", layer: "stage", text: "x" }, { kind: "hologram" }],
        events: [{ t: 0.6, kind: "handoff", from: "cloud1", to: { kind: "weather", preset: "rain_local", over: a }, style: "pop_out" }, { t: 0.35, kind: "transform_set", to: "exam_hall", style: "spread" }, { t: 0.4, kind: "transform_set", to: "again" }, { t: 0.45, kind: "cam_detach", arc: "tumble" }, { t: 0.85, kind: "cam_contact", by: b, lens: "lick" }, { t: 0.9, kind: "handoff", from: "ghost", to: "prop" }],
        paints: [{ on: "door", image: "rickshaw_peacock_03", medium: "brush", order: "strokes", by: `${a}.r`, t: 0.1, d: 0.7, then: "dry" }, { on: "sofa", image: "second" }],
        writes: [{ on: "door", text: "প্রশ্ন ১ ক্ষ্ম র্ক ন্ত্র কি কে কৈ শ্রী ১২৩ এবং আরও অনেক অনেক লেখা যা চল্লিশ অক্ষরের বেশি", medium: "print", fx: [{ t: 0.4, kind: "glitch", rate: 9 }, { kind: "sparkle" }] }],
        cloth: [{ action: "fold", by: b, on: "sheet", t: 0.2, d: 0.5, result: "folded", sfx: ["cloth_flap"] }],
        panels: { layout: "split_v", merge: { t: 0.75 }, items: [{ era: "nostalgia", year: 1996, grade: "faded_grain", tone: { register: "warm" } }, { era: "now", year: 2026, grade: "clean", tone: { register: "silly" } }] },
        type: { source: "line:poem_3", unit: "word", layout: "path:aurora_curtain", entrance: "fly_in", emphasis: "stress", exit: "particles" },
        frame: { surfaces: ["right", "frame.bottom", "middle"] },
        lines: [{ who: a, text: "…", flow: { grid: "song", bars: [15, 12], syllablesPerBeat: 9, swing: 0.12 } }, { who: b, say: { mode: "sign", lang: "asl", gloss: ["you", "practice"], d: 2.4 }, caption: "You've been practising", flow: { bars: [1, 2] } }, { who: b, say: { mode: "sign" } }, { who: "ghost", text: "boo" }],
        water: { level: [[0, 0.1], [1, 0.4]], flow: 0.3, color: "#3366AA" },
        camera: [{ at: 0, shot: "two", mount: { to: `${a}.head`, offset: [0, 0.12, 0.05], preset: "gopro" }, pov: "gopro", waterline: "split", move: "dolly" }, { at: 0.5, shot: "wide", mount: "free" }, { at: 0.7, shot: "close", on: a, mount: "moon" }],
        actors: [{ who: a, at: 0, spot: "left", depth: 0.4, swim: true, on: "frame.right", age: 9, ghostShow: "eyes" }, { who: b, at: 0, spot: "right", controlledBy: "nobody" }],
        title: { text: "শিরোনাম", fx: [{ kind: "scramble", rate: 8 }] },
      },
      { id: "corridor", bridge: { kind: "stitch", run: "oner1" }, camera: [{ at: 0, shot: "wide", from: "prev_end" }], set: 0 },
      { bridge: { kind: "stitch" }, set: 1, camera: [{ at: 0, shot: "wide", from: "prev_end" }] },
      { bridge: "warp", gravity: { dir: [0, 0, 0] }, lines: [{ who: a, text: "hi" }] },
    ], { seed: "page-42/reel-7", tone: "spooky_comic", sound: { mix: "foley_first", music: "pop", tier: { contact: "recorded", beds: "nope", fallback: "procedural_flagged" } }, cast: [{ id: a, role: "uncle", voice: "bn_m_02", minor: false }, { id: "stranger" }], eras: { list: ["nostalgia", "now"], track: [{ shots: [0, 1], era: "nostalgia" }] } });
    full.sets = [room, { place: "outdoor", light: "evening", pieces: [] }] as typeof full.sets;
    let made: ReturnType<typeof toStaging> | null = null, threw = "";
    try { made = toStaging(full, tl); } catch (e) { threw = String(e); }
    ok(!!made && !threw, `v2: a direction with every reserved field, good and bad, is staged without a throw${threw ? ` (${threw})` : ""}`);
    if (!made) return;
    const { staging: st, notes } = made, s = st.shots[0];
    ok(typeof st.seed === "number" && st.tone?.preset === "spooky_comic" && st.sound?.mix === "foley_first" && st.sound.music === "none" && st.sound.tier?.contact === "recorded" && !st.sound.tier.beds && st.cast?.length === 1 && st.cast[0].role === "uncle", "v2 reel: a seed from any string, the tone preset, foley-first sound with no music, the cast record of known people");
    ok(s.crowds?.length === 2 && s.crowds[0].count === 200 && s.crowds[0].posture === "mixed_seated" && s.crowds[0].keys[1].ripple?.from === "door" && s.crowds[1].count === 24 && s.crowds[1].pool === "traffic" && s.crowds[1].keys[0].state === "stream", "v2 crowds: ≤ 2, counts clamped, posture and ripple kept, a vehicle crowd defaults to streaming traffic");
    ok(s.binds?.length === 2 && s.binds[0].grapple === "shoulder_ride" && s.binds[0].who.join() === a && s.binds[1].win === b, "v2 binds: ≤ 2, only the cast, carry_person defaults to a shoulder ride");
    ok(s.combat?.beats.length === 2 && s.combat.beats[1].grapple?.kind === "slam" && s.combat.beats[1].grapple.grip?.join() === "waist,thigh", "v2 combat: beats by the fighters only; a grapple with its known grips");
    ok(s.routine?.performers.join() === `${a},${b}` && s.routine.grid.bpm === 220 && s.routine.formations[0].bar === 0 && s.routine.formations[0].lead === b && s.routine.moves[0].beat === 4, "v2 routine: performers from the cast, tempo and beats clamped, formations in bar order");
    ok(s.overlay?.length === 3 && s.overlay.filter((o) => o.layer === "stage").length === 2 && s.overlay[0].illustrative === false && s.overlay[0].sockets?.join() === "line@0.6" && notes.some((n) => /unknown overlay "hologram"/.test(n)), "v2 overlays: ≤ 2 on the stage layer, a chart is data unless marked an illustration, an unknown kind dropped");
    ok(s.events?.map((e) => e.kind).join() === "transform_set,cam_detach,handoff,cam_contact" && notes.some((n) => /second one/.test(n)), "v2 events: one transform, one camera detach, a handoff from an overlay on screen; the rest dropped with notes");
    ok(s.paints?.length === 1 && s.paints[0].by === `${a}.r` && s.writes?.[0].text.length && s.writes[0].fx?.length === 1 && s.writes[0].fx[0].rate === 2 && s.title?.fx?.[0].kind === "scramble", "v2 paints and writes: one paint, a glitch at most twice a second, effects on titles");
    const segs = [...new Intl.Segmenter("bn", { granularity: "grapheme" }).segment(s.writes![0].text)].length;
    ok(segs === 40 && notes.some((n) => /at most 40 letters/.test(n)), "v2 writes: at most 40 letters, cut on grapheme clusters (never inside a conjunct)");
    ok(s.cloth?.[0].action === "fold" && s.cloth[0].cover === "smear" && s.panels?.items.length === 2 && !s.panels.items[1].tone && s.panels.items[0].tone?.register === "warm" && s.type?.layout === "path:aurora_curtain" && s.frame?.surfaces.join() === "right,bottom", "v2 cloth, panels, type, frame: smear by default, a panel's own tone, a type path, frame surfaces");
    ok(s.lines?.length === 2 && s.lines[0].flow?.bars?.join() === "12,15" && s.lines[0].flow.syllablesPerBeat === 4 && s.lines[1].say?.mode === "sign" && !s.lines[1].flow && s.lines[1].say.lang === "ASL" && notes.some((n) => /signed line with no caption/.test(n)), "v2 lines: a beat flow clamped; a signed line keeps its caption and drops the flow; one with no caption is dropped");
    ok(Array.isArray(s.water?.level) && s.water.color === "#3366aa" && s.cam[0].mount?.preset === "gopro" && s.cam[0].pov === "GOPRO" && s.cam[0].waterline === "split" && !s.cam.slice(1).some((c) => c.mount) && notes.some((n) => /"moon"/.test(n)), "v2 camera: one mount per shot on somebody in the cast, pov and waterline kept");
    const ka = s.actors?.[a]?.[0], kb = s.actors?.[b]?.[0];
    ok(ka?.depth === 0.4 && ka.swim === true && ka.on === "frame.right" && ka.age === 9 && ka.ghostShow === "eyes" && kb && !("controlledBy" in kb), "v2 actors: water depth, swim, a frame surface, age; control by somebody not in the cast is dropped");
    ok(st.shots[1].id === "corridor" && st.shots[1].bridge?.run === "oner1" && st.shots[1].cam[0].from === "prev_end" && st.shots[2].bridge?.via === "whip" && !st.shots[3].bridge && !st.shots[3].gravity, "v2 stitch: a run in one place carries the camera; into another place it gets a whip; an unknown bridge and an empty gravity are dropped");
    ok(JSON.stringify(cleanStaging(st, tl.characters).staging) === JSON.stringify(st), "v2: a validated staging validates to itself (stored stagings are re-checked without drift)");
    // and it plays: every frame of every shot, every new number finite
    let playErr = "";
    try {
      for (let i = 0; i < st.shots.length; i++) for (const f of playAll(tl, st, i, 3).frames) if (![f.timeOfDay, f.weatherIntensity, f.set.roll, f.set.sink, f.seed].every(Number.isFinite)) throw new Error(`shot ${i}: a number is not finite`);
    } catch (e) { playErr = String(e); }
    ok(!playErr, `v2: the full staging plays every frame${playErr ? ` (${playErr})` : ""}`);
  }

  // ── rules on grapples, minors and cloth ──
  {
    const kids = SceneTimelineSchema.parse({ ...tl, characters: tl.characters.map((c) => ({ ...c, age: "child" })) });
    const [k1, k2] = kids.characters.map((c) => c.id);
    const adultCast = { cast: [{ id: k1, minor: false }] };
    const dir = (top: Record<string, unknown>, shot: Record<string, unknown>) => ({ ...top, sets: [room], shots: kids.scenes.map((_, i) => ({ set: 0, camera: [{ at: 0, shot: "wide" }], actors: [{ who: k1, at: 0, spot: "left" }, { who: k2, at: 0, spot: "right" }], ...(i === 0 ? shot : {}) })) });
    const r1 = toStaging(dir({ ...adultCast, tone: "adventure" }, { binds: [{ kind: "carry_person", who: [k1], on: k2, grapple: "piggyback" }, { kind: "lift", who: [k1], on: k2, grapple: "throw" }], combat: { fighters: [k1, k2], beats: [{ by: k1, move: "grapple", grapple: { kind: "slam" } }, { by: k2, move: "dodge" }] }, cloth: [{ action: "sari_wrap", by: k1, on: k2 }] }), kids);
    const s = r1.staging.shots[0];
    ok(s.binds?.length === 1 && s.binds[0].grapple === "piggyback" && s.combat?.beats.length === 1 && s.combat.beats[0].move === "dodge" && !s.cloth && r1.notes.some((n) => /never thrown, slammed or tackled/.test(n)) && r1.notes.some((n) => /on a child/.test(n)), "rules: an adult may carry a child, never throw or slam one; no dressing on a child");
    const r2 = toStaging(dir({ tone: "gentle" }, { binds: [{ kind: "lift", who: [k1], on: "door", grapple: "lift" }, { kind: "carry_person", who: [k2], on: "door" }] }), kids);
    ok(r2.staging.shots[0].binds?.length === 1 && r2.staging.shots[0].binds[0].grapple === "shoulder_ride" && r2.notes.some((n) => /more intensity/.test(n)), "rules: a gentle reel shows carries but not lifts and throws");
    const r3 = toStaging(dir({ tone: "comic" }, { binds: [{ kind: "carry_person", who: [k1], on: "door" }, { kind: "carry_person", who: [k2], on: "door" }] }), kids);
    ok(r3.staging.shots[0].binds?.length === 1 && r3.notes.some((n) => /one active grapple/.test(n)), "rules: one active grapple per shot");
  }

  // ── junk everywhere: never a throw, in the validator, the re-check or the player ──
  {
    const junk: unknown[] = [null, 7, "x", [], [null, 3, "y"], { kind: 1 }, { t: "nope", keys: {} }, [{ t: NaN, v: Infinity }], true];
    let err = "";
    for (const j of junk) {
      try {
        const shot: Record<string, unknown> = {};
        for (const k of [...SHOT_V2_FIELDS, "era", "set_motion", "cloth_action", "overlays"]) shot[k] = j;
        const st = toStaging(base([shot, { camera: [{ at: 0, shot: "wide", mount: j, view: j, from: j, waterline: j }], actors: [{ who: a, at: 0, spot: "left", visibleIn: j, lookIn: j, controlledBy: j, scale: j, depth: j, age: j }] }], { seed: j, eras: j, tone: j, sound: j, cast: j }), tl).staging;
        cleanStaging({ ...st, tone: j, eras: j, shots: st.shots.map((x) => ({ ...x, curves: j, setMotion: j, crowds: j })) } as unknown as Staging, tl.characters);
        for (let i = 0; i < 2; i++) playAll(tl, st, i, 11);
        playAll(tl, { ...st, shots: st.shots.map((x) => ({ ...x, curves: j, setMotion: j, gravity: j, water: j, timeOfDay: j })) } as unknown as Staging, 0, 11);
      } catch (e) { err = `${JSON.stringify(j)}: ${String(e)}`; break; }
    }
    ok(!err, `v2: junk in every new field never throws (validator, re-check, player)${err ? ` (${err})` : ""}`);
  }
}
