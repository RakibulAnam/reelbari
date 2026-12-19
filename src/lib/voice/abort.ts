import { AsyncLocalStorage } from "node:async_hooks";

/**
 * The cancel signal of the voice try in progress. voiceWithRetry (voice/reel.ts) runs each try inside one, and the
 * suppliers deep below it (edgeTts) read it, so a try that timed out stops its own retries and closes its socket
 * instead of carrying on in the background after its place at the voice service has been given back.
 */
const store = new AsyncLocalStorage<AbortSignal>();

export function withVoiceSignal<T>(signal: AbortSignal, fn: () => Promise<T>): Promise<T> {
  return store.run(signal, fn);
}

export function voiceSignal(): AbortSignal | undefined {
  return store.getStore();
}

/** Waits `ms`, or less if the signal fires. */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const t = setTimeout(done, ms);
    function done() { clearTimeout(t); signal?.removeEventListener("abort", done); resolve(); }
    signal?.addEventListener("abort", done, { once: true });
  });
}
