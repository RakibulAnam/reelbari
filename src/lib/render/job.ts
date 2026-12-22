import "server-only";
import { openAsBlob } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import { trialCapSec } from "../../remotion/meta";
import { SceneTimelineSchema, type SceneTimeline } from "../../remotion/schema";
import { rowOrNull } from "../supabase/row";
import { timelineOf } from "../versions";
import { env } from "../env";
import { createAdminClient } from "../supabase/admin";
import { errorMessage } from "../utils";
import { expiresAt } from "./expiry";
import { renderConcurrency } from "./concurrency";
import { renderTimelineToFile } from "./remotion";

/**
 * The render queue. Renders are heavy (a browser and an encoder per reel), so a reel waits its turn rather
 * than failing when many people export at once.
 *
 * The queue is the `renders` table: a render is 'queued' until a worker claims it (claim_render in
 * supabase/schema.sql, one job per claim, safe with any number of workers). This server is a worker
 * (RENDER_CONCURRENCY reels at a time, default 1; 0 switches rendering off here, and queued reels wait for a render
 * machine), and so is every machine running scripts/render-worker.ts,
 * so capacity grows by adding machines. A job whose worker died is claimed again; one that fails is tried
 * again, and only after three tries is it marked failed and the credit refunded.
 *
 * If the database has no claim_render yet, jobs run in this process one after another, as before.
 */
const WORKER = `${os.hostname()}-${process.pid}`;
const CONCURRENCY = renderConcurrency();
let active = 0;
let waitingLocal = 0;
let legacy: Promise<void> = Promise.resolve();

export function queueLength() {
  return active + waitingLocal;
}

export type RenderJob = {
  renderId: string;
  userId: string;
  timeline: SceneTimeline;
  watermark: boolean;
  maxDurationSec: number | null;
};

/** Called when a render row was just created: wakes this server's worker (other workers poll). */
export function enqueueRender(job: RenderJob): Promise<void> {
  return drain(job);
}

/** Takes jobs from the queue until it is empty or this worker is full. Returns how many it ran. */
export async function drain(hint?: RenderJob): Promise<void> {
  const admin = createAdminClient();
  while (active < CONCURRENCY) {
    const { data, error } = await admin.rpc("claim_render", { p_worker: WORKER });
    if (error) {
      // the queue functions are not installed: run the job we were handed here, in order
      if (hint) { const j = hint; hint = undefined; waitingLocal++; legacy = legacy.then(() => runRenderJob(j, true)).catch(() => undefined).finally(() => { waitingLocal--; }); await legacy; }
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as { render_id: string; project_id: string; user_id: string; charge_type: "credit" | "trial"; watermark: boolean; attempts: number } | null;
    if (!row?.render_id) return;
    active++;
    void (async () => {
      try {
        const project = await rowOrNull(admin.from("projects").select("timeline,versions").eq("id", row.project_id).maybeSingle());
        if (!project) throw new Error("The project of this render no longer exists");
        // the version that was asked for, which is not always the one on show
        const asked = await rowOrNull(admin.from("renders").select("version").eq("id", row.render_id).maybeSingle()), own = asked && timelineOf(project, asked.version);
        if (!own) throw new Error("The version of this render no longer exists");
        await runRenderJob({ renderId: row.render_id, userId: row.user_id, timeline: SceneTimelineSchema.parse(own), watermark: row.watermark, maxDurationSec: row.charge_type === "trial" ? trialCapSec(SceneTimelineSchema.parse(own)) : null }, row.attempts >= 3);
      } catch (err) {
        await failOrRetry(row.render_id, err, row.attempts >= 3);
      } finally {
        active--;
        void drain();
      }
    })();
  }
}

/**
 * A failure that will happen again on every try (the reel's own data cannot be drawn, a media file is gone, the file
 * is too big to upload) fails at once instead of taking two more full renders. Timeouts, a crashed browser, a lost
 * connection or a storage hiccup are tried again.
 */
export function isDeterministic(err: unknown): boolean {
  const m = errorMessage(err);
  if (/timed? ?out|timeout|ECONNRESET|ECONNREFUSED|EPIPE|socket hang up|Target closed|browser has disconnected|crashed|SIGKILL|out of memory|ENOMEM|5\d\d|rate limit|429/i.test(m)) return false;
  return /status code of 4\d\d|\b40[0-9]\b|TypeError|ReferenceError|RangeError|SyntaxError|is not a function|Cannot read propert|is not iterable|non-finite|ZodError|Invalid input|too large|no longer exists|Unknown composition|Could not find composition/i.test(m);
}

/** The largest file the storage bucket takes (Supabase's free plan allows 50 MB per file). */
const MAX_UPLOAD_BYTES = (Number(process.env.RENDER_MAX_UPLOAD_MB) || 50) * 1024 * 1024;

async function failOrRetry(renderId: string, err: unknown, final: boolean) {
  final = final || isDeterministic(err);
  const admin = createAdminClient();
  console.error(`[render] ${renderId} ${final ? "failed" : "failed, will be tried again"}:`, errorMessage(err));
  if (!final) { await admin.from("renders").update({ status: "queued", progress: 0, claimed_by: null, error: errorMessage(err).slice(0, 500) }).eq("id", renderId); return; }
  await admin.from("renders").update({ status: "failed", error: errorMessage(err).slice(0, 500) }).eq("id", renderId);
  const { error } = await admin.rpc("refund_render", { p_render_id: renderId });
  if (error) console.error("[render] refund failed", error.message);
}

export async function runRenderJob(job: RenderJob, final = true): Promise<void> {
  const admin = createAdminClient();
  const update = async (patch: Record<string, unknown>) => {
    const { error } = await admin.from("renders").update(patch).eq("id", job.renderId);
    if (error) console.error("[render] status update failed", error.message);
  };

  let file: string | null = null;
  try {
    await update({ status: "rendering", progress: 0 });
    let lastWrite = 0;
    file = await renderTimelineToFile({
      timeline: job.timeline,
      watermark: job.watermark,
      maxDurationSec: job.maxDurationSec,
      appName: env.appName(),
      onProgress: (p) => {
        const now = Date.now();
        if (now - lastWrite > 1500) {
          lastWrite = now;
          // also a heartbeat: a job that stops reporting is taken by another worker
          void update({ progress: Math.min(0.95, p * 0.95), claimed_at: new Date().toISOString() });
        }
      },
    });

    await update({ status: "uploading", progress: 0.96 });
    const { size } = await fs.stat(file);
    if (size > MAX_UPLOAD_BYTES) throw new Error(`The video is too large to store (${(size / 1048576).toFixed(1)} MB, the limit is ${Math.round(MAX_UPLOAD_BYTES / 1048576)} MB). Make the reel shorter and try again.`);
    // a file-backed Blob: the upload streams from disk instead of holding the whole video in memory
    const bytes = await openAsBlob(file, { type: "video/mp4" });
    const storagePath = `${job.userId}/${job.renderId}.mp4`;
    const { error: uploadError } = await admin.storage.from("renders").upload(storagePath, bytes, {
      contentType: "video/mp4",
      upsert: true,
      // short: a copy held by the CDN must not outlive the file, which is deleted after a day (expiry.ts)
      cacheControl: "600",
    });
    if (uploadError) throw new Error(`Upload failed: ${uploadError.message}`);
    const { data } = admin.storage.from("renders").getPublicUrl(storagePath);
    await update({ status: "done", progress: 1, video_url: data.publicUrl, storage_path: storagePath, error: null, expires_at: expiresAt(Date.now()) });
  } catch (err) {
    await failOrRetry(job.renderId, err, final);
  } finally {
    if (file) await fs.unlink(file).catch(() => undefined);
  }
}
