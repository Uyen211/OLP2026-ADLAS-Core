// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BookOpen, LogOut, Menu, Shield, X } from "lucide-react";
import { authService } from "../../../services/authService";
import { useAuthStore } from "../../../stores/authStore";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import { RoleBadge } from "../components/RoleBadge";
import { showToast } from "../components/Toast";
import { CourseContextSwitcher } from "./CourseContextSwitcher";
import { UserMenuDropdown } from "./UserMenuDropdown";
import { NotificationsButton } from "./NotificationsButton";
import { Button, Dialog } from "../../../components/ui";

export const AppTopNav: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { me, clearSession } = useAuthStore();
  const clearActiveCourse = useCourseContextStore((s) => s.clearActiveCourse);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isCourses = location.pathname.startsWith("/courses");
  const isAdminRoute = location.pathname.startsWith("/admin");

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session even if server token already expired
    } finally {
      clearActiveCourse();
      clearSession();
      showToast("info", "Đã đăng xuất khỏi hệ thống.");
      navigate("/login", { replace: true });
    }
  };

  return (
    <header className="sticky top-0 z-[var(--z-sticky)] border-b border-[var(--color-border)] bg-[var(--color-paper-white)]">
      <div className="mx-auto flex h-[var(--topbar-height)] max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4">
          <Link
            to="/courses"
            onClick={() => clearActiveCourse()}
            className="btn-tactile inline-flex items-center gap-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 rounded-[var(--radius-sm)]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary)] font-display text-sm font-semibold text-[var(--color-on-primary)]">
              A
            </span>
            <span className="font-display text-lg font-semibold tracking-tight text-[var(--color-ink)]">
              ADLAS
            </span>
          </Link>

          <nav className="hidden items-center gap-1.5 md:flex" aria-label="Điều hướng toàn cục">
            <Link
              to="/courses"
              aria-current={isCourses ? "page" : undefined}
              className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-semibold transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                isCourses
                  ? "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] border border-[var(--color-info-border)]"
                  : "text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
              }`}
            >
              <BookOpen className="h-4 w-4" aria-hidden="true" />
              <span>Môn học của tôi</span>
            </Link>
            {me?.system_role === "ADMIN" && (
              <Link
                to="/admin"
                aria-current={isAdminRoute ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-3 py-1.5 text-sm font-semibold transition-colors duration-[var(--duration-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                  isAdminRoute
                    ? "bg-[var(--color-info-bg)] text-[var(--color-cobalt)] border border-[var(--color-info-border)]"
                    : "text-[var(--color-muted-ink)] hover:bg-[var(--color-warm-sand)]/60 hover:text-[var(--color-ink)]"
                }`}
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                <span>Quản trị hệ thống</span>
              </Link>
            )}
          </nav>

          <div className="hidden lg:block">
            <CourseContextSwitcher />
          </div>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <NotificationsButton />
          <UserMenuDropdown />
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <NotificationsButton />
          <button
            type="button"
            aria-label="Mở menu điều hướng"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border-control)] p-2 text-[var(--color-ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-paper-white)] px-4 py-4 md:hidden">
          <div className="space-y-3">
            {me && (
              <Link
                to="/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper)] p-3 transition-colors hover:border-[var(--color-border-control)]"
              >
                <div>
                  <p className="text-sm font-semibold text-[var(--color-ink)]">
                    {me.full_name}
                  </p>
                  <p className="font-mono text-xs text-[var(--color-muted-ink)]">
                    {me.user_code ? `MSSV: ${me.user_code}` : me.email} (Cài đặt tài khoản)
                  </p>
                </div>
                {me.system_role === "ADMIN" && <RoleBadge role="ADMIN" />}
              </Link>
            )}

            <CourseContextSwitcher />

            <div className="flex flex-col gap-1">
              <Link
                to="/courses"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span>Môn học của tôi</span>
              </Link>
              {me?.system_role === "ADMIN" && (
                <Link
                  to="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium text-[var(--color-ink)] hover:bg-[var(--color-warm-sand)]/60"
                >
                  <Shield className="h-4 w-4" aria-hidden="true" />
                  <span>Bảng điều khiển quản trị</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setLogoutModalOpen(true);
                }}
                className="flex items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-sm font-medium text-[var(--color-danger)] hover:bg-[var(--color-danger-bg)]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </div>
      )}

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
          Bạn có chắc chắn muốn đăng xuất khỏi ADLAS không?
        </p>
      </Dialog>
    </header>
  );
};
