/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { Link, useLocation } from "react-router-dom";
import {
  BookOpen,
  Calendar,
  ChevronRight,
  ClipboardList,
  FolderTree,
  GraduationCap,
  Users,
} from "lucide-react";
import { useAuthStore } from "../../../stores/authStore";
import type { CourseDetail } from "../../../types/course";

interface CourseSubNavProps {
  courseId: string;
  course?: CourseDetail | null;
  activeSegment?:
    | "overview"
    | "assignments"
    | "exams"
    | "question-bank"
    | "roster"
    | "gradebook";
}

export const CourseSubNav: React.FC<CourseSubNavProps> = ({
  courseId,
  course,
  activeSegment = "overview",
}) => {
  const me = useAuthStore((s) => s.me);
  const location = useLocation();

  const isInstructor =
    course?.my_role === "INSTRUCTOR" || me?.system_role === "ADMIN";

  const navItems = [
    {
      id: "overview",
      label: "Đề cương & Tổng quan",
      path: `/courses/${courseId}`,
      icon: BookOpen,
      show: true,
    },
    {
      id: "assignments",
      label: "Bài tập & Đồ án",
      path: `/courses/${courseId}?tab=assignments`,
      icon: ClipboardList,
      show: true,
    },
    {
      id: "question-bank",
      label: "Ngân hàng Câu hỏi",
      path: `/courses/${courseId}/question-bank`,
      icon: FolderTree,
      show: isInstructor,
    },
    {
      id: "exams",
      label: isInstructor ? "Khảo thí & Đề thi" : "Phòng thi & Kiểm tra",
      path: `/courses/${courseId}/exams`,
      icon: Calendar,
      show: true,
    },
    {
      id: "roster",
      label: isInstructor ? "Thành viên & Mã Join" : "Danh sách lớp",
      path: `/courses/${courseId}/roster`,
      icon: Users,
      show: true,
    },
    {
      id: "gradebook",
      label: isInstructor ? "Sổ điểm tổng hợp" : "Bảng điểm cá nhân",
      path: `/courses/${courseId}/reports`,
      icon: GraduationCap,
      show: true,
    },
  ];

  return (
    <div className="border-b border-[rgba(127,187,221,0.55)] bg-white">
      {/* Breadcrumbs */}
      <div className="mx-auto max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <nav className="flex items-center gap-1.5 text-xs text-[#4A5F75]">
          <Link
            to="/courses"
            className="font-mm-ui font-medium text-[#4A5F75] transition-colors hover:text-[#0F2236]"
          >
            Môn học của tôi
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#7FBBDD]" />
          <Link
            to={`/courses/${courseId}`}
            className="font-mm-ui font-semibold text-[#0F2236] transition-colors hover:text-[#F58B05]"
          >
            {course ? `${course.course_code} - ${course.name}` : "Khóa học"}
          </Link>
          {activeSegment !== "overview" && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-[#7FBBDD]" />
              <span className="font-mm-ui font-medium text-[#F58B05] capitalize">
                {navItems.find((i) => i.id === activeSegment)?.label ?? activeSegment}
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Internal Tab Bar */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex gap-2 overflow-x-auto scrollbar-none py-1">
          {navItems
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              const isActive =
                (activeSegment === item.id && !location.search.includes("tab=")) ||
                (item.id === "assignments" && location.search.includes("tab=assignments")) ||
                (item.id === "question-bank" && location.pathname.includes("/question-bank")) ||
                (item.id === "exams" && location.pathname.includes("/exams")) ||
                (item.id === "roster" && location.pathname.includes("/roster")) ||
                (item.id === "gradebook" && (location.pathname.includes("/reports") || location.pathname.includes("/grades")));

              return (
                <Link
                  key={item.id}
                  to={item.path}
                  className={`inline-flex items-center gap-2 border-b-2 px-3.5 py-2.5 font-mm-ui text-sm font-semibold transition-colors whitespace-nowrap ${
                    isActive
                      ? "border-[#F58B05] text-[#0F2236] bg-[#F5FBFD]"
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
