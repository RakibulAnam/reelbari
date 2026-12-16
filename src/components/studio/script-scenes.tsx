import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SceneTimeline } from "@/remotion/schema";

/** The script, read-only: what appears on screen and what the voice says, scene by scene. */
export function ScriptScenes({ timeline, compact = false }: { timeline: SceneTimeline; compact?: boolean }) {
  return (
    <ol className={cn(compact ? "space-y-3" : "space-y-4")}>
      {timeline.scenes.map((s, i) => (
        <li key={s.id} className={cn("rounded-[18px] border-2 border-ink/10 bg-card", compact ? "p-3.5" : "p-4 sm:p-5")}>
          <div className="flex items-baseline gap-3">
            <span className={cn("shrink-0 font-extrabold text-pink", compact ? "text-[14px]" : "text-[15px]")}>
              {`Scene ${i + 1}`}
            </span>
            
          </div>
          <p className={cn("mt-1 font-bold leading-snug text-ink", compact ? "text-[16px]" : "text-[19px] sm:text-[21px]")}>{s.headline}</p>
          {s.subtext ? <p className={cn("mt-0.5 text-muted-foreground", compact ? "text-[13px]" : "text-[15px]")}>{s.subtext}</p> : null}
          {s.chat?.messages.length ? (
            <div className="mt-2.5 flex flex-col gap-1.5">
              {s.chat.messages.map((m, j) => (
                <span
                  key={j}
                  className={cn(
                    "max-w-[85%] rounded-2xl px-3 py-1.5 text-[14px] leading-snug",
                    m.from === "me" ? "self-end rounded-br-md bg-sky text-white" : "self-start rounded-bl-md bg-ink/[0.07] text-ink",
                  )}
                >
                  {m.text}
                </span>
              ))}
            </div>
          ) : null}
          {s.voiceover.trim() ? (
            <p className={cn("mt-3 flex gap-2 rounded-xl bg-background text-ink/85", compact ? "p-2.5 text-[13px]" : "p-3 text-[15px] leading-relaxed")}>
              <Mic className="mt-[3px] h-4 w-4 shrink-0 text-ink/50" aria-label="Narration" />
              <span>{s.voiceover}</span>
            </p>
          ) : (
            <p className={cn("mt-3 rounded-xl border border-dashed border-ink/20 text-ink/60", compact ? "p-2.5 text-[13px]" : "p-3 text-[14px]")}>
              No words in this shot{s.durationSec ? ` (${Math.round(s.durationSec)} s)` : ""}{(s.sounds ?? []).length ? `: sound only, ${(s.sounds ?? []).map((c) => c.name).join(", ")}` : ""}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
