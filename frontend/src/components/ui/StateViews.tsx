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

import React from "react";
import { AlertTriangle, Inbox, RefreshCw, SearchX } from "lucide-react";
import { Button } from "./Button";

export const LoadingState: React.FC<{
  label?: string;
  rows?: number;
  className?: string;
}> = ({ label = "Đang tải dữ liệu…", rows = 3, className = "" }) => {
  return (
    <div
      className={`rounded-[14px] border border-[rgba(15,34,54,0.1)] bg-white p-6 space-y-3 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 text-sm font-medium text-[#4A5F75]">
        <RefreshCw className="w-4 h-4 animate-spin text-[#2A6E94]" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="space-y-2.5 pt-1">
        {Array.from({ length: rows }).map((_, idx) => (
          <div
            key={idx}
            className="h-9 rounded-[8px] bg-[#EAF6FA]/70 animate-pulse"
            style={{ width: `${100 - idx * 8}%` }}
          />
        ))}
      </div>
    </div>
  );
};

export interface EmptyStateProps {
  title: string;
  description: string;
  variant?: "first-use" | "no-results";
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  variant = "first-use",
  actionLabel,
  onAction,
  icon,
  className = "",
}) => {
  const defaultIcon =
    variant === "no-results" ? (
      <SearchX className="w-6 h-6 text-[#2A6E94]" aria-hidden="true" />
    ) : (
      <Inbox className="w-6 h-6 text-[#2A6E94]" aria-hidden="true" />
    );

  return (
    <div
      className={`rounded-[14px] border border-dashed border-[#7FBBDD] bg-[#F5FBFD] p-8 text-center flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-[#EAF6FA] border border-[#C4E9F2] flex items-center justify-center">
        {icon || defaultIcon}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-bold text-[#0F2236]">{title}</h3>
        <p className="text-sm text-[#4A5F75] leading-relaxed">{description}</p>
      </div>
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-1">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};

export interface ErrorStateProps {
  title?: string;
  message: string;
  correlationId?: string | null;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Không thể tải dữ liệu",
  message,
  correlationId,
  onRetry,
  className = "",
}) => {
  return (
    <div
      className={`rounded-[14px] border border-[rgba(185,28,28,0.28)] bg-[#FEF2F2] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-[10px] bg-white border border-[rgba(185,28,28,0.25)] flex items-center justify-center shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5 text-[#B91C1C]" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-[#991B1B]">{title}</h3>
          <p className="text-sm text-[#7F1D1D]">{message}</p>
          {correlationId && (
            <p className="text-xs font-mono text-[#991B1B]/80 tabular-nums">
              Mã tra cứu: {correlationId}
            </p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          className="shrink-0 bg-white"
        >
          Tải lại
        </Button>
      )}
    </div>
  );
};
