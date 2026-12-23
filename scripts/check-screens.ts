/**
 * Checks for screens, POVs, camera mounts and the handle generator (MASTER §6 item 30; src/remotion/screen).
 *   npm run -s check:screens
 * No network: the Screen Designer is exercised with a fake caller. Exits 1 on any failure.
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { POST_IDENTITY } from "../src/remotion/stage/camera2";
import { clusterCount } from "../src/remotion/text/graphemes";
import { KIT_SAMPLES } from "../src/remotion/screen/kitSamples";
import {
  addPost, channelName, checkHandle, clockAt, fictionalEmail, fictionalHandle, fictionalName, fictionalPhone, fictionalSite, fillKit,
  isFictionalPhone, KitDrawing, kitAt, kitForWords, kitFromWords, kitLength, MOUNT_KINDS, mountForKey, mountForPov, mountKindOf, mountPostAt,
  mountZoom, POVS, povHeldFrame, povOf, PovView, presentationFromWords, readScreenKit, SCREEN_KITS, ScreenKitView, scrubNumbers, taka, withTyping,
} from "../src/remotion/screen";
import { designScreenKits, needsScreenKit, needsScreen, screenFromWords } from "../src/lib/studio/screens";
import type { SceneTimeline } from "../src/remotion/schema";

let fails = 0, passes = 0;
const ok = (cond: unknown, what: string) => {
  if (cond) passes++;
  else { fails++; console.log(`  FAIL ${what}`); }
};
const noThrow = (fn: () => unknown, what: string) => { try { fn(); passes++; } catch (e) { fails++; console.log(`  FAIL ${what}: ${(e as Error).message}`); } };

// ───────────── lenient reading ─────────────
console.log("reading");
for (const junk of [null, undefined, 42, "chat", [], { kit: 7 }, { kit: "whatsapp", events: "no" }, { events: [null, 1, { kind: "nope" }, { kind: "send", t: "x" }] }, { kit: "bkash", people: [5, null, { id: "" }], counters: { likes: "lots" }, clock: "25:99", battery: -40 }]) {
  noThrow(() => {
    const s = readScreenKit(junk);
    if (!SCREEN_KITS.includes(s.kit)) throw new Error(`bad kit ${s.kit}`);
    if (!(s.battery >= 0 && s.battery <= 100)) throw new Error("battery out of range");
    fillKit(s);
    kitAt(s, 3);
  }, `readScreenKit(${JSON.stringify(junk)})`);
}
ok(readScreenKit({ kit: "whatsapp" }).kit === "chat", "alias whatsapp → chat (an original chat app)");
ok(readScreenKit({ kit: "bkash" }).kit === "money", "alias bkash → money");
ok(readScreenKit({ kit: "nokia" }).kit === "keypad", "alias nokia → keypad");
const big = readScreenKit({ kit: "chat", events: Array.from({ length: 500 }, (_, i) => ({ t: 500 - i, kind: "receive", text: `m${i}` })) });
ok(big.events.length === 60 && big.events.every((e, i, a) => i === 0 || a[i - 1].t <= e.t), "events capped at 60 and sorted by time");
ok(readScreenKit({ kit: "chat", title: "x" }).seed === readScreenKit({ kit: "chat", title: "x" }).seed, "seed is stable for the same content");

// ───────────── the state engine ─────────────
console.log("state");
const chat = readScreenKit({ kit: "chat", lang: "bn", events: [
  { t: 1, kind: "receive", who: "ammu", text: "কোথায়?" },
  { t: 3, kind: "send", text: "আসছি আম্মু, রিকশা পাচ্ছি না" },
  { t: 3.5, kind: "read" },
  { t: 4, kind: "type", text: "দশ মিনিট", d: 1 },
  { t: 6, kind: "delete", who: "me" },
] });
const typed = withTyping(chat.events);
ok(typed.some((e) => e.kind === "type" && e.text === "আসছি আম্মু, রিকশা পাচ্ছি না" && e.t < 3), "a send with no type gets its typing before it");
ok(kitAt(chat, 0.5).typing === "ammu", "typing dots before a receive");
ok(kitAt(chat, 1.2).messages.length === 1 && kitAt(chat, 1.2).typing === null, "the receive arrives and the dots stop");
const mid = kitAt(chat, 2.6);
ok(mid.draft.length > 0 && "আসছি আম্মু, রিকশা পাচ্ছি না".startsWith(mid.draft), "mid-typing: the draft is a prefix of the message");
for (let s = 0; s <= 3; s += 0.05) {
  const d = kitAt(chat, s).draft;
  if (d && clusterCount(d) !== clusterCount("আসছি আম্মু, রিকশা পাচ্ছি না".slice(0, d.length))) { ok(false, `typing split a cluster at ${s.toFixed(2)} s`); break; }
}
const after = kitAt(chat, 3.2);
ok(after.messages.length === 2 && after.messages[1].mine && after.draft === "", "on send: a bubble, an empty input");
ok(kitAt(chat, 3.6).messages[1].status === "read", "read ticks");
ok(kitAt(chat, 4.5).draft === "দশ" || kitAt(chat, 4.5).draft.startsWith("দশ"), "type event types into the input");
ok(kitAt(chat, 6.1).messages.some((m) => m.deleted), "delete leaves a tombstone");
const likes = readScreenKit({ kit: "feed_post", counters: { likes: 10 }, events: [{ t: 1, kind: "counter", name: "likes", to: 1000, d: 2 }] });
let prev = -1, mono = true;
for (let s = 0; s <= 4; s += 0.1) { const v = kitAt(likes, s).counters.likes; if (v < prev) mono = false; prev = v; }
ok(mono && kitAt(likes, 0).counters.likes === 10 && kitAt(likes, 3.5).counters.likes === 1000, "counter rolls monotonically from its start to its target");
const call = readScreenKit({ kit: "call", events: [{ t: 0, kind: "call", who: "boss" }, { t: 2, kind: "answer" }, { t: 6, kind: "hangup" }] });
ok(kitAt(call, 1).call.phase === "ringing" && kitAt(call, 3).call.phase === "connected" && Math.abs(kitAt(call, 4).call.talkSec - 2) < 0.01 && kitAt(call, 7).call.phase === "ended", "call: ringing → connected (timer) → ended");
const fr = readScreenKit({ kit: "video_call", events: [{ t: 1, kind: "freeze", d: 1 }] });
ok(!kitAt(fr, 0.5).frozen && kitAt(fr, 1.5).frozen && !kitAt(fr, 2.5).frozen, "freeze window");
ok(clockAt("23:59", 61) === "00:00", "clock wraps at midnight");
ok(taka(125000) === "1,25,000", "taka groups the South Asian way");
ok(kitLength(chat) > 6, "kitLength covers the script");

// ───────────── handles ─────────────
console.log("handles");
const seen = new Set<string>();
let allOk = true, shape = true;
for (let i = 0; i < 600; i++) {
  const h = fictionalHandle(i * 7919 + 13);
  if (!checkHandle(h).ok) allOk = false;
  if (!/^@[a-z]+[._][a-z_.]+_\d{2}$/.test(h)) shape = false;
  seen.add(h);
}
ok(allOk, "600 generated handles pass the denylist");
ok(shape, "handles have the made-up shape (stem, word, two digits)");
ok(seen.size > 540, `handles vary (${seen.size} of 600 distinct)`);
for (const bad of ["@pepsi_lover", "@sheikh_hasina_fan", "@bkash_official", "Dhaka Police", "@grameenphone", "@mrbeast_bd", "verified_news", "@cocacola", "সরকারি অফিসিয়াল"]) ok(!checkHandle(bad).ok, `denylist rejects ${bad}`);
for (const good of ["@rumo_cha_07", "Rina Kalin", "আম্মু", "@kalin.bristi.diary_42"]) ok(checkHandle(good).ok, `denylist allows ${good}`);
for (let i = 0; i < 50; i++) {
  const bn = fictionalPhone(i, "bn"), en = fictionalPhone(i, "en");
  if (!isFictionalPhone(bn) || !isFictionalPhone(en) || !/^0100-555-01\d\d$/.test(en)) { ok(false, `phone ${en} / ${bn}`); break; }
}
ok(!isFictionalPhone("01712345678") && !isFictionalPhone("+8801812345678"), "a real-looking number is not fictional");
const scrubbed = scrubNumbers("call me on 01712345678 or +880 1812-345678", 5, "en");
ok(!/017123|181234/.test(scrubbed) && /0100-555-01/.test(scrubbed), `real numbers scrubbed: ${scrubbed}`);
for (let i = 0; i < 100; i++) {
  const c = channelName(i, i % 2 ? "en" : "bn");
  if (!checkHandle(c).ok || /\b(?:24|71)\b|২৪|৭১/.test(c)) { ok(false, `channel ${c}`); break; }
}
ok(fictionalEmail(3).endsWith(".test") && fictionalSite(3, "Rannaghor tips").endsWith(".example"), "email on .test, site on .example");
ok(fictionalName(4, "bn", { kind: "kin" }).length > 0 && checkHandle(fictionalName(9, "en")).ok, "names");
const swapped = fillKit(readScreenKit({ kit: "news", title: "Somoy TV", people: [{ id: "x", name: "Shakib Al Hasan" }], events: [{ t: 1, kind: "receive", who: "x", text: "call 01711223344" }] }));
ok(swapped.title !== "Somoy TV" && swapped.people.every((p) => p.name !== "Shakib Al Hasan") && !/01711223344/.test(swapped.events[0].text ?? ""), "fillKit swaps a real channel, a real person and a real number");
ok(fillKit(readScreenKit({ kit: "chat", events: [{ t: 1, kind: "receive", who: "them", text: "hi" }] })).people.every((p) => p.name !== "them"), "a placeholder id is never shown as a name");

// ───────────── mounts ─────────────
console.log("mounts");
for (const m of MOUNT_KINDS) {
  const a = mountPostAt(m, 77, 30, 9), b = mountPostAt(m, 77, 30, 9);
  ok(JSON.stringify(a) === JSON.stringify(b), `${m}: deterministic`);
  let finite = true;
  for (const f of [0, -5, NaN, 1e9, 33.3]) { const p = mountPostAt(m, f, 30, 1, { amount: 99, speed: -3 }); if (![p.dx, p.dy, p.roll, p.scale].every(Number.isFinite) || p.scale < 1) finite = false; }
  ok(finite, `${m}: finite and covering for bad input`);
}
const amp = (m: string) => Math.max(...Array.from({ length: 300 }, (_, f) => { const p = mountPostAt(m, f, 30, 4); return Math.hypot(p.dx, p.dy); }));
ok(amp("tripod") < 2, `tripod is still (${amp("tripod").toFixed(2)} px)`);
ok(amp("helmet") > amp("handheld_phone") && amp("handheld_phone") > amp("tripod"), "helmet shakes more than a hand, a hand more than a tripod");
ok(JSON.stringify(mountPostAt("nonsense", 10)) === JSON.stringify(POST_IDENTITY), "an unknown mount is identity");
ok(mountKindOf("GoPro") === "helmet" && mountKindOf("dash") === "car_mount" && mountKindOf("Selfie Stick") === "selfie_stick" && mountKindOf("drone") === "drone", "mount aliases");
ok(mountForKey({ mount: { to: "skier.head", preset: "gopro" } }) === "helmet" && mountForKey({ mount: { to: "x", preset: "object" } }) === null && mountForKey({ pov: "DASH" }) === "car_mount" && mountForKey(null) === null, "mountForKey reads presets and POVs (object/set stay with their own solvers)");
ok(mountForPov("selfie") === "selfie_stick" && mountForPov("cctv") === "tripod", "mountForPov");
ok(mountZoom("helmet") < 1 && mountZoom("x") === 1, "mount zoom");
ok(addPost(mountPostAt("helmet", 40), null).scale >= 1, "addPost covers");

// ───────────── POVs ─────────────
console.log("povs");
ok(povOf("POV_CCTV") === "cctv" && povOf("over the shoulder") === "ots_screen" && povOf("peephole") === "keyhole" && povOf("third") === null, "POV aliases");
ok(povHeldFrame("cctv", 7) === 4 && povHeldFrame("cctv", 8) === 8 && povHeldFrame("selfie", 7) === 7, "CCTV holds frames at 8 fps");

// ───────────── content from the script ─────────────
console.log("from words");
const cases: [string, string | null, (k: ReturnType<typeof kitFromWords>) => boolean][] = [
  ['Ammu texts: "where are you?" and he types "coming"', "chat", (k) => !!k && k.events.some((e) => e.kind === "receive" && e.text === "where are you?") && k.events.some((e) => e.kind === "send" && e.text === "coming")],
  ['He searches for "how to cook rice" on his phone', "search", (k) => !!k && k.events.some((e) => e.kind === "type" && e.text === "how to cook rice")],
  ['Breaking news on TV: "Goat becomes a star"', "news", (k) => !!k && k.events.some((e) => e.kind === "headline")],
  ["She sends 5000 taka from her phone", "money", (k) => !!k && k.events.some((e) => e.kind === "type" && e.text === "5000")],
  ["নোকিয়া ফোনে আব্বার মেসেজ আসে: \"বাড়ি আসো\"", "keypad", (k) => !!k && k.events.some((e) => e.text === "বাড়ি আসো")],
  ["CCTV footage shows a thief at the gate", "cctv", (k) => !!k && k.events.length > 0],
  ["A video call with bhaiya in Dubai freezes", "video_call", (k) => !!k && k.events.some((e) => e.kind === "freeze")],
  ["Her post goes viral, likes pour in", "feed_post", (k) => !!k && k.events.some((e) => e.kind === "counter" && (e.to ?? 0) > 100000)],
  ["A boy walks to school", null, (k) => k === null],
];
for (const [w, kit, test] of cases) {
  const k = kitFromWords(w, "", { sec: 5 });
  ok(kitForWords(w) === kit && test(k), `kitFromWords: ${w} → ${kit}`);
  if (k) ok(k.events.every((e) => e.t >= 0 && e.t <= 5), `  events inside the window: ${w}`);
}
ok(presentationFromWords("she holds the phone in her hand") === "hand" && presentationFromWords("over his shoulder we see the laptop") === "ots", "presentation from words");

// ───────────── drawing never throws (every kit × style × moment × presentation; every POV) ─────────────
console.log("drawing");
const styles = ["rubberHose", "notebookDoodle", "lightShadow", "retro3d"];
let drawn = 0;
for (const [name, sample] of Object.entries(KIT_SAMPLES)) {
  for (const style of styles) {
    for (const sec of [0, sample.at, 9]) {
      noThrow(() => {
        const html = renderToStaticMarkup(React.createElement("svg", null, React.createElement(KitDrawing, { spec: fillKit(readScreenKit(sample.kit)), template: style, sec, frame: Math.round(sec * 30), uid: "t" })));
        if (!html.includes("<text")) throw new Error("no text drawn");
        if (/NaN|undefined/.test(html)) throw new Error("NaN or undefined in the markup");
        drawn++;
      }, `draw ${name} ${style} @${sec}`);
    }
  }
  for (const pres of ["full", "hand", "ots", "pip"] as const) noThrow(() => renderToStaticMarkup(React.createElement(ScreenKitView, { kit: sample.kit, template: "rubberHose", sec: sample.at, frame: 30, presentation: pres })), `present ${name} ${pres}`);
}
for (const kit of SCREEN_KITS) noThrow(() => { const html = renderToStaticMarkup(React.createElement("svg", null, React.createElement(KitDrawing, { spec: fillKit(readScreenKit({ kit })), template: "lightShadow", sec: 2, frame: 60, uid: "e" }))); if (/NaN/.test(html)) throw new Error("NaN"); }, `empty ${kit}`);
for (const p of POVS) for (const style of styles) noThrow(() => { const html = renderToStaticMarkup(React.createElement(PovView, { pov: p, template: style, frame: 50, kit: KIT_SAMPLES.chat_bn.kit })); if (/NaN/.test(html)) throw new Error("NaN"); }, `pov ${p} ${style}`);
ok(drawn >= Object.keys(KIT_SAMPLES).length * styles.length * 3, `drew ${drawn} kit pictures`);

// ───────────── the Screen Designer (no network) ─────────────
console.log("studio");
const t = { language: "bn", scenes: [{ durationSec: 5, voiceover: "" }, { durationSec: 4, voiceover: "" }, { durationSec: 6, voiceover: "" }] } as unknown as SceneTimeline;
const seenWords = ['Close-up of her phone: Ammu texts "কোথায় তুমি?"', "A boy walks to school", 'The TV news shows a headline: "গ্রামের ছাগল তারকা"'];
ok(needsScreenKit(seenWords[0]) && !needsScreenKit(seenWords[1]) && needsScreenKit(seenWords[2]), "needsScreenKit");
ok(typeof needsScreen === "function" && screenFromWords("the phone screen shows 99%").items.length > 0, "the old close-up designer is unchanged");
(async () => {
  const rules = await designScreenKits(null, t, seenWords);
  ok(rules.kits.size === 2 && rules.kits.get(0)?.kit.kit === "chat" && rules.kits.get(2)?.kit.kit === "news", "no caller: kits by rule");
  const fake = Object.assign(async () => JSON.stringify({ kits: [{ scene: 1, kit: "chat", presentation: "hand", people: [{ id: "a", name: "Elon Musk" }], events: [{ t: 9, kind: "receive", who: "a", text: "call 01799887766" }, { t: 30, kind: "send", text: "ok" }] }, { scene: 3, kit: "zzz", events: [] }] }), {});
  const ai = await designScreenKits(fake, t, seenWords);
  const k0 = ai.kits.get(0);
  ok(ai.source === "ai" && k0?.presentation === "hand", `AI answer used (${ai.source})`);
  ok(!!k0 && k0.kit.people.every((p) => p.name !== "Elon Musk") && !/01799887766/.test(k0.kit.events[0]?.text ?? ""), "AI answer made fictional (person, number)");
  ok(!!k0 && k0.kit.events.every((e) => e.t <= 5), "AI script squeezed into the scene");
  ok(ai.kits.get(2)?.kit.kit === "news", "an unusable AI kit falls back to the rule for that scene");
  const broken = Object.assign(async () => "not json at all", {});
  const fb = await designScreenKits(broken, t, seenWords, Date.now() + 60_000);
  ok(fb.kits.size === 2 && fb.source === "fallback", "garbage answers fall back to rules");
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
