/** Halftone Comic's own sample reel: the thief who only stole clocks. Read by samples.ts only, so a player that shows no samples never loads it. */
const CLOCK = [{ shape: "ellipse", role: "body", x: 50, y: 50, w: 88, h: 88, color: "#e4002b" }];
const BALL = [{ shape: "ellipse", role: "body", x: 50, y: 50, w: 90, h: 90, color: "#ffd21a" }];
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, place: { kind: string; time: string }, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place, cast });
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
};
