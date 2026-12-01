// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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
      id: "assessments" as const,
      label: "Bài tập & Đồ án",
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
      path: isInstructor
        ? `/courses/${courseId}/reports`
        : `/courses/${courseId}/my-grades`,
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
    if (p.includes("/reports") || p.includes("/grades") || p.endsWith("/my-grades")) {
      return "gradebook";
    }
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
    <header className="border-b border-[var(--color-border)] bg-[var(--color-paper-white)]">
      {/* Top Banner Row */}
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-1.5">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-cobalt)] hover:underline transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
          >
            <ChevronRight className="h-3 w-3 rotate-180" aria-hidden="true" />
            <span>Môn học của tôi</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-xl font-semibold tracking-tight text-[var(--color-ink)] sm:text-2xl">
              {course?.name || activeCourseName || "Không gian môn học"}
            </h1>
            {course && (
              <span className="rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--color-ink)]">
                {course.course_code} · {course.section_code}
              </span>
            )}
            {badgeContent}
          </div>
          <p className="text-xs text-[var(--color-muted-ink)]">
            {course ? `${course.semester} · ${course.grading_scheme}` : courseDisplayName}
          </p>
        </div>

        {headerAction && <div className="flex items-center gap-2">{headerAction}</div>}
      </div>

      {/* Contextual Course Tabs Bar */}
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        <nav
          className="flex gap-1 overflow-x-auto scrollbar-none"
          aria-label="Course Navigation"
        >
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
                  className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-xs font-semibold transition-colors duration-[var(--duration-hover)] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                    isActive
                      ? "border-[var(--color-cobalt)] text-[var(--color-cobalt)] bg-[var(--color-info-bg)]/60"
                      : "border-transparent text-[var(--color-muted-ink)] hover:border-[var(--color-border-control)] hover:text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/40"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 transition-colors ${
                      isActive
                        ? "text-[var(--color-cobalt)]"
                        : "text-[var(--color-muted-ink)]"
                    }`}
                    aria-hidden="true"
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
