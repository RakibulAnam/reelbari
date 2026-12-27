/** The toon style: its script lines, its shots on the film, its director with good and bad answers, its sounds. No browser, no AI. npx tsx scripts/check-toon.ts */
import { planReelSound } from "../src/lib/sound/plan";
import { directToon, linesOf } from "../src/lib/toon/direct";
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
  const { mix, refs } = planReelSound(voiced(s)); ok(mix.enabled && mix.beds.length > 0 && mix.music && mix.hits.length > 0 && mix.beds.at(-1)!.to === mix.totalFrames, `sound: ${JSON.stringify(mix.flags)}`); ok(refs.length < 30, `${refs.length} sounds`);
  console.log(bad ? `${bad} failed` : "toon: all good"); process.exit(bad ? 1 : 0);
}
void main();
