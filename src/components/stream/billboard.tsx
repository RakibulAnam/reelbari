"use client";
import { playSample, useSound } from "@/lib/sound-pref";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CatalogItem } from "@/lib/catalog";
import { cn } from "@/lib/utils";

const ROTATE_S = 10;

/**
 * Festival Pop billboard: a marigold stage with rickshaw-art stickers. The featured template plays
 * in the front sticker-phone, the next one waits tilted behind it, and coloured pills pick a reel.
 */
export function Billboard({ items, startHref }: { items: CatalogItem[]; startHref: string }) {
  const [index, setIndex] = useState(0);
  // one sound setting for every sample on the site (src/lib/sound-pref.ts)
  const [sound, toggleSound] = useSound();
  const muted = !sound;
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const item = items[index];
  const nextItem = items[(index + 1) % items.length];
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
      {/* rickshaw-art stickers */}
      <svg className="pointer-events-none absolute inset-0 hidden h-full w-full md:block" viewBox="0 0 1440 760" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <circle cx="1240" cy="120" r="62" fill="#e5007e" stroke="#1a1033" strokeWidth="5" />
        <circle cx="1240" cy="120" r="30" fill="#ffc21a" stroke="#1a1033" strokeWidth="5" />
        <path d="M70 640 l44 -78 l44 78z" fill="#2bb24c" stroke="#1a1033" strokeWidth="5" strokeLinejoin="round" />
        <rect x="1300" y="560" width="88" height="88" rx="20" fill="#3aa7ff" stroke="#1a1033" strokeWidth="5" transform="rotate(14 1344 604)" />
        <path d="M640 70 q24 34 0 68 q-24 34 0 68" fill="none" stroke="#1a1033" strokeWidth="6" strokeLinecap="round" />
        <g transform="translate(110 150)" stroke="#1a1033" strokeWidth="5" fill="#ff3d57">
          <path d="M0 -34 L9 -10 L34 -10 L14 6 L22 32 L0 16 L-22 32 L-14 6 L-34 -10 L-9 -10Z" strokeLinejoin="round" />
        </g>
      </svg>

      <div className="relative mx-auto grid max-w-[1400px] items-center gap-10 px-5 pb-14 pt-10 sm:px-10 md:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] md:pb-20 md:pt-16">
        <div>
          <span className="inline-block rounded-full bg-ink px-4 py-1 text-[15px] font-bold text-marigold">Reels · Shorts · TikTok</span>
          <h1 className="mt-4 text-[clamp(44px,6.6vw,100px)] font-extrabold leading-[0.95] tracking-[-0.02em] text-ink">
            এক লাইন লিখুন,
            <br />
            রিল নিন।
          </h1>
          <p className="mt-5 max-w-[32rem] text-[clamp(18px,1.5vw,21px)] font-medium leading-snug text-ink">
            Clay people, shadow puppets, embroidered quilts, printed comics and more: seven art styles. Every set and character is drawn for your story, with a Bangla voice for every character and captions. From one line of text.
          </p>
          <div className="mt-7 flex flex-wrap gap-4">
            <Link href={startHref} className="press inline-flex h-14 items-center rounded-2xl border-[3px] border-ink bg-ink px-6 text-[18px] font-extrabold text-marigold shadow-[6px_6px_0_#e5007e] sm:px-7 sm:text-[19px]">
              Make your first reel free
            </Link>
            <Link href="#rows" className="press inline-flex h-14 items-center rounded-2xl border-[3px] border-ink bg-background px-6 text-[18px] font-bold text-ink sm:px-7 sm:text-[19px]">
              See art styles
            </Link>
          </div>

          {/* template picker */}
          <div className="mt-9 flex flex-wrap items-center gap-2" role="tablist" aria-label="Featured art styles">
            {items.map((it, i) => (
              <button
                key={it.id}
                role="tab"
                aria-selected={i === index}
                onClick={() => go(i)}
                className={cn(
                  "press rounded-full border-[3px] border-ink px-3.5 py-1 text-[15px] font-bold",
                  i === index ? "text-white shadow-[3px_3px_0_#1a1033]" : "bg-background text-ink",
                )}
                style={i === index ? { background: it.color } : undefined}
              >
                {it.nameBn}
                {i === index && !paused && !reduced ? (
                  <span
                    key={`${it.id}-bar`}
                    className="mt-1 block h-1 rounded-full bg-white/80"
                    style={{ animation: `billboard-progress ${ROTATE_S}s linear forwards` }}
                    onAnimationEnd={() => go(index + 1)}
                  />
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {/* sticker phones */}
        <div className="relative mx-auto h-[min(60vh,600px)] min-h-[380px] w-full max-w-[300px] sm:max-w-[460px] md:h-[min(68vh,600px)] md:min-h-[440px]">
          <div
            key={`next-${nextItem.id}`}
            className="absolute left-0 top-[9%] hidden aspect-[9/16] h-[74%] -rotate-[8deg] overflow-hidden rounded-[26px] border-4 border-ink bg-ink min-[420px]:block"
            style={{ boxShadow: `8px 8px 0 ${nextItem.color}` }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`/showcase/${nextItem.id}-9x16.jpg`} alt="" className="h-full w-full object-cover opacity-90" />
          </div>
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
              aria-label={`${item.name} sample reel`}
            />
            <div className="absolute right-3 top-3 flex gap-2">
              <button onClick={() => setPaused((p) => !p)} aria-label={paused ? "Play" : "Pause"} className="grid h-9 w-9 place-items-center rounded-full border-2 border-white/80 bg-ink/60 text-white backdrop-blur">
                {paused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4 fill-current" />}
              </button>
              <button onClick={toggleSound} aria-label={muted ? "Turn sound on" : "Turn sound off"} className="grid h-9 w-9 place-items-center rounded-full border-2 border-white/80 bg-ink/60 text-white backdrop-blur">
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <Link
            href={`/templates/${item.id}`}
            key={`label-${item.id}`}
            className="press absolute -bottom-3 left-0 -rotate-[4deg] min-[420px]:left-[12%] animate-[billboard-text_500ms_ease-out] rounded-2xl border-[3px] border-ink bg-background px-4 py-2 text-ink shadow-[5px_5px_0_#1a1033]"
          >
            <span className="block text-[13px] font-bold" style={{ color: item.color }}>
              {item.name}
            </span>
            <span className="block text-[22px] font-extrabold leading-tight">{item.nameBn}</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
