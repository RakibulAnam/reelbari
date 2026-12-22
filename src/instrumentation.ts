/** Runs once when the web server starts: old videos are deleted on a timer, whether or not anybody opens the app. */
export async function register() {
  // written as one block, so the edge build drops these server-only imports
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { isDemo } = await import("./lib/demo");
    // the local demo has no storage bucket
    if (!isDemo()) (await import("./lib/render/sweep")).startVideoSweep();
  }
}
