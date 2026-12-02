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
      box: "bg-[#ECFDF5] border-[rgba(21,128,61,0.35)] text-[#14532D]",
      icon: <CheckCircle2 className="w-5 h-5 text-[#15803D] shrink-0" />,
    },
    error: {
      box: "bg-[#FEF2F2] border-[rgba(185,28,28,0.35)] text-[#7F1D1D]",
      icon: <XCircle className="w-5 h-5 text-[#B91C1C] shrink-0" />,
    },
    warning: {
      box: "bg-[#FFFBEB] border-[rgba(245,139,5,0.45)] text-[#78350F]",
      icon: <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" />,
    },
    info: {
      box: "bg-[#F0F9FF] border-[rgba(3,105,161,0.35)] text-[#0C4A6E]",
      icon: <Info className="w-5 h-5 text-[#0369A1] shrink-0" />,
    },
  };

  return (
    <div
      className={`pointer-events-auto w-full max-w-sm rounded-[12px] border p-3.5 shadow-[var(--shadow-popover)] flex items-start gap-3 ${styles[toast.variant].box}`}
      role="status"
      aria-live="polite"
    >
      {styles[toast.variant].icon}
      <div className="flex-1 text-sm">
        {toast.title && <p className="font-bold mb-0.5">{toast.title}</p>}
        <p className="leading-snug">{toast.message}</p>
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className="p-1 rounded-md opacity-70 hover:opacity-100"
        aria-label="Đóng thông báo"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};

export function useToastList() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback((variant: ToastVariant, message: string, title?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, variant, message, title }]);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const ToastViewport = (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2.5 pointer-events-none">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} onDismiss={dismissToast} />
      ))}
    </div>
  );

  return { pushToast, ToastViewport };
}
