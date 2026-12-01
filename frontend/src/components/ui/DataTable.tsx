// SPDX-License-Identifier: MIT
// Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "./StateViews";

export interface ColumnDef<T> {
  key: string;
  header: string;
  align?: "left" | "center" | "right";
  widthClass?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  rowKey: (row: T, index: number) => string;
  loading?: boolean;
  error?: string | null;
  correlationId?: string | null;
  onRetry?: () => void;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyVariant?: "first-use" | "no-results";
  onEmptyAction?: () => void;
  emptyActionLabel?: string;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string;
  page?: number;
  totalPages?: number;
  onPageChange?: (nextPage: number) => void;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  loading = false,
  error,
  correlationId,
  onRetry,
  emptyTitle = "Chưa có dữ liệu",
  emptyDescription = "Hiện chưa có bản ghi nào để hiển thị.",
  emptyVariant = "first-use",
  onEmptyAction,
  emptyActionLabel,
  onRowClick,
  rowClassName,
  page,
  totalPages,
  onPageChange,
}: DataTableProps<T>) {
  if (loading) {
    return <LoadingState rows={4} />;
  }

  if (error) {
    return (
      <ErrorState
        message={error}
        correlationId={correlationId}
        onRetry={onRetry}
      />
    );
  }

  if (data.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        variant={emptyVariant}
        actionLabel={emptyActionLabel}
        onAction={onEmptyAction}
      />
    );
  }

  const alignCls: Record<"left" | "center" | "right", string> = {
    left: "text-left",
    center: "text-center",
    right: "text-right",
  };

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-canvas overflow-hidden shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-sky-whisper border-b border-[var(--border-default)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 text-xs font-bold uppercase tracking-wider text-ink-secondary whitespace-nowrap ${
                    alignCls[col.align || "left"]
                  } ${col.widthClass || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border-subtle)]">
            {data.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors ${
                  onRowClick
                    ? "cursor-pointer hover:bg-sky-whisper"
                    : "hover:bg-sky-whisper/60"
                } ${rowClassName ? rowClassName(row) : ""}`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 text-ink align-middle ${
                      alignCls[col.align || "left"]
                    }`}
                  >
                    {col.render(row, idx)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {page !== undefined &&
        totalPages !== undefined &&
        totalPages > 1 &&
        onPageChange && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--border-subtle)] bg-sky-whisper text-xs text-ink-secondary">
            <span className="font-mono tabular-nums font-medium">
              Trang {page} / {totalPages}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
                className="p-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-canvas text-ink disabled:opacity-40 hover:bg-sky-mist transition-colors"
                aria-label="Trang trước"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
                className="p-1.5 rounded-[var(--radius-sm)] border border-[var(--border-default)] bg-canvas text-ink disabled:opacity-40 hover:bg-sky-mist transition-colors"
                aria-label="Trang sau"
              >
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
    </div>
  );
}
