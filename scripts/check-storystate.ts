/**
 * Checks that a reel remembers its own story (src/lib/studio/ledger.ts): who sits on what, who holds what, what has
 * changed on somebody, and the weather, from the script's words to the FINISHED staging. Every story here is staged
 * twice: with no AI at all, and with an AI that answers against the story (a room with a bench, rain in every shot,
 * everybody seated or standing about, the thing in the wrong hands). Both must tell the same story.
 *   npx tsx scripts/check-storystate.ts [name]
 */
import nodeOs from "node:os";
import nodePath from "node:path";
import fs from "node:fs";
process.env.FRESHNESS_FILE ??= nodePath.join(nodeOs.tmpdir(), `check-storystate-${process.pid}.json`);
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { readLedger, realWeather } from "../src/lib/studio/ledger";
import { readInput, scriptFit } from "../src/lib/director/plan";
import { docFromLines } from "../src/lib/director/pasted";
import type { Caller } from "../src/lib/studio/ask";

/** what must be true when a shot ends: `on` who sits where, `off` who is on nothing, `has` who holds what */
type Want = { on?: Record<string, string>; off?: string[]; has?: Record<string, string>; not?: string[]; moves?: boolean; two?: boolean; sky?: string | null; bald?: string[]; hair?: string[]; runs?: string[] };
type Story = { name: string; lang?: "en"; people: [id: string, name: string, female?: boolean][]; things?: [id: string, what: string][]; scenes: [speaker: string, line: string, seen: string, want: Want][] };

const STORIES: Story[] = [
  { name: "rickshaw", people: [["mitu", "মিতু", true], ["rahim", "রহিম চাচা"]], scenes: [
    ["mitu", "চাচা, স্টেশনে যাবেন?", "সকাল, রাস্তা। রহিম চাচা রিকশা চালাচ্ছেন, মিতু রিকশায় বসে আছে।", { on: { mitu: "rickshaw.ride", rahim: "rickshaw.drive" }, moves: true, sky: null }],
    ["rahim", "ধরে বসো মা।", "", { on: { mitu: "rickshaw.ride", rahim: "rickshaw.drive" }, moves: true }],
    ["mitu", "আমার খুব ভয় লাগছে।", "", { on: { mitu: "rickshaw.ride" }, moves: true }],
    ["mitu", "এখানেই থামেন।", "রিকশা থামে। মিতু রিকশা থেকে নামে।", { off: ["mitu"], moves: false }],
    ["mitu", "ধন্যবাদ চাচা।", "", { off: ["mitu"] }] ] },
  { name: "bicycle", lang: "en", people: [["rafi", "Rafi"], ["mina", "Mina", true]], scenes: [
    ["mina", "We are so late!", "Morning road. Rafi rides the bicycle and Mina sits behind him.", { on: { rafi: "cycle.drive", mina: "cycle.ride" }, moves: true, sky: null }],
    ["rafi", "Hold on tight!", "", { on: { rafi: "cycle.drive", mina: "cycle.ride" }, moves: true }],
    ["mina", "Stop, stop!", "The bicycle stops. Mina gets off the bicycle.", { off: ["mina"], moves: false }] ] },
  { name: "pulls", lang: "en", people: [["rafi", "Rafi"], ["mina", "Mina", true]], scenes: [
    ["mina", "What a morning!", "Rafi pulls a rickshaw through the city street and Mina sits in the passenger seat behind him.", { on: { rafi: "rickshaw.drive", mina: "rickshaw.ride" }, moves: true }],
    ["rafi", "Hold on.", "", { on: { rafi: "rickshaw.drive", mina: "rickshaw.ride" }, moves: true }] ] },
  { name: "rows", lang: "en", people: [["rafi", "Rafi"], ["mina", "Mina", true]], scenes: [
    ["mina", "The river is so quiet.", "A river. Rafi rows a small boat and Mina sits in front of him.", { on: { rafi: "boat.drive", mina: "boat.ride" }, moves: true }] ] },
  { name: "টানে", people: [["rafi", "রাফি"], ["mina", "মিনা", true]], scenes: [
    ["mina", "আস্তে চলো।", "শহরের রাস্তা। রাফি রিকশা টানছে আর মিনা পেছনে বসে আছে।", { on: { rafi: "rickshaw.drive", mina: "rickshaw.ride" }, moves: true }] ] },
  { name: "টানছে", people: [["rafi", "রাফি"], ["mina", "মিনা", true]], scenes: [
    ["mina", "একটু জোরে চালাও।", "সকাল। শহরের রাস্তা, সোনালি আলো, কালো রিকশা। রাফি সামনে থেকে টানছে, মিনা পেছনে বসে। রাফি রিকশার হ্যান্ডেল ধরে সামনে এগোয়।", { on: { rafi: "rickshaw.drive", mina: "rickshaw.ride" }, moves: true }] ] },
  { name: "bus", people: [["karim", "করিম"], ["salma", "সালমা", true]], scenes: [
    ["karim", "বাস এসে গেছে!", "বাসস্ট্যান্ড। করিম আর সালমা দাঁড়িয়ে আছে, বাস এসে থামে।", { off: ["karim", "salma"] }],
    ["salma", "ওঠো, ওঠো!", "করিম আর সালমা বাসে ওঠে।", { on: { karim: "bus.ride", salma: "bus.ride" } }],
    ["karim", "বাঁচলাম!", "বাস চলছে।", { on: { karim: "bus.ride", salma: "bus.ride" }, moves: true }] ] },
  { name: "boat", people: [["majhi", "মাঝি"], ["tuli", "তুলি", true]], scenes: [
    ["tuli", "নদীটা কত বড়!", "বিকাল, নদী। মাঝি নৌকা চালাচ্ছেন, তুলি নৌকায় বসে আছে।", { on: { majhi: "boat.drive", tuli: "boat.ride" }, moves: true, sky: null }],
    ["majhi", "ভয় পেও না মা।", "", { on: { majhi: "boat.drive", tuli: "boat.ride" }, moves: true }] ] },
  { name: "train", lang: "en", people: [["sami", "Sami"], ["nila", "Nila", true]], scenes: [
    ["nila", "Run, Sami!", "A station platform. The train starts to move. Nila is on the train. Sami runs after the train.", { on: { nila: "train.ride" }, off: ["sami"] }],
    ["sami", "Wait for me!", "", { on: { nila: "train.ride" }, off: ["sami"] }] ] },
  { name: "cng", people: [["driver", "ড্রাইভার"], ["rina", "রিনা", true]], scenes: [
    ["rina", "ভাই, মিরপুর যাবেন?", "রাত, রাস্তা। একটা সিএনজি থেমে আছে, ড্রাইভার সিএনজিতে বসে আছে। রিনা পাশে দাঁড়িয়ে।", { off: ["rina"], moves: false, sky: null }],
    ["driver", "ওঠেন আপা।", "রিনা সিএনজিতে ওঠে।", { on: { rina: "cng.ride" } }],
    ["rina", "একটু তাড়াতাড়ি যান।", "সিএনজি চলছে।", { on: { rina: "cng.ride", driver: "cng.drive" }, moves: true }] ] },
  { name: "motorbike", lang: "en", people: [["zayn", "Zayn"], ["dad", "Dad"]], scenes: [
    ["zayn", "Faster, Dad!", "Evening street. Dad drives the motorbike, Zayn sits behind him.", { on: { dad: "motorbike.drive", zayn: "motorbike.ride" }, moves: true, sky: null }],
    ["dad", "Safety first.", "", { on: { dad: "motorbike.drive", zayn: "motorbike.ride" }, moves: true }] ] },
  { name: "chase", people: [["mitu", "মিতু", true], ["rahim", "রহিম"], ["tuhin", "তুহিন"]], things: [["file", "a red file"]], scenes: [
    ["mitu", "জোরে চালান!", "রাস্তা। রহিম রিকশা চালাচ্ছেন, মিতু রিকশায় বসে আছে।", { on: { mitu: "rickshaw.ride", rahim: "rickshaw.drive" }, moves: true }],
    ["tuhin", "থামো! থামো!", "তুহিন সাইকেল চালিয়ে রিকশার পিছু নিয়েছে, হাতে লাল ফাইল।", { on: { mitu: "rickshaw.ride", rahim: "rickshaw.drive", tuhin: "cycle.drive" }, moves: true, two: true }],
    ["mitu", "কে ওটা?", "", { on: { mitu: "rickshaw.ride", tuhin: "cycle.drive" }, moves: true, two: true }],
    ["tuhin", "তোমার ফাইল!", "রিকশা থামে। তুহিন সাইকেল থেকে নেমে মিতুকে লাল ফাইলটা দেয়।", { off: ["tuhin"], has: { mitu: "file" }, not: ["tuhin"], moves: false }] ] },
  { name: "swap", people: [["mitu", "মিতু", true], ["rahim", "রহিম"], ["tuhin", "তুহিন"]], scenes: [
    ["rahim", "চেইন পড়ে গেছে।", "রাস্তা। রিকশা থেমে আছে, মিতু রিকশায় বসে আছে, রহিম রিকশা চালাচ্ছিলেন। তুহিন সাইকেল নিয়ে পাশে দাঁড়িয়ে।", { moves: false }],
    ["tuhin", "আমার সাইকেলে ওঠো।", "মিতু রিকশা থেকে নেমে তুহিনের সাইকেলের পেছনে বসে।", { on: { mitu: "cycle.ride" } }],
    ["mitu", "এবার চলো!", "তুহিন সাইকেল চালাচ্ছে।", { on: { mitu: "cycle.ride", tuhin: "cycle.drive" }, moves: true }] ] },
  // the same ending in other words: hands on the handlebar, and the old driver standing by the road stops nothing
  { name: "handlebar", people: [["mitu", "মিতু", true], ["rahim", "রহিম"], ["tuhin", "তুহিন"]], scenes: [
    ["rahim", "চেইন পড়ে গেছে।", "রাস্তা। রিকশা থেমে আছে, মিতু রিকশায় বসে আছে, রহিম রিকশা চালাচ্ছিলেন। তুহিন সাইকেল নিয়ে পাশে দাঁড়িয়ে।", { moves: false }],
    ["mitu", "এবার চলো!", "রাস্তার মাঝখানে তুহিনের সাইকেল। মিতু এখন পেছনের সিটে বসেছে, তুহিন হ্যান্ডেল ধরে আছে। রহিম রাস্তার পাশে দাঁড়িয়ে আছেন।", { on: { mitu: "cycle.ride", tuhin: "cycle.drive" }, moves: true }],
    ["mitu", "আরও জোরে!", "মিতু সাইকেলের পেছনের সিটে উঠে বসে। রহিম হাত নেড়ে বিদায় জানান।", { on: { mitu: "cycle.ride", tuhin: "cycle.drive" }, moves: true }] ] },
  { name: "carrying", people: [["jamal", "জামাল"], ["mina", "মিনা", true]], things: [["basket", "a basket of mangoes"]], scenes: [
    ["jamal", "আম নেবেন, আম!", "গ্রামের পথ। জামাল হাতে ঝুড়ি নিয়ে হাঁটছে।", { off: ["jamal"], has: { jamal: "basket" }, sky: null }],
    ["mina", "কত করে?", "জামাল ঝুড়ি হাতে দাঁড়ায়।", { has: { jamal: "basket" }, off: ["mina"] }] ] },
  { name: "handover chain", lang: "en", people: [["ana", "Ana", true], ["ben", "Ben"], ["cara", "Cara", true]], things: [["letter", "a folded letter"]], scenes: [
    ["ana", "Take this to her.", "A village yard. Ana holds a letter. Ana gives the letter to Ben.", { has: { ben: "letter" }, not: ["ana"] }],
    ["ben", "I will.", "Ben holds the letter.", { has: { ben: "letter" }, not: ["ana"] }],
    ["ben", "This is yours.", "Ben gives the letter to Cara.", { has: { cara: "letter" }, not: ["ben"] }],
    ["cara", "At last!", "Cara holds the letter to her chest.", { has: { cara: "letter" }, not: ["ana", "ben"] }] ] },
  { name: "handover bn", people: [["baba", "বাবা"], ["rafi", "রাফি"]], things: [["money", "a banknote"]], scenes: [
    ["baba", "এই নে, পাঁচশো টাকা।", "উঠান। বাবার হাতে টাকা। বাবা রাফিকে টাকা দেয়।", { has: { rafi: "money" }, not: ["baba"] }],
    ["rafi", "ধন্যবাদ বাবা!", "রাফি টাকা হাতে দাঁড়িয়ে আছে।", { has: { rafi: "money" }, not: ["baba"] }] ] },
  { name: "disguise", people: [["bruno", "ব্রুনো"], ["liton", "লিটন"]], things: [["wig", "a black wig"]], scenes: [
    ["liton", "স্যার, চুলটা কী সুন্দর!", "অফিস ঘর। ব্রুনো পরচুলা পরে দাঁড়িয়ে আছে।", { hair: ["bruno"] }],
    ["bruno", "হায় হায়!", "ব্রুনোর পরচুলা খুলে পড়ে যায়।", { bald: ["bruno"] }],
    ["liton", "স্যার, আপনি টাক!", "", { bald: ["bruno"], hair: ["liton"] }],
    ["bruno", "কাউকে বলো না।", "", { bald: ["bruno"] }] ] },
  { name: "rain that stops", people: [["mitu", "মিতু", true], ["rafi", "রাফি"]], scenes: [
    ["mitu", "আকাশটা দেখো।", "বিকাল, মাঠ। মিতু আর রাফি দাঁড়িয়ে আছে।", { sky: null }],
    ["rafi", "দৌড়াও!", "হঠাৎ বৃষ্টি নামে।", { sky: "rain" }],
    ["mitu", "ভিজে গেলাম!", "", { sky: "rain" }],
    ["rafi", "দেখো, রোদ!", "বৃষ্টি থেমে যায়।", { sky: null }],
    ["mitu", "কী সুন্দর!", "", { sky: null }] ] },
  { name: "rain en", lang: "en", people: [["ana", "Ana", true], ["ben", "Ben"]], scenes: [
    ["ana", "Look at the sky.", "A field in the evening. It is raining.", { sky: "rain" }],
    ["ben", "Come under my umbrella.", "", { sky: "rain" }] ] },
  { name: "similes", people: [["rana", "রানা"], ["mitu", "মিতু", true]], scenes: [
    ["rana", "আমি ঝড়ের মতো দৌড়াই!", "মাঠ, সকাল। রানা ঝড়ের গতিতে দৌড়ায়।", { sky: null, off: ["rana", "mitu"] }],
    ["mitu", "তুমি তো ট্রেনের মতো!", "মিতু হাসে।", { sky: null, off: ["rana", "mitu"] }] ] },
  { name: "similes en", lang: "en", people: [["leo", "Leo"], ["ivy", "Ivy", true]], scenes: [
    ["leo", "I run like a train!", "A sunny field. Leo runs like the wind.", { sky: null, off: ["leo", "ivy"] }],
    ["ivy", "You are as slow as a boat.", "Ivy laughs.", { sky: null, off: ["leo", "ivy"] }] ] },
  { name: "told to run", people: [["dadu", "দাদু"], ["mitu", "মিতু", true]], scenes: [
    ["", "দাদু মাঠের ওপর দিয়ে দৌড়াচ্ছে।", "সকাল, মাঠ। দাদু আর মিতু মাঠে।", { runs: ["dadu"], off: ["dadu", "mitu"], sky: null }],
    ["mitu", "দাদু, থামো!", "", { off: ["dadu"] }] ] },
  { name: "only talked about", people: [["ma", "মা", true], ["rafi", "রাফি"]], scenes: [
    ["ma", "কাল বাসে করে ঢাকা যাব।", "রান্নাঘর। মা রান্না করছেন, রাফি বসে আছে।", { off: ["ma", "rafi"], sky: null }],
    ["rafi", "আমি রিকশায় চড়ব!", "", { off: ["ma", "rafi"] }] ] },
];

const timelineOf = (s: Story, template = "halftoneComic"): SceneTimeline => SceneTimelineSchema.parse({
  title: s.name, template, language: s.lang ?? "bn", theme: {},
  characters: s.people.map(([id, name, f]) => ({ id, name, gender: f ? "female" : "male", age: "adult" })),
  things: (s.things ?? []).map(([id, what]) => ({ id, what, height: 0.25, motion: "still", parts: [] })),
  scenes: s.scenes.map(([speaker, voiceover, shot], i) => ({ id: `s${i + 1}`, headline: "", subtext: "", voiceover, speaker, narrated: !speaker, durationSec: 4, ...(shot ? { shot } : {}) })),
});

/** an AI that has not read the story: well-formed answers that go against it */
const against = (s: Story): Caller => async (role) => {
  const who = s.people.map((p) => p[0]), thing = s.things?.[0]?.[0], n = s.scenes.length;
  if (role === "brief") return JSON.stringify({
    places: [{ id: "p1", name: "waiting room", kind: "office", indoor: true, time: "night", pieces: [{ id: "bench", what: "wooden bench", use: "seat", usedBy: [1] }, { id: "chair", what: "chair", use: "seat", usedBy: [1] }, { id: "lamp", what: "street lamp in the rain", use: "decor", usedBy: [1] }] }],
    roster: [], carried: [], scenes: Array.from({ length: n }, (_, i) => ({ n: i + 1, place: "p1", present: who, emotion: "calm", beat: "hook", focus: who[0], event: "none", weather: "storm" })) });
  if (role === "director") return JSON.stringify({ shots: Array.from({ length: n }, (_, i) => ({ n: i + 1, weather: "rain", actors: who.flatMap((w, k) => [{ who: w, at: 0, spot: k ? "right" : "bench.seat", act: k ? "idle" : "sit", hold: thing }, { who: w, at: 0.6, spot: ["left", "center", "right"][(i + k) % 3], walk: true }]) })) });
  return "{}";
};

type Key = { t?: number; at?: string; hold?: string | null; wear?: unknown; [k: string]: unknown };
const say: string[] = []; let bad = 0, good = 0;
const ok = (yes: boolean, what: string) => { if (yes) good++; else { bad++; say.push(`FAIL ${what}`); } };

(async () => {
  const quiet = [console.warn, console.info, console.error]; console.warn = console.info = console.error = () => undefined;
  const { runStudio } = await import("../src/lib/studio");
  const only = process.argv[2];
  for (const s of STORIES.filter((x) => !only || x.name === only)) {
    const t = timelineOf(s), led = readLedger(t);
    ok(JSON.stringify(led) === JSON.stringify(readLedger(t)), `${s.name}: the ledger is the same twice`);
    for (const [ai, call] of [["no AI", null], ["an AI against it", against(s)]] as const) {
      const r = await runStudio(t, call, { budgetMs: 20000 }), st = r.timeline.staging as unknown as { sets: { pieces: { id: string; kind: string; use?: string }[] }[]; shots: { set?: number; weather?: string; travel?: { id?: string; carrier?: string; stands?: boolean; with?: unknown[] }; actors: Record<string, Key[]>; wears?: Record<string, unknown>; [k: string]: unknown }[] };
      if (process.env.SHOW && ai === "no AI") say.push(JSON.stringify(st.shots.map((h) => ({ actors: h.actors, actions: h.actions, wears: h.wears, weather: h.weather })), null, 0));
      ok(r.ok && st.shots.length === s.scenes.length, `${s.name} (${ai}): staged`);
      s.scenes.forEach(([, , , w], i) => {
        const h = st.shots[i], tag = `${s.name} (${ai}) shot ${i + 1}`; if (!h) return;
        const keys = (p: string) => h.actors[p] ?? [], /* (the compiler of the story record seats people on what is built in the world: "rickshaw.driver", "rickshaw.seat2") */ ups = ((h.world as { supports?: { who: string; t: number; by: string; on?: string; path?: unknown[]; move?: string }[] } | undefined)?.supports ?? []).slice().sort((a, b) => a.t - b.t), built = (p: string) => { const u = ups.filter((x) => x.who === p && x.by !== "none").at(-1), m = u?.by === "seat" ? /^([a-z]+)(?:-\d+)?\.(driver|seat\d*)$/.exec(u.on ?? "") : null; return m ? `:on.${m[1] === "bicycle" ? "cycle" : m[1]}.${m[2] === "driver" ? "drive" : "ride"}` : ""; }, rolls = ups.filter((x) => x.by === "none" && x.move === "glide" && (x.path?.length ?? 0) > 1),
          endAt = (p: string) => built(p) || (keys(p).filter((k) => k.at).at(-1)?.at ?? ""), hands = [...Object.entries(h.actors).flatMap(([p, l]) => l.filter((k) => k.hold !== undefined).map((k) => ({ t: k.t ?? 0, p, x: k.hold || undefined }))), ...((h.actions ?? []) as { t: number; kind: string; who?: string; to?: string; thing?: string }[]).flatMap((a) => (a.kind === "give" ? [{ t: a.t, p: a.who!, x: undefined }, { t: a.t, p: a.to!, x: a.thing }] : /^(?:drop|throw|put)/.test(a.kind) ? [{ t: a.t, p: a.who!, x: undefined }] : []))].sort((a, b) => a.t - b.t), hold = (p: string) => hands.filter((k) => k.p === p).at(-1)?.x;
        for (const [p, seat] of Object.entries(w.on ?? {})) ok(endAt(p).endsWith(`:on.${seat}`), `${tag}: ${p} is on ${seat} (${endAt(p) || "not there"})`);
        // whoever is on a moving vehicle is on it from the first frame to the last
        if (w.moves && w.on && i && s.scenes[i - 1][3].on) for (const p of Object.keys(w.on)) if (s.scenes[i - 1][3].on![p] === w.on[p]) ok(built(p) ? ups.filter((x) => x.who === p).every((x) => x.by === "seat") : keys(p).filter((k) => k.at).every((k) => k.at!.includes(":on.")), `${tag}: ${p} never leaves the seat`);
        for (const p of w.off ?? []) ok(!endAt(p).includes(":on."), `${tag}: ${p} is on nothing (${endAt(p)})`);
        for (const [p, x] of Object.entries(w.has ?? {})) ok(hold(p) === x, `${tag}: ${p} holds the ${x} (${hold(p) ?? "nothing"})`);
        for (const p of w.not ?? []) ok(!hold(p) || hold(p) !== s.things?.[0]?.[0], `${tag}: ${p} no longer holds it`);
        if (w.moves !== undefined) ok(w.moves ? !!h.travel && !h.travel.stands || rolls.length > 0 : rolls.length ? led.scenes[i].halt === true : !h.travel || !!h.travel.stands || keys(Object.keys(h.actors)[0]).length > 0 && led.scenes[i].halt === true, `${tag}: ${w.moves ? "under way" : "standing"}`);
        if (w.two) ok((h.travel?.with?.length ?? 0) >= 1 || ups.filter((x) => x.by === "none").length >= 2, `${tag}: both vehicles are in the shot`);
        if (w.sky !== undefined) ok((h.weather ?? null) === w.sky, `${tag}: the weather is ${w.sky ?? "none"} (${h.weather ?? "none"})`);
        const wigOff = (p: string) => st.shots.slice(0, i + 1).flatMap((q) => (q.wears ?? []) as { who?: string; kind?: string; on?: boolean }[]).filter((x) => x.who === p && x.kind === "wig").at(-1)?.on === false;
        for (const p of w.runs ?? []) ok(keys(p).some((k) => k.walk && (k as { by?: string }).by === "run"), `${tag}: ${p} runs (${JSON.stringify(keys(p)).slice(0, 200)})`);
        for (const p of w.bald ?? []) ok(wigOff(p), `${tag}: ${p} is bald`);
        for (const p of w.hair ?? []) ok(!wigOff(p), `${tag}: ${p} has hair`);
        // whoever gets off stands beside their own seat: nobody flies over the others to the far side of the road
        for (const p of Object.keys(h.actors)) { const l = keys(p).filter((k) => k.at), X = (k: Key) => Number(/^@(-?\d+)/.exec(k.at ?? "")?.[1]); l.forEach((k, n) => { if (n && l[n - 1].at!.includes(":on.") && !k.at!.includes(":on.") && Number.isFinite(X(k))) ok(Math.abs(X(k) - X(l[n - 1])) <= 420, `${tag}: ${p} gets off beside the seat (${l[n - 1].at} to ${k.at})`); }); }
        if (h.travel && !h.travel.stands) ok(!(h.crowds as unknown[] | undefined)?.length, `${tag}: no crowd sits in the way of what rolls`);
        // nobody whose place is on a vehicle is given a bench or a chair
        if (w.on) for (const p of Object.keys(w.on)) ok(!/^(?:bench|chair|sofa|stool)/.test(endAt(p)), `${tag}: ${p} is not on furniture`);
      });
    }
  }

  // ── a reel in every style: what the story turns on is in the picture as the lens has it, not only on the stage
  {
    const { shotFrame } = await import("../src/remotion/stage/shotframe"), { computeTimelineMeta } = await import("../src/remotion/utils"), { artStyle } = await import("../src/remotion/stage/styles/registry"), { heard } = await import("../src/lib/studio/finish"), { DIRECTORS } = await import("../src/lib/looks/direction"); let looked = 0;
    for (const style of Object.keys(DIRECTORS) as SceneTimeline["template"][]) for (const s of STORIES.filter((x) => (!only || x.name === only) && ["cng", "bus", "chase", "swap"].includes(x.name))) {
      let plans = 0; heard.plan = () => { plans++; }; const t = (await runStudio({ ...timelineOf(s), template: style }, null, { budgetMs: 20000 })).timeline, st = t.staging as unknown as { shots: { actors: Record<string, Key[]>; actions?: { t: number; kind: string; who?: string; to?: string; thing?: string }[]; travel?: unknown }[] }, meta = computeTimelineMeta(t, null); delete heard.plan;
      ok(t.gen === 2 && plans > 0 && plans <= 3, `${style} ${s.name}: planned (${plans} times)`); let from = 0;
      st.shots.forEach((sh, i) => {
        const dur = meta.sceneFrames[i], tag = `${style} ${s.name} shot ${i + 1}`, at = (u: number) => { const q = shotFrame(t, t.scenes[i], i, Math.max(0, Math.min(dur - 1, Math.round(u * dur))), dur, from, artStyle(t.template).head); looked++; return q; }, seenBy = (q: ReturnType<typeof at>) => q.lens?.pic.faces ?? q.faces;
        const sees = (q: ReturnType<typeof at>, who: string) => seenBy(q).some((f) => f.who === who && f.x > 0 && f.x < 1080 && f.y > 0 && f.y < 1920);
        const holds = (q: ReturnType<typeof at>, thing: string) => (q.lens?.pic.pl ?? q.pl).actors.some((a) => { if (a.held !== thing || !a.at) return false; const h = { x: a.x + a.at.hand.x, y: a.y + a.at.hand.y }, p = q.lens ? h : q.toScreen(h, a); return p.x > 0 && p.x < 1080 && p.y > 0 && p.y < 1920; }), what = (q: ReturnType<typeof at>) => `${q.solved.view?.setup} [${q.solved.view?.frame}] ${seenBy(q).map((f) => `${f.who} ${Math.round(f.x)},${Math.round(f.y)}`)}`;
        // whoever gets on is seen getting on
        for (const [who, keys] of Object.entries(sh.actors)) { const l = keys.filter((k) => k.at); l.forEach((k, n) => { if (!n || !k.at!.includes(":on.") || l[n - 1].at!.includes(":on.")) return; for (const u of [(k.t ?? 0) - 0.02, (k.t ?? 0) + 0.03]) { const q = at(u); ok(sees(q, who), `${tag}: ${who} is seen getting on at ${u.toFixed(2)}: ${what(q)}`); } }); }
        // both people and the thing of a hand-over
        for (const a of sh.actions ?? []) if (a.kind === "give" && a.who && a.to && a.thing) { const q = at(a.t); ok(sees(q, a.who) && sees(q, a.to) && [a.t - 0.03, a.t, a.t + 0.06].some((u) => holds(at(u), a.thing!)), `${tag}: ${a.who} gives ${a.thing} to ${a.to}: ${what(q)}`); }
        // both vehicles of a chase, each with whoever drives it
        const ride = sh.travel as { carrier?: string; stands?: boolean; with?: { carrier?: string }[] } | undefined; if (ride?.with?.length && !ride.stands) { const crew = new Set(Object.values(sh.actors).flatMap((l) => l.filter((k) => k.at?.includes(":on.")).map((k) => k.at!.split(":on.")[1].split(".")[0]))), drivers = [...crew].flatMap((c) => Object.entries(sh.actors).filter(([, l]) => l.some((k) => k.at?.includes(`:on.${c}.`))).slice(0, 1).map(([w]) => w)), us = Array.from({ length: 12 }, (_, k) => (k + 0.5) / 12), both = us.filter((u) => { const q = at(u); return drivers.every((w) => sees(q, w)); }).length; ok(crew.size > 1 && both >= 3, `${tag}: both vehicles are seen together (${both} of 12 looks, ${drivers})`); }
        from += dur;
      });
    }
    say.push(`reels in seven styles: ${looked} looks through the lens`);
  }

  // ── who surfs, climbs or hangs from a rope does it outdoors, nobody the world carries is taken out of a picture, and one wave is one wave
  if (!only) {
    const { DIRECTORS } = await import("../src/lib/looks/direction");
    const people: Story["people"] = [["nina", "Nina", true], ["sam", "Sam", false]], line = (shot: string, who = "nina", said = "Do not look down now."): Story["scenes"][number] => [who, said, shot, {}];
    const outside: { s: Story; id: RegExp | null }[] = [
      { s: { name: "surf", lang: "en", people, scenes: [line("Afternoon, the sea. Nina surfs a big wave. Sam paddles behind her."), line("The beach. Nina stands with her board. Sam sits on the sand.", "sam")] }, id: /^bare_open_(?:water|sand)_sea|^sea_beach$/ },
      { s: { name: "rope", lang: "en", people, scenes: [line("Day, a canyon. Nina hangs from a rope over the river. Sam holds the rope."), line("", "sam")] }, id: /^bare_open_/ },
      { s: { name: "cliff", lang: "en", people, scenes: [line("Morning, a cliff. Nina climbs the cliff. Sam watches from below."), line("", "sam")] }, id: /^bare_open_rock_/ },
      { s: { name: "gym", lang: "en", people, scenes: [line("A climbing gym, indoors. Nina hangs from a rope in the gym. Sam watches."), line("", "sam")] }, id: null },
    ];
    for (const style of Object.keys(DIRECTORS) as SceneTimeline["template"][]) for (const { s, id } of outside) {
      const st = (await runStudio({ ...timelineOf(s), template: style }, null, { budgetMs: 20000 })).timeline.staging as unknown as { sets: { place: string; recipe?: { id?: string } }[]; shots: { set?: number; cam?: { lens?: { setup?: string; stage?: { drop?: string[] } } }[]; world?: { supports?: { who: string; by: string }[]; surfaces?: { kind: string }[]; forces?: { kind: string }[] } }[] };
      st.shots.forEach((h, i) => {
        const tag = `${style} ${s.name} shot ${i + 1}`, set = st.sets[h.set ?? 0], borne = (h.world?.supports ?? []).filter((x) => x.by !== "feet").map((x) => x.who);
        ok(id ? set.place === "outdoor" && id.test(set.recipe?.id ?? "") : set.place === "room", `${tag}: ${id ? "outdoors" : "indoors"} (${set.place} ${set.recipe?.id})`);
        for (const k of h.cam ?? []) for (const w of k.lens?.stage?.drop ?? []) ok(!borne.includes(w), `${tag}: ${w}, whom the world carries, is in ${k.lens?.setup}`);
        if (h.world?.surfaces?.some((x) => x.kind === "breaker")) ok(!(h.world.forces ?? []).some((f) => f.kind === "flow"), `${tag}: one wave, no second water`);
      });
    }
    // ── what the story has not ended goes on, and nobody rides water that stands still
    type Told = NonNullable<ReturnType<typeof readLedger>["scenes"][number]["world"]>;
    const goes = (name: string, shots: string[], lang: "en" | "bn" = "en"): Told[] => readLedger(timelineOf({ name, ...(lang === "en" ? { lang } : {}), people: lang === "bn" ? [["nina", "নিনা", true], ["sam", "সাম", false]] : people, scenes: shots.map((x) => line(x)) })).scenes.map((x) => x.world as Told);
    const rides = (w: Told, who: string) => w.end[who]?.move === "glide";
    { const w = goes("wave goes on", ["Afternoon sea under a bright sun. Nina rides a huge wave, standing tall on her board. Sam paddles on his board behind her.", "Close shot on the sea glare. Sam looks at the wave as he paddles on his board.", "", "The beach. Waves roll in behind them. Nina stands with her board. Sam sits on the sand.", ""]);
      for (const i of [0, 1, 2]) ok(w[i].surface?.kind === "breaker" && rides(w[i], "nina") && w[i].end.sam?.by === "belly", `scene ${i + 1}: the wave goes on, she rides it and he lies on his board (${w[i].surface?.kind} ${JSON.stringify(w[i].end)})`);
      for (const i of [3, 4]) ok(!w[i].surface && !Object.keys(w[i].end).length, `scene ${i + 1}: on the beach nobody surfs (${w[i].surface?.kind} ${JSON.stringify(w[i].end)})`); }
    { const w = goes("wave in Bangla", ["বিকাল, সমুদ্র। নিনা বিশাল ঢেউয়ের উপর সার্ফিং করছে।", "সাম ঢেউয়ের দিকে তাকায়।", "সমুদ্র সৈকত। নিনা বোর্ড হাতে দাঁড়িয়ে।"], "bn"); ok(w[1].surface?.kind === "breaker" && rides(w[1], "nina"), "bn: the wave goes on"); ok(!w[2].surface && !rides(w[2], "nina"), "bn: nobody surfs on the beach"); }
    { const w = goes("the beach retold", ["Afternoon sun on bright blue water. A huge curling wave rises. Nina stands on a yellow surfboard at its face. Sam paddles behind her. Nina rides the huge wave, arms out for balance.", "Close-up over the spray. Sam paddles hard, glancing back toward Nina.", "Wide shot of warm sand in afternoon sun. Nina stands holding her yellow surfboard. Sam sits on the sand beside her.", "Nina grips her board and looks down at the sand."]);
      ok(rides(w[1], "nina") && w[1].surface?.kind === "breaker", "the wave goes on in the close-up"); for (const i of [2, 3]) ok(!w[i].surface && !Object.keys(w[i].end).length && w[i].place?.key === "beach", `warm sand is the beach, scene ${i + 1} (${w[i].place?.key} ${w[i].surface?.kind} ${JSON.stringify(w[i].end)})`); }
    { const w = goes("both in the river", ["নদীর পানি, ভেজা মাথা আর গোল ঢেউ। সাম আর নিনা পানিতে। সাম পানিতে হাত-পা নেড়ে ভাসতে চেষ্টা করে।", "নদীর পানি স্থির হয়। সাম আর নিনা পাশাপাশি।"], "bn"); for (const i of [0, 1]) for (const p of ["sam", "nina"]) ok(w[i].end[p]?.by === "medium", `${p} is in the river, scene ${i + 1} (${JSON.stringify(w[i].end)})`); }
    { const w = goes("calm", ["The sea. Nina surfs a big wave.", "The wave passes and the sea is calm. Nina laughs.", ""]); for (const i of [1, 2]) ok(w[i].surface?.kind !== "breaker" && !rides(w[i], "nina"), `calm, scene ${i + 1}: nobody surfs on still water`); }
    { const w = goes("paddleboard", ["Morning, a calm lake. Nina stands on her paddleboard. Sam swims beside her.", "Sam points at the hills."]); for (const i of [0, 1]) ok(w[i].end.nina?.by === "feet" && w[i].end.nina.move === "still" && w[i].end.sam?.by === "medium", `paddleboard, scene ${i + 1}: she stands on it, he swims, nobody surfs (${JSON.stringify(w[i].end)})`); }
    { const w = goes("falls", ["The sea. Nina surfs a big wave.", "Nina falls into the water.", ""]); ok(!rides(w[1], "nina") && w[2].surface?.kind === "breaker" && !rides(w[2], "nina"), "who falls off the board is in the water, and the wave goes on"); }
    const has = (w: Told, k: string) => w.forces.some((f) => f.kind === k);
    { const w = goes("gale", ["Night, a mountain ridge. A violent wind blows. Nina leans into the wind.", "Sam shouts to her.", "The wind dies down. They sit.", ""]); ok(has(w[0], "wind") && has(w[1], "wind"), "the gale goes on"); ok(!has(w[2], "wind") && !has(w[3], "wind"), "the gale is over"); }
    { const w = goes("current", ["A river. The current carries Nina away. Sam runs along the bank.", "Nina reaches out her hand.", "Sam pulls her out onto the bank."]); ok(has(w[1], "flow"), "the current goes on"); ok(!has(w[2], "flow"), "out of the river there is no current"); }
    { const w = goes("fire", ["A house. The house is on fire. Nina shouts.", "Sam runs.", "The fire is put out. Nina sits."]); ok(has(w[1], "heat") && !has(w[2], "heat"), "the fire burns until it is put out"); }
    { const w = goes("weightless", ["Inside the space station. Nina floats in zero gravity.", "Sam laughs.", "Back on Earth, a park. Nina walks."]); ok(w[1].end.nina?.by === "medium" && !w[2].end.nina, "no weight until they are back on Earth"); }
    { const w = goes("reef", ["Under the sea, a coral reef. Nina swims. Sam swims beside her.", "Sam points at a fish.", "The beach. They walk on the sand."]); ok(w[1].around === "under" && w[2].around === "air", "under the sea until they are on the beach"); }
    { const w = goes("slope", ["A snowy mountain. Nina skis down the slope.", "Sam shouts.", "A cabin, inside. They sit by the fire."]); ok(rides(w[1], "nina") && w[1].surface?.kind === "slope" && !rides(w[2], "nina"), "she skis until they are inside"); }
    // ── a bus shelter is no bus, a kitchen has one cooker, and the world puts on people what they need in it
    type Made = { characters: { id: string; recipe?: { garments: { what: string }[] } }[]; builds?: { id: string; what: string; parts: { label?: string }[] }[]; staging: { sets: { recipe?: { id?: string }; pieces: { id: string }[] }[]; shots: { travel?: unknown; wears?: { who: string; kind: string; on: boolean }[] }[] } };
    const make = async (name: string, scenes: Story["scenes"]) => (await runStudio({ ...timelineOf({ name, lang: "en", people, scenes }), template: "clay" }, null, { budgetMs: 20000 })).timeline as unknown as Made;
    const worn = (m: Made, i: number, who: string) => { const on = new Set<string>(); for (const h of m.staging.shots.slice(0, i + 1)) for (const k of h.wears ?? []) if (k.who === who) { if (k.on) on.add(k.kind); else on.delete(k.kind); } return [...on].sort().join(","); }, clothes = (m: Made, who: string) => (m.characters.find((c) => c.id === who)?.recipe?.garments ?? []).map((g) => g.what).join(", ");
    const stop = await make("shelter", [line("Evening, a street. Nina waits at the bus shelter. Sam stands beside her.")]); ok(!stop.staging.shots[0].travel, "waiting at a bus shelter is no bus ride");
    const ride = await make("bus", [line("Morning. Nina sits on the bus. Sam sits beside her on the bus.")]); ok(!!ride.staging.shots[0].travel || ((ride.staging.shots[0] as { world?: { supports?: { who: string; by: string; on?: string }[] } }).world?.supports ?? []).filter((x) => x.by === "seat" && /^bus\./.test(x.on ?? "")).length === 2, "sitting on the bus still is one");
    const cook = await make("kitchen", [line("A kitchen. Nina, a young chef, stirs a pot on the stove. Sam is a waiter.")]); ok(cook.staging.sets[0].recipe?.id?.split("~")[0] === "home_kitchen" && !cook.staging.sets[0].pieces.some((p) => /stove|cooker|sink|fridge/.test(p.id)), `one cooker in the kitchen (${cook.staging.sets[0].pieces.map((p) => p.id)})`);
    ok(/chef/.test(clothes(cook, "nina")) && /waistcoat/.test(clothes(cook, "sam")), `a chef and a waiter are dressed as such (${clothes(cook, "nina")} | ${clothes(cook, "sam")})`);
    for (const m of [stop, ride, cook]) for (const b of m.builds ?? []) for (const x of b.parts) ok(!x.label || !`${b.id} ${b.what}`.toLowerCase().includes(x.label.toLowerCase()), `${b.id} does not carry its own name (${x.label})`);
    const reef = await make("reef", [line("Under the sea, a coral reef. Nina dives down past the reef. Sam swims behind her."), line("The deck of a boat. Nina and Sam stand on the deck.", "sam")]); ok(worn(reef, 0, "nina") === "mask,tank" && worn(reef, 0, "sam") === "mask,tank" && worn(reef, 1, "nina") === "", `mask and tank under the sea, off on deck (${worn(reef, 0, "nina")} | ${worn(reef, 0, "sam")} | ${worn(reef, 1, "nina")})`); ok(/wetsuit/.test(clothes(reef, "nina")), `a diver in a wetsuit (${clothes(reef, "nina")})`);
    const moon = await make("moon", [line("The moon. Nina walks on the moon. Sam waves."), line("Inside the space station. Nina and Sam float.", "sam")]); ok(worn(moon, 0, "nina") === "helmet" && worn(moon, 0, "sam") === "helmet" && worn(moon, 1, "sam") === "", `a glass helmet on the moon, off in the station (${worn(moon, 0, "sam")} | ${worn(moon, 1, "sam")})`); ok(/space suit/.test(clothes(moon, "sam")) && /_rock_stars/.test(moon.staging.sets[0].recipe?.id ?? ""), `suits, and a waving hand is no sea (${clothes(moon, "sam")} | ${moon.staging.sets[0].recipe?.id})`);
    const pool = await make("pool", [line("A swimming pool. Nina swims in the pool. Sam waits.")]); ok(worn(pool, 0, "nina") === "", "nobody needs a tank in a swimming pool");
    // "her umbrella" is a thing of hers, not she herself
    const start = (shot: string) => JSON.stringify((readLedger(timelineOf({ name: "her", lang: "en", people, scenes: [line(shot)] })).scenes[0] as { world?: { start?: unknown } }).world?.start ?? {});
    ok(!start("Nina holds her black umbrella over her shoulder. Sam stands there.").includes("person"), "her umbrella is not somebody carried");
    ok(start("Sam carries her across the river. Nina laughs.").includes("person"), "carries her across: she is carried");
  }

  if (!only) {
    // the pasted page: what is said, and what is only done
    const bn = readInput("শিরোনাম: চেইন পড়ার গল্প\nদৃশ্য ১: রাস্তা, সকাল\nমিতু রিকশায় উঠে বসে।\nমিতু: চাচা, চলেন!\nরহিম চাচা রিকশা চালাচ্ছেন।\nরহিম চাচা: শক্ত করে ধরো।\nসেদিন মিতু খুব ভয় পেয়েছিল।\nমিতু: আমি আর উঠব না।", "script");
    ok(bn.lines.map((l) => l.text).join("|") === "চাচা, চলেন!|শক্ত করে ধরো।|সেদিন মিতু খুব ভয় পেয়েছিল।|আমি আর উঠব না।", `the title and the actions are not said (${bn.lines.map((l) => l.text).join("|")})`);
    ok(!bn.lines.some((l) => l.label === "শিরোনাম") && bn.lines[2].narration, "a title is nobody's name; a row told in the past is the narrator's");
    ok(bn.unsaid.length === 4, "what is not said is shown to the customer as not said");
    const en = readInput("Title: The race\nCast: Rafi, Mina\nScene 1: A road\nRafi gets on the bicycle. Mina sits behind him.\nMina: Faster!\nRafi: Hold on!\nI told you so.", "script");
    ok(en.lines.map((l) => l.text).join("|") === "Faster!|Hold on!|I told you so.", `English: the same (${en.lines.map((l) => l.text).join("|")})`);
    const late = readInput("Mina: Faster!\nRafi: Hold on!\nMina jumps off the bicycle.", "script"), fit = scriptFit(late, 60);
    ok(late.lines.at(-1)?.after?.length === 1 && fit.seconds > scriptFit({ ...late, lines: late.lines.map((l) => ({ ...l, after: undefined })) }, 60).seconds, "what is done after the last line is kept, and its time is counted");
    const doc = docFromLines(en.lines, "The race", [{ id: "rafi", name: "Rafi" }, { id: "mina", name: "Mina" }], 20);
    ok(doc.doc.sections.some((x) => x.items.some((i) => i.kind !== "line" && /gets on the bicycle/.test(i.text))), "with no AI the actions are still staged");
    const plain = readInput("মিতু ভাত খায়।\nসে স্কুলে যায়।\nতারপর ঘুমায়।", "script");
    ok(plain.lines.length === 3, "a story of plain sentences is still told whole");
    ok(realWeather("সে ঝড়ের মতো দৌড়াল").is === null && realWeather("বাইরে বৃষ্টি পড়ছে").is === "rain" && realWeather("It rains hard").is === "rain", "a simile is no weather");
  }
  [console.warn, console.info, console.error] = quiet;
  try { fs.rmSync(process.env.FRESHNESS_FILE!, { force: true }); } catch { /* nothing to clear */ }
  console.log([...say, `${good} ok, ${bad} failed (${STORIES.length} stories, each with no AI and with an AI against it)`].join("\n"));
  process.exit(bad ? 1 : 0);
})();
