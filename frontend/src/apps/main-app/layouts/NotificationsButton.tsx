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

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { notificationService, type UserNotification } from "../../../services/notificationService";

export const NotificationsButton: React.FC = () => {
  const [items, setItems] = useState<UserNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedError, setFeedError] = useState(false);
  const closeTimerRef = useRef<number | null>(null);

  const refresh = useCallback(async () => {
    setFeedError(false);
    try {
      const feed = await notificationService.list();
      setItems(feed.items);
      setUnreadCount(feed.unread_count);
    } catch {
      setFeedError(true);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 90_000);
    return () => {
      window.clearInterval(timer);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    if (!open) {
      setOpen(true);
      void refresh();
    }
  };

  const handleMouseLeave = () => {
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 180);
  };

  const markRead = async (item: UserNotification) => {
    if (item.read_at) return;
    try {
      const updated = await notificationService.markRead(item.id);
      setItems((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
      setUnreadCount((count) => Math.max(0, count - 1));
    } catch {
      // Keep unread if server did not confirm
    }
  };

  const markAllRead = async () => {
    setLoading(true);
    try {
      await notificationService.markAllRead();
      const now = new Date().toISOString();
      setItems((rows) => rows.map((row) => (row.read_at ? row : { ...row, read_at: now })));
      setUnreadCount(0);
    } catch {
      setFeedError(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ""}`}
        title={unreadCount ? `Thông báo (${unreadCount} chưa đọc)` : "Trung tâm thông báo"}
        aria-expanded={open}
        onClick={() => {
          setOpen((value) => !value);
          if (!open) void refresh();
        }}
        className={`relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 ${
          open
            ? "bg-[#E0F2FE]/90 border-[#7DD3FC] text-[#0284C7] shadow-[0_6px_18px_-6px_rgba(2,132,199,0.35)]"
            : "bg-white/75 backdrop-blur-md border-white/90 text-[#334155] hover:bg-white hover:border-[#BAE6FD] hover:text-[#0284C7]"
        }`}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-[#C83246] px-1 text-center text-[10px] font-bold leading-5 text-white shadow-sm tabular-nums">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 pt-2">
          <div
            role="dialog"
            aria-label="Thông báo"
            className="animate-popover-in w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-[20px] bg-white/95 backdrop-blur-xl border border-[rgba(15,23,42,0.1)] shadow-[0_20px_50px_-12px_rgba(15,23,42,0.2)]"
          >
            <div className="flex items-center justify-between border-b border-[rgba(15,23,42,0.08)] px-4 py-3.5 bg-white">
              <div className="flex items-center gap-2">
                <h2 className="font-display text-sm font-bold text-[#0F172A]">Thông báo</h2>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-[#E0F2FE] px-2 py-0.5 text-[11px] font-bold text-[#0369A1] tabular-nums">
                    {unreadCount} mới
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => void markAllRead()}
                disabled={loading || unreadCount === 0}
                className="inline-flex items-center gap-1 rounded-[8px] px-2 py-1 text-xs font-semibold text-[#0284C7] hover:bg-[#E0F2FE]/70 disabled:text-[#94A3B8] disabled:hover:bg-transparent transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" /> Đánh dấu đã đọc
              </button>
            </div>

            {feedError && (
              <div
                role="alert"
                className="flex items-center justify-between gap-3 border-b border-[#FDE68A] bg-[#FFFBEB]/90 px-4 py-2 text-xs text-[#926114]"
              >
                <span>Chưa tải được thông báo.</span>
                <button type="button" onClick={() => void refresh()} className="font-bold underline">
                  Thử lại
                </button>
              </div>
            )}

            <ul className="max-h-[min(70vh,26rem)] overflow-y-auto scroll-contain divide-y divide-[rgba(15,23,42,0.06)]">
              {items.length === 0 ? (
                <li className="p-6 text-center text-sm text-[#64748B]">
                  {feedError ? "Kiểm tra kết nối rồi thử tải lại." : "Chưa có thông báo mới."}
                </li>
              ) : (
                items.map((item) => (
                  <li
                    key={item.id}
                    className={item.read_at ? "bg-white/40" : "bg-[#E0F2FE]/45"}
                  >
                    <Link
                      to={item.target_url || "/courses"}
                      onClick={() => {
                        void markRead(item);
                        setOpen(false);
                      }}
                      className="block px-4 py-3 hover:bg-white/80 transition-colors"
                    >
                      <span className="flex items-start gap-2.5">
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            item.read_at ? "bg-transparent" : "bg-[#0284C7]"
                          }`}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-[#0F172A]">
                            {item.title}
                          </span>
                          <span className="mt-0.5 block text-xs leading-relaxed text-[#475569]">
                            {item.body}
                          </span>
                          <time className="mt-1 block text-[10px] font-mono text-[#64748B] tabular-nums">
                            {new Date(item.occurred_at).toLocaleString("vi-VN")}
                          </time>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
