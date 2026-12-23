import { shareSpace, wallMounted } from "../items/decor.ts";
import { corners, inside, project, distance, PlannerError } from "../model.ts";
import type { Item, Plan, Point, Room, Wall } from "../model.ts";

const gap = 1; // Millimetres: avoid numerical contact/overlap at wall faces.
const dot = (p: Point, n: Point) => p.x * n.x + p.y * n.y;
const plus = (a: Point, b: Point) => ({ x: a.x + b.x, y: a.y + b.y });
const times = (n: Point, v: number) => ({ x: n.x * v, y: n.y * v });
const axes = (polygon: Point[]) =>
  polygon.map((p, k) => {
    const q = polygon[(k + 1) % polygon.length],
      l = distance(p, q);
    return { x: -(q.y - p.y) / l, y: (q.x - p.x) / l };
  });
const interval = (points: Point[], n: Point) => {
  const values = points.map((p) => dot(p, n));
  return { min: Math.min(...values), max: Math.max(...values) };
};
export function wallFootprint(w: Wall): Point[] {
  const l = distance(w.a, w.b),
    u = { x: (w.b.x - w.a.x) / l, y: (w.b.y - w.a.y) / l },
    n = { x: -u.y, y: u.x },
    h = w.thickness / 2;
  return [
    [-h, -h],
    [l + h, -h],
    [l + h, h],
    [-h, h],
  ].map(([s, t]) => plus(w.a, plus(times(u, s), times(n, t))));
}
function overlaps(a: Point[], b: Point[]) {
  return [...axes(a), ...axes(b)].every((n) => {
    const x = interval(a, n),
      y = interval(b, n);
    return x.max > y.min + 1e-5 && y.max > x.min + 1e-5;
  });
}
/** Uses the complete rotated planning rectangle, including chaise/polygon bounding footprints. */
export function objectTouchesWall(item: Item, wall: Wall) {
  return overlaps(corners(item), wallFootprint(wall));
}
export function objectsOverlap(a: Item, b: Item) {
  return a.id !== b.id && !shareSpace(a, b) && overlaps(corners(a), corners(b));
}
/** Snap planning fixtures to a nearby parallel wall face or compatible cabinet edge. */
export function snapFixture(p: Plan, id: string, threshold = 90) {
  const item = p.items.find((i) => i.id === id);
  const fixtures = [
    "vanity",
    "kitchen-base",
    "kitchen-corner",
    "sink-cabinet",
    "kitchen",
    "home-fridge",
    "oven",
    "dishwasher",
    "toilet",
    "bathroom-basin",
    "shower",
    "bathtub",
  ];
  const cabinets = [
    "vanity",
    "kitchen-base",
    "sink-cabinet",
    "kitchen",
    "home-fridge",
    "oven",
    "dishwasher",
  ];
  if (!item || item.locked || !fixtures.includes(item.typeId)) return;
  const radians = (item.rotation * Math.PI) / 180,
    u = { x: Math.cos(radians), y: Math.sin(radians) },
    v = { x: -u.y, y: u.x },
    choices: Point[] = [];
  for (const wall of p.walls) {
    const length = distance(wall.a, wall.b),
      t = {
        x: (wall.b.x - wall.a.x) / length,
        y: (wall.b.y - wall.a.y) / length,
      },
      n = { x: -t.y, y: t.x };
    if (Math.max(Math.abs(dot(u, t)), Math.abs(dot(v, t))) < 0.999) continue;
    const along = dot({ x: item.x - wall.a.x, y: item.y - wall.a.y }, t);
    const radius =
      (Math.abs(dot(u, t)) * item.variant.width +
        Math.abs(dot(v, t)) * item.variant.depth) /
      2;
    if (along - radius < 0 || along + radius > length) continue;
    const signed = dot({ x: item.x - wall.a.x, y: item.y - wall.a.y }, n);
    const normalRadius =
      (Math.abs(dot(u, n)) * item.variant.width +
        Math.abs(dot(v, n)) * item.variant.depth) /
      2;
    const desired =
        Math.sign(signed || 1) * (normalRadius + wall.thickness / 2 + gap),
      delta = desired - signed;
    if (Math.abs(delta) <= threshold) choices.push(times(n, delta));
  }
  if (cabinets.includes(item.typeId))
    for (const other of p.items) {
      if (
        other.id === id ||
        !cabinets.includes(other.typeId) ||
        Math.abs(Math.sin(((item.rotation - other.rotation) * Math.PI) / 180)) >
          0.01
      )
        continue;
      const displacement = { x: item.x - other.x, y: item.y - other.y },
        along = dot(displacement, u),
        back = dot(displacement, v);
      const side =
        (Math.sign(along || 1) * (item.variant.width + other.variant.width)) /
        2;
      const backAligned = (item.variant.depth - other.variant.depth) / 2;
      const offset = plus(times(u, side - along), times(v, backAligned - back));
      if (Math.hypot(offset.x, offset.y) <= threshold) choices.unshift(offset);
    }
  const origin = roomFor(p, item);
  for (const offset of choices) {
    const candidate = { ...item, ...plus(item, offset) };
    if (origin && !inRoom(origin, candidate)) continue;
    if (
      p.walls.some((w) => objectTouchesWall(candidate, w)) ||
      p.items.some((o) => objectsOverlap(candidate, o))
    )
      continue;
    Object.assign(item, plus(item, offset));
    break;
  }
}
function contains(r: Room, p: Point) {
  return (
    inside(p, r.points) ||
    r.points.some(
      (a, k) =>
        distance(
          p,
          project(p, { a, b: r.points[(k + 1) % r.points.length] } as Wall).p,
        ) < 0.001,
    )
  );
}
function roomFor(p: Plan, i: Item) {
  return p.rooms.find((r) => contains(r, i));
}
function inRoom(r: Room, i: Item) {
  return contains(r, i) && corners(i).every((q) => contains(r, q));
}
function sameGeometry(a: Item, b: Item) {
  return (
    a.x === b.x &&
    a.y === b.y &&
    a.rotation === b.rotation &&
    a.variant.width === b.variant.width &&
    a.variant.depth === b.variant.depth
  );
}
function targetRoom(
  p: Plan,
  item: Item,
  old: Item | undefined,
): Room | undefined {
  const origin = old && roomFor(p, old);
  if (!origin) return roomFor(p, item);
  const delta = { x: item.x - old!.x, y: item.y - old!.y };
  // Require the intended centre to pass the far wall face by 150 mm before transferring.
  // Merely brushing a wall keeps the piece on its current side.
  for (const w of p.walls) {
    const l = distance(w.a, w.b),
      n = { x: -(w.b.y - w.a.y) / l, y: (w.b.x - w.a.x) / l },
      s = dot({ x: old!.x - w.a.x, y: old!.y - w.a.y }, n),
      motion = dot(delta, n);
    if (Math.abs(s) < 1e-5 || s * motion >= -1e-5) continue;
    const intended = s + motion;
    const crossing =
      s * intended < 0
        ? plus(old!, times(delta, s / (s - intended)))
        : undefined;
    const crossesSegment =
      crossing && distance(crossing, project(crossing, w).p) < 0.001;
    if (!objectTouchesWall(item, w) && !crossesSegment) continue;
    if (-Math.sign(s) * intended < w.thickness / 2 + 150) return origin;
    const q = project(item, w).p,
      other = plus(q, times(n, -Math.sign(s) * (w.thickness / 2 + gap)));
    const destination = p.rooms.find(
      (r) => r.id !== origin.id && contains(r, other),
    );
    if (destination) return destination;
  }
  // Fast drags may cross an entire wall between pointer events. Never eject a room item outdoors.
  return roomFor(p, item) || origin;
}
type Context = { item: Item; old?: Item; room?: Room };
type Solid = { points: Point[]; item?: Item };
function roomCorrections(p: Plan, r: Room, item: Item): Point[] {
  const points = corners(item),
    winding =
      r.points.reduce((s, a, k) => {
        const b = r.points[(k + 1) % r.points.length];
        return s + a.x * b.y - b.x * a.y;
      }, 0) > 0
        ? 1
        : -1;
  const result: Point[] = [];
  for (let k = 0; k < r.points.length; k++) {
    const a = r.points[k],
      b = r.points[(k + 1) % r.points.length],
      l = distance(a, b),
      n = { x: (-(b.y - a.y) / l) * winding, y: ((b.x - a.x) / l) * winding };
    const middle = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const wall = p.walls.find(
      (w) =>
        distance(middle, project(middle, w).p) < 0.001 &&
        Math.abs((w.b.x - w.a.x) * n.x + (w.b.y - w.a.y) * n.y) < 0.001,
    );
    const shift =
      dot(a, n) + (wall?.thickness || 0) / 2 + gap - interval(points, n).min;
    if (shift > 1e-5) result.push(times(n, shift));
  }
  return result;
}
function fit(p: Plan, contexts: Context[], solids: Solid[]): Point | undefined {
  const queue: { offset: Point; depth: number }[] = [
      { offset: { x: 0, y: 0 }, depth: 0 },
    ],
    seen = new Set<string>();
  // The prior location is a safe fallback for drags that cannot fit through a narrow adjoining room.
  const first = contexts[0];
  if (first.old)
    queue.push({
      offset: { x: first.old.x - first.item.x, y: first.old.y - first.item.y },
      depth: 0,
    });
  for (let attempt = 0; queue.length && attempt < 512; attempt++) {
    queue.sort((a, b) => dot(a.offset, a.offset) - dot(b.offset, b.offset));
    const { offset, depth } = queue.shift()!,
      key = `${offset.x.toFixed(3)},${offset.y.toFixed(3)}`;
    if (seen.has(key)) {
      attempt--;
      continue;
    }
    seen.add(key);
    const moved = contexts.map((c) => ({
      ...c,
      item: { ...c.item, ...plus(c.item, offset) },
    }));
    let collision: { item: Item; solid: Solid } | undefined;
    for (const c of moved) {
      const points = corners(c.item),
        solid = solids.find(
          (s) =>
            (!s.item || !shareSpace(c.item, s.item)) &&
            overlaps(points, s.points),
        );
      if (solid) {
        collision = { item: c.item, solid };
        break;
      }
    }
    const outside = moved.find((c) => c.room && !inRoom(c.room, c.item));
    if (!collision && !outside) return offset;
    if (depth >= 12) continue;
    let corrections: Point[] = [];
    if (collision) {
      const points = corners(collision.item),
        wall = collision.solid.points;
      for (const n of [
        ...axes(wall).slice(0, 2),
        ...axes(points).slice(0, 2),
      ]) {
        const a = interval(points, n),
          b = interval(wall, n);
        const old = contexts.find((c) => c.item.id === collision!.item.id)?.old;
        if (
          collision.solid.item &&
          old &&
          !objectsOverlap(old, collision.solid.item)
        ) {
          const previous = interval(corners(old), n);
          if (previous.max <= b.min + 1e-5)
            corrections.push(times(n, b.min - a.max - gap));
          if (previous.min >= b.max - 1e-5)
            corrections.push(times(n, b.max - a.min + gap));
          continue;
        }
        corrections.push(
          times(n, b.max - a.min + gap),
          times(n, b.min - a.max - gap),
        );
      }
    } else if (outside?.room)
      corrections = roomCorrections(p, outside.room, outside.item);
    for (const correction of corrections)
      queue.push({ offset: plus(offset, correction), depth: depth + 1 });
  }
}
// Project onto the closest clear wall interval, with the front facing the room.
export function mountDecor(p: Plan, item: Item, room = roomFor(p, item)) {
  let best = Infinity,
    pose: (Point & { rotation: number }) | undefined;
  const half = item.variant.width / 2 + gap;
  for (const wall of p.walls) {
    const len = distance(wall.a, wall.b);
    if (len < 2 * half) continue;
    const t = {
      x: (wall.b.x - wall.a.x) / len,
      y: (wall.b.y - wall.a.y) / len,
    };
    const normal = { x: -t.y, y: t.x };
    const openings = p.openings
      .filter((o) => o.wallId === wall.id)
      .sort((a, b) => a.t - b.t);
    let start = 0;
    for (const opening of [...openings, undefined]) {
      const end = opening ? opening.t * len - opening.width / 2 : len;
      const lo = start + half,
        hi = end - half;
      if (opening) start = opening.t * len + opening.width / 2;
      if (lo > hi) continue;
      const along = Math.max(lo, Math.min(hi, project(item, wall).t * len));
      for (const sign of [1, -1]) {
        const center = plus(
          plus(wall.a, times(t, along)),
          times(
            normal,
            sign * ((wall.thickness + item.variant.depth) / 2 + gap),
          ),
        );
        const score = distance(item, center);
        if (score >= best) continue;
        const rotation =
          ((Math.atan2(t.y, t.x) * 180) / Math.PI + (sign === 1 ? 360 : 540)) %
          360;
        const candidate = { ...item, ...center, rotation };
        if (
          (room && !inRoom(room, candidate)) ||
          p.walls.some((w) => objectTouchesWall(candidate, w)) ||
          p.items.some((o) => objectsOverlap(candidate, o))
        )
          continue;
        best = score;
        pose = { ...center, rotation };
      }
    }
  }
  if (!pose)
    throw new PlannerError(
      "Choose a clear section of wall for this decoration.",
    );
  Object.assign(item, pose);
}

/** Resolve changed/new object geometry before displaying or committing it. Mutates only the proposed plan. */
export function resolveObjectPlacements(next: Plan, before: Plan): Plan {
  const oldById = new Map(before.items.map((i) => [i.id, i])),
    changed = next.items.filter((i) => {
      const old = oldById.get(i.id);
      return !old || !sameGeometry(i, old);
    });
  if (!changed.length) return next;
  const solids = next.walls.map((wall) => ({
    wall,
    points: wallFootprint(wall),
  }));
  const contexts = changed.map((item) => ({
    item,
    old: oldById.get(item.id),
    room: targetRoom(next, item, oldById.get(item.id)),
  }));
  for (const c of contexts)
    if (wallMounted(c.item)) mountDecor(next, c.item, c.room);
  // Translate groups as one rigid set. Resizes, rotations and alignments resolve per object.
  const first = contexts[0],
    dx = first.old ? first.item.x - first.old.x : NaN,
    dy = first.old ? first.item.y - first.old.y : NaN;
  const rigid = contexts.every(
    (c) =>
      c.old &&
      c.item.x - c.old.x === dx &&
      c.item.y - c.old.y === dy &&
      c.item.rotation === c.old.rotation &&
      c.item.variant.width === c.old.variant.width &&
      c.item.variant.depth === c.old.variant.depth,
  );
  for (const group of rigid ? [contexts] : contexts.map((c) => [c])) {
    const ids = new Set(group.map((c) => c.item.id));
    const obstacles = [
      ...solids,
      ...next.items
        .filter((i) => !ids.has(i.id))
        .map((i) => ({ points: corners(i), item: i })),
    ];
    if (
      group.some((c, k) =>
        group.slice(k + 1).some((other) => objectsOverlap(c.item, other.item)),
      )
    )
      throw new PlannerError(
        "Selected objects overlap. Move one object at a time to separate them.",
      );
    let correction = fit(next, group, obstacles);
    if (!correction) {
      const fallback = group.map((c) => ({
        ...c,
        room: c.old ? roomFor(next, c.old) : c.room,
      }));
      correction = fit(next, fallback, obstacles);
    }
    // New objects placed on a boundary may fit on the opposite side of that boundary.
    if (!correction && group.every((c) => !c.old)) {
      for (const room of next.rooms) {
        correction = fit(
          next,
          group.map((c) => ({ ...c, room })),
          obstacles,
        );
        if (correction) break;
      }
    }
    if (!correction)
      throw new PlannerError(
        "This object does not fit clear of the walls and other objects. Try a clearer space or a smaller size.",
      );
    for (const c of group) Object.assign(c.item, plus(c.item, correction));
  }
  return next;
}
