import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
const root = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    "../..",
  ),
  target = path.join(root, "artifacts", "localization");
await fs.mkdir(target, { recursive: true });
const browser = await chromium.launch({ headless: true }),
  context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    locale: "vi-VN",
    timezoneId: "Asia/Ho_Chi_Minh",
    reducedMotion: "reduce",
  }),
  page = await context.newPage(),
  results = [],
  errors = [];
page.setDefaultTimeout(15000);
page.on("pageerror", (error) => errors.push(error.message));
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, status: "Đạt" });
    console.log("PASS", name);
  } catch (error) {
    results.push({ name, status: "Không đạt", error: error.message });
    await page.screenshot({
      path: path.join(target, "loi-giao-dien.png"),
      fullPage: true,
    });
    throw error;
  }
}
const base = "http://127.0.0.1:5173";
try {
  await test("Đăng ký nhanh khi mã chống CSRF đang được khởi tạo", async () => {
    const c = await browser.newContext({ locale: "vi-VN" }),
      p = await c.newPage(),
      suffix = Date.now();
    try {
      await p.route("**/api/auth/csrf", async (route) => {
        await new Promise((r) => setTimeout(r, 700));
        await route.continue();
      });
      await p.goto(base + "/register");
      await p
        .getByLabel("Họ và tên", { exact: true })
        .fill("Kiểm thử tiếng Việt");
      await p
        .getByLabel("Tên đăng nhập", { exact: true })
        .fill("kiemthu" + suffix);
      await p
        .getByLabel("Địa chỉ email", { exact: true })
        .fill("kiemthu" + suffix + "@securevault.test");
      await p.getByLabel("Mật khẩu", { exact: true }).fill("KiemThuNhanh!2026");
      await p
        .getByRole("button", { name: "Tạo tài khoản", exact: true })
        .click();
      await p.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
      assert.equal(await p.locator(".form-error").count(), 0);
    } finally {
      await c.close();
    }
  });
  await test("Ngôn ngữ tài liệu, tiêu đề trang và trang chủ tiếng Việt", async () => {
    await page.goto(base);
    assert.equal(await page.locator("html").getAttribute("lang"), "vi");
    await page.getByRole("heading", { name: /Bảo vệ tệp tin/ }).waitFor();
    assert.match(await page.title(), /SecureVault/);
    await page.screenshot({
      path: path.join(target, "trang-chu-tieng-viet.png"),
      fullPage: true,
    });
  });
  await test("Đăng nhập, điều hướng và nhật ký thao tác tiếng Việt", async () => {
    await page.goto(base + "/login");
    await page.getByRole("button", { name: "Alice", exact: true }).click();
    await page
      .getByRole("button", { name: "Đăng nhập vào kho tệp", exact: true })
      .click();
    await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
    for (const label of [
      "Tổng quan",
      "Mã hóa và tải lên",
      "Tệp của tôi",
      "Được chia sẻ với tôi",
      "Quản lý khóa",
      "Phòng thử nghiệm bảo mật",
      "Nhật ký kiểm toán",
      "Đánh giá hiệu năng",
      "Kiến trúc hệ thống",
      "Hướng dẫn sử dụng",
      "Cài đặt",
    ])
      await page
        .getByRole("link", { name: label, exact: true })
        .first()
        .waitFor();
    assert.match(await page.locator(".activity-list").innerText(), /Đăng nhập/);
    await page.locator(".recharts-pie-sector").first().waitFor();
    await page.screenshot({
      path: path.join(target, "tong-quan-tieng-viet.png"),
      fullPage: true,
    });
  });
  await test("Trang hướng dẫn có đầy đủ quy trình, thuật ngữ và câu hỏi mở rộng", async () => {
    await page
      .getByRole("link", { name: "Hướng dẫn sử dụng", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Sử dụng SecureVault từng bước",
        exact: true,
      })
      .waitFor();
    assert.match(await page.title(), /Hướng dẫn sử dụng/);
    assert.equal(await page.locator(".guide-steps>li").count(), 10);
    assert.equal(await page.locator(".glossary>div").count(), 11);
    assert.equal(await page.locator(".help-faq details").count(), 10);
    await page
      .getByText(
        "Mật khẩu đăng nhập và mật khẩu bảo vệ khóa có giống nhau không?",
        { exact: true },
      )
      .click();
    assert.equal(
      await page.locator(".help-faq details").first().getAttribute("open"),
      "",
    );
    await page.screenshot({
      path: path.join(target, "huong-dan-tieng-viet.png"),
      fullPage: true,
    });
  });
  await test("Toàn bộ trang tiếng Việt hiển thị vừa màn hình điện thoại", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [route, heading] of [
      ["overview", /Chào mừng trở lại,/],
      ["upload", "Mã hóa và tải lên"],
      ["files", "Tệp của tôi"],
      ["received", "Được chia sẻ với tôi"],
      ["sent", "Tôi đã chia sẻ"],
      ["keys", "Bạn giữ khóa. Bạn kiểm soát."],
      ["lab", "Kiểm chứng khả năng bảo vệ."],
      ["audit", "Nhật ký kiểm toán"],
      ["analytics", "Phân tích hiệu năng"],
      ["architecture", "Kiến trúc hệ thống"],
      ["settings", "Cài đặt tài khoản"],
      ["help", "Sử dụng SecureVault từng bước"],
    ]) {
      await page.goto(base + "/app/" + route);
      await page
        .getByRole("heading", {
          name: heading,
          exact: typeof heading === "string",
        })
        .first()
        .waitFor();
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
        "Tràn trang " + route,
      );
      const copy = await page.locator(".main-content").innerText();
      assert.doesNotMatch(
        copy,
        /Welcome back|Shared With Me|Your files are|Encrypt & upload|No files yet|Private key locked/,
      );
    }
    await page.screenshot({
      path: path.join(target, "huong-dan-dien-thoai.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Mở thanh điều hướng", exact: true })
      .click();
    await page
      .getByRole("link", { name: "Hướng dẫn sử dụng", exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Đóng trình đơn", exact: true })
      .click();
  });
  await test("Kết quả và nguồn bằng chứng thử nghiệm hiển thị tiếng Việt", async () => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto(base + "/app/lab");
    await page
      .getByRole("button", { name: "Chạy thử nghiệm", exact: true })
      .click();
    await page.locator(".evidence-status.pass").waitFor();
    assert.equal(
      (await page.locator(".evidence-status").innerText()).trim(),
      "Đạt",
    );
    assert.match(
      await page.locator(".evidence-result small").innerText(),
      /máy khách.*tự báo cáo/i,
    );
    await page
      .getByRole("button", { name: "Làm mới thử nghiệm", exact: true })
      .click();
    await page
      .getByRole("heading", { name: "Sẵn sàng chạy thử nghiệm", exact: true })
      .waitFor();
    await page.screenshot({
      path: path.join(target, "phong-thu-nghiem-tieng-viet.png"),
      fullPage: true,
    });
  });
  await test("Giao diện sáng tiếng Việt và không có lỗi JavaScript", async () => {
    await page
      .getByRole("button", { name: "Đổi giao diện sáng hoặc tối", exact: true })
      .click();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    await page.goto(base + "/app/help");
    await page
      .getByRole("heading", {
        name: "Sử dụng SecureVault từng bước",
        exact: true,
      })
      .waitFor();
    await page.screenshot({
      path: path.join(target, "huong-dan-che-do-sang.png"),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
  });
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    path.join(target, "ket-qua-tieng-viet.json"),
    JSON.stringify({ results, errors }, null, 2),
  );
  await browser.close();
}
