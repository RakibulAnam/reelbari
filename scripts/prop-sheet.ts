/**
 * The proof that designed props look finished: designs a set of common story objects with the REAL prop designer
 * and renders a contact sheet per art style, each prop at the size it is carried, lies loose, and stands as a
 * set piece beside a person. Also the bench for the designer's model: what a prop costs on each.
 *   npx tsx --conditions=react-server --env-file=.env scripts/prop-sheet.ts [--out test-videos/props-eval] [--styles rubberHose,lightShadow] [--only football,phone]
 *     [--from designs.json]      draw saved designs (or "examples": the hand-drawn ones the designer is shown), no AI
 *     [--model anthropic/claude-haiku-5.5] [--reasoning off|low]   the designer's model for this run
 *     [--tag haiku-off]          the files are <out>/<tag>-<style>.png and <out>/<tag>-designs.json
 *     [--props "kettle:a tea kettle;trophy:a trophy"]   other things than the standard twelve
 *     [--one-design]             design once (as for rubberHose) and draw that in every style
 */
import fs from "node:fs";
import path from "node:path";
import { PROP_EXAMPLES } from "../src/lib/director/prop-examples";
import { llmCost } from "../src/lib/cost";
import { getServeUrl } from "../src/lib/render/remotion";
import { LAUNCH_TEMPLATES, SceneTimelineSchema, ThingSchema, type Thing } from "../src/remotion/schema";
import { SAMPLE_TIMELINES } from "../src/remotion/samples";

export const PROPS: [string, string][] = [
  ["football", "a football"], ["cola-cans", "a stack of three cola cans"], ["prize-box", "a gift box, the prize"], ["cooking-pot", "a cooking pot"],
  ["hilsa", "a hilsa fish"], ["phone", "a mobile phone"], ["cricket-bat", "a cricket bat"], ["tea-cup", "a cup of tea"],
  ["rickshaw-bell", "a rickshaw bell"], ["school-bag", "a school bag"], ["biryani", "a plate of biryani"], ["umbrella", "an umbrella"],
];
const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] ?? "" : undefined; };
const has = (name: string) => process.argv.includes(`--${name}`);

(async () => {
  const out = arg("out") ?? "test-videos/props-eval", tag = arg("tag"), from = arg("from");
  const styles = (arg("styles")?.split(",") ?? [...LAUNCH_TEMPLATES]) as string[];
  const only = arg("only")?.split(",");
  // --props "kettle:a tea kettle;trophy:a winner's trophy" designs other things than the standard twelve
  const props = arg("props") ? arg("props")!.split(";").map((x) => x.split(":").map((y) => y.trim()) as [string, string]) : PROPS.filter(([id]) => !only || only.includes(id));
  fs.mkdirSync(out, { recursive: true });
  const model = arg("model"), reasoning = arg("reasoning");
  if (model) process.env.LLM_ROLE_CREATURE = model;
  if (reasoning) process.env.LLM_ROUTER_REASONING = reasoning;
  const file = (name: string) => path.join(out, `${tag ? `${tag}-` : ""}${name}`);

  const designs: Record<string, Thing[]> = {};
  let note = "";
  if (from) {
    const raw = from === "examples" ? PROP_EXAMPLES : JSON.parse(fs.readFileSync(from, "utf8"));
    const list = (Array.isArray(raw) ? raw : raw.things ?? Object.values(raw)[0]) as unknown[];
    for (const s of styles) designs[s] = (Array.isArray(raw) || raw.things ? list : (raw[s] ?? list)).map((t: unknown) => ThingSchema.parse(t)).filter((t: Thing) => !only || only.includes(t.id));
    note = arg("note") ?? (from === "examples" ? "hand-drawn examples" : path.basename(from));
  } else {
    const { designThings, usageMark, usageSince } = await import("../src/lib/llm");
    const { judgeDesign } = await import("../src/lib/studio/things");
    const mark = usageMark(), t0 = Date.now();
    const design = async (style: string) => {
      const base = SceneTimelineSchema.parse({ ...SAMPLE_TIMELINES[style as keyof typeof SAMPLE_TIMELINES], template: style, title: "অফিস পিকনিকের খেলা",
        things: props.map(([id, what]) => ({ id, what, height: 0.3, parts: [] })) });
      const things: Thing[] = [];
      // the studio designs at most six things a call
      for (let i = 0; i < props.length; i += 6) {
        const ids = props.slice(i, i + 6).map(([id]) => id);
        const got = await designThings(base, ids);
        things.push(...got.filter((t) => ids.includes(t.id)));
      }
      return things;
    };
    if (has("one-design")) { const d = await design("rubberHose"); for (const s of styles) designs[s] = d; }
    else await Promise.all(styles.map(async (s) => { designs[s] = await design(s); }));
    const used = usageSince(mark).filter((u) => u.role === "creature");
    const usd = used.reduce((s, u) => s + (llmCost(u) || 0), 0), n = Object.values(has("one-design") ? { a: designs[styles[0]] } : designs).reduce((s, l) => s + l.length, 0);
    const bad = Object.entries(designs).flatMap(([s, l]) => l.map((t) => [s, t.id, judgeDesign(t, false)] as const)).filter(([, , why]) => why.length);
    const models = [...new Set(used.map((u) => u.model))].join(", ");
    note = `${models}${reasoning ? ` (reasoning ${reasoning})` : ""}`;
    const report = { models, reasoning: reasoning ?? "default", props: n, calls: used.length, inTok: used.reduce((s, u) => s + u.inTok, 0), outTok: used.reduce((s, u) => s + u.outTok, 0), usd: Math.round(usd * 1e5) / 1e5, usdPerProp: Math.round((usd / Math.max(1, n)) * 1e5) / 1e5, secondsPerCall: Math.round(used.reduce((s, u) => s + u.ms, 0) / Math.max(1, used.length) / 100) / 10, wallSeconds: Math.round((Date.now() - t0) / 1000), stillFailing: bad.map(([s, id, why]) => `${s}/${id}: ${why.join("; ")}`), standIns: Object.entries(designs).flatMap(([s, l]) => l.filter((t) => !t.look && t.parts.length <= 3).map((t) => `${s}/${t.id}`)) };
    console.log(JSON.stringify(report, null, 1));
    fs.writeFileSync(file("cost.json"), JSON.stringify(report, null, 1));
    fs.writeFileSync(file("designs.json"), JSON.stringify(designs, null, 1));
  }
  if (has("no-render")) process.exit(0);
  if (!from) {
    // the designer runs under the server condition; the renderer cannot: the sheets are drawn by a second run of this script
    const { execFileSync } = await import("node:child_process");
    execFileSync("npx", ["tsx", "scripts/prop-sheet.ts", "--from", file("designs.json"), "--out", out, "--styles", styles.join(","), "--note", note, ...(tag ? ["--tag", tag] : [])], { stdio: "inherit" });
    process.exit(0);
  }
  const { renderStill, selectComposition } = await import("@remotion/renderer");
  const serveUrl = await getServeUrl();
  for (const style of styles) {
    const inputProps = { things: designs[style], style, note };
    const composition = await selectComposition({ serveUrl, id: "propSheet", inputProps, chromiumOptions: { gl: "angle" }, timeoutInMilliseconds: 120_000 });
    await renderStill({ composition, serveUrl, inputProps, output: file(`${style}.png`), chromiumOptions: { gl: "angle" }, timeoutInMilliseconds: 120_000 });
    console.log("sheet", file(`${style}.png`));
  }
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
