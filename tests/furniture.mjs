import { chromium, expect } from "@playwright/test";
import fs from "node:fs/promises";
import { renderSymbol } from "../src/rendering/svg/symbols.ts";
import { catalogue } from "../src/plan/items/catalogue.ts";
import { apartmentFurniture } from "../src/plan/items/apartment-furniture.ts";
import { starter } from "../src/plan/model.ts";
import { applyMaterial } from "../src/plan/items/appearance.ts";
const out = ".impeccable/review/furniture";
await fs.mkdir(out, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  executablePath:
    process.env.CHROME_PATH ||
    "C:/Users/mihne/.agent-browser/browsers/chrome-157.0.8103.78/chrome.exe",
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } }),
  results = [],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
const pieces = [
  [
    "Sofa",
    "sofa",
    2400,
    1000,
    "#a2ada0",
    { material: "fabric", detailCount: 3, accentColor: "#e9dfcb" },
  ],
  [
    "Chaise sofa",
    "sofa",
    2800,
    1600,
    "#ad8f7d",
    { material: "fabric", form: "chaise-right", detailCount: 3 },
  ],
  [
    "Bed",
    "bed",
    1800,
    2200,
    "#d4d3c4",
    { material: "fabric", accentColor: "#9aa69b" },
  ],
  ["Dining chair", "chair", 500, 550, "#c7b18c", { accentColor: "#8c7357" }],
  ["Oak dining table", "table", 1800, 950, "#c6a47b", { material: "wood" }],
  [
    "Oval table",
    "table",
    1600,
    850,
    "#d3c7b3",
    { material: "stone", form: "ellipse" },
  ],
  [
    "Desk",
    "table",
    1400,
    700,
    "#a48260",
    { material: "wood", form: "rounded" },
  ],
  ["Bathroom basin", "bath", 800, 550, "#dbd8ce", { accentColor: "#c9cec8" }],
  [
    "Wall shelving",
    "shelf",
    1600,
    450,
    "#c4a477",
    { material: "wood", detailCount: 4 },
  ],
  ["Gondola display", "shelf", 1400, 900, "#b3b7ab", { detailCount: 3 }],
  [
    "Storage cabinet",
    "cabinet",
    1600,
    600,
    "#bdaf99",
    { material: "wood", detailCount: 3 },
  ],
  [
    "Kitchen cabinet",
    "counter",
    900,
    600,
    "#b5bbaa",
    { accentColor: "#d9cfbd" },
  ],
  ["Checkout counter", "counter", 1800, 700, "#b5a58c", { material: "wood" }],
  [
    "Clothing rack",
    "rack",
    1400,
    550,
    "#98a995",
    { accentColor: "#c8b69c", detailCount: 5 },
  ],
  [
    "Refrigeration",
    "fridge",
    1200,
    750,
    "#aab3af",
    { material: "metal", accentColor: "#c5d0cb" },
  ],
  ["Basket display", "bin", 700, 700, "#c3ae8a", { accentColor: "#ab9372" }],
  ...apartmentFurniture.map(({name,shape,variants:[v]})=>[name,shape,v.width,v.depth,v.color,{}]),
];
try {
  await page.setContent(
    `<html><head><style>body{margin:0;padding:40px;background:#f6f4ef;color:#353e36;font:14px Arial}h1{font:32px Georgia;margin:0 0 8px}p{margin:0 0 32px;color:#657063}.pieces{display:grid;grid-template-columns:repeat(4,1fr);gap:0 26px}.piece{height:211px;border-top:1px solid #d8dcd2;padding:17px 4px 0}svg{width:100%;height:158px;display:block}.name{margin:10px 0;font-size:13px}</style></head><body><h1>Furniture, from above.</h1><p>Shaped upholstery, softened timber edges and quieter material finishes.</p><div class="pieces">${pieces.map(([name, shape, w, d, color, a], k) => `<div class="piece"><svg viewBox="${-w / 2 - 120} ${-d / 2 - 120} ${w + 240} ${d + 240}">${renderSymbol(shape, w, d, color, undefined, a, "gallery-" + k)}</svg><div class="name">${name}</div></div>`).join("")}</div></body></html>`,
  );
  const bounds = await page.locator("[data-furniture]").evaluateAll((els) =>
    els.map((el) => {
      const b = el.getBBox();
      return {
        shape: el.dataset.furniture,
        x: b.x,
        y: b.y,
        right: b.x + b.width,
        bottom: b.y + b.height,
      };
    }),
  );
  for (const b of bounds) {
    expect(b.x, b.shape).toBeGreaterThanOrEqual(0);
    expect(b.y, b.shape).toBeGreaterThanOrEqual(0);
    expect(b.right, b.shape).toBeLessThanOrEqual(100);
    expect(b.bottom, b.shape).toBeLessThanOrEqual(100);
  }
  results.push({
    name: "all furnished top views remain within their exact planning footprint",
    status: "pass",
  });
  const ids = await page
    .locator("[id]")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(new Set(ids).size).toBe(ids.length);
  await page.screenshot({
    path: `${out}/furniture-library.png`,
    fullPage: true,
  });
  results.push({
    name: "all gradient and material definitions are unique across the furniture sheet",
    status: "pass",
  });
  await page.goto(new URL("#shop", process.env.BASE_URL || "http://127.0.0.1:5175").href);
  let plan = starter("Home", catalogue);
  plan.name = "Natural furniture study";
  for (const i of [...plan.items]) {
    const material = ["sofa", "bed", "chair"].includes(i.shape)
      ? "fabric"
      : "wood";
    plan = applyMaterial(plan, i.id, material);
  }
  const sofa = plan.items.find((i) => i.shape === "sofa");
  sofa.variant.width = 2600;
  sofa.variant.depth = 1400;
  sofa.x = 2100;
  sofa.y = 1200;
  sofa.appearance.form = "chaise-left";
  sofa.appearance.detailCount = 3;
  const bed = plan.items.find((i) => i.shape === "bed");
  bed.variant.color = "#d4d3c4";
  bed.appearance.accentColor = "#9aa69b";
  const chairs = plan.items.filter((i) => i.shape === "chair");
  if (chairs[1]) chairs[1].rotation = 180;
  await page.getByRole("button", { name: "Import", exact: true }).click();
  await page.locator("#file-input").setInputFiles({
    name: "natural-furniture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(plan)),
  });
  await expect(page.locator("#canvas-title")).toHaveText(plan.name);
  await page.locator("#element-picker").selectOption(sofa.id);
  await page.locator("[data-object-section=appearance]").click();
  await expect(page.locator("#save-status")).toHaveText("Saved on this device");
  await expect(page.locator("#toast")).not.toHaveClass(/visible/);
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${out}/desktop.png`, fullPage: true });
  await page
    .getByRole("button", { name: "Object catalogue (C)", exact: true })
    .click();
  const definitionIds = await page
    .locator("svg [id]")
    .evaluateAll((els) => els.map((el) => el.id));
  expect(new Set(definitionIds).size).toBe(definitionIds.length);
  await page.screenshot({ path: `${out}/catalogue.png`, fullPage: true });
  results.push({
    name: "catalogue and scene keep independent per-object shading definitions",
    status: "pass",
  });
  await page.getByRole("tab", { name: "Properties", exact: true }).click();
  await page.locator("#element-picker").selectOption(sofa.id);
  await page.locator("[data-object-section=appearance]").click();
  for (const [name, width, height] of [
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
    await page.screenshot({ path: `${out}/${name}.png`, fullPage: true });
  }
  results.push({
    name: "redrawn furniture and preview remain usable across responsive layouts",
    status: "pass",
  });
  expect(errors).toEqual([]);
} catch (e) {
  console.error(e);
  results.push({ status: "fail", error: e.message });
  await page.screenshot({ path: `${out}/failure.png`, fullPage: true });
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    ".factory/evidence/furniture-results.json",
    JSON.stringify({ at: new Date().toISOString(), results, errors }, null, 2),
  );
  console.log(JSON.stringify(results, null, 2));
  await browser.close();
}
