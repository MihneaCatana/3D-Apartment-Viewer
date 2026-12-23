import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import os from "node:os";
import {
  starter,
  makeItem,
  uid,
  validatePlan,
  rectangle,
} from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
const dir = ".factory/evidence";
await fs.mkdir(dir, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
});
const results = [];
try {
  for (const [preset, count] of [
    ["Shop", 100],
    ["Home", 50],
    ["Shop", 300],
  ]) {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      acceptDownloads: true,
    });
    const page = await context.newPage();
    const p = starter(preset, catalogue);
    p.id = uid();
    p.name = `${preset} ${count} fixture`;
    p.items = [];
    // Real clearances: the former 500 mm grid intentionally overlapped full-size furniture.
    // Use a warehouse-sized room so numeric-edit performance measures a permitted edit.
    p.walls = [];
    p.rooms = [];
    p.openings = [];
    p.dimensions = [];
    rectangle(p, { x: 0, y: 0 }, { x: 64000, y: 50000 }, "Large-plan fixture");
    const types = catalogue.filter((t) => t.collection === preset);
    for (let i = 0; i < count; i++) {
      const t = types[i % types.length];
      p.items.push(
        makeItem(t, t.variants[i % t.variants.length], {
          x: 2500 + (i % 20) * 3000,
          y: 2500 + Math.floor(i / 20) * 3000,
        }),
      );
    }
    validatePlan(p);
    await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
    await expect(page.locator("#save-status")).toHaveText(
      "Saved on this device",
    );
    const start = performance.now();
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await page.locator("#file-input").setInputFiles({
      name: "fixture.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
    await expect(page.locator("#canvas-title")).toHaveText(p.name);
    await expect(page.locator("[data-kind=item]")).toHaveCount(count);
    const importMs = performance.now() - start;
    await expect(page.locator("#save-status")).toHaveText(
      "Saved on this device",
    );
    await page.reload();
    await expect(page.locator("[data-kind=item]")).toHaveCount(count);
    await page
      .getByRole("button", { name: "Export plan", exact: true })
      .click();
    const pending = page.waitForEvent("download");
    const exp = performance.now();
    await page.getByRole("button", { name: "Editable project · JSON" }).click();
    const d = await pending;
    const file = await d.path();
    expect(JSON.parse(await fs.readFile(file, "utf8")).items.length).toBe(
      count,
    );
    const exportMs = performance.now() - exp;
    const csvDownload = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Item list · CSV", exact: true })
      .click();
    const csvText = await fs.readFile(await (await csvDownload).path(), "utf8");
    const quantities = csvText
      .trim()
      .split(/\r?\n/)
      .slice(1)
      .map((line) => Number(line.split(",")[5].replaceAll('"', "")));
    expect(quantities.reduce((sum, n) => sum + n, 0)).toBe(count);
    const pngDownload = page.waitForEvent("download");
    const pngStart = performance.now();
    await page
      .getByRole("button", { name: "Plan image · PNG", exact: true })
      .click();
    const pngFile = await (await pngDownload).path();
    expect((await fs.stat(pngFile)).size).toBeGreaterThan(1000);
    const pngExportMs = performance.now() - pngStart;
    await page.getByRole("button", { name: "Close dialog" }).click();
    const item = p.items[0];
    await page.locator("#element-picker").selectOption(item.id);
    const edit = performance.now();
    await page.locator("[data-field=rotation]").fill("45");
    await page.locator("[data-field=rotation]").press("Tab");
    await expect(page.locator("[data-field=rotation]")).toHaveValue("45");
    results.push({
      preset,
      count,
      status: "pass",
      importMs: Math.round(importMs),
      exportMs: Math.round(exportMs),
      pngExportMs: Math.round(pngExportMs),
      editMs: Math.round(performance.now() - edit),
      viewport: "1440x900",
      browser: await browser.version(),
    });
    await context.close();
  }
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  });
  const page = await context.newPage();
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.getByRole("button", { name: "New plan", exact: true }).click();
  await page.locator("[data-new=Home-template]").click();
  await expect(page.locator("#dialog")).not.toBeVisible();
  await expect(page.locator("#canvas-title")).toHaveText("Customer living space");
  await page
    .getByRole("textbox", { name: "Project name" })
    .fill("Immediate save regression");
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await page
    .locator(".project-list button")
    .filter({ hasText: "Neighbourhood store" })
    .click();
  await page.getByRole("button", { name: "Projects", exact: true }).click();
  await page
    .locator(".project-list button")
    .filter({ hasText: "Immediate save regression" })
    .click();
  await expect(page.locator("#canvas-title")).toHaveText(
    "Immediate save regression",
  );
  results.push({ name: "immediate project-switch flush", status: "pass" });
  await page.getByRole("button", { name: "Trace image" }).click();
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jB9kAAAAASUVORK5CYII=",
    "base64",
  );
  await page.locator("#file-input").setInputFiles({
    name: "reference.png",
    mimeType: "image/png",
    buffer: png,
  });
  await expect(page.locator("#drawing image")).toHaveCount(1);
  await page
    .getByRole("button", { name: "Calibrate scale", exact: true })
    .click();
  const pts = await page.locator("#canvas").evaluate((el) =>
    [
      { x: 0, y: 0 },
      { x: 1000, y: 0 },
    ].map((p) => {
      const q = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
      return { x: q.x, y: q.y };
    }),
  );
  for (const p of pts) await page.mouse.click(p.x, p.y);
  await page.locator("[data-field=known]").fill("2000");
  await page.getByRole("button", { name: "Apply scale", exact: true }).click();
  expect(
    Number(await page.locator("#drawing image").getAttribute("width")),
  ).toBeCloseTo(20000, 0);
  results.push({
    name: "image tracing and known-distance calibration",
    status: "pass",
  });
  const roundtrip = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  await page.getByRole("button", { name: /Editable project/ }).click();
  const assetPlan = JSON.parse(
    await fs.readFile(await (await roundtrip).path(), "utf8"),
  );
  expect(assetPlan.underlay.width).toBeCloseTo(20000, 0);
  await page.getByRole("button", { name: "Close dialog" }).click();
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("#file-input").setInputFiles({
    name: "asset-plan.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(assetPlan)),
  });
  await expect(page.locator("#drawing image")).toHaveAttribute(
    "width",
    String(assetPlan.underlay.width),
  );
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await expect(page.locator("#drawing image")).toHaveAttribute(
    "width",
    String(assetPlan.underlay.width),
  );
  results.push({
    name: "calibrated reference asset survives JSON and storage round trips",
    status: "pass",
  });
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("Synthetic quota failure", "QuotaExceededError");
    };
  });
  await page
    .getByRole("textbox", { name: "Project name" })
    .fill("Storage failure recovery");
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  await expect(page.locator("#save-status")).toHaveText(
    "Save failed · export a backup",
  );
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "Editable project · JSON" }).click();
  expect((await pending).suggestedFilename()).toContain(
    "Storage failure recovery",
  );
  results.push({
    name: "storage failure preserves editable export",
    status: "pass",
  });
  await context.close();
  const touchContext = await browser.newContext({
    viewport: { width: 768, height: 1024 },
    hasTouch: true,
  });
  const touch = await touchContext.newPage();
  await touch.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await expect(touch.locator("#save-status")).toHaveText(
    "Saved on this device",
  );
  await touch
    .getByRole("button", { name: "Object catalogue (C)", exact: true })
    .tap();
  await touch.locator("[data-action=place]").tap();
  await touch.evaluate(() => window.scrollTo(0, 0));
  const pt = await touch.locator("#canvas").evaluate((el) => {
    const q = new DOMPoint(4000, 4000).matrixTransform(el.getScreenCTM());
    return { x: q.x, y: q.y };
  });
  await touch.touchscreen.tap(pt.x, pt.y);
  await expect(touch.locator("[data-kind=item]")).toHaveCount(7);
  await touch.locator("[data-tool=pan]").tap();
  const old = await touch.locator("#canvas").getAttribute("viewBox");
  await touch.evaluate(() => window.scrollTo(0, 0));
  const box = await touch.locator("#canvas").boundingBox();
  const panPt = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const cdp = await touchContext.newCDPSession(touch);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: panPt.x, y: panPt.y }],
  });
  for (let i = 1; i <= 6; i++)
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: panPt.x + i * 10, y: panPt.y + i * 8 }],
    });
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await expect
    .poll(() => touch.locator("#canvas").getAttribute("viewBox"))
    .not.toBe(old);
  await touch.getByRole("button", { name: "Zoom in", exact: true }).tap();
  results.push({
    name: "simulated tablet touch placement, drag pan, zoom control",
    status: "pass",
  });
  await touchContext.close();
} catch (e) {
  console.error(e);
  results.push({ status: "fail", error: e.message });
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    `${dir}/stress-results.json`,
    JSON.stringify(
      {
        at: new Date().toISOString(),
        machine: {
          os: os.type() + " " + os.release(),
          cpu: os.cpus()[0]?.model,
          ramGiB: Math.round(os.totalmem() / 1024 ** 3),
          node: process.version,
        },
        results,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
