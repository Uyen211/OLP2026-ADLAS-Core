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
import { AlertTriangle, FileSpreadsheet, FileText, Lock, ShieldCheck, Table2 } from "lucide-react";
import type { ExportFormat, ExportPreviewResponse } from "../../../../../types/reporting";
import { FormField, mmInputClass } from "../../../components/FormField";

const FORMAT_OPTIONS: Array<{
  value: ExportFormat;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    value: "xlsx",
    title: "Excel chuẩn Đào tạo (.xlsx)",
    subtitle: "Đủ 2 Sheet độc lập: Diem_Tin_Chi_TT08 và Ho_So_Nang_Luc_LO",
    badge: "2 Sheets",
  },
  {
    value: "csv",
    title: "Tệp dữ liệu CSV (.csv)",
    subtitle: "Mã hóa UTF-8 BOM, tự động khử mã độc Formula / DDE Injection",
    badge: "UTF-8 BOM",
  },
  {
    value: "pdf",
    title: "Biểu mẫu in ấn PDF (.pdf)",
    subtitle: "Khổ A4 ngang có Quốc hiệu, Tên Trường/Khoa và 3 ô ký tên",
    badge: "A4 Ngang",
  },
];

interface ExportMetadataFormProps {
  preview: ExportPreviewResponse;
  format: ExportFormat;
  onFormatChange: (format: ExportFormat) => void;
  schoolName: string;
  onSchoolNameChange: (value: string) => void;
  facultyName: string;
  onFacultyNameChange: (value: string) => void;
  needsConfirmation: boolean;
  confirmDraft: boolean;
  onConfirmDraftChange: (checked: boolean) => void;
}

export const ExportMetadataForm: React.FC<ExportMetadataFormProps> = ({
  preview,
  format,
  onFormatChange,
  schoolName,
  onSchoolNameChange,
  facultyName,
  onFacultyNameChange,
  needsConfirmation,
  confirmDraft,
  onConfirmDraftChange,
}) => {
  return (
    <div className="space-y-5">
      <div
        className={clsx(
          "flex flex-wrap items-center justify-between gap-3 rounded-mm-card border px-4 py-3.5",
          preview.is_locked
            ? "border-mm-success/30 bg-mm-success-bg text-mm-success"
            : "border-mm-warning/40 bg-mm-warning-bg text-mm-warning"
        )}
      >
        <div className="flex items-center gap-2.5">
          {preview.is_locked ? <ShieldCheck className="h-5 w-5 shrink-0" /> : <Lock className="h-5 w-5 shrink-0" />}
          <div>
            <p className="font-mm-mid text-sm font-semibold">
              {preview.is_locked
                ? "SỔ ĐIỂM ĐÃ NIÊM PHONG CHÍNH THỨC"
                : "SỔ ĐIỂM ĐANG Ở CHẾ ĐỘ DỰ KIẾN"}
            </p>
            <p className="font-mm-ui text-xs opacity-90">
              {preview.is_locked
                ? "Tệp kết xuất có giá trị nộp Phòng Đào tạo."
                : "Sổ điểm chưa khóa chính thức; bạn có thể kết xuất bản dự kiến để kiểm tra."}
            </p>
          </div>
        </div>
        <span className="rounded-full bg-mm-bg/80 px-3 py-1 font-mm-data text-xs font-medium text-mm-heading">
          {preview.total_students} sinh viên
        </span>
      </div>

      {needsConfirmation && (
        <div
          role="alert"
          className="space-y-3 rounded-mm-card border border-mm-danger/30 bg-mm-danger-bg/60 p-4 text-mm-danger"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div className="space-y-1">
              <p className="font-mm-mid text-sm font-semibold">
                Cảnh báo E-EXP-01: Còn {preview.missing_grade_students_count} sinh viên chưa đủ điểm thành phần
              </p>
              <p className="font-mm-ui text-xs text-mm-heading">
                Bảng điểm hiện tại chưa hoàn tất toàn bộ cột điểm theo Thông tư 08/2021/TT-BGDĐT. Bạn cần xác nhận bên dưới để tiếp tục xuất bản dự kiến.
              </p>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2.5 rounded-mm-btn border border-mm-danger/25 bg-mm-bg px-3.5 py-2.5 text-mm-heading">
            <input
              type="checkbox"
              checked={confirmDraft}
              onChange={(e) => onConfirmDraftChange(e.target.checked)}
              className="h-4 w-4 rounded border-mm-border text-mm-blue-hover focus:ring-mm-blue-hover/30"
            />
            <span className="font-mm-ui text-xs font-medium">
              Tôi hiểu và muốn xuất bản dự kiến
            </span>
          </label>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Tên Trường / Học viện" htmlFor="export-school-name">
          <input
            id="export-school-name"
            type="text"
            value={schoolName}
            onChange={(e) => onSchoolNameChange(e.target.value)}
            placeholder="TRƯỜNG ĐẠI HỌC ADLAS"
            className={mmInputClass(false)}
          />
        </FormField>
        <FormField label="Tên Khoa / Viện đào tạo" htmlFor="export-faculty-name">
          <input
            id="export-faculty-name"
            type="text"
            value={facultyName}
            onChange={(e) => onFacultyNameChange(e.target.value)}
            placeholder="KHOA CÔNG NGHỆ THÔNG TIN"
            className={mmInputClass(false)}
          />
        </FormField>
      </div>

      <section className="space-y-3">
        <h3 className="font-mm-display text-sm font-semibold text-mm-heading">
          Chọn định dạng tệp kết xuất
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {FORMAT_OPTIONS.map((opt) => {
            const active = format === opt.value;
            const Icon = opt.value === "xlsx" ? FileSpreadsheet : opt.value === "csv" ? Table2 : FileText;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onFormatChange(opt.value)}
                className={clsx(
                  "flex flex-col items-start gap-2 rounded-mm-card border p-4 text-left transition-colors",
                  active
                    ? "border-mm-blue-hover bg-mm-blue-light/25"
                    : "border-mm-border bg-mm-bg hover:border-mm-blue-hover/50"
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <Icon className={clsx("h-5 w-5", active ? "text-mm-blue-deep" : "text-mm-text-secondary")} />
                  <span className="rounded-full bg-mm-btn-secondary px-2.5 py-0.5 font-mm-data text-[11px] font-medium text-mm-text-secondary">
                    {opt.badge}
                  </span>
                </div>
                <span className="font-mm-mid text-sm font-semibold text-mm-heading">{opt.title}</span>
                <span className="font-mm-ui text-xs leading-relaxed text-mm-text-secondary">{opt.subtitle}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
