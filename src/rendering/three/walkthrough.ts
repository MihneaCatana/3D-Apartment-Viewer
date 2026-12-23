import { layer, wallMounted } from "../../plan/items/decor.ts";
import { inside, project } from "../../plan/model.ts";
import type { Plan, Point, Room } from "../../plan/model.ts";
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
    if (layer(i) !== 0) continue;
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

// Frame the main piece from a clear position on its front side. Keep the
// normal room spawn as a fallback for tight layouts and unfurnished rooms.
export function roomView(p: Plan, room?: Room) {
  const fallback = walkStart(p, room);
  if (!fallback) return;
  const space = room ?? p.rooms.find((r) => inside(fallback, r.points));
  const focus =
    (space &&
      p.items.find(
        (i) => inside(i, space.points) && i.appearance?.fixture === "sink",
      )) ||
    (space &&
      p.items
        .filter((i) => layer(i) === 0 && inside(i, space.points))
        .sort(
          (a, b) =>
            b.variant.width * b.variant.depth -
            a.variant.width * a.variant.depth,
        )[0]);
  if (!focus || !space)
    return { start: fallback, yaw: Math.PI / 4, pitch: -0.2 };
  const distance = Math.max(
    2100,
    focus.variant.depth * 0.55 + focus.variant.width * 1.12,
  );
  let start = fallback;
  search: for (const scale of [1, 0.85, 1.15, 0.7]) {
    for (const angle of [26, -26, 0, 45, -45, 65, -65]) {
      const direction = ((angle - focus.rotation) * Math.PI) / 180;
      const candidate = {
        x: focus.x + Math.sin(direction) * distance * scale,
        y: focus.y + Math.cos(direction) * distance * scale,
      };
      if (!inside(candidate, space.points) || !canWalk(p, candidate, 260))
        continue;
      start = candidate;
      break search;
    }
  }
  const dx = start.x - focus.x,
    dy = start.y - focus.y;
  const hasArt = p.items.some((i) => wallMounted(i) && inside(i, space.points));
  const height =
    focus.typeId === "wardrobe" ||
    ["fridge", "shelf", "rack"].includes(focus.shape)
      ? 1000
      : hasArt
        ? focus.appearance?.fixture === "sink"
          ? 1020
          : 780
        : 590;
  return {
    start,
    yaw: Math.atan2(dx, dy),
    pitch: -Math.atan2(1650 - height, Math.hypot(dx, dy)),
  };
}
