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

import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  GraduationCap,
  LogOut,
  ShieldCheck,
  UserCog,
} from "lucide-react";
import { useAuthStore } from "../../stores/authStore";
import { Badge } from "../ui/Badge";

export interface ProfileMenuButtonProps {
  roleLabel: string;
  isAdmin: boolean;
  onLogout: () => void;
}

export const ProfileMenuButton: React.FC<ProfileMenuButtonProps> = ({
  roleLabel,
  isAdmin,
  onLogout,
}) => {
  const me = useAuthStore((s) => s.me);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setOpen(true);
  };

  const handleMouseLeave = () => {
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 180);
  };

  const initials = me?.full_name
    ? me.full_name
        .trim()
        .split(/\s+/)
        .slice(-2)
        .map((part) => part[0])
        .join("")
        .toUpperCase()
    : null;

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Mở menu hồ sơ cá nhân"
        title="Tài khoản & Cài đặt cá nhân"
        className={`inline-flex h-10 w-10 items-center justify-center rounded-full border font-display text-xs font-bold transition-all duration-200 ${
          open
            ? "bg-[#0284C7] text-white border-[#0284C7] shadow-[0_6px_18px_-6px_rgba(2,132,199,0.5)]"
            : "bg-gradient-to-br from-[#E0F2FE] to-white text-[#0369A1] border-white/95 shadow-xs hover:border-[#7DD3FC] hover:shadow-[0_6px_16px_-6px_rgba(2,132,199,0.3)]"
        }`}
      >
        {initials || <GraduationCap className="w-4 h-4" aria-hidden="true" />}
      </button>

      {open && (
        <div className="absolute right-0 z-50 pt-2">
          <div
            role="menu"
            aria-label="Tài khoản cá nhân"
            className="animate-popover-in w-[min(19rem,calc(100vw-2rem))] overflow-hidden rounded-[20px] bg-white/95 backdrop-blur-xl border border-[rgba(15,23,42,0.1)] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.2)]"
          >
            {/* User Identity Header */}
            <div className="px-4 py-4 border-b border-[rgba(15,23,42,0.08)] bg-white space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-[#E0F2FE] border border-[#BAE6FD] text-[#0369A1] font-display text-sm font-bold flex items-center justify-center shrink-0">
                  {initials || <GraduationCap className="w-5 h-5" aria-hidden="true" />}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-[#0F172A] truncate">
                    {me?.full_name || "Người dùng"}
                  </p>
                  <p className="text-xs font-mono text-[#64748B] truncate">
                    {me?.email || "—"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="primary">{roleLabel}</Badge>
                {me?.user_code && (
                  <Badge variant="neutral" className="font-mono tabular-nums">
                    {me.user_code}
                  </Badge>
                )}
              </div>
            </div>

            {/* Menu Items */}
            <div className="p-2 space-y-1">
              <Link
                to="/profile"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm font-semibold text-[#334155] hover:bg-white/85 hover:text-[#0284C7] transition-colors"
              >
                <UserCog className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                <span>Hồ sơ &amp; Định danh</span>
              </Link>

              <Link
                to="/courses"
                role="menuitem"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm font-semibold text-[#334155] hover:bg-white/85 hover:text-[#0284C7] transition-colors"
              >
                <BookOpen className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                <span>Khóa học của tôi</span>
              </Link>

              {isAdmin && (
                <Link
                  to="/admin/identity"
                  role="menuitem"
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm font-semibold text-[#334155] hover:bg-white/85 hover:text-[#0284C7] transition-colors"
                >
                  <ShieldCheck className="w-4 h-4 text-[#2E7D5B]" aria-hidden="true" />
                  <span>Cổng Quản trị Hệ thống</span>
                </Link>
              )}
            </div>

            {/* Logout */}
            <div className="p-2 border-t border-[rgba(15,23,42,0.08)] bg-[#F8FAFC]/90">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-[12px] text-sm font-semibold text-[#C83246] hover:bg-[#FFF1F2]/90 transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
