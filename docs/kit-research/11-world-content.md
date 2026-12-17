# 11 · World content: era packs, non-fiction, sport, professions, hands, music, scripts

Research only, nothing implemented. This file fills in the **content** that AUDIT-1-world (§3, S1, S25) and
AUDIT-1-bangla (§3b, §5.5) found missing: world eras, non-fiction and sport exist only as names in 01 §2.2 and
§3.4, so a second Western or a second Egypt reel would look like the first. Everything here is written at the
**parts level**: what to draw or model once, in all four styles (3D, Flat, Stick, Doodle; MASTER §1.4).

Priority key (as in every file): **P0** needed for most Bangla reels · **P1** common · **P2** niche. World content
for a Bangla-first audience is mostly P1/P2; the P0 items here are cheap contracts and parts that Bangla reels also use.

---

## 0. Key findings (read first)

1. **Most era content is shared.** About 60% of the props in the 23 era packs below are the same ~40 `timeless`
   base parts (rope, sack, crate, barrel, clay pot, basket, torch, candle, scroll, bread, rock, cart wheel, wooden
   stool, oil lamp, cloth bundle, bucket). AUDIT-1-world G2 (no era data = `now` only) would strip them all. **Tag
   these `era: timeless` first (P0 contract)**; each era then needs only 10–20 *signature* parts to read correctly.
2. **The costume is the era.** At reel size (9:16, phone, 2–3 s per shot) a viewer reads era from silhouette in
   this order: headwear → outer layer → the hand prop → architecture → colour grade. Spend the art budget in that
   order. Every pack below therefore lists headwear first.
3. **A pack is 9 columns, not 8.** MASTER §3.1 has 8 swaps; AUDIT-1-world S25 shows music, ambience, font and
   motion must be columns too, plus a `violence` level (G5). The pack schema used below:
   `{costume parts, place parts, props, palette+grade, signature motions, music mood, ambience, title font, violence}`.
4. **Real-person and symbol rules extend to world history.** No likeness of real rulers or generals (Cleopatra,
   Napoleon, Akbar, Hitler); generic "pharaoh", "badshah", "general". No real regime insignia (swastika, SS runes,
   rising-sun flag in war context): fictional armbands and roundels only. Rule 1 (no prophets) covers the Musa and
   Firaun stories: the pharaoh may appear, the prophet is light or a back view.
5. **Sports and non-fiction are mostly screen kits, not new worlds.** A football reel is 1 pitch strip + 2 kit
   colourways + 1 ball + a score bug + a commentator voice. The expensive parts are motion (dribble, dive; AUDIT G29)
   and crowds (S2). The content below is small; the leverage is in the HUD and the voice.
6. **Music needs procedural recipes more than files.** CC0 music in world styles is thin (good for chiptune, ambient
   and orchestral; poor for maqam, Baul, Dhallywood). Most moods below are specified as a **scale + instruments +
   tempo + pattern** recipe for Tone.js (MIT) using CC0 samples (VSCO 2 CE, VCSL), with CC0 tracks as a second source.
7. **Fonts are solved by Google Fonts.** Every script needed (Arabic, Nastaliq, Devanagari, CJK, Cyrillic, runes,
   hieroglyphs, cuneiform) has an OFL family. CJK files are 5–20 MB, so titles must be subset per render.

---

## 1. World era packs

### 1.0 Overview and shared rules

| Era key | Years | Pri | Why for this audience | Violence level |
|---|---|---|---|---|
| `prehistoric` | 65 Mya / 40,000–4,000 BCE | **P1** | dinosaurs and cavemen are top kids' content; time-travel comedy | comic |
| `ancient_egypt` | 3100–30 BCE | P1 | Firaun story (Islamic narration), mummy horror, kids' history | stylised |
| `mesopotamia` | 3500–539 BCE | P2 | Babylon, Nimrod stories; rare | stylised |
| `classical_greece` | 800–146 BCE | P2 | myths (Medusa, Hercules) for kids | stylised |
| `rome` | 500 BCE–476 CE | P2 | gladiator, legion comedy | stylised |
| `ancient_india` | 3300 BCE–550 CE | P2 | Indus, Maurya, Ashoka-era stories; overlaps MASTER `ancient` | stylised |
| `ancient_china` | 1600 BCE–1644 CE | P2 | martial-arts and fable reels | stylised |
| `medieval_europe` | 900–1450 | **P1** | fairy tales (castle, dragon, knight) dubbed for kids | stylised |
| `viking` | 793–1066 | P2 | adventure, Norse myth | stylised |
| `feudal_japan` | 1185–1868 | P1 | anime parody, ninja comedy | stylised |
| `abbasid_court` | 750–1258 (+ Alif Laila timeless) | **P1** | Alif Laila is a beloved BTV memory; Islamic golden-age stories | stylised |
| `mughal_court` (deep) | 1526–1857 | **P1** | Akbar–Birbal, Nawabi Bengal, Plassey; extends MASTER `sultanate_mughal` | stylised |
| `age_of_sail` | 1600–1850 | P1 | pirates, treasure maps, Portuguese/Mog pirates in Bengal | comic |
| `wild_west` | 1860–1900 | P2 | Western parody | comic |
| `victorian` | 1837–1901 | P2 | detective, steampunk, Dickens | stylised |
| `jazz_noir` | 1920–1949 | P2 | gangster and noir detective parody | stylised |
| `world_wars` | 1914–1945 | P2 | history-in-60-seconds, soldier letters | implied |
| `us_1950s` | 1950–1962 | P2 | retro diner, sci-fi B-movie parody | comic |
| `retro_80s` | 1980–1989 | P1 | arcade and synthwave look; cheap; overlaps Bangla `nostalgia` 80s | comic |
| `retro_90s` | 1990–1999 | P1 | VHS, dial-up, overlaps Bangla 90s nostalgia (biggest nostalgia segment) | comic |
| `cyberpunk` | 2070+ | P1 | "future Dhaka" sci-fi; neon is cheap and fresh | stylised |
| `space_opera` | far future | P1 | kids' sci-fi, aliens, space battles | comic |
| `post_apocalypse` | after a fall | P2 | zombie and survival reels | stylised |

**Costume slot names** used in every table (one rig, MASTER §2.2): `head` (hats, helmets, crowns), `hair`, `face`
(beards, masks, paint, glasses), `neck` (collar, scarf, jewellery), `top`, `outer` (coat, cloak, armour plate),
`bottom`, `full` (robe, dress, toga), `belt`, `hands` (gloves, gauntlets, bracers), `feet`, `back` (cape, quiver,
pack), `held` (signature prop).

**Shared timeless parts** (tag `era: timeless`, P0): rope coil, sack, crate, barrel, clay pot, woven basket, wooden
bucket, torch, candle, oil lamp, scroll, bread loaf, fruit pile, rock and boulder, log, cart wheel, wooden stool,
plank table, cloth bundle, straw bed, campfire, well, fence rail, ladder, spear-pole, bow, shield blank (decal slot),
sword blank (hilt and blade parameters), coin pile, chest (with lid), key, map (style parameter), bottle, cup,
bowl, knife, axe, hammer, broom, lantern-cage, flag-on-pole (decal slot).

**Grade presets** are listed as `base tint / shadow tint / overlay`. Fonts are Google Fonts families under the SIL
Open Font License unless marked *(Apache)*; both allow commercial use and embedding. Recheck at download (MASTER §3.4 #5).

### 1.1 Prehistoric (with dinosaurs) · P1

| Column | Content |
|---|---|
| Costume (10) | `head`: bone-hair-tie, feather band · `hair`: wild mane, top-knot · `face`: stubble mask, ochre stripes · `neck`: tooth necklace, shell string · `full`: one-shoulder hide (spotted, plain, striped), fur wrap dress · `belt`: vine belt · `feet`: barefoot, fur boots · `back`: fur cape |
| Places (10) | cave mouth (rock arch module), cave interior with paintings (wall decal set: hand prints, bison, stick hunters), volcano far strip with smoke, fern forest, conifer forest, tar pit, river with stepping stones, savanna-plain, leaf hut, mammoth-bone hut |
| Props (14) | club, stone axe, flint spear, sling, fire stick and kindling, hide drum, bone flute, stone bowl, mortar stone, cave paint pot (ochre), egg (giant, cracked state), roasting spit, stone wheel (comedy anachronism), footprint decals |
| Creatures | T-rex, raptor, triceratops, stegosaurus, brachiosaurus, pterodactyl, ankylosaurus, mammoth, sabre-tooth cat, woolly rhino, cave bear, giant dragonfly (04 body plans: biped-tail, quadruped, flyer) |
| Palette / grade | ochre `#C9822B`, moss `#5E7A3A`, ash grey `#8A8480`, lava `#E4572E`, bone `#EFE6D2` · grade warm-green / brown shadows / heat haze + dust |
| Motions (4) | grunt-and-point, club-on-shoulder strut, fire-making twirl, dino-stomp camera shake (ground tremor beat), cower-behind-rock |
| Music | tribal comedy: log drums, hide frame drum, bone flute, didgeridoo-like drone, grunted chant; 90–110 BPM; dinosaur scenes add orchestral brass hits |
| Ambience | volcano rumble, insect drone, distant roars, dripping cave, crackling fire |
| Title font | **Rubik Dirt**, **Luckiest Guy** *(Apache)* for kids; carved-stone texture overlay |

### 1.2 Ancient Egypt · P1

| Column | Content |
|---|---|
| Costume (12) | `head`: nemes (striped headcloth), double crown, blue war crown (khepresh), vulture headdress (queen), braided wig, shaved head · `face`: kohl eye lines, false beard (pharaoh) · `neck`: broad collar (usekh) · `full`: shendyt kilt, linen sheath dress, pleated robe · `belt`: apron sash · `hands`: armlets · `feet`: papyrus sandals · `held`: crook and flail (as generic pharaoh insignia) |
| Places (11) | pyramid far strip (smooth, stepped), sphinx-like statue (generic), temple pylon gate, colonnade with lotus and papyrus columns, obelisk, palace throne hall, tomb corridor with painted walls (decal set), burial chamber with sarcophagus, Nile bank with reeds, mud-brick village, desert dunes |
| Props (16) | papyrus scroll, reed pen and palette, ankh, scarab amulet, canopic jars ×4, sarcophagus (closed, open), mummy wrap, offering table, oil lamp, water jar, sistrum, harp, chariot (generic), felucca boat, building stones and sledge, whip (overseer, used only off-screen) |
| Palette / grade | sand `#E3C58A`, lapis `#1F4E9A`, turquoise `#2FA4A9`, gold `#D4A017`, carnelian `#B3412B` · grade golden noon / blue shadows / heat haze; tomb = torch-orange with deep teal |
| Motions (4) | profile "Egyptian pose" (arms angled, comedy dance), bow with arms raised to throne, scribe cross-legged writing, haul-the-stone rope team, mummy shamble (arms forward) |
| Music | "Hijaz" scale (phrygian dominant), oud-like plucks, ney flute, frame drum, sistrum shakes; 80–100 BPM; tomb horror = low drones and reversed reeds |
| Ambience | Nile water, reed rustle, desert wind, chisel taps, temple echo |
| Title font | **Cinzel Decorative**, **Marcellus**; decals from **Noto Sans Egyptian Hieroglyphs** (OFL) on walls and cartouches |
| Rules | Prophet Musa never drawn (rule 1); pharaoh is generic, never a named mummy's real face |

### 1.3 Mesopotamia · P2

| Column | Content |
|---|---|
| Costume (9) | `head`: horned crown (deity-free generic), round cap, fillet band · `face`: long curled beard · `full`: fringed wrap robe, kaunakes (tufted wool skirt) · `outer`: shawl wrap · `feet`: sandals · `held`: cylinder seal on cord, staff |
| Places (9) | ziggurat far strip, mud-brick city wall with blue-glazed gate (lion and bull tiles as generic decals), hanging-garden terraces, reed house (mudhif), river canal with shaduf, palace hall with winged-bull guardian statues, market, date-palm grove, library room with tablet shelves |
| Props (12) | clay tablet + stylus (cuneiform decal), cylinder seal roll, lyre, date basket, beer jar with straws, shaduf, plough, chariot (solid wheels), lamassu statue, ziggurat stairs, scales and weights, reed boat |
| Palette / grade | mud `#A9744F`, glaze blue `#1E5AA8`, gold, palm green · warm dusty / brown shadows |
| Motions (3) | press-seal roll, scribe pressing stylus, shaduf lift |
| Music | lyre ostinato, reed pipe, frame drum; 70–90 BPM; modal (Dorian) |
| Ambience | canal water, sheep, dusty wind, market murmur |
| Title font | **Marcellus SC**; **Noto Sans Cuneiform** decals |

### 1.4 Classical Greece · P2

| Column | Content |
|---|---|
| Costume (11) | `head`: Corinthian helmet with crest, laurel wreath, petasos (sun hat) · `full`: chiton (short, long), peplos, himation drape · `outer`: hoplite linen cuirass · `feet`: strapped sandals, greaves · `held`: round hoplite shield (decal slot), spear |
| Places (10) | temple with Doric columns (modular: column, pediment, steps), agora stoa, amphitheatre (semi-circle rows), olive grove, rocky coast, white house with courtyard, gymnasium track, labyrinth walls, cliff oracle cave, Olympus cloud top |
| Props (14) | amphora (black-figure decal), krater, kylix cup, lyre, aulos pipes, scroll, wax tablet, olive branch, discus, javelin, trireme ship, Medusa head (stylised, P2), owl statue, laurel |
| Palette / grade | marble `#F2EFE8`, Aegean blue `#2D6FB7`, terracotta `#C1582E`, olive `#7A8B3A`, black-figure black · bright clear sun / cool blue shadows |
| Motions (4) | orator one-arm raise, discus wind-up, phalanx shield-wall step, toga-flick |
| Music | lyre arpeggio, aulos drone, frame drum; Dorian/Phrygian; 80–100 BPM; myth action = orchestral choir |
| Ambience | cicadas, sea on rocks, crowd in agora, amphitheatre echo |
| Title font | **GFS Didot**, **Cinzel**; meander border overlay |

### 1.5 Rome · P2

| Column | Content |
|---|---|
| Costume (12) | `head`: galea helmet (legionary), centurion transverse crest, laurel, slave cap · `full`: toga (white, purple-bordered), tunic, stola · `outer`: lorica segmentata, red cloak · `belt`: cingulum with apron strips · `feet`: caligae (nailed sandals) · `held`: scutum shield (curved, decal slot), gladius |
| Places (11) | colosseum arena (exterior arc module, interior sand floor + walls + stands), forum with columns, triumphal arch, aqueduct strip, Roman road with milestones, villa atrium with impluvium pool and mosaic floor, bath house, legion camp tents, galley deck, insula apartment block, catacomb |
| Props (15) | scroll, wax tablet, eagle standard (generic, no SPQR misuse needed; text slot), pilum, net and trident (gladiator), chariot (racing), amphora, oil lamp, grapes and couch (feast), coin, bust statue (generic), mosaic tiles, abacus, sandglass, laurel wreath |
| Palette / grade | marble, Roman red `#9E2B25`, gold, imperial purple `#5B2A6E`, sand · warm noon / sepia mid |
| Motions (4) | salute (arm forward, keep generic, never tied to fascist imagery), thumbs-down verdict, testudo shield formation (crowd S2), feast recline, chariot lean |
| Music | brass fanfare (buccina, cornu), frame drums, marching snare; 100–120 BPM; Mixolydian |
| Ambience | arena crowd, sword clangs, chariot wheels, fountain |
| Title font | **Cinzel**, **Caesar Dressing** (carved Roman capitals) |

### 1.6 Ancient India: Indus and Maurya · P2

| Column | Content |
|---|---|
| Costume (11) | `head`: turban (Maurya round), fillet with central ornament ("priest-king" style), bun with flowers · `neck`: bead necklaces (carnelian), torque · `top`: none or stole · `full`: draped dhoti (antariya), uttariya shawl, trefoil-pattern shawl (Indus) · `hands`: stacked bangles (Indus woman), armlets · `feet`: barefoot, wooden padukas · `held`: lotus |
| Places (10) | Indus grid street with flat-roof brick houses, great bath, granary, drains, Mauryan wooden palace with pillared hall, Ashokan-style lion pillar (generic animal capital), stupa with railing and gateway (torana), forest ashram, river ghat, war camp with elephants |
| Props (14) | Indus seal (unicorn-like bull decal, undeciphered signs), dancing-girl figurine (generic bronze), terracotta toy cart, pottery (red with black motifs), dice, chess-like board (chaturanga), palm-leaf manuscript, stylus, oil lamp, conch, war elephant with howdah, chariot, bow and arrow, coins (punch-marked) |
| Palette / grade | terracotta `#B5562F`, saffron `#F29A1F`, sandstone `#D9B98B`, lotus pink, river green · warm dusty |
| Motions (4) | namaste greeting, elephant mount, archer draw, scholar recite |
| Music | drone (tanpura), bansuri, mridangam-like drum, veena plucks; raga-like pentatonic (Bhupali); 70–90 BPM |
| Ambience | river, peacock calls, temple bells (sparing), forest birds |
| Title font | **Tiro Devanagari Sanskrit**, **Rozha One**; Brahmi-like decals as our own drawn set |

### 1.7 Ancient China · P2

| Column | Content |
|---|---|
| Costume (12) | `head`: scholar's guan cap, official winged hat (wusha), conical bamboo hat, hair bun with pin, phoenix crown (empress) · `full`: hanfu (cross-collar robe, wide sleeves), ruqun (top + skirt), lamellar armour coat · `belt`: sash with jade pendant · `feet`: cloth shoes · `held`: folding fan, jian sword |
| Places (11) | pagoda (stackable tiers), palace with curved-eave roofs and red pillars, moon gate, courtyard house, Great-Wall-like rampart strip, bamboo forest, terraced hills, misty mountain peaks (karst), arched stone bridge, tea house, martial-arts training yard |
| Props (16) | brush, ink stone, scroll (vertical, hanging), paper lantern (red), abacus, tea set, bowl and chopsticks, dumpling steamer, gong, guzheng, erhu, firecrackers, kite, jade disc, dragon dance head (festival), oil-paper umbrella |
| Palette / grade | cinnabar red `#C7322B`, imperial yellow `#E8B923`, jade `#4E9F7A`, ink black, mist white · soft haze / warm highlights |
| Motions (5) | fist-in-palm bow (baoquan), fan flick, kung-fu stance set (horse stance, crane), tea pour with two hands, sleeve toss |
| Music | pentatonic (gong mode), guzheng glissando, erhu melody, dizi flute, gong and woodblock; 70–100 BPM; action = fast percussion |
| Ambience | bamboo wind, waterfall, temple gong, market bustle |
| Title font | **Ma Shan Zheng**, **Zhi Mang Xing** (CJK brush, OFL); Latin **Kaushan Script** |
| Rules | avoid "chopstick-font" caricature lettering for Latin; use real Chinese brush fonts |

### 1.8 Medieval Europe: castle and village · P1

| Column | Content |
|---|---|
| Costume (15) | `head`: great helm, kettle hat, coif, crown, hennin (cone hat), wimple, hood with liripipe, straw hat · `top`: tunic, chemise · `outer`: chainmail shirt, plate cuirass, surcoat (heraldic decal slot), cloak · `full`: kirtle gown, monk habit · `bottom`: hose · `feet`: pointed shoes, boots · `hands`: gauntlets |
| Places (12) | castle (modular: keep, curtain wall, crenellated top with walk-on socket G11, round tower, gatehouse with portcullis, drawbridge, moat), throne hall with banners, great hall with long table, dungeon, village thatch cottage, half-timber house, blacksmith forge, market square with well, mill, chapel (exterior only, rule 4), tournament field, dark forest |
| Props (18) | sword, shield (heraldic generator: field, chief, chevron, beast silhouette), lance, mace, longbow, crossbow, goblet, trencher and roast chicken, mead tankard, candle chandelier, tapestry, quill and parchment, wax seal, lute, trumpet with banner, cart, pitchfork, treasure chest |
| Palette / grade | stone grey `#8C8C88`, forest green `#2F5D3A`, heraldic red `#A6262A`, royal blue `#22408F`, gold · cool grey-green / candle warm interiors |
| Motions (5) | kneel-and-knight (sword touch to shoulder), jousting charge, sword salute, bow to throne, raise-goblet toast |
| Music | Dorian/Mixolydian; lute, recorder, hurdy-gurdy drone, tabor drum; feast 110–130 BPM, castle mystery 60–70; battle = orchestral brass |
| Ambience | castle wind, torches, horses, blacksmith hammer, tavern murmur |
| Title font | **UnifrakturMaguntia**, **Grenze Gotisch**, **MedievalSharp**, **Almendra**; illuminated drop-cap overlay |

### 1.9 Viking · P2

| Column | Content |
|---|---|
| Costume (10) | `head`: rounded spangenhelm with nasal (no horns; horned comic variant as a separate P2 joke part), fur hat · `hair`: braids, shaved sides · `face`: braided beard, war paint · `top`: wool tunic · `outer`: fur cloak with round brooch, chainmail · `full`: apron dress with oval brooches · `bottom`: wrapped trousers · `feet`: leather boots |
| Places (9) | longhouse (exterior with turf roof, interior with central hearth and benches), fjord far strip, longship on water, rocky beach, snowy pine forest, rune stone, village palisade, mead hall throne, aurora sky |
| Props (14) | round shield (painted segments), bearded axe, spear, seax knife, drinking horn, mead barrel, longship (dragon prow, striped sail), oars, fish drying rack, loom, rune stone (decal from **Noto Sans Runic**), helmet, war horn, silver hoard |
| Palette / grade | slate `#4A5560`, ice blue `#BFD8E6`, wood brown, blood-red sail `#9B2D20`, fur tan · cold blue grade / fire-warm interiors |
| Motions (4) | shield-bash march, horn toast, row stroke (team, synced), war cry with axe raised |
| Music | low drones, frame drum, tagelharpa-like bowed lyre, throat-chant hums, war horn; 70–90 BPM; Aeolian |
| Ambience | sea waves, gulls, wind, crackling hearth, oar creaks |
| Title font | **Pirata One**, **Metamorphous**; rune row border |

### 1.10 Feudal Japan: samurai and ninja · P1

| Column | Content |
|---|---|
| Costume (14) | `head`: kabuto helmet with crest, hachimaki headband, jingasa hat, topknot (chonmage), ninja hood, straw sugegasa · `face`: menpo mask, kabuki-style paint (P2) · `top`: kimono, haori jacket · `outer`: lamellar o-yoroi armour, shoulder sode · `bottom`: hakama · `feet`: tabi + waraji sandals, geta · `back`: sashimono banner (decal slot) |
| Places (11) | castle keep (tiered, white walls), wooden temple gate (torii-like generic red gate), shoji interior with tatami (sliding panel parts), dojo, zen rock garden, cherry-blossom path, bamboo grove, rice terraces, village street with noren curtains, rooftops at night (walk-on), Mount-Fuji-like far strip |
| Props (16) | katana and sheath, wakizashi, naginata, shuriken, kunai, smoke bomb, scroll (hanging), sake bottle and cup, tea bowl and whisk, paper lantern, folding screen, bonsai, koi pond, taiko drum, shamisen, wooden practice sword |
| Palette / grade | vermilion `#D9381E`, sumi black, indigo `#26417A`, sakura pink `#F4B6C2`, rice-paper cream · high-contrast night blue / sunset red duel |
| Motions (5) | iaido draw-and-sheath, deep bow (seiza), ninja crouch-run and wall-stick, standoff stillness (wind and leaves pass), shuriken throw |
| Music | in-scale / miyako-bushi, shakuhachi, koto, shamisen, taiko; duel = silence + one taiko hit; 60–90 BPM |
| Ambience | wind chimes, bamboo creak, crickets, temple bell, rain on paper |
| Title font | **Shojumaru** (Latin), **Yuji Syuku**, **Yuji Boku** (Japanese brush); hanko stamp decal |
| Rules | no seppuku; rising-sun flag not used |

### 1.11 Arabian Nights / Abbasid court · P1

| Column | Content |
|---|---|
| Costume (14) | `head`: large turban with jewel and plume (caliph-generic), small turban, taqiyah, veil-scarf (women), fez (anachronistic; avoid) · `full`: long kaftan with brocade, thobe, layered robes, harem-pants-and-tunic (modest) · `outer`: embroidered vest, bisht cloak · `belt`: wide sash with curved dagger · `feet`: pointed slippers · `neck`: jewel chain · `held`: lamp, scimitar |
| Places (12) | palace with onion domes and iwan arches, courtyard with fountain and orange trees, throne room with cushions, bazaar street with awnings, House-of-Wisdom-like library with astrolabes, desert dunes, oasis with palms, caravan camp tents, cave of treasure, rooftops with minarets (exterior skyline), seaport with dhows, magic carpet sky |
| Props (18) | oil lamp (magic lamp, genie smoke), flying carpet, astrolabe, celestial globe, books on stands, coffee dallah, brass tray with dates, hookah (villain-optional, rule 17), lute (oud), darbuka drum, treasure heaps, jewelled chest, scimitar, rope-trick basket, camel saddle, lantern (perforated, star-shaped; doubles as gobo G34), mashrabiya screen (jali), carpet rolls |
| Palette / grade | lapis, turquoise tile `#1D9BA6`, saffron gold, pomegranate red `#A3202D`, sand · warm lamplight / deep night blue with stars |
| Motions (5) | hand-on-heart bow, palms-up "open sesame", carpet ride lean, genie emerge-from-smoke spiral, merchant haggle hand-waves |
| Music | maqam Hijaz / Rast, oud, qanun, ney, darbuka, riq; 90–120 BPM; magic = rising ney + shimmer |
| Ambience | fountain, bazaar crowd, camels, desert wind, distant market calls (no azan cut for comedy; rule 5) |
| Title font | Arabic **Aref Ruqaa**, **Reem Kufi**, **Lalezar**; Latin **Marcellus**; avoid fake "Arabic-style" Latin fonts |
| Rules | no Orientalist caricature (villain is never coded by Arab features); fantasy stays generic |

### 1.12 Mughal court (in depth) · P1

Extends MASTER `sultanate_mughal` (which has 3 costumes and one gadget). The audit stories that need it: Akbar–Birbal
style wit reels (generic "badshah and wazir"), Nawabi Murshidabad, Plassey 1757, Lalbagh Fort ghost stories.

| Column | Content |
|---|---|
| Costume (15) | `head`: jama-turban with sarpech jewel and plume (badshah), plain turban (courtier), Mughal cap (taj-like), dupatta over head (begum), jhoomar · `top`: angrakha, choli · `full`: jama (flared, side-tie), peshwaz (flared gown), anarkali · `outer`: jewelled patka-sash, shawl (Kashmiri), chain-and-plate armour (char-aina) · `bottom`: churidar, gharara · `feet`: mojari (curled toe), juttis · `neck`: pearl strings, emerald pendant · `held`: falcon glove, rose, sword (talwar) |
| Places (14) | Diwan-i-Aam (pillared hall with jharokha balcony), Diwan-i-Khas (inlaid marble), throne on a dais under canopy, char-bagh garden with water channels, Lalbagh-like fort gate, palace zenana with jali screens, sheesh mahal (mirror hall; S16 reflections), mosque exterior (rule 4), caravanserai, bazaar of Bara Katra style, river ghat with bajra boat, battlefield with tents (Plassey), hunting forest, rooftop chhatri |
| Props (20) | hookah (villain-optional), paandan box, attar bottles, rosewater sprinkler, chessboard (chaupar/shatranj), miniature painting on easel, quill and firman scroll with seal, mohur coins, jewelled dagger, talwar, shield (dhal), war elephant with howdah, palki, chhatri parasol, chamar fly-whisk, peacock fan, sitar, tabla, tanpura, ghungroo (dancers), candles in glass chimney (fanoos) |
| Palette / grade | maroon `#6E1A2B`, emerald `#1F7A4C`, gold leaf `#C9A227`, ivory marble `#F3EDE0`, saffron · warm jewel grade / miniature-painting flat look option (Flat style + gold border) |
| Motions (5) | kornish / taslim (court salute: hand to forehead, bow), adab, kathak spin and chakkar (dance generator G27), hookah puff (villain), elephant-mount procession |
| Music | Hindustani court: sitar, sarangi, tabla, tanpura drone, shehnai for processions; ragas Yaman (evening), Darbari (court); 60–90 BPM; qawwali clap for celebrations |
| Ambience | fountains, peacocks, courtiers' murmur, ghungroo, distant naqqara drum |
| Title font | **Gulzar** or **Noto Nastaliq Urdu** (Nastaliq), **Amiri**; Latin **Cormorant Garamond**; Bangla **Tiro Bangla**; gold miniature-frame border |
| Rules | no real emperor's likeness (generic badshah); Siraj and Mir Jafar can be named as historical but drawn generically |

### 1.13 Age of sail and pirates · P1

| Column | Content |
|---|---|
| Costume (14) | `head`: tricorn hat, bicorne (captain), bandana, knit cap · `face`: eyepatch, thick beard, earring · `top`: billowy shirt, striped sailor shirt · `outer`: frock coat with brass buttons (naval, pirate), waistcoat, sash · `bottom`: breeches, loose slops · `feet`: buckle shoes, cuffed boots · `hands`: hook hand (comic) · `held`: cutlass, flintlock (toon only, rule 15) |
| Places (12) | galleon (modular: hull, deck with walk socket, masts with rigging walk-on, crow's nest, captain's cabin, gun deck, plank), harbour with dock and warehouses, tropical island with palms, treasure cave, tavern, open sea with swell, storm sea, shipwreck underwater, lighthouse, fort with cannons, Sundarbans river mouth (Mog/Portuguese pirate Bengal tie-in) |
| Props (18) | treasure chest, gold coins, map (parchment, X marks), spyglass, compass, ship's wheel, anchor, cannon and cannonballs, barrel of rum (generic "grog"), parrot (creature), skull flag (generic, decal slot), lantern, rope ladder, hammock, bottle with message, plank, shovel, ship-in-a-bottle |
| Palette / grade | sea teal `#1C6E7D`, sail cream, wood brown `#6B4226`, gold, blood-red coat · bright tropical / storm grey-green |
| Motions (5) | swagger-walk on rolling deck, peg-leg hop, spyglass look (POV_SPYGLASS circle mask), rope swing (G30), walk-the-plank shuffle |
| Music | sea shanty: accordion, fiddle, tin whistle, stomp-clap, call-and-response chant; 6/8 jig or 4/4 at 100–130 BPM; storm = orchestral |
| Ambience | waves on hull, creaking timber, gulls, wind in rigging, ship's bell |
| Title font | **Pirata One**, **IM Fell English**, **Almendra** |

### 1.14 Wild West · P2

| Column | Content |
|---|---|
| Costume (13) | `head`: cowboy hat (Stetson, brim parameter), bowler, sunbonnet · `face`: bandana mask, handlebar moustache · `neck`: neckerchief · `top`: work shirt, bib shirt · `outer`: leather vest, duster coat, poncho · `bottom`: jeans, chaps · `feet`: boots with spurs · `belt`: gun belt with holster · `held`: lasso; women: prairie dress with apron |
| Places (11) | frontier street with false-front buildings (saloon, bank, jail, general store, sheriff office: one module + sign slot; G7), saloon interior with bar and swing doors, desert with mesas and saguaro, canyon, ranch corral, railway station with water tower, mine entrance, campfire under stars, ghost town (ruined), river crossing |
| Props (17) | revolver (toon), rifle (toon), sheriff star badge, wanted poster (text + portrait slot), lasso, saddle, horseshoe, spittoon (P2), whiskey-like bottle (generic "sarsaparilla"), playing cards, poker chips, tumbleweed, cactus, wagon (covered), gold pan and nuggets, dynamite (toon), cattle skull |
| Palette / grade | dust orange `#D98E4A`, sky turquoise, sunset red, leather brown, bleached bone · warm high-contrast / sepia option |
| Motions (5) | quick-draw standoff (hand hovers, eyes in extreme CU), lasso twirl, swing-door entrance, bow-legged walk, hat-tip |
| Music | twangy guitar (reverb), harmonica, whistling, banjo, Jew's harp, whip crack; showdown = single trumpet over drone; 70–110 BPM |
| Ambience | wind, tumbleweed roll, horse snort, saloon piano, spur jingle |
| Title font | **Rye**, **Sancreek**, **Ewert**, **Smokum** *(Apache)*; wanted-poster layout |
| Rules | Native American characters only with a review gate (like rule 10); no war-bonnet costume as a joke |

### 1.15 Victorian London (and steampunk) · P2

| Column | Content |
|---|---|
| Costume (14) | `head`: top hat, bowler, deerstalker (detective), bonnet, mob cap, police helmet (custodian) · `face`: mutton-chop whiskers, monocle · `neck`: cravat · `outer`: frock coat, Inverness cape, waistcoat with watch chain · `full`: bustle dress, crinoline gown, maid uniform with apron, ragged street-urchin wear · `hands`: gloves · `held`: cane; steampunk add-ons: goggles, brass arm |
| Places (12) | brick terrace street with gas lamps, cobbled alley in fog, Thames-like bridge, factory with chimneys, parlour (wallpaper, fireplace, piano), study with bookshelves (detective), workhouse, railway station with iron roof, market (Covent-Garden-like), clock-tower far strip, sewer, steampunk airship dock |
| Props (17) | pocket watch, magnifying glass, pipe (detective, optional), oil lamp, candlestick, quill, newspaper (headline slot), telegram, tea set, carriage (hansom cab), penny-farthing, steam train, gramophone (late), umbrella, top-hat-and-cane set, gears and cogs (steampunk), wanted-like "missing" notice |
| Palette / grade | soot brown `#4B3A2F`, fog grey-green, brass `#B08D3C`, wine red, gaslight amber · desaturated with warm practicals / fog layer |
| Motions (4) | top-hat tip, magnifying-glass inspect (FP), cane twirl, urchin pickpocket dip |
| Music | music-box, harpsichord or piano waltz in 3/4, string quartet, mystery pizzicato; 80–120 BPM; steampunk adds clockwork percussion |
| Ambience | horse hooves on cobbles, carriage wheels, fog horn, street hawkers, Big-Ben-like chime (generic) |
| Title font | **IM Fell DW Pica**, **Abril Fatface**, **Old Standard TT**; broadsheet layout |

### 1.16 1920s jazz age and noir (1920–1949) · P2

| Column | Content |
|---|---|
| Costume (13) | `head`: fedora, cloche hat, newsboy cap, feather headband, trilby · `hair`: finger waves, bob, slick-back · `top`: shirt with suspenders · `outer`: trench coat (noir), pinstripe suit, fur stole · `full`: flapper dress with fringe, beaded gown · `neck`: long pearls, bow tie · `feet`: two-tone shoes, T-strap heels · `held`: cigarette holder (villain-only), tommy gun (toon, rule 15) |
| Places (11) | speakeasy (bar + stage + hidden door), jazz club stage with curtain and spot, detective office (venetian blinds G34, desk, frosted-glass door with name slot), rainy street with neon sign, alley with fire escape, Art Deco lobby, skyscraper rooftop, gangster car garage, train platform, docks at night, phone booth |
| Props (16) | microphone (ribbon), saxophone, trumpet, double bass, piano, cocktail glasses (generic "soda"), rotary phone, typewriter, desk fan, file folder, revolver (toon), fedora on hat stand, vintage car (1920s), gramophone, newspaper extra, money suitcase |
| Palette / grade | noir: B&W high contrast with a single accent (red lips, green neon); jazz: gold `#C9A227`, black, teal `#1E6B6B`, champagne · grain + vignette |
| Motions (5) | Charleston (dance preset), cigarette-free noir lean against lamp post, hat-brim lower (look away), tommy-gun shake (comic), voice-over desk slump |
| Music | jazz: walking bass, swing drums brushes, muted trumpet, sax, piano; 120–180 BPM swing; noir: slow sax, 60–80 BPM, minor |
| Ambience | rain on window, distant siren, club murmur, glass clink, typewriter |
| Title font | **Limelight**, **Poiret One**, **Federo**; noir: **Special Elite** *(Apache)*, **Courier Prime** |

### 1.17 World War I and II · P2 (violence `implied`)

| Column | Content |
|---|---|
| Costume (13) | `head`: Brodie helmet, M1-style helmet, stahlhelm-like (generic, no insignia), peaked officer cap, side cap, nurse cap with cross · `outer`: greatcoat, field jacket, flight jacket with fleece collar · `top`: wool tunic · `bottom`: puttees and trousers · `feet`: boots · `belt`: webbing with pouches · `back`: pack, bedroll · `face`: gas mask (P2) · `neck`: dog tags |
| Places (11) | trench (sandbag walls, duckboards, ladder; G9 also serves 1971 bunkers), no-man's-land with barbed wire and craters, bombed city street (ruined condition), field hospital tent, radio room, airfield with hangar, ship deck, bunker interior with map table, railway platform (departure), home-front kitchen with radio, Burma/Bengal front jungle (1943 Bengal link) |
| Props (16) | field radio, telephone with crank, map table with markers, binoculars, letter and envelope, photograph, helmet with flower (ending motif), ration tin, canteen, rifle (toon, never fired on screen), biplane, fighter plane, tank (generic), jeep, searchlight, medal (generic) |
| Palette / grade | khaki `#7B7353`, mud brown, steel grey, poppy red accent `#B22222` · desaturated + grain; letters/memories in sepia |
| Motions (4) | salute, over-the-top climb (cut before battle), letter-reading by candle, wave goodbye from train |
| Music | solo snare, slow brass chorale, solo violin lament, harmonica by the trench; 60–80 BPM |
| Ambience | distant artillery thumps (low, never close gore), wind, rain in trench, radio static, planes overhead |
| Title font | **Black Ops One**, **Stardos Stencil**, **Allerta Stencil**, **Special Elite** *(Apache)* |
| Rules | no real insignia or leaders; fictional armbands; Bengal Famine 1943 only as documentary tone |

### 1.18 1950s US · P2

| Column | Content |
|---|---|
| Costume (12) | `head`: headscarf, pillbox hat · `hair`: quiff/pompadour, ponytail with ribbon, beehive · `face`: cat-eye glasses · `top`: bowling shirt, white T-shirt with rolled sleeve · `outer`: letterman jacket, leather jacket · `full`: poodle skirt with blouse, shirtwaist dress with apron, diner waitress uniform · `bottom`: cuffed jeans · `feet`: saddle shoes, roller skates |
| Places (10) | chrome diner (counter, booths, checker floor), drive-in cinema, suburban house with picket fence, gas station, soda fountain, sock-hop gym, TV living room, Main Street, 1950s kitchen (pastel appliances), UFO landing field (B-movie) |
| Props (16) | jukebox, milkshake with two straws, burger and fries, ketchup bottle, chrome toaster, rotary phone, TV with rabbit ears, vinyl records, tail-fin car, scooter, hula hoop, roller skates, transistor radio, ray gun (B-movie), flying saucer, comic book |
| Palette / grade | mint `#A8E6CF`, bubblegum pink `#F7A1C4`, cherry red, chrome silver, cream · saturated Technicolor / soft glow |
| Motions (4) | twist dance, hair-comb slick, roller-skate glide, finger-snap walk |
| Music | doo-wop and rock'n'roll: upright bass slap, twangy guitar, piano boogie, sax, "shoo-bop" choir; 140–170 BPM; B-movie theremin |
| Ambience | diner chatter, sizzling griddle, car engine, crickets in suburbs |
| Title font | **Lobster**, **Pacifico**, **Yellowtail** *(Apache)*, **Fontdiner Swanky** *(Apache)* |

### 1.19 1980s: arcade and synthwave · P1

| Column | Content |
|---|---|
| Costume (13) | `head`: sweatband, aviator sunglasses (face), backward cap · `hair`: big perm, mullet, side ponytail, mohawk · `top`: neon windbreaker, off-shoulder sweatshirt, band-style T-shirt (generic) · `outer`: shoulder-pad blazer, denim jacket with pins · `bottom`: tracksuit, acid-wash jeans, leg warmers · `feet`: high-tops · `hands`: fingerless gloves, digital watch |
| Places (10) | arcade (cabinet rows with screen slots, carpet decal), mall food court, roller rink, neon city at night, synthwave grid horizon with sun (abstract backdrop), bedroom with posters, video rental store, gym (aerobics), suburban street with BMX, rooftop at dusk |
| Props (15) | arcade cabinet (generic game art), joystick, boombox, Walkman and headphones, cassette, VHS tape and VCR, Rubik-like cube, BMX, skateboard, brick phone, Polaroid camera, game console (generic), floppy disk, CRT computer, lava lamp |
| Palette / grade | hot pink `#FF2E88`, cyan `#00E5FF`, purple `#6B2FBF`, chrome, black · neon bloom + VHS scanlines + chromatic aberration |
| Motions (4) | breakdance freeze, air-guitar, aerobics routine, sunglasses-down reveal |
| Music | synthwave: analog bass arpeggio, gated-reverb drums, saw-lead, DX-style bells; 100–120 BPM; chiptune for arcade inserts |
| Ambience | arcade bleeps, mall hum, cassette click, VHS whirr |
| Title font | **Monoton**, **Press Start 2P**, **Audiowide**, **Tilt Neon**, **Righteous**; chrome-gradient style |

### 1.20 1990s · P1

| Column | Content |
|---|---|
| Costume (12) | `head`: bucket hat, backward cap, bandana, butterfly clips · `hair`: curtains (centre-part), high pony with scrunchie · `top`: oversized flannel, crop top, colour-block windbreaker · `outer`: denim overalls, bomber jacket · `bottom`: baggy jeans, cargo pants · `feet`: chunky sneakers, platform shoes · `neck`: choker |
| Places (10) | bedroom with CRT and posters, cyber café, video-game living room, school hallway with lockers, mall, skate park, music store, basement band room, beige office cubicle, phone/fax shop (Bangla 90s overlay link) |
| Props (16) | CRT TV, game console with cartridge (generic), Tamagotchi-like pet, pager, flip phone, discman, cassette and CD, dial-up modem, beige PC, floppy, VHS, disposable camera, slap bracelet, inline skates, yo-yo, Polaroid |
| Palette / grade | teal `#14A098`, purple, magenta, mustard, denim blue · grungy-desaturated or Memphis-pattern bright; VHS |
| Motions (4) | Macarena-like line dance, skate trick, dial-up wait slump, "talk to the hand" |
| Music | grunge power chords, boom-bap hip-hop beat (90 BPM), Eurodance (130 BPM), dial-up sound (synth recipe) |
| Ambience | modem screech, CRT whine, mall, skate wheels |
| Title font | **VT323**, **Bungee**, **Permanent Marker** *(Apache)*, **Comic Neue**; Memphis squiggle overlay |

### 1.21 Cyberpunk near future · P1

| Column | Content |
|---|---|
| Costume (12) | `head`: hood with LED trim, visor, half-shaved hair · `face`: cyber eye implant glow, face-tech lines, mask respirator · `outer`: high-collar coat, techwear jacket with straps, transparent raincoat · `top`: mesh shirt · `bottom`: cargo techwear · `hands`: cyber arm (chrome), glove with holo display · `feet`: platform boots · `back`: cable pack |
| Places (11) | neon alley (stacked signs with text slots in Bangla, Latin, CJK), megatower far strip with holo ads, rooftop with antennas, ramen/street-food stall with steam, hacker den with monitors, server room, subway car, rain-soaked crosswalk, police drone hangar, underground market, "future Dhaka" variant: neon rickshaw stand, flyover with maglev |
| Props (16) | holo phone, AR glasses, katana with glow edge, data chip, drone, hover car, neon e-rickshaw, robot street vendor, holographic ad, vending machine, umbrella with LED rim, keyboard deck, cable bundles, med-injector (toon), credit stick, mask |
| Palette / grade | magenta `#FF00A0`, cyan `#00F0FF`, acid green `#B6FF00`, deep navy, wet black · neon reflections on wet ground + rain + bloom |
| Motions (4) | hacking typing (fast), visor activate swipe, rain-walk with hood up, glitch-teleport |
| Music | dark synth, distorted bass, industrial percussion, glitch stutters; 90–130 BPM |
| Ambience | rain, neon hum, hover-car whoosh, crowd in multiple languages (gibberish), distant sirens |
| Title font | **Orbitron**, **Share Tech Mono**, **Rubik Glitch**; Bangla **Mina** or **Atma** in neon |

### 1.22 Space-opera far future · P1

| Column | Content |
|---|---|
| Costume (12) | `head`: bubble helmet, pilot helmet with visor, alien headpiece · `full`: jumpsuit with colour-coded rank, spacesuit, royal space robe with high collar, robot body (as character) · `outer`: shoulder armour, cape · `belt`: utility belt · `hands`: gauntlets · `feet`: mag boots · `held`: laser sword (glow, colour parameter), blaster (toon) |
| Places (12) | starship bridge (captain chair, consoles, viewscreen with star streaks), corridor (hex panels), cockpit, hangar bay, alien planet surfaces (desert, ice, jungle, crystal; recolours), space station ring, asteroid field, alien city with domes, throne room of an empire, escape pod, space cantina, nebula skybox |
| Props (16) | laser sword, blaster, hologram projector, communicator, robot sidekick, starfighter, mothership, satellite, space rock, alien egg, scanner, airlock door, jetpack, power cell, star map, warp drive core |
| Palette / grade | nebula purple `#5A2A8C`, cyan, white, warning orange, deep black · hard space light + lens flare (G37) + starfield |
| Motions (4) | zero-g float (G32), lightsaber-style twirl, salute with fist on chest, pilot pull-up in cockpit |
| Music | orchestral epic (brass fanfare, strings), synth pads, choir; battle 140 BPM; wonder 70 BPM |
| Ambience | ship hum, beeps, airlock hiss, engine roar, alien chatter (granular gibberish) |
| Title font | **Orbitron**, **Exo 2**, **Michroma**, **Audiowide**; crawl-style text (generic, not the Star Wars crawl) |

### 1.23 Post-apocalypse · P2

| Column | Content |
|---|---|
| Costume (11) | `head`: goggles, scarf hood, scrap helmet · `face`: gas mask, dust mask, grime · `outer`: patched duster, tyre-shoulder armour, scrap plate · `top`: ripped tee · `bottom`: patched cargo · `hands`: wrapped hands · `feet`: mismatched boots · `back`: survival pack with bedroll |
| Places (10) | ruined city with overgrown towers, desert wasteland, scrapyard, bunker shelter, overgrown mall (G8), highway with wrecked cars, camp in a bus, water tower fort, flooded city ("Dhaka 2090" variant), radio tower |
| Props (15) | canned food, water bottle, scrap weapon (toon), radio, map with marks, gas mask, Geiger counter, crowbar, rope, makeshift buggy, flare, solar panel, seed packet (hope motif), shopping trolley, zombie (creature) |
| Palette / grade | rust `#A0522D`, dust ochre, toxic green `#8BC34A`, ash grey · bleached desaturated + dust particles |
| Motions (4) | scavenge-crouch search, limp walk, zombie shuffle, raise-the-flare signal |
| Music | sparse guitar, low drone, metallic percussion; tension 60–80 BPM |
| Ambience | wind, creaking metal, distant howl, Geiger clicks |
| Title font | **Rubik Wet Paint**, **Rubik Dirt**, **Special Elite** *(Apache)* |

### 1.24 Shared era motion pack (new generators, all P1)

| Generator | Used by | Note |
|---|---|---|
| `bow_style` {nod, waist, deep, kneel, kornish, salam-hand-to-heart, fist-in-palm, namaste, hat-tip, salute} | all eras | one generator, style parameter; serves Bangla salam and feet-touch too |
| `formation_march` {phalanx, testudo, line, column} | Greece, Rome, WW, medieval | needs crowd actor S2 |
| `weapon_flourish` {sword salute, katana draw, lasso twirl, gun spin, laser twirl} | duel eras | violence level gates contact |
| `dance_style` {Charleston, twist, breakdance, kathak, Egyptian profile, jig, line dance} | 1920s, 50s, 80s, 90s, Mughal, Egypt, sail | G27 |
| `row_and_haul` | Viking, Egypt, sail | synced team cycle |

---

## 2. Non-fiction kits

Non-fiction needs the diagram and map layer that AUDIT-1-world S10/S11 found missing. That layer is listed once here
(§2.0) and every kit below reuses it.

### 2.0 The shared diagram layer (P1; P0 for explainer format)

| Part | Variants | Motion |
|---|---|---|
| Label with leader line | straight, elbow, curved; dot or arrow end | draw-on along the line, then text type-on |
| Arrow | straight, curved, circular (cycle), double, fat block | travel along a path; pulse |
| Flow line | dashed march, particle stream, pipe with liquid | continuous scroll |
| Callout bubble | rounded, sharp, number badge (1–9) | pop with overshoot |
| Highlight | circle scribble, underline scribble, box, glow ring, magnifier lens | draw-on |
| Charts | bar, line, pie/donut, pictogram (icons repeated), counter number, progress bar | grow from zero, fed by data |
| Comparison | split card (A vs B), tick/cross list, scale-balance | slide-in |
| Step strip | 3–6 numbered steps with icons | sequential reveal |
| Background | grid paper, blueprint, chalkboard, notebook (exists), dark gradient | — |

### 2.1 Nature documentary · P1

| Component | Parts and content |
|---|---|
| Behaviour clips (creature generators, per body plan) | **hunt** (stalk-crouch, freeze, burst, pounce, miss/catch cut-away), **graze** (head-down cycle, ear flick, look-up alert), **migrate** (herd stream along a path, S23), **nest** (carry twig, build loop, sit on eggs, feed chicks beak-to-beak), **display** (peacock fan, puff-up, head-bob), **drink** (lap at water, crocodile lurk), **play** (pup tumble), **sleep** (curl), **flee** (scatter), **fly-in and perch**, **swim school** (boids), **hibernate**, **hatch** (egg crack state) |
| Habitats (place recipes) | savanna with acacia and termite mound, rainforest canopy, Sundarbans mangrove (exists 02), coral reef, deep sea with bioluminescence, arctic ice floe, desert with dunes and cactus, river delta (haor link), bamboo forest (panda), mountain cliff (goat, eagle), meadow with flowers (bees), backyard macro (ants, snail; S9 scale) |
| Habitat props | waterhole, nest (twig, mud, burrow mouth), termite mound, fallen log, carcass (always far and stylised), eggs, honeycomb, spider web (dew state), footprints and pugmarks |
| Narrator conventions | hushed close-mic voice (G42 voice row `documentary_narrator` in Bangla and English), present tense, "here, in the…" opening, one fact per shot, rising strings at the climax, a silent beat before the strike, a sting at the reveal |
| Camera | EWS establishing aerial, long-lens CU (LENS tele flag, shallow focus blur), hidden-camera vignette, slow-mo at the pounce, time-lapse of sky (S13), fact lower-third |
| Graphics | species name card (common + Latin names in italic), map pin of range, "fact" badge, size comparison (silhouette next to a person) |
| Music | sweeping strings and woodwinds, marimba for small creatures, kalimba, low drums for predators; 60–90 BPM |
| Rules | kills are always cut-aways (tiger rule from AUDIT-1-bangla S25); `sensitive` on carcasses |

### 2.2 Science and anatomy explainers · P1

All as **flat diagram parts** (G13: not 3D rooms), in a clean style plus a Doodle variant.

| Domain | Parts |
|---|---|
| Body systems | body outline (front, side) with toggle layers: skeleton, muscles, heart and vessels (red/blue), lungs (inflate state), stomach and intestines, liver, kidneys, brain (lobes coloured), nerves, eye cross-section, ear cross-section, teeth, skin layers |
| Organs as places (S19) | inside-lung (alveoli bubbles), inside-vessel (blood cells flowing), stomach (acid pool), brain (neuron forest) |
| Cells and micro | animal cell (membrane, nucleus, mitochondria, ER), plant cell (wall, chloroplast), bacterium (rod, sphere, flagella), virus (spiky sphere; generic, not a real coronavirus look-alike for fear content), red and white blood cells, sperm and egg (P2, sensitive), DNA helix (unzip state), neuron with signal pulse, antibody Y |
| Molecules and chemistry | atom (Bohr shells, electrons orbit), ball-and-stick molecules (H₂O, CO₂, O₂, CH₄, NaCl lattice), beaker, flask, test tube rack, Bunsen burner, pipette, periodic-table tile, bubbles and fizz, pH strip colours, reaction arrow |
| Physics | magnet with field lines, circuit (battery, bulb, switch, wires with current dots), lever and fulcrum, pulley, spring, wave (sine, sound, light), prism rainbow, lens ray diagram, thermometer, gear train |
| Earth and space | planets ×8 + Sun + Moon (phases), Earth cross-section (crust to core), tectonic plates, volcano cutaway, water cycle (sea, cloud, rain, river loop), rock cycle, seasons orbit, weather fronts, solar system orrery, rocket stages, satellite, black hole (lensed ring), comet |
| Machines | engine piston cutaway, car parts (exploded view), bicycle gears, generator and turbine, solar panel, wind turbine, phone internals (generic), computer (CPU, RAM, storage icons), robot arm |
| Explainer host | lab-coat scientist archetype (§4), chalkboard or whiteboard, pointer stick, "did you know" card, question-mark mascot |
| Music and sound | light pizzicato, marimba, ukulele-pop at 100–120 BPM; "pop", "ding", "whoosh" for each label |

### 2.3 History in 60 seconds · P1

| Component | Parts |
|---|---|
| Maps | world, South Asia, Bengal delta (rivers matter), Europe, Middle East; styles parchment, ink, modern flat, satellite-like; animated route line with moving token (ship, army, caravan), territory fill that grows and shrinks, city dots with labels, compass rose, zoom world → region → city (S11) |
| Timeline | horizontal ribbon with year ticks, era bands colour-coded, event pins with icons, "now" marker, scrubbing playhead; vertical variant for 9:16 |
| Portraits of the era | generic period faces in oval frames from the costume kit (no real likeness): ruler, general, scholar, merchant, peasant; painted-portrait shader (Flat + texture), coin-profile variant, statue-bust variant |
| Battle markers | NATO-like blocks (fictional colours), arrows of advance, crossed swords icon, explosion puff, fort icon, siege lines, fleet icons; casualty numbers as text only |
| Document props | treaty scroll with seals, newspaper front page (headline slot), telegram, stamped "1757" year card, signature flourish |
| Transitions | page turn, ink bleed, map fold, year counter spin |
| Narrator | brisk storyteller (G42 `history_narrator`), one date per beat, end on "and that's why…" |
| Music | era music mood of the topic (§6) under a light "documentary pulse" (low strings ostinato 100 BPM) |
| Rules | 1971 and 1952 keep rule 11; contested history uses neutral captions |

### 2.4 Cooking show · P1 (G24, G33)

| Component | Parts |
|---|---|
| Sets | studio kitchen (island counter facing camera, backsplash tiles, shelf with jars, hanging pans), home Bangla kitchen (exists: `kitchen_modern`, `kitchen_village` with chula), street-food cart, outdoor wedding bawarchi (big deg pots over wood fire), top-down "hands-only" board (POV_TOPDOWN) |
| Cookware | chopping board, chef knife, boti (Bangla floor blade, P0 for Bangla), karahi, tawa, pressure cooker with whistle state, deg (big pot with lid), frying pan, saucepan, wok, spatula, ladle (hata), whisk, rolling pin and board (belun-chaki), grater, mortar and pestle (shil-pata), mixing bowls, measuring cups, oven, gas stove with flame states, rice cooker, blender |
| Ingredients | onion (whole, sliced rings, diced, fried golden), garlic, ginger, chilli (green, red, dried), tomato, potato, eggplant, fish (hilsa, rui, prawn), chicken, beef, egg (whole, cracked, fried, boiled), rice (raw, cooked), dal, flour and dough ball, spices in small bowls (turmeric yellow, chilli red, cumin brown, garam masala), oil bottle, ghee, sugar, milk, lemon, coriander leaves |
| Food states (parameters) | raw → chopped → frying (bubbles, steam) → browned → cooked → plated → garnished → eaten (empty plate); sizzle particle, steam curl, boil bubbles, oil splash, burnt (black + smoke, comic) |
| Plating | thala, plate, bowl, banana leaf, garnish sprinkle, sauce swirl, "money shot" rotate on turntable |
| Graphics | recipe card (G36): title, ingredients with quantities, steps; timer overlay; "1 tbsp" floating labels; flame-level icon |
| Host conventions | chef archetype (§4); talks to camera; tastes from spoon then "mmm" + chef's kiss (hand §5); messy-cook comic variant |
| Sound | sizzle (synth: filtered noise + crackle), chop rhythm, boil bubble, pressure-cooker whistle, upbeat acoustic guitar or tabla-pop 110 BPM |

### 2.5 News parody · P1

| Component | Parts |
|---|---|
| Set | news desk with logo slot (fictional channel name only, rule 14), backdrop world map or city skyline screen, anchor chair, second-anchor split, reporter-in-the-field stand-up with mic |
| Graphics | lower-third name strap, "BREAKING" banner, scrolling ticker (Bangla and English), live dot and clock, location tag, split-screen "joining us live", poll bar graphic, weather map with sun and cloud icons |
| Characters | anchor (suit or sari), field reporter (mic with channel flag cube, blank or fictional), weather presenter, expert-on-video-call (S3 scene in screen), eyewitness (comic villager) |
| Props | handheld mic, earpiece, papers to shuffle, coffee mug, umbrella in storm report |
| Conventions | stinger whoosh into headline, serious face then comic beat, reporter pushed by wind, "back to you in the studio" |
| Sound | news sting (synth: rising timpani + brass + "tick" pulse at 120 BPM), ticker ticks |
| Rules | fictional politicians and channels only (rules 12, 14) |

### 2.6 "Day in the life" vlog · P1

| Component | Parts |
|---|---|
| Format | 6–10 rapid beats with clock stamps ("6:00 AM"), handheld selfie camera (POV_SELFIE arm visible), jump cuts, B-roll inserts |
| Beats (pick and order) | alarm and stretch, brush teeth, chai/coffee pour, breakfast top-down, commute (rickshaw, bus, metro), work desk timelapse, lunch, gym, shopping, cooking, call with family, skincare, journal, bed and lights off |
| Overlays | timestamp sticker, location pin, emoji stickers, "what I eat" labels, subscribe card (G36), progress-of-day bar |
| Personas | student, garments worker, rickshaw-puller (dignified, not pity), office worker, expat in Dubai, doctor, influencer, farmer, cat (pet vlog) |
| Music | lo-fi hip-hop (85 BPM, Rhodes chords, vinyl crackle) or bright ukulele-pop |

---

## 3. Sports kits

All kits are generic: no real club, league or federation logos, kits or mascots (rule 14). Team identity = two
colours + one pattern (solid, hoops, stripes, sash, halves) + a number. The broadcast layer is shared:

**Shared HUD (P1):** score bug (team abbreviation, score, clock), replay wipe (team-colour shutter), telestrator
(circles, arrows drawn on a freeze-frame), lower-third player card (number, fictional name, stat), "GOAL"/"SIX"/"OUT"
splash, slow-mo replay frame, stadium big screen (S3 scene in a screen), commentary box with two commentators.

| Sport | Pitch / court parts | Uniform (costume parts) | Equipment | Officials | HUD extras | Commentary conventions (Bangla + English) | Crowd and sound | Pri |
|---|---|---|---|---|---|---|---|---|
| **Cricket** | oval ground, pitch strip (wear state), creases, stumps and bails, sight screen, boundary rope, advertising boards (blank/fictional), pavilion, floodlights, street-cricket variant (brick wickets, tennis ball, gali) | coloured ODI kit or whites, helmet with grille, pads, gloves, box (implied), cap, sun hat, sweatband, keeper gloves | bat, ball (red, white, taped tennis), stumps, helmet, umpire counter | on-field umpire (white coat, hat, signals: out finger, four wave, six arms up, wide, no-ball, DRS box), third-umpire screen | run-rate, required rate, wagon wheel, ball-by-ball dots, DRS ball-tracking lines | "Chhoy!", "What a shot!", ascending excitement, Bangla-English mix, sigh at a dropped catch | "Bangladesh! Bangladesh!" style chant (generic call), horns, drums, tiger-stripe face paint (generic) | **P0** (Bangla) |
| **Football** | pitch with markings, goals with net (bulge state), corner flags, dugouts, stands, village field with bamboo goal posts, futsal court | jersey + shorts + socks (pattern parameter), shin pads, boots, keeper gloves and long sleeves, captain armband | ball (classic hexagon, modern panels), cones, whistle, cards | referee (black or neon kit, whistle, yellow and red card, pointing to spot), assistant with flag | possession bar, shot map, VAR "checking" card, penalty shootout dots | long "Goooool", rapid build-up, name repetition | chants (clap-clap-clap rhythm), drums, flares (stylised smoke), wave | **P1** (G12) |
| **Kabaddi** | mud or mat court with midline, bonus line, baulk lines, lobby, village variant on grass | sleeveless vest + shorts (team colours), knee strap, barefoot or mat shoes | mat, line tape | referee with whistle, umpires (two), scorer table | raid timer (30 s), "SUPER TACKLE", raid points counter | rhythmic "kabaddi-kabaddi" chant of the raider; commentator counts touches | drums (dhol), village crowd ring (S2 ring formation) | P1 (national sport of Bangladesh) |
| **Badminton** | court with lines, net on posts, gym hall, backyard/neighbourhood variant at night with bulb (winter Bangla P0 scene) | T-shirt, shorts or skirt, wristband, sneakers | racket, shuttlecock (feather, plastic), net | umpire on high chair, line judges | rally counter, shuttle speed | fast staccato calls, "smash!" | squeak of shoes, shuttle "thock", winter night crickets | P1 |
| **Boxing** | ring with ropes and corner posts, corner stools, canvas, spotlights, gym with heavy bag | trunks with stripe, robe with hood, gloves, headgear (amateur), mouthguard, hand wraps, lace-up boots | gloves, bell, spit bucket, towel, speed bag, skipping rope | referee (white shirt, bow tie), cornermen, ring announcer, round-card holder (P2, omit or generic) | round counter, punch stats, health-bar comic variant | announcer long-vowel intro, ring bell beat | crowd roar on hit, bell, glove impacts (comic stars, rule: violence `comic`) | P2 |
| **Athletics** | track with lanes and lane numbers, starting blocks, finish line with tape, field: high-jump bar and mat, long-jump pit, javelin sector, school sports-day field with chalk lines (Bangla P1) | running vest with bib number, shorts, spikes; school sports-day white | baton, hurdles, javelin, shot put, starting pistol (sound + smoke only), stopwatch, medals | starter, timekeeper, judges with flags | lane graphics, split times, photo-finish frame, world-record flash | count-in "on your marks", rising pitch to finish | crowd swell, starting gun, footfalls; school version has mic announcer and loudspeaker | P1 (sports day P1) |
| **Esports** | stage with player booths, giant screen, LED ring, streamer bedroom with RGB lights, gaming café | team jersey with handle, headset, gaming chair, hoodie | PC with RGB, keyboard, mouse, controller, phone (mobile esports big in BD), trophy | casters' desk, admin with tablet | kill feed, minimap, health bars, "VICTORY"/"DEFEAT" splash, chat overlay (06 stream kit) | hype casting, meme callouts, Banglish | electronic drop at win, keyboard clatter, crowd LED cheer | P1 |

**Sport motion pack (G29, P1):** dribble, shoot, header, tackle-slide, keeper dive, knee-slide celebration,
pile-on; bat drive, pull, bowl run-up and release, keeper stump, catch dive; raid touch-and-run, ankle hold;
smash and drop; jab, hook, duck, block; sprint start, jump, throw; esports button-mash and headset-shout. Ball is a
tracked subject (S23) with a camera FOLLOW lock.

---

## 4. Professions and costumes

Each profession is a **role row**: archetype base + costume parts + signature prop + one signature motion. This is
the same table shape the Bangla role table uses (§8.7).

| Role | Costume parts (slot: part) | Signature prop | Signature motion | Pri |
|---|---|---|---|---|
| Chef | head: toque · top: double-breasted chef jacket · belt: apron · neck: neckerchief | ladle, knife, pan | taste-and-chef's-kiss, pan flip | P1 |
| Bawarchi (Bangla wedding cook) | head: gamcha tied · top: genji · bottom: lungi tied-up | giant khunti (paddle), deg | stir-the-deg | P1 |
| Referee (football) | top: black/neon jersey · bottom: shorts · neck: whistle on lanyard | cards, whistle | card raise, point to spot | P1 |
| Umpire (cricket) | head: wide hat · outer: white coat | counter | signal set (out, four, six, wide) | P0 |
| Dancer (kathak, folk, ballet, hip-hop) | full: anarkali (kathak), sari folk-tied, tutu, street wear · feet: ghungroo | — | dance_style preset | P1 |
| Scientist | outer: lab coat · face: goggles or glasses · hands: gloves | flask, clipboard | hold-up flask, eureka finger | P1 |
| Astronaut | full: spacesuit (white, orange launch suit) · head: helmet with visor (up/down) · back: life-support pack | flag (blank/fictional), tablet | float, wave through visor | P1 |
| Pilot | head: peaked cap with wings · outer: jacket with stripes · face: aviators | headset, flight bag | salute, cockpit check | P1 |
| Flight attendant | head: small hat · full: uniform with scarf | trolley | safety-demo arms | P2 |
| Nurse | head: cap (old) or none · top: scrubs or white sari-uniform (BD) · neck: stethoscope | syringe (toon), chart | check pulse, tuck blanket | P0 (hospital reels) |
| Firefighter | head: helmet · outer: turnout coat with reflective bands · hands: gloves · back: breathing tank | hose, axe | spray, carry person | P1 |
| Soldier per era | see era packs: legionary, knight, samurai, Viking, redcoat, WW tommy, muktijoddha (lungi + gamcha + rifle on shoulder), modern camo (generic, no real insignia), space trooper | era weapon | salute, march | P1 |
| Knight | §1.8 armour set + surcoat (heraldry) | sword, lance, shield | kneel, joust | P1 |
| Samurai | §1.10 | katana | iaido draw | P1 |
| Ninja | full: black shinobi wear · head: hood | shuriken | crouch-run | P1 |
| Cowboy | §1.14 | lasso | hat-tip | P2 |
| Sheriff | cowboy + vest + star badge | badge, revolver (toon) | quick-draw | P2 |
| Detective (Victorian, noir, desi) | deerstalker + Inverness; fedora + trench; desi: panjabi + shawl + glasses (Byomkesh-like generic, no real likeness) | magnifier, notebook | inspect, "aha" finger | P1 |
| Journalist / reporter | top: shirt + press vest (fictional "PRESS"), lanyard | mic, notebook, camera | thrust mic | P1 |
| Photographer | vest with pockets, camera strap | DSLR | crouch-and-shoot, flash | P1 |
| YouTuber / streamer | hoodie, headset, ring light reflection in eyes | ring light, phone on tripod | "smash that subscribe" point | P0 (Bangla influencer archetype) |
| Delivery rider | head: helmet · top: branded-colour jacket (generic colours) · back: insulated delivery box | phone with map | ride, knock-and-hand | P0 |
| Graduate | full: convocation gown · head: mortarboard with tassel (detachable prop) · neck: hood/stole | scroll certificate | cap-throw (crowd), tassel move | P1 (C7) |
| Lifeguard / launch passenger | top: life jacket (orange, strap, whistle; C3) over any outfit | ring buoy | tie strap, float | P1 |
| Construction worker | head: hard hat · top: hi-vis vest · feet: boots | shovel, hammer, brick-basket on head (BD) | carry on head | P1 (diaspora Gulf P1) |
| Garbage/sanitation worker | vest, gloves | broom, cart | sweep | P2 |
| Barber | apron, comb in pocket | scissors, razor, chair with cape | snip snip | P1 |
| Tailor (dorji) | measuring tape on neck, glasses | sewing machine, tape | measure arm | P1 |
| Mechanic | coverall with grease marks | wrench | slide under car | P1 |
| Postman | khaki uniform, bag | letters, bicycle | ring bell, deliver | P1 (nostalgia) |
| Teacher (exists), lawyer (exists), doctor (exists), police (exists) | — | — | — | — |
| Musician (guitarist, drummer, sitarist, baul) | era-specific; baul: ektara + saffron/white wrap + long hair | instrument family (G21) | play at socket (G28) | P1 |
| Magician | top hat, cape, tailcoat | wand, rabbit hat, cards | reveal flourish | P1 |
| Clown | wig, red nose, baggy suit | balloon, horn | juggle | P2 |
| King's herald, crier | tabard, feathered hat | scroll, trumpet | unroll-and-announce | P2 |
| Monk (Buddhist), sadhu, priest | robe recolours; review-gated per rule 8 | bowl, beads | meditate | P2 |

---

## 5. Hand-shape library (G15; P0)

Hands are drawn per style as a **pose set on the 5-finger hand rig** (3D) or as swap sprites (Flat, Stick, Doodle).
Each shape has a left and right version (mirror) and a front and side view. P0 grows MASTER's 5 hands to 18.

| # | Shape | Read | Use | Pri |
|---|---|---|---|---|
| 1 | open palm, fingers together | stop, greet, present | wave, stop, "this" | P0 (exists) |
| 2 | relaxed | neutral | idle | P0 (exists) |
| 3 | fist | anger, power, knock | punch, knock door, cheer pump | P0 (exists) |
| 4 | point (index) | there, you | point, accuse, button press | P0 (exists) |
| 5 | grip cylinder (power grip) | holding | stick, bat, umbrella, cup handle | P0 (exists) |
| 6 | thumbs up | good | approve, like | P0 |
| 7 | thumbs down | bad | reject, Roman verdict | P0 |
| 8–12 | count 1, 2, 3, 4, 5 | numbers | lists, quiz, timers (S. Asian counting option: thumb touches finger segments, P2) | P0 |
| 13 | OK ring | fine | approval (note: rude in some cultures; avoid in Middle East packs) | P1 |
| 14 | pinch (thumb + index) | small, precise | salt pinch, pick tiny thing, "a little bit" | P0 |
| 15 | peace / V | victory, selfie | selfie pose, V for victory (1971 Victory Day ok) | P0 |
| 16 | pray / joined palms | plea, namaste, thanks | munajat is a different pose: cupped palms up (#17) | P0 |
| 17 | cupped palms up (dua) | prayer | dua, receiving | P0 (rule 4 framing) |
| 18 | beckon (index curl or palm-down scoop, S. Asian style) | come here | call someone (palm-down is correct for BD) | P0 |
| 19 | clap (paired pose + contact frame) | applause | clap, slap high-five | P0 |
| 20 | chef's kiss (bunched fingertips) | delicious | cooking | P1 |
| 21 | heart hands (two-hand) | love | influencer | P1 |
| 22 | finger heart (K-style) | cute | influencer, K-drama parody | P2 |
| 23 | rock horns | rock | concert | P2 |
| 24 | call-me (thumb + pinky) | phone | "call me" | P1 |
| 25 | crossed fingers | hope | wish | P1 |
| 26 | salute (flat hand at brow) | respect | soldier, scout | P1 |
| 27 | adab / hand to forehead | Mughal/Bangla greeting | court, elders | P1 |
| 28 | hand on heart | sincerity, salam | greeting | P0 |
| 29 | claw | monster, tiger | horror, kids | P1 |
| 30 | finger guns | cool | comedy | P2 |
| 31 | shush (index on lips) | quiet | library, sneak | P0 |
| 32 | facepalm (open palm on face) | exists as act | — | P0 |
| Grips | power (cylinder), precision (pen/brush), hook (bag handle), spherical (ball, fruit), lateral (key, card), tripod (chopsticks pair, tea cup), flat palm support (tray), two-hand (pole, steering wheel), pistol grip (drill, toon gun), cradle (baby) | holding | every prop socket maps to one grip type | P0: power, precision, hook, spherical, two-hand; rest P1 |

---

## 6. World music moods

Sources legend: **CC0-T** = CC0 tracks (OpenGameArt CC0 filter; Free Music Archive artists such as HoliznaCC0;
Kenney jingles; Juhani Junkala chiptune on OpenGameArt); **CC0-S** = CC0 samples (VSCO 2 Community Edition
orchestral, VCSL world/orchestral/keys, Freesound CC0 filter for single instruments); **PROC** = procedural recipe
in Tone.js (MIT) or ZzFX/ZzFXM (MIT). Public-domain classical recordings (Musopen) are per-file **verify**. CC-BY
(Kevin MacLeod) and Pixabay Music (own licence, not CC0) are fallbacks only, outside the core kit (MASTER §3.4 #4).

| Mood | Instruments | Tempo / meter | Scale / harmony | Procedural recipe | Best source |
|---|---|---|---|---|---|
| Western | reverb guitar, harmonica, whistle, banjo | 70–110, 4/4 | minor pentatonic, i–VII–VI | twang pluck synth + spring reverb; whistle = sine with vibrato | PROC + CC0-S |
| Jazz swing | upright bass, brushed drums, muted trumpet, sax, piano | 120–180, swing 4/4 | ii–V–I, 7th chords | walking-bass generator over chord chart, swing 66% | CC0-S (VCSL piano/brass) + PROC |
| Noir | slow sax, piano, brushes | 60–80 | minor 9ths | sparse; long reverb | CC0-S |
| Chiptune | square, pulse, triangle, noise | 120–160 | major/minor arps | ZzFXM patterns; arpeggio chords | **CC0-T** (plentiful) + PROC |
| Synthwave | saw arp, analog bass, gated snare, pads | 90–120 | Aeolian, i–VI–III–VII | Tone.js PolySynth + 8th-note bass + big reverb on snare | PROC |
| Arabic maqam | oud, qanun, ney, darbuka, riq | 90–120 (maqsum rhythm 4/4), 10/8 sama'i | Hijaz, Rast, Bayati (quarter-tones: Rast/Bayati need pitch-bent samples; Hijaz is 12-TET safe) | darbuka D-T-T-D-T pattern; oud pluck = Karplus-Strong | PROC + CC0-S (Freesound oud/darbuka one-shots) |
| Japanese | koto, shakuhachi, shamisen, taiko | 60–90 | in-scale, yo-scale | Karplus-Strong koto; breathy noise + sine for shakuhachi; taiko = low membrane | PROC |
| Chinese | guzheng, erhu, dizi, gong, woodblock | 70–100 | major pentatonic (gong mode) | glissando = fast pentatonic run | PROC + CC0-S |
| Celtic | fiddle, tin whistle, bodhrán, harp | 110–140, 6/8 jig | Dorian, Mixolydian | jig 6/8 accent pattern | CC0-S + PROC |
| African drums | djembe, talking drum, shakers, kalimba | 100–130, polyrhythm 12/8 | pentatonic | 3-against-2 polyrhythm sequencer | CC0-S (Freesound) + PROC |
| Latin | congas, claves, guitar, trumpet, piano montuno | 90–110 (bossa), 180 (salsa) | major 7ths | son clave 3-2 pattern | PROC |
| Sea shanty | accordion, fiddle, stomp-clap, male choir | 100–130, 4/4 or 6/8 | major, simple I–IV–V | stomp-clap loop + drone accordion; choir vocal from TTS singing route (G42) | PROC |
| Orchestral epic | strings ostinato, brass, choir, taiko, cymbal swell | 120–150 battle, 70 wonder | minor, i–VI–III–VII | ostinato generator + brass stabs | CC0-S (VSCO 2 CE) + CC0-T |
| Medieval / fantasy | lute, recorder, hurdy-gurdy, tabor | 100–130 | Dorian | drone + modal melody | PROC + CC0-T |
| Bollywood / Dhallywood | dholak, tabla, strings section, harmonium, synth lead, chorus | 90–110 filmi; item-song 120 | Bhairavi-like minor, Kaharwa 8-beat | dholak "dha-ge-na-ti" pattern + string swells; parody stings (dramatic zoom "dhin-dhin") | PROC (no CC0 source found; build our own loops) |
| Baul | ektara drone, dotara, dubki, khamak, voice | 80–110, 6- or 8-beat folk | Bhairavi/Khamaj-like modes | ektara = plucked single string with pitch bend; dubki = small frame drum | PROC; record our own (no CC0 found) |
| Rabindra-style | esraj, harmonium, tabla soft, flute | 60–80 | Khamaj, Bhairavi; gentle | harmonium = reed-like synth (square + filter) | PROC (original melodies only; rule 21) |
| Bangla folk (bhatiyali, bhawaiya) | bansuri, dotara, sarinda, dhol | 60–90 bhatiyali (river, slow), 100 bhawaiya | pentatonic | slow flute over river drone | PROC |
| Hindustani court | sitar, sarangi, tabla, tanpura | 60–90 | Yaman, Darbari | tanpura drone generator (4-string cycle) | CC0-S (VCSL; verify sitar/tabla presence) + PROC |
| Lo-fi / vlog | Rhodes, vinyl crackle, boom-bap drums | 75–90 | maj7/min9 | swung boom-bap, low-pass | CC0-T (HoliznaCC0 has lo-fi) + PROC |
| Documentary | strings, marimba, piano | 70–100 | major/lydian | marimba ostinato | CC0-S |
| News | timpani, brass, ticking pulse | 120 | major | sting generator | PROC |

Rule: national and festival songs are never reproduced (rule 21); every Bangla mood is original melody in the mood.

---

## 7. Fonts and scripts beyond Bangla and Latin (G3, G4)

Add a `script` field to every text slot (`beng`, `latn`, `arab`, `aran` Nastaliq, `deva`, `hans`, `hant`, `jpan`,
`kore`, `cyrl`, `grek`, `runr`, `egyp`, `xsux`). All families below are OFL on Google Fonts unless marked.

| Script | Body / signs | Display / titles | Use | Note |
|---|---|---|---|---|
| Bangla (for reference) | Noto Sans/Serif Bengali, Hind Siliguri, Baloo Da 2 | Galada, Atma, Mina, Tiro Bangla | all | hand-painted placard style is our own (§8.6) |
| Arabic (Naskh) | Noto Naskh Arabic, Amiri, Cairo, Tajawal | Reem Kufi (Kufic), Lalezar, Aref Ruqaa (Ruqʿah), Rakkas | Islamic stories (calligraphy cards), Gulf diaspora signs, Abbasid | right-to-left; shaping via HarfBuzz; Quranic text only from verified sources and never as decoration on the floor or in comedy |
| Persian/Urdu (Nastaliq) | Noto Nastaliq Urdu, Gulzar | Gulzar | Mughal, Pakistan-era signs (`pak` era) | tall line height; set leading 2.2× |
| Devanagari | Noto Sans Devanagari, Hind, Tiro Devanagari Hindi | Rozha One, Yatra One, Kalam (handwritten), Teko | India settings, Bollywood parody, ancient India | — |
| Chinese (Simplified/Traditional) | Noto Sans SC/TC, Noto Serif SC/TC | Ma Shan Zheng, Zhi Mang Xing, Long Cang, ZCOOL XiaoWei | ancient China, Chinatown, cyberpunk signs | files 10–20 MB: subset glyphs per render |
| Japanese | Noto Sans/Serif JP | Yuji Syuku, Yuji Boku, Dela Gothic One, Reggae One, Kosugi Maru *(Apache)* | feudal Japan, anime parody, cyberpunk | subset |
| Korean | Noto Sans KR | Black Han Sans, Do Hyeon, Jua | K-drama parody | subset |
| Cyrillic | PT Sans, PT Serif, Oswald | Ruslan Display, Russo One, Press Start 2P (has Cyrillic) | Soviet-space parody, Russia settings | — |
| Greek | GFS Didot, Noto Serif (Greek) | GFS Didot | classical Greece, science symbols | — |
| Runes | Noto Sans Runic | — | Viking stones | decorative only |
| Egyptian hieroglyphs | Noto Sans Egyptian Hieroglyphs | — | tomb walls, cartouches | decorative only |
| Cuneiform | Noto Sans Cuneiform | — | tablets | decorative only |
| Thai, Hebrew, Tamil (P2) | Noto Sans Thai, Frank Ruhl Libre, Noto Sans Tamil | Mitr, — , Catamaran | diaspora long tail | — |

Gibberish text (cyberpunk crowds, background signs) should use real fonts with **lorem-style real words** reviewed per
script, never random glyph strings (random Arabic or CJK strings can spell offensive words).

---

## 8. Bangla content gaps (AUDIT-1-bangla §3b, §5.5)

### 8.1 Mongol Shobhajatra puppets (C10) · P1, P0 in April

| Part | Content |
|---|---|
| Puppet heads (giant, 2–4 m) | owl (pecha, big round eyes, folk pattern), tiger (Bengal, stylised stripes), horse (Bankura terracotta-like long neck), elephant, fish pair, bird (doel/magpie-robin), sun face, mask-faced king and queen, demon-of-evil (symbolic) |
| Construction | bamboo frame ribs visible from behind, paper-mâché surface, painted folk patterns (dots, leaf, zigzag, flower) in red, yellow, white, black, blue; carried on 2–4 bamboo poles (`carry` sockets) |
| Held masks and props | hand-held face masks on sticks (tiger, owl, sun, king), paper fish and birds on sticks, small paper dolls (Tepa putul-like), drums (dhol), flutes, placards with folk motifs (no text or Boishakh greeting) |
| Costumes | white sari with red border, red-white panjabi, flower crowns, painted cheeks (alpana dots, "১৪৩x" year slot) |
| Motion | crowd procession (S2 column formation), puppet bob and sway (spring), head turn, owl blink |
| Sound | dhol, dhak, flute, crowd joy, "Esho he Boishakh" mood only (original music, rule 21) |
| Note | Inscribed by UNESCO in 2016 as "Mangal Shobhajatra on Pahela Baishakh"; Bangladesh's interim government renamed the procession "Anondo Shobhajatra" in 2025 (one press report; verify). Keep the on-screen name a text-slot parameter, not baked into art. Depict joyfully, never mocked |

### 8.2 Paint and brush (C2) · P1

Parts: flat brush, round brush, calligraphy reed, paint pot (tin, clay), palette, paint roller, spray can, alpana
rice-paste bowl and cloth wick, wall-painting ladder. States: `clean`, `dipped` (colour parameter), `dripping`,
`painting` (drives `write-on` text and stroke reveal, AUDIT-1-bangla G5), `spilled`. Grip: precision. Uses: alpana
on the road (Boishakh, Ekushe), placards (1952), rickshaw art, banner, Holi (P2), wall graffiti.

### 8.3 Beehive and honey cutting (C8, C11) · P2

Parts: Apis dorsata giant comb hanging from a branch (half-moon shape, curtain of bees surface texture), box
hive (apiculture), comb slab (hexagon pattern, golden), honey pot, smoke torch (golpata bundle), dao, net veil
(mouwal), bee swarm (boids). States: `intact`, `smoked` (bees thin out), `cut` (slab separates along a line),
`dripping` (honey strand particle), `eaten`. Motions: smoke wave, slice and lower into pot, flee from swarm.

### 8.4 Jhar-phuk (C9) · P1, `sensitive`

Parts and acts: ojha costume (patched robe, rudraksha/bead strings, amulets, matted hair, red tilak optional by
identity rule 8), broom (jharu) and a neem/leaf bundle, mustard seeds in a fire pot, smoke bowl, tabij, holy-water
bowl (generic). Acts: `blow` (puffed cheeks, breath particle toward target, P1 in 07), hand sweep head-to-toe over a
seated person (generator aimed at a target), mutter (lip-sync on gibberish chant, low voice), seed toss into fire
(spark burst). Tone: folklore or horror only; never mocking a real faith; no named real practice.

### 8.5 Convocation hall (C6, C7) · P1

Places: auditorium shell (stage, lectern, banner slot, chair rows, aisle, balcony), open convocation ground with
tent (shamiana) and screens, campus gate. Costume: black gown with coloured hood (faculty colour parameter),
mortarboard with tassel (detachable prop; states `worn`, `thrown`, `in air`, `caught`), stole. Props: certificate
scroll with ribbon, rolled degree tube, flower bouquet, photo frame. Acts: walk across the stage, handshake and
take the scroll, tassel move, cap-throw (crowd), parent clap and cry. Sound: applause, name announcement, original
anthem-like music (rule 21).

### 8.6 Hand-painted placard lettering (C1) · P1, P0 in February

There is still no free single-stroke or brush Bangla display font that reads as hand-painted (MASTER 7.3 #17
stands; Galada is script-like but neat). Build our own:

| Item | Content |
|---|---|
| Glyph set | ~50 independent letters, vowel signs, ~120 most-used conjuncts (enough for slogans: রাষ্ট্রভাষা, বাংলা, চাই, শহীদ, স্বাধীনতা, জয় বাংলা), digits ০–৯ |
| Styles | brush on paper (placard, 1952), flat-brush sign-painter (shop signs), rickshaw-art outline with shadow and flowers, chalk, poster stencil |
| Data | each glyph as ordered stroke paths (SVG), so `write-on` can reveal stroke by stroke in sync with a hand |
| Texture | uneven ink, drips, paper fibre, bleed |
| Shaping | text is shaped by HarfBuzz with a reference OFL font (Noto Sans Bengali) and the shaped clusters are mapped to our glyph art |
| Placard parts | cardboard rectangle, white cloth banner on two bamboo poles, paper on a stick, black-flag band |

### 8.7 The role table (AUDIT-1-bangla §5.5) · P0

Role → archetype + costume + signature prop + signature motion. The director can ask for a role by its Bangla name.

| Role (Bangla) | Archetype base | Costume | Signature prop | Motion | Pri |
|---|---|---|---|---|---|
| Judge (bicharok) | strict father / elder | black gown, white bands, glasses | gavel, file | gavel bang | P1 |
| Lawyer (ukil) | urban man/woman | black coat, white bands, gown | file bundle | objection rise | P1 |
| Peon (piyon) | lazy employee | faded shirt, pant, sandals | tray with tea, files | whisper "cha-pani" | P0 |
| Invigilator | teacher | panjabi or sari, glasses | answer-sheet bundle, bell | stern walk between rows | P0 |
| Ojha / fakir | elder | §8.4 | broom, fire pot | jhar-phuk | P1 |
| OC (police officer in charge) | police | khaki uniform with cap, belly variant | baton, register | boot on desk | P1 |
| Constable | police | khaki, lathi | lathi, whistle | yawn on duty | P1 |
| Porter (kuli) | poor man | red shirt with brass badge, gamcha on head | trunk on head | carry on head | P1 |
| Dhaki | vendor | dhoti, vest | dhak with feathers | drum dance | P1 (Puja) |
| Nurse | §4 | white sari-uniform or scrubs | chart | check pulse | P0 |
| Hawker (pheriwala) | vendor | lungi, vest, gamcha | basket or tray, call | singing call | P0 |
| Boatman (majhi) | farmer | lungi, genji, gamcha head-tie | oar, pole | row | P0 |
| Muezzin | imam | panjabi, tupi | — (azan rule 5, distant) | hand-to-ear, shown wide | P1 |
| Purohit | elder | dhoti, uttariya, paita | bell, lamp | aarti (WS, rule 2) | P1 |
| Union chairman / matbor | politician (fictional) | panjabi, Mujib-coat-like waistcoat generic, shawl | — | chest-out walk | P0 |
| Kazi | imam | panjabi, tupi, beard | register | write and recite | P1 |
| Ghotok (matchmaker) | sidekick | panjabi, umbrella, bag | photo album | sly whisper | P1 |
| Hawaldar / darwan (guard) | police-lite | uniform, cap | stick, register | salute and block | P1 |
| Rickshaw-puller, CNG driver, bus helper | exists / poor man | helper: towel on shoulder | ticket notes | hang from door shouting routes | P0 |
| Tea-stall mama | shopkeeper | exists | kettle | pour from height | P0 |
| Sweeper, mehtar | poor man | — | broom | sweep | P2 |
| Garments supervisor | boss-lite | shirt, ID card | clipboard | shout | P1 |
| Marriage band (bend party) | musicians | red jacket with braid, cap | trumpet, drum | march-play | P1 |

### 8.8 Clothes as objects (G14) · P1

A `cloth` prop family that **reuses costume art** so every garment can also exist off the body.

| State | Geometry | Uses |
|---|---|---|
| `on_hanger` | garment front view + wire/wooden hanger; sway spring | Eid panjabi in a shop (S12), almirah door open |
| `folded` | rectangle stack with top-panel print and collar hint; 1–5 stack | gift, suitcase, new clothes on bed |
| `laid_flat` | garment front view on a surface, arms out | ironing, choosing an outfit, bride's sari on bed |
| `draped_on_surface` | cloth over an edge (chair, grave, rope) with drape curve | shawl on a grave (S14), clothes on a line |
| `on_line` | pegged at two points, wind sway | rooftop laundry (P0 Bangla visual) |
| `in_bag` | partly out of a bag or suitcase | migrant return, gift |
| `floating` | ripple deform on water | sari floating (horror, S08) |
| `crumpled` | pile | messy room, after a fight |
| `wrapped_gift` | gift paper + ribbon | Eid, birthday |

Plus a `fit` parameter on worn costumes: `tight`, `normal`, `oversized` (sleeves over hands, hem on floor; S12).

---

## 9. What to build first

1. **Contracts (P0):** `era: timeless` tags on the ~40 shared parts; the 9-column era-pack schema with `violence`,
   `music`, `ambience`, `font`; a `script` field on text slots; the role table; the hand library (18 P0 shapes);
   grip types mapped to prop sockets.
2. **P0 content:** cricket kit (with umpire and HUD), the role table rows marked P0, YouTuber and delivery rider,
   cloth states `on_hanger`, `folded`, `on_line`.
3. **P1 by audience value:** Mughal (deep), Arabian Nights, medieval castle, prehistoric with dinosaurs, pirates,
   80s and 90s, cyberpunk "future Dhaka", space opera; nature documentary, science explainer, history-in-60s,
   cooking show; football, kabaddi, badminton, athletics, esports; Shobhajatra (before April), placard lettering
   (before February), convocation, jhar-phuk.
4. **P2:** the remaining world eras, boxing, news parody extras.
5. **Per pack cost estimate:** ~12 costume parts + ~10 place modules + ~12 signature props (the rest timeless) +
   grade + music recipe + font = about 35 new drawables × 4 styles per era. At the 08 Blender batch rate this is
   the same order as one Bangla region overlay.

---

## Sources

- Google Fonts repository (OFL and Apache folders): https://github.com/google/fonts (Apache folder checked for
  Smokum, Special Elite, Permanent Marker, Yellowtail, Fontdiner Swanky, Luckiest Guy, Kosugi Maru)
- Tilt Neon (OFL): https://fonts.google.com/specimen/Tilt+Neon/about
- Rubik Dirt and Rubik family (Fontsource): https://fontsource.org/fonts/rubik-dirt/about
- HoliznaCC0 on Free Music Archive (CC0 tracks): https://freemusicarchive.org/music/holiznacc0/
- HoliznaCC0 on OpenGameArt: https://opengameart.org/content/title-screens-beginnings-collection
- Versilian Community Sample Library (CC0): https://versilian-studios.com/vcsl/ and https://github.com/sgossner/VCSL
- VSCO 2 Community Edition (CC0): https://versilian-studios.com/vsco-community/
- Tone.js (MIT): https://tonejs.github.io · ZzFX (MIT): https://github.com/KilledByAPixel/ZzFX
- UNESCO, Mongol Shobhajatra on Pohela Boishakh (2016): https://ich.unesco.org/en/RL/mangal-shobhajatra-on-pahela-baishakh-01091 (listed as "Mangal Shobhajatra"); rename report: https://bdnews24.com/bangladesh/d71d1f172ae3

**Verify at download:** each font's licence file; Komiku and Musopen per-track licences; whether VCSL includes sitar and
tabla (not confirmed); Freesound items individually (licence varies per sound).
