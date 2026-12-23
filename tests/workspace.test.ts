import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blank,
  rectangle,
  clone,
  validatePlan,
  validOpening,
} from "../src/plan/model.ts";
import { insertOpening } from "../src/plan/geometry/editing.ts";
test("contextual opening insertion finds another gap when midpoint is occupied", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 6000, y: 4000 }, "Room");
  const wall = p.walls[0];
  const door = insertOpening(p, wall.id, "door");
  const n = insertOpening(door, wall.id, "window");
  assert.equal(n.openings.length, 2);
  assert.notEqual(n.openings[0].t, n.openings[1].t);
  assert(n.openings.every((o) => validOpening(n, o)));
  assert.equal(p.openings.length, 0);
});
test("a full wall rejects a contextual opening without changing the source plan", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 1500, y: 2000 }, "Room");
  const n = insertOpening(p, p.walls[0].id, "door"),
    before = JSON.stringify(n);
  assert.throws(
    () => insertOpening(n, p.walls[0].id, "window"),
    /no gap wide enough/,
  );
  assert.equal(JSON.stringify(n), before);
});
test("room colours round trip and unsafe fill values are refused", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Room");
  p.rooms[0].color = "#cbd8ce";
  assert.deepEqual(validatePlan(JSON.parse(JSON.stringify(p))), p);
  const bad: any = clone(p);
  bad.rooms[0].color = "url(https://example.com/a.svg)";
  assert.throws(() => validatePlan(bad));
});
