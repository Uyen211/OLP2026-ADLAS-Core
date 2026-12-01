/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  LogOut,
  User,
  BookOpen,
  Sparkles,
} from "lucide-react";
import { authService } from "../../../services/authService";
import { useAuthStore } from "../../../stores/authStore";
import { useCourseContextStore } from "../../../stores/courseContextStore";
import { showToast } from "../components/Toast";
import { Button, Dialog } from "../../../components/ui";

export const UserMenuDropdown: React.FC = () => {
  const navigate = useNavigate();
  const { me, clearSession } = useAuthStore();
  const clearActiveCourse = useCourseContextStore((s) => s.clearActiveCourse);
  const [open, setOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (!me) return null;

  const handleLogout = async () => {
    try {
      await authService.logout();
    } catch {
      // Ignored
    } finally {
      clearActiveCourse();
      clearSession();
      setOpen(false);
      showToast("info", "Đã đăng xuất khỏi hệ thống.");
      navigate("/login", { replace: true });
    }
  };

  const isStudent = me.system_role === "STUDENT" || me.system_role === "USER";

  return (
    <div className="relative" ref={menuRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="btn-tactile flex items-center gap-2.5 rounded-full border-2 border-[rgba(127,187,221,0.55)] bg-white py-1 pl-1.5 pr-3 shadow-sm hover:border-[#F58B05] hover:shadow-md transition-all"
        aria-expanded={open}
      >
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#C4E9F2] text-[#0F2236] font-bold text-sm border border-[#7FBBDD]">
          {me.full_name ? me.full_name.charAt(0).toUpperCase() : <User className="h-4 w-4" />}
        </div>
        <div className="text-left leading-tight hidden sm:block">
          <p className="font-mm-ui text-xs font-bold text-[#0F2236] flex items-center gap-1.5">
            {me.full_name}
          </p>
          <p className="font-mm-data text-[11px] font-semibold text-[#F58B05]">
            {me.user_code ? `${isStudent ? "MSSV" : "Mã"}: ${me.user_code}` : me.email}
          </p>
        </div>
        <ChevronDown className={`h-4 w-4 text-[#7FBBDD] transition-transform duration-200 ${open ? "rotate-180 text-[#F58B05]" : ""}`} />
      </button>

      {/* Dropdown Card */}
      {open && (
        <div className="animate-edu-slide-down absolute right-0 mt-2 w-80 rounded-2xl border-2 border-[rgba(127,187,221,0.6)] bg-white p-3 shadow-2xl z-50">
          {/* Header Solar Banner */}
          <div className="relative rounded-xl bg-gradient-to-br from-[#FFFBEB] to-[#EAF6FA] p-3.5 border border-[#C4E9F2] mb-2">
            <div className="flex items-center gap-3">
              <div className="relative flex h-12 w-12 items-center justify-center rounded-full bg-[#F58B05] text-[#1A1000] font-black text-xl shadow-md border-2 border-[#FFC22F]">
                {me.full_name.charAt(0).toUpperCase()}
                <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#FFC22F] text-[#1A1400] shadow">
                  <Sparkles className="h-3 w-3" />
                </span>
              </div>
              <div className="overflow-hidden">
                <h4 className="font-mm-display text-sm font-bold text-[#0F2236] truncate">
                  {me.full_name}
                </h4>
                <p className="font-mm-data text-xs text-[#4A5F75] truncate">{me.email}</p>
                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                  <span className="rounded-full bg-[#FFC22F] px-2 py-0.5 text-[10px] font-black text-[#1A1400] tracking-wide">
                    {me.user_code ? `${me.user_code}` : "Chưa cập nhật mã"}
                  </span>
                  <span className="rounded-full bg-[#C4E9F2] px-2 py-0.5 text-[10px] font-bold text-[#0F2236] uppercase">
                    {me.system_role === "TEACHER" ? "Giảng viên" : me.system_role === "ADMIN" ? "Quản trị" : "Sinh viên"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Menu Links */}
          <div className="space-y-1">
            <Link
              to="/profile"
              onClick={() => setOpen(false)}
              className="btn-tactile flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-mm-ui text-xs font-bold text-[#0F2236] hover:bg-[#F5FBFD] hover:text-[#F58B05] transition-colors border border-transparent hover:border-[#C4E9F2]"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#C4E9F2]/60 text-[#0F2236]">
                <User className="h-4 w-4 text-[#0F2236]" />
              </div>
              <div>
                <p className="leading-tight">Hồ Sơ Cá Nhân &amp; Định Danh</p>
                <span className="text-[10px] font-normal text-[#4A5F75]">Cập nhật MSSV / Mã GV, họ tên</span>
              </div>
            </Link>

            <Link
              to="/courses"
              onClick={() => setOpen(false)}
              className="btn-tactile flex items-center gap-2.5 rounded-xl px-3 py-2.5 font-mm-ui text-xs font-bold text-[#0F2236] hover:bg-[#F5FBFD] hover:text-[#F58B05] transition-colors border border-transparent hover:border-[#C4E9F2]"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#EAF6FA] text-[#7FBBDD]">
                <BookOpen className="h-4 w-4 text-[#0F2236]" />
              </div>
              <div>
                <p className="leading-tight">Không Gian Môn Học</p>
                <span className="text-[10px] font-normal text-[#4A5F75]">Vào bài tập, phòng thi, đồ án</span>
              </div>
            </Link>
          </div>

          {/* Logout Action */}
          <div className="mt-2 pt-2 border-t border-[rgba(15,34,54,0.1)]">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setLogoutModalOpen(true);
              }}
              className="btn-tactile w-full flex items-center justify-center gap-2 rounded-xl py-2 font-mm-ui text-xs font-bold text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors"
            >
              <LogOut className="h-4 w-4" />
              <span>Đăng xuất tài khoản</span>
            </button>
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
          Bạn có chắc chắn muốn đăng xuất khỏi tài khoản{" "}
          <strong className="text-[var(--ink-primary)]">{me.full_name}</strong> không?
        </p>
      </Dialog>
    </div>
  );
};
