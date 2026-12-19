/**
 * Sample screen kits for the contact sheet, the reels and the checks: one or more per kit, Bangla first, each
 * with the moment (seconds) a still should show. All names, handles and numbers are made up.
 */
export type KitSample = { label: string; kit: Record<string, unknown>; at: number; presentation?: "full" | "hand" | "ots" | "pip" };

export const KIT_SAMPLES: Record<string, KitSample> = {
  chat_bn: {
    label: "chat · typing (bn)", at: 4.3,
    kit: { kit: "chat", lang: "bn", people: [{ id: "ammu", name: "আম্মু" }], clock: "23:47", events: [
      { t: 0.3, kind: "receive", who: "ammu", text: "কোথায় তুমি? রাত হয়ে গেছে 😟" },
      { t: 2.2, kind: "send", text: "আসছি আম্মু, রিকশা পাচ্ছি না" },
      { t: 2.9, kind: "read" },
      { t: 3.6, kind: "type", text: "দশ মিনিট লাগবে", d: 1.4 },
    ] },
  },
  chat_group_en: {
    label: "group chat · dots (en)", at: 3.2,
    kit: { kit: "chat", lang: "en", group: true, title: "Cousins 🔥", clock: "21:05", people: [{ id: "rina", name: "Rina" }, { id: "babu", name: "Babu" }], events: [
      { t: 0.2, kind: "receive", who: "rina", text: "Who ate the last mishti??" },
      { t: 1.0, kind: "receive", who: "babu", text: "not me 👀" },
      { t: 2.2, kind: "send", text: "I was asleep" },
      { t: 3.6, kind: "receive", who: "rina", text: "the cat then" },
    ] },
  },
  chat_deleted: {
    label: "chat · deleted, dark", at: 3.5, kit: { kit: "chat", lang: "bn", dark: true, clock: "02:13", events: [
      { t: 0.3, kind: "send", text: "তোমাকে একটা কথা বলার ছিল" },
      { t: 1.6, kind: "delete", who: "me" },
      { t: 2.6, kind: "receive", who: "them", text: "কী মুছে দিলে?? 🤨" },
    ] },
  },
  call_ring: { label: "call · ringing", at: 1.2, kit: { kit: "call", lang: "bn", people: [{ id: "boss", name: "বস" }], clock: "07:58", events: [{ t: 0, kind: "call", who: "boss" }] } },
  call_talk: { label: "call · connected", at: 9, kit: { kit: "call", lang: "en", people: [{ id: "mum", name: "Ammu" }], events: [{ t: 0, kind: "call", who: "mum" }, { t: 1.2, kind: "answer" }] } },
  video_freeze: { label: "video call · poor net", at: 3, kit: { kit: "video_call", lang: "bn", people: [{ id: "bhaiya", name: "ভাইয়া (দুবাই)" }], events: [{ t: 0, kind: "call", who: "bhaiya" }, { t: 0.5, kind: "answer" }, { t: 2.4, kind: "freeze", d: 2 }] } },
  notifications: {
    label: "lock screen · storm", at: 2.4, kit: { kit: "notifications", lang: "bn", clock: "06:30", events: [
      { t: 0.2, kind: "notify", who: "board", text: "এসএসসি ফলাফল প্রকাশিত হয়েছে" },
      { t: 0.9, kind: "notify", who: "khala", text: "রেজাল্ট কী হল??", to: 12 },
      { t: 1.6, kind: "notify", who: "group", text: "পরিবার: সবাই অপেক্ষা করছে", to: 99 },
      { t: 2.2, kind: "notify", who: "abbu", text: "ফোন ধরো" },
    ], people: [{ id: "board", name: "শিক্ষা বোর্ড (কাল্পনিক)" }, { id: "khala", name: "খালা" }, { id: "group", name: "পরিবার" }, { id: "abbu", name: "আব্বু" }] },
  },
  feed_post: {
    label: "feed post · going viral", at: 3.4, kit: { kit: "feed_post", lang: "bn", rows: ["আজ প্রথমবার নিজে ভাপা পিঠা বানালাম! কেমন হয়েছে? 😋"], people: [{ id: "poster", name: "সুমি কালিন" }], events: [
      { t: 0.2, kind: "counter", name: "likes", to: 48200, d: 3 },
      { t: 1.2, kind: "comment", who: "c1", text: "আমাকে দাওয়াত দিলে না কেন?" },
      { t: 2.2, kind: "comment", who: "c2", text: "রেসিপি চাই প্লিজ 🙏" },
    ], counters: { likes: 12 } },
  },
  short_feed: { label: "short video", at: 2.2, kit: { kit: "short_feed", lang: "bn", title: "রিকশাওয়ালা মামার গান 🎶 #ঢাকা", events: [{ t: 1, kind: "counter", name: "likes", to: 230000, d: 1 }] } },
  short_live: {
    label: "short video · live", at: 3.3, kit: { kit: "short_feed", lang: "en", subtitle: "live", title: "Cat vs cucumber LIVE", counters: { views: 1830 }, events: [
      { t: 0.5, kind: "comment", who: "a", text: "😂😂😂" }, { t: 1.2, kind: "comment", who: "b", text: "the cat wins" }, { t: 2.0, kind: "comment", who: "c", text: "who's watching from Sylhet" }, { t: 2.8, kind: "counter", name: "likes", to: 5400, d: 0.5 },
    ] },
  },
  news: {
    label: "news · breaking", at: 2.4, kit: { kit: "news", lang: "bn", clock: "20:00", rows: ["কাল সকালে ঘন কুয়াশার সম্ভাবনা", "পাড়ার ক্রিকেট ফাইনাল শুক্রবার"], events: [{ t: 0.8, kind: "headline", text: "গ্রামের ছাগল এখন ইউটিউব তারকা!" }] },
  },
  money_home: { label: "money · home", at: 1.6, kit: { kit: "money", lang: "bn", events: [{ t: 0.8, kind: "tap", target: "balance" }], counters: { balance: 2350 } } },
  money_ok: { label: "money · sent", at: 4.2, kit: { kit: "money", lang: "bn", events: [{ t: 0.3, kind: "type", text: "5000", d: 0.8 }, { t: 2.6, kind: "state", state: "loading" }, { t: 3.6, kind: "state", state: "success" }] } },
  money_pin: { label: "money · PIN dots", at: 1.9, kit: { kit: "money", lang: "en", events: [{ t: 0.3, kind: "type", text: "1200", d: 0.8 }] } },
  search_typing: { label: "search · autocomplete", at: 1.5, kit: { kit: "search", lang: "bn", rows: ["কীভাবে শ্বশুরকে খুশি করা যায়", "কীভাবে শ্বশুরবাড়িতে রান্না শিখব", "কীভাবে শ্বশুরের সাথে দাবা জিতব"], events: [{ t: 0.2, kind: "type", text: "কীভাবে শ্বশুর", d: 2.2 }] } },
  search_results: { label: "search · results", at: 3.6, kit: { kit: "search", lang: "en", rows: ["How to impress your father-in-law in 5 steps", "Father-in-law approved: the perfect cha", "Why your father-in-law is silent (explained)"], events: [{ t: 0.2, kind: "type", text: "how to impress father in law", d: 2 }] } },
  email_inbox: { label: "email · new mail", at: 1.0, kit: { kit: "email", lang: "en", events: [{ t: 0.6, kind: "receive", who: "HR Team", text: "Offer letter: Congratulations!" }] } },
  email_open: { label: "email · opened", at: 3, kit: { kit: "email", lang: "bn", events: [{ t: 0.4, kind: "receive", who: "এইচআর টিম", text: "অফার লেটার: অভিনন্দন!" }, { t: 1.6, kind: "tap", target: "open" }] } },
  game_hud: { label: "game HUD · dialogue", at: 2.4, kit: { kit: "game_hud", lang: "bn", title: "মিশন: মায়ের জন্য ইলিশ আনো", people: [{ id: "npc", name: "মাছওয়ালা" }], events: [{ t: 0.2, kind: "counter", name: "score", to: 4200, d: 2 }, { t: 0.5, kind: "receive", who: "npc", text: "ইলিশ শেষ! কাল আসো, বাবা।" }, { t: 1.2, kind: "headline", text: "কম্বো ×৩!" }] } },
  game_over: { label: "game over", at: 2.6, kit: { kit: "game_hud", lang: "en", events: [{ t: 0.3, kind: "counter", name: "hp", to: 0, d: 1.2 }, { t: 1.8, kind: "state", state: "error" }] } },
  cctv: { label: "CCTV wall · motion", at: 3.2, kit: { kit: "cctv", lang: "en", clock: "23:41", title: "Mudi shop", events: [{ t: 1.2, kind: "notify", text: "cam 3" }, { t: 2.0, kind: "freeze", d: 9 }] } },
  desktop: { label: "laptop · typing", at: 2.5, kit: { kit: "desktop", lang: "en", title: "Thesis_final_FINAL_v7.doc", events: [{ t: 0.2, kind: "type", text: "Chapter 1: Why the Wi-Fi always dies at 2 a.m. during submission week", d: 3 }] } },
  desktop_err: { label: "laptop · error", at: 2.0, kit: { kit: "desktop", lang: "bn", events: [{ t: 0.3, kind: "tap", target: "folder" }, { t: 1.4, kind: "state", state: "error" }] } },
  keypad_new: { label: "keypad · 1 new message", at: 0.9, kit: { kit: "keypad", lang: "en", events: [{ t: 0.5, kind: "receive", who: "Abba", text: "Come home before maghrib" }] } },
  keypad_read: { label: "keypad · reading", at: 2.4, kit: { kit: "keypad", lang: "bn", people: [{ id: "abba", name: "আব্বা" }], events: [{ t: 0.3, kind: "receive", who: "abba", text: "মাগরিবের আগে বাড়ি ফিরবা" }] } },
  keypad_type: { label: "keypad · T9 typing", at: 1.6, kit: { kit: "keypad", lang: "en", events: [{ t: 0.2, kind: "type", text: "ok coming", d: 2.4 }] } },
};

export const SHEET_PAGES = ["kits1", "kits2", "kits3", "povs", "present", "atoms", "mounts"] as const;
export type SheetPage = (typeof SHEET_PAGES)[number];

export const PAGE_KITS: Record<string, string[]> = {
  kits1: ["chat_bn", "chat_group_en", "chat_deleted", "call_ring", "call_talk", "video_freeze", "notifications", "feed_post", "short_feed"],
  kits2: ["short_live", "news", "money_home", "money_pin", "money_ok", "search_typing", "search_results", "email_inbox", "email_open"],
  kits3: ["game_hud", "game_over", "cctv", "desktop", "desktop_err", "keypad_new", "keypad_read", "keypad_type", "chat_bn"],
};
