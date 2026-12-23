import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1500, height: 900 },
  });
  const errors = [],
    deltas = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175/").href);
  await click("New plan");
  await page.locator('[data-apartment="3"]').click();
  await click("View in 3D");
  const canvas = page.locator(".viewer3d canvas");
  await canvas.waitFor({ timeout: 60000 });
  const dir = ".factory/evidence/motion";
  await fs.mkdir(dir, { recursive: true });
  // Compare the same framing at rest and during a small continuous drag.
  async function brightness(label) {
    const image = await page.screenshot({
      clip: await canvas.boundingBox(),
      path: dir + "/" + label + ".png",
    });
    return page.evaluate(async (data) => {
      const img = new Image();
      img.src = "data:image/png;base64," + data;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = 160;
      c.height = 100;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, c.width, c.height);
      const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
      let total = 0;
      for (let i = 0; i < pixels.length; i += 4)
        total +=
          0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
      return total / (pixels.length / 4);
    }, image.toString("base64"));
  }
  for (const mode of ["overview", "walk"]) {
    if (mode === "walk") await click("Living & dining");
    await page.waitForTimeout(2800);
    const still = await brightness(mode + "-still");
    const initialWidth = await canvas.evaluate((c) => c.width);
    await page.mouse.move(550, 360);
    await page.mouse.down();
    await canvas.evaluate((c) => {
      let n = 0;
      function pan() {
        c.dispatchEvent(
          new PointerEvent("pointermove", {
            pointerId: 1,
            pointerType: "mouse",
            clientX: 550 + Math.sin(++n * 0.4) * 3,
            clientY: 360,
            buttons: 1,
            bubbles: true,
          }),
        );
        window.panFrame = requestAnimationFrame(pan);
      }
      pan();
    });
    const sizes = await canvas.evaluate(async (c) => {
      const widths = new Set();
      for (let i = 0; i < 45; i++) {
        await new Promise(requestAnimationFrame);
        widths.add(c.width);
      }
      return [...widths];
    });

    const moving = await brightness(mode + "-moving");
    await page.evaluate(() => cancelAnimationFrame(window.panFrame));
    await page.mouse.up();
    // A held camera must not relight the scene between the first and later frames.
    if (mode === "walk") {
      // Unlike orbit damping, walking stops immediately when the drag ends.
      await page.waitForTimeout(60);
      const stopped = await page.screenshot({
        clip: await canvas.boundingBox(),
      });
      await page.waitForTimeout(1200);
      const later = await page.screenshot({ clip: await canvas.boundingBox() });
      expect(
        stopped.equals(later),
        "lighting changed with the camera stopped",
      ).toBe(true);
    } else await page.waitForTimeout(2100);
    expect(sizes, "render resolution changed during movement").toEqual([
      initialWidth,
    ]);
    const settled = await brightness(mode + "-settled");
    console.log(mode, { still, moving, settled });
    deltas.push(Math.abs(still - moving));
  }
  expect(errors).toEqual([]);
  expect(Math.max(...deltas)).toBeLessThan(12);
} finally {
  await browser.close();
}
