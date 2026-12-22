/**
 * The story steps, against a fake AI (no key, no spending):  npm run check:story
 *  - a pasted script is said word for word, in order, by its own people, whatever the model returns;
 *  - an idea is written by the story model in English and retold in Bangla; anything that goes wrong goes to the main writer;
 *  - a busy provider is waited for, an empty balance is reported, and a sample story can never be charged for.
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

  // ── too long: never cut without a yes ──
  const long = Array.from({ length: 16 }, (_, i) => `রাফি: এটা হলো ${["প্রথম", "দ্বিতীয়", "তৃতীয়"][i % 3]} কথা নম্বর ${i + 1} যেটা আমি অনেকক্ষণ ধরে তোমাকে বলতে চাচ্ছিলাম ভাই, শোনো একটু।`).join("\n");
  const fit = plan.scriptFit(plan.readInput(long), 70);
  ok(!fit.fits && fit.canCut && fit.dropped.length > 0 && fit.seconds <= 70 && fit.lines[0].n === 1 && fit.lines.at(-1)!.n === 16, `a ${Math.round(fit.fullSeconds)} s script: ${fit.dropped.length} whole lines would go, never the first or the last`);
  const base = { topic: long, template: "stickman" as const, language: "bn" as const, targetSeconds: 30, limit: 70 };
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
  const script = (l: string[], tail = "") => ({ title: l[0], format: "30-second", notes: [], sections: [0, 1, 2].map((k) => { const name = ["The Hook", "The Trouble", "The Payoff"][k], t = tail ? ` ${k + 1}: ${name}` : ""; return { start: k * 10, end: k * 10 + 10, name, items: [{ kind: "visual", text: `Wide shot of an office at night, Rafi at a desk.${t}` }, { kind: "action", text: `Rafi drops a file.${t}` }, { kind: "sfx", text: `A loud thud.${t}` }, { kind: "line", who: k === 1 ? "boss" : "rafi", how: "panting", text: `${l[k]}${t}` }] }; }) });
  const EN = ["Sir, tomorrow is Friday, nobody works on Friday here!", "That is why the office is quiet, so you will work twice.", "Then who will switch the lights off for both of us, sir?"];
  const BN = ["স্যার, কাল তো শুক্রবার, কেউ কাজ করে না!", "তাই তো অফিস ফাঁকা, তুমি দ্বিগুণ কাজ করবে।", "তাহলে লাইট বন্ধ করবে কে, স্যার?"];
  const kindOf = (r: Req) => (/RETELL, never translate/.test(r.messages[0].content) ? "retell" : /story analyst/.test(r.messages[0].content) ? "analysis" : "writer");
  const retold = (r: Req) => { const items = (JSON.parse(r.messages[1].content) as { items: { i: number; kind: string; text: string }[] }).items; let k = 0; return { title: "শুক্রবার", names: { rafi: "রাফি", boss: "বস" }, items: items.map((it) => ({ i: it.i, text: it.kind === "line" ? BN[k++] : "রাতের অফিস" })) }; };
  const good = (r: Req): Reply => { const k = kindOf(r), glm = r.model === "glm"; return { json: k === "retell" ? retold(r) : k === "analysis" ? report(glm) : script(glm ? EN : BN, glm ? "tail" : "") }; };
  const idea = { topic: "অফিসের বস আর কর্মচারী", template: "stickman" as const, language: "bn" as const, targetSeconds: 30, as: "idea" as const };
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

  server.close(); server.closeAllConnections();
  console.log(failed ? `\n${failed} check(s) failed` : "\nAll story checks passed");
  process.exit(failed ? 1 : 0);
};
void main();
