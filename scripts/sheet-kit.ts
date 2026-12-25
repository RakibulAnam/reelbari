/**
 * Shared by check-combat.ts and check-sports.ts: builds one-shot test reels from a planner's shot patch and draws
 * them with the REAL 2D stage (StageScene, rendered to static SVG under Remotion's contexts), at a few moments per
 * shot, into one PNG stills sheet (sharp). What the sheet shows is what a reel would show.
 */
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Internals } from "remotion";
import { SceneTimelineSchema, ThingSchema, type SceneTimeline, type Thing } from "../src/remotion/schema";
import { computeTimelineMeta } from "../src/remotion/utils";
import { toStaging } from "../src/remotion/stage/fromdirection";
import { StageScene } from "../src/remotion/stage/Stage";
import type { Shot, Staging } from "../src/remotion/stage/types";
import { libraryThing } from "../src/lib/studio/things";
import { applyPatch, type ShotPatch } from "../src/remotion/combat/patch";

export type CastSpec = { id: string; gender?: "male" | "female"; age?: "child" | "young" | "adult" | "old"; top?: string; topColor?: string; bottom?: string; bottomColor?: string; hair?: string; skin?: string; build?: string };
export type Cell = {
  label: string;
  cast: CastSpec[];
  tone?: unknown;
  set: Record<string, unknown>;
  patch: ShotPatch;
  /** seconds the shot lasts (frames = sec × 30) */
  sec: number;
  /** moments to draw (shares of the shot) */
  at: number[];
  /** draw the planner's suggested replay shot too (at these shares of it) */
  replayAt?: number[];
  template?: string;
  shotId?: string;
};

const RAW = JSON.parse(fs.readFileSync("scripts/fixtures/showcase/fish-bargain.timeline.json", "utf8"));
const C = (c: CastSpec) => ({ id: c.id, name: c.id, gender: c.gender ?? "male", age: c.age ?? "adult", skin: c.skin ?? "#c98f62", hair: c.hair ?? (c.gender === "female" ? "long" : "short"), hairColor: "#1f1612", top: c.top ?? "tshirt", topColor: c.topColor ?? "#3f6fb5", bottom: c.bottom ?? "pants", bottomColor: c.bottomColor ?? "#3b3f52", outer: null, extras: [], build: c.build ?? "average", voice: "" });
const lib = (id: string, what: string): Thing => libraryThing(ThingSchema.parse({ id, what, parts: [] }), true) ?? libraryThing(ThingSchema.parse({ id, what, parts: [] })) ?? ThingSchema.parse({ id, what, parts: [] });

/** a one-shot reel (two with its replay) from a cell; returns the timeline and its validator notes */
export function reelOf(cell: Cell): { tl: SceneTimeline; notes: string[] } {
  const base = RAW.scenes[0];
  const scene = (id: string, sec: number) => ({ ...base, id, voiceover: "খেলা।", headline: id, durationSec: sec, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null, narrated: true });
  const extra = cell.patch.extra?.[0];
  const things = [...(cell.patch.things ?? []).map((t) => lib(t.id, t.words)), ...((cell.patch.set?.pieces ?? []).filter((p) => p.thing).map((p) => lib(p.thing!, p.thing!.replace(/_/g, " "))))];
  const raw = { ...RAW, characters: cell.cast.map(C), things, scenes: [scene("s1", cell.sec), ...(extra ? [scene("s2", cell.sec)] : [])], template: cell.template ?? "rubberHose", staging: undefined, sfx: false };
  const t0 = SceneTimelineSchema.parse(raw);
  const id = cell.shotId ?? "play";
  const set = { ...cell.set, ...(cell.patch.set?.pieces && !(cell.set as { pieces?: unknown }).pieces ? { pieces: cell.patch.set.pieces } : {}) };
  const direction = { seed: 777, ...(cell.tone ? { tone: cell.tone } : {}), sets: [set], shots: [{ id, set: 0, camera: [{ at: 0, shot: "wide" }], actors: [] }, ...(extra ? [{ set: 0, camera: [{ at: 0, shot: "wide" }], actors: [] }] : [])] };
  const { staging, notes } = toStaging(direction, t0);
  const st = staging as Staging;
  st.shots[0] = applyPatch(st.shots[0], cell.patch);
  if (extra) st.shots[1] = { ...st.shots[1], link: extra.link, replay: extra.replay, ...(extra.time ? { time: extra.time } : {}), cam: extra.cam, ...(extra.overlay ? { overlay: extra.overlay } : {}) } as Shot;
  return { tl: { ...t0, staging: st }, notes };
}

const I = Internals as unknown as Record<string, React.Context<unknown>> & { VideoProvider: React.FC<{ children: React.ReactNode }> };
const wrap = (ctx: React.Context<unknown>, value: unknown, el: React.ReactElement) => React.createElement(ctx.Provider, { value }, el);
const comp = { id: "kit", width: 1080, height: 1920, fps: 30, durationInFrames: 100000, defaultProps: {}, component: () => null };
const manager = { compositions: [comp], canvasContent: { type: "composition", compositionId: "kit" }, currentCompositionMetadata: { width: 1080, height: 1920, fps: 30, durationInFrames: 100000, props: {}, defaultCodec: null, defaultOutName: null, defaultVideoImageFormat: null, defaultPixelFormat: null, defaultProResProfile: null, defaultSampleRate: null }, currentAssetMetadata: null, folders: [] };
const hooks = (frame: number, el: React.ReactElement) => wrap(I.CompositionManager, manager, React.createElement(I.VideoProvider, null, wrap(I.CanUseRemotionHooks, true, wrap(I.TimelineContext, { frame: { kit: 0 }, playing: false, rootId: "", isInsideFreeze: false, imperativePlaying: { current: false }, audioAndVideoTags: { current: [] } }, wrap(I.AbsoluteTimeContext, { frame: {} }, wrap(I.PlaybackRateContext, 1,
  wrap(I.SequenceContext, { cumulatedFrom: 0, relativeFrom: -frame, parentFrom: 0, durationInFrames: 100000, id: "w", width: 1080, height: 1920, premounting: false, postmounting: false, premountDisplay: null, postmountDisplay: null, localFrameEnd: 100000 }, el)))))));

/** the stage's markup of shot `i` at shot frame `f` (throws what the stage throws) */
export function drawShot(tl: SceneTimeline, i: number, f: number): string {
  const m = computeTimelineMeta(tl, null);
  const starts: number[] = [];
  m.sceneFrames.reduce((a, n, k) => { starts[k] = a; return a + n; }, 0);
  return renderToStaticMarkup(hooks(f, React.createElement(StageScene, { scene: tl.scenes[i], index: i, timeline: tl, durationInFrames: m.sceneFrames[i], from: starts[i], totalFrames: m.durationInFrames } as never)));
}
export const framesOf = (tl: SceneTimeline) => computeTimelineMeta(tl, null).sceneFrames;

/** the top-level <svg> elements of a markup string (nested SVGs stay inside their parent) */
function topSvgs(html: string): string[] {
  const out: string[] = [];
  const re = /<svg\b|<\/svg>/g;
  let depth = 0, start = -1, m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[0] === "</svg>") { depth--; if (depth === 0 && start >= 0) { out.push(html.slice(start, m.index + 6)); start = -1; } }
    else { if (depth === 0) start = m.index; depth++; }
  }
  return out;
}
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[c]!);
/** draws every cell at its moments into one PNG; returns the file, or an error message */
export async function writeSheet(cells: Cell[], file: string, cols = 6): Promise<{ file: string; errors: string[] }> {
  const sharp = (await import("sharp")).default;
  const CW = 300, CH = 533, LH = 46;
  const tiles: { png: Buffer; label: string }[] = [];
  const errors: string[] = [];
  for (const cell of cells) {
    let tl: SceneTimeline;
    try { tl = reelOf(cell).tl; } catch (e) { errors.push(`${cell.label}: ${(e as Error).message}`); continue; }
    const frames = framesOf(tl);
    const shots: [number, number[]][] = [[0, cell.at], ...(cell.replayAt && tl.scenes.length > 1 ? [[1, cell.replayAt] as [number, number[]]] : [])];
    for (const [i, ats] of shots) {
      for (const u of ats) {
        const f = Math.min(frames[i] - 1, Math.round(u * frames[i]));
        try {
          const html = drawShot(tl, i, f);
          // the stage is a stack of full-frame SVG layers (the picture, the comic marks, overlays): each is drawn and
          // laid over the last (CSS-only camera transforms such as the side angle's tilt are not reproduced)
          const layers = topSvgs(html);
          if (!layers.length) throw new Error("no svg");
          const pngs: Buffer[] = [];
          for (const svg0 of layers) {
            const svg = svg0.replace(/^<svg[^>]*?viewBox="([^"]+)"[^>]*>/, (_m, vb) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb}" width="${CW}" height="${CH}">`);
            pngs.push(await sharp(Buffer.from(svg)).resize(CW, CH, { fit: "fill" }).png().toBuffer());
          }
          const png = pngs.length === 1 ? pngs[0] : await sharp(pngs[0]).composite(pngs.slice(1).map((input) => ({ input, left: 0, top: 0 }))).png().toBuffer();
          tiles.push({ png, label: `${cell.label}${i ? " · replay" : ""} @${u}` });
        } catch (e) { errors.push(`${cell.label} @${u}: ${(e as Error).message}`); }
      }
    }
  }
  const rows = Math.max(1, Math.ceil(tiles.length / cols));
  const W = cols * (CW + 6) + 6, H = rows * (CH + LH + 6) + 6;
  const labels = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${tiles.map((t, k) => { const x = 6 + (k % cols) * (CW + 6), y = 6 + Math.floor(k / cols) * (CH + LH + 6) + CH + 18; const [a, b] = [t.label.slice(0, 44), t.label.slice(44, 88)]; return `<text x="${x + 4}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="14" fill="#eee">${esc(a)}</text>${b ? `<text x="${x + 4}" y="${y + 18}" font-family="Helvetica, Arial, sans-serif" font-size="14" fill="#eee">${esc(b)}</text>` : ""}`; }).join("")}</svg>`;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  await sharp({ create: { width: W, height: H, channels: 4, background: "#202024" } })
    .composite([...tiles.map((t, k) => ({ input: t.png, left: 6 + (k % cols) * (CW + 6), top: 6 + Math.floor(k / cols) * (CH + LH + 6) })), { input: Buffer.from(labels), left: 0, top: 0 }])
    .png().toFile(file);
  return { file, errors };
}
