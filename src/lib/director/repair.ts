import { sexAge } from "../story/sentences";
import { fliesByName } from "../../remotion/stage/airborne";
import { CAST_IDS, CharacterSchema, type Character, type Scene, type SceneTimeline, type Thing } from "../../remotion/schema";
import { isThreeD } from "../../remotion/looks";
import { CONTRACT } from "./contract";
import type { Budget, Mode } from "./plan";

/**
 * The repair pass: makes any script consistent with its art style before it is directed and rendered.
 * It fixes in code everything code can fix, and reports what only a writer can fix (wrong language, empty lines,
 * too few scenes) so the model can be asked about exactly those. A weak model's script and a strong model's
 * script leave this pass in the same shape.
 */
export type Problem = { scene: number | null; fixed: boolean; text: string };
export type Repaired = { timeline: SceneTimeline; problems: Problem[] };

/** Characters used when a character style's script designs none (distinct silhouettes and colours). */
const STAND_INS: Character[] = [
  { id: "rafi", name: "রাফি", gender: "male", age: "young", skin: "#c98a5e", hair: "short", hairColor: "#1f1612", top: "tshirt", topColor: "#e2453c", bottom: "jeans", bottomColor: "#2a3a7a", outer: null, extras: [], build: "average", voice: "" },
  { id: "mim", name: "মিম", gender: "female", age: "young", skin: "#e8bf98", hair: "hijab", hairColor: "#3f7fd6", top: "kameez", topColor: "#f2b430", bottom: "salwar", bottomColor: "#2f8a5a", outer: null, extras: [], build: "slim", voice: "" },
  { id: "nanu", name: "নানু", gender: "male", age: "old", skin: "#a8724a", hair: "grey", hairColor: "#c8c4bc", top: "panjabi", topColor: "#f1ece0", bottom: "lungi", bottomColor: "#3f6fb5", outer: null, extras: ["beard"], build: "average", voice: "" },
  { id: "tia", name: "টিয়া", gender: "female", age: "child", skin: "#d9a273", hair: "bob", hairColor: "#2a1a12", top: "dress", topColor: "#8a5aff", bottom: "skirt", bottomColor: "#ff7aa8", outer: null, extras: [], build: "slim", voice: "" },
].map((c) => CharacterSchema.parse(c));

const words = (s: string) => s.split(/\s+/).filter(Boolean);
const slug = (s: string) => s.trim().toLowerCase().replace(/\s+/g, "_").slice(0, 24);

function hue(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  if (!d) return { h: 0, s: 0, l: (mx + mn) / 2 };
  const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(mx + mn - 1)), l: (mx + mn) / 2 };
}
function hsl(h: number, s: number, l: number) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return `#${[r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("")}`;
}
/** Two colours a viewer would mix up (same hue family and lightness). */
function similar(a: string, b: string) {
  const x = hue(a), y = hue(b);
  const dh = Math.min(Math.abs(x.h - y.h), 360 - Math.abs(x.h - y.h));
  return (x.s < 0.15 && y.s < 0.15 ? Math.abs(x.l - y.l) < 0.15 : dh < 28) && Math.abs(x.l - y.l) < 0.25;
}
/** Script share: the fraction of letters in Bangla script. */
const banglaShare = (t: string) => {
  const letters = t.match(/\p{L}/gu) ?? [];
  return letters.length ? letters.filter((c) => /[ঀ-৿]/.test(c)).length / letters.length : 1;
};

/**
 * `opts` is what the plan decided (absent for a hand edit or an old project, which are then left as they are):
 * the length budget (scene count, the longest line), the mode (who may narrate) and `keep` for a pasted script,
 * whose lines are the user's and are never sent back to a writer for being long or few.
 */
export type RepairOpts = { budget?: Budget; mode?: Mode; keep?: boolean };

export function repair(input: SceneTimeline, opts: RepairOpts = {}): Repaired {
  const c = CONTRACT[input.template];
  const narratorMode = opts.mode === "narrated-story" || opts.mode === "explainer" || opts.mode === "pasted-script";
  const problems: Problem[] = [];
  const fix = (scene: number | null, text: string) => problems.push({ scene, fixed: true, text });
  const ask = (scene: number | null, text: string) => problems.push({ scene, fixed: false, text });
  let characters = input.characters.map((ch) => ({ ...ch }));
  // an English reel shows its people's names in Latin letters (a name tag, an edit prompt): a name written in Bangla
  // script becomes the cast id, capitalised (মায়া -> Maya when the id is "maya")
  if (input.language === "en") characters = characters.map((ch) => {
    const name = ch.name ?? "";
    const bn = (name.match(/[\u0980-\u09FF]/g) ?? []).length, latin = (name.match(/[A-Za-z]/g) ?? []).length;
    if (bn <= latin) return ch;
    const fromId = ch.id.split(/[-_]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(" ");
    fix(null, `${ch.id}'s name was in Bangla script in an English reel; shown as "${fromId}".`);
    return { ...ch, name: fromId };
  });
  let scenes: Scene[] = input.scenes.map((s) => ({ ...s, cast: [...s.cast], actions: [...s.actions], props: [...s.props], cards: [...s.cards] }));

  // ── designed things (the open drawing grammar) ──
  const thingSeen = new Set<string>();
  const things: Thing[] = (input.things ?? []).filter((t) => {
    if (thingSeen.has(t.id)) { fix(null, `Dropped a duplicate design "${t.id}".`); return false; }
    thingSeen.add(t.id);
    return true;
  }).map((t) => {
    // a gull, a crow or a butterfly the writer set walking flies (it would stomp across a sea set otherwise)
    if ((t.motion === "walk" || t.motion === "hop") && fliesByName(t)) { fix(null, `"${t.id}" flies rather than walks.`); t = { ...t, motion: "fly" }; }
    const parts = t.parts.filter((p) => p.w >= 1 && p.h >= 1);
    if (parts.length >= 1) return { ...t, parts };
    // a design with nothing drawable: a soft body with eyes, so the story still shows something there
    fix(null, `"${t.id}" had no parts to draw; gave it a simple body.`);
    return { ...t, parts: [
      { shape: "blob" as const, role: "body" as const, x: 50, y: 60, w: 70, h: 76, rot: 0, color: "#9a9a9a", opacity: 1 },
      { shape: "ellipse" as const, role: "eye" as const, x: 40, y: 45, w: 6, h: 8, rot: 0, color: "#1b1a1a", opacity: 1 },
      { shape: "ellipse" as const, role: "eye" as const, x: 60, y: 45, w: 6, h: 8, rot: 0, color: "#1b1a1a", opacity: 1 },
    ] };
  });
  const thingIds = new Set(things.map((t) => t.id));
  scenes = scenes.map((s, i) => {
    // a prop pointing at a design that does not exist is dropped; a place built from missing things loses them
    const props = s.props.filter((p) => !p.thing || thingIds.has(p.thing.toLowerCase()));
    if (props.length < s.props.length) fix(i + 1, "Dropped a prop whose design does not exist.");
    let place = s.place;
    if (place?.build) {
      const items = place.build.items.filter((it) => thingIds.has(it.thing.toLowerCase()));
      if (items.length < place.build.items.length) fix(i + 1, "Dropped set pieces whose design does not exist.");
      place = { ...place, build: { ...place.build, items } };
    }
    // a speaking thing is on screen in its scene
    const sp = s.speaker.toLowerCase();
    if (thingIds.has(sp) && !props.some((p) => p.thing?.toLowerCase() === sp)) {
      props.push({ id: `${sp}-${i}`, kind: "custom", thing: sp, at: "right", size: 1, color: null, parts: [] });
      fix(i + 1, `${sp} speaks but was not in the scene; brought it in.`);
    }
    return { ...s, props, place };
  });

  // an explainer the analysis said has nobody on screen: one narrator, no cast forced in
  const noPeople = input.production?.people === "none";
  if (noPeople) scenes = scenes.map((s) => ({ ...s, cast: [], speaker: thingIds.has(s.speaker.toLowerCase()) ? s.speaker : "", narrated: thingIds.has(s.speaker.toLowerCase()) ? s.narrated : true, actions: [] }));

  // ── people ──
  if (c.people === "designed" && !noPeople) {
    // unique, tidy ids
    const seen = new Set<string>();
    characters = characters.filter((ch) => {
      const id = slug(ch.id);
      if (!id || seen.has(id)) { fix(null, `Dropped a duplicate character "${ch.id}".`); return false; }
      seen.add(id); ch.id = id;
      return true;
    });
    // every id a scene mentions must be a designed character: match by name or id, else design one
    const byKey = new Map<string, string>();
    for (const b of c.builtins ?? []) byKey.set(b, b); // older projects: built-in cast ids stay as they are
    for (const ch of characters) { byKey.set(ch.id, ch.id); if (ch.name) byKey.set(slug(ch.name), ch.id); }
    const refs = new Set<string>();
    for (const s of scenes) {
      if (s.speaker && !thingIds.has(s.speaker.toLowerCase())) refs.add(slug(s.speaker));
      s.cast.forEach((a) => refs.add(slug(a.who)));
    }
    for (const ref of refs) {
      if (byKey.has(ref)) continue;
      const near = characters.find((ch) => ch.id.startsWith(ref) || ref.startsWith(ch.id) || (ch.name && slug(ch.name).startsWith(ref)));
      if (near) { byKey.set(ref, near.id); continue; }
      // everybody who speaks in the user's own script is a person of their own, also in a style that plans for fewer
      if (characters.length < (opts.keep ? 6 : c.characters[1])) {
        // a role word, a name or the "she" behind it tells the gender ("girl", "মা"); the stand-in brings a real name and a look unlike the others
        const female = /girl|woman|mother|mom|^ma$|^amma|sister|apu|aunt|grand(ma|mother)|lady|wife|মা|মেয়ে|বোন|আপু|দাদি|নানি|খালা|ফুপু/.test(ref) || sexAge({ id: ref }, scenes.map((x, k) => ({ n: k + 1, text: x.voiceover, scene: k, from: 0, to: 0 }))).gender === "female";
        const pool = STAND_INS.filter((x) => (x.gender === "female") === female && !characters.some((ch) => ch.id === x.id || similar(ch.topColor ?? "#888888", x.topColor ?? "#888888")));
        const base = pool[0] ?? STAND_INS.find((x) => (x.gender === "female") === female) ?? STAND_INS[0];
        const looksLikeName = !/^(boy|girl|man|woman|kid|child|friend|person|guy|lady|father|mother|teacher|student|doubter|guide)\d*$/.test(ref);
        const made = CharacterSchema.parse({ ...base, id: ref, name: looksLikeName ? ref : base.name });
        characters.push(made);
        byKey.set(ref, ref);
        fix(null, `"${ref}" appeared in a scene without a design; designed them.`);
      } else {
        byKey.set(ref, characters[0].id);
        fix(null, `"${ref}" is not one of the characters; used ${characters[0].id}.`);
      }
    }
    // (a tale told by animals has its cast in its things: nobody is added to it)
    const voiced = things.filter((t) => t.voice?.trim()).length;
    while (characters.length + voiced < c.characters[0] && input.production?.people !== "guide") {
      const base = STAND_INS.find((x) => !characters.some((ch) => ch.id === x.id))!;
      characters.push(base);
      fix(null, `This style needs at least ${c.characters[0]} characters; added ${base.id}.`);
    }
    // look-alikes: push the later one's top colour round the colour wheel
    for (let i = 1; i < characters.length; i++) for (let j = 0; j < i; j++) {
      const a = characters[j], b = characters[i];
      if (a.topColor && b.topColor && similar(a.topColor, b.topColor)) {
        const x = hue(b.topColor);
        b.topColor = hsl((x.h + 140) % 360, Math.max(0.55, x.s), Math.min(0.6, Math.max(0.4, x.l)));
        fix(null, `${b.id} wore nearly the same colour as ${a.id}; changed their top so they read apart.`);
      }
    }
    const map = (id: string) => byKey.get(slug(id)) ?? characters[0]?.id ?? id;
    const ids = [...characters.map((ch) => ch.id), ...[...refs].filter((r) => (c.builtins ?? []).includes(r))];
    let lastPlace: Scene["place"] = null;
    let lastCast: Scene["cast"] = [];
    scenes = scenes.map((s, i) => {
      const n = i + 1;
      const next = { ...s };
      next.cast = s.cast.map((a) => ({ ...a, who: map(a.who) })).filter((a, k, arr) => arr.findIndex((b) => b.who === a.who) === k);
      const thingSpeaks = thingIds.has(s.speaker.toLowerCase());
      next.speaker = thingSpeaks ? s.speaker.toLowerCase() : s.speaker ? map(s.speaker) : "";
      // the narrator's scene: told, not spoken. Its speaker (if any) is only who the line is about, and stays as written
      const told = !thingSpeaks && (s.narrated === true || (narratorMode && !s.speaker && s.narrated !== false));
      if (opts.mode) next.narrated = told;
      // a shot with nothing said (made from the script's actions and pictures only) has no speaker: one would make
      // the stage play talking cues while nobody speaks
      const silent = !String(s.voiceover ?? "").trim();
      if (silent && !thingSpeaks) next.speaker = "";
      else if (!thingSpeaks && !told && (!next.speaker || !ids.includes(next.speaker))) {
        next.speaker = next.cast[0]?.who ?? ids[i % Math.max(1, ids.length)] ?? "";
        if (c.spokenByCast) fix(n, `No speaker; gave the line to ${next.speaker}.`);
      }
      if (c.spokenByCast) {
        // a shot of the script's own with only a creature in it stays the creature's
        if (!next.cast.length && !(s.shot && next.props.some((p) => things.some((t) => t.id === p.thing?.toLowerCase() && t.voice?.trim())))) {
          next.cast = lastCast.length ? lastCast.map((a) => ({ ...a })) : ids.slice(0, 2).map((who) => ({ who, mood: "neutral" as const, pose: "idle" as const }));
          fix(n, "Nobody was on screen; brought the cast in.");
        }
        if (!thingSpeaks && !told && next.speaker && !next.cast.some((a) => a.who === next.speaker)) {
          next.cast = [{ who: next.speaker, mood: "neutral" as const, pose: "idle" as const }, ...next.cast].slice(0, 3);
          fix(n, `${next.speaker} speaks but was not on screen; added them.`);
        }
      }
      const onScreen = new Set(next.cast.map((a) => a.who));
      const targets = new Set([...ids, ...next.props.map((p) => p.id), "left", "right", "center", "centre"]);
      next.actions = s.actions
        .map((a) => ({ ...a, who: map(a.who), to: a.to && !targets.has(slug(a.to)) ? (byKey.get(slug(a.to)) ?? "") : a.to ? slug(a.to) : "" }))
        .filter((a, k, arr) => (onScreen.has(a.who) || isThreeD(input.template)) && arr.findIndex((b) => b.who === a.who && b.do === a.do) === k);
      if (next.actions.length < s.actions.length) fix(n, "Dropped actions for people who are not in the scene.");
      next.props = s.props.map((p, k) => {
        let at = p.at ?? "center";
        if (at.startsWith("hand:")) {
          const who = map(at.slice(5));
          at = onScreen.has(who) ? `hand:${who}` : onScreen.has(next.speaker) ? `hand:${next.speaker}` : "center";
        } else if (!["left", "right", "center", "back", "front"].includes(at)) at = "center";
        const id = next.props.slice(0, k).some((q) => q.id === p.id) ? `${p.id}${k}` : p.id;
        return { ...p, id, at };
      });
      next.cards = s.cards.map((card) => {
        const who = card.who ? map(card.who) : "";
        let text = card.text ?? "";
        if (words(text).length > 4) { text = words(text).slice(0, 4).join(" "); fix(n, "A card had more than 4 words; shortened it."); }
        const kind = (card.kind === "label" || card.kind === "number") && !text ? "icon" : card.kind;
        return { ...card, who: onScreen.has(who) ? who : next.speaker, text, kind };
      });
      // where it happens: carry the previous place, else the style's default
      if (!next.place && c.defaultPlace) {
        const prev = lastPlace;
        next.place = prev ?? { kind: c.defaultPlace.kind as never, time: c.defaultPlace.time as never, palette: null, detail: "" };
        fix(n, prev ? "No place; continued in the previous scene's place." : `No place; set it in the ${c.defaultPlace.kind}.`);
      }
      lastPlace = next.place;
      lastCast = next.cast;
      return next;
    });
  } else if (c.people === "builtin") {
    const known = new Set<string>(CAST_IDS);
    scenes = scenes.map((s, i) => {
      const next = { ...s, cast: s.cast.filter((a) => known.has(a.who)) };
      if (next.cast.length < s.cast.length) fix(i + 1, "Dropped cast members that are not in the built-in cast.");
      if (!next.cast.length) next.cast = (i > 0 ? scenes[i - 1].cast : [{ who: "ro", mood: "neutral", pose: "idle" }]) as Scene["cast"];
      if (!next.speaker || !next.cast.some((a) => a.who === next.speaker)) next.speaker = next.cast[0].who;
      return next;
    });
  }

  // ── explainer visuals: every figure shown is one the analysis vouched for, else it is marked approximate ──
  const facts = input.production?.facts ?? [];
  const known = facts.filter((f) => typeof f.value === "number" && f.sure !== false).map((f) => f.value as number);
  const near = (v: number) => known.some((k) => Math.abs(k - v) <= Math.max(1e-9, Math.abs(k) * 0.02));
  scenes = scenes.map((s, i) => {
    const v = s.visual;
    if (!v) return s;
    const figures = [v.value, ...v.items.map((it) => it.value), ...v.points.map((p) => p.y), ...v.rounds.flatMap((r) => [r.left, r.right])].filter((x): x is number => typeof x === "number" && x !== 0);
    const numeric = !["text", "timeline", "process", "map"].includes(v.kind);
    if (!numeric || !figures.length) return s;
    const unvouched = figures.filter((x) => !near(x));
    if (unvouched.length && !v.approx) {
      fix(i + 1, `Scene ${i + 1} shows figures the analysis did not vouch for; marked them approximate.`);
      return { ...s, visual: { ...v, approx: true, source: v.source || (facts[0]?.source ?? "") } };
    }
    return s;
  });

  // ── lines ──
  const lineWords = Math.min(c.maxWords, opts.budget?.lineWords ?? c.maxWords);
  const maxScenes = opts.budget?.scenes[2] ?? 8;
  const out: Scene[] = [];
  scenes.forEach((s, i) => {
    const n = i + 1;
    // a shot from a timed script may be silent (the action, a sound); a written scene always has a line
    if (!s.voiceover.trim() && !s.shot) ask(n, `Scene ${n} has no voiceover. Write the line that is said in this scene.`);
    if (input.language === "bn" && s.voiceover && banglaShare(s.voiceover) < 0.6) ask(n, `Scene ${n}'s voiceover is not in Bangla script. Write it in Bangla.`);
    if (input.language === "en" && s.voiceover && banglaShare(s.voiceover) > 0.5) ask(n, `Scene ${n}'s voiceover is in Bangla script, but the reel is in English. Write it in English.`);
    const w = words(s.voiceover);
    // a line too long for one picture: split it at a sentence end into two scenes with the same staging
    if (w.length > lineWords && !opts.keep && !s.shot && out.length + (scenes.length - i) < maxScenes) {
      const parts = s.voiceover.match(/[^।.!?]+[।.!?]*/g)?.map((x) => x.trim()).filter(Boolean) ?? [];
      if (parts.length >= 2) {
        let cut = 0, count = 0;
        for (let k = 0; k < parts.length - 1; k++) { count += words(parts[k]).length; if (count >= w.length / 2) { cut = k + 1; break; } }
        cut = cut || 1;
        const a = parts.slice(0, cut).join(" "), b = parts.slice(cut).join(" ");
        out.push({ ...s, voiceover: a, cards: [], audioUrl: null, audioDurationSec: null, words: null });
        out.push({ ...s, id: `${s.id}b`, voiceover: b, headline: words(b).slice(0, 5).join(" "), actions: s.actions.filter((x) => !x.do.startsWith("enter")), audioUrl: null, audioDurationSec: null, words: null });
        fix(n, `Scene ${n}'s line was ${w.length} words; split it into two scenes.`);
        return;
      }
    }
    // only a line past what the style can show at all goes back to the writer (never the user's own pasted line)
    if (w.length > c.maxWords && !opts.keep) {
      ask(n, `Scene ${n}'s line is ${w.length} words; keep each line under ${lineWords} words.`);
    }
    out.push(s);
  });
  // a timed script is cut into up to 20 shots in code; a written script holds its budget's scenes
  scenes = out.slice(0, opts.keep ? 20 : Math.max(8, maxScenes));
  const b = opts.budget;
  const minScenes = opts.keep ? 1 : b ? b.scenes[0] : 2;
  if (scenes.length < minScenes) ask(null, b ? `Only ${scenes.length} scenes; a ${b.seconds}-second reel needs ${b.scenes[0]} to ${b.scenes[2]}.` : `Only ${scenes.length} scene; a reel needs at least ${minScenes}.`);
  // too many voices for the length: the viewer cannot tell them apart in the time there is
  if (b && !opts.keep && c.people !== "none") {
    const voices = new Set(scenes.filter((s) => s.narrated !== true && s.speaker).map((s) => s.speaker));
    if (voices.size > b.speakers + 1) ask(null, `${voices.size} different characters have lines; a ${b.seconds}-second reel carries at most ${b.speakers}. Give the lines to ${b.speakers} characters (the others are seen, not heard)${narratorMode ? " or let the narrator tell it" : ""}.`);
  }

  return { timeline: { ...input, characters, things, scenes }, problems };
}

/** The problems only a writer can fix, as one instruction for the model. */
export function askFor(problems: Problem[]): string | null {
  const open = problems.filter((p) => !p.fixed);
  if (!open.length) return null;
  return `The script has these problems:\n${open.map((p) => `- ${p.text}`).join("\n")}\nFix them and return the complete corrected JSON only.`;
}
