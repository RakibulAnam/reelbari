# Post-processing for Toon World

`ink.ts`, `lensblur.ts` and `grade.ts` come from https://github.com/mromidev/claude-animated-shorts
(`templates/bridge/`, MIT licence, see `LICENSE-claude-animated-shorts-MIT.txt`): the ink outline pass for the 3D
world, the thin-lens blur and the colour grade. They are used as they are; `Stage3D.tsx` wires them and scales
their distances to this stage's units (one metre there is about four units here).
