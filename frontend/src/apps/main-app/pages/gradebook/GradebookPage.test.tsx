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

import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GradebookPage } from "./GradebookPage";

vi.mock("../../layouts/TeacherLayout", () => ({
  TeacherLayout: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="teacher-layout">{children}</div>
  ),
}));

function jsonRes(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

describe("GradebookPage string-Decimal cell editing", () => {
  const fetchSpy = vi.fn<[RequestInfo | URL, RequestInit?], Promise<Response>>();

  const initialMatrix = {
    course_id: "course-1",
    course_name: "Lập trình Web",
    structure_version: 1,
    total_weight: "100.00",
    is_ready: true,
    calculated_at: null,
    categories: [
      { category_key: "attendance", display_order: 1, weight_percent: "10.00", is_active: true, version: 1 },
      { category_key: "assignments", display_order: 2, weight_percent: "30.00", is_active: true, version: 1 },
      { category_key: "midterm", display_order: 3, weight_percent: "20.00", is_active: true, version: 1 },
      { category_key: "final", display_order: 4, weight_percent: "40.00", is_active: true, version: 1 },
    ],
    groups: [
      {
        id: "grp-assign",
        group_name: "Bài tập",
        category_scope: "assignments",
        weight_percent: "100.00",
        distribution_mode: "EQUAL",
        drop_lowest_count: 0,
        is_hurdle: false,
        hurdle_min_score: null,
        is_active: true,
        version: 1,
        allocated_percent: "100.00",
        remaining_percent: "0.00",
        columns: [
          {
            id: "col-1",
            group_id: "grp-assign",
            item_type: "ASSIGNMENT",
            item_id: "a1",
            title: "Bài tập 1",
            max_points: "10.00",
            weight_within_group: "100.00",
            multiplier: null,
            is_muted: false,
            is_active: true,
            version: 1,
          },
        ],
      },
    ],
    students: [
      {
        user_id: "stu-1",
        user_code: "SV001",
        full_name: "Trần Minh Tuấn",
        email: "sv1@adlas.edu.vn",
        cells: {
          "col-1": {
            grade_id: "g-1",
            official_score: "8.50",
            proposed_ai_score: null,
            is_overridden: false,
            version: 1,
          },
        },
        process_score_10: "8.50",
        final_score_10: "7.25",
        category_scores: {
          attendance: "9.00",
          assignments: "8.50",
          midterm: "7.50",
          final: "7.25",
        },
        total_score_10: "7.90",
        gpa_4: "3.00",
        letter_grade: "B",
        hurdle_status: "PASSED",
        is_provisional: false,
        missing_columns_count: 0,
      },
    ],
  };

  beforeEach(() => {
    vi.stubGlobal("fetch", fetchSpy);
    fetchSpy.mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/publication")) {
        return jsonRes({ is_locked: false, locked_at: null, lock_version: 1, unlock_expires_at: null });
      }
      if (url.endsWith("/cells") && init?.method === "PATCH") {
        return jsonRes({
          grade_id: "g-1",
          version: 2,
          total_score_10: "8.25",
          gpa_4: "3.50",
          letter_grade: "B+",
          category_scores: {
            attendance: "9.00",
            assignments: "9.50",
            midterm: "7.50",
            final: "7.25",
          },
        });
      }
      return jsonRes(initialMatrix);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders string Decimal scores cleanly and updates a cell in GradeEditMatrixModal without throwing toFixed errors", async () => {
    render(
      <MemoryRouter initialEntries={["/courses/course-1/gradebook"]}>
        <Routes>
          <Route path="/courses/:courseId/gradebook" element={<GradebookPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Trần Minh Tuấn")).toBeInTheDocument();
    expect(screen.getByText("7.9")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Sửa điểm/i }));
    const scoreInput = await screen.findByLabelText(/Bài tập 1/i);
    expect(scoreInput).toHaveValue(8.5);

    fireEvent.change(scoreInput, { target: { value: "9.5" } });
    fireEvent.click(screen.getByRole("button", { name: /Lưu thay đổi/i }));

    await waitFor(() => {
      const patchCall = fetchSpy.mock.calls.find(
        ([url, init]) => String(url).endsWith("/cells") && init?.method === "PATCH",
      );
      expect(patchCall).toBeDefined();
    });

    expect(await screen.findByText("8.3")).toBeInTheDocument();
  });
});
