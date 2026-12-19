/**
 * Draws a panel shot (MASTER §1.9.4, A-4): each panel a full-frame picture (whatever the caller renders for it: the
 * 2D stage of that panel's set, a place, a screen) fitted into its box and graded for its own era. The grade is the
 * panel's own, so 1996 is faded and grainy right beside a clean 2026, and a merge carries the last panel to full
 * frame in its own grade.
 *
 * HTML layers inside a 1080×1920 AbsoluteFill-sized box: a CSS filter on the picture, a tint layer, grain from SVG
 * turbulence (re-seeded every frame, so it moves like film), a vignette, scan lines, a printed-photo or film border,
 * and a corner stamp. Year labels use Bangla digits in a Bangla reel.
 */
import React from "react";
import type { Panels, PanelItem } from "../stage/types";
import { toBanglaDigits } from "../text/graphemes";
import { breatheAt, type EraGradeLook } from "./grade";
import { coverFit, panelsAt, FRAME_H, FRAME_W } from "./panels";

export type PanelFrameProps = {
  panels: Panels;
  /** share of the shot, 0..1 */
  t: number;
  frame: number;
  fps?: number;
  /** draws panel i's full-frame (1080×1920) picture */
  render: (item: PanelItem, i: number) => React.ReactNode;
  /** a year chip on each panel */
  labels?: boolean;
  lang?: "bn" | "en";
  /** where each panel's picture is cropped about (0..1), by index */
  focus?: { x?: number; y?: number }[];
};

const Grain: React.FC<{ amount: number; frame: number; id: string; w: number; h: number }> = ({ amount, frame, id, w, h }) => (
  <svg width={w} height={h} style={{ position: "absolute", inset: 0, mixBlendMode: "overlay", opacity: Math.min(0.9, amount * 0.75), pointerEvents: "none" }}>
    <filter id={id}>
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={(frame % 97) + 1} stitchTiles="stitch" />
      <feColorMatrix type="saturate" values="0" />
    </filter>
    <rect width={w} height={h} filter={`url(#${id})`} />
  </svg>
);

const yearText = (year: number | undefined, lang: "bn" | "en") => (year === undefined ? "" : lang === "bn" ? toBanglaDigits(String(year)) : String(year));

const Overlays: React.FC<{ look: EraGradeLook; frame: number; w: number; h: number; uid: string; year?: number }> = ({ look, frame, w, h, uid, year }) => (
  <>
    {look.tintOp > 0 && <div style={{ position: "absolute", inset: 0, background: look.tint, opacity: look.tintOp, mixBlendMode: look.blend }} />}
    {look.grain > 0 && <Grain amount={look.grain} frame={frame} id={`${uid}g`} w={w} h={h} />}
    {look.scanlines > 0 && <div style={{ position: "absolute", inset: 0, opacity: look.scanlines * 0.5, backgroundImage: "repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0px, rgba(0,0,0,0.35) 2px, transparent 2px, transparent 6px)" }} />}
    {look.vignette > 0 && <div style={{ position: "absolute", inset: 0, background: `radial-gradient(ellipse at center, transparent ${Math.round(70 - look.vignette * 30)}%, rgba(0,0,0,${(0.25 + look.vignette * 0.55).toFixed(2)}) 100%)` }} />}
    {look.border === "photo" && <div style={{ position: "absolute", inset: 0, boxShadow: "inset 0 0 0 18px #f4efe3, inset 0 0 0 20px rgba(0,0,0,0.15)" }} />}
    {look.border === "film" && (
      <>
        <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 34, background: "repeating-linear-gradient(180deg, #111 0px, #111 22px, #e9e2cf 22px, #e9e2cf 34px, #111 34px, #111 48px)", opacity: 0.9 }} />
        <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 34, background: "repeating-linear-gradient(180deg, #111 0px, #111 22px, #e9e2cf 22px, #e9e2cf 34px, #111 34px, #111 48px)", opacity: 0.9 }} />
      </>
    )}
    {look.stamp === "vhs" && (
      <div style={{ position: "absolute", left: 40, top: 46, color: "#f4f4f4", fontFamily: "monospace", fontSize: 40, fontWeight: 700, textShadow: "2px 2px 0 #000", letterSpacing: 2 }}>
        ▶ PLAY{year !== undefined ? <div style={{ fontSize: 34, marginTop: 6 }}>{`JAN 01 ${year}`}</div> : null}
      </div>
    )}
    {look.stamp === "date" && year !== undefined && (
      <div style={{ position: "absolute", right: 46, bottom: 60, color: "#ff9a3c", fontFamily: "monospace", fontSize: 38, fontWeight: 700, textShadow: "0 0 6px rgba(255,120,40,0.7)" }}>{`'${String(year).slice(-2)} 1 1`}</div>
    )}
  </>
);

/** A panel shot at shot share `t`. Fewer than two panels draws nothing. */
export const PanelFrame: React.FC<PanelFrameProps> = ({ panels, t, frame, fps = 30, render, labels = true, lang = "bn", focus }) => {
  const now = panelsAt(panels, t);
  if (!now.items.length) return null;
  const items = [...now.items].sort((a, b) => a.z - b.z);
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: FRAME_W, height: FRAME_H, overflow: "hidden", background: "#0d0d12" }}>
      {items.map((p) => {
        const fit = coverFit(p.box, focus?.[p.i]);
        const item = panels.items[p.i];
        const filter = [p.look.filter, breatheAt(p.look, frame, fps)].filter(Boolean).join(" ");
        return (
          <div key={p.i} style={{ position: "absolute", left: p.box.x, top: p.box.y, width: p.box.w, height: p.box.h, overflow: "hidden", opacity: p.opacity, zIndex: p.z, borderRadius: panels.layout === "pip" && p.i > 0 && now.merge === 0 ? 26 : 0, boxShadow: panels.layout === "pip" && p.i > 0 ? "0 10px 30px rgba(0,0,0,0.45)" : undefined }}>
            <div style={{ position: "absolute", left: fit.x, top: fit.y, width: FRAME_W, height: FRAME_H, transform: `scale(${fit.scale})`, transformOrigin: "0 0", filter: filter || undefined }}>
              {render(item, p.i)}
            </div>
            <Overlays look={p.look} frame={frame} w={p.box.w} h={p.box.h} uid={`pf${p.i}`} year={p.year} />
            {labels && p.year !== undefined && (
              <div style={{ position: "absolute", left: "50%", top: panels.layout === "pip" && p.i > 0 ? 18 : 120, transform: "translateX(-50%)", padding: "8px 26px", borderRadius: 40, background: "rgba(10,10,16,0.72)", color: "#fff", fontFamily: "'Anek Bangla', 'Hind Siliguri', sans-serif", fontWeight: 700, fontSize: panels.layout === "pip" && p.i > 0 ? 40 : 64, opacity: 1 - now.merge * (p.keeper ? 0 : 1) }}>
                {yearText(p.year, lang)}
              </div>
            )}
          </div>
        );
      })}
      {now.dividers.map((d, k) => (
        <div key={`d${k}`} style={{ position: "absolute", left: Math.min(d.x1, d.x2) - 5, top: Math.min(d.y1, d.y2) - 5, width: Math.abs(d.x2 - d.x1) + 10, height: Math.abs(d.y2 - d.y1) + 10, background: "#f7f3ea", opacity: d.opacity, zIndex: 20 }} />
      ))}
    </div>
  );
};

/** One full-frame picture in an era grade (a whole shot "from" a time, or a grade swatch on the contact sheet). */
export const GradedFrame: React.FC<{ look: EraGradeLook; frame: number; fps?: number; year?: number; children: React.ReactNode }> = ({ look, frame, fps = 30, year, children }) => {
  const filter = [look.filter, breatheAt(look, frame, fps)].filter(Boolean).join(" ");
  return (
    <div style={{ position: "absolute", left: 0, top: 0, width: FRAME_W, height: FRAME_H, overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, filter: filter || undefined }}>{children}</div>
      <Overlays look={look} frame={frame} w={FRAME_W} h={FRAME_H} uid={`gf${look.id}`} year={year} />
    </div>
  );
};
