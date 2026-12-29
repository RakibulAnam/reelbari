"use client";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useSay } from "@/components/lang";
import { styleName } from "@/lib/ui/styles";
import type { ArtStyle } from "@/remotion/schema";

/** The wait while a script is prepared: what is being done, how long it takes, and the line if there is one. */
export function Writing({ template, what, ahead }: { template: ArtStyle; what: "read" | "short" | "story"; ahead: number | null }) {
  const { t, n, lang } = useSay();
  const [sec, setSec] = useState(0);
  useEffect(() => { const from = Date.now(), i = setInterval(() => setSec(Math.floor((Date.now() - from) / 1000)), 1000); return () => clearInterval(i); }, []);
  const head = ahead ? t("আপনার পালা আসছে", "You are in line")
    : what === "short" ? t("ছোট করা হচ্ছে", "Making it shorter") : what === "read" ? t("আপনার লেখা পড়া হচ্ছে", "Reading your text") : what === "story" && sec < 5 ? t("গল্প আনছি", "Getting a story") : t("গল্পটা লেখা হচ্ছে", "Writing the story");
  const line = ahead ? t(`আপনার আগে ${n(ahead)} জন আছেন। পালা এলেই শুরু হবে।`, `${ahead} ${ahead === 1 ? "person is" : "people are"} ahead of you. Yours starts when its turn comes.`)
    : what === "short" ? t("গল্প, চরিত্র আর শেষটা রেখে লেখাটা একটা রিলের মাপে আনা হচ্ছে। তৈরি হলে আপনি আগে পড়বেন, তারপর রিল।", "The story, the people and the ending stay while the text is brought down to one reel. You read it first, then the reel.")
    : what === "read" ? t("কে কী বলে আর কী দেখা যায়, তা সাজানো হচ্ছে। স্ক্রিপ্ট হলে আপনার কথা হুবহু থাকে; আইডিয়া হলে গল্পটা লেখা হচ্ছে।", "We are sorting out who says what and what is seen. The words of a script stay yours; from an idea the story is being written.")
      : t("চরিত্র, দৃশ্য আর সংলাপ লেখা হচ্ছে। তৈরি হলে আপনি আগে পড়বেন, তারপর রিল।", "The characters, scenes and lines are being written. You read it first; the reel comes after.");
  return (
    <div role="status" className="mt-8 flex flex-col gap-6 rounded-[28px] border-[3px] border-ink bg-card p-5 shadow-[6px_6px_0_#1a1033] sm:flex-row sm:items-center sm:gap-9 sm:p-8" data-writing={what}>
      <div className="w-[150px] shrink-0 overflow-hidden rounded-[20px] border-[3px] border-ink bg-screen sm:w-[190px]">
        <video src={`/showcase/${template}-9x16.mp4`} poster={`/showcase/${template}-9x16.jpg`} muted loop autoPlay playsInline aria-hidden="true" className="aspect-[9/16] w-full object-cover" />
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-bold text-pink">{styleName(template, lang)}</p>
        <h1 className="mt-1 flex items-center gap-3 text-[clamp(26px,3.4vw,38px)] font-bold leading-[1.25] text-ink">{head}<Loader2 className="h-6 w-6 shrink-0 animate-spin text-pink" aria-hidden /></h1>
        <p className="mt-2 max-w-[30rem] text-[17px] text-ink">{line}</p>
        <p className="mt-4 text-[15px] text-muted-foreground">{what === "story" ? t("সাধারণত ১ থেকে ৩ মিনিট লাগে। পেজটা খোলা রাখুন।", "It usually takes 1 to 3 minutes. Keep this page open.") : t("সাধারণত এক মিনিটের কম লাগে। পেজটা খোলা রাখুন।", "It usually takes less than a minute. Keep this page open.")}{sec >= 10 ? <span aria-hidden="true"> {t(`${n(Math.floor(sec / 60))}:${n(String(sec % 60).padStart(2, "0"))} হয়েছে।`, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} so far.`)}</span> : null}</p>
      </div>
    </div>
  );
}
