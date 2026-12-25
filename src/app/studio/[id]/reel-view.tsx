"use client";
import { Download, Loader2, Mic, Plus, RotateCcw } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RenderStatus, type RenderInfo } from "@/app/dashboard/render-status";
import { useSay } from "@/components/lang";
import { ScriptScenes } from "@/components/studio/script-scenes";
import { Steps } from "@/components/studio/steps";
import { Button, buttonVariants } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import type { PlanId } from "@/lib/plans";
import type { VersionsView } from "@/lib/versions";
import { cn } from "@/lib/utils";
import type { SceneTimeline } from "@/remotion/schema";
import { sayTime } from "@/lib/ui/lang";
import { styleName } from "@/lib/ui/styles";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import type { JobView } from "@/lib/jobs/view";
import { arm } from "@/lib/render/device/finish";
import { rangeOf, takesBn, takesEn, takesMs } from "@/lib/render/device/plan";
import { only720, uplink, workOn } from "@/lib/render/device/remember";
import { lasting } from "@/lib/render/device/store";
import { DeviceRender, note, noted } from "./device-render";
import { JobSteps, pollJob } from "./making";
import { computeTimelineMeta, trialCapSec } from "@/remotion/utils";

const VideoPreview = dynamic(() => import("@/components/video-preview").then((m) => m.VideoPreview), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-[9/16] max-h-[72vh] animate-pulse rounded-2xl bg-white/10" />,
});

/** "make it again" from the press until our server has answered */
const ASKED: JobView = { kind: "again", status: "queued", step: "", progress: 0, error: null, refunded: false, until: null, feedback: null };
type Account = { plan: PlanId; credits: number; trialAvailable: boolean };

/** The finished reel: watch it, download it, ask for a change (twice), and choose which version to keep. */
export function ReelView({ projectId, initialTimeline, initialReel, initialChange, appName, serverRenders, account }: { projectId: string; initialTimeline: SceneTimeline; initialReel: VersionsView; /** a change that is being made, or has just failed */ initialChange: JobView | null; appName: string; serverRenders: boolean; account: Account }) {
  const router = useRouter(), { t, n, lang, err: sayErr } = useSay();
  const [timeline, setTimeline] = useState(initialTimeline);
  const polling = useRef<AbortController | null>(null);
  const [voice, setVoice] = useState<"idle" | "recording" | "error">("idle");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [render, setRender] = useState<RenderInfo | null>(null);
  // the video being made on this device: its render, or null
  const [device, setDevice] = useState<string | null>(null);
  const [job, setJob] = useState<JobView | null>(null);
  const [credits, setCredits] = useState(account.credits);
  const [trialAvailable, setTrialAvailable] = useState(account.trialAvailable);
  // the reel's versions: the first, and up to two made from the user's change requests
  const [reel, setReel] = useState(initialReel);
  const [fresh, setFresh] = useState<number | null>(null);
  const [shown, setShown] = useState(() => initialReel.versions.at(-1)?.n ?? 1);
  // "make it again" is a job on our server: this page only watches it
  const [change, setChange] = useState(initialChange);
  const [asking, setAsking] = useState(false);
  const remaking = asking || (!!change && change.status !== "failed");
  const [feedback, setFeedback] = useState(initialChange?.status === "failed" ? initialChange.feedback ?? "" : "");

  // a reel paid for when it was generated: its own charge decides the trial limits, not today's balance
  const onTrial = reel.paid ? reel.chargeType === "trial" : credits === 0;
  const watermark = account.plan === "free" || onTrial;
  const previewCap = onTrial ? trialCapSec(timeline) : null;
  const meta = computeTimelineMeta(timeline, previewCap);
  const missingAudio = timeline.scenes.filter((s) => s.voiceover.trim() && !s.audioUrl).length;
  const outOfCredits = !reel.paid && credits === 0 && !trialAvailable;

  const recordVoiceover = useCallback(async () => {
    const ctl = (polling.current = new AbortController());
    setVoice("recording");
    setMessage(null);
    try {
      const res = await fetch("/api/tts?background=1", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId }) });
      let data = (await res.json()) as { job?: JobView; timeline?: SceneTimeline; error?: string; warning?: string };
      if (!res.ok) throw new Error(data.error);
      // the lines are recorded in the background: this page only watches, and may be closed
      if (data.job) {
        setJob(data.job);
        const end = await pollJob(projectId, setJob, ctl.signal);
        if (end.job?.status === "failed") throw new Error(end.job.error ?? "");
        data = end as typeof data;
      }
      if (!data.timeline) throw new Error();
      setTimeline(data.timeline);
      setVoice("idle");
      // some lines could not be voiced: they play silent with captions, and the user is told so
      if (data.warning) setMessage(sayErr(data.warning));
      return true;
    } catch (err) {
      if (ctl.signal.aborted) return false;
      setVoice("error");
      setMessage(sayErr(err, t("কণ্ঠ রেকর্ড করা গেল না। আবার চেষ্টা করুন।", "The voices could not be recorded. Try again.")));
      return false;
    }
  }, [projectId, sayErr, t]);

  // a video this browser was making when the page was closed or reloaded goes on
  useEffect(() => { setDevice(noted(projectId, shown)); }, [projectId, shown]);
  const closeDevice = useCallback(() => { note(projectId, shown, null); setDevice(null); }, [projectId, shown]);
  const refunded = useCallback(() => { note(projectId, shown, null); setReel((r) => ({ ...r, paid: false })); router.refresh(); }, [projectId, shown, router]);

  // The reel needs its narration: record it as soon as the page opens.
  const started = useRef<number | null>(null);
  // stopped watching: the next time this page is alive it asks again, or it would say "recording" for ever
  useEffect(() => () => { polling.current?.abort(); started.current = null; }, []);
  useEffect(() => {
    if (started.current === shown || missingAudio === 0 || remaking) return;
    started.current = shown;
    void recordVoiceover();
  }, [missingAudio, recordVoiceover, shown, remaking]);

  async function post(path: string, body: unknown) {
    const res = await fetch(`/api/projects/${projectId}/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json()) as Partial<VersionsView> & { timeline?: SceneTimeline; version?: number; error?: string };
    if (!res.ok) throw new Error(data.error);
    return data;
  }
  const takeReel = (d: Partial<VersionsView>) => setReel((r) => ({ ...r, ...(d.versions ? { versions: d.versions } : {}), ...(d.keep !== undefined ? { keep: d.keep } : {}), ...(d.regenerationsLeft !== undefined ? { regenerationsLeft: d.regenerationsLeft } : {}), ...(d.deleteAt !== undefined ? { deleteAt: d.deleteAt } : {}) }));

  /** a new version from what the user asked to change: asked for here, made on our server */
  async function remake() {
    if (feedback.trim().length < 4) { setMessage(sayErr("Say what should change")); return; }
    setAsking(true); setMessage(null); setRender(null);
    try { setChange((await post("regenerate?background=1", { feedback }) as { job?: JobView }).job ?? null); }
    catch (err) { setMessage(sayErr(err)); }
    finally { setAsking(false); }
  }
  const onDevice = useRef(false);
  useEffect(() => { onDevice.current = !!device; }, [device]);
  // watches the change, from the moment it is asked for or from the moment this page is opened again
  const watched = change && change.status !== "failed";
  useEffect(() => {
    if (!watched) return;
    const ctl = new AbortController();
    void (async () => {
      const end = await pollJob(projectId, setChange, ctl.signal);
      if (!end.version) {
        if (end.job?.status === "failed") { setChange(end.job); setFeedback((f) => f || (end.job!.feedback ?? "")); } else setChange(null);
        return;
      }
      if (end.reel) setReel(end.reel);
      setFeedback("");
      // a video that is being made on this device is not pushed off the page: the new version waits among the versions
      if (!onDevice.current) await show(end.version, true).catch(() => router.refresh());
      setChange(null);
      setFresh(end.version);
      if (end.warning) setMessage(sayErr(end.warning));
    })().catch(() => undefined);
    return () => ctl.abort();
    // once per change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watched, projectId]);
  async function show(v: number, made = false) {
    if (!made && (v === shown || device || voice === "recording")) return;
    setMessage(null); setRender(null);
    try { const d = await post("version", { show: v }); takeReel(d); if (d.timeline) setTimeline(d.timeline); setShown(v); setFresh(null); }
    catch (err) { setMessage(sayErr(err)); }
  }
  async function keep(v: number) {
    try { takeReel(await post("version", { keep: v })); }
    catch (err) { setMessage(sayErr(err)); }
  }

  /** Makes the video: on this device, unless `where` says our server (offered only where that is switched on). */
  async function download(where: "device" | "server" = "device") {
    // (in the tap itself: later no browser lets a sound out)
    if (where === "device") arm();
    if (missingAudio > 0 && !(await recordVoiceover())) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/render", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, version: shown, where }) });
      const data = (await res.json()) as { renderId?: string; status?: string; chargeType?: string; creditsLeft?: number; watermark?: boolean; error?: string };
      if (!res.ok || !data.renderId) throw new Error(data.error);
      if (data.chargeType === "trial") setTrialAvailable(false);
      if (typeof data.creditsLeft === "number") setCredits(data.creditsLeft);
      if (data.status === "device") { note(projectId, shown, data.renderId); setRender(null); setDevice(data.renderId); }
      else { note(projectId, shown, null); setDevice(null); setRender({ id: data.renderId, status: data.status ?? "queued", progress: 0, video_url: null, watermark: Boolean(data.watermark), error: null, project_id: projectId, created_at: new Date().toISOString() }); }
      router.refresh(); // header credit count
    } catch (err) {
      setMessage(sayErr(err, t("ভিডিও বানানো শুরু করা গেল না। আবার চেষ্টা করুন।", "The video could not be started. Try again.")));
    } finally {
      setBusy(false);
    }
  }

  // what the script asked for and the picture does not show (the studio's own notes about single acts are not for them)
  const notShown = [...new Set((timeline.gaps ?? []).filter((g) => g.do === "world").map((g) => g.why))].slice(0, 4);
  const long = Math.round(meta.durationInFrames / meta.fps);
  // how long it takes here: this device's own figure once it has made a video in this style, an honest range before
  const [small, setSmall] = useState(false);
  useEffect(() => { void only720().then(setSmall, () => undefined); }, []);
  const [known, setKnown] = useState<number | null>(null), [lasts, setLasts] = useState(true);
  useEffect(() => { const w = workOn(timeline.template); setKnown(w === null ? null : takesMs(w, long, uplink())); }, [timeline.template, long, device]);
  useEffect(() => { void lasting().then(setLasts, () => setLasts(false)); }, []);
  const [least, most] = rangeOf(long), takes = known === null ? t(`${n(least)} থেকে ${n(most)} মিনিট লাগে, ডিভাইস অনুযায়ী`, `Takes ${least} to ${most} minutes, depending on the device`) : t(`এই ডিভাইসে ${takesBn(known)} লাগে`, `Takes ${takesEn(known)} on this device`);
  const rows: [string, string][] = [
    [t("স্টাইল", "Style"), styleName(timeline.template, lang)],
    [t("কত বড়", "Length"), t(`${n(long)} সেকেন্ড`, `${long} seconds`)],
    [t("ভাষা", "Language"), timeline.language === "bn" ? t("বাংলা", "Bangla") : t("ইংরেজি", "English")],
    [t("মাপ", "Format"), timeline.aspectRatio === "16:9" ? t("চওড়া 16:9", "Wide 16:9") : t("লম্বা 9:16", "Tall 9:16")],
  ];
  const box = "rounded-[20px] border-[3px] border-ink bg-card p-4 sm:p-5";
  const asked = reel.versions.find((v) => v.n === shown)?.feedback;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-10 pt-6">
      <Steps current={2} />
      <h1 lang={timeline.language} className="mt-6 text-[clamp(28px,3.6vw,42px)] font-extrabold leading-[1.25]">{timeline.title}</h1>
      <p className="mt-1 text-[17px] text-muted-foreground">
        {voice === "recording" ? t("প্রায় তৈরি, এখন কণ্ঠ রেকর্ড হচ্ছে।", "Almost ready: the voices are being recorded now.") : t("রিল তৈরি। দেখুন, তারপর ডাউনলোড করুন।", "Your reel is ready. Watch it, then download it.")}
      </p>
      <div className={cn("mt-6 grid gap-7 lg:items-start", timeline.aspectRatio === "16:9" ? "lg:grid-cols-[minmax(0,1fr)_400px]" : "lg:grid-cols-[calc(40.5vh+2.5rem)_minmax(0,560px)] lg:gap-10")}>
        <div className="relative min-w-0 rounded-[24px] bg-screen p-3 sm:p-5 lg:sticky lg:top-20">
          {device ? <DeviceRender key={device} renderId={device} title={timeline.title} wide={timeline.aspectRatio === "16:9"} told720={small} canAskServer={serverRenders} onServer={() => void download("server")} onClose={closeDevice} onRefunded={refunded} />
            : <VideoPreview timeline={timeline} watermark={watermark} appName={appName} maxDurationSec={previewCap} />}
          {voice === "recording" ? (
            <div className="absolute inset-x-0 top-5 flex justify-center">
              <span role="status" data-voice-job={job?.status} className="mx-3 flex items-center gap-2 rounded-[18px] bg-marigold px-4 py-2 text-[15px] font-bold text-ink shadow-[3px_3px_0_#1a1033]">
                <Mic className="h-4 w-4 shrink-0" /> {job?.status === "waiting" && job.until
                  ? t(`আজকের কণ্ঠ রেকর্ডের সীমা শেষ। রিল জমা আছে, ${sayTime(job.until, lang)}-এর পর নিজে থেকেই রেকর্ড হবে। পেজটা বন্ধ করতে পারেন।`, `Today's voice limit is used up. Your reel is saved, and its voices are recorded by themselves after ${sayTime(job.until, lang)}. You can close this page.`)
                  : `${job?.step === "voice" && job.progress >= 1 ? t("শব্দ আর মিউজিক বসানো হচ্ছে।", "Adding the sounds and music.") : job?.step === "voice" && job.progress > 0 ? t(`কণ্ঠ রেকর্ড হচ্ছে ${n(Math.round(job.progress * 100))}%।`, `Recording the voices, ${Math.round(job.progress * 100)}%.`) : t("কণ্ঠ রেকর্ড হচ্ছে।", "Recording the voices.")} ${t("পেজ বন্ধ করলেও কাজ চলবে।", "The work goes on if you close this page.")}`}
              </span>
            </div>
          ) : null}
        </div>

        <div className="min-w-0 space-y-5">
          {device ? null : (
            <section aria-label={t("ডাউনলোড", "Download")} className={box}>
              {outOfCredits ? (
                <>
                  <p className="mb-3 text-[16px] font-semibold text-ink">{t("ভিডিও ডাউনলোড করতে একটা ক্রেডিট লাগবে।", "Downloading this video takes one credit.")}</p>
                  <Link href="/pricing" className={buttonVariants({ variant: "ink", size: "lg", className: "w-full" })}>{t("ক্রেডিট কিনুন", "Buy credits")}</Link>
                </>
              ) : (
                <Button size="lg" className="h-auto min-h-14 w-full py-2.5" data-download onClick={() => void download()} disabled={busy || voice === "recording"}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  <span className="flex min-w-0 flex-col items-center whitespace-normal leading-snug"><span>{reel.paid ? (reel.versions.length > 1 ? t(`${n(shown)} নম্বর ভিডিও ডাউনলোড করুন`, `Download version ${shown}`) : t("ভিডিও ডাউনলোড করুন", "Download the video")) : credits > 0 ? t("১ ক্রেডিটে ডাউনলোড করুন", "Download for 1 credit") : t("ফ্রি ডাউনলোড করুন", "Download it free")}</span>
                  <span className="text-[14px] font-semibold" data-takes>{takes}</span></span>
                </Button>
              )}
              {voice === "error" ? <Button className="mt-3 w-full" variant="secondary" onClick={() => void recordVoiceover()}><Mic className="h-4 w-4" /> {t("কণ্ঠ আবার রেকর্ড করুন", "Record the voices again")}</Button> : null}
              <p className="mt-3 text-[15px] text-muted-foreground">
                {t(`ভিডিও এই ডিভাইসেই তৈরি হয়। আমাদের কাছে একটা কপি থাকে ${n(VIDEO_KEEP_HOURS)} ঘণ্টা।`, `The video is made on this device. We keep a copy for ${VIDEO_KEEP_HOURS} hours.`)}{" "}
                {small ? <strong className="font-bold text-ink">{t("এই ডিভাইসে ভিডিও 720p হবে, একটু কম ঝকঝকে, বাকি সব একই। পুরো 1080p চাইলে অন্য ফোন বা কম্পিউটারে খুলুন।", "On this device the video is made in 720p: a little less sharp, everything else the same. For full 1080p open the reel on another phone or computer.")}{" "}</strong> : null}
                {lasts ? null : <strong className="font-bold text-ink">{t("এই উইন্ডো কিছু জমা রাখে না (হয়তো প্রাইভেট উইন্ডো)। ভিডিও তৈরির মাঝে পাতা রিলোড করলে কাজ হারিয়ে যাবে। সাধারণ উইন্ডোতে খুললে জমা থাকে।", "This window keeps nothing (it may be a private one). If you reload the page while the video is being made, the work is lost. In a normal window it is kept.")}{" "}</strong>}
                {watermark ? t("ফ্রি রিলে ছোট একটা ওয়াটারমার্ক থাকে।", "A free reel carries a small watermark.") : null}
                {!reel.paid && credits > 0 ? t(` আপনার ${n(credits)} ক্রেডিট আছে।`, ` You have ${credits} ${credits === 1 ? "credit" : "credits"}.`) : null}
              </p>
            </section>
          )}
          {message ? <p role="alert" className="rounded-[14px] border-2 border-destructive bg-card px-4 py-3 text-[16px] font-semibold text-destructive">{message}</p> : null}
          {notShown.length ? (
            <section role="note" aria-labelledby="not-shown" className={box} data-not-shown>
              <h2 id="not-shown" className="text-[18px] font-bold">{t("ছবিতে যা দেখানো যায়নি", "Not shown in the picture")}</h2>
              <ul className="mt-2 space-y-1.5 text-[16px] leading-snug text-ink" lang={timeline.language}>{notShown.map((l) => <li key={l}>{l}</li>)}</ul>
            </section>
          ) : null}
          {render ? <RenderStatus key={render.id} initial={render} title={timeline.title} /> : null}

          {reel.versions.length > 1 ? (
            <section aria-label={t("সংস্করণ", "Versions")} className={box}>
              {fresh ? <p role="status" className="mb-3 text-[17px] font-bold text-ink">{reel.versions.length > 2 ? t("নতুন ভিডিও তৈরি। আগেরগুলোও আছে, মিলিয়ে দেখুন।", "The new version is ready. The older ones are still here, so you can compare.") : t("নতুন ভিডিও তৈরি। আগেরটাও আছে, দুটোই দেখুন।", "The new version is ready. The old one is still here: watch both.")}</p> : null}
              <div className="flex flex-wrap items-center gap-2">
                {reel.versions.map((v) => (
                  <button key={v.n} type="button" onClick={() => void show(v.n)} aria-pressed={v.n === shown} disabled={!!device || voice === "recording"}
                    className={cn("min-h-11 cursor-pointer rounded-full border-[3px] border-ink px-4 text-[16px] font-bold disabled:cursor-default", v.n === shown ? "bg-marigold text-ink" : "bg-white text-ink")}>
                    {v.n === 1 ? t("প্রথমটা", "First") : t(`${n(v.n)} নম্বর`, `Version ${v.n}`)}{reel.keep === v.n ? t(" (রাখছেন)", " (keeping)") : ""}
                  </button>
                ))}
              </div>
              {asked ? <p className="mt-3 text-[15px] text-muted-foreground">{t("আপনি চেয়েছিলেন: ", "You asked: ")}“{asked}”</p> : null}
              <p className="mt-3 text-[15px] text-ink">
                {reel.deleteAt ? t(`যেটা রাখতে চান বেছে নিন। বাকিগুলো ${sayTime(reel.deleteAt, lang)} মিনিটে মুছে যাবে।`, `Choose the one to keep. The others are deleted on ${sayTime(reel.deleteAt, lang)}.`) : null}{" "}
                {reel.keep ? null : t("কিছু না বাছলে সবচেয়ে নতুনটা থাকবে।", "If you choose none, the newest stays.")}
              </p>
              {reel.keep === shown ? null : <Button className="mt-3" variant="secondary" onClick={() => void keep(shown)}>{t("এটাই রাখব", "Keep this one")}</Button>}
            </section>
          ) : null}

          {reel.paid ? (
            <section aria-labelledby="change-heading" className={box} data-change={change?.status}>
              {remaking ? (
                <div role="status" aria-live="polite">
                  <h2 id="change-heading" className="text-[20px] font-bold">{t("নতুন করে বানানো হচ্ছে", "Making it again")}</h2>
                  {change?.feedback ? <p className="mt-1 text-[15px] text-muted-foreground">“{change.feedback}”</p> : null}
                  <JobSteps job={change ?? ASKED} />
                  <p className="mt-4 text-[15px] text-muted-foreground">{t("সাধারণত ১ থেকে ৩ মিনিট লাগে। ততক্ষণ আগের ভিডিও দেখতে পারেন, পেজ বন্ধ করলেও কাজ চলবে।", "It usually takes 1 to 3 minutes. The version you have stays here meanwhile, and the work goes on if you close this page.")}</p>
                </div>
              ) : (
                <>
                  <h2 id="change-heading" className="text-[20px] font-bold">{t("কিছু বদলাতে চান?", "Want something changed?")}</h2>
                  {change?.status === "failed" ? <p role="alert" className="mt-2 text-[16px] font-semibold text-destructive">{t("নতুনটা বানানো যায়নি। এই চেষ্টা গোনা হয়নি, আবার বলতে পারেন।", "The new version could not be made. That try is not counted, so you can ask again.")} {change.error ? sayErr(change.error) : null}</p> : null}
                  {reel.regenerationsLeft > 0 ? (
                    <>
                      <label htmlFor="change-box" className="mt-1 block text-[16px] text-muted-foreground">
                        {reel.regenerationsLeft === 2 ? t("কী বদলাতে হবে লিখুন, রিল আবার বানানো হবে। দুবার পারবেন, বাড়তি খরচ ছাড়া।", "Say what to change and the reel is made again. You can do this twice, at no extra cost.") : t("কী বদলাতে হবে লিখুন, রিল আবার বানানো হবে। আর একবার পারবেন, বাড়তি খরচ ছাড়া।", "Say what to change and the reel is made again. You can do this once more, at no extra cost.")}
                      </label>
                      <Textarea id="change-box" value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={600} rows={3} className="mt-3"
                        placeholder={t("যেমন: শেষটা আরও মজার করুন, দৃশ্যটা রাতের হোক", "For example: a funnier ending, or set it at night")} />
                      <Button className="mt-3 w-full" variant="secondary" onClick={() => void remake()} disabled={voice === "recording"}><RotateCcw className="h-4 w-4" /> {t("আবার বানান", "Make it again")}</Button>
                    </>
                  ) : (
                    <p className="mt-1 text-[16px] text-muted-foreground">{t("এই রিল দুবারই বদলানো হয়ে গেছে। যেটা সবচেয়ে ভালো লাগে সেটা রাখুন, অথবা নতুন রিল বানান।", "You have used both changes for this reel. Keep the version you like best, or make a new reel.")}</p>
                  )}
                </>
              )}
            </section>
          ) : null}

          <details className={cn(box, "group")}>
            <summary className="cursor-pointer text-[18px] font-bold">{t("স্ক্রিপ্ট আর খুঁটিনাটি", "Script and details")}</summary>
            <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3">
              {rows.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[14px] text-muted-foreground">{k}</dt>
                  <dd className="text-[16px] font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5" lang={timeline.language}><ScriptScenes timeline={timeline} compact /></div>
          </details>
          <Link href="/studio/new" className={buttonVariants({ variant: "secondary", className: "w-full" })}><Plus className="h-4 w-4" /> {t("আরেকটা রিল বানান", "Make another reel")}</Link>
        </div>
      </div>
    </div>
  );
}
