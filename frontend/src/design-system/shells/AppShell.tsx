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
import { Button, Dialog } from "../../components/ui";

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
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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
    <div className="flex flex-col h-full bg-[var(--color-sky-mist)] border-r border-[var(--border-subtle)]">
      {/* Brand Header */}
      <div className="h-[var(--topbar-height)] px-5 flex items-center justify-between bg-[var(--color-canvas)] border-b border-[var(--border-subtle)]">
        <Link
          to="/courses"
          className="inline-flex items-center gap-2.5 text-[var(--ink-primary)] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            translate="no"
            className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-solar)] text-[var(--ink-on-solar)] font-display font-bold text-sm flex items-center justify-center shadow-[var(--shadow-xs)]"
          >
            A
          </div>
          <div>
            <span
              translate="no"
              className="font-display font-bold text-base tracking-tight block leading-none text-[var(--ink-primary)]"
            >
              ADLAS
            </span>
            <span className="text-[12px] font-medium text-[var(--ink-secondary)]">
              Học tập &amp; Thẩm định
            </span>
          </div>
        </Link>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[var(--radius-md)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng thanh điều hướng"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {/* Course Context Card when inside a course */}
      {courseId && (
        <div className="p-4 border-b border-[var(--border-subtle)] space-y-2.5">
          <Link
            to="/courses"
            onClick={() => {
              clearActiveCourse();
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-sky-link)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Quay lại danh sách môn</span>
          </Link>
          <div className="rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--border-sky)] p-3 space-y-1 shadow-[var(--shadow-xs)]">
            {courseCode && (
              <span
                translate="no"
                className="inline-block px-2 py-0.5 rounded-[var(--radius-sm)] bg-[var(--color-sky-mist)] text-[var(--ink-primary)] font-mono text-xs font-medium"
              >
                {courseCode}
              </span>
            )}
            <p className="text-sm font-semibold text-[var(--ink-primary)] line-clamp-2">
              {courseTitle || activeCourseName || "Không gian môn học"}
            </p>
            <p className="text-xs font-medium text-[var(--ink-secondary)]">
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
        <p className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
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
              className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-md)] text-sm transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                active
                  ? "bg-[var(--color-canvas)] text-[var(--ink-primary)] font-semibold shadow-[var(--shadow-xs)] border border-[var(--border-sky)]"
                  : "text-[var(--ink-primary)] font-medium hover:bg-[var(--color-canvas)]/70"
              }`}
            >
              {active && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--color-solar)]"
                  aria-hidden="true"
                />
              )}
              <span
                className={
                  active ? "text-[var(--ink-solar-text)]" : "text-[var(--ink-secondary)]"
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
      <div className="p-3 border-t border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] space-y-2">
        <Link
          to="/profile"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 p-2 rounded-[var(--radius-md)] hover:bg-[var(--color-canvas)] transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
        >
          <div className="w-9 h-9 rounded-[var(--radius-full)] bg-[var(--color-navy)] text-[var(--ink-on-navy)] flex items-center justify-center text-xs font-semibold shrink-0">
            {me?.full_name ? (
              me.full_name.slice(0, 2).toUpperCase()
            ) : (
              <GraduationCap className="w-4 h-4" aria-hidden="true" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[var(--ink-primary)] truncate">
              {me?.full_name || "Người dùng"}
            </p>
            <p className="text-xs font-mono text-[var(--ink-secondary)] truncate tabular-nums">
              {me?.user_code || me?.email || ""}
            </p>
          </div>
        </Link>
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="btn-tactile w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[var(--radius-md)] text-xs font-semibold text-[var(--status-danger)] bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[var(--color-sky-whisper)] text-[var(--ink-primary)] flex">
      {/* Desktop Fixed Sidebar (260px) */}
      <aside className="hidden lg:block w-[var(--sidebar-width)] shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-[var(--z-drawer)] lg:hidden flex bg-[rgba(15,34,54,0.42)] backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-[var(--sidebar-width)] h-full shadow-[var(--shadow-lg)]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Sticky TopBar (60px, translucent white per DESIGN-CORE.md §9) */}
        <header className="sticky top-0 z-[var(--z-sticky)] h-[var(--topbar-height)] bg-[rgba(255,255,255,0.94)] backdrop-blur-[8px] border-b border-[var(--border-subtle)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-[var(--radius-md)] text-[var(--ink-primary)] hover:bg-[var(--color-sky-mist)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
              aria-label="Mở thanh điều hướng"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>

            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-[13px] min-w-0 overflow-x-auto"
            >
              <Link
                to="/courses"
                className="font-medium text-[var(--ink-secondary)] hover:text-[var(--color-sky-link)] whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
              >
                Trang chủ
              </Link>
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={`${crumb.label}-${idx}`}>
                  <span className="text-[var(--ink-muted)]" aria-hidden="true">
                    /
                  </span>
                  {crumb.to ? (
                    <Link
                      to={crumb.to}
                      className="font-medium text-[var(--ink-secondary)] hover:text-[var(--color-sky-link)] whitespace-nowrap truncate max-w-[200px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="font-semibold text-[var(--ink-primary)] whitespace-nowrap truncate max-w-[240px]">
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
            <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-[var(--radius-pill)] bg-[var(--color-sky-mist)] border border-[var(--border-sky)] text-xs font-semibold text-[var(--ink-primary)]">
              {isAdmin
                ? "Quản trị viên"
                : isCourseInstructor
                ? "Giảng viên"
                : "Sinh viên"}
            </span>
          </div>
        </header>

        {/* Page Body (max-w-[1320px] per DESIGN-CORE.md §4) */}
        <main className="flex-1 px-4 py-6 sm:px-6 lg:py-8 pb-24 lg:pb-10 max-w-[var(--content-max-width)] w-full mx-auto">
          {children}
        </main>

        {/* Mobile Primary Navigation Bar */}
        <nav
          aria-label="Điều hướng nhanh di động"
          className="lg:hidden fixed bottom-0 inset-x-0 z-[var(--z-sticky)] bg-[var(--color-canvas)] border-t border-[var(--border-subtle)] px-2 py-1 flex items-center justify-around"
        >
          {mobileBarItems.map((item) => {
            const active = isNavActive(item);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] min-w-[56px] rounded-[var(--radius-sm)] text-[12px] transition-colors ${
                  active
                    ? "text-[var(--ink-primary)] font-semibold"
                    : "text-[var(--ink-secondary)] font-medium"
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 inset-x-3 h-[2px] rounded-full bg-[var(--color-solar)]"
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
            className="flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 min-h-[44px] min-w-[56px] rounded-[var(--radius-sm)] text-[12px] font-medium text-[var(--ink-secondary)]"
            aria-label="Thêm mục điều hướng"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
            <span>Thêm</span>
          </button>
        </nav>
      </div>

      <Dialog
        isOpen={logoutModalOpen}
        onClose={() => !loggingOut && setLogoutModalOpen(false)}
        title="Xác nhận đăng xuất"
        subtitle="Phiên làm việc hiện tại của bạn sẽ kết thúc."
        maxWidth="sm"
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              disabled={loggingOut}
              onClick={() => setLogoutModalOpen(false)}
            >
              Hủy bỏ
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={loggingOut}
              onClick={async () => {
                setLoggingOut(true);
                try {
                  await handleLogout();
                } finally {
                  setLoggingOut(false);
                  setLogoutModalOpen(false);
                }
              }}
            >
              Đăng xuất
            </Button>
          </>
        }
      >
        <p className="text-sm text-[var(--ink-secondary)]">
          Bạn có chắc chắn muốn đăng xuất khỏi tài khoản{" "}
          <strong className="text-[var(--ink-primary)]">
            {me?.full_name || "hiện tại"}
          </strong>{" "}
          không?
        </p>
      </Dialog>
    </div>
  );
};
