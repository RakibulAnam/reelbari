/** Every reel the studio stages can be read by the renderer: the pieces it makes from code fit the schema, and whatever does not is mended, never refused. */
import { BuildSchema } from "../src/remotion/stage/design";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { FORM_PIECES, frontWindows } from "../src/lib/studio/forms";
import { readable } from "../src/lib/studio/readable";
import { runStudio } from "../src/lib/studio";
import fs from "node:fs";
import path from "node:path";
let good = 0, bad = 0;
const ok = (is: boolean, what: string) => { if (is) good++; else { bad++; console.log(`NOT ok: ${what}`); } };
for (const [what, make] of Object.entries(FORM_PIECES)) { const r = BuildSchema.safeParse(make("x-1")); ok(r.success, `"${what}" fits what the renderer reads ${r.success ? "" : r.error.issues[0].message}`); }
const tall = frontWindows([{ place: "outdoor", pieces: [{ id: "w", build: "window" }] }], [{ ...FORM_PIECES[Object.keys(FORM_PIECES)[0]]("window"), use: "wall" }], false, 4);
for (const b of tall) { const r = BuildSchema.safeParse(b); ok(r.success, `the tall house front of ${b.parts.length} parts fits ${r.success ? "" : r.error.issues[0].message}`); }
ok(tall.some((b) => b.parts.length > 28), "the tall house front was made");
const make = (template: string, lines: string[]) => SceneTimelineSchema.parse({ title: "x", template, characters: [{ id: "a", name: "Sadia", gender: "female" }], scenes: lines.map((voiceover) => ({ voiceover, shot: "", speaker: null })) }) as SceneTimeline;
void (async () => {
  const t = make("halftoneComic", ["The ten-storey building is on fire.", "A child cries at the window.", "Sadia climbs the ladder."]);
  const rich = { ...t, builds: [{ ...tall.find((b) => b.id === "house-window")!, size: [9999, 100, 50] as [number, number, number], parts: Array.from({ length: 90 }, () => tall[0].parts[0]) }] } as SceneTimeline;
  const m = readable(rich);
  ok(!!m && m.mended.length > 0 && SceneTimelineSchema.safeParse(m.timeline).success && rich.builds![0].parts.length === 90, "a piece far too rich is cut to what fits, in a copy");
  ok(readable(t)?.timeline === t, "a reel that reads is left as it is");
  for (const s of ["clay", "lightShadow", "nakshiKantha", "rubberHose", "halftoneComic", "retro3d", "notebookDoodle"]) { const r = await runStudio({ ...t, template: s } as SceneTimeline, null, { budgetMs: 20000 }); ok(SceneTimelineSchema.safeParse(r.timeline).success, `${s}: the burning tower can be read`); ok(!r.notes.some((n) => n.startsWith("brought inside")), `${s}: and nothing had to be cut (${r.notes.find((n) => n.startsWith("brought inside")) ?? ""})`); }
  // any folder of staged reels: npm run check:readable -- <folder>
  const dir = process.argv[2]; if (dir) for (const f of fs.readdirSync(dir, { recursive: true }) as string[]) if (f.endsWith(".timeline.json")) { const r = SceneTimelineSchema.safeParse(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))); ok(r.success, `${f} can be read`); }
  console.log(`check:readable: ${good} ok, ${bad} failed`); process.exit(bad ? 1 : 0);
})();
