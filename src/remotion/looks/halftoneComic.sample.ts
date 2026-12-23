/** Halftone Comic's own sample reel: the thief who only stole clocks. Read by samples.ts only, so a player that shows no samples never loads it. */
const CLOCK = [{ shape: "ellipse", role: "body", x: 50, y: 50, w: 88, h: 88, color: "#e4002b" }];
const BALL = [{ shape: "ellipse", role: "body", x: 50, y: 50, w: 90, h: 90, color: "#ffd21a" }];
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, place: { kind: string; time: string }, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place, cast });
const wide = [{ t: 0, size: "wide", angle: "eye", push: 0.05 }];
const night = { kind: "street", time: "night" };
export const HALFTONE_COMIC_SAMPLE = {
  title: "ঘড়িচোর", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#e4002b", secondary: "#0a6fd6", accent: "#ffe11a", background: "#fff8e4" },
  voice: { provider: "edge", voiceId: "bn-BD-PradeepNeural" },
  characters: [
    { id: "tuni", name: "টুনি", gender: "female", age: "child", skin: "#c98a5e", hair: "ponytail", hairColor: "#1d1612", top: "tshirt", topColor: "#ffd21a", bottom: "pants", bottomColor: "#0a6fd6", extras: [], build: "slim", voice: "bold small girl, fast" },
    { id: "goni", name: "গনি", gender: "male", age: "adult", skin: "#b97a50", hair: "short", hairColor: "#1d1612", top: "shirt", topColor: "#e4002b", bottom: "pants", bottomColor: "#3a2f6a", extras: ["moustache"], build: "stout", voice: "nervous, comic man" },
  ],
  things: [
    { id: "ghori", what: "a big red wall clock", look: "a big round red wall clock", height: 0.3, motion: "still", parts: CLOCK, prop: { words: "red wall clock", seed: 9 } },
    { id: "ball", what: "a yellow tennis ball", look: "a yellow tennis ball", height: 0.15, motion: "still", parts: BALL, prop: { words: "yellow ball", seed: 4 } },
  ],
  scenes: [
    scene("রোজ একটা ঘড়ি", "ঘড়ি", "রোজ রাতে এই পাড়া থেকে একটা করে ঘড়ি চুরি যায়।", "", night, [{ who: "goni", mood: "sly", pose: "idle" }]),
    scene("থামো!", "থামো", "থামো! ঘড়িটা এখনই রাখো!", "tuni", night, [{ who: "tuni", mood: "angry", pose: "point" }, { who: "goni", mood: "shock", pose: "idle" }]),
    scene("সাইকেলে পালানো", "সাইকেল", "ধরতে পারলে ধরো! আমি চললাম!", "goni", { kind: "street", time: "day" }, [{ who: "goni", mood: "laugh", pose: "idle" }]),
    scene("আসল কারণ", "দেরি", "আমার যে রোজ অফিসে দেরি হয়ে যায়!", "goni", night, [{ who: "goni", mood: "sad", pose: "idle" }, { who: "tuni", mood: "laugh", pose: "idle" }]),
  ],
  staging: {
    seed: 7321,
    sets: [{ place: "outdoor", light: "night", wall: "#ffd23f", floor: "#8a86b8", backdrop: "city", pieces: [], recipe: { id: "old_dhaka_lane", time: 22 } }],
    shots: [
      { set: 0, cam: wide, actors: { goni: [{ t: 0, at: "@235,1620", pose: "stand", face: 1, mood: "sly", hold: "ghori", by: "cut" }, { t: 0.05, at: "@600,1620", walk: true }, { t: 0.62, pose: "stand", face: -1, mood: "worried" }] } },
      { set: 0, cam: wide, actors: { goni: [{ t: 0, pose: "stand", face: -1, mood: "shock", at: "@790,1620", by: "cut" }], tuni: [{ t: 0, at: "@270,1640", pose: "point", face: 1, mood: "angry", by: "cut" }] }, say: "tuni", actions: [{ t: 0.5, kind: "throw", who: "tuni", thing: "ball", to: "goni", result: "hit" }] },
      { set: 0, cam: wide, actors: { goni: [{ t: 0, at: "@540,1620", pose: "stand", face: 1, mood: "laugh", by: "cut" }], tuni: [{ t: 0, at: "offLeft", by: "cut" }] }, say: "goni", travel: { carrier: "cycle", through: ["city"], speed: 760, dir: 1, light: "day" } },
      { set: 0, cam: wide, actors: { goni: [{ t: 0, at: "@730,1620", pose: "stand", face: -1, mood: "sad", hold: "ghori", by: "cut" }, { t: 0.4, pose: "shrug" }], tuni: [{ t: 0, at: "@290,1640", pose: "handsHips", face: 1, mood: "angry", by: "cut" }, { t: 0.55, mood: "laugh" }] }, say: "goni" },
    ],
  },
};
