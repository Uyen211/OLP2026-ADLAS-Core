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

import React from "react";
import { Lock, Unlock } from "lucide-react";
import { Badge } from "../../../components/ui/Badge";
import type { PaginatedUsersResponse, User } from "../../../types/system";

interface UsersTableProps {
  usersData: PaginatedUsersResponse;
  isLoadingUsers: boolean;
  currentPage: number;
  currentUserId?: string;
  onPageChange: (page: number) => void;
  onToggleUserStatus: (user: User) => void;
}

export const UsersTable: React.FC<UsersTableProps> = ({
  usersData,
  isLoadingUsers,
  currentPage,
  currentUserId,
  onPageChange,
  onToggleUserStatus,
}) => {
  const activeAdminCount = usersData.items.filter(
    (u) => u.is_active && (u.system_role === "ADMIN" || u.system_role === "SUPER_ADMIN")
  ).length;
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs uppercase tracking-wider font-semibold border-b border-slate-100">
            <tr>
              <th className="px-6 py-3.5">Thông tin Người dùng</th>
              <th className="px-6 py-3.5">Vai trò Hệ thống</th>
              <th className="px-6 py-3.5">Trạng thái</th>
              <th className="px-6 py-3.5">Ngày tạo</th>
              <th className="px-6 py-3.5 text-right">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoadingUsers ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                  Đang tải danh sách người dùng...
                </td>
              </tr>
            ) : usersData.items.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-12 text-center text-slate-400">
                  Không tìm thấy tài khoản nào phù hợp với bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              usersData.items.map((user) => {
                const isSelf = Boolean(currentUserId && user.id === currentUserId);
                const isLastActiveAdmin =
                  user.is_active &&
                  (user.system_role === "ADMIN" || user.system_role === "SUPER_ADMIN") &&
                  activeAdminCount <= 1;
                const lockDisabled = user.is_active && (isSelf || isLastActiveAdmin);
                const lockTitle = !user.is_active
                  ? "Mở khóa tài khoản"
                  : isSelf
                  ? "Không thể tự khóa tài khoản đang đăng nhập"
                  : isLastActiveAdmin
                  ? "Không thể khóa quản trị viên hoạt động duy nhất"
                  : "Khóa tài khoản";
                return (
                <tr key={user.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-900">{user.full_name}</span>
                      <span className="text-xs text-slate-500">{user.email}</span>
                      <span className="font-mono text-xs text-slate-400 mt-0.5">{user.user_code}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={user.system_role === "ADMIN" ? "primary" : "neutral"}>
                      {user.system_role === "ADMIN" ? "Quản trị viên" : "Người dùng"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4">
                    <Badge variant={user.is_active ? "success" : "danger"}>
                      {user.is_active ? "Đang hoạt động" : "Đã khóa"}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 text-xs text-slate-500 font-mono">
                    {new Date(user.created_at).toLocaleDateString("vi-VN")}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      type="button"
                      disabled={lockDisabled}
                      onClick={() => onToggleUserStatus(user)}
                      title={lockTitle}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-medium border transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        user.is_active
                          ? "text-rose-700 bg-rose-50 border-rose-200 hover:bg-rose-100"
                          : "text-emerald-700 bg-emerald-50 border-emerald-200 hover:bg-emerald-100"
                      }`}
                    >
                      {user.is_active ? (
                        <>
                          <Lock className="w-3.5 h-3.5" />
                          Khóa
                        </>
                      ) : (
                        <>
                          <Unlock className="w-3.5 h-3.5" />
                          Mở khóa
                        </>
                      )}
                    </button>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
        <span>
          Hiển thị {usersData.items.length} / {usersData.total} bản ghi (Trang {usersData.page} / {usersData.total_pages})
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={currentPage <= 1 || isLoadingUsers}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors"
          >
            Trước
          </button>
          <button
            type="button"
            disabled={currentPage >= usersData.total_pages || isLoadingUsers}
            onClick={() => onPageChange(currentPage + 1)}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-40 transition-colors"
          >
            Sau
          </button>
        </div>
      </div>
    </>
  );
};
