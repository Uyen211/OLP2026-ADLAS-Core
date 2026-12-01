// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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
  headerActions?: React.ReactNode;
}

interface NavItem {
  label: string;
  shortLabel?: string;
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
  headerActions,
}) => {
  const { courseId } = useParams<{ courseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const me = useAuthStore((s) => s.me);
  const clearSession = useAuthStore((s) => s.clearSession);

  const activeCourseName = useCourseContextStore((s) => s.activeCourseName);
  const activeRole = useCourseContextStore((s) => s.activeRole);
  const clearActiveCourse = useCourseContextStore((s) => s.clearActiveCourse);

  const isAdmin =
    me?.system_role === "SYSTEM_ADMIN" ||
    me?.system_role === "ADMIN" ||
    me?.landing === "ADMIN_CONSOLE";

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
          shortLabel: "Khóa học",
          to: "/courses",
          icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" />,
        },
        {
          label: "Hồ sơ & Định danh",
          shortLabel: "Hồ sơ",
          to: "/profile",
          icon: <UserCircle className="w-4 h-4" aria-hidden="true" />,
        },
      ];
      if (isAdmin) {
        items.push({
          label: "Cổng Quản trị Kỹ thuật",
          shortLabel: "Quản trị",
          to: "/admin/identity",
          icon: <Shield className="w-4 h-4" aria-hidden="true" />,
        });
      }
      return items;
    }

    const base = `/courses/${courseId}`;
    if (isCourseInstructor) {
      return [
        {
          label: "Tổng quan & Đề cương",
          shortLabel: "Tổng quan",
          to: base,
          icon: <BookOpen className="w-4 h-4" aria-hidden="true" />,
        },
        {
          label: "Thành viên & Nhóm",
          shortLabel: "Lớp học",
          to: `${base}/roster`,
          icon: <Users className="w-4 h-4" aria-hidden="true" />,
        },
        {
          label: "Điểm danh QR/PIN",
          shortLabel: "Điểm danh",
          to: `${base}/attendance`,
          icon: <QrCode className="w-4 h-4" aria-hidden="true" />,
        },
        {
          label: "Bài tập & Đồ án",
          shortLabel: "Bài tập",
          to: `${base}/assignments`,
          icon: <FolderKanban className="w-4 h-4" aria-hidden="true" />,
          matchPrefixes: [`${base}/assignments`, "/assignments"],
        },
        {
          label: "Ngân hàng đề & Khảo thí",
          shortLabel: "Khảo thí",
          to: `${base}/exams`,
          icon: <ClipboardCheck className="w-4 h-4" aria-hidden="true" />,
          matchPrefixes: [`${base}/exams`, `${base}/question-bank`],
        },
        {
          label: "Sổ điểm & Đánh giá",
          shortLabel: "Sổ điểm",
          to: `${base}/gradebook`,
          icon: <Award className="w-4 h-4" aria-hidden="true" />,
        },
        {
          label: "Báo cáo Đào tạo",
          shortLabel: "Báo cáo",
          to: `${base}/reports`,
          icon: <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />,
        },
      ];
    }

    return [
      {
        label: "Tổng quan & Đề cương",
        shortLabel: "Tổng quan",
        to: base,
        icon: <BookOpen className="w-4 h-4" aria-hidden="true" />,
      },
      {
        label: "Điểm danh của tôi",
        shortLabel: "Điểm danh",
        to: `${base}/attendance`,
        icon: <QrCode className="w-4 h-4" aria-hidden="true" />,
      },
      {
        label: "Bài tập & Đồ án",
        shortLabel: "Bài tập",
        to: `${base}/assignments`,
        icon: <FolderKanban className="w-4 h-4" aria-hidden="true" />,
        matchPrefixes: [`${base}/assignments`, "/assignments"],
      },
      {
        label: "Kiểm tra trực tuyến",
        shortLabel: "Kiểm tra",
        to: `${base}/exams`,
        icon: <ClipboardCheck className="w-4 h-4" aria-hidden="true" />,
        matchPrefixes: [`${base}/exams`],
      },
      {
        label: "Bảng điểm của tôi",
        shortLabel: "Điểm số",
        to: `${base}/my-grades`,
        icon: <BarChart3 className="w-4 h-4" aria-hidden="true" />,
        matchPrefixes: [`${base}/my-grades`, `${base}/grades`],
      },
    ];
  }, [courseId, isCourseInstructor, isAdmin]);

  const isNavActive = (item: NavItem) => {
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

  const mobileBarItems = navItems.slice(0, 4);

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--color-paper-white)] border-r border-[var(--color-border)]">
      {/* Brand Header */}
      <div className="h-[var(--topbar-height)] px-5 flex items-center justify-between border-b border-[var(--color-border)]">
        <Link
          to="/courses"
          className="inline-flex items-center gap-2.5 text-[var(--color-ink)] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-primary)] text-[var(--color-on-primary)] font-display font-semibold text-sm flex items-center justify-center">
            A
          </div>
          <div>
            <span className="font-display font-semibold text-base tracking-tight block leading-none text-[var(--color-ink)]">
              ADLAS
            </span>
            <span className="text-[11px] font-medium text-[var(--color-muted-ink)]">
              Học tập &amp; Thẩm định
            </span>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[var(--radius-md)] text-[var(--color-muted-ink)] hover:text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng thanh điều hướng"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Course Context Card when inside a course */}
      {courseId && (
        <div className="p-4 border-b border-[var(--color-border)] space-y-2.5">
          <Link
            to="/courses"
            onClick={() => {
              clearActiveCourse();
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-cobalt)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quay lại danh sách môn</span>
          </Link>
          <div className="rounded-[var(--radius-md)] bg-[var(--color-paper)] border border-[var(--color-border)] p-3 space-y-1">
            {courseCode && (
              <span className="inline-block px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)] text-[var(--color-ink)] font-mono text-[11px] font-medium">
                {courseCode}
              </span>
            )}
            <p className="text-sm font-semibold text-[var(--color-ink)] line-clamp-2">
              {courseTitle || activeCourseName || "Không gian môn học"}
            </p>
            <p className="text-[11px] font-medium text-[var(--color-muted-ink)]">
              Vai trò: {isCourseInstructor ? "Giảng viên / Trợ giảng" : "Sinh viên"}
            </p>
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav
        className="flex-1 p-3 space-y-1 overflow-y-auto scroll-contain"
        aria-label="Điều hướng chính"
      >
        <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-[var(--color-muted-ink)]">
          {courseId ? "Không gian môn học" : "Điều hướng"}
        </p>
        {navItems.map((item) => {
          const active = isNavActive(item);
          return (
            <Link
              key={item.to}
              to={item.to}
              aria-current={active ? "page" : undefined}
              onClick={() => setMobileMenuOpen(false)}
              className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-md)] text-sm font-medium transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                active
                  ? "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] font-semibold"
                  : "text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
              }`}
            >
              {active && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--color-cobalt)]"
                  aria-hidden="true"
                />
              )}
              <span
                className={
                  active ? "text-[var(--color-cobalt)]" : "text-[var(--color-muted-ink)]"
                }
              >
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Bottom User Card */}
      <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-paper)]/60 space-y-2">
        <Link
          to="/profile"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 p-2 rounded-[var(--radius-md)] hover:bg-[var(--color-warm-sand)]/60 transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
        >
          <div className="w-9 h-9 rounded-[var(--radius-full)] bg-[var(--color-ink)] text-[var(--color-paper-white)] flex items-center justify-center text-xs font-semibold shrink-0">
            {me?.full_name ? (
              me.full_name.slice(0, 2).toUpperCase()
            ) : (
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--color-ink)] truncate">
              {me?.full_name || "Người dùng"}
            </p>
            <p className="text-[11px] font-mono text-[var(--color-muted-ink)] truncate tabular-nums">
              {me?.user_code || me?.email || ""}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[var(--radius-md)] text-xs font-semibold text-[var(--color-danger)] bg-[var(--color-danger-bg)] border border-[var(--color-danger-border)] hover:opacity-90 transition-opacity duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-[var(--sidebar-width)] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[var(--z-drawer)] lg:hidden flex bg-[var(--color-ink)]/45"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-[var(--sidebar-width)] h-full shadow-[var(--elevation-2)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky TopBar (z-index: 100) */}
        <header className="sticky top-0 z-[var(--z-sticky)] h-[var(--topbar-height)] bg-[var(--color-paper-white)] border-b border-[var(--color-border)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-[var(--radius-md)] text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-sm min-w-0 overflow-x-auto"
            >
              <Link
                to="/courses"
                className="font-medium text-[var(--color-muted-ink)] hover:text-[var(--color-cobalt)] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
              >
                Trang chủ
              </Link>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  <span className="text-[var(--color-border-control)]" aria-hidden="true">
                    /
                  </span>
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="font-medium text-[var(--color-muted-ink)] hover:text-[var(--color-cobalt)] whitespace-nowrap truncate max-w-[200px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-semibold text-[var(--color-ink)] whitespace-nowrap truncate max-w-[240px]">
                      {crumb.label}
                    </span>
                  )}
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerActions}
            <NotificationsButton />
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-[var(--radius-full)] bg-[var(--color-warm-sand)] border border-[var(--color-border)] text-xs font-semibold text-[var(--color-ink)]">
              {isAdmin
                ? "Quản trị viên"
                : isCourseInstructor
                ? "Giảng viên"
                : "Sinh viên"}
            </span>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Primary Navigation Bar (EXPERIENCE.md §5) */}
        <nav
          aria-label="Điều hướng nhanh di động"
          className="lg:hidden fixed bottom-0 inset-x-0 z-[var(--z-sticky)] bg-[var(--color-paper-white)] border-t border-[var(--color-border)] px-2 py-1 flex items-center justify-around"
        >
          {mobileBarItems.map((item) => {
            const active = isNavActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] min-w-[56px] rounded-[var(--radius-sm)] text-[11px] font-medium transition-colors ${
                  active
                    ? "text-[var(--color-cobalt)] font-semibold"
                    : "text-[var(--color-muted-ink)]"
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-[var(--color-cobalt)]"
                    aria-hidden="true"
                  />
                )}
                {item.icon}
                <span className="truncate max-w-[72px]">{item.shortLabel || item.label}</span>
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] min-w-[56px] rounded-[var(--radius-sm)] text-[11px] font-medium text-[var(--color-muted-ink)]"
            aria-label="Thêm mục điều hướng"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
            <span>Thêm</span>
          </button>
        </nav>
      </div>
    </div>
  );
};
