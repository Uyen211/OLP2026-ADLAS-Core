// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Activity,
  ArrowLeft,
  Database,
  HardDrive,
  LockOpen,
  LogOut,
  Menu,
  Network,
  Users,
  X,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { authService } from "../../services/authService";
import { Badge, Button, Dialog } from "../ui";

export interface AdminShellProps {
  children: React.ReactNode;
  activeSection?: string;
}

const ADMIN_NAV = [
  {
    id: "identity",
    label: "Định danh & Phân quyền",
    to: "/admin/identity",
    icon: <Users className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: "gateway",
    label: "Cổng API Gateway",
    to: "/admin/gateway",
    icon: <Network className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: "storage",
    label: "Cơ sở dữ liệu & Lưu trữ",
    to: "/admin/storage",
    icon: <HardDrive className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: "workflow",
    label: "Hàng đợi sự kiện & Tác vụ nền",
    to: "/admin/workflow",
    icon: <Database className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: "health",
    label: "Giám sát & Nhật ký kiểm toán",
    to: "/admin/health",
    icon: <Activity className="w-4 h-4" aria-hidden="true" />,
  },
  {
    id: "gradebook-unlocks",
    label: "Mở khóa Sổ điểm",
    to: "/admin/gradebook-unlocks",
    icon: <LockOpen className="w-4 h-4" aria-hidden="true" />,
  },
];

export const AdminShell: React.FC<AdminShellProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const me = useAuthStore((s) => s.me);
  const clearSession = useAuthStore((s) => s.clearSession);

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Clear local session regardless of server response
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  const sidebar = (
    <div className="flex flex-col h-full bg-sky-mist border-r border-[var(--border-sky)]">
      <div className="h-[var(--topbar-height)] px-5 flex items-center justify-between border-b border-[var(--border-sky)] bg-canvas/85">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-[var(--radius-md)] bg-navy text-navy-on font-display font-bold text-sm flex items-center justify-center"
            translate="no"
          >
            A
          </div>
          <div>
            <span
              className="font-display font-bold text-sm text-ink block leading-none"
              translate="no"
            >
              ADLAS Admin
            </span>
            <span className="text-xs font-medium text-ink-secondary">
              Quản trị Hạ tầng Tầng 1
            </span>
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[var(--radius-sm)] text-ink-secondary hover:bg-sky-ice hover:text-ink transition-colors"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu quản trị"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      <nav
        className="flex-1 p-3 space-y-1 overflow-y-auto scroll-contain"
        aria-label="Điều hướng quản trị"
      >
        {ADMIN_NAV.map((item) => {
          const active =
            location.pathname === item.to ||
            (item.id === "workflow" && location.pathname === "/admin/eventbus") ||
            (item.id === "identity" && location.pathname === "/admin");
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMobileOpen(false);
                navigate(item.to);
              }}
              aria-current={active ? "page" : undefined}
              className={`relative w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-md)] text-left text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2 ${
                active
                  ? "bg-canvas text-ink shadow-xs border border-[var(--border-sky)]"
                  : "text-ink-secondary hover:bg-canvas/75 hover:text-ink border border-transparent"
              }`}
            >
              {active && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-solar"
                  aria-hidden="true"
                />
              )}
              <span className={active ? "text-ink" : "text-sky-link"}>
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[var(--border-sky)] bg-canvas/70 space-y-2">
        <Link
          to="/courses"
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[var(--radius-md)] text-xs font-semibold text-ink bg-canvas border border-[var(--border-default)] hover:bg-sky-whisper transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Về không gian học tập</span>
        </Link>
        <button
          type="button"
          onClick={() => setLogoutModalOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[var(--radius-md)] text-xs font-semibold text-semantic-danger bg-semantic-danger-bg border border-[var(--status-danger-border)] hover:opacity-90 transition-opacity"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đăng xuất quản trị</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-sky-whisper text-ink flex">
      <aside className="hidden lg:block w-[var(--sidebar-width)] shrink-0 sticky top-0 h-screen">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-drawer lg:hidden flex bg-navy/40 backdrop-blur-[2px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[var(--sidebar-width)] h-full shadow-lg">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-sticky h-[var(--topbar-height)] bg-canvas/95 backdrop-blur-sm border-b border-[var(--border-subtle)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-[var(--radius-md)] text-ink hover:bg-sky-mist transition-colors"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <span className="font-display text-sm font-bold text-ink truncate">
              Cổng Quản trị Kỹ thuật ADLAS
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs shrink-0">
            <div className="hidden sm:flex flex-col items-end leading-tight">
              <span className="font-semibold text-ink">
                {me?.full_name || "Quản trị viên"}
              </span>
              {me?.email && (
                <span className="font-mono text-xs text-ink-secondary">
                  {me.email}
                </span>
              )}
            </div>
            <Badge variant="neutral">{me?.system_role || "ADMIN"}</Badge>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>

      <Dialog
        isOpen={logoutModalOpen}
        onClose={() => !loggingOut && setLogoutModalOpen(false)}
        title="Xác nhận đăng xuất quản trị"
        subtitle="Phiên quản trị hệ thống hiện tại sẽ kết thúc."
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
          Bạn có chắc chắn muốn đăng xuất khỏi cổng quản trị ADLAS không?
        </p>
      </Dialog>
    </div>
  );
};
