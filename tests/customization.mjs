import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { starter, validatePlan } from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
const out = ".impeccable/review/customization";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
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
const settle = async () => {
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
};
const load = async (p) => {
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("#file-input").setInputFiles({
    name: "custom.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator("#canvas-title")).toHaveText(p.name);
};
const snapshot = async () => {
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const d = page.waitForEvent("download");
  await page.getByRole("button", { name: /Editable project/ }).click();
  const p = JSON.parse(await fs.readFile(await (await d).path(), "utf8"));
  await page.getByRole("button", { name: "Close dialog" }).click();
  return validatePlan(p);
};
const select = async (id) => {
  await page.locator("#element-picker").selectOption(id);
  await page.locator("[data-object-section=appearance]").click();
  await expect(
    page.locator("[data-object-section=appearance]"),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-object-section=transform]")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
};
const field = async (key, value) => {
  const el = page.locator(`[data-field=${key}]`);
  await el.fill(String(value));
  await el.press("Tab");
};
let original, sofa, customized;
try {
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await settle();
  original = starter("Home", catalogue);
  sofa = original.items.find((i) => i.shape === "sofa");
  await load(original);
  await select(sofa.id);
  await check(
    "product customization preserves dimensions and position and removes SKU/price",
    async () => {
      await expect(
        page.getByRole("button", { name: "Customize this object" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Customize this object" }).click();
      const p = await snapshot(),
        i = p.items.find((i) => i.id === sofa.id);
      expect(i.variant.fixed).toBe(false);
      expect(i.variant.sku).toBeUndefined();
      expect(i.variant.price).toBeUndefined();
      expect(i.x).toBe(sofa.x);
      expect(i.y).toBe(sofa.y);
      expect(i.variant.width).toBe(sofa.variant.width);
    },
  );
  await check(
    "materials, colours, chaise shape, cushions, mirror and label update the actual 2D scene",
    async () => {
      await page.locator("[data-material-preset=fabric]").click();
      await expect(
        page.locator("[data-material-preset=fabric]"),
      ).toHaveAttribute("aria-pressed", "true");
      await page.locator('[data-object-color="#687d93"]').click();
      await expect(
        page.locator("[data-material-preset=fabric]"),
      ).toHaveAttribute("aria-pressed", "false");
      await field("accentColor", "#e3d7c2");
      await field("outlineColor", "#334a43");
      await page.locator("[data-field=form]").selectOption("chaise-left");
      await field("detailCount", 2);
      await page.locator("#appearance-mirrored").check();
      await field("itemLabel", "Reading sofa");
      await page.locator("#appearance-show-label").check();
      const scene = page.locator(
        `#canvas [data-kind=item][data-id="${sofa.id}"]`,
      );
      await expect(scene.locator("[data-material=fabric]")).toHaveAttribute(
        "transform",
        "scale(-1 1)",
      );
      await expect(scene).toContainText("Reading sofa");
      await expect(scene.locator("pattern")).toHaveCount(1);
      const p = await snapshot(),
        i = p.items.find((i) => i.id === sofa.id);
      expect(i.appearance).toMatchObject({
        material: "fabric",
        form: "chaise-left",
        detailCount: 2,
        mirrored: true,
        showLabel: true,
        accentColor: "#e3d7c2",
        outlineColor: "#334a43",
      });
      expect(i.variant.color).toBe("#687d93");
      customized = p;
    },
  );
  await check("undo and redo restore the appearance change", async () => {
    await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
    expect(
      (await snapshot()).items.find((i) => i.id === sofa.id).appearance
        .showLabel,
    ).toBeUndefined();
    await page.getByRole("button", { name: "Redo (Ctrl+Shift+Z)" }).click();
    expect(
      (await snapshot()).items.find((i) => i.id === sofa.id).appearance
        .showLabel,
    ).toBe(true);
  });
  await check(
    "custom appearances persist through reload and editable-file import",
    async () => {
      await settle();
      await page.reload();
      await settle();
      let p = await snapshot();
      expect(p.items.find((i) => i.id === sofa.id)).toEqual(
        customized.items.find((i) => i.id === sofa.id),
      );
      await load(customized);
      await select(sofa.id);
      await expect(page.locator("[data-field=form]")).toHaveValue(
        "chaise-left",
      );
      await expect(page.locator("#appearance-mirrored")).toBeChecked();
    },
  );
  await check(
    "copy/paste transfers finishes to other furniture without changing its geometry",
    async () => {
      await page
        .getByRole("button", { name: "Copy appearance", exact: true })
        .click();
      const target = original.items.find((i) => i.shape === "bed");
      await select(target.id);
      await page.getByRole("button", { name: "Customize this object" }).click();
      await page
        .getByRole("button", { name: "Paste appearance", exact: true })
        .click();
      const p = await snapshot(),
        i = p.items.find((i) => i.id === target.id);
      expect(i.appearance.material).toBe("fabric");
      expect(i.appearance.form).toBeUndefined();
      expect(i.variant.width).toBe(target.variant.width);
      expect(i.variant.color).toBe("#687d93");
    },
  );
  await check(
    "reset clears visual details and labels; restoring a catalogue variant clears overrides",
    async () => {
      await select(sofa.id);
      await page.getByRole("button", { name: "Reset visual details" }).click();
      let p = await snapshot();
      expect(p.items.find((i) => i.id === sofa.id).appearance).toBeUndefined();
      expect(p.items.find((i) => i.id === sofa.id).variant.color).toBe(
        "#687d93",
      );
      await page.locator("[data-object-section=transform]").click();
      await page.locator("#instance-variant").selectOption(sofa.variant.id);
      p = await snapshot();
      expect(p.items.find((i) => i.id === sofa.id).variant).toEqual(
        sofa.variant,
      );
      expect(p.items.find((i) => i.id === sofa.id).appearance).toBeUndefined();
      await load(customized);
      await select(sofa.id);
    },
  );
  await check(
    "locked furniture disables appearance editing and labels can be cleared",
    async () => {
      await field("itemLabel", "");
      expect(
        (await snapshot()).items.find((i) => i.id === sofa.id).label,
      ).toBeUndefined();
      await field("itemLabel", "Reading sofa");
      await page.locator("[data-object-section=transform]").click();
      await page.locator("#lock-item").check();
      await page.locator("[data-object-section=appearance]").click();
      await expect(page.locator("[data-field=material]")).toBeDisabled();
      await expect(page.locator("[data-material-preset=wood]")).toBeDisabled();
      await load(customized);
      await select(sofa.id);
    },
  );
  await check(
    "PNG and print exports include customized top-view graphics",
    async () => {
      await page
        .getByRole("button", { name: "Export plan", exact: true })
        .click();
      let download = page.waitForEvent("download");
      await page.getByRole("button", { name: /PNG/ }).click();
      const d = await download;
      await d.saveAs(`${out}/customized-plan.png`);
      expect(
        (await fs.stat(`${out}/customized-plan.png`)).size,
      ).toBeGreaterThan(10000);
      const popup = context.waitForEvent("page");
      await page
        .getByRole("button", {
          name: "Plan & item list · print / PDF",
          exact: true,
        })
        .click();
      const print = await popup;
      await print.waitForLoadState();
      await expect(print.locator("svg [data-material=fabric]")).toHaveCount(1);
      await expect(print.locator("table")).toContainText("Reading sofa");
      await expect(print.locator("table")).toContainText("chaise-left");
      await print.pdf({
        path: `${out}/customized-plan.pdf`,
        format: "A3",
        landscape: true,
      });
      await print.close();
      await page.getByRole("button", { name: "Close dialog" }).click();
    },
  );
  await settle();
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["compact", 1280, 720],
    ["tablet", 768, 1024],
    ["mobile", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => scrollTo(0, 0));
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    await page.locator("[data-field=itemLabel]").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-field=itemLabel]")).toBeVisible();
  }
  results.push({
    name: "appearance controls remain reachable at desktop, compact, tablet and mobile widths without horizontal overflow",
    status: "pass",
  });
  expect(errors).toEqual([]);
} catch (e) {
  console.error(e);
  results.push({ status: "fail", error: e.message });
  await page.screenshot({ path: `${out}/failure.png`, fullPage: true });
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    ".factory/evidence/customization-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
