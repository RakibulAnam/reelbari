# MASTER kit map · version 3.1

This file merges research files 01–12 and the four audits (rounds 1 and 2, Bangla and world) into one map an
engineering team can build from. It is research only: nothing here is implemented. Where sources disagree, this file
makes the call and marks it **Decision**. Long tables stay in the detail files, cited by section ("05 §10d", "10 A6",
"AUDIT-2-world H5"). v3.1 folds in file 12 (voices, singing, recorded sound, cloth hands, listener tests); no **pending** marks remain.

**Priority:** P0 needed for most Bangla reels, or for a P0 season (§3.2) · P1 common · P2 niche. **Size:** S ≈ 1–2
engineer-weeks, M ≈ 2–4, L ≈ 4–8 (one engineer with Claude). **Art styles (four):** 3D Toon World, Flat Cartoon,
Stickman, Notebook Doodle. Every kit item exists in all four (§1.6). **Schema-P0:** a field that must be reserved in
the Phase-0 staging contract even if its solver ships later.

---

## CHANGELOG

**v3 → v3.1 (2026-12-17).** Input: 12 (prices checked 2026-12-17). **Voice (§2.8):** licensed suppliers with voice
counts and cost per reel (Azure = Edge's 4; Chirp 3 HD and Gemini 30, bn-IN accent; Sarvam 37; Parler 6, Apache);
Polly and PlayHT dropped; six-man casting recipe; **V6 tightened**; chain limits; conversion ethics; the
**native-listener test is a Phase-1 gate (V13)**. **Singing:** an owned recorded phrase library; Nazrul barred.
**Sound:** green, amber and red source tiers; Meta Rights Manager rules; one kitchen session. **Cloth:** `cloth_action`
(§1.7.9). **§3, §7:** licence table, rules 21 and 34; D1 and D4 costed; **D10** (Kolkata accent); file-12 open items
carried; **§8 Research status** added.

**v2 → v3.** Inputs: AUDIT-2-bangla and AUDIT-2-world. Items held but **beats** failed (2 of 25 Bangla, 7 of 25
world) on combinations, a moving world, performance audio, tone mixes and identity outside the Bengali mainstream.
Added ten Phase-0 contract changes (§1.7), A17–A20, the pair matrix, seated, ghost and vehicle crowds, 8
non-European era packs, song form, rules 43–50, coverage by beats and phases (Bangla key beats at P0: 4 → 7 of 25;
world by Phase 8: 12 → 24), new build items (≈ 105–235 engineer-weeks) and owner decisions D1–D9.

**v1 → v2.** Added abilities A1–A16, Voice as System 11, `timeless` parts and 23 world packs, the calendar track,
respect rules 22–42, technical rules T1–T12, and re-scored the top 20.

---

## 1. Kit architecture

### 1.1 The one idea

Today the engine picks from fixed things (6 backdrops, 29 piece kinds, one rig, 6 held items, 4 lights), so every
reel reuses the same picture. The fix:

> Ship **parts, recipes, states and modifiers**, plus **abilities** that let them act; let a seeded director assemble
> them per shot; let a **freshness engine** remember what each page has shown.

v2 added abilities. Round 2 taught that **abilities designed alone fail in pairs**: a crowd that cannot sit on a
moving boat, an overlay nobody can touch, a set that cannot tilt under its actors. v3 fixes those pairs in the
contract now (§1.7) and tests every pair (§1.8). Every system keeps four layers: **parts**, **recipes** (data),
**states/modifiers** (keyable within a shot) and **sockets/contracts** (`grip`, `seat_driver`, `screen`, `perch`,
`surface`, `carry`, stage-overlay and carrier surfaces).

### 1.2 The systems

| # | System | Parts → recipes | States, modifiers |
|---|---|---|---|
| 1 | **Place** | ~425 parts in 12 families → ~140 recipes; surfaces, water | time, weather, season, era, condition, crowd; curves; **set motion** |
| 2 | **Character** | one rig in **hero and talk tiers**, ~150 parts per style, 21 hands → archetypes, roles, canon | age, build, skin, pose, persistent states |
| 3 | **Creature** | 9 body plans, ~230 parts → ~260 recipes | size, skin, motion, `speech` |
| 4 | **Prop** | 25 base + ~40 `timeless` parts → ~590 props; cloth; **soft step sets** | 15 states, ~24 sockets |
| 5 | **Camera, POV, screens** | shot axes, 22 POVs, UI atoms → 33 screen kits, feeds, panels, overlays (**stage layer**), maps, 34 formats | validity rules, bridges |
| 6 | **Motion and acting** | locomotion, ~70 actions, binds, crowd steering, combat with **grapples**, **routine** | mood, intensity, rig limits |
| 7 | **Effects** | ~65 P0 VFX; one recipe per style per **register** | contact bus; flash linter |
| 8 | **Lighting and grade** | presets, grades, gobos, lens flare | era grades; light ladder |
| 9 | **Sound** | SFX in **procedural and recorded tiers**, beds, walla, music on a **song form**, stings | sidechain; `foley_first` |
| 10 | **Freshness** | signatures, page memory, rotation | canon exemptions |
| 11 | **Voice** | presets, **timbre chains**, supplier, line mixer, speaker signal, mouths | distinctness, mimic, canon lock |
| spine | **Catalogue** | one `meta.json` per asset; filter → lexical → semantic → substitute → AI Set Builder (last, logged) | CI: four styles |
| spine | **Director + validators** | LLM writes staging JSON; validators repair by the cheapest change | tone, safety, budgets, **pair matrix** |
| spine | **Canon store** | folk, mascot and series records | locked / variable / fresh |
| spine | **Culture packs** (new) | era packs, region overlays, **community packs**, each with a reviewer of record | `none` / `draft` / `reviewed` / `revoked` |

### 1.3 The abilities

An ability adds optional contract fields (`src/remotion/stage/types.ts`), a pure-number solver in `play.ts`, one
drawing pass per stage family and a validator. A1–A16 are designed in 10; v3 extensions and A17–A20 in §1.7.

| # | Ability | Pri | Size |
|---|---|---|---|
| A1 | **Crowds that act**; v3: posture, levels, carriers, vehicles, relay | P0 2D + seated; P1 rest, 3D | L + M |
| A2 | **Occupants, per-view visibility** | P0 | M |
| A3 | **Screens in scenes**; v3: talk show, projector | P0 (panels P1) | M |
| A4 | **Voice** = System 11 (§2.8) | P0 | M |
| A5 | **Text and images made in the world**; v3: `paints[]`, effects | P0 mask; P1 rest | M + S |
| A6 | **Water with depth** | P0 seasonal | M |
| A7 | **Change within a shot**; v3: `transform_set`, `erode`, HUD | P0 curves; P1 events | M |
| A8 | **N-body, creatures, combat**; v3: grapples | P0 binds; P1 rest | L + M |
| A9 | **Footholds and navigation** | P1 (P0 flood roof) | M |
| A10 | **Journeys** | P1 (P0 bridges) | M |
| A11 | **Diagrams and maps**; v3: stage layer, `handoff` | P1 (P0 map hop) | M + M |
| A12 | **Reflections, shadows, silhouettes** | **P0 2D**; P1 3D | M |
| A13 | **First-person hands**; v3: ~20 verbs | P1 (P0 POV meme) | M |
| A14 | **Tone, two axes** | P0 | S |
| A15 | **Canon** | P1 (P0 if series) | S |
| A16 | style layers; horror limits (**P0**); cloth and states; gravity; tracked subject (Ph 4); gobos; era columns; roles; `cut`; contact bus | mixed | S each |
| **A17** | **Set motion** | contract P0; P1 | M |
| **A18** | **Choreography + performer tiers** | contract P0; P1 | M |
| **A19** | **Soft objects in hands** (`cloth_action`, step sets) | contract P0; P1 | M |
| **A20** | **World scale** | P2 | S |

### 1.4 The data flow

```
REEL CONTEXT  format + genre + locale → TONE {register, intensity, cap} → ERA TRACK (per shot) → region, festival,
              COMMUNITY packs (reviewed only) → canon → cast (roles, minors, tier) → voices + timbre
              → song form (song-first formats) → seed = hash(page, reel)
DIRECTOR      per shot: place, water, surfaces, setMotion · props, soft steps · creatures · actors · crowds · routine
              · binds, combat, grapples · hands · writes, paints, fx · lines · camera, bridge · screens, panels
              · overlay (overlay or stage layer), map, handoff · curves, events
VALIDATORS    schema → culture gate → rules 1–50 → tone caps → minors → budgets and tiers → pair matrix
              → reach and capacity → screen direction → signage → advice and flags → freshness
PLAYER        curves → SET MOTION → routine slots → actors → crowds (on carriers) → binds, grapples → creatures,
              combat → water → travel → writes, paints → hands, soft steps → events → CONTACT BUS → VIEWS
RENDERERS     2D SVG (Flat, Stick, Doodle) │ 3D three.js (Toon World): set transform group │ set root; cards │
              VAT; hero + talk tiers; stage overlays in layer stack │ CanvasTexture; feeds │ render targets;
              DOM/SVG overlay → grade → flash linter
AUDIO         voice (timbre, supplier with retry/fallback, chain, mixer) + SFX (procedural or recorded) + beds,
              walla, music on song form → mix mode → ENCODE → page memory, canon store
```

### 1.5 Contracts before content

v2's five contracts stand: the catalogue record (08 §5.1) with `timeless`, `params`, `sockets`, `surfaces`, `floats`,
`fracture`, `speech`, `script`; the seed in the scene JSON; the staging schema with every ability field reserved; the
`view` argument through both renderers; the cast record. **v3 adds** catalogue fields `strokes` (paintable images),
`steps` (soft objects), `tier` and `mic` (sounds) and `culture` (pack id and review status); cast fields `timbre` and
`tier`; and a sixth contract: the **set transform is the root of every shot's scene graph** from Phase 0, so A17
never needs a renderer rewrite.

### 1.6 Style rule

One source per asset emits all four styles in one run (08 §2.3); CI fails a P0 asset missing a style. One **base**
style per reel; a feed, panel or dream shot may use a layer style (`pixel`, `doodle`, `storybook`, `diagram`), exempt
from the four-style check (A16a). Abilities ship 2D first (Flat, then Stick and Doodle simplified), then 3D (T11).

### 1.7 Phase-0 contract changes (v3)

Both round-2 verdicts say these must land **before Phase 0 freezes the schema and validators** (AUDIT-2-bangla §6,
AUDIT-2-world §6). All are optional and additive (T4); old stagings play unchanged. The **fields** ship in Phase 0;
solvers ship in the phase shown.

#### 1.7.1 `eras`: era per shot, up to six per reel (Bangla H8, world H1)

v2 allowed one era per reel (two for time travel); B24 (letters over four decades) and N11 (three eras) failed on that
line alone, and Partition (B03) sits on a seam between keys.

```json
"eras": {
  "list": ["nostalgia", "y2k", "now"], "default": "now",
  "track": [
    { "shots": [0, 3], "era": "nostalgia", "year": 1978 },
    { "shots": [4, 4], "era": "nostalgia", "year": 1985,
      "in_shot": { "to": "now", "from_t": 0.2, "to_t": 0.9, "swap": ["table_phone", "wall_calendar", "curtain"], "grade": "blend" } },
    { "shots": [5, 7], "era": "now", "year": 2024 } ],
  "bridges": { "3>4": "time_skip", "4>5": "date_card" }, "hold": []
}
```

`list` ≤ 6 keys (the shortlist is their union); `track` maps shot ranges to an era and optional `year`; `in_shot`
allows one era change inside a shot (≤ 4 named pieces dissolve while the grade blends); `bridges` are `time_skip`,
`date_card`, `portal`, `memory`, `match_cut`; `hold` keeps one era's music or grade across the reel (a narrator's
present). **Rules:** the era filter runs per shot; a `year` on a boundary (1947, 1971) admits both packs; identity
rides on canon fields and the age curve; each shot's era enters the signature; v2's single `era` is a one-item list;
era locks apply per shot (a `war71` shot keeps its caps inside a comic time-travel reel).

#### 1.7.2 `setMotion`: the place itself rolls, pitches and sinks (A17; world H5)

N6 (a liner sinking) failed: A7 curves move light, water, fill, age and scale, never the set, and A6 `sink` works on
props, not places. Launch capsize, earthquake and storm-at-sea stories hit the same wall.

```json
"setMotion": {
  "frame": "world", "pivot": "keel", "rock": { "period": 2.4, "roll": 3, "pitch": 1 },
  "keys": [ { "t": 0, "roll": 0 }, { "t": 0.6, "roll": 9, "pitch": -4 }, { "t": 1, "roll": 16, "pitch": -12, "sink": 0.3 } ],
  "loose": "slide", "actors": "brace",
  "events": [ { "t": 0.55, "kind": "breach", "opening": "corridor_door" }, { "t": 0.8, "kind": "lights_fail" } ]
}
```

`frame: world` keeps the camera level and tilts the set (a listing ship seen from outside); `frame: set` bolts the
camera to the set so horizon and water tilt through openings (a cabin). `pivot`: `keel`, `centre`, `point(x,y)`.
`keys` take `roll`, `pitch` (degrees), `heave`, `shake`, `sink` (0–1 of set height); `rock` adds a periodic swell
(sea, launch, bad road). `loose`: props without a socket `slide`, `topple`, `float` or stay `fixed`; `actors`: `brace`
(lean, grab the nearest `grip`), `stagger`, `slide` (comic only). Events: `capsize`, `upend`, `quake`, `breach`,
`lights_fail`. **Solver:** closed form (T1): a slide is ½·g·sin(roll)·t² clamped at walls; water stays world-level;
`sink` lowers the set against the water, which enters through openings marked `floods_through`; actors and crowds on
the set inherit its transform. **Limits:** one per shot; roll ±30° in `set` frame; capsize and upend only in `world`
frame; ≤ 12 loose props. **Rules:** rule 38. Comic uses (a sitcom quake, cups sliding) are legal when nobody is hurt.
Contract P0; P1 2D in Phase 2, 3D in Phase 7; M.

#### 1.7.3 Grapples and carried bodies (A8; world H6)

A8's moves are strikes between bodies that stay apart, so wrestling (N17) failed, and with it kabaddi, a groom lifted
on shoulders, a rescue carry and a goal celebration. `combat` beats gain `move: "grapple"`; `binds` gain
`carry_person`.

| `grapple.kind` | For | Lowest intensity (§1.7.8) |
|---|---|---|
| `shoulder_ride`, `piggyback`, `hug_lift`, `cradle_carry`, `fireman_carry`, `drag` | celebrations, groom lift, rescue, the wounded | 0 |
| `lift`, `carry`, `throw`, `slam` | wrestling, comedy, action | 1 (soft targets, stars) |
| `tackle`, `pin`, `ankle_hold`, `chain_tackle` (≤ 6 defenders on one raider) | kabaddi, football, comic arrests | 1 |

```json
"combat": { "fighters": ["mango", "tiger"], "t": 0.1, "d": 0.8, "beats": [
  { "by": "tiger", "move": "lockup", "result": "hold" },
  { "by": "mango", "move": "grapple", "grapple": { "kind": "slam", "grip": ["waist", "thigh"], "lift": 0.35, "arc": "over_shoulder", "land": "mat" }, "result": "down_comic" },
  { "by": "mango", "move": "pin", "result": "count3" } ] },
"binds": [ { "kind": "carry_person", "who": ["cousin1", "cousin2"], "on": "groom", "grapple": "shoulder_ride", "t": 0.2, "d": 0.6 } ]
```

Phases: **attach** (hand sockets reach grip points `waist`, `thigh`, `shoulder`, `ankle`, `back`, `under_arms`),
**shared root** (the target's root is parented to the gripper; it plays a carried pose: `limp`, `struggle`, `stiff`,
`flail_comic`, `cheer`), **release** (closed-form arc), **land** (a `slam` contact-bus event). **Rules:** adults only
carry minors (never throw, slam or tackle); same-age minors may tackle in sport at intensity 1; outside comic register
the gripper's build must match or exceed the target's. One active grapple per shot. Contract P0; 2D Phase 3, 3D and
kabaddi Phase 7; M.

#### 1.7.4 `routine` and performer tiers (A18; world H7, Bangla H14)

N19 (seven dancers) failed on the 3D cap of four skinned rigs, faceless crowd cards and no choreography; B01 (six men
at a tea stall) on the same cap. Dhamail circles, holud troupes, school drill and sports celebrations need the same.

```json
"routine": {
  "performers": ["m1", "m2", "m3", "m4", "m5", "m6", "m7"],
  "grid": { "bpm": 124, "beatsPerBar": 4, "startBar": 0, "song": "pop_dance_01" },
  "formations": [ { "bar": 0, "shape": "v", "lead": "m4" }, { "bar": 4, "shape": "line", "transition": "weave" },
                  { "bar": 8, "shape": "rows2", "transition": "swap_pairs" } ],
  "moves": [ { "bar": 0, "beat": 1, "who": "all", "move": "pose_hit" },
             { "bar": 6, "beat": 3, "who": ["m4"], "move": "finger_heart", "others": "hold" },
             { "bar": 8, "beat": 1, "who": "odd", "move": "body_wave", "stagger": 0.125, "mirror": "even" } ]
}
```

≤ 8 named performers. Shapes `v`, `line`, `rows2`, `circle`, `wedge`, `diamond`, `column`, `slots[]`; transitions
`slide`, `weave`, `swap_pairs`, `spiral`, `burst`; moves from 11 §1.24's `dance_style` plus `pose_hit`,
`point_dance`, `body_wave`, `finger_heart`, `clap_circle`, `step_touch`. Slots are assigned by minimum total distance
(Hungarian matching) so members weave without crossing; cuts may snap to bars (song form, §2.7).

**Performer tiers** (T8, T14), chosen by projected height, never by the director:

| Tier | When | 2D | 3D | Per shot |
|---|---|---|---|---|
| Hero | close and medium | full rig | skinned, fingers, 7 mouths, spring chains | 2D ≤ 8 faced; 3D ≤ 4 |
| **Talk** (new) | figure 25–60% of frame height, talking or dancing | no fingers, 3 mouths | ≤ 4 k triangles, ≤ 20 bones, face texture, 3 mouths, shared atlas | 3D ≤ 4 more (≤ 8 named) |
| Crowd | faceless | cards, strips | VAT, impostors | ≤ 2 crowds |

**Decision:** the talk tier is provisional until the Phase-0 benchmark (item 9) measures 8 performers on SwiftShader
and Lambda; if it fails, 3D stays at 4 per shot and ensembles are covered by cutting. Ensemble voices use timbre
chains (§2.8 V6). Contract P0; routine and 2D in Phase 5, 3D talk tier in Phase 7; M.

#### 1.7.5 Overlays the cast can touch (A11; world H8)

N21's bull and bear could not push a chart, and N22's cloud icon could not leave the map and rain on the presenter:
overlays sat above the stage.

```json
"overlay": [
  { "id": "price", "kind": "chart", "chart": "line", "data": "script:price_series", "layer": "stage",
    "anchor": "wall_back", "illustrative": false, "sockets": ["line@0.6"] },
  { "id": "cloud1", "kind": "icon", "icon": "rain_cloud", "on": "map1", "along": "r_bay_to_dhaka" } ],
"binds": [ { "kind": "tug", "who": ["bull", "bear"], "on": "price.line@0.6", "win": "bull" } ],
"events": [ { "t": 0.6, "kind": "handoff", "from": "cloud1",
              "to": { "kind": "weather", "preset": "rain_local", "over": "presenter" }, "style": "pop_out" } ]
```

`layer: stage` draws an overlay item in the set's depth order (2D layer stack; 3D CanvasTexture plane, T5) and gives
it `sockets` and `surfaces` (a bar chart to climb, a pie slice to sit on). A `handoff` event turns an icon into a
prop, weather, creature, crowd or text (or back), moving along an arc to projected stage coordinates and cross-fading
within 12 frames; styles `pop_out`, `drop`, `morph`. **Rule 33 (amended):** with `illustrative: false` a push only
moves the chart to its next script value; free deformation needs `illustrative: true` and an "illustration" label.
Charts gain `candlestick`. Contract P0; P1 in Phase 5; M.

#### 1.7.6 Crowds that sit, climb, ride and drive (A1; Bangla H1–H3, world H9, H25)

Four Bangla reels lacked a seated crowd (jatra, Ijtema, cyclone shelter, a cricket watch party), one a stairwell of
hundreds, one a traffic jam; N2 a crew rowing on a moving ship.

| Addition | Pri |
|---|---|
| `posture`: `stand`, `sit_ground`, `sit_chair`, `sit_bench`, `squat`, `kneel_rows`, `mixed_seated`; states `seated`, `seated_cheer`, `seated_sway`, `rise`, `sit_down`; `rows` snap to mats, chairs, benches, steps | **P0** |
| `region: on(surfaceId)`: a crowd on a set or carrier surface (train roof, launch deck, truck bed, boat benches) inherits its motion incl. `setMotion`; state `row` | P1 (P0 by Eid if launch reels are planned) |
| `nav: pathId` with `queue: per_flight` and `lanes`; states `ascend`, `descend` (stairs, ramps) | P1 |
| `kind: vehicles`; pools `dhaka_traffic`, `highway`, `flotilla`, `convoy`; `formation: lanes`; states `jam`, `creep`, `honk`, `stream`, `cheer`. Hero vehicles ≤ 3 real props; mid-ring vehicle cards; far traffic strip | P1 |
| state `relay`: a held item visibly travels hand to hand along a line (≤ 40) | P2 |
| pools: `ghost` (translucent sari and dhoti cards, float idle) and seated pools (jatra audience, waz, iftar rows, classroom, cinema) **P0**; robots, runners, fans, insects, mice P1 | |

```json
"crowds": [
  { "id": "roof", "kind": "people", "pool": "dhaka_neighbours", "count": 30, "posture": "mixed_seated",
    "region": "on(roof.seats)", "formation": "rows",
    "keys": [ { "t": 0, "state": "seated" }, { "t": 0.6, "state": "rise", "ripple": { "from": "sheet_screen", "ms": 300 } } ] },
  { "id": "jam", "kind": "vehicles", "pool": "dhaka_traffic", "count": 24, "formation": "lanes", "lanes": 4,
    "keys": [ { "t": 0, "state": "jam" }, { "t": 0.85, "state": "creep", "speed": 0.05 } ] } ]
```

**Limits:** ≤ 2 crowds per shot (a vehicle crowd counts); ≤ 60 on a carrier; ≤ 3 visible flights. **Rules:** seated
sacred crowds follow rule 39; children never ride train roofs or truck tops (rule 22). Seated S, the rest M.

#### 1.7.7 `paints[]`, text effects and place morphing (A5, A7; Bangla H5–H7)

B11 exists to watch a picture appear under the brush; `writes[]` revealed text only. B25 needs letters that scramble
and a field that becomes an exam hall within one shot.

```json
"paints": [ { "id": "p1", "on": "tin_panel", "image": "rickshaw_peacock_03", "medium": "brush",
              "order": "strokes", "by": "alam.R", "t": 0.1, "d": 0.7, "then": "dry" } ],
"writes": [ { "on": "qpaper", "text": "প্রশ্ন ১", "medium": "print", "t": 0, "fx": [ { "t": 0.4, "kind": "scramble", "rate": 8 } ] } ],
"events": [ { "t": 0.35, "kind": "transform_set", "from": "dream_field", "to": "exam_hall_infinite", "style": "spread", "origin": "mishti", "d": 0.3 } ]
```

**Paints:** `medium` `brush`, `chalk`, `rice_paste` (alpana), `mehndi`, `spray`, `ink`, `crayon`; `order` `strokes`
(the image's ordered paths, exported by the 08 pipeline: outline → fills → details), `radial` (alpana from the
centre), `scan`, `fill_regions`, `dots`; `then` `dry`, `drip`, `smudge`, `wash_away`. Images pass the signage and
real-person filters (no real film stars on rickshaw panels). **Text effects** on grapheme clusters (T7): `scramble`,
`glitch` (≤ 2/s, linted), `melt`, `shuffle`, `redact`, `counter`, `flicker`; never on sacred text (rule 31).
**`transform_set`** (`spread`, `dissolve`, `fold`, `stretch`, `slide`) loads two set plans; actors keep screen position
and are re-seated on the target's nav graph; light and palette blend; in 3D the target loads at half detail until the
midpoint. One paint and one transform per shot. Paints P1, **P0 by mid-March** (alpana); effects P1 (Phase 1);
transform P1 (2D Phase 4).

#### 1.7.8 Tone as two axes (A14 rewritten; Bangla H4)

v2's one ladder (`gentle` → `comic` → `adventure` → `stylised` → `solemn`) blocked two P0-season genres: **ghost
comedy** (B02: horror limits were legal only at `stylised`, which forbids comic stings) and **heroic war action**
(B04: `war71` forced `solemn`, with no heroic payoff).

**Decision: two axes with named presets.** (1) Both failures are mismatches between how the audience should feel and
what may be shown; two extra rungs would patch these two, and the next mix (gentle-spooky kids' Halloween, comic-tense
heist, heroic sports final) would need a third. (2) Locks get simpler: an era, a sacred place or a minor caps **what is
shown** without banning **how it feels**. (3) The director still picks one preset name, so prompt cost is unchanged.
Size stays S.

| Axis | Values | Governs |
|---|---|---|
| `register` | `warm`, `comic`, `tense`, `heroic`, `grave` | stings, SFX, music mood, effect style (stars, sparks, ink, none), camera devices |
| `intensity` | 0 none · 1 slapstick · 2 impact, no injury · 3 decisive, implied | contact results, injury and death depiction, horror limits (from 2), weapon detail |
| `cap` | `{people, creatures, objects}` 0–3 | per-target ceilings set by locks |

Legal cells: `warm` 0–1; `comic` 0–2 (implied death is never a laugh); `tense` and `heroic` 0–3; `grave` 0 on people,
objects ≤ 2. Shots lower intensity, never raise it; register turns only along allowed paths (comic → warm → grave for
a tear-jerker; never grave → comic in a reel tagged `tragedy`).

| Preset | Register × intensity, caps | Status |
|---|---|---|
| `gentle` · `comic` · `adventure` · `stylised` · `solemn` | warm × 0 · comic × 1 · tense × 2 · tense × 3 (creatures ≤ 1) · grave × 0 (objects ≤ 2) | v2 levels, still parsed (T4) |
| **`spooky_comic`** | comic × 2 + horror dressing; creatures ≤ 1 | **new**: bhoot comedy (B02; S06's head turn at P0) |
| **`heroic_solemn`** | heroic × 2; people 0, objects 2 | **new**: war71 operations (B04): infrastructure explodes, faceless enemy, no death on screen, triumph music |

```json
"tone": { "preset": "heroic_solemn", "register": "heroic", "intensity": 2,
          "cap": { "people": 0, "creatures": 0, "objects": 2 }, "shots": { "7": { "register": "grave" } } }
```

**Locks (rule 29):** `war71`/`pak` army content forces `register ∈ {grave, heroic}` and `cap.people = 0`; places of
worship force `{warm, grave}` × 0; minors cap adult contact at 0; creatures ≤ 1 except documentary predation as a
cut-away.

#### 1.7.9 Soft objects in hands (A19; world H12–H13; 12 §4)

N20 (tie a tie) failed: cloth had four static states and hands had no wrap, loop or tuck. Sari, gamcha, lungi, dough,
knots and gift wrap fail the same way. A catalogue **step set** holds 6–10 drawn states per task per style, each with
a hand pose and contact sockets; `hands[].step` names the state a verb lands on. `soft.mode`: `steps` (swap on the
contact frame behind a smear frame), `cutaway` (cut to face or caption, return on the result) or `result` (puff or
whip to the end state). A13 verbs gain `wrap`, `loop`, `tuck`, `tighten`, `fold`, `knead`, `roll`, `pleat`, `drape`,
`tie`, `braid`, and solid and body verbs `chop`, `slice`, `peel`, `crack`, `whisk`, `rub`, `rinse`, `grate`, `swing`,
`climb_rope`.

```json
"pov": "fp", "soft": { "task": "tie_four_in_hand", "mode": "steps" },
"hands": [ { "t": 0.1, "hand": "R", "verb": "wrap", "on": "tie.wide", "step": "s2" },
           { "t": 0.35, "hand": "R", "verb": "loop", "on": "tie.neck_loop", "step": "s4" },
           { "t": 0.7, "hand": "both", "verb": "tighten", "on": "tie.knot", "step": "s7" } ]
```

**`cloth_action` (v3.1, 12 §4.5): the cheap default.** Most soft actions need three beats, not a step set:

```
cloth_action { id: sari_wrap | tie_tie | fold | knead | roll | knot | wring | hang | tear,
  beats: [start_pose, cover_beat, result_state],
  cover_beat: smear | morph | loop | cutaway | occlude | sprite_seq | baked_seq,
  loop_frames?: 6..12, sprite_seq?: {angle: front | 3q | side, frames: 8..24},
  result_state → cloth/prop state (folded, on_hanger, on_line, torn, draped), sfx: contact-bus names }
```

**Decision:** `cover_beat` defaults to `smear` (2D) or a shape-key `morph` (3D);
`cutaway` past 2 s; 6–12 frame loops for knead, roll, wring and a clothes line. **Step sets** (`soft.mode: steps`,
6–10 states) only for **tutorial-format** tasks (N20). **`baked_seq`** (Blender cloth baked to toon-lined frames; our
output) only for **5–8 hero actions** (sari pleats, dupatta, sheet on a line, flag, mosquito net, mattress cover) at
3 fixed angles; the camera solver matches an angle or falls back to `cutaway`. Every action emits contact-bus SFX:
sound does half the selling. **Respect:** dressing (sari, burqa) only on adults, never undressing; the cover beat
hides the body; sari uses the Bengali **aat-poure** drape unless the costume reviewer says otherwise. **Cost:** 2D keys
and loops 10–14 actions × 1–2 h; bakes 5–8 × 2–4 h (12 §4.4). Order: fold, knead, roll, knot, hang (Phase 4); then
tie, sari, wring, tear; then tutorials (tie, gamcha, lungi, shoelace, braid, gift wrap). Viscous matter
(batter ribbon, honey) is a P2 particle chain. Contract P0; P1 in Phase 4; M.

#### 1.7.10 Sound as the product (Sys 9; world H28; 12 §3)

N25 (ASMR beguni) works as a picture and fails as a product: synthesis reads fake at close-mic level.

```json
"sound": { "mix": "foley_first", "music": "none", "tier": { "contact": "recorded", "beds": "recorded", "fallback": "procedural_flagged" } }
```

Tiers: `procedural` (default; ZzFX, jsfxr, Tone.js); **`recorded`** (curated CC0 and our own recordings, catalogued with
licence, `mic` close/room/field, loudness and sync points); `owned_music` (sung material, D1). `foley_first` drops
music, lifts contact SFX, normalises loudness and forbids sudden loud transients.

**Recorded tier (v3.1).** Generic layers: ~200 curated **Freesound CC0** files (390,114 CC0 sounds), each with a
receipt. Bangla sounds have no CC0 source, so **one owned kitchen session** (~2 h, a phone, ~60 takes): boti chop,
shil-pata, phoron in mustard oil, karahi fry, pressure-cooker whistles, tea pulled from a height, muri crunch.
Sources: §3.4; close-mic quality is a build-audit question (§8). Field P0; tier P1 (plumbing Phase 1, library on the
pipeline track).

#### 1.7.11 Smaller additions reserved in the same pass

P1: event `erode {region, into}` for bank erosion and landslides (Bangla H9; by May, Phase 4); curve targets
`ui.<atom>.value` for HUD bars and timers (world H16; Phase 5); `screens[].piece` may be a wall or sheet lit by a
projector beam (Bangla K16; Phase 5). P2, Phase 8: curve `material {from, to, direction}` for petrify, gild, rust
(world H10); shot `worldScale` (A20; world H11, H29); `pass_chain` with moving agents and spring cloth with corner
sockets (world H14–H15); costume slot → prop handoff and speech from a detached part (Bangla K17–K18).

### 1.8 Ability pairs (combination debt)

Three round-2 misses were untested pairs (overlays × actors, scale × effects, crowds × carriers). **Decision:** the validator tests hold a 20 × 20 matrix of A1–A20; each cell is **combinable** (with one
benchmark shot) or **refused** by the validator, and the director is told. v3's contract makes these combinable from
the start: A1 × A9 (seated rows), A1 × A10 × A17 (crowds on moving, tilting carriers), A11 × A8 (binds on stage
overlays), A8 × A8 (grapple in a bind), A17 × A6 (sinking sets), A18 × Sys 9 (routine on song form), A5 × A7 (paint
during a transform). Refused until measured: 3D VAT crowds × A17 roll on CPU; 3D routine × live feed in one shot.

---

## 2. Master inventory

P0 is written out; P1/P2 are counted and referenced. Unchanged v2 content is summarised with its source; **(v3)**
marks additions.

### 2.1 Place system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Place recipes | 38 | ~70 (**v3:** shelter, post office, jatra stage, factory, assembly line, concert stage, labour lines, court) | ~40 (**v3:** liner, museum, launch pad, deep-sea vent, arena, workshop, refugee colony; gated camp, Ijtema) | 02, 11 |
| Art parts (A–L) | ~120 | ~150 | ~190 | 02 §7.3 |
| Water | 2D cut, foam, float, rising | 3D clip, underwater; **erode** | — | A6 |
| **Set motion (v3)** | contract | 2D roll, pitch, sink, quake; 3D | — | §1.7.2 |
| Surfaces | roof, bench, bed, rickshaw seat; **mats, chairs, steps as crowd rows** | branches, bridges, battlements; **carrier decks and roofs** | wall crawl | A9 |
| Crowd cards | 8 bodies × 4 states × 5 pools; **sit cards per pool; ghost and seated pools** | 3D VAT; soldiers, fans, mourners; **vehicles, robots, runners, insects** | zombies | A1, §1.7.6 |

**P0 recipes (38)** and modifier values as v2 (02 §1–7): 4 natural, 11 built outdoor, 15 interiors (incl. `lockup`,
`launch_cabin`), 4 vehicles, 4 fantasy, filter `memory_flashback`.

**(v3) Bangla place content.** `cyclone_shelter`: a school shell on pillars with a ramp, cattle tethered below,
floor-seated families upstairs, a signal-flag pole outside (P1, **by April and September**). `post_office`: grille
counter, pigeon-holes, red box, scale, stamps, money-order forms, era swaps 1970s–now (P1). `jatra_stage`: open-air
platform in a school field, painted flats, petromax lamps, harmonium-dhol corner, audience on straw (P1, **winter**).
`ijtema_ground`: tiled hessian canopy over mats, far strips, loudspeaker poles, pontoon bridge as a walk surface (P2,
gated, January if the owner adds the slot). `factory_floor` + `stairwell` with a flight-by-flight nav graph, and
`labour_lines` (tea-garden row houses): P1.

### 2.2 Character system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Drawn parts per style | ~150 | ~120 + 3 garments per world pack | ~80 | 03 §7.4 |
| Archetypes / roles / professions | 33 / 8 / 4 | ~15 / 14 + **(v3)** CPP volunteer, fire warden, garden babu, jatra king, villain, bibek, Baul, Sufi fakir / ~25 | ~5 / 1 / ~6 + wrestler | 03, 11 §4, §8.7 |
| Hands | 21 shapes + 5 grips | 11 + 5 grips | 4 | 11 §5 |
| Rig | v2 rig incl. spring chains; **horror limits (A16b) promoted to P0** | back view, seat IK, chibi, `cartoon_stretch`; **3D talk tier; carried pose family** | sign-language hands | 03 §6, §1.7.3–4 |
| Cast fields, states | `voice`, **`timbre`**, `minor`, `role`, `canon`, **`tier`** | `wet`, `muddy`, `bandaged`, `holud_smeared`, `torn`, **`stained`**; `dialect`; `fit` | — | A16c |

P0 parts, costumes (v1's 29 + nurse, YouTuber, delivery rider, umpire) and archetypes are v2's (03 §4.2, 11 §8.7).
**Decision:** horror limits are S cost and two P0 bhoot reels need them (S06, B02); legal from intensity 2, so
`spooky_comic` can use them. **(v3) costumes:** jatra king (gilt crown, stage make-up), villain (painted face, wig as a
detachable part), bibek (white robe), winter P1; CPP vest with megaphone, fire-warden armband with text slot, tea
basket with forehead strap and `stained` hands, P1. **Respect fix:** 03 lists Baul under "Beggar / *fakir*". v3 splits
that row into **Baul** (spiritual musician: ochre or white robe, ektara, long hair), **Sufi fakir** (patched robe,
tasbih) and **beggar** (patched clothes, bowl; no ektara or spiritual dress), all P1 (rule 47). 03 should be
corrected to match.

### 2.3 Creature system

As v2 (04, 09 §1): six P0 body plans + object face kit; ~110 P0 parts with jaw and tongue; 45 P0 creatures and 3
kits; six speech modes; Shobhajatra puppets P0 by mid-March. **(v3):** card pools for insect columns, mice and robots
(P1); goat-on-roof, hens-in-basket and cattle-below poses for floods and cyclones (P1).

### 2.4 Prop system

~160 P0, ~265 P1, ~170 P2 props; 25 base and ~40 `timeless` parts; 15 states (+ `painting`, `write-on` P1); v2's P0
list stands (05 §10d plus cricket kit, placards, banners, balloons, laundry line, ring light, delivery box, cloth
states; brush and pot P0 by mid-January). **(v3) P1:** signal-flag set, megaphone (`device` voice), projector with
beam, latai, petromax lamp, tea basket, fire-warden kit, talk-show desk, `cloth_action` keys and loops, 5–8 baked
hero cloth sequences, tutorial step sets (§1.7.9); toon explosive charge
(war71, gated, `heroic_solemn` only). **(v3) P2:** lunar lander, rover, submersible (a sci-fi vehicle family that also
gives interior shells), championship belt, wrestling masks, foil blanket, dew drop, time device, dial safe, music box.

**Round-1 gaps v2 dropped (AUDIT-2-world §3), restored:**

| Group | Items | Pri |
|---|---|---|
| Siege and voyage kit (G22) | ballista, trebuchet, siege tower, battering ram, scaling ladder, spyglass, diving helmet | P2 (siege P1 with `medieval_europe`) |
| Stunts (G30) | rope descent, vine or rope swing, drop from above, dive off a vehicle, wall run, top-rope dive; rope as a catenary | P2 |
| Lens flare, breath fog (G37) | flare by light and lens; breath puffs; visor and glass fog | P1; breath fog **P0 in winter packs** |
| Mass projectiles (G39) | arrow volley, broadside, water-balloon barrage, **flower-petal shower**: instanced emitter on arcs, impacts on the contact bus | P2 (petal shower P1, weddings) |

### 2.5 Camera, POV, screens and formats

Camera axes, POVs, bridges, FP hands, 12 P0 screen kits, feeds, show-in-show and panels are v2's (06, A3). **(v3):**
era bridges (`time_skip`, `date_card` P0; `portal`, `memory` P1); talk-show show-in-show and projector feeds (P1);
stage-layer overlays, `handoff`, candlestick charts and HUD curves (P1); game telegraphs (P2); five P1 formats:
**tutorial** (step strip + A19), **music video / dance challenge** (song form + `routine`), **ASMR / satisfying**
(`foley_first`), **heist** (panels + blueprint route), **trailer** (title cards on beat markers): 34 formats in all.

### 2.6 Motion and acting

v2's locomotion, ~60 P0 actions, bind templates, creature templates, combat scheduler, lip-sync and cricket moves
stand (07, A8, 11 §3). **(v3):** grapples (§1.7.3), `routine` (§1.7.4), new crowd states (§1.7.6); actions tea
plucking, police hand signals, jatra gestures, fire-breathing (P1); stunts (P2); sung-vowel lip-sync if D1 allows.

### 2.7 Effects, lighting and sound

| Group | P0 | P1 / P2 |
|---|---|---|
| Effects (~65 P0) | v2's set, variants by **register**; **breath fog** in winter | **v3:** lens flare, visor fog, petal shower, glitch (P1); volleys, viscous, material spread, world scale (P2) |
| Lighting | 7 times + monsoon + load-shedding; light ladder | gobos, non-blue horror light, indoor weather, recap grade; **moving spotlights and lasers** within rule 24 |
| SFX | ~150 + contact bus; **events `slam`, `set_creak`, `slide`, `paint_stroke`** | sport and world foley; **recorded tier: ~200 CC0 files + one owned kitchen session (§1.7.10)** |
| Beds and music | 7 beds + walla; 6 Bangla moods | v2's P1 set; **jam horns, storm shelter, mela; song form, modern moods** |

**Song form (v3).** A procedural track exposes `{bpm, bars, sections (intro, verse, pre, chorus, drop, bridge,
outro), markers}`; the director cuts on markers and `routine` keys to bars.

**Modern moods (v3, P1, procedural, world H22).** **Pop / dance-pop** (four-on-the-floor, claps, synth bass, plucks,
vocal-chop synth; 100–128 BPM; I–V–vi–IV with a pre-chorus riser). **EDM** (supersaw, sidechained pads, riser,
8-bar build, one bar of silence, drop marker; 124–130 house, 140–150 half-time). **Hip-hop / trap** for Bangla rap beds
(808 sub, triplet hi-hat rolls, snare on 3; 70–90, felt at 140). **Rock** in the Bangla band style (amp-simulated power
chords, bass, live kit; 110–150; fills at section ends). **Lo-fi** exists (11 §6); v3 adds a study variant with a
rain bed. Doo-wop, musical theatre and Norse drone are P2. All originals (rule 21), imitating no named song or artist.

### 2.8 Voice (System 11)

v2's V1–V12 stand (presets, chains, supplier with retry/timeout/fallback/cache, line mixer, speaker signal,
distinctness, mimic, dialect, narrators, singing, creature voices, canon lock; 09 §1–2, A4). **(v3) changes:**

| # | Change | Pri |
|---|---|---|
| V2 | chains for megaphone, loudspeaker PA, projector room | P1 |
| V6 | **timbre chains** (formant, breathiness, nasal EQ, rasp, age filter). **v3.1 distinctness:** two cast members must differ by **base voice**, or by **formant ≥ 6% and pitch ≥ 2 semitones and rate ≥ 8%** together; listener test B sets the final numbers. v2's "pitch within 5%" is void: pitch alone sounds like the same man. ≤ 6 speakers | **P0** (Phase 1) |
| V7 | director rule: the mimicked voice must be heard genuinely earlier | P0 |
| V8 | **language policy:** where no licensed voice exists (Rohingya, Chakma, Sadri), native recordings with Bangla captions, or a Bangla voice tagged "speaks X"; never accent imitation; reviewed packs only (rule 49) | P2, gated |
| V9 | `declaim` register with a PA chain for jatra and stage | P1, winter |
| V10 | **singing = owned recorded phrase library** (below); no AI singing of Bangla words; budget is D1 | P1 |
| V13 | **native-listener gate** (below): no preset is frozen or used in a paid reel until it passes | **P0** (Phase 1) |

**Licensed suppliers (v3.1, 12 §1; prices 2026-12-17).** One reel ≈ 1,000 billable characters or 60 s (to measure).

| Supplier | Bangla voices | Accent | Cost per reel | Free allowance | Role |
|---|---|---|---|---|---|
| Azure Neural | **4, the same as Edge**: Pradeep M, Nabanita F (bn-BD); Bashkar M, Tanishaa F (bn-IN) | BD, IN | $0.015 | ~500 reels/month | narrator; only native BD male |
| Google Chirp 3 HD | **30** (16 M, 14 F) | IN | $0.03 | ~1,000 | ensembles (only licensed 6+ men) |
| Google WaveNet, Standard | 4 + 4 | IN | $0.004 | ~4,000 | cheap fallback |
| Gemini 3.8 Flash TTS | the same **30**; style prompts; ≤ 2 speakers per call | IN | ≈ $0.014 (≈ $0.027 from 2027) | free tier trains on data: paid only | prompted age and mood (untested) |
| Sarvam Bulbul | **37** (3 Bengali-recommended + v4 personas) | IN | ≈ $0.023 | — | candidate; terms unread |
| Indic Parler-TTS | 6, prompt-described | IN | ≈ $0.001–0.005 self-hosted | — | **Apache-2.0**, gated |
| ElevenLabs v3/v4 | library, voice design | varies | $0.08 | — | canon heroes only, if at all |

Dropped: Polly (no Bengali), PlayHT (closed). Drafts only: Edge TTS (no commercial licence), Piper `bn_BD`,
AI4Bharat. Every row but ElevenLabs is free to ~500 reels a month. Mix and cut-over date: owner decision D4.

**Six men in one reel (casting recipe, P0).** Narrator: Azure `bn-BD-Pradeep`. Hero and villain: two Chirp men far
apart in depth. Father and grandfather: one Chirp voice, the grandfather with an age chain (−1.5 st, formant −4%,
slower, slight tremolo). Kolkata cousin: Azure `bn-IN-Bashkar`. Boy: always from a **female** base (+1–2 st, formant
+6–8%, faster; a male base gives a chipmunk), short lines. Six men from 4–5 base timbres and 1–2 chains. Chirp reads
Indian Bengali, hence D10; if listeners refuse it, use Gemini, Parler or Sarvam, or **owned timbres**: 8
Bangladeshi actors × 15 min with AI consent (≈ $400–800 once), converted with RVC so TTS supplies only words and
prosody (P1).

**Chain limits (12 §1.4).** Resample (pitch + formant): ±2 st for people, ±5–8 for ghosts and creatures. Rubber Band
with formant preserved: ±3–4 st before it smears খ, ঘ, ঠ. Formant alone: ±8–10%. Chains add no emotion; that comes
from the supplier. Child voices are the weakest output (owned child library with guardian consent: P2).

**Voice-conversion ethics (rule 34).** RVC and IndicF5 targets only from voices we commission with written consent
naming "AI voice model, synthetic speech, commercial social video, unlimited term" (an IP assignment covers the
recording, not the likeness); the consent PDF sits beside the model hash, and a preset without one fails validation;
never a celebrity, politician, reciter, sound-alike or a viewer's voice.

**Listener gate (V13, 12 §5).** 16 native listeners (8 Dhaka, 3 Chattogram, 2 Sylhet, 3 Kolkata or diaspora), ~25
min on phone earphones, paid by bKash: **≈ $70–140**; hidden human reference and low anchor. Pass: **A** MOS ≥ 3.5
and within 0.4 of the raw base; **B** ≥ 85% "different" on every intended-different pair; **C** intended age and
gender top answer ≥ 60%; **D** for Dhaka characters, Bangladesh ≥ 60% or "OK for Dhaka" ≥ 70%; **E** each red flag
(robotic, chipmunk, foreign, mocking) < 10%. A free pre-screen (ASR round-trip, speaker embeddings) halves the clips.
Re-run when a supplier changes model version.

**Singing (V10, 12 §2).** No synthesiser sings Bengali; Udio disabled downloads; Suno Pro output is usable but
probably not ownable, so never for canon themes. **Decision:** an **owned phrase library**: `baul_phrases` (30 × 2
tempi), `kids_songs` (8 originals), `wedding` (12), `lullaby` (6), `bhatiyali` (6), `chant` (12 originals),
`nonverbal` (40: la-la, alap, hum, ulu-dhvani); dry stems tagged with tempo and key, under a release covering
recording, composition and AI processing; fit by ±2 st and ±10% tempo, else record more. AI music only for one-off
instrumental beds, with a receipt. **Repertoire:** Lalon, Tagore and anonymous folk are public domain (new recordings
only); **Kazi Nazrul Islam is protected until about 2036: never use Nazrul**; "Amar bhaiyer rokte ranga" is
protected: write an original chant.

### 2.9 Text and type

As v2 (six OFL Bangla fonts, caption spec, Bangla digits, grapheme-safe type-on, chalk mask, own placard lettering P0
by mid-January, world scripts P1/P2, signage filter). **(v3):** text effects (P1); `paints[]` (P1, P0 by mid-March);
Chakma and Myanmar Noto fonts in the shaping fixture, P2, only inside reviewed community packs; Korean, Khmer and
Mongolian fonts with the new packs.

### 2.10 World content

Mostly P1/P2. One pack ≈ 35 drawables × 4 styles, about three per M; art in reading order, headwear first (11 §0).
v2's 23 packs, 6 non-fiction kits, 7 sports, ~35 professions and 22 moods stand (11 §1–6).

**Decision (v3):** "any era" needs packs outside Eurasia. Eight are added, **P2** unless argued, each needing a **named
cultural reviewer before any art** (rule 50). AUDIT-2-world also argues **Ottoman/Safavid** at P1 for Islamic-history
reach; it is a P1 candidate ranked with Joseon by analytics (§7.2 #4).

Columns follow 11 §1.1, merged (motions and ambience per 11 §1.24, §6); verify every font at download.

| Pack (key, years, pri) | Costume | Places | Props, creatures | Look, music, font | Rules |
|---|---|---|---|---|---|
| **Mesoamerica** `mesoamerica` (`aztec` 1325–1521, `maya_classic` 250–900) · P2 | tilmatli cloak, maxtlatl loincloth, huipil and wrap skirt, sandals, ear spools; feather headdress for nobles and priests only (never a Plains war bonnet) | lake city on causeways, chinampas, twin-shrine pyramid, market of mats, ball court; Maya: jungle pyramid, stelae, cenote | cacao beans (currency), feather fan, metate, codex, copal burner, clay whistle, conch; jaguar, quetzal, macaw, turkey | turquoise, cochineal red, maize yellow; huehuetl and teponaztli drums, clay flutes, rattles (not Andean panpipes); Noto Sans Mayan Numerals | sacrifice never shown or implied; deities as carvings only; no "savage" framing; Day of the Dead is modern, not Aztec |
| **Andes** `inca` (1438–1533) · P2 | unku tunic with tocapu squares, yacolla mantle, acsu wrap dress with tupu pin, llautu headband; no chullo cap (later) | terraces, fitted-ashlar citadel with trapezoid doors, rope bridge, storehouses, Inca road, reed boats | quipu, aryballo jar, kero cup, foot plough, sling, pututu conch; llama, alpaca, vicuña, condor, guinea pig, puma | stone grey, terrace green, textile red; crisp high light; quena, antara panpipes, wankara drum (no charango: post-conquest) | living Quechua and Aymara cultures: reviewer; no "lost civilisation" framing |
| **West Africa** `sahel_empires` (Mali, Songhai, 1235–1591) · P2 | grand boubou, wrapper, indigo cloth, turban, headwrap, trader's veil, gold jewellery | mud-brick city with toron-studded walls, mosque exterior (rule 4), scholars' courtyard, Niger port with pirogues, salt caravan in dunes | salt slabs, gold dust, cowries, Arabic manuscripts, kora, balafon, calabash; camel, horse, hippo | laterite red, indigo, gold, dust haze; kora, balafon, ngoni, talking drum in 12/8; Amiri for manuscript cards | Islamic rules 1–6; the griot is a historian, never comic; real rulers only in history formats (rule 26) |
| **Southern Africa** `great_zimbabwe` (c. 1100–1450) · P2 | wrapped cloth and leather, copper and gold beadwork, ankle rattles | mortarless stone walls with chevron bands, conical tower, hilltop enclosure, daga houses, cattle kraal; coast trade port (add-on) | soapstone birds (display only), glass beads, celadon sherds, mbira; cattle, leopard, baboon, fish eagle | granite grey, savanna gold; mbira, hosho shakers, ngoma drums, interlocking patterns | never suggest outsiders built it; the bird is a national emblem (rule 44) |
| **Mongol steppe** `mongol_steppe` (1206–1368) · P2 | deel wrap robe and sash, fur-trimmed peaked hat, upturned boots, lamellar (tone-gated), quiver | ger camp, open steppe with ovoo cairn, relay station, river crossing, walled trade city | composite bow, ger felt, urga lasso pole, paiza tablet, saddle; horse herds (A1), Bactrian camel, yak, eagle | sky blue, grass green, felt white; morin khuur, tovshuur, drum (throat singing waits on D1); Noto Sans Mongolian (vertical, T5) | no "horde" framing; rulers generic; conquest at intensity ≤ 2 or `grave` |
| **Joseon Korea** `joseon` (1392–1897) · P2, first P1 candidate | hanbok: jeogori and chima, baji and po coat; gat horsehair hat for scholars; braid with daenggi ribbon | hanok with tiled roof, palace courtyard, thatched village, market street, temple gate (rule 2) | onggi jars, brush and inkstone, hangul books, folding screen, jige A-frame, gayageum; magpie, folk-painting tiger | dancheong green and red, celadon; gayageum, haegeum, daegeum, janggu cycles; Nanum Brush Script, Gowun Batang | sageuk parody is the likely use: no real kings; imitate no specific drama (rule 36) |
| **Khmer / Angkor** `angkor` (802–1431) · P2 | sampot wrap, sbai shawl, tiered crowns for dancers and royals, collar jewellery, rank parasols | temple-mountain with lotus-bud towers, moat and naga causeway, relief gallery, baray, stilt houses, paddies | palm-leaf manuscripts, gong, ox-cart, howdah; elephant, macaque, buffalo, naga as carving only | sandstone, jungle green, saffron, humid gold haze; pinpeat ensemble (roneat, kong vong, sralai, skor); Moul, Noto Serif Khmer | living Buddhist site and on Cambodia's flag: never comic destruction (rules 2, 44); classical dance never parodied |
| **Polynesia** `polynesia` (voyaging, c. 1000–1800) · P2 | tapa wraps, pareu, lei, shell and bone necklaces, fibre skirts; chiefs' feather cloaks display-only | double-hulled voyaging canoe at sea (A17 `rock`), outrigger, atoll lagoon, volcanic island, houses on stone platforms, marae (rule 4) | paddle, matting sail, bone fishhooks, poi pounder, coconut; turtle, humpback, frigatebird, reef school (pig P2, rule 19) | lagoon turquoise, black sand, star-field nights; pahu and slit-log drums, ipu, nose flute; chant sacred, so instrumental only | tatau and moko are personal: never decoration; haka never comic or performed by outsiders; imitate no famous film |

Joseon is the first P1 candidate (K-drama reach; sageuk parody needs only this pack); promote it if analytics confirm.

---

## 3. Cross-cutting rules

### 3.1 Era ladder and contract

The catalogue stores years; the director uses an enum mapped to years. **v3:** a reel lists up to six eras and the
filter runs per shot (§1.7.1); generic parts default to `timeless` and pass every filter; only technology defaults to
`now`. A pack has **9 columns**: costume (headwear first), places, props, palette and grade, motions, music, ambience,
title font (+ voice style and `script`), tone preset.

| Era key | Years | Signature | Grade | Tone preset | Pri |
|---|---|---|---|---|---|
| `folk_timeless` | none | huts, palace, prodip, palki | storybook | gentle | P0 |
| `ancient` | to 1200 | terracotta viharas, palm-leaf manuscript | terracotta | stylised | P2 |
| `sultanate_mughal` (+ `mughal_court`) | 1200–1857 | domes, jali, jama, palki, hookah | jewel gold | stylised | P1 |
| `colonial` | 1757–1947 | zamindar bari, steam train, gramophone | sepia | stylised | P1 |
| `pak` | 1947–1970 | Nastaliq signs, Jinnah cap, hurricane lamp, radio | B&W + red | solemn (1952) | **P0 in Feb**, else P1 |
| `war71` | 1971 | bunkers, lungi-gamcha fighters, faceless army | desaturated + grain | solemn or **heroic_solemn** | **P0 in Mar, Dec**, else P1 |
| `nostalgia` (↔ `retro_80s/90s`) | 1972–1999 | tin-shed, cinema hall, baby taxi, B&W TV | warm faded | comic | P1 |
| `y2k` | 2000–2009 | cyber café, Nokia, CRT | slightly green | comic | P2 |
| `now` | 2010– | high-rise, metro, smartphone | clean | by genre | P0 |
| `future` (+ `cyberpunk`, `space_opera`) | 2040+ | green towers, neon, air taxi | cyan / neon | comic–stylised | P1 |
| World keys | 11 §1.0 + §2.10 | 23 + **8 (v3)** packs; `ottoman_safavid` P1 candidate | per pack | per pack | §2.10 |

**Rules.** 10–20 signature parts per era once `timeless` exists; grade plus overlay is the cheapest era signal;
`memory_flashback` is a filter, not an era; a `year` on a boundary admits both packs (Partition, 1947); real rulers are
generic and regime insignia never drawn (rules 26–27).

### 3.2 Overlays and the calendar track

Region and festival overlays are data (01 §3.1–3.2) and set the crowd pool. Regions: **P0** `village_generic`,
`dhaka_modern`; **P1** `old_dhaka`, `river_char`, `sundarbans`, `sylhet_tea`, `chittagong_coast`, `kolkata`,
`diaspora_gulf`, `diaspora_london`, `haor`; **P2** `north_bengal`. **v3:** `hill_tracts_indigenous` leaves the region
list and becomes **community packs** (rule 49).

Each seasonal pack ships **one month before its date** with a stated fallback (v2 decision). Lunar dates move about 11
days earlier each year; check before planning. Rows marked **(v3, owner)** are proposed slots the owner confirms
(§7.1 D5).

| Season (2027) | Date (approx.) | Ready by | Pack | Fallback if the ability is missing |
|---|---|---|---|---|
| Winter pitha, wedding, holud, **jatra (v3)** | Nov–Feb | now | `winter_pitha`, `gaye_holud`, `wedding`, `jatra` | guest strip, two-person gate; jatra with chant instead of song |
| **Shakrain kites (v3, owner)** | ~14 Jan | mid-Dec | `shakrain` (Old Dhaka roofs, latai, fire-breathers) | kites as tracked props cut between roofs |
| **Bishwa Ijtema (v3, owner, gated)** | January (verify) | December | `ijtema` (canopy, pontoon) | far strips and rows from behind |
| Ramadan | ~8 Feb | ~8 Jan | `ramadan` | prayer rows as a far strip |
| Ekushe | 21 Feb | 21 Jan | `ekushe` + `pak`, Shahid Minar, placards, prabhat feri | pre-lettered placards, far crowd, narration |
| SSC exams | Feb–May (verify) | Jan | `exam_season` | — |
| Eid ul-Fitr | ~10 Mar | ~10 Feb | `eid_fitr` + **launch home-going (v3: crowd on deck)** | panjabi as a shop prop; standing deck crowd |
| Independence Day | 26 Mar | 26 Feb | `independence` + `war71` (`heroic_solemn` allowed) | radio voice and silhouettes |
| Pohela Boishakh | 14 Apr | 14 Mar | `boishakh`, puppets, **alpana by `paints[]` (v3)**, kalboishakhi | puppets static; alpana as a finished decal |
| **Cyclone season 1 (v3)** | May | April | `cyclone` (shelter, signal flags, CPP volunteer) | school building as shelter |
| Eid ul-Adha | ~16 May | ~16 Apr | `eid_adha` (no sacrifice shown) | cow at a post |
| Monsoon, floods, **erosion (v3)** | Jun–Sep | May | `monsoon`, `haor` | ankle-height flood overlay; bank collapse as a cut |
| Durga Puja | Sep–Oct (verify) | month before | `durga_puja` (murti display-only) | static crowd |
| **Cyclone season 2 (v3)** | Oct–Nov | September | `cyclone` | as season 1 |
| Victory Day | 16 Dec | 16 Nov | `victory_day` + `war71` | as Independence Day |

Biju and Sangrai (mid-April) join only if the owner approves community reels and a reviewed pack exists (rule 49).

### 3.3 Respect and safety rules

Each rule is data (a tag, flag or validator), not only prompt text. Rules 1–42 are v2's in short form (sources in 01–11,
09 §5 and §8); **43–50 are new**; amendments are marked.

| # | Rule (short) | Enforced as |
|---|---|---|
| 1–3 | Prophets and Sahaba never drawn (light, back view, calligraphy card); deities only as display-only murti; heaven and hell abstract | `sacred_presence`, `sensitive` |
| 4–8 | No comedy, horror, combat or possession in places of worship; azan low, never cut for a joke, no found recordings; Kaaba only at a distance; Bonbibi in folklore tone; religious markers never mark villainy | tone lock, camera ≥ WS |
| 9, 28 | Skin never encodes good or bad; class by setting; no religion as villain; dialect never the joke; no caste insults; social issues never punchlines; hijra characters with dignity | critic + checks |
| 10 | **(amended)** Indigenous and minority dress, script, language and music only from **reviewed community packs** (rule 49) | culture gate |
| 11 | 1971 and 1952: silhouettes, no gore, faceless army; symbols and maps accurate, never comic or stood on | era lock + caps |
| 12–21 | Fictional politicians, parties, channels, brands, clubs; generic landmarks where misuse is possible; weapon detail by intensity; no realistic blood; cigarettes villain-only P2; disabled characters in everyday roles; pig P2; PIN dots only; festival and national songs never reproduced; **(v3.1) no Nazrul or post-1966 composers' songs without a licence** | filters, params |
| 22 | **Children (amended):** `minor:true`; adults never strike a minor; no child victims in horror, possessed children, drowning or injurious falls; bullying only when resolved; no child-marriage, dowry, body or skin jokes. **v3:** an unharmed child in wartime danger is allowed at `grave` or `heroic`; never in water peril in disasters; never on train roofs or truck tops; adults may carry, never throw, slam or tackle a minor | shot validator |
| 23–25 | No under-13 targeting; flashes ≤ 2/s by our margin, no full-screen red, glitch ≤ 2/s; captions burned in, never red vs green alone | publish step, linter |
| 26–27 | Living people never drawn or named; historical figures only in history formats, reviewed; world rulers generic; no regime insignia | blocklists |
| 29 | **Tone (rewritten):** two axes and caps (§1.7.8); intensity lowered per shot, never raised; register turns only as allowed | validator + variants |
| 30–31 | Signage filter on every string **and painted image**; sacred text only verified, never on the floor, in comedy, erased, particle-ised **or text-effected** | pre-render check |
| 32 | No disputed border as fact; Bangladesh and 1971 maps accurate and reviewed | map review |
| 33 | **(amended)** Charts use script data with a source line; a pushed chart moves only to script values unless `illustrative` and labelled | overlay validator |
| 34–35 | Voices: no cloning of real people, ±6 semitones for people (ghosts and creatures ±8), no synthetic recitation, ≤ 2 intelligible at once, **mimicked voice heard first**; **(v3.1) conversion targets only commissioned voices with written AI consent stored with the model (§2.8)**; possession: one controller, ≤ 2 per shot, never a minor or in worship | voice, A2 validators |
| 36–37 | Canon and pack designs original, imitating no broadcast cartoon or famous film; Bangla romance uses the tender set | review, templates |
| 38 | **Disasters (amended):** `grave`; no comic floating; drowning by absence; **capsize, sinking and quake shots end before people are in the water or under debris; real launch and factory disasters only as unnamed `tragedy`** | A6, A17 + tone |
| 39 | **Sacred crowds (amended):** jamaat, puja, funeral, Ijtema, 1971, protest review-gated; no laughs or stings; prayer rows and **seated congregations** from behind or wide | crowd validator |
| 40–42 | Sensitive beats warn before render; "AI info" label on; **(amended)** gated reels reviewed by the owner's checklist, **community and world-culture packs by a named external reviewer**; Shobhajatra name a text slot | publish step |
| **43** | **Advice.** Reels tagged `finance`, `health`, `legal`: no personal recommendations; a "not advice" card ("এটি পরামর্শ নয়") ≥ 2 s; figures only from the script with a source; no real tickers, banks or apps; no promised returns, cures or dosages; health reels end with "see a doctor"; never for children | format validator |
| **44** | **Real flags and national symbols** (incl. emblems such as the Angkor silhouette, the Zimbabwe bird): only in factual history, sport and news-explainer formats, drawn to a verified spec; never altered, comic, burnt, on the ground or worn for a joke; separatist and disputed flags never; otherwise generated fictional flags | asset tag |
| **45** | **Refugees and humanitarian crises.** Ordinary life and agency first; no pity framing or donation calls; no aid-agency or UN logos; no political claims beyond sourced script facts; the violence that caused flight is referred to, never shown; never comic; generic camp locations; rule 22; review-gated | `humanitarian` gate |
| **46** | **Communal violence.** Never shown as action; nobody identified by religion through dress or markers during violence; aftermath by absence (a burnt door, a returned key); no desecration of any faith's symbols; rescue and friendship across communities allowed; real incidents only in sourced history formats; `grave` × 0 | `communal` gate |
| **47** | **Baul, Sufi and other spiritual practitioners** are artists and seekers, never beggars, madmen or comic figures; separate costume rows (§2.2); akhra and mazar follow rule 4; no drug stereotypes; a con-man "pir" plot targets the con, not the practice, and is reviewed | role tags + critic |
| **48** | **Indigenous peoples and displacement.** Communities named by their own names (Chakma, Marma, Garo/Mandi, Santal …), never pejoratives; never exotic, primitive or comic; jum farming never "backward"; festivals not exotic backdrops for Bengali leads; displacement history (Kaptai dam, land conflict) only as sourced facts at `grave`, reviewed | culture gate + critic |
| **49** | **Community packs: reviewed or refuse.** A reel centred on a community outside the Bengali mainstream (Rohingya, CHT peoples, tea-garden communities, Urdu-speaking camp residents, Bede river communities and others) uses only a `reviewed` pack. Without one the validator **refuses** and tells the writer what is missing; it never substitutes generic "poor" or "village" parts | culture gate |
| **50** | **World cultures.** Non-European packs need a named reviewer before art; sacrifice never shown; sacred practices (haka, moko and tatau, feather cloaks, temple dance) never comic or decorative; no "savage", "lost" or outsider-built framing | culture gate |

**Community pack.** An era pack's 9 columns plus `language` (§2.8 V8), `script` (font in the T5 fixture), `reviewer`
(named person or organisation, review date), `sources`, `sensitive_topics[]`, and status `none` → `draft` (internal
tests) → `reviewed` → `revoked`. Building any is owner decision D2; first candidates if yes: tea-garden communities
(large Bangla overlap, B07) and Chakma (Biju, B06).

### 3.4 Licence rules

1. Every asset carries `{source, url, licence, attribution, commercial, browser_ok}`; paid reels refuse
   `commercial:false`; CI fails CC-BY without a credit string.
2. The live preview counts as redistribution: restricted files stay on the render server.
3. No share-alike, GPL art or non-commercial sources in the core kit; recheck at download.
4. Voices are assets: a supplier without a commercial right serves drafts only.
5. Music is procedural or owned; third-party tracks P2 and logged.
6. **(v3.1)** Recorded sound comes from green-tier sources or our own recordings, with a **receipt** per file
   (source URL, licence, date, sound ID) and `mic`. Singing is owned (V10).
7. **(v3.1) Meta Rights Manager** can block, monitor or claim ad earnings on a match. The risk is music (a
   registered song containing the same CC0 sound), not short SFX. So: keep receipts; layer and EQ every SFX; prefer
   sources that forbid registering (Mixkit) or unregistered pro libraries (Sonniss, Kenney); no Pixabay music; never BBC.
8. **(v3.1)** GPL audio tools (Rubber Band, SoX, Praat) run on our server only; shipping them in an app would need
   source release or Rubber Band's commercial licence.

| Sound tier | Sources |
|---|---|
| **Green** (default) | Freesound CC0 (filter), Sonniss GDC bundles (licence v2.0: commercial, no credit; **no resale, no AI training**), Kenney audio, **Mixkit SFX** (commercial; registering forbidden), OpenGameArt CC0, Free Firearm Sound Library, our own recordings |
| **Amber** (receipt and check) | Pixabay SFX (shield icon), 99Sounds (formal licence unread), ZapSplat (credit line or paid plan) |
| **Red** | BBC Sound Effects (RemArc: non-commercial), Freesound CC BY-NC, YouTube Audio Library off-platform, ripped TV and film sound, Pixabay music |

| Source | Status |
|---|---|
| Kenney, KayKit, Quaternius (extras **verify**), Poly Haven, ambientCG, Smithsonian OA, Openclipart, Open Peeps, Open Doodles, VSCO 2 CE, VCSL | CC0: monetised, no credit, browser yes |
| Poly Pizza, Sketchfab CC0, OpenGameArt, Freesound; Twemoji, game-icons.net | per file CC0 / CC BY (credit) |
| Wikimedia, BHL, Thakurmar Jhuli 1907 | public domain per file |
| Humaaans (**verify** CC0 vs CC BY-NC) | CC0 if confirmed |
| Fluent and Noto Emoji, Iconify sets; libraries (DragonBones, three-vrm, gltf-transform, vtracer, rough.js, perfect-freehand, simplex-noise, culori, Tone.js, ZzFX, jsfxr, Rhubarb; harfbuzzjs **verify**) | MIT / ISC / OFL / Apache |
| Blender, Rigify, potrace, MPFB2 | GPL tools; our output is ours |
| Mixamo, CMU (**verify** each), Synty, Sonniss, Pixabay SFX | baked or server-side only; never to the browser |
| **Remotion** | free for ≤ 3 people; else $0.01 per render, $100/month minimum (D3) |
| **Fonts:** Noto Bengali, Hind Siliguri, Anek, Tiro, Atma, Mina, Baloo Da 2, Galada; world scripts; **(v3)** Noto Sans Chakma, Myanmar, Mongolian, Mayan Numerals; Moul, Noto Serif Khmer; Nanum Brush Script, Gowun Batang; Amiri (**verify** each) | OFL (some Apache) |
| **Voices:** Azure Speech ($15/1M), Google Chirp 3 HD / WaveNet / Standard, Gemini Flash TTS (paid tier), Sarvam Bulbul (**verify** terms), ElevenLabs v3/v4, OpenAI TTS (English); Indic Parler-TTS (Apache-2.0, gated) | commercial terms per supplier |
| **Voice tools:** RVC (MIT code; VCTK base **verify**), IndicF5 (MIT, cloner): consented targets only (rule 34); Rubber Band (GPL or commercial), ffmpeg, SoX, Praat | server-side only |
| **Drafts only:** Edge TTS; Piper `bn_BD` (CC BY-SA training data); AI4Bharat Indic-TTS (checkpoints unlicensed) | never in a paid reel |
| **Singing (v3.1):** commissioned recordings bought outright with a written release; Suno Pro/Premier and Eleven Music Starter+ for instrumental beds only, with receipts (copyright may not vest) | V10, D1 |
| Music fallbacks: HoliznaCC0, Kenney, CC0 chiptune; Incompetech, FMA, ccMixter (CC BY) | P2 only |
| **Do not use:** OpenMoji, LPC, AMASS/HumanML3D/BABEL/Motion-X, MB-Lab data, Human Generator, Spine examples, BBC RemArc, YouTube Audio Library on Facebook, Pixabay music, MMS-TTS, XTTS-v2, Li fonts; SolaimanLipi unless OFL; **Udio** (downloads disabled); Amazon Polly and PlayHT (no Bengali, closed) | share-alike, NC or unclear |

### 3.5 Technical rules

T1–T7 and T9–T12 stand from v2: determinism, intent not geometry, cheapest repair, additive fields, complex scripts
in 3D only via CanvasTexture or DOM (CI renders "ক্ষ্ম, র্ক, ন্ত্র, কি, কে, কৈ, শ্রী, ১২৩"), fonts before the first
frame, grapheme-cluster animation, the 4:5 safe box, preview then render, 2D first, retry/timeout/fallback.

| # | Rule (v3) |
|---|---|
| T8 | **Budgets per shot.** 3D: ≤ 4 **hero** rigs + ≤ 4 **talk** rigs (pending benchmark), ≤ 150 k triangles, ≤ 150 draw calls, 1 directional + 1 hemisphere + ≤ 2 point lights, ≤ 500 particles, textures ≤ 1,024 px. 2D: ≤ 8 faced rigs. Abilities: ≤ 2 crowds (vehicles count); ≤ 60 on a carrier; live feeds ≤ 1 (3D) or 2 (2D); nesting 1; ≤ 4 curves, ≤ 2 events (one transform); one `setMotion`, ≤ 12 loose props; ≤ 2 binds of ≤ 6 agents; one active grapple; ≤ 8 combat beats; ≤ 8 routine performers; ≤ 6 overlays, ≤ 2 stage-layer, ≤ 2 handoffs; ≤ 1 reflector (3D) or 2 (2D); one waterline; ≤ 12 floating props; travel ≤ 4 s; panels ≤ 3 places; writes ≤ 40 Bangla characters at ≥ 0.4 s per word; one paint |
| T13 | **Pair matrix:** every pair of A1–A20 is combinable with a benchmark shot, or refused by the validator (§1.8) |
| T14 | **Performer tier** is chosen by projected height, never by the director; a shot needing more named performers than its tiers allow is split or routed to coverage |
| T15 | **Set transform first:** both stages draw everything inside the set transform group from Phase 0 (§1.5) |

---

## 4. Combinatorics

What counts is looks a viewer can tell apart on a phone in about 2 seconds (08 §4.3). v2's realistic counts at P0
stand: places ~55,000, characters ~100,000, creatures ~1,200, props ~30,000, ~600 felt shot variants, ~1,000
performances, ~15 voice presets × chains. **v3 adds** felt variety with little art: 7 tone presets instead of 5,
seated postures for every crowd pool, in-shot change from `setMotion`, era per shot, `transform_set` and paints, and
about 6 distinct voices per reel instead of 4. One reel uses 3–6 settings, 2–8 characters, 0–2 creatures, 10–25 hero
props, 8–20 shots, 2–6 voices, 0–2 crowds.

**Sameness** comes, by weight, from palette + light, the hook shot, hero props and set, cast looks, format and genre
pack, and camera tuple; round 1 added horror converging on village night and repeated exam and office props; round 2
adds **ensemble sameness** (six men from two base voices) and **posture sameness** (every crowd standing).

**Freshness engine.** One page memory of the last 30 reels; one merged signature per shot:

```
signature = { format, genre_pack, tone:{register, intensity}, era (per shot), region, festival, place_family,
              module_ids, layout_seed, palette_id, light_preset, season, weather, curve_kind, set_motion,
              hero_props[], cast_looks[], voice_presets[] + timbre, crowd_pool + posture, formation,
              shot: (pov, size, angle, framing, move, lens, placement), bridge, take, sting, grade,
              ambience_bed, music_mood }
```

Rules (v2's, with v3 changes in bold): distance weights palette + light 0.3, hero props 0.25, camera 0.2, layout
0.15, cast 0.1, over 30 reels; hook `(pov, size, move)` never repeats in 10, **a set transform or `setMotion` counts
as a move**; no `(place_family, palette, light)` repeat in 10 and no horror place-family repeat; format differs from
the previous 2; take, sting, grade, light preset not reused in 5; non-canon looks not reused in 30; **intensity 3 in
≤ 3 of 10 reels, `spooky_comic` plus horror ≤ 4 of 10**; cast pairwise different on 2 of 4 look levers **and on voice
or V6's timbre offsets**; canon fields exempt; series parts compared with earlier parts. **Re-roll order:** light → palette
→ framer and camera → dressing → crowd pool and posture → module → place family. **Target:** < 5% of simulated reels
share palette + light + place with one of the last 10.

---

## 5. Coverage

### 5.1 The method (v3)

Rounds 1 and 2 scored the share of **kit items** each reel names. Round 2 showed that number no longer predicts
anything: world reels averaged 92% items while 7 of 25 key beats failed; N24 missed one item (the song) and failed.
**Decision:** coverage is scored by **beats and phases**.

1. **Key beat:** the one moment a viewer would describe the reel by. Up to two **secondary beats** are scored the
   same way but never decide the verdict.
2. Each beat is judged **Works** (reads right on a phone), **Partly** (a fallback a viewer notices) or **Fails**.
3. Each reel gets one **readiness** value, the headline:
   - **At P0**: the key beat works with P0 items and abilities alone (plus P0-in-season packs in season);
   - **By Phase N**: the first build phase (§6) after which it works, counting the calendar track;
   - **Never**: no phase plans the missing piece;
   - **Refused**: policy refuses the reel until an owner decision or a reviewed pack (rules 45–50).
4. Item percentages stay as a **diagnostic** for content gaps, reported after beats, never as the headline.
5. Audits report cumulative curves: share of key beats working at P0, by Phase 3 (Bangla launch), by Phase 5, by
   Phase 8, and never/refused.

### 5.2 Headline, both round-2 banks

| Bank | At P0 (scope) | By Ph 3 | By Ph 4 | By Ph 5 | By Ph 7 | By Ph 8 | Never, or partly at best | Refused |
|---|---|---|---|---|---|---|---|---|
| Bangla B01–B25, **v2** map | 4 | 2 | 2 | 5 | 10 | 11 | 14 | — |
| Bangla B01–B25, **v3** map | **7** (+1 if series launch) | 8 | 13 | 16 | 21 | 21 | 2 (singing: B15, B22) | 2 (B05, B06 until community packs) |
| World N1–N25, **v2** map | 0 | 0 | 0 | 3 | 9 | 12 | 13 | — |
| World N1–N25, **v3** map | 0 (by design) | 0 | 3 | 7 | 15 | **24** | 1 (N24, singing) | 0 (N4 gated on a reviewer) |

Columns are cumulative; "At P0" is a scope, not a date. v2 rows restate the audits; v3 rows apply this map's
contract, promotions and build order. **Reading:** v3 nearly doubles what a P0 launch can say in Bangla and gives every
world reel but one a phase; what remains is owner decisions (singing, community reels), not architecture.

### 5.3 Bangla bank, reel by reel

| Reel | Key beat | At P0 | First phase (v3) | v2 | What v3 changes |
|---|---|---|---|---|---|
| B01 Tea-stall six | noise to silence at the bill | yes (2D) | Ph 3 (2D), Ph 7 (3D) | never | timbre chains; talk tier |
| B02 Bhooter biye | comic 180° turn of ghost guests | yes | Ph 3 | never | `spooky_comic`; ghost pool P0; limits P0 |
| B03 Partition train | hands part at the window | no | Ph 7 | Ph 7 | `year` seam; rule 46 |
| B04 Guerrilla raid | the span blows, nobody on it | no (season) | Ph 4 | never | `heroic_solemn`; 2D collapse Ph 4 |
| B05 Rohingya kite | the kite and the second try | no | **Refused** (Ph 8 if packs approved) | fail | rules 45, 49 |
| B06 CHT water festival | the water fight, respectfully | no | **Refused** (Ph 8 if approved) | partly | rules 48, 49; Chakma script |
| B07 Tea worker | her hands, the result read aloud | no | Ph 7 | Ph 7 | plucking action, labour lines |
| B08 Char flood rescue | the goat first | **yes** | Ph 3 | Ph 3 | `erode` (P1) |
| B09 Traffic jam | time passes in the jam | partly | Ph 4 | Ph 7 | vehicle crowd; 2D time-lapse and grow in Ph 4 |
| B10 Fire drill | hundreds down the stairs | no | Ph 7 | never | crowd `nav` with flights |
| B11 Rickshaw painter | the picture appears | no | Ph 4 | never | `paints[]` |
| B12 Shakrain kites | kite as messenger | no | Ph 4 + slot | Ph 8 | tracked subject Ph 4; calendar slot |
| B13 Pitha and jatra | the jatra and the wig | partly | Ph 3 + winter pack | never | seated crowd; jatra cast; `declaim` (song partly) |
| B14 Mud football | goal off the goat | no | Ph 7 | Ph 7 | — |
| B15 Baul at a mela | a song stops the crowd | no | **Never** until singing budget | fail | rule 47; Baul row fixed |
| B16 Bishwa Ijtema | hands rise; father found | partly | Ph 3 + gated slot | never | seated congregation; rule 39 |
| B17 Cyclone shelter | the shelter stands | no | Ph 3 + April pack | never | shelter, flags, CPP |
| B18 Night bus | absent in the window | **yes** | Ph 3 | Ph 7 | 2D reflections P0 |
| B19 Online class | frozen face, "very good" | **yes** | Ph 5 | Ph 5 | — |
| B20 Cook-off | same delivery rider | **yes** | Ph 5 | Ph 5 | — |
| B21 1971 series part 2 | the flute that makes no sound | if series launch | Ph 3 | Ph 3 | rule 22 amendment |
| B22 Alphabet song | the song | no | partly at Ph 1 (chant); **never** fully until singing | partly | song form |
| B23 Watch party | the roof rises on a six | **yes** | Ph 5 | Ph 5 | seated crowd P0 |
| B24 Letters, four decades | she ages at the window | no | Ph 7 | never | `eras` track, post office |
| B25 Dream to nightmare | the field becomes the hall | no | Ph 4 | never | `transform_set`, `scramble` |

### 5.4 World bank, reel by reel

| Reel | First phase (v3) | What v3 changes |
|---|---|---|
| N1 Greek myth | Ph 8 | material spread (P2) makes the petrify creep |
| N2 Viking rowers | Ph 8 | crowd `on(ship)` + `row` + A17 rock |
| N3 Wall chain | Ph 8 | crowd `relay` |
| N4 Aztec market | Ph 8, reviewer-gated | `mesoamerica` pack, rule 50 |
| N5 Victorian ghost | Ph 8 | — |
| N6 Liner sinking | Ph 8 (A17 3D Ph 7; liner place P2) | `setMotion`, rule 38 |
| N7 1950s diner | Ph 8 | — |
| N8 Moon landing | Ph 5 | rule 44 for the flag |
| N9 Mars colony | Ph 7 | visor fog |
| N10 Robot uprising | Ph 6 | robot crowd pool |
| N11 Three eras | Ph 7 | `eras` track |
| N12 Jungle POV | Ph 4 | `swing`, `rub` verbs |
| N13 Deep sea | Ph 7 | — |
| N14 Insect scale | Ph 8 | A20 world scale |
| N15 Heist | Ph 5 | rope descent (stunt, P2) |
| N16 Courtroom | Ph 7 | — |
| N17 Wrestling | Ph 8 | grapples; arena and belt P2 |
| N18 Marathon | Ph 7 | foil blanket |
| N19 K-pop formation | Ph 7 (dance); song needs singing | `routine`, talk tier, pop mood |
| N20 Tie tutorial | Ph 4 | A19 tutorial step set; `cloth_action` for the tug |
| N21 Stock explainer | Ph 5 | stage overlays, candlestick, rule 43 |
| N22 Weather parody | Ph 5 | `handoff` |
| N23 Boss fight | Ph 7 | HUD curves |
| N24 Musical | **Never** until singing | — |
| N25 ASMR beguni | Ph 4 (sound on the pipeline track) | recorded tier, `foley_first`, owned kitchen session |

No world reel works at P0: world content is P1/P2 by design (§2.10).

### 5.5 Round 1's twelve, re-scored by the method

| Reel | Key beat | At P0 | First phase (v3) |
|---|---|---|---|
| S05 Nishi daak | the mother's voice turns uncanny | yes | Ph 3 (voice Ph 1; mimicked voice heard first) |
| S06 Lockup | ghost only on CCTV; head turn | **yes** (limits now P0) | Ph 5 |
| S08 Pukur ghat | possession, two voices | yes, gated (jhar-phuk approver, D8) | Ph 3 |
| S10 Nasruddin | donkey on a pole over a bamboo bridge | no | Ph 7 |
| S19 Ekushe | placards painted, march | yes in season | Ph 2 (January fallback) |
| S24 Haor | chest-deep wading, goat to boat | yes | Ph 3 |
| R25 Football final | the winning goal, crowd | no | Ph 7 (2D); pile-on over the bind cap stays partly |
| R7 Wild West | the quick-draw | no | Ph 8 |
| R24 Heart explainer | the valves snap | no | Ph 5 (+ Ph 8 x-ray) |
| R10 Noir | blinds shadows, detached shadow | no | Ph 8 |
| R4 Castle battle | the siege | no | Ph 7 (2D); volley and ballista Ph 8 |
| R11 Arcade | game on the cabinet screen | no | Ph 8 |

### 5.6 The top 20 combinations

From 01 §4.2, re-stated by the method; every key beat is expressible in v3. **At P0 and first phase:** family comedy
(yes, Ph 5); bhoot (yes, Ph 3; `spooky_comic` doubles the genre); moral tale (yes, Ph 3); tear-jerker (yes, Ph 5;
`eras` for life stories); school (yes, Ph 4; `scramble` for exam nightmares); couple comedy (yes, Ph 3); motivation
(yes, Ph 2); Ramadan/Eid (yes, January; deck crowd for home-going); 1971 (yes, February; `heroic_solemn`); 1952 (yes,
January fallback, Ph 2); gaye holud (yes, Ph 3; `carry_person` lifts the groom, `routine` troupe in Ph 5). **P1 rows,
not at P0:** Thakurmar Jhuli, animal fable, Sundarbans (Ph 6); migrant worker (Ph 5); zamindar bari, detective,
nostalgia, Mughal drama, Islamic story × desert (Ph 7).

---

## 6. Build order

Principle unchanged: variation on today's kit, then the Bangla core, then breadth; contracts in Phase 0; each ability
2D first; calendar and pipeline tracks beside the phases. **Schema-P0** = fields must be in the Phase-0 contract.

| # | Phase | Item | Abilities | Schema-P0 | Size |
|---|---|---|---|---|---|
| 1 | **0 Contracts** | Catalogue records, licence fields, `timeless`; **`strokes`, `steps`, sound `tier`/`mic`, `culture`** | A16g | yes | S–M |
| 2 | 0 | Staging schema with all ability fields, **incl. §1.7.1–1.7.11** | all | yes | M |
| 3 | 0 | **Tone axes**: presets, caps, locks, effects by register | A14 | yes | S |
| 4 | 0 | Seeds, page memory, v3 signature, re-roll; palettes; light presets; 4:5 box | — | yes | S–M |
| 5 | 0 | Curves core; **set transform as scene root** | A7, A17 | yes | S |
| 6 | 0 | Views plumbing, `visibleIn`/`lookIn` | A2, A3, A12 | yes | S |
| 7 | 0 | Safety validators (tone, minors, signage, real people, critic, flash linter, AI label) **+ rules 43–50, culture gate, pair-matrix harness** | rules | yes | M |
| 8 | 0 | Text surface rule, captions, fonts, shaping fixture, grapheme animator | — | — | S |
| 9 | 0 | Render benchmark (both GL backends) **+ 8 talk-tier performers, VAT on a rolling carrier**; preview-then-render | T8, T14 | — | S |
| 10 | **1 Feel and voice** | P0 moves, transitions, contact bus, comic symbols, sound words | A16j | — | M |
| 11 | 1 | Procedural SFX, beds, 6 moods, stings; **song form; recorded-tier plumbing** | Sys 9 | — | M + S |
| 12 | 1 | Voice V1–V7, V9, V11, licensed supplier mix (Azure + Chirp); **timbre chains (P0); megaphone and PA chains; listener gate V13 (≈ $100) before presets freeze** | Sys 11 | — | M + S |
| 13 | 1 | Alive layers, blends, place bridges | — | — | S |
| 14 | 1 | Mask write-on, letters as particles; **text effects; `paints[]` (alpana by mid-March)** | A5 | — | S–M + M |
| 15 | **2 Places** | Layer stack, recipes, modifiers, ~120 P0 parts, framers, strips | — | — | L |
| 16 | 2 | Water regions, depth, floating, rising (2D) | A6 | — | M |
| 17 | 2 | 2D crowds **+ seated postures and states, ghost and seated pools (P0)** | A1 | — | M + S |
| 18 | 2 | Surfaces + nav graph; **crowds on nav paths and carriers, vehicle crowds (P1)** | A9, A1 | — | M + M |
| 19 | 2 | 2D shadows, silhouettes, **2D reflections (P0)**, indoor weather, gobos, horror light | A12, A16f | — | S–M |
| 20 | 2 | Travelling sets, vehicle window, props on paths | A10 | — | S–M |
| 21 | 2 | **2D set motion (P1)** | A17 | — | M |
| 22 | **3 Characters** | Slots, skirt legs, spring chains, age/build, skin, face kit, costumes, archetypes, distinctness, locomotion | — | — | L |
| 23 | 3 | Hands, grips, roles, professions; **v3 roles; Baul and fakir rows** | A16h | — | S–M |
| 24 | 3 | Bind solver with 2-bone IK; **`carry_person`, 2D grapples** | A8 | — | M + M |
| 25 | 3 | Possession + **horror limits (P0)**; ageing, persistent states, cloth objects | A2, A16b, A7, A16c | — | M |
| 26 | 3 | Canon loader, exemption, folk canon, series document | A15 | — | S |
| 27 | **4 Props** | Base parts, families, states, sockets, ~160 P0 props | — | — | L |
| 28 | 4 | Fill/count/condition, `cut`; **2D events (collapse, grow, time-lapse, `transform_set`, `erode`); tracked subject** | A7, A16e, A16i | — | M + M |
| 29 | 4 | FP hands 2D **+ ~20 verbs, `cloth_action` (smear, loop, cutaway), tutorial step sets** | A13, A19 | — | M + M |
| 30 | **5 Screens, formats** | UI atoms, screen kits, POVs, formats **+ tutorial, music video, ASMR, heist, trailer** | — | — | M + S |
| 31 | 5 | Feeds, show-in-show (**+ talk show, projector**), CCTV grid, panels | A3 | — | M + S |
| 32 | 5 | Overlays and maps **+ stage layer, `handoff`, candlestick, HUD curves** | A11 | — | M + M |
| 33 | 5 | **Routine (2D) + modern moods** | A18 | — | M |
| 34 | **6 Creatures** | Face kit; Q4, BW, FS rigs; ghost pack; swarm; **insect, mouse, robot pools**; sockets, herds, mouths | A8, A1 | — | L + M |
| 35 | **7 Eras, combat, 3D** | Bangla P1 packs (factory, tea garden, post office, court), region overlays | — | — | M–L |
| 36 | 7 | World P1 packs (11 §9 order; Ottoman/Safavid, Joseon if ranked) | A16g | — | M each |
| 37 | 7 | Combat by intensity; **3D grapples, kabaddi**; P1 sports and non-fiction | A8 | — | M + M |
| 38 | 7 | 3D crowds, underwater, reflections; **3D talk tier, routine, set motion**; morph, growth, 3D collapse and transform | A1, A6, A7, A12, A17, A18 | — | M + M + M |
| 39 | **8 Long tail** | x-ray, cutaway, pixel layer, gravity, dialect, singing (if D1), 3D FP hands; P2 eras and sports; **8 non-European packs after reviewers; stunts, volleys, siege kit, material spread, world scale, viscous chains, telegraphs, two-person cloth, relay**; community packs (if D2); 500-story bank | A11, A16, A20 | — | ongoing |
| — | **Calendar track** | §3.2 (v3 rows: jatra, Shakrain, Ijtema, deck crowds, alpana paints, cyclone packs, erosion) | — | — | ~S per pack |
| — | **Pipeline track** | CC0 import and restyle, baked clips, Blender generators, CI style check, own SFX and lettering; **stroke-ordered paint art, cloth keys and 5–8 Blender cloth bakes, ~200 CC0 sounds with receipts, one kitchen session, singing phrase library (if D1)** | 08 | — | 2–8 h per generator |

**Rough totals:** Phase 0 ≈ 10–28 engineer-weeks, 1 ≈ 11–24, 2 ≈ 17–38, 3 ≈ 12–31, 4 ≈ 11–22, 5 ≈ 12–24,
6 ≈ 8–16, 7 ≈ 24–52: about **105–235** for Phases 0–7 (v3 adds 25–55, mostly in Phases 2, 5 and 7).

**Decisions on order.** All v3 fields enter the Phase-0 schema: cheap now, a renderer rewrite later. Timbre chains
join Phase 1 because every ensemble reel speaks. 2D events move from Phase 7 to Phase 4 because three Bangla beats
need them (B04, B09, B25). The routine waits for Phase 5 so it lands with the song form, music-video format and modern
moods it depends on.

---

## 7. Open questions

### 7.1 Owner decisions

Only the owner can answer these; each blocks named work.

| # | Decision | Options | Blocks | Default if unanswered |
|---|---|---|---|---|
| D1 | **Singing budget** | (a) no singing: chant on a beat grid and instrumentals with karaoke captions; (b) **commission the owned phrase library (§2.8 V10): ≈ 7 sessions × $50–150 = $350–1,000 one-off**, quotes pending; (c) synthesis: **not available**, no supplier sings Bengali (12 §2) | B15, B22, N19 (song), N24; any kids' or music page | (a); research recommends (b) |
| D2 | **Community reels: yes or no** | (a) no: rule 49 refuses Rohingya, CHT, tea-garden and similar reels; (b) yes: fund reviewed packs, starting with tea-garden communities and Chakma, each with a named reviewer | B05, B06, B07's dialect; Biju calendar slot | (a) |
| D3 | **Team size for the Remotion licence** | ≤ 3 people (counting contractors): free; more: $0.01 per render, $100/month minimum | render cost per reel; regeneration policy | assume > 3 and budget $100/month |
| D4 | **Licensed voice mix and when to leave Edge TTS** | (a) Azure only, $0.015/reel: native BD but 2 men; (b) **Azure + Chirp 3 HD**, $0.015–0.03: +16 men, bn-IN accent; (c) + Gemini ≈ $0.014–0.027 for prompted age and mood; (d) + owned timbres, $400–800 once; (e) ElevenLabs $0.08 for canon heroes. All but (e) free to ~500 reels/month. When: first monetised reel, launch or a revenue threshold; may series voices change at cut-over? | Phase 1 supplier choice; canon voice locks | (b), at the first monetised reel |
| D10 | **Kolkata accent for Dhaka characters** | (a) accept Chirp/Gemini bn-IN voices for any role; (b) accept only for minor roles and Kolkata characters; (c) refuse: Dhaka leads only from Azure bn-BD, owned timbres or a voice that passes test D | casting recipe; D4 | decide after listener test D; until then (b) |
| D5 | **Calendar slots** | confirm Shakrain (mid-Dec), Bishwa Ijtema (gated, Dec), cyclone packs (April, September), jatra (winter), launch-deck crowds for Eid ul-Fitr; drop the rest knowingly | §3.2 | ship only v2's slots plus cyclone |
| D6 | **Series at launch** | yes makes canon (A15) P0 | B21, S-series | no |
| D7 | **Child-safety table sign-off** (rule 22 and its v3 amendments) | approve as written or edit | enforcement of rule 22 | enforce as written, flag for review |
| D8 | **Approvers**: who approves jhar-phuk tone (rule 35), sacred crowds (rule 39), 1971 maps (rule 32), community and world-culture reviewers (rules 49–50) | named people | gated reels; world P2 packs | gated reels not rendered |
| D9 | **January packs before Phase 0 ends** | accept §3.2 fallbacks, or pull A5 and 2D crowds forward | Ramadan, Ekushe 2027 | accept fallbacks |

### 7.2 Still open (research and engineering)

1. **Canonical skeleton**, incl. jaw, tail, wing, spring chains and v3 grip points (`waist`, `thigh`, `ankle`,
   `under_arms`). Blocks Ph 3, 6.
2. **Era enum sign-off** with the 8 new keys and `year` seams; confirm the `nostalgia` ↔ `retro_80s/90s` and
   `future` ↔ `cyberpunk` merges.
3. **Anti-repeat thresholds**, incl. the intensity and spooky windows, tuned on simulated pages.
4. **Genre ranking** against the page's Facebook analytics; it also ranks Joseon and Ottoman/Safavid for P1.
5. **Licences:** Humaaans, Mixamo video, CMU in the browser, Quaternius and KayKit extras, 99Sounds, e5/bge-m3,
   every v3 pack font.
6. **Render time and 3D ensembles:** Phase-0 item 9 measures 8 talk-tier performers, VAT crowds on rolling carriers
   and set motion on SwiftShader and Lambda.
7. **Director cost** with the larger v3 schema (v2 estimate ~20–30 k tokens per reel).
8. **Voices (from 12 §7):** billable Bangla characters per supplier (measure 20 scripts); Gemini age and emotion
   prompting in Bangla; Sarvam terms and BD accent; VCTK licence (RVC base); DiffSinger vocoder licence from OpenVPI;
   Synthesizer V and VOCALOID7 language lists and EULAs.
9. **Sound and music (from 12 §7):** Bangladesh copyright term under the Copyright Act 2023 (Nazrul, Ekushe song);
   Meta Rights Manager wording on CC and public-domain reference files; Dhaka studio and singer quotes (ask 3);
   counts for Pixabay, Mixkit, ZapSplat and OpenGameArt CC0 audio.
10. **Pair matrix:** fill the 20 × 20 table with benchmark shots.
11. Smaller: Stick and Doodle redraw list; map base data; canon originality check; lettering subset; layer styles
    exempt from CI; tone preset per format (34) and whether users may raise intensity; catalogue-first vs Set Builder;
    simulation cache across parallel tabs; 21 P0 hand shapes.

### 7.3 Unverified facts

Microsoft's terms on the Edge endpoint; gender of four Parler and the Gemini voices; Narakeet prices; SolaimanLipi OFL copy; troika-three-text with Bangla; cloth, hair and water in 3D; regional accents by prompt;
Meta's wording on AI labels, stylised violence **and financial or health advice** (rule 43); harfbuzzjs licence text; VCSL sitar and tabla; Musopen tracks; the Shobhajatra rename;
**2027 Ijtema and SSC dates; every §2.10 font**.

### 7.4 Closed by round 2

Round 1's six Bangla failures all work on paper (§5.5; S08 gated on D8). The planned re-score is done (two new banks of
25, twelve re-scored). Tone (two axes, §1.7.8), crowd postures and terrain (§1.7.6, §1.7.11), multi-era reels
(§1.7.1), respect for crises and minorities (rules 43–50) and the coverage metric (§5.1) are decided.

**Closed by file 12 (v3.1):** voices per licensed supplier and Azure's price; Piper and AI4Bharat status (drafts
only); singing synthesis with Bangla (none); the soft-object approach and cost; safe foley sources and first
recordings; how to test timbre-shifted voices (V13). The next audit is the build audit (§8).

---

## 8. Research status

**Complete on paper.** Twelve research files and four audits (100 reels, plus round 1's twelve re-scored) are merged
here. Every system and ability has a contract and a phase; every Bangla key beat has a phase except two held by
singing (D1) and two refused until community packs exist (D2); every world reel but one has a phase. Respect rules,
licence tiers, the voice mix and costs, and the singing, foley and cloth plans are decided. What remains is owner
decisions D1–D10 and the vendor facts in §7.2–7.3; none changes the architecture.

**Only learnable by building (the build audit).** Whether looks are distinct on a phone in 2 seconds; render time
and 3D budgets (8 talk-tier performers, VAT crowds on a rolling carrier, set motion) on SwiftShader and Lambda; the
pair matrix; director token cost; anti-repeat thresholds; whether chains pass the listener gate and Chirp passes test
D (D10); CC0 quality at close-mic level; real costs of step sets, cloth keys and bakes; Stick and Doodle redraws. The
audit renders the Phase-5 reels (B19, B20, B23, N8, N12, N15, N21, N22, N25) and judges them on a phone, runs the
Bangla bank in Stick and Doodle, adds 25 English and diaspora reels, and plays a six-speaker cast to the panel.

**Recommendation: what to build first.** Build Phase 0 as §6 lists it, every v3 field reserved and the set transform
as the scene root, and run its render benchmark first: the talk-tier, crowd and set-motion budgets decide how much of
Phases 5 and 7 is real. In parallel, spend the small money that unblocks Phase 1: the listener test (≈ $100; it
answers D4 and D10), ~200 CC0 sounds and one kitchen session, and get the owner's D1, D3 and D5. Then build a thin
**2D Flat vertical slice** through Phases 1–3 (voice with chains, procedural sound, layer-stack places, seated and
ghost crowds, 2D reflections, tone axes, the existing rig with horror limits) aimed at the Bangla reels that work
earliest (B01 in 2D, B02, B08, B18), render them end to end and judge them on a phone before widening to props,
screens, other styles or 3D. That slice tests this map's riskiest claim, that kits plus a seeded director make every
reel feel fresh, at the lowest cost.
