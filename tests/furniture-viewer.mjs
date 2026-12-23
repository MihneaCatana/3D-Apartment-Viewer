import { chromium, expect } from "@playwright/test";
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
  await page.goto(
    new URL("#apartment", process.env.BASE_URL || "http://127.0.0.1:5175").href,
  );
  await expect(page.locator("#project-name")).not.toHaveValue("");
  const project = await page.locator("#project-name").inputValue();
  await page.getByRole("button", { name: "Furniture viewer" }).click();
  await expect(page.locator(".fv-card img[src]").first()).toBeVisible({
    timeout: 30000,
  });
  await page.getByLabel("Search products").fill("DEMO-BED-2");
  await expect(page.locator(".fv-card:visible")).toHaveCount(1);
  await page.locator(".fv-card:visible").click();
  await expect(page.locator(".fv-info")).toContainText("DEMO-BED-2");
  const canvas = page.locator(".furniture-viewer canvas");
  await expect(canvas).toBeVisible({ timeout: 20000 });

  await page.waitForTimeout(600);
  const initial = await canvas.screenshot();
  await page.mouse.move(600, 400);
  await page.mouse.down();
  await page.mouse.move(800, 450, { steps: 4 });
  await page.mouse.up();
  const rotated = await canvas.screenshot();
  expect(initial.equals(rotated)).toBe(false);
  await page.waitForTimeout(500);
  expect(rotated.equals(await canvas.screenshot())).toBe(true);
  await page.getByLabel("Add reference photo").setInputFiles({
    name: "reference.png",
    mimeType: "image/png",
    buffer: initial,
  });
  await expect(page.locator(".fv-media img")).toBeVisible();
  await page.getByText("← All products").click();
  await expect(page.locator(".fv-card:visible")).toHaveCount(1);
  await page.locator(".fv-card:visible").click();
  await page.getByText("View photo").click();
  await expect(page.locator(".fv-media img")).toBeVisible();
  await page.getByText("Remove photo").click();
  await expect(canvas).toBeVisible();
  await page.getByRole("button", { name: "Apartment viewer" }).click();
  await expect(canvas).toHaveCount(0);
  await expect(page.locator("#project-name")).toHaveValue(project);
  await page.getByRole("button", { name: "Furniture viewer" }).click();
  await page.getByLabel("Category", { exact: true }).selectOption("Entryway");
  await expect(page.locator(".fv-card:visible")).toHaveCount(3);
  await page
    .locator(".fv-card")
    .filter({ hasText: "Upholstered bench" })
    .click();
  await page.locator(".fv-option").filter({ hasText: "Sage" }).click();
  await expect(page.locator(".fv-info")).toContainText("1100 × 400 mm");
  await page.getByText("Place in apartment").click();
  const plan = page.locator("#canvas");
  await expect(plan).toBeVisible();
  const position = await plan.evaluate((el) => {
    const { x, y } = new DOMPoint(2200, 5000).matrixTransform(
      el.getScreenCTM(),
    );
    return { x, y };
  });
  await page.mouse.click(position.x, position.y);
  const bench = page.locator('#drawing [data-furniture="bench"]');
  await expect(bench).toHaveCount(1);
  await expect(page.locator("[data-field=width]")).toHaveValue("1100");
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await expect(bench).toHaveCount(1);
  await bench.click();
  await expect(page.locator("#instance-variant")).toHaveValue("bench-1");
  await page
    .getByRole("button", { name: "Add furniture", exact: true })
    .click();
  await page.getByRole("button", { name: "Entryway", exact: true }).click();
  await expect(page.locator("#catalogue-list button")).toHaveCount(3);
  expect(errors).toEqual([]);
  console.log("Furniture viewer passed");
} finally {
  await browser.close();
}
