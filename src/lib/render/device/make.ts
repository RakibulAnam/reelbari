import { afterMs, bitrateFor, LONG_MS, measured, pieces, quickRung, restFor, TEST_LIMIT_MS, workOf, type Rest, type Size } from "./plan";
import type { Less, Level, Reel } from "./draw";
import { forget, rememberUplink, rememberWork, uplink, workOn } from "./remember";
import * as store from "./store";

/**
 * One video, made on this device from start to finish: test → pieces → sound → one file → our 24-hour copy. Every step
 * can be interrupted; starting again goes on from what the device has kept (store.ts). The page draws what `onState`
 * tells it (src/app/studio/[id]/device-render.tsx).
 */
export type Source = Reel & { renderId: string; frames: number; fps: number; maxUploadMb: number; /** changes when the reel or the app that draws it does: pieces of another print are not used */ print: string; /** the free reel: it stays for another device, no credit is given back */ trial: boolean };
export type Ways = { now: "full" | "quick"; fullMs: number; quickMs: number; less: Less[] };
export type State =
  | { step: "test"; /** 0..1 */ progress: number }
  | { step: "draw"; progress: number; /** to the very end: joining and our copy are in it */ msLeft: number; size: Size; /** offered when the best quality takes long: the quicker one, and what is less in it; both in ms from now */ ways: Ways | null; resumed: boolean; /** pictures out of the finished pieces, in order */ stills: readonly Blob[]; /** how many there will be */ of: number; /** what is finished, to be watched: seconds of it, and the film with its sound (made when asked for; nothing is drawn for it) */ done: number; film: () => Promise<Blob>; /** the device is hot: it waits a moment, then goes on: ms */ resting?: number }
  | { step: "sound" | "join"; msLeft: number }
  | { step: "upload"; progress: number; msLeft: number; file: Blob }
  | { step: "ready"; file: Blob; url: string | null; /** the copy on our server failed: the file is only on this device */ copyFailed?: string }
  /** 1080p cannot be made here, and the page has not said so yet: 720 only when they agree */
  | { step: "small" }
  /** hardly a picture came, or the browser has no video encoder */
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
/** How long this reel takes, seconds of work per second of video: its busiest shot and a cut are made. It only tells the time: a slow device is told a longer one. null: hardly a picture came; "broken": it failed. */
async function timeIt(src: Source, level: Level, signal: AbortSignal, onPart: (part: number) => void): Promise<number | null | "broken"> {
  const { drawnIn, drawPiece, ladderOf } = await import("./draw"), l = ladderOf(src), stop = new AbortController(), windows = [l.windows.busy, l.windows.cut], at: number[][] = [[], []], all = windows.reduce((n, w) => n + drawnIn(src, level.rung, w).at.length, 0);
  // the clock starts with the first picture: loading the fonts and the stage happens once, not every second
  let timer: ReturnType<typeof setTimeout> = setTimeout(() => stop.abort(), 90_000), begun = false, seen = 0;
  try {
    for (const [i, range] of windows.entries()) await drawPiece(src, level, range, { bitrate: bitrateFor(l.seconds, level.size, src.maxUploadMb), signal: AbortSignal.any([signal, stop.signal]), onFrame: () => {
      if (!begun) { begun = true; clearTimeout(timer); timer = setTimeout(() => stop.abort(), TEST_LIMIT_MS); }
      at[i].push(performance.now()); onPart(Math.min(1, ++seen / all));
    } });
  } catch (e) {
    if (signal.aborted) return null;
    if (!stop.signal.aborted) { console.warn(`[device] the test at rung ${level.rung} (${level.size}p) failed:`, text(e)); return "broken"; }
  } finally { clearTimeout(timer); }
  const [busy, cut] = at.map((l) => l.slice(1).map((v, i) => v - l[i])), m = measured(busy, cut);
  // (stopped before the cut: a cut takes about three pictures longer)
  return m && workOf({ ...m, cut: cut.length ? m.cut : m.each * 3, drawn: l.drawn[level.rung], cuts: l.cuts, seconds: l.seconds });
}

type Found = { size: Size; work: number } | { why: "slow" | "unsupported" };
/** How large this device can make it, and how long it takes. Always the full step: 720 only where 1080 cannot be made at all. */
async function tryDevice(src: Source, signal: AbortSignal, /** 0..1, never backwards */ onProgress: (p: number) => void): Promise<Found> {
  if (typeof VideoEncoder === "undefined") return { why: "unsupported" };
  const { canDraw } = await import("./draw"), little = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2, sizes: Size[] = [];
  for (const size of little ? ([720] as const) : ([1080, 720] as const)) if (await canDraw(size, src)) sizes.push(size);
  if (!sizes.length) return { why: "unsupported" };
  const known = workOn(src.timeline.template); if (known !== null) return { size: sizes[0], work: known };
  // (a failure may be another app's: every size gets a second try before it is given up)
  const goes = sizes.flatMap((size) => [size, size]); let top = 0;
  for (const size of goes) {
    const work = await timeIt(src, { rung: 0, size }, signal, (part) => onProgress((top = Math.max(top, part)))); signal.throwIfAborted();
    if (work === null) return { why: "slow" }; if (work === "broken") continue;
    rememberWork(src.timeline.template, work); return { size, work };
  }
  return { why: "unsupported" };
}

/** What was settled for this video, kept beside its pieces: a reload goes on the same way. `quick` is only ever set by a tap. */
type Plan = { print: string; size: Size; work: number; quick: boolean; /** 720 and nobody has agreed to it yet */ ask: boolean };
async function planOf(src: Source): Promise<Plan | null> { try { const p = JSON.parse((await store.get(`${src.renderId}/begun`).then((b) => b?.text())) ?? "null") as Plan | null; return p && p.print === src.print && (p.size === 1080 || p.size === 720) ? p : null; } catch { return null; } }
const keepPlan = (src: Source, p: Plan) => store.put(`${src.renderId}/begun`, new Blob([JSON.stringify(p)]));

// ───────────── the work ─────────────
/** Whether this device has already begun (or finished) this video. */
export async function begun(renderId: string): Promise<boolean> {
  return !!(await store.get(`${renderId}/reel`)) || !!(await store.get(`${renderId}/begun`));
}

/** `want`: what the customer has just tapped (the quicker way, back to the best one, or 720 where 1080 cannot be made). `told`: the page said before the start that it will be 720. */
export type Want = "full" | "quick" | "small";
export async function make(src: Source, onState: (s: State) => void, signal: AbortSignal, o: { want?: Want; told?: boolean } = {}): Promise<void> {
  const go = () => work(src, onState, signal, o).catch((e: unknown) => {
    if (signal.aborted) { onState({ step: "stopped" }); return; }
    onState({ step: "failed", message: text(e), outcome: "retry" });
  });
  // two tabs would do the same work twice and slow each other down
  if (!navigator.locks) return go();
  await navigator.locks.request(`reelbari:${src.renderId}`, /* (after a tap for another way the first one is just letting go) */ o.want ? { signal } : { ifAvailable: true }, (lock) => (lock ? go() : onState({ step: "elsewhere" }))).catch(() => undefined);
}

const sayFailed = (id: string, detail: string) => tell<{ outcome?: "retry" | "refunded" | "held" }>(id, { do: "failed", detail: detail.slice(0, 300) }).then((r) => r.outcome ?? "retry", () => "retry" as const);

async function work(src: Source, onState: (s: State) => void, signal: AbortSignal, o: { want?: Want; told?: boolean }): Promise<void> {
  const id = src.renderId;
  void store.sweep(); store.persist();
  const had = await store.get(`${id}/reel`);
  if (had) return upload(id, had, onState, signal);

  let plan = await planOf(src); const resumed = !!plan;
  if (!plan) {
    onState({ step: "test", progress: 0 });
    const c = await tryDevice(src, signal, (progress) => { if (!signal.aborted) onState({ step: "test", progress }); });
    signal.throwIfAborted();
    if ("why" in c) {
      // counts as a try, like a video that broke off: after three, a credit comes back by itself
      const outcome = await sayFailed(id, `cannot: ${c.why}`);
      onState(outcome === "retry" ? { step: "cannot", why: c.why } : { step: "failed", message: c.why, outcome });
      return;
    }
    plan = { print: src.print, ...c, quick: false, ask: c.size === 720 && !o.told };
  }
  if (o.want === "small") { plan.size = 720; plan.ask = false; } else if (o.want) plan.quick = o.want === "quick";
  await keepPlan(src, plan);
  if (plan.ask) { onState({ step: "small" }); return; }
  // our server mixes the sound while the picture is drawn here
  const sound = fetchSound(id, signal);
  sound.catch(() => undefined);
  for (let failed = 0; ; ) {
    try { await drawAll(src, plan, resumed || failed > 0, sound, onState, signal); return; }
    catch (e) {
      signal.throwIfAborted();
      // no fault of the drawing: what is done stays, and another try goes on from there
      if (e instanceof Refused || e instanceof NoSound || /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module/i.test(text(e))) throw e;
      console.error(`[device] the video failed${plan.quick ? " (quick)" : ""} at ${plan.size}p:`, text(e));
      // once more from what is done, once more from the beginning; never by itself at another quality
      if (++failed === 1) continue; await store.clear(id); if (failed === 2) { await keepPlan(src, plan); continue; }
      forget(src.timeline.template);
      // a smaller picture needs less memory and a lighter encoder: that is for them to say
      if (plan.size === 1080) { await keepPlan(src, { ...plan, ask: true }); onState({ step: "small" }); return; }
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
const rest = (ms: number, signal: AbortSignal) => new Promise<void>((r) => { const t = setTimeout(done, ms); function done() { clearTimeout(t); signal.removeEventListener("abort", done); r(); } signal.addEventListener("abort", done, { once: true }); });
/** ms for a small fixed sum, the best of five: a hot processor is slower at it, a busy shot is not */
function probe(): number { let best = 1e9, s = 0; for (let k = 0; k < 5; k++) { const t = performance.now(); for (let i = 0; i < 400_000; i++) s += Math.hypot(i * 0.37, s % 7); best = Math.min(best, performance.now() - t); } return s < 0 ? 0 : Math.max(0.1, best); }

async function drawAll(src: Source, plan: Plan, resumed: boolean, sound: Promise<Blob>, onState: (s: State) => void, signal: AbortSignal): Promise<void> {
  const away = awayClock();
  try { return await drawPieces(src, plan, resumed, sound, onState, signal, away.ms); } finally { away.stop(); }
}
async function drawPieces(src: Source, plan: Plan, resumed: boolean, sound: Promise<Blob>, onState: (s: State) => void, signal: AbortSignal, away: () => number): Promise<void> {
  const { drawnIn, drawPiece, join, ladderOf, lessOf, LostGraphics, PiecesDiffer, qualityOf, stillsOf } = await import("./draw"), ladder = ladderOf(src), quicker = quickRung(plan.work, ladder.drawn, ladder.worth);
  const lighter: Level | null = quicker === null ? null : { rung: quicker, size: Math.min(plan.size, qualityOf(src, quicker).px) as Size }, level: Level = plan.quick && lighter ? lighter : { rung: 0, size: plan.size }, { rung, size } = level;
  const share = lighter ? ladder.drawn[lighter.rung] / ladder.drawn[0] : 1, work = plan.work * (rung ? share : 1);
  const id = src.renderId, seconds = src.frames / src.fps, bitrate = bitrateFor(seconds, size, src.maxUploadMb);
  const list = pieces(src.frames, src.fps), key = (i: number) => `${id}/${src.print}/${rung}-${size}/${i}`;
  for (let again = false; ; again = true) {
    const parts: { blob: Blob; at: number[]; to: number }[] = [], stills: Blob[] = [], line = uplink(), heat: number[] = [probe()], rests: Rest[] = [];
    let done = 0, drawn = 0, lastTold = 0, offered = plan.quick;
    const t0 = performance.now(), away0 = away();
    // our copy at the size the pieces have so far
    const rest0 = () => { const f = parts.at(-1)?.to; return afterMs(f === undefined ? (bitrate / 8) * seconds * 0.6 : (parts.reduce((n, p) => n + p.blob.size, 0) / (f + 1)) * src.frames + 24_000 * seconds, line); };
    const film = async () => { const got = parts.slice(), track = await sound; if (!got.length) throw new Error("nothing is finished yet"); return join(got, track, src.fps, (got.at(-1)!.to + 1) / src.fps); };
    const rested = () => rests.reduce((n, r) => n + r.ms, 0);
    const report = (resting = 0) => {
      const per = drawn > src.fps ? (performance.now() - t0 - rested() - (away() - away0)) / drawn : (work * 1000) / src.fps, progress = done / src.frames, msLeft = per * (src.frames - done) + rest0();
      // the choice comes once the best quality takes long, and then stays (nothing goes away under a finger); both times count from now
      const whole = (rung ? per / share : per) * src.frames; offered ||= whole > LONG_MS;
      const ways = offered && lighter ? { now: rung ? "quick" as const : "full" as const, fullMs: rung ? whole + rest0() : msLeft, quickMs: rung ? msLeft : per * share * src.frames + rest0(), less: lessOf(src, lighter.rung, plan.size) } : null;
      onState({ step: "draw", progress, msLeft, size, resumed, ways, stills: stills.slice(), of: list.length * 2, done: parts.length ? (parts.at(-1)!.to + 1) / src.fps : 0, film, ...(resting ? { resting } : {}) });
      // our server hears from us now and then, so the reel's page on another device can show it
      if (Date.now() - lastTold > 10_000) { lastTold = Date.now(); void tell(id, { do: "progress", progress }, 1).catch(() => undefined); }
    };
    for (const [i, range] of list.entries()) {
      let blob = await store.get(key(i));
      if (blob) { done = range[1] + 1; report(); }
      for (let t = 0; !blob; t++) {
        try {
          let was = 0, k = 0;
          blob = await drawPiece(src, level, range, { bitrate, signal, onFrame: (n) => { done = range[0] + n; drawn += n - was; was = n; if (++k % 5 === 0) report(); } });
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
      stills.push(...(await stillsOf(blob))); report();
      signal.throwIfAborted();
      // a hot phone rests between two pieces and goes on at the same quality: it takes longer, the video is no worse
      if (range[1] + 1 >= src.frames || document.visibilityState === "hidden") continue;
      heat.push(probe()); const ms = restFor({ probe: heat, rests, drawing: performance.now() - t0 - rested() - (away() - away0) });
      if (ms) { report(ms); await rest(ms, signal); rests.push({ ms, at: heat.at(-1)! }); signal.throwIfAborted(); report(); }
    }
    // what it really took, for the figure on the button next time (a whole reel made in one go)
    if (!rung && drawn >= src.frames) rememberWork(src.timeline.template, (performance.now() - t0 - (away() - away0)) / 1000 / seconds);
    onState({ step: "sound", msLeft: rest0() });
    const track = await sound.catch((e: unknown) => { if (e instanceof Refused) throw e; return fetchSound(id, signal); }).catch((e: unknown) => { if (e instanceof Refused || signal.aborted) throw e; throw new NoSound(text(e)); });
    onState({ step: "join", msLeft: rest0() });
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
    onState({ step: "upload", progress: 0, msLeft: afterMs(file.size, uplink()) - 3000, file });
    try {
      const to = await tell<{ url?: string; headers?: Record<string, string>; done?: string }>(id, { do: "upload", bytes: file.size });
      if (to.done) { onState({ step: "ready", file, url: to.done }); return; }
      const t0 = performance.now(); let gone = 0;
      await send(to.url!, to.headers ?? {}, file, signal, (p) => {
        // (the first second says little about a line)
        const sec = (performance.now() - t0) / 1000, speed = sec > 1 && p > 0 ? (p * file.size) / sec : uplink(); gone = p; onState({ step: "upload", progress: p, msLeft: ((1 - p) * file.size * 1000) / speed, file });
      });
      if (gone > 0 && file.size > 200_000) rememberUplink(file.size / Math.max(0.05, (performance.now() - t0) / 1000));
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
