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

test("teacher sees a real group submission task from the Docker API", async ({ page }) => {
  const assignmentId = process.env.ADLAS_P5_ASSIGNMENT_ID;
  test.skip(!assignmentId, "Set ADLAS_P5_ASSIGNMENT_ID to the P5 API-created group assignment.");

  await page.goto("/login");
  await page.locator("#login-identifier").fill(process.env.ADLAS_TEACHER_EMAIL || "teacher1@adlas.edu.vn");
  await page.locator("#login-password").fill(process.env.ADLAS_TEACHER_PASSWORD || "TeacherPass123!");
  await page.getByRole("button", { name: "Đăng nhập" }).click();

  await expect(page).toHaveURL(/\/courses\?filter=teaching/);
  await expect(page.getByRole("heading", { name: "Việc cần làm" })).toBeVisible();
  const submissionTask = page.getByRole("link", { name: /P5 Notification group test/ });
  await expect(submissionTask).toBeVisible();
  await expect(submissionTask).toHaveAttribute("href", new RegExp(`/assignments/${assignmentId}/speedgrader$`));

  await page.getByRole("button", { name: /Thông báo/ }).click();
  const submissionNotice = page.locator(`a[href*="/assignments/${assignmentId}/speedgrader"]`).filter({ hasText: "Có bài nộp mới" });
  await expect(submissionNotice).toBeVisible();
  await submissionNotice.click();
  await expect(page).toHaveURL(new RegExp(`/assignments/${assignmentId}/speedgrader$`));
});

test("student sees the published assignment and group-submission notification", async ({ page }) => {
  await page.goto("/login");
  await page.locator("#login-identifier").fill(process.env.ADLAS_STUDENT_EMAIL || "student2@adlas.edu.vn");
  await page.locator("#login-password").fill(process.env.ADLAS_STUDENT_PASSWORD || "StudentPass123!");
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await expect(page).toHaveURL(/\/courses\?filter=learning/);

  await page.getByRole("button", { name: /Thông báo/ }).click();
  await expect(page.getByRole("dialog", { name: "Thông báo" }).getByText("Bài tập mới").first()).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Thông báo" }).getByText("Bài nộp nhóm mới").first()).toBeVisible();
});
