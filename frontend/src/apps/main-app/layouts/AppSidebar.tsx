// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  BookOpen,
  Calendar,
  ClipboardList,
  FolderTree,
  LayoutDashboard,
  User,
  Users,
} from "lucide-react";
import { useAuthStore } from "../../../stores/authStore";
import { useCourseContextStore } from "../../../stores/courseContextStore";

export const AppSidebar: React.FC = () => {
  const location = useLocation();
  const { courseId: routeCourseId } = useParams<{ courseId?: string }>();
  const me = useAuthStore((s) => s.me);
  const { activeCourseId, activeCourseName, activeRole } = useCourseContextStore();

  const currentCourseId = routeCourseId || activeCourseId;
  const courseRoleObj = me?.course_roles?.find(
    (r) => String(r.course_id) === String(currentCourseId)
  );
  const effectiveCourseRole = courseRoleObj?.role || activeRole;
  const isInstructorInCourse =
    me?.system_role === "ADMIN" || effectiveCourseRole === "INSTRUCTOR";

  const isGlobalCourses = location.pathname === "/courses";
  const isProfile = location.pathname.startsWith("/profile");

  const courseNavItems = currentCourseId
    ? [
        {
          label: "Đề cương & Tổng quan",
          to: `/courses/${currentCourseId}`,
          icon: BookOpen,
          active:
            location.pathname === `/courses/${currentCourseId}` &&
            !location.search.includes("tab="),
        },
        {
          label: "Bài tập & Đồ án",
          to: `/courses/${currentCourseId}?tab=assignments`,
          icon: ClipboardList,
          active:
            location.search.includes("tab=assignments") ||
            location.pathname.includes("/assignments"),
        },
        {
          label: isInstructorInCourse ? "Khảo thí & Đề thi" : "Phòng thi & Kiểm tra",
          to: `/courses/${currentCourseId}/exams`,
          icon: Calendar,
          active: location.pathname.includes("/exams"),
        },
        ...(isInstructorInCourse
          ? [
              {
                label: "Ngân hàng Câu hỏi",
                to: `/courses/${currentCourseId}/question-bank`,
                icon: FolderTree,
                active: location.pathname.includes("/question-bank"),
              },
            ]
          : []),
        {
          label: isInstructorInCourse ? "Thành viên & Mã Join" : "Danh sách lớp",
          to: `/courses/${currentCourseId}/roster`,
          icon: Users,
          active: location.pathname.includes("/roster"),
        },
      ]
    : [];

  return (
    <aside className="hidden lg:flex lg:w-[var(--sidebar-width)] lg:flex-col lg:shrink-0 border-r border-[var(--color-border)] bg-[var(--color-paper-white)]">
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        {/* User Summary */}
        {me && (
          <Link
            to="/profile"
            className="block rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper)] p-3.5 transition-colors duration-[var(--duration-hover)] hover:border-[var(--color-border-control)]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-full)] bg-[var(--color-primary)] font-display text-sm font-semibold text-[var(--color-on-primary)]">
                {me.full_name ? me.full_name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
                  {me.full_name}
                </p>
                <p className="truncate font-mono text-[11px] font-medium text-[var(--color-muted-ink)]">
                  {me.user_code
                    ? `Mã số: ${me.user_code}`
                    : me.system_role === "TEACHER"
                    ? "Giảng viên"
                    : "Chưa cập nhật MSSV"}
                </p>
              </div>
            </div>
          </Link>
        )}

        {/* General Navigation */}
        <div>
          <p className="px-3 mb-2 text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted-ink)]">
            Điều hướng chính
          </p>
          <nav className="space-y-1" aria-label="Điều hướng chính">
            <Link
              to="/courses"
              aria-current={isGlobalCourses ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-sm transition-colors duration-[var(--duration-hover)] ${
                isGlobalCourses
                  ? "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] font-semibold"
                  : "font-medium text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
              }`}
            >
              {isGlobalCourses && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--color-cobalt)]"
                  aria-hidden="true"
                />
              )}
              <LayoutDashboard
                className={`h-4 w-4 ${
                  isGlobalCourses
                    ? "text-[var(--color-cobalt)]"
                    : "text-[var(--color-muted-ink)]"
                }`}
                aria-hidden="true"
              />
              <span>Môn học của tôi</span>
            </Link>

            <Link
              to="/profile"
              aria-current={isProfile ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-sm transition-colors duration-[var(--duration-hover)] ${
                isProfile
                  ? "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] font-semibold"
                  : "font-medium text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
              }`}
            >
              {isProfile && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--color-cobalt)]"
                  aria-hidden="true"
                />
              )}
              <User
                className={`h-4 w-4 ${
                  isProfile
                    ? "text-[var(--color-cobalt)]"
                    : "text-[var(--color-muted-ink)]"
                }`}
                aria-hidden="true"
              />
              <span>Hồ sơ cá nhân</span>
            </Link>
          </nav>
        </div>

        {/* Course Context Navigation */}
        {currentCourseId && (
          <div>
            <div className="px-3 mb-2 flex items-center justify-between">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted-ink)]">
                Không gian môn học
              </p>
              <span className="rounded-[var(--radius-full)] bg-[var(--color-warm-sand)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-ink)]">
                {isInstructorInCourse ? "Giảng viên" : "Sinh viên"}
              </span>
            </div>
            {activeCourseName && (
              <p className="px-3 mb-2.5 truncate font-display text-xs font-semibold text-[var(--color-ink)]">
                {activeCourseName}
              </p>
            )}
            <nav className="space-y-1" aria-label="Điều hướng môn học">
              {courseNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={item.active ? "page" : undefined}
                    className={`relative flex items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-sm transition-colors duration-[var(--duration-hover)] ${
                      item.active
                        ? "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] font-semibold"
                        : "font-medium text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
                    }`}
                  >
                    {item.active && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--color-cobalt)]"
                        aria-hidden="true"
                      />
                    )}
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        item.active
                          ? "text-[var(--color-cobalt)]"
                          : "text-[var(--color-muted-ink)]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>
    </aside>
  );
};
