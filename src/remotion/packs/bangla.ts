import { ADULTS, F, FOG, G, GROWN, IN_DEPTH, S, SHELL, SKY, far, ground, near, prop, recipe, row, wallBits } from "./kit";
import type { Pack } from "./types";

/**
 * Bangla P1 packs (MASTER item 35, §3.1–3.2; 01 §3.1; AUDIT rounds): workplaces, institutions and landscapes the
 * P0 kit lacks. Each is data in the nine columns of §3.1 plus respect notes and review status.
 *
 * Respect first (MASTER §3.3): real disasters (factory collapses, cyclones, launch sinkings) appear only as unnamed
 * `tragedy` at `grave` tone (rule 38); workers are drawn as skilled people with dignity, never as pity or a
 * punchline (rules 9, 28); the tea-garden and char packs touch communities with their own identities, so their
 * people-centred parts are "reviewer sign-off pending" (rule 49) while the places work now; courts draw no real
 * emblem (rule 44) and no real judge (rule 26); jatra is a living folk theatre, shown with affection.
 */
const P = (p: Pack): Pack => p;
const NONE = { status: "none" as const, note: "no named cultural reviewer required; the owner's checklist applies (rule 42)" };

export const BANGLA_PACKS: Pack[] = [
  // ══ garment factory floor ══
  P({
    id: "garment_factory", kind: "bangla", name: { en: "garment factory floor", bn: "গার্মেন্টস কারখানা" }, era: "now", years: { from: 1985, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["garment", "garments", "garment factory", "sewing floor", "rmg", "factory floor", "গার্মেন্টস", "গার্মেন্ট", "পোশাক কারখানা", "কারখানা"],
    places: [recipe({
      id: "garment_factory", name: { en: "garment factory floor", bn: "গার্মেন্টস কারখানার ফ্লোর" }, group: "interior", outdoor: false, tags: ["factory", "garment", "work", "workers"],
      words: ["garment factory", "garments factory", "sewing floor", "factory floor", "rmg", "গার্মেন্টস", "গার্মেন্টস কারখানা", "পোশাক কারখানা", "সেলাই ফ্লোর"],
      says: "a bright factory floor: rows of sewing machines under tube lights, cut-cloth bundles, an hourly target board, fans and a fire-exit sign",
      depth: IN_DEPTH, defaults: { wealth: "modest", year: 2024 },
      layers: {
        ...SHELL(["wall_concrete", "wall_plaster"], ["floor_tile", "floor_red_cement"]),
        mid: [S("window_glass", { p: 0.6, x: [0.72, 0.88], y: F - 520, s: [0.7, 0.75], o: { view: "city" } }), S("production_board", { x: [0.12, 0.26], y: F - 380, s: [0.9, 1] }), S("sewing_line", { x: [0.5, 0.5], y: F - 10, w: 1080, s: [0.78, 0.78] }), S("sewing_line", { x: [0.5, 0.5], y: F + 110, w: 1180, s: [1, 1] }), S("tube_light", { n: [2, 3], x: [0.1, 0.9], y: F - 990, gap: true }), wallBits(["wall_clock", "notice_board"], [1, 1])],
        near: [near(["cloth_bundles"], { n: [1, 2], y: [F + 260, F + 320] })],
        framers: [S("ceiling_fan", { n: [1, 2], x: [0.25, 0.75], y: 110 })],
      },
      pal: { wall: ["#e8ecee", "#f0eee6", "#e0e8e4"], floor: ["#c8ccd0", "#b8bcc0"] },
    })],
    costumes: [
      row("garment_factory", { id: "gf_operator", label: "machine operator's kameez, orna tied back, ID card", bn: "অপারেটরের পোশাক", silhouette: "salwar", who: "female", ages: ["young", "adult", "middle"], years: [1985, 2100], top: G("knee", "straight", "own", "floral", "long", "second"), bottom: G("ankle", "fitted", "second"), headwear: ["orna_head", "none"], shoes: "sandal", old: { top: "kameez", bottom: "salwar" }, roles: { en: "operator|sewing|worker|machinist", bn: ["অপারেটর", "শ্রমিক", "কর্মী", "সেলাই"] }, everyday: true }),
      row("garment_factory", { id: "gf_helper", label: "helper's shirt and trousers with a measuring tape", bn: "হেল্পারের পোশাক", silhouette: "shirt_pant", who: "male", ages: ["teen", "young", "adult"], years: [1985, 2100], top: G("hip", "straight", "own", "checks", "short", "light"), bottom: G("ankle", "straight", "trouser"), shoes: "sandal", old: { top: "shirt", bottom: "pants" }, roles: { en: "helper|cutter|ironing|iron man", bn: ["হেল্পার", "কাটিং", "আয়রন"] }, everyday: true }),
      row("garment_factory", { id: "gf_supervisor", label: "line supervisor's formal shirt, ID lanyard", bn: "সুপারভাইজারের পোশাক", silhouette: "shirt_pant", who: "any", ages: ADULTS, years: [1985, 2100], top: G("hip", "fitted", "own", "plain", "long"), bottom: G("ankle", "straight", "dark"), shoes: "shoes", old: { top: "shirt", bottom: "pants" }, roles: { en: "supervisor|line chief|manager|in ?charge|qc|quality", bn: ["সুপারভাইজার", "লাইন চিফ", "ম্যানেজার"] } }),
    ],
    props: [
      prop("pack_sewing_machine", "industrial sewing machine", "সেলাই মেশিন", "industrial machine|factory machine|lockstitch", "sewing_machine"),
      prop("pack_cut_pieces", "bundle of cut pieces", "কাটা কাপড়ের বান্ডিল", "bundle|cut pieces|fabric bundle|বান্ডিল", "clothes_stack"),
      prop("pack_id_card", "worker's ID card", "আইডি কার্ড", "id card|card|লাইসেন্স কার্ড|আইডি", "certificate", { text: "ID", says: "a plain worker's ID card (no company name)" }),
      prop("pack_steam_iron", "steam iron", "আয়রন", "steam iron|press iron|ইস্তিরি", "iron"),
      prop("pack_tiffin_box", "lunch tiffin", "টিফিন বাটি", "lunch box|টিফিন বাটি", "tiffin"),
    ],
    palette: { swatches: ["#e8ecee", "#c8ccd0", "#2f6fb8", "#e86a9a", "#f2b632", "#3aa060"], pal: { wall: ["#e8ecee", "#f0eee6"] } },
    grade: { tint: "#eef4f8", shadow: "#5a6a7a", overlay: "none" },
    motions: ["sew at a machine (hands feeding cloth)", "count pieces", "carry a bundle on the hip", "stretch at the break", "queue at the gate"],
    music: { mood: "warm", modern: "lofi", bpm: [80, 100], scale: "major pentatonic", instruments: ["machine hum as rhythm bed", "dotara", "soft pad"], says: "the machines' rhythm under a gentle melody; work, friendship, payday" },
    ambience: ["machine hum in rows", "fans", "supervisor's call", "lunch bell", "rain on the tin canopy outside"],
    font: { title: ["Hind Siliguri", "Anek Bangla"] },
    tone: { preset: "gentle", maxIntensity: 2 },
    respect: [
      "workers are skilled adults with their own lives; never pity framing or a punchline (rules 9, 28)",
      "no real factory, brand or buyer names or logos (rule 12); a fire or collapse is only an unnamed `tragedy` at `grave`, ending before anyone is under debris (rule 38)",
      "no child labour shown as normal; a minor on the floor is a visiting child, never working (rule 22)",
    ],
    rules: [9, 12, 22, 28, 38], sensitive: ["factory disaster", "labour unrest", "wages"], review: NONE,
    says: "the garment floor of a Dhaka or Gazipur factory: operators, helpers, a supervisor, target boards and tube lights",
  }),

  // ══ tea garden (workers, bungalow, hills, labour lines) ══
  P({
    id: "tea_garden", kind: "bangla", name: { en: "tea garden", bn: "চা বাগান" }, era: "now", years: { from: 1850, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["tea garden", "tea estate", "tea plantation", "srimangal", "sylhet tea", "চা বাগান", "চা-বাগান", "শ্রীমঙ্গল", "বাগান"],
    places: [
      recipe({
        id: "tea_garden", name: { en: "tea garden slopes", bn: "চা বাগানের টিলা" }, group: "natural", outdoor: true, tags: ["tea", "sylhet", "hills", "garden", "work"],
        words: ["tea garden", "tea estate", "tea plantation", "tea bushes", "srimangal", "চা বাগান", "চা-বাগান", "শ্রীমঙ্গল", "চা পাতা"],
        says: "combed rows of tea over rolling hills, tall shade trees, mist in the hollows, a red-earth path",
        defaults: { season: "borsha", hour: 8.5 },
        layers: {
          sky: SKY([FOG, S("fog_bank", { p: 0.5, x: [0.5, 0.5], y: F - 60, w: 1800, when: { season: ["borsha", "sheet"] } })]),
          far: [far(["hills_tea"]), far(["hills_low"], { p: 0.4, y: F - 90 })],
          mid: [S("shade_tree", { n: [3, 5], x: [0, 1], y: [F + 20, F + 120], s: [0.55, 0.85], flip: true }), /* (the combed rows themselves) */ S("bush", { n: [9, 9], x: [0, 1], y: [F + 30, F + 34], s: [0.62, 0.7] }), S("bush", { n: [8, 8], x: [0, 1], y: [F + 96, F + 100], s: [0.8, 0.9] }), S("tree_broad", { n: [1, 2], x: [0, 1], y: [F, F + 10], s: [0.5, 0.6], flip: true })],
          ground: [ground(["ground_tea"])],
          near: [near(["bush", "grass_tufts"], { n: [1, 2], y: [F + 480, F + 600] })],
        },
        pal: { leaf: ["#2f8a44", "#3a9a4a"], leaf2: ["#4aa858", "#5ab868"], path: ["#b8643a", "#c0703a"] },
      }),
      recipe({
        id: "tea_bungalow", name: { en: "tea garden bungalow", bn: "চা বাগানের বাংলো" }, group: "built", outdoor: true, tags: ["tea", "sylhet", "colonial", "manager", "house"],
        words: ["tea bungalow", "manager's bungalow", "garden bungalow", "planter's bungalow", "বাংলো", "ম্যানেজারের বাংলো"],
        says: "a white bungalow with a wide veranda on a lawn, hedges, shade trees and tea hills behind",
        defaults: { hour: 16, year: 1990 },
        layers: {
          sky: SKY([FOG]),
          far: [far(["hills_tea"])],
          mid: [S("tea_bungalow", { x: [0.45, 0.55], y: F + 40, s: [0.8, 0.9] }), S(["shade_tree", "krishnachura", "mango"], { n: [1, 2], edges: true, x: [0, 1], y: F + 70, s: [0.6, 0.75], flip: true })],
          ground: [ground(["ground_grass"])],
          near: [near(["flower_pots", "bush"], { n: [1, 3] })],
        },
      }),
      recipe({
        id: "labour_lines", name: { en: "tea garden labour lines", bn: "চা শ্রমিকদের লাইন" }, group: "built", outdoor: true, tags: ["tea", "workers", "home", "village"],
        words: ["labour lines", "labor lines", "worker lines", "coolie lines", "tea workers' homes", "শ্রমিক লাইন", "লেবার লাইন", "শ্রমিকদের ঘর"],
        says: "a row of small identical worker houses under one roof by a path, pots and washing, tea hills behind (clean and lived-in)",
        defaults: { hour: 17.2 },
        layers: {
          sky: SKY([FOG]),
          far: [far(["hills_tea"])],
          mid: [S("line_houses", { x: [0.45, 0.55], y: F + 50, s: [0.85, 0.95] }), S(["shade_tree", "jackfruit", "banana"], { n: [1, 2], edges: true, x: [0, 1], y: F + 70, s: [0.55, 0.7], flip: true })],
          ground: [ground(["ground_mud_path", "ground_uthan"])],
          near: [near(["chickens", "goat", "kolshi", "tube_well"], { n: [1, 2] })],
        },
      }),
    ],
    costumes: [
      row("tea_garden", { id: "tg_picker", label: "tea picker's sari with a head cloth and a basket on the back", bn: "চা শ্রমিকের শাড়ি", silhouette: "saree", who: "female", ages: ["young", "adult", "middle"], years: [1850, 2100], top: G("chest", "fitted", "own", "plain", "short"), bottom: G("ankle", "draped", "own", "border", undefined, "second"), headwear: ["orna_head"], back: "sack", shoes: "barefoot", old: { top: "blouse", bottom: "saree" }, draft: true, roles: { en: "tea picker|tea plucker|tea worker|picker|plucker", bn: ["চা শ্রমিক", "পাতা তোলা", "চা-শ্রমিক"] }, everyday: true }),
      row("tea_garden", { id: "tg_babu", label: "garden babu's shirt, trousers and umbrella", bn: "বাগানের বাবু", silhouette: "shirt_pant", who: "male", ages: ADULTS, years: [1900, 2100], top: G("hip", "straight", "light", "plain", "long"), bottom: G("ankle", "straight", "trouser"), shoes: "shoes", old: { top: "shirt", bottom: "pants" }, roles: { en: "babu|clerk|garden clerk|weighing", bn: ["বাবু", "বাগানের বাবু"] } }),
      row("tea_garden", { id: "tg_manager", label: "estate manager's bush shirt and hat", bn: "ম্যানেজারের পোশাক", silhouette: "shirt_pant", who: "any", ages: ADULTS, years: [1900, 2100], top: G("hip", "straight", "khaki", "plain", "short"), bottom: G("ankle", "straight", "khaki"), headwear: ["fedora", "none"], shoes: "boots", old: { top: "shirt", bottom: "pants" }, roles: { en: "manager|planter|estate manager", bn: ["ম্যানেজার", "সাহেব"] } }),
    ],
    props: [
      prop("pack_tea_basket", "tea-leaf basket", "চা পাতার ঝুড়ি", "tea basket|leaf basket|plucking basket|ঝুড়ি", "basket", { tint: "#c8a050" }),
      prop("pack_tea_scale", "leaf weighing scale", "পাতা মাপার দাঁড়িপাল্লা", "weighing|leaf scale|ওজন", "scale"),
      prop("pack_tea_umbrella", "black umbrella", "কালো ছাতা", "garden umbrella", "umbrella", { tint: "#2b2b33" }),
      prop("pack_tea_glass", "garden tea in a glass", "বাগানের চা", "fresh tea|সাতরঙা চা|seven layer tea", "tea_glass"),
    ],
    palette: { swatches: ["#2f8a44", "#5ab868", "#b8643a", "#f2eee4", "#a8382e", "#d8d0c0"], pal: { leaf: ["#2f8a44"], path: ["#b8643a"] } },
    grade: { tint: "#e8f4e0", shadow: "#3a5a4a", overlay: "mist" },
    motions: ["pluck two leaves and a bud", "toss leaves over the shoulder into the basket", "line up at the weighing", "walk the ridge path in file"],
    music: { mood: "warm", modern: "chill", bpm: [70, 90], scale: "major pentatonic", instruments: ["madol-like hand drum (reviewer to confirm)", "flute", "rain"], says: "misty and gentle; the community's own songs and instruments only from a reviewed pack (rule 10)" },
    ambience: ["birds", "rain on leaves", "distant truck", "cicadas", "a call across the slope"],
    font: { title: ["Tiro Bangla", "Hind Siliguri"] },
    tone: { preset: "gentle", maxIntensity: 2 },
    respect: [
      "tea-garden workers belong to communities with their own languages, festivals and history; a reel CENTRED on them uses only a reviewed community pack, else the validator refuses (rule 49)",
      "the garden as a place (hills, bungalow, tea) works now; the workers' own dress, songs and language wait for the reviewer (rule 10)",
      "no 'coolie' framing, no poverty as spectacle, wages and history only as sourced facts (rules 28, 45)",
      "the planter-era bungalow is history, not a nostalgia for colonial rule",
    ],
    rules: [10, 28, 45, 48, 49], sensitive: ["wages", "land rights", "community identity", "colonial history"],
    review: { status: "pending", note: "reviewer sign-off pending: tea-garden communities (rule 49) — workers' dress, music, language and festivals need a named community reviewer before the art is final" },
    says: "Sylhet and Srimangal tea estates: slopes, shade trees, the manager's bungalow, the labour lines, pickers, the garden babu",
  }),

  // ══ post office (era swaps 1970s → now) ══
  P({
    id: "post_office", kind: "bangla", name: { en: "post office", bn: "ডাকঘর" }, era: "nostalgia", years: { from: 1970, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["post office", "postoffice", "postman", "letter", "dak ghor", "ডাকঘর", "পোস্ট অফিস", "ডাকপিয়ন", "চিঠি"],
    places: [recipe({
      id: "post_office", name: { en: "post office", bn: "ডাকঘর" }, group: "interior", outdoor: false, tags: ["post", "office", "letters", "era"],
      words: ["post office", "postoffice", "dak ghor", "mail counter", "ডাকঘর", "পোস্ট অফিস", "পোস্টাফিস"],
      says: "a post office counter that changes with the year: wooden grilles, ledgers and a hurricane lamp in the 1970s, a boxy computer in the 2000s, token screens now; a letter rack, a red post box",
      depth: IN_DEPTH, defaults: { year: 1978, wealth: "modest" },
      layers: {
        ...SHELL(["wall_plaster"], ["floor_red_cement", "floor_mosaic", "floor_tile"]),
        mid: [S("pigeonholes", { x: [0.08, 0.16], y: F - 120, s: [0.8, 0.9] }), S("post_counter", { x: [0.5, 0.56], y: F + 90, s: [0.92, 0.98] }), S("bulb_bare", { x: [0.3, 0.7], y: F - 980, when: { yearTo: 1989 } }), S("tube_light", { n: [1, 2], x: [0.2, 0.8], y: F - 990, when: { yearFrom: 1990 } }), wallBits(["calendar", "wall_clock", "notice_board"], [1, 2])],
        near: [near(["post_box"], { y: [F + 250, F + 300], s: [0.9, 1] }), near(["hurricane_lamp"], { p: 0.7, when: { yearTo: 1989 } })],
        framers: [S("ceiling_fan", { x: [0.4, 0.6], y: 110 })],
      },
      pal: { wall: ["#e8dcc0", "#d8e4d8", "#f0e2b8"] },
    })],
    costumes: [
      row("post_office", { id: "po_postman", label: "postman's khaki shirt and trousers, satchel, cap", bn: "ডাকপিয়নের পোশাক", silhouette: "uniform", who: "male", ages: ADULTS, years: [1950, 2100], top: G("hip", "straight", "khaki", "plain", "short"), bottom: G("ankle", "straight", "khaki"), headwear: ["cap"], back: "sack", shoes: "sandal", old: { top: "uniform", bottom: "pants" }, roles: { en: "postman|mailman|post ?man|courier|dak", bn: ["ডাকপিয়ন", "পিয়ন", "পোস্টম্যান", "ডাকহরকরা"] } }),
      row("post_office", { id: "po_clerk", label: "counter clerk's shirt, sleeves rolled, spectacles", bn: "কাউন্টার ক্লার্ক", silhouette: "shirt_pant", who: "any", ages: ADULTS, years: [1950, 2100], top: G("hip", "straight", "own", "stripes", "long", "light"), bottom: G("ankle", "straight", "trouser"), shoes: "sandal", old: { top: "shirt", bottom: "pants" }, roles: { en: "clerk|postmaster|counter", bn: ["কেরানি", "পোস্টমাস্টার", "কাউন্টার"] } }),
    ],
    props: [
      prop("pack_airmail", "airmail envelope", "এয়ারমেইল খাম", "airmail|blue envelope|এয়ারমেইল|বিদেশের চিঠি", "envelope", { tint: "#9ac8e8" }),
      prop("pack_postcard", "postcard", "পোস্টকার্ড", "post card|পোস্টকার্ড", "letter", { tint: "#f2e2b8" }),
      prop("pack_rubber_stamp", "rubber stamp and pad", "সিল", "rubber stamp|stamp pad|seal|সিল মারা|ছাপ", "hammer", { tint: "#7a2a2a", says: "a wooden-handled rubber stamp (the hammer builder stands in until a stamp builder exists)" }),
      prop("pack_money_order", "money-order form", "মানি অর্ডার ফর্ম", "money order|form|মানিঅর্ডার", "exam_paper"),
      prop("pack_parcel", "parcel tied with string", "পার্সেল", "parcel|packet|পার্সেল|পোঁটলা", "delivery_box", { tint: "#c8a070" }),
      prop("pack_ledger", "post office ledger", "খাতা", "ledger|register|রেজিস্টার", "khata", { tint: "#7a2a2a" }),
    ],
    palette: { swatches: ["#c8283a", "#e8dcc0", "#8a5a32", "#9ac8e8", "#f2e2b8", "#3a3026"] },
    grade: { tint: "#f4e8cc", shadow: "#6a4a3a", overlay: "grain" },
    motions: ["stamp a letter with a thump", "lick and stick a stamp", "count notes behind the grille", "sort letters into pigeonholes", "cycle with a satchel"],
    music: { mood: "warm", bpm: [80, 100], scale: "raga Bhairavi-like (Bangla adhunik feel)", instruments: ["harmonium", "tabla", "bicycle bell motif"], says: "nostalgic letters-and-longing; the 1970s graded warm and faded" },
    ambience: ["stamp thumps", "ceiling fan", "queue murmur", "bicycle bell outside", "typewriter (pre-2000)"],
    font: { title: ["Tiro Bangla", "Galada"] },
    tone: { preset: "comic", maxIntensity: 2 },
    respect: ["no real postal emblem or livery (rule 12, 57: generic red and khaki only)", "letters' real addresses and names are fictional"],
    rules: [12, 57], review: NONE,
    eraSwaps: ["to 1989: wooden grilles, ledgers, bare bulb, hurricane lamp, typewriter", "1990–2009: glass partition, boxy computer, tube lights", "2010 on: glass, token number display, flat screens"],
    says: "the neighbourhood post office from the 1970s to now: grille, ledgers, stamps, postman on a bicycle",
  }),

  // ══ court room ══
  P({
    id: "court_room", kind: "bangla", name: { en: "court room", bn: "আদালত" }, era: "now", years: { from: 1860, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["courtroom", "court room", "law court", "court case", "judge", "lawyer", "trial", "verdict", "আদালত", "এজলাস", "বিচারক", "উকিল", "মামলা"],
    places: [recipe({
      id: "court_room", name: { en: "court room", bn: "আদালতের এজলাস" }, group: "interior", outdoor: false, tags: ["court", "law", "trial"],
      // (a bare "court" is a kabaddi or badminton court, or a king's: only a law court is this room)
      words: ["courtroom", "court room", "law court", "court hearing", "trial", "এজলাস", "আদালত", "আদালতকক্ষ", "বিচার"],
      says: "a high-ceilinged court: the judge's raised bench with a green cloth, a witness box, a shelf of law books, ceiling fans and a wooden rail",
      depth: IN_DEPTH, defaults: { wealth: "middle", year: 2015 },
      layers: {
        ...SHELL(["wall_plaster", "wall_wood"], ["floor_mosaic", "floor_wood", "floor_tile"]),
        mid: [S("judge_bench", { x: [0.5, 0.5], y: F - 10, s: [0.95, 1] }), S("law_shelf", { x: [0.04, 0.1], y: F - 40, s: [0.85, 0.9] }), S("witness_box", { x: [0.82, 0.9], y: F + 80, s: [0.95, 1] }), S("window_grille", { p: 0.5, x: [0.9, 0.95], y: F - 620, s: [0.6, 0.65], o: { view: "trees" } })],
        framers: [S("ceiling_fan", { n: [1, 2], x: [0.25, 0.75], y: 110 }), S("frame_railing", { p: 0.6, x: [0.5, 0.5], y: 1920 })],
      },
      pal: { wall: ["#efe6d0", "#e8dcc4", "#dde4dc"] },
    })],
    costumes: [
      row("court_room", { id: "ct_lawyer", label: "lawyer's black coat, white shirt and bands", bn: "উকিলের কালো কোট", silhouette: "coat", who: "any", ages: ADULTS, years: [1860, 2100], top: G("hip", "fitted", "dark", "plain", "long"), bottom: G("ankle", "straight", "dark"), shoes: "shoes", old: { top: "suit", bottom: "pants" }, roles: { en: "lawyer|advocate|barrister|attorney|uki?l", bn: ["উকিল", "আইনজীবী", "ব্যারিস্টার", "অ্যাডভোকেট"] } }),
      row("court_room", { id: "ct_judge", label: "judge's black gown over a white shirt", bn: "বিচারকের গাউন", silhouette: "robe", who: "any", ages: ["adult", "middle", "old"], years: [1860, 2100], top: G("ankle", "straight", "dark", "plain", "long"), shoes: "shoes", old: { top: "robe", bottom: "pants" }, roles: { en: "judge|magistrate", bn: ["বিচারক", "জজ", "ম্যাজিস্ট্রেট", "হাকিম"] } }),
      row("court_room", { id: "ct_peshkar", label: "court clerk's panjabi and files", bn: "পেশকারের পোশাক", silhouette: "long_top", who: "male", ages: ADULTS, years: [1860, 2100], top: G("knee", "straight", "light", "plain", "long"), bottom: G("ankle", "fitted", "light"), shoes: "sandal", old: { top: "panjabi", bottom: "salwar" }, roles: { en: "court clerk|peshkar|bench clerk", bn: ["পেশকার", "মুহুরি"] } }),
    ],
    props: [
      prop("pack_case_file", "case file tied with red tape", "মামলার নথি", "case file|brief|নথি|মামলার ফাইল|দলিল", "file_folder", { tint: "#e8d8b0" }),
      prop("pack_law_book", "thick law book", "আইনের বই", "law book|statute|আইনের বই", "book", { tint: "#7a2a2a" }),
      prop("pack_court_glasses", "half-moon spectacles", "চশমা", "half moon glasses|reading glasses", "spectacles"),
    ],
    palette: { swatches: ["#2f6a4a", "#5a3018", "#efe6d0", "#1d1b22", "#f7f5ef", "#d4b25a"] },
    grade: { tint: "#f4ecd8", shadow: "#4a3a2a", overlay: "none" },
    motions: ["rise as the judge enters", "lawyer's raised finger objection", "swear in the box (hand raised, no scripture shown)", "clerk calls the case", "adjust glasses and read"],
    music: { mood: "tense", modern: "cinematic", bpm: [60, 80], scale: "minor", instruments: ["low strings", "single piano notes", "clock tick"], says: "tense, quiet; a verdict lands on silence" },
    ambience: ["ceiling fans", "paper shuffle", "whispered crowd", "clerk's call", "a pen on paper"],
    font: { title: ["Tiro Bangla", "Noto Serif Bengali"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["no national emblem or real court seal; a generic balance-scale only (rule 44)", "no real judges, lawyers or cases; real trials only in sourced history formats (rules 26, 46)", "oath-taking never shows scripture text (rule 31)", "no gavel: Bangladeshi courts do not use one"],
    rules: [26, 31, 44, 46], sensitive: ["real cases", "politics"], review: NONE,
    says: "a district court room: judge's bench, lawyers in black, the witness box, case files tied in red tape",
  }),

  // ══ jatra stage ══
  P({
    id: "jatra", kind: "bangla", name: { en: "jatra stage", bn: "যাত্রাপালা" }, era: "nostalgia", years: { from: 1850, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["jatra", "jatrapala", "folk theatre", "village theatre", "যাত্রা", "যাত্রাপালা", "পালা", "যাত্রামঞ্চ"],
    places: [recipe({
      id: "jatra_stage", name: { en: "jatra stage at night", bn: "রাতের যাত্রামঞ্চ" }, group: "built", outdoor: true, tags: ["jatra", "stage", "festival", "night", "village", "audience"],
      words: ["jatra", "jatra stage", "jatrapala", "folk theatre", "open air stage", "যাত্রা", "যাত্রাপালা", "যাত্রামঞ্চ", "পালাগান"],
      says: "an open bamboo stage in a winter field at night: painted palace backdrop, curtains, bulb strings, pressure lamps; the audience's heads in front",
      defaults: { hour: 21, season: "sheet", condition: "festive" },
      layers: {
        sky: SKY([FOG]),
        far: [far(["treeline_village"])],
        mid: [S("jatra_stage", { x: [0.48, 0.52], y: F + 70, s: [0.95, 1] }), S(["bamboo", "tree_generic", "palm_date"], { n: [1, 2], edges: true, x: [0, 1], y: F + 40, s: [0.5, 0.65], flip: true })],
        ground: [ground(["ground_grass", "ground_uthan"])],
        framers: [S("frame_crowd_heads", { x: [0.5, 0.5], y: 1950, w: 1300 })],
      },
    })],
    costumes: [
      row("jatra", { id: "jt_king", label: "jatra king's glittering robe and crown", bn: "যাত্রার রাজা", silhouette: "robe", who: "male", ages: ["young", "adult", "middle"], years: [1850, 2100], top: G("ankle", "flared", "own", "border", "long", "gold"), headwear: ["crown"], shoes: "sandal", old: { top: "robe", bottom: "pants" }, roles: { en: "king|raja|badshah|actor|hero", bn: ["রাজা", "বাদশা", "নায়ক", "অভিনেতা"] } }),
      row("jatra", { id: "jt_queen", label: "jatra queen's sequinned sari and tiara", bn: "যাত্রার রানী", silhouette: "saree", who: "female", ages: ["young", "adult", "middle"], years: [1850, 2100], top: G("chest", "fitted", "gold", "plain", "short"), bottom: G("ankle", "draped", "own", "border", undefined, "gold"), headwear: ["tiara"], shoes: "sandal", old: { top: "blouse", bottom: "saree" }, roles: { en: "queen|rani|heroine|actress", bn: ["রানী", "নায়িকা", "অভিনেত্রী"] } }),
      row("jatra", { id: "jt_villain", label: "jatra villain's dark robe with a red sash", bn: "যাত্রার খলনায়ক", silhouette: "robe", who: "male", ages: ["adult", "middle"], years: [1850, 2100], top: G("ankle", "flared", "dark", "border", "long", "#a8202a"), headwear: ["turban"], shoes: "sandal", old: { top: "robe", bottom: "pants" }, roles: { en: "villain|vizier|wazir|minister", bn: ["খলনায়ক", "উজির", "মন্ত্রী", "ভিলেন"] } }),
      row("jatra", { id: "jt_vibek", label: "the vibek (conscience) singer's plain dhoti and shawl", bn: "বিবেক", silhouette: "long_top", who: "male", ages: ["adult", "middle", "old"], years: [1850, 2100], top: G("knee", "straight", "light", "plain", "long"), bottom: G("ankle", "draped", "light", "border", undefined, "own"), shoes: "barefoot", old: { top: "panjabi", bottom: "lungi" }, roles: { en: "vibek|conscience|narrator singer", bn: ["বিবেক"] } }),
    ],
    props: [
      prop("pack_jatra_crown", "tinsel crown", "রাংতার মুকুট", "tinsel crown|stage crown|মুকুট", "crown"),
      prop("pack_jatra_sword", "wooden stage sword", "কাঠের তলোয়ার", "stage sword|prop sword|তলোয়ার", "wooden_sword"),
      prop("pack_petromax", "pressure lamp", "হ্যাজাক", "petromax|hajak|হ্যাজাক|পেট্রোম্যাক্স|pressure lamp", "hurricane", { state: "lit" }),
      prop("pack_jatra_mic", "stage microphone", "মাইক", "stage mic|মাইক", "microphone"),
    ],
    palette: { swatches: ["#a8202a", "#f2d8a0", "#d4a63a", "#6a2a8a", "#1a1430", "#ffe08a"] },
    grade: { tint: "#fff0d0", shadow: "#2a1a3a", overlay: "grain" },
    motions: ["thunderous stage entry with a stamp", "declaim with a raised arm", "the long sword pose", "the vibek's song walk", "audience whistle and clap"],
    music: { mood: "heroic", bpm: [90, 130], scale: "folk major with dramatic minor turns", instruments: ["dhol", "harmonium", "clarinet", "kortal"], says: "the jatra orchestra: a clarinet wail, dhol rolls on entries; chant instead of song when singing is off (§3.2 fallback)" },
    ambience: ["crowd murmur and whistles", "generator hum", "winter crickets", "microphone squeal", "peanut seller"],
    font: { title: ["Galada", "Atma"] },
    tone: { preset: "comic", maxIntensity: 3 },
    respect: ["jatra is a living folk theatre: performers are artists, affection not mockery (rule 47 spirit)", "real troupe names are never used; pala titles are invented", "mythological palas follow rule 2: deities only as display-only murti, never acted comic"],
    rules: [2, 36, 47], review: NONE,
    says: "a winter-night jatra in a village field: the stage, kings and queens in tinsel, the vibek, the clarinet",
  }),

  // ══ cyclone shelter ══
  P({
    id: "cyclone_shelter", kind: "bangla", name: { en: "cyclone shelter", bn: "ঘূর্ণিঝড় আশ্রয়কেন্দ্র" }, era: "now", years: { from: 1970, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["cyclone", "cyclone shelter", "storm shelter", "danger signal", "storm signal", "coast", "ঘূর্ণিঝড়", "আশ্রয়কেন্দ্র", "সাইক্লোন", "সিগন্যাল"],
    places: [recipe({
      id: "cyclone_shelter", name: { en: "cyclone shelter on the coast", bn: "উপকূলের আশ্রয়কেন্দ্র" }, group: "built", outdoor: true, tags: ["cyclone", "coast", "shelter", "storm"],
      words: ["cyclone shelter", "storm shelter", "shelter centre", "আশ্রয়কেন্দ্র", "সাইক্লোন শেল্টার", "ঘূর্ণিঝড় আশ্রয়কেন্দ্র"],
      says: "a raised concrete shelter on columns by a coastal village, a signal mast with red flags, palms bending under a darkening sky",
      defaults: { weather: "overcast", hour: 16.5 },
      layers: {
        sky: SKY(),
        far: [far(["field_horizon", "treeline_village"])],
        mid: [S("shelter_building", { x: [0.42, 0.55], y: F + 60, s: [0.8, 0.88] }), S("signal_pole", { edges: true, x: [0.05, 0.95], y: F + 90, s: [0.9, 1] }), S(["palm_coconut", "jhau"], { n: [1, 3], edges: true, x: [0, 1], y: F + 60, s: [0.6, 0.8], flip: true })],
        ground: [ground(["ground_mud_path", "ground_grass"])],
        near: [near(["goat", "cow", "sacks"], { n: [1, 2] })],
      },
    })],
    costumes: [
      row("cyclone_shelter", { id: "cy_volunteer", label: "volunteer's bright vest over a shirt, cap, megaphone", bn: "স্বেচ্ছাসেবকের ভেস্ট", silhouette: "uniform", who: "any", ages: ["teen", "young", "adult", "middle"], years: [1972, 2100], top: G("hip", "straight", "#f07a2a", "stripes", "short", "light"), bottom: G("ankle", "straight", "trouser"), headwear: ["cap"], shoes: "sandal", old: { top: "uniform", bottom: "pants" }, roles: { en: "volunteer|cpp|rescuer|warden", bn: ["স্বেচ্ছাসেবক", "স্বেচ্ছাসেবী", "উদ্ধারকর্মী"] } }),
      row("cyclone_shelter", { id: "cy_villager", label: "coastal villager's lungi, vest and gamcha", bn: "উপকূলের মানুষ", silhouette: "lungi", who: "male", ages: GROWN, years: [1900, 2100], top: G("waist", "fitted", "faded", "plain", "none"), bottom: G("knee", "draped", "own", "checks", undefined, "light"), headwear: ["gamcha_head"], shoes: "barefoot", old: { top: "tshirt", bottom: "lungi" }, everyday: true }),
    ],
    props: [
      prop("pack_megaphone", "megaphone", "হ্যান্ড মাইক", "megaphone|hand mic|হ্যান্ডমাইক|মাইক", "loudspeaker"),
      prop("pack_signal_radio", "radio with the weather bulletin", "রেডিওর সংকেত", "weather radio|bulletin|সংকেত", "radio"),
      prop("pack_dry_food", "bag of dry food", "শুকনো খাবারের প্যাকেট", "dry food|relief bag|চিঁড়া মুড়ি", "bag_jute"),
      prop("pack_storm_lantern", "storm lantern", "হারিকেন", "storm lantern|হারিকেন লণ্ঠন", "hurricane", { state: "lit" }),
    ],
    palette: { swatches: ["#5a6a7a", "#e8e4d8", "#2f8a6a", "#d8283a", "#f07a2a", "#3a4a5a"] },
    grade: { tint: "#c8d0d8", shadow: "#2a3442", overlay: "haze" },
    motions: ["volunteer walks shouting through a megaphone", "carry an elder up the ramp", "lead a goat in", "count heads at the door", "huddle under a shawl"],
    music: { mood: "tense", modern: "cinematic", bpm: [60, 80], scale: "minor", instruments: ["low drones", "wind", "a single bell"], says: "tension that resolves to warmth once everyone is inside" },
    ambience: ["rising wind", "rain on concrete", "megaphone voice", "goats", "children hushed"],
    font: { title: ["Hind Siliguri", "Anek Bangla"] },
    tone: { preset: "solemn", maxIntensity: 3 },
    respect: ["disasters are `grave`: no comic floating, drowning only by absence, shots end before anyone is in the water (rule 38)", "children never in water peril (rule 22)", "real cyclones only as unnamed `tragedy` unless a sourced history format; no aid-agency logos (rule 45)", "the volunteer is the hero: agency and preparation first"],
    rules: [22, 38, 45], sensitive: ["disaster", "death toll", "displacement"], review: NONE,
    says: "the coastal cyclone shelter and its signal mast: warnings, volunteers, families and livestock moving to safety",
  }),

  // ══ brick kiln ══
  P({
    id: "brick_kiln", kind: "bangla", name: { en: "brick kiln", bn: "ইটভাটা" }, era: "now", years: { from: 1950, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["brick kiln", "brickfield", "brick field", "kiln", "ইটভাটা", "ইটের ভাটা", "ভাটা"],
    places: [recipe({
      id: "brick_kiln", name: { en: "brick kiln and field", bn: "ইটভাটা" }, group: "built", outdoor: true, tags: ["brick", "kiln", "work", "smoke"],
      words: ["brick kiln", "brickfield", "brick field", "kiln", "ইটভাটা", "ইটের ভাটা", "ভাটা"],
      says: "a tall smoking chimney over the kiln ring, rows of raw bricks drying on flattened clay, stacks of fired bricks, a hazy winter sky",
      defaults: { season: "sheet", weather: "dust", hour: 10 },
      layers: {
        sky: SKY([FOG]),
        far: [far(["field_horizon", "treeline_village"])],
        mid: [S("kiln_chimney", { x: [0.6, 0.75], y: F + 40, s: [0.8, 0.9] }), S("brick_stacks", { n: [1, 2], x: [0.1, 0.4], y: F + 70, s: [0.7, 0.85], gap: true })],
        ground: [ground(["ground_brickfield"])],
        near: [near(["brick_stacks", "sacks"], { n: [1, 2] })],
      },
      pal: { ground: ["#c89a6a", "#b88a5a"] },
    })],
    costumes: [
      row("brick_kiln", { id: "bk_worker", label: "kiln worker's tucked lungi, vest and head pad", bn: "ভাটার শ্রমিক", silhouette: "lungi", who: "any", ages: ["young", "adult", "middle"], years: [1950, 2100], top: G("waist", "fitted", "faded", "plain", "none"), bottom: G("knee", "draped", "own", "checks", undefined, "faded"), headwear: ["gamcha_head"], shoes: "barefoot", old: { top: "tshirt", bottom: "lungi" }, roles: { en: "kiln worker|brick worker|labourer|laborer|moulder", bn: ["শ্রমিক", "ভাটার শ্রমিক", "মজুর"] }, everyday: true }),
      row("brick_kiln", { id: "bk_sardar", label: "kiln foreman's shirt, lungi and notebook", bn: "সর্দারের পোশাক", silhouette: "lungi", who: "male", ages: ["adult", "middle"], years: [1950, 2100], top: G("hip", "straight", "own", "plain", "short"), bottom: G("ankle", "draped", "second", "checks", undefined, "light"), shoes: "sandal", old: { top: "shirt", bottom: "lungi" }, roles: { en: "foreman|sardar|owner|manager", bn: ["সর্দার", "মালিক", "ম্যানেজার"] } }),
    ],
    props: [
      prop("pack_brick_mould", "brick mould", "ইটের ছাঁচ", "brick mould|mold|ছাঁচ|ফর্মা", "tin_trunk", { tint: "#7a5a3a", says: "a wooden brick mould (the trunk builder stands in until a mould builder exists)" }),
      prop("pack_head_load", "head load of bricks", "মাথায় ইট", "brick load|bricks on head|ইটের বোঝা", "basket", { tint: "#b5553c" }),
      prop("pack_kiln_barrow", "wheelbarrow of bricks", "ইটের ঠেলাগাড়ি", "brick barrow", "wheelbarrow"),
      prop("pack_brick", "fired brick", "ইট", "brick|ইট|bricks", "rock", { tint: "#b5553c" }),
    ],
    palette: { swatches: ["#b5553c", "#c89a6a", "#3a3634", "#e8d8b8", "#8a6a4a", "#d8c8a8"] },
    grade: { tint: "#f0d8b8", shadow: "#5a3a2a", overlay: "dust" },
    motions: ["mould a brick (slap, level, flip)", "carry a head load in file", "stack bricks in a criss-cross", "wipe the brow"],
    music: { mood: "sad", modern: "cinematic", bpm: [60, 80], scale: "minor pentatonic", instruments: ["ektara", "low drone", "work-song hum"], says: "heat and toil; a dignified work song, never misery music" },
    ambience: ["kiln roar", "brick slaps", "truck reversing", "crows", "wind with dust"],
    font: { title: ["Anek Bangla", "Hind Siliguri"] },
    tone: { preset: "solemn", maxIntensity: 2 },
    respect: ["workers' dignity: never pity framing or poverty as spectacle (rule 28)", "children never shown working at a kiln (rule 22)", "pollution and debt are sourced facts, not a villain caricature"],
    rules: [22, 28], sensitive: ["child labour", "bonded labour", "pollution"], review: NONE,
    says: "a winter brick kiln: chimney smoke, drying rows, head loads and stacks",
  }),

  // ══ char / river island ══
  P({
    id: "char_island", kind: "bangla", name: { en: "char river island", bn: "নদীর চর" }, era: "now", years: { from: 1800, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["char", "river island", "sandbar", "chor", "চর", "নদীর চর", "চরাঞ্চল", "বালুচর"],
    places: [recipe({
      id: "char_island", name: { en: "char (river island)", bn: "নদীর চর" }, group: "natural", outdoor: true, tags: ["char", "river", "sand", "village", "flood"],
      words: ["char", "river island", "sandbar", "chor", "চর", "নদীর চর", "চরাঞ্চল", "বালুচর", "চরের গ্রাম"],
      says: "a low sand island in a wide river: kash in bloom, a few houses on raised plinths, boats pulled up, the far bank a thin line",
      defaults: { season: "sharat", hour: 15.5 },
      layers: {
        sky: SKY([FOG]),
        far: [far(["river_far_bank", "field_horizon"])],
        ground: [ground(["ground_water"], { shore: 0.36, kind: "river", bank: "#e2cc98" })],
        mid: [S("house_char", { n: [1, 2], edges: true, x: [0.05, 0.95], y: [F + 320, F + 360], s: [0.6, 0.75], gap: true, flip: true }), S("boat_nouka", { n: [1, 2], x: [0.2, 0.8], y: [F + 90, F + 150], s: [0.45, 0.6], flip: true })],
        near: [near(["kash"], { n: [2, 4], y: [F + 420, F + 560] }), near(["goat", "chickens", "kolshi"], { n: [0, 2], y: [F + 470, F + 560] })],
      },
      pal: { ground: ["#e2cc98", "#d8c08a"] },
    })],
    costumes: [
      row("char_island", { id: "ch_farmer", label: "char farmer's lungi, vest and palm-leaf hat", bn: "চরের কৃষক", silhouette: "lungi", who: "male", ages: GROWN, years: [1800, 2100], top: G("waist", "fitted", "light", "plain", "none"), bottom: G("knee", "draped", "own", "checks", undefined, "cream"), headwear: ["mathal", "gamcha_head"], shoes: "barefoot", old: { top: "tshirt", bottom: "lungi" }, everyday: true }),
      row("char_island", { id: "ch_woman", label: "char woman's cotton sari, anchal over the head", bn: "চরের নারী", silhouette: "saree", who: "female", ages: GROWN, years: [1800, 2100], top: G("chest", "fitted", "second", "plain", "short"), bottom: G("ankle", "draped", "own", "border", undefined, "second"), headwear: ["anchal_head"], shoes: "barefoot", old: { top: "blouse", bottom: "saree" }, everyday: true }),
    ],
    props: [
      prop("pack_char_oar", "long oar", "বৈঠা", "boitha|oar|বৈঠা|দাঁড়", "oar"),
      prop("pack_char_net", "cast net", "ঝাঁকি জাল", "cast net|jhaki jal|জাল", "fishing_net"),
      prop("pack_char_bundle", "household bundle for moving", "বোঁচকা", "bundle|bochka|বোঁচকা|পোঁটলা", "sack"),
    ],
    palette: { swatches: ["#e2cc98", "#6ab0d0", "#f4f2ea", "#9aa4ae", "#5a9a3a", "#c8a050"] },
    grade: { tint: "#f8f0dc", shadow: "#4a6a7a", overlay: "haze" },
    motions: ["pole a boat off the sand", "carry a kolshi on the hip through shallows", "move house: roof sheets carried by four", "watch the bank erode (wide, still)"],
    music: { mood: "sad", bpm: [60, 80], scale: "bhatiyali (modal, slow)", instruments: ["bashi flute", "dotara", "river wind"], says: "bhatiyali longing, the wide river" },
    ambience: ["river lapping", "wind in kash", "boat oars", "distant launch horn", "goats"],
    font: { title: ["Tiro Bangla", "Galada"] },
    tone: { preset: "gentle", maxIntensity: 2 },
    respect: ["erosion and moving house are life events, never comic (rule 38 for bank collapse as a cut)", "Bede (river-gypsy) communities only through a reviewed community pack (rule 49)", "children never in water peril (rule 22)"],
    rules: [22, 38, 49], sensitive: ["erosion", "displacement", "flood"], review: NONE,
    says: "life on a Jamuna or Padma char: sand, kash, raised houses, boats, erosion and moving on",
  }),

  // ══ Sundarbans edge ══
  P({
    id: "sundarbans_edge", kind: "bangla", name: { en: "Sundarbans edge", bn: "সুন্দরবনের প্রান্ত" }, era: "now", years: { from: 1700, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["sundarbans", "sundarban", "mangrove", "tiger forest", "honey collector", "সুন্দরবন", "বাদাবন", "মৌয়াল", "বাওয়ালি"],
    places: [recipe({
      id: "sundarbans_edge", name: { en: "Sundarbans creek edge", bn: "সুন্দরবনের খাল" }, group: "natural", outdoor: true, tags: ["sundarbans", "mangrove", "forest", "creek", "tide"],
      words: ["sundarbans", "sundarban", "mangrove", "mangrove forest", "tidal creek", "সুন্দরবন", "বাদাবন", "ম্যানগ্রোভ", "খাল"],
      says: "a tidal creek at the forest edge: mangroves on arching roots, breathing roots in grey mud, golpata clumps, a dinghy, mist over the water",
      defaults: { hour: 7, weather: "fog" },
      layers: {
        sky: SKY([FOG]),
        far: [far(["jungle_canopy"])],
        mid: [S("mangrove", { n: [2, 4], x: [0, 1], y: [F + 40, F + 120], s: [0.55, 0.8], flip: true }), S("boat_nouka", { p: 0.6, x: [0.3, 0.7], y: [F + 160, F + 220], s: [0.5, 0.6], flip: true })],
        ground: [ground(["ground_mudflat"])],
        near: [near(["reeds", "grass_tufts"], { n: [1, 3], y: [F + 460, F + 580] })],
        framers: [S(["frame_leaves", "frame_branch"], { p: 0.5, x: [0, 0], y: 0, flip: true })],
      },
      pal: { leaf: ["#3a7a4a", "#2f6a40"], leaf2: ["#4a8a52", "#3a7a4a"], water: ["#5a8a8a", "#6a9a8a"] },
    })],
    costumes: [
      row("sundarbans_edge", { id: "sb_mouwal", label: "honey collector's tucked lungi, vest and head cloth, face net", bn: "মৌয়ালের পোশাক", silhouette: "lungi", who: "male", ages: ["young", "adult", "middle"], years: [1700, 2100], top: G("waist", "fitted", "faded", "plain", "short"), bottom: G("knee", "draped", "own", "checks", undefined, "light"), headwear: ["gamcha_head"], back: "sack", shoes: "barefoot", old: { top: "tshirt", bottom: "lungi" }, roles: { en: "honey collector|mouwal|bawali|wood ?cutter|woodcutter", bn: ["মৌয়াল", "বাওয়ালি", "কাঠুরে"] }, everyday: true }),
      row("sundarbans_edge", { id: "sb_guard", label: "forest guard's green uniform (no insignia)", bn: "বনরক্ষীর পোশাক", silhouette: "uniform", who: "any", ages: ADULTS, years: [1900, 2100], top: G("hip", "straight", "#3e5a36", "plain", "short"), bottom: G("ankle", "straight", "#3e5a36"), headwear: ["cap"], shoes: "boots", old: { top: "uniform", bottom: "pants" }, roles: { en: "forest guard|ranger|forester", bn: ["বনরক্ষী", "ফরেস্ট গার্ড", "বনকর্মী"] } }),
    ],
    props: [
      prop("pack_honey_pot", "honey pot", "মধুর হাঁড়ি", "honey|honey pot|মধু|মধুর হাঁড়ি", "hari", { tint: "#d4a017" }),
      prop("pack_smoke_torch", "smoke torch of leaves", "ধোঁয়ার মশাল", "smoke torch|মশাল", "torch", { state: "lit" }),
      prop("pack_dinghy", "forest dinghy", "ডিঙি", "dinghy|ডিঙি নৌকা", "dingi"),
      prop("pack_wood_axe", "woodcutter's axe", "কুড়াল", "kural|কুড়াল", "axe"),
    ],
    palette: { swatches: ["#2f6a40", "#5a8a8a", "#6a5a4a", "#d4a017", "#c8d0c0", "#1f3a2a"] },
    grade: { tint: "#dce8dc", shadow: "#1f3a2a", overlay: "mist" },
    motions: ["pole a dinghy through a creek", "look up at a hive", "freeze at a sound in the trees", "wade the mud with care"],
    music: { mood: "spooky", modern: "cinematic", bpm: [50, 70], scale: "minor, sparse", instruments: ["low flute", "frame drum", "insects"], says: "hushed, watchful forest; the tiger is felt more than seen" },
    ambience: ["tide lapping", "kingfisher", "monkeys", "distant roar (rare)", "dripping leaves"],
    font: { title: ["Tiro Bangla", "Atma"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["Bonbibi appears only in folklore tone, as a shrine or story, never mocked (rule 7)", "tiger attacks never graphic; danger by absence and sound", "forest communities are skilled workers, not exotic (rules 28, 48)"],
    rules: [7, 28, 48], sensitive: ["tiger attack", "forest rights", "piracy"], review: NONE,
    says: "the Sundarbans edge: mangroves, tidal creeks, honey collectors, the forest guard, the felt presence of the tiger",
  }),

  // ══ old Dhaka zamindar house and panchayet ══
  P({
    id: "old_dhaka_zamindar", kind: "bangla", name: { en: "old Dhaka zamindar house and panchayet", bn: "পুরান ঢাকার জমিদার বাড়ি ও পঞ্চায়েত" }, era: "colonial", years: { from: 1800, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "bd", words: ["zamindar", "zamindar house", "panchayet", "panchayat", "old dhaka", "mansion", "জমিদার", "জমিদার বাড়ি", "পঞ্চায়েত", "পুরান ঢাকা", "সর্দার"],
    places: [
      recipe({
        id: "zamindar_house", name: { en: "zamindar mansion (lived-in)", bn: "জমিদার বাড়ি" }, group: "built", outdoor: true, tags: ["zamindar", "mansion", "colonial", "old_dhaka", "rich"],
        words: ["zamindar house", "zamindar bari", "zamindar mansion", "mansion", "jomidar bari", "জমিদার বাড়ি", "জমিদারবাড়ি", "রাজবাড়ির সামনে"],
        says: "a whole, lived-in zamindar mansion: columns, pediment, green shutters, a front lawn with a palki at rest (the ruin is haunted_house)",
        defaults: { year: 1905, wealth: "rich", hour: 16 },
        layers: {
          sky: SKY(),
          far: [far(["treeline_village", "skyline_colonial"])],
          mid: [S("zamindar_house", { x: [0.45, 0.55], y: F + 50, s: [0.8, 0.88] }), S(["palm_coconut", "krishnachura", "mango"], { n: [1, 2], edges: true, x: [0, 1], y: F + 70, s: [0.6, 0.75], flip: true })],
          ground: [ground(["ground_grass", "ground_brick"])],
          near: [near(["flower_pots"], { n: [1, 2] })],
        },
      }),
      recipe({
        id: "panchayet_hall", name: { en: "old Dhaka panchayet hall", bn: "পঞ্চায়েতের বৈঠকখানা" }, group: "interior", outdoor: false, tags: ["old_dhaka", "panchayet", "meeting", "elders", "zamindar"],
        words: ["panchayet", "panchayat", "baithak", "sardar's hall", "mohalla meeting", "পঞ্চায়েত", "বৈঠকখানা", "সর্দারবাড়ি", "মহল্লার বৈঠক"],
        says: "an arcaded hall opening on a courtyard: a white-sheeted takht with bolsters where the sardar and elders sit, a hurricane lamp, a wall clock",
        depth: IN_DEPTH, defaults: { year: 1930, wealth: "rich" },
        layers: {
          ...SHELL(["wall_colonnade"], ["floor_red_cement", "floor_tile"], ["ceiling_concrete"]),
          mid: [S("takht", { x: [0.45, 0.55], y: F + 80, s: [1, 1.05] }), wallBits(["wall_clock", "photo_frame"], [1, 1])],
          near: [near(["hurricane_lamp", "kolshi"], { n: [1, 1] })],
          framers: [S("ceiling_fan", { p: 0.5, x: [0.45, 0.55], y: 110, when: { yearFrom: 1930 } })],
        },
        pal: { wall: ["#f0d8b0", "#e8c8c0", "#f2e8d0"] },
      }),
    ],
    costumes: [
      row("old_dhaka_zamindar", { id: "oz_zamindar", label: "zamindar's achkan, churidar and shawl", bn: "জমিদারের আচকান", silhouette: "long_top", who: "male", ages: ["adult", "middle", "old"], years: [1800, 1960], top: G("knee", "fitted", "own", "border", "long", "gold"), bottom: G("ankle", "fitted", "light"), headwear: ["turban", "none"], shoes: "shoes", old: { top: "panjabi", bottom: "salwar" }, roles: { en: "zamindar|landlord|babu|nawab", bn: ["জমিদার", "বাবু", "নবাব"] } }),
      row("old_dhaka_zamindar", { id: "oz_sardar", label: "mohalla sardar's white panjabi, lungi and shawl", bn: "সর্দারের পোশাক", silhouette: "long_top", who: "male", ages: ["middle", "old"], years: [1850, 2100], top: G("knee", "straight", "light", "plain", "long"), bottom: G("ankle", "draped", "own", "checks", undefined, "light"), shoes: "sandal", old: { top: "panjabi", bottom: "lungi" }, roles: { en: "sardar|elder|panchayet|matbor|headman", bn: ["সর্দার", "মাতবর", "মুরুব্বি", "পঞ্চায়েত"] } }),
      row("old_dhaka_zamindar", { id: "oz_ginni", label: "mistress of the house in a broad-bordered sari with keys at the waist", bn: "গিন্নির শাড়ি", silhouette: "saree", who: "female", ages: ["adult", "middle", "old"], years: [1800, 2100], top: G("chest", "fitted", "second", "plain", "short"), bottom: G("ankle", "draped", "own", "border", undefined, "gold"), headwear: ["anchal_head"], shoes: "sandal", old: { top: "blouse", bottom: "saree" }, roles: { en: "lady of the house|zamindar's wife|ginni|mistress", bn: ["গিন্নি", "গিন্নিমা", "জমিদার গিন্নি"] } }),
    ],
    props: [
      prop("pack_paan_box", "paan box", "পানের বাটা", "paan box|paandan|পানদান|বাটা", "tin_trunk", { tint: "#c9a227", says: "a brass paan box (the trunk builder in brass)" }),
      prop("pack_ledger_khata", "zamindari ledger", "জমিদারি খাতা", "khatian|zamindari ledger|খতিয়ান", "khata", { tint: "#7a2a2a" }),
      prop("pack_hand_fan", "palm hand fan", "তালপাতার পাখা", "talpatar pakha|tal pakha|তালপাখা", "hand_fan"),
      prop("pack_gramophone", "gramophone", "কলের গান", "gramophone|kaler gaan|কলের গান|record player", "cassette_player", { says: "a gramophone (the cassette builder stands in until a gramophone builder exists)" }),
    ],
    palette: { swatches: ["#f0d8b0", "#2f6a4a", "#c9a227", "#8a2a2a", "#f8f4ea", "#3a5a7a"] },
    grade: { tint: "#f4e0c0", shadow: "#5a4030", overlay: "sepia" },
    motions: ["the sardar's measured judgement gesture", "offer paan on a tray", "elders nod in a row", "fan oneself slowly"],
    music: { mood: "warm", bpm: [60, 85], scale: "raga Yaman-like evening mood", instruments: ["sitar", "tabla", "esraj", "gramophone crackle"], says: "an old-house afternoon; dignified, a little sepia" },
    ambience: ["pigeons", "rickshaw bells beyond the gate", "clock tick", "courtyard chatter", "fan creak"],
    font: { title: ["Tiro Bangla", "Galada"] },
    tone: { preset: "stylised", maxIntensity: 2 },
    respect: ["real zamindar families and Old Dhaka houses are not named or copied; the mansion is generic (rule 26)", "the panchayet's judgement scenes target ideas, never caste or religion (rules 9, 28)", "colonial history drawn neither as nostalgia for privilege nor caricature"],
    rules: [9, 26, 28], review: NONE,
    says: "the whole, lived-in zamindar mansion and the Old Dhaka panchayet hall: sardars, elders, paan, ledgers, sepia afternoons",
  }),
];
