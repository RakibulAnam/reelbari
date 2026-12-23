/**
 * Checks shadows, reflections, lamps and body states as part of a story (docs/ENGINE_CAPABILITIES.md 4, 5, 10), no AI:
 *  - the short form the writer is taught is read, and the same things are found in Bangla and English words;
 *  - words that only mention a shadow, a mirror or a phone's light change nothing;
 *  - the keys survive the check a stored staging goes through before it is played;
 *  - the stage plays them: a second shadow in the picture, an empty mirror, lamps out and back, a candle that dies;
 *  - the hour stays what it is through a scene; every body state changes the figure.
 *   npm run check:light
 */
import { EFFECT_RULES, FLAMELIT, FLAME_DIES, POCKET_LIGHT, effectsIn, lampWords, readEffect, shadowsSaid } from "../src/lib/studio/lightwords";
import { SCRIPT_FORMAT_LIGHT } from "./check-light.fixture";
import { runStudio } from "../src/lib/studio";
import { computeTimelineMeta } from "../src/remotion/meta";
import { bodyOf, faceMarks, readRecipe, solve } from "../src/remotion/recipe";
import type { SceneTimeline } from "../src/remotion/schema";
import { H, W } from "../src/remotion/stage/catalog";
import { cleanStaging } from "../src/remotion/stage/contract";
import { ensureStaging } from "../src/remotion/stage/direct";
import { glowsOf } from "../src/remotion/stage/blackout";
import { playScene, type ActorNow } from "../src/remotion/stage/play";
import { unladen } from "../src/remotion/stage/styles/figure/where";
import { POSES } from "../src/remotion/stage/rig";
import { SHADE_DOES, inGlass, shadeAct, wallSide, shadeCasters, shadeFree, shadeSlope } from "../src/remotion/stage/shades";
import type { Shot, Staging } from "../src/remotion/stage/types";
import { stockReader } from "./check-stock-draw";

let failed = 0; const ok = (c: unknown, what: string) => { console.log(`${c ? "ok  " : "FAIL"} ${what}`); if (!c) failed++; };
const J = JSON.stringify, IDS = new Set(["rina", "karim"]);

// ───────────── the short form ─────────────
const eff = (s: string) => readEffect(s, IDS, (g) => g);
ok(eff("shadow rina none").shades[0].n === 0 && eff("shadow rina double wave").shades[0].n === 2 && eff("shadow rina double wave").shades[0].does === "wave" && eff("shadow rina dance").shades[0].does === "dance" && !eff("shadow nobody").shades[0].who && !eff("shadow zorro none").shades.length, "a written shadow effect is read, one of nobody in the cast is not");
ok(eff("mirror nobody").glass[0].shows === "nobody" && eff("mirror karim").glass[0].shows === "karim" && eff("mirror older").glass[0].age === "older" && eff("screen true").glass[0].in === "screen" && eff("mirror back").glass[0].shows === "back", "a written reflection is read");
ok(["lights out", "lights on", "candle lit", "candle out", "torch"].map((x) => eff(x).lights[0]).join() === "out,on,candle,candle-out,torch", "a written light is read");
ok(["shadow", "mirror", "screen", "water", "lights out", "candle lit", "torch"].every((w) => EFFECT_RULES.includes(w)) && SHADE_DOES.every((d) => d === "follow" || EFFECT_RULES.includes(d)), "the writer is taught every one of them");

// ───────────── the words, both languages ─────────────
const names = (s: string) => (/রিনা|rina/i.test(s) ? "rina" : /করিম|karim/i.test(s) ? "karim" : undefined), words = (s: string, more: object = {}) => effectsIn(s, { name: names, ids: [...IDS], at: (g) => g, ...more });
for (const [s, want] of [
  ["রিনার পায়ের কাছে দুইটা লম্বা ছায়া।", { who: "rina", n: 2 }], ["Rina walks under the lamp and has two shadows.", { who: "rina", n: 2 }],
  ["করিমের কোনো ছায়া নেই।", { who: "karim", n: 0 }], ["Karim stands in the sun with no shadow.", { who: "karim", n: 0 }],
  ["রিনা স্থির দাঁড়িয়ে, কিন্তু তার ছায়া হাত নাড়ছে।", { who: "rina", does: "wave" }], ["Rina stands still but her shadow is dancing by itself.", { who: "rina", does: "dance" }],
  ["দেয়ালে একটা ছায়া, কিন্তু সেখানে কোনো মানুষ নেই।", { n: 1 }], ["A shadow that belongs to nobody falls on the wall.", { n: 1 }],
] as const) { const g = words(s).shades[0]; ok(g && Object.entries(want).every(([k, v]) => (g as Record<string, unknown>)[k] === v) && ("who" in want || !g.who), `"${s}" -> ${J(g)}`); }
for (const [s, want] of [
  ["রিনা আয়নায় তাকায়, আয়নায় কেউ নেই।", { shows: "nobody" }], ["Karim looks in the mirror, but there is no reflection.", { shows: "nobody" }],
  ["রিনা আয়নায় তাকায়, দেখা যায় করিমকে।", { shows: "karim" }], ["Rina looks in the mirror and sees an older woman.", { shows: "true", age: "older" }],
  ["কালো টিভির পর্দায় রিনার মুখের ছায়া।", { in: "screen", shows: "true" }], ["Karim sees his reflection in the pond.", { in: "water", shows: "true" }],
] as const) { const g = words(s).glass[0]; ok(g && Object.entries(want).every(([k, v]) => (g as Record<string, unknown>)[k] === v), `"${s}" -> ${J(g)}`); }
for (const s of ["অন্ধকারে দুজনের ছায়া মেঝেতে হাতড়াচ্ছে।", "রিনা গাছের ছায়ায় বসে আছে।", "Rina hides in the shadows.", "রিনা টিভি দেখছে।", "Karim drinks water."]) { const g = words(s); ok(!g.shades.length && !g.glass.length, `"${s}" changes nothing`); }
ok(shadowsSaid("আপা, এখানে ছায়া তিনটা ক্যান?") === 3 && !shadowsSaid("আমার ছায়া লম্বা।"), "a line that counts the shadows is heard");
ok(FLAMELIT.test("মোমের আলোয় দুজন বসে") && FLAMELIT.test("They play cards by candlelight.") && FLAME_DIES.test("মোমবাতিটা নিভে গেল") && FLAME_DIES.test("The candle goes out.") && !FLAME_DIES.test("The candle is on the table."), "candle light, and a candle that dies");
ok(!/আলো জ্বলে/.test(lampWords("পকেটে ফোনের আলো জ্বলে ওঠে")) && /আলো জ্বলে/.test(lampWords("ঘরের আলো জ্বলে ওঠে")) && POCKET_LIGHT.test("রিনার পকেটে ফোনের আলো জ্বলে ওঠে") && POCKET_LIGHT.test("The phone lights up in his pocket.") && !POCKET_LIGHT.test("রিনা ফোন পকেটে রাখে"), "a phone's light is the phone's, not the room's");

// ───────────── what a shadow and a glass do ─────────────
ok(SHADE_DOES.every((d) => { const a = shadeAct(d, 60, 30, POSES.stand), b = shadeAct("follow", 60, 30, POSES.stand); return d === "follow" || d === "still" || J(a) !== J(b); }), "every willful shadow does something else than its owner");
let out = 0; for (const x of [120, 340, 540, 735, 960]) for (const n of [1, 2]) for (let i = 0; i < n; i++) { const q = shadeSlope({ wall: false, lamp: 150 }, x, i, n, 1610, 720), tx = x + q.sx * 720, ty = 1610 + q.sy * 720; if (x > 200 && x < 880 && (tx < 0 || tx > W || ty > H)) out++; }
ok(!out, "a shadow lies inside the picture, head and all");
{ const a = shadeSlope({ wall: false, lamp: 150 }, 700, 0, 2), b = shadeSlope({ wall: false, lamp: 150 }, 700, 1, 2); ok(a.sx * b.sx < 0 && Math.abs(b.sx) > Math.abs(a.sx), "two shadows fall apart, the willful one where there is room"); }
const man = (who: string, x: number, more: object = {}) => ({ who, x, y: 1610, scale: 1, face: 1, pose: POSES.stand, spot: "center", layer: "floor", held: null, ...more }) as unknown as ActorNow;
{ const up = shadeCasters([man("rina", 360, { spot: "tree.branch", layer: "behind", y: 900 }), man("karim", 540, { spot: "tree.branch2", layer: "behind", y: 900 })], false); ok(up.length === 2 && up.every((a) => a.y > 1400) && shadeFree(up) > 600 && shadeFree(up) < W - 100, "two on a branch throw their shadows below, a third falls beside them"); }
ok(!inGlass({ in: "m", shows: "nobody", since: 0 }, true, [man("rina", 540)]).length && inGlass(undefined, true, [man("rina", 540)])[0].as === "rina" && inGlass({ in: "m", shows: "karim", since: 0 }, true, [man("rina", 540)])[0].as === "karim" && !inGlass(undefined, false, [man("rina", 540)]).length, "a mirror tells the truth unless the story says otherwise; a screen shows nobody by itself");

ok([200, 900].every((x) => wallSide({ wall: true, lamp: 150 }, x, 0, 2) === -wallSide({ wall: true, lamp: 150 }, x, 1, 2) && wallSide({ wall: true, lamp: 150 }, x, 1, 2) === (x > W / 2 ? -1 : 1)), "on a wall too the willful shadow has the room to be seen in");
{ const pl = { actors: [{ ...man("rina", 300), held: "torch" }, { ...man("karim", 700), held: "phone" }], act: { loose: [] }, layout: { placed: [] }, things: new Map(), unlit: new Set() } as unknown as Parameters<typeof glowsOf>[0], none = () => null, g = glowsOf(pl, { hand: () => ({ x: 0, y: 0 }), loose: none, piece: none });
  ok(g[0].beam === 1 && !g[1].beam && g[0].r > g[1].r, "a torch throws a beam the way its holder faces, a phone only glows"); }

// ───────────── before it is played ─────────────
{ const st = { sets: [{ place: "room", light: "lit", wall: "#ffffff", floor: "#aaaaaa", backdrop: "none", pieces: [] }], shots: [{ set: 0, actors: { rina: [{ t: 0, at: "center" }] }, shades: [{ t: 0, who: "rina", n: 2, does: "wave" }, { t: 0.5, n: 1 }, { t: 0, who: "zorro", n: 0 }], glass: [{ t: 0, in: "oldtv", shows: "true" }, { t: 0, in: "oldtv", shows: "zorro" }], lights: [{ t: 0.2, on: false, k: 0.7 }, { t: 0.5, on: false, source: "candle9" }, { t: 0.6, on: true, source: "nokia", who: "rina" }] }] } as unknown as Staging;
  const s = cleanStaging(st, [{ id: "rina", name: "Rina" }] as unknown as SceneTimeline["characters"]).staging.shots[0] as Shot;
  ok(s.shades?.length === 2 && s.glass?.length === 1 && s.glass[0].in === "oldtv", "shadows and glasses are kept, those of strangers left out");
  ok(s.lights?.length === 3 && s.lights[1].source === "candle9" && s.lights[2].who === "rina", "a candle, a TV or a phone of the story is kept though the staging alone does not know it"); }

// ───────────── bodies ─────────────
{ const r = readRecipe({ form: "human", height: 1 }) ?? undefined, n = (state?: string[]) => (r ? ((b) => J(b.parts).length + J(faceMarks(solve(b))).length)(bodyOf({ ...r, ...(state ? { state } : {}) })) : 0);
  if (r) { const o = unladen(man("rina", 540, { marks: ["older"] }), r), y = unladen(man("rina", 540, { marks: ["younger"] }), o); ok(parseInt(o.hair.color.slice(1, 3), 16) > 200 && o.torso.hunch > 0.3 && !!o.face.eyes.glasses && n(["older"]) > n(), "somebody older in a glass is white-haired, bent, lined and wears glasses"); ok(parseInt(y.hair.color.slice(1, 3), 16) < 80 && y.torso.hunch <= 0 && !y.face.eyes.glasses, "somebody younger is not"); }
  for (const s of ["wet", "muddy:1", "bandaged:head", "possessed:#9ff7c8"]) ok(n([s]) !== n(), `a body that is ${s} looks it`); }

// ───────────── a whole script, from the words and from the data ─────────────
(async () => {
  const from = await stockReader();
  for (const [name, s] of Object.entries(SCRIPT_FORMAT_LIGHT)) {
    const t = ensureStaging((await runStudio(from(s as never, "nakshiKantha" as SceneTimeline["template"], () => "bn-BD-NabanitaNeural"), null, {})).timeline), m = computeTimelineMeta(t, null), starts: number[] = []; m.sceneFrames.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
    const at = (i: number, u: number) => playScene(t, t.scenes[i], i, Math.min(m.sceneFrames[i] - 1, Math.round(m.sceneFrames[i] * u)), m.sceneFrames[i], starts[i]), scenes = t.scenes.map((_, i) => i), sect = (re: RegExp) => scenes.filter((i) => re.test(t.scenes[i].shot ?? "")), here = { x: 1, y: 1 };
    const glows = (i: number, u: number) => glowsOf(at(i, u), { hand: () => here, loose: () => here, piece: () => here });
    const dark = sect(/অন্ধকার/), back = sect(/আলো ফিরে/), candle = sect(/মোমবাতি/), sh = sect(/ছায়া/), mir = sect(/আয়না/);
    ok(at(0, 0.5).blackout < 0.05 && dark.length && dark.every((i) => at(i, 0.95).blackout > 0.4), `${name}: the lamps go out when the story says so`);
    ok(back.length && at(back[back.length - 1], 0.95).blackout < 0.05, `${name}: and come back at their moment`);
    ok(candle.length && glows(candle[candle.length - 1], 0.95).length > 0, `${name}: a candle burns in the dark`);
    ok(sh.length && at(sh[0], 0.8).shades?.some((q) => q.n === 2 && q.does === "wave"), `${name}: a second shadow waves`);
    ok(mir.length && [...at(mir[0], 0.8).glass.values()].some((q) => q.shows === "nobody"), `${name}: the mirror is empty`);
    const hours = new Set(scenes.flatMap((i) => [0.02, 0.5, 0.98].map((u) => at(i, u).timeOfDay))); ok(hours.size === 1, `${name}: it is one hour from end to end, lamps out or not (${[...hours].join()})`);
  }
  // outdoors: the sun goes down once, and the water shows who stands at its edge
  { const w = JSON.parse(J(SCRIPT_FORMAT_LIGHT.data)) as typeof SCRIPT_FORMAT_LIGHT.data; w.places[0] = { id: "p1", kind: "river", time: "evening", detail: "নদীর ঘাট" };
    ["রিনা আর করিম নদীর ঘাটে।", "সূর্য ডুবে যাচ্ছে।", "রিনা জলের ধারে।", "আলো কমে এসেছে।", "দুজন দাঁড়িয়ে।", "দুজন হাসছে।"].forEach((text, i) => { const it = w.sections[i].items[0] as { text: string; effect?: string }; it.text = text; delete it.effect; if (i === 2) it.effect = "water true"; });
    const t = ensureStaging((await runStudio(from(w as never, "nakshiKantha" as SceneTimeline["template"], () => "bn-BD-NabanitaNeural"), null, {})).timeline), m = computeTimelineMeta(t, null), hs: number[] = []; let start = 0, wet = false;
    t.scenes.forEach((sc, i) => { const n = m.sceneFrames[i]; for (const u of [0.02, 0.5, 0.98]) { const q = playScene(t, sc, i, Math.round((n - 1) * u), n, start); hs.push(Number(q.timeOfDay)); if (q.glass.has("water")) wet = !!q.shot.water?.regions?.[0] && q.actors.every((a) => a.y <= (q.shot.water!.regions![0].bank ?? 0) + 12); } start += n; });
    ok(hs.every((h, i) => !i || h >= hs[i - 1] - 0.001) && hs[0] < hs[hs.length - 1] && hs[hs.length - 1] < 20, `a sun that goes down goes down once and it does not turn to deep night (${[...new Set(hs)].join()})`); ok(wet, "still water that shows somebody lies right before their feet"); }
  console.log(failed ? `\nFAIL ${failed}` : "\nok   light, shadows, reflections and states"); process.exit(failed ? 1 : 0);
})();
