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

import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { courseService } from "../../../../services/courseService";
import { learningService } from "../../../../services/learningService";
import { useCourseContextStore } from "../../../../stores/courseContextStore";
import type { CourseDetail } from "../../../../types/course";
import { CourseDetailPage } from "./CourseDetailPage";

vi.mock("../../../../services/courseService", () => ({
  courseService: { getCourseDetail: vi.fn() },
}));
vi.mock("../../../../services/assessmentService", () => ({
  assessmentService: { listCourseAssignments: vi.fn().mockResolvedValue([]) },
}));
vi.mock("../../../../services/examinationService", () => ({
  examinationService: {
    listQuizzes: vi.fn().mockResolvedValue([]),
    listQuestionBanks: vi.fn().mockResolvedValue([]),
    listQuestions: vi.fn().mockResolvedValue([]),
  },
}));
vi.mock("../../../../services/learningService", async (importOriginal) => {
  const original = await importOriginal<typeof import("../../../../services/learningService")>();
  return {
    ...original,
    learningService: { ...original.learningService, listModules: vi.fn().mockResolvedValue([]) },
  };
});

const base = "/courses/course-ux";
const course: CourseDetail = {
  id: "course-ux",
  course_code: "IT4409",
  section_code: "L01",
  name: "Môn học kiểm thử",
  semester: "HK1-2026-2027",
  credits: 3,
  start_date: "2026-01-01",
  end_date: "2026-06-01",
  status: "PUBLISHED",
  is_template: false,
  is_enrollment_open: true,
  my_role: "STUDENT",
  student_count: 2,
  lo_count: 0,
  grading_scheme: "SCALE_10",
  created_by: "teacher",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  learning_objectives: [],
};

function renderCourse(url: string, role: "INSTRUCTOR" | "STUDENT") {
  useCourseContextStore.getState().clearActiveCourse();
  vi.mocked(courseService.getCourseDetail).mockResolvedValue({ ...course, my_role: role });
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/courses/:courseId" element={<CourseDetailPage />} />
        <Route path="/courses/:courseId/assignments" element={<CourseDetailPage />} />
        <Route path="/courses/:courseId/materials" element={<CourseDetailPage />} />
      </Routes>
    </MemoryRouter>
  );
}

const cases = (["INSTRUCTOR", "STUDENT"] as const).flatMap((role) =>
  ["/assignments", "?tab=assignments"].map((suffix) => ({ role, url: base + suffix }))
);

it.each(cases)("opens assignments for $role at $url", async ({ role, url }) => {
  renderCourse(url, role);

  expect(await screen.findByText("Tổng số mục")).toBeInTheDocument();
  await waitFor(() => {
    expect(screen.getByRole("link", { name: "Bài tập" })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(screen.getByRole("link", { name: "Tổng quan & Đề cương" })).not.toHaveAttribute(
      "aria-current"
    );
  });
  expect(
    screen.getByRole("link", {
      name: role === "INSTRUCTOR" ? "Sổ điểm & Báo cáo" : "Bảng điểm của tôi",
    })
  ).toHaveAttribute("href", base + (role === "INSTRUCTOR" ? "/gradebook" : "/my-grades"));
  const heatmap = screen.queryByRole("link", { name: "Chẩn đoán Sư phạm" });
  if (role === "INSTRUCTOR") {
    expect(heatmap).toHaveAttribute("href", base + "/heatmap");
  } else {
    expect(heatmap).not.toBeInTheDocument();
  }
});

const learningCases = (["INSTRUCTOR", "STUDENT"] as const).flatMap((role) =>
  ["/materials", "?tab=materials", "?tutorMaterial=missing&position=2"].map((suffix) => ({
    role,
    url: base + suffix,
  }))
);

it.each(learningCases)("opens materials for $role at $url", async ({ role, url }) => {
  renderCourse(url, role);
  expect(await screen.findByRole("heading", { name: "Học liệu & Bài giảng" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Học liệu & Bài giảng" })).toHaveAttribute(
    "aria-current",
    "page"
  );
  expect(screen.getByRole("link", { name: "Bài tập" })).not.toHaveAttribute(
    "aria-current"
  );
  expect(learningService.listModules).toHaveBeenCalledWith("course-ux");
  if (role === "INSTRUCTOR") {
    expect(screen.getByRole("button", { name: "Thêm chương" })).toBeInTheDocument();
  } else {
    expect(screen.queryByRole("button", { name: "Thêm chương" })).not.toBeInTheDocument();
  }
  if (url.includes("tutorMaterial")) {
    expect(screen.getByText(/Chưa mở được tài liệu từ liên kết này/)).toBeInTheDocument();
  }
});
