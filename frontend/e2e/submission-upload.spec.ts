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

test("student can select a report, upload it, and submit an artifact", async ({ page }) => {
  const courseId = "course-upload-test";
  const assignmentId = "assignment-upload-test";
  let uploaded = false;
  let submissionPayload: Record<string, unknown> | null = null;

  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;

    if (path.endsWith("/auth/me")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "student-upload-test",
          email: "student@example.test",
          full_name: "Sinh viên kiểm thử",
          system_role: "USER",
          mfa_enabled: false,
          course_roles: [{ course_id: courseId, role: "STUDENT" }],
          landing: "LEARNING",
        }),
      });
      return;
    }

    if (path.endsWith(`/assessments/assignments/${assignmentId}`) && request.method() === "GET") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: assignmentId,
          course_id: courseId,
          title: "Bài tập kiểm thử tải báo cáo",
          instructions: "Nộp một báo cáo PDF.",
          submission_type: "FILE_UPLOAD",
          allowed_extensions: ".pdf,.docx,.zip",
          max_file_size_mb: 25,
          due_date: "2030-12-20T00:00:00Z",
          until_date: "2030-12-22T00:00:00Z",
          late_penalty_percent: 5,
          is_viva_required: false,
          viva_question_count: 3,
          ai_policy_level: "YELLOW",
          my_role: "STUDENT",
          is_published: true,
          max_points: 10,
          is_group_assignment: false,
          max_attempts: 3,
          submissions: [],
        }),
      });
      return;
    }

    if (path.endsWith(`/assessments/assignments/${assignmentId}/integrity-pledge`)) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          assignment_id: assignmentId,
          pledge_version: "v1.0",
          ai_policy_level: "YELLOW",
          signed: true,
          terms: [],
        }),
      });
      return;
    }

    if (path.endsWith(`/assessments/assignments/${assignmentId}/rubric`)) {
      await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ detail: "No rubric" }) });
      return;
    }

    if (path.endsWith(`/courses/${courseId}/learning-objectives`)) {
      await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
      return;
    }

    if (path.endsWith("/assessments/upload") && request.method() === "POST") {
      uploaded = true;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          file_url: "/app/uploads/submissions/student-upload-test/report.pdf",
          file_name: "report.pdf",
          storage_key: "student-upload-test/report.pdf",
          byte_size: 128,
          sha256_checksum: "a".repeat(64),
        }),
      });
      return;
    }

    if (path.endsWith(`/assessments/assignments/${assignmentId}/submissions`) && request.method() === "POST") {
      submissionPayload = request.postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "submission-upload-test",
          assignment_id: assignmentId,
          user_id: "student-upload-test",
          version: 1,
          project_title: "Báo cáo kiểm thử tải tệp",
          ai_disclosure_data: {
            self_contribution_pct: 100,
            tools_used: [],
            usage_description: "Báo cáo do sinh viên tự thực hiện, không dùng AI.",
          },
          self_contribution_pct: 100,
          is_pledge_signed: true,
          submitted_at: "2026-11-29T12:00:00Z",
          is_late: false,
          late_penalty_applied: 0,
          status: "SUBMITTED",
          artifacts: [],
        }),
      });
      return;
    }

    await route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  await page.goto("/login");
  await page.evaluate(() => localStorage.setItem("adlas-auth-storage", JSON.stringify({
    state: { accessToken: "test-access", refreshToken: "test-refresh", me: null }, version: 0,
  })));
  await page.goto(`/courses/${courseId}/assignments/${assignmentId}`);

  await expect(page.getByRole("heading", { name: "Khu vực nộp bài tập" })).toBeVisible();
  await page.getByPlaceholder(/Nghiên cứu mô hình Active Learning/).fill("Báo cáo kiểm thử tải tệp");
  await page.getByPlaceholder(/Mô tả cụ thể bạn dùng AI/).fill("Báo cáo do sinh viên tự thực hiện, không dùng AI.");
  await page.locator("#assignment-file-input").setInputFiles({
    name: "report.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 sample report"),
  });
  await expect(page.getByText("report.pdf")).toBeVisible();
  await page.getByRole("button", { name: /Nộp bài tập/ }).click();

  await expect.poll(() => submissionPayload).not.toBeNull();
  expect(uploaded).toBe(true);
  expect(submissionPayload?.artifacts).toEqual([
    {
      artifact_type: "FILE",
      url: "/app/uploads/submissions/student-upload-test/report.pdf",
      file_name: "report.pdf",
    },
  ]);
});
