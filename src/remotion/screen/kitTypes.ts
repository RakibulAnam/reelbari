/**
 * Screen KITS (MASTER §6 item 30, 06 §5): whole made-up apps and devices a story can cut to or hold in a hand: a
 * chat app, a call, a social post, a short-video feed, a news channel with a ticker, a mobile-money app, search
 * results, an email inbox, a game HUD, a CCTV wall, a laptop desktop, an old keypad phone, a lock screen of
 * notifications. Every kit is original (no real app, brand or platform UI is copied): it reads as "a chat app", not
 * as any particular one.
 *
 * A kit is DATA: which kit, who is in it, and a short SCRIPT of timed UI events (06 §7.1: type, send, receive, read,
 * delete, notify, call, scroll, tap, counter, state). The engine animates the events, so a chat story is written as
 * a list of lines, not as pictures. Times are SECONDS from the start of the screen's window (typing speed matters,
 * a 0..1 share would make a long message type faster in a short shot).
 *
 * Everything here is lenient: `readScreenKit` turns anything (a model's JSON, a half-filled object, garbage) into a
 * valid spec and never throws.
 */

export const SCREEN_KITS = [
  "chat", "call", "video_call", "notifications", "feed_post", "short_feed", "news", "money", "search", "email",
  "game_hud", "cctv", "desktop", "keypad",
] as const;
export type ScreenKitId = (typeof SCREEN_KITS)[number];

/**
 * How the screen is shown (06 §5): `full` the screen fills the 9:16 frame; `hand` a phone in the POV person's hand
 * with the world soft behind; `ots` over somebody's shoulder onto the screen; `pip` a small floating card over the
 * scene. (`inscene`, the device as a texture in the set, is drawn by the stage from ScreenKitSurface.)
 */
export const PRESENTATIONS = ["full", "hand", "ots", "pip"] as const;
export type Presentation = (typeof PRESENTATIONS)[number];

export const UI_EVENTS = [
  "type", "send", "receive", "read", "delete", "notify", "call", "answer", "decline", "hangup", "scroll", "tap",
  "counter", "state", "headline", "comment", "freeze",
] as const;
export type UiEventKind = (typeof UI_EVENTS)[number];

export type UiState = "loading" | "success" | "error" | "idle";

/** one timed thing that happens on the screen */
export type UiEvent = {
  /** seconds from the start of the screen window */
  t: number;
  kind: UiEventKind;
  /** a person id (chat sender, caller, commenter); "me" is the phone's owner */
  who?: string;
  /** the words (a message, a notification, a headline, a search query, a comment) */
  text?: string;
  /** counter: which counter ("likes", "views", "comments", "shares", "balance", "score", "hp", "subs") */
  name?: string;
  /** counter: the value it reaches (it rolls there over `d`), notify: a count badge */
  to?: number;
  /** seconds a change takes (counter roll, scroll glide); default by kind */
  d?: number;
  /** state: the state entered */
  state?: UiState;
  /** tap / scroll: what (a button label, "accept", "send", a row index as text) */
  target?: string;
};

export type KitPerson = {
  id: string;
  /** shown name ("Ammu", "রিনা আপু"); generated when missing */
  name: string;
  /** a fictional @handle (handles.ts), generated when missing */
  handle?: string;
  /** avatar colour */
  color?: string;
};

export type ScreenKitSpec = {
  kit: ScreenKitId;
  /** "bn" shows Bangla chrome (labels, digits); the messages keep their own language */
  lang: "bn" | "en";
  /** seeds every made-up detail (names, colours, counts) so a re-render is identical */
  seed: number;
  dark: boolean;
  /** chat or group name, channel name, app title, the search query, an email subject, a game's quest */
  title: string;
  /** a second line (a "last seen", a channel slogan, an amount label) */
  subtitle: string;
  /** who is in it; the first that is not "me" is "them" in a 1:1 */
  people: KitPerson[];
  events: UiEvent[];
  /** the status bar clock "23:47"; generated when missing */
  clock: string;
  /** 0..100 */
  battery: number;
  /** 0..100 share of signal bars */
  signal: number;
  /** a group chat (sender names on bubbles) */
  group: boolean;
  /** the glass cracks at this second (null: never) */
  crack: number | null;
  /** extra rows a kit lists before the script starts (inbox rows, search results, older messages, a feed caption) */
  rows: string[];
  /** the start values of counters (likes, views, balance ...), rolled from by `counter` events */
  counters: Record<string, number>;
};

// ───────────── lenient readers ─────────────
const fin = (v: unknown, d: number) => {
  const n = typeof v === "string" ? parseFloat(v) : v;
  return typeof n === "number" && Number.isFinite(n) ? n : d;
};
const txt = (v: unknown, max = 400): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "").replace(/\s+/g, " ").trim().slice(0, max);
const clampN = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

/** kit words a director or a person may also use */
const KIT_ALIASES: Record<string, ScreenKitId> = {
  messenger: "chat", messages: "chat", message: "chat", sms: "chat", text: "chat", texts: "chat", whatsapp: "chat", group: "chat", group_chat: "chat",
  phone_call: "call", incoming_call: "call", audio_call: "call", ringing: "call", voice_call: "call",
  videocall: "video_call", facetime: "video_call", video: "video_call", online_class: "video_call",
  lock_screen: "notifications", lockscreen: "notifications", notification: "notifications", notification_storm: "notifications",
  social: "feed_post", post: "feed_post", feed: "feed_post", facebook: "feed_post", status: "feed_post",
  reels: "short_feed", reel: "short_feed", shorts: "short_feed", tiktok: "short_feed", short_video: "short_feed", livestream: "short_feed", live: "short_feed",
  tv_news: "news", breaking_news: "news", breaking: "news", ticker: "news", channel: "news",
  payment: "money", mobile_money: "money", banking: "money", bank: "money", wallet: "money", bkash: "money", nagad: "money", send_money: "money",
  google: "search", browser: "search", search_results: "search",
  mail: "email", inbox: "email", gmail: "email",
  game: "game_hud", hud: "game_hud", gaming: "game_hud",
  security: "cctv", cctv_grid: "cctv", camera_grid: "cctv", surveillance: "cctv",
  laptop: "desktop", computer: "desktop", pc: "desktop", windows: "desktop",
  nokia: "keypad", feature_phone: "keypad", old_phone: "keypad", button_phone: "keypad", t9: "keypad",
};

/** a kit name read leniently (unknown words fall back to `d`) */
export function kitOf(raw: unknown, d: ScreenKitId = "chat"): ScreenKitId {
  const s = txt(raw, 40).toLowerCase().replace(/[\s-]+/g, "_");
  if ((SCREEN_KITS as readonly string[]).includes(s)) return s as ScreenKitId;
  return KIT_ALIASES[s] ?? d;
}

const EVENT_ALIASES: Record<string, UiEventKind> = {
  typing: "type", write: "type", sent: "send", message: "send", reply: "receive", received: "receive", incoming: "receive",
  seen: "read", deleted: "delete", unsend: "delete", notification: "notify", ring: "call", calling: "call", accept: "answer", pick_up: "answer",
  reject: "decline", end: "hangup", end_call: "hangup", swipe: "scroll", press: "tap", click: "tap", count: "counter", likes: "counter",
  loading: "state", success: "state", error: "state", ticker: "headline", breaking: "headline", freeze_frame: "freeze", lag: "freeze",
};
function eventKind(raw: unknown): UiEventKind | null {
  const s = txt(raw, 30).toLowerCase().replace(/[\s-]+/g, "_");
  if ((UI_EVENTS as readonly string[]).includes(s)) return s as UiEventKind;
  return EVENT_ALIASES[s] ?? null;
}

/** one event read leniently; null when it has no usable kind */
export function readEvent(raw: unknown): UiEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const kind = eventKind(r.kind ?? r.type ?? r.event);
  if (!kind) return null;
  const ev: UiEvent = { t: clampN(fin(r.t ?? r.at, 0), 0, 600), kind };
  const who = txt(r.who ?? r.from ?? r.by, 40);
  if (who) ev.who = who;
  const text = txt(r.text ?? r.label ?? r.body ?? r.message, 400);
  if (text) ev.text = text;
  const name = txt(r.name ?? r.counter, 24).toLowerCase();
  if (name) ev.name = name;
  if (r.to != null && Number.isFinite(fin(r.to, NaN))) ev.to = fin(r.to, 0);
  if (r.d != null && Number.isFinite(fin(r.d, NaN))) ev.d = clampN(fin(r.d, 1), 0, 30);
  // a raw kind word that was itself a state ("loading", "error") names the state
  const st = txt(r.state ?? (["loading", "success", "error"].includes(txt(r.kind, 20).toLowerCase()) ? r.kind : ""), 12).toLowerCase();
  if (st === "loading" || st === "success" || st === "error" || st === "idle") ev.state = st;
  else if (kind === "state") ev.state = "success";
  const target = txt(r.target ?? r.on, 40);
  if (target) ev.target = target;
  return ev;
}

const PALETTE = ["#e0565b", "#3d8bd9", "#e1a23b", "#2f9e7a", "#8e5bd0", "#d2577a", "#4aa3a8", "#c9733a"];

/**
 * Any object (or nothing) as a valid kit spec. People named in events but not listed are added; events are sorted
 * by time and capped; numbers are held to their ranges. `seed` defaults to a hash of the content, so the same spec
 * always draws the same.
 */
export function readScreenKit(raw: unknown): ScreenKitSpec {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const kit = kitOf(r.kit ?? r.app ?? r.screen, "chat");
  const lang = r.lang === "en" || r.language === "en" ? "en" : "bn";
  const events = (Array.isArray(r.events ?? r.script) ? ((r.events ?? r.script) as unknown[]) : [])
    .slice(0, 60).map(readEvent).filter((e): e is UiEvent => !!e)
    .sort((a, b) => a.t - b.t);
  const peopleRaw = Array.isArray(r.people) ? (r.people as unknown[]) : [];
  const people: KitPerson[] = [];
  const seen = new Set<string>();
  for (const p of peopleRaw.slice(0, 12)) {
    const o = p && typeof p === "object" ? (p as Record<string, unknown>) : typeof p === "string" ? { id: p, name: p } : null;
    if (!o) continue;
    const id = txt(o.id ?? o.name, 40) || `p${people.length + 1}`;
    if (seen.has(id)) continue;
    seen.add(id);
    const person: KitPerson = { id, name: txt(o.name ?? o.id, 40) || id };
    const handle = txt(o.handle, 40);
    if (handle) person.handle = handle;
    if (isHex(o.color)) person.color = o.color;
    people.push(person);
  }
  for (const e of events) {
    if (e.who && e.who !== "me" && !seen.has(e.who)) { seen.add(e.who); people.push({ id: e.who, name: e.who }); }
  }
  people.forEach((p, i) => { if (!p.color) p.color = PALETTE[i % PALETTE.length]; });
  const counters: Record<string, number> = {};
  if (r.counters && typeof r.counters === "object") {
    for (const [k, v] of Object.entries(r.counters as Record<string, unknown>).slice(0, 12)) {
      const n = fin(v, NaN);
      if (Number.isFinite(n)) counters[k.toLowerCase().slice(0, 24)] = n;
    }
  }
  const rows = (Array.isArray(r.rows) ? (r.rows as unknown[]) : []).map((x) => txt(x, 200)).filter(Boolean).slice(0, 12);
  const crackN = fin(r.crack, NaN);
  const seedN = fin(r.seed, NaN);
  const spec: ScreenKitSpec = {
    kit, lang, seed: 0,
    dark: r.dark === true || r.dark === "true",
    title: txt(r.title, 80), subtitle: txt(r.subtitle, 80),
    people, events,
    clock: /^\d{1,2}[:.]\d{2}$/.test(txt(r.clock, 8)) ? txt(r.clock, 8).replace(".", ":") : "",
    battery: clampN(fin(r.battery, 76), 0, 100),
    signal: clampN(fin(r.signal, 100), 0, 100),
    group: r.group === true || r.group === "true" || people.filter((p) => p.id !== "me").length > 1,
    crack: Number.isFinite(crackN) ? clampN(crackN, 0, 600) : null,
    rows, counters,
  };
  spec.seed = Number.isFinite(seedN) ? Math.abs(Math.round(seedN)) % 2147483647 : contentSeed(spec);
  return spec;
}

/** a stable seed from what the spec says (FNV-1a over kit, title and the events' words) */
export function contentSeed(s: Pick<ScreenKitSpec, "kit" | "title" | "events">): number {
  const str = `${s.kit}|${s.title}|${s.events.map((e) => `${e.kind}:${e.who ?? ""}:${e.text ?? ""}`).join("|")}`;
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0) % 2147483647;
}

/** the seconds a script needs to play out (its last event, plus its typing and a beat to read the end) */
export function kitLength(spec: ScreenKitSpec): number {
  const last = spec.events.reduce((m, e) => Math.max(m, e.t + (e.d ?? 0)), 0);
  return Math.max(2, last + 1.5);
}
