"use client";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { Check, Info, Loader2, RotateCcw, Shuffle, Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useSay } from "@/components/lang";
import { ScriptScenes } from "@/components/studio/script-scenes";
import { Steps } from "@/components/studio/steps";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { approvalBlock, leftOut, readInput, readPasted, saysExactly, scriptFit } from "@/lib/director/plan";
import { review } from "@/lib/director/direct";
import { MAX_REWRITES, saidBy } from "@/lib/script";
import { genrePrompt, readGenrePrompt } from "@/lib/stock/genres";
import { sayNote } from "@/lib/ui/errors";
import { styleName as nameOf } from "@/lib/ui/styles";
import { cn } from "@/lib/utils";
import { FORMAT_STYLES, type SceneTimeline } from "@/remotion/schema";

export function ScriptReview({
  projectId,
  topic,
  initialTimeline,
  notShown,
  initialRewritesLeft,
  credits,
  trialAvailable,
}: {
  credits: number;
  trialAvailable: boolean;
  projectId: string;
  topic: string;
  initialTimeline: SceneTimeline;
  /** what this script asks for and the reel cannot show, a sentence each */
  notShown: string[];
  initialRewritesLeft: number;
}) {
  const router = useRouter();
  const { t: say, n, lang, err: sayErr } = useSay();
  const [timeline, setTimeline] = useState(initialTimeline);
  const [rewritesLeft, setRewritesLeft] = useState(initialRewritesLeft);
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState<null | "rewrite" | "make" | "another">(null);
  const [storyNote, setStoryNote] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  const seconds = Math.round(timeline.scenes.reduce((sum, s) => sum + s.durationSec, 0));
  // the director's checks on this draft (the same ones whoever wrote it)
  const issues = useMemo(() => review(timeline).issues.map((x) => sayNote(x, lang)).filter((x): x is string => !!x), [timeline, lang]);
  const styleName = nameOf(timeline.template, lang);
  const pasted = timeline.production?.input ? timeline.production.input === "script" : readPasted(topic).kind === "script";
  // a pasted script longer than the reel: say exactly which of their lines were left out
  const fitNote = useMemo(() => (timeline.writer === "ai" && timeline.template !== "toon" ? leftOut(topic, timeline) : null), [topic, timeline]);
  // said only when it is true of what is on the page: after a rewrite the words may be the writer's
  const exact = useMemo(() => timeline.left ? !!timeline.production?.keepWords : timeline.template !== "toon" && timeline.production?.input === "script" && saysExactly(timeline.scenes, scriptFit(readInput(topic, "script"), 1e4).lines), [topic, timeline]);
  // what of a pasted text is not in the film, as the reader (src/lib/script) says it
  const left = timeline.left ?? [], tooLong = left.filter((l) => l.why === "too long"), versions = left.filter((l) => l.why === "version"), other = left.filter((l) => l.why !== "too long" && l.why !== "version");
  /** made shorter by the writer, not cut by whole lines */
  const short = tooLong.length > 0 && !timeline.production?.keepWords;
  // a story we gave them (they chose only its kind): they can ask for another one
  const story = useMemo(() => readGenrePrompt(topic), [topic]);
  const blocked = approvalBlock(timeline, topic);
  const writerNote =
    timeline.writer === "fallback"
      ? pasted
        ? say("আমাদের লেখক সাড়া দেয়নি, তাই আপনার লাইনগুলো সাধারণভাবে সাজানো হয়েছে। “আবার লিখুন” চাপলে নতুন করে চেষ্টা হবে, এতে সুযোগ খরচ হবে না।", "The AI writer did not answer, so your lines were staged in a simple way. Press “Rewrite script” to try the AI again; it does not use up a free rewrite.")
        : say(`আমাদের লেখক সাড়া দেয়নি, তাই এটা শুধু ${styleName} স্টাইলের নমুনা গল্প। “আবার লিখুন” চাপলে আপনার গল্প লেখা হবে, এতে সুযোগ খরচ হবে না।`, `The AI writer did not answer, so this is only the ${styleName} sample story. Press “Rewrite script” to get your own; it does not use up a free rewrite.`)
      : timeline.writer === "offline" && !pasted
        ? `No AI writer is connected, so this draft is the ${styleName} sample story. Set LLM_API_KEY to get a script written about your topic.`
        : null;
  // the analysis found a format another style shows better: suggest it (the chosen style still works)
  const format = timeline.production?.format;
  const suited = format ? FORMAT_STYLES[format] ?? [] : [];
  const better = suited.length && !(suited as readonly string[]).includes(timeline.template) ? suited[0] : null;
  const FORMAT_NAME: Record<string, [string, string]> = { story: ["গল্প", "a story"], explainer: ["ব্যাখ্যামূলক ভিডিও", "an explainer"], process: ["কাজের ধাপ দেখানো ভিডিও", "a how-it-works explainer"], data: ["তথ্যের ভিডিও", "a data video"], fact: ["একটা তথ্যের ভিডিও", "a single-fact video"], ranking: ["সেরার তালিকা", "a ranking"], comparison: ["তুলনা", "a comparison"], timeline: ["ইতিহাসের ভিডিও", "a history timeline"], map: ["মানচিত্রের গল্প", "a map story"], myth: ["ভুল ধারণা ভাঙার ভিডিও", "a myth-vs-fact video"] };
  const cut = fitNote && (fitNote.exact
    ? say(`পুরো স্ক্রিপ্ট বলতে প্রায় ${n(fitNote.full)} সেকেন্ড লাগে, এই রিল প্রায় ${n(fitNote.now)} সেকেন্ডের। আপনার কথা হুবহু আছে, শুধু এই ${n(fitNote.lines.length)}টি লাইন বাদ গেছে:`, `Your script takes about ${fitNote.full} seconds to say; this reel is about ${fitNote.now}. Your words are kept exactly, and ${fitNote.lines.length === 1 ? "this line was" : `these ${fitNote.lines.length} lines were`} left out:`)
    : say(`পুরো স্ক্রিপ্ট বলতে প্রায় ${n(fitNote.full)} সেকেন্ড লাগে, এই রিল প্রায় ${n(fitNote.now)} সেকেন্ডের। তাই ছোট করা হয়েছে: গল্প আর শেষটা আপনার, কিন্তু সব লাইন নেই।`, `Your script takes about ${fitNote.full} seconds to say, far more than this reel's ${fitNote.now}. It was shortened: the story and the ending are yours, but not every line.`));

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
      if (!res.ok || !data.timeline) throw new Error(data.error);
      setTimeline(data.timeline);
      router.refresh(); // what cannot be shown is read again from the new script
      if (typeof data.rewritesLeft === "number") setRewritesLeft(data.rewritesLeft);
      setFeedback("");
      setMessage({ type: "ok", text: say("নতুন করে লেখা হয়েছে। আরেকবার পড়ে দেখুন।", "The script was rewritten. Read it through again.") });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setMessage({ type: "error", text: sayErr(err, say("নতুন করে লেখা গেল না। আবার চেষ্টা করুন।", "The rewrite failed. Try again.")) });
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
      if (!res.ok || !data.timeline) throw new Error(data.error);
      setTimeline(data.timeline);
      router.refresh(); // what cannot be shown is read again from the new script
      setRewritesLeft(MAX_REWRITES);
      setFeedback("");
      setStoryNote(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setStoryNote({ type: "error", text: sayErr(err, say("আরেকটা গল্প আনা গেল না। আবার চেষ্টা করুন।", "We could not get another story. Please try again.")) });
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
      if (!res.ok) throw new Error(data.error);
      router.push(`/studio/${projectId}`);
    } catch (err) {
      setMessage({ type: "error", text: sayErr(err, say("রিল বানানো শুরু করা গেল না। আবার চেষ্টা করুন।", "The reel could not be started. Try again.")) });
      setBusy(null);
    }
  }

  const canMake = credits > 0 || trialAvailable;
  const make = (
    <Button size="lg" className="w-full" onClick={makeReel} disabled={busy !== null || blocked !== null}>
      {busy === "make" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      {credits > 0 ? say("১ ক্রেডিটে রিল বানান", "Make my reel for 1 credit") : say("ফ্রি রিল বানান", "Make my free reel")}
    </Button>
  );
  const note = "mt-5 flex gap-3 rounded-[16px] border-2 border-ink bg-marigold/30 p-4 text-[16px] leading-snug";
  const divider = "border-t-2 border-dashed border-ink/20 pt-5";

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-10 pt-6">
      <Steps current={1} />
      <h1 className="mt-7 text-[clamp(30px,4vw,46px)] font-bold leading-[1.2]">{story ? say("আপনার গল্প", "Your story") : say("আপনার স্ক্রিপ্ট", "Your script")}</h1>
      <p className="mt-2 max-w-[38rem] text-[18px] text-muted-foreground">
        {say("পড়ে দেখুন। ভালো লাগলে রিল বানান, না হলে কী বদলাতে চান লিখুন।", "Read it through. If you like it, make the reel. If not, say what to change.")}
      </p>

      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section aria-labelledby="script-title" className="min-w-0">
          <h2 id="script-title" lang={timeline.language} className="text-[26px] font-extrabold leading-[1.25] sm:text-[32px]">{timeline.title}</h2>
          <p className="mt-1.5 text-[16px] text-muted-foreground">
            {[styleName, say(`প্রায় ${n(seconds)} সেকেন্ড`, `about ${seconds} seconds`), say(`${n(timeline.script?.sections.length || timeline.scenes.length)}টি দৃশ্য`, `${timeline.script?.sections.length || timeline.scenes.length} scenes`), ...(story?.genres.length ? [genrePrompt(story.genres, story.seconds, lang).replace(/^[^:]+: | \([^)]*\)$/g, "")] : [])].join(" · ")}
          </p>
          {story ? (
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <Button variant="secondary" onClick={another} disabled={busy !== null}>
                {busy === "another" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Shuffle className="h-4 w-4" />} {busy === "another" ? say("গল্প আনছি…", "Getting a story…") : say("আরেকটা গল্প দেখান", "Show me another story")}
              </Button>
              <span className="text-[14px] text-muted-foreground">{say("ফ্রি। এই গল্পটা আর ফিরে আসবে না।", "Free. This story will not come back.")}</span>
              {storyNote ? <p role={storyNote.type === "error" ? "alert" : "status"} className={cn("w-full text-[15px] font-semibold", storyNote.type === "error" ? "text-destructive" : "text-ink")}>{storyNote.text}</p> : null}
            </div>
          ) : null}
          {exact && !tooLong.length && !versions.length ? <p className="mt-3 flex items-center gap-2 text-[16px] font-semibold text-ink"><Check className="h-5 w-5 shrink-0 text-leaf" strokeWidth={3} aria-hidden /> {say("আপনার লেখা প্রতিটা কথা হুবহু আছে।", "Every word you wrote is here, unchanged.")}</p> : null}
          {writerNote ? <p role="note" className={note}><Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden /><span>{writerNote}</span></p> : null}
          {cut ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div><p>{cut}</p>{fitNote!.exact ? <ul className="mt-1.5 list-disc pl-5" lang={timeline.language}>{fitNote!.lines.map((l, i) => <li key={i}>{l}</li>)}</ul> : null}</div>
            </div>
          ) : null}
          {tooLong.length && short ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div>
                <p>{say("লেখাটা রিলে ধরানোর জন্য ছোট করা হয়েছে। গল্প আর চরিত্র একই, কিছু লাইন নতুন করে লেখা। পড়ে দেখুন, ঠিক আছে কি না।", "Your text was made shorter to fit the reel. The story and the people are the same; some lines are new. Read it to see that it is right.")}</p>
                <details className="mt-1.5 text-[15px]"><summary className="cursor-pointer font-semibold">{say("কোন কোন অংশ হুবহু নেই", "Which parts are not there word for word")}</summary><ul className="mt-1 list-disc space-y-1 pl-5" lang={timeline.language}>{tooLong.map((l, i) => <li key={i}>{l.text}</li>)}</ul></details>
              </div>
            </div>
          ) : tooLong.length ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div><p>{say("রিলে ধরে না বলে এগুলো বাদ গেছে:", "Left out, because the reel cannot hold them:")}</p><ul className="mt-1.5 list-disc pl-5" lang={timeline.language}>{tooLong.map((l, i) => <li key={i}>{l.text}</li>)}</ul></div>
            </div>
          ) : null}
          {versions.length ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div>
                <p>{say("আপনার লেখায় একই গল্প একাধিকভাবে লেখা ছিল। একটা রাখা হয়েছে, বাকিগুলো বাদ।", "Your text held more than one version of the same story. One is used, the others are left out.")}</p>
                <details className="mt-1.5 text-[15px]"><summary className="cursor-pointer font-semibold">{say("কী কী বাদ গেছে", "What was left out")}</summary><ul className="mt-1 list-disc space-y-1 pl-5" lang={timeline.language}>{versions.map((l, i) => <li key={i}>{l.text}</li>)}</ul></details>
              </div>
            </div>
          ) : null}
          {other.length ? (
            <details className="mt-4 text-[15px]">
              <summary className="cursor-pointer py-1 font-semibold text-ink">{say(`${n(other.length)}টি লেখা গল্পের অংশ নয়, তাই রিলে নেই`, `${other.length} ${other.length === 1 ? "piece" : "pieces"} of your text ${other.length === 1 ? "is" : "are"} not part of the story`)}</summary>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-muted-foreground">{other.map((l, i) => <li key={i} className="[overflow-wrap:anywhere]">{l.text}</li>)}</ul>
            </details>
          ) : null}
          {better ? (
            <p role="note" className="mt-5 rounded-[16px] border-2 border-dashed border-ink/30 p-4 text-[15px] leading-snug">
              {say(`এটা ${(FORMAT_NAME[format!] ?? FORMAT_NAME.explainer)[0]}। ${styleName} স্টাইলেও হবে, তবে এ রকম ভিডিও সাধারণত ${nameOf(better, lang)} স্টাইলে বেশি জমে। `, `This reads as ${(FORMAT_NAME[format!] ?? FORMAT_NAME.explainer)[1]}. It will work in ${styleName}, and ${nameOf(better, lang)} usually shows this kind of video best. `)}
              <Link href={`/studio/new?template=${better}`} onClick={() => { try { localStorage.setItem("reelbari:draft", JSON.stringify({ template: better, ...(story ? { from: "genre", genres: story.genres, storySeconds: story.seconds } : { topic, seconds }), language: timeline.language, aspectRatio: "9:16", savedAt: Date.now() })); } catch {} }} className="font-bold text-pink underline-offset-4 hover:underline">
                {say(`${nameOf(better, lang)} স্টাইলে বানান`, `Make it in ${nameOf(better, lang)}`)}
              </Link>
            </p>
          ) : null}
          {notShown.length && timeline.scenes.map((x) => x.shot).join() === initialTimeline.scenes.map((x) => x.shot).join() ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <ul className="min-w-0 space-y-1.5" lang={timeline.language}>{notShown.slice(0, 4).map((l) => <li key={l}>{l}</li>)}</ul>
            </div>
          ) : null}
          <div lang={timeline.language} className={cn("relative mt-5 transition-opacity", (busy === "rewrite" || busy === "another") && "pointer-events-none opacity-40")} aria-busy={busy === "rewrite" || busy === "another"}>
            <ScriptScenes timeline={timeline} />
          </div>
        </section>

        <aside className="space-y-5 rounded-[24px] border-[3px] border-ink bg-card p-5 shadow-[6px_6px_0_#1a1033] sm:p-6 lg:sticky lg:top-24">
          <div>
            <h2 className="text-[21px] font-bold">{canMake ? say("পছন্দ হয়েছে?", "Happy with it?") : say("রিল বানাতে ক্রেডিট লাগবে", "A reel needs a credit")}</h2>
            <p className="mt-1 text-[16px] text-ink">
              {credits > 0
                ? say(`এই রিলে ১ ক্রেডিট লাগবে, আপনার আছে ${n(credits)}টি। পরে আরও দুবার বদলাতে পারবেন, বাড়তি খরচ ছাড়া।`, `This reel takes 1 credit; you have ${credits}. You can ask for changes twice afterwards at no extra cost.`)
                : trialAvailable
                  ? say("আপনার প্রথম রিল ফ্রি: প্রায় ৩০ সেকেন্ড, ছোট একটা ওয়াটারমার্ক থাকবে। পরে দুবার বদলাতেও পারবেন।", "Your first reel is free: about 30 seconds, with a small watermark. You can ask for changes twice.")
                  : say("আপনার ফ্রি রিলটি নেওয়া হয়ে গেছে, আর এখন কোনো ক্রেডিট নেই। স্ক্রিপ্টটা জমা থাকবে: ক্রেডিট কিনে যেকোনো সময় বানাতে পারবেন।", "Your free reel is used and you have no credits. This script stays saved: buy credits and make it any time.")}
            </p>
            {canMake ? (
              <>
                <div className="mt-4">{make}</div>
                {blocked ? <p className="mt-3 text-[15px] font-semibold text-ink">{sayErr(blocked)}</p> : null}
                <p className="mt-3 text-[14px] text-muted-foreground">{say(`ভিডিও ফাইল ${n(VIDEO_KEEP_HOURS)} ঘণ্টা থাকে, তাই তৈরি হলেই ডাউনলোড করুন। স্ক্রিপ্ট থেকে যায়।`, `The video file is kept for ${VIDEO_KEEP_HOURS} hours, so download it when it is ready. The script stays.`)}</p>
              </>
            ) : <Link href="/pricing" className={buttonVariants({ size: "lg", variant: "ink", className: "mt-4 w-full" })}>{say("ক্রেডিট কিনুন", "Buy credits")}</Link>}
            {message?.type === "error" ? <p role="alert" className="mt-3 text-[15px] font-semibold text-destructive">{message.text}</p> : null}
          </div>

          <div className={divider}>
            <Label htmlFor="changes" className="text-[17px]">{say("কী বদলাতে চান?", "What should change?")}</Label>
            <Textarea
              id="changes"
              rows={3}
              maxLength={600}
              className="mt-2"
              placeholder={say("যেমন: আরও মজার করুন, বাক্য ছোট করুন, শেষে একটা প্রশ্ন দিন", "For example: make it funnier, shorter sentences, end with a question")}
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              disabled={busy !== null || rewritesLeft === 0}
            />
            {issues.length && rewritesLeft > 0 ? (
              <details className="mt-2 text-[15px]">
                <summary className="cursor-pointer py-1 font-semibold text-ink">{say(`আমাদের ${n(issues.length)}টি পরামর্শ`, `${issues.length} ${issues.length === 1 ? "suggestion" : "suggestions"} from us`)}</summary>
                <ul className="mt-1 list-disc space-y-1 pl-5 text-ink">{issues.map((t) => <li key={t}>{t}</li>)}</ul>
                <button type="button" className="mt-2 cursor-pointer font-bold text-pink underline-offset-4 hover:underline" onClick={() => setFeedback(issues.join("\n").slice(0, 600))} disabled={busy !== null}>{say("এগুলো বক্সে বসান", "Put these in the box")}</button>
              </details>
            ) : null}
            <Button variant="secondary" className="mt-3 w-full" onClick={rewrite} disabled={busy !== null || rewritesLeft === 0}>
              {busy === "rewrite" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
              {busy === "rewrite" ? say("লেখা হচ্ছে…", "Rewriting your script…") : say("আবার লিখুন", "Rewrite script")}
            </Button>
            <p className="mt-2 text-[14px] text-muted-foreground">
              {busy === "rewrite" ? (timeline.left ? say("সাধারণত এক মিনিটের কম লাগে। পেজটা খোলা রাখুন।", "This usually takes less than a minute. Keep this page open.") : say("এক থেকে তিন মিনিট লাগে। পেজটা খোলা রাখুন।", "This takes one to three minutes. Keep this page open."))
                : rewritesLeft > 0
                  ? say(`ফ্রি, আর ${n(rewritesLeft)} বার। বক্স খালি রাখলে পুরোটা নতুন করে লেখা হবে।`, `Free, ${rewritesLeft} of ${MAX_REWRITES} left. Leave the box empty for a fresh take.`)
                  : say(`${n(MAX_REWRITES)} বার লেখার সুযোগ শেষ। এই স্ক্রিপ্টেই রিল বানান, অথবা নতুন করে শুরু করুন।`, `You have used all ${MAX_REWRITES} rewrites. Make the reel, or start a new one.`)}
            </p>
            {message?.type === "ok" ? <p role="status" className="mt-2 text-[15px] font-bold text-ink">{message.text}</p> : null}
            {rewritesLeft === 0 ? <Link href="/studio/new" className="mt-1 inline-block text-[15px] font-bold text-pink underline-offset-4 hover:underline">{say("নতুন রিল শুরু করুন", "Start a new reel")}</Link> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
