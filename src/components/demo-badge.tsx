import { RotateCcw } from "lucide-react";
import { isDemo } from "@/lib/demo";

/** Floating reminder that everything is simulated, with a reset to walk the journey again. */
export function DemoBadge() {
  if (!isDemo()) return null;
  return (
    <form action="/api/demo/reset" method="post" className="fixed bottom-4 right-4 z-50 flex items-center gap-2 rounded-full border-[3px] border-ink bg-card py-1 pl-4 pr-1 text-[13px] font-bold text-ink shadow-[4px_4px_0_#1a1033]">
      <span>Demo mode · nothing is charged</span>
      <button className="flex h-8 items-center gap-1 rounded-full bg-ink px-3 text-marigold" title="Delete demo accounts and data, then start over">
        <RotateCcw className="h-3.5 w-3.5" /> Reset
      </button>
    </form>
  );
}
