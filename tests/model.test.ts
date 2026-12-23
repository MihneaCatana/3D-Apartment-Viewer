import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  blank,
  starter,
  rectangle,
  moveJunction,
  validatePlan,
  validateCatalogue,
  makeItem,
  itemLines,
  estimate,
  clone,
  validOpening,
  netArea,
  uid,
} from "../src/plan/model.ts";

test("starter collections contain the legacy variants and bathroom, kitchen decor and apartment pieces", () => {
  assert.equal(validateCatalogue(catalogue).length, 51);
  assert.equal(catalogue.flatMap((t) => t.variants).length, 115);
  validatePlan(starter("Shop", catalogue));
  validatePlan(starter("Home", catalogue));
});
test("adjacent rectangles share one wall and moving a junction updates both rooms", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
  rectangle(p, { x: 4000, y: 0 }, { x: 8000, y: 4000 }, "B");
  assert.equal(p.walls.length, 7);
  const moved = moveJunction(p, { x: 4000, y: 0 }, { x: 4500, y: 0 });
  assert.equal(moved.rooms[0].points[1].x, 4500);
  assert.equal(moved.rooms[1].points[0].x, 4500);
  assert.equal(p.rooms[0].points[1].x, 4000);
});
test("wall contraction rejects an opening that no longer fits atomically", () => {
  const p = starter("Shop", catalogue);
  const w = p.walls[2];
  const before = JSON.stringify(p);
  assert.throws(() => moveJunction(p, w.b, { x: w.a.x - 500, y: w.a.y }));
  assert.equal(JSON.stringify(p), before);
});
test("overlapping openings are rejected", () => {
  const p = starter("Shop", catalogue);
  assert.equal(validOpening(p, { ...p.openings[0], id: "another" }), false);
});
test("variant snapshots survive file round trips without the source catalogue", () => {
  const p = starter("Home", catalogue);
  const snapshot = JSON.stringify(p);
  const restored = validatePlan(JSON.parse(snapshot));
  assert.deepEqual(restored, p);
  const original = catalogue[8].variants[0].width;
  restored.items[0].variant.width = 777;
  assert.equal(catalogue[8].variants[0].width, original);
});
test("item list separates variants and refuses mixed currency totals", () => {
  const p = blank(),
    t = catalogue[0];
  p.items = [
    makeItem(t, t.variants[0], { x: 0, y: 0 }),
    makeItem(t, t.variants[0], { x: 0, y: 0 }),
    makeItem(t, t.variants[1], { x: 0, y: 0 }),
  ];
  assert.deepEqual(
    itemLines(p).map((l) => l.quantity),
    [2, 1],
  );
  assert.equal(
    estimate(p).total,
    2 * t.variants[0].price! + t.variants[1].price!,
  );
  p.items[2].variant.currency = "USD";
  assert.equal(estimate(p).mixed, true);
  assert.equal(estimate(p).total, null);
});
test("malformed geometry and executable reference images are refused", () => {
  const p = starter("Home", catalogue);
  const a = clone(p);
  a.items[0].x = Infinity;
  assert.throws(() => validatePlan(a));
  const b: any = clone(p);
  b.underlay = {
    data: 'data:image/svg+xml,<svg onload="alert(1)"/>',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    opacity: 0.5,
  };
  assert.throws(() => validatePlan(b));
  const c: any = clone(p);
  c.items[0].variant.color = 'red" onload="alert(1)';
  assert.throws(() => validatePlan(c));
});
test("partially shared walls split at junctions without duplicate segments", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
  rectangle(p, { x: 4000, y: 0 }, { x: 7000, y: 2000 }, "B");
  validatePlan(p);
  assert.equal(
    p.walls.filter((w) => w.a.x === 4000 && w.b.x === 4000).length,
    2,
  );
  assert.equal(p.rooms[0].points.length, 5);
});
test("internal floor area accounts for wall thickness", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
  assert.equal(netArea(p.rooms[0], p), 3850 * 3850);
});
test("crossing walls and self crossing rooms are rejected", () => {
  const p = blank();
  p.walls = [
    { id: uid(), a: { x: 0, y: 0 }, b: { x: 1000, y: 1000 }, thickness: 150 },
    { id: uid(), a: { x: 1000, y: 0 }, b: { x: 0, y: 1000 }, thickness: 150 },
  ];
  assert.throws(() => validatePlan(p));
});

test("priced products require currency and resizable items cannot retain product associations", () => {
  const missingCurrency = clone(catalogue);
  delete missingCurrency[0].variants[0].currency;
  assert.throws(() => validateCatalogue(missingCurrency));
  const resizable = clone(catalogue);
  resizable[0].variants[0].fixed = false;
  assert.throws(() => validateCatalogue(resizable));
});
