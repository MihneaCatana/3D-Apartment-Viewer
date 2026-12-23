import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:5175/");
  const home = page.getByRole("link", { name: "Forma home" });
  const apartment = page.getByRole("link", { name: "Apartment viewer" });
  const furniture = page.getByRole("link", { name: "Furniture viewer" });
  await expect(apartment).toBeVisible();
  await expect(page.locator("#canvas")).toHaveCount(0);
  await page.screenshot({ path: ".factory/evidence/start.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: ".factory/evidence/start-mobile.png" });
  await page.getByRole("button", { name: "Quick guide" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await furniture.click();
  await expect(page.getByLabel("Search products")).toBeVisible();
  await home.click();
  await page.setViewportSize({ width: 1280, height: 800 });
  await apartment.press("Enter");
  await expect(page.locator("#project-name")).toHaveValue("2-room apartment");
  await page.locator("#project-name").fill("My apartment");
  await page.locator("#project-name").press("Tab");
  await expect(page.locator("#canvas-title")).toHaveText("My apartment");
  await home.click();
  await expect(apartment).toBeVisible();
  await page.keyboard.press("Control+z");
  await apartment.click();
  await expect(page.locator("#project-name")).toHaveValue("My apartment");
  await page.getByRole("button", { name: "Furniture viewer" }).click();
  await expect(page.getByLabel("Search products")).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole("button", { name: "Furniture viewer" }),
  ).toBeVisible();
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await expect(page.locator("#project-name")).toHaveValue("My apartment");
  expect(errors).toEqual([]);
  console.log("Viewer navigation passed");
} finally {
  await browser.close();
}
