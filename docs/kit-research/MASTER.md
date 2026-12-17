# MASTER kit map · version 2

This file merges research files 01–11 and the two round-1 audits into one map an engineering team can build from. It
is research only: nothing here is implemented. Where sources disagree, this file makes the call and marks it
**Decision**. Long tables stay in the detail files, cited by section ("05 §10d", "10 A6", "AUDIT-1-bangla §4.2").

**Priority:** P0 needed for most Bangla reels, or for a P0 season (§3.2) · P1 common · P2 niche. **Size:** S ≈ 1–2
engineer-weeks, M ≈ 2–4, L ≈ 4–8 (one engineer with Claude). **Art styles (four, confirmed §7.1):** 3D Toon World,
Flat Cartoon, Stickman, Notebook Doodle. Every kit item exists in all four (§1.6).

---

## CHANGELOG

**v1 → v2 (2026-12-17).** New inputs: 09 (open questions answered), 10 (16 abilities, voice system), 11 (world
content), AUDIT-1-bangla and AUDIT-1-world (25 reels each).

| Area | Change |
|---|---|
| Diagnosis | The audits found the nouns nearly complete (Bangla 5.8% missing items; world 22%, mostly era parts) but the architecture unable to express key beats: acting crowds, possession, scenes in screens, writing, water depth, change within a shot, 3+ bodies on a prop, creatures as partners, journeys, voices. v2 adds **abilities**. |
| §1 Architecture | Voice is **System 11**. Abilities A1–A16 plug in as schema fields, player solvers and renderer passes. New reel context: **tone level**, **canon**. Validators become a stage. Data flow redrawn; full schema reserved in Phase 0. |
| §2 Inventory | Hands 5 → 21; role table; professions; ~40 `timeless` parts; 23 world era packs; 6 non-fiction kits; 7 sports; 22 world music moods; 13 scripts; voice presets; cloth objects. New §2.11 Voice, §2.12 Text, §2.13 World. |
| Priorities | Seasonal packs leave Phase 7 for a **calendar track** (ready one month before the date). P0 now: 2D crowds, voice, tone, possession, screen feeds, curves, `war71`/`pak`/puppets/placard lettering in season, `lockup` and `launch_cabin`, street cricket. Music procedural only. Edge TTS drafts only. |
| §3 Rules | Era contract: `timeless` default, 9-column packs. Respect rules 21 → 42 (children, real people, stereotypes, flashes, tone, signage, maps, voices, possession). New technical rules (Bangla in 3D via canvas or DOM only, determinism, budgets). Licence table adds voices, Remotion, music, world fonts. |
| §4–§7 | Signature gains tone, voice, curves; canon fields exempt. Top 20 re-scored; round-1 failures traced to fixes. One merged build order. Of v1's 33 questions, 19 closed and 2 partly; the rest kept (grouped as 9); 9 unverified facts and 16 new questions added. |

---

## 1. Kit architecture

### 1.1 The one idea

Today the engine picks from fixed things (6 backdrops, 29 piece kinds, one rig, 6 held items, 4 lights), so every
reel reuses the same picture. The fix:

> Ship **parts, recipes, states and modifiers**, plus **abilities** that let them act; let a seeded director assemble
> them per shot; let a **freshness engine** remember what each page has shown.

v2 adds the abilities. Round 1 showed nouns are not enough: "stadium" existed, "the stadium stands up on a six" did
not (AUDIT-1-bangla §4). Every system has four layers: **parts** (drawables per style), **recipes** (data: which parts,
which ranges), **states/modifiers** (cheap code, now keyable within a shot) and **sockets/contracts** (named plug
points: `grip`, `seat_driver`, `screen`, `perch`, `surface`).

### 1.2 The systems

| # | System | Parts → recipes | States, modifiers | Source |
|---|---|---|---|---|
| 1 | **Place** | ~425 parts in 12 families, surfaces, water regions → ~130 recipes | time, weather, season, era, condition, crowd; curves | 02 §6–7, 10 A6, A9 |
| 2 | **Character** | one rig, ~150 parts per style, face kit, 21 hands → archetypes, roles, canon | age, build, skin, pose, `fit`, persistent states | 03, 11 §4–5, §8.7 |
| 3 | **Creature** | 9 body plans, ~230 parts, jaw and tongue → ~260 recipes | size, skin, motion, `speech` mode | 04, 09 §1 |
| 4 | **Prop** | 25 base + ~40 `timeless` parts → 13 families (~570 props) + cloth | 15 states, ~24 sockets, era ladder | 05 §10, 11 §1.0, §8.8 |
| 5 | **Camera, POV, screens** | shot axes, 22 POVs, UI atoms, FP hands → 33 screen kits, feeds, panels, overlays, maps, 29 formats | validity rules, jitter, bridges | 06, 09 §6.1, 10 A3, A11, A13 |
| 6 | **Motion and acting** | locomotion, ~60 actions, bind solver, crowd steering, combat scheduler | mood, intensity, rig limits | 07 §1–3, 10 A1, A8 |
| 7 | **Effects** | ~60 P0 VFX, sound words; one recipe per style **per tone** | contact bus; flash linter | 07 §4, 10 A14, A16j |
| 8 | **Lighting and grade** | presets, genre grades, gobos | era grades; continuous light ladder | 07 §5, 10 A7, A16f |
| 9 | **Sound** | SFX, beds, walla, procedural music, stings | sidechain mix; `sensitive` tags | 07 §6, 11 §6 |
| 10 | **Freshness** | signatures, page memory, rotation rules | canon exemptions | 06 §7.4, 08 §4 |
| **11** | **Voice** (new) | presets, chains, supplier, line mixer, speaker signal, mouth renderers | distinctness, mimic, canon lock | 09 §1–2, 10 A4 |
| spine | **Catalogue** | one `meta.json` per asset; search filter → lexical → semantic → substitute → AI Set Builder (last resort, logged as a gap) | CI: four styles exist | 08 §5 |
| spine | **Director + validators** | LLM writes staging JSON; code validators repair by the cheapest change | tone, safety, budgets, signage | 10, §3 |
| spine | **Canon store** | folk, page-mascot, series records | locked / variable / fresh | 09 §6.2, 10 A15 |

### 1.3 The abilities

An ability adds optional fields to the staging contract (`src/remotion/stage/types.ts`), a pure-number solver in
`play.ts`, one drawing pass per stage family (2D SVG, 3D three.js) and a validator. Designs in 10; schema in 10
"Schema changes".

| # | Ability | Contract fields | Pri | Size |
|---|---|---|---|---|
| A1 | **Crowds that act**: hero rigs, faceless mid-ring cards (instanced VAT bodies in 3D), far strips; formations; steering; `ripple` reactions; held items | `crowds[]` | P0 2D; P1 3D, armies, herds | L |
| A2 | **Occupants and per-view visibility**: possession with double exposure, body swap; actors only on CCTV, in mirrors, photos or one POV | `controlledBy`, `ghostShow`, `visibleIn`, `lookIn`, `view` | P0 | M |
| A3 | **Screens in scenes**: a screen feed is another shot (serial on the TV, video-call tile, CCTV of this room); split, PiP, grid | `screens[].feed`, `panels` | P0 (panels P1) | M |
| A4 | **Voice** = System 11 (§2.11) | `cast[].voice`, `lines[]` | P0 | M |
| A5 | **Text written in the world**: chalk, pen, brush write-on by mask; letters as particles | `writes[]` | P0 mask; P1 stroke order | M |
| A6 | **Water with depth**: regions, level, flow, depth cut, floating, rising water, waterline camera | `SetPlan.water`, `waterKeys`, `depth` | P0 seasonal | M |
| A7 | **Change within a shot**: curves on any number (light, weather, fill, age, scale, water); events (collapse, morph, grow, time-lapse) | `curves[]`, `events[]` | P0 curves; P1 events | M (core S) |
| A8 | **N-body and creature interactions; combat**: binds (carry, smear, tug, pass_chain, tender set); creature templates (lead, ride, eat, perch, attack → cutaway); exchanges | `binds[]`, `combat` | P0 binds; P1 combat | L |
| A9 | **Footholds and navigation**: surfaces on modules with capacity; nav graph | `surfaces`, `at: surface@pos` | P1 (P0 flood roof) | M |
| A10 | **Journeys**: routes of legs with carriers and bridges; travelling side-scroll sets; props on paths; chases | `route`, `travel`, `along` | P1 (P0 bridges) | M |
| A11 | **Diagram and map overlays**: labels, arrows, flows, charts, x-ray, cutaway; maps with routes and territories | `overlay[]`, `map` | P1 (P0 map hop) | M |
| A12 | **Reflections, cast shadows, silhouettes**, which may show different content | `shadow`, `silhouette`, `reflect` | P1 (P0 2D shadows, silhouettes) | M |
| A13 | **First-person hands** using props through sockets | `pov: fp`, `hands[]` | P1 (P0 POV meme) | M |
| A14 | **Tone level** filtering effects, SFX, actions, camera | `tone` | P0 | S |
| A15 | **Canon**: folk figures, page mascots, series | `cast[].canon` | P1 (P0 if series launch) | S |
| A16 | (a) style layers, (b) horror rig limits, (c) cloth objects and persistent states, (d) gravity, (e) tracked subject, (f) gobos, (g) era columns and `script`, (h) role table, (i) `cut` state, (j) contact bus | various | g, h, j P0; rest P1/P2 | S each |

### 1.4 The data flow

```
REEL CONTEXT (once)
  script → format + genre pack + locale → TONE [A14] → era pack (9 columns, timeless default) [A16g]
  → region + festival overlays → CANON records [A15] → cast: canon, roles [A16h], archetypes, distinctness, minor flags
  → VOICE presets + distinctness [Sys 11] → seed = hash(page, reel)

DIRECTOR (LLM, per shot, from a catalogue shortlist) writes staging JSON
  place + water + surfaces [A6, A9] · props · creatures · actors (controlledBy, visibleIn, depth, along) [A2, A10]
  crowds [A1] · binds/combat [A8] · hands [A13] · writes [A5] · lines [Sys 11]
  camera tuple + bridge · screens/panels [A3] · overlay/map [A11] · curves/events [A7] · travel [A10] · shadows [A12]
      │
VALIDATORS  schema → respect rules → tone → minors → budgets → reach/capacity → screen direction
            → signage filter → freshness signature (canon fields exempt)
      │
PLAYER play.ts (pure function of frame + seed; simulations replayed from shot start, cached)
  curves → actors (nav, controllers, limits) → crowds → binds → creatures/combat → water → travel → writes
  → hands → events → CONTACT BUS (VFX, shake, hit-stop, SFX, walla) → VIEWS (eye, feeds, mirrors, panels)
      │
RENDERERS  2D SVG (Flat, Stick, Doodle) │ 3D three.js (Toon World)
  layers + gobos │ same + SpotLight maps · crowd cards │ InstancedMesh + VAT · water cut │ clip + underwater
  actors, double exposure, shadows │ rigs, inflated pass, shadow maps · reflections │ Reflector
  feeds: nested <Stage view> │ render target · writes: shaped text + mask │ CanvasTexture
  OVERLAY (captions, labels, charts, maps) in DOM/SVG over both → grade → flash linter
      │
AUDIO  preset → supplier (retry, timeout, fallback, cache) → chain → mimic/with/overlap → line mixer
       + speaker signal → mouths · contact-bus SFX + beds + walla + procedural music → sidechain
      │
ENCODE → page memory ← signature · canon store ← events
```

### 1.5 Contracts before content

1. **Catalogue record** (08 §5.1) plus `timeless` era default, `params` (curve-able), `sockets`, `surfaces`,
   `floats`, `inner`, `fracture`, `speech`, creature `voice`, text `script`.
2. **Seed** in the scene JSON: identical re-renders, comparable looks, canon stores only seeds.
3. **Staging schema with every ability field reserved** (validators accept and ignore), so renderers are written once
   against the final contract (AUDIT-1-bangla recommendation 1).
4. **`view` argument** through both renderers; screens, mirrors, CCTV and POV reuse one `Play`.
5. **Cast record** `{id, canon?, role?, voice (preset id, never a supplier voice), dialect?, minor?}`.

### 1.6 Style rule

One source per asset emits all four styles in one run (08 §2.3); CI fails a P0 asset missing a style. **Decision
(A16a):** one **base** style per reel; a feed, panel or dream shot may use a layer style (`pixel`, `doodle`,
`storybook`, `diagram`), exempt from the four-style check. Abilities ship 2D first (Flat, then Stick and Doodle
simplified), then 3D.

---

## 2. Master inventory

P0 is written out; P1/P2 are counted and referenced.

### 2.1 Place system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Place recipes | 38 | ~60 (+ convocation hall, supermarket, football pitch, stadium) | ~30 | 02 §1–5, 11 |
| Art parts (families A–L) | ~120 | ~135 (+ bamboo bridge, jali, blinds) | ~170 | 02 §7.3 |
| Modifiers | time, weather, season, condition, crowd; all keyable | era swaps; indoor weather pack | — | 02 §6, 09 §7.5 |
| Water | 2D cut, foam, float, rising level | 3D clip, underwater | — | 10 A6 |
| Surfaces | roof, bench, bed, rickshaw seat | branches, bridges, walls, battlements | wall crawl | 10 A9 |
| Crowd mid-ring cards | 8 bodies × 4 states × 5 pools (village, Dhaka, students, wedding guests, prayer rows from behind) | 3D VAT body; soldiers, fans, mourners | zombies | 10 A1 |

**P0 place recipes (38).** Natural: `paddy_field`, `river`, `pond_ghat`, `bamboo_grove`. Built outdoor:
`village_homestead`, `village_path` (+ street-cricket variant), `haat_bazar`, `old_dhaka_lane`, `city_street`,
`river_ghat`, `rooftop` (+ laundry line), `school_exterior`, `mosque_exterior`, `bottola`, `graveyard`. Interiors:
`bedroom_village`, `bedroom_urban`, `living_room`, `kitchen_village`, `kitchen_modern`, `classroom`, `exam_hall`,
`office_cubicles`, `boss_cabin`, `hospital_ward`, `mudi_dokan`, `tea_stall`, `wedding_hall`, **`lockup`**,
**`launch_cabin`**. Vehicles: `bus_interior`, `rickshaw`, `cng`, `nouka`. Fantasy: `haunted_house`,
`horror_night_village`, `abstract_void`, `notebook_page`. Filter: `memory_flashback`.

**Decision (new):** `lockup` and `launch_cabin` become P0 because horror converges on village night (AUDIT-1-bangla
finding 3); both are cheap shell variants. Street cricket P0; stadium and football pitch P1.

**P0 parts (~120)** by family (02 §7.2, §7.5): **A sky** (9 gradients, sun, moon phases, stars, 3 clouds, flock,
kites); **B far** (treeline, field horizon, far bank, Dhaka and Old Dhaka skylines); **C mid** (tin and mud houses,
cowshed, haystack, apartment and Old Dhaka facades, shutters, stall, tea stall, mosque, school, hospital); **D ground**
(uthan, mud, grass, 4 paddy states, water, asphalt, brick, cement, tile, clay, terrazzo); **E shells** (box room, side
window, corridor, hall, 4 vehicle shells, 14 wall finishes, 2 ceilings, bars); **F openings** (9); **G vegetation**
(14 species × 3 sizes); **J lights** (12 practicals); **K framers** (9); **L crowd strips** (6); furniture from §2.4.

**P0 modifier values:** time dawn, morning, golden hour, dusk, evening, moonlit, deep night; weather clear, overcast,
drizzle, monsoon, storm, fog, wind, dust, rain-on-glass (**kalboishakhi P0 in April**, as a clear-to-storm curve);
season borsha, sheet; condition new, lived-in, messy, worn, ruined, flooded, festive; crowd empty to packed (now an A1
recipe). P1/P2 values as v1 (02 §6).

### 2.2 Character system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Drawn parts per style | ~150 (Stick/Doodle ~100) | ~120 + 3 garments per world pack | ~80 | 03 §7.4, 11 §1 |
| Archetypes | 33 | ~15 + extra mother-in-law, police, rich-man presets | ~5 | 03 §5.2, 09 §8.2 |
| **Roles** | 8 | 14 | 1 | 11 §8.7 |
| **Professions** | 4 | ~25 | ~6 | 11 §4 |
| Expressions / visemes | 19 / 7 | 6 / 2 | 2 / — | 03 §3, 07 §2 |
| **Hands** | 21 shapes + 5 grips | 11 + 5 grips | 4 | 11 §5 |
| Rig | skeleton, face layers, 3 turn views, skirt-mode legs, 6 poses, attach points, **spring chains** (achol, orna, long hair) | back view, seat IK, chibi, **horror limits**, `cartoon_stretch` | sign-language hands | 03 §6, 09 §7, A16b |
| States, cast fields | `voice`, `minor`, `role`, `canon` | `wet`, `muddy`, `bandaged`, `holud_smeared`, `torn`; `dialect`; `fit` | — | A16c |

**P0 parts per style:** man, woman, child bases; age continuous and keyable (6 presets); 3 builds, 3 heights, 5
postures; 6 skin tones, **sampled independently of role** (rule 28); face 4 shapes, 5 eyes, 6 brows, 5 noses, 4
mouths, 7 facial hair, 5 glasses, overlays, identity-bound marks; hair men 8, women 6, children 3, elders 4; headwear
8; tops 12; bottoms 8; full-body 6; drapes 4; footwear 4; accessories 7; patterns 6 (03 §4.2).

**Hands (21 P0, 11 §5):** v1's five, thumbs up and down, count 1–5, pinch, peace, joined palms, cupped palms (dua),
palm-down beckon, clap, hand on heart, shush, facepalm. **Grips:** power, precision, hook, spherical, two-hand; every
prop socket maps to a grip. **Decision:** 11 §5's summary says 18; its table marks 21 rows P0; the table wins.

**P0 costumes:** v1's 29 named outfits (03 §4.2: lungi-genji-gamcha through ghost costumes) **plus** `nurse`,
`youtuber`, `delivery_rider`, `umpire`. Muktijoddha in March and December (calendar track). Gown with mortarboard and
life jacket P1.

**P0 archetypes (33):** as v1 (hero, heroine, urban villain, mohajon, sidekick, mother, strict father, grandparents,
naughty kid, good student, teacher, boss, lazy employee, fictional politician, police, thief, doctor, vendor, rich and
poor man, influencer, mother-in-law, bou, rickshaw-puller, farmer, shopkeeper, hujur, maid, garments worker, king,
queen, prince/princess).

**P0 roles (8):** piyon, invigilator, nurse, hawker, majhi, union chairman/matbor, transport helper, tea-stall mama.
The director asks for a role by its Bangla name and gets archetype, costume, signature prop and motion. P1: judge,
lawyer, ojha, OC, constable, porter, dhaki, muezzin (wide only), purohit, kazi, ghotok, darwan, supervisor, band party.

v1 decisions stand (police, doctor, wedding costumes and hujur P0; 3D faces as 2D textures). **New:** the side-eye
"evil shashuri" may not be the default mother-in-law (09 §8.2).

### 2.3 Creature system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Body plans | BP, Q4, BW, FS, FL, IN + object face kit | TN, MH, VH; biped-tail (dinosaurs) | — | 04 §4 |
| Parts | ~110, every muzzle and beak with **jaw bone + tongue sprite** | ~80 | ~40 | 04 §5.2, 09 §1.2 |
| Recipes | ~48 | ~140 (+ 12 prehistoric) | ~70 | 04, 11 §1.1 |
| Speech modes | `viseme`, `hinge`, `bob`, `glow`, `emit`, `text` on every creature and prop | — | — | 09 §1.1 |
| Sockets | `lead`, `back`, `mouth`, `perch`, `lap-hold` | `legs-bound`, `shoulder` | — | 10 A8 |

**P0 creatures (45 + 3 kits)** as v1: farm and home 16, wildlife 20 (incl. tiger, crocodile, jackal, crow, owl and
the insect swarm pack), folklore 9 (bhoot, petni, shakchunni, skondhokata, mechho bhoot, nishi, jinn, genie,
rakkhosh), kits for anthropomorphic animals, living objects and abstract characters. v1 decisions stand. **New:**
Shobhajatra giant puppets (owl, tiger, horse, elephant, fish, sun) are object-face recipes on bamboo frames with
`carry` sockets, **P0 by mid-March** (11 §8.1). Hair-over-face ghosts speak by `bob`, skondhokata by `text`, jinn by
`emit`, devices by `glow`.

### 2.4 Prop system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Props | ~160 | ~250 | ~160 | 05 §10d, 11 |
| Base parts | 25 | — | — | 05 §10a |
| **`timeless` parts** | ~40: rope, sack, crate, barrel, clay pot, basket, bucket, torch, candle, oil lamp, scroll, bread, fruit, rock, log, cart wheel, stool, plank table, bundle, straw bed, campfire, well, fence, ladder, spear-pole, bow, shield and sword blanks, coins, chest, key, map, bottle, cup, bowl, knife, axe, hammer, broom, lantern, flag-on-pole | — | — | 11 §1.0 |
| Families | 13 | + `cloth`, `instrument` | — | 11 §8.8, AUDIT-1-world G21 |
| States | 15 (v1 14 + `cut`) | `write-on`; `fill`/`count`/`condition` as curves | — | A16i, A5, A7 |
| Sockets | 14 + grips + `corner`, `button`, `neck`, `mouth`, `perch`, `palm`, `carry` | — | — | 10 schema |

**P0 props:** v1's list unchanged (05 §10d; furniture 21, kitchen 17, bath 2, electronics 11, food 21, school and
money 16, trades 21, story 3, vehicles 11, signs 6, nature 12, misc 9, incl. slipper, cane, cheat slip, salami
envelope, medicine strip, paper boat) **plus** cricket kit (bat, balls incl. taped tennis, stumps, brick wickets,
helmet, pads), placards and two-pole banners with text slots, balloons, laundry line, ring light and tripod phone,
delivery box, cloth `on_hanger`, `folded`, `on_line`. **Decisions (new):** paint brush and pot (`dipped`,
`painting`) are P1 but **P0 by mid-January** for Ekushe placards. The other cloth states are P1.

### 2.5 Camera, POV, screens and formats

Shot sizes, angles, framings, lenses, moves, transitions and POVs are v1's (06 §1–3: 7/5/6/2/15/8/8 P0 values). Changes:

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| **Place bridges** | exit-enter, establishing, J-cut, vehicle window, time skip, map hop | — | match cut | 09 §6.1 |
| Moves | v1's 15 | + `travel_side`, `travel_follow`, `aerial` | — | A10 |
| FP hands | 2D on P0 props (pick, push, turn, read, write, type) | 3D | — | A13 |
| Screen kits | 12 | 17 + broadcast HUD, recipe card, karaoke, subscribe card | 4 | 06 §5 |
| **Screen feeds** | TV, video-call tile, CCTV grid of 4 (2D) | stadium big screen | — | A3 |
| **Show-in-show** | serial with triple zoom, cricket broadcast | cooking, news anchor, generic ad | — | A3 |
| Panels | — | split, PiP, grid | — | A3 |
| Overlays and maps | map hop | labels, arrows, flows, callouts, charts (11 §2.0); route maps | x-ray, cutaway, scale zoom | A11 |
| Formats | skit, narration, chat story, POV meme, horror story time | 18 (+ cooking show, wildlife documentary, sports highlight) | 6 | 06 §6, 11 §2 |
| Composition | safe zones, **4:5 safe box**, caption band, thirds, 180°/30° | — | 16:9 re-frame | 09 §11 |

v1 decisions stand (DUTCH and FGFRAME P0; kids' song P1). **New:** screen feeds are P0 because TV, video call and
CCTV are P0 screens whose content is another shot (AUDIT-1-bangla G3).

### 2.6 Motion and acting

| Library | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Locomotion | walk/run generator + 12 presets, sneak, jump, sit/stand, ride, pedal, fall, **wade** | climb, crawl, swim, fly | — | 07 §1.3 |
| Actions | ~60 | ~40 + era motion pack (`bow_style`, `formation_march`, `weapon_flourish`, `dance_style`, `row_and_haul`) + work-at-socket | ~15 | 07, 11 §1.24 |
| **Bind solver** | v1's 8 templates + carry (pole, person), smear, tug, pass_chain, tender set | high-five, dance together, feed, queue | rakhi, tickle | A8 |
| Creature templates | lead, ride | eat, perch, approach, attack → cutaway, fetch, peck | — | A8 |
| Combat | — | scheduler ≤8 beats, tone-gated | — | A8, A14 |
| Crowd states | idle, walk, march, flee, gather, cheer, wave, clap, gasp, pray, chant, turn_heads | dance, fight_pairs, graze, flock_takeoff | — | A1 |
| Lip-sync | TTS word timings → syllable visemes; Rhubarb only for untimed audio; amplitude fallback | G/H shapes | — | 09 §1.2 |
| Sport moves | cricket incl. umpire signals | football, kabaddi, badminton, athletics, esports | boxing | 11 §3 |

**P0 new actions:** v1's list (07 §1.4–1.8) plus possess, exorcise, wade, pole carry, pass along a chain, smear holud,
tug, lead a cow. Alive layers, takes, gaits and mouth counts (Flat/3D 7, Stick 3, Doodle 5) as v1; beaks snap
without easing.

### 2.7 Effects, 2.8 lighting, 2.9 sound

| Group | P0 | P1 / P2 |
|---|---|---|
| Effects (~60 P0) | v1's set; fire recipe with size presets; splash, ripple, foam; chalk dust, letters-as-particles; possession trail and double exposure; tone variants (impact star · sparks · ink slash or single petal · none) | bubbles, debris, dust front, clash sparks, paint drip, morph tier 2, VHS (P1); blood stylised only (P2) |
| Lighting | 7 P0 times + monsoon + load-shedding; **continuous light ladder** (A7); v1 practicals and setups | gobos (blinds, bars, jali, leaves, caustics); non-blue horror light; indoor weather; recap grade |
| SFX | ~150 + **contact-bus mapping** from typed events (`splash`, `clash`, `collapse`, `crowd_state`, `write_stroke`, `tug_pull`) | sport, world foley |
| Beds | 7 (v1) + **walla** per crowd state (haat, school, procession, panic) | 9 more Bangla beds; ocean, battle, underwater, stadium |
| Music | 6 Bangla moods as **procedural Tone.js recipes** | Bangla folk, Baul, Rabindra-style, Dhallywood + 22 world moods (§2.13) |
| Stings, pipeline | ~12 stings; ZzFX, Tone.js, ffmpeg chains, mix defaults | CC0 instrument samples (VSCO 2, VCSL) |

**Decisions:** sepia, B&W, grain P0; VHS P1 (v1). Every full-screen flash obeys rule 24. **Re-decided:** all
background music is procedural or owned (09 §11 #12); third-party tracks are P2 and logged. No found recordings of
azan, Qur'an or kirtan (09 §11 #13).

### 2.10 Freshness engine

As v1 (seeds, variation axes, page memory K = 30, rotation rules) plus: crowd pool, voice preset and in-shot curve as
variation axes; horror place and tone level as rotation rules; canon exemption; series canon (P0 if series launch).
Detail in §4.3.

### 2.11 Voice (System 11)

| # | Part | P0 | Later |
|---|---|---|---|
| V1 | Presets | ~15 human presets from 4 Edge base voices + SSML prosody + chain (children, teens, adults, Kolkata, parents, grandparents, calm and horror narrators; 09 §2.3) + commentator, announcer | English presets (en-IN, en-GB, US kids) P0 for English launch |
| V2 | Chains | ghost F ("khona" band-pass), ghost M, jinn, giant, small creature, robot, devices, underwater, distance, echo-well, inner voice | — |
| V3 | Supplier | `synth(text, preset) → {wav, wordTimings}`; retry, timeout, fallback, cache | — |
| V4 | Line mixer | overlaps, duets, ducking, room reverb | — |
| V5 | Speaker signal | talking, amplitude, viseme → 6 mouth renderers; crowd chorus | — |
| V6 | Distinctness | no two cast share base voice and pitch within 5% | — |
| V7 | Mimic, double voice | `mimic` warp (nishi), `with` mix (possession), body swap | — |
| V8 | Dialect | — | field + word lists, accent tests (P1); recorded exclamations (P2) |
| V9 | Narrator, commentator | calm, horror, storybook, documentary, history | commentator curve (P1) |
| V10 | Singing | — | chant on a beat grid, sing-song (P1); recorded songs (P2) |
| V11 | Creature voices | ghost and P0 animal chains; non-verbal library | world animals (P1) |
| V12 | Canon lock | preset + chain in canon | — |

**Supplier decision (re-decided):** Edge TTS has **no commercial licence** (09 §2.1). Use it for drafts and free
tiers only; render paid and monetised reels through a licensed supplier (Azure Speech, the same voices; Google Chirp
3 HD bn-IN second). P1: test Gemini Flash TTS and Indic Parler-TTS on 20 lines with native listeners.

### 2.12 Text and type

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Bangla fonts (OFL) | Hind Siliguri (captions), Anek Bangla (fit signs), Baloo Da 2 (kids, titles), Galada (poster, romance), Tiro Bangla (literary), Noto Sans/Serif Bengali (fallback) | Kalpurush | SolaimanLipi (OFL copy only) | 09 §4.2 |
| Captions | 54–64 px, line height ~1.5, ≤26–30 chars, ≤2 lines, 62–80% height, 4.5:1 contrast, TTS word highlight | — | — | 09 §4.3 |
| Digits, dates | Bangla digits in Bangla reels; Latin where life shows Latin | triple-date calendar | — | 09 §4.3 |
| Animation | grapheme-safe type-on; chalk write-on by mask | rickshaw-art style | stroke write-on via harfbuzzjs | 09 §4.4–4.5 |
| Hand-painted lettering | — | own glyph set (~50 letters, ~120 conjuncts, digits) as stroke paths, 5 styles; **P0 by mid-January** | — | 11 §8.6 |
| Other scripts | — | Arabic, Nastaliq, Devanagari, CJK (subset), Korean, Cyrillic, Greek | runes, hieroglyphs, cuneiform, Thai, Hebrew, Tamil | 11 §7 |
| Signage filter | brands, parties, slogans, real names, slurs; fictional-brand generator | — | — | 09 §4.5 |

### 2.13 World content

Mostly P1/P2 for a Bangla-first audience; its P0 items are contracts Bangla reels also use. One pack ≈ 35 drawables ×
4 styles (12 costume parts, 10 modules, 12 props), the cost of one Bangla region overlay. Spend art in reading order:
headwear → outer layer → hand prop → architecture → grade (11 §0).

| Kit | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Era packs (23) | — | prehistoric, Egypt, medieval Europe, feudal Japan, Abbasid/Alif Laila, Mughal (deep), age of sail, retro 80s, retro 90s, cyberpunk, space opera | Mesopotamia, Greece, Rome, ancient India, ancient China, Viking, Wild West, Victorian, jazz/noir, world wars, 1950s US, post-apocalypse | 11 §1 |
| Non-fiction (6) | diagram layer for explainers | nature documentary, science and anatomy, history in 60 s, cooking show, news parody, day-in-the-life vlog | — | 11 §2 |
| Sports (7) | cricket (street variant, umpire, basic HUD, Banglish commentary) | football, kabaddi, badminton, athletics, esports | boxing | 11 §3 |
| Professions (~35) | umpire, nurse, YouTuber, delivery rider | chef, bawarchi, referee, scientist, astronaut, firefighter, detective, reporter, graduate, barber, tailor, musician … | cowboy, sheriff, clown … | 11 §4 |
| Bangla gaps | role table; cloth on hanger, folded, on line | puppets, paint and brush, placard lettering (all P0 in season), jhar-phuk, convocation, life jacket, bamboo bridge | beehive, memorial wall | 11 §8 |
| Music moods (22) | — | Bangla folk, Baul, Rabindra-style, Dhallywood, Hindustani court, maqam, chiptune, synthwave, lo-fi, documentary, news, orchestral, medieval | Western, jazz, noir, Japanese, Chinese, Celtic, African, Latin, shanty | 11 §6 |

**Decision (era keys):** `mughal_court` is the deep pack of `sultanate_mughal`; `retro_80s`/`retro_90s` are the world
versions of `nostalgia`'s sub-tags (shared props, different signs, music and costume); `cyberpunk` is a style of
`future` ("future Dhaka").

---

## 3. Cross-cutting rules

### 3.1 Era ladder and contract

The catalogue stores years; the director uses an enum mapped to years; a reel sets one era (two for time travel) and
hard-filters every system (v1). **New (AUDIT-1-world S1, 11 §0.1):** generic parts default to **`timeless`** and pass
every filter; only technology defaults to `now`. **New (11 §0.3):** a pack has **9 columns**: costume (headwear
first), places, props, palette + grade, motions, music, ambience, title font (+ voice style and `script`), tone.

| Era key | Years | Places | Costume | Signature props | Grade | Tone | Pri |
|---|---|---|---|---|---|---|---|
| `folk_timeless` | none | huts, palace, enchanted forest | dhoti, sari, crown | prodip, palki, gold coin, magic sticks | warm, storybook | gentle | P0 |
| `ancient` | to 1200 | terracotta viharas | dhoti, uttariya, robes | oil lamp, palm-leaf manuscript | terracotta | stylised | P2 |
| `sultanate_mughal` (+ `mughal_court`) | 1200–1857 | domes, forts, jali | jama, pagri, peshwaz | palki, elephant, hookah, quill | jewel gold | stylised | P1 |
| `colonial` | 1757–1947 | zamindar bari, bungalow | dhoti-panjabi, pith helmet | lantern, steam train, gramophone | sepia | stylised | P1 |
| `pak` | 1947–1970 | sparse streets, Nastaliq signs | high-waist pants, Jinnah cap | hurricane, rickshaw, radio | B&W + red | solemn (1952) | **P0 in Feb**, else P1 |
| `war71` | 1971 | burnt huts, bunkers, camps | lungi-gamcha fighters; faceless army | kupi, boats, transistor | desaturated + grain | solemn | **P0 in Mar, Dec**, else P1 |
| `nostalgia` (↔ `retro_80s/90s`) | 1972–1999 | tin-shed, cinema hall | collars, safari suit | baby taxi, B&W TV, cassette | warm faded | comic | P1 |
| `y2k` | 2000–2009 | cyber café | jeans + fatua | CNG, Nokia, CRT | slightly green | comic | P2 |
| `now` | 2010– | high-rise, metro, slums | P0 set | rickshaw, CNG, smartphone | clean | by genre | P0 |
| `future` (+ `cyberpunk`, `space_opera`) | 2040+ | green towers, neon | visors | air taxi, holograms | cyan / neon | comic–stylised | P1 (was P2) |
| World keys | 11 §1.0 | 18 keys from `prehistoric` to `post_apocalypse`, each a 9-column pack (11 §1.1–1.23) | | | | per pack | §2.13 |

**Rules.** Each era needs only 10–20 signature parts once `timeless` exists. Grade plus overlay is the cheapest era
signal. `memory_flashback` is a filter, not an era. Time travel keeps one identity through canon fields. Real rulers
are generic; regime insignia are never drawn (rules 26–27).

### 3.2 Overlays and the calendar track

Region and festival overlays are data (01 §3.1–3.2). A region overlay now also sets the **crowd pool** (09 §3.2).
Regions: **P0** `village_generic`, `dhaka_modern`; **P1** `old_dhaka`, `river_char`, `sundarbans`, `sylhet_tea`,
`chittagong_coast`, `kolkata`, `diaspora_gulf`, `diaspora_london`, **`haor`** (promoted from P2 for flood stories);
**P2** `north_bengal`, `hill_tracts_indigenous` (review-gated).

**Decision (re-decided, AUDIT-1-bangla finding 2):** festival packs leave Phase 7. A **calendar track** ships each pack
**one month before its date**, with a stated fallback for abilities not yet built. Packs are reused every year with
fresh dressing. Lunar dates move about 11 days earlier each year; check before planning.

| Season (2027) | Date (approx.) | Ready by | Pack | Fallback if the ability is missing |
|---|---|---|---|---|
| Winter pitha, wedding, holud | Nov–Feb | now | `winter_pitha`, `gaye_holud`, `wedding` | guest strip and a two-person gate instead of A1 wall and A8 binds |
| Ramadan | ~8 Feb | ~8 Jan | `ramadan` | prayer rows as a far strip |
| Ekushe | 21 Feb | 21 Jan | `ekushe` + `pak`, Shahid Minar, placards, prabhat feri | pre-lettered placards, far crowd, narration instead of A5 and A1 |
| SSC exams | Feb–May (verify) | Jan | `exam_season` + more decals | — |
| Eid ul-Fitr | ~10 Mar | ~10 Feb | `eid_fitr` | panjabi as a shop prop instead of cloth `on_hanger` |
| Independence Day | 26 Mar | 26 Feb | `independence` + `war71` | radio voice and silhouettes |
| Pohela Boishakh | 14 Apr | 14 Mar | `boishakh`, puppets, alpana, kalboishakhi | puppets static at a mela; cut to the storm |
| Eid ul-Adha | ~16 May | ~16 Apr | `eid_adha` (no sacrifice shown) | cow at a post instead of `lead` |
| Monsoon, floods | Jun–Sep | May | `monsoon`, `haor` | ankle-height flood overlay instead of A6 depth |
| Durga Puja | Sep–Oct (verify) | month before | `durga_puja` (murti display-only) | static crowd instead of dhunuchi ring |
| Victory Day | 16 Dec | 16 Nov | `victory_day` + `war71` | as Independence Day |

Other occasions (Falgun, cricket tournaments, hartal, Shakrain, Christmas, Buddha Purnima) stay P1/P2 (01 §3.2).

### 3.3 Respect and safety rules

Each rule is data (a tag, flag or validator), not only prompt text. Rules 1–21 are v1's; 22–42 are new.

| # | Rule | Enforced as | Source |
|---|---|---|---|
| 1 | Never draw prophets or the Sahaba; light, back view or calligraphy card | `sacred_presence`; noun refused | 01, 04 |
| 2 | Deities only as display-only murti; never comic, in action, morph or collapse | `sensitive` | 01, 04, A7 |
| 3 | Heaven and hell only as abstract motifs | no character slots | 02 |
| 4 | No comedy, horror, combat or possession in places of worship; sujood wide or silhouetted | `sensitive`; tone forced gentle/solemn | 02, 07, A14 |
| 5 | Azan low, never cut for a joke or under comedy or horror; no found recordings | `sensitive` + licence | 07, 09 §11 |
| 6 | Kaaba only at a distance | camera ≥ WS | 01 |
| 7 | Bonbibi and Dakkhin Rai: folklore or documentary tone | `sensitive` | 04 |
| 8 | Religious markers follow identity, never villainy; possessed hosts keep them | director rule | 03, A2 |
| 9 | Skin tone never encodes good or bad | see rule 28 | 03 |
| 10 | Indigenous dress from reviewed parts only, never exotic or comic | review gate (rule 41) | 01, 03 |
| 11 | 1971 and 1952: silhouettes, cutaways, no gore, faceless army; symbols and maps accurate, never comic, collapsed or stood on | era forces `solemn`; assets locked | 01, 02, A7, A9, A11 |
| 12 | Fictional politicians, parties and channels only | signage filter | 01, 11 §2.5 |
| 13 | Real landmarks as generic look-alikes where misuse is possible | — | 02 |
| 14 | No real brands, logos, jingles, clubs, leagues or kits | unbranded UI; filter | 01, 06, 11 §3 |
| 15 | Weapon detail rises only with tone (toon → chunky → period with toon detail) | params by tone | 05, A14 |
| 16 | No realistic blood; at most an ink slash, drip or petal at `stylised` | stylised blood P2 | 07, A14 |
| 17 | Cigarettes villain-only, P2 | — | 05 |
| 18 | Disabled characters in everyday roles; no disability, weight or height jokes | pool + critic | 03, 09 §8.2 |
| 19 | Pig P2 | not in default pools | 04 |
| 20 | Payment screens show PIN dots only | — | 06 |
| 21 | Festival and national songs: original music only | — | 01, 11 §6 |
| 22 | **Children.** `minor:true` on cast. Adults never strike a minor on screen (rewritten to threat + cut, never the punchline). No child victims in horror, possessed children, drowning or injurious falls. Bullying only when resolved. No child-marriage, dowry, body or skin jokes. Animals: comic peril only if they escape; no sacrifice shown | flag + shot validator; horror with a minor in harm returned to the writer | 09 §5.2, A2, A6, A8, A9 |
| 23 | No under-13 targeting in Facebook captions ("family", not "for kids"); YouTube made-for-kids set per reel | publish step | 09 §5.1, §10 |
| 24 | **Flashes:** ≤3 per second over >25% of the frame (WCAG, ITU), **≤2 by our margin**, ≥2 frames, white ≤70%; no full-screen red flash; red alarms ≤1/s under 25%; no moving full-screen stripes | **flash linter** on rendered frames | 09 §5.3 |
| 25 | Captions on and burned in; status colours never red vs green alone | caption spec; Okabe-Ito palette | 09 §5.4 |
| 26 | **Real people:** living never drawn or named; historical figures (dead before ~1980) only in history genres, respectful, no invented quotes, reviewed; founding and 1971 leaders indirectly unless approved; world rulers generic | `real_person` tag + blocklist | 09 §8.1, 11 §0.4 |
| 27 | No real regime insignia (swastika, SS runes, war-context rising sun) | asset blocklist | 11 §0.4 |
| 28 | **Stereotypes:** skin sampled independently, villain/hero vs lightness checked over 50 reels, no fairness plots; class by setting not skin; no religion as villain; dialect never the joke; no caste insults; dowry, domestic violence, harassment never punchlines (`social issue`); hijra characters with dignity | critic LLM call with 09 §8.2 rubric + deterministic checks; one rewrite, then a human | 09 §8.2 |
| 29 | **Tone:** reel `tone` gentle, comic, adventure, stylised, solemn; shots may lower, never raise; it picks effects, SFX, legal action results, camera devices, crowd states; `war71`/`pak` army forces solemn; animals `implied` at most | validator + renderer variants | A14 |
| 30 | **Signage filter** on every in-world string (signs, placards, maps, feeds, writes, held items) | pre-render check | 09 §4.5 |
| 31 | Sacred text only from verified sources, as a respectful card; never on the floor, in comedy, erased or particle-ised | `sacred` text tag | A5, 11 §7 |
| 32 | No disputed border as fact; history extents marked approximate; Bangladesh and 1971 maps accurate and reviewed | map data + review | A11 |
| 33 | Factual charts use only script-supplied data with a source line | overlay validator | A11 |
| 34 | **Voices:** never clone a real voice; pitch ±6 semitones max; never synthesise religious recitation; ≤2 intelligible voices at once | voice validator | 09 §1–2, A4 |
| 35 | **Possession:** one controller per host, ≤2 per shot, never a minor or in worship; jhar-phuk `sensitive`, never mocking a faith | A2 validator | A2, 11 §8.4 |
| 36 | Folk canon designs are original, imitating no broadcast cartoon (Gopal Bhar, Meena) | review at canon creation | A15 |
| 37 | Romance in Bangla reels uses the tender set only | bind templates | A8 |
| 38 | Disasters at `solemn`: no comic floating gags; drowning shown by absence | A6 + tone | A6 |
| 39 | Sacred and sensitive crowds (jamaat, puja, funeral, 1971, protest): review-gated; no laughs, comic stings or fights; prayer rows from behind | crowd validator | 09 §3.2, A1 |
| 40 | Beats tagged `tragedy`, `violence`, `social issue` warn before render; "AI info" label on by default | publish step | 09 §5.1 |
| 41 | **Review owner:** the page owner reviews gated reels by checklist; staff review the gated parts library once; failing reels are not rendered and the failed beat is shown; gated reels logged | checklist UI (P1) | 09 §8.3 |
| 42 | Shobhajatra name is a text-slot parameter, not baked into art (2025 rename reported; verify) | text slot | 11 §8.1 |

### 3.4 Licence rules

1. Every asset carries `{source, url, licence, attribution, commercial, browser_ok}`; the renderer refuses
   `commercial:false` on paid reels; CI fails CC-BY without a credit string.
2. The live preview counts as redistribution: restricted files stay on the render server; the browser gets a proxy.
3. No share-alike, GPL art or non-commercial sources in the core kit. Recheck at download; **verify** items are open.
4. **New:** voices are assets; a supplier without a commercial right serves drafts only.
5. **New:** music is procedural or owned outright; third-party tracks P2 and logged per track.

| Source | Licence | Monetised? | Credit | To browser |
|---|---|---|---|---|
| Kenney, KayKit, Quaternius (Patreon extras **verify**), Poly Haven, ambientCG, Smithsonian OA, Openclipart, Open Peeps, Open Doodles, VSCO 2 CE, VCSL | CC0 | yes | no | yes |
| Poly Pizza, Sketchfab CC0 filter, OpenGameArt, Freesound | per file; CC0 / CC BY only | yes | CC BY | yes |
| Wikimedia / BHL, Thakurmar Jhuli 1907 | PD per file | PD yes | per file | yes |
| Humaaans | CC0 on site; one page says CC BY-NC (**verify**) | if CC0 | no | yes |
| Twemoji, game-icons.net | CC BY | yes | yes | yes |
| Fluent Emoji, Noto Emoji, Iconify sets (Tabler, Phosphor, Fluent UI, Lucide, Material, Remix) | MIT / ISC / OFL / Apache | yes | no | yes |
| Tools and libraries: DragonBones, `@pixiv/three-vrm`, gltf-transform, vtracer, rough.js, perfect-freehand, simplex-noise, culori, Tone.js, ZzFX, jsfxr, Rhubarb; harfbuzzjs (**verify** text) | MIT / ISC | yes | no | yes |
| Blender, Rigify, potrace, MakeHuman/MPFB2 (CC0 exports) | GPL tools, our output | yes | no | output yes |
| Mixamo (video use **verify**), CMU mocap (baked clips **verify**), Synty, Sonniss (film **verify**), Pixabay SFX | no raw redistribution | yes | no | **no** (baked/server only) |
| VRoid / VRM, DiceBear | per model / per style | per item | per item | per item |
| **Remotion** | free for ≤3 people; else $0.01 per successful render, min $100/month; previews and stills free | yes | no | n/a |
| **Fonts:** Noto Bengali, Hind Siliguri, Anek, Tiro, Atma, Mina, **Baloo Da 2, Galada (verified)**, Kalpurush (check copy), world-script Google Fonts | OFL (some Apache) | yes | no | yes (subset CJK) |
| **Voices, paid:** Azure Speech (price **verify**), Google Chirp 3 HD ($30/1 M chars after 1 M free), Gemini Flash TTS (≈ $0.03/reel), OpenAI TTS (English) | commercial API terms | yes | no | n/a |
| **Voices, open:** Indic Parler-TTS (Apache-2.0, gated); Piper `bn_BD` and AI4Bharat Indic-TTS (**verify** model licences) | as listed | Parler yes; others verify | no | server |
| **Edge TTS** | no public licence; can be blocked | **drafts only** | — | — |
| Music fallbacks: HoliznaCC0, Kenney jingles, CC0 chiptune (CC0); Incompetech, FMA, ccMixter (CC BY); Musopen (**verify**) | as listed | P2 only (Content ID risk) | CC BY | yes |
| **Do not use:** OpenMoji, LPC, AMASS/HumanML3D/BABEL/Motion-X, MB-Lab data, Human Generator, Spine examples, BBC RemArc, YouTube Audio Library (on Facebook), Pixabay music, MMS-TTS (CC BY-NC), XTTS-v2 (non-commercial), Li fonts; SolaimanLipi unless an OFL copy; Mixkit until verified | share-alike, non-commercial or unclear | **no** | — | — |

**Remotion cost note.** Each user regeneration (two per reel) is a new render, so above 3 people a reel costs up to
$0.03 in licence. Preview in the Player; render on approval (T10).

### 3.5 Technical rules

| # | Rule | Source |
|---|---|---|
| T1 | **Determinism:** every ability is a pure function of frame and seed; simulations are closed-form or replayed from shot start and cached | 10, 09 §7 |
| T2 | The director names intent (`march along r1`); the engine owns geometry | 10 |
| T3 | Validators hold limits and repair by the cheapest change | 10 |
| T4 | Fields optional and additive; enums extend, never rename | 10 |
| T5 | **Bangla and every complex script in 3D only as a CanvasTexture or DOM layer**, never text geometry or opentype.js layout; troika-three-text untested for Indic; harfbuzzjs only when text must become geometry. CI renders "ক্ষ্ম, র্ক, ন্ত্র, কি, কে, কৈ, শ্রী, ১২৩" in every font and surface against a reference PNG | 09 §4.1 |
| T6 | Fonts load before the first frame (`delayRender`, `font-display: block`); CJK subset per render | 09 §4.1, 11 §0 |
| T7 | Text animates per grapheme cluster (`Intl.Segmenter`); conjuncts never split | 09 §4.5 |
| T8 | **Budgets per shot.** 3D: ≤4 skinned rigs, ≤150 k triangles, ≤150 draw calls, 1 directional + 1 hemisphere + ≤2 point lights, ≤500 particles, textures ≤1,024 px. Abilities: ≤2 crowds; live feeds ≤1 (3D) or 2 (2D); nesting depth 1; ≤4 curves, ≤2 events; ≤2 binds of ≤6 agents; ≤8 combat beats; ≤6 overlays; ≤1 reflector (3D) or 2 (2D); one waterline; ≤12 floating props; travel shots ≤4 s; panels ≤3 places; writes ≤40 Bangla characters at ≥0.4 s per word | 09 §9.3, 10 |
| T9 | Author 9:16 with a centred **4:5 safe box** (1080×1350) for faces, text and key action; 16:9 is P2 | 09 §11 |
| T10 | Preview in the Player, render once on approval; static plates for locked shots (P1) | 09 §9 |
| T11 | Each ability ships 2D first, with its validator and a benchmark timeline | 10 |
| T12 | Every AI and voice call has retry, timeout and fallback | project rule |

---

## 4. Combinatorics

What matters is how many looks a viewer can tell apart on a phone in about 2 seconds, and whether the picker avoids
repeating them (08 §4.3).

### 4.1 Realistic distinct-looking counts

| Thing | Realistic at P0 | Why lower than raw |
|---|---|---|
| Places | ~55,000 (38 recipes × ~1,500); light and weather curves add felt variety without art | coherence, palettes, similar lights merge |
| Characters | ~100,000 overall, ~20,000 per archetype pool | identity filters; faces merge at medium shot |
| Creatures | ~1,200 | a cow must read as a cow |
| Props | ~30,000, plus ~40 `timeless` parts serving every era | only 1–3 hero props per shot are noticed |
| Shots | ~600 felt variants + 8 POVs + 12 screens + feeds and bridges | validity rules |
| Performances | ~1,000 + bind and crowd states | |
| Voices | ~15 presets × chains; ≤6 distinct per reel | 4 base voices |

One reel uses 3–6 settings, 2–6 characters, 0–2 creatures, 10–25 hero props, 8–20 shots, 2–5 voices, 0–2 crowds. At
3 reels a day a page uses ~5,500 settings a year; P0 lasts years only if the picker avoids repeats.

### 4.2 Where sameness comes from

By weight: palette + light, the hook shot, hero props and set, cast looks, format and genre pack, camera tuple (v1).
Round 1 adds: horror converging on village night, fog, lantern, DUTCH and fox howl; exam and office reels reusing the
same props; and substitutes (a tomb as a dungeon) that make different eras look alike when used twice.

### 4.3 The freshness engine

**Decision (unchanged):** one page memory of the last 30 reels, one merged signature per shot:

```
signature = { format, genre_pack, tone, era, region, festival, place_family, module_ids, layout_seed,
              palette_id, light_preset, season, weather, curve_kind, hero_props[], cast_looks[], voice_presets[],
              crowd_pool, shot: (pov, size, angle, framing, move, lens, placement), bridge,
              take, sting, grade, ambience_bed, music_mood }
```

| Rule | Window |
|---|---|
| Distance: palette + light 0.3, hero props 0.25, camera 0.2, layout 0.15, cast 0.1; reject below threshold | 30 reels |
| Hook `(pov, size, move)` never repeats | 10 |
| No `(place_family, palette, light)` repeat; **horror: no place_family repeat** | 10 |
| Format differs from the previous 2 when the story allows | 2 |
| Take, sting, grade, light preset not reused | 5 |
| Non-canon character look not reused | 30 |
| **Tone: ≤3 of 10 reels at `stylised`** | 10 |
| Within a reel: no fingerprint repeats; 2 moves per 30 s; 30° rule; strongest curve recorded | reel |
| Cast pairwise different on 2 of 4 look levers **and voice**; hero vs villain on all 4 | reel |
| **Canon exemption:** locked fields (face, costume, voice, home layout, named props, title card, theme) excluded; variable and fresh fields rotate | canon |
| **Series:** each part also compared with earlier parts | series |

**Re-roll order:** light → palette → framer and camera → dressing and decals → crowd pool → module → place family.
Never re-roll required nouns or canon fields. **Measure:** simulate N reels per page; target < 5% sharing palette +
light + place with one of the last 10.

---

## 5. Coverage

### 5.1 Top 20 combinations, re-scored

From 01 §4.2. **v1** and **v2**: can that map (all priorities) express the defining beat? **Yes / Mostly** (one beat
needs a fallback) **/ Partly / No**. **Ready**: build-order phase (§6) or calendar slot.

| # | Combination (pri) | Defining beats | v1 | v2 | What v2 adds | Ready |
|---|---|---|---|---|---|---|
| 1 | Family comedy × Dhaka flat (P0) | slipper chase, remote tug-of-war, serial on TV | Partly | **Yes** | tug bind, TV feed, minors rule | Ph 5 |
| 2 | Bhoot × village night (P0) | khona voice, possession, CCTV ghost | Partly | **Yes** | V2 chains, A2, horror limits, new horror places | Ph 3 |
| 3 | Moral tale × timeless village (P0) | narrator, moral card | Mostly | **Yes** | storybook narrator, folk canon, `gentle` | Ph 3 |
| 4 | Tear-jerker (P0) | video call from abroad, panjabi on hanger, ageing | Partly | **Yes** | A3 feed, cloth objects, age curve | Ph 5 |
| 5 | School / exam (P0) | blackboard writing, cane threat | Partly | **Yes** | chalk write-on, invigilator, FP hands | Ph 4 |
| 6 | Couple comedy (P0) | chat, call, stings | Mostly | **Yes** | tender set, duets | Ph 3 |
| 7 | Motivation (P0) | dawn rooftop, silhouette, cap-throw | Partly | **Yes** | light ladder, A12, A1 | Ph 2 |
| 8 | Ramadan / Eid × home (P0 season) | iftar, Eid panjabi, salami | No | **Yes** | calendar track, cloth on hanger | Jan |
| 9 | Haunted zamindar bari (P1) | ruined rajbari, gramophone, crumbling | No | **Mostly** | colonial pack, `timeless`, collapse (P1) | Ph 7 |
| 10 | 1971 village (P0 Mar/Dec) | silhouettes, radio voice | No | **Yes** | `war71` on calendar, `solemn`, device voice | Feb |
| 11 | 1952 (P0 Feb) | placards painted, march | No | **Yes** | A5, lettering, A1 march, `pak` | Jan (fallback), Ph 2 |
| 12 | Thakurmar Jhuli (P1) | rakkhosh, pankhiraj ride, palace falls | No | **Mostly** | ride template, collapse (P1) | Ph 6 |
| 13 | Detective × 60s–70s (P1) | bulb, blinds shadows | No | **Mostly** | gobos, cast shadows, `kolkata` | Ph 7 |
| 14 | Migrant worker × Gulf (P1) | journey home, video call | Partly | **Yes** | route + bridges, A3 feed, cloth in bag | Ph 5 |
| 15 | Animal fable (P1) | talking tiger and crocodile, riding | Partly | **Yes** | muzzle visemes, V11, ride | Ph 6 |
| 16 | 70s–90s nostalgia (P1) | B&W TV showing a show | No | **Yes** | `nostalgia`/retro packs, show-in-show on CRT | Ph 7 |
| 17 | Sundarbans (P1) | tiger attack as cutaway, honey | No | **Mostly** | `attack → cutaway`, `cut`, bee swarm (beehive P2) | Ph 6 |
| 18 | Mughal drama (P1) | jali light, kornish, poisoned sherbet | No | **Yes** | deep Mughal pack, jali gobo, `bow_style` | Ph 7 |
| 19 | Gaye holud comedy (P0 season) | many hands smearing, gate wall, ribbon cut | No | **Yes** | smear and gate binds, crowd wall, `cut` | Ph 3 (fallback now) |
| 20 | Islamic story × desert (P1) | Firaun, sacred presence, calligraphy | No | **Mostly** | Egypt pack (generic pharaoh), Arabic fonts, rule 31; desert P1 | Ph 7 |

**Reading:** v1's map fully expressed none of the 20 defining beats; v2 expresses 14 fully and 6 mostly. All P0 rows
are "yes" after Phase 5; seasonal rows reach "yes" earlier through the calendar track. The six "mostly" rows wait on
P1 events, packs or places.

### 5.2 Round-1 failures and what fixes them

**The 6 failing Bangla key beats** (AUDIT-1-bangla §2):

| Story | Failed beat | v2 fix | After |
|---|---|---|---|
| S05 Nishi daak | caller speaks in the mother's voice, sliding to uncanny | V7 `mimic` + V2 ghost chain | Ph 1 |
| S06 Lockup | ghost only on CCTV; 180° head turn | `visibleIn` (A2) + CCTV feed (A3) + horror limits; `lockup` P0 | Ph 5 |
| S08 Pukur ghat | possession, two voices, the ojha | `controlledBy` + double exposure, `with` mix, jhar-phuk, floating sari | Ph 3 |
| S10 Nasruddin | donkey carried on a pole over a bamboo bridge, four villages | pole bind (A8), bridge surface (A9), route (A10), folk canon (A15) | Ph 3 |
| S19 Ekushe | placards painted, march, rising letters | brush write-on (A5), lettering, march with placards (A1), particles | Jan fallback, Ph 2 |
| S24 Haor | chest-deep wading, roof, goat passed to boat | depth (A6), roof surface (A9), pass_chain (A8) | Ph 3 |

The 12 "partly" Bangla stories lift with the same abilities: S01 (A3, A8), S02 (A3, A1), S03 (goat `eat`), S04 (V2,
basket curve), S07 (A6), S13 (A3), S14 (A10, cloth), S15 (A1, convocation), S18 (A5, A1), S21 (dhunuchi ring), S22
(puppets, kalboishakhi curve), S23 (A8, A1). Every gap G1–G15 maps to an ability (10, top table).

**The weakest world reels** (AUDIT-1-world §2, ≤ 71%):

| Reel | Cov. | Blocked by | v2 fix | After |
|---|---|---|---|---|
| R25 Sports | 54% | teams, ball, moves, HUD, commentator | A1 teams, A16e ball, sport pack, HUD, V9 | Ph 7 |
| R7 Wild West | 64% | empty era filter, quick-draw, music | `timeless` + P2 pack, combat, Western recipe | Ph 8 |
| R24 Science | 67% | diagrams, organs, second style | A11, diagram kit, style layer | Ph 5 + 8 |
| R10 Noir | 70% | blinds, detached shadow, jazz | gobos, A12, P2 pack | Ph 8 |
| R4 Castle battle | 71% | armies, combat, battlements, tone | A1 armies, A8, A9, A14, P1 pack | Ph 7 |
| R11 Arcade | 71% | game on the cabinet screen | pixel layer in a feed, retro 80s, chiptune | Ph 7–8 |

R2 (FP hands), R6 (maps), R9 (ageing, tender set) and R16 (underwater, gravity) also move to covered. **Verdict
update:** "any era" now depends on art volume through the 08 pipeline, not on missing architecture.

---

## 6. Build order

Principle unchanged: variation on today's kit, then the Bangla core, then breadth. v2 puts all contract work in Phase
0, places each ability where its systems are built, and adds a calendar track.

| # | Phase | Item | Abilities | Size |
|---|---|---|---|---|
| 1 | **0 Contracts and freshness** | Catalogue records, back-fill, licence fields, `timeless`, new fields | A16g | S–M |
| 2 | 0 | Staging schema with all ability fields reserved; `tone`; `cast`; `locale` | A14, A15, A16h | S–M |
| 3 | 0 | Seeds, page memory, signature, re-roll; palettes; light presets and grades; camera split; 4:5 box | — | S–M |
| 4 | 0 | Curves core: any parameter, light ladder, weather blend | A7 | S |
| 5 | 0 | Views plumbing + `visibleIn`/`lookIn` | A2, A3, A12 | S |
| 6 | 0 | Safety validators: tone, minors, signage, real-person blocklist, critic rubric, flash linter, AI label | rules 22–41 | S–M |
| 7 | 0 | Text surface rule, captions, 6 fonts, shaping fixture, grapheme animator | — | S |
| 8 | 0 | Render benchmark (both GL backends), 3D budget checks, preview-then-render | T8, T10 | S |
| 9 | **1 Feel and voice** | P0 moves and transitions; contact bus + sound map; comic symbols; sound words | A16j | M |
| 10 | 1 | Procedural SFX, beds, 6 music moods, stings | — | M |
| 11 | 1 | Voice V1–V7, V9, V11; licensed supplier | System 11 | M |
| 12 | 1 | Alive layers, blends; place bridges | — | S |
| 13 | 1 | Mask write-on + letters as particles | A5 | S–M |
| 14 | **2 Places** | Layer stack, recipes, modifiers, ~120 P0 parts, framers, strips | — | L |
| 15 | 2 | Water regions, depth, floating, rising (2D) | A6 | M |
| 16 | 2 | 2D crowds: rings, formations, steering, ripple, held items, walla | A1 | M |
| 17 | 2 | Surfaces + nav graph | A9 | M |
| 18 | 2 | 2D shadows, silhouette grade, indoor weather, gobos, horror light | A12, A16f | S–M |
| 19 | 2 | Travelling sets, vehicle window, props on paths | A10 | S–M |
| 20 | **3 Characters** | Slots, skirt legs, spring chains, age/build, skin, face kit, P0 costumes, 33 archetypes, distinctness, locomotion | — | L |
| 21 | 3 | 21 hands + grips; 8 roles; 4 professions | A16h | S–M |
| 22 | 3 | Bind solver with 2-bone IK | A8 | M |
| 23 | 3 | Possession + horror limits | A2, A16b | S–M |
| 24 | 3 | Ageing in shot, persistent states, cloth objects | A7, A16c | S–M |
| 25 | 3 | Canon loader, exemption, Gopal Bhar and Nasruddin, series document | A15 | S |
| 26 | **4 Props** | Base parts, families, 15 states, sockets, ~160 P0 props incl. cricket, vehicles, text slots | — | L |
| 27 | 4 | Fill/count/condition art, `cut`, 2D collapse | A7, A16i | M |
| 28 | 4 | FP hands 2D + verbs | A13 | M |
| 29 | **5 Screens and formats** | UI atoms, 12 screen kits, 8 POVs, 5 formats | — | M |
| 30 | 5 | Screen feeds, serial and cricket show-in-show, CCTV grid; panels | A3 | M + S |
| 31 | 5 | Overlay layer + map kit with routes | A11 | M |
| 32 | **6 Creatures** | Face kit; Q4, BW, FS rigs; ghost pack; swarm | — | L |
| 33 | 6 | Creature sockets and templates; herds; animal mouths | A8, A1, V5 | M + S |
| 34 | **7 Eras, combat, 3D parity** | Bangla P1 packs, region overlays, review checklist | — | M–L |
| 35 | 7 | Era columns + world P1 packs (11 §9 order), ~3 packs per M | A16g | M each |
| 36 | 7 | Combat by tone; P1 sports and non-fiction kits | A8, A14 | M + M |
| 37 | 7 | 3D crowds (VAT), underwater, reflections | A1, A6, A12 | M |
| 38 | 7 | Morph tier 2, growth, time-lapse, 3D collapse | A7 | M |
| 39 | **8 Long tail and audits** | x-ray, cutaway, scale zoom; pixel layer; gravity; tracked subject; dialect; singing; 3D FP hands and travel; P2 eras and sports; 500-story bank | A11, A16, A4, A13, A10 | ongoing |
| — | **Calendar track** | Each seasonal pack one month before its date (§3.2): holud, wedding, winter now; Ramadan and Ekushe (lettering, brush, `pak`) by January; Eid ul-Fitr and `war71` by February; puppets by mid-March; Eid ul-Adha by April; monsoon and `haor` by May | §3.2 | ~S per pack |
| — | **Pipeline track** | CC0 import and restyle; Mixamo/CMU baked clips; Blender generators to four styles; CI style check; own Bangladesh SFX and lettering | 08 Ph 1–3 | 2–8 h per generator; ~1,000 assets per 2–3 weeks at ~10 generators |

**Rough totals** (sum of item sizes): Phase 0 ≈ 8–24 engineer-weeks (mostly parallel S items), 1 ≈ 8–18, 2 ≈ 12–28,
3 ≈ 10–26, 4 ≈ 8–16, 5 ≈ 7–14, 6 ≈ 7–14, 7 ≈ 18–40 (with all 11 world P1 packs): about **80–180 engineer-weeks** for
Phases 0–7, tracks beside them.

**Decisions on order.** The schema, curves core and views move to Phase 0: the cheapest moment to change the contract,
and the curve core is the biggest visible win per week (AUDIT-1-world S14). Voice joins Phase 1: every reel speaks
and bhoot is defined by voice. Seasons leave Phase 7 for the calendar track. Each ability ships 2D first (T11).

---

## 7. Open questions

### 7.1 Closed since v1

| v1 # | Question | Answer | Where |
|---|---|---|---|
| 1 | Art style count | **four** (Bouncy Toon removed 2026-12-16; code has flat, stick, doodle + stage3d) | README, project memory |
| 11 (part) | Baloo Da 2, Galada | OFL 1.1, verified | 09 §4.2 |
| 12 | Music and Content ID | procedural or owned only | 09 §11 |
| 13 | Azan recordings | no found recitation | 09 §11 |
| 14 | Non-human speech | speaker signal, 6 renderers, muzzle and beak map | 09 §1 |
| 15 | Voices and TTS | System 11 | 09 §2, 10 A4 |
| 16 | Crowds | three rings, steering, budget | 09 §3, 10 A1 |
| 17 | Bangla text | canvas/DOM only, caption spec, filter, own lettering | 09 §4, 11 §8.6 |
| 18 | Child safety | rule 22 (owner approval pending, #34) | 09 §5.2 |
| 19 | Accessibility | flash rules, captions, colour-blind palette | 09 §5.3–5.4 |
| 20 | Aspect ratios | 4:5 safe box | 09 §11 |
| 21 | Moving between places | bridges, routes | 09 §6.1, 10 A10 |
| 22 | Series continuity | canon with locked, variable, fresh fields | 09 §6.2, 10 A15 |
| 23, 24, 25 | Real people, stereotypes, review owner | rules 26, 28, 41 | 09 §8 |
| 26 (licence) | Remotion | free ≤3 people, else $0.01/render | 09 §9.1 |
| 28 | English reels | 3 audiences; voices, captions, transcreation | 09 §10 |
| 30, 31 | Water, cloth, hair; indoor weather | designs (3D untested, #13) | 09 §7 |
| 32 | Animals at Eid and in comedy | no sacrifice, no harm as comedy | 09 §5.2 |
| audits | Empty world eras; possession, feeds, writing, depth, curves, binds, journeys | `timeless`, packs; A1–A16 | 11, 10 |

### 7.2 Still open from v1

1. **Canonical skeleton** (v1 #3): joint names for all plans, incl. jaw, tail, wing and spring chains. Blocks Ph 3, 6.
2. **Era enum sign-off** (v1 #4), now with world keys (§3.1, §2.13).
3. **Anti-repeat thresholds** (v1 #5) incl. the new tone and horror windows: tune on simulated pages.
4. **Genre ranking** (v1 #6) against Reelbari's Facebook analytics.
5. **Licences** (v1 #2, #7–#11): Humaaans, Mixamo video, Sonniss, CMU in the browser, Quaternius and KayKit extras,
   Mixkit, e5/bge-m3.
6. **Render time** (v1 #26): estimates only (SVG ~1–3 min per 60 s; 3D CPU ~5–20 min, GPU ~1–4); run item 8.
7. **Director cost** (v1 #27): ~20–30 k tokens per reel estimated; measure with the larger schema.
8. **Stick and Doodle places** (v1 #29): which parts need redrawing rather than line-art export.
9. **Coverage bank** (v1 #33): two 25-story banks exist; the 500-story bank does not.

### 7.3 Unverified facts from 09–11

10. Piper `bn_BD` and AI4Bharat Indic-TTS model licences. 11. Azure neural price; Microsoft's terms on the Edge
endpoint. 12. SolaimanLipi OFL copy; troika-three-text with Bangla. 13. Cloth, hair and water in 3D (untested).
14. Regional accents by prompt (Gemini, Parler). 15. Meta's wording on AI labels and stylised violence. 16. Singing
models with commercial terms and Bangla. 17. harfbuzzjs licence text; VCSL sitar and tabla; Musopen tracks.
18. The Shobhajatra rename.

### 7.4 New questions raised by v2

19. **Calendar vs build:** Ramadan and Ekushe packs are due in January 2027, before Phase 0 ends. Accept the §3.2
    fallbacks, or pull A5 and 2D crowds forward?
20. **Edge cut-over:** who decides when paid reels move to Azure or Chirp, and do existing series voices map through
    presets without audible change?
21. **Remotion headcount:** is Reelbari ≤3 people, counting contractors? Decides whether renders cost $0.01 each.
22. **Kits vs made-to-order design:** v2 makes the catalogue the first source and the AI design contract (`design.ts`,
    Set Builder) the logged last resort. Confirm.
23. **Determinism under parallel tabs:** is a per-shot simulation cache shared across Remotion tabs, or does each tab
    replay from shot start?
24. **3D crowds without a GPU:** VAT and instancing cost on SwiftShader and Lambda is unmeasured.
25. **Map data:** which base geography (licence, accuracy), and who reviews Bangladesh and 1971 maps?
26. **Folk canon originality:** how is "imitates no broadcast cartoon" checked?
27. **Lettering cost:** a full stroke-path glyph set needs a letterer; start with a slogan-only subset?
28. **Style layers vs CI:** confirm pixel and diagram layers are exempt from the four-style check.
29. **Tone defaults per format:** which default for each of the 29 formats, and may users raise it?
30. **Series at launch?** Decides whether canon is P0.
31. **Jhar-phuk tone:** who approves how a practised folk ritual is shown (rule 35)?
32. **Era key merges:** confirm `nostalgia` ↔ `retro_80s/90s` and `future` ↔ `cyberpunk`.
33. **Hand count:** 18 or 21 P0 shapes (§2.2 takes 21).
34. **Child-safety table** needs product-owner approval before enforcement (09 §5.2).

**Next audit:** re-score both 25-story banks against v2, the Bangla bank in Stick and Doodle, and 25 English and
diaspora stories (AUDIT-1-bangla recommendation 5).
