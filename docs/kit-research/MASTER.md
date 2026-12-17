# MASTER kit map

This file merges research files 01 to 08 into one map that an engineering team can build from. It is research only:
nothing here is implemented. Where two files disagree, this file makes the call and marks it **Decision**. The long
per-item tables stay in the dimension files; this file points to them by file and section (for example "05 §10d").

Priority key, as in every file: **P0** needed for most Bangla reels · **P1** common · **P2** niche.

Art styles: **3D** Toon World · **Flat** Flat Cartoon · **Stick** Stickman · **Doodle** Notebook Doodle. Every kit item
must exist in all four (see §1.4 and 08 §5.4).

---

## 1. Kit architecture (overview)

### 1.1 The one idea

Today the engine picks from **fixed things** (6 backdrops, 29 piece kinds, one rig, 6 held items, 4 lights), so every
reel reuses the same picture. All eight files reach the same fix:

> Stop shipping finished things. Ship **parts, recipes, states and modifiers**, and let a seeded director assemble
> them per shot, while a **freshness engine** remembers what each page has already shown.

Each system below has the same four layers:

| Layer | What it is | Example |
|---|---|---|
| **Parts** | Small reusable drawables, authored once per art style (or procedural) | a tin-roof house module, a lungi, a Q4 tail, a `wheel` |
| **Recipes** | Data that says which parts go together and with what ranges | `village_homestead`, `mother` archetype, `royal_bengal_tiger`, `CNG` |
| **States / modifiers** | Cheap code that changes how a recipe looks | night, monsoon, ruined, festive; `open`, `broken`, `steaming` |
| **Sockets / contracts** | Named points that let systems plug into each other | `seat_driver`, `grip`, `hand.R`, `face` anchor, `screen` |

### 1.2 The systems

| # | System | Parts | Recipes | Modifiers and states | Source file |
|---|---|---|---|---|---|
| 1 | **Place** | ~420 parts in 12 families (sky, far, mid, ground, shells, openings, vegetation, furniture, dressing, lights, framers, crowds) | ~120 place recipes | time, weather, season, era, condition, crowd | 02 §6–7 |
| 2 | **Character** | one rig + ~150 parts per style in 10 slots + face kit | ~50 archetype presets | age, build, height, skin, pattern, expression, pose | 03 |
| 3 | **Creature** | 9 body plans, ~230 parts, 40 skins, face kit | ~250 creature recipes | size, proportion, skin, motion style | 04 |
| 4 | **Prop** | 25 base parts (`box`, `wheel`, `hull`, `screen`, `text slot`...) | 13 families × parameters (~520 props) | 14 states; 14 sockets; era ladder | 05 §10 |
| 5 | **Camera, POV and screens** | shot axes, 22 POVs from 14 overlay primitives, UI atoms | shot schema, 33 screen kits, 26 formats | validity rules, seeded jitter | 06 |
| 6 | **Motion and acting** | locomotion generator, ~60 action generators, interaction solver, emotions, lip-sync | beat recipe (`action + emotion + take`) | mood, intensity, age, costume | 07 §1–3 |
| 7 | **Effects** | ~50 P0 VFX + sound-word text kit | one recipe per style | triggered by contact frames, not by time | 07 §4 |
| 8 | **Lighting and grade** | light presets + genre grades | genre packs | era grade overlays (sepia, B&W, grain, VHS) | 07 §5, 01 §2, 02 §6.7 |
| 9 | **Sound** | ~150 SFX, beds, music loops, stings, synth recipes | beat sound = foley + bed + sting + music | sidechain mix defaults; `sensitive` tags | 07 §6 |
| 10 | **Freshness engine** | look signatures, page memory, variation axes | rotation rules | continuity canon overrides | 06 §7.4, 07 §7.2, 08 §4 |
| — | **Asset catalogue** (spine of all systems) | one `meta.json` per asset | filter → lexical → semantic → substitute | CI check that all four styles exist | 08 §5 |

### 1.3 How they combine into a shot (the one data flow)

The script is already a timed shot list (sections with Visual, Action, character lines, SFX and on-screen text). Each
beat flows through the systems in a fixed order. Global context is resolved once per reel; everything else per shot.

```
REEL CONTEXT (once per reel)
  script → format template (06 §6) + genre pack (07 §7.2.5)
         → era setting (§3.1) + region overlay + festival/season overlay (§3.2)
         → cast: archetypes → slot picks → distinctness solver (03 §5, §7.3)   [canon wins if series]
         → seed = hash(page, reel id)

PER BEAT / SHOT
  beat (Visual, Action, lines, SFX, text)
   ├─ beat role: hook | establish | dialogue | reaction | reveal | climax | button   (06 §7.2)
   ├─ PLACE    recipe ← era/region/festival filters → parts by seed → modifiers (time, weather, season, condition, crowd)
   ├─ PROPS    nouns in Visual/Action → catalogue search → family recipe + params + state → placed on sockets
   ├─ CREATURES plan recipe + skin variant (seeded by reel id, stable inside the reel)
   ├─ CAMERA   shot tuple {pov, size, angle, framing, lens, move, time, overlay, screen, text, transitionIn}
   │           ← beat-role preset ← validity rules (06 §7.3)
   ├─ MOTION   action generator + emotion blend + intensity + take? ; interaction solver binds sockets
   ├─ EFFECTS  fired by contact frames (hit → impact star + shake + SFX), plus weather/atmosphere
   ├─ LIGHT    preset (time × practicals × dramatic) + genre grade + era grade
   ├─ SOUND    foley by contact surface + ambience bed by place + sting by take + music by genre pack; lip-sync from TTS
   └─ FRESHNESS look signature → distance vs page memory → accept, or re-roll the cheapest axis (§4.5)
  → RENDER in the chosen art style (each part has a per-style recipe; a missing one falls back, never to nothing)
  → write the signature to page memory
```

Two contracts make this flow work and should be built before any content:

1. **The catalogue record** (08 §5.1). Era years and culture are hard filters, so "1971" cannot pick a CNG. Sockets
   link props to acts. `styles` says which art styles exist.
2. **The seed.** Every procedural choice reads from a seed stored in the scene JSON, so a reel re-renders identically
   and the freshness engine can compare looks.

### 1.4 Style rule

One source per asset (a Blender `.blend` + generator, or a code-drawn component) emits all four styles in one run
(08 §2.3): GLB for 3D, flat SVG views for Flat, Grease Pencil line art for Doodle, thicker line art for Stick. Effects,
takes and lights also have one recipe per style (07 §7.2.7). CI fails a P0 asset that lacks any style.

---

## 2. Master inventory

Counts are units the engine must build. "Parts" are drawables; "recipes" are data. P0 lists are written out; P1/P2
are counted and referenced.

### 2.1 Place system

| Item | P0 | P1 | P2 | Total | Notes |
|---|---|---|---|---|---|
| Place recipes | 36 | ~55 | ~30 | ~120 | one per row of 02 §1–5 |
| Art parts (families A–L) | ~120 | ~130 | ~170 | ~420 | 02 §7.3 |
| Modifier systems (code) | 5 (time, weather, season, condition, crowd) | era swap tables | — | ~30 value tables | 02 §6, §7.2 M |

**P0 place recipes (36).**

- Natural (4): `paddy_field`, `river`, `pond_ghat`, `bamboo_grove`.
- Built outdoor (11): `village_homestead` (bari + uthan, optional tube well), `village_path`, `haat_bazar`,
  `old_dhaka_lane`, `city_street`, `river_ghat`, `rooftop`, `school_exterior`, `mosque_exterior`, `bottola` (banyan
  spot), `graveyard`.
- Interiors (13): `bedroom_village`, `bedroom_urban`, `living_room`, `kitchen_village`, `kitchen_modern`, `classroom`,
  `exam_hall`, `office_cubicles`, `boss_cabin`, `hospital_ward`, `mudi_dokan`, `tea_stall`, `wedding_hall`.
- Vehicles as places (4): `bus_interior`, `rickshaw`, `cng`, `nouka`.
- Fantasy and abstract (4): `haunted_house`, `horror_night_village`, `abstract_void`, `notebook_page`.
- Filter, not a place: `memory_flashback` (grade + vignette on any place).

**Decision:** `exam_hall` and `graveyard` are P0 (01), not P1 (02): the first is a cheap `classroom` variant for a P0
occasion, the second serves the top-2 bhoot genre. `shmashan` stays P1. 01's `dhaka_flat_living` is 02's `living_room`.

**P0 parts (~120), by family (names from 02 §7.2 and §7.5):**

| Family | P0 parts |
|---|---|
| A Sky | 9 time gradients; sun; moon (full, half, crescent for Eid); stars; clouds (cumulus, monsoon dark, fog bank); bird flock; kites |
| B Far strips | village treeline, flat field horizon, river far bank, Dhaka skyline, Old Dhaka skyline |
| C Mid / building modules | tin chouchala house, mud-thatch house, cowshed, haystack; apartment facade kit (ground shop, upper floor with grille, balcony, signboard slot); Old Dhaka narrow facade; shop-shutter row; stall module (tarp colours); tea stall; mosque module; school block; hospital block |
| D Ground | uthan, mud with ruts, grass, paddy rows (green, golden, harvested, flooded), water (still, river, flood overlay), asphalt with markings, brick road, red cement floor, tile, clay floor, mosaic/terrazzo |
| E Shells and materials | box room, room with side window, corridor, hall; vehicle shells (bus, rickshaw, CNG, boat); walls (mud, bamboo mat, tin, bare brick, plaster ×6 colours, tile, peeling overlay, soot overlay); ceilings (tin with beams, concrete with fan) |
| F Openings | wooden door, steel door, shutter, iron-grille window, glass window, curtain, mosquito net, veranda opening, vehicle window |
| G Vegetation (×3 sizes, seeded scatter) | coconut, betel nut, banana, mango, jackfruit, banyan, bamboo clump, kadam, krishnachura, bushes, grass tufts, shapla/water lily, water hyacinth, potted flowers |
| J Lights | sun, moon, fluorescent tube, bare bulb, kupi, hurricane lamp, candle, phone torch, TV glow, street lamp, fairy lights, chula fire |
| K Foreground framers | leaf frame, grass frame, bamboo frame, window frame, door frame, railing, rickshaw hood, crowd-heads strip, bars |
| L Crowd strips | bazaar crowd, prayer rows from behind, wedding guests, students, passengers, queue |
| H/I Furniture and dressing | owned by the prop system (§2.4); places reference them by family |

**P0 modifier values.**

| Modifier | P0 values | P1 / P2 |
|---|---|---|
| Time | dawn, morning, golden hour, dusk, evening, moonlit night, deep night (horror) | pre-dawn, noon (P1) |
| Weather | clear, overcast, drizzle, monsoon downpour with wet ground and puddles, storm with lightning, fog, wind, dust, rain-on-glass | cyclone debris, kalboishakhi, heat haze, hail (P1); snow (P2) |
| Season | borsha (monsoon), sheet (winter) | grishmo, sharat, hemonto, boshonto (P1) |
| Condition | new, lived-in, messy, worn, abandoned/ruined, flooded, festive (via overlay §3.2) | burning, after-fire, election, protest, disaster aftermath (P1) |
| Crowd | empty, few, busy, packed | — |

**Decision:** dawn is P0 (02), not P1 (07): Fajr, fog and sunrise need it. Noon is P1 (02), not P0 (07): morning
covers ordinary day.

### 2.2 Character system

| Item | P0 | P1 | P2 | Notes |
|---|---|---|---|---|
| Drawn parts per style | ~150 (Stick/Doodle ~100) | ~120 | ~80 | 03 §7.4 |
| Costume garments | ~30 | ~35 (era, wedding, professions, fantasy) | ~20 (indigenous, world) | 03 §4 |
| Archetype presets | 33 | ~15 | ~5 | 03 §5.2 + 01 cast |
| Expressions | 19 | 6 | 2 | merged 03 §3.1 and 07 §2.1 |
| Visemes | 7 (X, A–F) | 2 (G, H) | — | 03 §3.2, 07 §2.5 |
| Rig features | skeleton, 5 hands, face layers, 3 turn views, skirt-mode legs, 6 poses, attach points | back view, drape spring chains, IK snap to seats, chibi switch | sign-language hands | 03 §6 |

**P0 parts written out (per style):**

- Bodies: man, woman, child bases; age as a continuous parameter with 6 P0 presets (child, teen, young adult,
  adult, middle-aged, elder; baby and toddler P1); builds thin, average, heavy; heights short, medium, tall; posture
  upright, slouch, stoop, chest-out, cower.
- Skin ramp: 6 P0 tones (light, light-medium, medium, medium-brown, brown, dark brown); default draw centred on
  medium tones.
- Face: 4 face shapes (round, oval, square, long); 5 eyes (almond, round, narrow, big-sparkly, beady); 6 brows; 5 noses;
  4 rest mouths; 7 facial hair (clean, stubble, moustache thin/thick, short beard, long beard no moustache, white
  beard); 5 glasses (round, square, thick rim, sunglasses, half-moon); overlays wrinkles, blush, tear, sweat; marks
  kajal, lipstick, teep, sindoor.
- Hair (front and back layers): men 8 (side-part, crew, spiky, slick-back, curly, bald, receding, long wavy); women
  6 (beni, khopa, loose long, ponytail, two plaits with ribbons, short bob); children 3 (bowl, pigtails, messy);
  elders 4 (thin white, bald with white sides, grey bun, white beard + cap); colours black, grey, white, henna.
- Headwear: hijab, achol-over-head, orna-over-head, tupi, gamcha-on-head, baseball cap, police cap, crown.
- Tops (12): shirt, T-shirt, panjabi short, panjabi long, fatua, kameez, blouse, genji, school shirt, coat/blazer,
  white coat, uniform shirt.
- Bottoms (8): trousers, jeans, pajama, lungi down, lungi tied-up, salwar, school skirt, shorts.
- Full-body (6): sari nivi, sari tucked-at-waist, sari aatpoure (plus achol-over-head as a state), burqa, king/queen
  robe, gown.
- Drapes (4): orna V, orna one-shoulder, gamcha on shoulder, shawl.
- Footwear (4): barefoot, rubber sandal, shoes, boots. Accessories (7): watch, bangles, shankha-pola, chain, ID
  lanyard, tie, bag.
- Patterns (procedural, 6): solid, check, stripe, floral, jamdani motif, kantha.
- Hands (5): open, fist, point, grip, relaxed (plus palm-out and namaskar/salaam at P1).

**P0 costume set (named outfits), merging 01 §3.3 and 03 §4.2:** `lungi_genji_gamcha`, `panjabi_pajama` (+ tupi),
`shirt_pant` (+ tie, belly variant), `sari_cotton` (achol states), `sari_white_elder`, `shalwar_kameez_orna`,
`burqa`, `hijab_long_kameez`, `school_uniform`, `jeans_tshirt_hoodie`, `rickshawala`, `farmer` (lungi, genji, gamcha,
mathal hat), `vendor`, `garments_worker`, `maid_bua`, `tea_stall_owner`, `office_wear`, `boss_suit`, `imam_hujur`,
`police_generic` (colour is a parameter), `doctor_coat`, `bride_red_benarasi`, `groom_sherwani_pagri`, `holud_yellow`,
`king`, `queen`, `prince`, `princess`, ghost costumes on the human rig (`petni_white_sari`, `shakchunni`).

**Decision:** police and doctor are P0 (03), not P1 (01): both are P0 archetypes. Bride, groom and holud are P0
(01, 05), not P1 (03): weddings are a P0 occasion. Muktijoddha is P1, P0 in March and December.

**P0 archetypes (33):** hero, heroine, urban villain, village moneylender (mohajon), sidekick, mother, strict father,
grandmother (dadi/nani), grandfather, naughty kid, good student, teacher, boss, lazy employee, politician (fictional),
police, thief, doctor, vendor, rich man, poor man, influencer, mother-in-law, daughter-in-law (bou), rickshaw-puller,
farmer, shopkeeper (covers the tea-stall mama), imam/hujur, maid (bua), garments worker, king, queen, prince/princess.
The 01 cast roles "jamai" and "bhabi" are presets of hero and heroine with costume and context.

**Decision:** hujur is P0 (01's household cast and 03's own costume table), not P1 (03 §5.2).

**P0 expressions (19):** neutral, happy, laugh, sad, crying, angry, afraid, surprised, disgusted, contempt/smug,
embarrassed, shy (lojja), suspicious, confused, thinking, bored, sleepy, love-struck, nervous. P1: relief, proud,
guilty, jealous, determined, pain, furious, KO. **Decision:** 07's 24-emotion list is the director's enum; 03's
brows/eyes/mouth matrix is how each is drawn; blends (two emotions + intensity, 07 §2.1) are P0.

**P0 rig needs:** 2D 16-bone skeleton and 3D Mixamo-compatible humanoid with **one canonical joint naming** (see §7
gap 3); texture-swapped 2D faces on the 3D head (03 recommends it; 07 allows it; **Decision:** adopt it, so face art
is shared with Flat); skirt-mode legs for sari, lungi and burqa (03 calls this the #1 failure in generic rigs);
turn views front, ¾, side; poses stand, walk, sit-chair, sit-floor, squat, lie; attach points hand.L/R, head, back,
hip, chest.

### 2.3 Creature system

| Item | P0 | P1 | P2 | Notes |
|---|---|---|---|---|
| Body plans | 6: BP (exists as the human rig), Q4, BW, FS, FL, IN + object-face kit | TN, MH, VH composites | — | 04 §4 |
| Parts | ~110 | ~80 | ~40 | 04 §5.2 (~230) |
| Skins | ~20 | ~15 | ~5 | 40 in all |
| Motion clips | BP 34, Q4 8, BW 9, FS 7, FL 5, IN 4 | ~35 more | — | 04 §4 motion table; Q4, FS and FL mostly procedural |
| Named recipes | ~48 | ~130 | ~70 | ~250 day-one recipes |

**P0 creatures (45 named + 3 generic kits), merging 01 §5.1 and 04 §1–3:**

- Farm and home (16): cow, ox/bullock, goat, hen/rooster, chick, duck, pigeon, cat, dog (deshi), rabbit, mouse/rat,
  parrot/myna, elephant, tiktiki (gecko, comic omen), frog, tortoise.
- Wildlife (20): royal Bengal tiger, spotted deer, rhesus monkey, crocodile, jackal/fox, lion, cobra/snake, hilsa,
  rui, koi, doel, crow, owl, heron/egret (bok), kite (chil), and one swarm-capable insect pack of mosquito, fly, ant,
  bee, cockroach.
- Folklore (9): generic bhoot, petni, shakchunni, skondhokata, mechho bhoot, nishi (shadow + voice), jinn, genie,
  rakkhosh.
- Generic kits (3 recipes that cover many beings): anthropomorphic animal (BP + animal head + feet/tail), living
  object (any prop + face kit + noodle limbs), abstract character (virus/germ, emotion blobs, coin/taka, heart, tooth).

**Decision:** 01 lists `gechho_bhoot` as P0; 04 lists it as P2. It is **P1**, built as a petni/bhoot recipe with bark
skin on a tree socket. Mamdo bhoot and brahmadaitya stay P1 (04). Shark, whale, octopus and penguin stay P1 (04 marks
them P0 "for kids", but 01 ranks kids' and fable genres P1). Pig stays P2 for cultural sensitivity (04).

**P0 parts:** heads (cow, goat, dog, big cat, jackal, horse, elephant, mouse, rabbit, monkey, lion, deer, croc snout,
frog, bear); bird heads/beaks (crow, hen, duck, pigeon, parrot, owl, songbird); ears ×7; horns ×8; tails ×11; wings
×7; feet ×10 (incl. backward human feet for petni); fins ×6; eyes ×10; mouths incl. visemes on beak and muzzle;
extras (mane, hump, trunk, hood, shell, comb/wattle, crest, whiskers, beard, dewlap, antennae, pincers); folklore hair
(long-over-face, wild white, smoke); ghost bodies (sheet, teardrop, smoke column, ragged sari, wisp, orb); skins
(solid, belly two-tone, stripes, spots, patches, scales, feathers, fur, shell, translucent, smoke, glow). Full table
in 04 §5.2.

### 2.4 Prop system

| Item | P0 | P1 | P2 | Notes |
|---|---|---|---|---|
| Props (catalogue entries) | ~150 | ~230 | ~150 | 05 §10d (~520) |
| Base parts | 25 | — | — | 05 §10a, all needed at P0 |
| Family recipes | 13 | — | — | container, seat, surface, cabinet, device, light, long tool, paper, wheeled vehicle, boat, flyer, plant, food |
| State primitives | 14 | — | — | open/closed, on/off, full/half/empty, steaming/smoking/burning, broken, spilled, eaten, wet/dirty/old, moving, crashed, text-changed, glowing, season, wrapped |
| Socket types | 14 | — | — | grip, grip2, head, hip, shoulder, back, wear-*, seat-n, lie, stand-on/hang, handle, screen, spout/mouth, hide |
| Vehicle ride spots | driver, front, back, side, roof, hang, cargo | — | — | 05 §7 |

**P0 props written out (05 §10d plus the merges below):**

- Furniture (21): chouki, khat, modern bed, sofa set, steel almirah, showcase, plastic chair, mora, wooden chair,
  dining table, reading table, shelf, ceiling fan, hand fan, jainamaz, pati/madur, door, grille window, wall clock,
  calendar, photo frame.
- Kitchen (17): clay chula, gas stove, pressure cooker, hari, patil, korai, khunti/ladle, bothi, kolshi, tube well,
  plate, bowl, glass, tea cup + saucer, basket/kula, broom, fridge.
- Bath (2): bucket + mug, gamchha.
- Electronics and light (11): radio, flat TV, laptop, keypad phone (Nokia-style), smartphone, hanging bulb, tube light,
  kupi, hurricane lantern, candle, torch.
- Food recipes (21, on ~8 containers): rice, dal, curry, fish curry, hilsa, biryani (+ deg), egg, ruti/porota, fuchka,
  chotpoti, jhalmuri, singara, samosa, fritters, iftar spread, jilapi, mishti (+ box), fruit set (mango, jackfruit,
  banana, coconut), tea, bottle (soft drink/water), birthday cake.
- School, office, money (11 + 5 merged): book/khata, exam paper, report card, blackboard, bench, school bag,
  pen/pencil, file stack, office desk, taka notes, wallet; **plus** cane, cheat slip, admit card, salami envelope,
  medicine strip.
- Trades (21): plough, sickle, hoe, paddy bundle, fishing net, fishing rod, oar/pole, vendor cart, head basket, balance
  scale, shop counter + jars, stethoscope, syringe, thermometer, lathi, handcuffs, walkie-talkie, tasbih + Quran stand
  (rehal), cricket set, football, kite + latai.
- Story (3): tabij, crown, throne.
- Vehicles (11): rickshaw with ride spots, CNG, bicycle, motorbike, car, bus, bullock cart, train (+ track, platform),
  dingi/nouka, launch, aeroplane.
- Signs and documents (6): shop signboard, banner, newspaper, letter + envelope, phone UI, TV news.
- Nature (12): mango, coconut, bamboo, banyan, banana trees; shapla, rose, marigold garland, kash; paddy clump; rocks;
  haystack.
- Misc (9): umbrella, suitcase, shopping bag, gift box, spectacles, walking stick, wedding stage + holud items,
  **slipper (jhata/chappal)**, **paper boat**.

**Decisions:** the slipper is P0 (01 and 07 both treat the thrown slipper as a signature comic beat; 05 does not list
it). Cane is P0 (01) not P1 (05): it is the teacher archetype's signature prop. Cheat slip, admit card, salami
envelope and paper boat are P0 because each is one `paper` recipe plus a text slot. Medicine strip is P0 (01) not P1
(05) because the tear-jerker is a P0 genre. The Wi-Fi router is P1 (05 says P2; 01 uses it in the family-comedy
signature kit).

### 2.5 Camera, POV, screens and formats

| Axis | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Shot size | 7: EWS, WS, FS, MS, MCU, CU, INS | 2: MWS, ECU | MACRO | 06 §1.1 |
| Angle | 5: EYE, LOW, HIGH, SIDE, DUTCH | 4: TOP, WORM, BACK34, AERIAL | — | 06 §1.2 |
| Framing | 6: SINGLE, TWO, GROUP, OTS, HANDS, FGFRAME | 4: THREE, DIRTY, DEPTH, EMPTY | MIRROR, SILH | 06 §1.3 |
| Lens | NORMAL, WIDE | TELE, FISHEYE | — | 06 §7.1 |
| Move | 15: STATIC, PUSH, PULL, PAN, TILT, TRUCK, FOLLOW, HANDHELD, SHAKE, WHIP, CRASHZOOM, CREEP, PUNCH, SLOMO, FREEZE | 11: PED, CRANE, ORBIT, LEAD, ZOOMOUT, RACK, VERTIGO, RAMP, FAST, REWIND, BEATBOUNCE | ROLL | 06 §3.1 |
| Transition | 8: CUT, SMASH, JCUT, LCUT, JUMP, FADE, WHIPT, FLASH | 9: MATCH, DISSOLVE, ZOOMT, WIPE, IRIS, GLITCH, PAGE, OBJWIPE, SCRATCH | SPIN, INK, MASK | 06 §3.2 |
| POV | 8: THIRD, FP, PHONE, VLOG, CCTV, FOUND, WEBCAM, MEMORY | 10: FOLLOW, GOD, DASH, DRONE, ANIMAL, BINO, KEYHOLE, VIEWFINDER, DREAM, OBJECT | GOPRO, SCOPE, THRU, VISION | 06 §2 |
| POV primitives | all 14 (`handsRig`, vignette shapes, lensDistort, scanlines, grain, colorMap, timecode, recDot, batteryIcon, camLabel, hudFrame, frameRateDrop, shakeProfile, blink) | — | — | 06 §2 |
| Screen kits | 12: chat, call, video call, notification storm, social feed, comments, mobile payment, news broadcast, search results, exam result, calendar/clock, paper screens | 17 (06 §5.2) | radio dial, smartwatch, music player, ATM | 06 §5 |
| UI atoms | all (~25) incl. Bangla text shaping | — | — | 06 §5.1 |
| Format templates | 5: skit, story narration, chat story, POV meme, horror story time | 15: kids' song, motivational quote, explainer, listicle, history in 60 s, documentary, news parody, vox pop, vlog, quiz, expectation vs reality, day-in-the-life, multi-part series, split-screen then/now, countdown | 6: mockumentary, reaction, game-life, silent comedy, letter/diary, chhora musical | 06 §6, 01 §1.3 |
| Composition rules | all P0 (safe zones, subtitle line at 60–68% height, thirds, headroom, look room, 180° and 30° rules) | centre-punch, negative space, split-height | — | 06 §1.4 |

**Decisions:** DUTCH is P0 (01 needs it for bhoot; 06 already limits it to once per reel outside horror). FGFRAME is
P0 because 02 and 08 both name foreground framing as a top freshness lever. The kids' song format is P1 (06 says P0;
01 ranks kids' content P1). 01's "dialogue skit", "narrated golpo" and "text-message story" are 06's skit, narration
and chat story.

### 2.6 Motion and acting

| Library | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Locomotion | 1 parametric walk/run generator + 12 presets; sneak, jump, turn, sit/stand, ride, pedal/drive, fall | climb, crawl, swim, fly, dodge | — | 07 §1.3 |
| Action generators | ~60 (the 30 existing acts + ~30 new) | ~40 | ~15 | 07 §1.4–1.8 |
| Interaction solver | 1 solver + 8 templates (give/take, hug/kolakuli, handshake, slap/punch with reaction, feet-touch, door, seat/lie, grip any prop) | carry, piggyback, push/pull, high-five, dance together, feed | tie rakhi, apply holud, tickle | 07 §1.7–1.8 |
| Alive layers | 5: blink, breathing, saccades, weight shift, look-at | swallow | micro-flash | 07 §2.2 |
| Comic takes | 4: double take, slow burn, freeze-frame record scratch, deadpan to camera | 7 (spit take, jaw drop, eye pop, wild take, sweat-drop fault, dizzy, run-in-place) | white-out | 07 §2.3 |
| Lip-sync | Rhubarb phonetic for Bangla + amplitude fallback; mouth sets Stick 3, Doodle 5, Flat 7, 3D 7 | phoneme-timestamp mapping from TTS; G/H shapes; non-dialogue mouths | — | 07 §2.5, 03 §3.2 |
| Creature gaits | Q4, bird, float/ghost (BP reuses the human library) | fish/serpent wave, living-object "Luxo" hop, vehicle suspension | insect tripod, blob, giant | 07 §3 |

**P0 new actions by name** (beyond the 30 existing acts): walk styles (happy, sad, angry, sneaky, tired, elder
with stick, child skip, sari short steps, lungi tuck, head-load), run styles, jump, look back, sit/stand (chair,
floor, mora, bench, rickshaw), ride, pedal, row, eat rice with the right hand, drink tea, dua and folded hands, write,
type, selfie and thumb-scroll, happy dance, wedding dance, cricket bat/bowl/catch/appeal, vendor call/pour/weigh/push,
blackboard write and cane point, salam/adab, nomoskar, handshake, kolakuli, touching an elder's feet, argue,
stylised slap, slipper chase, faint, scratch head, yawn, stretch, nod, head-wobble, door open/close/knock/peek.

**Decision on mouth counts:** 03 says the minimal 2D set is 6 shapes (X, A, B, D, E, F); 07 says Flat gets all 9.
Flat and 3D get 7 at P0 (X, A–F, so C stays) and 9 at P1. Stick 3, Doodle 5 (07).

### 2.7 Effects

| Group | P0 (named) | P1 | P2 |
|---|---|---|---|
| Existing (keep) | bolt, beam, sparks, burst, smoke, steam, glow, shield, trail, lightning, fire, flash, runes, stars; 7 weathers; 9 emotes | — | — |
| Elemental | candle/lantern flame, splash | water pour, ripples, earth crack, flood rise | ice, mud splatter |
| Magic | transformation (flash + silhouette morph), poof appear/disappear | portal, levitation, genie smoke, curse | halo (careful) |
| Impact | impact star, speed lines, dust puff, slap hand-print, slipper trail, hit-stop | smear, brawl cloud, explosion, bump | — |
| Comic symbols | anger vein, steam ears, hearts, tears fountain, blush lines, speech/thought bubbles, sound-word text (Bangla + Latin) | gloom lines, dizzy, skull-leaving-body, taka eyes, rain cloud, rivalry lightning, ellipsis | — |
| Atmosphere | (rain, storm, fog exist) | dust motes, fireflies, petals, chimney/chula smoke, confetti/colour powder, fireworks/fanush | heat haze, flocks |
| Horror | shadow figure, light flicker, ghost transparency + trail, glowing eyes, jump scare | possession, creeping vignette, handprints/footsteps | stylised blood, upside-down crawl |
| Post | camera shake, vignette, sepia, B&W, film grain, zoom punch, split screen / PiP | VHS, chromatic aberration, dream blur, letterbox, pixelate | outline pulse |

That is about 50 P0 effects including the existing ones (07 §7.1). **Decision:** 01 wants every era grade (sepia,
B&W, VHS, grain, neon) at P0; 07 puts VHS and grain at P1. Sepia, B&W and grain are P0 (1952, 1971, memory);
VHS is P1 (nostalgia is a P1 genre); neon is P2.

### 2.8 Lighting and grade

| Group | P0 | P1 | P2 |
|---|---|---|---|
| Time presets | the 7 P0 times in §2.1, plus overcast/monsoon and load-shedding night | pre-dawn, noon, storm | — |
| Practicals | hurricane/kupi, candle, phone glow on face, TV flicker, tube light, torch cone | single swinging bulb, neon, sodium street lamp, chula/bonfire, fairy lights | headlights |
| Dramatic setups | under-lighting, silhouette, spotlight | rim, split, god rays, colour wash | red emergency |
| Genre grades | comedy, family drama, romance, horror, flashback, village nostalgia | thriller, fantasy, religious lesson, news | sci-fi |
| Genre packs | comedy, horror, romance, family drama, folk/rupkotha, moral lesson | thriller | — |

**Decision:** fairy lights ship at P0 as a dressing sprite (Eid and wedding need it, 02); the twinkle light behaviour
stays P1 (07).

### 2.9 Sound

| Group | P0 | P1 / P2 |
|---|---|---|
| SFX | ~150: foley body and household, tech, vehicles, nature, weather, cartoon impacts, horror, UI (07 §6.1) **plus** 01's list: slipper whoosh, laugh hit, sad trombone, fox howl, owl, nupur, ghost laugh, school bell, rain on tin, dhak, conch, ulu-dhwani, shehnai, crowd, traffic horn | magic/sci-fi (P1) |
| Ambience beds | 7: Dhaka street, village day, village evening, village night, rain on tin roof, bazaar, home interior | tea stall, classroom, office, river/ghat, train, azan (distant, licensed), temple/puja, wedding, hospital, forest (P1); palace, space (P2) |
| Music moods | 6: comedy, suspense, horror, sad, romance, happy | action, folk, festive, lo-fi, motivational, nasheed-style voice only (P1); epic (P2) |
| Stings | ~12: riser, impact, record scratch, "dun dun dunnn", sad trombone, slide whistle, boing/bonk/pop/ding, cricket chirp, heartbeat, serial triple-zoom whoosh | bleep, laugh track, victory/fail (P1) |
| Pipeline | procedural synth (ZzFX/jsfxr, Tone.js offline), creature voice filters (SoX/ffmpeg), mix defaults (-14 LUFS dialogue, -1 dBTP, music duck -12 dB) | — |

**Decision:** 07 §7.1 says "10 ambience beds" at P0, but its table marks 7 as P0. Build the 7 first and the tea-stall,
classroom and office beds next (they back P0 places).

### 2.10 Freshness engine

| Component | P0 | P1 |
|---|---|---|
| Seeds | per reel, per shot, stored in scene JSON | — |
| Variation axes | palette swap, material swap, decals/text slots, scale jitter, part swapping, scatter placement, light/time, camera and foreground framing, character dressing | wear/damage state, season and festival dressing, background compositing |
| Look signature + page memory | one merged signature (§4.5); K = 30 reels per page | offline perceptual-hash diversity audit |
| Rotation rules | hook, format, genre pack, opening shot, take/sting/grade windows | festival calendar auto-suggest |
| Continuity canon | recurring home, family and hero stored as canon | series bible (§7 gap 8) |

---

## 3. Cross-cutting rules

### 3.1 Era ladder: one setting swaps everything

The files use four different era vocabularies (01 §2 has ~19 eras; 02 §6.4 has 8; 05 tags 10; 08 stores years).
**Decision:** the catalogue stores **years** (`era.from`, `era.to`); the director uses this enum, which maps to year
ranges. A reel sets one era; the director then hard-filters every system by it.

| Era key | Years | Architecture (place mid strips) | Costume (characters) | Light source | Transport | Signature gadget (05 §6 ladder) | Grade / overlay | Title-card style | Pri |
|---|---|---|---|---|---|---|---|---|---|
| `folk_timeless` | none | thatch huts, palace, enchanted forest | dhoti, sari without blouse (modest), crown | prodip, fire | palki, horse, boat | gold coin, magic sticks | warm saturated | storybook frame | P0 (moral/folk tales) |
| `ancient` | to 1200 | terracotta viharas, brick temples | dhoti, uttariya, monk robes | oil lamp | country boat, palanquin | palm-leaf manuscript | terracotta | scroll | P2 |
| `sultanate_mughal` | 1200–1757 | domes, arches, forts, chhatris | jama, pagri, peshwaz | chandelier candles | palki, elephant, horse, bajra | hookah, mohur, quill | jewel, gold, maroon | miniature frame | P1 |
| `colonial` | 1757–1947 | zamindar bari, colonial bungalow, red brick | dhoti-panjabi + shawl, pith helmet, sari with blouse | kerosene lantern, gaslight | horse carriage, steam train, steamer | telegraph, gramophone, fountain pen | sepia, faded | sepia frame | P1 |
| `pak` | 1947–1970 | sparse streets, early rickshaws, Urdu/English signs | high-waist pant-shirt, Jinnah cap, sari + big bun | hurricane lamp, bare bulb | rickshaw, bicycle | radio, rotary phone | B&W + red accent (1952) | newsreel | P1 |
| `war71` | 1971 | burnt huts, bunkers, DU halls, refugee camps | lungi + gamcha fighters, faceless army olive | kupi, fire, night | boats, trucks, on foot | transistor radio | desaturated green-brown + grain | newsreel | P1 (P0 in Mar and Dec) |
| `nostalgia` | 1972–1999 (sub-tags 70s/80s/90s) | tin-shed, cinema hall, BTV studio | big collars, bell-bottoms, safari suit, cotton sari | 60 W bulb, load-shedding, hurricane | baby taxi, local bus, launch | B&W TV with antenna, cassette, landline | warm faded (VHS at P1) | VHS label | P1 |
| `y2k` | 2000–2009 | early apartments, cyber café | jeans + fatua, salwar kameez | tube light | CNG, bus | Nokia keypad, CRT PC | slightly green | — | P2 |
| `now` | 2010– | high-rise, metro, flyover, slums, concrete village | P0 costume set | LED, tube, neon | rickshaw, CNG, ride-share bike, metro | smartphone, mobile money | clean bright | — | P0 |
| `future` | 2040+ | green towers, sea walls, sky trains | smart wear, visors | LED strips, holograms | e-rickshaw, air taxi | hologram call, drone | cyan-white | glitch | P2 |

World eras (medieval Europe, feudal Japan, Wild West, Victorian, WWII, cyberpunk, post-apocalypse; 01 §2.2) are
**region × era packs**, all P2, using the same columns.

**Rules.**

1. An era pack is about 8 swaps (01 §2): backdrop strips, 2–3 building modules, 3 costumes (man, woman, authority),
   light-source prop, vehicle, gadget, grade, title card. Plus, from 07, an ambience bed and a music mood.
2. Era is a **hard filter** on catalogue years (08 §5.1). A prop with no era data is treated as `now` only.
3. Grade plus overlay is the cheapest era signal (01). Ship sepia, B&W and grain first.
4. `memory_flashback` is a filter on any place, not an era. Time-travel stories (01 combination #22) set two eras on
   two scenes and keep one character's identity across both.

### 3.2 Culture, region and festival overlays

A **region overlay** chooses which place recipes, palettes, costume variants, creatures and ambience beds the director
may pick. A **festival overlay** adds a decoration layer to any place plus costume, prop, effect and sound swaps
(01 §3.2, 02 §6.5, 08 §4.1). Both are data, not new places.

Region overlays (01 §3.1): **P0** `village_generic`, `dhaka_modern`; **P1** `old_dhaka`, `river_char`, `sundarbans`
(Bonbibi shrine respectful), `sylhet_tea`, `chittagong_coast`, `kolkata`, `diaspora_gulf`, `diaspora_london`;
**P2** `haor`, `north_bengal`, `hill_tracts_indigenous` (review-gated). Each names its place recipes, costume
variants, props, creatures and ambience bed, as in 01 §3.1.

| Festival / occasion overlay | Decoration layer | Costume swap | Props / food | Fx / sound | Pri |
|---|---|---|---|---|---|
| `eid_fitr` | fairy lights, crescent moon, mehndi | new panjabi, tupi, new sari/shalwar | shemai, salami envelopes, attar | moon reveal, original festive music | P0 |
| `eid_adha` | cattle haat, garlanded cow | lungi, apron | rope, cow | moo, haat noise; **no gore** | P0 |
| `ramadan` | iftar mat, mosque at dusk | tupi, hijab | iftar spread, dates, clock near azan | sehri drum, distant azan (licensed, respectful) | P0 |
| `boishakh` | alpana, masks, mela | red-white sari, panjabi, flower crown | panta-ilish, clay toys, halkhata | dhol, original song | P0 |
| `gaye_holud`, `wedding` | yellow stage, marigolds, banana-tree gate / red stage, shamiana | holud yellow / bride, groom | turmeric, mehndi, biryani deg, gate money | shehnai, crowd | P0 |
| `exam_season` | notice board, result board | uniforms | admit card, result screen | tension, cheer | P0 |
| `monsoon` | flooded lane, kadam, wet sheen | umbrella, plastic sheet | paper boat, khichuri | rain on tin, frogs, thunder | P0 |
| `winter_pitha` | fog, bonfire, date-sap pots | shawl, monkey cap | pitha, khejur rosh | fog, steam | P0 |
| `durga_puja`, other pujas | pandal, murti (display only), diyas | lal-paar sari, dhoti | dhunuchi, prasad | dhak, conch, ulu | P1 |
| `ekushe`, `victory_day`, `independence` | Shahid Minar with flowers / flags, Smriti Shoudho | white-black / green-red | wreaths, flags | solemn original music | P1 (P0 in season) |
| `falgun_valentine`, `cricket`, `hartal_loadshedding` | yellow flowers, book fair / jerseys, TV crowd / empty roads, candles | — | — | — | P1 |
| `shakrain`, `christmas`, `buddha_purnima` | kites, church star, fanush | — | — | — | P2 |

**Decision:** 08 puts festival dressing at P1; 01 puts six overlays at P0. The overlays marked P0 above ship at P0:
they are the cheapest seasonal freshness, and 01 ties them to what audiences search for each season.

### 3.3 Respect and safety rules (collected from all files)

Each rule must exist as **data** (a tag or constraint the director cannot break), not only as prompt text (04 §7,
07 §7.2.6).

| # | Rule | Applies to | Enforced as | Source |
|---|---|---|---|---|
| 1 | Never draw the Prophet, other prophets or the Sahaba; show light, a back view or a calligraphy card | characters, Islamic stories | `sacred_presence` effect replaces the character; director refuses the noun | 01, 02, 04 |
| 2 | Deities only as murti in a pandal or temple; never comic; no acts | props, places | murti is a display-only prop; `sensitive:true` | 01, 04 |
| 3 | Heaven and hell only as abstract motifs; no figures | places | recipe has no character slots | 02 |
| 4 | No comic or horror action inside a place of worship; no slapstick near prayer; sujood only wide or in silhouette | places, motion | `sensitive:true` on places and prayer acts; blocks comic takes, slapstick SFX, horror grade | 02, 07 |
| 5 | Azan: low in the mix, never cut mid-phrase for a joke, never under comedy or horror; licensed recordings only | sound | `sensitive:true` + licence check | 07 |
| 6 | Kaaba only at a respectful distance | places | camera minimum size EWS/WS | 01 |
| 7 | Bonbibi and Dakkhin Rai are living worship figures: folklore or documentary tone only; jinn stay story-generic | creatures | `sensitive:true` | 04 |
| 8 | Religious markers (sindoor, tilak, prayer mark, tupi, hijab) follow the character's stated identity; never random; never tied to villainy | characters | director picks only from script identity; villain archetypes exclude them as a signal | 03 |
| 9 | Skin tone never encodes good or bad; lighten or darken through lighting; grey-green only for ghosts | characters | contrast-pair solver may not use skin tone as a lever | 03 |
| 10 | Indigenous peoples: researched costume, never exotic or comic | characters | `review_gate:hilltracts` on assets | 01, 03 |
| 11 | 1971 and 1952: silhouettes, cutaways, smoke; no gore; the Pakistani army as faceless figures; national symbols accurate and never comic | places, characters, effects | `era:war71` disables comic takes and gore effects; symbol assets locked | 01, 02 |
| 12 | Satire uses fictional politicians only: no real faces, names or party symbols | characters | no real-person assets; text-slot filter | 01 |
| 13 | Real landmarks as generic look-alikes where identity could be misused | places | — | 02 |
| 14 | Brands generic: "chat app", "Taka Pay", "ride app"; never real logos, ringtones or jingles | screens, sound, decals | UI kit is unbranded; text-slot filter | 01, 06, 07 |
| 15 | Weapons chunky and bright, no realistic gun detail; comedy guns fire stars; 1971 fire off-screen | props, effects | weapon family has only toon params | 05 |
| 16 | No realistic blood or wounds; stylised ink drip or cut-away at most | effects | blood effect is P2 and stylised only | 07, 01 (Eid-ul-Adha) |
| 17 | Cigarettes not glamorised; ashtray and smoke for villains only | props | P2 prop, villain-only | 05 |
| 18 | Disabled characters in everyday roles, not only as objects of pity | characters | archetype pool | 03 |
| 19 | Pig is P2 for cultural sensitivity in Bangladesh | creatures | not in default pools | 04 |
| 20 | Payment screens show PIN dots only, never real numbers | screens | — | 06 |
| 21 | Festival and national songs: original music in the mood only, never the real song | sound | — | 01 |

### 3.4 Licence rules

Rules that apply to every source:

1. Every asset carries `{source, url, licence, attribution, commercial, browser_ok}` in `meta.json` (07 §6.5, 08 §5.1).
2. The renderer refuses `commercial:false` on paid reels. CI fails a CC-BY asset with no credit string.
3. **Browser rule** (08 intro): the live editor preview counts as redistributing files. Assets whose licence forbids
   redistributing raw files stay on the render server; the preview gets a proxy (thumbnail, flat placeholder or our
   own re-drawn version).
4. Avoid share-alike (CC BY-SA), GPL art and non-commercial sources in the core kit.
5. Recheck the licence at download time and record it per file (04 §6). Claims marked **verify** are open (§7).

| Source | Licence | Monetised reels? | Credit needed? | Files to browser? |
|---|---|---|---|---|
| Kenney (3D, 2D, audio) | CC0 | yes | no | yes |
| Quaternius (packs, UBC, UAL1/2, animals) | CC0 (free tiers; Patreon extras **verify**) | yes | no | yes |
| KayKit | CC0 | yes | no | yes |
| Poly Pizza | per model CC0 or CC BY | yes | CC BY: yes | yes |
| Sketchfab (CC0 filter) | CC0 per model | yes | no | yes |
| Poly Haven, ambientCG | CC0 | yes | no | yes |
| Smithsonian Open Access | CC0 | yes | no | yes |
| OpenGameArt | mixed per file | CC0/CC BY only | CC BY: yes | CC0/CC BY: yes |
| Openclipart | public domain / CC0 | yes | no | yes |
| Wikimedia / BHL, Thakurmar Jhuli 1907 illustrations | PD / per file | PD: yes | per file | PD: yes |
| Open Peeps, Open Doodles | CC0 | yes | no | yes |
| Humaaans | CC0 per official site (one OER page says CC BY-NC; **verify**); 03 and 08 disagree | yes if CC0 | no | yes |
| DiceBear | MIT code; per-style licences | per style | per style | per style |
| Fluent Emoji | MIT | yes | no (keep notice in repo) | yes |
| Noto Emoji | OFL-1.1 / Apache-2.0 | yes | no | yes |
| Twemoji | CC BY 4.0 | yes | yes | yes |
| OpenMoji | CC BY-SA 4.0; share-alike | avoid | yes | avoid |
| Iconify: Tabler, Phosphor, Fluent UI (MIT), Lucide (ISC), Material Symbols, Remix (Apache-2.0) | as listed | yes | no | yes |
| game-icons.net | CC BY 3.0 | yes | yes | yes |
| LPC generator | CC BY-SA / GPL | no (reference only) | — | no |
| Mixamo | Adobe terms: royalty-free in projects; no raw redistribution (video use not named: **verify**); bake into our own clips | yes (likely) | no | **no** |
| CMU mocap | free for all uses; not resold, even converted | yes | no (courtesy credit) | baked clips only (**verify**) |
| AMASS, HumanML3D, BABEL, Motion-X | non-commercial research; verb lists only | **no** | — | no |
| MakeHuman / MPFB2 | code GPL/AGPL; exported models CC0; some packs CC BY | yes | packs: per pack | CC0 output: yes |
| MB-Lab | AGPL data; renders not derived works | renders only | no | **no** |
| Human Generator | paid; listing says GPL (**verify**) | skip | — | — |
| VRoid / VRM | VRoid output usable by creator; per-model licence metadata | yes (own models) | per model | per model |
| Ready Player Me | service shut down 31 Jan 2026 | — | — | — |
| Synty | paid EULA; "video media" allowed | yes (if bought) | no | **no** |
| Spine | commercial; examples not reusable | no | — | no |
| DragonBones runtimes | MIT | yes | no | yes |
| Blender, Rigify | GPL tools; our output is ours | yes | no | yes (our output) |
| blender-mcp | MIT (tool) | n/a | n/a | n/a |
| gltf-transform, vtracer, rough.js, perfect-freehand, simplex-noise, culori, Tone.js, ZzFX/jsfxr, Rhubarb | MIT / ISC (chroma.js BSD) | yes | no | yes |
| potrace | GPL tool; outputs ours | yes | no | yes (outputs) |
| Noto Sans/Serif Bengali, Hind Siliguri, Anek Bangla, Tiro Bangla, Atma, Mina | OFL-1.1 | yes | no | yes |
| Baloo Da 2, Galada | OFL per Google Fonts (**verify** OFL.txt) | yes | no | yes |
| SolaimanLipi, Kalpurush, Li fonts | unclear freeware | **do not use** | — | — |
| Freesound | per file CC0 / CC BY / CC BY-NC | CC0, CC BY only | CC BY: yes | CC0/CC BY: yes |
| Sonniss GDC bundles | royalty-free; no redistribution; no AI training since 2024 (film use **verify**) | yes | no | **no** |
| Pixabay SFX / music | Pixabay Content Licence; prefer procedural music | SFX yes; music risky (Content ID claims) | no | **no** (no standalone redistribution) |
| Mixkit SFX | Mixkit licence (**verify**) | verify | — | verify |
| Free Music Archive, ccMixter, Incompetech | mostly CC BY | yes | yes | yes |
| BBC Sound Effects (RemArc) | personal/educational; listening only | **no** | — | no |
| YouTube Audio Library | YouTube-specific | avoid on Facebook | — | — |
| multilingual-e5-small / bge-m3 (search embeddings) | open weights (licence **verify**) | n/a (offline tool) | n/a | n/a |
| Self-recorded audio, own Blender generators | ours; only source for Bengal items | yes | no | yes |

---

## 4. Combinatorics

Raw numbers in the files run from 10⁶ to 10¹⁵ and do not matter. What matters is how many looks **a viewer can tell
apart on a phone in about 2 seconds** (place archetype, colour and light, hero object, framing, people: 08 §4.3), and
whether the picker avoids repeating them.

### 4.1 Realistic distinct-looking counts

| Thing | Raw (file) | Readable estimate (file) | Realistic at P0, this file's estimate | Why it is lower |
|---|---|---|---|---|
| Places | ~10⁹ outdoor (02 §7.3) | ~15,000 "new place" looks per family (08, tea-stall example); 300,000 across 30 families | **~50,000** (36 recipes × ~1,500) | coherence; era/region palette limits; similar lights merge |
| Characters | ~10¹⁵ (03 §7.1) | ~200,000 (03 §7.2) | **~20,000 per archetype pool, ~100,000 overall** | identity, era and region filters; face details merge at medium shot |
| Creatures | tens of millions (04 §5.3) | 2,500–10,000 (04) | **~1,200** (48 P0 recipes × ~25 skin and size variants) | a cow must read as a cow; folklore signatures are fixed |
| Props | ~520 × 200+ looks (05 §10e) | ~100,000 | **~30,000** (150 P0 × ~200) | only 1–3 hero props per shot are noticed |
| Shots | ~1.5 M third-person tuples (06 §7.5) | ~1,200 "felt" variants + 22 POV looks + 33 screens | **~600 felt variants at P0** (7 sizes, 5 angles, 6 framings, 15 moves, after validity) + 8 POVs + 12 screens | validity rules; lens is barely noticed |
| Performances | — | 500+ (07 §1.8) | **~1,000** (60 action generators × 19 emotions with blends, filtered) | |

**What one reel uses:** about 3–6 settings, 2–6 characters, 0–2 creatures, 10–25 hero props and 8–20 shots. A page
posting 3 reels a day uses about 5,500 settings a year (08). P0 counts cover that for years **only if** the picker
avoids repeats; random draws repeat a salient feature within days (08 §4.3).

### 4.2 Where sameness comes from

In order of weight (08 §4.4, 06 §7.4, 03 §7.2, 07 §7.2): **palette + light** (the same village at the same golden
hour), the **hook shot**, the **hero props and set**, **cast looks**, **format and genre pack** (rhythm and stings),
and the **camera tuple** (the same push-in on every reveal).

### 4.3 What the freshness engine needs

**Decision:** the files propose four memories (06: shot fingerprints for ~20 reels; 07: take/sting/grade for 5
reels; 08: look signatures for K = 30 reels with weights; 03: characters for 50 reels). Merge them into **one page
memory** of the last **30 reels**, holding one merged signature per shot:

```
signature = { format, genre_pack, era, region, festival,
              place_family, module_ids, layout_seed, palette_id, light_preset, season, weather,
              hero_props[], cast_looks[] (silhouette, palette, headwear, age band),
              shot: (pov, size, angle, framing, move, lens, placement),
              take, sting, grade, ambience_bed, music_mood }
```

**Rules (per page):**

| Rule | Window | Source |
|---|---|---|
| Distance score vs memory: palette + light 0.3, hero props 0.25, camera 0.2, layout seed 0.15, cast 0.1; reject below threshold | 30 reels | 08 §4.4 |
| Hook triple `(pov, size, move)` never repeats | last 10 reels | 06 §7.4.4 |
| No `(place_family, palette, light)` triple repeats | last 10 reels | 08 §5.5 target (< 5% near-duplicates) |
| Format differs from the previous 2 reels when the story allows | 2 reels | 06 §7.4.5 |
| Same take, sting, grade or light preset not reused | 5 reels | 07 §7.2.4 |
| A non-canon character look not reused | 30 reels (03 suggested 50; 30 keeps one memory) | 03 §7.2 |
| Within a reel: no shot fingerprint repeats (callbacks excepted); move budget max 2 per 30 s (except STATIC, CUT, CREEP); 30° rule | per reel | 06 §7.4 |
| Within a cast: pairwise different on 2 of 4 levers; hero vs villain on all 4 | per reel | 03 §7.3 |
| Seeded jitter on every shot (±5% framing, ±3° yaw, ease, speed) | always | 06 §7.4.6 |
| **Continuity overrides freshness**: canon homes, families and heroes keep their look; only dressing, light and camera vary | per series | 08 §4.4 |

**Re-roll order when a candidate fails:** change the cheapest axis that most raises distance: light preset → palette
→ foreground framer and camera tuple → dressing seed and decals → place module swap → place family. Never re-roll the
story's required nouns.

**Measuring it:** simulate N reels per page and report mean signature distance and the share of reels that share
palette + light + place with one of the last 10 (target < 5%, 08 §5.5). Optionally hash rendered frames offline to
measure diversity (never to generate).

---

## 5. Coverage of the top 20 genre × setting combinations

From 01 §4.2, combinations #1–#20. "Today" judges the README baseline: 6 backdrops, 29 piece kinds, 4 lights, one rig
with designed looks, 30 acts, AI-designed things from primitives (no skeleton), existing effects and weathers, title
cards and device screens.

| # | Combination (pri) | Systems needed | Key P0 items | Today | What is missing most |
|---|---|---|---|---|---|
| 1 | Family comedy × Dhaka flat (P0) | place, character, prop, camera, effects, sound | `living_room`, `kitchen_modern`, `rooftop`; mother in sari (skirt-mode), teen, slipper, ceiling fan, dining table + rice, load-shedding light, CRASHZOOM, slipper trail, laugh sting | partly | sari rig, slipper beat, load-shedding preset, reaction-shot grammar, comic sounds |
| 2 | Bhoot × village night (P0) | place, creature, light, effects, sound, camera | `bamboo_grove`, `pond_ghat`, `horror_night_village`; petni, mechho bhoot; hurricane lantern; deep-night + moonlit presets; fog; flicker; glowing eyes; DUTCH, POV_FOUND; fox howl, nupur | partly | ghost recipes on a rig, horror places, lantern, horror grade and sound |
| 3 | Moral tale × timeless village (P0) | place, character, prop, format | `village_homestead`, `bottola`, `haat_bazar`; farmer, mohajon, king; gold pot; narration format; moral end card | partly | farmer/merchant archetypes, banyan, storybook grade |
| 4 | Tear-jerker × village and city (P0) | place, character, prop, light, sound | `hospital_ward`, `village_homestead`; elder with stick, mother at chula, son in suit; car; rain; time-skip card; sad music | partly | hospital ward, elder gait, chula, sad music bed |
| 5 | School / exam × modern (P0) | place, character, prop, screen | `classroom`, `exam_hall`, `school_exterior`; uniforms, teacher with cane; cheat slip; exam-result screen; school bell | partly | uniforms, cane, exam paper props, result screen |
| 6 | Couple comedy × modern (P0) | place, character, screen, sound | `bedroom_urban`, `kitchen_modern`; chat screen, call screen; shopping bags; doorbell; sad trombone | partly | chat UI atoms, comic stings |
| 7 | Motivation × modern (P0) | place, light, camera, format | `rooftop`, Dhaka skyline FAR, study desk at night; dawn and dusk presets; silhouette; CREEP; big text | partly | rooftop, dawn preset, silhouette setup |
| 8 | Ramadan / Eid × home (P0 seasonal) | overlay, place, prop, light, sound | `eid_fitr`, `ramadan` overlays; iftar spread, salami envelopes; mosque exterior at dusk; fairy lights; crescent moon | no | everything except a room |
| 9 | Haunted zamindar bari × colonial (P1) | era, place, prop, creature, effects | `haunted_house` (ruined rajbari), colonial era pack; candle, gramophone; dhoti ghost; cobwebs | no | era packs, ruined condition, colonial props |
| 10 | Liberation War × 1971 village (P1, P0 in Mar/Dec) | era, place, character, prop, safety | `war71` pack; muktijoddha costume; transistor radio; flag; boat at night; desaturated grade + grain; silhouettes | no | era grade, 1971 costume, respect rules as data |
| 11 | Language Movement × 1952 (P1) | era, place, character, prop | `pak` pack; Shahid Minar (accurate); placards with Bangla text; B&W + red grade | no | era pack, Bangla text slots on placards |
| 12 | Thakurmar Jhuli fairy tale (P1) | place, character, creature | palace, enchanted forest; prince, princess; rakkhosh, pankhiraj, Bengoma birds; magic sticks | no (AI primitives only) | palace places, creature rigs, crowns |
| 13 | Detective × 1960s–70s Kolkata/Dhaka (P1) | era, region, place, prop, light | `kolkata` overlay; para lane; Ambassador car; detective costume; single-bulb light; ticking clock | no | era/region packs, noir light |
| 14 | Migrant worker × Gulf (P1) | region, place, screen | `diaspora_gulf`; labour camp, construction site, airport; video-call screen; suitcase | partly | Gulf places, airport, video-call kit |
| 15 | Animal fable × forest (P1) | creature, place | tiger, jackal, crocodile, crow on Q4/BW/FS rigs; jungle place; storybook frame | partly (unrigged animals) | creature skeletons and gaits, forest place |
| 16 | 70s–90s nostalgia (P1) | era, prop, screen, effects | `nostalgia` pack; B&W TV with antenna, cassette, landline; baby taxi; VHS grade | no | era ladder props, CRT screen kit, VHS |
| 17 | Sundarbans adventure (P1) | region, place, creature | mangrove, creek; mouwal with back mask; tiger; Bonbibi shrine (respectful); fog | no | mangrove place, tiger rig |
| 18 | Mughal / Nawabi drama (P1) | era, place, character, prop | `sultanate_mughal` pack; durbar, arches; nawab, begum; palki, sword | no | era pack, palace places |
| 19 | Wedding comedy × gaye holud (P0 wedding season) | overlay, place, character, prop, motion | `wedding_hall` + `gaye_holud`; holud costumes; turmeric, gate money; wedding dance | no | wedding hall, holud overlay, dance |
| 20 | Islamic story × desert / mosque (P1) | place, safety, effects | desert, mosque; camel; `sacred_presence` effect; calligraphy card | no | desert place, sacred-presence rule |

**Reading:** nothing is fully covered today. The P0 rows are "partly" because generic rooms and backdrops exist, but
each row's **defining** item (sari rig, ghost rig, uniforms, chat UI) is missing. Phases 1–5 move them to "yes".

---

## 6. Build order

The files' plans (02 §7.5, 03 §7.5, 04 §5.4, 06 §7.6, 07 §7.3, 08 §6) agree on the principle: **variation on the
existing kit first, then the Bangla core, then breadth**. They differ on sequence inside that. This merged order puts
the biggest visible gain per unit of effort first.

Sizes are rough engineer-weeks for one engineer working with Claude: **S** ≈ 1–2, **M** ≈ 2–4, **L** ≈ 4–8.

| Phase | Contents | Size | Unlocks | From |
|---|---|---|---|---|
| **0. Contracts + freshness on today's kit** | catalogue `meta.json` and back-fill; seeds in scene JSON; licence fields; page memory, merged signature, re-roll; palettes (curated + cultural); light presets and genre grades; camera split into size/angle/framing; safe zones; Bangla fonts | S–M | visible freshness with no new art; every later phase plugs into it | 08 Ph 0, 06 step 1, 07 step 5 |
| **1. Feel** | P0 moves and transitions; contact-frame event bus (impact star, dust, shake, hit-stop, SFX); comic symbols; sound-word text; procedural SFX, 7 beds, 6 music moods, stings; alive layers; emotion blends | M | skits and memes feel finished (rows 1, 6) | 06 step 2, 07 steps 1, 2, 4 |
| **2. Places** | layer stack in four styles; recipes as data; modifiers; ~120 P0 parts led by 02 §7.5; foreground framers; crowd strips; procedural skies, water, ground, building rows, trees | L | 36 P0 places; fixed backdrops gone (rows 2–7) | 02 §7, 08 Ph 4 |
| **3. Characters** | slot architecture; skirt-mode legs, drape springs; age/build parameters, skin ramp; face kit, expressions, 3D texture faces; Rhubarb lip-sync; P0 costume set; 33 archetypes + distinctness solver; locomotion generator; greeting and interaction templates | L | a Bangladeshi household cast (rows 1, 3, 4, 5, 19) | 03 §7.5, 07 steps 3, 6, 7 |
| **4. Props and vehicles** | 25 base parts, 13 families, 14 states, sockets; ~150 P0 props; vehicles with ride spots; text slots; era-ladder fields | L | daily life and rides; P0 rows "yes" except screens | 05 §10, 08 Ph 3 |
| **5. Screens, POVs, formats** | UI atoms with Bangla shaping; 12 P0 screen kits × 4 presentations; screen scripts; 8 P0 POVs; 5 P0 format templates with beat-role presets | M | chat stories, POV memes, found-footage horror (rows 5, 6, 14) | 06 steps 3–5 |
| **6. Creatures** | object/abstract face kit; Q4 rig + procedural gait; BW rig; ghost pack; FS rig; IN swarm; mount socket | L | bhoot genre in full (row 2), fables (row 15), explainers, living-object ads | 04 §5.4, 07 step 8 |
| **7. Overlays and eras** | P0 festival overlays; seasons; era packs (`folk_timeless`, `war71`, `pak`, `nostalgia`, `colonial`, `sultanate_mughal`); region overlays; respect rules as data and review gates | M–L | rows 8–13, 16–20; a seasonal calendar | 01 §5, 08 Ph 5 |
| **Pipeline track** (alongside 2–7) | CC0 import with restyle scripts; Mixamo/CMU retarget to baked server-side clips; Blender headless generators (`make_asset.py` → four styles); CI style check; self-recorded Bangladesh SFX | 2–8 h per generator; ~1,000 curated assets per 2–3 weeks once ~10 generators exist | parts for phases 2–7; Bengal items exist nowhere else | 08 Ph 1–3, §2.4 |
| **8. Long tail and audits** | P1/P2 items; world eras and regions; 500-story coverage bank and gap list | ongoing | "any era, any story", measured per audit | 08 §5.5, Ph 6 |

**Decision on order:** 08 puts the CC0 import before its Bengal generators; 04 and 06 start with their own systems.
Here sourcing runs as a parallel track, because every content phase needs both generic and Bengal-made parts. The
phases follow what viewers notice: freshness and feel first (no new art), then the places and people in every reel,
then objects, then the formats that sell, then creatures and seasonal breadth.

## 7. Open questions and gaps (seed for the audit round)

### 7.1 Contradictions and decisions to confirm

1. **Art style count.** The README says four styles; a project memory note says five. Every count and the CI check
   depend on this. Confirm, and if there is a fifth, say what it needs.
2. **Humaaans licence** (03 says check, one source says CC BY-NC; 08 says CC0 on the official site). Read the licence
   shipped with the download.
3. **One canonical skeleton.** 03 uses a 16-bone 2D rig and a Mixamo-compatible 3D rig; 04 wants "the same joint
   names in all four styles" for every body plan; 07 wants one motion clip to drive all styles. Nobody has written the
   joint-name list, including tail, wing and ear chains. This is a blocking spec.
4. **Era vocabulary.** Four different era lists (§3.1). The enum above needs sign-off before metadata back-fill.
5. **Anti-repeat windows** (5, 10, 20, 30 and 50 reels across files). §4.3 merges them; the thresholds need tuning on
   simulated pages.
6. **Genre ranking is an estimate** (01 says so). Check it against Reelbari's own Facebook analytics before freezing P0.

### 7.2 Unverified licence claims

7. Mixamo use in **video** (not named in the FAQ; a forum question went unanswered).
8. Sonniss film/video use and the per-year terms.
9. CMU mocap: "not resold, even converted". Does sending baked clips to the browser preview count?
10. Quaternius Patreon/"source" extras; KayKit per-pack terms.
11. Baloo Da 2 and Galada OFL files; Mixkit licence; embedding-model licences (e5, bge-m3).
12. Pixabay music and Facebook Content ID claims: is any third-party music safe, or should all music be procedural?
13. Freesound field recordings of azan: who recorded them, and is religious recitation acceptable to use at all?

### 7.3 Dimensions no file covered well

14. **Dialogue for non-humans.** 04 says beaks and muzzles need visemes but gives no mapping. Ghosts with hair over
    the face, headless skondhokata, smoke jinn and living objects have no mouth spec. Who "speaks" without a mouth
    (voice-over, glow pulse, text)? Creature voices (07 §6.6 filters) have no casting rules.
15. **Voice casting and TTS.** No file covers Bangla voices per age, gender and dialect (Dhakaiya, Sylheti,
    Chittagonian, Kolkata), one voice per character across a series, or narrator styles. The nasal "khona" ghost
    voice (01) is not specified.
16. **Crowds and extras.** Three partial answers (02 crowd strips, 07 instanced crowds, 08 procedural billboards), no
    single spec: layers, era- and region-correct costumes for extras, crowd reactions, avoiding clone faces, and the
    3D cost of 50 figures.
17. **Bangla text and typography.** 06 calls conjunct shaping critical; nobody specifies it. Open: which renderer
    shapes Bangla in SVG, canvas and three.js; subtitle size, stroke and characters per line in 9:16; Bangla vs Latin
    digits; Bongabdo and Hijri dates on calendars; mixed Bangla-English lines; rickshaw-art lettering (no free font,
    08); and a filter so LLM-written signage never names real brands or people, or contains slurs.
18. **Child safety.** Kids are P0 characters, yet the files put children in slaps, cane punishment, ear-pulls, slipper
    chases and horror. No rule says what a child may suffer on screen, whether horror may have child victims, or how
    reels for children are labelled under platform policies.
19. **Accessibility.** Nothing on photosensitivity (lightning, flash frames, glitch and twinkling lights need a
    flash-rate limit), captions on by default, text contrast over busy sets, or colour-blind-safe status colours.
20. **Aspect ratios.** Everything assumes 9:16. Facebook feed often shows 4:5 or 1:1; long-form wants 16:9. Safe
    zones, split screens and parallax stacks change. Re-frame per ratio, or author once?
21. **Transitions between places.** Camera transitions exist (06 §3.2), spatial continuity does not: walking from the
    homestead to the haat, establishing rules, door-to-door matches, vehicle windows as bridges, time-skip signals.
22. **Continuity across a series.** 01 lists "Part 1/5"; 08 says canon beats freshness. Undefined: which fields lock
    (face, costume, home layout, props), allowed wardrobe changes, carried-over injuries, recap shots, part cards,
    and how the freshness memory treats a series.
23. **Real people.** 01 allows respectful "Bangabandhu-era figures" in history but bans real faces in satire. There is
    no rule for drawing real historical or living people.
24. **Stereotype risk.** 03's readability rules (villain dark, poor desaturated, mother-in-law side-eye) and 06's
    dowry-joke example could harden stereotypes. Should colourism, dowry and domestic-violence jokes be blocked?
25. **Review gates have no owner.** Indigenous dress, sacred places and 1971 are "review-gated", but nobody says who
    reviews, when, or what happens to a reel that fails.
26. **Render cost.** No estimate of render time per reel or a scene budget (rigs, particles, draw calls) that keeps
    cost near zero, especially for Toon World with crowds and creatures.
27. **Director cost.** The shortlist idea (08 §5.2) is sound, but prompt size and tokens per reel with ~2,000 assets,
    33 screens, 22 POVs and the shot schema are unmeasured.
28. **English reels.** The README promises Bangla and English, but all world eras and regions are P2. Which English
    audiences matter (diaspora, global kids), and what is their P0 set?
29. **Stick and Doodle places.** 02 §7.6 wants the most legible silhouettes there; no file lists which place parts
    must be redrawn rather than auto-exported from Blender line art.
30. **Water, cloth and hair.** Floods, thrown nets, sari ends and long ghost hair are P0 visuals; only spring chains
    and sine waves are proposed. Untested in 3D.
31. **Weather indoors.** How rain or storm outside changes interior light, sound (rain on tin indoors) and character
    states (wet hair, umbrella) together is not specified.
32. **Animals in Eid-ul-Adha and comedy.** "No gore" is stated, but not whether sacrifice is shown at all, or which
    harm to animals comedy may show.
33. **The coverage bank does not exist.** 08 §5.5's 500-story test bank, frequency weights and era × place × style
    matrix are the audit round's tool; building it is the first audit task.
