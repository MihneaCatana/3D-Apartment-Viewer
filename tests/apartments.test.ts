import { test } from "node:test";
import assert from "node:assert/strict";
import { apartment, apartmentArea } from "../src/apartments.ts";
import type { ApartmentSize } from "../src/apartments.ts";
import {
  validatePlan,
  clone,
  blank,
  rectangle,
  distance,
  corners,
  inside,
} from "../src/model.ts";
import { objectTouchesWall, objectsOverlap } from "../src/placement.ts";
import { floorPresets, floorPattern } from "../src/flooring.ts";
import { vector } from "../src/render.ts";
import { duplicateSelection } from "../src/editing.ts";
import { catalogue } from "../src/catalogue.ts";
import { doorSweep } from "../src/services.ts";

for (const count of [1, 2, 3, 4] as ApartmentSize[])
  test(`${count}-room apartment has clear furniture, connected rooms and valid openings`, () => {
    const p = apartment(count);
    validatePlan(p);
    assert.equal(
      p.rooms.filter((r) => /Bedroom|Living/.test(r.name)).length,
      count,
    );
    assert(p.rooms.some((r) => r.name === "Kitchen"));
    assert(p.rooms.some((r) => r.name === "Bathroom"));
    const kitchen = p.rooms.find((r) => r.name === "Kitchen")!;
    const bathroom = p.rooms.find((r) => r.name === "Bathroom")!;
    const contents = (room: typeof kitchen) =>
      p.items.filter((i) => inside(i, room.points));
    const kitchenItems = contents(kitchen),
      bathItems = contents(bathroom);
    assert(
      kitchenItems.some((i) => i.appearance?.fixture === "sink"),
      "Kitchen needs a sink",
    );
    assert(
      kitchenItems.some((i) => i.appearance?.fixture === "hob"),
      "Kitchen needs a hob",
    );
    assert(
      kitchenItems.some((i) => i.typeId === "home-fridge"),
      "Kitchen needs a fridge",
    );
    for (const type of ["toilet", "bathroom-basin", "bathtub"])
      assert(
        bathItems.some((i) => i.typeId === type),
        `Bathroom needs ${type}`,
      );
    const overlaps = (
      a: { x: number; y: number }[],
      b: { x: number; y: number }[],
    ) =>
      [a, b].every((poly) =>
        poly.every((point, k) => {
          const next = poly[(k + 1) % poly.length],
            normal = { x: point.y - next.y, y: next.x - point.x };
          const project = (points: typeof a) =>
            points.map((p) => p.x * normal.x + p.y * normal.y);
          const x = project(a),
            y = project(b);
          return (
            Math.max(...x) > Math.min(...y) + 1e-6 &&
            Math.max(...y) > Math.min(...x) + 1e-6
          );
        }),
      );
    for (const door of p.openings.filter((o) => o.kind === "door"))
      for (const item of p.items)
        assert(
          !overlaps(doorSweep(p, door), corners(item)),
          `${item.typeName} blocks a door swing`,
        );

    assert(p.rooms.some((r) => /Hall|Entry/.test(r.name)));
    assert(p.rooms.every((r) => r.floor));
    assert(apartmentArea(p) > 30);
    for (let k = 0; k < p.items.length; k++) {
      const i = p.items[k];
      assert(p.rooms.some((r) => corners(i).every((q) => inside(q, r.points))));
      assert(
        !p.walls.some((w) => objectTouchesWall(i, w)),
        i.typeName + " intersects wall",
      );
      assert(
        !p.items.slice(k + 1).some((o) => objectsOverlap(i, o)),
        i.typeName + " overlaps furniture",
      );
      assert.equal(i.variant.sku, undefined);
      assert.equal(i.variant.price, undefined);
    }
    const owners = (wallId: string) => {
      const w = p.walls.find((w) => w.id === wallId)!;
      return p.rooms
        .filter((r) =>
          r.points.some((a, k) => {
            const b = r.points[(k + 1) % r.points.length];
            return (
              (distance(a, w.a) < 1 && distance(b, w.b) < 1) ||
              (distance(a, w.b) < 1 && distance(b, w.a) < 1)
            );
          }),
        )
        .map((r) => r.id);
    };
    const doors = p.openings.filter((o) => o.kind === "door"),
      entry = doors.find((o) => owners(o.wallId).length === 1);
    assert(entry);
    const reachable = new Set(owners(entry.wallId));
    for (let k = 0; k < p.rooms.length; k++)
      for (const door of doors) {
        const ids = owners(door.wallId);
        if (ids.some((id) => reachable.has(id)))
          ids.forEach((id) => reachable.add(id));
      }
    assert.equal(
      reachable.size,
      p.rooms.length,
      "Every room must be reachable from the entrance",
    );
    assert(p.openings.filter((o) => o.kind === "window").length >= count);
  });
test("templates are independent editable copies and never alter the catalogue", () => {
  const before = JSON.stringify(catalogue),
    a = apartment(3),
    b = apartment(3);
  assert.notEqual(a.id, b.id);
  assert.notEqual(a.rooms[0].id, b.rooms[0].id);
  a.rooms[0].floor!.color = "#123456";
  a.items[0].variant.width = 1200;
  assert.notEqual(a.rooms[0].floor!.color, b.rooms[0].floor!.color);
  assert.equal(before, JSON.stringify(catalogue));
  assert.deepEqual(validatePlan(JSON.parse(JSON.stringify(b))), b);
});
test("all floor finishes are self-contained and preserve physical scale and rotation", () => {
  for (const p of floorPresets) {
    const svg = floorPattern("room-a", { ...p.floor, rotation: 90, scale: 2 });
    assert.match(svg, /patternUnits="userSpaceOnUse"/);
    assert.match(svg, /rotate\(90 /);
    assert.doesNotMatch(svg, /NaN|Infinity|https?:|<image|<script/);
  }
  const p = apartment(4),
    svg = vector(p),
    ids = [...svg.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.match(svg, /data-floor="herringbone"/);
});
test("unsafe or malformed floor imports are rejected while legacy rooms remain valid", () => {
  const p = apartment(2),
    base = p.rooms[0].floor!;
  for (const floor of [
    null,
    [],
    { ...base, material: "unknown" },
    { ...base, color: "url(evil)" },
    { ...base, secondaryColor: "red" },
    { ...base, rotation: NaN },
    { ...base, rotation: 361 },
    { ...base, scale: 0 },
    { ...base, scale: 10 },
    { ...base, unknown: true },
  ]) {
    const n = clone(p);
    n.rooms[0].floor = floor as any;
    assert.throws(() => validatePlan(n));
  }
  const legacy = blank();
  rectangle(legacy, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Legacy");
  validatePlan(legacy);
  assert.equal(legacy.rooms[0].floor, undefined);
});
test("duplicated rooms retain independent floor settings and distinct export pattern IDs", () => {
  const p = apartment(1),
    n = duplicateSelection(p, [p.rooms[0].id]).plan,
    copy = n.rooms.at(-1)!;
  assert.deepEqual(copy.floor, p.rooms[0].floor);
  copy.floor!.rotation = 90;
  assert.notEqual(copy.floor!.rotation, p.rooms[0].floor!.rotation);
  const ids = [...vector(n).matchAll(/<pattern id="([^"]+)"/g)].map(
    (m) => m[1],
  );
  assert.equal(new Set(ids).size, ids.length);
});
