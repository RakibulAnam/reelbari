/** Clay's own sample reel: grandma, her grandson and the cat, one night in the kitchen. Read by samples.ts only, so a player that shows no samples never loads it. */
const CAT = [{ shape: "blob", role: "body", x: 50, y: 66, w: 50, h: 62, color: "#e8934a" }];
const POT = [{ shape: "ellipse", role: "body", x: 50, y: 66, w: 76, h: 60, color: "#b8583a" }];
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "home", time: "night" }, cast });
const wide = [{ t: 0, size: "wide", angle: "eye", push: 0.05 }];
export const CLAY_SAMPLE = {
  title: "ভাতচোর", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#e8743b", secondary: "#2f8f6b", accent: "#ffd23f", background: "#fbeedd" },
  voice: { provider: "edge", voiceId: "bn-BD-NabanitaNeural" },
  characters: [
    { id: "dadi", name: "দাদি", gender: "female", age: "old", skin: "#c98a5e", hair: "bun", hairColor: "#e8e4dc", top: "saree", topColor: "#7a3fa0", bottom: "salwar", bottomColor: "#5a2f78", extras: ["glasses"], build: "stout", voice: "old woman, sharp and warm" },
    { id: "nati", name: "রন্টু", gender: "male", age: "child", skin: "#b97a50", hair: "messy", hairColor: "#1f1612", top: "tshirt", topColor: "#2f9f8a", bottom: "shorts", bottomColor: "#2f4f8a", extras: [], build: "slim", voice: "small boy, quick" },
  ],
  things: [
    { id: "billu", what: "a fat orange cat", look: "a fat orange cat with a red scarf", height: 0.5, motion: "walk", parts: CAT, voice: "slow, spoilt, deep", creature: { words: "a fat orange cat with a red scarf", seed: 41 } },
    { id: "pot", what: "a round clay rice pot", look: "a round clay rice pot", height: 0.34, motion: "still", parts: POT, prop: { words: "clay cooking pot", seed: 5 } },
  ],
  scenes: [
    scene("প্রতি রাতে ভাত কম", "ভাত", "প্রতি রাতে দাদির হাঁড়ি থেকে ভাত কমে যায়।", "", [{ who: "dadi", mood: "think", pose: "idle" }]),
    scene("আজ ধরবই", "ধরবই", "আজ ভাতচোরকে আমি ধরবই!", "dadi", [{ who: "dadi", mood: "angry", pose: "point" }, { who: "nati", mood: "scared", pose: "idle" }]),
    scene("চোর কে?", "চোর", "দাদি, আমি তো শুধু আওয়াজ শুনে আসলাম!", "nati", [{ who: "nati", mood: "worried", pose: "idle" }, { who: "dadi", mood: "angry", pose: "idle" }]),
    scene("একটু মাছ", "মাছ", "ভাতটা ভালোই, সাথে একটু মাছ হলে জমত।", "billu", [{ who: "dadi", mood: "shock", pose: "idle" }, { who: "nati", mood: "laugh", pose: "idle" }]),
  ],
  staging: {
    seed: 4127,
    sets: [{ place: "room", light: "lit", wall: "#d9a066", floor: "#a8623c", backdrop: "none", pieces: [{ id: "window", kind: "window", x: 74 }, { id: "table", kind: "table", x: 26 }, { id: "clock", kind: "clock", x: 26 }], recipe: { id: "kitchen", time: 21 } }],
    shots: [
      { set: 0, cam: wide, actors: { dadi: [{ t: 0, at: "@570,1610", pose: "stand", face: -1, mood: "think", by: "cut" }, { t: 0.4, pose: "think" }] }, lays: [{ t: 0, thing: "pot", at: "@330,1660" }] },
      { set: 0, cam: wide, actors: { dadi: [{ t: 0, pose: "point", face: 1, mood: "angry" }], nati: [{ t: 0, at: "@935,1630", pose: "stand", face: -1, mood: "scared", by: "cut" }] }, say: "dadi" },
      { set: 0, cam: wide, actors: { nati: [{ t: 0, pose: "stand", face: -1, mood: "worried" }, { t: 0.5, pose: "shrug" }], dadi: [{ t: 0, pose: "handsHips", face: 1, mood: "angry" }] }, say: "nati" },
      { set: 0, cam: wide, actors: { billu: [{ t: 0, at: "offLeft", pose: "stand", face: 1, mood: "happy", by: "cut" }, { t: 0.04, at: "@190,1650", walk: true }], dadi: [{ t: 0, pose: "stand", face: -1, mood: "shock" }], nati: [{ t: 0, pose: "stand", face: -1, mood: "laugh" }, { t: 0.45, pose: "cheer" }] }, say: "billu" },
    ],
  },
};
