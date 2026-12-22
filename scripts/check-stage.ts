/**
 * Checks the stage engine's contract without drawing anything:
 *  - every piece of the set kit can be drawn in 2D, and laid out without overlap;
 *  - a direction with mistakes in it is repaired, not rejected;
 *  - a timeline nobody directed still gets a staging;
 *  - every art style on offer has an art style behind it;
 *  - the studio (src/lib/studio) repairs what its staff answer, and stages a reel whatever the provider does.
 *   npx tsx scripts/check-stage.ts
 */
import { LAUNCH_TEMPLATES, SceneTimelineSchema, TEMPLATE_IDS, type TemplateId } from "../src/remotion/schema";
import { LOOKS } from "../src/remotion/looks";
import { scene3D } from "../src/remotion/stage3d/lazy";
import { WRITING } from "../src/lib/looks";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { BASE, CM, FLOOR, PIECES, frameOf, layoutSet, partOver, W } from "../src/remotion/stage/catalog";
import { DEMO_BUILDS } from "./demo-builds";
import { plainStaging, toStaging } from "../src/remotion/stage/direct";
import { playScene } from "../src/remotion/stage/play";
import { computeTimelineMeta } from "../src/remotion/utils";
import { ART } from "../src/remotion/stage/pieces";
import { POSES } from "../src/remotion/stage/rig";
import { ART_STYLES } from "../src/remotion/stage/styles";
import nodeOs from "node:os";
import nodePath from "node:path";

// the studio checks below run freshness; keep its page memory in a scratch file, not the real .demo memory,
// so this check never changes what later reels see (and earlier runs never change what this check sees)
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-stage-freshness-${process.pid}.json`);
import { CharacterSchema } from "../src/remotion/schema";
import { BuildSchema, LookSchema, USES } from "../src/remotion/stage/design";
import { runStudio, STAFF, type Caller } from "../src/lib/studio";
import { artFallback, resolveLook } from "../src/lib/studio/art";
import { BlockingSchema, repairRun } from "../src/lib/studio/blocking";
import { repairBrief, seedBrief, SupervisorSchema } from "../src/lib/studio/brief";
import { allowedColours, boxBuild, BuilderSchema, buildFallback, repairBuild } from "../src/lib/studio/builds";
import { codeCamera, repairCamera } from "../src/lib/studio/camera";
import { assignSlots, CastingSchema, lookFromCharacter, repairLook, SKIN_TONES, voiceLine } from "../src/lib/studio/casting";
import { MAX_PIECES, PALETTES, surfacesFor, WALLS } from "../src/lib/studio/palettes";
import { lightFor, repairPlacement } from "../src/lib/studio/sets";
import { checkContractV2 } from "./check-stage-v2";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };

ok(Object.keys(PIECES).every((k) => k === "thing" || ART[k]), "every kit piece has a 2D drawing");
const ids = [...TEMPLATE_IDS] as TemplateId[];
ok(ids.every((s) => LOOKS[s]?.id === s), "every art style is described in its own file, under its own id");
ok(ids.every((s) => (LOOKS[s].threeD ? !!scene3D(s) && !ART_STYLES[s] : !!ART_STYLES[s] && !scene3D(s))), "every 2D art style has its own drawing style, every 3D one its own stage");
ok(new Set(LAUNCH_TEMPLATES).size === LAUNCH_TEMPLATES.length && LAUNCH_TEMPLATES.every((s) => ids.includes(s)), "every art style on offer plays on the stage");
ok(ids.every((s) => SAMPLE_TIMELINES[s].template === s && WRITING[s].palettes.length >= 3 && WRITING[s].guide.staging.length > 0), "every art style has a sample, palettes and a staging guide");

const room = layoutSet({ place: "room", light: "night", wall: "#bfe0d2", floor: "#b9644c", backdrop: "none", pieces: [{ id: "bed", kind: "bed", x: 30 }, { id: "door", kind: "door", x: 86 }, { id: "sofa", kind: "sofa", x: 50 }, { id: "window", kind: "window", x: 84 }, { id: "clock", kind: "clock", x: 60 }] });
const back = room.placed.filter((p) => p.def.row === "back").sort((a, b) => a.x - b.x);
ok(back.every((p, i) => i === 0 || p.x >= back[i - 1].x + back[i - 1].w), "back pieces never overlap");
ok(back.reduce((s, p) => s + p.w, 0) <= W + 60, "an over-full set drops what does not fit");
ok(!room.placed.some((p) => p.kind === "window" && back.some((b) => b.def.tall && p.x < b.x + b.w && p.x + p.w > b.x)), "nothing hangs above a door");
ok(room.spots["bed.lie"]?.kind === "lie" && room.spots["door.in"] && room.spots.center, "pieces bring their own spots");

const base = SceneTimelineSchema.parse(Object.values(SAMPLE_TIMELINES)[0]);
const cast = base.characters.map((c) => c.id);
const { staging, notes } = toStaging({
  sets: [{ place: "room", light: "night", wall: "#101010", floor: "#b9644c", pieces: [{ id: "bed", kind: "bed", x: 30 }, { id: "door", kind: "door", x: 86 }, { kind: "spaceship", x: 50 }] }],
  shots: base.scenes.map((_, i) => ({ set: 0, say: i ? "nobody" : cast[0], camera: [{ at: 0, shot: i ? "two" : "wide" }, { at: 0.5, shot: "close", on: "ghost-of-nobody" }],
    actors: i ? [{ who: cast[1] ?? cast[0], at: 0.1, spot: "door.in", act: "handsHips" }] : [{ who: cast[0], at: 0, spot: "bed.sleep", act: "phone", mood: "furious" }, { who: "stranger", at: 0, spot: "center" }] })),
}, base);
ok(staging.shots.length === base.scenes.length, "one shot per scene");
ok(staging.sets[0].pieces.every((p) => PIECES[p.kind]), "an unknown piece is left out");
ok(staging.sets[0].wall !== "#101010", "a wall too dark to read is lifted");
ok(staging.shots[0].actors?.[cast[0]]?.[0].at === "bed.lie" && staging.shots[0].actors?.[cast[0]]?.[0].pose === "liePhone", "an unknown spot becomes the nearest one, and the pose fits the furniture");
ok(!staging.shots[0].actors?.stranger, "somebody not in the cast is left out");
ok(staging.shots.every((s) => s.cam.every((c) => c.size !== "two" || Object.keys(s.actors ?? {}).length + 1 >= 2)), "the camera never frames two people who are not there");
ok(staging.shots.slice(1).every((s) => s.say === null), "a line from somebody off stage is narrated");
ok(base.scenes.length < 2 || !cast[1] || staging.shots[1].setKeys?.some((k) => k.piece === "door" && (k.open ?? 0) > 0.5), "a door opens for whoever walks through it");
ok(staging.shots.every((s) => Object.values(s.actors ?? {}).every((ks) => ks.every((k) => !k.pose || POSES[k.pose]))), "every pose asked for exists");
ok(notes.length > 0, "what was put right is reported");

// ── pieces designed for the script (design.ts): every use lays out, brings its spots, and survives the check ──
{
  const byId = Object.fromEntries(DEMO_BUILDS.map((b) => [b.id, b]));
  const plan = (place: "room" | "outdoor", ids: [string, number][]) => ({ place, light: "day" as const, wall: "#dfeee8", floor: "#c9b79c", backdrop: place === "room" ? "none" as const : "city" as const, pieces: ids.map(([id, x]) => ({ id, kind: "built", build: id, x })) });
  const ward = layoutSet(plan("room", [["hospitalbed", 34], ["doorway", 88], ["wallclock", 60]]), {}, byId);
  const shop = layoutSet(plan("room", [["counter", 30], ["chair", 68], ["treadmill", 90]]), {}, byId);
  const road = layoutSet(plan("outdoor", [["rickshaw", 40], ["streetlamp", 90], ["wallclock", 50]]), {}, DEMO_BUILDS);
  const apart = (l: typeof ward) => { const b = l.placed.filter((p) => p.def.row === "back").sort((p, q) => p.x - q.x); return b.every((p, i) => (i === 0 || p.x >= b[i - 1].x + b[i - 1].w + 30) && p.x >= 0 && p.x + p.w <= W); };
  ok(ward.placed.length === 3 && road.placed.length === 2 && shop.placed.filter((p) => p.def.row === "back").length === 2, "designed pieces are placed; what does not fit, or hangs where there is no wall, is left out");
  ok(apart(ward) && apart(shop) && apart(road), "designed pieces never overlap and stay on the stage");
  ok(ward.spots["hospitalbed.lie"]?.kind === "lie" && ward.spots["hospitalbed.sit"]?.kind === "sit" && ward.spots["hospitalbed.front"], "a designed bed: lie, sit on its edge, stand by it");
  ok(ward.spots["doorway.in"]?.clip && ward.spots["doorway.outside"]?.clip && ward.spots["doorway.in"].clip!.h > 600, "a designed doorway: in and outside, seen only through its opening");
  ok(ward.placed.find((p) => p.id === "wallclock")?.def.row === "wall" && ward.marks.wallclock.y < 700 && !ward.spots["wallclock.front"], "a designed wall piece hangs on the wall, with a camera mark and no spots");
  ok(shop.spots["counter.behind"]?.kind === "stand" && shop.spots["counter.behind"].layer === "counter" && shop.spots["chair.sit"]?.kind === "sit", "a designed counter is served from behind; a designed chair is sat on");
  const seat = shop.spots["chair.sit"], chairP = shop.placed.find((p) => p.id === "chair")!;
  ok(seat && Math.abs(FLOOR + BASE - seat.y - 46 * CM) < 30 && seat.x > chairP.x && seat.x < chairP.x + chairP.w, "a 46 cm seat is at a seated hip (the rig's shin), inside the chair");
  ok(road.spots["rickshaw.seat"]?.kind === "sit" && road.spots["rickshaw.driver"]?.kind === "sit" && road.spots["rickshaw.driver"].x > road.spots["rickshaw.seat"].x, "a designed vehicle: passenger seat and driver, driver in front");
  ok(!road.spots["streetlamp.sit"] && road.spots["streetlamp.front"] && road.marks.streetlamp, "decor has no spots of its own, only a place to stand by it and a camera mark");
  ok(Math.abs(frameOf(byId.doorway).hpx - 214 * CM) < 2 && frameOf(byId.doorway).hpx > 536 * 1.1 + 40, "a 2 m door clears a standing head");
  ok(DEMO_BUILDS.every((b) => b.parts.some((s) => partOver(b, s)) === ["bed", "counter", "vehicle"].includes(b.use)), "beds, counters and vehicles have a near side drawn over whoever uses them");

  const tl = SceneTimelineSchema.parse({ ...Object.values(SAMPLE_TIMELINES)[0], builds: DEMO_BUILDS });
  const who = tl.characters.map((c) => c.id);
  const made = toStaging({
    sets: [{ place: "room", light: "day", pieces: [{ id: "tv", kind: "built", build: "nosuchbuild", x: 10 }, { id: "clock", kind: "built", build: "wallclock", x: 60 }, { id: "bed", kind: "built", build: "hospitalbed", x: 34 }, { kind: "doorway", x: 88 }] }],
    shots: tl.scenes.map((_, i) => ({ set: 0, camera: [{ at: 0, shot: "wide" }], actors: i ? [{ who: who[1] ?? who[0], at: 0.1, spot: "doorway.enter" }] : [{ who: who[0], at: 0, spot: "hospital_bed.sleep", act: "idle" }, { who: who[1] ?? "x", at: 0, spot: "hospitalbed.chair" }] })),
  }, tl);
  const ps = made.staging.sets[0].pieces;
  ok(ps.length === 3 && ps.every((p) => p.kind === "built" && byId[p.build ?? ""]), "a designed piece is kept when its design exists, and a piece named after a design is that design");
  ok(ps[0].id === "bed" || ps[0].id === "doorway", "the pieces the action uses are placed first");
  ok(made.staging.shots[0].actors?.[who[0]]?.[0].at === "bed.lie" && made.staging.shots[0].actors?.[who[0]]?.[0].pose === "lie", "a loosely named spot on a designed piece is found (hospital_bed.sleep is bed.lie)");
  ok(!who[1] || made.staging.shots[0].actors?.[who[1]]?.[0].at === "bed.sit", "bed.chair is bed.sit");
  ok(!who[1] || tl.scenes.length < 2 || made.staging.shots[1].actors?.[who[1]]?.some((k) => k.at === "doorway.in"), "doorway.enter is doorway.in");
}

for (const [id, t] of Object.entries(SAMPLE_TIMELINES)) {
  const tl = SceneTimelineSchema.parse(t);
  const st = plainStaging(tl);
  ok(st.shots.length === tl.scenes.length && st.sets.length === 1, `${id}: an undirected timeline gets a staging`);
}

// ───────────── the studio (src/lib/studio): repairs and fallbacks ─────────────
const HEX = /^#[0-9a-f]{6}$/i;
const far = (a: string, b: string) => { const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const [x, y] = [p(a), p(b)]; return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
for (const [style, list] of Object.entries(PALETTES)) {
  ok(list.length >= 2 && list.every((p) => p.clothes.length === 6 && [...p.clothes, ...p.bottoms, p.accent, ...Object.values(WALLS[p.walls]).flat()].every((c) => HEX.test(c))), `${style}: every palette parses`);
  ok(list.every((p) => p.clothes.every((a, i) => p.clothes.every((b, j) => i === j || far(a, b) > 55))), `${style}: six clothes colours nobody can confuse`);
  ok(new Set(list.map((p) => p.id)).size === list.length && MAX_PIECES[style as keyof typeof MAX_PIECES] <= 4, `${style}: palette ids are unique and sets stay sparse`);
}
const two = surfacesFor(PALETTES.toonWorld[0], [{ kind: "gym", indoor: true }, { kind: "bedroom", indoor: true }, { kind: "street", indoor: false }]);
ok(two[0].wall !== two[1].wall && two[0].floor !== two[1].floor, "two rooms of one reel are painted in different hues, each by its kind of place");
ok(JSON.stringify(assignSlots(["c2", "c2", "banana", undefined, "c2"])) === JSON.stringify([1, 2, 3, 4, 5]) && new Set(assignSlots(["c1", "c1", "c1", "c1", "c1", "c1"])).size === 6, "a duplicate clothes slot is reassigned");

const night = { id: "p1", name: "bedroom", kind: "bedroom" as const, indoor: true, time: "night" as const, backdrop: "none" as const, pieces: [] };
const bs = (line: string, emotion = "neutral") => ({ line, speaker: "", narrated: true, place: 0, present: [], emotion: emotion as never, beat: "build" as const, focus: "", event: "none" as const });
ok(lightFor(night, [bs("সে ঘুমিয়ে পড়ল")]).light === "night" && lightFor(night, [bs("সবাই মিলে খাচ্ছে")]).light === "lit", "lightFor: a night somebody sleeps in is dark, any other night indoors is lit");
ok(lightFor({ ...night, indoor: false }, [bs("x")]).light === "night" && lightFor({ ...night, time: "evening" }, [bs("x")]).light === "evening" && lightFor({ ...night, time: "day" }, [bs("x")]).light === "day", "lightFor: outdoors and other times of day");

const cam = codeCamera([
  { onStage: ["a"], say: null, beat: "hook", focus: "a", event: "none", emotion: "neutral", inserts: ["bed"], line: "", newPlace: true },
  { onStage: ["a", "b"], say: "b", beat: "build", focus: "bed", event: "none", emotion: "angry", inserts: ["bed"], line: "", newPlace: false },
  { onStage: ["a", "b"], say: "a", beat: "payoff", focus: "a", event: "none", emotion: "happy", inserts: ["bed"], line: "", newPlace: false },
  { onStage: [], say: null, beat: "build", focus: "", event: "none", emotion: "neutral", inserts: [], line: "", newPlace: false },
]);
ok(cam[0][0].shot === "wide" && cam[0][1].on === "a", "codeCamera: a new place opens wide, then goes in");
ok(cam[1][0].shot === "insert" && cam[1][0].on === "bed" && cam[1][1].on === "b", "codeCamera: the piece the line is about is shown, then the speaker");
ok(cam[2][cam[2].length - 1].shot === "close" && cam[2][cam[2].length - 1].on === "b" && cam[3][0].shot === "wide", "codeCamera: the payoff ends on the face that reacts; an empty stage is a wide");
const fixed = repairCamera([{ n: 1, camera: [{ at: 0, shot: "close", on: "a", angle: "low" }] }, { n: 2, camera: [{ at: 0, shot: "close", on: "a", angle: "low" }] }], cam.slice(0, 2).map((_, i) => ({ onStage: ["a"], say: "a", beat: "build", focus: "", event: "none", emotion: "neutral", inserts: [], line: "", newPlace: i === 0 })));
ok(fixed[0][0].shot === "wide" && !(fixed[1][0].shot === "close" && fixed[1][0].angle === "low"), "repairCamera: a new place gets its wide, and no framing repeats across a cut");

// the Set Builder's answer is put right
const look0 = resolveLook(seedBrief(base), artFallback(base.template));
const order = { id: "parkbench", what: "wooden park bench", use: "seat" as const, size: "medium" as const, usedBy: [0] };
const bench = repairBuild(BuilderSchema.parse({ use: "seat", places: 3, seatHeight: 400, seatX: [0, 5], parts: [
  { shape: "cube", at: [300, 80, 20], size: [120, 6, 40], color: "#123456" }, { shape: "box", at: [300, 110, 2], size: [120, 40, 4], color: "not a colour" },
  { shape: "cylinder", at: [250, 55, 20], size: [6, 50, 6], color: "#7a4e2d" }, { shape: "box", at: ["x", 1, 2], size: [1, 1, 1], color: "#ffffff" }, { shape: "box", at: [0, 0, 0], size: [0, 5, 5] },
] }), order, allowedColours(look0));
ok(!!bench && BuildSchema.safeParse(bench).success && bench.parts.length === 3, "repairBuild: bad parts are dropped and the build fits the contract");
ok(!!bench && bench.size[0] === 120 && Math.abs(bench.size[1] - 100) < 1 && bench.parts.every((p) => Math.abs(p.at[0]) <= 60 && p.at[1] - p.size[1] / 2 >= -0.5), "repairBuild: centred, stood on the floor, size measured from its parts");
ok(!!bench && bench.parts.every((p) => allowedColours(look0).includes(p.color)), "repairBuild: only the reel's own colours");
ok(!!bench && bench.places === 2 && bench.seatHeight! <= 100 && bench.seatX!.length === 2 && bench.seatX![1] - bench.seatX![0] >= 60, "repairBuild: seats at a sensible height, inside the piece, 60 cm apart");
ok(repairBuild(BuilderSchema.parse({ parts: "lol" }), order, allowedColours(look0)) === null, "repairBuild: nothing to draw is no build");
for (const use of USES) { const b = boxBuild({ ...order, use }, look0); ok(BuildSchema.safeParse(b).success && b.use === use, `boxBuild: a ${use} stand-in fits the contract`); }
ok(buildFallback({ ...order, id: "bed", what: "bed with pillow", use: "bed" }, night, look0).kit === "bed" && !!buildFallback({ ...order, id: "treadmill", what: "gym treadmill", use: "decor" }, night, look0).build, "a piece nobody built is the kit's when the kit has one, else a labelled box");

// casting
const person = SceneTimelineSchema.parse({ ...Object.values(SAMPLE_TIMELINES)[0] }).characters[0] ?? CharacterSchema.parse({ id: "rafi", hair: "short", top: "shirt", bottom: "pants" });
const drawn = repairLook(CastingSchema.parse({ look2: { height: 9, skin: "#00ff00", hair: [{ shape: "circle", at: [0, -0.5], size: [2, 1], color: "#000000" }, { shape: "blob", at: "no", size: [1, 1] }], face: [{ shape: "ring", at: [99, 0], size: [0.5, 0.5], color: "#111111" }], top: { color: "#abcdef", length: "floor" }, extras: [{ on: "nose", what: "x", marks: [] }] } }).look2, person, "a person", look0.clothes[2], look0);
ok(LookSchema.safeParse(drawn).success && drawn.top.color === look0.clothes[2] && SKIN_TONES.includes(drawn.skin) && drawn.hair.length >= 1 && drawn.face[0].at[0] <= 2.5 && drawn.height >= 0.55 && drawn.height <= 1.2 && [...drawn.hair, ...drawn.face].every((m) => /^#[0-9a-f]{6}$/.test(m.color)), "repairLook: clamped, natural skin, the top in its palette slot");
ok(LookSchema.safeParse(lookFromCharacter(person)).success, "lookFromCharacter: the old fields make a valid look");
const vl = voiceLine({ pitch: "high", pace: "fast", energy: "lively", brief: "a 7 years old boy, cheeky" }, "male", "child");
ok(vl.length <= 200 && !/\b(child|years old|\d)\b/i.test(vl) && voiceLine({ pitch: "low", pace: "slow", energy: "gruff", brief: "" }, "male", "old").includes("elderly"), "voiceLine: one safe sentence per voice");

// the Supervisor's brief is put right
const story = SceneTimelineSchema.parse({ ...Object.values(SAMPLE_TIMELINES).find((t) => (t.characters ?? []).length >= 2)!, template: "stickman" });
const [c1, c2] = story.characters.map((c) => c.id);
// light, energy, weather, words on screen and a lift: written the Director's way ("at"), repaired, and played
{
  const { staging: fx } = toStaging({
    sets: [{ place: "outdoor", light: "night", pieces: [{ id: "rickshaw", kind: "rickshaw", x: 25 }, { id: "lamp", kind: "lamp", x: 85 }] }],
    shots: story.scenes.map((_, i) => i ? { set: 0, camera: [{ at: 0, shot: "wide" }] } : {
      set: 0, say: c2, camera: [{ at: 0, shot: "wide" }],
      actors: [{ who: c1, at: 0, spot: "rickshaw.seat" }, { who: c2, at: 0, spot: "right" }],
      actions: [{ at: 0.5, kind: "lift", to: "rickshaw" }, { at: 0.6, kind: "lift", to: "nothing-here" }],
      vfx: [{ at: 0.2, kind: "bolt", from: c2, to: c1, color: "dark purple" }, { at: 0.3, kind: "beam", from: c2 }, { at: -0.5, d: 9, kind: "shield", from: c1, to: "ghost" }, { at: 0.4, kind: "confetti" }, { at: 0.5, kind: "steam", from: "lamp" }, ...Array.from({ length: 5 }, () => ({ at: 0.9, kind: "sparks", from: c2 }))],
      weather: "thunderstorm", title: { at: 2, text: "x".repeat(120) },
    }),
  }, story);
  const sh = fx.shots[0], v = sh.vfx ?? [];
  ok(v.length === 6 && v[1].kind === "bolt" && v[1].t === 0.2 && v[1].color === "#492973", "effects written with \"at\" are kept in order, at most six, with a named colour");
  ok(v.find((e) => e.kind === "shield")?.t === 0 && v.find((e) => e.kind === "shield")?.d === 1 && !v.find((e) => e.kind === "shield")?.to, "an effect's time and length are clamped, and a name nobody has is dropped");
  ok(v[2].kind === "sparks" && !v[2].to, "a beam with nothing to strike becomes sparks where it starts");
  ok(!v.some((e) => (e.kind as string) === "confetti") && v.some((e) => e.kind === "steam" && e.from === "lamp"), "an unknown effect is left out; one at a set piece is kept");
  ok(sh.weather === "storm" && sh.title?.t === 0.9 && sh.title.text.length === 80, "the weather is read in plain words; a title is trimmed and shown before the end");
  ok(sh.actions?.length === 1 && sh.actions[0].kind === "lift" && sh.actions[0].to === "rickshaw", "a lift of a piece is kept; a lift of nothing is left out");
  const tl = { ...story, staging: fx };
  const dur = computeTimelineMeta(tl, null).sceneFrames[0];
  const before = playScene(tl, tl.scenes[0], 0, Math.round(dur * 0.4), dur, 0), after = playScene(tl, tl.scenes[0], 0, dur - 1, dur, 0);
  const rider0 = before.actors.find((a) => a.who === c1)!, rider1 = after.actors.find((a) => a.who === c1)!, other = after.actors.find((a) => a.who === c2)!;
  ok(!before.act.lifted.rickshaw && after.act.lifted.rickshaw?.dy > 2000 && Math.abs(rider0.y - rider1.y - after.act.lifted.rickshaw.dy) < 1 && !other.lift, "a piece that lifts is out of the top of the picture by the end, its rider with it, nobody else");
  ok(!after.targets.has("rickshaw"), "a piece that lifts is not a target the people step back from");
}
const gymRaw = {
  places: [{ id: "p1", name: "gym", kind: "gym", indoor: false, time: "day", pieces: [
    { id: "wall poster", what: "motivation poster", use: "wall", usedBy: [] }, { id: "plant", what: "potted plant", use: "decor", usedBy: [] },
    { id: "Dumbbell Rack", what: "dumbbell rack with weights", use: "decor", size: "medium", usedBy: [1] }, { id: "treadmill", what: "gym treadmill", use: "machine", usedBy: [2] },
    { id: c1, what: "a person", use: "decor", usedBy: [1] }, { id: "watercooler", what: "water cooler", use: "decor", usedBy: [] },
  ] }, { id: "p9", name: "unused road", kind: "street", pieces: [{ id: "teastall", what: "tea stall", use: "counter" }] }],
  roster: [{ id: c1, kind: "prop" }],
  scenes: story.scenes.map((_, i) => ({ n: i + 1, place: "p1", present: [c1, c2, "stranger", c1], emotion: "furious", beat: "hook", focus: i === 1 ? "treadmill" : c1, event: i === 0 ? "knock" : "none" })).slice(0, story.scenes.length - 1),
};
const seedS = seedBrief(story);
const gym = repairBrief(SupervisorSchema.parse(gymRaw), seedS, story)!;
ok(gym.places.length === 1 && gym.places[0].indoor && gym.scenes.length === story.scenes.length, "repairBrief: unused places go, a gym is indoors, one brief scene per script scene");
ok(gym.places[0].pieces.length <= MAX_PIECES.stickman && ["dumbbellrack", "treadmill"].every((id) => gym.places[0].pieces.some((p) => p.id === id)) && !gym.places[0].pieces.some((p) => p.id === c1), "repairBrief: pieces within the style's budget, what the scenes use kept first, a person is never a piece");
ok(gym.places[0].pieces.some((p) => p.use === "doorway"), "repairBrief: where somebody knocks there is a door");
{
  const { outdoorsWhereNamed, guessKind } = await import("../src/lib/studio/brief");
  const pc = (id: string, what: string) => ({ id, what, use: "decor" as const, size: "large" as const, usedBy: [0] });
  const rock = outdoorsWhereNamed({ id: "p1", name: "lighthouse rock", kind: "living", indoor: true, time: "evening", backdrop: "none", pieces: [pc("lighthouse", "tall lighthouse on a rock"), pc("jetty", "wooden jetty"), { ...pc("clock", "wall clock"), use: "wall" }] });
  ok(!rock.indoor && rock.kind === "river" && rock.backdrop !== "none" && !rock.pieces.some((c) => c.use === "wall"), `a "lighthouse rock" the brief called a living room is an outdoor water place (${rock.kind})`);
  ok(guessKind("lighthouse rock") !== "living", "a lighthouse is not a house: the living-room words need the whole word");
  const inside = outdoorsWhereNamed({ id: "p1", name: "inside the lighthouse", kind: "living", indoor: true, time: "night", backdrop: "none", pieces: [pc("lamp", "the great lamp")] });
  ok(inside.indoor, "inside the lighthouse stays a room");
  const room = outdoorsWhereNamed({ id: "p1", name: "Mina's sitting room", kind: "living", indoor: true, time: "day", backdrop: "none", pieces: [pc("painting", "a painting of the sea")] });
  ok(room.indoor && room.kind === "living", "a sitting room with a painting of the sea stays a sitting room");
  const meadow = outdoorsWhereNamed({ id: "p1", name: "the hill meadow", kind: "other", indoor: true, time: "day", backdrop: "none", pieces: [] });
  ok(!meadow.indoor && meadow.kind === "field", "a hill meadow left indoors is a field");
}
ok(gym.scenes.every((s) => s.present.length <= 3 && s.present.every((w) => [c1, c2].includes(w)) && (!s.speaker || !story.characters.some((c) => c.id === s.speaker) || s.present.includes(s.speaker))), "repairBrief: only the cast is seen, and the speaker is in the scene");
ok(gym.roster.find((r) => r.id === c1)?.kind !== "prop" && repairBrief(SupervisorSchema.parse({ places: "x", scenes: [] }), seedS, story) === null, "repairBrief: a person stays a person; an empty answer is refused");
const roadSeed = seedBrief(SceneTimelineSchema.parse({ ...story, production: undefined, scenes: story.scenes.map((s) => ({ ...s, place: null, voiceover: "জ্যামে রিকশায় বসে আছি।" })) }));
ok(!roadSeed.places[0].indoor && roadSeed.places[0].pieces.map((p) => p.id).join() === "rickshaw", "seedBrief: a road is outdoors and holds the rickshaw the line names, nothing else");

// placement and blocking
const builtGym = gym.places[0].pieces.map((o) => ({ ...buildFallback(o, gym.places[0], look0), source: "fallback" as const }));
const placed = repairPlacement({ pieces: [{ build: "treadmill", slot: "centre" }, { build: "sauna", slot: "left" }] }, gym.places[0], builtGym);
ok(placed.pieces.length === builtGym.length && placed.pieces[0].build === "treadmill" && !placed.pieces.some((p) => p.build === "sauna"), "repairPlacement: a piece the designer forgot is still placed; one that was never built is not");
const crowd = repairRun(BlockingSchema.parse({ shots: [{ actors: [{ who: c1, spot: "left" }, { who: c2, spot: "right" }, { who: "stranger", spot: "center" }] }, { actors: [] }] }).shots,
  { ...gym, scenes: gym.scenes.map((s, i) => ({ ...s, present: i === 0 ? [c1, c2] : [c1], speaker: c1, narrated: false })) }, { set: 0, scenes: [0, 1], pieces: builtGym, spots: [], practicals: [] }, new Set([c1, c2]), new Set());
ok(crowd.length === 2 && !crowd[0].actors.some((a) => a.who === "stranger") && crowd[1].actors.some((a) => a.who === c1 && (a.act || a.mood)), "repairRun: nobody outside the cast, and nothing is still");
{
  // the scene's subject is seen from the start of its beat: a gull the director only brings on at 0.7 comes in at once
  const gullBrief = { ...gym, scenes: [{ ...gym.scenes[0], present: ["seagull", c1], speaker: "", narrated: true, line: "The gull carried a warning through the storm.", seen: "" }] };
  const late = repairRun(BlockingSchema.parse({ shots: [{ actors: [{ who: "seagull", at: 0, spot: "offLeft" }, { who: "seagull", at: 0.7, spot: "left", walk: true }, { who: c1, at: 0, spot: "right" }] }] }).shots,
    gullBrief, { set: 0, scenes: [0], pieces: builtGym, spots: [], practicals: [] }, new Set(["seagull", c1]), new Set(["seagull"]));
  const enters = late[0].actors.find((a) => a.who === "seagull" && a.spot === "left");
  ok(!!enters && Number(enters.at) <= 0.15, `repairRun: the subject the line names is on screen early in its beat (enters at ${enters?.at})`);
  const { airborne } = await import("../src/remotion/stage/airborne");
  ok(airborne({ id: "seagull", what: "a clumsy seagull with a letter bag", motion: "walk" }) && airborne({ id: "crow", what: "a crow", motion: "still" }) && !airborne({ id: "hen", what: "a brown hen", motion: "walk" }) && !airborne({ id: "cage", what: "a bird cage", motion: "still" }) && !airborne({ id: "goat", what: "a goat", motion: "walk" }), "airborne: a gull or a crow flies; a hen, a bird cage and a goat do not");
  const { happensFromWords } = await import("../src/lib/studio/brief");
  const tl = SceneTimelineSchema.parse({ ...story, things: [{ id: "letter", what: "a folded letter", height: 0.2, parts: [] }, { id: "seagull", what: "a seagull", height: 0.4, motion: "fly", parts: [] }] });
  const fell = happensFromWords("The first letters fell into the sea.", "seagull", tl, { dropsBy: "anyone" });
  ok(fell.length === 1 && fell[0].kind === "drop" && fell[0].thing === "letter", "a letter that falls into the sea is seen falling (dropped by the gull carrying it)");
  ok(happensFromWords("The gull flew over the sea.", "seagull", tl, { dropsBy: "anyone" }).length === 0, "a line where nothing falls drops nothing");
}

// every role's fallback: whatever the provider does, a valid staging comes out
const staged = (r: Awaited<ReturnType<typeof runStudio>>, t: typeof base) => {
  const st = r.timeline.staging as { sets: { pieces: { id: string; kind: string; build?: string }[] }[]; shots: { set?: number; cam: unknown[]; actors?: Record<string, { at?: string }[]> }[] };
  return r.ok && st.shots.length === t.scenes.length && st.sets.length >= 1 && st.shots.every((s) => s.cam.length >= 1 && st.sets[s.set ?? 0]) && SceneTimelineSchema.safeParse(r.timeline).success;
};
const onStageMax = (r: Awaited<ReturnType<typeof runStudio>>) => Math.max(0, ...((r.timeline.brief as { blocking?: { present: string[] }[] }).blocking ?? []).map((b) => b.present.length));
const supervisorAnswer = JSON.stringify(gymRaw);

// the staging contract v2: back-compat, every reserved field, seeds, curves, the set transform, views, tone
checkContractV2(ok);

(async () => {
  const quiet = [console.warn, console.info, console.error];
  console.warn = console.info = console.error = () => undefined;
  const results: [string, boolean][] = [];
  const providers: Record<string, Caller | null> = {
    "no provider": null,
    "a provider that answers junk": async () => "I'm sorry, I can't help with that.",
    "a provider that answers the wrong JSON": async () => JSON.stringify({ shots: "none", places: 7, parts: [{}], palette: "neon", look2: 3 }),
    "a provider that is down": async () => { throw new Error("502 Provider returned error"); },
    "a provider that never answers": () => new Promise<string>(() => undefined),
  };
  for (const [name, call] of Object.entries(providers)) {
    for (const [id, t] of Object.entries(SAMPLE_TIMELINES)) {
      const tl = SceneTimelineSchema.parse(t);
      const r = await runStudio(tl, call, { budgetMs: name.includes("never") ? 2500 : 20000 });
      results.push([`${id}, ${name}: a complete staging from the fallbacks (${Object.values(r.sources).filter((s) => s === "fallback").length} fallback(s))`, staged(r, tl) && onStageMax(r) <= 3 && r.degraded === (call !== null)]);
      if (name.includes("never")) break;
    }
  }
  // each role alone failing, the others answering: the Supervisor's gym is built, whoever else is missing
  const roles = Object.keys(STAFF) as (keyof typeof STAFF)[];
  for (const bad of [null, ...roles]) {
    const call: Caller = async (_role, req) => {
      const who = roles.find((k) => req.messages[0].content.startsWith(STAFF[k].opening));
      if (!who || who === bad) return "{ nope";
      if (who === "brief") return supervisorAnswer;
      if (who === "art") return JSON.stringify({ palette: PALETTES.stickman[1].id, warmth: "cool", density: "normal" });
      if (who === "build") return JSON.stringify({ use: "decor", parts: [{ shape: "box", at: [0, 50, 20], size: [80, 100, 40], color: "#9aa0a8" }, { shape: "cyl", at: [0, 110, 20], size: [20, 20, 20], color: "#2a2a2e" }] });
      if (who === "sets") return JSON.stringify({ look: "a gym", pieces: [{ build: "treadmill", slot: "center" }, { build: "dumbbellrack", slot: "left" }] });
      if (who === "casting") return JSON.stringify({ says: "x", hair: "short", top: "tshirt", bottom: "shorts", clothes: "c1", voice: { pitch: "mid" }, look2: { hair: [{ shape: "blob", at: [0, -0.5], size: [2, 1], color: "#1f1612" }], top: { length: "hip" } } });
      if (who === "director") return JSON.stringify({ shots: story.scenes.map((_, i) => ({ n: i + 1, actors: [{ who: c1, at: 0, spot: i ? "treadmill.front" : "left", act: "cheer", mood: "happy" }, { who: c2, at: 0.1, spot: "right", act: "point" }] })) });
      if (who === "camera") return JSON.stringify({ shots: story.scenes.map((_, i) => ({ n: i + 1, camera: [{ at: 0, shot: i % 2 ? "close" : "two", on: c1 }] })) });
      return "{}";
    };
    const r = await runStudio(story, call, { budgetMs: 20000 });
    const set = (r.timeline.staging as { sets: { pieces: { id: string; kind: string; build?: string }[] }[] }).sets[0];
    const brief = r.timeline.brief as { places: { pieces: { id: string }[] }[] };
    const want = bad === "brief" ? [] : ["dumbbellrack", "treadmill"];
    const builtOk = want.every((id) => set.pieces.some((p) => p.id === id && p.kind === "built" && p.build === id) && (r.timeline.builds ?? []).some((b) => b.id === id));
    const ordered = new Set(brief.places.flatMap((p) => p.pieces.map((x) => x.id)));
    results.push([`${bad ?? "nobody"} failing: a valid staging${want.length ? ", the gym's dumbbell rack and treadmill built and in the set" : ""}, nothing beyond what was ordered (${set.pieces.length} piece(s))`, staged(r, story) && builtOk && set.pieces.length <= MAX_PIECES.stickman && set.pieces.every((p) => ordered.has(p.id)) && onStageMax(r) <= 2 && r.sources[bad === "director" ? "director:1-" + story.scenes.length : "brief"] === (bad === "brief" || bad === "director" ? "fallback" : "ai")]);
    if (bad === null) {
      const tops = r.timeline.characters.map((c) => c.topColor);
      results.push(["two people who asked for the same clothes slot end up in different colours", new Set(tops).size === tops.length && r.timeline.characters.every((c) => LookSchema.safeParse((c as { look2?: unknown }).look2).success)]);
    }
  }
  [console.warn, console.info, console.error] = quiet;
  for (const [what, good] of results) ok(good, what);
  if (failed) { console.log(`\n${failed} check(s) failed`); process.exit(1); }
  console.log("\nAll stage checks passed");
  process.exit(0);
})();

// ═════════════ designed characters (character.look2): the drawing side ═════════════
// (kept as one block at the end of the file; it runs before the studio checks above report)
import { DEMO_LOOKS, EXTRA_LOOKS, GARBAGE_LOOK } from "./demo-looks";
import { bodyFrames, cleanLook, headLayers, lookOf, markGeo, patternOf, wear, withHeadExtras } from "../src/remotion/stage/look";
import { solve as solvePose } from "../src/remotion/stage/rig";
{
  const strict = Object.entries({ ...DEMO_LOOKS, ...EXTRA_LOOKS }).map(([id, l]) => [id, LookSchema.safeParse(l)] as const);
  ok(strict.every(([, r]) => r.success), `the demo looks are valid designs as written (${strict.filter(([, r]) => !r.success).map(([id]) => id).join(", ") || "all " + strict.length})`);
  // loose shapes pinned to the torso are dropped on purpose (they read as mistakes); everything else is kept as designed
  const noTorso = (l: unknown) => { const x = LookSchema.parse(l); return { ...x, extras: x.extras.filter((e) => ["head", "back"].includes(e.on)) }; };
  ok(Object.values(DEMO_LOOKS).every((l) => JSON.stringify(cleanLook(l)) === JSON.stringify(noTorso(l))), "a valid design is read as designed, minus shapes pinned to the torso");
  ok(Object.values(DEMO_LOOKS).every((l) => ((cleanLook(l) as { extras?: { on: string }[] })?.extras ?? []).every((e) => ["head", "back"].includes(e.on))), "loose shapes are only on the head or the back");
  let junk: ReturnType<typeof cleanLook>, threw = false;
  try { junk = cleanLook(GARBAGE_LOOK); } catch { threw = true; }
  ok(!threw && !!junk && LookSchema.safeParse(junk).success, "a garbage design (50 marks, huge sizes, wrong types) is clamped into a valid one without throwing");
  ok(!!junk && junk.hair.length <= 8 && junk.extras.length <= 4 && junk.hair.every((m) => m.size[0] <= 3.4 && Math.abs(m.at[0]) <= 2.5) && junk.height === 1 && junk.says.length <= 160, "its lists are capped, its marks kept near the head, a height in centimetres understood");
  ok(!!junk && !junk.face.some((m) => !m.behind && Math.max(...m.size) > 3.2), "a mark that would bury the whole face is left out");
  ok([null, 7, "x", [], {}].every((v) => { try { cleanLook(v); return true; } catch { return false; } }) && cleanLook(null) === undefined, "nothing stored as a look can make the reader throw");
  const ch = CharacterSchema.safeParse({ id: "x", look2: GARBAGE_LOOK });
  ok(ch.success && !!ch.data.look2 && CharacterSchema.safeParse({ id: "y" }).data?.look2 === undefined, "the timeline accepts a character with a garbage look (clamped) and one with none");
  // every look in every pose: finite geometry, the face kept clear
  const finite = (v: unknown): boolean => (typeof v === "number" ? Number.isFinite(v) : Array.isArray(v) ? v.every(finite) : v && typeof v === "object" ? Object.values(v).every(finite) : true);
  const all = [...Object.values({ ...DEMO_LOOKS, ...EXTRA_LOOKS }), GARBAGE_LOOK].map((l) => lookOf({ look2: l })!);
  let sound = true, shapes = 0;
  for (const l of all) for (const pose of Object.values(POSES)) {
    const s = solvePose(pose), w = wear(s, pose, l, { tw: 50, round: 0, legW: 38 }), fr = bodyFrames(s, pose);
    const cloths = [w.torso, ...w.topLow, ...w.botLow, ...(w.under ? [w.under] : []), ...(w.band ? [w.band] : [])];
    const geos = l.extras.filter((e) => e.on !== "head").flatMap((e) => e.marks.map((m) => markGeo(m, fr[e.on as keyof typeof fr])));
    shapes += cloths.length + geos.length;
    if (!finite(cloths) || !finite(geos) || !finite(cloths.map((c) => patternOf("checks", c))) || !finite(cloths.map((c) => patternOf("floral", c)))) sound = false;
    if ((w.topLow.length > 0) !== (["hip", "knee", "ankle"].includes(l.top.length))) sound = false;
  }
  ok(sound && shapes > 0, `every look in every pose (${Object.keys(POSES).length}) gives finite shapes, standing, seated or lying`);
  const apa = headLayers(withHeadExtras(lookOf({ look2: EXTRA_LOOKS.apa })!)), chashi = headLayers(lookOf({ look2: EXTRA_LOOKS.chashi })!), doc = headLayers(lookOf({ look2: DEMO_LOOKS.doctor })!);
  ok(!!apa.patch && !!chashi.lips && doc.lines.length === 2 && !doc.lips, "a hijab leaves the face open, a dark beard leaves the lips, glasses go over the eyes");
  const lungi = lookOf({ look2: DEMO_LOOKS.puller })!;
  const standing = wear(solvePose(POSES.stand), POSES.stand, lungi, { tw: 50, round: 0, legW: 38 }), sitting = wear(solvePose(POSES.sit), POSES.sit, lungi, { tw: 50, round: 0, legW: 38 });
  ok(standing.botLow.length === 1 && !standing.seated && sitting.botLow.length === 2 && sitting.seated && standing.legReach === 0, "a lungi hangs as one bell when standing and wraps both legs when seated");
}

// ───────────── designed props: the drawing vocabulary, the design check, a stack that comes apart ─────────────
import { ThingSchema, THING_SHAPES, THING_PATTERNS } from "../src/remotion/schema";
import { clipGroups, expandThing, lineFor, paintPart, scatterPieces, thingBounds, type Medium } from "../src/remotion/stage2d/draw";
import { PROP_EXAMPLES } from "../src/lib/director/prop-examples";
import { fitDesign, judgeDesign, withStandIns } from "../src/lib/studio/things";
{
  const wild = ThingSchema.parse({ id: "Wild One", parts: [
    { shape: "POLY", sides: 99, x: 500, y: -500, w: 9999, h: 0, round: 7, taper: -4, thick: 1e9, color: "red", color2: "nope", pattern: "Patches", count: 400, clip: "true", unit: 77, text: "একটা খুব লম্বা লেখা যা কাটা পড়বে" },
    { shape: "hexagon-ish", pattern: "tartan", clip: "maybe", sides: "x", unit: null, text: 12 },
  ], repeat: { count: 500, layout: "heap" } });
  const [a, b] = wild.parts;
  ok(a.shape === "poly" && a.sides === 12 && a.x === 120 && a.y === -20 && a.w === 120 && a.h === 0.5 && a.round === 1 && a.taper === 0.1 && a.thick === 30 && a.pattern === "patches" && a.count === 12 && a.clip === true && a.unit === 12 && a.color2 === undefined && (a.text ?? "").length <= 14, "the new part fields parse leniently and are clamped (sides, round, taper, thick, count, unit, text)");
  ok(b.shape === "ellipse" && b.pattern === undefined && !b.clip && b.sides === undefined && wild.repeat?.count === 10 && wild.repeat.layout === "row" && ThingSchema.parse({ id: "x", repeat: 3 }).repeat?.count === 3, "an unknown shape, pattern or layout falls back; a repeat is capped at ten; a bare number is a count");
  const old = ThingSchema.parse({ id: "old", parts: [{ shape: "rect", role: "body", x: 50, y: 60, w: 40, h: 40, color: "#aa3322" }] });
  ok(old.parts[0].pattern === undefined && old.repeat == null && expandThing(old) === old, "a thing saved before the new vocabulary reads as it was");
  // every shape and pattern, in every medium, gives finite geometry
  const media: Medium[] = [...Object.values(ART_STYLES).map((s) => s.thing), { ink: "#3a2418", line: 5, fill: "solid", outline: true, shade: false, paper: "#ffffff" }];
  let sound = true, drawn = 0;
  for (const shape of THING_SHAPES) for (const pattern of THING_PATTERNS) for (const m of media) {
    const p = ThingSchema.parse({ id: "t", parts: [{ shape, pattern, x: 50, y: 50, w: 40, h: 30, color: "#cc3344", text: "কোলা", sides: 6 }] }).parts[0];
    const pp = paintPart(p, m, lineFor(m, 160));
    const all = [...pp.under, ...pp.inside, ...pp.over];
    drawn += all.length;
    if (!all.length || all.some((it) => (it.k === "path" ? /NaN|undefined|Infinity/.test(it.d) || !it.d.startsWith("M") : !it.text))) sound = false;
  }
  ok(sound && drawn > 0, `every shape (${THING_SHAPES.length}) with every pattern (${THING_PATTERNS.length}) draws in every medium`);
  ok(lineFor(media[0], 160) * 1.6 >= 2.4 - 1e-6 && lineFor(media[0], 900) * 9 <= media[0].line + 1e-6, "the outline keeps the style's weight from a prop in the hand to a set piece");
  // the hand-drawn examples the designer is shown hold up, and are not changed by the fitter
  const examples = PROP_EXAMPLES.map((e) => ThingSchema.parse(e));
  ok(examples.every((e) => judgeDesign(e, false).length === 0), "every example prop passes the design check");
  ok(examples.every((e) => { const b2 = thingBounds(expandThing(fitDesign(e, false)).parts); return b2.y1 > 90 && b2.y1 <= 101 && Math.max(b2.x1 - b2.x0, b2.y1 - b2.y0) >= 80; }), "every example prop fills its canvas and stands on the ground");
  const white = ThingSchema.parse({ id: "ball", what: "a football", parts: [{ shape: "ellipse", role: "body", x: 50, y: 52, w: 90, h: 90, color: "#ffffff" }, { shape: "ellipse", role: "detail", x: 60, y: 62, w: 60, h: 60, color: "#f4f4f4" }, { shape: "star", role: "detail", x: 50, y: 34, w: 8, h: 8, color: "#15161c" }, { shape: "rect", role: "detail", x: 50, y: 80, w: 40, h: 20, color: "#fafafa" }] });
  ok(judgeDesign(white, false).some((w) => /white/.test(w)), "a design that is almost all white is rejected, and told why");
  ok(judgeDesign(ThingSchema.parse({ id: "dot", parts: [{ shape: "rect", x: 50, y: 50, w: 30, h: 30, color: "#aa2222" }] }), false).length > 0 && judgeDesign(ThingSchema.parse({ id: "wisp", parts: [1, 2, 3].map((i) => ({ shape: "rect", x: 40 + i * 5, y: 50, w: 8, h: 4, color: i > 1 ? "#aa2222" : "#22aa22" })) }), false).length > 0, "a design of one plain part, or one that makes no shape on its canvas, is rejected");
  const small = fitDesign(ThingSchema.parse({ id: "tiny", motion: "still", parts: [{ shape: "rect", role: "eye", x: 30, y: 30, w: 20, h: 10, color: "#aa2222" }, { shape: "rect", x: 30, y: 40, w: 10, h: 10, color: "#2222aa" }] }), false), sb = thingBounds(small.parts);
  ok(sb.y1 > 97 && sb.y1 < 100 && Math.abs((sb.x0 + sb.x1) / 2 - 50) < 1 && Math.max(sb.x1 - sb.x0, sb.y1 - sb.y0) > 60 && small.parts.every((p) => p.role !== "eye"), "a small drawing in a corner is scaled to fill the canvas and set on the ground; an object loses a face given by mistake");
  // a stack: one can, three in a pyramid; hit, it comes apart as three whole cans
  const cans = examples.find((e) => e.id === "cola-cans")!, ex = expandThing(cans), per = cans.parts.length;
  const sc = scatterPieces(cans);
  ok(ex.parts.length === per * 3 && new Set(ex.parts.map((p) => p.unit)).size === 3 && thingBounds(ex.parts).x0 >= 0 && thingBounds(ex.parts).x1 <= 100 && thingBounds(ex.parts).y1 <= 100.5, "a repeat of three lays three whole cans out inside the canvas");
  ok(sc.flying.length === 3 && sc.staying.length === 0 && sc.flying.every((q) => q.parts.length === per && q.parts.some((p) => p.shape === "cylinder") && q.parts.some((p) => p.shape === "text")), "a stack of three that is hit scatters as 3 whole cans (body, label and word together)");
  ok(new Set(sc.flying.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`)).size === 3 && sc.flying.filter((q) => q.y < 50).length === 1, "the three cans are two below and one on top");
  const onCrate = ThingSchema.parse({ id: "s", parts: [{ shape: "rect", x: 50, y: 88, w: 80, h: 20, color: "#885522" }, { shape: "cylinder", x: 35, y: 55, w: 20, h: 40, color: "#cc2222", unit: 1 }, { shape: "rect", clip: true, x: 35, y: 55, w: 20, h: 10, color: "#eeeeee", unit: 1 }, { shape: "cylinder", x: 65, y: 55, w: 20, h: 40, color: "#cc2222", unit: 2 }] });
  const s2 = scatterPieces(onCrate);
  ok(s2.staying.length === 1 && s2.flying.length === 2 && s2.flying[0].parts.length === 2, "sub-objects the designer marked fly whole and the crate they stood on stays");
  const loose = ThingSchema.parse({ id: "l", parts: [{ shape: "rect", x: 50, y: 88, w: 80, h: 20, color: "#885522" }, { shape: "rect", x: 35, y: 55, w: 20, h: 40, color: "#cc2222" }, { shape: "rect", clip: true, x: 35, y: 55, w: 20, h: 10, color: "#eeeeee" }, { shape: "rect", x: 65, y: 55, w: 20, h: 40, color: "#cc2222" }] });
  const s3 = scatterPieces(loose);
  ok(s3.staying.length === 1 && s3.flying.length === 2 && s3.flying[0].parts.length === 2 && clipGroups(loose.parts).length === 3, "a thing drawn as loose parts still comes apart: what is above y 72 flies (a part taking its label along), what it stood on stays");
  const stood = withStandIns([ThingSchema.parse({ id: "football", what: "a football" }), ThingSchema.parse({ id: "cans", what: "three cola cans" }), ThingSchema.parse({ id: "gizmo", what: "a strange machine" })], new Set());
  ok(stood[0].parts[0].pattern === "patches" && stood[1].repeat?.count === 3 && stood[2].parts.length >= 2 && stood.every((t) => judgeDesign(t, false).length === 0), "a prop nobody managed to design is a known one by its name, or a plain parcel, never nothing");
}
