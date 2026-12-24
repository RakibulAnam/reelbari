import { dome, ellipse, line, rrect, trap } from "../geom";
import type { Prim } from "../types";
import { dark, light } from "../vary";
import type { Builder } from "./vessels";

/**
 * THINGS OF ANY COUNTRY, one line each: `id|colours of its own, one per reel|where a hand takes it|marks`. A mark is
 * `shape colour x y w h r`, x from the middle, y up from the foot (e: its middle; l: from x y to w h, r thick).
 *   b board with corners r · e round · t a board narrower above (r: top against foot, in hundredths) · d half round · l line
 * Colours: 0 its own, 1 darker, 2 lighter, or one of INK. No names, no signs, no marks of a maker.
 */
const INK: Record<string, string> = { w: "#fbf6ea", k: "#2a2a34", g: "#9aa2ae", G: "#5f6875", s: "#d5dae0", o: "#d8a253", O: "#a8702f", r: "#cf3f36", y: "#f0bd38", n: "#5a9a4a", N: "#37703a", b: "#3f78b8", c: "#bfe2f2", p: "#e79ab0", f: "#f58a2c" };
const T = `
pizza_box|#cf3f36 #3a8a5a #d8a253 #3f78b8|0 14|b w 0 0 170 26 3;b 0 0 0 170 9 2;l 1 -80 26 80 26 3
pizza_slice|#f0bd38 #f3c95a #e9ae3a|0 6|t 0 0 8 6 78 1100;b O 0 82 76 13 6;e r -9 60 17 15;e r 12 70 15 13;e r 2 36 14 13;e N 14 50 7 5
burger|#d8a253 #c98a3c #e0b060|0 30|b O 0 2 86 17 8;b k 0 18 90 12 6;b y 0 28 92 6 2;b n 0 33 96 8 4;d 0 0 40 90 36;l w -20 62 -14 65 3;l w 6 68 12 68 3;l w 24 60 30 57 3
sandwich|#e8c98a #d8ac66 #f0dcae|0 24|b 1 0 2 96 13 4;b n 0 14 102 8 4;b r 0 21 94 7 3;b y 0 27 98 6 2;b 0 0 32 96 14 5
pie|#d8a253 #c88a44 #e0b46c|0 12|t s 0 0 88 18 124;d 0 0 16 110 26;l 1 -30 22 -14 38 4;l 1 -2 22 10 41 4;l 1 28 22 34 33 4
pancakes|#e0aa58 #d49a48 #ecbf74|0 8|b w 0 0 126 8 4;b 0 0 8 92 13 6;b 1 0 20 96 13 6;b 0 4 32 92 13 6;b y 2 45 24 10 3;b O -30 30 9 18 4
cereal_box|#e8703a #3f78b8 #3a8a5a #cf3f36|0 60|b 0 0 0 84 120 3;b 1 0 0 84 14 2;e w 0 62 58 44;e y -10 64 14 14;e y 9 58 14 14;e y 4 72 12 12;b 2 0 102 64 9 3
takeaway_cup|#a8702f #37703a #cf3f36 #4a4a58|0 40|t w 0 0 40 84 138;t 0 0 24 44 32 116;b k 0 82 60 10 4;b k 0 91 48 6 3
lunch_box|#3f78b8 #cf3f36 #3a8a5a #e79ab0|0 82|b 0 0 0 116 70 12;b 1 0 40 116 6 0;b s 0 36 18 15 3;l 1 -24 70 -24 82 6;l 1 24 70 24 82 6;l 1 -24 82 24 82 7
toaster|#cfd5dc #cf3f36 #8fc3b5 #e8d8b0|0 40|b k 0 0 104 7 2;b 0 0 5 116 66 16;b 1 0 5 116 13 6;b k 0 66 80 6 2;b o -20 68 30 16 5;b o 20 68 30 16 5;b k 62 36 10 9 3
microwave|#d8dce2 #3a3d49 #f0ece2|0 40|b 0 0 0 190 104 6;b k -24 14 124 76 4;b G -24 24 100 54 3;b s 64 66 34 16 2;e s 64 46 16 16;e s 64 24 16 16
vacuum|#cf3f36 #3f78b8 #6a4a8a #3a8a5a|34 214|b k -14 0 84 18 7;l G -14 16 34 214 8;b 0 -2 24 50 88 18;b 2 -2 58 30 40 10;l k 24 200 42 220 10
skateboard|#cf3f36 #3f78b8 #f0bd38 #37a08a|0 26|e w -52 9 17 17;e w 52 9 17 17;b G -52 14 14 9 2;b G 52 14 14 9 2;b 0 0 21 176 9 5;l 0 -86 26 -102 36 9;l 0 86 26 102 36 9
surfboard|#f0bd38 #4ab0c8 #e8703a #e79ab0|0 170|e 0 0 170 92 340;b w 0 20 9 300 4;e 2 0 262 60 92;e 1 0 62 58 70
basketball|#e07a30 #d56a24 #e88a40|0 38|e 0 0 38 76 76;l k -37 38 37 38 3;l k 0 1 0 75 3;l k -26 12 -17 38 3;l k -17 38 -26 64 3;l k 26 12 17 38 3;l k 17 38 26 64 3
baseball_bat|#d8a868 #b98042 #3a3a46 #c8b088|0 34|e 1 0 5 22 11;l 0 0 8 0 80 11;t 0 0 74 12 100 230;e 0 0 174 28 14;b k 0 12 14 44 5
tennis_racket|#cf3f36 #3f78b8 #2a2a34 #3a8a5a|0 26|b k 0 0 14 56 5;l 0 0 54 -17 92 7;l 0 0 54 17 92 7;e 0 0 138 84 104;e w 0 138 68 88;l g -22 100 -22 176 2;l g 0 94 0 182 2;l g 22 100 22 176 2;l g -33 118 33 118 2;l g -34 138 34 138 2;l g -33 158 33 158 2
rugby_ball|#a8602f #fbf6ea #8a4a2a #d88a4a|0 26|e 0 0 27 92 54;l w -15 27 15 27 4;l w -8 21 -8 33 3;l w 0 21 0 33 3;l w 8 21 8 33 3
golf_club|#2a2a34 #3f78b8 #cf3f36|0 196|l s 0 8 0 170 5;b 0 0 166 11 44 5;b g 12 0 36 15 7
sleeping_bag|#3f78b8 #37703a #cf3f36 #e8703a|0 40|e 1 -56 34 34 66;b 0 0 1 116 66 14;e 0 58 34 34 66;e 1 58 34 17 34;b k -24 0 9 68 3;b k 24 0 9 68 3
sledge|#cf3f36 #b98042 #3f78b8 #3a8a5a|60 60|l G -88 4 74 4 7;l G 74 4 96 26 7;l O -54 6 -54 30 7;l O 40 6 40 30 7;b 0 -6 30 164 11 4;l k 78 34 60 60 3
pumpkin|#ec8a2e #e0741e #f0a04a|0 90|e 1 -34 40 54 76;e 1 34 40 54 76;e 0 0 41 66 82;b N 0 78 11 21 4;l 1 -16 10 -19 70 3;l 1 16 10 19 70 3
party_hat|#e79ab0 #4ab0c8 #f0bd38 #9a6ac0|0 40|t 0 0 0 78 104 4;e w 0 106 20 20;e y -14 22 13 13;e w 12 40 12 12;e y -3 62 10 10;b 1 0 0 80 8 3
trolley|#cf3f36 #3f78b8 #3a8a5a #e8703a|-84 172|e k -44 11 22 22;e k 52 11 22 22;l G -48 24 56 24 6;l G -48 24 -60 70 6;l 0 -84 172 -56 70 8;t s 6 70 116 88 126;l g -62 92 74 92 3;l g -66 114 78 114 3;l g -30 70 -38 158 3;l g 6 70 6 158 3;l g 42 70 50 158 3;b 0 6 152 150 8 3
game_controller|#3a3d49 #fbf6ea #3f78b8 #cf3f36|0 34|e 0 -36 24 40 48;e 0 36 24 40 48;b 0 0 18 96 38 16;b g -26 32 20 6 2;b g -26 29 6 13 2;e y 30 42 9 9;e r 22 34 9 9;e g -10 24 15 15;e g 10 24 15 15
skis|#cf3f36 #3f78b8 #37a08a #f0bd38|0 120|b 0 -13 8 15 250 7;b 1 13 8 15 250 7;b k -13 96 19 34 4;b k 13 96 19 34 4;e 2 -13 252 15 26;e 2 13 252 15 26
trophy|#f0bd38 #e0ab2c #d5dae0|0 40|b O 0 0 62 20 3;b 1 0 20 36 8 2;b 0 0 26 11 26 2;l 0 -34 98 -50 86 6;l 0 -50 86 -26 62 6;l 0 34 98 50 86 6;l 0 50 86 26 62 6;t 0 0 50 26 58 254;b 2 -12 66 9 34 4;e 1 0 108 66 9
swim_ring|#cf3f36 #4ab0c8 #f0bd38 #e79ab0|0 98|e 0 0 52 104 104;b w 0 80 24 24 4;b w 0 0 24 24 4;b w -40 40 24 24 4;b w 40 40 24 24 4;e c 0 52 50 50
ticket|#f3d58a #a8d5c8 #f0b0a0 #c8c4ec|0 20|b 0 0 0 104 44 5;l 1 26 4 26 40 3;b 1 -14 28 52 6 2;b 1 -20 16 40 5 2;b 1 38 10 12 24 1
whistle|#d5dae0 #f0bd38 #cf3f36 #3a3d49|0 24|e 0 -12 20 40 40;b 0 18 22 50 17 4;b k 4 32 13 7 1;e 1 -12 20 17 17;l k -30 30 -44 52 3
clipboard|#a8702f #3a3d49 #3f78b8|-34 50|b 0 0 0 92 124 6;b w 0 6 78 104 2;b s 0 112 40 17 4;l g -28 88 28 88 3;l g -28 70 28 70 3;l g -28 52 20 52 3;l g -28 34 24 34 3
bin_bag|#2f3140 #3a5a48 #4a4a58|0 92|e 0 0 42 100 84;t 0 0 74 34 20 60;l r -13 88 13 88 6;t 0 0 90 14 18 230;l 2 -26 50 -18 26 4;l 2 14 60 24 32 4
garden_hose|#3a8a4a #e8a03a #3f78b8|60 34|e 0 0 46 100 92;e 1 0 46 78 70;e 0 0 46 64 56;e w 0 46 38 32;l 0 40 14 70 34 10;b y 78 34 24 12 3
tent|#e8703a #3f78b8 #3a8a5a #f0bd38|0 90|t 0 0 0 260 180 6;t 1 0 0 92 126 4;l 2 0 180 0 126 4;l G -130 0 -160 0 4;l G 130 0 160 0 4
campfire|#f58a2c #f07a24 #f8a040|0 10|l O -50 6 40 22 15;l O 50 6 -40 22 15;t 0 0 14 62 82 8;t y 2 14 36 50 10;e g -56 6 22 14;e g 56 6 22 14;e g 0 4 24 13
air_tank|#f0bd38 #d5dae0 #cf3f36 #3f78b8|0 104|b 0 0 0 52 124 24;b 1 0 28 54 9 2;b 1 0 82 54 9 2;b G 0 122 15 16 3;b k 13 130 21 9 3;l k 22 134 48 88 6;e k 48 84 20 17
diving_mask|#2f6fb8 #2a2a34 #f0bd38 #e79ab0|0 26|b k 0 14 140 13 6;b 0 0 2 98 50 20;b c 0 9 82 35 14;b 1 0 0 19 22 7;l 0 54 6 60 92 9
space_helmet|#e8703a #3f78b8 #cf3f36 #37a08a|0 10|e w 0 66 122 122;e c 9 68 90 84;b s 0 0 100 18 7;b 0 0 6 100 5 2;e w 30 88 17 23;b G -60 54 11 30 5
harness|#e8703a #cf3f36 #f0bd38 #3f78b8|0 90|l 0 -34 108 -22 42 10;l 0 34 108 22 42 10;l 0 -30 78 30 78 9;b 1 0 36 88 13 5;l 0 -26 38 -34 2 9;l 0 26 38 34 2 9;b s 0 70 16 20 6
telescope|#d8a24a #3f5a8a #a83a34 #3a3d49|0 118|l O 0 100 -44 0 8;l O 0 100 44 0 8;l O 0 100 4 0 8;l 0 -58 88 34 134 24;l 1 34 134 70 152 32;l k -74 80 -58 88 13
test_tube|#5ab87a #9a6ac0 #4ab0c8 #e79ab0|0 60|b c 0 0 25 100 12;b 0 0 2 19 48 9;e 2 -4 40 6 6;e 2 3 28 5 5;b s 0 96 33 7 3
flippers|#f0bd38 #2f6fb8 #e8703a #2a2a34|0 110|t 0 -26 0 50 84 50;t 0 26 0 50 84 50;b 1 -26 78 28 38 11;b 1 26 78 28 38 11;l 1 -34 8 -30 70 4;l 1 34 8 30 70 4`;
const rows = new Map(T.trim().split("\n").map((l) => { const [id, own, grip, marks] = l.split("|"); return [id, { own: own.split(" "), grip: grip.split(" ").map(Number), marks: marks.split(";").map((m) => m.split(" ")) }] as const; }));
const build = (id: string): Builder => (v) => {
  const q = rows.get(id)!, own = v.main("c", q.own), k = v.n("k", 0.94, 1.06), prims: Prim[] = []; let x0 = 0, x1 = 0, top = 0;
  for (const [s, c, ...n] of q.marks) {
    const [x, y, w, h, r = 0] = n.map((a, i) => (i === 4 ? Number(a) : Number(a) * k)), col = c === "0" ? own : c === "1" ? dark(own, 0.18) : c === "2" ? light(own, 0.25) : INK[c], o = { role: prims.length ? ("detail" as const) : ("body" as const) };
    if (s === "l") { prims.push(line([[x, -y], [w, -h]], col, r, o)); x0 = Math.min(x0, x, w); x1 = Math.max(x1, x, w); top = Math.max(top, y, h); continue; }
    prims.push(s === "e" ? ellipse(x, -y, w / 2, h / 2, col, o) : s === "d" ? dome(x, -y, w, h, col, false, o) : s === "t" ? trap(x, -y, w, (w * r) / 100, h, col, o) : rrect(x - w / 2, -y - h, w, h, r, col, o));
    const half = (w / 2) * (s === "t" ? Math.max(1, r / 100) : 1); x0 = Math.min(x0, x - half); x1 = Math.max(x1, x + half); top = Math.max(top, s === "e" ? y + h / 2 : y + h);
  }
  return { prims, w: Math.max(-x0, x1) * 2, h: top, sockets: { grip: { x: q.grip[0] * k, y: -q.grip[1] * k }, top: { x: 0, y: -top } } };
};
export const WORLD: Record<string, Builder> = Object.fromEntries([...rows.keys()].map((id) => [id, build(id)]));
