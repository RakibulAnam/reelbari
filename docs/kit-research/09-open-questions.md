# 09 Open questions: answers for the audit round

This file answers the open questions in MASTER §7 that block a spec. It is research only: nothing here is implemented,
nothing was installed and no paid call was made. Facts checked on the web on 2026-12-17 are cited at the end of each
section. Where a source was missing or two sources disagreed, the text says **unverified** and names the check to run.

Priority key, as in every file: **P0** needed for most Bangla reels · **P1** common · **P2** niche.

| § here | Answers MASTER §7 item |
|---|---|
| 1 Speech without mouths | 14 |
| 2 Voices and TTS | 15 |
| 3 Crowds and extras | 16 |
| 4 Bangla text and type | 11 (fonts), 17 |
| 5 Child safety, accessibility, platform | 18, 19, 32 |
| 6 Places and series continuity | 21, 22 |
| 7 Water, cloth, hair, fire | 30, 31 |
| 8 Real people and stereotypes | 23, 24, 25 |
| 9 Render cost and Remotion licence | 26 |
| 10 English reels | 28 |
| 11 Short answers to the rest | 12, 13, 20, 27 |
| 12 What this adds to the kit | all |

---

## 1. Speech for characters without a normal mouth (MASTER §7.3 #14)

### 1.1 The answer: one "speaker signal" with six renderers

Every line in the script already has a speaker and, from the TTS, word timings (the engine's `msedge-tts` call returns
Edge "WordBoundary" offsets). Treat that as one **speaker signal**: a per-frame value made of `talking` (on/off), an
`amplitude` envelope (from the audio file) and a `viseme` (from word or phoneme timings). Each creature recipe then
names **how it shows speech**, picked from six renderers. Animation has used all six for decades, so none needs
invention:

| Renderer | Who uses it | What moves | Reference practice |
|---|---|---|---|
| `mouth.viseme` | humans, toon animals with lips (cat, jackal, monkey), living objects with drawn mouths | the 9-shape Rhubarb set (07 §2.5) | Hanna-Barbera, Preston Blair charts |
| `mouth.hinge` | beaks, snouts, crocodile, fish, puppets, boxes and kettles whose lid is the "mouth" | one jaw or lid angle driven by amplitude, closed on A (M/B/P) | Muppet-style "flap" puppetry; Animal Crossing-style hinge |
| `body.bob` | mouthless creatures: slime, egg, rock, blob ghost, pot | squash-and-stretch of the whole body on syllable peaks, plus a small lean toward the listener | Kirby, Pixar's Luxo Jr. (acts with the body, not a mouth) |
| `glow.pulse` | spirits, jinn of smoke, wisps, robots, a magic lamp, a phone or radio voice | emissive intensity or a ring that pulses with amplitude, colour coded per speaker | HAL 9000's lens, BB-8 and R2 lights, game "talking orb" UIs |
| `fx.emit` | smoke jinn, fire spirits, water spirits, wind | particle emission rate and plume size follow amplitude (smoke puffs on stressed syllables) | Genie smoke, Calcifer's flame |
| `text.only` | silent or unseen speakers: the skondhokata (headless ghost), a mysterious letter, a thought, the "khona" voice heard in the dark | a speech bubble, scroll or ghost-text that types on at TTS word timings; no face movement | comics, silent-film intertitles |

Rules that make these read in a 2-second shot:

1. **Exactly one speaker cue moves at a time.** Listeners hold still or blink. The eye finds whoever is moving.
2. **Hair-over-face ghosts** (the pettni or shakchunni with long hair) get `body.bob` on the head plus a slow `hair`
   sway (see §7), never a visible mouth. This is scarier and avoids lip-sync on a hidden face.
3. **Headless beings** (skondhokata) speak through `text.only` plus a voice with a reverb tail and a small neck-stump
   `glow.pulse` if the reel is comedy; in horror, voice only.
4. **Objects with faces** (a talking kettle, a rickshaw, a mango): if the face kit is drawn on, use `mouth.viseme`;
   if the object has a lid, door or opening, use `mouth.hinge` on that part (kettle lid, almirah door, letterbox
   slot), which reads as more charming and needs no new art.
5. **Off-screen and device voices** (phone, radio, TV, loudspeaker, azan from a distant mosque): the device gets
   `glow.pulse` on its speaker grille or screen plus a band-pass audio filter. Never animate a phone face.
6. **Crowds and groups** speaking together (a chorus of frogs, villagers shouting): `mouth.hinge` on 3 to 5 front
   members with seeded offsets, the rest `body.bob`.

### 1.2 Lip-sync on muzzles and beaks

Animal heads do not need a different viseme set; they need a **different mapping** from the same 9 shapes:

| Rhubarb shape | Human mouth | Muzzle (dog, jackal, tiger, cow) | Beak (crow, parrot, duck, hen) | Hinged object |
|---|---|---|---|---|
| X rest / A (M B P) | closed | jaw closed | beak closed | lid closed |
| B (most consonants, EE) | slightly open | jaw 10°, lips pulled back | beak 8° | lid 10° |
| C (EH, AE) | open | jaw 20° | beak 15° | lid 20° |
| D (AA) | wide | jaw 30°, tongue visible | beak 25°, tongue visible | lid 35° |
| E (AO, ER) | slightly round | jaw 15°, cheeks narrowed | beak 12° | lid 15° |
| F (OO, W) | puckered | jaw 8°, snout pushed forward 3% | beak 5° + head forward | lid 8° |
| G (F, V) | teeth on lip | treat as B | treat as B | treat as B |
| H (L) | tongue up | treat as C | treat as C | treat as C |

The muzzle and beak columns need only a **jaw bone and one tongue sprite** per head, which the creature face kit
already lists. In 2D the jaw is a separate path that rotates around a pivot under the ear; in 3D it is one bone with a
morph target for the cheek. Snouts must also do two non-speech acts that sell an animal: a **sniff** (nostril scale
pulse) on silence and an **ear flick** on the listener. Smoothing: hold each shape at least 2 frames at 30 fps
(Rhubarb's own output does this) and blend 1 frame between shapes. For beaks, snap without blending; birds look wrong
when beaks ease.

**Where visemes come from.** The cheapest path is the TTS word timings the engine already has: spread each word's
duration across its syllables and pick the viseme from the Bangla vowel in each syllable (the map in 07 §2.5). Use
Rhubarb's phonetic recogniser (MIT) only for audio that has no timings, such as an English OpenAI voice. The amplitude
envelope is the fallback for every renderer and needs no phonetics at all.

### 1.3 Creature voices: casting rules

A creature voice is a base TTS voice plus a **zero-cost ffmpeg chain**, chosen by body size and nature:

| Creature class | Base voice | Chain | Example |
|---|---|---|---|
| Small (mouse, sparrow, frog child) | child preset (§2) | pitch +4 to +6 semitones, slight speed-up | Ghoti the sparrow |
| Large (tiger, elephant, demon) | adult male, slow | pitch −3 to −5 semitones, low shelf +3 dB, short room | Shere-style tiger |
| Ghost, female (pettni, shakchunni) | adult female, slow | nasal band-pass 900 to 2,500 Hz ("khona"), +3 dB at 1.2 kHz, long reverb, 2% pitch wobble | the khona voice of 01 |
| Ghost, male (mamdo, brahmodaitya) | adult male | pitch −2, reverb, faint reversed-echo pre-roll | |
| Jinn, smoke spirit | adult male | pitch −4, chorus, reverb | |
| Robot, device | any | ring-modulator at 30 to 60 Hz or a bit-crush, plus band-pass | |
| Talking object (kettle, mango) | child or comic adult | pitch +2, speed +5% | |

One rule binds them: **the same character always gets the same base voice and chain across a series** (stored in
the series canon, §6.3). Pitch shifts above ±6 semitones sound like chipmunks or monsters and should be refused.

**Kit implications.** New field `speech: viseme | hinge | bob | glow | emit | text` on every creature and prop recipe
(P0). A `speaker signal` module shared by all four styles (P0). Jaw bone and tongue sprite in every muzzle and beak
part (P0). A `voice chain` preset table in the sound kit (P0 for ghost and animal, P1 for the rest). A speech-bubble
and ghost-text kit (P1).

Sources: Rhubarb Lip Sync (MIT, already cited in 07); the engine's `src/lib/tts.ts` (Edge word boundaries).

---

## 2. Voices and TTS: dialects, ages, genders, and what is free (MASTER §7.3 #15)

### 2.1 What exists, with terms

| Option | Bangla voices | Price | Licence and commercial terms | Fit |
|---|---|---|---|---|
| **Edge TTS** (the browser read-aloud endpoint the engine uses now) | bn-BD: Nabanita (F), Pradeep (M). bn-IN: Tanishaa (F), Bashkar (M). Four voices in all. | Free | No public licence. It is Microsoft's endpoint for the Edge browser's read-aloud feature, reached through community libraries; Microsoft can change or block it at any time and gives no commercial right. The same voices are sold through **Azure Speech** (free tier 0.5 M characters a month; paid neural rate per 1 M characters, not shown in the pages fetched: **unverified**, check the Azure calculator). | Good quality, word timings, prosody (rate, pitch, volume) via SSML. Risky as the only supplier. |
| **Gemini TTS** (Gemini 2.5 Flash TTS, Flash-Lite preview TTS) | bn-BD is on the supported list (Preview on one Google page, GA on another). About 30 prebuilt voices that work in every language; style is set by a natural-language prompt ("an old village woman, whispering"). Up to two speakers in one call. | Flash: $1 per 1 M text tokens in, $20 per 1 M audio tokens out; 25 audio tokens per second. A 60 s reel of speech ≈ 1,500 tokens ≈ **$0.03**; Flash-Lite ≈ **$0.015**. | Paid API under Google Cloud terms; output usable commercially. | Best for **age, mood and accent by prompt**. Check Bangla pronunciation of conjuncts before relying on it. |
| **Google Cloud TTS, Chirp 3 HD** | bn-IN Chirp 3 HD voices (names like Achernar, Zephyr; both genders). Also older bn-IN Standard and WaveNet voices. No bn-BD Chirp voice found. | Chirp 3 HD: first 1 M characters a month free, then $30 per 1 M characters. Standard voices: 4 M free, then $4 per 1 M. | Paid API, commercial use allowed. | A 60 s Bangla line set is about 800 characters, so the free tier covers about 1,200 reels a month. Accent is Kolkata. |
| **MMS-TTS** (Meta, `facebook/mms-tts-ben`) | One voice | Free to run | **CC BY-NC 4.0: no commercial use.** | Rule out. |
| **Piper** | A `bn_BD` folder exists in `rhasspy/piper-voices`; voice names and quality not listed on the page | Free, runs on CPU in real time | The repository shows MIT; each voice has its own model card and the dataset licence can differ. **Unverified**: read the bn_BD `MODEL_CARD` before use. | Offline fallback if its licence allows. |
| **Coqui XTTS-v2** | Bangla not in its 17 languages; voice cloning | Free to run | **Coqui Public Model Licence: non-commercial, and it covers the generated audio.** Coqui stopped trading; no route to a commercial licence was found. | Rule out. |
| **Indic Parler-TTS** (AI4Bharat) | Bengali officially supported, 140 h of Bengali data; named speakers Arjun, Aditi (recommended), Tapan, Rashmi, Arnav, Riya. Style controlled by a text description (gender, pitch, pace, emotion, noise). | Free to run; needs a GPU for speed | **Apache 2.0**, commercial use allowed (gated download: accept terms on Hugging Face). | Best open option: it does ages, moods and pace by description. Accent tends to Indian Bangla. |
| **AI4Bharat Indic-TTS** (FastPitch + HiFi-GAN) | Bengali multi-speaker (male, female) | Free to run | Repository is MIT; the checkpoints' licence is **not stated** on the repository page. Check the release page before use. | Fallback only. |
| OpenAI TTS (the engine's "Pro" voices) | No Bangla voice of its own; reads Bangla with an English accent | Paid | Commercial use allowed | English reels only (§10). |

### 2.2 Dialects

No free or paid TTS found offers **Dhakaiya, Chittagonian, Sylheti, Noakhali or Barishal** voices. Chittagonian
(ISO 639-3 `ctg`) and Sylheti (`syl`) are classed as separate languages and are hard for standard-Bangla listeners;
Noakhali and Barishal are strong regional varieties; Dhakaiya (Kutti) is the old-Dhaka comic voice. The practical
answer has three levels:

1. **Lexical flavour, standard voice (P0).** The script writer marks a character `dialect: dhakaiya | ctg | syl |
   noakhali | barishal | kolkata` and writes 2 to 4 signature words per line in that dialect, spelt as the dialect
   sounds (for Dhakaiya: "কুট্টি" turns such as "হালায়", "কইলাম"). The standard voice reads them. Audiences already
   accept this from TV natoks, where actors approximate.
2. **Prompted accent (P1).** Gemini TTS and Indic Parler-TTS take a style description. Test whether "speaks with a
   Chittagong accent" changes anything; if not, keep level 1.
3. **Recorded or fine-tuned voice (P2).** Hire one voice actor per dialect for a small set of reusable exclamations
   and catchphrases ("আরে বাপরে", laughs, calls), recorded once and cut into the sound kit. Never clone a real
   person's voice without a signed release.

Never use dialect as the joke itself (the "Noakhali man is stupid" pattern): see §8.

### 2.3 Age and gender variety from four voices

With only two bn-BD and two bn-IN voices, variety comes from **voice presets** = base voice + SSML prosody + the ffmpeg
chain. Starting values (to tune by ear):

| Preset | Base | Pitch | Rate | Extra |
|---|---|---|---|---|
| Boy, 6 to 10 | Nabanita (F) | +15% | +8% | brighter EQ; a child should not be a pitched-up man |
| Girl, 6 to 10 | Nabanita | +20% | +8% | |
| Teen boy | Pradeep | +8% | +5% | |
| Teen girl | Tanishaa or Nabanita | +6% | +5% | |
| Young man | Pradeep | 0 | 0 | |
| Young woman | Nabanita | 0 | 0 | |
| Kolkata man / woman | Bashkar / Tanishaa | 0 | 0 | used for West Bengal characters and the "probashi" cousin |
| Father, uncle | Pradeep | −6% | −5% | |
| Mother, aunt | Nabanita | −4% | −4% | |
| Grandfather (dadu, nana) | Pradeep or Bashkar | −10% | −12% | 1.5% tremolo at 5 Hz |
| Grandmother (dadi, nani, thakuma) | Tanishaa | −6% | −12% | tremolo, softer |
| Narrator, calm | Pradeep or Nabanita | −2% | −6% | close-mic EQ |
| Narrator, horror | Pradeep | −8% | −10% | reverb, low drone bed under it |

That gives about 15 human presets plus the creature chains in §1.3, which is enough for a 4-character reel without
two characters sharing a sound. A **distinctness rule** follows: within one reel no two characters may share base voice
*and* a pitch within 5% of each other. If the cast is too large for that, the director assigns the narrator to carry the
minor parts in reported speech.

### 2.4 Supplier plan

- **P0:** keep Edge TTS for free tiers and drafts, but put every voice behind a `voice preset` id, never a raw voice
  name, so the supplier can change without touching scripts or series canon.
- **P0:** add Google Chirp 3 HD or Azure Speech (the same voices as Edge, under a paid licence) as the **commercial
  fallback** for paying customers. With the free tiers this costs nothing at low volume.
- **P1:** trial Gemini Flash TTS and Indic Parler-TTS on 20 test lines covering conjuncts, numbers, dialect words and
  child, elderly and ghost prompts. Score by native listeners. Gemini wins if accent and age prompts work; Parler wins
  if self-hosting on a GPU box is acceptable.
- **Rule out** MMS-TTS and XTTS-v2 for licence reasons.

**Kit implications.** A `voice preset` table (P0) and a per-character `voice` field in the cast and series canon
(P0). A `dialect` field on characters plus a dialect word list for the script writer (P1). A small recorded
exclamation pack per dialect (P2). A TTS supplier interface with retry, timeout and fallback (already the project
rule in memory).

Sources: Microsoft Azure Speech language support (bn-BD and bn-IN neural voices) and pricing page (F0 free tier);
Google Cloud TTS Gemini-TTS docs and pricing; Google Cloud TTS voices list (bn-IN Chirp 3 HD); Hugging Face model cards
for `facebook/mms-tts-ben`, `ai4bharat/indic-parler-tts`, `coqui/XTTS-v2` (licence file and community discussions on
Coqui's closure), `rhasspy/piper-voices`; GitHub `AI4Bharat/Indic-TTS`.

---

## 3. Crowds and extras (MASTER §7.3 #16)

### 3.1 How games and animation do it

Films and games split a crowd into rings with dropping detail: a few fully rigged hero extras, a middle ring of
cheap cards or **instanced** meshes (one draw call for N copies, per-instance colour and time offset) animated by
**vertex-animation textures** (a cycle baked into a texture so no skeleton is needed), and a far ring of **impostors**
or painted silhouettes. Sports games fill stands with 4 to 8 frame cheer cards at random phases; limited TV animation
holds background figures still or cycles 2 frames.

### 3.2 The crowd spec for this engine

One `crowd` recipe, rendered in three rings, the same in all four styles:

| Ring | Distance and size on a 1080×1920 frame | 3D (Toon World) | Flat, Stick, Doodle | Count |
|---|---|---|---|---|
| **Hero extras** | foreground, figure taller than 600 px | the full character rig with a cheap archetype, one simple loop act | the full 2D rig | 0 to 4 |
| **Mid ring** | 200 to 600 px tall | `InstancedMesh` of a low-poly body (under 500 triangles) with VAT idle, walk, cheer, point; per-instance colour from the era and region palette | SVG `<use>` of 6 to 10 body cards with 2 to 4 frame loops and a random phase | 10 to 60 |
| **Far ring** | under 200 px | a few impostor quads or a scrolling silhouette strip on a plane | one silhouette strip (02 crowd strips), parallax-scrolled | unlimited |

Rules:

1. **No clone faces.** Mid-ring figures have no facial features at all (a skin-tone oval or a back view). Faces only
   in the hero ring, where the distinctness solver (03 §7.3) applies.
2. **Costume from the setting.** Each crowd member's colours and silhouette come from the era and region overlay
   (lungi and genji for a village haat, school uniforms for a school field, burqa, sari, shalwar mix weighted by place).
   The palette is a weighted list in the region overlay, so a Dhaka office crowd and a Sylhet tea-garden crowd differ.
3. **Crowd reactions are one parameter.** `crowd.state: idle | walk | gather | cheer | gasp | flee | laugh | pray`
   drives every ring at once, with a 0 to 300 ms random delay per member so a reaction ripples outward.
4. **Crowd sound is one bed.** A walla loop per place (haat, stadium, school, mosque courtyard, protest) with a
   reaction sting synced to `crowd.state` changes. Bangla walla can be made from layered TTS murmurs at −25 dB with
   heavy reverb.
5. **Budget.** A 3D shot may hold at most 4 skinned rigs plus 2 instanced crowd meshes. At 60 mid-ring instances of
   500 triangles that is 30 k triangles in 2 draw calls, trivial even for software WebGL (§9).
6. **Sacred and sensitive crowds** (Eid jamaat, puja, funeral, protest, 1971) are review-gated (§8.3) and never use
   comic reaction states.

**Kit implications.** `crowd` recipe with ring counts and a `state` (P0). Six to ten mid-ring body cards per style and
era (P0 for modern village and city; P1 for others). One instanced low-poly crowd body plus 4 VAT clips for 3D (P1).
Silhouette strips per place (P0, already in 02). Walla beds per place (P1).

Sources: three.js `InstancedMesh` and `BatchedMesh` docs; common VAT and impostor practice (e.g. Unity and Unreal
crowd and imposter workflows); Hanna-Barbera limited-animation practice. These are well-established techniques rather
than single citable claims.

---

## 4. Bangla text and typography (MASTER §7.2 #11, §7.3 #17)

### 4.1 Shaping: which renderer is safe

Bangla needs a full OpenType shaper: conjuncts form through hasanta (virama) clusters, reph moves above the next
consonant, and pre-base vowel signs (ি, ে, ৈ) are typed after the consonant but drawn before it.

| Surface | Shapes Bangla correctly? | Use |
|---|---|---|
| HTML text in Remotion (DOM) | **Yes.** Chromium shapes all text with HarfBuzz. | **Default for every caption, title and sign that can be a DOM layer.** |
| SVG `<text>` in headless Chrome | **Yes**, same HarfBuzz path, if the font is loaded before the frame renders. | Flat, Stick, Doodle signage. |
| Canvas 2D `fillText` | **Yes** in Chromium. | Text drawn into 3D textures (below). |
| three.js text geometry (`TextGeometry` with typeface JSON) and `opentype.js` path layout | **No.** They map characters to glyphs one by one, with no Indic reordering or conjunct substitution. | Never for Bangla. |
| troika-three-text (SDF text in three.js) | **Unverified for Indic**; it does its own layout and may not reorder pre-base vowels. Test before use. | Avoid until tested. |
| `harfbuzzjs` (HarfBuzz compiled to WebAssembly) | Yes; returns shaped glyph ids and positions, which can be turned into SVG paths. | Only if text must become geometry (3D extruded titles, write-on stroke paths). |

So the rule is: **Bangla in 3D is a texture, never geometry.** Draw the sign, calendar page or chalkboard with
Canvas 2D (`CanvasTexture`) or render it as a DOM layer over the 3D canvas. A one-line test fixture belongs in CI:
render "ক্ষ্ম, র্ক, ন্ত্র, কি, কে, কৈ, শ্রী, ১২৩" in every font and surface and compare with a reference PNG.

**Font loading in Remotion.** Fonts must finish loading before the first frame, or the first frames render with a
fallback and then jump. Use `@remotion/fonts` `loadFont()` or a `FontFace` load wrapped in `delayRender` /
`continueRender`, and set `font-display: block`. The project already ships Anek Bangla, Baloo Da 2 and Hind Siliguri
WOFF2 files in `public/fonts`.

### 4.2 Font licences

| Font | Licence | Status | Role |
|---|---|---|---|
| Noto Sans Bengali, Noto Serif Bengali | SIL OFL 1.1 | Verified (Google Fonts, Noto project) | Fallback for every glyph; documents, newspapers, official signage |
| Hind Siliguri | SIL OFL 1.1 | Google Fonts | **Captions** (clear at small sizes, good digits) |
| Anek Bangla | SIL OFL 1.1, variable width and weight | Google Fonts | Titles and signage that must fit a box (width axis) |
| Baloo Da 2 | SIL OFL 1.1 (Baloo 2 Project Authors, EkType) | Verified on Fontsource and upstream; closes MASTER #11 | Kids, comedy, title cards |
| Galada | SIL OFL 1.1 (Black Foundry) | Verified on Fontsource; closes MASTER #11 | Hand-lettered, cinema-poster and romantic titles |
| Tiro Bangla | SIL OFL 1.1 (John Hudson, Fiona Ross) | Fontsource | Literary, historical, book pages, wedding cards |
| Kalpurush | SIL OFL (the developer's GitHub repository includes the OFL text) | Check the file in the copy used | Classic newspaper and computer-era Bangla |
| SolaimanLipi | **Mixed.** Older Ekushey bundles say GPL 2+; Ekushey later said all its fonts move to OFL; some mirrors say OFL 1.0. | **Unverified**: use only a copy whose bundled licence file says OFL, or skip it | Optional "1990s to 2000s computer print" look |

OFL allows embedding in rendered video with no attribution on screen; only redistributing the font files has
conditions. GPL fonts are also safe to *render* into video, but bundling them in a shipped app is murkier, which is one
more reason to prefer the OFL fonts.

### 4.3 Caption and on-screen text rules for 9:16

| Rule | Value | Why |
|---|---|---|
| Caption font size | 54 to 64 px Bangla on 1080×1920 (Hind Siliguri 600); English 50 to 58 px | Bangla has tall above- and below-base marks; it needs about 10% more size than Latin to read the same |
| Line height | 1.45 to 1.55 for Bangla (1.25 for Latin) | Room for ি ী ু ূ and reph |
| Characters per line | max 26 to 30 Bangla characters; max 32 to 36 Latin | Fits the safe width at that size |
| Lines | max 2 | |
| Safe zone | keep captions between 62% and 80% of frame height, away from the right-side button rail and the bottom caption and description overlay of Facebook Reels | Platform UI covers the bottom ~20% and right ~12% |
| Contrast | white text with a 6 to 8 px dark stroke (or a 60% black pill) so contrast exceeds 4.5:1 over any set | WCAG 1.4.3 level for text over busy art |
| Digits | Bangla digits (০-৯) in Bangla reels for prices, dates, clocks; Latin digits on phone UIs, car plates, jersey numbers and anything that shows them in real life | Matches what viewers see daily |
| Dates | calendar props carry three lines: Gregorian, Bongabdo (Bangla year: Gregorian year − 593 from Pohela Boishakh on 14 April, − 594 before it) and Hijri (computed by a tabular algorithm; tag it approximate) | Real Bangladeshi wall calendars print all three |
| Mixed Bangla and English on one line | allowed; set both in a font family with both scripts (Hind Siliguri, Anek, Baloo Da 2 all have Latin) so baselines match | Code-switching is normal speech |
| Word-by-word caption highlight | use TTS word timings; highlight the whole word, never split a conjunct | Splitting a cluster shows broken glyphs |

### 4.4 Rickshaw-art lettering

Rickshaw art (on UNESCO's Representative List since 2023) uses bold, outlined, shadowed letters in bright flat colours,
often with a drop shadow in a second colour, a white inline, and floral or star ornaments. No free font imitates it
(08 is right). The cheap route is a **text style, not a font**: take Galada or Baloo Da 2 ExtraBold and stack 4 SVG
layers (a dark offset shadow, a thick coloured outline, the fill, a thin white inline offset up-left) with a palette
from the rickshaw-art set (hot pink, parrot green, cobalt, yellow, red). Add 6 to 10 ornament SVGs (flowers, birds,
stars, the tin-plate border). This is P1; a bespoke hand-lettered font is P2 and would need a hired letterer.

### 4.5 Text animation

| Effect | How | Shaping safe? |
|---|---|---|
| Typewriter, word by word | reveal whole grapheme clusters (`Intl.Segmenter` with `granularity: "grapheme"`), never code points | Yes |
| Chalkboard write-on | render the whole line as DOM or SVG text in a chalk font colour, then reveal it with an animated mask that follows a left-to-right path with a slight wobble, plus chalk-dust particles and a chalk-scrape SFX | Yes, because the text itself is never split |
| True stroke write-on (pen tracing each letter) | shape with `harfbuzzjs`, convert glyphs to paths, animate `stroke-dashoffset` on the outline, then fade in the fill | Yes, but costly to set up; P2 |
| Bounce, pop, wave per letter | animate per grapheme cluster, not per code point | Yes |
| Sound words (ধাম!, ঠাস!, ক্যাঁচ!) | a sound-word kit (07) using Baloo Da 2 or the rickshaw style | Yes |

**Signage safety filter.** Every LLM-written string that lands on a sign, newspaper, screen or poster passes a check
before render: a blocklist of real brand names, political parties and slogans, real living people's names and slurs
(Bangla and English, including transliterations), plus a "fictional brand" generator that swaps any real brand for a
made-up one ("Pran" → "Prantik", never the real logo). P0, because one real brand on a sign can trigger a takedown.

**Kit implications.** A `text surface` rule (DOM, SVG, CanvasTexture; never geometry) (P0). A caption style spec with
the values above (P0). A shaping test fixture in CI (P0). Font set of six OFL families (P0). Calendar triple-date
helper (P1). Rickshaw text style and ornaments (P1). Grapheme-safe text animator (P0). Signage filter (P0).

Sources: Chromium uses HarfBuzz for text shaping (Chromium design docs); Microsoft OpenType Indic script development
notes and W3C "Typographic character units in complex scripts" (conjuncts must never be split); Fontsource and upstream
repositories for Baloo Da 2, Galada and Tiro Bangla (OFL 1.1); potasiyam/Kalpurush on GitHub; Ekushey blog and
fonts.maateen.me for SolaimanLipi; Remotion fonts docs; UNESCO 2023 listing of rickshaws and rickshaw painting in
Dhaka.

---

## 5. Child safety, accessibility and platform rules (MASTER §7.3 #18, #19, #32)

### 5.1 Meta rules that matter for animated reels

- **Two rule sets for money.** To earn, a page must meet both the **Partner Monetization Policies** (judges the page)
  and the **Content Monetization Policies** (judges each post). Categories that are ineligible or restricted include
  tragedy and conflict, violent content, debated social issues, adult content, drug and alcohol use, and misleading
  medical information. Horror with gore, war scenes (1971) and domestic violence may each lose monetisation even when
  they are allowed to stay up.
- **Original content.** Since July 2025 Meta cuts reach and monetisation for accounts that repost others' work with
  minor edits, and in 2026 it published a definition of "original" (produced by the creator, or transformed with new
  material). Engine-made animation from our own kits is original; **the risk is our own repetition**, because many
  near-identical reels from one page can look like duplicates. The freshness engine is also a monetisation safeguard.
- **AI labels.** Meta asks for an AI label on photorealistic AI content; reports say clearly stylised cartoons and
  animation do not automatically need one, but detected AI content without a label can lose recommendations. Since this
  engine uses AI for scripts and voices, the **safe default is to set the "AI info" label** when posting through the
  API, which costs nothing. (Secondary sources; check Meta's current creator guidelines before freezing.)
- **Children on Facebook.** Facebook requires users to be 13 or older and has no "made for kids" setting like
  YouTube's. A reel meant for children is still watched in an adult feed, so it must meet adult-feed rules too. Never
  target under-13s in captions or hashtags ("for kids", "শিশুদের জন্য") on a monetised page without checking the page's
  policy standing; prefer "family" framing.

### 5.2 What a child character may suffer on screen

Proposed rule table (to be approved by the product owner; P0 because kids are P0 characters):

| Situation | Allowed | Not allowed |
|---|---|---|
| Comedy mishaps | slipping, falling in mud, being chased by a goose, a pillow fight, getting soaked | injuries with blood, a fall from height that would really harm |
| Adult discipline | a scolding, a raised finger, being sent to the corner, a slipper waved in the air and a chase that ends in a hug or a laugh | **any adult hitting a child on screen**: cane strikes, slaps, ear-pulls, slippers landing. Show the threat at most, cut away before contact, and never as the punchline |
| Horror | a child sees the ghost, runs, hides; a child as the hero who solves it | a child as the victim of a death, possession shown as bodily harm, a child in danger at the end with no rescue |
| Bullying | shown only when the story resolves it (the bully learns, an adult helps) | bullying as the joke |
| Gender and marriage | | child marriage, dowry or "who will marry her" jokes about a child |
| Body | | jokes about a child's weight, skin colour or disability |
| Animals | an animal in comic peril that escapes; Eid-ul-Adha shown as the market, the cow as a beloved companion, and the meat shared | **no sacrifice on screen, no blood**; cut to after; no harm to animals as comedy (§3.3 of MASTER already bans gore) |

The engine enforces it with a `minor: true` flag on cast members and a check on the shot list: any `hit`, `kick`,
`throw at`, or `fall` action whose target is a minor and whose actor is an adult is rewritten to a threat plus cut,
and any horror beat that ends with a minor in harm is rejected back to the script writer.

### 5.3 Photosensitivity

- **WCAG 2.3.1 (level A):** nothing flashes more than **three times in any one-second period**, unless the flash is
  below the general and red flash thresholds. The general threshold is a flash area larger than about a quarter of a
  10° field of view (at typical viewing, roughly 25% of a phone screen).
- **ITU-R BT.1702-3 (2023), which Harding analysers implement:** a sequence is harmful when concurrent flashes cover
  **more than 25% of the screen** *and* there are **more than three flashes (six luminance changes) in any one
  second**. A flash is a luminance change of 20 cd/m² or more where the darker frame is below 160 cd/m². **Any
  transition to or from saturated red** is treated as potentially harmful in its own right. Regular patterns
  (stripes, checkerboards) that fill much of the screen are also restricted.

Engine rules (P0, since lightning, `flash`, glitch and twinkling lights are already in the effects kit):

1. Full-screen `flash` and `lightning`: at most **3 per second, and at most 2 per second by our own margin**, each
   lasting at least 2 frames, with luminance change capped (white at 70% opacity, not 100%).
2. A flashing area under 25% of the frame (a blinking bulb, a phone notification) has no rate limit.
3. No full-screen red flashes; red alarm lights flash at most 1 per second and stay under 25% of the frame.
4. No full-screen high-contrast stripe or checker patterns that move (glitch effects use small blocks).
5. A **flash linter** runs on the rendered frame list before encoding: compute mean relative luminance per frame (or
   per quadrant), count luminance swings above the threshold in every 1 s window, and fail the render or dim the
   effect. This needs no Harding licence and costs milliseconds.

### 5.4 Captions and colour

Captions on by default, burned in (most Facebook viewers watch muted). The caption spec is §4.3. Status colours
(health bars, right and wrong answers in quiz reels) must not rely on red versus green alone: add a tick or cross icon
and use the Okabe-Ito colour-blind-safe pairs (blue and orange) for anything that encodes meaning.

**Kit implications.** `minor` flag and a child-harm rule check (P0). Flash linter and effect caps (P0). AI-label
default on publish (P0). Monetisation-risk tags on genres and beats (`tragedy`, `violence`, `social issue`) so the
director can warn the user before render (P1). Colour-blind-safe status palette (P1).

Sources: Meta creators site (Content Monetization Policies, Partner Monetization Policies; tragedy and conflict as
ineligible); TechCrunch and Search Engine Journal, July 2025 (unoriginal-content crackdown); Tubefilter and MediaPost,
March 2026 (Meta's definition of original content); W3C WCAG 2.2 Understanding SC 2.3.1; ITU-R BT.1702-3 (2023);
Harding test (Wikipedia, for its basis in the ITU and Ofcom guidance); Okabe and Ito colour-blind-safe palette.

---

## 6. Moving between places, and continuity across a series (MASTER §7.3 #21, #22)

### 6.1 Moving between places in one reel

Short reels have no time for a walk, so use the grammar TV and animation use. The director picks one **bridge** per
place change from this table, by beat role and pace:

| Bridge | How it looks | When |
|---|---|---|
| **Exit and enter** | character walks out of frame left, enters the next place from the right (screen direction kept) | default; keeps left-to-right as "going there" |
| **Door match** | close on a door opening from one side; the next shot is the other side of a door | going into a building |
| **Vehicle window** | inside a rickshaw, bus or launch, the window shows the landscape scrolling; cut to arrival | long journeys, P0 because rickshaws and buses are P0 props |
| **Map hop** | a hand-drawn map with a dotted line (Doodle style in any style) | journeys between districts or countries |
| **Establishing shot** | 1 to 1.5 s wide of the new place with an ambient bed swap, before any dialogue | every new place, unless the cut is a reaction |
| **Sound lead (J-cut)** | the next place's ambience starts 0.3 to 0.5 s before the picture cuts | every place change; costs nothing |
| **Time skip** | clock spin, sun or moon arc, a title card ("৩ দিন পর"), a calendar page tear | time changes |
| **Match cut** | an object or shape in shot A matches shot B (a tea cup becomes the moon) | P2; for flourishes |

Continuity rules: keep screen direction for a journey; keep each character's clothing and held items unless the
script changes them; keep the time of day and weather unless a time skip is shown; carry wetness, mud or a bandage
forward as a state until the script removes it.

### 6.2 What locks in a series

A series ("Part 1/5") stores a **canon file** that the director loads before casting. Fields lock at three strengths:

| Strength | Fields |
|---|---|
| **Locked** (never re-rolled) | each recurring character's rig parts, face, skin tone, hair, body build, height, signature costume, voice preset and chain, name, dialect, age (unless the story ages them); home place recipe with its seed (room layout, which wall has the window, furniture positions, wall colour); named props (the grandfather's radio, the cursed mirror) with their seeds; art style; title card design; theme music |
| **Variable within a set** | wardrobe: 3 to 5 approved outfits per character for different days, occasions and weather; secondary places; extras |
| **Fresh** | camera choices, minor props, crowd members, weather on new days, sound beds |

Injuries, pregnancy, a haircut, a broken prop and similar story changes are **canon events** appended to the file with
the part number from which they apply.

Each part opens with a **recap** of 2 to 4 s (key shots from the last part in a sepia or desaturated grade, "আগের
পর্বে") and a **part card**, and ends with a **"to be continued"** card ("চলবে...") over a cliffhanger freeze-frame.

**Freshness memory and series.** Locked fields are excluded from the freshness distance, so the engine does not try to
make the hero look different each part. Freshness still runs on the variable and fresh fields, compared against the
earlier parts of the same series as well as the page memory.

**Storage.** One JSON document per series: `series.id`, `page.id`, `style`, `parts[]` (reel ids in order), `cast[]`
(character id, archetype, all locked part ids and seeds, voice preset, approved outfits), `places[]` (recipe id, seed,
named state), `props[]`, `events[]` (part number, what changed), `title_card`, `music`. It lives beside the reel
records in the database, versioned, so a part re-renders the same way years later. The seed rule in MASTER §1.3 makes
this cheap: storing seeds is enough to rebuild a place or a face.

**Kit implications.** `series canon` document and loader (P0 if series are a launch genre; otherwise P1). Bridge
table in the director (P0: exit-enter, establishing, J-cut, vehicle window, time skip). Persistent character states
(wet, muddy, bandaged) as modifiers (P1). Recap grade and part card templates (P1).

Sources: standard editing grammar (screen direction and the 180° rule, J-cuts, establishing shots), as in Walter
Murch's *In the Blink of an Eye* and common TV practice; MASTER §1.3 seed rule.

---

## 7. Water, cloth, hair and fire at low cost (MASTER §7.3 #30, #31)

### 7.1 Water

| Need | 3D (three.js) | 2D (SVG and styles) |
|---|---|---|
| River, pond, flood surface | one plane with a toon water shader: two scrolling noise textures (or `@remotion/noise` values baked to a texture) for ripples, a depth-based foam line where it meets objects (or a fixed foam ring mesh around each object), a flat colour ramp of 2 to 3 bands, stepped specular highlights. Gerstner waves only for the sea. | layered bands of the water colour with a sine-wave edge that shifts each frame (`@remotion/noise` 1D), white highlight dashes that drift, foam ellipses at contact points |
| Rain on water | instanced ring sprites that scale up and fade | the same as SVG circles |
| Flood inside a house | a water plane at a height parameter that cuts through furniture, with a foam ring per object and floating props (slippers, pots) bobbing on a sine | a cut-off fill over the room with a wavy top edge; floating props |
| Splash | a particle burst of 10 to 20 droplets plus a ring; one recipe | the same in SVG; for Doodle, hand-drawn splash frames |
| Thrown fishing net (jal) | a disc mesh that unfolds by scale over 12 frames, drawn as a texture with alpha, then sinks | a fan of lines that expands and drops |

All water is deterministic: every wave reads frame number and seed, never real time, which Remotion requires anyway.

### 7.2 Cloth: the saree's achol, dupatta, lungi, flags

Use **verlet chains or spring bones**, not cloth simulation:

- **2D:** the achol, dupatta or flag is a polyline of 6 to 10 points pinned at the shoulder or pole. Each frame, run a
  verlet step (gravity, a wind force from the weather modifier, and a velocity pulled from the parent's movement), with
  a fixed number of constraint passes, then draw a smooth filled path through the points. For a deterministic render,
  simulate from frame 0 to the current frame (cheap at 10 points), or bake once per shot and cache.
- **3D:** add 3 to 6 extra bones in a chain (achol, dupatta end, lungi hem, flag) and drive them with a spring-bone
  solver of the kind used by VRM avatars ("VRM spring bones"; `@pixiv/three-vrm` implements one under MIT), again run
  deterministically from the shot start. A flag is a plane with a vertex-shader sine wave whose amplitude follows wind.
- **Wet and windy states.** The weather modifier sets wind strength and gust noise; "wet" sets damping high and length
  shorter so cloth clings.

### 7.3 Hair

Short hair is static. Long hair (a ghost's hair over the face, a woman's braid, a sadhu's locks) uses the same chain:
3 to 5 cards or strips per head, each a spring chain of 4 to 6 points, with stiffness rising toward the root. Ghost hair
gets slow, high-amplitude noise even without wind ("underwater" look), which is creepier and cheap. A braid is one
chain with a braided texture. Facial hair is static.

### 7.4 Fire, smoke and steam

- **2D:** fire is a stack of 3 to 4 teardrop shapes (red, orange, yellow, white core) whose tips wobble with noise,
  plus flicker on the surrounding light (a radial gradient whose radius jitters 3 to 5%). Doodle style uses 3 hand-drawn
  frames cycled on twos, which reads as more charming than smooth flame.
- **3D:** billboard flame cards with a scrolling noise texture and alpha clip in toon bands, plus a point light whose
  intensity follows the same noise. A hurricane lamp, chula fire, candle and burning hut are size presets of one recipe.
- Smoke and steam: 6 to 20 soft sprites rising with noise; steam for tea is a P0 detail.

### 7.5 Weather indoors (MASTER #31)

When the place is a room and the outdoor weather is rain or storm, the weather modifier also applies an **indoor pack**:
the window shows rain (and lightning flashes, under the flash rule), room light drops 20 to 30% and turns cooler, a
lightning flash lights the room through the window shape (a light-cookie quad in 3D, a window-shaped bright polygon on
the floor and wall in 2D), the sound bed becomes rain on tin roof (village) or rain on glass (city) with thunder
delayed after flashes, and characters who came from outside carry a `wet` state (darker clothes, flat hair, drips).

**Kit implications.** One toon water shader and one 2D water recipe with level, flow and foam parameters (P0). A
shared verlet or spring-chain solver for cloth and hair in both 2D and 3D, deterministic by frame (P0, because the
achol and ghost hair are P0 visuals). Flag recipe (P1). Fire recipe with size presets (P0). Indoor weather pack (P1).
`wet` and `muddy` states (P1).

Sources: Thomas Jakobsen, "Advanced Character Physics" (GDC 2001, the verlet method); `@pixiv/three-vrm` spring bone
implementation (MIT); Gerstner wave formulation (GPU Gems, chapter 1); Remotion's rule that animation must be a pure
function of the frame.

---

## 8. Real people, stereotypes, and who reviews (MASTER §7.3 #23, #24, #25)

### 8.1 Drawing real people

- **Living people: never drawn or named on screen.** This covers politicians, celebrities, cricketers, influencers
  and business owners. Satire uses invented characters with invented names. Reasons: Meta's rules on impersonation and
  bullying of public figures, defamation risk under Bangladesh's laws on digital speech, and the political heat around
  any portrayal of current leaders.
- **Historical figures** (dead before about 1980, such as Rabindranath Tagore, Kazi Nazrul Islam, Begum Rokeya,
  Titumir, Lalon): allowed only in history and biography genres, drawn in the same simplified style as everyone else,
  with a respectful pose, no comedy, no invented quotes presented as real, and a review gate. **Political founding
  figures and 1971 leaders** are more contested than poets: default to depicting them indirectly (a radio voice, a
  crowd, a poster in silhouette, a historical speech described by the narrator) unless a human reviewer approves.
- **Religious figures:** never depict prophets or their companions in any form (a standard rule for Muslim audiences),
  and never depict deities in comic roles. Puja and festival scenes may show idols as set dressing, respectfully lit,
  and never interacting comically.
- The catalogue gets a `real_person: true` tag and a blocklist of names, which the signage filter (§4.5) and the script
  check both use.

### 8.2 Stereotypes in archetype design

MASTER §3.3 already has respect rules. Concrete additions for the archetype and director systems:

| Risk | Rule |
|---|---|
| **Colourism** (villain dark, hero fair) | Skin tone is sampled independently of role. A check over the cast keeps villains and heroes from correlating with skin lightness across a page's last 50 reels. No "fairness" plots (a dark girl rejected until she becomes fair). |
| **Class** (poor = desaturated, dirty) | Poverty is shown by setting and props (a mended shirt, a tin roof), not by grey skin or ugliness. Poor characters are the heroes as often as not. |
| **Religion** | No religion is coded as villain. Beards, caps, tilak or sindoor never mark a character as bad. Mixed communities appear in crowds as they do in life. |
| **Ethnic and Indigenous** (Chakma, Marma, Santal, Garo and others) | Indigenous dress only from reviewed parts (MASTER review gate); never as exotic background or comic relief; named characters with agency when shown. |
| **Regional and dialect** | A dialect speaker is never the fool *because* of the dialect. "Noakhali jokes" and "Sylheti probashi as greedy" plots are rejected. |
| **Caste** (relevant to West Bengal and Hindu-community stories) | No caste names as insults; no occupation-caste mockery (sweeper, cobbler). |
| **Gender** | Mother-in-law and daughter-in-law conflict may be shown, but the side-eye "evil shashuri" cannot be the default archetype; it is one of several mother-in-law presets. Dowry, domestic violence and harassment are never punchlines; they are allowed only in drama that treats them as wrong, and are tagged `social issue` for monetisation risk. |
| **Disability and body** | No jokes about disability, weight or height. Disabled characters appear in ordinary roles. |
| **Third gender (hijra)** | Shown with dignity if at all; never as a scare or a joke. |

Implementation: a **cast and script critic** step (one cheap LLM call with this table as its rubric, scored before
render) plus deterministic checks for the colourism correlation and the blocklists. A reel that fails gets one
automatic rewrite, then goes to a human queue.

### 8.3 Who reviews (MASTER #25)

The review gate needs an owner and a rule: the **page owner** (the customer) is the reviewer for their own reels, shown
a checklist when a reel touches a gated topic (1971, Indigenous dress, sacred places, historical figures, religion).
Reelbari staff review only the gated parts library once, when the parts are made. A reel that fails is not rendered;
the user sees which beat failed and why, and can edit it. Keep a log of gated reels for audit.

**Kit implications.** `real_person` tag and name blocklist (P0). Stereotype rubric for the critic and cast checks
(P0). Archetype presets that break stereotypes (several mother-in-law, police, rich-man presets, not one) (P1).
Review checklist UI for gated topics (P1).

Sources: Meta Community Standards (bullying and harassment of public figures; impersonation); widely documented Muslim
norms on depicting prophets; MASTER §3.3.

---

## 9. Render cost and the Remotion licence (MASTER §7.3 #26)

### 9.1 The licence (verified on remotion.dev/license and the licence FAQ)

- **Free licence:** individuals and companies of **up to 3 people**, all features, unlimited commercial use. Headcount
  includes freelancers and contractors who operate the Remotion project with you.
- **Company licence, "Remotion for Automators":** **$0.01 per render, minimum $100 a month.** This explicitly covers
  "prompt-to-video apps", automated video products and the embedded Remotion Player. A render is a *successful*
  generation of a video, audio file, GIF or image sequence. **Stills do not count** (since November 2026); **Studio
  and Player previews do not count.**
- **Remotion for Creators:** $25 per seat a month, for people using Studio by hand; AI agents need no seat.
- **Enterprise:** from $500 a month.
- An AI service that writes Remotion code and renders it is allowed; customers need no licence of their own; users may
  edit the generated code but may not upload their own Remotion code.

So: while Reelbari is 3 people or fewer, rendering costs **no licence fee**. Above that, every rendered reel costs
$0.01, with $100 a month as the floor (that floor covers 10,000 reels). Draft previews in the Player cost nothing, which
argues for **previewing in the Player and rendering only on approval**, and for counting a re-render as a new render.

### 9.2 Render time: estimates to benchmark

No benchmark was run (research only). These are **estimates from Remotion's documentation and typical per-frame
costs**, to be replaced by a benchmark on the project's own showcase timelines (`npx remotion benchmark`, plus
`npx remotion gpu` to see the GL backend):

A 60 s reel at 30 fps is 1,800 frames at 1080×1920.

| Style and setup | Per-frame cost (one tab) | 60 s reel, 8-core CPU, concurrency 4 to 6 | Notes |
|---|---|---|---|
| Flat, Stick, Doodle (SVG/DOM) | ~30 to 80 ms | **about 1 to 3 min** | DOM layout and screenshot dominate; keep filters (blur, drop-shadow) rare; they are the slow part of SVG |
| Toon World on CPU, `gl: "swangle"` (SwiftShader software WebGL) | ~150 to 600 ms | **about 5 to 20 min** | Headless Chrome disables the GPU; without a GL flag three.js is very slow. Shadow maps and post-processing double this |
| Toon World on a GPU host, `gl: "angle-egl"` | ~30 to 100 ms | **about 1 to 4 min** | Remotion recommends `angle` on desktops, `angle-egl` on cloud GPUs, `swangle` with no GPU |
| Encoding (H.264, CRF ~20) | | adds 10 to 30 s | |

The engine already passes `chromiumOptions.gl` from a helper (`src/lib/render/remotion.ts`) and a `REMOTION_CONCURRENCY`
setting, so the benchmark is a matter of running both styles with each GL value.

**Cost per reel.**
- **Own server.** A €40 to €60 a month 8-core VPS rendering SVG reels at ~2 min each does ~600 reels a day; 3D on CPU
  drops to ~100 to 150 a day. Cost per reel is under one cent for SVG and a few cents for 3D at full use.
- **Remotion Lambda.** Remotion's own example renders a 1-minute (1,440-frame) video for **$0.017 warm / $0.021 cold**
  at 2,048 MB in us-east-1 (compute only; S3, transfer and the licence are extra). Lambda has no GPU, so Toon World
  there runs on SwiftShader; expect several times that, roughly **$0.05 to $0.15 per 3D reel** (estimate). Lambda's
  value is burst capacity, not lower cost.

### 9.3 Scene budget that keeps 3D cheap (proposed, to validate in the benchmark)

| Item | Budget per shot |
|---|---|
| Skinned rigs on screen | ≤ 4 (rest of a crowd instanced, §3) |
| Triangles | ≤ 150 k |
| Draw calls | ≤ 150 (merge static set dressing; instancing for repeats) |
| Lights | 1 directional + 1 hemisphere + ≤ 2 point (practicals); shadows from the directional only, 1,024 px map |
| Post-processing | one outline pass at most; no bloom on CPU renders, fake glow with additive sprites |
| Particles | ≤ 500 sprites, instanced |
| Textures | ≤ 1,024 px, toon ramps instead of PBR maps |

A cheap trick for both styles: **render static backgrounds once per shot** (a still of the set) and composite moving
characters over it, where the camera does not move. For locked-off shots this cuts 3D render time by most of the set
cost.

**Kit implications.** Scene budget checks in the director (P0 for 3D). A render benchmark task on the showcase
timelines (P0). Preview-in-Player-then-render-once product rule (P0 for cost). A "static plate" optimisation for
locked shots (P1).

Sources: remotion.dev/license; remotion.dev/docs/license/faq; remotion.dev/docs/lambda/cost-example (Remotion
4.0.381, 2,048 MB, us-east-1); remotion.dev/docs/gl-options and /docs/gpu (angle, angle-egl, swangle; headless Chrome
disables the GPU).

---

## 10. English-language reels (MASTER §7.3 #28)

### 10.1 Who watches

Three English audiences matter, in order:

1. **Bangladeshi and Indian Bengali diaspora and bilingual youth** (UK, Middle East, North America, Malaysia,
   Australia). They want the same Bangla stories in English or Banglish, with the same settings. P0 for English.
2. **Global South Asian English speakers** (India, Pakistan, Nepal, Sri Lanka): family comedy, school life, office
   satire and horror travel well because the settings are shared.
3. **Global kids and family** (fables, animal stories, moral tales): the largest and most competitive audience, with
   the strictest platform rules (§5).

### 10.2 What changes

| Area | Bangla reel | English reel |
|---|---|---|
| Voices | Edge bn-BD and bn-IN | many free and paid English voices; Indian English (`en-IN`) and British (`en-GB`) voices suit audience 1 and 2 better than American; OpenAI and Gemini voices are strongest for acting |
| Lip-sync | word-timing visemes | Rhubarb's English recogniser works well, or phoneme timings |
| Captions | Hind Siliguri, Bangla digits | the same families' Latin glyphs; Latin digits; 32 to 36 characters per line |
| Humour | wordplay, dialect, relationship comedy | wordplay must be rewritten, not translated; relationship and family comedy translates; dialect jokes do not |
| Names and terms | | keep Bangla kin terms (Ammu, Abbu, Nanu, Dadu) and food names in diaspora reels; explain once by context for global reels |
| Settings | Bangladesh first | the same kits for audiences 1 and 2; for audience 3, the generic world kit (forest, farm, school, city, space) is enough, and era and region overlays stay Bangladeshi or neutral |
| Pace | about 5 to 6 Bangla syllables (12 to 14 written characters) a second | English is denser per word; 2.3 to 2.8 words a second for narration |
| Platform | Facebook | the same reels suit Instagram, YouTube Shorts and TikTok; YouTube needs the "made for kids" setting decided per reel |

**P0 for English:** the same Bangladeshi place and character kits, English voice presets (en-IN and en-GB, plus one
American for kids), the English caption style, and a translation step that rewrites jokes rather than translating them
line by line. The world eras and regions stay P2 until analytics show demand.

**Kit implications.** English voice preset table (P0 for English launch). A `locale` field on reels that drives
captions, digits and voice (P0). A "transcreation" prompt for jokes (P1). No new visual kit for English at P0.

Sources: the engine README (Bangla and English promise); Rhubarb Lip Sync (English recogniser); typical narration rates
for English broadcast speech (about 150 to 160 words a minute).

---

## 11. Short answers to other open items

- **#12 Music and Content ID.** Any third-party track, even CC0 or Pixabay-licensed, can be claimed by Content ID when
  someone else registered a derivative. For near-zero risk, make **all background music procedural or self-composed**
  (loops built from licensed sample-free synth recipes, or a one-time commissioned library owned outright). Keep
  third-party music for P2 only, with each track logged. P0 decision.
- **#13 Azan recordings.** Do not use found recordings of azan, Qur'an recitation or kirtan as sound effects. Where a
  scene needs the sense of prayer time, use a distant, unintelligible, heavily filtered call from a recording made for
  the project with the reciter's consent, or show it by picture (a mosque at dawn, people walking to prayer) with
  ambience only. Never put religious recitation under comedy. P1.
- **#20 Aspect ratios.** Author once at 9:16 with a **central 4:5 safe box** (1080×1350 centred) that holds every
  face, every line of text and every key action; 1:1 and 4:5 then crop without re-layout. 16:9 is a separate
  re-frame (wider sets and two-shots) and should stay P2. P0 for the safe-box rule.
- **#27 Director cost.** Keep the shortlist idea: send the LLM only the top 20 to 40 catalogue candidates per noun and
  a compact shot schema, not the full catalogue. At about 2 k tokens of candidates per beat and 8 to 12 beats per
  reel, a director pass is 20 to 30 k input tokens; on the project's cheap OpenRouter models that is a fraction of a
  cent. Measure in the audit round.

---

## 12. What this file adds to the kit

| Addition | System | Priority |
|---|---|---|
| `speech` mode on every creature and prop (viseme, hinge, bob, glow, emit, text) and a shared speaker signal | Creature, Motion | P0 |
| Jaw bone, tongue sprite and muzzle/beak viseme mapping | Creature | P0 |
| Voice presets (about 15 human + creature chains), supplier interface, paid fallback | Sound | P0 |
| `dialect` field and dialect word lists; recorded exclamation packs | Character, Sound | P1, P2 |
| Three-ring crowd recipe with `crowd.state`, faceless mid-ring cards, instanced 3D crowd | Place, Character | P0 (2D), P1 (3D) |
| Text surface rule (no Bangla geometry), caption spec, shaping CI fixture, six OFL fonts | Text | P0 |
| Grapheme-safe text animator, chalkboard write-on, rickshaw text style | Text, Effects | P0, P1 |
| Signage filter (brands, real names, slurs) | Text, Director | P0 |
| `minor` flag and child-harm rule check | Director | P0 |
| Flash linter and effect caps | Effects, Render | P0 |
| AI-label default; monetisation-risk tags | Publish | P0, P1 |
| Place bridges and J-cuts | Camera | P0 |
| Series canon document with locked, variable and fresh fields | Freshness, Director | P0 if series launch, else P1 |
| Toon water shader and 2D water; verlet/spring chain for cloth and hair; fire recipe | Effects, Character | P0 |
| Indoor weather pack, `wet` and `muddy` states | Place, Character | P1 |
| `real_person` tag, name blocklist, stereotype rubric and colourism check | Director, Catalogue | P0 |
| Review checklist for gated topics, owned by the page owner | Product | P1 |
| 3D scene budget, render benchmark, preview-then-render rule | Render | P0 |
| `locale` field and English voice and caption presets | Text, Sound | P0 for English launch |
| All music procedural or owned; no found religious recitation | Sound | P0, P1 |
| 4:5 safe box inside 9:16 | Camera | P0 |

### Still unverified (checks for the next round)

1. The Piper `bn_BD` voice's model card and dataset licence.
2. AI4Bharat Indic-TTS checkpoint licence (release page or Bhashini listing).
3. The current Azure neural TTS price per 1 M characters, and whether Microsoft's terms say anything about the Edge
   read-aloud endpoint.
4. SolaimanLipi: which distributed copy carries an OFL file.
5. troika-three-text with Bangla (one test string).
6. Whether Gemini TTS and Indic Parler-TTS can produce a recognisable regional accent from a prompt.
7. Meta's current wording on AI labels for animation (primary source, not secondary reports).
8. Render times: the benchmark in §9.2.
