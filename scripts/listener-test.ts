/**
 * Native-listener test stimuli pack (MASTER §2.8 V13, 12 §5). Builds the clips and the scoring sheets; uploads
 * nothing and pays nobody. Free: Edge synthesis only (Azure/Chirp are used too if their keys are set, since then
 * those are the voices being judged).
 *
 *   npx tsx --conditions=react-server scripts/listener-test.ts            → test-videos/listener-test/
 *   ... -- --sentences 3   clips per preset (default 3)      --seed 7   another shuffle
 *
 * What it makes (12 §5.3-5.4):
 *   clips/c001.wav …       anonymous, shuffled: every base voice raw, every Bangla preset (base + chain), the low
 *                          anchors (±6 st without formant preservation), two attention checks, the v4 chant and rap
 *                          lines on a beat, and the six-man cast lines for test B
 *   pairs/p001-a.wav …     test B pairs (intended-different, plus same-voice controls), each pair in both orders
 *   human/                 EMPTY: drop the hidden human reference here (a person reading sentences.txt; we own it)
 *   key.csv                the hidden answer key (never show listeners)
 *   sheet-clips.csv        scoring sheet for tests A, C, D, E (one row per clip; one block of columns per listener)
 *   sheet-pairs.csv        scoring sheet for test B
 *   sentences.txt, INSTRUCTIONS.txt, index.html (a local player page listing clips in the shuffled order)
 */
import fs from "node:fs";
import path from "node:path";
import { buildGraph, lowAnchorGraph, SAMPLE_RATE } from "../src/lib/voice/chains";
import { castVoices, clashes, resolveBase, soloVoice, type CastVoice } from "../src/lib/voice/cast";
import { supplierOrder } from "../src/lib/voice/config";
import { ffmpegCaps, runGraph } from "../src/lib/voice/ffmpeg";
import { BASE_VOICES, VOICE_PRESETS } from "../src/lib/voice/presets";
import { rawSpeech } from "../src/lib/voice/suppliers";
import { wavDurationSec } from "../src/lib/voice/wav";

const argv = process.argv.slice(2);
const argNum = (name: string, d: number) => { const i = argv.indexOf(`--${name}`); const v = i >= 0 ? Number(argv[i + 1]) : NaN; return Number.isFinite(v) ? v : d; };
const PER_PRESET = Math.max(1, Math.min(5, argNum("sentences", 3)));
const SEED = argNum("seed", 1);
const OUT = path.join(process.cwd(), "test-videos", "listener-test");

/** 10 reel-like lines (12 §5.3): dialogue, a question, an exclamation, a name, numbers, an English loanword,
 *  aspirated stops (খ ঘ ঠ ধ ভ) and ড়/ঢ়. Written for this test. */
const SENTENCES = [
  "রহিম ভাই, আজ বিকেলে দোকানটা খোলা থাকবে তো?",
  "আরে বাপরে! ঘরের ভেতর এত ধোঁয়া কোথা থেকে এলো?",
  "আমার ফোনের চার্জ মাত্র সাত পার্সেন্ট, তাড়াতাড়ি বলো।",
  "ঠিক আছে, কাল সকাল সাড়ে আটটায় স্টেশনে দেখা হবে।",
  "বড় রাস্তার মোড়ে একটা পুরনো ঘড়ির দোকান আছে।",
  "তুমি কি সত্যিই ভেবেছিলে আমি কিছুই বুঝব না?",
  "খেলা শেষ হতে আর মাত্র দুই ওভার বাকি!",
  "মা বললেন, ভাত ঠান্ডা হয়ে যাচ্ছে, তাড়াতাড়ি এসো।",
  "নদীর পাড়ে দাঁড়িয়ে সে অনেকক্ষণ আকাশের দিকে তাকিয়ে ছিল।",
  "এই অফিসের ম্যানেজার কে? আমি একটা কমপ্লেইন করতে চাই।",
];
const ATTENTION = "এটি একটি মনোযোগ পরীক্ষা। অনুগ্রহ করে এক নম্বর বেছে নিন।";
const CHANT = "পড়ব লিখব, এগিয়ে যাব!";
const RAP = "সকাল থেকে রাত, চলছে আমার ঘাম, শহরটা এখনো জানে না আমার নাম।";

/** deterministic shuffle (mulberry32) so a re-run makes the same pack */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle<T>(list: T[], r: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const csv = (rows: (string | number)[][]) => rows.map((r) => r.map((c) => { const s = String(c); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",")).join("\n") + "\n";

type Clip = { file: string; audio: Buffer; condition: string; base: string; preset: string; sentence: number | string; supplierVoice: string; timbre: string; effects: string; intended: string; note: string };

const rawCache = new Map<string, Promise<{ wav: Buffer; supplier: string; voice: string } | null>>();
const failures: string[] = [];

/** One sentence on one base, decoded to WAV once and reused by every chain. */
function raw(base: string, text: string): Promise<{ wav: Buffer; supplier: string; voice: string } | null> {
  const k = `${base}|${text}`;
  if (!rawCache.has(k)) {
    rawCache.set(k, (async () => {
      const r = resolveBase(base);
      if (!r) return null;
      try {
        const s = await rawSpeech(text, { base: r.base, supplier: r.supplier, supplierVoice: r.voice }, { timeoutMs: 40_000 });
        const wav = await runGraph([s.audio], `[0:a]aresample=${SAMPLE_RATE},aformat=sample_fmts=s16:channel_layouts=mono[out]`);
        return { wav, supplier: s.supplier, voice: s.supplierVoice };
      } catch (e) {
        failures.push(`${base} "${text.slice(0, 20)}…": ${e instanceof Error ? e.message.slice(0, 160) : e}`);
        return null;
      }
    })());
  }
  return rawCache.get(k)!;
}

async function chain(v: Pick<CastVoice, "timbre" | "effects">, wav: Buffer, rubberband: boolean) {
  return runGraph([wav], buildGraph(v.timbre, v.effects, { durSec: wavDurationSec(wav), rubberband }).graph);
}

/** a stretched line over a procedural kick (and hats), for the v4 "on the beat" stimuli */
async function onBeat(wav: Buffer, bpm: number, beats: number, hats: boolean): Promise<Buffer> {
  const beat = 60 / bpm, total = beat * (beats + 2);
  const dur = wavDurationSec(wav);
  const tempo = Math.max(0.5, Math.min(2, dur / (beat * beats)));
  const kick = `0.6*sin(2*PI*55*mod(t,${beat.toFixed(4)}))*exp(-18*mod(t,${beat.toFixed(4)}))`;
  const hat = hats ? `+0.08*(random(0)*2-1)*exp(-60*mod(t+${(beat / 2).toFixed(4)},${beat.toFixed(4)}))` : "";
  const graph = `aevalsrc='${kick}${hat}':s=${SAMPLE_RATE}:d=${total.toFixed(3)}[beat];[0:a]atempo=${tempo.toFixed(4)},adelay=${Math.round(beat * 1000)}:all=1[v];[beat][v]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[out]`;
  return runGraph([wav], graph);
}

async function main() {
  const caps = await ffmpegCaps();
  if (!caps.ok) { console.error("ffmpeg is not available"); process.exit(1); }
  fs.mkdirSync(path.join(OUT, "clips"), { recursive: true });
  fs.mkdirSync(path.join(OUT, "pairs"), { recursive: true });
  fs.mkdirSync(path.join(OUT, "human"), { recursive: true });
  const active = supplierOrder();
  console.log(`suppliers: ${active.join(" → ")}; rubberband: ${caps.rubberband ? "yes" : "NO (fallback chains)"}`);

  const clips: Omit<Clip, "file">[] = [];
  // (1) every Bangla base voice, raw, as heard with the active suppliers (stand-ins collapse onto their real base)
  const heardBases = [...new Set(Object.values(BASE_VOICES).filter((b) => b.lang === "bn").map((b) => resolveBase(b.id, active)?.base).filter((b): b is string => !!b))];
  for (const [bi, b] of heardBases.entries()) {
    for (let s = 0; s < PER_PRESET; s++) {
      const si = (bi + s * 3) % SENTENCES.length;
      const r = await raw(b, SENTENCES[si]);
      if (r) clips.push({ audio: r.wav, condition: "A-raw-base", base: b, preset: "-", sentence: si + 1, supplierVoice: `${r.supplier}:${r.voice}`, timbre: "-", effects: "-", intended: `${BASE_VOICES[b].gender} adult`, note: BASE_VOICES[b].note });
    }
    // (4) low anchor: the base pushed ±6 st without formant preservation
    const r = await raw(b, SENTENCES[bi % SENTENCES.length]);
    if (r) for (const st of [6, -6]) clips.push({ audio: await runGraph([r.wav], lowAnchorGraph(st)), condition: "A-low-anchor", base: b, preset: "-", sentence: (bi % SENTENCES.length) + 1, supplierVoice: `${r.supplier}:${r.voice}`, timbre: `${st} st, formant shifted`, effects: "-", intended: "anchor (should score low)", note: "" });
  }
  // (2) every Bangla preset, base + chain
  for (const [pi, p] of Object.values(VOICE_PRESETS).entries()) {
    const v = soloVoice(p.id);
    for (let s = 0; s < PER_PRESET; s++) {
      const si = (pi + s * 3) % SENTENCES.length;
      const r = await raw(v.base, SENTENCES[si]);
      if (!r) continue;
      try {
        clips.push({ audio: await chain(v, r.wav, caps.rubberband), condition: "A-preset", base: v.base, preset: p.id, sentence: si + 1, supplierVoice: `${r.supplier}:${r.voice}`, timbre: JSON.stringify(v.timbre), effects: v.effects.join("+") || "-", intended: `${p.age} ${p.gender}`, note: p.label });
      } catch (e) { failures.push(`${p.id}: ${e instanceof Error ? e.message.slice(0, 160) : e}`); }
    }
  }
  // attention checks (12 §5.4 quality controls)
  for (const b of ["bn_bd_f", "bn_bd_m"]) {
    const r = await raw(b, ATTENTION);
    if (r) clips.push({ audio: r.wav, condition: "attention", base: b, preset: "-", sentence: "attention", supplierVoice: `${r.supplier}:${r.voice}`, timbre: "-", effects: "-", intended: "listener must answer 1", note: "" });
  }
  // v4 stimuli (MASTER §2.8): a beat-locked chant and a rap line, scored on A, D, E and "on the beat"
  {
    const crowd = soloVoice("young_man");
    const c = await raw(crowd.base, CHANT), rp = await raw(soloVoice("teen_boy").base, RAP);
    if (c) clips.push({ audio: await onBeat(await chain(crowd, c.wav, caps.rubberband), 100, 4, false), condition: "v4-chant", base: crowd.base, preset: "young_man", sentence: "chant", supplierVoice: `${c.supplier}:${c.voice}`, timbre: JSON.stringify(crowd.timbre), effects: "-", intended: "on the beat", note: "100 BPM, 4 beats" });
    if (rp) clips.push({ audio: await onBeat(await chain(soloVoice("teen_boy"), rp.wav, caps.rubberband), 90, 8, true), condition: "v4-rap", base: soloVoice("teen_boy").base, preset: "teen_boy", sentence: "rap", supplierVoice: `${rp.supplier}:${rp.voice}`, timbre: JSON.stringify(soloVoice("teen_boy").timbre), effects: "-", intended: "on the beat", note: "90 BPM, 2 bars" });
  }

  // (3) test B: the six-man cast (12 §1.3) and a family of women; every intended-different pair + same-voice controls
  const men = castVoices([{ id: "narrator", role: "narrator", gender: "male" }, { id: "hero", voice: "young_man" }, { id: "villain", voice: "heavy_man" }, { id: "father", voice: "father" }, { id: "grandfather", voice: "grandfather" }, { id: "cousin", voice: "kolkata_man" }, { id: "boy", voice: "boy" }]);
  const women = castVoices([{ id: "mother", voice: "mother" }, { id: "grandmother", voice: "grandmother" }, { id: "girl", voice: "girl" }, { id: "bride", voice: "young_woman" }]);
  const castNotes = [...men.notes, ...women.notes, ...clashes(men.voices).map((c) => `CLASH ${c.a}/${c.b}: ${c.reason}`)];
  const r0 = rng(SEED);
  type Pair = { a: CastVoice; b: CastVoice; sa: number; sb: number; kind: "different" | "same" };
  const pairs: Pair[] = [];
  for (const group of [men.voices, women.voices]) {
    const list = Object.values(group);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) pairs.push({ a: list[i], b: list[j], sa: Math.floor(r0() * 10), sb: Math.floor(r0() * 10), kind: "different" });
  }
  for (const v of Object.values(men.voices).slice(0, 6)) { const sa = Math.floor(r0() * 10); pairs.push({ a: v, b: v, sa, sb: (sa + 5) % 10, kind: "same" }); }
  const pairRows: (string | number)[][] = [["pair", "first", "second", "kind", "a_id", "a_preset", "a_base", "a_variant", "a_timbre", "b_id", "b_preset", "b_base", "b_variant", "b_timbre", "same_base"]];
  const pairOrder = shuffle(pairs.flatMap((p) => [p, { ...p, a: p.b, b: p.a, sa: p.sb, sb: p.sa }]), rng(SEED + 1));
  let pn = 0;
  for (const p of pairOrder) {
    const ra = await raw(p.a.base, SENTENCES[p.sa]), rb = await raw(p.b.base, SENTENCES[p.sb]);
    if (!ra || !rb) continue;
    const id = `p${String(++pn).padStart(3, "0")}`;
    fs.writeFileSync(path.join(OUT, "pairs", `${id}-a.wav`), await chain(p.a, ra.wav, caps.rubberband));
    fs.writeFileSync(path.join(OUT, "pairs", `${id}-b.wav`), await chain(p.b, rb.wav, caps.rubberband));
    pairRows.push([id, `${id}-a.wav`, `${id}-b.wav`, p.kind, p.a.id, p.a.preset, p.a.base, p.a.variant, JSON.stringify(p.a.timbre), p.b.id, p.b.preset, p.b.base, p.b.variant, JSON.stringify(p.b.timbre), p.a.base === p.b.base ? "yes" : "no"]);
  }

  // write the clips, shuffled and anonymous
  const order = shuffle(clips, rng(SEED + 2)).map((c, i) => ({ ...c, file: `c${String(i + 1).padStart(3, "0")}.wav` }));
  for (const c of order) fs.writeFileSync(path.join(OUT, "clips", c.file), c.audio);

  const LISTENERS = 16;
  const keyRows: (string | number)[][] = [["clip", "condition", "base", "preset", "sentence", "supplier_voice", "timbre", "effects", "intended", "note", "seconds"]];
  for (const c of order) keyRows.push([c.file, c.condition, c.base, c.preset, c.sentence, c.supplierVoice, c.timbre, c.effects, c.intended, c.note, wavDurationSec(c.audio).toFixed(2)]);
  fs.writeFileSync(path.join(OUT, "key.csv"), csv(keyRows));

  const perListener = ["A_mos_1to5", "C_who(boy|young man|adult man|old man|girl|young woman|adult woman|old woman)", "D_from(Bangladesh|Kolkata|other|not Bangla)", "D_ok_for_Dhaka(y/n)", "E_flags(robotic;chipmunk;drunk;foreign;mocking)", "beat_on(y/n, chant/rap only)"];
  const head = ["clip", ...Array.from({ length: LISTENERS }, (_, i) => perListener.map((q) => `L${String(i + 1).padStart(2, "0")}_${q}`)).flat()];
  fs.writeFileSync(path.join(OUT, "sheet-clips.csv"), csv([head, ...order.map((c) => [c.file, ...Array(head.length - 1).fill("")])]));
  const pairHead = ["pair", ...Array.from({ length: LISTENERS }, (_, i) => [`L${String(i + 1).padStart(2, "0")}_same_person(y/n)`, `L${String(i + 1).padStart(2, "0")}_confidence_1to3`]).flat()];
  fs.writeFileSync(path.join(OUT, "sheet-pairs.csv"), csv([pairHead, ...pairRows.slice(1).map((r) => [r[0], ...Array(pairHead.length - 1).fill("")])]));
  fs.writeFileSync(path.join(OUT, "key-pairs.csv"), csv(pairRows));
  fs.writeFileSync(path.join(OUT, "sentences.txt"), SENTENCES.map((s, i) => `${i + 1}. ${s}`).join("\n") + `\n\nattention: ${ATTENTION}\nchant: ${CHANT}\nrap: ${RAP}\n`);
  fs.writeFileSync(path.join(OUT, "human", "READ-ME.txt"), "Hidden human reference (12 §5.3): one person we own the recording of reads sentences 1-10 of ../sentences.txt, one WAV per sentence (h01.wav … h10.wav), quiet room, phone-earphone level. Add them to the clip list before the session; listeners who rate them below 4 are dropped.\n");
  fs.writeFileSync(path.join(OUT, "INSTRUCTIONS.txt"), [
    "NATIVE-LISTENER TEST (MASTER §2.8 V13, 12 §5). Nothing here has been uploaded or sent.",
    "",
    `Pack: ${order.length} clips (tests A, C, D, E), ${pn} pair plays (test B, every pair in both orders). Seed ${SEED}. Suppliers: ${active.join(" → ")}.`,
    "Panel: 16 native Bangla listeners (8 Dhaka, 3 Chattogram, 2 Sylhet, 3 Kolkata or diaspora), mixed gender, ages 18-60, 4 regular FB reel viewers 35+. Earphones. About 25 minutes. Paid by bKash. Record only age band and district.",
    "Before the session: add the human reference (human/READ-ME.txt). Keep key.csv and key-pairs.csv away from listeners.",
    "",
    "A  How natural does this voice sound? 1-5.        Pass: preset MOS >= 3.5 and >= raw base MOS - 0.4.",
    "B  Are these the same person? yes/no + 1-3.        Pass: >= 85% 'different' on every intended-different pair; >= 80% 'same' on controls.",
    "C  Who is it? (8 choices)                          Pass: intended category is the top answer, >= 60%.",
    "D  Where is this speaker from?                     Pass for Dhaka characters: Bangladesh >= 60%, or 'OK for Dhaka' >= 70%.",
    "E  Tick: robotic, chipmunk, drunk, foreign, mocking. Pass: each flag < 10%.",
    "v4 chant and rap clips: also 'on the beat?'. `line.flow` is used only if they pass A, D, E and the beat question.",
    "",
    "Controls: two attention clips ask for answer 1 (drop listeners who miss them); drop listeners who rate the human reference below 4. Randomised order is fixed by the seed; play pairs as listed (each appears in both orders).",
    "Outcome per preset: keep / retune / drop. Convert test B into V6's numbers (src/lib/voice/cast.ts DISTINCT): the smallest formant + pitch + rate offset that still scored >= 85% 'different'.",
    "",
    "Casting used for test B:",
    ...Object.values(men.voices).concat(Object.values(women.voices)).map((v) => `  ${v.id}: ${v.preset} on ${v.base} (${v.supplierVoice}), variant ${v.variant}, ${JSON.stringify(v.timbre)}`),
    ...castNotes.map((n) => `  note: ${n}`),
    ...(failures.length ? ["", "Clips that could not be made:", ...failures.map((f) => `  ${f}`)] : []),
  ].join("\n") + "\n");
  fs.writeFileSync(path.join(OUT, "index.html"), `<!DOCTYPE html><html lang="bn"><meta charset="utf-8"><title>Listener test</title><body style="font-family:sans-serif;max-width:640px;margin:2rem auto">
<h1>শোনার পরীক্ষা</h1><p>Play each clip once, then answer on the sheet. Clips:</p>
${order.map((c) => `<p>${c.file.replace(".wav", "")} <audio controls preload="none" src="clips/${c.file}"></audio></p>`).join("\n")}
<h2>Pairs</h2>
${pairRows.slice(1).map((r) => `<p>${r[0]} <audio controls preload="none" src="pairs/${r[1]}"></audio> <audio controls preload="none" src="pairs/${r[2]}"></audio></p>`).join("\n")}
</body></html>\n`);

  console.log(`listener test: ${order.length} clips, ${pn} pair plays → ${path.relative(process.cwd(), OUT)}${failures.length ? `  (${failures.length} clips failed, see INSTRUCTIONS.txt)` : ""}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
