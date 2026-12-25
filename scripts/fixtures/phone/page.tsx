/**
 * The page that measures: it draws a stored reel exactly as a customer's browser does (lib/render/device/draw.tsx), and counts what
 * that takes. Bundled and opened by lab.ts; nothing of it is in the product.
 */
import { drawPiece, drawnIn, join, ladderOf, qualityOf, UNSEEN, whileDrawing } from "@/lib/render/device/draw";
import { pieces } from "@/lib/render/device/plan";
import { figureWork, forget } from "@/remotion/stage/styles/figure";
import { renderStillOnWeb } from "@remotion/web-renderer";
import { MainVideo } from "@/remotion/MainVideo";
import { computeTimelineMeta } from "@/remotion/meta";
import { withoutSound } from "@/remotion/sound/clips";
import { qualityContext } from "@/remotion/stage/quality";
import type { SceneTimeline, VideoProps } from "@/remotion/schema";

type Count = { calls: number; tris: number; svgs: number; svgNodes: number; svgKb: number; canvasMpx: number; bufMb: number; texMb: number; touched: number; built: number; melted: number; asked: number };
const c: Count = { calls: 0, tris: 0, svgs: 0, svgNodes: 0, svgKb: 0, canvasMpx: 0, bufMb: 0, texMb: 0, touched: 0, built: 0, melted: 0, asked: 0 };
/** the last drawings, as they were written out: where the weight of a style sits */
const last: string[] = [];
type Fn = (...a: never[]) => unknown;
const before = (proto: object, name: string, f: (a: number[]) => void) => { const o = proto as Record<string, Fn>, was = o[name]; if (was) o[name] = function (this: unknown, ...a: never[]) { f(a as unknown as number[]); return was.apply(this, a); }; };
{
  const P = WebGL2RenderingContext.prototype, sized = new Map<unknown, number>(), px: Record<number, number> = { 0x8814: 16, 0x881a: 8, 0x81a5: 2, 0x8229: 1, 0x822b: 2 }; let tex: unknown, buf: unknown;
  const put = (k: unknown, mb: number, on: "texMb" | "bufMb") => { c[on] += mb - (sized.get(k) ?? 0); sized.set(k, mb); }, drop = (on: "texMb" | "bufMb") => (a: unknown[]) => { c[on] -= sized.get(a[0]) ?? 0; sized.delete(a[0]); };
  before(P, "drawElements", (a) => { c.calls++; if (a[0] === 4) c.tris += a[1] / 3; }); before(P, "drawArrays", (a) => { c.calls++; if (a[0] === 4) c.tris += a[2] / 3; });
  before(P, "drawElementsInstanced", (a) => { c.calls++; c.tris += (a[1] / 3) * a[4]; }); before(P, "drawArraysInstanced", (a) => { c.calls++; c.tris += (a[2] / 3) * a[3]; });
  before(P, "bindTexture", (a) => { tex = a[1]; }); before(P, "bindRenderbuffer", (a) => { buf = a[1]; });
  before(P, "texStorage2D", (a) => put(tex, (a[3] * a[4] * (px[a[2]] ?? 4) * (a[1] > 1 ? 4 / 3 : 1)) / 1048576, "texMb"));
  before(P, "texImage2D", (a) => { const s = a[5] as unknown as { width?: number; height?: number } | undefined, big = a.length >= 9, w = big ? a[3] : s?.width, h = big ? a[4] : s?.height; if (w && h && a[1] === 0) put(tex, (w * h * (px[a[2]] ?? 4)) / 1048576, "texMb"); });
  before(P, "renderbufferStorage", (a) => put(buf, (a[2] * a[3] * (px[a[1]] ?? 4)) / 1048576, "bufMb")); before(P, "renderbufferStorageMultisample", (a) => put(buf, (a[1] * a[3] * a[4] * (px[a[2]] ?? 4)) / 1048576, "bufMb"));
  before(P, "deleteTexture", drop("texMb")); before(P, "deleteRenderbuffer", drop("bufMb"));
  const was = XMLSerializer.prototype.serializeToString; XMLSerializer.prototype.serializeToString = function (n) { const s = was.call(this, n), again = last.includes(s); last.unshift(s); last.length = Math.min(last.length, 12); /* (one that is as it was in the picture before is not read again: the renderer has its picture still) */ if (again) return s; c.svgs++; c.svgKb += s.length / 1024; c.svgNodes += (n as Element).querySelectorAll?.("*").length ?? 0; return s; };
  globalThis.OffscreenCanvas = new Proxy(OffscreenCanvas, { construct(t, a: [number, number]) { c.canvasMpx += (a[0] * a[1]) / 1e6; return new t(...a); } });
  new MutationObserver((l) => { for (const m of l) c.touched += m.type === "childList" ? m.addedNodes.length + m.removedNodes.length : 1; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
}
const now = (): Count => ({ ...c, built: figureWork.built, melted: figureWork.melted, asked: figureWork.asked });
export type Window = { from: number; frames: number; drawn: number; load: number; /** ms for one drawn picture: middle, mean, longest */ mid: number; mean: number; max: number } & Count;
const reels = new Map<string, { timeline: SceneTimeline; watermark: boolean; appName: string; maxDurationSec: null }>();
async function reelOf(id: string) { let r = reels.get(id); if (!r) reels.set(id, (r = { timeline: (await (await fetch(`/reel/${id}.json`)).json()) as SceneTimeline, watermark: false, appName: "Reelbari", maxDurationSec: null })); return r; }
/** a fixed sum, so that a busy or another machine gives about the same units */
const sum = () => { let best = 1e9; for (let k = 0; k < 5; k++) { const t = performance.now(), a = new Float64Array(4096); let s = 0; for (let i = 0; i < 4e6; i++) { const x = i * 0.37; a[i & 4095] = Math.hypot(x - Math.floor(x), a[(i * 7) & 4095]); s += a[i & 4095]; } best = Math.min(best, performance.now() - t); (globalThis as { __s?: number }).__s = s; } return best / 42; };
const lab = {
  sum,
  drawings: () => last,
  ladder: async (id: string) => { const l = ladderOf(await reelOf(id)); return { ...l, frames: Math.round(l.seconds * 30) }; },
  /** draws a stretch of the reel; averages are per DRAWN picture, the first one left out */
  go: async (id: string, rung: number, range: [number, number], save = ""): Promise<Window> => {
    // (another object with nothing kept for it: what an earlier step worked out is no gift to the next)
    const reel = structuredClone(await reelOf(id)); forget(); const at: number[] = [], t0 = performance.now(); let first = now();
    const blob = await drawPiece(reel, { rung, size: qualityOf(reel, rung).px }, range, { bitrate: 8e6, onFrame: () => { at.push(performance.now()); if (at.length === 1) first = now(); } });
    const last = now(), k = Math.max(1, at.length - 1), each = at.slice(1).map((v, i) => v - at[i]).sort((a, b) => a - b), per = Object.fromEntries((Object.keys(c) as (keyof Count)[]).map((q) => [q, q === "bufMb" || q === "texMb" ? Math.round(last[q]) : Math.round(((last[q] - first[q]) / k) * 10) / 10])) as Count;
    if (save) await fetch(`/save/${save}`, { method: "POST", body: blob });
    return { from: range[0], frames: range[1] - range[0] + 1, drawn: at.length, load: Math.round(at[0] - t0), mid: each[k >> 1] ?? 0, mean: each.reduce((a, b) => a + b, 0) / k, max: each.at(-1) ?? 0, ...per };
  },
  /** single frames as the device draws them, pixel for pixel, in the order asked: PNG files `<save>-<frame>.png`, and a print of each */
  stills: async (id: string, rung: number, frames: number[], save: string, scale = 1): Promise<Record<number, string>> => {
    const reel = structuredClone(await reelOf(id)), m = computeTimelineMeta(reel.timeline, null), quality = qualityOf(reel, rung), Q = qualityContext(), out: Record<number, string> = {}; forget(); const restore = whileDrawing();
    const One = (p: VideoProps) => <div className={UNSEEN} style={{ position: "absolute", inset: 0 }}><Q.Provider value={quality}><MainVideo {...p} /></Q.Provider></div>, inputProps = { timeline: withoutSound(reel.timeline), watermark: false, appName: reel.appName, maxDurationSec: null };
    try {
    for (const frame of frames) {
      const r = await renderStillOnWeb({ composition: { component: One, id: reel.timeline.template, width: m.width, height: m.height, fps: m.fps, durationInFrames: m.durationInFrames, defaultProps: inputProps }, inputProps, frame, scale, delayRenderTimeoutInMilliseconds: 90_000, allowHtmlInCanvas: false }), blob = await r.blob({ format: "png" });
      out[frame] = [...new Uint8Array(await crypto.subtle.digest("SHA-1", await blob.arrayBuffer()))].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 12);
      if (save) await fetch(`/save/${save}-${frame}.png`, { method: "POST", body: blob });
    }
    } finally { restore(); }
    return out;
  },
  /** What the pictures of a stretch hold (nodes and calls, the first left out) when each is drawn by itself, not held: what the held ones are measured against */
  alone: async (id: string, rung: number, range: [number, number]): Promise<number> => {
    const at = drawnIn(structuredClone(await reelOf(id)), rung, range).frame; let first = now(); await lab.stills(id, rung, at.slice(0, 1), "", 0.2); first = now(); await lab.stills(id, rung, at.slice(1), "", 0.2); const last = now();
    return (last.svgNodes + last.calls - first.svgNodes - first.calls) / Math.max(1, at.length - 1);
  },
  /** Stretches of the reel one after the other, as the pieces of an export are: what is kept from one is there for the next. ms to the first picture, and between pictures */
  stretches: async (id: string, rung: number, ranges: [number, number][]): Promise<{ load: number; each: number[]; all: number; speed: number }[]> => {
    const reel = structuredClone(await reelOf(id)), out: { load: number; each: number[]; all: number; speed: number }[] = []; forget(); let a = sum();
    for (const range of ranges) { const at: number[] = [], t0 = performance.now(); await drawPiece(reel, { rung, size: qualityOf(reel, rung).px }, range, { bitrate: 8e6, onFrame: () => { at.push(performance.now()); } }); const t1 = performance.now(), z = sum(); out.push({ load: at[0] - t0, each: at.slice(1).map((v, i) => v - at[i]), all: t1 - t0, speed: (a + z) / 2 }); a = z; }
    return out;
  },
  /** A whole reel of so many seconds, in pieces as the product draws them, without the sound: the stored reel told over again until it is long enough. Milliseconds, and those of each piece */
  whole: async (id: string, rung: number, seconds: number): Promise<{ ms: number; pieces: number[]; drawn: number; frames: number; bytes: number }> => {
    const from = await reelOf(id), first = structuredClone(from), scenes: SceneTimeline["scenes"] = [], shots: NonNullable<SceneTimeline["staging"]>["shots"] = [], all = seconds * 30; forget();
    for (let n = 0; n < all; ) for (let i = 0; i < first.timeline.scenes.length && n < all; i++) { const s = structuredClone(from.timeline.scenes[i]); n += Math.round(s.durationSec * 30); scenes.push(s); shots.push(structuredClone(from.timeline.staging!.shots[i])); }
    first.timeline = { ...first.timeline, scenes, staging: { ...first.timeline.staging!, shots } };
    const size = qualityOf(first, rung).px, out: number[] = [], t0 = performance.now(); let drawn = 0, bytes = 0;
    for (const range of pieces(all, 30)) { const t = performance.now(); bytes += (await drawPiece(first, { rung, size }, range, { bitrate: 8e6 })).size; drawn += drawnIn(first, rung, range).at.length; out.push(performance.now() - t); }
    return { ms: performance.now() - t0, pieces: out.map(Math.round), drawn, frames: all, bytes };
  },
  /** a whole small export with a silent sound track, joined as the product joins it */
  file: async (id: string, rung: number, frames: number, save: string) => {
    const reel = await reelOf(id), t0 = performance.now(), size = qualityOf(reel, rung).px, half = Math.floor(frames / 2), parts: Parameters<typeof join>[0] = [];
    for (const range of [[0, half - 1], [half, frames - 1]] as [number, number][]) parts.push({ blob: await drawPiece(reel, { rung, size }, range, { bitrate: 8e6 }), at: drawnIn(reel, rung, range).at, to: range[1] });
    const ms = performance.now() - t0, sound = await (await fetch("/sound.m4a")).blob(), file = await join(parts, sound, 30, frames / 30);
    await fetch(`/save/${save}`, { method: "POST", body: file }); return { ms, bytes: file.size, drawn: parts.reduce((n, p) => n + p.at.length, 0) };
  },
};
export type Lab = typeof lab;
(window as unknown as { lab: Lab }).lab = lab;
