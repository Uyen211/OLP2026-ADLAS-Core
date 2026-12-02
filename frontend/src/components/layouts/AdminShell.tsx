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
    <div className="flex flex-col h-full bg-[#EAF6FA] border-r border-[rgba(127,187,221,0.45)]">
      <div className="h-[60px] px-5 flex items-center justify-between border-b border-[rgba(127,187,221,0.4)] bg-white/80">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-[9px] bg-[#0F2236] text-white font-display font-bold text-sm flex items-center justify-center">
            A
          </div>
          <div>
            <span className="font-display font-bold text-sm text-[#0F2236] block leading-none">
              ADLAS Admin
            </span>
            <span className="text-[11px] font-medium text-[#4A5F75]">
              Quản trị Hạ tầng Tầng 1
            </span>
          </div>
        </div>
        <button
          type="button"
          className="lg:hidden p-1.5 rounded-[8px] text-[#4A5F75] hover:bg-[#C4E9F2]"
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
                  ? "bg-[#C4E9F2] text-[#0F2236] shadow-sm"
                  : "text-[#2B4257] hover:bg-white/75 hover:text-[#0F2236]"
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

      <div className="p-3 border-t border-[rgba(127,187,221,0.4)] bg-white/60 space-y-2">
        <Link
          to="/courses"
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[9px] text-xs font-semibold text-[#0F2236] bg-white border border-[rgba(15,34,54,0.16)] hover:bg-[#F5FBFD]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Về không gian học tập</span>
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-[9px] text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[rgba(185,28,28,0.2)] hover:bg-[#FEE2E2]"
        >
          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5FBFD] text-[#0F2236] flex">
      <aside className="hidden lg:block w-[272px] shrink-0 sticky top-0 h-screen">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-[#0F2236]/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileOpen(false);
          }}
        >
          <aside className="w-[272px] h-full shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-[60px] bg-white/95 backdrop-blur-sm border-b border-[rgba(15,34,54,0.1)] px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-[8px] text-[#0F2236] hover:bg-[#EAF6FA]"
              aria-label="Mở menu quản trị"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-[#0F2236]">
              Cổng Quản trị Kỹ thuật ADLAS
            </span>
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden sm:inline font-semibold text-[#0F2236]">
              {me?.full_name || "Quản trị viên"}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-[#EAF6FA] border border-[#7FBBDD]/60 font-semibold text-[#0F2236]">
              {me?.system_role || "ADMIN"}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
