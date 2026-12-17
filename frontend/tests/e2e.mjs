import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const target = path.join(root, "artifacts", "e2e");
await fs.mkdir(target, { recursive: true });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  reducedMotion: "reduce",
  viewport: { width: 1440, height: 1000 },
  acceptDownloads: true,
});
const page = await context.newPage(),
  errors = [],
  results = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(15000);
const base = process.env.VAULT_E2E_URL || "http://127.0.0.1:5173";
async function test(name, fn) {
  const start = Date.now();
  try {
    await fn();
    results.push({ name, status: "Pass", duration_ms: Date.now() - start });
    console.log("PASS", name);
  } catch (e) {
    results.push({ name, status: "Fail", error: e.message });
    await page.screenshot({
      path: path.join(target, "failure.png"),
      fullPage: true,
    });
    throw e;
  }
}
async function login(name) {
  await page.goto(base + "/login");
  await page.getByRole("button", { name, exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập vào kho tệp" }).click();
  await page
    .getByRole("heading", { name: new RegExp("Chào mừng trở lại,") })
    .waitFor();
}
async function logout() {
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await page.getByRole("button", { name: "Đăng nhập vào kho tệp" }).waitFor();
}
async function unlock(name) {
  await page.getByRole("link", { name: "Quản lý khóa", exact: true }).click();
  await page
    .getByRole("button", { name: "Nhập khóa bí mật", exact: true })
    .click();
  await page
    .getByLabel("Tệp khóa bí mật PKCS#8 đã mã hóa (.pem)")
    .setInputFiles(
      path.join(root, "client-data", name, "private.encrypted.pem"),
    );
  await page
    .getByLabel("Mật khẩu bảo vệ khóa bí mật", { exact: true })
    .fill("ClientKey!2026Demo");
  await page
    .getByRole("button", { name: "Mở khóa trên thiết bị này", exact: true })
    .click();
  await page
    .getByRole("heading", {
      name: "Sẵn sàng giải mã trên thiết bị này",
      exact: true,
    })
    .waitFor();
}
async function fileDetails(filename) {
  await page
    .getByRole("textbox", { name: "Tìm kiếm tệp", exact: true })
    .fill(filename);
  await page
    .getByRole("button", { name: "Chi tiết tệp " + filename, exact: true })
    .click();
  await page.getByRole("dialog").waitFor();
}
let fid, uploadedPackage;
const filename = "UI_Roundtrip_" + Date.now() + ".txt",
  plain = Buffer.from(
    "SecureVault browser E2E — synthetic data only.\nExact file recovery must match SHA-256.\n",
  ),
  expected = createHash("sha256").update(plain).digest("hex");
try {
  await test("Landing page and responsive hero", async () => {
    await page.goto(base);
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
    await page.setViewportSize({ width: 1440, height: 1000 });
  });
  await test("Alice login and actual dashboard data", async () => {
    await login("Alice");
    const count = await page.evaluate(
      async () =>
        (await (await fetch("/api/dashboard/overview")).json()).total_files,
    );
    await page
      .getByText(count + " tệp trong kho của bạn", { exact: true })
      .waitFor();
    await page.locator(".recharts-pie-sector").first().waitFor();
    await page.screenshot({
      path: path.join(target, "dashboard-desktop.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Đổi giao diện sáng hoặc tối" })
      .click();
    assert.equal(
      await page.locator("html").getAttribute("data-theme"),
      "light",
    );
    await page.screenshot({
      path: path.join(target, "dashboard-light.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: "Đổi giao diện sáng hoặc tối" })
      .click();
  });
  await test("Client key unlock interoperates with Python encrypted PKCS8", async () => {
    await unlock("alice");
    await page.getByText("Khớp với khóa đang mở", { exact: true }).waitFor();
  });
  await test("Backend resolves recipient username before browser encryption", async () => {
    await page
      .getByRole("link", { name: "Mã hóa và tải lên", exact: true })
      .first()
      .click();
    await page
      .getByLabel("Chọn tệp để mã hóa")
      .setInputFiles({ name: filename, mimeType: "text/plain", buffer: plain });
    const recipientInput = page.getByLabel("Username người nhận", {
      exact: true,
    });
    assert.equal(await page.getByLabel("Chọn ảnh QR").count(), 0);
    await recipientInput.fill("missing_user");
    await page
      .getByRole("alert")
      .filter({
        hasText:
          "Không tìm thấy người nhận đang hoạt động hoặc chưa đăng ký khóa công khai.",
      })
      .waitFor();
    assert.equal(
      await page
        .getByRole("button", { name: "Mã hóa và tải lên", exact: true })
        .isDisabled(),
      true,
    );
    await recipientInput.fill("bob");
    await page
      .getByRole("status")
      .filter({
        hasText: "Tìm thấy Bob Tran (@bob) có khóa công khai đang hoạt động.",
      })
      .waitFor();
    await page
      .getByRole("button", { name: "Mã hóa và tải lên", exact: true })
      .click();
    await page
      .getByRole("heading", {
        name: "Đã mã hóa và lưu trữ thành công.",
        exact: true,
      })
      .waitFor();
    fid = (await page.locator(".success-panel .mono").textContent())
      .split("Mã định danh tệp: ")[1]
      .trim();
    assert.match(fid, /^[0-9a-f-]{36}$/);
    await page.screenshot({
      path: path.join(target, "upload-success.png"),
      fullPage: true,
    });
    uploadedPackage = await page.evaluate(
      async (fid) =>
        await (await fetch("/api/files/" + fid + "/download")).json(),
      fid,
    );
    await fs.writeFile(
      path.join(target, "browser-created.svault"),
      JSON.stringify(uploadedPackage),
    );
    assert.deepEqual(Object.keys(uploadedPackage.wrapped_keys[0]).sort(), [
      "wrapped_key",
    ]);
    assert.equal("created_at" in uploadedPackage, false);
    assert.equal("encrypted_size" in uploadedPackage, false);
    assert.equal(JSON.stringify(uploadedPackage).includes(expected), false);
  });
  await test("Bob imports key and decrypts browser-created file with exact SHA-256", async () => {
    await logout();
    await login("Bob");
    await unlock("bob");
    await page
      .getByRole("link", { name: "Được chia sẻ với tôi", exact: true })
      .click();
    await fileDetails(filename);
    await page.getByRole("button", { name: "Giải mã", exact: true }).click();
    await page
      .getByLabel("SHA-256 gốc từ kênh tin cậy (không bắt buộc)")
      .fill(expected);
    const dl = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "Tải xuống và giải mã tại máy",
        exact: true,
      })
      .click();
    const downloaded = await dl;
    const filePath = await downloaded.path();
    assert.deepEqual(await fs.readFile(filePath), plain);
    await page
      .getByRole("heading", {
        name: "Đã xác minh toàn vẹn và khôi phục tệp.",
        exact: true,
      })
      .waitFor();
    await page.screenshot({
      path: path.join(target, "decryption-success.png"),
      fullPage: true,
    });
  });
  await test("Python-created seeded package decrypts with Web Crypto", async () => {
    await page
      .getByRole("button", { name: "Đóng hộp thoại", exact: true })
      .click();
    await fileDetails("Confidential_Report.txt");
    await page.getByRole("button", { name: "Giải mã", exact: true }).click();
    const dl = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "Tải xuống và giải mã tại máy",
        exact: true,
      })
      .click();
    const f = await dl;
    assert.deepEqual(
      await fs.readFile(await f.path()),
      await fs.readFile(
        path.join(root, "client-data", "originals", "Confidential_Report.txt"),
      ),
    );
    await page
      .getByRole("button", { name: "Đóng hộp thoại", exact: true })
      .click();
  });
  await test("Recipient rewraps AES session key and shares with Mallory", async () => {
    await fileDetails(filename);
    await page.getByRole("button", { name: "Chia sẻ", exact: true }).click();
    await page
      .getByLabel("Username người nhận mới", { exact: true })
      .fill("mallory");
    await page
      .getByRole("status")
      .filter({
        hasText:
          "Tìm thấy Mallory Le (@mallory) có khóa công khai đang hoạt động.",
      })
      .waitFor();
    await page
      .getByRole("button", { name: "Bọc lại khóa và chia sẻ", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Đã bọc lại khóa phiên tại client và chia sẻ tệp." })
      .waitFor();
    await page
      .getByRole("button", { name: "Đóng hộp thoại", exact: true })
      .click();
  });
  await test("All four browser Security Lab experiments produce actual Pass evidence", async () => {
    await page
      .getByRole("link", { name: "Phòng thử nghiệm bảo mật", exact: true })
      .click();
    for (const name of [
      "Đọc trộm dữ liệu lưu trữ",
      "Sửa đổi bản mã hoặc thẻ xác thực",
      "Truy cập tệp khi không có quyền",
      "Sử dụng sai khóa bí mật RSA",
    ]) {
      await page
        .locator(".scenario-card")
        .filter({ has: page.getByRole("heading", { name, exact: true }) })
        .click();
      await page
        .getByRole("button", { name: "Chạy thử nghiệm", exact: true })
        .click();
      await page.locator(".evidence-status.pass").waitFor({ timeout: 30000 });
      assert.match(
        await page.locator(".evidence-result pre").textContent(),
        /source/,
      );
    }
    await page.screenshot({
      path: path.join(target, "security-lab.png"),
      fullPage: true,
    });
  });
  await test("Mallory decrypts a valid rewrapped grant", async () => {
    await logout();
    await login("Mallory");
    await unlock("mallory");
    await page
      .getByRole("link", { name: "Được chia sẻ với tôi", exact: true })
      .click();
    await fileDetails(filename);
    await page.getByRole("button", { name: "Giải mã", exact: true }).click();
    const dl = page.waitForEvent("download");
    await page
      .getByRole("button", {
        name: "Tải xuống và giải mã tại máy",
        exact: true,
      })
      .click();
    const f = await dl;
    assert.deepEqual(await fs.readFile(await f.path()), plain);
    await page
      .getByRole("button", { name: "Đóng hộp thoại", exact: true })
      .click();
  });
  await test("Alice revokes Mallory, who then receives HTTP 403", async () => {
    await logout();
    await login("Alice");
    await page.getByRole("link", { name: "Tệp của tôi", exact: true }).click();
    await fileDetails(filename);
    await page
      .locator(".recipient-list>div")
      .filter({ hasText: "Mallory Le" })
      .getByRole("button", { name: "Thu hồi quyền tải tiếp" })
      .click();
    await page
      .getByRole("button", { name: "Đóng hộp thoại", exact: true })
      .click();
    await logout();
    await login("Mallory");
    const response = await page.evaluate(async (fid) => {
      const r = await fetch("/api/files/" + fid + "/download");
      return { status: r.status, data: await r.json() };
    }, fid);
    assert.equal(response.status, 403);
    assert.equal("ciphertext" in response.data, false);
  });
  await test("Wrong key, modified ciphertext, tag and AAD never release plaintext", async () => {
    const output = await page.evaluate(async (p) => {
      const m = await import("/src/crypto/vault.ts");
      const key = await m.generateKey("InteropClient!2026Strong");
      const pub = {
        id: 1,
        user_id: 1,
        public_key_pem: key.local.publicPEM,
        fingerprint_sha256: key.local.fingerprint,
      };
      const valid = await m.encryptFile(
        new File(["sensitive fixture"], "a.txt", { type: "text/plain" }),
        [pub],
        () => {},
      );
      const wrong = await m.generateKey("WrongClient!2026Strong");
      let rejections = 0;
      for (const [pkg, k] of [
        [valid, wrong.local],
        [
          {
            ...valid,
            ciphertext: m.b64(
              new Uint8Array(
                m.unb64(valid.ciphertext).map((v, i) => (i === 0 ? v ^ 1 : v)),
              ),
            ),
          },
          key.local,
        ],
        [
          { ...valid, authentication_tag: m.b64(new Uint8Array(16)) },
          key.local,
        ],
        [{ ...valid, aad: "{}" }, key.local],
      ]) {
        try {
          await m.decryptPackage(pkg, k);
        } catch {
          rejections++;
        }
      }
      return {
        rejections,
        encryptedPEM: key.encryptedPEM,
        publicPEM: key.local.publicPEM,
      };
    }, null);
    assert.equal(output.rejections, 4);
    await fs.writeFile(
      path.join(target, "browser-private.encrypted.pem"),
      output.encryptedPEM,
    );
    await fs.writeFile(
      path.join(target, "browser-public.pem"),
      output.publicPEM,
    );
  });
  await test("Responsive workspace and functional navigation at 390px", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const [url, heading] of [
      ["overview", /Chào mừng trở lại,/],
      ["upload", "Mã hóa và tải lên"],
      ["files", "Tệp của tôi"],
      ["received", "Được chia sẻ với tôi"],
      ["keys", "Bạn giữ khóa. Bạn kiểm soát."],
      ["lab", "Kiểm chứng khả năng bảo vệ."],
      ["audit", "Nhật ký kiểm toán"],
      ["analytics", "Phân tích hiệu năng"],
      ["architecture", "Kiến trúc hệ thống"],
      ["settings", "Cài đặt tài khoản"],
    ]) {
      await page.goto(base + "/app/" + url);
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
        "Overflow at " + url,
      );
    }
    await page.goto(base + "/app/overview");
    await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
    await page.screenshot({
      path: path.join(target, "dashboard-mobile.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
  });
  await test("Fresh account has real empty states, loading and API error states", async () => {
    await logout();
    const suffix = Date.now().toString();
    await page.goto(base + "/register");
    await page
      .getByLabel("Họ và tên", { exact: true })
      .fill("E2E Synthetic User");
    await page
      .getByLabel("Tên đăng nhập", { exact: true })
      .fill("e2e" + suffix);
    await page
      .getByLabel("Địa chỉ email", { exact: true })
      .fill("e2e" + suffix + "@securevault.test");
    await page
      .getByLabel("Mật khẩu", { exact: true })
      .fill("E2eSynthetic!2026");
    await page
      .getByRole("button", { name: "Tạo tài khoản", exact: true })
      .click();
    await page.getByRole("heading", { name: /Chào mừng trở lại,/ }).waitFor();
    await page.getByRole("link", { name: "Tệp của tôi", exact: true }).click();
    await page
      .getByRole("heading", { name: "Kho tệp đã sẵn sàng", exact: true })
      .waitFor();
    await page.route("**/api/files?scope=mine", async (route) => {
      await new Promise((r) => setTimeout(r, 800));
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Controlled E2E API outage" }),
      });
    });
    await page.reload();
    await page
      .getByRole("status")
      .filter({ hasText: "Đang tải dữ liệu" })
      .waitFor();
    await page
      .getByRole("heading", { name: "Không tải được dữ liệu", exact: true })
      .waitFor({ timeout: 15000 });
    await page.unroute("**/api/files?scope=mine");
    await page.getByRole("button", { name: "Thử lại", exact: true }).click();
    await page
      .getByRole("heading", { name: "Kho tệp đã sẵn sàng", exact: true })
      .waitFor();
  });
  await test("Owner deletes test ciphertext and all console page errors are absent", async () => {
    await logout();
    await login("Alice");
    await page.getByRole("link", { name: "Tệp của tôi", exact: true }).click();
    await fileDetails(filename);
    await page.getByRole("button", { name: "Xóa tệp", exact: true }).click();
    await page
      .getByRole("button", {
        name: "Xác nhận xóa bản trên máy chủ",
        exact: true,
      })
      .click();
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
  });
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await fs.writeFile(
    path.join(target, "results.json"),
    JSON.stringify({ results, page_errors: errors }, null, 2),
  );
  await browser.close();
}
