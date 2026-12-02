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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react";
import { SystemAuthService } from "../../../services/systemAuthService";
import { PaginatedUsersResponse, User, UserSession } from "../../../types/system";
import { ActiveSessionsTable } from "../components/ActiveSessionsTable";
import { CreateUserModal } from "../components/CreateUserModal";
import { RevokeSessionModal } from "../components/RevokeSessionModal";
import { UsersTable } from "../components/UsersTable";

export const UserManagement: React.FC = () => {
  const [activeTab, setActiveTab] = useState<"users" | "sessions">("users");

  // Users State
  const [usersData, setUsersData] = useState<PaginatedUsersResponse>({
    items: [],
    total: 0,
    page: 1,
    page_size: 20,
    total_pages: 1,
  });
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [currentPage, setCurrentPage] = useState(1);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);

  // Sessions State
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [selectedSessionForRevoke, setSelectedSessionForRevoke] = useState<UserSession | null>(null);

  // Modals & Feedback
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 5000);
  };

  const loadUsers = useCallback(async () => {
    setIsLoadingUsers(true);
    try {
      const data = await SystemAuthService.listUsers({
        query: searchQuery || undefined,
        role: roleFilter || undefined,
        isActive: statusFilter === "" ? undefined : statusFilter === "true",
        page: currentPage,
        pageSize: 20,
      });
      setUsersData(data);
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setIsLoadingUsers(false);
    }
  }, [searchQuery, roleFilter, statusFilter, currentPage]);

  const loadSessions = useCallback(async () => {
    setIsLoadingSessions(true);
    try {
      const data = await SystemAuthService.listActiveSessions();
      setSessions(data);
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "users") {
      loadUsers();
    } else {
      loadSessions();
    }
  }, [activeTab, loadUsers, loadSessions]);

  const handleToggleUserStatus = async (user: User) => {
    const actionLabel = user.is_active ? "tạm khóa" : "kích hoạt";
    const confirmMessage = user.is_active
      ? `Bạn có chắc muốn tạm khóa tài khoản '${user.full_name}'?`
      : `Kích hoạt lại tài khoản '${user.full_name}'?`;

    if (!window.confirm(confirmMessage)) return;

    try {
      await SystemAuthService.updateUserStatus(user.id, {
        is_active: !user.is_active,
        reason: `Quản trị viên ${actionLabel} tài khoản`,
      });
      showNotification("success", `Đã ${actionLabel} tài khoản ${user.user_code || user.email} thành công.`);
      loadUsers();
    } catch (err: unknown) {
      if (err instanceof Error) {
        showNotification("error", err.message);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-blue-600" />
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Quản trị Định danh &amp; Phiên đăng nhập
            </h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Cấp phát tài khoản, phân quyền vai trò và thu hồi phiên đăng nhập thời gian thực (T1-C-M0-01).
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => (activeTab === "users" ? loadUsers() : loadSessions())}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-pill shadow-sm transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${isLoadingUsers || isLoadingSessions ? "animate-spin" : ""}`} />
            Làm mới
          </button>
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-pill shadow-brand transition-all"
          >
            <UserPlus className="w-4 h-4" />
            Tạo tài khoản mới
          </button>
        </div>
      </div>

      {/* Alert / Notification Banner */}
      {notification && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl border text-sm transition-all ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-800"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "users"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <Users className="w-4 h-4" />
          Tài khoản &amp; Phân quyền RBAC
          <span className="ml-1.5 px-2 py-0.5 text-xs bg-slate-100 rounded-full font-semibold">
            {usersData.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sessions")}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "sessions"
              ? "border-blue-600 text-blue-600"
              : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
          }`}
        >
          <ShieldAlert className="w-4 h-4" />
          Phiên đăng nhập đang hoạt động
          <span className="ml-1.5 px-2 py-0.5 text-xs bg-slate-100 rounded-full font-semibold">
            {sessions.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Users Table */}
      {activeTab === "users" && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-card overflow-hidden">
          {/* Filters Bar */}
          <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm kiếm mã, tên, email..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-700"
              >
                <option value="">Tất cả Vai trò</option>
                <option value="ADMIN">Chỉ Quản trị viên</option>
                <option value="USER">Chỉ Người dùng</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all text-slate-700"
              >
                <option value="">Tất cả Trạng thái</option>
                <option value="true">Chỉ Hoạt động</option>
                <option value="false">Chỉ Đã khóa</option>
              </select>
            </div>
          </div>

          <UsersTable
            usersData={usersData}
            isLoadingUsers={isLoadingUsers}
            currentPage={currentPage}
            onPageChange={setCurrentPage}
            onToggleUserStatus={(user) => void handleToggleUserStatus(user)}
          />
        </div>
      )}

      {/* Tab 2: Sessions Table */}
      {activeTab === "sessions" && (
        <ActiveSessionsTable
          sessions={sessions}
          isLoading={isLoadingSessions}
          onSelectRevoke={setSelectedSessionForRevoke}
        />
      )}

      {/* Modals */}
      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          showNotification("success", "Đã tạo tài khoản người dùng mới thành công.");
          loadUsers();
        }}
      />

      <RevokeSessionModal
        session={selectedSessionForRevoke}
        isOpen={Boolean(selectedSessionForRevoke)}
        onClose={() => setSelectedSessionForRevoke(null)}
        onSuccess={() => {
          showNotification("success", "Đã thu hồi phiên đăng nhập thành công.");
          loadSessions();
        }}
      />
    </div>
  );
};
