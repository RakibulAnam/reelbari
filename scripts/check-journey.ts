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
const base = SceneTimelineSchema.parse({ ...SAMPLE_TIMELINES.rubberHose, writer: "ai" });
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
  ok(narr.key.startsWith("narr|"), "a narrated lightShadow line goes to the narrator");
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
  for (const t of ["lightShadow", "retro3d", "rubberHose"] as const) {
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
  // the writer answers with a timed script: sections, and in each what is seen, done, said and heard
  const sec = (start: number, end: number, name: string, items: Record<string, string>[]) => ({ start, end, name, items });
  let writerReply: Record<string, unknown> = {
    title: "বটতলার বউ", format: "30-second vertical reel (9:16)",
    sections: [
      sec(0, 8, "রাত বারোটা", [{ kind: "visual", text: "চাঁদের আলোয় বটতলা, রাফি লণ্ঠন হাতে।" }, { kind: "sfx", text: "দূরে বাজ", sound: "thunder" }, { kind: "line", who: "narrator", how: "hushed, slow", text: "রাত বারোটা, রাফি লণ্ঠন হাতে বটতলা দিয়ে ফিরছিল।" }]),
      sec(8, 16, "সাদা শাড়ি", [{ kind: "visual", text: "গাছের আড়াল থেকে সাদা শাড়ির বউ বেরিয়ে আসে।" }, { kind: "line", who: "bride-ghost", how: "a cold whisper", text: "আমাকে… চিনতে পারছ?" }]),
      sec(16, 22, "দৌড়!", [{ kind: "visual", text: "রাফির মুখ সাদা হয়ে যায়।" }, { kind: "action", text: "রাফি লণ্ঠন ফেলে বাড়ির দিকে দৌড় দেয়।" }]),
      sec(22, 30, "পরদিন সকালে", [{ kind: "visual", text: "সকালের রোদে ফাঁকা বটতলা।" }, { kind: "line", who: "narrator", how: "calm, a twist", text: "পরদিন সে জানল, বটতলায় কেউ থাকে না।" }]),
    ],
    notes: [{ label: "Lighting", text: "চাঁদের নীল আলো।" }],
  };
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
      else { seen.writerPrompt = `${j.messages[0].content}\n${j.messages[1].content}`; seen.writerSchema = JSON.stringify(j.response_format?.json_schema?.schema ?? {}); }
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "x", object: "chat.completion", created: 0, model: "stand-in", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: JSON.stringify(isAnalysis ? analysisReply : isDoctor ? { scores: {}, fixes: [] } : writerReply) } }] }));
    });
  });
  await new Promise<void>((r) => server.listen(0, r));
  const port = (server.address() as { port: number }).port;
  process.env.LLM_API_KEY = "stand-in";
  process.env.LLM_BASE_URL = `http://127.0.0.1:${port}/`;
  const { analyzeRequest, generateTimeline } = await import("../src/lib/llm");
  const input = { topic: "একটা ভূতের গল্প", template: "lightShadow" as const, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: 30 };
  const { analysis } = await analyzeRequest(input);
  ok(analysis.things.length === 5 && analysis.sets.length === 1, "the analysis report parses: cast, things, sets, sounds");
  ok(/THINGS\. Anything the story needs/.test(seen.analysis ?? ""), "the analysis prompt explains the drawing grammar");
  const { timeline, source } = await generateTimeline({ ...input, analysis });
  ok(source === "llm" && timeline.writer === "ai", "the writer wrote from the report");
  ok(/PRODUCTION REPORT/.test(seen.writerPrompt ?? "") && /TIMED SHOT LIST/.test(seen.writerPrompt ?? ""), "the writer is given the report and the timed format");
  ok(timeline.production?.genre.includes("horror") === true, "the report rides along hidden in the timeline");
  ok(timeline.script?.sections.length === 4 && timeline.script.sections[3].end === 30 && timeline.script.sections[0].start === 0, "the script is kept as written: timed sections from 0 to the reel's length");
  const voiced = timeline.scenes.filter((sc) => sc.voiceover);
  const run = timeline.scenes.find((sc) => /দৌড় দেয়/.test(sc.shot ?? ""));
  ok(voiced.length === 3 && timeline.scenes.length >= 5 && timeline.scenes.length <= 9 && run?.voiceover === "" && Math.abs(timeline.scenes.reduce((a, sc) => a + sc.durationSec, 0) - 30) < 2, "scenes are worked out from it: shots of a few seconds cut at its moments, a moment with no line is a silent shot carrying its action, and the reel keeps its 30 s");
  ok(timeline.scenes.every((sc) => sc.place?.build?.items.length), "set names became built places");
  ok(voiced[1].speaker === "bride-ghost" && voiced[1].narrated === false, "the ghost speaks its own line");
  ok((timeline.scenes[0].sounds?.[0]?.layers.length ?? 0) > 0, "a cued sound got its recipe");
  ok(timeline.characters.length === 1 && timeline.characters[0].id === "rafi", "the designed cast is used as designed");
  ok(/WRITERS' ROOM/.test(seen.analysis ?? "") && /NOT A COMEDY/.test(seen.writerPrompt ?? "") && /HORROR STORY/.test(seen.writerPrompt ?? ""), "the analysis develops the idea and the writer is given the craft of its kind (a horror story: no comic engines)");
  ok(voiced[0].narrated === true && voiced[2].narrated === true, "narrator lines stay the narrator's");
  ok(timeline.scenes.some((sc) => sc.weather === null || sc.weather === undefined) && !timeline.scenes.some((sc) => sc.weather === "rain"), "no weather is drawn that the script does not name");

  // the doctor's answer is checked in code: anything out of shape keeps the draft (it still serves explainers)
  const { applyDoctor } = await import("../src/lib/director/doctor");
  const draft = [{ voiceover: "রাত বারোটা।" }, { voiceover: "আমাকে চিনতে পারছ?" }, { voiceover: "দৌড়!" }, { voiceover: "কেউ থাকে না।" }] as unknown as Record<string, unknown>[];
  const lim = { maxWords: 18, language: "bn" as const };
  ok(applyDoctor(draft, { scores: {}, fixes: [{ scene: 4, voiceover: "এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চোদ্দ পনেরো ষোলো" }] }, lim) === null, "a doctor line longer than allowed keeps the draft");
  ok(applyDoctor(draft, { scores: {}, fixes: [{ scene: 9, voiceover: "নতুন লাইন" }] }, lim) === null && applyDoctor(draft, { fixes: "none" }, lim) === null, "a scene that does not exist or a wrong shape keeps the draft");
  ok(applyDoctor(draft, { scores: {}, fixes: [] }, lim)?.changed.length === 0, "a good draft is left untouched");

  // a pasted script: converted into the format, never rewritten; the words checked in code
  const pasted = "বস: কাল ছুটি নাই।\nরাফি: স্যার, কাল তো শুক্রবার!\nবস: তাই তো অফিস ফাঁকা, কাজ ভালো হবে।";
  analysisReply.production.keepWords = true; analysisReply.production.input = "script";
  writerReply = { title: "ছুটি", format: "30-second vertical reel", sections: [
    sec(0, 10, "ঘোষণা", [{ kind: "visual", text: "অফিস, বস টেবিলে চাপড় মারে।" }, { kind: "line", who: "বস", how: "flat", text: "কাল ছুটি নাই।" }]),
    sec(10, 20, "প্রতিবাদ", [{ kind: "visual", text: "রাফি লাফিয়ে ওঠে।" }, { kind: "line", who: "rafi", how: "shocked", text: "স্যার, কাল তো শুক্রবার!" }]),
    sec(20, 30, "যুক্তি", [{ kind: "visual", text: "বস মুচকি হাসে।" }, { kind: "line", who: "বস", how: "smug", text: "তাই তো অফিস ফাঁকা, কাজ ভালো হবে।" }]),
  ], notes: [] };
  const kept = await generateTimeline({ ...input, topic: pasted, analysis: (await analyzeRequest({ ...input, topic: pasted })).analysis });
  const { keptShare, isRefusal, isBlockedError } = await import("../src/lib/llm");
  // a chatty opening before JSON, or an answer cut off at its limit, is an answer to retry, never a refusal
  ok(!isRefusal("I can't wait to share this fun story! {\"title\":\"x\",\"scenes\":[", "length"), "a truncated answer with a chatty opening is not a refusal");
  ok(!isRefusal("Unfortunately, I had to shorten scene 3 to fit the budget. {\"title\":\"x\",\"scenes\":[{\"t", "stop"), "partial JSON after an apology is not a refusal");
  ok(!isRefusal("I can't help with that", "length"), "a cut-off answer is never a refusal");
  ok(isRefusal("I can't help with creating that content.", "stop") && isRefusal("", "content_filter"), "a prose refusal and a filtered answer are refusals");
  ok(isBlockedError(new Error("502 claude: API Error: Haiku 5.5 can't help with this. Start a new session to continue. Details: `[general_harms]`")) && !isBlockedError(new Error("502 Bad Gateway")), "a usage-policy block sent as an error is told apart from an outage");
  ok(/WITHOUT rewriting/.test(seen.writerPrompt ?? "") && !/COMIC ENGINE/.test(seen.writerPrompt ?? ""), "a pasted script: the writer converts it, without the craft that would rewrite it");
  ok(keptShare(kept.timeline, pasted) === 1 && kept.timeline.scenes.filter((sc) => sc.voiceover).map((sc) => sc.voiceover).join("|") === "কাল ছুটি নাই।|স্যার, কাল তো শুক্রবার!|তাই তো অফিস ফাঁকা, কাজ ভালো হবে।", "a pasted labelled script is kept word for word");
  const keptSaid = kept.timeline.scenes.filter((sc) => sc.voiceover);
  ok(keptSaid[0].speaker === keptSaid[2].speaker && keptSaid[0].speaker !== keptSaid[1].speaker && kept.timeline.scenes.every((sc) => sc.narrated === false), "its speakers stay its speakers, and a new one (the boss) is cast");
  ok(kept.timeline.production?.input === "script" && kept.timeline.production.keepWords === true, "code recognises the labelled script whatever the analysis answered");

  // the length: a 15-second idea is cut to its words in code, whatever the writer returns; first and last lines stay
  analysisReply.production.keepWords = false; analysisReply.production.input = "idea";
  const seven = ["রাফি সেই রাতে একা বটতলা দিয়ে ফিরছিল।", "হঠাৎ পেছনে কে যেন তার নাম ধরে ডাকল।", "সে ঘুরে দেখল সাদা শাড়ি পরা একজন।", "মেয়েটা কাছে এসে আস্তে আস্তে হাসল।", "রাফি চোখ বন্ধ করে দোয়া পড়তে লাগল।", "চোখ খুলে দেখে, কেউ নেই।", "শুধু লণ্ঠনটা জ্বলছিল, একা।"];
  writerReply = { title: "রাত", format: "15-second", sections: [0, 1, 2, 3].map((k) => sec(k * 4, k * 4 + 4, `অংশ ${k + 1}`, [{ kind: "visual", text: "বটতলা" }, ...seven.slice(k * 2, k * 2 + 2).map((text) => ({ kind: "line", who: "narrator", text }))])), notes: [] };
  const short = await generateTimeline({ ...input, targetSeconds: 15, analysis: (await analyzeRequest({ ...input, targetSeconds: 15 })).analysis });
  const { countWords: cw } = await import("../src/lib/director/plan");
  const shortWords = short.timeline.scenes.reduce((n, sc) => n + cw(sc.voiceover), 0);
  ok(shortWords <= 31 && short.timeline.script?.sections.at(-1)?.end === 15, `a 15-second reel is held to 31 spoken words and ends at 15 s (${shortWords} words)`);
  const said = short.timeline.scenes.map((sc) => sc.voiceover).filter(Boolean);
  ok(said[0] === seven[0] && said.at(-1) === seven[6], "cutting to length keeps the first line and the last");
  ok(/LENGTH BUDGET for 15 seconds/.test(seen.analysis ?? "") && /LENGTH: 15 seconds/.test(seen.writerPrompt ?? ""), "the analysis and the writer are both given the chosen length");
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
  const settled = settlePlan({ ...off("x y", 30, "rubberHose"), room: { ...off("x y").room, events: ["a", "b", "c", "d", "e", "f"] }, plan: { ...off("x y").plan, mode: "dialogue-sketch" } }, "এক গ্রামের ছয়টা ঘটনা", 30, "rubberHose");
  ok(settled.plan.mode === "narrated-story" && settled.plan.narrator && settled.plan.show.length === 4 && settled.plan.tell.length === 2 && Boolean(settled.production.narrator), "more events than the length can show: a narrator tells it, four are shown and two are told, none is lost");
  ok(off(six, 15, "rubberHose").plan.mode === "pasted-script" && off("চা কেন ঘুম তাড়ায়").plan.mode === "explainer" && off("এক কৃপণ লোকের গল্প").plan.mode === "narrated-story" && off("বাজারে দরদাম").plan.mode === "dialogue-sketch", "with no AI the mode is still read from the words");
}

// ── the AI writer fails ──
process.env.LLM_API_KEY = "test-key";
process.env.LLM_BASE_URL = "http://127.0.0.1:9/";
// ── script fidelity: a vehicle somebody gets into is in that place's set; nobody falls unless the script says so;
//    split shots keep their own words; a new morning clears the rain; a silent shot has no caption ──
{
  const { seedBrief, settle, boards, KNOWN } = await import("../src/lib/studio/brief");
  const { scenesFromDoc } = await import("../src/lib/director/scriptdoc");
  const tl = SceneTimelineSchema.parse({ title: "rickshaw", template: "rubberHose", language: "bn", characters: [{ id: "rafiq", name: "রফিক", gender: "male" }, { id: "dadi", name: "দাদি", gender: "female", age: "old" }],
    scenes: [
      { headline: "a", voiceover: "রফিক রিকশা চালায়।", shot: "A rickshaw in the rain.", speaker: "", narrated: true, durationSec: 4 },
      { headline: "b", voiceover: "পরদিন দাদি অপেক্ষা করছিল।", shot: "Next morning by the tea stall. Rafiq brakes beside her.", speaker: "", narrated: true, durationSec: 4 },
      { headline: "c", voiceover: "দাদি রিকশায় উঠে বসল।", shot: "Dadi climbs onto the rickshaw seat and sits down.", speaker: "", narrated: true, durationSec: 4 },
    ] });
  const b = seedBrief(tl);
  const two = { ...b, places: [b.places[0], { ...b.places[0], id: "p2", name: "tea stall", pieces: [{ id: "teastall", what: "tea stall", use: "counter" as const, size: "large" as const, usedBy: [1] }] }], scenes: b.scenes.map((x, i) => ({ ...x, place: i >= 1 ? 1 : 0 })) };
  const out = settle(two, tl);
  ok(out.places[1]?.pieces.some((x) => x.id === "rickshaw" && x.usedBy.includes(2)), "a rickshaw somebody climbs into is in that place's set");
  ok(boards("দাদি রিকশায় উঠে বসল", KNOWN.rickshaw.words) && !boards("A rickshaw is parked under a sheet.", KNOWN.rickshaw.words), "getting into a vehicle is told apart from a parked one");
  const doc = { title: "t", sections: [
    { name: "The Hook", start: 0, end: 5, items: [{ kind: "visual", text: "Wide shot of a road in evening rain.", who: "", how: "", sound: "" }, { kind: "line", text: "বর্ষার সন্ধ্যায় রফিক।", who: "narrator", how: "", sound: "" }] },
    { name: "The Pitha", start: 5, end: 14, items: [{ kind: "visual", text: "Next morning, the same corner by the tea stall.", who: "", how: "", sound: "" }, { kind: "line", text: "পরদিন দাদি অপেক্ষা করছিল।", who: "narrator", how: "", sound: "" }, { kind: "line", text: "আরে দাদি, পিঠা কেন?", who: "rafiq", how: "", sound: "" }] },
  ] };
  const sc = scenesFromDoc(doc as never, new Map());
  ok(sc.every((x) => !/^The\b|\s\d+$/.test(x.headline)), `an English section name never becomes a Bangla reel's headline, and no "Name 1" (${sc.map((x) => x.headline).join(" | ")})`);
  ok(sc[0].weather === "rain" && sc.slice(1).every((x) => x.weather === "clear"), `the next morning clears the rain (${sc.map((x) => x.weather).join(",")})`);
  const lineOnly = sc.find((x) => x.voiceover.startsWith("আরে"));
  ok(lineOnly && !lineOnly.subtext.startsWith("Next morning"), `a shot with only a line does not repeat the setting (${lineOnly?.subtext})`);
}

const { generateTimeline } = await import("../src/lib/llm");
const input = { topic: "a lazy farmer learns to save", template: "lightShadow" as const, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: 30 };
const first = await generateTimeline(input);
ok(first.source === "fallback" && first.timeline.writer === "fallback", "first draft falls back to the offline writer");
let threw = false;
try { await generateTimeline({ ...input, revise: { previous: { ...first.timeline, writer: "ai" }, feedback: "" } }); } catch { threw = true; }
ok(threw, "a failed rewrite errors and keeps the current script");

// launch limits: rendering can be switched off on a server, and the app's free reels are capped per Dhaka day
const { renderConcurrency } = await import("../src/lib/render/concurrency");
ok(renderConcurrency("0") === 0 && renderConcurrency(undefined) === 1 && renderConcurrency("") === 1 && renderConcurrency("abc") === 1 && renderConcurrency("3") === 3, "RENDER_CONCURRENCY: 0 is off, unset or unreadable is 1");
const { dhakaDayStart, freeReelsPerDay } = await import("../src/lib/plans");
ok(freeReelsPerDay("0") === 0 && freeReelsPerDay("") === 50 && freeReelsPerDay("-1") === 50 && freeReelsPerDay("120") === 120, "FREE_REELS_PER_DAY: 0 is none, unset or unreadable is the default");
ok(dhakaDayStart(Date.UTC(2026, 0, 1, 17, 59)) === Date.UTC(2025, 11, 31, 18) && dhakaDayStart(Date.UTC(2026, 0, 1, 18)) === Date.UTC(2026, 0, 1, 18), "the free day turns over at midnight in Dhaka");

// a video is kept for a day, then it has no link and is swept
const ex = await import("../src/lib/render/expiry");
const made = Date.UTC(2026, 11, 22, 10), end = ex.expiresAt(made), done = { status: "done", video_url: "u", expires_at: end };
ok(Date.parse(end) - made === 86_400_000 && ex.visibleRender(done, Date.parse(end) - 1).video_url === "u" && ex.visibleRender(done, Date.parse(end)).status === "expired" && ex.visibleRender(done, Date.parse(end)).video_url === null, "a video can be downloaded for exactly 24 hours, then it is expired and has no link");
ok(ex.timeLeft(end, made) === "24 hours left" && ex.timeLeft(end, made + 1) === "23 hours left" && ex.timeLeft(end, Date.parse(end) - 60_000) === "1 minute left" && ex.timeLeft(end, Date.parse(end) - 1000) === "less than a minute left", "the time left is never overstated");
ok(ex.isLeftoverVideo("reelbari-1797929649178-ab12cd.mp4") && !ex.isLeftoverVideo("holiday.mp4") && !ex.isLeftoverVideo("reelbari-text-1.mp4"), "the temp sweep only takes our own finished files");

if (failed) { console.log(`\n${failed} check(s) failed`); process.exit(1); }
console.log("\nAll journey checks passed");
