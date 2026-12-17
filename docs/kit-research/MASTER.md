# MASTER kit map · version 4 (final)

This file merges research files 01–12 and five audits (rounds 1–3: 130 invented reels, plus round 1's twelve
re-scored) into one map an engineering team can build from. It is research only: nothing here is implemented. Where
sources disagree, this file makes the call and marks it **Decision**. Long tables stay in the detail files, cited by
section ("05 §10d", "10 A6", "AUDIT-3 §4").

**Priority:** P0 needed for most Bangla reels, or for a P0 season (§3.2) · P1 common · P2 niche. **Size:** S ≈ 1–2
engineer-weeks, M ≈ 2–4, L ≈ 4–8 (one engineer with Claude). **Art styles (four):** 3D Toon World, Flat Cartoon,
Stickman, Notebook Doodle. Every kit item exists in all four (§1.6). **Schema-P0:** a field that must be reserved in
the Phase-0 staging contract even if its solver ships later.

---

## EXECUTIVE SUMMARY (for the owner)

**What the kit is.** Image and video models were dropped because their pictures clashed with our drawn style. Every
reel is instead built from a **kit**: reusable drawn parts (places, people, creatures, props, effects, lights,
sounds, voices) plus about twenty **abilities** that let them act (crowds, water, screens inside scenes, reflections,
grapples, a set that rocks like a boat, dance routines, writing that appears in the world). An AI **director** writes
a staging plan per shot; **validators** check safety, respect and budget and repair cheaply; the engine draws it in
any of four art styles from one source. A **freshness engine** remembers each page's last 30 reels so the next one
looks different.

**How it makes "any video".** A reel is a choice on independent axes: format (34, chat story to trailer), tone (two
dials: how it should feel, how much may be shown), era (10 Bangla eras, 31 world packs, up to six per reel), place
(~140 recipes from ~425 parts), cast (one rig, ~150 parts per style, voices), creatures (~260), props (~590), camera
and screen (22 points of view), and, new in v4, the **edit and frame layer**: replays and alternate endings, one-take
shots, a camera strapped to a ball or helmet, a split screen with a different decade on each side, words that fly to
the beat, a character leaning on the frame edge. The axes multiply: a P0 kit gives ~55,000 distinct places and
~100,000 characters. Three audit rounds tested 130 invented reels; in the last, with v4's fields reserved, **28 of 30
key moments have a build phase**. What still waits is owner decisions (singing, community reels, modern world
cultures), not missing engine parts.

**What it costs per reel** (estimates; the Phase-0 benchmark measures them):

| Item | 2D reel (Flat, Stick, Doodle) | 3D reel (Toon World) |
|---|---|---|
| Rendering | under $0.01 on our own server; ≈ $0.02 on Lambda | a few cents on our server; ≈ $0.05–0.15 on Lambda |
| Remotion licence | $0 while the team is ≤ 3 people; else $0.01 ($100/month minimum) | same |
| Voices | $0 to ~500 reels a month; then ≈ $0.015–0.03 | same |
| Director (AI writing the staging) | ≈ 20–30 k tokens on the cheap models: a fraction of a cent | same |
| **Total** | **about 1–5 cents** | **about 5–20 cents** |

One-off spends: the native-listener test (≈ $100), one kitchen recording session, the singing library if chosen
($350–1,000), owned voice timbres if chosen ($400–800). The build itself is the real cost: about **110–240
engineer-weeks** for Phases 0–7 (§6).

**What to build first.** (1) **Phase 0, contracts**: the staging schema with every field in this file reserved,
including the edit and frame layer, plus the safety validators and a render benchmark. About 11–29 engineer-weeks; it
is what makes later growth cheap instead of a rewrite. (2) **The listener test** now, in parallel (≈ $100): it decides
which voices we may use. (3) **A thin 2D Flat vertical slice** (voices, sound, places, seated and ghost crowds,
reflections, tone dials) aimed at reels that need no new art (a haunted mirror, a sports-day ending, a debate, a
hidden-camera ghost, a horror chat), judged on a phone, before widening to props, screens, styles or 3D.

**Decisions needed from you** (full list §8.4): whether the team stays at three people (licence cost); which voice
suppliers and when to leave the free draft voice; whether to fund a singing library; how survival stories (storms,
avalanches) may be shown; a prank policy; whether to use "comment A or B" endings; the January packs and calendar
slots; who approves sensitive reels; and later, community and world-culture reels.

---

## CHANGELOG

**v3.1 → v4, final (2026-12-17).** Input: AUDIT-3-convergence (30 new reels, K01–K15 and W01–W15). Added the
**executive summary**; the **edit and frame layer** (§1.9: nine fields A-1 to A-9, all reserved in the Phase-0
schema; `shot.seedKey` as the only seed source and `in_shot` as a list settled first); round-3 content (§2.11); owner
decisions **D11–D14**; provisional rules **51–58**; round-3 coverage (§5.5) and the §5.4 fix (modern English reels do
work at P0); three benchmark shots and the chant and rap listener stimuli; §8 rewritten as the **final conclusion**:
research has converged; build next. Older notes trimmed.

**Earlier.** v3.1 folded in file 12 (licensed voices and costs, timbre limits, the listener gate, the owned singing
library, sound tiers, `cloth_action`, D10). v3 (from AUDIT-2) added ten Phase-0 contract changes (§1.7), A17–A20,
the pair matrix, non-European packs, rules 43–50, coverage by beats and D1–D9. v2 (from AUDIT-1) added A1–A16, Voice
as System 11, the calendar track and rules 22–42.

---

## 1. Kit architecture

### 1.1 The one idea

Today the engine picks from fixed things (6 backdrops, 29 piece kinds, one rig, 6 held items, 4 lights), so every
reel reuses the same picture. The fix:

> Ship **parts, recipes, states and modifiers**, plus **abilities** that let them act; let a seeded director assemble
> them per shot; let a **freshness engine** remember what each page has shown.

v2 added abilities; v3 fixed the pairs that fail when abilities are designed alone (§1.7, §1.8); v4 adds the **edit
and frame layer** (§1.9): how shots relate, where the camera is, and the frame and its text. Every system keeps four
layers: **parts**, **recipes** (data), **states/modifiers** (keyable within a shot) and **sockets/contracts** (`grip`,
`seat_driver`, `screen`, `perch`, `surface`, `carry`, stage-overlay and carrier surfaces).

### 1.2 The systems

| # | System | Parts → recipes | States, modifiers |
|---|---|---|---|
| 1 | **Place** | ~425 parts in 12 families → ~140 recipes; surfaces, water | time, weather, season, era, condition, crowd; curves; **set motion** |
| 2 | **Character** | one rig in **hero and talk tiers**, ~150 parts per style, 21 hands → archetypes, roles, canon | age, build, skin, pose, persistent states |
| 3 | **Creature** | 9 body plans, ~230 parts → ~260 recipes | size, skin, motion, `speech` |
| 4 | **Prop** | 25 base + ~40 `timeless` parts → ~590 props; cloth; **soft step sets** | 15 states, ~24 sockets |
| 5 | **Camera, POV, screens** | shot axes, 22 POVs, UI atoms → 33 screen kits, feeds, panels, overlays (**stage layer**), maps, 34 formats; **edit and frame layer (§1.9)** | validity rules, bridges, shot links, mounts |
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
EDIT, FRAME   per shot: seedKey, link (repeat, branch, variant), stitch, cam.mount, panel eras, type track,
              frame surfaces; per line: flow, sign
VALIDATORS    schema → culture gate → rules 1–58 → tone caps → minors → budgets and tiers → pair matrix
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
never needs a renderer rewrite. **v4 adds a seventh:** every seeded draw keys on `shot.seedKey` (§1.9.1), never on
the shot's index or position.

### 1.6 Style rule

One source per asset emits all four styles in one run (08 §2.3); CI fails a P0 asset missing a style. One **base**
style per reel; a feed, panel or dream shot may use a layer style (`pixel`, `doodle`, `storybook`, `diagram`), exempt
from the four-style check (A16a). Abilities ship 2D first (Flat, then Stick and Doodle simplified), then 3D (T11).

### 1.7 Phase-0 contract changes (v3)

These land **before Phase 0 freezes the schema and validators** (AUDIT-2 §6). All are optional and additive (T4). The
**fields** ship in Phase 0; solvers ship in the phase shown.

#### 1.7.1 `eras`: era per shot, up to six per reel (Bangla H8, world H1)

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

Wrestling, kabaddi, a groom on shoulders and rescue carries need bodies that hold each other. `combat` beats gain
`move: "grapple"`; `binds` gain `carry_person`.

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
**`transform_set`** (`spread`, `dissolve`, `fold`, `stretch`, `slide`) loads two set plans; actors keep screen
position and are re-seated on the target's nav graph; light and palette blend; in 3D the target loads at half detail
until the midpoint. One paint and one transform per shot. Paints P1, **P0 by mid-March** (alpana); effects P1 (Phase
1); transform P1 (2D Phase 4).

#### 1.7.8 Tone as two axes (A14 rewritten; Bangla H4)

v2's one ladder (`gentle` → `solemn`) blocked ghost comedy (B02) and heroic war action (B04). **Decision: two axes
with named presets.** How the audience should feel and what may be shown are separate; locks (an era, a sacred place,
a minor) cap **what is shown** without banning **how it feels**; the director still picks one preset name. Size S.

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

A catalogue **step set** holds 6–10 drawn states per task per style, each with a hand pose and contact sockets;
`hands[].step` names the state a verb lands on. `soft.mode`: `steps` (swap on the contact frame behind a smear frame),
`cutaway` (cut to face or caption, return on the result) or `result` (puff or whip to the end state). A13 verbs gain
`wrap`, `loop`, `tuck`, `tighten`, `fold`, `knead`, `roll`, `pleat`, `drape`, `tie`, `braid`, and solid and body verbs
`chop`, `slice`, `peel`, `crack`, `whisk`, `rub`, `rinse`, `grate`, `swing`, `climb_rope`.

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
3 fixed angles; the camera solver matches an angle or falls back to `cutaway`. Every action emits contact-bus SFX.
**Respect:** dressing only on adults, never undressing; the cover beat hides the body; sari in the Bengali
**aat-poure** drape. **Cost:** 2D keys and loops 10–14 actions × 1–2 h; bakes 5–8 × 2–4 h (12 §4.4). Order: fold,
knead, roll, knot, hang (Phase 4); then tie, sari, wring, tear; then tutorials. Contract P0; P1 in Phase 4; M.

#### 1.7.10 Sound as the product (Sys 9; world H28; 12 §3)

```json
"sound": { "mix": "foley_first", "music": "none", "tier": { "contact": "recorded", "beds": "recorded", "fallback": "procedural_flagged" } }
```

Tiers: `procedural` (default; ZzFX, jsfxr, Tone.js); **`recorded`** (curated CC0 and our own recordings, catalogued
with licence, `mic` close/room/field, loudness and sync points); `owned_music` (sung material, D1). `foley_first`
drops music, lifts contact SFX, normalises loudness and forbids sudden loud transients.

**Recorded tier.** ~200 curated Freesound CC0 files with receipts, plus **one owned kitchen session** (~2 h, a phone,
~60 takes: boti chop, shil-pata, phoron, karahi fry, pressure-cooker whistle, pulled tea, muri crunch), since Bangla
sounds have no CC0 source. Sources §3.4. Field P0; tier P1 (plumbing Phase 1, library on the
pipeline track).

#### 1.7.11 Smaller additions reserved in the same pass

P1: event `erode {region, into}` (bank erosion, landslides; Phase 4); curve targets `ui.<atom>.value` for HUD bars and
timers (Phase 5); a projector beam lighting a wall as a screen (Phase 5). P2, Phase 8: curve `material {from, to}`
(petrify, gild, rust); shot `worldScale` (A20); `pass_chain` with moving agents; spring cloth with corner sockets;
costume slot → prop handoff; speech from a detached part.

### 1.8 Ability pairs (combination debt)

Abilities designed alone fail in pairs. **Decision:** the validator tests hold a 20 × 20 matrix of A1–A20; each cell
is **combinable** (with one benchmark shot) or **refused** by the validator, and the director is told. v3's contract
makes these combinable from the start: A1 × A9 (seated rows), A1 × A10 × A17 (crowds on moving, tilting carriers), A11
× A8 (binds on stage overlays), A8 × A8 (grapple in a bind), A17 × A6 (sinking sets), A18 × Sys 9 (routine on song
form), A5 × A7 (paint during a transform). Refused until measured: 3D VAT crowds × A17 roll on CPU; 3D routine × live
feed in one shot. **v4 (AUDIT-3 §5):** add **A8 × A17** (a grapple on a rolling deck, K02) as a benchmark cell, and
two rows for the camera mount (§1.9.3): mount × A13 hands and mount × A16e tracked subject. The matrix grows with each
new field.

### 1.9 EDIT AND FRAME LAYER (v4)

Round 3 (AUDIT-3 §4.1) found its architectural gaps in one layer the map had not modelled: **how shots relate** (A-1,
A-2, A-4), **where the camera is** (A-3) and **the frame and its text** (A-5, A-6), plus two delivery modes of System
11 (A-7, A-8) and one physics field (A-9). Each traces to a **format**, not a setting. All nine are **minor**:
optional, additive fields (T4); none adds a system, rewrites a renderer or moves the scene root. **Decision:** all
nine are **reserved in the Phase-0 schema** (about one engineer-week); solvers total about **4–7 engineer-weeks** in
the phases shown. Two are shape decisions that are cheap only now and are **settled first**: A-1's `seedKey` and A-4's
`in_shot` list.

| ID | Field | Pri (solver) | Phase | Reels it fixes |
|---|---|---|---|---|
| A-1 | `shot.seedKey`, `shot.link` | **P0** field; P1 solver | 0 (seed); 4 (replay, branch) | K06, K09, K10; trailers, recaps, loops |
| A-2 | bridge `stitch`, `cam.from` | P1 | 4 (2D), 7 (3D) | K04, W13 |
| A-3 | `cam.mount`, `cam_detach`, lens states | P1 | 5 (mount presets); 8 (detach, contact) | W05, K05, K10 |
| A-4 | era per panel; `in_shot[]` | P1 | 5 | K07, W13 |
| A-5 | `type` track | P1 | 5 | W04, K01; lyric, karaoke, quote reels |
| A-6 | frame surfaces, stage captions, transition `progress` | P2 | 8 | W06; fourth-wall and mascot comedy |
| A-7 | `line.flow` | P1, gated on the listener test | 5 | K01; chants (D1 (a)), jingles |
| A-8 | `say.mode: "sign"` | P2, gated (rule 56) | 8 | W11 |
| A-9 | `gravity.dir` | P2 | 8 | W12; dream corridors, spinning stations |

#### 1.9.1 A-1 Shot links and `seedKey` (settle first)

A seed implied by the shot index makes a replay drift (crowds, dressing, light differ). **Decision: `shot.seedKey` is
the only seed source.** Every seeded draw (layout, dressing, crowd placement, light jitter, re-roll) hashes `(reel
seed, seedKey)` and nothing else; `seedKey` defaults to the shot index as a string, so existing stagings are
unchanged. Changing seed derivation after content exists would break every stored staging (T1), so this lands before
any content.

```json
"shots": [
  { "id": "trick",   "seedKey": "s5", "cam": { "size": "MS", "angle": "eye" } },
  { "id": "replay",  "link": { "kind": "repeat", "of": "trick", "vary": ["cam", "time"] },
    "cam": { "pov": "TOP" }, "time": { "speed": 0.25 }, "visibleIn": { "palmed_hand": "replay" } },
  { "id": "endingB", "link": { "kind": "branch", "of": "freeze", "vary": ["actors"] } } ]
```

`link.kind`: **`repeat`** (the same moment re-rendered with a new camera or speed: replays, "previously on", loop
endings), **`variant`** (the same layout, rewritten staging: an unreliable narrator's three versions) and **`branch`**
(an alternate continuation from the end state of `of`). `vary` ⊆ `cam`, `time`, `actors`, `props`. **Rules:** a linked
shot inherits its source's `seedKey`; it is exempt from per-shot re-roll and does not count as a repeated hook
(§4); `branch` restores persistent states (A16c), canon fields and the era track as they were at `of`; validators
check tone and register paths **per branch**, not across branches. Benchmark: a replay re-rendered from `seedKey` with
a new camera matches the source pixel-for-pixel on the unchanged layers (§6 item 9).

#### 1.9.2 A-2 Stitched continuous take

Shot budgets force a "no cut" reel (K04's oner through four rooms) to be stitched from shots; this carries the
camera across each seam.

```json
{ "id": "corridor", "bridge": { "kind": "stitch", "via": "pass_behind", "run": "oner1" },
  "cam": { "from": "prev_end", "move": "DOLLY", "to": { "x": 0.2, "z": -3 }, "ease": "hold_speed" } }
```

`bridge.kind: "stitch"` with `via`: `whip`, `pass_behind` (a pillar or a body wipes the frame), `dark`, `door`,
`push_through`; `run` names the take. `cam.from: "prev_end"` carries camera position, heading and speed across the
seam. **Rules:** budgets apply per segment; A10's 4 s travel rule and the "one hook move" freshness check are waived
inside a run; the signature counts a run as one move; a seam without a `via` must match set and velocity exactly.
Benchmark: a four-segment stitched oner (K04).

#### 1.9.3 A-3 Camera mount and the camera as a body

The camera becomes a body: it rides a helmet or a cricket ball, falls off, and can be sniffed or licked.

```json
"cam": { "mount": { "to": "skier.head", "offset": [0, 0.12, 0.05] }, "pov": "GOPRO" },
"events": [ { "t": 0.45, "kind": "cam_detach", "arc": "tumble", "land": "snow_bank" },
            { "t": 0.85, "kind": "cam_contact", "by": "dog", "lens": "lick" } ]
```

`cam.mount.to`: an actor socket, a prop, a tracked subject (A16e), a carrier, or `free`; `offset` in the mount's
frame. Event `cam_detach {t, arc, land}` with a closed-form tumble (T1). The camera is a **contact-bus target** with
lens states `crack`, `fog`, `smear`, `wet`, `lick`. **Decision:** `POV_GOPRO`, `DASH`, `OBJECT` and A17's `frame: set`
become **presets of `mount`**; unifying now is cheap, later it means 22 POV special cases. Rule 22 applies to what a
mounted camera sees; rule 38 to how a crash ends.

#### 1.9.4 A-4 Era, grade and tone per panel; `in_shot` as a list (settle first)

A split screen shows 1996 on the left and 2026 on the right (K07); a century passes in one locked shot (W13).

```json
"panels": { "layout": "split_v", "merge": { "t": 0.75, "style": "dissolve" },
  "items": [ { "era": "nostalgia", "year": 1996, "grade": "faded_grain", "tone": { "register": "warm" } },
             { "era": "now", "year": 2026, "grade": "clean", "tone": { "register": "warm" } } ] },
"eras": { "track": [ { "shots": [0, 0], "era": "victorian", "year": 1900, "in_shot": [
  { "to": "world_wars", "year": 1916, "from_t": 0.15, "to_t": 0.25, "swap": ["horse_cart", "bunting"] },
  { "to": "now", "year": 2024, "from_t": 0.6, "to_t": 0.7, "swap": ["car", "estate", "phone"] } ] } ] }
```

**Rules:** a panel is a sub-shot and inherits the full per-shot context (era, year, grade, `tone.register`), not just
set, cast and camera; era locks apply per panel (a `war71` panel keeps its caps). **Decision: `in_shot` is a list**
(≤ 6 changes, ≤ 4 pieces each); a v3 single object parses as a one-item list (T4). The signature records each panel's
era. Turning an object into a list is free in Phase 0 and a migration later.

#### 1.9.5 A-5 Kinetic type track

Words that fly in one by one (a poem, a rap's key words) no longer spend the overlay and curve budgets.

```json
"type": { "source": "line:poem_3", "unit": "word", "layout": "path:aurora_curtain",
          "entrance": "fly_in", "emphasis": "stress", "exit": "particles" }
```

One `type` item per shot: `source` `line:<id>` or `phrase:<id>`; `unit` `word` or `grapheme_cluster`; `layout`
`stack`, `cascade`, `orbit`, `path:<id>`, `on:<surface>`; `entrance` `pop`, `fly_in`, `type_on`, `drop`; `emphasis`
`stress` or `beat`; `exit` `particles`, `fall`, `fade`. Keyed to V3 word timings or song-form markers. **Rules:**
counts as **one overlay and zero curves**; T5 and T7 apply (grapheme clusters, never split a conjunct); never sacred
text (rule 31); each word on screen for its read time (rule 25).

#### 1.9.6 A-6 The frame as a stage

A singer leans on the frame edge, pushes a caption aside, holds the next wipe back (W06): §1.7.5's fix, one layer
further out.

```json
"frame": { "surfaces": ["right", "bottom"] },
"actors": [ { "id": "singer", "pose": "lean", "on": "frame.right" } ],
"overlay": [ { "id": "cap7", "kind": "caption", "layer": "stage", "sockets": ["edge_l"] } ],
"binds": [ { "kind": "push", "who": ["singer"], "on": "cap7.edge_l", "t": 0.3, "d": 0.4 },
           { "kind": "hold", "who": ["singer"], "on": "bridge.progress", "value": 0.2, "t": 0.8, "d": 0.2 } ]
```

Frame surfaces `frame.left`, `right`, `bottom`, `top` are usable by A9 (lean, sit, climb) and binds; captions and
lower thirds may be `layer: stage` items with sockets; a transition exposes `progress` as a curve target a bind can
hold. **Rules:** a legibility validator (rule 58): a touched caption stays on screen for its read time and is never
removed.

#### 1.9.7 A-7 Beat-locked speech (`line.flow`)

D1's default ("chant on a beat grid") and rap (K01) need a specified, testable, cacheable mechanism.

```json
"lines": [ { "who": "rapperA", "text": "…", "flow": { "grid": "song", "bars": [12, 15],
             "syllablesPerBeat": 2, "swing": 0.12, "anchor": "downbeat" } } ]
```

`flow.grid: "song"` uses the song form (§2.7); words are time-stretched server-side (Rubber Band, §2.8 chain limits)
so syllables land on the grid; `anchor` `downbeat` or `upbeat`; the line mixer ducks the beat under the stresses.
**Gate:** no preset with `flow` is used in a paid reel until the chant and rap stimuli pass the listener test (V13).

#### 1.9.8 A-8 Sign speech mode

A signed line is silent and has its own duration, a new path through System 11.

```json
"lines": [ { "who": "leo", "say": { "mode": "sign", "lang": "ASL", "gloss": ["YOU", "PRACTICE", "YOU"], "d": 2.4 },
             "caption": "You've been practising", "face": { "brows": "up" } } ]
```

`say.mode`: `speech` (default) or `sign`; `gloss[]` looks up clips in a reviewed sign-hand library (§2.2, P2); `d`
replaces TTS timing; captions are mandatory; the speaker signal drives hands, brows and mouth; never mixed with audio
of the same line. **Gate:** rule 56 (a named Deaf reviewer per sign language, or refuse).

#### 1.9.9 A-9 Gravity as a direction (P2)

Actors run up the wall of a rotating corridor (W12); A16d's enum had no direction.

```json
"gravity": { "dir": "set_down" },
"setMotion": { "frame": "set", "pivot": "centre", "keys": [ { "t": 0, "roll": 0 }, { "t": 1, "roll": 360 } ] }
```

`gravity.dir`: a vector `[x, y, z]`, keyable, or `set_down` (the room is the world); the old enum values become
magnitudes. A9 re-seats actors on the surface the vector points at; loose props fall along it; A17 roll past ±30° in
`set` frame is allowed only when `dir = "set_down"`. Safe to defer; reserving the field costs nothing.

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

**(v3) Bangla place content:** `cyclone_shelter` (school shell on pillars, ramp, cattle below, signal-flag pole; P1
by April and September), `post_office` (P1, era swaps 1970s–now), `jatra_stage` (P1, winter), `factory_floor` and
`stairwell` with a flight-by-flight nav graph, `labour_lines` (P1), `ijtema_ground` (P2, gated).

### 2.2 Character system

| Item | P0 | P1 | P2 | Source |
|---|---|---|---|---|
| Drawn parts per style | ~150 | ~120 + 3 garments per world pack | ~80 | 03 §7.4 |
| Archetypes / roles / professions | 33 / 8 / 4 | ~15 / 14 + **(v3)** CPP volunteer, fire warden, garden babu, jatra king, villain, bibek, Baul, Sufi fakir / ~25 | ~5 / 1 / ~6 + wrestler | 03, 11 §4, §8.7 |
| Hands | 21 shapes + 5 grips | 11 + 5 grips | 4 | 11 §5 |
| Rig | v2 rig incl. spring chains; **horror limits (A16b) promoted to P0** | back view, seat IK, chibi, `cartoon_stretch`; **3D talk tier; carried pose family** | sign-language hands | 03 §6, §1.7.3–4 |
| Cast fields, states | `voice`, **`timbre`**, `minor`, `role`, `canon`, **`tier`** | `wet`, `muddy`, `bandaged`, `holud_smeared`, `torn`, **`stained`**; `dialect`; `fit` | — | A16c |

P0 parts, costumes and archetypes are v2's (03 §4.2, 11 §8.7). **Decision:** horror limits are P0 (S cost; S06 and
B02 need them; legal from intensity 2, so `spooky_comic` can use them). **(v3) costumes:** jatra king, villain with a
detachable wig, bibek (winter P1); CPP vest, fire-warden armband, tea basket with `stained` hands (P1). **Respect
fix (rule 47):** 03's "Beggar / *fakir*" row splits into **Baul** (ochre or white robe, ektara), **Sufi fakir**
(patched robe, tasbih) and **beggar** (no spiritual dress), all P1; 03 should be corrected to match.

### 2.3 Creature system

As v2 (04, 09 §1): six P0 body plans + object face kit; ~110 P0 parts with jaw and tongue; 45 P0 creatures and 3
kits; six speech modes; Shobhajatra puppets P0 by mid-March. **(v3):** card pools for insect columns, mice and robots
(P1); goat-on-roof, hens-in-basket and cattle-below poses for floods and cyclones (P1).

### 2.4 Prop system

~160 P0, ~265 P1, ~170 P2 props; 25 base and ~40 `timeless` parts; 15 states; v2's P0 list stands (05 §10d plus
cricket kit, placards, banners, balloons, laundry line, ring light, delivery box; brush and pot P0 by mid-January).
**(v3) P1:** signal-flag set, megaphone, projector with beam, latai, petromax lamp, tea basket, fire-warden kit,
talk-show desk, cloth keys, loops and 5–8 baked sequences, tutorial step sets; toon explosive charge (war71, gated).
**(v3) P2:** lunar lander, rover, submersible, championship belt, wrestling masks, foil blanket, time device, dial
safe, music box.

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
**(v4):** replays, branches, oners, mounted cameras, era per panel and kinetic type (§1.9); fictional handles (§2.11).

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

**Modern moods (v3, P1, procedural).** Pop / dance-pop (100–128 BPM), EDM (build, one bar of silence, drop marker),
hip-hop / trap for Bangla rap beds (808, triplet hats), rock in the Bangla band style, lo-fi with a rain bed; doo-wop,
musical theatre and Norse drone P2. All originals (rule 21), imitating no named song or artist.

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

**Licensed suppliers (12 §1; prices 2026-12-17; one reel ≈ 1,000 billable characters or 60 s, to measure).**

| Supplier | Bangla voices | Accent | Cost per reel | Role |
|---|---|---|---|---|
| Azure Neural | **4**, the same as Edge: Pradeep M, Nabanita F (bn-BD); Bashkar M, Tanishaa F (bn-IN) | BD, IN | $0.015 | narrator; only native BD male |
| Google Chirp 3 HD | **30** (16 M, 14 F) | IN | $0.03 | ensembles (only licensed 6+ men) |
| Google WaveNet, Standard | 4 + 4 | IN | $0.004 | cheap fallback |
| Gemini Flash TTS (paid tier) | the same 30; style prompts; ≤ 2 speakers per call | IN | ≈ $0.014–0.027 | prompted age and mood (untested) |
| Sarvam Bulbul | 37 | IN | ≈ $0.023 | candidate; terms unread |
| Indic Parler-TTS | 6, prompt-described | IN | ≈ $0.001–0.005 self-hosted | Apache-2.0, gated |
| ElevenLabs v3/v4 | library, voice design | varies | $0.08 | canon heroes only, if at all |

Every row but ElevenLabs is free to ~500 reels a month. Dropped: Polly, PlayHT. Drafts only: Edge TTS, Piper `bn_BD`,
AI4Bharat. Mix and cut-over: D4.

**Six men in one reel (casting recipe, P0).** Narrator Azure `bn-BD-Pradeep`; hero and villain two Chirp men far
apart in depth; father and grandfather one Chirp voice, the grandfather with an age chain (−1.5 st, formant −4%,
slower, slight tremolo); Kolkata cousin Azure `bn-IN-Bashkar`; a boy always from a **female** base (+1–2 st, formant
+6–8%, faster). If listeners refuse Chirp's accent (D10), use Gemini, Parler or Sarvam, or **owned timbres**: 8
Bangladeshi actors × 15 min with AI consent (≈ $400–800 once), converted with RVC (P1).

**Chain limits (12 §1.4).** Resample: ±2 st for people, ±5–8 for ghosts and creatures. Rubber Band with formant
preserved: ±3–4 st before it smears খ, ঘ, ঠ. Formant alone: ±8–10%. Chains add no emotion. Child voices are the
weakest output (owned child library with guardian consent: P2).

**Voice-conversion ethics (rule 34).** RVC and IndicF5 targets only from voices we commission with written consent
naming "AI voice model, synthetic speech, commercial social video, unlimited term" (an IP assignment covers the
recording, not the likeness); the consent PDF sits beside the model hash, and a preset without one fails validation;
never a celebrity, politician, reciter, sound-alike or a viewer's voice.

**Listener gate (V13, 12 §5).** 16 native listeners (8 Dhaka, 3 Chattogram, 2 Sylhet, 3 Kolkata or diaspora), ~25 min
on phone earphones, paid by bKash (≈ $70–140), with a hidden human reference and low anchor. Pass: **A** MOS ≥ 3.5 and
within 0.4 of the raw base; **B** ≥ 85% "different" on intended-different pairs; **C** intended age and gender top
answer ≥ 60%; **D** for Dhaka characters, Bangladesh ≥ 60% or "OK for Dhaka" ≥ 70%; **E** each red flag (robotic,
chipmunk, foreign, mocking) < 10%. **v4 stimuli:** one beat-locked chant and one rap line (A-7, `line.flow`) join the
clips, scored on A, D and E plus "on the beat"; `flow` is used only if they pass. Re-run when a supplier changes model
version.

**Singing (V10, 12 §2).** No synthesiser sings Bengali; Udio disabled downloads; Suno Pro output is usable but
probably not ownable, so never for canon themes. **Decision:** an **owned phrase library**: `baul_phrases` (30 × 2
tempi), `kids_songs` (8 originals), `wedding` (12), `lullaby` (6), `bhatiyali` (6), `chant` (12 originals),
`nonverbal` (40: la-la, alap, hum, ulu-dhvani); dry stems tagged with tempo and key, under a release covering
recording, composition and AI processing; fit by ±2 st and ±10% tempo. AI music only for instrumental beds, with a
receipt. **Repertoire:** Lalon, Tagore and anonymous folk are public domain (new recordings only); **Kazi Nazrul Islam
is protected until about 2036: never use Nazrul**; "Amar bhaiyer rokte ranga" is protected: write an original chant.

### 2.9 Text and type

As v2 (six OFL Bangla fonts, caption spec, Bangla digits, grapheme-safe type-on, chalk mask, own placard lettering P0
by mid-January, world scripts P1/P2, signage filter). **(v3):** text effects (P1); `paints[]` (P1, P0 by mid-March);
Chakma and Myanmar Noto fonts in the shaping fixture, P2, only inside reviewed community packs; Korean, Khmer and
Mongolian fonts with the new packs.

### 2.10 World content

Mostly P1/P2. One pack ≈ 35 drawables × 4 styles, about three per M; headwear first (11 §0). v2's 23 packs, 6
non-fiction kits, 7 sports, ~35 professions and 22 moods stand (11 §1–6). **Decision (v3):** eight packs outside
Eurasia, **P2**, each with a **named cultural reviewer before any art** (rule 50); Ottoman/Safavid and Joseon are P1
candidates ranked by analytics (§7.2 #4). Verify every font at download.

| Pack (key, years) | Costume | Places | Props, creatures | Look, music, font | Rules |
|---|---|---|---|---|---|
| **Mesoamerica** `aztec` 1325–1521, `maya_classic` 250–900 | tilmatli, maxtlatl, huipil, ear spools; feather headdress for nobles and priests only | causeway lake city, chinampas, twin-shrine pyramid, market, ball court; jungle pyramid, stelae, cenote | cacao beans, metate, codex, copal burner, conch; jaguar, quetzal, macaw | turquoise, cochineal, maize; huehuetl, teponaztli, clay flutes (not panpipes); Noto Sans Mayan Numerals | sacrifice never shown or implied; deities as carvings; Day of the Dead is modern |
| **Andes** `inca` 1438–1533 | unku with tocapu, yacolla, acsu with tupu pin, llautu; no chullo | terraces, ashlar citadel, rope bridge, storehouses, road, reed boats | quipu, aryballo, kero, foot plough, pututu; llama, alpaca, condor, guinea pig | stone grey, terrace green; quena, antara, wankara (no charango) | living Quechua and Aymara cultures: reviewer; no "lost civilisation" |
| **West Africa** `sahel_empires` 1235–1591 | grand boubou, wrapper, indigo, turban, gold jewellery | mud-brick city, mosque exterior (rule 4), scholars' courtyard, Niger port, salt caravan | salt slabs, gold dust, cowries, manuscripts, kora, balafon; camel, hippo | laterite, indigo, gold; kora, balafon, talking drum; Amiri | Islamic rules 1–6; the griot is a historian, never comic |
| **Southern Africa** `great_zimbabwe` c. 1100–1450 | wrapped cloth and leather, copper beadwork, ankle rattles | chevron stone walls, conical tower, hill enclosure, daga houses, kraal | soapstone birds (display only), beads, mbira; cattle, leopard, fish eagle | granite, savanna gold; mbira, hosho, ngoma | never suggest outsiders built it; the bird is an emblem (rule 44) |
| **Mongol steppe** `mongol_steppe` 1206–1368 | deel and sash, fur-trimmed hat, upturned boots, lamellar (tone-gated) | ger camp, ovoo, relay station, river crossing, trade city | composite bow, urga, paiza; horse herds (A1), camel, yak, eagle | sky blue, felt white; morin khuur, drum; Noto Sans Mongolian (vertical, T5) | no "horde" framing; rulers generic; conquest ≤ 2 or `grave` |
| **Joseon Korea** `joseon` 1392–1897 (first P1 candidate) | hanbok, po coat, gat hat, braid with daenggi | hanok, palace courtyard, thatched village, market, temple gate (rule 2) | onggi, brush and inkstone, folding screen, jige, gayageum; magpie, folk tiger | dancheong, celadon; gayageum, haegeum, janggu; Nanum Brush Script, Gowun Batang | sageuk parody: no real kings; imitate no drama (rule 36) |
| **Khmer / Angkor** `angkor` 802–1431 | sampot, sbai, tiered crowns for dancers and royals, rank parasols | temple-mountain, naga causeway, relief gallery, baray, stilt houses | palm-leaf manuscripts, gong, ox-cart; elephant, macaque, naga as carving | sandstone, saffron; pinpeat ensemble; Moul, Noto Serif Khmer | living Buddhist site, on the flag: never comic destruction (rules 2, 44); classical dance never parodied |
| **Polynesia** `polynesia` c. 1000–1800 | tapa, pareu, lei, shell necklaces; feather cloaks display-only | voyaging canoe (A17 `rock`), outrigger, atoll, volcanic island, marae (rule 4) | paddle, matting sail, bone hooks, poi pounder; turtle, humpback, frigatebird | lagoon turquoise, star nights; pahu, ipu, nose flute; chant instrumental only | tatau and moko never decoration; haka never comic or by outsiders |

### 2.11 Round-3 content (v4, AUDIT-3 §4.2)

Content gaps fit existing field shapes; each is added at the priority below and built on the calendar or pipeline
track when a reel needs it.

| Item | Fits | Pri |
|---|---|---|
| Vehicle-crowd state `give_way`: lanes part in a ripple from a source (an ambulance in a jam) | A1 vehicle states (§1.7.6) | P1, with vehicle crowds |
| **Fictional handle and avatar generator**: names, avatars and badges that match no real account | screen UI atoms | P1; **P0 if comment-reading or livestream reels launch** |
| Grapple kind `catch`: attach at the end of another body's ballistic arc | §1.7.3 grapple enum | P2 |
| Stop-motion **look**: clay and felt materials, per-frame jitter, cadence on twos, slight set wobble (rule 53) | style layer and grade | P2 |
| Sumo kit: straw-bale ring, belt with grip points, referee robe and fan, salt throw and stomp (rule 54) | sports kit (11 §7) | P2 |
| Event `snow_slide`; snow as an A6 region material (burial depth, powder spray) | A7 events, A6 | P2 |
| Modern West Africa region pack: gele, aso-ebi, agbada, Lagos street, canopy party, Afrobeats mood | region overlay (§3.2) | P2, **pending D14** |
| Voices for modern world locales (Nigerian English, Pidgin, Yoruba; world accents generally) | V1 base voices, V8 | P2, pending D14 |

**Backlog (variants today; a recipe when analytics or the calendar asks):** quiz studio, school auditorium,
hidden-camera and camera-trap chrome, sports-day kit, street-magician kit, mela lost-and-found booth, circus big top
and trapeze, chess clock, constellation overlays, clot, hotel corridor.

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
`memory_flashback` is a filter, not an era; a `year` on a boundary admits both packs (Partition, 1947); real rulers
are generic and regime insignia never drawn (rules 26–27).

### 3.2 Overlays and the calendar track

Region and festival overlays are data (01 §3.1–3.2) and set the crowd pool. Regions: **P0** `village_generic`,
`dhaka_modern`; **P1** `old_dhaka`, `river_char`, `sundarbans`, `sylhet_tea`, `chittagong_coast`, `kolkata`,
`diaspora_gulf`, `diaspora_london`, `haor`; **P2** `north_bengal`. **v3:** `hill_tracts_indigenous` leaves the region
list and becomes **community packs** (rule 49).

Each seasonal pack ships **one month before its date** with a stated fallback. Lunar dates move about 11 days earlier
each year. Rows marked **(owner)** are proposed slots for D5.

| Season (2027) | Date (approx.) | Ready by | Pack | Fallback if the ability is missing |
|---|---|---|---|---|
| Winter pitha, wedding, holud, **jatra (v3)** | Nov–Feb | now | `winter_pitha`, `gaye_holud`, `wedding`, `jatra` | guest strip, two-person gate; jatra with chant instead of song |
| **Shakrain kites (owner)** | ~14 Jan | mid-Dec | `shakrain` (Old Dhaka roofs, latai, fire-breathers) | kites as tracked props cut between roofs |
| **Bishwa Ijtema (owner, gated)** | January (verify) | December | `ijtema` (canopy, pontoon) | far strips and rows from behind |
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

Each rule is data (a tag, flag or validator), not only prompt text. Rules 1–42 are v2's in short form (sources in
01–11, 09 §5 and §8); 43–50 are v3's; **51–58 are v4's, provisional** until the owner reviews them (AUDIT-3 §4.3);
amendments are marked. Four further round-3 policies are owner decisions D11–D14 (§7.1).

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
| 38 | **Disasters (amended):** `grave`; no comic floating; drowning by absence; **capsize, sinking and quake shots end before people are in the water or under debris; real launch and factory disasters only as unnamed `tragedy`**; survival and rescue scope is D11 | A6, A17 + tone |
| 39 | **Sacred crowds (amended):** jamaat, puja, funeral, Ijtema, 1971, protest review-gated; no laughs or stings; prayer rows and **seated congregations** from behind or wide | crowd validator |
| 40–42 | Sensitive beats warn before render; "AI info" label on; **(amended)** gated reels reviewed by the owner's checklist, **community and world-culture packs by a named external reviewer**; Shobhajatra name a text slot | publish step |
| **43** | **Advice.** Reels tagged `finance`, `health`, `legal`: no personal recommendations; a "not advice" card ("এটি পরামর্শ নয়") ≥ 2 s; figures only from the script with a source; no real tickers, banks or apps; no promised returns, cures or dosages; health reels end with "see a doctor"; never for children | format validator |
| **44** | **Real flags and national symbols** (incl. emblems such as the Angkor silhouette, the Zimbabwe bird): only in factual history, sport and news-explainer formats, drawn to a verified spec; never altered, comic, burnt, on the ground or worn for a joke; separatist and disputed flags never; otherwise generated fictional flags | asset tag |
| **45** | **Refugees and crises.** Ordinary life and agency first; no pity framing, donation calls or aid-agency logos; no political claims beyond sourced facts; the violence that caused flight referred to, never shown; never comic; review-gated | `humanitarian` gate |
| **46** | **Communal violence.** Never shown as action; nobody marked by religion during violence; aftermath by absence; no desecration of any faith's symbols; rescue across communities allowed; real incidents only in sourced history formats; `grave` × 0 | `communal` gate |
| **47** | **Baul, Sufi and other spiritual practitioners** are artists and seekers, never beggars or comic figures; separate costume rows (§2.2); akhra and mazar follow rule 4; a con-man "pir" plot targets the con, not the practice | role tags + critic |
| **48** | **Indigenous peoples.** Named by their own names (Chakma, Marma, Garo/Mandi, Santal …); never exotic, primitive or comic; jum farming never "backward"; festivals not backdrops for Bengali leads; displacement history only as sourced facts at `grave`, reviewed | culture gate + critic |
| **49** | **Community packs: reviewed or refuse.** A reel centred on a community outside the Bengali mainstream (Rohingya, CHT peoples, tea-garden, Urdu-speaking camp, Bede communities …) uses only a `reviewed` pack; else the validator **refuses**, never substituting generic "poor" or "village" parts | culture gate |
| **50** | **World cultures.** Non-European packs need a named reviewer before art; sacrifice never shown; sacred practices (haka, moko and tatau, feather cloaks, temple dance) never comic or decorative; no "savage", "lost" or outsider-built framing | culture gate |
| **51** (v4, prov.) | **Roasts, rap battles, diss lines** target skill, style and ideas; never dialect (rule 9), skin, body, religion, caste, disability or family women; profanity filter by page setting | critic + line filter |
| **52** (v4, prov.) | **Debate motions** come from a whitelist of everyday motions; no religion, party politics, 1971 disputes or communal topics | script tag + list |
| **53** (v4, prov.) | **Stop-motion is a look**, not a fifth base style: cadence + material + grade over Toon World, exempt from the four-style CI rule like A16a layers; imitates no studio's house style (rule 36) | style validator |
| **54** (v4, prov.) | **Living rituals in sport and performance** (sumo's rites, haka, temple dance): rule 50 extended to living practice; shown respectfully or not at all, never the comic beat; performing wild animals P2 and never mistreated | culture gate |
| **55** (v4, prov.) | **Rule 43 and fiction:** rule 43 applies when a reel explains a real medical, financial or legal mechanism; clear fiction (a nanobot) needs only a "fictional technology" card | format validator |
| **56** (v4, prov.) | **Sign language:** only from a reviewed sign library with a named Deaf reviewer per language (ASL, BdSL); signs never comic, never invented; otherwise refuse | culture gate (A-8) |
| **57** (v4, prov.) | **Real public place names** (metro stations, hospitals) allowed as plain text; agency logos, marks and liveries generic (rule 12) | signage filter |
| **58** (v4, prov.) | **Touchable captions** (A-6) may be pushed or held for ≤ 1 s, stay on screen for their read time and are never removed (rule 25) | legibility validator |

**Community pack:** an era pack's 9 columns plus `language` (V8), `script`, `reviewer` (named, dated), `sources`,
`sensitive_topics[]`, status `none` → `draft` → `reviewed` → `revoked`. Building any is D2; first candidates
tea-garden communities and Chakma.

### 3.4 Licence rules

1. Every asset carries `{source, url, licence, attribution, commercial, browser_ok}`; paid reels refuse
   `commercial:false`; CI fails CC-BY without a credit string. No share-alike, GPL art or non-commercial sources in
   the core kit; recheck at download.
2. The live preview counts as redistribution: restricted files stay on the render server.
3. Voices are assets: a supplier without a commercial right serves drafts only. Music is procedural or owned;
   third-party tracks P2 and logged. Singing is owned (V10).
4. Recorded sound comes from green-tier sources or our own recordings, with a **receipt** per file (URL, licence,
   date, ID) and `mic`. **Meta Rights Manager** risk is music, not short SFX: keep receipts, layer and EQ every SFX,
   prefer Mixkit (registering forbidden) and unregistered pro libraries; no Pixabay music; never BBC.
5. GPL audio tools (Rubber Band, SoX, Praat) run on our server only.

| Tier or source | Status |
|---|---|
| **Sound, green** | Freesound CC0, Sonniss GDC (no resale, no AI training), Kenney audio, Mixkit SFX, OpenGameArt CC0, Free Firearm Sound Library, our recordings |
| **Sound, amber** (receipt and check) | Pixabay SFX, 99Sounds, ZapSplat |
| **Sound, red** | BBC Sound Effects, Freesound CC BY-NC, YouTube Audio Library off-platform, ripped TV and film, Pixabay music |
| Kenney, KayKit, Quaternius (extras **verify**), Poly Haven, ambientCG, Smithsonian OA, Openclipart, Open Peeps, Open Doodles, VSCO 2 CE, VCSL | CC0: monetised, no credit, browser yes |
| Poly Pizza, Sketchfab CC0, OpenGameArt, Freesound, Twemoji, game-icons.net; Wikimedia, BHL, Thakurmar Jhuli 1907 | per file CC0 / CC BY / public domain |
| Libraries (DragonBones, three-vrm, gltf-transform, vtracer, rough.js, perfect-freehand, Tone.js, ZzFX, jsfxr, Rhubarb; harfbuzzjs **verify**); Fluent and Noto Emoji; Humaaans (**verify**) | MIT / ISC / OFL / Apache |
| Blender, Rigify, potrace, MPFB2 | GPL tools; our output is ours |
| Mixamo, CMU (**verify**), Synty, Sonniss, Pixabay SFX | baked or server-side only |
| **Remotion** | free for ≤ 3 people; else $0.01 per render, $100/month minimum (D3) |
| **Fonts:** Noto Bengali, Hind Siliguri, Anek, Tiro, Atma, Mina, Baloo Da 2, Galada; world and pack scripts (Noto Chakma, Myanmar, Mongolian, Mayan Numerals, Serif Khmer; Moul; Nanum Brush Script, Gowun Batang; Amiri) (**verify** each) | OFL (some Apache) |
| **Voices** (§2.8); **voice tools** RVC, IndicF5 (consented targets only, rule 34), Rubber Band, ffmpeg, SoX, Praat | commercial terms per supplier; tools server-side |
| **Singing:** commissioned recordings with a written release; Suno and Eleven Music for instrumental beds only, with receipts | V10, D1 |
| **Do not use:** OpenMoji, LPC, AMASS/HumanML3D/BABEL/Motion-X, MB-Lab data, Human Generator, Spine examples, BBC RemArc, Pixabay music, MMS-TTS, XTTS-v2, Li fonts; SolaimanLipi unless OFL; Udio; Edge TTS, Piper `bn_BD`, AI4Bharat in paid reels | share-alike, NC or unclear |

### 3.5 Technical rules

T1–T7 and T9–T12 stand from v2: determinism, intent not geometry, cheapest repair, additive fields, complex scripts
in 3D only via CanvasTexture or DOM (CI renders "ক্ষ্ম, র্ক, ন্ত্র, কি, কে, কৈ, শ্রী, ১২৩"), fonts before the first
frame, grapheme-cluster animation, the 4:5 safe box, preview then render, 2D first, retry/timeout/fallback.

| # | Rule (v3) |
|---|---|
| T8 | **Budgets per shot.** 3D: ≤ 4 **hero** rigs + ≤ 4 **talk** rigs (pending benchmark), ≤ 150 k triangles, ≤ 150 draw calls, 1 directional + 1 hemisphere + ≤ 2 point lights, ≤ 500 particles, textures ≤ 1,024 px. 2D: ≤ 8 faced rigs. Abilities: ≤ 2 crowds (vehicles count); ≤ 60 on a carrier; live feeds ≤ 1 (3D) or 2 (2D); nesting 1; ≤ 4 curves, ≤ 2 events (one transform); one `setMotion`, ≤ 12 loose props; ≤ 2 binds of ≤ 6 agents; one active grapple; ≤ 8 combat beats; ≤ 8 routine performers; ≤ 6 overlays, ≤ 2 stage-layer, ≤ 2 handoffs; ≤ 1 reflector (3D) or 2 (2D); one waterline; ≤ 12 floating props; travel ≤ 4 s; panels ≤ 3 places; writes ≤ 40 Bangla characters at ≥ 0.4 s per word; one paint; **v4:** one `type` track (one overlay, zero curves); one camera mount, one `cam_detach`; `in_shot` ≤ 6 changes; budgets per segment in a stitched run |
| T13 | **Pair matrix:** every pair of A1–A20 is combinable with a benchmark shot, or refused by the validator (§1.8) |
| T14 | **Performer tier** is chosen by projected height, never by the director; a shot needing more named performers than its tiers allow is split or routed to coverage |
| T15 | **Set transform first:** both stages draw everything inside the set transform group from Phase 0 (§1.5) |

---

## 4. Combinatorics

What counts is looks a viewer can tell apart on a phone in about 2 seconds (08 §4.3). Realistic counts at P0: places
~55,000, characters ~100,000, creatures ~1,200, props ~30,000, ~600 felt shot variants, ~1,000 performances, ~15
voice presets × chains. v3 and v4 add felt variety with little art: 7 tone presets, seated postures, `setMotion`, era
per shot and per panel, paints, ~6 voices per reel, and the edit layer (replays, oners, mounted cameras, kinetic
type). One reel uses 3–6 settings, 2–8 characters, 10–25 hero props, 8–20 shots, 2–6 voices, 0–2 crowds.

**Sameness** comes, by weight, from palette + light, the hook shot, hero props and set, cast looks, format and genre
pack, and camera tuple; also horror converging on village night, ensemble voices and every crowd standing.

**Freshness engine.** One page memory of the last 30 reels; one merged signature per shot:

```
signature = { format, genre_pack, tone:{register, intensity}, era (per shot), region, festival, place_family,
              module_ids, layout_seed, palette_id, light_preset, season, weather, curve_kind, set_motion,
              hero_props[], cast_looks[], voice_presets[] + timbre, crowd_pool + posture, formation,
              shot: (pov, size, angle, framing, move, lens, placement), bridge, take, sting, grade,
              ambience_bed, music_mood }
```

Rules (v2's, with v3 changes in bold): distance weights palette + light 0.3, hero props 0.25, camera 0.2, layout 0.15,
cast 0.1, over 30 reels; hook `(pov, size, move)` never repeats in 10, **a set transform or `setMotion` counts as a
move**; no `(place_family, palette, light)` repeat in 10 and no horror place-family repeat; format differs from the
previous 2; take, sting, grade, light preset not reused in 5; non-canon looks not reused in 30; **intensity 3 in ≤ 3
of 10 reels, `spooky_comic` plus horror ≤ 4 of 10**; cast pairwise different on 2 of 4 look levers **and on voice or
V6's timbre offsets**; canon fields exempt; series parts compared with earlier parts; **(v4) linked shots (`repeat`,
`variant`, `branch`) are exempt from re-roll and never count as a repeated hook; a stitched run counts as one move**.
**Re-roll order:** light → palette → framer and camera → dressing → crowd pool and posture → module → place family.
**Target:** < 5% of simulated reels share palette + light + place with one of the last 10.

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

### 5.2 Headline, all banks

| Bank | At P0 (scope) | By Ph 3 | By Ph 4 | By Ph 5 | By Ph 7 | By Ph 8 | Never, or partly at best | Refused |
|---|---|---|---|---|---|---|---|---|
| Bangla B01–B25, v2 map | 4 | 2 | 2 | 5 | 10 | 11 | 14 | — |
| Bangla B01–B25, **v3 map** | **7** (+1 if series launch) | 8 | 13 | 16 | 21 | 21 | 2 (singing: B15, B22) | 2 (B05, B06 until community packs) |
| World N1–N25, v2 map | 0 | 0 | 0 | 3 | 9 | 12 | 13 | — |
| World N1–N25, **v3 map** | 0 (by design) | 0 | 3 | 7 | 15 | **24** | 1 (N24, singing) | 0 (N4 gated on a reviewer) |
| Bangla K01–K15, v3.1 as written | 4 | 4 | 6 | 9 | 13 | 13 | 2 partly (K01, K07) | 0 |
| Bangla K01–K15, **v4** | **4** | 4 | 6 | 9 | 14 | **14** (15 if the rap stimulus passes) | 0 | 0 |
| World W01–W15, v3.1 as written | 1 | 0 | 0 | 2 | 4 | 9 | 4 partly, 2 never | 0 |
| World W01–W15, **v4** | **1** | 0 | 0 | 3 | 5 | **14** | 1 (W14: content + D14) | 0 |

Phase columns are cumulative and count first phases; "At P0" is a scope, not a date. **Reading:** in round 3 every
Partly beat and one Never were each fixed by a single v4 field (§1.9); with them reserved, **28 of 30 key beats have
a phase** (29 if the rap passes the listener test). Item coverage stays a diagnostic: K07 scored 94% and was Partly,
W14 75% and failed for reasons no item count shows.

### 5.3 Rounds 1 and 2, reel by reel

Full tables are in AUDIT-1 and AUDIT-2 (and v3.1 of this file). Under v3/v4: **Bangla at P0** B01 (2D), B02, B08,
B18 (Ph 3), B19, B20, B23 (Ph 5), B21 if series launch; partly at P0 B09, B13, B16. **Never** until singing: B15,
B22 (chant only, now `line.flow`), N19's song, N24. **Refused** until community packs: B05, B06 (D2). Every other
round-2 reel has a phase from Ph 4 to Ph 8, N4 gated on a reviewer. Round 1's twelve all work on paper: at P0 S05,
S06, S08 (gated on D8), S19 (in season), S24; R24 by Ph 5; S10, R25, R4 by Ph 7; R7, R10, R11 by Ph 8.

### 5.4 Where the P0 line falls (corrected in v4)

v3 said "no world reel works at P0". That is true of world **eras and regions** (P1/P2 by design, §2.10), **not of
modern English reels**: W10 (a horror chat story; the doorway reflected in the phone's black glass) works at P0, and
so would any modern English reel set in phones, homes, schools and offices, because those parts are P0 and language
lives in captions and voices. The P0 line is drawn by **setting and era**, not by language. Every festival, region and
world-era setting waits for Phase 7–8 content, as intended.

### 5.5 Round 3, reel by reel (AUDIT-3; v4 outcome)

| Reel: key beat | v4 outcome | Settled by |
|---|---|---|
| K01 rap battle: last bar, silence, roof erupts | Ph 5 if the rap passes | A-7, A-5; rule 51 |
| K02 trawler storm: 25° roll, collar grab | Ph 7 (Flat Ph 3) | A8 × A17; D11 |
| K03 silent metro: note on the glass | Ph 7 | rule 57 |
| K04 rajbari oner: the reflection stops | **At P0**, Ph 2; one take Ph 4 | A-2 |
| K05 camera trap: tiger turns from the mask | Ph 7; sniff Ph 8 | A-3 |
| K06 sports day: ending B | **At P0**, Ph 3; branch Ph 4 | A-1; D13 |
| K07 bidai split timeline: panels merge | Ph 7 | A-4 |
| K08 lost child at a mela: heads turn | Ph 7 | — |
| K09 street magician: replay shows the palm | Ph 4 | A-1 |
| K10 ball through a window: rewind shows the six | Ph 4; ball-cam Ph 5 | A-1, A-3 |
| K11 ambulance: the jam parts | Ph 5 | `give_way` |
| K12 quiz show: answer locks | Ph 5 | rule 36 |
| K13 debate: silence, hall stands | **At P0**, Ph 3 | rule 52 |
| K14 hidden-cam prank: ghost on camera only | **At P0**, Ph 3 | D12 |
| K15 reading comments: card slaps | Ph 5 | handle generator |
| W01 stop-motion circus: the catch | Ph 8 | `catch`; rule 53 |
| W02 sumo trailer: lift over the edge | Ph 8, gated | sumo kit; rule 54 |
| W03 chess duel: pawn to queen | Ph 8 | — |
| W04 aurora poem: words ride the aurora | Ph 5 | A-5 |
| W05 helmet cam: camera torn off | Ph 8 | A-3; D11 |
| W06 jazz club: caption pushed aside | Ph 8 | A-6; rule 58 |
| W07 caravan: lines between stars | Ph 7 | — |
| W08 phoenix: burn, ash, chick | Ph 8 | — |
| W09 nano-robot: clot dissolves | Ph 7 | rule 55 |
| W10 horror chat: doorway in the glass | **At P0**, Ph 5 | — |
| W11 Deaf barista: customer signs | Ph 8, gated | A-8; rule 56 |
| W12 rotating corridor: up the wall | Ph 8 | A-9 |
| W13 century oak: world changes round it | Ph 8 (match cuts); one take A-4 | A-4, A-2 |
| W14 Lagos owambe: money-spray dance | **Never** until D14 | D14; §2.11 |
| W15 livestream: cat wins the fight | Ph 5 (pixel Ph 8) | handle generator |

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

Variation on today's kit, then the Bangla core, then breadth; contracts in Phase 0; each ability 2D first; calendar
and pipeline tracks beside the phases.

| # | Phase | Item | Abilities | Schema-P0 | Size |
|---|---|---|---|---|---|
| 1 | **0 Contracts** | Catalogue records, licence fields, `timeless`; **`strokes`, `steps`, sound `tier`/`mic`, `culture`** | A16g | yes | S–M |
| 2 | 0 | Staging schema with all ability fields, **incl. §1.7.1–1.7.11 and the edit and frame layer A-1 to A-9 (§1.9; `in_shot` as a list)** | all | yes | M + S |
| 3 | 0 | **Tone axes**: presets, caps, locks, effects by register | A14 | yes | S |
| 4 | 0 | Seeds **keyed only on `shot.seedKey` (§1.9.1)**, page memory, v3 signature, re-roll **with linked-shot exemption**; palettes; light presets; 4:5 box | — | yes | S–M |
| 5 | 0 | Curves core; **set transform as scene root** | A7, A17 | yes | S |
| 6 | 0 | Views plumbing, `visibleIn`/`lookIn` | A2, A3, A12 | yes | S |
| 7 | 0 | Safety validators (tone, minors, signage, real people, critic, flash linter, AI label) **+ rules 43–58, culture gate, pair-matrix harness** | rules | yes | M |
| 8 | 0 | Text surface rule, captions, fonts, shaping fixture, grapheme animator | — | — | S |
| 9 | 0 | Render benchmark (both GL backends) **+ 8 talk-tier performers, VAT on a rolling carrier; v4: a four-segment stitched oner (K04), a 3D grapple on a rolling deck (K02), a replay re-rendered from `seedKey` with a new camera, pixel-identical on unchanged layers (K09)**; preview-then-render | T8, T14 | — | S |
| 10 | **1 Feel and voice** | P0 moves, transitions, contact bus, comic symbols, sound words | A16j | — | M |
| 11 | 1 | Procedural SFX, beds, 6 moods, stings; **song form; recorded-tier plumbing** | Sys 9 | — | M + S |
| 12 | 1 | Voice V1–V7, V9, V11, licensed supplier mix (Azure + Chirp); **timbre chains (P0); megaphone and PA chains; listener gate V13 (≈ $100, with chant and rap stimuli) before presets freeze** | Sys 11 | — | M + S |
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
| 28 | 4 | Fill/count/condition, `cut`; 2D events (collapse, grow, time-lapse, `transform_set`, `erode`); tracked subject; **v4: replay, variant and branch solver (A-1), 2D stitched takes (A-2)** | A7, A16e, A16i | — | M + M + S |
| 29 | 4 | FP hands 2D **+ ~20 verbs, `cloth_action` (smear, loop, cutaway), tutorial step sets** | A13, A19 | — | M + M |
| 30 | **5 Screens, formats** | UI atoms, screen kits, POVs, formats + tutorial, music video, ASMR, heist, trailer; **v4: camera mount presets (A-3), era per panel (A-4), kinetic type (A-5), `line.flow` (A-7, if the listener test passes), handle generator** | — | — | M + S + S |
| 31 | 5 | Feeds, show-in-show (**+ talk show, projector**), CCTV grid, panels | A3 | — | M + S |
| 32 | 5 | Overlays and maps **+ stage layer, `handoff`, candlestick, HUD curves** | A11 | — | M + M |
| 33 | 5 | **Routine (2D) + modern moods** | A18 | — | M |
| 34 | **6 Creatures** | Face kit; Q4, BW, FS rigs; ghost pack; swarm; **insect, mouse, robot pools**; sockets, herds, mouths | A8, A1 | — | L + M |
| 35 | **7 Eras, combat, 3D** | Bangla P1 packs (factory, tea garden, post office, court), region overlays | — | — | M–L |
| 36 | 7 | World P1 packs (11 §9 order; Ottoman/Safavid, Joseon if ranked) | A16g | — | M each |
| 37 | 7 | Combat by intensity; **3D grapples, kabaddi**; P1 sports and non-fiction | A8 | — | M + M |
| 38 | 7 | 3D crowds, underwater, reflections; **3D talk tier, routine, set motion**; morph, growth, 3D collapse and transform | A1, A6, A7, A12, A17, A18 | — | M + M + M |
| 39 | **8 Long tail** | x-ray, cutaway, pixel layer, dialect, singing (if D1), 3D FP hands; P2 eras, sports and §2.11 content; 8 non-European packs after reviewers; stunts, volleys, siege kit, material spread, world scale, relay; **v4: `cam_detach` and lens contact (A-3), frame as stage (A-6), sign mode (A-8, gated), gravity direction (A-9)**; community packs (if D2) | A11, A16, A20 | — | ongoing |
| — | **Calendar track** | §3.2 (v3 rows: jatra, Shakrain, Ijtema, deck crowds, alpana paints, cyclone packs, erosion) | — | — | ~S per pack |
| — | **Pipeline track** | CC0 import and restyle, baked clips, Blender generators, CI style check, own SFX and lettering; **stroke-ordered paint art, cloth keys and 5–8 Blender cloth bakes, ~200 CC0 sounds with receipts, one kitchen session, singing phrase library (if D1)** | 08 | — | 2–8 h per generator |

**Rough totals:** Phase 0 ≈ 10–28 engineer-weeks, 1 ≈ 11–24, 2 ≈ 17–38, 3 ≈ 12–31, 4 ≈ 11–22, 5 ≈ 12–24,
6 ≈ 8–16, 7 ≈ 24–52: about **105–235** for Phases 0–7, plus **v4's edit and frame layer, 4–7** (≈ 1 in Phase 0, the
rest in Phases 4, 5 and 8): **≈ 110–240** in all.

**Decisions on order.** All v3 and v4 fields enter the Phase-0 schema: cheap now, a renderer rewrite later. Timbre
chains join Phase 1 because every ensemble reel speaks. 2D events move from Phase 7 to Phase 4 because three Bangla
beats need them (B04, B09, B25). The routine waits for Phase 5 so it lands with the song form, music-video format and
modern moods it depends on.

---

## 7. Open questions

### 7.1 Owner decisions

Only the owner can answer these; each blocks named work.

| # | Decision | Options | Blocks | Default if unanswered |
|---|---|---|---|---|
| D1 | **Singing budget** | (a) no singing: chant on a beat grid (`line.flow`, §1.9.7) and instrumentals with karaoke captions; (b) **commission the owned phrase library (§2.8 V10): ≈ 7 sessions × $50–150 = $350–1,000 one-off**, quotes pending; (c) synthesis: **not available**, no supplier sings Bengali (12 §2) | B15, B22, N19 (song), N24; any kids' or music page | (a); research recommends (b) |
| D2 | **Community reels: yes or no** | (a) no: rule 49 refuses Rohingya, CHT, tea-garden and similar reels; (b) yes: fund reviewed packs, starting with tea-garden communities and Chakma, each with a named reviewer | B05, B06, B07's dialect; Biju calendar slot | (a) |
| D3 | **Team size for the Remotion licence** | ≤ 3 people (counting contractors): free; more: $0.01 per render, $100/month minimum | render cost per reel; regeneration policy | assume > 3 and budget $100/month |
| D4 | **Licensed voice mix and when to leave Edge TTS** | (a) Azure only (native BD, 2 men); (b) **Azure + Chirp 3 HD** (+16 men, bn-IN accent); (c) + Gemini for prompted age and mood; (d) + owned timbres ($400–800 once); (e) ElevenLabs for canon heroes. Costs §2.8. When: first monetised reel, launch or a revenue threshold? | Phase 1 supplier choice; canon voice locks | (b), at the first monetised reel |
| D5 | **Calendar slots** | confirm Shakrain (mid-Dec), Bishwa Ijtema (gated, Dec), cyclone packs (April, September), jatra (winter), launch-deck crowds for Eid ul-Fitr; drop the rest knowingly | §3.2 | ship only v2's slots plus cyclone |
| D6 | **Series at launch** | yes makes canon (A15) P0 | B21, S-series | no |
| D7 | **Child-safety table sign-off** (rule 22 and its v3 amendments) | approve as written or edit | enforcement of rule 22 | enforce as written, flag for review |
| D8 | **Approvers** for jhar-phuk tone (rule 35), sacred crowds (39), 1971 maps (32), community, world-culture and sign reviewers (49, 50, 56) | named people | gated reels; world P2 packs | gated reels not rendered |
| D9 | **January packs before Phase 0 ends** | accept §3.2 fallbacks, or pull A5 and 2D crowds forward | Ramadan, Ekushe 2027 | accept fallbacks |
| D10 | **Kolkata accent for Dhaka characters** | (a) accept Chirp/Gemini bn-IN voices for any role; (b) accept only for minor roles and Kolkata characters; (c) refuse: Dhaka leads only from Azure bn-BD, owned timbres or a voice that passes test D | casting recipe; D4 | decide after listener test D; until then (b) |
| D11 | **Survival and rescue stories** (rule 38's scope): storms at sea, avalanches, where nobody dies | (a) keep rule 38: always `grave`, no burial shown; (b) allow `tense` or `heroic` × ≤ 2 when the script tags `survival` and nobody is harmed on screen; burial shown only by absence (a glove, a dog digging); never minors | K02, W05; cyclone and flood rescue reels | (b) |
| D12 | **Prank policy** | (a) no prank reels; (b) fiction between named consenting characters only, reveal required; no fake emergencies, police, kidnap, death or injury; never on elders, minors or the public; no copyable dangerous stunts | K14; hidden-camera formats | (b) |
| D13 | **"Comment A or B" endings** (engagement bait under Meta's demotion rules; **verify** current wording) | (a) show both endings, never ask for comments as a vote; (b) allow a soft "which would you pick?" card if Meta permits | K06; every branch format (A-1) | (a) |
| D14 | **Modern living cultures outside Bangladesh** (Lagos, Mexico City, Seoul today) and **banknotes** | (a) none until asked; (b) treat modern region packs like rule 50 packs, a named reviewer before art; currency always fictional notes (extends rule 44) | W14; B-7, B-8 (§2.11) | (a) for packs; fictional notes always |

### 7.2 Still open (research and engineering)

1. **Canonical skeleton**, incl. jaw, tail, wing, spring chains and grip points (`waist`, `thigh`, `ankle`,
   `under_arms`). Blocks Ph 3, 6.
2. **Era enum sign-off** with the 8 new keys and `year` seams; the `nostalgia` ↔ `retro_80s/90s` and `future` ↔
   `cyberpunk` merges.
3. **Anti-repeat thresholds**, incl. intensity and spooky windows and linked-shot exemptions, tuned on simulated pages.
4. **Genre ranking** against the page's Facebook analytics (also ranks Joseon and Ottoman/Safavid for P1).
5. **Licences:** Humaaans, Mixamo video, CMU in the browser, Quaternius and KayKit extras, 99Sounds, e5/bge-m3, every
   pack font.
6. **Render time, director cost, pair matrix:** measured by the build audit (§8.2).
7. **Voices and music (12 §7):** billable characters per supplier (20 scripts); Gemini age and emotion prompting in
   Bangla; Sarvam terms; VCTK and DiffSinger licences; Bangladesh copyright term (Copyright Act 2023); Meta Rights
   Manager wording; three Dhaka studio quotes.
8. Smaller: map base data; canon originality check; lettering subset; tone preset per format and whether users may
   raise intensity; catalogue-first vs Set Builder; simulation cache; 21 P0 hand shapes; a sign-library source (A-8).

### 7.3 Unverified facts

Microsoft's terms on the Edge endpoint; gender of the Parler and Gemini voices; SolaimanLipi OFL copy;
troika-three-text with Bangla; regional accents by prompt; Meta's wording on AI labels, stylised violence, advice
(rule 43) and **engagement bait (D13)**; harfbuzzjs licence text; the Shobhajatra rename; 2027 Ijtema and SSC dates;
every §2.10 font.

---

## 8. RESEARCH STATUS: final conclusion

### 8.1 Research has converged

Paper research is finished. The evidence is the **kind** of gap each round found, falling one level per round:

| Round | Reels | Items missing | Architectural gaps found | Severity |
|---|---|---|---|---|
| 1 (AUDIT-1) | 50 | 22% | ~10 **systems** missing: crowds, water, possession, screens in scenes, voice | whole abilities |
| 2 (AUDIT-2) | 50 | 6–8% | 10 **contract changes** to those abilities: eras per shot, set motion, grapples, routine, stage overlays, postures, paints, tone axes, soft objects, sound tiers | contract |
| 3 (AUDIT-3) | 30 | 7–9% | 9 **fields**, all minor, all in one layer (edit and frame) plus two voice modes | optional field |

Round 3's twenty new settings (a trawler, a metro, a circus, sumo, an avalanche, the inside of a vessel …) produced
**zero** architectural gaps: the world model holds. Every remaining field
came from a deliberately exotic **format**, and §1.9 now covers that layer. With v4's fields reserved, 28 of 30
round-3 key beats have a build phase; across all banks, what still fails is held by owner decisions (singing D1,
community reels D2, modern world cultures D14), not by missing structure. A fourth paper round would add region
packs, kits and policies and at most one or two niche fields: worth less than it costs. **From here the map grows
content-led:** add a pack, kit or rule when analytics or the calendar asks, with a one-reel check; repeat a full audit
only if a new **format** enters the plan.

### 8.2 What only building can show

- Whether looks are **distinct on a phone in 2 seconds**, in all four styles (Stick and Doodle redraws included).
- **Render time and 3D budgets** on SwiftShader and Lambda: 8 talk-tier performers, VAT crowds on a rolling carrier,
  set motion, and v4's three benchmark shots (a four-segment stitched oner, a grapple on a rolling deck, a replay
  re-rendered pixel-identical from `seedKey`).
- **Director cost and reliability**: whether the cheap models fill the v4 schema in ~20–30 k tokens.
- **Voices**: whether timbre chains, Chirp's accent (D10) and beat-locked chant and rap pass native listeners.
- The 20 × 20 **pair matrix**, anti-repeat thresholds, CC0 sound quality at close-mic level, and the real cost of
  step sets, cloth keys and bakes.

### 8.3 Build-first recommendation

1. **Phase 0 now** (§6 items 1–9): every v3 and v4 field reserved, `seedKey` as the only seed source, `in_shot` as a
   list, the set transform as scene root, rules 1–58 as validators, and the render benchmark run **first**; its
   results decide how much of Phases 5 and 7 is real.
2. **In parallel, the small spends:** the listener test (≈ $100, with chant and rap stimuli), ~200 CC0 sounds with
   receipts, one kitchen session.
3. **A thin 2D Flat vertical slice** through Phases 1–3 aimed at beats that need no new art: K04 (the mirror), K06
   (ending B), K13 (the silence), K14 (the hidden-camera ghost), W10 (the phone glass), then B02, B08, B18 and B01 in
   2D. Render end to end, judge on a phone in Flat, Stick and Doodle, then widen to props, screens and 3D.
4. **The build audit** replaces paper audits: render the Phase-5 reels (B19, B20, B23, N8, N12, N15, N21, N22, N25),
   run the Bangla bank in Stick and Doodle, add 25 English and diaspora reels, play a six-speaker cast to the panel.

### 8.4 Owner decisions needed now (priority order)

1. **D3** team size (Remotion licence: $0 or $0.01 per render, $100/month floor). Sets cost per reel.
2. **D4** voice mix and cut-over from Edge TTS, then **D10** Kolkata accent once the listener test reports.
3. **D9** January packs (Ramadan, Ekushe 2027 are weeks away) and **D5** calendar slots.
4. **D7** child-safety sign-off and **D8** named approvers: Phase-0 validators enforce them.
5. **D11** survival stories, **D12** pranks, **D13** "comment A or B": they set validator behaviour; defaults apply
   if unanswered. Review provisional rules **51–58** at the same sitting.
6. **D1** singing budget (the research recommends the owned phrase library, $350–1,000).
7. **D6** series at launch.
8. Later, before Phase 8: **D2** community reels and **D14** modern world cultures.
