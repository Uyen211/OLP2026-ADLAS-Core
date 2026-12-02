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
    <div className="rounded-[14px] border border-[rgba(15,34,54,0.12)] bg-white overflow-hidden shadow-[var(--shadow-card)]">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="bg-[#EAF6FA] border-b border-[rgba(15,34,54,0.12)]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#2B4257] whitespace-nowrap ${
                    alignCls[col.align || "left"]
                  } ${col.widthClass || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(15,34,54,0.08)]">
            {data.map((row, idx) => (
              <tr
                key={rowKey(row, idx)}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors ${
                  onRowClick ? "cursor-pointer hover:bg-[#F5FBFD]" : "hover:bg-[#F5FBFD]/60"
                } ${rowClassName ? rowClassName(row) : ""}`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 text-[#0F2236] align-middle ${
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

      {page !== undefined && totalPages !== undefined && totalPages > 1 && onPageChange && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-[rgba(15,34,54,0.08)] bg-[#F5FBFD] text-xs text-[#4A5F75]">
          <span className="tabular-nums font-medium">
            Trang {page} / {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="p-1.5 rounded-[8px] border border-[rgba(15,34,54,0.16)] bg-white text-[#0F2236] disabled:opacity-40 hover:bg-[#EAF6FA]"
              aria-label="Trang trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="p-1.5 rounded-[8px] border border-[rgba(15,34,54,0.16)] bg-white text-[#0F2236] disabled:opacity-40 hover:bg-[#EAF6FA]"
              aria-label="Trang sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
