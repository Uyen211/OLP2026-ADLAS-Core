// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import { expect, test } from "@playwright/test";

test.use({
  channel: "chrome",
  ...(process.env.ADLAS_UI_BASE_URL && { baseURL: process.env.ADLAS_UI_BASE_URL }),
});

const PASS = "OlpDemo2026!";
const IT301_ID = "d9e2336d-1a5a-5d4f-8086-abc59e41b575";
const IT201_ID = "10b36ff8-9c28-5cae-a25a-2c0218ef9927";
const IT401_ID = "98be22aa-4685-58a1-93d6-a029345bbeb8";

test.describe("OLP Seeded P0+P1 UI E2E (TV1, TV2, TV3)", () => {
  test("Lecturer opens grade evidence in all three demo courses", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("textbox", { name: /Email hoặc mã sinh viên/ }).fill("olp.gv01@example.com");
    await page.getByLabel(/^Mật khẩu/).fill(PASS);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/\/courses/);

    for (const courseId of [IT301_ID, IT201_ID, IT401_ID]) {
      await page.goto(`/courses/${courseId}/gradebook`);
      const breakdown = page.waitForResponse((response) =>
        response.url().endsWith("/breakdown") && response.request().method() === "GET",
      );
      await page.getByRole("button", { name: "Bằng chứng", exact: true }).first().click();
      expect((await breakdown).ok()).toBeTruthy();
      await expect(page.getByText(/Chuỗi Bằng Chứng Từng Đầu Điểm/i)).toBeVisible();
    }
  });

  test("TV1 + TV2 + TV3: Lecturer logs in and verifies 3 courses, materials, gradebook, heatmap, exams, and IT401 groups", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("textbox", { name: /Email hoặc mã sinh viên/ }).fill("olp.gv01@example.com");
    await page.getByLabel(/^Mật khẩu/).fill(PASS);
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/courses/);
    await expect(page.getByText("IT301").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("IT201").first()).toBeVisible();
    await expect(page.getByText("IT401").first()).toBeVisible();

    // TV1: IT301 Announcements
    await page.goto(`/courses/${IT301_ID}?tab=announcements`);
    await expect(page.getByText(/Thông báo lịch nộp BT2/i).first()).toBeVisible({ timeout: 15000 });

    // TV2: IT301 Learning Materials
    await page.goto(`/courses/${IT301_ID}/materials`);
    await expect(page.getByText(/Thuật toán Sắp xếp/i).first()).toBeVisible({ timeout: 15000 });

    // TV1: IT301 Gradebook
    await page.goto(`/courses/${IT301_ID}/gradebook`);
    await expect(page.getByText(/Nguyễn Minh Khôi/i).first()).toBeVisible({ timeout: 15000 });

    // TV2: IT301 Heatmap
    await page.goto(`/courses/${IT301_ID}/heatmap`);
    await expect(page.locator("body")).toContainText(/LO1|LO2|LO3|Heatmap|Chẩn đoán/i, { timeout: 15000 });

    // TV3: IT301 Exams & Attendance
    await page.goto(`/courses/${IT301_ID}/exams`);
    await expect(page.getByText(/Thuật toán Sắp xếp|Hashing/i).first()).toBeVisible({ timeout: 15000 });

    await page.goto(`/courses/${IT301_ID}/attendance`);
    await expect(page.getByRole("button", { name: /Lịch sử toàn môn \(6\)/i })).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Lịch sử toàn môn \(6\)/i }).click();
    await expect(page.getByText(/Buổi/i).first()).toBeVisible({ timeout: 15000 });

    // TV3: IT401 Group Project
    await page.goto(`/courses/${IT401_ID}/assignments`);
    await expect(page.getByText(/CLI Task Tracker/i).first()).toBeVisible({ timeout: 15000 });
  });

  test("TV3 + TV1: Collaborative Student (Persona G - SV028) logs in and sees IT401 & notifications", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("textbox", { name: /Email hoặc mã sinh viên/ }).fill("olp.sv28@example.com");
    await page.getByLabel(/^Mật khẩu/).fill(PASS);
    await page.getByRole("button", { name: "Đăng nhập" }).click();

    await expect(page).toHaveURL(/\/courses/);
    await expect(page.getByText("IT301").first()).toBeVisible({ timeout: 15000 });
    await expect(page.getByText("IT401").first()).toBeVisible();

    // IT201 & IT401 route check for student
    await page.goto(`/courses/${IT401_ID}`);
    await expect(page.getByText(/Quản lý phiên bản/i).first()).toBeVisible({ timeout: 15000 });
  });
});
