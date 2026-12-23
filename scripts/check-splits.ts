/**
 * Style joins and style sounds (transitions/styles, sound/styles): the seven files hold together, a join never adds a
 * frame, an unknown join is a hard cut, an unknown sound is silence, and an old reel hears nothing of a style's own.
 *   npx tsx scripts/check-splits.ts
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
const R = `${process.cwd()}/src/`;
const load = (p: string) => import(pathToFileURL(R + p).href);
let passed = 0; const bad: string[] = [];
const ok = (c: unknown, what: string, more?: unknown) => { if (c) passed++; else bad.push(more === undefined ? what : `${what}: ${JSON.stringify(more).slice(0, 300)}`); };
async function main() {
  const need = createRequire(process.cwd() + "/package.json"); const React = need("react"); const { renderToStaticMarkup } = need("react-dom/server"); const { Internals } = await import(pathToFileURL(process.cwd() + "/node_modules/remotion/dist/esm/index.mjs").href) as any;
  const { JOINS, joinProblems, transitionInto, SceneFx, TransitionOverlap } = await load("remotion/transitions/index.ts");
  const { STYLE_SOUNDS, SFX, MOODS, isCommonSfx, isMood, isModernMood, isSfx, musicFor, ownSounds, planReelSound, renderRef, renderSfx, styleSoundProblems, peakOf, writeMixFiles } = await load("lib/sound/index.ts");
  const { TEMPLATE_IDS } = await load("remotion/schema.ts"); const { computeTimelineMeta } = await load("remotion/meta.ts"); const { soundKey, bankUrl, readMix } = await load("remotion/sound/mix.ts");
  const { layerClips } = await load("remotion/sound/clips.ts"); const { ART_STYLES } = await load("remotion/stage/styles/index.ts");
  const common = { sfx: isCommonSfx, mood: (m: string) => isMood(m) || isModernMood(m) };
  // 1. what the style files say today
  ok(TEMPLATE_IDS.every((id: string) => JOINS[id] && STYLE_SOUNDS[id]), "every style has a join file and a sound file");
  ok(!joinProblems(JOINS, isSfx).length, "joins", joinProblems(JOINS, isSfx)); ok(!styleSoundProblems(common).length, "sounds", styleSoundProblems(common));
  // 2. trial entries, in this process only
  const st = (joins: unknown[], sets = [0, 0, 1, 1]) => ({ sets: [{}, {}], shots: joins.map((join, i) => ({ set: sets[i], cam: [], ...(join === undefined ? {} : { join }) })) }) as never;
  const frames = [90, 60, 20, 120], keep = { ...JOINS }, keepS = { ...STYLE_SOUNDS };
  JOINS.halftoneComic = [{ id: "t_over", frames: [4, 12], overlap: true, sound: "t_slap" }, { id: "t_plain", frames: [6, 6], overlap: false, sound: "nobody" }, { id: "t_new", frames: [0, 9], overlap: false, needs: "newPlace" }, { id: "t_same", frames: [0, 9], overlap: false, needs: "samePlace" }, { id: "t_long", frames: [60, 60], overlap: false }];
  const at = (j: unknown, i = 1, style?: string, fps = 30) => transitionInto(st([0, 1, 2, 3].map((k) => (k === i ? j : undefined))), i, fps, frames, style);
  ok(["hard", "nobody_has_it", "", "constructor", "__proto__"].every((id) => at({ id }) === null), "hard or an unknown id is a hard cut");
  ok([7, null, [], {}, { id: 4 }, { id: null, d: "x" }].every((j) => at(j) === null), "junk is a hard cut, no throw");
  ok(transitionInto({ sets: [], shots: [{ cam: [] }, { cam: [], join: { id: "nope" }, transition: "dissolve" }] } as never, 1, 30, frames) === null, "an unknown join is a hard cut even beside an old transition");
  ok(transitionInto({ sets: [], shots: [{ cam: [] }, { cam: [], transition: "dissolve" }] } as never, 1, 30, frames)?.kind === "dissolve", "no join: the old transition as before");
  const o = at({ id: "t_over" }); ok(o?.kind === "own" && o.outFrames === 4 && o.inFrames === 12 && o.overlap && o.join.style === "halftoneComic", "a join is found by its id", o);
  ok(at({ id: "t_over" }, 1, "clay") === null && at({ id: "t_over" }, 1, "halftoneComic"), "only in its own style when the style is known");
  ok(at({ id: "t_over" }, 0) === null && at({ id: "t_plain" }, 0)?.outFrames === 0, "first shot: only an entrance");
  ok(at({ id: "t_new" }, 2) && !at({ id: "t_new" }, 1) && at({ id: "t_same" }, 1) && !at({ id: "t_same" }, 2), "needs: same place, new place");
  ok([1, 2, 3].every((i) => [undefined, .2, 1, 9].every((d) => { const p = at({ id: "t_long", d }, i)!; return p.outFrames <= frames[i - 1] * .4 && p.inFrames <= frames[i] * .4; })), "each half at most 40 % of its shot");
  ok(at({ id: "t_plain" }, 1, undefined, 60)?.inFrames === 12 && at({ id: "t_plain", d: .2 })?.inFrames === 3, "frame rate and length in seconds");
  // 3. drawing
  const wrap = (ctx: any, value: unknown, el: unknown) => React.createElement(ctx.Provider, { value }, el), I = Internals;
  const draw = (frame: number, el: unknown): string => renderToStaticMarkup(wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: {}, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
    wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null }, el))))));
  const fx = (frame: number, into: unknown, out: unknown) => draw(frame, React.createElement(SceneFx, { into, out, durationInFrames: 60, uid: "u", children: "PIC" } as never));
  const had = ART_STYLES.halftoneComic.join, seen: string[] = [];
  const p = at({ id: "t_plain" });
  ok(fx(3, null, null) === "PIC" && !/T-/.test(fx(3, p, null)), "a style that draws nothing for the id leaves the hard cut");
  ART_STYLES.halftoneComic.join = (q: any) => { seen.push(`${q.half}${q.k.toFixed(2)}`); return React.createElement("i", null, `T-${q.id}-${q.half}`, q.held); };
  ok(/PIC.*T-t_plain-in/.test(fx(0, p, null)) && /T-t_plain-out/.test(fx(59, null, p)) && !/T-/.test(fx(30, p, p)), "drawn over both halves and nowhere else");
  ok(seen[0] === "in0.00" && seen[1] === "out1.00", "k runs from 0 to 1 and the cut lies between", seen);
  const over = (f: number) => draw(f, React.createElement(TransitionOverlap, { plan: o, children: "OLD" } as never));
  ok(/T-t_over-in.*OLD/.test(over(0)) && over(12) === "" && !/T-/.test(fx(2, o, null)) && /T-t_over-out/.test(fx(58, null, o)), "an overlapping join holds the old picture, and only as long as it says");
  ART_STYLES.halftoneComic.join = had;
  // 4. sounds
  const quiet = renderSfx("nobody"); ok(!quiet.known && quiet.samples.length > 0 && peakOf(quiet.samples) === 0, "an unknown sound is silence"); ok(!renderRef({ kind: "sfx", id: "nobody" }).ok && renderRef({ kind: "sfx", id: "nobody" }).peak === 0, "and so is a reference to one");
  ok(!planReelSound({ scenes: [] } as never).mix.enabled, "junk plan");
  SFX.t_slap = { ...SFX.slap, id: "t_slap" }; SFX.t_step = { ...SFX.step, id: "t_step" };
  STYLE_SOUNDS.halftoneComic = { mood: { id: "t_ink", def: { ...MOODS.tense, bpm: 98 } }, sfx: [SFX.t_slap, SFX.t_step], replace: { "music:comic": "t_ink", step: "t_step", punch: "none", "sting:boing": "t_slap", whoosh: "typo" } };
  ok(styleSoundProblems(common).length === 1 && /typo/.test(styleSoundProblems(common)[0]), "a wrong name in a style file is told", styleSoundProblems(common));
  ok(styleSoundProblems(common, { a: { sfx: [{ ...SFX.pop }] }, b: { sfx: [{ ...SFX.pop, id: "x_y" }] }, c: { sfx: [{ ...SFX.pop, id: "x_y" }] } }).length === 2, "two styles with one id, or a common id, are told");
  const own = STYLE_SOUNDS.halftoneComic, S = { mix: "normal" as const };
  ok(musicFor({ ...S, music: "comic" }, [], undefined, undefined, own) === "t_ink" && musicFor({ ...S, music: "sad" }, [], undefined, undefined, own) === "sad" && musicFor({ ...S, music: "none" }, [], undefined, undefined, own) === "none" && musicFor(S, ["comic"], undefined, undefined, own) === "t_ink" && musicFor(S, ["tense"], undefined, undefined, { ...own, default: "t_ink" }) === "t_ink" && musicFor({ ...S, music: "sad" }, [], undefined, undefined, { ...own, default: "t_ink" }) === "sad" && musicFor({ mix: "foley_first" }, [], undefined, undefined, { ...own, default: "t_ink" }) === "none", "the style's music: for the moods it names, and as its default");
  const f = `${process.cwd()}/scripts/fixtures/oldreels/comic-office-drop.timeline.json`, raw = JSON.parse(fs.readFileSync(f, "utf8")), t = raw.timeline ?? raw;
  const len = (x: any) => computeTimelineMeta(x, null).sceneFrames.join();
  const before = planReelSound(t), neu = { ...t, gen: 2, staging: { ...t.staging, shots: t.staging.shots.map((s: any, i: number) => (i ? { ...s, join: { id: ["t_plain", "t_over"][i % 2] } } : s)) } };
  STYLE_SOUNDS.halftoneComic = keepS.halftoneComic; ok(JSON.stringify(planReelSound(t)) === JSON.stringify(before), "an old reel hears nothing of the style"); STYLE_SOUNDS.halftoneComic = own;
  ok(len(neu) === len(t), "joins on every shot do not change one shot's length");
  const now = planReelSound(neu); ok(now.mix.music?.ref.mood === "t_ink" && now.mix.music.form.bpm === 98 && now.mix.hits.some((h: any) => h.ref.id === "t_slap") && !now.mix.hits.some((h: any) => h.ref.id === "nobody"), "a new reel: own music, own join sound, nothing for an unknown one", now.mix.hits);
  const dir = fs.mkdtempSync((process.env.TMPDIR ?? "/tmp") + "/splits-"); 
  try {
    const filled: any = await writeMixFiles(now.mix, now.refs, dir, "https://x"); const bank = ownSounds(filled.bank, now.mix);
    const step = now.refs.find((r: any) => r.id === "step")!, own2 = now.refs.find((r: any) => r.id === "t_step" && r.variant === (step as any).variant && r.strength === (step as any).strength && r.seed === (step as any).seed)!;
    ok(own2 && bankUrl(bank, step) === `https://x/${soundKey(own2)}.wav`, "after filling, the common step finds the style's step");
    const mixed = readMix({ ...filled, bank }); ok(mixed.enabled && layerClips(mixed, { contacts: [{ f: 5, kind: "step", strength: 0, shot: 0 }] }).some((c: any) => c.key === "c0" && /t_step/.test(c.url)), "and the layer plays it");
    ok(renderRef(now.mix.music!.ref).ok && renderRef(now.mix.music!.ref).form?.bpm === 98 && renderRef(now.mix.music!.ref).peak > .1, "the own mood is rendered");
  } finally { fs.rmSync(dir, { recursive: true, force: true }); Object.assign(JOINS, keep); Object.assign(STYLE_SOUNDS, keepS); }
  if (bad.length) { console.error(`check:splits FAILED:\n  - ${bad.join("\n  - ")}`); process.exit(1); }
  console.log(`check:splits OK: ${passed} checks`);
}
main().catch((e) => { console.error(e); process.exit(1); });
