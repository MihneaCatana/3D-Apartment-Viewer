import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { apartment } from "../src/plan/templates/apartments.ts";
import { canWalk, walkStart } from "../src/rendering/three/walkthrough.ts";
for (const n of [1, 2, 3, 4]) {
  const p = apartment(n);
  for (const r of p.rooms) {
    const q = walkStart(p, r);
    if (!q || !canWalk(p, q))
      throw Error("No room standing space " + n + " " + r.name);
  }
  if (canWalk(p, p.walls[0].a)) throw Error("Walk through wall");
}
const browser = await chromium.launch({
  headless: true,
  executablePath:
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
  args: process.env.MEASURE_WALK
    ? []
    : [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
      ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log("PAGE ERROR", e.message);
  });
  page.on("console", (message) => {
    if (message.type() === "error" && message.text().includes("Shader Error"))
      errors.push(message.text());
  });
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await page.getByRole("button", { name: "New plan", exact: true }).click();
  await page.locator('[data-apartment="3"]').click();
  await page
    .locator("#element-picker")
    .selectOption(
      await page
        .locator("#element-picker option")
        .filter({ hasText: /^Sofa/ })
        .first()
        .getAttribute("value"),
    );
  await page.locator('[data-object-section="appearance"]').click();
  await page.locator('[data-material-preset="leather"]').click();
  await expect(
    page.locator('[data-material-preset="leather"]'),
  ).toHaveAttribute("aria-pressed", "true");
  await page.locator('[data-field="legColor"]').fill("#353a3c");
  await page.locator('[data-field="legColor"]').dispatchEvent("change");
  await page.locator('[data-field="legMaterial"]').selectOption("metal");
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await page
    .locator("#element-picker")
    .selectOption(
      await page
        .locator("#element-picker option")
        .filter({ hasText: /^Sofa/ })
        .first()
        .getAttribute("value"),
    );
  await page.locator('[data-object-section="appearance"]').click();
  await expect(
    page.locator('[data-material-preset="leather"]'),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-field="legColor"]')).toHaveValue("#353a3c");
  await page.getByRole("button", { name: "View in 3D", exact: true }).click();
  await expect(page.locator(".viewer3d canvas")).toBeVisible({
    timeout: 30000,
  });
  await expect(page.locator(".viewer3d-bar")).not.toContainText(
    "Loading detailed",
    { timeout: 60000 },
  );
  await page.waitForTimeout(1800);
  await page.getByRole("button", { name: "Lower walls", exact: true }).click();
  await fs.mkdir(".factory/evidence/3d", { recursive: true });
  await page.screenshot({ path: ".factory/evidence/3d/overview.png" });
  await page
    .getByRole("button", { name: "Living & dining", exact: true })
    .click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: ".factory/evidence/3d/furniture-living.png" });
  if (process.env.MEASURE_WALK) {
    // Measure frame cadence during the same pan without imposing a hardware-specific threshold.
    await page.mouse.move(640, 350);
    await page.mouse.down();
    const timing = await page
      .locator(".viewer3d canvas")
      .evaluate(async (canvas) => {
        const frames = [];
        let last = performance.now();
        for (let i = 0; i < 80; i++) {
          const now = await new Promise(requestAnimationFrame);
          if (i >= 6) frames.push(now - last);
          last = now;
          canvas.dispatchEvent(
            new PointerEvent("pointermove", {
              clientX: 640 + Math.sin(i * 0.12) * 100,
              clientY: 350,
              buttons: 1,
              bubbles: true,
            }),
          );
        }
        frames.sort((a, b) => a - b);
        return {
          meanMs: frames.reduce((a, b) => a + b) / frames.length,
          p95Ms: frames[Math.floor(frames.length * 0.95)],
          movingWidth: canvas.width,
        };
      });
    await page.mouse.up();
    console.log("Walkthrough pan", timing);
  }
  await page.getByRole("button", { name: "Bedroom 1", exact: true }).click();
  await page.waitForTimeout(500);
  await page.screenshot({ path: ".factory/evidence/3d/furniture-bedroom.png" });
  await page.getByRole("button", { name: "Kitchen", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Walk through", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(500);
  await page.screenshot({ path: ".factory/evidence/3d/room-entry.png" });
  await page.keyboard.down("w");
  await page.waitForTimeout(500);
  await page.keyboard.up("w");
  await page.waitForTimeout(2000);
  await page.screenshot({ path: ".factory/evidence/3d/walk.png" });
  await page.getByRole("button", { name: "Hall", exact: true }).click();
  const canvas = page.locator(".viewer3d canvas");
  const rect = await canvas.boundingBox();
  await page.mouse.move(rect.x + rect.width * 0.65, rect.y + rect.height * 0.6);
  await page.mouse.down();
  await page.mouse.move(
    rect.x + rect.width * 0.65,
    rect.y + rect.height * 0.6 - 200,
    { steps: 8 },
  );
  await page.mouse.up();
  await page.waitForTimeout(1200);
  await page.screenshot({ path: ".factory/evidence/3d/ceiling-doors.png" });
  await page.getByRole("button", { name: "Back to 2D", exact: true }).click();
  await expect(page.locator(".viewer3d")).toHaveCount(0);
  await expect(page.locator("#canvas-title")).toHaveText("3-room apartment");
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "PASS: all template room spawns, wall collision, 3D scene, cutaway, room jump, keyboard walk and return to 2D",
  );
} finally {
  await browser.close();
}
