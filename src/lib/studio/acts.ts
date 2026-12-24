import { computeTimelineMeta } from "../../remotion/meta";
import type { SceneAct, SceneTimeline, Thing } from "../../remotion/schema";
import { BASE, FLOOR, PIECES, W, layoutSet, topOf, type Layout, type SetPlan } from "../../remotion/stage/catalog";
import { dressThing, isWorn, wornKindOf } from "../../remotion/stage/worn";
import { STEP_KINDS } from "../../remotion/stage/types";
import type { StepKind, ActorKey, CamKey, LayKey, LightKey, SetKey, Shot, Staging, Step, WearKey } from "../../remotion/stage/types";
import { personRecipe, recipesOf } from "../../remotion/recipe/convert";
import { bodyOf } from "../../remotion/recipe/body";
import { underX } from "../../remotion/stage/steps";
import { isNew } from "../../remotion/stage/quality";
import { spiritOf } from "../../remotion/stage/spirit";
import { closeOn, readPicture, stainedIn, type PicState } from "./picture";
import { libraryThing } from "./things";
import type { Wish } from "../looks/direction/types";
import type { Hint } from "./finish";
import { STANDS, playShades } from "./shadeacts";
import { namedIn, readLedger, thingNamed, type Ev } from "./ledger";
import { insideSaid, onRoad, rideCams, ridePlans, type RidePlan } from "./ledger-stage";
import { FLAMELIT, FLAME_DIES, POCKET_LIGHT, lampWords, momentOf, readEffect } from "./lightwords";

/**
 * Puts a written script's own actions on the stage: every scene.acts entry becomes keys, actions and steps with the
 * right doer, thing, target and moment, and what an "other" says in words ("wipes his feet on the mat") is composed
 * from small steps (TEMPLATES below, Bangla and English). The people, the seats and the things of the place are kept
 * track of from scene to scene, so whoever sat down still sits and what was put on the table is still there. What no
 * rule can play gets a close-up of the thing or of the face, and a line in timeline.gaps; words are never changed.
 */
export type Gap = { scene: number; who: string; do: string; why: string };
type P = { x: number; y: number };
type St = { at: string; sit: boolean; face: 1 | -1; high?: boolean; out?: boolean; /** lying (sit is set too), asleep, or on their knees until they move */ lie?: boolean; asleep?: boolean; kneel?: boolean; /** seen from afar: nobody makes room for them, and the scene's own person does not stand in front */ far?: boolean };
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
  { id: "cricketbat", re: /ক্রিকেট ব্যাট|ব্যাট(?:টা|টি|ে|টাকে)?(?=[\s,।]|$)|\bcricket bat\b/i, what: "a wooden cricket bat", height: 0.42 },
  { id: "envelope", re: /খাম|\benvelope\b/i, what: "a brown envelope", height: 0.17 }, { id: "torch", re: /টর্চ|\btorch\b|flashlight/i, what: "a torch", height: 0.16 }, { id: "receiver", re: /ফোন|মোবাইল|\bphone\b/i, what: "a mobile phone", height: 0.14 },
];
/** what is lifted off a telephone and held to the ear; the telephone itself stays where it stands */
/** a thing held up over the head in what the picture shows */
const UPHELD = /(?:আকাশে|উঁচু|ওপরে|উপরে|মাথার ওপর)\S*\s+(?:\S+\s+){0,2}(?:তুল|ধর)|\bhold\w* .{0,40}\b(?:up|high|overhead)\b/i;
const HANDSET = { id: "handset", what: "a black telephone receiver", height: 0.3, parts: [part("round", 40, 36, 62, 15, "#7a2f22", { role: "body", round: 0.5, rot: 90 }), part("round", 52, 9, 34, 17, "#a8432e", { round: 0.4 }), part("round", 52, 63, 34, 17, "#a8432e", { round: 0.4 }), ...[74, 80, 86, 92, 98].map((y, i) => part("ring", 46 + (i % 2) * 5, y, 15, 9, "#8a8794", { thick: 4 }))] };
/** old webs over somebody who has not moved for years: threads from corner to corner, and what hangs between them */
const COBWEB = { id: "cobweb", what: "an old cobweb", height: 0.65, parts: [...[8, 41, 70, 104, 143].map((rot, i) => part("line", 50, 50, i % 2 ? 84 : 100, 2, "#d5dbe2", { thick: 1.1, rot, ...(i ? {} : { role: "body" }) })), ...[[22, 5], [42, 10], [64, 6]].map(([d, n]) => part("ring", 50 + (n - 7) * 0.4, 50, d, d * 0.86, "#d5dbe2", { thick: 1 }))] };
const SWITCH = { id: "wallswitch", what: "a wall switch", height: 0.2, parts: [part("round", 50, 60, 62, 76, "#ece6d6", { role: "body", round: 0.12 }), part("round", 50, 60, 30, 46, "#c9c0a8", { round: 0.2 }), part("round", 50, 48, 22, 24, "#c8382c", { round: 0.3 })] };
const STEPS3 = { id: "stonesteps", what: "stone steps", height: 0.36, parts: [part("rect", 50, 86, 100, 28, "#9b9488", { role: "body" }), part("rect", 60, 58, 80, 28, "#aaa396"), part("rect", 70, 30, 60, 28, "#bab3a5"), part("line", 50, 73, 98, 2, "#7d7669", { thick: 2 }), part("line", 60, 45, 78, 2, "#7d7669", { thick: 2 })] };
/** a flight of stairs somebody runs up: from the floor on the left to the landing on the right */
const STAIRS = { id: "stairs", what: "a flight of stairs", height: 0.8, parts: Array.from({ length: 7 }, (_, i) => part("rect", 50 + i * 7.15, 93 - i * 12, 100 - i * 14.3, 13, i % 2 ? "#b3aa9b" : "#c2b9aa", i ? {} : { role: "body" })) };
const TANK = { id: "watertank", what: "a rooftop water tank, its mouth open", height: 0.7, parts: [part("round", 50, 60, 84, 78, "#2c3440", { role: "body", round: 0.14 }), part("rect", 50, 40, 86, 4, "#47525f"), part("rect", 50, 60, 86, 4, "#47525f"), part("rect", 50, 80, 86, 4, "#47525f"), part("round", 50, 23, 66, 9, "#59646f", { round: 1 }), part("dome", 91, 91, 18, 15, "#3a4452", { rot: 74 })] };
/** drawings for story things no library has: the words, the drawing, its height against a person */
const DRAWN: { re: RegExp; not?: RegExp; height: number; parts: unknown[] }[] = [
  { re: /door ?mat|পাপোশ/i, height: 0.24, parts: [part("ellipse", 50, 86, 98, 24, "#8a5a34", { role: "body" }), part("ellipse", 50, 85, 82, 18, "#c98d4e"), part("ellipse", 50, 85, 62, 13, "#8a5a34"), part("ellipse", 50, 85, 42, 8, "#e2b679")] },
  { re: /dictionar|অভিধান/i, height: 0.22, parts: [part("rect", 52, 60, 74, 74, "#f1e6c8"), part("rect", 47, 58, 74, 76, "#8c2f2a", { role: "body" }), part("rect", 14, 58, 9, 76, "#5e1d1a"), part("rect", 52, 42, 44, 12, "#e0ab2c"), part("rect", 52, 66, 34, 4, "#e0ab2c"), part("sheet", 84, 82, 18, 18, "#f1e6c8", { rot: 20 })] },
  { re: /\b(?:bent|crooked|old)\b.*\bstick\b/i, height: 0.5, parts: [part("round", 54, 56, 9, 88, "#8a5a34", { role: "body", rot: 4, round: 0.4 }), part("line", 55, 58, 3, 66, "#b98450", { thick: 3, rot: 4 }), part("arc", 44, 14, 30, 24, "#8a5a34", { thick: 9 }), part("ellipse", 52, 96, 12, 6, "#3a2a1c"), part("ellipse", 56, 44, 6, 8, "#5e3b20")] },
  { re: /\bbindi\b|টিপ/i, height: 0.06, parts: [part("ellipse", 50, 60, 60, 60, "#c8202c", { role: "body" }), part("ellipse", 42, 50, 16, 14, "#ef6b70")] },
  // folded the way a shop folds it: a soft body of cloth with the hem turned under, a round collar with its short button strip, the sleeves folded in at the sides
  { re: /panjabi|punjabi|পাঞ্জাবি/i, height: 0.34, parts: [part("round", 17, 40, 24, 46, "#dfe5ea", { round: 0.45, rot: 24 }), part("round", 83, 40, 24, 46, "#dfe5ea", { round: 0.45, rot: -24 }), part("round", 50, 80, 72, 26, "#cfd8df", { round: 0.5 }), part("round", 50, 52, 68, 70, "#fbf8ee", { role: "body", round: 0.34 }), part("line", 34, 66, 2, 26, "#c3ccd4", { thick: 2.2, rot: 14 }), part("line", 67, 64, 2, 30, "#c3ccd4", { thick: 2.2, rot: -12 }), part("ellipse", 50, 18, 34, 15, "#e4e8ec"), part("ellipse", 50, 17, 20, 7, "#a9b4bf"), part("line", 50, 38, 2, 30, "#c3ccd4", { thick: 2.6 }), part("ellipse", 50, 32, 4, 4, "#b98a3a"), part("ellipse", 50, 41, 4, 4, "#b98a3a"), part("ellipse", 50, 50, 4, 4, "#b98a3a")] },
  // a tin plate as it is carried: a round of flat bread standing up over the rim and a full glass of milk beside it, so it reads from afar
  { re: /plate .*(?:paratha|porota|ruti|roti|milk)|(?:পরোটা|দুধ)\S* .*থালা/i, height: 0.34, parts: [part("round", 73, 44, 27, 62, "#a9cfdd", { round: 0.16 }), part("round", 73, 51, 19, 44, "#fffdf6", { round: 0.14 }), part("ellipse", 73, 15, 27, 9, "#d9eef4"), part("ellipse", 36, 62, 58, 34, "#d99a4a"), part("ellipse", 35, 57, 58, 33, "#eec07a"), part("ellipse", 27, 54, 9, 6, "#b8712f"), part("ellipse", 42, 50, 10, 6, "#b8712f"), part("ellipse", 40, 63, 8, 5, "#b8712f"), part("ellipse", 50, 82, 100, 24, "#aeb6bf", { role: "body" }), part("ellipse", 50, 78, 82, 13, "#d3d9df")] },
  { re: /bun .*handkerchief|রুমাল/i, height: 0.2, parts: [part("blob", 50, 66, 74, 56, "#c8382c", { role: "body" }), part("triangle", 34, 32, 24, 26, "#dc5548", { rot: -30 }), part("triangle", 66, 32, 24, 26, "#dc5548", { rot: 30 }), part("ellipse", 50, 42, 18, 14, "#a52a21"), part("ellipse", 36, 66, 7, 7, "#f6dcd6"), part("ellipse", 60, 74, 7, 7, "#f6dcd6"), part("ellipse", 62, 56, 6, 6, "#f6dcd6")] },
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
  { re: /guitar|গিটার/i, h: 0.52 }, { re: /doormat|পাপোশ/i, h: 0.24, home: "floor" }, { re: /walking stick|\bcane\b|লাঠি/i, h: 0.5 }, { re: /microphone|মাইক/i, h: 0.2 }, { re: /phone|mobile|ফোন/i, h: 0.13 }, { re: /\bkey\b|চাবি/i, h: 0.13 }, { re: /bulb|বাতি/i, h: 0.13 }, { re: /wallet|মানিব্যাগ/i, h: 0.13 }, { re: /letter|চিঠি|\bmap\b/i, h: 0.17 }, { re: /tea cup|\bcup\b/i, h: 0.12 }, { re: /exam papers|bundle/i, h: 0.2 }, { re: /basket/i, h: 0.27 }, { re: /plate .*(?:paratha|porota|milk)/i, h: 0.34 }, { re: /plate|থালা/i, h: 0.2 }, { re: /\bbag\b/i, h: 0.32 },
];
const SMALL = 0.7;
/** the light a picture is said to be in, by the hour */
const DAY_WORDS: [RegExp, number][] = [[/সকালের (?:রোদ|আলো)|ভোরের (?:রোদ|আলো)|morning (?:sun|light)|\bsunrise\b/i, 7.6], [/দুপুরের রোদ|midday sun|noon sun/i, 12.5], [/বিকেলের (?:রোদ|আলো)|শেষ বিকেল|afternoon (?:sun|light)|golden hour/i, 16.9], [/গোধূলি|সূর্যাস্ত|\bsunset\b/i, 17.8]];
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
  { re: /টর্চ|\btorch|flashlight/i, any: true, play: ({ who, thing, R }) => { const t = thing ?? R.thingIn("torch টর্চ ফোন মোবাইল"); if (t) R.hold(who, t); R.step(who, 34, "hold", "ahead"); } },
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
const SITW = /বস(?:ে|েন|া|লেন)|বসে প|পিঁড়ি|\bsits?\b|\bseated\b/i, FLOORW = /মেঝে|মাটি|ছাদে|ঘাসে|দেয়াল ঘেঁষ|দেয়াল ঘেঁষ|বালিতে|বালির উপর|\bfloor\b|\bground\b|\b(?:on|in|onto) (?:the |a |some )?(?:\w+ )?(?:sand|grass|beach|snow|rocks?|deck|kerb|curb|pavement)\b/i;
/** words for being on the way, and for work on a wheel or a chain */
const RIDES = /চাল(?:ায়|ান|াচ্ছ|িয়ে)|চড়|প্যাডেল|ছুট|যাচ্ছ|বসে|\b(?:rid(?:e|es|ing)|driv\w+|pedal\w*|rac(?:es|ing)|speeds?|rows?|sits?|steer\w*)\b/i, MENDS = /(?:চেইন|চাকা|ইঞ্জিন)|\b(?:chain|tyre|tire|wheel|engine)\b/i;
/** a thing that burns */
const FLAMES = /candle|lantern|oil lamp|diya|kerosene|মোম|হারিকেন|প্রদীপ|কুপি/i;
const DARKEN = /(?:হঠাৎ|সব|পুরো|ঘর|চারদিক)[^।]{0,18}অন্ধকার|আলো (?:নিভে|চলে)|লোডশেডিং|কারেন্ট (?:চলে|গেল)|lights? (?:go|goes|went) (?:out|off)|sudden(?:ly)? dark|blackout|power cut/i, RELIGHT = /আলো (?:জ্বল|ফির|আসে|এল)|কারেন্ট (?:আসে|এল)|lights? (?:come|comes|came|go|goes) (?:back )?on/i;
/** how each reaction of the script looks, standing (seated people keep their seat and take the mood) */
const REACT: Record<string, { pose: string; sit?: string; mood: ActorKey["mood"]; emote?: ActorKey["emote"] }> = {
  laugh: { pose: "laugh", mood: "happy" }, shock: { pose: "startled", sit: "sitStartled", mood: "shock", emote: "!" as ActorKey["emote"] }, cheer: { pose: "cheer", mood: "happy" }, facepalm: { pose: "facepalm", mood: "deadpan" }, jeer: { pose: "laugh", mood: "stern" },
  clap: { pose: "clap", mood: "happy" }, worry: { pose: "think", mood: "nervous" }, cry: { pose: "cry", mood: "sad" }, angry: { pose: "handsHips", mood: "angry" },
};

/** One stretch of shots in the same place, with everything that is where in it. */
class Run {
  /** the scene that is being played */ scene = 0; g = 0; end = 0; lim = 0; /** where the scene ends */ till = 0; hurry = 1; acts: SceneAct[] = [];
  keys: { i: number; who: string; f: number; k: Omit<ActorKey, "t"> }[] = [];
  steps: (Omit<Step, "t" | "d"> & { f: number; n: number })[] = [];
  actions: { f: number; a: Record<string, unknown> }[] = []; sets: { f: number; k: Omit<SetKey, "t"> }[] = []; wears: { f: number; k: Omit<WearKey, "t"> }[] = []; lights: { f: number; k: Omit<LightKey, "t"> }[] = []; lays: { f: number; k: Omit<LayKey, "t"> }[] = [];
  st = new Map<string, St>(); laid = new Map<string, { at: string; dx: number; wall?: boolean; /** pushed under that piece */ under?: boolean; ring?: boolean }>();
  /** on a vehicle, or passed by one: they do not walk about in this picture */ rolling = false;
  fixed(who: string) { return this.rolling || /:on\./.test(this.st.get(who)?.at ?? ""); }
  /** up onto a vehicle, or down from it onto the road */
  board(who: string, seat: string, foot: string) { const s = this.st.get(who); if (!s || s.at === seat) return; if (!/:on\./.test(s.at)) { const to = this.spot(seat)!.x; if (Math.abs(this.x(who) - to) > 240) this.go(who, `@${Math.round(to + (this.x(who) > to ? 170 : -170))},${ROW}`); } else this.alight(who, foot); this.key(who, { at: seat, pose: "sit", face: 1, by: "climb" }); Object.assign(s, { at: seat, sit: true, face: 1, kneel: false }); this.wait(34); }
  alight(who: string, foot: string) { const s = this.st.get(who); if (!s || !/:on\./.test(s.at)) return; this.key(who, { at: foot, pose: "stand", by: "climb" }); Object.assign(s, { at: foot, sit: false }); this.wait(34); }
  constructor(readonly S: Studio, public layout: Layout, readonly shots: number[]) {}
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
  onRide = false;
  wait(n: number) { this.g += Math.round(n * this.hurry); }
  step(who: string, n: number, d: Step["do"], target?: string, more: Partial<Step> = {}) { const m = Math.max(6, Math.round(n * this.hurry)); if (target && target.endsWith(".hand") && this.st.get(target.split(".")[0])?.lie && target.split(".")[0] !== who) target = target.replace(".hand", ".shoulder"); this.steps.push({ f: this.g, n: m, who, do: d, ...(target ? { target } : {}), ...more }); this.g += m; }
  /** what this person is doing goes on while something else starts */
  back(n: number) { this.g = Math.max(this.lim, this.g - Math.round(n * this.hurry)); }
  others(who: string, but?: string) { return [...this.st.entries()].filter(([w, s]) => w !== who && w !== but && !s.out && !s.far).map(([w]) => ({ w, x: this.x(w), sit: this.st.get(w)!.sit })); }
  up(who: string) { if (this.fixed(who)) return; const s = this.st.get(who); if (s) { if (s.asleep) this.key(who, { mood: "neutral", emote: null }); s.lie = s.asleep = s.kneel = false; } if (s?.sit || s?.high) { s.sit = false; if (!s.high) { this.key(who, { pose: "stand" }); this.wait(6); } } }
  /** walks (or runs, backs away, climbs) to a spot; the clock goes on to when they are there */
  go(who: string, at: string, by?: ActorKey["by"], pose = "stand") {
    const s = this.st.get(who), to = this.spot(at); if (!to || this.fixed(who)) return;
    if (!s || s.out) { this.st.set(who, { at, sit: false, face: 1 }); this.key(who, { at, pose }); return; }
    if (s.at === at) return;
    const from = this.spot(s.at) ?? to, dist = Math.hypot(to.x - from.x, to.y - from.y), was = s.high;
    if (was && by !== "climb" && !/^stairs/.test(s.at)) by = "leap"; else if (this.hurry < 0.8 && !by && dist > 260) by = "run";
    const n = /^stairs\.top/.test(at) && by !== "leap" && by !== "climb" ? Math.max(48, dist / (by === "run" ? 21 : 11)) : by === "leap" ? 20 : by === "climb" || by === "pulled" ? Math.max(24, Math.min(54, dist / 9)) : Math.max(10, dist / (by === "run" ? 21 : by === "back" ? 8 : 11));
    this.key(who, { at, pose, walk: true, ...(by ? { by } : {}) }); s.lie = s.asleep = s.kneel = false;
    s.face = to.x >= from.x ? 1 : -1; s.at = at; s.sit = s.far = false; s.high = /\.(?:top|branch2?|roof)$/.test(at);
    this.g += Math.round(n) + 2;
  }
  /** stands an arm away from a point, on the side with room and nobody in it, facing it */
  near(who: string, p: P, gap = ARM, but?: string, by?: ActorKey["by"]) {
    if (this.fixed(who)) return; if (this.onRide) gap *= 0.84;
    const me = this.x(who), away = this.others(who, but), s = this.st.get(who); gap = Math.round(gap * this.arm(who)) + (this.S.beasts.has(who) || (but && this.S.beasts.has(but)) ? (this.S.beasts.has(who) && but && this.S.beasts.has(but) ? 190 : but && this.st.get(but)?.at.endsWith(".mouth") ? 230 : 90) : 0);
    if (s && !s.out && !s.high && !s.sit && Math.abs(Math.abs(me - p.x) - gap) < 36 && !away.some((o) => Math.abs(o.x - me) < 210)) { this.face(who, p.x); return; }
    // somebody on their knees before the other one stays there: they do not get up to take one step nearer
    if (s?.kneel && !s.out && Math.abs(me - p.x) < gap + 110) { this.face(who, p.x); return; }
    const cost = (x: number) => Math.abs(x - me) + (x < 95 || x > W - 95 ? 9000 : 0) + away.reduce((n, o) => n + (Math.abs(o.x - x) < 285 ? (285 - Math.abs(o.x - x)) * 14 : 0), 0);
    const x = [p.x - gap, p.x + gap].sort((a, b) => cost(a) - cost(b))[0], at = `@${Math.round(Math.max(95, Math.min(W - 95, x)))},${ROW}`;
    // whoever stands where they are going makes room first
    for (const o of away) if (!o.sit && !this.st.get(o.w)!.high && Math.abs(o.x - x) < 230) this.go2(o.w, x, who);
    this.up(who); this.go(who, at, by); this.face(who, p.x);
  }
  go2(who: string, from: number, but?: string) { if (this.fixed(who)) return; const o = [from, ...this.others(who).filter((p) => p.w !== but).map((p) => p.x)], me = this.x(who), score = (x: number) => Math.min(300, ...o.map((q) => Math.abs(q - x))) * 4 - Math.abs(x - me), x = [110, 210, 330, 440, 540, 640, 750, 870, 970].sort((a, b) => score(b) - score(a))[0], g = this.g; this.go(who, `@${Math.round(x)},${ROW - 60}`); this.g = g + 4; }
  /** a hand goes to somebody sitting low: whoever reaches gets down beside them instead of folding over their head */
  /** both hands free: what they hold is put aside (at the cut, so nothing pops) */
  free(who: string) { for (const [t, w] of [...this.S.held]) if (w === who) { this.key(who, { hold: null }, this.lim); this.S.held.delete(t); if (this.handBack(who, t)) continue; if ((this.S.things.get(t)?.height ?? 1) <= 0.2) { this.pocketed.add(t); continue; } this.lay(t, this.aside(who), this.lim); } }
  /** a gift nobody has a hand for goes back into the hands it came from, not onto the street */
  handBack(who: string, t: string) { const o = this.S.gave.get(t), s = o && o !== who ? this.st.get(o) : undefined; if (!o || !s || s.out || /* (what was given for good stays with who has it) */ this.S.mine[t] === who || [...this.S.held.values()].includes(o) || (this.S.things.get(t)?.height ?? 0) <= 0.2) return false; this.S.held.set(t, o); this.key(o, { hold: t }, this.lim); this.S.returned.push({ from: who, to: o, thing: t }); return true; }
  /** the other one's arm comes up to meet the hand that takes it, for n frames from now */
  meet(o: string, who: string, n: number) { const s = this.st.get(o); if (!s || this.S.beasts.has(o)) return; if (!s.sit) this.face(o, this.x(who)); const target = !s.sit && this.arm(o) < 1 ? `${who}.front` : s.sit || this.arm(who) < 1 ? `${who}.hip` : "self.front", up = Math.min(9, n); this.steps.push({ f: this.g, n: Math.round(up * this.hurry), who: o, do: "reach", target, amount: 0 }); if (n > up) this.steps.push({ f: this.g + Math.round(up * this.hurry), n: Math.round((n - up) * this.hurry), who: o, do: "hold", target, amount: 0 }); }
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
  nearThing(who: string, id: string, by?: ActorKey["by"]) { const h = this.holder(id); if (h === who) return; if (h) { this.nearWho(who, h, ARM, by); return; } if (this.st.has(id)) { this.nearWho(who, id, ARM, by); return; } if (!this.where(id) && !this.piece(id)) this.lay(id, this.homeOf(id)); if (this.piece(id)) { this.nearPiece(who, id, by); return; } this.clearOf(id, who); this.near(who, this.pointOf(id), this.laid.get(id)?.wall && id !== SWITCH.id ? 150 : this.laid.get(id)?.at.endsWith(`,${STANDS}`) ? 214 : this.laid.get(id)?.at.startsWith("@") ? 120 : 165, undefined, by); }
  face(who: string, x: number) { const s = this.st.get(who); if (!s || s.sit || s.high || Math.abs(x - this.x(who)) < 20) return; const f = x > this.x(who) ? 1 : -1; this.key(who, { face: f }); s.face = f; }
  // ── things ──
  homeOf(t: string): string { const h = REAL.find((r) => r.re.test(this.wordsOf(t)))?.home; return h === "wall" ? "wall" : h === "floor" ? `@${this.freeX()},${ROW + 10}` : h === "stand" ? `@${this.freeX()},${STANDS}` : this.surface() ?? `@${this.freeX()},${ROW + 10}`; }
  freeX() { const o = this.others("").map((p) => p.x); return [540, 380, 700, 250, 830].sort((a, b) => Math.min(...o.map((x) => Math.abs(x - b)), 400) - Math.min(...o.map((x) => Math.abs(x - a)), 400))[0]; }
  lay(t: string, at: string, f = this.g) { const n = [...this.laid.values()].filter((l) => l.at === at).length, dx = at.startsWith("@") ? 0 : [0, 120, -120][n % 3]; if (at === "wall") { /* (a school's map hangs down over the board, in the middle of it) */ const x = /world ?map|wall chart/i.test(this.wordsOf(t)) && !this.piece("blackboard") ? 460 : this.wallX(), k = `@${x},${ROW}`; this.laid.set(t, { at: k, dx: 0, wall: true }); this.lays.push({ f, k: { thing: t, at: k, wall: true } }); } else { this.laid.set(t, { at, dx }); this.lays.push({ f, k: { thing: t, at, ...(dx ? { dx } : {}) } }); } this.S.held.delete(t); }
  wallX() { const taken = [...this.layout.placed.filter((p) => p.def.tall || p.def.row === "wall").map((p) => ({ x: p.x + p.w / 2, w: p.w / 2 })), ...[...this.laid.values()].filter((l) => l.at.startsWith("@")).map((l) => ({ x: this.spot(l.at)?.x ?? 0, w: 90 }))]; return [250, 830, 540, 400, 700, 120, 960].sort((a, b) => taken.reduce((n, t) => n + (Math.abs(t.x - a) < t.w + 110 ? 1 : 0), 0) - taken.reduce((n, t) => n + (Math.abs(t.x - b) < t.w + 110 ? 1 : 0), 0))[0]; }
  wallSwitch() { this.S.make(SWITCH); const l = this.laid.get(SWITCH.id); if (l) return this.spot(l.at)!.x; this.lay(SWITCH.id, "wall", this.lim0); return this.spot(this.laid.get(SWITCH.id)!.at)!.x; }
  /** small things put away in a pocket: they are nowhere to be seen until they are used again */ pocketed = new Set<string>(); lim0 = 0; torch = false; /** the lamps of the place are out */ dark = false; /** the flame it is lit by, and whether it burns */ flame?: string; burns = false; missed: (who: string, why: string) => void = () => {};
  nudge(t: string, by: number, to?: string) { const l = this.laid.get(t); if (!l) return; const dir = to ? Math.sign(this.x(to) - this.pointOf(t).x) || 1 : Math.sign(this.pointOf(t).x - 540) || 1, dx = Math.max(-190, Math.min(190, l.dx + dir * by)); l.dx = dx; for (let i = 1; i <= 4; i++) this.lays.push({ f: this.g - 12 + i * 3, k: { thing: t, at: l.at, dx: Math.round(dx - dir * by * (1 - i / 4)) } }); }
  /** pushed under a piece, at the edge next to whoever hides it */
  tuck(who: string, t: string, on: string) { const p = this.piece(on)!, cx = p.x + p.w / 2, h = this.half(who), at = Math.max(h + 100, Math.min(W - h - 100, this.x(who))), d = Math.sign(cx - at) || 1, /* (clear of a wide body, which would stand before it for the rest of the reel) */ x = Math.max(p.x + 50, Math.min(p.x + p.w - 50, d > 0 ? Math.max(underX(p, { x: at }), at + h + 60) : Math.min(underX(p, { x: at }), at - h - 60))), dx = Math.round(x - p.x - p.w / 2); this.S.held.delete(t); this.laid.set(t, { at: on, dx, under: true }); this.lays.push({ f: this.g, k: { thing: t, at: on, dx, under: true } }); return x; }
  /** a telephone or a mobile that lies about starts ringing, or stops */
  rings(t: string, on: boolean, f = this.g) { const l = this.laid.get(t); if (!l || !!l.ring === on) return; l.ring = on; this.lays.push({ f, k: { thing: t, at: l.at, ...(l.dx ? { dx: l.dx } : {}), ...(l.wall ? { wall: true } : {}), ...(l.under ? { under: true } : {}), ...(on ? { ring: true } : {}) } }); }
  /** half of what somebody takes up of the floor, px, from the body their recipe gives them */
  half(who: string) { try { const r = (this.S.bodies ??= recipesOf({ characters: this.S.t.characters && [...this.S.t.characters], things: [...this.S.things.values()], template: this.S.t.template, gen: this.S.t.gen })).get(who); if (r) { const b = bodyOf(r), th = this.S.things.get(who), px = th ? (Math.min(1.3, th.height) * 600) / b.H : 536, arm = b.limbs.find((l) => l.use === "arm"); return b.form === "upright" ? Math.max(b.head.rx, ...[0.1, 0.45, 0.8].map((u) => b.girth(u).rx), Math.abs(arm?.at[0] ?? 0) + (arm?.r0 ?? 0) * 1.6) * px : b.H * px * 0.6; } } catch { /* no recipe: the kit's narrow body */ } return 80; }
  /** whoever stands in front of a thing that is about to be used gives it room, at the cut when the scene has only begun */
  clearOf(t: string, who: string) { const l = this.laid.get(t); if (!l || l.at.startsWith("@") || l.wall) return; const x = this.pointOf(t).x, me = this.x(who) < x ? -1 : 1; for (const o of this.others(who)) { const need = this.half(o.w) + 110, q = this.st.get(o.w)!; if (o.sit || q.high || q.kneel || this.S.beasts.has(o.w) || Math.abs(o.x - x) >= need) continue; const to = Math.max(120, Math.min(W - 120, x - me * need)); if (this.g - this.lim < 40) this.shift(o.w, to, x, this.lim); else { const g = this.g; this.go(o.w, `@${Math.round(to)},${ROW}`, "back"); this.g = g; } } }
  /** how close a hand has to be to work on something: a child's arm is shorter */
  arm(who: string) { return this.S.t.characters?.find((c) => c.id === who)?.age === "child" ? 0.7 : 1; }
  /** the bit of floor beside somebody where a big thing they let go of lies clear of everybody and of what lies there already: in front of the row of feet, never in the air behind them */
  aside(who: string): string { const x = this.x(who), o = [...this.others(who).map((p) => p.x), ...[...this.laid.values()].filter((l) => l.at.startsWith("@") && !l.wall).map((l) => this.spot(l.at)?.x ?? 0)], room = (v: number) => Math.min(300, ...o.map((q) => Math.abs(q - v))); return `@${Math.round([x - 190, x + 190, x - 330, x + 330].filter((v) => v > 90 && v < W - 90).sort((a, b) => room(b) - room(a) || Math.abs(a - x) - Math.abs(b - x))[0] ?? this.freeX())},${ROW + 24}`; }
  hold(who: string, t: string | null, was?: string) { const f = this.g; if (t === null) { this.key(who, { hold: null }, f); if (was) this.S.held.delete(was); return; } const h = this.holder(t); if (h === who) { /* (handed over in an earlier picture of another set: this one is told again) */ if (f - this.lim < 3) this.key(who, { hold: t }, f); return; } for (const [x, w] of [...this.S.held]) if (w === who) { this.S.held.delete(x); if (/candle|মোম/i.test(this.wordsOf(x))) this.lay(x, this.surface() ?? `@${this.freeX()},${ROW + 10}`); else if ((this.S.things.get(x)?.height ?? 0) > 0.2) this.lay(x, this.aside(who)); /* (something big in the hand is put down beside them, it does not vanish) */ } if (h) this.key(h, { hold: null }, f); this.S.held.set(t, who); this.laid.delete(t); this.key(who, { hold: t }, f); }
  take(who: string, t: string) { if (this.holder(t) === who) return; if (this.st.get(who)?.high && this.laid.get(t)?.at.startsWith("@")) { const g = this.g; this.g = this.lim; this.hold(who, t); this.g = g; return; } /* (nobody climbs down for what they throw from up there) */ this.nearThing(who, t); this.step(who, 13, "grip", t); this.hold(who, t); this.g += 1; }
  putDown(who: string, t: string, on?: string) { const at = on ?? `@${Math.round(this.x(who) + (this.st.get(who)?.face ?? 1) * 100)},${ROW + 10}`; if (on) { this.nearPiece(who, on); } this.step(who, 12, "reach", on ?? "floor"); this.hold(who, null, t); this.lay(t, at); this.wait(4); }
  wear(who: string, t: string, on: boolean) { const kind = isWorn(t) ? t : wornKindOf(this.wordsOf(t)); if (!kind) return; this.wears.push({ f: this.g, k: { who, kind, on, ...(this.S.things.has(t) ? { thing: t } : {}) } }); if (on) this.S.worn.set(t, who); else this.S.worn.delete(t); }
  light(on: boolean, k?: number, start = false) { this.dark = !on; this.lights.push({ f: start ? this.lim : this.g, k: { on, ...(k ? { k } : {}) } }); }
  /** a flame goes out or is lit: the lamps of the place are out either way, the flame itself lights what is near it (blackout.tsx) */
  source(t: string, on: boolean, start = false) { this.flame = t; this.burns = on; if (!this.dark) { this.dark = true; this.lights.push({ f: this.lim, k: { on: false, k: 0.75 } }); } this.lights.push({ f: start ? this.lim : this.g, k: { on, source: t } }); }
  open(id: string, v: number) { const p = this.piece(id); if (p?.def.can?.includes("open" as never)) this.sets.push({ f: this.g, k: { piece: id, open: v, ...(v ? {} : { over: 0.6 }) } }); }
  // ── coming, going, sitting ──
  side(who: string) { return this.x(who) > W / 2 ? "offRight" : "offLeft"; }
  /** `from`: where they come in (a door): nobody walks in behind the back of whoever stands there already, there is room on the door's side */
  home(who: string, from?: number): string {
    const o = this.others(who), n = o.length, mid = n === 2 ? o.find((p) => p.x === 540) : undefined; if (mid && this.next(who) === mid.w) { const x = o.find((p) => p !== mid)!.x > 540 ? 180 : 900; if (o.every((p) => Math.abs(p.x - x) > 300)) return `@${x},${ROW}`; }
    const off = [...this.st].find(([w, q]) => q.far && !q.out && w !== who); if (off && n <= 1) { const right = this.x(off[0]) < 540, l = right ? [520, 880] : [560, 200], x = n === 0 ? l[0] : l.sort((p, q) => Math.abs(q - o[0].x) - Math.abs(p - o[0].x))[0]; return `@${x},${ROW}`; }
    const want = n === 0 ? [540] : n === 1 ? [325, 755, 170, 910, 540] : [170, 910, 540, 330, 750];
    const past = (x: number) => (from !== undefined && o.some((p) => (p.x - from) * (p.x - x) < 0) ? 130 : 0), clear = (x: number) => Math.min(...o.map((p) => Math.abs(p.x - x)), 999), laid = (x: number) => past(x) + ([...this.laid.values()].some((l) => l.at.startsWith("@") && Math.abs((this.spot(l.at)?.x ?? -999) - x) < 90) ? 60 : 0);
    const best = [...want].sort((a, b) => Math.min(330, clear(b)) - laid(b) - (Math.min(330, clear(a)) - laid(a)))[0];
    if (n >= 1 && clear(best) < 210) { const bk = ["backLeft", "backRight", "backCenter", "backFarRight", "backFarLeft"].filter((b) => !o.some((p) => this.st.get(p.w)!.at === b)).sort((a, b) => clear(this.spot(b)!.x) - clear(this.spot(a)!.x))[0]; if (bk) return bk; }
    return `@${best},${ROW + (best === 540 ? 24 : 0)}`;
  }
  place(who: string) { this.sides(who); const at = this.home(who); this.st.set(who, { at, sit: false, face: this.spot(at)!.x > 540 ? -1 : 1 }); this.key(who, { at, pose: "stand", face: this.spot(at)!.x > 540 ? -1 : 1 }, this.lim); }
  /**
   * Somebody new, and two who are there already: the newcomer's business is with one of them, so that one gets the
   * middle and the newcomer the free side. Moved at the cut; without it they would walk right across the third.
   */
  sides(who: string) {
    const to = this.next(who), o = this.others(who); if (!to || o.length !== 2 || this.g !== this.lim) return;
    const a = o.find((p) => p.w === to), b = o.find((p) => p.w !== to); if (!a || !b || [a, b].some((p) => { const q = this.st.get(p.w)!; return q.sit || q.high || q.lie; })) return;
    const s = b.x > a.x ? 1 : -1, at = (w: string, x: number) => { const k = `@${x},${ROW}`; this.st.get(w)!.at = k; this.key(w, { at: k, pose: "stand" }, this.lim); }; at(a.w, 540); at(b.w, s > 0 ? 900 : 180);
  }
  enter(who: string, run = false, text = "") {
    if (this.fixed(who)) return;
    const s = this.st.get(who), door = this.piece("door"); if (s && !s.out) this.st.delete(who);
    const to = this.home(who, door ? this.spot("door.in")?.x : undefined), tx = this.spot(to)!.x, start = door && this.spot("door.outside") ? "door.outside" : tx > 540 ? "offRight" : "offLeft";
    this.st.delete(who); this.key(who, { at: start, pose: "stand" }, this.lim); this.st.set(who, { at: start, sit: false, face: tx > (this.spot(start)?.x ?? 0) ? 1 : -1 });
    if (start === "door.outside") { this.open("door", 1); this.wait(5); this.go(who, "door.in"); }
    this.go(who, to, run ? "run" : undefined); if (start === "door.outside") this.open("door", 0);
    if (SITW.test(text)) this.sit(who, text);
  }
  exit(who: string, run = false) { if (this.fixed(who)) return; this.up(who); const door = this.piece("door") && this.spot("door.outside"); if (door) { this.nearPiece(who, "door"); this.open("door", 1); this.go(who, "door.in"); this.go(who, "door.outside"); } else this.go(who, this.side(who), run ? "run" : undefined); this.st.get(who)!.out = true; }
  comeOut(who: string, to: string) { const s = this.st.get(who); if (!s || s.out) { this.st.delete(who); this.key(who, { at: "door.outside", pose: "stand" }); this.st.set(who, { at: "door.outside", sit: false, face: 1 }); this.go(who, "door.in"); } this.hug(who, to, "run"); }
  /**
   * How the picture finds somebody when the scene opens (picture.ts): on their seat, in bed, on their knees, with a thing
   * in their arms. At the cut, so nobody is seen getting there. `free`: false while something they do in this section is
   * itself about where they are, which then happens on the stage instead.
   */
  /** who somebody deals with next: whoever comes in stands on the side of that one */ next: (who: string) => string | undefined = () => undefined;
  /** a kneel, a plea: in front of this person, on the side where nobody is in between */
  before(who: string, to: string, gap: number): number { const x = this.x(to), o = this.others(who, to), room = (s: number) => Math.min(...o.filter((p) => (p.x - x) * s > 0).map((p) => Math.abs(p.x - x)), s < 0 ? x : W - x), me = this.x(who) < x ? -1 : 1, side = room(me) > gap + 150 || room(me) >= room(-me) ? me : -me; return Math.max(150, Math.min(W - 150, x + side * gap)); }
  found(s: PicState, free: boolean, first: SceneAct | undefined) {
    // (on a vehicle, or beside one, the memory of the story says where everybody is)
    if (this.fixed(s.who)) { if (s.sad) this.key(s.who, { mood: "sad" }, this.lim); if (s.hold && !s.hands) this.finds(s.who, s.hold, first); return; } if (this.onRide && s.pose === "sit") s = { ...s, pose: undefined, at: undefined };
    const st = this.st.get(s.who), f = this.lim; if (!st || st.out) { if (s.hold && !s.hands && first?.who === s.who) this.finds(s.who, s.hold, first); return; } const beast = this.S.beasts.has(s.who);
    const put = (at: string, sit: boolean, pose: string, more: Partial<St> = {}) => { const face = this.spot(at)?.face ?? st.face; Object.assign(st, { at, sit, high: false, lie: false, asleep: false, kneel: false, far: false, ...more }); this.key(s.who, { at, pose, ...(sit ? {} : { face }) }, f); };
    const taken = (n: string) => [...this.st].some(([w, q]) => w !== s.who && !q.out && q.at === n), clear = (from: number) => [from, from + 150, from - 150, from + 300, from - 300, from + 450, from - 450].filter((x) => x > 120 && x < W - 120).sort((a, b) => Math.min(...this.others(s.who).map((o) => Math.abs(o.x - b)), 240) - Math.min(...this.others(s.who).map((o) => Math.abs(o.x - a)), 240))[0] ?? from;
    const piece = this.layout.placed.find((p) => p.id === s.at || p.kind === s.at || p.thing === s.at), x = this.x(s.who);
    if (s.sad) this.key(s.who, { mood: "sad", look: [0.3, 0.8] }, f);
    if (s.without) this.wears.push({ f, k: { who: s.who, kind: s.without, on: false } });
    // an animal is found where the picture says too: its head out of a tank, or at its ease on a mat
    if (beast && s.pose === "inside" && this.spot("watertank.mouth")) { put("watertank.mouth", false, "stand"); st.high = true; }
    if (beast && s.pose === "lie") { const at = `@${clear(x < 540 ? 330 : 750)},${ROW + 40}:g`; put(at, true, "sit"); if (s.mat) this.mats.push({ f, x: this.spot(at)!.x }); }
    if (free && s.pose === "climb" && this.piece("stairs")) { const p = this.piece("stairs")!; const foot = `@${Math.round(Math.max(100, p.x - 40))},${ROW}`; put(foot, false, "stand"); const g = this.g; this.g = Math.max(this.g, f + 6); this.go(s.who, "stairs.top", "run"); /* (once, step by step at a pace the eye can follow, then a little dance up there while the words last: neither a statue at the top nor down and up again like a ball) */ if (!first) for (let q = 0, f1 = this.g + 2; f1 + 14 < this.till; q++, f1 += 16) this.key(s.who, { pose: ["cheer", "handsHips", "clap", "handsHips"][q % 4], ...(q ? {} : { mood: "happy", emote: "music" }) }, f1); this.g = g; }
    if (free && !beast && s.far && !s.pose && !st.sit) {
      const tree = s.at === "tree" && this.spot("tree.far") ? "tree.far" : undefined, back = ["backFarLeft", "backFarRight", "backLeft", "backRight"].filter((b) => !taken(b)).sort((a, b) => Math.min(...this.others(s.who).map((o) => Math.abs(o.x - this.spot(b)!.x)), 500) - Math.min(...this.others(s.who).map((o) => Math.abs(o.x - this.spot(a)!.x)), 500))[0];
      if (tree ?? back) {
        put((tree ?? back)!, false, "stand"); st.far = true;
        // whoever the scene is about leaves that side of the picture open
        const fx = this.x(s.who); for (const o of this.others(s.who)) { const q = this.st.get(o.w)!; if (q.sit || q.high || Math.abs(o.x - fx) > 300 || this.others("").length > 2) continue; const k = `@${fx < 540 ? 520 : 560},${ROW}`; q.at = k; this.key(o.w, { at: k, pose: "stand" }, f); }
      }
    }
    if (free && !beast) {
      if ((s.pose === "sleep" || s.pose === "lie")) { const n = piece && this.spot(`${piece.id}.lie`) ? `${piece.id}.lie` : Object.keys(this.layout.spots).find((k) => k.endsWith(".lie") && !taken(k)); if (n) { put(n, true, "lie", { lie: true, asleep: s.pose === "sleep" }); const p = this.layout.placed.find((q) => n.startsWith(`${q.id}.`)); if (p) for (const o of this.others(s.who)) if (!o.sit && o.x > p.x - 60 && o.x < p.x + p.w + 60) this.shift(o.w, Math.max(110, Math.min(W - 110, p.flip ? p.x - 110 : p.x + p.w + 110)), x, f); } else { const at = `@${clear(x)},${ROW + 40}:g`; if (s.pose === "sleep") put(at, true, "lie", { lie: true, asleep: true }); } }
      else if (s.pose === "sit") {
        const seats = Object.keys(this.layout.spots).filter((n) => this.spot(n).kind === "sit" && !/driver|seat$/.test(n) && !taken(n)), n = s.at === "floor" ? undefined : (piece && seats.find((k) => k.startsWith(`${piece.id}.`))) ?? (s.at === "tree" ? undefined : seats[0]);
        if (s.at === "tree" && this.spot("tree.branch")) { const full = [...this.st].some(([w, q]) => w !== s.who && !q.out && q.at === "tree.branch"); if (full) { put("tree.branch2", true, "sit", { high: true }); } else if (st.at !== "tree.branch2") put("tree.branch", true, "sit", { high: true }); } else if (st.sit && !st.lie && !n) { /* already sitting */ } else if (n) { put(n, true, "sit"); const sx = this.x(s.who), l = sx - 400 > 150 || sx > 540; for (const o of this.others(s.who)) if (!o.sit && Math.abs(o.x - sx) < 400) this.shift(o.w, Math.max(190, Math.min(W - 190, sx + (l ? -400 : 400))), sx, f); } else if (s.at !== "tree") put(`@${clear(x)},${ROW + 40}:g`, true, "sit");
      } else if (s.pose === "up" && piece && this.spot(`${piece.id}.top`)) put(`${piece.id}.top`, false, "stand", { high: true });
      else if (s.pose === "under" && piece && this.spot(`${piece.id}.under`)) put(`${piece.id}.under`, false, "hide");
      else if (s.pose === "kneel" && s.before && this.st.get(s.before) && !this.st.get(s.before)!.out) { for (const [t, w] of [...this.S.held]) if (w === s.who && !s.hold && (this.S.things.get(t)?.height ?? 0) > 0.2) { this.S.held.delete(t); if (this.handBack(s.who, t)) this.key(s.who, { hold: null }, f); else this.S.held.set(t, w); } put(`@${Math.round(this.before(s.who, s.before, 300))},${ROW}`, false, "stand", { kneel: true }); const o = this.st.get(s.before)!, d = this.x(s.who) > this.x(s.before) ? 1 : -1; if (!o.sit) { o.face = d; this.key(s.before, { face: d }, f); } st.face = -d as 1 | -1; this.key(s.who, { face: st.face }, f); }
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
  /** somebody who stands about gives the one the picture is of their room: at the cut, and turned to them */
  shift(who: string, x: number, to: number, f: number) { const q = this.st.get(who)!; if (this.fixed(who) || q.high || q.kneel) return; q.at = `@${Math.round(x)},${ROW}`; q.face = to > x ? 1 : -1; this.key(who, { at: q.at, pose: "stand", face: q.face }, f); }
  /** a thing the picture puts in somebody's hand, unless the scene is about how it gets there */
  finds(who: string, words: string, first: SceneAct | undefined) {
    const t = this.thingIn(words); if (!t || this.S.people.has(t) || this.S.worn.has(t) || (this.S.things.get(t)?.height ?? 0) > 0.8) return;
    if (first && (first.thing === t || this.thingIn(first.text ?? "") === t) && /^(?:pick-up|give|catch)$/.test(first.do) && (first.do === "give" ? first.to === who : first.who === who)) return;
    if (this.holder(t) === who || this.layout.placed.some((p) => p.thing === t)) return;
    const g = this.g; this.g = this.lim; this.hold(who, t); this.g = g;
  }
  mats: { f: number; x: number; eggs?: boolean }[] = [];
  hug(who: string, to: string, by?: ActorKey["by"]) { if (this.fixed(who) || this.fixed(to)) { this.key(who, { mood: "happy" }); this.step(who, 30, "reach", `${to}.shoulder`); return; } if (this.st.get(to)?.sit) { const x = this.x(to); this.up(to); this.go(to, `@${Math.round(Math.max(180, Math.min(W - 180, x)))},${ROW}`); } this.nearWho(who, to, 160, by); this.step(who, 12, "reach", `${to}.back`, { part: "graspers" }); this.back(10); this.step(to, 12, "reach", `${who}.back`, { part: "graspers" }); this.step(who, 34, "hold", `${to}.back`, { part: "graspers" }); this.back(33); this.step(to, 34, "hold", `${who}.back`, { part: "graspers" }); }
  sit(who: string, text: string) {
    if (this.fixed(who)) return;
    const s = this.st.get(who); if (!s) { this.place(who); }
    // from lying down: up on the edge of the same bed, the feet come down to the floor
    if (s?.lie && s.at.endsWith(".lie")) { const edge = s.at.replace(/lie$/, "sit"); if (this.spot(edge) && ![...this.st].some(([w, q]) => w !== who && !q.out && q.at === edge)) { this.key(who, { at: edge, pose: "sit", mood: "neutral", emote: null }); Object.assign(s, { at: edge, sit: true, lie: false, asleep: false }); this.wait(20); return; } }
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
    if (thing) R.hold(who, thing); else if (/ফোন|phone/i.test(text)) { const p2 = IMPLIED.find((x) => x.id === "receiver")!, g = R.g; R.S.make(p2); /* (it is in the hand when the picture opens) */ R.g = R.lim; R.hold(who, p2.id); R.g = g; }
    // held up to something: the arm is up from the first moment, through every jump, and stays there
    if (/উঁচু|\bup high\b|\bin the air\b/i.test(text) && [...R.S.held.values()].includes(who)) { R.steps.push({ f: R.lim, n: Math.max(30, R.till - R.lim), who, do: "hold", target: "up", amount: 0 }); R.S.raised.add(who); R.step(who, 44, "jump", undefined, { amount: 2 }); }
    else if (/হাত বাড়|হাত বাড়|উঁচু|\breach/i.test(text)) { R.step(who, 40, "jump", undefined, { amount: 1 }); R.back(38); R.step(who, 36, "hold", "up"); } else R.step(who, 44, "jump", undefined, { amount: 2 });
  },
  fall: ({ who, text, R }) => {
    if (/ঢলে|ঘুম|অজ্ঞান|asleep|faint|passes? out/i.test(text)) { const s = R.st.get(who); if (!s) return false; R.up(who); const x = Math.round(Math.max(330, Math.min(W - 330, R.x(who)))), at = `@${x},${ROW + 30}:g`; R.key(who, { at, pose: "lie", mood: "sleepy", emote: "sleep" }); Object.assign(s, { at, sit: true, lie: true, asleep: true }); if (/বালিশ|pillow/i.test(text)) { R.S.make(PILLOW); R.lay(PILLOW.id, `@${Math.round(x + (R.spot(at)?.face ?? s.face) * -205)},${ROW + 34}`); } R.wait(12); R.shake(); R.wait(20); return; }
 if (/হাত\S* .*টেবিল|hand .*table/i.test(text)) { const t = R.surface(); if (!t) return false; R.nearPiece(who, t); R.step(who, 12, "reach", t); R.step(who, 14, "press", t); R.shake(); R.wait(10); return; } const s = R.st.get(who); if (s?.sit || s?.high) R.up(who); R.wait(5); R.act("fall", { who, to: who }); R.wait(34); },
  give: ({ who, to, thing, text, R }) => {
    const t = thing ?? R.thingIn(text), other = to ?? R.namedIn(text, who); if (!t || !other) return false;
    const s = R.st.get(who), kneel = /হাঁটু|\bkneel/i.test(text);
    if (/পকেট|pocket/i.test(text)) R.step(who, 10, "reach", "self.pocket");
    if (R.laid.has(t) && !R.holder(t)) R.take(who, t); else R.hold(who, t);
    // somebody who only looks out over the rim has no hand for a plate: it is put down on the lid before them, and they bend to it
    const rim = R.st.get(other)?.at.endsWith(".mouth") ? R.piece(R.st.get(other)!.at.split(".")[0]) : undefined;
    if (rim) {
      R.nearWho(who, other); const d = R.x(who) > R.x(other) ? 1 : -1; const at = `${rim.id}.mouth`, dx = Math.round(d * Math.min(rim.w * 0.34, 135)); R.lays.push({ f: R.g + 14, k: { thing: t, at, dx, lift: FLOOR + BASE + 40 - (R.spot(at)?.y ?? ROW) + 178 } }); R.laid.set(t, { at, dx }); R.step(who, 14, "reach", at, { amount: 0 }); R.key(who, { hold: null }); R.S.held.delete(t);
      R.steps.push({ f: R.g + 4, n: Math.max(30, R.till - R.g), who: other, do: "look", target: t }); R.key(other, { face: d as 1 | -1 }); R.S.fed.add(t); R.wait(20); return; }
    void s; R.nearWho(who, other, kneel ? ARM + 60 : 252); if (kneel) { R.step(who, 40, "kneel"); R.back(32); }
    R.step(who, 12, "reach", `${other}.front`, { amount: 0 }); R.back(9); R.step(other, 11, "reach", `${who}.hand`, { amount: 0 }); R.act("give", { who, thing: t, to: other }); R.S.held.set(t, other); R.S.gave.set(t, who); for (const [x, w] of [...R.S.held]) if (w === other && x !== t) R.S.held.delete(x); R.wait(9); R.apart(who, other);
  },
  throw: ({ who, to, thing, text, R }) => { const t = thing ?? R.thingIn(text); if (!t) return false; if (R.laid.has(t)) R.take(who, t); else R.hold(who, t); R.wait(4); if (/মেঝেতে|উল্টে|\bfloor\b/i.test(text)) { R.step(who, 12, "hold", "self.wave"); R.act("throw", { who, thing: t, to: "off", result: "miss" }); } else { const o = to ?? (/দিকে|\bat\b/i.test(text) ? R.namedIn(text, who) : undefined); if (o) R.face(who, R.x(o)); R.wait(10); R.act("throw", { who, thing: t, to: o ?? "off", result: o ? "hit" : "miss" }); } R.S.held.delete(t); R.wait(26); },
  drop: ({ who, thing, text, R }) => {
    const t = thing ?? R.thingIn(text); if (!t) return false;
    if (/রাখ|\bputs?\b|\bplaces?\b|\bsets?\b/i.test(text)) { R.hold(who, t); R.wait(6); R.putDown(who, t, R.pieceIn(text) ?? R.surface()); R.shake(); return; }
    const down = R.st.get(who)?.sit; R.hold(who, t); if (down && (R.S.things.get(t)?.height ?? 1) < 0.3) R.step(who, 14, "hold", "self.front"); /* (in a lap nobody sees what it is that falls) */ R.wait(6); R.act("drop", { who, thing: t }); R.S.held.delete(t); if (/\bcup\b|\bglass\b|কাপ|গ্লাস/i.test(R.wordsOf(t))) R.S.fell.set(t, R.scene); /* it slips out of the hand: nobody throws an arm up, they sag */ R.key(who, { pose: down ? "sitSlump" : "slump" }, R.g + 5); R.wait(22); R.laid.set(t, { at: `@${Math.round(Math.max(130, Math.min(W - 130, R.x(who) + (R.st.get(who)?.face ?? 1) * 72)))},${ROW}`, dx: 0 });
  },
  hit: ({ who, to, thing, text, R }) => { const t = to ?? R.pieceIn(text); if (thing) R.hold(who, thing); if (!t) return false; if (R.st.has(t)) R.nearWho(who, t); else R.nearPiece(who, t); R.step(who, 9, "hold", "self.wave"); R.step(who, 20, "press", R.st.has(t) ? `${t}.shoulder` : t, { amount: 2 }); R.shake(); if (thing && /ছিটকে|slips?|flies/i.test(text)) { R.act("drop", { who, thing }); R.S.held.delete(thing); R.wait(14); } },
  kick: ({ who, to, thing, R }) => { const t = thing ?? "football"; if (!thing) R.S.make({ id: "football", what: "a football", height: 0.22 }); if (R.laid.has(t)) R.near(who, R.pointOf(t), 90); R.wait(10); R.act("kick", { who, thing: t, to: to ?? "off", result: to ? "hit" : "miss" }); R.wait(26); },
  "pick-up": ({ who, thing, text, R }) => {
    const t = thing ?? R.thingIn(text); if (!t) return false; const on = R.S.worn.get(t);
    if (R.pocketed.delete(t)) { R.step(who, 11, "reach", "self.pocket"); R.hold(who, t); R.step(who, 22, "hold", "self.front"); return; }
    if (/telephone|টেলিফোন/i.test(R.wordsOf(t)) && /রিসিভার|কানে|receiver|\bear\b/i.test(text)) { if (!R.where(t)) R.lay(t, R.homeOf(t), R.lim); R.nearThing(who, t); R.step(who, 13, "grip", t); R.rings(t, false); R.S.make(HANDSET); R.hold(who, HANDSET.id); R.step(who, 12, "reach", "self.ear"); /* (at the ear for as long as the scene lasts) */ R.steps.push({ f: R.g, n: Math.max(30, R.till - R.g), who, do: "hold", target: "self.ear" }); R.g += Math.round(30 * R.hurry); return; }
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
      // seized by the wrist, not held by the hand: they stay an arm apart, and whoever is caught leans back from it
      if (/খপ|চেপে ধর|শক্ত করে ধর|পাকড়|পাকড়|\b(?:grabs?|seizes?|clamps?|catches)\b/i.test(text) && !/ওড়না|ওড়না|আঁচল/.test(text) && !os?.sit && !os?.high && !os?.lie) {
        const small = [...R.S.held].filter(([t, w]) => (w === who) && (R.S.things.get(t)?.height ?? 0) > 0.05); if (small.length) R.free(who);
        R.nearWho(who, o, Math.max(230, R.half(who) + R.half(o) + 110)); R.key(o, { mood: "nervous" }); R.step(who, 9, "reach", `${o}.hand`); const g = R.g, n = Math.max(40, Math.min(R.till - g - 4, 120)); R.steps.push({ f: g - 3, n, who: o, do: "lean", target: "ahead", amount: -0.55 }); R.steps.push({ f: g, n, who, do: "hold", target: `${o}.hand` }); /* (the caught arm is drawn out towards them, high enough that nobody has to bow for it) */ R.steps.push({ f: g - 9, n: 9, who: o, do: "reach", target: `${who}.front`, amount: 0 }); R.steps.push({ f: g, n, who: o, do: "hold", target: `${who}.front`, amount: 0 }); R.g += Math.round(Math.min(n, 60) * R.hurry); return; }
      if (!/টান|pull/i.test(text)) { R.free(who); R.free(o); } R.nearWho(who, o, 200); const part = /ওড়না|ওড়না|আঁচল|কোনা|sleeve|scarf/i.test(text) ? (R.arm(who) < 1 ? "hand" : "sleeve") : "hand";
      if (part === "hand" && !os?.high && !R.S.held.size || part === "hand" && ![...R.S.held.values()].includes(o)) R.meet(o, who, 46); R.step(who, 12, "reach", `${o}.${part}`); if (os?.high) { R.step(who, 12, "hold", `${o}.${part}`); R.go(o, `@${Math.round(R.x(who) + (R.x(who) > 540 ? -230 : 230))},${ROW}`, "leap"); R.face(o, R.x(who)); return; }
      // somebody who sits is not bent over: down beside them, and the hand is kept for what is said next
      if (os?.sit && !os.high && !ms?.sit && part === "hand") { R.steps.push({ f: R.g - 10, n: Math.max(30, R.till - R.g + 10), who, do: "kneel" }); const n = Math.max(30, R.till - R.g); R.steps.push({ f: R.g, n, who, do: "hold", target: `${o}.hand` }); for (const q of R.steps) if (q.who === o && q.do === "hold" && q.f + q.n >= R.g) q.n = Math.max(q.n, R.till - q.f); R.S.grips.set(who, { o, scene: R.scene }); R.g += Math.round(Math.min(n, 34) * R.hurry); return; }
      R.step(who, 34, "hold", `${o}.${part}`, /দুই হাত|both hands/i.test(text) ? { part: "graspers" } : {}); return;
    }
    const by = R.holder(t); if (by && by !== who) { R.nearWho(who, by, 200); R.step(who, 10, "grip", `${by}.hand`); } else if (!by && (R.laid.has(t) || R.layout.placed.some((p) => p.thing === t))) R.take(who, t);
    if (!R.S.worn.has(t)) R.hold(who, t);
    if (/বিছিয়ে|বিছিয়ে|\bspreads?\b/i.test(text)) { R.putDown(who, t); return; }
    if (to && R.S.people.has(to)) { const at = /কান|\bear\b/i.test(text) ? "ear" : /মুখ|\bmouth\b|\bface\b/i.test(text) ? "mouth" : /চোখ|\beyes?\b/i.test(text) ? "eyes" : /গুঁজ|হাতে/.test(text) ? "hand" : "front"; R.nearWho(who, to); R.step(who, 14, "reach", `${to}.${at}`); if (at === "hand") { R.act("give", { who, thing: t, to }); R.S.held.set(t, to); R.wait(14); return; } if (at === "ear" && /phone|mobile|ফোন/i.test(R.wordsOf(t))) {
        // it stays at the ear until the one who listens takes it, and never goes from the picture in between
        const n = Math.max(24, Math.min(110, R.till - R.g - 26)); R.step(who, n / R.hurry, "hold", `${to}.ear`); R.back(8); R.step(to, 9, "reach", `${who}.hand`, { amount: 0 }); R.act("give", { who, thing: t, to }); R.S.held.set(t, to); R.S.gave.set(t, who); R.step(to, 40, "hold", "self.ear", { amount: 0 }); return; }
      R.step(who, 32, "hold", `${to}.${at}`); return; }
    R.step(who, 12, "reach", /উঁচু|\bup\b|high/i.test(text) ? "up" : /দূরে|away/i.test(text) ? "ahead" : /বুকের|chest/i.test(text) ? "self.chest" : /মুখ ঢুকিয়ে|মুখ ঢুকিয়ে|\binside\b/i.test(text) ? "self.face" : "self.front");
    R.step(who, 30, "hold", /উঁচু|\bup\b|high/i.test(text) ? "up" : /দূরে|away/i.test(text) ? "ahead" : /বুকের|chest/i.test(text) ? "self.chest" : /মুখ ঢুকিয়ে|মুখ ঢুকিয়ে|\binside\b/i.test(text) ? "self.face" : "self.front");
  },
  point: ({ who, to, thing, text, R }) => { let t = to && R.S.people.has(to) ? `${to}.face` : thing ?? (R.namedIn2(text, who) ? `${R.namedIn2(text, who)}.face` : R.pieceIn(text)) ?? "ahead"; if (thing && !R.where(thing)) R.lay(thing, R.homeOf(thing), R.lim); if (/ফ্যান|ওপরে|উপরে|\bup\b/i.test(text)) t = "up"; const cane = /বেত|\bcane\b|stick/i.test(text); if (cane) { R.S.make({ id: "cane", what: "a thin cane", height: 0.4, parts: [part("line", 50, 50, 96, 4, "#a9713f", { thick: 6, rot: 90, role: "body" })] }); R.hold(who, "cane"); R.nearThing(who, thing ?? t); R.step(who, 10, "reach", t); R.step(who, 24, "press", t, { amount: 3 }); return; } R.step(who, 12, "reach", t, { amount: 0 }); R.step(who, 32, "reach", t, { amount: 0 }); },
  wave: ({ who, to, thing, R }) => { if (to && to !== who) R.face(who, R.x(to)); if (thing) { R.hold(who, thing); R.step(who, 10, "reach", "self.wave"); R.step(who, 36, "wipe", "self.wave", { amount: 1.2 }); } else { R.key(who, { pose: "wave", mood: "happy" }); R.step(who, 40, "wipe", "self.wave", { amount: 0.8 }); R.key(who, { pose: "stand" }); } },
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
    if (/কানে আঙুল|ears?\b/i.test(text)) { R.free(who); R.step(who, 10, "reach", "self.ear", { part: "graspers" }); R.step(who, 40, "hold", "self.ear", { part: "graspers" }); return; }
    if (thing) { const h = R.holder(thing), sf = R.pieceIn(text) ?? R.surface(); if (h && h !== who) { R.nearWho(who, h, Math.max(200, R.half(who) + R.half(h) + 60)); R.meet(h, who, 12); R.step(who, 10, "grip", `${h}.hand`); R.hold(who, thing); } else R.take(who, thing); if (sf) {
        // on their own side of it: a turn on the spot, down on a knee, and in under the near edge; whoever they took it from steps back
        const p = R.piece(sf)!, mid = p.x + p.w / 2, me = R.x(who), far = Math.abs(me - mid) > p.w / 2 + 150; if (far) R.nearPiece(who, sf); R.face(who, mid);
        const x = underX(p, { x: R.x(who), face: R.st.get(who)?.face }); if (h && h !== who) { const need = R.half(h) + 190, d = R.x(h) >= me ? 1 : -1; if ((R.x(h) - x) * d < need) { const g = R.g; R.go(h, `@${Math.round(Math.max(110, Math.min(W - 110, x + d * need)))},${ROW}`, "back"); R.face(h, me); R.g = g; } }
        R.wait(h ? 24 : 4); R.step(who, 40, "kneel"); R.back(33); R.steps.push({ f: R.g, n: Math.round(30 * R.hurry), who, do: "look", target: "down" }); R.step(who, 16, "reach", `${sf}.under`); R.hold(who, null, thing); R.tuck(who, thing, sf); R.step(who, 12, "push", `${sf}.under`); } else { R.step(who, 14, "reach", "self.back"); R.hold(who, null, thing); } R.wait(6); return; }
    const p = R.pieceIn(text) ?? R.layout.placed.find((q) => R.spot(`${q.id}.hide`))?.id; if (p && R.spot(`${p}.hide`)) { R.up(who); R.go(who, `${p}.hide`, "run"); R.key(who, { pose: "leanIn" }); R.wait(10); return; }
    if (p && R.spot(`${p}.under`)) { R.go(who, `${p}.under`); R.key(who, { pose: "hide" }); return; } return false;
  },
  knock: ({ who, thing, text, R }) => {
    let on = R.pieceIn(text); if (thing && wornKindOf(R.wordsOf(thing)) === "ring") { if (R.S.worn.get(thing) !== who) R.wear(who, thing, true); on ??= R.surface(); } else if (thing && !on) { if (!R.where(thing)) R.lay(thing, R.homeOf(thing), R.lim); on = thing; } on ??= R.piece("door")?.id ?? R.surface(); if (!on) return false;
    R.nearThing(who, on); R.step(who, 10, "reach", on, /দুই হাত|both/i.test(text) ? { part: "graspers" } : {}); if (R.piece(on)?.def.can?.includes("knock" as never)) R.sets.push({ f: R.g + 3, k: { piece: on, knock: 1 } }); R.step(who, 30, "press", on, { amount: 3, ...(/দুই হাত|both/i.test(text) ? { part: "graspers" } : {}) });
  },
  eat: ({ who, thing, R }) => { if (thing) R.take(who, thing); R.step(who, 12, "reach", "self.mouth"); R.step(who, 16, "hold", "self.mouth"); R.step(who, 10, "reach", "self.front"); R.step(who, 12, "reach", "self.mouth"); R.step(who, 12, "hold", "self.mouth"); },
  drink: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(text), own = !t && ![...R.S.held.values()].includes(who); if (t) R.hold(who, t); /* (nobody drinks from an empty hand) */ R.key(who, { mood: "happy", ...(own ? { hold: "cup" } : {}) }, own ? R.lim : R.g); R.step(who, 14, "reach", "self.mouth"); R.step(who, 30, "hold", "self.mouth"); if (own) R.key(who, { hold: null }, R.g + 24); },
  call: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(`${text} ফোন`); if (t) R.hold(who, t); R.step(who, 12, "reach", "self.ear"); R.step(who, 36, "hold", "self.ear"); },
  type: ({ who, thing, text, R }) => { const t = thing ?? R.thingIn(`${text} ফোন`); if (t) R.hold(who, t); R.step(who, 10, "reach", "self.front", { part: "graspers" }); R.step(who, 36, "press", "self.front", { part: "graspers", amount: 6 }); },
  // a dance is hips and feet as much as hands: a small step to each side with every change of the arms
  dance: ({ who, R }) => { const was = R.st.get(who); if (was?.sit && !was.high) { /* whoever sits gets up for it */ was.sit = false; R.key(who, { pose: "stand", at: `@${Math.round(Math.max(210, Math.min(W - 210, R.x(who))))},${ROW}` }); R.wait(8); } const st = R.st.get(who), x = Math.max(210, Math.min(W - 210, R.x(who))), foot = st && !st.sit && !st.high; for (let i = 0; i < 6; i++) { R.key(who, { pose: i % 2 ? "cheer" : "swing", mood: "happy", face: i % 2 ? 1 : -1, ...(foot ? { at: `@${Math.round(x + (i % 2 ? 34 : -34))},${ROW}`, walk: true } : {}) }); /* (a walk swings the arms down, so the hands go up by steps: first one, then the other) */ if (foot) R.steps.push({ f: R.g + 1, n: 13, who, do: "reach", target: "up", part: i % 2 ? "grasper" : "grasper2" }); R.wait(13); } R.key(who, { pose: "stand" }); if (foot) st.at = `@${Math.round(x + 34)},${ROW}`; },
  hug: ({ who, to, text, R }) => { const o = to ?? R.namedIn(text, who); if (!o) return false; R.hug(who, o); },
};
/** where a walk of somebody already in the scene starts: the free side of the stage, so a speaker stays in the picture; else from outside */
const fromSide = (R: Run, who: string, left: boolean) => { const x = left ? 110 : W - 110; return R.others(who).some((q) => Math.abs(q.x - x) < 290) ? (left ? "offLeft" : "offRight") : `@${x},${ROW}`; };
function walkOff(who: string, to: string | undefined, text: string, R: Run, by?: ActorKey["by"]) {
  const k0 = R.keys.length;
  if (/পা টিপে|tiptoe|sneak/i.test(text)) R.key(who, { mood: "nervous" });
  if (by === "back") { const o = R.others(who)[0]?.x ?? 540, steps = R.layout.placed.find((p) => p.thing === "stonesteps"); if (steps) {
      // up and away from the other one, looking at them: from the foot of the steps, with the other a body's width clear of it
      const at = `${steps.id}.top`, top = R.spot(at)?.x ?? 540, d = o > top ? 1 : -1, w = Math.max(150, steps.w * 0.55), foot = top + d * w, n = R.others(who)[0]?.w;
      if (R.g - R.lim < 40 && !R.st.get(who)?.sit && !R.st.get(who)?.high) { if (n && Math.abs(o - foot) < R.half(n) + R.half(who) + 70) R.shift(n, Math.max(110, Math.min(W - 110, foot + d * (R.half(n) + R.half(who) + 90))), top, R.lim); R.shift(who, foot, o, R.lim); }
      R.go(who, at, "back"); R.key(who, { face: d as 1 | -1 }); const q = R.st.get(who); if (q) q.face = d as 1 | -1; R.steps.push({ f: R.g, n: 40, who, do: "lean", target: "ahead", amount: -0.4 }); return; } const x = o > R.x(who) ? Math.max(100, R.x(who) - 260) : Math.min(W - 100, R.x(who) + 260); R.go(who, `@${Math.round(x)},${ROW}`, "back"); return; }
  if (/পিছে|পেছন পেছন|বেরিয়ে|বেরিয়ে|সিঁড়ির দিকে|সিঁড়ির দিকে|\bafter (?:him|her|them)\b|\baway\b|\bout\b/i.test(text)) { R.exit(who, by === "run"); return; }
  if (/ঢোকে|ঢুকে|\binto the\b/i.test(text)) { R.enter(who, by === "run", text); return; }
  // somebody storms in: at the one the scene is about, not to a free place beside everybody
  const storm = by === "run" && !to && /তেড়ে|তেড়ে|ধেয়ে|ধেয়ে|\bcharg|\bstorm|\brush\w* at\b/i.test(text), front = storm ? R.others(who).filter((q) => !R.st.get(q.w)!.far && !R.S.beasts.has(q.w)).sort((a, b) => Math.abs(a.x - 540) - Math.abs(b.x - 540))[0]?.w : undefined;
  const o = to && R.S.people.has(to) ? to : front, t = o ?? R.pieceIn(text) ?? (to ? R.thingIn(to) ?? R.pieceIn(to) : undefined) ?? R.namedIn2(text, who) ?? [R.thingIn2(text)].find((x) => x && R.holder(x) !== who);
  const s = R.st.get(who), fresh = !s || s.out || (R.g - R.lim < 14 && !R.S.seen.has(who));
  if (fresh) {
    R.st.delete(who);
    // in from the side with nobody in between: a run never goes across the face of somebody who stands there
    const goal = t ? (R.S.people.has(t) ? R.x(t) : R.pointOf(t).x) : R.spot(R.home(who))!.x, rest = [...R.others(who, t), ...[...R.st].filter(([w, q]) => w !== who && w !== t && q.far && !q.out).map(([w]) => ({ x: R.x(w) }))], l = rest.some((q) => q.x < goal - 40), r = rest.some((q) => q.x > goal + 40), off = l !== r ? (l ? "offRight" : "offLeft") : R.others(who).some((q) => q.x < 420) ? "offRight" : "offLeft"; R.key(who, { at: off, pose: "stand" }, R.lim); R.st.set(who, { at: off, sit: false, face: off === "offLeft" ? 1 : -1 }); }
  else if (t && !s.high && Math.abs(R.x(who) - (R.S.people.has(t) ? R.x(t) : R.pointOf(t).x)) < 420 && R.g - R.lim < 40) { const at = fromSide(R, who, (R.S.people.has(t) ? R.x(t) : R.pointOf(t).x) > 540); R.key(who, { at, pose: "stand" }, R.lim); s.at = at; s.sit = false; }
  if (t && R.S.people.has(t)) { /* (with a good arm of air between the two, however stout they are) */ R.nearWho(who, t, storm ? Math.max(390, R.half(who) + R.half(t) + 180) : ARM, by); if (storm) { R.key(who, { mood: "angry" }); /* (an arm that points at them, not one across his own face) */ R.steps.push({ f: R.g, n: 100, who, do: "hold", target: "ahead", amount: 0 }); R.step(who, 110, "lean", "ahead", { amount: 0.28 }); } } else if (t) R.nearThing(who, t, by);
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

/** what a script in Bangla calls an animal whose id is an English or a Banglish word */
const BEAST_BN: [RegExp, string][] = [[/\bfox|jackal|shi[iy]al|she[iy]al/i, "শিয়াল"], [/\bcat\b|kitten|biral|beral/i, "বিড়াল হুলো"], [/\bdog|puppy|kukur/i, "কুকুর"], [/\bcow|\bbull|goru/i, "গরু"], [/goat|chagol/i, "ছাগল"], [/\bcrow|kak\b/i, "কাক"], [/tiger|bagh/i, "বাঘ"], [/monkey|banor/i, "বানর"], [/parrot|tiya/i, "টিয়া"], [/\bduck|\bhash\b/i, "হাঁস"], [/\bhen\b|rooster|chicken|murgi/i, "মুরগি"], [/elephant|hati\b/i, "হাতি"], [/horse|ghora/i, "ঘোড়া"], [/\bfish|\bmach\b/i, "মাছ"]];
/** What lasts over the whole reel: who holds and wears what, and the things made for the actions. */
/** somebody asleep in the background whom the picture names but nobody cast: they sit at the back wall and sleep */
const RINGS = /(?:ফোন|মোবাইল)\S*\s+(?:\S+\s+){0,2}(?:বাজ|কাঁপ|ভাইব্রে)|\b(?:phone|mobile)\b\s+(?:\S+\s+){0,2}(?:rings?|ringing|buzz\w*|vibrat\w*|shak\w*|trembl\w*)/i;
const DOZER = /(?:ঘুমন্ত|ঘুমিয়ে থাকা)\s+(?:\S+\s+)?(?:খদ্দের|লোক|মানুষ|দারোয়ান|দারোয়ান|যাত্রী|পাহারাদার)|\b(?:sleeping|dozing) (?:old )?(?:customer|man|guard|passenger)\b/i;
/** what somebody's head comes down on, when the words say so */
const PILLOW = { id: "pillow", what: "a white pillow", height: 0.13, parts: [part("round", 50, 66, 150, 56, "#f4efe2", { role: "body", round: 0.8 }), part("line", 50, 80, 110, 3, "#cfc6b2", { thick: 2 })] };
const SCAR = /(?:থুতনি|গাল|কপাল|মুখ|দাড়ি|দাড়ি|chin|cheek|forehead|face|beard)[^।.!?]{0,50}(?:দাগ(?!ি)|\bscar)|\bscar\w*[^.!?]{0,30}(?:chin|cheek|forehead|face)/i;
class Studio {
  /** thing → whose it is by the end of the scene being played, by the story's memory */ mine: Record<string, string> = {};
  /** given back between two scenes (handBack): shown at the end of the earlier one */ returned: { from: string; to: string; thing: string }[] = [];
  /** who holds something up high until they do something else */ raised = new Set<string>(); /** whose head a wig came off */ wigOf = new Map<string, string>(); /** who gave a thing to whoever has it now */ gave = new Map<string, string>(); /** cups and glasses dropped, by the scene it happened in */ fell = new Map<string, number>(); /** plates put before somebody who looks out of a tank */ fed = new Set<string>(); /** whose hand somebody holds, since which scene */ grips = new Map<string, { o: string; scene: number }>(); bodies?: ReturnType<typeof recipesOf>;
  held = new Map<string, string>(); worn = new Map<string, string>(); seen = new Set<string>(); shakes: number[] = [];
  things: Map<string, Thing>; people: Set<string>; beasts: Set<string>; cast: { id: string; name: string }[];
  constructor(readonly t: SceneTimeline, actors: Set<string>) {
    this.things = new Map((t.things ?? []).map((x) => [x.id, x]));
    this.beasts = new Set((t.things ?? []).filter((x) => x.creature || x.voice || actors.has(x.id)).map((x) => x.id));
    this.cast = [...(t.characters ?? []).map((c) => ({ id: c.id, name: c.name || c.id })), ...[...this.beasts].map((id) => ({ id, name: [id, BEAST_BN.find(([re]) => re.test(`${id} ${this.things.get(id)?.what ?? ""}`))?.[1]].filter(Boolean).join(" ") }))];
    this.people = new Set(this.cast.map((c) => c.id));
  }
  make(x: { id: string; what: string; height: number; parts?: unknown[] }) { if (this.things.has(x.id)) return; const base = { id: x.id, what: x.what, height: x.height, motion: "still", seeThrough: 0, glow: null, repeat: null, voice: "", parts: [] } as unknown as Thing; this.things.set(x.id, x.parts ? { ...base, parts: x.parts as Thing["parts"] } : { ...(libraryThing(base) ?? base), height: x.height }); }
}

/** a listed thing with its real size, and a drawing when nothing good draws it */
function realThing(t: Thing): Thing {
  const worn = dressThing(t); if (worn !== t) return worn;
  if (t.creature || t.voice) return t;
  const w = `${t.id} ${t.what}`, r = REAL.find((x) => x.re.test(w)), d = DRAWN.find((x) => x.re.test(w) && !x.not?.test(w)), plain = !t.prop && t.parts.length <= 6;
  const own = d && (plain || /trophy|measuring tape|iron rod|painting|plate .*(?:paratha|milk)|paper note|taka|bank|bulb|telephone/i.test(w));
  return { ...t, height: r?.h ?? (own ? d.height : t.height > 0.29 && t.height < 0.35 ? 0.24 : t.height), ...(own ? { parts: d.parts as unknown as Thing["parts"], prop: undefined, repeat: undefined, height: r?.h ?? d.height } : {}) };
}

/** the flame that is drawn on a candle goes out and is lit at the moment its light does */
function flameCurves(shots: Shot[]): void {
  const burning = new Map<string, boolean>();
  shots.forEach((sh) => {
    const own = (sh.lights ?? []).filter((l) => l.source && !l.who), ids = new Set([...own.map((l) => l.source!), ...burning.keys()]); if (!ids.size) return;
    for (const id of ids) {
      const ks = own.filter((l) => l.source === id), cs = (sh.curves ?? []).filter((c) => c.target === id && (c.param === "lit" || c.param === "on")), was = burning.get(id) ?? (ks[0] ? (ks[0].t > 0.02 ? !ks[0].on : ks[0].on) : true);
      for (const l of ks) burning.set(id, l.on); if (!cs.length && !ks.length && burning.get(id) !== false) continue;
      const param = cs[0]?.param ?? "lit", keys = [{ t: 0, v: was ? 1 : 0 }, ...ks.filter((l) => l.t > 0).map((l) => ({ t: l.t, v: l.on ? 1 : 0 }))]; if (ks[0]?.t === 0) keys[0].v = ks.filter((l) => l.t === 0).pop()!.on ? 1 : 0;
      sh.curves = [...(sh.curves ?? []).filter((c) => !cs.includes(c)), { target: id, param, keys, step: true } as NonNullable<Shot["curves"]>[number]];
    }
  });
}
/**
 * One place keeps its hour: a sun that sets or rises in a shot starts from the hour the place has, and what follows
 * there goes on from where it got to. In a room whose lamps go out it is not night that falls.
 */
function keepHour(shots: Shot[], sets: SetPlan[], t: SceneTimeline): void {
  let set = -1, now: number | undefined;
  shots.forEach((sh, i) => {
    const id = sh.set ?? 0, plan = sets[id]; if (id !== set) { set = id; now = undefined; }
    const pic = (t.scenes[i]?.shot ?? "").replace(/^\([^)]*\)/, ""), words = `${pic} ${t.scenes[i]?.voiceover ?? ""}`;
    // a sun that is only going down leaves a low red light, not night; a light the story calls fading fades a little more
    const sinks = !/night falls|dark|অন্ধকার|রাত/i.test(words); if (sh.timeOfDay === undefined && now !== undefined && now >= 17 && now < 19.4 && /আলো কমে|আলো ম্লান|light (?:is )?(?:fad|fail|dim)/i.test(pic)) now = Math.min(19.4, now + 0.4);
    const v = sh.timeOfDay; if (v === undefined) { if (now !== undefined) sh.timeOfDay = now; return; }
    if (!Array.isArray(v)) { if (now !== undefined) now = v as number; return; }
    const room = plan.place === "room"; if (room && (plan.light === "night" || plan.light === "lit" || sh.lights?.some((l) => !l.on))) { delete sh.timeOfDay; if (now !== undefined) sh.timeOfDay = now; return; }
    const ks = v as { t: number; v: number }[], a = ks[0].v, b0 = ks[ks.length - 1].v, b = a >= 12 && b0 > 18.9 && sinks ? 18.9 : b0, rt = (plan as { recipe?: { time?: unknown } }).recipe?.time, h = now ?? (typeof rt === "number" ? rt : plan.light === "evening" ? 18.3 : undefined);
    // (a sun that is low already does not climb first to sink again; one that is down already stays down)
    if (h !== undefined && b > a && h > a && a >= 12) { const end = h >= b ? h : Math.max(b, h); sh.timeOfDay = h >= b ? h : ks.map((q) => ({ ...q, v: Math.round((h + ((q.v - a) / (b0 - a)) * (end - h)) * 100) / 100 })); now = end; } else { if (b !== b0) sh.timeOfDay = ks.map((q) => ({ ...q, v: Math.round((a + ((q.v - a) / (b0 - a)) * (b - a)) * 100) / 100 })); now = b; }
  });
}
/** a room whose lights go out in the story has them on before that */
const lampsBefore = (sets: SetPlan[], shots: Shot[]) => shots.forEach((sh) => { const set = sets[sh.set ?? 0]; if (set.place === "room" && set.light === "night" && sh.lights?.some((l) => !l.on && !l.source)) set.light = "lit"; });

/** the lamps, the candle and the torch of a story whose script lists no actions (one with actions: see the scenes of stageActs) */
function tellLights(shots: Shot[], sets: SetPlan[], t: SceneTimeline, S: Studio): void {
  let dark = false, torch = false, burns = false, flame: string | undefined, before = "", set = -1;
  shots.forEach((sh, i) => {
    const sc = t.scenes[i]; if (!sc) return; if ((sh.set ?? 0) !== set) { set = sh.set ?? 0; dark = torch = burns = false; before = ""; }
    const told = (sc.effects ?? []).flatMap((w) => readEffect(w, S.people, () => undefined).lights), pic = sc.shot ?? "", again = pic.startsWith("(") || pic === before, vo = sc.voiceover ?? "", seen = again ? vo : `${pic} ${vo}`; before = pic;
    const out: LightKey[] = [], when = (re: RegExp, d: number) => (re.test(vo) ? Math.round(1000 * momentOf(vo, re, d)) / 1000 : 0.12);
    const things = [...S.things.values()], up = Object.entries(sh.actors ?? {}).filter(([w, ks]) => S.people.has(w) && ks.length && !ks.every((k) => k.at === "off"));
    const lit = told.includes("torch") || !again && /টর্চ|\btorch|flashlight/i.test(pic);
    if (lit && !torch) { const th = things.find((x) => /টর্চ|torch|flashlight/i.test(`${x.id} ${x.what}`))?.id ?? (S.make(IMPLIED.find((x) => x.id === "torch")!), "torch"), w = up.find(([p]) => p === sc.speaker) ?? up[0]; if (w) { w[1][0] = { ...w[1][0], hold: th }; out.push({ t: 0, on: false, k: 0.75 }); torch = true; } }
    else if (torch && !lit && !again) { torch = false; out.push(dark ? { t: 0, on: false, k: 0.75 } : { t: 0, on: true }); }
    if (!burns && (told.includes("candle") || !again && FLAMELIT.test(pic))) {
      flame = things.find((x) => FLAMES.test(`${x.id} ${x.what}`))?.id ?? (S.make({ id: "candle", what: "a lit candle", height: 0.2 }), "candle");
      const pieces = sets[set].pieces, on = pieces.find((p) => /table|desk|counter/.test(p.kind)), there = pieces.some((p) => p.thing === flame) || shots.slice(0, i + 1).some((q) => q.lays?.some((l) => l.thing === flame)) || Object.values(sh.actors ?? {}).some((ks) => ks.some((k) => k.hold === flame));
      if (!there) sh.lays = [...(sh.lays ?? []), { t: 0, thing: flame, at: on?.id ?? `@${W / 2},${ROW + 10}` }];
      if (!dark) out.push({ t: 0, on: false, k: 0.75 }); out.push({ t: 0, on: true, source: flame }); dark = burns = true;
    } else if (burns && flame && (told.includes("candle-out") || told.includes("out") || !again && (FLAME_DIES.test(pic) || DARKEN.test(lampWords(pic))) || sc.narrated && FLAME_DIES.test(vo))) { out.push({ t: when(/নিভে|নেভে|অন্ধকার|\bout\b|\bdies\b|\bdark\b/i, 0.5), on: false, source: flame }); burns = false; }
    else if (!burns && !dark && (told.includes("out") || DARKEN.test(lampWords(seen)) && !RELIGHT.test(lampWords(seen)))) { out.push({ t: when(DARKEN, 0.2), on: false }); dark = true; }
    else if (dark && (told.includes("on") || RELIGHT.test(lampWords(seen)))) { out.push({ t: when(RELIGHT, 0.1), on: true }); dark = burns = false; }
    if (out.length) sh.lights = out;
  });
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

const RUNS = new RegExp(`(?<![\\u0980-\\u09ff])(?:দৌড়(?:ায়|াচ্ছে|াচ্ছেন|ে|াতে|াল|ালেন)?|ছুট(?:ছে|ছেন|ে|তে|ল|লেন))(?![\\u0980-\\u09ff])|\\b(?:runs?|ran|running|sprints?|sprinted|dash(?:es|ed))\\b`.normalize("NFC"), "i"), NOT_RUN = /মতো|মতন|যেন|থামে|থেমে|\b(?:like|as if|out of|low|into|stops?|won't|never|not)\b/i;
export function stageActs(staging: Staging, t: SceneTimeline, opts: { dry?: boolean; steps?: Map<number, ToldStep[]> } = {}): { staging: Staging; things: Thing[]; gaps: Gap[]; /** how many pictures take their framing from what is done in them */ framed?: number; /** a new reel: what the camera has to show, and what it would do well to; no key is written */ hints?: Hint[]; wishes?: Wish[] } {
  const ledger = readLedger(t), had = ledger.rides || t.scenes.some((x) => (x.shot || x.narrated) && RUNS.test(`${x.shot ?? ""} ${x.narrated ? x.voiceover : ""}`.normalize("NFC"))) || ledger.scenes.some((s) => s.events.length || Object.keys(s.end.holds).length) || t.scenes.some((s) => s.acts?.length || s.reacts?.length);
  if (!had || !staging.shots.length) { if (!staging.shots.length) return { staging, things: t.things ?? [], gaps: [] }; const S = new Studio(t, new Set()), n = S.things.size, shots = staging.shots.map((s) => ({ ...s, actors: Object.fromEntries(Object.entries(s.actors ?? {}).map(([w, ks]) => [w, [...ks]])) })) as Shot[], sets = staging.sets.map((s) => ({ ...s, pieces: [...s.pieces] })); tellLights(shots, sets, t, S); lampsBefore(sets, shots); const hints: Hint[] = []; playShades(shots, sets, t, S.things, (x) => S.make(x), !!opts.dry, isNew(t) ? hints : undefined); flameCurves(shots); keepHour(shots, sets, t); return { ...(isNew(t) ? { hints } : {}), staging: { ...staging, sets, shots }, things: S.things.size > n || [...S.things.values()].some((x) => t.things?.every((y) => y !== x)) ? [...S.things.values()] : t.things ?? [], gaps: [] }; }
  const own = (sh: Shot | undefined) => { const x = sh as unknown as Record<string, unknown> | undefined; return !!(x && (x.travel || x.fp || x.combat || x.comic || x.panels || x.feed || x.cctv)); };
  const acting = new Set(t.scenes.flatMap((s) => (s.acts ?? []).map((a) => a.who)));
  const S = new Studio(t, acting), gaps: Gap[] = [], meta = computeTimelineMeta(t, null), N = meta.sceneFrames, starts: number[] = [];
  N.reduce((a, n, i) => { starts[i] = a; return a + n; }, 0);
  for (const [id, th] of S.things) S.things.set(id, S.beasts.has(id) ? th : realThing(th));
  // a news screen, a chat or a season's greeting nobody wrote would stand in front of a story that is acted out
  const shots = staging.shots.map((s) => { const x = { ...s } as Shot & { screenKit?: unknown; show?: unknown; overlay?: { id?: string }[] }; delete x.screenKit; delete x.show; if (x.overlay) { x.overlay = x.overlay.filter((o) => o.id !== "dress"); if (!x.overlay.length) delete x.overlay; } return x as Shot; }), sets = staging.sets.map((s) => ({ ...s, pieces: [...s.pieces] }));
  const thingOf = (v: string | undefined) => { if (!v) return undefined; const k = v.toLowerCase(); return S.things.has(v) ? v : S.things.has(k) ? k : [...S.things.values()].find((x) => x.what.toLowerCase().includes(k))?.id ?? thingNamed(v, [...S.things.values()])?.id; };
  // ── the vehicles of the story, by its own memory: what the Director planned for a ride only says which way the road looks ──
  const plans = ridePlans(t, ledger, shots.map((sh, i) => { const x = sh as Shot & { travel?: never }; return { travel: x.travel, room: sets[sh.set ?? 0]?.place === "room" && insideSaid(t, i), light: sets[sh.set ?? 0]?.light, words: `${t.scenes[i].place?.kind ?? ""} ${(t.scenes[i].place as { detail?: string } | null)?.detail ?? ""} ${t.scenes.filter((s) => s.place?.kind === t.scenes[i].place?.kind).map((s) => s.shot ?? "").join(" ")}` }; }));
  if (ledger.rides) for (const sh of shots) { const x = sh as { travel?: unknown; crowds?: unknown; surfaces?: unknown }; delete x.travel; }
  const bare = layoutSet({ place: "outdoor", pieces: [] } as unknown as SetPlan, {}, []);
  // a scar the story turns on is on the face from the first picture, not only in the words
  for (const s of t.scenes) for (const a of s.acts ?? []) { const w = `${a.text ?? ""}`, c = a.who && SCAR.test(w) ? t.characters?.find((x) => x.id === a.who) : undefined, r = c?.recipe as { face?: { marks?: string[] } } | undefined; if (r?.face && !r.face.marks?.some((m) => /scar/.test(m))) r.face.marks = [...(r.face.marks ?? []).slice(0, 3), `scar on the ${/থুতনি|দাড়ি|দাড়ি|chin|beard|jaw/i.test(w) ? "chin" : /কপাল|forehead|brow/i.test(w) ? "forehead" : "cheek"}`]; }
  // somebody the narrator, or the picture, says is running runs, although no action lists it
  const ranIn = (i: number): { who: string; do: "run"; text: string; thing?: string; to?: string }[] => {
    const sc = t.scenes[i]; if (plans[i] || !sc.shot && !sc.narrated) return []; const out: { who: string; do: "run"; text: string }[] = [], here = sc.present ?? (sc.cast ?? []).map((c) => c.who);
    for (const q of `${(sc.shot ?? "").startsWith("(") ? "" : (sc.shot ?? "").replace(/(?:Heard|On screen):.*$/s, "")}\n${sc.narrated ? sc.voiceover : ""}`.normalize("NFC").split(/[।.!?\n]+/)) {
      if (!RUNS.test(q) || NOT_RUN.test(q) || ledger.scenes[i]?.parked.length) continue; const named = namedIn(q, S.cast), who = named[0] ?? (sc.narrated && here.length === 1 ? here[0] : undefined);
      if (who && S.people.has(who) && !S.beasts.has(who) && !out.length && !(sc.acts ?? []).some((a) => a.who === who || (a.text ?? "").includes(q.trim()))) out.push({ who, do: "run", text: q.trim() });
    }
    return out;
  };
  const readActs = (i: number) => [...(t.scenes[i].acts ?? []), ...ranIn(i)].map((a) => ({ ...a, thing: thingOf(a.thing), to: a.to && S.people.has(a.to.toLowerCase()) ? a.to.toLowerCase() : a.to }));
  const textOf = (i: number) => (t.scenes[i].acts ?? []).map((a) => a.text ?? "").join(" ");
  // ── how each new picture finds its people ──
  const own1 = (i: number) => { let s = ` ${t.scenes[i].shot ?? ""} `; for (const a of t.scenes[i].acts ?? []) for (const x of (a.text ?? "").match(/[^।.!?]+[।.!?]*/g) ?? []) if (x.trim().length > 3) s = s.replace(x.trim(), " "); return s.replace(/Heard:.*$/s, "").replace(/On screen:.*$/s, ""); };
  const pics = t.scenes.map((sc, i) => { const s = own1(i).trim(); if (!s || s.startsWith("(")) return undefined; return readPicture(s, S.cast.map((c) => ({ ...c, age: t.characters?.find((x) => x.id === c.id)?.age })), sc.present ?? [...new Set([...(sc.cast ?? []).map((c) => c.who), ...(sc.acts ?? []).map((a) => a.who)])]); });
  /** what the last picture of the same section said, for a shot that goes on in it */
  // what somebody is found holding where they sit, they hold from the first picture that finds them sitting there
  pics.forEach((l, j) => { for (const x of l ?? []) if (x.hold && x.at && x.pose === "sit" && x.grip !== "ear") for (let k = j - 1; k >= 0 && t.scenes[k].place?.kind === t.scenes[j].place?.kind && !t.scenes.slice(k, j).some((s) => s.acts?.some((a) => a.who === x.who)); k--) { const y = pics[k]?.find((q) => q.who === x.who); if (!y) continue; if (y.hold || y.hands || y.at && y.at !== x.at && y.at !== "tree") break; if (y.pose === "sit" || y.at === x.at) { y.hold = x.hold; y.grip = x.grip; } } });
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
    if (mine.some((i) => pics[i]?.some((x) => x.far && x.at === "tree")) && fitting("tree")) add("tree", "tree");
    if (mine.some((i) => pics[i]?.some((x) => x.pose === "climb"))) { S.make(STAIRS); add(STAIRS.id, "thing", STAIRS.id); }
    if (/ধাপ|\bsteps\b/i.test(text)) { S.make(STEPS3); add(STEPS3.id, "thing", STEPS3.id); }
    if ([...used].some((u) => REAL.find((r) => r.re.test(`${u} ${S.things.get(u)?.what}`))?.home === "table") && !want.some((p) => /table|counter|bench|desk/.test(p.kind)) && !set.pieces.some((p) => /table|counter|bench|desk|stall/.test(p.kind))) add("table", fitting("table") ? "table" : "bench");
    if (!want.some((p) => /bed|bench|chair|table|sofa/.test(p.kind)) && mine.some((i) => !plans[i] && (t.scenes[i].acts ?? []).some((a) => a.do === "sit" && !FLOORW.test(a.text ?? "")))) add("chair", "chair");
    // …and what the pictures find people on
    for (const i of mine) for (const x of plans[i] ? [] : (pics[i] ?? [])) { const k = x.pose === "sleep" && !x.at ? "bed" : x.at; if (!k || !["bed", "chair", "bench", "table"].includes(k) || (x.pose === "kneel")) continue; const alike = k === "chair" ? /bench|chair|sofa/ : new RegExp(k === "table" ? "table|counter|desk" : k); if (![...want, ...set.pieces].some((p) => alike.test(p.kind) || p.id === k)) { const n = NEEDS.find((q) => q.id === k)!; add(k, fitting(n.kind) ? n.kind : n.out && fitting(n.out) ? n.out : n.kind); } else { const p = set.pieces.find((q) => q.kind === k); if (p && !want.some((q) => q.id === p.id)) want.push(p); } }
    // the stage is about three metres wide: what is used most is kept when not everything fits
    const uses = (p: { id: string; kind?: string; thing?: string }) => mine.reduce((n, i) => n + (pics[i] ?? []).filter((x) => x.pose !== "kneel" && (x.at === p.id || x.at === p.kind || x.at === "tank" && p.id === TANK.id)).length * 3 + readActs(i).reduce((k, a) => { const w = NEEDS.find((x) => x.id === p.id)?.re; return k + (a.thing && a.thing === p.thing ? 2 : 0) + (w?.test(a.text ?? "") ? (/^(?:sit|jump|stand|hide)$/.test(a.do) ? 3 : 1) : 0); }, 0), p.id === "door" ? 0.5 : 0);
    want.sort((p, q) => uses(q) - uses(p));
    const rest = set.pieces.filter((p) => !want.some((q) => q.id === p.id || (q.kind === p.kind && p.kind !== "thing")));
    // a vehicle the pictures draw themselves is not a piece of the place as well
    const drawn = new Set(mine.some((i) => !plans[i] && ledger.scenes[i]?.parked.length) ? [] : mine.flatMap((i) => (plans[i] ? [plans[i]!.travel.carrier, ...(plans[i]!.travel.with ?? []).map((v) => v.carrier)] : [])));
    const all = [...want, ...rest].filter((p) => !drawn.has(p.kind as never)), back = all.filter((p) => (PIECES[p.kind]?.row ?? "back") === "back");
    // a doorway at a side, what is worked at in the middle, the rest shared out
    const slots = [50, 84, 16, 50]; back.forEach((p) => { p.x = -1; }); const door = back.find((p) => p.id === "door"); if (door) { door.x = back.length === 1 ? 82 : 86; slots.splice(slots.indexOf(84), 1); } const tree = back.find((p) => p.kind === "tree"); if (tree) { tree.x = 18; slots.splice(slots.indexOf(16), 1); }
    // a post stands at the edge, never in the middle where it crosses somebody's face
    const post = back.length > 1 || tree ? back.find((p) => p.x < 0 && (p.kind === "lamp" && set.place === "outdoor" || /lamp ?post|street ?(?:lamp|light)|signpost|\bpole\b/i.test(`${p.id} ${p.build ? (t.builds ?? []).find((b) => b.id === p.build)?.what ?? "" : ""}`) || /^(?:street)?lamp(?:post)?$/.test(p.id) && set.place === "outdoor")) : undefined; if (post && !door) { post.x = 92; const s = slots.indexOf(84); if (s >= 0) slots.splice(s, 1); }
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
  const stained = new Set<string>(), faces = new Map<number, string>(); pics.forEach((_, i) => { const w = closeOn(own1(i), S.cast); if (w) faces.set(i, w); });
  const badge = new Map<number, { size: CamKey["size"]; on?: string }>(), beats = new Map<number, { f: number; n: number; who: string; big: boolean; on?: string }[]>();
  /** what the story remembers in somebody's hands is there when a picture opens, and what the words hand over is handed over although no action says so */
  const remember = (i: number, when: "start" | "acts", R: Run, s0: number) => {
    const s = ledger.scenes[i], can = (th: string, w: string) => S.things.has(th) && !S.beasts.has(th) && !S.worn.has(th) && (S.things.get(th)!.height ?? 1) < 0.75 && !!R.st.get(w) && !R.st.get(w)!.out && !REAL.some((r) => r.home === "wall" && r.re.test(R.wordsOf(th))); if (!s) return;
    /* (what nobody has spoken of for a while went into a pocket) */ const fresh = (th: string) => t.scenes.slice(Math.max(0, i - 2), i + 2).some((c) => c.acts?.some((x) => x.thing && thingNamed(x.thing, [S.things.get(th)!])) || !!thingNamed(`${(c.shot ?? "").replace(/^\([^)]*\)/, "")} ${c.voiceover ?? ""}`, [S.things.get(th)!]));
    if (when === "start") { for (const [th, w] of Object.entries(s.start.holds)) if (S.held.get(th) === w && can(th, w)) R.key(w, { hold: th }, s0); else if (can(th, w) && fresh(th) && S.held.get(th) !== w && !R.laid.has(th) && ![...S.held].some(([o, h]) => h === w && o !== th) && !R.layout.placed.some((p) => p.thing === th)) { const g = R.g; R.g = s0; R.hold(w, th); R.g = g; } return; }
    for (const e of s.events as Ev[]) if (e.do === "give" && S.held.get(e.thing) !== e.to && s.end.holds[e.thing] === e.to && can(e.thing, e.who) && can(e.thing, e.to) && !readActs(i).some((a) => a.thing === e.thing && /^(?:give|throw|pick-up)$/.test(a.do))) VERBS.give({ who: e.who, to: e.to, thing: e.thing, text: "", R });
  };
  for (let a = 0; a < shots.length; ) {
    let b = a; while (b + 1 < shots.length && (shots[b + 1].set ?? 0) === (shots[a].set ?? 0)) b++;
    const run = Array.from({ length: b - a + 1 }, (_, k) => a + k); const from = a; a = b + 1;
    if (run.some((i) => own(shots[i])) && !run.some((i) => t.scenes[i].acts?.length)) continue;
    const layout = layoutSet(sets[shots[from].set ?? 0], heights, (t.builds ?? []) as never), R = new Run(S, layout, run);
    const up = run.map((i) => `${t.scenes[i].shot ?? ""} ${textOf(i)}`).join(" ");
    let night = false, saidHour: number | undefined, dozes = false; R.lim0 = starts[from]; let sceneNow = from; R.missed = (who, why) => { gaps.push({ scene: sceneNow, who, do: "picture", why }); };
    // things that live in this place are there from its first moment
    for (const i of run) for (const x of readActs(i)) if (x.thing && !S.held.has(x.thing) && !S.worn.has(x.thing) && !R.where(x.thing)) { const home = REAL.find((r) => r.re.test(R.wordsOf(x.thing!)))?.home, first = run.flatMap((j) => readActs(j)).find((y) => y.thing === x.thing)!; if (home === "wall" || home === "table" && !/^(?:drop|give|throw|hold|drink|exit|wave)$/.test(first.do) || first.do === "pick-up" && !/পকেট|pocket/i.test(first.text ?? "") || (home === "floor" && first.do !== "give")) { if (wornKindOf(R.wordsOf(x.thing)) === null || first.do === "pick-up" && !wearStart.some((w) => w.thing === x.thing && w.on)) R.lay(x.thing, R.homeOf(x.thing), starts[from]); } }
    for (const i of run) {
      const sc = t.scenes[i], s0 = starts[i], n = N[i], acts = readActs(i), old = shots[i].actors ?? {}, seen = `${sc.shot ?? ""} ${sc.voiceover ?? ""}`;
      const save = { keys: R.keys.length, steps: R.steps.length, actions: R.actions.length, sets: R.sets.length, wears: R.wears.length, lights: R.lights.length, lays: R.lays.length, shakes: S.shakes.length, gaps: gaps.length };
      const snap = () => ({ st: new Map([...R.st].map(([k, v]) => [k, { ...v }])), laid: new Map([...R.laid].map(([k, v]) => [k, { ...v }])), held: new Map(S.held), worn: new Map(S.worn), seen: new Set(S.seen), torch: R.torch, dark: R.dark, flame: R.flame, burns: R.burns });
      const base = snap(), list: NonNullable<ReturnType<typeof beats.get>> = [];
      const play = (hurry: number, lead: number, air: number) => {
        for (const k of ["keys", "steps", "actions", "sets", "wears", "lights", "lays"] as const) (R[k] as unknown[]).length = save[k];
        S.shakes.length = save.shakes; gaps.length = save.gaps; list.length = 0; badge.delete(i);
        R.st = new Map([...base.st].map(([k, v]) => [k, { ...v }])); R.laid = new Map([...base.laid].map(([k, v]) => [k, { ...v }])); S.held = new Map(base.held); S.worn = new Map(base.worn); S.seen = new Set(base.seen); R.torch = base.torch; R.dark = base.dark; R.flame = base.flame; R.burns = base.burns;
        R.hurry = hurry; S.mine = ledger.scenes[i]?.end.holds ?? {}; R.scene = i; R.lim = s0; R.till = s0 + n; R.g = s0; sceneNow = i;
        // who is here: the cast of the scene, whoever speaks or does something, and whoever was here before
        const enters = new Set(acts.filter((x) => x.do === "enter").map((x) => x.who)), here = new Set<string>();
        for (const x of acts) { here.add(x.who); if (x.to && S.people.has(x.to)) here.add(x.to); } const seenHere = sc.present; if (sc.speaker && S.people.has(sc.speaker) && !sc.narrated && (!seenHere || seenHere.includes(sc.speaker))) here.add(sc.speaker); for (const x of sc.reacts ?? []) if (!seenHere || seenHere.includes(x.who)) here.add(x.who);
        // the script's own list of who is in the picture, when it gives one: whoever is not on it has gone, or is only a voice
        if (seenHere) { for (const w of seenHere) if (here.size < 5) here.add(w); } if (seenHere) { const inIt = (j: number, w: string) => t.scenes[j].present?.includes(w) || S.cast.find((c) => c.id === w)?.name.split(/\s+/).some((x) => x.length > 2 && own1(j).includes(x)); /* an animal nobody sent away is still there while others talk, when it comes back later in the same place */ for (const w of S.beasts) if (here.size < 4 && (inIt(i, w) || R.st.get(w) && !R.st.get(w)!.out && run.some((j) => j > i && inIt(j, w)))) here.add(w); }
        else { for (const c of sc.cast ?? []) if (here.size < 4) here.add(c.who); if (!sc.cast?.length && sc.shot) for (const w of namedIn(sc.shot, S.cast)) if (here.size < 4) here.add(w); if (!here.size) for (const w of Object.keys(old)) here.add(w); }
        if (!seenHere) for (const e of ledger.scenes[i]?.events ?? []) if ("who" in e) for (const w of [e.who, "to" in e ? e.to : e.who]) if (S.people.has(w) && here.size < 5) here.add(w);
        // whoever rides is in the picture although nobody lists them, and whoever stood by the vehicles stands there still
        const rp = plans[i]; if (rp) { for (const w of rp.crew) here.add(w); if (rp.goesOn) for (const [w, q] of R.st) if (!q.out && here.size < 5) here.add(w); }
        for (const [w, st] of R.st) if (!st.out && (seenHere || here.size >= 4) && !here.has(w)) { R.key(w, { at: "off" }, s0); st.out = true; }
        // on the road with a vehicle: who sits on it and who stands by it, whatever anybody planned
        R.layout = rp ? bare : layout; R.rolling = !!rp?.moving; R.onRide = !!rp;
        if (rp) { R.laid.clear(); for (const w of here) { if (!S.people.has(w) || S.beasts.has(w)) continue; const at = rp.at(w), sits = /:on\./.test(at), x = R.spot(at)?.x ?? 540; R.st.set(w, { at, sit: sits, face: sits || rp.moving ? 1 : -1, ...(rp.moving && !sits ? { far: true } : {}) }); R.key(w, { at, pose: sits ? "sit" : "stand", face: sits ? 1 : x > 400 ? -1 : 1, by: "cut" }, s0); } }
        else if (i > from && plans[i - 1]) { for (const [w, q] of [...R.st]) if (!q.out) R.st.delete(w); }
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
        // whom each of them has to do with from here on, for where somebody new is put
        R.next = (w) => { for (const j of run) if (j >= i && j < i + 4) for (const x of readActs(j)) { const o = x.who === w ? x.to : x.to === w ? x.who : undefined; if (o && S.people.has(o)) return o; } return undefined; };
        // how the picture finds them, when it is a new picture
        for (const j of run) if (j > i && pics[j]) for (const x of pics[j]!) if (x.still && R.st.get(x.who) && !R.st.get(x.who)!.out && !R.st.get(x.who)!.sit && !sectionActs(i).some((a) => a.who === x.who && MOVES_THEM.test(a.do))) R.found({ who: x.who, pose: x.pose, at: x.at, text: "" }, true, undefined);
        remember(i, "start", R, s0);
        // a bald head stays bald from the moment the story shows it (what comes off and goes back on as a wig is played by its own acts)
        for (const e of ledger.scenes[i]?.events ?? []) if (e.do === "body" && e.what === "bald" && e.on && R.st.get(e.who) && ![...S.worn].some(([th, w]) => w === e.who && wornKindOf(R.wordsOf(th)) === "wig") && ![...S.wigOf.values()].includes(e.who)) R.wears.push({ f: s0, k: { who: e.who, kind: "wig", on: false } });
        const states = pics[i]; if (states) { for (const [w, q] of R.st) if (q.kneel && !states.some((x) => x.who === w && x.pose === "kneel")) q.kneel = false; for (const x of states) R.found(x, !movesFirst(x.pose === "climb" ? acts : sectionActs(i), x.who) || /^(?:lie|sleep)$/.test(x.pose ?? "") && !acts.some((a) => a.who === x.who) && sectionActs(i).find((a) => a.who === x.who && MOVES_THEM.test(a.do))?.do === "sit", acts.find((a) => a.who === x.who || a.to === x.who)); }
        // nobody opens a scene on the bit of floor another one stands on: the second goes where there is most room
        { const up = [...R.st].filter(([w, q]) => !q.out && !q.far && !q.sit && !q.high && !q.kneel && !q.lie && !S.beasts.has(w)).map(([w]) => w); for (let p = 1; p < up.length; p++) { const w = up[p], x = R.x(w); if (R.st.get(w)!.at.startsWith("off") || !up.slice(0, p).some((v) => Math.abs(R.x(v) - x) < 90)) continue; const o = [...R.st].filter(([v, q]) => v !== w && !q.out && !q.far).map(([v]) => ({ x: R.x(v), h: R.half(v) })), h = R.half(w), room = (v: number) => Math.min(120, ...o.map((q) => Math.abs(q.x - v) - q.h - h)) * 5 - Math.abs(v - x), to = [150, 250, 350, 450, 540, 630, 730, 830, 930].sort((a, b) => room(b) - room(a))[0]; if (room(to) > room(x)) R.shift(w, to, o.reduce((n, q) => n + q.x, 0) / o.length, s0); } }
        // what somebody gave back before they went down on a knee is seen going back, at the end of the scene before
        for (const b of S.returned.splice(0)) {
          const q = i > from ? (shots[i - 1] as Shot) : undefined, on = (w: string) => q?.actors?.[w] ?? [], free = q && !(q.actions ?? []).some((a) => a.t > 0.5) && !(q.steps ?? []).some((a) => a.t + a.d > 0.6 && (a.who === b.from || a.who === b.to)); if (!q || !free || !q.actors?.[b.from] || !q.actors?.[b.to]) continue;
          (q.actions ??= []).push({ t: 0.72, kind: "give", who: b.from, thing: b.thing, to: b.to } as never);
          (q.steps ??= []).push({ t: 0.6, d: 0.14, who: b.from, do: "reach", target: `${b.to}.front`, amount: 0 }, { t: 0.62, d: 0.12, who: b.to, do: "reach", target: `${b.from}.hand`, amount: 0 });
          for (const w of [b.from, b.to]) for (const k of on(w)) if (k.t > 0.45) { delete k.pose; if (k.mood === "shock") k.mood = "neutral"; }
        }
        // a small thing that rolls out by itself in the picture (a ring out of a wallet, onto the counter)
        const rolls = states && (sc.shot ?? "").match(/((?:\S+\s+){1,3})(?:গড়িয়ে|গড়িয়ে)|\b(?:the |a )?(\w+) rolls? (?:out|onto|across)/i);
        if (rolls && !acts.some((x) => /গড়িয়ে|গড়িয়ে|rolls?/i.test(x.text ?? ""))) { const th = R.thingIn(rolls[1] ?? rolls[2] ?? ""), on = R.surface(); if (th && on && !S.people.has(th)) { const w = S.worn.get(th); if (w) R.wear(w, th, false); for (let q = 0; q <= 12; q++) { const u = 1 - (1 - q / 12) ** 2; R.lays.push({ f: s0 + 8 + q * 2, k: { thing: th, at: on, dx: Math.round(-120 + 200 * u) } }); } R.laid.set(th, { at: on, dx: 80 }); S.held.delete(th); } }
        // a phone that lies about and rings: from the picture that says so until somebody picks it up or no picture of the place says so any more; "on the table" puts it back there first
        for (const [th, l] of [...R.laid]) { if (!/\bphone\b|mobile|telephone|ফোন|মোবাইল/i.test(R.wordsOf(th))) continue; const says = (j: number) => RINGS.test(`${t.scenes[j].shot ?? ""} ${textOf(j)}`), now = says(i), sf = R.surface();
          // (what somebody hid under it stays there: nobody has moved it, whatever the picture calls its place)
          if (now && !l.under && l.at !== sf && !l.wall && sf && /টেবিলে(?!র)|on the table/i.test(sc.shot ?? "")) { R.laid.set(th, { at: sf, dx: 0 }); R.lays.push({ f: s0, k: { thing: th, at: sf } }); }
          R.rings(th, ![...S.held.keys()].includes(HANDSET.id) && (now || !!l.ring && run.some((j) => j > i && says(j))), s0); }
        // the plate an animal in a tank was fed from is cleared when the picture has moved on
        for (const th of S.fed) if (R.laid.get(th)?.at.endsWith(".mouth") && s0 > R.lays.filter((l) => l.k.thing === th).at(-1)!.f) { R.laid.delete(th); R.lays.push({ f: s0, k: { thing: th, at: "" } }); }
        // a cup or a glass somebody dropped lies there while the scene is about it; later somebody has picked it up
        for (const [th, j] of S.fell) if (i > j + 1 && R.laid.get(th)?.at.startsWith("@") && !run.some((q) => q >= i && readActs(q).some((x) => x.thing === th))) { R.laid.delete(th); R.lays.push({ f: s0, k: { thing: th, at: "" } }); }
        // two who were close to each other to do something step apart again
        // …unless one still has the other's hand: that lasts through what is said next
        const kept = new Set<string>(); for (const [w, h] of S.grips) { const q = R.st.get(w), o = R.st.get(h.o); if (i !== h.scene + 1 || !q || q.out || !o || o.out || !o.sit || acts.some((x) => [w, h.o].includes(x.who) || [w, h.o].includes(x.to ?? ""))) continue; kept.add(w); R.steps.push({ f: s0, n: n - 4, who: w, do: "kneel" }, { f: s0, n: n - 8, who: w, do: "hold", target: `${h.o}.hand` }, { f: s0, n: n - 8, who: h.o, do: "hold", target: `${w}.hip`, amount: 0 }); }
        for (const [w, q] of R.st) if (!kept.has(w) && !q.out && !q.sit && !q.high && !q.kneel && !q.far && !acts.some((x) => x.who === w || x.to === w)) { const o = R.others(w).find((p) => Math.abs(p.x - R.x(w)) < (S.beasts.has(w) || S.beasts.has(p.w) ? 320 : 250)); if (!o) continue; const d = R.x(w) > o.x || (R.x(w) === o.x && o.x < 540) ? 1 : -1, x = o.x + d * 330; if (x > 100 && x < W - 100 && !R.others(w).some((p) => p.w !== o.w && Math.abs(p.x - x) < 210)) { R.key(w, { at: `@${Math.round(x)},${ROW}`, pose: "stand", walk: true, by: "back" }, s0 + 3); q.at = `@${Math.round(x)},${ROW}`; } }
        // what was handed over in an earlier picture is still in the hand that took it when the next one opens
        for (const [th, w] of S.held) if (S.gave.has(th) && R.st.get(w) && !R.st.get(w)!.out) R.key(w, { hold: th }, s0);
        // two who talk look at each other
        const on = [...R.st].filter(([, q]) => !q.out && !q.sit && !q.high).map(([w]) => w), all = [...R.st].filter(([, q]) => !q.out && !q.far && !q.asleep).map(([w]) => w), sp = sc.speaker && !sc.narrated && all.includes(sc.speaker) ? sc.speaker : undefined;
        for (const w of on) { const o = sp && sp !== w ? sp : (on.length > 1 ? on : all).filter((x) => x !== w).sort((p, q) => Math.abs(R.x(p) - R.x(w)) - Math.abs(R.x(q) - R.x(w)))[0]; if (o) { const st = R.st.get(w)!; st.face = R.x(o) > R.x(w) ? 1 : -1; R.key(w, { face: st.face }, s0); } }
        for (const [w, q] of R.st) if (q.asleep && !q.out) R.key(w, { mood: "sleepy", emote: "sleep" }, s0);
        // what the blocker gave people who are not busy: a mood, a look, a standing pose
        const busy = new Set([...acts.flatMap((x) => [x.who, ...(x.to ? [x.to] : [])]), ...kept]);
        for (const [w, ks] of Object.entries(old)) { const st = R.st.get(w); if (!st || st.out) continue; if (st.asleep) continue; for (const k of ks as ActorKey[]) { const out: Omit<ActorKey, "t"> = { ...(k.mood ? { mood: k.mood } : {}), ...(k.look ? { look: k.look } : {}), ...(k.emote ? { emote: k.emote } : {}), ...(!busy.has(w) && !st.sit && !st.high && k.pose && !/^(?:sit|lie|ground|hide|phone|read|drink|fallen)/.test(k.pose) && !(/point|fingerUp|think|facepalm|cry|shrug|cheer|clap|startled|stop|laugh/.test(k.pose) && [...S.held].some(([th, h]) => h === w && ((S.things.get(th)?.height ?? 0) > 0.15 || /phone|mobile|ফোন/i.test(R.wordsOf(th))))) ? { pose: k.pose } : {}) }; if (Object.keys(out).length) R.key(w, out, s0 + Math.round(k.t * n)); } }
        // a thing somebody will use is in their hand from the start of the scene, unless they get it here
        const first = acts.find((x) => x.thing); if (first?.thing && !S.held.has(first.thing) && !S.worn.has(first.thing) && !R.laid.has(first.thing) && /^(?:give|drop|throw|hold|wave|look|call|exit|drink|eat)$/.test(first.do) && !/পকেট|pocket/i.test(first.text ?? "") && !layout.placed.some((p) => p.thing === first.thing) && R.st.get(first.who) && !R.st.get(first.who)!.out && !R.S.people.has(first.thing)) R.hold(first.who, first.thing);
        // and whoever drops a thing nobody picked up had it with them all along
        t.scenes.slice(i).flatMap((q) => q.acts ?? []).forEach((d, k, l) => { if (d.do !== "drop" || !d.thing || /পকেট|pocket/i.test(d.text ?? "") || l.slice(0, k).some((x) => x.thing === d.thing) || t.scenes.slice(0, i).some((q) => q.acts?.some((x) => x.thing === d.thing))) return; const s = R.st.get(d.who), th = d.thing; if (s && (!s.out || acts.some((x) => x.who === d.who)) && S.things.has(th) && !S.held.has(th) && !S.worn.has(th) && !R.laid.has(th) && ![...S.held.values()].includes(d.who) && !layout.placed.some((p) => p.thing === th) && !acts.some((x) => x.who === d.who && x.thing && x.thing !== th)) R.hold(d.who, th); });
        // a torch in the picture is what the scene is lit by, in the hand of whoever the words put it next to
        const told = ((sc as { effects?: string[] }).effects ?? []).flatMap((w) => readEffect(w, S.people, () => undefined).lights);
        if (told.includes("torch") || /টর্চ|\btorch|flashlight/i.test((sc.shot ?? "") + acts.map((x) => x.text ?? "").join(" "))) {
          const said = (sc.shot ?? "").split(/(?<=[।.!?])\s+/).find((q) => /টর্চ|\btorch|flashlight/i.test(q)), had = R.thingIn("টর্চ torch"), keeps = R.torch && had ? S.held.get(had) : undefined, w = acts.find((x) => /টর্চ|torch/i.test(x.text ?? ""))?.who ?? (said && !(sc.shot ?? "").startsWith("(") ? R.namedIn2(said, "") : undefined) ?? (keeps && !R.st.get(keeps)?.out ? keeps : undefined) ?? [...R.st].filter(([p, q]) => !q.out && ![...S.held.values()].includes(p)).map(([p]) => p).sort((p, q) => Number(q === sp) - Number(p === sp) || Number(acts.some((x) => x.who === p)) - Number(acts.some((x) => x.who === q)))[0], tt = R.thingIn("টর্চ torch");
          // (in a lit room the lamps only step back a little, for as long as it is used)
          if (!R.torch) R.lights.push({ f: s0, k: { on: false, k: R.dark || sets[shots[i].set ?? 0].light === "night" || /অন্ধকার|\bdark/i.test(seen) ? 0.75 : 0.34 } }); if (w && tt && R.st.get(w)) R.hold(w, tt); R.torch = true;
        } else if (R.torch) { R.torch = false; R.lights.push({ f: s0, k: R.dark || /অন্ধকার|\bdark/i.test(seen) ? { on: false, k: 0.75 } : { on: true } }); }
        // a phone that lights up in somebody's pocket
        if (!(sc.shot ?? "").startsWith("(") && POCKET_LIGHT.test(sc.shot ?? "")) { const w = R.namedIn2((sc.shot ?? "").split(/(?<=[।.!?])\s+/).find((q) => POCKET_LIGHT.test(q)) ?? "", ""), ph = R.thingIn("ফোন মোবাইল phone") ?? "phone"; if (w && R.st.get(w) && !R.st.get(w)!.out && R.holder(ph) !== w) R.lights.push({ f: s0 + 8, k: { on: true, source: ph, who: w } }); }
        for (const x of acts) if (R.lights.length && x.who && /ফোন|phone/i.test(`${x.thing ?? ""} ${x.text ?? ""}`)) { const w = R.lights.filter((l) => l.k.who === x.who).pop(); if (w?.k.on) R.lights.push({ f: s0, k: { ...w.k, on: false } }); }
        // a place lit by a flame: its lamps are out from the start, and what goes dark later is the flame
        const again = (sc.shot ?? "").startsWith("("), byFlame = told.includes("candle") || !again && FLAMELIT.test(sc.shot ?? "");
        if (byFlame && !R.burns && !acts.some((x) => TEMPLATES[1].re.test(x.text ?? ""))) { if (!R.thingIn2("মোম") && ![...S.things.values()].some((x) => FLAMES.test(`${x.id} ${x.what}`))) S.make({ id: "candle", what: "a lit candle", height: 0.2 }); const c = [...S.things.values()].find((x) => FLAMES.test(`${x.id} ${x.what}`))?.id; if (c) { if (!R.where(c)) R.lay(c, R.homeOf(c), s0); R.source(c, true, true); } }
        const dies = R.burns && (told.includes("candle-out") || !again && (FLAME_DIES.test(sc.shot ?? "") || DARKEN.test(sc.shot ?? "")) || sc.narrated && FLAME_DIES.test(sc.voiceover ?? ""));
        if (dies) { R.g = s0 + Math.round(n * momentOf(sc.voiceover, /নিভে|নেভে|নিভিয়ে|নিভিয়ে|অন্ধকার|\bout\b|\bdies\b|\bdark\b/i, 0.5)); R.source(R.flame!, false); }
        else if (!R.burns && (told.includes("out") || DARKEN.test(lampWords(again ? sc.voiceover ?? "" : seen)) && !RELIGHT.test(lampWords(seen))) && !acts.some((x) => /সুইচ|switch/i.test(x.text ?? ""))) { if (!R.dark) { R.g = s0 + (DARKEN.test(sc.voiceover ?? "") ? Math.round(n * momentOf(sc.voiceover, DARKEN, 0.2)) : Math.min(14, n >> 3)); R.light(false); } }
        else if (told.includes("on") || RELIGHT.test(lampWords(again ? sc.voiceover ?? "" : seen))) { if (R.dark || !told.length) { R.g = s0 + (RELIGHT.test(sc.voiceover ?? "") ? Math.round(n * momentOf(sc.voiceover, RELIGHT, 0.1) * 0.6) : Math.min(14, n >> 3)); if (R.dark) R.light(true); R.burns = false; } }
        R.g = s0 + lead;
        // a candle the picture description has somebody light, when no action says it
        const lit = /মোম\S*.*জ্বাল|(?:lights?|relights?) (?:the |a )?(?:candle|lamp)/i;
        if (lit.test(sc.shot ?? "") && !again && !acts.some((x) => lit.test(x.text ?? "")) && sc.shot !== t.scenes[i - 1]?.shot) { const w = R.namedIn2(sc.shot!, ""), c = R.thingIn2("মোম"); if (w && c) { const f = R.g; TEMPLATES[1].play({ who: w, thing: c, text: sc.shot!, R }); list.push({ f, n: R.g - f, who: w, big: false, on: c }); } }
        const pend = [...(rp?.moves ?? [])], goes = (e: RidePlan["moves"][number]) => { if (e.do === "board") R.board(e.who, rp!.seat(e.who, e.v, e.role ?? "ride"), rp!.foot(e.who)); else R.alight(e.who, rp!.foot(e.who)); }, moveOf = (x: { who: string; do: string; text?: string }) => pend.find((e) => e.who === x.who && (e.do === "alight" ? /^(?:stand|walk|run|jump|exit|enter|other|climb)$/ : /^(?:sit|climb|jump|walk|run|enter|exit|stand|other)$/).test(x.do));
        // together with whoever does the same at the same moment (a bicycle's two riders get off at once)
        const together = (e: RidePlan["moves"][number]) => { const g = R.g; let end = g; for (const o of pend.filter((x) => x.v === e.v && x.do === e.do)) { pend.splice(pend.indexOf(o), 1); R.g = o === e ? g : g + 7; goes(o); end = Math.max(end, R.g); } R.g = end; };
        // a getting off that no action tells is seen first: whatever follows happens on the road
        for (const e of [...pend]) if (e.do === "alight" && pend.includes(e) && !acts.some((x) => moveOf(x) === e)) together(e);
        acts.forEach((x, q) => {
          if (rp) {
            const f = R.g, e = moveOf(x), txt = x.text ?? ""; if (e) { together(e); list.push({ f, n: R.g - f, who: x.who, big: true }); if (q < acts.length - 1) R.wait(6 + air); if (x.do !== "other" || !x.thing) return; }
            // riding is what the picture shows already
            if (R.st.get(x.who) && R.fixed(x.who) && (/^(?:sit|walk|run|enter|exit|stand|jump|climb|hide|fall)$/.test(x.do) || x.do === "other" && RIDES.test(txt))) { if (/^(?:run|other)$/.test(x.do)) R.wait(20); return; }
            if (MENDS.test(txt) && R.st.get(x.who) && !R.fixed(x.who)) { R.go(x.who, `@${rp.chain},${ROW + 40}`); const g = R.g, n = Math.max(50, R.till - g - 8); R.steps.push({ f: g, n, who: x.who, do: "kneel" }); for (let m = g + 10; m < g + n - 14; m += 26) R.steps.push({ f: m, n: 24, who: x.who, do: m % 52 < 26 ? "turn" : "wipe", target: "self.front", amount: 0.6 }); R.g += 60; list.push({ f, n: R.g - f, who: x.who, big: true }); return; }
          }
          const text = x.text ?? "", f0 = R.g, c: Beat = { who: x.who, to: x.to && S.people.has(x.to) ? x.to : undefined, thing: x.thing, text, R };
          const mark = { steps: R.steps.length, keys: R.keys.length };
          if (!S.people.has(x.who)) { gaps.push({ scene: i, who: x.who, do: x.do, why: "nobody of that name is in the cast" }); return; }
          if (!R.st.has(x.who) && x.do !== "enter" && x.do !== "run" && x.do !== "walk") R.place(x.who);
          // whoever comes "with the plate in hand" has it from the first step
          const brings = /^(?:enter|run|walk|exit)$/.test(x.do) ? /((?:\S+\s+){0,2}\S+)\s+হাতে(?=\s|$)|\b(?:holding|carrying|with) ((?:\w+\s+){1,4}?)(?=in (?:his|her|their) hands?|[,.]|$)/i.exec(text) : null, bring = brings && R.thingIn(brings[1] ?? brings[2] ?? "");
          if (bring && !S.people.has(bring) && !S.worn.has(bring) && !R.holder(bring) && (S.things.get(bring)?.height ?? 1) < 0.6) { R.g = R.lim; if (R.laid.has(bring)) R.lays.push({ f: R.lim, k: { thing: bring, at: "" } }); R.hold(x.who, bring); R.g = f0; }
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
          list.push({ f: hands[0]?.f ?? f0, n: R.g - (hands[0]?.f ?? f0), who: x.who, big: moved && !hands.length || R.keys.slice(mark.keys).some((k) => k.k.by === "pulled" || k.k.by === "climb") || /jump|fall|throw|hug|kick|enter|exit|run|dance/.test(x.do), on: x.thing });
          if (q < acts.length - 1) R.wait(6 + air);
        });
        for (const e of [...pend]) if (pend.includes(e)) { const f = R.g; together(e); list.push({ f, n: R.g - f, who: e.who, big: true }); }
        remember(i, "acts", R, s0);
        // how it is taken, once the action has landed
        (sc.reacts ?? []).forEach((r, q) => { const st = R.st.get(r.who), m = REACT[r.do ?? ""]; if (!st || st.out || st.asleep || !m) return; const f = Math.max(s0 + Math.round(n * 0.45), Math.min(s0 + n - 20, R.g + q * 6)); R.key(r.who, { mood: m.mood, ...(m.emote ? { emote: m.emote } : {}), ...(st.sit || st.high ? (m.sit ? { pose: m.sit } : {}) : { pose: m.pose }) }, f); /* (it is their last word on it: how a listener looks at the next sentence does not wipe the tears away) */ const own = R.keys[R.keys.length - 1]; for (const k of R.keys.slice(save.keys)) if (k !== own && k.who === r.who && k.f >= f) { delete k.k.mood; delete k.k.look; delete k.k.pose; delete k.k.emote; } });
        for (const [w, st] of R.st) if (st.asleep) { const l = R.keys.filter((q) => q.who === w && q.k.pose === "lie").pop(); if (l) for (const q of R.keys.slice(save.keys)) if (q.who === w && q !== l && q.f > l.f) { delete q.k.mood; delete q.k.look; delete q.k.pose; delete q.k.emote; } }
        // a pointing arm needs room: right in front of somebody it would lie across their face
        for (const q of R.keys.slice(save.keys)) if (/^(?:point|stop|give)$/.test(q.k.pose ?? "") && R.others(q.who).some((o) => Math.abs(o.x - R.x(q.who)) < 400)) q.k.pose = "stand";
        for (const [w, st] of R.st) if (!st.out) S.seen.add(w);
        // what the picture's people do with their hands, until they do something else
        const till = (w: string) => Math.min(s0 + n, ...R.steps.slice(save.steps).filter((x) => x.who === w).map((x) => x.f - 2), ...R.keys.slice(save.keys).filter((x) => x.who === w && x.k.walk).map((x) => x.f), ...R.actions.slice(save.actions).filter((x) => x.a.who === w && x.a.thing).map((x) => x.f + 2));
        const pose = states ?? picAt(i), hands: Omit<Step, "t" | "d">[] = [], put: { f: number; n: number }[] = [];
        // what somebody holds up high stays up for as long as the picture goes on
        for (const w of [...S.raised]) { const st = R.st.get(w), len = till(w) - s0; if (acts.some((a) => a.who === w)) { if (!R.steps.slice(save.steps).some((q) => q.who === w && q.target === "up")) S.raised.delete(w); } else if (!st || st.out || ![...S.held.values()].includes(w) || !UPHELD.test(sc.shot ?? "")) S.raised.delete(w); else if (len >= 14) { hands.push({ who: w, do: "hold", target: "up", amount: 0 }); put.push({ f: s0, n: len }); } }
        for (const x of pose ?? []) { const st = R.st.get(x.who); if (!st || st.out || S.beasts.has(x.who)) continue;
          // a finger held up stays up, whatever else was planned for somebody who only stands there
          if (x.hands === "finger" && !st.sit && !acts.some((a) => a.who === x.who)) for (const q of R.keys.slice(save.keys)) if (q.who === x.who) { if (q.k.pose) q.k.pose = "fingerUp"; /* (and nobody turns round under a finger held up: they stand the way they end from the start) */ if (q.k.face) q.k.face = R.st.get(x.who)!.face; }
          if (x.sad) for (const q of R.keys.slice(save.keys)) if (q.who === x.who && q.k.mood !== "shock") { if (q.f === s0 && q.k.pose) q.k.mood = "sad"; else if (q.k.mood) q.k.mood = "sad"; }
          const end = till(x.who), len = end - s0; if (len < 14) continue; const has = [...S.held].some(([, w]) => w === x.who) || base.held.size > 0 && [...base.held.values()].includes(x.who);
          const add = (f: number, m: number, k: Omit<Step, "t" | "d">) => { hands.push(k); put.push({ f, n: Math.max(6, Math.round(m)) }); }, w = x.who, both = (at: string) => add(s0, len, { who: w, do: "hold", target: `self.${at}`, part: "graspers", amount: 0 });
          if (x.hands === "head") both("head"); else if (x.hands === "ears") both("ear"); else if (x.hands === "knees") both("knee"); else if (x.hands === "nose") add(s0, len, { who: w, do: "hold", target: "self.nose", amount: 0 });
          else if (x.hands === "eyes") for (let f = s0; f < end - 20; f += 62) { const by: Pick<Step, "part"> = has ? { part: "grasper2" } : {}; add(f, 12, { who: w, do: "reach", target: "self.cheek", ...by }); add(f + 12, 28, { who: w, do: "wipe", target: "self.cheek", amount: 0.3, ...by }); }
          else if (x.hands === "count" && has) add(s0, len, { who: w, do: "press", target: "self.front", part: "grasper2", amount: Math.max(2, Math.round(len / 14)) });
          else if (x.hands === "search") for (let f = s0, q = 0; f < end - 10; f += 26, q++) add(f, 24, { who: w, do: "wipe", target: q % 2 ? "floor.far" : "floor", amount: 1 });
          else if (x.grip && has) { if (x.grip === "chest") both("chest"); else if (x.grip === "front") both("front"); else add(s0, len, { who: w, do: "hold", target: `self.${x.grip === "ear" ? "ear" : "mouth"}`, amount: 0 }); } }
        hands.forEach((k, q) => R.steps.push({ ...k, ...put[q] }));
        // a grown-up whose hand goes to a child's face or pocket is down on one knee for it
        { const low = new Map<string, [number, number]>(); for (const q of R.steps.slice(save.steps)) { const [c, part] = (q.target ?? "").split("."), st = R.st.get(q.who), cs = R.st.get(c); if (!st || !cs || c === q.who || st.kneel || st.sit || st.high || cs.sit || cs.high || R.arm(c) >= 1 || R.arm(q.who) < 1 || S.beasts.has(c) || !/^(?:cheek|face|eyes|forehead|pocket)$/.test(part ?? "")) continue; const had = low.get(q.who); low.set(q.who, [Math.min(had?.[0] ?? q.f, q.f), Math.max(had?.[1] ?? 0, q.f + q.n)]); } for (const [w, [a, b]] of low) R.steps.push({ f: a - 4, n: b - a + 18, who: w, do: "kneel" }); }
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
      const sh = shots[i] as Shot, sc0 = t.scenes[i]; dozes ||= DOZER.test(sc0.shot ?? "") && ![...R.st.values()].some((q) => q.asleep && !q.out);
      const cut = <X,>(l: { f: number }[], fn: (x: never) => X): X[] => l.map((x) => fn(x as never));
      const rp = plans[i]; if (rp) { for (const l of Object.values(actors)) for (const q of l) if (q.at) q.at = onRoad(q.at); (sh as { travel?: unknown }).travel = rp.travel; }
      sh.actors = actors;
      // the action says who dances: a chorus line of the whole front row (the routine a prompt asks for) would put the ones who watch in it and hold the dancer still
      { const by = new Set((sc0.acts ?? []).filter((x) => x.do === "dance").map((x) => x.who)), ro = (sh as { routine?: { performers: string[] } }).routine; if (ro && by.size && by.size < 3) delete (sh as { routine?: unknown }).routine; }
      sh.steps = R.steps.slice(save.steps).map(({ f, n: m, ...x }) => ({ t: T(f), d: Math.max(0.01, Math.round(((m * k) / n) * 10000) / 10000), ...x })) as Step[]; if (!sh.steps.length) delete sh.steps;
      sh.actions = [...(sh.actions ?? []).filter((x) => x.kind === "lift" && /* ("the rickshaw flies": it is only fast) */ !plans[i]), ...cut(R.actions.slice(save.actions), (x: { f: number; a: object }) => ({ t: T(x.f), ...x.a }) as never)]; if (!sh.actions.length) delete sh.actions;
      const sk = cut(R.sets.slice(save.sets), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as SetKey); sh.setKeys = [...(sh.setKeys ?? []).filter((x) => layout.placed.some((p) => p.id === x.piece) && !sk.some((y) => y.piece === x.piece)), ...sk]; if (!sh.setKeys.length) delete sh.setKeys;
      const ws = [...(i === 0 ? wearStart : []), ...cut(R.wears.slice(save.wears), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as WearKey)]; if (ws.length) sh.wears = ws;
      const ls = cut(R.lights.slice(save.lights), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as LightKey); if (ls.length) sh.lights = ls;
      const ly = cut(i === from ? R.lays.filter((x) => x.f >= s0) : R.lays.slice(save.lays), (x: { f: number; k: object }) => ({ t: T(x.f), ...x.k }) as LayKey); if (ly.length) sh.lays = ly;
      // (nor a second staircase across a set that has its own)
      if (pics[i]?.some((x) => x.pose === "climb") || (R.layout.placed.some((p) => /stair|steps/.test(p.id)) && (sh as { surfaces?: { support?: string }[] }).surfaces?.some((q) => q.support === "steps"))) delete (sh as { surfaces?: unknown }).surfaces;
      if (R.mats.length) (sh as { surfaces?: unknown }).surfaces = R.mats.slice(-1).map((m) => ({ id: (m.eggs ||= /ডিম|\beggs?\b/i.test(own1(i))) ? "mat_eggs" : "mat", support: "mat", x: [Math.round((m.x - 235) / 10.8), Math.round((m.x + 235) / 10.8)], depth: 0.71 }));
      // what was spilled on somebody's clothes is there for the rest of the reel
      const wet = stainedIn(`${sc0.shot ?? ""}`, S.cast); if (wet && !stained.has(wet)) { stained.add(wet); const spill = R.actions.slice(save.actions).find((x) => /drop|throw/.test(String(x.a.kind))); (sh.wears ??= []).push({ t: spill ? Math.min(0.95, T(spill.f) + 6 / n) : 0, who: wet, kind: "stain", on: true }); sh.wears.sort((p, q) => p.t - q.t);
        // whoever is hit by it looks down at their own chest, and then at who did it
        const hit = spill ? sh.wears.find((x) => x.kind === "stain" && x.who === wet)!.t : 0; if (hit) { (sh.steps ??= []).push({ t: Math.min(0.95, hit + 2 / n), d: Math.min(0.4, 46 / n), who: wet, do: "look", target: "self.chest" }); const l = (actors[wet] ??= []); l.push({ t: Math.round(Math.min(0.95, hit + 2 / n) * 10000) / 10000, mood: "shock" }); l.sort((p, q) => p.t - q.t); } }
      const sk2 = S.shakes.slice(save.shakes).map(T); if (sk2.length) sh.shakes = sk2;
      delete sh.binds;
      if (sh.vfx) { const pot = R.surface(); sh.vfx = sh.vfx.flatMap((v) => (/smoke|dust|steam/.test(v.kind) && v.from && S.people.has(v.from) ? (pot && /হাঁড়ি|হাঁড়ি|কাপ|চুলা|কেটলি|\b(?:pot|cup|kettle|stove)\b/i.test(sc.shot ?? "") && !S.beasts.size ? [{ ...v, from: pot }] : []) : [v])); if (!sh.vfx.length) delete sh.vfx; }
      // words flying over the picture would cover the people in it
      delete (sh as unknown as { type?: unknown }).type;
      // the hour a line only mentions ("a kitchen at night") is the place's own light already: no jump between two shots of one room
      if (typeof sh.timeOfDay === "number") delete sh.timeOfDay;
      // it already rains: the next picture of the place does not start dry again
      const before = i > from ? (shots[i - 1] as Shot) : undefined; if (sh.weather && before?.weather === sh.weather) delete sh.weatherIntensity;
      // night that falls in a scene is the hour going on (the sky, the lamp and every colour with it), and it stays night here
      const falls = sets[sh.set ?? 0].place === "outdoor" ? sh.events?.find((e) => e.kind === "transform_set" && e.to === "night") : undefined;
      if (falls) { sh.events = sh.events!.filter((e) => e !== falls); if (!sh.events.length) delete sh.events; const h = (sets[sh.set ?? 0] as { recipe?: { time?: unknown } }).recipe?.time, h0 = typeof h === "number" && h > 12 && h < 21 ? h : 18.3; if (!night) sh.timeOfDay = [{ t: 0, v: h0 }, { t: Math.max(0.05, falls.t), v: h0 }, { t: Math.min(1, falls.t + 0.45), v: 21.5 }] as Shot["timeOfDay"]; else sh.timeOfDay = 21.5; night = true; }
      else if (night) sh.timeOfDay = 21.5;
      // the script says the hour of this very picture ("the morning sun", "the light of the afternoon"): the sky and every colour go there, and stay until it says another; a sun it names comes out from behind the clouds
      else if (sets[sh.set ?? 0].place === "outdoor") {
        const rec = (sets[sh.set ?? 0] as { recipe?: { time?: unknown; weather?: string } }).recipe, own = (sc.shot ?? "").replace(/^\([^)]*\)/, ""), h = DAY_WORDS.find(([re]) => re.test(own))?.[1];
        if (h !== undefined && rec && !(typeof rec.time === "number" && (rec.time < 6 || rec.time > 18))) { saidHour = Math.abs(h - (typeof rec.time === "number" ? rec.time : 12)) < 1.5 ? undefined : h; if (!sh.weather && !rec.weather) rec.weather = "clear"; }
        if (saidHour !== undefined) sh.timeOfDay = saidHour;
      }
      beats.set(i, list.map((x) => ({ ...x, f: T(x.f), n: (x.n * k) / n })));
      // the reel starts each place clean of the keys that name spots it no longer has
      sh.fx = sh.fx?.filter((x) => layout.placed.some((p) => p.id === x.at)); if (!sh.fx?.length) delete sh.fx;
    }
    // somebody the picture only mentions, asleep at the back: small, sitting against the wall with the head down, under old cobwebs, in every scene of the place
    if (dozes) {
      if (!S.things.has("dozer")) { S.make({ id: "dozer", what: "an old customer with a grey beard", height: 0.7 }); S.things.set("dozer", { ...S.things.get("dozer")!, creature: { words: S.things.get("dozer")!.what, seed: 7 }, prop: undefined, parts: [], recipe: personRecipe({ id: "dozer", name: "dozer", age: "old", gender: "male", extras: ["beard"], topColor: "#8a5a34", bottomColor: "#4f6b8a" }) }); }
      S.make(COBWEB);
      // where the fewest people stand in front of him, and no door, table or shop front is
      const busy = run.flatMap((i) => Object.entries(shots[i].actors ?? {}).flatMap(([w, ks]) => { const at = ks.filter((k) => k.at && !/^off/.test(k.at)).at(-1)?.at, x = at ? layout.spots[at]?.x : undefined, tall = (S.things.get(w)?.height ?? 1) > 0.7 ? 1 : 0.4; return x === undefined ? [] : [{ x, n: tall, r: R.half(w) + 110 }]; }));
      const cost = (x: number) => busy.reduce((n, q) => n + Math.max(0, 1 - Math.abs(q.x - x) / q.r) * q.n, 0) + layout.placed.reduce((n, p) => n + (p.def.row !== "wall" && x > p.x - 90 && x < p.x + p.w + 90 ? 3 : 0), 0), x = [130, 210, 290, 370, 450, 540, 630, 710, 790, 870, 950].sort((p, q) => cost(p) - cost(q))[0], full = cost(x) >= 2, X = full ? [140, 940].sort((p, q) => busy.reduce((n, b) => n + Math.max(0, 1 - Math.abs(b.x - p) / b.r) * b.n, 0) - busy.reduce((n, b) => n + Math.max(0, 1 - Math.abs(b.x - q) / b.r) * b.n, 0))[0] : x, Y = full ? 268 : 96; // no free wall at all: in front of the furniture, at the edge of the picture
      for (const i of run) { const sh = shots[i] as Shot; sh.actors = { ...sh.actors, dozer: [{ t: 0, at: `@${X},${FLOOR + Y}:g`, pose: "sitSlump", face: X > 540 ? -1 : 1, look: [0.2, 0.9], mood: "sleepy", emote: "sleep", by: "cut" }] }; }
      (shots[from].lays ??= []).unshift({ t: 0, thing: COBWEB.id, at: `@${X + (X > 540 ? 26 : -26)},${FLOOR + (full ? 300 : 262)}`, lift: full ? 60 : 215 });
    }
  }
  // a word for leaving is not a car: in a story of actions people are on foot unless somebody gets on or drives something
  if (!ledger.rides) shots.forEach((sh, i) => { const x = sh as unknown as { travel?: unknown }, words = `${t.scenes[i].shot ?? ""} ${textOf(i)}`; if (x.travel && !(x.travel as { goesOn?: boolean }).goesOn && !/(?:রিকশা|রিকসা|গাড়ি|গাড়ি|(?:^|\s)বাস|ট্রেন|সাইকেল|নৌকা|লঞ্চ|ভ্যান|সিএনজি)\S*\s(?:\S+\s){0,2}(?:চড়|চড়|চেপে|উঠে|বসে|চাল)|\b(?:rid(?:es?|ing)|driv(?:es?|ing)|on board|in the (?:car|bus|train|rickshaw|boat))\b/i.test(words)) delete x.travel; });
  lampsBefore(sets, shots);
  // somebody made of rain, light or smoke gathers out of the air: seen whole and quiet until they speak, whole from their first word
  for (const c of S.cast) { if (!spiritOf(t.characters?.find((x) => x.id === c.id))) continue; const says = t.scenes.findIndex((s) => s.speaker === c.id && !s.narrated); let here = false;
    shots.forEach((sh, i) => { const ks = sh.actors?.[c.id]; if (!ks?.length) return; const comes = !here && ks.some((k) => k.at && k.at !== "off"); if (comes) here = true; if (says >= 0 && i > says) return;
      const keys = i === says ? [{ t: 0, v: comes ? 0 : 0.96 }, { t: 0.1, v: 1 }] : says < 0 ? (comes ? [{ t: 0, v: 0 }, { t: 0.7, v: 1 }] : null) : comes ? [{ t: 0, v: 0 }, { t: 0.15, v: 0 }, { t: 0.32, v: 0.96 }] : [{ t: 0, v: 0.96 }];
      if (keys) { sh.curves = [...(sh.curves ?? []).filter((q) => !(q.target === c.id && q.param === "alpha")), { target: c.id, param: "alpha", keys }]; if (i !== says) for (const k of ks) { delete k.mood; delete k.emote; if (k.pose && k.pose !== "sit") k.pose = "stand"; } } }); }
  // a new reel is filmed by its director (shots/plan.ts); boardings, hand-overs and both vehicles of a chase he reads from the staging himself
  const asks = isNew(t) ? { hints: [] as Hint[], wishes: [] as Wish[] } : undefined;
  if (!opts.dry) { if (asks) askActs(shots, t, beats, badge, faces, asks); else { frameActs(shots, sets, t, S, beats, badge, heights, faces); rideCams(shots, plans, t); } }
  // a ride has its own road: a crowd made for a room or a stage does not sit down beside a rolling wheel
  shots.forEach((sh, i) => { const x = sh as { crowds?: { posture?: string }[] }; if (plans[i] && x.crowds) { x.crowds = plans[i]!.moving ? [] : x.crowds.filter((c) => c.posture !== "sit_ground"); if (!x.crowds.length) delete x.crowds; } });
  playShades(shots, sets, t, S.things, (x) => S.make(x), !!opts.dry, asks?.hints);
  flameCurves(shots); keepHour(shots, sets, t);
  return { ...asks, staging: { ...staging, sets, shots }, things: [...S.things.values()].slice(0, 16), gaps, framed: shots.filter((_, i) => beats.has(i) || plans[i]).length };
}

/**
 * What a new reel that acts asks of its director: a big move (somebody jumps, runs, falls over) is seen whole, a hand at
 * work is worth a nearer look, somebody on a knee is seen with whoever they kneel to, and a face the script asks for, or
 * one that stands in for something nobody can play yet, is seen near. Where and how is his to say.
 */
function askActs(shots: Shot[], t: SceneTimeline, beats: Map<number, { f: number; n: number; who: string; big: boolean; on?: string }[]>, badge: Map<number, { size: CamKey["size"]; on?: string }>, faces: Map<number, string>, out: { hints: Hint[]; wishes: Wish[] }) {
  const people = new Set((t.characters ?? []).map((c) => c.id)), lim = (v: number) => Math.max(0, Math.min(1, v)), peeps = new Set<string>();
  shots.forEach((sh, i) => {
    for (const [w, ks] of Object.entries(sh.actors ?? {})) for (const k of ks) if (k.at) { if (/\.mouth$/.test(k.at)) peeps.add(w); else peeps.delete(w); }
    const l = beats.get(i); if (!l) return; const on = Object.entries(sh.actors ?? {}).filter(([, k]) => k.length).map(([w]) => w), say = t.scenes[i].speaker, near = (who: string, seeing: Wish["seeing"]) => out.wishes.push({ n: i + 1, seeing, who, feel: "close" });
    // (what the staging already tells the director, a throw, a fall, a way in, is not said twice)
    const told = [...(sh.actions ?? []).map((a) => a.t), ...Object.values(sh.actors ?? {}).flat().filter((k) => k.by === "climb").map((k) => k.t)];
    for (const x of l) {
      if (!on.includes(x.who)) continue; const t0 = lim(x.f - 0.03), t1 = lim(x.f + x.n + 0.05);
      if (x.big) { if (!told.some((q) => q > t0 - 0.12 && q < t1 + 0.12)) out.hints.push({ scene: i, t0, t1, purpose: "deed", who: x.who, must: true }); }
      else if (x.n > 0.12) out.hints.push({ scene: i, t0, t1, purpose: x.on && !people.has(x.on) && t.things?.some((q) => q.id === x.on) ? "thing" : "deed", who: x.who, ...(x.on ? (people.has(x.on) ? { to: x.on } : { thing: x.on }) : {}), must: false });
    }
    const kneel = sh.steps?.find((s) => s.do === "kneel"), by = kneel && on.find((w) => w !== kneel.who && people.has(w)); if (kneel && by && on.includes(kneel.who)) out.hints.push({ scene: i, t0: lim(kneel.t), t1: lim(kneel.t + Math.max(0.25, kneel.d + 0.1)), purpose: "contact", who: kneel.who, to: by, frame: [kneel.who, by], must: true });
    const ask = faces.get(i); if (ask && on.includes(ask)) { out.hints.push({ scene: i, t0: i ? 0 : 0.45, t1: i ? 0.35 : 0.8, purpose: "listen", who: ask, must: true }); near(ask, "listen"); }
    const g = badge.get(i); if (g?.on) { const who = on.includes(g.on) ? g.on : undefined; out.hints.push({ scene: i, t0: 0.45, t1: 0.85, purpose: who ? "listen" : "thing", ...(who ? { who } : { thing: g.on }), must: false }); if (who) near(who, "listen"); }
    // looking out of a tank or a window: small in the wide picture, so the camera would do well to go to them when they speak
    if (say && !t.scenes[i].narrated && peeps.has(say)) near(say, "talk");
  });
}

/**
 * The camera of a reel that acts: wide unless there is something small to see. A big move (somebody comes in, jumps,
 * throws) is always wide; a hand at work gets one cut in to the person or the two, and back out; the close-ups that
 * stand in for a gap are put here too. At least three different framings in a reel, never the same one three scenes running.
 */
function frameActs(shots: Shot[], sets: SetPlan[], t: SceneTimeline, S: Studio, beats: Map<number, { f: number; n: number; who: string; big: boolean; on?: string }[]>, badge: Map<number, { size: CamKey["size"]; on?: string }>, heights: Record<string, number>, faces: Map<number, string>) {
  void sets; void heights;
  let small = 0, talk = 0;
  const peeps = new Set<string>(); // looking out of a tank: small in the wide picture, so the camera goes to them when they speak
  const up = new Set<string>(); // on a table, a branch, a roof: a tight frame there leaves no room for the head and the words
  shots.forEach((sh, i) => {
    for (const [w, ks] of Object.entries(sh.actors ?? {})) for (const k of ks) if (k.at) { if (/\.(?:top|branch2?|roof)$/.test(k.at)) up.add(w); else up.delete(w); if (/\.mouth$/.test(k.at)) peeps.add(w); else peeps.delete(w); }
    const l = beats.get(i); if (!l || !sh.cam) return;
    const on = Object.entries(sh.actors ?? {}).filter(([, k]) => k.length).map(([w]) => w), sp = t.scenes[i].speaker, say = sp && !t.scenes[i].narrated && on.includes(sp) ? sp : undefined;
    const g = badge.get(i), look = sh.cam[0];
    const wide: CamKey = { t: 0, size: "wide", ...(look?.angle ? { angle: look.angle } : {}), push: 0.05 };
    // the whole stage shows a place once; after that a picture opens on its people, head to toe with air about them, not on an empty sky
    const last = i ? shots[i - 1].cam?.at(-1)?.size : undefined, before = i > 0 && (shots[i - 1].set ?? 0) === (sh.set ?? 0) && !(shots[i - 1] as { travel?: unknown }).travel, still = !Object.values(sh.actors ?? {}).some((k) => k.some((q) => q.walk || q.at?.startsWith("off") || /\.(?:outside|far)$/.test(q.at ?? "")));
    const opens: CamKey = before && still && on.length > 1 && i % 4 !== 0 ? { ...wide, size: "two", ...(wide.angle ? {} : { angle: (["eye", "low", "high"] as const)[i % 3] }), push: 0.03 } : wide, ends = opens === wide || last === "wide" ? "wide" : "two";
    // the script asks for a face: that is what the scene opens on, and then everybody it is about
    const ask = faces.get(i); if (ask && on.includes(ask) && !up.has(ask) && !g) { /* (somebody else who talks meanwhile is not cut in half by the edge) */ sh.cam = [{ t: 0, size: say && say !== ask ? "two" : "close", on: ask, push: 0.05 }, ...(on.length > 1 ? [{ t: l.length ? Math.max(0.3, l[0].f - 0.03) : 0.52, size: say && say !== ask || l.some((x) => x.big) ? "wide" : "two", ...(say && say !== ask ? {} : { on: ask }), cut: true } as CamKey] : [])]; return; }
    // somebody down on a knee beside another one is as long as they are tall: both are seen whole, never pushed together for a tighter frame
    if (on.length > 1 && !g && sh.steps?.some((s) => s.do === "kneel") && l.some((x) => !x.big)) { sh.cam = [wide]; return; }
    if (g) { sh.cam = [wide, { t: 0.45, size: g.size, on: g.on, cut: true, push: 0.05 }]; return; }
    const fine = l.find((x) => !x.big && x.n > 0.12);
    if (l.some((x) => x.big)) { sh.cam = fine && fine.f > 0.3 && !l.some((x) => x.big && x.f > fine.f) ? [wide, { t: Math.max(0.3, fine.f - 0.02), size: "two", cut: true }] : [wide]; return; }
    if (fine) { const cut = Math.max(0.12, fine.f - 0.03), back = cut + Math.max(0.3, fine.n + 0.06); small++; sh.cam = [opens, { t: cut, size: small % 4 === 0 && !up.has(fine.who) ? "close" : small % 2 === 0 && on.length > 1 ? "two" : "medium", on: fine.who, cut: true, push: 0.04 }, ...(back < 0.8 ? [{ t: back, size: ends, cut: true } as CamKey] : [])]; return; }
    // nothing but talk: the speaker, the pair or the place, taking turns
    const face = (t.scenes[i].reacts ?? [])[0]?.who ?? say, turn = face ? talk++ % 4 : i % 3;
    if (say && peeps.has(say)) { sh.cam = [wide, { t: 0.22, size: "close", on: say, cut: true, push: 0.04 }]; return; }
    // (every fourth line is all face: a long talk in one place is not one picture)
    if (turn === 3 && face && on.includes(face) && !up.has(face) && t.things?.every((x) => x.id !== face)) { sh.cam = [{ t: 0, size: "close", on: face, push: 0.05 }, { t: 0.55, size: "wide", cut: true }]; return; }
    sh.cam = face && on.includes(face) && !up.has(face) && turn !== 1 ? [turn || on.length < 2 ? opens : { t: 0, size: "two", on: face }, { t: 0.5, size: "medium", on: face, cut: true, push: 0.04 }] : on.length > 1 ? [{ ...opens, size: "wide" }, { t: 0.55, size: "two", ...(face && on.includes(face) ? { on: face } : {}), cut: true, push: 0.04 }] : [wide];
  });
  const sizes = new Set(shots.flatMap((s) => (s.cam ?? []).map((k) => k.size)));
  if (sizes.size < 3) for (const want of ["two", "close", "medium"] as const) { if (sizes.size >= 3) break; if (sizes.has(want)) continue; const i = shots.findIndex((s, j) => beats.has(j) && s.cam?.length === 1 && Object.keys(s.actors ?? {}).length > (want === "two" ? 1 : 0)); if (i < 0) break; const who = (t.scenes[i].reacts ?? [])[0]?.who ?? beats.get(i)!.at(-1)?.who ?? Object.keys(shots[i].actors ?? {})[0]; shots[i].cam = [...shots[i].cam, { t: 0.68, size: want, ...(want === "two" ? {} : { on: who }), cut: true }]; sizes.add(want); }
  void S;
}
