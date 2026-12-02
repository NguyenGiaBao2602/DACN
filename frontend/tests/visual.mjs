import { chromium } from "playwright";
import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../..",
  ),
  target = path.join(root, "artifacts", "e2e");
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    reducedMotion: "reduce",
  }),
  page = await ctx.newPage();
try {
  await page.goto("http://127.0.0.1:5173/login");
  await page.getByRole("button", { name: "Alice", exact: true }).click();
  await page
    .getByRole("button", { name: "Đăng nhập vào kho tệp", exact: true })
    .click();
  await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
  await page.locator(".recharts-pie-sector").first().waitFor();
  await page.screenshot({
    path: path.join(target, "dashboard-desktop.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Đổi giao diện sáng hoặc tối" })
    .click();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "light");
  await page.screenshot({
    path: path.join(target, "dashboard-light.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Đổi giao diện sáng hoặc tối" })
    .click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: path.join(target, "dashboard-mobile.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole("link", { name: "Tệp của tôi", exact: true }).click();
  await page
    .getByRole("heading", { name: "Tệp của tôi", exact: true })
    .waitFor();
  await page
    .getByRole("button", {
      name: "Chi tiết tệp Confidential_Report.txt",
      exact: true,
    })
    .waitFor();
  await page.screenshot({
    path: path.join(target, "file-vault.png"),
    fullPage: true,
  });
  await page.goto("http://127.0.0.1:5173");
  await page.getByRole("heading", { name: /Bảo vệ tệp tin/ }).waitFor();
  await page.screenshot({
    path: path.join(target, "landing-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({
    path: path.join(target, "landing-mobile.png"),
    fullPage: true,
  });
  await fs.writeFile(
    path.join(target, "visual-results.json"),
    JSON.stringify(
      {
        status: "Pass",
        screenshots: [
          "dashboard-desktop.png",
          "dashboard-light.png",
          "dashboard-mobile.png",
          "file-vault.png",
          "landing-desktop.png",
          "landing-mobile.png",
        ],
        reduced_motion: true,
      },
      null,
      2,
    ),
  );
  console.log(
    "PASS Stable desktop, light, mobile, file vault and landing screenshots; no document overflow.",
  );
} finally {
  await browser.close();
}
