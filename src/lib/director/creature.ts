import { PART_ROLES, THING_MOTIONS, type SceneTimeline, type TemplateId, type Thing } from "../../remotion/schema";
import { WRITING } from "../looks";
import { PROP_EXAMPLES } from "./prop-examples";

/**
 * The creature and prop designer. Anything a story needs that is not a person and not in the set kit (a
 * ghost, an alien, a goat, a boat, a jinn's lamp) gets designed here: first in words, the way an art director
 * would brief an illustrator (silhouette, colours, face, the one detail that makes it THIS ghost), then as a
 * drawing made of simple parts that every art style can draw.
 */
const EXAMPLE = {
  id: "tired-alien",
  look: "A short, pear-shaped alien, mint green, with a huge egg-shaped head twice as wide as its neck. Two enormous glossy black almond eyes tilted like it is always sleepy, a tiny line mouth, no nose. One bent antenna with a glowing yellow ball on the end. Thin arms, three stubby fingers, short legs in silver boots. It carries itself like a bored office worker. It floats a little when it walks.",
  what: "a small sleepy mint-green alien with one antenna",
  height: 0.75,
  motion: "float",
  seeThrough: 0,
  glow: null,
  parts: [
    { shape: "ellipse", role: "leg", x: 43, y: 92, w: 9, h: 14, color: "#c9ced6" },
    { shape: "ellipse", role: "leg", x: 57, y: 92, w: 9, h: 14, color: "#c9ced6" },
    { shape: "rect", role: "arm", x: 30, y: 68, w: 5, h: 22, rot: 22, color: "#8fdcb0" },
    { shape: "rect", role: "arm", x: 70, y: 68, w: 5, h: 22, rot: -22, color: "#8fdcb0" },
    { shape: "ellipse", role: "body", x: 50, y: 72, w: 30, h: 34, color: "#8fdcb0" },
    { shape: "ellipse", role: "detail", x: 50, y: 76, w: 16, h: 18, color: "#b9efd0" },
    { shape: "line", role: "detail", x: 60, y: 14, w: 3, h: 18, rot: 20, color: "#5aa882" },
    { shape: "ellipse", role: "glow", x: 64, y: 5, w: 9, h: 9, color: "#ffe45c" },
    { shape: "ellipse", role: "head", x: 50, y: 36, w: 54, h: 44, color: "#8fdcb0" },
    { shape: "ellipse", role: "eye", x: 37, y: 36, w: 17, h: 12, rot: 18, color: "#15161c" },
    { shape: "ellipse", role: "eye", x: 63, y: 36, w: 17, h: 12, rot: -18, color: "#15161c" },
    { shape: "ellipse", role: "pupil", x: 40, y: 33, w: 4, h: 3, color: "#ffffff" },
    { shape: "ellipse", role: "pupil", x: 66, y: 33, w: 4, h: 3, color: "#ffffff" },
    { shape: "arc", role: "mouth", x: 50, y: 50, w: 8, h: 3, color: "#2f6b50" },
  ],
};

/** The fixed first line of the creature and prop designer's prompt (the studio and the load test know it by this). */
export const CREATURE_OPENING = "You design one creature or object for a short Bangla cartoon reel.";

const compact = (x: unknown) => JSON.stringify(x);
/** the objects the designer is shown, drawn well (the first one in full, to show every field) */
const OBJECTS = PROP_EXAMPLES.map((e) => compact(e)).join("\n");

export function creatureSystem(style: TemplateId): string {
  return `${CREATURE_OPENING} It will be drawn from your design by a program, so your design is the only thing the artist has.

Work in two steps, and return both.

STEP 1: "look". Describe it in 2 to 4 plain sentences, as an art director briefing an illustrator: its overall shape and real proportions; its main colours; the TWO OR THREE features that make anybody recognise it at a glance (a football: black five-sided patches on white. A cola can: a red cylinder, a silver top, a label band. A cooking pot: a wide body, two handles, a lid with a knob). For a creature also its face and how it carries itself. Fit it to the story's tone.

STEP 2: "parts". Draw exactly that, from parts on a 100 x 100 canvas.
- x goes right, y goes DOWN. y = 100 is the ground it stands on. The whole thing must FILL the canvas: its longer side runs from about 4 to 96, and its lowest part rests on y = 98 to 100. Never a small drawing in the middle.
- Each part: shape, role, x and y (the CENTRE of the part), w and h (its full width and height), rot (degrees, optional), color (#RRGGBB).
- Parts are drawn in the order you list them: BACK FIRST, FRONT LAST. Parts must overlap where they join, never float apart.
- role: ${PART_ROLES.join(", ")}. Roles make parts of a CREATURE move by themselves (eyes blink, wings flap, legs walk, tails wag, wheels spin, flames flicker, a glow pulses). For an object use body for its main masses and detail for the rest.

SHAPES
- ellipse, rect, triangle (point up), star, heart, moon, drop.
- round: a rectangle with round corners ("round": 0 sharp .. 1 pill). capsule: a pill. rect also takes "round".
- cylinder: a can or drum seen a little from above (curved top and bottom); "color2" paints its top.
- trapezoid: a box wider at one end; "taper" = top width / bottom width (0.6 a bucket upside down or a bag, 1.35 a cup or a flowerpot).
- dome: a half disc, flat side down (a lid, a bell, an umbrella's canopy, a hill); with "rot": 180 a bowl.
- poly: a regular polygon, "sides": 3 to 12. lens: a pointed oval (a fish, a leaf, a boat's hull, an eye).
- ring: a hoop, "thick" = how thick (a handle behind a cup, a wheel, a bangle).
- line: a straight bar, as long as its longer side and as thick as its shorter one. arc: a curved stroke that sags like a smile, "thick" = its thickness; with "rot": 180 it is an arch (the handle over a kettle, a bag or a bucket; a rainbow), with "rot": 90 or -90 a bracket.
- text: a short word painted on it, "text": "কোলা" (at most 8 letters, Bangla or English).
- sheet: a draped ghost sheet. blob: a soft irregular body.

PAINT ON A PART (what makes an object look finished with few parts)
- "pattern" with "color2", painted inside the part's own outline: stripes (vertical), bands (horizontal), band (one label band across the middle), dots, checks, scales (a fish, a roof), patches (a football's five-sided patches: put it on ONE circle), ribbon (a gift's cross ribbon), screen (the lit screen of a phone, a TV, a laptop: color2 is the screen). "count": how many across.
- "clip": true draws a part only INSIDE the part listed just before it: a label on a can, the dark bottom of a pot, the belly of a fish, a patch on a bag. It cannot stick out, so it always looks neat.
- The program adds the outline, the shading, the highlight and the shadow on the ground in the art style. Do NOT draw outlines, shadows, highlights, sparkles, motion lines, the ground, or a table it stands on.

SEVERAL OF THE SAME (three cans, a row of bottles, a pile of fish, a stack of books)
- Draw ONE of it filling the canvas, and add "repeat": { "count": 3, "layout": "pyramid" } (row = side by side, stack = one on another, pyramid, pile = a loose heap). The program arranges the copies, and each can flies off whole when the stack is hit. Never draw the copies yourself. The ONE you draw is the thing alone: whatever the pile stands on (a stool, a crate, a plank, a table) is NOT drawn, even when the description mentions it, or it would be repeated under every copy.

PARTS THAT MOVE BY THEMSELVES (only when it really has one: a lid, a drawer, a door, a wheel, a fan's blade, a clock's hand, a crank)
- Give that part "move": { "k", "x", "y", ... }, x and y the point it turns about, in canvas units. k is one of: swing (opens by "amount" degrees about that point: a lid on its hinge, a lever), hinge (opens like a door or a book cover, about the upright edge at x, "amount" 40 to 80), slide (opens by "dx", "dy": a drawer), spin (goes round and round, "rate" turns a second: a wheel, a clock hand), orbit (a ceiling fan's blade, drawn lying to the right of its pole), beat (to and fro by "amount" degrees, "rate" times a second: a pendulum, a needle), show / hide (there only while it is open / shut: what is inside a box).
- Everything that moves together has the SAME "move". Draw it at rest: the lid shut, the drawer in.

A PICTURE (a photo, a painting, a child's drawing, a map, chalk marks, a stain, a poster with words)
- Do not draw it from parts. Answer with "picture": { "kind": photo | painting | drawing | map | worldmap | chalk | writing | stain | prints, "items": [...], "text"?, "back"? (words written on its back), "wrapped"? true, "faded"? true }.
- Each item: { "what": "person" or one plain English noun (palm tree, pond, door, bench, boat, house, sun, bag), "who"?: the id of a person of the story who is in it, "x": 0..1 across, "y": 0..1 down to its foot, "size": 0..1 of the picture's height, "color"?, "young"?: true for a child or somebody shown as a child, "old"?, "female"?, "pose"?: sit | wave, "holds"?: a noun, "holdsColor"? }. 2 to 6 items; what the story turns on is big and clear. The program paints them, and gives the story's people their own faces and clothes.

AN OBJECT (not alive)
- Silhouette first: ONE or TWO big body parts with the object's real outline and proportions (a can is twice as tall as wide; a bat is long and thin; a plate seen from the side is a wide flat oval with the food heaped on it). Then its two or three telling features. 3 to 9 parts: every part must be something you could point at and name. No face, no eyes, no mouth.
- Draw it from the side or the front, the way a child would know it at once, upright as it stands or is held.
- Colours: its real, everyday colours, saturated, 2 to 4 of them. A white thing is drawn off-white (#f3ecdd) with a coloured band, rim or pattern, never plain white: it must read against a pale sky and a pale page.

A CREATURE or anything that SPEAKS in the script
- 10 to 24 parts: far limbs, then body, then head, then the face on top. A head, a body and limbs that clearly connect.
- A face on the head: two eyes (role eye) with a pupil or highlight on each (role pupil), and a mouth. 3 to 5 colours, a lighter and a darker tone of the main one.

Also give: what (max 12 words), height (how tall the whole canvas is next to a grown-up, a little larger than life so it reads: phone 0.25, tea cup 0.2, football 0.3, hilsa fish 0.26, gift box 0.35, cooking pot 0.4, cricket bat 0.5, umbrella 0.6, goat 0.55, child-size alien 0.75, a person 1, tree 2.5), motion (${THING_MOTIONS.join(", ")}; an object is "still", a ball is "roll"), seeThrough (0 solid .. 0.6 ghostly), glow (#RRGGBB or null).

ART STYLE it will be drawn in: ${WRITING[style].creature}

Objects, drawn well (yours needs a "look" too):
${OBJECTS}

A creature, drawn well:
${compact(EXAMPLE)}

Return ONLY JSON: { "id", "look", "what", "height", "motion", "seeThrough", "glow", "repeat"?, "parts": [...], "picture"? }`;
}

/** `order`: what the studio asks of this design (a prop of a given size, the palette's accent colour). */
export function creatureUser(t: SceneTimeline, thing: Pick<Thing, "id" | "what"> & { look?: string }, order = ""): string {
  const lines = t.scenes.filter((s) => s.voiceover.includes(thing.id) || s.speaker === thing.id).map((s) => s.voiceover).slice(0, 4);
  return `The story: ${t.production?.logline ?? t.title}
Tone: ${t.production?.tone ?? "light comedy"}
Design this: id "${thing.id}": ${thing.what || thing.id}${order ? `\n${order}` : ""}${thing.look ? `\nThe director's note on it: ${thing.look}` : ""}
The whole script, for what it does in the story:
${t.scenes.map((s) => `- ${s.voiceover}`).join("\n")}${lines.length ? `\nIts own lines: ${lines.join(" / ")}` : ""}
Return the JSON now. Keep the id "${thing.id}".`;
}
