/**
 * Voice system check (MASTER §2.8, Phase 1 item 12):
 *   npm run check:voice                 pure checks + Edge synthesis (free) through every preset and effect chain
 *   npm run check:voice -- --no-net     pure checks and ffmpeg on a generated tone only (offline)
 *   npm run check:voice -- --keep       also writes the clips to test-videos/voice-check/ to listen to
 *
 * Pure part: every preset points at real bases, aliases read, junk never throws, the V6 distinctness rule, casting
 * six men distinct on Edge alone (and a seventh flagged for the narrator), dormant suppliers fall back to stand-ins.
 * Audio part: each chain produces sound of the right length (raw length ÷ rate, within 4% + 60 ms), the two-voice
 * mixer gives the right total length, the speaker signal has one value per frame, and synthesize("preset:…") works.
 * Azure and Chirp are never called (no keys are set; this check forces them off anyway).
 */
import fs from "node:fs";
import path from "node:path";
import { buildGraph, EFFECT_IDS, readEffects } from "../src/lib/voice/chains";
import { castVoices, clashes, distinct, resolveBase, soloVoice } from "../src/lib/voice/cast";
import { supplierOrder } from "../src/lib/voice/config";
import { ffmpegCaps, runGraph } from "../src/lib/voice/ffmpeg";
import { BASE_VOICES, PRESET_IDS, VOICE_PRESETS, getPreset, readPresetId } from "../src/lib/voice/presets";
import { HURRIED, hurryFor, MAX_HURRY } from "../src/lib/voice/fit";
import { tighten } from "../src/lib/voice/tighten";
import type { SceneTimeline } from "../src/remotion/schema";
import { peakLevel, silenceWav, speakerSignal, wavDurationSec, wavOf } from "../src/lib/voice/wav";

const args = new Set(process.argv.slice(2));
const NET = !args.has("--no-net");
const KEEP = args.has("--keep");
const OUT = path.join(process.cwd(), "test-videos", "voice-check");

// keep the paid suppliers off whatever the shell has (this is a free check)
for (const k of ["AZURE_SPEECH_KEY", "GOOGLE_TTS_API_KEY"]) delete process.env[k];
process.env.VOICE_SUPPLIERS = "edge";

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: unknown, detail?: unknown) {
  if (ok) passed++;
  else failures.push(detail === undefined ? name : `${name}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
}
function noThrow(name: string, fn: () => unknown) {
  try { fn(); passed++; } catch (e) { failures.push(`${name} threw: ${e instanceof Error ? e.message : e}`); }
}

// ───────────── pure ─────────────
check("about fifteen human presets plus role voices", PRESET_IDS.length >= 19, PRESET_IDS.length);
for (const p of Object.values(VOICE_PRESETS)) {
  check(`${p.id} has known bases`, p.bases.length > 0 && p.bases.every((b) => BASE_VOICES[b]) && p.enBases.every((b) => BASE_VOICES[b]), p.bases);
  check(`${p.id} effects exist`, (p.effects ?? []).every((e) => readEffects(e).length === 1), p.effects);
  if (p.age === "child") check(`${p.id} starts from a female base`, BASE_VOICES[p.bases[0]].gender === "female");
}
for (const b of Object.values(BASE_VOICES)) if (b.standIn) check(`${b.id} stand-in exists`, !!BASE_VOICES[b.standIn]);
check("aliases", readPresetId("Dadu") === "grandfather" && readPresetId("দাদি") === "grandmother" && readPresetId("preset:Narrator Horror") === "narrator_horror" && readPresetId("nobody") === undefined && readPresetId(42) === undefined);
check("effect aliases", JSON.stringify(readEffects("device:phone, Loudspeaker, nope, whisper")) === JSON.stringify(["phone", "pa", "whisper"]));
check("getPreset falls back by age and gender", getPreset("??", { gender: "female", age: "old" }).id === "grandmother");
noThrow("junk casting", () => { castVoices(null); castVoices([1, "x", { id: "" }, { id: "a", voice: {} }, { id: "a" }]); castVoices({} as never); });
noThrow("junk graphs", () => { buildGraph({ pitchSt: NaN, formant: 99, rate: -3 } as never, ["??", "phone"]); });
check("only Edge is active without keys", JSON.stringify(supplierOrder()) === JSON.stringify(["edge"]), supplierOrder());
check("a dormant Chirp voice stands in on Edge", resolveBase("bn_in_m_charon")?.voice === "bn-IN-BashkarNeural", resolveBase("bn_in_m_charon"));
check("Chirp is used when active", resolveBase("bn_in_m_charon", ["azure", "chirp", "edge"])?.voice === "bn-IN-Chirp3-HD-Charon");
check("Azure first for the Edge four when active", resolveBase("bn_bd_m", ["azure", "chirp", "edge"])?.supplier === "azure");

// a line without its dead air, and a reel that ends by the longest length
{
  const rate = 24000, tone = (sec: number, amp = 0.4) => { const b = Buffer.alloc(Math.round(sec * rate) * 2); for (let i = 0; i < b.length / 2; i++) b.writeInt16LE(Math.round(Math.sin(i * 0.06) * amp * 32767), i * 2); return b; }, hush = (sec: number) => Buffer.alloc(Math.round(sec * rate) * 2);
  const line = wavOf(Buffer.concat([hush(0.4), tone(1), hush(1.1), tone(0.8), hush(0.2), tone(0.5), tone(0.1, 0.02), hush(0.9)]), rate), words = [{ text: "ক", start: 0.4, end: 1.4 }, { text: "খ", start: 2.5, end: 3.3 }, { text: "গ", start: 3.5, end: 4.1 }], t = tighten(line, words), sound = (b: Buffer) => { let n = 0; for (let i = 44; i < b.length; i += 2) if (Math.abs(b.readInt16LE(i)) > 100) n++; return n; };
  check("dead air goes: head, long pause and tail", t.durationSec > 3 && t.durationSec < 3.25, t.durationSec);
  check("no sound goes with it, not even a faint last one", sound(t.audio) === sound(line), [sound(line), sound(t.audio)]);
  check("the words move with their sound", !!t.words && Math.abs(t.words[0].start - 0.06) < 0.03 && Math.abs(t.words[1].start - 1.4) < 0.04 && Math.abs(t.words[2].end - t.words[2].start - 0.6) < 0.03, t.words);
  const twice = tighten(t.audio, t.words); check("a tight line stays as it is", Math.abs(twice.durationSec - t.durationSec) < 0.02);
  noThrow("junk recordings", () => { tighten(Buffer.alloc(0), null); tighten(Buffer.from("not a recording"), null); tighten(wavOf(hush(1), rate), null); });
  const reel = (sec: number, url = "a.wav") => ({ fps: 30, scenes: Array.from({ length: 12 }, () => ({ durationSec: 2, audioDurationSec: sec, audioUrl: url })), script: { sections: [{ end: 70 }] } }) as unknown as SceneTimeline;
  check("a reel that fits is not hurried", hurryFor(reel(5.3)) === 1); const q = hurryFor(reel(5.8)); check("one a little over is said just fast enough", q > 1 && q <= MAX_HURRY && 12 * (5.8 / q + 0.5) <= 70.1, q);
  check("never over the most that sounds natural, and never twice", hurryFor(reel(9)) === MAX_HURRY && HURRIED.test("s1-ab-q112.wav") && hurryFor(reel(9, "s1-ab-q112.wav")) === 1);
}

// the V6 rule
const base = { base: "bn_bd_m", timbre: { pitchSt: 0, formant: 0, rate: 1 } };
check("pitch alone is the same man", !distinct(base, { base: "bn_bd_m", timbre: { pitchSt: 3, formant: 0, rate: 1 } }).ok);
check("formant+pitch+rate together is a new man", distinct(base, { base: "bn_bd_m", timbre: { pitchSt: 2, formant: 0.06, rate: 1.08 } }).ok);
check("a different base is always distinct", distinct(base, { base: "bn_in_m", timbre: base.timbre }).ok);

// six men on Edge alone (12 §1.3): hero, villain, father, grandfather, Kolkata cousin, boy, plus a narrator
const six = [
  { id: "hero", gender: "male", age: "young" },
  { id: "villain", voice: "heavy_man" },
  { id: "father", voice: "father" },
  { id: "dadu", voice: "dadu" },
  { id: "cousin", voice: "kolkata_man" },
  { id: "boy", gender: "male", age: "child" },
  { id: "narrator", role: "narrator", gender: "male" },
];
const sixCast = castVoices(six);
check("six men and a narrator, all distinct on Edge", clashes(sixCast.voices).length === 0, clashes(sixCast.voices));
check("the boy is on a female base", BASE_VOICES[sixCast.voices.boy?.base]?.gender === "female", sixCast.voices.boy);
check("casting is deterministic", JSON.stringify(castVoices(six).voices) === JSON.stringify(sixCast.voices));
const withChirp = castVoices(six, { suppliers: ["azure", "chirp", "edge"] });
check("with Chirp the villain gets his own deep voice", withChirp.voices.villain?.supplierVoice === "bn-IN-Chirp3-HD-Charon" && clashes(withChirp.voices).length === 0, withChirp.voices.villain);
const crowd = castVoices([...six, { id: "m7", gender: "male", age: "adult" }, { id: "m8", gender: "male", age: "adult" }]);
check("a man beyond the distinct set is flagged for the narrator", Object.values(crowd.voices).some((v) => v.absorb === "narrator") && crowd.notes.some((n) => /narrator/.test(n)), crowd.notes);
const canon = castVoices([{ id: "a", voice: "young_man", timbre: "v2", canon: "series1" }, { id: "b", voice: "young_man" }]);
check("a canon voice keeps its locked variant", canon.voices.a.variant === 2 && clashes(canon.voices).length === 0, canon.voices);
const women = castVoices([{ id: "ma", voice: "mother" }, { id: "dadi", voice: "dadi" }, { id: "girl", voice: "girl" }, { id: "bou", voice: "young_woman" }, { id: "narrator", role: "narrator", gender: "female" }]);
check("a family of women is distinct", clashes(women.voices).length === 0, clashes(women.voices));
check("a ghost effect from the cast record", castVoices([{ id: "petni", gender: "female", timbre: "ghost_f" }]).voices.petni.effects.includes("ghost_f"));

// ───────────── audio ─────────────
/** frequency of a steady tone from its rising zero crossings (middle half, away from fades) */
function toneHz(buf: Buffer): number {
  const off = 44, n = Math.floor((buf.length - off) / 2), a = Math.floor(n / 4), b = Math.floor((3 * n) / 4);
  let crossings = 0, prev = buf.readInt16LE(off + a * 2);
  for (let i = a + 1; i < b; i++) { const v = buf.readInt16LE(off + i * 2); if (prev < 0 && v >= 0) crossings++; prev = v; }
  return crossings / ((b - a) / 24000);
}

const tolerance = (expected: number) => expected * 0.04 + 0.06;
function writeClip(name: string, buf: Buffer) {
  if (!KEEP) return;
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(path.join(OUT, `${name}.wav`), buf);
}

async function audio() {
  const caps = await ffmpegCaps();
  check("ffmpeg is available", caps.ok);
  if (!caps.ok) return;
  if (!caps.rubberband) console.warn("ffmpeg has no rubberband: chains use the resample fallback");
  // offline: a two-second voice-like tone stands in for speech
  const tone = await runGraph([silenceWav(0.1)], "aevalsrc='0.4*sin(2*PI*180*t)*(0.6+0.4*sin(2*PI*3*t))':s=24000:d=2[out]", { timeoutMs: 15_000 }).catch(() => null);
  const sources: { name: string; audio: Buffer; dur: number; female: boolean }[] = [];
  if (tone) sources.push({ name: "tone", audio: tone, dur: wavDurationSec(tone), female: false });
  check("tone source", !!tone && wavDurationSec(tone) > 1.9);

  if (NET) {
    const { edgeTts } = await import("../src/lib/tts");
    for (const [voice, female] of [["bn-BD-PradeepNeural", false], ["bn-BD-NabanitaNeural", true]] as const) {
      try {
        const r = await edgeTts("আমি কাল সকালে বাজারে যাব, তুমি কি আমার সঙ্গে আসবে?", voice);
        // decode the MP3 once so lengths compare like for like
        const wav = await runGraph([r.audio], "[0:a]aresample=24000,aformat=sample_fmts=s16:channel_layouts=mono[out]");
        sources.push({ name: voice.split("-")[2].replace("Neural", "").toLowerCase(), audio: wav, dur: wavDurationSec(wav), female });
        check(`Edge ${voice} speaks`, wavDurationSec(wav) > 1.5, wavDurationSec(wav));
        check(`Edge ${voice} word timings`, (r.words?.length ?? 0) >= 4, r.words?.length);
      } catch (e) {
        failures.push(`Edge ${voice}: ${e instanceof Error ? e.message : e}`);
      }
    }
  }

  // every preset (on a matching source) and every effect, each with the right length
  for (const src of sources) {
    const jobs: { name: string; timbre: (typeof VOICE_PRESETS)[string]["timbre"]; effects: string[] }[] = [];
    if (src.name !== "tone") {
      for (const p of Object.values(VOICE_PRESETS)) if ((p.gender === "female" || p.age === "child") === src.female) jobs.push({ name: `preset-${p.id}`, timbre: soloVoice(p.id).timbre, effects: p.effects ?? [] });
    }
    for (const e of EFFECT_IDS) jobs.push({ name: `fx-${e}`, timbre: { pitchSt: 0, formant: 0, rate: 1 }, effects: [e] });
    jobs.push({ name: "v6-up", timbre: { pitchSt: 2, formant: 0.06, rate: 1.08 }, effects: [] }, { name: "v6-down", timbre: { pitchSt: -2, formant: -0.06, rate: 0.92 }, effects: [] });
    for (const j of jobs) {
      const g = buildGraph(j.timbre, j.effects, { durSec: src.dur, rubberband: caps.rubberband });
      try {
        const out = await runGraph([src.audio], g.graph, { timeoutMs: 30_000 });
        const got = wavDurationSec(out), want = src.dur * g.lengthFactor + g.tailSec;
        check(`${src.name} ${j.name} length`, Math.abs(got - want) <= tolerance(want), { got: got.toFixed(3), want: want.toFixed(3) });
        check(`${src.name} ${j.name} is not silent`, peakLevel(out) > 0.01, peakLevel(out));
        writeClip(`${src.name}-${j.name}`, out);
        // the pitch really moved: count zero crossings of the 180 Hz tone (+2 st → ≈ 202 Hz)
        if (src.name === "tone" && (j.name === "v6-up" || j.name === "v6-down")) {
          const hz = toneHz(out), want = 180 * 2 ** (j.timbre.pitchSt / 12);
          check(`tone ${j.name} pitch`, Math.abs(hz - want) / want < 0.03, { hz: hz.toFixed(1), want: want.toFixed(1) });
        }
      } catch (e) {
        failures.push(`${src.name} ${j.name}: ${e instanceof Error ? e.message.slice(0, 200) : e}`);
      }
    }
  }

  // two voices at once
  const { mixLines, speakTogether } = await import("../src/lib/voice/line");
  const a = sources.find((s) => s.name !== "tone") ?? sources[0], b = sources.find((s) => s !== a && s.name !== "tone") ?? sources[0];
  if (a && b) {
    const ov = await speakTogether(a.audio, b.audio, { mode: "overlap", overlapSec: 0.6 });
    check("overlap length = A + B − overlap", Math.abs(ov.durationSec - (a.dur + b.dur - 0.6)) <= 0.08, { got: ov.durationSec, want: a.dur + b.dur - 0.6 });
    writeClip("mix-overlap", ov.audio);
    const w = await speakTogether(a.audio, b.audio, { mode: "with", mix: 0.5 });
    check("double voice length = the longer one", Math.abs(w.durationSec - Math.max(a.dur, b.dur)) <= 0.08, { got: w.durationSec });
    writeClip("mix-with", w.audio);
    const m = await mixLines([{ audio: a.audio, at: 0 }, { audio: b.audio, at: 1.5, gain: 0.8 }, { audio: a.audio, at: 3 }]);
    check("line mixer length = latest end", Math.abs(m.durationSec - Math.max(a.dur, 1.5 + b.dur, 3 + a.dur)) <= 0.08, m.durationSec);
    const sig = speakerSignal(a.audio, 30);
    check("speaker signal: one value per frame", Math.abs(sig.amp.length - a.dur * 30) <= 2 && sig.talking.some(Boolean), sig.amp.length);
  }
  const empty = await mixLines([]);
  check("an empty mix is a short silence", empty.durationSec > 0);

  if (NET) {
    const { voiceLine } = await import("../src/lib/voice/line");
    const { synthesize } = await import("../src/lib/tts");
    try {
      const cast = castVoices(six);
      const g = await voiceLine("দাদু বললেন, আস্তে চলো বাবা।", cast.voices.dadu, { fresh: true });
      check("voiceLine: grandfather is chained", g.chained && g.mime === "audio/wav" && g.durationSec > 1, { chained: g.chained, notes: g.notes });
      check("voiceLine: length follows the rate", Math.abs(g.durationSec - g.rawDurationSec / cast.voices.dadu.timbre.rate) <= tolerance(g.durationSec), { got: g.durationSec, raw: g.rawDurationSec });
      check("voiceLine: word timings scaled", !g.words || (g.words.at(-1)!.end <= g.durationSec + 0.1), g.words?.at(-1));
      writeClip("line-dadu", g.audio);
      const p = await synthesize("হ্যালো? কে বলছেন?", "edge", "preset:young_woman+phone");
      check("synthesize(preset:…) goes through the chain", p.mime === "audio/wav" && p.durationSec > 0.8, p.durationSec);
      writeClip("line-phone", p.audio);
      const e = await voiceLine("   ", "boy");
      check("an empty line is silence, not an error", e.durationSec > 0 && e.supplier === "none");
      const ghost = await voiceLine("খোকা... দরজা খোল", castVoices([{ id: "nishi", gender: "female", timbre: "ghost_f" }]).voices.nishi, { effects: ["mimic"], fresh: true });
      check("ghost + mimic chain", ghost.chained && peakLevel(ghost.audio) > 0.01, ghost.notes);
      writeClip("line-ghost-mimic", ghost.audio);
    } catch (e) {
      failures.push(`voiceLine: ${e instanceof Error ? e.message : e}`);
    }
  }
}

audio()
  .catch((e) => failures.push(`audio part crashed: ${e instanceof Error ? e.stack : e}`))
  .finally(() => {
    console.log(`check:voice  ${passed} passed, ${failures.length} failed${KEEP ? `  (clips in ${path.relative(process.cwd(), OUT)})` : ""}`);
    for (const f of failures) console.log(`  ✗ ${f}`);
    process.exit(failures.length ? 1 : 0);
  });
