import { Mic } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SceneTimeline } from "@/remotion/schema";

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, "0")}`;
const LABEL: Record<string, string> = { visual: "Visual", action: "Action", sfx: "SFX", text: "Text on screen", react: "Reaction" };

/** The script as it is written: timed sections, and in each what is seen, done, said and heard, then the notes. */
function ScriptDocView({ timeline, compact }: { timeline: SceneTimeline; compact: boolean }) {
  const doc = timeline.script!;
  const nameOf = (id: string) => (id === "narrator" ? "Narrator" : timeline.characters.find((c) => c.id === id)?.name || id);
  return (
    <div className={cn(compact ? "space-y-3" : "space-y-4")}>
      {doc.format ? <p className="text-[14px] font-semibold text-muted-foreground">{doc.format}</p> : null}
      <ol className={cn(compact ? "space-y-3" : "space-y-4")}>
        {doc.sections.map((sec, i) => (
          <li key={i} className={cn("rounded-[18px] border-2 border-ink/10 bg-card", compact ? "p-3.5" : "p-4 sm:p-5")}>
            <p className={cn("font-bold leading-snug text-ink", compact ? "text-[16px]" : "text-[19px] sm:text-[21px]")}>
              <span className="mr-2 font-extrabold tabular-nums text-pink">{clock(sec.start)} – {clock(sec.end)}</span>
              <span className="text-ink/40">|</span> {sec.name}
            </p>
            <ul className={cn("mt-2.5 space-y-1.5", compact ? "text-[13px]" : "text-[15px] leading-relaxed")}>
              {sec.items.map((it, j) =>
                it.kind === "line" ? (
                  <li key={j} className="flex gap-2 rounded-xl bg-background p-2.5 text-ink">
                    <Mic className="mt-[3px] h-4 w-4 shrink-0 text-ink/50" aria-hidden />
                    <span>
                      <b>{nameOf(it.who ?? "")}</b>
                      {it.how ? <span className="text-muted-foreground"> ({it.how})</span> : null}: “{it.text}”
                    </span>
                  </li>
                ) : (
                  <li key={j} className="text-ink/85">
                    <b className={cn(it.kind === "sfx" ? "text-sky" : it.kind === "action" ? "text-pink" : "text-ink")}>{LABEL[it.kind]}:</b> {it.text}
                  </li>
                ),
              )}
            </ul>
          </li>
        ))}
      </ol>
      {(doc.notes ?? []).length ? (
        <div className={cn("rounded-[18px] border-2 border-dashed border-ink/15", compact ? "p-3.5 text-[13px]" : "p-4 text-[15px]")}>
          <p className="font-bold text-ink">Production notes</p>
          <ul className="mt-1.5 space-y-1 text-ink/80">
            {(doc.notes ?? []).map((n, k) => <li key={k}><b>{n.label}:</b> {n.text}</li>)}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** The script, read-only: a timed script as written; an older reel's scenes one by one. */
export function ScriptScenes({ timeline, compact = false }: { timeline: SceneTimeline; compact?: boolean }) {
  if (timeline.script?.sections.length) return <ScriptDocView timeline={timeline} compact={compact} />;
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
