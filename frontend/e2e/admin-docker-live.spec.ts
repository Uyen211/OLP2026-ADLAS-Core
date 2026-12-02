// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    ADLAS Team (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { expect, test } from "@playwright/test";

const email = process.env.ADLAS_P7_ADMIN_EMAIL;
const password = process.env.ADLAS_P7_ADMIN_PASSWORD;

test("Admin health, queue, access guard, and logout use live Docker APIs", async ({ page }) => {
  test.skip(!email || !password, "Set ADLAS_P7_ADMIN_EMAIL and ADLAS_P7_ADMIN_PASSWORD for live acceptance");

  const login = await page.request.post("/api/v1/auth/login", { data: { identifier: email, password } });
  expect(login.ok()).toBeTruthy();
  const tokens = await login.json();
  await page.goto("/login");
  await page.evaluate((auth) => localStorage.setItem("adlas-auth-storage", JSON.stringify({
    state: { accessToken: auth.access_token, refreshToken: auth.refresh_token, me: null }, version: 0,
  })), tokens);
  await page.goto("/admin");
  await expect(page.getByText(email!, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: /giám sát & nhật ký kiểm toán/i }).click();
  await expect(page.getByText("ADLAS API", { exact: true })).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: /hàng đợi sự kiện & tác vụ nền/i }).click();
  await expect(page.getByText("Outbox work theo trạng thái", { exact: false })).toBeVisible({ timeout: 15_000 });

  await page.getByRole("button", { name: /định danh & phân quyền/i }).click();
  await page.getByRole("button", { name: /active sessions & threat monitor/i }).click();
  await expect(page.getByText(email!, { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("ACTIVE", { exact: true }).first()).toBeVisible();

  await page.getByRole("button", { name: /cổng api gateway/i }).click();
  await expect(page.getByRole("heading", { name: /kong api gateway/i })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("ADLAS API (modular monolith)")).toBeVisible();
  await expect(page.getByText("342 req/s")).toHaveCount(0);

  await page.getByRole("button", { name: /cơ sở dữ liệu & lưu trữ/i }).click();
  await expect(page.getByRole("heading", { name: /database & storage administration/i })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("adlas-submissions", { exact: true })).toBeVisible();
  await expect(page.getByText("adlas-voice-feedback", { exact: true })).toBeVisible();
  const downloadButtons = page.getByRole("button", { name: "Download" });
  await expect(downloadButtons.first()).toBeEnabled();
  const backupDownload = page.waitForEvent("download");
  await downloadButtons.first().click();
  expect((await backupDownload).suggestedFilename()).toMatch(/\.dump$/);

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
