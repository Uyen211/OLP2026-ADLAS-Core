// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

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
  PanelLeftClose,
  PanelLeftOpen,
  Users,
  X,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { AdlasLogo } from "../ui/AdlasLogo";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { HelpDrawer, HelpTriggerButton } from "./HelpDrawer";
import { GuideSpotlightOverlay } from "./GuideSpotlightOverlay";
import { authService } from "../../services/authService";

export interface AdminShellProps {
  children: React.ReactNode;
  activeSection?: string;
}

const ADMIN_NAV_GROUPS = [
  {
    id: "access",
    title: "Định danh & Biên mạng",
    items: [
      {
        id: "identity",
        label: "Người dùng & Phân quyền",
        to: "/admin/identity",
        icon: <Users className="w-4 h-4" />,
      },
      {
        id: "gateway",
        label: "Cổng API & Lưu lượng",
        to: "/admin/gateway",
        icon: <Network className="w-4 h-4" />,
      },
      {
        id: "gradebook-unlocks",
        label: "Mở khóa Sổ điểm",
        to: "/admin/gradebook-unlocks",
        icon: <LockOpen className="w-4 h-4" />,
      },
    ],
  },
  {
    id: "infra",
    title: "Hạ tầng & Dữ liệu",
    items: [
      {
        id: "storage",
        label: "Lưu trữ & Sao lưu",
        to: "/admin/storage",
        icon: <HardDrive className="w-4 h-4" />,
      },
      {
        id: "workflow",
        label: "Hàng đợi & Nhật ký",
        to: "/admin/workflow",
        icon: <Database className="w-4 h-4" />,
      },
      {
        id: "health",
        label: "Sức khỏe Hạ tầng",
        to: "/admin/health",
        icon: <Activity className="w-4 h-4" />,
      },
    ],
  },
];

export const AdminShell: React.FC<AdminShellProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("adlas-admin-sidebar-collapsed") === "1";
    } catch {
      return false;
    }
  });
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const toggleSidebarCollapse = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem("adlas-admin-sidebar-collapsed", next ? "1" : "0");
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const me = useAuthStore((s) => s.me);
  const clearSession = useAuthStore((s) => s.clearSession);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await authService.logout();
    } catch {
      // Clear local session regardless of server response
    } finally {
      setLoggingOut(false);
      setLogoutConfirmOpen(false);
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  const renderSidebar = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-white/85 backdrop-blur-xl border-r border-[rgba(15,23,42,0.07)]">
      <div
        className={`flex items-center border-b border-[rgba(15,23,42,0.07)] ${
          collapsed ? "flex-col justify-center gap-1.5 px-2 py-2.5" : "h-[60px] justify-between px-4"
        }`}
      >
        <div>
          <AdlasLogo size={collapsed ? 22 : 30} darkText={true} compact={collapsed} />
          {!collapsed && (
            <span className="text-[11px] font-medium text-[#64748B] block pl-10 -mt-1">
              Quản trị Hạ tầng Tầng 1
            </span>
          )}
        </div>
        <button
          type="button"
          className="hidden lg:inline-flex p-1.5 rounded-[8px] text-[#475569] hover:text-[#0284C7] hover:bg-[#F1F5F9] transition-colors"
          onClick={toggleSidebarCollapse}
          aria-label={collapsed ? "Mở rộng menu quản trị" : "Thu gọn menu quản trị"}
          title={collapsed ? "Mở rộng menu quản trị" : "Thu gọn menu quản trị"}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[8px] text-[#475569] hover:bg-[#F1F5F9]"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu quản trị"
          title="Đóng menu quản trị"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-2.5 overflow-y-auto scroll-contain" aria-label="Điều hướng quản trị">
        {ADMIN_NAV_GROUPS.map((group, groupIdx) => (
          <div
            key={group.id}
            className={groupIdx > 0 ? "mt-3 pt-3 border-t border-[rgba(15,23,42,0.08)]" : ""}
          >
            {!collapsed && (
              <p className="px-3 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                {group.title}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const active =
                  location.pathname === item.to ||
                  (item.id === "workflow" && location.pathname === "/admin/eventbus") ||
                  (item.id === "identity" && location.pathname === "/admin");
                return (
                  <Link
                    key={item.id}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`relative flex items-center rounded-[10px] text-sm font-semibold transition-colors ${
                      collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3.5 py-2.5"
                    } ${
                      active
                        ? "bg-[#E0F2FE]/75 text-[#0369A1] border border-[#BAE6FD]/70"
                        : "text-[#475569] border border-transparent hover:bg-[#F8FAFC] hover:text-[#0F172A]"
                    }`}
                  >
                    {active && (
                      <span
                        className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#0284C7]"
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

      <div className="p-2.5 border-t border-[rgba(15,23,42,0.07)] bg-white/60 space-y-2">
        <Link
          to="/courses"
          title="Về không gian học tập"
          className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-[9px] text-xs font-semibold text-[#0F172A] bg-white border border-[rgba(15,23,42,0.12)] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Về không gian học tập</span>}
        </Link>
        <button
          type="button"
          title="Đăng xuất khỏi hệ thống"
          onClick={() => setLogoutConfirmOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-2.5 py-2 rounded-[9px] text-xs font-semibold text-[#C83246] bg-[#FFF1F2]/80 border border-[#FECDD3] hover:bg-[#FFE4E6]"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          {!collapsed && <span>Đăng xuất</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen adlas-canvas-bg text-[#0F172A] flex">
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? "w-[88px]" : "w-[268px]"
        }`}
      >
        {renderSidebar(sidebarCollapsed)}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#0F172A]/28 backdrop-blur-[3px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[268px] h-full shadow-2xl">{renderSidebar(false)}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[60px] bg-white/82 backdrop-blur-xl border-b border-[rgba(15,23,42,0.07)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-[10px] text-[#0F172A] hover:bg-[#F1F5F9]"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#0F172A]">
              Cổng Quản trị Kỹ thuật A!HOC
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <HelpTriggerButton onClick={() => setHelpOpen(true)} />
            <span className="hidden sm:inline font-semibold text-[#0F172A]">
              {me?.full_name || "Quản trị viên"}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#E0F2FE]/80 border border-[#BAE6FD] font-semibold text-[#0369A1]">
              {me?.system_role || "ADMIN"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1680px] 2xl:max-w-[1840px] w-full mx-auto">
          {children}
        </main>
      </div>

      <HelpDrawer isOpen={helpOpen} onClose={() => setHelpOpen(false)} />
      <GuideSpotlightOverlay />

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => !loggingOut && setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        title="Xác nhận đăng xuất"
        description="Bạn có chắc chắn muốn đăng xuất khỏi Cổng Quản trị Kỹ thuật A!HOC không?"
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        variant="danger"
        loading={loggingOut}
      />
    </div>
  );
};
