/**
 * Checks the routine kit (MASTER item 33, A18) and the modern moods:
 *  - the "day in the life" planner: beats run back to back, every shot ≥ 2 s, cuts on the music's grid, clocks run
 *    forward, stamps in Bangla digits, the commute on the drop, days 2 and 3 shorter, junk never throws;
 *  - its direction stages through the real staging contract (stage/direct.ts toStaging) on a fixture reel;
 *  - choreography: exact least-travel assignment (against brute force), the lead's slot, smooth motion, nobody
 *    walking through anybody mid-transition, moves with stagger, mirror and hold;
 *  - modern moods: every mood renders finite, on loudness, under the ceiling, the declared length, deterministic,
 *    loops seamless, the hype form has its bar of silence before the drop, the old SongForm tools read the form.
 *   npm run check:routine                       (pure; ~20 s for the music)
 *   npm run check:routine -- --out <dir>        also write the routine reel's timeline (render it with
 *                                               scripts/render-timeline.ts) and a listening WAV per mood
 */
import fs from "node:fs";
import path from "node:path";
import { MODERN_MOODS, asSongForm, modernMoodOf, renderMusic2, songForm2 } from "../src/lib/sound/moods2";
import { fingerprint, lufs, peakOf, toWav, RATE } from "../src/lib/sound/dsp";
import { sectionAt, snapToMarker } from "../src/lib/sound/music";
import { SceneTimelineSchema } from "../src/remotion/schema";
import { toStaging } from "../src/remotion/stage/fromdirection";
import type { Routine, Staging } from "../src/remotion/stage/types";
import { ACTIVITY_IDS, MIN_GAP, MIN_SHOT, floorToStage, hungarian, planDay, planFormations, routineAt, routineDirection, routineScenes, routineShots, shapeSlots, stampOf } from "../src/remotion/routine";

const args = process.argv.slice(2);
const OUT = (() => { const i = args.indexOf("--out"); return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : null; })();
let failed = 0;
const ok = (cond: unknown, what: string, info?: unknown) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}${!cond && info !== undefined ? ` ${JSON.stringify(info).slice(0, 300)}` : ""}`); if (!cond) failed++; };
const noThrow = (f: () => unknown) => { try { f(); return true; } catch (e) { console.log("   threw:", (e as Error).message); return false; } };

// ═════════════ the day planner ═════════════
{
  const plan = planDay({ seconds: 26, mood: "upbeat_pop", lang: "bn" });
  const b = plan.beats;
  ok(b.length >= 6 && b[0].startSec === 0, "the default day plans its beats from zero", b.length);
  ok(b.every((x, i) => i === 0 || Math.abs(x.startSec - b[i - 1].endSec) < 1e-6), "beats run back to back");
  ok(Math.abs(plan.seconds - 26) <= plan.form.barSec, "the plan fills the length asked (within a bar)", plan.seconds);
  const shots = routineShots(plan);
  ok(shots.every((s) => s.endSec - s.startSec >= MIN_SHOT - 1e-6), "every shot is at least two seconds", shots.map((s) => +(s.endSec - s.startSec).toFixed(2)));
  const half = plan.form.barSec / 2;
  ok(b.every((x) => Math.abs(x.startSec / half - Math.round(x.startSec / half)) < 1e-3 || plan.form.drops.some((d) => Math.abs(d - x.startSec) < 1e-3)), "every cut lands on the music's half-bar grid (or a drop)");
  ok(b.every((x, i) => i === 0 || x.clock >= b[i - 1].clock), "the clock only runs forward");
  ok(b.every((x) => /[০-৯]/.test(x.stamp) && !/[0-9]/.test(x.stamp)), "Bangla stamps use Bangla digits", b.map((x) => x.stamp));
  ok(b.some((x) => x.take === 1), "a slow action is cut as two takes (a jump cut)");
  const hero = b.find((x) => x.def.hero);
  ok(!!hero && plan.form.drops.some((d) => Math.abs(d - hero.startSec) < 1e-3), "the commute lands on the drop", { hero: hero?.startSec, drops: plan.form.drops });
  ok(stampOf("06:30") === "সকাল ৬:৩০" && stampOf("13:05") === "দুপুর ১:০৫" && stampOf("21:00") === "রাত ৯:০০" && stampOf("06:30", "en") === "6:30 AM" && stampOf("00:15", "en") === "12:15 AM", "stamps say the part of the day, 12-hour");
  const days = planDay({ activities: ["alarm", "brush", "commute", "work", "sleep"], days: 3, seconds: 30, mood: "lofi" });
  const lens = [1, 2, 3].map((d) => days.beats.filter((x) => x.day === d).reduce((a, x) => a + x.endSec - x.startSec, 0));
  ok(lens[0] > lens[1] && lens[1] >= lens[2] && lens[2] > 0, "days 2 and 3 repeat the routine, each shorter", lens);
  ok(days.beats.filter((x) => x.day === 2).every((x) => x.stamp.startsWith("দিন ২")), "later days carry a day stamp");
  const timed = planDay({ activities: [{ activity: "tea", at: "09:00" }, { activity: "brush", at: "07:00" }, "flying_carpet", { activity: "sleep", text: "অবশেষে ঘুম" }] });
  ok(timed.beats[1].clock > timed.beats[0].clock && timed.notes.some((n) => n.includes("flying_carpet")) && timed.beats.some((x) => x.label === "অবশেষে ঘুম"), "a time set earlier than the last is moved later, unknown activities are noted, captions kept", timed.notes);
  const junk: unknown[] = [undefined, null, {}, { activities: "tea" }, { activities: [null, 5, {}, []] }, { seconds: -5, days: 99, mood: 7 }, { seconds: Infinity, pace: "zoom" }, { activities: Array(40).fill("tea") }];
  ok(junk.every((j) => noThrow(() => { const p = planDay(j as never); if (!p.beats.length || p.beats.some((x) => !Number.isFinite(x.startSec) || !Number.isFinite(x.endSec) || x.endSec <= x.startSec)) throw new Error("bad plan"); })), "junk input plans a sound day and never throws");
  for (const mood of MODERN_MOODS) for (const pace of ["quick", "steady"] as const) for (const sec of [10, 20, 45]) {
    const p = planDay({ mood, pace, seconds: sec });
    const short = routineShots(p).filter((s) => s.endSec - s.startSec < MIN_SHOT - 1e-6);
    if (short.length) ok(false, `${mood}/${pace}/${sec}s: shots shorter than two seconds`, short.length);
  }
  ok(true, "every mood, pace and length keeps shots at least two seconds long");
  ok(ACTIVITY_IDS.length >= 18, "the activity list covers a day", ACTIVITY_IDS.length);
}

// ═════════════ the direction through the real contract ═════════════
{
  const raw = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
  const who = raw.characters[0].id as string;
  const plan = planDay({ seconds: 26, mood: "upbeat_pop", who });
  const dir = routineDirection(plan, { seed: 77 });
  const base = raw.scenes[0];
  const scenes = routineScenes(plan).map((s) => ({ ...base, ...s, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null, narrated: true }));
  const t0 = SceneTimelineSchema.parse({ ...raw, staging: undefined, template: "rubberHose", sfx: false, scenes });
  const { staging, notes } = toStaging(dir, t0);
  const st = staging as Staging;
  ok(st.shots.length === scenes.length && st.sets.length === 3, "one staged shot per routine shot, three sets", { shots: st.shots.length, scenes: scenes.length });
  ok(st.shots.every((s) => s.overlay?.some((o) => o.id === "stamp" && o.kind === "caption" && !!o.text)), "every shot keeps its time stamp overlay through the contract");
  ok(st.shots.some((s) => (s.cam?.length ?? 0) >= 2), "jump cuts arrive as camera cuts inside a shot");
  ok(st.shots.every((s) => s.timeOfDay !== undefined), "every shot carries its hour (evening and night darken)");
  const serious = notes.filter((n) => !/used|nearest|moved/.test(n));
  ok(serious.length <= 2, "the contract accepts the direction with at most minor repairs", notes);
  if (notes.length) console.log("   notes:", notes.slice(0, 6).join(" | "));
  if (OUT) {
    fs.mkdirSync(OUT, { recursive: true });
    const file = path.join(OUT, "routine.timeline.json");
    fs.writeFileSync(file, JSON.stringify({ ...t0, staging: st }, null, 1));
    console.log(`   wrote ${file} (render: npx tsx scripts/render-timeline.ts ${file} ${path.join(OUT, "routine.mp4")})`);
  }
}

// ═════════════ choreography ═════════════
{
  // the assignment is exact: brute force agrees on small random matrices
  const perms = (n: number): number[][] => (n === 1 ? [[0]] : perms(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)])));
  let r = 12345; const rnd = () => ((r = (r * 1103515245 + 12345) >>> 0) / 2 ** 32);
  let exact = true;
  for (let k = 0; k < 40; k++) {
    const n = 2 + (k % 5), m = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.round(rnd() * 100)));
    const a = hungarian(m), costA = a.reduce((s, j, i) => s + m[i][j], 0);
    const best = Math.min(...perms(n).map((p) => p.reduce((s, j, i) => s + m[i][j], 0)));
    if (costA !== best || new Set(a).size !== n) exact = false;
  }
  ok(exact, "the Hungarian assignment is optimal and one-to-one");
  ok(["v", "line", "rows2", "circle", "wedge", "diamond", "column", "slots", "junk"].every((sh) => [1, 4, 8].every((n) => { const s = shapeSlots(sh, n); return s.length === n && s.every((p) => p.x >= 0 && p.x <= 1 && p.z >= 0 && p.z <= 1); })), "every shape gives a slot per performer on the floor");
  const dance: Routine = {
    performers: ["m1", "m2", "m3", "m4", "m5", "m6", "m7"], grid: { bpm: 118, beatsPerBar: 4, startBar: 0 },
    formations: [{ bar: 0, shape: "v", lead: "m4" }, { bar: 4, shape: "line", transition: "weave" }, { bar: 8, shape: "rows2", transition: "swap_pairs" }, { bar: 12, shape: "circle", transition: "spiral" }, { bar: 16, shape: "wedge", lead: "m1", transition: "burst" }],
    moves: [{ bar: 0, beat: 1, who: "all", move: "pose_hit" }, { bar: 2, beat: 3, who: ["m4"], move: "finger_heart", others: "hold" }, { bar: 4, beat: 1, who: "odd", move: "body_wave", stagger: 0.25, mirror: "even" }],
  };
  const plans = planFormations(dance);
  ok(plans[0].pos[3].z === Math.max(...plans[0].pos.map((p) => p.z)), "the lead takes the front of the V");
  ok(plans[4].pos[0].z === Math.max(...plans[4].pos.map((p) => p.z)), "a new lead takes the wedge's point");
  const barSec = (60 / 118) * 4;
  let maxStep = 0, minGap = Infinity;
  for (let f = 0; f < 20 * barSec * 30; f++) {
    const a = routineAt(dance, f / 30), b = routineAt(dance, (f + 1) / 30);
    a.forEach((p, i) => { maxStep = Math.max(maxStep, Math.hypot(p.x - b[i].x, p.z - b[i].z)); });
    for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) minGap = Math.min(minGap, Math.hypot(a[i].x - a[j].x, (a[i].z - a[j].z) * 0.6));
  }
  ok(maxStep < 0.06, "performers move smoothly frame to frame", maxStep);
  ok(minGap > MIN_GAP * 0.45, "nobody walks through anybody", minGap);
  const at = (bar: number) => routineAt(dance, bar * barSec);
  ok(at(2.9).every((p) => (p.id === "m4" ? p.move === "finger_heart" && !p.hold : p.hold)), "a solo move holds the others");
  const w = at(4.3);
  ok(w[0].move === "body_wave" && w[6].move !== "body_wave" && w[1].move === "body_wave" && w[1].mirror && !w[0].mirror && !w[5].hold, "odd performers wave (staggered), even ones mirror it, the hold is released", w.map((p) => [p.move, p.mirror, p.hold]));
  ok(w[0].moveU > w[2].moveU, "a stagger ripples down the line");
  ok([null, {}, { performers: "x" }, { performers: ["a"], formations: [{ shape: 5 }], moves: [null] }].every((j) => noThrow(() => routineAt(j as never, 3))), "junk routines never throw");
  const s = floorToStage({ x: 0.5, z: 1 });
  ok(s.x === 540 && s.y > 1240 && s.scale > 1, "floor units map to the 2D stage (front is lower and bigger)", s);
}

// ═════════════ modern moods ═════════════
{
  ok(modernMoodOf("Lo-Fi") === "lofi" && modernMoodOf("trap") === "hype" && modernMoodOf("epic") === "cinematic" && modernMoodOf("banana") === undefined, "mood words are read loosely");
  const CEIL = Math.pow(10, -1 / 20) + 1e-4;
  for (const mood of MODERN_MOODS) {
    const a = renderMusic2(mood, { seconds: 14, seed: 5 }), b = renderMusic2(mood, { seconds: 14, seed: 5 });
    const L = lufs(a.samples), P = peakOf(a.samples), sec = a.samples.length / RATE;
    ok(a.samples.every((v) => Number.isFinite(v)), `${mood}: finite`);
    ok(Math.abs(L - -18) < 1, `${mood}: loudness on target`, L);
    ok(P <= CEIL, `${mood}: peak under -1 dBFS`, P);
    ok(Math.abs(sec - a.form.seconds) < 0.01, `${mood}: the declared length`, { sec, form: a.form.seconds });
    ok(fingerprint(a.samples) === fingerprint(b.samples), `${mood}: deterministic`);
    const f = a.form;
    ok(f.sections.every((x, i) => i === 0 || x.startBar === f.sections[i - 1].startBar + f.sections[i - 1].bars) && f.sections.at(-1)!.part === "outro" && f.sections[0].part === "intro", `${mood}: the form runs intro to outro without gaps`);
    ok(f.drops.length >= 1, `${mood}: a chorus or drop to cut on`, f.drops);
    if (OUT) fs.writeFileSync(path.join(OUT, `mood-${mood}.wav`), toWav(a.samples, RATE));
  }
  const hype = songForm2("hype", 30);
  const gi = hype.sections.findIndex((s) => s.part === "gap");
  ok(gi > 0 && hype.sections[gi].bars === 1 && hype.sections[gi + 1].part === "drop", "hype: one bar of silence, then the drop", hype.sections.map((s) => s.part));
  const loop = renderMusic2("lofi", { seconds: 12, loop: true, seed: 3 });
  const n = loop.samples.length, x = loop.samples;
  ok(Math.abs(n / RATE - loop.form.bars * loop.form.barSec) < 0.01, "a loop is exactly its bars long");
  ok(Math.abs(x[n - 1] - x[0]) < 0.08, "a loop joins without a click", Math.abs(x[n - 1] - x[0]));
  const old = asSongForm(songForm2("upbeat_pop", 24));
  ok(snapToMarker(old, old.sections[2].startSec + 0.2) === old.sections[2].startSec && sectionAt(old, 0.1)?.kind === "intro", "the old song-form tools read a modern form");
  ok([undefined, null, 5, "zzz", {}].every((m) => noThrow(() => songForm2(m, Number.NaN))) && songForm2("zzz", 10).mood === "chill", "an unknown mood plays chill and nothing throws");
}

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall routine checks passed");
process.exit(failed ? 1 : 0);
