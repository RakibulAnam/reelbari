"use client";
import { useSay } from "@/components/lang";
import { Button } from "@/components/ui/button";

/** What the server says of a text that is longer than the reel (src/lib/drafting.ts). */
export type Long = { full: number; limit: number; canCut: boolean; canShorten?: boolean; dropped: string[] };

/** The text is too long for one reel: how long it is, what would have to go, and one press to agree. Nothing goes without it; the short version is read by its owner before anything is spent. */
export function TooLong({ long, onCut, onShorten }: { long: Long; onCut: () => void; onShorten: () => void }) {
  const { t, n } = useSay(), time = (s: number) => (s < 120 ? t(`${n(s)} সেকেন্ড`, `${s} seconds`) : t(`${n(Math.round(s / 60))} মিনিট`, `${Math.round(s / 60)} minutes`));
  return (
    <div role="alert" className="rounded-[18px] border-2 border-ink bg-marigold/30 p-4 text-[16px] text-ink">
      <p className="font-bold">{t(`লেখাটা প্রায় ${time(long.full)}ের, একটা রিলে ধরে ${n(long.limit)} সেকেন্ড।`, `This is about ${time(long.full)} long; one reel holds ${long.limit} seconds.`)}</p>
      {long.canShorten ? (
        <>
          <p className="mt-1">{t("আমরা ছোট করে দিতে পারি: গল্প, চরিত্র আর শেষটা একই থাকবে। আগে পড়ে দেখবেন, তারপর রিল।", "We can make it shorter: the same story, the same people, the same ending. You read it before any reel is made.")}</p>
          <Button type="button" className="mt-3" onClick={onShorten}>{t("ছোট করে দিন", "Make it shorter for me")}</Button>
          {long.canCut ? (
            <details className="mt-3 text-[15px]">
              <summary className="cursor-pointer py-1 font-semibold">{t(`অথবা আমার কথা হুবহু রেখে ${n(long.dropped.length)}টি অংশ বাদ দিন`, `Or keep my exact words and leave out ${long.dropped.length} ${long.dropped.length === 1 ? "part" : "parts"}`)}</summary>
              <ul className="mt-1 max-h-52 space-y-1 overflow-y-auto">{long.dropped.map((l, i) => <li key={i} className="line-through decoration-ink/50">{l}</li>)}</ul>
              <Button type="button" variant="secondary" className="mt-3" onClick={onCut}>{t("ঠিক আছে, এগুলো বাদ দিন", "Yes, leave these out")}</Button>
            </details>
          ) : null}
        </>
      ) : long.canCut ? (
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
