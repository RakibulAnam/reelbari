/**
 * Contact sheets of the character system, drawn by its neutral debug renderer (no browser, no AI):
 *   npx tsx scripts/sheet-recipe.ts <out folder> [cast.json]
 * line-up.png (the cast to scale, coloured, and as black shapes), acts.png (every character: walk, sit, talk, hold,
 * phone, cheer, hand over ...) and joints.png. `cast.json` is a list of { id, recipe }; without it, the eleven of the
 * test cast. Other scripts call sheetCast() with their own cast.
 *   LLM_BASE_URL=http://127.0.0.1:8788/ npx tsx scripts/sheet-recipe.ts <out folder> --stories 5 [first]
 * asks the local stand-in model to design the casts of that many stock scripts (read from docs/script-stock, never
 * copied) and draws them; LLM_BASE_URL must be this machine: this script never calls a paid service.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";
import { acting, apart, bodyOf, boundsOf, groupsOf, meet, readRecipe, repairRecipe, solve, strideOf, viewOf, type Acting, type Recipe } from "../src/remotion/recipe";
import { drawDebug } from "../src/remotion/recipe/debug";
import type { Caller } from "../src/lib/studio/ask";
import { SAMPLE_CAST } from "../src/remotion/recipe/samples";

export type Cast = { id: string; recipe: Recipe }[];
const T = 0.7;
export const SCENES: { name: string; seat?: number; act: (stride: number) => Acting }[] = [
  { name: "stand, talk", act: () => acting("idle", "stand", { talk: 0.8, mood: "happy" }) },
  { name: "walk 1", act: (s) => acting("idle", "stand", { walk: { dist: s * 0.05 } }) },
  { name: "walk 2", act: (s) => acting("idle", "stand", { walk: { dist: s * 0.32 } }) },
  { name: "walk 3", act: (s) => acting("idle", "stand", { walk: { dist: s * 0.55 }, mood: "stern" }) },
  { name: "sit, talk", seat: 0.2, act: () => acting("idle", "sit", { talk: 0.5 }) },
  { name: "sit, phone", seat: 0.2, act: () => acting("phone", "sit", { hold: [{ what: "phone" }], mood: "nervous" }) },
  { name: "on the floor", act: () => acting("idle", "ground") },
  { name: "hold", act: () => acting("idle", "stand", { hold: [{ what: "cup" }], mood: "neutral" }) },
  { name: "point", act: () => acting("point", "stand", { mood: "angry" }) },
  { name: "wave", act: () => acting("wave", "stand", { mood: "happy" }) },
  { name: "facepalm", act: () => acting("facepalm", "stand", { mood: "sad", blink: true }) },
  { name: "startled", act: () => acting("startled", "stand", { mood: "shock" }) },
  { name: "lie", act: () => acting("sleep", "lie", { blink: true }) },
];
const label = (t: string, x: number, y: number, size = 15) => `<text x="${x}" y="${y}" font-family="Helvetica" font-size="${size}" fill="#444" text-anchor="middle">${t.replace(/[<&]/g, "")}</text>`;
const save = (file: string, w: number, h: number, body: string) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(w)}" height="${Math.round(h)}"><rect width="100%" height="100%" fill="#efe9df"/>${body}</svg>`)).png().toFile(file);

export async function sheetCast(cast: Cast, dir: string, name = ""): Promise<string[]> {
  fs.mkdirSync(dir, { recursive: true });
  const files: string[] = [], out = (n: string) => { const f = path.join(dir, `${name}${n}.png`); files.push(f); return f; };
  // the line-up, everybody to scale
  { const px = 300; let x = 30; const a: string[] = [], b: string[] = [], tall = Math.max(...cast.map((c) => { const f = solve(bodyOf(c.recipe)); return -boundsOf(groupsOf(f)).y0; })), base = tall * px + 40;
    for (const c of cast) { const f = solve(bodyOf(c.recipe), {}, T), bx = boundsOf(groupsOf(f)); x += -bx.x0 * px; a.push(drawDebug(f, { px, x, y: base }), label(c.id, x, base + 34)); b.push(drawDebug(f, { px, x, y: base * 2 + 50, mode: "shape" })); x += bx.x1 * px + 26; }
    await save(out("line-up"), x, base * 2 + 80, `<path d="M0 ${base}H${x}M0 ${base * 2 + 50}H${x}" stroke="#bbb"/>` + a.join("") + b.join("")); }
  // every act, one row a character
  for (const mode of ["colour", "joints"] as const) {
    const cw = 215, chh = 235, cols = SCENES.length + 1, body: string[] = SCENES.map((s, i) => label(s.name, cw * i + cw / 2 + 60, 20)); body.push(label("hand over (to the next)", cw * (cols - 0.35) + 60, 20));
    cast.forEach((c, r) => {
      const B = bodyOf(c.recipe), y0 = 30 + r * chh, ref = boundsOf(groupsOf(solve(B))), px = Math.min(165 / Math.max(0.3, -ref.y0), 185 / (ref.x1 - ref.x0));
      body.push(`<text x="6" y="${y0 + 100}" font-family="Helvetica" font-size="13" fill="#333">${c.id.slice(0, 11)}</text>`);
      SCENES.forEach((s, i) => {
        const a = { ...s.act(strideOf(B)), ...(s.seat ? { seat: s.seat } : {}) }, f = solve(B, a, T + i * 0.31), x = cw * i + cw / 2 + 60, g = y0 + chh - 30, y = g - (s.seat ?? 0) * px, bx = boundsOf(groupsOf(f)), cx = x - ((bx.x0 + bx.x1) / 2) * px;
        body.push(`<path d="M${x - 95} ${g}H${x + 95}" stroke="#b9b1a4"/>`); if (s.seat) body.push(`<rect x="${cx - 0.2 * px}" y="${y}" width="${0.4 * px}" height="${s.seat * px}" fill="#cdbb9d"/>`);
        body.push(drawDebug(f, { px, x: cx, y, mode }));
      });
      const o = cast[(r + 1) % cast.length], O = bodyOf(o.recipe), va = viewOf(solve(B)), vb = viewOf(solve(O)), A = acting("give", "stand", { mood: "happy" }), Z = acting("give", "stand"), ga = boundsOf(groupsOf(solve(B, {}, 0))), gb = boundsOf(groupsOf(solve(O, {}, 0)));
      const gap = apart({ body: B, acting: A, x: 0, face: 1, view: { yaw: va.yaw < 40 ? 62 : va.yaw } }, { body: O, acting: Z, x: 0, face: -1, view: { yaw: vb.yaw < 40 ? 62 : vb.yaw } });
      const wa = viewOf(solve(B, { ...A, reach: [{ by: 0, to: [0, 0, 0] }] })), wb = viewOf(solve(O, { ...Z, reach: [{ by: 0, to: [0, 0, 0] }] })), m = meet({ body: B, acting: A, x: 0, face: 1, view: wa }, { body: O, acting: Z, x: gap, face: -1, view: wb }), p2 = Math.min(160 / Math.max(-ga.y0, -gb.y0), 300 / (gap - ga.x0 - gb.x0)), x = cw * (cols - 1) + 80 - ga.x0 * p2, g = y0 + chh - 30;
      body.push(`<path d="M${x - 40} ${g}H${x + 300}" stroke="#b9b1a4"/>`, drawDebug(solve(B, { ...A, reach: [m.a] }, T), { px: p2, x, y: g, mode }), drawDebug(solve(O, { ...Z, reach: [m.b] }, T), { px: p2, x: x + gap * p2, y: g, face: -1, mode }), `<circle cx="${x + m.x * p2}" cy="${g - m.y * p2}" r="6" fill="#ffd23b" stroke="#7a5b00" stroke-width="2"/>`);
    });
    await save(out(mode === "colour" ? "acts" : "joints"), cw * cols + 260, 40 + cast.length * chh, body.join(""));
  }
  return files;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = process.argv[2]; if (!dir) { console.error("usage: npx tsx scripts/sheet-recipe.ts <out folder> [cast.json]"); process.exit(1); }
  const cast: Cast = process.argv[3]?.endsWith(".json") ? (JSON.parse(fs.readFileSync(process.argv[3], "utf8")) as { id: string; recipe: unknown }[]).flatMap((c) => { const r = readRecipe(c.recipe); return r ? [{ id: c.id, recipe: repairRecipe(r).recipe }] : []; }) : SAMPLE_CAST;
  const go = async () => console.log((await sheetCast(cast, dir)).join("\n"));
  const at = process.argv.indexOf("--stories"); if (at > 0) void stories(dir, Number(process.argv[at + 1]) || 5, Number(process.argv[at + 2]) || 0); else void go();
}
async function stories(dir: string, n: number, first: number) {
  const base = process.env.LLM_BASE_URL ?? ""; if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(base)) throw new Error("LLM_BASE_URL must be the local stand-in");
  const call: Caller = async (_, q) => { const r = await fetch(`${base.replace(/\/$/, "")}/chat/completions`, { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer local" }, body: JSON.stringify({ model: "haiku", messages: q.messages, temperature: q.temperature, max_tokens: q.maxTokens }), signal: q.signal }); if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`); return ((await r.json()) as { choices: { message: { content: string } }[] }).choices[0].message.content; };
  // the studio's files are marked for the server; this script is one, so the marker is a blank here
  const req = createRequire(import.meta.url), mark = req.resolve("server-only"); req.cache[mark] = { id: mark, filename: mark, loaded: true, exports: {} } as unknown as NodeJS.Module;
  const [{ artFallback, resolveLook }, { seedBrief }, { designRecipes }, { fromStock }] = await Promise.all([import("../src/lib/studio/art"), import("../src/lib/studio/brief"), import("../src/lib/studio/casting"), import("../src/lib/stock/timeline")]);
  const stock = JSON.parse(fs.readFileSync(path.join(process.cwd(), "docs/script-stock/stock.json"), "utf8")) as Parameters<typeof fromStock>[0][];
  // the stories with the most different people first
  const list = [...stock].sort((a, b) => b.characters.length * 2 + b.characters.filter((c) => c.kind === "creature").length * 3 - (a.characters.length * 2 + a.characters.filter((c) => c.kind === "creature").length * 3)).slice(first, first + n);
  await Promise.all(list.map(async (s) => {
    const t = fromStock(s, "clay", () => "calm"), brief = seedBrief(t), look = resolveLook(brief, artFallback("clay")), t0 = Date.now(), got = await designRecipes(call, t, brief, look), cast = [...got.recipes].map(([id, recipe]) => ({ id, recipe }));
    fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `${s.id}.json`), JSON.stringify(cast, null, 1));
    console.log(`${s.id}: ${got.source}, ${((Date.now() - t0) / 1000).toFixed(0)} s, ${cast.length} characters, changed ${JSON.stringify(got.changed)}`); await sheetCast(cast, dir, `${s.id}-`);
  }));
}
