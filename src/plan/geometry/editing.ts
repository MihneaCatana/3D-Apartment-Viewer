import {assertFixedRooms,roomLocked} from "./room-locks.ts";
import {
  clone,
  equal,
  inside,
  corners,
  distance,
  project,
  normalizeWalls,
  validatePlan,
  validOpening,
  uid,
  PlannerError,
} from "../model.ts";
import type { Plan, Point, Item } from "../model.ts";
import { servicePosition } from '../services.ts';

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";
export const handles: Record<Handle, [number, number]> = {
  nw: [-1, -1],
  n: [0, -1],
  ne: [1, -1],
  e: [1, 0],
  se: [1, 1],
  s: [0, 1],
  sw: [-1, 1],
  w: [-1, 0],
};
export function extent(points: Point[]) {
  const x = Math.min(...points.map((p) => p.x)),
    y = Math.min(...points.map((p) => p.y));
  return {
    x,
    y,
    width: Math.max(...points.map((p) => p.x)) - x,
    height: Math.max(...points.map((p) => p.y)) - y,
  };
}
function boundaryWall(p: Plan, roomId: string, wallId: string) {
  const r = p.rooms.find((r) => r.id === roomId),
    w = p.walls.find((w) => w.id === wallId);
  return (
    !!r &&
    !!w &&
    r.points.some((a, i) => {
      const b = r.points[(i + 1) % r.points.length];
      return (
        (equal(a, w.a) && equal(b, w.b)) || (equal(a, w.b) && equal(b, w.a))
      );
    })
  );
}
/** Apply a junction edit to every connected wall and room in one transaction. */
function transformJunctions(
  p: Plan,
  points: Point[],
  map: (q: Point) => Point,
) {
  const next = clone(p),
    mapped = (q: Point) => (points.some((a) => equal(a, q)) ? map(q) : q);
  for (const w of next.walls) {
    w.a = mapped(w.a);
    w.b = mapped(w.b);
  }
  for (const r of next.rooms) r.points = r.points.map(mapped);
  assertFixedRooms(p,next);
  return next;
}
export function moveConnectedPoint(p: Plan, from: Point, to: Point) {
  const next = transformJunctions(p, [from], () => ({ ...to }));
  normalizeWalls(next);
  return validatePlan(next);
}
export function translateSelection(p: Plan, ids: string[], delta: Point) {
  const points = p.walls
    .filter((w) => ids.includes(w.id))
    .flatMap((w) => [w.a, w.b]);
  const rooms = p.rooms.filter((r) => ids.includes(r.id));
  points.push(...rooms.flatMap((r) => r.points));
  const move = (q: Point) => ({ x: q.x + delta.x, y: q.y + delta.y });
  const next = transformJunctions(p, points, move);
  for (const i of next.items)
    if (
      !i.locked &&
      (ids.includes(i.id) ||
        rooms.some((r) => corners(i).every((q) => inside(q, r.points))))
    )
      Object.assign(i, move(i));
  for (const d of next.dimensions)
    if (ids.includes(d.id)) {
      d.a = move(d.a);
      d.b = move(d.b);
    }
  for(const s of next.services||[])if(!s.locked && (ids.includes(s.id)||(!s.wallId&&rooms.some(r=>inside(s,r.points))))) {
    if(s.wallId){Object.assign(s,move(servicePosition(s,p)));delete s.wallId;delete s.t;}else Object.assign(s,move(s));
  }
  for (const o of next.openings)
    if (ids.includes(o.id)) {
      const wall = p.walls.find((w) => w.id === o.wallId)!;
      if (!points.some((q) => equal(q, wall.a) || equal(q, wall.b))) {
        const dx = wall.b.x - wall.a.x,
          dy = wall.b.y - wall.a.y;
        o.t += (delta.x * dx + delta.y * dy) / (dx * dx + dy * dy);
      }
    }
  if (points.length) normalizeWalls(next);
  return validatePlan(next);
}
export function resizeRoom(
  p: Plan,
  id: string,
  box: { x: number; y: number; width: number; height: number },
) {
  if (box.width < 500 || box.height < 500)
    throw new PlannerError("A room must stay at least 500 mm wide and deep.");
  const room = p.rooms.find((r) => r.id === id);
  if (!room) throw new PlannerError("Select a room first.");
  if(roomLocked(room))throw new PlannerError("Unlock this room before resizing it.");
  const old = extent(room.points);
  const next = transformJunctions(p, room.points, (q) => ({
    x: box.x + ((q.x - old.x) * box.width) / old.width,
    y: box.y + ((q.y - old.y) * box.height) / old.height,
  }));
  normalizeWalls(next);
  return validatePlan(next);
}
/** Resize in the object's local axes, keeping the opposite handle stationary. */
export function resizeItem(
  p: Plan,
  id: string,
  handle: Handle,
  point: Point,
  aspect = false,
  centre = false,
  step = 0,
) {
  const next = clone(p),
    i = next.items.find((i) => i.id === id);
  if (!i || i.locked)
    throw new PlannerError("Unlock this object before resizing.");
  if (i.variant.fixed)
    throw new PlannerError(
      "Choose Resize freely to make a custom planning item first.",
    );
  const [sx, sy] = handles[handle],
    v = i.variant,
    angle = (i.rotation * Math.PI) / 180,
    c = Math.cos(angle),
    s = Math.sin(angle);
  const dx = point.x - i.x,
    dy = point.y - i.y,
    local = { x: dx * c + dy * s, y: -dx * s + dy * c };
  const anchor = {
    x: centre ? 0 : (-sx * v.width) / 2,
    y: centre ? 0 : (-sy * v.depth) / 2,
  };
  const round = (n: number) =>
    Math.max(10, step ? Math.round(n / step) * step : n);
  let width = sx
    ? round((local.x - anchor.x) * sx * (centre ? 2 : 1))
    : v.width;
  let depth = sy
    ? round((local.y - anchor.y) * sy * (centre ? 2 : 1))
    : v.depth;
  if (aspect) {
    const scale =
      sx && sy
        ? Math.max(width / v.width, depth / v.depth)
        : sx
          ? width / v.width
          : depth / v.depth;
    width = v.width * scale;
    depth = v.depth * scale;
  }
  const offset = {
    x: centre || !sx ? 0 : anchor.x + (sx * width) / 2,
    y: centre || !sy ? 0 : anchor.y + (sy * depth) / 2,
  };
  i.x += offset.x * c - offset.y * s;
  i.y += offset.x * s + offset.y * c;
  v.width = width;
  v.depth = depth;
  return validatePlan(next);
}
export function splitWall(p: Plan, id: string, at: Point) {
  const next = clone(p),
    w = next.walls.find((w) => w.id === id);
  if (!w) throw new PlannerError("Select a wall to add a corner.");
  if(w.locked)throw new PlannerError("Unlock this wall before adding a corner.");
  const q = project(at, w).p;
  if (distance(q, w.a) < 100 || distance(q, w.b) < 100)
    throw new PlannerError(
      "Place the new corner at least 100 mm from either end.",
    );
  normalizeWalls(next, [q]);
  return validatePlan(next);
}
export function joinWalls(p: Plan, ids: string[]) {
  const walls = p.walls.filter((w) => ids.includes(w.id));
  if (walls.length !== 2)
    throw new PlannerError("Select two walls to connect their nearest ends.");
  if (
    [walls[0].a, walls[0].b].some((a) =>
      [walls[1].a, walls[1].b].some((b) => equal(a, b)),
    )
  )
    throw new PlannerError("These walls are already connected.");
  const pair = [walls[0].a, walls[0].b]
    .flatMap((a) =>
      [walls[1].a, walls[1].b].map((b) => ({ a, b, d: distance(a, b) })),
    )
    .sort((a, b) => a.d - b.d)[0];
  const target = { x: (pair.a.x + pair.b.x) / 2, y: (pair.a.y + pair.b.y) / 2 };
  const next = transformJunctions(p, [pair.a, pair.b], () => ({ ...target }));
  normalizeWalls(next);
  return validatePlan(next);
}
export function deleteSelection(p: Plan, ids: string[], labelOnly = false) {
  const next = clone(p),
    rooms = p.rooms.filter((r) => ids.includes(r.id));
  const removedWalls = p.walls.filter(
    (w) =>
      ids.includes(w.id) ||
      (!labelOnly &&
        rooms.some((r) => boundaryWall(p, r.id, w.id)) &&
        !p.rooms.some(
          (r) => !ids.includes(r.id) && boundaryWall(p, r.id, w.id),
        )),
  );
  next.items = next.items.filter((i) => !ids.includes(i.id) || i.locked);
  next.rooms = next.rooms.filter(
    (r) =>
      !ids.includes(r.id) &&
      !removedWalls.some((w) => boundaryWall(p, r.id, w.id)),
  );
  next.walls = next.walls.filter(
    (w) => !removedWalls.some((a) => a.id === w.id),
  );
  next.openings = next.openings.filter(
    (o) => !ids.includes(o.id) && !removedWalls.some((w) => w.id === o.wallId),
  );
  next.dimensions = next.dimensions.filter((d) => !ids.includes(d.id));
  if(next.services) next.services=next.services.filter(s=>!ids.includes(s.id)||s.locked).map(s=>{
    if(s.wallId && removedWalls.some(w=>w.id===s.wallId)){
      const old=p.services!.find(q=>q.id===s.id)!;Object.assign(s,servicePosition(old,p));delete s.wallId;delete s.t;
    }return s;
  });
  assertFixedRooms(p,next);
  return validatePlan(next);
}
export function duplicateSelection(p: Plan, ids: string[], delta?: Point) {
  const next = clone(p),
    rooms = p.rooms.filter((r) => ids.includes(r.id));
  const walls = p.walls.filter(
    (w) => ids.includes(w.id) || rooms.some((r) => boundaryWall(p, r.id, w.id)),
  );
  const offset = delta || {
    x: walls.length
      ? extent(walls.flatMap((w) => [w.a, w.b])).width + 1000
      : 250,
    y: walls.length ? 0 : 250,
  };
  const move = (q: Point) => ({ x: q.x + offset.x, y: q.y + offset.y });
  const copies: string[] = [],
    wallIds = new Map<string, string>();
  for (const w of walls) {
    const id = uid();
    wallIds.set(w.id, id);
    next.walls.push({ ...clone(w), id, a: move(w.a), b: move(w.b) });
    if (!rooms.length) copies.push(id);
  }
  for (const r of rooms) {
    const id = uid();
    next.rooms.push({
      ...clone(r),
      id,
      name: r.name + " copy",
      points: r.points.map(move),
    });
    copies.push(id);
  }
  for (const o of p.openings)
    if (wallIds.has(o.wallId) || ids.includes(o.id)) {
      const id = uid();
      next.openings.push({
        ...clone(o),
        id,
        wallId: wallIds.get(o.wallId) || o.wallId,
        ...(!wallIds.has(o.wallId)
          ? {
              t:
                o.t +
                (o.width + 100) /
                  distance(
                    p.walls.find((w) => w.id === o.wallId)!.a,
                    p.walls.find((w) => w.id === o.wallId)!.b,
                  ),
            }
          : {}),
      });
      if (!rooms.length && !walls.length) copies.push(id);
    }
  for (const i of p.items)
    if (
      ids.includes(i.id) ||
      rooms.some((r) => corners(i).every((q) => inside(q, r.points)))
    ) {
      const id = uid();
      next.items.push({ ...clone(i), ...move(i), id, locked: false });
      if (!rooms.length) copies.push(id);
    }
  for (const d of p.dimensions)
    if (ids.includes(d.id)) {
      const id = uid();
      next.dimensions.push({ ...clone(d), id, a: move(d.a), b: move(d.b) });
      copies.push(id);
    }
  for(const s of p.services || [])if(ids.includes(s.id) || (s.wallId && wallIds.has(s.wallId))){
    const id=uid(), original=servicePosition(s,p), copy={...clone(s),...move(original),id,locked:false};
    if(copy.wallId && wallIds.has(copy.wallId))copy.wallId=wallIds.get(copy.wallId)!;
    else {delete copy.wallId;delete copy.t;}
    (next.services ||= []).push(copy);if(!rooms.length)copies.push(id);
  }
  normalizeWalls(next);
  return { plan: validatePlan(next), ids: copies };
}
export function alignItems(p: Plan, ids: string[], mode: string) {
  const next = clone(p),
    items = next.items.filter((i) => ids.includes(i.id) && !i.locked);
  if (items.length < 2)
    throw new PlannerError("Select at least two unlocked objects to align.");
  const boxes = items.map((i) => extent(corners(i))),
    all = extent(items.flatMap(corners));
  items.forEach((i, index) => {
    const b = boxes[index];
    if (mode === "left") i.x += all.x - b.x;
    if (mode === "right") i.x += all.x + all.width - b.x - b.width;
    if (mode === "top") i.y += all.y - b.y;
    if (mode === "bottom") i.y += all.y + all.height - b.y - b.height;
    if (mode === "centre-x") i.x += all.x + all.width / 2 - b.x - b.width / 2;
    if (mode === "centre-y") i.y += all.y + all.height / 2 - b.y - b.height / 2;
  });
  return validatePlan(next);
}
export function resizeOpening(p: Plan, id: string, side: number, point: Point) {
  const next = clone(p),
    o = next.openings.find((o) => o.id === id)!;
  const wall = next.walls.find((w) => w.id === o.wallId)!,
    length = distance(wall.a, wall.b),
    edge = project(point, wall).t * length;
  const opposite = o.t * length - (side * o.width) / 2,
    width = (edge - opposite) * side;
  if (width < 100)
    throw new PlannerError("Openings must be at least 100 mm wide.");
  o.width = width;
  o.t = (edge + opposite) / 2 / length;
  return validatePlan(next);
}

export function insertOpening(
  p: Plan,
  wallId: string,
  kind: "door" | "window",
) {
  const next = clone(p),
    wall = next.walls.find((w) => w.id === wallId);
  if (!wall) throw new PlannerError("Select a wall first.");
  const length = distance(wall.a, wall.b),
    width = kind === "door" ? 900 : 1200;
  const intervals = next.openings
    .filter((o) => o.wallId === wallId)
    .map((o) => ({
      a: o.t * length - o.width / 2,
      b: o.t * length + o.width / 2,
    }))
    .sort((a, b) => a.a - b.a);
  const gaps: { a: number; b: number }[] = [];
  let start = 0;
  for (const interval of intervals) {
    gaps.push({ a: start, b: interval.a - 50 });
    start = interval.b + 50;
  }
  gaps.push({ a: start, b: length });
  const positions = [
    0.5,
    ...gaps
      .filter((g) => g.b - g.a >= width)
      .map((g) => (g.a + g.b) / 2 / length),
  ];
  const opening = { id: uid(), wallId, kind, width, t: 0.5, flip: false };
  const t = positions.find((t) => validOpening(next, { ...opening, t }));
  if (t === undefined)
    throw new PlannerError(
      `There is no gap wide enough for a ${width} mm ${kind} on this wall.`,
    );
  next.openings.push({ ...opening, t });
  return validatePlan(next);
}
