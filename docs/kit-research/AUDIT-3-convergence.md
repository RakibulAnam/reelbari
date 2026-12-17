# AUDIT 3: convergence test, round 3

Research only: no code was changed. This audit tests **MASTER.md version 3** (with file 12 consulted directly for
voices, singing, foley and cloth) with 30 new reels: 15 Bangla (K01–K15) and 15 world (W01–W15). None reuses a premise
from AUDIT-1 (S01–S25, R1–R25) or AUDIT-2 (B01–B25, N1–N25). Where an old setting comes back (a mela, the Sundarbans,
a jazz club), the premise, format and key beat are new.

**The question:** has the map **converged**? Are architectural gaps still turning up, or only content and decisions?

## 0. Method

**Item scores** (as rounds 1–2): **E** exact: MASTER v3 or a file it cites (01–12) names the item, at any priority.
**V** variant: a parameter, state, recolour, pool or combination of named items. **S** substitute: nothing named, but a
stand-in reads fine on a phone once. **M** MISSING: nothing covers it and a stand-in reads wrong, **or a rule leaves
the beat undecided**.

**Strictness** (round 2's, plus two):

1. An ability counts only within its stated limits (T8 budgets, A17's ±30° in `set` frame, ≤ 4 curves and ≤ 2 events
   per shot, travel ≤ 4 s, one `in_shot` era change). Beyond them the item is M.
2. An item named only at P2 scores E; readiness says when its art exists.
3. **New:** a beat that needs two **shots** to relate (a replay, two endings from one state, a camera moving across
   a cut) is M unless a field links them. Copying staging by hand does not stop seeds, re-rolls or persistent states
   from making the copies differ.
4. **New:** a missing policy is M, classified (C): the kit can draw it, but nobody has decided whether it may.

**Beat outcome** (MASTER §5.1): **At P0** (works with P0 items alone, as a scope), **By Ph N** (first build phase in
MASTER §6), **Never** (no phase plans the missing piece), **Refused** (policy refuses it). **Partly** marks a beat that
only works through a fallback the viewer notices; I give the phase after which it would work once the named gap is
closed.

**Gap classes:** **(A) architectural**: a new contract field, enum shape, ability or system. **(B) content**: a new
part, pack, recipe, state value or event kind that fits an existing field's shape. **(C) decision or policy.** Severity
for (A): **serious** = a new system, a renderer rewrite or a change to the scene root; **minor** = an optional,
additive field that is cheap if reserved in the Phase-0 schema.

Shot codes follow 06. Every requested format and setting appears once (the reel titles name them). Five extra world
reels (W11–W15) stress sign language, rotating gravity, a century in one shot, a modern non-Western culture and a
livestream with style layers.

---

## 1. Bangla reels (K01–K15)

### K01 · "Chhad-er cypher" · rap battle on an Old Dhaka roof (50 s · music video · Flat · comic × 1)

1 EWS dusk roofs, pigeons, a speaker box; 20 lads in a circle. 2 the MC hypes; a trap beat drops. 3 MCU rapper A
(Lalbagh, cap) spits 8 bars; key words pop beside him. 4 the circle goes "OOOH". 5 rapper B (Mirpur girl) flips his
line. 6 the crowd jumps on the drop; bass shake. 7 CU A's last bar: one bar of silence for the punchline. 8 the
circle erupts; mic handed over; handshake.

**Items (18).** E (11): Old Dhaka roof (`old_dhaka` P1), pigeons, dusk light, standing crowd in a circle (A1),
crowd ripple, hip-hop/trap mood (§2.7), song form with drop and silence markers, youth costumes and cap, `SHAKE`,
`CRASHZOOM`, captions. V (4): rap gestures (point, chop hand), crowd `jump` on the drop (cheer variant), mic handover
(grip socket swap), a few kinetic words (`writes` + text effects). M (3): rapped delivery locked to the beat grid
**(A)**; the whole lyric as kinetic type over 8 bars **(A)**; what a battle may insult **(C)**.

**Abilities:** A1, A5, A18 song form, Sys 9, Sys 11. **Key beat** (the last bar into silence, the roof erupts):
**Partly by Ph 5.** The picture works; TTS "rap" is plain speech stretched onto a grid. It works only with a
beat-locked speech field and a listener test (§3 A-7).

### K02 · "Shonket 7" · trawler in a storm, Bay of Bengal (55 s · drama · Toon World · tense × 2)

1 EWS dawn, trawlers leave; a signal flag ashore. 2 six crew haul a net; ilish spill on deck. 3 the sky turns; the
radio says "signal seven". 4 `frame: set` in the wheelhouse: the horizon tilts in the window. 5 `frame: world`: a 25°
roll; baskets slide. 6 the youngest slides toward the rail; the skipper grabs his collar (`drag`). 7 both brace on
the mast as water sheets over. 8 morning: the trawler limps in; wives at the ghat; the catch counted.

**Items (22).** E (16): sea place (P1), storm wave strip, cyclone weather, signal-flag set (v3 P1), fishing trawler
(05, P1), fisherman role, net, hilsa, radio with `device` chain, `setMotion` roll, rock and both frames (A17), `loose:
slide`, `actors: brace`, grapple `drag`, ghat with waiting women, dawn light. V (4): net haul (tug bind on the net),
wheelhouse (`launch_cabin` variant), catch count (fill/count), deck spray on the wave event. S (1): water over the deck
as spray sheets, not a water region; this is correct, because A17 keeps water world-level. M (1): whether rule 38's
`grave` lock covers a survival story where nobody is hurt **(C)**.

**Abilities:** A17 × A8 (a grapple on a rolling set: not in §1.8's benchmark list; add the cell), A6, A1, Sys 11.
**Key beat** (the 25° roll and the collar grab): **By Ph 7** (Ph 3 in Flat, where 2D grapples and 2D set motion
exist).

### K03 · "Nirob station" · Dhaka metro, silent (45 s · silent comedy · Flat · warm × 0)

1 WS an elevated station at dawn; the train glides in. 2 MS inside: standing commuters; she reads, he dozes. 3 window:
the city at height scrolls past. 4 her book slips; both reach; a glance. 5 in the dark window their reflections smile
while they do not. 6 the door chime; she gets off; the doors close between them. 7 CU she presses a note to the glass:
"কাল, ৮:১০". 8 next day, the same carriage: both are there; freeze.

**Items (17).** E (12): metro rail place (02, P2), metro coach (05, P1), crowd standing on a carrier surface (A1
`on()`, P1), subtle `rock` (A17), window travelling set (A10), 2D reflection with different content (P0), `writes` on
paper, Bangla digits, door chime SFX, lo-fi bed, silent-comedy format (P2), Dhaka commuter pool. V (4): doors as a
piece state, generic station sign, falling book (prop path), next-day repeat shot. M (1): real station names and the
MRT mark on signs **(C)**.

**Abilities:** A1 × A10 × A17 (the §1.8 carrier triple, exercised), A5, A12. **Key beat** (the note on the glass as
the doors close): **By Ph 7.**

### K04 · "Ek take" · zamindar bari ghost, one continuous shot (55 s · horror story time · Flat · tense × 2)

One take with no visible cut. 1 a vlogger at the rusted rajbari gate at night, torch, REC dot. 2 into the courtyard: a
dry fountain, an owl. 3 up the stairs into the baithak-khana: dusty chandelier, a portrait whose eyes follow.
4 a long corridor with a tall mirror: his reflection walks one step behind him. 5 he turns: nothing; turns back: the
reflection stands still, smiling. 6 he runs; the camera drops and lies on its side; a pair of alta-red feet walk past
the lens. Cut to black: the first and only cut.

**Items (16).** E (12): haunted rajbari (P0 haunted house), baithak-khana (P1), `POV_FOUND` with the camera drop, torch
cone, owl, chandelier, portrait with eyes, reflection with different content (A12 2D, P0), horror limits (P0), night
grade, fog, footsteps. V (3): stair climb (nav), alta-red feet (ghost costume parts), corridor (place variant). M (1):
a continuous take across four rooms **(A)**. One shot holds one set, ≤ 4 curves, ≤ 2 events and ≤ 4 s of travel, so
the oner must be stitched from shots, and nothing carries the camera's position and speed across the seam.

**Abilities:** A12, A16b, A9, A2. **Key beat** (the reflection stops): **At P0, yes**, first phase **Ph 2**. The
premise ("no cut") is **Partly** until A-2.

### K05 · "Trap camera 14" · Sundarbans, the object's POV (50 s · documentary-style · Flat · tense × 1)

The whole reel is a forest camera trap's frames. 1 IR burst "CAM 14 · 02:13": deer. 2 day: three mouwals pass,
masks on the backs of their heads; one waves. 3 night: a boar. 4 day: they return with honey pots and a smoke torch.
5 night, three frames: the tiger's face fills the frame, sniffs the lens; breath fogs it. 6 a forest guard scrolls the
frames. 7 the frame he stops on: the tiger turned away at a mask. 8 sourced fact card, AI label.

**Items (17).** E (12): mangrove creek (`sundarbans` P1), mouwal costume with back mask, smoke torch, honey pot,
deer, boar (P2 under rule 19), tiger, pugmark decals, CCTV-style POV with timestamp, glass fog (P1), sourced fact
card, night-vision grade. V (4): camera-trap chrome (CCTV variant), forest guard (uniform role), still-burst cadence
(`frameRateDrop`), the guard's screen playing earlier shots (A3 feed). M (1): a creature touching the camera (the
sniff nudges and tilts the frame) **(A)**, since the camera is not a body the contact bus can reach.

**Abilities:** A3, A12, A8 creatures, tone caps. **Key beat** (the tiger turns away at the mask; tense × 1, nobody
hurt): **By Ph 7.** The tone mix (a real predator, a real livelihood, no attack) is legal under the two axes; a v2
`solemn` lock would have killed it.

### K06 · "Ke jitbe?" · school sports day, choose your ending (50 s · skit · Flat · comic × 1 → warm)

1 EWS the school field: chalk lanes, bunting, the headmaster on a megaphone. 2 parents seated on benches; Nani holds a
tiffin. 3 the sack race starts: five kids hop. 4 Rafi, the favourite, leads; Mitu falls and is muddy. 5 freeze one
metre before the line: "Ending A or B?" 6 Ending A: Rafi wins; medal; his mother cheers. 7 a rewind wipe back to the
freeze. 8 Ending B: Rafi stops, pulls Mitu up, and they hop over together, last; the parents rise and clap; the
megaphone squeals.

**Items (18).** E (12): school ground with the sports-day modifier (P0), chalk lanes (11, P1), megaphone `device`
voice (P1), seated crowd on benches with `rise` (P0), `minor` flags, bunting, `FREEZE`, `REWIND`, A/B cards, `muddy`
persistent state, fall action, medal. V (4): sack-race hop (jump locomotion + sack as a worn cloth prop), help-up
(pull bind), `seated_cheer`, the sack. M (2): branch from the freeze with persistent states reset **(A)** (workaround:
the director clears `muddy` by hand); a "comment A or B" card is engagement bait under Meta's demotion rules
**(C)** [verify].

**Abilities:** A1, A8 binds, A16c, A7. **Key beat** (ending B, both last, parents stand): **At P0, yes**; first phase
**Ph 3**.

### K07 · "Bidai" · split timeline, two farewells (55 s · drama · Flat · warm → grave × 0)

1 `split_v`: left 1996 (faded grain), the mother as a bride in a courtyard; right 2026, her daughter in a lit hall.
2 both blessed, framed to match. 3 both led out: a garlanded microbus; a flower car. 4 both turn back at the same
instant. 5 left, the grandmother cries into her anchal; right, the mother cries the same way. 6 the divider dissolves:
the mother stands where her mother stood. 7 a hummed bidai phrase (12 §2.5). 8 the car leaves through petals.

**Items (16).** E (13): panels `split_v` with merge (A3, P1), courtyard, wedding hall, bride's benarasi, elders,
tears and crying, decorated car, one actor at two ages (age curve), nostalgia grade, petal shower (P1), the
`wedding`/`nonverbal` phrase packs (12 §2.5, if D1 is (b)), `now` era. V (2): garlanded microbus (vehicle + dressing),
matched framing. M (1): **an era per panel** **(A)**: `eras.track` maps shots, not panels, so the left half cannot
take the 1996 filter and grade while the right takes 2026.

**Abilities:** A3, A7 age, §1.7.1 eras. **Key beat** (the panels merge into one frame): **Partly** (alternating
match-cut shots read, but lose the side-by-side premise); **By Ph 7** after A-4.

### K08 · "Haranor ghoshona" · lost child at a mela (50 s · drama · Flat · warm × 0 → tense × 0)

1 EWS a winter mela: nagordola wheel, stalls. 2 at child height: Tuni (6) holds her father's finger; a balloon seller.
3 the finger slips; the crowd closes in: legs, bags and sari hems at eye level. 4 Tuni at a clay-doll stall; she looks
round; her lip trembles. 5 a volunteer booth: a lost-and-found table, a microphone, a PA horn on a bamboo pole. 6 the PA:
"lal frock pora Tuni…"; across the mela heads turn in a wave. 7 her father pushes through and lifts her (`hug_lift`).
8 she gives the volunteer her balloon.

**Items (15).** E (11): mela (02, P1), nagordola, stalls, balloons, dense standing crowd, crowd ripple (heads turn),
PA chain (V2, P1), loudspeaker pole, `carry_person` `hug_lift` (adults may carry minors), `minor`, `WORM`/low angle.
V (3): crowd at near range from child height (cards cropped at the waist), volunteer booth, volunteer role. S (1):
foreground legs as framers.

**Abilities:** A1, A8, Sys 11. **Key beat** (the name on the PA, heads turn, the father pushes through): **By Ph 7.**
No gap.

### K09 · "Jadu-r rohosso" · street magician, the reveal (50 s · skit · Flat · comic × 0)

1 a Gulistan footpath: a magician on a cloth with three cups; onlookers. 2 a boy volunteers. 3 INS the shuffle. 4 lift:
empty; lift left: a lemon. 5 a coin from behind the boy's ear. 6 `FREEZE`: "slow-motion replay". 7 the same moment from
overhead, `SLOMO`: the coin in his palm, shown by a translucent hand. 8 lens look, finger to lips, wink.

**Items (17).** E (10): footpath, standing crowd semicircle, `minor` volunteer, magician role (11, P1), `FREEZE`,
`SLOMO`, `TOP`, lens look, gasp walla, applause. V (5): cups, ball and lemon (props with a `carry` socket), the palmed
coin (grip-socket swap hidden from one view), the translucent hand (A2 `visibleIn: replay` + opacity), shuffle paths
(props `along`), a Dhaka street-magician costume. S (1): the x-ray look (A11 x-ray is P2) by translucency. M (1): a
replay that reproduces shot 5 exactly with a new camera and speed **(A)**.

**Abilities:** A2 × A11, A13 grips, A16e paths. **Key beat** (the replay shows the palm): **By Ph 4**, with the
replay copied by hand until A-1.

### K10 · "Ami bhangi nai" · cricket ball through a window, unreliable narrator (45 s · skit · Flat · comic × 1)

1 CU Shanto (10) to the lens: "Ami bhangi nai." 2 his version: a crow drops a mango onto the window; the glass breaks.
3 Nani's stare: freeze, record scratch. 4 version two: the wind blows a flowerpot into it. 5 Nani's stare, harder.
6 `REWIND` with VHS lines to the truth: lane cricket, he hits a six, and the ball arcs through Mrs Haque's window.
7 one second from the ball's point of view as it flies at the glass. 8 Mrs Haque at the broken window, ball in hand.
Shanto: "…okay, ami bhangsi."

**Items (18).** E (14): lane, cricket kit (P0), tracked subject (A16e, P1), glass `fracture`, crow, mango,
flowerpot, `POV_VLOG` address, freeze + scratch, `REWIND` (P1), `minor`, aunty archetype, child narrator voice
(timbre age filter), wind. V (2): three versions of one break (rewritten stagings), Nani's stare. M (2): a camera
mounted on the tracked ball **(A)**; the three versions sharing one layout and seed **(A)** (workaround: copy by hand).

**Abilities:** A16e, A5, A7 fracture, Sys 11. **Key beat** (the rewind shows the six): **By Ph 4.**

### K11 · "Golden hour" · ambulance race (50 s · drama · Flat · tense × 0)

1 a HUD timer reads 18:00; inside the ambulance: a paramedic, an old man on a stretcher, his son. 2 `DASH`: the
Mohakhali jam, horns. 3 WS the siren: nothing moves. 4 a traffic sergeant signals; a rickshaw-wala pulls aside; one
by one the cars shift. 5 `AERIAL`: a gap opens like a zip; the ambulance streams through. 6 the emergency bay: the
stretcher runs in. 7 the timer stops at 03:12; the son on a bench; a doctor nods (implied: alive). 8 card: "Give way
to ambulances."

**Items (15).** E (12): ambulance (P1), ambulance interior (P2), stretcher, paramedic, doctor and nurse roles,
vehicle crowd `jam`/`creep`/`honk` (P1), `DASH`, `AERIAL`, hospital exterior with bay (P1), siren SFX and light bar,
police hand signals (P1), HUD timer curve (P1). V (2): siren Doppler (SFX parameter), PSA card. M (1): vehicle-crowd
state `give_way` (lanes part in a ripple) **(B)**.

**Abilities:** A1 vehicles, A11 HUD, A10. **Key beat** (the jam parts): **By Ph 5.**

### K12 · "Bujhe shuno" · local cable quiz show (55 s · skit · Flat · comic × 0 → warm)

1 studio: host desk, contestant podium, big screen with A–D, seated audience. 2 host: "Question 10." 3 Kalam, a
rickshaw puller, sweats; countdown. 4 lifeline: a video call to his daughter. 5 she answers from her hostel room.
6 the lights dim; moving spotlights sweep; drumroll. 7 the answer locks; green plus a tick; confetti. 8 Kalam on the
phone: "Ammu, you were right."

**Items (14).** E (11): video call with a live feed (A3), seated audience (P0), moving spotlights (P1), HUD timer
(P1), drumroll and sting, confetti, rickshaw-puller archetype, host (anchor role), hostel room, quiz format (06, P1),
tick and cross icons (rule 25). V (3): studio set (talk-show desk P1 + podium), the A–D board (UI atoms on a big
screen), the podium.

**Abilities:** A3, A11, A1. **Key beat** (lights dim, answer locks, reveal): **By Ph 5.** No gap; the format must
imitate no real broadcast show (rule 36).

### K13 · "Bitorko" · school debate (50 s · drama · Flat · warm × 0)

1 a school stage; banner with a fictional motion: "Mobile phone: friend or enemy"; two team tables, a moderator,
judges. 2 the confident opponent speaks fast; laughter. 3 the bell; Nadia, the shy one, rises; mic feedback squeals.
4 she freezes; her teammate whispers over her. 5 she starts slowly, quoting her grandmother; the hall goes still.
6 "Point of order!" overlaps her; the moderator's bell. 7 she finishes; one second of silence. 8 the hall stands;
judges raise score cards.

**Items (15).** E (10): school (P0), seated crowd and `rise` (P0), bell, mic feedback SFX, judge role, banner
lettering (own placard lettering P0), two overlapping voices (rule 34: ≤ 2 intelligible), whisper chain, hold/freeze,
score cards (placards). V (4): auditorium (classroom + stage variant), team tables, hushed seated crowd, point-of-order
gesture. M (1): which debate motions are allowed **(C)** (religion, party politics, 1971 disputes).

**Abilities:** A1, Sys 11 line mixer. **Key beat** (silence, then the hall stands): **At P0, yes**; first phase
**Ph 3**.

### K14 · "Bhoot prank" · hidden-camera prank (50 s · skit · Flat · `spooky_comic`)

1 chrome "HIDDEN CAM 2" in a hostel-room corner: two roommates rig a white-sheet ghost. 2 the target enters; the
lights flicker (rigged). 3 the sheet rises; he screams, then laughs: "I knew!" 4 all three high-five the hidden
camera: "It's a prank!" 5 on the hidden-camera view only: a real ghost (pale, long hair) stands behind them, waving.
6 CU one roommate checks the laptop feed; slow head turn. 7 the real ghost turns its head 180° and bows. 8 freeze,
title "Who pranked whom?"

**Items (15).** E (12): dorm room, CCTV-style POV with label, `visibleIn` per view (A2), horror limits (P0), ghost,
`spooky_comic` (P0), flicker, laptop feed (A3), slow head turn, title freeze, scream and laugh, high-five bind.
V (2): sheet ghost (cloth draped on an actor), hidden-camera chrome. M (1): a prank policy **(C)** (no fake
emergencies or police, no fear pranks on elders or minors, no public harassment, consent shown by the reveal).

**Abilities:** A2, A3, A16b, A14. **Key beat** (a ghost only on the hidden camera): **At P0, yes**; first phase
**Ph 3**.

### K15 · "Comment porchhi" · reading comments (50 s · vlog · Flat · comic × 1)

1 `POV_VLOG`: Shathi Aunty, a cooking YouTuber, by her ring light: "Today I read your comments." 2 a card pops: "Why
is there potato in your biryani?" She gasps. 3 cutaway: a court of potatoes on trial. 4 "Your bouma cooks better";
she turns to the bouma, frozen mid-bite. 5 "Aunty, switch off the ring light": she does; the frame dims. 6 a comment
card swells, flies out of the overlay and slaps her son on the sofa (`handoff` card → prop). 7 the last comment is
from "Your son"; he hides. 8 sign-off.

**Items (15).** E (12): vlog POV, comment kit (P0), ring light (P0), object face kit on potatoes, judge role,
`DREAM`/`MEMORY` cutaway bridge, light toggle, `handoff` (P1), comic slap (intensity 1), aunty, bouma and son
archetypes, YouTuber costume, living room. V (2): card as a stage prop after the handoff, potato characters. M (1):
generated fictional usernames and avatars that cannot match real accounts **(B)**.

**Abilities:** A3, A11 `handoff`, A14. **Key beat** (the card flies out and slaps): **By Ph 5**; at P0 only the card
on the overlay (Partly).

---

## 2. World reels (W01–W15)

### W01 · "The Catch" · Victorian circus, stop-motion look (55 s · drama · Toon World as clay · tense × 1 → warm)

Animated on twos, thumbprint clay, frame-to-frame jitter. 1 an 1880s big top, gas lamps, tiers of seated crowd. 2 the
ringmaster. 3 trapeze: flyer and catcher. 4 the release: his hands miss by an inch. 5 `SLOMO`: the crowd rises. 6 the
strongman runs across the sawdust and catches her. 7 she stands on his shoulders. 8 confetti on twos; title card.

**Items (19).** E (11): Victorian London pack (costume, grade, font; P2), seated tiers (P0 posture), `rise`, gas
lamps, gasp walla, `SLOMO`, `cradle_carry`, `shoulder_ride`, confetti, title font, rope swing (stunts, P2). V (4):
big-top interior (mela circus tent → interior), trapeze (swing + bar), reel-wide cadence on twos (`frameRateDrop` from
the CCTV primitive), ringmaster (magician's top hat + red coat). S (1): clay surface via Toon World material
roughness. M (3): grapple kind `catch` (a body caught out of a ballistic arc) **(B)**; a stop-motion look pack (clay
materials, per-frame jitter, set-wobble) **(B)**; whether a "look" is a fifth base style under the four-style CI rule,
and that it imitates no studio's house style (rule 36) **(C)**.

**Abilities:** A8 grapples, A1, A16a. **Key beat** (the strongman's catch): **By Ph 8.**

### W02 · "YOKOZUNA: Salt" · sumo parody trailer (45 s · trailer · Flat · comic × 1)

1 black: "In a world…" in a trailer voice; a deep horn on beat marker 1. 2 a title card slams: a tiny apprentice eats
stew at a stable. 3 a montage on beats: pushing a pole, a salt throw, the champion's stare. 4 card: "This spring…"
5 the charge in `SLOMO`; open-hand slaps. 6 the small one grips the giant's belt and lifts him over the straw edge.
7 the referee's fan points; cushions fly (comic). 8 title, and "Coming soon (never)".

**Items (15).** E (10): trailer format (P1; title cards on beat markers), trailer narrator with a timbre chain,
stings, `SLOMO`, `RAMP`, title cards, seated crowd on cushions, grapple `lift`/`carry` (comic register lets the small
lift the big), slap combat beats, song-form markers. V (3): modern Japan (feudal-Japan fonts + `now`), rikishi build
(extreme build + topknot), cushion barrage (petal-shower emitter). M (2): sumo kit (ring with straw bales, belt with
grip points, referee's robe and fan, salt-throw action) **(B)**; sumo's Shinto rites under rule 50 and a reviewer for a
living sport **(C)**.

**Abilities:** A8, A18 song form, A1. **Key beat** (the lift over the edge): **By Ph 8**, gated on the reviewer.

### W03 · "Endgame" · chess duel in a park (50 s · drama · Flat · tense × 1)

1 a park: a hustler at a stone chess table with a clock. 2 a girl (12) sits; stake: the loser buys tea. 3 `TOP` blitz;
clock slaps. 4 her POV: the board grows into a battlefield (`transform_set` + world scale). 5 living pieces charge.
6 her pawn reaches the last rank and becomes a queen. 7 back in the park: "Checkmate." 8 handshake; pigeons scatter.

**Items (15).** E (11): park, chessboard (11), `TOP`, `minor`, `transform_set` (P1), world scale (A20, P2), living
pieces (object face kit), morph (A7), pigeons, handshake, light burst. V (4): chess clock, hustler archetype, stone
table, pieces as an army (crowd of piece cards).

**Abilities:** A7, A20, A1, A13. **Key beat** (pawn to queen as the board becomes a battlefield): **By Ph 8.** No gap.
The no-money stake is deliberate (gambling).

### W04 · "Letter to a dark sky" · Northern Lights, kinetic typography (45 s · poem · Flat · warm × 0)

1 EWS a snowy cabin in northern Norway in the polar night; a faint aurora. 2 a woman steps out with tea; breath fog.
3 her voice reads an original poem; the words fly in one by one, sized by stress, stacking against the sky. 4 the
aurora brightens; the words ride its curtains, rippling. 5 a reindeer looks up; "and you said" falls like snow onto
its antlers. 6 the aurora pulses with her lines. 7 the last line's letters break into green particles that join the
aurora. 8 she goes in; the window glows.

**Items (15).** E (11): snow field and pine forest (P2), cabin, aurora sky (Viking pack), breath fog, polar-night
light, letters as particles (P0), text effects (P1), TTS word timings (V3), narrator, original poem, snow. V (3):
aurora brightness curve, reindeer (deer + antlers), words along the aurora path. M (1): a **kinetic type track**
**(A)**: 40–60 words, each with its own entrance, path and scale, keyed to word timings. As overlays and curves this
breaks ≤ 6 overlays, ≤ 4 curves per shot.

**Abilities:** A5, A7, A11, Sys 11. **Key beat** (the words ride the aurora and dissolve into it): **Partly**; **By
Ph 5** after A-5.

### W05 · "Helmet cam" · avalanche, the camera as a character (50 s · drama · Flat · tense × 2)

1 `GOPRO` on a skier's helmet; friends wave at the camera by name: "Say hi, Cam!" 2 he props it on a ski pole to film a
jump. 3 the camera sees the slab break above. 4 back on the helmet, a white wall gains (side travel). 5 the camera is
torn off and tumbles, lands half-buried, lens up. 6 white silence. 7 a rescue dog's nose fills the lens, licks it,
digs. 8 a gloved hand rises beside the camera.

**Items (19).** E (11): mountain and snow field (P2), skiers, `GOPRO`, the crack (`fracture` / A7 collapse), side
travel (A10), silence bed, dog, bark, snow particles, glove, rescuers. V (4): skis and poles, tumble (camera roll +
`IMPACT`), half-buried view (snow framer), dog lick (creature action on a target). S (1): the avalanche front as a
particle wall with A10 `chasers`. M (3): the camera **mounted** on an actor or prop, **detached**, and reachable by
the contact bus (the dog licks it) **(A)**; a `snow_slide` event and snow as a material for A6 regions (burial depth)
**(B)**; rule 38 forbids people under debris, so a buried-and-rescued survivor is undecided **(C)**.

**Abilities:** A10, A7, A6, A8 creatures. **Key beat** (the camera torn off, tumbling as the snow overtakes):
**Partly**; **By Ph 8** after A-3. The secondary beat (the hand rising) is **Refused** under rule 38 as written,
until C-1.

### W06 · "Last set" · jazz club, the fourth wall (50 s · drama · Toon World · warm × 0)

1 a 1940s club; a quartet under a spot. 2 a sax solo. 3 the MC: "One more." 4 she looks into the lens: "You, at the
back. Yes, scrolling." 5 she leans on the frame edge and pushes the caption box aside: "Let them hear." 6 the band
returns; push in. 7 she drags the next shot's wipe back to stay one more bar. 8 freeze on the last note.

**Items (14).** E (10): jazz club stage with curtain and spot (11 §1.16, P2), 1940s costumes, sax, upright bass,
piano and brushes, jazz swing mood, spotlight, lens address, `PUSH`, freeze, grade. V (2): sax fingering on song-form
markers, MC (speaking role, so no singing). M (2): **the frame as a stage**: frame edges as surfaces, the caption box
as a touchable stage item, a transition's progress keyed by an actor **(A)**; captions must stay legible when touched
(rule 25) **(C)**.

**Abilities:** A11 stage layer, A9, A18. **Key beat** (she pushes the caption aside): **Partly**; **By Ph 8** after
A-6.

### W07 · "The well of stars" · desert caravan (55 s · adventure · Flat · tense × 1)

1 noon dunes: twelve camels in a line. 2 the old guide and his apprentice. 3 a dust storm rises within the shot. 4 the
camels kneel; faces covered. 5 night, stars. 6 the guide traces constellations; lines draw between stars. 7 the boy
leads by the stars. 8 dawn at the well; camels drink.

**Items (15).** E (12): dunes, oasis, caravan, camels, Arabian Nights costume (P1), dust storm, weather curve (A7),
star sky, stage-layer overlay (P1), herd as a crowd (A1), camel kneel, dawn. V (3): camel-and-rider cards in a line,
constellation lines (diagram on the sky), face wraps (headwear state).

**Abilities:** A1, A7, A11. **Key beat** (the lines between the stars, then the walk): **By Ph 7.** No gap.

### W08 · "Ash" · the phoenix (50 s · kids' myth · Notebook Doodle · warm × 0)

1 EWS a nest of cinnamon twigs on a peak; an old phoenix with dull feathers. 2 storybook narrator. 3 it gives a
wordless call and ignites. 4 in one shot it burns down to a heap of ash. 5 stillness; the ash stirs. 6 a chick pokes
out and grows into a full phoenix in 3 s. 7 it flies over a valley; children look up. 8 a doodle title.

**Items (14).** E (11): phoenix (04, P2), mountain, storybook narrator, flame FX, material curve (P2), ash heap
(fill), grow (A7), flight (A10), children, doodle title, bird call. V (3): fire on a creature's body (fx socket), the
stirring heap, the chick (age on a creature).

**Abilities:** A7, A10. **Key beat** (burn, ash, chick in one shot, within ≤ 4 curves and ≤ 2 events): **By Ph 8.**
No gap.

### W09 · "Clot" · nano-robot in the blood (50 s · sci-fi explainer · Flat + diagram · tense × 1)

1 a doctor gives an injection (no needle close-up). 2 world scale shrinks to a capillary. 3 the nanobot cruises; red
cells tumble past. 4 a white cell scans it and lets it pass. 5 ahead, a clot: a fibrin net with trapped cells; flow
stops. 6 the bot fires an enzyme beam; the net dissolves. 7 flow resumes; HUD "flow 100%". 8 the doctor at the
monitor; card "Fictional technology. See a doctor."

**Items (14).** E (10): inside-vessel place (11), red and white cells (04 abstract characters), world scale (A20,
P2), submarine body (P2), HUD curve, monitor feed, doctor role, beam FX, "see a doctor" card (rule 43), diagram labels.
V (3): cells as a flowing crowd pool, the bot (submarine recolour), the clot dissolve (`erode` on a prop region).
M (1): whether rule 43 applies to fiction with medical content **(C)**.

**Abilities:** A1, A7, A20, A11. **Key beat** (the clot dissolves, flow resumes): **By Ph 7** (the shrink intro Ph 8).

### W10 · "Seen 3:14" · horror chat story (45 s · chat story · Flat · tense × 2)

1 `FULL` chat with "Jess (flatmate)": "you home?" "yeah, in my room". 2 Maya in bed; Jess's door dark. 3 "can you come
here?", typing dots. 4 another thread, also Jess: "still at work, home at 6. why?" 5 the first thread: "come here".
6 Jess's door creaks open. 7 the screen glitches: "I can see your screen." 8 the phone's black glass reflects the
doorway behind her.

**Items (13).** E (12): chat screen kit (P0), typing indicator, notification, timestamps, bedroom, hallway, door
creak, dark grade, 2D reflection on the phone (A12 P0), slow `PUSH`, phone in hand, Latin UI font. V (1): screen
glitch.

**Abilities:** A3, A12. **Key beat** (the doorway in the phone's black glass): **At P0, yes**; first phase **Ph 5**.
No gap. A modern English reel works at P0: "no world reel at P0" (§5.4) is true of world *eras*, not of modern English.

### W11 · "Two sugars" · a Deaf barista, sign language (45 s · romance-lite · Flat · warm × 0)

1 a café; Leo (Deaf) behind the counter, a "We sign" card. 2 a nervous customer types his order; Leo signs "hello".
3 the customer copies wrongly; Leo laughs with him and corrects. 4 CU hands: COFFEE, TWO, SUGAR, captioned. 5 visits
pass (date cards). 6 at rush hour the customer signs the whole order. 7 Leo: "You've been practising" (brows up).
8 "thank you"; Leo taps the counter twice.

**Items (12).** E (9): café, barista costume, captions, date cards (`time_skip`), montage, cups, expressions,
sign-language hands (§2.2, P2), a disabled character in an everyday role (rule 17). V (1): phone typing. M (2): a
**sign speech mode** **(A)**: a line with a gloss sequence, a duration, captions and the speaker signal driving hands
and face, with no audio. System 11 assumes every line is audio with word timings. A Deaf reviewer and a sign accuracy
rule **(C)**.

**Abilities:** Sys 11, A13 (third-person hands), A15. **Key beat** (the customer signs fluently): **By Ph 8, gated**
after A-8 and C-10.

### W12 · "Spin cycle" · rotating hotel corridor (50 s · spy parody · Flat · comic × 1)

1 a 1960s-style hotel corridor (fictional spies). 2 an alarm; the corridor starts to rotate. 3 the agent runs up the
wall; a henchman tumbles. 4 `frame: set`: a 360° turn in 4 s. 5 a slap fight on the ceiling. 6 a trolley rolls round
the walls. 7 it stops; they drop in a heap. 8 lift doors open on a guest.

**Items (12).** E (8): `setMotion` (A17), loose props `slide`, comic combat beats, slapstick tumble, alarm, lift
doors, trolley, comic register. V (3): hotel corridor (office corridor variant), spy suits, lamp on a wall surface.
M (1): **gravity as a keyed direction** and set roll past ±30° in `set` frame **(A)**. A16d's `gravity` is an enum
(normal, low, zero, water) with no direction, so actors cannot re-seat on wall and ceiling surfaces.

**Abilities:** A17, A16d, A9, A8. **Key beat** (running up the wall as it spins): **Never** (no phase plans it); Ph 8
after A-9.

### W13 · "The oak" · a century in one locked shot (50 s · narration-light · Flat · warm/grave × 0)

One locked-off shot of a village green: 1900, the young oak and a horse cart; 1916, a soldier's farewell under it
(grave × 0); 1940s, an air-raid-shelter sign; 1960s, a road and a car; 1990s, a housing estate; 2020s, a child films
it on a phone; 2070, green towers. The oak ages and stays. The music is held across all of it.

**Items (16).** E (11): `eras.list` (six keys), era packs (Victorian, WWI/II P2; `now`, `future`), timeless tree,
grow (A7), light and season curves, weather, `eras.hold` for the music, `match_cut` bridge, crowd pools per era, green
towers, phone. V (3): English village green, 1940s Britain from the WWII pack, 1990s estate. S (1): match cuts at the
same framing instead of one take. M (1): **several era changes inside one shot** **(A)**. `in_shot` is a single object
(one change, ≤ 4 pieces); a time-lapse needs a list.

**Abilities:** §1.7.1 eras, A7. **Key beat** (the world changes round an unchanging tree): **By Ph 8** through the
match-cut substitute, which reads fine; one true take needs A-4.

### W14 · "Spray" · a Lagos owambe party (50 s · comedy · Flat · comic × 0)

1 a Lagos street party under canopies; guests in matching aso-ebi. 2 aunties fix each other's gele. 3 the couple
dances in; guests spray money. 4 a dance-off. 5 jollof; an uncle's second plate. 6 the MC in Pidgin. 7 a gele falls
off. 8 group photo.

**Items (12).** E (6): canopy tent, `routine` (A18), generator hum, freeze, food plates, MC role. V (3): street-party
canopy (wedding-hall exterior variant), Afrobeats bed (pop mood variant), money spray (petal emitter with note cards).
M (3): a modern Lagos region pack (gele, aso-ebi, agbada, places) **(B)**; Nigerian English, Pidgin and Yoruba voices
**(B)**; modern living cultures outside Bangladesh have no rule or pack path (rule 50 covers historical packs), and
banknotes are national symbols (rule 44) **(C)**.

**Abilities:** A18, A1. **Key beat** (the money-spray dance): **Never** (no modern world region is planned).

### W15 · "GG" · livestream with a game feed (45 s · skit · Flat base + pixel layer · comic × 1)

1 panels: the game feed (pixel) on top, facecam below, chat scrolling fast. 2 the streamer narrates a boss fight; a
donation alert pops and a robot voice reads it. 3 chat spams "F". 4 he dies one hit from winning; rage; his chair
spins. 5 the game character turns and shrugs at him out of the feed (A2 `lookIn` across a feed). 6 his cat walks over
the keyboard; the character wins by accident. 7 chat explodes. 8 he hugs the cat; end-stream card.

**Items (14).** E (11): panels (P1), pixel style layer (P2), `WEBCAM` POV, feed and comment UI atoms, robot voice
chain (`ringmod`), HUD bars (P1), cat, keyboard, chair spin, `lookIn`, end card. V (2): donation alert (payment and
notification atoms), chat at a high scroll rate (UI value curve). M (1): fictional handles **(B)** (as K15).

**Abilities:** A3, A16a, A2, A11. **Key beat** (the cat wins the fight): **By Ph 5** with the game in Flat, Ph 8 in
pixel.

---

## 3. Scores

| # | Reel | Items | E | V | S | M | Cov. | Strict | M classes | Key beat |
|---|---|---|---|---|---|---|---|---|---|---|
| K01 | Rap battle | 18 | 11 | 4 | 0 | 3 | 83% | 83% | A, A, C | **Partly**, Ph 5 |
| K02 | Trawler storm | 22 | 16 | 4 | 1 | 1 | 95% | 91% | C | Ph 7 (Flat Ph 3) |
| K03 | Metro, silent | 17 | 12 | 4 | 0 | 1 | 94% | 94% | C | Ph 7 |
| K04 | Rajbari oner | 16 | 12 | 3 | 0 | 1 | 94% | 94% | A | **At P0**, Ph 2 (oner Partly) |
| K05 | Camera trap | 17 | 12 | 4 | 0 | 1 | 94% | 94% | A | Ph 7 |
| K06 | Sports day, two endings | 18 | 12 | 4 | 0 | 2 | 89% | 89% | A, C | **At P0**, Ph 3 |
| K07 | Bidai split timeline | 16 | 13 | 2 | 0 | 1 | 94% | 94% | A | **Partly**; Ph 7 after A-4 |
| K08 | Lost child at a mela | 15 | 11 | 3 | 1 | 0 | 100% | 93% | — | Ph 7 |
| K09 | Street magician | 17 | 10 | 5 | 1 | 1 | 94% | 88% | A | Ph 4 |
| K10 | Ball through a window | 18 | 14 | 2 | 0 | 2 | 89% | 89% | A, A | Ph 4 |
| K11 | Ambulance race | 15 | 12 | 2 | 0 | 1 | 93% | 93% | B | Ph 5 |
| K12 | Quiz show | 14 | 11 | 3 | 0 | 0 | 100% | 100% | — | Ph 5 |
| K13 | Debate | 15 | 10 | 4 | 0 | 1 | 93% | 93% | C | **At P0**, Ph 3 |
| K14 | Hidden-cam prank | 15 | 12 | 2 | 0 | 1 | 93% | 93% | C | **At P0**, Ph 3 |
| K15 | Reading comments | 15 | 12 | 2 | 0 | 1 | 93% | 93% | B | Ph 5 |
| **Bangla** | | **248** | **180** | **48** | **3** | **17** | **93.1%** | **91.9%** | 9 A · 2 B · 6 C | 4 at P0; 13 by Ph 7; 2 Partly |
| W01 | Circus, stop-motion | 19 | 11 | 4 | 1 | 3 | 84% | 79% | B, B, C | Ph 8 |
| W02 | Sumo trailer | 15 | 10 | 3 | 0 | 2 | 87% | 87% | B, C | Ph 8, gated |
| W03 | Chess duel | 15 | 11 | 4 | 0 | 0 | 100% | 100% | — | Ph 8 |
| W04 | Aurora, kinetic type | 15 | 11 | 3 | 0 | 1 | 93% | 93% | A | **Partly**; Ph 5 after A-5 |
| W05 | Avalanche helmet cam | 19 | 11 | 4 | 1 | 3 | 84% | 79% | A, B, C | **Partly**; Ph 8 after A-3 |
| W06 | Jazz, fourth wall | 14 | 10 | 2 | 0 | 2 | 86% | 86% | A, C | **Partly**; Ph 8 after A-6 |
| W07 | Desert caravan | 15 | 12 | 3 | 0 | 0 | 100% | 100% | — | Ph 7 |
| W08 | Phoenix | 14 | 11 | 3 | 0 | 0 | 100% | 100% | — | Ph 8 |
| W09 | Nano-robot | 14 | 10 | 3 | 0 | 1 | 93% | 93% | C | Ph 7 |
| W10 | Horror chat | 13 | 12 | 1 | 0 | 0 | 100% | 100% | — | **At P0**, Ph 5 |
| W11 | Sign-language café | 12 | 9 | 1 | 0 | 2 | 83% | 83% | A, C | **Partly**; Ph 8 gated |
| W12 | Rotating corridor | 12 | 8 | 3 | 0 | 1 | 92% | 92% | A | **Never** (Ph 8 after A-9) |
| W13 | Century oak | 16 | 11 | 3 | 1 | 1 | 94% | 88% | A | Ph 8 (substitute) |
| W14 | Lagos owambe | 12 | 6 | 3 | 0 | 3 | 75% | 75% | B, B, C | **Never** |
| W15 | Livestream | 14 | 11 | 2 | 0 | 1 | 93% | 93% | B | Ph 5 |
| **World** | | **219** | **154** | **42** | **3** | **20** | **90.9%** | **89.5%** | 6 A · 7 B · 7 C | 1 at P0; 9 by Ph 8; 4 Partly; 2 Never |
| **All 30** | | **467** | **334** | **90** | **6** | **37** | **92.1%** | **90.8%** | **15 A · 9 B · 13 C** | |

For comparison: round 1 had 22% missing items; round 2 had 6.2% (Bangla) and 8.0% (world). Round 3 has 6.9% and 9.1%,
but **the kind of missing item has changed** (§4).

### 3.1 Key-beat curves (MASTER §5.1 method)

| Bank | At P0 (scope) | By Ph 2 | By Ph 3 | By Ph 4 | By Ph 5 | By Ph 7 | By Ph 8 | Partly (needs an A field) | Never | Refused |
|---|---|---|---|---|---|---|---|---|---|---|
| Bangla K01–K15, v3 as written | 4 | 1 | 4 | 6 | 9 | 13 | 13 | 2 (K01, K07) | 0 | 0 |
| Bangla, with §4 A-fields reserved | 4 | 1 | 4 | 6 | 9 | 14 | 14 (+K01 if the listener test passes) | 0 | 0 | 0 |
| World W01–W15, v3 as written | 1 | 0 | 0 | 0 | 2 | 4 | 9 | 4 (W04, W05, W06, W11) | 2 (W12, W14) | 0 (W05's secondary beat refused) |
| World, with §4 A-fields reserved | 1 | 0 | 0 | 0 | 3 | 5 | 14 | 0 | 1 (W14, content + policy) | 0 |

**Reading.**

- **As written, 22 of 30 key beats work by Phase 8.** Six are Partly and two Never. **All six Partly beats, and one of
  the two Never, are each fixed by a single small (A) field**: replay/branch links, stitched takes, camera mounts, era
  per panel, kinetic type, the frame as a stage, sign speech and gravity direction. The last Never (W14) is content
  and policy.
- **Item coverage still does not predict beats.** K07 (94%) is Partly and K08 (100%) works; W14 (75%) fails for
  reasons a coverage number cannot show.
- **P0 reach is unchanged in kind.** Home, phone, school and bhoot beats (K04, K06, K13, K14, W10) work at P0. Every
  festival, region and world setting waits for Phase 7–8 content, as v3 intends.

---

## 4. Classified gap list

37 MISSING tags → **9 unique (A)**, **8 unique (B)** and **12 unique (C)**.

### 4.1 (A) Architectural: nine, all minor

| ID | Gap | Reels | Field to reserve (Phase-0 schema) | Severity | Why now |
|---|---|---|---|---|---|
| **A-1** | **Shot links: replay, versions, branches** | K06, K09, K10 (4 tags); also trailers, "previously on" and loop endings | `shot.link: {kind: "repeat" \| "branch" \| "variant", of: shotIdx, vary: ["cam", "time", "actors", "props"]}`; **every seeded draw keys on `shot.seedKey`** (defaults to the index, inherited through `link`); a linked shot is exempt from per-shot re-roll; `branch` restores persistent states (A16c), canon fields and the era track as they were at `of`; validators check tone and register paths **per branch**, not across branches | minor, **most important** | Seeds derived from shot index (today's implied rule) make replays drift: different crowd positions, dressing, light. Changing seed derivation after content exists breaks every stored staging (T1). |
| **A-2** | **Stitched continuous take** | K04, W13 (1 tag + 1 S) | bridge `stitch {via: "whip" \| "pass_behind" \| "dark" \| "door" \| "push_through"}`; `cam.from: "prev_end"` carries camera position, heading and speed across the seam; budgets apply per segment; A10's 4 s travel rule and the "one hook move" freshness check are waived inside a stitched run; signature counts the run as one move | minor | Camera keys are per shot today, so a seam can only be matched by hand, and validators would reject the travel time. |
| **A-3** | **Camera mount and the camera as a body** | W05, K05, K10 (3 tags); also camera as a character, a dashcam in a crash, a phone dropped in a pond | `cam.mount: {to: actor.socket \| prop \| subject \| carrier \| "free", offset}`; event `cam_detach {t, arc, land}` with a closed-form tumble (T1); the camera is a contact-bus target with lens states `crack`, `fog`, `smear`, `wet`, `lick`; `POV_GOPRO`, `DASH`, `OBJECT` and A17's `frame: set` become presets of `mount` | minor | Every POV type hard-codes its own mount. Unifying now is cheap; later it means 22 POV special cases. Add A13 × A3 and A16e × camera cells to the pair matrix (§1.8). |
| **A-4** | **Era below the shot** | K07, W13 (2 tags) | `panels.items[].era` / `year` / `grade` / `tone.register` (a panel is a sub-shot and inherits the full per-shot context, not just set, cast and camera); `eras.track[].in_shot` becomes a **list** (≤ 6 changes; ≤ 4 pieces each); signature records each panel's era | minor, **shape change** | Turning a single object into a list is free in Phase 0 and a migration later. |
| **A-5** | **Kinetic type track** | W04, K01 (2 tags); also lyric reels, karaoke (B22), quote reels | one `type` item per shot: `{source: "line:<id>" \| "phrase:<id>", unit: "word" \| "grapheme_cluster", layout: "stack" \| "cascade" \| "orbit" \| "path:<id>" \| "on:<surface>", entrance, emphasis: "stress" \| "beat", exit: "particles" \| "fall" \| "fade"}`; keyed to V3 word timings or song-form markers; **counts as one overlay and zero curves**; T5 and T7 rules apply (grapheme clusters, never split a conjunct); rule 31 (no sacred text) | minor | Without it the director spends the overlay and curve budgets on words, and validators refuse the reel. |
| **A-6** | **The frame as a stage** | W06 (1 tag); also fourth-wall comedy, mascot channels, "pushing the subtitle" memes | frame surfaces `frame.left/right/bottom/top` usable by A9 (lean, sit, climb) and binds; the caption box and lower thirds may be `layer: stage` items with sockets; transitions expose `progress` as a curve target that a bind can hold; a legibility validator (caption on screen ≥ its read time, rule 25) | minor | Captions and transitions sit outside the stage's depth order today; this is the same fix §1.7.5 made for overlays, one layer further out. |
| **A-7** | **Beat-locked speech** | K01 (1 tag); also chants (D1 option (a)), cricket and protest chants, jingles | `line.flow: {grid: "song", syllablesPerBeat, swing, anchor: "downbeat"}`: words are time-stretched (rubberband, server-side, 12 §2.6) so syllables land on the song-form grid; the line mixer ducks the beat under the stresses | minor | MASTER's default for D1 ("chant on a beat grid") **assumes this mechanism but never specifies it.** Without a field it cannot be validated, tested or cached. |
| **A-8** | **Sign speech mode** | W11 (1 tag) | `say.mode: "sign"` with `gloss[]` → clip lookup in a sign-hand library (§2.2 P2), its own duration in place of TTS timing, captions, and the speaker signal driving hands, brows and mouth; never mixed with audio of the same line | minor | System 11 assumes every line is audio with word timings; a silent line with a duration is a new path through the voice pipeline and the line mixer. |
| **A-9** | **Gravity as a direction** | W12 (1 tag); also dream corridors, space stations under spin, "upside-down room" comedy | `gravity: {dir: [x,y,z] \| "set_down", keys}`; A9 re-seats actors on the surface the vector points at; A17 roll past ±30° in `set` frame allowed when `gravity.dir = "set_down"` (the room is the world); loose props fall along the vector | minor, niche (P2) | Safe to defer; reserving the field costs nothing. |

**None is serious.** No (A) gap needs a new system, a renderer rewrite or a change to the scene root (§1.5's sixth
contract, the set transform as root, already absorbs A-3 and A-9). Each is an optional, additive field under T4. The
solvers are S-sized, about **4–7 engineer-weeks** for all nine, of which **about one week** is schema and validator
reservation that has to land in Phase 0. Two are **shape decisions that are cheap only now**: A-1's seed key and A-4's
`in_shot` list.

**Pattern.** Rounds 1 and 2 found gaps in the **world**: crowds, water, possession, bodies touching bodies, the set
moving. Round 3's (A) gaps are almost all in one layer the map has not modelled: the **edit and frame layer**, meaning how
shots relate (A-1, A-2, A-4), where the camera is (A-3), and the frame and its text (A-5, A-6). The other two (A-7,
A-8) are delivery modes of System 11. **The twenty requested settings produced no (A) gap on their own.** Every (A)
gap traces to a format (oner, replay, branch, object or camera POV, split timeline, kinetic type, fourth wall, rap)
or to one of my stress reels (sign language, rotating gravity, a century in one shot).

### 4.2 (B) Content: eight from MISSING tags, plus a backlog from variants

| ID | Item | Reels | Fits | Pri (proposed) |
|---|---|---|---|---|
| B-1 | Vehicle-crowd state `give_way` (lanes part as a ripple from a source) | K11 | A1 vehicle states | P1, with vehicle crowds |
| B-2 | Fictional handle and avatar generator (names, avatars, verification badges that match no real account) | K15, W15 | screen UI atoms | P1 (P0 if comment reels launch) |
| B-3 | Grapple kind `catch` (attach at the end of another body's ballistic arc) | W01 | §1.7.3 grapple enum | P2 |
| B-4 | Stop-motion look pack (clay and felt materials, per-frame jitter, cadence preset on twos, slight set wobble) | W01 | style layer / grade | P2 (pending C-6) |
| B-5 | Sumo kit (ring with straw bales, belt with grip points, referee robe and fan, salt-throw and stomp actions) | W02 | sports kit (11 §7) | P2 |
| B-6 | `snow_slide` event + snow material on A6 regions (burial depth, powder spray) | W05 | A7 event shape, A6 region | P2 |
| B-7 | Modern West Africa region pack (gele, aso-ebi, agbada; Lagos street, canopy party; Afrobeats mood) | W14 | region overlay (§3.2) | P2, pending C-8 |
| B-8 | Voices for modern world locales (Nigerian English, Pidgin, Yoruba; generally: world accents) | W14 | V1 base voices, V8 policy | P2 |

**Backlog from V items** (variants today; a recipe later if a format becomes common): quiz studio, school
auditorium, hidden-camera and camera-trap chrome, sports-day kit, street-magician kit, mela lost-and-found booth,
circus big top and trapeze, chess clock, constellation overlays, clot, hotel corridor.

### 4.3 (C) Decisions and policy: twelve

| ID | Decision | Reels | Proposed default |
|---|---|---|---|
| C-1 | **Rule 38's scope for survival and rescue** where nobody dies (storm at sea, avalanche): may the register be `tense` or `heroic` instead of `grave`, and may a buried-then-rescued person be shown? | K02, W05 | allow `tense`/`heroic` × ≤ 2 when the script tags `survival` and nobody is harmed on screen; burial shown only by absence (a glove, a dog digging); never minors |
| C-2 | **Prank policy** | K14 | fiction only between named consenting characters; a reveal is required; no fake emergencies, police, kidnap, death or injury; no pranks on elders, minors or the public; no copyable dangerous stunts |
| C-3 | **"Comment A or B" engagement bait** [verify Meta's current wording] | K06 | show both endings and never ask for comments as a vote; a soft "which ending would you pick?" card only if Meta allows it |
| C-4 | **Roasts, rap battles and diss lines** | K01 (and K13) | target skill, style and ideas; never dialect (rule 9), skin, body, religion, caste, disability or family women; profanity filter by page setting |
| C-5 | **Debate motions** | K13 | a whitelist of everyday motions; no religion, party politics, 1971 disputes or communal topics |
| C-6 | **Is stop-motion a fifth base style or a look?** | W01 | a **look** (cadence + material + grade over Toon World), exempt from the four-style CI rule like A16a layers; imitate no studio's house style (rule 36) |
| C-7 | **Living rituals inside sport and performance** (sumo's Shinto rites; circus animals) | W02, W01 | rule 50 extended to living ritual practice: rites shown respectfully or not at all, never the comic beat; performing wild animals P2 and never mistreated |
| C-8 | **Modern living cultures outside Bangladesh** (Lagos, Mexico City, Seoul now): rule 49 covers Bangladeshi communities and rule 50 historical packs; nothing covers the present. Also: **banknotes** as national symbols | W14 | treat modern region packs like rule 50 packs (named reviewer before art); currency always fictional notes (extend rule 44) |
| C-9 | **Rule 43 for fiction** with medical or financial content | W09 | rule 43 applies when a reel explains a real mechanism; a "fictional technology" card is enough for clear fiction |
| C-10 | **Sign language**: a named Deaf reviewer per sign language (ASL, BdSL); signs never comic, never invented | W11 | gate like rule 49: reviewed sign library or refuse |
| C-11 | **Real transit names and marks** (metro station names, the MRT mark, hospital names) | K03, K11 | real public place names allowed as plain text; agency logos and liveries generic (rule 12) |
| C-12 | **Touchable captions** | W06 | a caption may be pushed or held for ≤ 1 s, must stay on screen for its read time, and is never removed (rule 25) |

---

## 5. Checks of v3's own claims

1. **The pair matrix works as a method.** K03 exercised A1 × A10 × A17 (a crowd on a moving, rocking carrier) and found
   it expressible. K02 exercised **A8 × A17** (a grapple on a rolling set), which §1.8 does not list. It should be
   combinable (both inherit the set transform), but it needs a benchmark cell. **A-3 adds two new rows** (camera mount ×
   A13 hands, × A16e tracked subject). The matrix grows with A-fields, which is the point of having one.
2. **Two-axis tone holds.** K05 (a real tiger at tense × 1 with no attack), K14 (`spooky_comic`), K06 (comic → warm
   across a branch) and W13 (warm and grave in one locked shot) were all legal and expressible. The only tone failure
   is **C-1**, where rule 38's lock predates the two axes.
3. **`setMotion` holds within its limits.** K02's 25° roll is legal; only W12's deliberate 360° breaks it, and that is
   a gravity question (A-9), not a set-motion one.
4. **Eras per shot hold** (W13 works through match cuts); only **below-shot** granularity is missing (A-4).
5. **File 12 changes three outcomes.** K07's bidai hum is E only if D1 takes option (b) (12 §2.5 `wedding`). K01's rap
fits no D1 option: battle lyrics are bespoke, so no phrase library supplies them, and 12 rules out AI singing of
Bangla words; it needs A-7 and 12 §5's listener test. W08's call is a `nonverbal` phrase or a procedural bird call.
No reel needed cloth hands beyond 12's `cloth_action`.
6. **Freshness needs one amendment** (part of A-1): intentional repeats inside a reel (replays, versions, the setup
   repeated before ending B, a looped ending) must be exempt from per-shot re-roll and must not count as a repeated hook.
7. **Phase-0 benchmark (item 9) should add three shots:** a stitched oner of four segments (K04); a 3D grapple on a
   rolling deck (K02); and a replay re-rendered from `seedKey` with a new camera, checked pixel-for-pixel on the
   unchanged layers (K09).

---

## 6. Convergence verdict

**The map has converged architecturally.** Specifically:

1. **(A) gaps remaining: nine, all minor, none serious.** Each is an optional field on an existing system. None adds a
   system, touches the renderers' structure or moves the scene root. Round 1 found about ten **systemic** gaps (whole
   abilities: crowds, water, possession, screens, voice). Round 2 found ten **contract changes** to those abilities
   (eras, set motion, grapples, routine, stage overlays, crowd postures, paints, tone axes, soft objects, sound tiers).
   Round 3 finds nine **fields**, and finding them took deliberately exotic formats. Severity falls each round
   (system → contract → field), which is what convergence looks like.
2. **The new gaps sit in one layer, now named.** The world model (place, character, creature, prop, motion, effects,
   light, sound, voice) produced **zero** (A) gaps across 20 new settings: a trawler, a metro, a mela, a circus, sumo,
   chess, an aurora, an avalanche, a caravan, a phoenix and the inside of a vessel all mapped onto existing fields. The
   remaining structure was the **edit and frame layer** (shot links, stitched takes, the camera as an object, era
   below the shot, kinetic type, the frame as a stage) and two **delivery modes** of System 11 (flow, sign). With A-1
   to A-9 reserved, that layer is covered at the field level.
3. **More paper research would find content and decisions, not structure.** Every (A) gap traces to a format, not a
   setting; the formats common on Bangla Facebook pages now map fully; what is left of the format space (live
   branching, streams, AR filters) is outside what a rendered reel can be. A fourth round would mostly add region
   packs, policies and sport kits, with **at most one or two niche fields**: less than the round would cost.
4. **What paper cannot settle** is now the main risk, and it is not architecture: render time for talk-tier ensembles
   and stitched oners (§7.2 #6), whether the director LLM can fill a v3-plus-A schema at ~20–30 k tokens (§7.2 #7),
   whether timbre-shifted and beat-locked Bangla TTS passes native listeners (12 §5), and owner decisions D1–D9 plus
   C-1 to C-12.

**Caveat on strictness.** One auditor scored all 30 reels, and the items are compact lists, not every drawable.
Expect ±2 points on coverage. The beat outcomes and the gap classes are the robust part.

---

## 7. Recommended next step

1. **Stop paper audits.** Fold this round into **MASTER v4** as one section, "§1.7.12 Edit and frame layer" (A-1 to
   A-6), plus two System 11 delivery modes (A-7 `flow`, A-8 `sign`) and A-9 under A16d. Reserve all nine in the
   Phase-0 schema. Decide the two shape questions first: **`shot.seedKey` as the only seed source** and **`in_shot` as
   a list**. About one engineer-week inside Phase 0.
2. **Put C-1 to C-12 to the owner** beside D1–D9, as D10–D13 (C-1 survival tone, C-2 pranks, C-3 engagement bait,
   C-8 modern world cultures). Write C-4, C-5, C-6, C-7, C-9, C-10, C-11 and C-12 into §3.3 as rules 51–58 with the
   proposed defaults, marked provisional.
3. **Start Phase 0 and run the build audit** MASTER §7.4 already planned, adding the three benchmark shots in §5.7.
   Use this bank's **P0 beats** as the first render targets, since they need no new content: K04 (the mirror), K06
   (ending B), K13 (the silence), K14 (the hidden-camera ghost) and W10 (the doorway in the phone glass). Judge them on
   a phone in Flat, Stick and Doodle.
4. **Run 12 §5's listener test now** (≈ $100) and add one beat-locked chant and one rap line to its stimuli. A-7's
   value depends on the result.
5. **From here, map growth is content-led:** add a pack, kit or rule when analytics or the calendar asks for one,
   with a one-reel check. Repeat the full audit only if a new **format** (not a new setting) enters the plan.
