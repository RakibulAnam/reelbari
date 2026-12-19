/**
 * Character states (MASTER §6 item 25: A2, A16b, A7, A16c), checked without a browser:
 *  - horror limits: only ghosts and possessed bodies, only when the tone has room for fear, half range at intensity
 *    2 and full at 3; never a child, never in a place of worship; never gore; `normal` keeps a real body's knee;
 *  - possession: entry ramp and jolt, voice chain switching on halfway in, exit beat, null for a child or a sacred
 *    shot, body swap keeps each voice with its mind; the shot validator's rule-35 repairs;
 *  - ageing: height grows and settles, ages carry across shots, a curve moves within a shot, a stage crossing is
 *    hidden, a linked shot starts at its source's age, an aged look greys hair and keeps the skin;
 *  - persistent states: carried until removed, timed states run out, a branch restores its source's states, deep
 *    water soaks, a child gets no black eye or limp; statePose leaves an empty set alone;
 *  - cloth: deterministic in and out of order, finite, pinned where it should be, blown by the wind;
 *  - every drawn piece renders to static markup with no NaN;
 *  - back-compat: every showcase reel through prepareStates/characterNow/dressPose is unchanged, and the
 *    stage-golden fingerprint is the recorded one.
 *   npm run check:states
 */
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  CLOTH_KINDS, ClothView, DoubleExposure, NORMAL_LIMITS, PossessionEyes, StateMarks, ageAt, ageBody, ageTrack, agedLook, characterNow, checkPossession, clampPose,
  clothAt, dressPose, limitsFor, possessedPose, possessedVoice, possessionAt, prepareStates, readDelta, resetClothCache, spiritKindOf, statePose, statesAt, trackStates,
} from "../src/remotion/character/states";
import { SceneTimelineSchema } from "../src/remotion/schema";
import { plainStaging } from "../src/remotion/stage/direct";
import { POSES, solve, type Pose } from "../src/remotion/stage/rig";
import { readTone, toneAt } from "../src/remotion/stage/tone";
import type { Staging } from "../src/remotion/stage/types";
import { GOLDEN_FILE, fixtures, stageGolden } from "./stage-golden";

let failed = 0, passed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const finitePose = (p: Pose) => [p.lean, p.head, p.hip, ...p.armN, ...p.armF, ...p.legN, ...p.legF].every(Number.isFinite);
/** the shot tone of a preset, as stage/tone.ts resolves it */
const tone = (preset: "comic" | "spooky_comic" | "stylised" | "gentle" | "solemn" | "adventure") => toneAt(readTone(preset), 0);

// ───────────── horror limits ─────────────
{
  ok(limitsFor({ body: "ghost", tone: tone("comic") }).name === "normal", "a ghost in a plain comedy keeps normal limits");
  const mild = limitsFor({ body: "ghost", tone: tone("spooky_comic") });
  ok(mild.name === "horror" && mild.level === 0.5 && mild.kneeBack < 70 && !mild.crawl, "spooky comedy: half the horror range, no crawl");
  const full = limitsFor({ body: "possessed", tone: tone("stylised") });
  ok(full.name === "horror" && full.level === 1 && full.headTurn === 180 && full.crawl, "stylised: the full horror range");
  ok(limitsFor({ body: "possessed", tone: tone("stylised"), minor: true }).name === "normal", "a child never gets horror limits");
  ok(limitsFor({ body: "ghost", tone: tone("stylised"), sacred: true }).name === "normal", "no horror limits in a place of worship");
  const notes: string[] = [];
  ok(limitsFor({ want: "horror", body: "person", tone: tone("stylised") }, notes).name === "normal" && notes.length === 1, "a plain person asking for horror keeps normal, with a note");
  ok(limitsFor({ want: "horror", body: "ghost", tone: tone("solemn") }).name === "normal", "a grave tone has no room for horror");
  ok(limitsFor({ want: "cartoon_stretch", body: "person", tone: tone("comic") }).name === "cartoon_stretch", "cartoon stretch for comedy");
  ok(limitsFor({ want: "nonsense", body: "ghost", tone: tone("stylised") }).name === "horror", "an unknown profile falls back to the natural choice");
  ok([mild, full, NORMAL_LIMITS].every((l) => l.gore === false), "no profile ever allows gore");
  const bad: Pose = { lean: NaN, head: 170, armN: [0, 0], armF: [0, 0], legN: [10, 90], legF: [0, 0], hip: 224 };
  const c = clampPose(bad);
  ok(finitePose(c) && c.head === 45 && c.legN[1] <= c.legN[0] + 8, "normal clamp: finite, head and knee kept human");
  ok(clampPose(bad, full).legN[1] === 80 && clampPose(bad, full).head === 170, "full horror lets the knee bend back and the head turn");
}

// ───────────── possession ─────────────
{
  ok(spiritKindOf("petni2") === "petni" && spiritKindOf("x", [{ id: "x", canon: "folk.shakchunni" }]) === "shakchunni" && spiritKindOf("ojha", [{ id: "ojha", role: "hypnotist" }]) === "hypnotised", "spirit kinds from ids, canon and roles");
  const keys = [{ t: 0 }, { t: 0.25, controlledBy: "petni" }, { t: 0.75, controlledBy: null }];
  const ctx = { tone: tone("stylised"), sec: 8 };
  ok(possessionAt("bou", keys, 0.1, ctx) === null, "nobody in before the key");
  const enter = possessionAt("bou", keys, 0.26, ctx)!;
  ok(enter && enter.phase === "entering" && enter.amount < 0.5 && enter.jerk > 0 && !enter.voice.switched, "entry: ramping, the jolt, voice not yet switched");
  const inside = possessionAt("bou", keys, 0.5, ctx)!;
  ok(inside.phase === "in" && inside.amount === 1 && inside.voice.switched && inside.voice.chain === "ghost_f" && !inside.blink && inside.eye && inside.float > 0, "inside: full, ghost voice, no blink, glowing eyes, floating");
  const leaving = possessionAt("bou", keys, 0.76, ctx)!;
  ok(leaving && leaving.phase === "leaving" && leaving.slump > 0, "exit beat plays after the release key");
  ok(possessionAt("bou", keys, 0.95, ctx) === null, "gone after the exit beat");
  ok(possessionAt("bou", keys, 0.5, { ...ctx, minor: true }) === null && possessionAt("bou", keys, 0.5, { ...ctx, sacred: true }) === null, "never a child, never in worship");
  const comic = possessionAt("bou", keys, 0.5, { tone: tone("comic"), sec: 8 })!;
  ok(comic.limits.name === "normal" && comic.float === 0, "a plain comedy possession keeps normal limits");
  const pose = possessedPose(POSES.stand, inside, 3, 1);
  ok(finitePose(pose) && pose !== POSES.stand, "possessed pose is finite and changed");
  ok(Math.abs(possessedPose(POSES.stand, comic, 3, 1).head) <= 45, "comic possession never turns the head past a person's");
  const v = possessedVoice("bou", inside, ["echo"]);
  ok(v.switched && v.effects.includes("ghost_f") && v.voiceOf === "bou", "a possessed host speaks with her own voice through the ghost chain");
  const swap = possessionAt("ma", [{ t: 0, controlledBy: "meye_swap" }], 0.5, { cast: [{ id: "meye_swap", role: "swap" }], sec: 4 })!;
  ok(swap.kind === "swap" && possessedVoice("ma", swap).voiceOf === "meye_swap" && possessedVoice("ma", swap).effects.length === 0, "body swap: the voice stays with the mind");
  ok(possessedVoice("other", inside).switched === false, "other speakers unchanged");
  const st = { sets: [], shots: [
    { cam: [], actors: { kid: [{ t: 0, controlledBy: "petni" }], a: [{ t: 0, controlledBy: "petni" }], b: [{ t: 0, controlledBy: "petni" }], c: [{ t: 0, controlledBy: "petni" }] } },
    { cam: [], actors: { a: [{ t: 0, controlledBy: "jinn" }], b: [{ t: 0, controlledBy: "x_swap" }] } },
    { cam: [], actors: { a: [{ t: 0, controlledBy: "b" }], b: [{ t: 0, controlledBy: "petni" }] } },
  ], cast: [{ id: "x_swap", role: "swap" }] } as unknown as Staging;
  const fixed = checkPossession(st, { minors: new Set(["kid"]), toneOf: (i) => (i === 1 ? tone("solemn") : tone("stylised")) });
  const has = (i: number, w: string) => !!fixed.staging.shots[i].actors![w][0].controlledBy;
  ok(!has(0, "kid") && has(0, "a") && has(0, "b") && !has(0, "c"), "rule 35: no child, at most two possessed per shot");
  ok(!has(1, "a") && has(1, "b"), "a grave shot drops spirit possession and keeps a body swap");
  ok(!has(2, "a") && has(2, "b"), "a possessed body cannot control another");
  ok(checkPossession({ sets: [], shots: [{ cam: [] }] } as unknown as Staging).staging.shots.length === 1, "a staging with no possession comes back");
}

// ───────────── ageing ─────────────
{
  ok(ageBody(4).height < ageBody(12).height && ageBody(12).height < ageBody(25).height && ageBody(90).height < ageBody(40).height, "height grows, then settles");
  ok(ageBody(70).grey > 0 && ageBody(30).grey === 0 && ageBody(8).stage === "child" && ageBody(80).stage === "old", "grey and stages");
  ok(ageBody(NaN).years === 30 && ageBody("x").stage === "adult", "junk age is a grown-up");
  const st = { sets: [], shots: [
    { cam: [], actors: { dadu: [{ t: 0 }] }, curves: [{ target: "dadu", param: "age", keys: [{ t: 0, v: 8 }, { t: 1, v: 70 }] }] },
    { cam: [], actors: { dadu: [{ t: 0 }] } },
    { cam: [], actors: { dadu: [{ t: 0.5, age: 30 }] } },
    { id: "r", cam: [], link: { kind: "repeat", of: "x" }, actors: {} },
  ] } as unknown as Staging;
  const tr = ageTrack(st, { dadu: 8 });
  ok(Math.round(ageAt(tr, 0, "dadu", 0)!.years) === 8 && Math.round(ageAt(tr, 0, "dadu", 1)!.years) === 70, "a curve ages within a shot");
  ok(ageAt(tr, 1, "dadu", 0.5)!.years === 70, "the age carries into the next shot");
  ok(ageAt(tr, 2, "dadu", 0.2)!.years === 70 && ageAt(tr, 2, "dadu", 0.6)!.years === 30, "a key sets the age from its moment");
  let hides = 0;
  for (let i = 0; i <= 200; i++) if (ageAt(tr, 0, "dadu", i / 200)!.hide) hides++;
  ok(hides > 0 && hides < 60, "stage crossings are hidden for a moment only");
  const link = { sets: [], shots: [{ id: "a", cam: [], actors: { x: [{ t: 0, age: 10 }] } }, { cam: [], actors: { x: [{ t: 0, age: 60 }] } }, { cam: [], link: { kind: "branch", of: "a" }, actors: { x: [{ t: 0 }] } }] } as unknown as Staging;
  ok(ageAt(ageTrack(link, { x: 10 }), 2, "x", 0.5)!.years === 10, "a branch starts at its source's age");
  const look = { says: "x", height: 1, weight: 0, skin: "#c08259", hair: [{ shape: "blob" as const, at: [0.2, -0.7] as [number, number], size: [2, 0.8] as [number, number], color: "#1b1411" }], face: [], top: { color: "#3f6fb5", pattern: "plain" as const, length: "hip" as const, cut: "straight" as const }, extras: [] };
  const old = agedLook(look, 75, 30);
  ok(old.hair[0].color !== "#1b1411" && old.skin === look.skin && old.height < 1, "an aged look greys and settles, skin kept");
  ok(agedLook(look, 30, 30) === look && agedLook(look, 75, 30, ["hair", "height"]) === look, "no change, or locked fields, return the same look");
  ok(agedLook(look, 9, 30).height < 0.85, "a child version is small");
}

// ───────────── persistent states ─────────────
{
  ok(readDelta("wet")!.add[0].state === "wet" && readDelta("-wet")!.remove[0] === "wet" && readDelta("dry")!.remove[0] === "wet" && readDelta("clear")!.clear, "written forms read");
  ok(readDelta("torn_sleeve")!.add[0].arg === "sleeve" && readDelta("holding:umbrella")!.add[0].arg === "umbrella" && readDelta({ add: ["bandaged:arm"], for: 2 })!.for === 2, "arguments and durations");
  const n: string[] = [];
  ok(readDelta("flying_saucer", n) === null && n.length === 1 && readDelta(42) === null, "unknown words are skipped with a note");
  const st = { sets: [], shots: [
    { id: "s0", cam: [], actors: { rina: [{ t: 0 }, { t: 0.5, state: "wet" }], kid: [{ t: 0, state: ["black_eye", "tired"] }] } },
    { cam: [], actors: { rina: [{ t: 0, state: { add: ["bandaged:head"], for: 2 } }] } },
    { cam: [], actors: { rina: [{ t: 0.3, state: "dry" }] } },
    { cam: [], actors: { rina: [{ t: 0 }] } },
    { cam: [], link: { kind: "branch", of: "s0" }, actors: { rina: [{ t: 0 }] } },
    { cam: [], actors: { rina: [{ t: 0, depth: 0.6 }, { t: 0.8, state: "clear" }] } },
  ] } as unknown as Staging;
  const tr = trackStates(st, new Set(["kid"]));
  ok(!statesAt(tr, 0, "rina", 0.4).wet && statesAt(tr, 0, "rina", 0.6).wet === 1, "wet from its key on");
  ok(statesAt(tr, 1, "rina", 0).wet === 1 && statesAt(tr, 1, "rina", 0).bandaged === "head", "carried into the next shot");
  ok(statesAt(tr, 2, "rina", 0.1).wet === 1 && !statesAt(tr, 2, "rina", 0.5).wet && statesAt(tr, 2, "rina", 0.5).bandaged === "head", "removed by its opposite word");
  ok(!statesAt(tr, 3, "rina", 0).bandaged, "a timed state runs out");
  ok(Object.keys(statesAt(tr, 4, "rina", 0.5)).length === 0, "a branch restores its source's starting states");
  ok(statesAt(tr, 5, "rina", 0.5).wet === 1 && Object.keys(statesAt(tr, 5, "rina", 0.9)).length === 0, "deep water soaks; clear empties");
  ok(!statesAt(tr, 0, "kid", 0.5).black_eye && statesAt(tr, 0, "kid", 0.5).tired && tr.notes.some((x) => x.includes("rule 22")), "a child gets no black eye");
  ok(statePose(POSES.stand, {}) === POSES.stand && statePose(POSES.stand, { wet: 1 }) === POSES.stand, "statePose leaves a pose alone with nothing to do");
  ok(finitePose(statePose(POSES.stand, { tired: true, limp: true, bandaged: "arm" }, 0.25)), "tired, limping, arm in a sling: finite");
}

// ───────────── cloth ─────────────
{
  resetClothCache();
  for (const kind of CLOTH_KINDS) {
    const spec = { kind, x: 300, y: 400, wind: 0.8, seed: 3 };
    const seq = [0, 1, 2, 3, 30, 60].map((f) => clothAt(spec, f)!);
    ok(seq.every((c) => c.pts.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))), `${kind}: finite`);
    resetClothCache();
    const jump = clothAt(spec, 60)!;
    ok(JSON.stringify(jump.pts) === JSON.stringify(seq[5].pts), `${kind}: the same frame in or out of order`);
    ok(JSON.stringify(clothAt(spec, 30)!.pts) === JSON.stringify(seq[4].pts), `${kind}: scrubbing back replays the same`);
  }
  const flag = clothAt({ kind: "flag", x: 100, y: 100, wind: 1 }, 45)!;
  ok(flag.pts[0].x === 100 && flag.pts[0].y === 100, "the flag is held at the pole");
  ok(flag.pts[flag.cols - 1].x > 140, "wind blows the flag out");
  const calm = clothAt({ kind: "towel", x: 100, y: 100, wind: 0, gust: 0 }, 45)!;
  ok(calm.pts[calm.pts.length - 1].y > 180, "a towel in no wind hangs down");
  const tail = clothAt({ kind: "kite_tail", x: 200, y: 200, move: [{ s: 0, x: 200, y: 200 }, { s: 2, x: 400, y: 150 }] }, 60)!;
  ok(Math.abs(tail.pts[0].x - 400) < 1 && Math.abs(tail.pts[0].y - 150) < 1, "a kite tail follows its kite");
  ok(clothAt({ kind: "carpet" }, 0) === null && clothAt(null, 0) === null && clothAt({ kind: "flag", x: "a" }, NaN) !== null, "junk specs never throw");
}

// ───────────── drawing ─────────────
{
  const s = solve(POSES.stand);
  const all = { wet: 1, muddy: 1, torn: "sleeve" as const, bandaged: "head" as const, black_eye: true, tired: true, limp: true, holud: true, stained: true, holding: "umbrella" };
  const pos = possessionAt("bou", [{ t: 0, controlledBy: "jinn" }], 0.9, { tone: tone("stylised"), sec: 6 });
  const html = [
    renderToStaticMarkup(React.createElement(StateMarks, { s, states: all, frame: 7, who: "rina", headScale: 1.2 })),
    ...(["arm", "leg", "hand"] as const).map((b) => renderToStaticMarkup(React.createElement(StateMarks, { s, states: { bandaged: b, torn: "leg" }, frame: 0, who: "x" }))),
    renderToStaticMarkup(React.createElement(PossessionEyes, { s, p: pos, frame: 3 })),
    renderToStaticMarkup(React.createElement("svg", null, React.createElement(DoubleExposure, { amount: 0.8 }, React.createElement("circle", { r: 4 })))),
    ...CLOTH_KINDS.map((kind) => renderToStaticMarkup(React.createElement(ClothView, { c: clothAt({ kind, x: 200, y: 200, pattern: "checks" }, 12) }))),
  ];
  ok(html.every((h) => h.length > 20 && !h.includes("NaN")), "every drawn piece renders without NaN");
  ok(renderToStaticMarkup(React.createElement(StateMarks, { s, states: {}, frame: 0, who: "x" })) === "" && renderToStaticMarkup(React.createElement(PossessionEyes, { s, p: null, frame: 0 })) === "", "nothing to draw draws nothing");
}

// ───────────── back-compat ─────────────
{
  let same = true, count = 0;
  for (const { timeline } of fixtures()) {
    const st = plainStaging(SceneTimelineSchema.parse(timeline));
    const prep = prepareStates(st, timeline.characters);
    st.shots.forEach((sh, i) => {
      for (const who of Object.keys(sh.actors ?? {})) for (const t of [0, 0.5, 1]) {
        const now = characterNow(prep, { shot: i, who, t, sec: 4, tone: tone("comic"), staging: st });
        const p = POSES.stand;
        count++;
        if (Object.keys(now.states).length || now.possession || now.age || now.limits.name !== "normal" || dressPose(p, now, 1) !== p) same = false;
      }
    });
  }
  ok(same && count > 0, `old reels: no states, no possession, no age, the same pose (${count} samples)`);
  const golden = JSON.parse(readFileSync(GOLDEN_FILE, "utf8"));
  ok(JSON.stringify(stageGolden()) === JSON.stringify(golden), "stage-golden fingerprint unchanged");
}

console.log(`check:states  ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
