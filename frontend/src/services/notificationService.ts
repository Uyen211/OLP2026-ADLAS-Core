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

/* Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track */
/* SPDX-License-Identifier: MIT */

import { httpRequest } from "./httpClient";

export interface UserNotification {
  id: string;
  event_type: string;
  title: string;
  body: string;
  target_type?: string | null;
  target_id?: string | null;
  target_url?: string | null;
  occurred_at: string;
  read_at?: string | null;
}

export interface NotificationFeed {
  items: UserNotification[];
  unread_count: number;
}

export interface DashboardTask {
  id: string;
  course_id: string;
  course_name: string;
  kind: "ASSIGNMENT" | "VIVA" | "SUBMISSION_REVIEW" | "GROUP_REQUEST" | "QUIZ";
  title: string;
  body: string;
  due_at: string | null;
  state: "OVERDUE" | "UPCOMING" | "PENDING";
  target_url: string;
}

export interface DashboardTasksResponse {
  role: "STUDENT" | "INSTRUCTOR" | "MIXED" | "NONE";
  generated_at: string;
  items: DashboardTask[];
}

export const notificationService = {
  list(): Promise<NotificationFeed> {
    return httpRequest<NotificationFeed>("/notifications?limit=30");
  },
  markRead(id: string): Promise<UserNotification> {
    return httpRequest<UserNotification>(`/notifications/${id}/read`, { method: "PATCH" });
  },
  markAllRead(): Promise<void> {
    return httpRequest<void>("/notifications/read-all", { method: "POST" });
  },
  dashboardTasks(): Promise<DashboardTasksResponse> {
    return httpRequest<DashboardTasksResponse>("/dashboard/tasks?limit=20");
  },
};
