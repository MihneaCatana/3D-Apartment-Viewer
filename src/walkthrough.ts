import { inside, project, corners } from "./model.ts";
import type { Plan, Point, Room } from "./model.ts";
/** Eye-level movement uses a 180 mm body radius and permits passage through doors only. */
export function canWalk(p: Plan, q: Point, radius = 180) {
  if (p.rooms.length && !p.rooms.some((r) => inside(q, r.points))) return false;
  for (const w of p.walls) {
    const hit = project(q, w),
      length = Math.hypot(w.b.x - w.a.x, w.b.y - w.a.y);
    if (Math.hypot(q.x - hit.p.x, q.y - hit.p.y) >= w.thickness / 2 + radius)
      continue;
    if (
      !p.openings.some(
        (o) =>
          o.wallId === w.id &&
          o.kind === "door" &&
          Math.abs((hit.t - o.t) * length) < o.width / 2 - radius,
      )
    )
      return false;
  }
  for (const i of p.items) {
    const a = (-i.rotation * Math.PI) / 180,
      dx = q.x - i.x,
      dy = q.y - i.y;
    if (
      Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <
        i.variant.width / 2 + radius &&
      Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <
        i.variant.depth / 2 + radius
    )
      return false;
  }
  return true;
}
export function walkStart(p: Plan, r?: Room): Point | undefined {
  const rooms = r ? [r] : p.rooms;
  for (const room of rooms) {
    const xs = room.points.map((q) => q.x),
      ys = room.points.map((q) => q.y),
      minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    if (inside(center, room.points) && canWalk(p, center)) return center;
    for (let y = minY + 250; y < maxY; y += 250)
      for (let x = minX + 250; x < maxX; x += 250)
        if (inside({ x, y }, room.points) && canWalk(p, { x, y }))
          return { x, y };
  }
  if (!p.rooms.length) {
    const q = { x: 0, y: 0 };
    if (canWalk(p, q)) return q;
  }
}
