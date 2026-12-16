/**
 * Proof that a story is SHOWN: six colleagues at a picnic game, two misses, then the one who never plays knocks
 * the cans down. Built by hand (no AI) from a base timeline, through the real validator.
 *   npx tsx scripts/action-demo.ts <base.timeline.json> <out.timeline.json> [style]
 */
import fs from "node:fs";
import { toStaging } from "../src/remotion/stage/direct";
import { SceneTimelineSchema } from "../src/remotion/schema";

const [base, out, style = "flatCartoon"] = process.argv.slice(2);
const raw = JSON.parse(fs.readFileSync(base, "utf8"));
const lines = ["পিকনিকে ক্যান ফেলার খেলা!", "দেখ, স্ট্রাইকারের শট!", "বাতাস ছিল ভাই!", "নে তামিম, তুই মার!", "এক শটে সব ক্যান?!", "নে, বলটা রাখ।"];
const speakers = ["rakib", "tanvir", "rakib", "tanvir", "rakib", "tamim"];
const scenes = lines.map((voiceover, i) => ({ ...raw.scenes[i % raw.scenes.length], id: `a${i}`, voiceover, speaker: speakers[i], narrated: false, audioSrc: null, audioDurationSec: 3.2, durationSec: 3.4, visual: null }));
const t0 = SceneTimelineSchema.parse({ ...raw, template: style, scenes, staging: undefined });
const W = ["sumon", "nila", "boss"];
const crowd = (act: string, mood: string, at = 0.5) => W.map((who, i) => ({ who, at: at + i * 0.03, act, mood }));
const direction = {
  sets: [{ place: "outdoor", light: "day", backdrop: "field", pieces: [{ id: "cantower", kind: "thing", thing: "can_tower", x: 82 }] }],
  shots: [
    { set: 0, say: "rakib", camera: [{ at: 0, shot: "wide" }], actors: [{ who: "rakib", at: 0, spot: "left", act: "point" }, { who: "tanvir", at: 0, spot: "center", act: "handsHips" }, { who: "tamim", at: 0, spot: "backLeft", act: "think", mood: "nervous" }, { who: "sumon", at: 0, spot: "backFarLeft" }, { who: "nila", at: 0, spot: "backCenter" }, { who: "boss", at: 0, spot: "backRight" }], pieces: [], fx: [] },
    { set: 0, say: "tanvir", camera: [{ at: 0, shot: "medium", on: "tanvir" }], actors: [{ who: "tanvir", at: 0, act: "cheer", mood: "happy" }, ...crowd("laugh", "happy", 0.75)], actions: [{ at: 0.5, kind: "kick", who: "tanvir", thing: "football", to: "cantower", result: "miss" }], pieces: [], fx: [] },
    { set: 0, say: "rakib", camera: [{ at: 0, shot: "medium", on: "rakib" }], actors: [{ who: "tanvir", at: 0, spot: "backFarRight", act: "slump", mood: "sad" }, { who: "rakib", at: 0, spot: "center" }, { who: "rakib", at: 0.75, act: "shrug", mood: "nervous" }, ...crowd("laugh", "happy", 0.7)], actions: [{ at: 0.42, kind: "kick", who: "rakib", thing: "football", to: "cantower", result: "miss" }], pieces: [], fx: [] },
    { set: 0, say: "tanvir", camera: [{ at: 0, shot: "two" }], actors: [{ who: "rakib", at: 0, spot: "left" }, { who: "tamim", at: 0.2, spot: "center", mood: "nervous" }, { who: "tanvir", at: 0, act: "point", mood: "happy" }], pieces: [], fx: [] },
    { set: 0, say: "rakib", camera: [{ at: 0, shot: "wide" }, { at: 0.7, shot: "close", on: "rakib" }], actors: [{ who: "rakib", at: 0.55, act: "startled", mood: "shock", emote: "surprise" }, { who: "tanvir", at: 0.56, act: "facepalm", mood: "shock" }, ...crowd("cheer", "happy", 0.55), { who: "tamim", at: 0.8, act: "shrug", mood: "happy" }], actions: [{ at: 0.35, kind: "kick", who: "tamim", thing: "football", to: "cantower", result: "hit", count: 3 }], pieces: [], fx: [] },
    { set: 0, say: "tamim", camera: [{ at: 0, shot: "two" }], actors: [{ who: "tamim", at: 0, spot: "left" }, { who: "rakib", at: 0, spot: "center", mood: "sad" }], actions: [{ at: 0.3, kind: "throw", who: "tamim", thing: "football", to: "rakib", result: "catch" }], pieces: [], fx: [] },
  ],
};
const { staging, notes } = toStaging(direction, t0);
console.log(notes.join("\n"));
console.log(JSON.stringify(staging.shots.map((s) => ({ actions: s.actions, who: Object.fromEntries(Object.entries(s.actors ?? {}).map(([w, k]) => [w, k.map((x) => x.at).filter(Boolean)])) }))));
fs.writeFileSync(out, JSON.stringify({ ...t0, staging }, null, 1));
