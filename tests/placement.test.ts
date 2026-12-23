import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  rectangle,
  makeItem,
  clone,
  inside,
  corners,
} from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  resolveObjectPlacements,
  objectTouchesWall,
  objectsOverlap,
} from "../src/plan/geometry/placement.ts";

const fixture = (right = 8000) => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
  rectangle(p, { x: 4000, y: 0 }, { x: right, y: 4000 }, "B");
  const i = makeItem(
    catalogue[0],
    { ...catalogue[0].variants[0], width: 1000, depth: 700 },
    { x: 2000, y: 2000 },
  );
  p.items = [i];
  return p;
};
const clear = (p: ReturnType<typeof fixture>) =>
  p.items.forEach((i) =>
    p.walls.forEach((w) =>
      assert.equal(
        objectTouchesWall(i, w),
        false,
        `object intersects wall ${w.id}`,
      ),
    ),
  );
test("new catalogue objects placed on a shared wall settle fully into one room", () => {
  const before = fixture(),
    p = clone(before);
  p.items.push({ ...clone(p.items[0]), id: "new", x: 4000 });
  resolveObjectPlacements(p, before);
  clear(p);
  assert(
    p.rooms.some((r) => corners(p.items[1]).every((q) => inside(q, r.points))),
  );
  assert.equal(before.items.length, 1);
});
test("dragging deliberately past a shared wall transfers the whole object to the next room", () => {
  const before = fixture(),
    p = clone(before);
  p.items[0].x = 4300;
  resolveObjectPlacements(p, before);
  clear(p);
  assert.equal(p.items[0].x, 4576);
  assert.equal(p.items[0].y, 2000);
  assert.equal(before.items[0].x, 2000);
});
test("transfer works in the reverse direction", () => {
  const before = fixture();
  before.items[0].x = 6000;
  const p = clone(before);
  p.items[0].x = 3700;
  resolveObjectPlacements(p, before);
  clear(p);
  assert.equal(p.items[0].x, 3424);
});
test("exterior walls clamp both slow pushes and fast pointer jumps inside the room", () => {
  for (const x of [100, -1000]) {
    const before = fixture(),
      p = clone(before);
    p.items[0].x = x;
    resolveObjectPlacements(p, before);
    clear(p);
    assert.equal(p.items[0].x, 576);
  }
});
test("a fast drag can cross a whole shared wall between pointer events", () => {
  const before = fixture(),
    p = clone(before);
  p.items[0].x = 6000;
  resolveObjectPlacements(p, before);
  clear(p);
  assert.equal(p.items[0].x, 6000);
});
test("a destination too narrow for the furniture keeps it clear on the original side", () => {
  const before = fixture(4500),
    p = clone(before);
  p.items[0].x = 4300;
  resolveObjectPlacements(p, before);
  clear(p);
  assert.equal(p.items[0].x, 3424);
});
test("rotated footprints and diagonal shared walls resolve without resizing", () => {
  const before = fixture(),
    angle = Math.PI / 6,
    rotate = (q: { x: number; y: number }) => ({
      x: q.x * Math.cos(angle) - q.y * Math.sin(angle),
      y: q.x * Math.sin(angle) + q.y * Math.cos(angle),
    });
  for (const w of before.walls) {
    w.a = rotate(w.a);
    w.b = rotate(w.b);
  }
  for (const r of before.rooms) r.points = r.points.map(rotate);
  Object.assign(before.items[0], rotate(before.items[0]), { rotation: 30 });
  const p = clone(before);
  Object.assign(p.items[0], rotate({ x: 4300, y: 2000 }));
  resolveObjectPlacements(p, before);
  clear(p);
  assert(corners(p.items[0]).every((q) => inside(q, p.rooms[1].points)));
  assert.equal(p.items[0].rotation, 30);
  assert.equal(p.items[0].variant.width, 1000);
});
test("corner placement clears both intersecting wall faces", () => {
  const before = fixture(),
    p = clone(before);
  p.items.push({
    ...clone(p.items[0]),
    id: "corner",
    x: 100,
    y: 100,
    rotation: 35,
  });
  resolveObjectPlacements(p, before);
  clear(p);
  assert(corners(p.items[1]).every((q) => inside(q, p.rooms[0].points)));
});
test("oversized new furniture is rejected without changing the source plan", () => {
  const before = fixture(),
    json = JSON.stringify(before),
    p = clone(before);
  p.items.push({
    ...clone(p.items[0]),
    id: "huge",
    variant: { ...p.items[0].variant, width: 9000, depth: 9000 },
  });
  assert.throws(() => resolveObjectPlacements(p, before), /does not fit/);
  assert.equal(JSON.stringify(before), json);
});
test("resizing near a wall clears the wall while retaining the chosen dimensions", () => {
  const before = fixture();
  before.items[0].x = 3300;
  const p = clone(before);
  p.items[0].variant.width = 1600;
  resolveObjectPlacements(p, before);
  clear(p);
  assert.equal(p.items[0].variant.width, 1600);
  assert.equal(p.items[0].x, 3124);
});
test("multi-object movement remains rigid and locked objects stay put", () => {
  const before = fixture();
  before.items.push(
    { ...clone(before.items[0]), id: "two", y: 3000 },
    { ...clone(before.items[0]), id: "locked", x: 6000, locked: true },
  );
  const p = clone(before);
  p.items[0].x += 2300;
  p.items[1].x += 2300;
  resolveObjectPlacements(p, before);
  clear(p);
  assert.equal(p.items[0].x, 4576);
  assert.equal(p.items[1].x, 4576);
  assert.equal(p.items[1].y - p.items[0].y, 1000);
  assert.deepEqual(p.items[2], before.items[2]);
});
test("a concave room corner cannot leave furniture cutting through its missing area", () => {
  const before = blank(),
    points = [
      { x: 0, y: 0 },
      { x: 4000, y: 0 },
      { x: 4000, y: 2000 },
      { x: 2000, y: 2000 },
      { x: 2000, y: 4000 },
      { x: 0, y: 4000 },
    ];
  before.rooms = [{ id: "L", name: "L room", points }];
  before.walls = points.map((a, k) => ({
    id: "edge-" + k,
    a,
    b: points[(k + 1) % points.length],
    thickness: 150,
  }));
  const p = clone(before);
  p.items = [
    makeItem(
      catalogue[0],
      { ...catalogue[0].variants[0], width: 1000, depth: 700 },
      { x: 1900, y: 1900 },
    ),
  ];
  resolveObjectPlacements(p, before);
  clear(p);
  assert(corners(p.items[0]).every((q) => inside(q, points)));
});

test("standalone walls prevent placement intersections without requiring room polygons", () => {
  const before = blank();
  before.walls = [
    { id: "wall", a: { x: 0, y: -3000 }, b: { x: 0, y: 3000 }, thickness: 200 },
  ];
  const p = clone(before);
  p.items = [makeItem(catalogue[0], catalogue[0].variants[0], { x: 0, y: 0 })];
  resolveObjectPlacements(p, before);
  clear(p);
  assert(Math.abs(p.items[0].x) >= 700);
});

test("brushing a shared wall or barely crossing its centre does not transfer rooms", () => {
  for (const x of [3500, 4000, 4200]) {
    const before = fixture(),
      p = clone(before);
    p.items[0].x = x;
    resolveObjectPlacements(p, before);
    clear(p);
    assert.equal(p.items[0].x, 3424);
  }
});
test("small objects use the deliberate crossing threshold even after fully clearing the wall", () => {
  const before = fixture();
  before.items[0].variant.width = 100;
  before.items[0].x = 3800;
  const p = clone(before);
  p.items[0].x = 4150;
  resolveObjectPlacements(p, before);
  assert.equal(p.items[0].x, 3874);
  clear(p);
});
test("placing an object on another object finds a separated position without moving the original", () => {
  const before = fixture(),
    p = clone(before);
  p.items.push({ ...clone(p.items[0]), id: "new" });
  resolveObjectPlacements(p, before);
  assert.equal(objectsOverlap(p.items[0], p.items[1]), false);
  assert.deepEqual(p.items[0], before.items[0]);
  clear(p);
});
test("object collisions also work on a blank canvas without walls or room polygons", () => {
  const before = blank();
  before.items = [
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 0, y: 0 }),
  ];
  const p = clone(before);
  p.items.push({ ...clone(p.items[0]), id: "new" });
  resolveObjectPlacements(p, before);
  assert.equal(objectsOverlap(p.items[0], p.items[1]), false);
});
test("dragging into furniture stops on the approach side instead of jumping through it", () => {
  for (const locked of [false, true]) {
    const before = fixture();
    before.items[0].x = 1000;
    before.items.push({
      ...clone(before.items[0]),
      id: "obstacle",
      x: 2500,
      locked,
    });
    const p = clone(before);
    p.items[0].x = 2600;
    resolveObjectPlacements(p, before);
    assert.equal(p.items[0].x, 1499);
    assert.equal(objectsOverlap(p.items[0], p.items[1]), false);
    assert.deepEqual(p.items[1], before.items[1]);
    clear(p);
  }
});
test("rotating or resizing cannot create an object intersection", () => {
  const before = fixture();
  before.items[0].x = 1000;
  before.items.push({ ...clone(before.items[0]), id: "obstacle", x: 2400 });
  const p = clone(before);
  p.items[0].variant.width = 1800;
  p.items[0].rotation = 35;
  resolveObjectPlacements(p, before);
  assert.equal(objectsOverlap(p.items[0], p.items[1]), false);
  assert.equal(p.items[0].variant.width, 1800);
  assert.equal(p.items[0].rotation, 35);
  clear(p);
});
test("a full room rejects a new item rather than overlapping its occupied space", () => {
  const before = blank();
  rectangle(before, { x: 0, y: 0 }, { x: 2000, y: 2000 }, "Full room");
  before.items = [
    makeItem(
      catalogue[0],
      { ...catalogue[0].variants[0], width: 1800, depth: 1800 },
      { x: 1000, y: 1000 },
    ),
  ];
  const p = clone(before);
  p.items.push({
    ...clone(before.items[0]),
    id: "new",
    variant: { ...before.items[0].variant, width: 1000, depth: 1000 },
  });
  assert.throws(() => resolveObjectPlacements(p, before), /does not fit/);
  assert.equal(before.items.length, 1);
});
