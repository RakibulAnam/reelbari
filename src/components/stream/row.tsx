"use client";
import { ChevronLeft, ChevronRight, Play, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { styleName, styleText } from "@/lib/ui/styles";
import { makeWithHref, type CatalogItem } from "@/lib/catalog";
import { playSample, useSound } from "@/lib/sound-pref";
import { cn } from "@/lib/utils";

const TILTS = ["-rotate-[1.5deg]", "rotate-[1deg]", "-rotate-[1deg]", "rotate-[1.5deg]", "-rotate-[0.5deg]", "rotate-[0.75deg]"];

/** A shelf of sticker cards. Each card plays its reel on hover or focus and straightens up. */
export function Row({ title, items, startHref }: { title: string; items: CatalogItem[]; startHref: string }) {
  const { t } = useSay();
  const scroller = useRef<HTMLUListElement>(null);
  const scroll = (dir: number) => scroller.current?.scrollBy({ left: dir * scroller.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <section className="mt-12 first:mt-0">
      <div className="mx-auto flex max-w-[1400px] items-end justify-between gap-4 px-5 sm:px-10">
        <h2 className="text-[clamp(28px,3vw,40px)] font-extrabold leading-[1.25] text-ink">{title}</h2>
        <div className="hidden gap-2 sm:flex">
          <button onClick={() => scroll(-1)} aria-label={t("আগের স্টাইল", "Earlier styles")} className="press grid h-10 w-10 place-items-center rounded-xl border-[3px] border-ink bg-card">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button onClick={() => scroll(1)} aria-label={t("পরের স্টাইল", "More styles")} className="press grid h-10 w-10 place-items-center rounded-xl border-[3px] border-ink bg-card">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
      <ul ref={scroller} className="no-scrollbar flex snap-x scroll-px-5 gap-6 overflow-x-auto px-5 sm:scroll-px-10 pb-8 pt-6 sm:px-[max(40px,calc((100vw-1400px)/2+40px))]">
        {items.map((it, i) => (
          <Tile key={`${title}-${it.id}`} item={it} tilt={TILTS[i % TILTS.length]} startHref={startHref} />
        ))}
      </ul>
    </section>
  );
}

function Tile({ item, tilt, startHref }: { item: CatalogItem; tilt: string; startHref: string }) {
  const { t, lang } = useSay(), name = styleName(item.id, lang);
  const video = useRef<HTMLVideoElement>(null);
  const [active, setActive] = useState(false);
  const [sound, toggleSound] = useSound();
  const start = () => {
    setActive(true);
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) playSample(video.current, sound);
  };
  const stop = () => {
    setActive(false);
    video.current?.pause();
  };
  return (
    <li
      className={cn("w-[min(62vw,240px)] shrink-0 snap-start transition-transform duration-200", active ? "-translate-y-1.5 rotate-0" : tilt)}
      onMouseEnter={start}
      onMouseLeave={stop}
      onFocus={start}
      onBlur={stop}
    >
      <div className="relative rounded-[24px] border-[3px] border-ink bg-card p-2" style={{ boxShadow: `${active ? 9 : 6}px ${active ? 9 : 6}px 0 ${item.color}` }}>
        <Link href={`/templates/${item.id}`} className="block overflow-hidden rounded-[16px] border-2 border-ink bg-ink">
          <video
            ref={video}
            className="aspect-[9/16] w-full object-cover"
            src={`/showcase/${item.id}-9x16.mp4`}
            poster={`/showcase/${item.id}-9x16.jpg`}
            muted
            loop
            playsInline
            preload="none"
            aria-label={t(`${name} স্টাইলের নমুনা রিল`, `${name} sample reel`)}
          />
        </Link>
        {active ? (
          <button type="button" onClick={() => { toggleSound(); if (video.current) video.current.muted = sound; }} aria-label={sound ? t("শব্দ বন্ধ করুন", "Turn sound off") : t("শব্দ চালু করুন", "Turn sound on")}
            className="absolute right-4 top-4 grid h-9 w-9 place-items-center rounded-full border-[3px] border-ink bg-card">
            {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
        ) : null}
        <div className="flex items-center justify-between gap-2 px-1.5 pb-1 pt-2.5">
          <div className="min-w-0">
            <p className="truncate text-[20px] font-extrabold leading-tight text-ink">{name}</p>
            <p className="truncate text-[14px] font-semibold text-muted-foreground">{styleText(item.id, lang).bestFor}</p>
          </div>
          <Link
            href={`/templates/${item.id}`}
            aria-label={t(`${name} স্টাইলটা দেখুন`, `See ${name}`)}
            className="press grid h-10 w-10 shrink-0 place-items-center rounded-full border-[3px] border-ink text-white"
            style={{ background: item.color }}
          >
            <Play className="h-4 w-4 fill-current" />
          </Link>
        </div>
        <div className={cn("grid transition-[grid-template-rows] duration-300", active ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
          <div className="overflow-hidden">
            <p className="px-1.5 text-[14px] leading-snug text-secondary">{styleText(item.id, lang).description}</p>
            <Link href={makeWithHref(startHref, item.id)} className="press mx-1.5 mb-1.5 mt-2.5 flex h-10 items-center justify-center rounded-xl border-[3px] border-ink bg-marigold text-[15px] font-bold text-ink">
              {t("এই স্টাইলে বানান", "Make one in this style")}
            </Link>
          </div>
        </div>
      </div>
    </li>
  );
}
