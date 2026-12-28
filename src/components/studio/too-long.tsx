"use client";
import { useSay } from "@/components/lang";
import { Button } from "@/components/ui/button";

/** What the server says of a text that is longer than the reel (src/lib/drafting.ts). */
export type Long = { full: number; limit: number; canCut: boolean; dropped: string[] };

/** The text is too long for one reel: how long it is, what would have to go, and one press to agree. Nothing goes without it. */
export function TooLong({ long, onCut }: { long: Long; onCut: () => void }) {
  const { t, n } = useSay(), time = (s: number) => (s < 120 ? t(`${n(s)} সেকেন্ড`, `${s} seconds`) : t(`${n(Math.round(s / 60))} মিনিট`, `${Math.round(s / 60)} minutes`));
  return (
    <div role="alert" className="rounded-[18px] border-2 border-ink bg-marigold/30 p-4 text-[16px] text-ink">
      <p className="font-bold">{t(`লেখাটা প্রায় ${time(long.full)}ের, একটা রিলে ধরে ${n(long.limit)} সেকেন্ড।`, `This is about ${time(long.full)} long; one reel holds ${long.limit} seconds.`)}</p>
      {long.canCut ? (
        <>
          <p className="mt-1">{t("ওপরে ছোট করে আবার চাপুন, অথবা এগুলো বাদ দিন:", "Shorten it above and press again, or leave these out:")}</p>
          <ul className="mt-2 max-h-52 space-y-1 overflow-y-auto text-[15px]">
            {long.dropped.map((l, i) => <li key={i} className="line-through decoration-ink/50">{l}</li>)}
          </ul>
          <Button type="button" variant="secondary" className="mt-3" onClick={onCut}>{t("ঠিক আছে, এগুলো বাদ দিন", "Yes, leave these out")}</Button>
        </>
      ) : <p className="mt-1">{t("সবচেয়ে মজার অংশটুকু রেখে ছোট করে আবার চাপুন।", "Keep the best part, make it shorter and press again.")}</p>}
    </div>
  );
}
