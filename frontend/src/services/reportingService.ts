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

import type { ExportPreviewResponse } from "../types/reporting";
import { httpDownloadBlob, httpRequest } from "./httpClient";

export interface ReportExportOptions {
  schoolName?: string;
  facultyName?: string;
}

function buildExportQuery(confirmDraft: boolean, opts?: ReportExportOptions): string {
  const params = new URLSearchParams();
  params.set("confirm_draft", confirmDraft ? "true" : "false");
  if (opts?.schoolName?.trim()) params.set("school_name", opts.schoolName.trim());
  if (opts?.facultyName?.trim()) params.set("faculty_name", opts.facultyName.trim());
  return `?${params.toString()}`;
}

export const reportingService = {
  /**
   * Lấy dữ liệu xem trước bảng điểm, hồ sơ năng lực LO và trạng thái khóa sổ điểm
   */
  getExportPreview(courseId: string, opts?: ReportExportOptions): Promise<ExportPreviewResponse> {
    const params = new URLSearchParams();
    if (opts?.schoolName?.trim()) params.set("school_name", opts.schoolName.trim());
    if (opts?.facultyName?.trim()) params.set("faculty_name", opts.facultyName.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";
    return httpRequest<ExportPreviewResponse>(
      `/analytics/reports/courses/${courseId}/export-preview${qs}`
    );
  },

  /**
   * Tải tệp Excel (.xlsx) 2 Sheets (Diem_Tin_Chi_TT08 & Ho_So_Nang_Luc_LO)
   */
  downloadExcel(
    courseId: string,
    confirmDraft = false,
    filename = "bang-diem.xlsx",
    opts?: ReportExportOptions
  ): Promise<void> {
    return httpDownloadBlob(
      `/analytics/reports/courses/${courseId}/export/excel${buildExportQuery(confirmDraft, opts)}`,
      filename
    );
  },

  /**
   * Tải tệp CSV (UTF-8 BOM, đã khử mã độc Formula Injection)
   */
  downloadCsv(
    courseId: string,
    confirmDraft = false,
    filename = "bang-diem.csv",
    opts?: ReportExportOptions
  ): Promise<void> {
    return httpDownloadBlob(
      `/analytics/reports/courses/${courseId}/export/csv${buildExportQuery(confirmDraft, opts)}`,
      filename
    );
  },

  /**
   * Tải tệp PDF chuẩn in ấn A4 ngang có Quốc hiệu và 3 ô ký tên
   */
  downloadPdf(
    courseId: string,
    confirmDraft = false,
    filename = "bang-diem.pdf",
    opts?: ReportExportOptions
  ): Promise<void> {
    return httpDownloadBlob(
      `/analytics/reports/courses/${courseId}/export/pdf${buildExportQuery(confirmDraft, opts)}`,
      filename
    );
  },
};
