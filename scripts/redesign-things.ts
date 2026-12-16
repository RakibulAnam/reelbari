/**
 * Re-designs the things (props, creatures) of a saved timeline with the real designer, keeping their ids, and
 * saves the timeline to render:  npx tsx --conditions=react-server --env-file=.env scripts/redesign-things.ts <in.timeline.json> <out.timeline.json>
 * then                           npx tsx scripts/render-timeline.ts <out.timeline.json> <out.mp4>
 */
import fs from "node:fs";
import { designThings } from "../src/lib/llm";
import { SceneTimelineSchema } from "../src/remotion/schema";

const [src, out] = process.argv.slice(2);
(async () => {
  const t = SceneTimelineSchema.parse(JSON.parse(fs.readFileSync(src, "utf8")));
  const ids = (t.things ?? []).map((x) => x.id);
  // the old drawings are dropped, so a design that fails shows as a stand-in and not as what it replaced
  const things = await designThings({ ...t, things: (t.things ?? []).map((x) => ({ ...x, parts: [], repeat: null, look: undefined })) }, ids);
  for (const x of things) console.log(`${x.id}: ${x.parts.length} parts${x.repeat && x.repeat.count > 1 ? ` x ${x.repeat.count} ${x.repeat.layout}` : ""}, height ${x.height}. ${x.what}`);
  fs.writeFileSync(out, JSON.stringify({ ...t, things, scenes: t.scenes.map((s) => ({ ...s, audioUrl: s.audioUrl?.startsWith("/demo/") ? null : s.audioUrl })) }, null, 1));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
