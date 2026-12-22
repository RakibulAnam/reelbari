"use client";
import { Check, Copy, Download, Loader2, RotateCcw, Share2, Smartphone, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { bn, leftBn } from "@/lib/render/device/plan";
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
        if (!res.ok) { setState({ step: "gone", message: src.error ?? "রিলটি পাওয়া যায়নি।" }); return; }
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

  const again = useCallback(() => setRun((n) => n + 1), []);
  async function share() {
    if (!file) return;
    const f = new File([file], fileName(title), { type: "video/mp4" });
    try { await navigator.share({ files: [f], title }); } catch { /* closed without choosing */ }
  }
  const canShare = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [new File([], "a.mp4", { type: "video/mp4" })] });
  async function copy() { try { await navigator.clipboard.writeText(location.href); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* the address bar has it */ } }

  if (state.step === "ready" && url) return (
    <div lang="bn" className="flex flex-col items-center gap-4 text-white" data-device="ready">
      <video src={url} controls playsInline className="max-h-[64vh] rounded-2xl bg-black" />
      <p className="text-center text-[18px] font-bold">আপনার ভিডিও তৈরি। এখনই ডিভাইসে সেভ করে রাখুন।</p>
      <div className="flex flex-wrap justify-center gap-3">
        <a href={url} download={fileName(title)} className={buttonVariants({ size: "lg" })}><Download className="h-4 w-4" /> সেভ করুন</a>
        {canShare ? <Button size="lg" variant="secondary" onClick={() => void share()}><Share2 className="h-4 w-4" /> শেয়ার করুন</Button> : null}
        <Button size="lg" variant="secondary" onClick={onClose}><X className="h-4 w-4" /> বন্ধ করুন</Button>
      </div>
      {state.copyFailed ? (
        <div className="flex max-w-[34rem] flex-col items-center gap-2 text-center text-[15px]">
          <p>আমাদের সার্ভারে কপি রাখা যায়নি, তাই ভিডিওটি শুধু এই ডিভাইসে আছে। আগে সেভ করুন।</p>
          <Button size="sm" variant="secondary" onClick={again}><RotateCcw className="h-4 w-4" /> কপি আবার পাঠান</Button>
        </div>
      ) : <p className="max-w-[34rem] text-center text-[15px]">আমাদের কাছে একটি কপি {bn(VIDEO_KEEP_HOURS)} ঘণ্টা থাকবে, তারপর মুছে যাবে।</p>}
    </div>
  );

  const progress = state.step === "draw" ? state.progress : state.step === "upload" ? state.progress : state.step === "sound" || state.step === "join" ? 1 : null;
  const [head, line] = ((): [string, string] => {
    switch (state.step) {
      case "load": return ["রিল আনা হচ্ছে", ""];
      case "test": return ["আপনার ডিভাইস পরীক্ষা হচ্ছে", "এক সেকেন্ডের ভিডিও বানিয়ে দেখা হচ্ছে কোন মানে ভালো হবে।"];
      case "draw": return [`ভিডিও তৈরি হচ্ছে: ${bn(Math.floor(state.progress * 100))}%`, state.msLeft === null ? (state.resumed ? "যেখানে থেমেছিল সেখান থেকে চলছে।" : "") : leftBn(state.msLeft)];
      case "sound": return ["শব্দ যোগ হচ্ছে", "কণ্ঠ, শব্দ আর মিউজিক এক করা হচ্ছে।"];
      case "join": return ["ভিডিও জোড়া হচ্ছে", "আর কয়েক সেকেন্ড।"];
      case "upload": return [`কপি রাখা হচ্ছে: ${bn(Math.floor(state.progress * 100))}%`, "ভিডিও তৈরি হয়ে গেছে। চাইলে এখনই সেভ করতে পারেন।"];
      case "cannot": return ["এই ডিভাইসে ভিডিও বানানো যাচ্ছে না", state.why === "slow" ? "ডিভাইসটি এই কাজের জন্য ধীর। অন্য অ্যাপ বন্ধ করে আবার দেখুন, অথবা অন্য ফোন বা কম্পিউটারে খুলুন।" : "এই ব্রাউজার ভিডিও বানাতে পারে না। নতুন Chrome-এ খুলুন, অথবা অন্য ফোন বা কম্পিউটারে।"];
      case "elsewhere": return ["অন্য ট্যাবে কাজ চলছে", "এই রিল আরেকটি ট্যাবে তৈরি হচ্ছে। সেই ট্যাব খোলা রাখুন।"];
      case "stopped": return ["থামানো আছে", "যতটুকু হয়েছে তা এই ডিভাইসে রাখা আছে।"];
      case "gone": return ["ভিডিও বানানো যাচ্ছে না", state.message];
      case "failed": return state.outcome === "refunded" ? ["আপনার ক্রেডিট ফেরত দেওয়া হয়েছে", "এই রিলের ভিডিও বানানো যায়নি। স্ক্রিপ্ট আপনার কাছে আছে।"]
        : state.outcome === "held" ? ["ভিডিও বানানো যায়নি", trial ? "এই ডিভাইসে হচ্ছে না। আপনার ফ্রি রিলটি জমা আছে, অন্য ফোন বা কম্পিউটারে খুলে বানাতে পারবেন।" : "ক্রেডিট নিজে থেকে ফেরত দেওয়া যায়নি। রিলটি জমা আছে, অন্য ডিভাইসে বানাতে নতুন ক্রেডিট লাগবে না।"]
        : ["কাজ থেমে গেছে", "ইন্টারনেট দেখে আবার চেষ্টা করুন। যতটুকু হয়েছে সেখান থেকে চলবে। নতুন ক্রেডিট লাগবে না।"];
      default: return ["", ""];
    }
  })();
  const stuck = state.step === "cannot" || (state.step === "failed" && state.outcome !== "refunded");

  return (
    <div lang="bn" className="mx-auto flex min-h-[420px] max-w-[34rem] flex-col items-center justify-center gap-5 px-2 py-8 text-center text-white" data-device={state.step} role="status" aria-live="polite">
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
          এই পাতা খোলা রাখুন। {hidden ? "অন্য অ্যাপে গেলে কাজ ধীর হয় বা থেমে যায়।" : "ভিডিও আপনার ডিভাইসেই তৈরি হচ্ছে।"}
        </p>
      ) : null}
      <div className="flex flex-wrap justify-center gap-3">
        {state.step === "upload" && url ? <a href={url} download={fileName(title)} className={buttonVariants({ size: "lg" })}><Download className="h-4 w-4" /> সেভ করুন</a> : null}
        {state.step === "draw" ? <Button variant="secondary" onClick={() => stop.current?.abort()}>থামান</Button> : null}
        {state.step === "stopped" ? <Button onClick={again}><RotateCcw className="h-4 w-4" /> চালিয়ে যান</Button> : null}
        {stuck || state.step === "elsewhere" ? <Button onClick={again}><RotateCcw className="h-4 w-4" /> আবার চেষ্টা করুন</Button> : null}
        {stuck ? <Button variant="secondary" onClick={() => void copy()}>{copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copied ? "লিংক কপি হয়েছে" : "অন্য ডিভাইসের জন্য লিংক"}</Button> : null}
        {stuck && canAskServer ? <Button variant="secondary" onClick={onServer}>আমাদের সার্ভারে বানান</Button> : null}
        {!working ? <Button variant="secondary" onClick={onClose}><X className="h-4 w-4" /> প্রিভিউ দেখুন</Button> : null}
      </div>
      {stuck ? (
        <p className="text-[15px] opacity-90">
          অন্য ফোন বা কম্পিউটারে একই অ্যাকাউন্টে ঢুকে লিংকটি খুলুন। রিল জমা আছে, আবার ক্রেডিট কাটবে না।
          {!trial && !canAskServer && !(state.step === "failed" && state.outcome === "held") ? " তিনবার চেষ্টা করেও ভিডিও না হলে ক্রেডিট ফেরত আসবে (৩০ দিনে সর্বোচ্চ ২ বার)।" : null}
        </p>
      ) : null}
    </div>
  );
}
