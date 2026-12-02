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

import AxeBuilder from "@axe-core/playwright";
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

test("gradebook workspace fits mobile, tablet, and desktop widths", async ({ page }) => {
  const courseId = "course-visual";
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = {};
    if (path.endsWith("/auth/me")) {
      body = {
        id: "teacher-1", email: "teacher@example.test", full_name: "Nguyễn Minh An",
        system_role: "USER", mfa_enabled: false, course_roles: [{ course_id: courseId, role: "INSTRUCTOR" }],
        landing: "TEACHING",
      };
    } else if (path.endsWith(`/gradebook/courses/${courseId}/publication-status`)) {
      body = {
        course_id: courseId, is_locked: false, locked_at: null, locked_by: null,
        unlock_expires_at: null, lock_version: 0, structure_version: 1,
        columns: [{ column_id: "column-1", title: "Bài giữa kỳ", is_muted: true, version: 1, graded_count: 1, total_students: 1 }],
      };
    } else if (path.endsWith(`/gradebook/courses/${courseId}`)) {
      body = {
        course_id: courseId, course_name: "Mạng máy tính", structure_version: 1,
        total_weight: 100, is_ready: true, calculated_at: null,
        categories: [
          { category_key: "assignments", display_order: 1, weight_percent: 40, is_active: true, version: 1 },
          { category_key: "attendance", display_order: 2, weight_percent: 10, is_active: true, version: 1 },
          { category_key: "final", display_order: 3, weight_percent: 30, is_active: true, version: 1 },
          { category_key: "midterm", display_order: 4, weight_percent: 20, is_active: true, version: 1 },
        ],
        groups: [{
          id: "group-1", group_name: "Quá trình", category_scope: "PROCESS", weight_percent: 100,
          distribution_mode: "EQUAL", drop_lowest_count: 0, is_hurdle: false, hurdle_min_score: null,
          is_active: true, version: 1, allocated_percent: 100, remaining_percent: 0,
          columns: [{ id: "column-1", group_id: "group-1", item_type: "MANUAL", item_id: null,
            title: "Bài giữa kỳ", max_points: 10, weight_within_group: null, multiplier: null,
            is_muted: true, is_active: true, version: 1 }],
        }],
        students: [{ user_id: "student-1", user_code: "SV001", full_name: "Trần Gia Hân", email: "student@example.test",
          cells: { "column-1": { grade_id: "grade-1", official_score: 8.5, proposed_ai_score: null, is_overridden: false, version: 1 } },
          category_scores: { assignments: null, attendance: null, final: null, midterm: null },
          process_score_10: 8.5, final_score_10: null, total_score_10: 8.5, gpa_4: 3.5,
          letter_grade: "B+", hurdle_status: "PASSED", is_provisional: false, missing_columns_count: 0 }],
      };
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("adlas-auth-storage", JSON.stringify({
    state: { accessToken: "test-access", refreshToken: "test-refresh", me: null }, version: 0,
  })));

  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    await page.goto(`/courses/${courseId}/gradebook`);
    await expect(page.getByRole("heading", { name: "Sổ điểm" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Công bố điểm" })).toBeVisible();
    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(horizontalOverflow, `Gradebook overflows at ${viewport.width}px`).toBe(false);
    if (viewport.width === 390) {
      const accessibility = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(accessibility.violations, JSON.stringify(accessibility.violations, null, 2)).toEqual([]);
    }
  }
});
