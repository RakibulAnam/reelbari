/** Runs once when the web server starts: old videos are deleted and the AI balance is watched on timers, whether or not anybody opens the app. */
export async function register() {
  // written as one block, so the edge build drops these server-only imports
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { isDemo } = await import("./lib/demo");
    // reels whose making or voicing was cut off by a restart go on
    void (await import("./lib/jobs/run")).kickJobs();
    // the local demo has no storage bucket
    if (!isDemo()) {
      (await import("./lib/render/sweep")).startVideoSweep();
      const { env } = await import("./lib/env");
      (await import("./lib/alert")).startBalanceWatch(() => env.llm());
    }
  }
}
