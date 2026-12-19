/**
 * The rig's body measures (stage pixels), in a module of their own with no imports, so the look and drawing code can
 * read them without importing the rig (rig.tsx imports the look code: reading DIM from it made an import cycle).
 */
export const DIM = { headR: 74, neck: 12, torso: 162, upper: 80, fore: 76, thigh: 104, shin: 104, foot: 16, arm: 30, leg: 38 };
