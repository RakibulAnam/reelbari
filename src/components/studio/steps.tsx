"use client";
import { Check } from "lucide-react";
import { useSay } from "@/components/lang";
import { cn } from "@/lib/utils";

const STEPS = [["গল্প", "Story"], ["স্ক্রিপ্ট", "Script"], ["রিল", "Reel"]] as const;

/** Where the user is in making a reel. `current` is the index into STEPS. */
export function Steps({ current, className }: { current: 0 | 1 | 2; className?: string }) {
  const { t, n } = useSay();
  return (
    <nav aria-label={t("ধাপ", "Progress")} className={className}>
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map(([bn, en], i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={en} className="flex items-center gap-1.5 sm:gap-2" aria-current={now ? "step" : undefined}>
              {i > 0 ? <span aria-hidden="true" className={cn("h-[3px] w-4 rounded-full sm:w-8", done || now ? "bg-ink" : "bg-ink/15")} /> : null}
              <span
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full border-2 px-2.5 text-[14px] font-bold sm:px-3",
                  now && "border-ink bg-marigold text-ink",
                  done && "border-ink bg-ink text-background",
                  !done && !now && "border-ink/20 text-ink/60",
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : <span aria-hidden="true">{n(i + 1)}</span>}
                <span>{t(bn, en)}</span>
                {done ? <span className="sr-only">({t("শেষ", "done")})</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
