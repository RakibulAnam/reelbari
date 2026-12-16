/**
 * The script side only (analysis + writer + script doctor), on real models, for a list of one-line ideas:
 * writes each script as readable text and reports dialogue share, scenes, cost and seconds per script.
 *   npx tsx --conditions=react-server --env-file=.env scripts/bench-scripts.ts <outDir> <suffix> [only=1,4,6]
 * Files: <outDir>/<n>-<suffix>.txt (scene lines with speaker) and <outDir>/<n>-<suffix>.json (the timeline).
 */
import fs from "node:fs";
import path from "node:path";
import * as llm from "../src/lib/llm";
import { analyzeRequest, generateTimeline, usageSince, type Usage } from "../src/lib/llm";
import { offlineAnalysis } from "../src/lib/director/analysis";
import type { TemplateId } from "../src/remotion/schema";

// USD per million tokens (OpenRouter's public list and Google's pricing page, December 2026)
const PRICE: Record<string, [number, number]> = {
  "anthropic/claude-haiku-5.5": [0.1, 0.5],
  "direct:gemini-3.8-flash": [0.75, 3.75],
  "direct:gemini-3.5-flash-lite": [0.3, 2.5],
  "google/gemini-3.8-flash": [0.825, 4.125],
};
export const IDEAS: [string, TemplateId][] = [
  ["জামাই শ্বশুরবাড়ি গেছে মজার ভিডিও", "flatCartoon"],
  ["অফিসের বস আর কর্মচারী", "flatCartoon"],
  ["ভূতের গল্প হাসির", "toonWorld"],
  ["পরীক্ষার আগের রাত", "stickman"],
  ["বাজারে দরদাম", "flatCartoon"],
  ["চা কেন ঘুম তাড়ায়", "notebookDoodle"],
  ["মোবাইল আসক্তি", "toonWorld"],
  ["ঈদের সালামি", "flatCartoon"],
  ["লোডশেডিং", "stickman"],
  ["বিয়ের ঘটক", "flatCartoon"],
];
const cost = (us: Usage[]) => us.reduce((s, u) => s + (u.inTok * (PRICE[u.model]?.[0] ?? 0) + u.outTok * (PRICE[u.model]?.[1] ?? 0)) / 1e6, 0);
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;

const [outDir, suffix, onlyArg] = process.argv.slice(2);
const only = onlyArg ? new Set(onlyArg.split(",").map(Number)) : null;
(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const rows: { n: number; scenes: number; spoken: number; writer: number; all: number; sec: number; maxWords: number }[] = [];
  await Promise.all(IDEAS.map(async ([topic, template], i) => {
    const n = i + 1;
    if (only && !only.has(n)) return;
    const t0 = Date.now();
    const input = { topic, template, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: 30 };
    const analysis = await analyzeRequest(input).then((r) => r.analysis).catch(() => offlineAnalysis(topic));
    const t1 = Date.now();
    const { timeline, source } = await generateTimeline({ ...input, analysis });
    const sec = (Date.now() - t0) / 1000;
    const name = (id: string) => timeline.characters.find((c) => c.id === id)?.name || id;
    const lines = timeline.scenes.map((s, k) => `${k + 1}. [${s.narrated || !s.speaker ? "narrator" : name(s.speaker)}] ${s.voiceover}`);
    const spoken = timeline.scenes.filter((s) => !s.narrated && s.speaker).length;
    const p = timeline.production;
    const head = [`IDEA: ${topic}`, `STYLE: ${template}   WRITER: ${source}   ${sec.toFixed(1)} s (analysis ${((t1 - t0) / 1000).toFixed(1)} s)`, `TITLE: ${timeline.title}`, `FORMAT: ${p?.format ?? "?"} / ${p?.people ?? "?"}`, ""];
    fs.writeFileSync(path.join(outDir, `${n}-${suffix}.txt`), [...head, ...lines, ""].join("\n"));
    fs.writeFileSync(path.join(outDir, `${n}-${suffix}.json`), JSON.stringify(timeline, null, 1));
    // what the script doctor did (absent on code without one): the writer's draft and the lines it replaced
    const note = (llm as unknown as { doctorNotes?: () => { topic: string; before: string[]; changed: number[]; scores: object; kept: string; why?: string }[] }).doctorNotes?.().find((d) => d.topic === topic);
    if (note) fs.writeFileSync(path.join(outDir, `${n}-${suffix}-doctor.txt`), [`DOCTOR: ${note.kept}${note.why ? ` (${note.why})` : ""}; changed scene(s) ${note.changed.join(", ") || "none"}; scores ${JSON.stringify(note.scores)}`, `ROOM: ${JSON.stringify(analysis.room ?? {})}`, "", "WRITER'S DRAFT BEFORE THE DOCTOR:", ...note.before.map((l, k) => `${k + 1}. ${l}`), ""].join("\n"));
    rows.push({ n, scenes: timeline.scenes.length, spoken, writer: 0, all: 0, sec, maxWords: Math.max(...timeline.scenes.map((s) => words(s.voiceover))) });
  }));
  rows.sort((a, b) => a.n - b.n);
  const us = usageSince(0);
  const by = new Map<string, Usage[]>();
  for (const u of us) by.set(`${u.role} @ ${u.model}`, [...(by.get(`${u.role} @ ${u.model}`) ?? []), u]);
  const k = rows.length || 1;
  console.log(`${suffix}: ${rows.length} scripts`);
  for (const r of rows) console.log(`  ${String(r.n).padStart(2)}  scenes ${r.scenes}  spoken ${r.spoken}/${r.scenes}  longest line ${r.maxWords} w  ${r.sec.toFixed(1)} s`);
  for (const [key, list] of by) console.log(`  ${key.padEnd(46)} calls ${String(list.length).padStart(3)}  in ${String(list.reduce((s, u) => s + u.inTok, 0)).padStart(7)}  out ${String(list.reduce((s, u) => s + u.outTok, 0)).padStart(6)}  $${cost(list).toFixed(4)}  avg ${(list.reduce((s, u) => s + u.ms, 0) / list.length / 1000).toFixed(1)} s`);
  const writerSide = us.filter((u) => u.role === "writer" || (u.role as string) === "doctor");
  const summary = {
    suffix, scripts: rows.length,
    avgScenes: +(rows.reduce((s, r) => s + r.scenes, 0) / k).toFixed(2),
    dialogueShare: +(rows.reduce((s, r) => s + r.spoken, 0) / Math.max(1, rows.reduce((s, r) => s + r.scenes, 0))).toFixed(3),
    writerCostPerScript: +(cost(writerSide) / k).toFixed(5),
    analysisCostPerScript: +(cost(us.filter((u) => u.role === "analysis")) / k).toFixed(5),
    totalCost: +cost(us).toFixed(4),
    avgSeconds: +(rows.reduce((s, r) => s + r.sec, 0) / k).toFixed(1),
  };
  console.log(JSON.stringify(summary));
  fs.writeFileSync(path.join(outDir, `summary-${suffix}.json`), JSON.stringify({ summary, rows }, null, 1));
})();
