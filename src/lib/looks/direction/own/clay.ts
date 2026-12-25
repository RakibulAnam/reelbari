import { close, during, has, hasThing, hook, mid, only, people, plainTalk, styleOwn, type Pic, type Sc } from "./kit";

/**
 * The puppet maker at his table: low, tidy, half a second longer than is comfortable. The lens stands still; the TABLE turns
 * or the set is pushed past, and far behind something small goes wrong all by itself, a good while after the line.
 *
 *   { table: [{ t: 0.4, d: 0.2, deg: 24 }], small: { t: 0.72, d: 0.2, what: "chair-tips", side: "left" }, hold: 1.2 }
 */
export type Turn = { t: number; d: number; /** degrees the table turns under a lens that stands still */ deg?: number; /** the set is pushed past the lens: room units a second */ rush?: number; /** the sea is a sheet: pulled off the table (-1) or pushed over it (1); real: with the grey edge of the wave and nobody joking */ cloth?: 1 | -1; real?: true; /** the maker's lamp is put out but for one */ lamp?: true; /** the bank somebody speaks of gives way at `t`, far behind them (a scene that begins after it: -1) */ dam?: true };
export type Small = { t: number; d: number; what: "chair-tips" | "cat-sits" | "bulb-drops" | "bird-lands" | "lid-rattles" | "sign-tilts" | "ball-rolls" | "leaf-falls"; side: "left" | "right" };
export type ClayOwn = { table?: Turn[]; small?: Small; /** seconds of nothing at the end, eyes only */ hold: number };
/** a bank that gives way, in the words of the scene; never one that holds */
const DAM = /\b(?:dam|embankment|levee|dike)\b[^.!?]{0,40}\b(?:breaks?|broken?|burst|gives? way|gave way|collapses?d?|cracks?)\b|\b(?:broke|burst|breaks|bursts)\b[^.!?]{0,12}\b(?:banks|dam|embankment)\b|বাঁধ[^।!?]{0,14}(?:ভাঙ|ভেঙ)/i;
const tells = (s: Sc, i: number) => { const q = s.c.t.scenes[i]; return !!q && !s.f.indoor && DAM.test(`${q.shot ?? ""} ${q.voiceover ?? ""}`); };
/** the scene in which it breaks, and the ones right after that still tell of it */
const dams = (s: Sc) => tells(s, s.c.scene), breaksHere = (s: Sc) => dams(s) && !tells(s, s.c.scene - 1);
/** somebody lies or crawls on dry ground in this scene */
const low = (s: Sc) => !s.f.water && !!((s.f.shot as { world?: { supports?: { by?: string; move?: string; turn?: { pitch?: unknown } }[] } }).world?.supports ?? []).some((q) => (q.by === "belly" || q.by === "back") && Math.abs(Number(q.turn?.pitch)) >= 60 && q.move === "still" || q.move === "crawl");
const r3 = (v: number) => Math.round(v * 1000) / 1000;
function plan(s: Sc, pics: readonly Pic[]): ClayOwn {
  const table: Turn[] = [], turn = (p: Pic, o: Omit<Turn, "t" | "d">, from = 0, share = 1) => table.push({ t: r3(p.t + p.d * from), d: r3(p.d * share), ...o });
  for (const p of pics) {
    if (p.id === "nailed-to-the-cart" || p.page && s.f.moving) turn(p, { rush: s.is === "chase" ? [9, 11, 12][Math.min(2, p.n)] : 5 }); else if (p.id === "sea-like-a-cloth") turn(p, { cloth: s.stage === "before" ? -1 : 1, ...(s.real ? { real: true as const } : {}) }, p.n ? 0 : 0.2, p.n ? 1 : 0.8);
    else if (p.id === "one-lamp-left" && p.n === p.of - 1) turn(p, { lamp: true }, 0.4, 0.3); else if (["table-turns", "round-the-ring", "round-the-globe", "round-the-pitch"].includes(p.id)) turn(p, { deg: p.n % 2 ? -18 : 24 }, 0.15, 0.7);
  }
  if (dams(s)) table.push({ t: breaksHere(s) ? 0.16 : -1, d: 0.2, dam: true });
  // after the last line, or when the joke has been said: never beside somebody's grief, never in a real disaster
  const j = s.c.moments.find((m) => m.joke), last = pics.at(-1)!, /* (brown water in the street is nobody's joke, whatever the scene is about) */ soaked = /"(?:mud|flow)"/.test(JSON.stringify((s.f.shot as { world?: unknown }).world ?? "")), calm = !s.grave && !s.real && !soaked && s.is !== "flood" && s.is !== "chase" && s.is !== "fight", at = j ? Math.min(0.86, j.t1) : last.t + last.d * 0.55, kinds = s.f.indoor ? (["chair-tips", "lid-rattles", "cat-sits", "bulb-drops"] as const) : (["bird-lands", "sign-tilts", "ball-rolls", "leaf-falls"] as const);
  const small: Small | undefined = calm && (j || s.rnd("small") < 0.4) ? { t: r3(at), d: r3(Math.min(1 - at, 0.8 / s.sec)), what: kinds[Math.floor(s.rnd("what") * 4)], side: s.rnd("where") < 0.5 ? "left" : "right" } : undefined;
  // a talk that stays where it is: between two sentences the maker gives the table a nudge, and every shadow goes round with it
  if (!table.length && !soaked && !s.f.moving && s.sec >= 2.8 && s.is !== "flood" && s.is !== "chase" && last.d * s.sec >= 1.2 && s.rnd("nudge") < 0.45) turn(last, { deg: s.rnd("way") < 0.5 ? -26 : 26 }, 0.3, Math.min(0.5, 0.9 / (last.d * s.sec)));
  // in brown water and beside a grief nobody nudges anything: the lamp itself goes round them, slowly, as an hour goes by
  if (!table.some((q) => !q.dam) && (soaked || s.grave) && !s.f.moving && !s.ending && last.d * s.sec >= 1.4 && s.rnd("hour") < 0.75) turn(last, { deg: s.rnd("way") < 0.5 ? -14 : 14 }, 0.1, 0.8);
  // the last picture of a reel: one lamp, drawn in until only the people are left in it
  if (s.ending && !table.some((q) => q.lamp)) turn(last, { lamp: true }, 0.45, 0.4);
  return { ...(table.length ? { table } : {}), ...(small ? { small } : {}), hold: s.grave ? 1.2 : j ? 1 : 0.5 };
}
export const own = styleOwn({
  id: "clay", projection: "lens", cutOn: "pose", lens: 32, lean: 0.16, face: 0.38,
  // the puppets change on every second frame: a cut falls where a pose is finished
  ticks: (s) => (s.f.shot.actions ?? []).flatMap((a) => [0.4, 0.8].map((q) => ({ at: (Math.round(((a.t * s.sec + q) * s.fps) / 2) * 2) / s.fps, kind: "pose" as const, strong: q === 0.4 }))),
  pages: [
    { id: "nailed-to-the-cart", on: during("chase"), love: 3, cells: [1, 3], looks: [{ yaw: 34, pitch: -6, fov: 46, share: 0.34, who: "all", move: { kind: "mount", amount: 0.2 } }, { yaw: -36, pitch: 2, fov: 42, share: 0.42, who: "a", move: { kind: "mount", amount: 0.2 } }, { yaw: 16, pitch: 16, fov: 38, share: 0.28, who: "all" }] },
    { id: "bank-gives-way", on: (s, p) => dams(s) && mid(s, p), love: 4, cells: [1, 3], looks: [{ yaw: 8, pitch: -4, fov: 40, share: 0.4, who: "ab" }, { yaw: -14, pitch: -4, fov: 32, share: 0.46, who: "a", by: "reaction" }, { yaw: 16, pitch: 2, fov: 42, share: 0.44, who: "ab" }] },
    { id: "sea-like-a-cloth", on: (s, p) => !dams(s) && s.is === "flood" && s.stage !== "after" && mid(s, p), love: 4.4 /* (it stands for two parts and is paid once: with less, two plain pictures won) */, cells: [1, 3], looks: [{ yaw: 14, pitch: 8, fov: 40, share: 0.36, who: "ab" }, { yaw: -24, pitch: 0, fov: 40, share: 0.46, who: "a", by: "reaction" }, { yaw: 40, pitch: 4, share: 0.4, who: "ab" }] },
    { id: "grey-edge", on: (s, p) => s.is === "flood" && s.stage === "after" && mid(s, p), love: 1, looks: [{ yaw: 16, pitch: 2, fov: 26, share: 0.44, who: "ab" }, { yaw: -20, pitch: 12, fov: 34, share: 0.32, who: "all" }] },
    { id: "round-the-globe", on: during("space"), love: 2.5, looks: [{ yaw: 20, pitch: -12, fov: 44, share: 0.4, who: "a" }, { yaw: -24, pitch: 12, share: 0.26, who: "all" }, { yaw: 40, share: 0.46, who: "a" }] },
    { id: "drop-in-a-jar", on: during("water"), love: 2.5, looks: [{ yaw: 18, share: 0.38, who: "ab" }, { yaw: -24, pitch: 14, share: 0.26, who: "all" }, { yaw: 38, pitch: -8, share: 0.46, who: "a" }] },
    { id: "round-the-pitch", on: during("sport"), love: 2.5, looks: [{ yaw: 16, pitch: 16, fov: 38, share: 0.24, who: "all" }, { yaw: -20, pitch: -10, fov: 44, share: 0.42, who: "ab" }] },
    { id: "round-the-ring", on: during("fight"), love: 2.5, cells: [1, 3], step: 0.8, looks: [{ yaw: 50, share: 0.42, who: "ab" }, { yaw: -24, pitch: -10, share: 0.44, who: "ab" }, { yaw: 14, pitch: 14, share: 0.32, who: "all" }] },
    { id: "light-under-the-door", on: (s, p) => during("fear")(s, p) && !low(s), love: 1, looks: [{ yaw: 20, pitch: -8, fov: 28, share: 0.42, who: "ab" }, { yaw: -26, fov: 26, share: 0.62, who: "a" }] },
    { id: "table-turns", on: (s, p) => plainTalk(s, p) && people(s, p) > 0 && !low(s), love: 0.7, looks: [{ yaw: 22, share: 0.42, who: "ab", move: { kind: "arc", amount: 24 } }, { yaw: -26, share: 0.52, who: "a", move: { kind: "arc", amount: -18 } }] },
    // somebody on the floor is long and low: seen from the side they are a thin strip in a tall picture. He looks along them, from head to foot
    { id: "along-the-floor", on: (s, p) => mid(s, p) && low(s), love: 3.5, cells: [1, 3], looks: [{ yaw: 64, pitch: 14, fov: 30, share: 0.4, who: "ab" }, { yaw: -44, pitch: 12, fov: 28, share: 0.46, who: "ab" }, { yaw: 50, pitch: 18, fov: 32, share: 0.4, who: "ab" }] },
    { id: "tiny-trouble", on: (s, p) => mid(s, p) && has(p, "thing") && hasThing(s, p), love: 0.8, looks: [{ yaw: 12, pitch: -6, share: 0.42, who: "ab" }, { yaw: -10, pitch: 16, fov: 28, share: 0.26, who: "th", by: "thing" }] },
    { id: "small-wrong-thing", on: (s, p) => hook(s, p) && hasThing(s, p), love: 0.9, looks: [{ yaw: 14, pitch: 16, fov: 28, share: 0.24, who: "th", by: "thing" }, { yaw: -20, share: 0.42, who: "ab" }] },
    { id: "little-world", on: (s, p) => hook(s, p) && only(p, "hook"), love: 1.2, looks: [{ yaw: 18, pitch: 18, fov: 34, share: 0.28, who: "all" }, { yaw: -18, share: 0.44, who: "ab" }] },
    { id: "one-lamp-left", on: close, love: 0.8, looks: [{ yaw: -16, share: 0.44, who: "ab" }, { yaw: 18, pitch: 16, fov: 34, share: 0.28, who: "all", move: { kind: "pull", amount: 0.15 } }] },
    { id: "deadpan", on: (s, p) => close(s, p) && !s.grave, love: 0.75, looks: [{ yaw: 26, share: 0.42, who: "ab" }, { yaw: 0, fov: 28, share: 0.6, who: "a" }] },
  ],
  draw: (s, pics) => plan(s, pics),
});
