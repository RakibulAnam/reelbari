"use client";
import { useEffect, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { cn } from "@/lib/utils";
import { STYLE_CHOICE } from "@/remotion/looks/ready";
import { LAUNCH_TEMPLATES } from "@/remotion/schema";

const POSTERS = LAUNCH_TEMPLATES;

type T = (bn: string, en: string) => string;
const panels = (t: T) => [
  { title: t("গল্প দিন", "Bring a story"), body: t("নিজের স্ক্রিপ্ট দিন, কথা হুবহু থাকবে। না থাকলে গল্পের ধরন বেছে নিন।", "Paste your own script and every word stays. No script? Pick a kind of story."), bg: "#3aa7ff", fg: "#1a1033" },
  { ...(STYLE_CHOICE ? { title: t("স্টাইল বাছুন", "Pick a style"), body: t("কোন স্টাইলে আঁকা হবে, দেখে বেছে নিন।", "See how each one looks, and pick.") } : { title: t("ভাষা বাছুন", "Pick a language"), body: t("বাংলা বা ইংরেজি। গল্পটা আঁকা হবে রঙিন কার্টুনে।", "Bangla or English. Your story is drawn as a bright cartoon.") }), bg: "#ffc21a", fg: "#1a1033" },
  { title: t("আগে পড়ুন", "Read it first"), body: t("পুরো স্ক্রিপ্ট দেখুন। পছন্দ না হলে বদলাতে বলুন, খরচ নেই।", "See the whole script. Ask for changes until you like it, at no cost."), bg: "#2bb24c", fg: "#1a1033" },
  { title: t("কণ্ঠ বসবে", "Voices go in"), body: t("প্রত্যেক চরিত্রের আলাদা কণ্ঠ, সাথে শব্দে শব্দে ক্যাপশন।", "Each character has a voice of their own, with captions word by word."), bg: "#e5007e", fg: "#ffffff" },
  { title: t("ডাউনলোড করুন", "Download it"), body: t("লম্বা ভিডিও, Reels, Shorts আর TikTok-এর জন্য তৈরি।", "A tall video, ready for Reels, Shorts and TikTok."), bg: "#1a1033", fg: "#fff4d6" },
];

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function PanelArt({ i, lp }: { i: number; lp: number }) {
  const { t, n } = useSay(), topic = t("দুই বন্ধু মাছ ধরতে গেল, উঠে এল একটা জুতা", "Two friends go fishing and catch one shoe");
  if (i === 0) {
    const chars = Math.round(clamp01(lp * 1.3) * topic.length);
    return (
      <div className="rounded-2xl border-[3px] border-ink bg-white px-3 py-2.5 text-[16px] font-semibold leading-snug text-ink">
        {topic.slice(0, chars)}
        <span className="ml-0.5 inline-block h-5 w-[3px] translate-y-1 animate-pulse bg-pink" />
      </div>
    );
  }
  if (i === 2) {
    return (
      <div className="flex gap-2">
        {[0, 1, 2].map((k) => {
          const on = lp > k * 0.25;
          return (
            <div
              key={k}
              className="flex-1 rounded-xl border-[3px] border-ink bg-white p-2 transition-all duration-300"
              style={{ opacity: on ? 1 : 0.15, transform: `translateY(${on ? 0 : 16}px) rotate(${(k - 1) * 3}deg)` }}
            >
              <div className="text-[18px] font-extrabold text-ink">{n(k + 1)}</div>
              <div className="mt-1 h-1.5 w-full rounded bg-ink/25" />
              <div className="mt-1 h-1.5 w-2/3 rounded bg-ink/25" />
            </div>
          );
        })}
      </div>
    );
  }
  if (i === 1) {
    const k = Math.min(POSTERS.length - 1, Math.floor(clamp01(lp) * POSTERS.length));
    return (
      <div className="relative mx-auto aspect-[9/16] h-[150px] overflow-hidden rounded-xl border-[3px] border-ink bg-ink">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={POSTERS[k]} src={`/showcase/${POSTERS[k]}-9x16.jpg`} alt="" className="h-full w-full animate-[billboard-in_400ms_ease-out] object-cover" />
      </div>
    );
  }
  if (i === 3) {
    const words = t("দুই কাপ চা দেন", "Two cups of tea").split(" ");
    const w = Math.min(words.length - 1, Math.floor(clamp01(lp) * words.length));
    return (
      <div>
        <div className="flex h-16 items-center gap-[3px]">
          {Array.from({ length: 26 }).map((_, k) => (
            <span key={k} className="flex-1 rounded-full bg-white" style={{ height: `${20 + ((k * 37) % 70)}%`, animation: `wave 0.9s ${(k % 7) * 0.08}s ease-in-out infinite alternate` }} />
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[16px] font-bold">
          {words.map((x, k) => (
            <span key={k} className={cn("rounded-lg px-2", k === w ? "bg-marigold text-ink" : "text-white/70")}>
              {x}
            </span>
          ))}
        </div>
      </div>
    );
  }
  const pct = clamp01(lp * 1.4);
  return (
    <div>
      <div className="h-4 overflow-hidden rounded-full border-2 border-background/60">
        <div className="h-full bg-marigold" style={{ width: `${pct * 100}%` }} />
      </div>
      <div className={cn("mt-3 rounded-xl px-3 py-2 text-center text-[20px] font-extrabold transition-all", pct >= 1 ? "bg-marigold text-ink" : "bg-white/10 text-background/60")}>
        {pct >= 1 ? t("তৈরি", "Ready") : `${n(Math.round(pct * 100))}%`}
      </div>
    </div>
  );
}

/** A pinned comic strip: scrolling plays the five steps, each panel popping forward in turn. */
export function HowItsMade() {
  const section = useRef<HTMLElement>(null);
  const [p, setP] = useState(0);
  const { t, n } = useSay(), PANELS = panels(t);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const v = clamp01(-r.top / Math.max(1, r.height - window.innerHeight));
      setP(v);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const step = Math.min(PANELS.length - 1, Math.floor(p * PANELS.length));
  const lp = (i: number) => clamp01(p * PANELS.length - i);

  return (
    <section ref={section} id="how" className="relative mt-16 h-[240vh] border-y-4 border-ink bg-[#ffe7a8]" aria-label={t("কীভাবে রিল হয়", "How a reel is made")}>
      <div className="sticky top-16 h-[calc(100vh-4rem)] overflow-hidden">
        <div className="relative mx-auto flex h-full max-w-[1400px] flex-col justify-center px-5 sm:px-10">
          <h2 className="text-[clamp(32px,4.4vw,56px)] font-extrabold leading-[1.2] text-ink">{t("পাঁচ ধাপে রিল", "A reel in five steps")}</h2>

          {/* desktop strip */}
          <ol className="mt-8 hidden grid-cols-5 gap-4 md:grid">
            {PANELS.map((panel, i) => {
              const active = i === step;
              return (
                <li
                  key={panel.title}
                  className="flex min-h-[330px] flex-col gap-3 rounded-[24px] border-4 border-ink p-4 transition-all duration-300"
                  style={{
                    background: panel.bg,
                    color: panel.fg,
                    transform: active ? "translateY(-18px) rotate(-1.5deg) scale(1.04)" : "none",
                    boxShadow: active ? "10px 10px 0 #1a1033" : "4px 4px 0 #1a1033",
                  }}
                >
                  <span className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink bg-background text-[22px] font-extrabold text-ink">{n(i + 1)}</span>
                  <b className="text-[26px] leading-[1.25]">{panel.title}</b>
                  <span className="text-[15px] font-medium leading-snug">{panel.body}</span>
                  <div className="mt-auto">
                    <PanelArt i={i} lp={lp(i)} />
                  </div>
                </li>
              );
            })}
          </ol>

          {/* mobile: one big panel at a time */}
          <div className="mt-6 md:hidden">
            <div className="flex min-h-[360px] flex-col gap-3 rounded-[24px] border-4 border-ink p-5 shadow-[8px_8px_0_#1a1033]" style={{ background: PANELS[step].bg, color: PANELS[step].fg }}>
              <span className="grid h-11 w-11 place-items-center rounded-full border-[3px] border-ink bg-background text-[22px] font-extrabold text-ink">{n(step + 1)}</span>
              <b className="text-[30px] leading-[1.25]">{PANELS[step].title}</b>
              <span className="text-[16px] font-medium">{PANELS[step].body}</span>
              <div className="mt-auto">
                <PanelArt i={step} lp={lp(step)} />
              </div>
            </div>
            <div className="mt-4 flex justify-center gap-2">
              {PANELS.map((_, i) => (
                <span key={i} className={cn("h-2.5 rounded-full border-2 border-ink transition-all", i === step ? "w-8 bg-pink" : "w-2.5 bg-background")} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
