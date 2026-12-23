import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, rectangle } from "../src/plan/model.ts";
import { snapPoint } from "../src/editor/snapping.ts";

test("snapping prefers endpoints, then wall projections, then the grid", () => {
  const plan = blank();
  rectangle(plan, { x: 0, y: 0 }, { x: 1000, y: 1000 }, "Room");
  const options = { enabled: true, plan, excluded: [], threshold: 40, tool: "wall", grid: 100 };
  assert.deepEqual(snapPoint({ x: 12, y: 8 }, options), { point: { x: 0, y: 0 }, target: { x: 0, y: 0 } });
  assert.deepEqual(snapPoint({ x: 430, y: 10 }, options), { point: { x: 430, y: 0 }, target: { x: 430, y: 0 } });
  assert.deepEqual(snapPoint({ x: 430, y: 230 }, options), { point: { x: 400, y: 200 }, target: null });
  assert.deepEqual(snapPoint({ x: 12, y: 8 }, { ...options, enabled: false }), { point: { x: 12, y: 8 }, target: null });
  assert.deepEqual(snapPoint({ x: 12, y: 8 }, { ...options, excluded: [{ x: 0, y: 0 }] }), { point: { x: 0, y: 0 }, target: null });
});
