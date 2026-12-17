# 04 Creatures and non-human characters

Dimension: animals, folklore and mythical beings, monsters, robots, aliens, living objects, abstract characters and
mascots, and the **body-plan rigs** that let one kit make hundreds of them. Research only.

Priority key: **P0** needed for most Bangla reels · **P1** common · **P2** niche.

Style key (the four art styles): **3D** Toon World · **FC** Flat Cartoon · **SM** Stickman · **ND** Notebook Doodle.

## 0. The main finding first

Creatures should **not** be a list of hand-made models. They should be **about 9 parametric body plans**, each a rig
with named slots (head, ears, horns, tail, wings, legs, pattern, face). A creature is then a small recipe:
`plan + proportions + parts + skin + face + motion style`. The AI "Thing designer" already builds creatures from
primitive parts. This research says: give it a fixed skeleton per plan and a part library, and stop it designing a
skeleton every time. The result moves better and looks the same from reel to reel, which helps a page's look.
Because creatures are built from parts, the user still gets something new every time.

Estimate (section 5): **6 core plans + 3 composite plans**, about **230 parts** and **40 skins**, cover about 95% of
creatures in Bangla stories, Thakurmar Jhuli tales, Panchatantra/Hitopadesha/Aesop/Jataka fables, and kids' reels.

---

## 1. Animals

Plan codes used below: **Q4** quadruped, **BP** biped, **BW** bird/winged, **FS** fish/serpent, **IN** insect/arachnid,
**FL** floater/blob, **TN** tentacled, **MH** multi-headed, **VH** vehicle-like. "Parts" lists what distinguishes the
animal from the plan's default.

### 1.1 Domestic and farm (Bangladesh village first)

| Animal (Bangla) | Plan | Distinguishing parts and skin | Key motions | Pri |
|---|---|---|---|---|
| Cow (goru / gabhi) | Q4 heavy | short horns, dewlap, tufted tail, udder; white, brown, red-brown, patched | graze, walk, chew, tail swish, moo head-lift, pull plough | P0 |
| Ox / bullock (shnar / bolod) | Q4 heavy | hump, long horns, yoke slot | pull cart/plough, charge | P0 |
| Water buffalo (mohish) | Q4 heavy | swept-back crescent horns, dark grey, sparse hair | wallow, walk, charge | P1 |
| Goat (chhagol, Black Bengal) | Q4 light | small horns, beard, upright tail, floppy ears; black, white, brown | bleat, hop, climb, butt, chew | P0 |
| Sheep (bhera) | Q4 light | wool-blob body, small face | graze, flock | P1 |
| Hen / rooster (murgi / morog) | BW ground | comb, wattle, tail fan (rooster) | peck, scratch, flap-run, crow, sit on eggs | P0 |
| Chick (murgir chhana) | BW ground (round) | ball body, tiny wings | peck, follow line | P0 |
| Duck (hnash) | BW ground+water | flat bill, webbed feet; white, mallard | waddle, swim-float, dive-tip, quack | P0 |
| Goose / pigeon (kobutor) | BW | pigeon: neck sheen, puffed chest | coo-bob, flutter, fly in flock, carry letter | P0 (pigeon) |
| Cat (biral) | Q4 light | pointed ears, long tail, whiskers; tabby, black, white, orange | sit, lick, stretch, pounce, hiss, sneak | P0 |
| Dog (kukur, deshi) | Q4 light | perked or floppy ears, curled tail; tan street dog first | bark, wag, run, sniff, chase, sit | P0 |
| Horse (ghora) | Q4 long-leg | mane, long tail, hooves; saddle and bridle slots | walk, trot, gallop, rear, neigh | P1 |
| Donkey / mule (gadha) | Q4 | long ears, grey | bray, refuse, carry load | P1 (fables) |
| Pig (shukor) | Q4 heavy short | snout disc, curly tail | root, roll | P2 (cultural sensitivity in Bangladesh) |
| Rabbit (khorgosh) | Q4 hopper | long ears, cotton tail | hop, nibble, ear twitch | P0 (fables) |
| Mouse / rat (indur / chhuncho) | Q4 small | round ears, thin tail | scurry, nibble, squeak, hide in hole | P0 |
| Parrot / myna (tia / moyna) | BW perch | curved beak, bright green; myna black-yellow | perch, talk, head tilt | P0 |
| Cage birds, fish in a bowl, turtle pet | mixed | bowl and cage are props | — | P1 |
| Camel (uth) | Q4 long-leg | hump, long neck | kneel, walk (pace gait) | P1 (Eid, desert stories) |
| Elephant (hati) | Q4 heavy pillar | trunk (chain), big ears, tusks | trunk swing, spray, trumpet, carry rider | P0 |

### 1.2 Bangladesh wildlife

| Animal | Plan | Parts and skin | Key motions | Pri |
|---|---|---|---|---|
| Royal Bengal tiger (bagh) | Q4 big cat | stripes pattern, white cheeks, heavy paws | stalk, crouch, pounce, roar, swim | P0 |
| Spotted deer (chitra horin) | Q4 long-leg | antlers (male), white spots | graze, alert ears, leap | P0 |
| Barking deer, sambar | Q4 | small antlers | — | P2 |
| Rhesus macaque (banor) | BP/Q4 hybrid (ape plan) | pink face, long tail | climb, steal, swing, chatter | P0 |
| Hoolock gibbon, langur (hanuman) | ape plan | long arms; langur black face, grey | brachiate, sit | P1 |
| Saltwater / mugger crocodile (kumir), gharial | FS + 4 short legs (lizard plan) | ridged back, long snout (gharial thin snout) | lurk eyes-only, snap, death roll, crawl | P0 |
| Monitor lizard (gui shap), gecko (tiktiki) | lizard plan | tiktiki: on walls, "tik tik" sound | wall-crawl, tongue flick | P1 (tiktiki P0 as comic omen) |
| Ganges river dolphin (shushuk), Irrawaddy dolphin | FS swimmer | long beak (shushuk), blind; rounded head (Irrawaddy) | surface-roll, breathe | P1 |
| Hilsa (ilish) | FS fish | silver, forked tail | swim in school, jump into net | P0 |
| Rui, katla, koi, shing, magur, pangas, chingri (prawn) | FS fish; prawn = IN/crustacean | whiskers for catfish | flap on ground, swim | P0 (rui, koi); P1 others |
| Crab (kankra) | IN crustacean | pincers, eye stalks | side-walk, pinch | P1 |
| Oriental magpie-robin (doel, national bird) | BW perch | black-white, cocked tail | hop, sing, tail flick | P0 |
| Kingfisher (machhranga) | BW perch-dive | big bill, blue-orange | dive, catch fish | P1 |
| Crow (kak) | BW | grey neck (house crow) | caw, steal, hop | P0 (fables: thirsty crow) |
| Sparrow (choroi), bulbul, owl (pencha), vulture (shokun), heron/egret (bok), stork, kite (chil), cuckoo (kokil), weaver bird (babui) | BW variants | owl: face disc; heron: long legs/neck; babui with hanging nest prop | — | P0 crow/owl/bok/chil; P1 others |
| Peacock (moyur) | BW ground | fan tail (deployable) | dance, fan open | P1 |
| Cobra (gokhra / keute), python (ojogor), green snake (laudoga) | FS serpent | hood (deployable), patterns | slither, rear and hood, strike, coil | P0 |
| Frog / toad (bang / kuno bang) | Q4 hopper (frog variant) | wide mouth, throat sac | hop, croak, tongue catch | P0 (rain reels) |
| Jackal / fox (shial) | Q4 canine | bushy tail, pointed snout | sneak, howl, trick pose | P0 (pandit shial fables) |
| Mongoose (beji), squirrel (kathbirali), bat (badur), porcupine, otter (bhondor), fishing cat (meccho biral) | small Q4; bat = BW membrane | — | — | P1 |
| Turtle / tortoise (kochhop) | Q4 shell (shell plan) | shell, retract head | slow walk, hide in shell | P0 (hare and tortoise) |
| Leopard, clouded leopard, bear (bhalluk), wild boar, elephant (wild) | Q4 | — | — | P1 |
| Firefly (jonaki), mosquito (moshok), fly (machhi), bee (mou-machhi), ant (pipre), cockroach (telapoka), butterfly (projapoti), dragonfly (foring), spider (makorsha), leech (jonk), snail (shamuk), earthworm (kecho) | IN / FS | glow (firefly) | buzz, swarm, march, crawl | P0 mosquito, fly, ant, bee, cockroach; P1 others |

### 1.3 World animals by biome

| Biome | Animals (P0 in bold) | Plans | Pri |
|---|---|---|---|
| African savanna | **lion**, giraffe, zebra, hippo, rhino, cheetah, hyena, ostrich, meerkat, wildebeest | Q4, BW ground | P1 (lion P0 for fables) |
| Rainforest | gorilla, orangutan, sloth, toucan, chameleon, jaguar, poison frog, anaconda | ape plan, Q4, BW, FS | P1 |
| Polar | **penguin**, polar bear, seal, walrus, arctic fox, reindeer, snowy owl | BW (penguin waddle), Q4, FS-flipper | P1 |
| Desert | camel, scorpion, fennec fox, rattlesnake, vulture, lizard | Q4, IN, FS | P1 |
| Temperate forest | bear, wolf, deer, moose, beaver, raccoon, squirrel, hedgehog, owl, woodpecker | Q4, BW | P1 |
| Mountain | yak, snow leopard, eagle, ibex, panda, red panda | Q4, BW | P1 (panda P1 for kids) |
| Australia | kangaroo, koala, platypus, emu | Q4 hopper-biped, ape-sit | P2 |
| Ocean | **shark**, whale, octopus, jellyfish, starfish, seahorse, turtle, clownfish, ray, squid, seal, crab, lobster | FS, TN, FL | P1 (shark, whale, octopus P0 for kids) |
| Freshwater | otter, beaver, piranha, eel, hippo | FS, Q4 | P2 |
| Farm (Western) | pig, sheep, llama, turkey | Q4, BW | P2 |
| Prehistoric | **T-rex**, triceratops, stegosaurus, brachiosaurus, velociraptor, pterodactyl, mammoth, sabre-tooth cat, plesiosaur, ankylosaurus | BP-theropod (tail balance), Q4 heavy, BW membrane, FS flipper | P1 (dinosaurs are huge in kids' content) |

Insect and small creature extras (P1): ladybird, grasshopper, caterpillar (FS segmented), moth, beetle, wasp, termite,
louse (comic), centipede (multi-segment), scorpion, tick.

---

## 2. Folklore, mythology and supernatural beings

### 2.1 Bengali and South Asian folklore

Sources: Thakurmar Jhuli (Dakshinaranjan Mitra Majumder, 1907), Thakurdadar Jhuli, Upendrakishore Ray Chowdhury's
Tuntunir Boi, Satyajit Ray's Goopy Gyne Bagha Byne (ghost king), Bengali oral tradition, and Bangladeshi horror reels
(the "bhoot" genre is very big on Facebook). Visual traits below are the common modern depictions, so audiences
recognise them in one frame.

| Being | What it is | Key visual traits (what makes it readable) | Plan | Motions / special | Pri |
|---|---|---|---|---|---|
| Bhoot (generic ghost) | spirit of the dead | pale or dark silhouette, glowing eyes, hollow face, ragged edges, no feet or backward feet | FL ghost or BP thin | float, fade in/out, stretch tall, laugh echo | P0 |
| Petni (petni / pretni) | ghost of an unmarried / unhappy woman | white sari, very long loose black hair over face, long thin arms, backward feet, sits on trees (often tamarind or bel) | BP thin (long-limb) | stretch arm to grab, nasal laugh, hang from branch | P0 |
| Shakchunni (shankhachunni) | ghost of a married woman | white sari with red border, **shankha** (conch-shell bangles) and red pola, sindoor | BP thin | possess, wander by ponds | P0 |
| Mamdo bhoot | Muslim ghost | lungi, skullcap or beard, skeletal | BP thin | appears at graveyards and old trees | P1 |
| Brahmadaitya | ghost of a Brahmin | white dhoti, sacred thread (poite), sits on bel tree, kindly | BP | float, bless or help | P1 |
| Skondhokata (kondhokata) | headless ghost | no head, sometimes carries head, neck stump | BP with head slot empty | wander, hold head | P0 (instantly readable) |
| Mechho bhoot | fish-loving ghost | thin, lurks by ponds and fish markets, asks "machh de" | BP thin / FL | grab fish, nasal speech | P0 |
| Nishi (nishi daak) | night caller | unseen or shadow shape; calls your name in a loved one's voice at night | FL shadow / effect | voice-only + shadow at door | P0 (sound-driven) |
| Daini | witch | old woman, wild white hair, red eyes, crooked back, broomstick or chicken | BP old | curse gesture, eye glow | P1 |
| Jinn (jin) | smokeless-fire being (Islamic) | tall, smoke or fire lower body, glowing eyes; good or evil | FL (smoke tail) or BP giant | appear from smoke, grow large | P0 (very common in BD horror) |
| Rakkhosh / khokkosh (rakshasa) | ogre / demon | huge, fangs, horns, big belly, wild hair, club; khokkosh = female or smaller variant | BP giant | stomp, sniff "hau mau khau, manusher gondho pau" | P0 (Thakurmar Jhuli) |
| Rakkhoshi queen | disguised demon queen | beautiful queen form → fangs and long tongue reveal | BP (two skins) | transform | P1 |
| Byangoma and byangomi | wise talking bird couple | pair of birds in a tree, often blue-green with crests | BW perch | talk to each other, foretell | P1 |
| Pankhiraj ghora | winged horse | white horse with feathered wings | Q4 + wings (composite) | fly gallop | P1 |
| Bonbibi | forest goddess of the Sundarbans, revered by Hindus and Muslims | woman with crown and forest robes, rides tiger or hen; show **respectfully**: dignified, no comedy, no ghostly effects | BP | stand, bless, ride | P1 |
| Dakkhin Rai | tiger lord of the Sundarbans, Bonbibi's opponent | tiger or man with tiger traits | BP / Q4 tiger skin | — keep folklore tone, not mockery | P2 |
| Gechho bhoot | tree ghost | lives in trees, bark-like skin | BP thin | drop from tree | P2 |
| Begho bhoot | ghost of tiger-kill victim | tiger-striped ghost | FL | — | P2 |
| Aleya (will-o'-wisp) | marsh light | floating glowing orbs over beels | FL particle | drift, lead astray | P1 |
| Kanabhulo | causes you to lose the way | unseen; effect on traveller | effect | spinning path | P2 |
| Dhan-er gola / Lokkhi pecha | owl of Lakshmi (good fortune) | white owl | BW | — | P2 |
| Nagin / Ichchadhari naag | shape-shifting snake woman | snake ↔ woman, jewel (mani) | FS + BP (two skins) | transform, dance | P1 |
| Pari (fairy), Paris of Persian tales | fairy | wings, glow, crown | BP + wings | fly, sprinkle light | P1 |
| Dev / asur | gods and demons of epics | sensitive: avoid depicting deities, use generic demons | BP | — | P2 (care) |
| Garuda, Airavata, Makara | mythic bird, white elephant, sea beast | — | BW, Q4, FS | — | P2 |
| Hanuman-like monkey warrior, talking jackal judge, Tuntuni bird | fable heroes | Tuntuni = tailorbird, tiny | BW, ape | — | P1 (Tuntuni P0 for kids) |

Respect notes: do not depict the Prophet or any deity's face; Bonbibi and Dakkhin Rai are living worship figures in
the Sundarbans, so use them only in folklore/documentary tone. Jinn are religious beings; keep them story-generic.

### 2.2 World mythology and pop-horror

| Being | Key visual traits | Plan | Pri |
|---|---|---|---|
| Dragon (Western) | 4 legs + bat wings, horns, spiky tail, fire breath | Q4 + wings | P1 |
| Dragon (Chinese / Asian) | serpent body, 4 short legs, whiskers, antlers, no wings | FS + legs | P2 |
| Unicorn | horse + single spiral horn, rainbow mane | Q4 | P1 (kids) |
| Mermaid / merman (jolkonya) | human torso + fish tail | BP upper + FS lower | P1 |
| Genie (jinni of the lamp) | blue/green, smoke tail from lamp, topknot, gold cuffs | FL | P0 (Aladdin is huge in BD) |
| Vampire | cape, fangs, pale, slicked hair | BP | P2 |
| Zombie | green-grey skin, torn clothes, arms out, shuffle | BP (shuffle gait) | P1 |
| Werewolf | wolf head, fur, claws, ripped clothes | BP + canine head | P2 |
| Yeti / bigfoot | white or brown fur, huge feet | BP giant | P2 |
| Fairy, elf, gnome, dwarf, troll, ogre, giant | size + ears + wings | BP | P1 |
| Witch (Western) | pointed hat, broom, cauldron | BP + props | P1 |
| Skeleton, mummy, ghost-sheet ghost | bones, bandages, sheet | BP / FL | P1 |
| Phoenix, griffin, pegasus, centaur, minotaur, sphinx, kraken, hydra, cyclops, medusa | composite | composite plans | P2 |
| Kappa, kitsune, oni (Japanese); chupacabra; banshee | — | — | P2 |

---

## 3. Robots, aliens, monsters, anthropomorphic animals, living objects, abstract characters, mascots

| Group | Examples | Plan | Pri |
|---|---|---|---|
| Robots | boxy retro robot (antenna, dial chest), humanoid android, round helper bot (single wheel, screen face), robot dog, giant mech, drone, AI assistant as floating orb | BP mech, Q4 mech, FL hover, VH | P1 (P0 for tech/AI explainers, which are common pages) |
| Aliens | little green man (big head, antennae), grey (big black eyes), blob alien, tentacle alien, one-eyed alien | BP small, FL, TN | P1 |
| Monsters | cute monster (Monsters Inc style: fur, horns, one eye), under-bed monster, closet monster, swamp monster, giant city monster (kaiju), slime | BP, FL, Q4 | P1 |
| Anthropomorphic (talking) animals | fox in waistcoat, lion king with crown, wise owl teacher with glasses, tortoise and hare, crow and fox, the lion and the mouse, monkey and crocodile (Panchatantra), cat in a lungi | **BP with animal head + animal feet/tail**; or Q4 that stands up | P0 (fable reels) |
| Living objects | talking phone (screen face), angry alarm clock (bell ears, legs), tea cup (cha-er cup) with face, pressure cooker, rickshaw, taka note, brick, kettle, lantern, chair, book, pencil, banana, mango, egg | **object + face kit + stick limbs** | P0 (ads, comedy and kids reels) |
| Abstract characters | virus / germ (spiky blob), bacteria, white blood cell (soldier), tooth, heart, brain, money/coin, emotion characters (anger red, sadness blue, Inside Out style), electricity, dengue mosquito, cholesterol, sugar cube, cigarette villain | FL blob + face + optional limbs | P0 (health, finance and explainer reels) |
| Mascots | brand-like mascots: a cow for milk, a smiling drop for water, a sun, a cloud, a tree | object/FL + face | P1 |
| Toys and dolls | teddy, doll (putul), toy car, kite (ghuri) with face | object + face | P2 |

**Living objects and abstract characters are one kit.** Every one is: a base shape (from the existing props kit or
a primitive), a **face kit** (eyes, brows, mouth shapes for lip-sync, cheeks, tears, sweat), and optional **noodle
limbs** (rubber-hose arms and legs with gloves and shoes). This single kit turns all 29 piece kinds and every
future prop into a possible character. Very high value for low cost.

---

## 4. Body plans and parametric rigs

Each plan is one skeleton with sliders and slots. In **3D** it is a three.js skinned mesh (or segmented primitives
with parented joints, which suits the toon style and avoids skinning). In **FC** and **ND** it is an SVG cutout rig
(parts as SVG groups with pivots, like Spine/DragonBones). In **SM** the plan is reduced to lines and circles on the
same joints. **The same joint names are used in all four styles**, so one motion clip drives all four.

### Shared parameters (all plans)

- Size: tiny, small, medium, large, giant (scale 0.15 → 4.0 of a person).
- Proportions: head ratio (chibi 1:1.5 → realistic 1:7), limb length, limb thickness, body length, neck length.
- Face kit: eye type (dot, round, almond, slit pupil, compound, glowing, none), eye count (1, 2, 3, many), brows,
  mouth (beak, snout, muzzle, fangs, jaw, sucker, none), lip-sync visemes, nose, cheeks, whiskers.
- Skin: solid, two-tone (belly lighter), stripes, spots, rosettes, patches, scales, feathers, fur tufts, shell
  plates, metallic, translucent (ghost), smoke, glow. Each skin is a palette plus a pattern texture per style.
- Accessories: collar, bell, saddle, crown, glasses, clothes (shared with the people kit), bag, rider seat.
- Motion style: weight (light/heavy), speed, bounce (cartoon squash-and-stretch), timidity vs aggression.

### Plan table

| Plan | Covers | Skeleton (joints) | Parameters and part slots | Motions needed |
|---|---|---|---|---|
| **BP biped** | people-like creatures, anthropomorphic animals, ghosts with legs, rakkhosh, robots, aliens, zombies, apes (with knuckle-walk), dinosaurs (theropod variant), penguins (short variant) | the existing person rig (hips, spine, chest, neck, head, shoulders, elbows, hands, hips, knees, feet) + tail chain + ear joints | head swap (human, animal heads from the head library), feet type (shoe, paw, hoof, claw, backward feet for petni), tail slot, wings slot, horns slot, extra-arms slot (2 or 4), hunch, arm length multiplier (petni's stretch) | all 30 existing acts + walk styles (shuffle, stomp, sneak, float-walk), knuckle-walk, theropod run (body horizontal), roar, grab, transform |
| **Q4 quadruped** | all four-legged mammals and reptiles; dragons; unicorn; pankhiraj; robot dog | spine (4–6), neck (2–4), head, jaw, 4 legs × (upper, lower, foot, toe), tail chain (3–8), ears (2) | body length, leg length, leg thickness, neck length, head shape (round, long snout, flat, trunk-head), ears (pointed, round, floppy, long, tiny), horns (none, short, curved, crescent, antlers, single spiral), tail (thin, tufted, bushy, curled, fan, stub, spiked), trunk chain, hump, mane, shell, hood (none), dewlap, udder | idle (breathe, tail swish, ear twitch), walk, trot, gallop/bound (cats and dogs use bound), sneak/stalk, pounce, sit, lie, sleep curl, graze/drink, sniff, scratch, roar/bark/moo head pose, rear up, charge/butt, kick, swim (dog-paddle), hop (frog/rabbit variant: legs folded) |
| **BW bird and winged** | all birds, bats, pterosaurs, insects with big wings (butterfly via IN), fairies (as add-on) | body, neck chain, head, beak/jaw, 2 wings × (shoulder, elbow, hand, feather fan), 2 legs × (thigh, shin, foot), tail fan | body roundness (chick ball → heron slim), neck length, leg length (pigeon → heron), beak (cone, hook, long, flat duck, big kingfisher, toucan), crest, comb/wattle, tail (short, fan, long streamers, peacock fan), wing type (rounded, pointed, membrane, feathered), wingspan | idle (head bob, blink), peck, hop, walk/waddle, take-off, flap fly, glide, soar circle, land, dive, perch, swim-float, preen, sing/caw, flock formation |
| **FS fish and serpent** | fish, snakes, eels, worms, dolphins, whales, crocodiles (with legs), mermaid lower body, Chinese dragon, caterpillar | spine chain of N segments (6–20), head, jaw, fins/flippers as slots | segment count, taper, body depth (flat eel → round puffer), head shape, fins (dorsal, pectoral, tail fork, crescent, fluke), hood (cobra), rattle, whiskers, optional 4 short legs (lizard/croc) | swim (sine wave down the spine), school, jump/breach, flop on land, slither (S-wave), coil, rear-and-strike, hood flare, lurk (eyes above water), death roll, crawl (lizard) |
| **IN insect and arachnid** | insects, spiders, crabs, scorpions, prawns, centipedes | head, thorax, abdomen, 6/8/10 legs (2–3 joints each), antennae (2), wings (0, 2, 4), mandibles, pincers, stinger tail | leg count, body segment sizes, wing type (clear, beetle elytra, butterfly patterned), antennae (thread, feathered, clubbed), glow abdomen (firefly), stripes (bee, wasp) | buzz hover, fly-zigzag, crawl (tripod gait), swarm (particles of the same rig), march in line, sting, bite, spin web, side-walk (crab), pinch, glow pulse, squash (comic) |
| **FL floater and blob** | ghosts, jinn, genie, slime, virus, germ, cell, aleya lights, emotions, clouds, spirits, AI orb, living object bases | a soft body with 4–8 deform handles (top, bottom, sides) + optional 2 noodle arms; tail point | silhouette (sheet ghost, teardrop, ball, spiky ball, cloud, smoke column), lower edge (ragged, tail, smoke, none), translucency, glow, outline wobble, spikes count | float bob, drift, swoop, phase in/out, stretch/squash, split, merge, pop, wobble, grow giant, emerge from lamp/smoke, chase |
| **TN tentacled** (composite: FL + chains) | octopus, squid, jellyfish, kraken, tentacle aliens, plant monsters, Medusa hair | body blob + N tentacle chains (2–10) | tentacle count, length, sucker skin, mantle shape | jet swim, tentacle curl/grab, ink burst, drift (jellyfish pulse), wrap |
| **MH multi-headed** (composite: any plan + extra neck/head slots) | hydra, multi-headed naga (Shesh nag), Ravana-like demon (avoid deity likeness), two-headed bird, Cerberus | extra neck chains on chest/shoulder | head count (2, 3, 5, 7, 10), heads can have independent face states | heads act independently (look, bite, argue) |
| **VH vehicle-like** (composite: object + face + wheels/legs) | talking car/rickshaw/bus/train/boat, mechs, robot on wheels, Thomas-style engines | rigid body + wheels/tracks/legs + face on front | wheel count, body from props kit, face placement (windscreen eyes, grille mouth) | drive, bounce, skid, honk-face, transform (car → robot) |

Two small extra plans are folded into the ones above rather than given their own rigs: **ape** is BP with long arms
and a knuckle-walk clip; **shell** (turtle, snail) is Q4 or FS with a shell slot and a "hide" clip.

### How a recipe looks (example)

```
royal_bengal_tiger: Q4 { size: large, bodyLen: 1.3, legLen: 0.9, head: round_big, ears: round_small,
  tail: thin_long, skin: stripes(orange, black, white_belly), face: {eyes: almond_amber, mouth: fangs},
  motion: {weight: heavy, gait: stalk} }
petni: BP { size: medium, limbLen: 1.4, feet: backward_bare, hair: long_loose_covering_face,
  outfit: white_sari, skin: pale_translucent(0.8), face: {eyes: glowing_red, mouth: wide_grin} }
angry_alarm_clock: object(clock) + face{brows: angry, mouth: shout} + noodle_legs(2) + noodle_arms(2)
```

### Motion library per plan (minimum clip count)

| Plan | Must-have clips (P0) | Nice-to-have (P1) | Count |
|---|---|---|---|
| BP | existing 30 acts + 4 gaits (shuffle, stomp, sneak, float) | transform, grab-stretch, roar, knuckle-walk, theropod run | ~40 |
| Q4 | idle, walk, run (gallop or bound), sit, lie/sleep, eat/graze, sound pose, pounce/charge | rear, swim, hop, stalk, scratch, shake-dry, beg, roll over | ~16 |
| BW | idle, peck, hop/walk, take-off, fly, glide, land, perch, sound pose | dive, swim-float, preen, fan-display, flock | ~14 |
| FS | swim, idle drift, jump, flop, slither, coil, strike | hood flare, lurk, death roll, crawl | ~11 |
| IN | crawl, fly/buzz, swarm, idle | sting, side-walk, web, squash | ~8 |
| FL | float bob, drift, swoop, phase in/out, squash-stretch | split/merge, emerge, grow, pop | ~9 |
| TN | drift/pulse, grab | jet, ink | ~4 |
| VH | drive, stop-bounce, honk | transform | ~4 |

Many Q4 clips can be **procedural** (gait generator from leg count, leg length and speed: walk/trot/gallop phase
offsets), which is how the engine can avoid hand-animating every animal. FS swimming and slithering is entirely
procedural (sine wave along the chain). FL is procedural (noise bob + deform). So the hand-authored clip budget is
mostly BP (already exists) and a few Q4/BW signature moves.

---

## 5. Minimal set for about 95% coverage

### 5.1 What Bangla reels and kids' fables actually use

Counting the creatures in the main fable and folk sources (Panchatantra and Hitopadesha: about 25 recurring animals;
Aesop: about 40; Jataka: about 30; Thakurmar Jhuli: about 15 beings; Tuntunir Boi: about 20), plus Bangladeshi
Facebook horror, comedy, health and religious-story pages, gives about **150 distinct creatures**. By plan:

| Plan | Share of creature appearances (estimate) | Examples |
|---|---|---|
| Q4 | ~35% | cow, goat, dog, cat, tiger, jackal, lion, deer, rabbit, horse, elephant, mouse, tortoise |
| BP (incl. anthropomorphic, ghosts with bodies, rakkhosh, robots, apes) | ~25% | petni, shakchunni, rakkhosh, monkey, talking-animal fables, zombie |
| BW | ~15% | crow, hen, duck, pigeon, parrot, owl, doel, Tuntuni, byangoma |
| FL (ghosts, jinn, genie, germs, emotions) | ~10% | bhoot, jinn, virus, aleya |
| FS | ~7% | hilsa, rui, snake, crocodile, dolphin |
| IN | ~4% | mosquito, bee, ant, cockroach, firefly |
| Object + face | ~3% (higher in ads/explainers) | talking phone, tea cup, money |
| TN, MH, VH | ~1% | octopus, multi-headed snake, talking rickshaw |

**So 6 core plans (BP, Q4, BW, FS, IN, FL) + the object-face kit reach about 99% of appearances; TN, MH, VH are
cheap composites on top.** "95% of creatures" is mostly limited by parts and skins, not plans.

### 5.2 Minimal part library

| Library | Items (count) | P0 items |
|---|---|---|
| Heads (Q4, BP-animal) | 30 | cow, goat, dog, cat/tiger (big cat), jackal/fox, horse, elephant, mouse, rabbit, monkey, lion, deer, crocodile snout, frog, bear |
| Bird heads + beaks | 14 | crow, hen, duck, pigeon, parrot, owl, small songbird |
| Ears | 10 | pointed, round, floppy, long (rabbit), big (elephant), tiny, none |
| Horns / antlers | 10 | short cow, crescent buffalo, goat, ram curl, antlers, unicorn spiral, demon, rakkhosh |
| Tails | 14 | thin, tufted, bushy, curled, stub, fan (bird), long streamer, spiked, fish fork, fluke, scorpion |
| Wings | 8 | feathered round, feathered pointed, bat membrane, insect clear, butterfly, angel/pari, beetle |
| Legs / feet | 12 | hoof, paw, claw, bird foot, webbed, human, backward human, flipper, insect, noodle |
| Fins | 6 | dorsal, pectoral, forked tail, crescent, fan, whale fluke |
| Mouths and faces | 30 | beak types, muzzle, fangs, smile, roar, toothless, sucker, monster grin, visemes |
| Eyes | 15 | dot, round toon, almond, slit, glowing, compound, cyclops, button, angry, sad |
| Extras | 30 | mane, hump, trunk, hood, shell, comb/wattle, crest, whiskers, beard, dewlap, spikes, antennae, pincers, tentacle |
| Hair (folklore) | 6 | long loose over face, wild white, matted, flame, smoke |
| Ghost bodies | 10 | sheet, teardrop, smoke column, ragged sari, wisp, orb |
| Object face kit | 1 kit | eyes + brows + mouth visemes + noodle limbs |
| Skins/patterns | 40 | solid, belly two-tone, stripes, spots, patches, scales, feathers, fur, shell, metal, translucent, glow, smoke |
| **Total** | **~230 parts, 40 skins** | about 110 are P0 |

### 5.3 Permutation estimate

- Q4 alone: 30 heads × 10 ears × 10 horns × 14 tails × 4 body builds × 5 sizes × 40 skins ≈ **33.6 million** raw
  combinations. Most are nonsense; plausible named animals ≈ 120, plausible fantasy hybrids ≈ thousands.
- All plans together: **tens of millions** of raw combinations; with the "plausible" filter (a recipe book of ~250
  named creatures plus AI-designed hybrids within rules), the engine has about **250 recognisable creatures on day
  one**, each in about **10–40 skin and size variants**, so **2,500–10,000 distinct-looking creatures**.
- Times 4 art styles, the same recipe renders four ways at no extra design cost.
- Freshness comes from variation per reel: a dog in one reel is a tan deshi dog with a torn ear; in the next it is a
  black dog with a collar. Seed the variant from the reel id so recurring characters stay consistent inside a reel.

### 5.4 Build order recommendation

1. **Face kit + object characters** (cheapest, unlocks living objects, germs, emotions, mascots). P0.
2. **Q4 rig + procedural gait** + 15 P0 heads → cow, goat, dog, cat, tiger, jackal, rabbit, mouse, elephant, horse,
   deer, lion, frog, tortoise, monkey (on BP). P0.
3. **BW rig** + crow, hen, chick, duck, pigeon, parrot, owl, doel. P0.
4. **Ghost pack on FL + BP thin**: bhoot, petni, shakchunni, skondhokata, mechho bhoot, jinn, genie, nishi shadow.
   P0 (Bangladeshi horror reels are a large genre).
5. **FS rig**: hilsa, rui, snake/cobra, crocodile (with legs). P0.
6. **IN rig**: mosquito, fly, ant, bee, cockroach, firefly as swarm-capable. P0/P1.
7. Composites: winged horse, dragon, mermaid, unicorn, multi-head, vehicles. P1/P2.

---

## 6. Sources: open-licence creature assets and rigs

Licences change; recheck at download time and record the licence per file in the asset manifest.

| Source | What it offers for creatures | Licence | Fit |
|---|---|---|---|
| **Quaternius** (quaternius.com, itch.io, OpenGameArt) | low-poly animated animal packs: farm animals (cow, horse, pig, llama, pug and others with walk/run/idle/jump/death), "animated animals" (wolf, eagle, dog, cat, piranha), Ultimate Animated Animals, Ultimate Monsters, fish, dinosaurs packs | **CC0** (public domain; no attribution needed) | Best match for Toon World 3D: low-poly, already rigged, glTF/FBX/Blend. Use as reference and as rigs to re-skin with toon shading. |
| **Kenney** (kenney.nl) | 2D Animal Pack (round flat animal heads), Cube Pets, Mini characters, monster and robot 2D parts, "Toon Characters" | **CC0** | Animal Pack heads map well to FC style; monster builder parts useful for the FL/BP monster kit. |
| **Poly Pizza** (poly.pizza) | thousands of low-poly models incl. many animals and creatures (Google Poly archive + Quaternius + others) | **per model: CC0 or CC-BY 3.0** (attribution needed for CC-BY) | Good for gaps; filter CC0 only to avoid credit lines on reels. Many are unrigged. |
| **OpenGameArt** | sprites and 3D creatures, many by Quaternius | per asset: CC0, CC-BY, CC-BY-SA, GPL | Filter CC0/CC-BY; avoid SA/GPL for simplicity. |
| **Mixamo** (Adobe) | auto-rigger and big clip library | free with Adobe account; royalty-free use in projects, but no redistribution of raw files | **Humanoid only**: usable for BP creatures (rakkhosh, zombie, robot, anthropomorphic animals), not for Q4/BW. Clips can be baked into our own format. |
| **Blender Rigify** (built into Blender) | metarigs for human, **horse, cat, wolf, bird, shark** and basic quadruped; generates control rigs | Blender and Rigify are GPL; **rigs and renders you make are yours** (GPL does not cover output) | The right tool to build our own Q4, BW and FS master rigs once in Blender and export to glTF. The user offered to install Blender. |
| Blender Auto-Rig Pro, Cascadeur | quadruped auto-rig; physics-assisted animation | paid / freemium (Cascadeur free tier with limits) | Optional; not needed if Rigify + procedural gaits suffice. |
| **DragonBones** | 2D skeletal animation editor + runtimes (JS/Pixi) | runtimes **MIT**; editor free but no longer maintained | Format reference for FC/ND cutout rigs; safe to read and to borrow ideas. |
| **Spine** (Esoteric Software) | best-in-class 2D skeletal tool; example creatures (raptor, dragon, goblins, spineboy) | **commercial**: runtimes need a Spine licence for whoever distributes them; examples not free to reuse | Study only. Do not ship Spine runtimes or example art without buying a licence. Our SVG engine already does cutout rigs, so not needed. |
| Smithsonian 3D, Sketchfab CC0 filter | scanned real animals and fossils | Smithsonian open access is CC0; Sketchfab per model | Reference for silhouettes and proportions; too detailed to use directly. |
| Wikimedia Commons, Biodiversity Heritage Library | public-domain natural history illustrations, old Thakurmar Jhuli illustrations (1907, by the author; public domain) | PD / CC | Style reference for folklore beings and Bangladeshi species. |
| Google Fonts Noto Emoji / OpenMoji / Twemoji | animal and creature emoji vectors | OpenMoji CC-BY-SA 4.0; Twemoji CC-BY 4.0; Noto Emoji OFL/Apache | Good silhouettes for ND and SM styles; check SA obligations before copying (OpenMoji). |

Recommended path given "near-zero cost per video" and "no image models": build the **six core rigs once in Blender
with Rigify** (3D), mirror the same joint names as SVG cutout rigs (FC/ND) and as line rigs (SM); take shapes and
clips from **CC0 Quaternius and Kenney** as starting points; generate parts procedurally where possible (horns,
tails, fins, tentacles are all parametric curves). Avoid CC-BY-SA and Spine assets.

---

## 7. Gaps and open questions for the master map

- The current "Things designed by AI from primitive parts" has no skeleton: creatures cannot walk or fly properly.
  This is the largest single creature gap.
- Lip-sync on animals: talking-animal fables need mouth visemes on beaks and muzzles (face kit must work on any head).
- Riders and mounts: person on horse, elephant, tiger (Bonbibi), rickshaw-puller with cow cart; needs a mount socket
  on Q4.
- Crowds of creatures: flocks, schools, swarms, herds need one rig instanced many times with offset clips.
- Interaction clips with people: pet, feed, milk a cow, ride, be chased, be bitten, catch fish with net.
- Transformation: shape-shifters (rakkhoshi queen, nagin, werewolf) need a "swap skin with smoke/flash" effect,
  which the effects kit already has.
- Cultural care list (pig, deities, religious beings) should live in the AI prompt rules, not only in this doc.
