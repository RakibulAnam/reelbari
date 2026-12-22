"use client";
import { GENRE_LABEL, GENRES, STORY_SECONDS, type Genre, type StorySeconds } from "@/lib/stock/genres";
import { cn } from "@/lib/utils";

export type StoryFrom = "script" | "genre";
const RING = "peer-focus-visible:outline-none peer-focus-visible:ring-4 peer-focus-visible:ring-pink/50";

/** Has a script, or wants one: two radio buttons that look like a switch, so the arrow keys and a screen reader work. */
export function StoryFromToggle({ value, onChange, bn }: { value: StoryFrom; onChange: (v: StoryFrom) => void; bn: boolean }) {
  const say: Record<StoryFrom, string> = bn ? { script: "আমার স্ক্রিপ্ট আছে", genre: "স্ক্রিপ্ট নেই" } : { script: "I have a script", genre: "No script" };
  return (
    <fieldset className="w-full max-w-[34rem]">
      <legend className="sr-only">{bn ? "আপনার কি স্ক্রিপ্ট আছে?" : "Do you have a script?"}</legend>
      <div className="grid grid-cols-2 gap-1 rounded-[20px] border-[3px] border-ink bg-card p-1">
        {(["script", "genre"] as const).map((v) => (
          <label key={v} className="cursor-pointer">
            <input type="radio" name="story-from" value={v} checked={value === v} onChange={() => onChange(v)} className="peer sr-only" />
            <span className={cn("flex min-h-12 items-center justify-center rounded-[14px] px-2 text-center text-[16px] font-bold leading-tight text-ink transition-colors sm:text-[18px]", value === v ? "bg-ink text-white" : "hover:bg-marigold/40", RING)}>{say[v]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** What kind of story, and how long: taps only. No kind chosen means any. */
export function StoryChoice({ genres, onGenres, seconds, onSeconds, onTrial, bn }: { genres: Genre[]; onGenres: (g: Genre[]) => void; seconds: StorySeconds; onSeconds: (s: StorySeconds) => void; onTrial: boolean; bn: boolean }) {
  return (
    <div className="space-y-7">
      <fieldset>
        <legend className="text-[17px] font-bold text-ink">{bn ? "কেমন গল্প চান?" : "What kind of story?"}</legend>
        <p className="mt-0.5 text-[14px] text-muted-foreground">{bn ? "একটা বা কয়েকটা বেছে নিন। না বাছলে যেকোনো একটা গল্প আসবে।" : "Pick one or several. Pick none and you get any story."}</p>
        <div className="mt-3 flex flex-wrap gap-2.5">
          {GENRES.map((g) => {
            const on = genres.includes(g);
            return (
              <label key={g} className="cursor-pointer">
                <input type="checkbox" checked={on} onChange={() => onGenres(on ? genres.filter((x) => x !== g) : [...genres, g])} className="peer sr-only" />
                <span className={cn("flex min-h-11 items-center rounded-full border-2 border-ink px-4 text-[16px] font-semibold text-ink transition-colors", on ? "bg-ink text-white" : "bg-card hover:bg-marigold/40", RING)}>{GENRE_LABEL[g][bn ? "bn" : "en"]}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-[17px] font-bold text-ink">{bn ? "কত বড়?" : "How long?"}</legend>
        <div className="mt-3 grid max-w-[20rem] grid-cols-2 gap-2.5">
          {STORY_SECONDS.map((s) => {
            const on = (onTrial ? 30 : seconds) === s, off = onTrial && s !== 30;
            return (
              <label key={s} className={off ? "cursor-not-allowed" : "cursor-pointer"}>
                <input type="radio" name="story-seconds" checked={on} disabled={off} onChange={() => onSeconds(s)} className="peer sr-only" />
                <span className={cn("flex min-h-12 items-center justify-center rounded-[14px] border-2 border-ink text-[16px] font-bold transition-colors", on ? "bg-ink text-white" : "bg-card text-ink", off && "border-ink/25 text-ink/45", RING)}>{bn ? `${s === 70 ? "৭০" : "৩০"} সেকেন্ড` : `${s} seconds`}</span>
              </label>
            );
          })}
        </div>
        {onTrial ? <p className="mt-2 max-w-[34rem] text-[14px] text-muted-foreground">{bn ? "ফ্রি রিলে গল্পের প্রথম ১৫ সেকেন্ড থাকবে। পুরো গল্পের রিল বানাতে ক্রেডিট লাগবে।" : "Your free reel shows the first 15 seconds of the story. A reel of the whole story needs a credit."}</p> : null}
      </fieldset>
    </div>
  );
}
