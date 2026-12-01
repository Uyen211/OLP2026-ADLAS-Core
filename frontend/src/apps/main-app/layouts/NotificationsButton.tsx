// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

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
  const containerRef = useRef<HTMLDivElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => clearCloseTimer, [clearCloseTimer]);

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
    return () => window.clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const markRead = async (item: UserNotification) => {
    if (item.read_at) return;
    try {
      const updated = await notificationService.markRead(item.id);
      setItems((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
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
      setItems((rows) => rows.map((row) => (row.read_at ? row : { ...row, read_at: now })));
      setUnreadCount(0);
    } catch {
      setFeedError(true);
    } finally {
      setLoading(false);
    }
  };

  const handleMouseEnter = () => {
    clearCloseTimer();
    if (!open) {
      setOpen(true);
      void refresh();
    }
  };

  const handleMouseLeave = () => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setOpen(false);
    }, 180);
  };

  return (
    <div
      ref={containerRef}
      className="relative"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <button
        type="button"
        aria-label={`Thông báo${unreadCount ? `, ${unreadCount} chưa đọc` : ""}`}
        aria-expanded={open}
        onClick={() => {
          clearCloseTimer();
          setOpen((value) => !value);
          if (!open) void refresh();
        }}
        className="btn-tactile relative inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-full)] border border-[var(--border-default)] bg-[var(--color-canvas)] text-[var(--ink-primary)] shadow-[var(--shadow-xs)] hover:bg-[var(--color-sky-mist)] hover:border-[var(--border-sky)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] focus-visible:outline-offset-2"
      >
        <Bell className="h-5 w-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-[var(--radius-pill)] bg-[var(--color-solar)] px-1 text-center font-mono text-[11px] font-bold leading-5 text-[var(--ink-on-solar)] tabular-nums shadow-[var(--shadow-xs)]">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Thông báo"
          className="origin-top-right animate-edu-scale-in absolute right-0 z-[var(--z-dropdown)] mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--color-canvas)] shadow-[var(--shadow-lg)]"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--color-sky-whisper)] px-4 py-3">
            <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">
              Thông báo
            </h2>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={loading || unreadCount === 0}
              className="btn-tactile inline-flex items-center gap-1 rounded-[var(--radius-sm)] px-2 py-1 text-xs font-semibold text-[var(--color-sky-link)] hover:bg-[var(--color-sky-mist)] disabled:text-[var(--ink-muted)] disabled:hover:bg-transparent"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> Đánh dấu đã đọc
            </button>
          </div>

          {feedError && (
            <div
              role="alert"
              className="flex items-center justify-between gap-3 border-b border-[var(--status-warning-border)] bg-[var(--status-warning-bg)] px-4 py-2 text-xs text-[var(--status-warning)]"
            >
              <span>Chưa tải được thông báo.</span>
              <button
                type="button"
                onClick={() => void refresh()}
                className="font-bold underline"
              >
                Thử lại
              </button>
            </div>
          )}

          <ul className="max-h-[min(70vh,28rem)] overflow-y-auto scroll-contain divide-y divide-[var(--border-subtle)]">
            {items.length === 0 ? (
              <li className="p-6 text-center text-sm text-[var(--ink-secondary)]">
                {feedError ? "Kiểm tra kết nối rồi thử tải lại." : "Chưa có thông báo."}
              </li>
            ) : (
              items.map((item) => (
                <li
                  key={item.id}
                  className={
                    item.read_at ? "bg-[var(--color-canvas)]" : "bg-[var(--color-sky-mist)]/60"
                  }
                >
                  <Link
                    to={item.target_url || "/courses"}
                    onClick={() => {
                      void markRead(item);
                      setOpen(false);
                    }}
                    className="block px-4 py-3 transition-colors duration-[var(--duration-hover)] hover:bg-[var(--color-sky-whisper)]"
                  >
                    <span className="flex items-start gap-2.5">
                      <span
                        className={`mt-1.5 h-2 w-2 shrink-0 rounded-[var(--radius-full)] ${
                          item.read_at ? "bg-transparent" : "bg-[var(--color-solar)]"
                        }`}
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-[var(--ink-primary)]">
                          {item.title}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-secondary)]">
                          {item.body}
                        </span>
                        <time className="mt-1 block font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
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
      )}
    </div>
  );
};
