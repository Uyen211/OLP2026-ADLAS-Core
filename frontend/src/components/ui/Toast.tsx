// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

export type ToastVariant = "success" | "error" | "warning" | "info";

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  title?: string;
  message: string;
}

interface ToastItemProps {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
}

const ToastItem: React.FC<ToastItemProps> = ({ toast, onDismiss }) => {
  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), 4500);
    return () => window.clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const styles: Record<ToastVariant, { box: string; icon: React.ReactNode }> = {
    success: {
      box: "bg-semantic-success-bg border-[var(--status-success-border)] text-semantic-success",
      icon: <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    error: {
      box: "bg-semantic-danger-bg border-[var(--status-danger-border)] text-semantic-danger",
      icon: <XCircle className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    warning: {
      box: "bg-semantic-warning-bg border-[var(--status-warning-border)] text-semantic-warning",
      icon: <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
    info: {
      box: "bg-semantic-info-bg border-[var(--status-info-border)] text-sky-link",
      icon: <Info className="w-5 h-5 shrink-0" aria-hidden="true" />,
    },
  };

  return (
    <div
      className={`pointer-events-auto w-full max-w-sm rounded-[var(--radius-lg)] border p-3.5 shadow-popover flex items-start gap-3 ${styles[toast.variant].box}`}
      role="status"
      aria-live="polite"
    >
      {styles[toast.variant].icon}
      <div className="flex-1 text-sm text-ink">
        {toast.title && <p className="font-bold mb-0.5">{toast.title}</p>}
        <p className="leading-snug">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="p-1 rounded-[var(--radius-sm)] opacity-70 hover:opacity-100 transition-opacity"
        aria-label="Đóng thông báo"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};

export function useToastList() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (variant: ToastVariant, message: string, title?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, variant, message, title }]);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const ToastViewport = (
    <div className="fixed bottom-4 right-4 z-toast flex flex-col gap-2.5 pointer-events-none">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={dismissToast} />
      ))}
    </div>
  );

  return { pushToast, ToastViewport };
}
