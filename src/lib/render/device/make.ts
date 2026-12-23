import { bitrateFor, fastEnough, pieces, testRange, TEST_LIMIT_MS, type Size, type Verdict } from "./plan";
import type { Reel } from "./draw";
import * as store from "./store";

/**
 * One video, made on this device from start to finish: test → pieces → sound → one file → our 24-hour copy. Every step
 * can be interrupted; starting again goes on from what the device has kept (store.ts). The page draws what `onState`
 * tells it (src/app/studio/[id]/device-render.tsx).
 */
export type Source = Reel & { renderId: string; frames: number; fps: number; maxUploadMb: number; /** changes when the reel or the app that draws it does: pieces of another print are not used */ print: string; /** the free reel: it stays for another device, no credit is given back */ trial: boolean };
export type State =
  | { step: "test" }
  | { step: "draw"; progress: number; msLeft: number | null; size: Size; resumed: boolean }
  | { step: "sound" } | { step: "join" }
  | { step: "upload"; progress: number; file: Blob }
  | { step: "ready"; file: Blob; url: string | null; /** the copy on our server failed: the file is only on this device */ copyFailed?: string }
  /** too slow, or the browser has no video encoder */
  | { step: "cannot"; why: "slow" | "unsupported" }
  /** another tab of this browser is making it */
  | { step: "elsewhere" }
  | { step: "stopped" }
  | { step: "failed"; message: string; /** what our server says about it: another try, the credit back, or a person will look */ outcome: "retry" | "refunded" | "held" };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const text = (e: unknown) => (e instanceof Error ? (e.name === "ChunkLoadError" ? `ChunkLoadError: ${e.message}` : e.message) : String(e));

/** An answer of ours that a second try will not change (signed out, the reel is gone, its day is over). */
export class Refused extends Error { constructor(public status: number, message: string) { super(message); } }
export async function tell<T = Record<string, unknown>>(id: string, body: Record<string, unknown>, tries = 3): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`/api/render/${id}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = (await r.json().catch(() => ({}))) as T & { error?: string };
      if (r.ok) return j;
      if (r.status < 500 && r.status !== 429) throw new Refused(r.status, j.error ?? "সার্ভার অনুরোধটি নেয়নি।");
      throw new Error(j.error ?? `HTTP ${r.status}`);
    } catch (e) {
      if (e instanceof Refused || i + 1 >= tries) throw e;
      await sleep(1500 * (i + 1));
    }
  }
}

// ───────────── the one-second test ─────────────
const testKey = (template: string) => `reelbari.device.${template}`;
const TEST_DAYS = 7;
/** what this browser could do for this art style, tested within the last week */
function remembered(template: string): Verdict | null {
  try {
    const v = JSON.parse(localStorage.getItem(testKey(template)) ?? "null") as { size: Verdict; at: number; ua: string } | null;
    // "cannot" is never remembered: the phone may only have been busy or hot
    return v && v.size !== "cannot" && v.ua === navigator.userAgent && Date.now() - v.at < TEST_DAYS * 86_400_000 ? v.size : null;
  } catch { return null; }
}
const remember = (template: string, size: Verdict) => { try { localStorage.setItem(testKey(template), JSON.stringify({ size, at: Date.now(), ua: navigator.userAgent })); } catch { /* private mode */ } };
const forget = (template: string) => { try { localStorage.removeItem(testKey(template)); } catch { /* private mode */ } };

/** Seconds of work per second of video at this size, loading not counted; null when it failed or took too long. */
async function testSecond(src: Source, size: Size, signal: AbortSignal): Promise<number | null> {
  const { drawPiece } = await import("./draw");
  const range = testRange(src.frames, src.fps), at: number[] = [], stop = new AbortController();
  // the clock starts with the first frame: loading the fonts and the stage happens once, not every second
  let timer: ReturnType<typeof setTimeout> = setTimeout(() => stop.abort(), 90_000);
  try {
    await drawPiece(src, size, range, { bitrate: bitrateFor(src.frames / src.fps, size, src.maxUploadMb), signal: AbortSignal.any([signal, stop.signal]), onFrame: () => {
      if (!at.length) { clearTimeout(timer); timer = setTimeout(() => stop.abort(), TEST_LIMIT_MS[size]); }
      at.push(performance.now());
    } });
    return at.length < 2 ? null : (at.at(-1)! - at[0]) / 1000 / ((at.length - 1) / src.fps);
  } catch (e) {
    if (!signal.aborted) console.warn(`[device] the ${size}p test did not finish:`, text(e));
    return null;
  } finally { clearTimeout(timer); }
}

export async function chooseSize(src: Source, signal: AbortSignal): Promise<{ size: Verdict; why?: "slow" | "unsupported"; speed?: number }> {
  if (typeof VideoEncoder === "undefined") return { size: "cannot", why: "unsupported" };
  const had = remembered(src.timeline.template);
  if (had) return { size: had };
  const { canDraw } = await import("./draw");
  // a phone with very little memory is not tried at 1080p: it would be closed by its own system half-way
  const small = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2;
  let able = false;
  for (const size of small ? ([720] as const) : ([1080, 720] as const)) {
    if (!(await canDraw(size, src))) continue;
    able = true;
    const speed = await testSecond(src, size, signal);
    signal.throwIfAborted();
    if (fastEnough(size, speed)) { remember(src.timeline.template, size); return { size, speed: speed! }; }
  }
  return { size: "cannot", why: able ? "slow" : "unsupported" };
}

// ───────────── the work ─────────────
/** Whether this device has already begun (or finished) this video. */
export async function begun(renderId: string): Promise<boolean> {
  return !!(await store.get(`${renderId}/reel`)) || !!(await store.get(`${renderId}/begun`));
}

export async function make(src: Source, onState: (s: State) => void, signal: AbortSignal): Promise<void> {
  const go = () => work(src, onState, signal).catch((e: unknown) => {
    if (signal.aborted) { onState({ step: "stopped" }); return; }
    onState({ step: "failed", message: text(e), outcome: "retry" });
  });
  // two tabs would do the same work twice and slow each other down
  if (!navigator.locks) return go();
  await navigator.locks.request(`reelbari:${src.renderId}`, { ifAvailable: true }, (lock) => (lock ? go() : onState({ step: "elsewhere" })));
}

const sayFailed = (id: string, detail: string) => tell<{ outcome?: "retry" | "refunded" | "held" }>(id, { do: "failed", detail: detail.slice(0, 300) }).then((r) => r.outcome ?? "retry", () => "retry" as const);

async function work(src: Source, onState: (s: State) => void, signal: AbortSignal): Promise<void> {
  const id = src.renderId;
  void store.sweep();
  const had = await store.get(`${id}/reel`);
  if (had) return upload(id, had, onState, signal);

  const begunAs = await store.get(`${id}/begun`).then((b) => b?.text()), [print, was] = begunAs?.split("|") ?? [];
  let size: Size, resumed = false;
  if (print === src.print && (was === "1080" || was === "720")) { size = Number(was) as Size; resumed = true; }
  else {
    onState({ step: "test" });
    const c = await chooseSize(src, signal);
    signal.throwIfAborted();
    if (c.size === "cannot") {
      // counts as a try, like a video that broke off: after three, a credit comes back by itself
      const why = c.why ?? "slow", outcome = await sayFailed(id, `cannot: ${why}`);
      onState(outcome === "retry" ? { step: "cannot", why } : { step: "failed", message: why, outcome });
      return;
    }
    size = c.size;
  }
  // our server mixes the sound while the picture is drawn here
  const sound = fetchSound(id, signal);
  sound.catch(() => undefined);
  for (;;) {
    try { await store.put(`${id}/begun`, new Blob([`${src.print}|${size}`])); await drawAll(src, size, resumed, sound, onState, signal); return; }
    catch (e) {
      signal.throwIfAborted();
      if (e instanceof Refused) throw e;
      console.error(`[device] the ${size}p video failed:`, text(e));
      forget(src.timeline.template);
      await store.clear(id);
      resumed = false;
      // a smaller picture needs less memory and a lighter encoder: tried once before giving up on this device
      if (size === 1080) { size = 720; continue; }
      onState({ step: "failed", message: text(e), outcome: await sayFailed(id, text(e)) });
      return;
    }
  }
}

async function fetchSound(id: string, signal: AbortSignal): Promise<Blob> {
  for (let i = 0; ; i++) {
    try {
      const r = await fetch(`/api/render/${id}/audio`, { signal });
      if (r.ok) return await r.blob();
      if (r.status < 500 && r.status !== 429) throw new Refused(r.status, ((await r.json().catch(() => ({}))) as { error?: string }).error ?? "শব্দের ফাইল পাওয়া যায়নি।");
      throw new Error(`the sound file: HTTP ${r.status}`);
    } catch (e) {
      if (signal.aborted || e instanceof Refused || i >= 4) throw e;
      await sleep(2000 * (i + 1));
    }
  }
}

async function drawAll(src: Source, size: Size, resumed: boolean, sound: Promise<Blob>, onState: (s: State) => void, signal: AbortSignal): Promise<void> {
  const { drawPiece, join, PiecesDiffer } = await import("./draw");
  const id = src.renderId, seconds = src.frames / src.fps, bitrate = bitrateFor(seconds, size, src.maxUploadMb);
  const list = pieces(src.frames, src.fps), key = (i: number) => `${id}/${src.print}/${size}/${i}`;
  for (let again = false; ; again = true) {
    const parts: { blob: Blob; from: number }[] = [];
    let done = 0, drawn = 0, lastTold = 0;
    const t0 = performance.now();
    const report = () => {
      const each = drawn > src.fps ? (performance.now() - t0) / drawn : null, progress = done / src.frames;
      onState({ step: "draw", progress, msLeft: each === null ? null : each * (src.frames - done), size, resumed });
      // our server hears from us now and then, so the reel's page on another device can show it
      if (Date.now() - lastTold > 10_000) { lastTold = Date.now(); void tell(id, { do: "progress", progress }, 1).catch(() => undefined); }
    };
    for (const [i, range] of list.entries()) {
      let blob = await store.get(key(i));
      if (blob) { done = range[1] + 1; report(); }
      for (let t = 0; !blob; t++) {
        try {
          const before = done;
          blob = await drawPiece(src, size, range, { bitrate, signal, onFrame: (n) => { done = before + n; drawn++; if (n % 5 === 0) report(); } });
        } catch (e) {
          signal.throwIfAborted();
          done = range[0];
          // once more: a phone that went to the home screen may have lost its encoder or its graphics
          if (t >= 1) throw e;
          await sleep(1000);
        }
      }
      await store.put(key(i), blob);
      done = range[1] + 1;
      parts.push({ blob, from: range[0] });
      signal.throwIfAborted();
    }
    onState({ step: "sound" });
    const track = await sound;
    onState({ step: "join" });
    try {
      const file = await join(parts, track, src.fps, seconds);
      await store.put(`${id}/reel`, file);
      await store.clear(id);
      return await upload(id, file, onState, signal);
    } catch (e) {
      if (!(e instanceof PiecesDiffer) || again) throw e;
      await store.clear(id);
    }
  }
}

function send(url: string, headers: Record<string, string>, file: Blob, signal: AbortSignal, onProgress: (p: number) => void): Promise<void> {
  // XMLHttpRequest: fetch cannot say how much of a body has gone out
  return new Promise((ok, no) => {
    const x = new XMLHttpRequest(), stop = () => x.abort();
    x.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) x.setRequestHeader(k, v);
    x.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(e.loaded / e.total); };
    x.onload = () => (x.status >= 200 && x.status < 300 ? ok() : no(new Error(`the upload was answered ${x.status}`)));
    x.onerror = () => no(new Error("the connection was lost during the upload"));
    x.onabort = () => no(new Error("stopped"));
    x.onloadend = () => signal.removeEventListener("abort", stop);
    signal.addEventListener("abort", stop, { once: true });
    x.send(file);
  });
}

/** Puts the finished file on our server for its day. The file is on the device already, so a failure here loses nothing. */
async function upload(id: string, file: Blob, onState: (s: State) => void, signal: AbortSignal): Promise<void> {
  let last: unknown;
  for (let i = 0; i < 3; i++) {
    signal.throwIfAborted();
    onState({ step: "upload", progress: 0, file });
    try {
      const to = await tell<{ url?: string; headers?: Record<string, string>; done?: string }>(id, { do: "upload", bytes: file.size });
      if (to.done) { onState({ step: "ready", file, url: to.done }); return; }
      await send(to.url!, to.headers ?? {}, file, signal, (p) => onState({ step: "upload", progress: p, file }));
      const r = await tell<{ render: { video_url: string | null } }>(id, { do: "finish", bytes: file.size });
      onState({ step: "ready", file, url: r.render.video_url });
      return;
    } catch (e) { last = e; if (e instanceof Refused) break; await sleep(2000 * (i + 1)); }
  }
  signal.throwIfAborted();
  onState({ step: "ready", file, url: null, copyFailed: text(last) });
}

/** The finished file this device still has, for saving it again. */
export const kept = (renderId: string) => store.get(`${renderId}/reel`);
