import type { FpScene, FpVerb } from "./types";

/**
 * One small scene per verb (and per cloth cover), for the contact sheet (scripts/sheet-fp.ts) and the checks
 * (scripts/check-fp.ts): what a director would write for "POV: you pour the cha", with the moment worth a still.
 */
type Sample = { scene: FpScene; at: number; label: string };
const S = (label: string, at: number, scene: Omit<FpScene, "sec" | "keys"> & { sec?: number; keys?: FpScene["keys"] }): Sample => ({ label, at, scene: { sec: 3, keys: [], ...scene } });

export const VERB_SAMPLES: Record<FpVerb, Sample> = {
  pick_up: S("pick up · cha cup", 1.6, { props: [{ id: "cup", kind: "cup", x: 600, y: 1300, state: { level: 0.8, liquid: "milk_tea" } }, { id: "tin", kind: "tea_tin", x: 250, y: 1150 }], keys: [{ t: 0.15, d: 0.5, verb: "pick_up", hand: "R", on: "cup" }] }),
  put_down: S("put down · glass on board", 2.2, { props: [{ id: "glass", kind: "tea_glass", x: 760, y: 1450, state: { level: 0.7, liquid: "tea" } }, { id: "board", kind: "board", x: 420, y: 1250 }], keys: [{ t: 0.05, d: 0.4, verb: "pick_up", hand: "R", on: "glass" }, { t: 0.5, d: 0.45, verb: "put_down", hand: "R", on: "glass", to: "board" }] }),
  pour: S("pour · kettle into cup", 1.7, { props: [{ id: "cup", kind: "cup", x: 470, y: 1400, state: { level: 0.2, liquid: "milk_tea" } }, { id: "kettle", kind: "kettle", x: 820, y: 1150, state: { liquid: "tea" } }], keys: [{ t: 0.05, d: 0.85, verb: "pour", hand: "R", with: "kettle", on: "cup" }] }),
  stir: S("stir · spoon in hari", 1.9, { props: [{ id: "pot", kind: "hari", x: 520, y: 1350, state: { level: 0.7, liquid: "milk_tea" } }, { id: "spoon", kind: "spoon", x: 850, y: 1550 }], keys: [{ t: 0.05, d: 0.9, verb: "stir", hand: "R", with: "spoon", on: "pot" }] }),
  cut: S("cut · knife and claw", 1.75, { props: [{ id: "board", kind: "board", x: 540, y: 1430 }, { id: "aloo", kind: "potato", x: 540, y: 1340, scale: 1.4, variant: 3 }, { id: "knife", kind: "knife", x: 880, y: 1650 }], keys: [{ t: 0.05, d: 0.9, verb: "cut", hand: "R", with: "knife", on: "aloo" }] }),
  write: S("write · khata", 1.9, { props: [{ id: "khata", kind: "notebook", x: 540, y: 1500 }, { id: "pen", kind: "pen", x: 900, y: 1620 }], keys: [{ t: 0.05, d: 0.9, verb: "write", hand: "R", with: "pen", on: "khata", text: "আমার সোনার বাংলা" }] }),
  type: S("type · laptop", 1.5, { props: [{ id: "laptop", kind: "laptop", x: 540, y: 1560 }], keys: [{ t: 0.05, d: 0.9, verb: "type", hand: "both", on: "laptop" }] }),
  swipe: S("swipe · phone feed", 1.5, { props: [{ id: "phone", kind: "phone", x: 300, y: 1500 }], keys: [{ t: 0.05, d: 0.9, verb: "swipe", hand: "R", on: "phone" }] }),
  open_door: S("open door · lever", 2.2, { surface: "door", props: [{ id: "door", kind: "door" }], keys: [{ t: 0.05, d: 0.85, verb: "open_door", hand: "R", on: "door" }] }),
  open_box: S("open box · tin trunk", 1.9, { props: [{ id: "trunk", kind: "trunk", x: 540, y: 1450 }], keys: [{ t: 0.05, d: 0.8, verb: "open_box", hand: "both", on: "trunk" }] }),
  knock: S("knock · kada door", 0.9, { surface: "door", props: [{ id: "door", kind: "door", variant: 3 }], keys: [{ t: 0.05, d: 0.8, verb: "knock", hand: "R", on: "door" }] }),
  wave: S("wave · hello", 1.2, { props: [{ id: "cup", kind: "cup", x: 300, y: 1450 }], keys: [{ t: 0.05, d: 0.9, verb: "wave", hand: "R" }] }),
  point: S("point · at the slate", 1.4, { props: [{ id: "slate", kind: "slate", x: 540, y: 1200, state: { text: "অ আ ক খ", ink: 1 } }], keys: [{ t: 0.1, d: 0.8, verb: "point", hand: "R", on: "slate.page" }] }),
  count_money: S("count money · taka", 2.0, { props: [{ id: "taka", kind: "money", x: 460, y: 1420 }], keys: [{ t: 0.05, d: 0.9, verb: "count_money", hand: "both", on: "taka", n: 5 }] }),
  tie: S("tie · gamchha knot", 1.6, { props: [{ id: "gamchha", kind: "gamchha", x: 540, y: 1450 }], keys: [{ t: 0.05, d: 0.9, verb: "tie", hand: "both", on: "gamchha" }] }),
  fold: S("fold · shirt", 1.7, { props: [{ id: "shirt", kind: "shirt", x: 540, y: 1550, state: { fold: 1 } }], keys: [{ t: 0.05, d: 0.9, verb: "fold", hand: "both", on: "shirt" }] }),
  wash: S("wash · steel basin", 1.6, { props: [{ id: "basin", kind: "basin", x: 540, y: 1450 }], keys: [{ t: 0.05, d: 0.9, verb: "wash", hand: "both", on: "basin" }] }),
  peel: S("peel · aloo", 1.6, { props: [{ id: "aloo", kind: "potato", x: 260, y: 1500 }, { id: "peeler", kind: "peeler", x: 850, y: 1600 }], keys: [{ t: 0.05, d: 0.9, verb: "peel", hand: "R", with: "peeler", on: "aloo" }] }),
  press: S("press · switchboard", 1.5, { surface: "door", props: [{ id: "switch", kind: "button", x: 540, y: 1100 }], keys: [{ t: 0.1, d: 0.6, verb: "press", hand: "R", on: "switch.b2" }] }),
  turn_page: S("turn page · book", 1.4, { props: [{ id: "book", kind: "book", x: 540, y: 1520 }], keys: [{ t: 0.05, d: 0.8, verb: "turn_page", hand: "both", on: "book" }] }),
  wipe: S("wipe · gamchha (smear)", 1.7, { props: [{ id: "board", kind: "board", x: 540, y: 1350, scale: 1.3 }, { id: "gamchha", kind: "gamchha", x: 850, y: 1650, scale: 0.7 }], keys: [{ t: 0.05, d: 0.9, verb: "wipe", hand: "R", with: "gamchha", on: "board" }] }),
};

/** The three cover beats on cloth, each at its covering moment and on its result. */
export const CLOTH_SAMPLES: Sample[] = [
  S("smear · fold the shirt (cover)", 1.35, { props: [{ id: "shirt", kind: "shirt", x: 540, y: 1550 }], cloth: [{ action: "fold", on: "shirt", t: 0.1, d: 0.6 }] }),
  S("smear · result: folded", 2.8, { props: [{ id: "shirt", kind: "shirt", x: 540, y: 1550 }], cloth: [{ action: "fold", on: "shirt", t: 0.1, d: 0.6 }] }),
  S("smear · wipe the board", 1.5, { props: [{ id: "board", kind: "board", x: 540, y: 1350, scale: 1.3 }], cloth: [{ action: "wipe", t: 0.05, d: 0.85 }] }),
  S("loop · knot the gamchha", 1.4, { props: [{ id: "g", kind: "gamchha", x: 540, y: 1450 }], cloth: [{ action: "knot", on: "g", t: 0.05, d: 0.9, loop_frames: 8 }] }),
  S("loop · saree pleats", 1.6, { props: [{ id: "s", kind: "saree", x: 540, y: 1450 }], cloth: [{ action: "pleat", on: "s", t: 0.05, d: 0.9 }] }),
  S("loop · result: knotted", 2.95, { props: [{ id: "g", kind: "gamchha", x: 540, y: 1450 }], cloth: [{ action: "knot", on: "g", t: 0.05, d: 0.9 }] }),
  S("cutaway · hang (4 s)", 2.4, { sec: 5, props: [{ id: "g", kind: "gamchha", x: 540, y: 1450 }], cloth: [{ action: "hang", on: "g", t: 0.05, d: 0.9 }] }),
  S("cutaway · long fold → result", 4.9, { sec: 6, props: [{ id: "shirt", kind: "shirt", x: 540, y: 1550 }], cloth: [{ action: "fold", on: "shirt", t: 0.05, d: 0.9, cover: "smear" }] }),
  S("tie_tie · lungi (adult POV)", 1.6, { surface: "lap", props: [{ id: "lungi", kind: "lungi" }], cloth: [{ action: "tie_tie", on: "lungi", t: 0.05, d: 0.9 }] }),
];
