/**
 * Checks formats, kinetic type, era per panel and line.flow (MASTER item 30; §1.9 A-4, A-5, A-7), without a browser:
 *  - every format record is complete and uses only words the engine knows (sizes, moves, transitions, abilities,
 *    screens, fonts, stings), names no real brand or platform, and its beats add up;
 *  - formatFor picks the right format from Bangla and English ideas, and a plain story from nonsense; never throws;
 *  - beat plans fill the reel exactly; a song-led format cuts on the song form's bar lines;
 *  - kinetic timing keeps Bangla clusters whole, keeps every word readable (rule 25), pages never cross lines;
 *  - looks never flash (opacity ramps) and type-on reveals whole clusters only;
 *  - every layout keeps words inside the frame; stacked words never overlap;
 *  - line.flow is gated off, counts Bangla and English syllables, lays them on the grid with swing and pickup, and
 *    refuses a line too dense for its bars;
 *  - era grades and panel geometry: every era has a grade, panels tile the frame, a merge ends full frame;
 *  - server markup of KineticType and PanelFrame: every drawn text is whole clusters.
 *   npx tsx scripts/check-formats.ts      (npm run check:formats)
 */
import { MAX_REEL_SEC } from "../src/remotion/meta";
import { lengthBudget } from "../src/lib/director/plan";
import { fitVoicedLength, playedSeconds } from "../src/lib/voice/fit";
import type { SceneTimeline } from "../src/remotion/schema";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FONTS } from "../src/remotion/fonts";
import { CAM_MOVES } from "../src/remotion/stage/camera2";
import { TRANSITIONS } from "../src/remotion/transitions/plan";
import { STING_KINDS } from "../src/lib/sound/sfx";
import { songForm } from "../src/lib/sound/music";
import { ERA_YEARS } from "../src/remotion/kit/era";
import { graphemes } from "../src/remotion/text/graphemes";
import {
  ABILITY_IDS, CAPTION_STYLES, FORMATS, FORMAT_IDS, FORMAT_LIST, FORMAT_SCREENS, allows, beatCuts, beatPlan, formatFor, formatGuide,
  formatMenu, formatNotes, formatSound, readFormatId, type FormatId,
} from "../src/lib/formats";
import {
  ENTER_SEC, EXIT_SEC, FLOW_ENABLED, KINETIC_ENTRANCES, KINETIC_EXITS, KineticType, LAG_MAX, PER_PAGE, PanelFrame, bnSyllables, enSyllables, flowFor,
  flowPlan, flowWordTimes, gradeFor, kineticTiming, lyricTiming, beatsOf, panelBoxes, panelsAt, placePage, readLayout, readTime, syllablesOf, unitLook,
  ERA_GRADES, coverFit,
} from "../src/remotion/kinetic";

let passed = 0, failed = 0;
function ok(cond: unknown, what: string) {
  if (cond) passed++;
  else { failed++; console.log(`FAIL ${what}`); }
}
function noThrow<T>(fn: () => T, what: string): T | undefined {
  try { const v = fn(); passed++; return v; } catch (e) { failed++; console.log(`FAIL ${what}: threw ${(e as Error).message}`); return undefined; }
}

// ───────────── 1. format records ─────────────
const SIZES = ["wide", "medium", "close", "insert", "ots"];
ok(FORMAT_LIST.length === FORMAT_IDS.length && FORMAT_IDS.length === 14, "14 formats, one record each");
for (const id of FORMAT_IDS) {
  const f = FORMATS[id];
  ok(f && f.id === id, `${id}: record id matches its key`);
  const share = f.beats.reduce((a, b) => a + b.share, 0);
  ok(Math.abs(share - 1) < 0.011, `${id}: beat shares add to 1 (${share.toFixed(3)})`);
  ok(f.beats.length >= 3, `${id}: at least three beats`);
  for (const b of f.beats) {
    ok(b.sizes.length && b.sizes.every((s) => SIZES.includes(s)), `${id}/${b.role}: sizes known`);
    ok(b.moves.length && b.moves.every((m) => (CAM_MOVES as readonly string[]).includes(m)), `${id}/${b.role}: moves known`);
    ok((TRANSITIONS as readonly string[]).includes(b.transitionIn), `${id}/${b.role}: transition known`);
    ok(!b.screen || (FORMAT_SCREENS as readonly string[]).includes(b.screen), `${id}/${b.role}: screen known`);
    ok(b.label.bn && b.label.en, `${id}/${b.role}: labelled in both languages`);
  }
  ok(f.grammar.sizes.every((s) => SIZES.includes(s)) && f.grammar.moves.every((m) => (CAM_MOVES as readonly string[]).includes(m)) && f.grammar.transitions.every((t) => (TRANSITIONS as readonly string[]).includes(t)), `${id}: grammar words known`);
  ok([...f.abilities.core, ...f.abilities.allowed].every((a) => (ABILITY_IDS as readonly string[]).includes(a)), `${id}: abilities known`);
  ok(f.abilities.core.every((a) => allows(id, a)), `${id}: core abilities allowed`);
  ok(f.screens.every((s) => (FORMAT_SCREENS as readonly string[]).includes(s)), `${id}: screens known`);
  ok(f.captions.font in FONTS, `${id}: caption font shipped`);
  ok((CAPTION_STYLES as readonly string[]).includes(f.captions.style) && f.captions.also.every((s) => (CAPTION_STYLES as readonly string[]).includes(s)), `${id}: caption styles known`);
  if (f.captions.type) ok(["stack", "cascade", "orbit"].includes(f.captions.type.layout) || /^(path|on):[\w.-]{1,32}$/.test(f.captions.type.layout), `${id}: type layout survives the contract's reader`);
  ok(f.sound.stings.every((s) => (STING_KINDS as readonly string[]).includes(s)), `${id}: stings are sound-kit stings`);
  ok(f.pacing.avgShot[0] <= f.pacing.avgShot[1] && f.pacing.avgShot[1] <= f.pacing.maxHoldSec && f.pacing.hookSec <= 3, `${id}: pacing sane`);
  ok(f.pacing.reelSec[0] <= f.pacing.reelSec[1] && f.pacing.reelSec[1] <= f.pacing.reelSec[2] && f.pacing.reelSec[2] <= MAX_REEL_SEC, `${id}: reel length a short-form length`);
  ok(/[ঀ-৿]/u.test(f.guide.bn) && f.guide.en.length > 40 && /[ঀ-৿]/u.test(f.name.bn), `${id}: Bangla and English guidance`);
  ok(f.rules.some((r) => String(r.n).startsWith("23")), `${id}: the caption and flash rule is on its checklist`);
  ok(f.cues.en.length > 0 && f.cues.bn.length > 0, `${id}: cue words in both languages`);
  const g = formatGuide(id, "bn");
  ok(g.includes(`FORMAT ${id}`) && g.length > 300, `${id}: the Director's brief is written`);
}
ok(FORMATS.asmr.sound.music === "none" && FORMATS.asmr.sound.mix === "foley_first" && FORMATS.asmr.sound.stings.length === 0, "asmr: no music, foley first, no stings");
ok(FORMATS.music_video.sound.music === "song" && FORMATS.music_video.pacing.cutOn === "beat" && FORMATS.music_video.abilities.core.includes("A18"), "music video: a song, cut on the beat, performers");
ok(FORMATS.heist.beats.some((b) => b.screen === "plan_board") && FORMATS.heist.beats.some((b) => b.panels) && FORMATS.heist.beats.some((b) => b.screen === "countdown_clock"), "heist: plan board, split-screen crew, countdown");
ok(FORMATS.trailer.beats.filter((b) => b.screen === "title_card").length >= 3 && FORMATS.trailer.beats.some((b) => b.role === "coming_soon"), "trailer: title cards and 'coming soon'");
ok(FORMATS.kobita.captions.style === "kinetic" && FORMATS.kobita.captions.type?.entrance === "type_on", "kobita: kinetic type, typed on");
ok(FORMATS.tutorial.abilities.core.includes("A13") && FORMATS.recipe.abilities.core.includes("A13"), "tutorial and recipe: first-person hands");
// rule 12: no real brand, platform, channel or app in any record
const BRANDS = /\b(facebook|tiktok|youtube|instagram|whatsapp|messenger|snapchat|netflix|twitter|imo|viber|telegram|bkash|nagad|grameenphone|robi|banglalink|bbc|cnn|al ?jazeera|somoy tv|jamuna tv|channel ?i|ntv|ekattor|prothom alo|daily star|coca|pepsi|apple|samsung|google)\b|ইউটিউব|ফেসবুক|টিকটক|হোয়াটসঅ্যাপ|বিকাশ|নগদ|সময় টিভি|যমুনা টিভি|প্রথম আলো/i;
const json = JSON.stringify(FORMAT_LIST, (_k, v) => (v instanceof RegExp ? "" : v));
ok(!BRANDS.test(json), `rule 12: no real brand or platform named in the records${BRANDS.test(json) ? ` (found "${json.match(BRANDS)?.[0]}")` : ""}`);
ok(formatMenu("bn").split("\n").length === 14 && formatMenu("en").includes("music_video"), "the format menu lists every format");

// ───────────── 2. formatFor ─────────────
const IDEAS: [string, FormatId][] = [
  ["একটা মেয়ে আর তার বিড়ালের গল্প", "story"],
  ["A boy finds a lost kite on the roof", "story"],
  ["কীভাবে কাগজের নৌকা বানাবেন, ধাপে ধাপে", "tutorial"],
  ["How to tie a lungi in 30 seconds", "tutorial"],
  ["Make a music video for our song about the monsoon", "music_video"],
  ["বর্ষার গান, সবাই মিলে নাচ", "music_video"],
  ["ASMR: tea pouring and rain on a tin roof", "asmr"],
  ["বৃষ্টির শব্দে প্রশান্তি, মন জুড়ানো", "asmr"],
  ["A heist: four cousins plan to steal the Eid semai from Nani's kitchen", "heist"],
  ["পরীক্ষার আগের রাতে নোট উদ্ধারের মিশন, দল বেঁধে চুরি", "heist"],
  ["A trailer for 'The Last Rickshaw', coming soon this Eid", "trailer"],
  ["নতুন সিনেমার ট্রেলার, শীঘ্রই আসছে", "trailer"],
  ["Why does the moon change shape? explain it simply", "explainer"],
  ["আকাশ নীল কেন হয়, বিজ্ঞান দিয়ে ব্যাখ্যা", "explainer"],
  ["Breaking news: a goat is elected class monitor, our reporter is live from the school", "news_report"],
  ["ব্রেকিং খবর: গ্রামে উড়ন্ত মাছ, প্রতিবেদক সরাসরি", "news_report"],
  ["The history of the old river ghat, then and now", "documentary"],
  ["পুরনো রেলস্টেশনের ইতিহাস, তখন আর এখন", "documentary"],
  ["A funny skit: when you tell your mother you are not hungry", "comedy_sketch"],
  ["মজার কমেডি: বাবা যখন রিমোট খুঁজে পান না", "comedy_sketch"],
  ["A haunted rajbari and a ghost at midnight", "horror_short"],
  ["রাত বারোটায় পুরনো বাড়িতে ভূত", "horror_short"],
  ["Never give up: a motivational reel about a runner who keeps going", "motivational"],
  ["হাল ছেড়ো না, স্বপ্ন দেখ: অনুপ্রেরণার ভিডিও", "motivational"],
  ["Recipe: chicken biryani for Eid, step by step", "recipe"],
  ["শীতের পিঠা রান্নার রেসিপি", "recipe"],
  ["A poem about the river, recited slowly", "kobita"],
  ["নদী নিয়ে একটা কবিতা আবৃত্তি", "kobita"],
  ["How to cook khichuri on a rainy day", "recipe"],
  ["A ghost who sings in a music video", "music_video"],
];
for (const [idea, want] of IDEAS) {
  const got = formatFor(idea);
  ok(got.id === want, `formatFor "${idea}" → ${want} (got ${got.id}${got.why.length ? `: ${got.why.join(", ")}` : ""})`);
}
for (const bad of [null, undefined, 42, "", "   ", {}, [], "x".repeat(20000), "😀😀😀", "asdf qwer"]) {
  const r = noThrow(() => formatFor(bad as unknown, { lang: "zz" }), `formatFor(${JSON.stringify(bad)?.slice(0, 20)}) never throws`);
  ok(r?.id === "story", `formatFor(${JSON.stringify(bad)?.slice(0, 20)}) → story`);
}
ok(formatFor("নদীর গল্প").lang === "bn" && formatFor("a river").lang === "en" && formatFor("a river", { lang: "bn" }).lang === "bn", "formatFor: the language is given or read from the script");
ok(readFormatId("Music Video") === "music_video" && readFormatId("news") === "news_report" && readFormatId("কবিতা আবৃত্তি") === "kobita" && readFormatId("nope") === undefined && readFormatId(3) === undefined, "readFormatId reads names, aliases and Bangla names");

// ───────────── 3. beat plans and sound ─────────────
for (const id of FORMAT_IDS) {
  for (const sec of [12, 30, 60]) {
    const p = beatPlan(id, sec);
    const contiguous = p.beats.every((b, i) => i === 0 ? b.t0 === 0 : Math.abs(b.t0 - p.beats[i - 1].t1) < 1e-6);
    ok(p.beats.length > 0 && contiguous && Math.abs(p.beats[p.beats.length - 1].t1 - sec) < 1e-6, `${id} ${sec}s: beats fill the reel without gaps`);
    ok(p.beats.every((b) => b.t1 - b.t0 >= 0.3), `${id} ${sec}s: no shot shorter than 0.3 s`);
    if (p.form) {
      const beats = beatsOf(p.form);
      const on = p.cuts.filter((c) => beats.some((m) => Math.abs(m - c) < 0.011)).length;
      const starts = p.beats.slice(1).filter((b) => b.slotStart);
      const onBar = starts.filter((b) => p.form!.markers.some((m) => Math.abs(m - b.t0) < 0.011)).length;
      ok(on === p.cuts.length, `${id} ${sec}s: every cut on a beat (${on}/${p.cuts.length})`);
      if (sec >= FORMATS[id].pacing.reelSec[0]) ok(onBar >= starts.length - 1, `${id} ${sec}s: each new section starts on a downbeat (${onBar}/${starts.length})`);
    }
  }
}
ok(beatPlan("asmr", 40).beats.reduce((a, b) => a + (b.t1 - b.t0), 0) / beatPlan("asmr", 40).beats.length >= 3, "asmr: long, slow shots");
ok(beatPlan("music_video", 30).beats.reduce((a, b) => a + (b.t1 - b.t0), 0) / beatPlan("music_video", 30).beats.length <= 3, "music video: short shots");
ok(noThrow(() => beatPlan("nope", "x"), "beatPlan with nonsense")?.format === "story", "beatPlan: an unknown format plans a story");
{
  const { cuts, form } = beatCuts(20, "comic");
  ok(cuts.length > 3 && cuts.every((c) => form.markers.some((m) => Math.abs(m - c) < 0.011)), "beatCuts: every cut on a bar line");
  ok(beatCuts(20, "comic", { every: "beat" }).cuts.length > cuts.length * 3, "beatCuts: every beat is faster");
}
ok(JSON.stringify(formatSound("asmr")) === JSON.stringify({ mix: "foley_first", music: "none" }), "formatSound: asmr has no music, foley first");
ok(formatSound("music_video").music === "comic" && formatSound("story").mix === "normal", "formatSound: song moods and beds");
ok(formatNotes("asmr", { crowds: [{}] }).length === 1 && formatNotes("story", { crowds: [{}] }).length === 0, "formatNotes: a crowd is not ASMR, is a story");
ok(formatNotes("kobita", { lines: [{ who: "a", flow: { grid: "song" } }] }).length === 1 && formatNotes("music_video", { lines: [{ who: "a", flow: {} }] }).length === 0, "formatNotes: line.flow belongs to music videos");
ok(noThrow(() => formatNotes(undefined, null), "formatNotes(null)")?.length === 0, "formatNotes: lenient");

// ───────────── 4. kinetic timing ─────────────
const BN = "আমার *স্বপ্ন* রাষ্ট্রের মতো বড়।\nক্ষমা করো, শ্রী কৃষ্ণচূড়ার ছায়ায় এসো!";
{
  const k = kineticTiming(BN, { start: 0, end: 6, shotEnd: 8 });
  ok(k.words.length === 11, `kinetic: 11 words (${k.words.length})`);
  ok(k.words[1].text === "স্বপ্ন" && k.words[1].stress, "kinetic: *marked* words are stressed and unmarked");
  ok(k.words.every((w) => w.clusters.join("") === w.text && JSON.stringify(w.clusters) === JSON.stringify(graphemes(w.text))), "kinetic: words split only into grapheme clusters");
  ok(k.pages.every((p) => new Set(k.words.slice(p.wFrom, p.wTo).map((w) => w.line)).size === 1), "kinetic: a page never crosses a line");
  ok(k.words.every((w) => { const p = k.pages[w.page]; return p.t1 - w.t0 >= readTime(w.text) - 1e-6; }), "rule 25: every word stays up for its read time");
  ok(k.pages.every((p, i) => i === 0 || p.t0 >= k.pages[i - 1].t1 - 1e-6), "kinetic: a page enters after the previous one starts leaving");
  ok(k.pages[k.pages.length - 1].tEnd <= 8 + 1e-6, "kinetic: the last page is gone by the shot's end");
  const c = kineticTiming(BN, { start: 0, end: 6, unit: "grapheme_cluster" });
  ok(c.units.length === c.words.reduce((a, w) => a + w.clusters.length, 0) && c.units.every((u) => u.clusters.length === 1 && graphemes(u.text).length === 1), "kinetic: letter units are whole clusters");
  // speech too fast to read: the type trails, by at most LAG_MAX per page
  const fast = kineticTiming("এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো", { start: 0, end: 1.2, perPage: 2 });
  ok(fast.pages.every((p, i) => i === 0 || p.t0 - fast.pages[i - 1].t0 >= 0), "kinetic: fast speech keeps page order");
  ok(fast.words.every((w) => fast.pages[w.page].t1 - w.t0 >= readTime(w.text) - 1e-6), "rule 25 holds for fast speech too (the type trails the voice)");
  // given word timings are used as given
  const given = kineticTiming("one two three", { words: [{ text: "one", start: 1, end: 1.3 }, { text: "two", start: 1.5, end: 1.8 }, { text: "three", start: 2, end: 2.4 }] });
  ok(given.words[0].t0 === 1 && given.words[2].t0 === 2, "kinetic: voice word timings drive the words");
  for (const bad of [null, 5, "", {}, "   \n  "]) ok(noThrow(() => kineticTiming(bad as unknown, { words: "x" as unknown }), "kineticTiming lenient")?.units.length === 0, `kineticTiming(${JSON.stringify(bad)}) is empty`);
}

// ───────────── 5. looks: no flashes, type-on whole clusters ─────────────
{
  const word = { t0: 1, t1: 1.6, stress: true, clusters: graphemes("কৃষ্ণচূড়া"), i: 3 };
  for (const entrance of KINETIC_ENTRANCES) for (const exit of KINETIC_EXITS) {
    let prev = 0, worst = 0, reveals: number[] = [];
    for (let f = 0; f <= 120; f++) {
      const sec = f / 30;
      const l = unitLook(word, { t1: 2.5 }, sec, { entrance, exit, emphasis: "stress", size: 80 });
      const op = l.flight !== undefined ? 1 - Math.max(0, (l.flight - 0.6) / 0.4) : l.opacity;
      if (f) worst = Math.max(worst, Math.abs(op - prev));
      prev = op;
      if (Number.isFinite(l.reveal)) reveals.push(l.reveal);
    }
    ok(worst <= 0.75, `${entrance}/${exit}: opacity ramps, never flashes (largest frame step ${worst.toFixed(2)})`);
    if (entrance === "type_on") ok(reveals.length > 1 && reveals.every((r, i) => i === 0 || r >= reveals[i - 1]) && reveals.every((r) => r >= 1 && r <= word.clusters.length), "type_on: reveals whole clusters, in order");
  }
  ok(unitLook(word, { t1: 9 }, 1 + ENTER_SEC * 1.01, { entrance: "pop", exit: "fade", size: 80 }).scale > 0.98, "pop settles at full size");
  ok(unitLook(word, { t1: 2 }, 2 + EXIT_SEC, { entrance: "pop", exit: "fade", size: 80 }).opacity < 0.01, "fade ends invisible");
}

// ───────────── 6. layouts ─────────────
{
  const box = { x: 90, y: 560, w: 900, h: 800 };
  const ws = ["আমার", "স্বপ্ন", "রাষ্ট্রের", "মতো", "বড়", "কৃষ্ণচূড়া"].map((t, k) => ({ w: graphemes(t).length * 80 * 0.66, stress: k === 1 }));
  for (const lay of ["stack", "cascade", "orbit", "path:wave", "path:arc", "path:aurora_curtain", "path:diagonal", "path:spiral", "path:lyric", "path:karaoke", "on:board", "path:big_word"]) {
    const L = readLayout(lay);
    const words = L.kind === "big_word" ? ws.slice(0, 1) : ws;
    const { placed } = placePage(words, L, box, 80, { phase: 0.4 });
    ok(placed.length === words.length, `${lay}: every word placed`);
    const inside = placed.every((p, k) => { const half = (words[k].w * (p.size / 80) * p.scale) / 2; return p.cx - half >= -30 && p.cx + half <= 1110 && p.y > 0 && p.y < 1920; });
    ok(inside, `${lay}: words stay in the frame`);
    if (["stack", "cascade", "lyric", "karaoke"].includes(L.kind)) {
      const clash = placed.some((p, k) => placed.some((q, j) => j > k && Math.abs(p.y - q.y) < 1 && Math.abs(p.cx - q.cx) < ((words[k].w * p.size / 80 * p.scale) + (words[j].w * q.size / 80 * q.scale)) / 2 - 1));
      ok(!clash, `${lay}: words on a line never overlap`);
    }
  }
  ok(readLayout("nonsense").kind === "stack" && readLayout(undefined).kind === "stack" && readLayout("path:lyric").kind === "lyric" && readLayout("on:sky").surface === "sky", "readLayout: lenient, named paths");
  ok(PER_PAGE.big_word === 1 && PER_PAGE.lyric > PER_PAGE.stack, "pages: one big word, a whole lyric line");
}

// ───────────── 7. line.flow (A-7), behind the gate ─────────────
{
  ok(FLOW_ENABLED === false, "line.flow: the gate is shut until the listener test passes");
  const form = songForm("comic", 30);
  const gated = flowFor("আমরা সবাই রাজা", { syllablesPerBeat: 2, swing: 0.1, anchor: "downbeat", grid: "song" }, form);
  ok(!gated.enabled && !gated.ok && gated.syllables.length === 0 && flowWordTimes(gated).length === 0, "line.flow: gated off, callers keep ordinary timing");
  const SYL: [string, number][] = [["আমার", 2], ["কলম", 2], ["আমরা", 2], ["রাজত্বে", 2], ["আমাদের", 3], ["স্বপ্ন", 2], ["বাংলাদেশ", 3], ["রাষ্ট্র", 2], ["ক", 1], ["আ", 1], ["beat", 1], ["rapper", 2], ["everyone", 3], ["give", 1], ["never", 2]];
  for (const [w, n] of SYL) ok(syllablesOf(w).length === n, `syllables: ${w} = ${n} (got ${syllablesOf(w).join("-")})`);
  ok(bnSyllables("ক্ষমা").join("") === "ক্ষমা" && bnSyllables("ক্ষমা").every((s) => !/^[়-ৗঁ-ঃ]/u.test(s)), "Bangla syllables never start with a sign or split a conjunct");
  ok(enSyllables("").length === 0 && syllablesOf(null).length === 0 && syllablesOf("১২").length === 1, "syllables: lenient");
  const line = "আমরা সবাই রাজা আমাদের এই রাজার রাজত্বে";
  const p = flowPlan(line, { syllablesPerBeat: 2, swing: 0, anchor: "downbeat" }, form);
  const slot = form.barSec / form.beatsPerBar / 2;
  ok(p.enabled && p.syllables.length > 0 && p.syllables.every((s, i) => i === 0 || Math.abs(s.t - p.syllables[i - 1].t - slot) < 1e-6), "flow: syllables one slot apart on the grid");
  ok(Math.abs(p.syllables[0].t - form.markers[p.bars[0]]) < 1e-6, "flow: downbeat anchor starts on the bar line");
  const sw = flowPlan(line, { syllablesPerBeat: 2, swing: 0.2 }, form);
  ok(sw.syllables.filter((s) => s.slot === 1).every((s, i) => s.t > p.syllables.filter((x) => x.slot === 1)[i].t), "flow: swing delays the off-beats");
  const up = flowPlan(line, { syllablesPerBeat: 2, anchor: "upbeat" }, form);
  ok(up.syllables[0].t < form.markers[up.bars[0]] && Math.abs(up.syllables[1].t - form.markers[up.bars[0]]) < 1e-6, "flow: upbeat anchor is a pickup before the bar");
  const dense = flowPlan(line + " " + line + " " + line, { syllablesPerBeat: 1, bars: [2, 2] }, form);
  ok(!dense.ok && /do not fit/.test(dense.reason ?? ""), "flow: a line too dense for its bars is refused with a reason");
  ok(p.words.every((w) => w.end > w.start) && p.duck.length > 0, "flow: word times and duck points");
  ok(flowPlan(line, {}, null).ok === false && flowPlan("", {}, form).ok === false, "flow: lenient without a form or words");
}

// ───────────── 8. lyrics ─────────────
{
  const form = songForm("warm", 30);
  const ly = lyricTiming(["বৃষ্টি নামে টিনের চালে", "মন ছুটে যায় নদীর পারে", "আয় রে সবাই নাচি গাই"], form, { barsPerLine: 2 });
  ok(ly.lines.length === 3 && ly.lines.every((l) => form.markers.some((m) => Math.abs(m - l.start) < 1e-6)), "lyrics: every line starts on a bar");
  ok(ly.words.every((w, i) => i === 0 || w.start >= ly.words[i - 1].start) && ly.words.every((w) => w.end > w.start), "lyrics: words in order");
  ok(ly.words.every((w) => { const l = ly.lines.find((x) => w.start >= x.start - 1e-6 && w.start < x.end); return !!l && w.end <= l.end; }), "lyrics: each word inside its line");
  ok(beatsOf(form, 0, 4).length > 4 && lyricTiming("x", null).words.length === 0, "beats and lenient lyrics");
  const k = kineticTiming(ly.text, { words: ly.words, perPage: PER_PAGE.lyric });
  ok(k.pages.length === 3, "lyrics: kinetic type shows one lyric line per page");
}

// ───────────── 9. era grades and panels (A-4) ─────────────
{
  for (const era of Object.keys(ERA_YEARS)) ok((ERA_GRADES as readonly string[]).includes(gradeFor(era).id), `grade for era ${era}`);
  ok(gradeFor("nostalgia", 1996).id === "vhs" && gradeFor("nostalgia", 1978).id === "faded_grain" && gradeFor("now").id === "clean" && gradeFor("pak").id === "mono", "grades: the ladder");
  ok(gradeFor("now", 2026, "sepia").id === "sepia" && gradeFor(undefined, undefined, "black and white").id === "mono" && gradeFor(42 as unknown).id === "clean", "grades: a named grade wins; lenient");
  for (const layout of ["split_v", "split_h", "grid3"]) {
    for (const n of [2, 3]) {
      const bs = panelBoxes(layout, n);
      const inside = bs.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= 1080 + 1e-6 && b.y + b.h <= 1920 + 1e-6);
      const overlap = bs.some((a, i) => bs.some((b, j) => j > i && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
      const area = bs.reduce((s, b) => s + b.w * b.h, 0) / (1080 * 1920);
      ok(inside && !overlap && area > 0.97, `${layout}×${n}: panels tile the frame`);
    }
  }
  const pn = { layout: "split_v" as const, merge: { t: 0.7, style: "dissolve" as const }, items: [{ era: "nostalgia", year: 1996 }, { era: "now", year: 2026 }] };
  const before = panelsAt(pn, 0.5), after = panelsAt(pn, 1);
  ok(before.items.length === 2 && before.merge === 0 && before.items[0].look.id === "vhs" && before.items[1].look.id === "clean", "panels: each panel graded by its own era");
  const keep = after.items.find((p) => p.keeper)!;
  ok(after.merge === 1 && keep.box.w === 1080 && keep.box.h === 1920 && after.items.find((p) => !p.keeper)!.opacity === 0 && after.dividers.every((d) => d.opacity === 0), "panels: a merge ends with the last panel full frame");
  ok(panelsAt({ ...pn, merge: { t: 0.7, style: "slide" } }, 1).items[0].box.x <= -1080 + 1e-6, "panels: slide moves the others out");
  ok(panelsAt(undefined, 0.5).items.length === 0 && panelsAt({ layout: "split_v", items: [{}] } as never, 0.5).items.length === 0, "panels: lenient");
  const fit = coverFit({ x: 0, y: 0, w: 535, h: 1920 });
  ok(fit.scale === 1 && fit.x <= 0 && fit.x >= 535 - 1080, "panels: a full frame covers its panel without a gap");
}

// ───────────── 10. server markup: whole clusters only ─────────────
{
  const SIGN = /^[ঁ-ঃ়-ৗ‌‍]/u;
  const texts = (html: string) => [...html.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1]);
  const words = new Set(kineticTiming(BN).words.map((w) => w.text));
  const clusterSafe = (t: string) => {
    if (!t) return true;
    if (SIGN.test(t)) return false;
    const g = graphemes(t);
    // a whole word, a prefix of whole clusters of a word, or a single cluster of one
    return [...words].some((w) => { const wg = graphemes(w); return g.every((x, i) => wg[i] === x) || (g.length === 1 && wg.includes(g[0])); });
  };
  let drawn = 0, bad = 0;
  for (const entrance of KINETIC_ENTRANCES) for (const exit of KINETIC_EXITS) for (const unit of ["word", "grapheme_cluster"]) for (const sec of [0.15, 0.5, 1.4, 2.9, 3.3, 5.9]) {
    const html = noThrow(() => renderToStaticMarkup(React.createElement("svg", {}, React.createElement(KineticType, { text: BN, sec, start: 0, end: 5, shotEnd: 6.5, track: { unit, layout: "cascade", entrance, exit, emphasis: "stress" } }))), `KineticType ${entrance}/${exit}/${unit} @${sec}`) ?? "";
    for (const t of texts(html)) { drawn++; if (!clusterSafe(t)) { bad++; if (bad < 4) console.log(`  not cluster-safe: "${t}" (${entrance}/${exit}/${unit} @${sec})`); } }
  }
  ok(drawn > 100 && bad === 0, `KineticType draws only whole clusters (${drawn} texts, ${bad} bad)`);
  const lyricHtml = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(KineticType, { text: "বৃষ্টি নামে টিনের চালে\nমন ছুটে যায় নদীর পারে", sec: 1.2, start: 0, end: 6, track: { layout: "path:karaoke", entrance: "pop", exit: "fade" } })));
  ok(/clipPath/.test(lyricHtml) && texts(lyricHtml).some((t) => t.includes("নদীর")), "karaoke: fill clip and the next line waiting");
  ok(renderToStaticMarkup(React.createElement("svg", {}, React.createElement(KineticType, { text: "", sec: 1 }))) === "<svg></svg>", "KineticType: empty text draws nothing");
  const panelHtml = renderToStaticMarkup(React.createElement(PanelFrame, { panels: { layout: "split_v", items: [{ era: "nostalgia", year: 1996 }, { era: "now", year: 2026 }] }, t: 0.3, frame: 12, render: (_it, i) => React.createElement("div", { id: `content${i}` }), lang: "bn" }));
  ok(panelHtml.includes("content0") && panelHtml.includes("content1") && panelHtml.includes("১৯৯৬") && panelHtml.includes("feTurbulence"), "PanelFrame: both panels, Bangla year chips, grain");
  ok(renderToStaticMarkup(React.createElement("div", {}, React.createElement(PanelFrame, { panels: { layout: "split_v", items: [] } as never, t: 0.3, frame: 0, render: () => null }))) === "<div></div>", "PanelFrame: no panels draws nothing");
}
ok(LAG_MAX <= 0.5, "the type never trails the voice by more than half a second");

// the longest reel (MAX_REEL_SEC): asked for, planned, and after voicing; a reel planned longer before the limit is left alone
{
  const reel = (n: number, end: number) => ({ fps: 30, scenes: Array.from({ length: n }, () => ({ durationSec: 10, audioDurationSec: 6 })), script: { sections: [{ end }] } }) as unknown as SceneTimeline;
  ok(MAX_REEL_SEC === 70 && lengthBudget(90).seconds === MAX_REEL_SEC, "no reel is planned past 70 s");
  ok(playedSeconds(fitVoicedLength(reel(8, 70))) <= MAX_REEL_SEC + 0.2, "a voiced 70 s reel has its silence trimmed back to 70 s");
  ok(playedSeconds(fitVoicedLength(reel(9, 90))) === 90, "an older 90 s reel keeps its length");
}
console.log(`check-formats: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
