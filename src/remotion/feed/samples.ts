import type { SceneTimeline } from "../schema";
import type { SetPlan } from "../stage/catalog";
import type { ActorKey, Shot, Staging } from "../stage/types";
import { showRecipe } from "./show";

/**
 * A demo reel for the feed layer (scripts/check-feeds.ts and the stills sheet): one shot per feature, on the cast of
 * a showcase fixture. Bangla first; every name, channel and show is made up.
 */
export const FEED_DEMO_SHOTS = [
  "tv_news", "news_studio", "talk_show", "projector", "market_phone", "cctv_2x2", "cctv_3x3", "comic_4", "comic_6", "game_show", "cooking_show", "cinema", "split_years", "tv_push",
] as const;

export function feedDemoTimeline(base: SceneTimeline, lang: "bn" | "en" = "bn"): SceneTimeline {
  const ids = (base.characters ?? []).map((c) => c.id.toLowerCase());
  const a = ids[0] ?? "a", b = ids[1] ?? ids[0] ?? "b";
  const bn = lang === "bn";
  const news = showRecipe("news", { host: b, names: { [b]: { name: bn ? "রিনা আহমেদ" : "Rina Ahmed", role: bn ? "সংবাদ পাঠিকা" : "News reader" } } });
  const talk = showRecipe("talk", { host: a, guests: [b], names: { [a]: { name: bn ? "তানভীর হাসান" : "Tanvir Hasan", role: bn ? "উপস্থাপক" : "Host" }, [b]: { name: bn ? "ড. নাসিমা" : "Dr Nasima", role: bn ? "অতিথি · পুষ্টিবিদ" : "Guest · nutritionist" } } });
  const game = showRecipe("game", { host: a, guests: [b], title: bn ? "প্রশ্নের খেলা" : "Question Game" });
  const cook = showRecipe("cooking", { host: b });
  const sets: SetPlan[] = [
    { place: "room", light: "night", wall: "#bfe0d2", floor: "#b9644c", backdrop: "none", pieces: [{ id: "tv", kind: "tv", x: 50 }, { id: "sofa", kind: "sofa", x: 50 }] },
    news.set, talk.set,
    { place: "room", light: "day", wall: "#e8e0c8", floor: "#9a7a5a", backdrop: "none", pieces: [{ id: "blackboard", kind: "blackboard", x: 50 }, { id: "bench", kind: "bench", x: 24 }, { id: "desk", kind: "desk", x: 80 }] },
    { place: "outdoor", light: "day", wall: "#f3e6c8", floor: "#c9a36a", backdrop: "market", pieces: [{ id: "stall", kind: "stall", x: 50 }] },
    game.set, cook.set,
    { place: "room", light: "lit", wall: "#d8d2c0", floor: "#7d6a55", backdrop: "none", pieces: [{ id: "shelf", kind: "shelf", x: 14 }, { id: "counter", kind: "counter", x: 60 }] },
  ];
  const sit = (who: string, at: string, mood = "neutral", extra: Record<string, unknown> = {}): Record<string, ActorKey[]> => ({ [who]: [{ t: 0, at, mood, ...(/\.sit/.test(at) ? { pose: "sit" } : {}), ...extra } as ActorKey] });
  const said = (t: string, e: string) => (bn ? t : e);
  const shots: Record<(typeof FEED_DEMO_SHOTS)[number], Shot & Record<string, unknown>> = {
    tv_news: { set: 0, cam: [{ t: 0, size: "wide" }], actors: { ...sit(a, "sofa.sitL", "shock") }, setKeys: [{ t: 0, piece: "tv", on: 1 }], say: null,
      feeds: [{ on: "tv", view: "tv", kind: "show", shot: 1, show: { format: "news", headline: said("নদীতে ইলিশের ঝাঁক", "Hilsa shoals in the river"), ticker: said("আজ রাতে বৃষ্টির সম্ভাবনা • বাজারে সবজির দাম কমেছে • স্কুল খুলছে রবিবার", "Rain likely tonight • Vegetable prices fall • Schools open Sunday") } }] },
    news_studio: { set: 1, ...news.shot, show: { ...news.show, headline: said("নদীতে ইলিশের ঝাঁক", "Hilsa shoals in the river"), ticker: said("আজ রাতে বৃষ্টির সম্ভাবনা • বাজারে সবজির দাম কমেছে", "Rain likely tonight • Vegetable prices fall") } },
    talk_show: { set: 2, ...talk.shot, show: { ...talk.show, topic: said("শীতে কী খাবেন", "Eating well in winter") } },
    projector: { set: 3, cam: [{ t: 0, size: "wide" }], actors: { ...sit(a, "bench.sitL", "happy"), ...sit(b, "left", "neutral", { pose: "point", face: 1 }) }, say: null,
      feeds: [{ on: "blackboard", view: "projector", shot: 4 }] },
    market_phone: { set: 4, cam: [{ t: 0, size: "wide" }], actors: { [a]: [{ t: 0, at: "left", mood: "happy" }, { t: 0.4, at: "center", walk: true }] as ActorKey[], ...sit(b, "stall.behind", "happy") }, say: null,
      feeds: [{ view: "phone", kind: "show", shot: 2, show: { format: "talk", topic: said("শীতে কী খাবেন", "Eating well in winter") }, t0: 0.15 }] },
    cctv_2x2: { set: 7, cam: [{ t: 0, size: "wide" }], say: null,
      cctv: { cols: 2, clock: "23:41:07", tiles: [{ shot: 4, label: "CAM 01 গেট" }, { set: 7, label: "CAM 02 দোকান", motion: [0.2, 0.9] }, { set: 3, label: "CAM 03" }, { set: 0, label: "CAM 04", static: 0.45 }] } },
    cctv_3x3: { set: 7, cam: [{ t: 0, size: "wide" }], say: null,
      cctv: { cols: 3, tiles: [0, 3, 4, 7, 1, 2, 5, 6, 0].map((s, i) => ({ set: s, label: `CAM ${String(i + 1).padStart(2, "0")}`, ...(i === 7 ? { static: 0.3 } : {}) })) } },
    comic_4: { set: 4, cam: [{ t: 0, size: "wide" }], say: null,
      comic: { title: said("বাজারের দিন", "Market day"), panels: [
        { set: 4, size: "wide", caption: said("সকালবেলা, হাটে…", "Morning, at the market…") },
        { set: 4, on: a, size: "close", say: said("মামা, দাম কত?", "How much, uncle?") },
        { set: 4, on: b, size: "medium", sfx: said("ধপ!", "THUD!") },
        { set: 0, size: "wide", caption: said("রাতে, বাড়িতে।", "That night, at home.") },
      ] } },
    comic_6: { set: 3, cam: [{ t: 0, size: "wide" }], say: null,
      comic: { panels: [0, 3, 4, 1, 2, 7].map((s, i) => ({ set: s, size: i % 2 ? "medium" : "wide", ...(i % 2 ? { on: i % 4 === 1 ? a : b } : {}), ...(i === 2 ? { sfx: said("ঠাস!", "WHAM!") } : {}), ...(i === 0 ? { caption: said("এক সপ্তাহ…", "One week…") } : {}) })) } },
    game_show: { set: 5, ...game.shot, show: { ...game.show, scores: [{ name: said("দল ক", "Team A"), score: 40 }, { name: said("দল খ", "Team B"), score: 25 }], question: { t: 0.1, text: said("বাংলাদেশের জাতীয় মাছ কোনটি?", "What is the national fish of Bangladesh?"), options: said("রুই,ইলিশ,কাতলা,পাঙাশ", "Rohu,Hilsa,Catla,Pangas").split(","), answer: 1, reveal: 0.7 } } },
    cooking_show: { set: 6, ...cook.shot, show: { ...cook.show, steps: bn ? ["পেঁয়াজ কুচি করুন", "তেলে ভাজুন", "মাছ দিন", "লবণ আর হলুদ"] : ["Chop the onions", "Fry in oil", "Add the fish", "Salt and turmeric"] } },
    cinema: { set: 0, cam: [{ t: 0, size: "wide" }], actors: { ...sit(a, "sofa.sitL", "happy") }, say: null, feeds: [{ view: "cinema", shot: 4 }] },
    split_years: { set: 4, cam: [{ t: 0, size: "wide" }], actors: { ...sit(a, "center", "neutral") }, say: null,
      panels: { layout: "split_h", items: [{ set: 4, year: 1971 }, { set: 4, year: 2024, on: a }], merge: { t: 0.8, style: "dissolve" } } },
    tv_push: { set: 0, cam: [{ t: 0, size: "wide" }], actors: { ...sit(a, "sofa.sitL", "happy") }, setKeys: [{ t: 0, piece: "tv", on: 1 }], say: null,
      feeds: [{ on: "tv", view: "tv", shot: 2, kind: "show", show: { format: "talk" }, push: 1 }] },
  };
  const scene0 = base.scenes[0];
  const scenes = FEED_DEMO_SHOTS.map((id) => ({ ...scene0, id, voiceover: "", headline: id, durationSec: 4, audioUrl: null, audioDurationSec: null, words: null, sounds: [], visual: null, screen: undefined, speaker: null }));
  const staging: Staging = { sets, shots: FEED_DEMO_SHOTS.map((id) => shots[id]) as Shot[] };
  return { ...base, language: lang, scenes, staging } as unknown as SceneTimeline;
}
