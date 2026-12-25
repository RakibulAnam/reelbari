/**
 * The story record end to end (docs of the design: STORY.md): the user's text, recorded AI answers, sentences, repairs, player, compiler,
 * camera, and then the finished timeline is measured against facts written by hand. Rows, no pictures.
 *
 *   npm run check:record                       five stories in five styles, and all of them without AI
 *   npm run check:record -- en flood           only these
 *   npm run check:record -- --style clay       only this style
 *   npm run check:record -- --answers <dir>   other answers of the model than the recorded ones, <dir>/<story>.json
 *   … --save <dir>                            keeps every reel there, to be looked at
 *   npm run check:record -- --live en          once with the model behind LLM_BASE_URL (the local proxy) instead of the recording
 *   npm run check:record -- --facts            every fact, right or wrong
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runStudio } from "../src/lib/studio";
import { recipeLines } from "../src/lib/studio/supervisor";
import { installPacks } from "../src/remotion/packs/install";
import { studioCall } from "../src/lib/llm";
import { memoryStore } from "../src/lib/freshness/memory";
import { clockOf } from "../src/lib/story/recut";
import { compare, measure } from "../src/lib/story/check";
import { warp } from "../src/lib/story/stage/cues";
import { byRules } from "../src/lib/story/rules";
import { sentencesOf } from "../src/lib/story/sentences";
import { acted, askFor } from "../src/lib/story/write";
import { readInput } from "../src/lib/director/plan";
import { late } from "./fixtures/record/late";
import { nowOf, play } from "../src/lib/story/play";
import { align, mend, recordNow, type Said } from "../src/lib/story/now";
import { repair } from "../src/lib/story/repair";
import { keptRecord, tellStory } from "../src/lib/story";
import { wordsOf } from "../src/lib/story/sentences";
import { computeTimelineMeta, MAX_REEL_SEC } from "../src/remotion/meta";
import type { Shot } from "../src/remotion/stage/types";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import type { Look, Rec, Seen, SeenBody } from "../src/lib/story/types";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), ".."), dir = path.join(root, "scripts/fixtures/record"), args = process.argv.slice(2), opt = (k: string) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
const ALL = ["en", "comedy", "bn", "final", "flood"], STYLES = ["clay", "retro3d", "rubberHose", "lightShadow", "halftoneComic"];
const only = args.filter((a) => ALL.includes(a)), stories = only.length ? only : ALL, styles = opt("--style") ? [opt("--style")!] : STYLES, live = args.includes("--live");
const read = (f: string) => fs.readFileSync(path.join(dir, f), "utf8"), json = <T,>(f: string) => JSON.parse(read(f)) as T;
type FactRow = [kind: string, ...(string | number)[]];
const facts = json<Record<string, FactRow[]>>("facts.json");
let bad = 0; const fail = (s: string) => { bad++; console.log(`  ✗ ${s}`); };

// ───────────── is a fact in the picture? ─────────────
const rx = (s: unknown) => new RegExp(String(s), "i"), clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ");
/** what a stranger would write down about a body: how it is, on what, under and beside what */
function says(b: SeenBody, l: Look): string {
  const near = l.bodies.filter((o) => o !== b && Math.abs(o.at[0] - b.at[0]) < 1.25), over = l.lies.filter((x) => x.piece && Math.abs(x.at[0] - b.at[0]) < (x.half ?? 0.4) + 0.5);
  // (a hand on the edge is on what the edge belongs to; standing up to the knee in water is standing in it)
  return [`${b.pose} ${b.rel ?? ""} ${clean(b.on ?? "")}`, ...(/\.under/.test(b.on ?? "") ? over.map((x) => `under ${clean(x.thing)}`) : []), ...near.map((o) => `beside ${clean(o.name)} ${clean(o.who)}`), ...(l.world.includes("flood") ? [`${b.pose} in water`] : [])].join(" · ").replace(/\s+/g, " ");
}
type Case = { seen: Seen; from: (s: number) => number; to: (s: number) => number; scenes: (s: number) => [number, number]; rec: Rec };
function holds(f: FactRow, c: Case): boolean {
  const [kind, a] = f, n = Number(a), named = (r: unknown, who: string, name = "") => rx(r).test(who) || rx(r).test(name);
  // a state is asked for while the sentence is told: it may come late in it and need not outlast it
  const looks = (s: number) => { const x = c.from(s), y = c.to(s), l = c.seen.looks.filter((q) => q.t >= x + (y - x) * 0.45 && q.t <= y + 0.3); return l.length ? l : c.seen.looks.filter((q) => Math.abs(q.t - y) < 0.7); }, last = looks(n);
  const deeds = (s0: number, s1: number) => c.seen.deeds.filter((d) => d.a <= c.to(s1) + 0.4 && d.b >= c.from(s0) - 0.4);
  if (kind === "is") return last.some((l) => l.bodies.some((b) => named(f[2], b.who, b.name) && rx(f[3]).test(says(b, l))));
  if (kind === "not") { const l = c.seen.looks.filter((q) => q.t <= c.to(n) + 0.8 && q.t >= c.from(n)).pop(), b = l?.bodies.find((x) => named(f[2], x.who, x.name)); return !!l && !!b && !rx(f[3]).test(says(b, l)); }
  if (kind === "deed") return deeds(n, Number(f[2])).some((d) => named(f[3], d.who, d.name) && new RegExp(`^(?:${f[4]})$`).test(d.do) && (!f[5] || rx(f[5]).test(clean(`${d.to ?? ""} ${d.with ?? ""} ${d.part ?? ""}`)) || !d.to && !d.with && !d.part));
  if (kind === "has") return last.some((l) => l.bodies.some((b) => named(f[2], b.who, b.name) && [...b.holds, ...b.wears].some((h) => rx(f[3]).test(h) || rx(f[3]).test(clean(h)))));
  if (kind === "over") return last.some((l) => l.bodies.some((b) => named(f[2], b.who, b.name) && b.holds.some((h) => rx(f[3]).test(h)) && !!b.head && b.hands.some((h) => h[1] < b.head![1])));
  if (kind === "thing") return last.some((l) => l.lies.some((x) => rx(f[2]).test(x.thing) && rx(f[3]).test(`${x.rel} ${x.of}`)) || l.bodies.some((b) => [...b.holds, ...b.wears, ...(b.wears.includes("crown") ? ["glasses"] : [])].some((h) => rx(f[2]).test(h)) && rx(f[3]).test(clean(`${b.who} ${b.name} ${b.on ?? ""} ${b.wears.includes("crown") ? "head" : ""} handle`))));
  if (kind === "world") return c.seen.looks.some((l) => l.t >= c.from(n) - 0.1 && l.t <= c.to(n) + 0.4 && l.world.some((w) => rx(f[2]).test(w)));
  if (kind === "crowd") return c.seen.looks.some((l) => l.t >= c.from(n) - 0.1 && l.t <= c.to(Number(f[2])) + 0.4 && l.world.includes("crowd"));
  return false;
}

/** which question of the story an answer belongs to: the reading, a part of it, or the second look */
const askedFor = (m: { content: string }[]) => (/^You check/.test(m[0].content) ? `look ${/^\d+/m.exec(m.at(-1)!.content)?.[0]}` : /The record is begun/.test(m.at(-1)!.content) ? `beside ${/only for sentences? (\d+)/.exec(m.at(-1)!.content)?.[1]}` : `read ${/ONLY for sentences? ([\d]+)/.exec(m.at(-1)!.content)?.[1] ?? 1}`);
/** a recording holds every answer by its question; one that was never asked for fails like a provider that is down */
const recorded = (file: string, m: { content: string }[]): string => { const all = JSON.parse(file) as Record<string, unknown>, a = all[askedFor(m)]; if (a === undefined) throw new Error(`not recorded: ${askedFor(m)}`); return typeof a === "string" ? a : JSON.stringify(a); };
async function one(id: string, style: string, mode: "recorded" | "live" | "none" | "halves") {
  const s = json<{ text: string; draft: SceneTimeline }>(`stories/${id}.json`), answer = mode === "recorded" ? (opt("--answers") ? fs.readFileSync(`${opt("--answers")}/${id}.json`, "utf8") : read(`answers/${id}.json`)) : "", draft = { ...s.draft, template: style } as SceneTimeline;
  const call = mode === "none" ? null : mode === "live" ? studioCall : async (role: string, o: { messages: { content: string }[] }) => { if (role !== "story") throw new Error("not recorded"); if (mode === "recorded") return recorded(answer, o.messages); /* (a long script is written in two halves that do not know each other's names) */ const from = Number(/ONLY for sentences (\d+)/.exec(o.messages.at(-1)!.content)?.[1] ?? 1); return JSON.stringify(json<{ beats: { s: number }[] }[]>("answers/halves.json").find((h) => h.beats[0].s === from)); };
  const warn = console.warn; console.warn = () => {}; const t0 = Date.now(), r = await runStudio(draft, call as never, { page: "check", source: s.text, freshness: memoryStore() } as never).finally(() => { console.warn = warn; }), t = r.timeline as SceneTimeline; if (opt("--save")) fs.writeFileSync(`${opt("--save")}/${id}-${style}-${mode}.json`, JSON.stringify(t));
  const tag = `${id} ${style} ${mode}`, rec = mode === "none" ? (t.story as Rec | undefined) ?? null : keptRecord(t); if (!r.ok || !rec) return void fail(`${tag}: no record in the reel`);
  // ── the words and the length
  const spoken = (x: SceneTimeline) => x.scenes.map((q) => q.voiceover.trim()).filter(Boolean).join(" ").replace(/\s+/g, " "); if (spoken(t) !== spoken(s.draft)) fail(`${tag}: the spoken words changed`);
  const inText = wordsOf(s.text).join(" "); for (const q of rec.sentences) if (!q.picture && !wordsOf(spoken(s.draft)).join(" ").includes(wordsOf(q.text).join(" ")) && !inText.includes(wordsOf(q.text).join(" "))) fail(`${tag}: sentence ${q.n} is not in the user's text`);
  const m = computeTimelineMeta(t, null), secs = m.sceneFrames.map((n) => n / m.fps), sec = secs.reduce((x, y) => x + y, 0); if (sec > MAX_REEL_SEC + 0.1) fail(`${tag}: ${sec.toFixed(1)} s is too long`);
  if (r.notes.some((n) => /safety changed/.test(n))) fail(`${tag}: somebody changed people or deeds after the compiler`);
  if (mode === "recorded" && r.sources.story !== "ai") fail(`${tag}: the recorded answer was not used`);
  // ── each contact on its word
  for (const [i, sh] of (t.staging?.shots ?? []).entries()) for (const c of sh.cues ?? []) if (!(c.t >= 0 && c.t <= 1)) fail(`${tag}: a cue of scene ${i + 1} is outside it`);
  // ── the picture against the record, and against the facts
  const told = play(rec), seen = measure(t), C = clockOf(t, rec), at = [0]; secs.forEach((x) => at.push(at[at.length - 1] + x)); const when = (k: number, s0: number) => { const q = C.at({ s: s0, k }); return at[q.scene] + q.u * secs[q.scene]; };
  const c: Case = { seen, rec, from: (k) => when(0, k), to: (k) => (k >= rec.sentences.length ? sec : Math.max(when(1, k), when(0, k) + 0.5)), scenes: (k) => [C.at({ s: k, k: 0 }).scene, C.at({ s: k, k: 1 }).scene] };
  const hard = compare(told, seen, t, rec).filter((f) => /^(?:C5|C8|C9|C12)$/.test(f.code)), list = facts[id], ok = list.filter((f) => holds(f, c)), share = ok.length / list.length;
  console.log(`${tag.padEnd(34)} facts ${ok.length}/${list.length}  hard ${hard.length}  ${sec.toFixed(1)} s, staged in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  if (args.includes("--facts")) for (const f of list) if (!ok.includes(f)) console.log(`    · not seen: ${JSON.stringify(f)}`);
  if (style === styles[0] && mode === "recorded") {
    // ── the voice comes later and speaks slower: every deed is on its word again
    let off = 0; (t.staging?.shots ?? []).forEach((sh: Shot, i: number) => { const sc = t.scenes[i], w = sc.voiceover.trim().split(/\s+/).filter(Boolean); if (!w.length || !sh.cues?.length) return; const slow = w.map((word, k) => ({ word, start: 0.4 + k * 0.61, end: 0.9 + k * 0.61 })), len = w.length * 0.61 + 1.2, out = warp(sh, { ...sc, words: slow } as never, len); for (const c of out.cues ?? []) if (c.word !== undefined && slow[c.word]) off = Math.max(off, Math.abs(c.t * len - Math.min(len * 0.995, slow[c.word].start + (c.dt ?? 0)))); });
    if (off > 0.12) fail(`${tag}: with a slower voice a deed is ${off.toFixed(2)} s off its word`);
    // ── an edited reel keeps its record: nobody is asked again, the words and the people stay
    const w2 = console.warn; console.warn = () => {}; const again = await runStudio(t, (async (role: string) => { if (role === "story") fail(`${tag}: an edited reel asks for its story again`); throw new Error("not recorded"); }) as never, { page: "check", reuse: true, freshness: memoryStore() } as never).finally(() => { console.warn = w2; }), t2 = again.timeline as SceneTimeline;
    if (!again.ok || spoken(t2) !== spoken(t) || JSON.stringify(keptRecord(t2)?.beats) !== JSON.stringify(rec.beats) || t2.scenes.length !== t.scenes.length) fail(`${tag}: a second run changes the words, the record or the scenes`);
    // ── one line changed: only that sentence is read again, and every other one stays as the customer saw it
    if (id === "en") {
      const at = rec.sentences.findIndex((q, k) => k > 1 && !q.picture && !q.says && q.from >= 0), q = rec.sentences[at], k0 = q.scene, words = t.scenes[k0].voiceover.trim().split(/\s+/), text = "She threw the painting down."; const said = [...words.slice(0, q.from), ...text.split(" "), ...words.slice(q.to + 1)].join(" "), changed = { ...t, staging: undefined, gen: undefined, scenes: t.scenes.map((x, i) => (i === k0 ? { ...x, voiceover: said, words: null, audioUrl: null, audioDurationSec: null } : x)) } as SceneTimeline;
      const who = rec.beats.flatMap((b) => b.deeds)[0].who, ask = async (t0: unknown, beats: (n: number) => object[]) => { const asked: string[] = [], w3 = console.warn; console.warn = () => {}; const out = await runStudio(t0 as SceneTimeline, (async (role: string, o: { messages: { content: string }[] }) => { if (role !== "story") throw new Error("not recorded"); const m = o.messages.at(-1)!.content; asked.push(m); return JSON.stringify({ beats: beats(Number(/ONLY for sentences? (\d+)/.exec(m)?.[1] ?? 0)) }); }) as never, { page: "check", reuse: true, freshness: memoryStore() } as never).finally(() => { console.warn = w3; }); return { t: out.timeline as SceneTimeline, rec: out.timeline.story as Rec, asked }; };
      const e = await ask(changed, (n) => [{ s: n, deeds: [{ who, do: "throw", word: "threw", end: "stand", key: true }] }]), fresh = e.rec.sentences.findIndex((x) => x.text.includes("threw the painting"));
      if (e.asked.length !== 1 || !/Write beats ONLY for sentence \d+:/.test(e.asked[0] ?? "")) fail(`${tag}: a changed line asks ${e.asked.length} times, or for more than itself`);
      if (fresh < 0 || !e.rec.beats[fresh].deeds.some((d) => d.do === "throw")) fail(`${tag}: the changed line is not in the record`);
      const old = (r: Rec, without: number) => r.sentences.flatMap((x, n) => (n === without ? [] : [`${x.text}|${r.beats[n].deeds.map((d) => `${d.who} ${d.do} ${d.to ?? ""}`).join(",")}`])); const a = old(rec, at), b = old(e.rec, fresh), lost = a.filter((x) => !b.includes(x)); if (lost.length) fail(`${tag}: a change of one line changed others: ${lost.slice(0, 2).join(" / ")}`);
      if (!spoken(e.t).includes(text)) fail(`${tag}: the changed words are not in the reel`);
      // the words stay and the customer wants something done differently
      const w4 = await ask({ ...t, staging: undefined, gen: undefined, story: { ...rec, ask: "she should dance at the end" } }, () => [{ s: rec.sentences.length, deeds: [{ who, do: "dance", word: rec.sentences.at(-1)!.text.split(" ")[0], end: "stand", key: true }] }]);
      if (w4.asked.length !== 1 || !w4.asked[0].includes("she should dance")) fail(`${tag}: a wish about the picture does not reach the record (${w4.asked.length} calls)`); if (!w4.rec.beats.at(-1)?.deeds.some((d) => d.do === "dance")) fail(`${tag}: the wish is not in the record`); if (JSON.stringify(w4.rec.beats.slice(0, -1)) !== JSON.stringify(rec.beats.slice(0, -1))) fail(`${tag}: a wish about one sentence changed others`); if ((w4.rec as { ask?: string }).ask) fail(`${tag}: a wish is stored as if it were still open`);
    }
  }
  if (mode === "none") return; if (share < 0.8) fail(`${tag}: only ${Math.round(share * 100)} % of the facts are in the picture`); for (const f of hard) fail(`${tag}: ${f.code} at ${f.t.toFixed(1)} s, ${f.why}`);
}

/** the compiler knows no story: no name of the five in it, and a pattern on the script's own words only where it is allowed */
function code() {
  const base = path.join(root, "src/lib/story"), files = (fs.readdirSync(base, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts")), names = new Set(ALL.flatMap((id) => (json<{ draft: SceneTimeline }>(`stories/${id}.json`).draft.characters ?? []).map((x) => x.id.toLowerCase())).filter((n) => n.length > 3 && !/^(?:coach|defender|father|mother|guard)$/.test(n)));
  for (const f of files) { const text = fs.readFileSync(path.join(base, f), "utf8"), code = text.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""); for (const n of names) if (new RegExp(`\\b${n}\\b`, "i").test(code) && !/^(?:rules|sentences|prompt)\.ts$/.test(f)) fail(`${f}: a name of a story, "${n}"`); if (/[\u0980-\u09ff]/.test(code.replace(/"ঠক!"/g, "")) && !/^(?:rules|sentences|prompt)\.ts$/.test(f)) fail(`${f}: reads the script's words`); }
  const menu = recipeLines(); installPacks(); if (recipeLines() !== menu) fail("a prompt depends on the stories before it: the packs' places are in its list");
  const lines = files.filter((f) => f.startsWith("stage")).reduce((n, f) => n + fs.readFileSync(path.join(base, f), "utf8").split("\n").length, 0); if (lines > 2500) fail(`story/stage has ${lines} lines`);
}

(async () => {
  code();
  // ── a reel from an idea has what happens in the shot text, not in the words; and without AI somebody who rides, rides
  if (!live && !only.length) {
    const t = SceneTimelineSchema.parse({ title: "x", template: "clay", characters: [{ id: "tara", name: "Tara", gender: "female" }, { id: "omar", name: "Omar" }], scenes: [["tara", "Hurry, the shop shuts at six!", "Evening street. Omar rides the bicycle and Tara sits behind him."], ["omar", "Almost there.", ""], ["tara", "Wait here for me.", "Tara gets off the bicycle."]].map(([speaker, voiceover, shot], i) => ({ id: `s${i}`, headline: "x", speaker, voiceover, shot })) }) as SceneTimeline;
    const ss = sentencesOf(t), rec = byRules(t, ss), end = (n: number, w: string) => rec.beats.slice(0, n).flatMap((b) => b.deeds).filter((d) => d.who === w).at(-1)?.end;
    if (!ss[0].seen || ss[1].seen) fail("the shot text of a spoken scene is not read"); if (!askFor(t, ss).includes("Tara gets off")) fail("the model is not told the shot text");
    if (end(1, "omar")?.pose !== "ride" || end(1, "tara")?.pose !== "ride" || end(1, "tara")?.of !== "bicycle") fail("without AI two on one bicycle do not ride it"); if (end(3, "tara")?.pose !== "stand" || end(3, "omar")?.pose !== "ride") fail("without AI nobody gets off a bicycle");
  }
  // ── answers that are late, cut off, empty or broken
  if (!live && !only.length) { const s = json<{ text: string; draft: SceneTimeline }>("stories/comedy.json"); const w = [console.warn, console.info]; console.warn = console.info = () => {}; try { await late(fail, s.draft, s.text, JSON.parse(String(json<Record<string, string>>("answers/comedy.json")["read 1"]))); } finally { [console.warn, console.info] = w; } }
  if (!live && !only.length) {
    // ── no words of the user's may be missing: whatever the reader leaves unsaid of a told text is a lost sentence
    const texts = path.join(root, "scripts/fixtures/story/open");
    for (const f of fs.readdirSync(texts)) { const { text } = JSON.parse(fs.readFileSync(path.join(texts, f), "utf8")) as { text: string }, r = readInput(text, "script"); if (r.unsaid.length) fail(`${f}: the narrator leaves out "${JSON.stringify(r.unsaid[0]).slice(0, 80)}"`); }
    // ── an explainer has nobody in it until the record casts one, who acts it: also when the model forgot, also without a model
    const x = SceneTimelineSchema.parse({ title: "x", template: "clay", characters: [], scenes: ["Your phone steals your sleep.", "Put the phone in a drawer. Read a book.", "Tomorrow you wake up early."].map((voiceover) => ({ voiceover, shot: "", speaker: null })) }) as SceneTimeline, xs = sentencesOf(x);
    for (const [name, r] of [["the rules", acted(byRules(x, xs), x, xs)], ["a model that forgot", acted({ v: 1, by: "ai", sentences: xs, places: [{ id: "room", what: "a room", in: true, has: [] }], cast: [], start: {}, things: {}, beats: xs.map((q) => ({ s: q.n, place: "room", deeds: [] })) }, x, xs)]] as [string, Rec][])
      for (const k of [0, 1, 2]) if (!r.beats.some((b) => xs[b.s - 1].scene === k && b.deeds.some((d) => r.cast.some((c) => c.id === d.who)))) fail(`an explainer by ${name}: nobody acts in scene ${k + 1}`);
    // ── a place that is a staircase holds one to climb, under a name of its own
    { const r = repair({ v: 1, by: "ai", sentences: [{ n: 1, text: "Ann climbed the steps.", from: 0, to: 22, scene: 0 }], places: [{ id: "steps", what: "stone steps", in: false, has: ["door"] }], cast: [{ id: "ann", what: "a woman" }], start: { ann: { pose: "stand" } }, things: {}, beats: [{ s: 1, place: "steps", deeds: [{ who: "ann", do: "climb", to: "steps", word: "climbed", end: { pose: "stand", rel: "on", of: "steps" }, key: true }] }] } as never).rec;
      if (!r.places[0].has.includes("steps") || r.places[0].id === "steps" || r.beats[0].place !== r.places[0].id || r.beats[0].deeds[0].to !== "steps") fail(`the steps of a place called steps are not built: ${JSON.stringify([r.places, r.beats])}`); }
    // ── a shortened word for one of the cast makes no second person
    { const r = repair({ v: 1, by: "ai", sentences: [{ n: 1, text: "Stop!", from: 0, to: 5, scene: 0, says: "referee" }], places: [{ id: "ring", what: "a ring", in: true, has: [] }], cast: [{ id: "ref", what: "a referee" }], start: { ref: { pose: "stand" } }, things: {}, beats: [{ s: 1, place: "ring", deeds: [{ who: "ref", do: "point", word: "Stop", end: { pose: "stand" }, key: true }] }] } as never).rec;
      if (r.cast.length !== 1 || r.cast[0].id !== "referee" || r.beats[0].deeds.some((d) => d.who !== "referee")) fail(`one referee became two people: ${JSON.stringify(r.cast)}`); }
    // ── and no card with a word or a number stands before whoever acts, while a chart stays
    { const board = (kind: string) => ({ kind, title: "x", value: 3, unit: "", items: [], points: [] }), cards = SceneTimelineSchema.parse({ ...x, scenes: x.scenes.map((q, k) => ({ ...q, visual: board(["number", "text", "bars"][k]) })) }) as SceneTimeline;
      const told = await tellStory((async () => JSON.stringify({ places: [{ id: "room", what: "a room", in: true, has: ["bed"] }], cast: [{ id: "me", what: "somebody" }], start: { me: "stand" }, things: {}, beats: xs.map((q) => ({ s: q.n, place: "room", deeds: [{ who: "me", do: "look", word: q.text.split(" ")[0], end: "stand", key: true }] })) })) as never, cards, undefined, null, Date.now() + 60_000);
      if (told.timeline.scenes[0].visual || told.timeline.scenes[1].visual) fail("a card hides whoever acts the explainer"); if (cards.scenes[2].visual && !told.timeline.scenes[2].visual) fail("a chart of the explainer is gone"); }
    // ── how everybody is when a sentence is over: the answer's "now" is what the record plays, also for those who do nothing; the second look corrects it
    { const q = ["Ann came in and Bo sat under the table with a drum.", "She laughed.", "Then she was alone."].map((text, i) => ({ n: i + 1, text, from: 0, to: 9, scene: i })), raw = { places: [{ id: "hall", what: "a hall", in: true, has: ["table", "bench"] }], cast: [{ id: "ann", what: "a woman" }, { id: "bo", what: "a boy" }], start: { ann: "gone; hat on head", bo: "sit under table; drum" }, things: { hat: "on ann head", drum: "in bo hands" },
        beats: [{ s: 1, place: "hall", deeds: [{ who: "ann", do: "come", word: "came" }], now: { ann: "stand beside table; hat on head", bo: "sit under table; drum" } }, { s: 2, place: "hall", deeds: [{ who: "ann", do: "laugh", word: "laughed" }], now: { ann: "stand beside table; hat on head", bo: "sit under table; no drum" } }, { s: 3, place: "hall", deeds: [], now: { ann: "stand", bo: "gone" } }] };
      const kept: Said = {}, m = mend(raw, q, "2 | bo | sit on bench; drum\nnone\n9 | bo | gone"), r = repair(recordNow(m.o, q, [], kept)!, [], {}).rec; align(r, kept); const p = play(r), is = (w: string, n: number) => { const i = nowOf(p.is[w], { s: n, k: 0.999 }); return `${i?.pose} ${i?.of ?? ""}`.trim(); };
      if (m.n !== 1 || is("bo", 1) !== "sit table" || is("bo", 2) !== "sit bench" || is("bo", 3) !== "gone" || is("ann", 1) !== "stand table") fail(`what is said of everybody is not what is played: ${["bo", "ann"].map((w) => [1, 2, 3].map((n) => is(w, n)).join(", ")).join(" | ")}`);
      if (Object.keys(r.things).some((x) => /no|none/.test(x)) || !p.holds.some((h) => h.v.thing === "hat" && h.v.who === "ann")) fail(`the things of the record: ${JSON.stringify(r.things)}`);
      // (a thing whose only resting place is taken back is no crash)
      play({ ...r, things: { ...r.things, cup: "on table" }, beats: [{ ...r.beats[0], deeds: [{ who: "ann", do: "take", to: "cup", word: "Ann" }] }, ...r.beats.slice(1)] }); }
    // ── an animal stays in its place when the story goes on; one that is led, ridden, before the cart or following goes along
    { const q = ["Ann looked at a crocodile in the river.", "A dog followed her and Ann led a goat.", "Two oxen pulled the cart and Bo drove it.", "They came to the market."].map((text, i) => ({ n: i + 1, text, from: 0, to: 9, scene: i })), now = { ann: "stand", bo: "ride on cart", crocodile: "lie", dog: "stand", goat: "stand", oxen: "stand" };
      const raw = { places: [{ id: "river", what: "a river", in: false, has: [] }, { id: "market", what: "a market", in: false, has: ["cart"] }], cast: [{ id: "ann", what: "a woman" }, { id: "bo", what: "a man" }, { id: "crocodile", what: "a crocodile" }, { id: "dog", what: "a brown dog" }, { id: "goat", what: "a goat" }, { id: "oxen", what: "two oxen", n: 2 }], start: { ann: "stand", bo: "ride on cart", crocodile: "lie", dog: "stand", goat: "stand", oxen: "stand" }, things: { cart: "on ground" },
        beats: [{ s: 1, place: "river", deeds: [{ who: "ann", do: "look", to: "crocodile", word: "looked" }], now }, { s: 2, place: "river", deeds: [{ who: "dog", do: "follow", to: "ann", word: "followed" }, { who: "ann", do: "pull", to: "goat", word: "led" }], now }, { s: 3, place: "river", deeds: [{ who: "oxen", do: "pull", to: "cart", word: "pulled" }, { who: "bo", do: "drive", to: "cart", word: "drove" }], now }, { s: 4, place: "market", deeds: [{ who: "ann", do: "come", word: "came" }], now }] };
      const kept: Said = {}, r = repair(recordNow(raw, q, [], kept)!, [], {}).rec; align(r, kept); const p = play(r), there = r.cast.map((c) => c.id).filter((w) => { const i = nowOf(p.is[w], { s: 4, k: 0.999 }); return i && i.pose !== "gone" && i.place === "market"; }).sort().join(", ");
      if (there !== "ann, bo, dog, goat, oxen") fail(`in the new place are ${there}: the crocodile stays behind; the dog, the led goat and the oxen before the cart go along`); }
    // ── what the story has not come to yet is not there either, unless somebody hears it, sees it, or "it" was spoken of last
    { const who = (texts: string[], deeds: object[][]) => { const q = texts.map((text, i) => ({ n: i + 1, text, from: 0, to: 9, scene: i })), now = { rafi: "stand", elephant: "stand" }, raw = { places: [{ id: "hill", what: "a hill", in: false, has: [] }, { id: "forest", what: "a forest", in: false, has: [] }], cast: [{ id: "rafi", what: "a boy" }, { id: "elephant", what: "an elephant" }], start: { rafi: "stand", elephant: "gone" }, things: {}, beats: texts.map((_, i) => ({ s: i + 1, place: i ? "forest" : "hill", deeds: deeds[i], now })) };
        const kept: Said = {}, r = repair(recordNow(raw, q, [], kept)!, [], {}).rec; align(r, kept); const p = play(r); return texts.map((_, i) => { const x = nowOf(p.is.elephant, { s: i + 1, k: 0.999 }); return x && x.pose !== "gone" ? "there" : "away"; }).join(" "); }, look = { who: "rafi", do: "look", word: "Rafi" };
      for (const [name, texts, deeds, want] of [["not yet told of", ["Rafi looked round.", "Rafi rested."], [[look], [look]], "away away"], ["heard", ["Rafi looked round.", "Rafi heard it roar."], [[look], [{ ...look, to: "elephant" }]], "away there"], ["in Bangla", ["রাফি তাকাল।", "হাতিটা রাফির কাছে।"], [[{ ...look, word: "রাফি" }], [{ ...look, word: "রাফির" }]], "away there"], ["meant by it", ["An elephant came to Rafi.", "Rafi was afraid of it."], [[{ who: "elephant", do: "come", word: "came" }], [look]], "there there"]] as [string, string[], object[][], string][]) { const is = who(texts, deeds); if (is !== want) fail(`an elephant ${name} is ${is}, not ${want}`); } }
    // ── a short answer without "cast" and without a place: whoever acts is there, as the woman or man they are, where such a thing is done
    { const one = (text: string, characters: object[], deeds: object[]) => tellStory((async () => JSON.stringify({ beats: [{ s: 1, deeds }] })) as never, SceneTimelineSchema.parse({ title: "x", template: "clay", characters, scenes: [{ voiceover: text, shot: "", speaker: null }] }) as SceneTimeline, text, null, Infinity);
      const a = await one("Tariq peels an onion.", [{ id: "tariq", name: "Tariq" }], [{ who: "tariq", do: "cut", to: "onion", with: "knife", word: "peels" }]); if (!a.rec.cast.some((c) => c.id === "tariq") || a.rec.places[0].id !== "kitchen") fail(`a short record without cast or place: ${JSON.stringify([a.rec.cast, a.rec.places])}`);
      const b = await one("Tariq met Selina. She waved.", [{ id: "tariq", name: "Tariq" }], [{ who: "selina", do: "wave", word: "met" }]), w = b.timeline.characters.find((c) => c.id === "selina"); if (w?.gender !== "female") fail(`somebody only the record knows is ${w?.gender ?? "not there"}`); }
    // ── a long story is written in parts: what the later part calls otherwise is the same class and the same place, not a second one
    { const long = Array.from({ length: 16 }, (_, k) => `Zed sees number ${k + 1}.`), t = SceneTimelineSchema.parse({ title: "x", template: "clay", characters: [{ id: "zed", name: "Zed" }], scenes: long.map((voiceover) => ({ voiceover, shot: "", speaker: null })) }) as SceneTimeline;
      const ask = async (_: string, o: { messages: { content: string }[] }) => { const m = /ONLY for sentences (\d+) to (\d+)/.exec(o.messages[1].content); if (!m) return "none"; const late = +m[1] > 1, mob = late ? "classmates" : "children"; return JSON.stringify({ places: [{ id: late ? "class-room" : "classroom", what: "a school classroom", in: true, has: ["desk"] }], cast: [{ id: "zed", what: "a boy" }, { id: mob, what: "the pupils of the class", n: 20 }], start: { zed: "stand", [mob]: "sit" }, things: {}, beats: Array.from({ length: +m[2] - +m[1] + 1 }, (_, k) => ({ s: +m[1] + k, place: late ? "class-room" : "classroom", deeds: [{ who: "zed", do: "look", word: "sees" }], now: { zed: "stand", [mob]: "sit on desk" } })) }); };
      const { rec } = await tellStory(ask as never, t, long.join(" "), null, Infinity); if (rec.places.length !== 1 || rec.cast.filter((c) => (c.n ?? 1) > 1).length !== 1 || rec.beats.length !== 16) fail(`a story in parts has ${rec.places.length} places and ${rec.cast.map((c) => c.id).join(", ")}`); }
    // ── a text typed without a stop is told in its clauses, every word once
    { const run = "রানা দোকানে গিয়া চাচারে ডাক দিলো চাচা ঘুম থেইকা উইঠা লাঠি হাতে দৌড়াইয়া আইলো আর রানা কলা নিয়া পালাইয়া গেলো", z = SceneTimelineSchema.parse({ title: "x", template: "clay", characters: [], scenes: [{ voiceover: run, shot: "", speaker: null }] }) as SceneTimeline, cut = sentencesOf(z);
      if (cut.length < 3 || cut.map((c) => c.text).join(" ") !== run) fail(`a text without stops: ${cut.map((c) => c.text).join(" / ")}`); }
    // ── without AI: who does it and whom it is done to, a thing that falls by itself, a root inside another word
    const y = SceneTimelineSchema.parse({ title: "x", template: "clay", characters: [{ id: "ruth", name: "Ruth", gender: "female" }, { id: "sam", name: "Sam" }], scenes: ["Sam climbed the wall, lifted Ruth off the ground and laughed.", "Her hat fell into the river.", "They wash their hands with সাবান."].map((voiceover) => ({ voiceover, shot: "", speaker: null })) }) as SceneTimeline, yr = byRules(y, sentencesOf(y)), did = yr.beats.map((b) => b.deeds.map((d) => `${d.who} ${d.do} ${d.to ?? ""}`.trim()));
    if (!did[0].includes("sam lift ruth") || did[0].some((d) => d.startsWith("ruth"))) fail(`without AI the one who is lifted lifts: ${did[0].join(", ")}`);
    if (yr.beats[1].deeds.find((d) => d.who === "hat")?.end?.of !== "water") fail(`without AI a hat does not fall into the river: ${did[1].join(", ")}`); if (yr.beats[2].world?.length) fail("a word inside a word is weather");
  }
  for (const id of stories) { if (live) { await one(id, styles[0], "live"); continue; } for (const st of styles) await one(id, st, "recorded"); await one(id, styles[0], "none"); if (id === "en" && !opt("--answers")) await one(id, styles[0], "halves"); }
  console.log(bad ? `\n${bad} faults` : "\nall good"); process.exit(bad ? 1 : 0);
})();
