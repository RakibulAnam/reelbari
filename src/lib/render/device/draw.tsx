import { ALL_FORMATS, BlobSource, BufferTarget, EncodedAudioPacketSource, EncodedPacketSink, EncodedVideoPacketSource, Input, Mp4OutputFormat, Output } from "mediabunny";
import { canRenderMediaOnWeb, renderMediaOnWeb } from "@remotion/web-renderer";
import { MainVideo } from "@/remotion/MainVideo";
import type { SceneTimeline, VideoProps } from "@/remotion/schema";
import { withoutSound } from "@/remotion/sound/clips";
import { computeTimelineMeta } from "@/remotion/meta";
import { scaleOf, type Size } from "./plan";

/**
 * The browser's half of a video: frames drawn and encoded by the device (Remotion's web renderer, H.264), then the
 * pieces and the server's finished sound put into one MP4 without encoding anything again. Loaded only when somebody
 * makes a video.
 */
export type Reel = { timeline: SceneTimeline; watermark: boolean; appName: string; maxDurationSec: number | null };

/** The file could be made, but not from these pieces (another encoder made some of them): draw them again. */
export class PiecesDiffer extends Error {}

export async function canDraw(size: Size, reel: Reel): Promise<boolean> {
  const m = computeTimelineMeta(reel.timeline, reel.maxDurationSec);
  const r = await canRenderMediaOnWeb({ width: m.width, height: m.height, scale: scaleOf(size), container: "mp4", videoCodec: "h264", muted: true }).catch(() => null);
  return !!r?.canRender;
}

/**
 * Outlined letters (captions, sound words) as a page draws them: CSS cuts a sharp corner's point at 4 times the line's
 * width, a canvas at 10, and the renderer does not set it, so spikes stuck out of the letters. In force while drawing.
 */
function cssOutlines(): () => void {
  const undo = [globalThis.CanvasRenderingContext2D, globalThis.OffscreenCanvasRenderingContext2D].filter(Boolean).map((C) => {
    const proto = C.prototype as CanvasRenderingContext2D, was = proto.strokeText;
    proto.strokeText = function (this: CanvasRenderingContext2D, ...a: Parameters<CanvasRenderingContext2D["strokeText"]>) { const m = this.miterLimit; this.miterLimit = 4; was.apply(this, a); this.miterLimit = m; };
    return () => { proto.strokeText = was; };
  });
  return () => undo.forEach((f) => f());
}

/** Draws frames [from, to] of the reel, silent. `onFrame` is called after each one with how many are done. */
export async function drawPiece(reel: Reel, size: Size, range: [number, number], o: { bitrate: number; signal?: AbortSignal; onFrame?: (done: number) => void }): Promise<Blob> {
  const m = computeTimelineMeta(reel.timeline, reel.maxDurationSec);
  const inputProps: VideoProps = { timeline: withoutSound(reel.timeline), watermark: reel.watermark, appName: reel.appName, maxDurationSec: reel.maxDurationSec };
  let done = 0;
  const restore = cssOutlines();
  try {
    const r = await renderMediaOnWeb({
      composition: { component: MainVideo, id: reel.timeline.template, width: m.width, height: m.height, fps: m.fps, durationInFrames: m.durationInFrames, defaultProps: inputProps },
      inputProps, frameRange: range, scale: scaleOf(size),
      container: "mp4", videoCodec: "h264", muted: true, videoBitrate: o.bitrate, keyframeIntervalInSeconds: 2,
      outputTarget: "arraybuffer", signal: o.signal ?? null, licenseKey: "free-license", logLevel: "warn",
      // the fonts, the 3D stage and a sculpted character may take a while on a small phone
      delayRenderTimeoutInMilliseconds: 90_000,
      // the experimental canvas path draws a little differently from the server
      allowHtmlInCanvas: false,
      onFrame: (f) => { o.onFrame?.(++done); return f; },
    });
    return await r.getBlob();
  } finally { restore(); }
}

const same = (a: AllowSharedBufferSource | undefined, b: AllowSharedBufferSource | undefined) => {
  const u = (x: AllowSharedBufferSource | undefined) => (!x ? new Uint8Array() : ArrayBuffer.isView(x) ? new Uint8Array(x.buffer, x.byteOffset, x.byteLength) : new Uint8Array(x));
  const p = u(a), q = u(b);
  return p.length === q.length && p.every((v, i) => v === q[i]);
};

/** One MP4 from the pieces, in order, and the sound file. Packets are copied, never encoded again. */
export async function join(parts: { blob: Blob; from: number }[], sound: Blob, fps: number, seconds: number): Promise<Blob> {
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
      for await (const pkt of new EncodedPacketSink(track).packets()) await video.add(pkt.clone({ timestamp: pkt.timestamp + p.from / fps }), { decoderConfig: config });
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
