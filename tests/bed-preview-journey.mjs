import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { apartment } from "../src/plan/templates/apartments.ts";
const p = apartment(2);
p.name = "Bed preview check";
const bed = p.items.find((i) => i.shape === "bed");
const browser = await chromium.launch({
  headless: true,
  executablePath:
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
    }),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page
    .locator("#file-input")
    .setInputFiles({
      name: "bed.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(p)),
    });
  await expect(page.locator("#canvas-title")).toHaveText(p.name);
  await page.locator("#element-picker").selectOption(bed.id);
  await page.locator('[data-object-section="appearance"]').click();
  await expect(page.locator(".bed-preview3d canvas")).toBeVisible({
    timeout: 30000,
  });
  const originalPreview = await page
    .locator(".bed-preview3d canvas")
    .elementHandle();
  await page.locator('[data-material-preset="velvet"]').click();
  await page.locator('[data-field="headboard"]').selectOption("tufted");
  await page.locator('[data-field="detailCount"]').fill("4");
  await page.locator('[data-field="detailCount"]').press("Tab");
  await page.locator('[data-field="legMaterial"]').selectOption("metal");
  expect(await originalPreview.evaluate((el) => el.isConnected)).toBe(true);
  await page.getByRole("button", { name: "Save A", exact: true }).click();
  await page.locator('[data-material-preset="linen"]').click();
  await page.locator('[data-field="headboard"]').selectOption("plain");
  await page.getByRole("button", { name: "Save B", exact: true }).click();
  await page.getByRole("button", { name: "Show A", exact: true }).click();
  await expect(page.locator('[data-field="headboard"]')).toHaveValue("tufted");
  await expect(page.locator('[data-material-preset="velvet"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Show B", exact: true }).click();
  await expect(page.locator('[data-field="headboard"]')).toHaveValue("plain");
  await expect(page.locator(".bed-preview3d canvas")).toBeVisible({
    timeout: 30000,
  });
  await page.locator(".bed-preview3d").scrollIntoViewIfNeeded();
  await fs.mkdir(".factory/evidence/bed3d", { recursive: true });
  await page.screenshot({ path: ".factory/evidence/bed3d/2d-preview.png" });
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await page.locator("#element-picker").selectOption(bed.id);
  await page.locator('[data-object-section="appearance"]').click();
  await expect(
    page.getByRole("button", { name: "Show A", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Show A", exact: true }).click();
  await expect(page.locator('[data-field="headboard"]')).toHaveValue("tufted");
  await page.getByRole("button", { name: "View in 3D", exact: true }).click();
  await expect(page.locator(".viewer3d canvas")).toBeVisible({
    timeout: 30000,
  });
  await expect(page.locator(".bed3d-panel")).toHaveCount(0);
  await page.getByRole("button", { name: "Back to 2D", exact: true }).click();
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.getByRole("button", { name: "Export plan", exact: true }).click();
  const d = page.waitForEvent("download");
  await page.getByRole("button", { name: "Editable project · JSON" }).click();
  const saved = JSON.parse(await fs.readFile(await (await d).path(), "utf8")),
    b = saved.items.find((i) => i.id === bed.id);
  expect(b.appearance.headboard).toBe("tufted");
  expect(b.bedChoices.A.appearance.detailCount).toBe(4);
  expect(b.bedChoices.B.appearance.headboard).toBe("plain");
  if (errors.length) throw Error(errors.join("\n"));
  console.log(
    "PASS: 2D bed editing, object preview, A/B comparison, reload, JSON and read-only 3D walkthrough",
  );
} finally {
  await browser.close();
}
