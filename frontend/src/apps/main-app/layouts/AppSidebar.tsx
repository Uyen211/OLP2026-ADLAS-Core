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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  Activity,
  BookOpen,
  Calendar,
  ClipboardList,
  FolderTree,
  Layers,
  LayoutDashboard,
  Sparkles,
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
  const courseRoleObj = me?.course_roles?.find((r) => String(r.course_id) === String(currentCourseId));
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
          label: "Học liệu & Bài giảng",
          to: `/courses/${currentCourseId}/materials`,
          icon: Layers,
          active:
            location.pathname.includes("/materials") ||
            location.search.includes("tab=materials") ||
            location.search.includes("tutorMaterial"),
        },
        ...(isInstructorInCourse
          ? [
              {
                label: "Chẩn đoán Sư phạm",
                to: `/courses/${currentCourseId}/heatmap`,
                icon: Activity,
                active: location.pathname.includes("/heatmap"),
              },
            ]
          : []),
        {
          label: "Bài tập",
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
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:shrink-0 border-r-2 border-[#7FBBDD] bg-gradient-to-b from-[#E6F5FC] via-[#D6EEFA] to-[#C4E6F6]">
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        {/* User Summary Pill */}
        {me && (
          <Link
            to="/profile"
            className="block rounded-2xl p-3.5 card-solar-tint shadow-sm transition-transform hover:-translate-y-0.5"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-tr from-[#F58B05] to-[#FFC22F] font-mm-display text-sm font-black text-[#1A1000] shadow">
                {me.full_name ? me.full_name.charAt(0).toUpperCase() : "U"}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mm-ui text-sm font-bold text-[#0F2236]">
                  {me.full_name}
                </p>
                <p className="truncate font-mm-data text-[11px] font-semibold text-[#7A4100]">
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
          <p className="px-3 mb-2 font-mm-ui text-[11px] font-bold uppercase tracking-wider text-[#4A5F75]">
            Điều hướng chính
          </p>
          <nav className="space-y-1">
            <Link
              to="/courses"
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-mm-ui text-sm transition-all ${
                isGlobalCourses
                  ? "sidebar-active-solar shadow-sm"
                  : "font-medium text-[#4A5F75] hover:bg-[#EAF6FA] hover:text-[#0F2236]"
              }`}
            >
              <LayoutDashboard
                className={`h-4 w-4 ${isGlobalCourses ? "text-[#F58B05]" : "text-[#7FBBDD]"}`}
              />
              <span>Môn học của tôi</span>
            </Link>

            <Link
              to="/profile"
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-mm-ui text-sm transition-all ${
                isProfile
                  ? "sidebar-active-solar shadow-sm"
                  : "font-medium text-[#4A5F75] hover:bg-[#EAF6FA] hover:text-[#0F2236]"
              }`}
            >
              <User
                className={`h-4 w-4 ${isProfile ? "text-[#F58B05]" : "text-[#7FBBDD]"}`}
              />
              <span>Hồ sơ cá nhân</span>
            </Link>
          </nav>
        </div>

        {/* Course Context Navigation */}
        {currentCourseId && (
          <div>
            <div className="px-3 mb-2 flex items-center justify-between">
              <p className="font-mm-ui text-[11px] font-bold uppercase tracking-wider text-[#4A5F75]">
                Không gian môn học
              </p>
              <span className="rounded-full bg-[#C4E9F2] px-2 py-0.5 text-[10px] font-bold text-[#0F2236]">
                {isInstructorInCourse ? "Giảng viên" : "Sinh viên"}
              </span>
            </div>
            {activeCourseName && (
              <p className="px-3 mb-2.5 truncate font-mm-display text-xs font-bold text-[#0F2236]">
                {activeCourseName}
              </p>
            )}
            <nav className="space-y-1">
              {courseNavItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 font-mm-ui text-sm transition-all ${
                      item.active
                        ? "sidebar-active-solar shadow-sm"
                        : "font-medium text-[#4A5F75] hover:bg-[#EAF6FA] hover:text-[#0F2236]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        item.active ? "text-[#F58B05]" : "text-[#7FBBDD]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* Bottom Academic Tip Card */}
      <div className="p-3.5 border-t border-[rgba(127,187,221,0.4)]">
        <div className="rounded-2xl bg-[#FFFBEB] border border-[#FFC22F]/60 p-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[#7A4100]">
            <Sparkles className="h-3.5 w-3.5 text-[#F58B05]" />
            <span>Trợ lý Học vụ ADLAS</span>
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-[#4A5F75]">
            Cập nhật đúng MSSV trong Hồ sơ cá nhân để đồng bộ kết quả kiểm tra và bảng điểm.
          </p>
        </div>
      </div>
    </aside>
  );
};
