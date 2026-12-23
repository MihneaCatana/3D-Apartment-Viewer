import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { blank, rectangle, makeItem, validatePlan, uid } from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";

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
const pos = async (x, y) =>
  page.locator("#canvas").evaluate(
    (el, p) => {
      const q = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
      return { x: q.x, y: q.y };
    },
    { x, y },
  );
const click = async (x, y) => {
  const q = await pos(x, y);
  await page.mouse.click(q.x, q.y);
};
const drag = async (a, b, modifiers = []) => {
  for (const key of modifiers) await page.keyboard.down(key);
  const start = await pos(a.x, a.y),
    end = await pos(b.x, b.y);
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 16 });
  await page.mouse.up();
  for (const key of modifiers) await page.keyboard.up(key);
};
const handleDrag = async (selector, end) => {
  const h = await page.locator(selector).boundingBox(),
    q = await pos(end.x, end.y);
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(q.x, q.y, { steps: 16 });
  await page.mouse.up();
};
const load = async (p) => {
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("#file-input").setInputFiles({
    name: "editing.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(page.locator("#canvas-title")).toHaveText(p.name);
};
const snapshot = async () => {
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Editable project/ }).click();
  const p = JSON.parse(await fs.readFile(await (await pending).path(), "utf8"));
  await page.getByRole("button", { name: "Close dialog" }).click();
  validatePlan(p);
  return p;
};
const undo = () => page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
const fixture = () => {
  const p = blank();
  p.name = "Editing interaction fixture";
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Room A");
  rectangle(p, { x: 4000, y: 0 }, { x: 8000, y: 4000 }, "Room B");
  p.rooms.forEach((room) => { room.locked = false; });
  p.items = [
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 2000, y: 2000 }),
    makeItem(catalogue[0], catalogue[0].variants[0], { x: 6000, y: 2000 }),
  ];
  return p;
};
try {
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await check(
    "whole-wall drag changes both connected room boundaries in one undo step",
    async () => {
      const p = fixture();
      await load(p);
      const w = p.walls.find((w) => w.a.x === 4000 && w.b.x === 4000);
      await page.locator("#element-picker").selectOption(w.id);
      await drag({ x: 4000, y: 2000 }, { x: 4500, y: 2000 });
      let n = await snapshot();
      expect(n.rooms.every((r) => r.points.some((q) => q.x === 4500))).toBe(
        true,
      );
      await undo();
      n = await snapshot();
      expect(n.rooms).toEqual(p.rooms);
    },
  );
  await check(
    "room dragging carries furniture and room resizing keeps attached boundaries valid",
    async () => {
      const p = fixture();
      await load(p);
      await page.locator("#element-picker").selectOption(p.rooms[0].id);
      await drag({ x: 1000, y: 3000 }, { x: 1500, y: 3000 });
      let n = await snapshot();
      expect(n.items[0].x).toBe(2500);
      expect(n.rooms[1].points.some((q) => q.x === 4500)).toBe(true);
      await undo();
      await page.locator("#element-picker").selectOption(p.rooms[0].id);
      await handleDrag("[data-kind=room-resize][data-handle=e]", {
        x: 5000,
        y: 2000,
      });
      n = await snapshot();
      expect(n.rooms[0].points.some((q) => q.x === 5000)).toBe(true);
      expect(n.items[0].variant.width).toBe(1200);
      await page.locator("[data-field=roomDepth]").fill("4500");
      await page.locator("[data-field=roomDepth]").press("Tab");
      n = await snapshot();
      expect(n.rooms[0].points.some((q) => q.y === 4500)).toBe(true);
    },
  );
  await check(
    "quick shapes place once and eight resize handles anchor the opposite edge",
    async () => {
      const p = fixture();
      await load(p);
      await page
        .getByRole("button", { name: "Rectangle", exact: true })
        .click();
      await click(6500, 3000);
      await expect(page.locator("[data-kind=item]")).toHaveCount(3);
      await expect(page.locator("[data-kind=resize]")).toHaveCount(8);
      await expect(page.locator("[data-tool=select]")).toHaveClass("active");
      const before = await snapshot();
      const i = before.items.at(-1);
      await handleDrag("[data-kind=resize][data-handle=se]", {
        x: 7500,
        y: 3600,
      });
      const n = await snapshot(),
        resized = n.items.at(-1);
      expect(resized.variant.width).toBe(1500);
      expect(resized.variant.depth).toBe(900);
      expect(resized.x - resized.variant.width / 2).toBe(
        i.x - i.variant.width / 2,
      );
      expect(resized.y - resized.variant.depth / 2).toBe(
        i.y - i.variant.depth / 2,
      );
      await undo();
      expect((await snapshot()).items.at(-1)).toEqual(i);
    },
  );
  await check(
    "product resizing is explicit and removes SKU association",
    async () => {
      const p = fixture();
      await load(p);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await expect(page.locator("[data-field=width]")).toBeDisabled();
      await page
        .getByRole("button", { name: "Resize freely", exact: true })
        .click();
      await expect(page.locator("[data-kind=resize]")).toHaveCount(8);
      await handleDrag("[data-kind=resize][data-handle=e]", {
        x: 3000,
        y: 2000,
      });
      const n = await snapshot();
      expect(n.items[0].variant.fixed).toBe(false);
      expect(n.items[0].variant.sku).toBeUndefined();
      expect(n.items[0].variant.price).toBeUndefined();
    },
  );
  await check(
    "box selection, group move, alignment, duplication and deletion operate together",
    async () => {
      const p = fixture();
      await load(p);
      await page.locator("#selection-scope").selectOption("furniture");
      await page.locator("[data-tool=box-select]").click();
      await drag({ x: 1000, y: 1300 }, { x: 7000, y: 2600 });
      await expect(page.locator("#inspector h2")).toHaveText(
        "2 elements selected",
      );
      await drag({ x: 2000, y: 2000 }, { x: 2500, y: 2300 });
      let n = await snapshot();
      expect(n.items.map((i) => i.x)).toEqual([2500, 6500]);
      expect(n.items.map((i) => i.y)).toEqual([2300, 2300]);
      await page.getByRole("button", { name: "Top", exact: true }).click();
      await page.locator(".selection-controls [data-action=duplicate]").click();
      await expect(page.locator("[data-kind=item]")).toHaveCount(4);
      await page.locator(".selection-controls [data-action=delete]").click();
      await expect(page.locator("[data-kind=item]")).toHaveCount(2);
      await page.locator("#selection-scope").selectOption("all");
    },
  );
  await check(
    "wall splitting and endpoint snapping make T connections with undo",
    async () => {
      const p = fixture();
      p.walls.push({
        id: uid(),
        a: { x: 2000, y: 800 },
        b: { x: 2000, y: 1300 },
        thickness: 150,
      });
      await load(p);
      const w = p.walls.at(-1);
      await page.locator("#element-picker").selectOption(w.id);
      await drag(w.a, { x: 2000, y: 0 });
      let n = await snapshot();
      expect(n.rooms[0].points.length).toBe(5);
      expect(n.walls.length).toBe(9);
      await undo();
      const top = p.walls[0];
      await page.locator("#element-picker").selectOption(top.id);
      await page.locator(".selection-controls [data-action=split]").click();
      n = await snapshot();
      expect(n.rooms[0].points.length).toBe(5);
      await undo();
      expect((await snapshot()).rooms[0].points.length).toBe(4);
    },
  );
  await check("Connect joins two chosen wall ends", async () => {
    const p = blank();
    p.name = "Connect wall ends";
    p.walls = [
      { id: uid(), a: { x: 0, y: 0 }, b: { x: 2000, y: 0 }, thickness: 150 },
      {
        id: uid(),
        a: { x: 2400, y: 0 },
        b: { x: 4000, y: 1000 },
        thickness: 150,
      },
    ];
    await load(p);
    await page.locator("#element-picker").selectOption(p.walls[0].id);
    await page.keyboard.down("Shift");
    await click(3200, 500);
    await page.keyboard.up("Shift");
    await page.locator(".selection-controls [data-action=connect]").click();
    const n = await snapshot();
    expect(n.walls[0].b).toEqual(n.walls[1].a);
  });
  await check(
    "door width handles and dragging between walls retain valid attachments",
    async () => {
      const p = fixture(),
        w = p.walls[0];
      p.openings = [
        {
          id: uid(),
          wallId: w.id,
          t: 0.5,
          width: 900,
          kind: "door",
          flip: false,
        },
      ];
      await load(p);
      await page.locator("#element-picker").selectOption(p.openings[0].id);
      await handleDrag('[data-kind=opening-resize][data-end="1"]', {
        x: 3000,
        y: 0,
      });
      let n = await snapshot();
      expect(n.openings[0].width).toBeCloseTo(1450, 0);
      await drag({ x: 2275, y: 0 }, { x: 8000, y: 2000 });
      n = await snapshot();
      expect(n.openings[0].wallId).not.toBe(w.id);
      expect(n.openings[0].width).toBeCloseTo(1450, 0);
    },
  );
  await check(
    "measurement endpoints are draggable and numerically editable",
    async () => {
      const p = fixture();
      p.dimensions = [
        { id: uid(), a: { x: 1000, y: 3000 }, b: { x: 3000, y: 3000 } },
      ];
      await load(p);
      await page.locator("#element-picker").selectOption(p.dimensions[0].id);
      await handleDrag('[data-kind=dimension-end][data-end="1"]', {
        x: 3500,
        y: 3000,
      });
      let n = await snapshot();
      expect(n.dimensions[0].b.x).toBe(3500);
      await page.locator("[data-field=dimBy]").fill("3200");
      await page.locator("[data-field=dimBy]").press("Tab");
      expect((await snapshot()).dimensions[0].b.y).toBe(3200);
    },
  );
  await check(
    "drag from library places an editable product in the plan",
    async () => {
      const p = fixture();
      await load(p);
      await page
        .getByRole("button", { name: "Object catalogue (C)", exact: true })
        .click();
      await page.locator("#search").fill("shelving");
      const target = await pos(6000, 3000),
        box = await page.locator("#canvas").boundingBox();
      await page
        .locator("#catalogue-list [data-type=shelving]")
        .dragTo(page.locator("#canvas"), {
          targetPosition: { x: target.x - box.x, y: target.y - box.y },
        });
      await expect(page.locator("[data-kind=item]")).toHaveCount(3);
      expect((await snapshot()).items.at(-1).typeId).toBe("shelving");
    },
  );
  await check(
    "repeat placement stays active until Done; room deletion keeps shared walls",
    async () => {
      const p = fixture();
      await load(p);
      await page.getByRole("button", { name: "Circle", exact: true }).click();
      await page.locator("#repeat-placement").check();
      await click(6000, 3000);
      await click(7000, 3000);
      await expect(page.locator("[data-kind=item]")).toHaveCount(4);
      await page.getByRole("button", { name: "Done", exact: true }).click();
      await page.locator("#element-picker").selectOption(p.rooms[0].id);
      await page.locator(".selection-controls [data-action=delete]").click();
      const n = await snapshot();
      expect(n.rooms.length).toBe(1);
      expect(n.walls.length).toBe(4);
      expect(n.items.length).toBe(4);
      await undo();
      expect((await snapshot()).rooms.length).toBe(2);
    },
  );
  await check(
    "Alt-drag duplicates an object as one undoable edit; Escape cancels a drag",
    async () => {
      const p = fixture();
      await load(p);
      await drag({ x: 2000, y: 2000 }, { x: 3200, y: 2800 }, ["Alt"]);
      let n = await snapshot();
      expect(n.items.length).toBe(3);
      expect(n.items[0].x).toBe(2000);
      expect(n.items[2].x).toBeCloseTo(3200, 0);
      await undo();
      expect((await snapshot()).items.length).toBe(2);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      const start = await pos(2000, 2000),
        end = await pos(2600, 2400);
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(end.x, end.y, { steps: 8 });
      await page.keyboard.press("Escape");
      await page.mouse.up();
      expect((await snapshot()).items).toEqual(p.items);
    },
  );
  await check(
    "tablet touch resizes a room through the same direct manipulation handles",
    async () => {
      const touchContext = await browser.newContext({
        viewport: { width: 768, height: 1024 },
        hasTouch: true,
      });
      const touch = await touchContext.newPage();
      touch.on("pageerror", (e) => errors.push(e.message));
      const p = fixture();
      await touch.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
      await expect(touch.locator("#save-status")).toHaveText(
        "Saved on this device",
      );
      await touch.getByRole("button", { name: "Import", exact: true }).click();
      await touch.locator("#file-input").setInputFiles({
        name: "touch-plan.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(p)),
      });
      await touch.locator("#element-picker").selectOption(p.rooms[0].id);
      await touch.evaluate(() => window.scrollTo(0, 0));
      const coordinates = await touch.locator("#canvas").evaluate((el) =>
        [
          { x: 4000, y: 2000 },
          { x: 4500, y: 2000 },
        ].map((p) => {
          const q = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
          return { x: q.x, y: q.y };
        }),
      );
      const cdp = await touchContext.newCDPSession(touch),
        [a, b] = coordinates;
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [a],
      });
      for (let step = 1; step <= 12; step++)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [
            {
              x: a.x + ((b.x - a.x) * step) / 12,
              y: a.y + ((b.y - a.y) * step) / 12,
            },
          ],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect(touch.locator("[data-field=roomWidth]")).toHaveValue("4500");
      await touchContext.close();
    },
  );
  // Representative finished editing states for visual review.
  await load(fixture());
  await page
    .getByRole("button", { name: "Object catalogue (C)", exact: true })
    .click();
  await page.locator("#search").fill("");
  await page.getByRole("tab", { name: "Properties", exact: true }).click();
  await page
    .locator("#element-picker")
    .selectOption((await snapshot()).rooms[0].id);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.waitForTimeout(250);
  await fs.mkdir(".impeccable/review/editing", { recursive: true });
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["compact", 1280, 720],
    ["tablet", 768, 1024],
    ["mobile", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator("#save-status")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `.impeccable/review/editing/${name}.png`,
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  const objectPlan = fixture();
  await load(objectPlan);
  await page.locator("#element-picker").selectOption(objectPlan.items[0].id);
  await page
    .getByRole("button", { name: "Resize freely", exact: true })
    .click();
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.waitForTimeout(250);
  await page.screenshot({
    path: ".impeccable/review/editing/object-resize.png",
    fullPage: true,
  });
  await page.keyboard.down("Shift");
  await click(objectPlan.items[1].x, objectPlan.items[1].y);
  await page.keyboard.up("Shift");
  await page.screenshot({
    path: ".impeccable/review/editing/multi-select.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
} catch (e) {
  console.error(e);
  results.push({ status: "fail", error: e.message });
  await page.screenshot({
    path: ".factory/evidence/editing-failure.png",
    fullPage: true,
  });
  process.exitCode = 1;
} finally {
  await fs.mkdir(".factory/evidence", { recursive: true });
  await fs.writeFile(
    ".factory/evidence/editing-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
