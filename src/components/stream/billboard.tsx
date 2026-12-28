"use client";
import { playSample, useSound } from "@/lib/sound-pref";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import type { CatalogItem } from "@/lib/catalog";
import { styleName, styleText } from "@/lib/ui/styles";
import { cn } from "@/lib/utils";
import { STYLE_CHOICE } from "@/remotion/looks/ready";

const ROTATE_S = 10;

/**
 * Festival Pop billboard: a marigold stage. The featured template plays
 * in the front sticker-phone, the next one waits tilted behind it, and coloured pills pick a reel.
 */
export function Billboard({ items, startHref }: { items: CatalogItem[]; startHref: string }) {
  const { t, lang } = useSay();
  const [index, setIndex] = useState(0);
  // one sound setting for every sample on the site (src/lib/sound-pref.ts)
  const [sound, toggleSound] = useSound();
  const muted = !sound;
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const item = items[index];
  const nextItem = items[(index + 1) % items.length];
  // one style after another, until the visitor stops it
  useEffect(() => {
    if (paused || reduced) return;
    const next = setTimeout(() => setIndex((i) => (i + 1) % items.length), ROTATE_S * 1000);
    return () => clearTimeout(next);
  }, [index, paused, reduced, items.length]);
  const go = (i: number) => setIndex((i + items.length) % items.length);

  useEffect(() => setReduced(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    if (!reduced && !paused) playSample(v, sound);
    else { v.muted = muted; v.pause(); }
  }, [index, muted, sound, paused, reduced]);

  return (
    <section className="relative overflow-hidden border-b-4 border-ink bg-marigold">
      <div className="relative mx-auto grid max-w-[1400px] items-center gap-10 px-5 pb-14 pt-10 sm:px-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] md:pb-20 md:pt-16">
        <div>
          <h1 className="text-[clamp(40px,5.8vw,86px)] font-extrabold leading-[1.15] text-ink">
            {t("গল্প আপনার,", "Your story,")}
            <br />
            {t("রিল বানাই আমরা।", "made into a reel.")}
          </h1>
          <p className="mt-5 max-w-[32rem] text-[clamp(18px,1.5vw,21px)] font-medium leading-snug text-ink">
            {t("স্ক্রিপ্ট দিন, অথবা শুধু গল্পের ধরন বেছে নিন। আপনার গল্পের চরিত্র আর দৃশ্য আঁকা হবে রঙিন কার্টুনে, প্রত্যেকের নিজের বাংলা কণ্ঠসহ।", "Paste a script, or just pick a kind of story. Your characters and places are drawn as a bright cartoon, each with a voice of their own.")}
          </p>
          <div className="mt-7 flex flex-wrap gap-4">
            <Link href={startHref} className="press inline-flex h-14 items-center rounded-2xl border-[3px] border-ink bg-ink px-6 text-[18px] font-extrabold text-marigold shadow-[6px_6px_0_#e5007e] sm:px-7 sm:text-[19px]">
              {t("প্রথম রিল ফ্রি বানান", "Make your first reel free")}
            </Link>
            <Link href={STYLE_CHOICE ? "#rows" : "#how"} className="press inline-flex h-14 items-center rounded-2xl border-[3px] border-ink bg-background px-6 text-[18px] font-bold text-ink sm:px-7 sm:text-[19px]">
              {STYLE_CHOICE ? t("আর্ট স্টাইল দেখুন", "See the art styles") : t("কীভাবে হয় দেখুন", "See how it works")}
            </Link>
          </div>

          {/* template picker */}
          {STYLE_CHOICE ? <div className="mt-9 flex flex-wrap items-center gap-2" role="group" aria-label={t("আর্ট স্টাইল", "Art styles")}>
            {items.map((it, i) => (
              <button
                key={it.id}
                aria-pressed={i === index}
                onClick={() => go(i)}
                className={cn(
                  "press min-h-10 rounded-full border-[3px] border-ink px-3.5 text-[15px] font-bold",
                  i === index ? "bg-ink text-marigold" : "bg-background text-ink",
                )}
              >
                {styleName(it.id, lang)}
              </button>
            ))}
          </div> : null}
        </div>

        {/* sticker phones */}
        <div className="relative mx-auto h-[min(60vh,600px)] min-h-[380px] w-full max-w-[300px] sm:max-w-[460px] md:h-[min(68vh,600px)] md:min-h-[440px]">
          {STYLE_CHOICE ? <div
            key={`next-${nextItem.id}`}
            className="absolute left-0 top-[9%] hidden aspect-[9/16] h-[74%] -rotate-[8deg] overflow-hidden rounded-[26px] border-4 border-ink bg-ink min-[420px]:block"
            style={{ boxShadow: `8px 8px 0 ${nextItem.color}` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/showcase/${nextItem.id}-9x16.jpg`} alt="" className="h-full w-full object-cover opacity-90" />
          </div> : null}
          <div
            className="absolute right-3 top-0 aspect-[9/16] h-full rotate-[3deg] overflow-hidden rounded-[32px] border-4 border-ink bg-ink transition-shadow min-[420px]:right-0 min-[420px]:rotate-[4deg]"
            style={{ boxShadow: `12px 12px 0 ${item.color}` }}
          >
            <video
              key={item.id}
              ref={video}
              className="h-full w-full animate-[billboard-in_600ms_ease-out] object-cover"
              src={`/showcase/${item.id}-9x16.mp4`}
              poster={`/showcase/${item.id}-9x16.jpg`}
              muted
              loop
              playsInline
              preload="auto"
              aria-label={t(`${styleName(item.id, lang)} স্টাইলের নমুনা রিল`, `${item.name} sample reel`)}
            />
            <div className="absolute right-3 top-3 flex gap-2">
              <button onClick={() => setPaused((p) => !p)} aria-label={paused ? t("চালান", "Play") : t("থামান", "Pause")} className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/80 bg-ink/60 text-white backdrop-blur">
                {paused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4 fill-current" />}
              </button>
              <button onClick={toggleSound} aria-label={muted ? t("শব্দ চালু করুন", "Turn sound on") : t("শব্দ বন্ধ করুন", "Turn sound off")} className="grid h-10 w-10 place-items-center rounded-full border-2 border-white/80 bg-ink/60 text-white backdrop-blur">
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <Link
            href={`/templates/${item.id}`}
            key={`label-${item.id}`}
            className="press absolute -bottom-3 left-0 -rotate-[4deg] min-[420px]:left-[12%] animate-[billboard-text_500ms_ease-out] rounded-2xl border-[3px] border-ink bg-background px-4 py-2 text-ink shadow-[5px_5px_0_#1a1033]"
          >
            <span className="block text-[22px] font-extrabold leading-tight">{styleName(item.id, lang)}</span>
            <span className="block text-[14px] font-semibold text-muted-foreground">{styleText(item.id, lang).bestFor}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
