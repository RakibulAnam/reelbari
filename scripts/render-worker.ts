/**
 * A render worker: takes reels from the queue and renders them, forever. Run one per render machine (or
 * several on a big one) to add capacity; the web server needs no change.
 *   RENDER_CONCURRENCY=2 npx tsx --conditions=react-server --env-file=.env scripts/render-worker.ts
 */
import { drain, queueLength } from "../src/lib/render/job";
import { startVideoSweep } from "../src/lib/render/sweep";

(async () => {
  console.log(`[worker] started, ${process.env.RENDER_CONCURRENCY ?? 1} reel(s) at a time`);
  startVideoSweep();
  for (;;) {
    await drain().catch((e) => console.error("[worker]", e instanceof Error ? e.message : e));
    // nothing to do, or full: look again shortly
    await new Promise((r) => setTimeout(r, queueLength() ? 1500 : 4000));
  }
})();
