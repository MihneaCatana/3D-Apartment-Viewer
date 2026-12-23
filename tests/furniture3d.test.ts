import { wallMounted, isRug } from "../src/plan/items/decor.ts";
import { apartment } from "../src/plan/templates/apartments.ts";
import { inside } from "../src/plan/model.ts";
import { canWalk, roomView } from "../src/rendering/three/walkthrough.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { catalogue } from "../src/plan/items/catalogue.ts";
import { makeItem } from "../src/plan/model.ts";
import { builderFor, furnitureWorkshop } from "../src/rendering/three/furniture/workshop.ts";

test("each catalogue variant has a builder and fits its plan footprint", () => {
  const workshop = furnitureWorkshop();
  for (const type of catalogue)
    for (const variant of type.variants) {
      const item = makeItem(type, variant, { x: 780, y: 420 });
      const before = structuredClone(item);
      assert.ok(builderFor(item), type.id);
      const model = workshop.make(item);
      assert.deepEqual(item, before);
      const bounds = new T.Box3().setFromObject(model, true);
      assert.ok(
        wallMounted(item)
          ? bounds.min.y > 1 && bounds.max.y < 2.2
          : isRug(item)
            ? bounds.min.y > 0.005 && bounds.max.y < 0.025
            : bounds.max.y > 0.2 && Math.abs(bounds.min.y) < 0.01,
        variant.id,
      );
      for (const point of [bounds.min, bounds.max]) {
        assert.ok(
          Math.abs(point.x) <= variant.width / 2000 + 0.0001,
          variant.id,
        );
        assert.ok(
          Math.abs(point.z) <= variant.depth / 2000 + 0.0001,
          variant.id,
        );
      }
      model.traverse((o) => {
        if (!(o instanceof T.Mesh)) return;
        for (const name of ["position", "normal", "uv"])
          assert.ok(
            o.geometry.attributes[name].array.every(Number.isFinite),
            variant.id + " " + name,
          );
      });
    }
  workshop.dispose();
});

test("chaise seats extend on the selected side and mirror as a unit", () => {
  const type = catalogue.find((t) => t.id === "sofa")!;
  const item = makeItem(type, type.variants[0], { x: 0, y: 0 });
  const workshop = furnitureWorkshop();
  for (const form of ["chaise-left", "chaise-right"] as const)
    for (const mirrored of [false, true]) {
      item.appearance = { form, mirrored, detailCount: 3 };
      const model = workshop.make(item);
      model.updateMatrixWorld();
      const ray = new T.Raycaster(
        new T.Vector3(
          (form === "chaise-left" ? -1 : 1) * (mirrored ? -1 : 1) * 0.43,
          1,
          0.36,
        ),
        new T.Vector3(0, -1, 0),
      );
      assert.ok(ray.intersectObject(model)[0].point.y > 0.42);
      ray.ray.origin.x *= -1;
      assert.ok(ray.intersectObject(model)[0].point.y < 0.1);
    }
  workshop.dispose();
});

test("unknown imported shapes still render and catalogue overrides can reuse 2D shapes", () => {
  const workshop = furnitureWorkshop();
  const t = catalogue.find((t) => t.id === "kitchen-sink")!;
  const item = makeItem(t, t.variants[0], { x: 0, y: 0 });
  assert.notEqual(
    builderFor(item),
    builderFor({ ...item, typeId: "bathroom-basin" }),
  );
  const unknown = { ...item, typeId: "constructor", shape: "__proto__" };
  assert.equal(builderFor(unknown), undefined);
  assert.ok(workshop.make(unknown).children.length > 1);
  workshop.dispose();
});

test("customizing a finish preserves the base tint and shares materials across matching items", () => {
  const workshop = furnitureWorkshop();
  const t = catalogue.find((t) => t.id === "sofa")!;
  const item = makeItem(t, t.variants[0], { x: 0, y: 0 });
  item.appearance = {
    surfaceFinish: "velvet",
    legMaterial: "metal",
    accentColor: "#bbefe4",
  };
  const fabrics = (g: T.Group) =>
    g.children
      .filter(
        (o): o is T.Mesh<T.BufferGeometry, T.MeshPhysicalMaterial> =>
          o instanceof T.Mesh && o.material.name === "velvet",
      )
      .map((o) => o.material);
  const first = fabrics(workshop.make(item));
  assert.ok(
    first.some((m) => m.color.getHexString() === item.variant.color.slice(1)),
  );
  assert.ok(first.some((m) => m.color.getHexString() === "bbefe4"));
  assert.equal(fabrics(workshop.make(item))[0], first[0]);
  let disposed = false;
  first[0].addEventListener("dispose", () => {
    disposed = true;
  });
  workshop.dispose();
  assert.ok(disposed);
});

test("room views keep the camera in clear space, facing the furniture", () => {
  for (const size of [1, 2, 3, 4] as const) {
    const plan = apartment(size);
    for (const room of plan.rooms) {
      const view = roomView(plan, room)!;
      assert.ok(
        inside(view.start, room.points) && canWalk(plan, view.start),
        room.name,
      );
      assert.ok(Number.isFinite(view.yaw) && view.pitch < 0);
    }
  }
});

test("a compact kitchen opens toward the sink run with space to see the counter", () => {
  const plan = apartment(3);
  const room = plan.rooms.find((r) => r.name === "Kitchen")!;
  const sink = plan.items.find((i) => i.appearance?.fixture === "sink")!;
  const { start, yaw } = roomView(plan, room)!;
  const dx = start.x - sink.x,
    dy = start.y - sink.y;
  assert.ok(Math.hypot(dx, dy) > 1200);
  assert.ok(Math.abs(yaw - Math.atan2(dx, dy)) < 0.001);
});
