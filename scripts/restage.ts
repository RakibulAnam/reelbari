/**
 * Runs the studio again on a saved reel (same script and voices, new direction) and prints what each set kept.
 *   npx tsx scripts/restage.ts <timeline.json> [out.json]
 */
import fs from "node:fs";
import { directStage } from "../src/lib/llm";
import { SceneTimelineSchema } from "../src/remotion/schema";

(async () => {
  const [file, out] = process.argv.slice(2);
  const raw = JSON.parse(fs.readFileSync(file, "utf8"));
  const { staging: _s, builds: _b, things: _t, brief: _br, ...rest } = raw;
  void _s; void _b; void _t; void _br;
  const timeline = SceneTimelineSchema.parse({ ...rest, characters: (rest.characters ?? []).map((c: Record<string, unknown>) => ({ ...c, look2: undefined })) });
  const done = await directStage(timeline, { gen: 2 });
  const t = (done as { timeline?: typeof timeline }).timeline ?? (done as unknown as typeof timeline);
  console.log("builds:", (t.builds ?? []).map((b) => b.id));
  console.log("things:", (t.things ?? []).map((x) => x.id));
  for (const s of t.staging?.sets ?? []) console.log("set:", s.place, s.backdrop, (s.pieces ?? []).map((p: { build?: string; thing?: string; kind: string; x?: number }) => `${p.build ?? p.thing ?? p.kind}@${p.x}`));
  for (const sh of t.staging?.shots ?? []) console.log("shot actions:", JSON.stringify(sh.actions ?? []));
  console.log("sources:", JSON.stringify(t.brief?.sources ?? {}));
  if (out) fs.writeFileSync(out, JSON.stringify(t, null, 2));
})();
