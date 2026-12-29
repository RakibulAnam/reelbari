/**
 * A reel's designed voices are deleted from Google when it is done, and a full or slow Google never leaves a reel
 * silent:  npm run check:voices-gone
 * Google is a stand-in here (nothing is paid for); the backup voice is the real, free one.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SceneTimeline } from "../src/remotion/schema";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "voices-gone-"));
process.chdir(dir);
process.env.GEMINI_API_KEY = "test-only";
process.env.VOICE_BUDGET_MS = "48000";
delete process.env.VOICE_TOGETHER;
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"]) delete process.env[k];

let failed = 0;
const ok = (c: unknown, what: string, more?: unknown) => { console.log(`${c ? "ok  " : "FAIL"} ${what}${c || more === undefined ? "" : `: ${JSON.stringify(more)}`}`); if (!c) failed++; };

// ── the stand-in for Google ──
type V = { id: string; display_name: string; expire_time: string };
const YEAR = 365 * 86_400_000, stored = new Map<string, V>(), spoke: string[] = [];
let made = 0, mode: "well" | "full" | "slow" = "well", speech: "well" | "down" = "well";
const add = (id: string, display_name: string, idleH = 0) => stored.set(id, { id, display_name, expire_time: new Date(Date.now() + YEAR - idleH * 3_600_000).toISOString() });
const tone = () => { const n = 24000, b = Buffer.alloc(44 + n * 2); b.write("RIFF", 0); b.writeUInt32LE(36 + n * 2, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(24000, 24); b.writeUInt32LE(48000, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 2, 40); for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin(i * 0.06) * 9000), 44 + i * 2); return b; };
const real = globalThis.fetch;
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.includes("generativelanguage.googleapis.com")) return real(input, init);
  const p = new URL(url).pathname.replace("/v1beta/", ""), method = init?.method ?? "GET", body = init?.body ? JSON.parse(String(init.body)) : null;
  if (p === "voices" && method === "GET") return json({ voices: [...stored.values(), { id: "Kore", type: "prebuilt" }] });
  if (method === "DELETE") return stored.delete(p.split("/")[1]) ? json({}) : json({}, 404);
  if (p === "voices") {
    if (mode === "slow") return new Promise((_, rej) => init?.signal?.addEventListener("abort", () => rej(init.signal!.reason)));
    if (mode === "full" && stored.size >= 3) return json({ error: { message: "Maximum stored voices reached. Delete unused voices via VoicesService.DeleteVoice" } }, 429);
    const id = `voice_t${++made}`; add(id, body.voice.display_name); return json({ id });
  }
  const v = body.generation_config.speech_config[0].voice;
  if (speech === "down") return json({ error: { message: "no" } }, 400);
  if (!stored.has(v)) return json({ error: { message: "voice not found" } }, 404);
  spoke.push(v);
  return json({ steps: [{ type: "model_output", content: [{ type: "audio", data: tone().toString("base64") }] }] });
}) as typeof fetch;

async function main() {
  const { SAMPLE_TIMELINES } = await import("../src/remotion/samples");
  const { SceneTimelineSchema } = await import("../src/remotion/schema");
  const { recordReel } = await import("../src/lib/voice/record");
  const { leftBehind, releaseVoices, sweepVoices, withReelVoices } = await import("../src/lib/voice/release");
  const { voiceBrief } = await import("../src/lib/voice/casting");
  const base = SceneTimelineSchema.parse({ ...SAMPLE_TIMELINES.rubberHose, template: "toon", staging: undefined });
  const two = (base.characters.length ? base.characters : []).slice(0, 2).map((c) => c.id);
  const film: SceneTimeline = { ...base, scenes: base.scenes.slice(0, 4).map((s, i) => ({ ...s, voiceover: `এটা ${["এক", "দুই", "তিন", "চার"][i]} নম্বর কথা।`, speaker: two[i % 2] ?? "", narrated: false, audioUrl: null, audioDurationSec: null, words: null })) } as SceneTimeline;
  const who = (projectId: string) => ({ userId: "u", projectId }), silent = (t: SceneTimeline) => t.scenes.filter((s) => s.voiceover.trim() && (!s.audioUrl || s.audioUrl.endsWith("voice-silence.mp4"))).length;
  const speakers = new Set(film.scenes.map((s) => voiceBrief(film, s).key)).size, make = (id: string, t = film) => withReelVoices(id, () => recordReel(t, who(id)));
  const refs = () => Object.keys(JSON.parse(fs.existsSync(".demo/voices.json") ? fs.readFileSync(".demo/voices.json", "utf8") : "{}"));
  const quiet = console.warn; console.warn = () => undefined;

  ok(speakers === 2, "the test film has two speakers", speakers);
  add("voice_theirs", "tc-someone-else", 999); add("voice_old", "reelbari-female-bn", 999);

  // two reels with the same people, at the same time
  const [a, b] = await Promise.all([make("reel-a"), make("reel-b")]);
  ok(silent(a.timeline) + silent(b.timeline) === 0 && spoke.length === 8, "both reels have every line, in Google's voices", spoke.length);
  ok(made === 4, "each reel had its own two voices", made);
  ok([...stored.keys()].sort().join() === "voice_old,voice_theirs", "their voices are gone from Google, and nobody else's", [...stored.keys()]);
  ok(refs().length === 0, "and forgotten here", refs());

  // one line changed in a finished reel: all the lines of that speaker, and only those
  spoke.length = 0;
  const changed = { ...a.timeline, scenes: a.timeline.scenes.map((s, i) => (i === 0 ? { ...s, voiceover: "এটা নতুন কথা।", audioUrl: null, audioDurationSec: null, words: null } : s)) } as SceneTimeline;
  const c = await make("reel-a", changed);
  ok(spoke.length === 2 && new Set(spoke).size === 1, "a changed line: its speaker is recorded again with one voice", spoke);
  ok(c.timeline.scenes[1].audioUrl === a.timeline.scenes[1].audioUrl && c.timeline.scenes[2].audioUrl !== a.timeline.scenes[2].audioUrl, "the other speaker keeps the recording");
  ok(stored.size === 2, "and that voice is gone too", [...stored.keys()]);

  // a try that fails keeps its voices for the next one; the last failure lets them go
  await withReelVoices("reel-f", async () => { await recordReel(film, who("reel-f")); throw new Error("stopped"); }).catch(() => undefined);
  ok(stored.size === 4 && refs().length === 2, "a stopped try keeps its voices for the next try", stored.size);
  await releaseVoices("reel-f");
  ok(stored.size === 2 && refs().length === 0, "given up: they are deleted", stored.size);

  // Google is full
  mode = "full"; add("voice_x", "reelbari-male-bn", 999); spoke.length = 0;
  let t0 = Date.now(), r = await make("reel-c");
  ok(silent(r.timeline) === 0 && r.silentLines === 0 && !spoke.length, "Google full: every line is in the backup voice, none silent", [r.silentLines, spoke.length]);
  ok(Date.now() - t0 < 20_000, "and without waiting for Google", Date.now() - t0);
  add("voice_left", "reelbari-r0123456789-male-bn", 72); stored.delete("voice_x"); stored.delete("voice_old");
  await sweepVoices(true); ok(!stored.has("voice_left") && stored.has("voice_theirs"), "the clean-up takes what a stopped reel left, and only that", [...stored.keys()]);
  ok(leftBehind([{ id: "voice_n", display_name: "reelbari-r0123456789-male-bn", expire_time: new Date(Date.now() + YEAR - 3_600_000).toISOString() }, { id: "voice_q", display_name: "reelbari-r0123456789-male-bn" }]).length === 0, "a voice in use, or without a date, is left alone");

  // Google does not answer at all, or cannot speak
  mode = "slow"; t0 = Date.now(); r = await make("reel-d");
  ok(r.silentLines === 0 && silent(r.timeline) === 0, `Google silent: none of the lines are (${Math.round((Date.now() - t0) / 1000)} s)`, r.silentLines);
  mode = "well"; speech = "down"; r = await make("reel-e");
  ok(r.silentLines === 0 && silent(r.timeline) === 0, "Google cannot speak: the backup voice does", r.silentLines);
  ok([...stored.keys()].join() === "voice_theirs", "nothing of ours is left at Google", [...stored.keys()]);
  console.warn = quiet;
}
main().catch((e) => { console.error(e); failed++; }).finally(() => { process.chdir(os.tmpdir()); fs.rmSync(dir, { recursive: true, force: true }); console.log(failed ? `\n${failed} failed` : "\nall ok"); process.exit(failed ? 1 : 0); });
