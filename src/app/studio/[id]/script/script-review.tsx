"use client";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { Info, ListChecks, Loader2, RotateCcw, Shuffle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { formatName } from "@/components/studio/format-screen";
import { ScriptScenes } from "@/components/studio/script-scenes";
import { Steps } from "@/components/studio/steps";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { approvalBlock, lengthNote, readPasted } from "@/lib/director/plan";
import { review } from "@/lib/director/direct";
import { MAX_REWRITES, saidBy } from "@/lib/script";
import { readGenrePrompt } from "@/lib/stock/genres";
import { cn } from "@/lib/utils";
import { FORMAT_STYLES, TEMPLATE_INFO, type SceneTimeline } from "@/remotion/schema";

export function ScriptReview({
  projectId,
  topic,
  initialTimeline,
  initialRewritesLeft,
  demo,
  credits,
  trialAvailable,
}: {
  credits: number;
  trialAvailable: boolean;
  projectId: string;
  topic: string;
  initialTimeline: SceneTimeline;
  initialRewritesLeft: number;
  demo: boolean;
}) {
  const router = useRouter();
  const say = (bn: string, en: string) => (initialTimeline.language === "bn" ? bn : en);
  const [timeline, setTimeline] = useState(initialTimeline);
  const [rewritesLeft, setRewritesLeft] = useState(initialRewritesLeft);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<null | "rewrite" | "make" | "another">(null);
  const [storyNote, setStoryNote] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const seconds = Math.round(timeline.scenes.reduce((sum, s) => sum + s.durationSec, 0));
  // the director's checks on this draft (the same ones whoever wrote it)
  const issues = useMemo(() => review(timeline).issues, [timeline]);
  const styleName = TEMPLATE_INFO[timeline.template].name.replace("3D ", "");
  const pasted = timeline.production?.input ? timeline.production.input === "script" : readPasted(topic).kind === "script";
  // a pasted script longer than the reel: say exactly which of their lines were left out
  const fitNote = useMemo(() => (timeline.writer === "ai" ? lengthNote(topic, timeline) : null), [topic, timeline]);
  // a story we gave them (they chose only its kind): they can ask for another one
  const story = useMemo(() => readGenrePrompt(topic), [topic]);
  const blocked = approvalBlock(timeline, topic);
  const writerNote =
    timeline.writer === "fallback"
      ? pasted
        ? "The AI writer did not answer, so the built-in writer staged your lines. Rewrite the script to try the AI again. It does not use up a free rewrite."
        : `The AI writer did not answer, so this is a starter draft: the ${styleName} sample story. Rewrite the script to try the AI again. It does not use up a free rewrite.`
      : timeline.writer === "offline" && !pasted
        ? `No AI writer is connected, so this draft is the ${styleName} sample story. Set LLM_API_KEY to get a script written about your topic.`
        : null;
  // the analysis found a format another style shows better: suggest it (the chosen style still works)
  const format = timeline.production?.format;
  const suited = format ? FORMAT_STYLES[format] ?? [] : [];
  const better = suited.length && !(suited as readonly string[]).includes(timeline.template) ? suited[0] : null;
  const FORMAT_NAME: Record<string, string> = { story: "a story", explainer: "an explainer", process: "a how-it-works explainer", data: "a data video", fact: "a single-fact video", ranking: "a ranking", comparison: "a comparison", timeline: "a history timeline", map: "a map story", myth: "a myth-vs-fact video" };

  const reelStarted = () => fetch(`/api/projects/${projectId}/job`).then((r) => r.json()).then((d: { job?: { status?: string } | null }) => !!d.job && d.job.status !== "failed").catch(() => false);

  async function rewrite() {
    setBusy("rewrite");
    setMessage(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/rewrite`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ feedback }),
      });
      const data = (await res.json()) as { timeline?: SceneTimeline; rewritesLeft?: number; error?: string };
      // made into a reel (in another tab) while it was being rewritten: that is the page to be on
      if (res.status === 409 && (await reelStarted())) { router.push(`/studio/${projectId}`); return; }
      if (!res.ok || !data.timeline) throw new Error(data.error ?? "The rewrite failed. Try again.");
      setTimeline(data.timeline);
      if (typeof data.rewritesLeft === "number") setRewritesLeft(data.rewritesLeft);
      setFeedback("");
      setMessage({ type: "ok", text: "Script rewritten. Read it through again." });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "The rewrite failed. Try again." });
    } finally {
      setBusy(null);
    }
  }

  async function another() {
    setBusy("another");
    setStoryNote(null);
    setMessage(null);
    const slow = setTimeout(() => setStoryNote({ type: "ok", text: say("আপনার জন্য নতুন একটা গল্প লেখা হচ্ছে। দুই-তিন মিনিট লাগতে পারে, পেজটা খোলা রাখুন।", "A new story is being written for you. It can take two or three minutes; keep this page open.") }), 5000);
    try {
      const res = await fetch("/api/stock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ projectId }) });
      const data = (await res.json()) as { timeline?: SceneTimeline; error?: string };
      if (!res.ok || !data.timeline) throw new Error(data.error ?? "We could not get another story. Please try again.");
      setTimeline(data.timeline);
      setRewritesLeft(MAX_REWRITES);
      setFeedback("");
      setStoryNote(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStoryNote({ type: "error", text: err instanceof Error ? err.message : "We could not get another story. Please try again." });
    } finally {
      clearTimeout(slow);
      setBusy(null);
    }
  }

  async function makeReel() {
    setBusy("make");
    setMessage(null);
    try {
      const res = await fetch(`/api/projects/${projectId}/approve?background=1`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ said: saidBy(timeline) }) });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not make the reel. Try again.");
      router.push(`/studio/${projectId}`);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "Could not make the reel. Try again." });
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-20 pt-6">
      <div className="mt-4">
        <Steps current={2} />
      </div>
      <h1 className="mt-8 text-[clamp(32px,4.2vw,50px)] font-semibold leading-[1.05] tracking-[-0.03em]">Here is your script</h1>
      <p className="mt-3 max-w-[38rem] text-[18px] text-muted-foreground">
        Read it through. If you like it, make the reel. If not, say what to change and the AI rewrites it.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section aria-labelledby="script-title" className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{styleName}</Badge>
            <Badge variant="muted">{formatName(timeline.aspectRatio)}</Badge>
            <Badge variant="muted">About {seconds} seconds</Badge>
            <Badge variant="muted">{timeline.script?.sections.length ? `${timeline.script.sections.length} sections` : `${timeline.scenes.length} scenes`}</Badge>
          </div>
          <h2 id="script-title" className="mt-4 text-[24px] font-bold leading-tight sm:text-[28px]">{timeline.title}</h2>
          {story ? (
            <div className="mt-1">
              <p className="text-[15px] text-muted-foreground">{topic}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <Button variant="secondary" onClick={another} disabled={busy !== null}>
                  {busy === "another" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />} {busy === "another" ? say("গল্প আনছি…", "Getting a story…") : say("আরেকটা গল্প দেখান", "Show me another story")}
                </Button>
                <span className="text-[14px] text-muted-foreground">{say("ফ্রি। এই গল্পটা আর ফিরে আসবে না।", "Free. This story will not come back.")}</span>
              </div>
              {storyNote ? <p role={storyNote.type === "error" ? "alert" : "status"} className={cn("mt-2 text-[15px] font-semibold", storyNote.type === "error" ? "text-destructive" : "text-ink")}>{storyNote.text}</p> : null}
            </div>
          ) : topic && topic !== timeline.title ? <p className="mt-1 text-[15px] text-muted-foreground">From your {topic.length > 160 ? "script" : "topic"}: {topic.length > 160 ? `${topic.replace(/[*#_`]/g, "").replace(/\s+/g, " ").slice(0, 140).trim()}…` : topic}</p> : null}
          {writerNote ? (
            <p role="note" className="mt-5 flex gap-3 rounded-[16px] border-2 border-ink bg-marigold/30 p-4 text-[15px] leading-snug">
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span>{writerNote}</span>
            </p>
          ) : null}
          {fitNote ? (
            <p role="note" className="mt-4 flex gap-3 rounded-[16px] border-2 border-ink bg-marigold/30 p-4 text-[15px] leading-snug">
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <span>{fitNote}</span>
            </p>
          ) : null}
          {better ? (
            <p role="note" className="mt-4 rounded-[16px] border-2 border-dashed border-ink/30 p-4 text-[15px] leading-snug">
              This reads as {FORMAT_NAME[format!] ?? "an explainer"}. It will work in {styleName}, and {TEMPLATE_INFO[better].name.replace("3D ", "")} usually shows this kind of video best.{" "}
              <Link href={`/studio/new?template=${better}`} onClick={() => { try { localStorage.setItem("reelbari:draft", JSON.stringify({ template: better, ...(story ? { from: "genre", genres: story.genres, storySeconds: story.seconds } : { topic, seconds }), language: timeline.language, aspectRatio: "9:16", savedAt: Date.now() })); } catch {} }} className="font-bold text-pink underline-offset-4 hover:underline">
                Make it in {TEMPLATE_INFO[better].name.replace("3D ", "")}
              </Link>
            </p>
          ) : null}
          <div className={cn("relative mt-5 transition-opacity", (busy === "rewrite" || busy === "another") && "pointer-events-none opacity-40")} aria-busy={busy === "rewrite" || busy === "another"}>
            <ScriptScenes timeline={timeline} />
          </div>
        </section>

        <aside className="space-y-5 rounded-[24px] border-[3px] border-ink bg-card p-5 shadow-[6px_6px_0_#1a1033] sm:p-6 lg:sticky lg:top-24">
          <div>
            <h2 className="text-[20px] font-bold">Happy with it?</h2>
            <p className="mt-1 text-[15px] text-muted-foreground">
              {credits > 0
                ? `Making the reel uses 1 credit (you have ${credits}). It includes the video and two more versions if you ask for changes.`
                : trialAvailable
                  ? "Your first reel is free: about 30 seconds, with a watermark. You can ask for changes twice."
                  : "You have no credits left. Buy a pack to make this reel."}
            </p>
            <p className="mt-2 text-[15px] font-semibold text-ink">Download within {VIDEO_KEEP_HOURS} hours: the video file is deleted after that. Your script stays.</p>
            {credits > 0 || trialAvailable ? (
              <Button size="lg" className="mt-4 w-full" onClick={makeReel} disabled={busy !== null || blocked !== null} title={blocked ?? undefined}>
                {busy === "make" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                {credits > 0 ? "Make my reel for 1 credit" : "Make my free reel"}
              </Button>
            ) : (
              <a href="/pricing" className="mt-4 inline-flex w-full items-center justify-center rounded-full border-[3px] border-ink bg-ink px-5 py-3 text-[16px] font-bold text-white">Buy credits</a>
            )}
          </div>

          {issues.length ? (
            <div className="border-t-2 border-dashed border-ink/15 pt-5">
              <h2 className="flex items-center gap-2 text-[17px] font-bold">
                <ListChecks className="h-5 w-5" aria-hidden />
                Worth a look
              </h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px] text-muted-foreground">
                {issues.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              {rewritesLeft > 0 ? (
                <Button variant="secondary" size="sm" className="mt-3" onClick={() => setFeedback(issues.join("\n").slice(0, 600))} disabled={busy !== null}>
                  Add these to the changes
                </Button>
              ) : null}
            </div>
          ) : null}

          <div className="border-t-2 border-dashed border-ink/15 pt-5">
            <Label htmlFor="changes">What should change?</Label>
            <Textarea
              id="changes"
              rows={3}
              maxLength={600}
              className="mt-2"
              placeholder="For example: make it funnier, shorter sentences, end with a question"
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              disabled={busy !== null || rewritesLeft === 0}
            />
            <Button variant="secondary" className="mt-3 w-full" onClick={rewrite} disabled={busy !== null || rewritesLeft === 0}>
              {busy === "rewrite" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              {busy === "rewrite" ? "Rewriting your script…" : "Rewrite script"}
            </Button>
            <p className="mt-2 text-[13px] text-muted-foreground">
              {rewritesLeft > 0
                ? `${rewritesLeft} of ${MAX_REWRITES} free rewrites left. Leave the box empty for a fresh take.`
                : `You have used all ${MAX_REWRITES} rewrites. Make the reel, or start a new one.`}
            </p>
            {rewritesLeft === 0 ? (
              <Link href="/studio/new" className="mt-1 inline-block text-[14px] font-bold text-pink underline-offset-4 hover:underline">
                Start a new reel
              </Link>
            ) : null}
          </div>

          {message ? (
            <p role="status" className={cn("text-[14px]", message.type === "error" ? "text-destructive" : "font-bold text-ink")}>
              {message.text}
            </p>
          ) : null}
          {demo ? <p className="text-[12px] text-muted-foreground">Demo mode: rewrites are simulated.</p> : null}
        </aside>
      </div>
    </div>
  );
}
