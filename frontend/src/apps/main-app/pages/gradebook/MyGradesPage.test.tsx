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

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MyGradesPage } from "./MyGradesPage";

const { getMyGrades } = vi.hoisted(() => ({ getMyGrades: vi.fn() }));

vi.mock("../../../../services/gradebookService", () => ({
  gradebookService: { getMyGrades },
}));

describe("MyGradesPage", () => {
  beforeEach(() => getMyGrades.mockReset());

  it("shows only returned published columns and keeps a provisional final hidden", async () => {
    getMyGrades.mockResolvedValue({
      course_id: "course-1",
      course_name: "Mạng máy tính",
      is_locked: false,
      final_grade_visible: false,
      total_score_10: null,
      letter_grade: null,
      hidden_column_count: 1,
      message: "Giảng viên đang chấm bài; một số cột điểm chưa được công bố.",
      columns: [{
        column_id: "column-1",
        title: "Bài giữa kỳ",
        group_name: "Quá trình",
        max_points: 10,
        official_score: 8.5,
        instructor_feedback: "Bài làm rõ ràng.",
        graded_at: "2026-11-01T10:00:00Z",
      }],
    });

    render(
      <MemoryRouter initialEntries={["/courses/course-1/my-grades"]}>
        <Routes>
          <Route path="/courses/:courseId/my-grades" element={<MyGradesPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Mạng máy tính")).toBeInTheDocument();
    expect(screen.getByText("Bài giữa kỳ")).toBeInTheDocument();
    expect(screen.getByText("8.5 / 10.0")).toBeInTheDocument();
    expect(screen.getByText("Bài làm rõ ràng.")).toBeInTheDocument();
    expect(screen.getByText("Chưa công bố")).toBeInTheDocument();
    expect(screen.queryByText("Điểm ẩn")).not.toBeInTheDocument();
    expect(getMyGrades).toHaveBeenCalledWith("course-1");
  });

  it("shows the official total when all columns are published and sealed", async () => {
    getMyGrades.mockResolvedValue({
      course_id: "course-3",
      course_name: "Cơ sở dữ liệu",
      is_locked: true,
      final_grade_visible: true,
      total_score_10: 8.25,
      letter_grade: "B+",
      hidden_column_count: 0,
      message: null,
      columns: [],
    });
    render(
      <MemoryRouter initialEntries={["/courses/course-3/my-grades"]}>
        <Routes>
          <Route path="/courses/:courseId/my-grades" element={<MyGradesPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("Cơ sở dữ liệu")).toBeInTheDocument();
    expect(screen.getByText("8.3")).toBeInTheDocument();
    expect(screen.getByText("B+")).toBeInTheDocument();
    expect(screen.getByText("Sổ điểm đã niêm phong chính thức.")).toBeInTheDocument();
  });
});
