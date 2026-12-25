/** Proof for the contracts of the new directors (gen 2). */
import { checkEdit } from "../src/lib/director/edit";
import { DIRECTORS, directorOf } from "../src/lib/looks/direction";
import { SETUPS } from "../src/lib/studio/shots/setups";
import { momentsOf, retimeShots, shoot, tell } from "../src/lib/studio/shots";
import { applyWorld } from "../src/lib/studio/worldwords";
import { worldOf } from "../src/lib/world";
import { BODY_ROWS, bodyFor, type Age, type Who } from "../src/remotion/recipe/build";
import { SceneTimelineSchema, TEMPLATE_IDS, type SceneTimeline } from "../src/remotion/schema";
import { cleanStaging, readCamV2 } from "../src/remotion/stage/contract";
import { ensureStaging } from "../src/remotion/stage/direct";
import { toStaging } from "../src/remotion/stage/fromdirection";
import { MANNERS, mannerOf } from "../src/remotion/stage/manner";
import { fromMetres, roomAt, toStage } from "../src/remotion/stage/room";
import { cleanStagingV1 } from "../src/remotion/stage/v1clean";
import { playScene } from "../src/remotion/stage/play";
import { composeShot, planEdits } from "../src/remotion/edit/plan";
import { computeTimelineMeta } from "../src/remotion/utils";
import { worldAt, worldIn, type WorldBlock } from "../src/remotion/world";
import type { CamView } from "../src/remotion/stage/cam";
import type { Staging } from "../src/remotion/stage/types";
import { STORIES, story } from "./fixtures/reels";

let n = 0, bad = 0;
const ok = (c: unknown, w: string) => { n++; if (!c) { bad++; console.log("FAIL", w); } };
/** key order does not matter */
const sort = (v: any): any => (Array.isArray(v) ? v.map(sort) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().flatMap((k) => (v[k] === undefined ? [] : [[k, sort(v[k])]]))) : v);
const S = (v: unknown) => JSON.stringify(sort(v));
const same = (a: unknown, b: unknown, w: string) => { const x = S(a), y = S(b); let i = 0; while (i < x.length && x[i] === y[i]) i++; ok(x === y, `${w}: ...${x.slice(Math.max(0, i - 60), i + 80)} | ${y.slice(Math.max(0, i - 60), i + 80)}`); };
/** a planned story without what the plan wrote, so that each field is seen to come through by itself */
const load = (f: string): SceneTimeline => { const t: any = story(f); for (const s of t.staging.shots) { for (const k of ["world", "join", "own", "told"]) delete s[k]; s.cam = s.cam.map(({ lens: _, ...k }: any) => k); } return t; };

const LENS: CamView = { setup: "ots", why: "talk", by: "person", cue: { word: 4, act: 1, beat: 2 }, must: true, skip: false, frame: ["Mina", "rafi"], yaw: 38, pitch: 3, fov: 34, share: 0.5, at: [0.4, 0.3], near: { kind: "shoulder", who: "rafi", edge: "l" }, roll: 2, move: { kind: "creep", amount: 0.04, from: 0.1, to: 0.9 }, stage: { who: { rafi: { dx: 0.1, dz: 1.2, turn: 15 } }, drop: ["passer"], slide: { table: 0.4 }, mirrorSet: true }, spot: "corner" };
const place = { shell: "open", ground: "sand", horizon: { kind: "sea", at: 0.42 }, marks: [{ what: "lighthouse", at: [-8, -20], h: 18, build: "tower" }], fill: [{ what: "reeds", density: 2, band: "far" }], country: "gb", era: 1987, night: true } as const;
const WORLD = {
  place: { ...place, opening: { to: { ...place }, at: "window" } }, medium: { base: { kind: "water", g: 1, vt: 0.6, tempo: 0.45, see: 15, flow: [1, 0, 0], down: [0, -1] }, parts: [{ kind: "air", region: "above", y: [{ t: 0, v: 3, ease: "in" }, { t: 1, v: 4 }], box: [0, 1, 2, 3] }] },
  surfaces: [{ id: "sea", kind: "waves", mat: "water", grip: 0.2, A: 0.6, L: 14, dir: -1, speed: 3, curl: 0.4, from: [0, 0], to: [5, 1], edges: "drop", breaks: { t: 0.4, x: 2, r: 1 } }],
  supports: [{ who: "rafi", t: 0, by: "medium", on: "sea", turn: { pitch: 80, roll: 5, yaw: 10 }, move: "kick", rate: 1.2, effort: 2, path: [{ t: 0, at: [-3, 1, 0] }, { t: 1, at: [3, 1.4, 0] }] }],
  forces: [{ id: "wave", t: 0.4, d: 0.5, kind: "flow", from: "left", shape: "front", speed: 9, size: 6, power: 3, warns: 0.2, carries: { medium: "water", surface: { kind: "breaker", A: 2 }, debris: ["plank"] } }, { id: "b", t: 0.5, d: 0.1, kind: "burst", from: [1, 2, 3], shape: "point", size: 1, power: 1 }],
  scale: { m: 8, far: 400, hero: "wave", ref: "rafi" },
  assemblies: [{ id: "crane", what: "crane", size: [2, 9, 2], parts: [{ id: "arm", solids: [0, 2], parent: "mast", joint: { kind: "hinge", at: [0, 8, 0], axis: "z", range: [-20, 60] }, drive: { from: "drum", ratio: 0.5, phase: 0.1 }, layer: "shell" }, { id: "hook", solids: [1], drive: { keys: [{ t: 0, v: 1 }, { t: 1, v: 3 }] } }], seats: [{ id: "cab", at: [0, 2, 0], role: "drive", support: "seat", hands: ["lever"], feet: ["pedal"], face: 90 }], goes: { on: "ground", by: "legs", top: 2, lean: 3 }, gives: [{ at: "arm", kind: "dust", with: "drive" }], state: 0.2 }],
  arena: { area: [40, 20], lines: [{ d: "rect", at: [-20, -10, 20, 10], n: 1 }], uprights: [{ what: "post", at: [19, 3], h: 2.4, w: 7 }], sides: [{ id: "red", faces: 90, colour: 1 }], posts: [{ role: "keeper", side: "red", at: [19, 0], faces: "ball", keeps: "line", zone: [1, 2] }], ball: { what: "ball", r: 0.11, bounce: 0.6, drag: 0.1, curve: 1 }, goal: "into" },
  play: [{ phase: "contact", t: 0.3, who: "mina", to: "goal", via: "foot", peak: 1.8, result: "in" }, { phase: "travel", t: 0.4, to: [1, 2, 3], via: "foot" }],
  formations: [{ id: "fans", of: "fans", n: 300, shape: "tiers", area: [-20, -14, 20, -10], faces: "ball", does: [{ t: 0.6, act: "cheer", from: "goal" }], gap: "aisle", odd: [{ i: 3, act: "sleep" }], vary: 3 }, { id: "q", of: "people", n: 6, shape: "queue", area: [0, 0, 5, 1], faces: 90, does: [], vary: 1 }],
  explain: [{ t: 0.2, d: 0.6, say: 2, on: "wall", form: "compare", of: ["sack", "sack"], values: [10, 90], unit: "kg" }],
} as unknown as WorldBlock;
const TOLD = [{ id: "m4", t0: 0.2, t1: 0.55, purpose: "thing", who: "mina", to: "rafi", thing: "key", must: true, heat: 2, scene: 1, newPlace: false, joke: true, frame: ["mina", "rafi", "key"], by: "hands", cue: { word: 3 }, real: true }] as const;
const STORY = { country: "gb", region: "Cornwall", setting: "coast", year: 1987, means: "modest", season: "autumn", signLang: "en", kind: "real", from: "script" } as const;

const files = STORIES;
const NEW = ["world", "join", "own", "told"] as const;
const fieldsOf = (t: SceneTimeline) => ({ gen: t.gen, world: t.script?.world, shots: t.staging.shots.map((s: any) => ({ ...Object.fromEntries(NEW.map((k) => [k, s[k]])), lens: s.cam.map((k: any) => k.lens) })) });
const JUNK: unknown[] = [null, 7, "x", true, [], {}, [null, 3, "a", {}, []], { setup: 5, yaw: "left", frame: 3 }, { place: 3, medium: { base: { kind: "jelly" } }, surfaces: [1, { kind: "zigzag" }], supports: "x", forces: [{ from: {} }], scale: [], arena: { area: "big" }, play: {}, explain: [null] }, { clay: "x".repeat(9000), nobody: 1, retro3d: null }, { id: "../..", d: "long" }, NaN, { __proto__: null, constructor: 1 }];

for (const f of files) {
  const old = load(f);
  const t: any = structuredClone(old);
  t.gen = 2; t.script = { ...(t.script ?? {}), world: { ...STORY } };
  t.staging.shots.forEach((s: any, i: number) => {
    s.world = structuredClone(WORLD); s.join = { id: i % 2 ? "hard" : "clay_squash", ...(i % 2 ? {} : { d: 8 }) }; s.told = structuredClone(TOLD);
    s.own = { clay: { a: [1, 2, { b: "ক" }] }, lightShadow: { lamp: "window", x: 0.7, moves: [] } }; s.cam = s.cam.map((k: any) => ({ ...k, lens: structuredClone(LENS) }));
  });
  if (!t.script.kind && !old.script) { const p = SceneTimelineSchema.safeParse(t); if (!p.success) { t.script = undefined; } }
  const want = fieldsOf(t);
  const parsed = SceneTimelineSchema.parse(t); same(fieldsOf(parsed), want, `${f}: parse`);
  const cl = cleanStaging(parsed.staging, parsed.characters); same(fieldsOf({ ...parsed, staging: cl.staging }), want, `${f}: cleanStaging`);
  same(cl.staging.shots.map((s: any) => worldIn(s)), t.staging.shots.map(() => WORLD), `${f}: worldIn reads every field`);
  ok(worldIn(cl.staging.shots[0]) === worldIn(cl.staging.shots[0]), `${f}: worldIn gives the same object`);
  const v1 = cleanStagingV1<any>(cl.staging); same(fieldsOf({ ...parsed, staging: v1 }), want, `${f}: cleanStagingV1`);
  const once = JSON.stringify(cl.staging); ok(JSON.stringify(cleanStaging(cl.staging, parsed.characters).staging) === once, `${f}: a clean staging cleans to itself`);
  // one edited line, saved, opened again
  const edited: any = structuredClone(parsed); edited.scenes[0].voiceover = `${edited.scenes[0].voiceover} ${old.language === "bn" ? "এখন" : "Now"}`;
  const e = checkEdit(parsed, edited); ok(e.ok, `${f}: edit accepted`);
  if (e.ok) { ok(e.timeline.scenes[0].voiceover !== parsed.scenes[0].voiceover, `${f}: the line is edited`); same(fieldsOf(e.timeline), want, `${f}: one edited line`); const back = SceneTimelineSchema.parse(JSON.parse(JSON.stringify(e.timeline))); same(fieldsOf(back), want, `${f}: save and reopen`); same(fieldsOf(ensureStaging(back) as any), want, `${f}: opened`); }
  const before = { ...structuredClone(old), gen: undefined }, forged = checkEdit(before, { ...structuredClone(before), gen: 2 }); ok(forged.ok && forged.timeline.gen === undefined, `${f}: a customer's edit cannot mark a reel of the old engine as a new one`);

  // what is there is played as before
  const nonsense = JUNK.map((j) => { const x: any = structuredClone(old); x.gen = j; if (x.script) x.script.world = j; for (const s of x.staging.shots) { for (const k of NEW) s[k] = j; s.cam = s.cam.map((k: any) => ({ ...k, lens: j })); } return x; });
  const frames = (x: SceneTimeline) => { const y = ensureStaging(SceneTimelineSchema.parse(x)), m = computeTimelineMeta(y, null); let at = 0; const out: unknown[] = []; y.scenes.forEach((_, i) => { const len = m.sceneFrames[i]; for (const g of [0, 0.31, 0.77]) { const p: any = playScene(y, y.scenes[i], i, Math.floor(len * g), len, at); out.push(p); } at += len; }); return out; };
  const strip = (v: unknown) => JSON.stringify(v, (k, x) => (["lens", ...NEW].includes(k) ? undefined : x));
  let base = ""; try { base = strip(frames(old)); } catch (er) { ok(false, `${f}: play ${String(er).slice(0, 200)}`); }
  ok(base.length > 2000, `${f}: something is played (${base.length})`);
  nonsense.forEach((x, i) => { try { const p = SceneTimelineSchema.parse(x); ok(p.gen === undefined, "junk is no gen"); ok(strip(frames(x)) === base, `${f}: nonsense ${i} opens as before`); const q = checkEdit(old, p); ok(q.ok, "junk edit"); } catch (er) { ok(false, `${f}: nonsense ${i} threw ${String(er).slice(0, 200)}`); } });

  // the planner and the worlds: whole, repeatable, and hands off what they were given
  const L: any = {}, pr = directorOf(old.template as any), was = JSON.stringify(old);
  const ms = momentsOf(old, old.staging, L);
  old.scenes.forEach((_, i) => { const q = ms.filter((m) => m.scene === i).sort((x, y) => x.t0 - y.t0); ok(q.length > 0 && q[0].t0 === 0 && Math.abs(q[q.length - 1].t1 - 1) < 1e-6 && q.every((m, j) => m.t1 > m.t0 && (!j || Math.abs(m.t0 - q[j - 1].t1) < 1e-6)), `${f}: the moments of scene ${i} fill it without a gap: ${q.map((m) => `${m.t0}-${m.t1}`)}`); });
  same(retimeShots(old), old, `${f}: a reel with no plan is never retimed`);
  same(applyWorld(old.staging, L, old).staging, old.staging, `${f}: no world told, no world written`);
  ok(tell(TOLD as any, pr, [3]).length >= 1, `${f}: tell`);
  const plan = () => shoot(old, old.staging, { profile: pr, ledger: L, seed: 1 }), sh = plan();
  ok(sh.fallbacks === 0 && sh.shots.length === old.scenes.length && sh.shots.every((s) => s.cam.length > 0 && s.cam[0].t === 0 && s.cam.every((k, j) => k.lens && (!j || k.t > s.cam[j - 1].t))), `${f}: every scene has a planned camera from its first frame`);
  same(plan(), sh, `${f}: the same seed gives the same cuts`); ok(JSON.stringify(old) === was, `${f}: planning changes nothing it was given`);
}

// the AI's direction with a plan in it
{
  const old = load("clay-kitchen-sit"), who = Object.keys(old.staging.shots[0].actors)[0] ?? "a";
  const raw: any = { shots: old.scenes.map(() => ({ camera: Array.from({ length: 6 }, (_, i) => ({ at: i / 6, shot: ["est", "full", "scale", "wide", "close", "two"][i], cut: true, lens: { ...LENS, yaw: i * 5 } })), world: WORLD, join: { id: "hard" }, own: { clay: { a: 1 } }, told: TOLD })) };
  try { const st: any = toStaging(raw, old as any); const s0 = (st.staging ?? st)?.shots?.[0];
    ok(s0?.cam?.length === 6 && s0.cam.every((k: any, i: number) => k.lens?.yaw === i * 5), `toStaging keeps a plan of six keys (${s0?.cam?.length})`); ok(s0?.world && s0?.join && s0?.own && s0?.told, `toStaging keeps world, join, own, told: ${Object.keys(s0 ?? {})}`);
    const three: any = toStaging({ shots: old.scenes.map(() => ({ camera: Array.from({ length: 6 }, (_, i) => ({ at: i / 6, shot: i % 2 ? "wide" : "medium", on: who })) })) } as any, old as any); ok(((three.staging ?? three)?.shots?.[0]?.cam?.length ?? 9) <= 4, "without a plan at most three framings, as before"); }
  catch (er) { ok(false, `toStaging threw ${String(er).slice(0, 300)}`); }
  const p: any = plainFall(old); ok(p.staging?.shots.length === old.scenes.length && p.staging.shots.every((s: any) => s.cam.length), "a reel whose staging is lost gets a plain one");
}
function plainFall(o: SceneTimeline) { return ensureStaging(SceneTimelineSchema.parse({ ...o, gen: 2, staging: undefined })); }

// lens, sizes, replay
{
  const c = (r: any) => (readCamV2 as any)(r, { notes: [], index: 0, ids: new Set(), all: new Set() });
  ok(c({ lens: { setup: 5, yaw: 12 } }).lens?.setup === "wide-front", "an unknown set-up becomes wide-front"); ok(!c({ lens: { frame: ["a"] } }).lens, "a lens with nothing to aim is left out");
  const v: any = cleanStagingV1({ sets: [], shots: [{ set: 0, actors: {}, props: [], cam: [{ t: 0, size: "est", lens: LENS }, { t: 0.4, size: "full", lens: LENS }, { t: 0.6, size: "est" }] }] }); same(v.shots[0].cam.map((k: any) => k.size), ["wide", "medium"], "est and full of a plan are kept as wide and medium, without a plan they go as before");
  const src: any = { set: 0, seedKey: "s", actors: { a: [{ t: 0, at: "left", visibleIn: ["replay"] }] }, props: [], cam: [{ t: 0, size: "wide", lens: LENS }] };
  const r: any = composeShot(src, { set: 0, actors: {}, props: [], cam: [] } as any, { kind: "repeat", vary: [] } as any); ok(r.cam[0].view === "replay" && r.cam[0].lens.setup === "ots" && src.cam[0].view === undefined, "a replay is still marked as a replay, also with a plan");
  const o: any = load("clay-kitchen-sit"); o.gen = 2; o.staging.shots.forEach((s: any) => { s.cam = s.cam.map((k: any) => ({ ...k, lens: LENS })); }); o.staging.shots[0].id = "one"; const last = o.staging.shots.length - 1; o.staging.shots[last].link = "one"; o.staging.shots[last].replay = { mode: "slowmo" };
  const e: any = ensureStaging(SceneTimelineSchema.parse(o)), pl: any = planEdits(e, computeTimelineMeta(e, null).sceneFrames, 30); ok(JSON.stringify(pl).includes('"slowmo"'), `planEdits marks the replay: ${JSON.stringify(e.staging.shots[last].link)} ${JSON.stringify(e.staging.shots[last].replay)}`);
}
// worlds
ok(worldOf({ language: "bn" }).country === "bd" && worldOf({ language: "en" }).country === "xx" && worldOf({ language: "en" }, "", { country: "us" }).from === "user" && worldOf({ language: "en", script: { world: STORY as any } }).year === 1987, "worldOf defaults");
ok(worldAt(WORLD, { sec: 1, dur: 3 }).medium.kind === "water", "worldAt gives the medium that was told");
{ const p = roomAt(300, 1300), q = toStage(p); ok(Math.abs(q.x - 300) + Math.abs(q.y - 1300) < 1e-6, "room and back"); ok(fromMetres([0, 0, 0])[2] === -30, "metres"); }

// drafts
const ids = new Set(SETUPS.map((s) => s.id)); ok(ids.size === SETUPS.length, "set-up ids are unique");
const jokes = new Set<string>();
for (const id of TEMPLATE_IDS) {
  const p = directorOf(id), all = new Set([...ids, ...p.signatures.map((s) => s.id)]), sum = (o: object) => Object.values(o).reduce((a: number, b: any) => a + b, 0);
  ok(p.id === id, `${id}: id`); jokes.add(p.telling.joke);
  for (const [w, o] of [["sizes", p.sizes], ["angles", p.angles], ["moves", p.moves], ["joins", p.joins]] as const) ok(sum(o) === 100, `${id}: ${w} make ${sum(o)}`);
  const used = [...p.openings, ...p.endings, ...Object.values(p.feel).flat(), ...Object.values(p.idioms).flatMap((l) => l!.map(([x]) => x))] as string[];
  for (const u of used) { ok(all.has(u), `${id}: ${u} is no set-up`); ok(!p.never.includes(u), `${id}: ${u} is in never`); }
  for (const m of [...Object.keys(p.moves), ...Object.keys(p.joins), ...p.signatures.map((s) => s.view.move?.kind ?? "hold")]) ok(!p.never.includes(m), `${id}: ${m} is in never`);
  ok(p.openings.length >= 4 && p.endings.length >= 4 && new Set(p.openings).size === p.openings.length, `${id}: openings, endings`); ok(p.telling.delay.share <= 0.5 && Object.values(p.telling.reveal).every((l) => l!.length), `${id}: telling`);
  const airy = (["est", "wide", "two", "full"] as const).reduce((a, k) => a + (p.sizes[k] ?? 0), 0); ok(airy >= 70, `${id}: airy ${airy}`);
  for (const m of Object.values(p.tempers)) ok(m.min < m.seconds && m.seconds < m.max && m.light, `${id}: temper`);
  { const t = { ...ensureStaging(SceneTimelineSchema.parse({ ...load("clay-kitchen-sit"), gen: 2, template: id, staging: undefined })), template: id } as SceneTimeline, st = t.staging as Staging, all = momentsOf(t, st, {} as any), go = () => t.scenes.map((x, scene) => { const c = { t, staging: st, moments: all.filter((m) => m.scene === scene), scene, seed: 7, seconds: x.durationSec } as any, a = p.own!.propose(c), l = a.proposals[0]; return { a, plan: l && p.own!.plan({ ...c, moments: c.moments.filter((m: any) => l.covers.includes(m.id)).map((m: any, beat: number) => ({ ...m, cue: { ...m.cue, beat } })), chosen: l.keys.map((k: any, beat: number) => ({ ...k, lens: { ...k.lens, cue: { ...k.lens.cue, beat } } })) }) }; }), one = go();
    ok(JSON.stringify(one) === JSON.stringify(go()) && one.every((x) => !x.a.proposals.length || x.plan !== undefined && JSON.stringify(x.plan).length < 4096) && one.some((x) => x.plan !== undefined), `${id}: own: same seed, same answer, under 4 KB a shot`); }
  ok(MANNERS[id] === mannerOf(id) && Object.values(MANNERS[id].acts).every((b) => [b.wind, b.go, b.hold, b.settle].every((x) => Number.isInteger(x) && x >= 0) && b.go > 0 && b.over < 0.5), `${id}: manner`);
  const heads: number[] = [];
  for (const age of ["toddler", "child", "teen", "adult", "old"] as Age[]) for (const sex of ["m", "f"] as const) for (const mass of [-1, 0, 1]) for (const strength of [0, 1]) {
    const w: Who = { person: true, age, sex, mass, strength, stoop: age === "old" ? 0.5 : 0, tall: 0 }, h = BODY_ROWS[id].heads[age][sex === "m" ? 0 : 1], b = BODY_ROWS[id].spec(w, { heads: h }), y = b.trunk.map((r) => r[0]);
    ok(JSON.stringify(b).match(/null/) === null && y.every((v, i) => !i || v > y[i - 1]) && y[y.length - 1] < 1 - 1 / h + 1e-9 && Math.abs(b.thigh + b.shin + b.ankle - b.hipY) < 1e-9 && b.style === id && b.shoulderX > 0.05 && b.shoulderX < 0.25, `${id} ${age} ${sex} ${mass}/${strength}: ${y.map((v) => v.toFixed(2))} shoulder ${b.shoulderX.toFixed(3)}`); heads.push(h);
  }
}
ok(jokes.size === 7 && new Set(Object.values(DIRECTORS).map((d) => JSON.stringify(d.signatures))).size === 7, "seven jokes, seven sets of signatures"); ok(mannerOf("nobody") === MANNERS.clay, "an unknown style acts as clay does"); const r0: any = {}; ok(bodyFor("clay", r0, {} as any) === r0, "bodyFor neutral");
console.log(bad ? `${bad} of ${n} failed` : `contracts ok: ${n} tests, 8 reels, ${JUNK.length} kinds of nonsense`); process.exit(bad ? 1 : 0);
