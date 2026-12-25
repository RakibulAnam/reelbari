/**
 * Does the picture show the sentence? A file of sentences in, right or wrong with the reason out, by the same eye the app
 * mends its reels with (src/lib/story/check/eye.ts). For sentences nobody has built for: write twenty new ones, score, throw them away.
 *   npm run check:eye -- <file.txt | folder of bench stories> [ids...]   one sentence a line, "id | sentence" or only the sentence
 *     --live               answers not recorded yet are asked of the local proxy (http://127.0.0.1:8788/), about a minute each
 *     --answers <folder>   where answers are kept (beside the file: <file>.answers)
 *     --keep <folder>      the finished timelines, and list.json for `bench-pictures.ts stills` (before, at the word, after)
 *     --made <folder>      judge finished timelines there, make nothing      --at-once <n>  films side by side (2)
 * A "record" or "twice" is the writer's, "small", "covered", "doer" the camera's, "reach", "pose", "relation", "still", "unchanged" the stage's.
 * On sentences it had never seen it agreed with a person 47 times in 78, and was wrong mostly by being too kind: look at the stills of what it calls right before you count it.
 *     --style <id>         all in one style (else the seven in turn)         --json <file>  every verdict
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { safeEnv, withAnswers, type Any } from "./fixtures/story/run";

const args = process.argv.slice(2), WITH = ["--answers", "--keep", "--made", "--at-once", "--style", "--json", "--one"], opt = (k: string): string | undefined => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined), plain = args.filter((a, i) => !a.startsWith("--") && !WITH.includes(args[i - 1])), root = process.env.EYE_ROOT ?? process.cwd();
const STYLES = ["clay", "notebookDoodle", "retro3d", "halftoneComic", "lightShadow", "rubberHose", "nakshiKantha"];
type Line = { id: string; text: string; style: string; lang: "bn" | "en" };
export type Verdict = { id: string; text: string; style: string; right: boolean; why: { kind: string; text: string }[]; at: number; sec: number; by?: string; calls?: number; cpu?: number; error?: string };
const read = (file: string): Line[] => {
  const ids = plain.slice(1), pick = (l: Line[]) => l.filter((x) => !ids.length || ids.includes(x.id)).map((x) => ({ ...x, style: opt("--style") ?? x.style }));
  if (fs.statSync(file).isDirectory()) return pick(fs.readdirSync(file).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(file, f), "utf8")) as Line));
  return pick(fs.readFileSync(file, "utf8").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).map((l, i) => { const p = l.split("|").map((x) => x.trim()), text = p.length > 1 ? p[1] : p[0]; return { id: p.length > 1 ? p[0] : `s${String(i + 1).padStart(2, "0")}`, text, style: STYLES[i % STYLES.length], lang: /[\u0980-\u09ff]/.test(text) ? "bn" as const : "en" as const }; }));
};

/** the sentence through the app's own steps, letter by letter: draft, studio, silent voice, cuts on the words */
async function film(s: Line): Promise<Any> {
  const { settleInput, composeDraft } = await import("../src/lib/drafting"), { directStage, work } = await import("../src/lib/llm"), { silentLine } = await import("../src/lib/voice/reel"), { fitVoicedLength } = await import("../src/lib/voice/fit"), { retimeShots } = await import("../src/lib/studio/shots"), { SceneTimelineSchema } = await import("../src/remotion/schema");
  const base = { topic: s.text, template: s.style, language: s.lang, targetSeconds: 15 } as Any, set = (settleInput as Any)({ ...base, limit: 70, cutOk: true, as: "script" }), d = await (composeDraft as Any)({ ...base, ...set }); if (d.kind !== "draft") throw new Error("no draft");
  const r = await (work as Any)({ budgetMs: 1_500_000 }, () => (directStage as Any)(d.timeline, { page: `eye-${s.id}`, source: s.text }));
  const scenes = r.timeline.scenes.map((x: Any) => (x.voiceover.trim() ? { ...x, audioUrl: null, ...silentLine(x.voiceover.trim()) } : { ...x, audioUrl: null, audioDurationSec: null, words: null }));
  return retimeShots((fitVoicedLength as Any)((SceneTimelineSchema as Any).parse({ ...r.timeline, scenes })));
}

async function one(): Promise<void> {
  const out = opt("--one")!, s = JSON.parse(fs.readFileSync(path.join(out, `${plain[0]}.in.json`), "utf8")) as Line & { answers: string }, file = path.join(out, `${s.id}.json`); safeEnv("eye"); console.warn = console.info = () => undefined; console.log = () => undefined;
  let v: Verdict = { id: s.id, text: s.text, style: s.style, right: false, why: [], at: 0, sec: 0 };
  try {
    let t: Any, calls = 0; if (opt("--made")) t = JSON.parse(fs.readFileSync(path.join(opt("--made")!, `${s.id}.json`), "utf8")); else { const { r, n } = await withAnswers(path.join(s.answers, `${s.id}.json`), args.includes("--live"), () => film(s)); t = r; calls = n.missing; }
    fs.writeFileSync(path.join(out, `${s.id}.tl.json`), JSON.stringify(t)); const c0 = process.cpuUsage(), { verdictOf } = await import("./fixtures/story/eye"), e = verdictOf(t), c = process.cpuUsage(c0); v = { ...v, ...e, calls, cpu: (c.user + c.system) / 1e6 };
  } catch (e) { v.error = e instanceof Error ? e.message.slice(0, 200) : String(e); v.why = [{ kind: "no film", text: v.error }]; }
  fs.writeFileSync(file, JSON.stringify(v)); fs.rmSync(process.env.FRESHNESS_FILE!, { force: true }); process.exit(0);
}

async function all(): Promise<void> {
  const file = path.resolve(plain[0] ?? ""); if (!plain[0] || !fs.existsSync(file)) { console.error("check:eye <file of sentences>"); process.exit(2); }
  const list = read(file), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "check-eye-")), answers = path.resolve(opt("--answers") ?? `${file}.answers`), bin = path.join(tmp, "eye.cjs"), t0 = Date.now();
  // one bundle for all of them: a process loads in half a second then, and every film has an engine of its own
  const { buildSync } = await import("esbuild"), stub = path.join(tmp, "empty.js"); fs.writeFileSync(stub, "module.exports={}");
  buildSync({ entryPoints: [path.join(root, "scripts/check-eye.ts")], bundle: true, platform: "node", format: "cjs", outfile: bin, logLevel: "error", jsx: "automatic", define: { "import.meta.url": JSON.stringify(`file://${root}/scripts/check-eye.ts`) }, alias: { "server-only": stub }, tsconfig: path.join(root, "tsconfig.json"), loader: { ".woff2": "dataurl", ".png": "dataurl" }, external: ["esbuild"], absWorkingDir: root });
  const rest = [...list], done = new Map<string, Verdict>(), pass = [...(args.includes("--live") ? ["--live"] : []), ...(opt("--made") ? ["--made", path.resolve(opt("--made")!)] : [])];
  await Promise.all(Array.from({ length: Math.max(1, Number(opt("--at-once") ?? 2)) }, async () => { for (let s = rest.shift(); s; s = rest.shift()) { const x = s; fs.writeFileSync(path.join(tmp, `${x.id}.in.json`), JSON.stringify({ ...x, answers })); await new Promise<void>((ok) => { const c = spawn(process.execPath, [bin, x.id, "--one", tmp, ...pass], { cwd: root, stdio: "ignore", env: { ...process.env, EYE_ROOT: root, NODE_PATH: path.join(root, "node_modules") } }); c.on("exit", () => ok()); c.on("error", () => ok()); }); const f = path.join(tmp, `${x.id}.json`); done.set(x.id, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) as Verdict : { id: x.id, text: x.text, style: x.style, right: false, why: [{ kind: "no film", text: "the process died" }], at: 0, sec: 0, error: "died" }); if (opt("--keep") && fs.existsSync(path.join(tmp, `${x.id}.tl.json`))) { fs.mkdirSync(opt("--keep")!, { recursive: true }); fs.copyFileSync(path.join(tmp, `${x.id}.tl.json`), path.join(opt("--keep")!, `${x.id}.json`)); } } }));
  const l = list.map((x) => done.get(x.id)!), kinds = new Map<string, number>(); for (const v of l) { console.log(`${v.right ? "ok   " : "WRONG"} ${v.id.padEnd(6)} ${v.style.padEnd(14)} ${v.text}${v.calls ? `   (${v.calls} answers missing)` : ""}`); if (!v.right) for (const w of v.why) console.log(`        ${w.kind}: ${w.text}`); for (const k of new Set(v.why.map((w) => w.kind))) if (!v.right) kinds.set(k, (kinds.get(k) ?? 0) + 1); }
  console.log(`\n${l.filter((v) => v.right).length} of ${l.length} right   ${[...kinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(", ")}   (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  if (opt("--json")) fs.writeFileSync(opt("--json")!, JSON.stringify(l, null, 1));
  if (opt("--keep")) fs.writeFileSync(path.join(opt("--keep")!, "list.json"), JSON.stringify(l.filter((v) => !v.error).flatMap((v) => [-0.9, 0.15, 1].map((d, k) => ({ tl: path.resolve(opt("--keep")!, `${v.id}.json`), sec: Math.max(0.1, Math.min(v.sec - 0.1, v.at + d)), name: `${v.id}-${k}` })))));
  fs.rmSync(tmp, { recursive: true, force: true }); process.exit(0);
}
void (opt("--one") ? one() : all());
