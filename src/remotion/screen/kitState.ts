import { clusterCount, clusterPrefix, hasBangla } from "../text/graphemes";
import type { ScreenKitSpec, UiEvent, UiState } from "./kitTypes";

/**
 * What a screen kit shows at a moment: the script of UI events (kitTypes.ts) played up to `sec`. Closed form (the
 * state at a second depends only on the spec and that second), so any frame renders alone and a still in a sheet
 * is the same picture as that frame of the reel.
 *
 * Typing is the heart of it: "me" types a message into the input bar cluster by cluster (never half a Bangla
 * conjunct) and it jumps into a bubble on `send`; the other side shows typing dots before a `receive`. A `send` with
 * no `type` before it types itself in the seconds before (so a director can write only the sends).
 */

export type MsgStatus = "sending" | "sent" | "delivered" | "read";
export type ShownMessage = {
  who: string;
  mine: boolean;
  text: string;
  /** seconds since it appeared (for its pop-in) */
  age: number;
  status: MsgStatus;
  deleted: boolean;
  /** when it was sent, as a seconds value (the bubble's own timestamp is derived from the clock) */
  t: number;
};
export type ShownNote = { text: string; who?: string; age: number; count?: number };
export type ShownTap = { target: string; age: number };
export type CallPhase = "none" | "ringing" | "connected" | "declined" | "ended";

export type KitNow = {
  sec: number;
  messages: ShownMessage[];
  /** the other side typing (dots) */
  typing: string | null;
  /** what "me" has typed into the input so far (with a caret) */
  draft: string;
  /** keys being pressed now (the keyboard lights the last letter) */
  keyHit: string | null;
  notes: ShownNote[];
  counters: Record<string, number>;
  /** seconds since each counter last changed (for a bump) */
  counterAge: Record<string, number>;
  state: UiState;
  stateAge: number;
  call: { phase: CallPhase; who: string; age: number; talkSec: number };
  /** px-free scroll position: rows scrolled */
  scroll: number;
  taps: ShownTap[];
  headlines: string[];
  headlineAge: number;
  comments: { who: string; text: string; age: number }[];
  frozen: boolean;
  cracked: number;
  /** a search query or a title being typed */
  query: string;
};

/** clusters typed per second: a person thumbs Bangla a little slower than English */
export const typeRate = (text: string) => (hasBangla(text) ? 9 : 13);
/** the seconds a message takes to type, held to a believable range */
export const typeTime = (text: string) => Math.max(0.5, Math.min(3, clusterCount(text) / typeRate(text)));
const TYPING_DOTS = 1.1;

const ease = (u: number) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };

/** The script with the implied typing made explicit: a `send` gets a `type` before it unless one is there already. */
export function withTyping(events: readonly UiEvent[]): UiEvent[] {
  const out: UiEvent[] = [];
  let lastEnd = 0;
  for (let i = 0; i < events.length; i++) {
    const e = events[i];
    if (e.kind === "send" && (e.who ?? "me") === "me" && e.text) {
      const prev = out[out.length - 1];
      const hasType = prev && prev.kind === "type" && (prev.who ?? "me") === "me" && prev.text === e.text;
      if (!hasType) {
        const d = typeTime(e.text);
        const t0 = Math.max(lastEnd, e.t - d);
        if (e.t - t0 > 0.25) out.push({ t: t0, kind: "type", who: "me", text: e.text, d: e.t - t0 });
      }
    }
    out.push(e);
    lastEnd = Math.max(lastEnd, e.t);
  }
  return out;
}

/** The kit's state at `sec` seconds into its window. Never throws: a broken event is skipped. */
export function kitAt(spec: ScreenKitSpec, sec: number): KitNow {
  const now: KitNow = {
    sec, messages: [], typing: null, draft: "", keyHit: null, notes: [], counters: { ...spec.counters }, counterAge: {},
    state: "idle", stateAge: 0, call: { phase: "none", who: "", age: 0, talkSec: 0 }, scroll: 0, taps: [], headlines: [],
    headlineAge: 99, comments: [], frozen: false, cracked: spec.crack != null && sec >= spec.crack ? sec - spec.crack : -1, query: "",
  };
  const evs = withTyping(spec.events);
  // a receive shows typing dots just before it, if the other side is quiet then
  for (const e of evs) {
    if (e.kind === "receive" && sec >= e.t - TYPING_DOTS && sec < e.t && e.t > 0.6) now.typing = e.who ?? (spec.people[0]?.id ?? "them");
  }
  for (const e of evs) {
    if (e.t > sec) break;
    const age = sec - e.t;
    try {
      switch (e.kind) {
        case "type": {
          const text = e.text ?? "";
          const d = e.d ?? typeTime(text);
          const n = clusterCount(text);
          const shown = Math.min(n, Math.floor((age / Math.max(0.05, d)) * n) + 1);
          if (age <= d + 0.05) {
            const pre = clusterPrefix(text, shown);
            if (spec.kit === "search") now.query = pre; else now.draft = pre;
            now.keyHit = pre.slice(-1) || null;
          } else if (spec.kit === "search") now.query = text;
          else now.draft = text; // typed, waiting for its send
          break;
        }
        case "send":
        case "receive": {
          const mine = e.kind === "send" && (e.who ?? "me") === "me";
          now.messages.push({ who: mine ? "me" : e.who ?? spec.people.find((p) => p.id !== "me")?.id ?? "them", mine, text: e.text ?? "", age, status: mine ? (age < 0.35 ? "sending" : age < 1 ? "sent" : "delivered") : "read", deleted: false, t: e.t });
          if (mine) { now.draft = ""; now.keyHit = null; }
          if (!mine && now.typing === (e.who ?? now.typing)) now.typing = null;
          break;
        }
        case "read":
          for (const m of now.messages) if (m.mine) m.status = "read";
          break;
        case "delete": {
          // the last message by `who` (or matching the text) becomes a tombstone
          const by = e.who ?? "me";
          for (let i = now.messages.length - 1; i >= 0; i--) {
            const m = now.messages[i];
            if ((e.text && m.text === e.text) || (!e.text && m.who === by)) { m.deleted = true; break; }
          }
          break;
        }
        case "notify":
          now.notes.push({ text: e.text ?? "", who: e.who, age, count: e.to });
          break;
        case "call":
          now.call = { phase: "ringing", who: e.who ?? spec.people.find((p) => p.id !== "me")?.id ?? "", age, talkSec: 0 };
          break;
        case "answer":
          now.call = { ...now.call, phase: "connected", age, talkSec: age };
          break;
        case "decline":
          now.call = { ...now.call, phase: "declined", age };
          break;
        case "hangup":
          now.call = { ...now.call, phase: "ended", age, talkSec: now.call.phase === "connected" ? now.call.talkSec : 0 };
          break;
        case "scroll": {
          const to = Number.isFinite(e.to) ? e.to! : now.scroll + 3;
          const d = e.d ?? 0.6;
          now.scroll = now.scroll + (to - now.scroll) * ease(age / d);
          break;
        }
        case "tap":
          now.taps.push({ target: e.target ?? e.text ?? "", age });
          break;
        case "counter": {
          const name = e.name ?? "likes";
          const from = now.counters[name] ?? 0;
          const to = Number.isFinite(e.to) ? e.to! : from + 1;
          const d = e.d ?? 1.2;
          now.counters[name] = Math.round(from + (to - from) * ease(age / Math.max(0.05, d)));
          now.counterAge[name] = age;
          break;
        }
        case "state":
          now.state = e.state ?? "success";
          now.stateAge = age;
          break;
        case "headline":
          if (e.text) { now.headlines.push(e.text); now.headlineAge = age; }
          break;
        case "comment":
          now.comments.push({ who: e.who ?? "", text: e.text ?? "", age });
          break;
        case "freeze": {
          const d = e.d ?? 1;
          now.frozen = age < d;
          break;
        }
      }
    } catch {
      // a broken event is skipped; the screen keeps the rest
    }
  }
  if (now.call.phase === "connected") now.call.talkSec = now.call.age;
  return now;
}

/** "23:47" plus `sec` seconds (whole minutes only change when the script crosses one) */
export function clockAt(clock: string, sec: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(clock);
  if (!m) return clock;
  const total = (Number(m[1]) * 60 + Number(m[2]) + Math.floor(sec / 60)) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** "0:07" style call or video timer */
export function timerText(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** compact counts: 1.2K, 3.4M (Latin digits; callers localise) */
export function compact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e6) return `${(n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(a >= 1e4 ? 0 : 1).replace(/\.0$/, "")}K`;
  return String(Math.round(n));
}

/** money with thousands commas in the South Asian way (1,25,000) */
export function taka(n: number): string {
  const s = String(Math.round(Math.abs(n)));
  const last3 = s.slice(-3), rest = s.slice(0, -3);
  const body = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ",")},${last3}` : last3;
  return `${n < 0 ? "-" : ""}${body}`;
}
