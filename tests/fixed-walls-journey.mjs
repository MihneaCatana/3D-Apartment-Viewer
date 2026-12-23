import { chromium, expect } from "@playwright/test";
import { blank, rectangle, uid } from "../src/plan/model.ts";
const p = blank("Home");
p.name = "Fixed wall regression";
rectangle(p, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "A");
rectangle(p, { x: 4000, y: 0 }, { x: 8000, y: 4000 }, "B");
const partition = {
  id: uid(),
  a: { x: 1000, y: 1000 },
  b: { x: 3000, y: 1000 },
  thickness: 120,
  height: 2700,
};
p.walls.push(partition);
const boundary = p.walls.find(
    (w) => w.a.y === 0 && w.b.y === 0 && w.a.x < 4000,
  ),
  shared = p.walls.find((w) => w.a.x === 4000 && w.b.x === 4000);
const browser = await chromium.launch({
  headless: true,
  executablePath:
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
});
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(new URL("#shop", "http://127.0.0.1:5175").href);
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page
    .locator("#file-input")
    .setInputFiles({
      name: "fixed-walls.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
  await expect(page.locator("#canvas-title")).toHaveText(p.name);
  const select = async (id) => page.locator("#element-picker").selectOption(id);
  const drag = async (x, y) => {
    const q = await page.locator("#drawing").evaluate(
      (el, p) => {
        const v = new DOMPoint(p.x, p.y).matrixTransform(el.getScreenCTM());
        return { x: v.x, y: v.y };
      },
      { x, y },
    );
    await page.mouse.move(q.x, q.y);
    await page.mouse.down();
    await page.mouse.move(q.x + 55, q.y + 70, { steps: 6 });
    await page.mouse.up();
  };
  for (const wall of [partition, boundary, shared]) {
    await select(wall.id);
    for (const field of [
      "ax",
      "ay",
      "bx",
      "by",
      "wallLength",
      "wallOffset",
      "thickness",
      "wallHeight",
    ])
      await expect(page.locator(`[data-field="${field}"]`)).toBeDisabled();
    await expect(page.locator('[data-kind="wall-move"]')).toHaveCount(0);
    await expect(page.locator('[data-kind="junction"]')).toHaveCount(0);
    await drag((wall.a.x + wall.b.x) / 2, (wall.a.y + wall.b.y) / 2);
    await select(wall.id);
    await expect(page.locator('[data-field="ax"]')).toHaveValue(
      String(wall.a.x),
    );
    await expect(page.locator('[data-field="ay"]')).toHaveValue(
      String(wall.a.y),
    );
    await page.locator("#element-picker").blur();
    await page.keyboard.press("ArrowDown");
    await expect(page.locator('[data-field="ay"]')).toHaveValue(
      String(wall.a.y),
    );
  }
  await select(p.rooms[0].id);
  await page.getByRole("button", { name: "Unlock room", exact: true }).click();
  await select(partition.id);
  await expect(page.locator('[data-field="wallOffset"]')).toBeEnabled();
  await page.locator('[data-field="wallOffset"]').fill("200");
  await page.locator('[data-field="wallOffset"]').press("Tab");
  await expect(page.locator('[data-field="ay"]')).toHaveValue("1200");
  await select(shared.id);
  await expect(page.locator('[data-field="wallOffset"]')).toBeDisabled();
  await select(p.rooms[1].id);
  await page.getByRole("button", { name: "Unlock room", exact: true }).click();
  await select(shared.id);
  await expect(page.locator('[data-field="wallOffset"]')).toBeEnabled();
  await expect(page.locator('[data-kind="wall-move"]')).toHaveCount(1);
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "PASS: locked boundary, interior and shared walls resist live drag and keyboard edits; handles/numeric edits disabled; unlock restores editing; shared walls require both rooms unlocked",
  );
} finally {
  await browser.close();
}
