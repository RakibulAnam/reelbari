/**
 * The first-person contact sheet (scripts/sheet-fp.ts renders it with renderStill): every verb mid-act, the cloth
 * cover beats, the three tutorials step by step, prop families across seeds, and sleeves from different casts, in
 * one art style per still. Each cell plans its own scene and picks its own moment, so one still shows many.
 *
 * It has its own entry point (sheet-entry.ts), so it is not part of the app's composition list.
 */
import React from "react";
import { AbsoluteFill, Composition } from "remotion";
import { waitForFonts } from "../fonts";
import { FPLayer, FPLayerAt } from "./FPLayer";
import { povLook } from "./look";
import { planFp } from "./plan";
import { CLOTH_SAMPLES, VERB_SAMPLES } from "./samples";
import { planTutorial } from "./tutorial";
import { FP_VERBS, type FpScene } from "./types";

export const FP_SHEET_PAGES = ["verbs1", "verbs2", "verbs3", "cloth", "cha", "boat", "lungi", "families", "looks"] as const;
export type FpSheetPage = (typeof FP_SHEET_PAGES)[number];

type Cell = { label: string; scene: FpScene; at: number };

function cellsFor(page: string): Cell[] {
  if (page.startsWith("verbs")) {
    const i = Number(page.slice(5)) - 1;
    return FP_VERBS.slice(i * 7, i * 7 + 7).map((v) => ({ label: VERB_SAMPLES[v].label, scene: VERB_SAMPLES[v].scene, at: VERB_SAMPLES[v].at }));
  }
  if (page === "cloth") return CLOTH_SAMPLES.map((c) => ({ label: c.label, scene: c.scene, at: c.at }));
  if (page === "cha" || page === "boat" || page === "lungi") {
    const sc = planTutorial(page === "boat" ? "paper_boat" : page, { seed: 11, look: page === "lungi" ? povLook({ top: "tshirt", topColor: "#3d6aa3", skin: "#b9805a", gender: "male" }) : povLook({ top: "kameez", topColor: "#c0392b", skin: "#d9a77e", gender: "female" }, 3) });
    const plan = planFp(sc);
    // a cell per card and per step's busiest moment, and the result shot
    const out: Cell[] = [];
    plan.cards.forEach((c, i) => {
      if (i === 0) out.push({ label: `card ${c.n}`, scene: sc, at: c.t0 + 0.5 });
      const k = plan.keys.find((kk) => kk.t0 >= c.t1 - 1e-3);
      if (k) out.push({ label: `step ${c.n}: ${k.verb}`, scene: sc, at: k.ta + (k.tb - k.ta) * 0.55 });
    });
    const r = plan.results[0];
    if (r) out.push({ label: "result", scene: sc, at: r.t0 + 1.2 });
    return out.slice(0, 9);
  }
  if (page === "families") {
    // the same pour, nine seeds: the cup, kettle and table things change family and colour, never the action
    return Array.from({ length: 9 }, (_, i) => ({ label: `seed ${i * 97 + 5}`, scene: { ...VERB_SAMPLES.pour.scene, seed: i * 97 + 5, props: [...VERB_SAMPLES.pour.scene.props, { id: "aloo", kind: "potato", x: 230, y: 1200 }, { id: "nb", kind: "notebook", x: 820, y: 1720, scale: 0.6 }] }, at: VERB_SAMPLES.pour.at }));
  }
  // looks: the same pick-up by nine different POV people (sleeves, skin, churi, a watch, a child)
  const cast = [
    { id: "a", top: "panjabi", topColor: "#f2f2ee", skin: "#c98e62", gender: "male" },
    { id: "b", top: "saree", topColor: "#c0392b", skin: "#d9a77e", gender: "female" },
    { id: "c", top: "tshirt", topColor: "#3c8a5a", skin: "#8d5a3b", gender: "male" },
    { id: "d", top: "kameez", topColor: "#7d3c98", skin: "#e8b98f", gender: "female" },
    { id: "e", top: "suit", topColor: "#2b2f45", skin: "#b9805a", gender: "male" },
    { id: "f", top: "hoodie", topColor: "#e1a23b", skin: "#a8704a", gender: "female" },
    { id: "g", top: "shirt", topColor: "#5b8fd1", skin: "#d9a77e", gender: "male", age: "child" },
    { id: "h", top: "uniform", topColor: "#ffffff", skin: "#c98e62", gender: "male" },
    { id: "i", top: "dress", topColor: "#f2c14e", skin: "#6e4a32", gender: "female" },
  ];
  return cast.map((c, i) => ({ label: `${c.top}${c.age ? " · child" : ""}`, scene: { ...VERB_SAMPLES.pick_up.scene, look: povLook(c, i) }, at: VERB_SAMPLES.pick_up.at }));
}

const Sheet: React.FC<{ page?: string; style?: string }> = ({ page = "verbs1", style = "flatCartoon" }) => {
  const cells = cellsFor(page);
  return (
    <AbsoluteFill style={{ backgroundColor: "#2a2a2e", padding: 18, display: "flex", flexDirection: "column" }}>
      <div style={{ color: "#f2f2f2", fontFamily: "monospace", fontSize: 26, marginBottom: 10 }}>FP hands · {page} · {style}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, alignContent: "start" }}>
        {cells.map((c, i) => (
          <div key={i} style={{ position: "relative", overflow: "hidden", borderRadius: 10, background: "#000" }}>
            <div style={{ width: "100%", aspectRatio: "9 / 16" }}>
              <FPLayerAt scene={c.scene} style={style} sec={c.at} bare uid={`c${i}`} />
            </div>
            <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.6)", color: "#fff", fontFamily: "monospace", fontSize: 17, padding: "4px 8px" }}>{c.label}</div>
          </div>
        ))}
      </div>
    </AbsoluteFill>
  );
};

waitForFonts(["anek", "baloo"]);

/** A whole first-person reel: a tutorial (cha, paper_boat, lungi) or one verb's sample, played with the frame clock. */
const Reel: React.FC<{ what?: string; style?: string; lang?: "bn" | "en" }> = ({ what = "cha", style = "flatCartoon", lang = "bn" }) => {
  const scene = React.useMemo<FpScene>(() => (what in VERB_SAMPLES ? VERB_SAMPLES[what as keyof typeof VERB_SAMPLES].scene : planTutorial(what, { seed: 11, lang, look: povLook({ top: "kameez", topColor: "#c0392b", skin: "#d9a77e", gender: "female" }, 3) })), [what, lang]);
  return <FPLayer scene={scene} style={style} />;
};
const reelSec = (what: unknown, lang: unknown) => (typeof what === "string" && what in VERB_SAMPLES ? VERB_SAMPLES[what as keyof typeof VERB_SAMPLES].scene.sec : planTutorial(String(what ?? "cha"), { lang: lang === "en" ? "en" : "bn" }).sec);

export const FpSheetRoot: React.FC = () => (
  <>
    <Composition id="FpSheet" component={Sheet as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ page: "verbs1", style: "flatCartoon" }} />
    <Composition
      id="FpReel" component={Reel as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={300}
      defaultProps={{ what: "cha", style: "flatCartoon", lang: "bn" }}
      calculateMetadata={({ props }) => ({ durationInFrames: Math.max(30, Math.round(reelSec(props.what, props.lang) * 30)) })}
    />
  </>
);
