# 07. Motion, acting, effects, lighting and sound

Research only. This file maps every movement, performance beat, effect, light and sound a 9:16 Bangla/English story reel
may need. It also sets out how to keep these kits small and still make each reel feel fresh. The baseline is the engine
described in [README.md](README.md): 30 acts, 9 moods, 9 emotes, 7 physical actions, 14 effects and 7 weathers.

Priority key:

- **P0:** needed for most Bangla reels.
- **P1:** common.
- **P2:** niche.

"2D" means the Flat Cartoon, Stickman and Doodle styles (SVG or canvas). "3D" means Toon World (three.js, toon-shaded).

---

## 1. Body actions as an animation library

### 1.1 Reference libraries and what we may legally use

| Source | What it is | Licence for our use | How to use it |
|---|---|---|---|
| **Mixamo** (Adobe) | About 2,500 humanoid clips, auto-rigging | Free with an Adobe ID and royalty-free inside our videos. Raw files may not be redistributed. | Use as a reference list and as a **3D clip source** for Toon World: retarget it to our rig offline and bake it into our own clip format. |
| **Quaternius Universal Animation Library 1 and 2** | About 120 + about 130 clips on one humanoid rig | **CC0** (the free tier of UAL2 is about 70% of the set) | The best legal base for Toon World locomotion and idles. Retarget it to our rig. |
| **CMU Graphics Lab mocap** | 2,605 trials in 6 categories: Human Interaction, Interaction with Environment, Locomotion, Physical Activities and Sports, Situations and Scenarios, Test Motions | Free to use, including commercially. The raw data may not be resold. | A source for rare motions (climbing, sweeping, pushing a cart) and for 2D key poses (project the skeleton and pick extremes). |
| **AMASS / HumanML3D / BABEL / Motion-X** | The research union of mocap sets, with text labels | **Non-commercial research only.** AMASS bars commercial use and training for commercial models. HumanML3D and Motion-X inherit this. | Use the **label vocabularies only**, as a checklist of verbs. Do **not** ship data or models trained on it without a licence from the Max Planck Institute (MPI). |

**Key finding:** our 2D styles do not need mocap. Their best form is a **pose-to-pose library**: 2 to 6 key poses per
action, plus procedural in-betweens and overlap. Mocap adds value only in Toon World, and only from CC0 or Mixamo
sources. Text-to-motion models trained on AMASS cannot be used commercially.

### 1.2 Rig requirements (one rig, levels of detail per style)

| Rig feature | Needed for | 2D | 3D |
|---|---|---|---|
| 2-bone IK limbs (arm, leg) | Foot planting, reaching, grabbing | Analytic 2-bone solve on SVG groups | three.js CCDIKSolver or an analytic solve |
| Hand targets plus 5 hand poses (open, fist, point, grip, pinch) | Holding, eating, phone use | Swap hand sprites | Finger curl blend |
| Foot-lock / ground contact | Walk with no sliding, sitting | Lock heel x while in stance | IK to the ground plane |
| Hip height channel | Sit, squat, kneel, crawl, sujood | Offset the root | Offset the root plus leg IK |
| Spine 2–3 segments plus head look-at | Lean, bow, take, look around | Rotate groups | Bone chain plus look-at constraint |
| Attach points (hand.L/R, head, back, hip, seat) | Props, piggyback, carrying a child, riding | Parent a transform | Bone attachments |
| Two-character constraint (hand-to-hand, hand-to-body) | Handshake, hug, pull, slap, carry | Solve B's hand target to A's socket | Same, with IK |
| Prop rigs (door hinge, vehicle seat and handlebar, bicycle pedals) | Opening doors, rickshaw, bike | Pivot plus target sockets | Same |
| Squash, stretch and scale channels | Cartoon timing | Scale on the body group | Non-uniform scale on the root and head |
| Face channels (brows ×2, lids, pupils, mouth viseme, cheeks) | Acting and lip-sync (section 2) | Sprite swap and path morph | Morph targets or a texture-swap face |

### 1.3 Locomotion

| Action | Variants | Rig and IK | Pri |
|---|---|---|---|
| Walk | neutral, happy bounce, sad drag, angry stomp, proud strut, nervous, sneaky, tired, drunk/dizzy, elderly with a stick, child skip, toddler wobble, pregnant, injured limp, in a sari (short steps), in a lungi (lift and tuck), carrying a load on the head | Foot-lock IK. A parametric cycle (stride, bounce, lean, arm swing, speed) gives about 15 styles from one generator. | P0 |
| Run | jog, sprint, panic flail, cartoon "wheel legs" blur, run with a bag, chase run | Cycle generator plus speed lines | P0 |
| Sneak / tiptoe | tiptoe (exists), crouch-sneak, back to the wall | Hip down, long anticipation | P0 |
| Jump | hop, leap, jump for joy, jump over a puddle, jump down | Squash, stretch and arc. Land with a dust puff. | P0 |
| Turn / look back | 90°, 180°, a quick look over the shoulder | Head leads, then the body | P0 |
| Sit and stand transitions | on a chair, floor (cross-legged), mora/stool, bench, rickshaw seat | Hip target plus foot IK | P0 |
| Climb | stairs, ladder, tree (coconut-tree style), wall, onto a bus | Hand and foot IK against rungs | P1 |
| Crawl | baby crawl, army crawl, crawl away scared | Four-point contact IK | P1 |
| Swim | in a pond (village), drowning flail, float | Partial body masked by a water plane | P1 |
| Ride (as passenger) | rickshaw, CNG, bus hanging on, boat/nouka, horse, elephant, bicycle carrier | Seat attach. The vehicle adds sway. | P0 |
| Drive / pedal | rickshaw puller, bicycle, motorbike, car steering, rowing a boat (boithha) | Pedal IK and hand-on-wheel targets | P0 |
| Fly | superhero, flapping (angel/pari), floating ghost, falling, levitating | Root on a path plus cloth or trail | P1 |
| Fall / slip | slip on a banana peel, trip, faint, fall back, fall from height | Ragdoll-lite: keyed poses plus a bounce | P0 (exists) |
| Dodge / duck | duck, sidestep, matrix lean | Spine bend | P1 |

### 1.4 Daily life (Bangladeshi texture)

| Action | Notes | Rig | Pri |
|---|---|---|---|
| Eat with the right hand (bhaat-maach) | Mix rice and form a ball (loka), lift it to the mouth, lick fingers. Never the left hand. | Hand IK to the plate, then the mouth. Plate prop. | P0 |
| Drink tea | Cup and saucer, blowing on the tea, a sip at a tong stall, dunking a biscuit | Cup attach plus steam | P0 |
| Cook | Stir a pot, roll roti, fry, blow on the chula fire, grind on a shil-pata | Two-hand IK and a utensil prop | P1 |
| Wash | Hands, face (oju style), dishes at the pond ghat, clothes slapping, bathing with a mug | Water particles | P1 |
| Pray (respectful) | Raising hands in dua (most common, safe), salat postures (standing, ruku, sujood) only as wide or silhouette shots, puja (folded hands, aarti lamp), church folded hands, Buddhist bow. No comic use, no slapstick near prayer, no faces in close sujood. | Hip and spine poses | P0 for dua and folded hands, P1 for full salat |
| Sleep | Bed, floor mat (pati), slumped at a desk, on a bus, snoring | Breathing loop plus ZZZ | P0 (exists) |
| Study / write | Writing in a khata, rocking while memorising, falling asleep over a book | Hand writing jitter | P0 |
| Type / laptop | Fast typing, frustrated slam, hacker typing | Finger flutter (procedural) | P0 |
| Phone | Call held at the ear, scroll, selfie, video call, phone in shock, texting with thumbs | Exists. Add thumb flutter and the selfie arm. | P0 |
| Selfie | Duck face, peace sign, group squeeze | Arm extended plus head tilt | P1 |
| Dance | Generic happy, Bollywood/Dhallywood hook step, Bengali folk (dhamail circle clap, Baul twirl with an ektara, Santal line dance, Rabindra-nritya hand mudras), wedding dance (gaye holud), DJ party | Loops on a beat grid (section 6) | P1 (generic happy and wedding dance P0) |
| Sing | Mouth open plus sway, Baul with an ektara, bathroom singing, harmonium | Lip-sync plus an instrument | P1 |
| Cricket | Bat swing, bowl (run-up), catch, appeal "Howzat", celebrate | Two-hand IK on the bat. Ball as a projectile. | P0 (very Bangla) |
| Football | Kick (exists), dribble, header, goal celebration slide | Foot IK to the ball | P1 |
| Carrom | Flick the striker, lean over the board | Finger flick | P2 |
| Ludo / cards | Roll the dice, slap cards down, cheat | Hand only | P2 |
| Kite flying (ghuri) | Pull the string, run, kite fight (Shakrain) | Line rig | P1 (seasonal) |
| Fan / heat | Fanning with a hand fan (pakha), wiping sweat | Wrist loop | P1 |

### 1.5 Work

| Action | Rig | Pri |
|---|---|---|
| Farming: plough behind cows, plant rice seedlings (bent over in water), cut with a sickle, thresh, carry a bundle on the head | Bent-spine pose and head-load attach | P1 |
| Fishing: cast a net (jaal), rod fishing, pull a net, hold up a fish | Net cloth (2D path morph) | P1 |
| Vending: call out with a cupped hand, pour tea from height, weigh on scales, push a cart, fan the coals | Pour stream particle | P0 (market reels) |
| Teaching: write on a blackboard, point with a cane, scold, turn to the class | Exists in part (point) | P0 |
| Office: stamp files, hand over a file, nod off in a meeting, presenting | Hand props | P1 |
| Rickshaw puller: pedal, wipe brow, ring the bell, argue over the fare | Pedal IK | P0 |
| Garment worker: sewing machine | Two-hand loop | P2 |
| Doctor: stethoscope, injection (stylised) | Props | P1 |
| Police: whistle, baton raise (stylised), salute | Props | P1 |
| Construction: carry bricks on the head, hammer, shovel | Head attach | P2 |

### 1.6 Social and reaction beats

| Action | Notes | Pri |
|---|---|---|
| Greet: salam (right hand to forehead, adab), nomoskar (palms together), handshake, hug (kolakuli on Eid, three-sided embrace), touching an elder's feet (pronam/salam kora, bend and touch, then own chest) | Culturally essential. Feet touching needs a two-character constraint. | P0 |
| Argue | Pointing, hands flung, in each other's face, "aunty argument" hands on hips | P0 |
| Slap | Cartoon slap with a hand-print mark, slow-motion slap, a slap that spins the head | P0 (stylised) |
| Chase | Run cycle plus a pursuer with a slipper (jhata/chappal throw) | P0 |
| Fight (cartoon) | Dust-cloud brawl (a ball of limbs), punch, kick, dodge, the "DHISHUM" (Dhallywood) style | P1 |
| Fall / faint | Faint backward (dramatic serial style), knees buckle | P0 |
| Cry | Sob shoulders, wail with mouth open and fountain tears, a single tear | P0 (exists) |
| Laugh | Chuckle, belly laugh, rolling on the floor, laughing at someone | P0 (exists) |
| Sneeze, cough, hiccup | Anticipation "aah-aah" then CHOO | P1 |
| Scratch head, yawn, stretch, nod, head-wobble (South Asian yes), shake head | Small, cheap loops that add life | P0 |
| Shush, whisper to an ear, eavesdrop | Lean plus a hand cup | P1 |
| Bow, plead with folded hands (maaf koro) | Exists (beg) | P0 |
| Ear pull (kan dhora, the school punishment) | A child holding their ears, squatting | P1 (very Bangla) |
| Tickle, poke, nudge | Two-person | P2 |

### 1.7 Two or more people

| Interaction | Constraint | Pri |
|---|---|---|
| Give / take (exists) | A's hand socket meets B's hand target, then the prop reparents | P0 |
| Hug / Eid kolakuli | Arms solved around B's torso capsule | P0 |
| Handshake | Hand to hand, with a vertical pump | P0 |
| Carry (baby in arms, a bride, an injured person) | B attaches to A's arm sockets | P1 |
| Piggyback, child on shoulders | B attaches to A's back or shoulders | P1 |
| Push / pull / drag | A's hands to B's shoulder, B is offset with a lag | P1 |
| Slap / punch with a reaction | A's impact frame triggers B's hit-react and an effect | P0 |
| High-five, fist bump | Contact frame plus a spark | P1 |
| Dance together (couple, circle) | Shared beat clock, mirrored poses | P1 |
| Feed someone (mother feeding a child) | Hand to B's mouth | P1 |
| Tie a rakhi, apply holud | Hand to B's wrist or face | P2 |
| Group: crowd cheer, a mob chase, a family photo pose, a queue | Instanced crowd with offset phases | P1 |

### 1.8 With objects

| Interaction | Needs | Pri |
|---|---|---|
| Open / close / knock / peek through a door | Door hinge rig, hand to the handle | P0 |
| Sit on / lie in / get up from (chair, bed, sofa, rickshaw, boat) | Seat and lie sockets on each piece | P0 |
| Pick up / put down / hold (exists for 6 items) | Generic grip socket on any prop. Size class decides one hand or two. | P0 |
| Throw / catch | Projectile arc plus catch IK | P0 (throw exists) |
| Drink from a cup, glass, bottle or coconut | Mouth socket | P0 |
| Read a book, newspaper, letter or phone | Two-hand hold | P0 |
| Switch on a TV, light or fan | Point and press, then the scene light changes | P1 |
| Drive / ride (see locomotion) | Vehicle sockets | P0 |
| Look in a mirror, comb hair, apply kajal | Mirror prop | P2 |
| Hide behind or under something | Occlusion by the prop (exists: hide) | P0 |
| Break / smash (a plate, a window) | Shard particles | P1 |

**Library size estimate for P0:** about 60 parametric action generators, against 30 acts today. With mood modifiers
(section 2.4) these give over 500 distinct-looking performances.

---

## 2. Acting

### 2.1 Emotion taxonomy (to grow from 9 moods to 24)

Based on Ekman's six basic emotions, plus self-conscious and social emotions (pride, shame, embarrassment, guilt), plus
comic states that matter in reels.

| Emotion | Face (brows / eyes / mouth) | Body | Pri |
|---|---|---|---|
| Happy / joy | Brows lifted, eyes crescent, open smile | Bounce, open chest | P0 |
| Sad | Inner brows up, lids down, mouth corners down | Slump, head down | P0 |
| Angry | Brows down and in, eyes narrow, teeth | Forward lean, fists | P0 |
| Afraid | Brows up and in, eyes wide, mouth stretched | Recoil, hands up | P0 |
| Surprised | Brows high, eyes round, O mouth | Freeze, hop back | P0 |
| Disgusted | Nose wrinkle, upper lip up | Lean away, tongue out | P0 |
| Contempt | **One-sided** lip raise, eye roll | Chin up, arms crossed | P0 |
| Embarrassed | Blush, eyes avert, tight smile | Head scratch, shrink | P0 |
| Shy / coy (lajja) | Blush, eyes down, sari-edge or dupatta-end fidget | Toe twist | P0 (romance) |
| Proud | Chin up, half-lid smile | Chest out, hands on hips | P1 |
| Suspicious | One brow up, side-eye, squint | Lean in slowly | P0 |
| Relief | Brows release, exhale, eyes closed | Sag, hand to chest | P0 |
| Guilty / ashamed | Eyes down, mouth pressed | Small, hands behind back | P1 |
| Jealous | Side-eye, pout, green tint (comic) | Arms crossed, turn away | P1 |
| Confused | Brows asymmetric, mouth to one side | Head tilt, scratch head | P0 |
| Bored | Half lids, flat mouth | Chin on hand, sigh | P1 |
| Smug / mischievous | Lopsided grin, narrowed eyes | Rubbing hands | P0 |
| Determined | Brows down, jaw set | Fist clench, step forward | P1 |
| Love / smitten | Heart eyes, dreamy smile | Sway, float | P0 |
| Panic | Pinpoint pupils, wide mouth | Flail, run in place | P1 |
| Exhausted | Droopy lids, open mouth | Drag, slump | P1 |
| Nervous / anxious | Darting eyes, a gulp, sweat drop | Fidget, wring hands | P0 |
| Grief (deep) | Crumpled face, closed eyes | Kneel, hands to face | P1 |
| Awe / wonder | Eyes wide and sparkling, lips parted | Slow step back, look up | P1 |

**Blends:** emotion as a weighted pair (for example 70% happy and 30% nervous, which gives an awkward smile). Two
sliders plus an **intensity** value (0.3 subtle, 0.6 normal, 1.0 cartoon extreme) give hundreds of readable faces.

### 2.2 Micro-expressions and "alive" layers (procedural, always on)

| Layer | Implementation | Pri |
|---|---|---|
| Blink | Random interval of 2–6 s, a double blink 15% of the time, faster when nervous | P0 |
| Breathing | Chest and shoulder sine; rate by emotion | P0 |
| Eye saccades | Small pupil jumps every 0.5–2 s, then return to the gaze target | P0 |
| Weight shift | Hip sway every 3–5 s in idle | P0 |
| Head look-at | Look at whoever is speaking. Eyes lead, then the head with a 2–4 frame lag. | P0 |
| Micro-flash | A 3–6 frame flash of the true emotion before the mask (for example a contempt flash before a polite smile). Good for twist reveals. | P2 |
| Swallow / gulp | Neck bob plus a sound | P1 |

### 2.3 Comic takes and cartoon beats

| Take | Recipe | Pri |
|---|---|---|
| Double take | Glance, look away (6–10 frames), then snap back with wide eyes and a zoom | P0 |
| Spit take | Drink, freeze, spray particle arc | P1 |
| Jaw drop | Jaw scales down to the floor (2D) with a thud SFX | P1 |
| Eye pop | Eyes scale 1.8× with a "boing" | P1 |
| Wild take / hair stand | Body stretches up, hair spikes, a sting | P1 |
| Slow burn | Face reddens over 2 s, steam from the ears | P0 |
| Freeze-frame record scratch ("yup, that's me") | Pause, desaturate, title | P0 |
| Deadpan stare to camera (The Office style) | Hold for 1 s, then a zoom-in | P0 |
| Anime sweat drop / face fault | Big sweat drop, or the character falls over | P1 |
| Dizzy (stars or birds circling) | Orbiting particles | P1 |
| Run in place then zoom off | 8-frame wind-up, then a smear | P1 |
| Shocked white-out | Character turns to a white outline, a "TING" | P2 |

### 2.4 The 12 principles applied procedurally

| Principle | Procedural rule in our engine |
|---|---|
| Squash and stretch | Scale on impact, jump and land; preserve volume (sx = 1/sy). Intensity follows style: Doodle and Flat are high, Toon World is medium. |
| Anticipation | Every action plays a counter-move first, about 20–30% of the action time (for example, wind back before a throw). |
| Staging | Auto-face the camera at three-quarters; move the speaker to a third line; dim the non-speakers slightly. |
| Straight-ahead / pose-to-pose | All acts are key poses plus generated in-betweens; secondary motion is simulated straight-ahead. |
| Follow-through and overlap | Spring chains on hair, dupatta, sari end, lungi hem, tail, ears, held props (damped spring). |
| Slow in and slow out | Ease curves per pose (easeInOutCubic by default; snap = easeOutBack). |
| Arcs | Interpolate hands and head along arcs, not straight lines (rotate around joints, not lerp positions). |
| Secondary action | One idle "fidget" layer per mood (tapping a foot, twirling hair). |
| Timing | Comic snap is 2–4 frames, dramatic is 12–24 frames, and every beat ends with a **hold** (a 6–12 frame moving hold). |
| Exaggeration | The intensity scalar from 2.1 multiplies pose offsets. |
| Solid drawing | Keep the three-quarter view in 2D; avoid twinning (offset left and right limbs by 2–4 frames). |
| Appeal | Readable silhouette test: every key pose must read in black fill. |

**Beat timing for 9:16 reels:** cut or change a beat every 1.5–3 s. A take with a hold needs at least 0.8 s, or it is
missed on a phone.

### 2.5 Lip-sync

| Item | Recommendation | Pri |
|---|---|---|
| Viseme set | The **Rhubarb set**: A (M/B/P closed), B (slightly open, clenched teeth: most consonants, EE), C (open: EH, AE), D (wide: AA), E (slightly rounded: AO, ER), F (puckered: OO, W), plus optional G (F/V teeth on the lip), H (L tongue up), X (rest). This is the Preston Blair / Hanna-Barbera tradition. | P0 |
| Tool | **Rhubarb Lip Sync** (MIT, offline, CLI, free). Use the `-r phonetic` recognizer for **Bangla**, because PocketSphinx is English-only. Phonetic mode is less precise, so smooth it (minimum 2 frames per shape, merge flicker). Passing a transcript with `-d` helps for English. | P0 |
| Cheaper fallback | Amplitude-to-openness (3 shapes: X, B, D) from the TTS audio RMS. This works for Stickman and Doodle, which barely need more. | P0 |
| Better option for TTS | If the TTS returns word or phoneme timestamps, map phonemes to visemes directly (no audio analysis). Bangla phoneme map: প/ব/ম→A; আ→D; ই/এ→B; উ/ও→F; ফ/ভ→G; ল→H. | P1 |
| Per style | Stickman: 3 shapes. Doodle: 5. Flat: the 9 Rhubarb shapes. Toon World: 9 morph targets or a texture-swap mouth. | P0 |
| Non-dialogue mouth | Chewing, whistle, blow (tea, candle), gasp, scream; added as visemes with fixed timing | P1 |

---

## 3. Creature motion per body plan

See [04-creatures.md](04-creatures.md) for the full body plans. Motion summary:

| Body plan | Gaits and actions | Procedural method | Pri |
|---|---|---|---|
| Biped human-like (ghost, jinn, robot, alien, monkey standing) | Reuse the human library with a style override (robot: linear easing and snap; ghost: float, no foot-lock) | Same rig | P0 |
| Quadruped (cow, goat, dog, cat, tiger, horse, elephant) | Walk (4-beat), trot, gallop, sit, lie, eat or graze, tail swish, head shake, pounce (cat/tiger) | A parametric gait with phase offsets per leg (walk 0/0.5/0.25/0.75), spine sway | P0 (cow, goat, dog, cat), P1 (tiger, horse, elephant) |
| Bird (crow, chicken, duck, doel, eagle) | Hop, peck, flap-fly, glide, waddle | Wing flap sine plus a bob | P0 (crow, chicken, duck) |
| Fish / aquatic (ilish, crocodile, dolphin) | Swim S-wave, flop on land, jump | A travelling sine along the spine | P1 |
| Serpent (snake, naga) | Slither S-wave, rise and hood, strike | Path follow plus a wave | P1 |
| Insect / spider | 6/8-leg tripod gait, buzz-fly | Alternating tripod | P2 |
| Blob / slime / jelly | Squash hop, wobble, split | Spring mesh or radial springs | P2 |
| Floating / spectral (petni, shakchunni, bhoot, spirit) | Hover bob, drift, phase through walls, stretch arms, head spin | Bob sine plus a trail and an opacity pulse | P0 (horror) |
| Giant / kaiju | Slow heavy steps, screen shake on each foot | Long timing plus shake | P2 |
| Living objects (talking pot, dancing lamp) | Hop, lean, squash; the face on the object | A squash-stretch "Luxo" rig | P1 |
| Vehicles as characters | Bounce, lean into turns, an exhaust puff | Suspension springs | P1 |

---

## 4. VFX library

Building blocks used throughout: **2D** means SVG shapes animated by transform, plus a canvas particle system (pool,
emitter, per-particle velocity, gravity, drag, lifetime, colour or size over life), plus SVG filters (feTurbulence and
feDisplacementMap for heat, water and wobble; feGaussianBlur for glow). **3D** means three.js `Points` or instanced quads
with a sprite atlas, `ShaderMaterial` for noise-based fields, `EffectComposer` post passes (bloom, film, glitch), and
toon-styled effects (stepped alpha, solid colours, outlines) so effects match the toon shading instead of looking
photoreal.

A **style rule** keeps effects on-model: Doodle effects are ink lines with boil (redraw jitter at 8–12 fps); Stickman
effects are mono lines; Flat effects are flat shapes with a single shade; Toon World effects are cel-shaded with 2–3 tone
steps.

### 4.1 Elemental

| Effect | 2D method | 3D method | Pri |
|---|---|---|---|
| Fire / flame (exists) | Stacked teardrop paths with a noise-scaled flicker; ember particles | Billboard quads with a noise shader and stepped colour ramp | P0 |
| Candle / lantern flame | Small teardrop, sway | Same plus a point light flicker | P0 |
| Smoke / steam (exists) | Expanding circle particles, alpha fade | Soft sprite particles, toon-stepped | P0 |
| Water pour / stream | Bezier path with a dash-offset flow | Tube along a curve with a scrolling texture | P1 |
| Splash | Droplet burst plus a crown ring | Particles plus a ring mesh | P0 |
| Ripples (pond) | Concentric ellipse strokes scaling out | Ring meshes or a normal shader | P1 |
| Ice / freeze | Crystal polygons growing, frost vignette | Faceted mesh growth | P2 |
| Earth: crack, rumble, rocks | Crack path draw-on, debris particles | Decal plus debris | P1 |
| Wind (exists) | Curved streak lines, moving leaves | Streak particles | P0 |
| Lightning (exists) | Recursive midpoint-displacement polyline plus a flash | Same as a line mesh plus a flash light | P0 |
| Flood / rising water | A rising wave path | Animated plane | P1 (very relevant to Bangladesh) |
| Mud splatter | Blob particles | Decal | P2 |

### 4.2 Magic and supernatural

| Effect | Method | Pri |
|---|---|---|
| Spell bolt and beam (exist) | A projectile with a trail, impact burst | P0 |
| Glow / aura (exists) | 2D: blurred duplicate behind the character; 3D: fresnel shader plus bloom | P0 |
| Sparkle / twinkle (exists) | Star sprites, scale pop | P0 |
| Portal | Rotating spiral (SVG path or shader), particles sucked inward | P1 |
| Transformation | White flash and silhouette morph, smoke poof cover (the cheapest trick) | P0 |
| Poof appear / disappear | Smoke burst plus a scale pop | P0 |
| Magic circle / runes (exists) | Draw-on ring with glyphs, rotating | P1 |
| Shield (exists) | Bubble with a hexagon tint, ripple on hit | P1 |
| Levitation | Character bob plus a glow under the feet and dust | P1 |
| Genie smoke (jinn from a lamp) | A smoke ribbon becomes the body | P1 |
| Curse / dark energy | Purple-black wisps, inverted glow | P1 |
| Halo / divine light | Soft rays from above (use carefully; avoid religious figures) | P2 |

### 4.3 Combat and impact

| Effect | Method | Pri |
|---|---|---|
| Impact star / hit spark | 6–8 point star burst for 3 frames, then white | P0 |
| Speed lines | Radial (zoom) or parallel streak lines behind the mover | P0 |
| Smear frame | Stretch the limb along its motion for 1–2 frames | P1 |
| Dust cloud (land, brake, brawl) | Puff circles at the feet | P0 |
| Cartoon brawl cloud | A rotating dust ball with limbs and stars popping out | P1 |
| Explosion | Flash, then a fireball, then a smoke column and debris | P1 |
| Slap hand-print mark | Red hand decal on the cheek | P0 |
| Bruise / bump (cartoon) | A swelling bump on the head, a band-aid | P1 |
| Slipper (chappal) projectile trail | Spin plus a whoosh trail | P0 (comic Bangla) |
| Freeze frame on hit (hit-stop) | Pause 3–6 frames, then a shake | P0 |

### 4.4 Comic symbols (the emote kit, grown)

| Symbol | Pri | Symbol | Pri |
|---|---|---|---|
| Sweat drop (exists) | P0 | Anger vein / cross-popping mark | P0 |
| Steam from the ears | P0 | Hearts float / heart eyes | P0 |
| ZZZ (exists) | P0 | Question mark / exclamation (exist) | P0 |
| Light bulb idea (exists) | P0 | Tears fountain | P0 |
| Blush lines | P0 | Gloom lines (blue shading on the forehead) | P1 |
| Dizzy spiral eyes, circling stars | P1 | Musical notes (exists) | P0 |
| Skull / ghost leaving the body (dead tired) | P1 | Dollar or taka eyes | P1 |
| Rain cloud over the head | P1 | Lightning between two people's eyes (rivalry) | P1 |
| "..." ellipsis bubble, cricket silence | P1 | Speech and thought bubbles | P0 |
| **Sound-word text**: DHISHUM, THAS, DHOP, BOOM, POW, CRASH, HAHA, OMG, ভয়!, ধুম!, ঠাস!, ধপাস!, হা হা | Animated text with a stroke, a pop-in scale (easeOutBack), and a slight rotation | P0 |

The sound words are a **text kit, not drawings**: a font (Bangla and Latin display faces) plus outline, colour by
emotion, and a jagged burst behind the word. This is cheap and very on-genre for Bangla comedy.

### 4.5 Atmosphere

| Effect | Method | Pri |
|---|---|---|
| Rain (exists): drizzle, monsoon downpour, rain on a window | Streak particles; puddle ripples; window droplets via an SVG blob path | P0 |
| Storm (exists) | Heavy rain plus lightning flashes plus wind sway on trees | P0 |
| Fog / mist (exists) | Layered translucent noise bands drifting | P0 |
| Dust motes in a light beam | Slow drifting dots in the beam mask | P1 |
| Fireflies (jonaki) | Glowing dots on noise paths, pulse | P1 |
| Snow (exists) | Falling flakes with a wobble | P2 for BD, P1 for fantasy |
| Falling leaves (exists), petals (shimul/krishnochura, roses) | Sprite particles with a flutter rotation | P1 |
| Heat haze | feDisplacementMap with animated turbulence | P2 |
| Mosquitoes / flies | Erratic small dots plus a buzz | P1 (comedy) |
| Kite-filled sky, birds flock | Boids-lite | P2 |
| Smoke from chimneys or a chula | Thin column | P1 |
| Confetti / colour powder (holud, Holi, celebration) | Burst particles | P1 |
| Fireworks / fanush (sky lanterns) | Rocket, burst, sparkle fade | P1 (festivals) |

### 4.6 Sci-fi and tech

| Effect | Method | Pri |
|---|---|---|
| Hologram | Cyan tint, scanlines, flicker, additive blend | P1 |
| Laser | Line with glow and an impact spark | P1 |
| Teleport | Vertical light column with a pixel dissolve | P1 |
| Glitch | RGB split, slice offset, block noise (CSS clip or a shader pass) | P1 |
| HUD / scan overlay | Corner brackets, data text crawl | P2 |
| Robot eye scan | A sweeping line | P2 |

### 4.7 Horror (a big genre in Bangla reels: bhoot stories)

| Effect | Method | Pri |
|---|---|---|
| Shadow figure in the background | Dark silhouette at low opacity, appears between cuts | P0 |
| Light flicker | Light intensity steps at random, room darkens | P0 |
| Ghostly transparency and a trail | Opacity 0.6 plus motion echoes | P0 |
| Glowing eyes in the dark | Two dots with bloom | P0 |
| Long hair over the face (petni look) | A costume state, not an effect | P0 (see characters) |
| Possession | Eyes white or red, head tilt jerks, voice pitch-down, camera dutch | P1 |
| Jump scare | Smash cut to a close-up, flash frame, a loud sting | P0 (use sparingly) |
| Blood | **Avoid realism.** Use a stylised black or dark red ink drip, splash shapes, or cut-away; never wounds. Facebook policy and brand safety both favour this. | P2, stylised only |
| Creeping vignette, breathing darkness | Vignette radius pulses | P1 |
| Upside-down crawl, backwards walk | Pose inversion | P2 |
| Handprints on glass, footsteps appearing | Decal sequence | P1 |

### 4.8 Screen and post effects

| Effect | Method | Pri |
|---|---|---|
| Camera shake | Noise-driven offset, trauma model (shake = trauma²) | P0 |
| Flash / white frame (exists) | Full-screen overlay | P0 |
| Vignette | Radial gradient overlay | P0 |
| Film grain | An animated noise canvas at 5–10% opacity | P1 |
| VHS / retro (memories, 90s era) | Scanlines, chroma bleed, tracking wobble, date stamp | P1 |
| Chromatic aberration | RGB channel offset (shader or 3 layered copies) | P1 |
| Sepia / B&W flashback | Colour matrix (feColorMatrix or a shader) | P0 |
| Dream blur / wavy dissolve | Blur plus displacement | P1 |
| Zoom punch / speed ramp | Camera scale keyframes | P0 |
| Split screen, picture-in-picture (phone call both sides) | Layout | P0 |
| Letterbox bars (cinematic moment) | Bars | P1 |
| Pixelate / censor blur (for comedy bleeps) | Mosaic | P1 |
| Toon outline thickness pulse | Post-process edge pass | P2 |

---

## 5. Lighting moods

Lighting is the cheapest way to make the same set look new. The engine has 4 lights today. Proposal: a **light preset** =
key light colour and direction, fill/ambient colour, sky gradient, shadow length and softness, practical lights, and a
grade (LUT or colour matrix). In 2D, a preset is a sky gradient, a multiply-colour overlay on the set, an add-colour
overlay for light, and radial gradients for practicals. In 3D, a preset is a hemisphere light, a directional light, point
or spot lights for practicals, toon ramp tint and a grade pass.

### 5.1 Time of day

| Preset | Look | Pri |
|---|---|---|
| Dawn / fajr | Blue-pink sky, low contrast, mist | P1 |
| Morning | Clean warm-white, long soft shadows | P0 |
| Noon (harsh) | High contrast, short shadows, saturated | P0 |
| Afternoon | Warm, medium shadows | P1 |
| Golden hour / godhuli (cow-dust hour) | Orange key, long shadows, rim light, dust | P0 |
| Blue hour / dusk (maghrib) | Deep blue ambient, first lamps on | P0 |
| Night with moonlight | Cool blue key, low saturation, deep shadows | P0 |
| Night, load-shedding (blackout) | Black except candles or phone light; very Bangla | P0 |
| Overcast / monsoon | Grey-green, flat, wet sheen | P0 |
| Storm | Dark, with lightning pops of white | P1 |

### 5.2 Practical lights (light sources in the scene)

| Practical | Behaviour | Pri |
|---|---|---|
| Hurricane lantern (harikane) / kupi lamp | Warm flicker, small radius | P0 |
| Candle | Warm flicker, very small radius | P0 |
| Phone screen glow on a face | Cool blue under-light, flicker with content | P0 |
| TV flicker | Blue-white changing intensity across the room | P0 |
| Tube light (bluish, buzzing) | Flat cool light; flicker on start-up | P0 (Bangla homes and shops) |
| Single bulb on a wire | Warm, swings when touched; shadows swing | P1 |
| Neon / shop signs / LED strips | Saturated pink, cyan, green spill | P1 |
| Street lamp (sodium orange) | Orange cone | P1 |
| Torch / flashlight | Spot cone sweeping (horror) | P0 |
| Fire / chula / bonfire | Orange from below, flicker | P1 |
| Car / rickshaw headlights | Moving beam | P2 |
| Fairy lights (wedding, Diwali, Eid) | Twinkle dots, warm bokeh | P1 |

### 5.3 Dramatic setups

| Setup | Use | Pri |
|---|---|---|
| Under-lighting (torch under the chin) | Horror, storytelling with a ghost | P0 |
| Silhouette (backlit, character black) | Mystery, reveals, sensitive actions (prayer, intimacy) | P0 |
| Rim / backlight | Heroic, romance | P1 |
| Split light (half face in shadow) | Moral conflict, villain | P1 |
| Spotlight on one character, the rest dark | Inner monologue, shame, the stage | P0 |
| Through-window light shafts (god rays) | Morning, hope | P1 |
| Red emergency / danger | Alarm, action | P2 |
| Colour wash on emotion (red on anger, blue on sadness) | Comic or expressive | P1 |

### 5.4 Colour grades per genre

| Genre | Grade | Pri |
|---|---|---|
| Comedy | Bright, saturated, low contrast | P0 |
| Family drama / natok | Warm, soft, slightly faded blacks | P0 |
| Romance | Warm pink-peach, bloom, soft vignette | P0 |
| Horror | Desaturated green-blue (teal), crushed blacks, grain | P0 |
| Thriller / crime | Teal and orange, high contrast | P1 |
| Flashback / memory | Sepia, or faded with grain and a vignette | P0 |
| Fantasy / fairy tale (rupkotha) | Lifted pastel, glow | P1 |
| Sci-fi | Cool cyan, magenta accents | P2 |
| Moral / Islamic or religious lesson | Clean, soft warm light, no harsh contrast | P1 |
| News or explainer | Neutral | P1 |
| Village nostalgia | Green-golden, warm | P0 |

---

## 6. Sound

### 6.1 Sound-effect taxonomy

| Category | Examples | Pri |
|---|---|---|
| Foley: body | Footsteps (dirt, tile, wood, wet, sandals/chappal flap, high heels), clothes rustle, sit, fall thud, slap, punch, clap, kiss (comic), gulp, sniff, sneeze, yawn, burp, stomach growl | P0 |
| Foley: household | Door creak, slam, knock, lock; cup clink, spoon stir, pressure cooker whistle, frying sizzle, tap water, bucket and mug pour, ceiling fan hum, broom sweep | P0 |
| Tech | Phone ring (generic and a Nokia-style tune: make our own, never the trademarked one), message ping, notification, camera shutter, keyboard typing, mouse click, TV static, bKash-style payment ping (made generic) | P0 |
| Vehicles | Rickshaw bell (tring-tring), CNG auto, bus horn and conductor calls, car horn, motorbike, train (horn, clatter), launch (river ferry) horn, boat oars, airplane | P0 |
| Nature | Birds (crow caw, koel, morning chorus), cow moo, goat, dog bark, cat, rooster, frogs (monsoon), crickets (night), owl, jackal howl (horror), river lapping, wind, thunder | P0 |
| Weather | Rain on a tin roof (iconic), rain on leaves, a storm, wind gusts | P0 |
| Combat / cartoon impacts | Punch, whoosh, swish, boing, bonk, slide whistle, dhishum hit, glass break, explosion, ricochet | P0 |
| Magic / sci-fi | Shimmer, sparkle, poof, portal hum, laser, teleport, power-up, glitch | P1 |
| Horror | Breaths, whispers, a creaking floor, a distant laugh, anklet (nupur) jingle in an empty corridor, a bell, scratches, heartbeat | P0 |
| UI / editing | Whoosh for transitions, pop for text, typewriter, cash register, ding for correct, buzzer for wrong | P0 |

### 6.2 Ambience beds per place (loopable 20–60 s)

| Bed | Contents | Pri |
|---|---|---|
| Dhaka street | Rickshaw bells, horns, CNG, hawker calls, crowd murmur | P0 |
| Village day | Birds, a distant cow, children playing, wind in palms | P0 |
| Village evening | Crickets, frogs, a distant conch (shankha) or azan, dogs | P0 |
| Village night | Crickets, owl, wind; silence for horror | P0 |
| Rain on tin roof | Heavy and light versions | P0 |
| Market / bazar | Crowd haggling, scales, vendor calls | P0 |
| Tea stall (tong) | Cup clinks, kettle, chat murmur, a radio | P1 |
| Classroom | Chatter, chalk, bell | P1 |
| Office | AC hum, typing, phones | P1 |
| Home interior | Fan hum, a TV in the next room, a pressure cooker | P0 |
| River / ghat | Water, a launch horn, boatmen calls, gulls | P1 |
| Train / station | Rail clatter, horn, platform announcements (generic) | P1 |
| Mosque azan in the distance | **Respectful**: low in the mix, never cut mid-phrase for a joke, never under comedy or horror gags; use as time-of-day markers only. Prefer recordings that are explicitly licensed. | P1 |
| Temple / puja | Conch, bells, dhak drums (Durga Puja) | P1 |
| Wedding | Shehnai, crowd, music from a speaker | P1 |
| Hospital | Beeps, PA chime | P1 |
| Forest / Sundarbans | Birds, insects, distant tiger growl, water | P1 |
| Fantasy / palace | Reverb hall, fountain | P2 |
| Space / sci-fi | Hum drone | P2 |

### 6.3 Music moods and genre beds

| Mood | Instrumentation hints (Bangla flavour) | Pri |
|---|---|---|
| Comedy / quirky | Pizzicato, ukulele, bassoon, dhol hits, whistles | P0 |
| Suspense | Pulsing low strings, ticking | P0 |
| Horror | Drones, detuned strings, sparse piano, whispers | P0 |
| Sad / emotional | Piano, flute (bashi), esraj, sarangi | P0 |
| Romance | Soft guitar, flute, strings | P0 |
| Happy / uplifting | Claps, acoustic guitar, tabla | P0 |
| Action / chase | Fast drums, dhol, brass stabs | P1 |
| Folk / village | Ektara, dotara, dhol, bashi (Baul, Bhatiali flavour) | P1 |
| Festive (Eid, Puja, Pohela Boishakh, wedding) | Shehnai, dhol, dhak | P1 |
| Epic / fantasy | Choir pads, taiko-style drums | P2 |
| Lo-fi / vlog | Lo-fi beat | P1 |
| Inspirational / motivational | Piano build to strings | P1 |
| Islamic nasheed-style (no instruments) | Voice and humming only; for religious-lesson reels where some audiences avoid instruments | P1 |

### 6.4 Stings, risers and comic sounds

| Item | Use | Pri |
|---|---|---|
| Riser (whoosh up, 1–3 s) | Build to a reveal | P0 |
| Impact / boom / sub-drop | Reveal hit, title card | P0 |
| Record scratch | Freeze-frame joke | P0 |
| "Dun dun dunnn" | Dramatic reveal (Bangla serial parody) | P0 |
| Sad trombone ("wah wah") | Failure | P0 |
| Laugh track / crowd "ooooh" | Sitcom feel | P1 |
| Slide whistle up and down | Falls, jumps | P0 |
| Boing, bonk, honk, squeak, pop, ding | Comic accents | P0 |
| Cricket chirp | Awkward silence | P0 |
| Heartbeat | Tension | P0 |
| Camera "zoom" (Indian serial triple zoom whoosh) | Dramatic face zooms; a very recognisable regional parody | P0 |
| Bleep | Censor | P1 |
| Victory jingle, fail buzzer | Game-show beats | P1 |

### 6.5 Free sources and licence limits

| Source | Licence | Commercial on monetised Facebook reels? | Notes |
|---|---|---|---|
| **Freesound (filter: CC0)** | Per-file: CC0, CC BY, CC BY-NC | CC0 yes; CC BY yes with credit; **CC BY-NC no** | Always filter by licence and store the licence per file in our manifest. Field recordings from Dhaka and Kolkata exist; search "Dhaka", "rickshaw", "azan", "Bangladesh". |
| **Sonniss GDC Game Audio bundles** (yearly since 2015, tens of GB) | Royalty-free, commercial use, no attribution | Yes | Do not resell raw sounds. The 2024+ terms reportedly bar **AI training**; check the licence per year. Great for impacts, whooshes, weather and vehicles. |
| **Kenney audio packs** (UI, impact, interface, RPG, sci-fi) | CC0 | Yes | Small but clean UI, pops and clicks. |
| **Pixabay sound effects and music** | Pixabay Content Licence: free commercial use, no attribution | Mostly yes | Cannot redistribute as standalone files or sell unaltered. **Risk:** some Pixabay music is also registered with Content ID systems, so Facebook or YouTube claims happen. Prefer SFX from Pixabay and music from CC0 or our own procedural generator. |
| **BBC Sound Effects (RemArc licence)** | Personal, educational, research only, with attribution | **No.** Monetised, ad-funded or sponsored use is commercial and needs a paid licence (via Pro Sound Effects). AI training and data mining are excluded. | Use for listening reference only. |
| **OpenGameArt** | Mixed (CC0, CC BY, GPL) | Per-file | Filter to CC0 or CC BY. |
| **Free Music Archive / ccMixter / Incompetech (Kevin MacLeod)** | Mostly CC BY | Yes with credit | A credit line in the reel description is a reasonable cost. |
| **YouTube Audio Library** | YouTube-specific terms | Do not assume it is allowed on Facebook | Avoid. |
| Mixamo, AMASS (motion, for comparison) | See 1.1 | Mixamo yes in videos; AMASS no | |

**Rule:** every audio file in the kit carries `{source, url, licence, attribution, commercial: true/false}`. The renderer
refuses `commercial:false` files on paid reels.

### 6.6 Procedural sound synthesis options (zero licence risk)

| Technique | Good for | Tooling |
|---|---|---|
| jsfxr / sfxr-style synth | Pops, blips, coins, power-ups, lasers, jumps, UI | jsfxr (MIT) or ZzFX (MIT, under 1 KB) in Node at render time |
| Web Audio / Tone.js offline rendering (OfflineAudioContext) | Risers (filtered noise sweep), whooshes, sub-drops, drones, heartbeats, wind, rain (filtered noise plus random drops), crickets (AM sine bursts), fan hum | Tone.js (MIT); render to WAV in headless Chrome or with node-web-audio-api |
| Physical-model foley | Footsteps (noise burst plus a low-pass envelope by surface), door creak (friction model), bells (inharmonic partials: rickshaw bell, temple bell) | Recipes from Andy Farnell's *Designing Sound* |
| Procedural music | Mood loops from a chord progression plus drum patterns per genre (dhol and tabla-style patterns via samples or FM) | Tone.js sequencer; a small sample set (CC0 one-shots) |
| TTS-based voices | Creature voices: pitch shift, formant shift, ring mod (robot), reverb plus reverse (ghost) | SoX or ffmpeg filters (`asetrate`, `atempo`, `aecho`, `chorus`) |
| Sound-word sync | Each comic text pop triggers a matching synth sound | Engine event bus |

**Mixing defaults for phone speakers:** dialogue at about -14 LUFS integrated with a ceiling of -1 dBTP; music duck
-12 dB under speech (sidechain); ambience at -24 dB; high-pass everything at 100 Hz except impacts; mono-compatible.

---

## 7. Motion and effect kit spec

### 7.1 Minimal libraries for P0 coverage

| Library | P0 contents | Count today | Count P0 |
|---|---|---|---|
| Locomotion generator | Parametric walk and run (mood × age × costume), sneak, jump, turn, sit/stand, ride, pedal, fall | partial (run, tiptoe) | 1 generator plus about 12 presets |
| Action poses | Daily life, work, social and greeting sets from section 1 | 30 acts + 7 actions | about 60 generators |
| Interaction solver | Two-person sockets (give, hug, handshake, slap, feet-touch, carry) plus prop sockets (seat, door, cup, vehicle) | give only | 1 solver plus about 12 templates |
| Acting | 24 emotions with blends and intensity, 6 alive layers, 6 comic takes | 9 moods | 24 + 6 + 6 |
| Lip-sync | Rhubarb (phonetic for Bangla) plus an amplitude fallback; 3/5/9-shape mouth sets per style | none known | 1 pipeline |
| Creature gaits | Quadruped, bird, float/ghost; biped reuse | AI-built parts | 3 gait generators |
| VFX | About 35: the 14 existing effects plus impact star, speed lines, dust puff, splash, poof, hand-print, slipper trail, shadow figure, glowing eyes, flicker, sound-word text, tears, steam ears, blush, hearts, anger vein, camera shake, vignette, sepia, zoom punch, split screen | 14 + 7 weather + 9 emotes | about 50 |
| Light presets | 10 time-of-day, 6 practicals, 4 dramatic setups, 6 grades | 4 | 26 composable |
| Sound | About 150 SFX (foley, tech, vehicles, nature, impacts, horror, UI), 10 ambience beds, 8 music mood loops, 12 stings; all CC0 or procedural | n/a | about 180 files plus synth recipes |

### 7.2 How to combine them so scenes feel fresh

1. **Beat recipe:** every script beat resolves to a tuple: `action + emotion(blend, intensity) + take? + effect? +
   light + sound(foley + bed + sting?)`. The script already provides Visual, Action, SFX and on-screen text, so the
   director model only picks from enums. Example: a "slipper throw" beat resolves to throw(chappal) + angry 0.8 →
   slipper trail → impact star + hit-stop → "ঠাস!" text → B's double take → slide whistle and bonk → comedy grade.
2. **Coupled events:** an effect or sound is triggered by **contact frames**, not by time (a foot plant plays a
   footstep for the surface; a hit plays the impact star, shake and SFX together). This keeps 2D and 3D in sync for free.
3. **Variation axes per beat:** walk style seed, emotion blend, intensity, light preset, grade, ambience bed and music
   mood. Seven independent axes with 5–10 values each give over 10⁵ combinations before props and sets even change.
4. **Anti-repetition memory:** keep the last N reels' choices per page; penalise reuse of the same take, sting, grade and
   light preset within, say, 5 reels.
5. **Genre packs:** pre-tuned bundles (Comedy, Horror, Romance, Family drama, Folk/rupkotha, Moral lesson, Thriller)
   that set default grade, music mood, sting set, effect intensity and allowed takes. A genre pack is cheap to write and
   makes the same kit read as a different show.
6. **Cultural guard rails as data:** tag actions and sounds with `sensitive:true` (prayer, azan, puja, feet-touching).
   The director cannot combine them with comic takes, slapstick SFX or horror grades.
7. **Style mapping:** every effect, take and light has one recipe per art style (ink boil for Doodle, flat shapes for
   Flat, line-only for Stickman, cel shader for Toon World). A missing recipe falls back to the nearest style, never to
   nothing.

### 7.3 Priority build order (suggested, for later implementation)

1. Contact-frame event bus with impact star, dust, shake, hit-stop and SFX. The biggest "feel" gain for the least work.
2. Emotion blends, intensity and alive layers (blink, breath, saccade, weight shift).
3. Parametric walk and run generator with mood × age presets.
4. Sound-word text kit plus procedural SFX (ZzFX or Tone.js) and 10 ambience beds.
5. Light presets (golden hour, load-shedding, phone glow, horror) plus genre grades.
6. Rhubarb phonetic lip-sync for Bangla.
7. Greeting and interaction templates (salam, nomoskar, kolakuli, feet-touch, handshake).
8. Quadruped, bird and ghost gaits.

---

### Sources

- [AMASS licence](https://amass.is.tue.mpg.de/license.html) (non-commercial research only); [Motion-X licence and paper](https://arxiv.org/pdf/2307.00818)
- [Quaternius Universal Animation Library](https://quaternius.com/packs/universalanimationlibrary.html) and [UAL2](https://quaternius.com/packs/universalanimationlibrary2.html) (CC0)
- [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) (MIT; phonetic recognizer for non-English since 1.9.0)
- BBC RemArc coverage: [MusicRadar](https://www.musicradar.com/news/the-bbc-is-letting-you-download-more-than-16000-free-sound-effect-samples-from-its-archive), [Freesound forum](https://freesound.org/forum/legal-help-and-attribution-questions/45079)
- Sonniss GDC: [licence page](https://sonniss.com/gdc-bundle-license), [BPB 2024 coverage](https://bedroomproducersblog.com/2024/06/27/sonniss-gdc-2024/)
- CMU Graphics Lab Motion Capture Database (mocap.cs.cmu.edu); Mixamo FAQ (Adobe); Pixabay Content Licence; Kenney.nl (CC0). These were not re-fetched in this round, so verify the terms before shipping.
