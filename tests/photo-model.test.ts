import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blocks,
  validPhotoModel,
  type PhotoModel,
} from "../src/plan/items/photo-model.ts";
import { validateVariant } from "../src/plan/model.ts";

const top = "1".repeat(64 * 8);
const legs = (size: number) =>
  top +
  ("1".repeat(size) + "0".repeat(64 - 2 * size) + "1".repeat(size)).repeat(56);
test("two table outlines form a single top and four distinct legs", () => {
  const parts = blocks([legs(5), legs(8)]);
  assert.equal(parts.length, 5);
  assert.deepEqual(parts[0], {
    left: 0,
    right: 64,
    top: 0,
    bottom: 8,
    near: 0,
    far: 64,
  });
  assert.deepEqual(parts[1], {
    left: 0,
    right: 5,
    top: 8,
    bottom: 64,
    near: 0,
    far: 8,
  });
});
test("photo snapshots require fixed dimensions, local views and overlapping masks", () => {
  const model: PhotoModel = {
    height: 740,
    views: Array(2).fill("data:image/jpeg;base64,/9j/2Q=="),
    masks: [legs(5), legs(8)],
  };
  const v = {
    id: "desk",
    name: "Desk",
    width: 1200,
    depth: 650,
    color: "#abcdef",
    fixed: true,
    photoModel: model,
  };
  assert.ok(validateVariant(JSON.parse(JSON.stringify(v))));
  assert.ok(!validateVariant({ ...v, fixed: false }));
  assert.ok(
    !validPhotoModel({
      ...model,
      views: [model.views[0], "https://example.com/image.jpg"],
    }),
  );
  assert.ok(!validPhotoModel({ ...model, masks: [legs(5), "0".repeat(4096)] }));
});
