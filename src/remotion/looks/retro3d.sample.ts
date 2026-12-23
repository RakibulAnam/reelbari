/** Retro 3D's own sample reel: a boy, his grandfather and a game that knows them. Read by samples.ts only, so a player that shows no samples never loads it. */
import { pictureThing } from "../prop/picture";
import type { Thing } from "../schema";
const scene = (headline: string, emphasis: string, voiceover: string, speaker: string, cast: { who: string; mood: string; pose: string }[]) => ({ headline, emphasis: [emphasis], voiceover, speaker, narrated: !speaker, place: { kind: "home", time: "night" }, cast });
/** what the game shows: this very room, with the boy, his grandfather, the door and the TV in it, so there is a room in the TV in the room */
const room = pictureThing({ id: "onscreen", what: "what is on TV", height: 0.5, motion: "still", seeThrough: 0, glow: null, voice: "", parts: [] } as unknown as Thing, { kind: "screen", indoors: { wall: "#8f6f8a", floor: "#8a5a3c" }, items: [
  { what: "door", x: 0.12, y: 0.8, size: 0.62 }, { what: "tv", x: 0.5, y: 0.64, size: 0.34 },
  { what: "person", who: "nana", old: true, x: 0.33, y: 0.97, size: 0.66, look: { skin: "#c08a5e", hair: "#d8d4cc", hairStyle: "bald", top: "#2f8f7a", bottom: "#7a4a8a", long: true, glasses: true, beard: "#d8d4cc" } },
  { what: "person", who: "rafi", young: true, x: 0.72, y: 0.97, size: 0.62, look: { skin: "#b97a50", hair: "#1f1612", hairStyle: "mop", top: "#d8432f", bottom: "#2f4f8a" } },
] });
const wide = [{ t: 0, size: "wide", angle: "eye", push: 0.05 }];
const near = [{ t: 0, size: "medium", angle: "eye", push: 0.04 }];
const on = [{ t: 0, piece: "tv", on: 1 }];
export const RETRO_SAMPLE = {
  title: "আট নম্বর লেভেল", language: "bn", aspectRatio: "9:16",
  theme: { primary: "#5b4bb7", secondary: "#2f7f8f", accent: "#ffd23f", background: "#12174f" },
  voice: { provider: "edge", voiceId: "bn-BD-PradeepNeural" },
  characters: [
    { id: "rafi", name: "রাফি", gender: "male", age: "child", skin: "#b97a50", hair: "messy", hairColor: "#1f1612", top: "tshirt", topColor: "#d8432f", bottom: "shorts", bottomColor: "#2f4f8a", extras: [], build: "slim", voice: "small boy, whispering" },
    { id: "nana", name: "নানা", gender: "male", age: "old", skin: "#c08a5e", hair: "bald", hairColor: "#d8d4cc", top: "panjabi", topColor: "#2f8f7a", bottom: "lungi", bottomColor: "#7a4a8a", extras: ["glasses", "beard"], build: "average", voice: "old man, dry and calm" },
  ],
  things: [room],
  scenes: [
    scene("রাত তিনটা", "তিনটায়", "রাত তিনটায় পুরনো গেমটা নিজে নিজেই চালু হলো।", "", [{ who: "rafi", mood: "worried", pose: "idle" }]),
    scene("এ তো আমাদের ঘর!", "আমাদের", "নানা! টিভির ভেতরে তো আমাদের এই ঘরটাই!", "rafi", [{ who: "rafi", mood: "shock", pose: "point" }]),
    scene("আট নম্বর লেভেল", "আট", "কতবার বলেছি, আট নম্বর লেভেলে যাবি না!", "nana", [{ who: "nana", mood: "angry", pose: "idle" }, { who: "rafi", mood: "scared", pose: "idle" }]),
    scene("হাত নাড়", "খেলছে", "এখন কেউ আমাদের নিয়ে খেলছে। হাসিমুখে হাত নাড়।", "nana", [{ who: "nana", mood: "happy", pose: "wave" }, { who: "rafi", mood: "worried", pose: "wave" }]),
  ],
  staging: {
    seed: 8128,
    sets: [{ place: "room", light: "lit", wall: "#8f6f8a", floor: "#8a5a3c", backdrop: "none", pieces: [{ id: "tv", kind: "tv", x: 50, thing: "onscreen" }, { id: "door", kind: "door", x: 14 }], recipe: { id: "bedroom", time: 3 } }],
    shots: [
      { set: 0, cam: wide, setKeys: on, actors: { rafi: [{ t: 0, at: "@690,1620", pose: "stand", face: -1, mood: "worried", by: "cut" }, { t: 0.55, pose: "think" }] } },
      { set: 0, cam: near, setKeys: on, actors: { rafi: [{ t: 0, pose: "point", face: -1, mood: "shock" }] }, say: "rafi" },
      { set: 0, cam: wide, setKeys: on, actors: { nana: [{ t: 0, at: "offLeft", pose: "stand", face: 1, mood: "stern", by: "cut" }, { t: 0.04, at: "@330,1640", walk: true }, { t: 0.5, pose: "handsHips", mood: "angry" }], rafi: [{ t: 0, pose: "stand", face: -1, mood: "nervous" }] }, say: "nana" },
      { set: 0, cam: wide, setKeys: on, actors: { nana: [{ t: 0, pose: "stand", face: 1, mood: "deadpan" }, { t: 0.5, pose: "wave", mood: "happy" }], rafi: [{ t: 0, pose: "stand", face: -1, mood: "nervous" }, { t: 0.6, pose: "wave" }] }, say: "nana" },
    ],
  },
};
