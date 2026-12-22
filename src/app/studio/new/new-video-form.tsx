"use client";
import { ArrowLeft, ArrowRight, BookOpen, Clapperboard, Flower2, Gamepad2, Loader2, MessageCircle, Moon, PencilLine, Sparkles, PersonStanding, Shapes, Volume2, VolumeX, Zap } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthSheet } from "@/components/auth/auth-sheet";
import { FormatScreen } from "@/components/studio/format-screen";
import { ScriptReading } from "@/components/studio/script-reading";
import { Steps } from "@/components/studio/steps";
import { StoryChoice, StoryFromToggle, type StoryFrom } from "@/components/studio/story-choice";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import { readInput, scriptFit, type InputAs } from "@/lib/director/plan";
import { checkIdea } from "@/lib/guard";
import { GENRES, genrePrompt, type Genre, type StorySeconds } from "@/lib/stock/genres";
import { playSample, useSound } from "@/lib/sound-pref";
import { cn } from "@/lib/utils";
import { MAX_REEL_SEC, TRIAL_MAX_SEC } from "@/remotion/meta";
import { canonicalTemplate, LAUNCH_TEMPLATES, TEMPLATE_INFO, type AspectRatio, type Language } from "@/remotion/schema";

const ICONS: Record<(typeof LAUNCH_TEMPLATES)[number], typeof BookOpen> = {
  "flatCartoon": MessageCircle,
  "toonWorld": BookOpen,
  "notebookDoodle": PencilLine,
  "stickman": PersonStanding,
  "clay": Shapes,
  "lightShadow": Moon,
  "nakshiKantha": Flower2,
  "rubberHose": Clapperboard,
  "halftoneComic": Zap,
  "retro3d": Gamepad2,
};


const DRAFT_KEY = "reelbari:draft";
/** Showcase reels per art style: the sample plus two variations (see src/remotion/showcase.ts). */
const SHOWCASE_COUNT = 3;
const showcaseSrc = (id: string, v: number, ext: "mp4" | "jpg") => `/showcase/${id}${v ? `-v${v + 1}` : ""}-9x16.${ext}`;
type Draft = { template: string; topic: string; aspectRatio: AspectRatio; language: Language; seconds: number; as?: InputAs; from?: StoryFrom; genres?: Genre[]; storySeconds?: StorySeconds; savedAt: number };

export function NewVideoForm({
  onTrial,
  llmConfigured,
  initialTemplate,
  signedIn: signedInProp,
  demo,
}: {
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
  const [template, setTemplate] = useState<(typeof LAUNCH_TEMPLATES)[number]>(
    (LAUNCH_TEMPLATES as readonly string[]).includes(canonicalTemplate(initialTemplate ?? "")) ? (canonicalTemplate(initialTemplate ?? "") as (typeof LAUNCH_TEMPLATES)[number]) : LAUNCH_TEMPLATES[0],
  );
  const [topic, setTopic] = useState("");
  // Reels only: every video is tall 9:16.
  const aspectRatio: AspectRatio = "9:16";
  const [language, setLanguage] = useState<Language>("bn");
  const [seconds, setSeconds] = useState(30);
  // their own script, or a story from us: then the kinds and the length are all we ask
  const [from, setFrom] = useState<StoryFrom>("script");
  const [genres, setGenres] = useState<Genre[]>([]);
  const [storySeconds, setStorySeconds] = useState<StorySeconds>(30);
  const [step, setStep] = useState<"setup" | "review">("setup");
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
  const t = (bn: string, en: string) => (language === "bn" ? bn : en);
  /** People ahead in line while the script waits for its turn (0 or null: it is being written). */
  const [waiting, setWaiting] = useState<number | null>(null);
  // say what is wrong only once they have typed something; an empty box just keeps the button off
  const showIdeaProblem = !idea.ok && topic.trim().length > 0;

  const STAGES = ["Reading what you wrote…", "Working out the story…", "Designing the characters…", "Writing each scene…", "Directing the voices…"];
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!loading) return;
    setStage(0);
    const t = setInterval(() => setStage((s) => Math.min(STAGES.length - 1, s + 1)), 650);
    return () => clearInterval(t);
  }, [loading, STAGES.length]);


  const [reduceMotion, setReduceMotion] = useState(false);
  const [variant, setVariant] = useState(0);
  // the sample reel plays with sound once the visitor turns it on (one setting for the whole site)
  const [sound, toggleSound] = useSound();
  const sample = useRef<HTMLVideoElement | null>(null);
  useEffect(() => setVariant(0), [template]);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(mq.matches);
    const on = () => setReduceMotion(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  // ── Draft: everything the visitor picks is kept in this browser, so signing in loses nothing. ──
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const d = JSON.parse(raw) as Partial<Draft>;
        const saved = d.template ? canonicalTemplate(d.template) : null;
        if (!initialTemplate && saved && (LAUNCH_TEMPLATES as readonly string[]).includes(saved)) setTemplate(saved as (typeof LAUNCH_TEMPLATES)[number]);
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

  function changeLanguage(l: Language) {
    setLanguage(l);
  }

  const generate = useCallback(async (d?: Draft) => {
    const cur: Draft = d ?? { template, topic, aspectRatio, language, seconds, as, savedAt: Date.now() };
    setLoading(true);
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
        goTo("setup");
        return;
      }
      if (!res.ok || !data.id) throw new Error(data.error ?? "Generation failed");
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/studio/${data.id}/script`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generation failed");
      setLoading(false);
    } finally {
      clearInterval(poll);
      setWaiting(null);
    }
  }, [template, topic, aspectRatio, language, seconds, as, cutOk, router]);

  // ── No script: one press gets a story (a ready one at once, or one written now) and opens its script page. ──
  const [longWait, setLongWait] = useState(false);
  const getStory = useCallback(async () => {
    setLoading(true); setError(null); setLongWait(false);
    const ticket = crypto.randomUUID(), slow = setTimeout(() => setLongWait(true), 5000);
    const poll = setInterval(() => void fetch(`/api/generate?ticket=${ticket}`).then((r) => r.json()).then((d: { ahead?: number | null }) => setWaiting(d.ahead ?? null)).catch(() => undefined), 3000);
    try {
      const res = await fetch("/api/stock", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ template, language, seconds: onTrial ? 30 : storySeconds, genres, ticket }) });
      const data = (await res.json()) as { id?: string; error?: string };
      if (res.status === 401) { setLoading(false); setSignedIn(false); setAuthOpen(true); return; }
      if (!res.ok || !data.id) throw new Error(data.error ?? "We could not get a story. Please try again.");
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/studio/${data.id}/script`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "We could not get a story. Please try again.");
      setLoading(false);
    } finally { clearInterval(poll); clearTimeout(slow); setWaiting(null); }
  }, [template, language, onTrial, storySeconds, genres, router]);

  // Back from a magic link (or email confirmation): show the review step with the saved draft.
  useEffect(() => {
    if (!restored || !signedIn || params.get("resume") !== "1") return;
    // a story from us has no plan to check: they are back at their choice, one press away
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw && !/"from":"genre"/.test(raw)) setStep("review");
  }, [restored, signedIn, params]);

  function goTo(next: "setup" | "review") {
    setStep(next);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function onAuthed() {
    setAuthOpen(false);
    setSignedIn(true);
    router.refresh(); // header shows the account
    if (from === "genre") void getStory();
    else goTo("review");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (loading || (from === "script" && !ready)) return;
    if (!signedIn) {
      setAuthOpen(true);
      return;
    }
    if (from === "genre") return void getStory();
    goTo("review");
  }

  const shownTopic = topic.trim();
  const scriptLength = fit ? (fit.fits ? fit.fullSeconds : fit.seconds) : 0;
  const queueText = waiting ? t(`আপনার আগে ${String(waiting).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[Number(d)])} জন আছেন`, `${waiting} ${waiting === 1 ? "person is" : "people are"} ahead of you`) : null;

  if (step === "review") {
    const rows: [string, string][] = [
      ["Style", TEMPLATE_INFO[template].name.replace("3D ", "")],
      ["Format", "Tall 9:16 for Reels, Shorts and TikTok"],
      ["Language", language === "bn" ? "বাংলা (Bangla)" : "English"],
      ["Voices", "Cast by the AI for each character"],
      ["Your text", isScript ? (fit?.dropped.length ? `Your script, word for word, without the ${fit.dropped.length === 1 ? "line" : `${fit.dropped.length} lines`} you agreed to leave out` : "Your script, used word for word") : "An idea: we write the story"],
      ["Length", isScript ? `About ${Math.max(10, Math.round(scriptLength))} seconds, as long as your script` : onTrial ? "About 30 seconds (free trial)" : `About ${seconds} seconds`],
    ];
    return (
      <div className="mt-10">
        <Steps current={1} />
        <h1 className="mt-8 text-[clamp(32px,4.2vw,50px)] font-semibold leading-[1.05] tracking-[-0.03em]">Check your reel plan</h1>
        <p className="mt-3 max-w-[36rem] text-[18px] text-muted-foreground">
          {isScript ? "Next, the AI plans the pictures, the people and the sounds around your words. You read it before anything is made." : "Next, the AI writes a script from this plan. You read it before anything is made, and you can ask for changes."}
        </p>

        <div className="mt-8 grid overflow-hidden rounded-[28px] border-[3px] border-ink bg-card shadow-[6px_6px_0_#1a1033] md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="flex items-center justify-center bg-marigold p-6 sm:p-8">
            <FormatScreen format={aspectRatio} poster={`/showcase/${template}-9x16.jpg`} size="lg" />
          </div>
          <div className="p-6 sm:p-8">
            <p className="text-[14px] font-bold text-muted-foreground">What you wrote</p>
            <p className={cn("mt-1 font-bold leading-snug text-ink", shownTopic.length > 120 ? "line-clamp-6 text-[17px] sm:text-[19px]" : "text-[22px] sm:text-[26px]")}>{shownTopic}</p>
            <dl className="mt-6 grid gap-x-6 gap-y-4 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[14px] font-bold text-muted-foreground">{k}</dt>
                  <dd className="mt-0.5 text-[17px] text-ink">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {error ? <p role="alert" className="mt-6 text-sm text-destructive">{error}</p> : null}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => void generate()} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? queueText ?? STAGES[stage] : isScript ? "Prepare my script" : "Write my script"}
          </Button>
          <Button size="lg" variant="secondary" onClick={() => goTo("setup")} disabled={loading}>
            <ArrowLeft className="h-4 w-4" /> Change something
          </Button>
        </div>
        {queueText ? <p role="status" className="mt-4 text-[15px] font-semibold text-ink">{t("অনেকে একসাথে লিখছেন। আপনার পালা এলেই শুরু হবে, পেজটা খোলা রাখুন।", "Many people are writing right now. Yours starts when its turn comes; keep this page open.")}</p> : null}
        <p className="mt-4 text-[14px] text-muted-foreground">Writing and rewriting the script is free.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-8">
      <div>
        <Steps current={0} />
        <div className="mt-7"><StoryFromToggle value={from} onChange={(v) => { setFrom(v); setError(null); }} bn={language === "bn"} /></div>
        <h1 className="mt-7 text-[clamp(34px,4.6vw,56px)] font-semibold leading-[1.1] tracking-[-0.03em]">{from === "genre" ? t("গল্প আমরা দেব", "We bring the story") : t("স্ক্রিপ্ট পেস্ট করুন", "Paste your script")}</h1>
        <p className="mt-3 max-w-[36rem] text-[19px] text-muted-foreground">
          {from === "genre" ? t("কিছু লিখতে হবে না। বেছে নিন, গল্প পড়ুন, ভালো লাগলে রিল বানান।", "Nothing to type. Choose, read the story, and make the reel if you like it.") : t("আপনার লেখা প্রতিটা কথা হুবহু থাকবে। এক লাইনের আইডিয়া লিখলেও চলবে।", "Every word you wrote stays as it is. A one-line idea works too.")}
        </p>
      </div>
      {from === "genre" ? <StoryChoice genres={genres} onGenres={setGenres} seconds={storySeconds} onSeconds={setStorySeconds} onTrial={onTrial} bn={language === "bn"} /> : <div className="space-y-2">
        <Label htmlFor="topic">{t("আপনার স্ক্রিপ্ট", "Your script")}</Label>
        <Textarea
          id="topic"
          rows={8}
          className="text-[17px] leading-relaxed"
          placeholder={t("বস: কাল কিন্তু ছুটি নাই।\nরাফি: স্যার, কাল তো শুক্রবার!\nবস: তাহলে অর্ধেক দিন আসো।", "Boss: No holiday tomorrow.\nRafi: Sir, tomorrow is Friday!\nBoss: Then come for half the day.")}
          value={topic}
          onChange={(e) => { setTopic(e.target.value); setQuestion(null); if (!e.target.value.trim()) setAs(undefined); }}
          maxLength={4000}
          aria-describedby="topic-help"
          aria-invalid={showIdeaProblem || undefined}
        />
        {idea.ok ? <ScriptReading reading={reading} fit={fit} limit={limit} language={language} onSwitch={setAs} onLanguage={changeLanguage} cutOk={cutOk} onCutOk={(v) => setCutFor(v ? topic : null)} /> : null}
        {question ? (
          <p role="status" className="rounded-[14px] border-2 border-ink bg-marigold/30 px-3 py-2 text-[15px] text-ink">
            <span className="font-bold">The AI needs one more thing: </span>{question} Add it to your text and continue.
          </p>
        ) : null}
        <p id="topic-help" className={cn("text-[13px]", showIdeaProblem ? "font-semibold text-destructive" : "text-muted-foreground")}>
          {showIdeaProblem && !idea.ok ? idea.reason : t("কে বলছে তা লাইনের শুরুতে লিখুন, যেমন \"রাফি: …\"। নাম না থাকলেও চলবে।", "Start a line with who says it, like \"Rafi: …\". Lines without names work too.")}
        </p>
        {!llmConfigured ? <p className="text-[13px] text-ink">No LLM_API_KEY is set, so you will get a demo storyboard.</p> : null}
      </div>}

      <div className="space-y-3">
        <Label>Style</Label>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            {LAUNCH_TEMPLATES.map((id) => {
              const Icon = ICONS[id];
              return (
                <button
                  type="button"
                  key={id}
                  onClick={() => setTemplate(id)}
                  aria-pressed={template === id}
                  aria-label={`${TEMPLATE_INFO[id].name}: ${TEMPLATE_INFO[id].bestFor}`}
                  className={cn(
                    "rounded-[18px] border-2 bg-card p-2 text-left transition-colors sm:p-2.5",
                    template === id ? "border-ink shadow-[4px_4px_0_#e5007e]" : "border-border hover:border-ink/40",
                  )}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/showcase/${id}-9x16.jpg`} alt="" className="aspect-[4/5] w-full rounded-[12px] bg-screen object-cover object-top" />
                  <div className="mt-2 flex items-center gap-1.5 px-0.5 text-[14px] font-semibold leading-tight sm:text-[15px]">
                    <Icon className="hidden h-4 w-4 shrink-0 text-muted-foreground sm:block" /> {TEMPLATE_INFO[id].name.replace("3D ", "")}
                  </div>
                  <div className="px-0.5 pb-0.5 text-[12px] leading-snug text-muted-foreground sm:text-[13px]">
                    <span className="font-semibold text-ink/80">Best for </span>{TEMPLATE_INFO[id].bestFor.toLowerCase()}
                  </div>
                </button>
              );
            })}
          </div>

          {/* The chosen style's demo, large, so the feel of the reel is clear before writing anything. (On a phone, a
              story from us is a few taps: the big sample would push the button a screen and a half down.) */}
          <div className={cn("rounded-[24px] border-[3px] border-ink bg-marigold p-5 shadow-[6px_6px_0_#1a1033] lg:sticky lg:top-24", from === "genre" && "hidden lg:block")} aria-live="polite">
            <div className="mx-auto w-full max-w-[260px] overflow-hidden rounded-[26px] border-[4px] border-ink bg-screen">
              {reduceMotion ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={showcaseSrc(template, variant, "jpg")} alt="" className="aspect-[9/16] w-full object-cover" />
              ) : (
                <video
                  key={`${template}-${variant}`}
                  ref={(el) => { sample.current = el; if (el) playSample(el, sound); }}
                  src={showcaseSrc(template, variant, "mp4")}
                  poster={showcaseSrc(template, variant, "jpg")}
                  muted={!sound}
                  playsInline
                  onEnded={() => setVariant((v) => (v + 1) % SHOWCASE_COUNT)}
                  aria-hidden="true"
                  className="aspect-[9/16] w-full object-cover"
                />
              )}
            </div>
            {reduceMotion ? null : (
              <div className="mt-3 flex justify-center">
                <button type="button" onClick={() => { toggleSound(); if (sample.current) sample.current.muted = sound; }} aria-pressed={sound}
                  className="flex items-center gap-2 rounded-full border-[3px] border-ink bg-white px-4 py-1.5 text-[15px] font-bold text-ink">
                  {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  {sound ? "Sound is on" : "Turn sound on"}
                </button>
              </div>
            )}
            {/* every style is a look, not one video: the examples differ in story, place, colours and characters */}
            <div className="mt-3 flex justify-center gap-2">
              {Array.from({ length: SHOWCASE_COUNT }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setVariant(i)}
                  aria-label={`Example ${i + 1} of ${SHOWCASE_COUNT}`}
                  aria-pressed={variant === i}
                  className={cn("h-3 w-3 rounded-full border-2 border-ink", variant === i ? "bg-ink" : "bg-transparent")}
                />
              ))}
            </div>
            <p className="mt-3 text-center text-[19px] font-bold text-ink">{TEMPLATE_INFO[template].name}</p>
            <p className="mt-1 text-center text-[14px] leading-snug text-ink/75">{TEMPLATE_INFO[template].description}</p>
            <p className="mt-2 text-center text-[13px] font-semibold text-ink/70">Example {variant + 1} of {SHOWCASE_COUNT}. Your reel gets its own story, places, colours and characters.</p>
          </div>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="lang">Language</Label>
          <Select id="lang" value={language} onChange={(e) => changeLanguage(e.target.value as Language)}>
            <option value="bn">বাংলা (Bangla)</option>
            <option value="en">English</option>
          </Select>
        </div>
        {from === "genre" ? null : <div className="space-y-2">
          {isScript && idea.ok ? (
            <>
              <p className="text-[14px] font-bold text-foreground">Length</p>
              <p className="flex h-11 items-center text-[16px] text-ink">About {Math.max(10, Math.round(scriptLength))} seconds, as long as your script</p>
            </>
          ) : (
            <>
              <Label htmlFor="secs">Length {onTrial ? "about 30 seconds on the free trial" : `about ${seconds} seconds`}</Label>
              <input id="secs" type="range" min={15} max={MAX_REEL_SEC} step={5} value={onTrial ? TRIAL_MAX_SEC : seconds} disabled={onTrial} onChange={(e) => setSeconds(Number(e.target.value))} className="h-11 w-full accent-primary" />
            </>
          )}
        </div>}
      </div>

      {error ? <p role="alert" className="text-[15px] font-semibold text-destructive">{error}</p> : null}
      {from === "genre" ? (
        <Button type="submit" size="lg" className="w-full sm:w-auto" disabled={!restored || loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />} {loading ? queueText ?? t("গল্প আনছি…", "Getting a story…") : t("গল্প দেখান", "Show me a story")}
        </Button>
      ) : (
        <Button type="submit" size="lg" disabled={!restored || !ready}>
          Continue <ArrowRight className="h-4 w-4" />
        </Button>
      )}
      {from === "genre" && loading && longWait ? <p role="status" className="-mt-4 text-[15px] font-semibold text-ink">{t("আপনার জন্য নতুন একটা গল্প লেখা হচ্ছে। দুই-তিন মিনিট লাগতে পারে, পেজটা খোলা রাখুন।", "A new story is being written for you. It can take two or three minutes; keep this page open.")}</p> : null}
      {!signedIn ? <p className="-mt-5 text-[14px] text-muted-foreground">{from === "genre" ? t("আগে সাইন ইন করতে হবে। গল্প পড়া ফ্রি।", "You sign in first. Reading stories is free.") : "Free to try. Next you sign in, then check your plan before the script is written."}</p> : null}
      <AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthed={onAuthed}
        demo={demo}
        resumePath="/studio/new?resume=1"
        summary={{
          templateId: template,
          templateName: TEMPLATE_INFO[template].name,
          topic: from === "genre" ? genrePrompt(genres, onTrial ? 30 : storySeconds, language) : shownTopic,
          meta: [TEMPLATE_INFO[template].name.replace("3D ", ""), aspectRatio].join(" · "),
        }}
      />
    </form>
  );
}
