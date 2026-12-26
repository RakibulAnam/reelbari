/**
 * THINGS A PLACE IS MADE OF, each once, as a few plain solids in metres: the 2D styles draw them from the front in their
 * own pen (parts/things.tsx), the 3D ones build them (stage3d/set3.ts). A place is described with their names (bare.ts),
 * so a place nobody thought of is still put together from what is here. No brand, no sign with words on it.
 *
 * One line: id, band, width, height, tags, solids. Bands: F stands far off and big, M stands behind the people, N lies or
 * grows near them, W stands along a room's wall, H hangs on a wall (or from the ceiling, "C"), S is in the sky, T is a row
 * that goes on to both sides.
 * A solid: shape colour x y width height [depth z turn], y up from the ground, turn in degrees; "*n,dx,dy" repeats it.
 *   b box (foot at y)  c round post (foot at y; depth = its top's width)  o ball (middle at y)  k cone  d dome  g roof
 *   e round plate facing us (middle at y)  l bar from x y to width height, depth = its thickness
 * Colours are letters (INK); a capital L, Y, C shine.
 */
export type Solid = { s: string; c: string; x: number; y: number; w: number; h: number; d: number; z: number; r: number };
export type SetThing = { id: string; band: "F" | "M" | "N" | "W" | "H" | "C" | "S" | "T"; w: number; h: number; tags: string[]; solids: Solid[] };
export const INK: Record<string, string> = {
  w: "#f4f1e8", i: "#e3ded0", k: "#2c2f3a", K: "#4a4f5e", g: "#8f98a4", s: "#bcc7d2", r: "#c8402f", R: "#8c2f2a", o: "#e8842c", y: "#f0c23c", b: "#3f78b8", B: "#28507f", c: "#8fcfe0", t: "#d8b982", n: "#a8744a", N: "#6f4a32",
  G: "#4f9a4c", D: "#2f6e45", m: "#a9c86a", p: "#e58296", v: "#8b6bb0", q: "#8d8781", Q: "#6b6662", x: "#b85c42", a: "#d9ccb4", L: "#ffe08a", Y: "#fff3c4", C: "#8ff0e0", e: "#e0603a",
};
const GLOWS = "LYC";
export const shines = (c: string) => GLOWS.includes(c);
const T: string[] = [
  // the sky, the moon, a launch
  "earth S 4 4 space|o b 0 2 4 4 1|o G -.7 2.5 1.7 1 1 .3|o G .7 1.4 1.2 1.4 1 .3|o w .1 3.4 1.9 .5 1 .35|o w -.6 .9 1.6 .3 1 .4",
  "ringed_planet S 6 3 space|e a 0 1.5 6 .9|o t 0 1.5 2.8 2.8 1|o x 0 1.2 2.7 .5 1 .2|o a 0 1.9 2.5 .3 1 .2",
  "orbiter S 9 4 space|b B -3.1 1.2 2.8 1.5 .1|b B 3.1 1.2 2.8 1.5 .1|l s -4.5 1.95 4.5 1.95 .12|b w 0 1.4 2.4 1.1 1.1|b s 0 2.5 .9 1.1 .9|b s 0 .2 .8 1.2 .8|e c -.6 1.95 .5 .5 .1 .6|e c .6 1.95 .5 .5 .1 .6",
  "crater N 3.4 .4 space rock|o q 0 0 3.4 .28 1.7|o Q 0 .08 2.5 .17 1.2",
  "rocks N 2 .8 rock|o q -.4 .28 1.1 .8|o Q .45 .18 .8 .5|o q .95 .1 .4 .3",
  "boulder M 3.6 2.2 rock|o q -.3 .8 2.6 2.3 2|o Q 1.1 .5 1.7 1.3 1.4 .3|o q -1.4 .3 1 .8 .8 .5",
  "lander M 5 4.6 space moon|l y -.8 1.6 -2.3 .1 .14|l y .8 1.6 2.3 .1 .14|l y -.4 1.6 -.7 .1 .14 .9|l y .4 1.6 .8 .1 .14 .9|e s -2.3 .1 .8 .2|e s 2.3 .1 .8 .2|b y 0 1.3 2.7 1.3 2.2|b s 0 2.6 2 1.4 1.7|b k 0 1.6 .8 1 .2 1.1|e c -.5 3.4 .5 .5 .1 .9|e c .5 3.4 .5 .5 .1 .9|l s 0 4 .5 4.6 .06|e w .6 4.5 .7 .5",
  "rover M 3 2 space moon|e k -1 .35 .7 .7 .3 .6|e k 0 .35 .7 .7 .3 .6|e k 1 .35 .7 .7 .3 .6|b w 0 .6 2.6 .4 1.2|b B -.4 1.1 1.5 .1 1.2|l s .9 1 .9 1.8 .08|b k .9 1.75 .5 .25 .3",
  "flag_plain M 1.4 2.6 moon|l s 0 0 0 2.6 .06|b y .62 1.8 1.2 .75 .04|b o .62 1.8 1.2 .22 .06",
  "rocket F 7 30 launch|k r 0 24 3.4 5.5|c w 0 4 3.4 20 3.4|b k 0 17 3.5 .7 3.5|b k 0 10 3.5 .7 3.5|c w -2.6 3 1.6 12 1.6|c w 2.6 3 1.6 12 1.6|k r -2.6 15 1.6 2.4|k r 2.6 15 1.6 2.4|e c 0 21 1.1 1.1 .1 1.7|k K 0 2 2.8 2.4|k K -2.6 1.6 1.6 1.6|k K 2.6 1.6 1.6 1.6",
  "gantry F 6 30 launch|b r -1.6 0 .4 28 .4*2,3.2|l r -1.6 0 1.6 5.5 .2*5,0,5.5|l r 1.6 0 -1.6 5.5 .2*5,0,5.5|b x 0 5.4 3.8 .3 1*5,0,5.5|b g 3 21.5 3.6 .5 .8|b g 3 13.5 3.6 .5 .8|b y 0 28 1 1.6 1|b K 0 0 6 .8 5",
  "fuel_tank M 5 5 launch|o w 0 3 4 4|l g -1.3 0 -1.3 2.4 .2*2,2.6|l g 1.6 0 1.6 4.4 .1",
  "floodlight M 2.4 11 launch stadium|l g 0 0 0 9.4 .24|b K 0 9.2 2.4 1.5 .3|e Y -.75 9.95 .55 .55 .1 .2*3,.75",
  // under water
  "coral N 2.2 1.5 sea|o e -.6 .3 .8 .5|l e -.6 .3 -.9 1.3 .16|l e -.6 .4 -.4 1.5 .16|l e -.6 .5 -.05 1 .14|o p .5 .35 1 .8|o p .8 .8 .5 .4|o y 0 .15 .6 .4|c v 1 0 .2 .9 .3",
  "seaweed N 1.4 2.2 sea|l G -.5 0 -.6 .8 .16|l G -.6 .8 -.3 1.6 .13|l G -.3 1.6 -.4 2.1 .1|l D 0 0 .15 .7 .16|l D .15 .7 -.05 1.4 .13|l G .5 0 .35 .9 .16|l G .35 .9 .6 1.8 .12",
  "reef M 6 3.6 sea|o q -1 .8 3.6 2.6 2|o Q 1.4 .7 2.8 2.2 1.8|o q .2 2 1.8 1.5 1.4|o p -1.8 2 1.1 .8 1 .6|o e 1.6 1.8 1.3 .9 1 .6|l o -.2 2.4 -.6 3.5 .2|l o -.2 2.4 .1 3.6 .2|l o -.2 2.4 .6 3.2 .18|o y .7 1 .8 .6 .6 1|l v 2.3 1.2 2.6 2.4 .2|l v 2.3 1.2 2 2.2 .2|o v -2.7 .4 .9 .7 .7 .6",
  "wreck F 16 10 sea|b N -1 .6 11 2.6 3.4 0 8|b n -1 3 11.6 .5 3.8 0 8|b N 3.2 3.8 3 2 2.8 0 8|l N -1 3 -2.4 9.4 .4|l N -3.6 7 .2 8 .22|l N 2 3.4 1.4 7 .3|e k -4 1.4 1.4 1.4 .1 1.8|e k 1 2.4 .7 .7 .1 1.8*3,1.3,.18|o a 0 0 14 1 3.4",
  "chest M 1.3 1 sea|b N 0 0 1.3 .55 .8|d n 0 .5 1.3 .45|b y 0 .3 .2 .35 .84|o y -.3 .6 .3 .2 .3 .3",
  // the sea and the shore
  "lighthouse F 6 18 coast|c w 0 1 4 12 2.6|c r 0 3.4 3.7 2.2 3.4|c r 0 8 3.2 2.2 2.9|b K 0 13 3.4 .4 3.4|c Y 0 13.4 1.7 1.8 1.7|k r 0 15.2 2.6 1.8|b N 0 1 .9 1.8 .3 2|o q -1.6 .4 4 1.8|o Q 2 .3 3.4 1.5",
  "ship F 22 11 sea|b R 0 .4 19 1 4|b B 0 1.3 20.5 2 4.4|b w -5 3.3 7 2.4 3.4|b w -5 5.7 5 1.8 3|e c -7.4 4.6 .7 .7 .1 1.8*4,1.6|b r -5 7.5 1.7 2.4 1.7|b k -5 9.2 1.7 .7 1.8|l g 5 3.3 5 9 .3|l g 5 8.4 9 5 .16",
  "sail_boat F 6 8 sea|b w 0 .1 5 .8 1.4|l N 0 .8 0 7.8 .14|g r 1 1.4 2.4 5.6 .1|g w -.8 1.4 1.8 4.6 .1",
  "buoy M 1.4 2.4 sea|c r 0 0 1.4 .8 1.2|c w 0 .8 .9 .7 .5|c r 0 1.5 .4 .6 .2|o L 0 2.2 .3 .3",
  "parasol N 2.6 2.3 beach|l w 0 0 0 2.1 .06|k r 0 1.7 2.6 .6|k w 0 1.95 1.1 .36",
  "deck_chair N 1.6 1 beach|b b -.1 .3 1.1 .1 .6|b b .6 .32 .1 .8 .6 -30|l o -.6 0 -.4 .3 .05|l o .4 0 .2 .3 .05",
  "guard_chair M 1.8 3.4 beach pool|l w -.8 0 -.45 2.2 .1|l w .8 0 .45 2.2 .1|l w -.7 .6 .7 .6 .08*3,0,.6|b n 0 2.1 1.1 .14 .8|b r 0 2.2 1.1 1 .12 -.3|e r 1 1.4 .7 .7",
  "surfboards M 2.2 2.5 beach|e y -.6 1.2 .6 2.4 .1 0 -6|e c .1 1.2 .6 2.4 .1 0 4|e p .8 1.15 .55 2.2 .1 0 10|b n 0 .7 2.4 .1 .2 .2",
  "pier F 16 4 coast|b n 0 2 16 .4 2.4|l N -7 0 -7 2 .34*6,2.8|l n -8 3.2 8 3.2 .12|l n -7 2.4 -7 3.2 .12*6,2.8",
  // a road over water: its rail and its iron arches run on behind whoever is on it, and the water begins under them
  // the lamp of a lighthouse on its stand, and the front of a small house with its door: as big as they are beside people
  "great_lamp W 1.7 2.7 sea|b K 0 0 1.3 .8 1|b Q 0 .8 1 .15 .8|o s 0 1.65 1.5 1.6 1.2|e L 0 1.65 1.15 1.25 .1 .62|e Y 0 1.65 .6 .65 .1 .7|l g -.72 .9 -.72 2.4 .08|l g .72 .9 .72 2.4 .08|k R 0 2.4 1.6 .4 1.4",
  "home_front M 6.4 5 town|b a 0 0 6 2.9 3.4|g x 0 2.9 6.8 1.7 4|b N 0 0 1.25 2.15 .14 1.72|b n 0 .06 1.02 2 .1 1.82|o y .36 1.05 .12 .12 .1 1.92|b w -1.95 1.05 1.15 1.05 .1 1.74|b c -1.95 1.14 .97 .87 .1 1.8|b w 1.95 1.05 1.15 1.05 .1 1.74|b c 1.95 1.14 .97 .87 .1 1.8|b q 0 0 1.7 .14 .7 2|b x 1.9 3.6 .6 1.4 .6",
  "road_bridge T 12 5.6 bridge|b c 0 .01 12 .02 70 -37|b g 0 0 12 .28 .5|l g -6 1.1 6 1.1 .14|l g -6 .7 6 .7 .08|l g -5.4 0 -5.4 1.1 .1*10,1.2|l R -6 0 -6 5.4 .34|l R 0 0 0 5.4 .34|l R -6 5.4 6 5.4 .34|l R -6 .3 0 5.3 .24|l R 0 5.3 6 .3 .24",
  "broken_bridge F 24 8 bridge|c q -9 0 1.8 4.6 1.8|c q 9 0 1.8 4.6 1.8|b g -8.6 4.4 7.4 .8 3|b g 8.8 4.4 6.8 .8 3|b g -3 1.7 6.4 .7 3 0 38|b g 3.4 1.2 5.4 .7 3 0 -34|l R -12 5.2 -5.4 5.2 .2|l R -12 7.6 -5 7.6 .3|l R -9 5.2 -9 7.6 .26|l R -9 7.6 -5.4 5.2 .22|l R 6 5.2 12 5.2 .2|l R 5.6 7.6 12 7.6 .3|l R 9 5.2 9 7.6 .26|l R 9 7.6 5.6 5.2 .22|o w -.6 .1 5 .5",
  "road_crack N 3 .12 bridge|l k -1.5 0 -.9 .1 .07|l k -.9 .1 -.3 .02 .09|l k -.3 .02 .4 .12 .08|l k .4 .12 .9 .03 .07|l k .9 .03 1.5 .1 .05",
  "ship_rail T 6 1.1 deck|l w -3 1.05 3 1.05 .09|l w -3 .6 3 .6 .05|l w -3 .3 3 .3 .05|l w -2.4 0 -2.4 1.05 .07*5,1.2",
  "mast M 6 9 deck|l N 0 0 0 9 .3|l N -2.6 6.6 2.6 6.6 .2|b a 0 5.9 4.8 .8 .5|l a -2.6 6.6 -.3 1 .04|l a 2.6 6.6 .3 1 .04|b n 0 0 1.2 .6 1.2",
  "lifebuoy N 1 1 deck|e r 0 .55 1 1 .16|e w 0 .55 .55 .55 .2",
  "iceberg F 14 9 ice|k c -1.6 0 9 9|k w 2.8 0 7 6|k w -4.6 0 5 4.4",
  // wild country
  "pine M 3.2 7 forest snow|c N 0 0 .5 1.4 .4|k D 0 1.1 3.2 2.8|k D 0 2.8 2.6 2.5|k G 0 4.5 1.8 2.4",
  "snow_pine M 3.2 7 snow|c N 0 0 .5 1.4 .4|k D 0 1.1 3.2 2.8|k w 0 2.4 2 1.6|k D 0 3.2 2.5 2.4|k w 0 4.3 1.6 1.4|k w 0 5.2 1.5 1.8",
  "bare_tree M 4 6 autumn winter|l N 0 0 0 3 .4|l N 0 2.4 -1.4 4.6 .2|l N 0 3 1.2 5.2 .2|l N 0 3 -.2 6 .2|l N -.9 3.8 -1.9 4.2 .1|l N .7 4.3 1.8 4.6 .1|l N .6 4.1 .5 5.6 .1",
  "round_tree M 4.4 6 park|c N 0 0 .5 2.6 .4|o G 0 4 3.8 3.2|o D 1.1 3.5 2.2 1.9|o m -.9 4.6 2 1.7",
  "autumn_tree M 4.4 6 park autumn|c N 0 0 .5 2.6 .4|o o 0 4 3.8 3.2|o x 1.1 3.5 2.2 1.9|o y -.9 4.6 2 1.7",
  "palm M 4 7 beach desert|l n 0 0 .5 3.2 .3|l n .5 3.2 .4 6.2 .26|l G .4 6.2 -0.58 6.58 .3|l G -0.58 6.58 -1.62 5.7 .2|l D .4 6.2 -0.2 6.76 .3|l D -0.2 6.76 -0.84 6.55 .2|l D .4 6.2 1.38 6.58 .3|l D 1.38 6.58 2.42 5.7 .2|l G .4 6.2 1.04 6.76 .3|l G 1.04 6.76 1.72 6.55 .2|l D .4 6.2 -0.28 6.28 .3|l D -0.28 6.28 -0.99 5 .2|l G .4 6.2 1.08 6.28 .3|l G 1.08 6.28 1.79 5 .2|o N .5 6 .5 .4",
  "roof_shed M 2.6 2.4 roof|b g 0 0 2.4 2.2 2|b s 0 2.2 2.7 .16 2.3|b o -.4 0 .9 1.9 2.06|b s .8 1.4 .4 .4 2.06",
  "cell_bars W 3 2.4 prison|b B -.9 .45 1.7 .14 .7|l s -1.6 .5 -1.2 .5 .1|l K -1.4 0 -1.4 2.3 .07*8,.4|b K 0 2.25 3 .1 .1|b K 0 1.1 3 .08 .1",
  "cactus_tall M 2 3.4 desert|c D 0 0 .6 3.3 .5|l D 0 1.2 .8 1.4 .34|l D .8 1.4 .8 2.4 .34|l D 0 1.6 -.7 1.8 .3|l D -.7 1.8 -.7 2.6 .3",
  "dune F 24 5 desert|o t -4 .2 20 7 6|o a 7 0 16 5 5",
  "volcano F 26 14 volcano|k Q 0 0 26 13|k L 0 9.4 6 3.2|b L -1 5 .8 5 5 0 12|b L 1.6 6 .7 4 5 0 -14|o K 1 14.4 5 2.4|o g 3 16 4 2",
  "steam_vent N 1.6 1.4 volcano|k Q 0 0 1.6 .7|o L 0 .7 .5 .2|o i .1 1.1 .6 .5",
  "tent M 3.4 2.2 camp|g o 0 0 3.4 2.2 3|g k 0 0 1.1 1.5 3.1",
  "campfire N 1.4 1 camp|l N -.6 .1 .5 .25 .16|l N .6 .1 -.5 .25 .16|k e 0 .15 .7 .9|k L 0 .15 .4 .6 .4 .2",
  "log_cabin F 7 5 forest|b n 0 0 6.4 2.7 4|l N -3.2 .5 3.2 .5 .12*5,0,.5|g N 0 2.7 7.4 2 5|b k 0 0 1.1 2.1 .2 2|b L -2 1.1 1 .9 .1 2.05|b L 2 1.1 1 .9 .1 2.05|b q 2.2 3.4 .8 2 .8",
  "igloo M 4 2.2 snow|d w 0 0 4 2.2|d i .2 0 1.6 1.3 1 1.6|d k .2 0 1 .9 1 2.2",
  "stalactites C 9 3 cave|k Q -3.6 0 1 -2.6*4,2.4|k q -2.4 0 .7 -1.6*4,2.3",
  "stalagmites M 4 2.6 cave|k Q -1.2 0 1.3 2.6|k q .2 0 1 1.7|k Q 1.4 0 1.1 2.2",
  "pole_bridge M 8 2.6 water|l t -4 .9 4 .9 .16|l t -4 1.8 4 1.7 .09|l t -3.4 0 -3 2 .1*4,2.1|l t -2.8 0 -3.2 2 .1*4,2.1",
  "foot_bridge M 9 2.8 river|b n 0 1 9 .3 1.8|l n -4.4 2.1 4.4 2.1 .14|l n -4.2 0 -4.2 2.1 .16*5,2.1",
  "signpost M 1.6 2.4 road|l N 0 0 0 2.4 .12|b n .4 1.8 1.4 .36 .08 .06|b n -.3 1.3 1.3 .34 .08 .06",
  "waterfall F 9 12 rock|b Q -3.4 0 3.4 11 3|b q 3.6 0 3.4 12 3|b c 0 0 4 11 2|b w -.9 0 .4 10.8 2.1*3,.9|o w 0 .4 5.4 1.2 2.4",
  // a street of any country
  "house F 9 7 suburb home|b a 0 0 8 4 5|g x 0 4 9 2.6 6|b R -1.4 0 1.1 2.2 .2 2.5|b c 1.6 1 2.2 1.4 .1 2.52|b w 1.6 1 .1 1.4 .1 2.6|b c -3 1.1 1 1.2 .1 2.52|b x 2.6 5 .8 2.2 .8|b w -1.4 2.3 1.9 .2 .9 2.8",
  "terrace F 12 7.6 town home|b x -4 0 3.9 5.4 5*3,4|g K 0 5.4 12.4 2 6|b B -5 0 .9 2.1 .2 2.5*3,4|b w -3.4 .9 1.3 1.4 .1 2.52*3,4|b w -5 3.2 1 1.3 .1 2.52*3,4|b w -3.4 3.2 1 1.3 .1 2.52*3,4|b x -5.4 6.4 .7 1.5 .7*3,4",
  "flats F 10 16 city home|b i 0 0 9 15 5|b g 0 15 9.4 .5 5.4|b B -3 2.6 1.6 1.4 .1 2.52*3,3|b B -3 5.6 1.6 1.4 .1 2.52*3,3|b L -3 8.6 1.6 1.4 .1 2.52*2,3|b B 3 8.6 1.6 1.4 .1 2.52|b B -3 11.6 1.6 1.4 .1 2.52*3,3|b k 0 0 1.6 2.2 .2 2.5",
  "shopfront F 7 5.4 town city|b t 0 0 6.6 5 4|b g 0 5 7 .4 4.4|b c -.9 .6 4 2 .1 2.02|b N 2.2 0 1.1 2.4 .2 2|b w 0 3.1 6 .6 .3 2|b r -2.4 2.6 1 .3 1.2 2.4*3,2|b w -1.4 2.6 1 .3 1.2 2.4*3,2|b L -1.4 .8 .5 .8 .1 2.05*3,.9",
  "office_block F 11 20 city|b s 0 0 10 19 6|b B 0 1.8 9 1.5 .1 3.02*7,0,2.4|b s -2.2 0 .2 19 .1 3.1*3,2.2|b k 0 0 3 1.6 .2 3",
  "hedge M 5 1.2 suburb park|o D -1.6 .5 2 1.3 1.1*3,1.6|b D 0 0 4.8 .9 .9",
  "picket_fence T 4 1.1 suburb|b w -1.8 0 .22 1.05 .06*10,.4|b w 0 .3 4 .1 .08|b w 0 .7 4 .1 .08",
  "bus_shelter M 4 2.7 street|l K -1.8 0 -1.8 2.5 .12*2,3.6|b K 0 2.5 4.2 .16 1.6|b c 0 .5 3.5 1.8 .05 -.6|b n -.3 .45 2.4 .1 .5|l K -1.2 0 -1.2 .45 .1*2,1.8|b b 1.5 .9 .7 1.3 .1 -.5",
  "traffic_light M .8 4 street|l K 0 0 0 3 .14|b k 0 2.7 .6 1.5 .4|e e 0 3.85 .34 .34 .1 .24|e o 0 3.45 .34 .34 .1 .24|e G 0 3.05 .34 .34 .1 .24",
  "street_lamp M 1.6 5.4 street|l K 0 0 0 5.2 .14|l K 0 5.2 1 5.3 .1|b L 1.1 5.1 .7 .16 .3",
  "hydrant N .7 .9 street|c r 0 0 .42 .7 .36|d r 0 .66 .46 .24|b r 0 .4 .74 .2 .2",
  "mail_box N .7 1.3 suburb|l n 0 0 0 .9 .1|b b 0 .85 .6 .4 .4|b r .3 1.1 .06 .3 .05 .22",
  "bench M 2 1 park street|b n 0 .45 1.9 .1 .5|b n 0 .7 1.9 .28 .08 -.2|l K -.8 0 -.8 .9 .08*2,1.6",
  "bin N .6 1 street|c D 0 0 .5 .85 .56|b k 0 .85 .62 .1 .6",
  "parked_car M 4.2 1.5 street|b b 0 .35 4.2 .6 1.8|d b -.1 .9 2.4 .65 1.6|b c -.1 .98 1.9 .4 1.62|e k -1.3 .35 .7 .7 .2 .8*2,2.6|b Y 2 .6 .2 .2 1.5",
  "swing_set M 4 2.8 park|l r -1.9 0 -1.6 2.7 .12|l r 1.9 0 1.6 2.7 .12|l r -1.6 2.7 1.6 2.7 .12|l K -.9 .6 -.9 2.7 .03*2,.5|b n -.65 .55 .6 .07 .3|l K .4 .6 .4 2.7 .03*2,.5|b n .65 .55 .6 .07 .3",
  "slide M 3.6 2.6 park|l b -1.2 0 -1.2 2.5 .1*2,.5|l b -1.2 .5 -.7 .5 .06*4,0,.45|b y .6 .9 3 .14 .7 0 -36|b r -1 1.7 .7 .1 .7",
  "fountain M 4 2.6 park|c q 0 0 4 .6 4|c c 0 .5 3.5 .12 3.5|c q 0 .5 .5 1.2 .4|c q 0 1.6 1.6 .2 1.8|l c 0 1.8 0 2.6 .16|l c 0 2.5 -.9 1.8 .08|l c 0 2.5 .9 1.8 .08",
  "statue M 1.8 4.4 park|b q 0 0 1.8 1.6 1.6|c Q 0 1.6 .9 1.7 .7|o Q 0 3.8 .5 .6|l Q .3 3.1 .9 3.9 .2|l Q -.3 3.1 -.6 2.3 .2",
  "windmill F 9 13 farm|c w 0 0 4.4 8 3|k x 0 8 3.6 2|l N 0 8.4 3.4 11.6 .24|l N 0 8.4 -3.4 5.2 .24|l N 0 8.4 -3.2 11.8 .24|l N 0 8.4 3.2 5 .24|b a 2 10.7 1 2.6 .1 1.8 -45|b a -2 6 1 2.6 .1 1.8 -45|b N 0 0 1 2 .2 2",
  "barn F 9 7 farm|b r 0 0 8 4 6|g K 0 4 9 2.8 7|b w 0 0 3 3 .1 3.02|b r 0 .2 2.6 2.6 .1 3.06|b w 0 4.4 1.2 1 .1 3.4",
  "castle F 16 14 castle|b q 0 0 12 6 5|b q -5 6 1.2 1 5*6,2|c Q -6.4 0 3.4 10 3.4*2,12.8|k r -6.4 10 4.2 3.6*2,12.8|b Q 0 0 4 9 5.6|b q -1.5 9 .8 .8 5.6*3,1.5|d k 0 0 2.4 3.2 .4 2.9",
  "pyramid F 22 13 desert|g t 0 0 22 13 14|g a 5 0 11 12.6 14.1",
  "crane F 12 18 works|l y 0 0 0 16 .5|l y -3.4 14.6 9 14.6 .4|l y 0 17.4 8 14.8 .1|l y 0 17.4 -3 14.8 .1|b K -3 13 1.6 1.6 1|b y .7 13 1.2 1.4 1|l k 7 14.6 7 8 .06|b x 7 7 2 1 1",
  "scaffold M 5 7 works|l g -2.3 0 -2.3 7 .1*3,2.3|b n 0 2 5 .12 1|b n 0 4.4 5 .12 1|l g -2.3 0 0 2 .07|l g 0 2 2.3 4.4 .07",
  "container M 6 2.6 port|b x 0 0 6 2.5 2.4|b R -2.6 .1 .1 2.3 .1 1.2*11,.52",
  "crates N 1.7 1.5 port store|b n -.35 0 .9 .8 .8|b t .5 0 .7 .6 .7|b n -.2 .8 .7 .65 .6",
  "barrel N .8 1 port farm|c n 0 0 .7 .95 .7|c K 0 .2 .74 .08 .74|c K 0 .68 .74 .08 .74",
  "rail_track T 6 .3 station|b N -2.7 0 .3 .12 1.6*7,.9|b s 0 .12 6 .12 .14",
  "train_side F 20 4.4 station|b b 0 .7 19 3.2 2.8|b w 0 1 19 .3 2.84|b s 0 3.9 19 .4 2.4|b c -7.6 2 2 1.2 .1 1.42*6,2.7|b K -9 .9 1.1 2.6 .1 1.42*2,18|e k -7.4 .5 .9 .9 .2 1.2*6,3",
  "departure_board H 3 1 station airport|b k 0 0 3 1.1 .12|b L -.8 .75 1 .12 .06 .08|b Y .8 .75 .6 .12 .06 .08|b L -.8 .45 1 .12 .06 .08|b Y .8 .45 .6 .12 .06 .08|b L -.8 .15 1 .12 .06 .08",
  // where games are played
  "stands T 12 6 stadium|b g 0 0 12 1.4 7|b s 0 1.4 12 1.1 5|b g 0 2.5 12 1.1 3.6|b s 0 3.6 12 1.1 2.2|o r -5.5 1.8 .6 .7 .6 3*6,2.1|o y -4.6 2.9 .6 .7 .6 2.2*6,2|o b -5.2 4 .6 .7 .6 1.4*6,2.1|o w -4.4 1.9 .6 .7 .6 3*5,2.3|o G -5.6 3 .6 .7 .6 2.2*5,2.4|b B 0 6 12 .4 4",
  "goal M 7.4 2.5 football|l w -3.6 0 -3.6 2.5 .14|l w 3.6 0 3.6 2.5 .14|l w -3.6 2.5 3.6 2.5 .14|l s -3.2 0 -3.2 2.4 .02*9,.8|l s -3.6 .5 3.6 .5 .02*4,0,.5",
  "scoreboard F 6 6 stadium|l K -2 0 -2 3 .3*2,4|b k 0 3 6 2.8 .4|b L -1.5 4 .8 1.1 .1 .25*2,3|b Y 0 4.2 .2 .2 .1 .25*2,0,.5",
  "hoop W 1.9 4 basketball|l K 0 0 0 3.2 .16|b w 0 2.7 1.8 1.1 .08|b r 0 2.85 .6 .45 .05 .06|e o 0 2.75 .6 .14 .5 .5|l w -.25 2.7 -.15 2.25 .03 .5*3,.2",
  "net_posts M 9 1.2 tennis|l K -4.4 0 -4.4 1.15 .12*2,8.8|b w 0 1 8.8 .1 .05|l i -4 .1 -4 1 .02*17,.5|l i -4.4 .25 4.4 .25 .02*3,0,.25",
  "boxing_ring W 5.4 2 boxing|b B 0 0 5.4 .5 2.6|b w 0 .5 5.4 .06 2.6|l r -2.6 .5 -2.6 2 .16*2,5.2|l r -2.6 1 2.6 1 .05|l w -2.6 1.4 2.6 1.4 .05|l b -2.6 1.8 2.6 1.8 .05",
  "bleachers W 4 1.7 gym|b n 0 .35 4 .12 .4 .6|b n 0 .85 4 .12 .4|b n 0 1.35 4 .12 .4 -.5|l K -1.7 0 -1.7 1.3 .08*3,1.7",
  "wall_bars W 1.8 2.6 gym|b n -.8 0 .1 2.6 .1*3,.8|l t -.8 .3 .8 .3 .05*8,0,.3",
  "punch_bag W .8 2.4 gym|l K 0 1.8 0 2.6 .05|c r 0 .5 .5 1.3 .5|c k 0 1.6 .52 .14 .52",
  "lane_ropes T 4 .16 pool|o r -1.8 .06 .3 .16*5,.8|o w -1.4 .06 .3 .16*5,.8",
  "diving_board M 3.4 2.6 pool|l s -1.2 0 -1.2 2.4 .1*2,.6|l s -1.2 .4 -.6 .4 .05*4,0,.45|b b .3 1.7 3 .1 .6|l s -1.2 2.4 -.2 2.4 .06",
  "hurdle N 1.2 1 track|l s -.5 0 -.5 .95 .06*2,1|b r 0 .8 1.2 .16 .05|b w 0 .8 .4 .16 .06",
  // rooms of any country
  "sash_window H 1.4 1.7 home|b w 0 0 1.5 1.75 .12|b c 0 .12 1.2 1.5 .08 .04|b w 0 .8 1.3 .08 .06 .08|b w 0 .1 .06 1.5 .06 .08|b w 0 -.08 1.7 .1 .3",
  "wide_window H 2.8 1.5 office|b s 0 0 2.9 1.6 .12|b c 0 .1 2.7 1.4 .08 .04|b s -.45 .1 .06 1.4 .06 .08*2,.9",
  "panel_door W 1 2.1 home|b w 0 0 1.16 2.2 .1|b b 0 0 .96 2.08 .1 .04|b B -.22 1.15 .3 .7 .04 .1*2,.44|b B -.22 .25 .3 .7 .04 .1*2,.44|o y .38 1 .1 .1 .1 .12",
  "fireplace W 1.8 2.1 home|b x 0 0 1.7 1.2 .5|b k 0 .05 .9 .8 .1 .24|k o 0 .1 .5 .5 .2 .3|k L 0 .1 .26 .34 .2 .36|b w 0 1.2 2 .12 .6|b x 0 1.3 1 1.4 .36|c s -.7 1.32 .12 .3 .1|o y .7 1.45 .24 .28 .1",
  "radiator W 1.2 .7 home|b w -.5 .1 .1 .6 .12*10,.11|b w 0 .12 1.16 .06 .06",
  "couch W 2.1 .9 home|b b 0 .12 2 .4 .85|b B 0 .4 2 .5 .24 -.3|b B -1 .12 .24 .62 .85*2,2|b y -.5 .5 .4 .34 .14 0 8|l N -.9 0 -.9 .12 .08*2,1.8",
  "armchair W 1 1 home|b G 0 .12 .7 .4 .75|b D 0 .4 .8 .65 .22 -.26|b D -.42 .12 .2 .55 .75*2,.84",
  "book_case W 1.3 2 home school|b n 0 0 1.3 2 .32|b k 0 .1 1.16 1.8 .1 .13|b n 0 .5 1.2 .05 .34*4,0,.45|b r -.48 .56 .1 .3 .2 .06*2,.55|b b -.36 .56 .1 .34 .2 .06*2,.6|b y -.4 1 .1 .3 .2 .06*3,.3|b G -.2 1.45 .1 .3 .2 .06*3,.22|b r .1 .1 .1 .33 .2 .06*3,.14|b B -.45 .1 .1 .3 .2 .06*3,.14",
  "floor_lamp W .6 1.8 home|c K 0 0 .36 .05 .36|l K 0 0 0 1.5 .04|c L 0 1.4 .5 .34 .3",
  "house_plant W .8 1.3 home office|c x 0 0 .4 .36 .46|l G 0 .3 -.35 1 .1|l D 0 .3 .05 1.25 .1|l G 0 .3 .38 1 .1|l D 0 .3 -.15 1.1 .1|o G .2 .8 .3 .4|o D -.2 .75 .3 .4",
  "picture H .8 .6 home|b n 0 0 .84 .64 .05|b c 0 .06 .7 .5 .03 .03|g D -.1 .07 .5 .25 .03 .05|o y .2 .42 .12 .12 .03 .05",
  "round_clock H .5 .5|e k 0 .25 .5 .5 .08|e w 0 .25 .42 .42 .06 .04|l k 0 .25 0 .41 .03 .1|l k 0 .25 .11 .25 .03 .1",
  "pendant C .7 1|l K 0 0 0 -.8 .03|c L 0 -1.1 .6 .3 .2",
  "strip_light C 1.8 .3|b w 0 -.16 1.8 .1 .24|b Y 0 -.22 1.7 .07 .18",
  "double_bed W 1.8 1.2 bedroom|b n 0 .2 1.8 1 .1 -.5|b n 0 .1 1.8 .26 1.6|b w 0 .36 1.72 .2 1.5|b b 0 .4 1.76 .2 1 .4|b w -.42 .55 .6 .16 .36 -.3*2,.84",
  "wardrobe W 1.2 2.1 bedroom|b t 0 0 1.2 2.1 .6|b a -.29 .1 .54 1.9 .04 .3*2,.58|o K -.06 1 .06 .06 .06 .34*2,.12",
  "side_table W .5 .9 bedroom|b n 0 .1 .5 .45 .4|b N 0 .28 .4 .02 .02 .2|c a 0 .55 .14 .14 .08|c L 0 .68 .34 .22 .2",
  "worktop W 2.4 2.2 kitchen|b w 0 0 2.4 .85 .6|b i -.9 .1 .54 .66 .04 .31*4,.6|b K 0 .85 2.5 .06 .66|b w 0 1.55 2.4 .62 .34|b i -.9 1.6 .54 .52 .04 .18*4,.6|c s .75 .92 .06 .28 .06|l s .75 1.2 .95 1.15 .05|c r -.8 .92 .16 .2 .16*2,.24",
  "cooker W .65 1.4 kitchen|b w 0 0 .64 .88 .6|b k 0 .12 .5 .42 .04 .3|b s 0 .58 .5 .04 .06 .33|o k -.2 .72 .06 .06 .06 .32*4,.13|b k 0 .88 .64 .04 .6|c s -.14 .92 .26 .18 .26|b s 0 1.7 .7 .14 .5|b s 0 1.84 .26 .6 .3",
  "fridge W .75 1.8 kitchen|b s 0 0 .75 1.8 .65|b K 0 1.12 .75 .02 .66|b K -.28 1.25 .04 .4 .04 .35|b K -.28 .6 .04 .4 .04 .35|b y .15 1.4 .12 .12 .02 .34|b p -.02 1.3 .1 .1 .02 .34",
  "dining_table W 1.7 .8 kitchen home|b n 0 .7 1.7 .06 .8|l N -.75 0 -.75 .7 .07*2,1.5|b n -.5 .42 .4 .05 .4 .5*2,1|b n -.5 .42 .4 .55 .05 .7*2,1",
  "wash_unit W .9 2 bathroom|c w 0 0 .3 .75 .3|d w 0 .6 .7 .24|b s 0 1.15 .7 .8 .04 -.2|l s 0 .8 0 1 .05",
  "bath_tub W 1.7 .7 bathroom|b w 0 .1 1.7 .55 .75|b c 0 .6 1.5 .06 .6|l s .7 .6 .7 .95 .05|e k -.7 .08 .14 .14*2,1.4",
  "cafe_counter W 2.4 1.5 cafe|b n 0 0 2.4 1 .7|b N -.9 .1 .5 .8 .04 .36*4,.6|b a 0 1 2.5 .07 .8|b c -.6 1.07 1 .4 .5|o o -.9 1.2 .2 .14 .2 .1*4,.2|b k .8 1.07 .5 .34 .4|b C .8 1.16 .36 .2 .04 .21",
  "coffee_machine W .9 1.6 cafe|b n 0 0 1 .9 .6|b s 0 .9 .8 .6 .5|b k 0 1.05 .6 .22 .1 .24|b r 0 1.42 .82 .06 .52|c w -.16 1.02 .1 .1 .12 .3*2,.32",
  "booth W 2.4 1.3 diner|b r -.95 0 .5 .5 1|b r -1.15 .4 .16 .85 1|b r .95 0 .5 .5 1|b r 1.15 .4 .16 .85 1|c s 0 0 .1 .7 .1|b w 0 .7 1.1 .06 .9|c e -.2 .76 .08 .2 .08|c y -.08 .76 .08 .2 .08",
  "menu_board H 1.6 .9 cafe|b N 0 0 1.7 1 .06|b k 0 .06 1.56 .86 .04 .03|b w -.4 .7 .5 .04 .02 .06*2,.8|b i -.4 .52 .6 .03 .02 .06*2,.8|b i -.4 .38 .5 .03 .02 .06*2,.8|b i -.4 .24 .56 .03 .02 .06*2,.8",
  "bistro_set W 1.8 1.1 cafe|c K 0 0 .08 .72 .08|c a 0 .72 .8 .05 .8|b n -.7 .42 .4 .05 .4*2,1.4|l N -.88 .45 -.88 .95 .05|l N .88 .45 .88 .95 .05|l N -.7 0 -.7 .42 .06*2,1.4|c w .1 .77 .1 .1 .12",
  "shop_aisle W 2.2 1.9 shop|b g 0 0 2.2 1.9 .1 -.2|b w 0 .15 2.2 .05 .5*4,0,.45|b r -.95 .2 .2 .3 .2*4,.52|b y -.72 .2 .2 .26 .2*4,.52|b b -.95 .65 .2 .3 .2*5,.44|b G -.72 .65 .18 .24 .2*5,.44|b o -.95 1.1 .2 .28 .2*8,.27|c p -.95 1.55 .16 .24 .16*8,.27",
  "till W 1.3 1.3 shop|b s 0 0 1.4 .85 .6|b k 0 .85 1.5 .06 .66|b K .3 .9 .4 .2 .34|b C .3 1.12 .34 .24 .04|b k -.4 .9 .5 .03 .5",
  "locker_row W 2.1 1.9 school gym|b b -.84 0 .4 1.9 .45*5,.42|b B -.84 1.5 .24 .03 .02 .23*5,.42|b B -.84 1.4 .24 .03 .02 .23*5,.42|b w -.72 .9 .04 .14 .03 .24*5,.42",
  "white_board H 2.2 1.2 school office|b s 0 0 2.3 1.25 .05|b w 0 .06 2.16 1.12 .03 .03|l b -.8 .8 -.1 .8 .03 .05|l b -.8 .6 .2 .6 .03 .05|e r .6 .65 .4 .4 .02 .05|e w .6 .65 .3 .3 .02 .06|b s 0 -.04 2 .05 .14",
  "school_desks W 2.4 .9 school|b n -.8 .66 .7 .05 .5*3,.8|l K -1.1 0 -1.1 .66 .05*3,.8|l K -.5 0 -.5 .66 .05*3,.8|b b -.8 .4 .4 .05 .4 .5*3,.8|b b -.8 .5 .4 .34 .05 .7*3,.8",
  "desk_pair W 2.6 1.3 office|b a 0 .7 2.6 .06 .8|l g -1.2 0 -1.2 .7 .07*3,1.2|b k -.6 .82 .6 .38 .05 -.1*2,1.2|b c -.6 .86 .52 .3 .03 -.06*2,1.2|b k -.6 .76 .1 .1 .1 -.1*2,1.2|b K -.6 .35 .5 .6 .1 .6*2,1.2",
  "filing W .5 1.3 office|b g 0 0 .5 1.3 .5|b s 0 .06 .44 .36 .03 .25*3,0,.41|b k 0 .26 .16 .03 .03 .28*3,0,.41",
  "exam_couch W 1.9 1.7 clinic|b g 0 .5 1.8 .1 .7|b w 0 .6 1.8 .12 .68|b w -.7 .7 .44 .14 .5|l s -.8 0 -.8 .5 .06*2,1.6|l s 1.1 0 1.1 1.7 .04|b c 1.1 1.35 .16 .26 .06",
  "monitor_stand W .6 1.6 clinic|c K 0 0 .5 .06 .5|l s 0 0 0 1.2 .05|b w 0 1.1 .6 .44 .2|b k 0 1.15 .5 .34 .03 .11|l C -.2 1.3 -.05 1.3 .025 .14|l C -.05 1.3 0 1.42 .025 .14|l C 0 1.42 .06 1.22 .025 .14|l C .06 1.22 .2 1.3 .025 .14",
  "lab_bench W 2.4 1.5 lab|b w 0 0 2.4 .85 .7|b K 0 .85 2.5 .06 .76|k c -.8 .91 .3 .36|c c -.8 1.2 .1 .16 .1|c p -.35 .91 .12 .34 .12|c G -.15 .91 .12 .3 .12|b K .4 .91 .3 .06 .3|l K .5 .95 .4 1.35 .08|l k .4 1.4 .28 1.15 .08|o y .95 1.05 .26 .26",
  "control_panel W 2.4 1.7 space ship|b g 0 0 2.4 .8 .7|b K 0 .8 2.5 .3 .5 0|b k -.6 1.15 1 .55 .08 -.1|b C -.6 1.2 .9 .44 .04 -.05|b k .6 1.15 1 .55 .08 -.1|b B .6 1.2 .9 .44 .04 -.05|o e -1 .95 .09 .09 .09 .26*3,.2|o L -.3 .95 .09 .09 .09 .26*3,.2|o C .4 .95 .09 .09 .09 .26*4,.2",
  "hatch W 1.6 2.1 space ship|e s 0 1.05 1.7 2.1 .16|e g 0 1.05 1.4 1.8 .16 .05|e s 0 1.05 .5 .5 .1 .14|l K -.2 1.05 .2 1.05 .05 .2|l K 0 .85 0 1.25 .05 .2",
  "round_port H .9 .9 space ship|e s 0 .45 1 1 .12|e k 0 .45 .8 .8 .08 .06|o w .1 .6 .04 .04 .04 .1|o w -.2 .4 .03 .03 .03 .1|o w -.05 .25 .04 .04 .04 .1",
  "pipes H 3 .8 ship lab|l g -1.5 0 1.5 0 .14|l x -1.5 .3 1.5 .3 .1|l s -1.5 .6 1.5 .6 .12|e r .5 .3 .34 .34 .06 .1",
  "stage_curtain T 3 5 stage|b r -1.25 0 .5 5 .3*3,1|b R -.75 0 .5 5 .2*3,1",
  "spot_lights C 5 .8 stage|l K -2.5 -.1 2.5 -.1 .1|c k -1.8 -.6 .4 .4 .26*4,1.2|e Y -1.8 -.62 .3 .12 .3*4,1.2",
  "microphone W .5 1.5 stage|c k 0 0 .4 .04 .4|l K 0 0 0 1.4 .04|o k 0 1.5 .13 .16",
  "judge_desk W 3 1.9 court|b N 0 0 3 1.2 .8|b n -1 .15 .8 .9 .04 .41*3,1|b n 0 1.2 3.2 .1 .9|b R 0 1.3 .8 .9 .1 -.4",
  "seat_row W 2.6 .9 airport clinic|l K -1.2 .36 1.2 .36 .06|b b -.9 .4 .5 .07 .5*4,.6|b b -.9 .45 .5 .45 .07 -.24*4,.6|l K -1 0 -1 .36 .06*2,2",
  "work_bench W 2.2 1.9 workshop garage|b n 0 .8 2.2 .1 .7|l N -.95 0 -.95 .8 .12*2,1.9|b t 0 1.2 2 .8 .05 -.25|l K -.7 1.4 -.7 1.8 .05*4,.3|b r .5 1.4 .1 .4 .05 -.2|b r .7 .9 .5 .26 .3",
  "machine W 2.4 2 factory|b G 0 0 2.4 1.3 1|b D -.5 1.3 1 .7 .8|e K .6 1.5 .6 .6 .2|b k -.5 .5 .7 .5 .04 .5|o e .4 .9 .12 .12 .1 .5|o L .7 .9 .12 .12 .1 .5",
  "store_rack W 2.6 2.4 warehouse|l o -1.25 0 -1.25 2.4 .1*2,2.5|b b 0 .1 2.6 .08 .7*3,0,.8|b n -.7 .18 .8 .55 .6*2,1.3|b t -.6 .98 .9 .5 .6*2,1.2|b n -.4 1.78 1.2 .5 .6",
  "bank_vault W 2.2 2.4 bank|b g 0 0 2.4 2.5 .3|e s 0 1.2 2 2 .2 .2|e g 0 1.2 1.4 1.4 .1 .34|l K -.4 1.2 .4 1.2 .08 .44|l K 0 .8 0 1.6 .08 .44",
];
const num = (s: string | undefined, d: number) => { const v = Number(s); return s === undefined || s === "" || !Number.isFinite(v) ? d : v; };
function read(line: string): SetThing {
  const [head, ...rest] = line.split("|"), [id, band, w, h, ...tags] = head.split(" ");
  const solids = rest.flatMap((q) => { const [one, many] = q.split("*"), [s, c, x, y, sw, sh, d, z, r] = one.split(" "), [n, dx, dy] = (many ?? "1").split(","); return Array.from({ length: num(n, 1) }, (_, i): Solid => { const ox = i * num(dx, 0), oy = i * num(dy, 0), bar = s === "l"; return { s, c, x: num(x, 0) + ox, y: num(y, 0) + oy, w: num(sw, 1) + (bar ? ox : 0), h: num(sh, 1) + (bar ? oy : 0), d: num(d, s === "l" ? 0.1 : s === "b" || s === "g" ? num(sw, 1) * 0.5 : s === "e" ? 0.1 : s === "c" ? num(sw, 1) : Math.min(num(sw, 1), Math.abs(num(sh, 1)))), z: num(z, 0), r: num(r, 0) }; }); });
  return { id, band: band as SetThing["band"], w: num(w, 1), h: num(h, 1), tags, solids };
}
const lines = new Map(T.map((l) => [l.slice(0, l.indexOf(" ")), l])), made = new Map<string, SetThing>();
export const THING_IDS = [...lines.keys()];
/** a thing by its name, its solids read the first time it is asked for */
export function setThing(id: string): SetThing | undefined { let t = made.get(id); if (!t && lines.has(id)) made.set(id, (t = read(lines.get(id)!))); return t; }
