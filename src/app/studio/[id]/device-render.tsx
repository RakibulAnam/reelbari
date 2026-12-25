"use client";
import { Check, Copy, Download, Loader2, RotateCcw, Share2, Smartphone, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { Button, buttonVariants } from "@/components/ui/button";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { leftBn, leftEn } from "@/lib/render/device/plan";
import { make, type Source, type State } from "@/lib/render/device/make";

/** Which render of a reel this browser was making: found again after a reload, whatever the server's list says. */
const noteKey = (projectId: string, version: number) => `reelbari.making.${projectId}.${version}`;
export const noted = (projectId: string, version: number): string | null => { try { return localStorage.getItem(noteKey(projectId, version)); } catch { return null; } };
export const note = (projectId: string, version: number, id: string | null) => { try { if (id) localStorage.setItem(noteKey(projectId, version), id); else localStorage.removeItem(noteKey(projectId, version)); } catch { /* private mode */ } };

const fileName = (title: string) => `${title.replace(/[\\/:*?"<>|\n]+/g, " ").trim().slice(0, 60) || "reel"}.mp4`;

/**
 * Makes the video on this device and shows how it goes, in the place of the preview (which would take the graphics
 * chip and memory the work needs). Closing the page loses nothing: what is done stays on the device and the work goes
 * on when the page is opened again.
 */
export function DeviceRender({ renderId, title, canAskServer, onServer, onClose, onRefunded }: {
  renderId: string; title: string; /** our own render machines are switched on */ canAskServer: boolean;
  onServer: () => void; onClose: () => void; onRefunded: () => void;
}) {
  const { t, n, err } = useSay();
  const [state, setState] = useState<State | { step: "load" } | { step: "gone"; message: string }>({ step: "load" });
  const [run, setRun] = useState(0);
  const [hidden, setHidden] = useState(false);
  const [trial, setTrial] = useState(false);
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const stop = useRef<AbortController | null>(null);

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
        await make(src, (s) => { if (!ctl.signal.aborted || s.step === "stopped") setState(s); }, ctl.signal);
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
    const seen = () => { if (document.visibilityState === "hidden") setHidden(true); else hold(); };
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
  const refunded = state.step === "failed" && state.outcome === "refunded";
  useEffect(() => { if (refunded) onRefunded(); }, [refunded, onRefunded]);

  // the drawing code itself did not arrive (we put out a new version while this page was open): only a fresh page has
  // the new one, and the work goes on there by itself
  const stale = state.step === "failed" && /ChunkLoadError|Loading (CSS )?chunk|dynamically imported module/i.test(state.message);
  const again = useCallback(() => { if (stale) location.reload(); else setRun((n) => n + 1); }, [stale]);
  async function share() {
    if (!file) return;
    const f = new File([file], fileName(title), { type: "video/mp4" });
    try { await navigator.share({ files: [f], title }); } catch { /* closed without choosing */ }
  }
  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([], "a.mp4", { type: "video/mp4" })] });
  async function copy() { try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the address bar has it */ } }

  if (state.step === "ready" && url) return (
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
  );

  const progress = state.step === "draw" ? state.progress : state.step === "upload" ? state.progress : state.step === "sound" || state.step === "join" ? 1 : null;
  const [head, line] = ((): [string, string] => {
    switch (state.step) {
      case "load": return [t("রিল আনা হচ্ছে", "Getting the reel"), ""];
      case "test": return [t("আপনার ডিভাইস পরীক্ষা হচ্ছে", "Checking your device"), t("এক সেকেন্ডের ভিডিও বানিয়ে দেখা হচ্ছে কোন মানে ভালো হবে। ধীর ফোনে এক-দুই মিনিট লাগতে পারে।", "Making one second of video to see which quality suits it. On a slow phone this can take a minute or two.")];
      case "draw": return [t(`ভিডিও তৈরি হচ্ছে: ${n(Math.floor(state.progress * 100))}%`, `Making the video: ${Math.floor(state.progress * 100)}%`), state.resting ? t("ফোন গরম হয়ে গেছে, ২০ সেকেন্ড ঠান্ডা হয়ে নিজে থেকেই আবার চলবে।", "The phone is hot. It rests for 20 seconds, then goes on by itself.") : state.msLeft === null ? (state.resumed ? t("যেখানে থেমেছিল সেখান থেকে চলছে।", "Going on from where it stopped.") : "") : t(leftBn(state.msLeft), leftEn(state.msLeft))];
      case "sound": return [t("শব্দ যোগ হচ্ছে", "Adding the sound"), t("কণ্ঠ, শব্দ আর মিউজিক এক করা হচ্ছে।", "Mixing the voices, sounds and music.")];
      case "join": return [t("ভিডিও জোড়া হচ্ছে", "Joining the video"), t("আর কয়েক সেকেন্ড।", "A few more seconds.")];
      case "upload": return [t(`কপি রাখা হচ্ছে: ${n(Math.floor(state.progress * 100))}%`, `Keeping a copy: ${Math.floor(state.progress * 100)}%`), t("ভিডিও তৈরি হয়ে গেছে। চাইলে এখনই সেভ করতে পারেন।", "The video is made. You can save it now.")];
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
  const stuck = state.step === "cannot" || (state.step === "failed" && state.outcome !== "refunded");

  return (
    <div className="mx-auto flex min-h-[420px] max-w-[34rem] flex-col items-center justify-center gap-5 px-2 py-8 text-center text-white" data-device={state.step} role="status" aria-live="polite">
      {working ? <Loader2 className="h-9 w-9 animate-spin text-marigold" /> : <Smartphone className="h-9 w-9 text-marigold" />}
      <div>
        <p className="text-[22px] font-bold leading-snug">{head}</p>
        {line ? <p className="mt-2 text-[16px] opacity-90">{line}</p> : null}
      </div>
      {progress !== null ? (
        <div className="h-4 w-full overflow-hidden rounded-full border-[3px] border-ink bg-white" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
          <div className="h-full bg-marigold transition-[width] duration-300" style={{ width: `${progress * 100}%` }} />
        </div>
      ) : null}
      {working && state.step !== "upload" ? (
        <p className="rounded-[14px] bg-marigold px-4 py-2 text-[16px] font-bold text-ink">
          {t("এই পাতা খোলা রাখুন।", "Keep this page open.")} {hidden ? t("অন্য অ্যাপে গেলে বা স্ক্রিন লক হলে কাজ থেমে থাকে, ফিরে এলে নিজে থেকেই চলে।", "In another app or with the screen locked the work waits. It goes on by itself when you come back.") : t("ভিডিও আপনার ডিভাইসেই তৈরি হচ্ছে।", "The video is being made on your device.")}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3">
        {state.step === "upload" && url ? <a href={url} download={fileName(title)} className={buttonVariants({ size: "lg" })}><Download className="h-4 w-4" /> {t("সেভ করুন", "Save it")}</a> : null}
        {state.step === "draw" ? <Button variant="secondary" onClick={() => stop.current?.abort()}>{t("থামান", "Pause")}</Button> : null}
        {state.step === "stopped" ? <Button onClick={again}><RotateCcw className="h-4 w-4" /> {t("চালিয়ে যান", "Go on")}</Button> : null}
        {stuck || state.step === "elsewhere" ? <Button onClick={again}><RotateCcw className="h-4 w-4" /> {t("আবার চেষ্টা করুন", "Try again")}</Button> : null}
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
  );
}
