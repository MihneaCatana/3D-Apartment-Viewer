import { test } from "node:test";
import assert from "node:assert/strict";
import { apartment } from "../src/plan/templates/apartments.ts";
import {
  applyMaterial,
  materialPresets,
  copyLook,
  pasteLook,
  appearanceSummary,
} from "../src/plan/items/appearance.ts";
import { validatePlan, clone } from "../src/plan/model.ts";
test("retailer finish samples and component choices survive project exchange and copying", () => {
  const p = apartment(2),
    sofa = p.items.find((i) => i.typeId === "sofa")!;
  for (const sample of materialPresets) {
    const n = applyMaterial(p, sofa.id, sample.id),
      i = n.items.find((i) => i.id === sofa.id)!;
    i.appearance!.legColor = "#706050";
    i.appearance!.legMaterial = "metal";
    i.appearance!.topColor = "#e0d1b2";
    i.appearance!.frontColor = "#304050";
    i.appearance!.hardwareColor = "#778899";
    const round = validatePlan(JSON.parse(JSON.stringify(n)));
    assert.equal(
      round.items.find((i) => i.id === sofa.id)!.appearance!.surfaceFinish,
      sample.id,
    );
    assert(appearanceSummary(i).includes(sample.id));
    const target = n.items.find((i) => i.typeId === "bed")!;
    const copy = pasteLook(n, [target.id], copyLook(i)).items.find(
      (i) => i.id === target.id,
    )!;
    assert.equal(copy.appearance!.surfaceFinish, sample.id);
    assert.equal(copy.appearance!.legColor, "#706050");
    assert.equal(copy.appearance!.topColor, "#e0d1b2");
  }
  const bad = clone(p);
  bad.items[0].appearance!.surfaceFinish = "invalid" as any;
  assert.throws(() => validatePlan(bad));
});
