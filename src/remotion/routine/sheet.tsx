/**
 * The routine contact sheet (scripts/sheet-overlays.ts renders it): the "day in the life" plan shot by shot with its
 * time stamp, sound word and where it sits on the music's form (a strip of sections, bars and cuts), and a dance
 * routine's formations over time (dots on the floor, seen from above-front, with the move each performer is in).
 * Its own entry point (sheet-entry.ts); not part of the app's composition list.
 */
import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { waitForFonts } from "../fonts";
import { overlayLook } from "../overlay/look";
import { StampView } from "../overlay/stamp";
import type { Routine } from "../stage/types";
import { planDay, type RoutinePlan } from "./day";
import { routineShots } from "./direction";
import { routineAt } from "./formation";

export const ROUTINE_SHEET_PAGES = ["routine", "routine_days", "formations"] as const;

const PLACE_BG: Record<string, React.ReactNode> = {
  home: <g><rect width={1080} height={1240} fill="#e8d9bc" /><rect y={1240} width={1080} height={680} fill="#b07d56" /><rect x={60} y={980} width={520} height={260} rx={20} fill="#f3efe6" stroke="#6b4f35" strokeWidth={10} /><rect x={700} y={380} width={280} height={340} fill="#bfe3f2" stroke="#6b4f35" strokeWidth={12} /><circle cx={540} cy={330} r={70} fill="#fff" stroke="#333" strokeWidth={8} /></g>,
  street: <g><rect width={1080} height={1240} fill="#a9d8ee" /><path d="M0 1240 V700 h140 v-200 h160 v260 h120 v-340 h180 v300 h140 v-160 h200 v540 Z" fill="#c7c2b5" /><rect y={1240} width={1080} height={680} fill="#9c9a92" /><path d="M0 1500 H1080" stroke="#fff" strokeWidth={10} strokeDasharray="60 40" /></g>,
  work: <g><rect width={1080} height={1240} fill="#dfe6e9" /><rect y={1240} width={1080} height={680} fill="#8d8f95" /><rect x={80} y={1000} width={560} height={240} fill="#7b5a3c" /><rect x={240} y={820} width={240} height={170} rx={10} fill="#2b2f45" /><rect x={760} y={420} width={240} height={820} fill="#a98b6a" /></g>,
};

/** the plan on the music: sections as bands, every bar a tick, every cut a notch, the current shot lit */
const FormStrip: React.FC<{ plan: RoutinePlan; now: number }> = ({ plan, now }) => {
  const W = 980, x0 = 50, y0 = 1700, total = Math.max(plan.seconds, plan.form.bars * plan.form.barSec);
  const X = (s: number) => x0 + (s / total) * W;
  const cols: Record<string, string> = { intro: "#8e9aaf", verse: "#5aa9d6", pre: "#f2c14e", gap: "#222", chorus: "#ff7a1a", drop: "#e0483e", bridge: "#a78bfa", outro: "#8e9aaf" };
  return (
    <g>
      <rect x={x0 - 10} y={y0 - 60} width={W + 20} height={200} rx={18} fill="rgba(0,0,0,0.65)" />
      {plan.form.sections.map((s, i) => <g key={i}><rect x={X(s.startSec)} y={y0} width={Math.max(2, X(s.endSec) - X(s.startSec))} height={34} fill={cols[s.part]} /><text x={X(s.startSec) + 6} y={y0 - 12} fontSize={26} fill="#fff" fontFamily="monospace">{s.part}</text></g>)}
      {plan.form.markers.map((m, i) => <path key={i} d={`M${X(m)} ${y0 + 34} v14`} stroke="#fff" strokeWidth={2} />)}
      {routineShots(plan).map((sh, i) => <rect key={i} x={X(sh.startSec)} y={y0 + 56} width={Math.max(2, X(sh.endSec) - X(sh.startSec) - 3)} height={44} rx={6} fill={now >= sh.startSec && now < sh.endSec ? "#ffd23f" : "#ffffff55"} />)}
      {plan.beats.filter((b) => b.take > 0).map((b, i) => <path key={i} d={`M${X(b.startSec)} ${y0 + 52} v52`} stroke="#e0483e" strokeWidth={4} />)}
    </g>
  );
};

function plans(page: string): RoutinePlan {
  if (page === "routine_days") return planDay({ activities: ["alarm", "brush", "commute", "work", "sleep"], days: 3, seconds: 30, mood: "lofi", lang: "bn" });
  return planDay({ seconds: 26, mood: "upbeat_pop", lang: "bn" });
}

const RoutineCells: React.FC<{ page: string; style: string }> = ({ page, style }) => {
  const plan = plans(page);
  const look = overlayLook(style, plan.lang);
  const shots = routineShots(plan).slice(0, 9);
  return <>{shots.map((sh, i) => {
    const b = sh.beats[0], def = b.def;
    const len = sh.endSec - sh.startSec, t = 0.35;
    const word = def.word ? def.word.bn : "";
    return (
      <div key={i} style={{ position: "relative", overflow: "hidden", borderRadius: 10, background: "#000" }}>
        <svg viewBox="0 0 1080 1920" style={{ width: "100%", aspectRatio: "9 / 16", display: "block" }}>
          {PLACE_BG[def.place]}
          {(def.hour ?? 12) >= 19 || (def.hour ?? 12) < 6 ? <rect width={1080} height={1920} fill="#0b1530" opacity={0.45} /> : null}
          <StampView spec={{ id: "stamp", kind: "caption", layer: "overlay", t0: 0, t1: 1, text: `${b.stamp} · ${b.label}` }} t={t} sec={len} look={look} />
          <text x={540} y={900} textAnchor="middle" fontSize={64} fontWeight={800} fill="#1d1b26" stroke="#fff" strokeWidth={10} paintOrder="stroke" style={{ fontFamily: look.title }}>{`${def.act}${def.hold ? ` + ${def.hold}` : ""}`}</text>
          {word ? <text x={540} y={1080} textAnchor="middle" fontSize={110} fontWeight={900} fill="#ff7a1a" stroke="#1d1b26" strokeWidth={12} paintOrder="stroke" style={{ fontFamily: look.title }} transform="rotate(-6 540 1080)">{word}</text> : null}
          <text x={540} y={1400} textAnchor="middle" fontSize={40} fill="#1d1b26" stroke="#fff" strokeWidth={8} paintOrder="stroke" fontFamily="monospace">{`${sh.startSec.toFixed(2)}–${sh.endSec.toFixed(2)} s · ${sh.beats.length} take${sh.beats.length > 1 ? "s" : ""} · ${def.sfx.join(",") || "—"}`}</text>
          <FormStrip plan={plan} now={sh.startSec + 0.01} />
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", color: "#fff", fontFamily: "monospace", fontSize: 17, padding: "4px 8px" }}>{`${b.activity} · day ${b.day} · ${def.place}`}</div>
      </div>
    );
  })}</>;
};

export const SAMPLE_DANCE: Routine = {
  performers: ["m1", "m2", "m3", "m4", "m5", "m6", "m7"],
  grid: { bpm: 118, beatsPerBar: 4, startBar: 0 },
  formations: [{ bar: 0, shape: "v", lead: "m4" }, { bar: 4, shape: "line", transition: "weave" }, { bar: 8, shape: "rows2", transition: "swap_pairs" }, { bar: 12, shape: "circle", transition: "spiral" }, { bar: 16, shape: "wedge", lead: "m1", transition: "burst" }],
  moves: [{ bar: 0, beat: 1, who: "all", move: "pose_hit" }, { bar: 2, beat: 3, who: ["m4"], move: "finger_heart", others: "hold" }, { bar: 4, beat: 1, who: "odd", move: "body_wave", stagger: 0.25, mirror: "even" }, { bar: 8, beat: 1, who: "all", move: "step_touch" }, { bar: 12, beat: 1, who: "all", move: "clap_circle" }, { bar: 16, beat: 1, who: "all", move: "point_dance" }],
};
const COLS = ["#e0483e", "#ff7a1a", "#f2c14e", "#16a37a", "#2f7de1", "#7d3c98", "#1d1b26", "#c0392b"];

const FormationCells: React.FC = () => {
  const barSec = (60 / 118) * 4;
  const moments = [0.5, 3.4, 3.7, 5, 7.5, 9, 11.5, 13, 17].map((b) => b * barSec);
  return <>{moments.map((sec, i) => {
    const now = routineAt(SAMPLE_DANCE, sec);
    return (
      <div key={i} style={{ position: "relative", overflow: "hidden", borderRadius: 10, background: "#000" }}>
        <svg viewBox="0 0 1080 1920" style={{ width: "100%", aspectRatio: "9 / 16", display: "block" }}>
          <rect width={1080} height={1920} fill="#2a2140" />
          <path d="M140 500 L940 500 L1040 1500 L40 1500 Z" fill="#6b4f8a" stroke="#c9b6ff" strokeWidth={6} />
          <text x={540} y={420} textAnchor="middle" fontSize={56} fill="#fff" fontFamily="monospace">{`bar ${(sec / barSec).toFixed(1)}`}</text>
          {[...now].sort((a, b) => a.z - b.z).map((p) => {
            const k = SAMPLE_DANCE.performers.indexOf(p.id);
            // floor seen at a slant: x widens toward the front, z runs up the screen
            const y = 520 + p.z * 960, half = 400 + p.z * 100;
            const x = 540 + (p.x - 0.5) * 2 * half;
            const r = 36 + p.z * 18;
            return (
              <g key={p.id}>
                <circle cx={x} cy={y} r={r} fill={COLS[k % COLS.length]} stroke={p.hold ? "#888" : "#fff"} strokeWidth={6} opacity={p.hold ? 0.6 : 1} />
                <text x={x} y={y + 12} textAnchor="middle" fontSize={34} fill="#fff" fontFamily="monospace">{p.id.slice(1)}</text>
                {p.move ? <text x={x} y={y - r - 12} textAnchor="middle" fontSize={24} fill="#fff" fontFamily="monospace">{`${p.mirror ? "⇆" : ""}${p.move.replace("_", " ")}`}</text> : null}
              </g>
            );
          })}
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", color: "#fff", fontFamily: "monospace", fontSize: 17, padding: "4px 8px" }}>{`t=${sec.toFixed(1)} s`}</div>
      </div>
    );
  })}</>;
};

const Sheet: React.FC<{ page?: string; style?: string }> = ({ page = "routine", style = "flatCartoon" }) => (
  <AbsoluteFill style={{ backgroundColor: "#202024", padding: 18, display: "flex", flexDirection: "column" }}>
    <div style={{ color: "#f2f2f2", fontFamily: "monospace", fontSize: 26, marginBottom: 10 }}>routine · {page} · {style}</div>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, alignContent: "start" }}>
      {page === "formations" ? <FormationCells /> : <RoutineCells page={page} style={style} />}
    </div>
  </AbsoluteFill>
);

waitForFonts(["anek", "baloo"]);

export const RoutineSheetRoot: React.FC = () => (
  <Composition id="RoutineSheet" component={Sheet as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ page: "routine", style: "flatCartoon" }} />
);
