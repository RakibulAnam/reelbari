# System audit and script-system redesign (2026-12-09)

> History: this describes the app of early December 2026. How it works now is in `HOW_A_REEL_IS_MADE.md`.

## 1. The principle: the script decides *what*, the art style decides *how*

A reel is written as a scene description from closed lists, and every art style knows how to draw every item on
those lists. So:

- **The script chooses** the place (12 kinds), time of day, who is there (designed characters), their mood (12),
  pose (11), actions (21), the objects in the scene (34 kinds, held or placed), cards (4 kinds, 12 icons) and colours.
- **The art style chooses** what a "classroom", a "market", a "bench" or "scared" looks like in its own drawing
  language. The painted classroom is Bouncy Toon's *answer* to a script that says `place: classroom`; Voxel Craft
  answers the same script with blocks, Toon World in lit 3D.
- **The system is the gatekeeper.** Whatever a model writes is parsed leniently, repaired against the style's
  contract, directed and reviewed before anything is voiced or rendered. A small model and a big model leave this
  pipeline in the same shape; the big model's advantage is only in story quality (the words), not in validity.

### The pipeline

```
user brief
  → prompt: house rules + the style's guide + a worked example + ONLY the fields this style reads (JSON schema, enums)
  → model
  → parse   (src/remotion/schema.ts)   lenient: synonyms → vocabulary, lists cut, numbers clamped, colours read,
                                        missing headline/title filled — one bad field never sinks a script
  → repair  (src/lib/director/repair.ts) style contract: ids, speaker on screen, places, held props, cards, long lines
                                        split, look-alike characters recoloured; reports what only a writer can fix
  → if the writer must fix something → one targeted retry with exactly those problems; keep the better attempt
  → direct  (src/lib/director/direct.ts) numbers spoken as words, pacing, emphasis, a new face per line
  → review  (same file)                  issues shown to the user before approval
```

### Files

| File | What it is |
| --- | --- |
| `src/remotion/vocab.ts` | The shared vocabulary: places, times, moods, poses, actions, hair, clothes, extras, objects, icons, plus English and Bangla synonyms (`school`, `বাজার`, `surprised`, `t-shirt`, `চায়ের দোকানে`…) and colour reading (`red`, `#fff`, `fff`). |
| `src/lib/director/contract.ts` | Per style: does it have designed characters, how many, scene range, which fields it reads, is every line spoken by someone on screen, default place, longest line. |
| `src/lib/director/repair.ts` | The repair pass and the list of problems a writer must fix. |
| `src/lib/llm.ts` | `schemaFor(style)` (small per-style schema), `exampleFor(style)` (worked example), retry on open problems, temperature 0.7. |
| `scripts/check-contract.ts` | Fails if any style lacks a drawing for any object or place, and runs six deliberately messy scripts through the pipeline. |
| `scripts/eval-writer.ts` | Same topics × every style through the real writer; prints scenes, seconds, open problems, review notes. Run it with different `LLM_MODEL`s to compare models. |

### What changed for weaker models

| Before | Now |
| --- | --- |
| One schema with every field of every template (charts, maps, duels…) | Only the fields the chosen style reads; closed lists are enums |
| No example | The style's own sample as a worked example (shape, not story) |
| Unknown words silently became defaults (`school` → street, `surprised` → neutral, `laugh` → neutral) | Synonyms resolve to the intended value; `laugh` and `pain` are real moods |
| Object kinds free text; each style guessed | 34 object kinds; every style draws all 34 (checked) |
| Too-long text, too many scenes, a speaker id over 12 chars, `"red"`, `"#fff"` or a missing headline failed the whole script | Trimmed, clamped, read or filled |
| Retry only when JSON failed to parse | Also retry on story problems only a writer can fix (wrong language, empty line, too few scenes) |
| Speaker not on screen, ids by name, characters never designed, no place | Fixed in code |
| No style guide for Bouncy Toon (scene count, hook, staging) | Guides for Bouncy Toon, Voxel Craft, Block Avatars |
| No theme → dark neon default even for bright styles | The style's own palette |

### Art styles as kits (added with Stickman)

A 2D art style is a **kit** (`src/remotion/stage2d/kit.ts`): how it draws a person in a state, a place, an object, a card and an effect. The shared stage (`stage.ts`, `Stage2D.tsx`) turns any script into staging and camera; the kit draws it. Stickman and Sketchbook (Notebook Doodle) are built this way: a Sketchbook scene with people is acted out by its kit (ballpoint doodles on the notebook page), a scene without people stays an explainer page, and a reel can mix both. Flat Cartoon is a kit too: its 90s-TV puppet rig drawn from each script's designed characters (built-in cast ids still play for older projects), painted backdrops for all 12 places, the speaker's line in a speech bubble through the kit's `Chrome`. Bouncy Toon is a kit too (rubber-hose rig, painted sets) with the loudest Direction: springy overshoot, squash and stretch, hard cuts every ~1.5 s between close-ups and reaction shots, impact shakes and rolls, a smash cut between scenes. The previous renderer is kept unused as `templates/BouncyToonV1.tsx`. All four 2D character styles are now on the shared stage; moving them onto kits is what makes "any story in any style" true for them.

### Not done yet in this area

- **No live model run.** There is no `LLM_API_KEY` in this project's `.env`, so `eval-writer` ran the offline
  writer only. Add a key and run it with a small model (e.g. `gemini-2.5-flash-lite`) and a big one to compare.
- `place.detail` (free text, e.g. a sign) is still only used by Toon World.
- Flat Cartoon still uses its fixed built-in cast, not designed characters.

## 2. Findings across the app

Status: **fixed** in this pass, **open** (needs your decision or a bigger change). "Verified" = checked in the
code by me; the rest come from the review agent and were not individually re-checked.

### Critical
| # | Finding | Status |
| --- | --- | --- |
| C1 | Payments defaulted to mock unless `PAYMENT_MODE=live` *and* the key were set → free credits in production (`src/lib/env.ts`). Verified. | **fixed**: production is live unless `PAYMENT_MODE=mock`; a missing key now fails checkout loudly |
| C2 | Gemini voices are WAV, the `audio` bucket only allowed MP3 → every Gemini voiceover fails to upload. Verified. | **fixed** in `supabase/schema.sql` (re-run it) |
| C3 | Signed-in users can write `projects.timeline` directly with the public key; `audioUrl` accepts any URL and the renderer fetches it. Verified (grants). | **open**: the save route now repairs every edit and takes audio only from the stored script (`checkEdit`), but the table grant still lets a user write `timeline` around it. Remove the update grant so writes go through the server, or allow only your storage origin in `audioUrl` before render |

### High
| # | Finding | Status |
| --- | --- | --- |
| H1 | Storage `select` policy lets anyone list every user's files. Verified. | **open**: drop the policy (public buckets still serve URLs) |
| H2 | Render: no check that the script is approved or voiced; no protection against double clicks charging twice. Verified (no stage check). | **open** |
| H3 | Render queue lives in memory; a restart leaves renders stuck with the credit spent; the status page polls forever. | **open**: a sweeper that fails + refunds stale renders, a polling cap |
| H4 | Removing Clay Pop would have broken the landing page (hard-coded lists, `byId(...)!`). Verified. | **fixed**: lists are filtered by `LAUNCH_TEMPLATES` |
| H5 | Demo mode turns on silently when Supabase env vars are missing; demo cookie is unsigned. | **open**: require `DEMO_MODE=1` and refuse in production (left as is so your demo keeps working) |

### Medium
| # | Finding | Status |
| --- | --- | --- |
| M1 | `/api/generate` accepted any template id (legacy ones too) and any voice id. Verified. | **fixed**: launch styles only, known voices only (real and demo routes) |
| M2 | The demo always used the offline writer, even with an AI key, so the demo never exercised the real writer. Verified. | **fixed**: the demo uses the same writer (offline only when no key) |
| M3 | Script can be PATCHed after approval; rewrite counter can be set by a direct INSERT; no rate limits on generate/TTS. | **open** |
| M4 | TTS runs scenes one by one with long Edge retries against a 120 s limit; nothing saved until all are done. | **open** |
| M5 | Payment success page says "success" for any `payment_id` outside the demo. | **open** |
| M6 | Several `res.json()` calls before checking the status (mock pay, new reel, reel page) can leave spinners stuck. | **open** |
| M7 | Offline writer gave Bouncy Toon 3 scenes and Street Debate 2 (short samples). | **fixed**: fuller samples; every launch style passes `eval-writer` offline with 0 open problems |

### Low / copy
| # | Finding | Status |
| --- | --- | --- |
| L1 | Sign-in sheet on step 1 said "আপনার রিল তৈরি / Claim my reel" before any reel exists. Verified. | **fixed**: "রিল বানাতে সাইন ইন করুন / Continue" |
| L2 | Stale style lists: "chats, sketchbooks and 3D countdowns", "All 6 templates", Clay Pop on the how-it's-made strip, "Pick a template". Verified. | **fixed** |
| L3 | "Unlimited previews and edits" contradicts the 3-rewrite limit. Verified. | **fixed**: "3 script rewrites per reel" |
| L4 | Dead link `/#templates` (anchor is `#rows`). Verified. | **fixed** |
| L5 | Terms and Privacy still contain placeholders; developer messages shown to users; Bangla headings with English body/errors. | **open** |
| L6 | Pro voices unlock for any paid plan forever, even at 0 credits. | **open** (product decision) |
| L7 | UddoktaPay base URL defaults to the sandbox even in live mode. Verified. | **open**: set `UDDOKTAPAY_BASE_URL` in production or default it by mode |

### Dead code
`src/app/studio/[id]/studio-editor.tsx` (635 lines, imported nowhere; the only user of PATCH and the TTS
preview), `isProPlan`, `updateProfile` in demo, `components/ui/card.tsx`, the ignored `startHref` in
`makeWithHref`. Not deleted (this folder is not under git, so a deletion cannot be undone): say the word and I remove them.

## 3. Art styles on offer

3D Toon World, Bouncy Toon, Voxel Craft, Block Avatars, Flat Cartoon, Notebook Doodle, Spotlight Stage,
Street Debate. Clay Pop is removed from the picker, catalog, landing and showcase; old Clay Pop projects still open
and render.

## 4. How to check it yourself

```bash
npx tsx scripts/check-contract.ts
npx tsx --conditions=react-server scripts/eval-writer.ts
npx tsc --noEmit -p .
```

### Direction profiles and the sameness check

Sharing the stage keeps scripts reliable, but if every style also shared the choreography (same spots, same
entrance timing, same cut pattern) they would feel alike whatever they look like. So the stage shares only the
*what* and *when* (who is there, who speaks, what happens at which word); each style's **Direction**
(`src/remotion/stage2d/kit.ts`) decides the *how*:

| | Stickman | Sketchbook | Flat Cartoon | Bouncy Toon |
|---|---|---|---|---|
| motion | on twos, snappy, no squash | on threes, drawn in | smooth puppet tweens, gentle | spring overshoot, squash and stretch |
| entrance | walks on | drawn in top to bottom | slides on | springs on |
| blocking | wide apart | second person further up the page | TV two-shot spacing | close together, staggered depth |
| camera | locked-off wides, hard cuts, no shake | slow glides, pans across the page | medium/close with soft pushes | hard cuts every 1.5 s, close-ups and reactions, shakes |
| listeners | still | still | nod along | react big |
| scene change | hard cut | page flip | iris opening on the speaker | smash cut with a flash |

`npm run check:sameness` plays one script through every profile with the renderer's own pure frame function
(`stage2d/direct.ts`) and scores each pair on camera zoom over time, cut timing, arrival time, spacing, pose
cadence and move shape. It fails if two styles, or a style and the shared defaults, score above 0.72
(1.00 = identical), so a new kit that just keeps the defaults fails. Add each new kit style to the list in the script.

## The journey's safety nets

- **Director's checks on the script page.** `review()` runs on every draft. Anything it finds is listed under "Worth a look", with a button that copies the list into the rewrite box.
- **Hand edits are repaired.** `checkEdit` runs on every save (real and demo). It repairs the script against the style's contract, writes numbers as words on changed lines, and keeps the user's moods, poses and lengths. Audio always comes from the stored script, and the client cannot change who wrote the draft.
- **AI failure falls back.** If the AI writer fails on a first draft, the offline writer drafts it and the timeline is marked `writer: "fallback"`. The script page says so, and the next rewrite writes fresh from the topic without using up a free rewrite. A failed rewrite returns an error and keeps the current script.
- **Offline drafts say what they are.** A topic drafted with no key (`writer: "offline"`) is the style's sample story with the topic as its first line, and the script page says so. Pasted scripts are staged from the user's own lines and get no note.
- `npm run check:journey` covers all of this.

## From what the user typed to a video (the analysis pipeline)

The user chooses only the art style, the language and the length, and writes anything: one line, a feeling, an outline or a finished script. Everything else is decided by the AI and checked by code.

1. **Guard, before any AI call** (`src/lib/guard.ts`, in the form and again on the server). An empty box keeps the button off. Key-mashing, symbols, one word repeated and Bangla consonant runs are refused with a plain reason. Banglish ("ekta bhuter golpo") passes.
2. **Daily allowance** (`src/lib/usage.ts`, table `ai_calls`). Every AI call counts, drafts and rewrites alike (`DAILY_AI_CALLS`, default 30 per 24 hours). Refused text never reaches the count.
3. **Analysis: the first AI call** (`src/lib/director/analysis.ts`, `analyzeRequest` in `llm.ts`; model `LLM_ANALYSIS_MODEL`, else `LLM_MODEL`). It decides:
   - **What was written:** an idea, an outline or a script, and whether the script's words are kept (no word-count rule).
   - **The story:** genre, tone, audience, logline, beats and ending.
   - **The cast:** how many, genders, ages, looks and voices.
   - **Things:** any creature, animal, object or set piece, designed in the open drawing grammar.
   - **Sets:** library places, or places built from layers and things.
   - **Look, narrator, music and pacing.**
   - **Sound effects:** designed as synth recipes.

   It may answer with one question (shown on the form) or mark the text unusable. If the call fails, the writer works from an offline reading instead. The report is kept hidden in `timeline.production`; the user sees only the script.
4. **Writer: the second AI call.** It gets the report and only directs: scenes use the designed cast ids, `thing` ids, `set` names and sound names, and every line gets a `delivery`. `applyAnalysis` puts the designs in before parsing, so a writer cannot redesign them.
5. **Repair and director** as before, now aware of things: a speaking thing keeps its line and is brought on screen, a design with no parts gets a simple body, and references to missing designs are dropped.
6. **Voices** (`src/lib/voice/casting.ts`). Who speaks each line (narrator, character or speaking thing) comes from `narrated` and `speaker`; the voice design comes from the analysis; the acting note is the line's `delivery`. The Edge fallback alternates voices by gender, and the narrator never shares a voice with a character.
7. **Sounds** (`src/lib/sound/synth.ts`). The voice step synthesises each cue's recipe to WAV, stores it once, and the video plays it at its cue.

**The open drawing grammar** (`ThingSchema`, `PlaceBuildSchema` in `schema.ts`):
- **Things.** A thing is parts on a 100 x 100 canvas standing on the floor. Each part has a shape (ellipse, rect, round, triangle, sheet, blob, line, arc, star, heart, moon, drop) and a role. The role drives animation: eyes blink, wings flap, legs walk, tails wag, wheels spin, flames flicker, glows pulse. The whole thing has a motion (float, fly, walk, hop, sway…), and can be see-through and glow.
- **2D styles** draw the same parts in their own medium (`kit.medium`): Stickman ink on paper, Sketchbook ballpoint with a tint, Flat Cartoon flat paint, Bouncy Toon thick outlines and shine. A thing standing in a scene takes a place in the line-up, and a speaking thing gets its own close-up.
- **3D styles** turn parts into solids (`src/remotion/things3d.ts`): Toon World and Block Avatar keep round shapes; Voxel Craft snaps everything to cubes.
- **Built places.** A place the style has no set for is built from sky, ground and things at three depths (2D styles).

**Not yet:**
- In the 3D styles, things are still (no float, blink or flap).
- Built places only appear in the 2D styles; the 3D styles use the nearest library place.
- The 3D camera does not give a speaking thing its own close-up.

`npm run check:journey` covers all of the above against a stand-in AI model.

## Explainers, data and formats (all styles)

**The analysis decides the format** (story, explainer, data, ranking, comparison, timeline, map, process, fact, myth) and who appears: a cast, one guide, or nobody. With nobody, one narrator says every line; repair and the director stop forcing a cast in. The analysis also lists every figure the video may show in `production.facts`, with a source and whether it is sure. Repair marks any figure not on that list approximate, and the source line says so.

**Explainer visuals** (`VisualSchema`, `src/remotion/visual/`): number count-up, bars, rank, line draw-on, donut with a focus slice, progress, pictogram, timeline, versus, process, scale comparison, illustrative map (labelled not to scale) and kinetic text. Each has a takeaway title and a source line. They are drawn as one layer over every style, in that style's look:
- Sketchbook draws them straight onto its page.
- The other styles put them on a card in their own colours.
- The data styles (3DDataExplainer, clayPop, 3DComparisonVS, 3DTop5) get the visual in their own fields (kpi, data, compare).

**Best for** labels on the style picker. When the chosen style isn't among those suited to the format, the script page suggests the best-suited style.

**3D styles:**
- Designed things float, fly, sway and go see-through.
- A speaking thing gets the medium and close shots, framed at its own head.
- Built places add their set pieces behind the action.

**Template audit (Dec 2026):** all 17 template ids render without errors. Still open from the audit:
- In some samples a second cast member is cropped at the frame edge (2D and 3D framing).
- 3DMapStoryteller has no land shapes.
- 3DTimelineHistory cards show through each other.
- 3DTypographyHook has a black floor.
- 3DTop5 has no content visual.

These four stay unlaunched.

## Scenes written as code (Dec 2026)

Templates are art styles, not layouts. For Sketchbook and Stickman, a third AI call (the **scene coder**, `codeScenes` in `llm.ts`, model `LLM_CODER_MODEL`) writes each scene's animation as a small TSX function when the user approves the script. The function composes the scene, draws the place, stages and moves the people, times moments to the spoken words, and runs the camera. It draws with the style's kit (`src/remotion/code/kits.tsx`): pen lines that boil, marker fills, lettering, the style's people, designed things, charts, bubbles and the camera.

**Safety** (`src/lib/scenecode/compile.ts`, `src/remotion/code/runtime.tsx`):
- The code is compiled and checked on the server. No page, network, timer, `eval`, constructor, prototype, import, async or randomness.
- Key lookups are checked at runtime, loops have a step budget, and only drawing elements can be created.
- The render server recompiles every scene from source right before rendering.
- Users cannot write scene code: it is server-owned, like audio.
- A scene that fails at any point renders with the style's built-in renderer.

**Quality loop** (`src/lib/scenecode/validate.ts`):
- Each scene is test-run at five frames before it is accepted.
- Errors, a blank frame, someone cut off by the frame, text over a face, or text in the caption band go back to the model with the exact frame and fix, up to 3 tries.

**Checks and tools:**
- `npm run check:scenecode` tests good code and eight kinds of hostile code.
- `scripts/scene-coder-dump.ts` writes the exact prompts and checks any code file, so any model can play the scene coder.

**Trial:** seven scene coders working from the production prompt only all passed first time, and passed the layout check after one feedback round. Reels: `test-videos/21-coded-*`.

**Not yet:**
- Kits for Flat Cartoon, Bouncy Toon and the 3D styles.
- The layout check does not see large shapes the code draws itself (a car drawn over the title).
- Text placed inside a moved group is not located exactly by the layout check.
