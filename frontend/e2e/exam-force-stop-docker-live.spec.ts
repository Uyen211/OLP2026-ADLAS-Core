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

test("instructor force-stops one live attempt and sees its stored timeline", async ({ page }) => {
  const courseId = process.env.ADLAS_P6_COURSE_ID;
  const quizTitle = process.env.ADLAS_P6_QUIZ_TITLE;
  test.skip(!courseId || !quizTitle, "Set P6 API-created course and quiz identifiers.");

  await page.goto("/login");
  await page.locator("#login-identifier").fill(process.env.ADLAS_TEACHER_EMAIL || "teacher1@adlas.edu.vn");
  await page.locator("#login-password").fill(process.env.ADLAS_TEACHER_PASSWORD || "TeacherPass123!");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/courses\?filter=teaching/);
  await page.goto(`/courses/${courseId}/exams`);

  await expect(page.getByText(quizTitle, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Giám sát & Phán quyết" }).first().click();
  await expect(page.getByText("Pham Thi Mai", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Dừng phiên thi" }).click();
  await page.getByLabel(/Lý do dừng/).fill("Kiểm thử Docker: giảng viên dừng phiên đang chạy.");
  await page.getByRole("button", { name: "Dừng phiên và chấm lần lưu cuối" }).click();

  await expect(page.getByText(/Nhật ký phiên:/)).toContainText("FORCE_STOPPED");
});
