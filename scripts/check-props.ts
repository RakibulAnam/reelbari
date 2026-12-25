/**
 * Checks the prop system (src/remotion/prop, MASTER item 27) without a browser:
 *  - the catalogue: ~160+ P0 props, unique ids, every builder exists, every grip key is one the hand system knows;
 *  - every prop builds in every 2D style for many seeds, deterministically, with finite marks and its sockets;
 *  - seeds vary a prop (signatures differ), states change it, era swaps hold (phone → landline in 1971);
 *  - words in English and Bangla find the right prop; religious objects only when named; junk never throws;
 *  - every prop draws to SVG in the three pens; the Thing conversion parses; the kit records pass their CI rules.
 *   npm run check:props   (or: npx tsx scripts/check-props.ts)
 */
import { THING } from "../src/remotion/stage/styles/doodle/pen";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PROP_GRIPS, gripFor } from "../src/remotion/character/hands";
import { propKit, propRecords } from "../src/remotion/kit/props";
import { recordProblems } from "../src/remotion/kit";
import { BUILDERS, ERA_GROUPS, PROPS, PropDraw, matchProp, planToThing, propFor, propSocket, readState, type PropPlan } from "../src/remotion/prop";
import { libraryProp, libraryThing } from "../src/lib/studio/things";
import { ThingSchema } from "../src/remotion/schema";

let failed = 0;
const ok = (cond: unknown, what: string) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}`); if (!cond) failed++; };
const noThrow = (what: string, fn: () => unknown) => { try { fn(); ok(true, what); } catch (e) { ok(false, `${what} (threw ${(e as Error).message})`); } };
const STYLES = ["plain", "lightShadow", "notebookDoodle"];

// ───────────── 1. the catalogue ─────────────
ok(PROPS.length >= 160, `at least 160 P0 props (${PROPS.length})`);
ok(new Set(PROPS.map((p) => p.id)).size === PROPS.length, "prop ids are unique");
const noBuilder = PROPS.filter((p) => !BUILDERS[p.kind]).map((p) => p.id);
ok(!noBuilder.length, `every prop has a builder${noBuilder.length ? `; missing ${noBuilder.join(", ")}` : ""}`);
const badGrip = PROPS.filter((p) => p.hold && !PROP_GRIPS[p.hold]).map((p) => `${p.id}:${p.hold}`);
ok(!badGrip.length, `every grip key is one the hand system knows${badGrip.length ? `; ${badGrip.join(", ")}` : ""}`);
const badSwap = PROPS.filter((p) => p.swap && !PROPS.some((q) => q.id === p.swap)).map((p) => p.id);
ok(!badSwap.length, `every era swap names a real prop${badSwap.length ? `; ${badSwap.join(", ")}` : ""}`);
ok(Object.values(ERA_GROUPS).every((l) => l.every((id) => PROPS.some((p) => p.id === id))), "every era group lists real props");
const fams = new Set(PROPS.map((p) => p.family));
ok(["vessel", "food", "furniture", "instrument", "tool", "vehicle", "electronics", "light", "paper", "container", "weapon_comic", "toy", "nature", "religious", "medical", "cloth", "wearable"].every((f) => fams.has(f as never)), `all families present (${fams.size})`);
ok(PROPS.every((p) => p.name.bn && /[ঀ-৿]/.test(p.name.bn)), "every prop has a Bangla name");
const bangla = ["cha_cup", "kettle", "tiffin", "hari", "kolshi", "rickshaw", "umbrella", "hand_fan", "harmonium", "ektara", "dhol", "book", "slate", "hurricane", "mosquito_net", "khat", "almirah", "tin_trunk", "smartphone", "cng", "oar", "fishing_net"];
ok(bangla.every((id) => PROPS.some((p) => p.id === id)), "the Bangla-first list is all there");
ok(!PROPS.some((p) => /hookah|cigar|gun\b|pistol(?!.*water)/i.test(`${p.id} ${p.name.en}`) && p.id !== "water_gun"), "no smoking things or real guns");

// ───────────── 2. every prop builds, in every style, for many seeds ─────────────
const finite = (pl: PropPlan) => Number.isFinite(pl.w) && Number.isFinite(pl.h) && pl.w > 0 && pl.h > 0 && pl.prims.every((m) => typeof m.d === "string" && !/NaN|Infinity/.test(m.d)) && Object.values(pl.sockets).every((s) => Number.isFinite(s.x) && Number.isFinite(s.y));
const broken: string[] = [], noted: string[] = [];
for (const p of PROPS) for (const seed of [0, 1, 7, 42, 999]) for (const style of STYLES) {
  try { const pl = propFor(p.id, { seed, style }); if (!finite(pl) || pl.id !== p.id || pl.prims.length < 1) broken.push(`${p.id}#${seed}`); if (pl.notes.length && seed === 0 && style === "plain") noted.push(`${p.id}: ${pl.notes[0]}`); }
  catch (e) { broken.push(`${p.id}#${seed} threw ${(e as Error).message}`); }
}
ok(!broken.length, `every prop builds with finite marks in 3 styles × 5 seeds${broken.length ? `; ${broken.slice(0, 6).join(" | ")}` : ""}`);
ok(!noted.length, `no notes on a plain build${noted.length ? `; ${noted.slice(0, 3).join(" | ")}` : ""}`);
const held = PROPS.filter((p) => p.hold);
ok(held.every((p) => propFor(p.id).sockets.grip), `every hand-held prop has a grip socket (${held.length})`);
ok(PROPS.filter((p) => p.family === "furniture" && ["chair", "seat", "bed"].some((t) => p.tags.includes(t))).every((p) => propFor(p.id).sockets.seat || propFor(p.id).sockets.lie), "seats and beds have a sit or lie socket");
ok(["rickshaw", "cng", "bicycle", "dingi", "car"].every((id) => propFor(id).sockets.ride), "vehicles have a ride spot");
ok(["kettle", "teapot", "jug", "bodna"].every((id) => propFor(id).sockets.spout) && ["cha_cup", "bucket", "hari"].every((id) => propFor(id).sockets.inside), "pourers have a spout, containers an inside");
ok(["smartphone", "tv", "laptop"].every((id) => propFor(id).sockets.screen), "screens have a screen socket");
ok(gripFor(propFor("kettle").hold).socket === "hand.r" && gripFor(propFor("kolshi").hold).socket === "hip" && gripFor(propFor("basket").hold).socket === "head-carry", "a plan's grip key gives the hand system's grip (kettle in hand, kolshi on hip, basket on head)");
const sk = propSocket(propFor("kettle"), "spout", { x: 100, y: 200, scale: 2, flip: true });
ok(!!sk && sk.x < 100, "propSocket places a socket on the stage, flipped");

// ───────────── 3. determinism and variation ─────────────
ok(JSON.stringify(propFor("kolshi", { seed: 5 })) === JSON.stringify(propFor("kolshi", { seed: 5 })), "the same arguments give the same plan");
const varied = PROPS.filter((p) => new Set([1, 2, 3, 4, 5, 6, 7, 8].map((s) => propFor(p.id, { seed: s }).signature)).size >= 3).length;
ok(varied / PROPS.length >= 0.85, `seeds vary props: ${varied}/${PROPS.length} show 3+ looks in 8 seeds`);
ok(new Set([1, 2, 3, 4, 5, 6].map((s) => propFor("cha_cup", { seed: s }).signature)).size >= 5, "six reels, at least five different tea cups");
ok(propFor("umbrella", { tint: "#d8383a" }).params.c === "#d8383a" && propFor("a red umbrella").params.c === "#d8383a", "a tint (asked or said) paints the main colour");
ok(propFor("মাটির কলসি").params.mat === "clay" && propFor("brass kolshi").params.mat === "brass", "material words fix the material");

// ───────────── 4. states ─────────────
const sig = (w: string, s?: string) => propFor(w, { seed: 3, state: s }).signature;
ok(["open", "broken", "burning", "wet", "dirty", "old", "new"].every((s) => sig("tin_trunk", s) !== sig("tin_trunk")), "trunk: open, broken, burning, wet, dirty, old and new each change it");
ok(propFor("umbrella", { state: "closed" }).w < propFor("umbrella", { state: "open" }).w, "a closed umbrella is narrow");
ok(propFor("hurricane", { state: "unlit" }).prims.every((p) => p.role !== "flame") && propFor("hurricane").prims.some((p) => p.role === "flame"), "a lamp is lit by default and unlit on request");
ok(propFor("cake").prims.every((p) => p.role !== "flame") && propFor("cake", { state: "lit" }).prims.some((p) => p.role === "flame"), "candles on a cake light only when asked");
ok(propFor("cha_cup", { state: "spilled" }).tilt === 90 && propFor("cha_cup", { state: "spilled" }).under.length >= 2, "spilled lies on its side with a puddle");
ok(propFor("glass", { state: "broken" }).tilt !== 0, "broken leans");
ok(propFor("cha_cup", { state: "steaming" }).prims.some((p) => p.role === "steam"), "steaming rises from the cup");
ok(propFor("ceiling_fan", { state: "on" }).prims.some((p) => p.fx?.k === "spin") && !propFor("ceiling_fan").prims.some((p) => p.fx?.k === "spin"), "a fan spins only when on");
ok(propFor("ভাঙা কাপ").state.broken === true && propFor("খোলা বই").state.open === 1 && propFor("জ্বলন্ত মোমবাতি").state.lit === true && propFor("জ্বলন্ত খাতা").state.burning === true, "Bangla state words");
ok(propFor("cup on the table").state.on === undefined && readState("on").on === true, "a bare 'on' counts only in a state list");
ok(propFor("plastic_chair", { state: "steaming" }).notes.some((n) => n.includes("does not apply")), "a state a prop cannot show becomes a note");
ok(readState({ open: "0.5", wet: "yes", junk: 3 }).open === 0.5 && readState({ wet: "yes" }).wet === true && readState(42).open === undefined, "state objects are read leniently");

// ───────────── 5. eras ─────────────
ok(propFor("mobile phone", { era: "war71" }).id === "landline" && propFor("mobile phone", { era: "war71" }).asked === "smartphone", "a mobile phone in 1971 is a landline, and says what was asked");
ok(propFor("phone", { era: 2003 }).id === "keypad_phone" && propFor("phone", { era: "now" }).id === "smartphone" && propFor("phone").id === "smartphone", "phone by era: keypad in 2003, smartphone now and by default");
ok(propFor("light", { era: 1905 }).id === "hurricane" && propFor("light", { era: 2020 }).id === "bulb", "light: a hurricane lantern before bulbs");
ok(propFor("ceiling fan", { era: 1900 }).id === "hand_fan" && propFor("laptop", { era: "pak" }).id === "typewriter" && propFor("tv", { era: 1905 }).id === "newspaper", "fan, laptop and tv swap back in time");
ok(propFor("tv", { era: 1995 }).prims.length !== propFor("tv", { era: 2024 }).prims.length, "a 1995 TV is drawn differently from a 2024 one");
ok(propFor("iron", { era: 1940 }).prims.some((p) => p.glow) && [1, 2, 3, 4, 5, 6, 7, 8].filter((sd) => !propFor("iron", { era: 2020, seed: sd }).prims.some((p) => p.glow)).length >= 5, "an iron before 1965 is a coal iron");
ok(propFor("kolshi", { era: "ancient" }).id === "kolshi", "timeless props stay in any era");

// ───────────── 6. words ─────────────
const W: [string, string][] = [["চায়ের কাপ", "cha_cup"], ["কেতলি", "kettle"], ["kolshi", "kolshi"], ["হাঁড়ি", "hari"], ["tiffin box", "tiffin"], ["রিকশা", "rickshaw"], ["ছাতা", "umbrella"], ["হাতপাখা", "hand_fan"], ["হারমোনিয়াম", "harmonium"], ["একতারা", "ektara"], ["ঢোল", "dhol"], ["স্লেট", "slate"], ["হারিকেন", "hurricane"], ["মশারি", "mosquito_net"], ["charpai", "khat"], ["আলমারি", "almirah"], ["ট্রাঙ্ক", "tin_trunk"], ["সিএনজি", "cng"], ["বৈঠা", "oar"], ["জাল", "fishing_net"], ["a cup of tea", "cha_cup"], ["tea glass", "tea_glass"], ["fish curry", "fish_curry"], ["দুধ চা", "cha_cup"], ["an old red umbrella", "umbrella"], ["exam paper", "exam_paper"]];
const miss = W.filter(([w, id]) => propFor(w).id !== id).map(([w, id]) => `${w}→${propFor(w).id} (want ${id})`);
ok(!miss.length, `words find their props (${W.length})${miss.length ? `; ${miss.join(" | ")}` : ""}`);
ok(propFor("spaceship").matched === "fallback" && propFor("spaceship").notes.length > 0, "an unknown word gives a parcel with a note");
ok(["raft", "small wooden boat", "paper boat", "জাহাজের", "কাগজের নৌকা"].every((w) => matchProp(w).id === "dingi") && ["NFC", "NFD"].every((f) => matchProp("উড়োজাহাজ".normalize(f)).id === null), "boats of every name are boats, an aeroplane is none");
ok(matchProp("স্কুলব্যাগ").id !== null && matchProp("দেয়ালঘড়ি").id === "wall_clock", "a word inside a joined Bangla word is found");
ok(matchProp("prayer").id !== "jainamaz" && propFor("jainamaz").id === "jainamaz" && propFor("tasbih").id === "tasbih", "religious objects are drawn when named");
ok(propFor("retro3d test", { style: "retro3d" }).notes.some((n) => n.includes("3D style")), "a 3D style is told it builds the prop itself");
for (const junk of [null, undefined, 42, {}, [], "", "   ", "💥💥", "a".repeat(5000)]) noThrow(`junk words ${JSON.stringify(junk)?.slice(0, 20)}`, () => propFor(junk as never, { seed: NaN, style: 7 as never, era: { year: "x" } as never, state: { open: {} } as never, tint: "red" }));

// ───────────── 7. drawing ─────────────
const svgBad: string[] = [];
for (const p of PROPS) for (const style of STYLES) {
  try {
    const html = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PropDraw, { plan: propFor(p.id, { seed: 4, style, state: p.states.includes("burning") ? "burning" : undefined }), frame: 30, uid: "t" })));
    if (html.length < 60 || /NaN/.test(html)) svgBad.push(`${p.id}/${style}`);
  } catch (e) { svgBad.push(`${p.id}/${style} threw ${(e as Error).message}`); }
}
ok(!svgBad.length, `every prop draws in the three pens${svgBad.length ? `; ${svgBad.slice(0, 5).join(" | ")}` : ""}`);
const doodle = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PropDraw, { plan: propFor("kolshi", { style: "notebookDoodle" }), uid: "d" })));
ok(doodle.includes(THING) && doodle.includes("<pattern"), "Notebook Doodle draws in its ballpoint, with its hatch patterns");
const stick = renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PropDraw, { plan: propFor("kolshi", { style: "lightShadow" }), uid: "s" })));
ok(!/#b5552e|#c0683a|#a84a2a|#c87a4a/.test(stick), "Light and Shadow redraws colours as its own");
ok(renderToStaticMarkup(React.createElement("svg", {}, React.createElement(PropDraw, { plan: null as never }))) === "<svg></svg>", "a missing plan draws nothing");

// ───────────── 8. the studio Thing and the kit records ─────────────
const thingBad = PROPS.filter((p) => { const t = planToThing(propFor(p.id, { seed: 2 })); return !ThingSchema.safeParse(t).success || t.parts.length < 1 || t.parts.length > 32; }).map((p) => p.id);
// (planToThing puts its numbers in range by itself, so that a page needs no reader of schemas: the reader must find nothing left to change)
const bare = (o: unknown): string => JSON.stringify(o, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
const thingOff = PROPS.flatMap((p) => [{}, { open: 1, lit: true, fill: 0.5 }, { broken: true, wet: true, dirty: true }].flatMap((state) => [undefined, 0.01, 9].flatMap((height) => { const t = planToThing(propFor(p.id, { seed: 7, state: state as never, tint: "#AA3311", text: "\u099a\u09be 10" }), undefined, { height }), z = ThingSchema.safeParse(t); return z.success && bare(z.data) === bare(t) ? [] : [p.id]; })));
ok(!thingOff.length, `planToThing leaves nothing for ThingSchema to change${thingOff.length ? `: ${[...new Set(thingOff)].slice(0, 5)}` : ""}`);
ok(!thingBad.length, `every prop becomes a valid studio Thing${thingBad.length ? `; ${thingBad.slice(0, 8).join(", ")}` : ""}`);
ok(libraryProp({ id: "x", what: "a red umbrella" }, true) !== null && libraryProp({ id: "x", what: "an umbrella-shaped ghost that sings" }, true) === null, "the studio uses the library only for exact names");
ok(libraryThing({ id: "kettle1", what: "kettle", parts: [], height: 1, motion: "still", seeThrough: 0, glow: null, voice: "" } as never)?.parts.length! >= 3, "the studio turns a kettle into library parts");
const notes: string[] = [];
const recs = propRecords(notes);
ok(!notes.length && recs.length === PROPS.length, `kit records read cleanly (${recs.length})`);
const probs = propKit().problems();
const real = probs.filter((p) => !p.includes("missing styles clay, retro3d"));
ok(!real.length, `kit records pass CI except the known 3D gap${real.length ? `; ${real.slice(0, 3).join(" | ")}` : ""}`);
console.log(`     known gap: ${probs.length} P0 props have no 3D builder yet`);
ok(propKit().query({ kind: "vehicle" }).length >= 8 && propKit().query({ text: "kettle" })[0]?.ref === "kettle", "propKit answers kind and word queries");
ok(propKit().query({ kind: "prop", era: "war71", text: "phone" }).every((r) => r.ref !== "smartphone"), "propKit's era filter keeps smartphones out of 1971");
ok(recs.every((r) => !recordProblems(r).some((p) => p.includes("licence"))), "every record carries our own licence");

console.log(failed ? `\n${failed} prop check(s) FAILED` : `\nAll prop checks passed (${PROPS.length} props)`);
process.exit(failed ? 1 : 0);
