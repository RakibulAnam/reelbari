/**
 * The story steps, against a fake AI (no key, no spending):  npm run check:story
 *  - a pasted script is said word for word, in order, by its own people, whatever the model returns;
 *  - an idea is written by the story model in English and retold in Bangla; anything that goes wrong goes to the main writer;
 *  - a busy provider is waited for, an empty balance is reported, and a sample story can never be charged for;
 *  - every action carries who does what with what, sounds are understood in Bangla, each kind of story has its own rules;
 *  - the stock of ready scripts: never the same one twice for a user, also with two picks at once, and no AI call.
 */
import http from "node:http";

let failed = 0;
const ok = (c: unknown, what: string) => { console.log(`${c ? "ok  " : "FAIL"} ${what}`); if (!c) failed++; };
type Msg = { role: string; content: string };
type Req = { model: string; messages: Msg[] };
type Reply = { json?: unknown; text?: string; status?: number; headers?: Record<string, string>; hang?: boolean };
let answer: (r: Req) => Reply = () => ({ status: 500 });
const calls: string[] = [];
const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const r = JSON.parse(body) as Req; calls.push(r.model);
    const a = answer(r);
    if (a.hang) return; // never answers: the caller has to give up by itself
    if (a.status) { res.writeHead(a.status, { "content-type": "application/json", ...a.headers }); res.end(JSON.stringify({ error: { code: a.status, message: a.text ?? "busy" } })); return; }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "x", object: "chat.completion", choices: [{ index: 0, message: { role: "assistant", content: a.text ?? JSON.stringify(a.json) }, finish_reason: "stop" }], usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 } }));
  });
});

const main = async () => {
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  Object.assign(process.env, { LLM_BASE_URL: url, GEMINI_BASE_URL: url, LLM_API_KEY: "t", GEMINI_API_KEY: "t", LLM_MODEL: "haiku", LLM_CODER_MODEL: "haiku", LLM_STORY_MODEL: "glm", LLM_STORY_TIMEOUT_MS: "700", PROMPT_CACHE: "off", LLM_JSON_MODE: "json_schema" });
  for (const k of ["LLM_ROLE_ANALYSIS", "LLM_ROLE_WRITER", "LLM_ROLE_RETELL", "LLM_STORY_STAGES_SCRIPTS", "OWNER_ALERT_URL"]) delete process.env[k];
  const plan = await import("../src/lib/director/plan");
  const { putLinesBack, speakersOf } = await import("../src/lib/director/pasted");
  const { dropLabelTail, FORMAT_RESIDUE } = await import("../src/lib/director/scriptdoc");
  const { composeDraft, settleInput } = await import("../src/lib/drafting");
  const quiet = process.env.LOUD ? null : { i: console.info, w: console.warn, e: console.error };
  const alerts: string[] = [];
  console.info = quiet ? () => undefined : console.info; console.warn = quiet ? () => undefined : console.warn;
  console.error = (...a: unknown[]) => { const t = a.join(" "); if (t.includes("[owner alert]")) alerts.push(t); else if (!quiet) console.log(t); };

  // ── a share of the time that is left is rarely a whole number of milliseconds ──
  answer = () => ({ json: { ok: true } });
  const { chat } = await import("../src/lib/llm");
  ok(await chat("director", { messages: [{ role: "user", content: "x" }] }, { timeoutMs: 5000.25 }).then(() => true, () => false), "a call with a fraction of a millisecond in its time limit is sent");
  answer = () => ({ status: 500 });

  // ── how the text is read ──
  const six = "কাল অফিসে গিয়ে দেখি কেউ নেই\nদারোয়ান ঘুমাচ্ছে চেয়ারে\nআমি বললাম ভাই আজ কি ছুটি\nসে চোখ না খুলেই বলল\nশুক্রবারে কে আসে ভাই\nআমি চুপচাপ বাসায় ফিরে গেলাম";
  const labelled = "বস: কাল ছুটি নাই।\nরাফি: স্যার, কাল তো শুক্রবার!\nবস: তাই তো অফিস ফাঁকা।";
  const table: [string, string, "script" | "idea"][] = [
    ["a labelled script", labelled, "script"], ["six plain lines without names", six, "script"],
    ["a plain narration", "রাত বারোটা বাজে। রহিম একা হাঁটছে মাঠের পাশ দিয়ে। হঠাৎ পেছনে শব্দ হলো পায়ের। সে ঘুরে দেখে একটা ছাগল দাঁড়িয়ে আছে চুপ করে।", "script"],
    ["one line", "জামাই শ্বশুরবাড়ি গেছে মজার ভিডিও", "idea"], ["a short idea", "অফিসের বস আর কর্মচারী", "idea"],
    ["a brief", "A group of colleagues plays football. One never plays. At the picnic he wins. There should be 5 characters and it should be funny for everyone who watches it.", "idea"],
  ];
  for (const [what, text, as] of table) ok((plan.readInput(text).kind === "script" ? "script" : "idea") === as, `${what} is read as ${as}`);
  ok(plan.readInput(labelled, "idea").kind === "prose" && plan.readInput("অফিসের বস আর কর্মচারী", "script").kind === "script", "the switch wins over the code's reading, both ways");
  ok(plan.readInput(six).lines.map((l) => l.text).join("\n") === six, "plain lines stay the lines they were");

  // ── every word is said, or shown as not said ──
  const reads = (t: string, as?: "script" | "idea") => plan.readInput(t, as).lines.map((l) => `${l.label ? `${l.label}: ` : ""}${l.text}`).join(" | ");
  const exact: [string, string, string][] = [
    ["*emphasis* keeps its word", "আমি *কখনো* মিথ্যা বলি না।\nসে **আমাকে** চেনে।", "আমি কখনো মিথ্যা বলি না। | সে আমাকে চেনে।"],
    ["a sentence that begins with a heading word", "রাফি: আজ ম্যাচ।\nশটটা দারুণ ছিল, সবাই চিৎকার করল।\nমিনা: দেখিনি!\nদৃশ্যটা খুব সুন্দর ছিল।", "রাফি: আজ ম্যাচ। | শটটা দারুণ ছিল, সবাই চিৎকার করল। | মিনা: দেখিনি! | দৃশ্যটা খুব সুন্দর ছিল।"],
    ["the same in English", "Rafi: Look.\nShots were fired at the gate.\nMina: Run!\nScene 2 was the best one.", "Rafi: Look. | Shots were fired at the gate. | Mina: Run! | Scene 2 was the best one."],
    ["round brackets inside a sentence", "দাম ৫০০ টাকা (মানে পুরো বেতন)।\nসে কিনল। (আসলে তার উপায় ছিল না।) আমি জানতাম।", "দাম ৫০০ টাকা (মানে পুরো বেতন)। | সে কিনল। (আসলে তার উপায় ছিল না।) আমি জানতাম।"],
    ["quotes inside a line stay, around a line go", "\"আমি যাব\" বলল সে, \"তুমি থাকো\"।\n“আর ফিরল না।”\n\"এসো\"।", "\"আমি যাব\" বলল সে, \"তুমি থাকো\"। | আর ফিরল না। | এসো।"],
    ["times, scores and openings are not speakers", "সময় এখন ১০:৩০ বাজে।\nস্কোর ৩:২ ছিল।\nমনে রাখবেন: পানিই জীবন।", "সময় এখন ১০:৩০ বাজে। | স্কোর ৩:২ ছিল। | মনে রাখবেন: পানিই জীবন।"],
    ["a number that is no list mark", "৩. বছর আগে সে যায়।\n১০। টাকা দিয়ে শুরু।", "৩. বছর আগে সে যায়। | ১০। টাকা দিয়ে শুরু।"],
    ["a list's marks", "১. সকালে উঠুন।\n২. পানি খান।", "সকালে উঠুন। | পানি খান।"],
    ["sentences under bare headings", "Scene 1\nআমি তখন ছোট ছিলাম।\nScene 2\nবাবা একদিন চলে গেলেন।", "আমি তখন ছোট ছিলাম। | বাবা একদিন চলে গেলেন।"],
    ["sentences written into the headings", "দৃশ্য ১: আমি তখন ছোট ছিলাম।\nদৃশ্য ২: বাবা একদিন চলে গেলেন।", "আমি তখন ছোট ছিলাম। | বাবা একদিন চলে গেলেন।"],
    ["a storyboard's own quotes and times", "0:00-0:03 | Hook\nVisual: phone\nVoiceover: \"যাব\" বলল সে, \"থাকো\"।\n0:03-0:07 | End\nVisual: clock\nVO: এখন ১০:৩০ বাজে।", "\"যাব\" বলল সে, \"থাকো\"। | এখন ১০:৩০ বাজে।"],
  ];
  for (const [what, text, want] of exact) ok(reads(text, "script") === want, `${what} (${reads(text, "script")})`);
  // a script as people really paste it: parts with their seconds, what is seen, what stands on the screen. None of that is spoken
  const pasted = "শিরোনাম: \"ছাতা কার?\"\n\nহুক (০-৫ সেকেন্ড)\nবিকেলের নরম আলো। গলির মোড়ে একটা ছাতা পড়ে আছে। কালু চাচা দোকানের মালিক।\nস্ক্রিনে লেখা: \"ছাতা কার?\"\nনীলা দৌড়ে এসে ছাতা তোলে।\nনীলা (হাঁপিয়ে): চাচা, এটা কার ছাতা?\n\nমাঝখান (৫-১৫ সেকেন্ড)\nWide shot। নীলা দোকানের সামনে বসা। কালু চাচা চা বানাচ্ছেন।\nবর্ণনাকারী: কেউ জানে না ছাতাটা কোথা থেকে এলো।\nকালু চাচা: আমারটা তো হাতে!\nSFX: বৃষ্টির শব্দ\n\nশেষ (১৫-২০ সেকেন্ড)\nসবাই হেসে ওঠে।\nনীলা: তাহলে এটা আমার!";
  ok(reads(pasted, "script") === "নীলা: চাচা, এটা কার ছাতা? | কেউ জানে না ছাতাটা কোথা থেকে এলো। | কালু চাচা: আমারটা তো হাতে! | নীলা: তাহলে এটা আমার!", `headings, scenes and screen text are not spoken (${reads(pasted, "script")})`);
  ok(["হুক (০-৫ সেকেন্ড)", "স্ক্রিনে লেখা", "Wide shot", "SFX", "সবাই হেসে"].every((w) => plan.readInput(pasted, "script").unsaid.some((u) => u.includes(w))), "and every one of them is shown as not said");
  const timedEn = "Hook (0-3s)\nA dark street. Rain is falling.\nOn screen: \"Who took the bus?\"\nRafi runs after the bus.\nRafi: Stop! Stop!\nSFX: brakes\n\nBody (3-12s)\nClose-up on the driver.\nDriver: You forgot your shoes.\nI told you so.\n\nEnding\nThey laugh.\nRafi (shy): Thanks, uncle.";
  ok(reads(timedEn, "script") === "Rafi: Stop! Stop! | Driver: You forgot your shoes. | I told you so. | Rafi: Thanks, uncle.", `the same in English (${reads(timedEn, "script")})`);
  ok(reads("মা: ভাত খেয়ে যা।\nরনি: দাম ১০-১৫ টাকা মা।\nপানি জীবন বাঁচায়।\nছবি: আমি আসছি!", "script") === "মা: ভাত খেয়ে যা। | রনি: দাম ১০-১৫ টাকা মা। | পানি জীবন বাঁচায়। | ছবি: আমি আসছি!", "a price is not a time, a line that goes on is a line, and Chhobi is a girl");
  ok(reads("কাল দাম ছিল ১০-১৫ টাকা\nআজ হলো ৫০\nকাল কত হবে কে জানে", "script") === "কাল দাম ছিল ১০-১৫ টাকা | আজ হলো ৫০ | কাল কত হবে কে জানে", "plain lines with numbers stay lines");
  ok(reads("Hook (0-3s)\nNarrator: Bees never sleep.\nMiddle (3-9s)\nNarrator: They dance to talk.", "script") === "Bees never sleep. | They dance to talk.", "a narrator alone, with timed parts");
  const directed = plan.readInput("দৃশ্য ১: অফিস, সকাল\nবস (রেগে): কাল ছুটি নাই। (হাসে)\nরাফি: [থেমে] স্যার, কাল তো শুক্রবার [কাশি]!\n(দরজায় টোকা পড়ে)\nবস: *হাসি* আসো।");
  ok(directed.lines.map((l) => l.text).join("|") === "কাল ছুটি নাই।|স্যার, কাল তো শুক্রবার!|আসো।" && directed.unsaid.join("|") === "দৃশ্য ১: অফিস, সকাল|রেগে|হাসে|থেমে|কাশি|দরজায় টোকা পড়ে|হাসি", `directions are not said, and every one is handed to the page (${directed.unsaid.join(", ")})`);
  {
    // 3000 made-up scripts: no word may be missing from both what is said and what is shown as not said
    let sd = 11; const r = (n: number) => (sd = (sd * 1103515245 + 12345) & 0x7fffffff) % n, one = (l: string[]) => l[r(l.length)];
    const bits = ["আমি", "যাব", "কাল", "শটটা", "দৃশ্য", "Scene", "Shot", "২", "১০:৩০", "*কখনো*", "**না**", "(হেসে)", "(মানে সব)", "[থেমে]", "\"কে\"", "“এসো”", "'তুমি'", "রাফি:", "মিনা:", "বস (রেগে):", "একটা কথা:", "-", "—", "।", "?", "!", ",", "৩.", "1.", "*", "don't", "(", ")", "\""];
    const tokens = (t: string) => t.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    const missing: string[] = [];
    for (let k = 0; k < 3000; k++) {
      const text = Array.from({ length: 1 + r(5) }, () => Array.from({ length: 1 + r(8) }, () => one(bits)).join(" ")).join("\n");
      const got = plan.readInput(text, "script");
      if (got.storyboard) continue;
      const have = new Map<string, number>();
      for (const w of tokens([...got.lines.map((l) => `${l.label} ${l.text}`), ...got.unsaid].join(" "))) have.set(w, (have.get(w) ?? 0) + 1);
      // the numbers of a list (at the start of a row) are marks, not words
      const lost = tokens(text.replace(/^(?:[-—*]\s+)*(?:৩|1)\.\s/gmu, "")).filter((w) => { const n = have.get(w) ?? 0; have.set(w, n - 1); return n <= 0; });
      if (lost.length) missing.push(`${JSON.stringify(text)} lost ${lost.join(" ")}`);
    }
    ok(!missing.length, `3000 made-up scripts: every word is said or shown (${missing.length} lose one${missing.length ? `: ${missing.slice(0, 3).join(" ; ")}` : ""})`);
  }

  // ── too long: never cut without a yes ──
  const long = Array.from({ length: 16 }, (_, i) => `রাফি: এটা হলো ${["প্রথম", "দ্বিতীয়", "তৃতীয়"][i % 3]} কথা নম্বর ${i + 1} যেটা আমি অনেকক্ষণ ধরে তোমাকে বলতে চাচ্ছিলাম ভাই, শোনো একটু।`).join("\n");
  const fit = plan.scriptFit(plan.readInput(long), 70);
  ok(!fit.fits && fit.canCut && fit.dropped.length > 0 && fit.seconds <= 70 && fit.lines[0].n === 1 && fit.lines.at(-1)!.n === 16, `a ${Math.round(fit.fullSeconds)} s script: ${fit.dropped.length} whole lines would go, never the first or the last`);
  const base = { topic: long, template: "lightShadow" as const, language: "bn" as const, targetSeconds: 30, limit: 70 };
  let status = 0; try { settleInput(base); } catch (e) { status = (e as { status: number }).status; }
  ok(status === 409, "the server refuses it until the user agrees");
  ok(settleInput({ ...base, cutOk: true }).targetSeconds <= 70 && settleInput({ ...base, topic: labelled, targetSeconds: 60 }).targetSeconds < 15, "agreed: it is made; and a short script's reel is as long as the script, not the slider");
  const run = Array.from({ length: 90 }, (_, i) => `শব্দ${i}`).join(" ");
  ok(plan.exactPieces(run).join(" ") === run && plan.exactPieces(run).every((p) => plan.countWords(p) <= 28) && plan.exactPieces("ক ".repeat(20) + "… খ? \"গ!\" " + "ঘ ".repeat(20).trim()).join(" ") === "ক ".repeat(20) + "… খ? \"গ!\" " + "ঘ ".repeat(20).trim(), "a long line is split without losing a mark");
  ok(!plan.scriptFit(plan.readInput(run, "script"), 15).canCut, "one endless line cannot be cut for them: they are asked to shorten it");

  // ── the words put back, whatever the model did to them (400 random stagings) ──
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const vocab = "আমি তুমি কাল আজ ভাত মাছ বাজার টাকা দাম কত না হ্যাঁ ভাই আপা যাব খাব দেখি শোনো চলো বৃষ্টি রিকশা মামা চা দোকান".split(" ");
  const say = (n: number) => Array.from({ length: n }, () => vocab[Math.floor(rnd() * vocab.length)]).join(" ");
  let bad = 0;
  for (let k = 0; k < 400; k++) {
    const who = ["মা", "মামা", "রাফি", "রাফি ভাই"], n = 2 + Math.floor(rnd() * 18);
    const lines = Array.from({ length: n }, (_, i) => ({ n: i + 1, label: who[Math.floor(rnd() * 4)], narration: false, text: `${say(1 + Math.floor(rnd() * 9))}।` }));
    let model = lines.flatMap((l) => { const r = rnd(); return r < 0.15 ? [] : r < 0.3 ? [{ ...l, text: say(5) }] : r < 0.4 ? [l, { ...l, text: say(3) }] : [l]; });
    if (rnd() < 0.2) model = model.reverse();
    if (rnd() < 0.1) model = [];
    const sections = Array.from({ length: 1 + Math.floor(rnd() * 5) }, (_, i) => ({ start: i * 5, end: i * 5 + 5, name: `S${i}`, items: [{ kind: "visual" as const, who: "", how: "", text: "ঘর", sound: "" }] as { kind: "visual" | "line"; who: string; how: string; text: string; sound: string }[] }));
    model.forEach((l, i) => sections[Math.floor((i * sections.length) / model.length)].items.push({ kind: "line", who: rnd() < 0.2 ? "mama" : l.label === "মা" ? "ma" : "mama", how: "", text: l.text, sound: "" }));
    const out = putLinesBack({ title: "t", format: "", sections, notes: [] }, lines, [{ id: "ma", name: "মা" }, { id: "mama", name: "মামা" }, { id: "x", name: "করিম" }], 40);
    const items = out.doc.sections.flatMap((s) => s.items.filter((i) => i.kind === "line"));
    const ids = new Map<string, string>(); let same = items.length === n;
    items.forEach((it, i) => { if (it.text !== lines[i].text) same = false; const l = lines[i].label; if (ids.has(l) && ids.get(l) !== it.who) same = false; ids.set(l, it.who!); });
    if (!same || new Set(ids.values()).size !== ids.size || out.doc.sections.some((s) => s.items.length > 16)) bad++;
  }
  ok(bad === 0, `400 random stagings: every line back, in order, one person per label (${bad} wrong)`);
  const sp = speakersOf([{ n: 1, label: "মা", narration: false, text: "x" }, { n: 2, label: "মামা", narration: false, text: "y" }], [{ id: "mama", name: "মামা" }]);
  ok(sp.idOf("মামা") === "mama" && sp.idOf("মা") !== "mama", "মা is never taken for মামা");

  // ── the format text GLM left in one story ──
  ok(dropLabelTail("Five hundred, six hundred... jackpot! 1: The Hook", ["The Hook"]) === "Five hundred, six hundred... jackpot!" && dropLabelTail("I came one: The Hook", ["The Hook"]) === "I came" && dropLabelTail("Meet me at 5", ["The Hook"]) === "Meet me at 5", "a section's number and name are taken off the end of a line");
  ok(FORMAT_RESIDUE.test("Hello {\"kind\"") && FORMAT_RESIDUE.test("Sorry! 2: The Five Taka") && !["Look, it's 5:30 already!", "ভাই, দাম কত?", "Rent: three thousand."].some((t) => FORMAT_RESIDUE.test(t)), "leftover format text is told apart from ordinary lines");

  // ── the fake AI's answers ──
  const report = (en: boolean, input = "idea") => ({ usable: true, question: "", title: en ? "The Fish" : "মাছ", plan: { mode: "dialogue-sketch", speakers: ["rafi", "boss"], show: ["a"] }, room: { engine: "x", premise: "p", twist: "t", events: [] }, characters: [{ id: "rafi", name: en ? "Rafi" : "রাফি", gender: "male", age: "young" }, { id: "boss", name: en ? "Boss" : "বস", gender: "male", age: "adult" }], things: [], sets: [], sounds: [], production: { understood: "a boss and a clerk", input, keepWords: false, format: "story", people: "cast", genre: ["comedy"], logline: "l", hook: "", hooks: [], beats: [] } });
  const script = (l: string[], tail = "") => ({ title: l[0], format: "30-second", notes: [], sections: [0, 1, 2].map((k) => { const name = ["The Hook", "The Trouble", "The Payoff"][k], t = tail ? ` ${k + 1}: ${name}` : ""; return { start: k * 10, end: k * 10 + 10, name, items: [{ kind: "visual", text: `Wide shot of an office at night, Rafi at a desk.${t}` }, { kind: "action", who: "rafi", do: "drop", thing: "file", text: `Rafi drops a file.${t}` }, { kind: "sfx", text: `A loud thud.${t}` }, { kind: "line", who: k === 1 ? "boss" : "rafi", how: "panting", text: `${l[k]}${t}` }] }; }) });
  const EN = ["Sir, tomorrow is Friday, nobody works on Friday here!", "That is why the office is quiet, so you will work twice.", "Then who will switch the lights off for both of us, sir?"];
  const BN = ["স্যার, কাল তো শুক্রবার, কেউ কাজ করে না!", "তাই তো অফিস ফাঁকা, তুমি দ্বিগুণ কাজ করবে।", "তাহলে লাইট বন্ধ করবে কে, স্যার?"];
  const kindOf = (r: Req) => (/RETELL, never translate/.test(r.messages[0].content) ? "retell" : /story analyst/.test(r.messages[0].content) ? "analysis" : "writer");
  const retold = (r: Req) => { const items = (JSON.parse(r.messages[1].content) as { items: { i: number; kind: string; text: string }[] }).items; let k = 0; return { title: "শুক্রবার", names: { rafi: "রাফি", boss: "বস" }, items: items.map((it) => ({ i: it.i, text: it.kind === "line" ? BN[k++] : "রাতের অফিস" })) }; };
  const good = (r: Req): Reply => { const k = kindOf(r), glm = r.model === "glm"; return { json: k === "retell" ? retold(r) : k === "analysis" ? report(glm) : script(glm ? EN : BN, glm ? "tail" : "") }; };
  const idea = { topic: "অফিসের বস আর কর্মচারী", template: "lightShadow" as const, language: "bn" as const, targetSeconds: 30, as: "idea" as const };
  const made = async (i: typeof idea | (Omit<typeof idea, "as"> & { as: "script" })) => { calls.length = 0; const d = await composeDraft(i); if (d.kind !== "draft") throw new Error("no draft"); return d.timeline; };
  const spoken = (t: { scenes: { voiceover: string }[] }) => t.scenes.map((s) => s.voiceover).filter(Boolean);

  answer = good;
  let t = await made(idea);
  ok(calls.join() === "glm,glm,gemini-3.8-flash", `an idea: story model twice, one retelling (${calls.join()})`);
  ok(spoken(t).join("|") === BN.join("|") && t.language === "bn" && t.title === "শুক্রবার" && t.characters.map((c) => c.name).join() === "রাফি,বস", "the reel says the retold Bangla lines, with Bangla names and title");
  ok(!/[A-Za-z]{3}/.test(JSON.stringify(t.script?.sections.map((s) => [s.name, s.items.map((i) => [i.text, i.how])]))), "nothing English is left on the script page");
  ok(t.writer === "ai" && plan.approvalBlock(t, idea.topic) === null, "it can be made into a reel");
  t = await made({ ...idea, language: "en" as never });
  ok(calls.join() === "glm,glm" && spoken(t).join("|") === EN.join("|"), "an English reel is not retold, and the stray section names are gone from its lines");

  answer = (r) => (r.model === "glm" ? { hang: true } : good(r));
  let t0 = Date.now(); t = await made(idea);
  ok(calls.filter((c) => c === "glm").length === 1 && spoken(t).join("|") === BN.join("|") && Date.now() - t0 < 4000, `a story model that never answers is tried once, then the main writer writes it (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  answer = (r) => (r.model === "glm" && kindOf(r) === "writer" ? { json: script(EN.map((x) => `${x} {"kind":"line"}`)) } : good(r));
  t = await made(idea);
  ok(spoken(t).join("|") === BN.join("|") && calls.includes("gemini-3.8-flash"), "a story whose lines keep format text is not used");
  answer = (r) => (kindOf(r) === "retell" ? { json: { title: "x", names: {}, items: [] } } : good(r));
  t = await made(idea);
  ok(t.writer === "ai" && !spoken(t).some((x) => /[A-Za-z]{3}/.test(x)), "a retelling that fails never leaves English lines in a Bangla reel");

  // ── a pasted script through the whole draft, with a writer that rewrites it ──
  answer = (r) => (kindOf(r) === "analysis" ? { json: report(false) } : { json: script(["একদম অন্য কথা বলছি আমি", "এটাও তাদের লেখা না", "শেষটাও বদলে দিলাম"]) });
  const own = "মা: ৫০০ টাকার মাছ কই? 😂\nমামা: খাইয়া ফেলছি... আপা!\nমা: একা একা?\nরাফি: না, আমিও ছিলাম (হেসে)।\nবর্ণনাকারী: সেদিন আর ভাত জোটেনি।";
  t = await made({ ...idea, topic: own, as: "script" });
  ok(!calls.includes("glm"), "a pasted script is staged by the main writer (the story model is off for it)");
  ok(spoken(t).join("|") === "৫০০ টাকার মাছ কই? 😂|খাইয়া ফেলছি... আপা!|একা একা?|না, আমিও ছিলাম ।|সেদিন আর ভাত জোটেনি।" || spoken(t).join("|") === "৫০০ টাকার মাছ কই? 😂|খাইয়া ফেলছি... আপা!|একা একা?|না, আমিও ছিলাম।|সেদিন আর ভাত জোটেনি।", `digits, marks and order as typed (${spoken(t).join("|")})`);
  const by = t.scenes.filter((s) => s.voiceover), nameOf = (id: string) => t.characters.find((c) => c.id === id)?.name;
  ok(nameOf(by[0].speaker) === "মা" && nameOf(by[1].speaker) === "মামা" && by[0].speaker === by[2].speaker && nameOf(by[3].speaker) === "রাফি" && by[4].narrated === true, `said by the user's own people (${by.map((s) => nameOf(s.speaker) ?? "narrator").join(", ")})`);
  ok(!/[A-Za-z]{3}/.test(JSON.stringify(t.script?.sections.map((s) => s.name))) && t.scenes.flatMap((s) => s.acts ?? []).some((a) => a.who === "rafi" && a.do === "drop" && a.thing === "file"), "its sections have Bangla names, and what people do in it is data");
  const { review } = await import("../src/lib/director/direct");
  ok(!review(t).issues.some((x) => /digit/i.test(x)), "digits in their own words are not called a problem");
  t = await made({ ...idea, topic: own, as: "script", template: "notebookDoodle" as never });
  ok(new Set(t.scenes.filter((s) => s.voiceover && s.speaker).map((s) => s.speaker)).size === 3, "also in the style that plans for three people");
  answer = (r) => (kindOf(r) === "analysis" ? { json: { ...report(false), usable: false } } : good(r));
  let refused = 0; try { await made({ ...idea, topic: own, as: "script" }); } catch (e) { refused = (e as { status: number }).status; }
  ok(refused === 422, "a pasted script the safety reading turns down is not made");

  // ── busy, and out of money ──
  let first = true;
  answer = (r) => { if (r.model === "glm" && first) { first = false; return { status: 402, headers: { "retry-after": "1" }, text: "in_flight_budget_exhausted" }; } return good(r); };
  t0 = Date.now(); t = await made(idea);
  ok(calls.join() === "glm,glm,glm,gemini-3.8-flash" && Date.now() - t0 >= 1000 && !alerts.length, "402 with Retry-After: waited for, then asked again; nothing is wrong with the money");
  answer = (r) => (r.model === "glm" ? { status: 402, text: "insufficient credits" } : good(r));
  t = await made(idea);
  ok(calls.filter((c) => c === "glm").length === 1 && t.writer === "ai" && alerts.length === 1, "402 without it: the owner is told once, and the main writer writes the story");
  first = true;
  answer = (r) => { if (r.model === "gemini-3.8-flash" && first) { first = false; return { status: 429, headers: { "retry-after": "1" } }; } return r.model === "glm" ? { status: 500 } : good(r); };
  t0 = Date.now(); t = await made(idea);
  ok(!calls.includes("haiku") && Date.now() - t0 >= 1000, "429 with Retry-After: the same model is asked again when it said, not replaced");

  // ── nothing works: the sample story, which nobody can be charged for ──
  answer = (r) => (kindOf(r) === "analysis" && r.model !== "glm" ? { json: report(false) } : { status: 400, text: "invalid model" });
  t = await made(idea);
  ok(t.writer === "fallback" && plan.approvalBlock(t, idea.topic) !== null, "a sample story cannot be made into a reel, so no credit is charged");
  t = await made({ ...idea, topic: labelled });
  ok(t.writer === "fallback" && plan.approvalBlock(t, labelled) !== null, "also when the idea looks like a script");
  t = await made({ ...idea, topic: own, as: "script" });
  ok(t.writer === "fallback" && spoken(t)[0].startsWith("৫০০") && new Set(t.scenes.filter((s) => s.speaker).map((s) => s.speaker)).size === 3 && plan.approvalBlock(t, own) === null, "a pasted script is still the user's own words when no AI answers");

  // ── who does what: carried to the scenes as data ──
  const { repairDoc, docProblems, scenesFromDoc, nameSections, WHO_DOES } = await import("../src/lib/director/scriptdoc");
  const raw = { title: "ফাইল", sections: [
    { start: 0, end: 15, name: "The Hook", place: "office", items: [
      { kind: "visual", present: ["Rafi", "boss"], text: "রাতের অফিস, একটা বাতি জ্বলছে।" },
      { kind: "action", who: "রাফি", do: "drop", thing: "file", to: "boss", text: "রাফি ফাইলটা বসের পায়ের কাছে ফেলে দেয়।" },
      { kind: "react", who: "boss", do: "shock" },
      { kind: "line", who: "boss", mood: "stern", text: "এটা কী হলো?" }] },
    { start: 15, end: 30, name: "The Payoff", place: "street", items: [
      { kind: "action", text: "রাফি দৌড় দেয়।" }, { kind: "line", who: "rafi", mood: "nervous", text: "স্যার, ছুটির দরখাস্ত!" }] }] };
  const two = [{ id: "rafi", name: "রাফি" }, { id: "boss", name: "বস" }], fixed = repairDoc(raw, 30, two).doc;
  const act = fixed.sections[0].items[1], late = fixed.sections[1].items[0];
  ok(act.who === "rafi" && act.do === "drop" && act.thing === "file" && act.to === "boss" && fixed.sections[0].items[0].present?.join() === "rafi,boss", "an action keeps who, what, with which object and to whom, by cast id");
  ok(late.who === "rafi" && !late.do && /চমকে/.test(fixed.sections[0].items[2].text), "a doer named by the action's own words is found; a wordless reaction gets its words");
  ok(docProblems(fixed, plan.lengthBudget(30), "bn", false).some((p) => p.startsWith(WHO_DOES)) && !docProblems({ ...fixed, sections: [fixed.sections[0]] }, plan.lengthBudget(30), "bn", false).some((p) => p.startsWith(WHO_DOES)), "an action that does not say what is done is asked about, a complete one is not");
  const cutUp = scenesFromDoc(fixed, new Map(), 24, new Set(["rafi", "boss"])), acts = cutUp.flatMap((s) => s.acts), reacts = cutUp.flatMap((s) => s.reacts);
  ok(acts.length === 1 && acts[0].do === "drop" && acts[0].thing === "file" && reacts.length === 1 && reacts[0].who === "boss" && reacts[0].do === "shock", "the scenes carry them once each, and an incomplete one is never guessed");
  ok(cutUp[0].cast?.length === 2 && cutUp.find((s) => s.voiceover === "এটা কী হলো?")?.cast?.[0].mood === "angry" && cutUp[0].set === "office" && cutUp.at(-1)!.set === "street", "who is in the picture, the face and the place come from the script");
  nameSections(fixed, "bn");
  ok(fixed.sections.map((s) => s.name).join() === "শুরু,শেষ কথা", "a Bangla script's sections have Bangla names");

  // ── sounds, in Bangla and by their fixed names ──
  const { soundOf, FIXED_SOUNDS, recipeFromWords } = await import("../src/lib/director/soundwords");
  const heard = "দরজায় জোরে টোকা=door knock|দরজায় কড়া নাড়ার শব্দ=door knock|কে যেন ঠক ঠক করে=door knock|দরজা ধীরে খোলার ক্যাঁচক্যাঁচ শব্দ=door creak|দড়াম করে দরজা বন্ধ হয়=door slam|কাচের গ্লাস ভাঙার শব্দ=glass shatter|গ্লাসটা মেঝেতে পড়ে ভেঙে যায়=glass shatter|আয়না চুরমার হয়=glass shatter|রিকশার বেল=rickshaw bell|রিকশার টুংটাং বেল বাজে=rickshaw bell|সাইকেলের ঘণ্টি=rickshaw bell|দূরে হাসির রোল=laughter|বাচ্চাদের খিলখিল হাসি=laughter|সবাই হেসে ওঠে=laughter|টিনের চালে বৃষ্টির শব্দ=rain|ঝমঝম বৃষ্টি=rain|ঝিরঝিরে বৃষ্টি পড়ছে=rain|পায়ের শব্দ=footsteps|কারও পায়ের আওয়াজ কাছে আসে=footsteps|জুতার খটখট শব্দ=footsteps|দৌড়ে আসার শব্দ=running feet|ফোন বেজে ওঠে=phone ring|মোবাইলের রিংটোন=phone ring|ফোন ভাইব্রেট করে=phone buzz|মেসেজের টুং শব্দ=notification|বাসের হর্ন=car horn|গাড়ির লম্বা হর্ন=car horn|লঞ্চের ভেঁপু=ship horn|কুকুরের ঘেউ ঘেউ=dog|রাস্তার কুকুর ডাকে=dog|বিড়ালের ম্যাও=cat|কাকের কা কা ডাক=crow|মোরগের ডাক=rooster|পাখির কিচিরমিচির=birds|গরুর হাম্বা ডাক=cow|ছাগলের ভ্যাঁ ভ্যাঁ=goat|ঝিঁঝি পোকার ডাক=night insects|মানুষের ভিড়ের কোলাহল=crowd|বাজারের হইচই=crowd|লোকজনের গুঞ্জন=crowd|নদীর পানির কলকল শব্দ=water flowing|নৌকায় ঢেউয়ের ধাক্কা=water flowing|পুকুরে ঝপাং করে লাফ=splash|কল থেকে ফোঁটা ফোঁটা পানি পড়ে=water drops|মেঘের গর্জন=thunder|বাজ পড়ার শব্দ=thunder|আকাশে মেঘ ডাকে=thunder|কালবৈশাখী ঝড়ের শব্দ=storm|দমকা বাতাস=wind|বাতাসের শোঁ শোঁ শব্দ=wind|তলোয়ার হুশ করে ঘোরে=whoosh|বুকের ধুকপুক=heartbeat|হৃৎস্পন্দন দ্রুত হয়=heartbeat|ধপাস করে পড়ে যাওয়া=thud|বস্তাটা ধপ করে মাটিতে=thud|গরম তেলে ছ্যাঁৎ শব্দ=sizzle|মাছ ভাজার শব্দ=sizzle|কেটলির শিস=kettle whistle|প্রেশার কুকারের সিটি=kettle whistle|হাততালির শব্দ=applause|দর্শকের তালি=applause|ঢোলের বাড়ি=drum|দূরে ঢাক বাজে=drum|ঠাস করে চড়=slap|গালে থাপ্পড়=slap|বাঁশির করুণ সুর=flute melody|পুলিশের বাঁশি=referee whistle|অ্যাম্বুলেন্সের সাইরেন=siren|স্কুলের ঘণ্টা=school bell|মন্দিরের ঘণ্টাধ্বনি=bell ring|কলিং বেল বাজে=bell ring|ঘড়ির টিকটিক=clock|ভোরের অ্যালার্ম=alarm|মুড়ির মচমচ শব্দ=crunch|শুকনো পাতা মাড়ানো=crunch|কান্নার শব্দ=crying|বাচ্চাটা কেঁদে ওঠে=crying|নাক ডাকার শব্দ=snore|বোমা ফাটার শব্দ=explosion|ট্রেনের ঝিকঝিক=train|তালায় চাবি ঘোরানো=lock|নূপুরের রিনিঝিনি=bangles|কাগজ ছেঁড়ার শব্দ=tear|হাঁড়ি পাতিলের ঠনঠন=clang|মশার ভনভন=mosquito|বাঘের গর্জন=roar|চায়ে চুমুক=sip|ঢাকার রাস্তার গাড়ির শব্দ=engine|পেঁচার ডাক=owl|ফ্যানের ঘড়ঘড়=fan|চিৎকার=scream|ফিসফিস=whisper".split("|").map((x) => x.split("="));
  const wrong = heard.filter(([w, id]) => soundOf(w) !== id), kinds = new Set(heard.map((x) => x[1])), distinct = new Set(heard.map(([w]) => JSON.stringify(recipeFromWords(w)))), plain = JSON.stringify(recipeFromWords("কিছু একটা"));
  ok(heard.length >= 60 && !wrong.length && distinct.size === kinds.size && !distinct.has(plain), `${heard.length} Bangla sound phrases, ${distinct.size} different recipes, none the plain fallback ${wrong.map(([w, id]) => `${w}: ${soundOf(w)}, not ${id}`).join("; ")}`);
  ok(Object.keys(FIXED_SOUNDS).length === 19 && Object.entries(FIXED_SOUNDS).every(([en, bn]) => soundOf(en) === en && soundOf(bn) === en), "the 19 fixed sound names, and their Bangla names, each play their own sound");

  // ── each kind of story has its own rules ──
  const { craftFor, genreCraft, genresOf, isComic } = await import("../src/lib/director/craft");
  const { GENRES, genrePrompt, readGenrePrompt } = await import("../src/lib/stock/genres");
  ok(new Set(GENRES.map((g) => genreCraft([g]))).size === 10 && /flavour of mystery/.test(genreCraft(["horror", "mystery"])), "ten kinds, ten sets of rules; the second kind only flavours");
  ok(genresOf(["ভূতের গল্প"]).join() === "horror" && genresOf(["dark comedy"])[0] === "comedy" && isComic([]) && !isComic(["horror", "comedy"]), "kinds are read from Bangla and English words");
  const comic = craftFor("dialogue-sketch", plan.lengthBudget(30)), grave = craftFor("dialogue-sketch", plan.lengthBudget(30), false);
  ok(/PUNCHLINE IS THE LAST LINE/.test(comic) && !/PUNCHLINE IS THE LAST LINE/.test(grave) && /NOT A COMEDY/.test(grave), "a comedy keeps its engines and its punchline; the others end their own way");
  const seen: Msg[][] = [];
  answer = (r) => { if (kindOf(r) !== "retell") seen.push(r.messages); return good(r); };
  t = await made({ ...idea, genres: ["horror"] } as never);
  ok(t.production?.genre.join() === "horror" && seen.length >= 2 && seen.every((m) => /HORROR STORY/.test(m.map((x) => x.content).join(" "))), "the chosen kind reaches the analysis and the writer, whatever the model called it");
  ok(GENRES.every((g) => readGenrePrompt(genrePrompt([g], 70, "bn"))?.genres.join() === g) && readGenrePrompt(genrePrompt([], 30, "en"))?.genres.length === 0 && readGenrePrompt(own) === null && readGenrePrompt("গল্পের ধরন: আমার নিজের") === null, "the choice is read back from the draft; a user's own text is never taken for one");

  // ── the stock (made-up scripts, in a store of its own) ──
  const lib = await import("../src/lib/stock/format");
  const said = [["দাদু, ঘড়িটা থামল কেন আবার?", "ওটা থামেনি, আমি থামিয়েছি আজ সকালে।", "কেন দাদু, তোমার কি অফিস নেই?", "অফিস তো দশ বছর আগেই শেষ হয়ে গেছে।"], ["আপা, এই চাবিটা কার?", "ওই তালাটার, যেটা কেউ খোলে না।", "তাহলে ভেতরে কে হাঁটছে এখন?", "আস্তে বলো, সে ঘুমায়নি এখনো।"], ["ভাই, টিকিট তো একটাই আছে!", "তুমি যাও, আমি পরের বাসে আসব।", "পরের বাস তো কাল সকালে!", "জানি, সেজন্যই তো তোমাকে দিলাম।"], ["মামা, ছাতাটা ফেরত দিন না!", "বৃষ্টি থামুক, তারপর নিয়ে যেয়ো বাবা।", "বৃষ্টি তো তিন দিন ধরে নেই!", "তাহলে রোদটা একটু কমুক আগে।"], ["মা, আজ রান্না করবে কে শুনি?", "যে সবার আগে প্রশ্নটা করেছে সে।", "আমি তো শুধু জানতে চাইলাম মা!", "জানার জন্যই তো রান্নাঘরে যাবে।"]];
  const more = ["চলো তাহলে আমরা দুজন মিলে একটু দেখে আসি।", "এত রাতে বাইরে কেউ যায় নাকি বলো তো?", "আমি আছি না, ভয় কীসের তোমার এত?"];
  const synth = (k: number, genres: string[], seconds = 30) => ({
    id: `S${seconds}-9${String(k).padStart(2, "0")}`, seconds, genres, mode: "dialogue-sketch", title: `পরীক্ষার গল্প ${"কখগঘঙচছজ"[k]}`, logline: `দুজন মানুষ আর একটা ছোট ভুল ${"কখগঘঙচছজ"[k]}`, music: "warm",
    characters: [{ id: "ma", name: "মা", kind: "human", gender: "female", age: "adult", trait: "calm", voice: "warm", hair: "bun", top: "saree", bottom: "skirt", extras: [] }, { id: "tuni", name: "টুনি", kind: "human", gender: "female", age: "child", trait: "curious", voice: "bright", hair: "short", top: "kameez", bottom: "salwar", extras: [] }],
    props: [{ id: "key", what: "a small brass key" }], places: [{ id: "ghor", kind: "living", time: "evening", detail: "ছোট বসার ঘর" }],
    sections: [0, 1, 2, 3].map((i) => ({ start: [0, 8, 16, 24][i], end: [8, 16, 24, 30][i], name: ["ঘর", "প্রশ্ন", "উত্তর", "মোড়"][i], place: "ghor", items: [
      { kind: "visual", present: ["ma", "tuni"], text: "বসার ঘরে মা আর টুনি।" }, { kind: "action", who: i % 2 ? "ma" : "tuni", do: "give", thing: "key", text: "চাবিটা হাতে তুলে নেয়।" },
      ...(i === 2 ? [{ kind: "sfx", text: "door knock" }, { kind: "react", who: "tuni", do: "worry", text: "টুনি চিন্তায় পড়ে।" }] : []),
      ...(i < 3 ? [{ kind: "line", who: "tuni", mood: "nervous", text: more[(i + k) % 3] }] : []), { kind: "line", who: i % 2 ? "ma" : "tuni", mood: i === 3 ? "sad" : "neutral", text: said[k][i] }] })),
  });
  const shelf = [synth(0, ["horror"]), synth(1, ["horror", "mystery"]), synth(2, ["mystery"]), synth(3, ["comedy"]), synth(4, ["family"])];
  const badOnes = shelf.map((s) => lib.stockProblems(s)).filter((w) => w.length);
  ok(!badOnes.length, `the made-up scripts pass the stock's rules ${JSON.stringify(badOnes)}`);
  const spoilt = structuredClone(shelf[0]); (spoilt.sections[1].items[1] as { who?: string }).who = "nobody"; spoilt.sections[2].items.at(-1)!.text = "আমার 5 টাকা চাই এখনই দাদু";
  const other = structuredClone(shelf[1]); for (const i of other.sections.flatMap((x) => x.items)) if (i.kind === "line" && more.includes(i.text!)) i.text = i.text!.split(" ").reverse().join(" ").replace(/[।,?]/g, "");
  ok(lib.stockProblems(spoilt).length >= 2 && lib.readStock([JSON.stringify(shelf[0]), `\`\`\`json\n${JSON.stringify([{ ...shelf[0], id: "S30-950", title: "অন্য নাম" }, other])}\n\`\`\``]).good.map((s) => s.id).join() === `${shelf[0].id},${other.id}`, "an unknown doer and a digit are refused, a twin is left out, fences are read through");

  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "stock-check-"));
  const stockFile = path.join(dir, "stock.json"), put = (l: unknown[]) => { fs.writeFileSync(stockFile, JSON.stringify(l)); fs.utimesSync(stockFile, new Date(), new Date(Date.now() + 1000 * l.length)); };
  put(shelf);
  Object.assign(process.env, { DEMO_MODE: "1", DEMO_STORE: path.join(dir, "store.json"), STOCK_FILE: stockFile, STOCK_PICKS_PER_MINUTE: "50" });
  const demo = await import("../src/lib/demo"), store = await import("../src/lib/demo/store");
  ok(demo.isDemo(), "the stock is tried in demo mode");
  store.tx((db) => { for (const id of ["u1", "u2", "u3", "u4"]) db.profiles.push({ id, email: `${id}@test`, full_name: id, plan: "free", credits: 0, free_trial_used: false }); });
  const { pickStock, linkStock, countStockReel } = await import("../src/lib/stock/pick");
  const { storyFor, anotherAsk } = await import("../src/lib/stock");
  const { fromStock } = await import("../src/lib/stock/timeline");
  ok((await pickStock("u1", 30, ["horror", "mystery"]))?.id === shelf[1].id, "the script with all the chosen kinds comes first");
  const pair = await Promise.all([pickStock("u1", 30, ["horror", "mystery"]), pickStock("u1", 30, ["horror", "mystery"])]);
  ok(new Set(pair.map((s) => s?.id)).size === 2 && pair.every((s) => s && s.id !== shelf[1].id), "then those with any of them, and two picks at the same moment get two different ones");
  ok(await pickStock("u1", 30, ["horror", "mystery"]) === null && await pickStock("u1", 70, []) === null, "nothing left is said, never a repeat");
  await linkStock("u1", "p1", shelf[1].id); await countStockReel("p1"); await countStockReel("p1"); await countStockReel("p-unknown");
  const madeOf = store.read((db) => db.stock_shown.filter((x) => x.counted_at).map((x) => x.script_id));
  ok(madeOf.join() === shelf[1].id, "a reel made is counted once, for the script the draft holds");
  const firsts = []; for (let i = 0; i < 4; i++) firsts.push((await pickStock("u2", 30, []))?.id);
  ok(!firsts.includes(shelf[1].id) && (await pickStock("u2", 30, []))?.id === shelf[1].id, "no kind chosen: any script, the one with a reel made from it last");
  process.env.STOCK_PICKS_PER_MINUTE = "2"; await pickStock("u3", 30, []); await pickStock("u3", 30, []);
  let stop = 0; try { await pickStock("u3", 30, []); } catch (e) { stop = (e as { status: number }).status; }
  ok(stop === 429, "picking has a limit of its own"); process.env.STOCK_PICKS_PER_MINUTE = "50";

  const st = fromStock(shelf[1] as never, "lightShadow", () => "v"), lines = shelf[1].sections.flatMap((s) => s.items).filter((i) => i.kind === "line").map((i) => i.text);
  ok(spoken(st).join("|") === lines.join("|") && st.writer === "ai" && plan.approvalBlock(st, "") === null, "a ready script says its own lines and can be made into a reel");
  ok(st.scenes.flatMap((s) => s.acts ?? []).length === 4 && st.scenes.flatMap((s) => s.reacts ?? []).length === 1 && st.scenes.some((s) => (s.sounds ?? []).some((x) => x.name === "door knock" && x.layers.length === 2)) && st.characters.length === 2 && st.characters[0].top === "saree" && st.scenes.every((s) => /^living: /.test(s.place?.detail ?? "")), "its actions, reaction, sound, clothes and place are in the timeline as written");

  // ── a draft that is being made into a reel does not change under it ──
  {
    const { saveDraft } = await import("../src/lib/draft-save"), { saveStaged } = await import("../src/lib/jobs/reel"), { chargeDemoReel, refundDemoReel } = await import("../src/lib/demo/api");
    const other = fromStock(shelf[2] as never, "lightShadow", () => "v");
    store.tx((db) => { db.profiles.find((p) => p.id === "u1")!.credits = 5; db.projects.push({ id: "race", user_id: "u1", title: "a", prompt: "p", template: "lightShadow", aspect_ratio: "9:16", language: "bn", timeline: st, stage: "script", rewrites: 0, created_at: store.now(), updated_at: store.now() }); });
    const row = () => store.read((db) => db.projects.find((p) => p.id === "race")!), title = () => (row().timeline as typeof st).title;
    const code = async (f: () => Promise<unknown>) => { try { await f(); return 200; } catch (e) { return (e as { status?: number }).status ?? 500; } };
    const late = () => saveDraft("u1", "race", { timeline: other, title: other.title, rewrites: 1 }, st);
    chargeDemoReel("u1", "race");
    ok(await code(late) === 409 && title() === st.title && row().rewrites === 0, "a rewrite that ends after the reel was ordered is refused and not counted");
    ok(await code(() => saveDraft("u1", "race", { timeline: other, title: other.title })) === 409 && typeof anotherAsk({ ...row(), prompt: "x" } as never, {} as never) === "string", "so is another story");
    await saveStaged({ user_id: "u1", project_id: "race" }, st);
    ok(await code(late) === 409 && row().stage === "approved" && title() === st.title, "a rewrite that ends after the staging does not touch the paid reel");
    await saveStaged({ user_id: "u1", project_id: "race" }, other);
    ok(title() === st.title && row().versions?.length === 1, "a second staging of the same reel does not replace the first");
    refundDemoReel("u1", "race"); store.tx((db) => { Object.assign(db.projects.find((p) => p.id === "race")!, { stage: "script", timeline: other }); });
    ok(await code(late) === 409 && title() === other.title, "a rewrite of a script that was replaced meanwhile is dropped");
    store.tx((db) => { db.projects.find((p) => p.id === "race")!.timeline = st; });
    ok(await code(late) === 200 && title() === other.title && row().rewrites === 1, "and with nothing in between it is saved and counted");
  }

  answer = good; calls.length = 0;
  const ask = { template: "lightShadow" as const, language: "bn" as const, seconds: 30 as const, genres: ["comedy" as const] };
  const one = await storyFor("u4", ask, { credits: 0 }), spent = () => store.read((db) => db.ai_calls.filter((c) => c.user_id === "u4").length);
  ok(one.source === "stock" && !calls.length && spent() === 0, "a ready story costs no AI call and nothing of the daily allowance");
  const next = await storyFor("u4", ask, { credits: 0 });
  ok(next.scriptId === null && calls.length > 0 && spent() === 1 && next.timeline.production?.genre.join() === "comedy" && next.timeline.writer === "ai", "none left: one is written live, counted as one draft");
  const again = anotherAsk({ stage: "script", prompt: one.prompt, template: "lightShadow" }, {} as never);
  ok(typeof again === "object" && again.genres.join() === "comedy" && typeof anotherAsk({ stage: "approved", prompt: one.prompt, template: "lightShadow" }, {} as never) === "string" && typeof anotherAsk({ stage: "script", prompt: own, template: "lightShadow" }, {} as never) === "string", "another one: for a draft of ours only, never for a reel or the user's own script");
  const { LEADS, OBJECTS, PLACES, TURNS, liveIdea } = await import("../src/lib/stock/live");
  ok([LEADS, OBJECTS, PLACES, TURNS].every((l) => new Set(l).size >= 60 && new Set(l).size === l.length) && new Set(Array.from({ length: 50 }, () => liveIdea(["horror"]).topic)).size === 50, `a live story starts from its own person, object, place and turn (${[LEADS, OBJECTS, PLACES, TURNS].map((l) => l.length).join(", ")})`);
  fs.rmSync(dir, { recursive: true, force: true });

  server.close(); server.closeAllConnections();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll story checks passed");
  process.exit(failed ? 1 : 0);
};
void main();
