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

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldAlert,
  UserPlus,
  Users,
} from "lucide-react";
import { FrostedPageHeader } from "../../../components/layouts";
import {
  Button,
  ConfirmDialog,
  GlassSegmentedTabs,
  GlassSurfaceCard,
} from "../../../components/ui";
import { SystemAuthService } from "../../../services/systemAuthService";
import { useAuthStore } from "../../../stores/authStore";
import { PaginatedUsersResponse, User, UserSession } from "../../../types/system";
import { ActiveSessionsTable } from "../components/ActiveSessionsTable";
import { CreateUserModal } from "../components/CreateUserModal";
import { RevokeSessionModal } from "../components/RevokeSessionModal";
import { UsersTable } from "../components/UsersTable";

export const UserManagement: React.FC = () => {
  const me = useAuthStore((s) => s.me);
  const [activeTab, setActiveTab] = useState<"users" | "sessions">("users");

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

  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [selectedSessionForRevoke, setSelectedSessionForRevoke] = useState<UserSession | null>(null);
  const [pendingToggleUser, setPendingToggleUser] = useState<User | null>(null);
  const [togglingUser, setTogglingUser] = useState(false);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [notification, setNotification] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const showNotification = (type: "success" | "error", message: string) => {
    setNotification({ type, message });
    window.setTimeout(() => setNotification(null), 5000);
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
      if (err instanceof Error) showNotification("error", err.message);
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
      if (err instanceof Error) showNotification("error", err.message);
    } finally {
      setIsLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "users") void loadUsers();
    else void loadSessions();
  }, [activeTab, loadUsers, loadSessions]);

  const confirmToggleUserStatus = async () => {
    if (!pendingToggleUser) return;
    const actionLabel = pendingToggleUser.is_active ? "tạm khóa" : "kích hoạt";
    setTogglingUser(true);
    try {
      await SystemAuthService.updateUserStatus(pendingToggleUser.id, {
        is_active: !pendingToggleUser.is_active,
        reason: `Quản trị viên ${actionLabel} tài khoản`,
      });
      showNotification(
        "success",
        `Đã ${actionLabel} tài khoản ${pendingToggleUser.user_code || pendingToggleUser.email} thành công.`
      );
      setPendingToggleUser(null);
      void loadUsers();
    } catch (err: unknown) {
      if (err instanceof Error) showNotification("error", err.message);
    } finally {
      setTogglingUser(false);
    }
  };

  return (
    <div className="space-y-6">
      <FrostedPageHeader
        title="Quản trị Định danh & Phiên đăng nhập"
        description="Cấp phát tài khoản, phân quyền vai trò và thu hồi phiên đăng nhập thời gian thực."
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => (activeTab === "users" ? void loadUsers() : void loadSessions())}
              loading={isLoadingUsers || isLoadingSessions}
              leftIcon={<RefreshCw className="w-4 h-4 text-[#0284C7]" />}
            >
              Làm mới
            </Button>
            <Button
              variant="primary"
              onClick={() => setIsCreateModalOpen(true)}
              leftIcon={<UserPlus className="w-4 h-4" />}
            >
              Tạo tài khoản mới...
            </Button>
          </>
        }
      />

      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          className={`flex items-center gap-3 p-4 rounded-[14px] border text-sm ${
            notification.type === "success"
              ? "bg-[#ECFDF5]/92 border-[#A7F3D0] text-[#1E5B42]"
              : "bg-[#FFF1F2]/92 border-[#FECDD3] text-[#9F1239]"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0 text-[#2E7D5B]" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0 text-[#C83246]" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      <GlassSegmentedTabs
        activeId={activeTab}
        onChange={setActiveTab}
        ariaLabel="Phân mục Quản trị Định danh"
        items={[
          {
            id: "users",
            label: "Tài khoản & Phân quyền RBAC",
            badge: usersData.total,
            icon: <Users className="w-4 h-4" />,
          },
          {
            id: "sessions",
            label: "Phiên đăng nhập hoạt động",
            badge: sessions.length,
            icon: <ShieldAlert className="w-4 h-4" />,
          },
        ]}
      />

      {activeTab === "users" && (
        <GlassSurfaceCard variant="solid" padding="none" className="overflow-hidden">
          <div className="p-4 border-b border-[rgba(15,23,42,0.08)] bg-white/60 flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm kiếm mã, tên, email…"
                className="w-full min-h-[40px] pl-10 pr-4 py-2 text-sm bg-white border border-[rgba(15,23,42,0.12)] rounded-[12px] text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20 focus:border-[#0284C7]"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Lọc theo vai trò"
                className="min-h-[40px] px-3 py-2 text-xs font-semibold bg-white border border-[rgba(15,23,42,0.12)] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
              >
                <option value="">Tất cả vai trò</option>
                <option value="ADMIN">Quản trị viên</option>
                <option value="USER">Người dùng</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                aria-label="Lọc theo trạng thái"
                className="min-h-[40px] px-3 py-2 text-xs font-semibold bg-white border border-[rgba(15,23,42,0.12)] rounded-[12px] text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
              >
                <option value="">Tất cả trạng thái</option>
                <option value="true">Đang hoạt động</option>
                <option value="false">Đã khóa</option>
              </select>
            </div>
          </div>

          <UsersTable
            usersData={usersData}
            isLoadingUsers={isLoadingUsers}
            currentPage={currentPage}
            currentUserId={me?.id}
            onPageChange={setCurrentPage}
            onToggleUserStatus={(user) => setPendingToggleUser(user)}
          />
        </GlassSurfaceCard>
      )}

      {activeTab === "sessions" && (
        <ActiveSessionsTable
          sessions={sessions}
          isLoading={isLoadingSessions}
          onSelectRevoke={setSelectedSessionForRevoke}
        />
      )}

      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          showNotification("success", "Đã tạo tài khoản người dùng mới thành công.");
          void loadUsers();
        }}
      />

      <RevokeSessionModal
        session={selectedSessionForRevoke}
        isOpen={Boolean(selectedSessionForRevoke)}
        onClose={() => setSelectedSessionForRevoke(null)}
        onSuccess={() => {
          showNotification("success", "Đã thu hồi phiên đăng nhập thành công.");
          void loadSessions();
        }}
      />

      <ConfirmDialog
        isOpen={Boolean(pendingToggleUser)}
        onClose={() => !togglingUser && setPendingToggleUser(null)}
        onConfirm={confirmToggleUserStatus}
        title={pendingToggleUser?.is_active ? "Tạm khóa tài khoản?" : "Kích hoạt lại tài khoản?"}
        description={
          pendingToggleUser?.is_active
            ? `Bạn có chắc muốn tạm khóa tài khoản '${pendingToggleUser.full_name}'?`
            : `Kích hoạt lại tài khoản '${pendingToggleUser?.full_name ?? ""}'?`
        }
        confirmLabel={pendingToggleUser?.is_active ? "Tạm khóa" : "Kích hoạt"}
        variant={pendingToggleUser?.is_active ? "danger" : "primary"}
        loading={togglingUser}
      />
    </div>
  );
};
