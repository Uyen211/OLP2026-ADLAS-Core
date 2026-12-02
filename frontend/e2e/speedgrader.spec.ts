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

test("SpeedGrader shows a GitHub link and keeps its two panes independently collapsible", async ({ page }) => {
  const courseId = "course-speedgrader-e2e";
  const assignmentId = "assignment-speedgrader-e2e";
  const submissionId = "submission-speedgrader-e2e";

  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    let body: unknown = [];
    if (path.endsWith("/auth/me")) {
      body = {
        id: "teacher-speedgrader", email: "teacher@example.test", full_name: "Nguyễn Minh An",
        system_role: "USER", mfa_enabled: false,
        course_roles: [{ course_id: courseId, role: "INSTRUCTOR" }], landing: "TEACHING",
      };
    } else if (path.endsWith(`/assessments/assignments/${assignmentId}/submissions`)) {
      body = [{
        id: submissionId, assignment_id: assignmentId, user_id: "student-speedgrader",
        student_name: "Sinh viên kiểm thử", student_email: "student@example.test", version: 1,
        project_title: "Bài tập kiểm thử", self_contribution_pct: 100,
        submitted_at: "2026-11-29T10:00:00Z", is_late: false, late_penalty_applied: 0,
        status: "SUBMITTED", has_ai_digest: false, violation_count: 0, teacher_score: null,
      }];
    } else if (path.endsWith(`/assessments/assignments/${assignmentId}/rubric`)) {
      body = { exists: false, criteria: [], version: 1 };
    } else if (path.endsWith(`/gradebook/courses/${courseId}/publication-status`)) {
      body = { course_id: courseId, is_locked: false, columns: [] };
    } else if (path.endsWith(`/assessments/submissions/${submissionId}/review`)) {
      body = {
        submission_id: submissionId, assignment_id: assignmentId, assignment_title: "Bài tập kiểm thử",
        course_id: courseId, student_id: "student-speedgrader", student_name: "Sinh viên kiểm thử",
        student_email: "student@example.test", version: 1, project_title: "Bài tập kiểm thử",
        max_points: 10, ai_disclosure_data: { tools_used: [], usage_description: "Tự thực hiện" },
        self_contribution_pct: 100, is_pledge_signed: true, submitted_at: "2026-11-29T10:00:00Z",
        is_late: false, late_penalty_applied: 0, status: "SUBMITTED", total_questions: 0,
        questions: [], answers: {}, violation_logs: [], teacher_score: null, teacher_feedback: null,
        git_repo_url: "https://github.com/example/student-project",
      };
    } else if (path.endsWith(`/assessments/submissions/${submissionId}/artifacts`)) {
      body = [{
        id: "github-link", artifact_type: "LINK", original_name: "GitHub repository",
        source_url: "https://github.com/example/student-project", github_commit_sha: "abcdef0123456789",
        scan_status: "NOT_APPLICABLE", paths: [], can_preview: false,
      }];
    } else if (path.endsWith(`/gradebook/submissions/${submissionId}/ai-rubric-proposal`)) {
      body = null;
    }
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });

  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("adlas-auth-storage", JSON.stringify({
    state: { accessToken: "test-access", refreshToken: "test-refresh", me: null }, version: 0,
  })));
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/courses/${courseId}/assignments/${assignmentId}/speedgrader`);

  await expect(page.getByRole("heading", { name: "SpeedGrader" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Mở liên kết/ })).toHaveAttribute("href", "https://github.com/example/student-project");
  await expect(page.getByText("src/main.py")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Thu gọn cột bài nộp" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thu gọn cột Viva và chấm điểm" })).toBeVisible();

  await page.getByRole("button", { name: "Thu gọn cột bài nộp" }).click();
  await expect(page.getByRole("button", { name: "Mở rộng cột bài nộp" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thu gọn cột Viva và chấm điểm" })).toBeVisible();
  await page.getByRole("button", { name: "Thu gọn cột Viva và chấm điểm" }).click();
  await expect(page.getByRole("button", { name: "Mở rộng cột Viva và chấm điểm" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Mở rộng cột bài nộp" })).toBeVisible();
});
