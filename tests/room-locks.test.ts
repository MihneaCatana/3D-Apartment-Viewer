import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  rectangle,
  clone,
  makeItem,
  validatePlan,
} from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  translateSelection,
  resizeRoom,
  deleteSelection,
  splitWall,
} from "../src/plan/geometry/editing.ts";
import {
  assertFixedRooms,
  roomLocked,
  wallFixed,
  setWallLocks,
} from "../src/plan/geometry/room-locks.ts";
import { apartment } from "../src/plan/templates/apartments.ts";
const fixture = () => {
  const p = blank("Home");
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Room");
  return p;
};
test("new and legacy rooms default to fixed, and explicit unlock survives JSON", () => {
  const p = fixture();
  assert.equal(p.rooms[0].locked, true);
  delete p.rooms[0].locked;
  assert(roomLocked(p.rooms[0]));
  p.rooms[0].locked = false;
  assert(!roomLocked(validatePlan(JSON.parse(JSON.stringify(p))).rooms[0]));
  for (const n of [1, 2, 3, 4] as const)
    assert(apartment(n).rooms.every(roomLocked));
  const bad = clone(p);
  bad.rooms[0].locked = "yes" as any;
  assert.throws(() => validatePlan(bad));
});
test("fixed rooms reject move, resize, indirect wall movement and deletion", () => {
  const p = fixture(),
    before = JSON.stringify(p),
    r = p.rooms[0];
  assert.throws(
    () => translateSelection(p, [r.id], { x: 100, y: 0 }),
    /Unlock/,
  );
  assert.throws(
    () => translateSelection(p, [p.walls[0].id], { x: 0, y: 100 }),
    /Unlock/,
  );
  assert.throws(
    () => resizeRoom(p, r.id, { x: 0, y: 0, width: 4500, height: 4000 }),
    /Unlock/,
  );
  assert.throws(() => deleteSelection(p, [r.id]), /Unlock/);
  assert.throws(() => deleteSelection(p, [p.walls[0].id]), /Unlock/);
  assert.equal(JSON.stringify(p), before);
  const split = splitWall(p, p.walls[0].id, { x: 2000, y: 0 });
  assert.doesNotThrow(() => assertFixedRooms(p, split));
});
test("furniture and finishes remain editable inside a fixed room", () => {
  const p = fixture(),
    type = catalogue.find((t) => t.id === "chair")!,
    item = makeItem(type, type.variants[0], { x: 2000, y: 2000 });
  p.items.push(item);
  const n = translateSelection(p, [item.id], { x: 200, y: 0 });
  assert.equal(n.items[0].x, 2200);
  assert.deepEqual(n.rooms, p.rooms);
  n.rooms[0].name = "Living";
  n.rooms[0].color = "#abcdef";
  assert.doesNotThrow(() => assertFixedRooms(p, n));
});
test("shared boundary editing requires unlocking both rooms", () => {
  const p = fixture();
  rectangle(p, { x: 4000, y: 0 }, { x: 8000, y: 4000 }, "Next");
  p.rooms[0].locked = false;
  const wall = p.walls.find((w) => w.a.x === 4000 && w.b.x === 4000)!;
  assert.throws(
    () => translateSelection(p, [wall.id], { x: 100, y: 0 }),
    /Next/,
  );
  p.rooms[1].locked = false;
  assert.doesNotThrow(() => translateSelection(p, [wall.id], { x: 100, y: 0 }));
});

test("fixed rooms protect interior partitions independently of room polygon points", () => {
  const p = fixture(),
    partition = {
      id: "partition",
      a: { x: 1000, y: 1000 },
      b: { x: 3000, y: 1000 },
      thickness: 120,
      height: 2700,
    };
  p.walls.push(partition);
  assert(wallFixed(p, partition.id));
  assert.throws(
    () => translateSelection(p, [partition.id], { x: 0, y: 300 }),
    /Unlock/,
  );
  for (const patch of [
    { thickness: 200 },
    { height: 3000 },
    { a: { x: 1200, y: 1000 } },
  ]) {
    const next = clone(p);
    Object.assign(
      next.walls.find((w) => w.id === partition.id)!,
      patch,
    );
    assert.throws(() => assertFixedRooms(p, next), /Unlock/);
  }
  p.rooms[0].locked = false;
  assert(!wallFixed(p, partition.id));
  assert.doesNotThrow(() =>
    translateSelection(p, [partition.id], { x: 0, y: 300 }),
  );
});

test("individual wall locks work without a room and survive save/reopen", () => {
  const p = blank("Home");
  p.walls = [
    {
      id: "standalone",
      a: { x: 0, y: 0 },
      b: { x: 3000, y: 0 },
      thickness: 150,
    },
  ];
  setWallLocks(p, ["standalone"], true);
  assert(wallFixed(p, "standalone"));
  assert.throws(
    () => translateSelection(p, ["standalone"], { x: 0, y: 200 }),
    /fixed wall/,
  );
  assert.throws(() => splitWall(p, "standalone", { x: 1000, y: 0 }), /Unlock/);
  const n = validatePlan(JSON.parse(JSON.stringify(p)));
  assert(n.walls[0].locked);
  setWallLocks(n, ["standalone"], false);
  assert(!wallFixed(n, "standalone"));
  assert.equal(
    translateSelection(n, ["standalone"], { x: 0, y: 200 }).walls[0].a.y,
    200,
  );
});
test("unlock wall releases inherited room lock; explicitly fixed neighbours stay protected", () => {
  const p = fixture(),
    selected = p.walls[0],
    other = p.walls[2];
  setWallLocks(p, [other.id], true);
  setWallLocks(p, [selected.id], false);
  assert.equal(p.rooms[0].locked, false);
  assert(!wallFixed(p, selected.id));
  assert(wallFixed(p, other.id));
  assert.doesNotThrow(() =>
    translateSelection(p, [selected.id], { x: 0, y: -200 }),
  );
  assert.throws(
    () => translateSelection(p, [other.id], { x: 0, y: 200 }),
    /fixed wall/,
  );
});
