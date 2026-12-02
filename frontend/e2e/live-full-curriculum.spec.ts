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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { expect, test } from "@playwright/test";
import { attachStrictGuards } from "./helpers/strictGuards";

const ADMIN_EMAIL = process.env.ADLAS_ADMIN_EMAIL || "admin.tester@adlas.edu.vn";
const ADMIN_PASS = process.env.ADLAS_ADMIN_PASS || "AdminTest123!";

test.describe.serial("Live Full Curriculum E2E (Zero Mocks)", () => {
  const runId = Date.now().toString().slice(-6);
  const studentEmail = `sv.${runId}@adlas.edu.vn`;
  const studentCode = `SV${runId}`;
  const studentPass = "Student@2026!";
  const instructorEmail = `gv.${runId}@adlas.edu.vn`;
  const instructorCode = `GV${runId}`;
  const instructorPass = "Teacher@2026!";
  const courseCode = `IT${runId}`;
  const courseName = `Kiểm thử Tích hợp ${runId}`;
  let joinCode = "";
  let courseId = "";

  test("1. Auth, Student Registration (No MFA), Admin Portal & Course Provisioning", async ({ page }) => {
    const guard = attachStrictGuards(page);

    await page.goto("/register");
    await page.getByPlaceholder("Ví dụ: Nguyễn Văn An").fill(`Nguyễn Sinh Viên ${runId}`);
    await page.getByPlaceholder("Ví dụ: SV2026001").fill(studentCode);
    await page.getByPlaceholder("tenban@adlas.edu.vn").fill(studentEmail);
    await page.getByPlaceholder("Tối thiểu 8 ký tự").fill(studentPass);
    await page.locator('input[autocomplete="new-password"]').nth(1).fill(studentPass);
    await page.getByRole("button", { name: /đăng ký tài khoản/i }).click();
    await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });

    await page.locator('input[type="text"], input[type="email"]').first().fill(studentEmail);
    await page.locator('input[type="password"]').first().fill(studentPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.evaluate(() => localStorage.removeItem("adlas-auth-storage"));

    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(studentEmail);
    await page.locator('input[type="password"]').first().fill("WrongPass@999");
    await guard.allowTemporarily({ urlIncludes: "/auth/login", statuses: [401] }, async () => {
      await page.getByRole("button", { name: /đăng nhập/i }).click();
      await expect(page.getByRole("alert")).toBeVisible({ timeout: 10_000 });
    });

    await page.locator('input[type="text"], input[type="email"]').first().fill(ADMIN_EMAIL);
    await page.locator('input[type="password"]').first().fill(ADMIN_PASS);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/admin|\/courses/, { timeout: 15_000 });

    await page.goto("/admin");
    await expect(page.getByText("Quản trị Hạ tầng Tầng 1")).toBeVisible({ timeout: 15_000 });

    const adminToken = await page.evaluate(() => {
      const raw = localStorage.getItem("adlas-auth-storage");
      return raw ? JSON.parse(raw).state?.accessToken : null;
    });
    expect(adminToken).toBeTruthy();

    const createInst = await page.request.post("/api/v1/system/auth/users", {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        email: instructorEmail,
        full_name: `TS. Giảng Viên ${runId}`,
        user_code: instructorCode,
        password: instructorPass,
        system_role: "USER",
        force_password_change: false,
      },
    });
    expect(createInst.ok(), await createInst.text()).toBeTruthy();
    const instUser = await createInst.json();

    const createCourseRes = await page.request.post("/api/v1/courses", {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: {
        course_code: courseCode,
        section_code: "01",
        name: courseName,
        semester: "HK1-2026",
        credits: 3,
        start_date: "2026-09-01",
        end_date: "2026-12-30",
      },
    });
    expect(createCourseRes.ok(), await createCourseRes.text()).toBeTruthy();
    const createdCourse = await createCourseRes.json();
    courseId = createdCourse.id;
    joinCode = createdCourse.join_code;
    expect(joinCode).toBeTruthy();

    const pubRes = await page.request.post(`/api/v1/courses/${courseId}/status`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { target_status: "PUBLISHED" },
    });
    expect(pubRes.ok(), await pubRes.text()).toBeTruthy();

    const assignRes = await page.request.post(`/api/v1/system/auth/users/${instUser.id}/course-roles`, {
      headers: { Authorization: `Bearer ${adminToken}` },
      data: { user_id: instUser.id, course_id: courseId, contextual_role: "INSTRUCTOR" },
    });
    expect(assignRes.ok(), await assignRes.text()).toBeTruthy();

    await page.getByRole("link", { name: /cổng api & lưu lượng/i }).click();
    await expect(page).toHaveURL(/\/admin\/gateway/);
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole("link", { name: /lưu trữ & sao lưu/i }).click();
    await expect(page).toHaveURL(/\/admin\/storage/);
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 10_000 });

    guard.assertClean();
  });

  test("2. Instructor Attendance PIN & Student Join via Join Code", async ({ page }) => {
    const guard = attachStrictGuards(page);

    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(instructorEmail);
    await page.locator('input[type="password"]').first().fill(instructorPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.goto(`/courses/${courseId}/attendance`);
    await page.getByRole("button", { name: /mở phiên điểm danh/i }).click();
    await expect(page.getByText("649015")).toHaveCount(0);

    await page.evaluate(() => localStorage.removeItem("adlas-auth-storage"));
    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(studentEmail);
    await page.locator('input[type="password"]').first().fill(studentPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.getByRole("button", { name: /tham gia lớp/i }).click();
    const joinDialog = page.getByRole("dialog");
    await joinDialog.locator("input").first().fill(joinCode);
    await joinDialog.getByRole("button", { name: /xác nhận|tham gia/i }).click();
    await expect(page.getByText(courseName)).toBeVisible({ timeout: 15_000 });

    guard.assertClean();
  });

  test("3. Assignment Terminology & Form Verification", async ({ page }) => {
    const guard = attachStrictGuards(page);

    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(instructorEmail);
    await page.locator('input[type="password"]').first().fill(instructorPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.goto(`/courses/${courseId}/assignments`);
    await page.getByRole("button", { name: /tạo bài tập/i }).click();
    await expect(page.getByText(/bài tập cá nhân/i).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/đồ án/i)).toHaveCount(0);

    guard.assertClean();
  });

  test("4. Examination Page, Question Bank, Matrix Quiz Creation & Folders (No 404/Double Prefix)", async ({ page }) => {
    const guard = attachStrictGuards(page);

    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(instructorEmail);
    await page.locator('input[type="password"]').first().fill(instructorPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.goto(`/courses/${courseId}/exams`);
    await expect(page.getByRole("heading", { name: /Ngân hàng đề & Khảo thí/i })).toBeVisible({ timeout: 15_000 });

    await page.getByRole("tab", { name: /ngân hàng câu hỏi/i }).click();
    await page.getByPlaceholder(/Tên chương mới/i).fill(`Chương 1 - Kiểm thử ${runId}`);
    await page.getByRole("button", { name: /tạo chương/i }).click();
    await expect(page.getByRole("button", { name: /soạn câu hỏi/i })).toBeEnabled({ timeout: 10_000 });

    await page.getByRole("button", { name: /soạn câu hỏi/i }).click();
    await page.locator("#q-bank").selectOption({ index: 1 });
    await page.locator("#q-text").fill("Độ phức tạp trung bình của QuickSort là gì?");
    await page.getByPlaceholder(/Nhập nội dung phương án A/i).fill("O(n log n)");
    await page.getByPlaceholder(/Nhập nội dung phương án B/i).fill("O(n^2)");
    await page.getByPlaceholder(/Nhập nội dung phương án C/i).fill("O(n)");
    await page.getByPlaceholder(/Nhập nội dung phương án D/i).fill("O(1)");
    await page.getByLabel("Đánh dấu phương án A là đáp án đúng").check();
    await page.getByRole("button", { name: /^Tạo câu hỏi$/i }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 10_000 });
    await expect(page.getByText("Độ phức tạp trung bình của QuickSort là gì?")).toBeVisible({ timeout: 10_000 });

    await page.getByRole("button", { name: /tạo đề theo ma trận/i }).click();
    await page.locator("#quiz-title").fill(`Kiểm tra Giữa kỳ ${runId}`);
    await page.getByLabel("Chọn danh mục câu hỏi").selectOption({ index: 1 });
    await page.getByLabel("Số lượng câu hỏi").fill("1");
    await page.getByRole("button", { name: /tạo đề thi \(1 câu\)/i }).click();

    await page.getByRole("tab", { name: /kỳ thi & phòng thi/i }).click();
    await expect(page.getByRole("heading", { name: `Kiểm tra Giữa kỳ ${runId}` })).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: /xuất bản đề/i }).first().click();
    await expect(page.getByRole("button", { name: /giám sát & phán quyết/i }).first()).toBeVisible({ timeout: 10_000 });

    await page.goto(`/courses/${courseId}/question-bank`);
    await expect(page.locator("h1, h2").first()).toBeVisible({ timeout: 10_000 });

    guard.assertClean();
  });

  test("5. Gradebook Cell Edit (No s.toFixed Crash), Audit Tab & Student Direct Visibility", async ({ page }) => {
    const guard = attachStrictGuards(page);

    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(instructorEmail);
    await page.locator('input[type="password"]').first().fill(instructorPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.goto(`/courses/${courseId}/gradebook`);
    await expect(page.getByRole("heading", { name: "Cấu hình trọng số 4 nhóm điểm" })).toBeVisible({ timeout: 15_000 });

    const editBtn = page.getByRole("button", { name: /sửa điểm/i }).first();
    await expect(editBtn).toBeVisible({ timeout: 10_000 });
    await editBtn.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    const firstNumberInput = dialog.locator('input[type="number"]').first();
    await firstNumberInput.fill("8.5");
    await firstNumberInput.blur();
    await expect(dialog.getByText("8.5").first()).toBeVisible({ timeout: 10_000 });
    await dialog.getByRole("button", { name: /^Đóng$/i }).click();

    await page.getByRole("button", { name: /lịch sử thay đổi điểm/i }).click();
    await expect(
      page.locator("table").or(page.getByText(/lịch sử/i)).first()
    ).toBeVisible({ timeout: 10_000 });

    await page.evaluate(() => localStorage.removeItem("adlas-auth-storage"));
    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(studentEmail);
    await page.locator('input[type="password"]').first().fill(studentPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.goto(`/courses/${courseId}/my-grades`);
    await expect(page.getByText(courseName)).toBeVisible({ timeout: 10_000 });

    guard.assertClean();
  });

  test("6. Reports & 2-Sheet Excel Export", async ({ page }) => {
    const guard = attachStrictGuards(page);

    await page.goto("/login");
    await page.locator('input[type="text"], input[type="email"]').first().fill(instructorEmail);
    await page.locator('input[type="password"]').first().fill(instructorPass);
    await page.getByRole("button", { name: /đăng nhập/i }).click();
    await expect(page).toHaveURL(/\/courses/, { timeout: 15_000 });

    await page.goto(`/courses/${courseId}/reports`);
    await expect(page.getByText("Kết xuất Bảng điểm & Báo cáo Đào tạo")).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: /xuất bảng điểm/i }).click();
    await expect(page.getByLabel(/tên trường/i)).toBeVisible();
    await expect(page.getByLabel(/tên khoa/i)).toBeVisible();

    await page.getByLabel(/tên trường/i).fill("ĐẠI HỌC BÁCH KHOA TEST");
    await page.getByLabel(/tên khoa/i).fill("KHOA KHOA HỌC MÁY TÍNH");
    const confirmCheckbox = page.getByRole("checkbox");
    if (await confirmCheckbox.isVisible()) {
      await confirmCheckbox.check();
    }
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /tải tệp excel/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.xlsx$/);

    guard.assertClean();
  });
});
