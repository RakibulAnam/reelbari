# 03 — Human characters

Dimension owner: characters. Research only; nothing here is implemented.

**The problem.** Today one rig wears a few designed looks (body, hair, top, bottom, extras), so every reel's cast looks
like one person in different shirts. A hero and a villain differ only by colour. To make each reel feel fresh, a
character has to be **assembled from independent, swappable part slots**, the way Open Peeps, Quaternius' Universal
Base Characters and VRoid do it. Each slot also needs a few **readability levers**: silhouette, palette, posture and a
signature prop. Those let a viewer on a 6-inch phone tell who is who in under a second.

**Priority key** (used in every table):

- **P0:** needed for most Bangla reels (family drama, office comedy, village tale, school, moral story, horror-comedy).
- **P1:** common (history, wedding, police, hospital, fantasy parody).
- **P2:** niche.

**Art-style key:**

- **3D** = Toon World (three.js, toon shading).
- **Flat** = Flat Cartoon (SVG).
- **Stick** = Stickman.
- **Doodle** = Notebook Doodle.

Stick and Doodle need far fewer parts. In those styles a character reads through head shape, hair, one garment
silhouette and one prop.

---

## 1. Body

### 1.1 Age stages

Age is the single strongest "different person" signal after gender presentation. Changing the **head-to-body ratio**
changes it, along with limb thickness and posture. Clothes do not.

| Stage | Approx. age | Heads tall (Flat/3D toon) | Heads tall (Stick/Doodle) | Key cues | Priority |
|---|---|---|---|---|---|
| Baby | 0–1 | 2.0–2.5 | 2 | huge head, no neck, swaddle/kantha, carried or lying, no walking | P1 |
| Toddler | 1–3 | 2.5–3 | 2.5 | big head, round belly, waddle walk, holds adult's finger | P1 |
| Child | 4–10 | 3–3.5 | 3 | big eyes, gap teeth, school bag, bounce walk | **P0** |
| Teen | 11–17 | 4–5 | 3.5 | lanky, hoodie or uniform, slouch, phone | **P0** |
| Young adult | 18–29 | 5–5.5 | 4 | default build, upright | **P0** |
| Adult | 30–44 | 5–5.5 | 4 | slightly wider, moustache or saree common | **P0** |
| Middle-aged | 45–59 | 5 | 4 | belly, receding or greying hair, glasses | **P0** |
| Elderly | 60+ | 4.5–5 (stoop) | 3.5 | white hair, wrinkles, stoop, walking stick, slow gait | **P0** |

**Implementation note.** Make age a **continuous parameter**, not 8 meshes. Scale the head and limbs, blend the posture
(spine curve), and tint the hair greyer. Eight named presets sit on top. In 3D, a single base mesh with blend shapes
(child ↔ adult ↔ elder) is what MakeHuman/MPFB do. In 2D it is a scale transform plus swapped torso art for baby and
toddler.

### 1.2 Body types and heights

| Axis | Values | Priority |
|---|---|---|
| Build | thin, average, athletic/broad, heavy/round, pot-belly (male middle-age), pear | **P0** (thin, average, heavy); P1 (others) |
| Height | short, medium, tall (±12%) | **P0** |
| Shoulder width | narrow, normal, broad (villains, police, wrestlers) | P1 |
| Posture | upright, slouch, stoop, chest-out (proud), cower | **P0** (it is an animation layer, so it costs nothing) |

Three builds × three heights already gives 9 silhouettes. **Silhouette is what makes characters distinct at a
glance**, so this is the cheapest big win.

### 1.3 Proportions per art style

| Style | Proportion system | What it can drop |
|---|---|---|
| Toon World 3D | stylised 5–6 heads; big hands and head (Pixar-lite); chibi variant 2.5–3 heads for kids or comedy | realistic anatomy |
| Flat Cartoon | 4–6 heads, geometric shapes (circle, square, triangle) | nose detail and fingers (mitten hands OK) |
| Stickman | head circle plus lines; age shown by size and accessories only | skin tone, most clothes (garment shown as outline shapes: saree triangle, lungi tube) |
| Notebook Doodle | wobbly ink, 3–4 heads, hatching for hair and beard | colour (one accent colour max) |

A **"chibi" switch** (head ×1.4, body ×0.7) on every style is a cheap P1 lever for comedy and kids' reels.

### 1.4 Skin tones

Use a **respectful, realistic, named ramp**. Do not use "fair = good, dark = bad". Bangladeshi audiences span a wide
range, so the default random pick for Bangla reels should centre on medium-brown tones, not pale tones. Avoid
grey-green skin for humans; reserve it for ghosts and zombies.

| # | Name | Approx hex (base / shadow) | Notes | Priority |
|---|---|---|---|---|
| 1 | very light | #F6D7C3 / #E3B59C | East Asian, European, some SA | P1 |
| 2 | light | #EBC09F / #D29E7C | | **P0** |
| 3 | light-medium (wheatish) | #D9A57B / #BB835C | very common in BD | **P0** |
| 4 | medium | #C68A5E / #A56C44 | BD default | **P0** |
| 5 | medium-brown | #A86F45 / #875433 | BD default | **P0** |
| 6 | brown | #8A5634 / #6B3F24 | | **P0** |
| 7 | dark brown | #683E25 / #4E2C19 | | **P0** |
| 8 | deep | #4A2B1A / #331C10 | African, Tamil, Santal | P1 |

**Rules:**

- **Never** encode moral alignment in skin tone.
- Lighten or darken through **scene lighting**, not the character.
- Lips, cheeks and palms get a warm offset from the base.
- In Stick and Doodle, skin is the paper colour (no tone). Diversity there comes from hair, clothes and head shape.

### 1.5 Disabilities and mobility aids

| Item | Rig needs | Priority |
|---|---|---|
| Walking stick (lathi) for elders | right-hand hold, 3-beat gait | **P0** |
| Wheelchair | sit pose plus wheel-push arm cycle; chair is a "vehicle" mount | P1 |
| Crutches (pair, underarm) | swing gait; one leg in cast | P1 |
| White cane, dark glasses | sweep arm cycle | P1 |
| Arm sling, leg plaster cast, bandaged head | overlay sprites | P1 (accident or hospital stories) |
| Hearing aid; sign-language hands | hand shapes (needs a fingered hand) | P2 |
| Prosthetic leg or arm | swap limb mesh | P2 |
| Hunchback or bent posture | spine curve | P2 |

Show disabled characters in **everyday roles** (shopkeeper, teacher, student), not only as objects of pity or the beggar
archetype.

---

## 2. Head, face and hair

### 2.1 Face parts (2D layered; 3D via blend shapes or swapped meshes)

| Slot | Variants (minimal set in **bold**) | Priority |
|---|---|---|
| Head and face shape | **round, oval, square, long**, heart, triangle (pointed chin, villain), pear (jowly, boss) | **P0** (4) / P1 (7) |
| Eyes (shape) | **almond, round, narrow/sleepy, big-sparkly (kids), beady (villain)**, hooded (elder), monolid | **P0** (5) |
| Eye extras | lashes, eyeliner/kajal, eye bags, squint | P1 |
| Brows | **thin, thick, straight, arched, angry-slanted, bushy-white (elder)**, unibrow | **P0** (6) |
| Nose | **button, straight, broad, hooked (villain or witch), long**, bulbous (comic) | **P0** (5) |
| Mouth (rest shape) | **small, wide, thin-lipped, full**, buck-teeth, missing tooth (elder or comic) | **P0** (4) |
| Ears | normal, big (comic), pointed (fantasy: elf, demon) | P1 |
| Facial hair | **clean, stubble, moustache (thin, thick, handlebar "gnof"), full beard (short), long beard with no moustache (religious elder), goatee, white beard** | **P0** (7) |
| Glasses | **round, square, thick black-rim (teacher or nerd), sunglasses (cool or villain), half-moon reading glasses (elder)**, monocle | **P0** (5) |
| Wrinkles | forehead, crow's-feet, nasolabial folds; tied to age | **P0** (tied to elder) |
| Marks | mole (side mole = comic villain), scar across eye (villain), freckles, bruise (fight), blush | P1 |
| Make-up | **kajal**, lipstick (red, nude), blush, bridal (heavy, with *chandan* dots on brow) | **P0** (kajal, lipstick); P1 (bridal) |
| Forehead marks | **teep or bindi** (red dot, small black, bridal design), *sindoor* in hair-parting (married Hindu woman), **tilak** (vertical sandal or red, Vaishnav/Shaiva), prayer mark on forehead (*zabiba*) | **P0** (teep, sindoor); P1 (tilak, zabiba) |
| Nose ornament | nose pin (*nakphul*), nath ring (bridal) | P1 |
| Earrings | studs, jhumka, hoops | P1 |

**Cultural care.** Religious markers (sindoor, tilak, prayer mark, skullcap, hijab) follow the **character's stated
identity** in the script. The engine must never pick them at random and must never tie them to villainy.

### 2.2 Hair

| Group | Styles | Priority |
|---|---|---|
| Men, modern | **short side-part, crew cut, spiky (teen), slick-back (villain or boss), curly, bald, receding, long-ish wavy (artist)**, undercut/fade, man-bun | **P0** (8) |
| Men, era | 1970s side-burns plus puffed hair (Uttam Kumar style), 1980s mullet, Mughal long hair under a turban, colonial pomade side-part | P1 |
| Women, modern | **long braid (beni), bun (khopa), loose long, ponytail, two plaits with ribbons (schoolgirl), short bob**, curly loose | **P0** (6) |
| Women, era | big bouffant 1960s–70s, flower in khopa (*beli* garland), Mughal braid with jewels | P1 |
| Children | **bowl cut, two pigtails, messy**, shaved (after illness or Mundan) | **P0** (3) |
| Elderly | **white thin hair, bald with white sides, grey bun (grandmother), white beard plus cap** | **P0** (4) |
| Colour | black (default 80% in BD), dark brown, grey, white, henna-orange (elder men, dyed beard), dyed brown/blonde (influencer), fantasy blue/pink | **P0** (black, grey, white, henna) |

### 2.3 Head coverings

| Item | Variants | Priority |
|---|---|---|
| Hijab | wrapped (face oval), with niqab, sport-style; colours free | **P0** |
| Saree *ãchol* over head | elder or married woman, prayer, modesty | **P0** (it is a costume state, not a separate hat) |
| Orna/dupatta over head | | **P0** |
| Burqa hood | black or coloured, with or without niqab | P1 |
| Topi / tupi (prayer cap) | white crochet, Jinnah/karakul, Rumi | **P0** |
| Gamcha tied on head | farmer, labourer, rickshaw-puller | **P0** |
| Pagri / turban | Mughal (with plume and jewel), Sikh dastar, Rajasthani, *zamindar* turban, wedding *pagri* (groom's *topor* is a separate item) | P1 |
| *Topor* (Bengali groom's cone hat of shola pith) and *mukut* (bride's crown) | | P1 (weddings are a big genre) |
| Caps | **baseball cap, school cap**, police beret or cap, army beret, sola topee (colonial), monkey cap (winter, comic), beanie | **P0** (baseball); P1 (rest) |
| Helmets | motorbike, construction hard hat, cycle | P1 |
| Fantasy | crown, tiara, wizard hat, witch hat, knight helm, pirate tricorn, ninja hood, space helmet | P1 |

---

## 3. Expression system

The engine has 9 moods. An expression is **brows + eyes (lids and pupils) + mouth**, so a separate face slot can mix
them. The proposed set follows the FACS-lite approach used by most 2D rigs (e.g. Adobe Character Animator and Moho
templates).

### 3.1 Expressions

| # | Expression | Brows | Eyes | Mouth | Priority |
|---|---|---|---|---|---|
| 1 | neutral | flat | open | rest | **P0** |
| 2 | happy / smile | up | slightly closed | smile | **P0** |
| 3 | laugh | up | closed arcs (^^) | open wide | **P0** |
| 4 | sad | inner-up | down-look | frown | **P0** |
| 5 | crying | inner-up | closed, tear stream | wobbly open | **P0** |
| 6 | angry | V-down | narrow | teeth or frown | **P0** |
| 7 | furious | deep V | white-eyed | shouting | P1 |
| 8 | surprised | high | wide, small pupils | O | **P0** |
| 9 | scared | inner-up high | wide, shaking pupils | grimace | **P0** |
| 10 | disgusted | one down | squint | sneer | P1 |
| 11 | smug / evil grin | one up | half-lid | side smirk | **P0** (villain) |
| 12 | confused | asymmetric | one squint | wavy | **P0** |
| 13 | thinking | one up | look up-side | pursed | **P0** |
| 14 | bored / lazy | flat-low | half-lid | flat line | **P0** |
| 15 | sleepy / asleep | relaxed | closed | open drool (comic) | **P0** |
| 16 | shy / blushing | up | look down | small smile plus blush | P1 |
| 17 | love-struck | up | heart eyes | dreamy smile | P1 |
| 18 | embarrassed (*lojja*) | inner-up | sidelong | tight smile, sweat drop | P1 |
| 19 | determined | down-flat | focused | tight | P1 |
| 20 | pain | squeezed | shut | clenched teeth | P1 |
| 21 | dead / KO (comic) | — | X X | tongue out | P1 |
| 22 | crazy / manic | uneven | spiral | wide grin | P2 |

**Eye extras** (separate layer): blink, look-at target (pupil offset), wink, eye-roll, sparkle, tears. Blink and
look-at are **P0**: they are what makes a character feel alive.

### 3.2 Visemes (mouth shapes for lip-sync)

Use the **Preston Blair / Rhubarb Lip Sync set (A–H plus X)**. It is the de-facto standard for 2D and the output format
of Rhubarb (MIT licence, offline, works on any language's audio because it is phonetic-acoustic). Bangla phonemes map
cleanly to it. In 3D, the same 9 map to blend shapes. The Oculus/ARKit 15-viseme set is overkill for toon.

| Code | Shape | Sounds (EN / Bangla examples) | Priority |
|---|---|---|---|
| X | rest (closed, relaxed) | silence | **P0** |
| A | closed lips (M, B, P) | ম, ব, প, ভ, ফ | **P0** |
| B | slightly open, teeth | K, S, T, EE / ক, স, ট, ই | **P0** |
| C | open (EH, AE) | এ, অ্যা | **P0** |
| D | wide open (AA) | আ | **P0** |
| E | rounded (AO, ER) | অ, ও (half-round) | **P0** |
| F | puckered (OO, W) | উ, ও | **P0** |
| G | F/V (teeth on lip) | ফ (as /f/) | P1 (merge into B in P0) |
| H | L (tongue up) | ল | P1 (merge into C in P0) |

**A minimal 2D cartoon mouth set is 6 shapes** (X, A, B, D, E, F). Each needs a **mood variant** (smiling vs. angry
lips), so it is 6 × 3 (neutral, happy, angry) = 18 mouth drawings per style. Without word timings, a fallback is
amplitude-only lip flap (3 shapes: closed, half, open). Use it when Rhubarb is not run.

---

## 4. Costume as permuting layers

### 4.1 Slot model

| Slot | Order (back → front) | Notes |
|---|---|---|
| 0. Body / skin | — | includes underlayer: vest (*genji*), petticoat, blouse |
| 1. Bottom | lungi, pajama, trousers, skirt, petticoat | |
| 2. Top | panjabi, shirt, fatua, kameez, T-shirt, blouse | |
| 3. Full-body garment | saree, burqa, gown, sherwani | **occupies slots 1 and 2** |
| 4. Outerwear | coat, shawl (*chador*), sweater, waistcoat (*koti*), apron, white coat, lawyer's gown | |
| 5. Wrap / drape | orna/dupatta, gamcha on shoulder, saree ãchol, scarf | separate so it can move or flutter |
| 6. Headwear | see §2.3 | |
| 7. Footwear | barefoot, rubber sandal (*spoon/hawai*), *nagra*, shoes, boots, heels, gumboots | P0 is barefoot, sandal and shoes |
| 8. Accessories | watch, bangles (*churi*), *shankha-pola* (married Hindu woman), *taabiz* (amulet), chain, belt, bag, lanyard ID card, tie | |
| 9. Held items | phone, umbrella, stick, fishing rod, plough, gun, book, briefcase, tiffin carrier, broom, *bonti* | ties to 05-props |

**Rules:**

- A **full-body garment** blocks top and bottom.
- **Outerwear** may hide the top's sleeves.
- **Colour and pattern are a separate axis** from shape: chequered (lungi, gamcha), striped, floral, *jamdani* motif,
  solid, *kantha* stitch. This axis multiplies every garment at no drawing cost. In 3D it is a texture or material
  swap; in SVG a pattern fill.

### 4.2 Bangladeshi and South Asian costume library

| Garment | Who wears it | Variants | Priority |
|---|---|---|---|
| **Lungi** | village men, labourers, men at home | chequered (*check*), plain, tied short (*kaachha*, for work or fights) | **P0** |
| **Gamcha** | farmer, labourer, rickshaw-puller, fisherman, bather | on shoulder, on head, round waist, as towel | **P0** |
| **Panjabi** (kurta) | men: Friday, Eid, poets, politicians, grooms | short or long, white, coloured, embroidered (Eid); with *koti* waistcoat (politician) | **P0** |
| **Pajama** | with panjabi | straight, *churidar* | **P0** |
| **Fatua** | casual men, students, artists | short, khadi, printed | P1 |
| **Shirt and pant** | office, students, everyone urban | half or full sleeve, tucked or untucked, checked | **P0** |
| **T-shirt and jeans** | youth, influencer | plain, slogan, hoodie | **P0** |
| **Saree** (drapes) | women of all ages | **Bengali *aatpoure* (old-style, key-ring at the ãchol)**, **modern nivi**, **ãchol over head**, tucked at the waist (working: cooking, fieldwork), *Benarasi* bridal, *jamdani*, cotton *taant* (teacher or elder), white saree with thin border (widow; careful use), red-white *laal paar* (Pohela Boishakh or Durga Puja) | **P0** (nivi, ãchol-over-head, tucked, aatpoure); P1 (rest) |
| **Blouse** | under saree | short sleeve, elbow sleeve, sleeveless (modern) | **P0** (one) |
| **Salwar kameez** | girls, young women, students, office | straight, *anarkali*, short-kurti-with-jeans | **P0** |
| **Orna / dupatta** | with kameez | over both shoulders (V), over one shoulder, over head, as hijab | **P0** |
| **Burqa / abaya** | conservative women | black, coloured; with niqab | **P0** (common in BD reels) |
| **Hijab plus long kameez** | students, office | | **P0** |
| **School uniform** | children, teens | white shirt plus navy pant or skirt; girls' kameez with belt plus cross-belt orna; tie; colour variants per school | **P0** |
| **Garments-worker** | RMG factory women and men | salwar kameez, orna tied across chest, ID card on lanyard, cap or hairnet | **P0** (big real-life genre) |
| **Rickshaw-puller** | | lungi (tied up), vest or torn shirt, gamcha on head or shoulder, barefoot or sandal | **P0** |
| **Farmer (*krishok*)** | | lungi, bare chest or *genji*, gamcha, *mathal* (palm-leaf hat), plough or sickle | **P0** |
| **Fisherman (*jele*)** | | lungi, gamcha, net, *khalui* basket, cone hat | P1 |
| **Vendor (*feriwala*)** | | lungi or pant, shirt, basket on head, bell | **P0** |
| **Police (BD)** | | generic police shirt-pant (BD uniform colours have changed over time; keep the colour a parameter), beret or cap, belt, baton (*lathi*), whistle, walkie | **P0** |
| **RAB / special forces** | | black uniform, black bandana, vest, sunglasses | P1 |
| **Army** | | green camo, beret, boots | P1 |
| **Freedom fighter 1971 (*muktijoddha*)** | | lungi or pant, vest or shirt, gamcha tied on head, rifle, BD flag band; Pak army olive drab plus helmet as antagonist | P1 (very important for Dec/Mar history reels: treat as **P0 seasonally**) |
| **Doctor** | | white coat, stethoscope, scrubs (green or blue), mask | **P0** |
| **Nurse** | | white saree or dress plus cap (old), scrubs (new) | P1 |
| **Lawyer** | | black coat, white band (*bands*), black gown | P1 |
| **Office wear** | | shirt-tie, blazer, suit; women: saree or salwar with ID card | **P0** |
| **Boss / CEO** | | suit, tie, wristwatch, heavier build | **P0** |
| **Imam / *hujur*** | | long panjabi, *tupi*, beard, *taqiya*, *rumal* scarf | **P0** (village moral stories) |
| **Priest / *purohit*** | | dhoti, *uttariya*, sacred thread (*poita*), tilak, shaved head plus *tiki* | P1 |
| **Dhoti** | elder Hindu men, *zamindar*, Rabindra-style | white, with *kurta* or bare | P1 |
| **Wedding: groom** | | sherwani, *nagra*, turban or *topor*, *mala* | P1 |
| **Wedding: bride** | | red Benarasi or lehenga, gold jewellery, *mukut*, *chandan* dots, *alta* (red feet) | P1 |
| **Gaye holud** | | yellow or orange saree, marigold jewellery, yellow panjabi | P1 |
| **Mourning** | | white | P2 |
| **Sportswear** | | cricket whites or coloured jersey, football kit | P1 |
| **Delivery rider** | | branded T-shirt (pink or orange, generic), helmet, box bag | P1 |
| **Security guard (*darwan*)** | | khaki or blue shirt, cap, stick | P1 |
| **Maid (*bua*) / house help** | | cotton saree tucked, ãchol at waist, broom | **P0** (family dramas) |
| **Tea-stall owner** | | lungi, vest, gamcha | **P0** |
| **Beggar / *fakir*** | | patched clothes, bowl or tin; *baul* or *fakir*: saffron or white robe, *ektara*, long hair | P1 |
| **Baul** | | saffron/ochre robe, *ektara*, long hair | P1 |
| **Santal / Chakma / Garo dress** | | *pinon-hadi* (Chakma), *dakmanda* (Garo), Santal saree | P2 (indigenous stories, accurate references needed) |

### 4.3 Era-specific dress

| Era | Men | Women | Priority |
|---|---|---|---|
| Ancient / Pala-Sena (to 12th c.) | dhoti, *uttariya*, bare chest, jewellery | draped saree without blouse (handle modestly via *uttariya*) | P2 |
| Sultanate / Mughal (13th–18th c.) | *jama* (flared coat), *pagri* with plume, *patka* sash, *nagra*, sword; nobles in brocade; soldiers in chainmail | *peshwaz* gown, *orhni*, jewellery; *begum* veils | P1 |
| *Nawab* / Plassey 1757 | Siraj-style turban, jama, pearls; British redcoat | | P1 |
| Colonial (1800s–1947) | dhoti-panjabi plus shawl (*babu*), *chador*; British: pith helmet, khaki, top hat; *zamindar*: shawl, cane, hookah | saree without/with blouse (*Brahmo* style); British memsahib dress | P1 |
| 1947–1960s | pant-shirt with high waist, *Jinnah* cap, sherwani | saree, big bun, cat-eye glasses | P1 |
| 1971 | *muktijoddha* (above); civilians in lungi or panjabi; Pakistani army olive drab | saree, ãchol over head | P1 (P0 in Dec/Mar) |
| 1980s–90s | bell-bottoms (late 70s), safari suit, big moustache, flared shirt, aviators | big hair, sleeveless blouse, shoulder pads | P1 |
| 2000s | baggy jeans, spiky gel hair, Nokia phone | salwar kameez, *orna* V | P1 |
| Now | §4.2 | §4.2 | **P0** |
| Near future / sci-fi | jumpsuit, glowing trims, visor | same | P2 |

### 4.4 World clothing (coarse)

| Region | Kit items | Priority |
|---|---|---|
| Global modern | suit, jeans, hoodie, dress, skirt, sportswear, pyjamas, raincoat | **P0** |
| Arab / Gulf | thobe plus ghutra (Saudi), abaya | P1 (migrant-worker stories) |
| East Asia | kimono or yukata, hanfu, qipao, hanbok | P2 |
| Africa | dashiki, kente wrap, headwrap | P2 |
| Europe historic | Victorian suit and dress, medieval peasant tunic | P2 |
| Americas | cowboy (hat, boots, vest), Native American (avoid caricature) | P2 |
| Winter | puffer jacket, muffler, *monkey tupi*, shawl | P1 (BD winter reels) |

### 4.5 Fantasy and genre costumes

| Costume | Key parts (makes it readable) | Priority |
|---|---|---|
| Wizard | tall pointed hat, robe with stars, long white beard, staff | P1 |
| Witch / *daini* | pointed hat or wild hair, ragged robe, broom, long nails, hooked nose | P1 (horror-comedy is big) |
| Ghost costumes (human-shaped) | white saree (*petni*), *shakchunni* (married-woman ghost: shankha-pola), *mechho bhoot* (fish ghost), headless (*skondhokata*); in 04-creatures but use the human rig | **P0** (Bangla horror reels) |
| Knight | helmet, chest plate, sword, shield | P1 |
| King / *raja* | crown, cape, sceptre, beard, gold | **P0** (folk-tale *rupkotha*) |
| Queen / *rani* | crown, rich saree or gown, jewellery | **P0** |
| Prince or princess (*rajputro*, *rajkonna*) | light crown, sword (prince), long hair (princess) | **P0** |
| Minister (*montri*), *kotwal*, soldier | turban, sash; spear | P1 |
| Pirate (*jolodoshyu*) | tricorn or bandana, eye patch, hook, striped shirt, cutlass | P1 |
| Ninja | black wrap, mask, katana | P2 |
| Samurai | armour, topknot | P2 |
| Superhero | mask, cape, emblem slot (text or shape), tights | P1 |
| Astronaut | white suit, helmet visor, backpack | P1 |
| Cyberpunk | neon jacket, visor, robotic arm, mohawk | P2 |
| Detective | trench coat, deerstalker or fedora, magnifier, pipe (Byomkesh: white dhoti-panjabi; Feluda: panjabi with shawl) | P1 |
| Ghost-hunter / *ojha* | *ojha*: red cloth, beads, broom, *taabiz*; modern: torch, EMF meter, cap | P1 |
| Clown / joker | | P2 |
| Angel / fairy (*pori*) | wings, halo, wand | P1 |
| Devil / demon (*doitto*) | horns, tail, red skin variant | P1 |

---

## 5. Archetypes and readability

### 5.1 The five readability levers

1. **Shape language:**
   - Circles mean friendly or innocent (hero's kid sidekick, mother).
   - Squares mean stable, strong, stubborn (father, police, boss).
   - Triangles and spikes mean danger or cunning (villain, witch, scheming in-law).
2. **Silhouette:** test by filling the character solid black. Each cast member in a scene must differ in **height,
   build, or head shape** (hair, hat, hijab). The engine should **enforce** this: no two characters in the same shot
   share the same (height, build, headwear) tuple.
3. **Palette:**
   - Hero: warm, saturated (blue, green, yellow).
   - Villain: dark plus one sharp accent (black or purple plus red or gold).
   - Poor: desaturated, patched, brown or faded.
   - Rich: deep jewel tones plus gold.
   - Elder: white or cream.
   - Modern: brights and denim.
   - Traditional: checks, *taant*, red-white.
4. **Posture:**
   - Hero: upright, chest open.
   - Villain: chin up, hands behind back, or hunched-sneaky.
   - Lazy: slouch.
   - Strict: arms crossed.
   - Elder: stoop.
   - Poor: head down.
   - Rich: belly out.
5. **Signature prop:** the one object that names the role (stethoscope, baton, *paan*, cigarette, gold chain, ring
   light, stick, file folder, broom).

### 5.2 Archetype table (each is a preset that picks slots; all are randomisable within bounds)

| Archetype | Shape | Silhouette / body | Palette | Costume (BD default) | Posture / acting | Prop | Priority |
|---|---|---|---|---|---|---|---|
| Hero (young man) | round-square | average-athletic, medium-tall | blue, white, warm | shirt-pant or panjabi | upright, open | phone, bag | **P0** |
| Heroine | round | average | red, pink, yellow | salwar-orna or saree | upright | book, phone | **P0** |
| Villain (urban) | triangle | tall-thin or heavy | black, maroon, gold | suit, sunglasses, gold chain | chin up, smirk | cigarette, gun, cash | **P0** |
| Village villain / moneylender (*mohajon*) | triangle-round | pot-belly | white panjabi, gold rings | panjabi, *paan*-red mouth | sly | ledger, umbrella | **P0** |
| Sidekick / friend | round | short or chubby | bright, mismatched | T-shirt | bouncy, comic | snacks | **P0** |
| Mother (*ma*) | round | average-heavy | soft red, cotton saree | saree ãchol-on-shoulder or head | caring, hands busy | *khunti* / ladle, tiffin | **P0** |
| Strict father (*baba*) | square | broad, middle-aged, moustache | grey, white, brown | panjabi or shirt, glasses | arms crossed, newspaper | newspaper, stick | **P0** |
| Grandmother (*dadi* / *nani*) | round, small | short, stoop | white saree or cream | white saree, ãchol on head, glasses | slow, sits on *pidi* | *paan* box, *tasbih* or hand-fan | **P0** |
| Grandfather (*dada*) | round-tall | thin, stoop | white | panjabi, *tupi*, white beard | walking stick | stick, umbrella | **P0** |
| Naughty kid | round | small, big head | bright, stained | T-shirt, shorts | jumpy, tongue out | slingshot, ball | **P0** |
| Good student (*bhalo chhatro*) | round-square | thin, glasses | uniform | school uniform | upright | books | **P0** |
| Teacher (*shikkhok*) | square | middle-aged | muted | shirt-glasses or *taant* saree | pointing | cane, chalk, register | **P0** |
| Boss | square | heavy, short or tall | suit, dark | suit, tie | leaning back | file, pen | **P0** |
| Lazy employee | round, slumped | slouch | wrinkled pastel | untucked shirt | sleepy | tea cup | **P0** |
| Politician (*neta*) | round-heavy | heavy | white panjabi, *koti* (mujib-coat) | panjabi plus *koti*, *mala* | waving, fist | microphone, garland | **P0** |
| Police | square | broad | uniform | uniform, cap | stiff, whistle | baton, walkie | **P0** |
| Thief (*chor*) | triangle-thin | thin, crouched | dark, stripes (comic) | vest, mask over eyes, cloth bag | tiptoe | sack, torch | **P0** |
| Doctor | square-round | average | white plus blue | white coat | calm | stethoscope, file | **P0** |
| Vendor / hawker | round | thin | faded checks | lungi, gamcha | calling out | basket, scale | **P0** |
| Beggar (*fokir*) | thin, bent | thin | grey-brown, patches | torn clothes | hunched | bowl, stick | P1 |
| Rich man (*borolok*) | round-heavy | heavy | gold, cream | silk panjabi or suit | belly out | cigar, car keys | **P0** |
| Rich woman / *begum* | round-tall | | jewel tones | silk saree, heavy gold, sunglasses | nose up | handbag, phone | P1 |
| Poor man (*gorib*) | thin | thin | faded | lungi, torn vest | head down | — | **P0** |
| Influencer / YouTuber | triangle-round | slim | neon, pastel | trendy, dyed hair | posing, peace sign | phone on selfie stick, ring light | **P0** |
| Ghost-hunter / *ojha* | triangle | thin | red, black | §4.5 | dramatic | broom, torch | P1 |
| Mother-in-law (*shashuri*) | triangle-round | heavy | dark saree, gold | saree, keys at waist | arms crossed, side-eye | keys, *paan* | **P0** (family drama staple) |
| Daughter-in-law (*bou*) | round | slim | red/pink | saree ãchol on head, sindoor or not per script | timid | tray | **P0** |
| *Hujur* / imam | round-tall | beard | white | §4.2 | calm, raised finger | *tasbih* | P1 |
| *Mastan* / gangster | triangle | broad | black, red | open shirt, chain, bandana | swagger | hockey stick, knife | P1 |
| Rickshaw-puller | thin | wiry | faded | §4.2 | pedalling | rickshaw | **P0** |
| Farmer | square-thin | wiry | earth | §4.2 | — | plough, sickle | **P0** |
| Shopkeeper / *dokandar* | round | heavy | vest, gamcha | lungi-vest | sitting cross-legged | scale, *ledger* | **P0** |
| Bus conductor (*helper*) | thin | | | shirt, gamcha | hanging off door | coins | P1 |
| Journalist | | | | vest with pockets, ID | — | mic, camera | P1 |
| Scientist | | | | lab coat, crazy hair | — | flask | P1 |
| Expat (*probashi*) | | | | Gulf workwear or suit | — | suitcase | P1 |

### 5.3 Contrast pairs (the engine should push these apart automatically when both are in a cast)

| Pair | Push apart on |
|---|---|
| Good vs bad | shape (round vs triangle), palette (warm vs dark), posture (open vs closed), brows (up vs angled) |
| Rich vs poor | fabric (silk, gold vs patched, faded), build (heavy vs thin), footwear (shoes vs barefoot), props |
| Old vs young | head ratio, hair colour, stoop, glasses, stick |
| Modern vs traditional | jeans/T-shirt and phone vs lungi or saree and gamcha; hair (fade vs oiled side-part) |
| Urban vs village | footwear, fabric, headwear (cap vs gamcha), skin effect (sweat, dust) |

---

## 6. Rig needs

### 6.1 2D rig (Flat and Doodle; Stick is a simplified subset)

| Component | Needs | Priority |
|---|---|---|
| Skeleton | root, hip, spine (2 segs), neck, head, shoulders, upper/lower arms, hands, upper/lower legs, feet (≈ 16 bones) | **P0** |
| Hands | 6–8 swappable sprites per style: open, fist, point, thumbs-up, hold (grip), wave, palm-out (stop), *namaskar* or *salaam* gesture | **P0** (5); P1 (8) |
| Face layers | head base → ears → hair-back → face → eyes (whites, pupils, lids) → brows → nose → mouth (viseme) → facial hair → glasses → hair-front → headwear | **P0** |
| Turn views | front, ¾, side (profile), back. Front plus ¾ is enough for P0; side for walking and fights; back for "walking away" shots | **P0** (front, ¾, side); P1 (back) |
| Garment deformers | skirts, saree pleats, lungi, burqa and gowns follow the legs as a **tube or bell** that swings, rather than splitting into two legs. Needs a "skirt mode" leg layer | **P0** (the #1 reason South Asian clothing fails in generic rigs) |
| Drape secondary motion | orna, ãchol, gamcha ends, cape: 2–3 bone dangle chains with spring | P1 |
| Poses | stand, walk, run, sit on chair, sit cross-legged on floor (*pidi*, *mora*, prayer), squat (very common in BD), lie, kneel, *sajda* / prostration (careful, respectful), ride (rickshaw, cycle, motorbike, horse, boat oar) | **P0** (stand, walk, sit-chair, sit-floor, squat, lie); P1 (rest) |
| Attachment points | hand-L/R, head-top, back, hip, chest (ID card) | **P0** |

### 6.2 3D rig (Toon World)

| Component | Needs | Priority |
|---|---|---|
| Skeleton | Mixamo-compatible humanoid (≈ 22 bones core, plus fingers) so Mixamo or any humanoid animation retargets; VRM humanoid bone names are the same idea | **P0** |
| Base meshes | one male, one female, one child base; age and build via blend shapes (thin, heavy, belly, old) | **P0** |
| Face | either blend shapes (ARKit-style subset ≈ 15) or **texture-swapped 2D faces on a 3D head** (anime / Animal Crossing approach: cheap and toon-perfect, and lets 2D face art be shared with Flat style) | **P0** (recommend texture faces) |
| Hands | 5 preset finger poses (open, fist, point, grip, relaxed) | **P0** |
| Modular costume | separate skinned meshes per slot weighted to the same skeleton (the Quaternius Universal Base plus Modular Outfits model); full-body garments hide body sections beneath (hide-mask) to avoid clipping | **P0** |
| Cloth | saree, lungi and burqa as skinned "skirt bones" (4–8 dangle bones round the waist) plus spring sim; no real cloth sim | **P0** |
| Sit, lie, ride | IK targets for hands and feet so a character snaps onto chair, rickshaw seat, bike handles | P1 |

### 6.3 Open systems to learn from or borrow

| System | What it is | Licence (verify before use) | Use for us |
|---|---|---|---|
| **Open Peeps** (Pablo Stanley) | hand-drawn mix-and-match people: heads, faces, facial hair, accessories, bodies | **CC0** (confirmed on site) | Direct model for Doodle style's slot system; could seed Doodle parts |
| **Humaaans** (Pablo Stanley) | flat mix-and-match bodies, hair, poses | Widely reported CC0, but one source lists CC BY-NC. **Check the Gumroad page before use** | Model for Flat style; western clothing only |
| **DiceBear** | avatar generator with many styles (incl. Open Peeps remix) | MIT code; per-style licences (many CC0 or CC BY) | Seeded deterministic "same seed → same face" pattern |
| **Quaternius Universal Base Characters plus Modular Outfits** | 6 base 3D bodies, 20 hairstyles, 62 modular outfit parts, rigged | **CC0** | Best 3D template for slot architecture; free starter bodies |
| **Kenney** character packs | low-poly blocky characters | CC0 | Stick or blocky extras, crowd fill |
| **Mixamo** (Adobe) | auto-rigger plus large mocap library | Free with Adobe ID; royalty-free use in projects; **no redistribution of raw files** | Animation source for Toon World acts; retarget onto our skeleton |
| **MakeHuman / MPFB2 (Blender)** | parametric human (age, weight, ethnicity sliders) | Outputs CC0; code AGPL/GPL | Generate base meshes and age or build blend shapes in Blender batch |
| **VRoid Studio / VRM** | anime avatar maker; VRM open format with standard humanoid and expression presets | VRoid output usable commercially by creator; VRM spec open; per-model licence metadata | VRM's expression preset list (happy, angry, sad, relaxed, surprised plus aa, ih, ou, ee, oh visemes) is a good minimal spec |
| **Ready Player Me** | modular web avatars | **Shut down 31 Jan 2026** after Netflix acquisition; do not depend on it | Design lesson only: slot catalogue plus one skeleton |
| **Rhubarb Lip Sync** | audio → viseme timings (A–H, X) | MIT | Offline lip-sync for all styles |
| **LPC (Liberated Pixel Cup) generator** | huge layered sprite character generator | CC BY-SA / GPL mix | Reference for layer ordering and slot taxonomy, not for assets (pixel style) |

---

## 7. Permutation math

### 7.1 Raw combinations

Treat a character as a product of independent slots. With the minimal (bold) P0 sets above:

| Slot | P0 count |
|---|---|
| Age stage | 6 (child, teen, young, adult, middle, elder) |
| Build | 3 |
| Height | 3 |
| Skin tone | 6 |
| Face shape | 4 |
| Eyes | 5 |
| Brows | 6 |
| Nose | 5 |
| Mouth (rest) | 4 |
| Facial hair (men) | 7 |
| Glasses | 6 (incl. none) |
| Hair (gender-appropriate) | ~8 |
| Hair colour | 4 |
| Headwear | ~8 (incl. none) |
| Costume outfit (top/bottom or full-body) | ~30 garments → ~60 valid outfits |
| Pattern / colour | 8 patterns × 10 palettes = 80 |
| Footwear | 3 |
| Accessory | ~6 |
| Held prop | ~10 |

The raw product is around **10¹⁵** combinations. That number is meaningless, because most of those differ only in tiny
face details nobody sees on a phone.

### 7.2 Readable distinctness

What a viewer can actually tell apart in a 9:16 medium shot is the **silhouette plus palette plus face-at-a-glance**.
Count only those slots:

- **Silhouette:**
  - age 6 × build 3 × height 3 = 54 body silhouettes.
  - Hair or headwear outline: about 12 distinct shapes.
  - Garment silhouette: about 8 (pant-shirt, lungi, panjabi-pajama, saree, salwar-orna, burqa, coat, uniform).
  - Total: 54 × 12 × 8 ≈ **5,200** silhouettes (fewer after invalid combinations are removed, ≈ 2,000).
- **Palette families** that read as different: about 10.
- **Face-at-a-glance** (facial hair × glasses × brow-type): about 7 × 3 × 3 = 63, but only about 10 read at medium shot.

So the readable total is ≈ 2,000 × 10 × 10 = **200,000 visually distinct characters**. A reel needs 2–6. Even with
a strong **anti-repeat memory** (never reuse a character in a channel's last 50 reels), that is effectively
inexhaustible.

**The rule of thumb.** Distinctness grows multiplicatively in the *silhouette* slots and only weakly in the
*face-detail* slots. Spend drawing budget on **hair/headwear, garment silhouette, build and age**, and on **palette
patterns** (free). Spend little on noses.

### 7.3 Within-reel distinctness constraint

For a cast of *n* in one scene, the generator should satisfy:

- pairwise different on at least **2 of 4 levers** (silhouette, dominant colour, headwear or hair, age band);
- hero and villain differ on **all 4**;
- named roles get their **signature prop**.

With 5,000 silhouettes and 10 palettes, a cast of 6 satisfies this trivially by random draw with rejection.

### 7.4 Minimal P0 part library per art style (estimate)

| Part group | Count | Notes |
|---|---|---|
| Body bases | 3 (man, woman, child) + baby, toddler variants | age and build by scaling and blend |
| Hands | 5 per side | shared across bodies via scale |
| Face shapes | 4 | |
| Eyes | 5 shapes × (open, half, closed, wide) | expression variants |
| Brows | 6 | rotated for expressions |
| Noses | 5 | |
| Mouths | 4 rest + 6 visemes × 3 moods = 22 | |
| Facial hair | 6 | |
| Glasses | 5 | |
| Wrinkle, blush, tear, sweat overlays | 5 | |
| Forehead marks (teep, sindoor, tilak) | 3 | |
| Hair | 8 men + 6 women + 3 kids + 4 elder = 21 | each front and back layer |
| Head coverings | hijab, ãchol-over-head, tupi, gamcha-head, baseball cap, crown, police cap, helmet = 8 | |
| Tops | shirt, T-shirt, panjabi (short, long), fatua, kameez, blouse, vest/genji, school shirt, coat/blazer, white coat, uniform shirt = 12 | |
| Bottoms | trousers, jeans, pajama, lungi (down, tied-up), salwar, skirt (school), shorts = 8 | |
| Full-body | saree (nivi, tucked, aatpoure), burqa, king/queen robe, gown = 6 | |
| Drapes | orna (V, one-shoulder), gamcha (shoulder), shawl = 4 | |
| Footwear | barefoot, sandal, shoes, boots = 4 | |
| Accessories | watch, bangles, shankha-pola, chain, ID lanyard, tie, bag = 7 | |
| Patterns | solid, check, stripe, floral, jamdani motif, kantha = 6 (procedural) | |
| **Total** | **≈ 150 drawn parts per style** (≈ 100 for Stick/Doodle) | |

About 150 parts and 6 patterns yield the ≈ 200,000 readable characters above and cover around 85–90% of P0 Bangla
reel casts. Adding the P1 sets (era dress, fantasy, wedding, professions) adds about 120 more parts and opens history,
wedding, fantasy and parody genres.

### 7.5 Build order (suggested)

1. **Slot architecture.** Back-to-front layer order, full-body blocking, pattern as separate axis, "skirt-mode" legs.
   Without this, no part library helps.
2. Age and build parameters plus skin ramp: instant silhouette variety with zero new art.
3. Face kit plus expression matrix plus Rhubarb visemes.
4. P0 BD costume set (lungi, gamcha, panjabi, saree ×3, salwar-orna, burqa or hijab, school, police, doctor, office).
5. Archetype presets with readability rules and the cast-distinctness solver.
6. P1: eras (1971, Mughal, colonial, 80s), wedding, fantasy kings and queens, ghosts on the human rig.
7. P2: indigenous dress, world costumes, niche disabilities, sign language.

## Sources

- [Open Peeps (CC0)](https://openpeeps.com)
- [DiceBear Open Peeps README](https://cdn.jsdelivr.net/npm/@dicebear/open-peeps@9.4.2/README.md)
- [Humaaans licence discussion](https://ecampusontario.pressbooks.pub/inclusivemedia/?p=59)
- [Quaternius Universal Base Characters](https://quaternius.com/packs/universalbasecharacters.html)
- [Quaternius Modular Character Outfits — Fantasy](https://quaternius.com/packs/modularcharacteroutfitsfantasy.html)
- [TechCrunch: Netflix acquires Ready Player Me](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/)
- [FrameVR: RPM closure](https://learn.framevr.io/blog/rpm-closure)
- Rhubarb Lip Sync (GitHub, DanielSWolf/rhubarb-lip-sync, MIT)
- VRM specification (vrm.dev), MakeHuman / MPFB2 (makehumancommunity.org), Mixamo terms (helpx.adobe.com)
