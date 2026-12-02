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
import { Link, useParams } from "react-router-dom";
import { clsx } from "clsx";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  RefreshCw,
  ShieldCheck,
  Table2,
  Target,
} from "lucide-react";
import type { ExportFormat } from "../../../../types/reporting";
import { MmButton } from "../../components/MmButton";
import { MmCard } from "../../components/MmCard";
import { PillTabs, type PillTabItem } from "../../components/PillTabs";
import { TeacherLayout } from "../../layouts/TeacherLayout";
import { GradeEvidenceDrawer } from "../gradebook/GradeEvidenceDrawer";
import { ReportLoSummaryTable } from "./components/ReportLoSummaryTable";
import { ReportStudentTable } from "./components/ReportStudentTable";
import { ReportSummaryCards } from "./components/ReportSummaryCards";
import { GradeExportModal } from "./GradeExportModal";
import { useGradeReport } from "./hooks/useGradeReport";

type SheetTab = "tt08" | "lo";

export const GradeReportPage: React.FC = () => {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const {
    preview,
    loading,
    errorMessage,
    loadPreview,
    evidenceDetail,
    setEvidenceDetail,
    handleOpenStudentEvidence,
  } = useGradeReport(courseId);

  const [activeSheet, setActiveSheet] = useState<SheetTab>("tt08");
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportFormat, setExportFormat] = useState<ExportFormat>("xlsx");

  const openExportWithFormat = (format: ExportFormat) => {
    setExportFormat(format);
    setExportModalOpen(true);
  };

  const hasLoData = (preview?.lo_rows.length ?? 0) > 0;
  const sheetTabs: PillTabItem<SheetTab>[] = [
    {
      value: "tt08",
      label: "Sheet 1: Diem_Tin_Chi_TT08",
      count: preview?.grade_rows.length ?? 0,
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
    ...(hasLoData
      ? [
          {
            value: "lo" as const,
            label: "Sheet 2: Ho_So_Nang_Luc_LO",
            count: preview?.lo_rows.length ?? 0,
            icon: <Target className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <TeacherLayout>
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-80 animate-pulse rounded-mm-btn bg-mm-divider" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="h-24 animate-pulse rounded-mm-card bg-mm-divider/60" />
            <div className="h-24 animate-pulse rounded-mm-card bg-mm-divider/60" />
            <div className="h-24 animate-pulse rounded-mm-card bg-mm-divider/60" />
            <div className="h-24 animate-pulse rounded-mm-card bg-mm-divider/60" />
          </div>
          <div className="h-80 animate-pulse rounded-mm-card bg-mm-divider/50" />
        </div>
      ) : errorMessage || !preview ? (
        <MmCard variant="standard" className="space-y-4 py-12 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-mm-danger" />
          <div className="space-y-1">
            <h1 className="font-mm-display text-xl font-semibold text-mm-heading">
              Không thể truy cập Báo cáo Bảng điểm
            </h1>
            <p className="mx-auto max-w-lg font-mm-ui text-sm text-mm-text-secondary">
              {errorMessage || "Chưa có dữ liệu sổ điểm cho lớp học phần này."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Link to={`/courses/${courseId}`}>
              <MmButton variant="secondary">
                <ArrowLeft className="h-4 w-4" />
                <span>Quay lại môn học</span>
              </MmButton>
            </Link>
            <MmButton variant="brand" onClick={() => void loadPreview()}>
              <RefreshCw className="h-4 w-4" />
              <span>Thử tải lại</span>
            </MmButton>
          </div>
        </MmCard>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-mm-display text-2xl font-semibold text-mm-heading">
                  Kết xuất Bảng điểm &amp; Báo cáo Đào tạo
                </h1>
                <span
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mm-ui text-xs font-medium",
                    preview.is_locked
                      ? "bg-mm-success-bg text-mm-success"
                      : "bg-mm-warning-bg text-mm-warning"
                  )}
                >
                  {preview.is_locked ? <ShieldCheck className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  <span>
                    {preview.is_locked
                      ? "SỔ ĐIỂM ĐÃ NIÊM PHONG CHÍNH THỨC"
                      : "SỔ ĐIỂM ĐANG Ở CHẾ ĐỘ DỰ KIẾN (Đóng dấu mờ Watermark)"}
                  </span>
                </span>
              </div>
              <p className="font-mm-ui text-sm text-mm-text-secondary">
                Học phần: <span className="font-medium text-mm-heading">{preview.course_name}</span> ({preview.course_code} · Lớp {preview.section_code})
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <MmButton variant="secondary" size="sm" onClick={() => openExportWithFormat("csv")}>
                <Table2 className="h-4 w-4" />
                <span>CSV</span>
              </MmButton>
              <MmButton variant="secondary" size="sm" onClick={() => openExportWithFormat("pdf")}>
                <FileText className="h-4 w-4" />
                <span>PDF In ấn</span>
              </MmButton>
              <MmButton variant="brand" onClick={() => openExportWithFormat("xlsx")}>
                <Download className="h-4 w-4" />
                <span>Xuất bảng điểm &amp; Xem trước in</span>
              </MmButton>
            </div>
          </div>

          <ReportSummaryCards preview={preview} />
          <PillTabs items={sheetTabs} value={activeSheet} onChange={setActiveSheet} />

          {activeSheet === "tt08" ? (
            <ReportStudentTable preview={preview} onSelectStudent={(row) => void handleOpenStudentEvidence(row)} />
          ) : (
            <ReportLoSummaryTable loRows={preview.lo_rows} />
          )}

          <GradeExportModal
            open={exportModalOpen}
            courseId={courseId}
            preview={preview}
            initialFormat={exportFormat}
            onClose={() => setExportModalOpen(false)}
          />

          <GradeEvidenceDrawer
            isOpen={evidenceDetail !== null}
            onClose={() => setEvidenceDetail(null)}
            student={evidenceDetail?.student ?? null}
            breakdown={evidenceDetail?.breakdown ?? null}
            courseId={courseId}
          />
        </div>
      )}
    </TeacherLayout>
  );
};
