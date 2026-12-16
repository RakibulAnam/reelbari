import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const STEPS = ["Set up", "Review", "Script", "Reel"] as const;

/** Where the user is in making a reel. `current` is the index into STEPS. */
export function Steps({ current, className }: { current: 0 | 1 | 2 | 3; className?: string }) {
  return (
    <nav aria-label="Progress" className={className}>
      <ol className="flex items-center gap-1.5 sm:gap-2">
        {STEPS.map((label, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <li key={label} className="flex items-center gap-1.5 sm:gap-2" aria-current={now ? "step" : undefined}>
              {i > 0 ? <span aria-hidden="true" className={cn("h-[3px] w-4 rounded-full sm:w-8", done || now ? "bg-ink" : "bg-ink/15")} /> : null}
              <span
                className={cn(
                  "flex h-8 items-center gap-1.5 rounded-full border-2 px-2.5 text-[14px] font-bold sm:px-3",
                  now && "border-ink bg-marigold text-ink",
                  done && "border-ink bg-ink text-background",
                  !done && !now && "border-ink/20 text-ink/45",
                )}
              >
                {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" /> : <span aria-hidden="true">{i + 1}</span>}
                <span className={cn(!now && "max-sm:sr-only")}>{label}</span>
                {done ? <span className="sr-only">(done)</span> : null}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
