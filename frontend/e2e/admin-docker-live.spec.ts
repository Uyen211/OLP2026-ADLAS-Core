import { expect, test } from "@playwright/test";

const email = process.env.ADLAS_P7_ADMIN_EMAIL;
const password = process.env.ADLAS_P7_ADMIN_PASSWORD;

test("Admin health, queue, access guard, and logout use live Docker APIs", async ({ page }) => {
  test.skip(!email || !password, "Set ADLAS_P7_ADMIN_EMAIL and ADLAS_P7_ADMIN_PASSWORD for live acceptance");

  await page.goto("/login");
  await page.getByPlaceholder(/vd: gv001/i).fill(email!);
  await page.getByPlaceholder("Nhập mật khẩu của bạn").fill(password!);
  await page.getByRole("button", { name: /đăng nhập/i }).click();
  await expect(page).toHaveURL(/\/(?:courses|admin)(?:\/|$)/, { timeout: 20_000 });
  await page.goto("/admin");
  await expect(page.getByText(email!, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /giám sát & nhật ký kiểm toán/i }).click();
  await expect(page.getByText("ADLAS API", { exact: true })).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: /hàng đợi sự kiện & tác vụ nền/i }).click();
  await expect(page.getByText("Outbox work theo trạng thái", { exact: false })).toBeVisible({ timeout: 15_000 });

  const storedAuth = await page.evaluate(() => localStorage.getItem("adlas-auth-storage"));
  const accessToken = storedAuth ? JSON.parse(storedAuth).state?.accessToken : null;
  expect(accessToken).toBeTruthy();

  await page.getByRole("button", { name: /đăng xuất quản trị/i }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Đăng nhập ADLAS")).toBeVisible();
  const clearedAuth = await page.evaluate(() => localStorage.getItem("adlas-auth-storage"));
  expect(clearedAuth ? JSON.parse(clearedAuth).state?.accessToken : null).toBeNull();
  const reuse = await page.request.get("/api/v1/auth/me", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(reuse.status()).toBe(401);
});
