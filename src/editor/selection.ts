import { corners } from "../plan/model.ts";
import type { Plan, Point } from "../plan/model.ts";
import { extent } from "../plan/geometry/editing.ts";

export function selectionHitAllowed(scope: string, kind: string) {
  return scope === "all" ||
    (scope === "furniture" && ["item", "rotate", "resize", "resize-fixed"].includes(kind)) ||
    (scope === "structure" && ["room", "wall", "opening", "junction", "room-resize", "opening-resize"].includes(kind));
}

export function selectInBox(plan: Plan, scope: string, a: Point, b: Point) {
  const box = extent([a, b]);
  const contains = (q: Point) => q.x >= box.x && q.x <= box.x + box.width && q.y >= box.y && q.y <= box.y + box.height;
  return [
    ...(scope !== "structure" ? plan.items.filter((item) => corners(item).every(contains)).map((item) => item.id) : []),
    ...(scope !== "furniture" ? plan.walls.filter((wall) => contains(wall.a) && contains(wall.b)).map((wall) => wall.id) : []),
    ...(scope === "all" ? plan.dimensions.filter((d) => contains(d.a) && contains(d.b)).map((d) => d.id) : []),
  ];
}
