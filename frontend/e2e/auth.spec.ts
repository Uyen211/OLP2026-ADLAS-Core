import { expect, test } from "@playwright/test";

test("login page renders the Vietnamese auth flow", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByText("Đăng nhập ADLAS")).toBeVisible();
  await expect(page.getByRole("button", { name: /đăng nhập/i })).toBeVisible();
});

test("student grade routes require an authenticated session", async ({ page }) => {
  await page.goto("/courses/course-test/my-grades");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Đăng nhập ADLAS")).toBeVisible();
});

for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
  test(`login layout fits ${viewport.width}px viewport`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/login");
    await expect(page.getByText("Đăng nhập ADLAS")).toBeVisible();
    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(horizontalOverflow).toBe(false);
  });
}
