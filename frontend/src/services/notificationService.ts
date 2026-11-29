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
};
