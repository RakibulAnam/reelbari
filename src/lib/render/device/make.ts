import { afterPiece, bitrateFor, GOOD, measured, nextRung, pieces, REST_MS, takeRung, TEST_LIMIT_MS, workOf, type Size } from "./plan";
import type { Level, Reel } from "./draw";
import { forget, remember, remembered } from "./remember";
import * as store from "./store";

/**
 * One video, made on this device from start to finish: test → pieces → sound → one file → our 24-hour copy. Every step
 * can be interrupted; starting again goes on from what the device has kept (store.ts). The page draws what `onState`
 * tells it (src/app/studio/[id]/device-render.tsx).
 */
export type Source = Reel & { renderId: string; frames: number; fps: number; maxUploadMb: number; /** changes when the reel or the app that draws it does: pieces of another print are not used */ print: string; /** the free reel: it stays for another device, no credit is given back */ trial: boolean };
export type State =
  | { step: "test" }
  | { step: "draw"; progress: number; msLeft: number | null; size: Size; resumed: boolean; /** the device is hot: it waits a moment, then goes on */ resting?: boolean }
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

// ───────────── the test ─────────────
/** How long this reel takes at a rung, seconds of work per second of video: its busiest shot and a cut are made. null: it failed or took too long. */
async function tryRung(src: Source, level: Level, signal: AbortSignal): Promise<number | null> {
  const { drawPiece, ladderOf } = await import("./draw"), l = ladderOf(src), stop = new AbortController(), t: number[][] = [];
  // the clock starts with the first picture: loading the fonts and the stage happens once, not every second
  let timer: ReturnType<typeof setTimeout> = setTimeout(() => stop.abort(), 90_000), begun = false;
  try {
    for (const range of [l.windows.busy, l.windows.cut]) {
      const at: number[] = [];
      await drawPiece(src, level, range, { bitrate: bitrateFor(l.seconds, level.size, src.maxUploadMb), signal: AbortSignal.any([signal, stop.signal]), onFrame: () => {
        if (!begun) { begun = true; clearTimeout(timer); timer = setTimeout(() => stop.abort(), TEST_LIMIT_MS); }
        at.push(performance.now());
      } });
      t.push(at.slice(1).map((v, i) => v - at[i]));
    }
    const m = measured(t[0], t[1]);
    return m && workOf({ ...m, drawn: l.drawn[level.rung], cuts: l.cuts, seconds: l.seconds });
  } catch (e) {
    if (!signal.aborted) console.warn(`[device] the test at rung ${level.rung} (${level.size}p) did not finish:`, text(e));
    return null;
  } finally { clearTimeout(timer); }
}

/** The best step of the quality ladder this device keeps up with, for the whole reel; null: it cannot make it. */
export async function chooseLevel(src: Source, signal: AbortSignal): Promise<{ level: Level | null; why?: "slow" | "unsupported"; work?: number }> {
  if (typeof VideoEncoder === "undefined") return { level: null, why: "unsupported" };
  const { canDraw, ladderOf, qualityOf } = await import("./draw"), had = remembered(src.timeline.template), l = ladderOf(src);
  if (had && had.rung < l.rungs) return { level: had };
  // a phone with very little memory is not tried at 1080p: it would be closed by its own system half-way
  const small = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2, sizes: Size[] = [];
  for (const size of small ? ([720] as const) : ([1080, 720] as const)) if (await canDraw(size, src)) sizes.push(size);
  if (!sizes.length) return { level: null, why: "unsupported" };
  const levelAt = (rung: number): Level => ({ rung, size: sizes.includes(qualityOf(src, rung).px) ? qualityOf(src, rung).px : sizes[0] }), tried: { rung: number; work: number | null }[] = [];
  for (let rung: number | null = 0; rung !== null; ) {
    const work = await tryRung(src, levelAt(rung), signal);
    signal.throwIfAborted();
    tried.push({ rung, work });
    rung = work !== null && work <= GOOD ? null : nextRung(rung, work ?? 1e9, l.drawn, l.worth);
  }
  const rung = takeRung(tried);
  console.info("[device] tried:", tried.map((q) => `rung ${q.rung} ${q.work?.toFixed(1) ?? "stopped"}`).join(", "), "taken:", rung);
  if (rung === null) return { level: null, why: "slow" };
  remember(src.timeline.template, levelAt(rung));
  return { level: levelAt(rung), work: tried.find((q) => q.rung === rung)!.work! };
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

  const begunAs = await store.get(`${id}/begun`).then((b) => b?.text()), [print, was, px] = begunAs?.split("|") ?? [];
  let level: Level, resumed = false;
  let work: number | undefined;
  if (print === src.print && was && (px === "1080" || px === "720")) { level = { rung: Number(was), size: Number(px) as Size }; resumed = true; }
  else {
    onState({ step: "test" });
    const c = await chooseLevel(src, signal);
    signal.throwIfAborted();
    if (!c.level) {
      // counts as a try, like a video that broke off: after three, a credit comes back by itself
      const why = c.why ?? "slow", outcome = await sayFailed(id, `cannot: ${why}`);
      onState(outcome === "retry" ? { step: "cannot", why } : { step: "failed", message: why, outcome });
      return;
    }
    level = c.level; work = c.work;
  }
  // our server mixes the sound while the picture is drawn here
  const sound = fetchSound(id, signal);
  sound.catch(() => undefined);
  for (;;) {
    try { await store.put(`${id}/begun`, new Blob([`${src.print}|${level.rung}|${level.size}`])); await drawAll(src, level, resumed, sound, onState, signal, work); return; }
    catch (e) {
      signal.throwIfAborted();
      // no fault of the drawing: what is done stays, and another try goes on from there
      if (e instanceof Refused || e instanceof NoSound || /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module/i.test(text(e))) throw e;
      await store.clear(id); work = undefined;
      resumed = false;
      // it grew hot and stayed slow: from the beginning, at a step it can keep up with
      if (e instanceof TooHot) { console.warn(`[device] too slow at rung ${level.rung}, going on at ${e.level.rung}`); level = e.level; remember(src.timeline.template, level); continue; }
      console.error(`[device] the video failed at rung ${level.rung}, ${level.size}p:`, text(e));
      forget(src.timeline.template);
      // a smaller picture needs less memory and a lighter encoder: tried once before giving up on this device
      if (level.size === 1080) { level = { ...level, size: 720 }; continue; }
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

/** the pieces are drawn, but the sound does not come: the internet is away */
class NoSound extends Error {}
/** How long this page was not on the screen since `from`: a locked phone draws nothing, and that is neither slowness nor heat. */
function awayClock() {
  let sum = 0, since = document.visibilityState === "hidden" ? performance.now() : null as number | null;
  const turn = () => { if (document.visibilityState === "hidden") since ??= performance.now(); else if (since !== null) { sum += performance.now() - since; since = null; } };
  document.addEventListener("visibilitychange", turn);
  return { ms: () => sum + (since === null ? 0 : performance.now() - since), stop: () => document.removeEventListener("visibilitychange", turn) };
}
/** thrown when the reel has to begin again one step lower */
class TooHot extends Error { constructor(public level: Level) { super("the device is too hot for this step"); } }
const rest = (ms: number, signal: AbortSignal) => new Promise<void>((r) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); signal.removeEventListener("abort", done); r(); } signal.addEventListener("abort", done, { once: true }); });

async function drawAll(src: Source, level: Level, resumed: boolean, sound: Promise<Blob>, onState: (s: State) => void, signal: AbortSignal, /** seconds of work per second of video, from the test: what the time left goes by until enough is drawn */ work?: number): Promise<void> {
  const away = awayClock();
  try { return await drawPieces(src, level, resumed, sound, onState, signal, away.ms, work); } finally { away.stop(); }
}
async function drawPieces(src: Source, level: Level, resumed: boolean, sound: Promise<Blob>, onState: (s: State) => void, signal: AbortSignal, away: () => number, work?: number): Promise<void> {
  const { drawnIn, drawPiece, join, ladderOf, LostGraphics, PiecesDiffer, qualityOf } = await import("./draw"), { rung, size } = level, ladder = ladderOf(src);
  const id = src.renderId, seconds = src.frames / src.fps, bitrate = bitrateFor(seconds, size, src.maxUploadMb);
  const list = pieces(src.frames, src.fps), key = (i: number) => `${id}/${src.print}/${rung}-${size}/${i}`;
  for (let again = false; ; again = true) {
    const parts: { blob: Blob; at: number[]; to: number }[] = [], each: number[] = [];
    let done = 0, drawn = 0, lastTold = 0, rests = 0, rested = 0, before: number | undefined;
    const t0 = performance.now(), away0 = away();
    const report = (resting = false) => {
      const per = drawn > src.fps ? (performance.now() - t0 - rested - (away() - away0)) / drawn : work ? (work * 1000) / src.fps : null, progress = done / src.frames;
      onState({ step: "draw", progress, msLeft: per === null ? null : per * (src.frames - done), size, resumed, ...(resting ? { resting } : {}) });
      // our server hears from us now and then, so the reel's page on another device can show it
      if (Date.now() - lastTold > 10_000) { lastTold = Date.now(); void tell(id, { do: "progress", progress }, 1).catch(() => undefined); }
    };
    for (const [i, range] of list.entries()) {
      let blob = await store.get(key(i));
      if (blob) { done = range[1] + 1; report(); }
      for (let t = 0; !blob; t++) {
        try {
          const at: number[] = [], hid = away(); let was = 0;
          blob = await drawPiece(src, level, range, { bitrate, signal, onFrame: (n) => { at.push(performance.now()); done = range[0] + n; drawn += n - was; was = n; if (at.length % 5 === 0) report(); } });
          if (at.length > 5 && away() === hid) each.push((at.at(-1)! - at[0]) / (at.length - 1));
        } catch (e) {
          signal.throwIfAborted();
          done = range[0];
          // once more: a phone that went to the home screen may have lost its encoder. Graphics that were taken away come back
          if (t >= (e instanceof LostGraphics ? 4 : 1)) throw e;
          await sleep(1000 * (t + 1));
        }
      }
      await store.put(key(i), blob);
      done = range[1] + 1;
      parts.push({ blob, at: drawnIn(src, rung, range).at, to: range[1] });
      signal.throwIfAborted();
      // a hot phone rests between two pieces: that costs less than going on slowly, and nothing is lost
      const lower = ladder.worth.find((r) => r > rung) ?? null, left = drawnIn(src, rung, [Math.min(done, src.frames - 1), src.frames - 1]).at.length * (done < src.frames ? 1 : 0);
      const next = afterPiece({ each, rests, before, left, all: ladder.drawn[rung], lower: lower === null ? null : ladder.drawn[lower] });
      if (next === "rest") { rests++; rested += REST_MS; before = each.at(-1); report(true); await rest(REST_MS, signal); signal.throwIfAborted(); }
      if (next === "lower") throw new TooHot({ rung: lower!, size: size === 720 ? 720 : qualityOf(src, lower!).px });
    }
    onState({ step: "sound" });
    const track = await sound.catch((e: unknown) => { if (e instanceof Refused) throw e; return fetchSound(id, signal); }).catch((e: unknown) => { if (e instanceof Refused || signal.aborted) throw e; throw new NoSound(text(e)); });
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
