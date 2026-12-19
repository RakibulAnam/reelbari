/**
 * The kinetic contact sheet (scripts/sheet-kinetic.ts renders it with renderStill): kinetic type caught mid-move in
 * every entrance, layout, lyric mode and exit (Bangla first, with the hardest conjuncts), line.flow's beat grid, era
 * panels side by side and merging, the nine era grades, and every format's beat plan. Each cell picks its own moment,
 * so one still shows many. A short mp4 (KineticReel) shows the same things moving.
 *
 * It has its own entry point (sheet-entry.ts), so it is not part of the app's composition list.
 */
import React, { useState } from "react";
import { AbsoluteFill, Composition, useCurrentFrame } from "remotion";
import { FORMAT_LIST, beatPlan } from "../../lib/formats";
import { songForm } from "../../lib/sound/music";
import { waitForFonts } from "../fonts";
import { PlaceLayer, placeFor } from "../place";
import type { Panels } from "../stage/types";
import { clusterPrefix, toBanglaDigits } from "../text/graphemes";
import { flowPlan, flowWordTimes, FLOW_ENABLED } from "./flow";
import { gradeFor, ERA_GRADES } from "./grade";
import { KineticType, type KineticTrack } from "./KineticType";
import { beatsOf, lyricTiming } from "./lyrics";
import { GradedFrame, PanelFrame } from "./PanelFrame";
import type { Box } from "./place";
import { EXIT_SEC, kineticTiming, type WordTime } from "./timing";

export const KINETIC_SHEET_PAGES = ["entrances", "layouts", "lyrics", "exits", "flow", "panels", "grades", "formats"] as const;
export type KineticSheetPage = (typeof KINETIC_SHEET_PAGES)[number];

const CELL_W = 540, CELL_H = 960, COLS = 3;

// our own lines (no real poem or song): a river poem, a monsoon lyric, a motivational line, the conjunct stress test
const POEM = "নদীর ধারে *কৃষ্ণচূড়া* জ্বলে আগুনের মতো।\nস্বপ্ন ভাসে জলের বুকে, ক্ষমা চায় না কেউ।";
const HARD = "ক্ষুদ্র স্বপ্নে শ্রদ্ধা আর রাষ্ট্রের জ্যোৎস্না";
const EN = "Never stop. The *river* keeps going, so do you!";
const LYRIC = ["বৃষ্টি নামে টিনের চালে", "মন ছুটে যায় নদীর পারে", "আয় রে সবাই নাচি গাই"];

const Place: React.FC<{ what: string; era?: string; year?: number; seed?: number; dim?: number; style?: string; frame?: number }> = ({ what, era, year, seed = 7, dim = 0.28, style = "flatCartoon", frame = 40 }) => {
  const plan = placeFor(what, { seed, style, ...(era ? { era } : {}), ...(year !== undefined ? { year } : {}) });
  return (
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", left: 0, top: 0 }}>
      <PlaceLayer plan={plan} frame={frame} style={style} uid={`p${what}${seed}${era ?? ""}`} />
      {dim > 0 && <rect width={1080} height={1920} fill="#000" opacity={dim} />}
    </svg>
  );
};

/** seconds just after word k of a text starts (so it is mid-entrance) */
function secAtWord(text: string, k: number, after = 0.12, start = 0.2, end = 5, unit?: string): number {
  const t = kineticTiming(text, { start, end, shotEnd: 7, unit });
  return (t.words[Math.min(k, t.words.length - 1)]?.t0 ?? 0) + after;
}
function secInExit(text: string, page = 0, share = 0.5, start = 0.2, end = 5): number {
  const t = kineticTiming(text, { start, end, shotEnd: 7 });
  return (t.pages[page]?.t1 ?? 0) + EXIT_SEC * share;
}

type KCell = { label: string; place: string; text: string; sec: number; track: KineticTrack; words?: WordTime[]; beats?: number[]; font?: "anek" | "baloo" | "hind"; size?: number; box?: Box; board?: Box; seed?: number };

function kineticCells(page: string): KCell[] {
  const tr = (entrance: string, layout = "stack", exit = "fade", emphasis = "stress", unit = "word"): KineticTrack => ({ entrance, layout, exit, emphasis, unit });
  if (page === "entrances") return [
    { label: "pop · stack", place: "river", text: POEM, sec: secAtWord(POEM, 4, 0.1), track: tr("pop") },
    { label: "fly_in · stack", place: "village_yard", text: POEM, sec: secAtWord(POEM, 4, 0.12), track: tr("fly_in") },
    { label: "type_on · cascade", place: "ghat", text: POEM, sec: secAtWord(POEM, 3, 0.1), track: tr("type_on", "cascade") },
    { label: "drop · stack", place: "rooftop", text: POEM, sec: secAtWord(POEM, 4, 0.14), track: tr("drop") },
    { label: "pop · English", place: "dhaka_street", text: EN, sec: secAtWord(EN, 6, 0.1, 0.2, 4), track: tr("pop"), font: "anek" },
    { label: "letters (cluster unit) · pop", place: "field", text: HARD, sec: secAtWord(HARD, 3, 0.18, 0.2, 5, "grapheme_cluster"), track: tr("pop", "stack", "fade", "stress", "grapheme_cluster") },
  ];
  if (page === "layouts") return [
    { label: "stack", place: "tea_stall", text: POEM, sec: secAtWord(POEM, 5, 0.45), track: tr("pop", "stack") },
    { label: "cascade", place: "river", text: POEM, sec: secAtWord(POEM, 5, 0.45), track: tr("pop", "cascade") },
    { label: "orbit", place: "fairy_land", text: POEM, sec: secAtWord(POEM, 5, 0.45), track: tr("pop", "orbit") },
    { label: "path:wave", place: "beach", text: POEM, sec: secAtWord(POEM, 5, 0.45), track: tr("pop", "path:wave") },
    { label: "path:aurora_curtain", place: "field", text: POEM, sec: secAtWord(POEM, 5, 0.45), track: tr("pop", "path:aurora_curtain") },
    { label: "path:arc", place: "village_path", text: POEM, sec: secAtWord(POEM, 5, 0.45), track: tr("pop", "path:arc") },
  ];
  if (page === "lyrics") {
    const form = songForm("warm", 30);
    const ly = lyricTiming(LYRIC, form, { barsPerLine: 2 });
    const beats = beatsOf(form);
    const mid = (i: number) => (ly.words[i].start + ly.words[i].end) / 2;
    const afterBeat = beats.find((b) => b > ly.words[5].start) ?? 0;
    return [
      { label: "path:lyric (next line waits)", place: "bazaar", text: ly.text, words: ly.words, sec: mid(2), track: tr("pop", "path:lyric", "fade", "beat"), beats, font: "baloo" },
      { label: "path:karaoke (fill on the beat)", place: "rooftop", text: ly.text, words: ly.words, sec: mid(6), track: tr("pop", "path:karaoke", "fade", "beat"), beats, font: "baloo" },
      { label: "path:big_word · drop", place: "dhaka_street", text: ly.text, words: ly.words, sec: ly.words[4].start + 0.2, track: tr("drop", "path:big_word", "fade", "beat"), beats, font: "anek" },
      { label: "beat pulse · stack", place: "school_yard", text: ly.text, words: ly.words, sec: afterBeat + 0.03, track: tr("pop", "stack", "fade", "beat"), beats, font: "baloo" },
      { label: "stress · cascade · type_on", place: "ghat", text: POEM, sec: secAtWord(POEM, 3, 0.05), track: tr("type_on", "cascade", "fade", "stress") },
      { label: "on:board (a surface)", place: "classroom", text: "আজকের পড়া: *জ্যোৎস্না* আর ছায়া", sec: 3, track: tr("pop", "on:board"), board: { x: 150, y: 520, w: 780, h: 420 }, font: "hind", size: 64 },
    ];
  }
  // exits and the conjunct test
  return [
    { label: "exit: particles", place: "fairy_land", text: POEM, sec: secInExit(POEM, 0, 0.45), track: tr("pop", "stack", "particles") },
    { label: "exit: fall", place: "village_yard", text: POEM, sec: secInExit(POEM, 0, 0.5), track: tr("pop", "stack", "fall") },
    { label: "exit: fade", place: "river", text: POEM, sec: secInExit(POEM, 0, 0.5), track: tr("pop", "stack", "fade") },
    { label: "conjuncts · type_on", place: "old_dhaka_lane", text: HARD, sec: secAtWord(HARD, 2, 0.08), track: tr("type_on", "stack", "fade", "stress") },
    { label: "conjuncts · letters fly_in", place: "bazaar", text: HARD, sec: secAtWord(HARD, 2, 0.12, 0.2, 5, "grapheme_cluster"), track: tr("fly_in", "stack", "fade", "stress", "grapheme_cluster") },
    { label: "conjuncts · particles", place: "haunted_house", text: HARD, sec: secInExit(HARD, 0, 0.4), track: tr("pop", "stack", "particles") },
  ];
}

const Label: React.FC<{ text: string }> = ({ text }) => (
  <div style={{ position: "absolute", left: 0, top: 0, right: 0, padding: "18px 26px", background: "rgba(0,0,0,0.72)", color: "#fff", fontFamily: "Helvetica, Arial, sans-serif", fontSize: 44, fontWeight: 700, zIndex: 50 }}>{text}</div>
);

const Cell: React.FC<{ i: number; label: string; children: React.ReactNode }> = ({ i, label, children }) => (
  <div style={{ position: "absolute", left: (i % COLS) * CELL_W, top: Math.floor(i / COLS) * CELL_H, width: CELL_W, height: CELL_H, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: "scale(0.5)", transformOrigin: "0 0", background: "#222" }}>
      {children}
      <Label text={label} />
    </div>
  </div>
);

const KineticCellView: React.FC<{ c: KCell }> = ({ c }) => (
  <>
    <Place what={c.place} seed={c.seed} />
    <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", left: 0, top: 0 }}>
      {c.board && <rect x={c.board.x - 30} y={c.board.y - 30} width={c.board.w + 60} height={c.board.h + 60} rx={18} fill="#244b3a" stroke="#8a5a2b" strokeWidth={24} />}
      <KineticType text={c.text} words={c.words} sec={c.sec} start={0.2} end={5} shotEnd={7} track={c.track} beats={c.beats} font={c.font ?? "anek"} size={c.size ?? 84} surfaces={c.board ? { board: c.board } : undefined} seed={3} />
    </svg>
  </>
);

// ───────────── line.flow's grid ─────────────
const FlowChart: React.FC = () => {
  const form = songForm("comic", 30);
  const rows: { label: string; text: string; spb: number; swing: number; anchor: "downbeat" | "upbeat" }[] = [
    { label: "Bangla chant · 2 per beat · straight", text: "আমরা সবাই এক সাথে চলি নতুন দিনের পথে", spb: 2, swing: 0, anchor: "downbeat" },
    { label: "Bangla chant · 2 per beat · swing 0.2", text: "আমরা সবাই এক সাথে চলি নতুন দিনের পথে", spb: 2, swing: 0.2, anchor: "downbeat" },
    { label: "English rap · 3 per beat · upbeat pickup", text: "never gonna stop when the river keeps on running to the sea", spb: 3, swing: 0.1, anchor: "upbeat" },
    { label: "too dense: refused", text: "আমরা সবাই এক সাথে চলি নতুন দিনের পথে আলো জ্বেলে গান গেয়ে", spb: 1, swing: 0, anchor: "downbeat" },
  ];
  const W = 1620, x0 = 60, x1 = W - 60;
  return (
    <svg width={1620} height={1920} viewBox="0 0 1620 1920" style={{ position: "absolute", left: 0, top: 0, background: "#14121c" }}>
      <text x={60} y={90} fill="#fff" fontSize={52} fontWeight={700} fontFamily="Helvetica, Arial">line.flow (A-7): syllables on the song's beat grid</text>
      <text x={60} y={150} fill={FLOW_ENABLED ? "#7CFC9A" : "#ffb347"} fontSize={36} fontFamily="Helvetica, Arial">{`FLOW_ENABLED = ${FLOW_ENABLED} (gated until the listener test passes; preview drawn with the maths only)`}</text>
      {rows.map((r, ri) => {
        const bars: [number, number] = ri === 3 ? [2, 2] : [2, 3];
        const p = flowPlan(r.text, { syllablesPerBeat: r.spb, swing: r.swing, anchor: r.anchor, bars }, form);
        const t0 = form.markers[bars[0]] - form.barSec / form.beatsPerBar, t1 = form.markers[bars[1]] + form.barSec;
        const X = (t: number) => x0 + ((t - t0) / (t1 - t0)) * (x1 - x0);
        const y = 260 + ri * 420;
        const beatSec = form.barSec / form.beatsPerBar;
        const ticks: number[] = [];
        for (let t = Math.ceil(t0 / beatSec) * beatSec; t <= t1 + 1e-6; t += beatSec) ticks.push(t);
        return (
          <g key={ri}>
            <text x={x0} y={y} fill="#fff" fontSize={36} fontWeight={700} fontFamily="Helvetica, Arial">{r.label}</text>
            <text x={x0} y={y + 44} fill={p.ok ? "#7CFC9A" : "#ff6b6b"} fontSize={28} fontFamily="Helvetica, Arial">{p.ok ? `fits bars ${p.bars[0]}–${p.bars[1]} · density ${p.density} · stretch ${Math.min(...p.words.map((w) => w.stretch))}–${Math.max(...p.words.map((w) => w.stretch))}` : p.reason}</text>
            <rect x={x0} y={y + 70} width={x1 - x0} height={240} fill="#1f1c2b" rx={12} />
            {ticks.map((t, k) => { const bar = form.markers.some((m) => Math.abs(m - t) < 1e-3); return <line key={k} x1={X(t)} x2={X(t)} y1={y + 70} y2={y + 310} stroke={bar ? "#ffd23f" : "#4a4560"} strokeWidth={bar ? 4 : 2} />; })}
            {p.syllables.filter((s) => s.t >= t0 && s.t <= t1).map((s, k) => (
              <g key={k}>
                <rect x={X(s.t)} y={y + 110 + (s.word % 2) * 90} width={Math.max(6, X(s.t + s.d) - X(s.t))} height={70} rx={8} fill={s.stress ? "#e85d75" : "#5b8fd1"} opacity={0.9} />
                <text x={X(s.t) + 6} y={y + 158 + (s.word % 2) * 90} fill="#fff" fontSize={30} fontFamily="'Hind Siliguri', sans-serif" fontWeight={600}>{s.text}</text>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
};

// ───────────── every format's beats ─────────────
const ROLE_COLORS = ["#e85d75", "#5b8fd1", "#f2c14e", "#3c8a5a", "#9b59b6", "#e67e22", "#1abc9c", "#c0392b"];
const FormatsChart: React.FC = () => {
  const W = 1620, x0 = 420, x1 = W - 40, rowH = 128;
  return (
    <svg width={1620} height={1920} viewBox="0 0 1620 1920" style={{ position: "absolute", left: 0, top: 0, background: "#f7f3ea" }}>
      <text x={40} y={70} fontSize={44} fontWeight={700} fontFamily="Helvetica, Arial" fill="#111">Formats: beats of a 30 s reel (song formats cut on the beat)</text>
      {FORMAT_LIST.map((f, i) => {
        const p = beatPlan(f.id, 30, { lang: "bn" });
        const y = 110 + i * rowH;
        const X = (t: number) => x0 + (t / 30) * (x1 - x0);
        const roles = [...new Set(p.beats.map((b) => b.role))];
        return (
          <g key={f.id}>
            <text x={40} y={y + 48} fontSize={38} fontWeight={700} fontFamily="'Anek Bangla', 'Hind Siliguri', sans-serif" fill="#111">{f.name.bn}</text>
            <text x={40} y={y + 92} fontSize={24} fontFamily="Helvetica, Arial" fill="#555">{`${f.id} · ${f.sound.music === "none" ? "no music" : f.sound.music} · ${f.captions.style}`}</text>
            {p.beats.map((b, k) => (
              <g key={k}>
                <rect x={X(b.t0) + 1} y={y + 12} width={Math.max(2, X(b.t1) - X(b.t0) - 2)} height={84} rx={6} fill={ROLE_COLORS[roles.indexOf(b.role) % ROLE_COLORS.length]} opacity={b.slotStart ? 1 : 0.72} />
                {X(b.t1) - X(b.t0) > 70 && <text x={X(b.t0) + 8} y={y + 62} fontSize={22} fontFamily="'Hind Siliguri', sans-serif" fill="#fff" fontWeight={600}>{clusterPrefix(b.label, Math.max(2, Math.floor((X(b.t1) - X(b.t0)) / 22)))}</text>}
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
};

// ───────────── panels and grades ─────────────
type PCell = { label: string; panels: Panels; t: number; places: string[] };
const PANEL_CELLS: PCell[] = [
  { label: "split_v · 1996 | 2026", t: 0.3, places: ["dhaka_street", "dhaka_street"], panels: { layout: "split_v", items: [{ era: "nostalgia", year: 1996 }, { era: "now", year: 2026 }] } },
  { label: "split_h · 1965 / 2026", t: 0.3, places: ["village_yard", "village_yard"], panels: { layout: "split_h", items: [{ era: "pak", year: 1965 }, { era: "now", year: 2026 }] } },
  { label: "grid3 · 1920 / 1980 / 2026", t: 0.3, places: ["river", "river", "river"], panels: { layout: "grid3", items: [{ era: "colonial", year: 1920 }, { era: "nostalgia", year: 1980 }, { era: "now", year: 2026 }] } },
  { label: "pip · 2005 inset over 2026", t: 0.3, places: ["bedroom_city", "bedroom_city"], panels: { layout: "pip", items: [{ era: "now", year: 2026 }, { era: "y2k", year: 2005 }] } },
  { label: "merge: dissolve (mid)", t: 0.77, places: ["tea_stall", "tea_stall"], panels: { layout: "split_v", merge: { t: 0.7, style: "dissolve" }, items: [{ era: "nostalgia", year: 1988 }, { era: "now", year: 2026 }] } },
  { label: "merge: wipe (mid)", t: 0.76, places: ["ghat", "ghat"], panels: { layout: "split_h", merge: { t: 0.7, style: "wipe" }, items: [{ era: "pak", year: 1958, grade: "sepia" }, { era: "now", year: 2026 }] } },
];

export type KineticSheetProps = { page: string };

const Fonts: React.FC = () => {
  useState(() => { void waitForFonts(["anek", "baloo"]); return 0; });
  return null;
};

export const KineticSheet: React.FC<KineticSheetProps> = ({ page }) => {
  const frame = useCurrentFrame();
  let body: React.ReactNode;
  if (page === "flow") body = <FlowChart />;
  else if (page === "formats") body = <FormatsChart />;
  else if (page === "panels") body = PANEL_CELLS.map((c, i) => (
    <Cell key={i} i={i} label={c.label}>
      <PanelFrame panels={c.panels} t={c.t} frame={frame + 12} lang="bn" render={(it, k) => <Place what={c.places[k] ?? c.places[0]} era={it.era} year={it.year} dim={0} seed={5} />} />
    </Cell>
  ));
  else if (page === "grades") body = ERA_GRADES.map((g, i) => (
    <Cell key={g} i={i} label={`grade: ${g}`}>
      <GradedFrame look={gradeFor(undefined, undefined, g)} frame={frame + 12} year={1990}>
        <Place what="village_yard" dim={0} seed={9} />
      </GradedFrame>
    </Cell>
  ));
  else body = kineticCells(page).map((c, i) => <Cell key={i} i={i} label={`${c.label} @${c.sec.toFixed(2)}s`}><KineticCellView c={c} /></Cell>);
  return (
    <AbsoluteFill style={{ background: "#111" }}>
      <Fonts />
      {body}
    </AbsoluteFill>
  );
};

export function kineticSheetSize(page: string): { width: number; height: number } {
  if (page === "flow" || page === "formats") return { width: 1620, height: 1920 };
  const n = page === "grades" ? ERA_GRADES.length : 6;
  return { width: COLS * CELL_W, height: Math.ceil(n / COLS) * CELL_H };
}

// ───────────── a short moving reel of the same ─────────────
export type KineticReelProps = { what: string };
const REEL_SEC = 8;

export const KineticReel: React.FC<KineticReelProps> = ({ what }) => {
  const frame = useCurrentFrame();
  const sec = frame / 30;
  if (what === "panels") {
    const panels: Panels = { layout: "split_v", merge: { t: 0.62, style: "dissolve" }, items: [{ era: "nostalgia", year: 1996 }, { era: "now", year: 2026 }] };
    return (
      <AbsoluteFill style={{ background: "#000" }}>
        <Fonts />
        <PanelFrame panels={panels} t={sec / REEL_SEC} frame={frame} lang="bn" render={(it) => <Place what="dhaka_street" era={it.era} year={it.year} dim={0} seed={5} frame={frame} />} />
      </AbsoluteFill>
    );
  }
  let text = POEM, words: WordTime[] | undefined, track: KineticTrack = { entrance: "type_on", layout: "cascade", emphasis: "stress", exit: "particles" }, beats: number[] | undefined, place = "river", font: "anek" | "baloo" = "anek";
  if (what === "lyric") {
    const form = songForm("warm", 30);
    const ly = lyricTiming(LYRIC, form, { barsPerLine: 1, startBar: 0 });
    text = ly.text; words = ly.words; beats = beatsOf(form); track = { entrance: "pop", layout: "path:karaoke", emphasis: "beat", exit: "fade" }; place = "rooftop"; font = "baloo";
  } else if (what === "rap") {
    const form = songForm("comic", 30);
    const p = flowPlan("never gonna stop when the river keeps on running", { syllablesPerBeat: 2, swing: 0.12, anchor: "upbeat", bars: [0, 2] }, form);
    text = p.words.map((w) => w.text).join(" "); words = flowWordTimes(p); beats = beatsOf(form); track = { entrance: "drop", layout: "path:big_word", emphasis: "beat", exit: "fade" }; place = "dhaka_street";
  }
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Fonts />
      <Place what={place} frame={frame} />
      <svg width={1080} height={1920} viewBox="0 0 1080 1920" style={{ position: "absolute", left: 0, top: 0 }}>
        <KineticType text={text} words={words} sec={sec} start={0.3} end={6.5} shotEnd={REEL_SEC} track={track} beats={beats} font={font} seed={4} />
        {what === "rap" && <text x={540} y={1840} textAnchor="middle" fill="#ffb347" fontSize={34} fontFamily="Helvetica, Arial">{`line.flow preview (gated: FLOW_ENABLED = ${FLOW_ENABLED})`}</text>}
      </svg>
    </AbsoluteFill>
  );
};

export const KineticSheetRoot: React.FC = () => (
  <>
    <Composition id="KineticSheet" component={KineticSheet} width={1620} height={1920} fps={30} durationInFrames={1} defaultProps={{ page: "entrances" } as KineticSheetProps}
      calculateMetadata={({ props }) => kineticSheetSize(props.page)} />
    <Composition id="KineticReel" component={KineticReel} width={1080} height={1920} fps={30} durationInFrames={REEL_SEC * 30} defaultProps={{ what: "poem" } as KineticReelProps} />
  </>
);

/** the Bangla year as the panels label it (exposed for the sheet script's log) */
export const bnYear = (y: number) => toBanglaDigits(String(y));
