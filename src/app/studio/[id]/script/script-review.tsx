"use client";
import { VIDEO_KEEP_HOURS } from "@/lib/render/expiry";
import { Check, Info, Loader2, RotateCcw, Shuffle, Sparkles, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { FilmEditor, LeftList } from "@/components/studio/film-editor";
import { ScriptScenes } from "@/components/studio/script-scenes";
import { Steps } from "@/components/studio/steps";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label, Textarea } from "@/components/ui/input";
import { approvalBlock, leftOut, readInput, readPasted, saysExactly, scriptFit } from "@/lib/director/plan";
import { review } from "@/lib/director/direct";
import { MAX_REWRITES, saidBy } from "@/lib/script";
import { allTheirs, longest, MOST_ROWS, putBack, rowsOf, rowsSeconds, sameRows, speakersOf, takeOut, tooLongNow, type Edited, type Row } from "@/lib/script/edit";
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
  const [busy, setBusy] = useState<null | "rewrite" | "make" | "another" | "exact">(null);
  const [storyNote, setStoryNote] = useState<{ type: "error" | "ok"; text: string } | null>(null);
  const [message, setMessage] = useState<{ type: "error" | "ok"; text: string } | null>(null);

  // ── What the owner changes by hand: shown at once, saved behind it, undone one step at a time. ──
  const film = !!timeline.left;
  const [edit, setEdit] = useState<Edited>(() => ({ rows: rowsOf(initialTimeline), left: initialTimeline.left ?? [] }));
  const [undo, setUndo] = useState<Edited[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** the draft as the server has it, and the saves still on their way, one after another */
  const stored = useRef(initialTimeline), queue = useRef<Promise<boolean>>(Promise.resolve(true)), latest = useRef(edit);
  const take = (t: SceneTimeline) => { stored.current = t; const e = { rows: rowsOf(t), left: t.left ?? [] }; latest.current = e; setTimeline(t); setEdit(e); };
  const save = (): Promise<boolean> => (queue.current = queue.current.then(async () => {
    const now = latest.current, was = rowsOf(stored.current); if (sameRows(was, now.rows) && JSON.stringify(stored.current.left ?? []) === JSON.stringify(now.left)) { setSaveError(null); return true; }
    try {
      const res = await fetch(`/api/projects/${projectId}/edit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ was, rows: now.rows, left: now.left }) });
      const data = (await res.json()) as { timeline?: SceneTimeline; error?: string }; if (!res.ok || !data.timeline) throw new Error(data.error);
      if (latest.current === now) take(data.timeline); else { stored.current = data.timeline; setTimeline(data.timeline); }
      setSaveError(null); return true;
    } catch (e) { setSaveError(sayErr(e, say("বদলটা রাখা গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।", "Your change was not saved. Check your connection and try again."))); return false; }
  }));
  const change = (next: Edited, back = true) => { const before = latest.current; /* (read now: React runs the updater later) */ if (back) setUndo((u) => [...u.slice(-29), before]); latest.current = next; setEdit(next); void save(); };
  const undoLast = () => { const e = undo.at(-1); if (!e) return; setUndo(undo.slice(0, -1)); setOpen(null); change(e, false); };
  const people = useMemo(() => speakersOf(timeline), [timeline]);
  const saveRow = (r: Row) => { if (!sameRows(edit.rows.filter((x) => x.id === r.id), [r])) change({ ...edit, rows: edit.rows.map((x) => (x.id === r.id ? r : x)) }); };
  const bringBack = (k: number) => { const { id, ...next } = putBack(edit, k, people); if (id) { change(next); setOpen(id); } };

  const seconds = Math.round(film ? rowsSeconds(timeline, edit.rows) : timeline.scenes.reduce((sum, s) => sum + s.durationSec, 0));
  const limit = longest(credits), over = film && (credits > 0 || trialAvailable) && tooLongNow(seconds, limit);
  // the director's checks on this draft (the same ones whoever wrote it)
  const issues = useMemo(() => review(timeline).issues.map((x) => sayNote(x, lang)).filter((x): x is string => !!x), [timeline, lang]);
  const styleName = nameOf(timeline.template, lang);
  const pasted = timeline.production?.input ? timeline.production.input === "script" : readPasted(topic).kind === "script";
  // a pasted script longer than the reel: say exactly which of their lines were left out
  const fitNote = useMemo(() => (timeline.writer === "ai" && timeline.template !== "toon" ? leftOut(topic, timeline) : null), [topic, timeline]);
  // said only when it is true of what is on the page: after a rewrite the words may be the writer's
  const exact = useMemo(() => film ? timeline.production?.input === "script" && !edit.left.some((l) => l.why === "you") && allTheirs(edit.rows, topic) : timeline.template !== "toon" && timeline.production?.input === "script" && saysExactly(timeline.scenes, scriptFit(readInput(topic, "script"), 1e4).lines), [topic, timeline, film, edit]);
  // what of a pasted text is not in the film, as the reader (src/lib/script) says it
  const left = edit.left.map((l, k) => ({ ...l, k })), tooLong = left.filter((l) => l.why === "too long"), versions = left.filter((l) => l.why === "version"), yours = left.filter((l) => l.why === "you"), other = left.filter((l) => !["too long", "version", "you"].includes(l.why));
  // what they wished for the whole film, in their own words
  const wish = film && timeline.production?.input === "script" ? timeline.direction?.trim() : "";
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
    // what they changed by hand is part of what is rewritten
    if (film && !(await save())) { setBusy(null); return; }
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
      take(data.timeline); setUndo([]); setOpen(null);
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
      take(data.timeline); setUndo([]); setOpen(null);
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
    if (film && !(await save())) { setBusy(null); return; }
    try {
      const res = await fetch(`/api/projects/${projectId}/approve?background=1`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ said: saidBy(film ? stored.current : timeline) }) });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error);
      router.push(`/studio/${projectId}`);
    } catch (err) {
      setMessage({ type: "error", text: sayErr(err, say("রিল বানানো শুরু করা গেল না। আবার চেষ্টা করুন।", "The reel could not be started. Try again.")) });
      setBusy(null);
    }
  }

  /** the idea's own sentences, told as they stand, instead of the story we wrote from it: a new draft */
  async function exactly() {
    setBusy("exact"); setMessage(null);
    try {
      const res = await fetch("/api/generate", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ topic, template: timeline.template, language: timeline.language, targetSeconds: 30, as: "script" }) });
      const data = (await res.json()) as { id?: string; error?: string }; if (!res.ok || !data.id) throw new Error(data.error); router.push(`/studio/${data.id}/script`);
    } catch (e) { setMessage({ type: "error", text: sayErr(e) }); setBusy(null); }
  }

  const canMake = credits > 0 || trialAvailable;
  const make = (
    <Button size="lg" className="w-full" onClick={makeReel} disabled={busy !== null || blocked !== null || over || open !== null}>
      {busy === "make" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      {credits > 0 ? say("১ ক্রেডিটে রিল বানান", "Make my reel for 1 credit") : say("ফ্রি রিল বানান", "Make my free reel")}
    </Button>
  );
  const wait = over ? say(`গল্পটা এখন ${n(seconds)} সেকেন্ডের, রিলে ধরে ${n(limit)}। কিছু বাদ দিন।`, `The film is now ${seconds} seconds and the reel holds ${limit}. Leave something out.`) : open !== null ? say("আগে খোলা অংশটায় “ঠিক আছে” চাপুন।", "First press “Done” in the part you opened.") : null;
  const note = "mt-5 flex gap-3 rounded-[16px] border-2 border-ink bg-marigold/30 p-4 text-[16px] leading-snug";
  const backList = (l: typeof left) => <div lang={timeline.language}><LeftList items={l} onBack={bringBack} full={edit.rows.length >= MOST_ROWS} disabled={busy !== null || open !== null} /></div>;
  const divider = "border-t-2 border-dashed border-ink/20 pt-5";

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-10 pt-6">
      <Steps current={1} />
      <h1 className="mt-7 text-[clamp(30px,4vw,46px)] font-bold leading-[1.2]">{story ? say("আপনার গল্প", "Your story") : film ? say("আপনার রিল এমন হবে", "This is your reel") : say("আপনার স্ক্রিপ্ট", "Your script")}</h1>
      <p className="mt-2 max-w-[38rem] text-[18px] text-muted-foreground">
        {film ? say("পড়ে দেখুন। কোথাও ভুল থাকলে সেটায় চাপ দিয়ে ঠিক করুন।", "Read it through. If something is wrong, tap it and put it right.") : say("পড়ে দেখুন। ভালো লাগলে রিল বানান, না হলে কী বদলাতে চান লিখুন।", "Read it through. If you like it, make the reel. If not, say what to change.")}
      </p>

      <div className="mt-7 grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section aria-labelledby="script-title" className="min-w-0">
          <h2 id="script-title" lang={timeline.language} className="text-[26px] font-extrabold leading-[1.25] sm:text-[32px]">{timeline.title}</h2>
          <p className="mt-1.5 text-[16px] text-muted-foreground">
            {[styleName, say(`প্রায় ${n(seconds)} সেকেন্ড`, `about ${seconds} seconds`), ...(film ? [] : [say(`${n(timeline.script?.sections.length || timeline.scenes.length)}টি দৃশ্য`, `${timeline.script?.sections.length || timeline.scenes.length} scenes`)]), ...(story?.genres.length ? [genrePrompt(story.genres, story.seconds, lang).replace(/^[^:]+: | \([^)]*\)$/g, "")] : [])].join(" · ")}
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
              <div className="min-w-0 flex-1">
                <p>{say("লেখাটা রিলে ধরানোর জন্য ছোট করা হয়েছে। গল্প আর চরিত্র একই, কিছু লাইন নতুন করে লেখা। পড়ে দেখুন, ঠিক আছে কি না।", "Your text was made shorter to fit the reel. The story and the people are the same; some lines are new. Read it to see that it is right.")}</p>
                <details className="mt-1.5 text-[15px]"><summary className="cursor-pointer py-1 font-semibold">{say("কোন কোন অংশ হুবহু নেই", "Which parts are not there word for word")}</summary>{backList(tooLong)}</details>
              </div>
            </div>
          ) : tooLong.length ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1"><p>{say("রিলে ধরে না বলে এগুলো বাদ গেছে:", "Left out, because the reel cannot hold them:")}</p>{backList(tooLong)}</div>
            </div>
          ) : null}
          {versions.length ? (
            <div role="note" className={note}>
              <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
              <div className="min-w-0 flex-1">
                <p>{say("আপনার লেখায় একই গল্প একাধিকভাবে লেখা ছিল। একটা রাখা হয়েছে, বাকিগুলো বাদ।", "Your text held more than one version of the same story. One is used, the others are left out.")}</p>
                <details className="mt-1.5 text-[15px]"><summary className="cursor-pointer py-1 font-semibold">{say("কী কী বাদ গেছে", "What was left out")}</summary>{backList(versions)}</details>
              </div>
            </div>
          ) : null}
          {wish ? <p className="mt-4 text-[16px] text-ink"><b>{say("আপনার ইচ্ছা:", "Your wishes:")}</b> {wish} <span className="text-muted-foreground">{say("(ভিডিওতে বলা হবে না, আমরা মানার চেষ্টা করব)", "(not said in the video; we try to follow it)")}</span></p> : null}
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
            {film ? <FilmEditor timeline={timeline} rows={edit.rows} open={open} onOpen={setOpen} onSave={saveRow} onRemove={(id) => change(takeOut(edit, id, people))} disabled={busy !== null || open !== null} /> : <ScriptScenes timeline={timeline} />}
          </div>
          {film && (yours.length || other.length) ? (
            <details className="mt-4 text-[15px]">
              <summary className="cursor-pointer py-2 text-[16px] font-semibold text-ink">{say(`বাদ আছে ${n(yours.length + other.length)}টি অংশ`, `Left out: ${yours.length + other.length}`)}</summary>
              {backList([...yours, ...other])}
            </details>
          ) : null}
          {film && timeline.production?.input === "idea" && !story && topic.trim().split(/\s+/).length <= limit * 2 ? (
            <button type="button" onClick={exactly} disabled={busy !== null} className="mt-4 min-h-11 cursor-pointer text-left text-[16px] font-bold text-pink underline-offset-4 hover:underline disabled:opacity-45">{busy === "exact" ? say("এক মুহূর্ত…", "One moment…") : say("গল্প চাই না, আমার লেখাটাই হুবহু বলা হোক", "No story, please: say exactly what I wrote")}</button>
          ) : null}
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
                <div className={cn("mt-4", film && "hidden lg:block")}>{make}</div>
                {wait ? <p className="mt-3 text-[15px] font-semibold text-ink">{wait}</p> : null}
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
      {film ? (
        <div className="sticky bottom-0 z-20 -mx-5 mt-8 border-t-[3px] border-ink bg-background px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-3 lg:bottom-5 lg:mx-0 lg:w-fit lg:max-w-[44rem] lg:border-0 lg:bg-transparent lg:p-0">
          {saveError ? <p role="alert" className="mb-2 text-[15px] font-semibold text-destructive">{saveError} <button type="button" onClick={() => void save()} className="cursor-pointer underline underline-offset-4">{say("আবার চেষ্টা করুন", "Try again")}</button></p> : null}
          {wait && canMake ? <p role="status" className="mb-2 text-[15px] font-semibold text-ink lg:hidden">{wait}</p> : null}
          <div className="flex items-center gap-3">
            {undo.length ? <Button type="button" variant="secondary" size="lg" className="shrink-0 px-4" onClick={undoLast} disabled={busy !== null || open !== null}><Undo2 className="h-5 w-5" aria-hidden /><span className="max-[389px]:sr-only">{say("ফেরত", "Undo")}</span></Button> : null}
            <div className="min-w-0 flex-1 lg:hidden">{canMake ? make : <Link href="/pricing" className={buttonVariants({ size: "lg", variant: "ink", className: "w-full" })}>{say("ক্রেডিট কিনুন", "Buy credits")}</Link>}</div>
          </div>
          {message?.type === "error" ? <p role="alert" className="mt-2 text-[15px] font-semibold text-destructive lg:hidden">{message.text}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
