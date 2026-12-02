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
import { AlertTriangle, Lock, ShieldCheck, Target, Users } from "lucide-react";
import type { ExportPreviewResponse } from "../../../../../types/reporting";
import { MmCard } from "../../../components/MmCard";

interface ReportSummaryCardsProps {
  preview: ExportPreviewResponse;
}

export const ReportSummaryCards: React.FC<ReportSummaryCardsProps> = ({ preview }) => (
  <>
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MmCard variant="standard" padding="md" className="space-y-1">
        <div className="flex items-center justify-between text-mm-text-secondary">
          <span className="font-mm-ui text-xs">Tổng số sinh viên</span>
          <Users className="h-4 w-4 text-mm-blue-hover" />
        </div>
        <p className="font-mm-data text-2xl font-semibold text-mm-heading">
          {preview.total_students}
        </p>
      </MmCard>

      <MmCard variant="standard" padding="md" className="space-y-1">
        <div className="flex items-center justify-between text-mm-text-secondary">
          <span className="font-mm-ui text-xs">Sinh viên thiếu điểm</span>
          <AlertTriangle
            className={clsx(
              "h-4 w-4",
              preview.missing_grade_students_count > 0 ? "text-mm-warning" : "text-mm-success"
            )}
          />
        </div>
        <p
          className={clsx(
            "font-mm-data text-2xl font-semibold",
            preview.missing_grade_students_count > 0 ? "text-mm-warning" : "text-mm-success"
          )}
        >
          {preview.missing_grade_students_count}
        </p>
      </MmCard>

      <MmCard variant="standard" padding="md" className="space-y-1">
        <div className="flex items-center justify-between text-mm-text-secondary">
          <span className="font-mm-ui text-xs">Chuẩn đầu ra (LO)</span>
          <Target className="h-4 w-4 text-mm-blue-hover" />
        </div>
        <p className="font-mm-data text-2xl font-semibold text-mm-heading">
          {preview.lo_rows.length}
        </p>
      </MmCard>

      <MmCard variant="standard" padding="md" className="space-y-1">
        <div className="flex items-center justify-between text-mm-text-secondary">
          <span className="font-mm-ui text-xs">Trạng thái khóa sổ</span>
          {preview.is_locked ? (
            <ShieldCheck className="h-4 w-4 text-mm-success" />
          ) : (
            <Lock className="h-4 w-4 text-mm-warning" />
          )}
        </div>
        <p className="font-mm-mid text-sm font-semibold text-mm-heading">
          {preview.is_locked ? "Đã khóa chính thức" : "Bản dự kiến"}
        </p>
        {preview.locked_at && (
          <p className="font-mm-data text-[11px] text-mm-text-muted">
            {new Date(preview.locked_at).toLocaleString("vi-VN")}
          </p>
        )}
      </MmCard>
    </div>

    {!preview.is_locked && preview.missing_grade_students_count > 0 && (
      <div
        role="alert"
        className="flex flex-wrap items-start justify-between gap-3 rounded-mm-card border border-mm-warning/40 bg-mm-warning-bg px-5 py-4 text-mm-warning"
      >
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="space-y-1">
            <p className="font-mm-mid text-sm font-semibold">
              E-EXP-01: Hiện còn {preview.missing_grade_students_count} sinh viên chưa đủ điểm thành phần
            </p>
            <p className="font-mm-ui text-xs">
              Khi xuất tệp ở trạng thái chưa khóa sổ, hệ thống sẽ đóng dấu mờ &quot;
              {preview.watermark_text || "BẢNG ĐIỂM DỰ KIẾN - CHƯA KHÓA"}&quot; và yêu cầu xác nhận trước khi tải xuống.
            </p>
          </div>
        </div>
      </div>
    )}
  </>
);
