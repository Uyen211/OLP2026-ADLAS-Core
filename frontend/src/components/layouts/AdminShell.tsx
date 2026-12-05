// ADLAS – Interactive Learning and Multi-Dimensional Competency Assessment Platform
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
  Users,
  X,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { AdlasLogo } from "../ui/AdlasLogo";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { authService } from "../../services/authService";

export interface AdminShellProps {
  children: React.ReactNode;
  activeSection?: string;
}

const ADMIN_NAV = [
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
  {
    id: "gradebook-unlocks",
    label: "Mở khóa Sổ điểm",
    to: "/admin/gradebook-unlocks",
    icon: <LockOpen className="w-4 h-4" />,
  },
];

export const AdminShell: React.FC<AdminShellProps> = ({ children }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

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

  const sidebar = (
    <div className="flex flex-col h-full bg-white/85 backdrop-blur-xl border-r border-[rgba(15,23,42,0.07)]">
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-[rgba(15,23,42,0.07)]">
        <div>
          <AdlasLogo size={30} darkText={true} />
          <span className="text-[11px] font-medium text-[#64748B] block pl-10 -mt-1">
            Quản trị Hạ tầng Tầng 1
          </span>
        </div>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[8px] text-[#475569] hover:bg-[#F1F5F9]"
          onClick={() => setMobileOpen(false)}
          aria-label="Đóng menu quản trị"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 p-3 space-y-1 overflow-y-auto scroll-contain" aria-label="Điều hướng quản trị">
        {ADMIN_NAV.map((item) => {
          const active =
            location.pathname === item.to ||
            (item.id === "workflow" && location.pathname === "/admin/eventbus") ||
            (item.id === "identity" && location.pathname === "/admin");
          return (
            <Link
              key={item.id}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-[10px] text-sm font-semibold transition-colors ${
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
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-3 border-t border-[rgba(15,23,42,0.07)] bg-white/60 space-y-2">
        <Link
          to="/courses"
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[9px] text-xs font-semibold text-[#0F172A] bg-white border border-[rgba(15,23,42,0.12)] hover:bg-[#F8FAFC]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Về không gian học tập</span>
        </Link>
        <button
          type="button"
          onClick={() => setLogoutConfirmOpen(true)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[9px] text-xs font-semibold text-[#C83246] bg-[#FFF1F2]/80 border border-[#FECDD3] hover:bg-[#FFE4E6]"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen adlas-canvas-bg text-[#0F172A] flex">
      <aside className="hidden lg:block w-[268px] shrink-0 sticky top-0 h-screen">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#0F172A]/28 backdrop-blur-[3px]"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[268px] h-full shadow-2xl">{sidebar}</aside>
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
              Cổng Quản trị Kỹ thuật ADLAS
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden sm:inline font-semibold text-[#0F172A]">
              {me?.full_name || "Quản trị viên"}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#E0F2FE]/80 border border-[#BAE6FD] font-semibold text-[#0369A1]">
              {me?.system_role || "ADMIN"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ConfirmDialog
        isOpen={logoutConfirmOpen}
        onClose={() => !loggingOut && setLogoutConfirmOpen(false)}
        onConfirm={handleLogout}
        title="Xác nhận đăng xuất"
        description="Bạn có chắc chắn muốn đăng xuất khỏi Cổng Quản trị Kỹ thuật ADLAS không?"
        confirmLabel="Đăng xuất"
        cancelLabel="Ở lại"
        variant="danger"
        loading={loggingOut}
      />
    </div>
  );
};
