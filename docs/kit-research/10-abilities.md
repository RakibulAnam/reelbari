# 10 Abilities: what the engine must be able to DO

Research and design only. Nothing here is implemented. This file answers the main finding of both audits
(AUDIT-1-bangla §4, AUDIT-1-world §4): the map lacks **abilities**, not objects. The noun inventory in MASTER is close
to complete. What fails is structure: crowds that act, possession, a scene inside a screen, text being written,
water you stand in, change during a shot, three bodies on one prop, creatures as partners, journeys, voices.

Each ability is designed as an extension of the engine that exists today:

- **The contract** is `src/remotion/stage/types.ts`: a `Staging` of `sets` and `shots`. Each shot holds `actors`
  (keyframed `ActorKey`s at spots), `cam` (`CamKey`s), `setKeys`, `actions` (kick, throw, give, drop, hit, fall,
  lift), `vfx`, `weather`, `fx`, `shakes`, `say` and `title`. All times `t` run 0..1 within the shot.
- **The player** is `play.ts`: `playScene()` turns a shot into pure numbers per frame (actor positions, poses, piece
  states, camera, speech). The 2D stage (`Stage.tsx` with the Flat, Stick and Doodle styles) and the 3D stage
  (`stage3d/Stage3D.tsx`) both draw from those numbers. This split is the reason most abilities below are cheap: an
  ability is mostly **new numbers in the player** plus **one drawing routine per stage**.
- **The director** is an LLM that writes the staging JSON per shot (`direct.ts`), checked by validators.

Every ability section has the same parts: story moments, director data (with a JSON example in the style of today's
contract), 2D and 3D rendering, kit content, rules and limits, cost (S ≈ 1–2 engineer-weeks, M ≈ 2–4, L ≈ 4–8, as in
MASTER §6) and priority (P0 most reels or a P0 season, P1 common, P2 niche).

Ability numbers (A1–A16) are used in the architecture, schema and build list at the end.

| # | Ability | Audit gaps it closes | Pri | Cost |
|---|---|---|---|---|
| A1 | Crowds that act | Bangla G1; World S2, S23 (herds, teams) | P0 | L |
| A2 | Several occupants; visibility per camera | G2, G4, G13 | P0 | M |
| A3 | Scenes inside screens; split screens | G3; S12 | P0 | M |
| A4 | Voice system | G10; G42, G44; MASTER #14, #15 | P0 | M |
| A5 | Text written in the world | G5, C1, C2 | P0 | M |
| A6 | Water with depth | G6; S6; G31 | P0 seasonal | M |
| A7 | Change inside a shot | G11; S3, S8, S9, S13, S14, S15 | P0 | M (core S) |
| A8 | Interactions: N bodies, creatures, combat | G8, G9; S21, S22; G26 | P0/P1 | L |
| A9 | Seats and footholds everywhere | G7; G11 (world) | P1 | M |
| A10 | Journeys, travelling sets, map hops, splits | G12; S4, S5, S7, S12 | P1 | M |
| A11 | Diagrams, infographics, maps | S10, S11, S18, S19; G13 (world) | P1 | M |
| A12 | Reflections, cast shadows, silhouettes | S16, S17 | P1 | M |
| A13 | First-person hands | S20 | P1 | M |
| A14 | Violence and tone level | G5 (world); MASTER rules 11, 15, 16; 09 §5.2 | P0 | S |
| A15 | Named canon characters | G15; 09 §6.2 | P1 (P0 if series launch) | S |
| A16 | Other systemic gaps | S1, S24, S25, G13, G14, G32, G34, C11 | mixed | mixed |

---

## Design principles that every ability follows

1. **The director names intent; the engine owns geometry.** The LLM writes `march along route r1`, never coordinates.
   This is today's rule ("A direction never draws anything") and it keeps every ability safe from LLM arithmetic.
2. **Every ability is a pure function of the frame and a seed.** Remotion renders frames out of order and in parallel
   tabs, so a simulation (crowd steering, cloth, water bob) must either be closed-form in time or be replayed
   deterministically from frame 0 of the shot (cheap at the sizes used here) and cached per shot.
3. **Numbers in `play.ts`, drawing in each stage.** An ability adds fields to the `Play` result and one renderer per
   stage family (SVG for Flat/Stick/Doodle, three.js for Toon World). Stick and Doodle may draw a simpler version,
   never nothing.
4. **Validators, not prompts, hold the limits.** Each ability ships its own validator (counts, budgets, safety,
   tone). A shot that fails is repaired by the cheapest change, as the freshness re-roll does (MASTER §4.3).
5. **Fields are optional and additive.** An old staging must play unchanged. New enums extend, never rename.
6. **Budget per shot** (09 §9.3): at most 4 skinned rigs, 150 k triangles, 150 draw calls, 500 particles in 3D.
   Every ability below states what it spends.

---

## A1. Crowds that act

### Story moments

The audit found that the **peak of a reel is often a crowd**: the stadium standing on a six (S02), the shift change
and the thrown mortarboards (S15), the 1952 march and the prabhat feri (S19), the dhunuchi circle (S21), Mongol
Shobhajatra (S22), the human wall at the wedding gate (S23), villagers fleeing a ghost, a medieval army charging
(R4), a news crowd panicking at aliens (R14), zombies shambling (R17), a herd of wildebeest crossing (R23), two
football teams and a stand (R25). Also: a queue at the ration shop, an Eid jamaat from behind, a mob chasing a thief,
a classroom of students turning heads at once, a flock taking off, a school of fish turning.

### Director data

A crowd is a **group actor**: one id, one behaviour at a time, many bodies. It lives in a new shot field `crowds`.

| Field | Values | Meaning |
|---|---|---|
| `id` | string | referenced by actions, camera `on`, and reactions |
| `kind` | `people` \| `creatures` \| `mixed` | creatures use a body-plan recipe (`cow`, `wildebeest`, `crow`, `fish`) |
| `pool` | `extras preset id` \| `auto` | costume pool; `auto` reads era, region and festival overlays (09 §3.2 rule 2) |
| `count` | 3–400 | total; the engine splits into rings |
| `region` | `fill` \| `back` \| `left` \| `right` \| `ring(target)` \| `line(a,b)` \| `stands` | where they stand in the set |
| `formation` | `loose` \| `rows` \| `column` \| `ring` \| `wedge` \| `wall` \| `queue` \| `two_sides` \| `stands` | spatial pattern |
| `keys` | `{t, state, toward?, along?, speed?, spread?}` | behaviour over time |
| `state` | `idle` \| `walk` \| `march` \| `run` \| `flee` \| `charge` \| `gather` \| `disperse` \| `cheer` \| `wave` \| `clap` \| `gasp` \| `laugh` \| `pray` \| `chant` \| `dance` \| `fight_pairs` \| `graze` \| `flock_takeoff` \| `turn_heads` | what every member does |
| `held` | list of item ids with weights | placards, flags, candles, dhunuchi, puppets, torches, mortarboards |
| `side` | `a` \| `b` | for armies and teams: two crowds face each other |
| `ripple` | `{from, ms}` | reaction spreads outward from a point (a six, the bride, the ghost) |
| `hero` | up to 4 actor ids | named actors embedded in the crowd (front ring) |

```json
"crowds": [{
  "id": "march", "kind": "people", "pool": "pak_students_1952", "count": 120,
  "formation": "column", "region": "line(offLeft,offRight)",
  "held": [{ "item": "placard", "w": 0.6, "text": "রাষ্ট্রভাষা বাংলা চাই" }, { "item": "none", "w": 0.4 }],
  "hero": ["rafiq"],
  "keys": [
    { "t": 0,    "state": "march", "along": "r_street", "speed": 0.6 },
    { "t": 0.55, "state": "chant" },
    { "t": 0.8,  "state": "gasp", "ripple": { "from": "rafiq", "ms": 400 } }
  ]
}]
```

Actions accept a crowd as `who` or `to`: `{ "kind": "throw", "who": "grads", "thing": "mortarboard", "to": "sky" }`
makes every mid-ring member throw at once with seeded offsets.

### Rendering, cheap

Three rings, as specified in 09 §3.2, chosen by the engine from projected figure height, not by the director:

| Ring | 2D (SVG) | 3D (three.js) |
|---|---|---|
| Hero (0–4, > 600 px tall) | the full rig, real `ActorKey`s generated from the crowd state | the full skinned rig |
| Mid (10–60, 200–600 px) | 6–10 faceless body **cards** per style and era, drawn as SVG `<symbol>` and placed with `<use>`; 2–4 frame loops per state, random phase; held item composited on the hand | one `InstancedMesh` of a < 500-triangle body; motion from **vertex animation textures** (a baked cycle sampled in the vertex shader, no skeleton); per-instance colour attribute from the pool palette and a per-instance time offset |
| Far (unlimited, < 200 px) | silhouette strip (02 family L) with parallax and a vertical "bob" per segment | impostor quads, or the strip on a plane |

Motion inside the crowd is **steering, not animation**:

- Positions come from a small deterministic steering pass (Reynolds' boids: separation, alignment, cohesion, plus
  "seek path" and "flee point"), replayed from shot start at 10 Hz and interpolated. 60 agents × 10 Hz × 20 s is
  12,000 cheap steps per shot.
- Formations are **slot lists**: `rows`, `ring(target)`, `wedge`, `wall(gate)` and `stands` each generate target
  slots; members seek their slot, so a crowd can **reform** (a loose crowd closes into a wall at the gate).
- `march` and `column` follow a path (a polyline in set space, A10) with lateral offsets per member.
- `ripple`: each member's state change is delayed by distance from the source × `ms` per 100 px, plus 0–300 ms seeded
  jitter. This single rule sells stadium waves, gasps and fleeing.
- `fight_pairs`: members pair up and run a two-pose loop (swing/recoil) facing each other; the dust cloud of the brawl
  effect (07, P1) covers the mid ring. Hero pairs use the combat exchange of A8.
- Herds and flocks: the same steering with creature cards; `flock_takeoff` is a staggered vertical seek with wing
  cycles. Schools of fish turn together by aligning all headings to a shared noise field.
- Sound: one walla bed per crowd state, with a sting on each state change (09 §3.2 rule 4).

References: C. Reynolds, "Flocks, Herds and Schools" (SIGGRAPH 1987) and "Steering Behaviors for Autonomous
Characters" (GDC 1999); three.js `InstancedMesh` and `BatchedMesh` docs; vertex animation texture practice (Houdini
and Unreal "VAT" workflows); limited-animation background cycles (Hanna-Barbera).

### Kit content

- Mid-ring cards: 8 bodies × 4 states (idle, walk, cheer, flee) × P0 pools (village, Dhaka, students, wedding guests,
  prayer rows from behind) per style. P1: soldiers per era, sports fans with jersey colour slot, mourners, zombies.
- Creature cards: cow, goat, duck, crow, fish, wildebeest-like grazer (P1).
- One instanced low-poly body for 3D + 6 VAT clips (idle, walk, run, cheer, clap, flee); creature VAT for Q4 and bird.
- Held-item sprites with a text slot (placard, banner pole for two people, flag, candle, dhunuchi, torch).
- Walla beds: haat, stadium, school, procession, panic, battle (P1).

### Rules and limits

- No faces below the hero ring (no clone faces). Distinctness solver only on heroes.
- At most 2 crowds per shot (two sides of a battle or a match); at most 2 instanced meshes in 3D.
- Sacred crowds (jamaat, puja, funeral, 1971, protest) are review-gated, and may not use `laugh`, comic stings or
  `fight_pairs`; prayer rows are filmed from behind or wide (MASTER rules 4, 6).
- Placard and banner text passes the signage filter (09 §4.5); slogans are original.
- Armies: `charge` and `fight_pairs` obey the tone level (A14): at `implied`, the clash itself is a cut or a dust
  front, never contact.

**Cost: L** (steering + formations S, 2D cards M, 3D VAT M, art across pools ongoing). **Priority: P0** for the 2D
rings and `cheer`, `march`, `ring`, `wall`, `flee`, `gather`; P1 for 3D VAT, armies, herds and teams.

---

## A2. Several occupants of one body or place; visibility per camera

### Story moments

The shakchunni enters the bou at the pond and speaks through her (S08); the ojha drives it out. A jinn possesses a
man; body-swap comedy (mother and daughter swap for a day); a hypnotised servant; an enchanted prince who is a frog;
a parasite alien inside a host (R17); a ghost that appears **only** on the lockup CCTV (S06); a reflection that
does not match (R18, R19); a face missing from a group photo; a ghost visible to the child but not to the parents; a
blurred face in one view only (a witness on the news).

### Director data

Two independent ideas, both on `ActorKey`:

1. **`controlledBy`**: who drives this body now. It overrides behaviour, not identity.
2. **`visibleIn` / `lookIn`**: in which views this actor is drawn, and how.

| Field | Values | Effect |
|---|---|---|
| `controlledBy` | actor id \| `null` | the host keeps face, costume, markers (rule 8); takes the controller's emotion set, gait style, voice blend and alive layers |
| `possess` (action) | `{who: ghost, to: host, t}` | entry beat: the ghost dives into the host (trail + flash), host jerks |
| `exorcise` (action) | `{who: ojha, to: host, t}` | exit beat: the ghost is pulled out as a double exposure and leaves |
| `ghostShow` | `none` \| `double` \| `shadow` \| `eyes` | how the controller shows while inside (double exposure on the skeleton, a wrong shadow, eye glow) |
| `visibleIn` | list of view kinds: `eye` (the main camera), `cctv`, `phone`, `photo`, `mirror`, `water`, `screen`, `child` (a character's POV), `pov:<id>` | the actor is drawn only in these views |
| `lookIn` | `{view: variant}` | per-view variant: `normal`, `ghost`, `blur`, `absent`, `wrong` (a different pose or a smile), `static` |

```json
"actors": {
  "bou":   [{ "t": 0, "at": "ghat.front", "pose": "idle" },
            { "t": 0.4, "controlledBy": "shakchunni", "mood": "angry" },
            { "t": 0.9, "controlledBy": null, "pose": "slump" }],
  "shakchunni": [{ "t": 0, "at": "water", "visibleIn": ["eye"], "ghostShow": "double" }],
  "cctvGhost": [{ "t": 0, "at": "cell.back", "visibleIn": ["cctv"], "lookIn": { "cctv": "static" } }]
},
"actions": [{ "t": 0.4, "kind": "possess", "who": "shakchunni", "to": "bou" }]
```

### Rendering, cheap

- **Possession** is mostly player logic: while `controlledBy` is set, `actorAt` swaps the pose library to the
  controller's set (for example the ghost's "float" idle, slow head turns), disables blinking, and applies the
  **horror limit profile** (A16b) to joint ranges. The double exposure is a second draw of the controller's
  silhouette **aligned to the host's solved skeleton** (`solve(pose)` already gives joint points), at 25–40% opacity
  with a 2–3 frame lag, so it peels off on fast moves. In 3D, a second material pass on the host mesh with an inflated
  normal offset and additive tint does the same. Entry and exit reuse `trail` and `flash` vfx.
- **Visibility per view**: every renderer call gets a `view` argument. The main stage is `eye`. A screen feed (A3), a
  mirror (A12), a photo prop or a POV overlay renders the same `Play` with a different `view`, and the actor filter
  reads `visibleIn` and `lookIn`. In 3D this maps one-to-one onto three.js **layers**: each view camera enables its
  layers (`camera.layers.enable(n)`), so the CCTV render target sees layer 3 (ghosts for CCTV) and the main camera does
  not. In 2D the filter is a simple `if`.
- Variants: `blur` is a pixelate or mosaic block over the head bounding box (SVG pattern of squares; in 3D a quad with
  a low-resolution sample); `static` is noise-scrolled translucency; `wrong` plays a different pose key list.

References: three.js `Layers` and `Object3D.layers`; double exposure as practised in ghost films and Bangla telefilm
editing; Remotion renders the same component with different props, so a `view` prop costs nothing.

### Kit content

- Controller profiles for ghosts (petni, shakchunni, jinn, generic bhoot) with emotion set, gait, voice chain and
  limit profile; one "hypnotised" profile; one "swapped" profile (borrows the other cast member's gait and voice).
- Entry and exit effect recipes per style.
- `cctv` and `photo` view chrome (scanlines, timecode, rec dot from the 06 POV primitives).

### Rules and limits

- A host keeps identity markers (rule 8). Possession never happens in a place of worship (rule 4) and never to a
  minor as bodily harm (09 §5.2): a possessed child is not allowed; a child may *see* the ghost.
- The ojha's ritual is folk practice tagged `sensitive`: no mockery of real religious practice; tone is horror or
  folklore, never slapstick.
- Max one controller per host, max 2 possessed bodies per shot.
- Body swap (comedy) is allowed at tone `comic`, with a voice swap that keeps each voice with its *mind*.

**Cost: M** (player logic S, double exposure 2D+3D S, view plumbing S–M; it is needed by A3 and A12 anyway).
**Priority: P0** (bhoot is a top-2 genre; `visibleIn` must be in the schema before renderers multiply).

---

## A3. Scenes inside screens; split screens

### Story moments

The serial on the TV with its triple zoom (S01), the stadium on the video call and his face on the big screen (S02),
the son's dorm on the mother's phone (S13), the lockup on its own CCTV monitor (S06), a news anchor reporting the very
street outside (R14), mission control watching the astronaut (R13), a vlog recorded and watched in the same reel
(R15), a security guard watching four CCTV tiles while the thief moves between them, "meanwhile" split screens of two
lovers on the phone, then-and-now splits, the PiP of a reaction.

### Director data

A screen piece (tv, laptop, phone, monitor, big screen, CCTV grid) gains a `feed`. A feed is either a UI script
(today's screen kits, 06 §5) or a **shot reference**.

| Field | Values | Meaning |
|---|---|---|
| `feed.kind` | `ui` \| `shot` \| `show` \| `grid` | UI kit; another shot of this staging; a show-in-show recipe; a CCTV grid of up to 4 shot refs |
| `feed.shot` | shot index or inline sub-shot | what plays on the screen |
| `feed.view` | `cctv` \| `phone` \| `tv` \| `stadium` \| `webcam` | the view used for visibility (A2) and its chrome |
| `feed.sync` | `live` \| `offset:<s>` \| `loop` | live means the inner shot's clock runs with the outer one |
| `show` | `serial` \| `cricket` \| `football` \| `cooking` \| `news` \| `ad` \| `cartoon` \| `game` | show-in-show recipes that build their own mini-shot |

Split screens and PiP are a shot-level `panels` field: each panel is a sub-shot with its own set, cast and camera.

```json
{ "set": 0, "cam": [{ "t": 0, "size": "medium", "on": "ma" }],
  "setKeys": [{ "t": 0.1, "piece": "phone1", "on": 1 }],
  "screens": [{ "piece": "phone1", "feed": { "kind": "shot", "view": "phone", "sync": "live",
      "shot": { "set": 3, "cam": [{ "t": 0, "size": "close", "on": "son" }],
                "actors": { "son": [{ "t": 0, "at": "desk.sit", "mood": "sad" }] } } } }],
  "say": "son" }
```

```json
{ "panels": { "layout": "split_v", "divider": "zigzag",
    "items": [{ "set": 1, "cam": [{ "t": 0, "size": "medium", "on": "rina" }], "actors": { "rina": [{ "t": 0, "at": "bed.sit", "hold": "phone" }] } },
              { "set": 2, "cam": [{ "t": 0, "size": "medium", "on": "tanim" }], "actors": { "tanim": [{ "t": 0, "at": "roof.left", "hold": "phone" }] } }] } }
```

### Rendering, cheap

- **2D**: the inner shot is rendered by the same stage component inside an SVG `<foreignObject>` or a nested
  `AbsoluteFill` with a `clipPath` matching the screen's quad, then skewed into place with a CSS `matrix3d` for
  perspective screens (a TV seen at an angle). Remotion composes React trees freely, so a nested `<Stage play={inner}
  view="phone"/>` inside the screen piece is the whole trick. The inner frame number is the outer frame (`live`) or
  offset; `<Freeze>` holds a paused screen.
- **3D**: render the inner shot to a `WebGLRenderTarget` (a 512 × 910 texture is enough for a phone; 1024 for a TV
  filling the frame) once per frame, with a second camera and that view's layers, then use it as the `map` of the
  screen mesh's emissive material. A 2D-style inner shot inside a 3D world (the cartoon on the toon-world TV) can
  instead be a DOM/SVG layer captured as a `CanvasTexture`, but the simpler route is a DOM overlay positioned on the
  projected screen corners when the TV faces the camera.
- **Chrome** comes from the existing screen kits and POV primitives: bezel, call UI, CCTV timecode and scanlines,
  stadium big-screen moiré, a score bug.
- **Panels**: each panel is an independent `playScene` with its own set; the frame is divided by a layout
  (`split_v`, `split_h`, `thirds`, `grid4`, `pip`, `diagonal`) with a divider style (line, zigzag, torn paper, comic
  gutter). Panels can slide in (a `@remotion/transitions` wipe) and merge back.

References: three.js `WebGLRenderTarget` and the "render to texture" examples; Remotion `<Sequence>`, `<Freeze>`,
`@remotion/transitions`; CSS `matrix3d` perspective mapping of a quad.

### Kit content

- Show-in-show recipes (each a tiny shot template + chrome): `serial` (triple zoom on a shocked face, dramatic sting),
  `cricket` and `football` broadcast (score bug, replay wipe), `cooking`, `news` anchor with ticker, `ad` (generic
  product), `cartoon` (Doodle style inside any style), `game` (A16a pixel layer).
- CCTV grid chrome (2×2, camera labels, timestamps); stadium big-screen frame; video-call tiles for 2–4 people.
- Divider styles for panels.

### Rules and limits

- **Nesting depth 1.** A screen inside a screen inside a screen is refused (cost doubles each level, and it rarely
  reads on a phone). One exception: a grid counts as one level.
- At most 1 live feed per shot in 3D (render target budget), 2 in 2D; a CCTV grid of 4 in 2D only, or 4 pre-rendered
  stills in 3D.
- Inner shots obey the same budgets and safety rules; brands on inner UIs pass the signage filter.
- Panels: at most 3 places at once; captions sit outside the panel seams.

**Cost: M** (2D nesting S, 3D render target S–M, show recipes M). **Priority: P0** (video call, TV and CCTV are P0
screens; panels P1).

---

## A4. A voice system, as a numbered system

Voice is the largest unmapped system (MASTER #15; Bangla G10; world G42, G44). 09 §1–2 gives the parts (speaker
signal, mouth renderers, voice presets, creature chains, supplier plan). This section makes it **System 11** of
MASTER §1.2 with its own contract, data and phase.

### Story moments

Every line of every reel. Specifically: the petni's nasal "khona" voice (S04); the nishi calling in the mother's
voice, which slides from clean to uncanny (S05); the possessed bou speaking with two voices at once (S08); a
narrator who is also a character (grandfather telling the 1971 story, S18); a sports commentator over the match
(R25); a nature documentary narrator (R23); a kids' alphabet song (R22); the Dhakaiya uncle and the Sylheti boatman
(S21, S24); Gopal's Nadia speech (S09); the crow and the jackal talking (R21); the robot and the alien (R13, R14);
the voice from the radio, the phone and the mosque loudspeaker; whispering; shouting across a field; a crowd chanting
a slogan; an echo in a well.

### Director data

The cast (per reel or from canon) carries a **voice id**, never a supplier voice name. Lines become richer than
today's `say` (one speaker per shot).

| Object | Fields |
|---|---|
| **Voice preset** (catalogue) | `id`, `base` (supplier-agnostic: `bn_m_1`, `bn_f_1`, `bn_in_f`...), `pitch`, `rate`, `chain` (effect chain id), `age`, `gender`, `locale`, `dialect`, `register` (`plain`, `warm`, `gruff`, `whisper`, `announcer`) |
| **Effect chain** (catalogue) | ordered filters: `pitch`, `formant`, `bandpass`, `reverb(room)`, `echo`, `tremolo`, `chorus`, `ringmod`, `bitcrush`, `reverse_pre`, `device(phone|radio|tv|loudspeaker|walkie)`, `underwater`, `distance(m)` |
| **Line** (per shot, replaces/extends `say`) | `who`, `text`, `t` (start, 0..1), `voice?` (override), `fx?` (`whisper`, `shout`, `sing`, `chant`, `mimic:<id>`, `echo`, `offscreen`, `device:<piece>`), `with?` (a second speaker for a duet or a double voice), `overlap?` (seconds it overlaps the previous line), `mouth?` (speech renderer override) |
| **Role voices** | `narrator`, `commentator`, `announcer`, `inner` (thoughts), `chorus` |

```json
"lines": [
  { "who": "nishi", "text": "খোকা... দরজা খোল", "t": 0.1, "fx": ["mimic:ma"], "mimic": { "from": 0, "to": 0.7 } },
  { "who": "bou", "text": "আমি যাব না!", "t": 0.55, "with": { "who": "shakchunni", "mix": 0.5 }, "fx": ["shout"] },
  { "who": "commentator", "text": "And it's in the net!", "t": 0.2, "overlap": 0.5, "fx": ["device:stadium_pa"] }
]
```

`mimic: {from, to}` means the line is rendered in the target's voice, and a warp (pitch wobble, formant drift, a
reversed pre-echo, a low layer) is crossfaded in from 0 to 70% over the line. `with` renders both voices and mixes
them sample-aligned, which is the possession voice.

### Numbered parts of the system

| # | Part | What it is | Pri |
|---|---|---|---|
| V1 | Preset table | ~15 human presets (09 §2.3) + narrator, commentator, announcer, child narrator; one id per cast member | P0 |
| V2 | Effect chains | ghost F/M, jinn, giant, small creature, robot, device (phone, radio, TV, loudspeaker, walkie), underwater, distance, echo-well, inner voice (close, dry, slight low-pass) | P0 |
| V3 | Supplier interface | `synth(text, preset) → {wav, wordTimings}` with retry, timeout and fallback (project rule); Edge for drafts, Azure/Chirp for paid; cache by hash of (text, preset) | P0 |
| V4 | Line mixer | places lines on the timeline; overlaps; `with` duets; ducking of music and walla under speech (sidechain); room reverb from the place | P0 |
| V5 | Speaker signal | per-frame talking, amplitude, viseme for every speaker; feeds the mouth renderers (09 §1.1) including animal mouths (09 §1.2) and crowd chorus (front 3–5 hinge, the rest bob) | P0 |
| V6 | Distinctness check | no two cast members share base + pitch within 5% (09 §2.3); narrator absorbs minor parts | P0 |
| V7 | Mimic and double voice | `mimic` warp curve; `with` two-voice mix; body-swap swap | P0 (horror) |
| V8 | Dialect | `dialect` field on character; dialect word lists for the writer; prompted accent tests on Gemini/Parler (P1); recorded exclamation packs (P2) | P1 |
| V9 | Narrator and commentator modes | narrator styles (calm, horror, storybook, documentary, history); commentator excitement curve (rate and pitch climb into a goal, then a shout) | P0 narrator, P1 commentator |
| V10 | Singing and chanting | see below | P1 |
| V11 | Creature voices | base preset + chain by size class (09 §1.3); non-verbal vocal library per body plan (moo, bleat, caw, roar, hiss) synthesised or CC0 | P0 ghosts and P0 animals |
| V12 | Canon lock | voice preset and chain stored in series canon (A15) | P0 if series |

**Singing and chanting (V10).** TTS does not sing reliably. Three tiers, cheapest first:

1. **Chant** (slogans, prabhat feri, kids' call-and-response): TTS per phrase, time-stretched onto a beat grid
   (ffmpeg `rubberband` or `atempo`) over an original procedural melody bed; a crowd chant layers 6–10 copies with
   ±20 ms offsets, ±3% pitch and stereo spread. Cheap, reads well.
2. **Sing-song** (kids' songs, lullabies): per-syllable TTS, each syllable pitch-shifted to a note of a simple
   melody (rubberband pitch with formant preservation). Robotic but charming for kids; label it a style, not a voice.
3. **Real singing** (a wedding song, a baul): record once, own it, store as stems; or a singing-synthesis model whose
   licence is verified first (**unverified**: no option has been checked for commercial terms and Bangla). P2.

Karaoke text (G36) uses the same word timings.

### Rendering

Audio only: ffmpeg filter graphs built from the chain (`asetrate` + `aresample` for pitch, `rubberband` for
formant-safe pitch, `bandpass`, `aecho`, `chorus`, `tremolo`, `afir` with a small impulse response for rooms and
devices, `amix` and `adelay` for duets, `sidechaincompress` for ducking). Every chain is deterministic and costs
milliseconds per line. Picture side: the speaker signal drives the six mouth renderers already specified in 09 §1;
a device voice pulses its device's speaker grille; `offscreen` lines show nothing; `inner` lines may show a thought
bubble (07 comic symbols).

### Rules and limits

- Never clone a real person's voice; dialect never as the joke (09 §2.2, §8).
- Pitch shift capped at ±6 semitones (09 §1.3).
- At most 2 simultaneous intelligible voices (a third becomes walla). Captions show both lines in a duet, stacked,
  each tagged by colour.
- Religious recitation is never synthesised or used as an effect (09 §11 #13).
- Narration volume and caption rules from 09 §4.3.

**Cost: M** (V1–V7 S–M on today's TTS code; V9 S; V10 tier 1–2 S each; V8 P1). **Priority: P0.**

---

## A5. Text written in the world

### Story moments

The teacher writing on the blackboard (a P0 action whose words today just appear); the grandmother's letter written
by lamplight (S18); students painting "রাষ্ট্রভাষা বাংলা চাই" on placards (S19); alpana painted on the street at
Boishakh; spray graffiti in a cyberpunk alley (R12); a name carved in a tree; writing in the sand at the river; a
lipstick message on a mirror (horror); the hero writing an exam answer; a quill on parchment (Mughal decree, R5);
calligraphy on a title card (Islamic stories, rule 1); letters rising off the page as particles (the Ekushe letters,
S19; the alphabet song, R22); words appearing on a fogged window; a chalk outline on the floor (noir parody).

### Director data

A `writes` list per shot. Each write targets a **surface** (a text slot on a piece or prop, or a free surface) and is
driven by a **writer** (a hand, a brush, a tool, or no one).

| Field | Values |
|---|---|
| `on` | piece id, prop id, `screen` (overlay), `air` (sky-writing, magic) |
| `text` | string (Bangla, Latin, other scripts per A16g) |
| `medium` | `chalk` \| `pen` \| `pencil` \| `brush` \| `spray` \| `quill` \| `marker` \| `carve` \| `finger_fog` \| `sand` \| `lipstick` \| `light` (magic) \| `type` (typewriter) |
| `style` | font style id: `hand_bn`, `child_bn`, `calligraphy`, `rickshaw`, `stencil`, `print` |
| `by` | actor id (the hand follows) \| `none` (self-writing, magic, title) |
| `t`, `d` | start and duration (share of shot) |
| `then` | `stay` \| `erase(t)` \| `particles(t)` \| `smudge` \| `drip` |

```json
"writes": [{ "on": "placard1", "text": "রাষ্ট্রভাষা বাংলা চাই", "medium": "brush", "style": "hand_bn",
             "by": "rafiq", "t": 0.15, "d": 0.6, "then": "stay" }]
```

### Rendering, cheap and safe for conjuncts

The non-negotiable rule from 09 §4: **never split a Bangla grapheme cluster and never build Bangla as geometry**.
Two tiers:

1. **Mask write-on (P0, every style).** Render the whole line with the browser's shaper (SVG `<text>` or DOM, which
   uses HarfBuzz in Chromium, so conjuncts, reph and pre-base vowels are correct). Reveal it through an animated mask:
   a thick stroke path that sweeps along each line, left to right, with a small vertical wobble per grapheme cluster
   (`Intl.Segmenter` gives cluster boundaries; their x-extents come from `getExtentOfChar`/range rects). The pen tip
   position **is the mask head**, so the writing hand (IK target, A8/A13) and the ink always agree. Medium styles:
   chalk adds a grainy texture fill and dust particles at the head; brush adds `perfect-freehand` variable-width
   strokes as the mask and a drip at stroke ends; spray adds a soft-edged mask with speckle particles and a can hiss;
   carve adds an inner shadow; fog-finger reveals by clearing a blur.
2. **Stroke-order write-on (P1/P2).** For hand-lettered titles and the true pen trace: shape with `harfbuzzjs`,
   convert glyph outlines to paths, and animate `stroke-dashoffset` of a centre-line approximation, then fade in the
   fill. Our own single-stroke Bangla alphabet with conjunct paths (C1, drawn once in SVG) gives the real "hand
   writes each letter" look; it is P1 for February (Ekushe) and costs letterer time.

**3D**: the surface (blackboard, placard, wall) gets a `CanvasTexture`; the canvas draws the shaped text and the
mask each frame (Canvas 2D `fillText` shapes Bangla correctly in Chromium). The 3D hand follows the mask head
projected onto the surface.

**Letters as particles**: when `then: particles`, each grapheme cluster's bounding box becomes a sprite (a cropped
render of that cluster, never a code point), which then flies on a curl-noise path, so no cluster is broken while
the letters swirl. For the alphabet song, the reverse: clusters fly in and land.

References: Chromium text shaping via HarfBuzz; `Intl.Segmenter` (grapheme granularity); `perfect-freehand` (MIT);
`@remotion/paths` (`evolvePath`, `getLength`, `getPointAtLength`); harfbuzzjs; W3C note on typographic units in
complex scripts.

### Kit content

- Fonts (09 §4.2) plus 3–4 handwriting-like OFL styles; a Bangla child-handwriting style (P1, drawn).
- Medium recipes (chalk, pen, brush, spray, quill, carve, fog, sand, lipstick, light) per style.
- Props: brush + paint pot (C2), spray can, quill + inkpot, chalk, slate, placard blanks, banner cloth, wall panel.
- Hand pose `write` with a pen socket (exists as an act; add the brush, spray and chalk grips).

### Rules and limits

- Text passes the signage filter; no real names, brands, party symbols or slogans of real parties.
- Max 40 Bangla characters per write in a normal shot (readability); long letters show 1–2 lines legibly and the rest
  as scribble texture.
- Writing is at least 0.4 s per word on screen, or viewers cannot read it.
- Calligraphy of sacred text (Qur'anic verses, names of God) only as a respectful title card, never in comedy, never
  on the ground, never erased or particle-ised.

**Cost: M** (mask tier S–M; particles S; stroke tier M + letterer). **Priority: P0** for mask write-on (blackboard,
letter, placard); P1 stroke order.

---

## A6. Water with depth

### Story moments

The family wading chest-deep through the haor flood with a goat on their shoulders (S24); the freedom fighter hiding
under water hyacinth with a reed to breathe (S18); the drowned ghost's puddle spreading under the cabin door (S07);
the sari floating on the pond where the bou vanished (S08); water climbing the wall of a room during the flood; a
slipper and a pot floating past; boys jumping into the pond in summer; a child learning to swim; the mermaid rescue
seen above and below the surface (R16); the shark fin; a pirate overboard (R8); a camera half in, half out of the
water (the split-level shot); rain filling a bucket; a capsized boat.

### Director data

Water belongs to the set (a place has zero or more **water regions**) and can be keyed over time with A7 curves.

| Field | Where | Values |
|---|---|---|
| `water` | set plan | `{id, region: "all" \| "front" \| "back" \| "left" \| "right" \| piece id (a pond, a bucket), level: 0..1 of the room height or metres, flow: still \| slow \| river \| flood \| sea, colour: clear \| muddy \| dark \| night}` |
| `waterKeys` | shot | `{t, id, level?, flow?, over?}` to raise or drop the waterline in shot |
| `depth` | actor key | `auto` (from the water level at the actor's spot) \| `ankle` \| `knee` \| `waist` \| `chest` \| `neck` \| `under` |
| `swim` | actor key (pose family) | `tread`, `crawl`, `dive`, `float_back`, `sink`, `carry_swim` |
| `float` | prop / thing state | `bob`, `drift(path)`, `sink(t)` |
| cam `waterline` | cam key | `above` \| `split` \| `below` |

```json
{ "set": 4,
  "waterKeys": [{ "t": 0, "id": "flood", "level": 0.35 }, { "t": 0.9, "id": "flood", "level": 0.6, "over": 0.8 }],
  "actors": { "baba": [{ "t": 0, "at": "center", "depth": "auto", "pose": "holdUp", "hold": "goat" }] },
  "things": { "slipper": [{ "t": 0.2, "float": "drift", "along": "r_current" }] },
  "cam": [{ "t": 0, "size": "medium", "on": "baba", "waterline": "split" }] }
```

### Rendering, cheap

The idea that makes all of it cheap: **water is a horizontal cut**. Everything below the waterline at a given depth
in the set is clipped, tinted and wobbled; everything above is normal; a foam ring marks the intersection.

- **2D**: for each water region, draw the surface band (09 §7.1: colour bands with a sine-noise top edge,
  highlight dashes). Every actor or prop whose feet are in the region is drawn twice: above the line normally, below
  the line inside a `clipPath`, with a blue-brown tint, 20–40% opacity loss and a horizontal sine displacement (cheap
  with a per-row transform on a few slices, or an `feDisplacementMap` only on that region if render time allows).
  A foam ellipse sits at the cut, widened while the actor moves. `depth: auto` computes how far below the line the
  feet are from the actor's spot depth in the set, so moving forward into the flood sinks them naturally.
- **3D**: one water plane per region with the toon water shader (09 §7.1). Submerged parts use the materials'
  `clippingPlanes` for the "above" pass and a second, tinted, fogged pass for "below" (or simply rely on the water
  plane's opacity and a depth-tinted fog for the underwater part). Foam rings are instanced torus sprites at
  intersection points.
- **Rising water**: the level is a curve (A7). Furniture, actors and props are re-cut every frame; props tagged
  `floats` switch to the `float` state when the line passes their top, and start to bob (sine with seeded phase) and
  drift along the flow vector.
- **Waterline camera** (`split`): the frame is divided by a wobbling horizontal line; above, the normal render;
  below, the same scene re-rendered with the underwater grade (blue-green, fog, caustic texture scrolling on the
  ground, bubbles), plus muffled sound (a low-pass at 600–800 Hz on everything not underwater). In 3D it is two
  camera renders with a scissor rect, or one render with a post pass that applies the underwater grade below the
  projected waterline. `below` is the underwater grade on the whole frame.
- **Swimming**: pose families driven by the speaker-free locomotion generator; the body is mostly below the line,
  so only arms, head and splashes are clear, which hides rig limits.
- Hiding under hyacinth: the cast member sits at `under` depth and a floating hyacinth mat prop covers the head; a
  reed prop and an occasional bubble sell it.

References: three.js `Material.clippingPlanes` and `renderer.localClippingEnabled`; toon water practice (scrolling
noise, depth foam; e.g. Roystan's toon water shader write-up); SVG `clipPath`; Gerstner waves (GPU Gems ch. 1) for
sea only; underwater low-pass as used in games.

### Kit content

- Water regions on P0 places: pond_ghat, river, river_ghat, flooded village and flooded room variants, haor (P1),
  sea and ship deck (P1), bucket and kolshi as tiny regions.
- `floats: true` on props (slipper, pot, banana raft, hyacinth, plastic bottle, sari, paper boat, log).
- Swim pose set; splash, ripple, bubbles, foam ring vfx; underwater grade and caustics texture.
- Life jacket (C3), banana-trunk raft, reed.

### Rules and limits

- One waterline per shot in view (two regions allowed only if one is a container).
- No drowning of minors on screen; a drowning death in tear-jerkers is shown by the floating object and the empty
  surface, never a struggling body (tone A14 decides).
- Flood stories (haor, cyclone) are real disasters: no comic floating gags at `solemn` tone.
- Max 12 floating props per shot.

**Cost: M** (2D cut and foam S–M; 3D clip + underwater pass M; float and drift S). **Priority: P0 seasonal**
(monsoon and flood are P0 overlays; pond and ghat scenes are daily).

---

## A7. Change inside a shot

### Story moments

The sun sets during the proposal (R20); a storm rolls in while the pirates argue (R8); the sky goes from dusk to
night while the mother waits on the ghat; ageing on screen as the calendar flies (S17, R9); a sapling grows into the
banyan while the voice-over tells three generations; fruit ripening; a body of bread going mouldy (explainer);
decay of the zamindar bari to a ruin in one move (S11); a city destroyed by the alien beam (R14); a wall cracking and
collapsing in an earthquake; the fish basket emptying one fish at a time as the petni eats (S04); the plate cleaned
by a greedy jamai; a glass filling; candles burning down; a pile of exam papers growing; transformation of the frog
into the prince, the letter into an animal (R22), Gopal turning into a cat in a dream; a giant growing out of a
bottle, Alice-style shrinking, a hero tiny among ants (R18); time-lapse of a building rising, clouds rushing,
shadows sweeping.

### Director data

One general mechanism: **curves**. Any numeric parameter of the set, a piece, an actor, the light or the weather can
take a keyframed curve inside a shot. Discrete states get a `sequence` mode. Four special kinds get named recipes
because they need more than a number: `collapse`, `morph`, `grow`, `timelapse`.

| Target | Parameters that accept curves |
|---|---|
| `light` | `time` (0 = dawn ... 1 = deep night, on the preset ladder), `strength`, `colour`, `practicals` (on/off flicker) |
| `weather` | `kind` blend (`clear → storm`), `intensity`, `wind` |
| `water` | `level`, `flow` (A6) |
| piece / prop | `fill` (0..1), `condition` (new → ruined), `burn`, `crack`, `open`, `on`, `value`, `count` (a stack of N), `ripe`, `rot`, `growth` |
| actor | `age` (years), `scale` (size), `wet`, `dirt`, `glow`, `opacity` |
| camera | `speed` (for time-lapse: how much story time passes per second) |

```json
"curves": [
  { "target": "light", "param": "time", "keys": [[0, 0.62], [1, 0.85]], "ease": "inOut" },
  { "target": "weather", "param": "kind", "from": "clear", "to": "storm", "keys": [[0.3, 0], [0.8, 1]] },
  { "target": "basket1", "param": "count", "keys": [[0.1, 7], [0.9, 0]], "step": true },
  { "target": "dadu", "param": "age", "keys": [[0, 24], [1, 78]] },
  { "target": "genie", "param": "scale", "keys": [[0.2, 0.1], [0.5, 3.0]], "ease": "back" }
],
"events": [
  { "t": 0.6, "kind": "collapse", "piece": "rajbari", "style": "crumble", "dust": true },
  { "t": 0.4, "kind": "morph", "who": "frog", "into": "prince", "style": "poof" }
]
```

### Rendering, cheap

- **Curves** are evaluated in `play.ts` exactly like today's `setKeys` (which already ease `open`, `on`, `value` with
  an `over` duration); the change is to accept any parameter name the target's recipe declares, and to let shots
  carry many keys per parameter. This is the cheapest high-leverage change in the whole file (World audit S14).
- **Time of day**: the light ladder (MASTER §2.8 presets) becomes continuous: sky gradient, sun/moon position, light
  colour and strength interpolate between neighbouring presets with `interpolateColors`. Practicals switch on at a
  threshold. In 3D the directional light rotates and the hemisphere colours blend; in 2D the sky gradient and a
  multiply overlay blend. Cast shadows (A12) sweep with the sun angle, which is what sells a time-lapse.
- **Weather**: the existing weather layers take an `intensity` (particle count, fog opacity) and blend two kinds.
- **Ageing**: age is already a continuous character parameter in the map (03). Ageing in shot = interpolate the
  parametric parts (hair greying colour, wrinkle overlay opacity, posture stoop, height shrink) and **swap** discrete
  parts (hair style, beard) at a moment hidden by a motion or a blink. Identity is kept by the locked face and the
  signature item (A15).
- **Fill and count**: a container recipe has a fill mask (2D: a clipped rect inside the container; 3D: a scaled
  content mesh). Count draws N of a stack item from a seeded arrangement and removes them top-down.
- **Condition and decay**: each place module and prop has its `ruined` and `burning` variants already (02, 05); in
  shot, cross-dissolve between the art states with a **mask that spreads** (noise threshold, so cracks and rot grow
  outward rather than fading uniformly). Growth of plants is a scale-from-root plus a part reveal (trunk first,
  branches, leaves), done as a staged sequence.
- **Collapse and destruction**: pre-fracture once, not at render time. 2D: split the module's silhouette with a
  seeded Voronoi (d3-delaunay) into 6–20 shards, then each shard falls with gravity and rotation, plus a dust front
  (sprite wall growing from the base) that hides the crude bits. 3D: pre-fractured GLB variants made in Blender
  (Cell Fracture add-on) in the asset pipeline, with shards animated by a closed-form ballistic fall (no physics
  engine at render time), plus the dust front and camera shake. A city destroyed is many buildings collapsing in a
  ripple from the impact point (same ripple rule as A1).
- **Morph and transformation**: three cheap tiers. (1) `poof`: the flash + smoke cover, swap on the peak frame
  (exists as a P0 effect). (2) `silhouette`: both forms rendered as flat silhouettes, shape-interpolated with
  `flubber` (2D) or a scale squash cross-over (3D), then colour returns. (3) `blend`: parametric morph where both
  forms share a recipe (a human aged, a cat-headed Gopal via the anthropomorphic kit) by interpolating parameters.
  Gradual morphs of unrelated meshes (World S8) are tier 2; true mesh morphs are not needed for reels.
- **Size change**: `scale` on an actor changes rig scale around the feet; the camera re-frames using the bounding box
  (the framing logic already reads it). Giant and tiny in one shot need a **scale-aware spot**: a tiny actor can
  stand on a piece's surface (A9: a table top, a palm), and a giant's hand has a `palm` socket. Sets dressed at insect
  scale (R18) are a place recipe with grass blades as trees: content, not engine.
- **Time-lapse**: a camera `speed` curve that multiplies story time; the engine applies it to sky, sun angle,
  shadows, crowd density curves and growth curves at once, and adds motion-blurred walkers (people as streaks: a
  crowd card with 30% opacity trails). A spinning clock and a calendar flip are props reading the same clock.

References: Remotion `interpolate`, `interpolateColors`, `spring`; `flubber` (MIT, 2D shape interpolation);
`d3-delaunay` (ISC, Voronoi); Blender Cell Fracture add-on; noise-threshold dissolve (a standard shader trick);
staging time-lapse in animation (sun sweep plus shadow sweep).

### Kit content

- Each place module and P0 prop declares which parameters it supports (`fill`, `condition`, `burn`, `crack`, `ripe`,
  `growth`, `count`) in its catalogue record.
- Pre-fractured variants for ~20 P0 buildings and walls (Blender pipeline); 2D shard seeds are free.
- Morph silhouettes come from existing art; a `poof` and `sparkle-spiral` per style.
- Growth stage art for 6 trees and 6 crops (sapling → mature).

### Rules and limits

- Max 4 curves and 2 events per shot (readability, and the freshness signature records the strongest one).
- Light time may move one preset step per 2 seconds at most, except in a declared time-lapse.
- Collapse at `comic` tone has no victims; at `stylised` and above, people are clear of the falling mass or the shot
  cuts away (A14). No collapse of places of worship, Shahid Minar or national memorials (rules 4, 11).
- Morph of a sacred figure or into one: never (rules 1, 2).
- Ageing a canon character must keep locked identity fields (A15).

**Cost: M** overall; the **curve core is S** and should ship in Phase 0. **Priority: P0** for curves (light, weather,
fill, count, water, scale); P1 for collapse, growth, morph tier 2, time-lapse.

---

## A8. Interactions: N bodies on one prop or person, creatures with people, combat

### Story moments

Two men carrying the donkey on a pole (S10); five hands smearing holud on one face (S23); the remote tug of war
between shashuri and bou with the son pulled between them (S01); passing a baby, a goat and sacks hand to hand from a
roof to a boat (S24); a tug of war at the school sports day; lifting the groom on shoulders; carrying a coffin or a
palki; a family hug; a group selfie; holding hands, a cheek kiss, a head on a shoulder (R9). Creatures: the goat
eating the file (S03); leading the Eid cow on a rope; riding an elephant, a horse, a dragon (R4); the crocodile
carrying the monkey on its back (R21); a parrot perching on a shoulder; a cat in a lap; a dog fetching; a tiger
attack that cuts away (S25); a lion catching a deer (R23); the crow and the jackal sharing a scene; herding ducks.
Combat: the samurai duel (R19); the Wild West quick-draw (R7); the superhero punch-up (R18); a stylised lathi fight; a
pillow fight; the slipper chase; a sword parry; a boxing exchange.

### Director data

Three new pieces, all built on one idea: a **bind** connects sockets of several agents to one target for a span of
time, and a **template** names what the bind does.

**1. Binds (N agents, shared props).**

| Field | Values |
|---|---|
| `kind` | `carry` \| `pass_chain` \| `tug` \| `smear` \| `lift_person` \| `hug_group` \| `hold_hands` \| `kiss_cheek` \| `lean_on` \| `pose_group` (selfie) |
| `who` | list of actor ids (2–6) |
| `on` | prop, piece, creature or actor id |
| `grips` | optional explicit socket per agent: `{rafiq: "grip.L", kalam: "grip.R"}`; default: the solver assigns |
| `t`, `d` | span |
| `path` | for `carry` and `pass_chain`: where the load goes |
| `win` | for `tug`: who wins, and at which `t` |

```json
"binds": [
  { "kind": "carry", "who": ["nasruddin", "son"], "on": "donkey", "via": "pole", "t": 0.1, "d": 0.8, "path": "r_bridge" },
  { "kind": "smear", "who": ["khala", "mami", "bon1", "bon2", "bhabi"], "on": "bou.face", "t": 0.2, "d": 0.6, "stagger": 0.08 },
  { "kind": "tug", "who": ["shashuri", "bou"], "on": "remote", "t": 0.1, "d": 0.7, "win": { "who": "shashuri", "t": 0.75 } }
]
```

**2. Creature templates.** New actions with a creature as `who` or `to`:
`eat(prop)`, `sniff`, `lead(rope)` (a person leads a creature; the rope is a two-socket prop), `ride` (a person sits
on a `back` socket; the creature's gait carries them), `carry_creature` (a person holds a goat or a hen),
`lap` (a cat in a lap), `perch(shoulder|arm|branch)`, `fetch(prop)`, `approach(target, hesitation)`, `attack(target)`,
`catch(target)`, `flee(from)`, `nuzzle`, `peck`.

**3. Combat exchanges.** A short choreography list on two (or more) fighters, written in beats, never in poses.

| Field | Values |
|---|---|
| `fighters` | `[a, b]` |
| `beats` | list of `{by, move, result}` where `move` is `jab`, `swing`, `kick`, `thrust`, `slash`, `overhead`, `draw_fire` (quick-draw), `throw`, `grab`, `shove`, `blast` (super power) and `result` is `parry`, `block`, `dodge`, `hit`, `whiff`, `clash`, `disarm`, `knockdown`, `knockout_comic` |
| `weapon` | per fighter: `fist`, `lathi`, `sword`, `katana`, `pillow`, `slipper`, `revolver_toon`, `power` |
| `rhythm` | `even` \| `build` (faster to a climax) \| `stop` (freeze on the decisive hit) |

```json
"combat": { "fighters": ["ronin", "ninja"], "weapon": { "ronin": "katana", "ninja": "katana" }, "rhythm": "build",
  "t": 0.1, "d": 0.8,
  "beats": [{ "by": "ninja", "move": "slash", "result": "parry" },
            { "by": "ronin", "move": "thrust", "result": "dodge" },
            { "by": "ninja", "move": "overhead", "result": "clash" },
            { "by": "ronin", "move": "slash", "result": "disarm" }] }
```

### Rendering, cheap

- **Binds** run through an **N-agent solver** in `play.ts`:
  1. The target (prop, person) gets a **socket set**: a pole has `grip.L` and `grip.R` at its ends; a face has `face`
     with up to 6 approach angles; a palki has 4 `shoulder` sockets; a remote has `grip` at both ends for a tug.
  2. Agents are assigned sockets by nearest-first with no crossing (sorted by angle around the target), and each walks
     to an approach spot generated around the target (today's `piece.front` spot generalised to rings of spots).
  3. Hands reach sockets with **analytic two-bone IK** (shoulder–elbow–wrist), the same in 2D (the rig's arm angles)
     and 3D (bones). For a carried load the load's transform is the average of its grips, and the agents' walk is
     synchronised (a shared gait phase) so the pole does not jitter.
  4. `tug`: the prop moves along the line between the agents with a noise oscillation; the losing agent stumbles
     forward at `win.t` (an existing stagger reaction).
  5. `smear` and `pass_chain` queue contacts with a stagger (hand 1 touches at t, hand 2 at t+0.08...), each contact
     firing the contact-frame event bus (MASTER Phase 1), which places the holud smudge decal on the face texture or
     moves the object to the next agent's hand.
- **Creatures** expose sockets in their body-plan recipe: `mouth`, `back` (saddle), `neck` (rope/lead), `lap-hold`
  (how it is held), `shoulder-perch` (feet), `paws`. `ride` makes the rider a child of the creature's `back` socket
  (exactly like today's rickshaw spots and `lift`, which already carry people on pieces). `lead` uses a rope prop
  drawn as a catenary-ish curve (a quadratic Bézier sagging with distance) between the person's hand and the neck
  socket, and the creature follows the person with a lag. `eat(prop)` moves the prop into the mouth socket with a
  chew loop and an A7 `count`/`fill` curve on the prop.
- **Attack and catch** obey the tone level: at `comic`, a dust cloud brawl; at `stylised`, a lunge, a freeze-frame
  and a cut; at `implied` (nature documentary, Sundarbans), the lunge is the last frame before a cutaway to the
  reaction or to birds taking off (S25 rule, already accepted in the audit).
- **Combat** borrows fighting-game frame data: each `move` is a clip with **startup** (anticipation), **active**
  (contact window) and **recovery** frames. The exchange scheduler lays beats end-to-end with `rhythm` shaping the gaps,
  aligns the defender's reaction (`parry` pose, `dodge` lean, `block`) to the attacker's active frame, and fires
  the contact bus on hits and clashes (sparks for sword clashes, impact star, hit-stop of 2–4 frames, shake, SFX). The
  camera follows a preset: two-shot side angle for exchanges, a close on the decisive beat, `stop` freezes. Weapons are
  rig-held props with a `blade` or `muzzle` socket for trails and flashes.
- **Tender contact** (hug, hold hands, cheek kiss, head on shoulder) are 2-agent binds with close-range IK and an
  emotion pair; they need no new engine beyond the bind solver.

References: analytic two-bone IK (standard; e.g. "Two-bone IK" in game-dev texts), FABRIK (Aristidou and Lasenby,
2011) for creature necks and tails; fighting-game frame data (startup, active, recovery) as used across the genre;
contact-frame event bus (MASTER Phase 1); Bézier rope approximation.

### Kit content

- Socket sets on P0 props (pole, palki, coffin bier, remote, rope, tug rope, baby bundle, sack, holud bowl) and on
  every creature body plan.
- Clip library: carry walk (shared phase), pass/receive, tug lean, smear reach, lift-onto-shoulders, ride sit per
  creature size, lead-walk, held-animal poses; ~12 combat moves per weapon class with parry, block and dodge
  reactions; quick-draw; super-power blast pose.
- Weapon props per era with toon parameters (rule 15).

### Rules and limits

- Max 6 agents in a bind; max 2 binds per shot; max 8 beats in an exchange (about 4 seconds).
- Adults never strike a minor (09 §5.2): the validator rewrites to threat + cut. Minors may fight only pillow fights
  and comic chases with no contact.
- No harm to animals as comedy (09 §5.2); animal attacks at `implied` or cut away; no sacrifice shown.
- Romantic contact is limited to the tender set (no kissing on the lips) for the Bangla market; it follows the page's
  tone setting.
- Real martial arts, police beatings, and religious sites: no combat in places of worship (rule 4).

**Cost: L** (N-agent solver M, creature sockets and templates M, combat scheduler M, clips ongoing). **Priority:
P0** for the bind solver with `carry`, `smear`, `tug`, `pass_chain` and `lead`/`ride`; P1 for combat exchanges,
attack/catch and the rest.

---

## A9. Seats and footholds everywhere

### Story moments

The family sitting on their tin roof in the flood (S24); Nasruddin walking the bamboo bridge (S10); boys on a banyan
branch, a ghost sitting in the tamarind tree; lovers on a boundary wall; a tray passed across a wall between a
balcony and a slum (S20); a sentry on the battlements (R4); a pirate in the crow's nest and on the rigging (R8);
superhero on a rooftop edge; the cat on the almirah top; a child on the father's shoulders at the mela; a person on
a ladder fixing the fan; standing on a chair to catch a lizard; standing on the rickshaw roof in a procession.

### Director data

Today, spots come from pieces (`bed.lie`, `rickshaw.seat`, `left`, `backCenter`), and `layer` is `piece` or
`floor` (catalog.ts). The extension makes every place module and prop able to declare **surfaces**: sit lines, stand
areas, walk paths, hang points and climb links, and lets the director name them like today's spots.

| Surface kind | Meaning | Example ids |
|---|---|---|
| `sit` | a line where people can sit, with a facing | `roof.ridge.sit`, `branch1.sit`, `wall.top.sit` |
| `stand` | an area people can stand on | `roof.stand`, `table.top`, `battlement.stand` |
| `walk` | a path along which people can walk | `bridge.walk`, `wall.top.walk`, `rigging.walk` |
| `hang` | a point to hang from | `branch1.hang`, `bus.door.hang` |
| `climb` | a link between two surfaces with a climb act | `ladder1`, `tree1.trunk` |
| `perch` | a small point for creatures | `branch1.perch`, `shoulder` |

```json
"actors": {
  "nasruddin": [{ "t": 0, "at": "bridge.walk@0", "walk": true },
                { "t": 0.1, "at": "bridge.walk@1", "walk": true, "gait": "careful" }],
  "boy": [{ "t": 0, "at": "tree1.trunk", "climb": true }, { "t": 0.4, "at": "branch1.sit" }]
}
```

`@0`..`@1` addresses a position along a walk path. `climb: true` moves through a climb link with a climb cycle.

### Rendering, cheap

- **Layout**: each module's catalogue entry declares its surfaces in its own local units (like `SpotDef` today, with
  `dx`, `dy`, `scale`, `kind`, `layer`). `layoutSet` resolves them to set coordinates. A surface's `layer` is the
  module's draw layer, so a person on a roof is drawn after the roof, and a person behind a wall top's parapet is
  clipped by the parapet (today's `clip` on spots already does this for windows).
- **Navigation**: a tiny graph per set: floor area, surfaces as nodes, climb links and walk paths as edges. Moving
  from one spot to another runs A* over a dozen nodes, inserting `climb` and `walk` segments. The player then plays
  them as today's moves, chained. In 3D the same graph has heights; surfaces are polylines or polygons on meshes.
- **Balance and peril**: `walk` on a narrow surface uses a careful gait (arms out, short steps); a `wobble` curve on
  the surface (A7) sways a bamboo bridge, and the walker's lean counters it.
- **Shoulders and heads as surfaces**: a person is also a piece with `shoulders.sit` for a child (mela) and `palm`
  for a tiny actor (A7 size).

References: A* (Hart, Nilsson and Raphael, 1968); navigation-graph practice in 2D platform games (platform nodes
and jump links); today's `SpotDef` and `clip` in `catalog.ts`.

### Kit content

- Surfaces declared on all P0 place modules (roofs of tin house, mud house, apartment roof, boundary wall, bridges,
  banyan and mango branches, ghat steps, boat decks, haystack) and P0 furniture (table top, almirah top, chair seat
  for standing, ladder).
- Climb and careful-walk cycles; hang and swing poses; sitting-on-edge poses with dangling legs.
- New modules: bamboo bridge (C5), ladder, battlements, rigging and crow's nest (P1), tree with branches as a
  socketed recipe.

### Rules and limits

- A surface declares `capacity` (bamboo bridge 1, roof 6) and `kind` (no lying on a branch).
- Children on roofs, walls and branches only at `comic` or calm tones, never falling from height to injury
  (09 §5.2).
- No standing on sacred objects, the Shahid Minar plinth for comedy, or tables with food (cultural rule).
- The camera must keep the surface's support in frame when someone stands on it (otherwise they look like they float).

**Cost: M** (schema and layout S, navigation S, surfaces on modules M with art). **Priority: P1** (P0 for the
flood overlay's roof).

---

## A10. Journeys and travel

### Story moments

The migrant's journey home: labour camp, airport, plane, bus, village path, the grave (S14); Nasruddin and son
through four villages (S10); the chase through the bazaar (thief and police); the cyberpunk delivery bike weaving
through traffic (R12); the train through the countryside with the lovers at the window (R9); the launch on the river
at night (S07); the rickshaw ride where the city scrolls by; flying on a magic carpet over Baghdad (R20) or on a
pankhiraj horse over the paddy fields (S11); the dragon flight over the castle (R4); a dotted line across a map
(Dhaka to Dubai); split screen of the wife at home and the husband abroad; "meanwhile in Chittagong".

### Director data

Two mechanisms: **travelling sets** (motion through scenery inside a shot) and **routes** (a journey across several
shots and places, with bridges between them, 09 §6.1).

**Travelling set (one shot).**

| Field | Values |
|---|---|
| `travel.carrier` | `feet` \| `run` \| vehicle id \| creature id \| `fly` \| `carpet` \| `boat` |
| `travel.through` | place recipe ids in order (`haat_bazar → old_dhaka_lane`) or one place, looped |
| `travel.speed` | `stroll` \| `walk` \| `run` \| `ride` \| `fast` \| `flight` |
| `travel.view` | `side` (parallax scroll), `follow` (from behind, depth scroll), `front` (coming at camera), `window` (from inside a vehicle), `aerial` |
| `travel.obstacles` | seeded list from the place's dressing (a cart, a goat, a puddle) for chases |
| `travel.chasers` | actor or crowd ids that follow with a spacing curve |

**Route (several shots).**

| Field | Values |
|---|---|
| `route.legs` | `[{place, carrier, bridge}]` where bridge is one of 09 §6.1: `exit_enter`, `door_match`, `vehicle_window`, `map_hop`, `establish`, `jcut`, `time_skip`, `match_cut` |
| `route.time` | a light-time curve across the whole route (morning departure, night arrival) |
| `route.map` | for `map_hop`: map id and waypoints (A11) |

**Moving props in a static set** (World S4): a prop key may carry `along: <path>` and `speed`, so a car, a bus, a
cow or a boat can enter, cross and exit; `stream` makes a seeded traffic flow in a lane.

```json
{ "travel": { "carrier": "feet", "speed": "run", "view": "side", "through": ["haat_bazar"],
              "obstacles": "auto", "chasers": [{ "id": "police", "gap": [0.3, 0.12] }] },
  "actors": { "chor": [{ "t": 0, "at": "center", "pose": "run" }, { "t": 0.5, "act": "jump" }] },
  "cam": [{ "t": 0, "size": "wide", "on": "chor" }] }
```

```json
"route": { "legs": [
  { "place": "labour_camp", "carrier": "feet", "bridge": "establish" },
  { "place": "airport", "carrier": "feet", "bridge": "map_hop" },
  { "place": "bus_interior", "carrier": "bus", "bridge": "vehicle_window" },
  { "place": "village_path", "carrier": "feet", "bridge": "exit_enter" } ],
  "time": [[0, 0.3], [1, 0.75]] }
```

### Rendering, cheap

- **Travelling set, side view**: the place is a layer stack already (sky, far, mid, ground, framers; MASTER §2.1).
  Scroll each layer by `speed × parallax factor`, and **stream modules**: as a module exits one side, the next seeded
  module enters the other, chosen from the place recipe (or the next place in `through`, with a transition module such
  as a gate or a corner). The runners stay near centre frame; their walk/run cycle phase is locked to ground scroll
  speed so feet do not slide. Obstacles are props that scroll with the ground; the runner's action (jump, dodge)
  is keyed to the moment the obstacle reaches them. This is the classic cartoon "background pan" (Hanna-Barbera
  repeating backgrounds), deterministic per frame.
- **Follow and front views**: in 3D, move the camera and the actors forward through a corridor of streamed modules
  (a "treadmill": modules recycle behind the camera). In 2D, scale-based pseudo-depth: modules grow from the vanishing
  point, which reads well for 1–2 second beats.
- **Window view**: today's vehicle-window scrolling (05) becomes a travelling set rendered into the window clip, and
  may change region during the shot (the city gives way to fields).
- **Flying**: aerial view uses a ground layer seen from above that scrolls downward plus clouds rushing past at two
  depths; banking tilts the whole frame 5–10°.
- **Routes**: the director expands a route into shots with bridges; bridges are templates (09 §6.1). `map_hop` uses
  the map kit (A11). Screen direction is kept along the route (left-to-right means going there), checked by a
  validator.
- **Split screens** across places use A3 `panels`.

References: Hanna-Barbera repeating background pans and parallax multiplane (Disney's multiplane camera); endless
runner module streaming; screen-direction convention (180° rule).

### Kit content

- Module streams per P0 place (village path, paddy field, highway, city street, bazaar, river bank, sky); transition
  modules (gate, corner, bridge, tunnel).
- Carrier rigs: rickshaw, CNG, bus, train, launch, boat, bicycle, motorbike, plane (window view and side view),
  carpet, horse, pankhiraj.
- Chase obstacles: cart, goat, puddle, fruit stall, washing line, cyclist.

### Rules and limits

- A travelling shot lasts at most 4 seconds before a cut (readability and freshness).
- At most one travelling set per shot; panels may each have one in 2D only.
- Real borders and disputed regions are not drawn on map hops (A11 rule).
- Vehicle chases with crashes follow the tone level; no realistic road-accident injuries.

**Cost: M** (side scroll + streaming S–M; follow/treadmill 3D M; routes S as director logic). **Priority: P1**
(P0 for the vehicle-window and exit-enter bridges, which are P0 in 09).

---

## A11. Diagrams, infographics and maps

### Story moments

"How your heart pumps" with labelled chambers and arrows of blood flow (R24); the Mughal Empire's territory growing
and shrinking on a map (R6); a dotted line from Dhaka to Dubai (S14); the Padma bridge explained; a fact reel with a
bar chart of rice prices; "5 signs your phone is hacked" with numbered callouts; an x-ray of the thief's stomach
showing the swallowed ring; a cutaway of a house showing every room at once (the whole joint family); a cutaway of a
launch's decks; a macro zoom from a man to his lungs to a cell to a virus (explainers); a fantasy map for a rupkotha
with the prince's route through seven seas and thirteen rivers; the 1971 sector map (accurate, solemn).

### Director data

An `overlay` list per shot (screen-space or anchored to the world), and a `map` shot type.

| Overlay kind | Fields |
|---|---|
| `label` | `text`, `at` (actor, piece, socket or point), `side`, `leader: true` |
| `arrow` | `from`, `to` or `along` (path), `style` (`solid`, `dashed`, `flow` = moving dashes), `t`, `d` |
| `flow` | `along` (path), `particles` (`blood`, `water`, `money`, `people`, `electrons`), `rate` |
| `callout` | `n` (step number), `at`, `text` |
| `chart` | `type` (`bar`, `line`, `pie`, `counter`, `compare`), `data` (≤ 8 values), `units`, `t` |
| `xray` | `on` (actor or piece), `layer` (`bones`, `organs`, `inside`, `engine`, `rooms`), `mask` (`lens`, `wipe`, `full`), `path` |
| `cutaway` | `on` (place or vehicle), `reveal` (`front_wall`, `section`) |
| `scale_zoom` | `levels` (`body → organ → cell → molecule`), `t` |

| Map field | Values |
|---|---|
| `map.base` | `world`, `south_asia`, `bangladesh`, `region:<id>`, `fantasy:<seed>` |
| `map.style` | `parchment`, `ink`, `modern`, `school_atlas`, `notebook`, `night_lights` |
| `map.route` | waypoints (place names or lat/lon) with a carrier icon (plane, ship, horse, feet) |
| `map.territory` | named regions with keyframed extents (`[[t, region set]]`) |
| `map.zoom` | keys from world to city |
| `map.labels` | places and years |

```json
{ "map": { "base": "south_asia", "style": "parchment",
    "territory": [{ "id": "mughal", "colour": "#b0413e", "keys": [[0, "1556"], [0.5, "1605"], [1, "1707"]] }],
    "labels": [{ "text": "দিল্লি", "at": "delhi" }, { "text": "১৭০৭", "at": "corner", "t": 0.9 }],
    "zoom": [[0, "subcontinent"], [1, "bengal"]] } }
```

```json
"overlay": [{ "kind": "xray", "on": "chor", "layer": "organs", "mask": "lens", "t": 0.3 },
            { "kind": "label", "text": "আংটি!", "at": "chor.stomach", "leader": true, "t": 0.5 }]
```

### Rendering, cheap

- Overlays are a **separate layer above the stage** in both styles (DOM/SVG over the 3D canvas, with anchors projected
  from 3D to screen each frame). Labels with leader lines, callouts and arrows are SVG; `@remotion/paths`
  (`evolvePath`) draws arrows on; flow is `stroke-dashoffset` animation or particles sampled along a path with
  `getPointAtLength`. Charts are small SVG components (bars grow with `spring`, counters tick with grapheme-safe
  Bangla digits).
- **X-ray**: an actor or piece has an optional **inner layer** (bones, organs, engine, rooms) drawn in the same
  coordinate space. The mask (an SVG `mask` circle following a path for a lens, or a wipe) reveals the inner layer
  over the outer one. In 3D, the inner mesh renders through a stencil mask, or the lens region shows a second render
  with the outer materials hidden (layers again, as in A2).
- **Cutaway**: place shells drop their front wall (a module flag) and the camera pulls out to a doll-house view; each
  room keeps its own actors (many small rooms are just several sets laid out in a grid, rendered as one).
- **Scale zoom**: a chain of shots joined by a zoom transition through a matching circle (the "powers of ten" move):
  each level is its own flat diagram set; the push-in crossfades at the matching point.
- **Maps**: vector map data projected with `d3-geo` and drawn as SVG paths in the chosen style (parchment texture,
  ink wobble via a slight path noise, modern flat). Base data from **Natural Earth** (public domain) at 1:50m or
  1:110m. Territories are predefined polygons per period (authored once per history topic, not invented by the LLM);
  their keyed extents cross-fade or grow with a mask. Routes are great-circle or hand paths drawn on with
  `evolvePath`, with a carrier icon at the head. Fantasy maps are generated from a seed (noise coastline, river
  splines, mountains as stamped symbols, Bangla labels from the story).

References: d3-geo (ISC); Natural Earth (public domain); `@remotion/paths`; SVG `mask` and `clipPath`; "Powers of
Ten" (Eames, 1977) as the scale-zoom grammar; doll-house cutaways in animation and games.

### Kit content

- Inner layers for the human body (P1: skeleton, heart, lungs, stomach, brain, as flat diagram art in each style),
  for 6 vehicles and 6 buildings (rooms).
- Map styles (4 at P1), base maps (world, South Asia, Bangladesh with districts), period territory sets authored per
  history reel (Mughal, British India, 1947 partition, 1971 sectors), fantasy map generator (P2).
- Icon set (CC0/MIT icons, MASTER §3.4) for callouts; chart components.

### Rules and limits

- **Borders**: no disputed borders drawn as fact (Kashmir, Aksai Chin, and others); history maps show approximate,
  labelled-as-approximate extents. Bangladesh's own borders and the 1971 map are accurate and reviewed (rule 11).
- Charts show only data the script provides with a source line; the LLM may not invent figures for a factual reel.
- Medical x-rays are diagrams, never gore (rule 16).
- Max 6 overlay items visible at once; labels stay inside the 4:5 safe box.

**Cost: M** (overlay layer S, x-ray and cutaway M, map kit M). **Priority: P1** (explainer, history and documentary
formats are P1; map hop is P0 as a bridge).

---

## A12. Reflections, cast shadows as story devices, silhouettes

### Story moments

The mirror shows the bou smiling while she is crying (R19-style wrong reflection); no reflection for the vampire or
the ghost; the ghost visible only in the mirror behind the heroine; the face in the pond that is not hers; a puddle
reflection of the city at night (R12); the superhero's reflection in a window showing his costume (R18); the
detective's shadow on the frosted door (R10); a shadow that moves on its own; a monster's shadow on the wall before
we see it (R14); the shadow of the alien ship sweeping over the field; shadow puppets as storytelling (a cheap
historical reel style); sunset silhouettes of lovers on the rooftop; the 1971 army as faceless silhouettes (rule
11); sujood in silhouette (rule 4).

### Director data

| Field | Where | Values |
|---|---|---|
| `reflect` | piece / water region | `on: true`, `surface` (`mirror`, `water`, `glass`, `floor_polish`, `puddle`), `tint`, `distort` |
| `lookIn.mirror` / `lookIn.water` | actor (A2) | `normal`, `absent`, `wrong(pose/mood)`, `other(actor id)` |
| `shadow` | actor or thing | `normal`, `none`, `detached(path)`, `other(shape)`, `long` (light angle), `only` (the shadow is in shot, the body is off-screen) |
| `silhouette` | shot | `true` (all actors as flat dark shapes against a bright sky or wall), or per actor |
| `puppet` | shot style | `shadow_play` (all as cut-out silhouettes on a lit screen) |

```json
"actors": { "bou": [{ "t": 0, "at": "mirror1.front", "mood": "sad", "lookIn": { "mirror": "wrong(laugh)" } }],
            "monster": [{ "t": 0, "at": "offRight", "shadow": "only" }] }
```

### Rendering, cheap

- **Reflections, 2D**: a mirror is a clipped region; inside it the stage draws the actors that stand in front of the
  mirror again, flipped horizontally around the mirror plane, scaled and slightly darkened, with each actor's
  `lookIn.mirror` variant. Water and puddles: flip vertically about the waterline with a sine wobble and 50% opacity
  (same clip trick as A6). It costs one extra draw of the few actors in front.
- **Reflections, 3D**: a mirror is a three.js `Reflector` (examples, a render-to-texture mirror) or a cheaper
  fake: a second camera mirrored across the plane rendering to a small target. Water uses the same with a ripple
  distortion in the water shader. Layers give `wrong` and `absent` (the mirror camera sees the variant layer).
- **Cast shadows, 2D**: today the 2D styles draw no cast shadows. Add a **projected silhouette**: the actor's solved
  skeleton drawn as a flat dark shape, skewed by the light angle onto the floor plane (a planar projection matrix,
  just a shear and a vertical squash), and onto a wall when one is near (the shadow climbs the wall: split at the
  floor-wall seam). `detached` plays the shadow from its own key list; `other(shape)` draws a different silhouette
  (a horned shadow behind a smiling uncle). `only` draws the shadow of an off-screen actor entering the frame.
- **Cast shadows, 3D**: real shadow maps from the directional light (already in the budget), plus a "story shadow"
  object: a flat black mesh projected with the planar shadow matrix when the shadow must differ from its owner.
- **Silhouettes and shadow puppets**: a grade that sets all actors and foreground to a flat dark colour with a rim
  light against a bright gradient sky or a lit screen; cheapest possible "new look", and a freshness lever. Shadow
  play adds visible rods and paper joints to the silhouette (Lotte Reiniger and Indonesian wayang reference).

References: three.js `Reflector` (examples/jsm/objects); J. Blinn, "Me and My (Fake) Shadow" (1988), planar
projected shadows; Lotte Reiniger's silhouette films; wayang kulit as a staging reference.

### Kit content

Mirror, dressing-table mirror, window glass and puddle pieces with `reflect`; a sun-angle field on light presets;
silhouette and shadow-play grades per style; 6 "other shadow" shapes (horns, claws, a tall hat, a monster, a ghost,
a knife-free menacing hand).

### Rules and limits

Max one reflecting surface per shot in 3D; two in 2D. `wrong` reflections and `detached` shadows are horror and
comedy devices, tone-checked (A14). Silhouette is the required treatment for rules 4 and 11 and may be forced by the
validator.

**Cost: M** (2D shadows S–M, 2D reflection S, 3D Reflector S, story shadows S). **Priority: P1** (2D cast shadows
P0 as a quality lift; silhouettes P0 because safety rules depend on them).

---

## A13. First-person hands that reach, hold and use props

### Story moments

"POV: you wake up in a strange room" (R2): hands push the lid, pick up a torch, turn a stone, read a scroll; "POV:
SSC exam, first 10 minutes" (S16): hands pick up the pen, flip the question paper, wipe sweat; POV cooking (stir,
pour, taste); opening a gift box; knocking on a door and turning the handle; a hand reaching for the ringing phone in
the dark; holding the bride's hand at the wedding; feeding a goat; counting taka notes; holding up a lantern in a
haunted house.

### Director data

A shot with `pov: "fp"` gets `hands` keys: each hand reaches a target socket and performs a verb.

| Field | Values |
|---|---|
| `hand` | `L` \| `R` \| `both` |
| `verb` | `reach`, `grab`, `hold`, `push`, `pull`, `turn`, `flip` (page), `press` (button), `knock`, `pour`, `stir`, `write`, `wave`, `point`, `count`, `wipe`, `shield` (eyes), `raise` (lantern), `give`, `take`, `pet`, `feed` |
| `on` | piece, prop or socket id (`door.handle`, `paper.corner`, `torch.grip`) |
| `t`, `d` | timing |
| `sleeve` | from the POV character's costume |

```json
{ "pov": "fp", "povWho": "student",
  "hands": [{ "t": 0.05, "hand": "R", "verb": "grab", "on": "pen1" },
            { "t": 0.3, "hand": "L", "verb": "flip", "on": "qpaper.corner" },
            { "t": 0.6, "hand": "R", "verb": "write", "on": "answer_sheet" }],
  "writes": [{ "on": "answer_sheet", "text": "উত্তর:", "medium": "pen", "by": "student.R", "t": 0.6, "d": 0.3 }],
  "cam": [{ "t": 0, "size": "medium", "angle": "high", "move": "handheld" }] }
```

### Rendering, cheap

- The FP camera sits at the POV character's eye spot; the set is drawn as usual from there.
- **2D hands** are a dedicated hand-and-forearm rig (the 06 `handsRig` primitive) anchored at the bottom corners:
  shoulder pivot off-screen, analytic two-bone IK to the target socket's screen position, hand shape from the hand
  kit (grip, open, point, pinch). The held prop is re-parented to the hand on `grab` and released on `give` or
  `drop`. Head bob and a slight lag (the camera follows the hand 3–4 frames later) sell FP.
- **3D hands**: two arm meshes parented to the camera with the same IK to world-space sockets; props are re-parented
  to the hand bone. Same budget as one skinned rig.
- Verbs are short procedural motions on the target: `turn` rotates a handle socket, `flip` runs a page curl (2D:
  a skewed quad with a gradient; 3D: a bent plane), `press` dips a button, `pour` tilts a container with a stream
  particle, `stir` circles inside a container.

References: 06 `handsRig` and POV primitives; first-person game viewmodels (arms parented to the camera); analytic
two-bone IK.

### Kit content

Hand shapes grown from 5 to ~12 (World G15: thumbs up/down, counting 1–5, OK, heart, pinch); sleeves per costume
slot; sockets (`handle`, `corner`, `button`, `grip`) on P0 props; page-curl, button and pour micro-animations.

### Rules and limits

Max 2 hands, one verb per hand at a time; targets must be within reach (the validator moves the camera or the prop).
Sleeves follow the POV character's identity and era. No FP violence on others (no FP punching) below `stylised`.

**Cost: M** (2D hands S–M, 3D hands S, verbs S each). **Priority: P1** (P0 for the POV-meme format: exam, phone,
door).

---

## A14. A violence and tone level per genre

### Story moments

The same verb means different things by genre: a slipper thrown in a family comedy lands with stars; a sword in a
samurai duel must look decisive but bloodless; a 1971 reel must show loss with no gore and a faceless army; a tiger
hunt in a documentary must cut away; a zombie attack in a parody is silly; the Kraken's bargain is adventure peril.
MASTER rule 15 ("comedy guns fire stars") fits none of the serious ones (World G5).

### Director data

One field per reel, `tone`, set by the genre pack and optionally lowered per shot (never raised):

| Level | Name | For | Contact | Weapons | Injury | Death | Effects and sound |
|---|---|---|---|---|---|---|---|
| 0 | `gentle` | kids, alphabet songs, moral tales for children | none; chases end in hugs | none | none | none | soft boings, sparkles |
| 1 | `comic` | family comedy, skits, memes | slapstick allowed (adults only), stars, bumps | toon (stars, corks, flags) | comic (bandage, dizzy) | never | impact stars, slide whistle |
| 2 | `adventure` | fairy tales, fables, superhero, pirates, sports | hits land, no injury shown | chunky toon weapons, clashes, sparks | knocked down, gets up | off-screen, villain "defeated" (vanishes, falls away) | sparks, whooshes, hit-stop |
| 3 | `stylised` | samurai, Western, war-adventure, monster horror, thriller | decisive strikes in silhouette or freeze-frame | period weapons with toon detail | implied (a fall, a dropped weapon) | implied by silhouette, a falling petal, a cut | stylised ink slash, a single red petal or ink drip (rule 16, never blood pools) |
| 4 | `solemn` | 1971, 1952, disasters, tragedies, religious history | none shown; consequences shown (empty chair, smoke, a letter) | off-screen; silhouettes; faceless figures | none on screen | by absence and symbol | desaturated grade, no stings, no comic sounds |

```json
"tone": { "level": "stylised", "genre": "samurai", "shots": { "7": "solemn" } }
```

### Rendering

Tone is a **filter on everything else**, applied by the validator before render and by the renderers at draw time:
it selects which effect variants exist (impact star vs. ink slash vs. none), which stings and SFX are allowed, which
action results are legal (`hit` on a person becomes `cutaway` at `solemn`), which camera devices are used
(freeze-frame, silhouette, cut to reaction), and which crowd states and combat beats are allowed (A1, A8).

### Rules and limits (ties to MASTER §3.3 and 09 §5.2)

- Minors: never receive adult contact at any level; at `stylised` and `solemn` children are never victims; horror
  with child victims is rejected (09 §5.2).
- `war71` and `pak` eras force `solemn` for anything involving the army, and lock national symbols (rule 11).
- Places of worship force `gentle` or `solemn` behaviour inside (rule 4); sacred figures are never in any action
  (rules 1, 2).
- Animals: `implied` at most; no harm as comedy; Eid-ul-Adha never shows sacrifice (09 §5.2).
- Photosensitivity rules (09 §5.3) apply at every level; `stylised` flashes respect the flash linter.
- The level is part of the freshness signature (pages should not slide into constant violence for engagement).
- Platform: anything at `stylised` gets a check against Meta's violent-content guidance before publish
  (09 §5.1, **unverified** specifics).

**Cost: S** (a table, validator rewrites, effect variant selection). **Priority: P0**, because A1, A7, A8, A10 and
the safety rules all read it.

---

## A15. Named recurring characters and series canon

### Story moments

Gopal Bhar outwitting the king (S09); Mulla Nasruddin and his donkey (S10); Tuntuni the tailorbird; Bhuter Raja;
a page's own mascot (a cheeky uncle, a talking crow) who appears in every reel; a five-part series with the same
family; a narrator grandmother who opens every reel on a page.

### Director data

A **canon record** (09 §6.2 locks, variable, fresh) gains a public-domain folk tier and a mascot tier.

| Field | Meaning |
|---|---|
| `canon.id`, `tier` | `folk` (public-domain figure, our own design), `page_mascot`, `series` |
| `locked` | rig parts, face, skin, build, height, signature costume, signature prop (Gopal's paan box, Nasruddin's donkey and turban), voice preset + chain, catchphrase, dialect, walk style, art-style overrides |
| `variable` | 3–5 approved outfits; allowed moods; allowed places |
| `rules` | `exemptFreshness: [face, costume, voice]`, `noModernTech` (for folk), `tone ≤ comic` |
| `relations` | canon partners (the king for Gopal, the son for Nasruddin) |

```json
"cast": [{ "id": "gopal", "canon": "folk.gopal_bhar" }, { "id": "raja", "canon": "folk.raja_krishnachandra_generic" }]
```

### Rendering

No new rendering. The director loads the canon record before casting; the freshness engine excludes locked fields
from the distance (MASTER §4.3 "continuity overrides freshness") and rotates only the variable and fresh fields. The
catalogue CI check covers canon assets in every style.

### Rules and limits

- **Folk figures, our own look.** Gopal Bhar, Nasruddin and Thakurmar Jhuli figures are public folklore, but popular
  TV cartoons of them exist; our designs must be original and must not imitate any broadcast cartoon's character
  model, colours or theme music. Do not build a "Meena-like" character that copies UNICEF's Meena; build our own.
- Historical people (a named king) use a generic, unnamed design where possible ("the raja"), per 09 §8.1 rules on
  real people.
- Folk canon is sensitive to religion: Nasruddin stories stay gentle and never mock religious practice.
- A mascot's catchphrase and voice are fixed; at most one canon catchphrase per reel.

**Cost: S** (data + loader + freshness exemption, on top of 09's series canon). **Priority: P1**, P0 if series or
folk-comedy pages launch first.

---

## A16. Other systemic gaps from the audits

| # | Ability | Gap | Design in one paragraph | Cost | Pri |
|---|---|---|---|---|---|
| A16a | **Style layers**: a second visual style inside a reel | World S24, G40 | A layer (a screen feed, a panel, an overlay, or a "dream" shot) may declare `style: pixel \| doodle \| storybook \| diagram`, rendered with that style's renderer and composited, so a pixel game appears on the arcade screen in a Toon World reel or a Doodle flashback sits inside a Flat reel. Pixel style is a low-resolution render of Flat with a palette quantise (P2). MASTER §1.4's "one style per reel" becomes "one **base** style per reel". | S | P1 |
| A16b | **Horror rig limits** | Bangla G13 | A `limits: normal \| horror \| cartoon_stretch` profile on the rig. `horror` unlocks 180° head turns, backward knees, a spider crawl on walls (A9 wall surfaces) and long limbs; allowed only for ghosts and possessed hosts at `stylised` or higher. `cartoon_stretch` (squash, long arms reaching) for comedy. | S | P1 |
| A16c | **Cloth as an object; persistent body states** | G14; 09 §6.1, §7.5 | A `cloth` prop family reusing costume art in four states (`folded`, `hung`, `draped(on)`, `floating`), plus a `fit` parameter (too big, too small) on worn garments. Persistent states `wet`, `muddy`, `bandaged`, `holud_smeared`, `torn` are actor modifiers that carry across shots until removed, rendered as overlays and pose tweaks. | S–M | P1 |
| A16d | **Gravity, flight and zero-g** | World G32, S7 | A shot-level `gravity: normal \| low \| zero \| water` that changes idle poses (floating limbs), hair and cloth chains, prop drift and the walk generator; flight as a carrier (A10). Space station, dream sequences, underwater (with A6) and magic levitation share it. | S | P2 |
| A16e | **Tracked subject** (ball, herd, shuttlecock, kite) | World S23 | A `subject` that the camera and actors can follow: a ball with a scripted trajectory (pass, shot, bounce, save) solved as ballistic arcs between named points; actors run to intercept; the camera `on` accepts it. Kites over Shakrain and cricket balls ride the same system. Herds are A1 crowds. | S | P1 |
| A16f | **Light patterns (gobos) and practicals** | World G34, Bangla finding 3 | A `gobo` on any light: blinds, window bars, jali, leaves, water caustics, prison bars. 2D: a patterned mask multiplied over the set; 3D: a texture on a `SpotLight.map` (three.js supports a light map on spot lights). Non-blue horror light (sodium orange, tube-light green, red emergency) as presets. | S | P1 |
| A16g | **The era contract for the world; era columns for music, voice and fonts; scripts** | World S1, S25, G1–G4 | Generic parts default to `era: timeless` (rope, barrel, bread, rock), and only technology defaults to `now`. Each era pack adds three columns: a **music mood set**, a **voice and narrator style** (A4), and a **font** set. Text slots get a `script` field (Arabic, Devanagari, CJK, Latin) with OFL Noto fonts, shaped by the browser like Bangla; hieroglyphs are a decal set. | S (contract) + content | P0 contract |
| A16h | **Roles table** | Bangla finding 5 | `role → (archetype, costume, signature prop, voice preset)`: piyon, judge, invigilator, ojha, OC, porter, dhaki, nurse, referee, chef, sheriff. Lets the director ask for a role by name. | S | P0 |
| A16i | **Cut and slice state** | C11 | A `cut(line)` state on soft props (cake, ribbon, rope, honeycomb, fruit): split the path or mesh at a line and make two children that can move apart (the ribbon at the wedding gate, the cake at the birthday). | S | P1 |
| A16j | **Contact-driven sound and walla for every ability** | — | Every ability fires the contact bus with a typed event (`splash`, `clash`, `collapse`, `crowd_state`, `write_stroke`, `tug_pull`), which the sound system maps to SFX, beds and stings. One mapping table, no per-ability sound code. | S | P0 |

---

## Revised architecture

The engine keeps its three stages (director → player → renderers). Abilities plug in as **schema fields** (what the
director writes), **solvers in the player** (pure numbers per frame) and **renderer passes** (2D SVG and 3D
three.js). Ability tags in brackets.

```
REEL CONTEXT (once per reel)
  script (timed shot list) → format template + genre pack
    → TONE level [A14]                                  → era pack (+ timeless contract, music/voice/font) [A16g]
    → region / festival overlays                         → CANON records: folk, mascot, series [A15]
    → cast: canon first, then archetypes/roles [A16h] → distinctness → VOICE presets per cast [A4 V1, V6, V12]
    → seed = hash(page, reel)

DIRECTOR (LLM, per shot) writes staging JSON:
  set, actors (+ controlledBy, visibleIn, lookIn, depth, scale, on-surface, climb) [A2, A6, A7, A9]
  crowds [A1]   binds / creature actions / combat [A8]   hands + pov [A13]   writes [A5]
  curves + events (light, weather, water, fill, age, scale, collapse, morph, timelapse) [A7]
  travel / route / moving props [A10]   screens.feed / panels [A3]   overlay / map [A11]
  reflect / shadow / silhouette [A12]   lines (voices, overlaps, mimic, with, sing) [A4]
  style layers [A16a]  gravity [A16d]  subject [A16e]  gobo [A16f]
        │
        ▼
VALIDATORS (code, not prompts) — repair by cheapest change
  schema → safety rules (MASTER §3.3) → TONE filter [A14] → minors rule (09 §5.2)
  → budgets (rigs ≤ 4, crowds ≤ 2, live feeds ≤ 1 in 3D, curves ≤ 4, binds ≤ 2, overlays ≤ 6)
  → reach / surface capacity [A8, A9, A13] → screen direction on routes [A10]
  → signage filter for every text (writes, placards, maps, feeds) [A5, A1, A11]
  → FRESHNESS signature (canon-locked fields excluded) [A15]
        │
        ▼
PLAYER  play.ts  (pure function of frame + seed; caches per shot)
  ├─ curves evaluator: every numeric param, continuous light ladder [A7]
  ├─ actors: keys → spots → NAV graph over surfaces (A*) [A9] → controller overrides [A2] → rig limits [A16b]
  ├─ crowd solver: rings, formations, steering replay, ripple [A1]
  ├─ bind solver: socket assignment, 2-bone IK, shared gait, tug, queues [A8]
  ├─ creature templates + combat scheduler (startup/active/recovery) [A8]
  ├─ water: regions, levels, depth per actor, float/drift [A6]
  ├─ travel: layer scroll, module streaming, obstacles, chasers; moving props on paths [A10]
  ├─ writes: mask head path per grapheme cluster → pen tip → hand IK target [A5]
  ├─ FP hands IK and verbs [A13]     subject trajectory [A16e]
  ├─ events: collapse shards, morph, growth stages [A7]
  ├─ CONTACT BUS: typed events → vfx, shake, hit-stop, SFX, walla, stings [A16j]
  └─ VIEWS: eye + each feed / mirror / photo / panel view, with visibility filter [A2, A3, A12]
        │
        ▼
RENDERERS (one pass list, two families)
  2D SVG (Flat, Stick, Doodle)                     3D three.js (Toon World)
  sky/far/mid (scrolling, gobo) ─────────────────── same layers, SpotLight.map gobos
  crowd far strip + mid <use> cards ─────────────── impostors + InstancedMesh + VAT [A1]
  set + surfaces + water cut/foam ───────────────── water plane, clippingPlanes, underwater pass [A6]
  actors (+ double exposure) + cast shadows ─────── rigs (+ inflated pass) + shadow maps / story shadows [A2, A12]
  reflections (flipped clipped redraw) ──────────── Reflector / mirrored RT [A12]
  screen feeds: nested <Stage view=…> + matrix3d ── WebGLRenderTarget on screen mesh [A3]
  writes: shaped text + animated mask ───────────── CanvasTexture surface [A5]
  FP hands rig ──────────────────────────────────── camera-parented arms [A13]
  vfx + weather (curve intensities) ─────────────── instanced particles
  OVERLAY layer (labels, arrows, charts, maps, x-ray masks) — DOM/SVG over both [A11]
  panels / split / PiP compositor [A3]  style layers [A16a]  post (grade, silhouette, flash linter)
        │
AUDIO GRAPH [A4]
  voice engine: presets → supplier (retry/timeout/fallback, cache) → chains → mimic/with/overlap → line mixer
  + speaker signal → mouth renderers (viseme, hinge, bob, glow, emit, text)
  + SFX from contact bus + beds (place, crowd state walla) + music (era column) → sidechain ducking → master
        │
        ▼
ENCODE → page memory (signature written) → series canon updated (events)
```

---

## Schema changes for the staging contract

All fields optional; old stagings play unchanged. Names follow today's style in `types.ts`.

**`Staging`**

| Field | Type | Ability |
|---|---|---|
| `tone` | `{ level: "gentle" \| "comic" \| "adventure" \| "stylised" \| "solemn"; shots?: Record<number, level> }` | A14 |
| `cast` | `{ id; canon?; role?; voice?: presetId; dialect?; minor?: boolean }[]` | A4, A15, A16h |
| `route` | `{ legs: { place; carrier; bridge }[]; time?: Curve }` | A10 |
| `style` | base style; layers may override | A16a |

**`SetPlan`** (catalog.ts)

| Field | Type | Ability |
|---|---|---|
| `water` | `{ id; region; level; flow; colour }[]` | A6 |
| `surfaces` | resolved from modules; director may add `{ id; kind: sit\|stand\|walk\|hang\|climb\|perch; capacity }` | A9 |
| module flags | `cutaway`, `reflect`, `fracture` variant id, inner layer id | A7, A11, A12 |

**`Shot`**

| Field | Type | Ability |
|---|---|---|
| `crowds` | `Crowd[]` (id, kind, pool, count, region, formation, held, side, hero, keys with state/along/toward/ripple) | A1 |
| `binds` | `Bind[]` (kind, who[], on, via?, grips?, t, d, path?, win?, stagger?) | A8 |
| `combat` | `{ fighters; weapon; rhythm; t; d; beats: { by; move; result }[] }` | A8 |
| `curves` | `{ target; param; keys: [t, value][]; ease?; step? }[]` | A7 |
| `events` | `{ t; kind: collapse\|morph\|grow\|timelapse; ... }[]` | A7 |
| `waterKeys` | `{ t; id; level?; flow?; over? }[]` (sugar over `curves`) | A6 |
| `travel` | `{ carrier; through; speed; view; obstacles; chasers }` | A10 |
| `screens` | `{ piece; feed: { kind: ui\|shot\|show\|grid; shot?; view; sync; show? } }[]` | A3 |
| `panels` | `{ layout; divider; items: Shot[] }` (items may not nest panels) | A3, A10 |
| `overlay` | `OverlayItem[]` (label, arrow, flow, callout, chart, xray, cutaway, scale_zoom) | A11 |
| `map` | `{ base; style; route; territory; zoom; labels }` | A11 |
| `writes` | `{ on; text; medium; style; by; t; d; then }[]` | A5 |
| `pov`, `povWho`, `hands` | `"fp"`, actor id, `{ t; hand; verb; on; d? }[]` | A13 |
| `lines` | `{ who; text; t; voice?; fx?; with?; overlap?; mimic?; mouth? }[]` (keeps `say` as shorthand) | A4 |
| `silhouette`, `puppet` | boolean / `shadow_play` | A12 |
| `gravity`, `subject`, `gobo`, `layerStyle` | see A16 | A16 |
| `actions.kind` += | `possess`, `exorcise`, `eat`, `sniff`, `lead`, `ride`, `perch`, `fetch`, `approach`, `attack`, `catch`, `flee`, `nuzzle`, `peck`, `climb`, `jump`, `pour`, `cut` | A2, A8, A9, A16i |
| `vfx.kind` += | `ripple`, `splash`, `bubbles`, `foam`, `dust_front`, `debris`, `chalk_dust`, `paint_drip`, `spray`, `letters`, `possess_trail`, `ink_slash`, `poof`, `clash_sparks` | A5–A8, A14 |
| `who` / `to` | may now name a crowd, a bind, a creature, a subject | A1, A8, A16e |

**`ActorKey`**

| Field | Type | Ability |
|---|---|---|
| `controlledBy` | actor id \| null | A2 |
| `ghostShow` | `none \| double \| shadow \| eyes` | A2 |
| `visibleIn`, `lookIn` | view list; `{ view: variant }` | A2, A12 |
| `depth`, `swim`, `float` | water depth; swim pose family; float state | A6 |
| `scale`, `age` | numbers (keyable via curves) | A7 |
| `at` | may now be `surface@pos` and `subject` | A9, A16e |
| `climb`, `gait` | boolean; `careful \| sneak \| march \| limp \| …` | A9, A1 |
| `along`, `speed` | path id; for actors and props moving through a static set | A10 |
| `shadow` | `normal \| none \| detached \| other(shape) \| long \| only` | A12 |
| `state` | persistent `wet \| muddy \| bandaged \| holud \| torn` | A16c |
| `limits` | `normal \| horror \| cartoon_stretch` | A16b |

**`CamKey`**

| Field | Type | Ability |
|---|---|---|
| `waterline` | `above \| split \| below` | A6 |
| `on` | may name a crowd, subject or bind | A1, A8, A16e |
| `view` | `eye \| cctv \| phone \| mirror \| …` (for feeds and visibility) | A2, A3 |
| `move` | from 06's move enum (exists in the map, not yet in the type) + `travel_side \| travel_follow \| aerial` | A10 |
| `speed` | time-lapse multiplier (keyable) | A7 |

**`SetKey`**: accepts any declared numeric parameter of the piece (`fill`, `count`, `condition`, `burn`, `crack`,
`ripe`, `growth`, `wobble`), as sugar over `curves`.

**Catalogue records** (MASTER §1.3) gain: `params` (which curve parameters the asset supports), `sockets` (grip,
handle, corner, button, back, neck, mouth, perch, shoulder, palm), `surfaces`, `floats`, `inner` layer id,
`fracture` variant, `speech` renderer (09 §1), `voice` preset for creatures, `era: timeless` default for generic
parts.

---

## Priority-ordered build list (abilities merged with MASTER §6)

MASTER's phases stay; abilities are placed in the phase whose systems they need, and the contract work moves to
Phase 0 so later renderers are written against the final schema (AUDIT-1-bangla recommendation 1). Sizes as in
MASTER (S ≈ 1–2 weeks, M ≈ 2–4, L ≈ 4–8).

| Order | Phase | Item | Abilities | Size | Why here |
|---|---|---|---|---|---|
| 1 | **0 Contracts** | Reserve every schema field above (types + validators that accept and ignore); `tone` table and validator; `cast` with `voice` preset ids, `minor`, `canon`, `role`; `era: timeless` default; catalogue `params`/`sockets`/`surfaces` fields | A14, A15, A16g, A16h, all | S–M | cheapest moment to change the contract; every later phase plugs in |
| 2 | 0 | **Curves core** in `play.ts`: any numeric param; continuous light ladder; weather intensity blend; fill/count | A7 | S | biggest visible win per week (World S14); powers A6, A10, A11 |
| 3 | 0 | **Views** plumbing (`view` prop through both renderers, three.js layers) + `visibleIn` / `lookIn` | A2, A3, A12 | S | needed before screens, mirrors and CCTV multiply |
| 4 | **1 Feel** | Contact bus with typed events + sound mapping | A16j | (in MASTER Ph 1) | every ability's feedback rides it |
| 5 | 1 | **Voice system V1–V7, V9 narrator, V11 ghost/animal chains** | A4 | M | every reel speaks; bhoot genre is defined by voice |
| 6 | 1 | **Mask write-on** (chalk, pen, brush, spray) + letters as particles | A5 | S–M | blackboard is a P0 act; Ekushe is P0 in February |
| 7 | **2 Places** | Water regions, depth cut, floating, rising water (2D first) | A6 | M | monsoon/flood P0 overlays; pond scenes daily |
| 8 | 2 | Crowds 2D: rings, formations, steering, ripple, held items; walla beds | A1 | M | peak moments of 7 of 25 Bangla reels |
| 9 | 2 | Surfaces and footholds on P0 modules + nav graph | A9 | M | roofs, bridges, branches; flood roof is P0 |
| 10 | 2 | 2D cast shadows + silhouette grade | A12 | S | quality lift; safety rules 4 and 11 depend on silhouettes |
| 11 | 2 | Travelling set side-scroll + vehicle window + moving props on paths | A10 | S–M | rickshaw, bus, chase; P0 bridges |
| 12 | **3 Characters** | Bind solver (carry, smear, tug, pass_chain, tender set) with 2-bone IK | A8 | M | weddings, family comedy, flood rescue |
| 13 | 3 | Possession (`controlledBy`, double exposure, entry/exit) + horror rig limits | A2, A16b | S–M | bhoot is top-2 |
| 14 | 3 | Ageing in shot (param interpolation + hidden swaps); persistent states; cloth objects | A7, A16c | S–M | tear-jerkers (top P0 genre) |
| 15 | 3 | Canon loader + freshness exemption; folk canon Gopal and Nasruddin | A15 | S | folk comedy pages; series |
| 16 | **4 Props** | Fill/count/condition art states; cut state; collapse 2D (Voronoi) | A7, A16i | M | basket, plate, ruins, wedding ribbon |
| 17 | 4 | FP hands 2D + verbs on P0 props | A13 | M | POV meme format (P0) |
| 18 | **5 Screens** | Screen feeds (nested 2D stage; 3D render target) + show-in-show recipes + CCTV grid | A3 | M | TV, video call, CCTV are P0 screens |
| 19 | 5 | Panels (split, PiP, grid) | A3, A10 | S | "meanwhile", then/now, long-distance couples |
| 20 | 5 | Overlay layer: labels, arrows, flows, callouts, charts; map kit with routes (map hop) | A11 | M | explainer/history formats; map-hop bridge |
| 21 | **6 Creatures** | Creature sockets + templates (lead, ride, eat, perch, carry, approach, attack→cutaway); herds as crowds | A8, A1 | M | Eid cow, fables, Sundarbans |
| 22 | 6 | Animal mouths (hinge, muzzle/beak visemes) wired to the speaker signal | A4 V5 | S | talking animals in every fable |
| 23 | **7 Overlays and eras** | Era columns (music, voice, font, script); festival crowds (Shobhajatra puppets, dhunuchi ring); chant tier of singing | A16g, A1, A4 V10 | M | calendar seasons; world eras |
| 24 | 7 | Combat exchanges (scheduler + clips per weapon class) gated by tone | A8, A14 | M | samurai, Western, superhero, lathi |
| 25 | 7 | 3D crowd (InstancedMesh + VAT), 3D water underwater pass, 3D reflections | A1, A6, A12 | M | Toon World parity |
| 26 | 7 | Morph tier 2, growth stages, time-lapse, collapse 3D (pre-fractured GLBs) | A7 | M | fairy tales, explainers, sci-fi |
| 27 | **8 Long tail** | X-ray and cutaway, scale zoom, fantasy maps; style layers (pixel); gravity; tracked subject; gobos; dialect P1/P2; sing-song and recorded singing; FP hands 3D; 3D travelling treadmill and flight | A11, A16a, A16d–f, A4, A13, A10 | ongoing | world audit long tail |

**Order rule.** Each ability ships in 2D first (Flat, then Stick and Doodle simplified), then 3D, because 2D costs
less per frame and covers the most reels (09 §9.2). Each ability ships with its validator and one showcase timeline
that the render benchmark (09 §9.2) runs, so cost stays measured.

**What this changes in MASTER's coverage table.** With items 1–15 built, the six failing Bangla key beats (S05 nishi
voice, S06 CCTV ghost, S08 possession, S10 Nasruddin carrying the donkey on the bridge, S19 Ekushe placards and
march, S24 haor wading) all become expressible; with items 16–24, the World audit's NO verdicts on S2, S10, S12,
S14, S16, S17, S18, S21 and S22 become OK or PARTIAL. The next audit round should re-score both story banks against
this file.
