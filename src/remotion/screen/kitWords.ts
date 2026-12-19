import { readScreenKit, type Presentation, type ScreenKitId, type ScreenKitSpec, type UiEvent } from "./kitTypes";
import { typeTime } from "./kitState";

/**
 * A screen kit WRITTEN FROM THE SCRIPT by rule (the Screen Designer's fallback, and what a director's half answer
 * is completed from): which kit the words describe, who is in it, and the lines that are typed, sent, received,
 * rung, posted or broadcast, timed to fit the window. Quoted words become the messages ("she texts: 'where are
 * you?'"), in the script's own language. Never throws; always returns a valid spec.
 */

type Rule = { kit: ScreenKitId; re: RegExp };
/** most specific first: a "video call" is not a "call", a "news ticker" is not a "message"; Bangla কল is a call, never
 *  কলম (a pen), কলা, কলেজ or কলকাতা */
const RULES: Rule[] = [
  { kit: "keypad", re: /\b(?:nokia|keypad|feature phone|button phone|old phone|t9|snake game)\b|বাটন ফোন|পুরনো ফোন|নোকিয়া/i },
  { kit: "video_call", re: /\b(?:video ?call|facetime|online class|zoom call|webcam)\b|ভিডিও কল|অনলাইন ক্লাস/i },
  { kit: "cctv", re: /\b(?:cctv|security cam(?:era)?s?|camera footage|surveillance)\b|সিসিটিভি/i },
  { kit: "news", re: /\b(?:news|breaking|headline|ticker|anchor|channel)\b|খবর|সংবাদ|ব্রেকিং|শিরোনাম/i },
  { kit: "money", re: /\b(?:send(?:s)? money|cash ?out|balance|mobile (?:money|banking)|payment|recharge|transfer(?:s|red)? (?:tk|taka|money))\b|\b(?:sends?|pays?|transfers?) [\d,]+ ?(?:tk|taka)\b|৳|টাকা পাঠা|ব্যালেন্স|রিচার্জ|ক্যাশ আউট/i },
  { kit: "search", re: /\b(?:search(?:es|ed)? (?:for|online)|googles?|types? into the search|search bar|search results)\b|সার্চ|খোঁজে|খুঁজল/i },
  { kit: "email", re: /\b(?:e-?mail|inbox|offer letter|rejection letter)\b|ইমেইল|ইনবক্স/i },
  { kit: "game_hud", re: /\b(?:game|level up|game over|health bar|high score|quest)\b|গেম|লেভেল আপ/i },
  { kit: "short_feed", re: /\b(?:reels?|shorts|short video|goes live|livestream|live stream|scrolls? (?:through )?videos)\b|রিল|লাইভে/i },
  { kit: "feed_post", re: /\b(?:posts?|viral|likes|comments?|status update|feed|shared)\b|পোস্ট|ভাইরাল|লাইক|কমেন্ট/i },
  { kit: "call", re: /\b(?:calls?|calling|ringing|rings|incoming call|missed call|picks? up)\b|কল(?=$|[\s,.!?।]|টা|টি|ের|এ|ে(?!জ))|ফোন করে|ফোন আসে|রিং(?=$|[\s,.!?।]|টোন|টা|ের|এ|ে)/i },
  { kit: "desktop", re: /\b(?:laptop|computer|desktop|folder|error message|blue screen)\b|ল্যাপটপ|কম্পিউটার/i },
  { kit: "notifications", re: /\b(?:notifications?|lock ?screen|buzz(?:es|ing)|phone (?:keeps )?vibrat)\b|নোটিফিকেশন/i },
  { kit: "chat", re: /\b(?:texts?|texting|messages?|chats?|group chat|typing|whatsapp|messenger|sms|replies|dm)\b|মেসেজ|টেক্সট|চ্যাট|লিখে পাঠা|উত্তর দেয়/i },
];

/** the kit a moment of script describes, or null when it describes none */
export function kitForWords(text: string): ScreenKitId | null {
  const t = text ?? "";
  for (const r of RULES) if (r.re.test(t)) return r.kit;
  return null;
}

/** quoted lines in order, with who said them when the words before name a speaker ("Mum: '…'", "he replies '…'") */
export function quotedLines(text: string): { who: "me" | "them" | null; text: string }[] {
  const out: { who: "me" | "them" | null; text: string }[] = [];
  const re = /["“‘']([^"”’']{1,160})["”’']/g;
  let m: RegExpExecArray | null;
  let last = 0;
  while ((m = re.exec(text ?? ""))) {
    // the words between the previous quote and this one say who wrote it
    const rawBefore = text.slice(Math.max(last, m.index - 60), m.index);
    const before = rawBefore.toLowerCase();
    last = m.index + m[0].length;
    const line = m[1].trim();
    if (!line || /^s\b/.test(line)) continue; // an apostrophe, not a quote
    // somebody named (a kinship word or a capitalised name, not a pronoun) texting or saying it is the other side
    const named = /(?:^|[\s,.])(?!(?:He|She|They|I|We|You)\b)([A-Z][a-z]+|[ঀ-৿]+)\s+(?:texts?|messages?|writes?|asks?|says?|replies|sends?)\s*:?\s*$/.test(rawBefore) || KIN.test(rawBefore.slice(-24));
    const me = !named && /\b(?:i|me|my|he|she|they) (?:type|text|send|repl|write|ask|answer)|\b(?:types?|sends?|replies|writes)\b|আমি|লিখি|পাঠাই|উত্তর দিই/.test(before);
    const them = named || /\b(?:receives?|gets?|arrives?|pops? up|reads?|from|says?)\b|আসে|এল|আসল/.test(before);
    out.push({ who: me ? "me" : them ? "them" : null, text: line });
  }
  return out;
}

const NAME_BEFORE = /(?:from|by|texts? from|message from|call from|calling)\s+([A-Z][a-z]+|[ঀ-৿]+)/;
const KIN = /\b(ammu|abbu|amma|abba|mum|mom|dad|apu|bhaiya|khala|mama|nani|dadi|boss|sir)\b|(আম্মু|আব্বু|মা|বাবা|আপু|ভাইয়া|খালা|মামা|নানু|দাদু|বস|স্যার)/i;

export type KitFromWordsOpts = {
  lang?: "bn" | "en";
  /** seconds the screen is on */
  sec?: number;
  seed?: number;
  /** a kit to use when the words name none */
  fallback?: ScreenKitId;
};

/**
 * The kit by rule, from what is SEEN and SAID. `null` when the words describe no screen and no fallback is given.
 * Times: the events spread over `sec` seconds, typing included, ending with a beat to read the last one.
 */
export function kitFromWords(seen: string, said = "", opts: KitFromWordsOpts = {}): ScreenKitSpec | null {
  try {
    const text = `${seen ?? ""} ${said ?? ""}`.trim();
    const kit = kitForWords(seen ?? "") ?? kitForWords(said ?? "") ?? opts.fallback ?? null;
    if (!kit) return null;
    const lang = opts.lang ?? (/[ঀ-৿]/.test(text) ? "bn" : "en");
    const sec = Math.max(2, Math.min(30, opts.sec ?? 5));
    const lines = quotedLines(seen ?? "");
    const kin = KIN.exec(text);
    const named = NAME_BEFORE.exec(seen ?? "");
    const themName = named?.[1] ?? (kin ? cap(kin[1] ?? kin[2]) : "");
    const people = themName ? [{ id: "them", name: themName }] : [];
    const events: UiEvent[] = [];
    const lower = text.toLowerCase();
    const dark = /\bnight|dark|2 ?a\.?m|3 ?a\.?m|midnight\b|রাত/.test(lower);
    const base = { kit, lang, people, dark, seed: opts.seed } as Record<string, unknown>;
    // spread lines over the window: each gets its typing time plus a reading pause
    const spread = (items: { who: "me" | "them" | null; text: string }[], firstWho: "me" | "them") => {
      let t = 0.4;
      items.slice(0, 6).forEach((l, i) => {
        const who = l.who ?? (i % 2 === 0 ? firstWho : firstWho === "me" ? "them" : "me");
        const need = who === "me" ? typeTime(l.text) : 1.1;
        t += need;
        if (t > sec - 0.6) t = Math.min(t, sec - 0.6);
        events.push({ t, kind: who === "me" ? "send" : "receive", who, text: l.text });
        t += 0.9 + Math.min(1.5, l.text.length / 40);
      });
    };
    switch (kit) {
      case "chat": {
        const ls = lines.length ? lines : [{ who: "them" as const, text: lang === "bn" ? "কোথায় তুমি?" : "Where are you?" }];
        spread(ls, /\b(?:i|he|she) (?:type|text|send)|লিখে পাঠা/.test(lower) ? "me" : "them");
        if (/\bseen|read|blue ticks?|সিন\b/.test(lower)) events.push({ t: Math.min(sec - 0.3, (events[events.length - 1]?.t ?? 0) + 0.8), kind: "read" });
        if (/\bdelete|unsend|মুছে/.test(lower)) events.push({ t: Math.min(sec - 0.3, (events[events.length - 1]?.t ?? 0) + 1), kind: "delete", who: events.find((e) => e.kind === "send") ? "me" : "them" });
        base.group = /\bgroup|family chat|পরিবারের গ্রুপ|গ্রুপ/.test(lower);
        break;
      }
      case "call": case "video_call": {
        events.push({ t: 0, kind: "call", who: "them" });
        if (/\bdeclin|reject|cuts? the call|কেটে দেয়/.test(lower)) events.push({ t: Math.min(sec - 0.5, 1.8), kind: "decline" });
        else if (/\b(?:pick|answer|accept)|ধরে|রিসিভ/.test(lower) || kit === "video_call") events.push({ t: Math.min(sec - 1, 1.4), kind: "answer" });
        if (/\bfreez|lag|poor (?:net|connection)|নেট নেই|আটকে/.test(lower)) events.push({ t: Math.min(sec - 1, 2.4), kind: "freeze", d: 1.5 });
        if (/\bhangs? up|ends? the call|কল কেটে/.test(lower)) events.push({ t: sec - 0.6, kind: "hangup" });
        break;
      }
      case "notifications": {
        const ls = lines.length ? lines : [{ who: null, text: lang === "bn" ? "নতুন বার্তা এসেছে" : "New message" }];
        ls.slice(0, 5).forEach((l, i) => events.push({ t: 0.3 + i * Math.min(1.2, (sec - 1) / Math.max(1, ls.length)), kind: "notify", who: "them", text: l.text, to: /99\+|many|অনেক/.test(lower) ? 99 : undefined }));
        break;
      }
      case "feed_post": case "short_feed": {
        base.rows = lines.length ? [lines[0].text] : [];
        const viral = /viral|ভাইরাল|blows up|million/.test(lower);
        events.push({ t: 0.5, kind: "counter", name: "likes", to: viral ? 1_200_000 : 340, d: Math.max(1, sec - 1.5) });
        if (kit === "short_feed" && /\blive|লাইভ/.test(lower)) base.subtitle = "live";
        lines.slice(1, 5).forEach((l, i) => events.push({ t: 1 + i * 0.9, kind: "comment", who: `c${i}`, text: l.text }));
        break;
      }
      case "news": {
        const head = lines[0]?.text ?? (said || seen).slice(0, 90);
        events.push({ t: 0.5, kind: "headline", text: head });
        base.rows = lines.slice(1, 4).map((l) => l.text);
        break;
      }
      case "money": {
        const amount = /(\d[\d,]*)\s*(?:tk|taka|৳|টাকা)|৳\s*(\d[\d,]*)|([০-৯][০-৯,]*)\s*টাকা/i.exec(text);
        const amt = (amount?.[1] ?? amount?.[2] ?? amount?.[3] ?? "500").replace(/,/g, "");
        events.push({ t: 0.4, kind: "type", who: "me", text: amt, d: 0.8 });
        events.push({ t: Math.min(sec - 1.6, 2.6), kind: "state", state: "loading" });
        events.push({ t: Math.min(sec - 0.8, 3.4), kind: "state", state: /insufficient|fail|not enough|নেই|ব্যর্থ/.test(lower) ? "error" : "success" });
        break;
      }
      case "search": {
        const q = lines[0]?.text ?? (seen.match(/search(?:es|ed)? for ([^.,;]+)/i)?.[1] ?? (lang === "bn" ? "কীভাবে শ্বশুরকে খুশি করা যায়" : "how to impress father-in-law"));
        events.push({ t: 0.3, kind: "type", who: "me", text: q, d: typeTime(q) });
        base.rows = lines.slice(1, 6).map((l) => l.text);
        break;
      }
      case "email": {
        const subj = lines[0]?.text ?? (/offer/.test(lower) ? (lang === "bn" ? "অফার লেটার: অভিনন্দন!" : "Offer letter: Congratulations!") : /reject/.test(lower) ? (lang === "bn" ? "আবেদনের ফলাফল" : "About your application") : (lang === "bn" ? "জরুরি" : "Important"));
        events.push({ t: 0.6, kind: "receive", who: lang === "bn" ? "এইচআর টিম" : "HR Team", text: subj });
        events.push({ t: Math.min(sec - 1.2, 2), kind: "tap", target: "open" });
        break;
      }
      case "game_hud": {
        events.push({ t: 0.3, kind: "counter", name: "score", to: 4200, d: Math.max(1, sec - 1.5) });
        if (/game over|dies|loses|হেরে/.test(lower)) events.push({ t: Math.min(0.6, sec - 2), kind: "counter", name: "hp", to: 0, d: 1.4 }, { t: Math.min(sec - 0.9, 2.2), kind: "state", state: "error" });
        else if (/level up|wins|জিতে/.test(lower)) events.push({ t: Math.min(sec - 0.9, 2.2), kind: "state", state: "success" });
        if (lines[0]) events.push({ t: 0.6, kind: "receive", who: "npc", text: lines[0].text });
        break;
      }
      case "cctv": {
        events.push({ t: Math.min(1, sec / 3), kind: "notify", text: "cam 3" });
        if (/static|glitch|goes dark|বন্ধ হয়ে/.test(lower)) events.push({ t: Math.min(sec - 1, 2.5), kind: "freeze", d: sec });
        break;
      }
      case "desktop": {
        if (lines[0]) events.push({ t: 0.3, kind: "type", who: "me", text: lines[0].text });
        else events.push({ t: 0.4, kind: "tap", target: "folder" });
        if (/error|crash|lost|deleted|not found|মুছে গেছে|হারিয়ে/.test(lower)) events.push({ t: Math.min(sec - 1, 2.2), kind: "state", state: "error" });
        else if (/saved|done|submitted|জমা/.test(lower)) events.push({ t: Math.min(sec - 1, 2.6), kind: "state", state: "success" });
        break;
      }
      case "keypad": {
        const ls = lines.length ? lines : [{ who: "them" as const, text: lang === "bn" ? "বাড়ি আসো" : "Come home" }];
        spread(ls.slice(0, 2), "them");
        break;
      }
    }
    return readScreenKit({ ...base, events });
  } catch {
    return opts.fallback ? readScreenKit({ kit: opts.fallback, lang: opts.lang }) : null;
  }
}

function cap(s: string): string {
  return /^[a-z]/.test(s) ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** the presentation the words ask for: "phone in hand", "over her shoulder", "a small window", else full screen */
export function presentationFromWords(text: string): Presentation {
  const t = (text ?? "").toLowerCase();
  if (/over (?:his|her|their|the) shoulder|ots|কাঁধের ওপর দিয়ে/.test(t)) return "ots";
  if (/\bin (?:his|her|their|my) hand|holds? (?:the |a |her |his )?phone|pov|হাতে ফোন/.test(t)) return "hand";
  if (/\bcorner|small window|picture in picture|pip\b/.test(t)) return "pip";
  return "full";
}
