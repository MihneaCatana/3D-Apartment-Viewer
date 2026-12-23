import type { Plan, Room, Point, Wall } from "../model.ts";
import { PlannerError, distance, project, inside } from "../model.ts";
export const roomLocked = (room: Room) => room.locked !== false;
const onBoundary = (p: Point, r: Room) =>
  r.points.some(
    (a, k) =>
      distance(
        p,
        project(p, {
          a,
          b: r.points[(k + 1) % r.points.length],
        } as Plan["walls"][number]).p,
      ) < 0.01,
  );
/** Include boundary walls and partitions inside the room, not just polygon vertices. */
export function fixedRoomForWall(p: Plan, wall: Wall) {
  const hit = (q: Point, r: Room) => onBoundary(q, r) || inside(q, r.points);
  const cross = (a: Point, b: Point, c: Point) =>
    (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return p.rooms.find(
    (r) =>
      roomLocked(r) &&
      (hit(wall.a, r) ||
        hit(wall.b, r) ||
        r.points.some((a, k) => {
          const b = r.points[(k + 1) % r.points.length];
          return (
            cross(wall.a, wall.b, a) * cross(wall.a, wall.b, b) < 0 &&
            cross(a, b, wall.a) * cross(a, b, wall.b) < 0
          );
        })),
  );
}
export const wallFixed = (p: Plan, id: string) => {
  const wall = p.walls.find((w) => w.id === id);
  return !!wall && (wall.locked ?? !!fixedRoomForWall(p, wall));
};
export function setWallLocks(p: Plan, ids: string[], locked: boolean) {
  const walls = p.walls.filter((w) => ids.includes(w.id));
  if (!locked)
    for (const wall of walls)
      for (const room of p.rooms) {
        if (fixedRoomForWall({ ...p, rooms: [room] }, wall))
          room.locked = false;
      }
  walls.forEach((w) => (w.locked = locked));
}
export function assertWallEditable(p: Plan, id: string) {
  if (wallFixed(p, id))
    throw new PlannerError("Unlock this wall before editing it.");
}
/** A locked segment may be split collinearly, but its complete geometry and dimensions must remain. */
function covered(w: Wall, next: Plan) {
  const length = distance(w.a, w.b),
    intervals = next.walls
      .filter(
        (n) =>
          n.thickness === w.thickness &&
          (n.height || 2700) === (w.height || 2700) &&
          distance(n.a, project(n.a, w).p) < 0.01 &&
          distance(n.b, project(n.b, w).p) < 0.01,
      )
      .map((n) => [project(n.a, w).t, project(n.b, w).t].sort((a, b) => a - b))
      .sort((a, b) => a[0] - b[0]);
  let end = 0;
  for (const [lo, hi] of intervals) {
    if ((lo - end) * length > 0.01) return false;
    end = Math.max(end, hi);
  }
  return (1 - end) * length < 0.01;
}
/** Collinear splits are allowed; moving or removing any fixed room boundary is not. */
export function assertFixedRooms(before: Plan, next: Plan) {
  for (const room of before.rooms.filter(roomLocked)) {
    const after = next.rooms.find((r) => r.id === room.id);
    if (
      !after ||
      !room.points.every((q) => onBoundary(q, after)) ||
      !after.points.every((q) => onBoundary(q, room))
    )
      throw new PlannerError(
        `Unlock room "${room.name}" before moving, resizing or deleting its structure. Shared walls require unlocking adjoining rooms.`,
      );
  }
  for (const wall of before.walls) {
    const room = fixedRoomForWall(before, wall);
    if (
      (wall.locked === true || (wall.locked !== false && room)) &&
      !covered(wall, next)
    )
      throw new PlannerError(
        `Unlock the fixed wall before editing its geometry. Connected fixed walls must also be unlocked.`,
      );
  }
}
