/** Retro 3D's own sample reel: a boy, his grandfather and a game that knows them. Read by samples.ts only, so a player that shows no samples never loads it. */
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "home", time: "night" }, cast });
export const RETRO_SAMPLE = {
  title: "আট নম্বর লেভেল", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#5b4bb7", secondary: "#2f7f8f", accent: "#ffd23f", background: "#12174f" },
  voice: { provider: "edge", voiceId: "bn-BD-PradeepNeural" },
  characters: [
    { id: "rafi", name: "রাফি", gender: "male", age: "child", skin: "#b97a50", hair: "messy", hairColor: "#1f1612", top: "tshirt", topColor: "#d8432f", bottom: "shorts", bottomColor: "#2f4f8a", extras: [], build: "slim", voice: "small boy, whispering" },
    { id: "nana", name: "নানা", gender: "male", age: "old", skin: "#c08a5e", hair: "bald", hairColor: "#d8d4cc", top: "panjabi", topColor: "#2f8f7a", bottom: "lungi", bottomColor: "#7a4a8a", extras: ["glasses", "beard"], build: "average", voice: "old man, dry and calm" },
  ],
  things: [],
  scenes: [
    scene("রাত তিনটা", "তিনটায়", "রাত তিনটায় পুরনো গেমটা নিজে নিজেই চালু হলো।", "", [{ who: "rafi", mood: "worried", pose: "idle" }]),
    scene("এ তো আমাদের ঘর!", "আমাদের", "নানা! টিভির ভেতরে তো আমাদের এই ঘরটাই!", "rafi", [{ who: "rafi", mood: "shock", pose: "point" }]),
    scene("আট নম্বর লেভেল", "আট", "কতবার বলেছি, আট নম্বর লেভেলে যাবি না!", "nana", [{ who: "nana", mood: "angry", pose: "idle" }, { who: "rafi", mood: "scared", pose: "idle" }]),
    scene("হাত নাড়", "খেলছে", "এখন কেউ আমাদের নিয়ে খেলছে। হাসিমুখে হাত নাড়।", "nana", [{ who: "nana", mood: "happy", pose: "wave" }, { who: "rafi", mood: "worried", pose: "wave" }]),
  ],
};
