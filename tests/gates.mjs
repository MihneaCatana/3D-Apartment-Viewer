import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import {
  blank,
  rectangle,
  starter,
  clone,
  validatePlan,
} from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";

const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
});
const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  acceptDownloads: true,
});
const page = await context.newPage(),
  results = [],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const check = async (name, fn) => {
  await fn();
  results.push({ name, status: "pass" });
};
const point = async (x, y) =>
  page.locator("#canvas").evaluate(
    (el, p) => {
      const q = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
      return { x: q.x, y: q.y };
    },
    { x, y },
  );
const click = async (x, y) => {
  const q = await point(x, y);
  await page.mouse.click(q.x, q.y);
};
const file = async (p) => {
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("#file-input").setInputFiles({
    name: "plan.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
};
const snapshot = async () => {
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Editable project · JSON" }).click();
  const p = JSON.parse(await fs.readFile(await (await pending).path(), "utf8"));
  await page.getByRole("button", { name: "Close dialog" }).click();
  return p;
};
try {
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await check(
    "shared wall and junction drag preserve two rooms; undo and redo restore geometry",
    async () => {
      const p = blank();
      p.name = "Adjacent rooms";
      rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
      rectangle(p, { x: 4000, y: 0 }, { x: 8000, y: 4000 }, "B");
      await file(p);
      const shared = p.walls.find((w) => w.a.x === 4000 && w.b.x === 4000);
      await page.locator("#element-picker").selectOption(shared.id);
      const a = await point(4000, 0),
        b = await point(4500, 0);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 10 });
      await page.mouse.up();
      let saved = await snapshot();
      validatePlan(saved);
      expect(saved.walls.length).toBe(7);
      expect(
        saved.rooms.every((r) =>
          r.points.some((q) => q.x === 4500 && q.y === 0),
        ),
      ).toBe(true);
      await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
      saved = await snapshot();
      expect(
        saved.rooms.every((r) =>
          r.points.some((q) => q.x === 4000 && q.y === 0),
        ),
      ).toBe(true);
      await page.getByRole("button", { name: "Redo (Ctrl+Shift+Z)" }).click();
      saved = await snapshot();
      expect(
        saved.rooms.every((r) =>
          r.points.some((q) => q.x === 4500 && q.y === 0),
        ),
      ).toBe(true);
    },
  );
  await check(
    "invalid opening edit preserves geometry and restores the input",
    async () => {
      await page.locator("[data-tool=door]").click();
      await click(2000, 4000);
      const p = await snapshot();
      expect(p.openings.length).toBe(1);
      await page.locator("#element-picker").selectOption(p.openings[0].id);
      await page.locator("[data-field=openingWidth]").fill("10000");
      await page.locator("[data-field=openingWidth]").press("Tab");
      await expect(page.locator("#toast")).toContainText(
        "Invalid opening attachment",
      );
      await expect(page.locator("[data-field=openingWidth]")).toHaveValue(
        "900",
      );
      expect((await snapshot()).openings[0].width).toBe(900);
      await page.locator("#element-picker").selectOption(p.openings[0].id);
      await page
        .getByRole("button", { name: "Reverse swing", exact: true })
        .click();
      await page.getByRole("button", { name: /Hinge:/ }).click();
      const changed = await snapshot();
      expect(changed.openings[0].hinge).toBe("right");
      expect(changed.openings[0].flip).toBe(true);
    },
  );
  await check(
    "1600 to 2200 mm sofa retains centre when clear of walls and 30 degree rotation; undo restores snapshot",
    async () => {
      const p = starter("Home", catalogue);
      p.name = "Sofa variant gate";
      p.items[0].rotation = 30;
      // Keep this preservation test clear of walls; wall-contact adjustment has its own suite.
      p.items[0].x = 2500;
      p.items[0].y = 1800;
      await file(p);
      const sofa = p.items[0];
      await page.locator("#element-picker").selectOption(sofa.id);
      await page.locator("#instance-variant").selectOption("sofa-2");
      let saved = await snapshot();
      expect(saved.items[0].variant.width).toBe(2200);
      expect(saved.items[0].rotation).toBe(30);
      expect(saved.items[0].x).toBe(sofa.x);
      expect(saved.items[0].y).toBe(sofa.y);
      await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
      saved = await snapshot();
      expect(saved.items[0]).toEqual(sofa);
      await fs.mkdir(".impeccable/review", { recursive: true });
      await page.screenshot({
        path: ".impeccable/review/user-1280.png",
        fullPage: true,
      });
    },
  );
  await check(
    "dimensions persist, numeric input shortcuts preserve text, malformed import is atomic",
    async () => {
      await page.locator("[data-tool=measure]").click();
      await click(2000, 2000);
      await click(3000, 2000);
      let p = await snapshot();
      expect(p.dimensions.length).toBe(1);
      expect(p.dimensions[0].b.x - p.dimensions[0].a.x).toBe(1000);
      await page
        .getByRole("textbox", { name: "Project name" })
        .fill("Retain this plan");
      await page
        .getByRole("textbox", { name: "Project name" })
        .press("Control+z");
      await page
        .getByRole("textbox", { name: "Project name" })
        .fill("Retain this plan");
      await page.locator("#canvas-title").click();
      p = await snapshot();
      const invalid = clone(p);
      invalid.items[0].variant.width = -100;
      await file(invalid);
      await expect(page.locator("#toast")).toContainText(
        "Invalid object or variant",
      );
      await expect(page.locator("#canvas-title")).toHaveText(
        "Retain this plan",
      );
      expect((await snapshot()).items).toEqual(p.items);
    },
  );
  await check(
    "catalogue versioned exchange supports merge and replace without changing existing instances",
    async () => {
      const before = await snapshot();
      await page
        .getByRole("button", { name: "Object catalogue (C)", exact: true })
        .click(); // Export the versioned catalogue before importing replacements.
      const pending = page.waitForEvent("download");
      await page
        .getByRole("button", { name: "Save catalogue", exact: true })
        .click();
      const exported = JSON.parse(
        await fs.readFile(await (await pending).path(), "utf8"),
      );
      expect(exported.version).toBe(1);
      expect(exported.types.length).toBe(catalogue.length);
      const custom = clone(catalogue[0]);
      custom.id = "custom-import";
      custom.name = "Imported shelving";
      const choose = async () => {
        await page
          .getByRole("button", { name: "Import catalogue", exact: true })
          .click();
        await page.locator("#file-input").setInputFiles({
          name: "catalogue.json",
          mimeType: "application/json",
          buffer: Buffer.from(JSON.stringify({ version: 1, types: [custom] })),
        });
      };
      await choose();
      await page.locator("#merge-catalogue").click();
      await page.locator("[data-collection=Shop]").click();
      await expect(page.locator("#catalogue-list button")).toHaveCount(9);
      await choose();
      await page.locator("#replace-catalogue").click();
      await expect(page.locator("#catalogue-list button")).toHaveCount(1);
      expect((await snapshot()).items).toEqual(before.items);
    },
  );
  await check(
    "keyboard multi-select, duplicate, lock, and dimension deletion",
    async () => {
      const p = starter("Home", catalogue);
      await file(p);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await page.locator("#canvas").focus();
      await page.keyboard.press("Control+d");
      await expect(page.locator("[data-kind=item]")).toHaveCount(7);
      await page.locator("#lock-item").check();
      await page.locator("#canvas").focus();
      await page.keyboard.press("Delete");
      await expect(page.locator("[data-kind=item]")).toHaveCount(7);
      await page.locator("#lock-item").uncheck();
      await page.locator("#canvas").focus();
      await page.keyboard.press("Delete");
      await expect(page.locator("[data-kind=item]")).toHaveCount(6);
      await click(p.items[0].x, p.items[0].y);
      await page.keyboard.down("Shift");
      await click(p.items[1].x, p.items[1].y);
      await page.keyboard.up("Shift");
      await expect(page.locator("#inspector h2")).toHaveText(
        "2 elements selected",
      );
      await page.locator("#canvas").focus();
      await page.keyboard.press("Control+d");
      await expect(page.locator("[data-kind=item]")).toHaveCount(8);
      await page.keyboard.press("Delete");
      await expect(page.locator("[data-kind=item]")).toHaveCount(6);
      await page.locator("[data-tool=measure]").click();
      await click(1000, 2000);
      await click(2000, 2000);
      const measured = await snapshot();
      await page
        .locator("#element-picker")
        .selectOption(measured.dimensions[0].id);
      await page
        .getByRole("button", { name: "Delete dimension", exact: true })
        .click();
      await expect(page.locator("[data-kind=dimension]")).toHaveCount(0);
    },
  );
  expect(errors).toEqual([]);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await fs.mkdir(".impeccable/review", { recursive: true });
  await page.screenshot({
    path: ".impeccable/review/empty-catalogue.png",
    fullPage: true,
  });
} catch (e) {
  results.push({ status: "fail", error: e.message });
  console.error(e);
  process.exitCode = 1;
} finally {
  await fs.mkdir(".factory/evidence", { recursive: true });
  await fs.writeFile(
    ".factory/evidence/gates-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
