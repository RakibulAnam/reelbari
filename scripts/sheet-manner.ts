/**
 * The grey acts (DESIGN 5.7): six acts on ONE grey body in the seven manners, as strips of drawings a few frames apart, without
 * a browser. A stranger must tell at least five of the seven apart. The rows are numbered, in an order of their own for each seed;
 * the key is written beside the pictures (key.txt), never on them.
 *   npx tsx scripts/sheet-manner.ts <out folder> [--acts=talk,walk,give,shock,fall,laugh,listen] [--step=5] [--styles=clay,...]
 *     [--own (each style's own body instead of the grey one)] [--names] [--seed=3] [--mood=happy] [--from=0] [--n=18]
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { bodyOf, project, recipesOf, unitPx, type Recipe } from "../src/remotion/recipe";
// (as the figures are drawn: in a planned cut a body is seen from where the camera stands)
import { solve, viewOf } from "../src/remotion/stage/styles/figure/late";
import { drawDebug } from "../src/remotion/recipe/debug";
import { computeTimelineMeta } from "../src/remotion/meta";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { MANNERS } from "../src/remotion/stage/manner";
import { perform } from "../src/remotion/stage/perform";
import type { ActorNow, Play } from "../src/remotion/stage/play";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { actingFor } from "../src/remotion/stage/styles/figure/acting";
import { figNow } from "../src/remotion/stage/styles/figure/stage";
import { recipeFor } from "../src/remotion/stage/styles/figure/where";

export const STYLES = Object.keys(MANNERS) as (keyof typeof MANNERS)[];
const person = (id: string, more: object = {}) => ({ id, name: id, gender: "male", age: "adult", skin: "#c68e64", hair: "short", hairColor: "#111", top: "shirt", topColor: "#3f6fb5", bottom: "pants", bottomColor: "#333", outer: null, extras: [], build: "average", voice: "", ...more });
const at = (x: number, pose: string, face: number, o: object = {}) => ({ t: 0, at: `@${x},1610`, pose, face, mood: "neutral", by: "cut", ...o });
type Act = { says?: string; say?: string; sec: number; actors: Record<string, object[]>; more?: object };
/** what is played, the same for every style: words invented here */
export const ACTS = (mood = "neutral"): Record<string, Act> => ({
  talk: { says: "I waited at the gate all morning. Nobody came, and then the light went out!", say: "ann", sec: 6, actors: { ann: [at(380, "stand", 1, { mood })], ben: [at(720, "stand", -1)] } },
  listen: { says: "The two of them stood in the yard for a long time and said nothing.", sec: 5, actors: { ann: [at(380, "stand", 1, { mood })], ben: [at(720, "stand", -1)] } },
  walk: { says: "She went over to the other side.", sec: 3.4, actors: { ann: [at(200, "stand", 1), { t: 0.08, at: "@860,1610", pose: "stand", face: 1, walk: true }] } },
  give: { says: "Take it, it is yours.", say: "ann", sec: 3.4, actors: { ann: [at(420, "stand", 1, { hold: "cup" })], ben: [at(680, "stand", -1)] }, more: { steps: [{ t: 0.3, d: 0.16, who: "ann", do: "reach", target: "ben.front", amount: 0 }, { t: 0.46, d: 0.14, who: "ann", do: "hold", target: "ben.front", amount: 0 }, { t: 0.34, d: 0.14, who: "ben", do: "reach", target: "ann.hand", amount: 0 }, { t: 0.48, d: 0.12, who: "ben", do: "hold", target: "ann.hand", amount: 0 }], actions: [{ t: 0.52, kind: "give", who: "ann", to: "ben", thing: "cup" }] } },
  shock: { says: "The door was open.", sec: 3, actors: { ann: [at(540, "stand", 1), { t: 0.3, pose: "startled", mood: "shock" }] } },
  fall: { says: "The step was wet.", sec: 3, actors: { ann: [at(540, "stand", 1)] }, more: { actions: [{ t: 0.4, kind: "fall", who: "ann" }] } },
  laugh: { says: "It was only the cat.", sec: 3.4, actors: { ann: [at(540, "stand", 1), { t: 0.2, pose: "laugh", mood: "happy" }] } },
});
export function mannerReel(style: string, acts: Act[]): SceneTimeline {
  return SceneTimelineSchema.parse({ template: style, gen: 2, language: "en", fps: 30, characters: [person("ann"), person("ben")], things: [{ id: "cup", what: "a cup", height: 0.2, parts: [] }],
    scenes: acts.map((a) => ({ voiceover: a.says ?? "", speaker: a.say ?? "", narrated: !a.say, audioDurationSec: a.sec - 0.8, durationSec: a.sec })),
    staging: { seed: 41, sets: [{ place: "room", light: "day", wall: "#cfe0d0", floor: "#b98a5e", pieces: [] }], shots: acts.map((a) => ({ set: 0, cam: [{ t: 0, size: "wide", lens: { setup: "wide-front", why: "talk", frame: Object.keys(a.actors), yaw: 0, pitch: 0, fov: 30, share: 0.4 } }], ...(a.say ? { say: a.say } : {}), actors: a.actors, ...a.more })) } });
}
const GREYS: Record<string, string> = {};
/** the neutral drawing, all in greys */
const grey = (s: string): string => s.replace(/#[0-9a-f]{6}\b/gi, (c) => (GREYS[c] ??= (() => { const n = parseInt(c.slice(1), 16), l = Math.round(70 + 0.55 * (0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255))); return `rgb(${l},${l},${l})`; })())).replace(/rgb\((\d+),(\d+),(\d+)\)/g, (_, r, g, b) => { const l = Math.round(0.3 * r + 0.59 * g + 0.11 * b); return `rgb(${l},${l},${l})`; });
export type Stood = { who: string; a: ActorNow; pl: Play; body: ReturnType<typeof bodyOf>; f: ReturnType<typeof solve>; px: number; /** the figure group is drawn this much larger about the feet (FigNow.k) */ k: number; cup: boolean; /** how far a hand that is to touch something is from it, in body heights; none while it is on its way */ miss?: number };
/** everybody of a shot in one frame, as the performance has them, on `bodies` (none: their own) */
export function standing(t: SceneTimeline, i: number, f: number, bodies?: Map<string, Recipe>): Stood[] {
  const m = computeTimelineMeta(t, null), dur = m.sceneFrames[i], from = m.sceneFrames.slice(0, i).reduce((a, b) => a + b, 0), fps = t.fps || 30, sf = shotFrame(t, t.scenes[i], i, f, dur, from, 1), { pl, links } = sf;
  return pl.actors.flatMap((a0) => {
    const own = recipeFor(t, a0.who), r = bodies?.get(a0.who) ?? own; if (!own || !r) return []; const bound = links.bodies[a0.who]?.w ?? 0, a = perform(a0, pl, { timeline: t, scene: t.scenes[i], index: i, dur, bound }), talks = pl.speaker?.who === a.who && pl.talking;
    const d = { char: t.characters!.find((c) => c.id === a.who), pose: a.pose, mood: a.mood, talk: talks ? pl.talk : 0, look: a.look, blink: false, held: null, screen: "#fff", frame: f, dark: false, zoom: 1 } as never;
    const fn = figNow(t, pl, a, d, { blink: false, talk: talks ? pl.talk : 0, bound, on: false, scale: a.scale, draw: { thing: () => ({ node: null, size: 60 }), worn: () => null, repaint: (n: unknown) => n } as never }), now = fn?.now, k = fn?.k ?? 1, body = bodyOf(r), px = bodies ? 560 / body.H : unitPx(a, body);
    const F = solve(body, actingFor({ ...now!, recipe: r, a: now!.a }, body, px), pl.g / fps), v = viewOf(F), want = now?.reach?.filter((q) => (q.k ?? 0) > 0.995).map((q) => { /* (the wrist goes to the point, the hand closes round what is there) */ const l = F.limbs.filter((k) => k.limb.use === "arm").sort((x, y) => (x.limb.id < y.limb.id ? -1 : 1))[q.by], j = project(l.points[l.points.length - 1], v); return Math.hypot(a.x + j.x * px * a.face - q.at.x, a.y + j.y * px - q.at.y) / (body.H * px); });
    return [{ who: a.who, a, pl, body, px, k, cup: !!now?.held, ...(want?.length ? { miss: Math.max(...want) } : {}), f: F }];
  });
}

if (process.argv[1]?.endsWith("sheet-manner.ts")) (async () => {
  const opt = (k: string) => process.argv.find((x) => x.startsWith(`--${k}=`))?.slice(k.length + 3), out = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : path.join(process.env.TMPDIR ?? "/tmp", "reelbari-manner"); fs.mkdirSync(out, { recursive: true });
  const all = ACTS(opt("mood")), names = (opt("acts") ?? "talk,walk,give,shock,fall,laugh").split(",").filter((n) => all[n]), step = Number(opt("step")) || 5, n = Number(opt("n")) || 18, from = Number(opt("from")) || 0, seed = Number(opt("seed")) || 3, own = process.argv.includes("--own"), named = process.argv.includes("--names");
  const styles = opt("styles")?.split(",") ?? (named ? STYLES : [...STYLES].sort((a, b) => ((a.length * 7 + a.charCodeAt(2) * seed) % 11) - ((b.length * 7 + b.charCodeAt(2) * seed) % 11)));
  const one = [...recipesOf({ characters: [person("ann", { build: "thin" })], things: [], template: "lightShadow", gen: 2 } as never).values()][0] as Recipe, bodies = own ? undefined : new Map([["ann", one], ["ben", one]]);
  for (const name of names) {
    const big = Number(opt("k")) || 0.26, act = all[name], two = Object.keys(act.actors).length > 1, wide = name === "walk" ? 900 : two ? 800 : 560, k = big, cw = wide * k, ch = Math.round(760 * k), parts: string[] = [];
    styles.forEach((s, row) => {
      const t = mannerReel(s, [act]), y = 12 + row * (ch + 8) + ch - 14; parts.push(`<path d="M34 ${y}H${34 + n * cw}" stroke="#bbb"/><text x="6" y="${y - 50}" font-family="Helvetica" font-size="${named ? 9 : 20}" fill="#333">${named ? s.slice(0, 6) : row + 1}</text>`);
      for (let c = 0; c < n; c++) { const f = from + c * step, x0 = 34 + (c + 0.5) * cw; for (const q of standing(t, 0, f, bodies)) parts.push(grey(drawDebug(q.f, { px: q.px * k * q.k, x: x0 + (q.a.x - 540) * k, y: y + (q.a.y - 1610) * k - (q.a.lift?.dy ?? 0) * k, face: q.a.face, view: viewOf(q.f) }))); parts.push(`<text x="${x0}" y="${y + 11}" font-family="Helvetica" font-size="8" fill="#999" text-anchor="middle">${f}</text>`); }
    });
    const W = Math.round(34 + n * cw), H = 12 + styles.length * (ch + 8); await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#f3f1ec"/>${parts.join("")}</svg>`)).png().toFile(path.join(out, `${name}.png`)); console.log(path.join(out, `${name}.png`));
  }
  fs.writeFileSync(path.join(out, "key.txt"), styles.map((s, i) => `${i + 1} ${s}`).join("\n") + "\n");
})().catch((e) => { console.error(e); process.exit(1); });
