// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Lock,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Unlock,
  UserPlus,
  Users,
} from "lucide-react";
import { Badge, Button, Card } from "../../../components/ui";
import { SystemAuthService } from "../../../services/systemAuthService";
import { PaginatedUsersResponse, User, UserSession } from "../../../types/system";
import { CreateUserModal } from "../components/CreateUserModal";
import { RevokeSessionModal } from "../components/RevokeSessionModal";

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
  const [selectedSessionForRevoke, setSelectedSessionForRevoke] =
    useState<UserSession | null>(null);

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
    const action = user.is_active ? "deactivate" : "activate";
    const confirmMessage = user.is_active
      ? `Are you sure you want to deactivate account '${user.full_name}'?`
      : `Activate account '${user.full_name}'?`;

    if (!window.confirm(confirmMessage)) return;

    try {
      await SystemAuthService.updateUserStatus(user.id, {
        is_active: !user.is_active,
        reason: `Administrator status toggle to ${action}`,
      });
      showNotification(
        "success",
        `User ${user.user_code} has been successfully ${action}d.`
      );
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
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="w-6 h-6 text-sky-link shrink-0" aria-hidden="true" />
            <h1 className="font-display text-2xl font-bold text-ink tracking-tight">
              Identity &amp; Session Admin
            </h1>
          </div>
          <p className="text-sm text-ink-secondary mt-1">
            Platform-level identity provisioning, role governance, and real-time session
            revocation (Use Case T1-A-M0-01).
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            leftIcon={
              <RefreshCw
                className={`w-4 h-4 ${
                  isLoadingUsers || isLoadingSessions ? "animate-spin" : ""
                }`}
              />
            }
            onClick={() => (activeTab === "users" ? loadUsers() : loadSessions())}
          >
            Refresh
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<UserPlus className="w-4 h-4" />}
            onClick={() => setIsCreateModalOpen(true)}
          >
            Create Identity
          </Button>
        </div>
      </div>

      {/* Alert / Notification Banner */}
      {notification && (
        <div
          role={notification.type === "error" ? "alert" : "status"}
          aria-live="polite"
          className={`flex items-center gap-3 p-4 rounded-[var(--radius-md)] border text-sm ${
            notification.type === "success"
              ? "bg-semantic-success-bg border-[var(--status-success-border)] text-semantic-success"
              : "bg-semantic-danger-bg border-[var(--status-danger-border)] text-semantic-danger"
          }`}
        >
          {notification.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
          )}
          <span className="font-medium">{notification.message}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-[var(--border-subtle)]">
        <button
          type="button"
          onClick={() => setActiveTab("users")}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === "users"
              ? "border-solar text-ink"
              : "border-transparent text-ink-secondary hover:text-ink hover:border-[var(--border-default)]"
          }`}
        >
          <Users className="w-4 h-4" aria-hidden="true" />
          <span>User Accounts &amp; RBAC</span>
          <span className="ml-1 px-2 py-0.5 text-xs bg-sky-mist text-ink rounded-pill font-mono tabular-nums font-semibold">
            {usersData.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("sessions")}
          className={`inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === "sessions"
              ? "border-solar text-ink"
              : "border-transparent text-ink-secondary hover:text-ink hover:border-[var(--border-default)]"
          }`}
        >
          <ShieldAlert className="w-4 h-4" aria-hidden="true" />
          <span>Active Sessions &amp; Threat Monitor</span>
          <span className="ml-1 px-2 py-0.5 text-xs bg-sky-mist text-ink rounded-pill font-mono tabular-nums font-semibold">
            {sessions.length}
          </span>
        </button>
      </div>

      {/* Tab 1: Users Table */}
      {activeTab === "users" && (
        <Card
          padding="none"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs overflow-hidden"
        >
          {/* Filters Bar */}
          <div className="p-4 border-b border-[var(--border-subtle)] bg-sky-whisper flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search
                className="w-4 h-4 text-ink-muted absolute left-3.5 top-3"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Tìm kiếm mã, tên, email…"
                className="w-full pl-10 pr-4 py-2 text-sm bg-canvas border border-[var(--border-default)] rounded-[var(--radius-md)] text-ink placeholder:text-ink-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              />
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              <select
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-3 py-2 text-sm bg-canvas border border-[var(--border-default)] rounded-[var(--radius-md)] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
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
                className="px-3 py-2 text-sm bg-canvas border border-[var(--border-default)] rounded-[var(--radius-md)] text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              >
                <option value="">Tất cả Trạng thái</option>
                <option value="true">Chỉ Hoạt động</option>
                <option value="false">Locked Only</option>
              </select>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-sky-whisper text-ink-secondary text-xs uppercase tracking-wider font-semibold border-b border-[var(--border-default)]">
                <tr>
                  <th className="px-6 py-3.5">Thông tin Người dùng</th>
                  <th className="px-6 py-3.5">System Role</th>
                  <th className="px-6 py-3.5">Trạng thái</th>
                  <th className="px-6 py-3.5">Created At</th>
                  <th className="px-6 py-3.5 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-canvas">
                {isLoadingUsers ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-ink-secondary"
                    >
                      Loading user records…
                    </td>
                  </tr>
                ) : usersData.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-12 text-center text-ink-secondary"
                    >
                      No user accounts found matching current criteria.
                    </td>
                  </tr>
                ) : (
                  usersData.items.map((user) => (
                    <tr
                      key={user.id}
                      className="hover:bg-sky-whisper transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-ink">
                            {user.full_name}
                          </span>
                          <span className="text-xs text-ink-secondary">
                            {user.email}
                          </span>
                          <span
                            className="font-mono text-xs text-ink-muted mt-0.5"
                            translate="no"
                          >
                            {user.user_code}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={
                            user.system_role === "ADMIN" ? "info" : "neutral"
                          }
                        >
                          {user.system_role}
                        </Badge>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={user.is_active ? "success" : "danger"}>
                          {user.is_active ? "ACTIVE" : "LOCKED"}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-xs text-ink-secondary font-mono tabular-nums">
                        {new Date(user.created_at).toLocaleDateString()}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleUserStatus(user)}
                          title={user.is_active ? "Lock user" : "Unlock user"}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-semibold border transition-opacity hover:opacity-90 ${
                            user.is_active
                              ? "text-semantic-danger bg-semantic-danger-bg border-[var(--status-danger-border)]"
                              : "text-semantic-success bg-semantic-success-bg border-[var(--status-success-border)]"
                          }`}
                        >
                          {user.is_active ? (
                            <>
                              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                              Lock
                            </>
                          ) : (
                            <>
                              <Unlock className="w-3.5 h-3.5" aria-hidden="true" />
                              Unlock
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-6 py-3.5 bg-sky-whisper border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-ink-secondary">
            <span className="font-mono tabular-nums">
              Showing {usersData.items.length} of {usersData.total} records (Page{" "}
              {usersData.page} of {usersData.total_pages})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1 || isLoadingUsers}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= usersData.total_pages || isLoadingUsers}
                onClick={() => setCurrentPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Tab 2: Sessions Table */}
      {activeTab === "sessions" && (
        <Card
          padding="none"
          className="rounded-[var(--radius-lg)] border-[var(--border-default)] shadow-xs overflow-hidden"
        >
          <div className="p-4 border-b border-[var(--border-subtle)] bg-sky-whisper">
            <p className="text-xs text-ink-secondary">
              Live token sessions issued by Auth Engine. Forced revocation sends instant
              invalidation signal to Gateway edge proxies (Rule BR-SYS-02).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-sky-whisper text-ink-secondary text-xs uppercase tracking-wider font-semibold border-b border-[var(--border-default)]">
                <tr>
                  <th className="px-6 py-3.5">Session / User</th>
                  <th className="px-6 py-3.5">Client IP</th>
                  <th className="px-6 py-3.5">User Agent</th>
                  <th className="px-6 py-3.5">Issued At</th>
                  <th className="px-6 py-3.5">Trạng thái</th>
                  <th className="px-6 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-canvas">
                {isLoadingSessions ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-ink-secondary"
                    >
                      Scanning active session table…
                    </td>
                  </tr>
                ) : sessions.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-12 text-center text-ink-secondary"
                    >
                      No active unexpired sessions are currently recorded.
                    </td>
                  </tr>
                ) : (
                  sessions.map((sess) => (
                    <tr
                      key={sess.session_id}
                      className="hover:bg-sky-whisper transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-ink">
                            {sess.full_name}
                          </span>
                          <span className="text-xs text-ink-secondary">
                            {sess.email}
                          </span>
                          <span
                            className="font-mono text-xs text-ink-muted mt-0.5"
                            translate="no"
                          >
                            {sess.session_id.slice(0, 16)}…
                          </span>
                        </div>
                      </td>
                      <td
                        className="px-6 py-4 font-mono tabular-nums text-xs text-ink"
                        translate="no"
                      >
                        {sess.ip_address}
                      </td>
                      <td className="px-6 py-4 text-xs text-ink-secondary max-w-xs truncate">
                        {sess.user_agent}
                      </td>
                      <td className="px-6 py-4 text-xs text-ink-secondary font-mono tabular-nums">
                        {new Date(sess.issued_at).toLocaleString()}
                      </td>
                      <td className="px-6 py-4">
                        <Badge
                          variant={sess.status === "ACTIVE" ? "success" : "danger"}
                        >
                          {sess.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        {sess.status === "ACTIVE" && (
                          <button
                            type="button"
                            onClick={() => setSelectedSessionForRevoke(sess)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill text-xs font-semibold text-semantic-danger bg-semantic-danger-bg border border-[var(--status-danger-border)] hover:opacity-90 transition-opacity"
                          >
                            <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />
                            Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Modals */}
      <CreateUserModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => {
          showNotification("success", "New user identity created successfully.");
          loadUsers();
        }}
      />

      <RevokeSessionModal
        session={selectedSessionForRevoke}
        isOpen={Boolean(selectedSessionForRevoke)}
        onClose={() => setSelectedSessionForRevoke(null)}
        onSuccess={() => {
          showNotification(
            "success",
            "Session revoked successfully and blacklisted."
          );
          loadSessions();
        }}
      />
    </div>
  );
};
