/**
 * Writes one script the way the app does (analysis, then the writer) and prints it in the timed format, the
 * scenes worked out from it, and what it cost. No studio, no voices.
 *   npx tsx --conditions=react-server --env-file=.env scripts/try-script.ts <file> <style> <bn|en> <seconds>
 */
import fs from "node:fs";
import { generateTimeline } from "../src/lib/llm";
import { docText } from "../src/lib/director/scriptdoc";
import type { Language, TemplateId } from "../src/remotion/schema";

(async () => {
  const [file, template = "toonWorld", lang = "bn", secs = "30"] = process.argv.slice(2);
  const topic = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : file;
  const t0 = Date.now();
  const { timeline, source } = await generateTimeline({ topic, template: template as TemplateId, language: lang as Language, targetSeconds: Number(secs), aspectRatio: "9:16", voiceProvider: "edge", voiceId: lang === "en" ? "en-US-GuyNeural" : "bn-BD-PradeepNeural" } as never);
  console.log(`source ${source}, ${((Date.now() - t0) / 1000).toFixed(1)} s\n`);
  console.log(timeline.script ? docText(timeline.script) : "(no timed script)");
  console.log("\nSCENES:");
  timeline.scenes.forEach((s, i) => console.log(`${i + 1}. ${s.durationSec}s ${s.narrated ? "NARRATOR" : s.speaker || "silent"} | ${s.voiceover.slice(0, 70)} | sounds: ${(s.sounds ?? []).map((c) => c.name).join(", ")}`));
  console.log("cast:", timeline.characters.map((c) => `${c.id}/${c.name}`).join(", "));
})();
