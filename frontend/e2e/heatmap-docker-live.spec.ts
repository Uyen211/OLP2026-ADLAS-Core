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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import { expect, test, type Page } from "@playwright/test";

const courseId = process.env.ADLAS_HEATMAP_COURSE_ID;
const teacher = process.env.ADLAS_HEATMAP_TEACHER;
const teacherPassword = process.env.ADLAS_HEATMAP_TEACHER_PASSWORD;
const student = process.env.ADLAS_HEATMAP_STUDENT;
const studentPassword = process.env.ADLAS_HEATMAP_STUDENT_PASSWORD;
const targetCode = process.env.ADLAS_HEATMAP_STUDENT_CODE;
const browserChannel = process.env.ADLAS_HEATMAP_BROWSER_CHANNEL;
if (browserChannel) test.use({ channel: browserChannel });
test.use({ viewport: { width: 1366, height: 768 } });

async function login(page: Page, identifier: string, password: string, role: "teaching" | "learning") {
  await page.goto("/login");
  await page.getByLabel(/Email hoặc MSSV/).fill(identifier);
  await page.getByLabel(/^Mật khẩu/).fill(password);
  const loginResponse = page.waitForResponse(
    (response) => response.url().includes("/api/v1/auth/login") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  expect((await loginResponse).status()).toBe(200);
  await expect(page).toHaveURL(new RegExp(`/courses\\?filter=${role}`));
}

test("instructor reviews Heatmap and only the demo student receives a private reminder", async ({ page, browser }) => {
  if (!courseId || !teacher || !teacherPassword || !student || !studentPassword || !targetCode) {
    test.skip(true, "Configure ADLAS_HEATMAP_* for the designated demo course and accounts.");
    return;
  }

  const coursePath = `/courses/${courseId}`;
  const heatmapPath = `${coursePath}/heatmap`;
  const analyticsPath = `/api/v1/analytics/instructor/courses/${courseId}`;
  const matrixRequest = (responseUrl: string) =>
    new URL(responseUrl).pathname === `${analyticsPath}/heatmap`;

  await login(page, teacher, teacherPassword, "teaching");
  await page.goto(coursePath);
  const heatmapLink = page.locator(`a[href="${heatmapPath}"]`).first();
  await expect(heatmapLink).toBeVisible();
  const matrixPromise = page.waitForResponse((response) =>
    matrixRequest(response.url()) && response.request().method() === "GET");
  await heatmapLink.click();
  const matrixResponse = await matrixPromise;
  expect(matrixResponse.status()).toBe(200);
  const matrix = await matrixResponse.json();
  expect(matrix.unavailable_sources).toEqual([]);
  expect(matrix.cells.some((item: { raw_rate: number | null; adjusted_rate: number | null }) =>
    item.raw_rate !== null && item.adjusted_rate !== item.raw_rate)).toBe(true);
  await expect(page.getByRole("heading", { name: /Chẩn Đoán Sư Phạm & Điểm Mù/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Kế hoạch giảng dạy bổ khuyết" })).toBeVisible();
  const detailPanel = page.getByRole("region", { name: "Chi tiết ô chẩn đoán" });
  await expect(detailPanel.getByRole("heading", { name: "Nên làm gì?" })).toBeVisible();
  const cell = page.locator('tbody button:enabled[aria-pressed="false"]').first();
  await expect(cell).toBeVisible();
  const detailPromise = page.waitForResponse((response) => response.url().includes("/heatmap/cells/"));
  await cell.click();
  const detailResponse = await detailPromise;
  expect(detailResponse.status()).toBe(200);
  const detail = await detailResponse.json();
  await expect(detailPanel.getByText(`${detail.adjusted_rate}%`, { exact: true })).toBeVisible();
  for (const [label, source] of [["Chỉ đối thoại Socratic", "SOCRATIC"], ["Chỉ Trắc nghiệm", "ASSESSMENT"]]) {
    const filter = page.waitForResponse((response) =>
      matrixRequest(response.url()) && new URL(response.url()).searchParams.get("source") === source);
    await page.getByRole("button", { name: label }).click();
    const filtered = await filter;
    expect(filtered.status()).toBe(200);
    expect((await filtered.json()).source_filter).toBe(source);
  }

  const recompute = page.waitForResponse((response) =>
    response.url().includes("/heatmap/recompute") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Làm mới chẩn đoán" }).click();
  expect((await recompute).status()).toBe(200);

  await page.getByRole("button", { name: /Cảnh báo Học tập/ }).click();
  const target = page.getByRole("row").filter({ has: page.getByText(targetCode, { exact: true }) });
  await expect(target).toHaveCount(1);
  const reminderText = `Heatmap acceptance ${Date.now()}`;
  await target.getByRole("button", { name: "Soạn nhắc nhở riêng" }).click();
  await page.getByLabel(/Nhắc nhở riêng cho/).fill(reminderText);
  const reminder = page.waitForResponse((response) =>
    response.url().endsWith("/reminders") && response.request().method() === "POST");
  await page.getByRole("button", { name: "Gửi nhắc nhở" }).click();
  expect((await reminder).status()).toBe(204);
  await expect(page.getByText(/Đã gửi nhắc nhở riêng đến/)).toBeVisible();

  await page.getByRole("button", { name: /^Thông báo/ }).click();
  await expect(page.getByRole("dialog", { name: "Thông báo" })).toBeVisible();
  await expect(page.getByText(reminderText, { exact: true })).toHaveCount(0);

  const studentContext = await browser.newContext({ baseURL: new URL(page.url()).origin });
  try {
    const learnerPage = await studentContext.newPage();
    await login(learnerPage, student, studentPassword, "learning");
    await learnerPage.getByRole("button", { name: /^Thông báo/ }).click();
    const feed = learnerPage.getByRole("dialog", { name: "Thông báo" });
    await expect(feed.getByText(reminderText, { exact: true })).toBeVisible();
    await learnerPage.goto(coursePath);
    await expect(learnerPage.getByRole("link", { name: /Tổng quan/ }).first()).toBeVisible();
    await expect(learnerPage.locator(`a[href="${heatmapPath}"]`)).toHaveCount(0);

    const studentMatrix = learnerPage.waitForResponse((response) => matrixRequest(response.url()));
    const studentAtRisk = learnerPage.waitForResponse((response) =>
      new URL(response.url()).pathname === `${analyticsPath}/at-risk`);
    await learnerPage.goto(heatmapPath);
    expect((await studentMatrix).status()).toBe(403);
    expect((await studentAtRisk).status()).toBe(403);
    await expect(learnerPage.getByRole("heading", { name: /Chẩn Đoán Sư Phạm & Điểm Mù/ })).toHaveCount(0);
    await expect(learnerPage.getByRole("button", { name: /Cảnh báo Học tập/ })).toHaveCount(0);
  } finally {
    await studentContext.close();
  }
});

test("laptop keeps selected Heatmap details on the right and one weekly plan below", async ({ page }, testInfo) => {
  if (!courseId || !teacher || !teacherPassword) {
    test.skip(true, "Configure ADLAS_HEATMAP_* for the designated demo course and instructor.");
    return;
  }

  await login(page, teacher, teacherPassword, "teaching");
  await page.goto(`/courses/${courseId}/heatmap`);
  const matrix = page.getByRole("table");
  const detail = page.getByRole("region", { name: "Chi tiết ô chẩn đoán" });
  const advice = detail.getByRole("heading", { name: "Nên làm gì?" }).locator("..");
  const plan = page.getByRole("region", { name: "Kế hoạch giảng dạy bổ khuyết" });
  const weekPicker = plan.getByLabel("Tuần xem kế hoạch");
  await expect(advice).toBeInViewport({ ratio: 1 });
  await expect(detail).toHaveCSS("position", "sticky");

  const matrixRect = await matrix.boundingBox();
  const detailRect = await detail.boundingBox();
  const planRect = await plan.boundingBox();
  expect(matrixRect && detailRect && planRect).toBeTruthy();
  expect(detailRect!.x).toBeGreaterThanOrEqual(matrixRect!.x + matrixRect!.width);
  expect(planRect!.y).toBeGreaterThanOrEqual(detailRect!.y + detailRect!.height);

  const initialWeek = await weekPicker.inputValue();
  const nextCellLabel = await matrix.getByRole("button", { name: new RegExp(`^Tuần (?!${initialWeek},)`) })
    .and(matrix.locator("button:enabled")).first().getAttribute("aria-label");
  const expected = nextCellLabel?.match(/^Tuần (\d+), ([^,]+)/);
  expect(expected).toBeTruthy();
  const [, week, lo] = expected!;
  const nextCell = matrix.getByRole("button", { name: nextCellLabel!, exact: true });
  await nextCell.click();
  await expect(detail.getByRole("heading", { name: `Tuần ${week} · ${lo}` })).toBeVisible();
  await expect(nextCell).toHaveAttribute("aria-pressed", "true");
  await expect(advice).toBeInViewport({ ratio: 1 });
  await expect(weekPicker).toHaveValue(week);
  await page.screenshot({ path: testInfo.outputPath("heatmap-1366x768.png") });

  await detail.getByRole("link", { name: "Xem kế hoạch tuần này" }).click();
  await expect(plan.getByRole("heading", { name: "Kế hoạch giảng dạy bổ khuyết" })).toBeInViewport();
  const differentWeek = await weekPicker.locator(`option:not([value="${week}"])`).first().getAttribute("value");
  expect(differentWeek).toBeTruthy();
  await weekPicker.selectOption(differentWeek ?? initialWeek);
  await expect(weekPicker).toHaveValue(differentWeek ?? initialWeek);
  await expect(plan.getByRole("heading", { name: `Việc nên làm trong tuần ${week}` })).toHaveCount(0);
});
