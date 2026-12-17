# Kit research: everything a reel engine needs to make any video

Branch `kit-research`, started 2026-12-17. **Research only, no implementation.**

## The goal

Reelbari makes 9:16 animated story reels (15–60 s, Bangla and English) for Facebook pages. Margins depend on near-zero
cost per video, so the engine draws from **kits**: reusable, code-drawn or pre-made assets that the AI combines per
script. Image and video generation models were tried and rejected (2026-12-17): their pictures clashed with the
engine's drawn style.

The problem with the kit today is that it is small, so every reel reuses the same objects and looks the same. This
research maps **every permutation and combination of kits** an engine like ours needs, so it can make a video of any
era, any story, any creature or character, from any camera view and on any screen, and **every video feels fresh**.

## The engine today (the baseline to grow from)

- **Four art styles on one stage engine:** Toon World (3D, three.js, toon-shaded, modelled on claude-animated-shorts),
  Flat Cartoon (2D SVG), Stickman (2D) and Notebook Doodle (2D, ink on lined paper).
- **Places:**
  - 6 backdrops: village, city, field, river, market, none.
  - Room or outdoor; 4 lights: day, evening, night, lit.
  - 29 piece kinds: window, clock, calendar, picture, blackboard, sign, tv, door, bed, sofa, desk, table, chair, bench,
    almirah, shelf, fridge, counter, stall, hut, building, tree, lamp, rickshaw, plant, rug, thing, and others.
  - An AI "Set Builder" can also design a piece from primitive parts.
- **People:**
  - One rig, with designed looks (body, hair, top, bottom, extras).
  - 30 acts: idle, phone, read, startled, hide, frozen, slump, sleep, handsHips, armsCrossed, point, shrug, facepalm,
    leanIn, wave, think, cheer, give, drink, cry, fingerUp, stop, throw, swing, laugh, beg, clap, run, holdUp, tiptoe.
  - 9 moods; 6 held items (phone, book, cup, money, bag).
  - Emotes: sweat, anger, question, surprise, love, sleep, music, sparkle, idea.
- **Things:** creatures and props designed by the AI from primitive parts (ghosts, animals, objects).
- **Actions:** kick, throw, give, drop, hit, fall, lift.
- **Camera:** wide, medium, close, two-shot, insert; angles eye, low, high, side; cuts and glides.
- **Effects:**
  - bolt, beam, sparks, burst, smoke, steam, glow, shield, trail, lightning, fire, flash, runes, stars.
  - Weather: rain, storm, snow, fog, wind, dust, leaves.
  - Title cards, and device screens (phone, laptop, TV, watch, sign) with UI items.
- **Scripts:** a timed shot list (sections with Visual, Action, character lines, SFX and on-screen text).

## How the research is organised

One file per dimension, written by a researcher each, then merged and audited:

| File | Dimension |
|---|---|
| 01-genres-eras-cultures.md | genres, formats, eras, cultures and regions, and what each needs |
| 02-places.md | every kind of place: biomes, built places, interiors, vehicles as places, fantasy and sci-fi, time, weather, season |
| 03-characters.md | people: ages, bodies, faces, hair, roles, professions, costume layers by era and culture |
| 04-creatures.md | animals, folklore and mythical beings, monsters, robots, aliens, living objects, and the rig each body plan needs |
| 05-props.md | objects: household, food, tools, tech by era, weapons and magic, signs, documents, vehicles |
| 06-camera-screens-formats.md | shot sizes, angles, first and third person, POV, inserts, moves, transitions, screen UIs, reel formats |
| 07-motion-effects-sound.md | actions and acting, interactions, emotions, lip-sync, VFX, lighting moods, sound categories |
| 08-sourcing-variation.md | where assets come from (CC0 libraries, Blender batch generation, procedural), and variation systems that make kits feel fresh |
| MASTER.md | the merged map: every kit, its parts and variants, priority and coverage |
| AUDIT-n.md | each audit round: diverse stories tested against the map, and the gaps found |
