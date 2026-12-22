import { computeTimelineMeta } from "../../remotion/meta";
import type { SceneAct, SceneTimeline, Thing } from "../../remotion/schema";
import { FLOOR, PIECES, W, layoutSet, topOf, type Layout, type SetPlan } from "../../remotion/stage/catalog";
import { dressThing, isWorn, wornKindOf } from "../../remotion/stage/worn";
import { STEP_KINDS } from "../../remotion/stage/types";
import type { StepKind, ActorKey, CamKey, LayKey, LightKey, SetKey, Shot, Staging, Step, WearKey } from "../../remotion/stage/types";
import { readPicture, type PicState } from "./picture";
import { libraryThing } from "./things";

/**
 * Puts a written script's own actions on the stage: every scene.acts entry becomes keys, actions and steps with the
 * right doer, thing, target and moment, and what an "other" says in words ("wipes his feet on the mat") is composed
 * from small steps (TEMPLATES below, Bangla and English). The people, the seats and the things of the place are kept
 * track of from scene to scene, so whoever sat down still sits and what was put on the table is still there. What no
 * rule can play gets a close-up of the thing or of the face, and a line in timeline.gaps; words are never changed.
 */
export type Gap = { scene: number; who: string; do: string; why: string };
type P = { x: number; y: number };
type St = { at: string; sit: boolean; face: 1 | -1; high?: boolean; out?: boolean; /** lying (sit is set too), asleep, or on their knees until they move */ lie?: boolean; asleep?: boolean; kneel?: boolean };
const ROW = FLOOR + 370, ARM = 226;

// ───────────── the words ─────────────
/** set pieces an action needs to have there: the words, the kit piece, what stands in for it outdoors, how to turn the place */
const NEEDS: { id: string; re: RegExp; kind: string; out?: string }[] = [
  { id: "door", re: /দরজা|\bdoor/i, kind: "door", out: "hut" }, { id: "table", re: /টেবিল|\btable\b|\bdesk\b/i, kind: "table", out: "counter" },
  { id: "bed", re: /খাট|বিছানা|\bbed\b/i, kind: "bed", out: "bench" }, { id: "counter", re: /কাউন্টার|\bcounter\b/i, kind: "counter" },
  { id: "bench", re: /বেঞ্চ|\bbench\b/i, kind: "bench" }, { id: "chair", re: /চেয়ার|চেয়ার|টুল|\bchair\b|\bstool\b/i, kind: "chair" },
  { id: "tree", re: /গাছ|ঝোপ|\btree\b|\bbush/i, kind: "tree" }, { id: "shelf", re: /তাক(?:ের|ে|টা|\s)|\bshelf\b/i, kind: "shelf" }, { id: "blackboard", re: /ব্ল্যাকবোর্ড|blackboard/i, kind: "blackboard" },
];
const part = (shape: string, x: number, y: number, w: number, h: number, color: string, more: Record<string, unknown> = {}) => ({ shape, role: "detail", x, y, w, h, color, ...more });
/** things a script moves without listing them among its props: drawn here, or by the prop library from its words */
const IMPLIED: { id: string; re: RegExp; what: string; height: number; parts?: unknown[] }[] = [
  { id: "coins", re: /খুচরা|\bcoins?\b/i, what: "a few coins", height: 0.11, parts: [part("ellipse", 34, 70, 44, 40, "#d9a733", { role: "body" }), part("ellipse", 34, 70, 28, 25, "#f0cd6a"), part("ellipse", 68, 76, 42, 38, "#b9c1ca"), part("ellipse", 68, 76, 26, 23, "#dfe5ea"), part("ellipse", 54, 46, 40, 36, "#e2b347"), part("ellipse", 54, 46, 24, 21, "#f6dc8c")] },
  { id: "banknote", re: /টাকা|নোট|\bmoney\b|bank ?note|\bcash\b/i, what: "folded bank notes", height: 0.13, parts: [part("rect", 48, 60, 86, 42, "#3f8f6b", { rot: -8 }), part("rect", 52, 54, 86, 42, "#7cc29b", { role: "body", rot: 4 }), part("ellipse", 52, 54, 24, 26, "#d9efe0", { rot: 4 }), part("rect", 22, 51, 10, 28, "#3f8f6b", { rot: 4 }), part("rect", 82, 56, 10, 28, "#3f8f6b", { rot: 4 })] },
  { id: "spoon", re: /চামচ|\bspoon\b/i, what: "a steel spoon", height: 0.16 }, { id: "ricebowl", re: /কাচ্চি|বিরিয়ানি|বিরিয়ানি|ভাত|\brice\b/i, what: "a plate of rice", height: 0.2 },
  { id: "drawer", re: /ড্রয়ার|ড্রয়ার|\bdrawer\b/i, what: "a wooden drawer", height: 0.22, parts: [part("rect", 50, 62, 92, 44, "#a9713f", { role: "body" }), part("rect", 50, 44, 80, 10, "#5c3a20"), part("round", 50, 64, 22, 8, "#e0ab2c", { round: 1 }), part("rect", 40, 36, 22, 10, "#f1ede2", { rot: -10 })] },
  { id: "bread", re: /রুটি|\bbread\b|\bbun\b/i, what: "a loaf of bread", height: 0.15 }, { id: "basket", re: /ঝুড়ি|ঝুড়ি|\bbasket\b/i, what: "a round woven cane basket", height: 0.26 },
  { id: "schoolbag", re: /ব্যাগ|\bbag\b/i, what: "a cloth bag", height: 0.3 }, { id: "paper", re: /পাতা|কাগজ|\bpaper\b|\bpage\b/i, what: "a sheet of paper", height: 0.17, parts: [part("rect", 50, 56, 62, 78, "#f4ecd2", { role: "body", rot: 4 }), part("line", 50, 38, 42, 2, "#8a8372", { thick: 3, rot: 4 }), part("line", 49, 52, 42, 2, "#8a8372", { thick: 3, rot: 4 }), part("line", 48, 66, 42, 2, "#8a8372", { thick: 3, rot: 4 })] },
  { id: "sweets", re: /মিষ্টির (?:থালা|প্লেট|বাক্স)|plate of sweets/i, what: "a plate of sweets", height: 0.2, parts: [part("ellipse", 50, 80, 98, 20, "#c9d2da", { role: "body" }), part("ellipse", 50, 77, 80, 12, "#eef2f5"), ...[[30, 66], [50, 68], [70, 66], [40, 54], [60, 54], [50, 42]].map(([x, y]) => part("ellipse", x, y, 21, 17, y > 50 ? "#e8a03c" : "#f7ead0"))] },
  { id: "cashbox", re: /ক্যাশবাক্স|\bcash ?box\b/i, what: "an empty cash box, its lid hanging open", height: 0.26, parts: [part("rect", 50, 40, 88, 46, "#4f7f6a", { role: "body" }), part("rect", 50, 60, 76, 10, "#1f2b26"), part("rect", 50, 82, 88, 10, "#3d6655", { rot: 14 }), part("rect", 50, 38, 18, 12, "#e0ab2c")] },
  { id: "envelope", re: /খাম|\benvelope\b/i, what: "a brown envelope", height: 0.17 }, { id: "torch", re: /টর্চ|\btorch\b|flashlight/i, what: "a torch", height: 0.16 }, { id: "receiver", re: /ফোন|মোবাইল|\bphone\b/i, what: "a mobile phone", height: 0.14 },
];
/** what is lifted off a telephone and held to the ear; the telephone itself stays where it stands */
const HANDSET = { id: "handset", what: "a black telephone receiver", height: 0.17, parts: [part("round", 50, 42, 88, 18, "#2b2a33", { role: "body", round: 0.5, rot: 90 }), part("round", 60, 12, 24, 20, "#3a3944", { round: 0.4 }), part("round", 60, 74, 24, 20, "#3a3944", { round: 0.4 })] };
const SWITCH = { id: "wallswitch", what: "a wall switch", height: 0.2, parts: [part("round", 50, 60, 62, 76, "#ece6d6", { role: "body", round: 0.12 }), part("round", 50, 60, 30, 46, "#c9c0a8", { round: 0.2 }), part("round", 50, 48, 22, 24, "#c8382c", { round: 0.3 })] };
const STEPS3 = { id: "stonesteps", what: "stone steps", height: 0.36, parts: [part("rect", 50, 86, 100, 28, "#9b9488", { role: "body" }), part("rect", 60, 58, 80, 28, "#aaa396"), part("rect", 70, 30, 60, 28, "#bab3a5"), part("line", 50, 73, 98, 2, "#7d7669", { thick: 2 }), part("line", 60, 45, 78, 2, "#7d7669", { thick: 2 })] };
const TANK = { id: "watertank", what: "a rooftop water tank", height: 1.05, parts: [part("round", 50, 60, 84, 78, "#2c3440", { role: "body", round: 0.14 }), part("rect", 50, 40, 86, 4, "#47525f"), part("rect", 50, 60, 86, 4, "#47525f"), part("rect", 50, 80, 86, 4, "#47525f"), part("dome", 50, 16, 60, 14, "#3a4452"), part("round", 50, 9, 24, 7, "#59646f", { round: 1 })] };
/** drawings for story things no library has: the words, the drawing, its height against a person */
const DRAWN: { re: RegExp; not?: RegExp; height: number; parts: unknown[] }[] = [
  { re: /door ?mat|পাপোশ/i, height: 0.24, parts: [part("ellipse", 50, 86, 98, 24, "#8a5a34", { role: "body" }), part("ellipse", 50, 85, 82, 18, "#c98d4e"), part("ellipse", 50, 85, 62, 13, "#8a5a34"), part("ellipse", 50, 85, 42, 8, "#e2b679")] },
  { re: /dictionar|অভিধান/i, height: 0.22, parts: [part("rect", 52, 60, 74, 74, "#f1e6c8"), part("rect", 47, 58, 74, 76, "#8c2f2a", { role: "body" }), part("rect", 14, 58, 9, 76, "#5e1d1a"), part("rect", 52, 42, 44, 12, "#e0ab2c"), part("rect", 52, 66, 34, 4, "#e0ab2c"), part("sheet", 84, 82, 18, 18, "#f1e6c8", { rot: 20 })] },
  { re: /\b(?:bent|crooked|old)\b.*\bstick\b/i, height: 0.5, parts: [part("round", 54, 56, 9, 88, "#8a5a34", { role: "body", rot: 4, round: 0.4 }), part("line", 55, 58, 3, 66, "#b98450", { thick: 3, rot: 4 }), part("arc", 44, 14, 30, 24, "#8a5a34", { thick: 9 }), part("ellipse", 52, 96, 12, 6, "#3a2a1c"), part("ellipse", 56, 44, 6, 8, "#5e3b20")] },
  { re: /\bbindi\b|টিপ/i, height: 0.06, parts: [part("ellipse", 50, 60, 60, 60, "#c8202c", { role: "body" }), part("ellipse", 42, 50, 16, 14, "#ef6b70")] },
  { re: /panjabi|punjabi|পাঞ্জাবি/i, height: 0.24, parts: [part("round", 50, 64, 84, 56, "#f7f4ea", { role: "body", round: 0.12 }), part("rect", 50, 82, 84, 5, "#ddd6c4"), part("rect", 50, 70, 84, 3, "#ddd6c4"), part("arc", 50, 40, 30, 12, "#cbb98c", { thick: 4, rot: 180 }), part("line", 50, 54, 4, 26, "#cbb98c", { thick: 4 }), part("ellipse", 50, 50, 4, 4, "#8c6d2f"), part("ellipse", 50, 60, 4, 4, "#8c6d2f")] },
  { re: /bun .*handkerchief|রুমাল/i, height: 0.18, parts: [part("blob", 50, 66, 74, 56, "#c8382c", { role: "body" }), part("triangle", 34, 32, 24, 26, "#dc5548", { rot: -30 }), part("triangle", 66, 32, 24, 26, "#dc5548", { rot: 30 }), part("ellipse", 50, 42, 18, 14, "#a52a21"), part("ellipse", 36, 66, 7, 7, "#f6dcd6"), part("ellipse", 60, 74, 7, 7, "#f6dcd6"), part("ellipse", 62, 56, 6, 6, "#f6dcd6")] },
  { re: /painting|আঁকা ছবি/i, height: 0.34, parts: [part("rect", 50, 56, 88, 70, "#8a5a34", { role: "body" }), part("rect", 50, 56, 74, 56, "#a8d3e8"), part("ellipse", 66, 42, 14, 14, "#f2c64a"), part("triangle", 38, 64, 44, 36, "#4f8f5a"), part("rect", 50, 76, 74, 16, "#6fae66"), part("rect", 32, 56, 38, 70, "#e6dfcc", { rot: 0 }), part("line", 30, 42, 24, 2, "#9a9484", { thick: 3 }), part("line", 30, 54, 24, 2, "#9a9484", { thick: 3 }), part("line", 30, 66, 24, 2, "#9a9484", { thick: 3 })] },
  { re: /measuring tape|মাপার ফিতা|গজ ফিতা/i, height: 0.18, parts: [part("ring", 40, 54, 60, 60, "#eebb2e", { role: "body", thick: 16 }), part("rect", 74, 82, 46, 11, "#eebb2e", { rot: 6 }), part("line", 64, 81, 2, 8, "#23222b", { thick: 2 }), part("line", 74, 82, 2, 8, "#23222b", { thick: 2 }), part("line", 84, 83, 2, 8, "#23222b", { thick: 2 }), part("rect", 96, 84, 5, 14, "#8f979f")] },
  { re: /telephone|টেলিফোন/i, height: 0.24, parts: [part("trapezoid", 50, 72, 78, 38, "#2b2a33", { role: "body" }), part("ellipse", 50, 72, 30, 30, "#e9e2cf"), part("ellipse", 50, 72, 12, 12, "#2b2a33"), part("rect", 50, 50, 30, 10, "#2b2a33"), part("round", 50, 36, 92, 15, "#3a3944", { round: 0.5 }), part("round", 12, 44, 20, 22, "#2b2a33", { round: 0.4 }), part("round", 88, 44, 20, 22, "#2b2a33", { round: 0.4 }), part("arc", 96, 74, 16, 34, "#4b4a57", { thick: 4 })] },
  { re: /trophy|ট্রফি/i, height: 0.3, parts: [part("ring", 22, 38, 26, 30, "#c98f1f", { thick: 6 }), part("ring", 78, 38, 26, 30, "#c98f1f", { thick: 6 }), part("trapezoid", 50, 38, 56, 46, "#e8b53a", { role: "body", rot: 180 }), part("rect", 50, 66, 10, 14, "#c98f1f"), part("rect", 50, 78, 34, 10, "#e8b53a"), part("rect", 50, 90, 46, 14, "#5c3a20"), part("ellipse", 40, 34, 8, 22, "#fbe7a8", { opacity: 0.8 })] },
  { re: /iron rod|লোহার রড/i, height: 0.42, parts: [part("line", 50, 50, 96, 7, "#59616b", { thick: 9, rot: 90, role: "body" }), part("line", 47, 44, 70, 2, "#a7b0ba", { thick: 2, rot: 90 })] },
  { re: /exam papers|bundle of .*(?:paper|copies|khata)|খাতা/i, height: 0.2, parts: [part("rect", 52, 76, 84, 14, "#efe7d2"), part("rect", 48, 64, 84, 13, "#f7f1e0"), part("rect", 53, 52, 84, 13, "#e8dec4"), part("rect", 49, 40, 84, 13, "#fbf7ea", { role: "body" }), part("line", 50, 58, 50, 4, "#c8382c", { thick: 5, rot: 90 }), part("line", 50, 40, 84, 4, "#c8382c", { thick: 4 }), part("ellipse", 44, 31, 14, 9, "#c8382c", { rot: 24 }), part("ellipse", 57, 31, 14, 9, "#c8382c", { rot: -24 })] },
  { re: /crayon map|child\S* .*(?:map|drawing)/i, height: 0.2, parts: [part("rect", 50, 56, 84, 72, "#f6efdb", { role: "body", rot: -3 }), part("line", 50, 56, 2, 68, "#d8cdaf", { thick: 2, rot: 87 }), part("line", 26, 60, 26, 5, "#8a5a34", { thick: 5, rot: 90 }), part("ellipse", 26, 42, 26, 16, "#4f9a55"), part("ellipse", 56, 72, 30, 14, "#5db6e8"), part("rect", 72, 48, 16, 26, "#c8382c"), part("ellipse", 76, 49, 3, 3, "#f2c64a")] },
  { re: /\bbank note\b|taka note|hundred taka|নোট/i, not: /letter|paper note/i, height: 0.13, parts: IMPLIED[1].parts! },
  { re: /chalk marks|height marks|দাগ/i, height: 0.62, parts: [22, 34, 46, 58, 70, 82].map((y, i) => part("line", 50 + (i % 2) * 4, y, 44 - (i % 3) * 8, 3, "#f7f4ea", { thick: 4, rot: (i % 2 ? 3 : -3), ...(i ? {} : { role: "body" }) })) },
  { re: /painted wooden door|দরজা/i, height: 1.15, parts: [part("rect", 50, 52, 62, 94, "#2f7fc0", { role: "body" }), part("rect", 50, 30, 42, 30, "#4b9ad8"), part("rect", 50, 70, 42, 34, "#4b9ad8"), part("ellipse", 72, 54, 6, 6, "#e0ab2c")] },
  { re: /rowing boat|wooden boat|নৌকা|dinghy/i, height: 0.42, parts: [part("line", 72, 58, 62, 3, "#c99a66", { thick: 4, rot: -38 }), part("trapezoid", 50, 84, 98, 22, "#7c5233", { role: "body", rot: 180 }), part("rect", 50, 74, 99, 5, "#a9713f"), part("line", 50, 84, 84, 2, "#5c3a20", { thick: 2 }), part("ellipse", 95, 91, 12, 5, "#d8b48a", { rot: -30 })] },
  { re: /light ?bulb|\bbulbs?\b|বাতি|বাল্ব/i, not: /lamp|lantern|মোম/i, height: 0.17, parts: [part("ellipse", 34, 44, 52, 54, "#ffe9a6", { role: "body" }), part("rect", 34, 76, 22, 18, "#9aa3ad"), part("rect", 34, 84, 22, 3, "#6b7580"), part("ellipse", 26, 36, 12, 16, "#ffffff", { opacity: 0.8 }), part("line", 34, 52, 14, 3, "#c98f1f", { thick: 3 }), part("ellipse", 72, 62, 44, 46, "#ffe08a", { rot: 60 }), part("rect", 90, 76, 16, 16, "#9aa3ad", { rot: 35 }), part("ellipse", 66, 56, 10, 13, "#ffffff", { opacity: 0.8 })] },
  { re: /envelope/i, height: 0.17, parts: [part("round", 50, 62, 88, 56, "#b98a54", { role: "body", round: 0.05 }), part("triangle", 50, 48, 84, 30, "#a17340", { rot: 180 }), part("ellipse", 50, 62, 10, 10, "#c8382c")] },
  { re: /paper note|folded .*note/i, height: 0.13, parts: IMPLIED.find((x) => x.id === "paper")!.parts! },
  { re: /\bspoon\b/i, height: 0.2, parts: [part("line", 50, 66, 62, 5, "#aeb7c1", { thick: 7, rot: 90, role: "body" }), part("ellipse", 50, 24, 26, 36, "#c7ced6"), part("ellipse", 47, 22, 12, 22, "#eef2f5")] },
];
/** how big a listed thing really is against a person, and where it lives when nobody holds it */
const REAL: { re: RegExp; h: number; home?: "stand" | "wall" | "table" | "floor" }[] = [
  { re: /trophy|ট্রফি/i, h: 0.32, home: "table" }, { re: /telephone|টেলিফোন/i, h: 0.24, home: "table" },
  { re: /standing mirror|tall .*mirror|আয়না/i, h: 0.98, home: "stand" }, { re: /door lying|wooden door|দরজা/i, h: 1.05, home: "stand" }, { re: /wall chart|world map|map on the wall|ম্যাপ/i, h: 0.62, home: "wall" }, { re: /old photo|framed old|photo of|ছবি/i, h: 0.34, home: "wall" }, { re: /chalk marks|height marks/i, h: 0.62, home: "wall" },
  { re: /television|\btv\b|টিভি/i, h: 0.42, home: "table" }, { re: /\bboat\b|নৌকা/i, h: 0.45, home: "floor" }, { re: /big .*pot|হাঁড়ি/i, h: 0.3, home: "table" }, { re: /pickle jar|বয়াম|glass jar/i, h: 0.26, home: "table" }, { re: /candle|মোমবাতি/i, h: 0.2, home: "table" }, { re: /telephone|landline/i, h: 0.2, home: "table" },
  { re: /guitar|গিটার/i, h: 0.52 }, { re: /doormat|পাপোশ/i, h: 0.24, home: "floor" }, { re: /walking stick|\bcane\b|লাঠি/i, h: 0.5 }, { re: /phone|mobile|ফোন/i, h: 0.13 }, { re: /microphone/i, h: 0.2 }, { re: /\bkey\b|চাবি/i, h: 0.13 }, { re: /bulb|বাতি/i, h: 0.13 }, { re: /wallet|মানিব্যাগ/i, h: 0.13 }, { re: /letter|চিঠি|\bmap\b/i, h: 0.17 }, { re: /tea cup|\bcup\b/i, h: 0.12 }, { re: /exam papers|bundle/i, h: 0.2 }, { re: /basket/i, h: 0.27 }, { re: /plate|থালা/i, h: 0.2 }, { re: /\bbag\b/i, h: 0.32 },
];
const SMALL = 0.7;
/** the words of a script's own props in Bangla text, by what the thing is (its id and look are English) */
const THING_BN: [RegExp, RegExp][] = [[/helmet/i, /হেলমেট/], [/phone|mobile/i, /ফোন|মোবাইল|রিসিভার/], [/envelope/i, /খাম/], [/candle/i, /মোম/], [/basket/i, /ঝুড়ি|ঝুড়ি/], [/stick|cane/i, /লাঠি|বেত/], [/dictionary/i, /অভিধান/], [/map/i, /ম্যাপ|মানচিত্র|কাগজ/], [/mic/i, /মাইক/], [/key/i, /চাবি/], [/spoon/i, /চামচ/], [/bag/i, /ব্যাগ/], [/photo/i, /ছবি/], [/\btape/i, /ফিতা/], [/plate/i, /থালা/], [/bank ?note|taka/i, /নোট/], [/ring/i, /আংটি/], [/letter/i, /চিঠি/], [/guitar/i, /গিটার/], [/boat/i, /নৌকা/], [/mirror/i, /আয়না|আয়না/], [/\btv\b|televis/i, /টিভি/], [/jar/i, /বয়াম|বয়াম/], [/\bwig\b/i, /পরচুলা/], [/\bpot\b/i, /হাঁড়ি|হাঁড়ি/], [/\bcup\b/i, /কাপ/], [/medal/i, /মেডেল|পদক/], [/bulb/i, /বাতি/], [/painting/i, /ছবি/]];

type Do = (c: Beat) => boolean | void;
type Beat = { who: string; to?: string; thing?: string; text: string; R: Run };

/**
 * An "other" action in small steps, by its words. The first that matches plays; each says what the hands do, on what,
 * for how long. (Also tried for a listed verb whose words say something more exact than the verb does.)
 */
const TEMPLATES: { re: RegExp; any?: boolean; play: Do }[] = [
  // ── light ──
  { re: /সুইচ|\bswitch/i, any: true, play: ({ who, text, R }) => { const x = R.wallSwitch(); R.near(who, { x, y: FLOOR - 250 }, 196); R.step(who, 9, "reach", SWITCH.id); R.step(who, 14, "press", SWITCH.id); if (/মেইন|অন্ধকার|\boff\b|বন্ধ|নেভা|নিভ|dark/i.test(text)) R.light(false); else if (/আলো|জ্বাল|\bon\b/i.test(text)) R.light(true); R.wait(8); } },
  { re: /মোম\S*.*জ্বাল|জ্বাল\S*.*মোম|(?:lights?|relights?) (?:the |a )?(?:candle|lamp|lantern)/i, any: true, play: ({ who, thing, R }) => { const t = thing ?? R.thingIn("মোম candle"); if (!t) return false; R.source(t, false, true); R.nearThing(who, t); R.step(who, 14, "reach", t); R.step(who, 12, "hold", t); R.source(t, true); R.step(who, 8, "hold", t); } },
  { re: /টর্চ|\btorch|flashlight/i, any: true, play: ({ who, thing, R }) => { const t = thing ?? R.thingIn("torch টর্চ ফোন মোবাইল"); R.light(false, 0.55, true); if (t) R.hold(who, t); R.step(who, 34, "hold", "ahead"); } },
  // ── feet, elbows ──
  { re: /পা ঘষ|পা মোছ|(?:wipes?|scrubs?) .*(?:feet|shoes)/i, any: true, play: ({ who, thing, R }) => { if (thing) { R.lay(thing, `@${Math.round(R.x(who) + 60)},${ROW}`); } R.step(who, 40, "wipe", thing ?? "floor", { part: "foot", amount: 1.2 }); } },
  { re: /পা দিয়ে|পা দিয়ে|with (?:his|her|a|the) foot/i, any: true, play: ({ who, thing, R }) => { if (!thing) return false; R.nearThing(who, thing); R.step(who, 10, "reach", thing, { part: "foot" }); R.step(who, 14, "push", thing, { part: "foot" }); R.nudge(thing, 70); R.wait(6); } },
  { re: /কনুই|elbow/i, any: true, play: ({ who, thing, R }) => { const by = thing && R.holder(thing); if (by && by !== who) R.nearWho(who, by); else if (thing && !by) R.nearThing(who, thing); R.step(who, 9, "reach", thing ?? "ahead", { part: "grasper2" }); R.step(who, 16, "push", thing ?? "ahead", { part: "grasper2" }); if (thing) R.nudge(thing, 60); } },
  // ── on a face, on clothes ──
  { re: /টিপ.*(?:সোজা|ঠিক)|straighten\S* .*(?:bindi|tip)/i, any: true, play: ({ who, to, R }) => { if (!to) return false; R.nearFace(who, to); R.step(who, 14, "reach", `${to}.forehead`); R.step(who, 18, "turn", `${to}.forehead`, { amount: 0.5 }); } },
  { re: /(?:গাল|চোখ|মুখ|কপাল)\S* (?:মুছ|মোছ)|wipes? .*(?:cheek|tear|face|brow)/i, any: true, play: ({ who, to, R }) => { const on = to && to !== who ? to : "self"; if (on !== "self") R.nearFace(who, on); R.step(who, 12, "reach", `${on}.cheek`); R.step(who, 24, "wipe", `${on}.cheek`, { amount: 0.4 }); } },
  // ── pockets ──
  { re: /পকেট\S* উল্টে|(?:খালি|ফাঁকা) পকেট|(?:turns? out|empties|empty) .*pocket/i, any: true, play: ({ who, R }) => { R.step(who, 10, "reach", "self.pocket", { part: "graspers" }); R.step(who, 26, "pull", "self.pocket", { part: "graspers" }); } },
  { re: /পকেটে (?:ফির|রা|ঢো|গু|পু)|(?:in|into) .*pocket/i, any: true, play: ({ who, to, thing, text, R }) => { const t = thing ?? R.thingIn(text); if (t) R.hold(who, t); const on = to && to !== who ? to : "self"; if (on !== "self") R.nearWho(who, on); R.step(who, 14, "reach", `${on}.pocket`); R.step(who, 12, "press", `${on}.pocket`); if (t) R.hold(who, null, t); } },
  { re: /পকেট থেকে|(?:from|out of) .*pocket/i, any: true, play: ({ who, thing, text, R }) => {
    if (/একটার পর একটা|গড়ি|গড়ি/.test(text)) return false;
    const t = thing ?? R.thingIn(text.replace(/পকেট/g, "")); R.step(who, 10, "reach", "self.pocket"); if (t) R.hold(who, t);
    if (t && /চোখে|পরে|puts? (?:it |them )?on/i.test(text) && wornKindOf(R.wordsOf(t))) { R.step(who, 13, "reach", "self.eyes"); R.wear(who, t, true); R.hold(who, null, t); R.wait(8); return; }
    R.step(who, 26, "hold", "self.wave"); } },
  // ── cloth, paper, covers ──
  { re: /বিছি(?:য়ে|য়ে)|\bspreads? .*\b(?:on|over|across)\b/i, any: true, play: ({ who, thing, text, R }) => { if (!thing) return false; const on = R.thingIn(text.replace(THING_BN.find(([en]) => en.test(R.wordsOf(thing)))?.[1] ?? "~", "")); if (R.holder(thing) !== who) { const g = R.g; R.g = R.lim; R.hold(who, thing); R.g = g; } const at = on && on !== thing && R.where(on) ? on : R.surface() ?? "floor"; if (at !== "floor" && Math.abs(R.pointOf(at).x - R.x(who)) > 200) R.nearThing(who, at); R.step(who, 14, "reach", "self.front", { part: "graspers" }); R.step(who, 34, "wipe", "self.front", { part: "graspers", amount: 0.6 }); } },
  { re: /ছিঁড়|ছিঁড়|\btears?\b|\brips?\b/i, play: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(text); if (!t) return false; if (R.holder(t) !== who) { R.nearThing(who, t); R.step(who, 10, "grip", t); R.hold(who, t); } R.step(who, 30, "tear", "self.front"); if (/তাকা|look/i.test(text)) R.step(who, 16, "look", "door"); } },
  { re: /ঢাকনা|কভার|মোড়ক|(?:opens?|unwraps?|unzips?) .*(?:cover|lid|case|box|gift)/i, any: true, play: ({ who, thing, R }) => { if (!thing) return false; R.nearThing(who, thing); R.step(who, 12, "grip", thing); R.step(who, 18, "pull", thing); R.hold(who, thing); } },
  { re: /(?:মাপ|ফিতা)\S*.*(?:ধর|মাপ|নেয়|নেয়)|\bmeasur/i, any: true, play: ({ who, to, thing, R }) => { if (!to) return false; if (thing) R.hold(who, thing); R.nearWho(who, to); R.step(who, 12, "reach", `${to}.hand`, { part: "graspers" }); R.step(who, 14, "hold", `${to}.hand`, { part: "graspers" }); R.step(who, 12, "reach", `${to}.shoulder`, { part: "graspers" }); R.step(who, 14, "hold", `${to}.shoulder`, { part: "graspers" }); } },
  // ── turning and moving a thing ──
  { re: /(?:মাইক|ফোন|বই|কাগজ)?.*(?:ঘুরিয়ে|ঘুরিয়ে).*(?:সামনে|আন)|(?:turns?|swings?|rotates?) .*(?:mirror|round|around|towards?)/i, play: ({ who, thing, R }) => { if (!thing) return false; R.nearThing(who, thing); R.step(who, 12, "grip", thing, { part: "graspers" }); R.step(who, 26, "turn", thing, { part: "graspers" }); } },
  { re: /চাবি|\bkey\b.*(?:turn|lock|door)|unlock/i, any: true, play: ({ who, thing, to, R }) => { if (!R.piece("door")) return false; if (thing) { R.step(who, 9, "reach", "self.neck"); R.hold(who, thing); } R.nearPiece(who, "door"); R.step(who, 10, "reach", "door"); R.step(who, 16, "turn", "door", { amount: 0.5 }); R.open("door", 1); if (to && to !== who) { R.hold(who, null, thing); R.comeOut(to, who); } } },
  { re: /চামচ|\bstirs?\b|নাড়েন|(?:pokes?|searches|turns? over) .*(?:rice|food|plate)/i, play: ({ who, text, R }) => { const sp = R.thingIn("চামচ spoon"), dish = R.thingIn(text.replace(/চামচ/g, "")) ?? "ricebowl"; const tb = R.surface(); if (tb && !R.where(dish)) R.lay(dish, tb); if (sp) R.hold(who, sp); R.nearThing(who, dish); R.step(who, 10, "reach", dish); R.step(who, 40, "wipe", dish, { amount: 0.5 }); } },
  { re: /(?:চোখ|মুখ)\S*(?: সামনে| কাছে)? .*(?:নামিয়ে|নামিয়ে|ধর)|(?:holds?|lowers?|shows?) .*(?:in front of|before|up to) .*(?:eyes|face)/i, play: ({ who, to, text, R }) => { const on = to ?? R.namedIn(text, who); if (!on) return false; R.nearWho(who, on); R.step(who, 14, "reach", `${on}.eyes`, { path: [[0, -60], [-60, 0]] }); R.step(who, 26, "hold", `${on}.eyes`, { path: [[-60, 6], [-60, 0]] }); } },
  { re: /(?:সরিয়ে|সরিয়ে)|(?:moves?|slides?|puts?|shifts?) .*(?:away|aside|out of reach)/i, play: ({ who, thing, R }) => { if (!thing) return false; R.nearThing(who, thing); R.step(who, 11, "grip", thing); const h = R.holder(thing); R.step(who, 16, "push", thing); if (h) { R.hold(h, null, thing); const sf = R.surface(); R.lay(thing, sf ?? `@${Math.round(Math.max(90, Math.min(W - 90, R.x(h) + R.st.get(h)!.face * 130)))},${ROW + 10}`); } else R.nudge(thing, 130); } },
  { re: /ঠেল|\bpush|\bshoves?/i, any: true, play: ({ who, thing, to, R }) => { if (!thing || R.holder(thing)) return false; R.nearThing(who, thing); R.step(who, 11, "grip", thing, { part: "graspers" }); R.step(who, 18, "push", thing, { part: "graspers" }); R.nudge(thing, 110, to); R.wait(6); } },
  { re: /মুখ (?:ঘুরি|ফিরি)|(?:looks?|turns?) away/i, play: ({ who, text, R }) => { R.step(who, 14, "look", "behind"); if (/খুঁজ|search|look for/i.test(text)) R.search(who); } },
  { re: /(?:আঙুল|হাত)\S* বের|(?:shows?|brings? out) .*(?:finger|hand)/i, play: ({ who, R }) => { R.step(who, 10, "reach", "self.pocket"); R.step(who, 30, "hold", "self.wave"); } },
  { re: /খুঁজ|\bsearch|looks? for|rummag/i, play: ({ who, R }) => R.search(who) },
  // ── everyday hands, for scripts nobody has written yet ──
  { re: /মোছ|মুছ|ঝাড়|ঝাড়|\bwipes?\b|\bpolish|\bcleans?\b|\bscrubs?\b/i, play: ({ who, thing, text, R }) => { const t = thing ?? R.pieceIn(text) ?? R.surface(); if (!t) return false; R.nearThing(who, t); R.step(who, 10, "reach", t); R.step(who, 34, "wipe", t); } },
  { re: /খোলে|খোলেন|খুলে|\bopens?\b/i, play: ({ who, thing, text, R }) => { const p = R.pieceIn(text), t = thing ?? p; if (!t) return false; R.nearThing(who, t); R.step(who, 10, "grip", t); R.step(who, 16, "pull", t); if (p) R.open(p, 1); } },
  { re: /বন্ধ|\b(?:closes?|shuts?)\b/i, play: ({ who, thing, text, R }) => { const p = R.pieceIn(text), t = thing ?? p; if (!t) return false; R.nearThing(who, t); R.step(who, 10, "reach", t); R.step(who, 14, "push", t); if (p) R.open(p, 0); } },
  { re: /টিপ|চাপ|\bpress|\bpush(?:es)? (?:the |a )?button|\btaps?\b/i, play: ({ who, thing, to, text, R }) => { const t = thing ?? R.pieceIn(text) ?? to; if (!t) return false; R.nearThing(who, t); R.step(who, 10, "reach", t); R.step(who, 18, "press", t, { amount: 2 }); } },
  { re: /টেনে|টানে|\bpulls?\b|\bdrags?\b/i, play: ({ who, thing, to, R }) => { const t = thing ?? (to ? `${to}.hand` : undefined); if (!t) return false; if (thing) R.nearThing(who, thing); else R.nearWho(who, to!); R.step(who, 10, "grip", t); R.step(who, 18, "pull", t); if (thing) R.hold(who, thing); } },
  { re: /ঘোরা|মোচড়|\b(?:turns?|twists?|winds?)\b/i, play: ({ who, thing, R }) => { if (!thing) return false; R.nearThing(who, thing); R.step(who, 10, "grip", thing); R.step(who, 24, "turn", thing); } },
  { re: /ঢাল|\bpours?\b/i, play: ({ who, thing, to, R }) => { if (!thing) return false; R.take(who, thing); R.step(who, 30, "turn", to ?? R.surface() ?? "ahead", { amount: 0.4 }); } },
  { re: /লেখ|লিখ|\bwrites?\b|\bdraws?\b|আঁক/i, play: ({ who, text, R }) => { const t = R.pieceIn(text) ?? R.surface(); if (t) R.nearThing(who, t); R.step(who, 10, "reach", t ?? "self.lap"); R.step(who, 36, "wipe", t ?? "self.lap", { amount: 0.35 }); } },
  { re: /ঝাঁক|\bshakes?\b/i, play: ({ who, thing, to, R }) => { if (thing) R.take(who, thing); else if (to) R.nearWho(who, to); R.step(who, 30, "turn", to ? `${to}.hand` : "self.front", { amount: 3 }); } },
  { re: /হাত বুল|আদর|চাপড়|\bpats?\b|\bstrokes?\b|\bcomforts?\b/i, play: ({ who, to, R }) => { if (!to) return false; R.nearWho(who, to); R.step(who, 12, "reach", `${to}.shoulder`); R.step(who, 28, "press", `${to}.shoulder`, { amount: 3 }); } },
  { re: /নত হ|সালাম|প্রণাম|\bbows?\b|\bkneels?\b|হাঁটু/i, play: ({ who, text, R }) => { R.step(who, 34, /হাঁটু|kneel/i.test(text) ? "kneel" : "lean", "ahead"); } },
  { re: /(?:রাখ|নামি)|\b(?:puts?|places?|sets?|lays?) (?:it |the |a |down)/i, play: ({ who, thing, text, R }) => { if (!thing) return false; R.take(who, thing); R.putDown(who, thing, R.pieceIn(text) ?? R.surface()); } },
  { re: /(?:তুলে|ওঠায়|ওঠায়)|\b(?:lifts?|raises?)\b/i, play: ({ who, thing, R }) => { if (!thing) return false; R.take(who, thing); R.step(who, 24, "hold", "up"); } },
];

/** acts that are themselves about where somebody is: the picture does not put them there first */
const MOVES_THEM = /^(?:enter|sit|jump|run|walk|hug|fall|hide|climb)$/, movesFirst = (l: readonly { who: string; do: string }[], who: string) => MOVES_THEM.test(l.find((a) => a.who === who)?.do ?? "") || l.some((a) => a.who === who && a.do === "sit");
const SITW = /বস(?:ে|েন|া|লেন)|বসে প|পিঁড়ি|\bsits?\b|\bseated\b/i, FLOORW = /মেঝে|মাটি|ছাদে|ঘাসে|দেয়াল ঘেঁষ|দেয়াল ঘেঁষ|\bfloor\b|\bground\b/i;
const DARKEN = /(?:হঠাৎ|সব|পুরো|ঘর|চারদিক)[^।]{0,18}অন্ধকার|আলো (?:নিভে|চলে)|লোডশেডিং|কারেন্ট (?:চলে|গেল)|lights? (?:go|goes|went) (?:out|off)|sudden(?:ly)? dark|blackout|power cut/i, RELIGHT = /আলো (?:জ্বল|ফির|আসে|এল)|কারেন্ট (?:আসে|এল)|lights? (?:come|comes|came|go|goes) (?:back )?on/i;
/** how each reaction of the script looks, standing (seated people keep their seat and take the mood) */
const REACT: Record<string, { pose: string; sit?: string; mood: ActorKey["mood"]; emote?: ActorKey["emote"] }> = {
  laugh: { pose: "laugh", mood: "happy" }, shock: { pose: "startled", sit: "sitStartled", mood: "shock", emote: "!" as ActorKey["emote"] }, cheer: { pose: "cheer", mood: "happy" }, facepalm: { pose: "facepalm", mood: "deadpan" }, jeer: { pose: "laugh", mood: "stern" },
  clap: { pose: "clap", mood: "happy" }, worry: { pose: "think", mood: "nervous" }, cry: { pose: "cry", mood: "sad" }, angry: { pose: "handsHips", mood: "angry" },
};

/** One stretch of shots in the same place, with everything that is where in it. */
class Run {
  g = 0; end = 0; lim = 0; hurry = 1; acts: SceneAct[] = [];
  keys: { i: number; who: string; f: number; k: Omit<ActorKey, "t"> }[] = [];
  steps: (Omit<Step, "t" | "d"> & { f: number; n: number })[] = [];
  actions: { f: number; a: Record<string, unknown> }[] = []; sets: { f: number; k: Omit<SetKey, "t"> }[] = []; wears: { f: number; k: Omit<WearKey, "t"> }[] = []; lights: { f: number; k: Omit<LightKey, "t"> }[] = []; lays: { f: number; k: Omit<LayKey, "t"> }[] = [];
  st = new Map<string, St>(); laid = new Map<string, { at: string; dx: number; wall?: boolean }>();
  constructor(readonly S: Studio, readonly layout: Layout, readonly shots: number[]) {}
  // ── who and what is where ──
  spot(n: string) { return this.layout.spots[n]; }
  x(who: string) { const s = this.st.get(who); return s ? this.spot(s.at)?.x ?? 540 : 540; }
  piece(id: string) { return this.layout.placed.find((p) => p.id === id); }
  holder(t: string) { return this.S.held.get(t); }
  where(t: string) { return this.laid.has(t) || !!this.holder(t) || this.layout.placed.some((p) => p.thing === t); }
  pointOf(id: string): P { const l = this.laid.get(id), h = this.holder(id); if (h) return { x: this.x(h), y: ROW }; const p = this.piece(l?.at ?? id) ?? this.layout.placed.find((q) => q.thing === id); if (p) { const t = topOf(p); return { x: (t?.x ?? p.x + p.w / 2) + (l?.dx ?? 0), y: FLOOR }; } if (l) return { x: (this.spot(l.at)?.x ?? 540) + l.dx, y: ROW }; return { x: this.x(id), y: ROW }; }
  wordsOf(t: string) { const th = this.S.things.get(t); return `${t} ${th?.what ?? ""}`; }
  /** a thing the words name: one of the script's own, or one everybody knows (money, a spoon) made for the occasion */
  thingIn(text: string): string | undefined {
    for (const th of this.S.things.values()) { if (th.creature || this.S.beasts.has(th.id)) continue; const w = `${th.id} ${th.what}`; if (new RegExp(`\\b${th.id.replace(/[^a-z0-9]/gi, ".")}\\b`, "i").test(text) || THING_BN.some(([en, bn]) => en.test(w) && bn.test(text))) return th.id; }
    const im = IMPLIED.find((x) => x.re.test(text)); if (!im) return undefined;
    this.S.make(im); return im.id;
  }
  pieceIn(text: string): string | undefined { const n = NEEDS.find((x) => x.re.test(text)); return n && this.layout.placed.find((p) => p.id === n.id)?.id; }
  namedIn(text: string, not: string): string | undefined { const c = this.S.cast.find((x) => x.id !== not && x.name.split(/\s+/).some((w) => w.length > 2 && text.includes(w.slice(0, Math.max(3, w.length - 1))))); return c?.id ?? [...this.st.entries()].find(([w, s]) => w !== not && !s.out)?.[0]; }
  surface(): string | undefined { return this.layout.placed.find((p) => /table|desk|counter/.test(p.kind))?.id ?? this.layout.placed.find((p) => /bench|chair|stall/.test(p.kind) && ![...this.st.values()].some((q) => q.sit && !q.out && q.at.startsWith(`${p.id}.`)))?.id; }
  // ── writing keys ──
  key(who: string, k: Omit<ActorKey, "t">, f = this.g) { this.keys.push({ i: 0, who, f, k }); }
  wait(n: number) { this.g += Math.round(n * this.hurry); }
  step(who: string, n: number, d: Step["do"], target?: string, more: Partial<Step> = {}) { const m = Math.max(6, Math.round(n * this.hurry)); if (target && target.endsWith(".hand") && this.st.get(target.split(".")[0])?.lie && target.split(".")[0] !== who) target = target.replace(".hand", ".shoulder"); this.steps.push({ f: this.g, n: m, who, do: d, ...(target ? { target } : {}), ...more }); this.g += m; }
  /** what this person is doing goes on while something else starts */
  back(n: number) { this.g = Math.max(this.lim, this.g - Math.round(n * this.hurry)); }
  others(who: string, but?: string) { return [...this.st.entries()].filter(([w, s]) => w !== who && w !== but && !s.out).map(([w]) => ({ w, x: this.x(w), sit: this.st.get(w)!.sit })); }
  up(who: string) { const s = this.st.get(who); if (s) { if (s.asleep) this.key(who, { mood: "neutral", emote: null }); s.lie = s.asleep = s.kneel = false; } if (s?.sit || s?.high) { s.sit = false; if (!s.high) { this.key(who, { pose: "stand" }); this.wait(6); } } }
  /** walks (or runs, backs away, climbs) to a spot; the clock goes on to when they are there */
  go(who: string, at: string, by?: ActorKey["by"], pose = "stand") {
    const s = this.st.get(who), to = this.spot(at); if (!to) return;
    if (!s || s.out) { this.st.set(who, { at, sit: false, face: 1 }); this.key(who, { at, pose }); return; }
    if (s.at === at) return;
    const from = this.spot(s.at) ?? to, dist = Math.hypot(to.x - from.x, to.y - from.y), was = s.high;
    if (was && by !== "climb") by = "leap"; else if (this.hurry < 0.8 && !by && dist > 260) by = "run";
    const n = by === "leap" ? 20 : by === "climb" || by === "pulled" ? Math.max(24, Math.min(54, dist / 9)) : Math.max(10, dist / (by === "run" ? 21 : by === "back" ? 8 : 11));
    this.key(who, { at, pose, walk: true, ...(by ? { by } : {}) }); s.lie = s.asleep = s.kneel = false;
    s.face = to.x >= from.x ? 1 : -1; s.at = at; s.sit = false; s.high = /\.(?:top|branch2?|roof)$/.test(at);
    this.g += Math.round(n) + 2;
  }
  /** stands an arm away from a point, on the side with room and nobody in it, facing it */
  near(who: string, p: P, gap = ARM, but?: string, by?: ActorKey["by"]) {
    const me = this.x(who), away = this.others(who, but), s = this.st.get(who); gap = Math.round(gap * this.arm(who)) + (this.S.beasts.has(who) || (but && this.S.beasts.has(but)) ? (this.S.beasts.has(who) && but && this.S.beasts.has(but) ? 190 : 90) : 0);
    if (s && !s.out && !s.high && !s.sit && Math.abs(Math.abs(me - p.x) - gap) < 36 && !away.some((o) => Math.abs(o.x - me) < 210)) { this.face(who, p.x); return; }
    const cost = (x: number) => Math.abs(x - me) + (x < 95 || x > W - 95 ? 9000 : 0) + away.reduce((n, o) => n + (Math.abs(o.x - x) < 285 ? (285 - Math.abs(o.x - x)) * 14 : 0), 0);
    const x = [p.x - gap, p.x + gap].sort((a, b) => cost(a) - cost(b))[0], at = `@${Math.round(Math.max(95, Math.min(W - 95, x)))},${ROW}`;
    // whoever stands where they are going makes room first
    for (const o of away) if (!o.sit && !this.st.get(o.w)!.high && Math.abs(o.x - x) < 230) this.go2(o.w, x, who);
    this.up(who); this.go(who, at, by); this.face(who, p.x);
  }
  go2(who: string, from: number, but?: string) { const o = [from, ...this.others(who).filter((p) => p.w !== but).map((p) => p.x)], me = this.x(who), score = (x: number) => Math.min(300, ...o.map((q) => Math.abs(q - x))) * 4 - Math.abs(x - me), x = [110, 210, 330, 440, 540, 640, 750, 870, 970].sort((a, b) => score(b) - score(a))[0], g = this.g; this.go(who, `@${Math.round(x)},${ROW - 60}`); this.g = g + 4; }
  /** a hand goes to somebody sitting low: whoever reaches gets down beside them instead of folding over their head */
  /** both hands free: what they hold is put aside (at the cut, so nothing pops) */
  free(who: string) { for (const [t, w] of [...this.S.held]) if (w === who) { this.key(who, { hold: null }, this.lim); this.S.held.delete(t); if ((this.S.things.get(t)?.height ?? 1) <= 0.2) { this.pocketed.add(t); continue; } this.lay(t, `@${Math.round(Math.max(70, Math.min(W - 70, this.x(who) + (this.x(who) > 540 ? 130 : -130))))},${ROW - 40}`, this.lim); } }
  /** the other one's arm comes up to meet the hand that takes it, for n frames from now */
  meet(o: string, who: string, n: number) { const s = this.st.get(o); if (!s || this.S.beasts.has(o)) return; if (!s.sit) this.face(o, this.x(who)); const target = s.sit || this.arm(o) < 1 || this.arm(who) < 1 ? `${who}.hip` : "self.front", up = Math.min(9, n); this.steps.push({ f: this.g, n: Math.round(up * this.hurry), who: o, do: "reach", target, amount: 0 }); if (n > up) this.steps.push({ f: this.g + Math.round(up * this.hurry), n: Math.round((n - up) * this.hurry), who: o, do: "hold", target, amount: 0 }); }
  /** the hand-over is done: a step back, so two people do not stand nose to nose for the rest of the scene */
  apart(who: string, o: string) { const s = this.st.get(who); if (!s || s.sit || s.high || this.hurry < 0.6) return; const d = this.x(who) > this.x(o) ? 1 : -1, x = this.x(o) + d * 340; if (x < 100 || x > W - 100 || this.others(who, o).some((p) => Math.abs(p.x - x) < 240)) return; const g = this.g; this.go(who, `@${Math.round(x)},${ROW}`, "back"); this.g = g + 6; s.face = -d as 1 | -1; }
  low(who: string, to: string, n: number) { const a = this.st.get(to), b = this.st.get(who); if (a?.sit && !a.high && !b?.sit && (this.spot(a.at)?.ground || (this.spot(a.at)?.y ?? 0) > ROW)) { this.steps.push({ f: this.g - 4, n: Math.round(n * this.hurry) + 4, who, do: "kneel" }); return true; } return false; }
  nearWho(who: string, to: string, gap = ARM, by?: ActorKey["by"]) { if (!this.st.has(to) || this.st.get(to)!.out) this.enter(to); const s = this.st.get(to)!; if (s.high) { this.near(who, { x: this.x(to), y: ROW }, 130, to, by); return; } if (s.lie) { this.near(who, { x: this.x(to) - (this.spot(s.at)?.face ?? s.face) * 60, y: ROW }, 130, to, by); return; } this.near(who, { x: this.x(to), y: ROW }, s.sit ? gap + (this.spot(s.at)?.ground ? -20 : gap > ARM ? 0 : 10) : gap, to, by); if (!s.sit) this.face(to, this.x(who)); }
  /** in front of somebody's face, never behind their head or over it */
  nearFace(who: string, to: string) {
    const s = this.st.get(to), f = this.spot(s?.at ?? "")?.face ?? s?.face, x = s?.sit && !s.high && !s.lie && f ? Math.max(65, Math.min(W - 65, this.x(to) + f * 280)) : NaN;
    if (!(Math.abs(x - this.x(to)) >= 170) || this.others(who, to).some((o) => Math.abs(o.x - x) < 200)) { this.nearWho(who, to); return; }
    if (Math.abs(this.x(who) - x) > 40) { this.up(who); this.go(who, `@${Math.round(x)},${ROW}`); } this.face(who, this.x(to));
  }
  nearPiece(who: string, id: string, by?: ActorKey["by"]) { const p = this.piece(id); if (!p) return; const t = topOf(p), wide = Math.min(p.w * 0.32, 150); this.near(who, { x: t?.x ?? p.x + p.w / 2, y: FLOOR }, Math.max(150, wide + 40) * (this.arm(who) < 1 ? 0.55 : 1), undefined, by); }
  nearThing(who: string, id: string, by?: ActorKey["by"]) { const h = this.holder(id); if (h === who) return; if (h) { this.nearWho(who, h, ARM, by); return; } if (this.st.has(id)) { this.nearWho(who, id, ARM, by); return; } if (!this.where(id) && !this.piece(id)) this.lay(id, this.homeOf(id)); if (this.piece(id)) { this.nearPiece(who, id, by); return; } this.near(who, this.pointOf(id), this.laid.get(id)?.wall && id !== SWITCH.id ? 150 : this.laid.get(id)?.at.startsWith("@") ? 120 : 165, undefined, by); }
  face(who: string, x: number) { const s = this.st.get(who); if (!s || s.sit || s.high || Math.abs(x - this.x(who)) < 20) return; const f = x > this.x(who) ? 1 : -1; this.key(who, { face: f }); s.face = f; }
  // ── things ──
  homeOf(t: string): string { const h = REAL.find((r) => r.re.test(this.wordsOf(t)))?.home; return h === "wall" ? "wall" : h === "floor" ? `@${this.freeX()},${ROW + 10}` : this.surface() ?? `@${this.freeX()},${ROW + 10}`; }
  freeX() { const o = this.others("").map((p) => p.x); return [540, 380, 700, 250, 830].sort((a, b) => Math.min(...o.map((x) => Math.abs(x - b)), 400) - Math.min(...o.map((x) => Math.abs(x - a)), 400))[0]; }
  lay(t: string, at: string, f = this.g) { const n = [...this.laid.values()].filter((l) => l.at === at).length, dx = at.startsWith("@") ? 0 : [0, 120, -120][n % 3]; if (at === "wall") { const x = this.wallX(), k = `@${x},${ROW}`; this.laid.set(t, { at: k, dx: 0, wall: true }); this.lays.push({ f, k: { thing: t, at: k, wall: true } }); } else { this.laid.set(t, { at, dx }); this.lays.push({ f, k: { thing: t, at, ...(dx ? { dx } : {}) } }); } this.S.held.delete(t); }
  wallX() { const taken = [...this.layout.placed.filter((p) => p.def.tall || p.def.row === "wall").map((p) => ({ x: p.x + p.w / 2, w: p.w / 2 })), ...[...this.laid.values()].filter((l) => l.at.startsWith("@")).map((l) => ({ x: this.spot(l.at)?.x ?? 0, w: 90 }))]; return [250, 830, 540, 400, 700, 120, 960].sort((a, b) => taken.reduce((n, t) => n + (Math.abs(t.x - a) < t.w + 110 ? 1 : 0), 0) - taken.reduce((n, t) => n + (Math.abs(t.x - b) < t.w + 110 ? 1 : 0), 0))[0]; }
  wallSwitch() { this.S.make(SWITCH); const l = this.laid.get(SWITCH.id); if (l) return this.spot(l.at)!.x; this.lay(SWITCH.id, "wall", this.lim0); return this.spot(this.laid.get(SWITCH.id)!.at)!.x; }
  /** small things put away in a pocket: they are nowhere to be seen until they are used again */ pocketed = new Set<string>(); lim0 = 0; torch = false; missed: (who: string, why: string) => void = () => {};
  nudge(t: string, by: number, to?: string) { const l = this.laid.get(t); if (!l) return; const dir = to ? Math.sign(this.x(to) - this.pointOf(t).x) || 1 : Math.sign(this.pointOf(t).x - 540) || 1, dx = Math.max(-190, Math.min(190, l.dx + dir * by)); l.dx = dx; for (let i = 1; i <= 4; i++) this.lays.push({ f: this.g - 12 + i * 3, k: { thing: t, at: l.at, dx: Math.round(dx - dir * by * (1 - i / 4)) } }); }
  /** how close a hand has to be to work on something: a child's arm is shorter */
  arm(who: string) { return this.S.t.characters?.find((c) => c.id === who)?.age === "child" ? 0.7 : 1; }
  hold(who: string, t: string | null, was?: string) { const f = this.g; if (t === null) { this.key(who, { hold: null }, f); if (was) this.S.held.delete(was); return; } const h = this.holder(t); if (h === who) return; for (const [x, w] of [...this.S.held]) if (w === who) { this.S.held.delete(x); if (/candle|মোম/i.test(this.wordsOf(x))) this.lay(x, this.surface() ?? `@${this.freeX()},${ROW + 10}`); else if ((this.S.things.get(x)?.height ?? 0) > 0.2) this.lay(x, `@${Math.round(Math.max(70, Math.min(W - 70, this.x(who) + (this.x(who) > 540 ? 150 : -150))))},${ROW - 40}`); /* (something big in the hand is put down beside them, it does not vanish) */ } if (h) this.key(h, { hold: null }, f); this.S.held.set(t, who); this.laid.delete(t); this.key(who, { hold: t }, f); }
  take(who: string, t: string) { if (this.holder(t) === who) return; if (this.st.get(who)?.high && this.laid.get(t)?.at.startsWith("@")) { const g = this.g; this.g = this.lim; this.hold(who, t); this.g = g; return; } /* (nobody climbs down for what they throw from up there) */ this.nearThing(who, t); this.step(who, 13, "grip", t); this.hold(who, t); this.g += 1; }
  putDown(who: string, t: string, on?: string) { const at = on ?? `@${Math.round(this.x(who) + (this.st.get(who)?.face ?? 1) * 100)},${ROW + 10}`; if (on) { this.nearPiece(who, on); } this.step(who, 12, "reach", on ?? "floor"); this.hold(who, null, t); this.lay(t, at); this.wait(4); }
  wear(who: string, t: string, on: boolean) { const kind = isWorn(t) ? t : wornKindOf(this.wordsOf(t)); if (!kind) return; this.wears.push({ f: this.g, k: { who, kind, on, ...(this.S.things.has(t) ? { thing: t } : {}) } }); if (on) this.S.worn.set(t, who); else this.S.worn.delete(t); }
  light(on: boolean, k?: number, start = false) { this.lights.push({ f: start ? this.lim : this.g, k: { on, ...(k ? { k } : {}) } }); }
  source(t: string, on: boolean, start = false) { this.lights.push({ f: start ? this.lim : this.g, k: { on, source: t } }); if (!on) this.lights.push({ f: this.lim, k: { on: false, k: 0.75 } }); else this.lights.push({ f: this.g, k: { on: false, k: 0.24 } }); }
  open(id: string, v: number) { const p = this.piece(id); if (p?.def.can?.includes("open" as never)) this.sets.push({ f: this.g, k: { piece: id, open: v, ...(v ? {} : { over: 0.6 }) } }); }
  // ── coming, going, sitting ──
  side(who: string) { return this.x(who) > W / 2 ? "offRight" : "offLeft"; }
  home(who: string): string {
    const o = this.others(who), n = o.length, want = n === 0 ? [540] : n === 1 ? [325, 755, 170, 910, 540] : [170, 910, 540, 330, 750];
    const clear = (x: number) => Math.min(...o.map((p) => Math.abs(p.x - x)), 999), laid = (x: number) => [...this.laid.values()].some((l) => l.at.startsWith("@") && Math.abs((this.spot(l.at)?.x ?? -999) - x) < 90) ? 60 : 0;
    const best = [...want].sort((a, b) => Math.min(330, clear(b)) - laid(b) - (Math.min(330, clear(a)) - laid(a)))[0];
    if (n >= 1 && clear(best) < 210) { const bk = ["backLeft", "backRight", "backCenter", "backFarRight", "backFarLeft"].filter((b) => !o.some((p) => this.st.get(p.w)!.at === b)).sort((a, b) => clear(this.spot(b)!.x) - clear(this.spot(a)!.x))[0]; if (bk) return bk; }
    return `@${best},${ROW + (best === 540 ? 24 : 0)}`;
  }
  place(who: string) { const at = this.home(who); this.st.set(who, { at, sit: false, face: this.spot(at)!.x > 540 ? -1 : 1 }); this.key(who, { at, pose: "stand", face: this.spot(at)!.x > 540 ? -1 : 1 }, this.lim); }
  enter(who: string, run = false, text = "") {
    const s = this.st.get(who), door = this.piece("door"); if (s && !s.out) this.st.delete(who);
    const to = this.home(who), tx = this.spot(to)!.x, start = door && this.spot("door.outside") ? "door.outside" : tx > 540 ? "offRight" : "offLeft";
    this.st.delete(who); this.key(who, { at: start, pose: "stand" }, this.lim); this.st.set(who, { at: start, sit: false, face: tx > (this.spot(start)?.x ?? 0) ? 1 : -1 });
    if (start === "door.outside") { this.open("door", 1); this.wait(5); this.go(who, "door.in"); }
    this.go(who, to, run ? "run" : undefined); if (start === "door.outside") this.open("door", 0);
    if (SITW.test(text)) this.sit(who, text);
  }
  exit(who: string, run = false) { this.up(who); const door = this.piece("door") && this.spot("door.outside"); if (door) { this.nearPiece(who, "door"); this.open("door", 1); this.go(who, "door.in"); this.go(who, "door.outside"); } else this.go(who, this.side(who), run ? "run" : undefined); this.st.get(who)!.out = true; }
  comeOut(who: string, to: string) { const s = this.st.get(who); if (!s || s.out) { this.st.delete(who); this.key(who, { at: "door.outside", pose: "stand" }); this.st.set(who, { at: "door.outside", sit: false, face: 1 }); this.go(who, "door.in"); } this.hug(who, to, "run"); }
  /**
   * How the picture finds somebody when the scene opens (picture.ts): on their seat, in bed, on their knees, with a thing
   * in their arms. At the cut, so nobody is seen getting there. `free`: false while something they do in this section is
   * itself about where they are, which then happens on the stage instead.
   */
  found(s: PicState, free: boolean, first: SceneAct | undefined) {
    const st = this.st.get(s.who), f = this.lim; if (!st || st.out) { if (s.hold && !s.hands && first?.who === s.who) this.finds(s.who, s.hold, first); return; } const beast = this.S.beasts.has(s.who);
    const put = (at: string, sit: boolean, pose: string, more: Partial<St> = {}) => { const face = this.spot(at)?.face ?? st.face; Object.assign(st, { at, sit, high: false, lie: false, asleep: false, kneel: false, ...more }); this.key(s.who, { at, pose, ...(sit ? {} : { face }) }, f); };
    const taken = (n: string) => [...this.st].some(([w, q]) => w !== s.who && !q.out && q.at === n), clear = (from: number) => [from, from + 150, from - 150, from + 300, from - 300, from + 450, from - 450].filter((x) => x > 120 && x < W - 120).sort((a, b) => Math.min(...this.others(s.who).map((o) => Math.abs(o.x - b)), 240) - Math.min(...this.others(s.who).map((o) => Math.abs(o.x - a)), 240))[0] ?? from;
    const piece = this.layout.placed.find((p) => p.id === s.at || p.kind === s.at), x = this.x(s.who);
    if (free && !beast) {
      if ((s.pose === "sleep" || s.pose === "lie")) { const n = piece && this.spot(`${piece.id}.lie`) ? `${piece.id}.lie` : Object.keys(this.layout.spots).find((k) => k.endsWith(".lie") && !taken(k)); if (n) put(n, true, "lie", { lie: true, asleep: s.pose === "sleep" }); else { const at = `@${clear(x)},${ROW + 40}:g`; if (s.pose === "sleep") put(at, true, "lie", { lie: true, asleep: true }); } }
      else if (s.pose === "sit") {
        const seats = Object.keys(this.layout.spots).filter((n) => this.spot(n).kind === "sit" && !/driver|seat$/.test(n) && !taken(n)), n = s.at === "floor" ? undefined : (piece && seats.find((k) => k.startsWith(`${piece.id}.`))) ?? (s.at === "tree" ? undefined : seats[0]);
        if (s.at === "tree" && this.spot("tree.branch")) { const full = [...this.st].some(([w, q]) => w !== s.who && !q.out && q.at === "tree.branch"); if (full) { put("tree.branch2", true, "sit", { high: true }); } else if (st.at !== "tree.branch2") put("tree.branch", true, "sit", { high: true }); } else if (st.sit && !st.lie && !n) { /* already sitting */ } else if (n) put(n, true, "sit"); else if (s.at !== "tree") put(`@${clear(x)},${ROW + 40}:g`, true, "sit");
      } else if (s.pose === "up" && piece && this.spot(`${piece.id}.top`)) put(`${piece.id}.top`, false, "stand", { high: true });
      else if (s.pose === "under" && piece && this.spot(`${piece.id}.under`)) put(`${piece.id}.under`, false, "hide");
      else if (s.pose === "kneel" && !st.kneel) { const o = this.others(s.who).filter((p) => Math.abs(p.x - x) < 420), away = [x, ...o.flatMap((p) => [p.x + 430, p.x - 430])].filter((v) => v > 130 && v < W - 130).sort((a, b) => Math.min(430, ...o.map((p) => Math.abs(p.x - b))) - Math.min(430, ...o.map((p) => Math.abs(p.x - a))))[0] ?? clear(x); if (st.sit || st.high || o.length) put(`@${Math.round(away)},${ROW}`, false, "stand"); st.kneel = true; }
    }
    if (free && !beast && (s.pose === "up" && !st.high || s.pose === "under" && !/\.under$/.test(st.at) || (s.pose === "sleep" || s.pose === "lie") && !st.lie)) this.missed(s.who, `the picture has them ${s.pose === "up" ? "standing on" : s.pose === "under" ? "under" : "lying on"} a ${s.at ?? "bed"} that is not there`);
    if (st.asleep) this.key(s.who, { mood: "sleepy", emote: "sleep" }, f);
    if (s.wig) for (const th of this.S.things.values()) if (wornKindOf(this.wordsOf(th.id)) === "wig" && !this.S.worn.has(th.id) && ((this.S.wigOf.get(th.id) ?? s.who) === s.who)) { this.key(s.who, {}, f); this.wears.push({ f, k: { who: s.who, kind: "wig", on: true, thing: th.id } }); this.S.worn.set(th.id, s.who); this.laid.delete(th.id); this.lays.push({ f, k: { thing: th.id } as never }); break; }
    if (s.blown) for (const [th, w] of [...this.S.worn]) if (w === s.who && wornKindOf(this.wordsOf(th)) === "wig") { const g = this.g; this.g = f; this.wear(w, th, false); this.g = g; const at = `@${Math.round(Math.max(260, Math.min(W - 260, this.x(w) + 60)))},${ROW + 20}`; this.laid.set(th, { at, dx: 0 }); this.lays.push({ f, k: { thing: th, at, fly: true } }); }
    if (s.beside) { const t = this.thingIn(s.beside); if (t && !this.S.held.has(t) && !this.layout.placed.some((p) => p.thing === t)) this.lay(t, `@${Math.round(Math.max(230, Math.min(W - 230, this.x(s.who))))},${ROW + 60}`, f); }
    if (s.hold && !s.hands) this.finds(s.who, s.hold, first);
    if (s.hands === "count") this.finds(s.who, "টাকা", first);
  }
  /** a thing the picture puts in somebody's hand, unless the scene is about how it gets there */
  finds(who: string, words: string, first: SceneAct | undefined) {
    const t = this.thingIn(words); if (!t || this.S.people.has(t) || this.S.worn.has(t) || (this.S.things.get(t)?.height ?? 0) > 0.8) return;
    if (first && (first.thing === t || this.thingIn(first.text ?? "") === t) && /^(?:pick-up|give|catch)$/.test(first.do) && (first.do === "give" ? first.to === who : first.who === who)) return;
    if (this.holder(t) === who || this.layout.placed.some((p) => p.thing === t)) return;
    const g = this.g; this.g = this.lim; this.hold(who, t); this.g = g;
  }
  hug(who: string, to: string, by?: ActorKey["by"]) { if (this.st.get(to)?.sit) { const x = this.x(to); this.up(to); this.go(to, `@${Math.round(Math.max(180, Math.min(W - 180, x)))},${ROW}`); } this.nearWho(who, to, 160, by); this.step(who, 12, "reach", `${to}.back`, { part: "graspers" }); this.back(10); this.step(to, 12, "reach", `${who}.back`, { part: "graspers" }); this.step(who, 34, "hold", `${to}.back`, { part: "graspers" }); this.back(33); this.step(to, 34, "hold", `${who}.back`, { part: "graspers" }); }
  sit(who: string, text: string) {
    const s = this.st.get(who); if (!s) { this.place(who); }
    const taken = new Set([...this.st.entries()].filter(([w, q]) => w !== who && !q.out).map(([, q]) => q.at)), me = this.x(who);
    const named = this.pieceIn(text), seats = Object.keys(this.layout.spots).filter((n) => this.spot(n).kind === "sit" && !/driver|seat$/.test(n) && !taken.has(n)).sort((a, b) => Number(!named || !a.startsWith(named)) - Number(!named || !b.startsWith(named)) || Math.abs(this.spot(a).x - me) - Math.abs(this.spot(b).x - me));
    const floor = FLOORW.test(text) || !seats.length || !!named && !/bed|bench|chair|table|sofa/.test(named) && !/চেয়ার|চেয়ার|বেঞ্চ|খাট|chair|bench|bed/i.test(text);
    if (this.S.beasts.has(who)) { this.step(who, 20, "kneel"); return; }
    if (floor) { const o = this.others(who), near = named && this.piece(named), x0 = near ? near.x + near.w / 2 + (me > near.x + near.w / 2 ? 1 : -1) * (near.w / 2 + 20) : me; const x = [x0, x0 + 120, x0 - 120, x0 + 260, x0 - 260].filter((v) => v > 130 && v < W - 130).sort((a, b) => Number(o.some((p) => Math.abs(p.x - a) < 210)) - Number(o.some((p) => Math.abs(p.x - b) < 210)))[0] ?? 540; this.go(who, `@${Math.round(x)},${ROW + 40}:g`, undefined, "sit"); }
    else this.go(who, seats[0], undefined, "sit");
    this.st.get(who)!.sit = true; this.wait(8);
  }
  search(who: string, on?: string) { const p = on ?? this.layout.placed.find((q) => q.def.row === "back")?.id; if (p && this.piece(p)) this.nearPiece(who, p); this.step(who, 24, "lean", p ? `${p}.under` : "down", { amount: 0.7 }); this.back(20); this.step(who, 20, "look", p && this.piece(p) ? `${p}.under` : "down"); }
}

/** What each word of DOC_DOS does on the stage; false: it cannot be played here (a close-up stands in). */
const VERBS: Record<string, Do> = {
  enter: ({ who, text, R }) => R.enter(who, /দৌড়|দৌড়|ছুট|\brun|rush/i.test(text), text),
  exit: ({ who, thing, text, R }) => { if (thing) R.hold(who, thing); if (/তাকি|তাকা|\blook/i.test(text)) R.step(who, 14, "look", R.thingIn(text) ?? R.pieceIn(text) ?? "behind"); R.exit(who); },
  walk: ({ who, to, text, R }) => walkOff(who, to, text, R, /পিছু হট|পিছিয়ে|পিছিয়ে|backs? away|backwards?/i.test(text) ? "back" : undefined),
  run: ({ who, to, text, R }) => {
    if (/ব্যাগ\S* কাঁধে/.test(text)) { const b = R.thingIn("ব্যাগ bag"); if (b) R.hold(who, b); }
    if (/আছড়|আছড়|crash|slams? into/i.test(text) && R.piece("door")) { if (!R.st.get(who) || R.st.get(who)!.out || R.g < R.lim + 20) { R.st.delete(who); if (R.spot("door.outside") && R.spot("door.in")) { R.key(who, { at: "door.outside", pose: "stand" }, R.lim); R.st.set(who, { at: "door.outside", sit: false, face: 1 }); R.open("door", 1); R.wait(8); R.go(who, "door.in", "run"); R.shake(); R.g += 6; R.go(who, R.home(who)); return; } R.key(who, { at: R.x(who) > 540 ? "offRight" : "offLeft", pose: "stand" }, R.lim); R.st.set(who, { at: "offLeft", sit: false, face: 1 }); } R.nearPiece(who, "door", "run"); R.step(who, 20, "press", "door", { part: "graspers", amount: 1 }); R.shake(); return; }
    walkOff(who, to, text, R, "run"); if (/ঝুঁক|lean/i.test(text)) R.step(who, 24, "lean", "ahead", { amount: 0.5 }); if (/হাত (?:রাখ|বাড়া|বাড়া)/.test(text)) { const t = R.pieceIn(text) ?? R.thingIn(text); if (t) { R.step(who, 10, "reach", t); R.step(who, 16, "hold", t); } }
  },
  sit: ({ who, text, R }) => R.sit(who, text),
  stand: ({ who, text, R }) => {
    const p = R.pieceIn(text), s = R.st.get(who);
    if (p && /ওপর|উপর|\bon(?:to)?\b/i.test(text) && R.spot(`${p}.top`)) { R.nearPiece(who, p); R.go(who, `${p}.top`, "climb"); return; }
    if (s?.sit) { const x = R.x(who); s.sit = false; R.go(who, `@${Math.round(Math.max(110, Math.min(W - 110, x)))},${ROW}`); return; }
    R.key(who, { pose: "startled" }); R.wait(14); R.key(who, { pose: "stand" }); R.step(who, 20, "look", R.others(who)[0]?.w ? `${R.others(who)[0].w}.face` : "behind");
  },
  jump: ({ who, thing, text, R }) => {
    const p = R.pieceIn(text) ?? (/দরজা|door/i.test(text) ? R.thingIn("door") : undefined);
    if (p && /ওপর|উপর|\bon(?:to)?\b/i.test(text) && R.spot(`${p}.top`)) { R.nearPiece(who, p); R.go(who, `${p}.top`, "leap"); return; }
    if (/ভেতরে|নেমে যা|\binto\b|\bin\b/i.test(text)) { const q = p ?? "door", at = R.layout.placed.find((x) => x.id === q || x.thing === q); R.nearThing(who, q); R.step(who, 12, "pull", q); if (at) { R.open(at.id, 1); R.go(who, R.spot(`${at.id}.in`) ? `${at.id}.in` : `${at.id}.hide`, "leap"); } R.key(who, { at: "off" }, R.g + 6); const s = R.st.get(who); if (s) s.out = true; return; }
    if (thing) R.hold(who, thing); else if (/ফোন|phone/i.test(text)) { const p2 = IMPLIED.find((x) => x.id === "receiver")!; R.S.make(p2); R.hold(who, p2.id); }
    if (/হাত বাড়|হাত বাড়|উঁচু|\breach/i.test(text)) { R.step(who, 40, "jump", undefined, { amount: 1 }); R.back(38); R.step(who, 36, "hold", "up"); } else R.step(who, 44, "jump", undefined, { amount: 2 });
  },
  fall: ({ who, text, R }) => {
    if (/ঢলে|ঘুম|অজ্ঞান|asleep|faint|passes? out/i.test(text) && !R.S.beasts.has(who)) { const s = R.st.get(who); if (!s) return false; R.up(who); const x = Math.round(Math.max(330, Math.min(W - 330, R.x(who)))), at = `@${x},${ROW + 30}:g`; R.key(who, { at, pose: "lie", mood: "sleepy", emote: "sleep" }); Object.assign(s, { at, sit: true, lie: true, asleep: true }); R.wait(12); R.shake(); R.wait(20); return; }
 if (/হাত\S* .*টেবিল|hand .*table/i.test(text)) { const t = R.surface(); if (!t) return false; R.nearPiece(who, t); R.step(who, 12, "reach", t); R.step(who, 14, "press", t); R.shake(); R.wait(10); return; } const s = R.st.get(who); if (s?.sit || s?.high) R.up(who); R.wait(5); R.act("fall", { who, to: who }); R.wait(34); },
  give: ({ who, to, thing, text, R }) => {
    const t = thing ?? R.thingIn(text), other = to ?? R.namedIn(text, who); if (!t || !other) return false;
    const s = R.st.get(who), kneel = /হাঁটু|\bkneel/i.test(text);
    if (/পকেট|pocket/i.test(text)) R.step(who, 10, "reach", "self.pocket");
    if (R.laid.has(t) && !R.holder(t)) R.take(who, t); else R.hold(who, t);
    void s; R.nearWho(who, other, kneel ? ARM + 60 : 252); if (kneel) { R.step(who, 40, "kneel"); R.back(32); }
    R.step(who, 12, "reach", `${other}.front`, { amount: 0 }); R.back(9); R.step(other, 11, "reach", `${who}.hand`, { amount: 0 }); R.act("give", { who, thing: t, to: other }); R.S.held.set(t, other); for (const [x, w] of [...R.S.held]) if (w === other && x !== t) R.S.held.delete(x); R.wait(9); R.apart(who, other);
  },
  throw: ({ who, to, thing, text, R }) => { const t = thing ?? R.thingIn(text); if (!t) return false; if (R.laid.has(t)) R.take(who, t); else R.hold(who, t); R.wait(4); if (/মেঝেতে|উল্টে|\bfloor\b/i.test(text)) { R.step(who, 12, "hold", "self.wave"); R.act("throw", { who, thing: t, to: "off", result: "miss" }); } else { const o = to ?? (/দিকে|\bat\b/i.test(text) ? R.namedIn(text, who) : undefined); if (o) R.face(who, R.x(o)); R.wait(10); R.act("throw", { who, thing: t, to: o ?? "off", result: o ? "hit" : "miss" }); } R.S.held.delete(t); R.wait(26); },
  drop: ({ who, thing, text, R }) => {
    const t = thing ?? R.thingIn(text); if (!t) return false;
    if (/রাখ|\bputs?\b|\bplaces?\b|\bsets?\b/i.test(text)) { R.hold(who, t); R.wait(6); R.putDown(who, t, R.pieceIn(text) ?? R.surface()); R.shake(); return; }
    R.hold(who, t); R.wait(6); R.act("drop", { who, thing: t }); R.S.held.delete(t); R.wait(22); R.laid.set(t, { at: `@${Math.round(R.x(who) + (R.st.get(who)?.face ?? 1) * 72)},${ROW}`, dx: 0 });
  },
  hit: ({ who, to, thing, text, R }) => { const t = to ?? R.pieceIn(text); if (thing) R.hold(who, thing); if (!t) return false; if (R.st.has(t)) R.nearWho(who, t); else R.nearPiece(who, t); R.step(who, 9, "hold", "self.wave"); R.step(who, 20, "press", R.st.has(t) ? `${t}.shoulder` : t, { amount: 2 }); R.shake(); if (thing && /ছিটকে|slips?|flies/i.test(text)) { R.act("drop", { who, thing }); R.S.held.delete(thing); R.wait(14); } },
  kick: ({ who, to, thing, R }) => { const t = thing ?? "football"; if (!thing) R.S.make({ id: "football", what: "a football", height: 0.22 }); if (R.laid.has(t)) R.near(who, R.pointOf(t), 90); R.wait(10); R.act("kick", { who, thing: t, to: to ?? "off", result: to ? "hit" : "miss" }); R.wait(26); },
  "pick-up": ({ who, thing, text, R }) => {
    const t = thing ?? R.thingIn(text); if (!t) return false; const on = R.S.worn.get(t);
    if (R.pocketed.delete(t)) { R.step(who, 11, "reach", "self.pocket"); R.hold(who, t); R.step(who, 22, "hold", "self.front"); return; }
    if (/telephone|টেলিফোন/i.test(R.wordsOf(t)) && /রিসিভার|কানে|receiver|\bear\b/i.test(text)) { if (!R.where(t)) R.lay(t, R.homeOf(t), R.lim); R.nearThing(who, t); R.step(who, 13, "grip", t); R.S.make(HANDSET); R.hold(who, HANDSET.id); R.step(who, 12, "reach", "self.ear"); R.step(who, 30, "hold", "self.ear"); return; }
    if (on && on !== who) { R.nearWho(who, on); R.step(who, 14, "grip", `${on}.hair`, { part: "graspers" }); R.wear(on, t, false); R.hold(who, t); R.step(who, 16, "pull", `${on}.hair`, { part: "graspers" }); return; }
    if (/পকেট|pocket/i.test(text)) { R.step(who, 11, "reach", "self.pocket"); R.hold(who, t); R.step(who, 22, "hold", "self.front"); return; }
    if (R.holder(t) === who) { R.step(who, 10, "reach", "self.front"); } else { if (!R.where(t)) R.lay(t, R.homeOf(t), R.lim); R.take(who, t); }
    if (/কানে|\bear\b/i.test(text)) R.step(who, 30, "hold", "self.ear"); else if (/চোখের সামনে|\beyes?\b/i.test(text)) R.step(who, 24, "hold", "self.face", { path: [[70, 20], [70, 20]] }); else R.step(who, 16, "hold", "self.front");
    if (/খাম.*বের|takes? out/i.test(text)) { const e = R.thingIn(text.replace(/বয়াম|বয়াম/g, "")); if (e && e !== t) { R.putDown(who, t, R.surface()); R.hold(who, e); R.step(who, 14, "hold", "self.wave"); } }
  },
  hold: ({ who, to, thing, text, R }) => {
    const t = thing ?? (/হাত|ওড়না|ওড়না|আঁচল|\bhand\b|sleeve/i.test(text) && !/উঁচু|\bup\b/i.test(text) ? undefined : R.thingIn(text));
    if (!t || (to && /হাত ধরে|(?:হাত|ওড়না\S*|ওড়না\S*).*(?:ধর|আঁকড়|আঁকড়|চেপে|টান)/.test(text) && !thing)) {
      const o = to ?? R.namedIn(text, who); if (!o) return false; const os = R.st.get(o), ms = R.st.get(who);
      if (ms?.high && /টান|pull/i.test(text)) { R.near(o, { x: R.x(who), y: ROW }, 250, who); const f0 = R.g; R.steps.push({ f: f0 - 8, n: 34, who: o, do: "hold", target: "up", part: "grasper2", amount: 0 });
        // they scramble up a little, the hand catches theirs, and up they go
        R.go(o, R.piece("tree") ? "tree.branch2" : "tree.branch", "pulled", "sit"); const end = R.g; R.key(o, { face: R.x(who) < R.x(o) || R.x(who) > 540 ? -1 : 1 }, f0 + 1); R.g = f0 + Math.max(2, Math.round((end - f0) * 0.46 - 18 * R.hurry)); R.step(who, 18, "reach", `${o}.hand`); R.step(who, 16, "pull", `${o}.hand`); R.g = Math.max(end, R.g); const q = R.st.get(o); if (q) { q.sit = true; q.high = true; } return; }
      if (!/টান|pull/i.test(text)) { R.free(who); R.free(o); } R.nearWho(who, o, 200); const part = /ওড়না|ওড়না|আঁচল|কোনা|sleeve|scarf/i.test(text) ? (R.arm(who) < 1 ? "hand" : "sleeve") : "hand";
      if (part === "hand" && !os?.high && !R.S.held.size || part === "hand" && ![...R.S.held.values()].includes(o)) R.meet(o, who, 46); R.step(who, 12, "reach", `${o}.${part}`); if (os?.high) { R.step(who, 12, "hold", `${o}.${part}`); R.go(o, `@${Math.round(R.x(who) + (R.x(who) > 540 ? -230 : 230))},${ROW}`, "leap"); R.face(o, R.x(who)); return; }
      R.step(who, 34, "hold", `${o}.${part}`, /দুই হাত|both hands/i.test(text) ? { part: "graspers" } : {}); return;
    }
    const by = R.holder(t); if (by && by !== who) { R.nearWho(who, by, 200); R.step(who, 10, "grip", `${by}.hand`); } else if (!by && (R.laid.has(t) || R.layout.placed.some((p) => p.thing === t))) R.take(who, t);
    if (!R.S.worn.has(t)) R.hold(who, t);
    if (/বিছিয়ে|বিছিয়ে|\bspreads?\b/i.test(text)) { R.putDown(who, t); return; }
    if (to && R.S.people.has(to)) { const at = /কান|\bear\b/i.test(text) ? "ear" : /মুখ|\bmouth\b|\bface\b/i.test(text) ? "mouth" : /চোখ|\beyes?\b/i.test(text) ? "eyes" : /গুঁজ|হাতে/.test(text) ? "hand" : "front"; R.nearWho(who, to); R.step(who, 14, "reach", `${to}.${at}`); if (at === "hand") { R.act("give", { who, thing: t, to }); R.S.held.set(t, to); R.wait(14); return; } R.step(who, 32, "hold", `${to}.${at}`); return; }
    R.step(who, 12, "reach", /উঁচু|\bup\b|high/i.test(text) ? "up" : /দূরে|away/i.test(text) ? "ahead" : /বুকের|chest/i.test(text) ? "self.chest" : /মুখ ঢুকিয়ে|মুখ ঢুকিয়ে|\binside\b/i.test(text) ? "self.face" : "self.front");
    R.step(who, 30, "hold", /উঁচু|\bup\b|high/i.test(text) ? "up" : /দূরে|away/i.test(text) ? "ahead" : /বুকের|chest/i.test(text) ? "self.chest" : /মুখ ঢুকিয়ে|মুখ ঢুকিয়ে|\binside\b/i.test(text) ? "self.face" : "self.front");
  },
  point: ({ who, to, thing, text, R }) => { let t = to && R.S.people.has(to) ? `${to}.face` : thing ?? (R.namedIn2(text, who) ? `${R.namedIn2(text, who)}.face` : R.pieceIn(text)) ?? "ahead"; if (thing && !R.where(thing)) R.lay(thing, R.homeOf(thing), R.lim); if (/ফ্যান|ওপরে|উপরে|\bup\b/i.test(text)) t = "up"; const cane = /বেত|\bcane\b|stick/i.test(text); if (cane) { R.S.make({ id: "cane", what: "a thin cane", height: 0.4, parts: [part("line", 50, 50, 96, 4, "#a9713f", { thick: 6, rot: 90, role: "body" })] }); R.hold(who, "cane"); R.nearThing(who, thing ?? t); R.step(who, 10, "reach", t); R.step(who, 24, "press", t, { amount: 3 }); return; } R.step(who, 12, "reach", t, { amount: 0 }); R.step(who, 32, "reach", t, { amount: 0 }); },
  wave: ({ who, thing, R }) => { if (thing) { R.hold(who, thing); R.step(who, 10, "reach", "self.wave"); R.step(who, 36, "wipe", "self.wave", { amount: 1.2 }); } else { R.key(who, { pose: "wave", mood: "happy" }); R.step(who, 40, "wipe", "self.wave", { amount: 0.8 }); R.key(who, { pose: "stand" }); } },
  look: ({ who, to, thing, text, R }) => {
    if (/খালি আঙুল|নিজের .*(?:হাত|আঙুল)|ঘড়ি|ঘড়ি|own (?:hand|finger)|\bwatch\b/i.test(text)) { for (const [t, w] of [...R.S.worn]) if (w === who && wornKindOf(R.wordsOf(t)) === "ring" && /খালি|empty|bare/i.test(text)) R.wear(who, t, false); R.step(who, 12, "reach", "self.front"); R.step(who, 34, "hold", "self.front"); R.back(34); R.step(who, 34, "look", "self.front"); const o = R.others(who)[0]; if (o && /ছেড়ে|ছেড়ে|lets? go/i.test(text)) R.wait(4); return; }
    if (/ঝোপ|তলায়|তলায়|গর্ত|মাথা ঢুকি|উঁকি|\bunder\b|\binside\b|\bpeek/i.test(text)) { const p = R.pieceIn(text) ?? R.layout.placed.find((q) => q.def.row === "back")?.id; if (/হাঁটু|kneel/i.test(text)) { if (p) R.nearPiece(who, p); R.step(who, 40, "kneel"); R.back(34); R.step(who, 32, "look", p ? `${p}.under` : "down"); } else R.search(who, p); return; }
    if (thing && R.holder(thing) === who) { R.step(who, 12, "reach", "self.front"); R.step(who, 24, "turn", "self.front", { amount: 0.5 }); R.back(24); R.step(who, 24, "look", "self.hand"); return; }
    if (/আঙুল তোল|\bpoints?\b/i.test(text)) { const t = thing ?? "ahead"; if (thing && !R.where(thing)) R.lay(thing, R.homeOf(thing), R.lim); if (thing && R.laid.get(thing)?.wall && Math.abs(R.pointOf(thing).x - R.x(who)) < 200) R.nearThing(who, thing); R.step(who, 12, "reach", t, { amount: 0 }); R.step(who, 36, "move", t, { path: [[-90, -40], [60, 60], [110, -70], [-40, 30]], amount: 0 }); return; }
    const o = to ?? (/নিচে|\bdown\b/i.test(text) ? undefined : R.namedIn2(text, who));
    const t = /থুতনি উঁচু|\bchin\b/i.test(text) ? "up" : /পেছনে|পিছনে|\bbehind\b|\bback\b/i.test(text) ? "behind" : /নিচে|\bdown\b/i.test(text) ? "down" : o ? `${o}.face` : thing ?? R.pieceIn(text) ?? R.thingIn(text) ?? "ahead";
    if (thing && t === thing && !R.where(thing)) R.lay(thing, R.homeOf(thing), R.lim); R.step(who, 40, "look", t);
  },
  hide: ({ who, thing, text, R }) => {
    if (/কানে আঙুল|ears?\b/i.test(text)) { R.step(who, 10, "reach", "self.ear", { part: "graspers" }); R.step(who, 40, "hold", "self.ear", { part: "graspers" }); return; }
    if (thing) { const h = R.holder(thing), sf = R.pieceIn(text) ?? R.surface(); if (h && h !== who) { R.nearWho(who, h, 200); R.meet(h, who, 12); R.step(who, 10, "grip", `${h}.hand`); R.hold(who, thing); } else R.take(who, thing); if (sf) { R.nearPiece(who, sf); R.step(who, 14, "reach", `${sf}.under`); R.hold(who, null, thing); R.lay(thing, `@${Math.round(R.pointOf(sf).x)},${FLOOR + 235}`); } else { R.step(who, 14, "reach", "self.back"); R.hold(who, null, thing); } R.wait(6); return; }
    const p = R.pieceIn(text) ?? R.layout.placed.find((q) => R.spot(`${q.id}.hide`))?.id; if (p && R.spot(`${p}.hide`)) { R.up(who); R.go(who, `${p}.hide`, "run"); R.key(who, { pose: "leanIn" }); R.wait(10); return; }
    if (p && R.spot(`${p}.under`)) { R.go(who, `${p}.under`); R.key(who, { pose: "hide" }); return; } return false;
  },
  knock: ({ who, thing, text, R }) => {
    let on = R.pieceIn(text); if (thing && wornKindOf(R.wordsOf(thing)) === "ring") { if (R.S.worn.get(thing) !== who) R.wear(who, thing, true); on ??= R.surface(); } else if (thing && !on) { if (!R.where(thing)) R.lay(thing, R.homeOf(thing), R.lim); on = thing; } on ??= R.piece("door")?.id ?? R.surface(); if (!on) return false;
    R.nearThing(who, on); R.step(who, 10, "reach", on, /দুই হাত|both/i.test(text) ? { part: "graspers" } : {}); if (R.piece(on)?.def.can?.includes("knock" as never)) R.sets.push({ f: R.g + 3, k: { piece: on, knock: 1 } }); R.step(who, 30, "press", on, { amount: 3, ...(/দুই হাত|both/i.test(text) ? { part: "graspers" } : {}) });
  },
  eat: ({ who, thing, R }) => { if (thing) R.take(who, thing); R.step(who, 12, "reach", "self.mouth"); R.step(who, 16, "hold", "self.mouth"); R.step(who, 10, "reach", "self.front"); R.step(who, 12, "reach", "self.mouth"); R.step(who, 12, "hold", "self.mouth"); },
  drink: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(text); if (t) R.hold(who, t); R.key(who, { mood: "happy" }); R.step(who, 14, "reach", "self.mouth"); R.step(who, 30, "hold", "self.mouth"); },
  call: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(`${text} ফোন`); if (t) R.hold(who, t); R.step(who, 12, "reach", "self.ear"); R.step(who, 36, "hold", "self.ear"); },
  type: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(`${text} ফোন`); if (t) R.hold(who, t); R.step(who, 10, "reach", "self.front", { part: "graspers" }); R.step(who, 36, "press", "self.front", { part: "graspers", amount: 6 }); },
  dance: ({ who, R }) => { for (let i = 0; i < 4; i++) { R.key(who, { pose: i % 2 ? "cheer" : "swing", mood: "happy", face: i % 2 ? 1 : -1 }); R.wait(13); } R.key(who, { pose: "stand" }); },
  hug: ({ who, to, text, R }) => { const o = to ?? R.namedIn(text, who); if (!o) return false; R.hug(who, o); },
};
/** where a walk of somebody already in the scene starts: the free side of the stage, so a speaker stays in the picture; else from outside */
const fromSide = (R: Run, who: string, left: boolean) => { const x = left ? 110 : W - 110; return R.others(who).some((q) => Math.abs(q.x - x) < 290) ? (left ? "offLeft" : "offRight") : `@${x},${ROW}`; };
function walkOff(who: string, to: string | undefined, text: string, R: Run, by?: ActorKey["by"]) {
  const k0 = R.keys.length;
  if (/পা টিপে|tiptoe|sneak/i.test(text)) R.key(who, { mood: "nervous" });
  if (by === "back") { const o = R.others(who)[0]?.x ?? 540, steps = R.layout.placed.find((p) => p.thing === "stonesteps"); if (steps) { R.go(who, `${steps.id}.top`, "back"); return; } const x = o > R.x(who) ? Math.max(100, R.x(who) - 260) : Math.min(W - 100, R.x(who) + 260); R.go(who, `@${Math.round(x)},${ROW}`, "back"); return; }
  if (/পিছে|পেছন পেছন|বেরিয়ে|বেরিয়ে|সিঁড়ির দিকে|সিঁড়ির দিকে|\bafter (?:him|her|them)\b|\baway\b|\bout\b/i.test(text)) { R.exit(who, by === "run"); return; }
  if (/ঢোকে|ঢুকে|\binto the\b/i.test(text)) { R.enter(who, by === "run", text); return; }
  const o = to && R.S.people.has(to) ? to : undefined, t = o ?? R.pieceIn(text) ?? (to ? R.thingIn(to) ?? R.pieceIn(to) : undefined) ?? R.namedIn2(text, who) ?? [R.thingIn2(text)].find((x) => x && R.holder(x) !== who);
  const s = R.st.get(who), fresh = !s || s.out || (R.g - R.lim < 14 && !R.S.seen.has(who));
  if (fresh) { R.st.delete(who); const off = R.others(who).some((q) => q.x < 420) ? "offRight" : "offLeft"; R.key(who, { at: off, pose: "stand" }, R.lim); R.st.set(who, { at: off, sit: false, face: off === "offLeft" ? 1 : -1 }); }
  else if (t && !s.high && Math.abs(R.x(who) - (R.S.people.has(t) ? R.x(t) : R.pointOf(t).x)) < 420 && R.g - R.lim < 40) { const at = fromSide(R, who, (R.S.people.has(t) ? R.x(t) : R.pointOf(t).x) > 540); R.key(who, { at, pose: "stand" }, R.lim); s.at = at; s.sit = false; }
  if (t && R.S.people.has(t)) R.nearWho(who, t, ARM, by); else if (t) R.nearThing(who, t, by);
  else { const x = fresh ? R.spot(R.home(who))!.x : R.x(who) > 540 ? 200 : 880; const o2 = R.others(who).some((p) => Math.abs(p.x - x) < 200); R.up(who); R.go(who, o2 ? R.home(who) : `@${Math.round(x)},${ROW}`, by); }
  if (!R.keys.slice(k0).some((k) => k.k.walk)) { const at = fromSide(R, who, !R.others(who).some((q) => q.x < R.x(who))), to2 = R.st.get(who)!.at; R.key(who, { at, pose: "stand" }, R.lim); R.st.get(who)!.at = at; R.go(who, to2, by); }
  if (/নাক ঠেক|\bnose\b/i.test(text)) R.step(who, 26, "lean", "ahead", { amount: 0.55 });
}
interface Run { act(kind: string, a: Record<string, unknown>): void; shake(): void; namedIn2(text: string, not: string): string | undefined; thingIn2(text: string): string | undefined }
Run.prototype.act = function (this: Run, kind: string, a: Record<string, unknown>) { this.actions.push({ f: this.g, a: { kind, ...a } }); };
Run.prototype.shake = function (this: Run) { this.S.shakes.push(this.g); };
/** somebody the words really name (no guess) */
Run.prototype.namedIn2 = function (this: Run, text: string, not: string) { return this.S.cast.find((x) => x.id !== not && this.st.has(x.id) && !this.st.get(x.id)!.out && x.name.split(/\s+/).some((w) => w.length > 2 && text.includes(w.slice(0, Math.max(3, w.length - 1)))))?.id; };
/** a thing of the story the words name, never one made up for them */
Run.prototype.thingIn2 = function (this: Run, text: string) { return [...this.S.things.values()].find((th) => !th.creature && THING_BN.some(([en, bn]) => en.test(`${th.id} ${th.what}`) && bn.test(text)))?.id; };

/** What lasts over the whole reel: who holds and wears what, and the things made for the actions. */
class Studio {
  /** whose head a wig came off */ wigOf = new Map<string, string>();
  held = new Map<string, string>(); worn = new Map<string, string>(); seen = new Set<string>(); shakes: number[] = [];
  things: Map<string, Thing>; people: Set<string>; beasts: Set<string>; cast: { id: string; name: string }[];
  constructor(readonly t: SceneTimeline, actors: Set<string>) {
    this.things = new Map((t.things ?? []).map((x) => [x.id, x]));
    this.beasts = new Set((t.things ?? []).filter((x) => x.creature || x.voice || actors.has(x.id)).map((x) => x.id));
    this.cast = [...(t.characters ?? []).map((c) => ({ id: c.id, name: c.name || c.id })), ...[...this.beasts].map((id) => ({ id, name: id }))];
    this.people = new Set(this.cast.map((c) => c.id));
  }
  make(x: { id: string; what: string; height: number; parts?: unknown[] }) { if (this.things.has(x.id)) return; const base = { id: x.id, what: x.what, height: x.height, motion: "still", seeThrough: 0, glow: null, repeat: null, voice: "", parts: [] } as unknown as Thing; this.things.set(x.id, x.parts ? { ...base, parts: x.parts as Thing["parts"] } : { ...(libraryThing(base) ?? base), height: x.height }); }
}

/** a listed thing with its real size, and a drawing when nothing good draws it */
function realThing(t: Thing): Thing {
  const worn = dressThing(t); if (worn !== t) return worn;
  if (t.creature || t.voice) return t;
  const w = `${t.id} ${t.what}`, r = REAL.find((x) => x.re.test(w)), d = DRAWN.find((x) => x.re.test(w) && !x.not?.test(w)), plain = !t.prop && t.parts.length <= 6;
  const own = d && (plain || /trophy|measuring tape|iron rod|painting|paper note|taka|bank|bulb|telephone/i.test(w));
  return { ...t, height: r?.h ?? (own ? d.height : t.height > 0.29 && t.height < 0.35 ? 0.24 : t.height), ...(own ? { parts: d.parts as unknown as Thing["parts"], prop: undefined, repeat: undefined, height: r?.h ?? d.height } : {}) };
}

/** the staging of a script that says what people do, with every action on it (see the top of this file) */
/** the director's own small steps for a scene (blocking.ts), checked: known kinds, people who are there, targets that exist */
export type ToldStep = { at?: number; for?: number; who?: string; do?: string; target?: string };
export function readSteps(raw: readonly ToldStep[] | undefined, known: (id: string) => boolean): { at: number; d: number; who: string; do: StepKind; target?: string }[] {
  const PARTS = /^(?:hand|handF|shoulder|head|face|pocket|back|chest|mouth|front|ear|cheek|forehead|foot|sleeve|hair|eyes|handle|under)$/;
  return (raw ?? []).flatMap((s) => {
    const kind = (s.do ?? "").toLowerCase() as StepKind, who = (s.who ?? "").toLowerCase(), target = s.target?.trim().toLowerCase() || undefined, [id, part] = (target ?? "").split(".");
    if (!(STEP_KINDS as readonly string[]).includes(kind) || !known(who)) return [];
    if (target && !(id === "self" || known(id)) || part && !PARTS.test(part)) return [];
    return [{ at: Math.max(0, Math.min(0.95, s.at ?? 0)), d: Math.max(0.05, Math.min(0.4, s.for ?? 0.15)), who, do: kind, ...(target ? { target } : {}) }];
  }).sort((a, b) => a.at - b.at).slice(0, 8);
}

export function stageActs(staging: Staging, t: SceneTimeline, opts: { dry?: boolean; steps?: Map<number, ToldStep[]> } = {}): { staging: Staging; things: Thing[]; gaps: Gap[] } {
  const had = t.scenes.some((s) => s.acts?.length || s.reacts?.length);
  if (!had || !staging.shots.length) return { staging, things: t.things ?? [], gaps: [] };
  const own = (sh: Shot | undefined) => { const x = sh as unknown as Record<string, unknown> | undefined; return !!(x && (x.travel || x.fp || x.combat || x.comic || x.panels || x.feed || x.cctv)); };
  const acting = new Set(t.scenes.flatMap((s) => (s.acts ?? []).map((a) => a.who)));
  const S = new Studio(t, acting), gaps: Gap[] = [], meta = computeTimelineMeta(t, null), N = meta.sceneFrames, starts: number[] = [];
  N.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
  for (const [id, th] of S.things) S.things.set(id, S.beasts.has(id) ? th : realThing(th));
  // a news screen, a chat or a season's greeting nobody wrote would stand in front of a story that is acted out
  const shots = staging.shots.map((s) => { const x = { ...s } as Shot & { screenKit?: unknown; show?: unknown; overlay?: { id?: string }[] }; delete x.screenKit; delete x.show; if (x.overlay) { x.overlay = x.overlay.filter((o) => o.id !== "dress"); if (!x.overlay.length) delete x.overlay; } return x as Shot; }), sets = staging.sets.map((s) => ({ ...s, pieces: [...s.pieces] }));
  const thingOf = (v: string | undefined) => { if (!v) return undefined; const k = v.toLowerCase(); return S.things.has(v) ? v : S.things.has(k) ? k : [...S.things.values()].find((x) => x.what.toLowerCase().includes(k))?.id; };
  const readActs = (i: number) => (t.scenes[i].acts ?? []).map((a) => ({ ...a, thing: thingOf(a.thing), to: a.to && S.people.has(a.to.toLowerCase()) ? a.to.toLowerCase() : a.to }));
  const textOf = (i: number) => (t.scenes[i].acts ?? []).map((a) => a.text ?? "").join(" ");
  // ── how each new picture finds its people ──
  const own1 = (i: number) => { let s = ` ${t.scenes[i].shot ?? ""} `; for (const a of t.scenes[i].acts ?? []) for (const x of (a.text ?? "").match(/[^।.!?]+[।.!?]*/g) ?? []) if (x.trim().length > 3) s = s.replace(x.trim(), " "); return s.replace(/Heard:.*$/s, "").replace(/On screen:.*$/s, ""); };
  const pics = t.scenes.map((sc, i) => { const s = own1(i).trim(); if (!s || s.startsWith("(")) return undefined; return readPicture(s, S.cast.map((c) => ({ ...c, age: t.characters?.find((x) => x.id === c.id)?.age })), sc.present ?? [...new Set([...(sc.cast ?? []).map((c) => c.who), ...(sc.acts ?? []).map((a) => a.who)])]); });
  /** what the last picture of the same section said, for a shot that goes on in it */
  const picAt = (i: number) => { for (let k = i; k >= 0; k--) { if (pics[k]) return pics[k]!.filter((x) => !t.scenes.slice(k, i).some((s) => s.acts?.some((a) => a.who === x.who || a.to === x.who))); if ((t.scenes[k].place?.kind ?? "") !== (t.scenes[Math.max(0, k - 1)].place?.kind ?? "")) return undefined; } return undefined; };
  const sectionActs = (i: number) => { const out = [...(t.scenes[i].acts ?? [])]; for (let k = i + 1; k < t.scenes.length && !pics[k]; k++) out.push(...(t.scenes[k].acts ?? [])); return out; };
  // ── the places: what the actions touch has to be there; things in a pocket or a hand do not stand on the floor ──
  const detailOf = (i: number) => (t.scenes[i].place as { detail?: string } | null | undefined)?.detail ?? "";
  sets.forEach((set, si) => {
    const mine = shots.map((sh, i) => ((sh.set ?? 0) === si ? i : -1)).filter((i) => i >= 0), text = mine.map(textOf).join(" "), seen = `${text} ${mine.map((i) => t.scenes[i].shot ?? "").join(" ")}`;
    set.pieces = set.pieces.filter((p) => p.kind !== "thing" || !p.thing || (S.things.get(p.thing)?.height ?? 1) >= SMALL && REAL.find((r) => r.re.test(`${p.thing} ${S.things.get(p.thing!)?.what}`))?.home !== "wall");
    // a box with a word on it, made where nobody could design the piece, helps no story that says what people do
    set.pieces = set.pieces.filter((p) => { const b = p.build ? (t.builds ?? []).find((x) => x.id === p.build) as { parts?: { label?: string; color?: string }[] } | undefined : undefined; return !(b && b.parts?.length === 2 && b.parts[0].label && b.parts[0].color === "#c99a66"); });
    // a lift is four steel walls and a door, not a street
    if (mine.length && mine.every((i) => /লিফট\S* ভে?তর|(?:inside|in) (?:a|the) (?:lift|elevator)/i.test(detailOf(i)))) { Object.assign(set, { place: "room", wall: "#b4bcc5", floor: "#747b84", backdrop: "none" }); delete (set as { recipe?: unknown }).recipe; set.pieces = [{ id: "door", kind: "door", x: 84 }]; }
    // a railway carriage has wooden benches to sit on, one each side
    const carriage = mine.length > 0 && mine.every((i) => /ট্রেনের? \S*কামরা|ট্রেনের ভে?তর|(?:train|railway) (?:carriage|compartment)|inside (?:a|the) train/i.test(detailOf(i)));
    if (carriage) { set.pieces = [{ id: "bench", kind: "bench", x: 26 }, { id: "bench2", kind: "bench", x: 76 }]; }
    const used = new Set<string>(); for (const i of mine) for (const a of readActs(i)) { if (a.thing) used.add(a.thing); }
    const fitting = (kind: string) => PIECES[kind] && (PIECES[kind].where === "any" || PIECES[kind].where === set.place);
    const want: SetPlan["pieces"] = [];
    const add = (id: string, kind: string, thing?: string) => { if (!want.some((p) => p.id === id)) want.push({ id, kind, x: 50, ...(thing ? { thing, height: S.things.get(thing)?.height } : {}) }); };
    for (const th of S.things.values()) if (used.has(th.id) && REAL.find((r) => r.re.test(`${th.id} ${th.what}`))?.home === "stand") add(th.id, "thing", th.id);
    for (const n of NEEDS) { if (!n.re.test(text) || want.some((p) => p.id === n.id)) continue; const kind = fitting(n.kind) ? n.kind : n.out && fitting(n.out) ? n.out : undefined; const there = set.pieces.find((p) => p.kind === kind || p.id === n.id); if (there) want.push({ ...there, id: n.id }); else if (kind) add(n.id, kind); }
    if (set.place === "outdoor" && /ট্যাংক|\btank\b/i.test(seen)) { S.make(TANK); add(TANK.id, "thing", TANK.id); }
    if (/ধাপ|\bsteps\b/i.test(text)) { S.make(STEPS3); add(STEPS3.id, "thing", STEPS3.id); }
    if ([...used].some((u) => REAL.find((r) => r.re.test(`${u} ${S.things.get(u)?.what}`))?.home === "table") && !want.some((p) => /table|counter|bench|desk/.test(p.kind)) && !set.pieces.some((p) => /table|counter|bench|desk|stall/.test(p.kind))) add("table", fitting("table") ? "table" : "bench");
    if (!want.some((p) => /bed|bench|chair|table|sofa/.test(p.kind)) && mine.some((i) => (t.scenes[i].acts ?? []).some((a) => a.do === "sit" && !FLOORW.test(a.text ?? "")))) add("chair", "chair");
    // …and what the pictures find people on
    for (const i of mine) for (const x of pics[i] ?? []) { const k = x.pose === "sleep" && !x.at ? "bed" : x.at; if (!k || !["bed", "chair", "bench", "table"].includes(k) || (x.pose === "kneel")) continue; const alike = k === "chair" ? /bench|chair|sofa/ : new RegExp(k === "table" ? "table|counter|desk" : k); if (![...want, ...set.pieces].some((p) => alike.test(p.kind) || p.id === k)) { const n = NEEDS.find((q) => q.id === k)!; add(k, fitting(n.kind) ? n.kind : n.out && fitting(n.out) ? n.out : n.kind); } else { const p = set.pieces.find((q) => q.kind === k); if (p && !want.some((q) => q.id === p.id)) want.push(p); } }
    // the stage is about three metres wide: what is used most is kept when not everything fits
    const uses = (p: { id: string; kind?: string; thing?: string }) => mine.reduce((n, i) => n + (pics[i] ?? []).filter((x) => x.pose !== "kneel" && (x.at === p.id || x.at === p.kind)).length * 3 + readActs(i).reduce((k, a) => { const w = NEEDS.find((x) => x.id === p.id)?.re; return k + (a.thing && a.thing === p.thing ? 2 : 0) + (w?.test(a.text ?? "") ? (/^(?:sit|jump|stand|hide)$/.test(a.do) ? 3 : 1) : 0); }, 0), p.id === "door" ? 0.5 : 0);
    want.sort((p, q) => uses(q) - uses(p));
    const rest = set.pieces.filter((p) => !want.some((q) => q.id === p.id || (q.kind === p.kind && p.kind !== "thing")));
    const all = [...want, ...rest], back = all.filter((p) => (PIECES[p.kind]?.row ?? "back") === "back");
    // a doorway at a side, what is worked at in the middle, the rest shared out
    const slots = [50, 84, 16, 50]; back.forEach((p) => { p.x = -1; }); const door = back.find((p) => p.id === "door"); if (door) { door.x = back.length === 1 ? 82 : 86; slots.splice(slots.indexOf(84), 1); } const tree = back.find((p) => p.kind === "tree"); if (tree) { tree.x = 18; slots.splice(slots.indexOf(16), 1); }
    back.forEach((p) => { if (p.x < 0) p.x = slots.shift() ?? 50; });
    set.pieces = all;
  });
  // three on the stage of whom two are animals as long as they are tall: a size smaller, so each has a face of its own
  if (t.scenes.some((s) => { const p = s.present ?? (s.cast ?? []).map((c) => c.who); return p.length >= 3 && p.filter((w) => S.beasts.has(w)).length >= 2; })) for (const w of S.beasts) { const b = S.things.get(w); if (b && b.height > 0.7) S.things.set(w, { ...b, height: Math.round((b.height > 0.88 ? 0.62 : b.height * 0.7) * 100) / 100 }); }
  const heights = Object.fromEntries([...S.things.values()].map((x) => [x.id, x.height]));
  // ── who wears what when the reel opens: whoever's worn thing the story takes off them ──
  const wearStart: WearKey[] = [];
  const flat = t.scenes.flatMap((s, i) => readActs(i).map((a) => ({ ...a, i, text: a.text ?? "" })));
  for (const th of S.things.values()) {
    const kind = S.beasts.has(th.id) ? null : wornKindOf(`${th.id} ${th.what}`); if (!kind || kind === "bag") continue;
    const l = flat.map((a, n) => ({ ...a, n })).filter((a) => a.thing === th.id), first = l[0]; let who: string | undefined;
    const falls = flat.find((a) => /পরচুলা.*খুলে|wig .*(?:falls|slips|flies)/i.test(a.text) && !a.thing);
    if (kind === "wig" && falls && !/black|কালো/i.test(th.what)) who = falls.who;
    else if (first?.do === "pick-up" && /খুলে|takes? off|lifts? off/i.test(first.text)) who = flat[first.n - 1]?.who;
    else if (kind === "wig" && first?.do === "pick-up") who = flat.slice(0, first.n).reverse().find((a) => a.who !== first.who)?.who;
    else if (kind === "ring") who = (l.find((a) => a.do === "knock" || /পরা|wear/i.test(a.text)) ?? flat.find((a) => /আংটি পরা/.test(a.text)))?.who;
    if (who && kind === "wig") S.wigOf.set(th.id, who);
    if (who && S.people.has(who)) { S.worn.set(th.id, who); wearStart.push({ t: 0, who, kind, on: true, thing: th.id }); }
    else if (first && /চোখে দে|পরে নে|puts? .*on/i.test(first.text)) wearStart.push({ t: 0, who: first.who, kind, on: false, thing: th.id });
  }
  // ── the runs of shots in one place ──
  const badge = new Map<number, { size: CamKey["size"]; on?: string }>(), beats = new Map<number, { f: number; n: number; who: string; big: boolean; on?: string }[]>();
  for (let a = 0; a < shots.length; ) {
    let b = a; while (b + 1 < shots.length && (shots[b + 1].set ?? 0) === (shots[a].set ?? 0)) b++;
    const run = Array.from({ length: b - a + 1 }, (_, k) => a + k); const from = a; a = b + 1;
    if (run.some((i) => own(shots[i])) && !run.some((i) => t.scenes[i].acts?.length)) continue;
    const layout = layoutSet(sets[shots[from].set ?? 0], heights, (t.builds ?? []) as never), R = new Run(S, layout, run);
    const up = run.map((i) => `${t.scenes[i].shot ?? ""} ${textOf(i)}`).join(" ");
    R.lim0 = starts[from]; let sceneNow = from; R.missed = (who, why) => { gaps.push({ scene: sceneNow, who, do: "picture", why }); };
    // things that live in this place are there from its first moment
    for (const i of run) for (const x of readActs(i)) if (x.thing && !S.held.has(x.thing) && !S.worn.has(x.thing) && !R.where(x.thing)) { const home = REAL.find((r) => r.re.test(R.wordsOf(x.thing!)))?.home, first = run.flatMap((j) => readActs(j)).find((y) => y.thing === x.thing)!; if (home === "wall" || home === "table" && !/^(?:drop|give|throw|hold|drink|exit|wave)$/.test(first.do) || first.do === "pick-up" && !/পকেট|pocket/i.test(first.text ?? "") || (home === "floor" && first.do !== "give")) { if (wornKindOf(R.wordsOf(x.thing)) === null || first.do === "pick-up" && !wearStart.some((w) => w.thing === x.thing && w.on)) R.lay(x.thing, R.homeOf(x.thing), starts[from]); } }
    for (const i of run) {
      const sc = t.scenes[i], s0 = starts[i], n = N[i], acts = readActs(i), old = shots[i].actors ?? {}, seen = `${sc.shot ?? ""} ${sc.voiceover ?? ""}`;
      const save = { keys: R.keys.length, steps: R.steps.length, actions: R.actions.length, sets: R.sets.length, wears: R.wears.length, lights: R.lights.length, lays: R.lays.length, shakes: S.shakes.length, gaps: gaps.length };
      const snap = () => ({ st: new Map([...R.st].map(([k, v]) => [k, { ...v }])), laid: new Map([...R.laid].map(([k, v]) => [k, { ...v }])), held: new Map(S.held), worn: new Map(S.worn), seen: new Set(S.seen) });
      const base = snap(), list: NonNullable<ReturnType<typeof beats.get>> = [];
      const play = (hurry: number, lead: number, air: number) => {
        for (const k of ["keys", "steps", "actions", "sets", "wears", "lights", "lays"] as const) (R[k] as unknown[]).length = save[k];
        S.shakes.length = save.shakes; gaps.length = save.gaps; list.length = 0; badge.delete(i);
        R.st = new Map([...base.st].map(([k, v]) => [k, { ...v }])); R.laid = new Map([...base.laid].map(([k, v]) => [k, { ...v }])); S.held = new Map(base.held); S.worn = new Map(base.worn); S.seen = new Set(base.seen);
        R.hurry = hurry; R.lim = s0; R.g = s0; sceneNow = i;
        // who is here: the cast of the scene, whoever speaks or does something, and whoever was here before
        const enters = new Set(acts.filter((x) => x.do === "enter").map((x) => x.who)), here = new Set<string>();
        for (const x of acts) { here.add(x.who); if (x.to && S.people.has(x.to)) here.add(x.to); } const seenHere = sc.present; if (sc.speaker && S.people.has(sc.speaker) && !sc.narrated && (!seenHere || seenHere.includes(sc.speaker))) here.add(sc.speaker); for (const x of sc.reacts ?? []) if (!seenHere || seenHere.includes(x.who)) here.add(x.who);
        // the script's own list of who is in the picture, when it gives one: whoever is not on it has gone, or is only a voice
        if (seenHere) { for (const w of seenHere) if (here.size < 5) here.add(w); } else { for (const c of sc.cast ?? []) if (here.size < 4) here.add(c.who); if (!here.size) for (const w of Object.keys(old)) here.add(w); }
        for (const [w, st] of R.st) if (!st.out && (seenHere || here.size >= 4) && !here.has(w)) { R.key(w, { at: "off" }, s0); st.out = true; }
        const outside = new Set(acts.filter((x) => /দরজার ওপাশ|লিফটে|other side of the door/i.test(x.text ?? "")).map((x) => x.who));
        for (const w of here) {
          if (!S.people.has(w)) continue; const st = R.st.get(w);
          if (st && !st.out) { R.key(w, { pose: st.lie ? "lie" : st.sit ? "sit" : "stand" }, s0); continue; }
          const fresh = acts.find((x) => x.who === w); if (enters.has(w) || (fresh && (fresh.do === "run" || fresh.do === "walk") && !S.seen.has(w) && fresh === acts.find((x) => x.who === w) && acts.indexOf(fresh) === 0)) continue;
          if (st?.out && !here.has(w)) continue;
          if (outside.has(w) && layout.spots["door.in"]) { R.st.set(w, { at: "door.in", sit: false, face: -1 }); R.key(w, { at: "door.in", pose: "stand" }, s0); R.open("door", 1); continue; }
          // up a tree already, if the story finds them there
          if (/গাছের ডাল|মগডাল|ডালে বস|\bbranch\b/i.test(up) && layout.spots["tree.branch"] && acts.concat(run.flatMap(readActs)).some((x) => x.who === w && /টানে|pull/i.test(x.text ?? ""))) { R.st.set(w, { at: "tree.branch", sit: true, high: true, face: 1 }); R.key(w, { at: "tree.branch", pose: "sit" }, s0); continue; }
          if (run.flatMap(readActs).some((x) => x.to === w && /নামান|down from/i.test(x.text ?? "")) && layout.spots["bench.top"]) { R.st.set(w, { at: "bench.top", sit: false, high: true, face: 1 }); R.key(w, { at: "bench.top", pose: "stand" }, s0); continue; }
          R.place(w);
        }
        // what they were carrying when the last place was left is still in their hands
        if (i === from) for (const [th, w] of S.held) if (R.st.get(w) && !R.st.get(w)!.out) R.key(w, { hold: th }, s0);
        // how the picture finds them, when it is a new picture
        for (const j of run) if (j > i && pics[j]) for (const x of pics[j]!) if (x.still && R.st.get(x.who) && !R.st.get(x.who)!.out && !R.st.get(x.who)!.sit && !sectionActs(i).some((a) => a.who === x.who && MOVES_THEM.test(a.do))) R.found({ who: x.who, pose: x.pose, at: x.at, text: "" }, true, undefined);
        const states = pics[i]; if (states) { for (const [w, q] of R.st) if (q.kneel && !states.some((x) => x.who === w && x.pose === "kneel")) q.kneel = false; for (const x of states) R.found(x, !movesFirst(sectionActs(i), x.who), acts.find((a) => a.who === x.who || a.to === x.who)); }
        // a small thing that rolls out by itself in the picture (a ring out of a wallet, onto the counter)
        const rolls = states && (sc.shot ?? "").match(/((?:\S+\s+){1,3})(?:গড়িয়ে|গড়িয়ে)|\b(?:the |a )?(\w+) rolls? (?:out|onto|across)/i);
        if (rolls && !acts.some((x) => /গড়িয়ে|গড়িয়ে|rolls?/i.test(x.text ?? ""))) { const th = R.thingIn(rolls[1] ?? rolls[2] ?? ""), on = R.surface(); if (th && on && !S.people.has(th)) { const w = S.worn.get(th); if (w) R.wear(w, th, false); for (let q = 0; q <= 12; q++) { const u = 1 - (1 - q / 12) ** 2; R.lays.push({ f: s0 + 8 + q * 2, k: { thing: th, at: on, dx: Math.round(-120 + 200 * u) } }); } R.laid.set(th, { at: on, dx: 80 }); S.held.delete(th); } }
        // two who were close to each other to do something step apart again
        for (const [w, q] of R.st) if (!q.out && !q.sit && !q.high && !q.kneel && !acts.some((x) => x.who === w || x.to === w)) { const o = R.others(w).find((p) => Math.abs(p.x - R.x(w)) < (S.beasts.has(w) || S.beasts.has(p.w) ? 320 : 250)); if (!o) continue; const d = R.x(w) > o.x || (R.x(w) === o.x && o.x < 540) ? 1 : -1, x = o.x + d * 330; if (x > 100 && x < W - 100 && !R.others(w).some((p) => p.w !== o.w && Math.abs(p.x - x) < 210)) { R.key(w, { at: `@${Math.round(x)},${ROW}`, pose: "stand", walk: true, by: "back" }, s0 + 3); q.at = `@${Math.round(x)},${ROW}`; } }
        // two who talk look at each other
        const on = [...R.st].filter(([, q]) => !q.out && !q.sit && !q.high).map(([w]) => w), sp = sc.speaker && !sc.narrated && on.includes(sc.speaker) ? sc.speaker : undefined;
        for (const w of on) { const o = sp && sp !== w ? sp : on.filter((x) => x !== w).sort((p, q) => Math.abs(R.x(p) - R.x(w)) - Math.abs(R.x(q) - R.x(w)))[0]; if (o) { const st = R.st.get(w)!; st.face = R.x(o) > R.x(w) ? 1 : -1; R.key(w, { face: st.face }, s0); } }
        for (const [w, q] of R.st) if (q.asleep && !q.out) R.key(w, { mood: "sleepy", emote: "sleep" }, s0);
        // what the blocker gave people who are not busy: a mood, a look, a standing pose
        const busy = new Set(acts.flatMap((x) => [x.who, ...(x.to ? [x.to] : [])]));
        for (const [w, ks] of Object.entries(old)) { const st = R.st.get(w); if (!st || st.out) continue; if (st.asleep) continue; for (const k of ks as ActorKey[]) { const out: Omit<ActorKey, "t"> = { ...(k.mood ? { mood: k.mood } : {}), ...(k.look ? { look: k.look } : {}), ...(k.emote ? { emote: k.emote } : {}), ...(!busy.has(w) && !st.sit && !st.high && k.pose && !/^(?:sit|lie|ground|hide|phone|read|drink|fallen)/.test(k.pose) && !(/think|facepalm|cry|shrug|cheer|clap/.test(k.pose) && [...S.held].some(([th, h]) => h === w && (S.things.get(th)?.height ?? 0) > 0.15)) ? { pose: k.pose } : {}) }; if (Object.keys(out).length) R.key(w, out, s0 + Math.round(k.t * n)); } }
        // a thing somebody will use is in their hand from the start of the scene, unless they get it here
        const first = acts.find((x) => x.thing); if (first?.thing && !S.held.has(first.thing) && !S.worn.has(first.thing) && !R.laid.has(first.thing) && /^(?:give|drop|throw|hold|wave|look|call|exit|drink|eat)$/.test(first.do) && !/পকেট|pocket/i.test(first.text ?? "") && !layout.placed.some((p) => p.thing === first.thing) && R.st.get(first.who) && !R.st.get(first.who)!.out && !R.S.people.has(first.thing)) R.hold(first.who, first.thing);
        // a torch in the picture is what the scene is lit by, in the hand of whoever the words put it next to
        if (/টর্চ|\btorch|flashlight/i.test((sc.shot ?? "") + acts.map((x) => x.text ?? "").join(" "))) {
          const w = acts.find((x) => /টর্চ|torch/i.test(x.text ?? ""))?.who ?? [...R.st].filter(([p, q]) => !q.out && ![...S.held.values()].includes(p)).map(([p]) => p).sort((p, q) => Number(q === sp) - Number(p === sp) || Number(acts.some((x) => x.who === p)) - Number(acts.some((x) => x.who === q)))[0], tt = R.thingIn("টর্চ torch");
          R.light(false, 0.6, true); if (w && tt && R.st.get(w)) R.hold(w, tt); R.torch = true;
        } else if (R.torch) { R.torch = false; if (!/অন্ধকার|\bdark/i.test(seen)) R.lights.push({ f: s0, k: { on: true } }); }
        if (DARKEN.test(seen) && !RELIGHT.test(seen) && !acts.some((x) => /সুইচ|switch/i.test(x.text ?? ""))) { R.g = s0 + Math.min(14, n >> 3); R.light(false); } else if (RELIGHT.test(seen)) { R.g = s0 + Math.min(14, n >> 3); R.light(true); }
        R.g = s0 + lead;
        // a candle the picture description has somebody light, when no action says it
        const lit = /মোম\S*.*জ্বাল|(?:lights?|relights?) (?:the |a )?(?:candle|lamp)/i;
        if (lit.test(sc.shot ?? "") && !acts.some((x) => lit.test(x.text ?? "")) && sc.shot !== t.scenes[i - 1]?.shot) { const w = R.namedIn2(sc.shot!, ""), c = R.thingIn2("মোম"); if (w && c) { const f = R.g; TEMPLATES[1].play({ who: w, thing: c, text: sc.shot!, R }); list.push({ f, n: R.g - f, who: w, big: false, on: c }); } }
        acts.forEach((x, q) => {
          const text = x.text ?? "", f0 = R.g, c: Beat = { who: x.who, to: x.to && S.people.has(x.to) ? x.to : undefined, thing: x.thing, text, R };
          const mark = { steps: R.steps.length, keys: R.keys.length };
          if (!S.people.has(x.who)) { gaps.push({ scene: i, who: x.who, do: x.do, why: "nobody of that name is in the cast" }); return; }
          if (!R.st.has(x.who) && x.do !== "enter" && x.do !== "run" && x.do !== "walk") R.place(x.who);
          let ok: boolean | void = false;
          for (const T of TEMPLATES) if ((x.do === "other" || T.any) && T.re.test(text)) { if (x.do === "give" && /থেকে|from|out of/i.test(text)) break; ok = T.play(c); if (ok !== false) { ok = true; break; } }
          if (ok !== true) { ok = VERBS[x.do] ? VERBS[x.do](c) : false; if (ok !== false) ok = true; }
          // no rule for these words: the director's own steps, when it gave some
          if (!ok) {
            const told = readSteps(opts.steps?.get(i), (id) => S.people.has(id) || !!R.piece(id) || S.things.has(id)).filter((s) => s.who === x.who);
            const at = told.find((s) => s.target && !s.target.startsWith("self"))?.target!.split(".")[0];
            if (told.length) { if (at && at !== x.who) { if (S.people.has(at)) R.nearWho(x.who, at); else R.nearThing(x.who, at); } for (const s of told) R.step(x.who, Math.max(8, Math.round(s.d * n * 0.8)), s.do, s.target); ok = true; }
          }
          if (!ok) { gaps.push({ scene: i, who: x.who, do: x.do, why: x.thing ? `no steps for this with ${x.thing}` : "no steps for these words" }); badge.set(i, { size: x.thing && R.piece(x.thing) ? "insert" : "close", on: x.thing && R.piece(x.thing) ? x.thing : x.who }); }
          // worn things the words shake loose
          if (/পরচুলা.*(?:খুলে|পড়)|wig .*(?:falls|slips|flies)/i.test(text) && x.do !== "pick-up") for (const [th, w] of [...S.worn]) if (w === x.who && wornKindOf(R.wordsOf(th)) === "wig") { const g = R.g; R.g = Math.round((f0 + g) / 2); R.wear(w, th, false); R.lay(th, `@${Math.round(Math.max(110, Math.min(W - 110, R.x(w) + 130)))},${ROW + 20}`); R.g = g; }
          // …or that somebody picks up later: it blows off where its wearer was last busy
          for (const [th, w] of [...S.worn]) if (w === x.who && wornKindOf(R.wordsOf(th)) === "wig" && /ফ্যান|\bfan\b|হাওয়া|wind/i.test(text)) { R.wait(6); R.wear(w, th, false); const l = R.x(w); R.lay(th, `@${Math.round(l > 540 ? l - 230 : l + 230)},${ROW + 20}`); R.key(w, { mood: "shock" }); R.wait(10); }
          const hands = R.steps.slice(mark.steps).filter((s) => s.who === x.who && s.target), moved = R.keys.slice(mark.keys).some((k) => k.k.walk) || /jump|fall|throw|hug|kick/.test(x.do) || R.keys.slice(mark.keys).some((k) => k.k.by === "pulled" || k.k.by === "climb");
          list.push({ f: hands[0]?.f ?? f0, n: R.g - (hands[0]?.f ?? f0), who: x.who, big: moved && !hands.length || R.keys.slice(mark.keys).some((k) => k.k.by === "pulled" || k.k.by === "climb") || /jump|fall|throw|hug|kick|enter|exit|run/.test(x.do), on: x.thing });
          if (q < acts.length - 1) R.wait(6 + air);
        });
        // how it is taken, once the action has landed
        (sc.reacts ?? []).forEach((r, q) => { const st = R.st.get(r.who), m = REACT[r.do ?? ""]; if (!st || st.out || st.asleep || !m) return; const f = Math.max(s0 + Math.round(n * 0.45), Math.min(s0 + n - 20, R.g + q * 6)); R.key(r.who, { mood: m.mood, ...(m.emote ? { emote: m.emote } : {}), ...(st.sit || st.high ? (m.sit ? { pose: m.sit } : {}) : { pose: m.pose }) }, f); });
        for (const [w, st] of R.st) if (st.asleep) { const l = R.keys.filter((q) => q.who === w && q.k.pose === "lie").pop(); if (l) for (const q of R.keys.slice(save.keys)) if (q.who === w && q !== l && q.f > l.f) { delete q.k.mood; delete q.k.look; delete q.k.pose; delete q.k.emote; } }
        // a pointing arm needs room: right in front of somebody it would lie across their face
        for (const q of R.keys.slice(save.keys)) if (/^(?:point|stop|give)$/.test(q.k.pose ?? "") && R.others(q.who).some((o) => Math.abs(o.x - R.x(q.who)) < 400)) q.k.pose = "stand";
        for (const [w, st] of R.st) if (!st.out) S.seen.add(w);
        // what the picture's people do with their hands, until they do something else
        const till = (w: string) => Math.min(s0 + n, ...R.steps.slice(save.steps).filter((x) => x.who === w).map((x) => x.f - 2), ...R.keys.slice(save.keys).filter((x) => x.who === w && x.k.walk).map((x) => x.f));
        const pose = states ?? picAt(i), hands: Omit<Step, "t" | "d">[] = [], put: { f: number; n: number }[] = [];
        for (const x of pose ?? []) { const st = R.st.get(x.who); if (!st || st.out || S.beasts.has(x.who)) continue; const end = till(x.who), len = end - s0; if (len < 14) continue; const has = [...S.held].some(([, w]) => w === x.who) || base.held.size > 0 && [...base.held.values()].includes(x.who);
          const add = (f: number, m: number, k: Omit<Step, "t" | "d">) => { hands.push(k); put.push({ f, n: Math.max(6, Math.round(m)) }); }, w = x.who, both = (at: string) => add(s0, len, { who: w, do: "hold", target: `self.${at}`, part: "graspers", amount: 0 });
          if (x.hands === "head") both("head"); else if (x.hands === "ears") both("ear"); else if (x.hands === "knees") both("knee"); else if (x.hands === "nose") add(s0, len, { who: w, do: "hold", target: "self.nose", amount: 0 });
          else if (x.hands === "count" && has) add(s0, len, { who: w, do: "press", target: "self.front", part: "grasper2", amount: Math.max(2, Math.round(len / 14)) });
          else if (x.hands === "search") for (let f = s0, q = 0; f < end - 10; f += 26, q++) add(f, 24, { who: w, do: "wipe", target: q % 2 ? "floor.far" : "floor", amount: 1 });
          else if (x.grip && has) { if (x.grip === "chest") both("chest"); else if (x.grip === "front") both("front"); else add(s0, len, { who: w, do: "hold", target: `self.${x.grip === "ear" ? "ear" : "mouth"}`, amount: 0 }); } }
        hands.forEach((k, q) => R.steps.push({ ...k, ...put[q] }));
        for (const [w, st] of R.st) if (st.kneel && !st.out) { const end = Math.min(s0 + n, ...R.keys.slice(save.keys).filter((x) => x.who === w && x.k.walk).map((x) => x.f)); R.steps.push({ f: s0 - 1, n: end - s0, who: w, do: "kneel" }); }
        return R.g - s0;
      };
      // played at an easy pace first; a scene that is too short for it plays faster, a long one breathes between the actions
      const lead = Math.min(12, Math.round(n * 0.08));
      let len = play(1, lead, 0);
      if (len > n * 0.94) len = play(0.72, 4, 0);
      if (len > n * 0.94) len = play(0.5, 0, -4);
      if (len < n * 0.62 && acts.length) { const spare = n * 0.72 - len; const each = acts.length > 1 ? Math.min(34, spare / acts.length) : 0; len = play(1, lead + Math.round(Math.min(30, spare - each * (acts.length - 1)) * 0.6), Math.round(each)); }
      // whatever still runs over is pressed into the scene
      const k = len > n * 0.97 ? (n * 0.97) / len : 1, T = (f: number) => Math.round(Math.max(0, Math.min(0.995, ((f - s0) * k) / n)) * 10000) / 10000;
      const actors: Record<string, ActorKey[]> = {};
      for (const { who, f, k: key } of R.keys.slice(save.keys)) { const l = (actors[who] ??= []), tt = T(f), last = l[l.length - 1]; if (last && last.t === tt && !(last.at && key.at && (last.walk || key.walk))) Object.assign(last, key); else l.push({ t: tt, ...key }); }
      // where a scene opens with somebody somewhere else, the cut has put them there: nobody slides across the floor
      for (const l of Object.values(actors)) for (const q of l) if (q.t === 0 && q.at && !q.walk && !q.by) q.by = "cut";
      for (const l of Object.values(actors)) l.sort((p, q) => p.t - q.t);
      const sh = shots[i] as Shot;
      const cut = <X,>(l: { f: number }[], fn: (x: never) => X): X[] => l.map((x) => fn(x as never));
      sh.actors = actors;
      sh.steps = R.steps.slice(save.steps).map(({ f, n: m, ...x }) => ({ t: T(f), d: Math.max(0.01, Math.round(((m * k) / n) * 10000) / 10000), ...x })) as Step[]; if (!sh.steps.length) delete sh.steps;
      sh.actions = [...(sh.actions ?? []).filter((x) => x.kind === "lift"), ...cut(R.actions.slice(save.actions), (x: { f: number; a: object }) => ({ t: T(x.f), ...x.a }) as never)]; if (!sh.actions.length) delete sh.actions;
      const sk = cut(R.sets.slice(save.sets), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as SetKey); sh.setKeys = [...(sh.setKeys ?? []).filter((x) => layout.placed.some((p) => p.id === x.piece) && !sk.some((y) => y.piece === x.piece)), ...sk]; if (!sh.setKeys.length) delete sh.setKeys;
      const ws = [...(i === 0 ? wearStart : []), ...cut(R.wears.slice(save.wears), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as WearKey)]; if (ws.length) sh.wears = ws;
      const ls = cut(R.lights.slice(save.lights), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as LightKey); if (ls.length) sh.lights = ls;
      const ly = cut(i === from ? R.lays.filter((x) => x.f >= s0) : R.lays.slice(save.lays), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as LayKey); if (ly.length) sh.lays = ly;
      const sk2 = S.shakes.slice(save.shakes).map(T); if (sk2.length) sh.shakes = sk2;
      delete sh.binds;
      if (sh.vfx) { const pot = R.surface(); sh.vfx = sh.vfx.flatMap((v) => (/smoke|dust|steam/.test(v.kind) && v.from && S.people.has(v.from) ? (pot && /হাঁড়ি|হাঁড়ি|কাপ|চুলা|কেটলি|\b(?:pot|cup|kettle|stove)\b/i.test(sc.shot ?? "") && !S.beasts.size ? [{ ...v, from: pot }] : []) : [v])); if (!sh.vfx.length) delete sh.vfx; }
      // words flying over the picture would cover the people in it
      delete (sh as unknown as { type?: unknown }).type;
      // the hour a line only mentions ("a kitchen at night") is the place's own light already: no jump between two shots of one room
      if (typeof sh.timeOfDay === "number") delete sh.timeOfDay;
      beats.set(i, list.map((x) => ({ ...x, f: T(x.f), n: (x.n * k) / n })));
      // the reel starts each place clean of the keys that name spots it no longer has
      sh.fx = sh.fx?.filter((x) => layout.placed.some((p) => p.id === x.at)); if (!sh.fx?.length) delete sh.fx;
    }
  }
  // a word for leaving is not a car: in a story of actions people are on foot unless somebody gets on or drives something
  shots.forEach((sh, i) => { const x = sh as unknown as { travel?: unknown }, words = `${t.scenes[i].shot ?? ""} ${textOf(i)}`; if (x.travel && !/(?:রিকশা|রিকসা|গাড়ি|গাড়ি|(?:^|\s)বাস|ট্রেন|সাইকেল|নৌকা|লঞ্চ|ভ্যান|সিএনজি)\S*\s(?:\S+\s){0,2}(?:চড়|চড়|চেপে|উঠে|বসে|চাল)|\b(?:rid(?:es?|ing)|driv(?:es?|ing)|on board|in the (?:car|bus|train|rickshaw|boat))\b/i.test(words)) delete x.travel; });
  // a room whose lights go out in the story has them on before that
  shots.forEach((sh) => { const set = sets[sh.set ?? 0]; if (set.place === "room" && set.light === "night" && sh.lights?.some((l) => !l.on && !l.source && l.t > 0.02)) set.light = "lit"; });
  if (!opts.dry) frameActs(shots, sets, t, S, beats, badge, heights);
  return { staging: { ...staging, sets, shots }, things: [...S.things.values()].slice(0, 16), gaps };
}

/**
 * The camera of a reel that acts: wide unless there is something small to see. A big move (somebody comes in, jumps,
 * throws) is always wide; a hand at work gets one cut in to the person or the two, and back out; the close-ups that
 * stand in for a gap are put here too. At least three different framings in a reel, never the same one three scenes running.
 */
function frameActs(shots: Shot[], sets: SetPlan[], t: SceneTimeline, S: Studio, beats: Map<number, { f: number; n: number; who: string; big: boolean; on?: string }[]>, badge: Map<number, { size: CamKey["size"]; on?: string }>, heights: Record<string, number>) {
  void sets; void heights;
  let small = 0;
  const up = new Set<string>(); // on a table, a branch, a roof: a tight frame there leaves no room for the head and the words
  shots.forEach((sh, i) => {
    for (const [w, ks] of Object.entries(sh.actors ?? {})) for (const k of ks) if (k.at) { if (/\.(?:top|branch2?|roof)$/.test(k.at)) up.add(w); else up.delete(w); }
    const l = beats.get(i); if (!l || !sh.cam) return;
    const on = Object.entries(sh.actors ?? {}).filter(([, k]) => k.length).map(([w]) => w), sp = t.scenes[i].speaker, say = sp && !t.scenes[i].narrated && on.includes(sp) ? sp : undefined;
    const g = badge.get(i), look = sh.cam[0];
    const wide: CamKey = { t: 0, size: "wide", ...(look?.angle ? { angle: look.angle } : {}), push: 0.05 };
    if (g) { sh.cam = [wide, { t: 0.45, size: g.size, on: g.on, cut: true, push: 0.05 }]; return; }
    const fine = l.find((x) => !x.big && x.n > 0.12);
    if (l.some((x) => x.big)) { sh.cam = fine && fine.f > 0.3 && !l.some((x) => x.big && x.f > fine.f) ? [wide, { t: Math.max(0.3, fine.f - 0.02), size: "two", cut: true }] : [wide]; return; }
    if (fine) { const cut = Math.max(0.12, fine.f - 0.03), back = cut + Math.max(0.3, fine.n + 0.06); small++; sh.cam = [wide, { t: cut, size: small % 3 === 0 && on.length > 1 ? "two" : "medium", on: fine.who, cut: true, push: 0.04 }, ...(back < 0.8 ? [{ t: back, size: "wide", cut: true } as CamKey] : [])]; return; }
    // nothing but talk: the speaker, the pair or the place, taking turns
    const face = (t.scenes[i].reacts ?? [])[0]?.who ?? say, turn = i % 3;
    sh.cam = face && on.includes(face) && !up.has(face) && turn !== 1 ? [turn || on.length < 2 ? wide : { t: 0, size: "two", on: face }, { t: 0.5, size: "medium", on: face, cut: true, push: 0.04 }] : [wide];
  });
  const sizes = new Set(shots.flatMap((s) => (s.cam ?? []).map((k) => k.size)));
  if (sizes.size < 3) for (const want of ["two", "close", "medium"] as const) { if (sizes.size >= 3) break; if (sizes.has(want)) continue; const i = shots.findIndex((s, j) => beats.has(j) && s.cam?.length === 1 && Object.keys(s.actors ?? {}).length > (want === "two" ? 1 : 0)); if (i < 0) break; const who = (t.scenes[i].reacts ?? [])[0]?.who ?? beats.get(i)!.at(-1)?.who ?? Object.keys(shots[i].actors ?? {})[0]; shots[i].cam = [...shots[i].cam, { t: 0.68, size: want, ...(want === "two" ? {} : { on: who }), cut: true }]; sizes.add(want); }
  void S;
}
