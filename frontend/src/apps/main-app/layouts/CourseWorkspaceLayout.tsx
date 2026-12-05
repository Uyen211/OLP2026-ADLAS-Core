// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
import type { CourseDetail } from "../../../types/course";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import { AppShell, type BreadcrumbItem } from "../../../components/layouts";
import type { CourseNavSegment } from "./CourseSubNav";

export interface CourseWorkspaceLayoutProps {
  children: React.ReactNode;
  course?: CourseDetail | null;
  activeSegment?: CourseNavSegment;
  breadcrumbLabel?: string;
}

const SEGMENT_LABELS: Record<CourseNavSegment, string> = {
  overview: "Tổng quan & Đề cương",
  announcements: "Bảng tin & Thông báo",
  materials: "Học liệu & Bài giảng",
  heatmap: "Chẩn đoán Sư phạm",
  assignments: "Bài tập",
  exams: "Kiểm tra & Khảo thí",
  "question-bank": "Ngân hàng câu hỏi",
  roster: "Thành viên & Nhóm",
  attendance: "Điểm danh QR/PIN",
  gradebook: "Sổ điểm & Báo cáo",
};

export const CourseWorkspaceLayout: React.FC<CourseWorkspaceLayoutProps> = ({
  children,
  course,
  activeSegment,
  breadcrumbLabel,
}) => {
  const { courseId } = useParams<{ courseId?: string }>();
  const setActiveCourse = useCourseContextStore((s) => s.setActiveCourse);

  useEffect(() => {
    if (!courseId || !course) return;
    setActiveCourse({
      courseId,
      role: course.my_role ?? null,
      courseName: course.name ?? course.course_code ?? null,
    });
  }, [courseId, course, setActiveCourse]);

  const breadcrumbs: BreadcrumbItem[] = useMemo(() => {
    const list: BreadcrumbItem[] = [{ label: "Khóa học", to: "/courses" }];
    if (courseId) {
      const courseLabel = course?.name || "Không gian môn học";
      if (activeSegment || breadcrumbLabel) {
        list.push({ label: courseLabel, to: `/courses/${courseId}` });
        list.push({
          label:
            breadcrumbLabel ||
            (activeSegment ? SEGMENT_LABELS[activeSegment] : ""),
        });
      } else {
        list.push({ label: courseLabel });
      }
    }
    return list;
  }, [courseId, course?.name, activeSegment, breadcrumbLabel]);

  const isInstructorOverride =
    course?.my_role === "INSTRUCTOR" || course?.my_role === "TA"
      ? true
      : course?.my_role === "STUDENT"
      ? false
      : undefined;

  return (
    <AppShell
      breadcrumbs={breadcrumbs}
      courseTitle={course?.name}
      courseCode={
        course ? `${course.course_code} · ${course.section_code}` : undefined
      }
      isInstructorOverride={isInstructorOverride}
    >
      {children}
    </AppShell>
  );
};
