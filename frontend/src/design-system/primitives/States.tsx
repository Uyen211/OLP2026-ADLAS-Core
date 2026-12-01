// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { AlertTriangle, Inbox, RefreshCw, SearchX } from "lucide-react";
import { Button } from "./Button";

export interface SkeletonProps {
  variant?: "text" | "row" | "card" | "circle";
  lines?: number;
  className?: string;
}

/**
 * Structured skeleton loader (per DESIGN.md v1.1: skeletons for structured content,
 * never fake percentages).
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  variant = "row",
  lines = 3,
  className = "",
}) => {
  if (variant === "circle") {
    return (
      <div
        aria-hidden="true"
        className={`h-10 w-10 rounded-[var(--radius-full)] bg-[var(--color-warm-sand)] animate-pulse ${className}`}
      />
    );
  }

  if (variant === "card") {
    return (
      <div
        aria-hidden="true"
        className={`rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-4 space-y-3 ${className}`}
      >
        <div className="h-4 w-2/5 rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)] animate-pulse" />
        <div className="h-3 w-4/5 rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)]/80 animate-pulse" />
        <div className="h-3 w-3/5 rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)]/70 animate-pulse" />
      </div>
    );
  }

  return (
    <div aria-hidden="true" className={`space-y-2.5 ${className}`}>
      {Array.from({ length: lines }).map((_, idx) => (
        <div
          key={idx}
          className={`${
            variant === "text" ? "h-3.5" : "h-9"
          } rounded-[var(--radius-sm)] bg-[var(--color-warm-sand)] animate-pulse`}
          style={{ width: `${Math.max(45, 100 - idx * 10)}%` }}
        />
      ))}
    </div>
  );
};

export interface LoadingStateProps {
  label?: string;
  rows?: number;
  className?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  label = "Đang tải dữ liệu…",
  rows = 3,
  className = "",
}) => {
  return (
    <div
      className={`rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-paper-white)] p-6 space-y-3 ${className}`}
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2.5 text-sm font-medium text-[var(--color-muted-ink)]">
        <RefreshCw
          className="w-4 h-4 animate-spin text-[var(--color-cobalt)]"
          aria-hidden="true"
        />
        <span>{label}</span>
      </div>
      <Skeleton variant="row" lines={rows} className="pt-1" />
    </div>
  );
};

export interface EmptyStateProps {
  title: string;
  description: string;
  variant?: "first-use" | "no-results";
  actionLabel?: string;
  onAction?: () => void;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  variant = "first-use",
  actionLabel,
  onAction,
  action,
  icon,
  className = "",
}) => {
  const defaultIcon =
    variant === "no-results" ? (
      <SearchX className="w-6 h-6 text-[var(--color-cobalt)]" aria-hidden="true" />
    ) : (
      <Inbox className="w-6 h-6 text-[var(--color-cobalt)]" aria-hidden="true" />
    );

  return (
    <div
      className={`rounded-[var(--radius-md)] border border-dashed border-[var(--color-border-control)] bg-[var(--color-paper)] p-8 text-center flex flex-col items-center justify-center gap-3 ${className}`}
    >
      <div className="w-12 h-12 rounded-[var(--radius-full)] bg-[var(--color-warm-sand)] border border-[var(--color-border)] flex items-center justify-center">
        {icon || defaultIcon}
      </div>
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-semibold text-[var(--color-ink)]">{title}</h3>
        <p className="text-sm text-[var(--color-muted-ink)] leading-relaxed">
          {description}
        </p>
      </div>
      {action ? (
        <div className="mt-1">{action}</div>
      ) : (
        actionLabel &&
        onAction && (
          <Button variant="secondary" size="sm" onClick={onAction} className="mt-1">
            {actionLabel}
          </Button>
        )
      )}
    </div>
  );
};

export interface ErrorStateProps {
  title?: string;
  message: string;
  correlationId?: string | null;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = "Không thể tải dữ liệu",
  message,
  correlationId,
  retryLabel = "Tải lại",
  onRetry,
  className = "",
}) => {
  return (
    <div
      className={`rounded-[var(--radius-md)] border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-[var(--radius-md)] bg-[var(--color-paper-white)] border border-[var(--color-danger-border)] flex items-center justify-center shrink-0 mt-0.5">
          <AlertTriangle className="w-5 h-5 text-[var(--color-danger)]" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <h3 className="text-sm font-semibold text-[var(--color-danger)]">{title}</h3>
          <p className="text-sm text-[var(--color-ink)]">{message}</p>
          {correlationId && (
            <p className="text-xs font-mono text-[var(--color-muted-ink)] tabular-nums">
              Mã tra cứu: {correlationId}
            </p>
          )}
        </div>
      </div>
      {onRetry && (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          className="shrink-0"
        >
          {retryLabel}
        </Button>
      )}
    </div>
  );
};
