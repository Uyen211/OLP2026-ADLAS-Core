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

import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Eye, FileSpreadsheet, Pencil, Search, Upload, Users } from "lucide-react";
import type { GradeCategory, GradeColumn, GradebookPageData, StudentGrade } from "../../../../../types/gradebook";
import { GlassSurfaceCard } from "../../../../../components/ui";
import { MmButton } from "../../../components/MmButton";
import { CATEGORY_LABELS, scoreText } from "../hooks/useGradebook";

interface GradeMatrixTableProps {
  courseId: string;
  data: GradebookPageData | null;
  students: StudentGrade[];
  orderedCategories: GradeCategory[];
  query: string;
  onQueryChange: (q: string) => void;
  busy: boolean;
  isLocked: boolean;
  hurdleMinScore: number;
  onShowBreakdown: (student: StudentGrade) => void;
  onEditStudent: (student: StudentGrade) => void;
  onSaveScore: (student: StudentGrade, columnId: string, raw: string) => Promise<boolean>;
  onOpenImport: () => void;
}

export const GradeMatrixTable: React.FC<GradeMatrixTableProps> = ({
  courseId,
  data,
  students,
  orderedCategories,
  query,
  onQueryChange,
  busy,
  isLocked,
  hurdleMinScore,
  onShowBreakdown,
  onEditStudent,
  onSaveScore,
  onOpenImport,
}) => {
  const [riskOnly, setRiskOnly] = useState(false);
  const [draftCells, setDraftCells] = useState<Record<string, string>>({});

  const categoryColumns = useMemo(() => {
    const map = new Map<string, GradeColumn[]>();
    for (const cat of orderedCategories) map.set(cat.category_key, []);
    for (const g of data?.groups ?? []) {
      if (!g.is_active) continue;
      const list = map.get(g.category_scope) ?? [];
      for (const col of g.columns) {
        if (col.is_active) list.push(col);
      }
      map.set(g.category_scope, list);
    }
    return map;
  }, [data?.groups, orderedCategories]);

  const flatColumns = useMemo(
    () => orderedCategories.flatMap((c) => categoryColumns.get(c.category_key) ?? []),
    [orderedCategories, categoryColumns]
  );

  const visibleStudents = useMemo(() => {
    if (!riskOnly) return students;
    return students.filter(
      (s) =>
        s.hurdle_status === "FAILED" ||
        (s.total_score_10 != null && Number(s.total_score_10) < 4.0) ||
        (s.final_score_10 != null && Number(s.final_score_10) < hurdleMinScore)
    );
  }, [students, riskOnly, hurdleMinScore]);

  const commitCell = async (student: StudentGrade, colId: string, rowIdx: number, colIdx: number, moveNextRow: boolean) => {
    const key = `${student.user_id}:${colId}`;
    const raw = draftCells[key];
    if (raw !== undefined) {
      await onSaveScore(student, colId, raw);
      setDraftCells((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    if (moveNextRow) {
      const nextEl = document.querySelector<HTMLInputElement>(`[data-gb-cell="${rowIdx + 1}-${colIdx}"]`);
      nextEl?.focus();
      nextEl?.select();
    }
  };

  return (
    <div data-tour="gradebook-search-table">
      <GlassSurfaceCard variant="glass" padding="none" className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[rgba(15,23,42,0.08)] px-5 py-3.5">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <label className="relative block w-full sm:max-w-xs">
            <span className="sr-only">Tìm sinh viên</span>
            <Search size={15} className="absolute left-3 top-2.5 text-[#64748B]" />
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Tìm tên, mã sinh viên hoặc email…"
              className="h-9 w-full rounded-[10px] border border-[rgba(15,23,42,0.12)] bg-white/90 pl-9 pr-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0284C7] focus:outline-none focus:ring-2 focus:ring-[#0284C7]/20"
            />
          </label>

          <div className="inline-flex rounded-[10px] border border-slate-200 bg-white/75 p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setRiskOnly(false)}
              className={`rounded-[8px] px-2.5 py-1 font-medium ${!riskOnly ? "bg-[#0284C7] text-white" : "text-[#475569]"}`}
            >
              Tất cả ({students.length})
            </button>
            <button
              type="button"
              onClick={() => setRiskOnly(true)}
              className={`rounded-[8px] px-2.5 py-1 font-medium ${riskOnly ? "bg-rose-600 text-white" : "text-[#475569]"}`}
            >
              Nguy cơ rớt môn
            </button>
          </div>
        </div>

        <Link
          to={`/courses/${courseId}/reports`}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white/90 px-3 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-sky-50"
        >
          <FileSpreadsheet className="h-3.5 w-3.5 text-[#0284C7]" />
          <span>Xuất bảng điểm (Excel / CSV)</span>
        </Link>
      </div>

      {busy && !data ? (
        <div className="p-10 text-center text-sm text-mm-text-secondary" role="status">
          Đang tải sổ điểm…
        </div>
      ) : !visibleStudents.length ? (
        <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0284C7] border border-sky-100">
            <FileSpreadsheet className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-bold text-[#0F172A]">
            {query || riskOnly ? "Không có sinh viên phù hợp bộ lọc" : "Lớp học phần chưa có dữ liệu bảng điểm"}
          </h3>
          <p className="mt-1 max-w-md text-sm text-[#64748B]">
            {query || riskOnly
              ? "Thử xóa từ khóa tìm kiếm hoặc chuyển về chế độ xem Tất cả."
              : "Hãy bắt đầu bằng cách nhập danh sách lớp hoặc tải tệp điểm danh/bài tập ban đầu."}
          </p>
          {!query && !riskOnly && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {!isLocked && (
                <MmButton variant="brand" size="sm" onClick={onOpenImport}>
                  <Upload className="h-4 w-4" />
                  <span>Nhập điểm từ Excel…</span>
                </MmButton>
              )}
              <Link to={`/courses/${courseId}/roster`}>
                <MmButton variant="secondary" size="sm">
                  <Users className="h-4 w-4" />
                  <span>Chuyển tới Danh sách thành viên</span>
                </MmButton>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <div className="max-h-[68vh] overflow-auto">
          <table className="w-full min-w-[880px] border-separate border-spacing-0 text-left text-xs">
            <thead>
              <tr className="text-[#0F2236]">
                <th rowSpan={2} className="sticky left-0 top-0 z-40 w-[104px] min-w-[104px] max-w-[104px] whitespace-nowrap border-b border-r border-mm-border bg-[#F1F8FE] px-3 py-2.5 font-semibold">
                  Mã sinh viên
                </th>
                <th rowSpan={2} className="sticky left-[104px] top-0 z-40 w-[180px] min-w-[180px] border-b border-r border-mm-border bg-[#F1F8FE] px-3 py-2.5 font-semibold shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)]">
                  Họ và tên
                </th>
                {orderedCategories.map((cat) => {
                  const cols = categoryColumns.get(cat.category_key) ?? [];
                  return (
                    <th
                      key={cat.category_key}
                      colSpan={Math.max(1, cols.length)}
                      className="sticky top-0 z-20 h-[38px] border-b border-r border-mm-border bg-[#F1F8FE] px-3 py-2 text-center font-bold"
                    >
                      {CATEGORY_LABELS[cat.category_key]} ({cat.weight_percent}%)
                    </th>
                  );
                })}
                <th rowSpan={2} className="sticky top-0 z-20 min-w-[110px] border-b border-r border-mm-border bg-[#F1F8FE] px-3 py-2.5 text-right font-bold">
                  Tổng kết
                </th>
                <th rowSpan={2} className="sticky top-0 z-20 min-w-[155px] border-b border-mm-border bg-[#F1F8FE] px-3 py-2.5 text-right font-semibold">
                  Thao tác
                </th>
              </tr>
              <tr className="text-[11px] text-[#475569]">
                {orderedCategories.map((cat) => {
                  const cols = categoryColumns.get(cat.category_key) ?? [];
                  if (cols.length === 0) {
                    return (
                      <th key={`${cat.category_key}-empty`} className="sticky top-[38px] z-20 border-b border-r border-mm-border bg-[#F8FAFC] px-3 py-1.5 text-center font-normal italic text-[#94A3B8]">
                        Chưa có cột điểm thành phần
                      </th>
                    );
                  }
                  return cols.map((col) => (
                    <th key={col.id} className="sticky top-[38px] z-20 min-w-[130px] max-w-[200px] border-b border-r border-mm-border bg-[#F8FAFC] px-2.5 py-2 text-right font-semibold leading-snug align-middle">
                      <span className="block whitespace-normal break-words">{col.title}</span>
                    </th>
                  ));
                })}
              </tr>
            </thead>
            <tbody>
              {visibleStudents.map((student, rowIdx) => {
                const hurdleFailed =
                  student.hurdle_status === "FAILED" ||
                  (student.final_score_10 != null && Number(student.final_score_10) < hurdleMinScore);
                return (
                  <tr key={student.user_id} className="group hover:bg-[#F5FBFD]">
                    <td className="sticky left-0 z-10 w-[104px] min-w-[104px] max-w-[104px] truncate border-b border-r border-mm-border bg-white px-3 py-2 font-mono text-[11px] text-[#475569] group-hover:bg-[#F5FBFD]">
                      {student.user_code || "—"}
                    </td>
                    <th scope="row" className="sticky left-[104px] z-10 w-[180px] min-w-[180px] border-b border-r border-mm-border bg-white px-3 py-2 text-left shadow-[4px_0_8px_-4px_rgba(15,23,42,0.12)] group-hover:bg-[#F5FBFD]">
                      <button
                        type="button"
                        onClick={() => onShowBreakdown(student)}
                        className="font-semibold text-[#0F2236] hover:text-[#0284C7] hover:underline text-left"
                      >
                        {student.full_name}
                      </button>
                    </th>
                    {orderedCategories.map((cat) => {
                      const cols = categoryColumns.get(cat.category_key) ?? [];
                      if (cols.length === 0) {
                        return (
                          <td key={`${student.user_id}-${cat.category_key}`} className="border-b border-r border-mm-border px-3 py-2 text-right tabular-nums text-[#0F2236]">
                            {scoreText(student.category_scores[cat.category_key])}
                          </td>
                        );
                      }
                      return cols.map((col) => {
                        const colIdx = flatColumns.findIndex((c) => c.id === col.id);
                        const cellKey = `${student.user_id}:${col.id}`;
                        const savedVal = student.cells[col.id]?.official_score;
                        const displayVal = draftCells[cellKey] ?? (savedVal == null ? "" : String(savedVal));
                        return (
                          <td key={col.id} className="border-b border-r border-mm-border px-1.5 py-1 text-right">
                            {isLocked ? (
                              <span className="px-1.5 font-mono tabular-nums text-[#0F2236]">
                                {savedVal == null ? "—" : scoreText(savedVal)}
                              </span>
                            ) : (
                              <input
                                type="text"
                                inputMode="decimal"
                                data-gb-cell={`${rowIdx}-${colIdx}`}
                                aria-label={`Điểm ${col.title} của ${student.full_name}`}
                                value={displayVal}
                                placeholder="—"
                                onChange={(e) => setDraftCells((p) => ({ ...p, [cellKey]: e.target.value }))}
                                onBlur={() => void commitCell(student, col.id, rowIdx, colIdx, false)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    void commitCell(student, col.id, rowIdx, colIdx, true);
                                  }
                                }}
                                className="h-7 w-full min-w-[60px] rounded border border-transparent bg-transparent px-1.5 text-right font-mono tabular-nums text-[#0F2236] hover:border-slate-300 focus:border-[#0284C7] focus:bg-white focus:outline-none"
                              />
                            )}
                          </td>
                        );
                      });
                    })}
                    <td className={`border-b border-r border-mm-border px-3 py-2 text-right tabular-nums ${hurdleFailed ? "bg-rose-50/70" : "bg-white group-hover:bg-[#F5FBFD]"}`}>
                      <span className={`font-bold ${hurdleFailed ? "text-rose-700" : "text-[#0F2236]"}`}>
                        {student.total_score_10 == null ? "—" : scoreText(student.total_score_10)}
                      </span>
                      <span className={`block text-[10px] ${hurdleFailed ? "font-bold text-rose-600" : "text-[#64748B]"}`}>
                        {hurdleFailed ? "Liệt · F" : student.is_provisional ? "Tạm tính" : `${student.letter_grade ?? ""} · GPA ${student.gpa_4 ?? "—"}`}
                      </span>
                    </td>
                    <td className="border-b border-mm-border px-2.5 py-1.5 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <MmButton variant="secondary" size="sm" onClick={() => onShowBreakdown(student)}>
                          <Eye size={13} /> Bằng chứng
                        </MmButton>
                        <MmButton variant="secondary" size="sm" disabled={isLocked} onClick={() => onEditStudent(student)}>
                          <Pencil size={13} /> Sửa
                        </MmButton>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </GlassSurfaceCard>
    </div>
  );
};
