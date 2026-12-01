// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { create } from "zustand";
import { clsx } from "clsx";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "warning" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
}

interface ToastStoreState {
  items: ToastItem[];
  push: (type: ToastType, message: string, durationMs?: number) => void;
  dismiss: (id: string) => void;
}

export const useToastStore = create<ToastStoreState>((set) => ({
  items: [],
  push: (type, message, durationMs = 4000) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ items: [...state.items, { id, type, message }] }));
    window.setTimeout(() => {
      set((state) => ({ items: state.items.filter((item) => item.id !== id) }));
    }, durationMs);
  },
  dismiss: (id) =>
    set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));

export function showToast(type: ToastType, message: string): void {
  useToastStore.getState().push(type, message);
}

export const toast = {
  success: (message: string) => showToast("success", message),
  error: (message: string) => showToast("error", message),
  warning: (message: string) => showToast("warning", message),
  info: (message: string) => showToast("info", message),
};

const STYLE_BY_TYPE: Record<ToastType, string> = {
  success:
    "border-[var(--status-success-border)] bg-semantic-success-bg text-semantic-success",
  error:
    "border-[var(--status-danger-border)] bg-semantic-danger-bg text-semantic-danger",
  warning:
    "border-[var(--status-warning-border)] bg-semantic-warning-bg text-semantic-warning",
  info: "border-[var(--status-info-border)] bg-semantic-info-bg text-sky-link",
};

export const ToastContainer: React.FC = () => {
  const { items, dismiss } = useToastStore();

  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed right-5 top-5 z-toast flex w-full max-w-sm flex-col gap-2.5"
    >
      {items.map((item) => (
        <div
          key={item.id}
          className={clsx(
            "flex items-start gap-3 rounded-[var(--radius-lg)] border px-4 py-3 shadow-popover",
            STYLE_BY_TYPE[item.type]
          )}
        >
          {item.type === "success" && (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          {item.type === "error" && (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          {item.type === "warning" && (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          {item.type === "info" && (
            <Info className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
          )}
          <p className="flex-1 text-sm font-medium text-ink">{item.message}</p>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => dismiss(item.id)}
            className="rounded-full p-0.5 opacity-70 hover:opacity-100 transition-opacity"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      ))}
    </div>
  );
};
