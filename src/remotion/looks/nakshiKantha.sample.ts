/** its own story: a grandmother's quilt, a girl, and the bird that would not stay sewn */
const BIRD = [{ shape: "blob", role: "body", x: 48, y: 56, w: 56, h: 40, rot: 0, color: "#c8372f", opacity: 1 }, { shape: "circle", role: "head", x: 76, y: 34, w: 28, h: 28, rot: 0, color: "#c8372f", opacity: 1 }, { shape: "ellipse", role: "eye", x: 80, y: 32, w: 7, h: 9, rot: 0, color: "#ffffff", opacity: 1 }];
const QUILT = [{ shape: "rect", role: "body", x: 50, y: 55, w: 84, h: 60, rot: 0, color: "#f3e3c0", opacity: 1 }, { shape: "rect", role: "band", x: 50, y: 78, w: 84, h: 10, rot: 0, color: "#c8372f", opacity: 1 }];
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "park", time: "day" }, cast });
const wide = [{ t: 0, size: "wide", angle: "eye", push: 0.05 }];
export const KANTHA_SAMPLE = {
  title: "উড়ে যাওয়া পাখি", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#b3262e", secondary: "#2f4a86", accent: "#e0a030", background: "#f1e5cb" },
  voice: { provider: "edge", voiceId: "bn-BD-NabanitaNeural" },
  characters: [
    { id: "dadi", name: "দাদি", gender: "female", age: "old", skin: "#b9794f", hair: "bun", hairColor: "#d8d2c8", top: "sari", topColor: "#b3262e", bottom: "sari", bottomColor: "#b3262e", extras: ["glasses"], build: "stout", voice: "grandmother, slow, warm, a smile in it" },
    { id: "putul", name: "পুতুল", gender: "female", age: "child", skin: "#c98a5e", hair: "ponytail", hairColor: "#1f1612", top: "frock", topColor: "#2f7d6b", bottom: "skirt", bottomColor: "#2f7d6b", extras: [], build: "slim", voice: "little girl, curious" },
  ],
  things: [
    { id: "pakhi", what: "a red bird", look: "a round red bird with a gold beak", height: 0.42, motion: "hop", parts: BIRD, voice: "small and cheeky", creature: { words: "a round red bird with a gold beak", seed: 7 } },
    { id: "kantha", what: "a folded quilt", look: "a cream quilt with a red border", height: 0.32, motion: "still", parts: QUILT, prop: { words: "folded quilt", seed: 4 } },
  ],
  scenes: [
    scene("দাদির কাঁথা", "কাঁথা", "দাদি সারা শীত একটা কাঁথা সেলাই করলেন।", "", [{ who: "dadi", mood: "happy", pose: "idle" }]),
    scene("পাখিটা কোথায়?", "পাখি", "দাদি, কাঁথার লাল পাখিটা কোথায় গেল?", "putul", [{ who: "putul", mood: "worried", pose: "idle" }, { who: "dadi", mood: "neutral", pose: "idle" }]),
    scene("ওই যে!", "ওই", "ওই যে! শেষ ফোঁড়টা দিতে ভুলে গেছি।", "dadi", [{ who: "dadi", mood: "laugh", pose: "point" }, { who: "putul", mood: "shock", pose: "idle" }]),
    scene("উড়তে দাও", "উড়তে", "থাক দাদি, ও উড়ুক।", "putul", [{ who: "putul", mood: "happy", pose: "cheer" }, { who: "dadi", mood: "happy", pose: "idle" }]),
  ],
  staging: {
    seed: 4117,
    sets: [{ place: "outdoor", light: "day", wall: "#e9dcc0", floor: "#86a552", backdrop: "village", pieces: [], recipe: { id: "village", time: 10 } }],
    shots: [
      { set: 0, cam: wide, actors: { dadi: [{ t: 0, at: "@430,1610", pose: "stand", face: 1, mood: "happy", by: "cut" }] }, lays: [{ t: 0, thing: "kantha", at: "@800,1650" }] },
      { set: 0, cam: wide, actors: { putul: [{ t: 0, at: "@330,1650", pose: "stand", face: 1, mood: "worried", by: "cut" }], dadi: [{ t: 0, at: "@740,1610", pose: "stand", face: -1, mood: "neutral", by: "cut" }] }, say: "putul" },
      { set: 0, cam: wide, actors: { dadi: [{ t: 0, at: "@330,1610", pose: "stand", face: 1, mood: "laugh", by: "cut" }, { t: 0.1, pose: "point" }], putul: [{ t: 0, at: "@610,1660", pose: "stand", face: 1, mood: "shock", by: "cut" }], pakhi: [{ t: 0, at: "@890,1600", pose: "stand", face: -1, mood: "happy", by: "cut" }] }, say: "dadi" },
      { set: 0, cam: wide, actors: { putul: [{ t: 0, at: "@620,1660", pose: "stand", face: 1, mood: "happy", by: "cut" }, { t: 0.15, pose: "cheer" }], dadi: [{ t: 0, at: "@300,1610", pose: "stand", face: 1, mood: "happy", by: "cut" }], pakhi: [{ t: 0, at: "@880,1590", pose: "stand", face: 1, mood: "happy", by: "cut" }] }, say: "putul" },
    ],
  },
};
