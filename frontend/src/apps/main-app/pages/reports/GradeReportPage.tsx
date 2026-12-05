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

import React, { useState } from "react";
import { Link, useParams } from "react-router-dom";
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
import { FrostedPageHeader } from "../../../../components/layouts";
import { Badge, Button, GlassSegmentedTabs, LoadingState } from "../../../../components/ui";
import { MmCard } from "../../components/MmCard";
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
  const sheetTabs = [
    {
      id: "tt08" as SheetTab,
      label: "Sheet 1: Diem_Tin_Chi_TT08",
      badge: preview?.grade_rows.length ?? 0,
      icon: <FileSpreadsheet className="h-4 w-4" />,
    },
    ...(hasLoData
      ? [
          {
            id: "lo" as SheetTab,
            label: "Sheet 2: Ho_So_Nang_Luc_LO",
            badge: preview?.lo_rows.length ?? 0,
            icon: <Target className="h-4 w-4" />,
          },
        ]
      : []),
  ];

  return (
    <TeacherLayout>
      {loading ? (
        <LoadingState label="Đang tổng hợp báo cáo bảng điểm…" rows={5} />
      ) : errorMessage || !preview ? (
        <MmCard variant="standard" className="space-y-4 py-12 text-center">
          <AlertCircle className="mx-auto h-10 w-10 text-[#C83246]" />
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-[#0F172A]">
              Không thể truy cập Báo cáo Bảng điểm
            </h1>
            <p className="mx-auto max-w-lg text-sm text-[#475569]">
              {errorMessage || "Chưa có dữ liệu sổ điểm cho lớp học phần này."}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <Link to={`/courses/${courseId}`}>
              <Button variant="secondary" leftIcon={<ArrowLeft className="h-4 w-4" />}>
                Quay lại môn học
              </Button>
            </Link>
            <Button variant="primary" onClick={() => void loadPreview()} leftIcon={<RefreshCw className="h-4 w-4" />}>
              Thử tải lại
            </Button>
          </div>
        </MmCard>
      ) : (
        <div className="space-y-6">
          <FrostedPageHeader
            title="Kết xuất Bảng điểm & Báo cáo Đào tạo"
            description={`Học phần: ${preview.course_name} (${preview.course_code} · Lớp ${preview.section_code})`}
            badge={
              <Badge
                variant={preview.is_locked ? "success" : "warning"}
                icon={preview.is_locked ? <ShieldCheck className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
              >
                {preview.is_locked
                  ? "Đã niêm phong chính thức"
                  : "Chế độ dự kiến (Watermark)"}
              </Badge>
            }
            actions={
              <>
                <Button variant="secondary" size="sm" onClick={() => openExportWithFormat("csv")} leftIcon={<Table2 className="h-4 w-4 text-[#0284C7]" />}>
                  CSV
                </Button>
                <Button variant="secondary" size="sm" onClick={() => openExportWithFormat("pdf")} leftIcon={<FileText className="h-4 w-4 text-[#475569]" />}>
                  PDF In ấn
                </Button>
                <Button variant="primary" onClick={() => openExportWithFormat("xlsx")} leftIcon={<Download className="h-4 w-4" />}>
                  Xuất bảng điểm...
                </Button>
              </>
            }
          />

          <ReportSummaryCards preview={preview} />
          <GlassSegmentedTabs items={sheetTabs} activeId={activeSheet} onChange={setActiveSheet} ariaLabel="Bảng báo cáo" />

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
