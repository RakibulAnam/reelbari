/**
 * Checks overlays and maps (MASTER item 32, A11) without a browser:
 *  - lenient readers (rich specs and contract items) never throw and repair what they can;
 *  - the map data: the Bangladesh outline holds its towns and not its neighbours', routes parse, views fit;
 *  - chart geometry: nice axes, bars in their box, pie shares, candles that contain their bodies, sockets on the line;
 *  - rule 33 (pushes move only to script values), rule 43 (no tickers, a "not advice" pill on candlesticks),
 *    rule 44 (the flag only in factual dressings), rule 11 (commemorations refuse a comic shot);
 *  - HUD curves (`ui.<id>`), handoffs (before, flying, a 12-frame cross-fade, after) and the carry across a cut;
 *  - every view renders in every 2D style at many moments with no NaN in the markup (react-dom/server).
 *   npm run check:overlays
 */
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BD_OUTLINE, BD_PLACES, CALENDAR_IDS, CARRY_FRAMES, WORLD_PLACES, along, barGeom, calendarFor, candleGeom, carryBox, chartSocket, dressingRefused,
  endState, findPlace, fitView, fromItem, handoffAt, hudValue, lerpView, lineGeom, niceRange, OverlayGroup, overlaySocket, pieGeom, planCarry, project,
  pushedSeries, readCandles, readOverlaySpec, readOverlaySpecs, readRoute, readSeries, resolveAnchor, safeChartTitle, specBox, specsFromShot, stampTime,
  StageOverlayGroup, type ChartSpec, type HudSpec, type LonLat, type OverlaySpec,
} from "../src/remotion/overlay";
import type { OverlayItem, ShotEvent } from "../src/remotion/stage/types";

let failed = 0;
const ok = (cond: unknown, what: string, info?: unknown) => { console.log(`${cond ? "ok  " : "FAIL"} ${what}${!cond && info !== undefined ? ` ${JSON.stringify(info).slice(0, 300)}` : ""}`); if (!cond) failed++; };
const noThrow = (f: () => unknown) => { try { f(); return true; } catch (e) { console.log("   threw:", (e as Error).message); return false; } };
const JUNK: unknown[] = [null, undefined, 0, -1, NaN, Infinity, "", "x", "🙂", [], {}, [[[]]], { kind: 5 }, { kind: "map", data: 7 }, { kind: "chart", series: "a=b;;=" }, { kind: "hud", value: "lots" }, { kind: "callout", target: { x: "a" } }, { kind: "dressing", dressing: "christmas" }, { kind: "icon" }, { kind: "chart", chart: "candlestick", candles: [[1], { o: "x" }, null] }, { kind: "map", route: { from: 3 } }, { kind: "flow", from: null }, { t0: 5, t1: -2, kind: "counter", to: "1e400" }];

// ═════════════ readers ═════════════
{
  ok(JUNK.every((j) => noThrow(() => readOverlaySpec(j))), "junk overlay specs never throw");
  ok(noThrow(() => readOverlaySpecs(JUNK)) && noThrow(() => readOverlaySpecs("nope")), "a junk list never throws");
  ok(readOverlaySpec({ kind: "teleporter" }) === null && readOverlaySpec(null) === null, "unknown kinds are nothing");
  const big = readOverlaySpecs(Array.from({ length: 12 }, (_, i) => ({ kind: "label", id: `l${i}`, text: "x" })));
  ok(big.length === 6, "at most six overlays per shot (the contract's budget)", big.length);
  const c = readOverlaySpec({ kind: "counter", t: 0.9, d: 0.5, to: 10 });
  ok(c && c.t0 === 0.9 && c.t1 === 1, "a window running past the shot is cut at its end", c);
  ok(readSeries("ধান=42;পাট=18").length === 2 && readSeries([3, "4", { label: "x", value: 5 }, "z"]).length === 3, "series read inline and as lists");
  const cs = readCandles("10/9/11/12, 5/6/4/3");
  ok(cs.length === 2 && cs.every((k) => k.h >= Math.max(k.o, k.c) && k.l <= Math.min(k.o, k.c)), "candles are repaired to contain open and close", cs);
  const r = readRoute("bd:dhaka>chandpur>barishal@launch");
  ok(r?.region === "bd" && r.route?.from === "dhaka" && r.route.via[0] === "chandpur" && r.route.mode === "launch", "an inline route parses", r);
  ok(readRoute("dhaka>london")?.region === "world" && readRoute("dhaka>london")?.route?.mode === "plane", "a route abroad is a world map by plane", readRoute("dhaka>london"));
  ok(readRoute("world:dhaka>dubai@ferry")?.route?.mode === "launch", "mode words are read loosely");
}

// ═════════════ contract items → specs ═════════════
{
  const items: OverlayItem[] = [
    { id: "price", kind: "chart", layer: "stage", chart: "line", data: "script:price", anchor: "wall_back", illustrative: false, sockets: ["line@0.6"] },
    { id: "map1", kind: "map", layer: "overlay", data: "bd:dhaka>coxs_bazar@bus" },
    { id: "cloud1", kind: "icon", layer: "overlay", icon: "rain_cloud", on: "map1", along: "r1" },
    { id: "hp", kind: "icon", layer: "overlay", icon: "health", data: "max=200" },
    { id: "km", kind: "icon", layer: "overlay", icon: "counter", data: "0>390" },
    { id: "eid", kind: "icon", layer: "overlay", icon: "eid" },
    { id: "who", kind: "callout", layer: "overlay", on: "rina", text: "রিনা" },
    { id: "xr", kind: "xray", layer: "overlay" },
  ];
  const specs = specsFromShot(items, { series: { price: [10, 12, 9, 14] }, sources: { price: "স্ক্রিপ্টের তথ্য" } });
  const ch = specs.find((s) => s.id === "price") as ChartSpec | undefined;
  ok(ch?.kind === "chart" && ch.series.length === 4 && ch.source === "স্ক্রিপ্টের তথ্য" && ch.layer === "stage", "a chart's script data and source are looked up", ch);
  const map = specs.find((s) => s.id === "map1");
  ok(map?.kind === "map" && map.riders.some((rd) => rd.id === "cloud1") && !specs.some((s) => s.id === "cloud1"), "an icon on a map rides its route", map);
  const hp = specs.find((s) => s.id === "hp");
  ok(hp?.kind === "hud" && hp.max === 200, "an icon named health is a HUD", hp);
  const km = specs.find((s) => s.id === "km");
  ok(km?.kind === "counter" && km.from === 0 && km.to === 390, "a counter icon reads from>to", km);
  ok(specs.find((s) => s.id === "eid")?.kind === "dressing", "a calendar icon is a dressing");
  ok(!specs.some((s) => s.id === "xr"), "kinds drawn elsewhere (xray) are left to their own files");
  ok(noThrow(() => specsFromShot([null, 5, { kind: "chart" }] as unknown as OverlayItem[])) && specsFromShot(undefined).length === 0, "junk contract items never throw");
  const sock = overlaySocket(specs, "price.line@0.6");
  const box = specBox(ch!);
  ok(!!sock && sock.x > box.x && sock.x < box.x + box.w && sock.y > box.y && sock.y < box.y + box.h, "a stage chart's socket lies inside its box on the wall", { sock, box });
  ok(overlaySocket(specs, "ghost.line@0.5") === null, "a socket on a chart not in the shot is null");
}

// ═════════════ maps ═════════════
{
  const inside = (p: LonLat, poly: LonLat[]) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const mainland = BD_PLACES.filter((p) => !["saint_martin", "bhola", "teknaf", "kuakata", "sundarbans", "mongla", "patuakhali", "coxs_bazar"].includes(p.id));
  const out = mainland.filter((p) => !inside(p.at, BD_OUTLINE));
  ok(out.length === 0, "inland towns fall inside the coarse Bangladesh outline", out.map((p) => p.id));
  ok(!inside(findPlace("kolkata", "world")!.at, BD_OUTLINE) && !inside([92.5, 26.2], BD_OUTLINE), "Kolkata and Assam fall outside it");
  ok(BD_OUTLINE.every(([x, y]) => x > 88 && x < 92.8 && y > 20.5 && y < 26.7), "the outline stays in Bangladesh's box");
  ok(findPlace("ঢাকা")?.id === "dhaka" && findPlace("Cox's Bazar")?.id === "coxs_bazar" && findPlace("chittagong")?.id === "chattogram" && findPlace("KL", "world")?.id === "kuala_lumpur", "places by Bangla name, English name and alias");
  ok(findPlace("atlantis") === undefined && findPlace(7) === undefined, "unknown places are nothing");
  ok([...BD_PLACES, ...WORLD_PLACES].every((p) => p.bn && p.en && Number.isFinite(p.at[0]) && Number.isFinite(p.at[1])), "every place has both names and a point");
  const box = { x: 50, y: 300, w: 980, h: 1160 };
  const pts: LonLat[] = [[90.41, 23.81], [91.98, 21.43]];
  const v = fitView(pts, box, 0.2);
  ok(pts.every((p) => { const q = project(p, v, box); return q.x > box.x + box.w * 0.15 && q.x < box.x + box.w * 0.85 && q.y > box.y + box.h * 0.15 && q.y < box.y + box.h * 0.85; }), "a fitted view keeps the route inside its padding");
  const a = { lon: 90, lat: 23, span: 6 }, b = { lon: 92, lat: 22, span: 1.5 };
  ok([0, 0.25, 0.5, 0.75, 1].map((u) => lerpView(a, b, u).span).every((s, i, arr) => i === 0 || s < arr[i - 1]), "a zoom shrinks the view steadily");
}

// ═════════════ charts ═════════════
{
  const nr = niceRange([3, 47]);
  ok(nr.lo <= 0 && nr.hi >= 47 && nr.ticks.length >= 3, "a nice range includes zero and the values", nr);
  ok(noThrow(() => niceRange([])) && noThrow(() => niceRange([5, 5])), "empty and flat ranges are fine");
  const box = { x: 100, y: 200, w: 800, h: 500 };
  const series = readSeries("a=10;b=-4;c=30");
  const g = barGeom(series, box, 1);
  ok(g.bars.every((b) => b.x >= box.x && b.x + b.w <= box.x + box.w && b.y >= box.y - 1 && b.y + b.h <= box.y + box.h + 1), "bars stay in their box (negatives below zero)", g.bars);
  ok(barGeom(series, box, 0).bars.every((b) => b.h < 1e-6), "bars start at zero height");
  const sl = pieGeom(readSeries("a=1;b=3"));
  ok(Math.abs(sl.reduce((s, x) => s + x.share, 0) - 1) < 1e-9 && Math.abs(sl[1].a1 - sl[0].a0 - Math.PI * 2) < 1e-9, "pie shares sum to one and close the circle");
  const cg = candleGeom(readCandles("10/12/9/11,11/13/8/9,9/10/7/10"), box, 1);
  ok(cg.candles.length === 3 && cg.candles.every((k) => k.yh <= Math.min(k.yo, k.yc) + 1e-6 && k.yl >= Math.max(k.yo, k.yc) - 1e-6), "a candle's wick contains its body", cg.candles);
  ok(candleGeom(readCandles("10/12/9/11,11/13/8/9,9/10/7/10"), box, 0.5).candles.length === 2, "candles appear one by one");
  const lg = lineGeom(series, box);
  const p = chartSocket({ chart: "line", series, candles: [] }, box, "line@0.5"), q = along(lg.pts, 0.5);
  ok(Math.abs(p.x - q.x) < 1e-6 && Math.abs(p.y - q.y) < 1e-6, "line@0.5 is half way along the line");
  const centre = chartSocket({ chart: "bar", series, candles: [] }, box, "elbow");
  ok(centre.x === box.x + box.w / 2 && centre.y === box.y + box.h / 2, "an unknown socket is the chart's centre");
  const spec = { series: readSeries("x=10;y=20"), pushTo: [10, 40] };
  ok(pushedSeries(spec, 0.5)[1].value === 30 && pushedSeries(spec, 1)[1].value === 40 && pushedSeries({ series: spec.series }, 1)[1].value === 20, "rule 33: a push moves only toward the script's next values");
  ok(safeChartTitle("Price of ABCD in $") === "Price of in" && safeChartTitle("দাম (উদাহরণ)") === "দাম (উদাহরণ)", "rule 43: ticker-like tokens and currency signs leave chart titles", safeChartTitle("Price of ABCD in $"));
}

// ═════════════ HUD curves, handoffs, carry ═════════════
{
  const hp = readOverlaySpec({ kind: "hud", id: "hp", hud: "health", value: 80 }) as HudSpec;
  ok(hudValue(hp, 0.5) === 80, "a HUD shows its own value");
  ok(hudValue(hp, 0.5, [{ target: "ui.hp", param: "value", keys: [{ t: 0, v: 100 }, { t: 1, v: 0 }] }]) === 50, "a ui.<id> curve drives the HUD");
  const tm = readOverlaySpec({ kind: "timer", id: "tm" }) as HudSpec;
  ok(Math.abs(hudValue(tm, 0.5, undefined, 8) - 4) < 1e-9, "a timer with no value runs on real seconds");
  const from = { x: 700, y: 300 }, to = { x: 300, y: 1200 };
  const at = (t: number, style = "pop_out") => handoffAt({ t: 0.3, style }, from, to, t, 5);
  ok(at(0.2).phase === "before" && at(0.2).iconAlpha === 1 && at(0.2).targetAlpha === 0, "before a handoff the icon is the overlay");
  const fl = at(0.3 + 8 / 150);
  ok(fl.phase === "flying" && fl.y < Math.min(from.y, to.y) + 600, "a pop_out hops on an arc", fl);
  const fd = at(0.3 + 22 / 150);
  ok(fd.phase === "fading" && fd.iconAlpha > 0 && fd.targetAlpha > 0, "then the icon and the target cross-fade", fd);
  const af = at(0.3 + 28.5 / 150);
  ok(af.phase === "after" && af.iconAlpha === 0 && af.targetAlpha === 1, "within 12 frames of landing the target has taken over", af);
  let jump = 0; for (let f = 0; f < 40; f++) { const a = at(0.3 + f / 150, "drop"), b = at(0.3 + (f + 1) / 150, "drop"); jump = Math.max(jump, Math.hypot(a.x - b.x, a.y - b.y)); }
  ok(jump < 250, "a drop moves without teleporting", jump);
  const A = readOverlaySpecs([{ kind: "counter", id: "km", to: 390 }, { kind: "label", id: "x", text: "a", t1: 0.5 }]);
  const B = readOverlaySpecs([{ kind: "counter", id: "km", to: 412, slot: "bottom" }, { kind: "label", id: "x", text: "b" }]);
  const carried = planCarry([A, B]);
  ok(carried[1].has("km") && !carried[1].has("x") && carried[0].size === 0, "an item on screen at the cut carries into the next shot; one that left does not", [...carried[1]]);
  ok(endState(A[0]).value === 390, "a counter carries the number it reached");
  const b0 = { x: 0, y: 0, w: 100, h: 100 }, b1 = { x: 500, y: 900, w: 300, h: 200 };
  ok(JSON.stringify(carryBox(b0, b1, 0)) === JSON.stringify(b0) && JSON.stringify(carryBox(b0, b1, CARRY_FRAMES)) === JSON.stringify(b1), "a carried box glides from where it was to its new slot");
  ok(resolveAnchor("rina.head", { rina: { x: 300, y: 1200 } }).y === 900 && resolveAnchor("floor_left").x === 250 && resolveAnchor({ x: 5, y: 6 }).x === 5 && resolveAnchor("nobody").x === 540, "anchors: actors, a head, named stage points, the centre");
  ok(stampTime("সকাল ৬:৩০ · চা")?.h === 6 && stampTime("রাত ১১:৪৫")?.m === 45 && stampTime("no time") === null, "a stamp's time is read from Bangla digits");
}

// ═════════════ calendar ═════════════
{
  ok(calendarFor("পহেলা বৈশাখে মেলায় যাব").includes("boishakh") && calendarFor("Eid Mubarak to all").includes("eid") && calendarFor("২১শে ফেব্রুয়ারি সকালে").includes("ekushe"), "an occasion named in the script is found (Bangla and English)");
  ok(calendarFor("a rainy afternoon at the office").length === 0 && calendarFor("April 14, a normal day").length === 0 && calendarFor(undefined).length === 0, "nothing is inferred from a date or a mood");
  ok(!!dressingRefused("ekushe", { register: "comic" }) && !!dressingRefused("victory_day", { intensity: 2 }) && !dressingRefused("eid", { register: "comic" }) && !dressingRefused("ekushe", { register: "grave" }), "rule 11: commemorations refuse a comic or rough shot; festivals do not");
  const mk = (factual: boolean) => renderToStaticMarkup(React.createElement("svg", null, React.createElement(OverlayGroup, { specs: readOverlaySpecs([{ kind: "dressing", dressing: "victory_day", factual }]), t: 0.5, sec: 4 })));
  ok(/<circle[^>]*fill="#f42a41"/.test(mk(true)) && !/<circle[^>]*fill="#f42a41"/.test(mk(false)), "rule 44: the flag is drawn only in a factual dressing");
  const refused = renderToStaticMarkup(React.createElement("svg", null, React.createElement(OverlayGroup, { specs: readOverlaySpecs([{ kind: "dressing", dressing: "ekushe" }]), t: 0.5, sec: 4, tone: { register: "comic" } })));
  ok(!/অমর একুশে/.test(refused), "a refused dressing draws nothing");
}

// ═════════════ every view renders, in every style, at many moments ═════════════
{
  const ev: ShotEvent[] = [{ t: 0.3, kind: "handoff", from: "cloud", to: { kind: "weather", preset: "rain_local", over: "rina" }, style: "pop_out" }, { t: 0.4, kind: "handoff", from: "star", to: { kind: "text", preset: "জিতেছি!", over: "sabbir" }, style: "morph" }];
  const specs: OverlaySpec[] = readOverlaySpecs([
    { kind: "map", id: "m1", data: "bd:dhaka>chandpur>barishal@launch", title: "ঢাকা → বরিশাল", riders: ["rain_cloud"] },
    { kind: "map", id: "m2", data: "world:dhaka>dubai>london@plane", zoom: "push" },
    { kind: "chart", chart: "candlestick", candles: "10/12/9/11,11/13/8/9,9/10/7/10", title: "দাম", illustrative: true },
    { kind: "chart", chart: "pie", series: "a=1;b=2;c=0;d=-3", highlight: 2 },
    { kind: "hud", id: "sp", hud: "speed", value: [{ t: 0, v: 0 }, { t: 1, v: 200 }] },
    { kind: "callout", target: "rina.head", text: "রিনা" },
  ]).concat(readOverlaySpecs([
    { kind: "icon", id: "cloud", icon: "rain_cloud", at: { x: 700, y: 300 } }, { kind: "icon", id: "star", icon: "star" }, { kind: "arrow", target: "sabbir", text: "সে" },
    { kind: "lower_third", text: "সাব্বির", sub: "দোকানদার" }, { kind: "hud", hud: "timer", countdown: true, max: 10 }, { kind: "counter", to: 1500, prefix: "৳" },
  ])).concat(readOverlaySpecs(CALENDAR_IDS.map((d) => ({ kind: "dressing", dressing: d })))).concat(readOverlaySpecs([
    { kind: "flow", layer: "stage", from: "floor_left", to: { x: 900, y: 1700 }, text: "এদিকে" }, { kind: "chart", chart: "bar", layer: "stage", series: "1,2,3" },
    { kind: "caption", id: "stamp", text: "সকাল ৬:৩০ · অ্যালার্ম" }, { kind: "hud", hud: "battery", value: 3 }, { kind: "hud", hud: "score", value: [{ t: 0, v: 0 }, { t: 1, v: 9 }] }, { kind: "hud", hud: "progress", value: 140 },
  ]));
  let bad = 0, threw = 0, n = 0;
  for (const style of ["flatCartoon", "notebookDoodle", "stickman", "toonWorld", "nonsense"]) for (const t of [0, 0.05, 0.3, 0.31, 0.35, 0.5, 0.75, 0.99, 1, 1.4, -0.2]) for (let i = 0; i < specs.length; i += 6) {
    const group = specs.slice(i, i + 6);
    n++;
    try {
      const html = renderToStaticMarkup(React.createElement("svg", null, React.createElement(OverlayGroup, { specs: group, t, sec: 5, style, lang: i % 2 ? "en" : "bn", anchors: { rina: { x: 300, y: 1200 }, sabbir: { x: 760, y: 1200 } }, events: ev, curves: [{ target: "ui.sp", param: "value", keys: [{ t: 0, v: 10 }] }] }), React.createElement(StageOverlayGroup, { specs: group, t, sec: 5, style })));
      if (/NaN|Infinity/.test(html)) bad++;
    } catch (e) { threw++; if (threw < 3) console.log("   threw:", (e as Error).message); }
  }
  ok(threw === 0, `every overlay renders (${n} groups × styles × moments)`, threw);
  ok(bad === 0, "no NaN or Infinity in any drawing", bad);
  const empty = renderToStaticMarkup(React.createElement("svg", null, React.createElement(OverlayGroup, { specs: [], t: 0.5, sec: 4 })));
  ok(empty === "<svg></svg>", "a shot with no overlays draws nothing (back-compatible)", empty);
  const notAdvice = renderToStaticMarkup(React.createElement("svg", null, React.createElement(OverlayGroup, { specs: readOverlaySpecs([{ kind: "chart", chart: "candlestick", candles: "1/2/0/1" }]), t: 0.6, sec: 4 })));
  ok(/এটি পরামর্শ নয়/.test(notAdvice) && /উৎস/.test(notAdvice), "rule 43/33: a candlestick carries a not-advice pill and a source line");
  const juncture = renderToStaticMarkup(React.createElement("svg", null, React.createElement(OverlayGroup, { specs: readOverlaySpecs(JUNK as unknown[]), t: 0.5, sec: Number.NaN })));
  ok(!/NaN/.test(juncture), "junk specs and a NaN length still draw cleanly");
}

console.log(failed ? `\n${failed} check(s) FAILED` : "\nall overlay checks passed");
process.exit(failed ? 1 : 0);
