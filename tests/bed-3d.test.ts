import { test } from "node:test";
import assert from "node:assert/strict";
import { apartment } from "../src/apartments.ts";
import { validatePlan, clone, itemLines } from "../src/model.ts";
import { renderSymbol } from "../src/symbols.ts";
test("bed choices and headboard round-trip and group as configured", () => {
  const p = apartment(2),
    bed = p.items.find((i) => i.shape === "bed")!;
  bed.appearance!.headboard = "tufted";
  bed.appearance!.detailCount = 4;
  bed.bedChoices = {
    A: { color: "#aabbcc", appearance: { headboard: "plain", detailCount: 2 } },
    B: {
      color: "#334455",
      appearance: { headboard: "tufted", detailCount: 4 },
    },
  };
  const n = validatePlan(JSON.parse(JSON.stringify(p)));
  assert.deepEqual(
    n.items.find((i) => i.id === bed.id)!.bedChoices,
    bed.bedChoices,
  );
  const bad = clone(p);
  bad.items.find((i) => i.id === bed.id)!.appearance!.headboard = "fake" as any;
  assert.throws(() => validatePlan(bad));
  assert.notEqual(
    renderSymbol(
      bed.shape,
      bed.variant.width,
      bed.variant.depth,
      bed.variant.color,
      bed.variant.footprint,
      bed.appearance,
    ),
    renderSymbol(
      bed.shape,
      bed.variant.width,
      bed.variant.depth,
      bed.variant.color,
      bed.variant.footprint,
      { ...bed.appearance, headboard: "plain" },
    ),
  );
});
