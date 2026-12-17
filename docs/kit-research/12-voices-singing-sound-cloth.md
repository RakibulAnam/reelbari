# 12 · Voices, singing, recorded sound, cloth hands, listener tests

Research only: no code, installs or paid calls were made. This file answers the "still to research" items in
AUDIT-2-bangla (Voices H15, Singing H11) and the sound and cloth gaps in MASTER v2 (§2.11 Voice, §2.9 SFX, A16c cloth
objects). Prices and licences were checked on vendor pages on **2026-12-17**. Every claim has a URL. **[U]** marks a
claim I could not confirm on a primary page. Treat **[U]** items as open questions, not facts.

**Planning unit.** One 60 s Bangla reel has about 130–150 spoken words. That is roughly **1,000 billable characters**
(Bengali vowel signs and conjuncts count as separate code points) **[U: exact count depends on each supplier's
counting rule; measure on 20 real scripts]**. All "per reel" costs below use 1,000 characters or 60 s of audio.

---

## 0. Key findings (read first)

| # | Finding | Consequence for MASTER |
|---|---|---|
| F1 | **Azure has the same 4 Bangla voices as Edge**: `bn-BD-NabanitaNeural` (F), `bn-BD-PradeepNeural` (M), `bn-IN-TanishaaNeural` (F), `bn-IN-BashkarNeural` (M). There are no Bangla HD voices. Price is **$15 per 1M characters**, with 0.5M free each month. | Azure gives a licence but **no extra voices**. It cannot cast six distinct men alone: there are only 2 male base voices. |
| F2 | **Google Cloud bn-IN has 38 voices**: 30 Chirp 3 HD (16 M, 14 F), 4 WaveNet, 4 Standard. No bn-BD locale was found. Chirp 3 HD costs $30/1M after 1M free; WaveNet and Standard cost $4/1M after **4M free each month**. | Chirp 3 HD is the **only licensed supplier with enough distinct male timbres** (16) for a six-man reel. Its accent is Indian Bengali, so it must pass a Bangladeshi listener test (§5). |
| F3 | **Gemini TTS** (3.8 Flash, 3.8 Flash-Lite) lists "Bangla" and has the same 30 voice names. It allows **at most 2 speakers per request**. The 2026 cost is ≈ **$0.014 per 60 s** on Flash, rising to ≈ $0.027 from 1 Jan 2027. | It can serve as the style-prompted (age, mood) second supplier. Six speakers means three or more calls per scene. |
| F4 | **ElevenLabs** v3 and v4 support Bengali (`bn`). Multilingual v2 and Flash v2.5 do not. Price is **$80/1M** (≈ $0.08/reel). | It is 5× Azure's price. Use it only for hero or canon voices, if at all. |
| F5 | **Amazon Polly has no Bengali. PlayHT is closed** (Meta acquired it in July 2025). | Drop both. |
| F6 | **Sarvam Bulbul** (India) supports bn-IN with 37 v3 speakers and dedicated Bengali v4 personas. It costs ₹20 per 10K characters (≈ ₹2 per reel). | A new candidate the earlier files missed. Test it next to Chirp. |
| F7 | **Open models.** Indic Parler-TTS is Apache-2.0 (gated), with 6 Bengali speakers. IndicF5 is MIT but is a **voice cloner**. Piper `bn_BD` is a 16-speaker model trained on **CC BY-SA 4.0** data. AI4Bharat Indic-TTS code is MIT, but **its checkpoints have no stated licence**. | Parler is the only open model that is clean for commercial use. Piper's ShareAlike data and Indic-TTS's missing licence block monetised use until clarified. |
| F8 | **No commercial singing synthesiser sings Bengali.** VOCALOID6 sings JA/EN/ZH; ACE Studio sings 8 languages without Bengali. Udio disabled downloads. Suno assigns output to paid users but warns that copyright may not vest. | **Recommendation: own a recorded sung-phrase library** (§2.6), with about $300–900 of commissioned sessions. Use synthesis only for the non-verbal "la-la" and chant beds. |
| F9 | **Freesound has 390,114 CC0 sounds** (of 747,683). There are 445 CC0 "sizzle", 1,633 "chopping" and 1,715 "pouring" results. The Sonniss GDC 2026 bundle has 347+ files (7.47 GB) plus 200 GB+ of earlier years: free for commercial use with no attribution, but **no AI/ML training**. | ASMR cooking is covered by CC0. Record Bangla-specific kitchen sounds (shil-pata, pressure-cooker whistle, tea pour) ourselves. |
| F10 | **BBC Sound Effects is not commercial** (RemArc licence). ZapSplat free requires attribution. Pixabay audio can carry Content ID registrations. | The licence table must mark these. Keep a licence receipt per sound. |
| F11 | **Cloth hands** are cheap when they are "start pose, cover beat, result swap" plus one pre-rendered loop. Blender cloth sims baked to frames are worth it for 5–8 hero actions only. | New kit: `cloth_action` with 3 beats (§4.5). |
| F12 | **A listener test** for timbre-shifted voices costs ≈ $60–120 for 16 native listeners. It needs a MOS naturalness score, a same-or-different speaker test and an accent check (§5). | This unblocks Phase 1 Voice (H15). |

---

## 1. Bangla TTS: base voices per licensed supplier

### 1.1 Supplier inventory (verified)

| Supplier | Bangla locales | Voices (name, gender) | Count M / F | Licence for monetised use | Source |
|---|---|---|---|---|---|
| **Azure Speech** (Neural) | bn-BD, bn-IN | Nabanita F, Pradeep M (bn-BD); Tanishaa F, Bashkar M (bn-IN). Footnote 3: no phonemes, custom lexicon or visemes for these voices. | 2 / 2 | Paid API terms (commercial) | [MS language support](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=tts) |
| Azure Personal Voice | bn-IN listed | cloning from a consented speaker; limited access | n/a | Gated; needs a consent statement **[U: access terms]** | same page |
| **Edge TTS** (unofficial) | same 4 voices | identical names | 2 / 2 | **None** (drafts only, MASTER §2.11) | [voice list (3rd-party wiki)](https://github.com/FoloToy/folotoy-server-self-hosting/wiki/Edge%E2%80%90TTS%E2%80%90Voices) |
| **Google Cloud Chirp 3 HD** | bn-IN | Achernar F, Achird M, Algenib M, Algieba M, Alnilam M, Aoede F, Autonoe F, Callirrhoe F, Charon M, Despina F, Enceladus M, Erinome F, Fenrir M, Gacrux F, Iapetus M, Kore F, Laomedeia F, Leda F, Orus M, Puck M, Pulcherrima F, Rasalgethi M, Sadachbia M, Sadaltager M, Schedar M, Sulafat F, Umbriel M, Vindemiatrix F, Zephyr F, Zubenelgenubi M | 16 / 14 | Paid API terms | [Google voice list](https://docs.cloud.google.com/text-to-speech/docs/list-voices-and-types) |
| Google WaveNet | bn-IN | Wavenet-A F, -B M, -C F, -D M | 2 / 2 | Paid API terms | same |
| Google Standard | bn-IN | Standard-A F, -B M, -C F, -D M | 2 / 2 | Paid API terms | same |
| Google Neural2, Studio, Chirp HD | none for bn | — | 0 | — | same |
| Google bn-BD | **none found** | — | 0 | — | same (the alphabetical table shows bn-IN only) |
| **Gemini TTS** (3.8 Flash, 3.8 Flash-Lite; older 2.5 and 3.1 previews) | "Bangla" (language auto-detected) | the same 30 named voices as Chirp 3 HD, plus an "Extended Voice Library" | 16 / 14 by name **[U: gender per Gemini voice; assumed same as Chirp]** | Paid tier: commercial; **free tier data is used to improve Google products** | [Gemini speech docs](https://aistudio.google.com/docs/speech-generation), [pricing](https://aistudio.google.com/docs/pricing) |
| **ElevenLabs** | `bn` in eleven_v4, v4_turbo, v3, v3_conversational | Voice Library (thousands of shared voices) **[U: count of Bangla-native voices]** | many | Paid plans | [models](https://elevenlabs.io/docs/overview/models), [API pricing](https://elevenlabs.io/pricing/api) |
| **Amazon Polly** | **no Bengali** (Hindi and en-IN only) | — | 0 | — | [Polly languages](https://docs.aws.amazon.com/polly/latest/dg/supported-languages.html) |
| **Narakeet** | Bangladesh and West Bengal accents | Named: Mahiya F, Salman M (BD); Arpita, Prosenjit, Sunerah, Biswajit (IN). The marketing page claims "79" BD voices, counting polyglot voices. | ≥1 / ≥1 BD; ≥2 / ≥2 IN | Paid plans: output yours, "no usage restrictions" | [Bangla page](https://www.narakeet.com/languages/bangla-text-to-speech/), [2022 launch](https://www.narakeet.com/news/2022/04/11/bangla-text-to-speech-voices.html) |
| **PlayHT** | — | **service closed** after Meta's acquisition (July 2025); the API was deprecated | 0 | — | [AudioStack deprecation notice](https://docs.audiostack.ai/v1.0/changelog/30th-july-2025-playht-deprecation-notice), [Murf guide](https://murf.ai/blog/play-ai-transition-guide) **[U: exact end date]** |
| **Sarvam Bulbul** (new) | bn-IN | v3: 37 speakers (language-neutral); recommended for Bengali: rehan M, roopa F, suhani F. v4 Flash Bengali personas: arnab_bn_conversation, roopa_bn_conversational, bimal_bn_suspense. | ≥2 / ≥2 Bengali-recommended; 37 total | Paid API **[U: terms not read]** | [voices](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices), [pricing](https://docs.sarvam.ai/api-reference-docs/getting-started/pricing) |
| **Indic Parler-TTS** (open) | Bengali | Arjun, Aditi (recommended), Tapan (male per card), Rashmi, Arnav, Riya. Trained on 140 h. Native-speaker score 86.16% after fine-tuning. | 3 / 3 **[U: gender of Arjun, Rashmi, Arnav, Riya inferred from names]** | **Apache-2.0**, gated (accept terms) | [model card](https://huggingface.co/ai4bharat/indic-parler-tts) |
| **IndicF5** (open) | Bengali among 11 languages | **zero-shot cloner**: needs reference audio and its transcript | any (cloned) | **MIT** tag, gated; "only clone voices for which you have explicit permission" | [model card](https://huggingface.co/ai4bharat/IndicF5) |
| **Piper `bn_BD`** (open) | bn_BD | one model, "google", **16 speakers**, fine-tuned from an English base | 16 mixed **[U: M/F split]** | Repo tagged MIT, but the **training data is OpenSLR 37 (CC BY-SA 4.0)** plus CMU Indic | [MODEL_CARD](https://huggingface.co/rhasspy/piper-voices/blob/main/bn/bn_BD/google/medium/MODEL_CARD) |
| **AI4Bharat Indic-TTS** (open) | Bengali among 13 languages; trained on male and female speakers | per-language M and F | 1 / 1 **[U]** | Code MIT; **the checkpoint release states no licence** | [repo](https://github.com/AI4Bharat/Indic-TTS), [release](https://github.com/AI4Bharat/Indic-TTS/releases/tag/v1-checkpoints-release) |
| Indic-Speak (Bodhan AI / AI4Bharat) | 22 Indic languages + English **[U: Bengali]** | Llama-3.2-3B based | ? | "Indic Open Model License v1.0" per a 3rd-party mirror **[U]** | [mirror card](https://huggingface.co/iniquitous/indic-speak-mlx-bf16) |

**Answer to "is Azure the same 4 as Edge or more?"** It is **the same 4**. Azure's multilingual voices auto-detect the
language. I did not find Bengali listed for any of them **[U: the voice-list API was not called]**. Azure Personal
Voice lists bn-IN, but it clones a consenting speaker and is gated. It is not a library of base voices.

**Licence note on Piper `bn_BD`.** Most lawyers do not treat model output as a derivative of the training data. Still,
CC BY-SA training data plus a fine-tune from an English voice attributed to one named narrator is not a clean chain.
Keep it as drafts only until the model card states an output licence.

### 1.2 Prices and cost per 60 s reel

| Supplier / tier | List price | Free allowance | Cost per reel (1,000 chars or 60 s) | Reels/month free | Source |
|---|---|---|---|---|---|
| Azure Neural, pay-as-you-go | **$15 / 1M chars** | 0.5M chars/month (F0) | **$0.015** | ~500 | [Azure retail price API](https://prices.azure.com/api/retail/prices?$filter=contains(meterName,%20%27Neural%20Text%20To%20Speech%27)), [pricing page](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/) |
| Azure commitment tiers | $12 → $6 / 1M overage (80M–4,000M tiers) | — | $0.012–0.006 | — | same API |
| Google Standard / WaveNet | $4 / 1M | **4M chars/month** | $0.004 | ~4,000 | [Google pricing](https://cloud.google.com/text-to-speech/pricing) |
| Google Chirp 3 HD | **$30 / 1M** | 1M/month | $0.03 | ~1,000 | same |
| Gemini 3.8 Flash TTS (2026) | $0.50/1M input tokens, **$9/1M audio tokens**; 25 audio tokens/s | free tier (data used to train) | 1,500 tokens × $9/1M ≈ **$0.0135** (+ input ≈ $0.0005) | free tier **[U: rate limits]** | [Gemini pricing](https://aistudio.google.com/docs/pricing) |
| Gemini 3.8 Flash TTS (from 1 Jan 2027) | $1 / $18 per 1M | same | ≈ **$0.027** | — | same |
| Gemini 3.8 Flash-Lite TTS | $6 (2026) → $12 (2027) per 1M audio tokens | same | ≈ $0.009 → $0.018 | — | same |
| Gemini Batch / Flex | half of the standard rate | — | ≈ $0.007 (2026) | — | same |
| ElevenLabs v3 / Multilingual v2 | **$80 / 1M** ($0.08 per 1K) | 10K chars free; plans from $6/month | **$0.08** | ~10 | [ElevenLabs API pricing](https://elevenlabs.io/pricing/api) |
| ElevenLabs Flash/Turbo | $40 / 1M | — | **not usable**: Flash v2.5 has no Bengali | — | same; [models](https://elevenlabs.io/docs/overview/models) |
| Sarvam Bulbul v4 Flash | ₹20 per 10K chars (pay-as-you-go) | **[U]** | ₹2 ≈ **$0.023** **[U: FX rate ₹86/$]** | — | [Sarvam pricing](https://docs.sarvam.ai/api-reference-docs/getting-started/pricing) |
| Sarvam Bulbul v3 | ₹30 per 10K chars | — | ₹3 ≈ $0.035 | — | same |
| Narakeet | **[U]**: old pages say $0.05–0.20 per minute; the API needs a paid commercial account | 20 files without signing up | $0.05–0.20 **[U]** | — | [Narakeet pricing](https://www.narakeet.com/docs/pricing/), [API docs](https://www.narakeet.com/docs/automating/text-to-speech-api/) |
| Indic Parler-TTS (self-hosted) | GPU time only | — | ≈ $0.001–0.005 on a rented GPU **[U: not benchmarked]** | unlimited | model card |

**Cheapest monetisable path.** Google WaveNet bn-IN is effectively free up to ~4,000 reels a month, but has only 2 male
voices. Azure covers the first ~500 reels a month for free. Chirp 3 HD covers the first ~1,000 for free, then costs
$0.03. At 3 reels a day (~90 a month), **every licensed supplier above, except ElevenLabs, stays inside its free
allowance**. Voice cost is effectively **$0 per reel** until about 500 reels a month.

### 1.3 Casting six men in one reel: how many distinct voices?

MASTER V6 requires that no two cast members share a base voice with pitch within 5%. The question is how many
**base timbres** each supplier gives before chains are needed.

| Supplier mix | Distinct male base voices | Distinct female | Age-sounding range from the base alone | Six men possible without chains? |
|---|---|---|---|---|
| Azure (= Edge) | 2 (Pradeep BD, Bashkar IN) | 2 | adult only | **No**: needs 3 pitch/formant variants per voice |
| Google WaveNet + Standard | 2–4 **[U: Standard-B and WaveNet-B may share one speaker]** | 2–4 | adult only | No |
| **Google Chirp 3 HD bn-IN** | **16** | 14 | adult; some deeper (Charon, Fenrir, Algenib) and some lighter (Puck) **[U: by ear]** | **Yes** |
| Gemini Flash TTS | 16 by name, plus natural-language style prompts ("an old man, tired, slow") | 14 | possibly elder and teen via prompting **[U: untested in Bangla]** | Yes, 2 speakers per call |
| Sarvam Bulbul v3 | 37 total; Bengali-recommended: 1 M | 2 F | adult | Probably **[U]** |
| Indic Parler-TTS | 3 named, plus the description prompt (pitch, pace, expressivity) | 3 | adult; low and high pitch via prompt | No, unless pitch prompts count as distinct |
| ElevenLabs v3 | many library voices, plus "voice design" from a text prompt | many | wide (child to elder) | Yes, at 5× the cost |
| **Mixed licensed set** (Azure 2 + Chirp 16 + Parler 3) | **21** | 19 | adult | Yes, with accent mixing (BD vs IN) as a feature |

**Casting recipe for six men (P0 proposal).**

1. Narrator: Azure `bn-BD-PradeepNeural`. This is the only native Bangladeshi male voice in a commercial API.
2. Hero and villain: two Chirp 3 HD male voices far apart in pitch (e.g. a deep one and a light one) **[U: choose by
   listener test]**.
3. Father and grandfather: one Chirp voice plus an age chain (−1.5 semitone, formant −4%, slower rate, slight tremolo
   for the grandfather; §1.4).
4. Kolkata cousin: Azure `bn-IN-BashkarNeural` (the accent is the point).
5. Boy (8–12): a female base voice (e.g. Azure `bn-BD-Nabanita` or a Chirp F voice) with pitch +1 to +2 semitones,
   formant +6–8%, and a faster rate. A child voice from a male base sounds like a chipmunk, so always start from a
   female base. **[U: needs the §5 test]**

That gives **six male characters from 4–5 base timbres, plus 1–2 chains**, all inside V6. Since Chirp is bn-IN, every
Chirp voice reads with an Indian Bengali accent. Whether Bangladeshi viewers accept it for Dhaka characters is exactly
what §5 tests. If they do not, use the Gemini, Parler or Sarvam route, or the "owned timbres" route in §1.5.

### 1.4 Voice-changing techniques and their limits

| Technique | Tool (licence) | What it changes | Usable range on speech | Failure mode | Source |
|---|---|---|---|---|---|
| Resample trick: `asetrate` + `atempo` | ffmpeg (LGPL/GPL) | pitch **and** formants together ("chipmunk" or "giant") | ±2 semitones for humans; ±5–8 for creatures | cartoonish quickly; tempo artefacts | [ffmpeg filters](https://ffmpeg.org/ffmpeg-filters.html) |
| `rubberband` filter, `pitch=` and `formant=preserved` | ffmpeg + librubberband (**GPL** or commercial licence) | pitch only; **keeps the formant envelope**, so voice size stays the same | ±3–4 semitones before phasiness **[U: by ear]** | "phasey" or metallic tone; smeared aspirated consonants (খ, ঘ, ঠ) | [ffmpeg rubberband options](https://ayosec.github.io/ffmpeg-filters-docs/7.0/Filters/Audio/rubberband.html), [Rubber Band licence](https://breakfastquay.com/rubberband/license.html) |
| Formant shift alone (Rubber Band v3 formant scale; Praat "Change gender"; WORLD vocoder) | Rubber Band library; Praat (GPL); WORLD (modified BSD **[U]**) | perceived **body size, age and gender** without changing pitch | ±8–10% formant | "hollow" or "nasal" past ~12% | [Rubber Band integration notes](https://breakfastquay.com/rubberband/integration.html) |
| `sox pitch` (cents) | SoX (GPL) | pitch with partial formant behaviour | ±300 cents | similar to rubberband, lower quality | SoX manual **[U: not fetched]** |
| EQ chain: `highpass`, `lowpass`, `equalizer`, `bandpass` | ffmpeg | timbre colour: phone, radio, khona (nasal ghost), old man (thin) | wide | no change to identity; it only colours | [ffmpeg filters](https://ffmpeg.org/ffmpeg-filters.html) |
| Rate and prosody (SSML `<prosody rate pitch>`) | supplier-side (Azure SSML, Google SSML) | speed, pitch contour | rate 0.8–1.2; pitch ±10% | monotone at the extremes | supplier docs |
| Tremolo / vibrato (small) | ffmpeg `tremolo`, `vibrato` | elder shake, fear, cold | depth ≤ 0.1 | sounds like an effect, not a person | ffmpeg filters |
| **RVC voice conversion** | RVC-WebUI: **MIT** code; base model trained on VCTK (~50 h) | the **whole timbre** becomes a target voice; prosody and words are kept from the TTS input | any target with ~10+ min of clean speech **[U: amount]** | breath and sibilant artefacts; pitch errors on very low or high notes; the target's accent leaks | [RVC repo](https://github.com/RVC-Project/Retrieval-based-Voice-Conversion-WebUI) |

**Licence notes.**
- **Rubber Band** is GPL v2+ or a paid commercial licence. Running ffmpeg with librubberband **on our own server, without
  distributing the binary**, does not trigger GPL source obligations. Shipping it inside a desktop or mobile app would.
  ([Rubber Band licence](https://breakfastquay.com/rubberband/license.html))
- **RVC**: the code is MIT. The README says the base model was trained on the open VCTK set and claims "no copyright
  concerns". The **VCTK corpus licence itself was not checked** **[U: commonly cited as CC BY 4.0]**. The README has
  no misuse disclaimer, so our own rule governs.

**Ethics rules for voice conversion** (extends MASTER rule 34, "never clone a real voice"):
1. RVC and IndicF5 targets are **only** voices we commission with a written consent that names "AI voice model,
   synthetic speech, commercial social video, unlimited term". A normal Fiverr IP assignment covers the recording,
   **not** the speaker's likeness or personality right, so the consent must be explicit. Fiverr's default is to assign
   the delivery's IP to the buyer on full payment ([Fiverr help](https://help.fiverr.com/hc/en-us/articles/360011454477-FAQs-for-clients)).
2. Never convert to a celebrity, politician, religious reciter or a "sound-alike".
3. Keep each consent PDF next to its model hash in the asset registry. A cast preset that points to a model without
   consent fails validation.
4. Label nothing as a real person, and never clone a viewer's voice from comments or messages.

**Quality limits (practical).**
- **Pitch alone does not make a new person.** Listeners recognise a speaker mostly by formants, rhythm and voice
  quality. ±1–2 semitones on the same base is heard as "the same man, a bit higher" **[U: to confirm in §5 test B]**.
  This is why V6's "pitch within 5%" (~0.85 semitone) is too weak: **raise the V6 threshold to "different base voice
  OR formant ≥ 6% AND pitch ≥ 2 semitones AND a different rate"**.
- **Child voices from adult TTS** are the weakest output of every chain. Prefer a female base with a formant raise,
  and keep children's lines short. An owned child-actor library (with guardian consent) is the P2 fix.
- **Elders** work well with a chain: lower formant, slower rate, slight tremolo, a breathy EQ lift at 4–6 kHz.
- **Ghosts and creatures** (V2 chains) can go to ±8 semitones because naturalness is not the goal.
- **The supplier's prosody carries over**: a chain cannot make a flat voice sound angry. Emotion comes from the
  supplier (Gemini or ElevenLabs style prompts, SSML), not from the chain.

### 1.5 Owned timbres (P1 option that removes the accent problem)

Commission **8 Bangladeshi voice actors** (4 M, 3 F, 1 elder): 15 minutes of reading each, with AI-model consent. Use
RVC or IndicF5 to turn Chirp or Azure output into these timbres. Cost **[U]**: Fiverr Bangla voice-over gigs commonly
start at about $10–50 per short script (e.g. [gig 1](https://www.fiverr.com/jr_rahman/do-your-bangla-voice-over),
[gig 2](https://fiverr.com/kinkini_deb/record-bengali-female-ad-voice-over)). Budget about **$400–800** for 8
actors × 15 minutes, with a commercial-use and AI-consent extra. Result: we own Bangladeshi timbres, and every reel's
TTS only supplies words and prosody.

---

## 2. Singing

### 2.1 Singing synthesis: products and licences

| Product | Price | Commercial use of output | Languages | Bengali? | Source |
|---|---|---|---|---|---|
| **Synthesizer V Studio 2 Pro** (Dreamtonics) | $99 one-time (some pages say $89); voices about $79 each; bundles from $149 | **Yes**: "no limitation on the revenue", attribution optional. Limits: one natural person per licence; no sample packs; **no ML training on output**; partner voices may differ; trial output is non-commercial. | JA, EN, ZH, Cantonese, ES, KO **[U: list page returned 403]** | **No** (phoneme-hacking only) | [store](https://store.dreamtonics.com/product/synthesizer-v-studio-2-pro/), [voice EULA](https://dreamtonics.com/wp-content/uploads/2025/02/SynthesizerV_VDB_EULA_ALL.txt), [terms](https://dreamtonics.com/terms/) |
| **ACE Studio** | lifetime $398 / $528 (Mar 2026 press release); subscription from ~$22/month **[U: current]** | royalty-free voices are commercial; custom voices depend on the rights to the training data | 8: EN, ES, IT, FR, PT, ZH, JA, KO | **No** | [ACE site](https://acestudio.ai/), [singing generator](https://acestudio.ai/ai-singing-voice-generator/) |
| **VOCALOID6** / VOCALOID7 | V6 discontinued (V7 released); VOCALO CHANGER $180 | **[U: EULA not read]** | JA, EN, ZH | **No** | [V6 specs](https://www.vocaloid.com/en/vocaloid6/specs/), [trial page](https://www.vocaloid.com/en/vocaloid6/trial/) |
| **DiffSinger** (OpenVPI) + OpenUtau | free | code Apache-2.0; **community vocoder weights reportedly CC BY-NC-SA 4.0**; each voicebank has its own terms | any language you train | Only if we **train our own Bangla voicebank** (needs hours of a consenting singer) | [DiffSinger mirror](https://www.sourceforge.net/projects/diffsinger.mirror/), [NOTICE on vocoder](https://huggingface.co/choihkk/nsf-hifigan/blob/main/NOTICE.txt) **[U: vocoder licence from OpenVPI itself]** |
| **Suno** | Pro/Premier subscription | **Pro/Premier**: Suno assigns its rights in output, and commercial use is allowed for "permitted Downloads" within the tier's allotment; **remixes excluded**; free tier is non-commercial; "no representation … that any copyright will vest"; rights holders "may also have the right to collect revenue" on third-party platforms | many **[U: Bengali quality]** | Generates Bangla lyrics **[U]** | [Suno terms](https://suno.com/terms) |
| **Udio** | — | After the UMG settlement (Oct 2025), **downloads were disabled** and it became a "walled garden"; users reportedly lost ownership | — | — | [Digital Music News](https://www.digitalmusicnews.com/2025/10/31/udio-downloads-disabled-umg-deal/), [Hollywood Reporter](https://hollywoodreporter.com/music/music-industry-news/universal-music-group-announces-settlement-with-udio-1236414023) **[U: 2026 relaunch terms]** |
| **ElevenLabs Eleven Music** | API $0.15/min; Starter ($6/month) and up are commercial | "cleared for broad commercial use", rights vary by tier; self-serve plans exclude film, TV and studio games | "English, Spanish, French, German, Japanese and many more" | **Not named [U]** | [Eleven Music](https://elevenlabs.io/music), [API pricing](https://elevenlabs.io/pricing/api) |

**Copyright status of AI music output.** The US Copyright Office's Part 2 report (January 2025) concludes that
"prompts alone" do not make the user the author. Human arrangement or modification can be protected case by case
([report PDF](https://www.copyright.gov/ai/Copyright-and-Artificial-Intelligence-Part-2-Copyrightability-Report.pdf)),
and the 2026 Senate testimony restates this
([testimony](https://copyright.gov/laws/hearings/Testimony-Register-Shira-Perlmutter-May-12-2026-Hearing-Senate-Judiciary-IP-Subcommittee.pdf)).
**Consequence:** a Suno song in our reel is usable, but we probably cannot **own** it or enforce it. Others can reuse
it, and if someone registers a similar AI track in Rights Manager we may lose the claim. For a page that wants owned,
repeatable musical signatures (canon theme songs), AI music is the wrong base.

### 2.2 Bengali singing support: summary

No commercial singing synthesiser supports Bengali phonology natively. The options are:

1. **Phoneme-hack** Bengali into Japanese or English phonemes in SynthV or VOCALOID. Result: foreign-accented
   Bangla, no aspirated stops, wrong vowels (অ /ɔ/). Not acceptable for Bangladeshi listeners **[U: no test, but
   phonology rules it out for lyrics]**.
2. **Suno** generates Bangla songs **[U: quality, dialect]**, but full-song output is hard to cut into phrases and
   carries the copyright weakness above.
3. **Train a DiffSinger Bangla voicebank**: research-grade, needs 1–3 hours of one consenting singer **[U]**, and the
   vocoder licence must be checked. This is a P3 research item, not a kit.
4. **Record humans** (recommended, §2.4–2.6).

### 2.3 What the kit actually needs to sing

From AUDIT-2 and MASTER V10: (a) Baul phrases, 2–8 bars, for village and philosophical beats; (b) kids' song stems
(counting, alphabet, rain, moon "ay ay chand mama"); (c) wedding songs (gaye holud, bou-bidai); (d) lullaby (ghum
parani); (e) boatman (bhatiyali), sung or hummed; (f) chant on a beat grid (protest, cricket, Ekushe "Amar bhaiyer
rokte ranga" is **copyrighted until 2036**, see below); (g) "la-la", humming and alap without words.

**Repertoire copyright check (Bangladesh; term assumed life + 60) [U: verify the Copyright Act 2023 term]:**

| Repertoire | Author died | Status (assumption) | Kit use |
|---|---|---|---|
| Lalon Fakir (Baul) | 1890 | lyrics and melody public domain; **every existing recording is protected** | new recordings OK |
| Rabindranath Tagore | 1941 | public domain (expired 2001 in India) | new recordings OK; avoid cultural misuse (tone rules) |
| Kazi Nazrul Islam | 1976 | **protected until about 2036 [U]** | **do not use** |
| Folk wedding and kids' rhymes (anonymous) | — | public domain as tradition | new recordings OK |
| "Amar bhaiyer rokte ranga" (Abdul Gaffar Choudhury lyrics, 2022; Altaf Mahmud music, 1971) | lyricist died 2022 | **protected [U]** | do not use; write an original chant |

### 2.4 Cost of commissioned owned recordings

| Route | Price evidence | What you get | Rights |
|---|---|---|---|
| Fiverr Bengali singers (BD and IN) | gigs "up to $50" and "$100–200" per song; e.g. [Bengali and Hindi singer](https://fiverr.com/subvoice3/sing-for-you-in-bengali-and-hindi), [studio vocals](https://fiverr.com/tahsintarif/record-studio-quality-vocals-for-your-song) | 1 song or 2–3 min of lead vocal, dry stems | IP passes to the buyer on full payment by default; also buy the **Commercial Use** extra, which is described as a perpetual, exclusive, worldwide licence ([Fiverr help](https://help.fiverr.com/hc/en-us/articles/360011569298--For-Commercial-Use-license-details)) |
| Dhaka local studio | the only figure found is Tk 600/hour (2003, outdated); Indian studios ₹800–1,000/hour ([IndiaMART](https://m.indiamart.com/impcat/musical-recordings.html)) | room, engineer, mic | studio work-for-hire contract **[U]** |
| Local singers (music-college students, Baul performers) | **[U]**: estimate Tk 2,000–5,000 per session | 20–40 phrases | written release needed |
| SoundBetter / Twine (Dhaka engineers) | profiles listed, prices not shown ([SoundBetter Dhaka](https://www.soundbetter.com/s/dhaka-bangladesh)) | mixing, production | per contract |

### 2.5 Phrase library spec (what to commission)

| Pack | Content | Count | Singer |
|---|---|---|---|
| `baul_phrases` | Lalon-style lines (PD lyrics) and original lines, with ektara and dotara accompaniment, dry stems | 30 phrases × 2 tempi | 1 male Baul, 1 female |
| `kids_songs` | 8 original short songs (count, ABC, rain, moon, animals, brushing teeth, Eid, rhymes we write), vocal and instrumental stems | 8 × ~30 s | 1 adult female; child voices only with guardian consent (MASTER rule) |
| `wedding` | gaye holud teasing songs (traditional), bidai lament, dholok | 12 phrases | 2–3 women (group) |
| `lullaby` | ghum parani (traditional), humming | 6 | 1 female |
| `bhatiyali` | river hum and short lines | 6 | 1 male |
| `chant` | original protest, cricket and school chants, crowd-doublable | 12 | 4–6 voices |
| `nonverbal` | la-la, alap, hum, laugh-sing, "hei-ho" (boat), ulu-dhvani (ululation) | 40 | mixed |

**Budget:** about 7 sessions × $50–150 = **$350–1,000** one-off, owned forever **[U: until quotes are in]**.

### 2.6 Recommendation (singing plan)

1. **P1: owned phrase library** (§2.5) via Fiverr or Dhaka, with a written release covering recording, composition
   (for originals) and AI-processing rights. It drops into V10 as recorded clips with tempo and key tags.
2. **Pitch and tempo fit** of phrases to the reel's music mood with rubberband (±2 semitones, ±10% tempo). Beyond
   that, record more phrases instead of stretching.
3. **No AI singing for words in Bangla.** Use AI music (Eleven Music Starter+ or Suno Pro) only for **instrumental
   beds** where the reel needs a one-off, and log each track's licence receipt. Keep procedural music (MASTER: music is
   procedural) as the default.
4. **P3 research:** a DiffSinger Bangla voicebank trained from our commissioned singer (needs the vocoder licence
   resolved).
5. Never use Nazrul songs or post-1966 composers' songs without a licence.

---

## 3. Foley and recorded sound

### 3.1 Library table

| Source | Size | Licence | Attribution | Monetised FB reels? | Content ID / Rights Manager risk | Source |
|---|---|---|---|---|---|---|
| **Freesound, CC0 filter** | **390,114 CC0** of 747,683 total | CC0 (per sound; CC BY and CC BY-NC also exist, so filter) | none for CC0 | **Yes** (CC0) | low; the Freesound FAQ warns that raw sounds used in songs registered with Content ID can trigger claims; dispute with the upload date | [CC0 filter](https://freesound.org/search/?q=&f=license:%22Creative+Commons+0%22), [home](https://freesound.org/), [FAQ](https://freesound.org/help/faq/) |
| **Sonniss GDC bundles** | 2026: 7.47 GB, 347+ files; archive 200 GB+ over 9 years | Sonniss bundle licence v2.0 (27 Aug 2026): royalty-free, commercial, unlimited projects, **"no attribution"**, monetised YouTube listed as allowed; **no resale; no AI/ML training** | none | **Yes** | low (pro libraries, not registered) **[U]** | [bundle page](https://gdc.sonniss.com/), [licence](https://sonniss.com/gdc-bundle-license/) |
| **Kenney audio** | 10 packs (Impact Sounds: 130 assets; also Interface, UI, RPG, Casino, Sci-fi, Digital, Jingles, 2 voiceover) | **CC0** | none | **Yes** | low | [Kenney audio](https://kenney.nl/assets/category:Audio), [Impact Sounds](https://kenney.nl/assets/impact-sounds) |
| **BBC Sound Effects** | 33,000+ | **RemArc: personal, educational, research only**; commercial via Pro Sound Effects (paid) | BBC credit | **No** | — | [press summary](https://www.musicradar.com/news/free-bbc-sound-effect-samples) **[U: official licence page not fetchable]** |
| **Pixabay SFX** | **[U: count]** | Pixabay Content License: free, no attribution; no standalone redistribution; trademark limits | none | **Yes** | **medium**: some contributors register audio in Content ID; shield icon; dispute with the Pixabay licence certificate | [licence summary](https://pixabay.com/service/license-summary/), [Content ID blog](https://pixabay.com/blog/posts/how-to-clear-a-youtube-content-id-claim-with-a-pix-190/), [FAQ](https://pixabay.com/service/faq/) |
| **ZapSplat** | **[U: count; the site claims 150k+]** | Standard licence: free (Basic) requires credit to "ZapSplat"; paid plans remove credit; monetised use allowed | **required on free** | Yes, with credit (or a paid plan) | low for SFX; a few music tracks may trigger claims | [Standard licence](https://www.zapsplat.com/license-type/standard-license/), [Content ID FAQ](https://www.zapsplat.com/faq/ive-received-a-youtube-content-id-claim-what-now/), [YouTube use](https://zapsplat.com/using-our-free-sound-effects-music-in-youtube-videos) |
| **Mixkit SFX** | **[U: count]** | Sound Effects Free License: commercial OK (YouTube, social ads, film, games); attribution optional; **may not register with a rights-management service**; no standalone resale | optional | **Yes** | low (registering is forbidden by the licence) | [SFX licence](https://mixkit.co/license/modal/sfxFree/), [terms](https://mixkit.co/terms/) |
| **OpenGameArt CC0 audio** | **[U: count; search page returned 403]** | per item; filter to CC0 | none for CC0 | Yes (CC0 only) | low | [OGA](https://opengameart.org/) |
| **Free Firearm Sound Library** (Still North Media) | hundreds of gun recordings | **CC0** per the OpenGameArt listing | none | Yes | low | [OGA listing](https://opengameart.org/content/the-free-firearm-sound-library) **[U: original site moved]** |
| **99Sounds** | ~dozens of packs (cinematic, nature, drones, sci-fi, Halloween) | "100% royalty-free … commercial and non-commercial"; pack pages say no attribution | none | Yes | low | [About](https://99sounds.org/about/), [Halloween pack](https://99sounds.org/halloween-sounds-plugin/) **[U: the formal Licence page was not read]** |

### 3.2 Facebook monetisation and claims

- Facebook and Instagram match with **Meta Rights Manager**, not YouTube Content ID. Only verified rights holders can
  upload reference files, and must own or be authorised to enforce them. The help pages list criteria about content
  that is licensed non-exclusively, Creative Commons or public domain. My reading is that these are **excluded** as
  reference files, but the page text could not be fetched **[U]**
  ([eligible content](https://www.facebook.com/business/help/389834765475043),
  [about reference files](https://www.facebook.com/business/help/168392133974116)).
- Matches can **block, monitor, or claim ad earnings**. Disputes give the claimant 7 days in conflicts
  ([reference file conflicts](https://www.facebook.com/business/help/416741435440704)).
- **Practical risk** comes from music, not short SFX: a third party's registered song that contains the same CC0
  sound. Mitigations:
  1. Keep a **licence receipt** per sound in the asset registry (source URL, licence, date, sound ID).
  2. Layer and process SFX (we always mix 2–3 layers and EQ them), which also makes matches less likely.
  3. Prefer sources whose licence **forbids** registering (Mixkit) or whose content is pro-grade and unregistered
     (Sonniss, Kenney).
  4. **Avoid Pixabay music.** Pixabay SFX are acceptable, but check the shield icon.
  5. **Never use BBC sounds.** Use ZapSplat only with credit or a paid plan.

### 3.3 Safe-for-monetised verdict

| Tier | Sources |
|---|---|
| **Green (default)** | Freesound CC0, Sonniss GDC, Kenney, Mixkit SFX, OpenGameArt CC0, Free Firearm Library, our own recordings |
| **Amber (receipt and check)** | Pixabay SFX (shield icon), 99Sounds (read the formal licence), ZapSplat (credit line or paid plan) |
| **Red** | BBC Sound Effects (non-commercial), Freesound CC BY-NC, any "YouTube Audio Library" sound reused off-platform **[U]**, ripped TV and film SFX |

### 3.4 ASMR cooking sounds

| Sound | Freesound CC0 hits | Other sources | Bangla-specific gap (record ourselves) |
|---|---|---|---|
| Sizzle and frying | **445** ("sizzle") | Sonniss archive kitchen and food packs **[U: titles]**; Pixabay and Mixkit "frying" **[U: counts]** | tempering (phoron/tadka) in mustard oil; fish frying in a karahi |
| Chop | **1,633** ("chopping") | ZapSplat kitchen category **[U]** | **boti** (floor blade) cutting fish and vegetables, a defining Bangla sound |
| Pour | **1,715** ("pouring") | Kenney: none; Mixkit **[U]** | tea poured from a height (cha-dokan "pull"), dal ladled |
| Grind | **[U]** | — | **shil-pata** (grinding stone) spices |
| Boil and steam | **[U]** | — | **pressure-cooker whistle** (2–3 whistles is a joke beat); rice boiling over |
| Eating | **[U]** | — | hands mixing rice and dal, slurping, crunchy muri |

**Recommendation.** Take generic layers from Freesound CC0 (download about 200 curated files once, with receipts). Then
run one **owned kitchen session**: a phone or a cheap recorder in a quiet kitchen, ~60 takes of the Bangla-specific
sounds above, at 2 hours of anyone's time. That gives owned, claim-proof, culturally exact ASMR.

---

## 4. Hands manipulating cloth and soft objects

### 4.1 The problem

Animated cloth and dough are expensive because the shape changes continuously and the hands must stay in contact. The
AUDIT reels need tie a tie, wrap a sari, fold cloth, knead dough (roti, pitha), tie a knot (gamchha, rope, rakhi),
plus MASTER's cloth states `on_hanger`, `folded`, `on_line`, `torn`.

### 4.2 Techniques animators use cheaply

| Technique | How it works | Cost | Best for | Weakness |
|---|---|---|---|---|
| **Cut-away** | cut to a face reaction or an object insert during the hard part; return to the result | ~0 | sari, tie, any long action | loses the "how-to" satisfaction |
| **Occlusion** | the body, a table edge or the frame hides the hands; only elbows move | ~0 | knead, fold, knot | can feel evasive if overused |
| **Swap-to-result** | 2–3 key poses (start, middle mess, done) with a 2–4 frame smear or "poof" between them | low | fold, tie, wrap, tuck | reads as cartoon, which is fine for 2D styles |
| **Smear and multiple frames** | 1–2 frames of stretched hand and cloth shapes imply fast motion | low (drawn once per action) | quick tug, fold flip, knot pull | needs a drawn asset per action |
| **Cycle loop** | a 6–12 frame loop of "busy hands" (rolling, kneading, folding) under a static torso | low | kneading dough, rolling roti, folding a stack | must match prop scale |
| **Pre-made sprite sequence** | a drawn or rendered 8–24 frame flipbook for a specific action, from a fixed camera angle | medium (once) | hero "how-to" moments | one angle only, so the camera must match |
| **Blender cloth sim baked to frames** | a cloth object pinned to rigged hands, simulated, **baked** (cache), rendered with toon or Freestyle lines to PNG frames | medium–high per action; free tool | sari pleats, dupatta flutter, a sheet on a line, a flag | angles fixed per bake; sims need tuning |
| **Shape-key or blend-shape morph** | animate between modelled "flat", "half-folded" and "folded" shapes | low–medium | folding, a towel on a shoulder, a scarf | no secondary motion |
| **Mid-shot "secondary motion only"** | the cloth is already on; animate only flutter or sway with a wind curve | ~0 | sari end (anchal) moving, a flag, a lungi in wind | doesn't show the act |
| **Sound-led** | foley (rustle, slap of dough, knot pull) over a simple move sells the action | ~0 | all | needs good foley (§3.4) |

**Blender facts (verified):**
- Cloth uses a per-frame **cache**: set start and end, then **Bake**. A pin group (vertex-group weights) fixes cloth to
  hands. Putting the Cloth modifier below an Armature modifier lets pinned vertices follow the rig while the rest
  simulates ([cache](https://docs.blender.org/manual/en/latest/physics/cloth/settings/cache.html),
  [shape](https://docs.blender.org/manual/en/latest/physics/cloth/settings/shape.html),
  [examples](https://docs.blender.org/manual/en/latest/physics/cloth/examples.html)).
- Editing a baked sim mid-way is **not currently working** in the 5.3 manual, so iterate by re-baking
  ([cache page](https://docs.blender.org/manual/en/latest/physics/cloth/settings/cache.html)).
- **Licence**: what you create with Blender is your property; the GPL covers the program, not renders or .blend
  output ([Blender licence](https://www.blender.org/about/license/)).

### 4.3 Action-by-action recommendation

| Action | 2D styles (flat, storybook, doodle, stick) | 3D Toon World | Sound |
|---|---|---|---|
| **Wrap a sari** (Bengali **aat-poure** drape, not the Nivi drape **[U: the costume consultant decides]**) | 3 key poses: petticoat and blouse → pleats in hand (smear) → full drape; anchal flutter loop after | baked Blender sim for the pleats tuck **once** at 3 camera angles; then swap to the draped costume | rustle, a pleat "flick" |
| **Tie a tie** | mirror shot: occlude with the chin, 4 key poses, final tug | morph of 4 modelled knot stages | silk swish, tug |
| **Fold cloth** | swap-to-result with one smear; folded stack state | shape-key morph flat → half → folded | soft thump |
| **Knead dough** | 8-frame loop (push, fold, turn) | 8-frame morph loop of a dough ball, hands from the pose library | wet slap loop (Freesound CC0) |
| **Roll roti or luchi** | 6-frame rolling-pin loop and a disc growing | scale curve on the disc and a rolling-pin loop | wood roll |
| **Tie a knot** (gamchha, rope, rakhi) | close-up insert: 3 drawn frames (loop, pass, pull) and a "snap" | rope as a curve object with 3 shape stages | rope creak, tug |
| **Hang a panjabi on a hanger** (MASTER cloth `on_hanger`) | swap state | swap state | hanger click |
| **Clothes on a line** (`on_line`) | sway loop with a wind curve | baked sheet sway loop (cheap, reusable) | flap |
| **Tear cloth** (`torn`) | 2 frames and a smear; torn state | swap to a torn mesh | rip |
| **Wring a gamchha** | 6-frame twist loop and drip particles | twist modifier on a cylinder | water drip |

### 4.4 Cost summary

- 2D drawn smears and loops: about 10–14 actions × ~1–2 hours of drawing each (or Claude-made SVG keys).
- Blender bakes: about **5–8 hero actions** (sari pleats, dupatta flutter, sheet on a line, flag, mosquito net,
  mattress cover) × ~2–4 hours each to set up, rendered once to PNG sequences at 3 angles **[U: estimate]**. Render
  cost is local GPU time.

### 4.5 Recommended kit: `cloth_action`

```
cloth_action {
  id: "sari_wrap" | "tie_tie" | "fold" | "knead" | "roll" | "knot" | "wring" | "hang" | "tear",
  beats: [ start_pose, cover_beat, result_state ],   // the 3-beat contract
  cover_beat: "smear" | "loop" | "cutaway" | "occlude" | "sprite_seq" | "baked_seq",
  loop_frames?: 6..12,
  sprite_seq?: { angle: "front" | "3q" | "side", frames: 8..24, style: <art style> },
  result_state -> prop/cloth state (folded, on_hanger, on_line, torn, draped),
  sfx: contact-bus event names (rustle, slap, tug, snap)
}
```

**Rules.**
1. **Default `cover_beat` = smear** (2D) or **morph** (3D). Use `cutaway` when the shot is longer than 2 s.
2. `baked_seq` only for the 5–8 hero actions, at 3 fixed angles. The camera solver must pick a matching angle or fall
   back to cutaway.
3. Every action emits contact-bus SFX (MASTER A16j). Sound does half the selling.
4. Respect: sari and burqa dressing are shown on adults only, never undressing; the cover beat hides the body, not
   just the hands (tone rules, MASTER respect list).

---

## 5. Native-listener testing protocol (timbre-shifted Bangla voices)

### 5.1 Goal

Decide for each preset (base voice + chain) whether it (a) sounds natural, (b) is **heard as a different person** from
the other cast members, (c) sounds like the intended age and gender, and (d) has an acceptable accent for Bangladeshi
viewers. This closes H15.

### 5.2 Panel and cost

| Item | Plan | Cost |
|---|---|---|
| Listeners | **16 native Bangla speakers**: 8 Dhaka, 3 Chattogram, 2 Sylhet, 3 diaspora or Kolkata (accent contrast); mixed gender; ages 18–60; include 4 regular FB reel viewers 35+ (the core audience) | — |
| Payment | ~Tk 500–1,000 each via bKash for ~25 minutes **[U: market rate]** | **≈ $70–140** |
| Recruitment | friends-of-friends, a university club, a Facebook group post; no personal data beyond age band and district | — |
| Tool | a static web page or Google Form with audio links; or **webMUSHRA** (MUSHRA and AB tests; check its custom licence) | $0 |
| Headphones | ask for earphones (the reel audience uses phones) | — |

References: ITU-T P.800 (absolute category rating, MOS) [itu.int/rec/T-REC-P.800](https://www.itu.int/rec/T-REC-P.800);
ITU-R BS.1534 (MUSHRA) [itu.int/rec/R-REC-BS.1534](https://www.itu.int/rec/R-REC-BS.1534);
[webMUSHRA repo](https://github.com/audiolabs/webMUSHRA) and [paper](https://doaj.org/article/926e4c9b187d4668b0884b385438a5ec).
**[U: ITU pages not fetched; standard identifiers]**

### 5.3 Stimuli

- **10 sentences** of reel-like Bangla (dialogue, a question, an exclamation, a name, numbers, an English loanword;
  include aspirated stops and ড়/ঢ়), 3–6 s each.
- **Conditions**: (1) each base voice raw, (2) each preset chain, (3) **hidden human reference** (a person reading the
  same lines; we own the recording), (4) **low anchor** (the same base pushed ±6 semitones without formant
  preservation).
- About 24 presets × 3 sentences ≈ 72 clips for test A; ~30 pairs for test B.

### 5.4 Tests (25 minutes total)

| Test | Question | Scale | Pass threshold (proposal) |
|---|---|---|---|
| **A. Naturalness (MOS-ACR)** | "How natural does this voice sound?" | 1–5 | preset MOS ≥ **3.5** and ≥ (raw base MOS − 0.4) |
| **B. Same or different speaker** | pairs from the six-man cast: "Are these the same person?" | yes / no + confidence | **≥ 85% "different"** for every intended-different pair; ≥ 80% "same" for control pairs (same preset, different sentence) |
| **C. Who is it?** | "Pick: boy, young man, adult man, old man, girl, young woman, adult woman, old woman" | forced choice | intended category is the top answer, ≥ 60% |
| **D. Accent** | "Where is this speaker from?" Bangladesh / Kolkata / other / not Bangla | forced choice | for Dhaka characters, Bangladesh ≥ 60% **or** "Kolkata" accepted by the listener ("is this OK for a Dhaka character?" ≥ 70% yes) |
| **E. Red flags** | tick: robotic, chipmunk, drunk, foreign, mocking | multi | each flag < 10% |

**Quality controls.** 2 attention checks (a clip that says "choose 1"). Drop listeners who rate the hidden human
reference below 4. Randomise the order. Play each pair in both orders.

### 5.5 Analysis and decisions

- Per preset: mean MOS with a 95% CI, the share "different", the age-category confusion matrix and the accent shares.
- Outcome table: **keep / retune / drop** per preset. Convert the measured distinctness into V6's new rule (§1.4):
  the smallest formant + pitch + rate offset that still scored ≥ 85% "different".
- Run it **twice**: first on the base voices (Azure 4, Chirp ~8 pre-screened, Parler 6, Gemini ~6, Sarvam 3), then on
  the chains built from the winners. Repeat when a supplier changes a model version (canon lock depends on it).

### 5.6 Cheaper pre-screen (before paying anyone)

1. **ASR round-trip**: run each clip through a Bangla ASR and compute the word error rate. Clips that the ASR fails on
   are usually mispronounced or unnatural **[U: correlation for Bangla]**.
2. **Speaker-embedding distance**: compute speaker embeddings (e.g. ECAPA from an open toolkit **[U: licence]**) for
   all presets. Pairs below a cosine-distance threshold are probably heard as the same person. Remove them before
   test B.
3. Only presets that pass both go to the human panel. This roughly halves the clip count and cost.

---

## 6. Changes proposed to MASTER

| Section | Change |
|---|---|
| §2.11 V1 | Base voices: **Azure 4 (same as Edge) + Google Chirp 3 HD bn-IN (30) + Indic Parler (6)**. Gemini and Sarvam are candidates after §5. ElevenLabs only for canon hero voices. Drop Polly and PlayHT. |
| §2.11 V6 | Distinctness = a **different base voice**, OR (formant ≥ 6% AND pitch ≥ 2 st AND rate ≥ 8%), tuned by §5 test B. |
| §2.11 V10 | Singing = **owned recorded phrase library** (§2.5). No AI singing of Bangla words. AI music only as instrumental beds, with a receipt. |
| §3 licence table | Add: Rubber Band (GPL, server-side only), RVC (MIT; consent rule), IndicF5 (MIT, cloner; consent), Piper bn_BD (CC BY-SA data: drafts only), Indic-TTS (no checkpoint licence: drafts only), Sonniss (no AI training), BBC (red), ZapSplat (credit), Mixkit (no registering), Suno (Pro+ only; copyright may not vest), Udio (red). |
| Respect rule 34 | Add: "voice-conversion targets only from commissioned voices with written AI consent"; "no Nazrul or post-1966 songs without a licence". |
| Inventory | New kit `cloth_action` (§4.5); 5–8 baked hero cloth sequences; an owned kitchen foley session. |
| Phase 1 | Run §5 (≈ $100) before freezing presets. |

## 7. Still open

1. The exact billable character count for Bangla per supplier (measure with 20 scripts).
2. Whether Bangladeshi viewers accept a bn-IN (Chirp) accent for Dhaka characters (§5 test D).
3. Gemini Bangla style prompting for age and emotion (untested).
4. Sarvam commercial terms and BD accent quality.
5. The VCTK licence (the base of RVC); the DiffSinger vocoder licence from OpenVPI directly.
6. Synthesizer V and VOCALOID7 language lists and EULAs (pages refused fetching).
7. The Bangladesh copyright term (Copyright Act 2023) for the Nazrul and Ekushe song status.
8. Meta Rights Manager eligibility text for CC and public-domain audio.
9. Dhaka studio and singer rates (ask 3 studios for quotes).
10. Counts for Pixabay, Mixkit, ZapSplat and OpenGameArt CC0 audio.
