"use client";
import { Download, Loader2, Mic, Plus } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { RenderStatus, type RenderInfo } from "@/app/dashboard/render-status";
import { formatName } from "@/components/studio/format-screen";
import { ScriptScenes } from "@/components/studio/script-scenes";
import { Steps } from "@/components/studio/steps";
import { Button, buttonVariants } from "@/components/ui/button";
import type { PlanId } from "@/lib/plans";
import type { VersionsView } from "@/lib/versions";
import { cn } from "@/lib/utils";
import { EDGE_VOICES, OPENAI_VOICES, TEMPLATE_INFO, type SceneTimeline } from "@/remotion/schema";
import { bn } from "@/lib/render/device/plan";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import type { JobView } from "@/lib/jobs/view";
import { DeviceRender, note, noted } from "./device-render";
import { pollJob } from "./making";
import { computeTimelineMeta, trialCapSec } from "@/remotion/utils";

const VideoPreview = dynamic(() => import("@/components/video-preview").then((m) => m.VideoPreview), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-[9/16] max-h-[72vh] animate-pulse rounded-2xl bg-white/10" />,
});

type Account = { plan: PlanId; credits: number; trialAvailable: boolean };

/** The finished reel: watch it, download it, ask for a change (twice), and choose which version to keep. */
export function ReelView({ projectId, initialTimeline, initialReel, appName, serverRenders, account }: { projectId: string; initialTimeline: SceneTimeline; initialReel: VersionsView; appName: string; serverRenders: boolean; account: Account }) {
  const router = useRouter();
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
  const [shown, setShown] = useState(() => initialReel.versions.at(-1)?.n ?? 1);
  const [feedback, setFeedback] = useState("");
  const [remaking, setRemaking] = useState(false);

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
      if (!res.ok) throw new Error(data.error ?? "The voiceover could not be recorded.");
      // the lines are recorded in the background: this page only watches, and may be closed
      if (data.job) {
        setJob(data.job);
        const end = await pollJob(projectId, setJob, ctl.signal);
        if (end.job?.status === "failed") throw new Error(end.job.error ?? "The voiceover could not be recorded.");
        data = end as typeof data;
      }
      if (!data.timeline) throw new Error("The voiceover could not be recorded.");
      setTimeline(data.timeline);
      setVoice("idle");
      // some lines could not be voiced: they play silent with captions, and the user is told so
      if (data.warning) setMessage(data.warning);
      return true;
    } catch (err) {
      if (ctl.signal.aborted) return false;
      setVoice("error");
      setMessage(err instanceof Error ? err.message : "The voiceover could not be recorded.");
      return false;
    }
  }, [projectId]);

  useEffect(() => () => polling.current?.abort(), []);
  // a video this browser was making when the page was closed or reloaded goes on
  useEffect(() => { setDevice(noted(projectId, shown)); }, [projectId, shown]);
  const closeDevice = useCallback(() => { note(projectId, shown, null); setDevice(null); }, [projectId, shown]);
  const refunded = useCallback(() => { note(projectId, shown, null); setReel((r) => ({ ...r, paid: false })); router.refresh(); }, [projectId, shown, router]);

  // The reel needs its narration: record it as soon as the page opens.
  const started = useRef<number | null>(null);
  useEffect(() => {
    if (started.current === shown || missingAudio === 0) return;
    started.current = shown;
    void recordVoiceover();
  }, [missingAudio, recordVoiceover, shown]);

  async function post(path: string, body: unknown) {
    const res = await fetch(`/api/projects/${projectId}/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const data = (await res.json()) as Partial<VersionsView> & { timeline?: SceneTimeline; version?: number; error?: string };
    if (!res.ok) throw new Error(data.error ?? "That did not work. Try again.");
    return data;
  }
  const takeReel = (d: Partial<VersionsView>) => setReel((r) => ({ ...r, ...(d.versions ? { versions: d.versions } : {}), ...(d.keep !== undefined ? { keep: d.keep } : {}), ...(d.regenerationsLeft !== undefined ? { regenerationsLeft: d.regenerationsLeft } : {}), ...(d.deleteAt !== undefined ? { deleteAt: d.deleteAt } : {}) }));

  /** a new version from what the user asked to change */
  async function remake() {
    if (feedback.trim().length < 4) { setMessage("Say what should change, in a few words."); return; }
    setRemaking(true); setMessage(null); setRender(null);
    try {
      const d = await post("regenerate", { feedback });
      takeReel(d);
      if (d.timeline) setTimeline(d.timeline);
      if (d.version) setShown(d.version);
      setFeedback("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The new version could not be made.");
    } finally { setRemaking(false); }
  }
  async function show(n: number) {
    if (n === shown || remaking || device) return;
    setMessage(null); setRender(null);
    try { const d = await post("version", { show: n }); takeReel(d); if (d.timeline) setTimeline(d.timeline); setShown(n); }
    catch (err) { setMessage(err instanceof Error ? err.message : "That version could not be opened."); }
  }
  async function keep(n: number) {
    try { takeReel(await post("version", { keep: n })); }
    catch (err) { setMessage(err instanceof Error ? err.message : "Could not save your choice."); }
  }

  /** Makes the video: on this device, unless `where` says our server (offered only where that is switched on). */
  async function download(where: "device" | "server" = "device") {
    if (missingAudio > 0 && !(await recordVoiceover())) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/render", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId, version: shown, where }) });
      const data = (await res.json()) as { renderId?: string; status?: string; chargeType?: string; creditsLeft?: number; watermark?: boolean; error?: string };
      if (!res.ok || !data.renderId) throw new Error(data.error ?? "The download could not start.");
      if (data.chargeType === "trial") setTrialAvailable(false);
      if (typeof data.creditsLeft === "number") setCredits(data.creditsLeft);
      if (data.status === "device") { note(projectId, shown, data.renderId); setRender(null); setDevice(data.renderId); }
      else { note(projectId, shown, null); setDevice(null); setRender({ id: data.renderId, status: data.status ?? "queued", progress: 0, video_url: null, watermark: Boolean(data.watermark), error: null, created_at: new Date().toISOString() }); }
      router.refresh(); // header credit count
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "The download could not start.");
    } finally {
      setBusy(false);
    }
  }

  const voiceName = (
    EDGE_VOICES.find((v) => v.id === timeline.voice.voiceId)?.label ??
    OPENAI_VOICES.find((v) => v.id === timeline.voice.voiceId)?.label ??
    timeline.voice.voiceId
  ).split(" (")[0];
  const rows: [string, string][] = [
    ["Style", TEMPLATE_INFO[timeline.template].name.replace("3D ", "")],
    ["Format", formatName(timeline.aspectRatio)],
    ["Length", `${Math.round(meta.durationInFrames / meta.fps)} seconds${onTrial ? " (free trial)" : ""}`],
    ["Voice", voiceName],
    ["Language", timeline.language === "bn" ? "বাংলা" : "English"],
    ["Scenes", String(timeline.scenes.length)],
  ];

  return (
    <div className="mx-auto max-w-[1280px] px-5 pb-20 pt-6">
      <div className="mt-4">
        <Steps current={3} />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start">
        <div className="min-w-0 space-y-5">
          <div>
            <h1 className="text-[clamp(28px,3.6vw,44px)] font-semibold leading-[1.08] tracking-[-0.02em]">{timeline.title}</h1>
            <p className="mt-2 text-[17px] text-muted-foreground">
              {voice === "recording" ? "Your reel is almost ready. Recording the voiceover now." : "Your reel is ready. Watch it, then download the MP4."}
            </p>
          </div>

          <div className="relative rounded-[24px] bg-screen p-3 sm:p-6">
            {device ? <DeviceRender key={device} renderId={device} title={timeline.title} canAskServer={serverRenders} onServer={() => void download("server")} onClose={closeDevice} onRefunded={refunded} />
              : <VideoPreview timeline={timeline} watermark={watermark} appName={appName} maxDurationSec={previewCap} />}
            {voice === "recording" ? (
              <div className="absolute inset-x-0 top-5 flex justify-center">
                <span lang="bn" data-voice-job={job?.status} className="mx-3 flex items-center gap-2 rounded-[18px] bg-marigold px-4 py-2 text-[15px] font-bold text-ink shadow-[3px_3px_0_#1a1033]">
                  <Mic className="h-4 w-4 shrink-0" /> {job?.status === "waiting" && job.until
                    ? `আজকের কণ্ঠ রেকর্ডের সীমা শেষ। রিল জমা আছে, ${new Date(job.until).toLocaleString("bn-BD", { weekday: "long", hour: "numeric", minute: "2-digit" })}-এর পর নিজে থেকেই রেকর্ড হবে। পাতাটি বন্ধ করতে পারেন।`
                    : `${job?.step === "voice" && job.progress >= 1 ? "শব্দ আর মিউজিক বসানো হচ্ছে…" : `কণ্ঠ রেকর্ড হচ্ছে${job?.step === "voice" && job.progress > 0 ? ` ${bn(Math.round(job.progress * 100))}%` : "…"}`} পাতা বন্ধ করলেও কাজ চলবে।`}
                </span>
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {device ? null : outOfCredits ? (
              <Link href="/pricing" className={buttonVariants({ variant: "ink", size: "lg" })}>
                Buy credits to download
              </Link>
            ) : (
              <Button size="lg" onClick={() => void download()} disabled={busy || !!device || remaking || voice === "recording"}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {reel.paid ? (reel.versions.length > 1 ? `Download version ${shown}` : "Download MP4") : credits > 0 ? "Download MP4 for 1 credit" : "Download free trial MP4"}
              </Button>
            )}
            {voice === "error" ? (
              <Button size="lg" variant="secondary" onClick={() => void recordVoiceover()}>
                <Mic className="h-4 w-4" /> Record the voiceover again
              </Button>
            ) : null}
            <span className="text-[15px] text-muted-foreground">
              {reel.paid ? `Paid for when it was made. The video file is deleted ${VIDEO_KEEP_HOURS} hours after you make it, so save it to your device.` : `${credits} ${credits === 1 ? "credit" : "credits"} left`}
              {!reel.paid && onTrial && trialAvailable ? ". Your first download is free, with a watermark." : null}
            </span>
          </div>
          {reel.versions.length > 1 ? (
            <section aria-label="Versions" className="rounded-[20px] border-[3px] border-ink bg-card p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2">
                {reel.versions.map((v) => (
                  <button key={v.n} type="button" onClick={() => void show(v.n)} aria-pressed={v.n === shown}
                    className={cn("rounded-full border-[3px] border-ink px-4 py-1.5 text-[15px] font-bold", v.n === shown ? "bg-marigold text-ink" : "bg-white text-ink")}>
                    Version {v.n}{reel.keep === v.n ? " · keeping" : ""}
                  </button>
                ))}
              </div>
              {reel.versions.find((v) => v.n === shown)?.feedback ? <p className="mt-3 text-[15px] text-muted-foreground">You asked: “{reel.versions.find((v) => v.n === shown)!.feedback}”</p> : null}
              <p className="mt-3 text-[15px] text-ink">
                Choose the version to keep. The others are deleted on {reel.deleteAt ? new Date(reel.deleteAt).toLocaleString(undefined, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "the deadline"}
                {reel.keep ? "." : "; if you choose none, the newest is kept."} Download any you want before then.
              </p>
              {reel.keep === shown ? null : (
                <Button className="mt-3" variant="secondary" onClick={() => void keep(shown)}>Keep version {shown}</Button>
              )}
            </section>
          ) : null}

          {reel.paid ? (
            <section aria-labelledby="change-heading" className="rounded-[20px] border-[3px] border-ink bg-card p-4 sm:p-5">
              <h2 id="change-heading" className="text-[18px] font-bold">Want something changed?</h2>
              {reel.regenerationsLeft > 0 ? (
                <>
                  <p className="mt-1 text-[15px] text-muted-foreground">
                    Say what to change and the reel is made again. {reel.regenerationsLeft === 2 ? "You can do this twice" : "You can do this once more"}, at no extra credit.
                  </p>
                  <label htmlFor="change-box" className="sr-only">What should change</label>
                  <textarea id="change-box" value={feedback} onChange={(e) => setFeedback(e.target.value)} maxLength={600} rows={3} disabled={remaking}
                    placeholder="For example: make the ending funnier, show him kicking the ball, it should be night"
                    className="mt-3 w-full rounded-[14px] border-[3px] border-ink bg-white p-3 text-[16px]" />
                  <Button className="mt-3" onClick={() => void remake()} disabled={remaking || voice === "recording"}>
                    {remaking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    {remaking ? "Making the new version…" : `Make it again (${reel.regenerationsLeft} left)`}
                  </Button>
                  {remaking ? <p className="mt-2 text-[14px] text-muted-foreground">This takes one to two minutes. Keep this page open.</p> : null}
                </>
              ) : (
                <p className="mt-1 text-[15px] text-muted-foreground">You have used both changes for this reel. Choose the version you like best, or make a new reel.</p>
              )}
            </section>
          ) : null}

          {message ? <p role="alert" className="text-sm text-destructive">{message}</p> : null}
          {render ? <RenderStatus key={render.id} initial={render} title={timeline.title} /> : null}
        </div>

        <aside className="space-y-6 rounded-[24px] border-[3px] border-ink bg-card p-5 shadow-[6px_6px_0_#1a1033] sm:p-6 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
          <section aria-labelledby="summary-heading">
            <h2 id="summary-heading" className="text-[20px] font-bold">Reel summary</h2>
            <dl className="mt-4 grid grid-cols-2 gap-x-5 gap-y-3.5">
              {rows.map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-[13px] font-bold text-muted-foreground">{k}</dt>
                  <dd className="truncate text-[16px] text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-labelledby="script-heading" className="border-t-2 border-dashed border-ink/15 pt-5">
            <h2 id="script-heading" className="text-[20px] font-bold">Script</h2>
            <div className="mt-3">
              <ScriptScenes timeline={timeline} compact />
            </div>
          </section>
          <div className={cn("border-t-2 border-dashed border-ink/15 pt-5")}>
            <Link href="/studio/new" className={buttonVariants({ variant: "secondary", className: "w-full" })}>
              <Plus className="h-4 w-4" /> Make another reel
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
