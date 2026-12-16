/**
 * A pasted script must stay the user's: prints the lines the pipeline made from it and how much of the spoken
 * text is the user's own words.
 *   npx tsx --conditions=react-server --env-file=.env scripts/bench-pasted.ts <script.txt> <style> [out.txt]
 */
import fs from "node:fs";
import { analyzeRequest, doctorNotes, generateTimeline, keptShare, usageSince } from "../src/lib/llm";

const [file, style, out] = process.argv.slice(2);
(async () => {
  const topic = fs.readFileSync(file, "utf8").trim();
  const input = { topic, template: style as never, aspectRatio: "9:16" as const, language: "bn" as const, voiceProvider: "edge" as const, voiceId: "bn-BD-PradeepNeural", targetSeconds: 30 };
  const { analysis } = await analyzeRequest(input);
  const { timeline, source } = await generateTimeline({ ...input, analysis });
  const name = (id: string) => timeline.characters.find((c) => c.id === id)?.name || id;
  const text = [
    `PASTED SCRIPT:`, topic, "",
    `analysis: input=${analysis.production.input}, keepWords=${analysis.production.keepWords}; writer: ${source}; doctor: ${doctorNotes().map((d) => d.kept).join(",") || "not called"}; calls: ${usageSince(0).map((u) => u.role).join(", ")}`,
    `the user's own words in the spoken lines: ${Math.round(keptShare(timeline, topic) * 100)}%`, "",
    ...timeline.scenes.map((s, i) => `${i + 1}. [${s.narrated || !s.speaker ? "narrator" : name(s.speaker)}] ${s.voiceover}`), "",
  ].join("\n");
  console.log(text);
  if (out) fs.writeFileSync(out, text);
})();
