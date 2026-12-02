// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
// SPDX-License-Identifier: MIT

import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileSpreadsheet,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  LibraryBig,
  Menu,
  QrCode,
  Shield,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { useCourseContextStore } from "../../stores/courseContextStore";
import { authService } from "../../services/authService";
import { NotificationsButton } from "../../apps/main-app/layouts/NotificationsButton";

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export interface AppShellProps {
  children: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  courseTitle?: string;
  courseCode?: string;
  isInstructorOverride?: boolean;
}

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  matchPrefixes?: string[];
}

export const AppShell: React.FC<AppShellProps> = ({
  children,
  breadcrumbs = [],
  courseTitle,
  courseCode,
  isInstructorOverride,
}) => {
  const { courseId } = useParams<{ courseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const me = useAuthStore((s) => s.me);
  const clearSession = useAuthStore((s) => s.clearSession);

  const activeCourseName = useCourseContextStore((s) => s.activeCourseName);
  const activeCourseId = useCourseContextStore((s) => s.activeCourseId);
  const activeRole = useCourseContextStore((s) => s.activeRole);
  const clearActiveCourse = useCourseContextStore((s) => s.clearActiveCourse);

  const isAdmin =
    me?.system_role === "SYSTEM_ADMIN" ||
    me?.system_role === "ADMIN" ||
    me?.landing === "ADMIN_CONSOLE";

  const heatmapRole = (activeCourseId === courseId ? activeRole : null)
    ?? me?.course_roles?.find((claim) => claim.course_id === courseId)?.role;

  const isCourseInstructor = useMemo(() => {
    if (isInstructorOverride !== undefined) return isInstructorOverride;
    if (activeRole === "INSTRUCTOR" || activeRole === "TA") return true;
    if (courseId && me?.course_roles) {
      const claim = me.course_roles.find((c) => c.course_id === courseId);
      if (claim && (claim.role === "INSTRUCTOR" || claim.role === "TA")) return true;
    }
    return me?.landing === "TEACHING";
  }, [isInstructorOverride, activeRole, courseId, me]);

  const navItems: NavItem[] = useMemo(() => {
    if (!courseId) {
      const items: NavItem[] = [
        {
          label: "Khóa học của tôi",
          to: "/courses",
          icon: <LayoutDashboard className="w-4 h-4" />,
        },
        {
          label: "Hồ sơ & Định danh",
          to: "/profile",
          icon: <UserCircle className="w-4 h-4" />,
        },
      ];
      if (isAdmin) {
        items.push({
          label: "Cổng Quản trị Kỹ thuật",
          to: "/admin/identity",
          icon: <Shield className="w-4 h-4" />,
        });
      }
      return items;
    }

    const base = `/courses/${courseId}`;
    if (isCourseInstructor) {
      return [
        {
          label: "Tổng quan & Đề cương",
          to: base,
          icon: <BookOpen className="w-4 h-4" />,
        },
        {
          label: "Học liệu & Bài giảng",
          to: `${base}/materials`,
          icon: <LibraryBig className="w-4 h-4" />,
        },
        {
          label: "Thành viên & Nhóm",
          to: `${base}/roster`,
          icon: <Users className="w-4 h-4" />,
        },
        {
          label: "Điểm danh QR/PIN",
          to: `${base}/attendance`,
          icon: <QrCode className="w-4 h-4" />,
        },
        {
          label: "Bài tập & Đồ án",
          to: `${base}/assignments`,
          icon: <FolderKanban className="w-4 h-4" />,
          matchPrefixes: [`${base}/assignments`, "/assignments"],
        },
        {
          label: "Ngân hàng đề & Khảo thí",
          to: `${base}/exams`,
          icon: <ClipboardCheck className="w-4 h-4" />,
          matchPrefixes: [`${base}/exams`, `${base}/question-bank`],
        },
        {
          label: "Sổ điểm & Đánh giá",
          to: `${base}/gradebook`,
          icon: <Award className="w-4 h-4" />,
        },
        {
          label: "Báo cáo Đào tạo",
          to: `${base}/reports`,
          icon: <FileSpreadsheet className="w-4 h-4" />,
        },
        ...(heatmapRole === "INSTRUCTOR" ? [{
          label: "Chẩn đoán Sư phạm",
          to: `${base}/heatmap`,
          icon: <BarChart3 className="w-4 h-4" />,
        }] : []),
      ];
    }

    return [
      {
        label: "Tổng quan & Đề cương",
        to: base,
        icon: <BookOpen className="w-4 h-4" />,
      },
      {
        label: "Học liệu & Bài giảng",
        to: `${base}/materials`,
        icon: <LibraryBig className="w-4 h-4" />,
      },
      {
        label: "Điểm danh của tôi",
        to: `${base}/attendance`,
        icon: <QrCode className="w-4 h-4" />,
      },
      {
        label: "Bài tập & Đồ án",
        to: `${base}/assignments`,
        icon: <FolderKanban className="w-4 h-4" />,
        matchPrefixes: [`${base}/assignments`, "/assignments"],
      },
      {
        label: "Kiểm tra trực tuyến",
        to: `${base}/exams`,
        icon: <ClipboardCheck className="w-4 h-4" />,
        matchPrefixes: [`${base}/exams`],
      },
      {
        label: "Bảng điểm của tôi",
        to: `${base}/my-grades`,
        icon: <BarChart3 className="w-4 h-4" />,
        matchPrefixes: [`${base}/my-grades`, `${base}/grades`],
      },
    ];
  }, [courseId, isCourseInstructor, isAdmin, heatmapRole]);

  const isNavActive = (item: NavItem) => {
    if (courseId && location.pathname === `/courses/${courseId}`) {
      const query = new URLSearchParams(location.search);
      if (query.get("tab") === "materials" || query.has("tutorMaterial")) {
        return item.to === `/courses/${courseId}/materials`;
      }
      if (query.get("tab") === "assignments") {
        return item.to === `/courses/${courseId}/assignments`;
      }
    }
    if (courseId && item.to === `/courses/${courseId}`) {
      return location.pathname === item.to;
    }
    if (location.pathname === item.to) return true;
    if (item.matchPrefixes) {
      return item.matchPrefixes.some((prefix) => location.pathname.startsWith(prefix));
    }
    return location.pathname.startsWith(`${item.to}/`);
  };

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local credentials even if server revocation fails
    } finally {
      clearActiveCourse();
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#EAF6FA] border-r border-[rgba(127,187,221,0.45)]">
      {/* Brand Header */}
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-[rgba(127,187,221,0.4)] bg-white/75">
        <Link
          to="/courses"
          className="inline-flex items-center gap-2.5 text-[#0F2236] hover:opacity-90"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-8 h-8 rounded-[9px] bg-[#0F2236] text-white font-display font-bold text-sm flex items-center justify-center">
            A
          </div>
          <div>
            <span className="font-display font-bold text-base tracking-tight block leading-none">
              ADLAS
            </span>
            <span className="text-[11px] font-medium text-[#4A5F75]">
              Học tập & Thẩm định
            </span>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[8px] text-[#4A5F75] hover:bg-[#C4E9F2]"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng thanh điều hướng"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Course Context Card when inside a course */}
      {courseId && (
        <div className="p-4 border-b border-[rgba(127,187,221,0.4)] space-y-2.5">
          <Link
            to="/courses"
            onClick={() => {
              clearActiveCourse();
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2A6E94] hover:text-[#0F2236]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quay lại danh sách môn</span>
          </Link>
          <div className="rounded-[12px] bg-white border border-[rgba(127,187,221,0.55)] p-3 space-y-1">
            {courseCode && (
              <span className="inline-block px-2 py-0.5 rounded bg-[#EAF6FA] text-[#2A6E94] font-mono text-[11px] font-semibold">
                {courseCode}
              </span>
            )}
            <p className="text-sm font-bold text-[#0F2236] line-clamp-2">
              {courseTitle || activeCourseName || "Không gian môn học"}
            </p>
            <p className="text-[11px] font-medium text-[#4A5F75]">
              Vai trò: {isCourseInstructor ? "Giảng viên / Trợ giảng" : "Sinh viên"}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto scroll-contain" aria-label="Điều hướng chính">
        {navItems.map((item) => {
          const active = isNavActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
              className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-semibold transition-colors duration-150 ${
                active
                  ? "bg-[#C4E9F2] text-[#0F2236] shadow-sm"
                  : "text-[#2B4257] hover:bg-white/70 hover:text-[#0F2236]"
              }`}
            >
              {active && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#F58B05]"
                  aria-hidden="true"
                />
              )}
              <span className={active ? "text-[#0F2236]" : "text-[#2A6E94]"}>
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-[rgba(127,187,221,0.4)] bg-white/60 space-y-2">
        <Link
          to="/profile"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 p-2 rounded-[10px] hover:bg-white transition-colors"
        >
          <div className="w-9 h-9 rounded-full bg-[#0F2236] text-white flex items-center justify-center text-xs font-bold shrink-0">
            {me?.full_name ? me.full_name.slice(0, 2).toUpperCase() : <GraduationCap className="w-4 h-4" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-[#0F2236] truncate">
              {me?.full_name || "Người dùng"}
            </p>
            <p className="text-[11px] font-mono text-[#4A5F75] truncate tabular-nums">
              {me?.user_code || me?.email || ""}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[9px] text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[rgba(185,28,28,0.2)] hover:bg-[#FEE2E2] transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[272px] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#0F2236]/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-[272px] h-full shadow-2xl">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Single TopBar */}
        <header className="sticky top-0 z-30 h-[60px] bg-white/95 backdrop-blur-sm border-b border-[rgba(15,34,54,0.1)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-[8px] text-[#0F2236] hover:bg-[#EAF6FA]"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0 overflow-x-auto">
              <Link
                to="/courses"
                className="font-medium text-[#4A5F75] hover:text-[#0F2236] whitespace-nowrap"
              >
                Trang chủ
              </Link>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  <span className="text-[#7FBBDD]" aria-hidden="true">
                    /
                  </span>
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="font-medium text-[#4A5F75] hover:text-[#0F2236] whitespace-nowrap truncate max-w-[200px]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-semibold text-[#0F2236] whitespace-nowrap truncate max-w-[240px]">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {me && <NotificationsButton />}
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-[#EAF6FA] border border-[#7FBBDD]/60 text-xs font-semibold text-[#0F2236]">
              {isAdmin
                ? "Quản trị viên"
                : isCourseInstructor
                ? "Giảng viên"
                : "Sinh viên"}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
