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

import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { notificationService, type UserNotification } from "../../../services/notificationService";

export const NotificationsButton: React.FC = () => {
  const [items, setItems] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedError, setFeedError] = useState(false);

  const refresh = useCallback(async () => {
    setFeedError(false);
    try {
      const feed = await notificationService.list();
      setItems(feed.items);
      setUnreadCount(feed.unread_count);
    } catch {
      // The notification bell is supplementary; a transient feed failure should not block navigation.
      setFeedError(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 90_000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const markRead = async (item: UserNotification) => {
    if (item.read_at) return;
    try {
      const updated = await notificationService.markRead(item.id);
      setItems((rows) => rows.map((row) => row.id === updated.id ? updated : row));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      // Keep the notification visible and unread if the server did not confirm the change.
    }
  };

  const markAllRead = async () => {
    setLoading(true);
    try {
      await notificationService.markAllRead();
      const now = new Date().toISOString();
      setItems((rows) => rows.map((row) => row.read_at ? row : { ...row, read_at: now }));
      setUnreadCount(0);
    } catch {
      setFeedError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative">
      <button type="button" aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ""}`} aria-expanded={open}
        onClick={() => { setOpen((value) => !value); if (!open) void refresh(); }}
        className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 hover:bg-slate-50">
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-5 text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && (
        <div role="dialog" aria-label="Thông báo" className="absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <h2 className="text-sm font-bold text-slate-900">Thông báo</h2>
            <button type="button" onClick={() => void markAllRead()} disabled={loading || unreadCount === 0} className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 disabled:text-slate-400">
              <CheckCheck className="h-3.5 w-3.5" /> Đánh dấu đã đọc
            </button>
          </div>
          {feedError && <div role="alert" className="flex items-center justify-between gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900"><span>Chưa tải được thông báo.</span><button type="button" onClick={() => void refresh()} className="font-bold underline">Thử lại</button></div>}
          <ul className="max-h-[min(70vh,28rem)] overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? <li className="p-6 text-center text-sm text-slate-500">{feedError ? "Kiểm tra kết nối rồi thử tải lại." : "Chưa có thông báo."}</li> : items.map((item) => (
              <li key={item.id} className={item.read_at ? "bg-white" : "bg-blue-50/70"}>
                <Link to={item.target_url || "/courses"} onClick={() => { void markRead(item); setOpen(false); }} className="block px-4 py-3 hover:bg-slate-50">
                  <span className="flex items-start gap-2"><span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.read_at ? "bg-transparent" : "bg-blue-600"}`} />
                    <span className="min-w-0"><span className="block text-sm font-semibold text-slate-900">{item.title}</span><span className="mt-0.5 block text-xs leading-relaxed text-slate-600">{item.body}</span><time className="mt-1 block text-[10px] text-slate-400">{new Date(item.occurred_at).toLocaleString("vi-VN")}</time></span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
