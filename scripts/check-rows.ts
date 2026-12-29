/** What an owner changes by hand on the script page (src/lib/script/edit.ts), without a model.  Run: npm run check:rows */
import { allTheirs, cleanRow, longest, NARRATOR_ID, putBack, rowsOf, rowsSeconds, sameRows, saidByNow, speakersOf, takeOut, tooLongNow, withRows, type Edited } from "../src/lib/script/edit";
import { filmTimeline, fitFilm, type Film } from "../src/lib/script/film";
import { ideaLanguage, saidAsWritten, timelineFilm } from "../src/lib/script/write";
import { SceneTimelineSchema } from "../src/remotion/schema";

let good = 0, bad = 0;
const ok = (c: unknown, what: string) => { if (c) good++; else { bad++; console.log(`WRONG ${what}`); } };

const film: Film = {
  v: 1, kind: "script", title: "ছুটি", lang: "bn", words: "theirs",
  cast: [{ id: "boss", name: "বস", kind: "person", gender: "male" }, { id: "rafi", name: "রাফি", kind: "person", gender: "male" }, { id: "hen", name: "টুনি", kind: "hen", gender: "female" }],
  beats: [
    { p: [2], place: "অফিস", sound: "ঘণ্টা", who: "boss", say: "কাল কিন্তু ছুটি নাই।", how: "রাগী", see: ["বস টেবিলে হাত রাখে।"] },
    { p: [4], see: ["রাফি মাথা চুলকায়।", "মুরগিটা তাকিয়ে থাকে।"] },
    { p: [6], who: "rafi", say: "স্যার, কাল তো শুক্রবার!" },
    { p: [8], who: "boss", say: "তাহলে অর্ধেক দিন আসো।", screen: "সমাপ্ত" },
  ],
  left: [{ p: 1, text: "Sure! Here is your script", why: "chat" }, { p: 5, text: "রাফি: স্যার আমি যাই", why: "unsure" }],
};
const t = filmTimeline(film), people = speakersOf(t), rows = rowsOf(t), start: Edited = { rows, left: t.left ?? [] };
const again = (x: typeof t) => SceneTimelineSchema.parse(JSON.parse(JSON.stringify(x)));

ok(rows.length === 4 && rows[0].who === "boss" && rows[0].see === "বস টেবিলে হাত রাখে।" && /sound: ঘণ্টা/.test(rows[0].aside) && rows[1].who === "" && rows[3].screen === "সমাপ্ত", `a film as rows: ${JSON.stringify(rows)}`);
ok(people.map((p) => p.name).join() === "বস,রাফি,টুনি", `who can speak: ${JSON.stringify(people)}`);
ok(JSON.stringify(withRows(t, start)) === JSON.stringify(t), "nothing touched, nothing changed");
ok(Math.abs(rowsSeconds(t, rows) - t.scenes.reduce((n, s) => n + s.durationSec, 0)) < 0.01, "untouched rows keep their seconds");
ok(t.left?.[0].at === 0 && t.left?.[1].at === 2, `where a piece that was left out stood: ${JSON.stringify(t.left)}`);

// another speaker, other words
const swapped = again(withRows(t, { ...start, rows: rows.map((r, i) => (i === 2 ? saidByNow(r, "hen") : i === 3 ? cleanRow({ ...r, say: "  তাহলে   আসতে হবে না। " }) : r)) }));
ok(swapped.scenes[2].speaker === "hen" && !swapped.scenes[2].narrated && swapped.things?.[0].voice, `an animal can be given a line, and then has a voice: ${JSON.stringify(swapped.things)}`);
ok(swapped.scenes[3].voiceover === "তাহলে আসতে হবে না।" && swapped.scenes[3].onscreen === "সমাপ্ত" && swapped.scenes[0] && JSON.stringify(swapped.scenes[0]) === JSON.stringify(again(t).scenes[0]), "only what was touched changes");
const deep = withRows(t, { ...start, rows: rows.map((r, i) => (i === 0 ? cleanRow({ ...r, say: "কাল সবাই আসবে।" }) : r)) }).scenes[0]; ok(deep.delivery === "রাগী" && /অফিস/.test(deep.shot ?? "") && /ঘণ্টা/.test(deep.shot ?? ""), "place, sound and tone stay with a line whose words change");

// said becomes seen, and back
const silent = saidByNow(rows[2], ""), loud = saidByNow(rows[1], NARRATOR_ID);
ok(silent.say === "" && silent.see === rows[2].say && loud.say === rows[1].see && loud.see === "", "said becomes seen, seen becomes said");
const told = again(withRows(t, { ...start, rows: [rows[0], loud, silent, rows[3]] }));
ok(told.scenes[1].narrated && !told.scenes[1].speaker && told.scenes[2].voiceover === "" && told.scenes[2].shot === rows[2].say && sameRows(rowsOf(told), [rows[0], cleanRow(loud), cleanRow(silent), rows[3]]), "the draft says the same as the rows");
ok(timelineFilm(told).beats.length === 4 && timelineFilm(told).beats[1].say === loud.say, "the writer reads the changed film");

// left out, and put back as it was
const out = takeOut(start, rows[0].id, people), stored = again(withRows(t, out)); ok(out.rows.length === 3 && stored.left?.some((l) => l.why === "you" && l.text === "বস: কাল কিন্তু ছুটি নাই।"), "a row left out is listed");
const back = putBack({ rows: rowsOf(stored), left: stored.left ?? [] }, stored.left!.findIndex((l) => l.why === "you"), people); ok(back.rows.length === 4 && sameRows([{ ...back.rows[0], id: "b1" }], [rows[0]]) && back.left.length === 2, `put back as it was, where it was: ${JSON.stringify(back.rows[0])}`);
const named = putBack(start, 1, people), chat = putBack(start, 0, people); ok(named.rows[2].who === "rafi" && named.rows[2].say === "স্যার আমি যাই" && chat.rows[0].who === NARRATOR_ID && named.id === "r1", "a piece of the text comes back in its place, with its speaker");
ok(putBack(named, 0, people).id === "r2" && withRows(t, named).scenes[2].id === "r1", "every row has its own id");
let one: Edited = { rows: [rows[0]], left: [] }; one = takeOut(one, rows[0].id, people); ok(one.rows.length === 1, "the last row stays");

// two neighbours out, then both back, in whatever order
for (const first of [1, 2]) { let e = takeOut(takeOut({ rows, left: [] }, rows[first].id, people), rows[3 - first].id, people); for (const k of [1, 0]) { const { id: _, ...n } = putBack(e, k, people); e = n; } ok(e.rows.map((r) => r.say + r.see).join() === rows.map((r) => r.say + r.see).join(), `neighbours come back in their order (${first})`); }
// too long: what had to go can come back whole
const many: Film = { ...film, left: [], beats: Array.from({ length: 14 }, (_, i) => ({ p: [i + 1], who: "boss", say: `এটা একটা বেশ লম্বা কথা যেটা বলতে সময় লাগে, নম্বর ${i}`, see: ["সে হাঁটে।"] })) }, fit = fitFilm(many, 30), cut = filmTimeline(fit.film);
ok(!fit.fits && cut.left?.length && cut.left.every((l) => l.beat?.who === "boss" && l.beat.see === "সে হাঁটে।"), "a beat that had to go is kept whole");
let full: Edited = { rows: rowsOf(cut), left: cut.left ?? [] }; const before = rowsSeconds(cut, full.rows); while (full.left.length) { const { id: _, ...n } = putBack(full, 0, people); full = n; }
ok(!tooLongNow(before, 30) && tooLongNow(rowsSeconds(cut, full.rows), 30) && full.rows.map((r) => r.say).join() === many.beats.map((b) => b.say).join(), `put back, all stand in their old order, and it is too long again: ${before}`);
ok(longest(0) === 30 && longest(2) === 70 && !tooLongNow(31.2, 30) && tooLongNow(32, 30), "how long a reel may be");

// "every word is yours" is said only when it is true
const pasted = "Sure! Here is your script\n**বস:** কাল কিন্তু ছুটি নাই।\nরাফি: স্যার, কাল তো শুক্রবার!\nবস: তাহলে অর্ধেক দিন আসো।"; ok(allTheirs(rows, pasted) && !allTheirs(rowsOf(swapped), pasted), "words that are not theirs are not called theirs");

// the language nobody is asked for any more
const L: [string, "bn" | "en", "bn" | "en"][] = [["I want a video about a boy who draws his mother", "bn", "bn"], ["I want a video about a boy who draws his mother", "en", "en"], ["একটা ছেলে আর তার বিড়াল", "en", "bn"], ["ekta chele ar tar biral niye video banaw", "en", "bn"], ["Make a reel in English about rain in Dhaka", "bn", "en"], ["ekta chele english e weak, exam e fail kore", "bn", "bn"], ["একটা ছেলের ইংরেজিতে ফেল করার গল্প", "bn", "bn"], ["বৃষ্টির গল্প, ইংরেজিতে বানান", "bn", "en"], ["A love story. Make it in Bangla", "en", "bn"], ["ekta funny video english e banaw", "bn", "en"]];
for (const [x, page, want] of L) ok(ideaLanguage(x, page) === want, `the language of "${x}" on a page in ${page}: ${ideaLanguage(x, page)}`);
const exact = saidAsWritten({ ...film, kind: "idea", beats: [] }, "একটা বিড়াল চাকরি পায়। বস একটা ইঁদুর! ২০ সেকেন্ডের মধ্যে।"); ok(exact.beats.length === 2 && exact.kind === "script" && !exact.beats[0].who, "an idea said just as it is written");

console.log(bad ? `${bad} failed, ${good} ok` : `check:rows ${good} ok`); process.exit(bad ? 1 : 0);
