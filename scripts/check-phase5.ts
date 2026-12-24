/**
 * Phase 5 wiring (MASTER §6 items 30–33): the parts that join the new kits to the product.
 *  - old shots ask for nothing (no kit, no rig, no overlay, no dance) and get their actors back untouched;
 *  - the studio's kit5 writes each field from the script's own words, inside the reel's budgets;
 *  - contract fields survive the stage validator, and the post-validator fields survive a stored staging's re-check;
 *  - the format picker, the modern moods in the sound plan, and the screen kit's guard against kinetic-type wording.
 *   npx tsx scripts/check-phase5.ts
 */
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SceneTimelineSchema, type SceneTimeline } from "../src/remotion/schema";
import { cleanStaging } from "../src/remotion/stage/contract";
import { carryInto, danceActors, shotKitOf, shotOverlays, shotRigOf, typeTextOf } from "../src/remotion/stage/phase5";
import { playScene } from "../src/remotion/stage/play";
import type { Shot, Staging } from "../src/remotion/stage/types";
import { clockIn, kit5Budget, shotKit5, townsIn, isDayInLife, formatCameraLines, type Kit5In, type Kit5Out } from "../src/lib/studio/kit5";
import { formatFor } from "../src/lib/formats";
import { musicFor, planReelSound } from "../src/lib/sound/plan";
import { needsScreenKit } from "../src/lib/studio/screens";
import { readFeedPlan } from "../src/remotion/feed/contract";
import { femaleByName } from "../src/remotion/screen/kitsPhone";

const HERE = dirname(fileURLToPath(import.meta.url));
let pass = 0;
const fails: string[] = [];
const check = (name: string, ok: boolean | undefined, info?: unknown) => { if (ok) pass++; else fails.push(`${name}${info !== undefined ? `: ${JSON.stringify(info).slice(0, 200)}` : ""}`); };
const noThrow = (name: string, f: () => unknown) => { try { f(); pass++; } catch (e) { fails.push(`${name} threw: ${e instanceof Error ? e.message : e}`); } };

// ── reels with none of it ──
const FIX = join(HERE, "fixtures", "showcase");
const fixtures: SceneTimeline[] = readdirSync(FIX).filter((f) => f.endsWith(".timeline.json")).sort().map((f) => SceneTimelineSchema.parse(JSON.parse(readFileSync(join(FIX, f), "utf8"))));
for (const [n, t] of fixtures.entries()) {
  const st = t.staging as Staging | undefined;
  const shots = st?.shots ?? [];
  check(`fixture ${n}: no screen kit, rig, overlay or type`, shots.every((s) => !shotKitOf(s) && !shotRigOf(s) && shotOverlays(s).every((o) => o.id === "dress") /* (the season's dressing is the studio's own) */ && !typeTextOf(s, t.scenes[0])), shots.map((s) => Object.keys(s)));
  check(`fixture ${n}: nothing carried`, shots.every((_, i) => !Object.keys(carryInto(st, i)).length));
  check(`fixture ${n}: no feed plan`, shots.every((s) => readFeedPlan(s).plan === null));
  if (shots.length) {
    const pl = playScene(t, t.scenes[0], 0, 10, 90, 0);
    check(`fixture ${n}: dance without a routine hands the same actors back`, danceActors(pl.actors, undefined, 1) === pl.actors);
  }
}

// ── readers: lenient, never throw ──
for (const junk of [null, undefined, 5, "x", [], { screenKit: 3 }, { screenKit: { kit: "nope" } }, { rig: "zzz" }, { rig: { pov: 7 } }, { cam: "bad" }, { overlay: [{ kind: "map" }, null, 4] }])
  noThrow(`junk ${JSON.stringify(junk)}`, () => { shotKitOf(junk); shotRigOf(junk); shotOverlays(junk as unknown as Shot); typeTextOf(junk as unknown as Shot, undefined); });
check("a kit with events is read", !!shotKitOf({ screenKit: { kit: { kit: "chat", events: [{ t: 0.5, kind: "receive", who: "ammu", text: "কোথায়?" }] }, presentation: "hand", from: 0, to: 1 } }));
check("an empty kit is no kit", shotKitOf({ screenKit: { kit: { kit: "chat" } } }) === null);
check("a cam key's CCTV pov is a POV", shotRigOf({ cam: [{ t: 0, size: "wide", pov: "CCTV" }] })?.pov === "cctv");
check("a screen POV is left to the kit", shotRigOf({ rig: { pov: "phone_in_hand" } }) === null);
check("a drone is a camera body", shotRigOf({ rig: { mount: "drone" } })?.mount === "drone");
check("a free mount is not a body", shotRigOf({ cam: [{ t: 0, size: "wide", mount: { to: "free", preset: "free" } }] }) === null);
check("a first-person shot has no rig", shotRigOf({ rig: "selfie", fp: { pov: "fp" } }) === null);

// ── kit5: from the script's words ──
const base = (over: Partial<Kit5In>): Kit5In => ({ index: 1, words: "", said: "", present: ["rafi", "tia"], speaker: null, cast: new Set(["rafi", "tia", "ma"]), names: new Map([["rafi", "রাফি"], ["tia", "টিয়া"]]), minors: new Set(), format: "story", lang: "bn", shotCount: 6, dayInLife: false, budget: kit5Budget(), ...over });
check("towns are found in Bangla and English, in order", JSON.stringify(townsIn("ঢাকা থেকে লঞ্চে বরিশাল")) === JSON.stringify(["dhaka", "barishal"]) && townsIn("from Sylhet to Chittagong")[1] === "chattogram");
const map = shotKit5(base({ words: "Rafi travels from Dhaka to Barishal by launch" }));
check("a journey between towns is a map with the route", (map.v2.overlay as { data?: string }[] | undefined)?.[0]?.data === "bd:dhaka>barishal@launch", map.v2);
const dance = shotKit5(base({ words: "Rafi and Tia dance together" }));
check("people dancing are a routine of the front row", JSON.stringify((dance.v2.routine as { performers?: string[] } | undefined)?.performers) === JSON.stringify(["rafi", "tia"]), dance.v2);
const split = shotKit5(base({ words: "the same street in 1995 and 2026" }));
check("two years are split panels with a merge", (split.v2.panels as { items?: unknown[] } | undefined)?.items?.length === 2, split.v2);
check("a wall of CCTV monitors is a grid", !!shotKit5(base({ words: "In the security room a wall of CCTV monitors" })).post.cctv);
check("CCTV footage alone is a POV", (shotKit5(base({ words: "CCTV footage shows the thief" })).post.rig as { pov?: string } | undefined)?.pov === "cctv");
check("a vlog is a selfie POV", (shotKit5(base({ words: "Tia films a vlog" })).post.rig as { pov?: string } | undefined)?.pov === "selfie");
check("a drone shot is a drone body", (shotKit5(base({ words: "a drone shot over the village" })).post.rig as { mount?: string } | undefined)?.mount === "drone");
const tv = shotKit5(base({ index: 3, words: "On the TV the news plays" }));
check("a TV in the scene plays the scene before", (tv.post.feed as { scene?: number; view?: string } | undefined)?.scene === 3 && (tv.post.feed as { view?: string }).view === "tv", tv.post);
check("a talk show is a show", (shotKit5(base({ words: "Tia is a guest on a talk show" })).post.show as { format?: string } | undefined)?.format === "talk");
check("a comic page from the line", ((shotKit5(base({ words: "drawn as a comic strip", said: "এক। দুই। তিন।" })).post.comic as { panels?: unknown[] } | undefined)?.panels?.length ?? 0) >= 2);
const views = shotKit5(base({ words: "the video gets 10k views" }));
check("views counted up", (views.v2.overlay as { data?: string }[] | undefined)?.some((o) => o.data === "0>10000"), views.v2);
const eid = shotKit5(base({ words: "everyone celebrates Eid" }));
check("a festival named in words dresses the shot", (eid.v2.overlay as { icon?: string }[] | undefined)?.some((o) => o.icon === "dressing_eid"), eid.v2);
const chart = shotKit5(base({ words: "a chart: 20 percent, 45 percent, 70 percent" }));
check("numbers compared are an illustrative chart", (chart.v2.overlay as { kind?: string; illustrative?: boolean }[] | undefined)?.some((o) => o.kind === "chart" && o.illustrative === true), chart.v2);
const stamp = shotKit5(base({ words: "Rafi drinks tea at 7am", dayInLife: true }));
check("a day in the life stamps each shot's time", (stamp.v2.overlay as { id?: string; text?: string }[] | undefined)?.[0]?.text?.startsWith("সকাল ৭:০০") === true, stamp.v2);
check("a day-in-the-life idea is recognised", isDayInLife("A day in the life of a Dhaka student") && isDayInLife("আমার একদিন"));
const poem = shotKit5(base({ format: "kobita", said: "আমি তোমায় ভালোবাসি" }));
check("a type-led format types every narrated line", (poem.v2.type as { source?: string } | undefined)?.source === "line:s2", poem.v2);
check("a speaker's line in a story gets no type unless asked", !shotKit5(base({ said: "চলো", speaker: "rafi" })).v2.type);
check("plain words ask for nothing", ["v2", "post"].every((k) => !Object.keys(shotKit5(base({ words: "Rafi sits on the bench and smiles", said: "ভালো লাগছে" }))[k as "v2" | "post"]).length));
const b = kit5Budget();
for (let i = 0; i < 6; i++) shotKit5(base({ index: i, words: "the same street in 1995 and 2026", budget: b }));
check("split screens are budgeted per reel", b.panels === 2, b.panels);
noThrow("kit5 junk", () => { shotKit5({} as Kit5In); shotKit5(base({ raw: { overlay: 5, type: [], panels: "x", feed: { scene: "a" }, dance: { who: 3 }, camera_body: 9, comic: [1, 2] } as never })); });
const ai = shotKit5(base({ words: "Tia rides from Sylhet to Dhaka by train", raw: { overlay: [{ id: "m", kind: "map", data: "bd:sylhet>dhaka@train" }, { id: "c", kind: "chart", data: "1,2" }] } }));
check("the Director's map is kept where the script travels; a chart with no numbers is dropped", (ai.v2.overlay as { id?: string }[] | undefined)?.length === 1, ai);

// ── formats, music, screen kits ──
check("a poem idea is kobita", formatFor("একটা কবিতা: বৃষ্টির দিনে মায়ের কথা", { lang: "bn" }).id === "kobita");
check("a recipe idea is recipe", formatFor("How to make cha at home, a quick recipe").id === "recipe");
check("a plain idea is a story", formatFor("Rafi loses his pen at school").id === "story");
check("the camera hears a format's grammar, a story none", formatCameraLines("trailer").includes("Camera:") && formatCameraLines("story") === "");
check("modern moods by exact name", musicFor({ mix: "normal", music: "lofi" }, ["comic"]) === "lofi" && musicFor({ mix: "normal", music: "upbeat_pop" }, []) === "upbeat_pop");
check("an old word keeps its old meaning", musicFor({ mix: "normal", music: "romance" }, []) === "warm" && musicFor({ mix: "normal", music: "epic" }, ["tense"]) === "tense");
const tl = fixtures[0];
if (tl) {
  const st = tl.staging as Staging;
  const planned = planReelSound({ ...tl, staging: { ...st, sound: { mix: "normal", music: "hype" } } } as SceneTimeline);
  check("the sound plan plays a modern mood on its own form", planned.mix.music?.ref.mood === "hype" && (planned.mix.music?.form.bars ?? 0) > 0, planned.mix.music?.ref);
  // post-validator fields survive a stored staging's re-check
  const shots = st.shots.map((s, i) => (i === 0 ? { ...s, rig: { pov: "cctv" }, feed: { view: "tv", set: 0 }, screenKit: { kit: { kit: "chat", events: [{ t: 0.4, kind: "send", text: "হ্যালো" }] } }, overlay: [{ id: "m", kind: "map", layer: "overlay", data: "bd:dhaka>khulna@bus" }] } : s));
  const clean = cleanStaging({ ...st, shots } as Staging, tl.characters).staging;
  const s0 = clean.shots[0] as Shot & Record<string, unknown>;
  check("rig, feed, screenKit and overlay survive cleanStaging", !!s0.rig && !!s0.feed && !!s0.screenKit && Array.isArray(s0.overlay) && s0.overlay.length === 1, Object.keys(s0));
  check("the carried overlay plan reads a staged reel", (() => { try { carryInto(clean, 1); return true; } catch { return false; } })());
}
// ── integrator round 1: what the first real reels showed ──
const fest = shotKit5(base({ words: "মা কাল পিঠা পাঠাবেন", said: "কাল তোর জন্য পিঠা পাঠাচ্ছি" }));
check("pitha sent from home is not the winter pitha festival", !((fest.v2.overlay as { icon?: string }[] | undefined) ?? []).some((o) => /^dressing_/.test(o.icon ?? "")), fest.v2.overlay);
const fest2 = shotKit5(base({ words: "পৌষ সংক্রান্তির পিঠা উৎসব", raw: { overlay: [{ kind: "icon", icon: "dressing_winter_pitha" }] } }));
check("a named pitha festival keeps its dressing", ((fest2.v2.overlay as { icon?: string }[] | undefined) ?? []).some((o) => o.icon === "dressing_winter_pitha"), fest2.v2.overlay);
const fest3 = shotKit5(base({ words: "ছেলে মাকে মেসেজ পাঠায়", said: "পিঠা খাব", raw: { overlay: [{ kind: "icon", icon: "dressing_winter_pitha" }] } }));
check("the Director's festival dressing the script does not name is left out", !fest3.v2.overlay, fest3.v2.overlay);
const places = shotKit5(base({ index: 3, sets: [0, 1, 0, 0, 1, 0], words: "hostel and village side by side", raw: { panels: { layout: "split_v", items: [{ era: "hostel" }, { era: "village" }] } } }));
const pItems = ((places.v2.panels as { items?: { set?: number }[] } | undefined)?.items ?? []);
check("two places at once show two different sets", pItems.length === 2 && pItems[0].set === 0 && pItems[1].set === 1, places.v2.panels);
const years2 = shotKit5(base({ index: 3, sets: [0, 1, 0, 0], words: "the street then and now", raw: { panels: { items: [{ year: 1995 }, { year: 2026 }] } } }));
check("a then-and-now of years keeps one place", ((years2.v2.panels as { items?: { set?: number }[] } | undefined)?.items ?? []).every((it) => it.set === undefined), years2.v2.panels);
const newsDup = shotKit5(base({ index: 0, format: "news_report", words: "সংবাদ স্টুডিওতে খবর পড়েন", said: "বঙ্গোপসাগরে ঘূর্ণিঝড়।", raw: { show: { format: "news", headline: "বঙ্গোপসাগরে ঘূর্ণিঝড়" }, overlay: [{ id: "t", kind: "caption", text: "বঙ্গোপসাগরে ঘূর্ণিঝড়।" }] } }));
check("a caption repeating the news headline is left out", !!newsDup.post.show && !((newsDup.v2.overlay as { kind?: string }[] | undefined) ?? []).some((o) => o.kind === "caption"), newsDup.v2.overlay);
check("a video call's kinship name picks the portrait", femaleByName("মা") === true && femaleByName("আম্মু") === true && femaleByName("মামা") === false && femaleByName("রাফি") === undefined && femaleByName("Mom") === true);
check("Bangla hour words are clocks", clockIn("মিম উঠল ছয়টায়") === "06:00" && clockIn("রাত দুটো বাজে") === "02:00" && clockIn("সকাল ৬:১৫: দাঁত ব্রাশ") === "06:15" && clockIn("বিকেল চারটায়") === "16:00");
check("a count is not a clock", !clockIn("একটা বিড়াল এল") && !clockIn("দুটো রসগোল্লা খেল") && !clockIn("সাতটা বই"));
check("a morning routine in Bangla or hyphenated English is a day in the life", isDayInLife("মিমের এক সকালের রুটিন") && isDayInLife("A day-in-the-life montage"));
check("a girl named মিম is not a meme, pitha in passing is not a recipe", formatFor("বিশ্ববিদ্যালয়ের ছাত্রী মিম-এর একটি সকাল").id === "story" && formatFor("মা লেখেন: কাল তোর জন্য পিঠা পাঠাচ্ছি").id === "story");
{
  const bud = kit5Budget();
  const stamp = (o: Kit5Out) => String(((o.v2.overlay as { id?: string; text?: string }[] | undefined) ?? []).find((x) => x.id === "stamp")?.text ?? "");
  const a = stamp(shotKit5(base({ index: 0, dayInLife: true, budget: bud, words: "ক্লাসে প্রথম বেঞ্চে বসে", said: "নয়টায় ক্লাস শুরু" })));
  const c = stamp(shotKit5(base({ index: 1, dayInLife: true, budget: bud, words: "she drinks tea", said: "চা খেল" })));
  check("a day in the life's clock only moves forward when the words name no hour", /৯:০০/.test(a) && /৯:২০/.test(c), [a, c]);
  check("an hour on the clock counts", clockIn("ঘড়িতে তখনও ছয়টা") === "06:00" && clockIn("সাতটা বাজে") === "07:00");
}
check("kinetic-type wording is not a chat app", !needsScreenKit("text pops on screen in big letters") && needsScreenKit('Ma texts "কোথায় তুমি?"'));

if (fails.length) { console.log(`check:phase5 FAILED (${fails.length} of ${pass + fails.length}):`); for (const f of fails) console.log(`  - ${f}`); process.exit(1); }
console.log(`check:phase5: ${pass} passed`);
process.exit(0);
