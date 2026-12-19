import React from "react";
import { rand } from "../stage/seed";
import {
  Avatar, Badge, Box, Bubble, bubbleBox, Button, CallButton, Counter, dg, Glyph, InputBar, Keyboard, LivePill, NoteBanner, ol, pf,
  Pulse, Ripple, say, Spinner, StatusBar, Txt, TypingDots, VideoBar, type Ctx,
} from "./atoms";
import { Picture, Portrait, RoomBack, Static } from "./kitArt";
import { fictionalEmail, fictionalPhone, fictionalSite } from "./handles";
import type { KitPerson, ScreenKitSpec } from "./kitTypes";
import { clockAt, compact, taka, timerText, type KitNow } from "./kitState";
import { clamp, Icon, mix } from "./screenArt";
import { fit, textOn, textWidth, wrapPx } from "./uiLook";

/**
 * The PHONE screen kits (portrait, 1080 × 1920 units): chat, call, video call, lock screen of notifications,
 * social feed post, short-video feed, mobile money, search results, email. Each is composed from the atoms and
 * reads the kit's state at this moment (kitState.ts): what was typed, sent, read, rung, counted.
 */

/** `remote`: the picture the far end of a video call sends (the stage's own picture, so the face on the call is the
 * cast's, not a stand-in); missing, a drawn portrait stands in */
export type KitProps = { C: Ctx; s: ScreenKitSpec; n: KitNow; w: number; h: number; frame: number; remote?: React.ReactNode };

const personOf = (s: ScreenKitSpec, id: string | undefined): KitPerson | null => s.people.find((p) => p.id === id) ?? null;
const themOf = (s: ScreenKitSpec): KitPerson => s.people.find((p) => p.id !== "me") ?? { id: "them", name: "?" };
const lightInk = (C: Ctx) => (C.L.style === "ink" ? C.L.ink : "#ffffff");

/** the notification banners of a kit (newest on top, each fading after 3.5 s) */
const Banners: React.FC<KitProps & { y?: number }> = ({ C, s, n, w, y = 80 }) => (
  <g>
    {n.notes.filter((x) => x.age < 3.5).slice(-2).reverse().map((x, i) => (
      <g key={i} opacity={clamp((3.5 - x.age) / 0.4)}>
        <NoteBanner C={C} x={28} y={y + i * 30} w={w - 56} app={say(C, C.T.app || "Message", C.T.appBn || "বার্তা")} title={personOf(s, x.who)?.name ?? (x.who || say(C, "New message", "নতুন বার্তা"))} text={x.text} age={x.age} />
      </g>
    ))}
  </g>
);

// ───────────── chat ─────────────
export const ChatKit: React.FC<KitProps> = (p) => {
  const { C, s, n, w, h } = p;
  const them = themOf(s);
  const barH = 206;
  const typingNow = !!n.draft || (n.keyHit !== null);
  const kbH = typingNow ? 640 : 0;
  const inputY = h - kbH - 140;
  const bg = pf(C, C.T.bg);
  // older lines (rows) as earlier messages, then the script's
  const older = s.rows.map((r, i) => {
    const m = /^(me|আমি)\s*[:：]\s*(.*)$/i.exec(r);
    return { who: m ? "me" : them.id, mine: !!m, text: m ? m[2] : r.replace(/^[^:：]{1,20}[:：]\s*/, ""), age: 9, status: "read" as const, deleted: false, t: -60 * (s.rows.length - i) };
  });
  const msgs = [...older, ...n.messages];
  const maxW = w * 0.74;
  const boxes = msgs.map((m) => bubbleBox(m.deleted ? say(C, "🚫 This message was deleted", "🚫 এই মেসেজটি মুছে ফেলা হয়েছে") : m.text, maxW, s.group && !m.mine));
  // stack from the bottom up; typing dots take the last slot
  let yb = inputY - 26 - (n.typing ? 100 : 0);
  const placed: { i: number; y: number }[] = [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const gap = i < msgs.length - 1 && msgs[i + 1].mine === msgs[i].mine ? 12 : 30;
    yb -= boxes[i].h + (i === msgs.length - 1 ? 0 : gap);
    if (yb + boxes[i].h < barH) break;
    placed.push({ i, y: yb });
  }
  const sub = n.typing ? say(C, "typing…", "লিখছে…") : s.subtitle || (s.group ? s.people.filter((x) => x.id !== "me").map((x) => x.name).join(", ") : say(C, "online", "অনলাইন"));
  const barInk = textOn(C.L, pf(C, C.T.bar, true));
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={bg} />
      {/* a faint doodle wallpaper of dots and little stars, from the seed */}
      {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={rand(s.seed, `wp.x${i}`) * w} cy={barH + rand(s.seed, `wp.y${i}`) * (h - barH)} r={4 + rand(s.seed, `wp.r${i}`) * 6} fill={mix(bg, "#000000", 0.06)} />)}
      {placed.length && placed[placed.length - 1].i === 0 ? (
        <g>
          <rect x={w / 2 - 70} y={barH + 24} width={140} height={50} rx={25} fill={pf(C, C.T.dark ? "#262a36" : "#ffffff")} {...ol(C, 0.5)} />
          <Txt x={w / 2} y={barH + 58} size={26} fill={C.T.sub} anchor="middle">{say(C, "Today", "আজ")}</Txt>
        </g>
      ) : null}
      {placed.map(({ i, y }) => {
        const m = msgs[i];
        return <Bubble key={i} C={C} x={m.mine ? w - 34 : 34} y={y} box={boxes[i]} mine={m.mine} time={clockAt(s.clock, Math.max(0, m.t))} status={m.status} sender={s.group ? personOf(s, m.who) : null} deleted={m.deleted} age={m.age} tail={i === msgs.length - 1 || msgs[i + 1]?.mine !== m.mine} />;
      })}
      {n.typing ? <TypingDots C={C} x={34} y={inputY - 120} sec={n.sec} /> : null}
      {/* app bar */}
      <rect x={0} y={0} width={w} height={barH} fill={pf(C, C.T.bar, true)} {...ol(C, 0.6)} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light={barInk === "#ffffff"} />
      <Glyph name="back" x={46} y={140} s={44} color={barInk} />
      <Avatar C={C} x={140} y={138} r={48} person={s.group ? { id: "g", name: s.title, color: "#e1a23b" } : them} online={!s.group && !n.typing} initial={s.group} />
      <Txt x={208} y={130} size={40} fill={barInk} weight={700}>{fit(s.title, w - 420, 40)}</Txt>
      <Txt x={208} y={176} size={27} fill={barInk} opacity={0.85}>{fit(sub, w - 420, 27)}</Txt>
      <Glyph name="video" x={w - 170} y={140} s={44} color={barInk} />
      <Glyph name="phone" x={w - 70} y={140} s={42} color={barInk} />
      <InputBar C={C} y={inputY} w={w} draft={n.draft} sec={n.sec} />
      {kbH ? <Keyboard C={C} y={h - kbH} w={w} h={kbH} keyHit={n.keyHit} bangla={/[ঀ-৿]/.test(n.draft)} /> : null}
      <Banners {...p} />
    </g>
  );
};

// ───────────── call (audio) ─────────────
export const CallKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const who = personOf(s, n.call.who) ?? themOf(s);
  const phase = n.call.phase === "none" ? "ringing" : n.call.phase;
  const age = n.call.phase === "none" ? n.sec : n.call.age;
  const bg = pf(C, C.T.bg);
  const ink = lightInk(C);
  const top = phase === "ringing" ? say(C, "Incoming call…", "কল আসছে…") : phase === "connected" ? dg(C, timerText(n.call.talkSec)) : phase === "declined" ? say(C, "Call declined", "কল কেটে দেওয়া হয়েছে") : say(C, "Call ended", "কল শেষ");
  const missed = phase === "declined" || (phase === "ended" && n.call.talkSec < 0.5);
  return (
    <g>
      <defs>
        <linearGradient id={`${C.uid}callbg`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={mix(bg, "#5b4bdb", C.L.style === "toon" || C.L.style === "flat" ? 0.35 : 0)} />
          <stop offset="1" stopColor={bg} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={w} height={h} fill={C.L.style === "stick" || C.L.style === "ink" ? bg : `url(#${C.uid}callbg)`} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light />
      <Txt x={w / 2} y={300} size={38} fill={C.T.sub} anchor="middle">{top}</Txt>
      {phase === "ringing" ? <Pulse x={w / 2} y={640} r={190} sec={n.sec} color={pf(C, C.T.accent, true)} /> : null}
      <Avatar C={C} x={w / 2} y={640} r={190} person={who} />
      <Txt x={w / 2} y={940} size={76} fill={ink} weight={700} anchor="middle">{fit(who.name, w - 120, 76)}</Txt>
      <Txt x={w / 2} y={1010} size={36} fill={C.T.sub} anchor="middle">{fictionalPhone(s.seed, C.lang, `call.${who.id}`)}</Txt>
      {missed ? <Txt x={w / 2} y={1090} size={34} fill={pf(C, "#e0393e", true)} anchor="middle" weight={700}>{say(C, "Missed call", "মিসড কল")} · {dg(C, String(1 + Math.floor(rand(s.seed, "missed") * 26)))}</Txt> : null}
      {phase === "ringing" ? (
        <g>
          <CallButton C={C} x={w * 0.26} y={h - 330} r={96} kind="decline" label={say(C, "Decline", "কেটে দিন")} />
          <CallButton C={C} x={w * 0.74} y={h - 330} r={96} kind="accept" label={say(C, "Accept", "ধরুন")} wiggle={Math.sin(age * 18) * 12 * (Math.floor(age * 1.2) % 2 === 0 ? 1 : 0)} />
          <Txt x={w / 2} y={h - 120} size={30} fill={C.T.sub} anchor="middle" opacity={0.5 + 0.5 * Math.sin(n.sec * 4)}>{say(C, "swipe up to reply with a message", "মেসেজে উত্তর দিতে উপরে টানুন")}</Txt>
        </g>
      ) : phase === "connected" ? (
        <g>
          <CallButton C={C} x={w * 0.22} y={h - 560} r={84} kind="mute" label={say(C, "Mute", "মিউট")} />
          <CallButton C={C} x={w * 0.5} y={h - 560} r={84} kind="speaker" label={say(C, "Speaker", "স্পিকার")} />
          <CallButton C={C} x={w * 0.78} y={h - 560} r={84} kind="video" label={say(C, "Video", "ভিডিও")} />
          <CallButton C={C} x={w / 2} y={h - 250} r={100} kind="end" />
        </g>
      ) : (
        <CallButton C={C} x={w / 2} y={h - 280} r={96} kind="end" />
      )}
    </g>
  );
};

// ───────────── video call ─────────────
const FEMALE_NAMES = new Set(["mom", "mum", "mother", "ma", "ammu", "amma", "sister", "apu", "aunt", "auntie", "grandma", "granny", "nani", "dadi", "khala", "phupu", "chachi", "mami", "মা", "আম্মু", "আম্মা", "মামণি", "আপু", "আপা", "বোন", "দিদি", "খালা", "খালাম্মা", "ফুপু", "চাচী", "চাচি", "মামী", "মামি", "নানী", "নানি", "দাদী", "দাদি", "ভাবি", "ভাবী"]);
const MALE_NAMES = new Set(["dad", "father", "papa", "abbu", "abba", "brother", "bhai", "uncle", "grandpa", "nana", "dada", "chacha", "mama", "বাবা", "আব্বু", "আব্বা", "ভাই", "ভাইয়া", "দাদা", "নানা", "চাচা", "মামা", "খালু", "ফুপা", "দুলাভাই"]);
/** a kinship name says who is on the call (মা, আম্মু, আপু … a woman; বাবা, ভাই, চাচা … a man); else unknown */
export function femaleByName(name: string | undefined): boolean | undefined {
  for (const w of (name ?? "").toLowerCase().split(/[\s,.!?।()]+/).filter(Boolean)) {
    if (FEMALE_NAMES.has(w)) return true;
    if (MALE_NAMES.has(w)) return false;
  }
  return undefined;
}

export const VideoCallKit: React.FC<KitProps> = ({ C, s, n, w, h, frame, remote }) => {
  const who = personOf(s, n.call.who) ?? themOf(s);
  const ringing = n.call.phase === "ringing";
  const ended = n.call.phase === "ended" || n.call.phase === "declined";
  const talk = !ended && !n.frozen ? n.sec : 0;
  const remoteSeed = rand(s.seed, `vc.${who.id}`) * 1000;
  return (
    <g>
      {remote && !ringing ? (
        // the far end's camera: the stage's picture (1080 x 1920, the phone's own shape), scaled to fill the screen
        <foreignObject x={0} y={0} width={w} height={h}>
          <div style={{ position: "relative", width: 1080, height: 1920, transform: `scale(${Math.max(w / 1080, h / 1920)})`, transformOrigin: "0 0", overflow: "hidden" }}>{remote}</div>
        </foreignObject>
      ) : (
        <>
          <RoomBack C={C} x={0} y={0} w={w} h={h} seed={remoteSeed} />
          <Portrait C={C} x={w / 2} y={h * 0.6} s={h * 0.27} seed={remoteSeed} talk={ringing ? 0 : talk} female={femaleByName(who.name)} />
        </>
      )}
      {n.frozen ? (
        <g>
          <Static x={0} y={0} w={w} h={h} frame={Math.floor(frame / 4)} cell={60} opacity={0.35} />
          <rect x={w / 2 - 260} y={h * 0.44} width={520} height={90} rx={45} fill="#000" opacity={0.6} />
          <Txt x={w / 2} y={h * 0.44 + 58} size={36} fill="#ffffff" anchor="middle" weight={700}>{say(C, "Poor connection…", "দুর্বল সংযোগ…")}</Txt>
        </g>
      ) : null}
      {ended ? <rect x={0} y={0} width={w} height={h} fill="#000" opacity={0.55} /> : null}
      <rect x={0} y={0} width={w} height={300} fill="#000" opacity={0.25} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light />
      <Txt x={50} y={170} size={46} fill="#ffffff" weight={700}>{fit(who.name, w - 420, 46)}</Txt>
      <Txt x={50} y={222} size={32} fill="#ffffff" opacity={0.85}>{ringing ? say(C, "Ringing…", "রিং হচ্ছে…") : ended ? say(C, "Call ended", "কল শেষ") : dg(C, timerText(n.call.phase === "connected" ? n.call.talkSec : n.sec))}</Txt>
      {/* the self tile */}
      <g>
        <rect x={w - 330} y={120} width={290} height={440} rx={28} fill={pf(C, "#cfd8e3")} stroke="#ffffff" strokeWidth={6} />
        <g clipPath={`url(#${C.uid}self)`}>
          <defs><clipPath id={`${C.uid}self`}><rect x={w - 330} y={120} width={290} height={440} rx={28} /></clipPath></defs>
          <RoomBack C={C} x={w - 330} y={120} w={290} h={440} seed={s.seed + 7} />
          <Portrait C={C} x={w - 185} y={460} s={150} seed={s.seed + 3} look="down" />
        </g>
      </g>
      <rect x={0} y={h - 300} width={w} height={300} fill="#000" opacity={0.35} />
      <CallButton C={C} x={w * 0.18} y={h - 160} r={70} kind="flip" />
      <CallButton C={C} x={w * 0.39} y={h - 160} r={70} kind="video" />
      <CallButton C={C} x={w * 0.6} y={h - 160} r={70} kind="mute" />
      <CallButton C={C} x={w * 0.82} y={h - 160} r={76} kind="end" />
    </g>
  );
};

// ───────────── lock screen: notifications ─────────────
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DAYS_BN = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const MONTHS_EN = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MONTHS_BN = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];

export const NotificationsKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const day = Math.floor(rand(s.seed, "day") * 7), month = Math.floor(rand(s.seed, "month") * 12), date = 1 + Math.floor(rand(s.seed, "date") * 28);
  const lastAge = n.notes.length ? n.notes[n.notes.length - 1].age : 9;
  const buzz = lastAge < 0.35 ? Math.sin(lastAge * 90) * 10 * (1 - lastAge / 0.35) : 0;
  const notes = [...n.notes].reverse().slice(0, 6);
  const bg = pf(C, C.T.bg);
  return (
    <g transform={`translate(${buzz} 0)`}>
      <defs>
        <linearGradient id={`${C.uid}lock`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={mix(bg, "#8e5bd0", 0.4)} /><stop offset="1" stopColor={mix(bg, "#e1a23b", 0.25)} />
        </linearGradient>
      </defs>
      <rect x={-20} y={0} width={w + 40} height={h} fill={C.L.style === "stick" || C.L.style === "ink" ? bg : `url(#${C.uid}lock)`} />
      <StatusBar C={C} w={w} clock="" battery={s.battery} signal={s.signal} light />
      <Glyph name="lock" x={w / 2} y={150} s={50} color={lightInk(C)} fill />
      <Txt x={w / 2} y={260} size={40} fill={lightInk(C)} anchor="middle">{C.lang === "bn" ? `${DAYS_BN[day]}, ${dg(C, date)} ${MONTHS_BN[month]}` : `${DAYS_EN[day]}, ${date} ${MONTHS_EN[month]}`}</Txt>
      <Txt x={w / 2} y={470} size={220} fill={lightInk(C)} weight={600} anchor="middle" font={C.L.display}>{dg(C, clockAt(s.clock, n.sec))}</Txt>
      {notes.map((x, i) => {
        const y = 600 + i * 230 + (i === 0 ? 0 : 0);
        const who = personOf(s, x.who);
        return (
          <g key={`${notes.length - i}`} opacity={i > 3 ? 0.6 : 1}>
            <NoteBanner C={C} x={36} y={y} w={w - 72} app={say(C, C.T.app || "Alap", C.T.appBn || "আলাপ")} title={who?.name ?? x.who ?? say(C, "Message", "বার্তা")} text={x.text} age={x.age} slide={i === 0} when={x.age > 60 ? dg(C, `${Math.floor(x.age / 60)}m`) : undefined} />
            {x.count && x.count > 1 ? <Badge C={C} x={128} y={y + 30} n={x.count} r={20} /> : null}
          </g>
        );
      })}
      <rect x={w / 2 - 140} y={h - 40} width={280} height={10} rx={5} fill="#ffffff" opacity={0.8} />
    </g>
  );
};

// ───────────── social feed post ─────────────
export const FeedPostKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const poster = themOf(s);
  const bg = pf(C, C.T.bg);
  const card = pf(C, C.T.dark ? "#1c1f29" : "#ffffff");
  const ink = textOn(C.L, card);
  const sub = C.T.sub;
  const text = s.rows[0] ?? s.title ?? "";
  const lines = wrapPx(text, w - 100, 38, 4);
  const scrollPx = n.scroll * 160;
  const likes = n.counters.likes ?? Math.floor(rand(s.seed, "likes") * 900 + 40);
  const comments = n.counters.comments ?? n.comments.length + Math.floor(rand(s.seed, "cm") * 60);
  const shares = n.counters.shares ?? Math.floor(rand(s.seed, "sh") * 30);
  const cardTop = 220 - scrollPx;
  const picY = cardTop + 170 + lines.length * 50;
  const picH = 680;
  const actY = picY + picH + 120;
  const liked = (n.counterAge.likes ?? 99) < 99 || n.taps.some((t) => /like|লাইক/i.test(t.target));
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={bg} />
      <rect x={0} y={cardTop} width={w} height={h} fill={card} />
      <Avatar C={C} x={90} y={cardTop + 80} r={52} person={poster} />
      <Txt x={164} y={cardTop + 72} size={36} fill={ink} weight={700}>{fit(poster.name, w - 300, 36)}</Txt>
      <Txt x={164} y={cardTop + 116} size={27} fill={sub}>{dg(C, `${1 + Math.floor(rand(s.seed, "hrs") * 9)}`)}{say(C, "h", " ঘণ্টা")} · {poster.handle}</Txt>
      <Glyph name="dots" x={w - 60} y={cardTop + 80} s={40} color={sub} />
      {lines.map((l, i) => <Txt key={i} x={50} y={cardTop + 200 + i * 50} size={38} fill={ink}>{l}</Txt>)}
      <Picture C={C} x={0} y={picY} w={w} h={picH} seed={s.seed} sec={n.sec} />
      {/* counters row */}
      <g>
        <circle cx={62} cy={picY + picH + 50} r={22} fill={pf(C, "#e0393e", true)} />
        <Glyph name="heart" x={62} y={picY + picH + 51} s={24} color="#ffffff" fill />
        <Txt x={98} y={picY + picH + 62} size={30} fill={sub}>{dg(C, compact(likes))}</Txt>
        <Txt x={w - 40} y={picY + picH + 62} size={30} fill={sub} anchor="end">{dg(C, compact(comments))} {say(C, "comments", "মন্তব্য")} · {dg(C, compact(shares))} {say(C, "shares", "শেয়ার")}</Txt>
      </g>
      <path d={`M30 ${actY - 30} H${w - 30}`} stroke={mix(card, "#000000", 0.12)} strokeWidth={2} />
      <Counter C={C} x={130} y={actY + 20} glyph="heart" value={say(C, "Like", "লাইক")} color={liked ? pf(C, "#e0393e", true) : sub} on={liked} age={n.counterAge.likes} size={44} />
      <Counter C={C} x={w / 2 - 80} y={actY + 20} glyph="comment" value={say(C, "Comment", "মন্তব্য")} color={sub} size={44} />
      <Counter C={C} x={w - 250} y={actY + 20} glyph="share" value={say(C, "Share", "শেয়ার")} color={sub} size={44} />
      <path d={`M30 ${actY + 70} H${w - 30}`} stroke={mix(card, "#000000", 0.12)} strokeWidth={2} />
      {n.comments.slice(-4).map((c, i) => {
        const who = personOf(s, c.who) ?? { id: c.who, name: c.who || say(C, "Someone", "কেউ একজন"), color: "#4aa3a8" };
        const cl = wrapPx(c.text, w - 260, 33, 3);
        const y = actY + 110 + i * 190;
        const bw = Math.min(w - 190, Math.max(...cl.map((l) => textWidth(l, 33))) + 60, w);
        return (
          <g key={i} opacity={clamp(c.age / 0.25)} transform={`translate(${(1 - clamp(c.age / 0.3)) * 60} 0)`}>
            <Avatar C={C} x={80} y={y + 40} r={36} person={who} />
            <rect x={136} y={y} width={Math.max(bw, textWidth(who.name, 29) + 60)} height={70 + cl.length * 42} rx={30} fill={pf(C, C.T.dark ? "#2a2e3b" : "#f0f1f5")} {...ol(C, 0.5)} />
            <Txt x={164} y={y + 42} size={29} fill={ink} weight={700}>{fit(who.name, w - 260, 29)}</Txt>
            {cl.map((l, k) => <Txt key={k} x={164} y={y + 86 + k * 42} size={33} fill={ink}>{l}</Txt>)}
          </g>
        );
      })}
      {/* app bar */}
      <rect x={0} y={0} width={w} height={200} fill={pf(C, C.T.dark ? "#1c1f29" : "#ffffff")} {...ol(C, 0.5)} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light={C.T.dark} />
      <Txt x={40} y={160} size={62} fill={pf(C, C.T.accent, true)} weight={800} font={C.L.display}>{say(C, C.T.app, C.T.appBn)}</Txt>
      <circle cx={w - 170} cy={138} r={40} fill={pf(C, C.T.dark ? "#2a2e3b" : "#f0f1f5")} /><Glyph name="search" x={w - 170} y={138} s={36} color={ink} />
      <circle cx={w - 70} cy={138} r={40} fill={pf(C, C.T.dark ? "#2a2e3b" : "#f0f1f5")} /><Glyph name="bell" x={w - 70} y={138} s={36} color={ink} />
      {n.notes.length ? <Badge C={C} x={w - 42} y={104} n={n.notes.length} r={18} /> : null}
    </g>
  );
};

// ───────────── short-video feed ─────────────
export const ShortFeedKit: React.FC<KitProps> = ({ C, s, n, w, h, frame }) => {
  const maker = themOf(s);
  const live = /live|লাইভ/i.test(s.subtitle);
  const likes = n.counters.likes ?? Math.floor(rand(s.seed, "sl") * 90000 + 1200);
  const comments = n.counters.comments ?? Math.floor(rand(s.seed, "sc") * 2000 + 30);
  const shares = n.counters.shares ?? Math.floor(rand(s.seed, "ss") * 900 + 10);
  const views = n.counters.views ?? Math.floor(rand(s.seed, "sv") * 400 + 20);
  const liked = (n.counterAge.likes ?? 99) < 99;
  const total = 15 + Math.floor(rand(s.seed, "len") * 45);
  const swipe = n.scroll % 1;
  const ink = "#ffffff";
  const cap = s.title || s.rows[0] || "";
  return (
    <g>
      <g transform={`translate(0 ${-swipe * h})`}>
        <Picture C={C} x={0} y={0} w={w} h={h} seed={s.seed + Math.floor(n.scroll)} sec={n.sec} />
        <Portrait C={C} x={w / 2} y={h * 0.62} s={h * 0.2} seed={s.seed + 11} talk={n.sec} />
      </g>
      <defs>
        <linearGradient id={`${C.uid}sfg`} x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.65" /></linearGradient>
      </defs>
      <rect x={0} y={0} width={w} height={h} fill={`url(#${C.uid}sfg)`} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light />
      {live ? (
        <g>
          <LivePill C={C} x={40} y={110} label={say(C, "LIVE", "লাইভ")} sec={n.sec} />
          <rect x={200} y={110} width={180} height={45} rx={14} fill="#000" opacity={0.45} />
          <Glyph name="eye" x={232} y={133} s={28} color="#ffffff" />
          <Txt x={258} y={144} size={30} fill="#ffffff" weight={700}>{dg(C, compact(views))}</Txt>
        </g>
      ) : (
        <g>
          <Txt x={w / 2 - 30} y={150} size={36} fill={ink} opacity={0.7} anchor="end">{say(C, "Nearby", "কাছে")}</Txt>
          <Txt x={w / 2 + 30} y={150} size={38} fill={ink} weight={800}>{say(C, "Trending", "জনপ্রিয়")}</Txt>
          <rect x={w / 2 + 30} y={166} width={textWidth(say(C, "Trending", "জনপ্রিয়"), 38)} height={6} rx={3} fill={ink} />
        </g>
      )}
      {/* the right rail */}
      <Avatar C={C} x={w - 90} y={h * 0.5} r={56} person={maker} />
      <circle cx={w - 90} cy={h * 0.5 + 56} r={20} fill={pf(C, C.T.accent, true)} /><Glyph name="plus" x={w - 90} y={h * 0.5 + 56} s={22} color="#ffffff" w={5} />
      <Counter C={C} x={w - 90} y={h * 0.5 + 190} glyph="heart" value={compact(likes)} color={ink} on={liked} age={n.counterAge.likes} vertical size={76} />
      <Counter C={C} x={w - 90} y={h * 0.5 + 340} glyph="comment" value={compact(comments)} color={ink} age={n.counterAge.comments} vertical size={70} />
      <Counter C={C} x={w - 90} y={h * 0.5 + 480} glyph="bookmark" value={compact(Math.round(shares * 1.7))} color={ink} vertical size={64} />
      <Counter C={C} x={w - 90} y={h * 0.5 + 620} glyph="share" value={compact(shares)} color={ink} age={n.counterAge.shares} vertical size={66} />
      {/* floating hearts after a like */}
      {liked ? Array.from({ length: 6 }, (_, i) => {
        const a = (n.counterAge.likes ?? 0) * 0.9 - i * 0.18;
        if (a < 0 || a > 1.4) return null;
        return <g key={i} opacity={1 - a / 1.4}><Glyph name="heart" x={w - 110 + Math.sin(a * 6 + i) * 40} y={h * 0.5 + 150 - a * 520} s={44 + i * 4} color={pf(C, "#ff3d6e", true)} fill /></g>;
      }) : null}
      {/* live chat floats up from the bottom left */}
      {n.comments.slice(-5).map((c, i, arr) => {
        const who = personOf(s, c.who);
        const y = h - 520 - (arr.length - 1 - i) * 86 - Math.min(1, c.age * 4) * 0;
        return (
          <g key={i} opacity={clamp(c.age / 0.2) * (i < arr.length - 4 ? 0.5 : 1)}>
            <rect x={36} y={y - 46} width={Math.min(w * 0.7, textWidth(`${who?.handle ?? c.who} ${c.text}`, 30) + 50)} height={66} rx={33} fill="#000" opacity={0.35} />
            <Txt x={60} y={y} size={30} fill="#ffd84d" weight={700}>{fit(who?.handle ?? c.who, 260, 30)}</Txt>
            <Txt x={60 + Math.min(260, textWidth(who?.handle ?? c.who, 30) * 1.1) + 20} y={y} size={30} fill="#ffffff">{fit(c.text, w * 0.7 - 320, 30)}</Txt>
          </g>
        );
      })}
      <Txt x={40} y={h - 330} size={40} fill={ink} weight={800}>{maker.handle}</Txt>
      {wrapPx(cap, w - 240, 34, 2).map((l, i) => <Txt key={i} x={40} y={h - 270 + i * 46} size={34} fill={ink}>{l}</Txt>)}
      <Txt x={40} y={h - 150} size={30} fill={ink} opacity={0.9}>♪ {say(C, "original sound", "অরিজিনাল সাউন্ড")} · {fit(maker.name, 360, 30)}</Txt>
      {!live ? <VideoBar C={C} x={0} y={h - 92} w={w} p={((n.sec + (frame % 1)) / total) % 1} total={total} times={false} /> : null}
      <rect x={0} y={h - 84} width={w} height={84} fill="#000" />
      {[0, 1, 2, 3, 4].map((i) => <Glyph key={i} name={(["home", "search", "plus", "comment", "eye"] as const)[i]} x={w * (0.1 + i * 0.2)} y={h - 42} s={44} color="#ffffff" />)}
    </g>
  );
};

// ───────────── mobile money ─────────────
export const MoneyKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const bar = pf(C, C.T.bar, true);
  const barInk = textOn(C.L, bar);
  const ink = C.L.style === "ink" ? C.L.ink : C.T.text;
  const balance = n.counters.balance ?? Math.floor(rand(s.seed, "bal") * 15000 + 300);
  const shown = n.taps.some((t) => /bal|ব্যালেন্স/i.test(t.target)) || n.counterAge.balance !== undefined;
  const sending = s.events.some((e) => e.kind === "type" && e.t <= n.sec) || n.state !== "idle";
  const typeEv = s.events.find((e) => e.kind === "type");
  const amount = (n.draft || n.query || typeEv?.text || "").replace(/[^\d০-৯.,]/g, "") || "500";
  const typedDone = typeEv ? n.sec > typeEv.t + (typeEv.d ?? 1) : true;
  const pinDots = typedDone && typeEv ? Math.min(5, Math.floor((n.sec - typeEv.t - (typeEv.d ?? 1)) / 0.22)) : 0;
  const tiles: [string, string, string][] = [["Send Money", "টাকা পাঠান", "upload"], ["Cash Out", "ক্যাশ আউট", "download"], ["Recharge", "রিচার্জ", "wifi"], ["Pay Bill", "বিল দিন", "check"], ["Add Money", "টাকা যোগ", "star"], ["Savings", "সঞ্চয়", "lock"]];
  const trx = `TX${Math.floor(rand(s.seed, "trx") * 1e8).toString(36).toUpperCase()}`;
  const to = fictionalPhone(s.seed, C.lang, "money.to");
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={pf(C, C.T.bg)} />
      <rect x={0} y={0} width={w} height={520} fill={bar} {...ol(C, 0.5)} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light={barInk === "#ffffff"} />
      <Txt x={50} y={170} size={58} fill={barInk} weight={800} font={C.L.display}>{say(C, C.T.app, C.T.appBn)}</Txt>
      <Avatar C={C} x={w - 90} y={150} r={48} person={personOf(s, "me") ?? { id: "me", name: say(C, "Me", "আমি"), color: "#e1a23b" }} initial />
      <Txt x={50} y={260} size={34} fill={barInk} opacity={0.85}>{fit(themOf(s).name, w - 100, 34)}</Txt>
      {/* the balance chip: tap to reveal */}
      <rect x={50} y={300} width={w * 0.62} height={110} rx={55} fill="#ffffff" opacity={C.L.style === "ink" ? 1 : 0.95} {...ol(C, 0.6)} />
      <circle cx={110} cy={355} r={40} fill={pf(C, C.T.me, true)} /><Txt x={110} y={370} size={44} fill="#ffffff" weight={800} anchor="middle">৳</Txt>
      <Txt x={170} y={372} size={44} fill={ink} weight={700}>{shown ? `৳ ${dg(C, taka(balance))}` : say(C, "Tap for balance", "ব্যালেন্স দেখুন")}</Txt>
      {!sending ? (
        <g>
          {tiles.map(([en, bn, ic], i) => {
            const x = 60 + (i % 3) * ((w - 120) / 3), y = 600 + Math.floor(i / 3) * 290;
            return (
              <g key={i}>
                <Box C={C} x={x + 10} y={y} w={(w - 120) / 3 - 20} h={250} r={30} fill="#ffffff" />
                <g transform={`translate(${x + (w - 120) / 6} ${y + 100})`}><Icon name={ic} size={96} fill={pf(C, C.T.accent, true)} ink={C.L.outline ? C.L.ink : "none"} line={C.L.line} /></g>
                <Txt x={x + (w - 120) / 6} y={y + 210} size={32} fill={ink} weight={600} anchor="middle">{say(C, en, bn)}</Txt>
              </g>
            );
          })}
          <Txt x={60} y={1260} size={36} fill={ink} weight={700}>{say(C, "Recent", "সাম্প্রতিক লেনদেন")}</Txt>
          {(s.rows.length ? s.rows : [say(C, "Received from Ammu", "আম্মুর কাছ থেকে এসেছে"), say(C, "Mobile recharge", "মোবাইল রিচার্জ"), say(C, "Paid: tea stall", "চায়ের দোকানে পেমেন্ট")]).slice(0, 4).map((r, i) => (
            <g key={i}>
              <Box C={C} x={50} y={1300 + i * 140} w={w - 100} h={120} r={24} fill="#ffffff" noShadow />
              <Txt x={90} y={1372 + i * 140} size={32} fill={ink}>{fit(r, w - 420, 32)}</Txt>
              <Txt x={w - 90} y={1372 + i * 140} size={32} fill={i === 0 ? pf(C, "#22a06b") : ink} weight={700} anchor="end">{i === 0 ? "+" : "-"}৳{dg(C, taka(Math.floor(rand(s.seed, `row${i}`) * 3000 + 50)))}</Txt>
            </g>
          ))}
        </g>
      ) : (
        <g>
          <Txt x={60} y={620} size={44} fill={ink} weight={800}>{say(C, "Send Money", "টাকা পাঠান")}</Txt>
          <Box C={C} x={50} y={660} w={w - 100} h={150} r={28} fill="#ffffff" />
          <Txt x={90} y={720} size={28} fill={C.T.sub}>{say(C, "To", "প্রাপক")}</Txt>
          <Txt x={90} y={780} size={42} fill={ink} weight={700}>{to}</Txt>
          <Box C={C} x={50} y={840} w={w - 100} h={200} r={28} fill="#ffffff" />
          <Txt x={90} y={900} size={28} fill={C.T.sub}>{say(C, "Amount", "পরিমাণ")}</Txt>
          <Txt x={90} y={1000} size={90} fill={ink} weight={800}>৳{dg(C, amount)}</Txt>
          <Txt x={60} y={1120} size={32} fill={C.T.sub}>{say(C, "PIN", "পিন")}</Txt>
          {Array.from({ length: 5 }, (_, i) => <circle key={i} cx={240 + i * 90} cy={1108} r={22} fill={i < pinDots ? ink : "none"} stroke={ink} strokeWidth={4} />)}
          <Button C={C} x={60} y={h - 260} w={w - 120} h={130} label={say(C, "Tap and hold to send", "পাঠাতে চেপে ধরুন")} pressed={n.state === "loading" ? Math.min(1, n.stateAge * 2) : 0} />
        </g>
      )}
      {n.state === "loading" ? (
        <g><rect x={0} y={0} width={w} height={h} fill="#000" opacity={0.35} /><Box C={C} x={w / 2 - 260} y={h / 2 - 200} w={520} h={400} r={40} fill="#ffffff" /><Spinner C={C} x={w / 2} y={h / 2 - 40} r={80} sec={n.sec} /><Txt x={w / 2} y={h / 2 + 140} size={38} fill={ink} anchor="middle">{say(C, "Processing…", "প্রক্রিয়া চলছে…")}</Txt></g>
      ) : n.state === "success" || n.state === "error" ? (
        <g opacity={clamp(n.stateAge / 0.2)}>
          <rect x={0} y={0} width={w} height={h} fill={pf(C, n.state === "success" ? "#0f8a7a" : "#b3122e", true)} />
          <g transform={`translate(${w / 2} ${h * 0.36}) scale(${clamp(n.stateAge / 0.3)})`}><Icon name={n.state === "success" ? "check" : "cross"} size={300} fill="#ffffff" ink={C.L.outline ? C.L.ink : "none"} line={C.L.line} mark={pf(C, n.state === "success" ? "#0f8a7a" : "#b3122e", true)} /></g>
          <Txt x={w / 2} y={h * 0.53} size={58} fill="#ffffff" weight={800} anchor="middle">{n.state === "success" ? say(C, "Sent successfully", "সফলভাবে পাঠানো হয়েছে") : say(C, "Insufficient balance", "পর্যাপ্ত ব্যালেন্স নেই")}</Txt>
          {n.state === "success" ? <Txt x={w / 2} y={h * 0.6} size={96} fill="#ffffff" weight={800} anchor="middle">৳{dg(C, amount)}</Txt> : null}
          <Txt x={w / 2} y={h * 0.66} size={34} fill="#ffffff" opacity={0.85} anchor="middle">{n.state === "success" ? `${to} · ${trx}` : say(C, "Try a smaller amount", "কম পরিমাণ চেষ্টা করুন")}</Txt>
        </g>
      ) : null}
    </g>
  );
};

// ───────────── search ─────────────
export const SearchKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const ink = C.L.style === "ink" ? C.L.ink : C.T.text;
  const query = n.query;
  const typeEv = s.events.find((e) => e.kind === "type");
  const typing = !!typeEv && n.sec >= typeEv.t && n.sec <= typeEv.t + (typeEv.d ?? 2) + 0.05;
  const done = typeEv ? n.sec > typeEv.t + (typeEv.d ?? 2) + 0.4 : true;
  const rows = s.rows.length ? s.rows : [`${s.title} – ${say(C, "a full guide", "পূর্ণ গাইড")}`, `${say(C, "10 easy ways:", "১০টি সহজ উপায়:")} ${s.title}`, `${s.title}? ${say(C, "People also ask", "মানুষ আরও জিজ্ঞেস করে")}`];
  const loading = n.state === "loading";
  const caret = Math.floor(n.sec * 2.2) % 2 === 0;
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={pf(C, C.T.bg)} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light={false} />
      <Txt x={w / 2} y={done ? 190 : 420} size={done ? 70 : 120} fill={pf(C, C.T.accent, true)} weight={800} anchor="middle" font={C.L.display}>{say(C, C.T.app, C.T.appBn)}</Txt>
      <g transform={`translate(0 ${done ? 0 : 300})`}>
        <Box C={C} x={40} y={230} w={w - 80} h={120} r={60} fill="#ffffff" />
        <Glyph name="search" x={110} y={290} s={44} color={C.T.sub} />
        <Txt x={160} y={305} size={40} fill={query ? ink : C.T.sub}>{query ? fit(query, w - 300, 40) : say(C, "Search", "খুঁজুন")}</Txt>
        {typing && caret ? <rect x={164 + Math.min(w - 300, textWidth(query, 40))} y={262} width={3.5} height={52} fill={pf(C, C.T.accent, true)} /> : null}
        <Glyph name="mic" x={w - 110} y={290} s={44} color={pf(C, C.T.accent, true)} />
        {/* autocomplete while typing: the query plus funny endings from the rows */}
        {typing && query ? (
          <g>
            <Box C={C} x={40} y={370} w={w - 80} h={rows.length * 100 + 30} r={30} fill="#ffffff" />
            {rows.slice(0, 5).map((r, i) => (
              <g key={i}>
                <Glyph name="search" x={100} y={430 + i * 100} s={30} color={C.T.sub} />
                <Txt x={140} y={442 + i * 100} size={36} fill={ink}>{fit(r, w - 260, 36)}</Txt>
              </g>
            ))}
          </g>
        ) : null}
      </g>
      {loading ? <Spinner C={C} x={w / 2} y={520} r={60} sec={n.sec} /> : null}
      {done && !loading ? (
        <g>
          <Txt x={60} y={420} size={28} fill={C.T.sub}>{say(C, "About", "প্রায়")} {dg(C, compact(Math.floor(rand(s.seed, "res") * 9e6 + 1e5)))} {say(C, "results", "ফলাফল")} ({dg(C, (0.2 + rand(s.seed, "t") * 0.6).toFixed(2))} {say(C, "s", "সেকেন্ড")})</Txt>
          {rows.slice(0, 5).map((r, i) => {
            const y = 470 + i * 270 - n.scroll * 270;
            if (y < 380) return null;
            const site = fictionalSite(s.seed, "", `r${i}`);
            const tl = wrapPx(r, w - 120, 44, 2);
            return (
              <g key={i} opacity={clamp((n.sec - (typeEv ? typeEv.t + (typeEv.d ?? 2) + 0.4 : 0) - i * 0.12) / 0.2)}>
                <circle cx={80} cy={y + 30} r={22} fill={pf(C, ["#e1a23b", "#3d8bd9", "#2f9e7a", "#d2577a", "#8e5bd0"][i % 5])} />
                <Txt x={120} y={y + 40} size={28} fill={C.T.sub}>{site}</Txt>
                {tl.map((l, k) => <Txt key={k} x={60} y={y + 100 + k * 52} size={44} fill={pf(C, C.T.accent, true)} weight={600}>{l}</Txt>)}
                <Txt x={60} y={y + 110 + tl.length * 52} size={30} fill={C.T.sub}>{fit(say(C, "A made-up page about this. Read more…", "এ নিয়ে একটি পাতা। আরও পড়ুন…"), w - 120, 30)}</Txt>
              </g>
            );
          })}
        </g>
      ) : null}
      {n.taps.map((t, i) => <Ripple key={i} x={w / 2} y={600} age={t.age} color={pf(C, C.T.accent, true)} />)}
    </g>
  );
};

// ───────────── email ─────────────
export const EmailKit: React.FC<KitProps> = ({ C, s, n, w, h }) => {
  const ink = C.L.style === "ink" ? C.L.ink : C.T.text;
  const bar = pf(C, C.T.bar, true);
  const barInk = textOn(C.L, bar);
  const incoming = s.events.filter((e) => (e.kind === "receive" || e.kind === "notify") && e.t <= n.sec);
  const rowsIn = s.rows.length ? s.rows : [
    say(C, "Rumo Weekly | Your weekly tips", "রুমো সাপ্তাহিক | এই সপ্তাহের টিপস"), say(C, "Kalin Tutors | Class moved to Sunday", "কালিন কোচিং | ক্লাস রবিবারে সরানো হয়েছে"),
    say(C, "Apu | Photos from the wedding 📷", "আপু | বিয়ের ছবিগুলো 📷"), say(C, "Zora Books | Your order is on the way", "জোরা বুকস | আপনার অর্ডার পথে"),
    say(C, "Library | Return the book by Friday", "লাইব্রেরি | শুক্রবারের মধ্যে বই ফেরত দিন"), say(C, "Nesi Travels | Bus ticket confirmed", "নেসি ট্রাভেলস | বাসের টিকিট নিশ্চিত"),
  ];
  const list = [
    ...incoming.map((e) => ({ from: personOf(s, e.who)?.name ?? e.who ?? say(C, "HR Team", "এইচআর টিম"), subject: e.text ?? "", unread: true, age: n.sec - e.t })),
    ...rowsIn.map((r) => { const [a, b] = r.split(/\s*[|]\s*/); return { from: b ? a : say(C, "Someone", "কেউ"), subject: b ?? a, unread: false, age: 99 }; }),
  ];
  const open = n.taps.length > 0 && incoming.length > 0;
  const mail = incoming[incoming.length - 1];
  return (
    <g>
      <rect x={0} y={0} width={w} height={h} fill={pf(C, C.T.bg)} />
      <rect x={0} y={0} width={w} height={220} fill={bar} {...ol(C, 0.5)} />
      <StatusBar C={C} w={w} clock={clockAt(s.clock, n.sec)} battery={s.battery} signal={s.signal} light={barInk === "#ffffff"} />
      {open && mail ? (
        <g opacity={clamp(n.taps[n.taps.length - 1].age / 0.2)}>
          <Glyph name="back" x={50} y={160} s={44} color={barInk} />
          <Txt x={110} y={176} size={44} fill={barInk} weight={700}>{say(C, C.T.app, C.T.appBn)}</Txt>
          <rect x={0} y={220} width={w} height={h - 220} fill={pf(C, C.T.bg)} />
          {wrapPx(mail.text ?? "", w - 100, 56, 3).map((l, i) => <Txt key={i} x={50} y={320 + i * 70} size={56} fill={ink} weight={800}>{l}</Txt>)}
          <Avatar C={C} x={100} y={560} r={50} person={personOf(s, mail.who) ?? { id: "x", name: mail.who ?? "H", color: "#c2510c" }} initial />
          <Txt x={170} y={550} size={36} fill={ink} weight={700}>{fit(personOf(s, mail.who)?.name ?? mail.who ?? say(C, "HR Team", "এইচআর টিম"), w - 300, 36)}</Txt>
          <Txt x={170} y={596} size={28} fill={C.T.sub}>{fictionalEmail(s.seed, `from.${mail.who ?? ""}`)}</Txt>
          {wrapPx(s.subtitle || say(C, "Dear candidate, we are happy to tell you about the result. Please see the letter attached.", "প্রিয় প্রার্থী, ফলাফল জানাতে পেরে আমরা আনন্দিত। সংযুক্ত চিঠিটি দেখুন।"), w - 100, 38, 8).map((l, i) => <Txt key={i} x={50} y={700 + i * 56} size={38} fill={ink}>{l}</Txt>)}
          <Box C={C} x={50} y={1200} w={520} h={110} r={24} fill="#ffffff" />
          <Glyph name="attach" x={110} y={1255} s={44} color={pf(C, C.T.accent, true)} />
          <Txt x={150} y={1268} size={34} fill={ink}>{say(C, "Letter.pdf", "চিঠি.pdf")}</Txt>
        </g>
      ) : (
        <g>
          <Glyph name="menu" x={56} y={160} s={44} color={barInk} />
          <Txt x={120} y={176} size={48} fill={barInk} weight={800} font={C.L.display}>{s.title}</Txt>
          {list.slice(0, 9).map((m, i) => {
            const y = 250 + i * 180;
            const fresh = m.age < 0.5 ? 1 - m.age / 0.5 : 0;
            return (
              <g key={i} transform={`translate(0 ${-fresh * 60})`} opacity={1 - fresh * 0.6}>
                {m.unread && m.age < 2.5 ? <rect x={0} y={y} width={w} height={170} fill={pf(C, C.T.me)} opacity={0.6 * (1 - m.age / 2.5)} /> : null}
                <Avatar C={C} x={90} y={y + 85} r={50} person={{ id: m.from, name: m.from, color: ["#c2510c", "#3d8bd9", "#2f9e7a", "#8e5bd0"][i % 4] }} initial />
                <Txt x={170} y={y + 70} size={36} fill={ink} weight={m.unread ? 800 : 500}>{fit(m.from, w - 360, 36)}</Txt>
                <Txt x={w - 40} y={y + 70} size={26} fill={m.unread ? pf(C, C.T.accent, true) : C.T.sub} anchor="end" weight={m.unread ? 700 : 400}>{dg(C, clockAt(s.clock, Math.max(0, n.sec - m.age)))}</Txt>
                <Txt x={170} y={y + 122} size={32} fill={m.unread ? ink : C.T.sub} weight={m.unread ? 700 : 400}>{fit(m.subject, w - 230, 32)}</Txt>
                <path d={`M170 ${y + 170} H${w}`} stroke={mix(pf(C, C.T.bg), "#000000", 0.08)} strokeWidth={2} />
              </g>
            );
          })}
          <Box C={C} x={w - 300} y={h - 230} w={250} h={120} r={40} fill={pf(C, C.T.me)} />
          <Txt x={w - 175} y={h - 155} size={36} fill={ink} weight={700} anchor="middle">✎ {say(C, "Write", "লিখুন")}</Txt>
        </g>
      )}
      <Banners C={C} s={s} n={{ ...n, notes: n.notes }} w={w} h={h} frame={0} />
    </g>
  );
};
