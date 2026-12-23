/**
 * Checks the Phase 3 wiring (MASTER §6 items 22–26) end to end: the look kit's record becomes a composed body; a
 * character carrying one walks its own gait and draws in every 2D style inside the real stage; roles, held
 * props, states, possession and ageing reach the picture; binds and fights move the bodies and make contacts; the
 * director's new fields survive the stage validator; the studio's code fallbacks read the script's words within the
 * respect rules and budgets; and an old reel with none of it plays exactly as before.
 *
 *   npx tsx scripts/check-wire.ts      (npm run check:wire)
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Internals } from "remotion";
import { canonicalTemplate, SceneTimelineSchema, TEMPLATE_IDS, type Character, type SceneTimeline } from "../src/remotion/schema";
import { isThreeD, styleIdOf, TEMPLATE_ALIASES } from "../src/remotion/looks";
import { scene3D } from "../src/remotion/stage3d/lazy";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { castLook, castLooks } from "../src/remotion/character/look";
import { figureFromLook } from "../src/remotion/character/wire";
import { liftComposed, phase3Actor, statesPrepOf } from "../src/remotion/character/stagewire";
import { readFigure } from "../src/remotion/character/body";
import { plainStaging, toStaging } from "../src/remotion/stage/direct";
import { headOf, playScene } from "../src/remotion/stage/play";
import { computeTimelineMeta } from "../src/remotion/utils";
import { contactsFor } from "../src/remotion/stage/contact";
import { linksForPlay } from "../src/remotion/stage/grapple";
import { applyBinds } from "../src/remotion/stage/bind";
import { StageScene } from "../src/remotion/stage/Stage";
import { ART_STYLES, artStyle } from "../src/remotion/stage/styles";
import { POSES } from "../src/remotion/stage/rig";
import { frameCarries, shotKit3, type Kit3Budget } from "../src/lib/studio/kit3";
import { creaturesOutOfTheCast, peopleOutOfTheThings, withFigure } from "../src/lib/studio/casting";
import { cuesIn, effectsFromWords } from "../src/lib/studio/effects";
import { beatsFromWords } from "../src/lib/studio/beats";
import { layerDeadlines, STAFF } from "../src/lib/studio";
import { carryFrame, lensOf } from "../src/remotion/stage/bind";
import { castFor } from "../src/lib/studio/kit";
import { seedBrief } from "../src/lib/studio/brief";
import { pickSeries } from "../src/lib/canon/pick";
import { newSeries } from "../src/lib/canon";

let passed = 0, failed = 0;
const ok = (cond: unknown, what: string) => { if (cond) passed++; else { failed++; console.log(`FAIL ${what}`); } };
const safe = <T,>(f: () => T): T | Error => { try { return f(); } catch (e) { return e as Error; } };

// ───────────── the look record becomes a body ─────────────
{
  const texts = ["a village farmer in a lungi and vest", "a grandmother in a white-bordered saree", "a young woman in a burqa", "a schoolgirl in uniform", "a tea seller", "a police officer", "a rickshaw puller", "an old imam with a long beard", "a teenage boy in a hoodie", "a bride at her gaye holud"];
  const recs = texts.map((t, i) => castLook(t, { seed: 7, id: `p${i}` }));
  const figs = recs.map((r) => figureFromLook(r, 3));
  ok(figs.every((f) => f && readFigure(f)), "figureFromLook: every kit record gives a complete figure");
  const sareeRec = recs.find((r) => r.costume.silhouette === "saree");
  ok(!sareeRec || figureFromLook(sareeRec)?.lower.kind === "saree", "a saree in the look is a saree on the body (skirt legs)");
  const burqa = castLook("a woman in a black burqa", { seed: 2, id: "b", gender: "female" });
  ok(burqa.costume.id !== "burqa" || figureFromLook(burqa)?.upper.kind === "burqa", "a burqa in the look is a burqa on the body");
  const lungi = recs.find((r) => r.costume.silhouette === "lungi");
  ok(!lungi || figureFromLook(lungi)?.lower.kind === "lungi", "a lungi in the look is a lungi on the body");
  ok(JSON.stringify(figureFromLook(recs[0], 3)) === JSON.stringify(figureFromLook(recs[0], 3)), "the same record and seed give the same body");
  ok(figureFromLook(null) === null && figureFromLook({} as never) === null, "a broken record gives null, never a throw");
  const cast = castLooks(["a", "b", "c", "d", "e", "f"].map((id) => ({ id, text: "a man at the tea stall" })), { seed: 5 });
  const bodies = new Set(cast.map((r) => { const f = figureFromLook(r)!; return `${f.upper.kind}|${f.lower.kind}|${f.hair}|${f.build}|${f.upper.color}`; }));
  ok(bodies.size >= 5, `six people at one tea stall come out as different bodies (${bodies.size} distinct)`);
  const marked = recs.map((r) => figureFromLook(r)).filter((f) => f && Array.isArray(f.marks) && f.marks.length);
  ok(marked.length >= 1, "face-kit marks the body cannot draw ride along as `marks`");
}

// ───────────── a reel with composed people ─────────────
const first = Object.values(SAMPLE_TIMELINES).find((t) => (t.characters ?? []).length >= 2)!;
// two children, so what the engine never does with a child is tried on them
const sample = { ...first, characters: first.characters!.map((c) => ({ ...c, age: "child" as const })) };
// every line spoken by somebody on stage (a captioned narration needs a whole Remotion composition to draw)
const story0 = SceneTimelineSchema.parse({ ...sample, template: "rubberHose", scenes: sample.scenes.map((sc) => ({ ...sc, narrated: false, voiceover: "আজ চা খাব।" })) });
const [c1, c2] = story0.characters.map((c) => c.id);
const kit = castLooks([{ id: c1, text: "a tea seller in a lungi" }, { id: c2, text: "a schoolgirl in uniform with plaits", age: "child", gender: "female" }], { seed: 9 });
const withFigures: Character[] = story0.characters.map((c, i) => (i < 2 ? withFigure(c, kit[i], 11) : c));
const parsed = SceneTimelineSchema.parse({ ...story0, characters: withFigures });
ok(parsed.characters.slice(0, 2).every((c) => readFigure((c as { figure?: unknown }).figure)), "the schema keeps a character's figure (read leniently)");
ok(SceneTimelineSchema.parse({ ...story0, characters: story0.characters.map((c) => ({ ...c, figure: "junk" })) }).characters.every((c) => !(c as { figure?: unknown }).figure), "a junk figure is dropped by the schema");

const direction = {
  sets: [{ place: "outdoor", light: "day", pieces: [{ id: "stall", kind: "counter", x: 70 }] }],
  shots: story0.scenes.map((_, i) => i === 0 ? {
    set: 0, say: c1, camera: [{ at: 0, shot: "wide" }],
    actors: [{ who: c1, at: 0, spot: "offLeft" }, { who: c2, at: 0, spot: "right" }, { who: c1, at: 0.1, spot: "left", walk: true, hold: "umbrella" }, { who: c2, at: 0.3, state: "wet", do: "pour_high" }, { who: c1, at: 0.5, state: "not-a-state", do: "dance_wildly" }],
    binds: [{ kind: "hold", who: [c1], on: c2, at: 0.2, d: 0.6 }],
  } : i === 1 ? {
    set: 0, say: c1, camera: [{ at: 0, shot: "wide" }],
    actors: [{ who: c1, at: 0, spot: "left", do: "signature" }],
    combat: { fighters: [c1, c2], at: 0.2, d: 0.6, beats: [{ by: c1, move: "shove" }, { by: c2, move: "grab" }] },
  } : { set: 0, camera: [{ at: 0, shot: "wide" }] }),
  cast: [{ id: c1, role: "tea seller" }, { id: c2 }],
  seed: 42,
};
const { staging, notes } = toStaging(direction, parsed);
const k0 = staging.shots[0].actors?.[c2] ?? [], k1 = staging.shots[0].actors?.[c1] ?? [];
ok(k0.some((k) => (k as { state?: unknown }).state === "wet"), "the stage validator keeps a director's state");
ok(k0.some((k) => (k as { do?: unknown }).do === "pour_high"), "a known motion name for `do` is kept");
ok(!k1.some((k) => (k as { state?: unknown }).state === "not-a-state") && notes.some((n) => /not one the engine knows/.test(n)), "an unknown state is left out with a note");
ok(!k1.some((k) => (k as { do?: unknown }).do === "dance_wildly") && notes.some((n) => /not in the motion list/.test(n)), "an unknown action is left out with a note");
ok(k1.some((k) => k.hold === "umbrella"), "a prop the grip table knows is held");
ok(!!staging.shots[0].binds?.length && !!staging.shots[1].combat, "binds and a fight survive the validator");
const tl: SceneTimeline = { ...parsed, staging };
const meta = computeTimelineMeta(tl, null);
const dur0 = meta.sceneFrames[0];

// play: a composed body walks its own gait, a child's head is lower
{
  let strode = false, fig = false;
  for (let f = 0; f < dur0; f += 3) { const pl = playScene(tl, tl.scenes[0], 0, f, dur0, 0); for (const a of pl.actors) { if (a.fig) fig = true; if (a.stride && a.stride.vx > 0) strode = true; } }
  ok(fig && strode, "an actor with a composed body carries it and walks with a gait (stride)");
  const pl = playScene(tl, tl.scenes[0], 0, 2, dur0, 0);
  const kid = pl.actors.find((a) => a.who === c2), adult = pl.actors.find((a) => a.who === c1);
  ok(!!kid?.fig && !!adult && headOf(kid).y - kid.y > headOf(adult).y - adult.y, "a composed child's head is lower above the floor than a grown-up's");
  const links = linksForPlay(pl, Math.round(dur0 * 0.5), dur0, tl.fps);
  const moved = applyBinds(pl.actors, links);
  ok(Object.keys(links.bodies).length > 0 && moved !== pl.actors, "a hold bind moves the bodies on the stage");
}
// a composed child carried on the shoulders rides above the carrier's head, not sunk into him
{
  const grownBaba = tl.characters.map((c, i) => (i === 0 ? { ...c, age: "adult" as const, figure: undefined } : c));
  const stc = toStaging({ ...direction, shots: direction.shots.map((sh, i) => (i === 0 ? { set: 0, say: c1, camera: [{ at: 0, shot: "wide" }], actors: [{ who: c1, at: 0, spot: "left" }, { who: c2, at: 0, spot: "right" }], binds: [{ kind: "carry_person", who: [c1], on: c2, grapple: "shoulder_ride", at: 0.1, d: 0.85 }] } : sh)) }, { ...tl, characters: grownBaba }).staging;
  const tlc = { ...tl, characters: grownBaba, staging: stc };
  const pl = playScene(tlc, tlc.scenes[0], 0, Math.round(dur0 * 0.6), dur0, 0);
  const links = linksForPlay(pl, Math.round(dur0 * 0.6), dur0, tlc.fps);
  const moved = liftComposed(applyBinds(pl.actors, links), links);
  const kid = moved.find((a) => a.who === c2)!, baba = moved.find((a) => a.who === c1)!;
  ok(!!kid.fig && headOf(kid).y < headOf(baba).y - 40, "a composed child on the shoulders rides above the carrier's head");
}
// contacts from a fight land on the bus
{
  // the sample's two are children, who never fight: the same staging with two grown-ups
  const grown = { ...tl, characters: tl.characters.map((c) => ({ ...c, age: "adult" as const, figure: undefined })) };
  ok(contactsFor(staging, grown).some((c) => c.shot === 1 && c.source === "action"), "a fight's shove lands on the contact bus");
  ok(!contactsFor(staging, tl).some((c) => c.shot === 1 && c.source === "action"), "children never fight: no fight contacts");
}
// Phase 3 per actor: a role holds its props, a state marks the body, an old actor gets nothing
{
  const pl = playScene(tl, tl.scenes[0], 0, Math.round(dur0 * 0.8), dur0, 0);
  const prep = statesPrepOf(staging, tl.characters, new Set());
  const ctx = { staging, chars: tl.characters, shot: 0, frame: Math.round(dur0 * 0.8), dur: dur0, fps: tl.fps, template: "rubberHose", tone: null, minors: new Set<string>(), seed: 42 };
  const girl = pl.actors.find((a) => a.who === c2)!;
  // (with the umbrella put away: a hand that holds something of the story leaves the role's own prop down)
  const dur1 = meta.sceneFrames[1], at1 = playScene(tl, tl.scenes[1], 1, Math.round(dur1 * 0.8), dur1, dur0).actors.find((a) => a.who === c1)!;
  const p3s = phase3Actor({ ...ctx, shot: 1, frame: Math.round(dur1 * 0.8), dur: dur1 }, { ...at1, held: null }, at1.pose, prep), p3g = phase3Actor(ctx, girl, girl.pose, prep);
  ok(!!p3s && renderToStaticMarkup(React.createElement("svg", null, p3s.held?.near)).length > 200, "the tea seller's role puts a drawn prop in the hand");
  ok(!!p3g && !p3g.held, "a wet state is carried and puts nothing in the hand");
  const old0 = SceneTimelineSchema.parse(sample);
  const old = { ...old0, staging: plainStaging(old0) } as SceneTimeline;
  const pOld = playScene(old, old.scenes[0], 0, 5, computeTimelineMeta(old, null).sceneFrames[0], 0);
  const prepOld = statesPrepOf(old.staging as never, old.characters, new Set());
  ok(pOld.actors.every((a) => phase3Actor({ ...ctx, staging: old.staging as never, chars: old.characters }, a, a.pose, prepOld) === null), "an old reel's actors get no Phase 3 at all");
  ok(pOld.actors.every((a) => !a.fig && !a.stride), "an old reel's actors carry no composed body");
}
// possession and ageing reach the pose and the poof
{
  const ghostTl = SceneTimelineSchema.parse({ ...story0, characters: withFigures });
  const st2 = toStaging({ ...direction, shots: direction.shots.map((s, i) => i === 0 ? { ...s, actors: [{ who: c1, at: 0, spot: "left" }, { who: c2, at: 0, spot: "right" }, { who: c1, at: 0.2, controlledBy: c2 }, { who: c2, at: 0.1, age: 10 }, { who: c2, at: 0.9, age: 70 }] } : s), tone: { preset: "spooky_comic" } }, ghostTl).staging;
  const tl2 = { ...ghostTl, staging: st2 };
  const pl = playScene(tl2, tl2.scenes[0], 0, Math.round(dur0 * 0.97), dur0, 0);
  const prep = statesPrepOf(st2, tl2.characters, new Set());
  const ctx = { staging: st2, chars: tl2.characters, shot: 0, frame: Math.round(dur0 * 0.97), dur: dur0, fps: tl2.fps, template: "notebookDoodle", tone: { preset: "spooky_comic" as const, register: "comic" as const, intensity: 1 as const }, minors: new Set<string>(), seed: 42 };
  const host = pl.actors.find((a) => a.who === c1)!;
  const p3 = phase3Actor(ctx, host, host.pose, prep);
  ok(!!p3 && p3.blink === false, "a possessed body does not blink");
  const aged = pl.actors.find((a) => a.who === c2)!;
  const pa = phase3Actor(ctx, aged, aged.pose, prep);
  ok(!!pa && (pa.scaleK !== 1 || pa.hide > 0), "an age key changes a body's size (or hides the change)");
}

// a bare Remotion context around one frame: hooks allowed, a timeline at 0, the frame set through a sequence offset
const I = Internals as unknown as Record<string, React.Context<unknown>>;
const wrap = (ctx: React.Context<unknown>, value: unknown, el: React.ReactElement) => React.createElement(ctx.Provider, { value }, el);
const hooks = (frame: number, el: React.ReactElement) => wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: {}, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
  wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null }, el)))));

// ───────────── the real stage draws it, in every 2D style, frame after frame ─────────────
{
  for (const template of Object.keys(ART_STYLES)) {
    const t3 = { ...tl, template } as SceneTimeline;
    let bad: unknown = null, size = 0;
    for (const [i, f] of [[0, 2], [0, Math.round(dur0 * 0.5)], [1, Math.round(meta.sceneFrames[1] * 0.5)]] as const) {
      const r = safe(() => renderToStaticMarkup(hooks(f, React.createElement(StageScene, { scene: t3.scenes[i], index: i, timeline: t3, durationInFrames: meta.sceneFrames[i], from: meta.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0) } as never))));
      if (r instanceof Error) bad = r; else size += r.length;
    }
    ok(!bad && size > 5000, `the stage draws a Phase 3 reel in ${template}${bad ? `: ${(bad as Error).message}` : ""}`);
  }
  // each style's own actor draws a composed body
  for (const [id] of Object.entries(ART_STYLES)) {
    const st = artStyle(id);
    const d = { char: withFigures[1], pose: POSES.stand, mood: "happy" as const, talk: 0, look: [0, 0] as [number, number], blink: false, held: null, screen: "#fff", frame: 40 };
    const r = safe(() => renderToStaticMarkup(React.createElement("svg", null, React.createElement(st.Actor, { d }))));
    ok(!(r instanceof Error) && (r as string).length > 400, `${id} draws a composed child`);
  }
}

// ───────────── a stored reel in a retired style opens in the kept one, and draws ─────────────
for (const [old, now] of Object.entries(TEMPLATE_ALIASES)) {
  ok((TEMPLATE_IDS as readonly string[]).includes(now) && !(now in TEMPLATE_ALIASES) && !(TEMPLATE_IDS as readonly string[]).includes(old), `${old} goes to a style on offer in one step (${now})`);
  // as it lies in the database: plain JSON with the old id, its staging already made
  const stored = SceneTimelineSchema.safeParse(JSON.parse(JSON.stringify({ ...tl, template: old })));
  ok(stored.success && stored.data.template === now && canonicalTemplate(old) === now && styleIdOf(old) === now, `a stored ${old} reel is read as ${now}`);
  if (!stored.success) continue;
  if (isThreeD(now)) { ok(!!scene3D(stored.data.template), `a stored ${old} reel has a 3D stage to play on`); continue; }
  const draw = (t: SceneTimeline) => safe(() => renderToStaticMarkup(hooks(Math.round(dur0 * 0.5), React.createElement(StageScene, { scene: t.scenes[0], index: 0, timeline: t, durationInFrames: dur0, from: 0 } as never))));
  const got = draw(stored.data);
  ok(!(got instanceof Error) && got.length > 5000 && got === draw({ ...tl, template: now }), `a stored ${old} reel draws as ${now}`);
}

// ───────────── the studio's code fallbacks ─────────────
{
  const budget = (): Kit3Budget => ({ binds: 0, fights: 0, states: 0, does: new Set() });
  const people = new Set(["baba", "rafi", "mina"]);
  const scene = (present: string[], speaker = present[0]) => ({ n: 1, place: 0, present, speaker, emotion: "neutral", beat: "build", focus: present[0], event: "none", line: "" } as never);
  const carry = shotKit3({ index: 0, words: "Baba lifts Mina onto his shoulders at the fair", scene: scene(["baba", "mina"]), people, alive: new Set(), minors: new Set(["mina"]), tone: "gentle", roles: new Map(), actors: [], budget: budget() });
  ok(carry.binds?.[0]?.kind === "carry_person" && (carry.binds[0].who as string[])[0] === "baba" && carry.binds[0].on === "mina", "words: a father carries his daughter on his shoulders");
  const kidCarry = shotKit3({ index: 0, words: "Mina carries Baba on her shoulders", scene: scene(["mina", "baba"]), people, alive: new Set(), minors: new Set(["mina"]), tone: "comic", roles: new Map(), actors: [], budget: budget() });
  ok(!kidCarry.binds?.some((b) => (b.who as string[]).includes("mina") && b.kind === "carry_person"), "a child never carries a grown-up");
  const gift = shotKit3({ index: 0, words: "Police Kaku pushes his own umbrella into shivering Mina's hands", scene: scene(["baba", "mina"]), people, alive: new Set(), minors: new Set(["mina"]), tone: "comic", roles: new Map(), actors: [], budget: budget(), raw: { binds: [{ kind: "push", who: ["baba"], on: "mina" }] } });
  ok(!gift.binds?.length, "pushing an umbrella into a child's hands is no push, and a grown-up never pushes a child");
  const hands = shotKit3({ index: 0, words: "They walk home hand in hand", scene: scene(["rafi", "mina"]), people, alive: new Set(), minors: new Set(), roles: new Map(), actors: [], budget: budget() });
  ok(hands.binds?.[0]?.kind === "hold", "words: holding hands");
  const wet = shotKit3({ index: 0, words: "Rafi slips and falls into the pond, soaked", scene: scene(["rafi"]), people, alive: new Set(), minors: new Set(), roles: new Map(), actors: [], budget: budget() });
  ok(wet.actors.some((a) => a.who === "rafi" && /wet/.test(String(a.state))), "words: a soaking is a persistent wet state");
  const fightGentle = shotKit3({ index: 0, words: "Rafi and Baba fight over the umbrella", scene: scene(["rafi", "baba"]), people, alive: new Set(), minors: new Set(), tone: "gentle", roles: new Map(), actors: [], budget: budget() });
  ok(!fightGentle.combat, "no fight in a gentle reel");
  const fightKid = shotKit3({ index: 0, words: "Rafi and Mina fight", scene: scene(["rafi", "mina"]), people, alive: new Set(), minors: new Set(["mina"]), tone: "comic", roles: new Map(), actors: [], budget: budget() });
  ok(!fightKid.combat, "no fight with a child");
  const fight = shotKit3({ index: 0, words: "Rafi and Baba wrestle in the mud", scene: scene(["rafi", "baba"]), people, alive: new Set(), minors: new Set(), tone: "comic", roles: new Map(), actors: [], budget: budget() });
  ok(!!fight.combat && fight.actors.some((a) => /muddy/.test(String(a.state))), "a comic scuffle in the mud: a fight and a muddy state");
  const b = budget(); b.binds = 6;
  ok(!shotKit3({ index: 0, words: "hand in hand", scene: scene(["rafi", "mina"]), people, alive: new Set(), minors: new Set(), roles: new Map(), actors: [], budget: b }).binds, "the reel's bind budget holds");
  const sig = shotKit3({ index: 0, words: "the tea seller at his stall", scene: scene(["baba"]), people, alive: new Set(), minors: new Set(), roles: new Map([["baba", "tea_seller"]]), actors: [], budget: budget() });
  ok(sig.actors.some((a) => a.who === "baba" && a.do === "signature"), "a person with a job shows it the first time the line is theirs");
  const pos = shotKit3({ index: 0, words: "the petni possesses Rafi", scene: scene(["rafi", "petni"]), people, alive: new Set(["petni"]), minors: new Set(), tone: "spooky_comic", roles: new Map(), actors: [], budget: budget() });
  ok(pos.actors.some((a) => a.who === "rafi" && a.controlledBy === "petni"), "words: a spirit possesses a grown-up");
  const posKid = shotKit3({ index: 0, words: "the petni possesses Mina", scene: scene(["mina", "petni"]), people, alive: new Set(["petni"]), minors: new Set(["mina"]), tone: "spooky_comic", roles: new Map(), actors: [], budget: budget() });
  ok(!posKid.actors.some((a) => a.controlledBy), "a child is never possessed");
  ok(!(safe(() => shotKit3({ index: 0, words: undefined as never, raw: { binds: "x", combat: 7 }, people, alive: new Set(), minors: new Set(), roles: new Map(), actors: [], budget: budget() })) instanceof Error), "junk in, no throw");
}
// roles and voices agree with the look
{
  const brief = seedBrief(story0);
  const t5 = { ...story0, characters: withFigures };
  const t6 = { ...t5, characters: t5.characters.map((c, i) => (i === 0 ? { ...c, age: "adult" as const, gender: "male" as const } : c)) };
  const cf = castFor(t6, brief, [], [{ id: c1, job: "tea seller" }], "comic");
  ok(cf.cast.find((r) => r.id === c1)?.role === "tea_seller", "the Supervisor's job becomes the cast record's role");
  ok(castFor(t5, brief, [], [{ id: c1, job: "tea seller" }], "comic").cast.find((r) => r.id === c1)?.role === (t5.characters[0].age === "child" ? "student" : "tea_seller"), "a child given an adult job plays a student (rule 22)");
  const teenChar = withFigure({ ...story0.characters[0], age: "young" } as Character, castLook("a teenage boy", { seed: 1, id: "teen", age: "teen", gender: "male" }), 1);
  const cf2 = castFor({ ...story0, characters: [{ ...teenChar, gender: "male" }] }, brief);
  ok(/teen/.test(cf2.cast[0]?.voice ?? ""), "a body drawn as a teen is heard as a teen");
}
// series
{
  const s = newSeries("Golpo", "bn");
  const doc = { ...s, characters: [{ id: c1, name: { en: story0.characters[0].name || c1 } }] } as never;
  ok(pickSeries([doc], story0) === doc && pickSeries([doc], { characters: [] }) === null && pickSeries(null, story0) === null, "a reel uses the series its cast belongs to, and none otherwise");
}

// integrator round 1: what the first real reels showed
{
  // a policeman the writer listed as a thing is cast as a person; a ghost, a toy, an umbrella stay things
  const th = (id: string, what: string) => ({ id, what, height: 0.9, motion: "walk", seeThrough: 0, glow: null, parts: [], voice: "" });
  const moved = peopleOutOfTheThings({ ...story0, things: [th("police", "a cheerful policeman uncle with a cap, no badge"), th("ghost", "a sad bride ghost"), th("toy", "a toy soldier"), th("umbrella", "a black umbrella"), th("mother", "মা, শাড়ি পরা"), th("brolly", "a khaki police constable's folding umbrella"), th("schoolbag", "a soggy blue school bag"), th("kaku", "a friendly police uncle in navy uniform and peaked cap")] } as SceneTimeline);
  ok(moved.characters.some((c) => c.id === "police" && c.gender === "male") && moved.characters.some((c) => c.id === "kaku") && moved.characters.some((c) => c.id === "mother" && c.gender === "female"), "a person listed as a thing joins the cast as a person");
  ok(["ghost", "toy", "umbrella", "brolly", "schoolbag"].every((id) => (moved.things ?? []).some((x) => x.id === id)) && !(moved.things ?? []).some((x) => x.id === "police"), "ghosts, toys and objects stay things");
  // an uncle (কাকু) is no crow (কাক), a thing (জিনিস) no jinn (জিন), an education no cat: they stay people
  const kept = creaturesOutOfTheCast({ ...story0, characters: [{ ...story0.characters[0], id: "kaku" }, { ...story0.characters[0], id: "teacher" }], production: { ...(story0.production ?? {}), cast: [{ id: "kaku", role: "পুলিশ কাকু, ছাতা হাতে" }, { id: "teacher", role: "teaches education and জিনিসপত্র" }] } } as SceneTimeline);
  ok(kept.characters.length === 2, "Bangla and English words inside longer words do not turn a person into a creature");
  // pouring tea (ঢালছেন) is no shield (ঢাল); mud splashing (কাদা ছিটকে) is no dizzy stars
  ok(!effectsFromWords("রহিম চাচা কেতলি থেকে গরম চা ঢালছেন। কাদা ছিটকে গেল।", "a", "b", []).vfx.length, "Bangla words that share a start with an effect word draw no effect");
  ok(effectsFromWords("সে ঢাল তুলে ধরে", "a", "b", []).vfx.some((v) => v.kind === "shield"), "a shield (ঢাল) still draws a shield");
  // a name or an everyday verb is no effect: a boy called Bolt, a girl called রশ্মি, a door bolted, a proud smile
  const names = ["bolt", "Bolt", "roshmi", "রশ্মি", "Ray", "Blaze"];
  const quiet: [string, string][] = [["Bolt waves at Rina from the rickshaw.", "bolt"], ["Karim bolts the door and sits down.", "bolt"], ["রশ্মি বাবার দিকে তাকায়।", "beam"], ["Ray beams with pride.", "beam"], ["Rays of morning sun fall on the field.", "beam"], ["He curses under his breath at the traffic.", "bolt"], ["Blaze runs to the shop.", "fire"]];
  for (const [text, kind] of quiet) ok(!cuesIn(text, names).some((c) => c.kind === kind) && !effectsFromWords(text, "a", "b", [], names).vfx.some((v) => v.kind === kind), `no ${kind} from "${text}"`);
  ok(cuesIn("The wizard fires a bolt at the dragon.", ["roshmi"]).some((c) => c.kind === "bolt"), "a real spell bolt is still a bolt");
  ok(cuesIn("Rays of morning sun fall on the field.").some((c) => c.kind === "glow"), "rays of sun are warm light (a glow)");
  // the studio's time: the Director and the Cameraman keep their minimum, the brief gets at most 30 %
  { const t0 = 1_000_000, d = layerDeadlines(t0, t0 + 130_000);
    ok(d.camera - d.director >= STAFF.camera.timeoutMs && d.director - d.l2 >= STAFF.director.timeoutMs && d.l1 - t0 <= 0.3 * 130_000 + 1 && d.l1 <= d.l2 && d.briefTries === 2, "the studio's time is split: the director and camera keep theirs, the brief at most 30 % with 2 tries");
    const short = layerDeadlines(t0, t0 + 60_000);
    ok(short.l1 > t0 && short.l2 > short.l1 && short.director > short.l2 && short.camera === t0 + 60_000, "a short deadline still leaves every layer a share"); }
  // the script's verbs become blocking: a rider climbs down, a puller pedals at the front, two share an umbrella
  const world = { present: ["dadi", "rafiq"], aliases: { rafiq: ["puller"] }, pieces: [{ id: "rickshaw", what: "a cycle rickshaw" }], spots: [{ name: "rickshaw.seat", kind: "sit" }, { name: "rickshaw.driver", kind: "sit" }, { name: "rickshaw.front", kind: "stand" }], things: ["umbrella"] };
  const off = beatsFromWords("(The Ride: rickshaw splashing down a lane.) The dadi climbs down and grips his wrist.", world);
  ok(off.some((b) => b.kind === "climbOff" && b.who === "dadi" && b.keys.some((k) => k.spot === "rickshaw.front" && k.walk)), "\"climbs down\" walks the rider off the seat");
  ok(beatsFromWords("Rafiq pedals hard through the rain.", world).some((b) => b.who === "rafiq" && b.keys.some((k) => k.spot === "rickshaw.driver" && k.do === "pedal")), "the puller pedals at the driver's spot");
  ok(beatsFromWords("রিকশা থেকে নামে দাদি।", { ...world, aliases: { dadi: ["দাদি"] } }).some((b) => b.kind === "climbOff" && b.who === "dadi"), "Bangla: নামে gets the rider down");
  ok(!beatsFromWords("The window seat sits empty behind her.", world).length, "a seat that \"sits empty\" seats nobody");
  ok(!beatsFromWords("Miss Rumana hands the umbrella to Dadi and Rafiq, then walks off.", world).some((b) => b.kind === "exit"), "the people a verb is done TO do not walk off");
  ok(beatsFromWords("Dadi and Rafiq walk home under one umbrella.", world).some((b) => b.kind === "share" && b.keys.some((k) => k.hold === "umbrella")), "two under one umbrella: one holds it, both side by side");
  // a carry: a composed child sits on the shoulders as the father is drawn, holding his head, his hands on her legs
  const dad = { who: "dad", x: 500, y: 1500, scale: 1, face: 1 as const, pose: POSES.stand, fig: readFigure({ age: "adult", height: "short", build: "thin" })! };
  const kid = { who: "kid", x: 560, y: 1500, scale: 1, face: 1 as const, pose: POSES.stand, fig: readFigure({ age: "child" })! };
  const got = carryFrame({ kind: "shoulder_ride", carriers: [dad], rider: kid, up: 1, grip: 1, fr: 30, fps: 30 });
  const dj = lensOf(dad).solve(got.dad.pose), kj = lensOf(kid, true).solve(got.kid.pose);
  const w = (b: { x: number; y: number; face: number }, p: { x: number; y: number }) => ({ x: b.x + b.face * p.x, y: b.y + p.y });
  const kidHip = w(got.kid, kj.hip), dadNeck = w(dad, dj.neck), dadHand = w(dad, dj.haN), kidKnee = w(got.kid, kj.knN), kidFoot = w(got.kid, kj.ftN);
  ok(Math.abs(kidHip.y - dadNeck.y) < 60, `the child sits at the father's neck as he is drawn (${(dadNeck.y - kidHip.y).toFixed(0)} px above)`);
  const seg = Math.min(...[0, 0.25, 0.5, 0.75, 1].map((k) => Math.hypot(dadHand.x - (kidKnee.x + (kidFoot.x - kidKnee.x) * k), dadHand.y - (kidKnee.y + (kidFoot.y - kidKnee.y) * k))));
  ok(seg < 20, `the father's hand is on the child's leg (${seg.toFixed(0)} px)`);
  ok(Math.min(w(got.kid, kj.haN).y, w(got.kid, kj.haF).y) > w(got.kid, kj.head).y, "the child's hands hold his head, not raised across her own face");
  // a close-up on the child being carried frames the father instead, wide enough for both
  const st = { shots: [{ set: 0, cam: [{ t: 0, size: "close", on: "kid" }], actors: {}, binds: [{ kind: "carry_person", who: ["dad"], on: "kid", t: 0, d: 1 }] }, { set: 0, cam: [{ t: 0, size: "close", on: "kid" }], actors: {} }] } as never;
  const fc = frameCarries(st) as unknown as { shots: { cam: { on: string; size: string }[] }[] };
  ok(fc.shots[0].cam[0].on === "dad" && fc.shots[0].cam[0].size === "medium" && fc.shots[1].cam[0].on === "kid", "a carry shot frames the carrier; other shots keep their framing");
}

console.log(`check:wire ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
