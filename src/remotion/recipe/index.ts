/**
 * THE CHARACTER SYSTEM (docs/CHARACTER_SYSTEM.md): one body for every style.
 *
 * A character is a RECIPE (schema.ts: plain data, designed by the casting call or made by code). Code turns it into a
 * BODY once (body.ts) and into a FRAME at any moment (solve.ts). A style only decides what a part LOOKS like: clay, ink,
 * dots, thread. It never works out where a hand is, and it never needs to know if this is a granny or an octopus.
 *
 * SPACE. 1 is a grown-up's height. The origin is the spot on the ground (or the top of the seat, when seated); x is the
 * character's own LEFT, y is up, z is its front. `unitPx(...)` turns that into the stage's pixels.
 *
 * WHAT A BUILDER GETS
 *  1. `recipesOf(timeline)`: the recipe of everybody, by id, for a new reel in its style's own proportions (build/): give it
 *     the timeline's `template` and `gen` with the characters, or real people come back as the old cartoon ones. Reels made before recipes are converted, so call this
 *     instead of reading `character.recipe` yourself.
 *  2. `bodyOf(recipe)`: built once, kept by `body.key` (cache your own meshes, textures and thread patterns by it).
 *     `body.parts`, each:
 *       what   body, head, neck, limb, hand, foot, ear, nose, hair, beard, garment, hat, worn, extra, held, form ...
 *       shape  "loft" (rings, each on a named bone: a limb, a torso, a sleeve, a skirt) or "solid" (ball, box, cone ...)
 *       mat    skin, fur, feather, scale, cloth, hair, metal, wood ...: what it is made of, for you to interpret
 *              "mark" parts are the stripes, patches and dots of a coat: real thin parts, so draw them like any other
 *              (no outline of their own); a skin's `pattern` is then empty, only scales and the like still use it
 *       color, color2, pattern (stripes, checks, dots ...): color2 is the pattern's own colour
 *       group  the piece of the body that is painted together ("torso", "head", "arm0", "leg1", "skirt", "back", "tail" ...)
 *       layer  0 the body itself .. 3 what lies on top: within a group, paint low layers first
 *       of     the garment, extra or carried thing it belongs to (recipe[of.list][of.i]); `signature` marks what the
 *              character is known by: give it your best detail
 *  3. `actingOf(actor, body, speech)`: what the stage (play.ts) says this actor does now, as an Acting. Without a stage:
 *     `acting("wave", "sit", { talk, mood, hold, reach, walk })`.
 *  4. `solve(body, acting, seconds)`: the FRAME, plain numbers, the same for the same input:
 *       bones    name -> { p, x, y, z }: where each bone is (s0.. spine, n0.. neck, head, arm0.0, arm0.1, arm0.e, leg0.. ,
 *                h.0 and h.1 the grips, h.mouth). Everything a shape says is in the space of its bone
 *       joints   the roles, on every body plan: head, mouth, graspers[] (hands, or a beak, a trunk, a tentacle; [0] is the
 *                near one when it faces right), feet[], seat, back, contacts (chin, belly, hip)
 *       face     mood, look (where the pupils are), lid, wide, open and smile (the mouth), brow ... faceMarks() draws them
 *       held     things the story puts in its hands: { what, grasper, at }: draw the thing at `at`, y is its up
 *       hidden   "carried0"..: leave out parts whose `of` is that carried thing (the hand is busy, it lies down).
 *                groupsOf() already does; a 3D style checks it itself
 *
 * A FLAT STYLE, per frame
 *     const f = solve(bodyOf(recipe), actingOf(actor, body, speech), t), v = viewOf(f);
 *     for (const g of groupsOf(f, v))               // far to near; hidden parts are already gone
 *       outlineOf(g.pieces.flatMap((p) => p.polys)) // one clean outline round a whole group (the ink line, a cut edge)
 *       for (const p of g.pieces) p.polys.map((q) => pathOf(q, px)) // each part inside it, in p.part.color
 *     faceMarks(f)                                  // eyes, lids, brows, mouth as lines and shapes on the face: project()
 *   Points are in body units with y DOWN, ready for SVG: multiply by unitPx. Mirror the whole figure when it faces left.
 *   `viewOf` turns the body by what it does (a walk is seen from the side); pass a yaw to hold it still.
 *   The face marks belong to the group "head", or "torso" when body.head.onBody: paint them straight after that group,
 *   so an arm in front of a face stays in front. debug.ts is the whole of such a style in a few lines: start from it.
 *
 * A 3D STYLE
 *     once a body:  meshOf(part) -> { bones, skin, local, index }: vertices in the space of their own bone
 *     every frame:  placeMesh(mesh, f) -> positions, or matrixOf(f.bones[name]) as a bone matrix for the GPU
 *     faceMarks(f) gives the same marks as points in space, with a normal `n`, to be laid on the head.
 *   Clay on twos: round the time you pass to solve(), nothing else.
 *
 * TWO TOGETHER. `apart(a, b)`: how far from each other two bodies stand to pass something; `meet(a, b)`: the point where
 * their hands meet and the `reach` each of them needs. Both are planned once a pair (up to half a second, then kept) so
 * that neither face is covered; `facesCovered(a, b)` says if one is. Arms and riding legs may stretch (STRETCH): use the
 * whole bone matrix, not only its direction.
 * RIDING: actingOf() puts the hands on the bar and the feet on the pedals of the drawn vehicle, for a body turned by
 * RIDE_YAW (what viewOf gives). Draw a rider with another turn and the hands leave the bar. `strideOf(body)`: ground covered by one walk cycle, so feet stick.
 *
 * MAKING RECIPES (design.ts has these alone, without React or the stage, for the server): readRecipe (reads anything a
 * model wrote), repairRecipe, compareRecipes / tooAlike / castApart (a cast told apart), castFromFields, recipeOf,
 * asAnimal (a designed animal in clothes gets its ears, muzzle, tail and coat back).
 */
export * from "./schema";
export * from "./math";
export * from "./body";
export * from "./solve";
export * from "./view";
export * from "./mesh";
export * from "./face";
export * from "./act";
export * from "./repair";
export * from "./differ";
export * from "./species";
export * from "./convert";
export * from "./build";
