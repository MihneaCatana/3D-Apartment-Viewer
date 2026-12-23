import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  blank,
  rectangle,
  makeItem,
  clone,
  validatePlan,
} from "../src/plan/model.ts";
import { resolveObjectPlacements, objectsOverlap } from "../src/plan/geometry/placement.ts";
import { canWalk } from "../src/rendering/three/walkthrough.ts";
import { vector } from "../src/rendering/svg/render.ts";

function room() {
  const p = blank("Home");
  rectangle(p, { x: 0, y: 0 }, { x: 5000, y: 4200 }, "Living");
  return p;
}
function item(id: string, x: number, y: number) {
  const type = catalogue.find((t) => t.id === id)!;
  return makeItem(type, type.variants[0], { x, y });
}
test("a rug can slide under a sofa and remain walkable and drawn behind it", () => {
  const before = room();
  const sofa = item("sofa", 2400, 1200);
  before.items.push(sofa);
  const p = clone(before);
  const rug = item("woven-rug", 2400, 1750);
  p.items.push(rug);
  resolveObjectPlacements(p, before);
  assert.equal(rug.y, 1750);
  assert.equal(objectsOverlap(sofa, rug), false);
  assert.equal(canWalk(p, { x: 2400, y: 2100 }), true);
  assert.equal(canWalk(p, sofa), false);
  assert.ok(objectsOverlap(rug, item("round-rug", 2400, 1750)));
  const svg = vector(p);
  assert.ok(
    svg.indexOf('data-furniture="rug"') < svg.indexOf('data-furniture="sofa"'),
  );
});
test("art faces inward, clears openings and remounts on drag", () => {
  const before = room();
  const top = before.walls.find((w) => w.a.y === 0 && w.b.y === 0)!;
  before.openings.push({
    id: "window",
    wallId: top.id,
    t: 0.5,
    width: 1200,
    kind: "window",
    flip: false,
  });
  const p = clone(before),
    frame = item("landscape", 2500, 100);
  p.items.push(frame);
  resolveObjectPlacements(p, before);
  assert.equal(frame.rotation, 0);
  assert.ok(Math.abs(frame.x - 2500) > 600 + frame.variant.width / 2);
  assert.equal(frame.y, (top.thickness + frame.variant.depth) / 2 + 1);
  const next = clone(p);
  Object.assign(next.items[0], { x: 4900, y: 2100 });
  resolveObjectPlacements(next, p);
  assert.equal(next.items[0].rotation, 90);
  assert.ok(next.items[0].x > 4800);
  validatePlan(JSON.parse(JSON.stringify(next)));
});
