import "server-only";
import os from "node:os";
import { countStockReel } from "../stock/pick";
import { VoiceDayLimit } from "../voice/gemini";
import { recordReel } from "../voice/record";
import { releaseVoices, withReelVoices } from "../voice/release";
import { silentWarning } from "../voice/reel";
import { makeVersion } from "../reels";
import { noteFailedBuild } from "../usage";
import { errorMessage } from "../utils";
import { giveBack, isUnstaged, knownMusic, reelOf, saveStaged, saveVoiced, stageReel } from "./reel";
import { claimJob, isActive, latestJob, saveJob, type Job, type JobPatch } from "./store";

/**
 * The worker for jobs, inside the web server: takes them one by one (JOB_CONCURRENCY at a time, 3 by default; the AI
 * and voice gates limit what they do at once), writes down every step, and goes on after a restart from what is saved.
 * Started when the server starts and by every request about a job.
 */
type Runner = { worker: string; active: number; timer?: ReturnType<typeof setInterval>; work?: (j: Job) => Promise<void>; claiming: boolean };
// kept on the process: the development server loads this file again on every change
const G: Runner = ((globalThis as { __jobRunner?: Runner }).__jobRunner ??= { worker: `${os.hostname()}-${process.pid}-${Date.now().toString(36)}`, active: 0, claiming: false });
const LIMIT = Math.max(1, Number(process.env.JOB_CONCURRENCY) || 3);
const LOOK_MS = 10_000, BEAT_MS = 20_000;
/** starts in all: a server that dies on the same reel three times stops trying; an error is tried twice */
const MAX_STARTS = 3, MAX_ERRORS = 2;

G.work = runJob;

/** Takes due jobs until this server is full. Safe to call at any time. */
export async function kickJobs(): Promise<void> {
  if (!G.timer) { G.timer = setInterval(() => void kickJobs(), LOOK_MS); G.timer.unref?.(); }
  if (G.claiming) return;
  G.claiming = true;
  try {
    while (G.active < LIMIT) {
      const job = await claimJob(G.worker);
      if (!job) break;
      G.active++;
      void G.work!(job).finally(() => { G.active--; void kickJobs(); });
    }
  } catch (e) { console.error("[jobs] could not take a job:", errorMessage(e)); }
  finally { G.claiming = false; }
}

class Taken extends Error {}
/** an error that a second try would only repeat (the request itself was refused) */
const isFinal = (e: unknown) => { const s = (e as { status?: number }).status; return !!s && s >= 400 && s < 500 && s !== 429; };

async function runJob(job: Job): Promise<void> {
  const write = async (patch: JobPatch) => { if (!(await saveJob(job.id, G.worker, { heartbeat_at: new Date().toISOString(), ...patch }))) throw new Taken(); };
  const beat = setInterval(() => void write({}).catch(() => undefined), BEAT_MS);
  try {
    if (job.attempts > MAX_STARTS) throw Object.assign(new Error("the server stopped each time this reel was made"), { status: 422 });
    if (job.kind === "make" && (await reelOf(job)).stage === "script") {
      await write({ step: "stage", progress: 0 });
      await saveStaged(job, await stageReel(job, (await reelOf(job)).timeline));
      // from here the reel exists: a later failure is about its voices only, and nothing is given back
      await countStockReel(job.project_id); // a ready script's reels are counted, so the least used go out first
      await write({ step: "voice", progress: 0, attempts: 1 });
      job.attempts = 1;
    }
    // a change the user asked for: the new version first (once: `step` says whether it is there), then its voices
    if (job.kind === "again" && job.step !== "voice") {
      const made = await makeVersion(job, (step) => write({ step, progress: 0 }));
      job.data = { ...job.data, ...made };
      await write({ step: "voice", progress: 0, attempts: 1, data: job.data });
      job.attempts = 1;
    }
    await withReelVoices(job.project_id, () => voice(job, write));
    await write({ status: "done", progress: 1, error: null, data: job.data });
  } catch (e) {
    if (e instanceof Taken) { console.warn(`[jobs] ${job.id} was taken over by another server, or its reel was deleted`); return; }
    try {
      if (e instanceof VoiceDayLimit) {
        console.warn(`[jobs] ${job.id}: today's voice limit is used up, waiting until ${new Date(e.until).toISOString()}`);
        await write({ status: "waiting", run_after: new Date(e.until).toISOString(), attempts: 0, data: job.data });
        return;
      }
      console.error(`[jobs] ${job.kind} ${job.project_id} failed:`, errorMessage(e));
      if (!isFinal(e) && job.attempts < MAX_ERRORS) { await write({ status: "queued", run_after: new Date(Date.now() + 5000).toISOString(), data: job.data }); return; }
      await releaseVoices(job.project_id); // no other try will use its voices
      // the staging failed for good: the credit goes back at once
      const refunded = job.kind === "make" && (await isUnstaged(job)) ? await giveBack(job) : false;
      if (refunded) await noteFailedBuild(job.user_id).catch((x) => console.error("[jobs] the failed build was not counted:", errorMessage(x)));
      await write({ status: "failed", error: errorMessage(e).slice(0, 500), data: { ...job.data, refunded, code: (e as { status?: number }).status ?? 500 } });
    } catch (e2) { console.error(`[jobs] ${job.id}: its failure could not be saved:`, errorMessage(e2)); }
  } finally { clearInterval(beat); }
}

async function voice(job: Job, write: (p: JobPatch) => Promise<void>): Promise<void> {
  // the reel may be changed while its voices are recorded (another version shown, a line edited): then what is now
  // there is voiced, using every line that is already recorded
  const heard = await knownMusic(job);
  for (let i = 0; i < 4; i++) {
    const { timeline } = await reelOf(job);
    const r = await recordReel(timeline, { userId: job.user_id, projectId: job.project_id, heard }, job.data.lines, async (done, total, lines) => {
      job.data = { ...job.data, lines: { ...lines } };
      await write({ step: "voice", progress: total ? done / total : 1, data: job.data });
    });
    job.data = { ...job.data, silentLines: r.silentLines };
    if (await saveVoiced(job, timeline, r.timeline)) return;
  }
  throw new Error("the reel kept changing while its voices were recorded");
}

/**
 * For a request that waits for the work (scripts, and pages from before jobs): the job when it is finished, or, with
 * `untilStep`, once it has got past that step. Null after `ms`: the work goes on without the request.
 */
export async function waitForJob(userId: string, projectId: string, id: string, ms: number, pastStage = false): Promise<Job | null> {
  for (const end = Date.now() + ms; Date.now() < end; ) {
    const j = await latestJob(userId, projectId);
    if (!j || j.id !== id) return j;
    if (!isActive(j) || j.status === "waiting" || (pastStage && j.step === "voice")) return j;
    await new Promise((r) => setTimeout(r, 400));
  }
  return null;
}

export const jobWarning = (j: Job) => (j.data.silentLines ? { silentLines: j.data.silentLines, warning: silentWarning(j.data.silentLines) } : {});
