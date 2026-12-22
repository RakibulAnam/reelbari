import "server-only";
import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import { readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { HttpError } from "../../auth";
import { isDemo } from "../../demo";
import { env } from "../../env";
import { createAdminClient } from "../../supabase/admin";
import { rowOrNull } from "../../supabase/row";
import { timelineOf, VERSION_GONE } from "../../versions";
import { computeTimelineMeta, trialCapSec } from "@/remotion/meta";
import { SceneTimelineSchema, type SceneTimeline } from "@/remotion/schema";
import { mixReelAudio } from "../audio";
import { serverRenders } from "../concurrency";
import { expiresAt, VIDEO_EXPIRED } from "../expiry";
import { checkMedia } from "../remotion";

/** Our server's part of a video made on the customer's device: the reel, its sound, and the 24-hour copy of the file. */
export type DeviceRender = { id: string; projectId: string; status: string; videoUrl: string | null; watermark: boolean; trial: boolean; timeline: unknown };
export type Outcome = "retry" | "refunded" | "held";
export type DeviceRepo = {
  load(userId: string, id: string): Promise<DeviceRender | null>;
  progress(userId: string, id: string, p: number): Promise<void>;
  uploadTo(userId: string, id: string): Promise<{ url: string; headers: Record<string, string> }>;
  /** size and first bytes of what arrived */
  head(userId: string, id: string): Promise<{ size: number; head: Uint8Array } | null>;
  done(userId: string, id: string): Promise<void>;
  /** one more failure; after `tries` of them, and when `last` (no server can make it either), a credit goes back (a free reel stays) */
  fail(userId: string, id: string, error: string, last: boolean, tries: number): Promise<Outcome>;
};

export const maxUploadMb = () => Number(process.env.RENDER_MAX_UPLOAD_MB) || 50;
const at = (userId: string, id: string) => `${userId}/${id}.mp4`;

const liveRepo: DeviceRepo = {
  async load(userId, id) {
    const r = await rowOrNull(createAdminClient().from("renders").select("id,project_id,status,video_url,watermark,charge_type,version,expires_at,projects(timeline,versions)").eq("id", id).eq("user_id", userId).maybeSingle());
    if (!r) return null;
    const p = r.projects as unknown as { timeline: unknown; versions: { n: number; timeline: unknown }[] | null } | null;
    if (!p) return null;
    return { id, projectId: r.project_id, status: r.status, videoUrl: r.video_url, watermark: r.watermark, trial: r.charge_type === "trial", timeline: timelineOf(p, r.version) };
  },
  async progress(userId, id, p) { await createAdminClient().from("renders").update({ progress: p }).eq("id", id).eq("user_id", userId).eq("status", "device"); },
  async uploadTo(userId, id) {
    const { data, error } = await createAdminClient().storage.from("renders").createSignedUploadUrl(at(userId, id), { upsert: true });
    if (error || !data) throw new Error(`no upload link: ${error?.message}`);
    // short, like the server's own uploads: a copy held by the CDN must not outlive the file (expiry.ts)
    return { url: data.signedUrl, headers: { "content-type": "video/mp4", "cache-control": "max-age=600", "x-upsert": "true" } };
  },
  async head(userId, id) {
    const { data } = await createAdminClient().storage.from("renders").createSignedUrl(at(userId, id), 60);
    if (!data) return null;
    const r = await fetch(data.signedUrl, { headers: { range: "bytes=0-11" }, signal: AbortSignal.timeout(15_000) });
    if (r.status !== 206) { await r.body?.cancel(); return null; }
    return { size: Number(r.headers.get("content-range")?.split("/")[1]) || 0, head: new Uint8Array(await r.arrayBuffer()) };
  },
  async done(userId, id) {
    const admin = createAdminClient(), p = at(userId, id);
    const { error } = await admin.from("renders").update({ status: "done", progress: 1, video_url: admin.storage.from("renders").getPublicUrl(p).data.publicUrl, storage_path: p, error: null, expires_at: expiresAt(Date.now()) }).eq("id", id).eq("user_id", userId).eq("status", "device");
    if (error) throw new Error(error.message);
  },
  async fail(userId, id, message, last, tries) {
    const { data, error } = await createAdminClient().rpc("fail_device_render", { p_user_id: userId, p_render_id: id, p_error: message, p_last: last, p_tries: tries });
    if (error) throw new Error(error.message);
    return data as Outcome;
  },
};
const repo = async (): Promise<DeviceRepo> => (isDemo() ? (await import("../../demo/device")).demoRepo : liveRepo);

async function mine(userId: string, id: string): Promise<DeviceRender & { timeline: SceneTimeline; maxDurationSec: number | null }> {
  const r = await (await repo()).load(userId, id);
  if (!r) throw new HttpError(404, "Render not found");
  if (r.status === "expired") throw new HttpError(410, VIDEO_EXPIRED);
  if (r.status !== "device" && r.status !== "done") throw new HttpError(409, "This video is not being made on a device.");
  if (!r.timeline) throw new HttpError(410, VERSION_GONE);
  const timeline = SceneTimelineSchema.parse(r.timeline);
  return { ...r, timeline, maxDurationSec: r.trial ? trialCapSec(timeline) : null };
}

/** the deployed build: pieces drawn by another version of the app are not joined with this one's */
const BUILD = (() => { try { return readFileSync(path.join(process.cwd(), ".next", "BUILD_ID"), "utf8").trim(); } catch { return "dev"; } })();
const printOf = (t: SceneTimeline, rest: unknown) => createHash("sha1").update(JSON.stringify([t, rest, BUILD])).digest("hex").slice(0, 12);

/** What the page needs to draw the video. */
export async function deviceSource(userId: string, id: string) {
  const r = await mine(userId, id);
  // a picture that is gone would stop the device's drawing, as it would the server's
  const { timeline } = await checkMedia(r.timeline);
  const m = computeTimelineMeta(timeline, r.maxDurationSec);
  return { renderId: id, status: r.status, videoUrl: r.videoUrl, timeline, watermark: r.watermark, trial: r.trial, appName: env.appName(), maxDurationSec: r.maxDurationSec, frames: m.durationInFrames, fps: m.fps, maxUploadMb: maxUploadMb(), print: printOf(r.timeline, [r.watermark, r.maxDurationSec]) };
}

const AUDIO_DIR = path.join(os.tmpdir(), "reelbari-audio");
const mixing = new Map<string, Promise<string>>();
/** The reel's whole sound as one file. Kept for a day, so a page that starts again does not have it mixed again. */
export async function deviceAudio(userId: string, id: string): Promise<Buffer> {
  const r = await mine(userId, id), file = path.join(AUDIO_DIR, `${id}-${printOf(r.timeline, r.maxDurationSec)}.m4a`);
  const have = await fs.readFile(file).catch(() => null);
  if (have) return have;
  let job = mixing.get(file);
  if (!job) {
    job = (async () => {
      await fs.mkdir(AUDIO_DIR, { recursive: true });
      for (const n of await fs.readdir(AUDIO_DIR)) { const st = await fs.stat(path.join(AUDIO_DIR, n)).catch(() => null); if (st && Date.now() - st.mtimeMs > 86_400_000) await fs.rm(path.join(AUDIO_DIR, n), { force: true }); }
      const part = `${file}.${process.pid}.m4a`;
      const a = await mixReelAudio(r.timeline, r.maxDurationSec, part);
      if (a.missing.length) console.warn(`[device] ${id}: ${a.missing.length} sound(s) could not be read:`, a.missing.join(", "));
      await fs.rename(part, file);
      return file;
    })().finally(() => mixing.delete(file));
    mixing.set(file, job);
  }
  return fs.readFile(await job);
}

export type Tell = { do: "progress"; progress: number } | { do: "upload"; bytes: number } | { do: "finish"; bytes: number } | { do: "failed"; detail?: string };
export async function deviceTell(userId: string, id: string, t: Tell): Promise<Record<string, unknown>> {
  const db = await repo(), r = await mine(userId, id);
  if (t.do === "progress") { if (r.status === "device") await db.progress(userId, id, Number(Math.min(0.99, Math.max(0, t.progress)).toFixed(4))); return { ok: true }; }
  if (r.status === "done") return t.do === "finish" ? { render: { video_url: r.videoUrl } } : { done: r.videoUrl, outcome: "retry" };
  const limit = maxUploadMb() * 1024 * 1024;
  if (t.do === "upload") {
    if (t.bytes > limit) throw new HttpError(413, `The video is too large to keep a copy of (the limit is ${maxUploadMb()} MB). It is on your device.`);
    return db.uploadTo(userId, id);
  }
  if (t.do === "finish") {
    const f = await db.head(userId, id);
    // an upload that was cut short: 503, so the device sends it again
    if (f && f.size !== t.bytes) throw new HttpError(503, `The upload is not complete (${f.size} of ${t.bytes} bytes).`);
    if (!f || f.size < 10_000 || f.size > limit || Buffer.from(f.head).toString("latin1", 4, 8) !== "ftyp") throw new HttpError(422, "The uploaded file is not a video.");
    await db.done(userId, id);
    return { render: { video_url: (await db.load(userId, id))?.videoUrl ?? null } };
  }
  // could not draw it, or too slow to try. There is no way to simply ask for the credit back: by now the device has the reel
  return { outcome: await db.fail(userId, id, t.detail || "the device could not draw it", !serverRenders(), 3) };
}
