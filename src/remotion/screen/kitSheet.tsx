/**
 * The screens contact sheet (scripts/sheet-screens.ts renders it with renderStill): every screen kit at a telling
 * moment, the POVs, the four presentations, the UI atoms on one page and the camera mounts' paths, in one art style
 * per still. Plus a reel composition that plays one sample over time.
 *
 * It has its own entry point (kit-sheet-entry.ts), so it is not part of the app's composition list.
 */
import React from "react";
import { AbsoluteFill, Composition, useCurrentFrame } from "remotion";
import { waitForFonts } from "../fonts";
import { postTransform } from "../stage/camera2";
import {
  Avatar, Badge, Bubble, bubbleBox, Button, CallButton, Counter, Glyph, InputBar, Keyboard, LivePill, MapPin, NoteBanner, Spinner,
  StatusBar, Txt, TypingDots, VideoBar, type Ctx,
} from "./atoms";
import { PAGE_KITS, KIT_SAMPLES, SHEET_PAGES } from "./kitSamples";
import { kitLength, readScreenKit } from "./kitTypes";
import { MOUNT_KINDS, mountPostAt } from "./mount";
import { PovView, POVS, StandIn, type PovId } from "./pov";
import { ScreenKitView } from "./ScreenKit";
import { themeOf, uiLook } from "./uiLook";

export { SHEET_PAGES };

const CELL = 340;
const K = CELL / 1080;

/** a full 1080 × 1920 picture shrunk into a sheet cell */
const Cell: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div style={{ position: "relative", width: CELL, height: CELL * (16 / 9), overflow: "hidden", borderRadius: 10, background: "#000" }}>
    <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: `scale(${K})`, transformOrigin: "top left" }}>{children}</div>
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.62)", color: "#fff", fontFamily: "monospace", fontSize: 17, padding: "4px 8px" }}>{label}</div>
  </div>
);

const Grid: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <AbsoluteFill style={{ backgroundColor: "#2a2a2e", padding: 18, display: "flex", flexDirection: "column" }}>
    <div style={{ color: "#f2f2f2", fontFamily: "monospace", fontSize: 26, marginBottom: 10 }}>{title}</div>
    <div style={{ display: "grid", gridTemplateColumns: `repeat(3, ${CELL}px)`, gap: 12, alignContent: "start" }}>{children}</div>
  </AbsoluteFill>
);

const POV_KITS: Partial<Record<PovId, string>> = { phone_in_hand: "chat_bn", ots_screen: "desktop", screen_full: "news" };

const Sheet: React.FC<{ page?: string; style?: string }> = ({ page = "kits1", style = "flatCartoon" }) => {
  if (page === "atoms") return <AtomsPage style={style} />;
  if (page === "mounts") return <MountsPage style={style} />;
  if (page === "povs") {
    return (
      <Grid title={`Screens · POVs · ${style}`}>
        {POVS.map((p, i) => (
          <Cell key={p} label={p}>
            <PovView pov={p} template={style} frame={64} seed={7 + i} lang="bn" kit={POV_KITS[p] ? KIT_SAMPLES[POV_KITS[p]!].kit : undefined} uid={`pv${i}`} speed={0.6} />
          </Cell>
        ))}
      </Grid>
    );
  }
  if (page === "present") {
    const cells: { label: string; key: string; pres: "full" | "hand" | "ots" | "pip"; world?: boolean }[] = [
      { label: "chat · full", key: "chat_bn", pres: "full" }, { label: "chat · hand", key: "chat_bn", pres: "hand" }, { label: "chat · ots", key: "chat_bn", pres: "ots" },
      { label: "call · pip", key: "call_ring", pres: "pip" }, { label: "news · ots (tv)", key: "news", pres: "ots" }, { label: "feed · hand", key: "feed_post", pres: "hand" },
      { label: "laptop · full", key: "desktop", pres: "full" }, { label: "keypad · hand", key: "keypad_read", pres: "hand" }, { label: "cctv · ots (monitor)", key: "cctv", pres: "ots" },
    ];
    return (
      <Grid title={`Screens · presentations · ${style}`}>
        {cells.map((c, i) => (
          <Cell key={i} label={c.label}>
            <ScreenKitView kit={KIT_SAMPLES[c.key].kit} template={style} sec={KIT_SAMPLES[c.key].at} frame={Math.round(KIT_SAMPLES[c.key].at * 30)} presentation={c.pres} uid={`pr${i}`} />
          </Cell>
        ))}
      </Grid>
    );
  }
  const keys = PAGE_KITS[page] ?? PAGE_KITS.kits1;
  return (
    <Grid title={`Screen kits · ${page} · ${style}`}>
      {keys.map((k, i) => (
        <Cell key={i} label={KIT_SAMPLES[k].label}>
          <ScreenKitView kit={KIT_SAMPLES[k].kit} template={style} sec={KIT_SAMPLES[k].at} frame={Math.round(KIT_SAMPLES[k].at * 30)} presentation="full" uid={`k${i}`} />
        </Cell>
      ))}
    </Grid>
  );
};

/** every atom on one page, in one style */
const AtomsPage: React.FC<{ style: string }> = ({ style }) => {
  const L = uiLook(style);
  const C: Ctx = { L, T: themeOf("chat"), lang: "bn", uid: "atoms", seed: 3 };
  const Cn: Ctx = { ...C, lang: "en" };
  const box1 = bubbleBox("যুক্তাক্ষর ঠিক আছে তো? ক্ষ, জ্ঞ, ন্ত্র, স্ত্রী", 700, false);
  const box2 = bubbleBox("Sent, delivered, read ✓✓", 700, false);
  const box3 = bubbleBox("গ্রুপে নাম সহ বার্তা", 700, true);
  return (
    <AbsoluteFill style={{ background: L.style === "ink" ? L.paper : "#e9eaf0" }}>
      <svg viewBox="0 0 1080 1920" width="100%" height="100%" fontFamily={L.font}>
        <rect x={0} y={0} width={1080} height={70} fill="#5b4bdb" />
        <StatusBar C={C} w={1080} clock="23:47" battery={12} signal={50} light />
        <Txt x={30} y={120} size={30} fill="#333">UI atoms · {style}</Txt>
        <Avatar C={C} x={80} y={200} r={50} person={{ id: "a", name: "রিনা", color: "#e0565b" }} online />
        <Avatar C={C} x={200} y={200} r={50} person={{ id: "b", name: "Babu", color: "#3d8bd9" }} initial />
        <Badge C={C} x={300} y={170} n={7} />
        <Badge C={C} x={380} y={170} n={240} />
        <LivePill C={C} x={440} y={150} label="লাইভ" sec={0} />
        <Spinner C={C} x={680} y={200} r={50} sec={0.6} />
        <MapPin C={C} x={820} y={250} s={110} age={1} />
        <g transform="translate(960 200)"><Glyph name="heart" x={0} y={-40} s={50} color="#e0393e" fill /><Glyph name="search" x={0} y={30} s={50} color="#333" /></g>
        <Bubble C={C} x={40} y={290} box={box1} mine={false} time="23:47" />
        <Bubble C={C} x={1040} y={300 + box1.h + 30} box={box2} mine time="23:48" status="read" />
        <Bubble C={C} x={40} y={330 + box1.h + box2.h + 40} box={box3} mine={false} time="23:49" sender={{ id: "s", name: "খালা", color: "#e1a23b" }} />
        <TypingDots C={C} x={40} y={420 + box1.h + box2.h + box3.h + 20} sec={0.4} />
        <Button C={Cn} x={260} y={430 + box1.h + box2.h + box3.h + 20} w={260} h={90} label="Send" />
        <Button C={C} x={540} y={430 + box1.h + box2.h + box3.h + 20} w={240} h={90} label="বাতিল" kind="danger" />
        <Button C={C} x={800} y={430 + box1.h + box2.h + box3.h + 20} w={240} h={90} label="ঠিক আছে" kind="ok" />
        <NoteBanner C={C} x={30} y={1010} w={1020} app="আলাপ" title="আম্মু" text="ভাত খেয়েছ? তাড়াতাড়ি বাড়ি আসো" age={1} />
        <g transform="translate(0 1230)">
          <CallButton C={C} x={110} y={80} r={70} kind="accept" />
          <CallButton C={C} x={290} y={80} r={70} kind="decline" />
          <CallButton C={C} x={470} y={80} r={70} kind="mute" />
          <CallButton C={C} x={650} y={80} r={70} kind="speaker" />
          <g transform="translate(0 0)"><rect x={740} y={10} width={320} height={160} rx={20} fill="#222" /><Counter C={C} x={800} y={60} glyph="heart" value="১.২K" color="#fff" on vertical size={50} /><Counter C={C} x={920} y={60} glyph="comment" value="৩৪০" color="#fff" vertical size={50} /><Counter C={C} x={1010} y={60} glyph="share" value="৮৮" color="#fff" vertical size={46} /></g>
          <rect x={30} y={190} width={1020} height={90} rx={20} fill="#222" />
          <VideoBar C={C} x={60} y={220} w={960} p={0.37} total={95} />
        </g>
        <InputBar C={C} y={1530} w={1080} draft="রিকশা পাচ্ছি না" sec={0.2} />
        <Keyboard C={C} y={1660} w={1080} h={260} keyHit="ন" bangla />
      </svg>
    </AbsoluteFill>
  );
};

/** each mount's picture at one moment, with its path over six seconds traced on top */
const MountsPage: React.FC<{ style: string }> = ({ style }) => (
  <Grid title={`Camera mounts (A-3) · ${style}`}>
    {MOUNT_KINDS.map((m, i) => {
      const at = 75;
      const p = mountPostAt(m, at, 30, 5, { dur: 180 });
      const pts = Array.from({ length: 180 }, (_, f) => mountPostAt(m, f, 30, 5, { dur: 180 }));
      return (
        <Cell key={m} label={`${m}  dx ${p.dx.toFixed(0)} dy ${p.dy.toFixed(0)} roll ${p.roll.toFixed(1)}°`}>
          <AbsoluteFill style={{ transform: postTransform(p) }}>
            <StandIn pov={m === "car_mount" ? "dashcam" : m === "selfie_stick" ? "selfie" : "cctv"} L={uiLook(style)} seed={3 + i} frame={at} />
          </AbsoluteFill>
          <svg viewBox="0 0 1080 1920" width="100%" height="100%" style={{ position: "absolute", inset: 0 }}>
            <rect x={240} y={660} width={600} height={600} fill="rgba(0,0,0,0.45)" />
            <polyline points={pts.map((q) => `${540 + q.dx * 6} ${960 + q.dy * 6}`).join(" ")} fill="none" stroke="#ffd23f" strokeWidth={6} />
            <circle cx={540 + p.dx * 6} cy={960 + p.dy * 6} r={14} fill="#e0393e" />
            <text x={540} y={720} fontSize={40} fill="#fff" textAnchor="middle" fontFamily="monospace">path ×6, 6 s</text>
          </svg>
        </Cell>
      );
    })}
  </Grid>
);

waitForFonts(["anek", "baloo"]);

/** one sample played over time (a kit by sample name, or a POV name) */
const Reel: React.FC<{ what?: string; style?: string; presentation?: "full" | "hand" | "ots" | "pip" }> = ({ what = "chat_bn", style = "flatCartoon", presentation }) => {
  const frame = useCurrentFrame();
  if ((POVS as readonly string[]).includes(what)) return <PovView pov={what} template={style} frame={frame} seed={7} kit={POV_KITS[what as PovId] ? KIT_SAMPLES[POV_KITS[what as PovId]!].kit : undefined} />;
  const s = KIT_SAMPLES[what] ?? KIT_SAMPLES.chat_bn;
  return <ScreenKitView kit={s.kit} template={style} sec={frame / 30} frame={frame} presentation={presentation ?? s.presentation ?? "full"} />;
};
const reelFrames = (what: unknown) => {
  const s = typeof what === "string" ? KIT_SAMPLES[what] : undefined;
  return Math.max(60, Math.round((s ? kitLength(readScreenKit(s.kit)) + 0.5 : 5) * 30));
};

export const ScreenSheetRoot: React.FC = () => (
  <>
    <Composition id="ScreenSheet" component={Sheet as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={1} defaultProps={{ page: "kits1", style: "flatCartoon" }} />
    <Composition
      id="ScreenReel" component={Reel as unknown as React.FC<Record<string, unknown>>} width={1080} height={1920} fps={30} durationInFrames={150}
      defaultProps={{ what: "chat_bn", style: "flatCartoon" }}
      calculateMetadata={({ props }) => ({ durationInFrames: reelFrames(props.what) })}
    />
  </>
);
