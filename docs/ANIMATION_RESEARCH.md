# Animation research: Bouncy Toon, tools, assets and next styles (Dec 2026)

## Bouncy Toon: what the reference style is made of

Measured from the reference grid of cartoon-skit Shorts:

- **Line:** one bold near-black ink line (~6 px at 1080 wide) around every character part. Backgrounds use a thinner, browner line, so the people pop.
- **Heads:** big, soft-square ("marshmallow") heads, about as tall as the torso and legs together. Often off-white skin with one grey cel-shadow crescent; peach and brown skins also appear.
- **Eyes:** two huge touching ovals with glossy black pupils and a white highlight. Thick black brows carry most of the emotion. Panic means tiny pupils; pain or laughter means `> <` squints.
- **Mouths:** big and elastic: dark inside, a row of top teeth, pink tongue. Gritted "grimace" teeth with a zigzag for fear or anger.
- **Body:** a small tee or shirt, shorts, thin black noodle limbs (rubber hose), white four-finger gloves with cuffs, chunky sneakers with white toe caps and white socks.
- **Sets:** painted cartoon places (park, lake, workshop, cinema) with soft gradients and two-tone shading. They are slightly soft-focus behind the crisp characters.

**Code:** the style lives in `src/remotion/bouncy/`:
- `ink.tsx`: two-pass outlines that merge into one silhouette; superellipse heads; spiky tufts; rubber-hose bezier limbs.
- `face.tsx`: expression numbers that blend, plus lip flaps.
- `character.tsx`: the rig, poses, gloves, clothes and hair.
- `sets.tsx`: seven painted sets, with time of day, a light wash, a vignette and paper grain.
- `props.tsx`: the outlined prop kit.

The template is `src/remotion/templates/BouncyToon.tsx`. Practice sheets are in the dev-only composition `BouncyLab` (`npx tsx scripts/render-lab.ts BouncyLab <outDir> 0 10 20 21 …`).

Characters are original. We never copy a reference channel's characters (its spiky-haired kid and afro friend), names or colour pairings, only the drawing language.

## Tools and libraries worth adopting (checked 2026-12-09)

- **Rhubarb Lip Sync** (MIT, github.com/DanielSWolf/rhubarb-lip-sync): turns audio into 9 mouth shapes (A–F, G, H, X). Best next step for lip sync: run it on each voice file at record time and map its shapes to our mouth kinds. Today the mouths flap per estimated syllable. `lip-sync-engine` on npm is a WASM port of it.
- **@remotion/paths, @remotion/noise** (MIT): path measuring and wiggle, deterministic per frame.
- **perfect-freehand** (MIT): tapered, variable-width strokes, for a hand-inked look on limbs and outlines.
- **SVG line boil:** `feTurbulence` into `feDisplacementMap`, reseeded every 2–3 frames from `useCurrentFrame()`. Use it sparingly, because filters are slow in headless Chrome.
- **@remotion/rive / @remotion/lottie:** for effects and loops authored elsewhere. The `text-to-lottie` skill is already installed.
- **Reference code to study, not vendor:**
  - mromidev/claude-animated-shorts (MIT): our 3D pipeline already borrows its tactics.
  - facesjs (Apache-2.0): parametric faces.
  - Comicgen (MIT): layered characters with emotion and pose.
  - remotion-dev/skills: Remotion best practices.
- **Avoid:**
  - Spine needs a paid editor licence.
  - DragonBones is abandoned.
  - OpenMontage is AGPL.
  - Blush has restrictive terms for automated use.

## Asset licences

- **Safe (CC0 / MIT / ISC):** Kenney (art and audio), Open Peeps, Humaaans, Tabler / Lucide / Phosphor icons, freesound with the CC0 filter.
- **Credit required:** game-icons.net (CC BY 3.0), Twemoji (CC BY 4.0), Incompetech music (CC BY 4.0).
- **Per-asset:** OpenGameArt and DiceBear styles. Check each one.
- **Sonniss GDC bundles** are royalty-free but ban AI/ML training.
- **Remotion itself** needs a company licence above 3 employees.

## Other styles that perform and can be rendered with code

From vendor guides and channel trackers. Treat view claims as rough.

| Style | Code feasibility | Main technique |
|---|---|---|
| Fake chat / texting story | High | Phone UI, bubble springs, typing dots (we have Chat Story and the phone insert) |
| Would-you-rather / quiz countdown | High | Split screen, SVG ring timer, % reveal |
| Physics sim ("will the ball escape?") | High | Precomputed deterministic 2D physics on canvas, a note per bounce |
| Stick-figure skits | High | 10-bone SVG rig, pose library, smears (the Bouncy Toon rig can drive it) |
| Kinetic typography quotes | High | Per-word timing from TTS, masks, springs |
| Whiteboard hand-draw | High | `stroke-dashoffset` draw-on plus a hand following the pen (close to Notebook Doodle) |
| Countryballs / map history | High–medium | Flag-filled circles with eyes, d3-geo maps |
| Stoic / dark-statue quotes | Medium–high | Low-poly 3D or silhouettes, candle flicker, rain |
| Faceless moral / Islamic storybook | Medium | 2.5D parallax painted layers, lantern light (Street Debate and toon world pieces) |
| Story over procedural gameplay | Medium | A procedural voxel runner under a narration card |

Suggested next styles for this product: **quiz countdown** and **physics sim**. Both are cheap, language-light and comment-heavy. After that, a **storybook parallax** style for moral and Islamic tales.

## Bouncy Toon v2: what makes it differ from Flat Cartoon

The first version used the same flat fills, even lines and simple sets as Flat Cartoon. Version 2 adds what the reference has:

- **Painted, cluttered sets** (`bouncy/painted.tsx`):
  - Every surface is a gradient.
  - Boxes, jars, books, tools, plants and posters fill the space.
  - Light sources glow, with light cones, and props cast shadows.
  - Background colours are muted toward a warm grey.
  - A displacement filter wobbles the vector edges.
  - Places: a garage workshop (an office, or any place whose detail mentions a garage or tools), park, lake ghat, home and street.
- **Depth layers:** back, middle and front layers move at different speeds (parallax), with more blur and less saturation further back. The front layer has grass and reeds over the characters' feet.
- **Character shading:**
  - Gradient skin, clothes, hair, gloves and shoes.
  - A cel crescent on the head, and a shadow from the hair on the forehead.
  - Ambient occlusion under the chin, and fold lines in the clothes.
  - Glossy streaks in the hair.
- **Line weight:** the ink is heavier on the shadow side (an offset second ink pass).
- **Three-quarter faces:** features slide further, and the far eye is smaller.

## Competitor: Cartoon Studio Pro (cartoonstudio.pro), checked 2026-12-09

**Price:** ৳349, paid once by bKash, Nagad or Rocket Send Money. You get an activation code over WhatsApp after a manual payment check. One code covers 3 devices (web, Windows/Mac and Android APK). There is no subscription. The site states no limit on videos, and everything renders on your own device, so the number of videos is effectively unlimited.

**Product:**
- An app, not a cloud service. It writes a prompt for you to paste into ChatGPT, Claude or Gemini, then you bring the script back into the app. You record your own voice with a teleprompter, or use the app's voice.
- 52 ready characters, mostly rural Bangla folk (farmer, fisherman, grandmother, doctor, shopkeeper), plus a character designer.
- Village sets (mud house, tin house, courtyard, paddy field, river, rain, moonlight).
- Regional dialect scripts (Chattogram, Noakhali, Barishal, Sylhet and others).
- An editor, a thumbnail maker, and YouTube/Facebook title and tag writing.
- "Looks" (2D, flat, storybook, hand-drawn, 2.5D, semi-3D, 3D) are shown as coming in v5.
- Upsells: story e-books at ৳90–150.

**How we differ:**
- We are a hosted service:
  - A script is written for you in the app; there's no copy-paste through ChatGPT.
  - Voices are AI-cast and acted per character (Gemini).
  - Rendering runs on a server, so it works on low-end phones.
- We offer distinct art styles beyond one village look (3D toon world, Bouncy Toon, Street Debate, Spotlight Stage, Notebook Doodle, Clay Pop, Flat Cartoon). Characters, places and colours are designed per script, not picked from a fixed cast.
- Camera direction, acting and showcase variety are automatic.

**What they have that we don't yet:**
- A one-time low price.
- Your own recorded voice.
- Offline, on-device privacy.
- Regional dialects.
- Thumbnail and SEO output.
- An editor for every shot.
- Long-form (horizontal) video.

## Block styles: Voxel Craft and Block Avatars (2026-12-09)

Genre references: the sandbox-game story Shorts (pixel-cube worlds, square-headed people) and the avatar-game story Shorts (smooth plastic block avatars with decal faces and name tags). We copy the drawing language only: no game logos, default skins, characters, textures or names.

- Engine: `src/remotion/blocks/` (three.js via @remotion/three). Staging and camera come from the Toon World planner (`toonworld/plan.ts`), so entrances, walks, gestures, hops, falls and shot cutting work as in Toon World.
- `pixels.ts`: every texture drawn in code. 16x16 block faces (grass, dirt, stone, cobble, planks, log, leaves, sand, water, glass, brick, wool…) sampled with nearest filtering; 8x8 voxel faces per mood with blink and 3 mouth shapes; smooth decal faces for avatars.
- `people.ts`: one rig (hips, legs, torso, arms, head pivots), two builds. Voxel: 0.5 m head, pixel clothes by outfit. Avatar: R6-like plastic body, rounded head, accessory hair (cap, bun, hijab, turban…). Stiff-limb poses: walk/run swing, wave, point, cheer, shrug, facepalm, think, phone, type, throw, sit, fall; mood posture (sad head down, scared shake, laugh bounce).
- `world.ts`: each place written once as parts on a 1 m grid. The voxel look splits parts into instanced cubes; the avatar look draws one smooth piece per part, plus a neon obstacle course and soft clouds in the sky. Places: village/field (paddy rows, house, haystack), park (fence, flowers, pond), ghat (water, dock, boat), street/market (houses, lanterns, stalls with wool awnings), home, classroom, office, shop, stage.
- Free assets checked (not used, everything is code): Kenney Blocky Characters (CC0, 3D rigged), Kenney Voxel Pack (CC0, 2D sprites), skinview3d (MIT, three.js skin viewer) and vox.js (MagicaVoxel loader) if we ever want imported models.
- Not yet: elbows/knees bends, block-breaking particles, an emote set, pixel-art props for every library prop.

## Stickman (2026-12-09)

What the stickman Shorts do: faceless narration (stories, life lessons, what-ifs, explainers) carried by round-headed stick figures; two looks dominate: ink figures on a plain warm background, and white figures in flat-colour scenes. Expression comes from the line of action and limb bends, not from detail.

Ours (`src/remotion/stickman/`): ink figures with a coloured torso stroke as each person's identity, two-bone IK so elbows and knees bend toward hand and foot targets (point, shrug, hands on hips, facepalm, phone, type, run, sit, fall), minimal faces for all 12 moods, hair and headwear silhouettes, line boil (displacement redrawn every 3 frames), line-art sets for all 12 places with loose watercolour washes on paper, all 34 objects as line drawings, hand-drawn bubbles.

It is the first style built as a **kit on the shared 2D stage** (`src/remotion/stage2d/`): the stage reads the script and stages it (positions, entrances, walks, gestures, mouth on syllables, camera with an insert on the object a scene is about, cards); the kit only draws. New 2D styles are new kits.

## Sketchbook stories (2026-12-09)

Notebook Doodle is now a medium, not a format. `src/remotion/sketchbook/`: people as ballpoint doodles (tube limbs on the Stickman skeleton, double-pass sketch lines, off-register highlighter colour, hatch shading, nose and ears, red-pen cheeks and mouth), the shared line-art places drawn in the reel's pen on the lined page and swept in at the start of a page, objects in the same pen, handwritten bubbles and red-pen numbers with highlighter. `templates/Sketchbook.tsx` routes a scene with `cast` to the kit (with the written-in headline and the page flip) and a scene without cast to the self-drawing doodle page. Shared-stage fixes made for it: wall objects hang on the wall, the camera inserts on the object a scene is about, cards stay below the headline band, a fall slides into frame and the camera widens to hold the whole body.

## Flat Cartoon on the shared stage (2026-12-09)

`src/remotion/flat/kit.tsx`: the existing puppet rig (cartoon/rig.ts) placed on the shared stage and posed every frame by `cartoon/pose.ts` (visemes, brows, blink, pupils, upper arm and forearm, a walk swing for the legs, laugh and pain faces, facepalm, phone and grip poses, forward kinematics for the hand so props sit in it). Characters come from the script (`registerDesigns`); the old 12-person cast still works. `cartoon/places.ts` adds painted backdrops for market, street, ghat, field, park, home, classroom, tea stall and stage (village, rooftop and office reuse the originals); time of day is a grade over the backdrop. The speech bubble and the headline banner are the kit's `Chrome`; `frameY` keeps faces below the bubble and `cardTop` keeps cards out of it. The previous renderer is kept unused as `templates/CartoonExplainerV1.tsx`.
