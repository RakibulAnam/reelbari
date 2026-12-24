/** Light and Shadow's own sample reel: a boatman at midnight, and a passenger who throws no shadow. Read by samples.ts only, so a player that shows no samples never loads it. */
const DEEP = "#1c1310", scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "river", time: "night" }, cast });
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
};
