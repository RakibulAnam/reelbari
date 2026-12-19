import React from "react";
import { rand } from "../stage/seed";
import { Badge, Box, Button, dg, Glyph, LivePill, MapPin, ol, pf, say, Spinner, Txt, type Ctx } from "./atoms";
import { CctvRoom, Portrait, Static } from "./kitArt";
import { fictionalBrand } from "./handles";
import { clockAt } from "./kitState";
import type { KitProps } from "./kitsPhone";
import { clamp, Icon, mix } from "./screenArt";
import { fit, STICK_ACCENT, textOn, textWidth, wrapPx } from "./uiLook";

/**
 * The BROADCAST and DEVICE kits: a vertical news channel with a ticker, a game HUD, a CCTV wall, a laptop desktop
 * (landscape, 1600 × 1000 units) and an old candy-bar keypad phone for the 2000s. Channel names are made up
 * (handles.ts); nothing copies a real channel's bug or a real operating system.
 */

// ───────────── news ─────────────
export const NewsKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const navy = pf(C, C.T.bg), red = pf(C, C.T.bar, true), gold = pf(C, C.T.accent);
  const head = n.headlines[n.headlines.length - 1] ?? s.subtitle ?? "";
  const breaking = n.headlines.length > 0;
  const bandIn = breaking ? clamp(n.headlineAge / 0.35) : 1;
  const tick = [...(s.rows.length ? s.rows : [say(C, "Rain likely in the evening", "সন্ধ্যায় বৃষ্টির সম্ভাবনা"), say(C, "Local cricket final on Friday", "শুক্রবার পাড়ার ক্রিকেট ফাইনাল"), say(C, "Tea prices unchanged", "চায়ের দাম অপরিবর্তিত")]), ...n.headlines].join("   ●   ");
  const tickW = textWidth(tick, 40) + 400;
  const tx = w - ((n.sec * 190) % tickW);
  const studioY = 260, studioH = 960;
  const anchorSeed = rand(s.seed, "anchor") * 999;
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={navy} />
      {/* studio: a backdrop of a city grid and a desk */}
      <rect x={0} y={studioY} width={w} height={studioH} fill={mix(navy, "#3d6aa3", C.L.style === "stick" ? 0.2 : 0.45)} />
      {Array.from({ length: 9 }, (_, i) => <rect key={i} x={40 + i * 115} y={studioY + 240 + (i % 3) * 40} width={80} height={studioH - 300} fill={mix(navy, "#000000", 0.15)} opacity={0.5} />)}
      <circle cx={w * 0.78} cy={studioY + 260} r={150} fill={gold} opacity={0.25} />
      <Portrait C={C} x={w / 2} y={studioY + studioH - 260} s={300} seed={anchorSeed} talk={n.sec} />
      <path d={`M0 ${studioY + studioH - 190} H${w} V${studioY + studioH} H0 Z`} fill={pf(C, "#20304f")} {...ol(C, 0.8)} />
      <rect x={w / 2 - 180} y={studioY + studioH - 160} width={360} height={60} rx={8} fill={red} />
      <Txt x={w / 2} y={studioY + studioH - 118} size={34} fill="#ffffff" weight={800} anchor="middle">{fit(s.title, 340, 34)}</Txt>
      {/* top bar: the channel bug, LIVE and the clock */}
      <rect x={0} y={0} width={w} height={240} fill={navy} />
      <Box C={C} x={40} y={80} w={Math.min(620, textWidth(s.title, 52) + 80)} h={110} r={16} fill={red} />
      <Txt x={80} y={154} size={52} fill="#ffffff" weight={800} font={C.L.display}>{fit(s.title, 560, 52)}</Txt>
      <LivePill C={C} x={w - 290} y={95} label={say(C, "LIVE", "সরাসরি")} sec={n.sec} size={34} />
      <Txt x={w - 50} y={220} size={34} fill="#ffffff" anchor="end" weight={600}>{dg(C, clockAt(s.clock, n.sec))}</Txt>
      {/* breaking band + headline lower third */}
      <g transform={`translate(${(1 - bandIn) * -w} 0)`}>
        <rect x={0} y={studioY + studioH} width={w} height={120} fill={breaking ? (C.L.style === "stick" ? STICK_ACCENT : red) : gold} />
        <Txt x={50} y={studioY + studioH + 84} size={64} fill={breaking ? "#ffffff" : textOn(C.L, gold)} weight={900} font={C.L.display}>{breaking ? say(C, "BREAKING NEWS", "ব্রেকিং নিউজ") : say(C, "TOP STORY", "প্রধান খবর")}</Txt>
      </g>
      <rect x={0} y={studioY + studioH + 120} width={w} height={300} fill="#ffffff" />
      {wrapPx(head, w - 100, 62, 3).map((l, i) => <Txt key={i} x={50} y={studioY + studioH + 205 + i * 78} size={62} fill={C.L.style === "ink" ? C.L.ink : "#0d1b3d"} weight={800}>{l}</Txt>)}
      {/* ticker */}
      <rect x={0} y={h - 210} width={w} height={110} fill={gold} />
      <g clipPath={`url(#${C.uid}tick)`}>
        <defs><clipPath id={`${C.uid}tick`}><rect x={210} y={h - 210} width={w - 210} height={110} /></clipPath></defs>
        <Txt x={tx} y={h - 140} size={40} fill={textOn(C.L, gold)} weight={700}>{tick}</Txt>
        <Txt x={tx + tickW} y={h - 140} size={40} fill={textOn(C.L, gold)} weight={700}>{tick}</Txt>
      </g>
      <rect x={0} y={h - 210} width={210} height={110} fill={red} />
      <Txt x={105} y={h - 140} size={38} fill="#ffffff" weight={800} anchor="middle">{say(C, "NEWS", "খবর")}</Txt>
      <rect x={0} y={h - 100} width={w} height={100} fill={navy} />
      <Txt x={w / 2} y={h - 40} size={30} fill="#ffffff" opacity={0.7} anchor="middle">{say(C, "A made-up channel · for fun", "কাল্পনিক চ্যানেল · মজার জন্য")}</Txt>
    </g>
  );
};

// ───────────── game HUD ─────────────
export const GameHudKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const hp = clamp((n.counters.hp ?? 80) / 100);
  const mp = clamp((n.counters.mana ?? 55) / 100);
  const score = n.counters.score ?? 1200;
  const coins = n.counters.coins ?? 37;
  const level = n.counters.level ?? 7;
  const sky = pf(C, C.T.bg);
  const bob = Math.sin(n.sec * 6) * 8;
  const npc = n.messages.filter((m) => !m.mine).slice(-1)[0];
  const hpCol = hp > 0.5 ? "#4ade80" : hp > 0.2 ? "#facc15" : "#ef4444";
  const over = n.state === "error";
  const levelUp = n.state === "success";
  return (
    <g>
      {/* a simple platform world */}
      <rect x={0} y={0} width={w} height={h} fill={sky} />
      {[0, 1, 2].map((i) => <ellipse key={i} cx={((i * 420 + 200 - n.sec * 40) % (w + 400)) - 100} cy={300 + i * 90} rx={130} ry={44} fill="#ffffff" opacity={0.85} {...(C.L.outline ? ol(C, 0.5) : {})} />)}
      <rect x={0} y={h * 0.72} width={w} height={h * 0.28} fill={pf(C, "#6abe45")} {...ol(C, 1)} />
      <rect x={0} y={h * 0.76} width={w} height={h * 0.24} fill={pf(C, "#9b6b3d")} />
      {[0, 1, 2].map((i) => <Box key={i} C={C} x={120 + i * 330} y={h * (0.5 - i * 0.06)} w={240} h={60} r={8} fill="#9b6b3d" />)}
      {[0, 1, 2, 3].map((i) => <circle key={i} cx={200 + i * 200} cy={h * 0.42 + Math.sin(n.sec * 4 + i) * 10} r={26} fill={pf(C, "#ffd23f")} {...ol(C, 0.8)} />)}
      {/* the hero: a little block body */}
      <g transform={`translate(${w * 0.42} ${h * 0.72 - 150 + bob})`}>
        <rect x={-50} y={0} width={100} height={120} rx={20} fill={pf(C, "#3d8bd9")} {...ol(C, 1)} />
        <circle cy={-40} r={50} fill={pf(C, "#d9a77e")} {...ol(C, 1)} />
        <circle cx={-16} cy={-45} r={7} fill={C.L.ink} /><circle cx={16} cy={-45} r={7} fill={C.L.ink} />
      </g>
      {/* HUD: hearts, bars, score, coins, level, minimap, quest */}
      <rect x={30} y={70} width={500} height={200} rx={24} fill="#000" opacity={0.35} />
      <Glyph name="heart" x={80} y={125} s={50} color={pf(C, "#ef4444", true)} fill />
      <rect x={120} y={105} width={380} height={40} rx={12} fill="#1f1f1f" stroke="#ffffff" strokeWidth={4} />
      <rect x={124} y={109} width={372 * hp} height={32} rx={10} fill={pf(C, hpCol, hpCol === "#ef4444")} />
      <Txt x={310} y={136} size={28} fill="#ffffff" weight={800} anchor="middle">{dg(C, `${Math.round(hp * 100)}/100`)}</Txt>
      <circle cx={80} cy={200} r={22} fill={pf(C, "#60a5fa")} />
      <rect x={120} y={182} width={380} height={34} rx={12} fill="#1f1f1f" stroke="#ffffff" strokeWidth={4} />
      <rect x={124} y={186} width={372 * mp} height={26} rx={10} fill={pf(C, "#60a5fa")} />
      <Txt x={w - 40} y={130} size={52} fill="#ffffff" weight={900} anchor="end" font={C.L.display}>{dg(C, String(score).padStart(6, "0"))}</Txt>
      <circle cx={w - 400} cy={190} r={22} fill={pf(C, "#ffd23f")} {...ol(C, 0.8)} />
      <Txt x={w - 365} y={204} size={40} fill="#ffffff" weight={800}>× {dg(C, coins)}</Txt>
      <Box C={C} x={w - 220} y={160} w={180} h={60} r={12} fill={C.T.bar} />
      <Txt x={w - 130} y={202} size={32} fill="#ffffff" weight={800} anchor="middle">{say(C, "LV", "লেভেল")} {dg(C, level)}</Txt>
      <circle cx={w - 140} cy={400} r={110} fill="#000" opacity={0.4} stroke="#ffffff" strokeWidth={5} />
      <circle cx={w - 140} cy={400} r={10} fill={pf(C, "#3d8bd9")} />
      <MapPin C={C} x={w - 100} y={370} s={50} age={n.sec} />
      <Box C={C} x={30} y={300} w={560} h={110} r={20} fill="#20163a" opacity={0.85} />
      <Txt x={60} y={340} size={26} fill={pf(C, C.T.accent)} weight={800}>{say(C, "QUEST", "মিশন")}</Txt>
      <Txt x={60} y={385} size={32} fill="#ffffff">{fit(s.title, 500, 32)}</Txt>
      {/* combo / big words from headline events */}
      {n.headlines.length && n.headlineAge < 1.5 ? (
        <g transform={`translate(${w / 2} ${h * 0.35}) scale(${1 + 0.3 * Math.max(0, 1 - n.headlineAge * 3)}) rotate(-6)`} opacity={clamp((1.5 - n.headlineAge) / 0.3)}>
          <Txt x={0} y={0} size={110} fill={pf(C, C.T.accent)} weight={900} anchor="middle" font={C.L.display}>{n.headlines[n.headlines.length - 1]}</Txt>
        </g>
      ) : null}
      {/* dialogue box with a portrait */}
      {npc ? (
        <g opacity={clamp(npc.age / 0.2)}>
          <Box C={C} x={30} y={h - 470} w={w - 60} h={330} r={24} fill="#20163a" />
          <rect x={60} y={h - 440} width={200} height={200} rx={16} fill={pf(C, "#cfd8e3")} />
          <g clipPath={`url(#${C.uid}npc)`}>
            <defs><clipPath id={`${C.uid}npc`}><rect x={60} y={h - 440} width={200} height={200} rx={16} /></clipPath></defs>
            <Portrait C={C} x={160} y={h - 270} s={110} seed={s.seed + 5} talk={npc.age < 2 ? n.sec : 0} />
          </g>
          <Txt x={290} y={h - 395} size={34} fill={pf(C, C.T.accent)} weight={800}>{fit(s.people.find((p) => p.id === npc.who)?.name ?? npc.who, w - 380, 34)}</Txt>
          {wrapPx(npc.text.slice(0, Math.floor(npc.age * 30)), w - 380, 36, 4).map((l, i) => <Txt key={i} x={290} y={h - 340 + i * 48} size={36} fill="#ffffff">{l}</Txt>)}
          <Txt x={w - 70} y={h - 165} size={34} fill="#ffffff" anchor="end" opacity={Math.floor(n.sec * 3) % 2 ? 1 : 0.3}>▼</Txt>
        </g>
      ) : null}
      {levelUp || over ? (
        <g opacity={clamp(n.stateAge / 0.25)}>
          <rect x={0} y={0} width={w} height={h} fill="#000" opacity={over ? 0.65 : 0.25} />
          <g transform={`translate(${w / 2} ${h * 0.45}) scale(${0.6 + 0.4 * clamp(n.stateAge / 0.3)})`}>
            <Txt x={0} y={0} size={140} fill={over ? pf(C, "#ef4444", true) : pf(C, "#ffd23f")} weight={900} anchor="middle" font={C.L.display}>{over ? say(C, "GAME OVER", "গেম ওভার") : say(C, "LEVEL UP!", "লেভেল আপ!")}</Txt>
          </g>
          {over ? <Button C={C} x={w / 2 - 250} y={h * 0.55} w={500} h={120} label={say(C, "Try again", "আবার চেষ্টা")} /> : null}
        </g>
      ) : null}
    </g>
  );
};

// ───────────── CCTV wall ─────────────
export const CctvKit: React.FC<KitProps> = ({ C, s, n, w, h, frame }) => {
  const cols = 2, rows = 3, pad = 14, top = 150;
  const tw = (w - pad * (cols + 1)) / cols, th = (h - top - 120 - pad * (rows + 1)) / rows;
  // seconds tick on every tile (the timestamp is the point of a CCTV picture)
  const base = /^(\d{1,2}):(\d{2})$/.exec(s.clock);
  const t0 = base ? Number(base[1]) * 3600 + Number(base[2]) * 60 : 0;
  const ts = (k: number) => {
    const t = Math.floor(t0 + n.sec + k * 0.0);
    const hh = Math.floor(t / 3600) % 24, mm = Math.floor(t / 60) % 60, ss = t % 60;
    return `2026-12-${String(10 + Math.floor(rand(s.seed, "day") * 18)).padStart(2, "0")} ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  };
  // a `notify` names a camera ("cam 3") or comes in order: that tile shows a figure in a red motion box
  const motion = new Map<number, number>();
  n.notes.forEach((x, i) => {
    const m = /(\d+)/.exec(x.text ?? "");
    motion.set(m ? (Number(m[1]) - 1) % 6 : i % 6, x.age);
  });
  const dead = n.frozen ? Math.floor(rand(s.seed, "dead") * 6) : -1;
  const labels = s.rows.length ? s.rows : [say(C, "Gate", "গেট"), say(C, "Stairs", "সিঁড়ি"), say(C, "Shop floor", "দোকান"), say(C, "Back door", "পেছনের দরজা"), say(C, "Corridor", "করিডোর"), say(C, "Roof", "ছাদ")];
  const tint = C.L.style === "ink" ? C.L.paper : C.L.style === "stick" ? "#ffffff" : "#c9e8cf";
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill="#0b0f0c" />
      <Txt x={40} y={100} size={44} fill={tint} weight={700} font="monospace">{say(C, "SECURITY", "নিরাপত্তা")} · {fit(s.title, 500, 44)}</Txt>
      <circle cx={w - 160} cy={86} r={16} fill={pf(C, "#e0393e", true)} opacity={Math.floor(n.sec * 2) % 2 ? 1 : 0.25} />
      <Txt x={w - 40} y={100} size={40} fill={tint} anchor="end" font="monospace">REC</Txt>
      {Array.from({ length: cols * rows }, (_, i) => {
        const x = pad + (i % cols) * (tw + pad), y = top + pad + Math.floor(i / cols) * (th + pad);
        const mAge = motion.get(i);
        const walk = mAge != null ? clamp(0.15 + mAge * 0.12, 0.1, 0.9) : null;
        const clip = `${C.uid}cc${i}`;
        // CCTV runs at a low frame rate: the tile's own clock steps at 8 fps
        const fstep = Math.floor(frame / 4);
        return (
          <g key={i}>
            <defs><clipPath id={clip}><rect x={x} y={y} width={tw} height={th} /></clipPath></defs>
            <g clipPath={`url(#${clip})`}>
              {i === dead ? <Static x={x} y={y} w={tw} h={th} frame={fstep} cell={18} /> : <CctvRoom x={x} y={y} w={tw} h={th} seed={s.seed + i * 13} who={walk} ink="#26302a" />}
              {/* scan lines */}
              {Array.from({ length: Math.floor(th / 8) }, (_, k) => <rect key={k} x={x} y={y + k * 8} width={tw} height={2} fill="#000" opacity={0.18} />)}
              {mAge != null && walk != null ? <rect x={x + tw * walk - th * 0.15} y={y + th * 0.4} width={th * 0.3} height={th * 0.55} fill="none" stroke={STICK_ACCENT} strokeWidth={4} opacity={Math.floor(n.sec * 4) % 2 ? 1 : 0.6} /> : null}
            </g>
            <rect x={x} y={y} width={tw} height={th} fill="none" stroke={tint} strokeWidth={3} opacity={0.6} />
            <Txt x={x + 16} y={y + 40} size={28} fill="#ffffff" weight={700} font="monospace">{`CAM ${String(i + 1).padStart(2, "0")}`}</Txt>
            <Txt x={x + tw - 16} y={y + 40} size={24} fill="#ffffff" anchor="end" font="monospace">{fit(labels[i % labels.length], tw * 0.5, 24)}</Txt>
            <Txt x={x + 16} y={y + th - 18} size={22} fill="#ffffff" font="monospace">{ts(i)}</Txt>
          </g>
        );
      })}
      <Txt x={w / 2} y={h - 50} size={30} fill={tint} opacity={0.7} anchor="middle" font="monospace">{say(C, "6 cameras · motion alerts on", "৬টি ক্যামেরা · নড়াচড়া সতর্কতা চালু")}</Txt>
    </g>
  );
};

// ───────────── laptop desktop (landscape) ─────────────
export const DESKTOP_SIZE = { w: 1600, h: 1000 } as const;
export const DesktopKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const wall = pf(C, C.T.bg);
  const icons = s.rows.length ? s.rows : [say(C, "Do not open", "খুলবে না"), say(C, "Photos", "ছবি"), say(C, "Thesis_v7", "থিসিস_৭"), say(C, "Recycle", "রিসাইকেল")];
  const typeEv = s.events.find((e) => e.kind === "type");
  const doc = typeEv ? n.draft || (n.sec > typeEv.t ? typeEv.text ?? "" : "") : "";
  const err = n.state === "error";
  const loading = n.state === "loading";
  const ok = n.state === "success";
  const ink = C.L.style === "ink" ? C.L.ink : "#1b2230";
  const winX = 360, winY = 120, winW = 1080, winH = 680;
  const tapOpen = n.taps.length > 0 || !!typeEv;
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={wall} />
      <path d={`M0 ${h * 0.7} Q${w * 0.3} ${h * 0.5} ${w * 0.6} ${h * 0.68} T${w} ${h * 0.6} V${h} H0 Z`} fill={mix(wall, "#ffffff", 0.18)} />
      <path d={`M0 ${h * 0.82} Q${w * 0.4} ${h * 0.66} ${w} ${h * 0.8} V${h} H0 Z`} fill={mix(wall, "#000000", 0.15)} />
      {icons.slice(0, 6).map((t, i) => (
        <g key={i}>
          <g transform={`translate(${90} ${90 + i * 150})`}><Glyph name={/recycle|রিসাইকেল|trash/i.test(t) ? "trash" : "folder"} x={0} y={0} s={80} color={pf(C, /recycle|রিসাইকেল/i.test(t) ? "#cfd8e3" : "#f2c14e")} fill /></g>
          <Txt x={90} y={176 + i * 150} size={28} fill="#ffffff" anchor="middle" weight={600}>{fit(t, 170, 28)}</Txt>
        </g>
      ))}
      {tapOpen ? (
        <g opacity={clamp((n.taps[0]?.age ?? 1) / 0.2)}>
          <Box C={C} x={winX} y={winY} w={winW} h={winH} r={14} fill="#ffffff" />
          <rect x={winX} y={winY} width={winW} height={64} rx={14} fill={pf(C, C.T.bar)} {...ol(C, 0.6)} />
          <Txt x={winX + 30} y={winY + 46} size={34} fill={ink} weight={700}>{fit(s.title, winW - 260, 34)}</Txt>
          {["#f2c14e", "#3ec46d", "#e0393e"].map((c, i) => <circle key={i} cx={winX + winW - 40 - i * 44} cy={winY + 32} r={14} fill={pf(C, c, i === 2)} {...ol(C, 0.4)} />)}
          {typeEv ? (
            <g>
              {wrapPx(doc, winW - 120, 52, 9).map((l, i) => <Txt key={i} x={winX + 60} y={winY + 150 + i * 68} size={52} fill={ink}>{l}</Txt>)}
              {Math.floor(n.sec * 2) % 2 === 0 ? <rect x={winX + 64 + textWidth(wrapPx(doc, winW - 120, 52, 9).slice(-1)[0] ?? "", 52)} y={winY + 106 + (wrapPx(doc, winW - 120, 52, 9).length - 1) * 68} width={4} height={58} fill={ink} /> : null}
            </g>
          ) : (
            icons.slice(0, 4).map((t, i) => (
              <g key={i}>
                <Glyph name="folder" x={winX + 70} y={winY + 130 + i * 90} s={46} color={pf(C, "#f2c14e")} fill />
                <Txt x={winX + 120} y={winY + 146 + i * 90} size={40} fill={ink}>{fit(t, winW - 400, 40)}</Txt>
                <Txt x={winX + winW - 40} y={winY + 142 + i * 90} size={26} fill="#8a8fa6" anchor="end">{dg(C, `${(rand(s.seed, `kb${i}`) * 900 + 12).toFixed(0)} KB`)}</Txt>
              </g>
            ))
          )}
        </g>
      ) : null}
      {err ? (
        <g opacity={clamp(n.stateAge / 0.15)} transform={`translate(${Math.sin(n.stateAge * 60) * 8 * Math.max(0, 1 - n.stateAge * 3)} 0)`}>
          <Box C={C} x={w / 2 - 360} y={h / 2 - 170} w={720} h={340} r={16} fill="#ffffff" />
          <rect x={w / 2 - 360} y={h / 2 - 170} width={720} height={60} rx={16} fill={pf(C, "#e0393e", true)} />
          <Txt x={w / 2 - 330} y={h / 2 - 126} size={34} fill="#ffffff" weight={700}>{say(C, "Error", "ত্রুটি")}</Txt>
          <g transform={`translate(${w / 2 - 270} ${h / 2 + 10})`}><Icon name="cross" size={90} fill={pf(C, "#e0393e", true)} ink={C.L.outline ? C.L.ink : "none"} line={C.L.line} /></g>
          {wrapPx(s.subtitle || say(C, "The file could not be found. It may have been moved or deleted.", "ফাইলটি পাওয়া যায়নি। হয়তো সরানো বা মুছে ফেলা হয়েছে।"), 500, 36, 3).map((l, i) => <Txt key={i} x={w / 2 - 190} y={h / 2 - 20 + i * 48} size={36} fill={ink}>{l}</Txt>)}
          <Button C={C} x={w / 2 + 160} y={h / 2 + 90} w={170} h={60} label="OK" />
        </g>
      ) : null}
      {ok ? (
        <g opacity={clamp(n.stateAge / 0.2)}>
          <Box C={C} x={w - 560} y={h - 260} w={520} h={130} r={20} fill="#ffffff" />
          <g transform={`translate(${w - 490} ${h - 195})`}><Icon name="check" size={70} fill={pf(C, "#22a06b")} ink={C.L.outline ? C.L.ink : "none"} line={C.L.line} /></g>
          <Txt x={w - 430} y={h - 182} size={32} fill={ink} weight={700}>{fit(s.subtitle || say(C, "Saved", "সেভ হয়েছে"), 360, 32)}</Txt>
        </g>
      ) : null}
      {loading ? <Spinner C={C} x={w / 2} y={h / 2} r={50} sec={n.sec} /> : null}
      {/* taskbar: a round menu button (no real OS logo), a few app dots, the clock */}
      <rect x={0} y={h - 70} width={w} height={70} fill={pf(C, C.T.bar)} opacity={0.95} {...ol(C, 0.5)} />
      <circle cx={50} cy={h - 35} r={22} fill={pf(C, C.T.accent, true)} />
      {[0, 1, 2].map((i) => <rect key={i} x={100 + i * 70} y={h - 58} width={46} height={46} rx={10} fill={pf(C, ["#f2c14e", "#3d8bd9", "#e1a23b"][i])} {...ol(C, 0.4)} />)}
      <Txt x={w - 30} y={h - 24} size={28} fill={ink} anchor="end">{dg(C, clockAt(s.clock, n.sec))}</Txt>
      {n.notes.length ? <Badge C={C} x={w - 160} y={h - 50} n={n.notes.length} r={16} /> : null}
    </g>
  );
};

// ───────────── old keypad phone (2000s) ─────────────
const T9: Record<string, string> = { "2": "abc", "3": "def", "4": "ghi", "5": "jkl", "6": "mno", "7": "pqrs", "8": "tuv", "9": "wxyz", "0": " " };
const keyFor = (ch: string) => Object.entries(T9).find(([, v]) => v.includes(ch.toLowerCase()))?.[0] ?? null;

/** a candy-bar phone drawn whole (it is the picture in full frame); its little LCD shows the script */
export const KeypadKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const body = pf(C, "#4b5d78");
  const lcd = C.L.style === "stick" ? "#e6e6e0" : C.L.style === "ink" ? C.L.paper : "#a8c191";
  const px = C.L.style === "ink" ? C.L.ink : "#22301a";
  const pw = 640, ph = 1640, x0 = (w - pw) / 2, y0 = (h - ph) / 2 + 30;
  const sx = x0 + 80, sy = y0 + 230, sw = pw - 160, sh = 470;
  const inbox = n.messages.filter((m) => !m.mine);
  const last = inbox[inbox.length - 1];
  const reading = last && (last.age > 1.2 || n.taps.length > 0);
  const calling = n.call.phase === "ringing" || n.call.phase === "connected";
  const hit = n.keyHit ? keyFor(n.keyHit) : null;
  const mono = "'Courier New', monospace";
  const bars = Math.round((s.signal * 4) / 100);
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={pf(C, "#e9e2d0")} />
      <rect x={x0 + 14} y={y0 + 22} width={pw} height={ph} rx={150} fill="#000" opacity={C.L.shadow ? 0.2 : 0} />
      <rect x={x0} y={y0} width={pw} height={ph} rx={150} fill={body} {...ol(C, 1.4)} />
      <rect x={x0 + 40} y={y0 + 40} width={pw - 80} height={ph - 80} rx={120} fill={mix(body, "#ffffff", 0.12)} opacity={0.5} />
      <rect x={x0 + pw / 2 - 70} y={y0 + 110} width={140} height={20} rx={10} fill={mix(body, "#000000", 0.5)} />
      <Txt x={x0 + pw / 2} y={y0 + 200} size={34} fill="#dfe6f0" anchor="middle" weight={700} spacing={6}>{fit(s.title.toUpperCase(), 360, 34)}</Txt>
      {/* the LCD */}
      <rect x={sx - 16} y={sy - 16} width={sw + 32} height={sh + 32} rx={20} fill={mix(body, "#000000", 0.45)} />
      <rect x={sx} y={sy} width={sw} height={sh} rx={8} fill={pf(C, lcd)} />
      {Array.from({ length: Math.floor(sh / 6) }, (_, k) => <rect key={k} x={sx} y={sy + k * 6} width={sw} height={1} fill={px} opacity={0.06} />)}
      {[0, 1, 2, 3].map((i) => <rect key={i} x={sx + 16} y={sy + 60 - i * 12} width={14} height={8} fill={px} opacity={i < bars ? 1 : 0.15} />)}
      {[0, 1, 2, 3].map((i) => <rect key={i} x={sx + sw - 30} y={sy + 60 - i * 12} width={14} height={8} fill={px} opacity={i < Math.ceil(s.battery / 25) ? 1 : 0.15} />)}
      {calling ? (
        <g>
          <Txt x={sx + sw / 2} y={sy + 170} size={40} fill={px} anchor="middle" font={mono} weight={700}>{n.call.phase === "ringing" ? say(C, "Calling...", "কল আসছে...") : dg(C, `${Math.floor(n.call.talkSec / 60)}:${String(Math.floor(n.call.talkSec % 60)).padStart(2, "0")}`)}</Txt>
          <Txt x={sx + sw / 2} y={sy + 260} size={44} fill={px} anchor="middle" font={mono} weight={700}>{fit(s.people.find((p) => p.id === n.call.who)?.name ?? s.people.find((p) => p.id !== "me")?.name ?? "", sw - 40, 44)}</Txt>
          <Glyph name="phone" x={sx + sw / 2} y={sy + 360} s={70} color={px} fill />
        </g>
      ) : n.draft ? (
        <g>
          <Txt x={sx + 24} y={sy + 120} size={28} fill={px} font={mono}>{say(C, "Write message:", "বার্তা লিখুন:")}</Txt>
          {wrapPx(n.draft, sw - 50, 36, 5).map((l, i) => <Txt key={i} x={sx + 24} y={sy + 180 + i * 46} size={36} fill={px} font={mono} weight={700}>{l}{i === wrapPx(n.draft, sw - 50, 36, 5).length - 1 && Math.floor(n.sec * 3) % 2 ? "▌" : ""}</Txt>)}
          <Txt x={sx + sw - 24} y={sy + sh - 20} size={26} fill={px} anchor="end" font={mono}>{dg(C, String(160 - n.draft.length))}</Txt>
        </g>
      ) : last && reading ? (
        <g>
          <Txt x={sx + 24} y={sy + 110} size={28} fill={px} font={mono} weight={700}>{fit(s.people.find((p) => p.id === last.who)?.name ?? last.who, sw - 50, 28)}:</Txt>
          {wrapPx(last.text, sw - 50, 34, 7).map((l, i) => <Txt key={i} x={sx + 24} y={sy + 170 + i * 44} size={34} fill={px} font={mono}>{l}</Txt>)}
        </g>
      ) : last ? (
        <g opacity={Math.floor(n.sec * 3) % 2 ? 1 : 0.4}>
          <rect x={sx + sw / 2 - 70} y={sy + 120} width={140} height={96} fill="none" stroke={px} strokeWidth={8} />
          <path d={`M${sx + sw / 2 - 70} ${sy + 120} L${sx + sw / 2} ${sy + 180} L${sx + sw / 2 + 70} ${sy + 120}`} fill="none" stroke={px} strokeWidth={8} />
          <Txt x={sx + sw / 2} y={sy + 300} size={40} fill={px} anchor="middle" font={mono} weight={700}>{dg(C, String(inbox.length))} {say(C, "New Message", "নতুন বার্তা")}</Txt>
        </g>
      ) : (
        <g>
          <Txt x={sx + sw / 2} y={sy + 230} size={110} fill={px} anchor="middle" font={mono} weight={700}>{dg(C, clockAt(s.clock, n.sec))}</Txt>
          <Txt x={sx + sw / 2} y={sy + 320} size={34} fill={px} anchor="middle" font={mono}>{fit(fictionalBrand(s.seed, "op") + " " + say(C, "Mobile", "মোবাইল"), sw - 40, 34)}</Txt>
          <Txt x={sx + 24} y={sy + sh - 22} size={28} fill={px} font={mono}>{say(C, "Menu", "মেনু")}</Txt>
          <Txt x={sx + sw - 24} y={sy + sh - 22} size={28} fill={px} anchor="end" font={mono}>{say(C, "Names", "নাম")}</Txt>
        </g>
      )}
      {/* nav pad and keys */}
      <ellipse cx={x0 + pw / 2} cy={sy + sh + 140} rx={120} ry={74} fill={mix(body, "#000000", 0.3)} {...ol(C, 0.8)} />
      <rect x={x0 + 70} y={sy + sh + 100} width={110} height={70} rx={26} fill={pf(C, "#3fa34d")} {...ol(C, 0.8)} />
      <rect x={x0 + pw - 180} y={sy + sh + 100} width={110} height={70} rx={26} fill={pf(C, "#e0393e", true)} {...ol(C, 0.8)} />
      {["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"].map((k, i) => {
        const kx = x0 + 70 + (i % 3) * ((pw - 140) / 3), ky = sy + sh + 260 + Math.floor(i / 3) * 140;
        const on = hit === k;
        return (
          <g key={k}>
            <rect x={kx + 8} y={ky} width={(pw - 140) / 3 - 16} height={110} rx={50} fill={on ? pf(C, "#f2c14e") : mix(body, "#ffffff", 0.75)} {...ol(C, 0.8)} />
            <Txt x={kx + (pw - 140) / 6} y={ky + 62} size={48} fill={C.L.style === "ink" ? C.L.ink : "#1d2433"} weight={800} anchor="middle">{k}</Txt>
            <Txt x={kx + (pw - 140) / 6} y={ky + 96} size={22} fill="#4b5363" anchor="middle">{(T9[k] ?? "").toUpperCase()}</Txt>
          </g>
        );
      })}
    </g>
  );
};

