/**
 * The script engine judged on real models: analysis + writer for a fixed set of inputs at 15, 30 and 60 seconds.
 * Each script is saved as readable text (who says each line, what is SEEN, the plan's mode, why and budget) with
 * its length check (words ÷ measured words-per-second against the target) and its cost.
 *   npx tsx --conditions=react-server --env-file=.env scripts/eval-scripts.ts [outDir] [only=football-30,tea-15]
 */
import fs from "node:fs";
import path from "node:path";
import { analyzeRequest, generateTimeline, keptShare, usageMark, usageSince } from "../src/lib/llm";
import { llmCost } from "../src/lib/cost";
import { countWords, lengthNote, SPOKEN_WPS, spokenSeconds } from "../src/lib/director/plan";
import type { TemplateId } from "../src/remotion/schema";

const FOOTBALL = fs.readFileSync(path.join(process.cwd(), "test-videos/round-17/ideas/football.txt"), "utf8").trim();
const PASTED = ["বর্ণনাকারী: রাত বারোটা। মেসের সবাই ঘুমে, শুধু রাফি জেগে।", "রাফি: দোস্ত, ওঠ! ফ্রিজে আমার বিরিয়ানিটা নাই!", "সজীব: আমি খাইনি। আমি তো ডায়েটে আছি।", "রাফি: তাহলে তোর দাড়িতে এই ভাত কীসের?", "সজীব: ওটা… ডায়েটের ভাত। ক্যালরি ছাড়া।", "রাফি: ঠিক আছে। কাল থেকে তোর ডায়েটের বিলও তুই দিবি।"].join("\n");

export const CASES: [name: string, topic: string, template: TemplateId, seconds: number[]][] = [
  ["football", FOOTBALL, "rubberHose", [15, 30, 60]],
  ["jamai", "জামাই শ্বশুরবাড়ি গেছে মজার ভিডিও", "rubberHose", [15, 30]],
  ["kripon", "এক কৃপণ লোকের গল্প", "lightShadow", [30]],
  ["tea", "চা কেন ঘুম তাড়ায়", "notebookDoodle", [15, 30]],
  ["bazar", "বাজারে দরদাম", "rubberHose", [15]],
  ["pasted", PASTED, "rubberHose", [30, 15]],
  ["office", "অফিসে প্রথম দিন", "retro3d", [30]],
  ["fox", "শিয়াল আর কাকের গল্প, শেষে মজার টুইস্ট", "lightShadow", [30]],
];

const args = process.argv.slice(2);
const outDir = args.find((a) => !a.startsWith("only=")) ?? path.join(process.cwd(), "test-videos/scripts-eval");
const only = args.find((a) => a.startsWith("only="))?.slice(5).split(",");

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const rows: string[] = [];
  let total = 0;
  for (const [name, topic, template, lengths] of CASES) for (const seconds of lengths) {
    const id = `${name}-${seconds}`;
    if (only && !only.includes(id) && !only.includes(name)) continue;
    const mark = usageMark();
    const t0 = Date.now();
    const input = { topic, template, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: seconds };
    try {
      const { analysis } = await analyzeRequest(input);
      const { timeline, source } = await generateTimeline({ ...input, analysis });
      const used = usageSince(mark);
      const usd = used.reduce((s, u) => s + (llmCost(u) || 0), 0);
      total += usd;
      const who = (s: (typeof timeline.scenes)[number]) => (s.narrated === true || !s.speaker ? "NARRATOR" : timeline.characters.find((c) => c.id === s.speaker)?.name || s.speaker);
      const lines = timeline.scenes.map((s) => s.voiceover);
      const words = lines.reduce((n, l) => n + countWords(l), 0);
      const bare = words / SPOKEN_WPS, onScreen = spokenSeconds(lines);
      const fits = bare <= seconds * 1.1;
      const b = analysis.budget!, p = analysis.plan;
      const voices = new Set(timeline.scenes.filter((s) => s.narrated !== true && s.speaker).map((s) => s.speaker)).size;
      const note = lengthNote(topic, timeline);
      const text = [
        `INPUT: ${topic.replace(/\n/g, " / ")}`,
        `LENGTH: ${seconds} s   STYLE: ${template}   WRITER: ${source}   TITLE: ${timeline.title}`,
        `MODE: ${p.mode}${p.narrator ? ` (narrator: ${p.person}, ${p.tense}${p.tone ? `, ${p.tone}` : ""})` : " (no narrator)"}`,
        `WHY: ${p.why}`,
        `READ AS: ${analysis.production.input}${analysis.production.keepWords ? ", words kept" : ""}`,
        `BUDGET: ${b.scenes[0]}-${b.scenes[2]} scenes (aim ${b.scenes[1]}), ${b.words} words max (aim ${b.aimWords}), ${b.lineWords} words a line, ${b.speakers} speaking characters, ${b.events} shown events`,
        `SET-UP A STRANGER NEEDS: who: ${p.who || "-"} | where: ${p.where || "-"} | stake: ${p.stake || "-"}`,
        ...(p.show.length ? [`SHOWN: ${p.show.join(" | ")}`] : []),
        ...(p.tell.length ? [`TOLD: ${p.tell.join(" | ")}`] : []),
        "",
        ...timeline.scenes.flatMap((s, i) => [`${i + 1}. [${who(s)}] ${s.voiceover}`, `      SEEN: ${s.subtext || "-"}`]),
        "",
        `RESULT: ${timeline.scenes.length} scenes, ${words} words, ${voices} speaking character(s), ${timeline.scenes.filter((s) => s.narrated === true || !s.speaker).length} narrated`,
        `LENGTH CHECK: ${words} words / ${SPOKEN_WPS} wps = ${bare.toFixed(1)} s spoken (${onScreen.toFixed(1)} s on screen with a breath after each line); target ${seconds} s, limit ${(seconds * 1.1).toFixed(1)} s: ${fits ? "FITS" : "TOO LONG"}`,
        ...(analysis.production.input === "script" ? [`THEIR WORDS: ${(keptShare(timeline, topic) * 100).toFixed(0)}% of the spoken words are the user's own`] : []),
        ...(note ? [`NOTE SHOWN TO THE USER: ${note}`] : []),
        `COST: $${usd.toFixed(4)} (${used.map((u) => `${u.role} ${u.inTok}+${u.outTok} tok`).join(", ")}); ${((Date.now() - t0) / 1000).toFixed(0)} s`,
        "",
      ].join("\n");
      fs.writeFileSync(path.join(outDir, `${id}.txt`), text);
      fs.writeFileSync(path.join(outDir, `${id}.json`), JSON.stringify(timeline, null, 1));
      rows.push(`${id.padEnd(12)} ${p.mode.padEnd(16)} scenes ${timeline.scenes.length}  words ${String(words).padStart(3)}/${b.words}  ${bare.toFixed(1)} s  ${fits ? "fits" : "LONG"}  voices ${voices}  calls ${used.length}  $${usd.toFixed(4)}`);
    } catch (err) {
      rows.push(`${id.padEnd(12)} FAILED: ${err instanceof Error ? err.message.slice(0, 160) : err}`);
    }
    console.log(rows[rows.length - 1]);
  }
  console.log(`total $${total.toFixed(4)} for ${rows.length} scripts`);
  fs.appendFileSync(path.join(outDir, "runs.log"), `${new Date().toISOString()} ${only?.join(",") ?? "all"}\n${rows.join("\n")}\ntotal $${total.toFixed(4)}\n\n`);
})();
