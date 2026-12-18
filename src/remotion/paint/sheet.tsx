/**
 * A contact sheet for the A5 text and paint components (scripts/sheet-text-paint.ts renders it with renderStill):
 * every write medium mid-stroke, the after-effects, every text effect mid-run, letters as particles, and paints at
 * several points of their reveal. Each cell sets its own clock, so one still shows many moments.
 *
 * It has its own entry point (sheet-entry.ts), so it is not part of the app's composition list.
 */
import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import type { Paint, Write } from "../stage/types";
import { KineticText } from "../text/KineticText";
import { LetterParticles } from "../text/LetterParticles";
import { WriteSvg } from "../text/WriteSvg";
import { clusterLook, readKineticFx, type KineticFx } from "../text/fx";
import { layoutText } from "../text/measure";
import { PaintSvg } from "./PaintSvg";

export const SHEET_W = 1080;
export const SHEET_H = 1920;
export const SHEET_PAGES = ["write", "after", "fx", "particles", "paint", "paint2"] as const;
export type SheetPage = (typeof SHEET_PAGES)[number];

const SLOGAN = "রাষ্ট্রভাষা বাংলা চাই";
const Cell: React.FC<{ x: number; y: number; w: number; h: number; bg: string; label: string; dark?: boolean; children: React.ReactNode }> = ({ x, y, w, h, bg, label, dark, children }) => (
  <g transform={`translate(${x} ${y})`}>
    <clipPath id={`cell${Math.round(x)}_${Math.round(y)}`}>
      <rect x={0} y={0} width={w} height={h} rx={14} />
    </clipPath>
    <rect x={0} y={0} width={w} height={h} rx={14} fill={bg} />
    <text x={14} y={28} fontFamily="monospace" fontSize={20} fill={dark ? "#d8d8d8" : "#555555"}>
      {label}
    </text>
    <g clipPath={`url(#cell${Math.round(x)}_${Math.round(y)})`}>{children}</g>
  </g>
);

/** grid cell positions: `cols` columns, rows of height `rh`, starting under the page title */
const grid = (k: number, cols: number, rh: number) => {
  const w = (SHEET_W - 30 * (cols + 1)) / cols;
  return { x: 30 + (k % cols) * (w + 30), y: 110 + Math.floor(k / cols) * (rh + 24), w, h: rh };
};

const BG: Record<string, { bg: string; dark?: boolean }> = {
  pen: { bg: "#fbf8ef" },
  marker: { bg: "#ffffff" },
  print: { bg: "#f4f1e6" },
  chalk: { bg: "#21412f", dark: true },
  brush: { bg: "#efe6d2" },
  spray: { bg: "#4b4f57", dark: true },
  neon: { bg: "#0c0a1a", dark: true },
  carve: { bg: "#b98552" },
  sand: { bg: "#e3c891" },
  steam: { bg: "#7d93a3", dark: true },
};

const WritePage: React.FC = () => {
  const media: Write["medium"][] = ["pen", "marker", "print", "chalk", "brush", "spray", "neon", "carve", "sand", "steam"];
  return (
    <>
      {media.map((m, k) => {
        const g = grid(k, 2, 300);
        const w: Write = { on: "board", text: SLOGAN, medium: m, t: 0, d: 0.5 };
        return (
          <Cell key={m} {...g} {...BG[m]} label={`${m} · 60%`}>
            <WriteSvg write={w} sec={1.8} shotSec={6} x={20} y={70} width={g.w - 40} style={{ size: 58 }} seed={k + 3} />
          </Cell>
        );
      })}
    </>
  );
};

const AfterPage: React.FC = () => {
  const cells: { label: string; w: Write; sec: number; bg: string; dark?: boolean }[] = [
    { label: "brush · drip, 1.4 s after", w: { on: "p", text: SLOGAN, medium: "brush", t: 0, d: 0.3, then: "drip" }, sec: 3.2, bg: "#efe6d2" },
    { label: "spray · drip", w: { on: "p", text: "জেগে ওঠো", medium: "spray", t: 0, d: 0.3, then: "drip" }, sec: 3.4, bg: "#4b4f57", dark: true },
    { label: "pen · dry (still wet)", w: { on: "p", text: "প্রিয় মা,", medium: "pen", t: 0, d: 0.2, then: "dry" }, sec: 1.3, bg: "#fbf8ef" },
    { label: "chalk · smudge", w: { on: "p", text: "ক্ষমা চাই", medium: "chalk", t: 0, d: 0.2, then: "smudge" }, sec: 2.2, bg: "#21412f", dark: true },
    { label: "sand · wash_away, half", w: { on: "p", text: "নদী আর আমি", medium: "sand", t: 0, d: 0.2, then: "wash_away" }, sec: 2.0, bg: "#e3c891" },
    { label: "pen · three lines, 75%", w: { on: "p", text: "আমার ভাইয়ের রক্তে রাঙানো একুশে ফেব্রুয়ারি", medium: "pen", t: 0, d: 0.6 }, sec: 1.8, bg: "#fbf8ef" },
    { label: "marker · English, done", w: { on: "p", text: "Exam at 10 sharp!", medium: "marker", t: 0, d: 0.2 }, sec: 3, bg: "#ffffff" },
    { label: "chalk · Bangla digits, 40%", w: { on: "p", text: "৳ ১২৩৪ + ৫৬", medium: "chalk", t: 0, d: 0.4 }, sec: 1.0, bg: "#21412f", dark: true },
  ];
  return (
    <>
      {cells.map((c, k) => {
        const g = grid(k, 2, 360);
        return (
          <Cell key={k} {...g} bg={c.bg} dark={c.dark} label={c.label}>
            <WriteSvg write={c.w} sec={c.sec} shotSec={4} x={20} y={70} width={g.w - 40} style={{ size: 54 }} seed={k + 11} />
          </Cell>
        );
      })}
    </>
  );
};

/** The first moment the sheet's glitch is mid-burst (bursts are seeded, so search rather than guess). */
const GLITCH_SEC = (() => {
  const lay = layoutText("সংকেত হারিয়ে গেছে", { size: 60 });
  const fx = readKineticFx([{ t: 0, kind: "glitch", d: 0.5, rate: 2 }]);
  for (let s = 0; s < 2; s += 1 / 60) if (lay.clusters.some((c) => clusterLook(fx, lay.clusters, c.i, s, 4, 8).ghosts.length)) return s + 0.03;
  return 0.3;
})();

const FxPage: React.FC = () => {
  const cells: { label: string; text: string; fx: KineticFx; sec: number }[] = [
    { label: "scramble · 50%", text: "প্রশ্ন ১: বিজ্ঞান", fx: { t: 0, kind: "scramble", d: 0.5 }, sec: 1.0 },
    { label: "glitch · in a burst", text: "সংকেত হারিয়ে গেছে", fx: { t: 0, kind: "glitch", d: 0.5, rate: 2 }, sec: GLITCH_SEC },
    { label: "melt · 60%", text: "পরীক্ষা শেষ", fx: { t: 0, kind: "melt", d: 0.5 }, sec: 1.2 },
    { label: "shuffle · out", text: "স্বপ্ন দেখি", fx: { t: 0, kind: "shuffle", d: 0.5 }, sec: 0.8 },
    { label: "redact · 60%", text: "গোপন নথি ক্ষতিপূরণ", fx: { t: 0, kind: "redact", d: 0.5 }, sec: 1.2 },
    { label: "counter · 50% of ৳ ২৫০০", text: "দাম ৳ ২৫০০", fx: { t: 0, kind: "counter", d: 0.5 }, sec: 1.0 },
    { label: "flicker", text: "খোলা আছে", fx: { t: 0, kind: "flicker", d: 0.5 }, sec: 0.5 },
    { label: "typewriter · 55%", text: "চিঠি লিখছি", fx: { t: 0, kind: "typewriter", d: 0.5 }, sec: 1.1 },
    { label: "bounce_in · 45%", text: "শুভ নববর্ষ", fx: { t: 0, kind: "bounce_in", d: 0.5 }, sec: 0.9 },
    { label: "shake", text: "ভূমিকম্প!", fx: { t: 0, kind: "shake", d: 0.5 }, sec: 0.6 },
  ];
  return (
    <>
      {cells.map((c, k) => {
        const g = grid(k, 2, 300);
        return (
          <Cell key={k} {...g} bg="#fffdf6" label={c.label}>
            <KineticText text={c.text} fx={[c.fx]} sec={c.sec} shotSec={4} x={24} y={100} width={g.w - 48} style={{ font: "anek", size: 60, weight: 700 }} fill="#1b1b2f" seed={k * 7 + 1} />
          </Cell>
        );
      })}
    </>
  );
};

const ParticlesPage: React.FC = () => {
  const cells: { label: string; mode: "disperse" | "assemble"; p: number; drift: "up" | "wind" | "burst" }[] = [
    { label: "disperse · 0", mode: "disperse", p: 0, drift: "up" },
    { label: "disperse · 25% (up)", mode: "disperse", p: 0.25, drift: "up" },
    { label: "disperse · 55% (up)", mode: "disperse", p: 0.55, drift: "up" },
    { label: "disperse · 40% (wind)", mode: "disperse", p: 0.4, drift: "wind" },
    { label: "assemble · 40% (burst)", mode: "assemble", p: 0.4, drift: "burst" },
    { label: "assemble · 80% (up)", mode: "assemble", p: 0.8, drift: "up" },
  ];
  return (
    <>
      {cells.map((c, k) => {
        const g = grid(k, 1, 250);
        return (
          <Cell key={k} {...g} bg="#14213d" dark label={c.label}>
            <LetterParticles text="অ আ ক্ষ ঞ্জ র্ক শ্রী কি" mode={c.mode} progress={c.p} drift={c.drift} x={60} y={150} width={g.w - 120} style={{ font: "baloo", size: 64, weight: 700 }} fill="#ffd23f" spark="#ff9f1c" seed={5} />
          </Cell>
        );
      })}
    </>
  );
};

const PaintCells: React.FC<{ cells: { label: string; paint: Paint; sec: number; bg?: string }[]; cols: number; rh: number }> = ({ cells, cols, rh }) => (
  <>
    {cells.map((c, k) => {
      const g = grid(k, cols, rh);
      return (
        <Cell key={k} {...g} bg={c.bg ?? "#ece7dc"} label={c.label}>
          <PaintSvg paint={c.paint} sec={c.sec} shotSec={4} x={10} y={40} width={g.w - 20} height={g.h - 50} ground seed={k + 1} />
        </Cell>
      );
    })}
  </>
);

const PaintPage: React.FC = () => {
  const alpana: Paint = { id: "p1", on: "floor", image: "alpana_lotus_01", medium: "rice_paste", order: "radial", t: 0, d: 0.75 };
  const rick: Paint = { id: "p2", on: "tin_panel", image: "rickshaw_peacock_03", medium: "brush", order: "strokes", t: 0, d: 0.75 };
  return (
    <PaintCells
      cols={2}
      rh={400}
      cells={[
        { label: "alpana · rice_paste radial 30%", paint: alpana, sec: 0.9 },
        { label: "alpana · 70%", paint: alpana, sec: 2.1 },
        { label: "alpana · done", paint: alpana, sec: 3.5 },
        { label: "alpana_02 · chalk dots 50%", paint: { ...alpana, image: "alpana_02", medium: "chalk", order: "dots" }, sec: 1.5 },
        { label: "rickshaw peacock · strokes 45%", paint: rick, sec: 1.35 },
        { label: "rickshaw peacock · done, drip", paint: { ...rick, then: "drip" }, sec: 3.9 },
        { label: "rickshaw flower · fill_regions 55%", paint: { ...rick, image: "rickshaw_flower_07", order: "fill_regions" }, sec: 1.65 },
        { label: "rickshaw flower · done", paint: { ...rick, image: "rickshaw_flower_07", order: "fill_regions" }, sec: 3.5 },
      ]}
    />
  );
};

const Paint2Page: React.FC = () => {
  const mural: Paint = { id: "p3", on: "wall", image: "mural_village_river_02", medium: "brush", order: "fill_regions", t: 0, d: 0.75 };
  return (
    <PaintCells
      cols={2}
      rh={400}
      cells={[
        { label: "mural · fill_regions 40%", paint: mural, sec: 1.2 },
        { label: "mural · done, dry (wet)", paint: { ...mural, then: "dry" }, sec: 3.1 },
        { label: "mural · scan, crayon 60%", paint: { ...mural, medium: "crayon", order: "scan" }, sec: 1.8 },
        { label: "mural · spray, smudge", paint: { ...mural, image: "mural_04", medium: "spray", then: "smudge" }, sec: 3.8 },
        { label: "mehndi · strokes 60%", paint: { id: "p4", on: "hand", image: "mehndi_paisley_01", medium: "mehndi", order: "strokes", t: 0, d: 0.75 }, sec: 1.8 },
        { label: "mehndi · done", paint: { id: "p4", on: "hand", image: "mehndi_paisley_01", medium: "mehndi", order: "strokes", t: 0, d: 0.75 }, sec: 3.5 },
        { label: "alpana_09 · ink scan 50%", paint: { id: "p5", on: "paper", image: "alpana_09", medium: "ink", order: "scan", t: 0, d: 0.75 }, sec: 1.5 },
        { label: "alpana · wash_away half", paint: { id: "p6", on: "floor", image: "alpana_lotus_01", medium: "rice_paste", order: "radial", t: 0, d: 0.5, then: "wash_away" }, sec: 2.8 },
      ]}
    />
  );
};

const TITLES: Record<SheetPage, string> = {
  write: "writes · every medium, mid-stroke",
  after: "writes · then, lines, Latin, digits",
  fx: "text effects on grapheme clusters",
  particles: "letters as particles (whole clusters)",
  paint: "paints · alpana, rickshaw art",
  paint2: "paints · mural, mehndi, media and then",
};

const Sheet: React.FC<{ page?: string }> = ({ page }) => {
  const pg: SheetPage = (SHEET_PAGES as readonly string[]).includes(String(page)) ? (page as SheetPage) : "write";
  return (
    <AbsoluteFill style={{ background: "#d9d4c7" }}>
      <svg width={SHEET_W} height={SHEET_H} viewBox={`0 0 ${SHEET_W} ${SHEET_H}`}>
        <text x={30} y={66} fontFamily="monospace" fontSize={30} fill="#222222">
          {TITLES[pg]}
        </text>
        {pg === "write" && <WritePage />}
        {pg === "after" && <AfterPage />}
        {pg === "fx" && <FxPage />}
        {pg === "particles" && <ParticlesPage />}
        {pg === "paint" && <PaintPage />}
        {pg === "paint2" && <Paint2Page />}
      </svg>
    </AbsoluteFill>
  );
};

export const TextPaintSheetRoot: React.FC = () => (
  <Composition
    id="TextPaintSheet"
    component={Sheet as unknown as React.FC<Record<string, unknown>>}
    width={SHEET_W}
    height={SHEET_H}
    fps={30}
    durationInFrames={1}
    defaultProps={{ page: "write" }}
  />
);
