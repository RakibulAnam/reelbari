# 06: Camera, point of view, screens and video formats

Research only, no implementation. This file maps everything the engine's camera, POV overlays, screen kits and whole-video
templates need so a reel can be shot "from anywhere" and never look like the last one. Priorities:

- **P0:** needed for most Bangla reels (skits, family drama, village/city stories, chat stories, horror, kids).
- **P1:** common; adds variety and covers popular formats.
- **P2:** niche; a specific genre or a showpiece.

**Baseline today:** shot sizes wide, medium, close, two-shot, insert; angles eye, low, high, side; cuts and glides;
device screens phone, laptop, TV, watch, sign.

---

## 1. Shot grammar: sizes, angles, framing, composition

ShotBench (NeurIPS 2025) annotates cinematography along eight dimensions: shot size, shot framing, camera angle, lens
size, lighting type, lighting condition, composition and camera movement. Its framing labels include single, insert,
two-shot, three-shot, group, establishing and over-the-shoulder. Its angle labels include aerial, overhead, low, high and
Dutch. The vocabulary below follows that split: size, angle and framing are **independent axes**. The engine should treat
them that way rather than as one "shot type" list. Today it mixes them: two-shot and insert are framings, not sizes.

### 1.1 Shot sizes

Each size is defined by how much of a standing human fills the 1920 px height. In 9:16 a person standing at full height
fills the frame naturally, so the "wide" sizes are cheaper to read than in 16:9.

| Size | Code | Frames | Story use | Priority |
|---|---|---|---|---|
| Extreme wide / establishing | `EWS` | Place dominates; people are dots | Open a story, show era or place, time skips | P0 |
| Wide / long | `WS` | Full body plus plenty of set | Blocking, chases, entrances, physical comedy | P0 |
| Full | `FS` | Head to toe, just fits | Costume reveals, dance, fighting stance | P0 |
| Medium-wide / cowboy | `MWS` | Mid-thigh up | Two people talking while standing, walk-and-talk | P1 |
| Medium | `MS` | Waist up | Default dialogue, gestures, held props | P0 |
| Medium close-up | `MCU` | Chest up | Most dialogue in 9:16; face readable on a phone | P0 |
| Close-up | `CU` | Face and shoulders | Emotion, reactions, punchlines | P0 |
| Extreme close-up | `ECU` | Eyes, mouth, one feature | Horror, tension, a lie, "the look" | P1 |
| Insert / detail | `INS` | An object or hand fills the frame | Clue, phone screen, money, a ring, a letter | P0 |
| Macro insert | `MACRO` | Tiny detail, shallow focus | Ant's world, a drop, a coin edge, magic glints | P2 |

**Engine note:** sizes should be computed from the subject's bounding box (head-top to target body line), not from a
fixed camera distance, so they work across child, adult, giant and creature rigs. Creatures need their own "face" anchor
for CU/ECU.

### 1.2 Angles

| Angle | Code | Effect | Story use | Priority |
|---|---|---|---|---|
| Eye level | `EYE` | Neutral | Default | P0 |
| Low | `LOW` | Subject powerful, menacing, heroic | Villain, boss, mother-in-law, hero moment | P0 |
| High | `HIGH` | Subject small, weak, trapped | Victim, scolded child, lost person | P0 |
| Overhead / bird's eye (90°) | `TOP` | Pattern, map-like, godlike | Dinner table, exam hall, body on the floor, chessboard | P1 |
| Worm's eye | `WORM` | Extreme low from the ground | Giant, towering building, a stomp, a kick to camera | P1 |
| Dutch / canted (10–25° roll) | `DUTCH` | Unease, madness, wrongness | Horror, drunkenness, a plot twist | P1 |
| Side / profile | `SIDE` | Observational, flat | Walking, arguing face to face, silhouettes | P0 |
| Three-quarter back | `BACK34` | Over the character into their world | Character facing a crowd, a door, a view | P1 |
| Aerial / drone | `AERIAL` | High and moving | City, village, river, travel | P1 |

### 1.3 Framing (who is in the shot and how)

| Framing | Code | What is in frame | Priority |
|---|---|---|---|
| Single | `SINGLE` | One character | P0 |
| Two-shot | `TWO` | Two characters, both readable | P0 |
| Three-shot | `THREE` | Three characters (stacked vertically or in depth in 9:16) | P1 |
| Group / crowd | `GROUP` | 4+ characters; a classroom, a wedding, a mob | P0 |
| Over-the-shoulder | `OTS` | Back of A's head/shoulder in the foreground, B facing camera | P0 |
| Dirty single | `DIRTY` | Single with a blurred sliver of the other person at the edge | P1 |
| Foreground frame | `FGFRAME` | Shot through a door, window, bars, leaves, a gap in a crowd | P1 |
| Mirror shot | `MIRROR` | Character and their reflection (a mirror, water, a phone's black screen) | P2 |
| Depth stack | `DEPTH` | One character near, one far, both in focus or racked | P1 |
| Empty frame / pillow shot | `EMPTY` | No one; an empty chair, a fan turning | P1 |
| Insert of hands | `HANDS` | Hands doing something (cooking, typing, counting money) | P0 |
| Silhouette | `SILH` | Character as dark shape against a bright window or sky | P2 |

### 1.4 Composition in a 9:16 frame

9:16 is tall: people fit naturally, but two side-by-side people do not. The usual answers are **depth** (one near, one
far), **vertical stacking** (one on a balcony, one below) and **OTS**.

| Rule | Spec for the engine (1080×1920) | Priority |
|---|---|---|
| Caption-safe zone | Keep faces and key action inside the central ~900×1400 px box that guides repeat for TikTok, Reels and Shorts together; vendors disagree on exact numbers and the UI changes, so treat it as conservative | P0 |
| Bottom UI band | Bottom ~320–420 px holds the page name, caption and music strip on Facebook/Instagram Reels; never put a face or a punchline there | P0 |
| Right rail | Right ~84–120 px holds like, comment and share buttons; keep the subject's face off it | P0 |
| Top band | Top ~110–220 px is the account or progress UI; titles go just below it | P0 |
| Burned-in subtitle line | Place at ~60–68% height (above the bottom band), not at the very bottom as in 16:9 | P0 |
| Thirds | Eyes on the upper third line (~640 px); subject offset left or right third with look room toward the open side | P0 |
| Headroom | CU: forehead may be cropped slightly; MS/MCU: ~5–8% headroom; WS: more | P0 |
| Look room / lead room | Space in front of where a character looks or moves | P0 |
| 180° line | In dialogue, keep A screen-left and B screen-right across cuts unless a deliberate line cross | P0 |
| 30° rule | Consecutive shots of the same subject change angle by 30°+ or size by 2+ steps, else it reads as a jump cut | P0 |
| Centre-punch | Dead-centre symmetric framing (Wes Anderson style) for comedy and formality | P1 |
| Negative space | A small figure in a huge empty frame: loneliness, horror | P1 |
| Split-height | Top half one world, bottom half another (split screen, Section 4) | P1 |

Sources: ShotBench (https://arxiv.org/abs/2506.21356); safe-zone guides from Remotion
(https://www.remotion.dev/elements/overlays/social-safe-zones/), Reap (https://reap.video/blog/short-form-video-safe-zones)
and Ignite Social Media (https://www.ignitesocialmedia.com/content-creation/what-are-the-safe-zones-for-tiktoks-and-instagram-reels/).
The 180° and 30° rules and headroom norms follow Bowen and Thompson, *Grammar of the Shot* (Focal Press).

---

## 2. Points of view

A POV is a **camera rig plus an overlay layer plus a motion profile**. It is not a shot size. The engine needs a `pov`
field that, when set, picks the camera attachment and adds overlay and post layers on top of the normal render.

| POV | What the engine must render | When stories use it | Priority |
|---|---|---|---|
| **Third-person observer** (default) | Free camera; all of Section 1 | Everything | P0 |
| **First person, eyes** `POV_FP` | Camera at the character's eye height (child lower, giant higher); **hands rig** (two arms from the bottom edge, with sleeve matching the costume); head-bob walk (vertical sine ~2–4 px at step rate plus slight roll); look-around pan; blink (a black lid wipe from top and bottom); other characters look *into the lens* | "POV: you are the new bou (bride) at the in-laws'", horror walk-ins, "POV: your teacher catches you" memes | P0 |
| **First person, phone in hand** `POV_PHONE` | Hands rig holding a phone in the lower third; the phone shows a live screen kit (Section 5); the world behind is slightly soft | Reading a message then looking up at the person; scrolling a feed; taking a selfie | P0 |
| **Second-person address / vlog** `POV_VLOG` | Character looks straight into the lens; selfie-arm framing (slight low angle, arm at frame edge, slight wide-lens bulge); optional "REC" dot; handheld drift | Narrator stories, a character confessing to the viewer, a cooking or travel vlog parody, "Storytime" | P0 |
| **Over-the-shoulder follow** `POV_FOLLOW` | Third-person game camera behind and above one shoulder, lag-follow; character's back in the lower half | Walking into a haunted house, a game parody, a chase from behind | P1 |
| **Omniscient / god view** `POV_GOD` | Top or high wide, slow drift; can see what characters cannot (the ghost behind the door) | Dramatic irony, a narrator's "little did he know..." | P1 |
| **CCTV / security cam** `POV_CCTV` | High corner angle, static or slow pan; desaturated or green-grey; scanlines; timestamp `2026-12-17 23:41:07` ticking; `CAM 03` label; low frame rate (8–12 fps stutter); fisheye bulge; optional grid of 4 cams | Thefts, ghosts on camera, "caught on camera" comedy, office pranks | P0 |
| **Found footage / horror handheld** `POV_FOUND` | Heavy handheld shake; night-vision green; REC dot plus battery icon plus timecode; tracking glitches; torch cone; sudden whip toward a sound; drop to the floor (camera falls on its side) | Horror story time, "bhoot" (ghost) videos, abandoned zamindar houses | P0 |
| **Dashcam** `POV_DASH` | Forward from the windscreen; hood or bonnet edge at the bottom; wiper; speed and GPS text; date stamp; wide-lens distortion; slight vibration | Road incidents, a rickshaw near-miss, a highway ghost | P1 |
| **Drone** `POV_DRONE` | Smooth high glides, top-down reveals, orbit; optional HUD (altitude, battery, a crosshair box) | A village from above, a wedding, a flood, travel | P1 |
| **Action cam / GoPro** `POV_GOPRO` | Ultra-wide fisheye; mounted on a chest or helmet (the body or a hand visible); strong vibration; often fast motion | Cycling, a rooftop chase, a fall, extreme sports parody | P2 |
| **Webcam / video call** `POV_WEBCAM` | Slight high angle from a laptop lid; soft, noisy picture; the room behind; frozen frames and pixelation on "bad net"; embedded in the video call screen kit | Online class, a job interview, an overseas son calling his mother | P0 |
| **Animal POV** `POV_ANIMAL` | Camera at the animal's eye height (cat ~25 cm, goat ~70 cm); optional species colour filter (a dog's reduced reds); fish-eye for a fish; insect compound-eye grid; a nose or snout in the lower frame | "POV: you are the house cat", kids' stories, comedy | P1 |
| **Binoculars** `POV_BINO` | Twin-circle black mask; slight wobble; zoom in steps | Spying on the neighbour, birdwatching, war | P1 |
| **Keyhole / peephole** `POV_KEYHOLE` | Keyhole-shaped mask or door-viewer fisheye circle; vignette | Eavesdropping, a stranger at the door, horror | P1 |
| **Scope / sniper** `POV_SCOPE` | Circle mask plus crosshair, mil-dots, breathing sway | Action parody, hunting, comedy | P2 |
| **Camera viewfinder** `POV_VIEWFINDER` | Corner brackets, REC, focus square, ISO and shutter text; "click" flash | A photographer, wedding shoot, paparazzi | P1 |
| **Old film / memory** `POV_MEMORY` | Sepia or black-and-white, film grain, flicker, scratches, vignette, rounded corners | Flashbacks, 1971, grandparents' stories | P0 |
| **Dream / intoxicated / dizzy** `POV_DREAM` | Blur, double vision, wavy distortion, colour shift, slow pull | Fainting, dreams, being slapped, a fever | P1 |
| **Through glass / water / screen** `POV_THRU` | Refraction, raindrops on glass, a TV-screen inside view ("character looking out of the TV") | Rain-window sadness, a ghost from the TV | P2 |
| **X-ray / thermal / night vision** `POV_VISION` | Colour-map post filters | Sci-fi, superhero, ghost hunters | P2 |
| **Inanimate object POV** `POV_OBJECT` | Camera inside the fridge looking out, inside a shoe, from the ceiling fan | Comedy staples ("POV: you are the fridge at 2 a.m.") | P1 |

**Rendering primitives these need** (reuse across POVs): `handsRig`, `vignette(shape: oval|circle|twin|keyhole|rect)`,
`lensDistort(k)`, `scanlines`, `noise/grain`, `colorMap(preset)`, `timecode(style)`, `recDot`, `batteryIcon`,
`camLabel`, `hudFrame(type)`, `frameRateDrop(fps)`, `shakeProfile(walk|handheld|vehicle|panic)`, `blink`. Each is cheap:
2D overlays drawn on top of any of the four art styles. In Stickman and Notebook Doodle they should be drawn in ink
(a hand-drawn REC dot, a doodled binocular mask) so they match the style.

---

## 3. Camera moves and transitions

CameraBench (NeurIPS 2025) built a taxonomy of 50+ motion primitives with cinematographers. It groups them as
translation (dolly, truck, pedestal), rotation (pan, tilt, roll), intrinsic changes (zoom), circular motion (arc/orbit),
steadiness and tracking, each defined relative to the camera, the ground or the subject. That split is useful for the
engine: every move below is a **parameterised curve on one of those axes**.

### 3.1 Moves

| Move | Code | Params | Story use | Priority |
|---|---|---|---|---|
| Static / locked | `STATIC` | — | Comedy timing, CCTV, tableau | P0 |
| Push in (dolly in) | `PUSH` | distance, ease | Realisation, rising tension | P0 |
| Pull out (dolly out) | `PULL` | distance, ease | Reveal the context ("he's not alone"), endings | P0 |
| Pan | `PAN` | from→to yaw | Follow a look, reveal a second person | P0 |
| Tilt | `TILT` | from→to pitch | Head-to-toe reveal, a tall building, looking up at a giant | P0 |
| Truck / track | `TRUCK` | lateral distance | Walk-and-talk, a market street, parallax | P0 |
| Pedestal / boom | `PED` | vertical distance | Rise from a desk to a face | P1 |
| Crane / jib | `CRANE` | arc up/down plus forward | Wedding, epic reveal, ending | P1 |
| Orbit / arc | `ORBIT` | degrees, radius | Hero moment, a proposal, a confrontation | P1 |
| Follow / tracking | `FOLLOW` | offset, lag | Chases, walking | P0 |
| Lead (backwards in front) | `LEAD` | offset | Walk-and-talk toward camera | P1 |
| Handheld | `HANDHELD` | intensity 0–3 | Realism, panic, vlog | P0 |
| Shake / impact | `SHAKE` | amplitude, decay | Slap, explosion, a door slam, an earthquake | P0 |
| Whip pan | `WHIP` | direction | Comic turn-to-look, also a transition | P0 |
| Crash / snap zoom | `CRASHZOOM` | target, speed | Comedy shock, a meme punch-in on a face | P0 |
| Slow zoom (Ken Burns) | `CREEP` | scale 1.0→1.15 | Narration over a still, documentary, horror creep | P0 |
| Zoom out reveal | `ZOOMOUT` | scale | "Meanwhile the whole village is watching" | P1 |
| Rack focus | `RACK` | near→far | Shift attention between two characters or to a clue | P1 |
| Dolly zoom / vertigo | `VERTIGO` | in or out | Shock realisation, horror | P1 |
| Roll / barrel | `ROLL` | degrees | Disorientation, a fall, a dream | P2 |
| Slow motion | `SLOMO` | rate 0.25–0.5 | A slap, a hero walk, a cricket six, a tear | P0 |
| Speed ramp | `RAMP` | fast→slow→fast | Action beats, a reveal | P1 |
| Fast motion / time-lapse | `FAST` | rate 2–8 | Cooking, waiting, a day passing | P1 |
| Freeze frame | `FREEZE` | hold duration, optional caption | "Yep, that's me. You're probably wondering how I got here." Comedy and record-scratch beats | P0 |
| Reverse | `REWIND` | — | "Let's go back..." with VHS rewind lines | P1 |
| Punch-in (digital) | `PUNCH` | 1.0→1.3 instant | Jump-cut emphasis on the same shot | P0 |
| Shake on beat | `BEATBOUNCE` | synced to music | Kids' songs, edits | P1 |

### 3.2 Transitions

| Transition | Code | Use | Priority |
|---|---|---|---|
| Hard cut | `CUT` | Default; most of every reel | P0 |
| Match cut (shape/action) | `MATCH` | A coin becomes the moon; a door closes then opens elsewhere | P1 |
| Smash cut | `SMASH` | Loud to silent or calm to chaos; "I will never do that" → doing it | P0 |
| J-cut | `JCUT` | Next shot's sound starts before the picture | P0 (audio-timing, cheap) |
| L-cut | `LCUT` | This shot's sound continues over the next picture | P0 |
| Jump cut | `JUMP` | Same framing, time skip; vlog pacing | P0 |
| Dissolve / cross-fade | `DISSOLVE` | Time passing, memories | P1 |
| Fade to/from black/white | `FADE` | Start, end, death, faint | P0 |
| Whip transition | `WHIPT` | Blur-pan out of one scene into another | P0 |
| Zoom transition | `ZOOMT` | Zoom into an object and out of the next scene | P1 |
| Wipe (directional, clock) | `WIPE` | Retro or kids' style, "meanwhile" | P1 |
| Iris in/out | `IRIS` | Cartoon ending, old film, kids | P1 |
| Glitch | `GLITCH` | Tech, horror, a hack, a dream breaking | P1 |
| Page turn | `PAGE` | Storybook, Notebook Doodle style, history | P1 |
| Flash / white pop | `FLASH` | Camera flash, a memory, impact | P0 |
| Object wipe | `OBJWIPE` | A character walks past the lens to black and out to the next scene | P1 |
| Spin / swirl | `SPIN` | Flashback, magic, a dream | P2 |
| Ink splash / paint | `INK` | Doodle style signature | P2 |
| Shape mask (circle/heart/star) | `MASK` | Kids' song, romance | P2 |
| Record scratch plus freeze | `SCRATCH` | Meme "rewind to explain" | P1 |

Sources: CameraBench (https://arxiv.org/abs/2504.15376; https://linzhiqiu.github.io/papers/camerabench); CameraBench-Pro
expands this to 200+ primitives across motion, setup and cinematography (https://arxiv.org/pdf/2604.21718); CineTechBench
(https://arxiv.org/abs/2505.15145).

---

## 4. Editing patterns for reels

### 4.1 Pacing

James Cutting's studies of Hollywood films found average shot length falling over the decades, to about 4 s by 2005.
Press accounts differ on the exact figures (Cornell press release https://news.cornell.edu/node/271563; FlowingData
https://flowingdata.com/2014/09/22/evolution-of-movies/; PMC https://pmc.ncbi.nlm.nih.gov/articles/PMC3485803). Short-form
editing is faster again. Practical targets for 9:16 reels from creator guides (vendor data, unverified):

| Segment | Target | Notes |
|---|---|---|
| Hook | 0–2 s, in the **first shot** | Most guides put the hook in seconds 0–3 and the promise in 3–5 (CapCut, https://www.capcut.com/create/short-form-video-hooks-first-3-second-patterns) |
| Average shot length, skit | 1.5–3 s | Dialogue shots run the length of the line (Cinemetrics' point that speech length drives shot length) |
| Average shot length, narration | 2.5–4 s with constant motion (`CREEP`, `PAN`) | A still is never fully still |
| Montage | 0.4–1 s | On the beat |
| Max static hold | ~4 s without a size, angle or move change | Except comedy pauses and CCTV |
| Ending | 1–2 s button (punchline, freeze, or loop back to shot 1) | A loop-able ending helps rewatch |

### 4.2 Hook shots (first 1–2 s)

| Hook pattern | Camera recipe | Priority |
|---|---|---|
| Cold open at the climax, then "3 hours earlier" | `CU` shock + `FREEZE` + title, `REWIND` | P0 |
| Face to camera with a bold claim | `POV_VLOG` `MCU`, `PUNCH` on keyword | P0 |
| Mid-action | `WS` chase, `HANDHELD`, `SMASH` in | P0 |
| Text-on-screen question | Big title over a `CREEP` establishing shot | P0 |
| Shocking insert | `INS` of a phone message: "Ami tomake ar chai na" (I don't want you any more) | P0 |
| POV meme caption | `POV_FP` + "POV: ..." caption top | P0 |
| Visual oddity | `WORM`/`DUTCH`/`MACRO` unusual angle | P1 |

### 4.3 Patterns

| Pattern | Spec | Priority |
|---|---|---|
| Shot-reverse-shot dialogue | Alternate `OTS`/`MCU` A ↔ B on one side of the 180° line; reaction shots cut in on the listener | P0 |
| Reaction-shot comedy timing | Line → 0.3–0.6 s beat → `CU` reaction (often `CRASHZOOM`) → SFX sting | P0 |
| Jump cuts | Same framing, alternating `PUNCH` 1.0/1.2 to hide cuts in vlog narration | P0 |
| Montage | 4–10 `INS`/`MS` shots on beat, e.g. preparing for an exam, Eid shopping | P1 |
| Split screen (vertical stack) | Top/bottom halves; two phone callers, "me vs my mom", before/after | P0 |
| Split screen (side by side) | Narrow columns; works only for `CU`s in 9:16 | P2 |
| Picture-in-picture | A small circle or rounded rect with a narrator's face or a reactor over the main scene | P1 |
| Before/after | Split or wipe; "5 years ago vs now" | P1 |
| Countdown / top-N | Big number card → example shot → next; a progress bar | P1 |
| Expectation vs reality | Split with labels, or cut with "Expectation" / "Reality" title | P0 |
| "Me vs ..." / "When you ..." | Caption top + `POV_FP` or `SINGLE` reaction | P0 |
| "POV: ..." | Caption top, `POV_FP`, other characters look into lens | P0 |
| "Nobody: / Me:" | Empty frame card then a character doing something absurd | P1 |
| Record scratch freeze | `FREEZE` + narrator "You're probably wondering..." | P1 |
| Running gag callback | Same shot tuple reused deliberately (the one allowed repeat) | P1 |
| Cutaway gag | Smash to a 1–2 s imagined scene, then back | P1 |
| Dramatic zoom triad | Three quick `PUNCH`es on three faces | P1 |
| Loop ending | Last frame matches first frame | P1 |

---

## 5. Screens and UIs as story devices

Every screen kit should be **generic and unbranded** (a green chat app, not WhatsApp; "Taka Pay", not bKash), built
from reusable atoms so any content can be composed in it. Each screen has four **presentations**:

1. `FULL`: the screen fills the 9:16 frame (a phone UI fits 9:16 natively).
2. `INSCENE`: the device sits in the set (on a table, a wall, in a hand), and its texture is the live UI.
3. `OTS_SCREEN`: over the character's shoulder onto the screen.
4. `PIP`: a small floating card over the scene.

The camera can push from `INSCENE` into `FULL` (a "screen dive") and back out.

### 5.1 Shared UI atoms (build once, used by all screens)

Status bar (time, signal, battery, network), app bar (back, title, avatar, actions), avatar (image or initials,
online dot), text bubble (in/out, tail, time, ticks: sent/delivered/read), media bubble (photo, voice note waveform,
sticker, file), typing dots, input bar plus keyboard (keys animate; text types character by character in **Bangla
and English**), list row, card, button, toggle, badge/counter, toast/notification banner, modal/dialog, progress
bar/spinner, tab bar, icons set, emoji/reaction picker, number ticker (likes, money, views), cursor/finger tap ripple,
scroll physics, timestamp, cracked-screen overlay, low-battery and no-signal states.

**Text rendering is the critical dependency:** Bangla conjuncts (juktakkhor) must shape correctly in every bubble,
title and ticker.

### 5.2 Screen kits

| Screen | Parts (on top of the shared atoms) | Story use | Priority |
|---|---|---|---|
| **Chat app** (1:1 and group) | Chat list, conversation, group with sender names and colours, reply-quote, forwarded tag, deleted-message tombstone ("This message was deleted"), "online"/"last seen", voice note, call buttons, blocked state, pinned message, seen-by list | Chat stories, breakups, family groups, scams, cheating reveals | P0 |
| **Incoming / outgoing call** | Full-screen caller with avatar and name, accept/decline swipe, ringing pulse, in-call timer, mute/speaker, missed-call log with counter | "Ammu calling" (Mom calling) ×27, a boss calling, a ghost calling at 3 a.m. | P0 |
| **Video call** | Big remote tile + small self tile, grid for groups, name labels, mute icons, "poor connection" freeze, pixelation, end-call | Overseas family, online class, interview | P0 |
| **Notification storm** | Lock screen with stacked banners, counts ("99+"), vibrate shake, wallpaper | Exam result day, viral post, debt collectors | P0 |
| **Social feed** | Post card (avatar, name, time, text, image, like/comment/share counters), reels-style vertical item, story ring, a "sponsored" tag | Going viral, fake news, a show-off cousin | P0 |
| **Comment section** | Comment rows with avatar, name, text, like count, reply thread, "Top fan" badge, reactions bar, comment typing | Public shaming, trolls, the punchline comment | P0 |
| **Mobile payment (generic)** | Balance (hidden/revealed tap), send money, cash out, recharge, PIN dots (never a real PIN), success tick with amount, "insufficient balance", transaction history, received-money SMS | Salary day, a scam, paying dowry jokes, a debt | P0 |
| **SMS / old phone** | Feature-phone frame, monochrome pixel font, T9 typing, "1 New Message", envelope icon, snake-game easter egg | 2000s nostalgia, village parents, a nostalgic story | P1 |
| **News broadcast** | Anchor desk set, channel bug (corner logo), lower third (name/title), "BREAKING NEWS" band, scrolling ticker, live dot, clock, split-screen reporter box, map inset | News parody, a village event "on TV", disasters | P0 |
| **TV show** | Talk-show set, studio audience, game-show board, cooking show counter, soap-opera "dramatic zoom" style, remote-control channel flip with static between | A family fights over the remote, "serial" (TV soap) parody | P1 |
| **CRT TV / old TV** | Curved glass, scanlines, colour bars, snow static, antenna adjust, channel number OSD, Bangladesh-TV-era test card style | Nostalgia, horror (ghost in static) | P1 |
| **Radio dial** | Analogue dial with needle sweep, frequency text, static between stations, speaker grille | 1971 war stories, cricket commentary, nostalgia | P2 |
| **Computer desktop** | Wallpaper, icons, taskbar, windows (move, minimise), file explorer, folder named "Do not open", recycle bin, error dialogs, blue-screen crash, loading cursor | Office comedy, a hacker, a student's thesis lost | P1 |
| **Web browser** | Tab strip, address bar (generic domains), page body from card/list atoms, loading bar, 404 page, captcha-like gag (drawn, not interactive) | Searching, buying online, job applications | P1 |
| **Search results** | Search box with autocomplete suggestions (comedy goldmine), result list, "Did you mean", image grid | "How to impress shoshur (father-in-law)" | P0 |
| **Code / hacking** | Dark editor, syntax colours, terminal with scrolling green text, progress "ACCESS GRANTED/DENIED", matrix rain, map with pings | Hacker parody, a programmer's life, sci-fi | P1 |
| **Maps / GPS** | Map tiles (stylised), blue dot, route line, ETA card, "Recalculating", pin drop, ride-hailing car icon moving | Getting lost, a rickshaw/ride-share story, a chase | P1 |
| **Ride-share / delivery app** | Driver card, car moving on map, "Driver is arriving", rating stars, food order status | Delivery-man comedy, late rides | P1 |
| **Exam result website** | Board-site-like header, roll/registration inputs, "Loading...", result table (GPA, subjects), "FAILED"/"GPA 5" big state, server-busy error | SSC/HSC result day, a family reaction | P0 |
| **Admission / job portal / form** | Form fields, submit, "Application received", rejection email | Job hunt struggle stories | P1 |
| **Calendar and clock** | Month grid with a circled date, tearing-off daily calendar, wall clock with spinning hands (time-lapse), alarm ring screen with snooze, countdown timer, stopwatch | Deadlines, wedding countdown, waking late, Ramadan sehri alarm | P0 |
| **CCTV grid** | 2×2 or 3×3 tiles, cam labels, timestamps, one tile goes static, a red motion box | Theft, ghosts, office prank, a dorm | P1 |
| **Dating / matrimony app** | Profile card (photo, age, job, "Biodata" fields), swipe left/right, "It's a match!", chat | Matchmaking comedy, ghotok (matchmaker) going digital | P1 |
| **Email** | Inbox list (bold unread), opened email with sender/subject/body, attachment chip, "Offer letter"/"Rejection" | Job offers, visa results, scams | P1 |
| **Dashboard / stats** | Big number tiles, line/bar charts that animate, crypto/stock-style red/green ticker (story prop only), follower counter | A YouTuber's views, a startup, a shop's sales | P1 |
| **Game HUD** | Health/mana bars, minimap, score, combo text, "LEVEL UP", quest prompt, inventory grid, "GAME OVER" / "YOU DIED", dialogue box with portrait | Game parody, "if life was a game", kids | P1 |
| **Smartwatch** | Round/square face, heart rate spike, steps, notification glance | Heart rate when crush texts | P2 |
| **Camera app / gallery** | Shutter, flip camera, filters (beauty filter gag), photo grid, "Deleted photos" | Selfies, evidence, a beauty-filter reveal | P1 |
| **Live stream** | "LIVE" badge, viewer count, floating hearts, scrolling chat, gift animations | A village kid goes live, an influencer parody | P1 |
| **Music player** | Album art, progress bar, lyrics lines | Sad song moments, kids' songs | P2 |
| **ATM / bank screen** | Generic ATM frame, menu, "Insufficient funds", cash slot | Salary jokes, a robbery | P2 |
| **Signboard / LED / billboard** | Shop sign, scrolling LED text, election poster, cinema banner | Place-setting, jokes | P1 |
| **Paper "screens"** | Newspaper front page with headline, letter/chithi, telegram, exam paper, report card, wedding card | Pre-digital eras, history, nostalgia | P0 |

---

## 6. Whole-video formats

Each format is a **template**: an ordered list of beat slots, each with a preferred POV, shot pool, transition pool and
text style. The LLM director fills the slots; the format sets the rhythm.

| Format | Beat structure | Signature camera/screen | Priority |
|---|---|---|---|
| **Skit** | Hook → setup → escalation ×2 → punchline → button | Shot-reverse-shot, `CRASHZOOM` reactions, `SMASH` | P0 |
| **Story narration** | Hook line → world (`EWS`) → character → conflict → twist → moral | Narrator V.O., `CREEP` on every shot, `DISSOLVE`/`PAGE`, optional narrator PiP | P0 |
| **Chat story** | Hook message → conversation scrolls → twist message → reaction shot | `FULL` chat screen; message pops synced to SFX; can cut to `CU` faces between bubbles. A long-running format, with vendor coverage at Kapwing (https://kapwing.com/resources/how-to-make-a-fake-texting-story-video) and Know Your Meme (https://knowyourmeme.com/memes/sites/textingstory) | P0 |
| **POV meme** | "POV: ..." caption → 2–4 FP shots → reaction | `POV_FP`, lens-look acting | P0 |
| **Horror story time** | Calm establishing → rule/warning → creeping → scare → aftermath | `POV_FOUND`, `CCTV`, `DUTCH`, `VERTIGO`, slow `PUSH`, `GLITCH` | P0 |
| **Kids' song / rhyme** | Verse/chorus loops, colour cards | `BEATBOUNCE`, `IRIS`, `MASK` wipes, centred framing, big on-screen lyrics | P0 |
| **Motivational quote** | Struggle montage → quote typed out → triumphant `CRANE`/`SLOMO` | Big centred text, `CREEP`, sunrise | P1 |
| **Explainer** | Question → 3 steps with diagrams → summary | Whiteboard/notebook, arrows, `INS`, number cards | P1 |
| **Listicle / top-N** | Title → N…1 cards each with an example shot → CTA | Number cards, progress bar, `WHIPT` | P1 |
| **History in 60 seconds** | Date card → map → key figures → event → legacy | `POV_MEMORY`, map screen, `PAGE`, newspaper inserts, `CREEP` | P1 |
| **Documentary** | Narrator → establishing → "interview" talking heads → archival inserts | Interview framing (off-centre, looking off-lens), lower thirds, `CREEP` | P1 |
| **News parody** | Anchor → "breaking" → field reporter → vox pop → back to anchor | News screen kit, lower thirds, ticker, split screen | P1 |
| **Interview / street vox pop** | Question card → several people answer → funniest last | Handheld `MCU`, microphone prop in frame, jump cuts | P1 |
| **Vlog** | Greeting to lens → activity montage → reflection → sign-off | `POV_VLOG`, jump cuts, `FAST` time-lapse | P1 |
| **Quiz / riddle** | Question → countdown timer → reveal | Timer screen, options A–D cards, `FREEZE` | P1 |
| **Expectation vs reality** | Two parallel halves | Split screen, labels | P1 |
| **Day-in-the-life** | Clock time cards → routine montage | Calendar/clock kit, `FAST` | P1 |
| **Mockumentary confessional** | Action → cut to character confessing to lens → action | `POV_VLOG` inserted into third person | P2 |
| **Reaction / duet-style** | Source video in top half, reactor in bottom | Vertical split, PiP | P2 |
| **Game-life parody** | HUD over real life | Game HUD screen kit as overlay | P2 |
| **Silent comedy** | No dialogue, music and SFX | Static `WS`, `FAST`, `IRIS`, title cards | P2 |

---

## 7. Camera and screen kit spec for the LLM director

### 7.1 Shot schema (enums the LLM picks from)

```
shot = {
  pov:        THIRD | FP | PHONE | VLOG | FOLLOW | GOD | CCTV | FOUND | DASH | DRONE | GOPRO |
              WEBCAM | ANIMAL | BINO | KEYHOLE | SCOPE | VIEWFINDER | MEMORY | DREAM | THRU | VISION | OBJECT   (22)
  size:       EWS | WS | FS | MWS | MS | MCU | CU | ECU | INS | MACRO                                         (10)
  angle:      EYE | LOW | HIGH | TOP | WORM | DUTCH | SIDE | BACK34 | AERIAL                                  (9)
  framing:    SINGLE | TWO | THREE | GROUP | OTS | DIRTY | FGFRAME | MIRROR | DEPTH | EMPTY | HANDS | SILH   (12)
  subject:    characterId | propId | screenId | placeId
  placement:  LEFT3 | CENTER | RIGHT3                                                                        (3)
  lens:       WIDE | NORMAL | TELE | FISHEYE                                                                 (4)
  move:       STATIC | PUSH | PULL | PAN | TILT | TRUCK | PED | CRANE | ORBIT | FOLLOW | LEAD | HANDHELD |
              WHIP | CRASHZOOM | CREEP | ZOOMOUT | RACK | VERTIGO | ROLL | PUNCH                            (20)
  moveDir:    L | R | UP | DOWN | IN | OUT    (where relevant)
  intensity:  1 | 2 | 3
  time:       NORMAL | SLOMO | RAMP | FAST | FREEZE_END | REWIND                                            (6)
  shake:      NONE | WALK | HANDHELD | VEHICLE | PANIC | IMPACT                                              (6)
  overlay:    [] or list of: vignette, grain, scanlines, timecode, rec, battery, camLabel, hud, letterbox,
              rain-on-lens, crack                                                                           (~12)
  screen:     null | { kit, presentation: FULL | INSCENE | OTS_SCREEN | PIP, script: [ui events] }
  textLayer:  null | { style: SUBTITLE | TITLE | MEME_TOP | LOWER_THIRD | LABEL | NUMBER, text }
  transitionIn: CUT | MATCH | SMASH | JCUT | LCUT | JUMP | DISSOLVE | FADE | WHIPT | ZOOMT | WIPE | IRIS |
                GLITCH | PAGE | FLASH | OBJWIPE | SPIN | INK | MASK | SCRATCH                               (20)
  duration:   seconds (from the timed script)
}
reel = { format, styleId, shots[], loopEnd: bool }
```

A **screen script** is a list of timed UI events: `typing(who, text)`, `send(who, text)`, `receive`, `read`, `delete`,
`notify(n)`, `call(from)`, `scroll(to)`, `tap(target)`, `counter(from, to)`, `state(error|success|loading)`. The
engine animates them, which lets the LLM author a chat story as data instead of pictures.

### 7.2 Defaults so the LLM writes little

The LLM may specify only `size` and `subject`; the engine fills the rest from **format presets** and **beat roles**
(`hook`, `establish`, `dialogue`, `reaction`, `reveal`, `climax`, `button`). Example: role `reaction` →
`CU`, `EYE`, `SINGLE`, `CRASHZOOM` or `PUNCH`, `CUT`; role `reveal` → `PULL` or `PAN` or `VERTIGO`.

### 7.3 Validity constraints (prune nonsense)

- `OTS` requires `TWO` subjects and `MS`–`CU`; `GROUP` needs `WS`–`MS`; `INS`/`MACRO` takes no `OTS`/`GROUP`.
- `CRANE`/`AERIAL`/`ORBIT` need `WS`+ or a hero `FS`; `ECU` allows only `STATIC`, `PUSH`, `CREEP`, `RACK`, `VERTIGO`.
- POV modes fix some axes: `CCTV` → `HIGH`/`TOP`, `STATIC` or `PAN`, overlay timecode+camLabel; `FP` → `EYE`, framing
  `SINGLE`/`GROUP`/`HANDS`, shake `WALK`; `VLOG` → `MCU`/`MS`, lens `WIDE`.
- `DUTCH` max once per reel outside horror; `VERTIGO`, `SLOMO` max once per reel.

### 7.4 Non-repetition rules

1. **Within a reel:** consecutive shots must differ by at least 2 size steps, or by a 30°+ angle change, or by subject
   (the 30° rule), unless the transition is `JUMP`.
2. **Move budget:** no move used more than twice in a 30 s reel, except `STATIC`, `CUT` and `CREEP`.
3. **Shot fingerprint:** hash `(pov, size, angle, framing, move, lens, placement)`; no fingerprint repeats in a reel
   (except a deliberate callback); the page keeps a rolling history of its last ~20 reels and down-weights fingerprints
   used recently.
4. **Opening rotation:** the hook shot's `(pov, size, move)` triple should not repeat across a page's last 10 reels.
5. **Format rotation:** pick a format different from the previous 2 reels on the page when the story allows.
6. **Seeded jitter:** each shot gets small random offsets (±5% framing, ±3° yaw, ease curve choice, move speed), so
   even identical tuples render differently.

### 7.5 How many distinct shots?

Third-person shots alone: 10 sizes × 9 angles × 12 framings × 3 placements × 4 lenses × 20 moves × 6 time modes ≈
**1.56 million** raw tuples. The validity rules remove roughly 70–80% (sizes that clash with framings, moves that
don't suit sizes, lens/angle clashes), leaving **~300,000–450,000** valid third-person shots. Each of the 21 other POV
modes locks 2–4 axes and keeps about 200–2,000 combinations, adding **~15,000**. The 33 screen kits × 4 presentations
× ~10 UI states add about **1,300** screen shot types, each with unlimited content. Together that is **~0.3–0.5 million**
valid shots, before seeded jitter, characters, places and art styles multiply it further (× 4 styles ≈ 1.5–2 million).

What a viewer actually perceives as different is far smaller: roughly 5 size groups × 5 angle feels × 6 framings ×
8 move feels ≈ **1,200 felt variants**, plus ~22 POV looks and ~33 screens. That is still plenty: a 10-shot reel drawn
without repeats from 1,200 variants has about 10^30 orderings. **Freshness comes from rotation rules (7.4), not from
the raw count.**

### 7.6 Build-order recommendation

| Step | Adds | Why first |
|---|---|---|
| 1 | Split size/angle/framing into separate axes; add `FS`, `MCU`, `ECU`, `OTS`, `GROUP`, `TOP`, `DUTCH`; safe-zone layout | Biggest variety gain, near-zero asset cost |
| 2 | Moves `PUSH`/`PULL`/`PAN`/`TILT`/`CRASHZOOM`/`SHAKE`/`CREEP`/`PUNCH`, `SLOMO`, `FREEZE`; transitions `SMASH`/`WHIPT`/`FLASH`/`FADE` + J/L audio offsets | Skits and memes live on these |
| 3 | POV overlays: `FP` (hands rig), `VLOG`, `CCTV`, `FOUND`, `MEMORY`, `WEBCAM` | Unlocks POV memes, horror, flashbacks |
| 4 | Shared UI atoms + chat, call, notification, payment, comments, feed, search, exam result, calendar/clock, news, paper screens | P0 screens; unlock chat stories |
| 5 | Format templates (skit, narration, chat story, POV meme, horror, kids' song) with beat-role presets | Gives the LLM a rhythm |
| 6 | Non-repetition fingerprints and page history | Makes every reel feel fresh |
| 7 | P1/P2 POVs, screens and formats | Long tail |

---

## Sources

- ShotBench: Expert-Level Cinematic Understanding in Vision-Language Models — https://arxiv.org/abs/2506.21356
- CameraBench: Towards Understanding Camera Motions in Any Video — https://arxiv.org/abs/2504.15376 and https://linzhiqiu.github.io/papers/camerabench
- CameraBench-Pro: Building a Precise Video Language with Human-AI Oversight — https://arxiv.org/pdf/2604.21718
- CineTechBench — https://arxiv.org/abs/2505.15145
- Bowen and Thompson, *Grammar of the Shot*, Focal Press (shot sizes, 180° and 30° rules, headroom, look room)
- Cutting et al., attention and shot length — https://pmc.ncbi.nlm.nih.gov/articles/PMC3485803, https://news.cornell.edu/node/271563, https://flowingdata.com/2014/09/22/evolution-of-movies/
- Safe zones — https://www.remotion.dev/elements/overlays/social-safe-zones/, https://reap.video/blog/short-form-video-safe-zones, https://www.ignitesocialmedia.com/content-creation/what-are-the-safe-zones-for-tiktoks-and-instagram-reels/
- Hooks — https://www.capcut.com/create/short-form-video-hooks-first-3-second-patterns (vendor guidance, unverified stats)
- Chat-story format — https://kapwing.com/resources/how-to-make-a-fake-texting-story-video, https://knowyourmeme.com/memes/sites/textingstory, https://techcrunch.com/2025/05/07/the-web-series-is-back-only-this-time-theyre-tiktoks
