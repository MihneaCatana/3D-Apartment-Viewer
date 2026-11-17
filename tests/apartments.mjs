import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { validatePlan } from "../src/model.ts";
import { objectTouchesWall, objectsOverlap } from "../src/placement.ts";
const out = ".impeccable/review/apartments";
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
const settle = async () => {
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.waitForTimeout(300);
};
const snapshot = async () => {
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const d = page.waitForEvent("download");
  await page.getByRole("button", { name: /Editable project/ }).click();
  const p = validatePlan(
    JSON.parse(await fs.readFile(await (await d).path(), "utf8")),
  );
  await page.getByRole("button", { name: "Close dialog" }).click();
  return p;
};
const choose = async (count) => {
  await page.getByRole("button", { name: "New plan", exact: true }).click();
  await page.locator(`[data-apartment="${count}"]`).click();
  await expect(page.locator("#canvas-title")).toHaveText(
    `${count}-room apartment`,
  );
  await expect(page.locator("#dialog")).not.toBeVisible();
};
const select = async (id) => page.locator("#element-picker").selectOption(id);
const field = async (key, value) => {
  await page.locator(`[data-field=${key}]`).fill(String(value));
  await page.locator(`[data-field=${key}]`).press("Tab");
};
let current, roomId, original;
try {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:5175");
  await settle();
  original = await snapshot();
  await check(
    "new-plan chooser shows four apartment previews and explains the room count",
    async () => {
      await page.getByRole("button", { name: "New plan", exact: true }).click();
      await expect(page.locator("[data-apartment]")).toHaveCount(4);
      await expect(page.locator(".template-explainer")).toContainText(
        "furnished kitchen and bathroom",
      );
      await page.screenshot({
        path: `${out}/chooser-desktop.png`,
        fullPage: true,
      });
      const ids = await page
        .locator("svg [id]")
        .evaluateAll((els) => els.map((el) => el.id));
      expect(new Set(ids).size).toBe(ids.length);
      await page.getByRole("button", { name: "Close dialog" }).click();
    },
  );
  for (const count of [1, 2, 3, 4])
    await check(
      `${count}-room apartment opens as an independent furnished, floored project without overlaps`,
      async () => {
        await choose(count);
        current = await snapshot();
        expect(current.id).not.toBe(original.id);
        expect(
          current.rooms.filter((r) => /Bedroom|Living/.test(r.name)),
        ).toHaveLength(count);
        expect(current.rooms.every((r) => r.floor)).toBe(true);
        expect(current.rooms.map((r) => r.name)).toEqual(
          expect.arrayContaining(["Kitchen", "Bathroom"]),
        );
        expect(
          current.items.some((i) => i.appearance?.fixture === "sink"),
        ).toBe(true);
        expect(current.items.some((i) => i.appearance?.fixture === "hob")).toBe(
          true,
        );
        expect(current.items.map((i) => i.typeId)).toEqual(
          expect.arrayContaining([
            "home-fridge",
            "toilet",
            "bathroom-basin",
            "bathtub",
          ]),
        );
        for (let k = 0; k < current.items.length; k++) {
          const i = current.items[k];
          for (const w of current.walls)
            expect(objectTouchesWall(i, w)).toBe(false);
          for (const other of current.items.slice(k + 1))
            expect(objectsOverlap(i, other)).toBe(false);
        }
        await settle();
        await page.screenshot({
          path: `${out}/apartment-${count}.png`,
          fullPage: true,
        });
      },
    );
  await check(
    "creating templates preserves the previous projects",
    async () => {
      await page.getByRole("button", { name: "Projects", exact: true }).click();
      await expect(page.locator("#dialog")).toContainText(original.name);
      await expect(page.locator("#dialog")).toContainText("1-room apartment");
      await page.getByRole("button", { name: "Close dialog" }).click();
    },
  );
  roomId = current.rooms[0].id;
  await select(roomId);
  await check(
    "each flooring preset changes the actual 2D room and remains selected accessibly",
    async () => {
      for (const [preset, material] of [
        ["oak", "wood"],
        ["herringbone", "herringbone"],
        ["tile", "tile"],
        ["stone", "stone"],
        ["carpet", "carpet"],
        ["concrete", "concrete"],
      ]) {
        await page.locator(`[data-floor-preset=${preset}]`).click();
        await expect(
          page.locator(`[data-floor-preset=${preset}]`),
        ).toHaveAttribute("aria-pressed", "true");
        await expect(
          page.locator(`#drawing polygon[data-id="${roomId}"]`),
        ).toHaveAttribute("data-floor", material);
        const p = await snapshot();
        expect(p.rooms.find((r) => r.id === roomId).floor.material).toBe(
          material,
        );
      }
    },
  );
  await check(
    "floor colours, direction and scale update the room pattern; undo and redo preserve settings",
    async () => {
      await page.locator("[data-floor-preset=herringbone]").click();
      await field("floorColor", "#ceb18a");
      await field("floorSecondary", "#a68d6c");
      await field("floorRotation", 90);
      await field("floorScale", 150);
      current = await snapshot();
      expect(current.rooms.find((r) => r.id === roomId).floor).toEqual({
        material: "herringbone",
        color: "#ceb18a",
        secondaryColor: "#a68d6c",
        rotation: 90,
        scale: 1.5,
      });
      const pattern = page.locator("#drawing pattern").first();
      await expect(pattern).toHaveAttribute("patternTransform", /rotate\(90 /);
      await expect(pattern).toHaveAttribute("width", "1920");
      await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
      expect(
        (await snapshot()).rooms.find((r) => r.id === roomId).floor.scale,
      ).toBe(1);
      await page.getByRole("button", { name: "Redo (Ctrl+Shift+Z)" }).click();
      expect(
        (await snapshot()).rooms.find((r) => r.id === roomId).floor.scale,
      ).toBe(1.5);
      await select(roomId);
    },
  );
  await check(
    "invalid floor scale is rejected without changing the saved floor",
    async () => {
      await field("floorScale", 500);
      await expect(page.locator("#toast")).toContainText("pattern size");
      expect(
        (await snapshot()).rooms.find((r) => r.id === roomId).floor.scale,
      ).toBe(1.5);
      await expect(page.locator("[data-field=floorScale]")).toHaveValue("150");
    },
  );
  await check(
    "floor removal restores room colour and undo restores the flooring",
    async () => {
      await page
        .getByRole("button", { name: "Remove flooring", exact: true })
        .click();
      expect(
        (await snapshot()).rooms.find((r) => r.id === roomId).floor,
      ).toBeUndefined();
      await expect(
        page.locator(`#drawing polygon[data-id="${roomId}"]`),
      ).toHaveAttribute("data-floor", "none");
      await page.getByRole("button", { name: "Undo (Ctrl+Z)" }).click();
      await select(roomId);
      expect(
        (await snapshot()).rooms.find((r) => r.id === roomId).floor.scale,
      ).toBe(1.5);
    },
  );
  await check(
    "flooring survives save/reload and editable JSON import",
    async () => {
      await settle();
      await page.reload();
      await settle();
      let p = await snapshot();
      expect(p.rooms.find((r) => r.id === roomId).floor).toEqual(
        current.rooms.find((r) => r.id === roomId).floor,
      );
      await page.getByRole("button", { name: "Import", exact: true }).click();
      await page.locator("#file-input").setInputFiles({
        name: "apartment.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(p)),
      });
      await expect(page.locator("#canvas-title")).toHaveText(p.name);
      await select(roomId);
      await expect(page.locator("[data-field=floorRotation]")).toHaveValue(
        "90",
      );
    },
  );
  await check(
    "PNG and print/PDF include the same room floor patterns",
    async () => {
      await page
        .getByRole("button", { name: "Export plan", exact: true })
        .click();
      const d = page.waitForEvent("download");
      await page
        .getByRole("button", { name: "Plan image · PNG", exact: true })
        .click();
      await (await d).saveAs(`${out}/floored-plan.png`);
      expect((await fs.stat(`${out}/floored-plan.png`)).size).toBeGreaterThan(
        15000,
      );
      const popup = context.waitForEvent("page");
      await page
        .getByRole("button", {
          name: "Plan & item list · print / PDF",
          exact: true,
        })
        .click();
      const print = await popup;
      await print.waitForLoadState();
      await expect(
        print.locator("polygon[data-floor=herringbone]"),
      ).toHaveCount(1);
      await expect(print.locator("pattern").first()).toHaveAttribute(
        "width",
        "1920",
      );
      await print.pdf({
        path: `${out}/floored-plan.pdf`,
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
    await page.screenshot({
      path: `${out}/flooring-${name}.png`,
      fullPage: true,
    });
    await page.locator("[data-field=floorRotation]").scrollIntoViewIfNeeded();
    await expect(page.locator("[data-field=floorRotation]")).toBeVisible();
  }
  results.push({
    name: "floor controls remain reachable without horizontal overflow at desktop, compact, tablet and phone sizes",
    status: "pass",
  });
  await check(
    "mobile chooser remains usable and can create the 4-room layout",
    async () => {
      await page.evaluate(() => scrollTo(0, 0));
      await page.getByRole("button", { name: "New plan", exact: true }).click();
      await page.screenshot({
        path: `${out}/chooser-mobile.png`,
        fullPage: true,
      });
      await page.locator('[data-apartment="4"]').click();
      await expect(page.locator("#canvas-title")).toHaveText(
        "4-room apartment",
      );
      expect(
        (await snapshot()).rooms.filter((r) => /Bedroom|Living/.test(r.name)),
      ).toHaveLength(4);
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
    ".factory/evidence/apartments-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}

