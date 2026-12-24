import { z } from "zod";
import { SCREEN_DEVICES, SCREEN_ITEMS, ScreenSchema, type Screen, type SceneTimeline } from "@/remotion/schema";
import { arr, ask, num, str, type Caller, type Source } from "./ask";
import { promptFor, STAFF } from "./staff";
import { countryOf, homely, worldOf } from "../world";
import { fillKit } from "@/remotion/screen/kitFill";
import { PRESENTATIONS, readScreenKit, SCREEN_KITS, type Presentation, type ScreenKitSpec } from "@/remotion/screen/kitTypes";
import { kitForWords, kitFromWords, presentationFromWords } from "@/remotion/screen/kitWords";

/**
 * The Screen Designer: what is ON a screen when the story cuts to it. A phone's Wi-Fi dropping to one bar, an
 * upload bar crawling to 99%, a message arriving, a sign: the meaning of the shot is the screen's content, and the
 * stage cannot show it (a phone in a hand is a thumb-sized prop). Such a scene gets a close-up drawn full frame
 * (src/remotion/screen), timed inside the scene. Asked only when a scene needs one; rules stand in if it fails.
 */

/** a scene that cuts to a screen, a sign or what a device shows */
const SCREEN_WORDS = /\b(?:screen|display|monitor|laptop|notification|progress bar|loading bar|upload(?:ing|ed)? |download(?:ing)? |wi-?fi (?:icon|bars?|signal|dot)|signal bars?|battery|text message|message pops|pop-?up|lock ?screen|home ?screen|smart ?watch|the sign reads|sign that reads|billboard|status bar)\b|স্ক্রিন|পর্দা|নোটিফিকেশন|মেসেজ আস/i;
const CLOSE = /\b(?:close[- ]?up|extreme close|insert|zoom(?:s|ed)? (?:in|on)|we see|on the screen|the screen (?:flashes|shows|reads|says|lights|turns|goes))\b/i;
export const needsScreen = (seen: string) => SCREEN_WORDS.test(seen) && (CLOSE.test(seen) || /\b(?:flashes|reads|shows|pops up|hits \d+ ?%|bars? (?:flicker|vanish|drop))/i.test(seen));

const ItemRaw = z.object({ kind: str(16), label: str(80), value: num, to: num, at: num, change: num, color: str(12), flicker: z.unknown().optional(), shake: z.unknown().optional(), icon: str(24) });
const ScreenRaw = z.object({ scene: num, device: str(12), from: num, to: num, held: z.unknown().optional(), bg: str(12), dark: z.unknown().optional(), flash: z.unknown().optional(), crack: z.unknown().optional(), shake: num, items: arr(ItemRaw, 6) });
const ScreensSchema = z.object({ screens: arr(ScreenRaw, 8) });

const EXAMPLE = { screens: [
  { scene: 1, device: "phone", from: 0, to: 1, held: true, dark: true, bg: "#0b1220", shake: 0.2, items: [{ kind: "wifi", value: 100, to: 0, at: 0, change: 0.7, flicker: true, color: "#e2e8f0" }] },
  { scene: 3, device: "phone", from: 0, to: 0.5, held: true, dark: true, bg: "#0b1220", flash: { at: 0.35, color: "#22c55e" }, items: [{ kind: "progress", value: 97, to: 100, at: 0, change: 0.3 }, { kind: "title", label: "Upload complete", at: 0.35 }, { kind: "icon" as const, icon: "check", at: 0.4 }] },
] };

function system(): string {
  return `${STAFF.screens.opening}
Some scenes of the script cut to a SCREEN (a phone, a laptop, a monitor, a TV, a watch) or a SIGN. You decide exactly what it shows and when, so the viewer understands the moment from the screen alone. The engine draws it full frame, in the reel's art style.
You do NOT decide: the story, the people's acting, the camera on the people, sounds.
For each scene you are given, return one screen:
- device: ${SCREEN_DEVICES.join(" | ")}. held: true when a hand holds it. dark: true when the room is dark and the screen is the light.
- from, to: the part of the scene (0..1) the close-up fills. The whole scene is 0..1. If the shot cuts back to the people ("cut back to", "then he…"), end the close-up there (for example to: 0.45).
- items (at most 6), drawn in this order: kind is one of ${SCREEN_ITEMS.join(" | ")}.
  wifi / signal: value = share of bars (100 all, 67 two of three, 34 one bar, 0 only the dot); to = where it ends; flicker: true for a dying signal.
  battery / progress: value and to in percent. at = when it appears, change = when it has reached "to" (0..1 of the close-up).
  title / text / button / notification / message: label = the exact words shown (keep the script's own words and language). icon: check, cross, warning, upload, download, bell, heart, lock, play, mail, star, fire, camera, wifi.
  color: a hex colour when the script names one (red dot, green flash). shake: true when it wobbles.
- flash: {at, color} when the whole screen flashes a colour. crack: the time (0..1) the glass cracks WHILE we are still on the close-up, or null (a phone that cracks after the shot cuts back to the people cracks on the stage, not here). shake: 0..1, a nervous hand.
Times are 0..1 of the close-up itself. Show the change the script describes (bars vanishing, a bar creeping to 99%), never a still picture.
Example answer: ${JSON.stringify(EXAMPLE)}
Return ONLY JSON: { "screens": [ { "scene", "device", "from", "to", "held", "dark", "bg", "flash", "crack", "shake", "items" } ] }`;
}

const truthy = (v: unknown) => v === true || v === "true" || v === "yes";
const unit = (v: number | undefined, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v > 1 ? v / 100 : v)) : d);
const pct = (v: number | undefined, d: number | null) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(100, v <= 1 && v > 0 ? v * 100 : v)) : d);

/** a model's screen made valid: known kinds only, times inside 0..1, an empty close-up replaced by the rules' one */
export function repairScreen(raw: z.infer<typeof ScreenRaw>, seen: string): Screen | null {
  const items = raw.items.flatMap((it) => {
    const kind = (SCREEN_ITEMS as readonly string[]).includes((it.kind ?? "").toLowerCase()) ? (it.kind!.toLowerCase() as Screen["items"][number]["kind"]) : null;
    if (!kind) return [];
    let value = pct(it.value, kind === "wifi" || kind === "signal" ? 100 : 0) ?? 100;
    const to = pct(it.to, null);
    // a progress bar on screen is seen moving: "hits 99%" creeps up to it, it does not sit there
    if (kind === "progress" && to != null && Math.abs(to - value) < 5) value = Math.max(0, to - 14);
    return [{ kind, label: it.label ?? "", value, to, at: unit(it.at, 0), change: unit(it.change, 0.8), color: it.color ?? null, flicker: truthy(it.flicker), shake: truthy(it.shake), icon: it.icon ?? "" }];
  });
  if (!items.length) return null;
  const flash = raw.flash && typeof raw.flash === "object" ? raw.flash as { at?: unknown; color?: unknown } : null;
  const parsed = ScreenSchema.safeParse({
    device: (raw.device ?? "phone").toLowerCase(), from: unit(raw.from, 0), to: unit(raw.to, 1), held: raw.held === undefined ? true : truthy(raw.held),
    bg: raw.bg ?? "#101828", dark: raw.dark === undefined ? /dark|glow/i.test(seen) : truthy(raw.dark),
    flash: flash ? { at: unit(typeof flash.at === "number" ? flash.at : Number(flash.at), 0.5), color: typeof flash.color === "string" ? flash.color : "#22c55e" } : null,
    crack: typeof raw.crack === "number" ? unit(raw.crack, 0.8) : null, shake: unit(raw.shake, 0), items,
  });
  if (!parsed.success) return null;
  const s = parsed.data;
  if ((s.to ?? 1) - (s.from ?? 0) < 0.2) { s.from = 0; s.to = 1; }
  return s;
}

/** The close-up by rule, from the shot's own words: always something true to the script, never a blank phone. */
export function screenFromWords(seen: string): Screen {
  const t = seen.toLowerCase();
  const device = /\blaptop\b/.test(t) ? "laptop" : /\b(?:monitor|computer)\b/.test(t) && !/\bphone\b/.test(t) ? "monitor" : /\b(?:tv|television)\b/.test(t) ? "tv" : /\bwatch\b/.test(t) ? "watch" : /\b(?:sign|billboard|board)\b/.test(t) && !/\bphone\b/.test(t) ? "sign" : "phone";
  const items: Screen["items"] = [];
  const base = { label: "", value: 100, to: null as number | null, at: 0, change: 0.8, color: null as string | null, flicker: false, shake: false, icon: "" };
  const red = /\bred\b/.test(t) ? "#ef4444" : null;
  const pctMatch = t.match(/(\d{1,3})\s*%/);
  if (/\b(?:progress|upload|download|loading)\b/.test(t) || pctMatch) {
    const end = pctMatch ? Math.min(100, Number(pctMatch[1])) : 100;
    items.push({ ...base, kind: "progress", label: /upload/.test(t) ? "Uploading…" : /download/.test(t) ? "Downloading…" : "", value: Math.max(0, end - 12), to: end, change: 0.75, shake: /wobbl|shak|trembl/.test(t) });
  }
  if (/wi-?fi|signal|\bbars?\b/.test(t)) {
    const lose = /vanish|disappear|drop|fade|lose|lost|one (?:bar|dot)|single|dies|gone/.test(t);
    items.push({ ...base, kind: /signal/.test(t) && !/wi-?fi/.test(t) ? "signal" : "wifi", value: /single|one (?:bar|dot)/.test(t) && !/three|full/.test(t) ? 34 : 100, to: lose ? (/dot|nothing|none/.test(t) ? 0 : 34) : null, change: 0.65, flicker: /flicker|blink|shaky|dying/.test(t), shake: /wobbl|shak|trembl/.test(t), color: red });
  }
  const quoted = seen.match(/["“]([^"”]{2,60})["”]/)?.[1];
  const success = /\bgreen\b|complete|success|done|sent|saved/.test(t);
  if (quoted) items.push({ ...base, kind: "title" as const, label: quoted.replace(/[.!]+$/, ""), at: success ? 0.35 : 0.1 });
  if (success) items.push({ ...base, kind: "icon" as const, icon: "check", at: 0.4 });
  if (/notification|message|pops? up/.test(t) && !quoted) items.push({ ...base, kind: "notification" as const, label: "", icon: "bell", at: 0.2 });
  if (!items.length) items.push({ ...base, kind: "text" as const, label: "" });
  const cutBack = t.search(/\bcut(?:s)? (?:back )?to\b|\bthen (?:he|she|they)\b/);
  return ScreenSchema.parse({
    device, from: 0, to: cutBack > 0 ? 0.5 : 1, held: device === "phone" || device === "watch", dark: /dark|glow/.test(t), bg: "#0f172a",
    flash: success ? { at: 0.35, color: "#22c55e" } : /flash(?:es)? red|error|fail/.test(t) ? { at: 0.4, color: "#ef4444" } : null,
    crack: /crack|shatter/.test(t) && cutBack < 0 ? 0.8 : null, shake: /nervous|shak|trembl|wobbl/.test(t) ? 0.5 : 0.15, items: items.slice(0, 6),
  });
}

/** Screens for the scenes that cut to one (by index), and who designed them. */
export async function designScreens(call: Caller | null, t: SceneTimeline, seen: string[], deadline?: number): Promise<{ screens: Map<number, Screen>; source: Source | "code" }> {
  const want = seen.map((s, i) => ({ i, s })).filter((x) => x.s && needsScreen(x.s));
  if (!want.length) return { screens: new Map(), source: "code" };
  const rules = () => new Map(want.map((w) => [w.i, screenFromWords(w.s)]));
  const user = `The reel's language: ${t.language === "bn" ? "Bangla" : "English"}.\nThe scenes that cut to a screen:\n${want.map((w) => `scene ${w.i + 1} (${(t.scenes[w.i].durationSec ?? 4).toFixed(1)} s): SEEN: ${w.s}${t.scenes[w.i].voiceover ? ` | SAID: "${t.scenes[w.i].voiceover}"` : ""}`).join("\n")}\n\nDesign each screen. Return the JSON now.`;
  const { value, source } = await ask(call, "camera", {
    system: promptFor(system(), t), user, schema: ScreensSchema, label: "screen designer",
    repair: (raw) => {
      const out = rules();
      let mine = 0;
      for (const r of raw.screens) {
        const i = Math.round(r.scene ?? 0) - 1;
        const w = want.find((x) => x.i === i);
        if (!w) continue;
        const s = repairScreen(r, w.s);
        if (s) { out.set(i, s); mine++; }
      }
      return mine ? out : null;
    },
    fallback: rules, maxTokens: STAFF.screens.maxTokens, temperature: STAFF.screens.temperature, timeoutMs: STAFF.screens.timeoutMs, deadline,
  });
  return { screens: value, source };
}

// ───────────── screen KITS (MASTER §6 item 30): whole made-up apps a scene cuts to or holds ─────────────
// New and separate from the close-up above: designScreens is unchanged. The wiring agent decides where a kit is
// stored on a scene; here the Screen Designer only writes kit specs (src/remotion/screen/kitTypes.ts), by AI when a
// caller is given and by rule (kitFromWords) otherwise. Every spec passes fillKit, so names, handles and numbers
// are fictional whatever the model wrote.

/** the words without kinetic-type directions ("text pops on screen", "big bold words"): those are the reel's own type
 * track (src/remotion/kinetic), not a chat app, and must not read as one */
const notType = (s: string) => (s ?? "").replace(/\b(?:(?:the |big |bold |on-?screen )*(?:text|words?|letters?|captions?) (?:pops?|appears?|flies|fly|slams?|bounces?|types? (?:itself )?out)(?: (?:up|in|out))?(?: on (?:the )?screen)?|on-?screen (?:text|words)|big (?:bold )?(?:text|words|letters)|in big letters)\b/gi, " ");

/** a scene whose words describe a screen kit (a chat, a call, a feed, a news channel, a payment …) */
export function needsScreenKit(seen0: string): boolean {
  const seen = notType(seen0);
  return !!seen && kitForWords(seen) != null && /\b(?:screen|phone|laptop|tv|television|app|chat|message|text|call|news|feed|post|search|inbox|e-?mail|cctv|game|nokia|keypad|notification|live|reel)s?\b|ফোন|স্ক্রিন|মেসেজ|কল(?=$|[\s,.!?।]|টা|টি|ের|এ|ে(?!জ))|খবর|পোস্ট|ল্যাপটপ|টিভি/i.test(seen);
}

const KitEventRaw = z.object({ t: num, kind: str(16), who: str(40), text: str(240), name: str(16), to: num, d: num, state: str(10), target: str(40) });
const KitRaw = z.object({
  scene: num, kit: str(16), presentation: str(8), from: num, to: num, title: str(80), subtitle: str(80), dark: z.unknown().optional(),
  group: z.unknown().optional(), people: arr(z.object({ id: str(40), name: str(40) }), 6), rows: z.preprocess((v) => (Array.isArray(v) ? v.slice(0, 8) : []), z.array(z.unknown())),
  events: arr(KitEventRaw, 16),
});
const KitsSchema = z.object({ kits: arr(KitRaw, 8) });

export type ScreenKitPlan = { kit: ScreenKitSpec; presentation: Presentation; from: number; to: number };

const KIT_EXAMPLE = { kits: [
  { scene: 2, kit: "chat", presentation: "hand", from: 0, to: 1, people: [{ id: "ammu", name: "আম্মু" }], events: [{ t: 0.3, kind: "receive", who: "ammu", text: "কোথায় তুমি?" }, { t: 2.2, kind: "send", text: "আসছি আম্মু" }, { t: 2.9, kind: "read" }] },
  { scene: 5, kit: "news", presentation: "full", from: 0, to: 0.6, events: [{ t: 0.5, kind: "headline", text: "গ্রামের ছাগল এখন ইউটিউব তারকা!" }] },
] };

/** the same for an English reel: a model writes in the language it is shown */
const KIT_EXAMPLE_EN = { kits: [
  { scene: 2, kit: "chat", presentation: "hand", from: 0, to: 1, people: [{ id: "landlord", name: "Landlord" }], events: [{ t: 0.3, kind: "receive", who: "landlord", text: "Is that a goat?" }, { t: 2.2, kind: "send", text: "It's a tall dog" }, { t: 2.9, kind: "read" }] },
  { scene: 5, kit: "news", presentation: "full", from: 0, to: 0.6, events: [{ t: 0.5, kind: "headline", text: "Local goat signs a two-year lease" }] },
] };

function kitSystem(lang: "bn" | "en"): string {
  return `${STAFF.screens.opening}
Some scenes of the script SHOW AN APP OR A DEVICE: a chat, a call, a lock screen of notifications, a social post, a short-video feed, a news channel, a mobile-money app, search results, an email, a game, a CCTV wall, a laptop, an old keypad phone. You write what that screen DOES, as data: the engine draws an original made-up app (never a real brand) in the reel's art style.
For each scene you are given, return one kit:
- kit: ${SCREEN_KITS.join(" | ")}.
- presentation: full (the screen fills the frame) | hand (a phone in the hand, the world behind) | ots (over a shoulder) | pip (a small card over the scene).
- from, to: the part of the scene (0..1) the screen is on.
- people: [{ id, name }]: who is in it (${lang === "en" ? "what the phone's owner would call them is good: Mom, Boss, Landlord" : "kinship names are good: আম্মু, আপু, বস"}). NEVER a real person, brand, channel or phone number; the engine makes up handles and numbers.
- events (at most 16), t in SECONDS from when the screen appears, in order:
  type (me typing, text) | send (me, text: typing is added before it) | receive (who, text: typing dots come first) | read | delete (who) | notify (who, text, to: a badge count) | call (who) | answer | decline | hangup | counter (name: likes, views, comments, shares, balance, score, hp; to: the value it rolls to; d: seconds) | state (state: loading | success | error) | headline (text) | comment (who, text) | tap (target) | scroll (to) | freeze (d).
- rows: older lines (earlier messages "me: …", search suggestions, inbox rows "From | Subject", a post's caption, ticker items).
- title: chat or group name, the search query, the quest. dark: true at night.
Keep the script's own words and language for every text. Leave time to read: about 1 s per short line.
Example answer: ${JSON.stringify(lang === "en" ? KIT_EXAMPLE_EN : KIT_EXAMPLE)}
Return ONLY JSON: { "kits": [ { "scene", "kit", "presentation", "from", "to", "people", "events", "rows", "title" } ] }`;
}

const unitOr = (v: number | undefined, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(1, v > 1 ? v / 100 : v)) : d);

const NOBODY = /^(?:them|me2|c\d+|npc\d*|other|person ?\d*|user ?\d*|contact|unknown)?$/i;
/** the kit's filler names are Bangladeshi: elsewhere whoever has no name of their own gets `name` before the filler runs */
const calledBy = (k: ScreenKitSpec, name?: string): ScreenKitSpec => (!name ? k : !k.people.some((p) => p.id !== "me") ? { ...k, people: [...k.people, { id: "them", name, color: "#3d8bd9" }] } : { ...k, people: k.people.map((p) => (p.id !== "me" && NOBODY.test(p.name.trim()) ? { ...p, name } : p)) });

/** a model's kit made valid (unknown kinds dropped, times held, names made fictional); null when nothing usable */
export function repairScreenKit(raw: z.infer<typeof KitRaw>, seen: string, lang: "bn" | "en", sec: number, name?: string): ScreenKitPlan | null {
  const kit = fillKit(calledBy(readScreenKit({ ...raw, lang, kit: raw.kit || kitForWords(seen) || "chat" }), name));
  if (!kit.events.length && !kit.rows.length) return null;
  // a script longer than the window is squeezed into it, keeping its order
  const end = Math.max(...kit.events.map((e) => e.t), 0);
  const room = Math.max(1, sec * (unitOr(raw.to, 1) - unitOr(raw.from, 0)) - 0.8);
  if (end > room) for (const e of kit.events) e.t = (e.t / end) * room;
  const from = unitOr(raw.from, 0), to = unitOr(raw.to, 1);
  const pres = (PRESENTATIONS as readonly string[]).includes((raw.presentation ?? "").toLowerCase()) ? (raw.presentation!.toLowerCase() as Presentation) : presentationFromWords(seen);
  return { kit, presentation: pres, from: to - from < 0.2 ? 0 : from, to: to - from < 0.2 ? 1 : to };
}

/** the kit by rule from the scene's own words (always valid, always fictional) */
export function screenKitByRule(seen: string, said: string, lang: "bn" | "en", sec: number, name?: string): ScreenKitPlan | null {
  const k = kitFromWords(notType(seen), said, { lang, sec });
  return k ? { kit: fillKit(calledBy(k, name)), presentation: presentationFromWords(seen), from: 0, to: 1 } : null;
}

/** Screen kits for the scenes that show an app or device (by index), and who designed them. Never throws. */
export async function designScreenKits(call: Caller | null, t: SceneTimeline, seen: string[], deadline?: number): Promise<{ kits: Map<number, ScreenKitPlan>; source: Source | "code" }> {
  const lang = t.language === "en" ? "en" : "bn";
  // the payment app is drawn with a taka sign and a Bangladeshi name: a story elsewhere shows a plain phone instead
  const world = worldOf(t), taka = homely(world), fits = (k: ScreenKitPlan | null): k is ScreenKitPlan => !!k && (taka || k.kit.kit !== "money");
  // whoever writes or rings without a name of their own: somebody from there, and nobody from the cast
  const cast = (t.characters ?? []).map((c) => c.name).join(" "), names = [...countryOf(world.country).names.f, ...countryOf(world.country).names.m].filter((n) => !cast.includes(n)), name = taka || !names.length ? undefined : names[[...(t.title ?? "")].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % names.length];
  const want = seen.map((s, i) => ({ i, s, sec: t.scenes[i]?.durationSec ?? 4 })).filter((x) => x.s && needsScreenKit(x.s));
  if (!want.length) return { kits: new Map(), source: "code" };
  const rules = () => {
    const m = new Map<number, ScreenKitPlan>();
    for (const w of want) { const k = screenKitByRule(w.s, t.scenes[w.i]?.voiceover ?? "", lang, w.sec, name); if (fits(k)) m.set(w.i, k); }
    return m;
  };
  const user = `The reel's language: ${lang === "bn" ? "Bangla" : "English"}.\nThe scenes that show an app or device:\n${want.map((w) => `scene ${w.i + 1} (${w.sec.toFixed(1)} s): SEEN: ${w.s}${t.scenes[w.i]?.voiceover ? ` | SAID: "${t.scenes[w.i].voiceover}"` : ""}`).join("\n")}\n\nWrite each screen kit. Return the JSON now.`;
  try {
    const { value, source } = await ask(call, "camera", {
      system: promptFor(kitSystem(lang), t), user, schema: KitsSchema, label: "screen kits",
      repair: (raw) => {
        const out = rules();
        let mine = 0;
        for (const r of raw.kits) {
          const i = Math.round(r.scene ?? 0) - 1;
          const w = want.find((x) => x.i === i);
          if (!w) continue;
          const k = repairScreenKit(r, w.s, lang, w.sec, name);
          if (fits(k)) { out.set(i, k); mine++; }
        }
        return mine ? out : null;
      },
      fallback: rules, maxTokens: STAFF.screens.maxTokens, temperature: STAFF.screens.temperature, timeoutMs: STAFF.screens.timeoutMs, deadline,
    });
    return { kits: value, source };
  } catch {
    return { kits: rules(), source: "fallback" };
  }
}
