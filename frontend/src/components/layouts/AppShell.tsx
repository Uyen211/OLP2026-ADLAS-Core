// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ChevronRight,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { AdlasLogo } from "../ui/AdlasLogo";
import { useCourseContextStore } from "../../stores/courseContextStore";
import { authService } from "../../services/authService";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { NotificationsButton } from "../../apps/main-app/layouts/NotificationsButton";
import { CourseContextSwitcher } from "../../apps/main-app/layouts/CourseContextSwitcher";
import { buildAppShellNavGroups, type NavGroup, type NavItem } from "./appShellNav";
import { HelpDrawer, HelpTriggerButton } from "./HelpDrawer";
import { GuideSpotlightOverlay } from "./GuideSpotlightOverlay";
import { ProfileMenuButton } from "./ProfileMenuButton";
import { AppFooter } from "./AppFooter";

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
  fullWidth?: boolean;
  hideSidebar?: boolean;
}

export const SidebarCollapseContext = React.createContext<(collapsed: boolean) => void>(() => {});

export const AppShell: React.FC<AppShellProps> = ({
  children,
  breadcrumbs = [],
  courseTitle: _courseTitle,
  courseCode: _courseCode,
  isInstructorOverride,
  fullWidth = false,
  hideSidebar = false,
}) => {
  const { courseId } = useParams<{ courseId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [temporarilyCollapsed, setTemporarilyCollapsed] = useState(false);
  const [preferredCollapse, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("adlas-sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  const sidebarCollapsed = preferredCollapse || temporarilyCollapsed;
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("adlas-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [loggingOut, setLoggingOut] = useState(false);

  const me = useAuthStore((s) => s.me);
  const clearSession = useAuthStore((s) => s.clearSession);

  const activeCourseId = useCourseContextStore((s) => s.activeCourseId);
  const activeRole = useCourseContextStore((s) => s.activeRole);
  const clearActiveCourse = useCourseContextStore((s) => s.clearActiveCourse);

  const isAdmin =
    me?.system_role === "SYSTEM_ADMIN" ||
    me?.system_role === "ADMIN" ||
    me?.landing === "ADMIN_CONSOLE";

  const isCourseInstructor = useMemo(() => {
    if (isInstructorOverride !== undefined) return isInstructorOverride;
    if (courseId && me?.course_roles) {
      const claim = me.course_roles.find((c) => c.course_id === courseId);
      if (claim) return claim.role === "INSTRUCTOR" || claim.role === "TA";
    }
    if (courseId && activeCourseId === courseId && activeRole) {
      return activeRole === "INSTRUCTOR" || activeRole === "TA";
    }
    return isAdmin;
  }, [isInstructorOverride, activeCourseId, activeRole, courseId, me, isAdmin]);

  const roleLabel = isAdmin
    ? "Quản trị viên"
    : isCourseInstructor
    ? "Giảng viên"
    : "Sinh viên";

  const navGroups: NavGroup[] = useMemo(
    () => buildAppShellNavGroups(courseId, isCourseInstructor, isAdmin),
    [courseId, isCourseInstructor, isAdmin]
  );

  const isNavActive = (item: NavItem) => {
    const isMaterialQuery =
      Boolean(courseId) &&
      location.pathname === `/courses/${courseId}` &&
      (location.search.includes("tab=materials") || location.search.includes("tutorMaterial"));
    const isAssignmentsQuery =
      Boolean(courseId) &&
      location.pathname === `/courses/${courseId}` &&
      location.search.includes("tab=assignments");
    const isAnnouncementsQuery =
      Boolean(courseId) &&
      location.pathname === `/courses/${courseId}` &&
      location.search.includes("tab=announcements");
    if (courseId && item.to === `/courses/${courseId}?tab=announcements`) return isAnnouncementsQuery;
    if (courseId && item.to === `/courses/${courseId}/materials`) {
      return isMaterialQuery || location.pathname.startsWith(item.to);
    }
    if (courseId && item.to === `/courses/${courseId}/assignments`) {
      return (
        isAssignmentsQuery ||
        location.pathname.startsWith(item.to) ||
        Boolean(item.matchPrefixes?.some((prefix) => location.pathname.startsWith(prefix)))
      );
    }
    if (courseId && item.to === `/courses/${courseId}`) {
      return location.pathname === item.to && !isMaterialQuery && !isAssignmentsQuery && !isAnnouncementsQuery;
    }
    if (location.pathname === item.to) return true;
    if (item.matchPrefixes) return item.matchPrefixes.some((prefix) => location.pathname.startsWith(prefix));
    return location.pathname.startsWith(`${item.to}/`);
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authService.logout();
    } catch {
      // Clear local credentials even if server revocation fails
    } finally {
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
      clearActiveCourse();
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  const renderSidebarContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full glass-surface-2 lg:rounded-[22px] overflow-hidden">
      <div
        className={`flex items-center border-b border-[rgba(2,132,199,0.1)] bg-white/40 ${
          collapsed ? "flex-col justify-center gap-1.5 px-2 py-2.5" : "h-[62px] justify-between px-4"
        }`}
      >
        <Link
          to="/courses"
          className="inline-flex items-center gap-2 text-[#0F172A] hover:opacity-90"
          onClick={() => setMobileMenuOpen(false)}
          title="Trang chủ A!HOC"
        >
          <AdlasLogo size={collapsed ? 24 : 32} darkText={true} compact={collapsed} />
        </Link>
        <button
          type="button"
          className="hidden lg:inline-flex p-1.5 rounded-[10px] text-[#475569] hover:text-[#0284C7] hover:bg-white/75 transition-colors"
          onClick={toggleSidebarCollapse}
          disabled={temporarilyCollapsed}
          aria-label={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
          title={collapsed ? "Mở rộng thanh điều hướng" : "Thu gọn thanh điều hướng"}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[10px] text-[#475569] hover:bg-white/70"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Đóng thanh điều hướng"
          title="Đóng thanh điều hướng"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {courseId && (
        <div className={`py-3 border-b border-[rgba(2,132,199,0.1)] ${collapsed ? "px-2 flex justify-center" : "px-4"}`}>
          <Link
            to="/courses"
            title="Quay lại danh sách môn học"
            onClick={() => {
              clearActiveCourse();
              setMobileMenuOpen(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0284C7] hover:text-[#0369A1]"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {!collapsed && <span>Quay lại danh sách môn</span>}
          </Link>
        </div>
      )}

      <nav className="flex-1 p-2.5 overflow-y-auto scroll-contain" aria-label="Điều hướng chính">
        {navGroups.map((group, groupIdx) => (
          <div
            key={group.id}
            className={groupIdx > 0 ? "mt-3 pt-3 border-t border-[rgba(2,132,199,0.12)]" : ""}
          >
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const active = isNavActive(item);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`relative flex items-center rounded-[13px] text-sm font-semibold transition-all duration-200 ${
                      collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3.5 py-2.5"
                    } ${
                      active
                        ? "bg-white/92 text-[#0284C7] border border-[#BAE6FD]/85 shadow-[0_6px_16px_-6px_rgba(2,132,199,0.22)]"
                        : "text-[#334155] border border-transparent hover:bg-white/60 hover:text-[#0F172A]"
                    }`}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#0284C7]"
                        aria-hidden="true"
                      />
                    )}
                    <span className={active ? "text-[#0284C7]" : "text-[#64748B]"}>
                      {item.icon}
                    </span>
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="relative min-h-screen adlas-canvas-bg text-[#0F172A] flex">
      {/* Subtle Luminous Shinkai × Ghibli Atmospheric Orbs for Genuine Glass Blur Refraction */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="adlas-orb-float absolute -top-24 -left-16 w-[440px] h-[440px] rounded-full bg-[#77BFFF]/28 blur-[88px]" />
        <div className="adlas-orb-float-slow absolute top-[14%] right-[4%] w-[380px] h-[380px] rounded-full bg-[#F1A656]/22 blur-[96px]" />
        <div className="adlas-orb-float absolute bottom-[-10%] left-[34%] w-[420px] h-[420px] rounded-full bg-[#38BDF8]/18 blur-[100px]" />
        <div className="adlas-orb-float-slow absolute bottom-[8%] right-[22%] w-[280px] h-[280px] rounded-full bg-[#3C9D2A]/12 blur-[84px]" />
      </div>

      {/* Desktop Floating Rounded Glass Sidebar */}
      {!hideSidebar && (
        <aside
          className={`relative z-20 hidden lg:block shrink-0 p-3 sticky top-0 h-screen transition-[width] duration-200 ${
            sidebarCollapsed ? "w-[92px]" : "w-[276px]"
          }`}
        >
          {renderSidebarContent(sidebarCollapsed)}
        </aside>
      )}

      {/* Mobile Drawer Sidebar */}
      {!hideSidebar && mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#0F172A]/28 backdrop-blur-[4px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <aside className="w-[272px] h-full shadow-2xl">{renderSidebarContent(false)}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col">
        {/* Floating Rounded Frosted White Sticky TopBar */}
        <div className="sticky top-0 z-30 px-4 sm:px-6 lg:px-8 pt-3">
          <header
            className={`h-[60px] rounded-[18px] glass-surface-2 px-4 sm:px-5 flex items-center justify-between gap-4 mx-auto ${
              hideSidebar && !fullWidth ? "max-w-[1680px] 2xl:max-w-[1840px]" : ""
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              {hideSidebar ? (
                <Link
                  to="/courses"
                  className="inline-flex items-center gap-2 text-[#0F172A] hover:opacity-90 shrink-0 pr-2 border-r border-[rgba(2,132,199,0.14)]"
                >
                  <AdlasLogo size={30} darkText={true} />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden p-2 rounded-[10px] text-[#0F172A] hover:bg-white/75"
                  aria-label="Mở thanh điều hướng"
                >
                  <Menu className="w-5 h-5" />
                </button>
              )}

              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0 overflow-x-auto">
                <Link
                  to="/courses"
                  className="font-medium text-[#64748B] hover:text-[#0F172A] whitespace-nowrap"
                >
                  Trang chủ
                </Link>
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" aria-hidden="true" />
                    {crumb.to ? (
                      <Link
                        to={crumb.to}
                        className="font-medium text-[#64748B] hover:text-[#0F172A] whitespace-nowrap truncate max-w-[200px]"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="font-semibold text-[#0F172A] whitespace-nowrap truncate max-w-[240px]">
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {me && courseId && (
                <div>
                  <CourseContextSwitcher />
                </div>
              )}
              <HelpTriggerButton onClick={() => setHelpOpen(true)} />
              {me && <NotificationsButton />}
              {me && (
                <ProfileMenuButton
                  roleLabel={roleLabel}
                  isAdmin={isAdmin}
                  onLogout={() => setLogoutConfirmOpen(true)}
                />
              )}
            </div>
          </header>
        </div>

        {/* Page Body */}
        <main className={`p-4 sm:p-6 lg:px-8 lg:pt-6 lg:pb-4 w-full mx-auto ${fullWidth ? "max-w-full" : "max-w-[1680px] 2xl:max-w-[1840px]"}`}>
          <SidebarCollapseContext.Provider value={setTemporarilyCollapsed}>
            {children}
          </SidebarCollapseContext.Provider>
        </main>
        <div className="mt-auto">
          <AppFooter />
        </div>
      </div>

      <HelpDrawer isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      <GuideSpotlightOverlay />

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => !loggingOut && setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        title="Xác nhận đăng xuất"
        description="Bạn có chắc chắn muốn đăng xuất khỏi phiên làm việc hiện tại trên A!HOC không?"
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        variant="danger"
        loading={loggingOut}
      />
    </div>
  );
};
