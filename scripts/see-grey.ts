/**
 * THE GREY FILM: one script as each of the seven directors films it, side by side, on the same grey people and through the same lens.
 * No page, frame, colour, bubble or caption: what is left is who stands where, from which side, how big and when it cuts. Two
 * directors who look alike here are alike. No browser and no AI.
 *   npx tsx scripts/see-grey.ts <outDir> [script=lamp] [fps=10] [style,style...]
 * writes <script>.mp4 (all seven, their set-ups named above them) and <script>.jpg (a row for each director, a picture for each cut).
 */
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
import "../src/remotion/stage/styles";
import type { SceneTimeline, TemplateId } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/meta";
import type { Cam } from "../src/remotion/stage/cam";
import { polyOf } from "../src/remotion/stage/camera3";
import { perform } from "../src/remotion/stage/perform";
import type { ActorNow } from "../src/remotion/stage/play";
import { shotFrame } from "../src/remotion/stage/shotframe";
import { figureAt } from "../src/remotion/stage/styles/figure";
import type { SeenActor } from "../src/remotion/stage/styles/figure/late";
import { figNow, type FigDraw } from "../src/remotion/stage/styles/figure/stage";
import { WALL_D } from "../src/remotion/stage/lensframe";
import { planOf, savedOf, SCRIPTS, STYLES } from "./check-direction";

/** the style whose bodies and whose lens everybody gets */
const BODIES: TemplateId = "halftoneComic";
const W = 1080, H = 1920, CELL = 216, TALL = 384, HEAD = 26;
const f0 = (n: number) => n.toFixed(0), line = (l: readonly (readonly [number, number])[]) => (l.length ? `M${l.map((p) => `${f0(p[0])} ${f0(p[1])}`).join("L")}Z` : "");
const draw: FigDraw = { thing: (_, px) => ({ node: null, size: px({ id: "x", what: "thing", height: 0.3, parts: [], motion: "still" } as never) }), worn: () => null, repaint: (n) => n };

/** a thing of the story, whatever it is */
const ball = (x: number, y: number, r: number) => `<circle cx="${f0(x)}" cy="${f0(y)}" r="${f0(r)}" fill="#fff" stroke="#222" stroke-width="6"/>`;
/** the floor as a grid and the wall behind it, so that a turn, a height and a move of the camera can be seen */
function floor(cam: Cam): string {
  if (cam.kind !== "lens") return `<path d="M0 1480H1080" stroke="#aaa" stroke-width="5"/>`;
  const Y = 0, poly = (p: [number, number, number][], css: string) => { const q = polyOf(cam, p); return q.length > 2 ? `<path d="${line(q.map((v) => [v.x, v.y] as const))}" ${css}/>` : ""; }, back = -WALL_D;
  let s = poly([[-30, Y, back], [30, Y, back], [30, Y, 6], [-30, Y, 6]], `fill="#d2d2d2"`); for (let i = -14; i <= 14; i++) s += poly([[i * 2 - 0.02, Y, back], [i * 2 + 0.02, Y, back], [i * 2 + 0.02, Y, 6], [i * 2 - 0.02, Y, 6]], `fill="#bdbdbd"`);
  for (let z = Math.ceil(back / 2) * 2; z < 6; z += 2) s += poly([[-30, Y, z - 0.02], [30, Y, z - 0.02], [30, Y, z + 0.02], [-30, Y, z + 0.02]], `fill="#bdbdbd"`);
  return s;
}

type Reel = { style: TemplateId; t: SceneTimeline };
function picture(r: Reel, i: number, frame: number, frames: number, from: number, cast: string[]): { svg: string; setup: string } {
  const scene = r.t.scenes[i], q = shotFrame(r.t, scene, i, frame, frames, from, 1), pic = q.lens?.pic, pl = pic?.pl ?? q.pl, v = pic?.v ?? q.v, cam = q.lens?.cam; let s = cam ? floor(cam) : "";
  const key = [...q.pl.shot.cam].reverse().find((k) => k.t * (frames - 1) <= frame + 0.5) ?? q.pl.shot.cam[0];
  for (const a of [...pl.actors].sort((x, y) => x.y - y.y)) {
    if (a.variant === "none" || a.variant === "hidden" || a.thingPx) continue;
    const real = (a as SeenActor).seen?.from ?? a, act = perform(real, q.pl, { timeline: r.t, scene, index: i, dur: frames, bound: q.links.bodies[a.who]?.w ?? 0 }), talk = pl.speaker?.who === a.who ? pl.talk ?? 0 : 0;
    const fn = figNow(r.t, pl, { ...a, life: act.life && { ...act.life, faces: undefined } } as ActorNow, { char: {} as never, pose: act.pose, mood: act.mood, talk, look: act.look, blink: false, held: null, frame } as never, { blink: false, talk, bound: q.links.bodies[a.who]?.w ?? 0, on: !!q.links.bodies[a.who]?.on, scale: a.scale, draw }); if (!fn) continue;
    // everybody is the same grey; only a step darker or lighter tells who is who from cut to cut
    const n = Math.max(0, cast.indexOf(a.who)), g = 120 + (n % 4) * 26, grey = (k: number) => `rgb(${g + k},${g + k},${g + k})`, fig = figureAt(fn.now); s += `<g transform="translate(${a.x.toFixed(1)} ${fn.y.toFixed(1)}) scale(${(a.face * fn.k).toFixed(3)} ${fn.k.toFixed(3)})">`;
    for (const p of fig.groups) { s += `<path d="${p.d}" fill="${grey(p.kind === "head" ? 34 : p.kind === "leg" ? -30 : p.kind === "arm" ? 12 : 0)}" fill-rule="evenodd"/>`; for (const x of p.regions) if (x.part.what === "hair" && !x.behind) s += `<path d="${x.d}" fill="${grey(-50)}"/>`; s += `<path d="${p.inkD}" fill="none" stroke="#333" stroke-width="5"/>`; for (const m of p.marks) if (/pupil|mouth/.test(m.what)) s += `<path d="${m.d}" fill="${m.closed ? "#222" : "none"}" stroke="#222" stroke-width="4"/>`; for (const x of p.held) s += ball(x.x, x.y, (fn.now.held?.size ?? 60) * 0.32); }
    s += "</g>";
  }
  for (const l of pl.act.loose) s += ball(l.x, l.y - l.lift, 34);
  return { svg: `<g transform="translate(${v.tx.toFixed(1)} ${v.ty.toFixed(1)}) scale(${v.s.toFixed(4)})">${s}</g>`, setup: q.lens?.view.setup ?? `${key?.size ?? ""}` };
}

async function main() {
  const [out, name = "lamp", rate = "10", only] = process.argv.slice(2), s = SCRIPTS.find((q) => q.name === name); if (!out || !s) { console.log(`npx tsx scripts/see-grey.ts <outDir> <${SCRIPTS.map((q) => q.name).join("|")}> [fps] [styles]`); process.exit(1); }
  mkdirSync(out, { recursive: true }); const styles = only ? STYLES.filter((x) => only.split(",").includes(x)) : STYLES, reels: Reel[] = [];
  for (const style of styles) { const { t, staging, plan } = await planOf(s, style); reels.push({ style, t: { ...savedOf(t, staging, plan), template: BODIES } }); }
  const fps = Number(rate), m = computeTimelineMeta(reels[0].t, null), total = m.sceneFrames.reduce((a, b) => a + b, 0), w = CELL * reels.length, h = TALL + HEAD, cast = s.people.map((p) => p[0]), cuts = reels.map(() => [] as { svg: string; setup: string; at: number }[]);
  const file = path.join(out, `${name}.mp4`), film = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${w}x${h}`, "-r", String(fps), "-i", "-", "-pix_fmt", "yuv420p", "-crf", "24", file], { stdio: ["pipe", "inherit", "inherit"] });
  const cell = (q: { svg: string; setup: string }, x: number, y: number, label: string) => `<svg x="${x}" y="${y + HEAD}" width="${CELL - 4}" height="${TALL}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="#e6e6e6"/>${q.svg}</svg><text x="${x + 4}" y="${y + 18}" font-family="Helvetica" font-size="13" fill="#111">${label} ${q.setup}</text>`;
  let i = 0, from = 0;
  for (let f = 0; f < total; f += 30 / fps) {
    const g = Math.round(f); while (i < m.sceneFrames.length - 1 && g >= from + m.sceneFrames[i]) from += m.sceneFrames[i++];
    const now = reels.map((r) => picture(r, i, g - from, m.sceneFrames[i], from, cast)); now.forEach((q, n) => { const l = cuts[n], had = l.at(-1); if (!had || had.setup !== q.setup) l.push({ ...q, at: g / 30 }); });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#fff"/>${now.map((q, n) => cell(q, n * CELL, 0, "")).join("")}</svg>`;
    const raw = await sharp(Buffer.from(svg), { unlimited: true }).flatten({ background: "#fff" }).removeAlpha().raw().toBuffer(); if (!film.stdin.write(raw)) await new Promise((ok) => film.stdin.once("drain", ok));
  }
  film.stdin.end(); await new Promise((ok) => film.on("close", ok));
  const most = Math.max(...cuts.map((l) => l.length)), sw = most * CELL, sh = cuts.length * h, sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}"><rect width="${sw}" height="${sh}" fill="#fff"/>${cuts.flatMap((l, n) => l.map((q, k) => cell(q, k * CELL, n * h, `${k ? "" : `${reels[n].style} `}${q.at.toFixed(1)}s`))).join("")}</svg>`;
  await sharp(Buffer.from(sheet), { unlimited: true }).jpeg({ quality: 84 }).toFile(path.join(out, `${name}.jpg`));
  console.log(`${file}: ${(total / 30).toFixed(1)} s; cuts ${reels.map((r, n) => `${r.style} ${cuts[n].length}`).join(", ")}`);
}
void main();
