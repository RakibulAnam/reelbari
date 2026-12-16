/**
 * Props drawn WELL in the drawing vocabulary: what the creature and prop designer is shown (as few-shot
 * examples), what scripts/prop-sheet.ts and scripts/check-stage.ts hold the renderer to, and what a prop that
 * nobody managed to design falls back to when its name matches. Compact on purpose: a pattern, a clipped label
 * and a repeat do the work that twenty loose rectangles never did.
 */
export const PROP_EXAMPLES = [
  { id: "football", what: "a black and white football", height: 0.3, motion: "roll",
    parts: [{ shape: "ellipse", role: "body", x: 50, y: 53, w: 92, h: 92, color: "#f6f2e8", pattern: "patches", color2: "#1d1c24" }] },
  { id: "cola-cans", what: "three red cola cans stacked in a pyramid", height: 0.42, motion: "still", repeat: { count: 3, layout: "pyramid" },
    parts: [
      { shape: "cylinder", role: "body", x: 50, y: 54, w: 46, h: 90, color: "#d8262c", color2: "#c5c9d2" },
      { shape: "rect", role: "detail", clip: true, x: 50, y: 56, w: 46, h: 30, color: "#f6f0e4" },
      { shape: "text", role: "detail", clip: true, x: 50, y: 56, w: 38, h: 18, color: "#d8262c", text: "কোলা" },
      { shape: "ellipse", role: "detail", x: 50, y: 15, w: 14, h: 4, color: "#8b909c" },
    ] },
  { id: "gift-box", what: "a red gift box with a yellow ribbon bow", height: 0.35, motion: "still",
    parts: [
      { shape: "rect", role: "body", x: 50, y: 70, w: 64, h: 56, round: 0.1, color: "#e23d4f", pattern: "ribbon", color2: "#ffd23f" },
      { shape: "rect", role: "body", x: 50, y: 38, w: 74, h: 16, round: 0.25, color: "#c92d40" },
      { shape: "rect", role: "detail", clip: true, x: 50, y: 38, w: 11, h: 16, color: "#ffd23f" },
      { shape: "lens", role: "detail", x: 35, y: 22, w: 30, h: 16, rot: 20, color: "#ffd23f" },
      { shape: "lens", role: "detail", x: 65, y: 22, w: 30, h: 16, rot: -20, color: "#ffd23f" },
      { shape: "round", role: "detail", x: 50, y: 25, w: 12, h: 12, color: "#f0b000" },
    ] },
  { id: "cooking-pot", what: "a steel cooking pot (dekchi) with a lid", height: 0.4, motion: "still",
    parts: [
      { shape: "ring", role: "detail", x: 10, y: 58, w: 16, h: 12, thick: 3.5, color: "#3a3d46" },
      { shape: "ring", role: "detail", x: 90, y: 58, w: 16, h: 12, thick: 3.5, color: "#3a3d46" },
      { shape: "round", role: "body", x: 50, y: 73, w: 74, h: 54, round: 0.45, color: "#9aa4ae" },
      { shape: "rect", role: "detail", clip: true, x: 50, y: 95, w: 74, h: 12, color: "#5d6670" },
      { shape: "dome", role: "body", x: 50, y: 37, w: 70, h: 14, color: "#b4bcc5" },
      { shape: "capsule", role: "detail", x: 50, y: 46, w: 82, h: 8, color: "#c9d0d8" },
      { shape: "ellipse", role: "detail", x: 50, y: 27, w: 14, h: 9, color: "#3a3d46" },
    ] },
  { id: "hilsa", what: "a silver hilsa fish", height: 0.26, motion: "still",
    parts: [
      { shape: "triangle", role: "detail", x: 88, y: 76, w: 34, h: 22, rot: -90, color: "#7f93aa" },
      { shape: "triangle", role: "detail", x: 46, y: 55, w: 26, h: 14, color: "#7f93aa" },
      { shape: "lens", role: "body", x: 44, y: 76, w: 80, h: 22, color: "#b9c8d6", pattern: "scales", color2: "#8195ab", count: 7 },
      { shape: "ellipse", role: "detail", clip: true, x: 44, y: 91, w: 80, h: 18, color: "#eef3f6" },
      { shape: "arc", role: "detail", x: 23, y: 76, w: 20, h: 6, rot: -90, color: "#6c8097", thick: 1.6 },
      { shape: "ellipse", role: "detail", x: 14, y: 73, w: 7, h: 7, color: "#ffffff" },
      { shape: "ellipse", role: "detail", x: 13.5, y: 73, w: 3.2, h: 3.2, color: "#15161c" },
    ] },
  { id: "phone", what: "a black smartphone with a lit screen", height: 0.26, motion: "still",
    parts: [
      { shape: "round", role: "body", x: 50, y: 53, w: 48, h: 92, round: 0.3, color: "#23262f", pattern: "screen", color2: "#62c9f2" },
      { shape: "round", role: "detail", x: 39, y: 34, w: 8, h: 8, color: "#ffd23f" },
      { shape: "round", role: "detail", x: 50, y: 34, w: 8, h: 8, color: "#ff6b6b" },
      { shape: "round", role: "detail", x: 61, y: 34, w: 8, h: 8, color: "#58d68d" },
      { shape: "capsule", role: "detail", x: 50, y: 82, w: 16, h: 2.4, color: "#ffffff" },
    ] },
  { id: "cricket-bat", what: "a wooden cricket bat with a blue grip", height: 0.5, motion: "still",
    parts: [
      { shape: "capsule", role: "body", x: 50, y: 20, w: 9, h: 36, color: "#2f62c8", pattern: "bands", color2: "#1c3f8c", count: 5 },
      { shape: "trapezoid", role: "body", x: 50, y: 39, w: 26, h: 12, taper: 0.4, color: "#e4c28a" },
      { shape: "round", role: "body", x: 50, y: 70, w: 26, h: 56, round: 0.35, color: "#e4c28a" },
      { shape: "line", role: "detail", x: 50, y: 68, w: 2, h: 46, color: "#c39a5d" },
    ] },
  { id: "tea-cup", what: "a cup of milk tea on a saucer", height: 0.2, motion: "still",
    parts: [
      { shape: "ellipse", role: "detail", x: 48, y: 91, w: 92, h: 14, color: "#e9e1cf" },
      { shape: "ring", role: "detail", x: 82, y: 52, w: 30, h: 34, thick: 7, color: "#f3ecdd" },
      { shape: "trapezoid", role: "body", x: 46, y: 56, w: 64, h: 66, taper: 1.35, round: 0.3, color: "#f3ecdd", pattern: "band", color2: "#d9534f" },
      { shape: "ellipse", role: "detail", x: 46, y: 26, w: 60, h: 11, color: "#b8763a" },
    ] },
] as const;
