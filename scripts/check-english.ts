/**
 * English that is read, spoken and set right, without a server, a key or a call:  npm run check:english
 *  - numbers, money, dates and times are said as people say them; the caption keeps the customer's figures;
 *  - screenplay headings, HOOK/BODY/CTA, titles with a dot and names on a row of their own are understood, and every
 *    word of a pasted script is either said or shown as left out;
 *  - a story that does not play in Bangladesh gets no Bangladeshi place, clothes, writing or money;
 *  - people of one kind get voices of their own, and nobody's skin follows from their part;
 *  - as many Bangla scripts come out exactly as they did before (digests made with the code before English was added).
 */
import { craftFor } from "../src/lib/director/craft";
import { englishCraft } from "../src/lib/director/craft-en";
import { createHash } from "node:crypto";
import { SceneTimelineSchema, type SceneTimeline, type TemplateId } from "../src/remotion/schema";
import { DOC_EXAMPLE_EN, docFormatRules, toldAbout, saidAloud } from "../src/lib/director/scriptdoc";
import { analysisPrompt, offlineAnalysis } from "../src/lib/director/analysis";
import { speakNumbers } from "../src/lib/director/numbers";
import { docFromLines, putLinesBack } from "../src/lib/director/pasted";
import { budgetBrief, lengthBudget, readInput, saysExactly, scriptFit, scriptSeconds } from "../src/lib/director/plan";
import { runStudio, type Caller } from "../src/lib/studio";
import { abroad, recipeSystem } from "../src/lib/studio/casting";
import { recipeFor } from "../src/lib/studio/sets";
import { castVoices, clashes, resolveBase } from "../src/lib/voice/cast";
import { worldLine, worldOf, truePlace } from "../src/lib/world";
import { captionPhrases, latinCaption, latinEm } from "../src/remotion/components/Overlays";
import { ensureStaging } from "../src/remotion/stage/direct";
import { STAFF, worldCaller } from "../src/lib/studio/staff";

let failed = 0, good = 0;
const ok = (c: unknown, what: string) => { if (c) good++; else { failed++; console.log(`FAIL ${what}`); } };
const part = (name: string) => console.log(`-- ${name} (${good} ok so far)`);
const BN = /[\u0980-\u09ff\u09f3]/;
const HOME_ONLY = /\b(?:lungi|saree|sari|panjabi|kameez|salwar|gamcha|jilapi|rickshaw|taka|dhaka|bangladeshi?)\b/i;

// ───────────── a line about somebody is told, not said by them ─────────────
part("told about");
for (const [t, n, w] of [["কৃষক কোদাল দিয়ে মাটি কোপায়।", "কৃষক", true], ["নীলার ভাই ফুল আনে।", "নীলা", true], ["আমি রহিম, আসেন ভাই।", "রহিম", false], ["আমার নাম মিনা।", "মিনা", false], ["ওই, রিমোট কই থুইছস?", "নানা", false], ["Emma opens the oven.", "Emma", true], ["Sam's boat drifts away.", "Sam", true], ["I'm Emma and I cook.", "Emma", false], ["The samosa is hot.", "Sam", false], ["Give me that!", "Sam", false]] as const) ok(toldAbout(t, n) === w, `told about ${n}: ${t}`);

part("said aloud");
for (const [t, names, w] of [
  ["I ran to the mirror and screamed. My dad came in.", ["Ollie"], false], ["My sister said she could cut my hair.", ["Ollie", "Nadia"], false], ["Gus tipped his hat and said, ticket, please.", ["Gus"], false], ["আমি এক পায়ে জুতা পরে দৌড় দিলাম।", ["আমি"], false],
  ["You won't believe what my cat did this morning, friends.", ["Mia"], true], ["বন্ধুরা, আজ তোমাদের একটা গোপন কথা বলি।", ["রিনা"], true], ["রিনা বলল, তুমি কোথায় যাচ্ছ?", ["রিনা"], false], ["The bus rolls onto solid ground.", ["Maya"], false],
] as [string, string[], boolean][]) ok(saidAloud(t, t, names) === w, `${w ? "said" : "told"}: ${t}`);

{ // the same rule where a model staged the user's script and gave a told line to somebody
  const doc = (text: string) => ({ title: "x", sections: [{ start: 0, end: 5, name: "One", place: "", items: [{ kind: "line", who: "gus", how: "", text, sound: "" }] }] }) as never, who = (text: string) => putLinesBack(doc(text), [{ n: 1, label: "", narration: false, text }], [{ id: "gus", name: "Gus" }], 5).doc.sections[0].items.find((i) => i.kind === "line")?.who;
  ok(who("Gus tipped his hat and said, ticket, please.") === "narrator", "a told line a model gave to Gus is told"); ok(who("Do you have a ticket, my friend?") === "gus", "a line said to somebody stays with who says it");
}

// ───────────── numbers ─────────────
part("numbers");
const NUMBERS: [string, string][] = [
  ["It cost $40.", "It cost forty dollars."], ["£20 and €15", "twenty pounds and fifteen euros"], ["$1", "one dollar"], ["$0.99", "ninety-nine cents"], ["I paid $3.50 for it", "I paid three dollars fifty for it"],
  ["$1.5 million", "one point five million dollars"], ["$5k", "five thousand dollars"], ["a $5 bill", "a five dollar bill"], ["$20-30", "twenty to thirty dollars"], ["৳500", "five hundred taka"],
  ["at 3:45 a.m.", "at three forty-five a.m."], ["at 3:00.", "at three o'clock."], ["3:00 pm", "three pm"], ["3:05", "three oh five"], ["half past 6", "half past six"],
  ["the 1st of May", "the first of May"], ["on 5 May", "on the fifth of May"], ["May 5, 2026", "May fifth, twenty twenty-six"], ["12/25/2026", "December twenty-fifth twenty twenty-six"],
  ["in 2026", "in twenty twenty-six"], ["2007", "two thousand seven"], ["1905 and 1900", "nineteen oh five and nineteen hundred"], ["in the 1990s", "in the nineteen nineties"], ["the '80s", "the eighties"], ["2050 people came", "two thousand fifty people came"],
  ["1,000,000 people", "one million people"], ["1M views", "one million views"], ["5'10\" tall", "five foot ten tall"], ["42nd Street", "forty-second Street"], ["21st", "twenty-first"],
  ["Call 911", "Call nine one one"], ["Dial 999 now", "Dial nine nine nine now"], ["555-0142", "five five five zero one four two"], ["10%", "ten percent"], ["room 101", "room one oh one"], ["Room 1408", "Room fourteen oh eight"],
  ["10-15 minutes", "ten to fifteen minutes"], ["we won 3-2", "we won three two"], ["a 10-year-old", "a ten-year-old"], ["20°C", "twenty degrees Celsius"], ["60 mph", "sixty miles an hour"], ["3/4", "three quarters"], ["2½ hours", "two and a half hours"],
  ["24/7", "twenty-four seven"], ["#1 rule", "number one rule"], ["No. 5", "number five"], ["-5 degrees", "minus five degrees"], ["1,234.56", "one thousand two hundred thirty-four point five six"],
];
for (const [w, said] of NUMBERS) { const got = speakNumbers(w, "en"); ok(got === said, `"${w}" is said "${said}", not "${got}"`); }
for (const [w] of NUMBERS) { const s = `Ben: I tell you, ${w} and that is it.`, r = readInput(s, "script"); ok(r.lines[0]?.text.includes(w), `the caption keeps "${w}" (${r.lines[0]?.text})`); }

// ───────────── pasted scripts ─────────────
part("pasted scripts");
/** what is typed → who says what ("N" the narrator, "?" nobody named), and what is not said */
const PASTES: [string, [string, string][], string[]][] = [
  ["INT. OFFICE - DAY\nKaren: Who microwaved fish again?\nDave: It was a tuna melt.", [["Karen", "Who microwaved fish again?"], ["Dave", "It was a tuna melt."]], ["INT. OFFICE - DAY"]],
  ["EXT. BEACH - SUNSET\nMia runs into the water.\nMIA\nWait for me!\nDAD\nI am waiting. In the car.", [["MIA", "Wait for me!"], ["DAD", "I am waiting. In the car."]], ["Mia runs into the water."]],
  ["INT. ROADSIDE DINER - NIGHT. Rain on the windows. A waitress wipes the counter.\n\nROSA\n(not looking up)\nWe're closed.\n\nMAN\nThe sign says open.\nIt always says open.\n\nRosa turns the sign around.\n\nROSA (CONT'D)\nNot tonight.", [["ROSA", "We're closed."], ["MAN", "The sign says open."], ["MAN", "It always says open."], ["ROSA", "Not tonight."]], ["not looking up", "Rosa turns the sign around."]],
  ["Int. kitchen - morning\nBen: Toast?\nAva: Burnt.", [["Ben", "Toast?"], ["Ava", "Burnt."]], ["Int. kitchen - morning"]],
  ["HOOK (0-3s): Your phone is lying to you.\nBODY: The battery percentage is a guess.\nCTA: Follow for part two.", [["?", "Your phone is lying to you."], ["?", "The battery percentage is a guess."], ["?", "Follow for part two."]], ["BODY", "CTA"]],
  ["HOOK\nYour phone is lying to you.\nBODY\nThe battery percentage is a guess.\nCTA\nFollow for part two.", [["?", "Your phone is lying to you."], ["?", "The battery percentage is a guess."], ["?", "Follow for part two."]], ["HOOK"]],
  ["0-3s HOOK: Stop scrolling.\n3-10s BODY: This cat pays rent.\n10-15s CTA: Follow him.", [["?", "Stop scrolling."], ["?", "This cat pays rent."], ["?", "Follow him."]], []],
  ["VO: He never came back.\nVoiceover: But his dog did.\n[SFX: door creaks]\nOn screen text: 3 years later", [["N", "He never came back."], ["N", "But his dog did."]], ["SFX: door creaks", "On screen text: 3 years later"]],
  ["KAREN: No.\nDR. SMITH: Yes.\nMom (whispering): Go.\nMan #2: What?\nO'Brien: Hi.\nMary-Jane: Bye.", [["KAREN", "No."], ["DR. SMITH", "Yes."], ["Mom", "Go."], ["Man #2", "What?"], ["O'Brien", "Hi."], ["Mary-Jane", "Bye."]], ["whispering"]],
  ["NARRATOR\nThe town slept.\n\nBEN\nI didn't.", [["N", "The town slept."], ["BEN", "I didn't."]], []],
  ["Title: The Lift\nCast: Ben, Ava\nBen: Going up?\nAva: Always.\nThe doors close.", [["Ben", "Going up?"], ["Ava", "Always."]], ["Title: The Lift", "The doors close."]],
  ["I yelled for help.\nSTOP\nNobody came to the door.\nThen the light went out.", [["?", "I yelled for help."], ["?", "STOP"], ["?", "Nobody came to the door."], ["?", "Then the light went out."]], []],
  ["Plot twist: the dog was the landlord.\nHere is what happened next: he raised the rent.\nShe said: no way.", [["?", "Plot twist: the dog was the landlord."], ["?", "Here is what happened next: he raised the rent."], ["?", "She said: no way."]], []],
];
const flat = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\u0980-\u09ff]+/gu, " ").trim().split(" ").filter(Boolean);
for (const [text, want, unsaid] of PASTES) {
  const r = readInput(text), name = text.split("\n")[0].slice(0, 40), got = r.lines.map((l) => [l.label || (l.narration ? "N" : "?"), l.text]);
  ok(r.kind === "script" && JSON.stringify(got) === JSON.stringify(want), `"${name}" is read as ${JSON.stringify(got)}`);
  ok(unsaid.every((u) => r.unsaid.some((x) => x.includes(u))), `"${name}": left out and shown: ${JSON.stringify(r.unsaid)}`);
  // every word the customer wrote is said by somebody, names somebody, or stands among what is not said
  const have = new Set(flat([...r.lines.flatMap((l) => [l.label, l.text]), ...r.unsaid, ...(r.lines.some((l) => l.narration) ? ["narrator vo voiceover"] : []), "cont d"].join(" "))), lost = flat(text).filter((w) => !have.has(w));
  ok(!lost.length, `"${name}": these words went missing: ${lost.join(" ")}`);
  const fit = scriptFit(r, 70), doc = docFromLines(fit.lines, "x", [], scriptSeconds(r, fit, 70)).doc;
  ok(saysExactly(doc.sections.flatMap((s) => s.items).filter((i) => i.kind === "line").map((i) => ({ voiceover: i.text })), r.lines), `"${name}" is spoken with its exact words`);
}
const BRIEFS = ["Two roommates in a Chicago apartment argue about who ate the last slice of pizza. It is snowing outside.", "A knight is afraid of horses. He enters a race.", "A nervous dad takes his first surf lesson from his ten year old daughter, and she is a brutal teacher.", "Funny story about a cat who runs an office. The cat fires everyone.", "Horror. A babysitter hears a voice on the monitor. There is no baby.", "A video about a girl who finds a message in a bottle. It was written by her future self.", "Top 5 facts about octopuses"];
for (const b of BRIEFS) ok(readInput(b).kind === "prose", `a wish is not read aloud: "${b.slice(0, 40)}"`);
for (const s of ["A fisherman caught a golden fish in his net. The fish wept, so he let it go. He never fished again.", "A rocket lifts off with a cat on board. The cat presses a button. The ship spins. It lands on the moon.", "I told her she should leave. She said the house was hers. I had the papers in my coat the whole time, and my brother was already at the door with a truck.", "A man walked into my shop last winter. He bought every clock I had. Then he asked me what time it was."]) ok(readInput(s).kind === "script", `a told story is a script: "${s.slice(0, 40)}"`);
const en30 = lengthBudget(30, 22, "en"), bn30 = lengthBudget(30, 22);
ok(en30.words >= 70 && en30.words <= 90 && en30.words > bn30.words, `30 s hold ${en30.words} English and ${bn30.words} Bangla words`);

// ───────────── the story's country ─────────────
part("countries and places");
const enWorld = (s: string) => worldOf({ language: "en" }, s), bnWorld = (s: string) => worldOf({ language: "bn" }, s).country;
for (const [s, c] of [["Two roommates in a Chicago apartment argue.", "us"], ["A London bus stops. £3 please", "gb"], ["A knight is afraid of horses.", "xx"], ["Jordan: Hi\nAustin: Hello.\nDallas (loud): What", "xx"], ["Mr. England opens the door", "xx"], ["French fries on my Chinese phone", "xx"], ["A rickshaw in Dhaka. The driver wants fifty taka.", "bd"]] as const) ok(enWorld(s).country === c, `"${s.slice(0, 40)}" plays in ${c}, not ${enWorld(s).country}`);
for (const [s, c] of [["নিউ ইয়র্কে এক সন্ধ্যা। সামির একা হাঁটছে।", "us"], ["দৃশ্য ১: লন্ডনের রাস্তা, রাত\nরাফি: ঠান্ডা!", "gb"], ["ভাই দুবাইয়ে থাকে। টাকা পাঠায়।", "bd"], ["রাফি: আমি সৌদি যাব।", "bd"], ["অফিসে বস", "bd"]] as const) ok(bnWorld(s) === c, `"${s.slice(0, 30)}" plays in ${c}, not ${bnWorld(s)}`);
ok(worldLine(worldOf({ language: "bn" })) === "", "a story at home adds nothing to a prompt");
ok(worldOf({ language: "en" }).country === "xx", "an English reel that names no country plays nowhere in particular");
for (const m of ["narrated-story", "dialogue-sketch", "explainer", "monologue"] as const) for (const comic of [true, false]) { const c = englishCraft(craftFor(m, lengthBudget(30, 22, "en"), comic)); ok(!/[\u0980-\u09ff]|Banglad|Dhaka|tea stall/.test(c) && c.length > 0.9 * craftFor(m, lengthBudget(30, 22, "en"), comic).length, `the craft of a ${m} is all English and nothing fell out of it`); }
const PLACES: [string, string, boolean, string?][] = [
  ["Chicago apartment living room", "living", true, "night"], ["suburban kitchen", "kitchen", true], ["a suburban street in Ohio", "street", false], ["London high street in the rain", "street", false], ["New York subway platform", "other", true],
  ["roadside diner", "restaurant", true, "night"], ["English pub", "restaurant", true], ["coffee shop", "restaurant", true], ["high school hallway", "other", true], ["high school gym, basketball final", "gym", true], ["front porch of a farmhouse", "other", false],
  ["supermarket aisle", "shop", true], ["campsite in the woods", "other", false, "night"], ["Cornwall beach, surf", "other", false], ["backyard barbecue", "park", false], ["the driveway", "other", false], ["airport gate", "other", true],
  ["snowy cabin", "living", true, "night"], ["Sydney harbour", "river", false], ["Lagos market", "market", false], ["rocket launch pad", "other", false], ["desert highway petrol station", "other", false], ["suburban church hall", "other", true], ["courtroom", "other", true], ["ski slope", "other", false],
];
const DESHI = /dhaka|bazaar|village|banyan|ghat|tea_stall|rickshaw|cng|mosque|nouka|launch_(?:ghat|cabin)|wedding_hall|haat|paddy|upazila/;
for (const [name, kind, indoor, time] of PLACES) {
  const w = enWorld(name), id = truePlace(recipeFor({ name, kind, indoor, time: time ?? "day", backdrop: indoor ? "none" : "city", pieces: [] } as unknown as Parameters<typeof recipeFor>[0], [], undefined, w.country).id, w);
  ok(w.country !== "bd" && !DESHI.test(id), `"${name}" is drawn as ${id}`);
}

// ───────────── prompts ─────────────
part("prompts");
const styles: TemplateId[] = ["clay", "notebookDoodle", "retro3d"], away = enWorld("Two roommates in a Chicago apartment");
for (const s of styles) { const p = analysisPrompt(s, "en"), r = recipeSystem(s, away, "en"); ok(!BN.test(p) && /WORLD/.test(p), `${s}: the English analysis prompt has no Bangla in it and asks for the world`); ok(!BN.test(r) && !/Bangla cartoon|lungi, panjabi|gamcha/.test(r) && !HOME_ONLY.test(r.slice(r.indexOf("Example"))), `${s}: the cast designer is shown nobody in a lungi`); }
for (const [what, text] of [["format rules", docFormatRules(30, en30, "English")], ["budget", budgetBrief(en30)], ["example", JSON.stringify(DOC_EXAMPLE_EN)]] as const) ok(!BN.test(text) && !/jilapi|rafi/i.test(text), `${what}: English`);

// ───────────── whole reels through the studio, with nobody to ask ─────────────
type Told = { name: string; people: [string, string, "male" | "female", string][]; scenes: [string, string, string][] };
const reelOf = (s: Told, template: TemplateId = "clay"): SceneTimeline => SceneTimelineSchema.parse({
  title: s.name, template, language: "en", theme: {}, characters: s.people.map(([id, name, gender, age]) => ({ id, name, gender, age, ...(gender === "female" ? { top: "saree" } : { top: "panjabi", bottom: "lungi" }) })),
  scenes: s.scenes.map(([speaker, voiceover, shot], i) => ({ id: `s${i + 1}`, headline: "", subtext: "", voiceover, speaker, narrated: !speaker, durationSec: 4, shot })),
});
const REELS: Told[] = [
  { name: "The Last Slice", people: [["marcus", "Marcus", "male", "adult"], ["theo", "Theo", "male", "adult"], ["mr_hall", "Mr. Hall", "male", "adult"]], scenes: [["marcus", "Somebody ate my pizza.", "Night. A Chicago apartment living room, snow at the window. Marcus holds an empty pizza box."], ["theo", "It was a cry for help.", "Theo sits on the sofa."], ["mr_hall", "Rent is due. It was good pizza.", "Mr. Hall stands at the door."]] },
  { name: "Grandma Drives", people: [["ruth", "Grandma Ruth", "female", "old"], ["lily", "Lily", "female", "child"], ["lee", "Officer Lee", "male", "adult"]], scenes: [["lee", "Ma'am, do you know how fast you were going?", "A street in Ohio. Officer Lee stands by the car."], ["ruth", "Young man, I sent $40 to be here on time.", "Ruth sends the payment on her phone: the phone screen shows the money transfer app."], ["lily", "She is eighty-one.", "Lily looks out of the back seat."]] },
  { name: "Closing Time", people: [["rosa", "Rosa", "female", "adult"], ["hank", "Hank", "male", "old"]], scenes: [["hank", "The usual, please.", "A roadside diner at night. Hank, a farmer, sits at the counter."], ["rosa", "You always say that.", "Rosa reads a text message on her phone screen: the chat shows a new message."], ["hank", "And you always bring it.", "Hank smiles."]] },
];
const DRAWN_HOME = /^(?:lungi|saree|panjabi|salwar|dhoti|fotua|kurti|rickshaw|muktijoddha|school_girl_kameez|baul|fakir|peshwaz)/;
const strings = (v: unknown, at = "", out: [string, string][] = []): [string, string][] => { if (typeof v === "string") out.push([at, v]); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) strings(x, `${at}.${k}`, out); return out; };
const quiet = async <T,>(f: () => Promise<T>): Promise<T> => { const c = { ...console }; console.log = console.info = console.warn = console.error = () => undefined; try { return await f(); } finally { Object.assign(console, c); } };
/** everything a drawn person is dressed from: the fields, the recipe and the composed figure */
const wornIn = (t: SceneTimeline): string[] => t.characters.flatMap((c) => { const x = c as { recipe?: { garments?: { what: string }[] }; figure?: Record<string, unknown> }; return [c.top, c.bottom, ...(x.recipe?.garments ?? []).map((g) => g.what), ...["head", "upper", "lower", "drape"].flatMap((k) => strings(x.figure?.[k]).map(([, v]) => v))]; }).filter((x): x is string => typeof x === "string" && !!x);
const setsOf = (t: SceneTimeline): string[] => ((t.staging as unknown as { sets?: { recipe?: { id?: string } }[] })?.sets ?? []).map((x) => x.recipe?.id ?? "").filter(Boolean);
const heardOf: string[] = [];
const deaf: Caller = async (_role, req) => { heardOf.push(...req.messages.map((m) => m.content)); return "not an answer"; };
async function reels() {
  part("whole reels");
  for (const s of REELS) for (const style of ["clay", "halftoneComic"] as TemplateId[]) {
    const raw = reelOf(s, style), t = ensureStaging((await quiet(() => runStudio(raw, worldCaller(deaf, raw), { budgetMs: 20_000 }))).timeline), name = `${s.name} (${style})`;
    const bangla = strings(t).filter(([, v]) => BN.test(v)); ok(!bangla.length, `${name}: no Bangla letter or taka sign in the reel: ${bangla.slice(0, 3).map(([k, v]) => `${k}=${v.slice(0, 40)}`).join(" | ")}`);
    ok(!strings(t).some(([k, v]) => /\.kit$/.test(k) && v === "money"), `${name}: no payment app with a taka sign`);
    ok(!strings(t).some(([k, v]) => /\.people\.\d+\.name$/.test(k) && /\b(?:Rina|Sumi|Tania|Mitu|Shapla|Najma|Popy|Laboni|Ruma|Jui|Raju|Babu|Sajal|Tuhin|Mamun|Robin|Shuvo|Kamal|Jashim|Noyon|Ammu|Abbu|Apu|Bhaiya|Khala|Mama|Dadu|Nanu)\b/.test(v)), `${name}: nobody on a phone has a Bangladeshi filler name: ${strings(t).filter(([k]) => /\.people\.\d+\.name$/.test(k)).map(([, v]) => v).join(", ")}`);
    const clothes = wornIn(t);
    ok(!clothes.some((x) => DRAWN_HOME.test(x) || /\b(?:lungi|saree|sari|panjabi|kameez|gamcha)\b/i.test(x)), `${name}: nobody wears a lungi or a sari: ${clothes.join(", ")}`);
    ok(t.characters.every((c) => !/Bangladeshi/.test(c.voice ?? "")), `${name}: no Bangladeshi voices: ${t.characters.map((c) => c.voice).join(" | ")}`);
    const sets = setsOf(t); ok(sets.length > 0 && sets.every((x) => !DESHI.test(x)), `${name}: places: ${sets.join(", ")}`);
  }
  // and the other way round: an English reel that does play in Dhaka keeps its people's clothes
  const dhaka = reelOf({ name: "Dhaka Morning", people: [["karim", "Karim", "male", "adult"]], scenes: [["karim", "Fifty taka, not less.", "Morning in Old Dhaka. Karim stands by a tea stall in his lungi."]] }), there = ensureStaging((await quiet(() => runStudio(dhaka, null, { budgetMs: 20_000 }))).timeline);
  ok(wornIn(there).some((x) => DRAWN_HOME.test(x)), `an English story in Dhaka keeps the lungi: ${wornIn(there).join(", ")}`);
  ok(heardOf.length > 0 && !heardOf.some((x) => /of a short Bangla cartoon reel/.test(x)), `no role is told that this is a Bangla reel (${heardOf.length} messages)`);
  const home = { language: "bn" } as SceneTimeline; ok(worldCaller(deaf, home) === deaf && Object.values(STAFF).length > 5, "a Bangla reel asks its staff in the same words as before");
}

// ───────────── voices and skin ─────────────
part("voices and skin");
const men = (ages: string[]) => ages.map((age, i) => ({ id: `m${i}`, gender: "male" as const, age }));
for (const country of [undefined, "us", "gb"]) for (const ages of [["adult", "adult", "adult"], ["young", "adult", "old"], ["old", "adult", "adult"]]) {
  const r = castVoices(men(ages), { lang: "en", suppliers: ["edge"], ...(country ? { country } : {}) }), v = men(ages).map((m) => r.voices[m.id]);
  ok(new Set(v.map((x) => x.base)).size === 3 && !clashes(r.voices).length, `three men (${ages}) in ${country ?? "no country"}: ${v.map((x) => x.base).join(", ")}`);
  ok(v.every((x) => !!resolveBase(x.base, ["edge"])), "each of them can be spoken");
}
{
  // the same two people in 200 casts, one the hero and one the villain: nobody's tone may lean on the part
  const light = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11) / 2.55, sum = { hero: 0, villain: 0 }, tones = new Set<string>();
  for (let i = 0; i < 200; i++) {
    const t = reelOf({ name: `Story ${i}`, people: [["hero", "Hero", "male", "adult"], ["villain", "Villain", "male", "adult"]], scenes: [["hero", "Stop.", ""]] });
    for (const c of abroad(t, t.characters, worldOf(t))) { sum[c.id as "hero"] += light(c.skin!) / 200; tones.add(c.skin!); }
  }
  ok(Math.abs(sum.hero - sum.villain) <= 5, `200 casts: heroes ${sum.hero.toFixed(1)}, villains ${sum.villain.toFixed(1)} of 100 light`); ok(tones.size >= 7, `${tones.size} skin tones are used`);
}

// ───────────── captions ─────────────
part("captions");
const LINE = "Somebody in this apartment ate the last slice, and it was not the dog this time.", words = LINE.split(" ").map((text) => ({ text }));
ok(latinCaption(LINE) && !latinCaption("আমি iPhone কিনেছি"), "only an English line is measured as English");
{ const p = captionPhrases(words, true), rows = p.map(([a, b]) => words.slice(a, b + 1).map((w) => w.text).join(" ")); ok(rows.join(" ") === LINE, "every word is captioned once"); ok(rows.every((r) => latinEm(r) * 60 <= 1080 * 0.92 * 2), `no caption needs more than two rows: ${rows.join(" / ")}`); }

// ───────────── Bangla, exactly as before ─────────────
const TOLD: string[] = [
  "রাফি: চাবিটা কোথায় রাখলি?\nনীলা: ফ্রিজে।\nরাফি: ফ্রিজে কেন?", "দাদি: চশমা পাচ্ছি না।\nমিতু: মাথায় আছে, দাদি।", "বস: কাল ৯টায় মিটিং।\nকামাল: স্যার, কাল শুক্রবার।", "মা (রেগে): আবার মোবাইল?\nতুহিন: পড়ছি মা!",
  "দোকানদার: আলু ৪০ টাকা কেজি।\nক্রেতা: কাল তো ৩০ ছিল!", "দৃশ্য ১: রান্নাঘর, সকাল\nমা: ভাত হয়ে গেছে।\nদৃশ্য ২: উঠান\nবাবা: আসছি।", "শিক্ষক: ৫ আর ৭ কত?\nছাত্র: স্যার, কোন দামে?", "SFX: দরজা খোলার শব্দ\nরিনা: কে ওখানে?\nআগন্তুক: আমি, বিদ্যুৎ বিল।",
  "১৯৮৮ সালে নদীর ধারে একটা ঘর ছিল। সেই ঘরে এক বুড়ো থাকত। একদিন সে নৌকা নিয়ে বেরিয়ে আর ফেরেনি।", "আমি তখন ক্লাস ফোরে পড়ি। বাবার সাইকেলে চড়ে স্কুলে যেতাম। একদিন সাইকেলটা আর দেখলাম না।", "বৃষ্টি নামল। ছাতা ছিল একটা, মানুষ তিনজন। কেউ কারও দিকে তাকাল না।", "একটা বিড়াল অফিস চালায়, সে নিয়ে মজার ভিডিও বানাও।",
  "ভূতের গল্প চাই: রাত ৩টায় কলিংবেল বাজে, দরজায় কেউ নেই।", "চা কীভাবে বাংলাদেশে এল, ৩০ সেকেন্ডে বোঝাও।", "HOOK\nআপনার ফোন মিথ্যা বলছে।\nBODY\nব্যাটারির ১০% আসলে আন্দাজ।\nCTA\nফলো করুন।", "নেপথ্য: শহরটা ঘুমিয়ে ছিল।\nসুমন: আমি ঘুমাইনি।", "রিকশাওয়ালা: ভাড়া ৫০ টাকা।\nযাত্রী: ২০ দিই?\nরিকশাওয়ালা: তাহলে হেঁটে যান।",
  "ডাক্তার: কী সমস্যা?\nরোগী: ঘুম আসে না।\nডাক্তার: কখন থেকে?\nরোগী: অফিস থেকে।", "ভাই দুবাইয়ে থাকে। প্রতি মাসে ২৫,০০০ টাকা পাঠায়। মা টাকা গোনেন না, ফোনের অপেক্ষা করেন।", "জামাই: শ্বশুরবাড়ির মাছটা দারুণ!\nশাশুড়ি: ওটা তোমার আনা মাছ।", "দুই বন্ধু লটারির টিকিট কেনে, একজন জেতে, কিন্তু টিকিটটা হারিয়ে যায়।", "মিনা: OK, আমি আসছি।\nরাজু: WiFi-এর পাসওয়ার্ড দে আগে।",
];
/** the same words as they are, as one paragraph, and under a heading */
const FORMS: ((t: string) => string)[] = [(t) => t, (t) => t.replace(/\n/g, " "), (t) => `দৃশ্য ১: বাড়ির ছাদ, রাত ১০:৩০\n${t}`];
const BANGLA = TOLD.flatMap((t) => FORMS.map((f) => f(t)));
/** what the code before English made of them, one print a script: `--bangla` prints the list for the code at hand */
const WAS = "0f7bac88d4d1 c170e0efaac1 afa1e9bbac0a 7723eebe80e5 3ed42d222b42 c3e4163ba480 6e47c3bbe106 d3e95dec9130 2b152359fcd9 caceff1c6e90 e89b53384399 33d7597e60dc 93a3a3f165d3 fc5b4c1a1347 ec8dd32e3875 a026c8c0bc1f 866a424bca69 76221f6f622c 29d4c9ca10ae e2f21cec997b f4b54fe7a00a 3b6495855d07 7b2e57f2ee58 30338adfc228 04abec00733a 04abec00733a 2979b10b3b5b 5c07cea0103d 5c07cea0103d 8dc4dc1a970c 0ecba4fc19cb 0ecba4fc19cb c962e9c6bc8e 2eeac874159d 2eeac874159d b8b2b919d122 4e3fced95355 4e3fced95355 cd3826f6cba8 4e6bed02c37b 4e6bed02c37b fa6fa0a8c41b a87e65664bbe 4fecfeaee45c ba784d4847b2 3c1d06cb0627 5c5263c42af1 9b3d346702dd dbea5a3921c9 f02012440957 6d1adcf9d9dc a13894fcc0ca 1e630b5126ec d7bb2db615e6 e51132598f42 e51132598f42 7f74f210199a 0dd785c33155 e768d56c7490 ecf96d2f1b97 32498bef5e20 32498bef5e20 c6006c190d2b 475bb5a8e19b 2660dd5e2022 e1b521118d80";
const digest = (t: string): string => { const r = readInput(t), s = readInput(t, "script"), fit = scriptFit(s, 70); return createHash("sha1").update(JSON.stringify([r, s, fit, speakNumbers(t, "bn"), fit.lines.length ? docFromLines(fit.lines, "x", [], scriptSeconds(s, fit, 70)) : 0, offlineAnalysis(t, 30, "clay")])).digest("hex").slice(0, 12); };

if (process.argv.includes("--bangla")) { console.log(BANGLA.map(digest).join(" ")); process.exit(0); }
reels().then(() => {
  part("Bangla as before");
  const was = WAS.split(" "); BANGLA.forEach((t, i) => ok(digest(t) === was[i], `Bangla changed: "${t.slice(0, 40)}"`));
  ok(BANGLA.length >= PASTES.length + NUMBERS.length, `${BANGLA.length} Bangla scripts against ${PASTES.length + NUMBERS.length} English cases`);
  console.log(`check:english: ${good} ok, ${failed} failed`); process.exit(failed ? 1 : 0);
}).catch((e) => { console.error(e); process.exit(1); });
