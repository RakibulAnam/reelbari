"use client";
import { Mic } from "lucide-react";
import { useSay } from "@/components/lang";
import { cn } from "@/lib/utils";
import type { SceneTimeline } from "@/remotion/schema";

const clock = (t: number) => { const s = Math.round(t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const LABEL: Record<string, [bn: string, en: string]> = { visual: ["দৃশ্য", "Picture"], action: ["কাজ", "Action"], sfx: ["শব্দ", "Sound"], text: ["পর্দায় লেখা", "Text on screen"], react: ["প্রতিক্রিয়া", "Reaction"] };

/** the writer's own words for a note, and for how a line is said, are shown in the reel's language only */
const NOTE: [RegExp, string][] = [[/pac|rhythm|timing/i, "গতি"], [/look|visual|style|light|colou?r/i, "ছবি"], [/music/i, "মিউজিক"], [/sound|sfx|audio/i, "শব্দ"], [/camera|shot/i, "ক্যামেরা"], [/voice|deliver|acting|tone/i, "কণ্ঠ"]];
const latin = (x: string) => /[A-Za-z]/.test(x) && !/[ঀ-৿]/.test(x);

/** The script as it is written: timed sections, and in each what is seen, done, said and heard, then the notes. */
function ScriptDocView({ timeline, compact }: { timeline: SceneTimeline; compact: boolean }) {
  const doc = timeline.script!, { t, n } = useSay(), bnReel = timeline.language === "bn";
  // the writer's times are its plan; the reel's own length, with its pauses, is what the page promises
  const plan = doc.sections.at(-1)?.end ?? 0, k = plan > 0 ? timeline.scenes.reduce((sum, s) => sum + (s.durationSec || 0), 0) / plan || 1 : 1;
  const nameOf = (id: string) => (id === "narrator" ? t("বর্ণনাকারী", "Narrator") : timeline.characters.find((c) => c.id === id)?.name || id);
  return (
    <div className={cn(compact ? "space-y-3" : "space-y-4")}>
      <ol className={cn(compact ? "space-y-3" : "space-y-4")}>
        {doc.sections.map((sec, i) => (
          <li key={i} className={cn("rounded-[18px] border-2 border-ink/10 bg-card", compact ? "p-3.5" : "p-4 sm:p-5")}>
            <p className={cn("font-bold leading-snug text-ink", compact ? "text-[16px]" : "text-[19px] sm:text-[21px]")}>
              <span className="mr-2 font-extrabold tabular-nums text-pink">{n(clock(sec.start * k))} – {n(clock(sec.end * k))}</span>
              <span className="text-ink/40">|</span> {sec.name}
            </p>
            <ul className={cn("mt-2.5 space-y-1.5", compact ? "text-[13px]" : "text-[15px] leading-relaxed")}>
              {sec.items.map((it, j) =>
                it.kind === "line" ? (
                  <li key={j} className="flex gap-2 rounded-xl bg-background p-2.5 text-ink">
                    <Mic className="mt-[3px] h-4 w-4 shrink-0 text-ink/50" aria-hidden />
                    <span>
                      <b>{nameOf(it.who ?? "")}</b>
                      {it.how && !(bnReel && latin(it.how)) ? <span className="text-muted-foreground"> ({it.how})</span> : null}: “{it.text}”
                    </span>
                  </li>
                ) : (
                  <li key={j} className="text-ink/85">
                    <b className={cn(it.kind === "sfx" ? "text-[#0b68b5]" : it.kind === "action" ? "text-pink" : "text-ink")}>{LABEL[it.kind] ? t(...LABEL[it.kind]) : it.kind}:</b> {it.text}
                  </li>
                ),
              )}
            </ul>
          </li>
        ))}
      </ol>
      {(doc.notes ?? []).length ? (
        <div className={cn("rounded-[18px] border-2 border-dashed border-ink/15", compact ? "p-3.5 text-[13px]" : "p-4 text-[15px]")}>
          <p className="font-bold text-ink">{t("বানানোর নোট", "Production notes")}</p>
          <ul className="mt-1.5 space-y-1 text-ink/80">
            {(doc.notes ?? []).map((x, i) => { const label = latin(x.label) ? t(NOTE.find(([re]) => re.test(x.label))?.[1] ?? "", x.label) : x.label; return <li key={i}>{label ? <b>{label}: </b> : null}{x.text}</li>; })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** A pasted text as the film it becomes: who says what, what is seen, and for how long. */
function FilmView({ timeline, compact }: { timeline: SceneTimeline; compact: boolean }) {
  const { t, n } = useSay(), nameOf = (id: string) => timeline.characters.find((c) => c.id === id)?.name || (timeline.things ?? []).find((c) => c.id === id)?.what.split(/[(:,]/)[0].trim() || id; let at = 0;
  return (
    <ol className="space-y-2.5">
      {timeline.scenes.map((s) => {
        const from = at; at += s.durationSec || 0; const heard = s.shot?.match(/\(sound: ([^)]+)\)/)?.[1], seen = s.shot?.replace(/\(sound: [^)]+\)/, "").trim();
        return (
          <li key={s.id} className={cn("flex gap-3 rounded-[16px] border-2 border-ink/10 bg-card", compact ? "p-3 text-[14px]" : "p-4 text-[16px] leading-relaxed")}>
            <span className="w-11 shrink-0 pt-px font-extrabold tabular-nums text-pink">{n(clock(from))}</span>
            <div className="min-w-0 space-y-1.5">
              {seen ? <p className="text-ink/70">{seen}</p> : null}
              {s.voiceover.trim() ? <p className="text-ink"><b>{s.speaker ? nameOf(s.speaker) : t("বর্ণনাকারী", "Narrator")}:</b> {s.voiceover}</p> : null}
              {heard ? <p className="text-ink/80"><b>{t(...LABEL.sfx)}:</b> {heard}</p> : null}
              {s.onscreen ? <p className="text-ink/80"><b>{t(...LABEL.text)}:</b> {s.onscreen}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The script, read-only: a timed script as written, anything else scene by scene. */
export function ScriptScenes({ timeline, compact = false }: { timeline: SceneTimeline; compact?: boolean }) {
  const { t, n } = useSay();
  if (timeline.left) return <FilmView timeline={timeline} compact={compact} />;
  if (timeline.script?.sections.length) return <ScriptDocView timeline={timeline} compact={compact} />;
  return (
    <ol className={cn(compact ? "space-y-3" : "space-y-4")}>
      {timeline.scenes.map((s, i) => (
        <li key={s.id} className={cn("rounded-[18px] border-2 border-ink/10 bg-card", compact ? "p-3.5" : "p-4 sm:p-5")}>
          <div className="flex items-baseline gap-3">
            <span className={cn("shrink-0 font-extrabold text-pink", compact ? "text-[14px]" : "text-[15px]")}>
              {t(`দৃশ্য ${n(i + 1)}`, `Scene ${i + 1}`)}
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
              <Mic className="mt-[3px] h-4 w-4 shrink-0 text-ink/50" aria-hidden />
              <span>{s.voiceover}</span>
            </p>
          ) : (
            <p className={cn("mt-3 rounded-xl border border-dashed border-ink/20 text-ink/60", compact ? "p-2.5 text-[13px]" : "p-3 text-[14px]")}>
              {t("এই দৃশ্যে কেউ কথা বলে না", "Nobody speaks in this scene")}{s.durationSec ? t(` (${n(Math.round(s.durationSec))} সেকেন্ড)`, ` (${Math.round(s.durationSec)} seconds)`) : ""}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
