// A!HOC – Interactive Learning and Multi-Dimensional Competency Assessment Platform
// Core Architecture: DX-OS Open-Core
//
// SPDX-License-Identifier: MIT
// @version   1.0.1
// @author    TLU-TNU (Thuy Loi University - OLP 2026)
// @copyright (c) 2026 TLU-TNU - OLP 2026 Open Source Software Track
// @license   MIT License (see LICENSE file in root directory)
// @see       https://github.com/Uyen211/TLU_TNU
// This software is open-source under the MIT License for unrestricted educational reuse.

import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const QUESTIONS_PER_PAGE = 10;

interface QuestionPaginationBarProps {
  page: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (nextPage: number) => void;
}

export const QuestionPaginationBar: React.FC<QuestionPaginationBarProps> = ({
  page,
  totalItems,
  pageSize = QUESTIONS_PER_PAGE,
  onPageChange,
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const end = Math.min(totalItems, safePage * pageSize);

  const pageNumbers: (number | "ellipsis")[] = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (p === 1 || p === totalPages || Math.abs(p - safePage) <= 1) {
      pageNumbers.push(p);
    } else if (pageNumbers[pageNumbers.length - 1] !== "ellipsis") {
      pageNumbers.push("ellipsis");
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(15,23,42,0.08)] bg-white/85 px-4 py-2.5 text-xs text-[#475569]">
      <span className="tabular-nums">
        Hiển thị <strong className="text-[#0F172A]">{start}–{end}</strong> /{" "}
        <strong className="text-[#0F172A]">{totalItems}</strong> câu hỏi (10 câu/trang · 5 câu mỗi bên)
      </span>

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#334155] hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        {pageNumbers.map((item, idx) =>
          item === "ellipsis" ? (
            <span key={`e-${idx}`} className="px-1 text-[#94A3B8]">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-current={item === safePage ? "page" : undefined}
              className={`h-8 min-w-[32px] rounded-lg px-2 font-semibold tabular-nums transition-colors ${
                item === safePage
                  ? "bg-[#0284C7] text-white shadow-xs"
                  : "border border-slate-200 bg-white text-[#334155] hover:bg-sky-50"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#334155] hover:bg-slate-50 disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        {totalPages > 1 && (
          <label className="ml-1 inline-flex items-center gap-1.5 text-xs text-[#64748B]">
            <span>Đến trang</span>
            <select
              aria-label="Chọn số trang"
              value={safePage}
              onChange={(e) => onPageChange(Number(e.target.value))}
              className="h-8 rounded-lg border border-slate-200 bg-white px-2 font-semibold text-[#0F172A]"
            >
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <option key={p} value={p}>
                  {p}/{totalPages}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </div>
  );
};
