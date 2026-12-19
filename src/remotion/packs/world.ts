import { ADULTS, ALL, F, FOG, G, GROWN, IN_DEPTH, S, SHELL, SKY, far, ground, near, prop, recipe, row, wallBits } from "./kit";
import type { Pack, PackReview } from "./types";

/**
 * World P1 packs (MASTER item 36, §2.10; research 11 §1, §9 order): medieval Europe, ancient Egypt, the Mughal
 * court, an Ottoman/Safavid bazaar, Edo and Joseon villages, a Wild-West-lite town, a 1920s city, a 1970s city, a
 * near-future city and a space station.
 *
 * Every pack is generic and original: no real ruler's likeness (rules 26–27), no regime insignia or real flags
 * (rule 44), no film, anime, drama or game designs (rule 36). Non-European packs are marked "reviewer sign-off
 * pending" in data, as MASTER rule 50 requires: they WORK now (the place, look and prop systems use them), and the
 * review status travels with every plan and look they make so the publish step can hold a reel for the reviewer.
 */
const P = (p: Pack): Pack => p;
const NONE: PackReview = { status: "none", note: "no named cultural reviewer required; the owner's checklist applies (rule 42)" };
const PENDING = (who: string): PackReview => ({ status: "pending", note: `reviewer sign-off pending (rule 50): ${who}` });

export const WORLD_PACKS: Pack[] = [
  // ══ medieval Europe village (11 §1.8) ══
  P({
    id: "medieval_europe", kind: "world", name: { en: "medieval European village", bn: "মধ্যযুগের ইউরোপীয় গ্রাম" }, era: "medieval_europe", years: { from: 900, to: 1450 }, priority: "P1",
    placeCulture: "global", lookCulture: "europe", words: ["medieval", "castle", "knight", "village of the kingdom", "fairy tale", "মধ্যযুগ", "দুর্গ", "নাইট"],
    places: [
      recipe({
        id: "medieval_village", name: { en: "medieval village square", bn: "মধ্যযুগের গ্রাম" }, group: "built", outdoor: true, tags: ["medieval", "europe", "village", "castle", "fairy"],
        words: ["medieval village", "castle village", "village square", "kingdom village", "মধ্যযুগের গ্রাম", "দুর্গের গ্রাম"],
        says: "half-timbered cottages round a stone well, a castle on the far hill, a cart and hay, forest at the edges",
        defaults: { era: "medieval_europe", culture: "global", season: "sharat", hour: 11 },
        layers: {
          sky: SKY([FOG]),
          far: [far(["castle_far"])],
          mid: [S("house_timber", { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 40, F + 80], s: [0.62, 0.78], gap: true, flip: true }), S(["tree_generic", "bush"], { n: [1, 2], x: [0.2, 0.8], y: [F + 10, F + 30], s: [0.5, 0.65], flip: true }), S("haystack", { p: 0.5, x: [0.3, 0.7], y: F + 30, s: [0.45, 0.55] })],
          ground: [ground(["ground_mud_path", "ground_grass"])],
          near: [near(["well_stone"], { y: [F + 230, F + 280], s: [0.9, 1] }), near(["chickens", "goat", "sacks"], { n: [1, 2] })],
        },
        pal: { roofTile: ["#8a4a3a", "#6a5a4a"], thatch: ["#c8a050", "#b89040"] },
      }),
      recipe({
        id: "castle_hall", name: { en: "castle great hall", bn: "দুর্গের হলঘর" }, group: "interior", outdoor: false, tags: ["medieval", "castle", "hall", "king", "feast"],
        words: ["castle hall", "great hall", "throne hall", "king's hall", "দুর্গের হলঘর", "রাজার হলঘর"],
        says: "a stone hall with tall windows, banners, a long table and candles; a throne at the end",
        depth: IN_DEPTH, defaults: { era: "medieval_europe", culture: "global", wealth: "rich", hour: 19.6 },
        layers: {
          ...SHELL(["wall_brick", "wall_concrete"], ["floor_wood", "floor_tile"], ["ceiling_concrete"]),
          mid: [S("arch", { n: [2, 2], x: [0.15, 0.85], edges: true, y: F - 40, s: [1, 1.1], gap: true }), S("banner", { n: [1, 2], x: [0.3, 0.7], y: F - 560, s: [0.8, 0.9], gap: true }), S("wood_table", { x: [0.5, 0.5], y: F + 120, s: [1.3, 1.4] })],
          near: [near(["candles"], { n: [1, 2] })],
        },
        pal: { wall: ["#8c8c88", "#7a7a78"], brick: ["#8c8c88"] },
      }),
    ],
    costumes: [
      row("medieval_europe", { id: "me_peasant", label: "peasant's wool tunic, hose and hood", bn: "কৃষকের টিউনিক", silhouette: "long_top", who: "any", ages: ALL, years: [900, 1450], top: G("knee", "straight", "own", "plain", "long"), bottom: G("ankle", "fitted", "faded"), shoes: "boots", old: { top: "kurta", bottom: "pants" }, everyday: true }),
      row("medieval_europe", { id: "me_kirtle", label: "kirtle gown with an apron and a coif", bn: "কির্টল গাউন", silhouette: "dress", who: "female", ages: ALL, years: [900, 1450], top: G("waist", "fitted", "own", "plain", "long"), bottom: G("ankle", "flared", "second"), headwear: ["mob_cap"], shoes: "shoes", old: { top: "dress", bottom: "skirt" }, everyday: true }),
      row("medieval_europe", { id: "me_knight", label: "knight's mail, surcoat with a plain device, helm", bn: "নাইটের বর্ম", silhouette: "uniform", who: "any", ages: ["young", "adult", "middle"], years: [900, 1450], top: G("hip", "straight", "own", "border", "long", "steel"), bottom: G("ankle", "fitted", "steel"), headwear: ["knight_helm"], shoes: "boots", old: { top: "uniform", bottom: "pants" }, roles: { en: "knight|guard|soldier|squire", bn: ["নাইট", "যোদ্ধা", "প্রহরী"] } }),
      row("medieval_europe", { id: "me_smith", label: "blacksmith's leather apron over a tunic", bn: "কামারের অ্যাপ্রন", silhouette: "long_top", who: "any", ages: ADULTS, years: [900, 1450], top: G("knee", "straight", "#6a4a32", "plain", "short"), bottom: G("ankle", "fitted", "dark"), shoes: "boots", old: { top: "kurta", bottom: "pants" }, roles: { en: "blacksmith|smith|baker|miller", bn: ["কামার", "রুটিওয়ালা"] } }),
    ],
    props: [
      prop("pack_tankard", "wooden tankard", "কাঠের মগ", "tankard|mead mug", "mug", { tint: "#8a5a32" }),
      prop("pack_trencher", "bread trencher", "রুটির থালা", "trencher|loaf", "bread"),
      prop("pack_quill_scroll", "parchment and quill", "পার্চমেন্ট", "parchment|quill|scroll|পার্চমেন্ট", "letter", { tint: "#e8d8b0" }),
      prop("pack_heraldic_shield", "heraldic shield (invented device)", "নকশাদার ঢাল", "heraldic shield|coat of arms", "shield"),
      prop("pack_lute", "lute", "ল্যুট", "lute|minstrel", "dotara", { says: "a lute (the dotara builder stands in)" }),
    ],
    palette: { swatches: ["#8c8c88", "#2f5d3a", "#a6262a", "#22408f", "#d4a63a", "#efe8d8"] },
    grade: { tint: "#e6ece4", shadow: "#3a4a4a", overlay: "none" },
    motions: ["kneel-and-knight (sword touch)", "sword salute", "bow to the throne", "raise a tankard toast", "jousting charge (comic, no injury)"],
    music: { mood: "heroic", bpm: [100, 130], scale: "Dorian / Mixolydian", instruments: ["lute", "recorder", "hurdy-gurdy drone", "tabor drum"], says: "feast reels lively; castle mystery slow; battle brass at low intensity" },
    ambience: ["castle wind", "torches", "horses", "blacksmith hammer", "tavern murmur"],
    font: { title: ["UnifrakturMaguntia", "Grenze Gotisch", "MedievalSharp", "Almendra"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["chapels only as exteriors, never comic sets (rule 4)", "heraldry is invented; no real family arms or crusader crosses", "combat by intensity, never graphic"],
    rules: [4, 36, 44], review: NONE,
    says: "the fairy-tale and knights pack: a village under the castle, the great hall, peasants, knights and smiths",
  }),

  // ══ ancient Egypt (11 §1.2) ══
  P({
    id: "ancient_egypt", kind: "world", name: { en: "ancient Egypt", bn: "প্রাচীন মিশর" }, era: "ancient_egypt", years: { from: -3100, to: -30 }, priority: "P1",
    placeCulture: "global", lookCulture: "global", words: ["ancient egypt", "egypt", "pharaoh", "pyramid", "nile", "mummy", "মিশর", "ফেরাউন", "পিরামিড", "নীলনদ", "মমি"],
    places: [
      recipe({
        id: "nile_village", name: { en: "Nile village under the pyramids", bn: "নীলনদের গ্রাম" }, group: "built", outdoor: true, tags: ["egypt", "ancient", "river", "village", "desert"],
        words: ["nile village", "nile bank", "ancient egypt village", "pyramids", "নীলনদের তীর", "পিরামিডের দেশ"],
        says: "flat-roofed mud-brick houses by the Nile, date palms and reeds, pyramids on the far dunes",
        defaults: { era: "ancient_egypt", culture: "global", season: "grishmo", hour: 10, weather: "heat" },
        layers: {
          sky: SKY(),
          far: [far(["pyramid_far"])],
          mid: [S("house_mudbrick", { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 40, F + 80], s: [0.6, 0.75], gap: true, flip: true }), S("palm_date", { n: [2, 3], x: [0, 1], y: [F + 20, F + 60], s: [0.6, 0.8], flip: true })],
          ground: [ground(["ground_sand"])],
          near: [near(["reeds", "kolshi", "goat"], { n: [1, 2] })],
        },
        pal: { ground: ["#e3c58a", "#d8b878"], mud: ["#d0a878", "#c89a6a"] },
      }),
      recipe({
        id: "egypt_temple", name: { en: "ancient temple gateway", bn: "প্রাচীন মন্দির-তোরণ" }, group: "built", outdoor: true, tags: ["egypt", "ancient", "temple", "gate", "history"],
        words: ["egyptian temple", "temple gate", "pylon", "obelisk", "মিশরের মন্দির", "ওবেলিস্ক"],
        says: "a sandstone pylon gate with painted columns and two obelisks over a paved forecourt (generic, no readable inscriptions)",
        defaults: { era: "ancient_egypt", culture: "global", season: "grishmo", hour: 16.5 },
        layers: {
          sky: SKY(),
          far: [far(["pyramid_far"], { p: 0.5 })],
          mid: [S("temple_pylon", { x: [0.48, 0.52], y: F + 60, s: [0.85, 0.92] }), S("palm_date", { n: [1, 2], edges: true, x: [0, 1], y: F + 60, s: [0.6, 0.75], flip: true })],
          ground: [ground(["ground_sand", "ground_brick"])],
        },
        pal: { ground: ["#e3c58a"] },
      }),
    ],
    costumes: [
      row("ancient_egypt", { id: "eg_kilt", label: "linen shendyt kilt and broad collar", bn: "লিনেনের শেন্দিত", silhouette: "shorts", who: "male", ages: GROWN, years: [-3100, -30], top: G("waist", "fitted", "#c8a070", "plain", "none"), bottom: G("knee", "draped", "light", "border", undefined, "gold"), shoes: "sandal", old: { top: "tshirt", bottom: "shorts" }, everyday: true }),
      row("ancient_egypt", { id: "eg_sheath", label: "linen sheath dress with a broad collar", bn: "লিনেনের পোশাক", silhouette: "dress", who: "female", ages: GROWN, years: [-3100, -30], top: G("ankle", "fitted", "light", "border", "none", "#2fa4a9"), shoes: "sandal", old: { top: "dress", bottom: "skirt" }, everyday: true }),
      row("ancient_egypt", { id: "eg_scribe", label: "scribe's kilt and shoulder sash", bn: "লিপিকারের পোশাক", silhouette: "shorts", who: "any", ages: ADULTS, years: [-3100, -30], top: G("waist", "draped", "light", "plain", "none"), bottom: G("knee", "draped", "light"), shoes: "sandal", old: { top: "tshirt", bottom: "shorts" }, roles: { en: "scribe|clerk|priest", bn: ["লিপিকার", "পুরোহিত"] } }),
      row("ancient_egypt", { id: "eg_ruler", label: "a generic ruler's pleated robe, striped headcloth and gold collar", bn: "শাসকের পোশাক", silhouette: "robe", who: "any", ages: ["young", "adult", "middle", "old"], years: [-3100, -30], top: G("ankle", "flared", "light", "border", "short", "gold"), headwear: ["headwrap"], shoes: "sandal", old: { top: "robe", bottom: "pants" }, roles: { en: "pharaoh|king|queen|ruler", bn: ["ফেরাউন", "রাজা", "রানী"] } }),
    ],
    props: [
      prop("pack_papyrus", "papyrus scroll", "প্যাপিরাস", "papyrus|scroll|প্যাপিরাস", "letter", { tint: "#e3c58a" }),
      prop("pack_water_jar", "clay water jar", "মাটির জালা", "amphora|water jar|clay jar", "kolshi"),
      prop("pack_felucca", "felucca boat", "ফেলুক্কা নৌকা", "felucca|reed boat", "dingi"),
      prop("pack_stone_block", "building stone block", "পাথরের খণ্ড", "stone block|building stone", "rock", { tint: "#d8c08a" }),
    ],
    palette: { swatches: ["#e3c58a", "#1f4e9a", "#2fa4a9", "#d4a017", "#b3412b", "#3a2e22"] },
    grade: { tint: "#f8e8c0", shadow: "#2a4a7a", overlay: "haze" },
    motions: ["profile pose (arms angled; comic dance)", "bow with arms raised", "scribe writing cross-legged", "haul-the-stone rope team"],
    music: { mood: "tense", bpm: [80, 100], scale: "Hijaz (phrygian dominant)", instruments: ["oud-like plucks", "ney flute", "frame drum", "sistrum"], says: "desert sun and mystery; tomb scenes add low drones" },
    ambience: ["Nile water", "reed rustle", "desert wind", "chisel taps", "temple echo"],
    font: { title: ["Cinzel Decorative", "Marcellus"], script: "Noto Sans Egyptian Hieroglyphs (decorative decals only, never readable text)" },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["Prophet Musa (Moses) is never drawn (rule 1); the Firaun story is narrated, its ruler generic", "no real pharaoh's face or named mummy (rules 26–27)", "living Egyptian culture is not 'lost' or exotic; no curse caricature of Arabs (rule 50)", "whipped labour is never shown; pyramid builders were paid workers"],
    rules: [1, 26, 27, 36, 50], sensitive: ["religion (Musa story)", "slavery myths"], review: PENDING("an Egyptologist or Egyptian cultural reviewer for dress, motifs and the Musa narration"),
    says: "ancient Egypt: Nile villages, temple gates, pyramids on the horizon, scribes and a generic ruler",
  }),

  // ══ Mughal court (11 §1.12) ══
  P({
    id: "mughal_court", kind: "world", name: { en: "Mughal court", bn: "মুঘল দরবার" }, era: "mughal_court", years: { from: 1526, to: 1857 }, priority: "P1",
    placeCulture: "bd", lookCulture: "south_asia", words: ["mughal", "mughal-era", "moghul", "mogul", "darbar", "durbar", "badshah", "nawab", "subahdar", "akbar birbal", "মুঘল", "মোগল", "মোঘল", "দরবার", "বাদশাহ", "নবাব", "সুবেদার", "বীরবল"],
    places: [
      recipe({
        id: "mughal_darbar", name: { en: "Mughal darbar hall", bn: "মুঘল দরবার" }, group: "interior", outdoor: false, tags: ["mughal", "court", "palace", "darbar", "history"],
        words: ["darbar", "durbar", "mughal court", "diwan", "audience hall", "badshah's court", "দরবার", "মুঘল দরবার", "দিওয়ান", "বাদশাহর দরবার"],
        says: "a hall of cusped arches in pale stone with an inlay band and a red dado, a throne dais under a fringed canopy, lamps",
        depth: IN_DEPTH, defaults: { era: "mughal_court", year: 1650, wealth: "rich", hour: 18.5 },
        layers: {
          ...SHELL(["mughal_arcade"], ["floor_carpet", "floor_tile"], ["ceiling_concrete"]),
          mid: [S("throne_dais", { x: [0.48, 0.52], y: F + 40, s: [0.9, 0.95] })],
          near: [near(["candles"], { n: [1, 2] })],
          framers: [S("lantern_brass", { p: 0.6, x: [0.5, 0.5], y: 0, w: 1080 })],
        },
        pal: { floor: ["#6e1a2b", "#c8b898"] },
      }),
      recipe({
        id: "mughal_garden", name: { en: "char-bagh palace garden", bn: "চারবাগ বাগান" }, group: "built", outdoor: true, tags: ["mughal", "garden", "palace", "fountain"],
        words: ["mughal garden", "char bagh", "charbagh", "palace garden", "fountain garden", "মুঘল বাগান", "চারবাগ", "প্রাসাদের বাগান"],
        says: "a walled garden with a straight water channel and playing fountains, cypress-like trees and a pavilion of arches behind",
        defaults: { era: "mughal_court", year: 1650, season: "boshonto", hour: 17 },
        layers: {
          sky: SKY(),
          far: [far(["skyline_domes"])],
          mid: [S("boundary_wall", { x: [0.5, 0.5], y: F + 10, w: 1400, s: [1, 1] }), S(["tree_generic", "mango", "shimul"], { n: [2, 3], edges: true, x: [0, 1], y: F + 50, s: [0.55, 0.7], flip: true })],
          ground: [ground(["ground_grass", "ground_brick"])],
          near: [S("water_channel", { x: [0.5, 0.5], y: F + 330, s: [1.2, 1.3] }), near(["flower_pots", "bush"], { n: [1, 2] })],
        },
      }),
    ],
    costumes: [
      row("mughal_court", { id: "mg_courtier", label: "courtier's flared jama with a patka sash and turban", bn: "দরবারির জামা", silhouette: "long_top", who: "male", ages: ADULTS, years: [1526, 1857], top: G("knee", "flared", "own", "border", "long", "gold"), bottom: G("ankle", "fitted", "light"), headwear: ["turban"], shoes: "shoes", old: { top: "panjabi", bottom: "salwar" }, draft: true, roles: { en: "courtier|minister|wazir|vizier|amir|birbal", bn: ["দরবারি", "উজির", "মন্ত্রী", "আমির", "বীরবল"] }, everyday: true }),
      row("mughal_court", { id: "mg_badshah", label: "a generic badshah's brocade jama, jewelled sash and plumed turban", bn: "বাদশাহর পোশাক", silhouette: "long_top", who: "male", ages: ["adult", "middle", "old"], years: [1526, 1857], top: G("knee", "flared", "gold", "border", "long", "own"), bottom: G("ankle", "fitted", "light"), headwear: ["turban"], shoes: "shoes", old: { top: "panjabi", bottom: "salwar" }, draft: true, roles: { en: "badshah|emperor|king|nawab|sultan", bn: ["বাদশাহ", "সম্রাট", "নবাব", "সুলতান"] } }),
      row("mughal_court", { id: "mg_begum", label: "begum's peshwaz gown with a dupatta over the head", bn: "বেগমের পেশোয়াজ", silhouette: "dress", who: "female", ages: ADULTS, years: [1526, 1857], top: G("waist", "fitted", "own", "floral", "long", "gold"), bottom: G("ankle", "flared", "own", "border", undefined, "gold"), headwear: ["orna_head"], shoes: "shoes", old: { top: "dress", bottom: "skirt" }, draft: true, roles: { en: "begum|queen|princess|lady", bn: ["বেগম", "রানী", "শাহজাদি"] }, everyday: true }),
      row("mughal_court", { id: "mg_guard", label: "palace guard's angrakha and turban", bn: "প্রহরীর অঙ্গরাখা", silhouette: "long_top", who: "male", ages: ["young", "adult", "middle"], years: [1526, 1857], top: G("knee", "straight", "#6e1a2b", "plain", "long"), bottom: G("ankle", "fitted", "light"), headwear: ["turban"], shoes: "shoes", old: { top: "panjabi", bottom: "salwar" }, draft: true, roles: { en: "guard|sentry|soldier|sepoy", bn: ["প্রহরী", "সিপাহি", "পাহারাদার"] } }),
    ],
    props: [
      prop("pack_firman", "sealed firman scroll", "ফরমান", "firman|farman|decree|ফরমান|শাহি ফরমান", "letter", { tint: "#f3ede0" }),
      prop("pack_peacock_fan", "peacock-feather fan", "ময়ূরপাখা", "peacock fan|chamar|মোরপাখা", "hand_fan", { tint: "#1f7a4c" }),
      prop("pack_chessboard", "chaupar / chess board", "শতরঞ্জ", "chess|shatranj|chaupar|দাবা|শতরঞ্জ", "ludo"),
      prop("pack_attar", "attar bottle", "আতরের শিশি", "attar|itr|perfume|আতর", "bottle", { tint: "#c9a227" }),
      prop("pack_mohur", "gold coins", "মোহর", "mohur|gold coins|আশরফি|মোহর", "taka", { tint: "#c9a227" }),
    ],
    palette: { swatches: ["#6e1a2b", "#1f7a4c", "#c9a227", "#f3ede0", "#e8a030", "#2a1a2a"] },
    grade: { tint: "#fbe8c8", shadow: "#4a1a2a", overlay: "paper" },
    motions: ["kornish salute (hand to forehead, bow)", "adab", "the wazir's whispered aside", "clap for the musicians", "hand a scroll on a tray"],
    music: { mood: "warm", bpm: [60, 90], scale: "raga Yaman (evening), Darbari (court)", instruments: ["sitar", "sarangi", "tabla", "tanpura drone", "shehnai for processions"], says: "Hindustani court music; qawwali claps for celebrations" },
    ambience: ["fountains", "peacocks", "courtiers' murmur", "ghungroo", "distant naqqara drum"],
    font: { title: ["Gulzar", "Noto Nastaliq Urdu", "Amiri", "Cormorant Garamond"], script: "Tiro Bangla for Bangla titles" },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["no real emperor's likeness: the badshah and wazir are generic (rules 26–27); Siraj and Mir Jafar may be named in history formats, drawn generically", "mosques only as exteriors, never comic (rule 4); no hookah except villain-optional P2 (rule 17)", "Akbar–Birbal-style wit is original, never copied from a broadcast series (rule 36)", "Hindu and Muslim courtiers alike, religion never marks villainy (rule 8)"],
    rules: [4, 8, 17, 26, 27, 36, 50], sensitive: ["communal history", "Plassey 1757"], review: PENDING("a South Asian history and costume reviewer for court dress, etiquette and music"),
    says: "the Mughal and Nawabi court: the darbar hall, the char-bagh, a generic badshah, wazirs, begums, firmans and mohurs",
  }),

  // ══ Ottoman / Safavid bazaar (MASTER §2.10 P1 candidate) ══
  P({
    id: "ottoman_safavid", kind: "world", name: { en: "Ottoman / Safavid bazaar", bn: "অটোমান / সাফাভিদ বাজার" }, era: "ottoman_safavid", years: { from: 1450, to: 1750 }, priority: "P1",
    placeCulture: "global", lookCulture: "arab", words: ["ottoman", "safavid", "grand bazaar", "isfahan", "istanbul old", "covered bazaar", "caravanserai", "অটোমান", "সাফাভিদ", "বাজার", "সরাইখানা"],
    places: [recipe({
      id: "covered_bazaar", name: { en: "covered bazaar", bn: "ছাদঢাকা বাজার" }, group: "interior", outdoor: false, tags: ["bazaar", "ottoman", "safavid", "market", "history"],
      words: ["covered bazaar", "grand bazaar", "old bazaar", "spice bazaar", "caravanserai", "ছাদঢাকা বাজার", "মসলার বাজার", "সরাইখানা"],
      says: "vaulted brick arcades with light falling through roof openings, niches heaped with copper, spice and cloth, hanging carpets and pierced lanterns",
      depth: IN_DEPTH, defaults: { era: "ottoman_safavid", year: 1600, culture: "global", hour: 15, crowd: "busy" },
      layers: {
        ...SHELL(["bazaar_vault"], ["floor_tile", "floor_clay"], ["ceiling_concrete"]),
        mid: [S("carpet_hang", { n: [1, 2], x: [0.08, 0.92], edges: true, y: F + 20, s: [0.7, 0.8], gap: true }), S("crowd_strip", { p: 0.6, x: [0.5, 0.5], y: F + 60, w: 1300, s: [0.75, 0.75] })],
        near: [near(["sacks", "kolshi"], { n: [1, 2] })],
        framers: [S("lantern_brass", { x: [0.5, 0.5], y: 0, w: 1080 })],
      },
      pal: { floor: ["#c8a878", "#b89868"], brick: ["#b87850"] },
    })],
    costumes: [
      row("ottoman_safavid", { id: "os_merchant", label: "merchant's long kaftan with a sash and a wrapped turban", bn: "সওদাগরের কাফতান", silhouette: "robe", who: "male", ages: ADULTS, years: [1450, 1750], top: G("ankle", "straight", "own", "stripes", "long", "second"), headwear: ["turban"], shoes: "shoes", old: { top: "robe", bottom: "pants" }, draft: true, roles: { en: "merchant|trader|shopkeeper|carpet seller|spice seller", bn: ["সওদাগর", "ব্যবসায়ী", "দোকানি"] }, everyday: true }),
      row("ottoman_safavid", { id: "os_woman", label: "long robe over loose trousers with a head scarf and veil", bn: "লম্বা জামা ও ওড়না", silhouette: "robe", who: "female", ages: GROWN, years: [1450, 1750], top: G("ankle", "flared", "own", "floral", "long", "second"), headwear: ["hijab"], shoes: "shoes", old: { top: "robe", bottom: "salwar" }, draft: true, everyday: true }),
      row("ottoman_safavid", { id: "os_scholar", label: "scholar's dark robe and white turban", bn: "পণ্ডিতের জোব্বা", silhouette: "robe", who: "male", ages: ["middle", "old"], years: [1450, 1750], top: G("ankle", "straight", "dark", "plain", "long"), headwear: ["turban"], shoes: "shoes", old: { top: "robe", bottom: "pants" }, draft: true, roles: { en: "scholar|astronomer|teacher|calligrapher", bn: ["পণ্ডিত", "জ্যোতির্বিদ", "শিক্ষক"] } }),
    ],
    props: [
      prop("pack_dallah", "coffee pot", "কফির পাত্র", "dallah|coffee pot|ibrik", "kettle", { tint: "#b87333" }),
      prop("pack_brass_tray", "brass tray of dates", "খেজুরের থালা", "brass tray|tray of dates|খেজুর", "plate", { tint: "#c9a227" }),
      prop("pack_spice_sack", "open spice sack", "মসলার বস্তা", "spice sack|saffron|spices|মসলা", "sack", { tint: "#e8a030" }),
      prop("pack_rolled_carpet", "rolled carpet", "গালিচা", "carpet|rug|গালিচা|কার্পেট", "mat", { tint: "#a3202d" }),
      prop("pack_astrolabe", "astrolabe", "অ্যাস্ট্রোলেব", "astrolabe|অ্যাস্ট্রোলেব", "wall_clock", { tint: "#c9a227", says: "an astrolabe (the clock builder in brass stands in)" }),
    ],
    palette: { swatches: ["#1d9ba6", "#a3202d", "#d4a017", "#b87850", "#1f3e7a", "#f2e8d0"] },
    grade: { tint: "#f8e4c0", shadow: "#2a2a4a", overlay: "dust" },
    motions: ["merchant's haggle with open palms", "hand-on-heart bow", "unroll a carpet with a flourish", "weigh spice on a hand scale"],
    music: { mood: "warm", bpm: [90, 120], scale: "maqam Hijaz / Rast", instruments: ["oud", "qanun", "ney", "darbuka", "riq"], says: "bustling and bright; magic moments rise on ney and shimmer" },
    ambience: ["bazaar crowd", "copper hammering", "fountain", "camel bells", "distant market calls (no azan cut for comedy, rule 5)"],
    font: { title: ["Aref Ruqaa", "Reem Kufi", "Lalezar", "Marcellus"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["no Orientalist caricature: villains never coded by Arab, Turkish or Persian features (rules 9, 50)", "mosques only as exteriors and far silhouettes (rule 4); azan never cut for a joke (rule 5)", "no real sultan or shah; rulers generic (rules 26–27)", "no fake 'Arabic-style' Latin fonts"],
    rules: [4, 5, 9, 26, 27, 50], review: PENDING("a Turkish or Persian history and costume reviewer for dress, bazaar crafts and music"),
    says: "an Ottoman or Safavid covered bazaar: vaults, carpets, copper and spice, merchants, scholars and lantern light",
  }),

  // ══ Edo village (11 §1.10, lite: town life, no samurai violence) ══
  P({
    id: "edo_village", kind: "world", name: { en: "Edo-period village street", bn: "এদো যুগের গ্রামের পথ" }, era: "feudal_japan", years: { from: 1603, to: 1868 }, priority: "P1",
    placeCulture: "global", lookCulture: "east_asia", words: ["edo", "old japan", "japanese village", "samurai era", "ninja village", "এদো", "পুরনো জাপান", "জাপানি গ্রাম"],
    places: [recipe({
      id: "edo_street", name: { en: "Edo village street", bn: "এদো গ্রামের পথ" }, group: "built", outdoor: true, tags: ["japan", "edo", "village", "street", "history"],
      words: ["edo street", "edo village", "japanese village street", "old japanese town", "এদো গ্রাম", "জাপানি গ্রামের পথ"],
      says: "wooden houses with paper screens and doorway curtains under tiled roofs, a lantern string, bamboo and a far mountain",
      defaults: { era: "feudal_japan", year: 1750, culture: "global", season: "boshonto", hour: 17.2 },
      layers: {
        sky: SKY([FOG]),
        far: [far(["hills_low"])],
        mid: [S("house_eastasia", { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 40, F + 80], s: [0.62, 0.78], gap: true, flip: true, o: { kind: "edo" } }), S(["bamboo", "shimul"], { n: [1, 2], x: [0.3, 0.7], y: F + 20, s: [0.5, 0.6], flip: true })],
        ground: [ground(["ground_mud_path", "ground_brick"])],
        framers: [S("lantern_string", { p: 0.8, x: [0.5, 0.5], y: 40, w: 1300 })],
      },
      pal: { flower: ["#f4b6c2"], wood: ["#5a3a26"] },
    })],
    costumes: [
      row("edo_village", { id: "ed_kimono", label: "everyday cotton kimono with an obi sash", bn: "কিমোনো", silhouette: "robe", who: "any", ages: ALL, years: [1603, 1868], top: G("ankle", "straight", "own", "stripes", "long", "second"), shoes: "sandal", old: { top: "robe", bottom: "pants" }, draft: true, everyday: true }),
      row("edo_village", { id: "ed_worker", label: "short work jacket, tied hachimaki, close trousers", bn: "কাজের জ্যাকেট", silhouette: "shirt_pant", who: "any", ages: GROWN, years: [1603, 1868], top: G("hip", "straight", "#26417a", "border", "long", "light"), bottom: G("ankle", "fitted", "#26417a"), headwear: ["bandana"], shoes: "sandal", old: { top: "shirt", bottom: "pants" }, draft: true, roles: { en: "carpenter|porter|fisher|farmer|worker", bn: ["কাঠমিস্ত্রি", "কুলি", "শ্রমিক"] }, everyday: true }),
      row("edo_village", { id: "ed_wanderer", label: "traveller's straw hat, cloak and hakama-like trousers", bn: "পথিকের পোশাক", silhouette: "long_top", who: "any", ages: ["young", "adult", "middle"], years: [1603, 1868], top: G("knee", "straight", "own", "plain", "long"), bottom: G("ankle", "flared", "dark"), headwear: ["cone_hat"], shoes: "sandal", old: { top: "kurta", bottom: "pants" }, draft: true, roles: { en: "wanderer|traveller|traveler|ronin|swordsman|ninja", bn: ["পথিক", "যোদ্ধা", "নিনজা"] } }),
    ],
    props: [
      prop("pack_paper_umbrella", "oiled-paper umbrella", "কাগজের ছাতা", "paper umbrella|parasol|wagasa", "umbrella", { tint: "#d9381e" }),
      prop("pack_tea_bowl", "tea bowl", "চায়ের বাটি", "tea bowl|matcha", "bati", { tint: "#5a6a4a" }),
      prop("pack_folding_fan", "folding fan", "ভাঁজ পাখা", "folding fan|sensu", "hand_fan"),
      prop("pack_paper_lantern", "paper lantern", "কাগজের লণ্ঠন", "paper lantern|chochin", "prodip", { state: "lit" }),
    ],
    palette: { swatches: ["#d9381e", "#1a1a1a", "#26417a", "#f4b6c2", "#f4efe0", "#5a5e66"] },
    grade: { tint: "#fbefe4", shadow: "#26417a", overlay: "paper" },
    motions: ["deep bow", "slide a screen door", "carry two buckets on a shoulder pole", "standoff stillness as leaves pass (comic)"],
    music: { mood: "warm", bpm: [60, 90], scale: "in / miyako-bushi", instruments: ["shakuhachi", "koto", "shamisen", "taiko"], says: "calm and airy; a duel is silence and one drum hit" },
    ambience: ["wind chimes", "bamboo creak", "crickets", "wooden sandals on stone", "rain on paper"],
    font: { title: ["Shojumaru", "Yuji Syuku", "Yuji Boku"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["no anime parody of a real series and no copied designs (rule 36)", "no seppuku; rising-sun flag never used (11 §1.10)", "shrine and temple gates only as far exteriors, never comic sets (rule 4)", "Japanese people are not a costume joke; accents are never the gag (rule 9)"],
    rules: [4, 9, 36, 50], review: PENDING("a Japanese history and costume reviewer for dress, architecture and music"),
    says: "an Edo-period village street: wooden houses, paper screens, lanterns, kimono and work jackets, a wandering traveller",
  }),

  // ══ Joseon village (MASTER §2.10 joseon) ══
  P({
    id: "joseon_village", kind: "world", name: { en: "Joseon village", bn: "জোসন যুগের গ্রাম" }, era: "joseon", years: { from: 1392, to: 1897 }, priority: "P1",
    placeCulture: "global", lookCulture: "east_asia", words: ["joseon", "old korea", "korean village", "hanok", "sageuk", "জোসন", "পুরনো কোরিয়া", "কোরিয়ান গ্রাম"],
    places: [recipe({
      id: "joseon_village", name: { en: "Joseon village courtyard", bn: "জোসন গ্রামের উঠান" }, group: "built", outdoor: true, tags: ["korea", "joseon", "village", "hanok", "history"],
      words: ["joseon village", "hanok village", "korean village", "hanok", "জোসন গ্রাম", "হানোক"],
      says: "white-walled hanok houses with timber frames and curved grey roofs, a terrace of storage jars, pine and hills behind",
      defaults: { era: "joseon", culture: "global", year: 1750, season: "hemonto", hour: 15.5 },
      layers: {
        sky: SKY([FOG]),
        far: [far(["hills_low"])],
        mid: [S("house_eastasia", { n: [1, 2], x: [0.04, 0.96], edges: true, y: [F + 40, F + 80], s: [0.66, 0.8], gap: true, flip: true, o: { kind: "joseon" } }), S(["tree_generic", "bamboo"], { n: [1, 2], x: [0.3, 0.7], y: F + 20, s: [0.5, 0.6], flip: true })],
        ground: [ground(["ground_uthan", "ground_mud_path"])],
        near: [near(["onggi_jars"], { y: [F + 220, F + 280], s: [0.9, 1] }), near(["chickens", "bush"], { n: [0, 1] })],
      },
    })],
    costumes: [
      row("joseon_village", { id: "js_hanbok_m", label: "white hanbok jacket and baggy trousers, a black gat hat", bn: "হানবক (পুরুষ)", silhouette: "long_top", who: "male", ages: GROWN, years: [1392, 1897], top: G("knee", "straight", "light", "plain", "long"), bottom: G("ankle", "flared", "light"), headwear: ["top_hat"], shoes: "shoes", old: { top: "kurta", bottom: "pants" }, draft: true, everyday: true }),
      row("joseon_village", { id: "js_hanbok_f", label: "short jeogori jacket over a full chima skirt", bn: "হানবক (নারী)", silhouette: "dress", who: "female", ages: ALL, years: [1392, 1897], top: G("chest", "fitted", "own", "border", "long", "second"), bottom: G("ankle", "flared", "second"), shoes: "shoes", old: { top: "blouse", bottom: "skirt" }, draft: true, everyday: true }),
      row("joseon_village", { id: "js_scholar", label: "scholar's long po coat and gat", bn: "পণ্ডিতের পো কোট", silhouette: "robe", who: "male", ages: ADULTS, years: [1392, 1897], top: G("ankle", "flared", "light", "plain", "long"), headwear: ["top_hat"], shoes: "shoes", old: { top: "robe", bottom: "pants" }, draft: true, roles: { en: "scholar|seonbi|teacher|official|magistrate", bn: ["পণ্ডিত", "শিক্ষক", "কর্মকর্তা"] } }),
    ],
    props: [
      prop("pack_brush_ink", "brush and inkstone", "তুলি ও কালি", "brush|inkstone|calligraphy brush", "paint_brush", { tint: "#1a1a1a" }),
      prop("pack_onggi", "storage jar", "জালা", "onggi|kimchi jar|storage jar", "jar", { tint: "#6a3a22" }),
      prop("pack_jige", "A-frame back carrier", "পিঠের ভারবাহী", "jige|a-frame|back carrier", "ladder", { says: "an A-frame back carrier (the ladder builder stands in)" }),
      prop("pack_gayageum", "zither", "জিথার", "gayageum|zither", "harmonium", { says: "a long zither (the harmonium builder stands in until a zither builder exists)" }),
    ],
    palette: { swatches: ["#f2eee4", "#5a5e66", "#7a4a2a", "#c8402a", "#2f6a8a", "#a8c8a0"] },
    grade: { tint: "#f4f0e6", shadow: "#3a4a5a", overlay: "paper" },
    motions: ["formal bow (hands joined)", "carry a load on an A-frame", "read a scroll aloud", "pour from a jar"],
    music: { mood: "warm", bpm: [60, 90], scale: "pentatonic", instruments: ["gayageum", "haegeum", "janggu"], says: "spacious and dignified" },
    ambience: ["magpies", "wind in pines", "wooden gate creak", "brook", "distant temple bell (far only)"],
    font: { title: ["Nanum Brush Script", "Gowun Batang"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["sageuk parody without real kings; imitate no drama series (rule 36)", "temple gates only as far exteriors (rule 4)", "hanbok shown with care, never a costume gag (rule 50)"],
    rules: [4, 36, 50], review: PENDING("a Korean history and costume reviewer for hanbok, hanok and music"),
    says: "a Joseon village: hanok houses, jars on the terrace, scholars in po coats and gat, hanbok",
  }),

  // ══ Wild-West-lite frontier town (11 §1.14, lite) ══
  P({
    id: "frontier_town", kind: "world", name: { en: "frontier town (Wild-West-lite)", bn: "সীমান্ত শহর" }, era: "wild_west", years: { from: 1860, to: 1900 }, priority: "P1",
    placeCulture: "global", lookCulture: "americas", words: ["wild west", "western town", "frontier town", "cowboy", "ranch", "ওয়াইল্ড ওয়েস্ট", "কাউবয়", "সীমান্ত শহর"],
    places: [recipe({
      id: "frontier_town", name: { en: "frontier town main street", bn: "সীমান্ত শহরের রাস্তা" }, group: "built", outdoor: true, tags: ["frontier", "west", "town", "desert", "street"],
      words: ["frontier town", "wild west town", "western town", "main street", "dusty town", "ওয়াইল্ড ওয়েস্ট শহর", "কাউবয়ের শহর"],
      says: "a dusty main street of false-front wooden shops (store, hotel, bakery), a hitching rail, cacti and dry hills",
      defaults: { era: "wild_west", culture: "global", season: "grishmo", weather: "heat", hour: 13 },
      layers: {
        sky: SKY(),
        far: [far(["hills_low"])],
        mid: [S("western_front", { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 40, F + 80], s: [0.66, 0.8], gap: true })],
        ground: [ground(["ground_mud_path", "ground_sand"])],
        near: [near(["cactus"], { n: [1, 2] }), near(["sacks"], { p: 0.4 })],
      },
      pal: { ground: ["#d8b47a", "#c8a46a"], leaf: ["#7a9a5a"], farA: ["#c8946a"], farB: ["#a8744a"] },
    })],
    costumes: [
      row("frontier_town", { id: "ft_rancher", label: "rancher's checked shirt, vest, jeans and wide hat", bn: "র‍্যাঞ্চারের পোশাক", silhouette: "shirt_pant", who: "any", ages: GROWN, years: [1860, 1900], top: G("hip", "straight", "own", "checks", "long", "light"), bottom: G("ankle", "fitted", "denim"), headwear: ["cowboy_hat"], shoes: "boots", old: { top: "shirt", bottom: "jeans" }, everyday: true, roles: { en: "cowboy|cowgirl|rancher|ranch hand", bn: ["কাউবয়", "র‍্যাঞ্চার"] } }),
      row("frontier_town", { id: "ft_prairie", label: "long prairie dress with an apron and bonnet", bn: "প্রেইরি গাউন", silhouette: "dress", who: "female", ages: ALL, years: [1860, 1900], top: G("waist", "fitted", "own", "floral", "long", "light"), bottom: G("ankle", "flared", "own", "floral", undefined, "light"), headwear: ["mob_cap"], shoes: "boots", old: { top: "dress", bottom: "skirt" }, everyday: true }),
      row("frontier_town", { id: "ft_marshal", label: "town marshal's waistcoat, string tie and hat (no weapon)", bn: "মার্শালের পোশাক", silhouette: "coat", who: "any", ages: ADULTS, years: [1860, 1900], top: G("hip", "fitted", "dark", "plain", "long"), bottom: G("ankle", "straight", "khaki"), headwear: ["cowboy_hat"], shoes: "boots", old: { top: "suit", bottom: "pants" }, roles: { en: "marshal|sheriff|deputy", bn: ["শেরিফ", "মার্শাল"] } }),
      row("frontier_town", { id: "ft_shopkeep", label: "shopkeeper's sleeve garters and waistcoat", bn: "দোকানির ওয়েস্টকোট", silhouette: "shirt_pant", who: "any", ages: ADULTS, years: [1860, 1900], top: G("hip", "fitted", "light", "stripes", "long", "own"), bottom: G("ankle", "straight", "trouser"), shoes: "shoes", old: { top: "shirt", bottom: "pants" }, roles: { en: "shopkeeper|storekeeper|baker|barber|postmaster", bn: ["দোকানি", "নাপিত"] } }),
    ],
    props: [
      prop("pack_lasso", "lasso rope", "ল্যাসো দড়ি", "lasso|lariat", "rope"),
      prop("pack_frontier_lantern", "tin lantern", "টিনের লণ্ঠন", "tin lantern|barn lantern", "hurricane"),
      prop("pack_wagon", "covered wagon", "ঢাকা গাড়ি", "wagon|covered wagon|stagecoach", "bullock_cart", { says: "a covered wagon (the bullock-cart builder with a cloth hood stands in)" }),
      prop("pack_water_bucket", "water bucket", "পানির বালতি", "trough bucket", "bucket"),
      prop("pack_wanted_poster", "notice poster (no faces of real people)", "নোটিশ", "wanted poster|notice", "placard", { text: "NOTICE" }),
    ],
    palette: { swatches: ["#d8b47a", "#a8744a", "#7a9a5a", "#6a3a2a", "#f2e8d0", "#3a5a8a"] },
    grade: { tint: "#fbe2b8", shadow: "#6a3a2a", overlay: "dust" },
    motions: ["bow-legged swagger", "tip the hat", "lasso twirl", "standoff stare with tumbleweed (comic, no draw)"],
    music: { mood: "comic", bpm: [90, 120], scale: "major with whistle hooks", instruments: ["whistle", "harmonica", "acoustic guitar", "coconut-shell hooves"], says: "parody western: whistles, twangs and hoofbeats" },
    ambience: ["wind", "horse hooves", "creaking sign", "spurs", "distant train"],
    font: { title: ["Rye", "Smokum", "Ewert"] },
    tone: { preset: "comic", maxIntensity: 2 },
    respect: ["lite: no guns drawn or fired (rule 15 toon-only weapons stay holstered off-frame); duels end in a comic beat", "Native American peoples are NOT in this pack: they need their own reviewed pack (rule 50); no headdresses or 'war paint' as costume", "no blackface or ethnic caricature in the town (rule 9)"],
    rules: [9, 15, 36, 50], review: NONE,
    says: "a parody frontier town: false-front shops, ranchers, a marshal, lassos and tumbleweed, with no gunplay",
  }),

  // ══ 1920s city (11 §1.16 jazz age, lite) ══
  P({
    id: "city_1920s", kind: "world", name: { en: "1920s city", bn: "১৯২০-এর দশকের শহর" }, era: "jazz_noir", years: { from: 1920, to: 1935 }, priority: "P1",
    placeCulture: "global", lookCulture: "europe", words: ["1920s", "twenties", "jazz age", "roaring twenties", "art deco", "noir", "১৯২০", "বিশের দশক", "জ্যাজ"],
    places: [recipe({
      id: "city_1920s", name: { en: "1920s city street", bn: "১৯২০-এর দশকের রাস্তা" }, group: "built", outdoor: true, tags: ["city", "1920s", "jazz", "street", "deco"],
      words: ["1920s street", "jazz age street", "art deco street", "old city street", "noir street", "১৯২০-এর রাস্তা", "পুরনো শহরের রাস্তা"],
      says: "stepped art-deco buildings with lit sign bands, a boxy period car, iron street lamps and a skyline of spires",
      defaults: { era: "jazz_noir", culture: "global", year: 1926, hour: 20, weather: "drizzle" },
      layers: {
        sky: SKY([FOG]),
        far: [far(["skyline_deco"])],
        mid: [S("deco_facade", { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 30, F + 60], s: [0.6, 0.72], gap: true }), S("lamp_post", { n: [1, 2], edges: true, x: [0.05, 0.95], y: F + 80, s: [0.85, 0.95] })],
        ground: [ground(["ground_road", "ground_footpath"])],
        near: [near(["old_car"], { y: [F + 260, F + 300], s: [0.9, 1] })],
      },
      pal: { farA: ["#7a7a8a"], farB: ["#5a5a6a"] },
    })],
    costumes: [
      row("city_1920s", { id: "c20_suit", label: "three-piece suit, flat cap or fedora", bn: "থ্রি-পিস স্যুট", silhouette: "coat", who: "male", ages: GROWN, years: [1915, 1940], top: G("hip", "fitted", "own", "stripes", "long", "second"), bottom: G("ankle", "straight", "own"), headwear: ["fedora", "cap"], shoes: "shoes", old: { top: "suit", bottom: "pants" }, everyday: true }),
      row("city_1920s", { id: "c20_flapper", label: "drop-waist shift dress with a headband", bn: "ড্রপ-ওয়েস্ট গাউন", silhouette: "dress", who: "female", ages: ["teen", "young", "adult"], years: [1920, 1935], top: G("knee", "straight", "own", "border", "none", "gold"), headwear: ["none"], shoes: "heels", old: { top: "dress", bottom: "skirt" }, everyday: true }),
      row("city_1920s", { id: "c20_detective", label: "detective's trench coat and fedora", bn: "গোয়েন্দার ট্রেঞ্চকোট", silhouette: "coat", who: "any", ages: ADULTS, years: [1915, 1950], top: G("knee", "straight", "khaki", "plain", "long"), bottom: G("ankle", "straight", "dark"), headwear: ["fedora"], shoes: "shoes", old: { top: "suit", bottom: "pants" }, roles: { en: "detective|investigator|inspector|reporter", bn: ["গোয়েন্দা", "সাংবাদিক", "ইন্সপেক্টর"] } }),
      row("city_1920s", { id: "c20_newsboy", label: "newsboy's cap, waistcoat and knickerbockers", bn: "খবরের কাগজওয়ালা", silhouette: "shirt_pant", who: "any", ages: ["child", "teen"], years: [1900, 1940], top: G("hip", "straight", "light", "plain", "long"), bottom: G("knee", "straight", "trouser"), headwear: ["cap"], shoes: "shoes", old: { top: "shirt", bottom: "shorts" }, roles: { en: "newsboy|paperboy|news ?seller", bn: ["হকার", "কাগজওয়ালা"] } }),
    ],
    props: [
      prop("pack_candlestick_phone", "candlestick telephone", "পুরনো টেলিফোন", "candlestick phone|old telephone", "landline"),
      prop("pack_gramophone20", "gramophone", "কলের গান", "gramophone|phonograph", "cassette_player", { says: "a gramophone (the cassette builder stands in until a gramophone builder exists)" }),
      prop("pack_newspaper20", "broadsheet newspaper", "খবরের কাগজ", "broadsheet|extra edition", "newspaper"),
      prop("pack_box_camera", "box camera with a flash", "পুরনো ক্যামেরা", "box camera|flash camera", "camera"),
      prop("pack_trunk", "travel trunk", "ট্রাঙ্ক", "steamer trunk|travel trunk", "suitcase"),
    ],
    palette: { swatches: ["#1a1a22", "#d4a63a", "#d8ccb0", "#7a2a2a", "#2a3a5a", "#f2e8d0"] },
    grade: { tint: "#ece4d4", shadow: "#1a1a2a", overlay: "grain" },
    motions: ["tip the fedora", "the charleston kick (comic)", "peer round a corner", "wave a newspaper and shout"],
    music: { mood: "comic", bpm: [100, 140], scale: "swing major / blues", instruments: ["muted trumpet", "clarinet", "upright bass", "brushed drums", "ragtime piano"], says: "jazz-age swing; noir scenes go slow, smoky and minor" },
    ambience: ["rain on asphalt", "car horns (old klaxon)", "a club's music through a door", "footsteps", "newsboy calls"],
    font: { title: ["Poiret One", "Limelight", "Bebas Neue"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["gangster parody without real mobsters or real crimes (rule 26)", "no guns fired on screen (rule 15)", "segregation-era history is not a backdrop for jokes; a reel about it needs a sourced history format (rule 46 spirit)"],
    rules: [15, 26, 36], review: NONE,
    says: "a 1920s city: art-deco streets, period cars, suits and drop-waist dresses, detectives and newsboys",
  }),

  // ══ 1970s city ══
  P({
    id: "city_1970s", kind: "world", name: { en: "1970s city", bn: "১৯৭০-এর দশকের শহর" }, era: "nostalgia", years: { from: 1970, to: 1979 }, priority: "P1",
    placeCulture: "global", lookCulture: "global", words: ["1970s", "seventies", "70s city", "disco", "retro street", "সত্তরের দশক", "১৯৭০"],
    places: [recipe({
      id: "city_1970s", name: { en: "1970s city street", bn: "সত্তরের দশকের রাস্তা" }, group: "built", outdoor: true, tags: ["city", "1970s", "retro", "street"],
      words: ["1970s street", "seventies street", "70s city", "retro city street", "disco street", "সত্তরের দশকের রাস্তা"],
      says: "a street of low apartment blocks and shopfronts in mustard and brown, a long rounded sedan, a phone booth, old street lamps",
      defaults: { era: "nostalgia", culture: "global", year: 1975, hour: 17.2 },
      layers: {
        sky: SKY(),
        far: [far(["skyline_modern", "skyline_old"])],
        mid: [S(["apartment", "shop_row"], { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 30, F + 60], s: [0.55, 0.7], gap: true }), S("lamp_post", { p: 0.7, edges: true, x: [0.05, 0.95], y: F + 80, s: [0.85, 0.95] })],
        ground: [ground(["ground_road", "ground_footpath"])],
        near: [near(["old_car"], { y: [F + 260, F + 300], s: [0.9, 1] }), near(["phone_booth"], { p: 0.7, y: [F + 230, F + 280] })],
      },
      pal: { plaster: ["#d8a040", "#a8744a", "#c8643a", "#e8d8a8"], farA: ["#a89a8a"], farB: ["#8a7a6a"] },
    })],
    costumes: [
      row("city_1970s", { id: "c70_collar", label: "wide-collar printed shirt and flares", bn: "চওড়া কলারের শার্ট", silhouette: "shirt_pant", who: "male", ages: GROWN, years: [1968, 1982], top: G("hip", "fitted", "own", "floral", "long", "second"), bottom: G("ankle", "flared", "denim"), shoes: "shoes", old: { top: "shirt", bottom: "jeans" }, everyday: true }),
      row("city_1970s", { id: "c70_maxi", label: "patterned maxi dress", bn: "ম্যাক্সি ড্রেস", silhouette: "dress", who: "female", ages: ["teen", "young", "adult", "middle"], years: [1968, 1982], top: G("ankle", "flared", "own", "floral", "long", "second"), shoes: "heels", old: { top: "dress", bottom: "skirt" }, everyday: true }),
      row("city_1970s", { id: "c70_leisure", label: "leisure suit in brown or mustard", bn: "লেজার স্যুট", silhouette: "coat", who: "male", ages: ADULTS, years: [1970, 1982], top: G("hip", "fitted", "#a8744a", "plain", "long"), bottom: G("ankle", "flared", "#a8744a"), shoes: "shoes", old: { top: "suit", bottom: "pants" }, roles: { en: "boss|salesman|manager|host", bn: ["বস", "সেলসম্যান"] } }),
    ],
    props: [
      prop("pack_rotary_phone", "rotary phone", "ডায়াল ফোন", "rotary phone|dial phone|ডায়াল", "landline"),
      prop("pack_portable_radio", "portable radio", "পোর্টেবল রেডিও", "transistor|portable radio|ট্রানজিস্টর", "radio"),
      prop("pack_cassette70", "cassette deck", "ক্যাসেট প্লেয়ার", "tape deck|boombox", "cassette_player"),
      prop("pack_crt_tv", "wood-cabinet TV", "কাঠের টিভি", "wooden tv|black and white tv|সাদাকালো টিভি", "tv"),
      prop("pack_typewriter70", "typewriter", "টাইপরাইটার", "office typewriter", "typewriter"),
    ],
    palette: { swatches: ["#d8a040", "#a8744a", "#c8643a", "#3a6a5a", "#e8d8a8", "#6a3a2a"] },
    grade: { tint: "#f8e0b0", shadow: "#5a3a2a", overlay: "vhs" },
    motions: ["disco point", "flip the collar", "dial a rotary phone", "carry a radio on the shoulder"],
    music: { mood: "comic", modern: "upbeat_pop", bpm: [110, 125], scale: "major with funk sevenths", instruments: ["wah guitar", "bass groove", "strings", "hand claps"], says: "funk and disco grooves; warm faded film" },
    ambience: ["traffic of old engines", "radio static", "bus brakes", "street chatter", "a jukebox through a door"],
    font: { title: ["Bungee", "Righteous", "Monoton"] },
    tone: { preset: "comic", maxIntensity: 2 },
    respect: ["no real brands, bands or broadcasters (rule 12)", "smoking never as cool decoration (rule 17)"],
    rules: [12, 17], review: NONE,
    eraSwaps: ["the same street re-dressed by year: old_car, phone_booth and lamp_post read the year; paired with Bangla `nostalgia` for Dhaka 1970s"],
    says: "a generic 1970s city street: mustard and brown blocks, flares and maxi dresses, rotary phones and disco",
  }),

  // ══ near-future city (11 §1.21 cyberpunk-lite, "future Dhaka") ══
  P({
    id: "near_future_city", kind: "world", name: { en: "near-future city", bn: "নিকট ভবিষ্যতের শহর" }, era: "future", years: { from: 2040, to: 2100 }, priority: "P1",
    placeCulture: "bd", lookCulture: "global", words: ["future city", "near future", "future dhaka", "cyberpunk", "neon city", "ভবিষ্যতের শহর", "ভবিষ্যতের ঢাকা", "সাইবারপাঙ্ক"],
    places: [recipe({
      id: "future_city", name: { en: "near-future city street", bn: "ভবিষ্যতের শহরের রাস্তা" }, group: "built", outdoor: true, tags: ["future", "city", "neon", "street", "cyberpunk"],
      words: ["future city", "future street", "future dhaka", "neon street", "cyberpunk street", "ভবিষ্যতের শহর", "ভবিষ্যতের ঢাকা", "নিয়ন শহর"],
      says: "green glass towers and sky-rail on the skyline, hologram signs that flicker over the street, wet neon reflections at night",
      defaults: { era: "future", year: 2060, hour: 21, weather: "drizzle" },
      layers: {
        sky: SKY([FOG]),
        far: [far(["skyline_future"])],
        mid: [S(["glass_tower", "apartment"], { n: [2, 3], x: [0.04, 0.96], edges: true, y: [F + 30, F + 60], s: [0.5, 0.65], gap: true }), S("holo_sign", { n: [1, 2], x: [0.2, 0.8], y: F + 40, s: [0.8, 1], gap: true }), S("lamp_post", { p: 0.6, edges: true, x: [0.05, 0.95], y: F + 80 })],
        ground: [ground(["ground_road"])],
        near: [near(["rickshaw_parked", "bicycle"], { p: 0.6 })],
      },
      pal: { farA: ["#4a3a6a"], farB: ["#2a2a4a"] },
    })],
    costumes: [
      row("near_future_city", { id: "nf_techwear", label: "techwear jacket with light trims and slim trousers", bn: "টেকওয়্যার জ্যাকেট", silhouette: "coat", who: "any", ages: ["teen", "young", "adult", "middle"], years: [2035, 2200], top: G("hip", "fitted", "own", "border", "long", "#2ef2ff"), bottom: G("ankle", "fitted", "dark"), shoes: "boots", old: { top: "hoodie", bottom: "pants" }, everyday: true }),
      row("near_future_city", { id: "nf_smartkameez", label: "a future kameez with glowing border and smart orna", bn: "ভবিষ্যতের কামিজ", silhouette: "salwar", who: "female", ages: ["teen", "young", "adult", "middle"], years: [2035, 2200], top: G("knee", "straight", "own", "border", "long", "#ff3ad8"), bottom: G("ankle", "fitted", "dark"), headwear: ["orna_head", "none"], shoes: "shoes", old: { top: "kameez", bottom: "salwar" }, everyday: true }),
      row("near_future_city", { id: "nf_courier", label: "drone courier's padded suit and visor helmet", bn: "ড্রোন কুরিয়ার", silhouette: "uniform", who: "any", ages: ["young", "adult"], years: [2035, 2200], top: G("hip", "straight", "#f07a2a", "stripes", "long", "dark"), bottom: G("ankle", "straight", "dark"), headwear: ["bike_helmet"], back: "delivery_box", shoes: "boots", old: { top: "uniform", bottom: "pants" }, roles: { en: "courier|delivery|rider|drone pilot", bn: ["কুরিয়ার", "ডেলিভারি", "রাইডার"] } }),
    ],
    props: [
      prop("pack_holo_phone", "hologram phone", "হলোগ্রাম ফোন", "holo phone|hologram phone|future phone", "smartphone", { tint: "#2ef2ff" }),
      prop("pack_ar_glasses", "AR glasses", "এআর চশমা", "ar glasses|smart glasses", "spectacles", { tint: "#2ef2ff" }),
      prop("pack_robot_helper", "little helper robot (toy-like)", "রোবট", "robot|helper robot|রোবট", "toy_car", { says: "a small helper robot (the toy builder stands in until the robot pool of Phase 6 lands)" }),
      prop("pack_e_rickshaw", "e-rickshaw", "ই-রিকশা", "e rickshaw|electric rickshaw|ইজিবাইক", "rickshaw", { tint: "#2ef2ff" }),
    ],
    palette: { swatches: ["#2ef2ff", "#ff3ad8", "#9aff5a", "#1a1430", "#4a3a6a", "#e8f2ff"] },
    grade: { tint: "#d8e8ff", shadow: "#1a1430", overlay: "neon_bloom" },
    motions: ["swipe the air at a hologram", "lean against neon", "duck a passing drone", "e-rickshaw ride"],
    music: { mood: "tense", modern: "hype", bpm: [90, 120], scale: "minor with synth pads", instruments: ["synth bass", "arpeggios", "glitch hats", "a sampled dotara phrase"], says: "synthwave with a Bangla thread; flashes and glitches within the linter's limit (rule 24)" },
    ambience: ["rain on glass", "drone hum", "sky-rail whoosh", "hologram buzz", "street-food sizzle"],
    font: { title: ["Orbitron", "Audiowide", "Anek Bangla"] },
    tone: { preset: "stylised", maxIntensity: 3 },
    respect: ["fictional brands only on signs (rule 12)", "glitch and flash at most 2 per second (rule 24)", "the future keeps Bangla life: tea, rickshaws, rain, family"],
    rules: [12, 24, 36], review: NONE,
    says: "a near-future (2040s–2060s) city, Dhaka by default: green towers, sky-rail, hologram signs, techwear and e-rickshaws",
  }),

  // ══ space station (11 §1.22 space opera, lite) ══
  P({
    id: "space_station", kind: "world", name: { en: "space station", bn: "মহাকাশ স্টেশন" }, era: "space_opera", years: { from: 2100, to: 9999 }, priority: "P1",
    placeCulture: "global", lookCulture: "global", words: ["space station", "spaceship", "starship", "space opera", "orbit", "মহাকাশ স্টেশন", "মহাকাশযান", "স্পেসশিপ", "মহাকাশ"],
    places: [recipe({
      id: "space_station", name: { en: "space station deck", bn: "মহাকাশ স্টেশনের ডেক" }, group: "interior", outdoor: false, tags: ["space", "future", "station", "ship", "stars"],
      words: ["space station", "station deck", "spaceship bridge", "starship", "control deck", "orbit", "মহাকাশ স্টেশন", "মহাকাশযানের ভেতর", "স্পেসশিপ"],
      says: "a panelled deck with light strips, a wide viewport on stars and a planet's curve, a row of blinking control consoles",
      depth: IN_DEPTH, defaults: { era: "space_opera", year: 2300, culture: "global", hour: 22 },
      layers: {
        ...SHELL(["wall_scifi"], ["floor_deck", "floor_tile"], ["ceiling_concrete"]),
        mid: [S("station_window", { x: [0.45, 0.55], y: F - 250, s: [0.95, 1] }), S("console_bank", { x: [0.5, 0.5], y: F + 120, w: 1000, s: [0.95, 1] })],
      },
      pal: { floor: ["#5a606c", "#3a404c"] },
    })],
    costumes: [
      row("space_station", { id: "ss_crew", label: "crew jumpsuit with coloured shoulder panels", bn: "ক্রুর জাম্পস্যুট", silhouette: "uniform", who: "any", ages: ["teen", "young", "adult", "middle", "old"], years: [2040, 9999], top: G("hip", "fitted", "own", "border", "long", "light"), bottom: G("ankle", "fitted", "own"), shoes: "boots", old: { top: "uniform", bottom: "pants" }, everyday: true }),
      row("space_station", { id: "ss_eva", label: "white EVA suit and bubble helmet", bn: "স্পেসস্যুট", silhouette: "uniform", who: "any", ages: ["young", "adult", "middle"], years: [1960, 9999], top: G("hip", "straight", "light", "border", "long", "#f07a2a"), bottom: G("ankle", "straight", "light"), headwear: ["space_helmet"], back: "backpack", shoes: "boots", old: { top: "uniform", bottom: "pants" }, roles: { en: "astronaut|spacewalker|eva", bn: ["নভোচারী", "মহাকাশচারী"] } }),
      row("space_station", { id: "ss_captain", label: "captain's long coat over a jumpsuit", bn: "ক্যাপ্টেনের কোট", silhouette: "coat", who: "any", ages: ADULTS, years: [2040, 9999], top: G("knee", "fitted", "dark", "border", "long", "gold"), bottom: G("ankle", "fitted", "dark"), shoes: "boots", old: { top: "suit", bottom: "pants" }, roles: { en: "captain|commander|pilot", bn: ["ক্যাপ্টেন", "কমান্ডার", "পাইলট"] } }),
    ],
    props: [
      prop("pack_data_tablet", "data tablet", "ডেটা ট্যাবলেট", "tablet|data pad|datapad", "laptop", { tint: "#2a3040" }),
      prop("pack_comm", "communicator", "কমিউনিকেটর", "communicator|comm|radio badge", "walkie_talkie", { tint: "#c8ccd8" }),
      prop("pack_space_torch", "suit lamp", "স্যুটের বাতি", "suit lamp|space torch", "torch", { state: "lit" }),
      prop("pack_ration", "food ration pouch", "খাবারের প্যাকেট", "ration|food pouch|space food", "medicine", { says: "a squeezable food pouch (the medicine builder stands in)" }),
    ],
    palette: { swatches: ["#d8dde4", "#3a4050", "#5ae0ff", "#ffb85a", "#05060c", "#3a7ad8"] },
    grade: { tint: "#e4ecff", shadow: "#1a2030", overlay: "none" },
    motions: ["float with a slow turn (zero-g)", "salute the captain (generic)", "tap a console", "look out at the planet"],
    music: { mood: "heroic", modern: "cinematic", bpm: [70, 110], scale: "Lydian", instruments: ["orchestral pads", "brass swells", "synth arps", "choir pad"], says: "wonder and adventure; comic beats use boops and beeps" },
    ambience: ["air hum", "door hiss", "console beeps", "distant engine thrum", "radio chatter"],
    font: { title: ["Orbitron", "Exo 2", "Audiowide"] },
    tone: { preset: "comic", maxIntensity: 3 },
    respect: ["no film or series ship, uniform or insignia designs (rule 36)", "aliens never coded as a real ethnicity (rules 9, 50)", "space battles comic and bloodless"],
    rules: [9, 36], review: NONE,
    says: "a far-future space station: the deck, the viewport on a planet, consoles, crews, captains and spacewalkers",
  }),
];
