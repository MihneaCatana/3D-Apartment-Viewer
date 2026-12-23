import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import {
  blank,
  rectangle,
  makeItem,
  clone,
  validatePlan,
} from "../src/plan/model.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
import { objectTouchesWall, objectsOverlap } from "../src/plan/geometry/placement.ts";
const out = ".impeccable/review/placement";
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
  }),
  page = await context.newPage(),
  results = [],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const check = async (name, fn) => {
  await fn();
  results.push({ name, status: "pass" });
};
const fixture = (right = 8000) => {
  const p = blank();
  p.name = "Wall-aware placement";
  rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Room A");
  rectangle(p, { x: 4000, y: 0 }, { x: right, y: 4000 }, "Room B");
  p.items = [
    makeItem(
      catalogue[8],
      { ...catalogue[8].variants[0], width: 1000, depth: 700 },
      { x: 2000, y: 2000 },
    ),
  ];
  return p;
};
const load = async (p, target = page) => {
  await target.getByRole("button", { name: "Import", exact: true }).click();
  await target.locator("#file-input").setInputFiles({
    name: "placement.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(p)),
  });
  await expect(target.locator("#canvas-title")).toHaveText(p.name);
};
const pos = async (x, y, target = page) =>
  target.locator("#canvas").evaluate(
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
const snapshot = async () => {
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: /Editable project/ }).click();
  const p = JSON.parse(await fs.readFile(await (await pending).path(), "utf8"));
  await page.getByRole("button", { name: "Close dialog" }).click();
  return validatePlan(p);
};
const clear = (p) => {
  for (const i of p.items)
    for (const other of p.items)
      expect(objectsOverlap(i, other), `${i.id} overlaps ${other.id}`).toBe(
        false,
      );
  for (const i of p.items)
    for (const w of p.walls)
      expect(objectTouchesWall(i, w), `${i.id} intersects ${w.id}`).toBe(false);
};
const drag = async (p, to, { steps = 12, live = true } = {}) => {
  const i = p.items[0],
    a = await pos(i.x, i.y),
    b = await pos(to.x, to.y);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  for (let k = 1; k <= steps; k++) {
    await page.mouse.move(
      a.x + ((b.x - a.x) * k) / steps,
      a.y + ((b.y - a.y) * k) / steps,
    );
    if (live) {
      const attr = await page
          .locator(`#canvas [data-kind=item][data-id="${i.id}"]`)
          .getAttribute("transform"),
        nums = attr.match(/-?[\d.]+/g).map(Number);
      for (const other of p.items)
        if (other.id !== i.id)
          expect(
            objectsOverlap(
              { ...i, x: nums[0], y: nums[1], rotation: nums[2] },
              other,
            ),
          ).toBe(false);
      for (const w of p.walls)
        expect(
          objectTouchesWall(
            { ...i, x: nums[0], y: nums[1], rotation: nums[2] },
            w,
          ),
        ).toBe(false);
    }
  }
  await page.mouse.up();
};
try {
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await check(
    "click placement and its preview settle fully clear of shared walls",
    async () => {
      const p = fixture();
      p.items = [];
      await load(p);
      await page
        .getByRole("button", { name: "Rectangle", exact: true })
        .click();
      const q = await pos(4000, 2000);
      await page.mouse.move(q.x, q.y);
      const transform = await page
        .locator("[data-placement-preview]")
        .getAttribute("transform");
      await click(4000, 2000);
      const n = await snapshot();
      clear(n);
      expect(n.items).toHaveLength(1);
      expect(transform).toBe(`translate(${n.items[0].x} ${n.items[0].y}) rotate(${n.items[0].rotation})`);
    },
  );
  await check(
    "catalogue drag-and-drop onto a wall cannot embed a product",
    async () => {
      const p = fixture();
      p.items = [];
      await load(p);
      await page
        .getByRole("button", { name: "Object catalogue (C)", exact: true })
        .click();
      await page.locator("#search").fill("shelving");
      const q = await pos(4000, 2000),
        box = await page.locator("#canvas").boundingBox();
      await page
        .locator("#catalogue-list [data-type=shelving]")
        .dragTo(page.locator("#canvas"), {
          targetPosition: { x: q.x - box.x, y: q.y - box.y },
        });
      const n = await snapshot();
      clear(n);
      expect(n.items).toHaveLength(1);
    },
  );
  await check(
    "live dragging transfers through a shared wall without overlap in intermediate frames; undo/redo are atomic",
    async () => {
      const p = fixture();
      await load(p);
      await drag(p, { x: 4300, y: 2000 });
      let n = await snapshot();
      clear(n);
      expect(n.items[0].x).toBe(4576);
      await page.screenshot({ path: `${out}/transferred.png`, fullPage: true });
      await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
      expect((await snapshot()).items[0].x).toBe(2000);
      await page.getByRole("button", { name: "Redo (Ctrl+Shift+Z)" }).click();
      expect((await snapshot()).items[0].x).toBe(4576);
    },
  );
  await check(
    "exterior walls stop slow and fast drags instead of ejecting furniture outside",
    async () => {
      for (const [x, steps] of [
        [100, 12],
        [-1000, 1],
      ]) {
        const p = fixture();
        await load(p);
        await drag(p, { x, y: 2000 }, { steps });
        const n = await snapshot();
        clear(n);
        expect(n.items[0].x).toBe(576);
      }
    },
  );
  await check(
    "a narrow next room keeps the object on the original side",
    async () => {
      const p = fixture(4500);
      await load(p);
      await drag(p, { x: 4300, y: 2000 });
      const n = await snapshot();
      clear(n);
      expect(n.items[0].x).toBe(3424);
    },
  );
  await check(
    "numeric position and rotation edits use the full rotated footprint",
    async () => {
      const p = fixture();
      p.items[0].rotation = 35;
      await load(p);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await page.locator("[data-field=x]").fill("4300");
      await page.locator("[data-field=x]").press("Tab");
      let n = await snapshot();
      clear(n);
      expect(n.items[0].x).toBeGreaterThan(4500);
      expect(n.items[0].rotation).toBe(35);
    },
  );
  await check(
    "small keyboard movements stop at the wall; locked furniture does not move",
    async () => {
      const p = fixture();
      p.items[0].x = 3400;
      await load(p);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await page.locator("#canvas").focus();
      for (let k = 0; k < 3; k++) await page.keyboard.press("ArrowRight");
      let n = await snapshot();
      clear(n);
      expect(n.items[0].x).toBe(3424);
      p.items[0].locked = true;
      await load(p);
      await drag(p, { x: 4300, y: 2000 });
      n = await snapshot();
      expect(n.items[0].x).toBe(3400);
    },
  );
  await check(
    "oversized resizing is rejected and the original dimensions remain",
    async () => {
      const p = fixture();
      await load(p);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await page
        .getByRole("button", { name: "Resize freely", exact: true })
        .click();
      await page.locator("[data-field=width]").fill("10000");
      await page.locator("[data-field=width]").press("Tab");
      await expect(page.locator("#toast")).toContainText("does not fit");
      const n = await snapshot();
      clear(n);
      expect(n.items[0].variant.width).toBe(1000);
    },
  );
  await check(
    "resolved positions persist through autosave and reload",
    async () => {
      const p = fixture();
      await load(p);
      await drag(p, { x: 4300, y: 2000 });
      await expect(page.locator("#save-status")).toHaveText(
        "Saved on this device",
      );
      await page.reload();
      await expect(page.locator("#canvas-title")).toHaveText(p.name);
      const n = await snapshot();
      clear(n);
      expect(n.items[0].x).toBe(4576);
    },
  );
  await check(
    "older imported wall intersections are flagged without silent rearrangement and can be corrected",
    async () => {
      const p = fixture();
      p.items[0].x = 4000;
      await load(p);
      expect((await snapshot()).items[0].x).toBe(4000);
      await page.getByRole("tab", { name: "Issues", exact: true }).click();
      await expect(page.locator("#inspector")).toContainText(
        "intersects a wall",
      );
      await page.getByRole("tab", { name: "Properties", exact: true }).click();
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await page.locator("[data-field=x]").fill("6000");
      await page.locator("[data-field=x]").press("Tab");
      clear(await snapshot());
      await page.getByRole("tab", { name: "Issues", exact: true }).click();
      await expect(page.locator("#inspector")).not.toContainText(
        "intersects a wall",
      );
    },
  );
  await check(
    "simulated tablet touch transfers the object across the shared wall",
    async () => {
      const tc = await browser.newContext({
          viewport: { width: 768, height: 1024 },
          hasTouch: true,
          isMobile: false,
        }),
        tp = await tc.newPage();
      await tp.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
      const p = fixture();
      await load(p, tp);
      await tp.locator("#element-picker").selectOption(p.items[0].id);
      await tp.evaluate(() => scrollTo(0, 0));
      const a = await pos(2000, 2000, tp),
        b = await pos(4300, 2000, tp),
        cdp = await tc.newCDPSession(tp);
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [a],
      });
      for (let k = 1; k <= 12; k++)
        await cdp.send("Input.dispatchTouchEvent", {
          type: "touchMove",
          touchPoints: [
            {
              x: a.x + ((b.x - a.x) * k) / 12,
              y: a.y + ((b.y - a.y) * k) / 12,
            },
          ],
        });
      await cdp.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
      await expect(tp.locator("[data-field=x]")).toHaveValue("4576");
      await tp.screenshot({ path: `${out}/tablet.png`, fullPage: true });
      await tc.close();
    },
  );
  await check(
    "brushing a shared wall keeps the object in its current room",
    async () => {
      const p = fixture();
      await load(p);
      await drag(p, { x: 3500, y: 2000 });
      const n = await snapshot();
      clear(n);
      expect(n.items[0].x).toBe(3424);
    },
  );
  await check(
    "live drags stop against both movable and locked furniture without intersecting intermediate frames",
    async () => {
      for (const locked of [false, true]) {
        const p = fixture();
        p.items[0].x = 1000;
        p.items.push({ ...clone(p.items[0]), id: "obstacle", x: 2500, locked });
        await load(p);
        await drag(p, { x: 2600, y: 2000 });
        const n = await snapshot();
        clear(n);
        expect(n.items[0].x).toBe(1499);
        expect(n.items[1]).toEqual(p.items[1]);
      }
      await page.screenshot({
        path: `${out}/object-contact.png`,
        fullPage: true,
      });
    },
  );
  await check(
    "placement on an occupied spot and duplication find clear space",
    async () => {
      const p = fixture();
      await load(p);
      await page
        .getByRole("button", { name: "Rectangle", exact: true })
        .click();
      await click(2000, 2000);
      let n = await snapshot();
      clear(n);
      expect(n.items).toHaveLength(2);
      await page
        .getByRole("button", { name: "Duplicate", exact: true })
        .click();
      n = await snapshot();
      clear(n);
      expect(n.items).toHaveLength(3);
    },
  );
  await check(
    "rotation and numeric moves cannot overlap another object",
    async () => {
      const p = fixture();
      p.items[0].x = 1000;
      p.items.push({ ...clone(p.items[0]), id: "obstacle", x: 2400 });
      await load(p);
      await page.locator("#element-picker").selectOption(p.items[0].id);
      await page.locator("[data-field=rotation]").fill("35");
      await page.locator("[data-field=rotation]").press("Tab");
      await page.locator("[data-field=x]").fill("2100");
      await page.locator("[data-field=x]").press("Tab");
      const n = await snapshot();
      clear(n);
      expect(n.items[0].rotation).toBe(35);
      expect(n.items[1]).toEqual(p.items[1]);
    },
  );
  expect(errors).toEqual([]);
} catch (e) {
  console.error(e);
  results.push({ status: "fail", error: e.message });
  await page.screenshot({ path: `${out}/failure.png`, fullPage: true });
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    ".factory/evidence/placement-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
