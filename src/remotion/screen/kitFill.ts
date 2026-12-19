import { rand } from "../stage/seed";
import { channelName, checkHandle, fictionalBrand, fictionalHandle, fictionalName, scrubNumbers } from "./handles";
import type { KitPerson, ScreenKitSpec } from "./kitTypes";

/** ids a script uses as placeholders, never shown as a name */
const GENERIC_ID = /^(?:them|they|other|someone|person|p\d+|c\d+|[a-z]|npc|user\d*|friend)$/i;

/**
 * Fills what a kit spec left out with made-up, safe details: the clock, the other person, @handles, a channel
 * name, the app's own title. Also the safety pass on what it was given: a shown name or handle that is a real
 * brand, a real person or an authority (checkHandle) is replaced with a fictional one, and a real-looking phone
 * number in any text becomes a fictional 0100-555-01xx number. Pure and deterministic in the spec's seed.
 */
export function fillKit(spec: ScreenKitSpec): ScreenKitSpec {
  const s: ScreenKitSpec = { ...spec, people: spec.people.map((p) => ({ ...p })), events: spec.events.map((e) => ({ ...e })), rows: [...spec.rows], counters: { ...spec.counters } };
  const seed = s.seed;
  if (!s.clock) {
    const mins = 7 * 60 + Math.floor(rand(seed, "clock") * (17 * 60 - 1));
    s.clock = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
  }
  // the other side: a family chat partner is often kin ("Ammu"); a feed or a call gets a full made-up name
  if (!s.people.some((p) => p.id !== "me")) {
    s.people.push({ id: "them", name: fictionalName(seed, s.lang, { kind: s.kit === "chat" || s.kit === "call" ? (rand(seed, "kin") < 0.5 ? "kin" : "person") : "person", salt: "them" }), color: "#3d8bd9" });
  }
  s.people = s.people.map((p, i): KitPerson => {
    const q = { ...p };
    // a placeholder id used as a name ("them", "c1", "npc") gets a made-up name; a real brand or person is swapped
    if (p.id !== "me" && (GENERIC_ID.test(q.name) || !checkHandle(q.name).ok)) q.name = fictionalName(seed, s.lang, { salt: `swap.${i}`, kind: i === 0 && GENERIC_ID.test(q.name) && (s.kit === "chat" || s.kit === "call") && rand(seed, "kin1") < 0.5 ? "kin" : "person" });
    if (!q.handle || !checkHandle(q.handle).ok) q.handle = fictionalHandle(seed, `h.${q.id}`);
    else if (!q.handle.startsWith("@")) q.handle = `@${q.handle}`;
    return q;
  });
  const them = s.people.find((p) => p.id !== "me")!;
  if (s.title && !checkHandle(s.title).ok && (s.kit === "news" || s.kit === "short_feed" || s.kit === "feed_post" || s.kit === "money")) s.title = "";
  if (!s.title) {
    switch (s.kit) {
      case "chat": s.title = s.group ? (s.lang === "bn" ? "পরিবার 🏠" : "Family 🏠") : them.name; break;
      case "call": case "video_call": s.title = them.name; break;
      case "news": s.title = channelName(seed, s.lang); break;
      case "feed_post": case "short_feed": s.title = ""; break;
      case "money": s.title = s.lang === "bn" ? "টাকাঘর" : "TakaGhor"; break;
      case "search": s.title = s.events.find((e) => e.kind === "type")?.text ?? ""; break;
      case "email": s.title = s.lang === "bn" ? "ইনবক্স" : "Inbox"; break;
      case "game_hud": s.title = s.lang === "bn" ? "মিশন: গ্রামে ফেরো" : "Quest: Get home"; break;
      case "cctv": s.title = s.lang === "bn" ? "দোকান" : "Shop"; break;
      case "desktop": s.title = s.lang === "bn" ? "থিসিস_ফাইনাল" : "Thesis_final_FINAL"; break;
      case "keypad": s.title = fictionalBrand(seed, "operator"); break;
      default: s.title = "";
    }
  }
  // any number a model wrote into the words becomes a fictional one
  for (const e of s.events) if (e.text) e.text = scrubNumbers(e.text, seed, s.lang);
  s.rows = s.rows.map((r) => scrubNumbers(r, seed, s.lang));
  return s;
}
