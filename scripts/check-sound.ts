/**
 * Sound kit check (MASTER item 11):
 *   npm run check:sound                 render the library, beds and music; check levels, lengths, loops, plans
 *   npm run check:sound -- --out <dir>  also keep a listening set of WAVs there (default: a temp folder)
 *   npm run check:sound -- --quick      skip the full bed and music sweep (one of each)
 *   npm run check:sound -- --remotion   also render a mix through Remotion's audio path (bundles a fixture, ~1 min)
 *
 * Pure: no server, no network, no browser. Every number checked is the file a reel would play: peak under the
 * -1 dBFS ceiling, loudness on target (BS.1770), the declared length, seamless loops, the same samples for the same
 * recipe, and junk input never throwing.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  BED_IDS, BED_LUFS, MODERN_MOODS, MOODS, STYLE_SOUNDS, MUSIC_LUFS, MUSIC_MOODS, SFX, SFX_IDS, SURFACES, bedFor, dbToGain, fingerprint, fromWav, isSfx, lufs, peakOf, readManifest, renderBed, renderMusic,
  renderRef, renderSfx, resolveSound, rmsOf, snapToMarker, songForm, soundRecords, toWav, writeMixFiles, planReelSound, RATE,
} from "../src/lib/sound";
import { recordProblems } from "../src/remotion/kit/record";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";
import { bankUrl, contactRef, duckAmount, duckGain, readMix, soundKey, type SoundMix } from "../src/remotion/sound/mix";
import { contactsFor } from "../src/remotion/stage/contact";
import { ensureStaging } from "../src/remotion/stage/direct";
import type { Staging } from "../src/remotion/stage/types";
import { bundleFixture } from "../src/lib/render/remotion";

const args = process.argv.slice(2);
const QUICK = args.includes("--quick");
const REMOTION = args.includes("--remotion");
const OUT = (() => { const i = args.indexOf("--out"); return i >= 0 && args[i + 1] ? path.resolve(args[i + 1]) : path.join(os.tmpdir(), "reelbari-sound-check"); })();
fs.mkdirSync(OUT, { recursive: true });

let passed = 0;
const failures: string[] = [];
function check(name: string, ok: unknown, detail?: unknown) {
  if (ok) passed++;
  else failures.push(detail === undefined ? name : `${name}: ${typeof detail === "string" ? detail : JSON.stringify(detail)}`);
}
function noThrow(name: string, fn: () => unknown) {
  try { fn(); passed++; } catch (e) { failures.push(`${name} threw: ${e instanceof Error ? e.message : String(e)}`); }
}
const db = (g: number) => (g > 0 ? 20 * Math.log10(g) : -180);
const CEIL = dbToGain(-1) + 1e-4;
const finite = (b: Float32Array) => b.every((v) => Number.isFinite(v));
const save = (name: string, s: Float32Array) => fs.writeFileSync(path.join(OUT, `${name}.wav`), toWav(s, RATE));
const t0 = Date.now();

// ── 1. every effect: renders, finite, under the ceiling, audible, the declared kind of length, deterministic ──
for (const id of SFX_IDS) {
  const d = SFX[id];
  const a = renderSfx(id, { seed: 7, strength: 0.7, seconds: d.long ? 4 : undefined });
  const b = renderSfx(id, { seed: 7, strength: 0.7, seconds: d.long ? 4 : undefined });
  const p = peakOf(a.samples), sec = a.samples.length / RATE;
  check(`sfx ${id}: finite`, finite(a.samples));
  check(`sfx ${id}: peak under -1 dBFS`, p <= CEIL, `${db(p).toFixed(2)} dBFS`);
  check(`sfx ${id}: audible`, p > dbToGain(-20), `${db(p).toFixed(1)} dBFS`);
  check(`sfx ${id}: length`, d.long ? Math.abs(sec - 4) < 0.6 : sec > 0.05 && sec <= 7, `${sec.toFixed(2)} s`);
  check(`sfx ${id}: deterministic`, fingerprint(a.samples) === fingerprint(b.samples));
  check(`sfx ${id}: known`, a.known);
}
// variation: another seed is another take (noise-based sounds)
for (const id of ["footsteps", "impact", "whoosh", "rain", "crowd_murmur"]) check(`sfx ${id}: a new seed is a new take`, fingerprint(renderSfx(id, { seed: 1 }).samples) !== fingerprint(renderSfx(id, { seed: 2 }).samples));
// impacts get louder and longer with strength
{
  const lv = [0, 1 / 3, 2 / 3, 1].map((s) => renderSfx("impact", { seed: 3, strength: s }));
  check("impact: peak rises with strength", lv.every((x, i) => i === 0 || peakOf(x.samples) > peakOf(lv[i - 1].samples)), lv.map((x) => db(peakOf(x.samples)).toFixed(1)));
  check("impact: heavier is longer", lv[3].samples.length > lv[0].samples.length);
  check("impact: strength 1 sits at -1 dBFS", Math.abs(db(peakOf(lv[3].samples)) + 1) < 0.3, db(peakOf(lv[3].samples)));
  lv.forEach((x, i) => save(`impact_${i}`, x.samples));
}
for (const s of SURFACES) { const f = renderSfx("footsteps", { variant: s, seconds: 2.4, seed: 5 }); check(`footsteps on ${s}: several steps`, f.samples.length / RATE > 1.5); save(`footsteps_${s}`, f.samples); }
for (const id of ["door_creak", "door_slam", "door_knock", "tea_pour", "phone_buzz", "phone_ring", "bell", "gong", "boing", "slide_whistle_up", "slide_whistle_down", "riser", "sub_drop", "pressure_cooker", "sad_trombone", "zoom_triple"]) save(id, renderSfx(id, { seed: 4 }).samples);
for (const v of ["chime", "boing", "riser", "brass_hit", "low_bell", "dun_dun"]) save(`sting_${v}`, renderSfx("sting", { variant: v }).samples);
for (const id of ["rain", "crickets", "birds", "crowd_murmur", "traffic", "sea", "wind", "fan"]) save(`long_${id}`, renderSfx(id, { seconds: 8, seed: 2, variant: id === "rain" ? "tin" : undefined }).samples);

// ── 2. beds: 30 s loops at -23 LUFS, no seam, one per place and time ──
{
  const ids = QUICK ? (["village_evening"] as const) : BED_IDS;
  for (const id of ids) {
    const t = Date.now();
    const b = renderBed(id, 30, 1);
    const ms = Date.now() - t;
    const s = b.samples, L = lufs(s), p = peakOf(s);
    check(`bed ${id}: 30 s`, Math.abs(s.length / RATE - 30) < 0.05, s.length / RATE);
    check(`bed ${id}: at ${BED_LUFS} LUFS`, Math.abs(L - BED_LUFS) < 1.5, L.toFixed(2));
    check(`bed ${id}: peak under -1 dBFS`, p <= CEIL, db(p).toFixed(2));
    check(`bed ${id}: finite`, finite(s));
    // the seam: the jump from the last sample to the first is no bigger than the bed's usual sample-to-sample step
    let step = 0; for (let i = 1; i < s.length; i++) step = Math.max(step, Math.abs(s[i] - s[i - 1]));
    const seam = Math.abs(s[0] - s[s.length - 1]);
    check(`bed ${id}: loops without a click`, seam <= step + 1e-6, { seam, step });
    // and the level either side of the seam matches
    const w = Math.round(0.25 * RATE), head = rmsOf(s.subarray(0, w)), tail = rmsOf(s.subarray(s.length - w));
    check(`bed ${id}: level matches across the loop`, Math.abs(db(head) - db(tail)) < 6, { head: db(head).toFixed(1), tail: db(tail).toFixed(1) });
    check(`bed ${id}: renders in under 5 s`, ms < 5000, ms);
    save(`bed_${id}`, s);
  }
  check("bed: deterministic", fingerprint(renderBed("dhaka_street", 10, 3).samples) === fingerprint(renderBed("dhaka_street", 10, 3).samples));
  const cases: [unknown, unknown, unknown, string][] = [
    ["village", "golden", undefined, "village_evening"], ["village", 19, undefined, "village_evening"], ["street", "day", undefined, "dhaka_street"], ["home", "day", "rain", "rain_tin"],
    ["office", "day", undefined, "office"], ["classroom", "day", undefined, "classroom"], ["jungle", "night", undefined, "night_jungle"], ["sundarbans", 23, undefined, "night_jungle"],
    ["ghat", "day", undefined, "ghat"], ["village", "night", undefined, "village_night"], ["field", "day", "storm", "storm"], [42, null, {}, "village_day"],
  ];
  for (const [p, t, w, want] of cases) check(`bedFor(${String(p)}, ${String(t)}, ${String(w)})`, bedFor(p, t, w) === want, bedFor(p, t, w));
}

// ── 3. music: six moods on a song form, fitted to the reel, at -18 LUFS ──
{
  const moods = QUICK ? (["comic"] as const) : MUSIC_MOODS;
  for (const m of moods) {
    const t = Date.now();
    const r = renderMusic(m, { seconds: 32, seed: 1 });
    const ms = Date.now() - t;
    const f = r.form, L = lufs(r.samples), p = peakOf(r.samples);
    check(`music ${m}: intro, A, B ..., outro`, f.sections[0].kind === "intro" && f.sections[f.sections.length - 1].kind === "outro" && f.sections.some((s) => s.kind === "A") && f.sections.some((s) => s.kind === "B"), f.sections.map((s) => s.kind));
    check(`music ${m}: sections tile the bars`, f.sections.every((s, i) => i === 0 || s.startBar === f.sections[i - 1].startBar + f.sections[i - 1].bars) && f.sections.reduce((a, s) => a + s.bars, 0) === f.bars);
    check(`music ${m}: fitted to the reel (whole bars within one bar of 32 s)`, Math.abs(f.bars * f.barSec - 32) <= f.barSec, f.bars * f.barSec);
    check(`music ${m}: the file is the form's length`, Math.abs(r.samples.length / RATE - f.seconds) < 0.01);
    check(`music ${m}: markers on every downbeat`, f.markers.length === f.bars && f.markers.every((x, i) => Math.abs(x - i * f.barSec) < 1e-3));
    check(`music ${m}: at ${MUSIC_LUFS} LUFS`, Math.abs(L - MUSIC_LUFS) < 1.5, L.toFixed(2));
    check(`music ${m}: peak under -1 dBFS`, p <= CEIL, db(p).toFixed(2));
    check(`music ${m}: finite`, finite(r.samples));
    check(`music ${m}: renders in under 8 s`, ms < 8000, ms);
    save(`music_${m}`, r.samples);
  }
  const a = renderMusic("warm", { seconds: 20, seed: 9 }), b = renderMusic("warm", { seconds: 20, seed: 9 });
  check("music: deterministic", fingerprint(a.samples) === fingerprint(b.samples));
  const loop = renderMusic("comic", { seconds: 16, seed: 2, loop: true });
  check("music loop: A and B only, exact bars", loop.form.loop && loop.form.sections.every((s) => s.kind === "A" || s.kind === "B") && Math.abs(loop.samples.length / RATE - loop.form.bars * loop.form.barSec) < 0.01);
  save("music_comic_loop", loop.samples);
  const form = songForm("heroic", 60);
  const B = form.sections.find((s) => s.kind === "B")!;
  check("snapToMarker: a cut near a section lands on it", snapToMarker(form, B.startSec + 0.3) === B.startSec);
  check("snapToMarker: bars", Math.abs(snapToMarker(form, form.barSec * 3 - 0.1, "bar") - form.barSec * 3) < 1e-3);
  check("snapToMarker: far from any marker stays put", snapToMarker(form, B.startSec + form.barSec * 2.5, "section", 0.2) === B.startSec + form.barSec * 2.5);
  check("songForm: a short reel still has a form", songForm("sad", 5).bars >= 6);
}

// ── 4. WAV round trip ──
{
  const s = renderSfx("ding").samples;
  const back = fromWav(toWav(s));
  check("wav: reads back", !!back && back.rate === RATE && back.samples.length === s.length && Math.abs(back.samples[200] - s[200]) < 1e-3);
  check("wav: junk is not a wav", fromWav(new Uint8Array([1, 2, 3])) === undefined);
}

// ── 5. the recorded tier: receipts, licences, fallback ──
{
  const notes: string[] = [];
  const m = readManifest({ sounds: [
    { id: "rec.door_creak.01", replaces: "door_creak", file: "sound/recorded/door_creak_01.wav", mic: "close", lufs: -20, sync: [0.4], receipt: { source: "freesound", url: "https://freesound.org/s/1/", licence: "CC0", soundId: "1", date: "2026-12-01" } },
    { id: "rec.rain.01", replaces: "bed:rain_tin", file: "sound/recorded/rain_01.wav", mic: "field", receipt: { source: "freesound", url: "https://freesound.org/s/2/", licence: "CC BY-NC", date: "2026-12-01" } },
    { id: "rec.bbc.01", replaces: "thunder", file: "x.wav", mic: "field", receipt: { source: "BBC Sound Effects", url: "https://x", licence: "cc0", date: "2026-01-01" } },
    { id: "rec.nodate", replaces: "door_slam", file: "y.wav", receipt: { source: "kenney", url: "https://kenney.nl", licence: "cc0" } },
    { id: "rec.kitchen.whistle", replaces: "pressure_cooker", file: "sound/own/whistle.wav", mic: "close", receipt: { source: "own-kitchen-2026", licence: "own", date: "2026-11-02" } },
    { id: "rec.unknown", replaces: "lightsaber", file: "z.wav" },
    { id: "rec.evil", replaces: "pop", file: "../../etc/passwd" },
    "junk", null, { id: "rec.door_creak.01", replaces: "door_creak", file: "dup.wav" },
  ] }, notes);
  const ok = (id: string) => m.find((x) => x.id === id)?.ok;
  check("manifest: a CC0 file with a full receipt is usable", ok("rec.door_creak.01") === true);
  check("manifest: CC BY-NC is refused", ok("rec.rain.01") === false);
  check("manifest: BBC is refused whatever it says", ok("rec.bbc.01") === false);
  check("manifest: a receipt with no date is refused", ok("rec.nodate") === false);
  check("manifest: our own recording needs no URL", ok("rec.kitchen.whistle") === true);
  check("manifest: unknown targets, bad paths and junk are left out", !m.some((x) => x.id === "rec.unknown" || x.id === "rec.evil") && m.length === 5, m.map((x) => x.id));
  check("manifest: notes explain", notes.length >= 5, notes);
  noThrow("manifest: junk", () => { readManifest(42); readManifest({ sounds: "x" }); readManifest(undefined); });
  check("resolve: procedural by default", resolveSound("door_creak", undefined, m).tier === "procedural");
  check("resolve: a usable recording when asked", resolveSound("door_creak", "recorded", m).tier === "recorded");
  const r = resolveSound("bed:rain_tin", "recorded", m);
  check("resolve: a refused recording falls back to procedural, flagged", r.tier === "procedural" && r.flagged);
  check("resolve: silent when the plan says so", resolveSound("bed:rain_tin", "recorded", m, "silent").tier === "silent");
  check("resolve: quiet fallback", resolveSound("door_slam", "recorded", m, "procedural").tier === "procedural" && !(resolveSound("door_slam", "recorded", m, "procedural") as { flagged: boolean }).flagged);
  const recs = soundRecords(m);
  check("catalogue: a record per sound, bed and mood, plus the recordings", recs.length === SFX_IDS.length + BED_IDS.length + MUSIC_MOODS.length + MODERN_MOODS.length + m.length, recs.length);
  // Phase 5: the modern moods are planned and rendered like the old ones (plan.ts musicFor, render.ts renderRef)
  check("modern moods: planned by their exact names, rendered on their own song form", MODERN_MOODS.every((md) => { const r = renderRef({ kind: "music", mood: md, seconds: 8, seed: 3 }); return r.ok && r.seconds > 6 && r.peak < 1 && !!r.form; }));
  const probs = recs.filter((x) => x.sound?.tier === "procedural").flatMap(recordProblems);
  check("catalogue: procedural sound records pass the kit's CI rules", probs.length === 0, probs.slice(0, 5));
  check("catalogue: recordings carry tier and mic", recs.filter((x) => x.sound?.tier === "recorded").every((x) => !!x.sound?.mic));
}

// ── 6. ducking ──
{
  const sp = [{ from: 100, to: 200 }];
  check("duck: full inside a line", duckAmount(150, sp, 4, 10) === 1);
  check("duck: ramps in before a line", duckAmount(98, sp, 4, 10) > 0 && duckAmount(98, sp, 4, 10) < 1 && duckAmount(90, sp, 4, 10) === 0);
  check("duck: lets go after", duckAmount(205, sp, 4, 10) > 0 && duckAmount(215, sp, 4, 10) === 0);
  check("duck: -12 dB under speech", Math.abs(db(duckGain(150, sp, -12)) + 12) < 1e-6 && duckGain(0, sp, -12) === 1);
  check("duck: no speech, no duck", duckAmount(5, [], 4, 10) === 0 && duckAmount(5, undefined, 4, 10) === 0);
}

// ── 7. plans: back-compatible, then a reel that asks for sound ──
async function plans() {
  const full = ensureStaging(SAMPLE_TIMELINES.rubberHose), base = { ...full, staging: { ...(full.staging as Staging), sound: undefined } } as typeof full;
  const silent = planReelSound(base);
  check("plan: a staging that asks for no sound gets a disabled mix", !silent.mix.enabled && silent.refs.length === 0);
  const st = base.staging as Staging;
  const shots = st.shots.map((s, i) => (i === 0 ? { ...s, shakes: [0.5], fx: [{ t: 0.3, text: "ঠক ঠক!", at: st.sets[0].pieces[0]?.id ?? "door" }] } : s));
  const tl = { ...base, staging: { ...st, shots, sound: { mix: "normal" as const }, tone: { preset: "comic" as const, register: "comic" as const, intensity: 1 as const, cap: { people: 1 as const, creatures: 1 as const, objects: 1 as const } } } };
  const { mix, refs } = planReelSound(tl as typeof base);
  check("plan: a reel with a sound field is enabled", mix.enabled, mix.flags);
  check("plan: beds cover the reel without gaps", mix.beds.length > 0 && mix.beds[0].from === 0 && mix.beds[mix.beds.length - 1].to === mix.totalFrames && mix.beds.every((b, i) => i === 0 || b.from === mix.beds[i - 1].to), mix.beds.map((b) => [b.ref.id, b.from, b.to]));
  // every style has its own band: a comic reel plays what the style puts in the place of "comic" (its one mood for everything, or its own comic one), or "comic" itself; always on a form
  for (const [id, own] of Object.entries(STYLE_SOUNDS)) {
    const m = planReelSound({ ...tl, template: id } as typeof base).mix.music, mood = own.default ?? "comic", want = own.replace?.[`music:${mood}`] ?? mood;
    check(`plan: a comic ${id} reel plays ${want}, on a form`, m?.ref.mood === want && !!MOODS[want] && (m?.form.sections.length ?? 0) >= 3, [m?.ref.mood, m?.form.sections.length]);
  }
  check("plan: every shot has a floor and a register", mix.surfaces.length === tl.scenes.length && mix.registers.length === tl.scenes.length);
  const contacts = contactsFor(tl.staging as Staging, tl as typeof base, mix.fps);
  check("plan: the staged shake and sound word are contacts", contacts.length >= 2, contacts.map((c) => `${c.kind}@${c.f}`));
  const needed = contacts.map((c, k) => soundKey(contactRef(c, mix.surfaces[c.shot], mix.registers[c.shot], k)));
  const keys = new Set(refs.map(soundKey));
  check("plan: every contact's sound is in the palette", needed.every((k) => keys.has(k)), needed.filter((k) => !keys.has(k)));
  check("plan: the sound word ঠক picks the knock", contacts.some((c) => c.text && contactRef(c).id === "door_knock"));
  const foley = planReelSound({ ...tl, staging: { ...tl.staging, sound: { mix: "foley_first", music: "none" } } } as typeof base);
  check("plan: foley-first has no music", foley.mix.enabled && !foley.mix.music && foley.mix.mix === "foley_first");
  const sad = planReelSound({ ...tl, staging: { ...tl.staging, sound: { mix: "normal", music: "sad" } } } as typeof base);
  check("plan: a named mood wins", sad.mix.music?.ref.mood === "sad");
  const forced = planReelSound(base, { force: true });
  check("plan: force gives it sound all the same", forced.mix.enabled && forced.refs.length > 0);
  const off = planReelSound({ ...tl, sfx: false } as typeof base);
  check("plan: sfx off leaves no contact palette", off.refs.every((r) => r.kind !== "sfx"));
  // speech: a scene with a voice is ducked under
  const spoken = { ...tl, scenes: tl.scenes.map((s, i) => (i === 0 ? { ...s, audioUrl: "https://x/a.mp3", audioDurationSec: 2, words: [{ text: "a", start: 0.2, end: 0.6 }, { text: "b", start: 0.7, end: 1.4 }] } : s)) };
  const sp = planReelSound(spoken as typeof base).mix.speech;
  check("plan: speech spans from word timings, merged across short gaps", sp.length === 1 && sp[0].from === 6 && sp[0].to >= 42, sp);

  // fill the bank into a folder (what the demo does) and check what the layer would find
  const dir = path.join(OUT, "bank");
  const t = Date.now();
  const filled: SoundMix = await writeMixFiles(mix, refs, dir, "https://example.test/sound-cache");
  const ms = Date.now() - t;
  check("bank: every bed and the music have a URL", filled.beds.every((b) => !!b.url) && !!filled.music?.url);
  check("bank: every contact finds a file", contacts.every((c, k) => !!bankUrl(filled.bank, contactRef(c, mix.surfaces[c.shot], mix.registers[c.shot], k))));
  check("bank: an unknown contact falls back to an impact", !!bankUrl(filled.bank, { kind: "sfx", id: "nonsense", strength: 1, seed: 1 }));
  check("bank: files are on disk", refs.every((r) => fs.existsSync(path.join(dir, `${soundKey(r)}.wav`))));
  const again = Date.now();
  await writeMixFiles(mix, refs, dir, "https://example.test/sound-cache");
  check("bank: a second fill renders nothing (keys are recipes)", Date.now() - again < Math.max(200, ms / 4), { first: ms, second: Date.now() - again });
  check("readMix: the filled mix survives JSON", JSON.stringify(readMix(JSON.parse(JSON.stringify(filled)))) === JSON.stringify(readMix(filled)));
  const recordedTier = await writeMixFiles(mix, refs.filter((r) => r.kind === "bed"), path.join(OUT, "bank2"), "https://example.test/s", { tier: { beds: "recorded", fallback: "procedural_flagged" }, manifest: [] });
  check("bank: recorded tier with no recordings plays procedural, flagged", recordedTier.beds.every((b) => !!b.url) && recordedTier.flags.some((f) => /procedural/.test(f)), recordedTier.flags);
}

// ── 8. junk never throws ──
noThrow("junk: renderSfx", () => { renderSfx("nope"); renderSfx("impact", { strength: NaN, seed: -1, seconds: Infinity }); renderSfx("rain", { seconds: -5, variant: "lava" }); });
noThrow("junk: renderBed", () => { renderBed("nowhere", NaN, NaN); });
noThrow("junk: renderMusic", () => { renderMusic("disco", { seconds: -3 }); renderMusic("sad", { seconds: 1e9 }); });
noThrow("junk: plans and mixes", () => { planReelSound(null as never); planReelSound({ scenes: [] } as never); readMix("x"); readMix({ beds: [{}], music: 5, bank: { a: 3 } }); renderRef({ kind: "sfx", id: "x" }); });
check("junk: an unknown sfx is reported unknown", !renderSfx("nope").known && !isSfx("nope"));
check("junk: readMix of garbage is disabled", readMix(null).enabled === false);

// ── 9. (optional) the SoundLayer through Remotion: a bed and music duck under a line, a contact hits on its frame ──
async function remotion() {
  if (!REMOTION) return;
  const pub = path.join(OUT, "remotion-public");
  const fps = 30, total = 150;
  const bed = { kind: "bed" as const, id: "village_evening", seconds: 30, seed: 1 };
  const mus = { kind: "music" as const, mood: "warm", seconds: 5, seed: 1 };
  const hit = { kind: "sfx" as const, id: "impact", strength: 1, seed: 1 };
  const mix0: SoundMix = {
    version: 1, enabled: true, mix: "normal", fps, totalFrames: total,
    beds: [{ from: 0, to: total, ref: bed, key: soundKey(bed), gainDb: 0 }],
    music: { from: 0, ref: mus, key: soundKey(mus), gainDb: 0, form: { bpm: 90, barSec: 8 / 3, bars: 2, sections: [], markers: [] } },
    hits: [], speech: [{ from: 45, to: 90 }], bank: {}, surfaces: ["dirt"], registers: ["warm"], flags: [],
  };
  const filled = await writeMixFiles(mix0, [bed, mus, hit], pub, "");
  // URLs relative to the public folder
  const rel = (u?: string) => u?.replace(/^\/+/, "");
  const mix: SoundMix = { ...filled, bank: Object.fromEntries(Object.entries(filled.bank).map(([k, v]) => [k, rel(v)!])), beds: filled.beds.map((b) => ({ ...b, url: rel(b.url) })), music: filled.music ? { ...filled.music, url: rel(filled.music.url) } : undefined };
  const { renderMedia, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await bundleFixture(path.join(process.cwd(), "src", "remotion", "sound", "fixture-entry.ts"), { publicDir: pub });
  const inputProps = { mix, contacts: [{ f: 110, kind: "hit", strength: 1, shot: 0 }] };
  const composition = await selectComposition({ serveUrl, id: "SoundMix", inputProps, timeoutInMilliseconds: 120_000 });
  const outFile = path.join(OUT, "remotion-mix.wav");
  await renderMedia({ serveUrl, composition, codec: "wav", outputLocation: outFile, inputProps, logLevel: "error" });
  const wav = fromWav(new Uint8Array(fs.readFileSync(outFile)));
  check("remotion: the render is a readable wav", !!wav, "not 16-bit PCM");
  if (!wav) return;
  const at = (a: number, b: number) => db(rmsOf(wav.samples.subarray(Math.round(a * wav.rate), Math.round(b * wav.rate))));
  const before = at(0.9, 1.4), during = at(2.0, 2.9), hitWin = at(3.65, 3.8), quiet = at(3.3, 3.6);
  check("remotion: the mix is audible", before > -50, before);
  check("remotion: music and bed duck under the line (at least 6 dB)", before - during >= 6, { before, during });
  check("remotion: the contact lands on its frame", hitWin - quiet >= 6, { quiet, hitWin });
  check("remotion: the length is the mix's", Math.abs(wav.samples.length / wav.rate - total / fps) < 0.1, wav.samples.length / wav.rate);
}

plans().then(remotion).then(() => {
  const s = ((Date.now() - t0) / 1000).toFixed(1);
  if (failures.length) {
    console.error(`check:sound FAILED (${failures.length} of ${passed + failures.length}, ${s} s):\n  - ${failures.join("\n  - ")}`);
    process.exit(1);
  }
  console.log(`check:sound OK: ${passed} checks in ${s} s. Listening set: ${OUT}`);
}).catch((e) => { console.error("check:sound crashed:", e); process.exit(1); });
