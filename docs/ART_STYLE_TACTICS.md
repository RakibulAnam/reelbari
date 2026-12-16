# Art-style tactics from claude-animated-shorts

Source: github.com/mromidev/claude-animated-shorts (MIT). The local clone is `video-production/vendor/cas` and is level with the GitHub `HEAD` as of 2026-12-08. These are its measured rules and how we apply them across our art styles.

The repo studied 20 reference shorts privately and measured them. It contains no reference footage, characters or shots that we reuse. We take its numbers and its working method only.

## 1. What the repo is

| Part | What it gives us |
|---|---|
| `SKILL.md` | The pipeline: facts → script formula → voice and word timings → shot plan → world → characters → post → sound → stills QA → render. It also lists the final look values reached after 4 verifier rounds. |
| `references/STYLE_BIBLE.md` | Format, script formula, picture and camera summary. Its "ease-out burst" camera claim was later proved wrong by `motion.md`. |
| `references/reports/*.md` | Measured numbers in seven areas: motion, depth, grade, lighting, outlines, textures and characters. Each report compares the reference with a first attempt and gives an implementation recipe. |
| `templates/bridge/` | The R3F code: ink pass, lens blur, grade, two-tone shading, painted textures, bean-head characters and card shading. We ported it into `src/remotion/toonworld/`. |
| `templates/scripts/short_qa.py` | Automated QA: black, white, frozen and pop frames, plus loudness. |

**The method matters as much as the numbers.**
1. Measure the reference before touching code, and write down numbers, not adjectives.
2. Give each area one owner: camera, world, materials, characters, post.
3. Merge, then have a fresh reviewer score each area out of 10 against side-by-side sheets and list numbered fixes.
4. Repeat. The bridge short went from 5/3/4/5/4/7/4/6 to 7/5-6/5-6/6/5-6/7/6-7/6-7 over four rounds.

## 2. Rules every art style gets (the "house look")

### Script
- **Hook:** a paradox stated as fact in sentence 1, 10-16 words, with no setup.
- **Order:** setting in 1-2 lines, then 3-6 escalation beats, one "wait…?" mystery beat, the pivot ("You see,") into the real mechanism through an everyday analogy, and an ironic payoff.
- **The video ends on the last word.**

This is already in our director (`src/lib/director/styles.ts`).

### Motion (all styles, from `motion.md`)
- **The camera is almost never still.** 65 % of frames move. Holds push in at 0.15-0.35 % per frame, and at 0.6 % per frame for about 35 frames on punch words.
- **Moves are symmetric glides,** about 10 frames in and 10 out (about 23 frames in all), peaking near 14-16 px per frame at 720p. Big jumps are hard cuts. A fast, unblurred move reads cheap.
- **Rolls** are 4-8°, glided over at least 18 frames.
- **Impacts** are 6-7 frame kicks that flip sign every frame and decay. The push-in stops at the hit.
- **No idle loops.** Still characters are pixel-identical between frames. Characters only move on acting beats, which land 0-3 frames before the word. Anticipation is a 2-3 frame crouch, or a held wind-up and then a one-frame strike.
- **Blinks** come every 0.5-2.3 s and last 4 frames (half, shut, shut, half). There is also a blink on every change of expression.
- **Walks:**
  - 9-12 frames per step (2.5-3.3 steps per second);
  - body bob 3-7 % of height, lowest at contact;
  - lean 1° → 7° in phase with the bob;
  - the planted foot never slides.
- **Whips** are rare (0.45 per minute), always heavily motion-blurred, at most one per reel.

### Look (every style, from the grade, lighting, depth and textures reports)
- **Tone:** median luma about 0.57 by day, p99 ≥ 0.94. There is no pure black: dark materials are coloured (navy, plum) at L* 16-22, and only line cores go darker.
- **Colour:** lit chroma p50 ≥ 32 and p90 ≥ 55. Grade saturation 0.98 / 1.27 / 1.46 for shadows, mid-tones and highlights.
- **Lifted black point:** warm by day (35,19,20), violet at night (9,10,38). Warm white point (253,247,240).
- **Light vignette:** about 0.86 corner-to-centre by day, about 0.46 at night.
- **Shadows** keep their hue and gain a little saturation. By day the shadow-to-lit ratio is about 0.5. Sunset and night shadows turn violet-blue.
- **Faces stay the brightest, crispest thing on screen,** and so do white surfaces: no bloom on them. Glow only on light sources.
- **Lens blur** on about 1/3 of shots, never changing within a shot. Close-ups get about 12 px, establishing shots none. A blurred foreground object frames about 38 % of medium and close shots.
- **Fills are flat,** with no photo noise and grain off. Texture lines are thinner and lower in contrast than outlines, so they never fight a silhouette.
- **Framing:** head top at 0.28 of the frame height in close-ups, 0.35 in medium, 0.38 in full and 0.50 in wides. The camera is at eye level in about 82 % of shots.

## 3. Per art style

| Art style (was) | What we apply |
|---|---|
| **3D Toon World** (3D Toon Story) | Fully ported. Phase 1 engine plus the motion fixes above (glides between related shots, push creep, eased rolls, kicks, 4-frame blinks, 2-frame action lead, 2.5 steps per second, no idle sway). Left for phase 2: blurred foreground framing objects, motion-blurred whips, and the measured grade values in place of the tuned ones. |
| **Flat Cartoon** (Cartoon Explainer) | Same camera grammar on the 2D stage: glides, push creep, kicks and rolls. Characters at 3.5 head heights with bean torsos, a plum outline at 5 % of head width, thicker on the bottom and shadow side, and a soft head crescent. Blinks, action lead and planted walks as in the Toon World. Backdrop parallax layers, with far layers pulled 40 % toward the horizon colour and blurred only on close and medium beats. Speech bubbles stay sharp. Faces keep their contrast through outline and crescent rather than brightness, so darker skin tones still read. |
| **Notebook Doodle** (Sketchbook) | Ink in a dark plum, never pure black. The main line at about 0.2 % of the frame height with the same thick-thin weighting. Ruled lines are paper tints at no more than 0.9× the ink width and half its contrast. Paper flat and warm white, no grain. Sparse accent colours. Page flips with a short whole-frame blur pulse. A camera that pans and pushes over the page instead of a static page. |
| **Spotlight Mannequin** (Two Paths) | Night tone targets: median luma 0.24-0.45, violet black point and a strong vignette. Light pools warmer than the darks. Lamp glow with a halo sprite at 2.2× the source size. White mannequins tinted by the lamp, with a lavender shade crescent and a torso gradient, and no bloom on them. A contact blob in each pool. The same light in both lanes so the comparison stays fair. The camera can glide down the stage between lanes instead of staying locked. |
| **Clay Pop 3D** (Pop Infographic) | Two-tone shading in place of plain Lambert (lit [1.54, 1.47, 1.35], shade [0.80, 0.71, 0.83], terminator smoothstep 0-0.2). Matte clay. Contact blobs under bars, not hard shadows. Big white numbers stay crisp, and only emissive accents bloom. Backdrop blur on close and medium shots. Optional thin world ink. Subjects must reach lit chroma p90 ≥ 55 even on pastel backgrounds. The same camera grammar. |
| **Chat on a phone** (Chat Story) | No longer a style: a shot type any style can use, drawn in that style's look, with the same push creep and kicks on reveals. |

## 4. Automated QA we can add to every render

From `short_qa.py` and the reports. These run after rendering, on frames downscaled to 180×320, with the caption band (60-74 % of the height) masked out.

| Check | Fails when |
|---|---|
| Black frame | mean luma < 0.04 |
| White frame (unplanned) | mean luma > 0.93 |
| Frozen | mean frame difference < 0.02 for ≥ 12 frames (every hold needs a push-in) |
| Pop | frame difference > 3× the local median + 1, outside planned cuts |
| Luma per shot | mean outside 0.43-0.54 (day), or p98 < 0.90 |
| Colour | lit chroma p90 < 55, or saturation outside 0.38-0.65 |
| Vignette | corner/centre outside 0.72-0.86 (day) |
| Loudness | not −14 LUFS integrated, or silence > 0.3 s at −45 dB |

The frozen and pop checks alone would have caught the old fade-through-background dip and any static hold.

## 5. Phase 2 order (recommended)

1. Rename the templates to art styles in code and the UI, with three or four contrasting showcase reels per style.
2. A shared motion layer for the 2D styles: one camera rig (glide, push creep, roll, kick) and one acting-beat timeline (blinks, lead, planted walks) used by Flat Cartoon, Notebook Doodle and Spotlight Mannequin.
3. A grade pass shared by every style (curve, tinted black and white points, vignette), with per-style presets.
4. The QA checks above, run on every render, with failures fed back to the director.
5. Per-style look work in the order Flat Cartoon → Clay Pop 3D → Spotlight Mannequin → Notebook Doodle.

## 6. Status after phase 2 (2026-12-08)

| Area | Where | Done |
|---|---|---|
| Art styles in code | `src/remotion/schema.ts` (`LAUNCH_TEMPLATES`, `TEMPLATE_ALIASES`, `canonicalTemplate`) | `toonWorld`, `flatCartoon`, `notebookDoodle`, `spotlightStage` and `clayPop`. Old ids map to the new ones, so stored projects keep opening. |
| Story shape separate from style | `src/lib/director/styles.ts` (`FORMATS`) | The AI picks story, explainer, dialogue, facts or lesson from the brief. The style only decides staging. |
| Shared 2D camera | `src/remotion/motion/camera2d.ts` | Framings planned from the words or written by the AI; glides between related framings, push creep, kicks, eased rolls, and zoom limits per subject. Used by Flat Cartoon, Notebook Doodle, Spotlight Stage, and by Clay Pop mapped into 3D. |
| Shared blinks and acting lead | `camera2d.ts` (`blinkAt`), `toonworld/plan.ts` | Blinks every 0.5-2.3 s with a 4-frame shape; actions land 2 frames early. |
| Shared grade | `src/remotion/motion/grade2d.tsx` | Saturation and contrast, tinted black point, and a vignette per style (day, night, paper). |
| Script-driven looks | | **Flat Cartoon:** puppets built from character designs, backdrop chosen from the place and tinted by its palette. **Spotlight Stage:** any script on one stage, using the director's blocking and acting, with a lamp colour from the palette. **Clay Pop:** colours from the palette and theme, plus clay props. **Notebook Doodle:** paper and rules tinted from the theme. |
| Chat as a shot type | `src/remotion/components/PhoneInsert.tsx` | Any scene with `chat` messages shows a phone held lower right, drawn to suit the style. |
| Loudness | `src/lib/render/remotion.ts` (`normalizeLoudness`) | Every render is mastered to -14 LUFS with Remotion's own ffmpeg. |
| QA | `scripts/qa-video.ts` | Checks black, white, frozen and pop frames, brightness, saturation, moving frames and loudness. |
| Showcase variety | `src/remotion/showcase.ts`, `scripts/render-showcase.ts` | Three reels per style. The picker cycles them. |

Still open:
- Per-style polish against the measured numbers: two-tone clay shading, a foreground blur layer and the full grade curve.
- Running QA automatically after production renders, and feeding its findings back to the director.

## Street Debate (added from a reference short)

Measured from the reference: a night street, two debaters in the foreground (the one who asks on the left, the one who explains on the right) with a fogged crowd behind; a rounded panel (906 x 565 at 1080 wide, top ~214) acts out the analogy; a white speech bubble between them points at the speaker and shows the line a phrase at a time (max ~26 Bangla characters): said words dark, unsaid grey, key words in the speaker's colour (red asks, green explains) with a colour bar at the end. One continuous take: the camera leans toward the speaker, creeps and drifts every frame, glides 22 frames between lines, and every third line is a closer shot.

Code: `src/remotion/templates/StreetDebate.tsx`, `src/remotion/debate/` (figure kit shared by debaters, crowd and panel people; street; panel places, props, actions and cards). A line with no cast shows its headline big in the panel. Characters can wear an `outer` jacket or vest. Edge gives the asker the other voice of their gender.
