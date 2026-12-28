"use client";
import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { playSample, useSound } from "@/lib/sound-pref";
import { styleName, styleText } from "@/lib/ui/styles";
import { cn } from "@/lib/utils";
import { LAUNCH_TEMPLATES, type ArtStyle } from "@/remotion/schema";

/**
 * The art styles on offer: a small picture of each, and the chosen one playing beside them. Real radio buttons, so the
 * arrow keys walk through the styles and each one starts to play. On a phone the sample stands above the pictures and
 * everything fits on one screen.
 */
export function StylePicker({ value, onChange }: { value: ArtStyle; onChange: (id: ArtStyle) => void }) {
  const { t, lang } = useSay();
  // one sound setting for every sample on the site
  const [sound, toggleSound] = useSound();
  const [still, setStill] = useState(false);
  const sample = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)"), on = () => setStill(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  useEffect(() => { if (!still) playSample(sample.current, sound); }, [value, still, sound]);
  const text = styleText(value, lang);

  return (
    <fieldset>
      <legend className="text-[17px] font-bold text-ink">{t("কোন আর্ট স্টাইলে?", "Which art style?")}</legend>
      <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-7">
        <div className="flex gap-4 rounded-[24px] border-[3px] border-ink bg-marigold p-3.5 shadow-[5px_5px_0_#1a1033] sm:gap-6 sm:p-5 lg:sticky lg:top-24 lg:order-last lg:flex-col lg:gap-4">
          <div className="relative w-[136px] shrink-0 self-start overflow-hidden rounded-[18px] border-[3px] border-ink bg-screen sm:w-[180px] lg:w-full lg:max-w-[236px] lg:self-center lg:rounded-[24px]">
            {still ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/showcase/${value}-9x16.jpg`} alt="" className="aspect-[9/16] w-full object-cover" />
            ) : (
              <video key={value} ref={sample} src={`/showcase/${value}-9x16.mp4`} poster={`/showcase/${value}-9x16.jpg`} muted playsInline loop autoPlay aria-hidden="true" className="aspect-[9/16] w-full object-cover" />
            )}
          </div>
          <div className="flex min-w-0 flex-1 flex-col items-start lg:items-center lg:text-center">
            <div aria-live="polite">
              <p className="text-[22px] font-extrabold leading-tight text-ink sm:text-[26px]">{styleName(value, lang)}</p>
              <p className="mt-1.5 text-[14px] leading-snug text-ink sm:text-[15px]">{text.description}</p>
              <p className="mt-2 text-[14px] font-semibold leading-snug text-ink"><span className="opacity-75">{t("জমে ভালো: ", "Best for: ")}</span>{lang === "bn" ? text.bestFor : text.bestFor.toLowerCase()}</p>
            </div>
            {still ? null : (
              <button type="button" onClick={toggleSound} aria-pressed={sound} className="mt-3 flex min-h-10 items-center gap-2 rounded-full border-[3px] border-ink bg-white px-3.5 text-[14px] font-bold text-ink">
                {sound ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />} {sound ? t("শব্দ চালু", "Sound is on") : t("শব্দ চালু করুন", "Turn sound on")}
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-4 gap-x-2 gap-y-3 sm:gap-3.5">
          {LAUNCH_TEMPLATES.map((id) => {
            const on = value === id;
            return (
              <label key={id} className="group cursor-pointer">
                <input type="radio" name="art-style" value={id} checked={on} onChange={() => onChange(id)} className="peer sr-only" />
                <span className={cn("block overflow-hidden rounded-[14px] border-[3px] bg-screen transition-[box-shadow,border-color] sm:rounded-[18px] peer-focus-visible:ring-4 peer-focus-visible:ring-pink/60", on ? "border-ink shadow-[3px_3px_0_#e5007e] sm:shadow-[5px_5px_0_#e5007e]" : "border-ink/25 group-hover:border-ink/70")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/showcase/${id}-9x16.jpg`} alt="" className="aspect-[4/5] w-full object-cover object-bottom" />
                </span>
                <span className={cn("mt-1.5 block text-center text-[13px] leading-[1.25] text-ink sm:text-[16px]", on ? "font-extrabold" : "font-semibold")}>{styleName(id, lang)}</span>
              </label>
            );
          })}
        </div>
      </div>
      <p className="mt-4 text-[14px] text-muted-foreground">{t("এগুলো নমুনা। আপনার রিলের গল্প, জায়গা আর চরিত্র হবে আপনার নিজের।", "These are samples. Your reel gets its own story, places and characters.")}</p>
    </fieldset>
  );
}
