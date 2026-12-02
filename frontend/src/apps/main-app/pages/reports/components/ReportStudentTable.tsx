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

/*
 * Copyright (c) 2026 ADLAS Team - OLP 2026 Open Source Software Track
 * SPDX-License-Identifier: MIT
 */

import React from "react";
import { clsx } from "clsx";
import type { ExportPreviewResponse, GradeRowPreview } from "../../../../../types/reporting";
import { MmCard } from "../../../components/MmCard";

function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return Number(value).toFixed(1);
}

interface ReportStudentTableProps {
  preview: ExportPreviewResponse;
  onSelectStudent: (row: GradeRowPreview) => void;
}

export const ReportStudentTable: React.FC<ReportStudentTableProps> = ({
  preview,
  onSelectStudent,
}) => (
  <MmCard variant="standard" padding="none" className="overflow-hidden">
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-mm-divider px-6 py-4">
      <div>
        <h2 className="font-mm-display text-lg font-semibold text-mm-heading">
          Sheet 1: Diem_Tin_Chi_TT08
        </h2>
        <p className="font-mm-ui text-xs text-mm-text-secondary">
          Bảng điểm quy đổi Thang 10 → Điểm chữ → Thang 4 chuẩn TT 08/2021/TT-BGDĐT.{" "}
          <strong>Bấm vào sinh viên để xem chi tiết bằng chứng tính điểm (EBAF).</strong>
        </p>
      </div>
    </div>

    <div className="overflow-x-auto">
      <table className="w-full min-w-[780px] border-collapse text-left">
        <thead>
          <tr className="border-b border-mm-divider bg-mm-divider/35 font-mm-ui text-xs font-medium text-mm-text-secondary">
            <th className="px-4 py-3 text-center">STT</th>
            <th className="px-4 py-3">MSSV</th>
            <th className="px-4 py-3">Họ và tên</th>
            {preview.group_names.map((group) => (
              <th key={group} className="px-4 py-3 text-right">{group}</th>
            ))}
            <th className="px-4 py-3 text-right">Tổng (10)</th>
            <th className="px-4 py-3 text-center">Điểm chữ</th>
            <th className="px-4 py-3 text-right">Thang 4</th>
            <th className="px-4 py-3">Trạng thái</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-mm-divider font-mm-ui text-sm">
          {preview.grade_rows.length === 0 ? (
            <tr>
              <td
                colSpan={7 + preview.group_names.length}
                className="px-6 py-10 text-center text-sm text-mm-text-muted"
              >
                Chưa có sinh viên hoặc dữ liệu điểm trong lớp học phần này.
              </td>
            </tr>
          ) : (
            preview.grade_rows.map((row, index) => (
              <tr
                key={`${row.user_id}-${index}`}
                onClick={() => onSelectStudent(row)}
                className={clsx(
                  "cursor-pointer transition-colors group",
                  row.hurdle_failed
                    ? "bg-mm-danger-bg/40 hover:bg-mm-danger-bg/60"
                    : row.missing || row.unconfigured
                      ? "bg-mm-warning-bg/35 hover:bg-mm-warning-bg/50"
                      : "hover:bg-[#539189]/10"
                )}
                title="Nhấp để xem bằng chứng tính điểm (EBAF)"
              >
                <td className="px-4 py-3 text-center font-mm-data text-xs text-mm-text-muted">
                  {index + 1}
                </td>
                <td className="px-4 py-3 font-mm-mono text-xs font-semibold text-[#a15809] group-hover:underline">
                  {row.user_code}
                </td>
                <td className="px-4 py-3 text-mm-heading font-medium group-hover:text-[#a15809]">
                  {row.full_name}
                </td>
                {preview.group_names.map((group) => (
                  <td key={group} className="px-4 py-3 text-right font-mm-data text-xs text-mm-text-secondary">
                    {formatScore(row.group_scores[group])}
                  </td>
                ))}
                <td className="px-4 py-3 text-right font-mm-data text-sm font-semibold text-mm-heading">
                  {formatScore(row.total_score)}
                </td>
                <td className="px-4 py-3 text-center">
                  <span
                    className={clsx(
                      "inline-flex min-w-[2.2rem] justify-center rounded-full px-2 py-0.5 font-mm-data text-xs font-semibold",
                      row.letter_grade === "F" || row.hurdle_failed
                        ? "bg-mm-danger-bg text-mm-danger"
                        : row.letter_grade
                          ? "bg-mm-blue-light/35 text-mm-blue-deep"
                          : "bg-mm-divider text-mm-text-muted"
                    )}
                  >
                    {row.letter_grade || "—"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right font-mm-data text-xs text-mm-heading">
                  {formatScore(row.scale4)}
                </td>
                <td className="px-4 py-3 text-xs">
                  {row.unconfigured ? (
                    <span className="inline-flex rounded-full bg-mm-divider px-2.5 py-0.5 font-medium text-mm-text-secondary">
                      Chưa cấu hình cột điểm
                    </span>
                  ) : row.hurdle_failed ? (
                    <span className="inline-flex rounded-full bg-mm-danger-bg px-2.5 py-0.5 font-medium text-mm-danger">
                      Trượt điểm liệt
                    </span>
                  ) : row.missing || row.total_score === null ? (
                    <span className="inline-flex rounded-full bg-mm-warning-bg px-2.5 py-0.5 font-medium text-mm-warning">
                      Thiếu điểm
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-mm-success-bg px-2.5 py-0.5 font-medium text-mm-success">
                      Đủ điểm
                    </span>
                  )}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  </MmCard>
);
