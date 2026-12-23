/** its own story: a goat, a kettle and the last cup of tea */
const GOAT = [{ shape: "blob", role: "body", x: 50, y: 64, w: 60, h: 46, rot: 0, color: "#d9cbb0", opacity: 1 }, { shape: "circle", role: "head", x: 74, y: 34, w: 30, h: 30, rot: 0, color: "#d9cbb0", opacity: 1 }, { shape: "ellipse", role: "eye", x: 78, y: 32, w: 7, h: 9, rot: 0, color: "#ffffff", opacity: 1 }];
const KETTLE = [{ shape: "ellipse", role: "body", x: 50, y: 62, w: 70, h: 64, rot: 0, color: "#c4432f", opacity: 1 }, { shape: "ellipse", role: "lid", x: 50, y: 30, w: 36, h: 14, rot: 0, color: "#e3ad3b", opacity: 1 }];
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "park", time: "day" }, cast });
const wide = [{ t: 0, size: "wide", angle: "eye", push: 0.05 }];
export const RUBBER_SAMPLE = {
  title: "শেষ কাপ চা", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#c4432f", secondary: "#4f8f88", accent: "#e3ad3b", background: "#f6e8c9" },
  voice: { provider: "edge", voiceId: "bn-BD-NabanitaNeural" },
  characters: [
    { id: "motaleb", name: "মোতালেব", gender: "male", age: "adult", skin: "#b9794f", hair: "short", hairColor: "#1f1612", top: "shirt", topColor: "#c4432f", bottom: "pants", bottomColor: "#2b2320", extras: ["moustache"], build: "stout", voice: "tea seller, loud and proud" },
    { id: "rumi", name: "রুমি", gender: "female", age: "young", skin: "#d9a06e", hair: "bun", hairColor: "#1f1612", top: "frock", topColor: "#4f8f88", bottom: "skirt", bottomColor: "#4f8f88", extras: [], build: "slim", voice: "young woman, quick" },
  ],
  things: [
    { id: "goat", what: "a goat", look: "a cream goat with a little beard", height: 0.6, motion: "walk", parts: GOAT, voice: "deep, slow, very sure of himself", creature: { words: "a cream goat with a little beard", seed: 12 } },
    { id: "kettle", what: "a red tea kettle", look: "a red tea kettle", height: 0.3, motion: "still", parts: KETTLE, prop: { words: "red tea kettle", seed: 3 } },
  ],
  scenes: [
    scene("শেষ কাপ চা", "শেষ", "মোতালেবের কেটলিতে আর এক কাপ চা আছে।", "", [{ who: "motaleb", mood: "happy", pose: "idle" }]),
    scene("ওটা আমার!", "আমার", "শেষ কাপটা আমার! আমি আগে আসছি!", "rumi", [{ who: "rumi", mood: "happy", pose: "wave" }, { who: "motaleb", mood: "worried", pose: "idle" }]),
    scene("লাইন কোথায়?", "লাইন", "লাইন তো ওই ছাগলটার পিছনে, আপা।", "motaleb", [{ who: "motaleb", mood: "neutral", pose: "point" }, { who: "rumi", mood: "shock", pose: "idle" }]),
    scene("চিনি কম", "চিনি", "আমারটায় চিনি একটু কম দিবেন।", "goat", [{ who: "motaleb", mood: "shock", pose: "idle" }]),
  ],
  staging: {
    seed: 3071,
    sets: [{ place: "outdoor", light: "day", wall: "#b9c7a6", floor: "#a3a45c", backdrop: "village", pieces: [], recipe: { id: "field", time: 11 } }],
    shots: [
      { set: 0, cam: wide, actors: { motaleb: [{ t: 0, at: "@430,1610", pose: "stand", face: 1, mood: "happy", by: "cut" }, { t: 0.5, pose: "akimbo" }] }, lays: [{ t: 0, thing: "kettle", at: "@600,1665" }] },
      { set: 0, cam: wide, actors: { motaleb: [{ t: 0, at: "@300,1610", pose: "stand", face: 1, mood: "worried", by: "cut" }], rumi: [{ t: 0, at: "@800,1620", pose: "wave", face: -1, mood: "happy", by: "cut" }] }, say: "rumi" },
      { set: 0, cam: wide, actors: { motaleb: [{ t: 0, pose: "point", face: 1, mood: "neutral" }], rumi: [{ t: 0, pose: "stand", face: -1, mood: "neutral" }, { t: 0.55, pose: "startled", mood: "shock" }] }, say: "motaleb" },
      { set: 0, cam: wide, actors: { goat: [{ t: 0, at: "@790,1640", pose: "stand", face: -1, mood: "happy", by: "cut" }], motaleb: [{ t: 0, at: "@270,1610", pose: "startled", face: 1, mood: "shock", by: "cut" }], rumi: [{ t: 0, at: "off", by: "cut" }] }, say: "goat" },
    ],
  },
};
