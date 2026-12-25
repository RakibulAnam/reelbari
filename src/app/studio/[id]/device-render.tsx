"use client";
import { Bell, BellRing, Check, Copy, Download, Loader2, Play, RotateCcw, Share2, Smartphone, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { Button, buttonVariants } from "@/components/ui/button";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { leftBn, leftEn, takesBn, takesEn } from "@/lib/render/device/plan";
import { arm, canNotify, notifies, notify, ring, setNotify } from "@/lib/render/device/finish";
import { make, type Source, type State, type Want, type Ways } from "@/lib/render/device/make";
import { lasting } from "@/lib/render/device/store";

/** Which render of a reel this browser was making: found again after a reload, whatever the server's list says. */
const noteKey = (projectId: string, version: number) => `reelbari.making.${projectId}.${version}`;
export const noted = (projectId: string, version: number): string | null => { try { return localStorage.getItem(noteKey(projectId, version)); } catch { return null; } };
export const note = (projectId: string, version: number, id: string | null) => { try { if (id) localStorage.setItem(noteKey(projectId, version), id); else localStorage.removeItem(noteKey(projectId, version)); } catch { /* private mode */ } };

const fileName = (title: string) => `${title.replace(/[\\/:*?"<>|\n]+/g, " ").trim().slice(0, 60) || "reel"}.mp4`;

/** Best quality is chosen and already being made; the quicker way is there for whoever would rather not wait. What is finished of either stays. */
function Choice({ ways, onChoose }: { ways: Ways; onChoose: (w: Want) => void }) {
  const { t } = useSay(), names = { smooth: t("নড়াচড়া কম মসৃণ", "less smooth"), crowd: t("ভিড়ে মানুষ আর খুঁটিনাটি কম", "fewer and plainer people in crowds"), shadow: t("ছায়া সাদামাটা", "simpler shadows"), effects: t("ধোঁয়া আর বৃষ্টি কম", "less smoke and rain"), sharp: t("কম ঝকঝকে (720p)", "less sharp (720p)") };
  const one = (w: "full" | "quick", head: string, ms: number, more: string) => (
    <label className={`flex cursor-pointer items-start gap-3 rounded-[14px] border-[3px] px-4 py-3 text-left has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-white ${ways.now === w ? "border-marigold bg-white text-ink" : "border-white/40"}`}>
      <input type="radio" name="quality" className="mt-1.5 h-4 w-4 shrink-0 accent-[#e5007e]" data-way={w} checked={ways.now === w} onChange={() => onChoose(w)} />
      <span><span className="block text-[17px] font-bold">{head}, {t(takesBn(ms), takesEn(ms))}</span><span className="block text-[15px]">{more}</span></span>
    </label>
  );
  return (
    <fieldset className="flex w-full flex-col gap-2.5">
      <legend className="sr-only">{t("ভিডিওর মান", "Video quality")}</legend>
      {one("full", t("সেরা মান", "Best quality"), ways.fullMs, t("পুরো মসৃণ, সব খুঁটিনাটি সহ", "Fully smooth, with every detail"))}
      {one("quick", t("তাড়াতাড়ি", "Quicker"), ways.quickMs, ways.less.map((l) => names[l]).join(", "))}
    </fieldset>
  );
}

/** pictures out of the finished part, each in its own place: the row fills as the video grows */
function Strip({ stills, of, wide }: { stills: readonly Blob[]; of: number; wide: boolean }) {
  const [urls, setUrls] = useState<string[]>([]), made = useRef(new Map<Blob, string>());
  useEffect(() => { setUrls(stills.map((b) => { let u = made.current.get(b); if (!u) made.current.set(b, (u = URL.createObjectURL(b))); return u; })); }, [stills]);
  useEffect(() => { const m = made.current; return () => { for (const u of m.values()) URL.revokeObjectURL(u); m.clear(); }; }, []);
  // rows of the same length, as many as the phone's width asks for
  const all = Math.max(of, urls.length), cols = Math.ceil(all / Math.ceil(all / (wide ? 4 : 7)));
  return (
    <div className="grid w-full justify-center gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, ${wide ? 71 : 45}px))` }} aria-hidden data-stills={urls.length}>
      {Array.from({ length: all }, (_, i) => <span key={i} className={`${wide ? "aspect-video" : "aspect-[9/16]"} overflow-hidden rounded-[8px] bg-white/10`}>{urls[i] ? /* eslint-disable-next-line @next/next/no-img-element */ <img src={urls[i]} alt="" className="h-full w-full object-cover" /> : null}</span>)}
    </div>
  );
}

/**
 * Makes the video on this device and shows how it goes, in the place of the preview (which would take the graphics
 * chip and memory the work needs). Closing the page loses nothing: what is done stays on the device and the work goes
 * on when the page is opened again.
 */
export function DeviceRender({ renderId, title, wide, told720, canAskServer, onServer, onClose, onRefunded }: {
  renderId: string; title: string; wide: boolean; /** the reel page has said that this device makes 720p */ told720: boolean; /** our own render machines are switched on */ canAskServer: boolean;
  onServer: () => void; onClose: () => void; onRefunded: () => void;
}) {
  const { t, n, err } = useSay();
  const [state, setState] = useState<State | { step: "load" } | { step: "gone"; message: string }>({ step: "load" });
  // which try this is, and what they tapped for it: another quality is only ever theirs to choose
  const [run, setRun] = useState<{ n: number; want?: Want }>({ n: 0 }), said = useRef(told720);
  useEffect(() => { said.current = told720; }, [told720]);
  const [trial, setTrial] = useState(false);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);
  const headline = useRef<HTMLParagraphElement>(null);
  // the notification: only a tap on its button ever asks the browser
  const [tells, setTells] = useState<"none" | "off" | "on" | "refused">("none");
  // whether what is done outlives a reload (a private window may keep nothing)
  const [lasts, setLasts] = useState(true);
  useEffect(() => { setTells(notifies() ? "on" : canNotify() ? "off" : "none"); void lasting().then(setLasts, () => setLasts(false)); }, []);
  // the finished part, to be watched while the rest is made: it is a film already, so nothing is drawn for it
  const [film, setFilm] = useState<{ url: string; sec: number } | null>(null), [opening, setOpening] = useState(false);
  useEffect(() => () => { if (film) URL.revokeObjectURL(film.url); }, [film]);
  async function watch() {
    if (state.step !== "draw") return; const { done } = state; setOpening(true);
    try { setFilm({ url: URL.createObjectURL(await state.film()), sec: Math.round(done) }); } catch { /* the sound is not here yet: the button stays */ } finally { setOpening(false); }
  }
  // the button that was pressed is gone: the keyboard goes on from here
  useEffect(() => { if (!document.activeElement || document.activeElement === document.body) headline.current?.focus({ preventScroll: true }); }, []);

  useEffect(() => {
    const ctl = new AbortController();
    stop.current = ctl;
    setState({ step: "load" });
    void (async () => {
      try {
        const res = await fetch(`/api/render/${renderId}/source`, { cache: "no-store", signal: ctl.signal });
        const src = (await res.json()) as Source & { status: string; error?: string };
        if (!res.ok) { setState({ step: "gone", message: src.error ?? "Not found" }); return; }
        setTrial(src.trial);
        await make(src, (s) => { if (!ctl.signal.aborted || s.step === "stopped") setState(s); }, ctl.signal, { want: run.want, told: said.current });
      } catch (e) {
        if (!ctl.signal.aborted) setState({ step: "failed", message: e instanceof Error ? e.message : String(e), outcome: "retry" });
      }
    })();
    return () => ctl.abort();
  }, [renderId, run]);

  const working = ["load", "test", "draw", "sound", "join", "upload"].includes(state.step);
  // the screen stays on, and leaving asks first
  useEffect(() => {
    if (!working) return;
    let lock: WakeLockSentinel | null = null, over = false;
    const hold = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => { if (over) void l.release(); else lock = l; }).catch(() => undefined); };
    const seen = () => { if (document.visibilityState === "visible") hold(); };
    const leave = (e: BeforeUnloadEvent) => e.preventDefault();
    hold();
    document.addEventListener("visibilitychange", seen);
    window.addEventListener("beforeunload", leave);
    return () => { over = true; void lock?.release().catch(() => undefined); document.removeEventListener("visibilitychange", seen); window.removeEventListener("beforeunload", leave); };
  }, [working]);

  const file = state.step === "ready" || state.step === "upload" ? state.file : null;
  useEffect(() => {
    if (!file) { setUrl(null); return; }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  // done: the page's name says it, a soft sound if they began it here with a tap, and a notification if they asked for one
  const ready = state.step === "ready", told = useRef(false);
  useEffect(() => {
    if (!ready) return; const was = document.title, say = t("✓ ভিডিও তৈরি", "✓ Video ready"); document.title = `${say} · ${title}`;
    if (!told.current) { told.current = true; ring(); void notify(t("আপনার ভিডিও তৈরি", "Your video is ready"), title); }
    return () => { document.title = was; };
  }, [ready, title, t]);
  const refunded = state.step === "failed" && state.outcome === "refunded";
  useEffect(() => { if (refunded) onRefunded(); }, [refunded, onRefunded]);

  // the drawing code itself did not arrive (we put out a new version while this page was open): only a fresh page has
  // the new one, and the work goes on there by itself
  const stale = state.step === "failed" && /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module/i.test(state.message);
  const again = useCallback(() => { arm(); if (stale) location.reload(); else { told.current = false; setRun((r) => ({ n: r.n + 1 })); } }, [stale]);
  const choose = (want: Want) => { arm(); told.current = false; setRun((r) => ({ n: r.n + 1, want })); };
  async function share() {
    if (!file) return;
    const f = new File([file], fileName(title), { type: "video/mp4" });
    try { await navigator.share({ files: [f], title }); } catch { /* closed without choosing */ }
  }
  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([], "a.mp4", { type: "video/mp4" })] });
  async function copy() { try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the address bar has it */ } }

  // read aloud: each new step, and every quarter of the way, not every percent
  const quarter = state.step === "draw" ? Math.floor(state.progress * 4) * 25 : 0;
  const live = (text: string) => <p className="sr-only" role="status" key="live">{text}</p>;

  if (state.step === "ready" && url) return (
    <>
    {live(t("আপনার ভিডিও তৈরি। এখনই ডিভাইসে সেভ করে রাখুন।", "Your video is ready. Save it to your device now."))}
    <div className="flex flex-col items-center gap-4 text-white" data-device="ready">
      <video src={url} controls playsInline className="max-h-[64vh] rounded-2xl bg-black" />
      <p className="text-center text-[18px] font-bold">{t("আপনার ভিডিও তৈরি। এখনই ডিভাইসে সেভ করে রাখুন।", "Your video is ready. Save it to your device now.")}</p>
      <div className="flex w-full max-w-[18rem] flex-col gap-3 sm:w-auto sm:max-w-none sm:flex-row sm:justify-center">
        <a href={url} download={fileName(title)} className={buttonVariants({ size: "lg" })}><Download className="h-4 w-4" /> {t("সেভ করুন", "Save it")}</a>
        {canShare ? <Button size="lg" variant="secondary" onClick={() => void share()}><Share2 className="h-4 w-4" /> {t("শেয়ার করুন", "Share")}</Button> : null}
        <Button size="lg" variant="secondary" onClick={onClose}><X className="h-4 w-4" /> {t("বন্ধ করুন", "Close")}</Button>
      </div>
      {state.copyFailed ? (
        <div className="flex max-w-[34rem] flex-col items-center gap-2 text-center text-[15px]">
          <p>{t("আমাদের সার্ভারে কপি রাখা যায়নি, তাই ভিডিওটি শুধু এই ডিভাইসে আছে। আগে সেভ করুন।", "We could not keep a copy, so the video is only on this device. Save it first.")}</p>
          <Button size="sm" variant="secondary" onClick={again}><RotateCcw className="h-4 w-4" /> {t("কপি আবার পাঠান", "Send the copy again")}</Button>
        </div>
      ) : <p className="max-w-[34rem] text-center text-[15px]">{t(`আমাদের কাছে একটা কপি ${n(VIDEO_KEEP_HOURS)} ঘণ্টা থাকবে, তারপর মুছে যাবে।`, `We keep a copy for ${VIDEO_KEEP_HOURS} hours, then it is deleted.`)}</p>}
    </div>
    </>
  );

  const progress = state.step === "draw" || state.step === "test" || state.step === "upload" ? state.progress : state.step === "sound" || state.step === "join" ? 1 : null;
  const [head, line] = ((): [string, string] => {
    switch (state.step) {
      case "load": return [t("রিল আনা হচ্ছে", "Getting the reel"), ""];
      case "test": return [t("আপনার ডিভাইস পরীক্ষা হচ্ছে", "Checking your device"), t("এক সেকেন্ডের ভিডিও বানিয়ে দেখা হচ্ছে কত সময় লাগবে।", "Making one second of video to see how long it will take.")];
      case "draw": return [t(`ভিডিও তৈরি হচ্ছে: ${n(Math.floor(state.progress * 100))}%`, `Making the video: ${Math.floor(state.progress * 100)}%`), state.resting ? t(`ফোন গরম হয়ে গেছে। ${n(Math.round(state.resting / 1000))} সেকেন্ড ঠান্ডা হয়ে নিজে থেকেই আবার চলবে, মান একই থাকবে।`, `The phone is hot. It rests for ${Math.round(state.resting / 1000)} seconds, then goes on by itself at the same quality.`) : `${t(leftBn(state.msLeft), leftEn(state.msLeft))}${state.size === 720 && state.ways?.now !== "quick" ? t(" (720p, এই ডিভাইসে 1080p হয় না)", " (720p: this device cannot make 1080p)") : ""}`];
      case "sound": return [t("শব্দ যোগ হচ্ছে", "Adding the sound"), t("কণ্ঠ, শব্দ আর মিউজিক এক করা হচ্ছে।", "Mixing the voices, sounds and music.") + " " + t(leftBn(state.msLeft), leftEn(state.msLeft)) + t("।", ".")];
      case "join": return [t("ভিডিও জোড়া হচ্ছে", "Joining the video"), t(leftBn(state.msLeft), leftEn(state.msLeft))];
      case "upload": return [t(`কপি রাখা হচ্ছে: ${n(Math.floor(state.progress * 100))}%`, `Keeping a copy: ${Math.floor(state.progress * 100)}%`), t("ভিডিও তৈরি হয়ে গেছে। চাইলে এখনই সেভ করতে পারেন।", "The video is made. You can save it now.") + " " + t(leftBn(state.msLeft), leftEn(state.msLeft)) + t("।", ".")];
      case "small": return [t("এই ডিভাইসে 1080p ভিডিও বানানো যাচ্ছে না", "This device cannot make the video in 1080p"), t("এখানে 720p-তে বানানো যায়, একটু কম ঝকঝকে, বাকি সব একই। পুরো 1080p চাইলে অন্য ফোন বা কম্পিউটারে খুলুন।", "It can be made here in 720p: a little less sharp, everything else the same. For full 1080p open the reel on another phone or computer.")];
      case "cannot": return [t("এই ডিভাইসে ভিডিও বানানো যাচ্ছে না", "This device cannot make the video"), state.why === "slow" ? t("ডিভাইসটি এই কাজের জন্য ধীর। অন্য অ্যাপ বন্ধ করে আবার দেখুন, অথবা অন্য ফোন বা কম্পিউটারে খুলুন।", "It is too slow for this. Close other apps and try again, or open the reel on another phone or computer.") : t("এই ব্রাউজার ভিডিও বানাতে পারে না। নতুন Chrome-এ খুলুন, অথবা অন্য ফোন বা কম্পিউটারে।", "This browser cannot make videos. Open the reel in an up-to-date Chrome, or on another phone or computer.")];
      case "elsewhere": return [t("অন্য ট্যাবে কাজ চলছে", "Another tab is making it"), t("এই রিল আরেকটি ট্যাবে তৈরি হচ্ছে। সেই ট্যাব খোলা রাখুন।", "This reel is being made in another tab. Keep that tab open.")];
      case "stopped": return [t("থামানো আছে", "Paused"), t("যতটুকু হয়েছে তা এই ডিভাইসে রাখা আছে।", "What is done so far is kept on this device.")];
      case "gone": return [t("ভিডিও বানানো যাচ্ছে না", "The video cannot be made"), err(state.message)];
      case "failed": return state.outcome === "refunded" ? [t("আপনার ক্রেডিট ফেরত দেওয়া হয়েছে", "Your credit was returned"), t("এই রিলের ভিডিও বানানো যায়নি। স্ক্রিপ্ট আপনার কাছে আছে।", "The video of this reel could not be made. You still have the script.")]
        : state.outcome === "held" ? [t("ভিডিও বানানো যায়নি", "The video could not be made"), trial ? t("এই ডিভাইসে হচ্ছে না। আপনার ফ্রি রিলটি জমা আছে, অন্য ফোন বা কম্পিউটারে খুলে বানাতে পারবেন।", "It does not work on this device. Your free reel is kept: open it on another phone or computer.") : t("ক্রেডিট নিজে থেকে ফেরত দেওয়া যায়নি। রিলটি জমা আছে, অন্য ডিভাইসে বানাতে নতুন ক্রেডিট লাগবে না।", "The credit could not be returned automatically. The reel is kept, and making it on another device takes no new credit.")]
        : [t("কাজ থেমে গেছে", "The work stopped"), t("ইন্টারনেট দেখে আবার চেষ্টা করুন। যতটুকু হয়েছে সেখান থেকে চলবে। নতুন ক্রেডিট লাগবে না।", "Check the internet and try again. It goes on from where it was and takes no new credit.")];
      default: return ["", ""];
    }
  })();
  const stuck = state.step === "small" || state.step === "cannot" || (state.step === "failed" && state.outcome !== "refunded");

  const aloud = state.step === "draw" ? `${t("ভিডিও তৈরি হচ্ছে", "Making the video")}${quarter ? `: ${n(quarter)}%` : ""}` : state.step === "upload" ? t("কপি রাখা হচ্ছে। ভিডিও এখনই সেভ করা যায়।", "Keeping a copy. The video can be saved now.") : state.step === "test" ? head : `${head}. ${line}`;
  const canWatch = state.step === "draw" && state.done > 0 && (!film || state.done - film.sec >= 1);
  return (
    <>
    {live(aloud)}
    <div className="mx-auto flex min-h-[420px] max-w-[34rem] flex-col items-center justify-center gap-5 px-2 py-8 text-center text-white" data-device={state.step}>
      {working ? <Loader2 className="h-9 w-9 animate-spin text-marigold motion-reduce:animate-none" aria-hidden /> : <Smartphone className="h-9 w-9 text-marigold" aria-hidden />}
      <div>
        <p ref={headline} tabIndex={-1} className="text-[22px] font-bold leading-snug outline-none">{head}</p>
        {line ? <p className="mt-2 text-[16px] opacity-90">{line}</p> : null}
      </div>
      {progress !== null ? (
        <div className="h-4 w-full overflow-hidden rounded-full border-[3px] border-ink bg-white" role="progressbar" aria-label={state.step === "test" ? t("ডিভাইস পরীক্ষা", "Device check") : state.step === "upload" ? t("কপি রাখা", "Keeping a copy") : t("ভিডিও তৈরি", "Making the video")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <div className="h-full bg-marigold transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
        </div>
      ) : null}
      {state.step === "draw" && state.ways ? <Choice ways={state.ways} onChoose={choose} /> : null}
      {state.step === "draw" && !film ? <Strip stills={state.stills} of={state.of} wide={wide} /> : null}
      {film && state.step === "draw" ? <video key={film.url} src={film.url} controls autoPlay playsInline aria-label={t(`ভিডিওর প্রথম ${n(film.sec)} সেকেন্ড`, `The first ${film.sec} seconds of the video`)} className="max-h-[46vh] rounded-2xl bg-black" /> : null}
      {canWatch ? <Button variant="secondary" size="sm" data-watch disabled={opening} onClick={() => void watch()}><Play className="h-4 w-4" aria-hidden /> {opening ? t("সাউন্ড যোগ হচ্ছে…", "Adding the sound…") : t(`প্রথম ${n(Math.round(state.done))} সেকেন্ড দেখুন`, `Watch the first ${Math.round(state.done)} seconds`)}</Button> : null}
      {working && state.step !== "upload" ? (
        <p className="rounded-[14px] bg-marigold px-4 py-2 text-[16px] font-bold text-ink">
          {t("এই পাতা খোলা রাখুন। স্ক্রিন লক করলে বা অন্য অ্যাপে গেলে কাজ থেমে থাকতে পারে, ফিরে এলে নিজে থেকেই চলে।", "Keep this page open. If you lock the screen or go to another app, the work may wait. It goes on by itself when you come back.")}
          {lasts ? null : ` ${t("এই উইন্ডো কিছু জমা রাখে না (হয়তো প্রাইভেট উইন্ডো): পাতা রিলোড বা বন্ধ করলে আবার শুরু থেকে বানাতে হবে।", "This window keeps nothing (it may be a private one): if you reload or close the page, the video starts again from the beginning.")}`}
        </p>
      ) : null}
      {working && tells !== "none" ? (
        <Button size="sm" variant="secondary" data-tell={tells} aria-pressed={tells === "on"} onClick={() => void setNotify(tells !== "on").then((on) => setTells((was) => (on ? "on" : was === "on" ? "off" : "refused")))}>
          {tells === "on" ? <BellRing className="h-4 w-4" aria-hidden /> : <Bell className="h-4 w-4" aria-hidden />} {t("শেষ হলে নোটিফিকেশন দিন", "Notify me when it is done")}{tells === "on" ? t(": চালু", ": on") : ""}
        </Button>
      ) : null}
      {working && tells === "refused" ? <p role="status" className="text-[15px] opacity-90">{t("ব্রাউজার নোটিফিকেশনের অনুমতি দেয়নি। ভিডিও শেষ হলে এই পাতাতেই দেখতে পাবেন।", "The browser did not allow notifications. You will see it on this page when the video is done.")}</p> : null}
      <div className="flex flex-wrap justify-center gap-3">
        {state.step === "upload" && url ? <a href={url} download={fileName(title)} className={buttonVariants({ size: "lg" })}><Download className="h-4 w-4" /> {t("সেভ করুন", "Save it")}</a> : null}
        {state.step === "draw" ? <Button variant="secondary" onClick={() => stop.current?.abort()}>{t("থামান", "Pause")}</Button> : null}
        {state.step === "stopped" ? <Button onClick={again}><RotateCcw className="h-4 w-4" /> {t("চালিয়ে যান", "Go on")}</Button> : null}
        {state.step === "small" ? <Button data-small onClick={() => choose("small")}>{t("720p-তে বানান", "Make it in 720p")}</Button> : null}
        {(stuck && state.step !== "small") || state.step === "elsewhere" ? <Button onClick={again}><RotateCcw className="h-4 w-4" /> {t("আবার চেষ্টা করুন", "Try again")}</Button> : null}
        {stuck ? <Button variant="secondary" onClick={() => void copy()}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? t("লিংক কপি হয়েছে", "Link copied") : t("অন্য ডিভাইসের জন্য লিংক", "Link for another device")}</Button> : null}
        {stuck && canAskServer ? <Button variant="secondary" onClick={onServer}>{t("আমাদের সার্ভারে বানান", "Make it on our server")}</Button> : null}
        {!working ? <Button variant="secondary" onClick={onClose}><X className="h-4 w-4" /> {t("প্রিভিউ দেখুন", "Back to the preview")}</Button> : null}
      </div>
      {stuck ? (
        <p className="text-[15px] opacity-90">
          {t("অন্য ফোন বা কম্পিউটারে একই অ্যাকাউন্টে ঢুকে লিংকটি খুলুন। রিল জমা আছে, আবার ক্রেডিট কাটবে না।", "Sign in to the same account on another phone or computer and open the link. The reel is kept and takes no new credit.")}
          {!trial && !canAskServer && !(state.step === "failed" && state.outcome === "held") ? t(" তিনবার চেষ্টা করেও ভিডিও না হলে ক্রেডিট ফেরত আসবে (৩০ দিনে সর্বোচ্চ ২ বার)।", " If it still fails after three tries, the credit comes back (at most twice in 30 days).") : null}
        </p>
      ) : null}
    </div>
    </>
  );
}
