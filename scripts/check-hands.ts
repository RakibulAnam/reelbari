/**
 * Deeds with hands, things and other people (STORY 5.4), each by itself: small made-up records in English ids go through the
 * whole studio without any AI, and the finished film is asked: is the hand there at the word, is the thing then where the
 * record says, in the next scene too, is no face covered, does the thing stay the same.
 *
 *   npm run check:hands [names...]   --rows (every row standing, sitting, kneeling, lying)   --free (60 free descriptions)   --style clay      --save <folder>   (keeps the timelines and a list of moments for bench-pictures.ts stills)
 */
import fs from "node:fs";
import path from "node:path";
import { memoryStore } from "../src/lib/freshness/memory";
import { runStudio } from "../src/lib/studio";
import { keptRecord } from "../src/lib/story";
import { measure } from "../src/lib/story/check";
import { play } from "../src/lib/story/play";
import { bodyGoal, goalOf } from "../src/lib/story/stage/goals";
import { clockOf } from "../src/lib/story/recut";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import { standDepth } from "../src/remotion/stage/lensframe";
import { METRE } from "../src/remotion/stage/room";
import { perform } from "../src/remotion/stage/perform";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { bodyOf, solve, unitPx, viewOf } from "../src/remotion/stage/styles/figure/late";
import { project } from "../src/remotion/recipe";
import { actingFor } from "../src/remotion/stage/styles/figure/acting";
import { partAt, recipeFor } from "../src/remotion/stage/styles/figure/where";

const args = process.argv.slice(2), opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined), names = args.filter((a, i) => !a.startsWith("--") && !/^--(?:style|save|idle)$/.test(args[i - 1] ?? ""));
const PEOPLE = [["asha", "Asha", "female", "adult"], ["omar", "Omar", "male", "adult"], ["nani", "Nani", "female", "elder"], ["bilu", "Bilu", "male", "child"]] as const;
/** `start` and `things` as on the wire; a line is a sentence: "who do with > to : part = end | other end" and ";" between two deeds; "who:" first makes it spoken by them */
type Case = { id: string; start: string; things?: string; has?: string[]; out?: true; lines: string[]; feel?: Record<number, Record<string, string>>; /** what goes on around them from a sentence on */ world?: Record<number, { what: string; how?: string }[]> };
const CASES: Case[] = [
  { id: "give-note", start: "asha stand, omar stand", things: "note in asha hand", lines: ["asha give note > omar", "omar: read note", "asha look > omar"] },
  { id: "give-painting", start: "asha stand, omar stand", things: "painting in asha hand", lines: ["asha: hold painting", "asha give painting > omar", "omar laugh"] },
  { id: "painting-left", start: "asha stand, omar stand", things: "painting in omar hands", lines: ["omar: hold painting", "asha look > omar"] },
  { id: "box", start: "asha stand, omar stand", things: "box in omar hands", has: ["table"], lines: ["omar: hold box : hands", "omar put box > table", "omar hug > asha"] },
  { id: "sit-tea", start: "nani sit on chair, omar stand", things: "cup on table", has: ["chair", "table"], lines: ["omar take cup", "omar give cup > nani", "nani drink cup"] },
  { id: "umbrella", start: "asha stand, bilu stand", things: "umbrella in asha hand", out: true, lines: ["asha open umbrella", "asha: hold umbrella > bilu", "asha give umbrella > bilu"] },
  { id: "glasses", start: "nani stand, omar stand", things: "glasses on nani head", lines: ["nani other (hands searching the empty air around her face)", "omar laugh", "nani take glasses ; nani wear glasses"] },
  { id: "cake", start: "asha sit on sofa, omar stand", things: "cake on table, knife in omar hand", has: ["sofa", "table"], lines: ["omar cut > cake", "omar take cake", "omar give cake > asha", "asha eat cake"] },
  { id: "cry-ball", start: "asha stand, omar stand", things: "ball in asha hand", lines: ["asha cry", "omar look > asha"], feel: { 2: { asha: "shy" } } },
  { id: "stick", start: "omar stand, nani stand", things: "stick in omar hand", out: true, lines: ["omar: hold stick (stick raised high)", "omar hit stick > nani", "nani cry", "omar drop stick"] },
  { id: "coat", start: "asha stand, nani stand", things: "coat in asha hands", out: true, lines: ["asha put coat > nani = stand | coat on nani back", "nani touch > asha : hand", "nani: laugh"] },
  { id: "free", start: "asha stand, omar sit on chair", has: ["chair"], lines: ["asha other (one finger raised before her face)", "asha other (both hands spread wide)", "omar other (shake head slowly)", "omar other (both hands rub both legs)", "asha other (cup hands and shout)", "asha other (arms up, cheering)"] },
  { id: "feel", start: "asha stand, omar stand, nani sit on chair", has: ["chair"], lines: ["asha look > omar", "omar: look > asha", "nani: look > asha", "asha look > nani"], feel: { 1: { asha: "sad", omar: "angry" }, 2: { asha: "shock", omar: "angry" }, 3: { nani: "worried", asha: "afraid" }, 4: { asha: "cry", nani: "sad" } } },
  { id: "face", start: "asha stand, omar stand", things: "cloth in asha hand", lines: ["asha wipe cloth > omar : mouth", "omar call phone", "asha touch : head", "omar hug > asha"] },
  // ── bodies in what goes on and what they feel: speaker, listener and bystander ──
  { id: "in-fire", start: "asha stand, omar stand, nani sit on chair", has: ["chair", "curtain"], lines: ["asha look > omar", "omar: look > asha", "nani look > omar", "asha: look > nani"], world: { 1: [{ what: "fire", how: "the curtain burns" }], 2: [{ what: "smoke", how: "smoke fills the room" }], 4: [{ what: "calm" }] } },
  { id: "in-flood", start: "asha stand, omar stand", out: true, lines: ["asha look > omar", "omar: look > asha", "asha look > omar"], world: { 1: [{ what: "flood", how: "brown water rushes in" }] } },
  { id: "in-snow", start: "asha stand, omar stand", out: true, lines: ["asha look > omar", "omar: look > asha"], world: { 1: [{ what: "snow", how: "thick snow" }] } },
  { id: "grief", start: "asha stand, omar stand, nani sit on chair", has: ["chair"], lines: ["asha look > nani", "omar: look > asha", "asha look > omar"], feel: { 1: { asha: "sad", nani: "sad" }, 2: { omar: "sad" }, 3: { asha: "afraid", omar: "tired" } } },
  { id: "all-laugh", start: "asha stand, omar stand, nani sit on chair", has: ["chair"], lines: ["asha look > nani", "asha laugh ; omar laugh ; nani laugh", "omar: look > nani"], feel: { 2: { asha: "laugh" } } },
  { id: "after-run", start: "asha stand, omar stand", out: true, lines: ["omar run ; asha run > omar", "asha stand ; omar stand", "omar: look > asha"], feel: { 2: { asha: "angry" } } },
  // ── two bodies that meet ──
  { id: "pull-up", start: "asha lie, omar stand", lines: ["asha look > omar", "omar pull > asha : hand = stand | asha stand", "asha: look > omar"] },
  { id: "help-up", start: "nani sit, omar stand", lines: ["omar take > nani : hand", "omar lift > nani = stand | nani stand", "nani hug > omar"] },
  { id: "catch-her", start: "asha stand, omar stand", lines: ["asha slip = stand", "omar catch > asha", "omar hold > asha : hand"] },
  { id: "hand-in-hand", start: "asha stand, bilu stand", out: true, lines: ["asha hold > bilu : hand", "bilu: look > asha", "asha hug > bilu"] },
  // ── the thing that does the deed, at its true size ──
  { id: "falls", start: "asha stand, omar stand", things: "candle on table", has: ["table", "curtain"], lines: ["asha look > candle", "candle fall > curtain | candle beside curtain", "omar: look > candle"] },
  { id: "wash", start: "asha stand, omar stand", things: "soap in asha hand", has: ["sink"], lines: ["asha touch soap (both hands rub soap under running tap) : hands = stand at sink", "asha give soap > omar", "omar wipe soap > sink : hands = stand at sink"] },
  { id: "phone", start: "asha stand, omar stand", things: "phone in asha hand", lines: ["asha look > phone", "asha give phone > omar", "omar: look > phone"] },
  { id: "worn", start: "asha stand, omar stand", things: "helmet on asha head, poster in omar hands", out: true, lines: ["asha look > omar", "omar hold poster : hands", "omar: hold poster (raised high)"] },
  { id: "eats", start: "asha stand, omar sit on chair", things: "singara in asha hand, bowl in omar hand", has: ["chair"], lines: ["asha eat singara", "omar eat bowl", "asha: look > omar"] },
  { id: "candle", start: "bilu stand, asha stand", things: "candle on table, paper on table", has: ["table"], lines: ["bilu blow > candle", "asha take paper", "asha write > paper", "asha read paper"] },
];
/** every row in every position: the doer stands, sits, kneels and lies; what is asked of it is in `one` */
const ROWS: Record<string, { line: string; things?: string; has?: string; not?: string }> = {
  take: { line: "asha take cup", things: "cup on table", has: "table", not: "lie" }, give: { line: "asha give cup > omar", things: "cup in asha hand" }, get: { line: "asha take cup > omar", things: "cup in omar hand" }, put: { line: "asha put cup > table", things: "cup in asha hand", has: "table", not: "lie" }, show: { line: "asha hold book > omar", things: "book in asha hand" }, big: { line: "asha hold painting", things: "painting in asha hands" },
  wear: { line: "asha wear glasses", things: "glasses in asha hand" }, takeoff: { line: "asha takeoff glasses", things: "glasses on asha eyes" }, eat: { line: "asha eat mango", things: "mango in asha hand" }, drink: { line: "asha drink cup", things: "cup in asha hand" }, call: { line: "asha call phone", things: "phone in asha hand" }, read: { line: "asha read letter", things: "letter in asha hand" }, write: { line: "asha write > notebook", things: "notebook in asha hand" },
  head: { line: "asha touch : head" }, wipe: { line: "asha wipe : mouth" }, hold: { line: "asha hold > omar : hand" }, hug: { line: "asha hug > omar" }, laugh: { line: "asha laugh" }, cry: { line: "asha cry" }, point: { line: "asha point > omar" }, wave: { line: "asha wave > omar" }, drop: { line: "asha drop cup", things: "cup in asha hand" }, throw: { line: "asha throw ball > omar", things: "ball in asha hand" }, hit: { line: "asha hit stick > omar", things: "stick in asha hand" }, blow: { line: "asha blow > candle", things: "candle in omar hand" },
};
const HOW = { stand: ["stand", ""], sit: ["sit on chair", "chair"], kneel: ["kneel", ""], lie: ["lie on bed", "bed"] } as const;
/** deeds that need the hand somewhere: a step or an act of theirs has to be there at the word */
const HANDY = /^(?:take|put|hold|wear|takeoff|eat|call|write|touch|wipe|hug|open|close|cut|cook|work|give|throw|hit)$/;
if (args.includes("--rows")) { CASES.length = 0; for (const [row, r] of Object.entries(ROWS)) for (const [k, [is, on]] of Object.entries(HOW)) if (r.not !== k) CASES.push({ id: `${row}-${k}`, start: `asha ${is}, omar stand`, things: r.things, has: [on, r.has ?? ""].filter(Boolean), lines: [r.line, "omar look > asha"] }); }

/** 60 free descriptions, as a writer puts them, and what the body has to do for each: a deed, "hand <place>", "act <pose>", "mood", "no"; "|" for more than one good answer. The answers were written down before the first run */
const FREE: [string, string][] = [
  ["hands the letter to omar", "give letter omar"], ["passes the cup over to nani", "give cup nani"], ["picks up the letter from the table", "take letter table|take letter"], ["snatches the phone off the table", "take phone table|take phone"], ["tucks the letter into the box", "put letter box"], ["places the cup on the table", "put cup table"], ["holds the painting out toward omar", "hold painting omar"], ["shows omar the phone", "hold phone omar"], ["raises the lantern high", "hold lantern"], ["lets the cup fall", "drop cup"],
  ["pushes the box toward nani", "push box|push nani"], ["drags the box across the floor", "pull box"], ["pats nani on the back", "touch nani"], ["strokes the cat", "touch cat"], ["scratches her own head", "hand self.head|touch"], ["reaches for the lantern", "reach lantern"], ["points at the door", "point door|point"], ["waves to omar", "wave omar"], ["nods slowly", "nod"], ["slices the cake with the knife", "cut cake"],
  ["blows on the candle", "blow candle"], ["squats beside the box", "bend box|bend"], ["bursts out in giggles, giggles loudly", "laugh"], ["sobs quietly", "cry"], ["stares at the painting", "look painting"], ["glances at omar", "look omar"], ["embraces nani", "hug nani"], ["hops with joy", "jump"], ["wipes the table with the cloth", "wipe table"], ["lifts the lantern above her head", "hold lantern"],
  ["covers her mouth with both hands", "hand self.mouth"], ["hand flies to his mouth", "hand self.mouth"], ["covers his eyes", "hand self.eyes"], ["wipes sweat, hand across forehead", "hand self.forehead|wipe"], ["rests chin on her hand", "act think"], ["rubs his sore knee", "hand self.knee"], ["clutches her leg in pain", "hand self.knee"], ["presses a hand to her chest", "hand self.chest|touch"], ["shakes her head", "no"], ["shrugs", "act shrug"],
  ["palms up, no idea", "act shrug"], ["holds up an open palm: stop gesture", "act stop"], ["pleading with folded hands", "act beg"], ["raises one finger", "act fingerUp"], ["throws both arms in the air", "act cheer"], ["arms shoot up in triumph", "act cheer"], ["pumps fists", "act cheer"], ["spreads arms wide", "act shrug"], ["trembling with fear", "act frozen"], ["shivers", "act frozen"],
  ["holds her breath", "act frozen"], ["smiles softly", "mood happy"], ["closes her eyes", "mood sleepy"], ["winces", "mood sad"], ["cups both hands around the mouth", "hand self.mouth"], ["folds the letter in half", "hand self.front"], ["pours tea into the cup", "hand cup"], ["lights the candle with a match", "hand candle"], ["presses the switch", "hand switch"], ["raises a toast", "act holdUp"],
];
if (args.includes("--free")) {
  const things = ["letter", "cup", "box", "table", "phone", "painting", "lantern", "cat", "door", "cake", "knife", "candle", "cloth", "switch"]; let right = 0; const wrong: string[] = [], none: string[] = [];
  for (const [how, want] of FREE) { const g = goalOf(how, ["omar", "nani"], things), b = g ? null : bodyGoal(how, things), got = g ? [g.do, g.with, g.to].filter(Boolean).join(" ") : b && !b.rest ? b.hand ? `hand ${b.hand.target}` : b.act ? `act ${b.act}` : b.no ? "no" : `mood ${b.mood}` : ""; if (!got) none.push(how); else if (want.split("|").some((w) => got === w || got.startsWith(`${w} `))) right++; else wrong.push(`${how}: ${got}, not ${want}`); }
  for (const w of wrong) console.log(`  ✗ ${w}`); for (const n of none) console.log(`  - nothing: ${n}`); console.log(`${FREE.length} free descriptions: ${right} right, ${wrong.length} wrong, ${none.length} without a goal`); process.exit(wrong.length || right < 50 ? 1 : 0);
}

function build(c: Case, style: string): { t: SceneTimeline; answer: string } {
  const spots = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean).map((x) => ({ who: x.split(" ")[0], is: x.split(" ").slice(1).join(" ") })), who = PEOPLE.filter(([id]) => new RegExp(`\\b${id}\\b`).test(`${c.start} ${c.lines.join(" ")}`));
  const scenes: unknown[] = [], beats = c.lines.map((line, i) => {
    const says = /^(\w+):/.exec(line)?.[1], said: string[] = [], deeds = line.replace(/^(\w+):/, "$1").split(";").map((x, k) => {
      const m = /^\s*(\S+)\s+(\S+)(?:\s+([^>:=|()\s]+))?(?:\s*\(([^)]*)\))?(?:\s*>\s*([^:=|]+?))?(?:\s*:\s*([^=|]+?))?(?:\s*=\s*([^|]+?))?(?:\s*\|\s*(\S+)\s+(.+))?\s*$/.exec(x); if (!m) throw new Error(`cannot read "${x}"`); const [, w, d, thing, how, to, part, end, other, otherEnd] = m, word = `${d}${k}`;
      said.push(`and then ${w} ${word} it slowly`); return { who: w, do: d, word, ...(how ? { how } : {}), ...(thing ? { with: thing } : {}), ...(to ? { to } : {}), ...(part ? { part } : {}), ...(end ? { end } : {}), ...(other ? { then: { [other]: otherEnd } } : {}), key: true };
    });
    scenes.push({ id: `s${i}`, headline: "x", voiceover: `${said.join(", ")}.`, ...(says ? { speaker: says } : { narrated: true, speaker: "" }), durationSec: 3 }); return { s: i + 1, place: "here", deeds, ...(c.feel?.[i + 1] ? { feel: c.feel[i + 1] } : {}), ...(c.world?.[i + 1] ? { world: c.world[i + 1] } : {}) };
  });
  const t = SceneTimelineSchema.parse({ title: "hands", template: style, language: "en", characters: who.map(([id, name, gender, age]) => ({ id, name, gender, age })), scenes }) as SceneTimeline;
  return { t, answer: JSON.stringify({ places: [{ id: "here", what: c.out ? "village road" : "living room", in: !c.out, time: "day", has: c.has ?? [] }], cast: who.map(([id]) => ({ id, what: id })), start: spots(c.start), things: spots(c.things ?? "").map((x) => ({ id: x.who, is: x.is })), beats }) };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any;
/**
 * The resting body and the face against the story: twice a second everybody who has nothing in hand and nothing to do is looked at as
 * they are drawn. In fire, smoke, water, cold, fear, grief and right after a run nobody stands at ease (hands on the hips, folded arms) or
 * straight up as if nothing were; and no face says the opposite of what is told.
 */
function idles(t: SceneTimeline): { n: number; wrong: { who: string; sec: number; why: string }[] } {
  const rec = keptRecord(t), wrong: { who: string; sec: number; why: string }[] = []; if (!rec) return { n: 0, wrong }; const told = play(rec), C = clockOf(t, rec), N = computeTimelineMeta(t, null).sceneFrames; let n = 0, from = 0;
  N.forEach((dur, i) => {
    const shot = (t.staging as Any).shots[i], place = rec.beats.find((b) => rec.sentences.find((s) => s.n === b.s)?.scene === i)?.place;
    if (!shot?.travel && !shot?.combat && !shot?.world?.arena) for (let f = 12; f < dur - 6; f += 15) {
      const u = f / dur, on = (x: { a: { s: number; k: number }; b: { s: number; k: number } }) => { const p = C.at(x.a), q = C.at(x.b); return p.scene + p.u <= i + u - 0.03 && q.scene + q.u > i + u + 0.03; }, fr = shotFrame(t, t.scenes[i], i, f, dur, from, 1) as Any, around = told.world.filter((w) => (!w.v.place || w.v.place === place) && on(w)).map((w) => w.v.what);
      for (const a0 of fr.pl.actors) {
        const id = rec.cast.find((c) => c.id === a0.who)?.id; if (!id || a0.thingPx || a0.spot.startsWith("off") || a0.x < 0 || a0.x > 1080 || a0.walking || a0.ride || (fr.links.bodies[a0.who]?.w ?? 0) > 0.05 || (fr.pl.act.pose[a0.who]?.w ?? 0) > 0.05) continue;
        const touch = fr.pl.touch?.[a0.who], feel = told.feel[id]?.filter(on).pop()?.v, peril = !/^(?:calm|happy|laugh|proud|love|angry)$/.test(feel ?? "") && around.some((w) => /^(?:fire|smoke|quake|flood)$/.test(w)), low = feel === "sad" || feel === "afraid" || around.includes("snow") && !feel, a = perform(a0, fr.pl, { timeline: t, scene: t.scenes[i], index: i, dur, bound: 0 } as Any) as Any, sec = (from + f) / (t.fps || 30), p = a.pose;
        if (!peril && !low && !feel) continue; n++; const no = (why: string) => wrong.push({ who: id, sec, why });
        const hips = p.armN[0] < -25 && p.armN[1] > 25 || p.armF[0] > 25 && p.armF[1] < -20 && p.head < 12; if ((peril || low) && !touch && hips) no(`stands at ease (${peril ? around.join(", ") : feel ?? around[0]})`);
        const stands = p.hip > 180, plain = stands && p.hip > 216 && Math.abs(p.lean) < 7 && p.head < 10 && p.armN[1] < 60 && p.armF[1] < 60; if ((peril || low) && !touch && plain) no(`stands as if nothing were (${peril ? around.join(", ") : feel ?? around[0]})`);
        const good = /laugh|happy|love|proud/.test(feel ?? ""), badly = /sad|cry|afraid|worried|shock/.test(feel ?? "") || peril; if (good ? !/happy/.test(a0.mood) : badly && /happy|neutral|deadpan/.test(a0.mood)) no(`the face is ${a0.mood} (${feel ?? around.join(", ")})`);
      }
    }
    from += dur;
  });
  return { n, wrong };
}
/**
 * How far the drawn hand is from a place of its own body, px of the stage. The stage's rig is one narrow body with arms of one length, and a
 * short-armed granny's rig ends 7 cm under her own crown; what is drawn sends the hand of HER body to HER crown (figure/stage.tsx), so that is what is asked.
 */
function ownGap(t: SceneTimeline, scene: number, dur: number, fr: Any, a0: Any, target: string): number | null {
  const r = recipeFor(t, a0.who), to = partAt(a0, target.split(".")[1]); if (!r || !to || a0.ride) return null;
  const a = perform(a0, fr.pl, { timeline: t, scene: t.scenes[scene], index: scene, dur, bound: fr.links.bodies[a0.who]?.w ?? 0 } as Any), b = bodyOf(r), px = unitPx(a, b), sec = fr.pl.g / (t.fps || 30);
  const F = solve(b, actingFor({ recipe: r, a, sec, talk: 0, reach: [{ by: 0, at: to, k: Math.min(1, fr.pl.touch?.[a0.who]?.k ?? 1) }] } as Any, b, px), sec), v = viewOf(F), arms = F.limbs.filter((l) => l.limb.use === "arm"); if (!arms.length) return null;
  // (from the wrist to the finger tips it is all hand: the nearest point of it counts)
  return Math.min(...arms.map((l) => { const q = project(l.points[l.points.length - 1], v); return Math.max(0, Math.hypot(a.x + q.x * px * a.face - to.x, a.y + q.y * px - to.y) - l.limb.end * px); }));
}
const said = new Set<string>(); let bad = 0; const fail = (s: string) => { bad++; console.log(`  ✗ ${s}`); };
async function one(c: Case, style: string, stills: { tl: string; sec: number; name: string }[]) {
  const { t: draft, answer } = build(c, style), warn = console.warn; console.warn = () => {}; const r = await runStudio(draft, (async (role: string) => { if (role !== "story") throw new Error("not recorded"); return answer; }) as never, { page: "check", source: "", freshness: memoryStore() } as never).finally(() => { console.warn = warn; });
  const t = r.timeline as SceneTimeline, rec = keptRecord(t); if (!rec) return fail(`${c.id} ${style}: no record`); const told = play(rec), C = clockOf(t, rec), seen = measure(t, 8), from: number[] = []; t.scenes.reduce((a, _, i) => { from[i] = a; return a + C.sec(i); }, 0);
  const file = opt("--save") && path.join(opt("--save")!, `${c.id}-${style}.json`); if (file) fs.writeFileSync(file, JSON.stringify(t));
  told.deeds.forEach((d) => { const q = C.at(d.at), s = from[q.scene] + q.u * C.sec(q.scene); if (file) for (const [k, dt] of [["a", 0.05], ["b", 0.9]] as const) stills.push({ tl: file, sec: s + dt, name: `${c.id}-${style}-${String(d.n).padStart(2, "0")}${k}` }); });
  if (args.includes("--show")) console.log(JSON.stringify((t.staging as { shots: { actors: unknown; steps: unknown; actions: unknown; lays: unknown }[] }).shots.map((s) => ({ a: s.actors, s: s.steps, x: s.actions, l: s.lays })), null, 0).replace(/\},\{"a"/g, '},\n{"a"'));
  for (const f of seen.faults) fail(`${c.id} ${style}: ${f.code} at ${f.t.toFixed(1)} s, ${f.why}`);
  { const q = idles(t), by = new Map<string, number[]>(); for (const w of q.wrong) by.set(`${w.who} ${w.why}`, [...(by.get(`${w.who} ${w.why}`) ?? []), w.sec]); for (const [k, l] of by) if (l.length > 1) fail(`${c.id} ${style}: ${k} at ${l.slice(0, 4).map((x) => x.toFixed(1)).join(", ")} s`); }
  // ── the hand at the word, on what it is for ──
  const N = computeTimelineMeta(t, null).sceneFrames, starts = N.map((_, i) => N.slice(0, i).reduce((a, b) => a + b, 0)), no = (why: string) => fail(`${c.id} ${style}: ${why}`);
  for (const d of told.deeds) {
    if (!HANDY.test(d.do)) continue; const q = C.at(d.at), sh = (t.staging as Any).shots[q.scene], f0 = Math.min(N[q.scene] - 1, Math.round(q.u * N[q.scene]) + 1);
    // (the word is spoken for a third of a second: a hand that chews, wipes or stirs is on its place somewhere in it)
    let tc: Any, a: Any, cm = Infinity; for (let f = f0; f <= Math.min(N[q.scene] - 1, f0 + 9); f += 3) { const fr = shotFrame(t, t.scenes[q.scene], q.scene, f, N[q.scene], starts[q.scene], 1) as Any, c = fr.pl.touch?.[d.who], b = fr.pl.actors.find((x: Any) => x.who === d.who); if (c?.target && b) { const own = c.target.startsWith("self.") ? ownGap(t, q.scene, N[q.scene], fr, b, c.target) : null, v = ((own ?? c.gap) * standDepth(fr.pl, b)) / 30 / METRE; if (v < cm) { cm = v; tc = c; a = b; } } }
    const act = (sh.actions ?? []).some((x: Any) => (x.who === d.who || x.to === d.who) && Math.abs(x.t - q.u) < 0.03); if (!tc?.target && !act) { no(`${d.who} ${d.do}: no hand goes anywhere at the word`); continue; }
    if (tc?.target && a && /* (held out into the air there is nothing to meet) */ !/^(?:ahead|up|away|down|behind|self\.over)$/.test(tc.target)) { if (cm > 6) no(`${d.who} ${d.do}: the hand is ${Math.round(cm)} cm off ${tc.target} at the word`); }
  }
  // (what is worn is not in a hand as well. A hand that lets go still closes for nine frames, stage/aside.ts gripOf, and a style that draws every third or fourth frame shows it a little longer: 0.45 s in all. What is really held is a fault on the first frame)
  const both = new Map<string, number>(); for (const l of seen.looks) for (const b of l.bodies) for (const x of b.holds) {
    const a = shotFrame(t, t.scenes[l.scene], l.scene, Math.min(N[l.scene] - 1, Math.max(0, Math.round((l.t - from[l.scene]) * 30))), N[l.scene], starts[l.scene], 1).pl.actors.find((q) => q.who === b.who) as Any, k = `${c.id}|${style}|${b.who}|${x}|twice`, w = (a?.worn ?? []).find((q: Any) => q.on !== false && q.thing && x.split(" ").includes(q.thing)); if (!w) { both.delete(k); continue; }
    if (!both.has(k)) both.set(k, l.t); if (said.has(k) || !(a.held === w.thing || l.t - both.get(k)! > 0.45)) continue; said.add(k); no(`${b.who} has the ${x} on and in the hand at ${l.t.toFixed(1)} s`);
  }
  // ── what is held is held by whom the record says: after the deed, at the end, in the next scene ──
  for (const l of seen.looks) {
    const sc = l.scene, u = (l.t - from[sc]) / C.sec(sc); if (u > 0.97) continue; const near = told.deeds.some((d) => { const q = C.at(d.at), s = from[q.scene] + q.u * C.sec(q.scene); return l.t > s - 0.7 && l.t < s + 0.75; }); if (near) continue;
    const sec = (m: { s: number; k: number }) => { const q = C.at(m); return from[q.scene] + q.u * C.sec(q.scene); };
    for (const h of told.holds) if (/^hands?$/.test(h.v.at) && sec(h.a) < l.t - 0.05 && sec(h.b) > l.t + 0.05) for (const b of l.bodies) { if (b.who === h.v.who && b.holds.length && told.holds.some((o) => o !== h && o.v.who === h.v.who && b.holds.some((x) => new RegExp(`\\b${o.v.thing}\\b`).test(x)))) continue; /* (their other thing: laid down for as long) */ const has = b.holds.some((x) => new RegExp(`\\b${h.v.thing}\\b`).test(x)); if (has !== (b.who === h.v.who)) { const k = `${c.id}|${style}|${h.v.thing}|${b.who}|${sc}`; if (!said.has(k)) { said.add(k); no(`${b.who} ${has ? "still has" : "does not have"} the ${h.v.thing} at ${l.t.toFixed(1)} s`); } } }
  }
}
if (opt("--idle")) { // finished reels (a folder of timelines): how often a resting body or a face says the opposite of the story
  let n = 0, w = 0; for (const f of fs.readdirSync(opt("--idle")!).filter((x) => x.endsWith(".json"))) { const j = JSON.parse(fs.readFileSync(path.join(opt("--idle")!, f), "utf8")), q = idles(SceneTimelineSchema.parse(j.t ?? j.timeline ?? j) as SceneTimeline); n += q.n; w += q.wrong.length; const by = new Map<string, number>(); for (const x of q.wrong) by.set(`${x.who} ${x.why}`, (by.get(`${x.who} ${x.why}`) ?? 0) + 1); console.log(`${f}: ${q.wrong.length} of ${q.n}${[...by].map(([k, v]) => `\n    ${v}x ${k}`).join("")}`); }
  console.log(`resting bodies and faces against the story: ${w} of ${n} looks (${((100 * w) / Math.max(1, n)).toFixed(1)} %)`); process.exit(0);
}
(async () => {
  const styles = opt("--style")?.split(",") ?? ["clay", "nakshiKantha", "halftoneComic"], list = CASES.filter((c) => !names.length || names.includes(c.id)), stills: { tl: string; sec: number; name: string }[] = []; if (opt("--save")) fs.mkdirSync(opt("--save")!, { recursive: true });
  for (const c of list) for (const st of styles) await one(c, st, stills);
  if (opt("--save")) fs.writeFileSync(path.join(opt("--save")!, "list.json"), JSON.stringify(stills)); console.log(bad ? `\n${bad} faults` : `\n${list.length} cases, all good`); process.exit(bad ? 1 : 0);
})();
