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

import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  BookOpen,
  ChevronRight,
  ClipboardList,
  FolderTree,
  GraduationCap,
  Layers,
  Megaphone,
  Users,
} from "lucide-react";
import { useAuthStore } from "../../../stores/authStore";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import type { CourseDetail } from "../../../types/course";

export type CourseNavSegment =
  | "overview"
  | "announcements"
  | "materials"
  | "heatmap"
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
  badgeContent?: React.ReactNode;
  headerAction?: React.ReactNode;
}

export const CourseSubNav: React.FC<CourseSubNavProps> = ({
  courseId,
  course,
  activeSegment,
  badgeContent,
  headerAction,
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
      label: "Tổng quan & Đề cương",
      path: `/courses/${courseId}`,
      icon: BookOpen,
      show: true,
    },
    {
      id: "announcements" as const,
      label: "Bảng tin & Thông báo",
      path: `/courses/${courseId}?tab=announcements`,
      icon: Megaphone,
      show: true,
    },
    {
      id: "materials" as const,
      label: "Học liệu & Bài giảng",
      path: `/courses/${courseId}/materials`,
      icon: Layers,
      show: true,
    },
    {
      id: "heatmap" as const,
      label: "Chẩn đoán Sư phạm",
      path: `/courses/${courseId}/heatmap`,
      icon: Activity,
      show: resolvedRole === "INSTRUCTOR",
    },
    {
      id: "assessments" as const,
      label: "Bài tập",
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
    if (p.includes("/heatmap")) return "heatmap";
    if (p.includes("/materials") || s.includes("tab=materials") || s.includes("tutorMaterial")) {
      return "materials";
    }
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
    <header className="border-b border-[#539189]/20 bg-white">
      {/* Top Banner Row */}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1.5">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#539189] hover:text-[#a15809] transition-colors"
          >
            <ChevronRight className="h-3 w-3 rotate-180" />
            <span>Môn học của tôi</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-mm-display text-xl font-bold tracking-tight text-[#0F2236] sm:text-2xl">
              {course?.name || activeCourseName || "Không gian môn học"}
            </h1>
            {course && (
              <span className="rounded-md bg-[#539189]/10 px-2 py-0.5 font-mono text-xs font-semibold text-[#539189]">
                {course.course_code} · {course.section_code}
              </span>
            )}
            {badgeContent}
          </div>
          <p className="text-xs text-[#4A5F75]">
            {course ? `${course.semester} · ${course.grading_scheme}` : courseDisplayName}
          </p>
        </div>

        {headerAction && <div className="flex items-center gap-2">{headerAction}</div>}
      </div>

      {/* Seamless Integrated Course Tabs Bar */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <nav className="flex gap-1 overflow-x-auto scrollbar-none" aria-label="Course Navigation">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              const isActive = currentTabId === item.id;

              return (
                <Link
                  key={item.id}
                  to={item.path}
                  aria-current={isActive ? "page" : undefined}
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mm-ui text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? "border-[#dda547] text-[#a15809] bg-[#fdefb1]/20 font-bold"
                      : "border-transparent text-[#4A5F75] hover:border-[#539189]/30 hover:text-[#0F2236] hover:bg-slate-50/80"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive ? "text-[#a15809]" : "text-[#539189]"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
        </nav>
      </div>
    </header>
  );
};
