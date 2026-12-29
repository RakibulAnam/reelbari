"use client";
import { Eye, Pencil, Trash2, Undo2, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useSay } from "@/components/lang";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { cleanRow, isEmpty, NARRATOR_ID, placeOf, rowSeconds, rowsOf, saidByNow, SAY_MAX, SCREEN_MAX, SEE_MAX, soundOf, speakersOf, type Row } from "@/lib/script/edit";
import { cn } from "@/lib/utils";
import type { SceneTimeline } from "@/remotion/schema";

const clock = (t: number) => { const s = Math.round(t); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
/** one colour for each speaker, so that who talks is seen without reading; all carry ink-coloured letters */
const TINT = ["bg-[#ffd9ec]", "bg-[#cfeaff]", "bg-[#d3f3d0]", "bg-[#ffe3b8]", "bg-[#e2d9ff]", "bg-[#c9f1ec]"];

/** The film as a list its owner can put right: tap a row, change who says it, its words or what is seen, or leave it out. */
export function FilmEditor({ timeline, rows, open, onOpen, onSave, onRemove, disabled }: {
  /** the draft the rows began from: its people, and the seconds of the rows nobody touched */ timeline: SceneTimeline; rows: Row[];
  open: string | null; onOpen: (id: string | null) => void; onSave: (r: Row) => void; onRemove: (id: string) => void; disabled: boolean;
}) {
  const { t, n } = useSay(), people = speakersOf(timeline), was = new Map(rowsOf(timeline).map((r, i) => [r.id, { r, sec: timeline.scenes[i].durationSec }]));
  const nameOf = (id: string) => (id === NARRATOR_ID ? t("বর্ণনাকারী", "Narrator") : people.find((p) => p.id === id)?.name ?? id), tint = (id: string) => (id === NARRATOR_ID ? "bg-ink/10" : TINT[Math.max(0, people.findIndex((p) => p.id === id)) % TINT.length]);
  let at = 0;
  return (
    <ol className="space-y-2.5" lang={timeline.language}>
      {rows.map((r) => {
        const from = at, o = was.get(r.id); at += o && o.r.say === r.say && o.r.see === r.see ? o.sec : rowSeconds(r); const place = placeOf(r), sound = soundOf(r);
        if (open === r.id) return <li key={r.id}><RowForm key={r.id} row={r} people={people} last={rows.length < 2} onDone={(x) => { onSave(x); onOpen(null); }} onRemove={() => { onRemove(r.id); onOpen(null); }} onCancel={() => onOpen(null)} /></li>;
        return (
          <li key={r.id}>
            <button type="button" disabled={disabled} onClick={() => onOpen(r.id)} className="flex w-full cursor-pointer gap-3 rounded-[16px] border-2 border-ink/10 bg-card p-3.5 text-left text-[16px] leading-relaxed transition-colors hover:border-ink/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-marigold disabled:cursor-default sm:p-4">
              <span className="w-10 shrink-0 pt-0.5 text-[14px] font-extrabold tabular-nums text-pink">{n(clock(from))}</span>
              <span className="block min-w-0 flex-1 space-y-1.5 [overflow-wrap:anywhere]">
                {place ? <span className="block text-[14px] font-bold text-ink/60">{place}</span> : null}
                {r.say ? <span className="block text-[17px] text-ink"><span className={cn("mr-1.5 inline-block rounded-lg px-2 text-[15px] font-bold", tint(r.who))}>{nameOf(r.who)}</span>{r.say}</span> : null}
                {r.see ? <span className="flex gap-2 text-ink/75"><Eye className="mt-1 h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0"><span className="sr-only">{t("দেখা যায়: ", "Seen: ")}</span>{r.see}</span></span> : null}
                {sound ? <span className="flex gap-2 text-ink/75"><Volume2 className="mt-1 h-4 w-4 shrink-0" aria-hidden /><span className="min-w-0"><span className="sr-only">{t("শব্দ: ", "Sound: ")}</span>{sound}</span></span> : null}
                {r.screen ? <span className="block text-ink"><span className="mr-1.5 text-[14px] font-bold text-ink/60">{t("পর্দায় লেখা", "On screen")}</span><span className="rounded-md bg-ink px-2 py-0.5 text-[15px] font-bold text-white [box-decoration-break:clone]">{r.screen}</span></span> : null}
              </span>
              <Pencil className="mt-1 h-4 w-4 shrink-0 text-ink/45" aria-hidden /><span className="sr-only">{t("বদলান", "Change")}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function RowForm({ row, people, last, onDone, onRemove, onCancel }: { row: Row; people: { id: string; name: string }[]; /** the only row: it cannot go */ last: boolean; onDone: (r: Row) => void; onRemove: () => void; onCancel: () => void }) {
  const { t } = useSay(), [r, setR] = useState(row), [screen, setScreen] = useState(!!row.screen), box = useRef<HTMLDivElement>(null);
  const spoken = r.who !== "", put = (x: Partial<Row>) => setR({ ...r, ...x }), empty = isEmpty(r) || (spoken && !r.say.trim());
  useEffect(() => { box.current?.scrollIntoView({ block: "nearest" }); box.current?.focus({ preventScroll: true }); }, []);
  const who: [string, string][] = [...people.map((p): [string, string] => [p.id, p.name]), [NARRATOR_ID, t("বর্ণনাকারী", "Narrator")], ["", t("কেউ না, শুধু দেখা যায়", "Nobody, it is only seen")]];
  return (
    <div ref={box} tabIndex={-1} role="group" aria-label={t("এই অংশটা বদলান", "Change this part")} onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }} className="scroll-mb-28 scroll-mt-20 space-y-4 rounded-[18px] border-[3px] border-ink bg-card p-4 shadow-[4px_4px_0_#1a1033] focus:outline-none sm:p-5">
      <fieldset>
        <legend className="text-[15px] font-bold text-ink">{t("কে বলে?", "Who says it?")}</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {who.map(([id, name]) => (
            <button key={id || "-"} type="button" aria-pressed={r.who === id} onClick={() => setR(saidByNow(r, id))} className={cn("min-h-11 cursor-pointer rounded-full border-2 border-ink px-3.5 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-marigold", r.who === id ? "bg-ink text-white" : "bg-card text-ink hover:bg-marigold/40")}>{name}</button>
          ))}
        </div>
      </fieldset>
      {spoken ? <div><Label htmlFor={`say-${row.id}`} className="text-[15px]">{t("কী বলে", "What is said")}</Label><Textarea id={`say-${row.id}`} rows={2} maxLength={SAY_MAX} className="mt-1.5 text-[17px]" value={r.say} onChange={(e) => put({ say: e.target.value })} /></div> : null}
      <div><Label htmlFor={`see-${row.id}`} className="text-[15px]">{t("কী দেখা যায়", "What is seen")}</Label><Textarea id={`see-${row.id}`} rows={2} maxLength={SEE_MAX} className="mt-1.5" value={r.see} onChange={(e) => put({ see: e.target.value })} placeholder={t("খালি রাখলে আমরা ঠিক করব", "Leave it empty and we decide")} /></div>
      {screen ? <div><Label htmlFor={`screen-${row.id}`} className="text-[15px]">{t("পর্দায় লেখা", "Text on the screen")}</Label><Input id={`screen-${row.id}`} maxLength={SCREEN_MAX} className="mt-1.5" value={r.screen} onChange={(e) => put({ screen: e.target.value })} /></div>
        : <button type="button" onClick={() => setScreen(true)} className="min-h-10 cursor-pointer text-[15px] font-bold text-pink underline-offset-4 hover:underline">{t("পর্দায় লেখা যোগ করুন", "Add text on the screen")}</button>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3 pt-1">
        <Button type="button" disabled={empty} onClick={() => onDone(cleanRow(r))}>{t("ঠিক আছে", "Done")}</Button>
        <button type="button" onClick={onCancel} className="min-h-11 cursor-pointer px-1 text-[16px] font-bold text-ink underline-offset-4 hover:underline">{t("থাক", "Cancel")}</button>
        {last ? null : <button type="button" onClick={onRemove} className="ml-auto inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 text-[16px] font-bold text-destructive underline-offset-4 hover:underline"><Trash2 className="h-4 w-4" aria-hidden /> {t("বাদ দিন", "Leave out")}</button>}
      </div>
    </div>
  );
}

/** What of the text is not in the film, each with a way back. */
export function LeftList({ items, onBack, full, disabled }: { items: { text: string; k: number }[]; onBack: (k: number) => void; /** the film can hold no more rows */ full: boolean; disabled: boolean }) {
  const { t } = useSay();
  return (
    <ul className="mt-2 space-y-2">
      {items.map((l) => (
        <li key={l.k} className="flex items-start justify-between gap-3 rounded-xl bg-card/70 px-3 py-2">
          <span className="min-w-0 text-[15px] text-ink/80 [overflow-wrap:anywhere]">{l.text}</span>
          <button type="button" disabled={disabled || full} onClick={() => onBack(l.k)} className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 text-[15px] font-bold text-pink underline-offset-4 hover:underline disabled:cursor-default disabled:opacity-45"><Undo2 className="h-4 w-4" aria-hidden /> {t("ফেরান", "Put back")}</button>
        </li>
      ))}
    </ul>
  );
}
