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

import React, { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { ApiError } from "../../../../services/httpClient";
import { reportingService } from "../../../../services/reportingService";
import type { ExportFormat, ExportPreviewResponse } from "../../../../types/reporting";
import { MmButton } from "../../components/MmButton";
import { MmModal } from "../../components/MmModal";
import { showToast } from "../../components/Toast";
import { resolveErrorMessage } from "../../constants/errorMessages";
import { ExportMetadataForm } from "./components/ExportMetadataForm";
import { ExportPrintPreview } from "./components/ExportPrintPreview";

export interface GradeExportModalProps {
  open: boolean;
  courseId: string;
  preview: ExportPreviewResponse;
  initialFormat?: ExportFormat;
  onClose: () => void;
}

export const GradeExportModal: React.FC<GradeExportModalProps> = ({
  open,
  courseId,
  preview,
  initialFormat = "xlsx",
  onClose,
}) => {
  const [format, setFormat] = useState<ExportFormat>(initialFormat);
  const [confirmDraft, setConfirmDraft] = useState(false);
  const [schoolName, setSchoolName] = useState("");
  const [facultyName, setFacultyName] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFormat(initialFormat);
    setConfirmDraft(false);
    setDownloading(false);
  }, [open, initialFormat]);

  const needsConfirmation =
    !preview.is_locked &&
    (preview.requires_confirmation || preview.missing_grade_students_count > 0);
  const canDownload = !downloading && (!needsConfirmation || confirmDraft);

  const handleDownload = async () => {
    if (needsConfirmation && !confirmDraft) {
      showToast("error", resolveErrorMessage("E-EXP-01"));
      return;
    }
    const fallbackName = `${preview.section_code}_${preview.course_code}_BangDiem.${format}`;
    const filename = preview.filenames?.[format] || fallbackName;
    const draftFlag = !preview.is_locked ? true : confirmDraft;
    const opts = { schoolName, facultyName };

    setDownloading(true);
    try {
      if (format === "xlsx") {
        await reportingService.downloadExcel(courseId, draftFlag, filename, opts);
      } else if (format === "csv") {
        await reportingService.downloadCsv(courseId, draftFlag, filename, opts);
      } else {
        await reportingService.downloadPdf(courseId, draftFlag, filename, opts);
      }
      showToast("success", `Đã tải xuống tệp báo cáo "${filename}".`);
      onClose();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? resolveErrorMessage(err.code, err.message)
          : "Không thể kết xuất tệp bảng điểm. Vui lòng thử lại.";
      showToast("error", msg);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <MmModal
      open={open}
      title="Kết xuất Bảng điểm & Bản xem trước Trang in"
      subtitle={`Học phần ${preview.course_code} · Lớp ${preview.section_code} — ${preview.course_name}`}
      maxWidthClass="max-w-5xl"
      onClose={onClose}
      footer={
        <>
          <MmButton variant="secondary" onClick={onClose} disabled={downloading}>
            Đóng
          </MmButton>
          <MmButton
            variant="brand"
            loading={downloading}
            disabled={!canDownload}
            onClick={() => void handleDownload()}
          >
            <Download className="h-4 w-4" />
            <span>
              {format === "xlsx"
                ? "Tải tệp Excel (.xlsx)"
                : format === "csv"
                  ? "Tải tệp CSV (.csv)"
                  : "Tải tệp PDF (.pdf)"}
            </span>
          </MmButton>
        </>
      }
    >
      <div className="space-y-6">
        <ExportMetadataForm
          preview={preview}
          format={format}
          onFormatChange={setFormat}
          schoolName={schoolName}
          onSchoolNameChange={setSchoolName}
          facultyName={facultyName}
          onFacultyNameChange={setFacultyName}
          needsConfirmation={needsConfirmation}
          confirmDraft={confirmDraft}
          onConfirmDraftChange={setConfirmDraft}
        />
        <ExportPrintPreview
          preview={preview}
          schoolName={schoolName}
          facultyName={facultyName}
        />
      </div>
    </MmModal>
  );
};
