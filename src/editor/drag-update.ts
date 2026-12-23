import {
  clone,
  distance,
  project,
  validOpening,
  validatePlan,
} from "../plan/model.ts";
import type { Plan, Point } from "../plan/model.ts";
import {
  extent,
  handles,
  moveConnectedPoint,
  resizeItem,
  resizeOpening,
  resizeRoom,
  translateSelection,
  type Handle,
} from "../plan/geometry/editing.ts";
import { assertFixedRooms } from "../plan/geometry/room-locks.ts";
import { resolveObjectPlacements, snapFixture } from "../plan/geometry/placement.ts";

type DragUpdate = {
  dragStart: Plan;
  dragKind: string;
  dragId: string;
  dragHandle: Handle;
  junctionSource: Point | null;
  pointerStart: Point;
  selected: string[];
  raw: Point;
  hover: Point;
  snap: boolean;
  grid: number;
  shiftKey: boolean;
  altKey: boolean;
  pixelSize: number;
};

// Rebuild each preview from the original drag snapshot to avoid accumulating edits.
export function updateDrag(options: DragUpdate): Plan {
  const {
    dragStart,
    dragKind,
    dragId,
    dragHandle,
    junctionSource,
    pointerStart,
    selected,
    raw,
    hover,
    snap,
    grid,
    shiftKey,
    altKey,
    pixelSize,
  } = options;
  let next: Plan;
  const id = selected[0];
  if (dragKind === "rotate") {
    next = clone(dragStart);
    const i = next.items.find((i) => i.id === dragId)!;
    const angle = (Math.atan2(raw.y - i.y, raw.x - i.x) * 180) / Math.PI + 90;
    i.rotation =
      (snap || shiftKey) && !altKey ? Math.round(angle / 15) * 15 : angle;
  } else if (dragKind === "resize")
    next = resizeItem(
      dragStart,
      dragId,
      dragHandle,
      raw,
      shiftKey,
      false,
      snap && !altKey ? grid : 0,
    );
  else if (dragKind === "room-resize") {
    const room = dragStart.rooms.find((r) => r.id === dragId)!,
      b = extent(room.points),
      [sx, sy] = handles[dragHandle];
    const x = sx === -1 ? Math.min(hover.x, b.x + b.width - 500) : b.x,
      y = sy === -1 ? Math.min(hover.y, b.y + b.height - 500) : b.y;
    const width =
        sx === -1
          ? b.x + b.width - x
          : sx === 1
            ? Math.max(500, hover.x - b.x)
            : b.width,
      height =
        sy === -1
          ? b.y + b.height - y
          : sy === 1
            ? Math.max(500, hover.y - b.y)
            : b.height;
    next = resizeRoom(dragStart, dragId, { x, y, width, height });
  } else if (dragKind === "junction")
    next = moveConnectedPoint(dragStart, junctionSource!, hover);
  else if (dragKind === "opening-resize")
    next = resizeOpening(dragStart, id, Number(dragId), raw);
  else if (dragKind === "dimension-end") {
    next = clone(dragStart);
    const d = next.dimensions.find((d) => d.id === id)!;
    if (dragId === "0") d.a = { ...hover };
    else d.b = { ...hover };
  } else if (dragKind === "service") {
    next = clone(dragStart);
    const s = next.services!.find((q) => q.id === dragId)!;
    const nearest = next.walls
      .map((w) => ({ w, ...project(raw, w) }))
      .sort((a, b) => distance(a.p, raw) - distance(b.p, raw))[0];
    s.x = raw.x;
    s.y = raw.y;
    if (nearest && distance(nearest.p, raw) < Math.min(400, pixelSize * 20)) {
      s.wallId = nearest.w.id;
      s.t = nearest.t;
    } else {
      delete s.wallId;
      delete s.t;
    }
  } else if (dragKind === "opening") {
    next = clone(dragStart);
    const o = next.openings.find((o) => o.id === dragId)!;
    const candidates = next.walls
      .map((w) => ({ w, ...project(raw, w) }))
      .sort((a, b) => distance(raw, a.p) - distance(raw, b.p));
    const nearest = candidates.find((q) =>
      validOpening(next, { ...o, wallId: q.w.id, t: q.t }),
    );
    if (!nearest || distance(nearest.p, raw) > pixelSize * 60)
      throw Error("Move the opening onto a wall with enough space.");
    o.wallId = nearest.w.id;
    o.t = nearest.t;
  } else {
    let delta = {
      x: hover.x - pointerStart.x,
      y: hover.y - pointerStart.y,
    };
    if (shiftKey) {
      if (Math.abs(delta.x) >= Math.abs(delta.y)) delta.y = 0;
      else delta.x = 0;
    }
    next = translateSelection(dragStart, selected, delta);
  }
  if (dragKind === "item" && selected.length === 1 && snap && !altKey)
    snapFixture(next, dragId);
  assertFixedRooms(dragStart, next);
  resolveObjectPlacements(next, dragStart);
  validatePlan(next);
  return next;
}
