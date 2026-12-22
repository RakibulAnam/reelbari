"use client";
import { ArrowLeft, ArrowRight, BookOpen, Loader2, MessageCircle, PencilLine, Sparkles, PersonStanding, Volume2, VolumeX } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AuthSheet } from "@/components/auth/auth-sheet";
import { FormatScreen } from "@/components/studio/format-screen";
import { Steps } from "@/components/studio/steps";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/input";
import { checkIdea } from "@/lib/guard";
import { STARTERS } from "@/lib/starters";
import { playSample, useSound } from "@/lib/sound-pref";
import { cn } from "@/lib/utils";
import { MAX_REEL_SEC } from "@/remotion/meta";
import { canonicalTemplate, LAUNCH_TEMPLATES, TEMPLATE_INFO, type AspectRatio, type Language } from "@/remotion/schema";

const ICONS: Record<(typeof LAUNCH_TEMPLATES)[number], typeof BookOpen> = {
  "flatCartoon": MessageCircle,
  "toonWorld": BookOpen,
  "notebookDoodle": PencilLine,
  "stickman": PersonStanding,
};


const DRAFT_KEY = "reelbari:draft";
/** Showcase reels per art style: the sample plus two variations (see src/remotion/showcase.ts). */
const SHOWCASE_COUNT = 3;
const showcaseSrc = (id: string, v: number, ext: "mp4" | "jpg") => `/showcase/${id}${v ? `-v${v + 1}` : ""}-9x16.${ext}`;
type Draft = { template: string; topic: string; aspectRatio: AspectRatio; language: Language; seconds: number; savedAt: number };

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
    (LAUNCH_TEMPLATES as readonly string[]).includes(canonicalTemplate(initialTemplate ?? "")) ? (canonicalTemplate(initialTemplate ?? "") as (typeof LAUNCH_TEMPLATES)[number]) : "toonWorld",
  );
  const [topic, setTopic] = useState("");
  // Reels only: every video is tall 9:16.
  const aspectRatio: AspectRatio = "9:16";
  const [language, setLanguage] = useState<Language>("bn");
  const [seconds, setSeconds] = useState(30);
  const [step, setStep] = useState<"setup" | "review">("setup");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [question, setQuestion] = useState<string | null>(null);
  const idea = useMemo(() => checkIdea(topic), [topic]);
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
      }
    } catch {
      /* ignore a broken draft */
    }
    setRestored(true);
  }, [initialTemplate]);

  // Save only after the stored draft has been applied, so a first render with defaults can't overwrite it.
  useEffect(() => {
    if (!restored) return;
    const d: Draft = { template, topic, aspectRatio, language, seconds, savedAt: Date.now() };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  }, [restored, template, topic, aspectRatio, language, seconds]);

  function changeLanguage(l: Language) {
    setLanguage(l);
  }

  const generate = useCallback(async (d?: Draft) => {
    const cur: Draft = d ?? { template, topic, aspectRatio, language, seconds, savedAt: Date.now() };
    setLoading(true);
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
    }
  }, [template, topic, aspectRatio, language, seconds, router]);

  // Back from a magic link (or email confirmation): show the review step with the saved draft.
  useEffect(() => {
    if (!restored || !signedIn || params.get("resume") !== "1") return;
    if (localStorage.getItem(DRAFT_KEY)) setStep("review");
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
    goTo("review");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!idea.ok) return;
    if (!signedIn) {
      setAuthOpen(true);
      return;
    }
    goTo("review");
  }

  const shownTopic = topic.trim();
  const starters = STARTERS[template];

  if (step === "review") {
    const rows: [string, string][] = [
      ["Style", TEMPLATE_INFO[template].name.replace("3D ", "")],
      ["Format", "Tall 9:16 for Reels, Shorts and TikTok"],
      ["Language", language === "bn" ? "বাংলা (Bangla)" : "English"],
      ["Voices", "Cast by the AI for each character"],
      ["Length", onTrial ? "15 seconds (free trial)" : `About ${seconds} seconds`],
    ];
    return (
      <div className="mt-10">
        <Steps current={1} />
        <h1 className="mt-8 text-[clamp(32px,4.2vw,50px)] font-semibold leading-[1.05] tracking-[-0.03em]">Check your reel plan</h1>
        <p className="mt-3 max-w-[36rem] text-[18px] text-muted-foreground">
          Next, the AI writes a script from this plan. You read it before anything is made, and you can ask for changes.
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

        {error ? <p className="mt-6 text-sm text-destructive">{error}</p> : null}
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <Button size="lg" onClick={() => void generate()} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? STAGES[stage] : "Write my script"}
          </Button>
          <Button size="lg" variant="secondary" onClick={() => goTo("setup")} disabled={loading}>
            <ArrowLeft className="h-4 w-4" /> Change something
          </Button>
        </div>
        <p className="mt-4 text-[14px] text-muted-foreground">Writing and rewriting the script is free.</p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-10 space-y-8">
      <div>
        <Steps current={0} />
        <h1 className="mt-8 text-[clamp(36px,4.6vw,56px)] font-semibold leading-[1.05] tracking-[-0.03em]">What is your video about?</h1>
        <p className="mt-3 max-w-[36rem] text-[19px] text-muted-foreground">
          Describe your idea in a line, or paste a script you wrote. Pick a style, then check the plan and read the script before anything is made.
        </p>
      </div>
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

          {/* The chosen style's demo, large, so the feel of the reel is clear before writing anything. */}
          <div className="rounded-[24px] border-[3px] border-ink bg-marigold p-5 shadow-[6px_6px_0_#1a1033] lg:sticky lg:top-24" aria-live="polite">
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

      <div className="space-y-2">
        <Label htmlFor="topic">Your idea or script</Label>
        <Textarea
          id="topic"
          rows={4}
          placeholder={language === "bn" ? starters[0].bn : starters[0].en}
          value={topic}
          onChange={(e) => { setTopic(e.target.value); setQuestion(null); }}
          maxLength={4000}
          aria-describedby="topic-help"
          aria-invalid={showIdeaProblem || undefined}
        />
        {question ? (
          <p role="status" className="rounded-[14px] border-2 border-ink bg-marigold/30 px-3 py-2 text-[15px] text-ink">
            <span className="font-bold">The AI needs one more thing: </span>{question} Add it to your text and continue.
          </p>
        ) : null}
        <p id="topic-help" className={cn("text-[13px]", showIdeaProblem ? "font-semibold text-destructive" : "text-muted-foreground")}>
          {showIdeaProblem && !idea.ok ? idea.reason : "A line, a feeling, or a full script. The AI reads it, works out the story, the characters and the voices, and keeps a finished script as it is."}
        </p>
        <div className="flex flex-wrap gap-2 pt-1" aria-label="Starter ideas">
          <span className="w-full text-[13px] font-semibold text-ink/70">No idea yet? Start from one of these:</span>
          {starters.map((st) => {
            const text = language === "bn" ? st.bn : st.en;
            return (
              <button
                key={st.en}
                type="button"
                onClick={() => { setTopic(text); setQuestion(null); }}
                aria-pressed={topic.trim() === text}
                className={cn("rounded-full border-2 border-ink px-3 py-1.5 text-left text-[14px] leading-snug transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink", topic.trim() === text ? "bg-ink text-white" : "bg-card hover:bg-marigold/40")}
              >
                {text}
              </button>
            );
          })}
        </div>
        {!llmConfigured ? <p className="text-[13px] text-ink">No LLM_API_KEY is set, so you will get a demo storyboard.</p> : null}
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="lang">Language</Label>
          <Select id="lang" value={language} onChange={(e) => changeLanguage(e.target.value as Language)}>
            <option value="bn">বাংলা (Bangla)</option>
            <option value="en">English</option>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="secs">Length {onTrial ? "15 seconds on the free trial" : `about ${seconds} seconds`}</Label>
          <input id="secs" type="range" min={15} max={MAX_REEL_SEC} step={5} value={onTrial ? 15 : seconds} disabled={onTrial} onChange={(e) => setSeconds(Number(e.target.value))} className="h-11 w-full accent-primary" />
        </div>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" size="lg" disabled={!restored || !idea.ok}>
        Continue <ArrowRight className="h-4 w-4" />
      </Button>
      {!signedIn ? <p className="-mt-5 text-[14px] text-muted-foreground">Free to try. Next you sign in, then check your plan before the script is written.</p> : null}
      <AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthed={onAuthed}
        demo={demo}
        resumePath="/studio/new?resume=1"
        summary={{
          templateId: template,
          templateName: TEMPLATE_INFO[template].name,
          topic: shownTopic,
          meta: [TEMPLATE_INFO[template].name.replace("3D ", ""), aspectRatio].join(" · "),
        }}
      />
    </form>
  );
}
