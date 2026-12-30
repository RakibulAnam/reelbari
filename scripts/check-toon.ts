/** The toon style: its script lines, its shots on the film, its director with good and bad answers, its sounds. No browser, no AI. npx tsx scripts/check-toon.ts */
import { planReelSound } from "../src/lib/sound/plan";
import { existsSync } from "node:fs";
import { TRACKS, trackFor } from "../src/lib/sound/tracks";
import { byIds, directToon, keepSeated, seeWhoActs, linesOf, picturesOfSilence } from "../src/lib/toon/direct";
import { GUIDE } from "../src/lib/toon/guide";
import { readAnswer } from "../src/lib/toon/read";
import { onlyBoxes } from "../src/lib/toon/tidy";
import { computeTimelineMeta } from "../src/remotion/meta";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { makePen } from "../src/remotion/toon/pen";
import { quickCuts, readToon, reelOf, timedShots, toonHeld, wordsOf } from "../src/remotion/toon/plan";
import { picturesOf } from "../src/remotion/stage/heldpicture";
import { qualityAt } from "../src/remotion/stage/quality";

let bad = 0; const ok = (v: unknown, what: string) => { if (!v) { bad++; console.log("FAIL", what); } };
const voiced = (t: SceneTimeline, k = 1): SceneTimeline => ({ ...t, scenes: t.scenes.map((s) => { const w = wordsOf(s.voiceover), n = Math.max(1, Math.round(w.length * k)); return { ...s, audioUrl: "https://example.com/x.wav", audioDurationSec: n * 0.4 + 0.2, durationSec: 2, words: Array.from({ length: n }, (_, i) => ({ text: w[Math.min(i, w.length - 1)], start: i * 0.4 + 0.1, end: i * 0.4 + 0.45 })) }; }) }) as SceneTimeline;
function film(t: SceneTimeline, name: string) {
  const plan = readToon(t.toon); ok(plan, `${name}: a plan`); if (!plan) return;
  const m = computeTimelineMeta(t, null), shots = timedShots(t, plan); let at = 0;
  for (const s of shots) { ok(s.at === at && s.frames >= 2, `${name}: a hole or an overlap at frame ${at} (${s.at}, ${s.frames})`); at = s.at + s.frames; ok(s.shot.at.every((x) => x >= 0) && Number.isFinite(s.shot.dur) && s.shot.say > 0, `${name}: times of a shot`); }
  ok(at === m.durationInFrames, `${name}: the shots fill ${at} of ${m.durationInFrames} frames`);
  const said = t.scenes.map((s) => s.voiceover).join(" ").replace(/["“”]/g, ""); ok(wordsOf(shots.map((s) => s.shot.text).join(" ")).join(" ") === wordsOf(said).join(" "), `${name}: every word is in a caption, once and in order`);
  const f = makePen().setup(reelOf(plan, shots)); ok(f.length === shots.length && !f.flat().some((x) => /BROKEN/.test(x)), `${name}: ${f.flat().filter((x) => /BROKEN/.test(x)).join("; ")}`);
  for (const h of [1, 2, 3]) { const p = toonHeld(shots, m.durationInFrames, h); ok(p.length === m.durationInFrames && p.every((x, i) => x <= i && i - x < h) && shots.every((s) => p[s.at] === s.at), `${name}: pictures held ${h}`); }
  ok(picturesOf(t, 30, qualityAt("flat", 0)).length === computeTimelineMeta(t, 30).durationInFrames, `${name}: the device's pictures`);
}
async function main() {
  // the music: real recordings with their receipts, never the same one twice in a row for a customer
  { const moods = ["comic", "warm", "sad", "tense", "spooky", "heroic"], url = (f: string) => `http://x/${f}`, reel = (n: number) => ({ scenes: [{ voiceover: `story ${n}` }] });
    ok(moods.every((m) => TRACKS.filter((t) => t.replaces === `music:${m}`).length >= 3), "three recordings for every mood"); ok(TRACKS.every((t) => existsSync(`public/${t.file}`) && t.receipt.url && (t.seconds ?? 0) > 70), "every recording has its file, its receipt, and lasts longer than a reel");
    for (const m of [...moods, "lofi"]) { const heard: string[] = []; for (let i = 0; i < 9; i++) heard.unshift(url(trackFor(m, reel(i), heard)!.file)); ok(heard.every((u, i) => !heard.slice(i + 1, i + 3).includes(u)), `${m}: the same music within three reels`); }
    const had = TRACKS.find((t) => t.replaces === "music:sad")!; ok(trackFor("sad", { ...reel(1), soundMix: { music: { url: url(had.file) } } }, [url(had.file)]) === had, "a reel made again keeps its music"); ok(trackFor("comic", { ...reel(1), soundMix: { music: { url: url(had.file) } } })!.replaces === "music:comic", "a new mood, new music"); ok(trackFor("nonsense", reel(1)) === null, "an unknown mood has no recording"); }
  // nobody stands in somebody, also when the furniture pushes them aside or they walk somewhere
  { const shot = (things: unknown[], who: unknown[]) => ({ place: "home", time: "day", dur: 3, text: "", at: [], say: 2, cam: { on: ["a", "b"], size: "full" }, things, who }), cover = (shots: unknown[]) => { const p = makePen(); p.setup({ cast: [{ id: "a", kind: "person", height: 1.7 }, { id: "b", kind: "person", height: 1.6 }, { id: "c", kind: "cat" }], places: { home: { backdrop: "room", ground: "floor", pieces: [] } }, draw: {}, shots }); return shots.map((_, i) => p.covered(i)); };
    ok(cover([shot([{ what: "table", x: 0.3 }], [{ id: "a", x: -0.6, do: [{}] }, { id: "b", x: 0.8, do: [{}] }])])[0] <= 0, "the table does not push one person into the other");
    ok(cover([shot([], [{ id: "a", x: -0.9, do: [{}] }, { id: "b", x: 0.9, do: [{}, { at: 0.3, pose: "walk", x: -0.8 }] }])])[0] <= 0.02, "who walks to somebody stops beside them");
    let q = 7; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, x = () => Math.round((R() * 2.4 - 1.2) * 10) / 10, many = cover(Array.from({ length: 300 }, (_, i) => shot(i % 2 ? [{ what: "table", x: x() }] : [], ["a", "b", ...(i % 3 ? [] : ["c"])].map((id) => ({ id, x: x(), do: [{}] })))));
    ok(many.filter((v) => v > 0.1).length <= 3, `300 rooms: ${many.filter((v) => v > 0.1).length} with people over each other`); }
  const s = SAMPLE_TIMELINES.toon; film(s, "sample"); film(voiced(s), "sample voiced"); { const q = SceneTimelineSchema.parse(quickCuts(voiced(s))); film(q, "cut on the breath"); ok(computeTimelineMeta(q, null).durationInFrames < computeTimelineMeta(voiced(s), null).durationInFrames, "it is quicker"); } film(voiced(s, 1.3), "a voice with more words"); film(voiced(s, 0.6), "a voice with fewer words");
  film(SceneTimelineSchema.parse({ ...s, scenes: s.scenes.map((x, i) => (i === 2 ? { ...x, voiceover: `${x.voiceover} আর তারপর সবাই হাসলো` } : x)).concat([{ ...s.scenes[0], id: "new1", voiceover: "একটা নতুন লাইন।" }]) }), "a line longer and a new one");
  const lines = linesOf(s); for (const x of s.scenes) ok(lines.filter((l) => l.scene === x.id).map((l) => l.text).join(" ") === wordsOf(x.voiceover).join(" "), `lines of ${x.id}`);
  const bare = { ...s, toon: undefined }, plan = readToon(s.toon)!, good = JSON.stringify({ mood: "comic", cast: plan.cast, places: plan.places, draw: plan.draw, shots: lines.map((_, i) => ({ ...plan.shots[i % plan.shots.length], n: i + 1 })) });
  const answers: Record<string, () => string> = {
    good: () => good, junk: () => "I would love to!", empty: () => "{}", fails: () => { throw new Error("down"); },
    odd: () => JSON.stringify({ cast: [null, 3, { id: "KARIM " }, { id: "x", kind: "dragon", height: "tall" }], places: [{ id: "a", backdrop: 5, pieces: "none" }], draw: { a: { shapes: [["el"], null, 4] } }, shots: lines.map((_, i) => ({ n: i + 1, place: i % 2 ? "a" : null, who: i % 3 ? [{ id: "karim", x: "left", do: "wave" }] : "karim", things: [null, "moon", { what: 7 }], cam: null, fx: "burst", sound: {} })) }),
    half: () => JSON.stringify({ cast: plan.cast, places: plan.places, shots: plan.shots.slice(0, 9).map((q, i) => ({ ...q, n: i + 1 })) }),
  };
  for (const [name, a] of Object.entries(answers)) { const r = await directToon(bare, async () => a()); ok(r.ok === !/junk|empty|fails/.test(name), `${name}: ok is ${r.ok}`); ok(r.plan.shots.length === lines.length, `${name}: a shot for every line`); film(SceneTimelineSchema.parse({ ...bare, toon: r.plan }), `director: ${name}`); }
  film(SceneTimelineSchema.parse({ ...bare, toon: (await directToon(bare, null)).plan }), "no AI");
  // a film of many pictures: every one is there, and the director has room for all of them
  { const many = SceneTimelineSchema.parse({ ...bare, scenes: Array.from({ length: 11 }, (_, i) => ({ ...s.scenes[0], id: `q${i}`, voiceover: "", speaker: "", shot: "He runs to the tree. He looks up. He falls down.", durationSec: 6 })) }), l = linesOf(many); let room = 0;
    const r = await directToon(many, async (_r, q) => { room ||= q.maxTokens; return JSON.stringify({ cast: plan.cast, places: plan.places, shots: l.map((_, i) => ({ ...plan.shots[0], n: i + 1 })) }); });
    ok(l.length === 33 && r.plan.shots.length === 33 && room >= 33 * 1000, `33 pictures: ${l.length} lines, ${r.plan.shots.length} shots, room ${room}`); film(SceneTimelineSchema.parse({ ...many, toon: r.plan }), "33 pictures"); }
  { const x = JSON.stringify(byIds({ cast: [{ id: "rafi" }], shots: [{ cam: { on: ["Rafi"] }, who: [{ id: "rafi", do: [{ to: "rafi" }] }], pop: "Rafi" }] }, { characters: [{ id: "boy", name: "Rafi" }] } as never)); ok(x === '{"cast":[{"id":"boy"}],"shots":[{"cam":{"on":["boy"]},"who":[{"id":"boy","do":[{"to":"boy"}]}],"pop":"Rafi"}]}', `names are made ids: ${x}`); }
  // who sat down stays seated until a line lets him rise
  { const sh = (...acts: object[]) => ({ scene: "a", from: 0, to: 1, of: 1, place: "p", who: [{ id: "man", x: 0, do: acts }], things: [{ id: "seat", what: "chair" }] }), li = (text: string) => ({ scene: "a", from: 0, to: 1, of: 1, text });
    const k = keepSeated([sh({ pose: "chair", on: "seat" }, { pose: "stand", on: "none", at: 0.6 }), sh({ pose: "stand" }), sh({ pose: "chair", on: "seat" }, { pose: "stand", on: "none", at: 0.4 }), sh({ pose: "stand" })] as never, [li("He falls onto a chair."), li("ভাই, তুই মানুষ না মুরগি?!"), li("He slowly stands up."), li("ওস্তাদ!")]).map((s) => (s.who as { do: { pose: string }[] }[])[0].do.map((b) => b.pose).join());
    ok(k.join("|") === "chair,chair|chair|chair,stand|stand", `seated until he rises: ${k.join("|")}`); }
  // what is done without a word is seen, also when the director filmed only the other one's face
  { const sh = (on: string[]) => ({ scene: "a", from: 0, to: 1, of: 1, place: "p", cam: { size: "medium", on }, who: [{ id: "m", do: [{}] }, { id: "c", do: [{}] }], things: [] }), li = (text: string, silent?: number) => ({ scene: "a", from: 0, to: 1, of: 1, text, ...(silent ? { silent } : {}) }), who = { characters: [{ id: "m", name: "Man" }], things: [{ id: "c", what: "chicken (Chicken), male" }] };
    const got = seeWhoActs([sh(["m"]), sh(["m"]), sh(["c"])] as never, [li("The chicken walks away proudly.", 2), li("The chicken walks away.")  , li("The man looks at the chicken.", 2)] as never, who as never).map((x) => (x.cam as { on: string[] }).on.join("+")).join("|"); ok(got === "m+c|m|c+m", `who acts is in view: ${got}`); }
  // scenes in which nobody speaks stay in the film: every doing has its picture, a long one several, and the words for the screen are drawn
  { const mute = (id: string, shot: string, durationSec: number, more = {}) => ({ ...s.scenes[0], id, voiceover: "", speaker: "", shot, durationSec, ...more });
    const t = SceneTimelineSchema.parse({ ...bare, scenes: [mute("m1", "Music starts. He dances wildly. He spins and falls.", 10), s.scenes[0], mute("m2", "She walks away.", 3, { onscreen: "The end 🐔" })] }), l = linesOf(t);
    ok(l.filter((x) => x.scene === "m1").length === 4 && l.filter((x) => x.scene === "m1").every((x) => x.silent === 2.5) && l.at(-1)!.card === "The end 🐔" && l.at(-1)!.silent === 3, `silent lines: ${JSON.stringify(l)}`);
    ok(picturesOfSilence("One. Two. Three. Four.", 2).length === 1 && picturesOfSilence("", 9).length === 3 && picturesOfSilence("He runs and runs.", 2).length === 1, "pictures of a silence");
    let asked = ""; const r = await directToon(t, async (_r, q) => { asked ||= String(q.messages.at(-1)!.content); return JSON.stringify({ cast: plan.cast, places: plan.places, shots: l.map((_, i) => ({ ...plan.shots[0], n: i + 1, who: [{ id: plan.cast[0].id, x: 0, do: [{ pose: "dance" }, { at: 1.25, pose: "stand", feel: "shock" }] }] })) }); });
    ok(/HAPPENS \(2\.5 s, nobody speaks\): Music starts\. He dances wildly/.test(asked) && /written on the screen[^\n]*The end/.test(asked), "the director is told what happens in silence");
    ok((r.plan.shots[0].who as { do: { at?: number }[] }[])[0].do[1].at === 0.5, "seconds are made parts of the shot"); const u = SceneTimelineSchema.parse({ ...t, toon: r.plan }); film(u, "silent scenes"); film(voiced(u), "silent scenes voiced");
    const at = timedShots(u, r.plan); ok(at.filter((x) => x.shot.scene === "m1").every((x) => x.frames === 75) && at.at(-1)!.shot.card === "The end 🐔", "the pictures of a silent scene share its time"); }
  const { mix, refs } = planReelSound(voiced(s)); ok(mix.enabled && mix.beds.length > 0 && mix.music && mix.hits.length > 0 && mix.beds.at(-1)!.to === mix.totalFrames, `sound: ${JSON.stringify(mix.flags)}`); ok(refs.length < 30, `${refs.length} sounds`);
  // what a story tells is seen, however the director wrote it down: read back from the pen itself
  { const shot = (o: object) => ({ place: "p", text: "one two three four", dur: 3, say: 2.6, cam: { on: ["man", "tiger"], size: "full" }, things: [], ...o }), told = (...shots: object[]) => { const pen = makePen(), f = pen.setup({ cast: [{ id: "man" }, { id: "tiger", kind: "tiger" }, { id: "monkey", kind: "monkey" }], places: { p: { backdrop: "city", ground: "road", pieces: [{ what: "tree", x: -1.2 }, { what: "palm", x: 1.4 }] } }, shots: shots.map(shot) }); return shots.map((_, i) => `${pen.tell(i)} !! ${f[i].join("; ")}`); };
    const has = (s: string, re: RegExp, what: string) => ok(re.test(s), `${what}: ${s}`);
    has(told({ who: [{ id: "man", x: -0.4, do: [{ pose: "run" }, { at: 0.4, pose: "climb", on: "tree" }] }] })[0], /climbs up the tree/, "climbs a tree");
    has(told({ who: [{ id: "man", x: -0.4, on: "tree", do: [{ feel: "scared" }] }] })[0], /climbs up the tree/, "who was not up there is seen getting there");
    { const up = told({ who: [{ id: "man", x: -1.2, on: "tree", do: [{ pose: "climb" }] }] }, { who: [{ id: "man", x: -1.2, on: "tree", do: [{ pose: "climb" }] }] }, { who: [{ id: "man", x: -1.2, on: "tree", do: [{ pose: "climb" }, { at: 0.5, pose: "walk", x: -0.3, on: "none" }] }] });
      has(up[1], /man: is up on the tree/, "up already, he does not climb again"); has(up[2], /man: is up on the tree.*comes down/, "he is seen coming down"); }
    has(told({ who: [{ id: "man", do: [{ pose: "climb" }] }], place: "nowhere" })[0], /climbs up the tree/, "a tree is put where there is none");
    has(told({ who: [{ id: "man", do: [{ pose: "stand" }, { at: 0.5, hidden: 1 }] }] })[0], /runs out of the picture/, "nobody vanishes");
    { const d = told({ who: [{ id: "man", do: [{ pose: "dance" }] }, { id: "tiger", x: 0.7, do: [{ pose: "spin" }] }] })[0]; has(d, /man: dance.*tiger: spin/, "a dance is told"); }
    has(told({ who: [{ id: "man", x: -0.5, do: [{ pose: "stand" }, { at: 0.4, pose: "fall", on: "chair" }] }], things: [{ what: "chair", x: 0.5 }] })[0], /fall[^;]*; then chair/, "who falls onto a chair sits on it");
    has(told({ who: [{ id: "man", x: 0.5, on: "chair", do: [{ pose: "chair" }, { at: 0.5, pose: "stand" }] }], things: [{ what: "chair", x: 0.5 }] })[0], /chair on the chair.*; then stand to another place(?! on)/, "who gets up stands on the ground");
    { // an animal next to somebody on a chair stands clear of him, whichever way he came there
      for (const who of [[{ id: "man", x: 0.3, on: "chair", do: [{ pose: "chair" }] }, { id: "tiger", x: 0.6, do: [{ pose: "dance" }, { at: 0.5, x: 0.4, pose: "walk" }] }], [{ id: "man", x: -0.4, do: [{ pose: "walk" }, { at: 0.4, x: 0.3, pose: "chair", on: "chair" }] }, { id: "tiger", x: 0.1, do: [{ pose: "stand" }] }]]) {
        const shots = [shot({ who, things: [{ what: "chair", x: 0.3 }] })], pen = makePen(); pen.setup({ cast: [{ id: "man" }, { id: "tiger", kind: "hen", height: 0.85 }], places: { p: { backdrop: "village", pieces: [] } }, shots } as never); pen.tell(0);
        const at = (pen as unknown as { where(i: number, id: string, t: number): number }).where; for (const t of [0.3, 1.4, 2.8]) { const d = Math.abs(at(0, "man", t) - at(0, "tiger", t)); ok(t < 1.6 && who[0].id === "man" && !("on" in who[0]) || d > 0.95, `the animal stands in the seated man: ${d.toFixed(2)} at ${t}`); } } }
    { const d = told({ who: [{ id: "man", x: 0.5, on: "chair", do: [{ pose: "chair" }, { at: 0.5, pose: "stand", on: "none" }] }], things: [{ what: "chair", x: 0.5 }] })[0]; ok(!/stand[^;|]* on the chair/.test(d), `"on":"none" is off the chair: ${d}`); }
    const bone = told({ who: [{ id: "tiger", mouth: "fishbone", do: [{ pose: "sit", feel: "pain" }] }], things: [{ what: "fishbone", x: 0 }] }, { who: [{ id: "man", x: -0.5, do: [{ arms: "pull", to: "fishbone" }] }, { id: "tiger", x: 0.5, do: [{ pose: "sit" }] }], things: [{ what: "fishbone", x: 0.5 }] });
    has(bone[0], /mouth wide open with fishbone/, "a bone beside the beats is in the mouth"); has(bone[1], /man:.*pull.*has fishbone in the hand.*tiger: .*mouth wide open with fishbone/, "it is pulled out into the hand");
    has(told({ who: [{ id: "monkey", on: "palm", do: [{ pose: "sit", hold: "mango" }, { at: 0.4, arms: "throw", to: "man" }] }, { id: "man", x: -0.3, do: [{}] }] })[0], /the mango flies/, "a throw");
    has(told({ who: [{ id: "man", on: "cloud", do: [{}] }] })[0], /man is not on the cloud/, "told when a place to sit is missing");
    has(told({ who: [{ id: "man", x: 0, do: [{}] }], things: [{ what: "ring", x: 0 }] })[0], /ring((?!hidden|too small|outside).)*$/, "a small thing does not lie behind legs");
    const r = readAnswer({ usable: true, title: "T", cast: [{ id: "A b", kind: "person", gender: "female" }, { id: "bagh", kind: "tiger" }], lines: [{ n: 1, who: "bagh", how: "sad" }] }, 1); ok(typeof r !== "string" && r.people[0]?.id === "a-b" && r.things[0]?.id === "bagh" && r.lines.get(1)?.who === "bagh", "the small reading"); ok(typeof readAnswer({}, 1) === "string" && typeof readAnswer({ usable: true, title: "T", lines: [] }, 4) === "string", "a thin reading is refused"); }
  // every name the director is told has a drawing, no two names fight, and a box is not a drawing
  { const pen = makePen(), names = [...(/THINGS that can be held or stand in a shot: ([^\n]*?), and everything/.exec(GUIDE)?.[1] ?? "").replace(/\([^)]*\)/g, "").matchAll(/[a-z_]+/g)].map((m) => m[0]), kinds = [...(/"kind":"([a-z|]+)"/.exec(GUIDE)?.[1] ?? "").split("|")];
    ok(names.length > 110 && kinds.length > 28, `the guide's lists are read: ${names.length} things, ${kinds.length} animals`); for (const n of names) ok(pen.knows(n), `no drawing of ${n}`); for (const k of kinds) ok(pen.beast(k), `no animal ${k}`);
    for (const n of ["Pickle Jar", "couch", "Taviz", "pizza_slice", "pond"]) ok(pen.draws(n), `${n} is known by its other name`); ok(!pen.beast("dragon") && !pen.draws("crane machine"), "what is not known is not claimed");
    const box = { size: 0.5, shapes: [["poly", [[-50, 0], [50, 0], [50, 70], [-50, 70]], "#4aa3d9"]] }, real = { size: 0.5, shapes: [["poly", [[-40, 0], [40, 0], [30, 50], [-30, 50]], "#8a5230"], ["el", 0, 60, 12, 12, "#ffd45e"], ["line", [[0, 50], [20, 90]], 5, "#3a3348"]] };
    ok(onlyBoxes(box) && onlyBoxes({ shapes: [box.shapes[0], box.shapes[0], box.shapes[0]] }) && !onlyBoxes(real), "a box is seen to be a box");
    const p = { ...plan, draw: { pond: box, gizmo: box, trap: real } }, asked: string[] = [], r = await directToon(bare, async (_: unknown, o: { messages: { content: string }[] }) => { asked.push(o.messages[1].content); return JSON.stringify({ ...p, shots: lines.map((_, i) => ({ ...plan.shots[i % plan.shots.length], n: i + 1, things: [{ what: "gizmo", x: 0.3 }, { what: "trap", x: -0.3 }, { what: "pond" }] })) }); });
    ok(asked.length > 1 && /only a box or a line or two: gizmo\./.test(asked[1]), "a box is asked for again"); ok(Object.keys(r.plan.draw ?? {}).join() === "trap" && !JSON.stringify(r.plan.shots).includes("gizmo") && JSON.stringify(r.plan.shots).includes("pond"), `a box never reaches the film: ${Object.keys(r.plan.draw ?? {})}`); }
  console.log(bad ? `${bad} failed` : "toon: all good"); process.exit(bad ? 1 : 0);
}
void main();
