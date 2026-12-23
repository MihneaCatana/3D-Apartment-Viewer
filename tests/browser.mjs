import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import path from "node:path";
const root = process.cwd(),
  dir = path.join(root, ".factory/evidence");
await fs.mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
  headless: true,
});
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  acceptDownloads: true,
});
const page = await context.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const results = [];
async function check(name, fn) {
  try {
    await fn();
    results.push({ name, status: "pass" });
  } catch (e) {
    results.push({ name, status: "fail", error: e.message });
    throw e;
  }
}
const locate = async (x, y) =>
  page.locator("#canvas").evaluate(
    (el, p) => {
      const pt = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
      return { x: pt.x, y: pt.y };
    },
    { x, y },
  );
async function clickAt(x, y) {
  const pt = await locate(x, y);
  await page.mouse.click(pt.x, pt.y);
}
try {
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175/").href);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await check("shop template and catalogue", async () => {
    await expect(page.locator("#catalogue-list button")).toHaveCount(8);
    await expect(page.locator("[data-kind=item]")).toHaveCount(6);
    await expect(page.locator("[data-kind=room]")).toHaveCount(2);
  });
  await check("place a chosen variant and undo/redo", async () => {
    await page
      .getByRole("button", { name: "Object catalogue (C)", exact: true })
      .click();
    await page.locator("#catalogue-variant").selectOption("shelving-2");
    await page
      .getByRole("button", { name: "Place in plan", exact: true })
      .click();
    await clickAt(4500, 5200);
    await expect(page.locator("[data-kind=item]")).toHaveCount(7);
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
    await expect(page.locator("[data-kind=item]")).toHaveCount(6);
    await page.getByRole("button", { name: "Redo (Ctrl+Shift+Z)" }).click();
    await expect(page.locator("[data-kind=item]")).toHaveCount(7);
  });
  await check(
    "resize protection, variant switch, rotation and lock",
    async () => {
      await clickAt(4500, 5200);
      await expect(page.locator("[data-field=width]")).toBeDisabled();
      await page.locator("[data-field=rotation]").fill("30");
      await page.locator("[data-field=rotation]").press("Tab");
      await page.locator("#instance-variant").selectOption("shelving-1");
      await expect(page.locator("[data-field=rotation]")).toHaveValue("30");
      await expect(page.locator("[data-field=width]")).toHaveValue("1300");
      await page.locator("#lock-item").check();
      await expect(page.locator("[data-field=x]")).toBeDisabled();
      await page.locator("#lock-item").uncheck();
      await page
        .getByRole("button", { name: "Convert to resizable custom item" })
        .click();
      await page.locator("[data-field=width]").fill("2000");
      await page.locator("[data-field=width]").press("Tab");
      await expect(page.locator("[data-field=width]")).toHaveValue("2000");
    },
  );
  await check("project and CSV exports", async () => {
    await page
      .getByRole("button", { name: "Export plan", exact: true })
      .click();
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Editable project · JSON" }).click();
    const d = await pending;
    await d.saveAs(path.join(dir, "shop.forma.json"));
    const p = JSON.parse(
      await fs.readFile(path.join(dir, "shop.forma.json"), "utf8"),
    );
    expect(p.items.length).toBe(7);
    const csv = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Item list · CSV", exact: true })
      .click();
    await (await csv).saveAs(path.join(dir, "shop-items.csv"));
    await page.getByRole("button", { name: "Close dialog" }).click();
  });
  await check("autosave survives browser reload", async () => {
    await expect(page.locator("#save-status")).toHaveText(
      "Saved on this device",
    );
    await page.reload();
    await expect(page.locator("[data-kind=item]")).toHaveCount(7);
  });
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.screenshot({ path: path.join(dir, "desktop.png") });
  await check("home template and catalogue", async () => {
    await page.getByRole("button", { name: "New plan", exact: true }).click();
    await page.locator('[data-new="Home-template"]').click();
    await expect(page.locator("#canvas-title")).toHaveText(
      "Customer living space",
    );
    await expect(page.locator("#catalogue-list button")).toHaveCount(43);
    await expect(page.locator("[data-kind=item]")).toHaveCount(6);
  });
  await check("custom object and variants", async () => {
    await page
      .getByRole("button", { name: "Object catalogue (C)", exact: true })
      .click();
    await page.getByRole("button", { name: "+ Custom", exact: true }).click();
    await page.locator("[data-field=name]").fill("Retail armchair");
    await page.locator("[data-field=variantName]").fill("Blue compact");
    await page
      .getByRole("button", { name: "Create object", exact: true })
      .click();
    await expect(page.locator("#library-entry-title")).toHaveText(
      "Retail armchair",
    );
    await page
      .getByRole("button", { name: "Add variant to this type" })
      .click();
    await page.locator("[data-field=variantName]").fill("Wide green");
    await page.locator("[data-field=width]").fill("1400");
    await page
      .getByRole("button", { name: "Save variant", exact: true })
      .click();
    await expect(page.locator("#catalogue-variant option")).toHaveCount(2);
  });
  await check("JSON import as independent project", async () => {
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await page
      .locator("#file-input")
      .setInputFiles(path.join(dir, "shop.forma.json"));
    await expect(page.locator("#canvas-title")).toHaveText(
      "Neighbourhood store",
    );
    await expect(page.locator("[data-kind=item]")).toHaveCount(7);
  });
  await check("PNG and printable PDF view", async () => {
    await page
      .getByRole("button", { name: "Export plan", exact: true })
      .click();
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: "Plan image · PNG" }).click();
    const d = await pending;
    await d.saveAs(path.join(dir, "export.png"));
    expect((await fs.stat(path.join(dir, "export.png"))).size).toBeGreaterThan(
      1000,
    );
    const popup = page.waitForEvent("popup");
    await page
      .getByRole("button", { name: "Plan & item list · print / PDF" })
      .click();
    const print = await popup;
    await expect(print.locator("h1")).toHaveText("Neighbourhood store");
    await expect(print.locator("table tr")).toHaveCount(7);
    await print.pdf({
      path: path.join(dir, "plan.pdf"),
      format: "A3",
      landscape: true,
    });
    await print.close();
    await page.getByRole("button", { name: "Close dialog" }).click();
  });
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await check("tablet layout has no horizontal page overflow", async () => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await expect(page.locator("#save-status")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(dir, "tablet.png"),
      fullPage: true,
    });
  });
  await check("phone viewing has no horizontal page overflow", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator("#save-status")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.waitForTimeout(250);
    await page.screenshot({
      path: path.join(dir, "mobile.png"),
      fullPage: true,
    });
  });
  await check("blank plan room drawing and opening", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole("button", { name: "New plan", exact: true }).click();
    await page.locator('[data-new="Shop-blank"]').click();
    await page.locator("[data-tool=room]").click();
    const a = await locate(0, 0),
      b = await locate(5000, 4000);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    await page.mouse.move(b.x, b.y, { steps: 8 });
    await page.mouse.up();
    await expect(page.locator("[data-kind=room]")).toHaveCount(1);
    await expect(page.locator("[data-kind=wall]")).toHaveCount(4);
    await page.locator("[data-tool=door]").click();
    await clickAt(2500, 0);
    await expect(page.locator("[data-kind=opening]")).toHaveCount(1);
  });
  expect(errors).toEqual([]);
} catch (e) {
  await page.screenshot({
    path: path.join(dir, "failure.png"),
    fullPage: true,
  });
  console.error(e);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    path.join(dir, "browser-results.json"),
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
