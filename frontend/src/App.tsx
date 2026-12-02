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

import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { authService } from "./services/authService";
import { useAuthStore } from "./stores/authStore";
import { AdminShell } from "./components/layouts";
import { LoadingState } from "./components/ui";
import { GatewayMonitoring } from "./apps/admin-console/pages/GatewayMonitoring";
import { HealthDashboard } from "./apps/admin-console/pages/HealthDashboard";
import { StorageConfiguration } from "./apps/admin-console/pages/StorageConfiguration";
import { TaskQueueMonitor } from "./apps/admin-console/pages/TaskQueueMonitor";
import { UserManagement } from "./apps/admin-console/pages/UserManagement";
import { GradebookUnlockAdminPage } from "./apps/main-app/pages/gradebook/GradebookUnlockAdminPage";

export const App: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { accessToken, setMe, clearSession } = useAuthStore();
  const [checkingAdmin, setCheckingAdmin] = useState(true);

  const rawMenu = location.pathname.replace(/^\/admin\/?/, "").split("/")[0] || "identity";
  const activeMenu = rawMenu === "eventbus" ? "workflow" : rawMenu;

  useEffect(() => {
    if (!accessToken) {
      navigate("/login", { replace: true });
      return;
    }
    authService
      .getMe()
      .then((profile) => {
        if (profile.system_role !== "ADMIN" && profile.system_role !== "SUPER_ADMIN") {
          navigate("/courses", { replace: true });
          return;
        }
        setMe(profile);
        setCheckingAdmin(false);
      })
      .catch(() => {
        clearSession();
        navigate("/login", { replace: true });
      });
  }, [accessToken, clearSession, navigate, setMe]);

  if (checkingAdmin) {
    return (
      <div className="min-h-screen bg-[#F5FBFD] grid place-items-center p-6">
        <div className="w-full max-w-md">
          <LoadingState label="Đang xác minh quyền quản trị hệ thống…" rows={2} />
        </div>
      </div>
    );
  }

  return (
    <AdminShell activeSection={activeMenu}>
      {activeMenu === "identity" && <UserManagement />}
      {activeMenu === "gateway" && <GatewayMonitoring />}
      {activeMenu === "storage" && <StorageConfiguration />}
      {activeMenu === "workflow" && <TaskQueueMonitor />}
      {activeMenu === "health" && <HealthDashboard />}
      {activeMenu === "gradebook-unlocks" && <GradebookUnlockAdminPage />}
    </AdminShell>
  );
};
