import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { starter, blank, validatePlan } from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
const browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.CHROME_PATH ||
      "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
  }),
  context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    acceptDownloads: true,
  }),
  page = await context.newPage(),
  results = [],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const out = ".impeccable/review/floorstride";
await fs.mkdir(out, { recursive: true });
const check = async (name, fn) => {
  await fn();
  results.push({ name, status: "pass" });
};
const pos = async (x, y) =>
  page.locator("#canvas").evaluate(
    (el, p) => {
      const q = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
      return { x: q.x, y: q.y };
    },
    { x, y },
  );
const click = async (x, y) => {
  const p = await pos(x, y);
  await page.mouse.click(p.x, p.y);
};
const load = async (p) => {
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("#file-input").setInputFiles({
    name: "workspace.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator("#canvas-title")).toHaveText(p.name);
};
const snapshot = async () => {
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Editable project/ }).click();
  const p = JSON.parse(
    await fs.readFile(await (await download).path(), "utf8"),
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  validatePlan(p);
  return p;
};
const settle = async () => {
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.waitForTimeout(250);
};
try {
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await settle();
  await check(
    "canvas-first rail and collapsible details give the plan more width",
    async () => {
      expect((await page.locator(".tool-rail").boundingBox()).width).toBe(72);
      const before = (await page.locator("#canvas").boundingBox()).width;
      expect(before).toBeGreaterThan(1000);
      await page
        .getByRole("button", { name: "Hide details", exact: true })
        .click();
      await expect(page.locator(".details-panel")).toBeHidden();
      expect(
        (await page.locator("#canvas").boundingBox()).width,
      ).toBeGreaterThan(before + 300);
      await page
        .getByRole("button", { name: "Show details", exact: true })
        .click();
      await expect(page.locator(".details-panel")).toBeVisible();
    },
  );
  await check(
    "room navigator focuses the chosen room and colours survive save and JSON",
    async () => {
      const p = starter("Shop", catalogue);
      await load(p);
      await expect(page.locator(".room-navigator button")).toHaveCount(2);
      const before = await page.locator("#canvas").getAttribute("viewBox");
      await page
        .locator(".room-navigator button")
        .filter({ hasText: "Sales floor" })
        .click();
      await expect(page.locator("#inspector h2")).toHaveText("Room");
      expect(await page.locator("#canvas").getAttribute("viewBox")).not.toBe(
        before,
      );
      await page
        .getByRole("button", { name: "Room colour #cbd8ce", exact: true })
        .click();
      let n = await snapshot();
      expect(n.rooms[0].color).toBe("#cbd8ce");
      await settle();
      await page.reload();
      await settle();
      await page
        .locator(".room-navigator button")
        .filter({ hasText: "Sales floor" })
        .click();
      await expect(page.locator("[data-field=roomColor]")).toHaveValue(
        "#cbd8ce",
      );
    },
  );
  await check(
    "catalogue categories, variants and single placement work through one sidebar",
    async () => {
      await load(starter("Shop", catalogue));
      await page
        .getByRole("button", { name: "Object catalogue (C)", exact: true })
        .click();
      await expect(page.locator(".library-panel")).toBeVisible();
      await expect(page.locator(".properties-panel")).toBeHidden();
      await page.locator("[data-category=Shelving]").click();
      await expect(page.locator("#catalogue-list button")).toHaveCount(2);
      await page.locator("[data-type=shelving]").click();
      await page.locator("#catalogue-variant").selectOption("shelving-2");
      await expect(page.locator(".placement-summary")).toContainText("1400");
      await page
        .getByRole("button", { name: "Place in plan", exact: true })
        .click();
      await click(6000, 4000);
      await expect(page.locator(".properties-panel")).toBeVisible();
      await expect(page.locator("[data-field=width]")).toHaveValue("1400");
      await expect(page.locator("[data-kind=item]")).toHaveCount(7);
    },
  );
  await check(
    "selected-wall shortcuts find free opening gaps and insert a corner at the cursor",
    async () => {
      const p = starter("Shop", catalogue),
        wall = p.walls[0];
      p.rooms.forEach((room) => { room.locked = false; });
      await load(p);
      await page.locator("#element-picker").selectOption(wall.id);
      await page.getByRole("button", { name: "Add door", exact: true }).click();
      await expect(page.locator("#inspector h2")).toHaveText("Door");
      await page.locator("#element-picker").selectOption(wall.id);
      await page
        .getByRole("button", { name: "Add window", exact: true })
        .click();
      let n = await snapshot();
      expect(n.openings.length).toBe(3);
      await page.locator("#element-picker").selectOption(wall.id);
      await page
        .getByRole("button", { name: "Add corner at cursor", exact: true })
        .click();
      await click(700, 0);
      n = await snapshot();
      expect(n.walls.length).toBe(p.walls.length + 1);
      expect(n.rooms[0].points.length).toBe(5);
      await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
      expect((await snapshot()).walls.length).toBe(p.walls.length);
    },
  );
  await check(
    "wall movement and new-wall thickness presets preserve canonical dimensions",
    async () => {
      const p = starter("Shop", catalogue);
      p.rooms.forEach((room) => { room.locked = false; });
      await load(p);
      await page.locator("#element-picker").selectOption(p.walls[0].id);
      await page.locator("[data-field=wallOffset]").fill("200");
      await page.locator("[data-field=wallOffset]").press("Tab");
      let n = await snapshot();
      expect(n.walls.find((w) => w.id === p.walls[0].id).a.y).toBe(200);
      await load(blank());
      await page.locator("#wall-thickness").selectOption("200");
      await page.locator("[data-tool=room]").click();
      const a = await pos(0, 0),
        b = await pos(3000, 3000);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 12 });
      await page.mouse.up();
      n = await snapshot();
      expect(n.walls.every((w) => w.thickness === 200)).toBe(true);
      expect(n.rooms.length).toBe(1);
    },
  );
  await check(
    "scale bar reacts to zoom and help is keyboard accessible",
    async () => {
      await load(starter("Home", catalogue));
      const before = await page.locator("#scale-rule").getAttribute("style");
      await page.getByRole("button", { name: "Zoom in", exact: true }).click();
      expect(await page.locator("#scale-rule").getAttribute("style")).not.toBe(
        before,
      );
      await expect(page.locator("#scale-value")).toContainText("m");
      await page.locator("#canvas").focus();
      await page.keyboard.press("?");
      await expect(page.locator("#dialog h2")).toHaveText("Planner shortcuts");
      await page.getByRole("button", { name: "Close dialog" }).click();
      await page.locator("#canvas").focus();
      await page.keyboard.press("c");
      await expect(page.locator(".library-panel")).toBeVisible();
      await expect(page.locator("#search")).toBeFocused();
    },
  );
  await check(
    "shop and home collections remain available with custom entries and file tools",
    async () => {
      await page.locator("[data-collection=Home]").click();
      await page.locator("[data-category=All]").click();
      await expect(page.locator("#catalogue-list button")).toHaveCount(catalogue.filter((type) => type.collection === "Home").length);
      await expect(
        page.getByRole("button", { name: "+ Custom", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Import catalogue", exact: true }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Save catalogue", exact: true }),
      ).toBeVisible();
      await page.locator("[data-collection=Shop]").click();
      await expect(page.locator("#catalogue-list button")).toHaveCount(8);
    },
  );
  await check(
    "sidebar tabs support arrow-key navigation without nudging plan geometry",
    async () => {
      const before = await snapshot();
      const properties = page.getByRole("tab", {
        name: "Properties",
        exact: true,
      });
      await properties.click();
      await properties.focus();
      await page.keyboard.press("ArrowRight");
      await expect(
        page.getByRole("tab", { name: "Catalogue", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("End");
      await expect(
        page.getByRole("tab", { name: "Plan", exact: true }),
      ).toHaveAttribute("aria-selected", "true");
      const after = await snapshot();
      expect(after.walls).toEqual(before.walls);
      expect(after.items).toEqual(before.items);
    },
  );
  const fixture = starter("Shop", catalogue);
  fixture.rooms[0].color = "#e4d7c6";
  fixture.rooms[1].color = "#cbd8ce";
  await load(fixture);
  await settle();
  await page.screenshot({ path: `${out}/desktop.png`, fullPage: true });
  await page
    .getByRole("button", { name: "Object catalogue (C)", exact: true })
    .click();
  await page.screenshot({ path: `${out}/catalogue.png`, fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.screenshot({
    path: `${out}/catalogue-compact.png`,
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("tab", { name: "Properties", exact: true }).click();
  await page.locator("#element-picker").selectOption(fixture.walls[0].id);
  await page.screenshot({ path: `${out}/wall.png`, fullPage: true });
  await page.getByRole("tab", { name: "Plan", exact: true }).click();
  for (const [name, width, height] of [
    ["compact", 1280, 720],
    ["tablet", 768, 1024],
    ["mobile", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(page.locator("#save-status")).toBeVisible();
    if (width > 600)
      await expect(
        page.getByRole("button", { name: "Object catalogue (C)", exact: true }),
      ).toBeInViewport();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  }
  results.push({
    name: "desktop, compact, tablet and phone layouts retain save feedback without horizontal overflow",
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
    ".factory/evidence/workspace-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
