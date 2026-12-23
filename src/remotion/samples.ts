import type { SceneTimeline, TemplateId } from "./schema";
import { SceneTimelineSchema } from "./schema";
import { LOOKS } from "./looks";
import { CLAY_SAMPLE } from "./looks/clay.sample";
import { LIGHT_SHADOW_SAMPLE } from "./looks/lightShadow.sample";
import { HALFTONE_COMIC_SAMPLE } from "./looks/halftoneComic.sample";
import { RETRO_SAMPLE } from "./looks/retro3d.sample";
import { RUBBER_SAMPLE } from "./looks/rubberHose.sample";


const raw: Partial<Record<TemplateId, object>> = {
  "stickman": {"title": "এক টাকার জাদু", "language": "bn", "template": "stickman", "aspectRatio": "9:16", "theme": {"primary": "#e2453c", "secondary": "#3f7fd6", "accent": "#f2c230", "background": "#f7f2e6"}, "voice": {"provider": "edge", "voiceId": "bn-BD-PradeepNeural"}, "characters": [{"id": "rafi", "name": "রাফি", "gender": "male", "age": "child", "skin": "#c98a5e", "hair": "short", "hairColor": "#1d1b1a", "top": "tshirt", "topColor": "#e2453c", "bottom": "shorts", "bottomColor": "#3b3f52", "extras": [], "build": "average", "voice": "cheeky boy, fast"}, {"id": "tia", "name": "টিয়া", "gender": "female", "age": "child", "skin": "#e8bf98", "hair": "bob", "hairColor": "#1d1b1a", "top": "dress", "topColor": "#3f7fd6", "bottom": "skirt", "bottomColor": "#3f7fd6", "extras": [], "build": "slim", "voice": "calm clever girl"}], "scenes": [{"headline": "আজও চিপস!", "speaker": "rafi", "emphasis": ["চিপস"], "voiceover": "আজও টাকাটা দিয়ে চিপস কিনব!", "place": {"kind": "street", "time": "day"}, "cast": [{"who": "rafi", "mood": "excited", "pose": "hold"}, {"who": "tia", "mood": "neutral", "pose": "idle"}], "props": [{"id": "coin", "kind": "coins", "at": "hand:rafi"}], "actions": [{"who": "rafi", "do": "enter-left", "at": 0}, {"who": "rafi", "do": "jump", "at": 0.5}]}, {"headline": "এক টাকা রোজ", "speaker": "tia", "emphasis": ["রোজ"], "voiceover": "আমি রোজ এক টাকা বোতলে রাখি।", "place": {"kind": "home", "time": "night"}, "cast": [{"who": "tia", "mood": "happy", "pose": "hold"}], "props": [{"id": "jar", "kind": "bottle", "at": "hand:tia"}, {"id": "t", "kind": "table", "at": "right"}], "cards": [{"kind": "number", "text": "১ টাকা", "who": "tia", "at": 0.55}]}, {"headline": "মাত্র এক টাকা?", "speaker": "rafi", "emphasis": ["এক"], "voiceover": "মাত্র এক টাকায় কী হবে? হা হা!", "place": {"kind": "classroom", "time": "day"}, "cast": [{"who": "rafi", "mood": "laugh", "pose": "idle"}, {"who": "tia", "mood": "sly", "pose": "hips"}], "actions": [{"who": "rafi", "do": "cheer", "at": 0.4}]}, {"headline": "এক বছর পর", "speaker": "tia", "emphasis": ["বছর"], "voiceover": "এক বছর পর বোতলটা ভরে গেল।", "place": {"kind": "home", "time": "golden"}, "cast": [{"who": "tia", "mood": "excited", "pose": "armsup"}], "props": [{"id": "jar", "kind": "bottle", "at": "hand:tia", "size": 1.6}], "cards": [{"kind": "number", "text": "৩৬৫", "who": "tia", "at": 0.45}]}, {"headline": "মেলায় সাইকেল", "speaker": "rafi", "emphasis": ["সাইকেল"], "voiceover": "কী! তুই মেলা থেকে সাইকেল কিনেছিস?", "place": {"kind": "market", "time": "day"}, "cast": [{"who": "rafi", "mood": "shock", "pose": "scared"}, {"who": "tia", "mood": "happy", "pose": "idle"}], "props": [{"id": "bike", "kind": "bicycle", "at": "right"}], "actions": [{"who": "rafi", "do": "react", "at": 0.15}], "cards": [{"kind": "icon", "icon": "question", "who": "rafi", "at": 0.5}]}, {"headline": "চল, ঘুরি!", "speaker": "tia", "emphasis": ["ঘুরি"], "voiceover": "চিপস শেষ, সাইকেল রয়ে যায়। চল, একসাথে ঘুরি!", "place": {"kind": "park", "time": "golden"}, "cast": [{"who": "tia", "mood": "laugh", "pose": "wave"}, {"who": "rafi", "mood": "happy", "pose": "idle"}], "actions": [{"who": "rafi", "do": "run-to", "to": "tia", "at": 0.3}], "cards": [{"kind": "icon", "icon": "heart", "who": "rafi", "at": 0.6}]}]},
  "notebookDoodle": {"title": "রোজ বিশ মিনিট", "language": "bn", "template": "notebookDoodle", "aspectRatio": "9:16", "theme": {"primary": "#2f5fc6", "secondary": "#e8434b", "accent": "#ffd23f", "background": "#fbf6ea"}, "voice": {"provider": "edge", "voiceId": "bn-BD-NabanitaNeural"}, "characters": [{"id": "mina", "name": "মিনা", "gender": "female", "age": "young", "skin": "#e8bf98", "hair": "long", "hairColor": "#3a2a20", "top": "kameez", "topColor": "#ff8a5a", "bottom": "salwar", "bottomColor": "#f2c230", "extras": ["bag"], "build": "slim", "voice": "calm, steady girl"}, {"id": "raju", "name": "রাজু", "gender": "male", "age": "young", "skin": "#c98a5e", "hair": "short", "hairColor": "#2a1a12", "top": "shirt", "topColor": "#5ac46a", "bottom": "pants", "bottomColor": "#5a7ad8", "extras": ["glasses"], "build": "average", "voice": "jokey boy who panics"}], "scenes": [{"headline": "এক মাস বাকি", "speaker": "raju", "emphasis": ["মাস"], "voiceover": "পরীক্ষার এখনো এক মাস বাকি, এখন কে পড়ে!", "place": {"kind": "park", "time": "day"}, "cast": [{"who": "raju", "mood": "laugh", "pose": "idle"}, {"who": "mina", "mood": "think", "pose": "hold"}], "props": [{"id": "ball", "kind": "ball", "at": "hand:raju"}, {"id": "bk", "kind": "book", "at": "hand:mina"}], "actions": [{"who": "raju", "do": "enter-left", "at": 0}, {"who": "raju", "do": "cheer", "at": 0.5}]}, {"headline": "রোজ বিশ মিনিট", "speaker": "mina", "emphasis": ["বিশ"], "voiceover": "আমি রোজ মাত্র বিশ মিনিট পড়ি, এর বেশি না।", "place": {"kind": "home", "time": "night"}, "cast": [{"who": "mina", "mood": "happy", "pose": "type"}], "props": [{"id": "desk", "kind": "desk", "at": "right"}, {"id": "clock", "kind": "clock", "at": "back"}], "cards": [{"kind": "number", "text": "২০ মিনিট", "who": "mina", "at": 0.5}]}, {"headline": "শেষ রাতের পড়া", "speaker": "raju", "emphasis": ["শেষ"], "voiceover": "পরীক্ষার আগের রাতে পুরো বই একসাথে? মাথা ঘুরছে!", "place": {"kind": "home", "time": "night"}, "cast": [{"who": "raju", "mood": "scared", "pose": "scared"}], "props": [{"id": "bks", "kind": "book", "at": "hand:raju", "size": 1.5}], "actions": [{"who": "raju", "do": "fall", "at": 0.55}]}, {"headline": "পরীক্ষার হল", "speaker": "mina", "emphasis": ["সহজ"], "voiceover": "প্রশ্ন দেখে মনে হলো, এ তো সহজ!", "place": {"kind": "classroom", "time": "day"}, "cast": [{"who": "mina", "mood": "excited", "pose": "idle"}, {"who": "raju", "mood": "worried", "pose": "think"}], "props": [{"id": "paper", "kind": "letter", "at": "hand:mina"}], "cards": [{"kind": "icon", "icon": "check", "who": "mina", "at": 0.45}, {"kind": "icon", "icon": "question", "who": "raju", "at": 0.6}]}, {"headline": "অল্প, কিন্তু রোজ", "subtext": "২০ মিনিট × ৩০ দিন = ১০ ঘণ্টা", "emphasis": ["রোজ"], "voiceover": "অল্প অল্প করে রোজ পড়লে, এক মাসে দশ ঘণ্টা হয়ে যায়।", "doodle": "clock"}]},
  "flatCartoon": {"title": "পিন চাইলেই সাবধান", "language": "bn", "template": "flatCartoon", "aspectRatio": "9:16", "theme": {"primary": "#E8A13B", "secondary": "#3FA796", "accent": "#F2C230", "background": "#F6EFD8"}, "voice": {"provider": "edge", "voiceId": "bn-BD-PradeepNeural"}, "characters": [{"id": "karim", "name": "করিম", "gender": "male", "age": "adult", "skin": "#C98B5E", "hair": "short", "hairColor": "#1f1612", "top": "shirt", "topColor": "#5B7DB1", "bottom": "lungi", "bottomColor": "#3FA796", "extras": ["moustache"], "build": "stout", "voice": "trusting middle-aged man"}, {"id": "shila", "name": "শিলা", "gender": "female", "age": "young", "skin": "#D9A273", "hair": "long", "hairColor": "#2a1a12", "top": "kameez", "topColor": "#E8434B", "bottom": "salwar", "bottomColor": "#F4E3C1", "extras": [], "build": "slim", "voice": "quick, sharp young woman"}], "scenes": [{"headline": "অচেনা কল", "speaker": "karim", "emphasis": ["ব্লক"], "voiceover": "হ্যালো? আমার অ্যাকাউন্ট নাকি ব্লক হয়ে যাবে!", "place": {"kind": "shop", "time": "day"}, "cast": [{"who": "karim", "mood": "worried", "pose": "idle"}, {"who": "shila", "mood": "neutral", "pose": "idle"}], "props": [{"id": "ph", "kind": "phone", "at": "hand:karim"}, {"id": "tea", "kind": "cup", "at": "center"}, {"id": "t", "kind": "table", "at": "center"}], "actions": [{"who": "karim", "do": "phone", "at": 0.1}]}, {"headline": "পিন চাইছে!", "speaker": "karim", "emphasis": ["পিন"], "voiceover": "ওরা বলছে পিনটা বললেই ঠিক করে দেবে।", "place": {"kind": "shop", "time": "day"}, "cast": [{"who": "karim", "mood": "think", "pose": "hold"}, {"who": "shila", "mood": "shock", "pose": "idle"}], "props": [{"id": "ph", "kind": "phone", "at": "hand:karim"}], "actions": [{"who": "shila", "do": "react", "at": 0.5}], "cards": [{"kind": "icon", "icon": "warning", "who": "shila", "at": 0.6}]}, {"headline": "থামুন!", "speaker": "shila", "emphasis": ["কখনো"], "voiceover": "থামুন চাচা! কোম্পানি কখনো ফোনে পিন চায় না।", "place": {"kind": "shop", "time": "day"}, "cast": [{"who": "shila", "mood": "angry", "pose": "point"}, {"who": "karim", "mood": "shock", "pose": "idle"}], "actions": [{"who": "shila", "do": "run-to", "to": "karim", "at": 0.05}, {"who": "shila", "do": "point", "to": "karim", "at": 0.45}]}, {"headline": "কল কেটে দিন", "speaker": "shila", "emphasis": ["কেটে"], "voiceover": "কল কেটে দিন, আর হেল্পলাইনে নিজে ফোন করুন।", "place": {"kind": "street", "time": "golden"}, "cast": [{"who": "shila", "mood": "happy", "pose": "idle"}, {"who": "karim", "mood": "think", "pose": "hold"}], "props": [{"id": "ph", "kind": "phone", "at": "hand:karim"}], "cards": [{"kind": "label", "text": "পিন = গোপন", "who": "shila", "at": 0.5}]}, {"headline": "টাকা বাঁচল", "speaker": "karim", "emphasis": ["বাঁচল"], "voiceover": "বাঁচালে মা! আজ থেকে পিন শুধু আমার মাথায়।", "place": {"kind": "home", "time": "night"}, "cast": [{"who": "karim", "mood": "laugh", "pose": "armsup"}, {"who": "shila", "mood": "happy", "pose": "idle"}], "actions": [{"who": "karim", "do": "cheer", "at": 0.3}], "cards": [{"kind": "icon", "icon": "check", "who": "karim", "at": 0.55}]}]},
  "toonWorld": {
    "title": "এক কাপ চায়ের চাকরি",
    "language": "bn",
    "template": "toonWorld",
    "aspectRatio": "9:16",
    "theme": {
      "primary": "#e8a33c",
      "secondary": "#2f6a43",
      "accent": "#ffd23f",
      "background": "#1b2440"
    },
    "voice": {
      "provider": "edge",
      "voiceId": "bn-BD-PradeepNeural"
    },
    "characters": [
      {
        "id": "rafiq",
        "name": "রফিক",
        "gender": "male",
        "age": "young",
        "skin": "#c98b5e",
        "hair": "short",
        "hairColor": "#1f1612",
        "top": "panjabi",
        "topColor": "#2f8f8a",
        "bottom": "pants",
        "bottomColor": "#2b2f45",
        "extras": [
          "beard"
        ],
        "build": "slim",
        "voice": "warm young man, quick and hopeful"
      },
      {
        "id": "chacha",
        "name": "চাচা",
        "gender": "male",
        "age": "old",
        "skin": "#b97f55",
        "hair": "grey",
        "top": "shirt",
        "topColor": "#f1ede2",
        "bottom": "lungi",
        "bottomColor": "#3f5fa8",
        "extras": [
          "glasses",
          "moustache"
        ],
        "build": "stout",
        "voice": "elderly tea seller, slow and kind"
      },
      {
        "id": "nadia",
        "name": "নাদিয়া",
        "gender": "female",
        "age": "adult",
        "skin": "#d9a273",
        "hair": "hijab",
        "top": "kameez",
        "topColor": "#8c3b6a",
        "bottom": "salwar",
        "bottomColor": "#f2d16b",
        "extras": [],
        "build": "average",
        "voice": "confident manager, crisp and warm"
      }
    ],
    "scenes": [
      {
        "headline": "প্রতিদিন সকালে",
        "voiceover": "প্রতিদিন সকালে রফিক একই চায়ের দোকানে যায়।",
        "durationSec": 4.5,
        "place": {
          "kind": "street",
          "time": "day",
          "palette": {
            "main": "#e0b070",
            "second": "#2f6a43",
            "accent": "#d9534f"
          },
          "detail": "চাচার চা"
        },
        "cast": [
          {
            "who": "rafiq",
            "mood": "happy",
            "pose": "idle"
          }
        ],
        "speaker": "rafiq",
        "shots": [
          {
            "size": "wide",
            "move": "crane-down",
            "on": "",
            "at": 0
          },
          {
            "size": "medium",
            "move": "glide-right",
            "on": "rafiq",
            "at": 0.45
          }
        ],
        "actions": [
          {
            "who": "rafiq",
            "do": "enter-left",
            "to": "",
            "at": 0
          }
        ]
      },
      {
        "headline": "চাচার পরামর্শ",
        "voiceover": "চাচা বললেন, চাকরি খুঁজছ? আগে নিজের সিভিটা ঠিক করো!",
        "durationSec": 5.5,
        "place": {
          "kind": "shop",
          "time": "day",
          "palette": {
            "main": "#f4e1c1",
            "second": "#a8552f",
            "accent": "#e2453c"
          },
          "detail": "চাচার চা"
        },
        "cast": [
          {
            "who": "chacha",
            "mood": "think",
            "pose": "point"
          },
          {
            "who": "rafiq",
            "mood": "worried",
            "pose": "idle"
          }
        ],
        "speaker": "chacha",
        "props": [
          {
            "id": "tea",
            "kind": "cup",
            "at": "hand:chacha",
            "size": 1.4
          }
        ],
        "shots": [
          {
            "size": "ots",
            "move": "glide-left",
            "on": "chacha",
            "at": 0
          },
          {
            "size": "close",
            "move": "push",
            "on": "chacha",
            "at": 0.5
          }
        ],
        "actions": [
          {
            "who": "chacha",
            "do": "point",
            "to": "rafiq",
            "at": 0.55
          }
        ],
        "cards": [
          {
            "kind": "bubble",
            "text": "সিভি ঠিক করো!",
            "who": "chacha",
            "at": 0.55
          }
        ]
      },
      {
        "headline": "ইন্টারভিউ",
        "voiceover": "এক সপ্তাহ পর ইন্টারভিউ। নাদিয়া আপা সিভি দেখে অবাক।",
        "durationSec": 5,
        "place": {
          "kind": "office",
          "time": "golden",
          "palette": {
            "main": "#dfe6ee",
            "second": "#3d5a80",
            "accent": "#f2b134"
          },
          "detail": "ইন্টারভিউ"
        },
        "cast": [
          {
            "who": "nadia",
            "mood": "shock",
            "pose": "idle"
          },
          {
            "who": "rafiq",
            "mood": "worried",
            "pose": "idle"
          }
        ],
        "speaker": "nadia",
        "props": [
          {
            "id": "laptop",
            "kind": "laptop",
            "at": "center"
          },
          {
            "id": "desk",
            "kind": "desk",
            "at": "center",
            "color": "#c9b79a"
          }
        ],
        "shots": [
          {
            "size": "wide",
            "move": "orbit-right",
            "on": "",
            "at": 0
          },
          {
            "size": "insert",
            "move": "push",
            "on": "laptop",
            "at": 0.35
          },
          {
            "size": "close",
            "move": "whip",
            "on": "nadia",
            "at": 0.6
          }
        ],
        "actions": [
          {
            "who": "nadia",
            "do": "react",
            "to": "",
            "at": 0.62
          }
        ],
        "cards": [
          {
            "kind": "icon",
            "icon": "question",
            "who": "rafiq",
            "at": 0.3
          }
        ]
      },
      {
        "headline": "চাকরি হয়ে গেল!",
        "voiceover": "আর সেই রাতে, চাচার দোকানে রফিক সবার জন্য চা কিনল।",
        "durationSec": 5.5,
        "place": {
          "kind": "rooftop",
          "time": "night",
          "palette": {
            "main": "#c9c3b8",
            "second": "#3f6fb5",
            "accent": "#ffd23f"
          },
          "detail": ""
        },
        "cast": [
          {
            "who": "rafiq",
            "mood": "excited",
            "pose": "cheer"
          },
          {
            "who": "chacha",
            "mood": "happy",
            "pose": "idle"
          }
        ],
        "speaker": "rafiq",
        "shots": [
          {
            "size": "medium",
            "move": "push",
            "on": "rafiq",
            "at": 0
          },
          {
            "size": "wide",
            "move": "crane-up",
            "on": "",
            "at": 0.55
          }
        ],
        "actions": [
          {
            "who": "rafiq",
            "do": "jump",
            "to": "",
            "at": 0.15
          },
          {
            "who": "chacha",
            "do": "cheer",
            "to": "",
            "at": 0.3
          }
        ],
        "cards": [
          {
            "kind": "number",
            "text": "চাকরি ✓",
            "who": "rafiq",
            "at": 0.2
          }
        ]
      }
    ]
  },
  clay: CLAY_SAMPLE,
  lightShadow: LIGHT_SHADOW_SAMPLE,
  halftoneComic: HALFTONE_COMIC_SAMPLE,
  rubberHose: RUBBER_SAMPLE,
  retro3d: RETRO_SAMPLE,
};

export const SAMPLE_TIMELINES = Object.fromEntries(
  // a style with no sample of its own plays the story of the style it names (looks/<id>.ts), in its own look
  [...new Set([...Object.keys(raw), ...Object.keys(LOOKS)] as TemplateId[])].map((id) => LOOKS[id]).map((l) => [l.id, SceneTimelineSchema.parse({ ...(l.sample ?? raw[l.id] ?? raw[l.sampleOf]), template: l.id })]),
) as Record<TemplateId, SceneTimeline>;

/**
 * The samples in English, string for string (titles, names, headlines, lines, emphasis words and card text), so an
 * English reel that falls back to its style's sample is spoken and captioned in English, not Bangla.
 */
const EN: Record<string, string> = {
  // the quilt
  "উড়ে যাওয়া পাখি": "The bird that flew away", "দাদি": "Grandma", "পুতুল": "Putul", "দাদির কাঁথা": "Grandma's quilt", "দাদি সারা শীত একটা কাঁথা সেলাই করলেন।": "Grandma stitched one quilt all winter.", "কাঁথা": "quilt", "পাখিটা কোথায়?": "Where is the bird?", "দাদি, কাঁথার লাল পাখিটা কোথায় গেল?": "Grandma, where did the red bird on the quilt go?", "পাখি": "bird", "ওই যে!": "There!", "ওই যে! শেষ ফোঁড়টা দিতে ভুলে গেছি।": "There it is! I forgot the last stitch.", "ওই": "There", "উড়তে দাও": "Let it fly", "থাক দাদি, ও উড়ুক।": "Leave it, Grandma. Let it fly.", "উড়তে": "fly",
  "এক টাকার জাদু": "The One-Taka Trick", "রাফি": "Rafi", "টিয়া": "Tia",
  "আজও চিপস!": "Chips again!", "চিপস": "chips", "আজও টাকাটা দিয়ে চিপস কিনব!": "I'm buying chips with my coin again today!",
  "এক টাকা রোজ": "One taka a day", "রোজ": "every", "আমি রোজ এক টাকা বোতলে রাখি।": "I put one taka in a bottle every day.", "১ টাকা": "1 taka",
  "মাত্র এক টাকা?": "Just one taka?", "এক": "one", "মাত্র এক টাকায় কী হবে? হা হা!": "What can one taka do? Ha ha!",
  "এক বছর পর": "One year later", "বছর": "year", "এক বছর পর বোতলটা ভরে গেল।": "One year later, the bottle was full.", "৩৬৫": "365",
  "মেলায় সাইকেল": "A bicycle at the fair", "সাইকেল": "bicycle", "কী! তুই মেলা থেকে সাইকেল কিনেছিস?": "What! You bought a bicycle at the fair?",
  "চল, ঘুরি!": "Let's ride!", "ঘুরি": "ride", "চিপস শেষ, সাইকেল রয়ে যায়। চল, একসাথে ঘুরি!": "Chips run out, a bicycle stays. Come on, let's ride together!",
  "রোজ বিশ মিনিট": "Twenty Minutes a Day", "মিনা": "Mina", "রাজু": "Raju",
  "এক মাস বাকি": "A month to go", "মাস": "month", "পরীক্ষার এখনো এক মাস বাকি, এখন কে পড়ে!": "The exam is a month away, who studies now!",
  "বিশ": "twenty", "আমি রোজ মাত্র বিশ মিনিট পড়ি, এর বেশি না।": "I study just twenty minutes every day, no more.", "২০ মিনিট": "20 minutes",
  "শেষ রাতের পড়া": "The night before", "শেষ": "whole", "পরীক্ষার আগের রাতে পুরো বই একসাথে? মাথা ঘুরছে!": "The whole book the night before the exam? My head is spinning!",
  "পরীক্ষার হল": "The exam hall", "সহজ": "easy", "প্রশ্ন দেখে মনে হলো, এ তো সহজ!": "One look at the questions: this is easy!",
  "অল্প, কিন্তু রোজ": "A little, every day", "২০ মিনিট × ৩০ দিন = ১০ ঘণ্টা": "20 min × 30 days = 10 hours",
  "অল্প অল্প করে রোজ পড়লে, এক মাসে দশ ঘণ্টা হয়ে যায়।": "A little every day adds up to ten hours in a month.",
  "পিন চাইলেই সাবধান": "If They Ask for Your PIN", "করিম": "Karim", "শিলা": "Shila",
  "অচেনা কল": "A strange call", "ব্লক": "blocked", "হ্যালো? আমার অ্যাকাউন্ট নাকি ব্লক হয়ে যাবে!": "Hello? My account is going to be blocked?",
  "পিন চাইছে!": "They want the PIN!", "পিন": "PIN", "ওরা বলছে পিনটা বললেই ঠিক করে দেবে।": "They say they'll fix it if I tell them my PIN.",
  "থামুন!": "Stop!", "কখনো": "never", "থামুন চাচা! কোম্পানি কখনো ফোনে পিন চায় না।": "Stop, uncle! The company never asks for your PIN on the phone.",
  "কল কেটে দিন": "Hang up", "কেটে": "Hang", "কল কেটে দিন, আর হেল্পলাইনে নিজে ফোন করুন।": "Hang up, and call the helpline yourself.", "পিন = গোপন": "PIN = secret",
  "টাকা বাঁচল": "Money saved", "বাঁচল": "saved", "বাঁচালে মা! আজ থেকে পিন শুধু আমার মাথায়।": "You saved me! From today my PIN stays in my head.",
  "এক কাপ চায়ের চাকরি": "A Job Over a Cup of Tea", "রফিক": "Rafiq", "চাচা": "Chacha", "নাদিয়া": "Nadia",
  "প্রতিদিন সকালে": "Every morning", "প্রতিদিন সকালে রফিক একই চায়ের দোকানে যায়।": "Every morning, Rafiq goes to the same tea stall.", "চাচার চা": "Chacha's tea",
  "চাচার পরামর্শ": "Chacha's advice", "চাচা বললেন, চাকরি খুঁজছ? আগে নিজের সিভিটা ঠিক করো!": "Chacha said: looking for a job? Fix your CV first!", "সিভি ঠিক করো!": "Fix your CV!",
  "ইন্টারভিউ": "The interview", "এক সপ্তাহ পর ইন্টারভিউ। নাদিয়া আপা সিভি দেখে অবাক।": "A week later, the interview. Nadia is amazed by the CV.",
  "চাকরি হয়ে গেল!": "Got the job!", "আর সেই রাতে, চাচার দোকানে রফিক সবার জন্য চা কিনল।": "And that night, at Chacha's stall, Rafiq bought tea for everyone.", "চাকরি ✓": "Job ✓",
};

const BANGLA = /[ঀ-৿]/;
function toEnglish(v: unknown): unknown {
  if (typeof v === "string") return BANGLA.test(v) ? (EN[v] ?? v) : v;
  if (Array.isArray(v)) return v.map(toEnglish);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "voiceId" ? x : toEnglish(x)]));
  return v;
}

/** The style's sample story in the reel's language (the English version uses an English voice). */
export function sampleFor(template: TemplateId, language: "bn" | "en"): SceneTimeline {
  if (language !== "en") return SAMPLE_TIMELINES[template];
  const t = toEnglish(SAMPLE_TIMELINES[template]) as SceneTimeline;
  return { ...t, language: "en", voice: { ...t.voice, voiceId: /Nabanita/.test(t.voice.voiceId) ? "en-US-AriaNeural" : "en-US-GuyNeural" } };
}
