"use client";
import { useSay } from "@/components/lang";
import { ArrowLeftRight, FileText, Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { InputAs, Reading, ScriptFit } from "@/lib/director/plan";
import { cn } from "@/lib/utils";
import type { Language } from "@/remotion/schema";

/**
 * What the app read the text as, said before anything is written: the user's own script (used word for word) or an
 * idea (we write the story), with one tap to change it. A script longer than the reel shows its length and exactly
 * which lines would be left out; nothing is left out until the user agrees.
 */
export function ScriptReading({ reading, fit, limit, language, onSwitch, onLanguage, cutOk, onCutOk }: {
  reading: Reading; fit: ScriptFit | null; limit: number; language: Language;
  onSwitch: (as: InputAs) => void; onLanguage: (l: Language) => void; cutOk: boolean; onCutOk: (v: boolean) => void;
}) {
  const { bn, n: digits } = useSay(), n = (x: number) => digits(Math.round(x));
  const script = reading.kind === "script";
  const Icon = script ? FileText : Lightbulb;
  const lines = reading.lines.length;
  const theirs = reading.lines.map((l) => l.text).join(" ");
  const letters = (theirs.match(/[A-Za-z]/g) ?? []).length, bangla = (theirs.match(/[\u0980-\u09FF]/g) ?? []).length;
  const otherTongue = script && letters + bangla > 0 && (language === "bn" ? letters > bangla : bangla > letters);
  return (
    <div className="rounded-[18px] border-2 border-ink bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <p role="status" className="flex min-w-0 flex-1 basis-[260px] items-start gap-2.5 text-[16px] font-bold leading-snug text-ink">
          <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <span>
            {script ? (bn ? "আপনার স্ক্রিপ্ট হুবহু ব্যবহার হবে" : "Your script will be used word for word") : bn ? "এটা আইডিয়া, গল্প আমরা লিখব" : "This is an idea: we write the story"}
            {script && lines ? <span className="block text-[14px] font-normal text-muted-foreground">{bn ? `${n(lines)}টি লাইন, বলতে প্রায় ${n(fit?.fullSeconds ?? 0)} সেকেন্ড` : `${lines} ${lines === 1 ? "line" : "lines"}, about ${n(fit?.fullSeconds ?? 0)} seconds to say`}</span> : null}
          </span>
        </p>
        <Button type="button" variant="secondary" size="sm" onClick={() => onSwitch(script ? "idea" : "script")}>
          <ArrowLeftRight className="h-4 w-4" /> {script ? (bn ? "না, এটা আইডিয়া" : "No, it is an idea") : bn ? "না, এটা আমার স্ক্রিপ্ট" : "No, it is my script"}
        </Button>
      </div>
      {otherTongue ? (
        <p className="mt-3 text-[14px] text-ink">
          {language === "bn"
            ? bn ? "স্ক্রিপ্টটা ইংরেজি অক্ষরে লেখা, কিন্তু রিলের ভাষা বাংলা। " : "The script is in English letters, but the reel's language is Bangla. "
            : bn ? "স্ক্রিপ্টটা বাংলায় লেখা, কিন্তু রিলের ভাষা ইংরেজি। " : "The script is in Bangla letters, but the reel's language is English. "}
          <button type="button" className="font-bold underline underline-offset-2" onClick={() => onLanguage(language === "bn" ? "en" : "bn")}>{language === "bn" ? (bn ? "ভাষা ইংরেজি করুন" : "Make the reel English") : bn ? "ভাষা বাংলা করুন" : "Make the reel Bangla"}</button>
        </p>
      ) : null}
      {script && reading.unsaid.length ? (
        <div className="mt-3 text-[14px] leading-snug text-ink">
          <p>{bn ? "এগুলো নির্দেশনা বা দৃশ্যের নাম, তাই মুখে বলা হবে না। বাকি সব কথা হুবহু থাকবে।" : "These read as directions or scene names, so nobody says them. Every other word stays."}</p>
          <ul className="mt-1.5 flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
            {[...new Set(reading.unsaid)].map((u) => <li key={u} className="rounded-full border-2 border-ink/25 px-2.5 py-0.5 text-muted-foreground [overflow-wrap:anywhere]">{u}</li>)}
          </ul>
        </div>
      ) : null}
      {script && fit?.tooManyPeople ? (
        <p className="mt-3 text-[15px] font-semibold text-destructive">{bn ? "এক ভিডিওতে সর্বোচ্চ ৬ জন কথা বলতে পারে। কিছু লাইন বর্ণনাকারীকে দিন।" : "At most 6 people can speak in one reel. Give some lines to the narrator."}</p>
      ) : script && fit && !fit.fits ? (
        <div className="mt-3 border-t-2 border-ink/15 pt-3 text-[15px] text-ink">
          <p className="font-bold">
            {fit.fullSeconds > limit
              ? bn ? `স্ক্রিপ্টটা প্রায় ${n(fit.fullSeconds)} সেকেন্ডের, এই ভিডিও হতে পারে ${n(limit)} সেকেন্ড।` : `The script is about ${n(fit.fullSeconds)} seconds long; this reel can be ${limit}.`
              : bn ? "এক ভিডিওতে সর্বোচ্চ ২০টি লাইন থাকতে পারে।" : "One reel can hold at most 20 lines."}
          </p>
          {fit.canCut ? (
            <>
              <p className="mt-1">{bn ? "ওপরে ছোট করে নিন, অথবা এই লাইনগুলো বাদ দিতে রাজি হোন:" : "Shorten it above, or agree to leave out these lines:"}</p>
              <ul className="mt-2 max-h-44 space-y-1 overflow-y-auto">
                {fit.dropped.map((l) => <li key={l.n} className="line-through decoration-ink/50">{l.label ? `${l.label}: ` : ""}{l.text}</li>)}
              </ul>
              <label className={cn("mt-3 flex cursor-pointer items-center gap-2.5 font-bold")}>
                <input type="checkbox" checked={cutOk} onChange={(e) => onCutOk(e.target.checked)} className="h-5 w-5 accent-primary" />
                {bn ? "ঠিক আছে, এই লাইনগুলো বাদ দিন" : "Yes, leave these lines out"}
              </label>
            </>
          ) : <p className="mt-1">{bn ? "ওপরে একটু ছোট করে নিন।" : "Please shorten it above."}</p>}
        </div>
      ) : null}
    </div>
  );
}
