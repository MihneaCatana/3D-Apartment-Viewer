import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  rectangle,
  uid,
  makeItem,
  clone,
  validatePlan,
} from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  translateSelection,
  resizeRoom,
  resizeItem,
  splitWall,
  joinWalls,
  deleteSelection,
  duplicateSelection,
  moveConnectedPoint,
  alignItems,
  resizeOpening,
} from "../src/plan/geometry/editing.ts";

const adjacent = () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
  rectangle(p, { x: 4000, y: 0 }, { x: 8000, y: 4000 }, "B");
  p.rooms.forEach((r) => (r.locked = false));
  return p;
};
test("dragging a shared wall updates both rooms atomically", () => {
  const p = adjacent(),
    w = p.walls.find((w) => w.a.x === 4000 && w.b.x === 4000)!;
  const n = translateSelection(p, [w.id], { x: 500, y: 0 });
  assert(
    n.rooms.every((r) => r.points.filter((q) => q.x === 4500).length === 2),
  );
  assert.equal(p.rooms[0].points[1].x, 4000);
  validatePlan(n);
});
test("moving a room carries its unlocked furniture and stretches connected rooms", () => {
  const p = adjacent();
  const i = makeItem(catalogue[0], catalogue[0].variants[0], {
    x: 2000,
    y: 2000,
  });
  p.items.push(i);
  const n = translateSelection(p, [p.rooms[0].id], { x: 500, y: 0 });
  assert.equal(n.items[0].x, 2500);
  assert.equal(n.rooms[1].points[0].x, 4500);
  assert.equal(n.rooms[1].points[1].x, 8000);
});
test("room resizing updates boundaries while product dimensions remain unchanged", () => {
  const p = adjacent();
  p.items.push(
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 2000, y: 2000 }),
  );
  const n = resizeRoom(p, p.rooms[0].id, {
    x: 0,
    y: 0,
    width: 5000,
    height: 4500,
  });
  assert(n.rooms[1].points.some((q) => q.x === 5000 && q.y === 4500));
  assert.deepEqual(n.items, p.items);
  assert.throws(() =>
    resizeRoom(p, p.rooms[0].id, { x: 0, y: 0, width: 200, height: 4000 }),
  );
  validatePlan(n);
});
test("rotated object resizing keeps the opposite corner stationary", () => {
  const p = blank(),
    v = {
      ...catalogue[0].variants[0],
      fixed: false,
      sku: undefined,
      price: undefined,
      currency: undefined,
      width: 1000,
      depth: 600,
    };
  p.items = [makeItem(catalogue[0], v, { x: 2000, y: 2000 })];
  p.items[0].rotation = 90;
  const id = p.items[0].id;
  const n = resizeItem(p, id, "se", { x: 1400, y: 3500 });
  assert.equal(n.items[0].variant.width, 2000);
  assert(Math.abs(n.items[0].variant.depth - 900) < 1e-6);
  assert.equal(n.items[0].x, 1850);
  assert.equal(n.items[0].y, 2500);
  assert.equal(p.items[0].variant.width, 1000);
});
test("fixed products cannot be silently resized; proportional resize respects ratio", () => {
  const p = blank();
  p.items = [makeItem(catalogue[0], catalogue[0].variants[0], { x: 0, y: 0 })];
  assert.throws(() => resizeItem(p, p.items[0].id, "se", { x: 1000, y: 1000 }));
  const custom = clone(p);
  Object.assign(custom.items[0].variant, {
    fixed: false,
    sku: undefined,
    price: undefined,
    currency: undefined,
  });
  const n = resizeItem(
    custom,
    custom.items[0].id,
    "se",
    { x: 1500, y: 900 },
    true,
  );
  assert.equal(n.items[0].variant.width / n.items[0].variant.depth, 1200 / 450);
});
test("splitting a wall preserves room area and remaps attached openings", () => {
  const p = adjacent(),
    w = p.walls[0];
  p.openings = [
    {
      id: uid(),
      wallId: w.id,
      t: 0.75,
      width: 600,
      kind: "window",
      flip: false,
    },
  ];
  const n = splitWall(p, w.id, { x: 2000, y: 0 });
  assert.equal(n.walls.length, p.walls.length + 1);
  assert.equal(n.rooms[0].points.length, 5);
  assert.notEqual(n.openings[0].wallId, w.id);
  assert.throws(() => splitWall(p, w.id, { x: 3000, y: 0 }));
  validatePlan(n);
});
test("an endpoint can form a T junction on another wall", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Room");
  p.rooms[0].locked = false;
  p.walls.push({
    id: uid(),
    a: { x: 2000, y: 1000 },
    b: { x: 2000, y: 3000 },
    thickness: 150,
  });
  const n = moveConnectedPoint(p, { x: 2000, y: 1000 }, { x: 2000, y: 0 });
  assert.equal(n.rooms[0].points.length, 5);
  assert.equal(n.walls.length, 6);
  validatePlan(n);
});
test("joining two disconnected walls shares their nearest endpoints", () => {
  const p = blank();
  p.walls = [
    { id: uid(), a: { x: 0, y: 0 }, b: { x: 1800, y: 0 }, thickness: 150 },
    { id: uid(), a: { x: 2200, y: 0 }, b: { x: 4000, y: 0 }, thickness: 150 },
  ];
  const n = joinWalls(
    p,
    p.walls.map((w) => w.id),
  );
  assert.deepEqual(n.walls[0].b, n.walls[1].a);
  assert.equal(n.walls[0].b.x, 2000);
});
test("deleting a room preserves its shared neighbour and furniture", () => {
  const p = adjacent();
  p.items.push(
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 2000, y: 2000 }),
  );
  const n = deleteSelection(p, [p.rooms[0].id]);
  assert.equal(n.rooms.length, 1);
  assert.equal(n.walls.length, 4);
  assert.equal(n.items.length, 1);
  validatePlan(n);
});
test("duplicate room copies geometry and contents into an independent selection", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Room");
  p.items.push(
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 2000, y: 2000 }),
  );
  const n = duplicateSelection(p, [p.rooms[0].id]);
  assert.equal(n.plan.rooms.length, 2);
  assert.equal(n.plan.walls.length, 8);
  assert.equal(n.plan.items.length, 2);
  assert.equal(n.ids.length, 1);
  assert.equal(n.plan.items[1].x, 7000);
  validatePlan(n.plan);
});
test("alignment uses rotated footprint bounds and respects locks", () => {
  const p = blank();
  p.items = [
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 2000, y: 2000 }),
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 4000, y: 3000 }),
  ];
  const n = alignItems(
    p,
    p.items.map((i) => i.id),
    "left",
  );
  assert.equal(n.items[0].x, n.items[1].x);
  assert.equal(p.items[1].x, 4000);
});
test("opening resize keeps the opposite edge fixed and rejects wall overflow", () => {
  const p = adjacent(),
    w = p.walls[0];
  const id = uid();
  p.openings = [
    { id, wallId: w.id, t: 0.5, width: 900, kind: "door", flip: false },
  ];
  const n = resizeOpening(p, id, 1, { x: 3000, y: 0 });
  assert.equal(n.openings[0].width, 1450);
  assert.equal(n.openings[0].t * 4000 - n.openings[0].width / 2, 1550);
  assert.throws(() => resizeOpening(p, id, -1, { x: 3000, y: 0 }));
});
