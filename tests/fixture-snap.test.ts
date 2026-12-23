import { test } from "node:test";
import assert from "node:assert/strict";
import { blank, rectangle, makeItem } from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  snapFixture,
  objectTouchesWall,
  objectsOverlap,
} from "../src/plan/geometry/placement.ts";
import { bounds } from "../src/rendering/svg/render.ts";

test("fixtures snap to wall faces and neighboring cabinets without intersecting", () => {
  const p = blank();
  rectangle(p, { x: 0, y: 0 }, { x: 5000, y: 5000 }, "Kitchen");
  const type = catalogue.find((t) => t.id === "kitchen-base")!;
  const first = makeItem(type, type.variants[0], { x: 1000, y: 410 });
  p.items = [first];
  snapFixture(p, first.id);
  assert.equal(first.y, first.variant.depth / 2 + p.walls[0].thickness / 2 + 1);
  assert(!p.walls.some((w) => objectTouchesWall(first, w)));
  const second = makeItem(type, type.variants[0], {
    x: first.x + first.variant.width + 40,
    y: first.y + 10,
  });
  p.items.push(second);
  snapFixture(p, second.id);
  assert.equal(second.x, first.x + first.variant.width);
  assert.equal(second.y, first.y);
  assert(!objectsOverlap(first, second));
});
test("export bounds include visible utility points but ignore hidden ones", () => {
  const p = blank();
  p.services = [
    {
      id: "visible",
      kind: "water",
      x: 30000,
      y: 12000,
      note: "",
      locked: false,
      visible: true,
    },
    {
      id: "hidden",
      kind: "power",
      x: 90000,
      y: 90000,
      note: "",
      locked: false,
      visible: false,
    },
  ];
  const b = bounds(p);
  assert(b.x + b.w > 30000);
  assert(b.x + b.w < 90000);
});
