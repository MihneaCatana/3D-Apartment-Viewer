import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogue } from "../src/plan/items/catalogue.ts";
import {
  blank,
  makeItem,
  clone,
  validatePlan,
  itemLines,
} from "../src/plan/model.ts";
import {
  customizeItem,
  applyMaterial,
  copyLook,
  pasteLook,
} from "../src/plan/items/appearance.ts";
import { renderSymbol } from "../src/rendering/svg/symbols.ts";
import { vector, csv } from "../src/rendering/svg/render.ts";

const fixture = () => {
  const p = blank(),
    t = catalogue.find((t) => t.id === "sofa")!;
  p.items = [
    makeItem(t, t.variants[0], { x: 2300, y: 1800 }),
    makeItem(t, t.variants[0], { x: 5300, y: 1800 }),
  ];
  p.items[0].rotation = 35;
  return p;
};
test("customization creates an independent unpriced planning copy, preserving placement", () => {
  const p = fixture(),
    before = JSON.stringify(p),
    cat = JSON.stringify(catalogue),
    n = customizeItem(p, p.items[0].id),
    i = n.items[0];
  assert.equal(JSON.stringify(p), before);
  assert.equal(JSON.stringify(catalogue), cat);
  assert.equal(i.x, p.items[0].x);
  assert.equal(i.y, p.items[0].y);
  assert.equal(i.rotation, 35);
  assert.equal(i.variant.width, p.items[0].variant.width);
  assert.equal(i.variant.fixed, false);
  assert.equal(i.variant.sku, undefined);
  assert.equal(i.variant.price, undefined);
  assert.equal(i.variant.currency, undefined);
  assert.deepEqual(n.items[1], p.items[1]);
  p.items[0].locked = true;
  assert.throws(() => customizeItem(p, p.items[0].id), /Unlock/);
});
test("copying a finish preserves target geometry, details and locked objects", () => {
  const p = fixture(),
    n = applyMaterial(p, p.items[0].id, "fabric");
  n.items[0].appearance!.form = "chaise-left";
  n.items[0].appearance!.detailCount = 4;
  const a = copyLook(n.items[0]),
    q = pasteLook(n, [n.items[1].id], a);
  assert.equal(q.items[1].appearance!.material, "fabric");
  assert.equal(q.items[1].appearance!.form, undefined);
  assert.equal(q.items[1].rotation, 0);
  assert.equal(q.items[1].variant.sku, undefined);
  q.items[1].locked = true;
  assert.throws(() => pasteLook(q, [q.items[1].id], a), /unlocked/);
  assert.deepEqual(
    pasteLook(
      q,
      q.items.map((i) => i.id),
      a,
    ).items[1],
    q.items[1],
  );
});
test("appearance schema rejects invalid data and product-linked visual overrides", () => {
  const base = fixture(),
    p = customizeItem(base, base.items[0].id);
  for (const invalid of [
    { material: "velvet" },
    { accentColor: "url(evil)" },
    { detailCount: 0 },
    { detailCount: 9 },
    { mirrored: "yes" },
    { form: "triangle" },
    { unknown: true },
  ]) {
    const n = clone(p);
    n.items[0].appearance = invalid as any;
    assert.throws(() => validatePlan(n));
  }
  const linked = clone(base);
  linked.items[0].appearance = { material: "wood" };
  assert.throws(() => validatePlan(linked));
  const long = clone(p);
  long.items[0].label = "x".repeat(101);
  assert.throws(() => validatePlan(long));
});
test("all catalogue symbols and tiny footprints render finite scalable geometry", () => {
  for (const t of catalogue)
    for (const size of [10, 1600])
      for (const form of [
        "default",
        "chaise-left",
        "chaise-right",
        "rounded",
        "ellipse",
      ] as const) {
        const svg = renderSymbol(
          t.shape,
          size,
          size,
          "#8da99d",
          undefined,
          { form, detailCount: 1, material: "wood" },
          t.id,
        );
        assert.doesNotMatch(svg, /NaN|Infinity|undefined/);
        assert.match(svg, /<pattern /);
      }
  assert.notEqual(
    renderSymbol("sofa", 1600, 900, "#8da99d"),
    renderSymbol("sofa", 1600, 900, "#8da99d", undefined, {
      form: "chaise-left",
    }),
  );
});
test("custom looks round trip, group independently and appear in vector and CSV exports", () => {
  const p = fixture(),
    n = applyMaterial(p, p.items[0].id, "wood");
  const a = n.items[0];
  a.label = "Reading sofa";
  a.appearance = {
    ...a.appearance,
    mirrored: true,
    showLabel: true,
    form: "chaise-left",
    detailCount: 2,
  };
  assert.deepEqual(validatePlan(JSON.parse(JSON.stringify(n))), n);
  assert.equal(itemLines(n).length, 2);
  n.items[1] = clone(a);
  n.items[1].id = "second";
  n.items[1].appearance!.material = "stone";
  assert.equal(itemLines(n).length, 2);
  const svg = vector(n);
  assert.match(svg, /Reading sofa/);
  assert.match(svg, /scale\(-1 1\)/);
  const ids = [...svg.matchAll(/<pattern id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, 2);
  assert.match(csv(n), /Appearance/);
  assert.match(csv(n), /chaise-left/);
});
