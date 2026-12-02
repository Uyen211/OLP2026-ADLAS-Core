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

import React, { useState } from "react";
import { clsx } from "clsx";
import { Printer } from "lucide-react";
import type { ExportPreviewResponse } from "../../../../../types/reporting";
import { MmButton } from "../../../components/MmButton";

const SIGNATURE_ROLES = ["Giảng viên chấm thi", "Trưởng Bộ môn", "Trưởng Khoa"];

function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return Number(value).toFixed(1);
}

interface ExportPrintPreviewProps {
  preview: ExportPreviewResponse;
  schoolName: string;
  facultyName: string;
}

export const ExportPrintPreview: React.FC<ExportPrintPreviewProps> = ({
  preview,
  schoolName,
  facultyName,
}) => {
  const [showPrintPreview, setShowPrintPreview] = useState(true);
  const watermarkLabel = preview.watermark_text || "BẢNG ĐIỂM DỰ KIẾN - CHƯA KHÓA";
  const today = new Date();
  const formattedDate = `Ngày ${String(today.getDate()).padStart(2, "0")} tháng ${String(
    today.getMonth() + 1
  ).padStart(2, "0")} năm ${today.getFullYear()}`;

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Printer className="h-4 w-4 text-mm-blue-hover" />
          <h3 className="font-mm-display text-sm font-semibold text-mm-heading">
            Bản xem trước trang in chuẩn biểu mẫu Đào tạo (Print Preview)
          </h3>
        </div>
        <MmButton variant="ghost" size="sm" onClick={() => setShowPrintPreview((prev) => !prev)}>
          <span>{showPrintPreview ? "Thu gọn bản xem trước" : "Mở bản xem trước"}</span>
        </MmButton>
      </div>

      {showPrintPreview && (
        <div className="relative overflow-hidden rounded-mm-card border border-mm-border bg-white p-6 shadow-xs">
          {!preview.is_locked && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
            >
              <span className="-rotate-12 select-none font-mm-display text-2xl font-semibold tracking-widest text-mm-danger/15 sm:text-4xl">
                {watermarkLabel}
              </span>
            </div>
          )}

          <div className="relative z-10 space-y-5">
            <div className="grid grid-cols-1 gap-4 border-b border-mm-divider pb-4 text-center sm:grid-cols-2">
              <div className="space-y-0.5">
                <p className="font-mm-mid text-xs font-semibold uppercase text-mm-heading">
                  {schoolName.trim() || "TRƯỜNG ĐẠI HỌC ADLAS"}
                </p>
                <p className="font-mm-ui text-xs font-medium uppercase text-mm-text-secondary">
                  {facultyName.trim() || "KHOA CÔNG NGHỆ THÔNG TIN"}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="font-mm-mid text-xs font-semibold uppercase text-mm-heading">
                  CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
                </p>
                <p className="font-mm-ui text-xs font-medium text-mm-heading underline underline-offset-4">
                  Độc lập - Tự do - Hạnh phúc
                </p>
              </div>
            </div>

            <div className="space-y-1 text-center">
              <h4 className="font-mm-display text-base font-semibold uppercase text-mm-heading">
                BẢNG ĐIỂM TỔNG KẾT HỌC PHẦN (THÔNG TƯ 08/2021/TT-BGDĐT)
              </h4>
              <p className="font-mm-ui text-xs text-mm-text-secondary">
                Học phần: {preview.course_name} ({preview.course_code}) · Lớp học phần: {preview.section_code}
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left font-mm-ui text-xs">
                <thead>
                  <tr className="bg-mm-divider/45 text-mm-heading">
                    <th className="border border-mm-border px-2.5 py-2 text-center">STT</th>
                    <th className="border border-mm-border px-2.5 py-2">MSSV</th>
                    <th className="border border-mm-border px-2.5 py-2">Họ và tên</th>
                    {preview.group_names.map((group) => (
                      <th key={group} className="border border-mm-border px-2.5 py-2 text-right">{group}</th>
                    ))}
                    <th className="border border-mm-border px-2.5 py-2 text-right">Tổng (10)</th>
                    <th className="border border-mm-border px-2.5 py-2 text-center">Chữ</th>
                    <th className="border border-mm-border px-2.5 py-2 text-right">Thang 4</th>
                    <th className="border border-mm-border px-2.5 py-2">Ghi chú</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.grade_rows.slice(0, 8).map((row, idx) => (
                    <tr
                      key={`${row.user_code}-${idx}`}
                      className={clsx(
                        row.hurdle_failed
                          ? "bg-mm-danger-bg/45"
                          : row.missing || row.unconfigured
                            ? "bg-mm-warning-bg/45"
                            : "bg-white"
                      )}
                    >
                      <td className="border border-mm-border px-2.5 py-1.5 text-center font-mm-data">{idx + 1}</td>
                      <td className="border border-mm-border px-2.5 py-1.5 font-mm-mono">{row.user_code}</td>
                      <td className="border border-mm-border px-2.5 py-1.5 text-mm-heading">{row.full_name}</td>
                      {preview.group_names.map((group) => (
                        <td key={group} className="border border-mm-border px-2.5 py-1.5 text-right font-mm-data">
                          {formatScore(row.group_scores[group])}
                        </td>
                      ))}
                      <td className="border border-mm-border px-2.5 py-1.5 text-right font-mm-data font-semibold">
                        {formatScore(row.total_score)}
                      </td>
                      <td className="border border-mm-border px-2.5 py-1.5 text-center font-mm-data font-semibold">
                        {row.letter_grade || "—"}
                      </td>
                      <td className="border border-mm-border px-2.5 py-1.5 text-right font-mm-data">
                        {formatScore(row.scale4)}
                      </td>
                      <td className="border border-mm-border px-2.5 py-1.5">
                        {row.unconfigured
                          ? "Chưa cấu hình"
                          : row.hurdle_failed
                            ? "Trượt điểm liệt"
                            : row.missing
                              ? "Thiếu điểm"
                              : ""}
                      </td>
                    </tr>
                  ))}
                  {preview.grade_rows.length === 0 && (
                    <tr>
                      <td colSpan={7 + preview.group_names.length} className="border border-mm-border px-3 py-4 text-center text-mm-text-muted">
                        Chưa có dữ liệu điểm sinh viên trong lớp học phần này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              {preview.grade_rows.length > 8 && (
                <p className="mt-2 text-right font-mm-ui text-[11px] text-mm-text-muted">
                  Đang hiển thị 8 / {preview.grade_rows.length} sinh viên đầu tiên. Tệp tải về chứa đầy đủ toàn bộ danh sách lớp.
                </p>
              )}
            </div>

            <div className="space-y-4 pt-2">
              <p className="text-right font-mm-ui text-xs italic text-mm-text-secondary">{formattedDate}</p>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {SIGNATURE_ROLES.map((role) => (
                  <div
                    key={role}
                    className="flex flex-col items-center rounded-mm-panel border border-dashed border-mm-border px-3 py-3 text-center"
                  >
                    <span className="font-mm-mid text-xs font-semibold text-mm-heading">{role}</span>
                    <span className="font-mm-ui text-[11px] italic text-mm-text-muted">(Ký, ghi rõ họ tên)</span>
                    <div className="h-12" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
