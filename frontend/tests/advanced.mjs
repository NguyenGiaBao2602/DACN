import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../..",
  ),
  target = path.join(root, "artifacts", "e2e");
await fs.mkdir(target, { recursive: true });
const browser = await chromium.launch({ headless: true }),
  ctx = await browser.newContext({
    viewport: { width: 1366, height: 900 },
    acceptDownloads: true,
  }),
  page = await ctx.newPage(),
  errors = [],
  results = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const base = "http://127.0.0.1:5173";
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: "Pass" });
    console.log("PASS", name);
  } catch (e) {
    results.push({ name, status: "Fail", error: e.message });
    await page.screenshot({
      path: path.join(target, "advanced-failure.png"),
      fullPage: true,
    });
    throw e;
  }
}
try {
  const suffix = Date.now();
  await test("New account generates and exports interoperable encrypted PKCS8", async () => {
    await page.goto(base + "/register");
    await page
      .getByLabel("Họ và tên", { exact: true })
      .fill("E2E Key Custodian");
    await page
      .getByLabel("Tên đăng nhập", { exact: true })
      .fill("custodian" + suffix);
    await page
      .getByLabel("Địa chỉ email", { exact: true })
      .fill("custodian" + suffix + "@securevault.test");
    await page
      .getByLabel("Mật khẩu", { exact: true })
      .fill("SyntheticCustodian!2026");
    await page
      .getByRole("button", { name: "Tạo tài khoản", exact: true })
      .click();
    await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
    await page.getByRole("link", { name: "Quản lý khóa", exact: true }).click();
    await page
      .getByRole("button", { name: "Tạo cặp khóa RSA", exact: true })
      .click();
    await page
      .getByLabel("Mật khẩu bảo vệ khóa bí mật", { exact: true })
      .fill("ExportedClient!2026Safe");
    const dl = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Tạo, xuất và đăng ký khóa", exact: true })
      .click();
    const download = await dl;
    await download.saveAs(
      path.join(target, "ui-generated-private.encrypted.pem"),
    );
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.locator(".key-card").waitFor();
    assert.match(
      await fs.readFile(
        path.join(target, "ui-generated-private.encrypted.pem"),
        "utf8",
      ),
      /BEGIN ENCRYPTED PRIVATE KEY/,
    );
    await page.getByRole("button", { name: "Khóa lại", exact: true }).click();
    await page
      .getByRole("heading", {
        name: "Khóa bí mật do bạn quản lý",
        exact: true,
      })
      .waitFor();
    await page
      .getByRole("button", { name: "Nhập khóa bí mật", exact: true })
      .click();
    await page
      .getByLabel("Tệp khóa bí mật PKCS#8 đã mã hóa (.pem)")
      .setInputFiles(path.join(target, "ui-generated-private.encrypted.pem"));
    await page
      .getByLabel("Mật khẩu bảo vệ khóa bí mật", { exact: true })
      .fill("ExportedClient!2026Safe");
    await page
      .getByRole("button", { name: "Mở khóa trên thiết bị này", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Sẵn sàng giải mã trên thiết bị này",
        exact: true,
      })
      .waitFor();
  });
  await test("UI key rotation preserves retired history and previous encrypted backup", async () => {
    await page
      .getByRole("button", { name: "Tạo cặp khóa RSA", exact: true })
      .click();
    await page
      .getByLabel("Mật khẩu bảo vệ khóa bí mật", { exact: true })
      .fill("RotatedClient!2026Safe");
    const dl = page.waitForEvent("download");
    await page
      .getByRole("button", { name: "Tạo, xuất và đăng ký khóa", exact: true })
      .click();
    await (
      await dl
    ).saveAs(path.join(target, "ui-rotated-private.encrypted.pem"));
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.getByText("Ngừng dùng cho tệp mới", { exact: true }).waitFor();
    assert.equal(await page.locator(".key-card").count(), 2);
    await page.screenshot({
      path: path.join(target, "key-center.png"),
      fullPage: true,
    });
  });
  await test("Settings save profile, notifications open, global search works", async () => {
    await page.getByRole("link", { name: "Cài đặt", exact: true }).click();
    await page
      .getByLabel("Họ và tên", { exact: true })
      .fill("E2E Updated Custodian");
    await page
      .getByRole("button", { name: "Lưu thông tin", exact: true })
      .click();
    await page
      .locator(".user-profile")
      .filter({ hasText: "E2E Updated Custodian" })
      .waitFor();
    await page.getByRole("button", { name: "Thông báo", exact: true }).click();
    await page.locator(".notification-menu").waitFor();
    await page.getByRole("button", { name: "Thông báo", exact: true }).click();
    await page
      .getByRole("textbox", { name: "Tìm kiếm toàn bộ kho tệp", exact: true })
      .fill("nonexistent");
    await page
      .getByRole("textbox", { name: "Tìm kiếm toàn bộ kho tệp", exact: true })
      .press("Enter");
    await page
      .getByRole("heading", { name: "Không tìm thấy tệp phù hợp", exact: true })
      .waitFor();
  });
  await test("Admin runs 45 actual Web Crypto benchmarks and exports CSV", async () => {
    await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await page.getByRole("button", { name: "Admin", exact: true }).click();
    await page
      .getByRole("button", { name: "Đăng nhập vào kho tệp", exact: true })
      .click();
    await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
    await page
      .getByRole("link", { name: "Đánh giá hiệu năng", exact: true })
      .click();
    const before = await page.evaluate(
      async () =>
        (await (await fetch("/api/benchmarks")).json()).runs.filter(
          (r) => r.environment_info.runtime === "WebCrypto",
        ).length,
    );
    await page
      .getByRole("button", {
        name: "Đo hiệu năng trên trình duyệt",
        exact: true,
      })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Đã đo và lưu 45 phép thử Web Crypto thật." })
      .waitFor({ timeout: 60000 });
    const after = await page.evaluate(
      async () =>
        (await (await fetch("/api/benchmarks")).json()).runs.filter(
          (r) => r.environment_info.runtime === "WebCrypto",
        ).length,
    );
    assert.equal(after - before, 45);
    await page
      .getByRole("heading", { name: "Kết quả chi tiết", exact: true })
      .waitFor();
    const dl = page.waitForEvent("download");
    await page.getByRole("button", { name: "Xuất CSV", exact: true }).click();
    await (await dl).saveAs(path.join(target, "ui-benchmarks.csv"));
    assert.match(
      await fs.readFile(path.join(target, "ui-benchmarks.csv"), "utf8"),
      /WebCrypto/,
    );
    await page.screenshot({
      path: path.join(target, "performance-analytics.png"),
      fullPage: true,
    });
  });
  await test("Desktop, laptop, tablet layouts fit and reduced motion is respected", async () => {
    for (const [width, height] of [
      [1920, 1080],
      [1366, 768],
      [820, 1180],
    ]) {
      await page.setViewportSize({ width, height });
      await page.goto(base + "/app/overview");
      await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
    }
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(base);
    assert.equal(
      await page
        .locator(".vault-cube")
        .evaluate((e) => getComputedStyle(e).animationName),
      "none",
    );
    assert.deepEqual(errors, []);
  });
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    path.join(target, "advanced-results.json"),
    JSON.stringify({ results, page_errors: errors }, null, 2),
  );
  await browser.close();
}
