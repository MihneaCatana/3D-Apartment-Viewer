import { chromium, expect } from "@playwright/test";
import { blank, rectangle } from "../src/plan/model.ts";
const p = blank("Home");
p.name = "Direct wall locks";
p.walls = [
  { id: "wall", a: { x: 0, y: 0 }, b: { x: 3000, y: 0 }, thickness: 150 },
];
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
  const load = async (p) => {
    await page.getByRole("button", { name: "Import", exact: true }).click();
    await page
      .locator("#file-input")
      .setInputFiles({
        name: "walls.json",
        mimeType: "application/json",
        buffer: Buffer.from(JSON.stringify(p)),
      });
    await expect(page.locator("#canvas-title")).toHaveText(p.name);
  };
  await load(p);
  await page.locator("#element-picker").selectOption("wall");
  await page.getByRole("button", { name: "Fix wall", exact: true }).click();
  await expect(page.locator('[data-field="ay"]')).toBeDisabled();
  await expect(page.locator('[data-kind="junction"]')).toHaveCount(0);
  const q = await page.locator("#drawing").evaluate((el) => {
    const p = new DOMPoint(1500, 0).matrixTransform(el.getScreenCTM());
    return { x: p.x, y: p.y };
  });
  await page.mouse.move(q.x, q.y);
  await page.mouse.down();
  await page.mouse.move(q.x, q.y + 70, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('[data-field="ay"]')).toHaveValue("0");
  await page.locator("#element-picker").blur();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator('[data-field="ay"]')).toHaveValue("0");
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await page.locator("#element-picker").selectOption("wall");
  await expect(
    page.getByRole("button", { name: "Unlock wall", exact: true }),
  ).toBeVisible();
  await expect(page.locator('[data-field="ay"]')).toBeDisabled();
  await page.getByRole("button", { name: "Unlock wall", exact: true }).click();
  await expect(page.locator('[data-field="wallOffset"]')).toBeEnabled();
  await page.locator('[data-field="wallOffset"]').fill("200");
  await page.locator('[data-field="wallOffset"]').press("Tab");
  await expect(page.locator('[data-field="ay"]')).toHaveValue("200");
  await page
    .getByRole("button", { name: "Undo (Ctrl+Z)", exact: true })
    .click();
  await page.locator("#element-picker").selectOption("wall");
  await expect(page.locator('[data-field="ay"]')).toHaveValue("0");
  const room = blank("Home");
  room.name = "Room wall override";
  rectangle(room, { x: 0, y: 0 }, { x: 4000, y: 4000 }, "Living");
  await load(room);
  await page.locator("#element-picker").selectOption(room.walls[0].id);
  await page.getByRole("button", { name: "Unlock wall", exact: true }).click();
  await expect(page.locator('[data-field="wallOffset"]')).toBeEnabled();
  await page.locator('[data-field="wallOffset"]').fill("-200");
  await page.locator('[data-field="wallOffset"]').press("Tab");
  await expect(page.locator('[data-field="ay"]')).toHaveValue("-200");
  await page.getByRole("button", { name: "Fix wall", exact: true }).click();
  await expect(page.locator('[data-field="ay"]')).toBeDisabled();
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "PASS: independent wall fix/unlock, live drag and keyboard protection, saved wall locks, numeric editing after unlock, undo, direct release of inherited room lock",
  );
} finally {
  await browser.close();
}
