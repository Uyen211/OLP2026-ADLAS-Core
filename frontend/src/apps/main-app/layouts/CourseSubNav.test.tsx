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
import { describe, expect, it } from "vitest";
import type { CourseDetail } from "../../../types/course";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import { CourseSubNav } from "./CourseSubNav";

const course: CourseDetail = {
  id: "course-ux",
  course_code: "IT3080",
  section_code: "01",
  name: "Mạng máy tính",
  semester: "HK2-2026",
  credits: 3,
  start_date: "2026-01-01",
  end_date: "2026-06-01",
  is_template: false,
  is_enrollment_open: true,
  status: "PUBLISHED",
  my_role: "STUDENT",
  student_count: 24,
  lo_count: 3,
  grading_scheme: "SCALE_10",
  created_by: "teacher-1",
  created_at: "2026-01-01T00:00:00Z",
  updated_at: "2026-01-01T00:00:00Z",
  learning_objectives: [],
};

describe("CourseSubNav", () => {
  it("places one student grade entry under the course title", () => {
    useCourseContextStore.setState({
      activeCourseId: "course-ux",
      activeRole: "STUDENT",
      activeCourseName: course.name,
    });
    render(
      <MemoryRouter initialEntries={["/courses/course-ux"]}>
        <Routes>
          <Route
            path="/courses/:courseId"
            element={<CourseSubNav courseId="course-ux" course={course} />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole("heading", { name: "Mạng máy tính" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Điểm của tôi" }).getAttribute("href")).toBe(
      "/courses/course-ux/my-grades"
    );
    expect(screen.queryByRole("link", { name: "Chẩn đoán Sư phạm" })).toBeNull();
  });

  it("shows instructor gradebook and heatmap entries without duplicating tabs", () => {
    const instructorCourse = { ...course, my_role: "INSTRUCTOR" as const };
    useCourseContextStore.setState({
      activeCourseId: "course-ux",
      activeRole: "INSTRUCTOR",
      activeCourseName: course.name,
    });
    render(
      <MemoryRouter initialEntries={["/courses/course-ux"]}>
        <Routes>
          <Route
            path="/courses/:courseId"
            element={<CourseSubNav courseId="course-ux" course={instructorCourse} />}
          />
        </Routes>
      </MemoryRouter>
    );
    expect(screen.getByRole("link", { name: "Bảng điểm & Báo cáo" }).getAttribute("href")).toBe(
      "/courses/course-ux/reports"
    );
    expect(screen.getByRole("link", { name: "Chẩn đoán Sư phạm" }).getAttribute("href")).toBe(
      "/courses/course-ux/heatmap"
    );
  });
});
