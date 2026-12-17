# 08 — Sourcing, production pipeline and variation systems

Research only. Licence facts were checked on the web on 2026-12-17. Lines marked **verify** need someone to read the
licence file shipped with the download before the asset is used. Every licence below is for use **inside rendered
video**. That is the most permissive case: we never hand the source files to viewers. One exception needs care. If the
web editor's live preview streams GLB/SVG files to the browser, that counts as redistributing the files, so
licences that forbid redistributing raw files (Mixamo, Sonniss, Synty) must stay on the render server only.

Priority key: **P0** needed for most Bangla reels · **P1** common · **P2** niche.

Baseline: `public/models/kenney/` already holds 9 Kenney Nature Kit GLBs (trees, bushes, flowers, grass). The rest of
the engine draws in code (`src/remotion/stage/pieces.tsx`, `stage3d/built3.ts`, `stage2d/draw.ts`).

---

## 1. Free libraries usable commercially

### 1.1 3D sources

| Source | Size and format | Style fit to toon | Licence (exact) | South Asian coverage | Priority |
|---|---|---|---|---|---|
| **Kenney** (kenney.nl) | 60,000+ assets in all (the bundle says so); about 40 3D packs with 4,000+ low-poly models. GLB/FBX/OBJ. Useful packs: Nature, City (commercial, suburban, roads), Furniture (~140), Food (~200), Car, Train, Watercraft, Building, Modular Buildings, Survival, Holiday, Graveyard, Castle, Pirate, Space, Mini Characters, Blocky Characters, Animated Characters. | Excellent. Flat colours and few polys, so toon shading plus our outline works with no texture work. | **CC0 1.0** on every asset page. The free packs are per-pack downloads; the $19.95 "All-in-1" bundle is only a convenience. | Weak. Western suburbs and generic objects. No rickshaw, tin-roof hut, mosque, temple, saree or lungi. Furniture, food (generic), trees and vehicles carry over well. | **P0** (furniture, nature, food, city props) |
| **Quaternius** (quaternius.com, itch) | 70+ packs, about 2,000+ models (older count, now higher). Ultimate Animated Character, Universal Base Characters + Universal Animation Library, Modular Character Outfits (Fantasy), Ultimate Animals / Animated Animals, Stylized Nature MegaKit, Medieval Village MegaKit, Ultimate House Interior, Furniture, Cars, Spaceships, Monsters (50, animated), Platformer (100+), RPG Items (100+), Guns (50+), Food. glTF/FBX/Blend. | Excellent. Rounded "cute" proportions that match the claude-animated-shorts look. | **CC0** on each pack page (check each one; the free tiers are CC0, while some "source/Patreon" extras have their own terms — **verify**). | Weak for buildings and dress. Animals are strong (cow, goat, chicken, dog, cat, horse, deer, fish). Generic farm and village props carry over. | **P0** (animals, rigged base characters, nature) |
| **KayKit** (Kay Lousberg, itch) | About 15+ packs: Adventurers (4–5 chars, 75 anims, 25+ accessories), Skeletons, Dungeon, City Builder, Medieval Hexagon, Furniture Bits, Restaurant Bits, Platformer, Space Base, Holiday, Forest Nature. FBX/GLTF. | Excellent. Chunky, toon-friendly, colours from a shared gradient atlas, so palette swaps take one texture. | **CC0 1.0** (the author asks people not to resell unmodified copies, which is a courtesy, not a term). | Weak. Fantasy and Western. Restaurant/Furniture Bits are useful for a tea stall or kitchen. | **P1** |
| **Poly Pizza** (poly.pizza) | 10,000+ low-poly models (includes about 2,300 archived Google Poly models). GLB. Has an API. | Mixed. Many artists, so styles vary and each model needs a restyle pass. | **Per model: CC0 or CC-BY 4.0.** Most are CC-BY, which needs a credit in the video description or end card. Filter on CC0 where possible. | The best free source for **odd objects**: auto-rickshaw, tuk-tuk, Taj Mahal, temple, mosque, tabla, sitar. All are one-offs that need restyling. | **P1** (fills gaps) |
| **Sketchfab, CC0 filter** | Tens of thousands of downloadable CC0 models (museum scans, game art). glTF auto-converted. | Poor by default. Scans are high-poly and textured, so they need decimating plus flat colours. | **CC0** per model (the filter is "Downloadable + CC0"). Ignore CC-BY-NC and "Standard" licences. | Museum scans of South Asian heritage objects (terracotta, idols, artefacts) exist; useful as reference or for decimation. | **P2** |
| **Poly Haven** | About 800+ HDRIs, 700+ textures, 300+ models (2025 counts). | HDRIs are useful for toon lighting gradients and skies. Textures matter only for wear/decals. | **CC0** for everything. | Few. Some HDRIs fit generic tropical/rural scenes. | **P1** (skies/HDRI); textures P2 |
| **ambientCG** | 2,000+ PBR materials, HDRIs, decals. | Toon style rarely needs PBR. Use for decals (stains, cracks, dirt masks) converted to flat masks. | **CC0**. | Generic. | **P2** |
| **Mixamo** (Adobe) | About 2,500 mocap animations plus auto-rigger. FBX. | Very good for 3D acting. Retarget onto our rig. Motion can also be baked into 2D pose keys for flat and stickman. | Adobe FAQ: characters and animations are **royalty free for personal, commercial and non-profit projects**. Raw files must not be resold or redistributed as standalone files. Needs an Adobe login. Video use is not named explicitly in the FAQ (a Nov-2026 forum question went unanswered), so **verify**. | Neutral (motion is universal). Missing: namaz/prayer, pranam, adab, squatting to cook, eating with hands, rowing a nouka, pulling a rickshaw. | **P0** (acting library) |
| **CMU Graphics Lab mocap** | About 2,600 clips (BVH/ASF-AMC, plus community BVH conversions). | Raw mocap needs cleanup and retargeting. | Own text: **"free for all uses"**; may be included in commercial products but **not resold directly, even converted**. Avoid **AMASS** repackages, which are non-commercial. | Neutral motion. Has dances, sports, everyday tasks. | **P1** |
| **Synty** (paid) | 100+ "Polygon" packs (city, farm, town, fantasy, sci-fi). | Excellent low-poly match. | **Paid**, a subscription or one-off EULA. The subscription terms name "video media, content creation" as allowed uses; NFT/metaverse/game-creation-software uses are banned. Do **not** stream the files to clients. | Some Polygon packs have Middle-East/Asian towns, but none Bengali. | **P2** (only if budget allows) |
| **MakeHuman / MPFB2** (Blender) | Parametric humans: all ages, body types, ethnicities; proxies; clothes; Rigify-compatible rig. | Too realistic by default. Usable as a base mesh, then stylised (fewer polys, flat colours, bigger head). | Code: **GPL-3 (MPFB) / AGPL (MakeHuman)**. Core assets and exported models: **CC0** (since 2020). Some asset packs are **CC-BY** (check each pack). | **Good** for South Asian skin tones and body types. No saree, lungi, panjabi or burqa clothes, so we would make those. | **P1** |
| **MB-Lab** (Blender) | Parametric humans and anime base. | Realistic. | Data **AGPL-3**. Generated models inherit AGPL. The docs say **rendered 2D images/videos are not derived works**, so renders are ours. Never ship its GLBs to a browser. | As MakeHuman. | **P2** (prefer MPFB2) |
| **Human Generator** (paid add-on) | Realistic humans. | Wrong style. | Paid ($68 personal / $128 commercial). A marketplace listing shows "GPL", which conflicts with the others, so **verify**. | — | Skip |

### 1.2 2D sources (flat cartoon, stickman, doodle)

| Source | Size and format | Style fit | Licence | South Asian coverage | Priority |
|---|---|---|---|---|---|
| **Open Peeps** (Pablo Stanley) | Hand-drawn people from mix-and-match parts (≈584,688 combinations claimed). SVG/Figma. Also in DiceBear (MIT code). | **Doodle**: a near-perfect match (black ink line). | **CC0**. | Neutral faces. Hair/dress are Western, so we need to add hijab, tupi, saree drape, lungi. | **P0** (doodle people parts) |
| **Humaaans** (Pablo Stanley) | Modular flat people: heads, bodies, bottoms, poses. SVG. | **Flat**: very close match. | Official site: **CC0**, "free for commercial or personal use". (An OER page wrongly lists CC BY-NC.) | Includes skin tones. Clothes are Western. | **P0** (flat people parts) |
| **Open Doodles / Open Peeps family** | Doodle illustrations. SVG. | Doodle. | **CC0**. | — | P1 |
| **OpenGameArt** (filter CC0) | Hundreds of thousands of files, all kinds. | Mixed. | **Mixed per item**. Filter on CC0 only; avoid GPL/CC-BY-SA art and anything "OGA-BY". | Little. | P2 |
| **Iconify** (200,000+ icons in 150+ sets) | SVG via API or JSON. | Icons on device screens, signs, props in flat/doodle. | **Per set.** Safe sets: Tabler (MIT), Lucide (ISC), Phosphor (MIT), Material Symbols (Apache-2.0), Remix (Apache-2.0), Fluent UI System (MIT), Twemoji (CC-BY 4.0 → credit). **Game-icons.net is CC-BY 3.0** (4,000+ icons of weapons and magic, credit needed). | Generic UI. Has a few flags, a mosque and a temple. | **P0** (screens/UI), game-icons P1 |
| **Fluent Emoji** (Microsoft) | ≈1,500 emoji in 3D, color, flat and high-contrast styles. SVG/PNG. | Flat style is a strong fit for flat-cartoon props and emotes. | **MIT**. | Has food (rice, curry), people with skin tones, flags. | **P0** (emotes, food, props) |
| **Noto Emoji** (Google) | ≈3,700 emoji. SVG/PNG plus font. | Flat. | Fonts **OFL-1.1**; images/tools **Apache-2.0**. | As above. | P1 |
| **OpenMoji** | ≈4,000 emoji, outline variant available. | Outline variant suits **doodle**. | **CC BY-SA 4.0**: needs credit, and changed versions must be shared alike. Avoid it for the core kit. | Has some regional items. | P2 |
| **Openclipart** | 150,000+ clipart SVGs. | Mixed quality; needs curation. | Public domain / **CC0**. | Some Indian/Bangladeshi clipart (flags, rickshaw, lotus). Quality varies. | P2 |
| **Kenney 2D** | Thousands of sprites: UI packs, characters, tiles, "Toon Characters", input prompts, particle pack. | Flat; UI is very useful. | **CC0**. | Generic. | **P1** (UI, particles) |

### 1.3 Bangla fonts (for titles, signs, device screens)

| Font | Look | Licence | Use | Priority |
|---|---|---|---|---|
| **Noto Sans Bengali / Noto Serif Bengali** | Neutral sans/serif, many weights. | OFL-1.1 | Default body text, UI on screens | **P0** |
| **Hind Siliguri** (ITF) | Clean sans, 5 weights | OFL-1.1 | Subtitles, captions | **P0** |
| **Anek Bangla** | Variable width/weight | OFL-1.1 | Title cards, signboards | **P0** |
| **Baloo Da 2** | Rounded, friendly | OFL-1.1 (Google Fonts; **verify** OFL.txt) | Cartoon titles, kids' stories | **P0** |
| **Tiro Bangla** | Traditional book serif + italic | OFL-1.1 | Historical/folk tales, letters | P1 |
| **Galada** | Brush script (Lobster-based) | OFL (Google Fonts; **verify**) | Shop signs, wedding cards, posters | P1 |
| **Atma, Mina** | Display/hand-lettered | OFL (Google Fonts) | Doodle style, handwriting on notebooks | P1 |
| SolaimanLipi, Kalpurush, Li fonts | Popular in BD media | Freeware with unclear terms; **do not use** until verified | — | P2 |

Gap: there is no free **hand-painted rickshaw-art / cinema-poster Bangla lettering** font. That style is a strong
cultural marker (rickshaw art is on UNESCO's intangible-heritage list). Make it as SVG lettering decals instead.

### 1.4 Sound effects

| Source | Licence | Notes | Priority |
|---|---|---|---|
| **Kenney audio** (UI, impact, interface, RPG, sci-fi, voice-over packs) | CC0 | Small but clean. UI clicks, impacts, footsteps. | **P0** |
| **Freesound** (filter **CC0**) | CC0 items only (also has CC-BY and CC-BY-NC, so avoid NC) | Huge. Field recordings from Dhaka/Kolkata exist (traffic, azan, rickshaw bells, hawkers), so search by place. Keep each file's licence in metadata. | **P0** |
| **Sonniss GDC bundles** (2015–2026, about 200+ GB in all) | Royalty-free, commercial, no credit, lifetime. Cannot be resold or redistributed as-is, and (since 2024) not used to train AI. Film/video use is described in press but **verify** at sonniss.com/gdc-bundle-license. | Pro quality: foley, weather, crowds, vehicles, creatures, magic. | **P0** |
| **Pixabay sound effects** | Pixabay Content License (commercial OK, no credit; no standalone resale) | Easy to search. Has some South Asian ambiences. | P1 |
| **Mixkit SFX** | Mixkit free licence (**verify**) | Short, polished. | P2 |
| BBC Sound Effects (RemArc) | **Personal/educational only** | **Cannot be used.** | — |
| Self-recorded in Bangladesh | Ours | The only reliable source for: rickshaw bell, CNG horn, launch/steamer horn, azan (handle with care), dhol, ektara, hawker calls, crows, monsoon on tin roof. | **P0** gap |

### 1.5 Coverage verdict for South Asian content

The free world is **strong on generic, Western and fantasy content**: nature, furniture, food, animals, rigged
humanoids, mocap. It is **almost empty for Bengal-specific content**. The missing P0 items need making in our own
Blender pipeline:

- **Vehicles:** cycle-rickshaw (with rickshaw-art panels), CNG auto-rickshaw, Dhaka bus (dented, painted), leguna,
  van-gari, nouka (country boat), launch (river ferry), bullock cart.
- **Buildings:** tin-roof (tin-shed) house, mud house with thatch, bamboo hut, bamboo bridge (sanko), pukur ghat (pond
  steps), mosque with minarets, Hindu temple/mandir, Shaheed Minar, old Dhaka facades, 6-storey concrete apartment with
  grilles, tea stall, mudir dokan (grocery stall), bazaar awnings.
- **Plants:** banana, coconut, betel-nut (supari), mango, jackfruit, banyan, palm, bamboo clump, paddy field, water
  hyacinth, lotus/shapla.
- **Home objects:** chula (mud stove), kolshi (water pot), hari-patil (cookware), pidi (low stool), hand-fan (pakha),
  mosquito net, hurricane lantern (harikane), tube-well, prayer mat, Quran stand (rehal), tiffin carrier, pitha moulds.
- **Clothing layers:** saree (several drapes), salwar-kameez with orna, lungi, panjabi, fatua, gamchha, tupi, hijab,
  burqa, borkha, school uniforms, police/army/RAB, doctor coat, garments-worker dress.
- **Folklore creatures:** bhoot, shakchunni, mechho bhoot, petni, brahmadaitya, dano, Bengal tiger, kumir.

Our own pipeline (section 2) must make all of these. No library will.

---

## 2. Blender as a kit factory

### 2.1 Running Blender from Claude

| Mode | How | When |
|---|---|---|
| **Headless batch** | `blender --background --factory-startup --python gen_rickshaw.py -- --seed 42 --out out/` (args after `--` are read from `sys.argv`). Or `blender -b template.blend -P script.py`. | **Default.** Repeatable, can run in CI, and needs no GUI. Claude writes the script, runs it, reads a render back. |
| **`bpy` as a Python module** | `pip install bpy` (official wheel, locked to one Python version) | Generators inside normal Python tooling, tests and CI |
| **blender-mcp** (ahujasid; renamed `mcp-for-blender`; MIT; ≈34k stars) | Blender add-on + `claude mcp add blender uvx mcp-for-blender`. Claude sends live commands (make/change objects, run Python, take a viewport screenshot). It can also search Poly Haven/Sketchfab. | **Hand-crafting hero assets** with a visual loop (look, fix, look). Not for batches: slow, stateful, and runs one instance. |
| **Asset Browser + Python** | Mark assets in a `.blend` library and give them catalogs and tags | Human review/curation in the GUI |

Loop that works for an agent: write the generator → render a **contact sheet** (a 4×4 grid of seeds from 3 views) →
Claude reads the PNG → change parameters → freeze good seeds into the manifest.

### 2.2 Generators by family

| Family | Technique | Parameters (each is a variation axis) | Example outputs | Priority |
|---|---|---|---|---|
| **Buildings** | Python makes a **floor grid → wall modules → openings → roof** from a module set (or a Geometry Nodes "building" group with exposed inputs). Building Tools (GPL add-on) only for prototyping. | floors 1–7, bays 2–6, roof {tin-gable, tin-lean-to, thatch, flat-RCC, dome, minaret}, wall {mud, brick, plaster, tin, bamboo-mat}, window {grille, shutter, arch}, balcony, signage slots, wear 0–1, palette | tin-shed, mud hut, apartment, old Dhaka house, mosque, mandir, school, shop row | **P0** |
| **Trees and plants** | Geometry Nodes curve-to-mesh + instanced leaf cards, or an L-system in Python. Sapling Tree Gen (bundled) for broadleaf trees. | species template (palm-frond fan, banana large-leaf, broadleaf blob, bamboo segment), height, lean, crown size, leaf colour per season | coconut, banana, mango, banyan, bamboo clump, paddy tufts | **P0** |
| **Furniture families** | Parametric **box-and-turned-leg** primitives (one script makes 50 chairs). Lathe for pots. | width/depth/height, leg style {square, turned, steel tube}, material {wood, cane, plastic, steel}, cushion | chair, pidi, khaat (rope bed), almirah, showcase, plastic chair (the iconic one), tea-stall bench, school desk | **P0** |
| **Vehicles from shared parts** | Kit of parts: wheels (3 sizes), chassis boxes, hood/canopy, seat, lamps, number plate decal slot. Assembled by a recipe JSON. | recipe, body colour, art-panel decal, dents, load (sacks, passengers) | rickshaw, CNG, bus, truck (painted Bangladeshi truck), van, car, motorbike, cycle, nouka, launch | **P0** |
| **Characters, modular costume** | **One base rig** (Rigify or our own, with humanoid bone names for Mixamo retargeting). Body shape via shape keys from an MPFB2 base (CC0), stylised. Clothes as separate meshes skinned to the same rig: **top / bottom / overlay (orna, gamchha, coat) / head (tupi, hijab, hair) / feet / held item**. | age, height, weight, skin (6–8 tones), hair (20), each costume slot, palette per slot | farmer, rickshaw-wala, student, garments worker, doctor, police, imam, grandma, bride | **P0** |
| **Creatures** | Shared body-plan rigs: quadruped, bird, fish, serpent, biped-monster, blob-ghost. Parts swapped per species. | plan, head, ears/horns, tail, pattern, size | cow, goat, cat, dog, tiger, crocodile, crow, hilsa, bhoot, dano | P0 (animals) / P1 (folklore) |
| **Props by lathe/extrude** | Lathe (kolshi, pots, cups, lanterns), extrude (signs, frames), array (fences, grilles) | profile curve, height, decal | 200+ household items in a day of scripting | **P0** |

### 2.3 Exporting to the four styles from one model

| Target style | Pipeline from the same `.blend` | Output | Notes |
|---|---|---|---|
| **3D toon** | glTF 2.0 exporter (`bpy.ops.export_scene.gltf`, GLB). Materials = flat base colour (or a shared palette atlas). Then `gltf-transform` (MIT): `weld`, `simplify`, `meshopt` or `draco`, `palette`. | 10–150 KB GLB | Engine applies toon ramp + inverted-hull or post-process outline. Keep **named empties** for interaction spots (`seat`, `hand_R`, `door_pivot`). |
| **Flat cartoon (SVG)** | (a) **Freestyle SVG Exporter** (bundled add-on) for outlines + render flat-colour passes per material ID → vectorise with **vtracer** (MIT) or potrace (GPL tool; its outputs are ours). (b) Or orthographic front/side/3-quarter render + vectorise. | 3–20 KB SVG per view | Render **3 views** (front, 3/4, side). The 2D stage mostly needs front and side. Fewer colours = cleaner SVG. |
| **Notebook doodle** | **Grease Pencil Line Art modifier** (contours, creases, material borders) → bake → export GP to SVG (Blender 4.x has SVG export for GP). Add wobble in the engine (perfect-freehand / rough.js). | Stroke-only SVG | Keep only silhouettes and big creases. Doodle reads best with ~30–80 strokes. |
| **Stickman** | Props: same Line Art at a thicker weight with fewer creases. Characters: keep code-drawn (pose from the same bone data). | SVG | Motion data from Mixamo/CMU can be baked to 2D joint angles for stick and flat rigs. |

One asset ID → `toon3d.glb`, `flat/{front,side,q34}.svg`, `doodle/{front,side}.svg`, `stick/{front,side}.svg`,
`thumb.png`, `meta.json`. All are made by one `make_asset.py` call, so the four styles **cannot drift**.

### 2.4 Throughput estimate (scripted pipeline, one M-series laptop)

| Stage | Time | Assets/hour |
|---|---|---|
| Write a new **family generator** (Claude + review) | 2–8 h per family (buildings ≈ 8 h, furniture ≈ 3 h) | — (one-off) |
| Generate + export GLB per variant (low-poly) | 0.5–2 s | 2,000–5,000 |
| Render 3 views + Line Art + vectorise for 2D | 5–15 s | 250–700 |
| gltf-transform + thumbnails + manifest | 1 s | — |
| **Bottleneck: human/Claude curation** (contact sheets of 16, approve/reject) | ~10 s per variant | **~300 reviewed/hour** |
| Hand-crafted hero asset via blender-mcp | 15–45 min | 2–4 |
| Restyling a downloaded CC0 model (decimate, flat colours, outline test, metadata) | 5–15 min, part-scripted | 4–12 |

Realistic: **about 1,000 curated multi-style assets in a 2–3 week sprint** once 10 family generators exist. Most of that
time goes into writing the generators, not into running them.

---

## 3. Procedural at runtime (no stored asset)

These cost nothing to store and give endless variety. Use them for the **background layers and "stuff" categories**,
and keep stored assets for **recognisable hero objects**.

| Thing | 2D (SVG in React/Remotion) | 3D (three.js) | Technique / library (licence) | Priority |
|---|---|---|---|---|
| **Skies** | Gradient stops from time-of-day table; clouds as noisy blob paths | Sky dome with gradient shader; billboard clouds | simplex-noise (MIT) | **P0** |
| **Water** (river, pond, rain puddles) | Layered sine paths + highlight dashes | Plane with vertex wave + toon bands | Shader / noise | **P0** |
| **Ground** (paddy field, mud road, pavement, sand) | Pattern fills, stripes in perspective | Tiled planes + instanced tufts | Poisson-disc scatter (fast-2d-poisson-disk-sampling, MIT) | **P0** |
| **Buildings, background rows** | Parametric facades: floors × bays × window style × roof × palette | Box + window instancing; skyline generator | seeded PRNG | **P0** |
| **Trees** | Trunk path + crown blobs or palm fan; L-system for doodle | `LatheGeometry`/`TubeGeometry` + instanced leaf cards | L-system (simple to write) | **P0** |
| **Furniture (simple)** | Box drawings from dimensions | `BoxGeometry` compositions (already done by "Set Builder") | — | P0 (exists) |
| **Pots, cups, lanterns, kolshi** | Lathe profile mirrored as an SVG path | **`LatheGeometry`** from a 6-point profile | — | **P0** |
| **Fences, grilles, bamboo, railings** | Repeated paths | `InstancedMesh` | — | P1 |
| **Crowds** (background people) | Low-detail silhouettes with random palette/heights | Impostor billboards or low-poly instanced bodies | — | P1 |
| **Terrain / hills / distant mountains** | Layered noise ridgelines (parallax) | Displaced plane | simplex-noise | P1 |
| **Rooms** | Wall/floor/ceiling + window and door cut-outs from a room spec | Same as 3D boxes | — | **P0** (exists) |
| **Doodle wobble / hand-drawn feel** | Stroke jitter | — | **rough.js** (MIT), **perfect-freehand** (MIT) | **P0** for doodle |
| **Layouts** (village plan, market rows, city block) | Grid/road graph + lot filling | Same | Wave Function Collapse (for tile sets), simple grammars | P1 |
| **Palettes** | — | — | **culori** (MIT), chroma.js (BSD) for OKLCH harmony | **P0** |

Rule: everything procedural takes a **seed** stored in the scene JSON, so a reel re-renders identically. The seed is
also what lets the anti-repeat system (section 4.4) avoid using the same look twice.

---

## 4. Variation systems: making a finite kit feel infinite

### 4.1 The variation axes

| Axis | Mechanism | Cost | Perceived freshness | Priority |
|---|---|---|---|---|
| **Palette swap** | Each asset uses 3–6 named colour slots (`body`, `trim`, `accent`, `dark`). Palettes come from curated sets (OKLCH harmonies: analogous, complementary, triadic) plus cultural sets (Pohela Boishakh red-white, monsoon greens, Eid pastels, Victory Day green-red, rickshaw-art neon). | Zero (uniforms / CSS vars). KayKit-style gradient atlas = 1 texture. | **High.** The strongest single lever. | **P0** |
| **Material swap** | wood/steel/plastic/cane/brick/tin/plaster/mud presets per slot (flat colour + optional toon pattern: stripes, wood grain lines, brick lines) | Zero | Medium-high | **P0** |
| **Decals** | Posters (political, film, ads with fake Bangla brand names), graffiti/wall writing, rickshaw-art panels, stains, cracks, moss, number plates, shop signboards with generated Bangla text | Small SVG library (100–300) + text rendered at runtime | **High.** Text makes each place specific. | **P0** |
| **Wear / damage state** | `state: new / used / worn / broken / burnt / wet` via shape key or part swap + decal + darker palette | Per family, not per asset | Medium; important for story beats (after the flood, after the fight) | P1 |
| **Scale and proportion jitter** | ±5–12% non-uniform scale on props; height/weight sliders on people | Zero | Medium (stops "clone" look in crowds) | **P0** |
| **Part swapping (modular)** | Roof × wall × window × door; chair back × legs × seat; costume slots | Combinatorial | **High** | **P0** |
| **Procedural placement (scatter rules)** | Each place type has dressing rules: "market: 3–6 stalls along road, 1–2 rickshaws, crowd 5–15, hanging bulbs if night"; density, clustering, keep-out zones for actors and camera | Zero | **High** (layout never repeats) | **P0** |
| **Lighting / time of day** | dawn, morning, noon, golden hour, dusk, blue hour, night-moon, night-lamp, load-shedding (dark + candle/charger light), storm-grey, foggy winter morning | Zero | **High.** The same street at dusk and at noon reads as two places. | **P0** |
| **Weather and season** | Bangla 6 seasons (*Grishsho, Borsha, Shorot, Hemonto, Sheet, Boshonto*): leaf colour, puddles, kash flowers (Shorot), mustard fields (Sheet), mist, mango blossom, kites (Poush Sankranti) | Small seasonal dressing sets | High, culturally resonant | P1 |
| **Festival dressing** | Eid (lanterns, moon, mehendi), Puja (pandal, dhak), Pohela Boishakh (alpona, masks), Victory/Language Day (flags, Shaheed Minar, flowers), wedding (gate, lights, holud yellow) | ~10 dressing kits | High | P1 |
| **Camera and lens** | Shot size, angle, focal length (wide 18 mm look vs tele 85 mm flattening), Dutch tilt, depth of field (toon: blur the background layer), framing through foreground objects (window grilles, leaves, rickshaw hood) | Zero | **High.** Foreground framing alone makes a reused set look new. | **P0** |
| **Background compositing** | Change the backdrop behind a reused interior window, or parallax layers | Zero | Medium | P1 |
| **Character dressing** | Costume slots × palette × hair × held item × accessory (glasses, watch, bag, umbrella) | Combinatorial | **High** (viewers track people more than places) | **P0** |

### 4.2 How games keep limited kits fresh

| Game / kit approach | Trick | What we copy |
|---|---|---|
| **Kenney / Synty modular kits** | Snap-grid modules (walls, corners, roofs) + one shared texture atlas, so thousands of layouts come from ~50 pieces. Swapping the atlas changes the mood. | Modular building and room modules on a fixed grid (e.g. 1 m), and one palette atlas per style. |
| **The Sims** | **Recolour swatches** per object, a few meshes per category, and **lot dressing by the player**. Clutter objects make each house feel lived-in. | Swatches per asset; a "clutter" layer (cups, papers, shoes, laundry, calendar) scattered by rule. |
| **Animal Crossing** | Seasonal and **real-time** changes (time of day, season, events), plus **customisation patterns** (fabric/wood patterns on furniture), so the same island looks different each visit. | Season/time/festival dressing; pattern slots on furniture and clothes (gamchha check, saree border, nakshi kantha motif). |
| **Stardew / Terraria** | Tile variants with random choice (3–4 versions of each tile) + autotiling + seasonal tilesets | 3–4 variants per frequent prop; per-season tint/texture |
| **No Man's Sky / Spore** | Part-based procedural creatures with constraints so results stay plausible | Creature body-plan + part library (section 2.2) |
| **Hand-drawn TV animation (e.g. Simpsons, Doraemon)** | **Reuse sets deliberately**. Freshness comes from staging, acting, camera and new props in the foreground, not new backgrounds. | Spend novelty budget on camera, acting and hero props; keep backgrounds stable within a channel. Recurring places help brand recall. |

### 4.3 Combinatorics: distinct-looking scenes per N parts

Nominal combinations explode, but **what viewers notice** is much smaller. Viewers register about 3–5 salient features
in a 2-second shot: the place archetype, dominant colour/light, the hero object, the camera framing and the people.
Count only those.

Example: one **tea-stall exterior** family.

| Axis | Options | Notes |
|---|---|---|
| Stall build (modular: roof × front × counter) | 4 × 3 × 3 = 36 → ~12 perceptibly different | parts |
| Palette set | 8 | |
| Time/light | 8 | |
| Weather/season | 5 | |
| Dressing (signage text, posters, hanging items, crowd) | ~20 perceptible | scatter + decals |
| Camera setup (size × angle × foreground framing) | 5 × 4 × 3 = 60 → ~25 perceptible | |

- Nominal: 36 × 8 × 8 × 5 × 20 × 60 ≈ **13.8 M**.
- Perceptible: 12 × 8 × 8 × 5 × 20 × 25 ≈ **1.9 M**.
- Strictly "feels like a new place" (archetype × palette × light × hero dressing): 12 × 8 × 8 × 20 ≈ **15,000**.

**Rule of thumb:** a family with *m* modular slots of *k* options, *p* palettes, *L* lights and *c* camera setups gives
about `k^(m/2) × p × L × c` scenes that feel fresh (halving the part exponent allows for parts that look alike).

With 30 P0 place families at ~10,000 fresh looks each = **300,000 fresh-feeling settings**. A channel that posts 3 reels a day
at about 5 settings each uses about 5,500 a year, so it would not run out for decades **if the picker avoids repeats**
(4.4). Without anti-repeat, random draws repeat a salient feature (same palette + light) within days, which is the
"every reel looks the same" problem today.

### 4.4 Anti-repeat ("freshness") controller

- Every rendered shot stores a **look signature**: `{place_family, module_ids, palette_id, light, season, hero_props[],
  camera_setup, cast_looks[]}`.
- Per channel, keep the last *K* = 30 reels of signatures. When the LLM/director picks, score candidates by
  **distance from recent signatures** (weighted: palette+light 0.3, hero props 0.25, camera 0.2, layout seed 0.15, cast
  0.1). Reject anything below a threshold unless the script asks for continuity (a recurring character or home).
- **Continuity overrides freshness:** a series' recurring home, family and hero keep stable looks (stored as "canon"),
  and only dressing, light and camera vary.

---

## 5. Asset management

### 5.1 Metadata schema (what an LLM needs to pick the right asset)

```json
{
  "id": "veh.rickshaw.cycle.01",
  "name": {"en": "cycle rickshaw", "bn": "রিকশা"},
  "aliases": ["rickshaw", "riksha", "pedicab", "রিক্সা"],
  "kind": "vehicle",            // place | piece | prop | vehicle | character-part | creature | decal | fx | sfx
  "family": "rickshaw",
  "tags": ["transport", "street", "dhaka", "pedal", "passenger"],
  "culture": ["bd", "in-wb"],   // ISO-like region codes; "global" if neutral
  "era": {"from": 1938, "to": null},   // years; lets "1971 story" exclude CNG (from ~2002)
  "setting": ["urban", "town", "village-road"],
  "size_m": [2.4, 1.1, 1.9],    // real-world bounding box: scale sanity + shot sizing
  "footprint": "ground",        // ground | wall | ceiling | table | hand | water | sky
  "interaction_spots": {
    "seat_passenger": {"pos": [..], "pose": "sit"},
    "seat_driver": {"pos": [..], "pose": "pedal"},
    "hood": {"anim": "fold"}
  },
  "states": ["new", "worn", "rain-hood-up", "loaded-sacks", "broken-wheel"],
  "slots": {"palette": ["body", "hood", "trim", "art"], "decals": ["back_panel", "plate"]},
  "moves": ["roll", "pedal", "bump"],
  "sfx": ["sfx.rickshaw.bell", "sfx.rickshaw.chain"],
  "styles": {"toon3d": "glb", "flat": ["front", "side", "q34"], "doodle": ["side"], "stick": ["side"]},
  "views_ok": ["side", "q34", "front"],
  "priority": "P0",
  "source": {"origin": "own-blender", "generator": "vehicles.py", "seed": 1201,
             "licence": "own", "credit": null},
  "bytes": {"glb": 64000, "svg": 21000},
  "embedding": "…",            // text embedding of name+aliases+tags+description
  "description": "Three-wheeled pedal rickshaw with folding hood and painted back panel."
}
```

Key choices:
- **`era` and `culture` are filters, not tags.** The director filters hard (no CNG in a 1971 story), then ranks softly.
- **`interaction_spots`** link assets to the 30 acts and 7 actions: sit, hold, open, hide-behind, lean, climb.
- **`styles`** shows which of the four art styles the asset exists in, so a doodle reel never asks for a missing SVG.
- **`source.licence` + `credit`** feed an automatic credits line for CC-BY items (Poly Pizza, game-icons, Twemoji).

### 5.2 Search

| Layer | How | Cost |
|---|---|---|
| Hard filter | kind, era, culture, style available, footprint | SQL/JSON filter |
| Lexical | Bangla + English names, aliases, transliterations (rickshaw/riksha/রিকশা) | Postgres full-text/trigram (Supabase is already in the stack) |
| Semantic | Text embedding of `name + aliases + tags + description`, stored in **pgvector**. Use a small multilingual model that handles Bangla (e.g. multilingual-e5-small or bge-m3, both open weights), embedded once offline. | Near-zero (offline; queries ≈ ms) |
| Fallback chain | exact → family member → **substitute** (`substitutes: ["veh.van.cycle"]`) → Set Builder primitive design → generic `thing` | — |

The LLM should get a **shortlist of 5–10 candidates with thumbnails described in text**, not the whole catalogue.

### 5.3 Storage budget and delivery

| Asset class | Count target (year 1) | Avg size | Total |
|---|---|---|---|
| 3D GLB (meshopt) | 3,000 | 60 KB | ~180 MB |
| 2D SVG (3 styles × ~2.5 views) | 3,000 × 7.5 | 10 KB | ~225 MB |
| Thumbnails (WebP 256 px) | 3,000 | 12 KB | ~36 MB |
| Animations (GLB clips, shared rig) | 600 | 40 KB | ~24 MB |
| SFX (Opus 96 kbps) | 2,000 | 60 KB | ~120 MB |
| Decals/textures (shared atlases) | 400 | 30 KB | ~12 MB |
| **Total** | | | **≈ 0.6 GB** |

- Fits in a git-LFS or object-storage bucket. **Keep binaries out of plain git.** The owner is short of disk space
  (backups and test videos were deleted).
- The renderer (Remotion) should read from a local cache synced from storage. Use a CDN only for the editor preview.
  A zero-egress object store (Cloudflare R2, or Supabase Storage already in use) keeps cost near zero. **Check current
  pricing** before deciding.
- Load lazily per scene. A typical scene touches 20–60 assets (≈2–4 MB).

### 5.4 Keeping the four styles in sync

1. **One source of truth per asset:** the `.blend` + generator recipe (or a code-drawn component for engine-native
   pieces).
2. `make_asset.py` emits all style outputs + `meta.json` in one run. Re-running after a model change regenerates all
   four.
3. **CI check** (`scripts/check-kit.ts`): every P0 asset has all 4 styles, matching IDs, bounding boxes within 10% across
   styles, named interaction spots present, licence field filled, no CC-BY item without a credit string.
4. **Shared semantic palette:** slots (`body`, `trim`…) map to per-style palettes. Doodle maps to ink + one accent,
   stickman to mono + accent, so a palette swap means the same thing in every style.
5. Character looks: one costume spec → 3D meshes + 2D part SVGs (flat, doodle). Stickman reads only the accessory and
   colour hints.

### 5.5 Coverage metric ("can it make any video?")

| Metric | How to compute | Target |
|---|---|---|
| **Story resolution rate** | A test bank of 500+ story prompts sampled across files 01–07 (genres × eras × cultures × places). An LLM breaks each into required nouns (places, characters/costumes, props, creatures, actions, camera, effects). Each noun is resolved against the catalogue. Score: **exact 1.0 / family-variant 0.8 / substitute 0.5 / Set-Builder primitive 0.3 / missing 0**. | P0 bank ≥ 0.9; all ≥ 0.75 |
| **Frequency-weighted coverage** | Weight nouns by frequency in a corpus of real Bangla FB reels/scripts (our own generated scripts + scraped titles). | Shows what to build next |
| **Matrix coverage** | Grid of era (folk-ancient, Mughal, British, 1947–71, 1971, 1980s–90s, 2000s, now, future) × place family × style. Each cell counts assets. | No empty P0 cell |
| **Style completeness** | % of assets available in all 4 styles | P0: 100% |
| **Freshness** | For N simulated reels on one channel: mean look-signature distance; % of reels sharing palette+light+place with one of the last 10 | < 5% near-duplicates |
| **Visual diversity audit (offline, optional)** | Perceptual hash or an open CLIP-style embedding of rendered frames, used **only to measure** diversity, never to generate | Rising per release |
| **Gap list** | The missing nouns, ranked by weighted frequency → next sprint's build list | — |

Each audit round (the `AUDIT-n.md` files) reruns the bank and reports the score change.

---

## 6. Phased plan

| Phase | Sources / pipelines | What it unlocks | Effort | Coverage gain |
|---|---|---|---|---|
| **0 — Foundations** (week 1) | Metadata schema + `meta.json` for existing pieces; licence/credit fields; look signatures + anti-repeat picker; palette system (culori, curated + cultural palettes); time-of-day light table; Bangla fonts (Noto Bengali, Hind Siliguri, Anek Bangla, Baloo Da 2) | **Freshness at once from existing kit.** Palette × light × camera framing gives the biggest visible change for no new assets. | Low | High perceived |
| **1 — CC0 bulk import** (weeks 1–2) | Kenney (Furniture, Food, Nature, City, Car, Watercraft, Survival, Holiday), Quaternius (animals, base characters + animation library, nature, house interior), KayKit (Restaurant/Furniture Bits), Fluent Emoji (MIT), Humaaans + Open Peeps (CC0), Iconify MIT/Apache sets, Kenney audio + Freesound CC0 + Sonniss | Generic props, animals, food, furniture, UI screens, emotes, SFX: about 60% of generic nouns | Low-medium (a restyle/metadata script per pack) | ~+35 pts generic |
| **2 — Mocap acting library** (weeks 2–3) | Mixamo (render-server only) + CMU retargeted to one humanoid rig; baked 2D pose keys for flat/stick | 30 acts → 200+ acts; natural motion in 3D, better poses in 2D | Medium | Acting variety |
| **3 — Blender kit factory, Bengal P0** (weeks 3–6) | Headless generators: buildings (tin-shed, mud, apartment, mosque, mandir, shop row), plants (banana, coconut, bamboo, paddy), vehicles (rickshaw, CNG, bus, nouka, launch), household (chula, kolshi, khaat, plastic chair), costume slots (saree, lungi, panjabi, hijab, tupi, gamchha), decals (rickshaw art, signboards, posters). Multi-style export. | The **missing South Asian core**: what makes reels feel Bangladeshi | High (generator writing) | ~+30 pts on Bangla bank |
| **4 — Runtime procedural layers** (parallel to 3) | Parametric skies, water, ground, background building rows, trees, lathe props, crowds; rough.js/perfect-freehand for doodle | Endless backdrops for nothing; stops background repetition | Medium | Freshness |
| **5 — Seasons, festivals, eras** (weeks 6–8) | Dressing kits: 6 seasons, ~10 festivals; era packs (1971 war, British Raj, Mughal, folk-tale, future Dhaka); folklore creature parts | Story range: historical, religious, folk, holiday | Medium | ~+15 pts era/culture cells |
| **6 — Gap filling** (ongoing) | Poly Pizza CC0/CC-BY one-offs (credited), Sketchfab CC0 decimated, blender-mcp hero assets, own SFX recordings in Bangladesh | Long tail by gap list | Low per item | Long tail |
| **Optional** | Synty (paid), Sonniss full archive | Bigger generic sets | $ | Small |

**Order of value:** Phase 0 (variation on the existing kit) gives the fastest visible "fresh" result. Phase 3 (own Bengal
generators) gives the biggest gain in *relevance*, because no free library covers it. Phase 1 is cheap breadth.

---

## Key findings

1. **CC0 3D (Kenney, Quaternius, KayKit) matches our toon style closely** and gives ~6,000+ generic models for free.
   Kenney nature GLBs are already in the repo.
2. **Bengal-specific content is almost absent from every free library.** Rickshaws, tin-shed houses, saree/lungi, chula,
   nouka and folklore beings must come from our own Blender generators. This is the main build effort.
3. **Licence traps:** MB-Lab (AGPL output; renders are OK, never ship GLBs), Mixamo/Sonniss/Synty (no raw-file
   redistribution, so keep them on the render server), OpenMoji (share-alike), game-icons/Twemoji/most of Poly Pizza
   (CC-BY → credits), BBC SFX (non-commercial → unusable), AMASS (non-commercial; use original CMU instead).
4. **One model → four styles** through Blender (glTF for toon, Freestyle/vectorised flat SVG, Grease Pencil Line Art
   for doodle/stick) keeps styles in sync from a single source.
5. **Headless `blender -b -P`** is the batch path; blender-mcp is only for hand-crafted hero assets. A scripted pipeline
   makes thousands of variants an hour. Curation (~300/h) and writing generators are the real limits.
6. **Freshness comes mostly from variation, not asset count:** palette × light × camera framing × scatter dressing ×
   decals, chosen by an anti-repeat controller using look signatures. That turns ~30 place families into ~300k
   fresh-feeling settings.
7. **Measure coverage** with a 500-story resolution bank (exact/variant/substitute/missing), weighted by real reel
   frequency, plus an era × place × style matrix. Total year-1 storage is about 0.6 GB.
