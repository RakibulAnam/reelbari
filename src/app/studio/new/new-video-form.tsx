"use client";
import { Sparkles } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AuthSheet } from "@/components/auth/auth-sheet";
import { useSay } from "@/components/lang";
import { ScriptReading } from "@/components/studio/script-reading";
import { Steps } from "@/components/studio/steps";
import { StoryChoice, StoryFromToggle, type StoryFrom } from "@/components/studio/story-choice";
import { StylePicker } from "@/components/studio/style-picker";
import { Writing } from "@/components/studio/writing";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import { readInput, scriptFit, type InputAs } from "@/lib/director/plan";
import { checkIdea } from "@/lib/guard";
import { GENRES, genrePrompt, type Genre, type StorySeconds } from "@/lib/stock/genres";
import { styleName } from "@/lib/ui/styles";
import { cn } from "@/lib/utils";
import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "@/remotion/meta";
import { canonicalTemplate, LAUNCH_TEMPLATES, type ArtStyle, type AspectRatio, type Language } from "@/remotion/schema";

const DRAFT_KEY = "reelbari:draft";
type Draft = { template: string; topic: string; aspectRatio: AspectRatio; language: Language; seconds: number; as?: InputAs; from?: StoryFrom; genres?: Genre[]; storySeconds?: StorySeconds; savedAt: number };

export function NewVideoForm({
  onTrial,
  llmConfigured,
  initialTemplate,
  signedIn: signedInProp,
  demo,
  spent,
}: {
  /** no credit and the free reel is used: scripts can still be written, a reel needs a credit */
  spent: boolean;
  onTrial: boolean;
  llmConfigured: boolean;
  initialTemplate?: string;
  signedIn: boolean;
  demo: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [signedIn, setSignedIn] = useState(signedInProp);
  const [authOpen, setAuthOpen] = useState(false);
  const [restored, setRestored] = useState(false);
  const [template, setTemplate] = useState<ArtStyle>(
    (LAUNCH_TEMPLATES as readonly string[]).includes(canonicalTemplate(initialTemplate ?? "")) ? (canonicalTemplate(initialTemplate ?? "") as ArtStyle) : LAUNCH_TEMPLATES[0],
  );
  const [topic, setTopic] = useState("");
  // Reels only: every video is tall 9:16.
  const aspectRatio: AspectRatio = "9:16";
  const { t, n, bn, lang, err } = useSay();
  const [language, setLanguage] = useState<Language>(lang);
  const [seconds, setSeconds] = useState(30);
  // their own script, or a story from us: then the kinds and the length are all we ask
  const [from, setFrom] = useState<StoryFrom>("script");
  const [genres, setGenres] = useState<Genre[]>([]);
  const [storySeconds, setStorySeconds] = useState<StorySeconds>(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const idea = useMemo(() => checkIdea(topic), [topic]);
  // how the text is read: by the same code as the server, unless the user switched it
  const [as, setAs] = useState<InputAs | undefined>(undefined);
  // the yes to leaving lines out belongs to the text it was given for
  const [cutFor, setCutFor] = useState<string | null>(null);
  const cutOk = cutFor === topic;
  const limit = onTrial ? TRIAL_MAX_SEC : MAX_REEL_SEC;
  const reading = useMemo(() => readInput(topic, as), [topic, as]);
  const fit = useMemo(() => (reading.kind === "script" ? scriptFit(reading, limit) : null), [reading, limit]);
  const isScript = reading.kind === "script";
  const ready = idea.ok && (!fit || (reading.lines.length > 0 && !fit.tooManyPeople && (fit.fits || (fit.canCut && cutOk))));
  /** People ahead in line while the script waits for its turn (0 or null: it is being written). */
  const [waiting, setWaiting] = useState<number | null>(null);
  // say what is wrong only once they have typed something; an empty box just keeps the button off
  const showIdeaProblem = !idea.ok && topic.trim().length > 0;

  // ── Draft: everything the visitor picks is kept in this browser, so signing in loses nothing. ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<Draft>;
        const saved = d.template ? canonicalTemplate(d.template) : null;
        if (!initialTemplate && saved && (LAUNCH_TEMPLATES as readonly string[]).includes(saved)) setTemplate(saved as ArtStyle);
        if (typeof d.topic === "string") setTopic(d.topic);
        if (d.language === "bn" || d.language === "en") setLanguage(d.language);
        if (typeof d.seconds === "number") setSeconds(d.seconds);
        if (d.as === "script" || d.as === "idea") setAs(d.as);
        if (d.from === "genre") setFrom("genre");
        if (Array.isArray(d.genres)) setGenres(GENRES.filter((g) => d.genres!.includes(g)));
        if (d.storySeconds === 70) setStorySeconds(70);
      }
    } catch {
      /* ignore a broken draft */
    }
    setRestored(true);
  }, [initialTemplate]);

  // Save only after the stored draft has been applied, so a first render with defaults can't overwrite it.
  useEffect(() => {
    if (!restored) return;
    const d: Draft = { template, topic, aspectRatio, language, seconds, as, from, genres, storySeconds, savedAt: Date.now() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  }, [restored, template, topic, aspectRatio, language, seconds, as, from, genres, storySeconds]);

  const generate = useCallback(async (d?: Draft) => {
    const cur: Draft = d ?? { template, topic, aspectRatio, language, seconds, as, savedAt: Date.now() };
    setLoading(true);
    window.scrollTo({ top: 0 });
    // while the request runs, the page asks for its place in line and shows it
    const ticket = crypto.randomUUID();
    const poll = setInterval(() => void fetch(`/api/generate?ticket=${ticket}`).then((r) => r.json()).then((d: { ahead?: number | null }) => setWaiting(d.ahead ?? null)).catch(() => undefined), 3000);
    setError(null);
    setQuestion(null);
    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          topic: cur.topic,
          template: cur.template,
          aspectRatio: "9:16",
          language: cur.language,
          targetSeconds: cur.seconds,
          // exactly the reading that was on the screen, and the yes to leaving out the lines shown there
          as: readInput(cur.topic, cur.as).kind === "script" ? "script" : "idea",
          cutOk,
          ticket,
        }),
      });
      const data = (await res.json()) as { id?: string; error?: string; question?: string };
      if (res.status === 401) {
        setLoading(false);
        setSignedIn(false);
        setAuthOpen(true);
        return;
      }
      if (res.status === 422 && data.question) {
        // the AI could not tell what the user wants: ask them, and let them add it to their text
        setQuestion(data.question);
        setLoading(false);
        return;
      }
      if (!res.ok || !data.id) throw new Error(data.error);
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/studio/${data.id}/script`);
    } catch (e) {
      setError(err(e));
      setLoading(false);
    } finally {
      clearInterval(poll);
      setWaiting(null);
    }
  }, [template, topic, aspectRatio, language, seconds, as, cutOk, router, err]);

  // ── No script: one press gets a story (a ready one at once, or one written now) and opens its script page. ──
  const getStory = useCallback(async () => {
    setLoading(true); setError(null); window.scrollTo({ top: 0 });
    const ticket = crypto.randomUUID();
    const poll = setInterval(() => void fetch(`/api/generate?ticket=${ticket}`).then((r) => r.json()).then((d: { ahead?: number | null }) => setWaiting(d.ahead ?? null)).catch(() => undefined), 3000);
    try {
      const res = await fetch("/api/stock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ template, language, seconds: onTrial ? 30 : storySeconds, genres, ticket }) });
      const data = (await res.json()) as { id?: string; error?: string };
      if (res.status === 401) { setLoading(false); setSignedIn(false); setAuthOpen(true); return; }
      if (!res.ok || !data.id) throw new Error(data.error);
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/studio/${data.id}/script`);
    } catch (e) {
      setError(err(e, t("গল্প আনা গেল না। আবার চেষ্টা করুন।", "We could not get a story. Please try again.")));
      setLoading(false);
    } finally { clearInterval(poll); setWaiting(null); }
  }, [template, language, onTrial, storySeconds, genres, router, err, t]);

  // Back from a magic link (or email confirmation): everything they chose is here again, one press away.
  const back = signedIn && params.get("resume") === "1";

  function onAuthed() {
    setAuthOpen(false);
    setSignedIn(true);
    router.refresh(); // header shows the account
    if (from === "genre") void getStory();
    else void generate();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || (from === "script" && !ready)) return;
    if (!signedIn) {
      setAuthOpen(true);
      return;
    }
    if (from === "genre") return void getStory();
    void generate();
  }

  const shownTopic = topic.trim();
  const scriptLength = fit ? (fit.fits ? fit.fullSeconds : fit.seconds) : 0;
  const reelSeconds = n(Math.max(10, Math.round(scriptLength)));

  if (loading) return <div className="mt-6"><Steps current={0} /><Writing template={template} what={from === "genre" ? "story" : isScript ? "script" : "idea"} ahead={waiting} /></div>;

  return (
    <form onSubmit={submit} className="mt-6 space-y-9">
      <div>
        <Steps current={0} />
        {spent ? (
          <p role="note" className="mt-6 max-w-[44rem] rounded-[16px] border-[3px] border-ink bg-marigold px-4 py-3 text-[16px] font-semibold text-ink">
            {t("আপনার ফ্রি রিলটি নেওয়া হয়ে গেছে, আর ক্রেডিট নেই। স্ক্রিপ্ট লিখতে পারবেন, রিল বানাতে একটা ক্রেডিট লাগবে।", "Your free reel is used and you have no credits. You can still write scripts; making a reel takes one credit.")}{" "}
            <Link href="/pricing" className="underline underline-offset-4">{t("দাম দেখুন", "See the prices")}</Link>
          </p>
        ) : null}
        {back ? <p role="status" className="mt-6 text-[16px] font-semibold text-ink">{t("সাইন ইন হয়েছে। আপনার লেখা আর পছন্দ সব আগের মতোই আছে।", "You are signed in. What you wrote and chose is still here.")}</p> : null}
        <div className="mt-7"><StoryFromToggle value={from} onChange={(v) => { setFrom(v); setError(null); }} bn={bn} /></div>
        <h1 className="mt-7 text-[clamp(32px,4.4vw,52px)] font-bold leading-[1.2]">{from === "genre" ? t("গল্প আমরা দেব", "We bring the story") : t("আপনার স্ক্রিপ্ট দিন", "Paste your script")}</h1>
        <p className="mt-2 max-w-[36rem] text-[18px] text-muted-foreground">
          {from === "genre" ? t("কিছু লিখতে হবে না। বেছে নিন, গল্প পড়ুন, ভালো লাগলে রিল বানান।", "Nothing to type. Choose, read the story, and make the reel if you like it.") : t("আপনার লেখা প্রতিটা কথা হুবহু থাকবে। এক লাইনের আইডিয়া লিখলেও চলবে।", "Every word you wrote stays as it is. A one-line idea works too.")}
        </p>
      </div>
      {from === "genre" ? <StoryChoice genres={genres} onGenres={setGenres} seconds={storySeconds} onSeconds={setStorySeconds} onTrial={onTrial} bn={bn} /> : <div className="space-y-2.5">
        <Label htmlFor="topic" className="text-[17px]">{t("আপনার স্ক্রিপ্ট", "Your script")}</Label>
        <Textarea
          id="topic"
          lang={language}
          rows={8}
          className="text-[17px] leading-relaxed"
          placeholder={language === "bn" ? "বস: কাল কিন্তু ছুটি নাই।\nরাফি: স্যার, কাল তো শুক্রবার!\nবস: তাহলে অর্ধেক দিন আসো।" : "Boss: No holiday tomorrow.\nRafi: Sir, tomorrow is Friday!\nBoss: Then come for half the day."}
          value={topic}
          onChange={(e) => { setTopic(e.target.value); setQuestion(null); if (!e.target.value.trim()) setAs(undefined); }}
          maxLength={4000}
          aria-describedby="topic-help"
          aria-invalid={showIdeaProblem || undefined}
        />
        {idea.ok ? <ScriptReading reading={reading} fit={fit} limit={limit} language={language} onSwitch={setAs} onLanguage={setLanguage} cutOk={cutOk} onCutOk={(v) => setCutFor(v ? topic : null)} /> : null}
        {question ? (
          <p role="alert" className="rounded-[14px] border-2 border-ink bg-marigold/30 px-3 py-2 text-[15px] text-ink">
            <span className="font-bold">{t("আরেকটা কথা জানা দরকার: ", "One more thing we need to know: ")}</span>{question} {t("ওপরের লেখায় যোগ করে আবার চাপুন।", "Add it to your text and press again.")}
          </p>
        ) : null}
        <p id="topic-help" className={cn("text-[14px]", showIdeaProblem ? "font-semibold text-destructive" : "text-muted-foreground")}>
          {showIdeaProblem && !idea.ok ? err(idea.reason) : t("কে বলছে তা লাইনের শুরুতে লিখুন, যেমন “রাফি: …”। নাম না থাকলেও চলবে।", "Start a line with who says it, like “Rafi: …”. Lines without names work too.")}
        </p>
        {!llmConfigured ? <p className="text-[13px] text-ink">No LLM_API_KEY is set, so you will get a demo storyboard.</p> : null}
      </div>}

      <StylePicker value={template} onChange={setTemplate} />

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="lang" className="text-[17px]">{t("রিলের ভাষা", "Language of the reel")}</Label>
          <Select id="lang" value={language} onChange={(e) => setLanguage(e.target.value as Language)}>
            <option value="bn">{t("বাংলা", "Bangla")}</option>
            <option value="en">{t("ইংরেজি", "English")}</option>
          </Select>
        </div>
        {from === "genre" ? null : <div className="space-y-2">
          {isScript && idea.ok ? (
            <>
              <p className="text-[17px] font-bold text-foreground">{t("কত বড়", "Length")}</p>
              <p className="flex min-h-11 items-center text-[16px] text-ink">{t(`প্রায় ${reelSeconds} সেকেন্ড, আপনার স্ক্রিপ্ট যতটুকু`, `About ${reelSeconds} seconds, as long as your script`)}</p>
            </>
          ) : onTrial ? (
            <>
              <p className="text-[17px] font-bold text-foreground">{t("কত বড়", "Length")}</p>
              <p className="flex min-h-11 items-center text-[16px] text-ink">{t(`প্রায় ${n(TRIAL_MAX_SEC)} সেকেন্ড (ফ্রি রিল)`, `About ${TRIAL_MAX_SEC} seconds (the free reel)`)}</p>
            </>
          ) : (
            <>
              <Label htmlFor="secs" className="text-[17px]">{t(`কত বড়: প্রায় ${n(seconds)} সেকেন্ড`, `Length: about ${seconds} seconds`)}</Label>
              <input id="secs" type="range" min={15} max={MAX_REEL_SEC} step={5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="h-11 w-full accent-primary" />
            </>
          )}
        </div>}
      </div>

      <div>
        {error ? <p role="alert" className="mb-4 max-w-[44rem] rounded-[14px] border-2 border-destructive bg-card px-4 py-3 text-[16px] font-semibold text-destructive">{error}</p> : null}
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={!restored || (from === "script" && !ready)}>
          <Sparkles className="h-4 w-4" /> {from === "genre" ? t("গল্প দেখান", "Show me a story") : isScript && idea.ok ? t("স্ক্রিপ্ট সাজান", "Prepare my script") : t("স্ক্রিপ্ট লিখুন", "Write my script")}
        </Button>
        <p className="mt-3 text-[15px] text-muted-foreground">{from === "script" && !topic.trim() ? t("শুরু করতে ওপরের বাক্সে স্ক্রিপ্ট বা এক লাইনের আইডিয়া লিখুন। ", "To begin, write a script or a one-line idea in the box above. ") : null}{signedIn ? t("এটা ফ্রি। আগে স্ক্রিপ্ট পড়বেন, তারপর রিল।", "This is free. You read the script first; the reel comes after.") : t("এটা ফ্রি। এরপর সাইন ইন করতে হবে, আপনার লেখা থেকে যাবে।", "This is free. Next you sign in; what you wrote stays.")}</p>
      </div>
      <AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthed={onAuthed}
        demo={demo}
        resumePath="/studio/new?resume=1"
        summary={{
          templateId: template,
          templateName: styleName(template, lang),
          topic: from === "genre" ? genrePrompt(genres, onTrial ? 30 : storySeconds, lang) : shownTopic,
        }}
      />
    </form>
  );
}
