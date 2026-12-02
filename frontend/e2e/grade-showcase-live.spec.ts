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

const email = process.env.ADLAS_SHOWCASE_EMAIL;
const password = process.env.ADLAS_SHOWCASE_PASSWORD;
const submissionId = process.env.ADLAS_SHOWCASE_SUBMISSION_ID;

test("SpeedGrader opens persisted AI, group Viva, and official grade evidence from Docker APIs", async ({ page }) => {
  test.skip(!email || !password || !submissionId, "Set the showcase login and submission ID for live Docker acceptance");

  const login = await page.request.post("/api/v1/auth/login", {
    data: { identifier: email, password },
  });
  expect(login.ok()).toBeTruthy();
  const tokens = await login.json();
  const reviewResponse = await page.request.get(`/api/v1/assessments/submissions/${submissionId}/review`, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  expect(reviewResponse.ok()).toBeTruthy();
  const review = await reviewResponse.json();
  expect(review.summary_status).toBe("COMPLETED");
  expect(review.summary_provider_model).toBeTruthy();
  expect(review.summary_prompt_version).toBeTruthy();
  expect(review.summary_input_digest_sha256).toMatch(/^[a-f0-9]{64}$/);
  expect(review.group_viva_members.length).toBeGreaterThan(0);
  const proposalResponse = await page.request.get(`/api/v1/gradebook/submissions/${submissionId}/ai-rubric-proposal`, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });
  expect(proposalResponse.ok()).toBeTruthy();
  const proposal = await proposalResponse.json();
  expect(proposal.status).toBe("COMPLETED");
  expect(proposal.provider_model).toBeTruthy();
  expect(proposal.prompt_version).toBeTruthy();
  expect(proposal.input_digest_sha256).toMatch(/^[a-f0-9]{64}$/);

  await page.goto("/login");
  await page.evaluate((auth) => localStorage.setItem("adlas-auth-storage", JSON.stringify({
    state: { accessToken: auth.access_token, refreshToken: auth.refresh_token, me: null }, version: 0,
  })), tokens);
  await page.goto(`/courses/${review.course_id}/assignments/${review.assignment_id}/speedgrader?submissionId=${submissionId}`);

  await expect(page.getByRole("heading", { name: "SpeedGrader" })).toBeVisible();
  await page.getByRole("tab", { name: "Minh chứng & Viva" }).click();
  await expect(page.getByText("Viva riêng theo từng thành viên")).toBeVisible();
  await expect(page.getByText(review.ai_digest_summary.slice(0, 45), { exact: false })).toBeVisible();
  for (const member of review.group_viva_members) {
    expect(member.provider_model).toBeTruthy();
    expect(member.prompt_version).toBeTruthy();
    const memberDetails = page.locator("details").filter({ hasText: member.student_name }).first();
    await expect(memberDetails.locator("summary")).toBeVisible();
    await memberDetails.locator("summary").click();
    await expect(memberDetails.locator("summary")).toContainText(member.status);
    await expect(memberDetails).toContainText(member.prompt_version);
  }

  await page.getByRole("tab", { name: "Chấm điểm" }).click();
  await expect(page.getByRole("heading", { name: "Trợ lý đề xuất điểm rubric" })).toBeVisible();
  await expect(page.getByText(proposal.criteria[0].suggested_score, { exact: false }).first()).toBeVisible();
  const provenance = page.locator("details").filter({ hasText: "Nguồn tạo đề xuất và dấu kiểm tra" }).first();
  await provenance.locator("summary").click();
  await expect(provenance.getByText(proposal.prompt_version)).toBeVisible();
  await expect(provenance.getByText(proposal.input_digest_sha256)).toBeVisible();

  await page.getByRole("button", { name: "Thu gọn cột bài nộp" }).click();
  await expect(page.getByRole("button", { name: "Mở rộng cột bài nộp" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thu gọn cột Viva và chấm điểm" })).toBeVisible();

  await page.goto(`/courses/${review.course_id}/gradebook`);
  await expect(page.getByRole("heading", { name: "Sổ điểm" })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(review.student_name) }).first().click();
  await expect(page.getByRole("dialog", { name: review.student_name })).toBeVisible();
  const evidenceLink = page.locator(`a[href*="submissionId=${submissionId}"]`);
  await expect(evidenceLink).toBeVisible();
  await evidenceLink.click();
  await expect(page).toHaveURL(new RegExp(`/assignments/${review.assignment_id}/speedgrader\\?submissionId=${submissionId}`));
  await page.getByRole("tab", { name: "Minh chứng & Viva" }).click();
  await expect(page.getByText(review.ai_digest_summary.slice(0, 45), { exact: false })).toBeVisible();
});
