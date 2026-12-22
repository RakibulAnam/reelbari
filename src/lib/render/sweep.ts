import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { createAdminClient } from "../supabase/admin";
import { errorMessage } from "../utils";
import { isLeftoverVideo, VIDEO_KEEP_HOURS } from "./expiry";

const EVERY_MS = 10 * 60_000;
const BATCH = 100;

/**
 * Deletes videos that are a day old: from storage, and from this machine's temp folder. Safe to run on several
 * machines at once (deleting a deleted file does nothing). The file goes through the Storage API, which removes the
 * bytes and not only the database row.
 */
export async function sweepVideos(): Promise<number> {
  for (const name of await fs.readdir(os.tmpdir()).catch(() => [] as string[])) {
    if (!isLeftoverVideo(name)) continue;
    const full = path.join(os.tmpdir(), name), st = await fs.stat(full).catch(() => null);
    if (st && Date.now() - st.mtimeMs > VIDEO_KEEP_HOURS * 3600_000) await fs.rm(full, { force: true }).catch(() => undefined);
  }
  const admin = createAdminClient();
  // the links go first, so nobody is handed one to a file that is about to disappear
  const { error: markError } = await admin.rpc("expire_renders");
  if (markError) throw new Error(markError.message);
  let removed = 0;
  // bounded: whatever is left is taken by the next run
  for (let i = 0; i < 20; i++) {
    const { data, error } = await admin.rpc("expired_video_files", { p_limit: BATCH });
    if (error) throw new Error(error.message);
    const paths = ((data ?? []) as { path: string }[]).map((x) => x.path);
    if (!paths.length) break;
    const { data: gone, error: rmError } = await admin.storage.from("renders").remove(paths);
    if (rmError) throw new Error(rmError.message);
    removed += gone?.length ?? 0;
    if (!gone?.length || paths.length < BATCH) break;
  }
  if (removed) console.info(`[expiry] ${removed} video file(s) older than ${VIDEO_KEEP_HOURS} hours deleted`);
  return removed;
}

/** Sweeps now and every ten minutes for as long as this process lives. Starting it twice does nothing. */
export function startVideoSweep(): void {
  const g = globalThis as { __videoSweep?: ReturnType<typeof setInterval> };
  if (g.__videoSweep) return;
  const run = () => void sweepVideos().catch((e) => console.error("[expiry] the sweep failed, it will be tried again:", errorMessage(e)));
  g.__videoSweep = setInterval(run, EVERY_MS);
  g.__videoSweep.unref?.();
  run();
}
