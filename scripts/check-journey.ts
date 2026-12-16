/**
 * The journey's safety nets: a hand-edited script is repaired and cannot set its own audio, and a
 * first draft falls back to the offline writer when the AI writer fails.  Run: npm run check:journey
 */
import { checkEdit, review } from "../src/lib/director";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { SceneTimelineSchema } from "../src/remotion/schema";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };

// ── a saved edit ──
const base = SceneTimelineSchema.parse({ ...SAMPLE_TIMELINES.flatCartoon, writer: "ai" });
const stored = { ...base, scenes: base.scenes.map((s, i) => ({ ...s, audioUrl: i === 0 ? "https://store/a.mp3" : null, audioDurationSec: i === 0 ? 2 : null })) };
const edited = structuredClone(stored);
edited.writer = "offline";
edited.scenes[1].audioUrl = "https://evil.example/x.mp3";
edited.scenes[2].speaker = "nobody-here";
edited.scenes[2].cast = [];
edited.scenes[3].voiceover = "আমার কাছে 500 টাকা আছে।";
const r = checkEdit(stored, edited);
ok(r.ok, "edit accepted");
if (r.ok) {
  const t = r.timeline;
  ok(t.scenes[0].audioUrl === "https://store/a.mp3", "unchanged line keeps its stored audio");
  ok(t.scenes[1].audioUrl === null, "audio URL sent by the client is ignored");
  ok(t.writer === "ai", "client cannot change who wrote the draft");
  const ids = t.characters.map((c) => c.id);
  ok(ids.includes(t.scenes[2].speaker) && t.scenes[2].cast.some((c) => c.who === t.scenes[2].speaker), "unknown speaker designed and put on screen (Bouncy: every line is spoken on screen)");
  ok(!/[0-9]/.test(t.scenes[3].voiceover), `edited line says numbers as words: ${t.scenes[3].voiceover}`);
}
const bad = checkEdit(stored, { ...edited, template: "clayPop" as never });
ok(!bad.ok, "a style that is not on offer is refused");
console.log("review of the sample:", review(base).issues);

// ── the open grammar: a story's own ghost, voice and sound survive repair and reach every engine ──
{
  const { repair } = await import("../src/lib/director/repair");
  const { voiceBrief } = await import("../src/lib/voice/casting");
  const { synthCue } = await import("../src/lib/sound/synth");
  const { checkIdea } = await import("../src/lib/guard");
  const fs = await import("node:fs");
  const ghost = SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(new URL("./fixtures/ghost-story.json", import.meta.url), "utf8")));
  const fixed = repair(ghost).timeline;
  ok(fixed.scenes[1].speaker === "bride-ghost", "a speaking ghost keeps its line through repair");
  ok((fixed.things ?? []).length === 5, "designed things survive repair");
  const vb = voiceBrief(fixed, fixed.scenes[1]);
  ok(vb.gender === "female" && /whisper/.test(vb.design) && /pause/.test(vb.style), `the ghost speaks in its designed voice with the line's delivery (${vb.gender}: ${vb.style.slice(0, 50)}…)`);
  const narr = voiceBrief(fixed, fixed.scenes[0]);
  ok(narr.key.startsWith("narr|"), "a narrated stickman line goes to the narrator");
  const broken = repair(SceneTimelineSchema.parse({ ...ghost, things: [{ id: "bride-ghost", what: "x", parts: [] }] })).timeline;
  ok((broken.things?.[0]?.parts.length ?? 0) >= 3, "a design with no parts gets a simple body");
  const cue = SceneCueOk();
  ok(cue, "a designed sound synthesises to audio");
  function SceneCueOk() { const s = synthCue({ name: "thunder", volume: 0.7, layers: [{ source: "noise", filter: "lowpass", cutoff: 180, attack: 0.05, decay: 2, from: 220, to: 220, wobble: 0, depth: 0, repeat: 1, gap: 0.3, volume: 0.9, delay: 0 }] }); return s.length > 20000 && s.some((v) => Math.abs(v) > 0.3); }
  ok(!checkIdea("asdf qwer zxcv").ok && checkIdea("ভূতের গল্প চাই").ok && checkIdea("ekta bhuter golpo").ok, "the guard stops key-mashing and lets Bangla and Banglish through");
}

// ── an explainer with data and no people: one narrator, visuals in every style, figures checked ──
{
  const fs = await import("node:fs");
  const { repair } = await import("../src/lib/director/repair");
  const { direct } = await import("../src/lib/director/direct");
  const { voiceBrief } = await import("../src/lib/voice/casting");
  const raw = JSON.parse(fs.readFileSync(new URL("./fixtures/padma-explainer.json", import.meta.url), "utf8"));
  for (const t of ["stickman", "toonWorld", "flatCartoon"] as const) {
    const out = direct(repair(SceneTimelineSchema.parse({ ...raw, template: t })).timeline);
    ok(out.scenes.every((sc) => !sc.cast.length && sc.visual), `${t}: an explainer keeps nobody on screen and a visual in every scene`);
    ok(out.scenes.every((sc) => voiceBrief(out, sc).key.startsWith("narr|")), `${t}: one narrator says every line`);
  }
  const fixed = repair(SceneTimelineSchema.parse(raw)).timeline;
  ok(fixed.scenes[2].visual?.approx === true && fixed.scenes[0].visual?.approx === false, "figures the facts do not vouch for are marked approximate; vouched ones are not");
  const data = direct(repair(SceneTimelineSchema.parse({ ...raw, template: "3DDataExplainer" })).timeline);
  ok(Boolean(data.scenes[0].kpi) && data.scenes[2].data.length === 4 && Boolean(data.scenes[3].compare), "the data styles get the visual in their own fields");
}

// ── the two AI calls, against a stand-in model: the report reaches the writer, the designs reach the script ──
{
  const http = await import("node:http");
  const fs = await import("node:fs");
  const ghost = JSON.parse(fs.readFileSync(new URL("./fixtures/ghost-story.json", import.meta.url), "utf8"));
  const analysisReply = {
    usable: true, question: "", title: "বটতলার বউ",
    production: { understood: "a scary village ghost story", input: "idea", keepWords: false, genre: ["horror"], tone: "creepy, slow", logline: "A boy meets a bride ghost under the banyan.", beats: ["night walk", "the ghost appears"], look: "moonlit blues", narrator: { gender: "male", voice: "a deep, slow storyteller, hushed" }, cast: [{ id: "rafi", role: "the boy", delivery: "nervous, quick" }] },
    theme: { primary: "#1d1b1a", secondary: "#b0302a", accent: "#ffb23c", background: "#0b0d1a" },
    characters: ghost.characters,
    things: ghost.things,
    sets: [{ name: "banyan at night", kind: "village", time: "night", build: ghost.scenes[0].place.build }],
    sounds: [{ name: "thunder", layers: [{ source: "noise", filter: "lowpass", cutoff: 180, attack: 0.05, decay: 2.4, volume: 0.9 }] }],
  };
  const writerReply = {
    title: "বটতলার বউ", theme: analysisReply.theme,
    scenes: [
      { headline: "রাত বারোটা", voiceover: "রাত বারোটা, রাফি লণ্ঠন হাতে বটতলা দিয়ে ফিরছিল।", speaker: "rafi", narrated: true, set: "banyan at night", delivery: "hushed, slow", cast: [{ who: "rafi", mood: "worried", pose: "hold" }], props: [{ id: "l", thing: "lantern", at: "hand:rafi" }], sounds: [{ name: "thunder", at: 0.6 }] },
      { headline: "সাদা শাড়ি", voiceover: "আমাকে… চিনতে পারছ?", speaker: "bride-ghost", set: "banyan at night", delivery: "a cold whisper, long pause", cast: [{ who: "rafi", mood: "scared", pose: "scared" }], props: [{ id: "g", thing: "bride-ghost", at: "right" }] },
      { headline: "দৌড়!", voiceover: "রাফি এক দৌড়ে বাড়ি!", speaker: "rafi", narrated: true, set: "banyan at night", delivery: "fast, breathless", cast: [{ who: "rafi", mood: "scared", pose: "scared" }], actions: [{ who: "rafi", do: "run-to", to: "left" }] },
      { headline: "পরদিন সকালে", voiceover: "পরদিন সে জানল, বটতলায় কেউ থাকে না।", speaker: "rafi", narrated: true, set: "banyan at night", delivery: "calm, a twist at the end", cast: [{ who: "rafi", mood: "think", pose: "think" }] },
    ],
  };
  // the script doctor's answer: a new last line (kept), and a new middle line (not its to change: left out)
  const doctorReply = { scores: { hook: 4, escalation: 4, specificity: 4, dialogue: 4, punchline: 2, loop: 3, length: 5 }, fixes: [{ scene: 4, voiceover: "পরদিন সে জানল… বটতলায় কেউ থাকে না। কোনোদিনই না।", headline: "কেউ থাকে না" }, { scene: 2, voiceover: "তুমি কে?", headline: "কে?" }] };
  const seen: { analysis?: string; writerPrompt?: string; writerSchema?: string; doctor?: string } = {};
  const server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      const j = JSON.parse(body);
      const isAnalysis = j.response_format?.json_schema?.name === "production_report";
      const isDoctor = j.response_format?.json_schema?.name === "script_doctor";
      if (isAnalysis) seen.analysis = j.messages[0].content;
      else if (isDoctor) seen.doctor = `${j.messages[0].content}\n${j.messages[1].content}`;
      else { seen.writerPrompt = j.messages[0].content; seen.writerSchema = JSON.stringify(j.response_format?.json_schema?.schema ?? {}); }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "x", object: "chat.completion", created: 0, model: "stand-in", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(isAnalysis ? analysisReply : isDoctor ? doctorReply : writerReply) } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as { port: number }).port;
  process.env.SCRIPT_DOCTOR = "on"; // the doctor is opt-in; this check covers it
  process.env.LLM_API_KEY = "stand-in";
  process.env.LLM_BASE_URL = `http://127.0.0.1:${port}/`;
  const { analyzeRequest, generateTimeline } = await import("../src/lib/llm");
  const input = { topic: "একটা ভূতের গল্প", template: "stickman" as const, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: 30 };
  const { analysis } = await analyzeRequest(input);
  ok(analysis.things.length === 5 && analysis.sets.length === 1, "the analysis report parses: cast, things, sets, sounds");
  ok(/THINGS\. Anything the story needs/.test(seen.analysis ?? ""), "the analysis prompt explains the drawing grammar");
  const { timeline, source } = await generateTimeline({ ...input, analysis });
  ok(source === "llm" && timeline.writer === "ai", "the writer wrote from the report");
  ok(/PRODUCTION REPORT/.test(seen.writerPrompt ?? "") && /banyan at night/.test(seen.writerSchema ?? ""), "the writer is given the report and the set names");
  ok(timeline.production?.genre.includes("horror") === true, "the report rides along hidden in the timeline");
  ok(timeline.scenes.every((sc) => sc.place?.build?.items.length), "set names became built places");
  ok(timeline.scenes[1].speaker === "bride-ghost" && timeline.scenes[1].props.some((p) => p.thing === "bride-ghost"), "the ghost speaks its line on screen");
  ok((timeline.scenes[0].sounds?.[0]?.layers.length ?? 0) > 0, "a cued sound got its recipe");
  ok(timeline.characters.length === 1 && timeline.characters[0].id === "rafi", "the designed cast is used as designed");
  ok(/WRITERS' ROOM/.test(seen.analysis ?? "") && /COMIC ENGINE/.test(seen.writerPrompt ?? ""), "the analysis develops the idea and the writer is given the craft");
  ok(/DRAFT:/.test(seen.doctor ?? "") && /কোনোদিনই না/.test(timeline.scenes[3].voiceover) && timeline.scenes[3].narrated === true, "the script doctor's new last line is used, same speaker");
  ok(timeline.scenes[1].voiceover === "আমাকে… চিনতে পারছ?" && timeline.scenes.length === 4, "the doctor cannot change a middle line or the scene count");

  // the doctor's answer is checked in code: anything out of shape keeps the draft
  const { applyDoctor } = await import("../src/lib/director/doctor");
  const draft = writerReply.scenes as unknown as Record<string, unknown>[];
  const lim = { maxWords: 18, language: "bn" as const };
  ok(applyDoctor(draft, { scores: {}, fixes: [{ scene: 4, voiceover: "এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চোদ্দ পনেরো ষোলো" }] }, lim) === null, "a doctor line longer than allowed keeps the draft");
  ok(applyDoctor(draft, { scores: {}, fixes: [{ scene: 9, voiceover: "নতুন লাইন" }] }, lim) === null && applyDoctor(draft, { fixes: "none" }, lim) === null, "a scene that does not exist or a wrong shape keeps the draft");
  ok(applyDoctor(draft, { scores: {}, fixes: [{ scene: 4, voiceover: "রাফি: আমি আর যাব না!" }] }, lim) === null && applyDoctor(draft, { scores: {}, fixes: [{ scene: 1, voiceover: "It was midnight." }] }, lim) === null, "a speaker label or the wrong language keeps the draft");
  ok(applyDoctor(draft, { scores: {}, fixes: [] }, lim)?.changed.length === 0, "a good draft is left untouched");

  // a pasted script: the analysis keeps its words, the writer is told to lay it out, the doctor is not called
  const pasted = "বস: কাল ছুটি নাই।\nরাফি: স্যার, কাল তো শুক্রবার!\nবস: তাই তো অফিস ফাঁকা, কাজ ভালো হবে।";
  seen.doctor = undefined;
  analysisReply.production.keepWords = true; analysisReply.production.input = "script";
  writerReply.scenes = [
    { headline: "ছুটি নাই", voiceover: "কাল ছুটি নাই।", speaker: "rafi", narrated: false, set: "banyan at night", delivery: "flat", cast: [{ who: "rafi", mood: "angry", pose: "idle" }] },
    { headline: "শুক্রবার", voiceover: "স্যার, কাল তো শুক্রবার!", speaker: "rafi", narrated: false, set: "banyan at night", delivery: "shocked", cast: [{ who: "rafi", mood: "shock", pose: "idle" }] },
    { headline: "অফিস ফাঁকা", voiceover: "তাই তো অফিস ফাঁকা, কাজ ভালো হবে।", speaker: "rafi", narrated: false, set: "banyan at night", delivery: "smug", cast: [{ who: "rafi", mood: "sly", pose: "idle" }] },
    { headline: "শেষ", voiceover: "কাজ ভালো হবে।", speaker: "rafi", narrated: false, set: "banyan at night", delivery: "smug", cast: [{ who: "rafi", mood: "sly", pose: "idle" }] },
  ] as never;
  const kept = await generateTimeline({ ...input, topic: pasted, analysis: (await analyzeRequest({ ...input, topic: pasted })).analysis });
  const { keptShare } = await import("../src/lib/llm");
  ok(/THE USER WROTE THIS SCRIPT/.test(seen.writerPrompt ?? "") && !/COMIC ENGINE/.test(seen.writerPrompt ?? ""), "a pasted script: the writer gets the lay-out rules, not the craft");
  ok(seen.doctor === undefined && keptShare(kept.timeline, pasted) === 1, "a pasted script is never punched up: its words are the user's");
  // the words are put back in code: each labelled line is a scene, word for word, said by its own speaker
  ok(kept.timeline.scenes.length === 3 && kept.timeline.scenes.map((sc) => sc.voiceover).join("|") === "কাল ছুটি নাই।|স্যার, কাল তো শুক্রবার!|তাই তো অফিস ফাঁকা, কাজ ভালো হবে।", "a pasted labelled script is kept word for word, one scene per line");
  ok(kept.timeline.scenes[0].speaker === kept.timeline.scenes[2].speaker && kept.timeline.scenes[0].speaker !== kept.timeline.scenes[1].speaker && kept.timeline.scenes.every((sc) => sc.narrated === false), "its speaker labels become the scenes' speakers and are never spoken");
  ok(kept.timeline.production?.input === "script" && kept.timeline.production.keepWords === true, "code recognises the labelled script whatever the analysis answered");

  // the length budget: a 15-second reel is three or four scenes and at most 31 words, whatever the writer returns
  analysisReply.production.keepWords = false; analysisReply.production.input = "idea";
  const seven = ["রাফি সেই রাতে একা বটতলা দিয়ে ফিরছিল।", "হঠাৎ পেছনে কে যেন তার নাম ধরে ডাকল।", "সে ঘুরে দেখল সাদা শাড়ি পরা একজন।", "মেয়েটা বলল সে পথ হারিয়ে ফেলেছে।", "রাফি তাকে বাড়ি পৌঁছে দিতে রাজি হলো।", "বাড়ির সামনে এসে মেয়েটা হাওয়ায় মিলিয়ে গেল।", "পরদিন সে জানল, বাড়িটা বিশ বছর ধরে খালি।"];
  writerReply.scenes = seven.map((voiceover, i) => ({ headline: `দৃশ্য ${i + 1}`, voiceover, speaker: "", narrated: true, spare: i === 3, set: "banyan at night", delivery: "slow", cast: [{ who: "rafi", mood: "scared", pose: "idle" }] })) as never;
  const short = await generateTimeline({ ...input, targetSeconds: 15, analysis: (await analyzeRequest({ ...input, targetSeconds: 15 })).analysis });
  const { countWords: cw } = await import("../src/lib/director/plan");
  const shortWords = short.timeline.scenes.reduce((n, sc) => n + cw(sc.voiceover), 0);
  ok(short.timeline.scenes.length <= 4 && short.timeline.scenes.length >= 3 && shortWords <= 31, `a 15-second budget yields at most 4 scenes and 31 words (${short.timeline.scenes.length} scenes, ${shortWords} words)`);
  ok(short.timeline.scenes[0].voiceover === seven[0] && short.timeline.scenes.at(-1)!.voiceover === seven[6] && short.timeline.scenes.at(-2)!.voiceover === seven[5], "cutting to length keeps the first scene and the last two (the set-up and the payoff)");
  ok(/LENGTH BUDGET for 15 seconds/.test(seen.writerPrompt ?? "") && /LENGTH BUDGET for 15 seconds/.test(seen.analysis ?? "") && /"maxItems":4/.test(seen.writerSchema ?? ""), "the analysis and the writer are both given the budget of the chosen length");
  ok(short.timeline.scenes.every((sc) => sc.narrated === true), "narrated scenes stay the narrator's");
  server.close();
  delete process.env.LLM_API_KEY;

  // ── the plan's code: budgets by length, and reading what was pasted ──
  const plan = await import("../src/lib/director/plan");
  const b15 = plan.lengthBudget(15), b30 = plan.lengthBudget(30), b60 = plan.lengthBudget(60);
  ok(b15.scenes.join() === "3,3,4" && b15.words === 31 && b15.speakers === 2 && b15.events === 2, `15 s budget: 3-4 scenes, 31 words, 2 voices, 2 events (${JSON.stringify(b15)})`);
  ok(b30.scenes.join() === "5,6,7" && b30.words === 62 && b30.speakers === 3 && b30.events === 4, "30 s budget: 5-7 scenes, 62 words, 3 voices, 4 events");
  ok(b60.scenes.join() === "7,8,8" && b60.words === 128 && b60.speakers === 4 && b60.events === 6, "60 s budget: 7-8 scenes, 128 words, 4 voices, 6 events");
  ok([b15, b30, b60].every((b) => b.words / plan.SPOKEN_WPS + 0.5 * b.scenes[1] <= b.seconds + 0.01), "a script at its word ceiling runs no longer than the chosen length, breaths included");
  const six = ["বর্ণনাকারী: রাত বারোটা। মেসের সবাই ঘুমে, শুধু রাফি জেগে।", "রাফি: দোস্ত, ওঠ! ফ্রিজে আমার বিরিয়ানিটা নাই!", "সজীব (ঘুম চোখে): আমি খাইনি। আমি তো ডায়েটে আছি।", "রাফি: তাহলে তোর দাড়িতে এই ভাত কীসের?", "সজীব: ওটা… ডায়েটের ভাত। ক্যালরি ছাড়া।", "রাফি: ঠিক আছে। কাল থেকে তোর ডায়েটের বিলও তুই দিবি।"].join("\n");
  const read = plan.readPasted(six);
  ok(read.kind === "script" && read.lines.length === 6 && read.lines[0].narration && read.lines[2].label === "সজীব" && read.lines[2].text === "আমি খাইনি। আমি তো ডায়েটে আছি।", "a script with speaker labels is detected: labels, a narrator line and a bracketed direction are not spoken");
  const football = "A group of collegue always plays football together but one collgeue never plays, but in a company picnic there was a game where they have to shoot football and strike some coke cans. The collegues who played regularly did not win. There should be at least 5-6 characters here.";
  ok(plan.readPasted(football).kind === "prose" && plan.readPasted(football).brief && plan.readPasted("বাজারে দরদাম").kind === "prose", "a detailed idea in the third person is an outline to be written, not a script");
  ok(plan.readPasted("Scene 1: অফিস\nবস: কাল ছুটি নাই।\nScene 2: ক্যান্টিন\nরাফি: স্যার, কাল তো শুক্রবার!").lines.length === 2, "scene headings are read as headings, not lines");
  const fit30 = plan.layoutPasted(read, b30), fit15 = plan.layoutPasted(read, b15, [1, 5]);
  ok(fit30.units.length === 6 && !fit30.dropped.length && fit30.fits, "the six-line script fits 30 seconds whole");
  ok(fit15.fits && fit15.dropped.length === 2 && fit15.units.at(-1)!.text === read.lines[5].text && fit15.units.every((u) => read.lines.some((l) => l.text === u.text)), "at 15 seconds whole lines are left out (the ones the analysis named), never the last, and no word is changed");
  const note = plan.lengthNote(six, { scenes: fit15.units.map((u) => ({ voiceover: u.text })), production: { input: "script", keepWords: true } });
  ok(Boolean(note && /2 lines were left out/.test(note) && note.includes("ক্যালরি ছাড়া")) && plan.lengthNote(six, { scenes: fit30.units.map((u) => ({ voiceover: u.text })), production: { input: "script", keepWords: true } }) === null, "the user is told exactly which lines were left out, and nothing when all are there");
  const { settlePlan, offlineAnalysis: off } = await import("../src/lib/director/analysis");
  const settled = settlePlan({ ...off("x y", 30, "flatCartoon"), room: { ...off("x y").room, events: ["a", "b", "c", "d", "e", "f"] }, plan: { ...off("x y").plan, mode: "dialogue-sketch" } }, "এক গ্রামের ছয়টা ঘটনা", 30, "flatCartoon");
  ok(settled.plan.mode === "narrated-story" && settled.plan.narrator && settled.plan.show.length === 4 && settled.plan.tell.length === 2 && Boolean(settled.production.narrator), "more events than the length can show: a narrator tells it, four are shown and two are told, none is lost");
  ok(off(six, 15, "flatCartoon").plan.mode === "pasted-script" && off("চা কেন ঘুম তাড়ায়").plan.mode === "explainer" && off("এক কৃপণ লোকের গল্প").plan.mode === "narrated-story" && off("বাজারে দরদাম").plan.mode === "dialogue-sketch", "with no AI the mode is still read from the words");
}

// ── the AI writer fails ──
process.env.LLM_API_KEY = "test-key";
process.env.LLM_BASE_URL = "http://127.0.0.1:9/";
const { generateTimeline } = await import("../src/lib/llm");
const input = { topic: "a lazy farmer learns to save", template: "stickman" as const, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: 30 };
const first = await generateTimeline(input);
ok(first.source === "fallback" && first.timeline.writer === "fallback", "first draft falls back to the offline writer");
let threw = false;
try { await generateTimeline({ ...input, revise: { previous: { ...first.timeline, writer: "ai" }, feedback: "" } }); } catch { threw = true; }
ok(threw, "a failed rewrite errors and keeps the current script");

if (failed) { console.log(`\n${failed} check(s) failed`); process.exit(1); }
console.log("\nAll journey checks passed");
