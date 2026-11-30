/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BookOpen,
  ChevronRight,
  ClipboardList,
  FolderTree,
  GraduationCap,
  Users,
} from "lucide-react";
import { useAuthStore } from "../../../stores/authStore";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import type { CourseDetail } from "../../../types/course";

export type CourseNavSegment =
  | "overview"
  | "assignments"
  | "exams"
  | "question-bank"
  | "roster"
  | "attendance"
  | "gradebook";

interface CourseSubNavProps {
  courseId: string;
  course?: CourseDetail | null;
  activeSegment?: CourseNavSegment;
}

export const CourseSubNav: React.FC<CourseSubNavProps> = ({
  courseId,
  course,
  activeSegment,
}) => {
  const me = useAuthStore((s) => s.me);
  const { activeCourseId, activeRole, activeCourseName } = useCourseContextStore();
  const location = useLocation();

  const resolvedRole =
    course?.my_role ??
    (activeCourseId === courseId ? activeRole : null) ??
    me?.course_roles?.find((cr) => cr.course_id === courseId)?.role ??
    null;

  const isInstructor =
    resolvedRole === "INSTRUCTOR" ||
    resolvedRole === "TA" ||
    me?.system_role === "ADMIN";

  const courseDisplayName = course
    ? `${course.course_code} - ${course.name}`
    : activeCourseId === courseId && activeCourseName
      ? activeCourseName
      : "Không gian môn học";

  const navItems = [
    {
      id: "overview" as const,
      label: "Tổng quan · Đề cương · Chuẩn đầu ra",
      path: `/courses/${courseId}`,
      icon: BookOpen,
      show: true,
    },
    {
      id: "assessments" as const,
      label: "Bài tập & Kiểm tra",
      path: `/courses/${courseId}?tab=assignments`,
      icon: ClipboardList,
      show: true,
    },
    {
      id: "question-bank" as const,
      label: "Ngân hàng câu hỏi",
      path: `/courses/${courseId}/question-bank`,
      icon: FolderTree,
      show: isInstructor,
    },
    {
      id: "roster" as const,
      label: isInstructor ? "Lớp học & Nhóm" : "Danh sách lớp & Nhóm",
      path: `/courses/${courseId}/roster`,
      icon: Users,
      show: true,
    },
    {
      id: "attendance" as const,
      label: "Điểm danh",
      path: `/courses/${courseId}/attendance`,
      icon: ClipboardList,
      show: true,
    },
    {
      id: "gradebook" as const,
      label: isInstructor ? "Bảng điểm & Báo cáo" : "Điểm của tôi",
      path: isInstructor ? `/courses/${courseId}/reports` : `/courses/${courseId}/my-grades`,
      icon: GraduationCap,
      show: true,
    },
  ];

  const detectActiveId = (): string => {
    const p = location.pathname;
    const s = location.search;
    if (p.includes("/question-bank")) return "question-bank";
    if (p.includes("/roster") || p.includes("/groups")) return "roster";
    if (p.includes("/attendance")) return "attendance";
    if (p.includes("/reports") || p.includes("/grades") || p.endsWith("/my-grades")) return "gradebook";
    if (
      p.includes("/assignments/") ||
      p.includes("/exams") ||
      s.includes("tab=assignments") ||
      s.includes("tab=exams") ||
      activeSegment === "assignments" ||
      activeSegment === "exams"
    ) {
      return "assessments";
    }
    if (activeSegment === "question-bank") return "question-bank";
    if (activeSegment === "roster") return "roster";
    if (activeSegment === "gradebook") return "gradebook";
    return "overview";
  };

  const currentTabId = detectActiveId();

  return (
    <div className="border-b border-[rgba(127,187,221,0.55)] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1">
          <Link to="/courses" className="inline-flex min-h-7 w-fit items-center gap-1 text-xs font-medium text-[#4A5F75] hover:text-[#F58B05]">
            <ChevronRight className="h-3 w-3 rotate-180" /> Môn học của tôi
          </Link>
          <h1 className="font-mm-display text-xl font-bold tracking-tight text-[#0F2236] sm:text-2xl">
            {course?.name || activeCourseName || "Không gian môn học"}
          </h1>
          <p className="text-xs font-medium text-[#4A5F75]">
            {course ? `${course.course_code} · ${course.section_code} · ${course.semester}` : courseDisplayName}
            {currentTabId !== "overview" ? ` · ${navItems.find((item) => item.id === currentTabId)?.label}` : ""}
          </p>
        </div>
      </div>

      {/* Unified Single-Level Course Navigation */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex gap-2 overflow-x-auto scrollbar-none py-1">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              const isActive = currentTabId === item.id;

              return (
                <Link
                  key={item.id}
                  to={item.path}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 font-mm-ui text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? "border-[#F58B05] text-[#8A4700] bg-[#FFF7E8]"
                      : "border-transparent text-[#4A5F75] hover:border-[rgba(127,187,221,0.55)] hover:text-[#0F2236]"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${
                      isActive ? "text-[#F58B05]" : "text-[#7FBBDD]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
        </div>
      </div>
    </div>
  );
};
