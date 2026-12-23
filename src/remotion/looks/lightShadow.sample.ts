/** Light and Shadow's own sample reel: a boatman at midnight, and a passenger who throws no shadow. Read by samples.ts only, so a player that shows no samples never loads it. */
const DEEP = "#1c1310", scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "river", time: "night" }, cast });
const wide = [{ t: 0, size: "wide", angle: "eye", push: 0.05 }];
export const LIGHT_SHADOW_SAMPLE = {
  title: "শেষ খেয়া", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#f0a13a", secondary: "#2f6f8f", accent: "#ffcf6a", background: "#1a0f12" },
  voice: { provider: "edge", voiceId: "bn-BD-NabanitaNeural" },
  characters: [
    { id: "majhi", name: "মাঝি", gender: "male", age: "old", skin: "#8a5a3c", hair: "bald", hairColor: "#d8d2c4", top: "panjabi", topColor: "#c8622e", bottom: "lungi", bottomColor: "#2f6f8f", extras: ["beard"], build: "slim", voice: "old man, hoarse and slow" },
    { id: "meye", name: "মেয়েটি", gender: "female", age: "young", skin: "#b97a50", hair: "long", hairColor: DEEP, top: "saree", topColor: "#b8283a", bottom: "salwar", bottomColor: "#7a1f2c", extras: [], build: "slim", voice: "young woman, soft and calm" },
  ],
  things: [],
  scenes: [
    scene("মাঝরাতের ঘাট", "মাঝরাতের", "মাঝরাতে ঘাটে এসে দাঁড়াল একটা মেয়ে।", "", [{ who: "majhi", mood: "think", pose: "idle" }, { who: "meye", mood: "neutral", pose: "idle" }]),
    scene("ওপারে যাব", "ওপারে", "চাচা, আমাকে ওপারে নামিয়ে দেবেন?", "meye", [{ who: "meye", mood: "neutral", pose: "point" }, { who: "majhi", mood: "think", pose: "idle" }]),
    scene("ছায়া কই?", "ছায়া", "এ কী! তোমার তো ছায়াই পড়ে না!", "majhi", [{ who: "majhi", mood: "shock", pose: "point" }, { who: "meye", mood: "neutral", pose: "idle" }]),
    scene("আপনারও না", "আপনারও", "আপনারও তো পড়ে না, চাচা।", "meye", [{ who: "meye", mood: "laugh", pose: "idle" }, { who: "majhi", mood: "shock", pose: "idle" }]),
  ],
  staging: {
    seed: 2207,
    sets: [{ place: "outdoor", light: "night", wall: "#3a2f5a", floor: "#6a4a34", backdrop: "river", pieces: [], recipe: { id: "ghat", time: 22 } }],
    shots: [
      { set: 0, cam: wide, actors: { majhi: [{ t: 0, at: "@300,1590", pose: "stand", face: 1, mood: "think", by: "cut" }], meye: [{ t: 0, at: "offRight", pose: "stand", face: -1, mood: "neutral", by: "cut" }, { t: 0.05, at: "@790,1600", walk: true }] } },
      { set: 0, cam: wide, actors: { meye: [{ t: 0, pose: "point", face: -1, mood: "neutral" }], majhi: [{ t: 0, pose: "think", face: 1, mood: "think" }] }, say: "meye" },
      { set: 0, cam: wide, actors: { majhi: [{ t: 0, pose: "point", face: 1, mood: "shock" }], meye: [{ t: 0, pose: "stand", face: -1, mood: "neutral" }] }, say: "majhi" },
      { set: 0, cam: wide, actors: { meye: [{ t: 0, pose: "handsHips", face: -1, mood: "laugh" }], majhi: [{ t: 0, pose: "stand", face: 1, mood: "shock" }, { t: 0.4, pose: "facepalm" }] }, say: "meye" },
    ],
  },
};
