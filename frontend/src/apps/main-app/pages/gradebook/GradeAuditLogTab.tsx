// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core | Framework: EBAF
//
// SPDX-License-Identifier: MIT
// @version   1.0.0
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/OLP2026-ADLAS-Core
// This software is open-source under the MIT License for unrestricted educational reuse.

import React, { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, History, Search } from "lucide-react";
import { formatFixedScore } from "../../../../core/utils/numberFormat";
import { gradebookService } from "../../../../services/gradebookService";
import { ApiError } from "../../../../services/httpClient";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";

interface GradeAuditLogTabProps {
  courseId: string;
}

const ACTION_LABELS: Record<string, { label: string; badge: string }> = {
  SCORE_UPDATED: { label: "Cập nhật điểm", badge: "bg-sky-50 text-sky-700 border-sky-200" },
  SCORE_CLEARED: { label: "Xóa điểm ô", badge: "bg-slate-50 text-slate-700 border-slate-200" },
  SOURCE_SCORE_PUBLISHED: { label: "Chấm từ bài nộp / Bài thi", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  SOURCE_SCORE_REVISED: { label: "Cập nhật nguồn", badge: "bg-amber-50 text-amber-800 border-amber-200" },
  AI_RUBRIC_ACCEPTED: { label: "Duyệt AI Rubric", badge: "bg-purple-50 text-purple-700 border-purple-200" },
  COURSE_RECALCULATED: { label: "Tính lại điểm", badge: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  STRUCTURE_UPDATED: { label: "Sửa cấu trúc", badge: "bg-cyan-50 text-cyan-700 border-cyan-200" },
  COLUMN_CREATED: { label: "Tạo cột điểm", badge: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  COLUMN_UPDATED: { label: "Sửa cột điểm", badge: "bg-teal-50 text-teal-700 border-teal-200" },
  GRADEBOOK_LOCKED: { label: "Khóa sổ điểm", badge: "bg-rose-50 text-rose-700 border-rose-200" },
};

const CATEGORY_LABELS: Record<string, string> = {
  attendance: "Chuyên cần",
  assignments: "Bài tập",
  midterm: "Giữa kỳ",
  final: "Cuối kỳ",
};

export const GradeAuditLogTab: React.FC<GradeAuditLogTabProps> = ({
  courseId,
}) => {
  const [search, setSearch] = useState("");
  const [categoryKey, setCategoryKey] = useState("");
  const [actionType, setActionType] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState<
    Awaited<ReturnType<typeof gradebookService.listAuditLogs>> | null
  >(null);

  const fetchLogs = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    setError("");
    try {
      const res = await gradebookService.listAuditLogs(courseId, {
        page,
        page_size: pageSize,
        search: search.trim() || undefined,
        category_key: categoryKey || undefined,
        action_type: actionType || undefined,
      });
      setData(res);
    } catch (e) {
      setError(
        e instanceof ApiError
          ? e.message
          : "Không tải được lịch sử thay đổi điểm."
      );
    } finally {
      setLoading(false);
    }
  }, [courseId, page, pageSize, search, categoryKey, actionType]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchLogs();
    }, 250);
    return () => clearTimeout(timer);
  }, [fetchLogs]);

  const resetFilters = () => {
    setSearch("");
    setCategoryKey("");
    setActionType("");
    setPage(1);
  };

  return (
    <MmCard padding="none" className="!overflow-hidden !rounded-xl">
      <div className="border-b border-mm-border bg-[#F8FAFC] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History size={18} className="text-[#0284C7]" />
            <h2 className="font-mm-display text-lg font-semibold text-[#0F2236]">
              Lịch sử thay đổi điểm
            </h2>
          </div>
          <span className="text-xs font-medium text-[#4A5F75]">
            Tổng cộng:{" "}
            <strong className="font-mono text-[#0F2236]">
              {data?.total ?? 0}
            </strong>{" "}
            bản ghi
          </span>
        </div>

        {/* Bộ lọc tìm kiếm */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative block">
            <span className="sr-only">Tìm theo tên hoặc MSSV</span>
            <Search
              size={15}
              className="absolute left-3 top-3 text-mm-text-muted"
            />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tìm tên sinh viên, MSSV, cột điểm…"
              className="min-h-10 w-full rounded-lg border border-mm-border bg-white pl-9 pr-3 text-sm text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none"
            />
          </label>

          <select
            aria-label="Lọc theo nhóm điểm"
            value={categoryKey}
            onChange={(e) => {
              setCategoryKey(e.target.value);
              setPage(1);
            }}
            className="min-h-10 rounded-lg border border-mm-border bg-white px-3 text-sm text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none"
          >
            <option value="">Tất cả nhóm điểm</option>
            <option value="attendance">Chuyên cần</option>
            <option value="assignments">Bài tập</option>
            <option value="midterm">Giữa kỳ</option>
            <option value="final">Cuối kỳ</option>
          </select>

          <select
            aria-label="Lọc theo loại thao tác"
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value);
              setPage(1);
            }}
            className="min-h-10 rounded-lg border border-mm-border bg-white px-3 text-sm text-[#0F2236] focus:border-[#7FBBDD] focus:outline-none"
          >
            <option value="">Tất cả thao tác</option>
            {Object.entries(ACTION_LABELS).map(([key, meta]) => (
              <option key={key} value={key}>{meta.label}</option>
            ))}
          </select>

          <div className="flex items-center justify-end gap-2">
            <MmButton variant="secondary" size="sm" onClick={resetFilters}>
              Đặt lại bộ lọc
            </MmButton>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 text-sm text-red-700 bg-red-50 border-b border-red-200">
          {error}
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-mm-border bg-[#F5FBFD] text-xs font-semibold text-[#4A5F75]">
              <th className="px-4 py-3">Thời gian</th>
              <th className="px-4 py-3">Sinh viên</th>
              <th className="px-4 py-3">Cột điểm / Nhóm</th>
              <th className="px-4 py-3">Thao tác</th>
              <th className="px-4 py-3">Biến động điểm</th>
              <th className="px-4 py-3">Người thực hiện &amp; Lý do</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[rgba(15,34,54,0.08)]">
            {loading && !data ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-[#4A5F75]"
                >
                  Đang tải lịch sử thay đổi điểm…
                </td>
              </tr>
            ) : !data?.items.length ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-[#4A5F75]"
                >
                  Chưa có bản ghi lịch sử nào phù hợp với bộ lọc.
                </td>
              </tr>
            ) : (
              data.items.map((item) => {
                const actionMeta = ACTION_LABELS[item.action_type] ?? {
                  label: item.action_type,
                  badge: "bg-slate-100 text-slate-700 border-slate-200",
                };
                return (
                  <tr key={item.id} className="hover:bg-[#F5FBFD]/60">
                    <td className="px-4 py-3 font-mono text-xs text-[#4A5F75] whitespace-nowrap">
                      {item.created_at
                        ? new Date(item.created_at).toLocaleString("vi-VN")
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-semibold text-[#0F2236]">
                        {item.student_name ?? "Cấp môn học"}
                      </span>
                      {item.student_code && (
                        <span className="text-xs font-mono text-[#4A5F75]">
                          {item.student_code}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="block font-medium text-[#0F2236]">
                        {item.column_title ?? "—"}
                      </span>
                      {item.category_key && (
                        <span className="text-xs text-[#4A5F75]">
                          Nhóm:{" "}
                          {CATEGORY_LABELS[item.category_key] ??
                            item.category_key}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${actionMeta.badge}`}
                      >
                        {actionMeta.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#4A5F75]">
                          {item.old_score == null && item.new_score != null ? "Chưa có" : formatFixedScore(item.old_score, 1)}
                        </span>
                        <span className="text-[#4A5F75]">→</span>
                        <strong className="text-sm text-[#0F2236]">
                          {formatFixedScore(item.new_score, 1)}
                        </strong>
                      </div>
                      {item.proposed_ai_score != null && (
                        <span className="mt-0.5 block text-[11px] text-purple-700">
                          AI đề xuất: {formatFixedScore(item.proposed_ai_score, 1)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#4A5F75]">
                      <span className="block font-semibold text-[#0F2236]">
                        {item.actor_name}
                      </span>
                      {item.reason && (
                        <span className="mt-0.5 block italic">
                          {item.reason}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Thanh phân trang */}
      {data && data.total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-mm-border bg-[#F8FAFC] px-4 py-3 text-xs text-[#4A5F75]">
          <div className="flex items-center gap-2">
            <span>Hiển thị</span>
            <select
              aria-label="Số dòng mỗi trang"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="rounded border border-mm-border bg-white px-2 py-1 text-xs text-[#0F2236]"
            >
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>
              dòng · Trang <strong>{data.page}</strong> /{" "}
              <strong>{data.total_pages}</strong>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <MmButton
              variant="secondary"
              size="sm"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={14} /> Trước
            </MmButton>
            <MmButton
              variant="secondary"
              size="sm"
              disabled={page >= data.total_pages || loading}
              onClick={() => setPage((p) => Math.min(data.total_pages, p + 1))}
            >
              Sau <ChevronRight size={14} />
            </MmButton>
          </div>
        </div>
      )}
    </MmCard>
  );
};
