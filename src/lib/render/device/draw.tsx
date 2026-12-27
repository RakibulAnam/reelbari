import { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, CanvasSource, EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource, Input, Mp4OutputFormat, Output } from "mediabunny";
import { canRenderMediaOnWeb, renderMediaOnWeb } from "@remotion/web-renderer";
import React from "react";
import { Freeze, useCurrentFrame } from "remotion";
import { isThreeD } from "@/remotion/looks";
import { MainVideo } from "@/remotion/MainVideo";
import { picturesOf } from "@/remotion/stage/heldpicture";
import { ORDER, qualityAt, qualityContext, WORTH, type Quality } from "@/remotion/stage/quality";
import type { Shot } from "@/remotion/stage/types";
import type { SceneTimeline, VideoProps } from "@/remotion/schema";
import { withoutSound } from "@/remotion/sound/clips";
import { computeTimelineMeta } from "@/remotion/meta";
import { scaleOf, testWindows, type Size, type Windows } from "./plan";

/** a rung of the ladder, and how large the picture is made: a device may need the small one (its encoder, its memory) and still have time */
export type Level = { rung: number; size: Size };
/**
 * The browser's half of a video: frames drawn and encoded by the device (Remotion's web renderer, H.264), then the
 * pieces and the server's finished sound put into one MP4 without encoding anything again. Loaded only when somebody
 * makes a video.
 */
export type Reel = { timeline: SceneTimeline; watermark: boolean; appName: string; maxDurationSec: number | null };

// ───────────── the quality ladder (stage/quality.ts) for one reel ─────────────
const kindOf = (reel: Reel) => (isThreeD(reel.timeline.template) ? "solid" as const : "flat" as const);
export const qualityOf = (reel: Reel, rung: number): Quality => qualityAt(kindOf(reel), rung);
const shown = new WeakMap<object, Map<number, number[]>>();
/** which picture is on the screen at each frame of the reel, at this rung */
function pictures(reel: Reel, rung: number): number[] { let m = shown.get(reel); if (!m) shown.set(reel, (m = new Map())); let p = m.get(rung); if (!p) m.set(rung, (p = picturesOf(reel.timeline, reel.maxDurationSec, qualityOf(reel, rung)))); return p; }
/** The pictures that are really drawn between two frames: `at` the frame each comes on, `frame` the moment it shows. The first frame of a piece always is one. */
export function drawnIn(reel: Reel, rung: number, [a, b]: [number, number]): { at: number[]; frame: number[] } {
  const p = pictures(reel, rung), at: number[] = []; for (let f = a; f <= b; f++) if (f === a || p[f] !== p[f - 1]) at.push(f); return { at, frame: at.map((f) => p[f]) };
}
/** What the choice of a rung goes by. The last step of the ladder is no way to draw: there the reel is handed over. */
export function ladderOf(reel: Reel): { rungs: number; /** the rungs that save something */ worth: readonly number[]; drawn: number[]; cuts: number; seconds: number; windows: Windows } {
  const rungs = ORDER[kindOf(reel)].length - 1, m = computeTimelineMeta(reel.timeline, reel.maxDurationSec), shots = (reel.timeline.staging?.shots ?? []) as Shot[];
  const weigh = (s: Shot | undefined) => { const q = (s ?? {}) as { actors?: object; crowd?: unknown; travel?: unknown; world?: unknown; water?: unknown; vfx?: unknown[]; combat?: unknown }; return Object.keys(q.actors ?? {}).length + (q.crowd ? 3 : 0) + (q.travel ? 1 : 0) + (q.world || q.water ? 2 : 0) + (q.vfx?.length ? 1 : 0) + (q.combat ? 1 : 0); };
  return { rungs, worth: WORTH[kindOf(reel)], drawn: Array.from({ length: rungs }, (_, r) => pictures(reel, r).filter((f, i, all) => !i || f !== all[i - 1]).length), cuts: shots.reduce((n, s) => n + Math.max(1, s.cam?.length ?? 1), 0) - 1, seconds: m.durationInFrames / m.fps,
    windows: testWindows(m.sceneFrames.map((frames, i) => ({ frames, weight: weigh(shots[i]), place: String(shots[i]?.set ?? 0) })), m.durationInFrames) };
}
/** people in numbers: a crowd of the old kind, or rows of them in the world of the shot */
const manyIn = (s: Shot): boolean => !!s.crowds?.length || !!(s.world as { formations?: unknown[] } | undefined)?.formations?.length;
/** what somebody would really miss in this reel at a lighter rung (the page names nothing else) */
export type Less = "smooth" | "crowd" | "shadow" | "effects" | "sharp";
export function lessOf(reel: Reel, rung: number, size: Size): Less[] {
  const q = qualityOf(reel, rung), shots = (reel.timeline.staging?.shots ?? []) as Shot[], stuff = shots.some((s) => s.vfx?.length || s.water || s.weather || /"(?:matter|medium)":/.test(JSON.stringify(s.world ?? {})));
  return [...(q.picture > 1 || q.figures > 1 ? ["smooth" as const] : []), ...(q.lite && shots.some(manyIn) ? ["crowd" as const] : []), ...(q.lite && kindOf(reel) === "solid" ? ["shadow" as const] : []), ...(q.particles < 1 && stuff ? ["effects" as const] : []), ...(q.px < size ? ["sharp" as const] : [])];
}
type StepProps = VideoProps & { /** only the pictures that are drawn, one a frame; none: every frame */ frames?: number[]; quality: Quality };
const Reel = React.memo(MainVideo);
/** the reel at one step, for the renderer: what stands for two frames is one frame here, and gets its time back when the file is joined */
const AtStep: React.FC<StepProps> = ({ frames, quality, ...reel }) => { const f = useCurrentFrame(), Q = qualityContext(); return <div className={UNSEEN} style={{ position: "absolute", inset: 0 }}><Q.Provider value={quality}>{frames ? <Freeze frame={frames[Math.min(f, frames.length - 1)]}><Reel {...reel} /></Freeze> : <Reel {...reel} />}</Q.Provider></div>; };
/** Nobody looks at the page the reel is drawn from: only the drawings written out of it are seen, and those do not know this page's styles. So the browser need not work out where each line of them lies. */
export const UNSEEN = "reel-unseen";

/** The graphics chip was taken away while a piece was drawn (a phone call, another app): some of its frames may be blank, so it is drawn again. */
export class LostGraphics extends Error { constructor() { super("the graphics chip was taken away"); } }

/** The file could be made, but not from these pieces (another encoder made some of them): draw them again. */
export class PiecesDiffer extends Error {}

export async function canDraw(size: Size, reel: Reel): Promise<boolean> {
  const m = computeTimelineMeta(reel.timeline, reel.maxDurationSec);
  const r = await canRenderMediaOnWeb({ width: m.width, height: m.height, scale: scaleOf(size), container: "mp4", videoCodec: "h264", muted: true }).catch(() => null);
  return !!r?.canRender;
}

/** all that an address may not hold as it is (writing out every sign doubles its length, and a large drawing then costs what was saved) */
const ESC: Record<string, string> = { "%": "%25", "#": "%23", "\n": "%0A", "\r": "%0D", "\t": "%09" };
/**
 * In force while drawing.
 * 1. Outlined letters (captions, sound words) as a page draws them: CSS cuts a sharp corner's point at 4 times the line's width, a canvas at
 *    10, and the renderer does not set it, so spikes stuck out of the letters.
 * 2. Every drawing goes through a file address that the renderer asks the browser for, and the whole page stands still until it has one: a fifth
 *    of the time of a drawn style. The same drawing written into the address itself needs nobody's answer.
 * 3. The lines inside the drawings are not laid out on the page (UNSEEN): they are only written out.
 */
export function whileDrawing(): () => void {
  const undo = [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D].filter(Boolean).map((C) => {
    const proto = C.prototype as CanvasRenderingContext2D, was = proto.strokeText;
    proto.strokeText = function (this: CanvasRenderingContext2D, ...a: Parameters<CanvasRenderingContext2D["strokeText"]>) { const m = this.miterLimit; this.miterLimit = 4; was.apply(this, a); this.miterLimit = m; };
    return () => { proto.strokeText = was; };
  });
  const text = new WeakMap<object, string>(), B = globalThis.Blob, address = URL.createObjectURL;
  globalThis.Blob = new Proxy(B, { construct(T, a: ConstructorParameters<typeof Blob>, N) { const b = Reflect.construct(T, a, N) as Blob; if (/^image\/svg/.test(a[1]?.type ?? "") && a[0]?.length === 1 && typeof a[0][0] === "string") text.set(b, a[0][0]); return b; } });
  URL.createObjectURL = (b) => { const t = text.get(b); return t !== undefined ? `data:image/svg+xml;charset=utf-8,${t.replace(/[%#\n\r\t]/g, (c) => ESC[c])}` : address.call(URL, b); };
  const sheet = document.createElement("style"); sheet.textContent = `.${UNSEEN} svg > * { display: none !important }`; document.head.append(sheet); undo.push(() => sheet.remove());
  undo.push(() => { globalThis.Blob = B; URL.createObjectURL = address; });
  return () => undo.forEach((f) => f());
}

/**
 * A toon reel is one canvas already (remotion/toon/film.ts): its pictures go straight from there into the encoder, without a page around
 * them that is written out and painted again for every frame. Measured on a laptop: 30 s of film in 11 s, by the general way below 80 s.
 */
async function drawToon(reel: Reel, size: Size, frames: number[], fps: number, o: { bitrate: number; signal?: AbortSignal; onFrame?: (done: number) => void }): Promise<Blob> {
  const { LETTERS, toonFilm } = await import("@/remotion/toon/film"), { waitForFonts } = await import("@/remotion/fonts"); await waitForFonts(LETTERS);
  const film = toonFilm(reel.timeline, reel.watermark ? reel.appName : null); if (!film) throw new Error("this reel has no plan to draw");
  const cv = document.createElement("canvas"); cv.width = 1080; cv.height = 1920; const ctx = cv.getContext("2d", { alpha: false }); if (!ctx) throw new LostGraphics();
  // (a device that cannot make the large picture gets a smaller one of the same drawing)
  const small = size === 1080 ? null : document.createElement("canvas"), sc = small?.getContext("2d", { alpha: false }); if (small) { small.width = size; small.height = Math.round((size * 16) / 9); if (sc) sc.imageSmoothingQuality = "high"; }
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() }), source = new CanvasSource(small ?? cv, { codec: "avc", bitrate: o.bitrate, keyFrameInterval: 2 }); out.addVideoTrack(source, { frameRate: fps });
  let lost = false; cv.addEventListener("contextlost", () => { lost = true; });
  try {
    await out.start(); let rest = performance.now();
    for (let i = 0; i < frames.length; i++) {
      if (o.signal?.aborted) throw o.signal.reason ?? new DOMException("stopped", "AbortError"); if (lost) throw new LostGraphics();
      film.draw(ctx, frames[i]); if (small) sc?.drawImage(cv, 0, 0, small.width, small.height);
      await source.add(i / fps, 1 / fps); o.onFrame?.(i + 1);
      // the page stays alive: its progress moves, its buttons answer
      if (performance.now() - rest > 50) { await new Promise((r) => setTimeout(r)); rest = performance.now(); }
    }
    source.close(); await out.finalize(); const b = (out.target as BufferTarget).buffer; if (!b) throw new Error("the video came out empty"); return new Blob([b], { type: "video/mp4" });
  } catch (e) { await out.cancel().catch(() => undefined); throw e; } finally { film.free(); cv.width = 0; if (small) small.width = 0; }
}

/** Draws frames [from, to] of the reel, silent, at a rung of the ladder. `onFrame` is called after each picture with how many frames are done. The file holds the drawn pictures only: `drawnIn` says when each comes on (join). */
export async function drawPiece(reel: Reel, { rung, size }: Level, range: [number, number], o: { bitrate: number; signal?: AbortSignal; onFrame?: (done: number) => void }): Promise<Blob> {
  const m = computeTimelineMeta(reel.timeline, reel.maxDurationSec);
  const quality = qualityOf(reel, rung), { at, frame } = drawnIn(reel, rung, range), held = frame.length < range[1] - range[0] + 1;
  const inputProps: StepProps = { quality, ...(held ? { frames: frame } : {}), timeline: withoutSound(reel.timeline), watermark: reel.watermark, appName: reel.appName, maxDurationSec: reel.maxDurationSec };
  if (reel.timeline.template === "toon" && reel.timeline.toon) return drawToon(reel, size, frame, m.fps, { ...o, onFrame: (n) => o.onFrame?.((at[n] ?? range[1] + 1) - range[0]) });
  let done = 0;
  const restore = whileDrawing(), lost = new AbortController(), gone = () => lost.abort();
  window.addEventListener("reelbari:lost3d", gone);
  try {
    const r = await renderMediaOnWeb({
      composition: { component: AtStep, id: reel.timeline.template, width: m.width, height: m.height, fps: m.fps, durationInFrames: m.durationInFrames, defaultProps: inputProps },
      inputProps, frameRange: held ? [0, frame.length - 1] : range /* (the reel keeps its length: a shorter one would cut off every shot behind it) */, scale: scaleOf(size),
      container: "mp4", videoCodec: "h264", muted: true, videoBitrate: o.bitrate, keyframeIntervalInSeconds: 2,
      outputTarget: "arraybuffer", signal: o.signal ? AbortSignal.any([o.signal, lost.signal]) : lost.signal, licenseKey: "free-license", logLevel: "warn",
      // the fonts, the 3D stage and a sculpted character may take a while on a small phone
      delayRenderTimeoutInMilliseconds: 90_000,
      // the experimental canvas path draws a little differently from the server
      allowHtmlInCanvas: false,
      onFrame: (f) => { done++; o.onFrame?.((at[done] ?? range[1] + 1) - range[0]); return f; },
    });
    if (lost.signal.aborted) throw new LostGraphics();
    return await r.getBlob();
  } catch (e) { throw lost.signal.aborted && !o.signal?.aborted ? new LostGraphics() : e; } finally { restore(); window.removeEventListener("reelbari:lost3d", gone); }
}

const same = (a: AllowSharedBufferSource | undefined, b: AllowSharedBufferSource | undefined) => {
  const u = (x: AllowSharedBufferSource | undefined) => (!x ? new Uint8Array() : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : new Uint8Array(x));
  const p = u(a), q = u(b);
  return p.length === q.length && p.every((v, i) => v === q[i]);
};

/** Two small pictures out of a finished piece, for the page to show meanwhile (JPEG, a few KB). None is no fault. */
export async function stillsOf(piece: Blob, high = 240): Promise<Blob[]> {
  const input = new Input({ source: new BlobSource(piece), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryVideoTrack(); if (!track) return []; const long = await track.computeDuration(), sink = new CanvasSink(track, { height: high }), out: Blob[] = [];
    for await (const w of sink.canvasesAtTimestamps([long * 0.25, long * 0.75])) if (w) out.push("convertToBlob" in w.canvas ? await w.canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 }) : await new Promise<Blob>((ok, no) => (w.canvas as HTMLCanvasElement).toBlob((b) => (b ? ok(b) : no(new Error("no picture"))), "image/jpeg", 0.8)));
    return out;
  } catch { return []; } finally { input.dispose(); }
}

/** One MP4 from the pieces, in order, and the sound file. Packets are copied, never encoded again; `at`: the reel's frame on which each picture of a piece comes on, `to`: its last frame. A picture stays until the next. */
export async function join(parts: { blob: Blob; at: number[]; to: number }[], sound: Blob, fps: number, seconds: number): Promise<Blob> {
  const out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const video = new EncodedVideoPacketSource("avc");
  out.addVideoTrack(video, { frameRate: fps });
  const sIn = new Input({ source: new BlobSource(sound), formats: ALL_FORMATS });
  const aTrack = await sIn.getPrimaryAudioTrack();
  if (!aTrack || (await aTrack.getCodec()) !== "aac") throw new Error("the sound file could not be read");
  const audio = new EncodedAudioPacketSource("aac");
  out.addAudioTrack(audio);
  await out.start();
  let first: VideoDecoderConfig | null = null;
  const addVideo = async () => {
    for (const p of parts) {
      const input = new Input({ source: new BlobSource(p.blob), formats: ALL_FORMATS });
      const track = await input.getPrimaryVideoTrack(), config = await track?.getDecoderConfig();
      if (!track || !config) throw new PiecesDiffer("a piece could not be read");
      if (first && !same(first.description, config.description)) throw new PiecesDiffer("the pieces were encoded differently");
      first ??= config;
      for await (const pkt of new EncodedPacketSink(track).packets()) { const i = Math.max(0, Math.min(p.at.length - 1, Math.round(pkt.timestamp * fps))); await video.add(pkt.clone({ timestamp: p.at[i] / fps, duration: ((p.at[i + 1] ?? p.to + 1) - p.at[i]) / fps }), { decoderConfig: config }); }
      input.dispose();
    }
    video.close();
  };
  const addAudio = async () => {
    const decoderConfig = (await aTrack.getDecoderConfig()) ?? undefined;
    for await (const pkt of new EncodedPacketSink(aTrack).packets()) {
      // the encoder's run-in lies before zero, and nothing may outlast the picture
      if (pkt.timestamp < -0.001) continue;
      if (pkt.timestamp >= seconds) break;
      await audio.add(pkt.timestamp < 0 ? pkt.clone({ timestamp: 0 }) : pkt, { decoderConfig });
    }
    audio.close();
  };
  try { await Promise.all([addVideo(), addAudio()]); await out.finalize(); }
  catch (e) { await out.cancel().catch(() => undefined); throw e; }
  finally { sIn.dispose(); }
  return new Blob([out.target.buffer!], { type: "video/mp4" });
}
