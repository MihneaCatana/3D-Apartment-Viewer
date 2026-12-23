import type { Item } from "../model.ts";

export const decorShapes = [
  "rug",
  "round-rug",
  "print",
  "clock",
  "plant",
  "floor-lamp",
];
export const isRug = (i: Item) => i.shape === "rug" || i.shape === "round-rug";
export const wallMounted = (i: Item) =>
  i.shape === "print" || i.shape === "clock";
export const layer = (i: Item) => (isRug(i) ? -1 : wallMounted(i) ? 1 : 0);

// Two rugs at the same elevation would flicker. Keep tall pieces clear of frames.
export function shareSpace(a: Item, b: Item) {
  if (isRug(a) || isRug(b)) return isRug(a) !== isRug(b);
  const low = [
    "sofa",
    "table",
    "chair",
    "toilet",
    "basin",
    "bathtub",
    "counter",
  ];
  return (
    (wallMounted(a) && low.includes(b.shape)) ||
    (wallMounted(b) && low.includes(a.shape))
  );
}
