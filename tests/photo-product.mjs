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
  await page.goto(new URL("#apartment", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  await expect(page.locator("#project-name")).not.toHaveValue("");
  const project = await page.locator("#project-name").inputValue();
  await page.getByRole("button", { name: "Furniture viewer" }).click();
  await page.getByText("+ Add product").click();
  await page.getByLabel("Product name").fill("Test oak desk");
  for (const [k, v] of Object.entries({ Width: 1100, Depth: 600, Height: 740 }))
    await page.getByLabel(k + " (mm)").fill(String(v));
  const images = await page.evaluate(() =>
    [400, 250].map((w) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = 300;
      const c = canvas.getContext("2d");
      c.fillStyle = "white";
      c.fillRect(0, 0, w, 300);
      c.fillStyle = w === 400 ? "#784729" : "#8c542d";
      c.fillRect(10, 10, w - 20, 32);
      c.fillRect(10, 42, 30, 248);
      c.fillRect(w - 40, 42, 30, 248);
      return canvas.toDataURL().split(",")[1];
    }),
  );
  await page
    .getByLabel("Product photos")
    .setInputFiles(
      images.map((data, i) => ({
        name: i + ".png",
        mimeType: "image/png",
        buffer: Buffer.from(data, "base64"),
      })),
    );
  await page.getByText("Generate 3D preview").click();
  await expect(page.locator(".fv-media canvas")).toBeVisible();
  await page.getByText("Save product").click();
  await expect(page.locator(".fv-views img")).toHaveCount(2);
  await page.reload();
  await page.getByLabel("Search products").fill("Test oak desk");
  await page.locator(".fv-card:visible").click();
  await page.getByText("Place in apartment").click();
  const items = page.locator("#canvas [data-kind=item]");
  const count = await items.count();
  const box = await page.locator("#canvas").boundingBox();
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(items).toHaveCount(count + 1);
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await page.reload();
  await expect(items).toHaveCount(count + 1);
  await page.getByRole("button", { name: "View in 3D", exact: true }).click();
  await expect(page.locator(".viewer3d canvas")).toBeVisible({
    timeout: 30000,
  });
  expect(errors).toEqual([]);
  console.log("Photo product passed");
} finally {
  await browser.close();
}
