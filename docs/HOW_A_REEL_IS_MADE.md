# How Reelbari makes a reel

This describes the system as it is now. The earlier engines (per-style templates, the scene coder that wrote
drawing code, the separate 2D and 3D worlds) were removed on 2026-12-15; a copy of the project from just
before is in `backups/before-cleanup-2026-12-15.tgz`. `SYSTEM_AUDIT.md` is the older history.

> Update 2026-12-16: Voxel Craft and Block Avatars were retired, so there are five art styles and Toon World
> is the only 3D one. Toon World now uses the ink outline, lens blur and colour grade passes from
> github.com/mromidev/claude-animated-shorts (MIT, in `src/remotion/stage3d/post/`). The staging also has
> emotes, carried story objects, camera angles, impact shakes and a dip when the place changes
> (`stage/types.ts`, `stage/emote.tsx`); the director's rules in `src/lib/director/stage.ts` follow that
> repo's style bible (every line illustrated, the reaction just before the word, nothing still).

> Update 2026-12-16 (second pass): Toon World's people are now drawn with that repo's pen (`stage3d/toon/toon.ts`,
> MIT, copied; our posing is in `stage3d/toon/card.ts`): bean heads, thick-thin outline, 14 faces. The director's
> camera angle tips the 2D stage too (`Stage.tsx`). Outdoor places have life of their own: birds, passing traffic,
> drifting clouds (`stage/life.tsx`, `World3D.street`). A carried story object or an acting creature is removed
> from the set's furniture (`direct.ts`). Each 3D scene waits for its first drawn frame (`FirstDraw` in `Stage3D.tsx`);
> before that every Toon World scene began with four dark frames.

> Update 2026-12-16 (third pass): nothing is picked from a menu any more. The contract is `src/remotion/stage/design.ts`:
> a set piece is a `Build` (simple solids in cm with a `use`: seat, bed, table, counter, doorway, vehicle, wall…),
> drawn in 2D by `stage/built.tsx` and in 3D by `stage3d/built3.ts`; a character's appearance is a free `Look`
> (`character.look2`: hair, face, garments, extras as marks on the engine's skeleton), drawn by `stage/lookdraw.tsx`
> and `stage3d/toon/card.ts`. The old kit pieces and menu characters remain only as the fallback when the AI is down.
> The AI side is a studio of staff in `src/lib/studio/` sharing one production brief (script supervisor, art director,
> casting with look and voice, set builder, set designer, lighting in code, creature and prop designer, director,
> cameraman), each with a repair step and a deterministic fallback (`ask.ts`). The script side is a writers' room
> (`director/analysis.ts` idea development, `director/craft.ts`, `director/doctor.ts`). Toon World's stage is 1.45x
> wider than the flat one with people at different depths (`world.ts` `SPREAD`, `spot3`), and both cameras keep a
> neighbour wholly in or wholly out of a medium shot. New acts with big gestures and a drawn finger are in `rig.tsx`.

> Update 2026-12-16 (fourth pass): Bouncy Toon was retired (four art styles). The stage plays physical ACTIONS
> (`stage/action.ts`: kick, throw, give, drop, hit, fall; `Shot.actions` in `stage/types.ts`), holds up to six
> people (a front row and a back row of onlookers), and keeps a target in clear view. The script engine decides
> a MODE first (narrated story, dialogue sketch, explainer, monologue, pasted script) and a length budget for
> 15/30/60 s in code (`src/lib/director/plan.ts`, `docs/SCRIPT_ENGINE.md`). Props have a richer drawing
> vocabulary and engine-side shading (`stage2d/draw.ts`, `src/lib/director/prop-examples.ts`). Every staff call
> has its hidden reasoning capped per role (`routerReasoning` in `src/lib/llm.ts`): uncapped, it emptied the
> director's and cameraman's answers.

## The art styles

| Id | Name | Stage | What it is |
|---|---|---|---|
| `flatCartoon` | Flat Cartoon | 2D | Clean TV-cartoon paint, even dark outline |
| `bouncyToon` | Bouncy Toon | 2D | Rubber-hose candy cartoon, huge heads, noodle limbs |
| `notebookDoodle` | Notebook Doodle | 2D | Ballpoint and highlighter on a ruled page |
| `stickman` | Stickman | 2D | A circle and five lines per person; chalk on black at night |
| `toonWorld` | Toon World | 3D | Flat 2D cut-out people in a detailed, soft-lit 3D world |

Ids of retired styles still open: `TEMPLATE_ALIASES` in `src/remotion/schema.ts` maps each to the nearest
kept style. The stored field is still called `template`; the app calls it "art style".

## The pipeline

1. **Guard and analysis** (`src/lib/director/analysis.ts`): reads the idea or script and writes a production
   brief: format, tone, cast, things, places, hooks.
2. **Writer** (`generateTimeline` in `src/lib/llm.ts`): writes the scenes. The user reads and can ask for
   rewrites. Nothing is drawn yet.
3. **On approve** (`directStage` in `src/lib/llm.ts`) the studio runs (`runStudio` in `src/lib/studio/index.ts`).
   Small staff roles share one production brief (`src/lib/studio/brief.ts`, saved on the timeline as `brief`).
   Nothing is picked from a menu: set pieces and characters are designed for the script.
   - **L0, code** `seedBrief`: what the script itself says (places, who is in each scene, pieces the lines name).
   - **L1, side by side**
     - **Script Supervisor** (`supervisor.ts`, role `brief`): places (indoor or outdoor, time, backdrop), the
       set pieces each place needs in words (`id, what, use, size, usedBy`; only what the script uses or the
       place cannot be recognised without; at most 4 a place, 8 a reel, and never more than the art style's
       budget: stickman and notebook 3, the others 4), small objects somebody carries, and per scene who is
       seen (at most 2, a third only when the line needs one), emotion, beat, focus and event.
     - **Art Director** (`art.ts`, role `art`): picks a palette by name (`palettes.ts`). Code turns it into
       colours: six clothes colours nobody can confuse, and one wall and floor hue per place, by kind of place.
   - **L2, side by side**
     - **Casting** (`casting.ts`, role `characters`, one call per person): the drawn look (`character.look2`,
       `LookSchema` in `src/remotion/stage/design.ts`), the older fields at their nearest values, a clothes slot
       of the palette (no two people share one) and a voice spec that code writes out as one sentence.
     - **Set Builder** (`builds.ts`, role `sets`, one call per piece): a `Build` (`BuildSchema`): simple solids in
       centimetres, with what it is for and where people sit. Repaired in code (centred, grounded, the reel's
       colours, seats 60 cm apart). Saved as `timeline.builds`.
     - **Set Designer** (`sets.ts`, role `sets`, one call per place): left, centre or right for each piece.
       Code then makes the set plan (`{ kind: "built", build }`), fits it to the 320 cm stage (what no scene
       uses goes first) and sets the light from the time of day (`lightFor`).
     - **Creature and prop designer** (`things.ts`, prompt in `src/lib/director/creature.ts`, role `creature`):
       creatures that act and objects that are carried, as `things`.
   - **L3 Director** (`blocking.ts`, role `director`, one call per run of scenes in the same set): where each
     person is, what they do, what the set does. Code keeps the stage to the people the brief lists.
   - **L4 Cameraman** (`camera.ts`, role `camera`): frames the blocking as the stage validator settled it.
     Skipped for the rule-based `codeCamera` when time is short.
   - The stage validator (`toStaging` in `src/remotion/stage/direct.ts`) checks the result after L3 and after L4.
4. **Voices** (`src/lib/voice`): one voice per character; each line has a time limit and three tries.
5. **Render**: `src/remotion/MainVideo.tsx` plays the staging on the stage engine.

Every studio role goes through `ask()` (`src/lib/studio/ask.ts`): one call, lenient parsing, the role's repair
in code, one retry that quotes what was wrong, then the role's deterministic fallback (the seed brief, the
style's house palette, the writer's characters, the old kit's piece or a labelled box, the code's own blocking
and camera). Each role has a time limit and the whole studio one of 70 s, so `directStage` always returns a
complete staging when there is an AI key. `brief.sources` on the timeline says who did each job (ai, retry,
fallback). Under `ask()`, every call goes through `chat()` in `src/lib/llm.ts`: it retries, hands the call to
the other provider, and leaves a failing model alone for a few minutes. The old single-call prompts in
`src/lib/director/stage.ts` and `designers.ts` are no longer called.

## The stage engine

The AI never draws. It writes a *staging* (`src/remotion/stage/types.ts`); the engine owns drawing,
proportions, light and motion.

- **Set kit** (`stage/catalog.ts`): a place is a shell (room or outdoors) plus pieces. Each piece brings its
  own spots (lie, sit, stand, in a doorway, behind a counter) and behaviour (a door opens, a clock runs).
  `layoutSet` places pieces so nothing overlaps.
- **Validator** (`toStaging` in `stage/direct.ts`): repairs a direction instead of rejecting it. Unknown spots
  become the nearest real one, poses fit the furniture, two actors never share a spot, a door opens before
  anyone walks through, the camera never frames somebody who is not there.
- **Rig** (`stage/rig.tsx`): one jointed body. A pose is a set of limb angles; an *act* (phone, startled,
  hide, read…) picks the standing, seated or lying version from the spot.
- **Play** (`stage/play.ts`): for one frame, where everybody is, what each piece is doing, the live camera
  framing, who is talking. Shared by the 2D and 3D stages.
- **2D stage** (`stage/Stage.tsx`) with one art style file each in `stage/styles/`: its own people, world,
  way of drawing every set shape (`restyle.tsx`), night and speech bubble.
- **3D stage** (`stage3d/`): the same staging in real space. `kit.ts` holds the three kits; `world.ts` the
  3D pieces and the solid body; `flat.ts` Toon World's 2D cut-out people and creatures.
- **Explainer visuals** (`visual/`): numbers, charts and timelines sit over the stage.

## Checks

- `npm run check:stage`: the kit, the layout, the validator's repairs, plain staging.
- `npm run check:journey`: guard, analysis, writer, rewrites, with a local stand-in for the AI.
- `npm run typecheck`.

## Test helpers

- `scripts/make-round.ts <round> <script.txt> [styles]`: the app's own flow against the dev server.
- `scripts/direct-test.ts <timeline> <out.timeline.json> [style]`: runs the studio on a timeline; prints who did
  each job, the time, the AI cost, each set's pieces and who is on stage in each scene.
- `scripts/load-test.ts [users] [failRate] [junkRate]`: many approvals at once against a stand-in provider.
- `scripts/render-timeline.ts <timeline> <out.mp4> [style]`: renders a saved timeline, in any art style.
- `scripts/render-showcase.ts`: rebuilds the style picker previews.

## Known gaps

- The writer still fills fields the old engines used (`shots`, `actions`, `cards`, `props`, place builds).
  The stage ignores them; trimming them would cut the writer's cost.
- `src/lib/voice/casting.ts` still pulls in `src/remotion/toonworld` for the built-in cast designs.
- A few comparisons against retired style ids remain as dead branches in `src/lib/llm.ts` and
  `src/lib/director`.
- In Toon World a designed creature is a flat drawn card standing in the 3D world, like the people.
