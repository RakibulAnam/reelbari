/**
 * The overlays contact sheet (scripts/sheet-overlays.ts renders it with renderStill): maps and routes, charts and
 * counters, HUDs, callouts on a stand-in room, the stage layer and a handoff in steps, the calendar dressings, one
 * chart in each art style, and a carry across a cut. Each cell is a 9:16 frame at its own moment.
 *
 * It has its own entry point (sheet-entry.ts), so it is not part of the app's composition list.
 */
import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { waitForFonts } from "../fonts";
import type { ShotEvent } from "../stage/types";
import { planCarry } from "./handoff";
import { endStates, OverlayGroup, StageOverlayGroup } from "./OverlayLayer";
import { readOverlaySpecs, type OverlaySpec } from "./spec";
import { CALENDAR_IDS } from "./calendar";

export const OVERLAY_SHEET_PAGES = ["maps", "charts", "hud", "callouts", "stage", "calendar", "styles", "carry"] as const;

type Cell = { label: string; specs: OverlaySpec[]; t: number; sec?: number; style?: string; lang?: "bn" | "en"; bg?: "room" | "dark" | "street"; events?: ShotEvent[]; curves?: { target: string; param: string; keys: { t: number; v: number }[] }[]; carry?: ReturnType<typeof endStates>; carried?: Set<string>; tone?: { register?: string; intensity?: number } };

const ACTORS = { rina: { x: 330, y: 1180 }, sabbir: { x: 760, y: 1200 } };
const S = (raw: unknown[]) => readOverlaySpecs(raw);

function cellsFor(page: string): Cell[] {
  switch (page) {
    case "maps": return [
      { label: "bd push · bus t=0.15", t: 0.15, bg: "dark", specs: S([{ kind: "map", id: "m", data: "bd:dhaka>coxs_bazar@bus", title: "ঢাকা → কক্সবাজার" }]) },
      { label: "bd push · bus t=0.6", t: 0.6, bg: "dark", specs: S([{ kind: "map", id: "m", data: "bd:dhaka>coxs_bazar@bus", title: "ঢাকা → কক্সবাজার" }]) },
      { label: "bd launch · t=0.9", t: 0.9, bg: "dark", specs: S([{ kind: "map", id: "m", data: "bd:dhaka>chandpur>barishal@launch", zoom: "route" }]) },
      { label: "world plane · t=0.6", t: 0.6, bg: "dark", specs: S([{ kind: "map", id: "m", region: "world", data: "world:dhaka>dubai>london@plane", title: "Dhaka → London" }]), lang: "en" },
      { label: "world · whole t=0.2", t: 0.2, bg: "dark", specs: S([{ kind: "map", id: "m", data: "world:dhaka>kuala_lumpur@plane" }]) },
      { label: "bd country + pins", t: 0.8, bg: "dark", specs: S([{ kind: "map", id: "m", region: "bd", zoom: "country", pins: ["rajshahi", "sylhet", "khulna", "rangpur", "mymensingh"], title: "বিভাগীয় শহর" }]) },
      { label: "rider cloud", t: 0.5, bg: "dark", specs: S([{ kind: "map", id: "m", data: "bd:saint_martin>dhaka@none", zoom: "route", riders: [{ id: "cloud1", icon: "rain_cloud" }], title: "মেঘ আসছে" }]) },
      { label: "train · Sylhet", t: 0.7, bg: "dark", specs: S([{ kind: "map", id: "m", data: "bd:dhaka>sreemangal>sylhet@train", zoom: "route" }]) },
      { label: "slot upper + walk", t: 0.75, bg: "street", specs: S([{ kind: "map", id: "m", data: "bd:sundarbans>khulna@walk", zoom: "route", slot: "upper" }]) },
    ];
    case "charts": return [
      { label: "bar t=0.3", t: 0.3, specs: S([{ kind: "chart", chart: "bar", series: "ধান=42;পাট=18;চা=27;মাছ=35", title: "উৎপাদন (লাখ টন)", source: "স্ক্রিপ্ট" }]) },
      { label: "bar t=1 highlight", t: 1, specs: S([{ kind: "chart", chart: "bar", series: "ধান=42;পাট=18;চা=27;মাছ=35", title: "উৎপাদন (লাখ টন)", highlight: 1 }]) },
      { label: "line", t: 0.9, specs: S([{ kind: "chart", chart: "line", series: "জানু=12;ফেব্রু=15;মার্চ=14;এপ্রি=19;মে=24;জুন=22", title: "বৃষ্টি (দিন)" }]) },
      { label: "pie", t: 1, specs: S([{ kind: "chart", chart: "pie", series: "ঘুম=8;কাজ=9;পথ=2;পরিবার=5", title: "দিনের ২৪ ঘণ্টা" }]) },
      { label: "candlestick (no advice)", t: 0.95, specs: S([{ kind: "chart", chart: "candlestick", candles: "100/108/96/105,105/112/101/103,103/104/94/96,96/101/92/100,100/115/99/113,113/118/108/110,110/111/100/102,102/109/101/108", title: "দাম (উদাহরণ) ABCD", illustrative: true }]) },
      { label: "candles growing t=0.4", t: 0.4, specs: S([{ kind: "chart", chart: "candlestick", candles: "100/108/96/105,105/112/101/103,103/104/94/96,96/101/92/100,100/115/99/113,113/118/108/110", title: "দাম" }]) },
      { label: "counter t=0.3", t: 0.3, specs: S([{ kind: "counter", from: 0, to: 125000, prefix: "৳", label: "এক মাসের খরচ" }]) },
      { label: "counter t=1", t: 1, specs: S([{ kind: "counter", from: 0, to: 125000, prefix: "৳", label: "এক মাসের খরচ" }]) },
      { label: "pushed bar (script values)", t: 0.95, specs: S([{ kind: "chart", chart: "bar", series: "2023=30;2024=34;2025=31", pushTo: [30, 34, 45], title: "Sales", source: "company report" }]), lang: "en" },
    ];
    case "hud": {
      const all = S([
        { kind: "hud", id: "hp", hud: "health", value: [{ t: 0, v: 100 }, { t: 1, v: 20 }], label: "শক্তি" },
        { kind: "hud", id: "sp", hud: "speed", value: [{ t: 0, v: 0 }, { t: 0.7, v: 96 }] },
        { kind: "hud", id: "tm", hud: "timer", max: 60, countdown: true },
        { kind: "hud", id: "sc", hud: "score", value: [{ t: 0, v: 0 }, { t: 1, v: 120 }], slot: { x: 650, y: 320, w: 380, h: 100 } },
      ]);
      return [
        { label: "HUD set t=0.1", t: 0.1, bg: "street", specs: all },
        { label: "HUD set t=0.6", t: 0.6, bg: "street", specs: all },
        { label: "HUD set t=0.95 (low)", t: 0.95, bg: "street", specs: all },
        { label: "ui.hp curve overrides", t: 0.5, bg: "room", specs: S([{ kind: "hud", id: "hp", hud: "health", value: 100 }]), curves: [{ target: "ui.hp", param: "value", keys: [{ t: 0, v: 100 }, { t: 0.4, v: 35 }, { t: 0.6, v: 10 }] }] },
        { label: "progress + battery", t: 0.7, bg: "room", specs: S([{ kind: "hud", id: "pg", hud: "progress", value: [{ t: 0, v: 0 }, { t: 1, v: 100 }], label: "ডাউনলোড" }, { kind: "hud", id: "bt", hud: "battery", value: 12, slot: { x: 760, y: 320, w: 260, h: 90 } }]) },
        { label: "speed big slot", t: 0.7, bg: "street", specs: S([{ kind: "hud", id: "sp", hud: "speed", value: [{ t: 0, v: 10 }, { t: 1, v: 118 }], slot: { x: 140, y: 600, w: 800, h: 480 }, label: "রিকশার গতি" }]) },
      ];
    }
    case "callouts": return [
      { label: "callout on rina", t: 0.5, bg: "room", specs: S([{ kind: "callout", target: "rina.head", text: "রিনা, ক্লাস ১০" }]) },
      { label: "label on sabbir", t: 0.5, bg: "room", specs: S([{ kind: "label", target: "sabbir.head", text: "বস" }]) },
      { label: "arrow drawing t=0.12", t: 0.12, bg: "room", specs: S([{ kind: "arrow", target: "sabbir", text: "আসল দোষী" }]) },
      { label: "arrow done", t: 0.6, bg: "room", specs: S([{ kind: "arrow", target: "sabbir", text: "আসল দোষী" }]) },
      { label: "lower third", t: 0.6, bg: "room", specs: S([{ kind: "lower_third", text: "সাব্বির হোসেন", sub: "স্থানীয় দোকানদার" }]) },
      { label: "two callouts + caption", t: 0.7, bg: "room", specs: S([{ kind: "callout", id: "a", target: "rina.head", text: "Me", side: "left" }, { kind: "callout", id: "b", target: "sabbir.head", text: "My boss", side: "right" }, { kind: "caption", text: "Monday, 9:01 am" }]), lang: "en" },
    ];
    case "stage": {
      const ev: ShotEvent[] = [{ t: 0.3, kind: "handoff", from: "cloud", to: { kind: "weather", preset: "rain_local", over: "sabbir" }, style: "pop_out" }];
      const icon = S([{ kind: "icon", id: "cloud", icon: "rain_cloud", at: { x: 760, y: 360 } }]);
      const wall = S([{ kind: "chart", id: "price", chart: "line", layer: "stage", anchor: "wall_back", series: "10,14,12,18,16,22", title: "দাম" }, { kind: "flow", id: "go", layer: "stage", from: "floor_left", to: "floor_right", text: "এই দিকে" }]);
      return [
        { label: "ground arrow t=0.1", t: 0.1, bg: "room", specs: wall, stage: true } as Cell,
        { label: "wall chart + arrow t=0.7", t: 0.7, bg: "room", specs: wall, stage: true } as Cell,
        { label: "handoff t=0.25 (icon)", t: 0.25, bg: "room", specs: icon, events: ev },
        { label: "handoff t=0.31 (flying)", t: 0.312, bg: "room", specs: icon, events: ev },
        { label: "handoff t=0.35 (landing)", t: 0.35, bg: "room", specs: icon, events: ev },
        { label: "handoff t=0.6 (rain on him)", t: 0.6, bg: "room", specs: icon, events: ev },
      ];
    }
    case "calendar": return [
      ...CALENDAR_IDS.map((id) => ({ label: id, t: 0.6, bg: (id === "monsoon" || id === "winter_pitha" ? "street" : "room") as Cell["bg"], specs: S([{ kind: "dressing", dressing: id }]) })),
      { label: "victory_day factual (flag)", t: 0.6, bg: "street", specs: S([{ kind: "dressing", dressing: "victory_day", factual: true }]) },
      { label: "ekushe over comic: refused", t: 0.6, bg: "room", specs: S([{ kind: "dressing", dressing: "ekushe" }]), tone: { register: "comic" } },
    ];
    case "styles": {
      const sp = S([{ kind: "chart", chart: "bar", series: "A=12;B=19;C=9", title: "ভোট" }, { kind: "hud", id: "hp", hud: "health", value: 64 }, { kind: "callout", target: "rina.head", text: "রিনা", slot: "lower" }]);
      const mp = S([{ kind: "map", id: "m", data: "bd:dhaka>sylhet@bus", zoom: "route" }]);
      return ["flatCartoon", "notebookDoodle", "stickman"].flatMap((style) => [{ label: `${style} chart`, t: 0.9, style, bg: "room" as const, specs: sp }, { label: `${style} map`, t: 0.8, style, bg: "dark" as const, specs: mp }]);
    }
    default: {
      // carry: shot A ends with the map and counter on screen; shot B has them in new slots and they glide
      const a = S([{ kind: "map", id: "m", data: "bd:dhaka>coxs_bazar@bus", slot: "middle" }, { kind: "counter", id: "km", from: 0, to: 390, suffix: "কিমি", slot: "top" }]);
      const b = S([{ kind: "map", id: "m", data: "bd:dhaka>coxs_bazar@bus", slot: "corner_tr" }, { kind: "counter", id: "km", from: 0, to: 412, suffix: "কিমি", slot: "bottom" }]);
      const carried = planCarry([a, b])[1];
      const end = endStates(a);
      return [
        { label: "shot A t=1", t: 1, bg: "dark", specs: a },
        { label: "shot B frame 0", t: 0, bg: "street", specs: b, carry: end, carried },
        { label: "shot B frame 4", t: 4 / 150, bg: "street", specs: b, carry: end, carried },
        { label: "shot B frame 12", t: 12 / 150, bg: "street", specs: b, carry: end, carried },
        { label: "shot B t=0.8", t: 0.8, bg: "street", specs: b, carry: end, carried },
        { label: "shot B (no carry) t=0.1", t: 0.1, bg: "street", specs: b },
      ];
    }
  }
}

/** a stand-in background so overlays are seen over a picture: a room, a street or dark */
const Backdrop: React.FC<{ kind?: Cell["bg"] }> = ({ kind = "room" }) => {
  if (kind === "dark") return <rect width={1080} height={1920} fill="#2b3442" />;
  const street = kind === "street";
  return (
    <g>
      <rect width={1080} height={1240} fill={street ? "#9fd3ea" : "#e9d8b8"} />
      {street ? <path d="M0 900 L160 700 L300 900 L420 640 L620 900 L760 720 L1080 900 V1240 H0 Z" fill="#7fa36b" /> : <rect x={140} y={300} width={300} height={380} fill="#bfe3f2" stroke="#6b4f35" strokeWidth={14} />}
      <rect y={1240} width={1080} height={680} fill={street ? "#a7a39a" : "#c4935f"} />
    </g>
  );
};
/** stand-in actors, drawn after the stage layer (it sits behind the cast) */
const Actors: React.FC<{ kind?: Cell["bg"] }> = ({ kind = "room" }) => {
  if (kind === "dark") return null;
  return (
    <g>
      {Object.entries(ACTORS).map(([id, p], i) => (
        <g key={id} transform={`translate(${p.x} ${p.y})`}>
          <circle cy={-250} r={70} fill={i ? "#b9805a" : "#d9a77e"} />
          <path d="M-80 -170 Q0 -200 80 -170 L70 40 L-70 40 Z" fill={i ? "#3d6aa3" : "#c0392b"} />
          <rect x={-60} y={40} width={50} height={200} fill="#2b2f45" /><rect x={10} y={40} width={50} height={200} fill="#2b2f45" />
        </g>
      ))}
    </g>
  );
};
const anchorsOf = () => Object.fromEntries(Object.entries(ACTORS).map(([k, v]) => [k, { x: v.x, y: v.y }]));

const Sheet: React.FC<{ page?: string; style?: string }> = ({ page = "maps", style = "flatCartoon" }) => {
  const cells = cellsFor(page);
  return (
    <AbsoluteFill style={{ backgroundColor: "#202024", padding: 18, display: "flex", flexDirection: "column" }}>
      <div style={{ color: "#f2f2f2", fontFamily: "monospace", fontSize: 26, marginBottom: 10 }}>overlays · {page} · {style}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, alignContent: "start" }}>
        {cells.map((c, i) => {
          const p = { specs: c.specs, t: c.t, sec: c.sec ?? 5, style: c.style ?? style, lang: c.lang ?? "bn", anchors: anchorsOf(), curves: c.curves, events: c.events, carry: c.carry, carried: c.carried, tone: c.tone, uid: `c${i}` } as const;
          return (
            <div key={i} style={{ position: "relative", overflow: "hidden", borderRadius: 10, background: "#000" }}>
              <svg viewBox="0 0 1080 1920" style={{ width: "100%", aspectRatio: "9 / 16", display: "block" }}>
                <Backdrop kind={c.bg} />
                {(c as Cell & { stage?: boolean }).stage ? <StageOverlayGroup {...p} /> : null}
                <Actors kind={c.bg} />
                <OverlayGroup {...p} />
              </svg>
              <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", color: "#fff", fontFamily: "monospace", fontSize: 17, padding: "4px 8px" }}>{c.label}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

waitForFonts(["anek", "baloo"]);

export const OverlaySheetRoot: React.FC = () => (
  <Composition id="OverlaySheet" component={Sheet as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ page: "maps", style: "flatCartoon" }} />
);
