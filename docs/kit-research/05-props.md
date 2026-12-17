# 05 — Props, objects and vehicles

Research only. This file maps every object a Bangla/English 9:16 story reel may need to show, hold, sit on, ride or
break. Today the engine has **6 held items** (phone, book, cup, money, bag) and **29 piece kinds**, so the same chair,
lamp and rickshaw recur. The aim here is a prop catalogue that is (a) wide enough for any era and story and (b) built
from **shared parts and states**, so a few hundred kit pieces give thousands of distinct-looking objects in all four
styles (Toon World 3D, Flat Cartoon, Stickman, Notebook Doodle).

## How to read the tables

- **Parts**: the primitive parts the prop is assembled from (see the grammar in section 10). A prop whose parts are all
  shared parts is cheap: it needs a recipe, not a model.
- **States**: visual states a script may ask for (open/closed, on/off, full/empty, broken, wet, steaming...).
- **Interact**: interaction points. `H1` held in one hand, `H2` held in two hands, `Sit`, `Lie`, `Ride`, `Wear`,
  `Push`, `Pull`, `Tap` (screens and switches), `Pour`, `Eat`, `Throw`, `Open`.
- **Era tags**: `anc` ancient/myth, `med` medieval/Mughal/Sultanate, `col` colonial (1757–1947), `pak` 1947–1971,
  `71` Liberation War, `80s`, `90s`, `00s`, `now` (2010s–today), `fut` future/sci-fi, `any` timeless. Class tags:
  `vil` village, `city`, `poor`, `mid`, `rich`.
- **Priority**: **P0** needed for most Bangla reels, **P1** common, **P2** niche.

Bangla names are given in Latin script, matching what scripts and the AI planner will produce.

---

## 1. Household

### 1a. Furniture by room, era and class

| Item | Parts | States | Interact | Era / class | Pri |
|---|---|---|---|---|---|
| Chouki (low wooden plank bed) | slab + 4 short legs | bare, with kantha/mat, with pillow | Sit, Lie | any, vil/poor-mid | P0 |
| Khat (rope or wooden cot) | frame + 4 legs + woven/plank top | bare, with bedding, with mosquito net | Sit, Lie | any, vil | P0 |
| Palonko (carved four-poster bed) | box + 4 posts + headboard + canopy | made, messy, net down/up | Sit, Lie | col–now, rich | P1 |
| Modern bed (box bed) | box + headboard + mattress | made, messy, occupied | Sit, Lie | 90s–now, city | P0 |
| Mosquito net (moshari) | cloth box on 4 strings | hung, tucked, rolled | (around bed) | any | P1 |
| Sofa set (3+1+1) | box seat + back + arms + cushions | neat, cushion askew, covered with cloth | Sit (3 seats) | 80s–now, mid | P0 |
| Divan / settee | slab + back + bolsters | — | Sit, Lie | col–90s | P2 |
| Almirah (steel Godrej-style) | tall box + 2 doors + mirror | closed, open, locked, ransacked | Open, hide-in | pak–now | P0 |
| Wooden almirah / wardrobe | tall box + doors + carving | closed/open | Open | col–now | P1 |
| Showcase (glass cabinet with crockery) | box + glass doors + shelves + plates | full, empty, broken glass | Open | 80s–now, mid | P0 |
| Dressing table (with mirror) | box + drawers + oval mirror + stool | clean, cluttered, mirror cracked | Sit (stool), look-in | 80s–now | P1 |
| Plastic chair (RFL style) | moulded seat + back + 4 legs | upright, stacked, tipped | Sit | 90s–now, all | P0 |
| Mora (cane/bamboo stool) | hourglass cylinder + round top | upright, tipped | Sit | any, vil | P0 |
| Piri / pidi (low wooden seat) | slab + 2 runners | — | Sit (floor-height) | any, vil | P1 |
| Wooden chair (hatol chair) | seat + back + arms + 4 legs | — | Sit | col–now | P0 |
| Easy chair / arm chair (aram kedara) | slanted frame + cloth sling | — | Sit, recline | col–90s | P2 |
| Rocking chair | chair + curved runners | rocking | Sit | any | P2 |
| Office/swivel chair | seat + back + 5-star base | spinning | Sit | 90s–now | P1 |
| Dining table + chairs | slab + 4 legs + n chairs | set, eaten, messy | Sit, Eat | 80s–now | P0 |
| Reading table (porar table) | slab + 4 legs + drawer | books stacked, lamp | Sit-at | any | P0 |
| Tea table / centre table | low slab + legs | with cups, with newspaper | — | 80s–now | P1 |
| Alna (bamboo clothes rail) | bamboo bar on strings | with clothes, empty | hang | any, vil | P1 |
| Clothesline | rope + clothes | flapping, empty | hang | any | P1 |
| Trunk / tin box (under bed) | box + lid + latch | closed, open, locked | Open, sit-on | col–90s | P1 |
| Shinduk (wooden chest) | box + lid + metal bands | closed/open/treasure | Open | med–col | P2 |
| Shelf / bookshelf | frame + n shelves | full, sparse, toppled | take-from | any | P0 |
| Mirror (wall) | frame + glass | clean, cracked, ghost reflection | look-in | any | P1 |
| Wall clock | disc + hands | time set, stopped, falling | — | col–now | P0 (exists) |
| Calendar | sheet + pages | page flip | — | any | P0 (exists) |
| Framed photo / portrait | frame + picture slot | straight, crooked, garlanded (deceased) | — | any | P0 (exists) |
| Jainamaz (prayer mat) | rug + pattern | laid, rolled | Kneel | any | P0 |
| Pati / madur (woven floor mat) | rug + weave | laid, rolled | Sit, Lie | any, vil | P0 |
| Kantha (quilt) | cloth + stitch pattern | folded, spread, over person | Lie-under | any | P1 |
| Pillow / bolster | soft box/cylinder | — | Lie, throw | any | P1 |
| Curtain | cloth panel + rod | open, closed, blowing | Pull | any | P1 |
| Door (wooden / tin / grill) | slab + frame + latch/handle | open, closed, locked, knocked, broken | Open, knock | any | P0 (exists) |
| Window with grill | frame + bars + shutters | open, closed, rain-streaked | look-out | any | P0 (exists) |
| Ceiling fan | hub + 3 blades + rod | off, spinning, wobbling, falling | — | pak–now | P0 |
| Table fan / pedestal fan | base + pole + cage + blades | off, on, oscillating | — | 80s–now | P1 |
| Hand fan (haat pakha, palm leaf) | handle + disc/leaf | still, fanning | H1 | any, vil | P0 |

### 1b. Kitchen

| Item | Parts | States | Interact | Era / class | Pri |
|---|---|---|---|---|---|
| Mati'r chula (clay stove) | U-shaped mound + fire hole | cold, lit (fire+smoke), with pot | squat-at, blow | any, vil | P0 |
| Gas stove (2-burner) | slab + 2 burner rings + knobs | off, flame on, boiling over | Tap knob | 90s–now | P0 |
| Gas cylinder (LPG) | cylinder + valve | standing, leaking (hiss), exploding | Lift | 00s–now | P1 |
| Kerosene stove (Nutan stove) | tank + pump + burner | off, lit, flaring | pump | pak–90s | P2 |
| Rice cooker | cylinder + lid + light | off, cooking (steam), done | Open | 00s–now | P1 |
| Pressure cooker | pot + locking lid + whistle | quiet, whistling (steam jet), exploding | Open, Lift | 80s–now | P0 |
| Hari (clay/aluminium pot) | rounded bowl | empty, full, steaming, broken | H2, Lift | any | P0 |
| Patil / dekchi (aluminium cooking pot) | cylinder + rim | empty, full, steaming | H2, Pour | any | P0 |
| Korai (wok) | shallow bowl + 2 ear handles | empty, frying (sizzle), on fire | Stir | any | P0 |
| Khunti / spatula, hata (ladle) | handle + head | — | H1, Stir | any | P0 |
| Bothi (Bengali floor blade) | wooden plank + curved upright blade | idle, cutting fish/veg | sit-on-plank, cut | any | P0 |
| Knife (chhuri) | handle + blade | clean, bloody (cartoon red avoided) | H1 | any | P1 |
| Sil-pata + nora (grinding stone) | flat slab + roller stone | idle, grinding (paste) | kneel, roll | any, vil | P1 |
| Hamandista (mortar and pestle) | cup + pestle | pounding | H1 | any | P2 |
| Dheki (rice-husking foot lever) | long beam + pivot + pestle | up, down (loop) | step-on | col–80s, vil | P2 |
| Kolshi (water pitcher, clay or brass) | rounded jar + neck | empty, full, on hip, broken | carry-hip, Pour | any | P0 |
| Water filter / jar (20 L) | cylinder + tap | full, empty | Pour | 00s–now | P1 |
| Tube well (chapakol) | pipe + handle + spout | idle, pumping (water gush) | Pump | pak–now, vil | P0 |
| Tiffin carrier (stacked dabba) | 3 cylinders + clip handle | closed, opened stack | H1, Open | col–now | P1 |
| Plate (thala) steel/china | disc + rim | clean, food, eaten, broken | H1, Eat | any | P0 |
| Bowl (bati) | half-sphere | full, empty | H1 | any | P0 |
| Glass (glass) | cylinder | full, empty, spilled, shattered | H1, Drink | any | P0 |
| Cha-er cup + saucer | cup + handle + disc | steaming, empty, spilled | H1, Drink | any | P0 (cup exists) |
| Clay tea cup (bhar) | small tapered cup | full, smashed after drinking | H1, Throw | col–now | P1 |
| Kettle / teapot | pot + spout + handle + lid | steaming, whistling | Pour | col–now | P1 |
| Jug / mug (bathroom-style plastic) | cylinder + handle | full/empty | Pour | any | P1 |
| Fridge | tall box + 1–2 doors | closed, open (light glow), empty, full | Open | 80s–now | P0 (exists) |
| Spice tray / jars | small cylinders | — | — | any | P2 |
| Rice sack (chaler bosta) | soft sack + tie | full, empty, split | Lift (H2), carry-shoulder | any | P1 |
| Basket (jhuri, dala, kula winnow) | woven bowl / flat tray | empty, full of rice/fruit | H2, carry-head | any, vil | P0 |
| Matchbox | box + drawer + match | closed, striking, lit match | H1 | col–now | P1 |
| Broom (jharu, shola/phool jharu) | handle/bundle | sweeping | H2 | any | P0 |

### 1c. Bathroom and washing

| Item | Parts | States | Interact | Era | Pri |
|---|---|---|---|---|---|
| Bucket (balti) + mug | cylinder + handle | full, empty, tipped | Lift, Pour | any | P0 |
| Bodna (lota, spouted water pot) | jar + spout | full/empty | H1, Pour | any | P1 |
| Basin + tap | bowl + tap | dry, running | Tap | 80s–now | P1 |
| Commode / squat pan | bowl shapes | — | (off-screen mostly) | any | P2 |
| Shower | head + pipe | off, running | — | 90s–now | P2 |
| Soap, toothbrush, toothpaste | small box / stick | foaming | H1 | any | P1 |
| Towel / gamchha | cloth strip | hung, on shoulder, wiping | Wear (shoulder), H1 | any | P0 |
| Pond ghat steps (outdoor bath) | stepped slab | dry, wet | Sit | any, vil | P1 (place) |
| Washing: kapor kachar pathar (beating stone), clothes pile | slab + cloth | slapping | — | vil | P2 |
| Washing machine | box + round door | idle, spinning, foaming overflow | Open | 00s–now | P2 |

### 1d. Electronics and appliances (by era)

| Item | Parts | States | Interact | Era | Pri |
|---|---|---|---|---|---|
| Radio (valve/transistor) | box + speaker grill + dial + antenna | off, on (music notes), crackle | Tap knob, carry | pak–90s | P0 (71, nostalgia) |
| Cassette player / two-in-one | box + 2 speakers + tape door | playing, tape tangled | Tap | 80s–00s | P1 |
| CRT TV with antenna | deep box + screen + rabbit ears | off, static/snow, on with show, roof antenna turning | Tap | 80s–00s | P1 |
| Flat TV (LED) | thin slab + stand/wall | off, news, cricket, drama | remote | 00s–now | P0 (exists) |
| TV remote | stick + buttons | — | H1, Tap, throw | 90s–now | P1 |
| VCR / DVD player | flat box | — | — | 80s–00s | P2 |
| Computer (CRT desktop) | monitor box + tower + keyboard | off, on, error screen | Tap | 90s–00s | P1 |
| Laptop | 2 slabs hinged | closed, open-lit, cracked | Open, Tap | 00s–now | P0 |
| Mobile phones by era: Nokia 1100 (keypad), flip phone, Symbian, smartphone, foldable | slab + screen + keypad variants | ringing, lit, cracked, dead battery | H1, Tap, to-ear | 00s→now | P0 (smartphone exists) |
| Landline (rotary/push-button) | base + handset + cord | ringing, off-hook | H1, to-ear | col–00s | P1 |
| Charger + power bank | brick + cable | plugged, unplugged | — | 00s–now | P2 |
| Electric bulb (hanging) | bulb + wire | off, on, flickering, fused | pull-string | pak–now | P0 |
| Tube light | bar + holder | off, on, flickering (horror) | switch | 70s–now | P0 |
| LED / CFL bulb | bulb variant | on/off | — | 00s–now | P1 |
| Switchboard | plate + switches | on/off, sparking | Tap | pak–now | P1 |
| Kupi (kerosene wick lamp) | small can + wick | lit, out, smoky | H1 | any, vil | P0 |
| Hurricane lantern (harikane) | base + glass chimney + cage + handle | lit, dim, out | H1 (handle), hang | col–now, vil | P0 |
| Candle (mombati) | cylinder + flame | lit, melted, blown out | H1 | any | P0 |
| Prodip (clay diya) | small dish + flame | lit, row of lamps | place | any (Diwali, puja) | P1 |
| Torch / flashlight | cylinder + lens | off, beam | H1, beam-aim | pak–now | P0 |
| Rechargeable lamp / emergency light | box + LED panel | on/off | H1 | 00s–now | P2 |
| IPS / UPS unit | box + LED | humming, beeping (loadshedding) | — | 00s–now | P1 |
| Generator | box + exhaust | running (noise, smoke) | pull-start | 90s–now | P2 |
| AC (split) | wall box + louvres | off, cold air (wind fx), dripping | remote | 00s–now | P1 |
| Iron (clothes) | wedge + handle | cold, hot (steam), burn mark | H1 | col–now | P2 |
| Sewing machine (home) | see 4 | — | — | — | P1 |
| Camera (film / DSLR) | box + lens | flash | H2, aim | any | P1 |
| CCTV camera | cylinder on bracket | red light | — | now | P2 |
| Router (wifi) | box + antennas + lights | blinking | — | now | P2 |

---

## 2. Food and drink

Every food prop shares a **container + content** split: the container (plate, bowl, leaf, paper cone, glass) is a shared
part; the content is a small shape set with a colour. States are universal: **whole, half-eaten, finished (crumbs),
steaming, spilled, burnt, rotten (flies)**. Hands interact with food through `Eat` (to mouth), `Hold` and `Share`.

### 2a. Bengali food first

| Item | Parts / content shape | Container | States | Occasion | Pri |
|---|---|---|---|---|---|
| Bhaat (rice) | white mound | plate, hari | steaming, eaten, spilled | daily | P0 |
| Dal | yellow liquid | bowl | steaming | daily | P0 |
| Torkari / bhaji (curry, veg) | lumpy orange/green | bowl, plate | steaming | daily | P0 |
| Maachh-bhaat (fish curry rice) | rice + fish piece | plate | eaten, bones-only (comic) | daily | P0 |
| Ilish (hilsa, whole/cut, fried, shorshe ilish) | silver fish shape, steak | plate, market tray | raw, fried, curry, stolen by cat | Pohela Boishakh | P0 |
| Rui / katla fish (whole) | fish body | basket, bothi | flopping (alive), cut | market, kitchen | P0 |
| Shutki (dried fish) | thin strips | hanging line | — | coastal | P2 |
| Chingri (prawn) | curved body | plate | — | — | P1 |
| Murgi (chicken curry, roast) | drumstick/leg | plate | — | feast | P1 |
| Gorur mangsho (beef curry) | brown chunks | bowl | — | Eid | P1 |
| Biryani / kacchi | rice mound + meat + potato | plate, deg (big pot) | steaming, big-pot reveal | wedding, Eid | P0 |
| Tehari, polao, khichuri | rice-mound variants | plate | steaming | rainy day (khichuri) | P1 |
| Egg (dim) — boiled, bhaji, omelette | oval / disc | plate | cracked, frying | daily | P0 |
| Panta bhaat + onion + chilli | rice in water | clay bowl | — | Boishakh, village | P1 |
| Ruti / porota | flat disc | plate, stack | rolling, on tawa | breakfast | P0 |
| Luchi + alur dom | puffed disc + potato | plate | puffing | festive | P1 |
| Fuchka | hollow ball + tamarind water | leaf/plate | burst, spicy (steam ears) | street food | P0 |
| Chotpoti | yellow-pea mix + egg | bowl | — | street food | P0 |
| Jhalmuri | puffed rice + spice | paper cone (thonga) | spilled | street, train | P0 |
| Singara | triangle pastry | paper bag, plate | bitten, steaming | tea stall | P0 |
| Samosa | flat triangle | plate | — | tea stall | P0 |
| Piyaju, beguni, alur chop (fritters) | small blobs | oil korai, plate | frying | iftar, stall | P0 |
| Iftar spread (chola, muri, jilapi, dates, sherbet) | combination recipe | big bowl, tray | — | Ramadan | P0 |
| Jilapi | orange spiral | plate, frying | dripping syrup | iftar, fair | P0 |
| Mishti: roshogolla, chomchom, kalojam, sondesh, mishti doi | ball/cylinder/clay pot | hari, box, clay pot | dripping, stolen | celebration, good news | P0 |
| Mishti box (sweet shop box) | box + string | closed, opened | H1, Give | good news | P0 |
| Pitha: bhapa, chitoi, puli, patishapta | discs, dumplings | plate, kula | steaming, winter | winter fair | P1 |
| Payesh / firni / semai | creamy bowl | bowl | — | Eid, birthday | P1 |
| Halim | brown bowl | bowl | — | Ramadan | P2 |
| Kabab, chap, naan | skewer, flat meat | plate | grilling smoke | night food street | P1 |
| Pan (betel leaf) + supari | folded leaf | pandan box | chewing (red lips) | elders | P1 |
| Fruit: aam (mango), kathal (jackfruit), lichu, kola, narkel (coconut), dab (green coconut), jam, peyara (guava), tal, anaras | shape library (sphere, oval, spiky giant) | basket, tree | whole, cut, peel, rotten | summer, market | P0 |
| Muri / chira / khoi (puffed/flat rice) | grain heap | bowl, sack | — | snack | P1 |
| Cha (milk tea, red tea, lebu cha) | liquid in cup | cup, bhar, flask | steaming, spilled, cold | daily, adda | P0 |
| Tea flask (thermos) | cylinder + cap | — | Pour | stall, office | P1 |
| Lassi, borhani, sherbet, akher rosh (sugarcane juice) | glass liquids | glass, jug | — | summer, wedding | P1 |
| Dabbing coconut water (dab) | green ball + straw | — | sipping | summer | P1 |
| Coke / soft-drink bottle, water bottle | bottle + cap | full, empty, crushed, fizz | H1, Drink | 80s–now | P0 |
| Chips packet, biscuit packet, chocolate | flat bag/box | sealed, torn, crumbs | H1, Eat | now | P1 |
| Birthday cake | cylinder layers + candles | lit, blown, smashed in face | cut | now | P0 |
| Medicine strip / bottle | flat strip / bottle | — | H1, swallow | any | P1 |

### 2b. World food (for non-Bangla stories)

| Group | Items | Pri |
|---|---|---|
| Fast food | burger, pizza (slice, box), fries, hotdog, noodles cup, fried chicken bucket, sandwich | P1 |
| East Asia | sushi, ramen bowl, dumplings, chopsticks, rice bowl, bento | P2 |
| West | bread loaf, croissant, cheese wedge, steak, spaghetti, salad, apple, cookies, cereal bowl, milk carton | P1 |
| Middle East | dates, khejur box, shawarma, hummus, kebab, Arabic coffee pot (dallah) | P1 (Islamic history) |
| Fantasy food | glowing potion-fruit, giant drumstick (cartoon meat-on-bone), magic apple, enchanted bread | P1 |
| Drinks | coffee mug, wine glass/goblet (no alcohol branding; use for kings), milk glass, juice box | P1 |
| Ancient | clay jars, flatbread, fruit platters, goblets | P2 |

---

## 3. School and office

| Item | Parts | States | Interact | Era | Pri |
|---|---|---|---|---|---|
| Textbook / notebook (khata) | box (thin) + cover colour | closed, open, flipping pages, torn | H1, H2, Read | any | P0 (book exists) |
| Stack of books | n boxes | neat, toppling | carry-H2 | any | P1 |
| Exam paper / answer script | sheet + lines + marks | blank, written, red-marked "0"/"A+" | H2, Read | any | P0 |
| Report card / result sheet | card + grade text | pass, fail, golden A+ | H2, show | any | P0 |
| Admit card, certificate | sheet + seal | — | H2 | any | P1 |
| Blackboard / whiteboard | slab + frame + chalk tray | blank, written (text slot), erased | Write | any | P0 (exists) |
| Chalk / duster / marker | stick / block | — | H1, Throw (teacher throws duster) | any | P1 |
| Bench + desk (school) | long seat + long desk | — | Sit (2–4 seats) | any | P0 (bench exists) |
| School bag (backpack) | soft box + 2 straps | closed, open, spilling | Wear-back, H1 | any | P0 (bag exists) |
| Pen, pencil, eraser, scale (ruler), geometry box, sharpener | sticks / boxes | — | H1, Write, chew | any | P0 (pen) |
| Slate + khori (chalk slate) | slab + frame | written | H2 | col–80s, vil | P2 |
| Globe, map (wall) | sphere on stand / sheet | spinning | spin | any | P1 |
| Teacher's cane (bet) | thin stick | — | H1, swing (comic, not violent) | col–90s | P1 |
| Bell (school ghonta) | metal plate / hand bell | ringing | strike | any | P1 |
| ID card + lanyard | card + strap | — | Wear (neck) | 00s–now | P1 |
| Office files (folder, red-tape file stack) | flat boxes + string | tall pile, falling | carry-H2 | any | P0 |
| Desktop computer, printer, photocopier | box set | printing (sheet out), jam | Tap | 90s–now | P1 |
| Stapler, rubber stamp, ink pad | small boxes | stamping | H1 | any | P1 |
| Office desk + nameplate | desk + small sign | — | Sit-at | any | P0 (desk exists) |
| Telephone (office), intercom | see 1d | — | — | — | P1 |
| Briefcase | box + handle + latches | closed, open (cash/papers) | H1, Open | col–now | P1 |
| Taka notes (by denomination: 10, 20, 50, 100, 500, 1000) | flat rect + colour | single, fanned, bundle, flying | H1, Give, count | now | P0 (money exists) |
| Old taka / paisa / British rupee coins | discs | — | H1, flip | col–80s | P2 |
| Coins (poisha, 1/2/5 taka) | discs | stack, dropping, rolling | H1 | any | P1 |
| Wallet / purse (manibag) | folded box | open, empty, stolen | H1, pocket | any | P0 |
| Cash bundle / suitcase of money | stacked boxes | — | — | crime, comedy | P1 |
| Cheque / bank slip | slip | signed, bounced (stamp) | H1 | pak–now | P2 |
| Mobile banking (bKash/Nagad style SMS/app screen) | phone screen UI | sending, received, "insufficient balance" | Tap | 10s–now | P0 (as screen) |
| Savings box (matir bank, clay piggy) | clay pot with slit | full, smashed | H1, smash | any | P1 |
| Gold jewellery box | box + lid + glow | — | Open | any | P1 |
| Lottery ticket / prize bond | slip | winning, losing | H1 | any | P2 |
| Passport, visa, plane ticket | small booklet / card | stamped | H1 | now (probashi stories) | P1 |

---

## 4. Tools and trade items

| Trade | Items (parts) | States | Interact | Era | Pri |
|---|---|---|---|---|---|
| Farmer | langol (wooden plough), joyal (yoke), kaste (sickle), kodal (hoe), mai (leveller), seed basket, paddy bundle (aati), thresher, power tiller, shallow-machine (irrigation pump), scarecrow (kaktarua) | idle, working loop, harvest piled | H2, Push (plough), carry-shoulder | anc–now | P0 (plough, sickle, hoe, paddy bundle), P1 others |
| Fisherman | jaal (throw net, cast net), kholui (fish basket on waist), borshi (rod + hook), polo (bamboo trap), fishing boat (see 7) | net thrown (circle spread), net full | Throw, Wear (waist), H2 | any | P0 (net, rod), P1 |
| Boatman | boitha (oar), lagi (bamboo pole), rope, anchor | rowing loop | H2 | any | P0 |
| Carpenter | saw, hammer, chisel, plane (randa), nail, wood plank, measuring tape | sawing, hammering | H1/H2 | any | P1 |
| Tailor | sewing machine (Singer pedal: table + head + treadle + wheel), scissors, measuring tape (neck), cloth roll, thread spool | stitching (needle bob, pedal) | Sit-at, pedal | col–now | P1 |
| Barber | razor, scissors, comb, chair, mirror, shaving brush + foam bowl, cape | shaving | H1 | any | P1 |
| Cobbler (muchi) | shoe last, awl, polish box, brush | — | Sit-on-ground | any | P2 |
| Potter (kumar) | potter's wheel, clay pots, kiln | spinning, wet clay | Sit-at, shape | any | P2 |
| Weaver | handloom (tant), shuttle, jamdani cloth | weaving loop | Sit-at | any | P2 |
| Blacksmith | anvil, hammer, tongs, glowing metal, bellows | sparks | H1 | anc–now | P2 |
| Vendor | thela-gari (push cart), jhaka/dala (head basket), daripalla (balance scale) + weights, umbrella stall, fuchka cart (glass box + pots), jhalmuri tin, ice-cream box cart, balloon bunch, toy seller's stick | selling, toppling, chased | Push, carry-head, weigh | any | P0 (cart, basket, scale) |
| Tea stall | kettle on clay oven, glass jars of biscuits, bench, bun, banana bunch hanging | steaming | — | any | P0 (stall exists; add dressings) |
| Shopkeeper (mudi dokan) | counter, jars, sacks, rope of chip packets, cash box, khata (ledger) | — | — | any | P0 |
| Doctor | stethoscope, syringe (cartoon), thermometer, BP machine, prescription pad, medicine box, white coat, clinic bed, drip stand, X-ray sheet | — | Wear (neck), H1 | col–now | P0 (stethoscope, syringe, thermometer), P1 |
| Kobiraj / folk healer | herb jars, tabij, pani-pora (blessed water bowl) | — | — | any, vil | P1 |
| Hospital | wheelchair, stretcher, oxygen mask, heart monitor (beeping line → flatline) | moving, flatline | Sit, Lie, Push | now | P1 |
| Police | lathi, handcuffs, wireless walkie-talkie, whistle, police cap, badge, notebook, barricade, police jeep (see 7) | cuffed, uncuffed | H1, Wear | col–now | P0 (lathi, cuffs, walkie) |
| Army / 71 freedom fighter | rifle (cartoon, see 5), helmet, ammo belt, binoculars, green flag with red disc, map | — | H2, Wear | 71 | P1 |
| Firefighter | hose, helmet, fire extinguisher, ladder | spraying | H2 | now | P2 |
| Construction | brick (stack), cement bag, bamboo scaffold, shovel, wheelbarrow, hard hat, rod bundle, mixer machine | stacking, falling | Push, carry-head | now | P1 |
| Garments worker | sewing line machines, fabric stack, ID card, factory gate, tiffin | — | — | now | P1 |
| Driver/mechanic | spanner, jack, tyre, oil can, steering wheel | — | H1 | now | P1 |
| Rickshaw-puller | bell, gamchha, rickshaw (see 7) | — | Ride (pedal) | any | P0 |
| Porter (kuli) | head-load suitcase, rope | carrying | carry-head | any | P1 |
| Postman | letter bag, bicycle, letters | — | — | col–00s | P1 |
| Imam / religious | tasbih (prayer beads), Quran on rehal (stand), tupi, microphone (azan) | — | H1 | any | P0 (tasbih, rehal) |
| Puja | conch (shankha), bell, dhunuchi (incense pot), pradip, flower plate, idol (stylised) | smoking | H1 | any | P1 |
| Musician | dotara, ektara, tabla, harmonium, flute (banshi), dhol, guitar, mic | playing (notes fx) | H1/H2, Sit-at | any | P1 |
| Sports | cricket bat, ball, stumps, football, carrom board, ludu board, kite + latai (spool), marbles, badminton racket | flying kite, bowled out | H1/H2 | any | P0 (cricket set, football, kite) |
| Writer / artist | quill + ink pot, typewriter, easel + canvas, brush | typing | — | col–now | P2 |

---

## 5. Weapons and magic (story-appropriate, cartoon-safe)

Design rule: weapons are **chunky, bright, rounded**; no blood, no realistic gun detail. Firearms fire stars, puffs or
"bang" flags in comedy; in 71 drama they fire only as off-screen flash + sound. Violence is shown through effects that
already exist (flash, burst, smoke) and `hit`/`fall` actions.

| Item | Parts | States | Interact | Era / genre | Pri |
|---|---|---|---|---|---|
| Lathi (bamboo staff) | long cylinder | — | H2, swing | any | P0 |
| Sword (talwar, straight sword) | blade + hilt + guard | sheathed, drawn, glowing, broken | H1, swing | anc–col, fantasy | P1 |
| Dagger | small blade | — | H1 | any | P2 |
| Shield (round dhal) | disc + boss | dented | Wear-arm | anc–med | P1 |
| Bow + arrow + quiver | arc + string + sticks | drawn, fired (trail fx) | H2, aim | anc, fantasy | P1 |
| Spear / bolom | long stick + tip | thrown | H1, Throw | anc, tribal | P1 |
| Axe (kurul), da (machete for jungle) | handle + head | — | H1 | any | P2 |
| Mace (gada), trident | handle + head | — | H1 | myth | P2 |
| Cannon | barrel + wheels | firing (smoke) | push | med–col | P2 |
| Musket / rifle (cartoon) | long tube + stock | fire flash | H2, aim | col, 71 | P1 |
| Pistol (cartoon, comic) | L-shape | bang-flag, water-pistol variant | H1 | crime comedy | P2 |
| Catapult (gulti/slingshot) | Y-stick + band | pulled | H2 | any (kids) | P1 |
| Magic wand | stick + star/glow tip | glowing, spell trail | H1, point | fantasy | P1 |
| Wizard / sage staff | long stick + crystal/knot | glowing | H1 | fantasy, sage | P1 |
| Magic book (grimoire) | book + clasp + glyph | closed, open floating with light | H2 | fantasy | P1 |
| Potion bottle | round flask + cork | coloured, bubbling, smashed | H1, Drink | fantasy | P1 |
| Crystal ball | sphere + stand | swirling, showing vision (screen slot) | look-in | fantasy | P1 |
| Tabij (amulet) | small cylinder + string | worn, glowing (protection) | Wear (arm, neck) | any, folk | P0 (folk horror) |
| Aladdin lamp (chirag) | oval body + spout + handle | rubbed, smoking (genie emerges) | H1, rub | Arabian nights | P1 |
| Magic carpet | rug + tassels | floating, flying | Sit, Ride | Arabian nights | P1 |
| Flying broom | broom | flying | Ride | fantasy | P2 |
| Treasure chest | box + domed lid + bands | closed, open with gold glow | Open | adventure | P1 |
| Crown, sceptre, throne | ring + points / stick / big chair | — | Wear (head), Sit | myth, king | P0 (rupkotha needs kings) |
| Golden deer, golden goose (object-creature) | — | — | — | see 04-creatures | — |
| Ruby/jewel (manik, kingdom jewel), Sona-rupor kathi (gold/silver sticks of Thakurmar Jhuli) | gem / sticks | glowing | H1 | Bengali folk | P1 |
| Pinjira (cage) with bird / soul | cage + bars | open, locked | H1 | folk (demon's soul bird) | P1 |
| Ojha's items: broom, mustard seeds, fire pot, bones | — | — | — | folk horror | P1 |
| Cursed doll, mask, old mirror | — | glowing eyes | — | horror | P2 |
| Laser gun, lightsaber-style blade, energy shield | tube + glow | — | H1 | sci-fi | P2 |

---

## 6. Tech by era

One **era ladder** per function lets the planner pick the right object for any year. Each row is one function; each cell
is the object of that era.

| Function | Ancient / medieval | Colonial / 1947–71 | 1980s–90s | 2000s | 2010s–now | Future |
|---|---|---|---|---|---|---|
| Talk at distance | messenger pigeon, drum, horn | telegraph key, letter, rotary landline | push-button landline, phone booth, pager | Nokia 1100, flip phone | smartphone, video call | hologram call, earpiece AI |
| Record / see | painting, scroll | box camera, newsreel | film camera, VHS | digital camera | phone camera, drone | eye-implant, floating cam |
| Light | fire torch (mashal), oil lamp, diya | hurricane lantern, kupi | bulb, tube light | CFL, emergency light | LED, smart bulb | glowing panels |
| Entertainment | puppet show, jatra stage | gramophone, radio | B&W/colour CRT TV, cassette | DVD, computer games | smart TV, phone games, VR | full-immersion pods |
| Compute / write | quill, palm leaf, abacus | typewriter, ledger | calculator, desktop PC | CRT PC, early laptop | laptop, tablet | holographic screen |
| Money | cowrie shell, gold coin (mohor) | rupee coin/note | taka note | ATM card | bKash, QR code | crypto-free token chip |
| Time | sundial, hourglass | pocket watch, wall clock | digital watch | — | smartwatch | wrist hologram |
| Transport | see 7 | | | | | |
| Weapons/defence | stone, bow, sword | musket, rifle | — | — | — | laser, energy shield |
| Helpers | — | — | — | — | robot vacuum, smart speaker | humanoid robot, drone swarm |

Additional era objects:

| Item | Parts | States | Pri |
|---|---|---|---|
| Stone tools (hand axe, flint), fire sticks | rock / sticks | sparking | P2 |
| Scroll / palm-leaf manuscript | cylinder + sheet | rolled, unrolled | P1 |
| Hourglass | 2 bulbs + frame | sand running, empty | P1 |
| Telegraph key + tape | box + lever | tapping | P2 |
| Gramophone | box + horn + disc | spinning | P2 |
| Typewriter | box + keys + paper | typing | P2 |
| Nokia 1100 (keypad phone) | candy-bar slab + small mono screen | ringing (Nokia tune), Snake game | P0 (nostalgia comedy) |
| Smartphone | slab + screen | see 8 for UI | P0 (exists) |
| Tablet | larger slab | — | P2 |
| Smartwatch | strap + small screen | notification | P1 (screen exists) |
| VR headset | goggle box + strap | worn, glowing | P1 |
| Drone | X frame + 4 rotors | hovering, crashing | P1 |
| Robot (household, humanoid, giant mech) | see 04-creatures; boxy parts | — | P1 |
| Hologram projector | disc + light cone | projecting (screen slot) | P1 |
| Time machine | pod/chair + dials + rings | spinning, glowing | P1 |
| Teleporter pad, ray gun, jetpack | disc / tube / backpack | — | P2 |

---

## 7. Vehicles

All vehicles share a **chassis grammar**: body box(es) + wheel set (n, size) or hull or wings + seats (with named
seat spots) + driver control (handlebar, wheel, oar, reins) + optional roof/canopy. Ride spots are named so the
stage can place characters: `driver`, `front`, `back`, `side`, `roof`, `hang` (standing on the step), `cargo`.

### 7a. Road and land

| Vehicle | Parts | Ride spots | States | Era | Pri |
|---|---|---|---|---|---|
| Cycle rickshaw | bicycle front + 2 rear wheels + bench + hood + painted back panel | driver (pedal), back ×2 (3 squeezed), cargo on footboard | moving, parked, hood up/down, overturned, flat tyre | pak–now | P0 (exists; needs ride spots) |
| Battery rickshaw / easy bike | box body + 3 wheels + bench rows | driver, back ×4–6 | moving | 10s–now | P1 |
| Van-gari (flatbed rickshaw van) | cycle front + flat deck | driver, deck (sitting, cargo) | loaded | any | P1 |
| CNG auto-rickshaw | green cage body + 3 wheels + grill doors | driver, back ×3 | moving, stuck in jam | 00s–now | P0 |
| Tempo / leguna | small van body | driver, back benches ×8, hang | — | 90s–now | P2 |
| Bicycle | 2 wheels + frame + handlebar + seat + carrier | rider, carrier (pillion), front bar (child) | moving, fallen, bell ring | col–now | P0 |
| Motorbike | 2 wheels + body + seat | rider, pillion | moving, wheelie, skid, crash | 80s–now | P0 |
| Scooter (Vespa) | 2 small wheels + body | rider, pillion | — | 70s–90s | P2 |
| Car (sedan) | body box + cabin + 4 wheels | driver, front passenger, back ×3 | moving, parked, door open, crashed, smoking | col–now | P0 |
| Old car (Ambassador/Beetle-like vintage) | rounded body | same | — | col–80s | P1 |
| Private car / SUV / microbus (Hiace) | bigger body | driver, rows ×3 | — | now | P1 |
| Taxi / yellow cab | car + roof sign | — | — | now | P2 |
| Police jeep / pickup | body + open back | driver, front, back (standing) | siren lights | now | P1 |
| Ambulance | van + red cross + light bar | driver, back (stretcher) | siren | now | P1 |
| Fire engine | truck + ladder | — | spraying | now | P2 |
| Bus (local, painted) | long box + windows + 6 wheels | driver, helper (hang on door), seats ×n, roof | overcrowded, people on roof, toppled | pak–now | P0 |
| Double-decker (BRTC) | 2-floor bus | 2 floors | — | 80s–now | P2 |
| Truck (painted Bangladeshi truck) | cabin + cargo box | driver, cargo | loaded, crashed | pak–now | P1 |
| Tractor / power tiller | small body + big rear wheels | driver | ploughing | 80s–now | P1 |
| Horse cart (tomtom/ghora gari) | cart box + 2 wheels + horse | driver, back ×4 | moving | med–col, Old Dhaka | P1 |
| Bullock cart (gorur gari) | cart + 2 big wooden wheels + bull pair | driver, cargo/back | moving, stuck in mud | any, vil | P0 |
| Palki (palanquin) | box + 2 poles + curtain + 4–8 bearers | inside ×1 (bride) | carried, bobbing | med–col | P1 |
| Elephant howdah, horse saddle, camel saddle | animal + seat | rider(s) | — | med, myth | P1 |
| Chariot (rath) | box + 2 wheels + horses | driver, warrior | — | anc, myth | P2 |
| Rath Yatra chariot (festival) | tall tower on wheels | — | — | festival | P2 |
| Wheelbarrow, push cart | see 4 | cargo | — | any | P1 |
| Tank (1971 era) | hull + turret + tracks | hatch (commander) | moving, firing (flash), destroyed (smoke) | 71 | P1 |
| Army truck / jeep (71) | olive body | — | — | 71 | P1 |
| Skateboard, roller skates | board + wheels | — | Ride | now | P2 |

### 7b. Rail

| Vehicle | Parts | Ride spots | States | Era | Pri |
|---|---|---|---|---|---|
| Train (engine + coaches) | engine box + n coach boxes + wheels + windows | inside seats, door (hang), roof (crowded Eid train) | moving, stopped, whistle, smoke | col–now | P0 |
| Steam engine | boiler cylinder + chimney + wheels | driver | steaming | col–60s | P1 |
| Metro rail (Dhaka MRT) | sleek coach + overhead line | seats, standing poles | — | 20s–now | P1 |
| Railway tracks, platform, signal, station bench | place props | — | — | any | P0 (with train) |

### 7c. Water

| Vehicle | Parts | Ride spots | States | Era | Pri |
|---|---|---|---|---|---|
| Dingi (small row boat) | hull + plank seats + oar | boatman (stern/oar), passengers ×2–3 | rowing, drifting, tipping, sinking | any | P0 |
| Sampan / chhoi nouka (covered boat) | hull + bamboo hood + oar/pole | boatman, inside ×4 | — | any | P1 |
| Pal tola nouka (sail boat) | hull + mast + square sail | boatman, deck | sailing, storm | any | P1 |
| Fishing trawler | hull + cabin + net boom | crew ×3 | rocking | now | P1 |
| Launch (river passenger launch, 2–3 deck) | stacked boxes on hull + railings | deck rails, cabin, roof | moving, crowded, sinking (tragedy) | pak–now | P0 |
| Speedboat | small fast hull + engine | driver, back ×3 | spray trail | now | P2 |
| Ferry (car ferry) | flat deck | deck | — | now | P2 |
| Ship (cargo/ocean liner) | big hull + funnels | deck | horn | col–now | P1 |
| Sailing ship / pirate ship / bajra (royal houseboat) | hull + masts | deck, captain wheel | — | med–col, adventure | P1 |
| Submarine | cigar hull + tower + periscope | inside | — | now, sci-fi | P2 |
| Raft (bhela), banana-trunk raft (Behula) | logs tied | sit/stand | floating | myth, flood | P1 |

### 7d. Air and space

| Vehicle | Parts | Ride spots | States | Era | Pri |
|---|---|---|---|---|---|
| Aeroplane (passenger) | fuselage + wings + tail | window seats (interior set), cockpit | taxi, take-off, cruising, landing | 60s–now | P0 (probashi stories) |
| Fighter jet | slim body + swept wings | pilot | flying, missile trail | 71–now | P2 |
| Helicopter | cabin + rotor + tail | pilot, cabin ×4, rope (hang) | rotor spinning | 70s–now | P1 |
| Hot air balloon | envelope + basket | basket ×2–4 | rising | any | P2 |
| Paper plane, kite | — | — | flying | any | P1 |
| Rocket | cylinder + fins + nose cone | capsule | launching (fire, smoke) | fut | P1 |
| Spaceship | saucer/sleek body + cockpit | cockpit, bridge | flying, warping (trail) | fut | P1 |
| UFO (flying saucer) | dome + disc + lights | inside, tractor beam | hovering, abducting (beam) | sci-fi comedy | P1 |
| Pushpak rath / flying chariot, magic carpet, flying horse | myth | ride | flying | myth | P2 |

---

## 8. Signs, documents and screens as props

The engine already has `sign`, `tv` and a device-screen system. The research finding is that **text slots** on props
are the highest-leverage freshness tool: the same signboard with a new shop name, the same newspaper with a new
headline, the same phone with a new chat makes a scene specific to its story.

| Item | Parts | Text / UI slots | States | Pri |
|---|---|---|---|---|
| Shop signboard (painted tin, Bangla lettering) | board + frame | shop name, phone number | new, rusty, hanging crooked, falling | P0 |
| Banner (cloth, election, wedding, protest) | cloth rect + 2 poles/ropes | slogan, names, photo slot | flapping, torn | P0 |
| Festoon (political, with face) | long strip | face + name | — | P1 |
| Poster (wall, movie, wanted, missing) | sheet | title + picture | peeling, torn | P1 |
| Placard (protest, hand-held) | board + stick | slogan | waving | P1 |
| Road sign, bus-stop sign, station name board | plate + pole | place name | — | P1 |
| Number plate | small plate | vehicle number | — | P2 |
| Newspaper | folded sheets | headline, photo slot | open, crumpled, flying in wind | P0 |
| Letter (chithi) + envelope | sheet / envelope + stamp | handwritten lines | sealed, opened, burnt, teary | P0 |
| Telegram slip | slip | short urgent text | — | P2 |
| Certificate, degree, award | sheet + seal | name, title | framed | P1 |
| Wedding card (biyer card) | folded card | names, date | — | P1 |
| Land deed (dolil), will, court notice | scroll/paper + stamp | — | signed, torn | P1 (family drama) |
| Prescription | slip | — | — | P1 |
| Map (paper/treasure) | sheet + route | X mark | rolled, unrolled | P1 |
| Diary | book + lock | handwriting | open | P1 |
| Photo / photo album | card | picture slot | torn in half (breakup) | P1 |
| Clock/calendar/notice board | see 1a | date text | — | P0 |
| Phone UI (existing screen system) | screen slot | chat, call, video call, bKash, Facebook feed, notification, contact name, battery low, map | — | P0 |
| TV news (breaking news ticker) | TV screen | headline ticker, anchor | — | P0 |
| Laptop/computer UI | screen | email, exam result, code, error | — | P1 |
| ATM screen, billboard, LED scoreboard (cricket) | screen | — | — | P2 |
| Digital billboard / neon sign | box + glow text | flicker | — | P2 |
| Sticky note, notice on door ("To-Let") | small sheet | text | flapping | P1 |

---

## 9. Nature props

| Item | Parts | Variants / states | Interact | Pri |
|---|---|---|---|---|
| Trees: aam (mango), kathal, narkel (coconut), tal (palmyra), khejur (date palm), bansh jhar (bamboo clump), bot (banyan, aerial roots), ashwatha/peepal, shimul (red flowers), krishnachura (red flame), kadam, shegun, kola (banana), supari (betel nut), pine, oak, cactus, dead tree, haunted tree | trunk + canopy shape + optional fruit/flower layer | seasons (bare, blooming, fruiting), wind sway, night silhouette, fallen | climb, hide-behind, sit-under | P0 (mango, coconut, bamboo, banyan, banana); P1 rest |
| Flowers: shapla (water lily), rose, joba (hibiscus), shiuli, rajanigandha, sunflower, marigold garland, lotus, kash phool (autumn grass) | stem + head | bud, bloom, wilted, plucked | pluck, give (H1), wear (hair) | P0 (shapla, rose, marigold garland, kash) |
| Bouquet / garland (mala) | ring of flowers | — | Wear (neck), give | P0 |
| Grass, bushes, paddy plants (green/golden), jute, mustard field (yellow) | clump instancing | growing, harvested | — | P0 (paddy) |
| Water hyacinth (kochuripana), lily pads | floating clumps | — | — | P1 |
| Rocks, boulder, pebbles | lumpy shapes | — | sit-on, throw (pebble) | P0 |
| Logs, stumps, firewood bundle (lakri) | cylinders | chopped, burning | sit-on, carry-head | P1 |
| Haystack (kher-er gada), straw pile | cone/dome | — | hide-in, jump-in | P0 |
| Cow-dung cakes (ghute) on wall | discs | drying | — | P2 |
| Fruit on trees | see 2a | ripe, falling | pluck | P0 |
| Mushroom, giant leaf (kochu pata as umbrella) | cap + stem | — | H1 (leaf umbrella) | P1 |
| Pond, puddle, mud patch (place-level) | flat shapes | splash | — | (02-places) |
| Campfire | logs + fire fx | lit, embers | sit-around | P1 |
| Snowman, ice block, sand dune, coral, seaweed | — | — | — | P2 (world stories) |
| Moon, sun, stars, clouds as props (paper cutout style in Doodle) | discs | — | — | (07-effects) |

Other common props not yet placed:

| Item | Parts | States | Interact | Pri |
|---|---|---|---|---|
| Umbrella (chhata) | canopy + handle | open, closed, inside-out (storm) | H1 | P0 |
| Suitcase / trunk (travel) | box + handle + wheels | packed, open, rolling | H1, Pull | P0 |
| Shopping bag / polythene / jute bag | soft bag | full, torn | H1 | P0 |
| Gift box | box + ribbon | wrapped, opened | Give | P0 |
| Balloon(s) | ellipse + string | floating, popped | H1 | P1 |
| Key / lock (tala-chabi) | ring + key / padlock | locked, unlocked | H1 | P1 |
| Ladder | 2 rails + rungs | — | climb | P1 |
| Rope | curve | tied, cut | H2 | P1 |
| Bucket and rope well (kua) | ring wall + pulley | — | pull | P2 |
| Mosque/temple items: minbar, tasbih, prayer cap, Quran stand, ghanta | see 4 | — | — | P1 |
| Wedding: gaye holud stage, haldi bowl, mehendi cone, wedding stage (stage + flowers), topor (groom's crown), sehra, gift envelope | — | — | Wear, Sit (stage) | P0 (weddings are top reel genre) |
| Festival: Boishakhi mask (mangal shobhajatra), lanterns, fanush (sky lantern), patka (firecracker), flags (BD, red-green), Eid moon, Christmas tree | — | lit, exploding | H1 | P1 |
| Toys: doll (putul), toy car, top (lattu), ball, teddy | — | — | H1 | P1 |
| Cigarette (avoid on-screen glamour; allow ash-tray, smoke fx for villains) | stick | — | — | P2 |
| Wheelchair, crutches, walking stick (lathi for elders), spectacles (chosma) | — | — | H1, Wear | P0 (chosma, walking stick) |
| Cradle (dolna) | hanging basket | rocking | — | P1 |
| Pet items: bird cage, fish bowl, dog bowl, leash | — | — | — | P2 |
| Trash bin, dustbin overflow, puddle, open manhole | — | overflow | — | P2 (city comedy) |

---

## 10. A modular prop system

### 10a. The shared-parts grammar

Survey of the ~500 props above shows nearly all reduce to **about 25 shared parts** combined by a few rules. This is
what lets the AI Set Builder (and a Blender batch pipeline later, see 08-sourcing) produce variety cheaply in all four
styles: each style draws the same part list its own way (toon-shaded mesh, flat SVG, single stroke, pen doodle).

**Base parts (the alphabet):**

| Part | Variables | Used by |
|---|---|---|
| `box` | w/h/d, corner radius, colour, texture slot | almirah, fridge, TV, bus, trunk, book, phone, signboard |
| `slab` | w/d/thickness | table top, chouki, bench, shelf, door, plate-board |
| `cylinder` | r/h, taper | glass, pot, log, lamp body, gas cylinder, pillar, train boiler |
| `sphere` / `bowl` (half sphere) | r, cut | hari, bowl, fruit, mishti, crystal ball, globe |
| `cone` / `dome` | r/h | haystack, roof, lampshade, hat, crown points |
| `leg` | count (3/4/5-star), height, turned/straight | every table, chair, cot, stool |
| `handle` | loop / bar / knob / stick | cup, bucket, kettle, briefcase, door, pot ears |
| `lid` | flat / domed / hinged / screw | pot, trunk, chest, laptop, cooker |
| `door` (hinged panel) | count, glass/solid | almirah, fridge, car, showcase, bus |
| `drawer` | count | desk, dresser, matchbox |
| `wheel` | r, spokes / solid / wooden / tyre | rickshaw, cart, car, bus, train, wheelbarrow, cannon |
| `seat` | width (1–3), cushion, back on/off | chair, sofa, rickshaw bench, bus row, throne |
| `hull` | length, flat/round bottom, prow curve | dingi, sampan, launch, ship |
| `wing` / `rotor` / `sail` | span | plane, helicopter, sail boat, fan blades |
| `blade` | length, curve | knife, bothi, sickle, sword, fan |
| `stick` / `pole` | length, thickness, tip shape | lathi, spear, broom, oar, flag, wand, hoe |
| `sheet` | w/h, fold, curl | paper, letter, newspaper, banner, map, poster |
| `screen` | aspect, UI slot | phone, laptop, TV, ATM, crystal ball, hologram |
| `text slot` | string, script (Bangla/Latin), style | sign, banner, newspaper, certificate, cake |
| `cloth` | drape: hanging / spread / wrapped | curtain, net, kantha, gamchha, palki curtain, sail |
| `rope` / `string` / `cable` | curve | clothesline, alna, kite string, phone cord |
| `glow` / `flame` | size, colour | candle, kupi, lantern, stove, wand tip |
| `content` | heap / liquid / pieces / stack | food in plate, water in glass, notes in bundle |
| `weave` (texture) | bamboo / cane / jute | mora, basket, mat, kula, hand fan |
| `decal` / pattern | rickshaw art, alpona, nakshi | rickshaw panel, truck, kantha, floor |

**Families (recipes reused with parameters):**

| Family | Recipe | Members (examples) |
|---|---|---|
| Container | body (`cylinder`/`box`/`bowl`) + optional `handle`/`lid`/spout + `content` | hari, patil, korai, kolshi, bucket, glass, cup, kettle, tiffin, bowl, jar, potion, sack, basket, chest, trunk, piggy bank |
| Seat | `leg`×n + `seat` + optional back/arms | mora, piri, chair, plastic chair, sofa, bench, throne, stool, swivel chair |
| Surface | `slab` + `leg`×n + optional `drawer` | table, desk, counter, chouki, khat, bed, stall |
| Cabinet | `box` + `door`×n / `drawer`×n + shelves + optional mirror | almirah, showcase, fridge, wardrobe, bookshelf, dresser |
| Device | `box`/`slab` + `screen` + buttons + optional antenna | phone (every era), TV (CRT/flat), laptop, radio, ATM, IPS |
| Light | body + `glow`/`flame` + optional chimney/shade | kupi, hurricane, candle, diya, bulb, tube light, torch, lantern |
| Long tool | `stick` + head (`blade`/fork/brush/star) | lathi, spear, hoe, sickle, broom, oar, wand, staff, mop, flag |
| Paper | `sheet` + `text slot` + fold state | letter, newspaper, exam paper, certificate, map, poster, banner, taka note |
| Wheeled vehicle | body `box`(es) + `wheel`×n + `seat` set + control (handlebar / steering / reins) + optional hood | bicycle, rickshaw, van, CNG, car, bus, truck, cart, tank (tracks = wheel row), palki (no wheels: poles + bearers) |
| Boat | `hull` + `seat`/deck + optional hood/mast/`sail`/cabin box | dingi, sampan, sail boat, launch, ship, raft |
| Flyer | body + `wing`/`rotor` | plane, helicopter, rocket, UFO, kite, drone |
| Plant | trunk `cylinder` + canopy shape + leaf/fruit/flower layer | every tree, bush, flower, paddy clump |
| Food | container + `content` shape + colour + steam | every dish in section 2 |

A family recipe plus a parameter set plus a style palette produces each item. For example, **pressure cooker** =
Container(cylinder, metal; handle=bar; lid=locking; spout=whistle); **CNG** = Wheeled(box=cage-green; wheel×3;
seats=driver+bench3; control=handlebar; hood=metal); **hilsa curry** = Food(plate-steel; content=fish-steak ×2 +
liquid orange; steam=on).

### 10b. States

Rather than modelling each state, define **state primitives** applied by family:

| State primitive | What changes | Applies to |
|---|---|---|
| `open` / `closed` | hinge angle of `door`/`lid`/cover; reveals interior | doors, almirah, fridge, trunk, chest, laptop, book, umbrella, letter, gift |
| `on` / `off` | `glow`/`screen` visible, blades spinning, sound | lights, fans, TV, phone, radio, stove, AC, machine |
| `full` / `half` / `empty` | `content` fill level | every container and food |
| `steaming` / `smoking` / `burning` | attach steam/smoke/fire effect (exists) | food, tea, stove, cooker, vehicle crash, candle out |
| `broken` | swap to shards / split halves + crack decal | glass, plate, hari, mirror, phone screen, TV, chair, window |
| `spilled` | tip container + puddle decal | glass, cup, bucket, pot |
| `eaten` | reduce content + crumbs/bones | food |
| `wet` / `dirty` / `old` | tint + drip/stain/rust decal | clothes, signs, vehicles, walls |
| `moving` | wheel spin, bob, wake/dust trail | vehicles, fans, cradle |
| `crashed` / `overturned` | rotate + dent + smoke | vehicles, carts, stalls |
| `lit-text` / `text-changed` | text slot content | signs, screens, papers |
| `glowing` (magic) | glow effect + particles | magic items, tabij, wand, crystal |
| `season` | canopy colour / fruit / bare | trees, fields |
| `wrapped` / `unwrapped` | cloth/paper cover | gift, food parcel, body (avoid) |

About **14 state primitives** cover >95 % of the state needs found above.

### 10c. Interaction points

Each prop exposes named sockets so the rig attaches correctly; today only 6 held items know where they go.

| Socket | Meaning | Props using it |
|---|---|---|
| `grip` (H1) | one hand, oriented (handle, stick end, phone body) | cup, phone, lathi, knife, wand, torch, umbrella, kupi, fan |
| `grip2` (H2) | two hands, spacing | tray, hari, basket, bat, oar, sack, plough, rifle, book open |
| `head` | balanced on head | basket, sack, kolshi, load, brick pan |
| `hip` | carried on hip | kolshi, child |
| `shoulder` | over shoulder | gamchha, sack, plough/yoke, bag strap, rifle sling |
| `back` | worn on back | school bag, quiver, jetpack |
| `wear-*` | neck/wrist/head/face/waist | stethoscope, tabij, garland, ID card, crown, topor, spectacles, watch, kholui |
| `seat-n` | named sit points with height and facing | chairs, sofa (3), bench (2–4), rickshaw (driver + 2), bus rows, boat thwarts, palki |
| `lie` | lie surface | bed, khat, chouki, mat, stretcher |
| `stand-on` / `hang` | standing positions on vehicles | bus door, train door, truck back, launch deck |
| `handle` (use) | point the hand goes to open/push/pump | door handle, fridge, tube-well lever, cart push-bar, rickshaw handlebar, pedal |
| `screen` | where a tap or look aims | phone, TV, laptop |
| `spout` / `mouth` | where liquid leaves / food enters | kettle, kolshi, glass → `Drink`/`Pour` |
| `hide` | volume a character can hide in/behind | almirah, haystack, tree, curtain, bed-under |

### 10d. Minimal P0 prop list for Bangla reels

From the tables, the P0 set (deduplicated, counting variants of one family recipe once, but counting a distinct
silhouette separately):

| Group | P0 items | Count |
|---|---|---|
| Furniture | chouki, khat, modern bed, sofa set, steel almirah, showcase, plastic chair, mora, wooden chair, dining table, reading table, shelf, ceiling fan, hand fan, jainamaz, pati/madur, door, window, clock, calendar, photo frame | 21 (6 exist) |
| Kitchen | clay chula, gas stove, pressure cooker, hari, patil, korai, ladle, bothi, kolshi, tube well, plate, bowl, glass, tea cup + saucer, basket/kula, broom, fridge | 17 (2 exist) |
| Bath | bucket + mug, gamchha | 2 |
| Electronics / light | radio, flat TV, laptop, phones (keypad + smartphone), bulb, tube light, kupi, hurricane lantern, candle, torch | 11 (2 exist) |
| Food | rice, dal, curry, fish curry, hilsa, biryani (+big deg), egg, ruti/porota, fuchka, chotpoti, jhalmuri, singara, samosa, fritters, iftar spread, jilapi, mishti (+box), fruit set (mango, jackfruit, banana, coconut), tea, soft drink/water bottle, birthday cake | 21 recipes on ~8 containers |
| School / office / money | book/khata, exam paper, report card, blackboard, bench, school bag, pen/pencil, file stack, office desk, taka notes, wallet | 11 (5 exist) |
| Trades | plough, sickle, hoe, paddy bundle, fishing net, fishing rod, oar/pole, vendor cart, head basket, balance scale, shop counter + jars, stethoscope, syringe, thermometer, lathi, handcuffs, walkie-talkie, tasbih + Quran stand, cricket set, football, kite | 21 |
| Magic / story | lathi (shared), tabij, crown + throne | 2–3 |
| Vehicles | rickshaw (with ride spots), CNG, bicycle, motorbike, car, bus, bullock cart, train (+ track/platform), dingi, launch, aeroplane | 11 (1 exists) |
| Signs / documents | shop signboard, banner, newspaper, letter + envelope, phone UI, TV news | 6 (sign, tv, screens exist) |
| Nature | mango, coconut, bamboo, banyan, banana trees; shapla, rose, marigold garland, kash; paddy field clump; rocks; haystack | 12 (tree exists) |
| Misc | umbrella, suitcase, shopping bag, gift box, spectacles, walking stick, wedding stage + holud items | 7 |

**Estimate: about 145 P0 props** (roughly 125 distinct silhouettes plus ~20 food recipes that reuse containers). About 25
of them exist today in some form. Built from the 25 shared parts and 13 families above, the P0 set is roughly **13
family recipes × ~11 parameter sets each**, not 145 hand-made models. P1 adds about 230 more and P2 about 150, for a
full catalogue near **520 props**.

### 10e. Variation multipliers (so repeats don't look the same)

Each P0 prop should ship with at least three cheap axes of variation, chosen per reel by seed:

1. **Palette** (3–5 per prop: blue/green/pink plastic chair; red/green/blue steel almirah; painted rickshaw art sets).
2. **Wear** (new / used / old-rusty), via the `old` state.
3. **Size / proportion** (±15 % on box dims; 3 heights for trees).
4. **Dressing** (what sits on or in it: a table with tea cups vs books vs a TV; an almirah with a mirror or calendar
   stuck to it).
5. **Text slot** (shop names, headlines, chat contents, banner slogans generated from the script).

Five axes × 3–5 values gives 200+ looks per prop, which is the real fix for "every reel looks the same".

## Key findings

1. The prop gap is the biggest single cause of sameness: 6 held items cannot carry Bangla daily life (tea, rice,
   kolshi, hand fan, umbrella, lathi, taka bundle and mishti box appear in most family/comedy reels).
2. ~25 shared parts and 13 family recipes cover almost all 520 catalogued props; the Set Builder should be taught
   families and parameters, not one-off objects.
3. 14 state primitives (open, on, full, steaming, broken, spilled, eaten, old, moving, crashed, text-changed, glowing,
   season, wrapped) replace per-prop state modelling.
4. Interaction sockets (grip, grip2, head, hip, shoulder, wear, seat-n, lie, hang, handle, hide) are a prerequisite:
   without them, held items and rideable vehicles cannot grow.
5. Vehicles must expose named ride spots; the rickshaw exists but no one can ride it with correct seating.
6. Text slots on signs, papers and screens are the cheapest freshness lever and already half-built.
7. An era ladder per function (talk, light, money, entertainment, time) lets one script setting ("1971", "90s
   nostalgia", "future") swap a whole set of props consistently.
