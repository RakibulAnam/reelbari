# How Reelbari makes a reel

This describes the system as it is now (27 December 2026). There are two engines: the toon pen (the style `toon`) and the stage engine (all others). The first drawing engine (the crop
camera, flat sets as the only sets, menu characters) was removed on 24 December 2026, before launch; git has it.
`SYSTEM_AUDIT.md`, `ART_STYLE_TACTICS.md` and `ANIMATION_RESEARCH.md` are older history.

## The art styles

| Id | Name | Stage |
|---|---|---|
| `toon` | Toon | its own engine, below |
| `clay` | Clay | 3D |
| `retro3d` | Retro 3D | 3D |
| `lightShadow` | Light and Shadow | 2D |
| `nakshiKantha` | Nakshi Kantha | 2D |
| `rubberHose` | Rubber Hose | 2D |
| `halftoneComic` | Halftone Comic | 2D |
| `notebookDoodle` | Notebook Doodle | 2D |

The stored field is called `template`; the app calls it "art style". Ids of retired styles go to a kept one
(`src/remotion/looks/retired.ts`). Every style has its own drawing (`stage/styles/`, `stage3d/clay`, `stage3d/retro`), its
own way of moving (`stage/manner`), its own direction and its own body proportions (`recipe/build`).

## The pipeline

1. **Guard and analysis** (`src/lib/guard.ts`, `src/lib/director/analysis.ts`): reads the idea or the script.
2. **Writer** (`src/lib/llm.ts`): writes the scenes. A pasted script is used exactly as it is. Nothing is drawn yet.
3. **On approve** (`directStage` in `src/lib/llm.ts`) the studio runs (`runStudio` in `src/lib/studio/index.ts`). Small roles share one
   production brief, each with a repair in code and a fallback without AI, so the studio always returns a complete staging:
   - `seedBrief` (code), then Script Supervisor and Art Director;
   - casting (one recipe per person, `docs/CHARACTER_SYSTEM.md`), set builder, set designer, creatures and things;
   - the Director (who is where and does what), checked by `toStaging` in `src/remotion/stage/direct.ts`;
   - the words read again by code: acts, details, games and crowds (`acts.ts`, `details.ts`, `contests.ts`), and the world round
     the people (water, air, height, slopes, `worldwords.ts`) as the shot's `world` block.
4. **Finish** (`src/lib/studio/finish.ts`): the safety rules, then the camera, once, by the style's own director
   (`studio/shots`: moments, set-ups, cost, guards). What the engine cannot show is said in words in `timeline.gaps`.
5. **Voices** (`src/lib/voice`): one voice per character. The shots are timed again to the spoken words (`shots/retime.ts`).
6. **Play and render**: `src/remotion/MainVideo.tsx`, in the browser and in the renderer alike.

## Toon: one director, one pen

The style `toon` skips the studio, the kits and the stage. Steps 1, 2 and 5 are the same; step 3 is one call to a cheap model.

- **Director** (`src/lib/toon/direct.ts`): cuts the script into lines (a sentence, or part of a long one), one shot each, and asks for one
  JSON plan with the guide `guide.ts`. `tidy.ts` leaves out what the pen could not read. A check without AI (lines without a shot,
  unknown people, things nobody can draw, writing nobody can read, faces cut off) asks again for those parts only, at most twice. What is
  still wrong is put right in code; with no AI at all the reel is a plain one. A wish for a new version changes only what it touches.
- **Plan** (`src/remotion/toon/plan.ts`): stored as `timeline.toon`. A shot knows its scene and its words, never a time; `timedShots`
  puts it on the film by the voice's own word times. A scene ends a breath after its last word (`exactSec`).
- **Pen** (`src/remotion/toon/engine.ts`): draws a shot at a moment on one canvas. People come from a recipe, unknown things from simple
  shapes in the plan. It is not type-checked; `npm run check:toon` runs it with good and bad plans.
- **Film** (`toon/film.ts`): the same pictures for the player (`ToonVideo.tsx`) and for the file (`drawToon` in
  `lib/render/device/draw.tsx`), which go from the canvas straight into the device's encoder.
- **Sound** (`src/lib/sound/toon.ts`): place, effects and the music's mood come from the plan.

## The stage engine

The AI never draws. It writes a *staging* (`src/remotion/stage/types.ts`); the engine owns drawing, proportions, light and motion.

- **Sets** (`stage/catalog.ts`, `place/`): a shell or a composed place, plus pieces with spots to stand, sit and lie on.
- **People**: a recipe becomes a body once (`recipe/body.ts`) and a frame at any moment (`recipe/solve.ts`). A style only decides
  what a part looks like.
- **Play** (`stage/play.ts`, `stage/perform.ts`): for one frame, where everybody is and what they do.
- **Camera** (`stage/cam.ts`, `lensframe.ts`): every camera key has a `lens`, a set-up with a true angle and lens. A key nobody
  planned (a feed's inner picture, a console) gets a plain one from `plainlens.ts`. A style that is a flat page keeps the page upright
  and moves over it.
- **2D** (`stage/Stage.tsx`) and **3D** (`stage3d/world3.tsx`) draw the same frame (`stage/shotframe.ts`).
- **Downloads**: a page gets the player, then only the style and the parts its reel needs (`stage/styles/lazy.ts`, `parts.ts`):
  first person, feeds, games, screens, era packs, explainer visuals. `npm run check:bundle` keeps the first download small.

## Reels of the first engine

Every staging is stored with `gen: 2`. A project whose staging lacks the mark is not played: the page and the server say so in a
friendly sentence (`src/lib/made.ts`, `src/app/studio/[id]/made-before.tsx`). Its script, videos and account stay as they are.

## Samples and fixtures

- The style pages play `src/remotion/samples.ts`: a story per style (`looks/*.sample.ts`) and the studio's plan for it
  (`looks/plans/*.json`). Make the plans again with `npx tsx scripts/plan-showcase.ts [style] --ai`, and look at them.
- `public/showcase/*.mp4` are renders of the samples: `npm run showcase`.
- The checks' own reels are staged by today's studio without AI: `npx tsx scripts/fixtures/reels.ts` makes them again.

## Checks and test helpers

- `npm run check`: the type check and every `check:*`. `sh scripts/check-parallel.sh <logs> 2 stage,camera` runs a part of them.
- `scripts/make-round.ts <round> <script.txt> [styles]`: the app's own flow against the dev server.
- `scripts/load-test.ts [users] [failRate] [junkRate]`: many approvals at once against a stand-in provider.
- `scripts/render-timeline.ts <timeline> <out.mp4> [style]`: renders a saved timeline, in any art style.
- `scripts/claude-proxy.ts`: a local model for tests, so that no paid key is used.
